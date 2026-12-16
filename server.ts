import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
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
    console.log(`Mzansi Taxi Evo server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
