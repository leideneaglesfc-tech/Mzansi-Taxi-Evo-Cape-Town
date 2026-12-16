import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudRain,
  Download,
  Droplets,
  Fuel,
  Lightbulb,
  Moon,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { ControlInputState, SimulatorActions, TaxiCanvas } from './components/TaxiCanvas';
import { SteeringControls } from './components/SteeringControls';
import { Minimap } from './components/Minimap';
import { TachometerDial } from './components/TachometerDial';
import { GarageModal } from './components/GarageModal';
import { RadioModal } from './components/RadioModal';
import { RoadblockModal } from './components/RoadblockModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { InstallExportModal } from './components/InstallExportModal';
import { ObjectSpawnerModal } from './components/ObjectSpawnerModal';
import { audioEngine } from './game/audioEngine';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  CameraMode,
  ChatMessage,
  CheckpointEncounter,
  ControlScheme,
  HudTelemetry,
  PlacedObject3D,
  RADIO_STATIONS,
  RadioStationId,
  RemotePlayer,
  TAXI_MODELS,
  TimeOfDay,
  TransmissionMode,
  UpgradeState,
  VoiceToast,
  WeatherSetting,
  WiperMode,
} from './types/game';

const STORAGE_KEY = 'mzansi_taxi_evo_save_v1';

interface SavedProfile {
  money: number;
  selectedTaxiId: string;
  ownedTaxiIds: string[];
  upgrades: UpgradeState;
  driverName: string;
}

const DEFAULT_PROFILE: SavedProfile = {
  money: 650,
  selectedTaxiId: 'sesfikile-classic',
  ownedTaxiIds: ['sesfikile-classic'],
  upgrades: {
    engineLevel: 1,
    suspensionLevel: 1,
    brakesLevel: 1,
    soundLevel: 1,
    customColor: '#f8fafc',
  },
  driverName: `Bra-${Math.floor(100 + Math.random() * 899)}`,
};

function loadProfile(): SavedProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase Cam',
  cockpit: 'Cockpit Dash',
  hood: 'Bonnet Cam',
  door: 'Gaardjie Door',
  overhead: 'Rank Aerial',
};

const CAMERA_ORDER: CameraMode[] = ['chase', 'cockpit', 'hood', 'door', 'overhead'];
const WEATHER_ORDER: WeatherSetting[] = ['auto', 'sunny', 'drizzle', 'storm'];
const WIPER_ORDER: WiperMode[] = ['auto', 'slow', 'fast', 'off'];

