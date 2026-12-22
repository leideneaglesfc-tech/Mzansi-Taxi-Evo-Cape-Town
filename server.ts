import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dedicated v1beta audio client for gemini-3.8-flash-lite-tts
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type VoiceRole = 'gaardjie' | 'passenger' | 'police' | 'rage' | 'radio' | 'driver';

const VOICE_PERSONAS: Record<
  VoiceRole,
  { speaker: string; voice: 'Puck' | 'Charon' | 'Fenrir'; style: string }
> = {
  gaardjie: {
    speaker: 'Gaardjie',
    voice: 'Puck',
    style:
      'Authentic young Cape Town Coloured male taxi gaardjie from the Cape Flats (Mitchells Plain and Hanover Park accent). Natural South African Kaaps English and Afrikaans-inflected pronunciation, warm, energetic, lively street-smart cadence, friendly and human.',
  },
  driver: {
    speaker: 'Driver',
    voice: 'Fenrir',
    style:
      'Authentic Cape Town Coloured male veteran minibus taxi driver from Athlone / Cape Flats, warm grounded South African Kaaps English accent, relaxed natural human voice.',
  },
  police: {
    speaker: 'Officer',
    voice: 'Charon',
    style:
      'Authentic Cape Town Coloured male SAPS / Metro police officer speaking with a clear South African Cape Flats accent, calm authoritative local inflection, natural human voice.',
  },
  rage: {
    speaker: 'Motorist',
    voice: 'Fenrir',
    style:
      'Expressive Cape Town Coloured male motorist from the Cape Flats shouting in irritated local Cape Town slang, natural Kaaps English and Afrikaans inflection, lively and human.',
  },
  passenger: {
    speaker: 'Commuter',
    voice: 'Puck',
    style:
      'Authentic Cape Town Coloured male passenger from Mitchells Plain, natural South African Cape Flats English accent, conversational, warm and human.',
  },
  radio: {
    speaker: 'Host',
    voice: 'Charon',
    style:
      'Authentic Cape Town Coloured male radio presenter and dispatcher, charismatic South African Cape Flats English accent, warm expressive human voice.',
  },
};

const ttsWavCache = new Map<string, { audioBase64: string; mimeType: string }>();
const ttsInflight = new Map<string, Promise<{ audioBase64: string; mimeType: string }>>();
const ttsDiskCacheDir = path.join(os.tmpdir(), 'mzansi-taxi-tts-cache-v1');
let ttsRateLimitedUntil = 0;
let ttsRateLimitMessage = '';

try {
  fs.mkdirSync(ttsDiskCacheDir, { recursive: true });
} catch {
  // Ignore if temp dir is not writable; fall back to in-memory cache
}

function getTtsDiskCachePath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex').slice(0, 24);
  return path.join(ttsDiskCacheDir, `${hash}.json`);
}

interface PlayerState {
  id: string;
  name: string;
  room: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  taxiId: string;
  color: string;
  passengers: number;
  honking: boolean;
  lastUpdate: number;
}

interface ClientMeta {
  id: string;
  room: string;
  ws: WebSocket;
}

const rooms = new Map<string, Map<string, PlayerState>>();
const clients = new Map<WebSocket, ClientMeta>();

function getRoomMap(room: string): Map<string, PlayerState> {
  let r = rooms.get(room);
  if (!r) {
    r = new Map<string, PlayerState>();
    rooms.set(room, r);
  }
  return r;
}

