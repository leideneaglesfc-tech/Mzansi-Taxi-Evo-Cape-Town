import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudLightning,
  CloudRain,
  Crosshair,
  Download,
  Droplets,
  Footprints,
  Fuel,
  Lightbulb,
  Map as MapIcon,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Radio,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  TriangleAlert,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { ControlInputState, SimulatorActions, TaxiCanvas } from './components/TaxiCanvas';
import { SteeringControls } from './components/SteeringControls';
import { WalkControls } from './components/WalkControls';
import { Minimap } from './components/Minimap';
import { TachometerDial } from './components/TachometerDial';
import { GarageModal } from './components/GarageModal';
import { RadioModal } from './components/RadioModal';
import { RoadblockModal } from './components/RoadblockModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { InstallExportModal } from './components/InstallExportModal';
import { ObjectSpawnerModal } from './components/ObjectSpawnerModal';
import { FullscreenMapModal } from './components/FullscreenMapModal';
import { GlbDiagnosticBadge } from './components/GlbDiagnosticBadge';
import { HomeMenu } from './components/HomeMenu';
import { GameOverlayModal } from './components/GameOverlayModal';
import { audioEngine } from './game/audioEngine';
import { resolveGraphicsProfile } from './game/graphicsProfile';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  ActiveIncident,
  CameraMode,
  ChatMessage,
  CheckpointEncounter,
  ControlScheme,
  GameOverState,
  GameRole,
  GraphicsQualitySetting,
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
  graphicsQuality: GraphicsQualitySetting;
}

const FREE_TAXI_IDS = TAXI_MODELS.filter((m) => m.price === 0).map((m) => m.id);

const DEFAULT_PROFILE: SavedProfile = {
  money: 650,
  selectedTaxiId: 'sesfikile-classic',
  ownedTaxiIds: Array.from(new Set(['sesfikile-classic', ...FREE_TAXI_IDS])),
  upgrades: {
    engineLevel: 1,
    suspensionLevel: 1,
    brakesLevel: 1,
    soundLevel: 1,
    customColor: '#f8fafc',
  },
  driverName: `Bra-${Math.floor(100 + Math.random() * 899)}`,
  graphicsQuality: 'auto',
};

function loadProfile(): SavedProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    const mergedOwned = Array.from(new Set([...(parsed.ownedTaxiIds || []), ...FREE_TAXI_IDS]));
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      ownedTaxiIds: mergedOwned,
      graphicsQuality: parsed.graphicsQuality || 'auto',
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase Cam',
  cockpit: 'Cockpit Dash',
  cabin: 'Passenger Cabin',
  hood: 'Bonnet Cam',
  door: 'Gaardjie Door',
  overhead: 'Rank Aerial',
};