export default function App() {
  const [profile, setProfile] = useState<SavedProfile>(loadProfile);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [controlScheme, setControlScheme] = useState<ControlScheme>('wheel');
  const [transmission, setTransmission] = useState<TransmissionMode>('auto');
  const [station, setStation] = useState<RadioStationId>('umhlobo');
  const [radioVol, setRadioVol] = useState(0.45);
  const [muted, setMuted] = useState(false);
  const [peakHour, setPeakHour] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [weatherSetting, setWeatherSetting] = useState<WeatherSetting>('auto');
  const [wiperMode, setWiperMode] = useState<WiperMode>('auto');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('dusk');
  const [sportMode, setSportMode] = useState(false);
  const [engineOn, setEngineOn] = useState(true);
  const [seatbeltOn, setSeatbeltOn] = useState(true);
  const [hudCollapsed, setHudCollapsed] = useState(false);

  const [garageOpen, setGarageOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [objectsOpen, setObjectsOpen] = useState(false);
  const [placedObjects, setPlacedObjects] = useState<PlacedObject3D[]>([]);
  const [checkpoint, setCheckpoint] = useState<CheckpointEncounter | null>(null);

  const [telemetry, setTelemetry] = useState<HudTelemetry>({
    speedKmh: 0,
    rpm: 850,
    gear: 1,
    fuel: 94,
    health: 100,
    passengers: 2,
    maxPassengers: 15,
    currentArea: 'Cape Town CBD (Station Deck Rank)',
    nearestRankName: 'Cape Town CBD',
    nearestRankDist: 18,
    activeDestination: null,
    isAtPetrolStation: false,
    isNearWavingPassenger: false,
    doorOpen: false,
    roadRageLevel: 0,
    policeChaseActive: false,
    peakHourActive: true,
    steeringAngle: 0,
    activeWeather: 'sunny',
    wetness: 0,
    wiperActive: false,
    wiperSweepPhase: 0,
    engineOn: true,
    sportMode: false,
    seatbeltOn: true,
    collisionStrikes: 0,
    slipAngleDeg: 0,
    isAirborne: false,
  });

  const [minimapData, setMinimapData] = useState<{
    px: number;
    pz: number;
    pHeading: number;
    traffic: { x: number; z: number; type: string }[];
    peds: { x: number; z: number; waving: boolean }[];
  }>({
    px: -254,
    pz: -210,
    pHeading: 0,
    traffic: [],
    peds: [],
  });

  const [toasts, setToasts] = useState<VoiceToast[]>([]);
  const toastIdRef = useRef(1);

  // Multiplayer WebSocket state
  const [wsConnected, setWsConnected] = useState(false);
  const [room, setRoom] = useState('cape-town-main');
  const [remotePlayersList, setRemotePlayersList] = useState<RemotePlayer[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const remotePlayersRef = useRef<Map<string, RemotePlayer>>(new Map());
  const wsRef = useRef<WebSocket | null>(null);

  const controlInputRef = useRef<ControlInputState>({
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
  });
  const actionsRef = useRef<SimulatorActions | null>(null);

  const { isInstallable, install } = usePWAInstall();

  // Save profile changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota
    }
  }, [profile]);

  const addVoiceToast = useCallback(
    (speaker: string, text: string, tone: VoiceToast['tone']) => {
      const id = toastIdRef.current++;
      setToasts((prev) => [{ id, speaker, text, tone }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5200);
    },
    []
  );

  // WebSocket Multiplayer Connection
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByUnmount = false;

    const connect = () => {
      if (closedByUnmount) return;
      socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        setWsConnected(true);
        socket?.send(
          JSON.stringify({
            type: 'join',
            room,
            name: profile.driverName,
            taxiId: profile.selectedTaxiId,
            color: profile.upgrades.customColor,
          })
        );
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'welcome' || msg.type === 'room:state') {
            const map = new Map<string, RemotePlayer>();
            (msg.players || []).forEach((p: RemotePlayer) => map.set(p.id, p));
            remotePlayersRef.current = map;
            setRemotePlayersList(Array.from(map.values()));
          } else if (msg.type === 'player:joined' || msg.type === 'player:updated') {
            if (msg.player) {
              remotePlayersRef.current.set(msg.player.id, msg.player);
              setRemotePlayersList(Array.from(remotePlayersRef.current.values()));
            }
          } else if (msg.type === 'player:left') {
            remotePlayersRef.current.delete(msg.playerId);
            setRemotePlayersList(Array.from(remotePlayersRef.current.values()));
          } else if (msg.type === 'chat:message') {
            setChatMessages((prev) => [...prev.slice(-24), msg]);
            addVoiceToast(msg.name, msg.text, 'radio');
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
    };

    connect();
    return () => {
      closedByUnmount = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [addVoiceToast, profile.driverName, profile.selectedTaxiId, profile.upgrades.customColor, room]);

  // Global keyboard shortcuts for Camera (C), Headlights (L), Wipers (V), Weather (B), Engine (I), Sport (M), Zen HUD (Z)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyC') {
        setCameraMode((prev) => CAMERA_ORDER[(CAMERA_ORDER.indexOf(prev) + 1) % CAMERA_ORDER.length]);
      } else if (e.code === 'KeyL') {
        setHeadlightsOn((v) => !v);
      } else if (e.code === 'KeyV') {
        setWiperMode((prev) => WIPER_ORDER[(WIPER_ORDER.indexOf(prev) + 1) % WIPER_ORDER.length]);
      } else if (e.code === 'KeyB') {
        setWeatherSetting((prev) => WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length]);
      } else if (e.code === 'KeyI') {
        setEngineOn((prev) => {
          if (!prev) audioEngine.playStarterCrank();
          return !prev;
        });
      } else if (e.code === 'KeyM') {
        setSportMode((v) => !v);
      } else if (e.code === 'KeyT') {
        setTransmission((t) => (t === 'auto' ? 'manual' : 'auto'));
      } else if (e.code === 'KeyZ') {
        setHudCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleEarnMoney = useCallback((amount: number) => {
    setProfile((prev) => ({ ...prev, money: prev.money + amount }));
  }, []);

  const handleSpendMoney = useCallback((amount: number) => {
    let ok = false;
    setProfile((prev) => {
      if (prev.money < amount) return prev;
      ok = true;
      return { ...prev, money: prev.money - amount };
    });
    return ok;
  }, []);

  const handleStateBroadcast = useCallback(
    (s: {
      x: number;
      y: number;
      z: number;
      heading: number;
      speed: number;
      passengers: number;
      honking: boolean;
    }) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'state',
            name: profile.driverName,
            taxiId: profile.selectedTaxiId,
            color: profile.upgrades.customColor,
            ...s,
          })
        );
      }
    },
    [profile.driverName, profile.selectedTaxiId, profile.upgrades.customColor]
  );

  const handleResolveCheckpoint = (action: 'fine' | 'bribe' | 'flee') => {
    if (!checkpoint) return;
    if (action === 'fine') {
      setProfile((p) => ({ ...p, money: Math.max(0, p.money - checkpoint.officialFine) }));
      addVoiceToast(checkpoint.agency, `Fine R${checkpoint.officialFine} settled. Drive safe!`, 'police');
      actionsRef.current?.clearPoliceChase();
    } else if (action === 'bribe') {
      const success = Math.random() < 0.7;
      if (success) {
        setProfile((p) => ({ ...p, money: Math.max(0, p.money - checkpoint.bribeAmount) }));
        addVoiceToast(checkpoint.agency, 'Sharp bhuti, enjoy your cold drink. Go on!', 'police');
        actionsRef.current?.clearPoliceChase();
      } else {
        const doubled = checkpoint.officialFine * 2;
        setProfile((p) => ({ ...p, money: Math.max(0, p.money - doubled) }));
        addVoiceToast(
          checkpoint.agency,
          `Bribery attempt! Penalty doubled to R${doubled}!`,
          'police'
        );
        actionsRef.current?.triggerPoliceChase();
      }
    } else {
      actionsRef.current?.triggerPoliceChase();
    }
    setCheckpoint(null);
  };

  const handleSelectOrBuyTaxi = (taxiId: string, price: number) => {
    const spec = TAXI_MODELS.find((m) => m.id === taxiId);
    setProfile((prev) => {
      if (prev.ownedTaxiIds.includes(taxiId)) {
        return {
          ...prev,
          selectedTaxiId: taxiId,
          upgrades: { ...prev.upgrades, customColor: spec?.baseColor || prev.upgrades.customColor },
        };
      }
      if (prev.money < price) return prev;
      return {
        ...prev,
        money: prev.money - price,
        selectedTaxiId: taxiId,
        ownedTaxiIds: [...prev.ownedTaxiIds, taxiId],
        upgrades: { ...prev.upgrades, customColor: spec?.baseColor || prev.upgrades.customColor },
      };
    });
  };

  const handleUpgrade = (key: 'engineLevel' | 'suspensionLevel' | 'brakesLevel' | 'soundLevel', cost: number) => {
    setProfile((prev) => {
      if (prev.money < cost || prev.upgrades[key] >= 3) return prev;
      return {
        ...prev,
        money: prev.money - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: prev.upgrades[key] + 1,
        },
      };
    });
  };

  const gearLabel = telemetry.gear === -1 ? 'R' : telemetry.gear === 0 ? 'N' : String(telemetry.gear);
  const currentStation = RADIO_STATIONS.find((s) => s.id === station);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Dedicated Isolated 3D WebGL Canvas */}
      <TaxiCanvas
        taxiId={profile.selectedTaxiId}
        upgrades={profile.upgrades}
        cameraMode={cameraMode}
        transmission={transmission}
        peakHour={peakHour}
        headlightsOn={headlightsOn}
        weatherSetting={weatherSetting}
        wiperMode={wiperMode}
        timeOfDay={timeOfDay}
        sportMode={sportMode}
        engineOn={engineOn}
        seatbeltOn={seatbeltOn}
        controlInputRef={controlInputRef}
        remotePlayersRef={remotePlayersRef}
        actionsRef={actionsRef}
        onTelemetry={setTelemetry}
        onEarnMoney={handleEarnMoney}
        onSpendMoney={handleSpendMoney}
        onVoiceToast={addVoiceToast}
        onCheckpointTrigger={setCheckpoint}
        onStateBroadcast={handleStateBroadcast}
        onMinimapUpdate={setMinimapData}
      />

      {/* Cockpit Windshield Raindrop Overlay (lightweight SVG, zero backdrop-filter) */}
      {cameraMode === 'cockpit' && telemetry.wetness > 0.08 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-[5]"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            opacity: Math.min(0.68, telemetry.wetness * (telemetry.wiperActive ? 0.28 : 0.72)),
            transition: 'opacity 180ms ease-out',
          }}
        >
          <g fill="rgba(219,234,254,0.45)" stroke="rgba(255,255,255,0.28)" strokeWidth="0.08">
            <ellipse cx="14" cy="22" rx="0.45" ry="0.85" />
            <ellipse cx="23" cy="36" rx="0.35" ry="0.7" />
            <ellipse cx="31" cy="18" rx="0.5" ry="0.95" />
            <ellipse cx="42" cy="28" rx="0.3" ry="0.65" />
            <ellipse cx="53" cy="15" rx="0.48" ry="0.9" />
            <ellipse cx="64" cy="34" rx="0.38" ry="0.75" />
            <ellipse cx="76" cy="20" rx="0.5" ry="1.0" />
            <ellipse cx="86" cy="39" rx="0.4" ry="0.8" />
            <ellipse cx="19" cy="54" rx="0.32" ry="0.65" />
            <ellipse cx="48" cy="49" rx="0.42" ry="0.85" />
            <ellipse cx="71" cy="56" rx="0.36" ry="0.72" />
            <ellipse cx="89" cy="24" rx="0.44" ry="0.88" />
          </g>
        </svg>
      )}

      {/* Semantic HUD Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
        {/* TOP BAR */}
        <div className="flex items-start justify-between gap-3">
          {/* Top-Left District & Route Strip */}
          <div className="bg-slate-950/88 border border-white/15 rounded-xl px-3.5 py-2.5 pointer-events-auto shadow-lg max-w-md">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-display font-bold text-amber-400 text-sm">Mzansi Taxi Evo</span>
              <span>·</span>
              <span className="text-slate-200 truncate">{telemetry.currentArea}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-mono-tabular">
              <span className="text-emerald-400 font-bold text-sm">R {profile.money.toLocaleString()}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-200">
                Pax {telemetry.passengers}/{telemetry.maxPassengers}
              </span>
              <span className="text-slate-500">·</span>
              <span className={telemetry.fuel < 20 ? 'text-red-400 font-bold' : 'text-sky-300'}>
                Fuel {telemetry.fuel}%
              </span>
              <span className="text-slate-500">·</span>
              <span className={telemetry.health < 45 ? 'text-amber-400' : 'text-slate-300'}>
                Shocks {telemetry.health}%
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-2">
              <span>Nearest Rank: {telemetry.nearestRankName} ({telemetry.nearestRankDist}m)</span>
              {telemetry.policeChaseActive && (
                <span className="text-red-400 font-bold flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> SAPS PURSUIT
                </span>
              )}
              {telemetry.roadRageLevel > 25 && (
                <span className="text-orange-400 font-semibold">Road Rage {telemetry.roadRageLevel}%</span>
              )}
            </div>
          </div>

          {/* Top-Center Action Buttons */}
          <div className="hidden lg:flex items-center gap-1.5 bg-slate-950/88 border border-white/15 rounded-xl p-1.5 pointer-events-auto shadow-lg">
            <button
              type="button"
              onClick={() => setGarageOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" /> Garage
            </button>
            <button
              type="button"
              onClick={() => setRadioOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5 text-amber-400" /> {currentStation?.name.split(' ')[0]}
            </button>
            <button
              type="button"
              onClick={() => setMultiplayerOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-sky-400" /> Online ({remotePlayersList.length + 1})
            </button>
            <button
              type="button"
              onClick={() => setObjectsOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Box className="w-3.5 h-3.5 text-emerald-400" /> 3D Objects
            </button>
            <button
              type="button"
              onClick={() => setPeakHour((p) => !p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                peakHour ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-900 text-slate-300'
              }`}
            >
              {peakHour ? 'Peak Hour' : 'Off-Peak'}
            </button>
            <button
              type="button"
              onClick={() => setWeatherSetting((prev) => WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length])}
              title="Cycle Cape Town Weather (B)"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                telemetry.activeWeather === 'storm'
                  ? 'bg-sky-500/25 text-sky-200'
                  : telemetry.activeWeather === 'drizzle'
                    ? 'bg-slate-800 text-sky-300'
                    : 'bg-slate-900 text-amber-300'
              }`}
            >
              {telemetry.activeWeather === 'storm' ? (
                <CloudLightning className="w-3.5 h-3.5 text-sky-300" />
              ) : telemetry.activeWeather === 'drizzle' ? (
                <CloudRain className="w-3.5 h-3.5 text-sky-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
              {weatherSetting === 'auto'
                ? `Auto · ${telemetry.activeWeather === 'storm' ? 'Storm' : telemetry.activeWeather === 'drizzle' ? 'Rain' : 'Clear'}`
                : weatherSetting === 'storm'
                  ? 'Cape Storm'
                  : weatherSetting === 'drizzle'
                    ? 'Winter Rain'
                    : 'Sunny'}
            </button>
            <button
              type="button"
              onClick={() => setTimeOfDay((t) => (t === 'dusk' ? 'day' : 'dusk'))}
              title="Toggle Cape Town Sunset Dusk / Daylight"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                timeOfDay === 'dusk' ? 'bg-purple-500/25 text-purple-200' : 'bg-slate-900 text-amber-300'
              }`}
            >
              {timeOfDay === 'dusk' ? <Moon className="w-3.5 h-3.5 text-purple-300" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              {timeOfDay === 'dusk' ? 'Dusk' : 'Day'}
            </button>
            <button
              type="button"
              onClick={() => (isInstallable ? void install() : setInstallOpen(true))}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> APK / PC
            </button>
          </div>

          {/* Top-Right Minimap + Tachometer Gauge */}
          <div className="flex flex-col items-end gap-2">
            <Minimap
              px={minimapData.px}
              pz={minimapData.pz}
              pHeading={minimapData.pHeading}
              traffic={minimapData.traffic}
              peds={minimapData.peds}
              remotePlayers={remotePlayersList}
              collisionStrikes={telemetry.collisionStrikes}
              onSelectRank={(rx, rz, name) => {
                actionsRef.current?.teleportToRank(rx, rz);
                addVoiceToast('Dispatch', `Jumped to ${name} Rank`, 'radio');
              }}
            />
            <div className="hidden sm:block">
              <TachometerDial
                speedKmh={telemetry.speedKmh}
                rpm={telemetry.rpm}
                gearLabel={gearLabel}
                fuel={telemetry.fuel}
                engineOn={engineOn}
                sportMode={sportMode}
                slipAngleDeg={telemetry.slipAngleDeg}
                onToggleEngine={() => {
                  setEngineOn((prev) => {
                    if (!prev) audioEngine.playStarterCrank();
                    return !prev;
                  });
                }}
                onToggleSport={() => setSportMode((v) => !v)}
              />
            </div>
          </div>
        </div>

        {/* CENTER-TOP SUBTITLE / VOICE LINE FEED */}
        <div className="flex flex-col items-center gap-1.5 my-auto pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="bg-slate-950/88 border border-white/15 rounded-lg px-3.5 py-1.5 text-xs shadow-lg max-w-md text-center"
            >
              <span
                className={`font-bold mr-1.5 ${
                  t.tone === 'police'
                    ? 'text-sky-400'
                    : t.tone === 'rage'
                      ? 'text-red-400'
                      : t.tone === 'gaardjie'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                }`}
              >
                {t.speaker}:
              </span>
              <span className="text-slate-100">{t.text}</span>
            </div>
          ))}

          {telemetry.isAtPetrolStation && (
            <button
              type="button"
              onClick={() => actionsRef.current?.refuel()}
              className="pointer-events-auto mt-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-xl"
            >
              <Fuel className="w-4 h-4" /> Refuel Ses&apos;fikile Tank (R24.50/L)
            </button>
          )}

          {(telemetry.collisionStrikes >= 4 || telemetry.health < 55) && (
            <button
              type="button"
              onClick={() => actionsRef.current?.repairVehicle()}
              className="pointer-events-auto mt-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-xl"
            >
              <Wrench className="w-4 h-4" /> Quick Repair &amp; Reset Strikes ({telemetry.collisionStrikes}/5)
            </button>
          )}
        </div>

        {/* BOTTOM CONTROL DOCK */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setHudCollapsed((v) => !v)}
            className="pointer-events-auto px-3 py-1 rounded-t-lg bg-slate-950/90 border border-b-0 border-white/15 text-[11px] text-slate-300 hover:text-white flex items-center gap-1"
          >
            {hudCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {hudCollapsed ? 'Show Controls (Z)' : 'Hide Controls (Z)'}
          </button>

          {!hudCollapsed && (
            <div className="w-full flex items-end justify-between gap-3">
              {/* Left: Steering Wheel or Arrow Buttons */}
              <SteeringControls
                scheme={controlScheme}
                visualSteerAngle={telemetry.steeringAngle}
                controlInputRef={controlInputRef}
                onToggleScheme={() => setControlScheme((s) => (s === 'wheel' ? 'arrows' : 'wheel'))}
              />

              {/* Center: Speedometer, RPM, Manual Gear Shifter, Camera, Horn, Door */}
              <div className="bg-slate-950/90 border border-white/15 rounded-2xl px-4 py-3 pointer-events-auto shadow-2xl flex flex-col items-center gap-2 max-w-xl">
                <div className="flex items-center gap-5">
                  <div className="text-center">
                    <div className="font-display font-bold text-3xl text-white font-mono-tabular leading-none">
                      {telemetry.speedKmh}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">KM/H</div>
                  </div>

                  {/* RPM Bar */}
                  <div className="w-28 sm:w-36">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono-tabular mb-1">
                      <span>RPM</span>
                      <span>{telemetry.rpm}</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-75 ${
                          telemetry.rpm > 5800 ? 'bg-red-500' : 'bg-amber-400'
                        }`}
                        style={{ width: `${Math.min(100, (telemetry.rpm / 7200) * 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Manual / Auto Gear Shifter */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => actionsRef.current?.shiftDown()}
                      className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm"
                      title="Shift Down (Q)"
                    >
                      -
                    </button>
                    <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/60 flex items-center justify-center font-display font-bold text-lg text-amber-400">
                      {gearLabel}
                    </div>
                    <button
                      type="button"
                      onClick={() => actionsRef.current?.shiftUp()}
                      className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm"
                      title="Shift Up (E)"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Quick Action Strip */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-white/10 w-full">
                  <button
                    type="button"
                    onClick={() => setTransmission((t) => (t === 'manual' ? 'auto' : 'manual'))}
                    title="Toggle Automatic / Manual Transmission (T)"
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                      transmission === 'auto'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-amber-300'
                    }`}
                  >
                    {transmission === 'auto' ? 'Auto Gear (T)' : 'Manual (Q/E)'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCameraMode((prev) => CAMERA_ORDER[(CAMERA_ORDER.indexOf(prev) + 1) % CAMERA_ORDER.length])
                    }
                    className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-[11px] font-medium text-slate-200 flex items-center gap-1 whitespace-nowrap"
                  >
                    <Camera className="w-3 h-3 text-sky-400" /> {CAMERA_LABELS[cameraMode]}
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current?.honk()}
                    className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold whitespace-nowrap"
                  >
                    Hoot (H)
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current?.toggleDoorPickup()}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                      telemetry.doorOpen ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-900 text-slate-200'
                    }`}
                  >
                    Door (F)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWiperMode((prev) => WIPER_ORDER[(WIPER_ORDER.indexOf(prev) + 1) % WIPER_ORDER.length])}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap ${
                      telemetry.wiperActive ? 'bg-sky-500/25 text-sky-200' : 'bg-slate-900 text-slate-300'
                    }`}
                    title="Cycle Windshield Wipers (V)"
                  >
                    <Droplets className={`w-3 h-3 ${telemetry.wiperActive ? 'text-sky-300' : 'text-slate-400'}`} />
                    Wiper: {wiperMode.toUpperCase()}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeatbeltOn((b) => !b)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap ${
                      seatbeltOn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                    }`}
                    title="Toggle Driver Seatbelt"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {seatbeltOn ? 'Belt On' : 'No Belt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeadlightsOn((v) => !v)}
                    className="p-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-200"
                    title="Headlights (L)"
                  >
                    <Lightbulb className={`w-3.5 h-3.5 ${headlightsOn ? 'text-yellow-300' : 'text-slate-500'}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.init();
                      const next = !muted;
                      setMuted(next);
                      audioEngine.setMuted(next);
                    }}
                    className="p-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-200"
                    title="Mute / Unmute Audio"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                  {/* Compact mobile triggers for Garage / Radio / Online */}
                  <button
                    type="button"
                    onClick={() => setGarageOpen(true)}
                    className="lg:hidden px-2 py-1 rounded-md bg-slate-900 text-[11px] text-amber-400"
                  >
                    Garage
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadioOpen(true)}
                    className="lg:hidden px-2 py-1 rounded-md bg-slate-900 text-[11px] text-sky-400"
                  >
                    Radio
                  </button>
                  <button
                    type="button"
                    onClick={() => setMultiplayerOpen(true)}
                    className="lg:hidden px-2 py-1 rounded-md bg-slate-900 text-[11px] text-emerald-400"
                  >
                    Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setObjectsOpen(true)}
                    className="lg:hidden px-2 py-1 rounded-md bg-slate-900 text-[11px] text-amber-300"
                  >
                    3D Props
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeatherSetting((prev) => WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length])}
                    className="lg:hidden px-2 py-1 rounded-md bg-slate-900 text-[11px] text-sky-300"
                  >
                    {telemetry.activeWeather === 'storm' ? 'Storm' : telemetry.activeWeather === 'drizzle' ? 'Rain' : 'Sunny'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimeOfDay((t) => (t === 'dusk' ? 'day' : 'dusk'))}
                    className="lg:hidden px-2 py-1 rounded-md bg-slate-900 text-[11px] text-purple-300"
                  >
                    {timeOfDay === 'dusk' ? 'Dusk' : 'Day'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSportMode((s) => !s)}
                    className={`sm:hidden px-2 py-1 rounded-md text-[11px] font-bold ${
                      sportMode ? 'bg-red-500/25 text-red-200' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    SPORT
                  </button>
                </div>
              </div>

              {/* Right: Gas, Brake & Handbrake Pedals */}
              <div className="flex items-end gap-2 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={() => {
                    controlInputRef.current.handbrake = true;
                  }}
                  onPointerUp={() => {
                    controlInputRef.current.handbrake = false;
                  }}
                  onPointerLeave={() => {
                    controlInputRef.current.handbrake = false;
                  }}
                  className="w-12 h-16 rounded-xl bg-slate-900/90 border border-white/15 active:bg-amber-500 active:text-slate-950 text-[11px] font-display font-bold text-amber-300 shadow-lg"
                >
                  PARK
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    audioEngine.init();
                    controlInputRef.current.brake = 1;
                  }}
                  onPointerUp={() => {
                    controlInputRef.current.brake = 0;
                  }}
                  onPointerLeave={() => {
                    controlInputRef.current.brake = 0;
                  }}
                  className="w-14 h-20 rounded-xl bg-red-950/90 border border-red-400/30 active:bg-red-500 text-xs font-display font-bold text-red-200 shadow-lg"
                >
                  BRAKE
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    audioEngine.init();
                    controlInputRef.current.throttle = 1;
                  }}
                  onPointerUp={() => {
                    controlInputRef.current.throttle = 0;
                  }}
                  onPointerLeave={() => {
                    controlInputRef.current.throttle = 0;
                  }}
                  className="w-16 h-28 rounded-xl bg-emerald-950/90 border border-emerald-400/40 active:bg-emerald-500 active:text-slate-950 text-xs font-display font-bold text-emerald-200 shadow-lg"
                >
                  GAS
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Modals */}
      <GarageModal
        open={garageOpen}
        money={profile.money}
        selectedTaxiId={profile.selectedTaxiId}
        ownedTaxiIds={profile.ownedTaxiIds}
        upgrades={profile.upgrades}
        onClose={() => setGarageOpen(false)}
        onSelectOrBuyTaxi={handleSelectOrBuyTaxi}
        onUpgrade={handleUpgrade}
        onChangeColor={(hex) =>
          setProfile((prev) => ({
            ...prev,
            upgrades: { ...prev.upgrades, customColor: hex },
          }))
        }
      />

      <RadioModal
        open={radioOpen}
        station={station}
        volume={radioVol}
        muted={muted}
        onClose={() => setRadioOpen(false)}
        onSelectStation={(id) => {
          audioEngine.init();
          setStation(id);
          audioEngine.setStation(id);
        }}
        onChangeVolume={(v) => {
          setRadioVol(v);
          audioEngine.setRadioVolume(v);
        }}
        onToggleMute={() => {
          const next = !muted;
          setMuted(next);
          audioEngine.setMuted(next);
        }}
      />

      <RoadblockModal
        encounter={checkpoint}
        money={profile.money}
        onResolve={handleResolveCheckpoint}
      />

      <MultiplayerModal
        open={multiplayerOpen}
        connected={wsConnected}
        playerName={profile.driverName}
        room={room}
        remotePlayers={remotePlayersList}
        messages={chatMessages}
        onClose={() => setMultiplayerOpen(false)}
        onChangeName={(name) => setProfile((p) => ({ ...p, driverName: name }))}
        onJoinRoom={(nextRoom) => setRoom(nextRoom)}
        onSendChat={(text) => {
          const ws = wsRef.current;
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'chat', text }));
            setChatMessages((prev) => [
              ...prev.slice(-24),
              { playerId: 'self', name: profile.driverName, text, timestamp: Date.now() },
            ]);
          }
        }}
      />

      <InstallExportModal open={installOpen} onClose={() => setInstallOpen(false)} />

      <ObjectSpawnerModal
        open={objectsOpen}
        placedObjects={placedObjects}
        onClose={() => setObjectsOpen(false)}
        onSpawnProp={(kind, label, scale) => {
          const obj = actionsRef.current?.spawnProp(kind, label, scale);
          if (obj) {
            setPlacedObjects((prev) => [obj, ...prev]);
            addVoiceToast('Builder', `Placed ${label} ahead of your Ses'fikile!`, 'radio');
          }
        }}
        onUploadGlb={(file, scale) => {
          actionsRef.current?.uploadGlb(
            file,
            scale,
            (obj) => {
              setPlacedObjects((prev) => [obj, ...prev]);
              addVoiceToast('Builder', `Loaded 3D model: ${obj.name}`, 'radio');
            },
            (err) => addVoiceToast('Builder', err, 'rage')
          );
        }}
        onSpawnGlbUrl={(url, label, scale) => {
          actionsRef.current?.spawnGlbFromUrl(
            url,
            label,
            scale,
            (obj) => {
              setPlacedObjects((prev) => [obj, ...prev]);
              addVoiceToast('Builder', `Spawned .GLB: ${obj.name}`, 'radio');
            },
            (err) => addVoiceToast('Builder', err, 'rage')
          );
        }}
        onRemoveObject={(id) => {
          actionsRef.current?.removeProp(id);
          setPlacedObjects((prev) => prev.filter((o) => o.id !== id));
        }}
        onClearAll={() => {
          actionsRef.current?.clearProps();
          setPlacedObjects([]);
        }}
      />
    </div>
  );
}