function broadcastToRoom(room: string, payload: unknown, excludeWs?: WebSocket) {
  const encoded = JSON.stringify(payload);
  for (const [clientWs, meta] of clients.entries()) {
    if (meta.room === room && clientWs !== excludeWs && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(encoded);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    const activePlayers = Array.from(clients.values()).length;
    res.json({ ok: true, activePlayers, rooms: Array.from(rooms.keys()) });
  });

  app.post('/api/tts', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const rawRole = typeof req.body?.role === 'string' ? req.body.role : 'gaardjie';
    const role: VoiceRole =
      rawRole in VOICE_PERSONAS ? (rawRole as VoiceRole) : 'gaardjie';

    if (!rawText || rawText.length > 260) {
      res.status(400).json({ error: 'Valid text (1..260 chars) is required.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const cleanText = rawText.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    const cacheKey = `${role}:${cleanText}`;
    const cached = ttsWavCache.get(cacheKey);
    if (cached) {
      res.json({ ...cached, cached: true });
      return;
    }

    const diskPath = getTtsDiskCachePath(cacheKey);
    try {
      if (fs.existsSync(diskPath)) {
        const parsed = JSON.parse(fs.readFileSync(diskPath, 'utf8')) as {
          audioBase64?: string;
          mimeType?: string;
        };
        if (parsed.audioBase64 && parsed.mimeType) {
          const hit = { audioBase64: parsed.audioBase64, mimeType: parsed.mimeType };
          ttsWavCache.set(cacheKey, hit);
          res.json({ ...hit, cached: true });
          return;
        }
      }
    } catch {
      // Ignore corrupt disk cache entry and regenerate
    }

    if (Date.now() < ttsRateLimitedUntil) {
      const retryAfterSec = Math.max(10, Math.ceil((ttsRateLimitedUntil - Date.now()) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error:
          ttsRateLimitMessage ||
          'TTS rate limit reached. Try again later or select a paid API key in Settings > Secrets.',
        retryAfterSec,
      });
      return;
    }

    const persona = VOICE_PERSONAS[role];

    try {
      let pending = ttsInflight.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const interaction = await audioAi.interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text: cleanText,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: persona.style,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language: 'en-US',
                  voice: persona.voice,
                },
              ],
            },
            store: false,
          });

          const audio = interaction.output_audio;
          if (!audio?.data) {
            throw new Error('TTS model returned no audio output.');
          }
          const result = {
            audioBase64: audio.data,
            mimeType: audio.mime_type || 'audio/wav',
          };
          if (ttsWavCache.size >= 140) {
            const firstKey = ttsWavCache.keys().next().value;
            if (firstKey) ttsWavCache.delete(firstKey);
          }
          ttsWavCache.set(cacheKey, result);
          try {
            fs.writeFileSync(diskPath, JSON.stringify(result), 'utf8');
          } catch {
            // Best-effort disk caching
          }
          return result;
        })();
        ttsInflight.set(cacheKey, pending);
      }

      const out = await pending;
      ttsInflight.delete(cacheKey);
      res.json({ ...out, cached: false });
    } catch (err) {
      ttsInflight.delete(cacheKey);
      const rawStatus =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const message =
        err instanceof Error ? err.message : 'Failed to generate Cape Town voice audio.';
      const isRateLimited =
        rawStatus === 429 || /429|RESOURCE_EXHAUSTED|rate limit|quota/i.test(message);
      const status = isRateLimited ? 429 : rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

      if (isRateLimited) {
        ttsRateLimitedUntil = Date.now() + 120_000;
        ttsRateLimitMessage =
          'Voice TTS daily quota reached on Free Tier. Cached lines still play; upgrade tier in Settings > Secrets for higher limits.';
        res.setHeader('Retry-After', '120');
        console.warn('TTS rate limit reached:', message);
        res.status(429).json({ error: ttsRateLimitMessage, retryAfterSec: 120 });
        return;
      }

      console.error('TTS error:', message);
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/rooms', (_req, res) => {
    const summary = Array.from(rooms.entries()).map(([roomId, players]) => ({
      roomId,
      count: players.size,
    }));
    res.json({ rooms: summary });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const playerId = `taxi_${Math.random().toString(36).slice(2, 9)}`;
    let currentRoom = 'cape-town-main';

    clients.set(ws, { id: playerId, room: currentRoom, ws });

    ws.send(
      JSON.stringify({
        type: 'welcome',
        playerId,
        room: currentRoom,
        players: Array.from(getRoomMap(currentRoom).values()),
      })
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          room?: string;
          name?: string;
          x?: number;
          y?: number;
          z?: number;
          heading?: number;
          speed?: number;
          taxiId?: string;
          color?: string;
          passengers?: number;
          honking?: boolean;
          text?: string;
        };

        if (msg.type === 'join') {
          const nextRoom = (msg.room || 'cape-town-main').slice(0, 40);
          const oldRoomMap = getRoomMap(currentRoom);
          if (oldRoomMap.has(playerId)) {
            oldRoomMap.delete(playerId);
            broadcastToRoom(currentRoom, { type: 'player:left', playerId }, ws);
          }

          currentRoom = nextRoom;
          const meta = clients.get(ws);
          if (meta) {
            meta.room = currentRoom;
          }

          const state: PlayerState = {
            id: playerId,
            name: (msg.name || 'Bra Driver').slice(0, 24),
            room: currentRoom,
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            z: Number(msg.z) || 0,
            heading: Number(msg.heading) || 0,
            speed: Number(msg.speed) || 0,
            taxiId: msg.taxiId || 'sesfikile-classic',
            color: msg.color || '#f8fafc',
            passengers: Number(msg.passengers) || 0,
            honking: Boolean(msg.honking),
            lastUpdate: Date.now(),
          };
          const roomMap = getRoomMap(currentRoom);
          roomMap.set(playerId, state);

          ws.send(
            JSON.stringify({
              type: 'room:state',
              room: currentRoom,
              players: Array.from(roomMap.values()).filter((p) => p.id !== playerId),
            })
          );
          broadcastToRoom(currentRoom, { type: 'player:joined', player: state }, ws);
        } else if (msg.type === 'state') {
          const roomMap = getRoomMap(currentRoom);
          const existing = roomMap.get(playerId);
          const updated: PlayerState = {
            id: playerId,
            name: (msg.name || existing?.name || 'Bra Driver').slice(0, 24),
            room: currentRoom,
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            z: Number(msg.z) || 0,
            heading: Number(msg.heading) || 0,
            speed: Number(msg.speed) || 0,
            taxiId: msg.taxiId || existing?.taxiId || 'sesfikile-classic',
            color: msg.color || existing?.color || '#f8fafc',
            passengers: Number(msg.passengers) || 0,
            honking: Boolean(msg.honking),
            lastUpdate: Date.now(),
          };
          roomMap.set(playerId, updated);
          broadcastToRoom(currentRoom, { type: 'player:updated', player: updated }, ws);
        } else if (msg.type === 'chat') {
          const text = String(msg.text || '').trim().slice(0, 120);
          if (!text) return;
          const roomMap = getRoomMap(currentRoom);
          const sender = roomMap.get(playerId);
          broadcastToRoom(currentRoom, {
            type: 'chat:message',
            playerId,
            name: sender?.name || 'Driver',
            text,
            timestamp: Date.now(),
          });
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      const meta = clients.get(ws);
      if (meta) {
        const roomMap = getRoomMap(meta.room);
        roomMap.delete(meta.id);
        broadcastToRoom(meta.room, { type: 'player:left', playerId: meta.id }, ws);
      }
      clients.delete(ws);
    });
  });

  // Prune stale ghost players every 15s
  setInterval(() => {
    const cutoff = Date.now() - 30000;
    for (const [roomId, roomMap] of rooms.entries()) {
      for (const [pid, state] of roomMap.entries()) {
        if (state.lastUpdate < cutoff) {
          roomMap.delete(pid);
          broadcastToRoom(roomId, { type: 'player:left', playerId: pid });
        }
      }
    }
  }, 15000);

  const isProd = process.env.NODE_ENV === 'production';
  const publicDir = path.resolve(__dirname, 'public');
  const distDir = path.resolve(__dirname, 'dist');
  const staticRoot = isProd ? distDir : publicDir;
  const rawBasePath = process.env.VITE_BASE_PATH || '/Mzansi-Taxi-Evo-Cape-Town/';
  const basePathPrefix = rawBasePath.endsWith('/') ? rawBasePath.slice(0, -1) : rawBasePath;

  const stripBasePrefix = (reqPath: string) => {
    if (basePathPrefix && basePathPrefix !== '/' && reqPath.startsWith(basePathPrefix + '/')) {
      return reqPath.slice(basePathPrefix.length);
    }
    return reqPath;
  };

  // Return genuine 404s for missing 3D model/binary assets so SPA HTML fallback is never served or cached as a .glb/.obj
  app.use((req, res, next) => {
    if (!/\.(glb|gltf|obj|wasm)$/i.test(req.path)) {
      next();
      return;
    }
    let decodedPath = stripBasePrefix(req.path);
    try {
      decodedPath = decodeURIComponent(decodedPath);
    } catch {
      // Keep raw stripped req.path
    }
    const candidate = path.resolve(staticRoot, `.${decodedPath}`);
    if (!candidate.startsWith(staticRoot + path.sep) || !fs.existsSync(candidate)) {
      res.status(404).type('text/plain').send('Asset not found');
      return;
    }
    next();
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    if (basePathPrefix && basePathPrefix !== '/') {
      app.use(basePathPrefix, express.static(distDir));
    }
    app.get('*', (req, res) => {
      if (/\.(glb|gltf|obj|wasm)$/i.test(req.path)) {
        res.status(404).type('text/plain').send('Asset not found');
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Mzansi Law and Taxi Simulator: Cape Town server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