const CAMERA_ORDER: CameraMode[] = ['chase', 'cockpit', 'cabin', 'hood', 'door', 'overhead'];
const WEATHER_ORDER: WeatherSetting[] = ['auto', 'sunny', 'drizzle', 'storm'];
const WIPER_ORDER: WiperMode[] = ['auto', 'slow', 'fast', 'off'];
const GRAPHICS_ORDER: GraphicsQualitySetting[] = ['auto', 'low', 'medium', 'high'];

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pedalsActive, setPedalsActive] = useState({ gas: false, brake: false, park: false });
  const [fullscreenMapOpen, setFullscreenMapOpen] = useState(false);
  const [homeMenuOpen, setHomeMenuOpen] = useState(true);
  const [selectedRole, setSelectedRole] = useState<GameRole>('taxi');
  const [gameOverState, setGameOverState] = useState<GameOverState | null>(null);
  const [aiming, setAiming] = useState(false);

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
    vehicleKind: 'taxi',
    vehicleLabel: "Toyota Hiace Ses'fikile 2.7i",
    onFoot: false,
    nearbyVehicleLabel: null,
    nearbyVehicleJobHint: null,
    activeJobTitle: 'Commuter Shuttle',
    activeJobObjective: 'Stop by waving commuters along curbs',
    activeJobProgress: '2/15 Pax',
    sirenActive: false,
    indicatorMode: 'off',
    indicatorBlinkOn: false,
  });

  const [minimapData, setMinimapData] = useState<{
    px: number;
    pz: number;
    pHeading: number;
    traffic: { x: number; z: number; type: string }[];
    peds: { x: number; z: number; waving: boolean }[];
    jobTarget?: { x: number; z: number; color: string; label: string } | null;
    activeIncident?: ActiveIncident | null;
  }>({
    px: -450,
    pz: -435,
    pHeading: 0,
    traffic: [],
    peds: [],
    jobTarget: null,
    activeIncident: null,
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

  const [viewportMetrics, setViewportMetrics] = useState<{
    isPortrait: boolean;
    stageHeight: number;
  }>(() => {
    if (typeof window === 'undefined') return { isPortrait: false, stageHeight: 720 };
    const isPortrait = window.innerHeight > window.innerWidth;
    return {
      isPortrait,
      stageHeight: isPortrait ? window.innerWidth : window.innerHeight,
    };
  });

  const isShortLandscape = viewportMetrics.stageHeight < 500;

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

  useEffect(() => {
    audioEngine.setVoiceErrorHandler((msg) => {
      addVoiceToast('Voice Audio', msg, 'radio');
    });
    return () => audioEngine.setVoiceErrorHandler(null);
  }, [addVoiceToast]);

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
    const tryLockLandscape = () => {
      const orientationApi = window.screen?.orientation as
        | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
        | undefined;
      orientationApi?.lock?.('landscape').catch(() => undefined);
    };

    const syncViewportMetrics = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      setViewportMetrics({
        isPortrait,
        stageHeight: isPortrait ? window.innerWidth : window.innerHeight,
      });
    };

    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) tryLockLandscape();
      syncViewportMetrics();
    };

    // Attempt native landscape lock immediately on startup (succeeds in PWAs / WebViews / Android)
    tryLockLandscape();
    syncViewportMetrics();

    // On touch devices starting in portrait, enter fullscreen + lock hardware landscape on first tap
    const isTouchDevice =
      typeof navigator !== 'undefined' &&
      (navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);
    const onFirstTouchInPortrait = () => {
      if (isTouchDevice && window.innerHeight > window.innerWidth && !document.fullscreenElement) {
        document.documentElement
          .requestFullscreen?.()
          .then(() => tryLockLandscape())
          .catch(() => tryLockLandscape());
      } else {
        tryLockLandscape();
      }
      window.removeEventListener('pointerdown', onFirstTouchInPortrait);
    };
    window.addEventListener('pointerdown', onFirstTouchInPortrait, { passive: true });
    window.addEventListener('resize', syncViewportMetrics);
    window.addEventListener('orientationchange', syncViewportMetrics);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onFirstTouchInPortrait);
      window.removeEventListener('resize', syncViewportMetrics);
      window.removeEventListener('orientationchange', syncViewportMetrics);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  // Reset residual movement inputs and aim zoom when switching between on-foot and vehicle controls
  useEffect(() => {
    controlInputRef.current.throttle = 0;
    controlInputRef.current.brake = 0;
    controlInputRef.current.steer = 0;
    if (!telemetry.onFoot) {
      setAiming(false);
    }
  }, [telemetry.onFoot]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen?.()
        .then(() => {
          const orientationApi = window.screen?.orientation as
            | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
            | undefined;
          orientationApi?.lock?.('landscape').catch(() => undefined);
        })
        .catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  };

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
  const resolvedGfx = resolveGraphicsProfile(profile.graphicsQuality);
  const gfxTierLabel = resolvedGfx.tier.charAt(0).toUpperCase() + resolvedGfx.tier.slice(1);
  const gfxBadgeText =
    profile.graphicsQuality === 'auto' ? `Auto (${gfxTierLabel})` : gfxTierLabel;
  const cycleGraphicsQuality = () => {
    const order = resolvedGfx.isAndroid
      ? GRAPHICS_ORDER.filter((q) => q !== 'low')
      : GRAPHICS_ORDER;
    setProfile((prev) => {
      const idx = order.indexOf(prev.graphicsQuality);
      const next = order[(idx >= 0 ? idx + 1 : 0) % order.length];
      return { ...prev, graphicsQuality: next };
    });
  };

  return (
    <div
      className={`landscape-stage select-none ${
        viewportMetrics.isPortrait ? 'landscape-stage--rotated' : ''
      }`}
    >
      {/* Dedicated Isolated 3D WebGL Canvas */}
      <TaxiCanvas
        taxiId={profile.selectedTaxiId}
        upgrades={profile.upgrades}
        graphicsQuality={profile.graphicsQuality}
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
        homeMenuOpen={homeMenuOpen}
        onGameOver={setGameOverState}
        aiming={aiming}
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
      <div
        className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between safe-hud-padding p-2 sm:p-4"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* TOP BAR */}
        <div className="flex items-start justify-between gap-2 sm:gap-3 w-full min-w-0">
          {/* Top-Left District & Route Strip */}
          <div className="flex flex-col gap-1.5 items-start min-w-0 shrink max-w-[205px] sm:max-w-[260px] lg:max-w-[270px] xl:max-w-[330px]">
            {isShortLandscape ? (
              <div
                onClick={() => setFullscreenMapOpen(true)}
                className="bg-slate-950/90 border border-white/15 rounded-lg px-2 py-1 pointer-events-auto shadow-lg cursor-pointer flex items-center gap-1 text-[10px] font-mono-tabular whitespace-nowrap"
                title="Tap to open Full-Screen Cape Town Map"
              >
                <span className="text-emerald-400 font-bold">R{profile.money.toLocaleString()}</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-200">{telemetry.passengers}/{telemetry.maxPassengers}</span>
                <span className="text-slate-500">·</span>
                <span className="text-sky-300">{telemetry.fuel}%</span>
                <span className="text-slate-500">·</span>
                <span className="text-amber-300 truncate max-w-[78px]">{telemetry.nearestRankName || 'CBD'}</span>
              </div>
            ) : (
              <div className="bg-slate-950/88 border border-white/15 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 pointer-events-auto shadow-lg w-full">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400">
                  <span className="font-display font-bold text-amber-400 text-xs sm:text-sm whitespace-nowrap">
                    Mzansi Law &amp; Taxi
                  </span>
                  <span>·</span>
                  <span className="text-slate-200 truncate">{telemetry.currentArea}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs font-mono-tabular">
                  <span className="text-emerald-400 font-bold sm:text-sm">R {profile.money.toLocaleString()}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-200">
                    Pax {telemetry.passengers}/{telemetry.maxPassengers}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className={telemetry.fuel < 20 ? 'text-red-400 font-bold' : 'text-sky-300'}>
                    Fuel {telemetry.fuel}%
                  </span>
                  <span className="hidden sm:inline text-slate-500">·</span>
                  <span className={`hidden sm:inline ${telemetry.health < 45 ? 'text-amber-400' : 'text-slate-300'}`}>
                    Shocks {telemetry.health}%
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 flex items-center gap-2 truncate">
                  <span className="truncate">Rank: {telemetry.nearestRankName} ({telemetry.nearestRankDist}m)</span>
                  {telemetry.policeChaseActive && (
                    <span className="text-red-400 font-bold flex items-center gap-1 shrink-0">
                      <ShieldAlert className="w-3 h-3" /> SAPS
                    </span>
                  )}
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[10px] sm:text-[11px] leading-snug">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-300 truncate">{telemetry.vehicleLabel}</span>
                    <span className="text-emerald-300 font-mono-tabular shrink-0">{telemetry.activeJobProgress}</span>
                  </div>
                  <div className="text-slate-300 truncate mt-0.5">{telemetry.activeJobObjective}</div>
                </div>
              </div>
            )}

            {/* Android Quick Drawer + Fullscreen Strip */}
            <div className="flex lg:hidden flex-wrap items-center gap-1 pointer-events-auto">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className={`evo-glass-btn rounded-lg font-semibold text-white flex items-center gap-1 active:scale-95 ${
                  isShortLandscape ? 'min-h-[30px] px-2 py-0.5 text-[10px]' : 'min-h-[40px] px-3 py-1.5 text-xs'
                }`}
              >
                {mobileMenuOpen ? (
                  <X className={`${isShortLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-white`} />
                ) : (
                  <Menu className={`${isShortLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-white`} />
                )}
                Menu
              </button>
              <button
                type="button"
                onClick={() =>
                  setCameraMode((prev) => CAMERA_ORDER[(CAMERA_ORDER.indexOf(prev) + 1) % CAMERA_ORDER.length])
                }
                className={`evo-glass-btn rounded-lg font-medium text-white flex items-center gap-1 active:scale-95 ${
                  isShortLandscape ? 'min-h-[30px] px-2 py-0.5 text-[10px]' : 'min-h-[40px] px-2.5 py-1.5 text-xs'
                }`}
              >
                <Camera className={isShortLandscape ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                <span>{CAMERA_LABELS[cameraMode].split(' ')[0]}</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreenMapOpen(true)}
                className={`evo-glass-btn rounded-lg font-semibold text-amber-300 border-amber-400/60 flex items-center gap-1 active:scale-95 ${
                  isShortLandscape ? 'min-h-[30px] px-2 py-0.5 text-[10px]' : 'min-h-[40px] px-2.5 py-1.5 text-xs'
                }`}
                title="Open Full Cape Town Map"
                aria-label="Open Full Cape Town Map"
              >
                <MapIcon className={isShortLandscape ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                <span>Map</span>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className={`evo-glass-btn rounded-lg text-white flex items-center gap-1 justify-center active:scale-95 ${
                  isShortLandscape ? 'min-h-[30px] px-2 py-0.5 text-[10px]' : 'min-h-[40px] min-w-[40px] px-2'
                }`}
                title="Toggle Fullscreen"
                aria-label="Toggle Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className={`${isShortLandscape ? 'w-3 h-3' : 'w-4 h-4'} text-white`} />
                ) : (
                  <Maximize2 className={isShortLandscape ? 'w-3 h-3' : 'w-4 h-4'} />
                )}
                {isShortLandscape && <span>{isFullscreen ? 'Exit' : 'Full'}</span>}
              </button>
              {hudCollapsed && (
                <button
                  type="button"
                  onClick={() => setHudCollapsed(false)}
                  className="evo-glass-btn min-h-[30px] px-2 py-0.5 rounded-lg text-white text-[10px] font-bold flex items-center gap-1"
                >
                  <ChevronUp className="w-3 h-3" /> Controls
                </button>
              )}
            </div>
            <GlbDiagnosticBadge isCompact={isShortLandscape} />
          </div>

          {/* Top-Center Action Buttons (wraps cleanly so Minimap never overflows off-screen) */}
          <div className="hidden lg:flex flex-1 min-w-0 max-w-[760px] flex-wrap items-center justify-center gap-1 evo-glass-panel rounded-xl p-1 pointer-events-auto">
            <button
              type="button"
              onClick={() => setHomeMenuOpen(true)}
              className="evo-glass-btn px-2 py-1 rounded-lg text-white text-[11px] font-display font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border-emerald-300/75"
              title="Return to Role Selection Home Menu"
            >
              <RotateCcw className="w-3 h-3 text-emerald-300" /> Roles
            </button>
            <button
              type="button"
              onClick={() => setFullscreenMapOpen(true)}
              className="evo-glass-btn px-2 py-1 rounded-lg text-amber-300 border-amber-400/60 text-[11px] font-display font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Open Full Cape Town GPS Map"
            >
              <MapIcon className="w-3 h-3 text-amber-400" /> Map
            </button>
            <button
              type="button"
              onClick={() => setGarageOpen(true)}
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Wrench className="w-3 h-3 text-white" /> Garage
            </button>
            <button
              type="button"
              onClick={() => setRadioOpen(true)}
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Radio className="w-3 h-3 text-white" /> {currentStation?.name.split(' ')[0]}
            </button>
            <button
              type="button"
              onClick={() => setMultiplayerOpen(true)}
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Users className="w-3 h-3 text-white" /> Online ({remotePlayersList.length + 1})
            </button>
            <button
              type="button"
              onClick={() => setObjectsOpen(true)}
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Box className="w-3 h-3 text-white" /> 3D
            </button>
            <button
              type="button"
              onClick={() => setPeakHour((p) => !p)}
              className={`evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 ${
                peakHour ? 'border-emerald-300/80 text-white' : 'text-white/85'
              }`}
            >
              {peakHour ? 'Peak' : 'Off-Peak'}
            </button>
            <button
              type="button"
              onClick={() => setWeatherSetting((prev) => WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length])}
              title="Cycle Cape Town Weather (B)"
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              {telemetry.activeWeather === 'storm' ? (
                <CloudLightning className="w-3 h-3 text-white" />
              ) : telemetry.activeWeather === 'drizzle' ? (
                <CloudRain className="w-3 h-3 text-white" />
              ) : (
                <Sun className="w-3 h-3 text-white" />
              )}
              {weatherSetting === 'auto'
                ? `${telemetry.activeWeather === 'storm' ? 'Storm' : telemetry.activeWeather === 'drizzle' ? 'Rain' : 'Clear'}`
                : weatherSetting === 'storm'
                  ? 'Storm'
                  : weatherSetting === 'drizzle'
                    ? 'Rain'
                    : 'Sunny'}
            </button>
            <button
              type="button"
              onClick={() => setTimeOfDay((t) => (t === 'dusk' ? 'day' : 'dusk'))}
              title="Toggle Cape Town Sunset Dusk / Daylight"
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              {timeOfDay === 'dusk' ? <Moon className="w-3 h-3 text-white" /> : <Sun className="w-3 h-3 text-white" />}
              {timeOfDay === 'dusk' ? 'Dusk' : 'Day'}
            </button>
            <button
              type="button"
              onClick={cycleGraphicsQuality}
              title="Cycle 3D Graphics Quality (Low preset recommended for Samsung A05s / budget phones)"
              className="evo-glass-btn px-2 py-1 rounded-lg text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3 h-3 text-white" /> {gfxBadgeText}
            </button>
            <button
              type="button"
              onClick={() => (isInstallable ? void install() : setInstallOpen(true))}
              className="evo-glass-btn px-2 py-1 rounded-lg text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Download className="w-3 h-3" /> APK
            </button>
          </div>

          {/* Top-Right Minimap + Tachometer Gauge (pinned shrink-0 so always visible) */}
          <div className="flex flex-col items-end gap-2 shrink-0 z-20">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFullscreenMapOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFullscreenMapOpen(true);
                }
              }}
              className="cursor-pointer pointer-events-auto shrink-0"
              title="Tap to open Full-Screen Cape Town Map"
            >
              <Minimap
                px={minimapData.px}
                pz={minimapData.pz}
                pHeading={minimapData.pHeading}
                traffic={minimapData.traffic}
                peds={minimapData.peds}
                remotePlayers={remotePlayersList}
                collisionStrikes={telemetry.collisionStrikes}
                jobTarget={minimapData.jobTarget}
                activeIncident={minimapData.activeIncident}
                isCompact={isShortLandscape}
                onSelectRank={(rx, rz, name) => {
                  actionsRef.current?.teleportToRank(rx, rz);
                  addVoiceToast('Dispatch', `Jumped to ${name} Rank`, 'radio');
                }}
              />
            </div>
            {viewportMetrics.stageHeight >= 470 && (
              <div className="hidden md:block">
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
            )}
          </div>
        </div>

        {/* ANDROID / MOBILE QUICK ACTION SHEET */}
        {mobileMenuOpen && (
          <div className="lg:hidden pointer-events-auto mx-auto w-full max-w-md bg-slate-950/95 border border-white/15 rounded-2xl p-3 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-display font-bold text-amber-400">Cab &amp; Simulator Controls</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setHomeMenuOpen(true);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" /> Roles
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setFullscreenMapOpen(true);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold flex items-center justify-center gap-1.5"
              >
                <MapIcon className="w-3.5 h-3.5 text-amber-400" /> Full Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setGarageOpen(true);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" /> Garage
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setRadioOpen(true);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-sky-300 flex items-center justify-center gap-1.5"
              >
                <Radio className="w-3.5 h-3.5" /> Radio
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMultiplayerOpen(true);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-emerald-300 flex items-center justify-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5" /> Online ({remotePlayersList.length + 1})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setObjectsOpen(true);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-emerald-300 flex items-center justify-center gap-1.5"
              >
                <Box className="w-3.5 h-3.5" /> 3D Props
              </button>
              <button
                type="button"
                onClick={() =>
                  setWeatherSetting((prev) => WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length])
                }
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-sky-200 flex items-center justify-center gap-1.5"
              >
                <CloudRain className="w-3.5 h-3.5" />
                {telemetry.activeWeather === 'storm' ? 'Storm' : telemetry.activeWeather === 'drizzle' ? 'Rain' : 'Sunny'}
              </button>
              <button
                type="button"
                onClick={() => setTimeOfDay((t) => (t === 'dusk' ? 'day' : 'dusk'))}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-purple-200 flex items-center justify-center gap-1.5"
              >
                {timeOfDay === 'dusk' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                {timeOfDay === 'dusk' ? 'Dusk' : 'Day'}
              </button>
              <button
                type="button"
                onClick={() => setTransmission((t) => (t === 'manual' ? 'auto' : 'manual'))}
                className={`min-h-[44px] px-2 rounded-xl flex items-center justify-center ${
                  transmission === 'auto' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-900 text-amber-300'
                }`}
              >
                {transmission === 'auto' ? 'Auto Gear' : 'Manual'}
              </button>
              <button
                type="button"
                onClick={() => setSportMode((s) => !s)}
                className={`min-h-[44px] px-2 rounded-xl font-bold flex items-center justify-center ${
                  sportMode ? 'bg-red-500/25 text-red-200' : 'bg-slate-900 text-slate-300'
                }`}
              >
                {sportMode ? 'SPORT ON' : 'SPORT'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setEngineOn((prev) => {
                    if (!prev) audioEngine.playStarterCrank();
                    return !prev;
                  })
                }
                className={`min-h-[44px] px-2 rounded-xl flex items-center justify-center ${
                  engineOn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-950/70 text-red-300'
                }`}
              >
                {engineOn ? 'Engine On' : 'Start Engine'}
              </button>
              <button
                type="button"
                onClick={() => setWiperMode((prev) => WIPER_ORDER[(WIPER_ORDER.indexOf(prev) + 1) % WIPER_ORDER.length])}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-sky-200 flex items-center justify-center gap-1"
              >
                <Droplets className="w-3.5 h-3.5" /> Wiper: {wiperMode}
              </button>
              <button
                type="button"
                onClick={() => setHeadlightsOn((v) => !v)}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-yellow-200 flex items-center justify-center gap-1"
              >
                <Lightbulb className="w-3.5 h-3.5" /> {headlightsOn ? 'Lights On' : 'Lights Off'}
              </button>
              <button
                type="button"
                onClick={() => setSeatbeltOn((b) => !b)}
                className={`min-h-[44px] px-2 rounded-xl flex items-center justify-center gap-1 ${
                  seatbeltOn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" /> {seatbeltOn ? 'Belt On' : 'No Belt'}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.init();
                  const next = !muted;
                  setMuted(next);
                  audioEngine.setMuted(next);
                }}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-slate-200 flex items-center justify-center gap-1"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                {muted ? 'Muted' : 'Sound'}
              </button>
              <button
                type="button"
                onClick={() => setPeakHour((p) => !p)}
                className="min-h-[44px] px-2 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center"
              >
                {peakHour ? 'Peak Hour' : 'Off-Peak'}
              </button>
              <button
                type="button"
                onClick={cycleGraphicsQuality}
                className={`min-h-[44px] px-2 rounded-xl flex items-center justify-center gap-1 ${
                  resolvedGfx.tier === 'low'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-900 text-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                <span className="truncate">Gfx: {gfxBadgeText}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (isInstallable) void install();
                  else setInstallOpen(true);
                }}
                className="min-h-[38px] px-2 rounded-xl bg-amber-500 text-slate-950 font-bold flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> APK
              </button>
              <button
                type="button"
                onClick={() => {
                  setHudCollapsed((v) => !v);
                  setMobileMenuOpen(false);
                }}
                className="min-h-[38px] px-2 rounded-xl bg-slate-900 text-slate-200 flex items-center justify-center gap-1"
              >
                {hudCollapsed ? <ChevronUp className="w-3.5 h-3.5 text-amber-400" /> : <ChevronDown className="w-3.5 h-3.5 text-amber-400" />}
                {hudCollapsed ? 'Show HUD' : 'Hide HUD'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  toggleFullscreen();
                }}
                className="min-h-[38px] px-2 rounded-xl bg-slate-900 text-sky-300 flex items-center justify-center gap-1"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                {isFullscreen ? 'Exit Full' : 'Full View'}
              </button>
            </div>
          </div>
        )}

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

          {telemetry.onFoot && telemetry.nearbyVehicleLabel ? (
            <button
              type="button"
              onClick={() => {
                navigator.vibrate?.(14);
                actionsRef.current?.toggleEnterExitVehicle();
              }}
              className={`pointer-events-auto mt-1 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold flex flex-col items-center shadow-2xl border border-white/40 ${
                isShortLandscape ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2.5 text-xs'
              }`}
            >
              <span>Enter {telemetry.nearbyVehicleLabel} (G)</span>
              {telemetry.nearbyVehicleJobHint && !isShortLandscape && (
                <span className="text-[10px] font-semibold text-slate-900">{telemetry.nearbyVehicleJobHint}</span>
              )}
            </button>
          ) : (
            telemetry.onFoot && (
              <button
                type="button"
                onClick={() => {
                  navigator.vibrate?.(14);
                  actionsRef.current?.walkToNearestVehicle();
                }}
                className={`pointer-events-auto mt-1 rounded-xl font-bold flex items-center gap-1.5 shadow-2xl border border-white/30 ${
                  telemetry.autoWalkingToVehicle
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                } ${isShortLandscape ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs'}`}
              >
                <Footprints className="w-3.5 h-3.5" />
                {telemetry.autoWalkingToVehicle
                  ? 'Walking… (Tap to Stop)'
                  : `Walk to Vehicle${telemetry.nearestVehicleDist ? ` (${telemetry.nearestVehicleDist}m)` : ''}`}
              </button>
            )
          )}

          {telemetry.isAtPetrolStation && (
            <button
              type="button"
              onClick={() => actionsRef.current?.refuel()}
              className="pointer-events-auto mt-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-xl"
            >
              <Fuel className="w-4 h-4" /> Refuel Vehicle Tank (R24.50/L)
            </button>
          )}

          {(telemetry.collisionStrikes >= 4 || telemetry.health < 55) && !telemetry.onFoot && (
            <button
              type="button"
              onClick={() => actionsRef.current?.repairVehicle()}
              className="pointer-events-auto mt-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Wrench className="w-4 h-4" /> Quick Repair &amp; Reset Strikes ({telemetry.collisionStrikes}/5)
            </button>
          )}
        </div>

        {/* BUSTED Meter Bar Overlay */}
        {(telemetry.bustProgress ?? 0) > 0 && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-72 max-w-[88vw] bg-slate-950/95 border border-red-500/80 rounded-2xl p-2.5 shadow-2xl flex flex-col items-center">
            <div className="flex items-center justify-between w-full text-xs font-display font-bold text-red-400 mb-1">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> ARREST IN PROGRESS
              </span>
              <span className="font-mono-tabular">{telemetry.bustProgress}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-amber-500 to-red-500 transition-all duration-100"
                style={{ width: `${Math.min(100, telemetry.bustProgress || 0)}%` }}
              />
            </div>
          </div>
        )}

        {/* Center Crosshair Reticle when aiming or weapon drawn */}
        {(telemetry.weaponDrawn || (telemetry.onFoot && aiming)) && !homeMenuOpen && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-15">
            <div className="w-8 h-8 border border-red-400/80 rounded-full flex items-center justify-center shadow-[0_0_12px_rgba(239,68,68,0.6)]">
              <div className="w-1.5 h-1.5 bg-red-400 rounded-full" />
            </div>
          </div>
        )}

        {/* BOTTOM CONTROL DOCK */}
        <div className={`flex flex-col items-center ${isShortLandscape ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
          {!isShortLandscape && (
            <button
              type="button"
              onClick={() => setHudCollapsed((v) => !v)}
              className="pointer-events-auto min-h-[32px] px-3 py-1 rounded-t-lg evo-glass-btn border-b-0 text-[11px] text-white/90 hover:text-white flex items-center gap-1"
            >
              {hudCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {hudCollapsed ? 'Show Controls' : 'Hide Controls'}
            </button>
          )}

          {!hudCollapsed && (
            <div className="w-full flex items-end justify-between gap-2 sm:gap-3">
              {/* Left Column: Firearms Control Dock & Steering Controls */}
              <div className="flex flex-col items-start gap-1.5 pointer-events-auto">
                {telemetry.canUseWeapon && !homeMenuOpen && (
                  <div className="flex items-center gap-1.5 evo-glass-panel rounded-xl p-1.5 border border-amber-400/35 shadow-lg">
                    <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-1 rounded-md bg-slate-900/75 border border-white/15 text-[10px] font-bold text-amber-300 tracking-wide">
                      <Shield className="w-3 h-3 text-sky-400" />
                      {telemetry.role === 'security' || telemetry.vehicleKind === 'security'
                        ? 'SRG ARMED'
                        : telemetry.role === 'metro' || telemetry.vehicleKind === 'metro'
                          ? 'METRO'
                          : 'SAPS'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(25);
                        actionsRef.current?.fireWeapon();
                      }}
                      className="evo-glass-btn border-red-400/85 px-2.5 py-1.5 rounded-lg text-white font-bold text-xs flex items-center gap-1 shadow-[0_0_10px_rgba(239,68,68,0.45)] active:scale-95 transition-transform"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-red-300" />
                      <span>FIRE</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(10);
                        actionsRef.current?.toggleWeapon();
                      }}
                      className={`evo-glass-btn px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        telemetry.weaponDrawn
                          ? 'evo-glass-pedal--active text-white'
                          : 'text-white/90'
                      }`}
                      title="Draw / Holster firearm"
                    >
                      {telemetry.weaponDrawn ? 'Holster' : 'Draw'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(10);
                        actionsRef.current?.switchWeapon();
                      }}
                      className="evo-glass-btn px-2 py-1.5 rounded-lg text-amber-200 text-[11px] font-mono font-semibold"
                      title="Switch 9mm / R5 Rifle"
                    >
                      {telemetry.weaponKind === 'rifle' ? 'R5' : '9mm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(10);
                        actionsRef.current?.reloadWeapon();
                      }}
                      disabled={telemetry.reloading || (telemetry.ammo ?? 0) >= (telemetry.maxAmmo ?? 15)}
                      className={`evo-glass-btn px-2 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 ${
                        telemetry.reloading
                          ? 'border-red-400 text-red-200 animate-pulse'
                          : 'text-white disabled:opacity-40'
                      }`}
                      title="Reload firearm"
                    >
                      <RotateCcw className={`w-3 h-3 ${telemetry.reloading ? 'animate-spin' : ''}`} />
                      <span className="font-mono text-[10px]">
                        {telemetry.reloading ? '...' : `${telemetry.ammo ?? 0}/${telemetry.maxAmmo ?? 15}`}
                      </span>
                    </button>
                  </div>
                )}

                {telemetry.onFoot ? (
                  <WalkControls
                    controlInputRef={controlInputRef}
                    isCompact={isShortLandscape}
                    aiming={aiming || Boolean(telemetry.weaponDrawn)}
                    onToggleAim={() => {
                      const nextAim = !(aiming || Boolean(telemetry.weaponDrawn));
                      setAiming(nextAim);
                      if (telemetry.canUseWeapon && nextAim !== Boolean(telemetry.weaponDrawn)) {
                        actionsRef.current?.toggleWeapon();
                      }
                    }}
                  />
                ) : (
                  <SteeringControls
                    scheme={controlScheme}
                    visualSteerAngle={telemetry.steeringAngle}
                    controlInputRef={controlInputRef}
                    isCssRotated={viewportMetrics.isPortrait}
                    isCompact={isShortLandscape}
                    onToggleScheme={() =>
                      setControlScheme((s) => (s === 'wheel' ? 'arrows' : s === 'arrows' ? 'tilt' : 'wheel'))
                    }
                  />
                )}
              </div>

              {/* Ultra-Compact Mobile Single-Row Control Bar (fits cleanly on short Android landscape screens) */}
              <div
                className={`flex lg:hidden pointer-events-auto items-center justify-center ${
                  isShortLandscape ? 'flex-row gap-1 evo-glass-panel rounded-xl px-1.5 py-1' : 'flex-col gap-1.5 mb-1'
                }`}
              >
                <div
                  className={`flex items-center ${
                    isShortLandscape
                      ? 'gap-1 pr-1 border-r border-white/25'
                      : 'evo-glass-panel rounded-xl px-2.5 py-1.5 gap-2'
                  }`}
                >
                  <div className="text-center leading-none min-w-[28px]">
                    <div
                      className={`font-display font-bold text-white font-mono-tabular ${
                        isShortLandscape ? 'text-sm' : 'text-xl'
                      }`}
                    >
                      {telemetry.speedKmh}
                    </div>
                    <div className="text-[8px] text-white/75">KMH</div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {transmission === 'manual' && (
                      <button
                        type="button"
                        onClick={() => actionsRef.current?.shiftDown()}
                        className={`evo-glass-btn rounded-md text-white font-bold ${
                          isShortLandscape ? 'w-6 h-6 text-xs' : 'w-8 h-8 text-sm'
                        }`}
                      >
                        -
                      </button>
                    )}
                    <div
                      className={`rounded-full evo-glass-btn flex items-center justify-center font-display font-bold text-white ${
                        isShortLandscape ? 'w-6 h-6 text-xs' : 'w-8 h-8 text-sm'
                      }`}
                    >
                      {gearLabel}
                    </div>
                    {transmission === 'manual' && (
                      <button
                        type="button"
                        onClick={() => actionsRef.current?.shiftUp()}
                        className={`evo-glass-btn rounded-md text-white font-bold ${
                          isShortLandscape ? 'w-6 h-6 text-xs' : 'w-8 h-8 text-sm'
                        }`}
                      >
                        +
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.vibrate?.(16);
                      actionsRef.current?.honk();
                    }}
                    className={`evo-glass-btn touch-manipulation rounded-lg font-bold active:scale-95 ${
                      isShortLandscape ? 'min-h-[30px] px-2 text-[10px]' : 'min-h-[42px] px-2.5 rounded-xl text-xs'
                    } ${
                      telemetry.sirenActive
                        ? 'evo-glass-pedal--active border-red-400 text-red-200'
                        : 'text-white'
                    }`}
                  >
                    {telemetry.vehicleKind === 'security'
                      ? telemetry.sirenActive
                        ? 'Strobe'
                        : 'Strobe'
                      : telemetry.vehicleKind === 'saps' ||
                          telemetry.vehicleKind === 'metro' ||
                          telemetry.vehicleKind === 'ambulance'
                        ? telemetry.sirenActive
                          ? 'Siren!'
                          : 'Siren'
                        : 'Hoot'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.vibrate?.(10);
                      actionsRef.current?.toggleDoorPickup();
                    }}
                    className={`evo-glass-btn rounded-lg font-semibold active:scale-95 ${
                      isShortLandscape ? 'min-h-[30px] px-2 text-[10px]' : 'min-h-[42px] px-2.5 rounded-xl text-xs'
                    } ${
                      telemetry.doorOpen
                        ? 'evo-glass-pedal--active border-emerald-300 text-emerald-200 font-bold'
                        : 'text-white'
                    }`}
                  >
                    Door
                  </button>
                  {telemetry.onFoot && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(12);
                        actionsRef.current?.walkToNearestVehicle();
                      }}
                      className={`evo-glass-btn rounded-lg font-bold flex items-center gap-0.5 active:scale-95 ${
                        isShortLandscape ? 'min-h-[30px] px-2 text-[10px]' : 'min-h-[42px] px-2.5 rounded-xl text-xs'
                      } ${
                        telemetry.autoWalkingToVehicle
                          ? 'evo-glass-pedal--active border-emerald-300 text-emerald-200'
                          : 'text-white'
                      }`}
                    >
                      <Footprints className="w-3 h-3" />
                      {telemetry.autoWalkingToVehicle ? 'Stop' : 'Walk'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.vibrate?.(14);
                      actionsRef.current?.toggleEnterExitVehicle();
                    }}
                    className={`evo-glass-btn rounded-lg font-bold active:scale-95 ${
                      isShortLandscape ? 'min-h-[30px] px-2 text-[10px]' : 'min-h-[42px] px-2.5 rounded-xl text-xs'
                    } ${
                      telemetry.onFoot
                        ? 'evo-glass-pedal--active text-white'
                        : 'text-white'
                    }`}
                  >
                    {telemetry.onFoot ? 'Enter' : 'Exit'}
                  </button>
                  {isShortLandscape && (
                    <button
                      type="button"
                      onClick={() => setHeadlightsOn((v) => !v)}
                      className="evo-glass-btn min-h-[30px] w-7 rounded-lg flex items-center justify-center"
                      aria-label="Toggle Headlights"
                    >
                      <Lightbulb className={`w-3.5 h-3.5 ${headlightsOn ? 'text-emerald-300' : 'text-white/60'}`} />
                    </button>
                  )}
                </div>
              </div>

              {/* Desktop Center: Speedometer, RPM, Gear Shifter, Camera, Horn, Door */}
              <div className="hidden lg:flex evo-glass-panel rounded-2xl px-4 py-3 pointer-events-auto flex-col items-center gap-2 max-w-xl">
                <div className="flex items-center gap-5">
                  <div className="text-center">
                    <div className="font-display font-bold text-3xl text-white font-mono-tabular leading-none">
                      {telemetry.speedKmh}
                    </div>
                    <div className="text-[10px] text-white/75 mt-0.5">KM/H</div>
                  </div>

                  {/* RPM Bar */}
                  <div className="w-36">
                    <div className="flex justify-between text-[10px] text-white/80 font-mono-tabular mb-1">
                      <span>RPM</span>
                      <span>{telemetry.rpm}</span>
                    </div>
                    <div className="h-2 bg-black/35 border border-white/25 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-75 ${
                          telemetry.rpm > 5800 ? 'bg-red-500' : 'bg-emerald-400'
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
                      className="evo-glass-btn w-7 h-7 rounded-md text-white font-bold text-sm"
                      title="Shift Down (Q)"
                    >
                      -
                    </button>
                    <div className="w-9 h-9 rounded-full evo-glass-btn flex items-center justify-center font-display font-bold text-lg text-white">
                      {gearLabel}
                    </div>
                    <button
                      type="button"
                      onClick={() => actionsRef.current?.shiftUp()}
                      className="evo-glass-btn w-7 h-7 rounded-md text-white font-bold text-sm"
                      title="Shift Up (E)"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Quick Action Strip */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-white/20 w-full">
                  <button
                    type="button"
                    onClick={() => setTransmission((t) => (t === 'manual' ? 'auto' : 'manual'))}
                    title="Toggle Automatic / Manual Transmission (T)"
                    className={`evo-glass-btn px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                      transmission === 'auto'
                        ? 'border-emerald-300/80 text-white'
                        : 'text-white/90'
                    }`}
                  >
                    {transmission === 'auto' ? 'Auto Gear (T)' : 'Manual (Q/E)'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCameraMode((prev) => CAMERA_ORDER[(CAMERA_ORDER.indexOf(prev) + 1) % CAMERA_ORDER.length])
                    }
                    className="evo-glass-btn px-2.5 py-1 rounded-md text-[11px] font-medium text-white flex items-center gap-1 whitespace-nowrap"
                  >
                    <Camera className="w-3 h-3 text-white" /> {CAMERA_LABELS[cameraMode]}
                  </button>
                  {telemetry.vehicleKind === 'taxi' && !telemetry.onFoot && (
                    <button
                      type="button"
                      onClick={() => setCameraMode((prev) => (prev === 'cabin' ? 'chase' : 'cabin'))}
                      title="Toggle Quantum GLX Passenger Cabin Interior View"
                      className={`evo-glass-btn px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap ${
                        cameraMode === 'cabin'
                          ? 'evo-glass-pedal--active text-white font-bold'
                          : 'text-white'
                      }`}
                    >
                      <Users className="w-3 h-3" /> Cabin ({telemetry.passengers})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => actionsRef.current?.honk()}
                    className={`evo-glass-btn touch-manipulation px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                      telemetry.sirenActive
                        ? 'evo-glass-pedal--active border-red-400 text-red-200'
                        : 'text-white'
                    }`}
                  >
                    {telemetry.vehicleKind === 'security'
                      ? telemetry.sirenActive
                        ? 'Strobe ON (H)'
                        : 'Strobe (H)'
                      : telemetry.vehicleKind === 'saps' ||
                          telemetry.vehicleKind === 'metro' ||
                          telemetry.vehicleKind === 'ambulance'
                        ? telemetry.sirenActive
                          ? 'Siren ON (H)'
                          : 'Siren (H)'
                        : 'Hoot (H)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current?.toggleDoorPickup()}
                    className={`evo-glass-btn px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                      telemetry.doorOpen ? 'evo-glass-pedal--active border-emerald-300 text-emerald-200 font-bold' : 'text-white'
                    }`}
                  >
                    Door (F)
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current?.toggleEnterExitVehicle()}
                    className={`evo-glass-btn px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                      telemetry.onFoot
                        ? 'evo-glass-pedal--active text-white'
                        : 'text-white'
                    }`}
                    title="Step out of or enter any vehicle (G)"
                  >
                    {telemetry.onFoot ? 'Enter Vehicle (G)' : 'Exit Vehicle (G)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWiperMode((prev) => WIPER_ORDER[(WIPER_ORDER.indexOf(prev) + 1) % WIPER_ORDER.length])}
                    className={`evo-glass-btn px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap ${
                      telemetry.wiperActive ? 'border-emerald-300/80 text-white' : 'text-white/90'
                    }`}
                    title="Cycle Windshield Wipers (V)"
                  >
                    <Droplets className={`w-3 h-3 ${telemetry.wiperActive ? 'text-emerald-300' : 'text-white/80'}`} />
                    Wiper: {wiperMode.toUpperCase()}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeatbeltOn((b) => !b)}
                    className={`evo-glass-btn px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap ${
                      seatbeltOn ? 'border-emerald-400/80 text-emerald-300' : 'border-red-400/75 text-red-200'
                    }`}
                    title="Toggle Driver Seatbelt"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {seatbeltOn ? 'Belt On' : 'No Belt'}
                  </button>
                  {!telemetry.onFoot && (
                    <div className="flex items-center gap-0.5 px-0.5 py-0.5 rounded-md bg-black/30 border border-white/30">
                      <button
                        type="button"
                        onClick={() => actionsRef.current?.toggleIndicator('left')}
                        className={`p-1 rounded transition-colors ${
                          telemetry.indicatorMode === 'left' || telemetry.indicatorMode === 'hazard'
                            ? telemetry.indicatorBlinkOn
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-white/25 text-white'
                            : 'text-white/80 hover:bg-white/15 hover:text-white'
                        }`}
                        title="Left Indicator ([)"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => actionsRef.current?.toggleIndicator('hazard')}
                        className={`p-1 rounded transition-colors ${
                          telemetry.indicatorMode === 'hazard'
                            ? telemetry.indicatorBlinkOn
                              ? 'bg-red-500 text-white'
                              : 'bg-red-500/30 text-red-200'
                            : 'text-white/80 hover:bg-white/15 hover:text-red-300'
                        }`}
                        title="Hazard Lights (X)"
                      >
                        <TriangleAlert className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => actionsRef.current?.toggleIndicator('right')}
                        className={`p-1 rounded transition-colors ${
                          telemetry.indicatorMode === 'right' || telemetry.indicatorMode === 'hazard'
                            ? telemetry.indicatorBlinkOn
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-white/25 text-white'
                            : 'text-white/80 hover:bg-white/15 hover:text-white'
                        }`}
                        title="Right Indicator (])"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setHeadlightsOn((v) => !v)}
                    className="evo-glass-btn p-1.5 rounded-md text-white"
                    title="Headlights (L)"
                  >
                    <Lightbulb className={`w-3.5 h-3.5 ${headlightsOn ? 'text-emerald-300' : 'text-white/60'}`} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="evo-glass-btn p-1.5 rounded-md text-white"
                    title="Fullscreen"
                  >
                    {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-white" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.init();
                      const next = !muted;
                      setMuted(next);
                      audioEngine.setMuted(next);
                    }}
                    className="evo-glass-btn p-1.5 rounded-md text-white"
                    title="Mute / Unmute Audio"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5 text-red-300" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}
                  </button>
                </div>
              </div>

              {/* Right Column: Mini Indicator Dock Directly Above Pedals */}
              <div className="flex flex-col items-end gap-1 pointer-events-auto">
                {!telemetry.onFoot && (
                  <div className="flex items-center gap-1 evo-glass-panel rounded-lg px-1.5 py-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(8);
                        actionsRef.current?.toggleIndicator('left');
                      }}
                      aria-label="Left Indicator"
                      className={`flex items-center justify-center rounded transition-colors ${
                        isShortLandscape ? 'w-6 h-5' : 'w-7 h-5 sm:w-8 sm:h-6'
                      } ${
                        telemetry.indicatorMode === 'left' || telemetry.indicatorMode === 'hazard'
                          ? telemetry.indicatorBlinkOn
                            ? 'bg-emerald-400 border border-white text-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                            : 'evo-glass-btn border-emerald-300/70 text-emerald-200'
                          : 'evo-glass-btn text-white/90'
                      }`}
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(10);
                        actionsRef.current?.toggleIndicator('hazard');
                      }}
                      aria-label="Hazard Lights"
                      className={`flex items-center justify-center rounded transition-colors ${
                        isShortLandscape ? 'w-6 h-5' : 'w-7 h-5 sm:w-8 sm:h-6'
                      } ${
                        telemetry.indicatorMode === 'hazard'
                          ? telemetry.indicatorBlinkOn
                            ? 'bg-red-500 border border-white text-white shadow-[0_0_8px_rgba(239,68,68,0.8)]'
                            : 'evo-glass-btn border-red-400/70 text-red-200'
                          : 'evo-glass-btn text-red-300'
                      }`}
                    >
                      <TriangleAlert className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(8);
                        actionsRef.current?.toggleIndicator('right');
                      }}
                      aria-label="Right Indicator"
                      className={`flex items-center justify-center rounded transition-colors ${
                        isShortLandscape ? 'w-6 h-5' : 'w-7 h-5 sm:w-8 sm:h-6'
                      } ${
                        telemetry.indicatorMode === 'right' || telemetry.indicatorMode === 'hazard'
                          ? telemetry.indicatorBlinkOn
                            ? 'bg-emerald-400 border border-white text-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                            : 'evo-glass-btn border-emerald-300/70 text-emerald-200'
                          : 'evo-glass-btn text-white/90'
                      }`}
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* Multi-Touch Captured Circular Handbrake Icon Button + Enlarged Brake & Gas Pedals */}
                <div className={`flex items-end touch-none ${isShortLandscape ? 'gap-2' : 'gap-2.5 sm:gap-3'}`}>
                  <button
                    type="button"
                    aria-label="Handbrake"
                    title="Hold for Handbrake (Space)"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      controlInputRef.current.handbrake = true;
                      setPedalsActive((p) => ({ ...p, park: true }));
                      navigator.vibrate?.(10);
                    }}
                    onPointerUp={() => {
                      controlInputRef.current.handbrake = false;
                      setPedalsActive((p) => ({ ...p, park: false }));
                    }}
                    onPointerCancel={() => {
                      controlInputRef.current.handbrake = false;
                      setPedalsActive((p) => ({ ...p, park: false }));
                    }}
                    onLostPointerCapture={() => {
                      controlInputRef.current.handbrake = false;
                      setPedalsActive((p) => ({ ...p, park: false }));
                    }}
                    className={`rounded-full touch-none transition-transform flex items-center justify-center mb-1 ${
                      isShortLandscape ? 'w-12 h-12' : 'w-14 h-14 sm:w-16 sm:h-16'
                    } ${
                      pedalsActive.park
                        ? 'evo-glass-pedal--active border-red-300 scale-95 text-red-200'
                        : 'evo-glass-btn text-white/95'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className={isShortLandscape ? 'w-6 h-6' : 'w-7 h-7 sm:w-8 sm:h-8'}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="6.5" />
                      <path d="M4.2 7.5a9.5 9.5 0 0 0 0 9" />
                      <path d="M19.8 7.5a9.5 9.5 0 0 1 0 9" />
                      <path d="M10.5 15V9h2.2a1.8 1.8 0 0 1 0 3.6h-2.2" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      audioEngine.init();
                      controlInputRef.current.brake = 1;
                      setPedalsActive((p) => ({ ...p, brake: true }));
                    }}
                    onPointerUp={() => {
                      controlInputRef.current.brake = 0;
                      setPedalsActive((p) => ({ ...p, brake: false }));
                    }}
                    onPointerCancel={() => {
                      controlInputRef.current.brake = 0;
                      setPedalsActive((p) => ({ ...p, brake: false }));
                    }}
                    onLostPointerCapture={() => {
                      controlInputRef.current.brake = 0;
                      setPedalsActive((p) => ({ ...p, brake: false }));
                    }}
                    className={`rounded-xl font-display font-bold touch-none transition-transform flex flex-col items-center justify-center gap-1 ${
                      isShortLandscape ? 'w-14 h-[72px] text-[10px]' : 'w-[64px] h-24 sm:w-[74px] sm:h-28 text-xs'
                    } ${
                      pedalsActive.brake
                        ? 'evo-glass-pedal--active border-red-300 scale-95 text-white'
                        : 'evo-glass-pedal text-white/95'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 opacity-80" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 8l5 5 5-5" />
                      <path d="M7 14l5 5 5-5" />
                    </svg>
                    <span>BRAKE</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      audioEngine.init();
                      controlInputRef.current.throttle = 1;
                      setPedalsActive((p) => ({ ...p, gas: true }));
                    }}
                    onPointerUp={() => {
                      controlInputRef.current.throttle = 0;
                      setPedalsActive((p) => ({ ...p, gas: false }));
                    }}
                    onPointerCancel={() => {
                      controlInputRef.current.throttle = 0;
                      setPedalsActive((p) => ({ ...p, gas: false }));
                    }}
                    onLostPointerCapture={() => {
                      controlInputRef.current.throttle = 0;
                      setPedalsActive((p) => ({ ...p, gas: false }));
                    }}
                    className={`rounded-xl font-display font-bold touch-none transition-transform flex flex-col items-center justify-center gap-1 ${
                      isShortLandscape ? 'w-[60px] h-[84px] text-[10px]' : 'w-[72px] h-32 sm:w-[82px] sm:h-36 text-xs'
                    } ${
                      pedalsActive.gas
                        ? 'evo-glass-pedal--active scale-95 text-white'
                        : 'evo-glass-pedal text-white/95'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 opacity-80" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 16l5-5 5 5" />
                      <path d="M7 10l5-5 5 5" />
                    </svg>
                    <span>GAS</span>
                  </button>
                </div>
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
        onUploadGlb={(file, scale, role) => {
          actionsRef.current?.uploadGlb(
            file,
            scale,
            role,
            (obj, matchedVehicleLabel) => {
              if (matchedVehicleLabel) {
                addVoiceToast(
                  'Dispatch',
                  `Activated ${matchedVehicleLabel} in live patrols & Cape Town traffic!`,
                  'police'
                );
              } else {
                setPlacedObjects((prev) => [obj, ...prev]);
                addVoiceToast('Builder', `Loaded 3D model: ${obj.name}`, 'radio');
              }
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
        onSpawnRosterVehicle={(rosterId) => {
          actionsRef.current?.spawnRosterVehicle(rosterId, (label, isPolice) => {
            addVoiceToast(
              isPolice ? 'Metro Dispatch' : 'Traffic',
              `Spawned ${label} onto the road ahead!`,
              isPolice ? 'police' : 'radio'
            );
          });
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

      <FullscreenMapModal
        open={fullscreenMapOpen}
        px={minimapData.px}
        pz={minimapData.pz}
        pHeading={minimapData.pHeading}
        traffic={minimapData.traffic}
        peds={minimapData.peds}
        remotePlayers={remotePlayersList}
        collisionStrikes={telemetry.collisionStrikes}
        jobTarget={minimapData.jobTarget}
        activeIncident={minimapData.activeIncident}
        onRespondToIncident={() => actionsRef.current?.respondToIncidentScene()}
        onSelectRank={(x, z, name) => {
          actionsRef.current?.teleportToRank(x, z);
          addVoiceToast('Dispatch', `Jumped to ${name} Rank`, 'radio');
        }}
        onClose={() => setFullscreenMapOpen(false)}
      />

      {/* Role Selection Home Launch Menu */}
      {homeMenuOpen && (
        <HomeMenu
          selectedRole={selectedRole}
          onSelectRole={setSelectedRole}
          onOpenMap={() => setFullscreenMapOpen(true)}
          onStart={(role) => {
            audioEngine.init();
            setSelectedRole(role);
            setHomeMenuOpen(false);
            setGameOverState(null);
            actionsRef.current?.startRole(role);
          }}
          driverName={profile.driverName}
          money={profile.money}
        />
      )}

      {/* Busted, Job Failed & Job Complete Outcome Overlays */}
      <GameOverlayModal
        state={gameOverState}
        onRestart={() => actionsRef.current?.restartCurrentRoleOrJob()}
        onNextJob={() => actionsRef.current?.nextResponderJob()}
        onBackToMenu={() => {
          setGameOverState(null);
          setHomeMenuOpen(true);
        }}
      />
    </div>
  );
}
