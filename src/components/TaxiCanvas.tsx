import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import {
  CameraMode,
  CheckpointEncounter,
  CustomPropKind,
  HudTelemetry,
  PlacedObject3D,
  RemotePlayer,
  SLANG_VOICE_LINES,
  TAXI_MODELS,
  TimeOfDay,
  TransmissionMode,
  UpgradeState,
  WeatherMode,
  WeatherSetting,
  WiperMode,
} from '../types/game';
import {
  CAPE_TOWN_RANKS,
  PETROL_STATIONS,
  POTHOLES,
  ROADBLOCKS,
  WORLD_HALF_SIZE,
  X_ROADS,
  Z_ROADS,
  getDistrictName,
  getNearestRank,
  isPointOnRoad,
} from '../game/mapData';
import {
  EmergencyRig,
  PedestrianRig,
  TaxiRig,
  createCapeTownProp,
  createCivilianVehicle,
  createMetroAmbulance,
  createPedestrian,
  createPoliceVehicle,
  createSesfikileTaxi,
  makeHiaceLiveryMaterial,
  preloadHiaceObjModel,
} from '../game/models';
import { buildCapeTownWorld } from '../game/worldBuilder';
import { audioEngine } from '../game/audioEngine';

export interface ControlInputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (negative left, positive right)
  handbrake: boolean;
}

export interface SimulatorActions {
  shiftUp: () => void;
  shiftDown: () => void;
  toggleDoorPickup: () => void;
  honk: () => void;
  refuel: () => void;
  repairVehicle: () => void;
  teleportToRank: (x: number, z: number) => void;
  triggerPoliceChase: () => void;
  clearPoliceChase: () => void;
  spawnProp: (kind: Exclude<CustomPropKind, 'glb'>, label: string, scale: number) => PlacedObject3D;
  uploadGlb: (file: File, scale: number, onDone: (obj: PlacedObject3D) => void, onError: (msg: string) => void) => void;
  spawnGlbFromUrl: (url: string, label: string, scale: number, onDone: (obj: PlacedObject3D) => void, onError: (msg: string) => void) => void;
  removeProp: (id: string) => void;
  clearProps: () => void;
}

interface TaxiCanvasProps {
  taxiId: string;
  upgrades: UpgradeState;
  cameraMode: CameraMode;
  transmission: TransmissionMode;
  peakHour: boolean;
  headlightsOn: boolean;
  weatherSetting: WeatherSetting;
  wiperMode: WiperMode;
  timeOfDay: TimeOfDay;
  sportMode: boolean;
  engineOn: boolean;
  seatbeltOn: boolean;
  controlInputRef: React.MutableRefObject<ControlInputState>;
  remotePlayersRef: React.MutableRefObject<Map<string, RemotePlayer>>;
  actionsRef: React.MutableRefObject<SimulatorActions | null>;
  onTelemetry: (t: HudTelemetry) => void;
  onEarnMoney: (amount: number, label: string) => void;
  onSpendMoney: (amount: number) => boolean;
  onVoiceToast: (speaker: string, text: string, tone: 'gaardjie' | 'passenger' | 'police' | 'rage' | 'radio') => void;
  onCheckpointTrigger: (encounter: CheckpointEncounter) => void;
  onStateBroadcast: (state: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    passengers: number;
    honking: boolean;
  }) => void;
  onMinimapUpdate: (data: {
    px: number;
    pz: number;
    pHeading: number;
    traffic: { x: number; z: number; type: string }[];
    peds: { x: number; z: number; waving: boolean }[];
  }) => void;
}

interface TrafficAgent {
  group: THREE.Group;
  wheels: THREE.Group[];
  kind: 'sedan' | 'bakkie' | 'rival-taxi' | 'saps' | 'metro' | 'ambulance';
  rigEmergency?: EmergencyRig;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  posAlong: number;
  baseSpeed: number;
  curSpeed: number;
  aggressive: boolean;
  rageTimer: number;
}

interface PedAgent {
  rig: PedestrianRig;
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  waving: boolean;
  boardedCooldown: number;
  destinationRankIdx: number;
  walkPhase: number;
}

// Module-level preallocated math objects for zero-GC animation loop
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _skyDryCol = new THREE.Color(0x9bc4e2);
const _skyDuskCol = new THREE.Color(0x302247);
const _skyDrizzleCol = new THREE.Color(0x73879c);
const _skyStormCol = new THREE.Color(0x415163);
const _skyTargetCol = new THREE.Color();
const _skyDuskFogCol = new THREE.Color(0x52344d);
const _skyFlashCol = new THREE.Color(0xdbeafe);
const _roadDryCol = new THREE.Color(0xffffff);
const _roadWetCol = new THREE.Color(0x6e7785);
const _hemiDryCol = new THREE.Color(0xdbeafe);
const _hemiDuskCol = new THREE.Color(0xa78bfa);
const _hemiStormCol = new THREE.Color(0x94a3b8);
const _sunDayCol = new THREE.Color(0xfff1d6);
const _sunDuskCol = new THREE.Color(0xff9458);
const _oceanDryCol = new THREE.Color(0x0284c7);
const _oceanDuskCol = new THREE.Color(0x162642);
const _oceanStormCol = new THREE.Color(0x0f3b57);
const _smokeDummy = new THREE.Object3D();

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const TaxiCanvas: React.FC<TaxiCanvasProps> = ({
  taxiId,
  upgrades,
  cameraMode,
  transmission,
  peakHour,
  headlightsOn,
  weatherSetting,
  wiperMode,
  timeOfDay,
  sportMode,
  engineOn,
  seatbeltOn,
  controlInputRef,
  remotePlayersRef,
  actionsRef,
  onTelemetry,
  onEarnMoney,
  onSpendMoney,
  onVoiceToast,
  onCheckpointTrigger,
  onStateBroadcast,
  onMinimapUpdate,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store live React props in refs so WebGL scene never tears down on HUD state changes
  const propsRef = useRef({
    cameraMode,
    transmission,
    peakHour,
    headlightsOn,
    weatherSetting,
    wiperMode,
    timeOfDay,
    sportMode,
    engineOn,
    seatbeltOn,
    onTelemetry,
    onEarnMoney,
    onSpendMoney,
    onVoiceToast,
    onCheckpointTrigger,
    onStateBroadcast,
    onMinimapUpdate,
  });
  propsRef.current = {
    cameraMode,
    transmission,
    peakHour,
    headlightsOn,
    weatherSetting,
    wiperMode,
    timeOfDay,
    sportMode,
    engineOn,
    seatbeltOn,
    onTelemetry,
    onEarnMoney,
    onSpendMoney,
    onVoiceToast,
    onCheckpointTrigger,
    onStateBroadcast,
    onMinimapUpdate,
  };

  const sceneRefs = useRef<{
    scene: THREE.Scene | null;
    playerRig: TaxiRig | null;
    taxiId: string;
    upgrades: UpgradeState;
  }>({ scene: null, playerRig: null, taxiId, upgrades });

  // Rebuild player taxi mesh smoothly when user swaps taxi model or upgrades in garage
  useEffect(() => {
    const { scene, playerRig } = sceneRefs.current;
    if (!scene) return;
    const spec = TAXI_MODELS.find((m) => m.id === taxiId) || TAXI_MODELS[0];
    const nextRig = createSesfikileTaxi(spec, upgrades, spec.name.slice(0, 22));
    if (playerRig) {
      nextRig.group.position.copy(playerRig.group.position);
      nextRig.group.rotation.copy(playerRig.group.rotation);
      scene.remove(playerRig.group);
    } else {
      nextRig.group.position.set(-254, 0, -220);
    }
    scene.add(nextRig.group);
    sceneRefs.current.playerRig = nextRig;
    sceneRefs.current.taxiId = taxiId;
    sceneRefs.current.upgrades = upgrades;
  }, [taxiId, upgrades]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9bc4e2);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x9bc4e2, 0.0028);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(62, container.clientWidth / container.clientHeight, 0.15, 1100);
    camera.position.set(-254, 6, -234);

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x57534e, 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.position.set(160, 210, 120);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    const d = 140;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 520;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-140, 80, -160);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const worldRefs = buildCapeTownWorld(scene, maxAniso);

    // 3D Cape Town Winter Rain Streak System (centered dynamically around player)
    const rainCount = 1100;
    const rainPositions = new Float32Array(rainCount * 6);
    const rainBase = new Float32Array(rainCount * 4); // ox, oy, oz, speedScale
    for (let i = 0; i < rainCount; i++) {
      rainBase[i * 4] = (Math.random() - 0.5) * 64;
      rainBase[i * 4 + 1] = Math.random() * 26;
      rainBase[i * 4 + 2] = (Math.random() - 0.5) * 64;
      rainBase[i * 4 + 3] = 0.8 + Math.random() * 0.45;
    }
    const rainGeo = new THREE.BufferGeometry();
    const rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
    rainGeo.setAttribute('position', rainPosAttr);
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rainSegments = new THREE.LineSegments(rainGeo, rainMat);
    rainSegments.frustumCulled = false;
    rainSegments.visible = false;
    scene.add(rainSegments);

    // 3D Rear Tire Drift Smoke Pool
    const smokeCount = 48;
    const smokeGeo = new THREE.SphereGeometry(0.32, 7, 7);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
    smokeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    smokeInst.frustumCulled = false;
    const smokeSlots = Array.from({ length: smokeCount }, () => ({
      active: false,
      x: 0,
      y: -20,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.7,
    }));
    let smokeCursor = 0;
    _smokeDummy.position.set(0, -50, 0);
    _smokeDummy.scale.setScalar(0.001);
    _smokeDummy.updateMatrix();
    for (let i = 0; i < smokeCount; i++) {
      smokeInst.setMatrixAt(i, _smokeDummy.matrix);
    }
    smokeInst.instanceMatrix.needsUpdate = true;
    scene.add(smokeInst);

    // Player Taxi Rig
    const initialSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
    const initialRig = createSesfikileTaxi(initialSpec, sceneRefs.current.upgrades, initialSpec.name.slice(0, 22));
    initialRig.group.position.set(-254, 0, -210);
    scene.add(initialRig.group);
    sceneRefs.current.scene = scene;
    sceneRefs.current.playerRig = initialRig;

    // Spawn AI Traffic (SAPS Ford Rangers, Toyota Hilux, Metro Police Suzuki Double Cabs, Metro Ambulances, Sedans, Rival Taxis)
    const trafficAgents: TrafficAgent[] = [];
    const trafficSpecs: {
      kind: TrafficAgent['kind'];
      chassis?: 'ford-ranger' | 'toyota-hilux' | 'suzuki-double-cab';
      color?: string;
      aggressive: boolean;
    }[] = [
      { kind: 'saps', chassis: 'ford-ranger', aggressive: false },
      { kind: 'saps', chassis: 'toyota-hilux', aggressive: false },
      { kind: 'metro', chassis: 'suzuki-double-cab', aggressive: false },
      { kind: 'metro', chassis: 'ford-ranger', aggressive: false },
      { kind: 'ambulance', aggressive: false },
      { kind: 'rival-taxi', color: '#f8fafc', aggressive: true },
      { kind: 'rival-taxi', color: '#fef08a', aggressive: true },
      { kind: 'rival-taxi', color: '#e2e8f0', aggressive: true },
      { kind: 'bakkie', color: '#334155', aggressive: true },
      { kind: 'bakkie', color: '#b91c1c', aggressive: false },
      { kind: 'sedan', color: '#0369a1', aggressive: false },
      { kind: 'sedan', color: '#475569', aggressive: false },
      { kind: 'sedan', color: '#15803d', aggressive: false },
      { kind: 'sedan', color: '#f1f5f9', aggressive: true },
      { kind: 'saps', chassis: 'suzuki-double-cab', aggressive: false },
      { kind: 'ambulance', aggressive: false },
    ];

    trafficSpecs.forEach((ts, idx) => {
      let group: THREE.Group;
      let wheels: THREE.Group[];
      let rigEmergency: EmergencyRig | undefined;

      if (ts.kind === 'saps') {
        rigEmergency = createPoliceVehicle('SAPS', ts.chassis || 'ford-ranger');
        group = rigEmergency.group;
        wheels = rigEmergency.wheels;
      } else if (ts.kind === 'metro') {
        rigEmergency = createPoliceVehicle('Metro Police', ts.chassis || 'suzuki-double-cab');
        group = rigEmergency.group;
        wheels = rigEmergency.wheels;
      } else if (ts.kind === 'ambulance') {
        rigEmergency = createMetroAmbulance();
        group = rigEmergency.group;
        wheels = rigEmergency.wheels;
      } else {
        const civ = createCivilianVehicle(ts.kind, ts.color || '#64748b');
        group = civ.group;
        wheels = civ.wheels;
      }

      const axis: 'x' | 'z' = idx % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = idx % 4 < 2 ? 1 : -1;
      const laneOffset = dir === 1 ? -4.2 : 4.2;
      const laneCoord =
        (axis === 'x' ? Z_ROADS[idx % Z_ROADS.length] : X_ROADS[idx % X_ROADS.length]) + laneOffset;
      const posAlong = -220 + ((idx * 57) % 440);

      if (axis === 'x') {
        group.position.set(posAlong, 0, laneCoord);
        group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        group.position.set(laneCoord, 0, posAlong);
        group.rotation.y = dir === 1 ? 0 : Math.PI;
      }

      scene.add(group);
      trafficAgents.push({
        group,
        wheels,
        kind: ts.kind,
        rigEmergency,
        axis,
        laneCoord,
        dir,
        posAlong,
        baseSpeed: ts.kind === 'ambulance' ? 21 : ts.aggressive ? 18 : 13,
        curSpeed: 12,
        aggressive: ts.aggressive,
        rageTimer: 0,
      });
    });

    // Spawn Realistic Waving Pedestrians along sidewalks & ranks
    const peds: PedAgent[] = [];
    const shirtPalette = [0xf59e0b, 0x0ea5e9, 0xef4444, 0x22c55e, 0xa855f7, 0xf43f5e, 0xf8fafc];
    const pantsPalette = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46];

    for (let i = 0; i < 34; i++) {
      const rig = createPedestrian(shirtPalette[i % shirtPalette.length], pantsPalette[i % pantsPalette.length]);
      let px = 0;
      let pz = 0;
      if (i < CAPE_TOWN_RANKS.length * 2) {
        const rank = CAPE_TOWN_RANKS[i % CAPE_TOWN_RANKS.length];
        const sz = rank.plazaZ >= rank.z ? 1 : -1;
        px = rank.plazaX + (i < CAPE_TOWN_RANKS.length ? -4.8 : 0.4);
        pz = rank.plazaZ + sz * 5.9;
      } else {
        const onZ = i % 2 === 0;
        if (onZ) {
          px = X_ROADS[i % X_ROADS.length] + (i % 4 < 2 ? 10.2 : -10.2);
          pz = -200 + ((i * 39) % 420);
        } else {
          pz = Z_ROADS[i % Z_ROADS.length] + (i % 4 < 2 ? 10.2 : -10.2);
          px = -220 + ((i * 43) % 440);
        }
      }
      rig.group.position.set(px, 0, pz);
      scene.add(rig.group);
      peds.push({
        rig,
        x: px,
        z: pz,
        baseX: px,
        baseZ: pz,
        waving: i % 3 !== 0,
        boardedCooldown: 0,
        destinationRankIdx: (i * 3 + 2) % CAPE_TOWN_RANKS.length,
        walkPhase: i * 0.7,
      });
    }

    // Remote Multiplayer Taxis map & Custom Placed 3D Objects
    const remoteRigs = new Map<string, { rig: TaxiRig; targetX: number; targetZ: number; targetHeading: number }>();
    const customObjectsMap = new Map<string, { mesh: THREE.Object3D; kind: CustomPropKind; x: number; z: number }>();
    const gltfLoader = new GLTFLoader();
    const objLoader = new OBJLoader();
    void preloadHiaceObjModel();

    // Physics State (Rigid-body 2D/3D slip, yaw inertia, 4-corner suspension, collision strikes)
    const phys = {
      x: -205,
      y: 0,
      z: -195,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: 0, // 0 = +Z
      yawRate: 0,
      speed: 0, // signed longitudinal speed m/s
      prevVForward: 0,
      steerAngle: 0,
      slipAngleDeg: 0,
      rpm: 850,
      gear: 1, // -1, 0, 1..5
      fuel: 94,
      health: 100,
      collisionStrikes: 0,
      collisionCooldown: 0,
      passengers: 2,
      activeDestination: CAPE_TOWN_RANKS[3], // Gugulethu first trip
      doorOpen: false,
      doorTimer: 0,
      suspensionY: 0,
      suspensionVel: 0,
      bodyRoll: 0,
      bodyPitch: 0,
      roadRage: 0,
      policeChase: false,
      honkingTimer: 0,
      potholeCooldown: 0,
      checkpointCooldown: 0,
      lastBroadcast: 0,
      lastHudEmit: 0,
      lastMinimapEmit: 0,
      lastTrafficRageLine: 0,
      lastFuelWarn: 0,
      lastBeltWarn: 0,
      smokeCooldown: 0,
    };

    const camOrbit = {
      yaw: 0,
      pitch: 0.12,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    const weatherState = {
      activeWeather: 'sunny' as WeatherMode,
      rainIntensity: 0,
      wetness: 0,
      duskBlend: 1,
      lightningFlash: 0,
      nextThunderAt: 12,
      wiperPhase: 0,
      wiperAngle: 0.85,
      wiperActive: false,
      lastWiperDir: 1,
    };

    // Pointer 360° Camera Orbit Drag on WebGL Canvas (double-click resets behind taxi)
    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      camOrbit.dragging = true;
      camOrbit.lastX = e.clientX;
      camOrbit.lastY = e.clientY;
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (!camOrbit.dragging) return;
      const dx = e.clientX - camOrbit.lastX;
      const dy = e.clientY - camOrbit.lastY;
      camOrbit.lastX = e.clientX;
      camOrbit.lastY = e.clientY;
      camOrbit.yaw -= dx * 0.008;
      camOrbit.pitch = THREE.MathUtils.clamp(camOrbit.pitch + dy * 0.005, -0.05, 0.72);
    };
    const onCanvasPointerUp = () => {
      camOrbit.dragging = false;
    };
    const onCanvasDblClick = () => {
      camOrbit.yaw = 0;
      camOrbit.pitch = 0.12;
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    renderer.domElement.addEventListener('dblclick', onCanvasDblClick);

    // Keyboard input listener
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
      audioEngine.init();
      if (e.code === 'KeyE') actionsRef.current?.shiftUp();
      if (e.code === 'KeyQ') actionsRef.current?.shiftDown();
      if (e.code === 'KeyH') actionsRef.current?.honk();
      if (e.code === 'KeyF') actionsRef.current?.toggleDoorPickup();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Expose actions to HUD buttons
    actionsRef.current = {
      shiftUp: () => {
        if (phys.gear < 5) {
          phys.gear = phys.gear === -1 ? 0 : phys.gear + 1;
          audioEngine.playGearShift();
        }
      },
      shiftDown: () => {
        if (phys.gear > -1) {
          phys.gear = phys.gear - 1;
          audioEngine.playGearShift();
        }
      },
      toggleDoorPickup: () => {
        phys.doorOpen = !phys.doorOpen;
        phys.doorTimer = phys.doorOpen ? 3.5 : 0;
        audioEngine.playDoorSlide();
      },
      honk: () => {
        phys.honkingTimer = 0.45;
        audioEngine.playHorn();
      },
      refuel: () => {
        const needed = 100 - phys.fuel;
        if (needed < 2) return;
        const cost = Math.max(25, Math.round(needed * 3.5));
        if (propsRef.current.onSpendMoney(cost)) {
          phys.fuel = 100;
          audioEngine.playFareCollect();
          propsRef.current.onVoiceToast('Petrol Attendant', `Sharp boss! Full tank R${cost}. Safe travels!`, 'passenger');
        } else {
          propsRef.current.onVoiceToast('Petrol Attendant', `Eish, need R${cost} for a full tank!`, 'passenger');
        }
      },
      repairVehicle: () => {
        phys.health = 100;
        phys.collisionStrikes = 0;
        phys.vx = 0;
        phys.vz = 0;
        phys.speed = 0;
        audioEngine.playFareCollect();
        propsRef.current.onVoiceToast('Mechanic', 'Panel beating & shocks sorted! Strikes reset 0/5.', 'radio');
      },
      teleportToRank: (rx: number, rz: number) => {
        const matched = CAPE_TOWN_RANKS.find((r) => r.x === rx && r.z === rz);
        if (matched) {
          const sz = matched.plazaZ >= matched.z ? 1 : -1;
          phys.x = matched.plazaX;
          phys.z = matched.plazaZ - sz * 5.5;
          phys.heading = sz > 0 ? 0 : Math.PI;
        } else {
          phys.x = rx + 4;
          phys.z = rz;
        }
        phys.y = 0;
        phys.vx = 0;
        phys.vy = 0;
        phys.vz = 0;
        phys.yawRate = 0;
        phys.speed = 0;
        phys.policeChase = false;
      },
      triggerPoliceChase: () => {
        phys.policeChase = true;
        propsRef.current.onVoiceToast('Metro Dispatch', 'All units! White Sesfikile fleeing roadblock!', 'police');
      },
      clearPoliceChase: () => {
        phys.policeChase = false;
      },
      spawnProp: (kind, label, scale) => {
        const px = phys.x + Math.sin(phys.heading) * 9;
        const pz = phys.z + Math.cos(phys.heading) * 9;
        const mesh = createCapeTownProp(kind);
        mesh.position.set(px, 0, pz);
        mesh.rotation.y = phys.heading;
        mesh.scale.setScalar(scale);
        scene.add(mesh);
        const id = `prop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        customObjectsMap.set(id, { mesh, kind, x: px, z: pz });
        return { id, kind, name: label, x: px, z: pz, rotationY: phys.heading, scale };
      },
      uploadGlb: (file, scale, onDone, onError) => {
        const px = phys.x + Math.sin(phys.heading) * 10;
        const pz = phys.z + Math.cos(phys.heading) * 10;
        const headingSnap = phys.heading;
        const placeModel = (model: THREE.Object3D) => {
          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = (3.8 / maxDim) * scale;
          model.scale.setScalar(normScale);
          model.position.set(px - center.x * normScale, -box.min.y * normScale, pz - center.z * normScale);
          model.rotation.y = headingSnap;
          scene.add(model);
          const id = `glb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          customObjectsMap.set(id, { mesh: model, kind: 'glb', x: px, z: pz });
          onDone({
            id,
            kind: 'glb',
            name: file.name.replace(/\.(glb|gltf|obj)$/i, ''),
            x: px,
            z: pz,
            rotationY: headingSnap,
            scale,
          });
        };

        if (/\.obj$/i.test(file.name)) {
          file
            .text()
            .then((text) => {
              const obj = objLoader.parse(text);
              const mat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.35, clearcoat: 0.65 });
              obj.traverse((c) => {
                if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = mat;
              });
              placeModel(obj);
            })
            .catch(() => onError('Could not parse this .OBJ 3D model file.'));
          return;
        }

        file
          .arrayBuffer()
          .then((buffer) => {
            gltfLoader.parse(
              buffer,
              '',
              (gltf) => placeModel(gltf.scene),
              () => onError('Could not parse this GLB/GLTF model file.')
            );
          })
          .catch(() => onError('Failed to read model file.'));
      },
      spawnGlbFromUrl: (url, label, scale, onDone, onError) => {
        const px = phys.x + Math.sin(phys.heading) * 10;
        const pz = phys.z + Math.cos(phys.heading) * 10;
        const headingSnap = phys.heading;
        const placeLoaded = (model: THREE.Object3D) => {
          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = (4.85 / maxDim) * scale;
          model.scale.setScalar(normScale);
          model.position.set(px - center.x * normScale, -box.min.y * normScale, pz - center.z * normScale);
          model.rotation.y = headingSnap;
          scene.add(model);
          const id = `glb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          customObjectsMap.set(id, { mesh: model, kind: 'glb', x: px, z: pz });
          onDone({
            id,
            kind: 'glb',
            name: label,
            x: px,
            z: pz,
            rotationY: headingSnap,
            scale,
          });
        };

        if (/\.obj$/i.test(url)) {
          objLoader.load(
            url,
            (obj) => {
              const mat = makeHiaceLiveryMaterial('#f8fafc', '#f59e0b');
              obj.traverse((c) => {
                if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = mat;
              });
              placeLoaded(obj);
            },
            undefined,
            () => onError(`Could not load ${label} (.obj).`)
          );
          return;
        }

        gltfLoader.load(
          url,
          (gltf) => placeLoaded(gltf.scene),
          undefined,
          () => onError(`Could not load ${label} (.glb).`)
        );
      },
      removeProp: (id) => {
        const item = customObjectsMap.get(id);
        if (item) {
          scene.remove(item.mesh);
          customObjectsMap.delete(id);
        }
      },
      clearProps: () => {
        for (const item of customObjectsMap.values()) {
          scene.remove(item.mesh);
        }
        customObjectsMap.clear();
      },
    };

    // Context loss safety
    const handleContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const {
        cameraMode: camMode,
        transmission: transMode,
        peakHour: isPeak,
        headlightsOn: lightsOn,
        weatherSetting: curWeatherSetting,
        wiperMode: curWiperMode,
        timeOfDay: curTimeOfDay,
        sportMode: isSport,
        engineOn: isEngineOn,
        seatbeltOn: isBeltOn,
      } = propsRef.current;

      // 0. Dynamic Cape Town Winter Weather, Dusk Sunset Sky, Wet Road Reflections & Lighting
      let targetWeather: WeatherMode;
      if (curWeatherSetting === 'auto') {
        const cycle = elapsed % 54;
        targetWeather = cycle < 18 ? 'sunny' : cycle < 36 ? 'drizzle' : 'storm';
      } else {
        targetWeather = curWeatherSetting;
      }
      weatherState.activeWeather = targetWeather;
      const targetRain = targetWeather === 'storm' ? 1.0 : targetWeather === 'drizzle' ? 0.46 : 0.0;
      weatherState.rainIntensity = THREE.MathUtils.damp(weatherState.rainIntensity, targetRain, 0.85, dt);

      const targetWet = targetWeather === 'storm' ? 1.0 : targetWeather === 'drizzle' ? 0.68 : 0.0;
      if (targetWet >= weatherState.wetness) {
        weatherState.wetness = Math.min(targetWet, weatherState.wetness + dt * (0.04 + 0.14 * weatherState.rainIntensity));
      } else {
        weatherState.wetness = Math.max(0, weatherState.wetness - dt * 0.045);
      }

      const targetDusk = curTimeOfDay === 'dusk' ? 1.0 : 0.0;
      weatherState.duskBlend = THREE.MathUtils.damp(weatherState.duskBlend, targetDusk, 1.4, dt);
      const dusk = weatherState.duskBlend;

      if (targetWeather === 'storm' && weatherState.rainIntensity > 0.68 && elapsed >= weatherState.nextThunderAt) {
        weatherState.lightningFlash = 1.0;
        weatherState.nextThunderAt = elapsed + 7 + Math.random() * 10;
        audioEngine.playThunder();
      }
      weatherState.lightningFlash = Math.max(0, weatherState.lightningFlash - dt * 3.8);

      const rInt = weatherState.rainIntensity;
      if (rInt <= 0.46) {
        _skyTargetCol.lerpColors(_skyDryCol, _skyDrizzleCol, rInt / 0.46);
      } else {
        _skyTargetCol.lerpColors(_skyDrizzleCol, _skyStormCol, (rInt - 0.46) / 0.54);
      }
      if (dusk > 0.01) {
        _skyTargetCol.lerp(_skyDuskCol, dusk * (1 - rInt * 0.4));
      }
      if (weatherState.lightningFlash > 0.01) {
        _skyTargetCol.lerp(_skyFlashCol, weatherState.lightningFlash * 0.65);
      }
      skyColor.copy(_skyTargetCol);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_skyTargetCol);
        if (dusk > 0.01) {
          scene.fog.color.lerp(_skyDuskFogCol, dusk * 0.55);
        }
        scene.fog.density = THREE.MathUtils.lerp(0.0028, 0.0074, rInt) + dusk * 0.0008;
      }
      hemiLight.color.lerpColors(_hemiDryCol, _hemiDuskCol, dusk);
      hemiLight.color.lerp(_hemiStormCol, rInt * 0.7);
      hemiLight.intensity = THREE.MathUtils.lerp(0.75, 0.48, Math.max(rInt, dusk * 0.7)) + weatherState.lightningFlash * 0.55;
      sunLight.color.lerpColors(_sunDayCol, _sunDuskCol, dusk);
      sunLight.intensity = THREE.MathUtils.lerp(1.85, 0.58, Math.max(rInt, dusk * 0.65)) + weatherState.lightningFlash * 2.5;

      // Dusk Stars & Streetlamps
      const starMat = worldRefs.starField.material as THREE.PointsMaterial;
      starMat.opacity = Math.max(0, dusk * (1 - rInt * 0.9) * 0.85);
      worldRefs.lampGlowMats.forEach((lm) => {
        lm.emissiveIntensity = 0.25 + dusk * 1.9;
      });
      worldRefs.lampPools.forEach((lp) => {
        (lp.material as THREE.MeshBasicMaterial).opacity = dusk * 0.22;
      });

      // Wet Asphalt PBR Reflections & Ocean Chop
      const wet = weatherState.wetness;
      worldRefs.roadMat.roughness = THREE.MathUtils.lerp(0.88, 0.14, wet);
      worldRefs.roadMat.clearcoat = THREE.MathUtils.lerp(0.0, 0.88, wet);
      worldRefs.roadMat.clearcoatRoughness = THREE.MathUtils.lerp(0.35, 0.07, wet);
      worldRefs.roadMat.envMapIntensity = THREE.MathUtils.lerp(0.45, 1.85, wet) + dusk * 0.35;
      worldRefs.roadMat.color.lerpColors(_roadDryCol, _roadWetCol, wet);
      worldRefs.oceanMat.roughness = THREE.MathUtils.lerp(0.28, 0.12, wet);
      worldRefs.oceanMat.color.lerpColors(_oceanDryCol, _oceanDuskCol, dusk);
      worldRefs.oceanMat.color.lerp(_oceanStormCol, rInt * 0.65);

      // Update 3D Rain Streak Particles around player taxi
      rainSegments.visible = rInt > 0.03;
      if (rainSegments.visible) {
        rainMat.opacity = Math.min(0.68, rInt * 0.64);
        const fallVel = (24 + rInt * 14) * dt;
        const windX = (-3.6 * rInt) * dt;
        const windZ = (-1.8 * rInt) * dt;
        const streakLen = 0.55 + rInt * 0.75;
        const streakDriftX = -0.14 * rInt;
        for (let i = 0; i < rainCount; i++) {
          const b = i * 4;
          const spd = rainBase[b + 3];
          rainBase[b] += windX * spd;
          rainBase[b + 1] -= fallVel * spd;
          rainBase[b + 2] += windZ * spd;
          if (rainBase[b + 1] < 0) rainBase[b + 1] += 26;
          if (rainBase[b] < -32) rainBase[b] += 64;
          if (rainBase[b] > 32) rainBase[b] -= 64;
          if (rainBase[b + 2] < -32) rainBase[b + 2] += 64;
          if (rainBase[b + 2] > 32) rainBase[b + 2] -= 64;

          const wx = phys.x + rainBase[b];
          const wy = rainBase[b + 1];
          const wz = phys.z + rainBase[b + 2];
          const p = i * 6;
          rainPositions[p] = wx;
          rainPositions[p + 1] = wy;
          rainPositions[p + 2] = wz;
          rainPositions[p + 3] = wx + streakDriftX;
          rainPositions[p + 4] = wy + streakLen;
          rainPositions[p + 5] = wz - 0.06 * rInt;
        }
        rainPosAttr.needsUpdate = true;
      }

      // Windshield Wiper Cycle Logic
      const wiperSpeed =
        curWiperMode === 'off'
          ? 0
          : curWiperMode === 'slow'
            ? 3.2
            : curWiperMode === 'fast'
              ? 6.4
              : rInt > 0.6
                ? 6.2
                : rInt > 0.12
                  ? 3.2
                  : 0;
      weatherState.wiperActive = wiperSpeed > 0;
      if (wiperSpeed > 0) {
        weatherState.wiperPhase += dt * wiperSpeed;
        const dir = Math.sin(weatherState.wiperPhase) >= 0 ? 1 : -1;
        if (dir !== weatherState.lastWiperDir) {
          weatherState.lastWiperDir = dir;
          audioEngine.playWiperSweep();
        }
        const sweep01 = 0.5 - 0.5 * Math.cos(weatherState.wiperPhase);
        weatherState.wiperAngle = THREE.MathUtils.lerp(0.85, -0.78, sweep01);
      } else {
        weatherState.wiperAngle = THREE.MathUtils.damp(weatherState.wiperAngle, 0.85, 8, dt);
      }
      audioEngine.updateRain(rInt);

      const playerRig = sceneRefs.current.playerRig;
      const spec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
      const upg = sceneRefs.current.upgrades;

      // 1. Gather Player Controls (Keyboard + Touch/Wheel HUD)
      const hudCtrl = controlInputRef.current;
      const kbThrottle = keys['KeyW'] || keys['ArrowUp'] ? 1 : 0;
      const kbBrake = keys['KeyS'] || keys['ArrowDown'] ? 1 : 0;
      const kbSteer = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
      const kbHandbrake = Boolean(keys['Space']);

      const throttle = Math.max(hudCtrl.throttle, kbThrottle);
      const brake = Math.max(hudCtrl.brake, kbBrake);
      const targetSteer = Math.abs(kbSteer) > 0.01 ? kbSteer : -hudCtrl.steer; // +1 = left in Three.js Y-rotation
      const handbrake = hudCtrl.handbrake || kbHandbrake;

      phys.steerAngle = THREE.MathUtils.damp(phys.steerAngle, targetSteer, 8.5, dt);

      // 2. Rigid-Body 3D Slip, Weight Transfer & Gearbox Physics
      const sportMult = isSport ? 1.24 : 1.0;
      const strikeCap = phys.collisionStrikes >= 5 ? 0.35 : 1.0;
      const maxSpeedMs = (spec.maxSpeed / 3.6) * (1 + (upg.engineLevel - 1) * 0.14) * (isSport ? 1.12 : 1.0) * strikeCap;
      const enginePower = 13.5 * spec.accel * (1 + (upg.engineLevel - 1) * 0.16) * sportMult;
      const wetBrakeMult = 1 - weatherState.wetness * 0.34;
      const brakePower = 26 * (1 + (upg.brakesLevel - 1) * 0.18) * wetBrakeMult;

      const fx = Math.sin(phys.heading);
      const fz = Math.cos(phys.heading);
      const rx = Math.cos(phys.heading);
      const rz = -Math.sin(phys.heading);

      let vForward = phys.vx * fx + phys.vz * fz;
      let vLateral = phys.vx * rx + phys.vz * rz;
      phys.speed = vForward;
      const speedKmh = Math.hypot(phys.vx, phys.vz) * 3.6;

      if (transMode === 'auto') {
        const prevGear = phys.gear;
        if (brake > 0.2 && vForward <= 0.6) {
          phys.gear = -1;
        } else if (throttle > 0.1 && phys.gear <= 0) {
          phys.gear = 1;
        } else if (phys.gear > 0) {
          if (speedKmh > 108) phys.gear = 5;
          else if (speedKmh > 78) phys.gear = 4;
          else if (speedKmh > 48) phys.gear = 3;
          else if (speedKmh > 24) phys.gear = 2;
          else phys.gear = 1;
        }
        if (phys.gear !== prevGear && (throttle > 0.05 || brake > 0.1)) {
          audioEngine.playGearShift();
        }
      }

      const gearMaxSpeeds = [0, 36, 66, 98, 136, maxSpeedMs * 3.6];
      const gearRatios = [0, 1.38, 1.08, 0.88, 0.75, 0.64];

      let driveForce = 0;
      if (isEngineOn && phys.fuel > 0.2) {
        if (phys.gear === -1) {
          const revInput = transMode === 'auto' ? brake : throttle;
          driveForce = -revInput * enginePower * 0.68;
          if (speedKmh > 36 && vForward < 0) driveForce = 0;
        } else if (phys.gear >= 1) {
          const gMaxMs = gearMaxSpeeds[phys.gear] / 3.6;
          if (vForward < gMaxMs) {
            driveForce = throttle * enginePower * gearRatios[phys.gear];
          }
        }
      }

      const onRoad = isPointOnRoad(phys.x, phys.z, 1.5);
      const rollingDrag = onRoad ? THREE.MathUtils.lerp(0.42, 0.34, weatherState.wetness) : 1.75;

      // Grounded traction vs airborne
      const isGrounded = phys.y <= 0.04;
      if (isGrounded) {
        vForward += driveForce * dt;
        if (transMode === 'manual' || phys.gear !== -1) {
          if (brake > 0) {
            const sign = vForward >= 0 ? 1 : -1;
            const next = vForward - sign * brake * brakePower * dt;
            vForward = Math.abs(next) < 0.35 ? 0 : next;
          }
        }
        if (handbrake) {
          vForward *= Math.exp(-(3.4 - weatherState.wetness * 1.1) * dt);
        }
        vForward *= Math.exp(-rollingDrag * dt);
        vForward = THREE.MathUtils.clamp(vForward, -12, maxSpeedMs);

        // Lateral tire grip (allows smooth drift slip in wet / sport / handbrake)
        const baseLatGrip = onRoad ? 8.2 : 5.2;
        const wetLatFactor = 1 - weatherState.wetness * 0.42;
        const sportSlipFactor = isSport && throttle > 0.6 ? 0.76 : 1.0;
        const lateralGrip = handbrake ? 1.55 : baseLatGrip * wetLatFactor * sportSlipFactor;
        vLateral *= Math.exp(-lateralGrip * dt);
      }

      // Yaw inertia & steering torque
      const speedFactor = Math.min(1, Math.abs(vForward) / 5.5);
      const dirSign = vForward >= -0.25 ? 1 : -1;
      const wetGripMult = 1 - weatherState.wetness * 0.14;
      const targetYawRate =
        phys.steerAngle * (handbrake ? 2.85 : isSport ? 2.25 : 1.95) * spec.handling * wetGripMult * speedFactor * dirSign;
      phys.yawRate = THREE.MathUtils.damp(phys.yawRate, isGrounded ? targetYawRate : phys.yawRate * 0.98, 9.5, dt);
      phys.heading += phys.yawRate * dt;

      // Reconstruct world-space velocity
      const nfx = Math.sin(phys.heading);
      const nfz = Math.cos(phys.heading);
      const nrx = Math.cos(phys.heading);
      const nrz = -Math.sin(phys.heading);
      phys.vx = nfx * vForward + nrx * vLateral;
      phys.vz = nfz * vForward + nrz * vLateral;
      phys.speed = vForward;

      phys.x += phys.vx * dt;
      phys.z += phys.vz * dt;

      // Vertical airborne jump physics & landing compression
      if (phys.y > 0 || phys.vy > 0) {
        phys.vy -= 18.5 * dt;
        phys.y += phys.vy * dt;
        if (phys.y <= 0) {
          phys.y = 0;
          phys.suspensionVel = Math.max(-5.5, phys.vy * 0.55);
          if (phys.vy < -3) audioEngine.playPotholeHit();
          phys.vy = 0;
        }
      }

      // 2b. Real 3D AABB & Vehicle Collision Physics
      phys.collisionCooldown = Math.max(0, phys.collisionCooldown - dt);
      const taxiRadius = 1.15;
      for (const col of worldRefs.colliders) {
        if (Math.abs(col.x - phys.x) > col.halfW + 4 || Math.abs(col.z - phys.z) > col.halfD + 4) continue;
        // Check front & rear bumper spheres against collider AABB
        for (const offset of [1.15, -1.15]) {
          const sx = phys.x + nfx * offset;
          const sz = phys.z + nfz * offset;
          const closestX = THREE.MathUtils.clamp(sx, col.x - col.halfW, col.x + col.halfW);
          const closestZ = THREE.MathUtils.clamp(sz, col.z - col.halfD, col.z + col.halfD);
          const dx = sx - closestX;
          const dz = sz - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < taxiRadius * taxiRadius) {
            const dist = Math.sqrt(distSq) || 0.001;
            const nx = distSq > 0.00001 ? dx / dist : -nfx;
            const nz = distSq > 0.00001 ? dz / dist : -nfz;
            const overlap = taxiRadius - dist;
            phys.x += nx * overlap;
            phys.z += nz * overlap;
            const vn = phys.vx * nx + phys.vz * nz;
            if (vn < 0) {
              const impactSpeed = -vn;
              phys.vx -= 1.38 * vn * nx;
              phys.vz -= 1.38 * vn * nz;
              phys.vx *= 0.72;
              phys.vz *= 0.72;
              phys.yawRate += (offset > 0 ? 1 : -1) * (nx * nfz - nz * nfx) * impactSpeed * 0.25;
              if (impactSpeed > 3.6 && phys.collisionCooldown <= 0) {
                phys.collisionCooldown = 1.1;
                phys.collisionStrikes = Math.min(5, phys.collisionStrikes + 1);
                phys.health = Math.max(10, phys.health - Math.round(impactSpeed * 1.4));
                phys.suspensionVel = -Math.min(3.5, impactSpeed * 0.25);
                audioEngine.playCollision(impactSpeed / 16);
                if (phys.collisionStrikes >= 5) {
                  propsRef.current.onVoiceToast('Mechanic', '5/5 Strikes! Limp mode active — Repair in Garage or HUD!', 'rage');
                }
              }
            }
          }
        }
      }

      // Keep inside Cape Town perimeter
      phys.x = THREE.MathUtils.clamp(phys.x, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);
      phys.z = THREE.MathUtils.clamp(phys.z, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);

      // Slip angle & tire smoke + screech audio
      const totalSpeed = Math.hypot(phys.vx, phys.vz);
      phys.slipAngleDeg = totalSpeed > 1.5 ? Math.round((Math.atan2(Math.abs(vLateral), Math.abs(vForward) + 0.5) * 180) / Math.PI) : 0;
      const isDrifting =
        isGrounded &&
        (Math.abs(vLateral) > 2.1 || (handbrake && Math.abs(vForward) > 3.2) || (isSport && isEngineOn && throttle > 0.85 && totalSpeed > 1.5 && totalSpeed < 10));
      const slipAudio = isDrifting ? Math.min(1, (Math.abs(vLateral) + (handbrake ? 3 : 0)) / 9) * (1 - weatherState.wetness * 0.5) : 0;
      audioEngine.updateTireScreech(slipAudio);

      phys.smokeCooldown = Math.max(0, phys.smokeCooldown - dt);
      if (isDrifting && phys.smokeCooldown <= 0) {
        phys.smokeCooldown = 0.045;
        [-0.86, 0.86].forEach((wheelSide) => {
          const slot = smokeSlots[smokeCursor % smokeCount];
          smokeCursor++;
          slot.active = true;
          slot.x = phys.x - nfx * 1.45 + nrx * wheelSide;
          slot.y = phys.y + 0.22;
          slot.z = phys.z - nfz * 1.45 + nrz * wheelSide;
          slot.vx = (Math.random() - 0.5) * 1.2 - phys.vx * 0.1;
          slot.vy = 1.1 + Math.random() * 0.8;
          slot.vz = (Math.random() - 0.5) * 1.2 - phys.vz * 0.1;
          slot.life = 0;
          slot.maxLife = 0.55 + Math.random() * 0.35;
        });
      }

      // Update Tire Smoke Particles
      for (let i = 0; i < smokeCount; i++) {
        const s = smokeSlots[i];
        if (!s.active) continue;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          _smokeDummy.position.set(0, -50, 0);
          _smokeDummy.scale.setScalar(0.001);
          _smokeDummy.updateMatrix();
          smokeInst.setMatrixAt(i, _smokeDummy.matrix);
        } else {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          const t = s.life / s.maxLife;
          const sc = (0.45 + t * 1.9) * (1 - t * 0.35);
          _smokeDummy.position.set(s.x, s.y, s.z);
          _smokeDummy.scale.setScalar(sc);
          _smokeDummy.updateMatrix();
          smokeInst.setMatrixAt(i, _smokeDummy.matrix);
        }
      }
      smokeInst.instanceMatrix.needsUpdate = true;

      // RPM simulation
      const maxRpm = isSport ? 7800 : 7200;
      const gearTop = phys.gear > 0 ? gearMaxSpeeds[phys.gear] : 38;
      const targetRpm = !isEngineOn
        ? 0
        : phys.gear === 0
          ? 850 + throttle * (isSport ? 5800 : 4800)
          : 900 + (speedKmh / Math.max(20, gearTop)) * (isSport ? 5900 : 5400) + throttle * 700;
      phys.rpm = THREE.MathUtils.damp(phys.rpm, Math.min(maxRpm, targetRpm), isEngineOn ? 10 : 5, dt);

      // Seatbelt safety check
      if (!isBeltOn && speedKmh > 46 && elapsed - phys.lastBeltWarn > 14) {
        phys.lastBeltWarn = elapsed;
        propsRef.current.onVoiceToast('Gaardjie', 'Hey driver, click your seatbelt! Metro fines are steep!', 'gaardjie');
      }

      // Fuel burn & low-fuel warning
      if (isEngineOn && totalSpeed > 0.5) {
        phys.fuel = Math.max(0, phys.fuel - (0.045 + throttle * 0.08 * (isSport ? 1.25 : 1)) * dt);
      }
      if (phys.fuel < 15 && elapsed - phys.lastFuelWarn > 18) {
        phys.lastFuelWarn = elapsed;
        const line = pickRandom(SLANG_VOICE_LINES.fuelLow);
        propsRef.current.onVoiceToast('Gaardjie', line, 'gaardjie');
      }

      // 3. Pothole & Ramp Jump Physics + 4-Corner Weight Transfer
      phys.potholeCooldown = Math.max(0, phys.potholeCooldown - dt);
      for (const ph of POTHOLES) {
        if (phys.y <= 0.1 && Math.hypot(phys.x - ph.x, phys.z - ph.z) < ph.radius + 0.9 && totalSpeed > 5) {
          if (phys.potholeCooldown <= 0) {
            phys.potholeCooldown = 1.6;
            const shockDamp = 1 - (upg.suspensionLevel - 1) * 0.28;
            phys.suspensionVel = -3.4 * ph.depth * shockDamp;
            phys.health = Math.max(15, phys.health - Math.round(5 * ph.depth * shockDamp));
            audioEngine.playPotholeHit();
            const line = pickRandom(SLANG_VOICE_LINES.pothole);
            propsRef.current.onVoiceToast('Passenger', line, 'passenger');
            audioEngine.speakSlang(line);
          }
        }
      }
      // Bounce / Launch over user-placed 3D speed bumps / ramps
      for (const item of customObjectsMap.values()) {
        if (item.kind === 'ramp' && Math.hypot(phys.x - item.x, phys.z - item.z) < 2.6 && totalSpeed > 4) {
          if (phys.potholeCooldown <= 0) {
            phys.potholeCooldown = 0.85;
            phys.vy = Math.max(phys.vy, Math.min(7.5, totalSpeed * 0.36));
            phys.suspensionVel = 3.2;
          }
        } else if (item.kind !== 'ramp' && Math.hypot(phys.x - item.x, phys.z - item.z) < 2.1) {
          const dx = phys.x - item.x;
          const dz = phys.z - item.z;
          const d = Math.hypot(dx, dz) || 0.01;
          const nx = dx / d;
          const nz = dz / d;
          phys.x += nx * (2.1 - d);
          phys.z += nz * (2.1 - d);
          const vn = phys.vx * nx + phys.vz * nz;
          if (vn < 0) {
            phys.vx -= 1.3 * vn * nx;
            phys.vz -= 1.3 * vn * nz;
            phys.vx *= 0.75;
            phys.vz *= 0.75;
          }
        }
      }

      // Spring suspension solver (firmer in Sport mode)
      const springStiff = isSport ? 145 : 110;
      const springForce = -springStiff * phys.suspensionY - 12 * phys.suspensionVel;
      phys.suspensionVel += springForce * dt;
      phys.suspensionY += phys.suspensionVel * dt;

      // Real Weight Transfer Pitch & Cornering Roll
      const longAccel = (vForward - phys.prevVForward) / Math.max(0.008, dt);
      phys.prevVForward = vForward;
      const latAccel = vForward * phys.yawRate;
      const targetPitch = THREE.MathUtils.clamp(-longAccel * (isSport ? 0.003 : 0.0046), -0.075, 0.075);
      const targetRoll = THREE.MathUtils.clamp(-latAccel * (isSport ? 0.0068 : 0.0105), -0.13, 0.13);
      phys.bodyRoll = THREE.MathUtils.damp(phys.bodyRoll, targetRoll, 9, dt);
      phys.bodyPitch = THREE.MathUtils.damp(phys.bodyPitch, targetPitch, 9, dt);

      // Update Player 3D Rig
      if (playerRig) {
        playerRig.group.position.set(phys.x, phys.y, phys.z);
        playerRig.group.rotation.y = phys.heading;
        playerRig.bodyGroup.position.y = phys.suspensionY;
        playerRig.bodyGroup.rotation.z = phys.bodyRoll;
        playerRig.bodyGroup.rotation.x = phys.bodyPitch;
        playerRig.driverGroup.visible = camMode !== 'cockpit';
        if (playerRig.hiaceBodyMesh) {
          playerRig.hiaceBodyMesh.visible = camMode !== 'cockpit';
        }

        // Sliding door animation
        if (phys.doorTimer > 0) {
          phys.doorTimer -= dt;
          if (phys.doorTimer <= 0) phys.doorOpen = false;
        }
        playerRig.slidingDoor.visible = phys.doorOpen || !playerRig.hiaceBodyMesh;
        const targetDoorZ = phys.doorOpen ? -0.45 : 0.62;
        playerRig.slidingDoor.position.z = THREE.MathUtils.damp(playerRig.slidingDoor.position.z, targetDoorZ, 9, dt);
        playerRig.slidingDoor.position.x = THREE.MathUtils.damp(
          playerRig.slidingDoor.position.x,
          phys.doorOpen ? -0.96 : -0.82,
          9,
          dt
        );

        // Steering wheel, dashboard needles, gear stick, wheels
        playerRig.steeringWheel.rotation.z = phys.steerAngle * 1.65;
        playerRig.speedNeedle.rotation.z = -1.2 + (speedKmh / 180) * 2.4;
        playerRig.rpmNeedle.rotation.z = -1.2 + (phys.rpm / 7200) * 2.4;
        playerRig.gearStick.rotation.x = phys.gear === -1 ? 0.25 : phys.gear % 2 === 1 ? -0.22 : 0.18;

        playerRig.frontWheelPivots.forEach((p) => {
          p.rotation.y = phys.steerAngle * 0.48;
        });
        const wheelSpin = (phys.speed / 0.38) * dt;
        playerRig.wheels.forEach((w) => {
          w.rotation.x += wheelSpin;
        });

        playerRig.headlights.forEach((hl) => {
          (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = lightsOn ? 1.8 : 0.2;
        });
        playerRig.brakeLights.forEach((bl) => {
          (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = brake > 0.1 || handbrake ? 2.0 : 0.35;
        });
        playerRig.wiperLeft.rotation.z = weatherState.wiperAngle;
        playerRig.wiperRight.rotation.z = weatherState.wiperAngle;
      }

      // 4. Update Traffic Lights
      for (const tl of worldRefs.trafficLightMeshes) {
        const cycle = (elapsed + tl.phaseOffset) % 20;
        const isGreen = cycle < 9;
        const isAmber = cycle >= 9 && cycle < 11.5;
        (tl.green.material as THREE.MeshStandardMaterial).emissiveIntensity = isGreen ? 1.6 : 0.08;
        (tl.amber.material as THREE.MeshStandardMaterial).emissiveIntensity = isAmber ? 1.6 : 0.08;
        (tl.red.material as THREE.MeshStandardMaterial).emissiveIntensity = !isGreen && !isAmber ? 1.6 : 0.08;
      }

      // 5. Update AI Traffic (Peak Hour Queues, Red Lights, Road Rage, Emergency Sirens)
      let closestSirenDist = 999;
      const peakFactor = isPeak ? 0.72 : 1.0;

      for (const agent of trafficAgents) {
        if (agent.rageTimer > 0) agent.rageTimer -= dt;

        // Check red light ahead
        let mustSlow = false;
        for (const tl of worldRefs.trafficLightMeshes) {
          const distToLight =
            agent.axis === 'x'
              ? (tl.x - agent.posAlong) * agent.dir
              : (tl.z - agent.posAlong) * agent.dir;
          const lateralDist = agent.axis === 'x' ? Math.abs(agent.laneCoord - tl.z) : Math.abs(agent.laneCoord - tl.x);
          const cycle = (elapsed + tl.phaseOffset) % 20;
          const isRed = cycle >= 11.5;
          if (lateralDist < 12 && distToLight > 8 && distToLight < (isPeak ? 32 : 20) && isRed && agent.kind !== 'ambulance') {
            mustSlow = true;
          }
        }

        // Check player proximity for queue / real physical vehicle-vs-vehicle collision
        const ax = agent.group.position.x;
        const az = agent.group.position.z;
        const distPlayer = Math.hypot(ax - phys.x, az - phys.z);
        if (distPlayer < 9) {
          mustSlow = true;
          if (distPlayer < 3.6) {
            const dx = phys.x - ax;
            const dz = phys.z - az;
            const d = distPlayer || 0.01;
            const nx = dx / d;
            const nz = dz / d;
            phys.x += nx * (3.6 - d);
            phys.z += nz * (3.6 - d);
            const vn = phys.vx * nx + phys.vz * nz;
            if (vn < 0) {
              const impact = -vn;
              phys.vx -= 1.35 * vn * nx;
              phys.vz -= 1.35 * vn * nz;
              phys.vx *= 0.7;
              phys.vz *= 0.7;
              agent.curSpeed *= 0.4;
              if (impact > 3.5 && phys.collisionCooldown <= 0) {
                phys.collisionCooldown = 1.0;
                phys.collisionStrikes = Math.min(5, phys.collisionStrikes + 1);
                phys.health = Math.max(10, phys.health - 8);
                audioEngine.playCollision(impact / 15);
              }
            }
            if (totalSpeed > 2) {
              phys.roadRage = Math.min(100, phys.roadRage + 24);
              agent.rageTimer = 4.0;
              if (elapsed - phys.lastTrafficRageLine > 4.5) {
                phys.lastTrafficRageLine = elapsed;
                const rageLine = pickRandom(SLANG_VOICE_LINES.roadRage);
                propsRef.current.onVoiceToast(
                  agent.kind === 'rival-taxi' ? 'Rival Taxi Driver' : 'Angry Motorist',
                  rageLine,
                  'rage'
                );
                audioEngine.speakSlang(rageLine);
              }
            }
          }
        }

        // Chase behavior if police chase active
        let targetV = mustSlow ? 0 : agent.baseSpeed * peakFactor;
        if (agent.aggressive && !mustSlow && isPeak) {
          targetV *= 1.18;
        }
        if (phys.policeChase && (agent.kind === 'saps' || agent.kind === 'metro')) {
          // Steer police slightly toward player if nearby
          if (distPlayer < 95) {
            closestSirenDist = Math.min(closestSirenDist, distPlayer);
          }
        }
        if (agent.kind === 'ambulance' || agent.kind === 'saps' || agent.kind === 'metro') {
          if (agent.kind === 'ambulance' || phys.policeChase) {
            closestSirenDist = Math.min(closestSirenDist, distPlayer);
          }
        }

        agent.curSpeed = THREE.MathUtils.damp(agent.curSpeed, targetV, 4.5, dt);
        agent.posAlong += agent.curSpeed * agent.dir * dt;
        if (agent.posAlong > 275) agent.posAlong = -275;
        if (agent.posAlong < -275) agent.posAlong = 275;

        const swerve = agent.aggressive && agent.rageTimer > 0 ? Math.sin(elapsed * 8) * 1.4 : 0;
        if (agent.axis === 'x') {
          agent.group.position.set(agent.posAlong, 0, agent.laneCoord + swerve);
          agent.group.rotation.y = agent.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          agent.group.position.set(agent.laneCoord + swerve, 0, agent.posAlong);
          agent.group.rotation.y = agent.dir === 1 ? 0 : Math.PI;
        }

        const wSpin = (agent.curSpeed / 0.38) * dt;
        agent.wheels.forEach((w) => {
          w.rotation.x += wSpin;
        });

        if (agent.rigEmergency) {
          const flash = Math.sin(elapsed * 14) > 0;
          (agent.rigEmergency.lightRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.2 : 0.15;
          (agent.rigEmergency.lightBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = !flash ? 2.2 : 0.15;
        }
      }

      phys.roadRage = Math.max(0, phys.roadRage - 3.5 * dt);

      // 6. Pedestrians (Waving for Taxi & Boarding via Gaardjie)
      let nearWaving = false;
      for (const ped of peds) {
        if (ped.boardedCooldown > 0) {
          ped.boardedCooldown -= dt;
          ped.rig.group.visible = false;
          continue;
        }
        ped.rig.group.visible = true;
        const dist = Math.hypot(ped.x - phys.x, ped.z - phys.z);
        if (dist < 42) {
          ped.waving = true;
        }
        if (dist < 13.5 && ped.waving) {
          nearWaving = true;
          // Auto-board if slow near curb or door opened
          if (Math.abs(phys.speed) < 3.2 && phys.passengers < spec.capacity) {
            ped.boardedCooldown = 22;
            phys.passengers += 1;
            phys.doorOpen = true;
            phys.doorTimer = 2.4;
            const destRank = CAPE_TOWN_RANKS[ped.destinationRankIdx];
            phys.activeDestination = destRank;
            const fare = destRank.fareBase + Math.floor(Math.random() * 6);
            audioEngine.playDoorSlide();
            audioEngine.playFareCollect();
            propsRef.current.onEarnMoney(fare, `Fare -> ${destRank.name}`);
            const line = pickRandom(SLANG_VOICE_LINES.pickup);
            propsRef.current.onVoiceToast('Gaardjie', `${line} (+R${fare})`, 'gaardjie');
            audioEngine.speakSlang(line);
          }
        }

        // Animate waving arm or walking stride
        if (ped.waving) {
          ped.rig.group.lookAt(phys.x, 0, phys.z);
          ped.rig.rightArm.rotation.z = -2.4 + Math.sin(elapsed * 9 + ped.walkPhase) * 0.45;
          ped.rig.leftArm.rotation.z = 0.15;
        } else {
          ped.walkPhase += dt * 2.2;
          ped.x = ped.baseX + Math.sin(ped.walkPhase * 0.4) * 2.5;
          ped.rig.group.position.set(ped.x, 0, ped.z);
          ped.rig.rightArm.rotation.x = Math.sin(ped.walkPhase) * 0.45;
          ped.rig.leftArm.rotation.x = -Math.sin(ped.walkPhase) * 0.45;
          ped.rig.leftLeg.rotation.x = Math.sin(ped.walkPhase) * 0.45;
          ped.rig.rightLeg.rotation.x = -Math.sin(ped.walkPhase) * 0.45;
        }
      }

      // Drop-off passengers when arriving at a Taxi Rank with passengers
      const nearestRankInfo = getNearestRank(phys.x, phys.z);
      if (nearestRankInfo.dist < 12 && Math.abs(phys.speed) < 3.5 && phys.passengers > 0) {
        const dropped = phys.passengers;
        const bonus = dropped * 12;
        phys.passengers = 0;
        phys.doorOpen = true;
        phys.doorTimer = 3.0;
        audioEngine.playDoorSlide();
        audioEngine.playFareCollect();
        propsRef.current.onEarnMoney(bonus, `Rank Drop-off (${nearestRankInfo.rank.name})`);
        const line = pickRandom(SLANG_VOICE_LINES.dropoff);
        propsRef.current.onVoiceToast(
          'Gaardjie',
          `${nearestRankInfo.rank.name}! ${dropped} dropped (+R${bonus} rank bonus)`,
          'gaardjie'
        );
        audioEngine.speakSlang(line);
      }

      // Rank Beacon Pulse
      worldRefs.rankBeaconRings.forEach((ring, i) => {
        const s = 1 + Math.sin(elapsed * 2.5 + i) * 0.08;
        ring.scale.set(s, s, 1);
      });

      // 7. Petrol Station Detection
      const atFuel = PETROL_STATIONS.some((st) => Math.hypot(phys.x - st.x, phys.z - (st.z - 9.5)) < 11);

      // 8. Police Roadblock Checkpoint Detection
      phys.checkpointCooldown = Math.max(0, phys.checkpointCooldown - dt);
      if (phys.checkpointCooldown <= 0) {
        for (const rb of ROADBLOCKS) {
          if (Math.hypot(phys.x - rb.x, phys.z - rb.z) < 11.5) {
            phys.checkpointCooldown = 26;
            phys.speed = 0;
            const reasons = [
              'Roadworthy disk & bald rear tyres check',
              'Speeding past 80 km/h zone on arterial',
              'Overloaded passenger count & loud Kwaito bass',
              'Expired operating permit inspection',
            ];
            const vehicleTypes = [
              'Ford Ranger Double Cab',
              'Toyota Hilux GD-6',
              'Suzuki Double Cab Patrol',
            ];
            propsRef.current.onCheckpointTrigger({
              id: rb.id,
              agency: rb.agency,
              vehicleType: pickRandom(vehicleTypes),
              reason: pickRandom(reasons),
              officialFine: rb.agency === 'Metro Police' ? 500 : 350,
              bribeAmount: 120,
              officerLine:
                rb.agency === 'Metro Police'
                  ? 'Evening driver! License and disk please. Looks like your tyres are smooth...'
                  : 'Molo bhuti! SAPS roadblock. Where is your route permit for this Sesfikile?',
            });
            break;
          }
        }
      }

      // 9. Update Audio Engine (Engine RPM + Sirens)
      audioEngine.updateEngine(phys.rpm, throttle, speedKmh, isEngineOn, isSport);
      const sirenProx = closestSirenDist < 90 ? 1 - closestSirenDist / 90 : 0;
      audioEngine.updateSiren(phys.policeChase ? Math.max(0.55, sirenProx) : sirenProx, elapsed);

      // 10. Update Remote Multiplayer Taxis
      const activeRemoteIds = new Set<string>();
      for (const [rid, rPlayer] of remotePlayersRef.current.entries()) {
        activeRemoteIds.add(rid);
        let entry = remoteRigs.get(rid);
        if (!entry) {
          const rSpec = TAXI_MODELS.find((m) => m.id === rPlayer.taxiId) || TAXI_MODELS[0];
          const rig = createSesfikileTaxi(rSpec, {
            engineLevel: 1,
            suspensionLevel: 1,
            brakesLevel: 1,
            soundLevel: 1,
            customColor: rPlayer.color || rSpec.baseColor,
          }, rPlayer.name);
          rig.group.position.set(rPlayer.x, 0, rPlayer.z);
          scene.add(rig.group);
          entry = { rig, targetX: rPlayer.x, targetZ: rPlayer.z, targetHeading: rPlayer.heading };
          remoteRigs.set(rid, entry);
        }
        entry.targetX = rPlayer.x;
        entry.targetZ = rPlayer.z;
        entry.targetHeading = rPlayer.heading;
        entry.rig.group.position.x = THREE.MathUtils.damp(entry.rig.group.position.x, entry.targetX, 10, dt);
        entry.rig.group.position.z = THREE.MathUtils.damp(entry.rig.group.position.z, entry.targetZ, 10, dt);
        entry.rig.group.rotation.y = THREE.MathUtils.damp(entry.rig.group.rotation.y, entry.targetHeading, 10, dt);
      }
      for (const [rid, entry] of remoteRigs.entries()) {
        if (!activeRemoteIds.has(rid)) {
          scene.remove(entry.rig.group);
          remoteRigs.delete(rid);
        }
      }

      // 11. Camera Choreography (5 Modes with Smooth Exponential Damping & FOV Speed Sense)
      _forwardVec.set(Math.sin(phys.heading), 0, Math.cos(phys.heading));
      const desiredFov = camMode === 'cockpit' ? 68 : 60 + Math.min(14, speedKmh * 0.08);
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 5, dt);
        camera.updateProjectionMatrix();
      }

      if (camMode === 'chase') {
        const orbitAngle = phys.heading + camOrbit.yaw;
        const distBack = 9.4;
        const camH = 2.6 + camOrbit.pitch * 6.5 + phys.y + phys.suspensionY * 0.4;
        _camTargetPos.set(
          phys.x - Math.sin(orbitAngle) * distBack,
          camH,
          phys.z - Math.cos(orbitAngle) * distBack
        );
        _camTargetLook.set(phys.x + _forwardVec.x * 2.5, 1.55 + phys.y, phys.z + _forwardVec.z * 2.5);
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-9 * dt));
        camera.lookAt(_camTargetLook);
      } else if (camMode === 'cockpit') {
        // Inside RHD Ses'fikile driver seat looking over steering wheel & dashboard
        const rightVecX = Math.cos(phys.heading);
        const rightVecZ = -Math.sin(phys.heading);
        _camTargetPos.set(
          phys.x + rightVecX * 0.45 + _forwardVec.x * 0.85,
          1.56 + phys.y + phys.suspensionY,
          phys.z + rightVecZ * 0.45 + _forwardVec.z * 0.85
        );
        _camTargetLook.set(
          phys.x + rightVecX * 0.35 + _forwardVec.x * 18,
          1.35 + phys.y + phys.bodyPitch * 2,
          phys.z + rightVecZ * 0.35 + _forwardVec.z * 18
        );
        camera.position.copy(_camTargetPos);
        camera.lookAt(_camTargetLook);
      } else if (camMode === 'hood') {
        _camTargetPos.set(phys.x + _forwardVec.x * 2.25, 1.55 + phys.y + phys.suspensionY, phys.z + _forwardVec.z * 2.25);
        _camTargetLook.set(phys.x + _forwardVec.x * 24, 1.2 + phys.y, phys.z + _forwardVec.z * 24);
        camera.position.copy(_camTargetPos);
        camera.lookAt(_camTargetLook);
      } else if (camMode === 'door') {
        // Gaardjie side-door angle looking along left boarding flank
        const leftVecX = -Math.cos(phys.heading);
        const leftVecZ = Math.sin(phys.heading);
        _camTargetPos.set(
          phys.x + leftVecX * 3.8 - _forwardVec.x * 4.8,
          2.1 + phys.y,
          phys.z + leftVecZ * 3.8 - _forwardVec.z * 4.8
        );
        _camTargetLook.set(phys.x + _forwardVec.x * 3, 1.2 + phys.y, phys.z + _forwardVec.z * 3);
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-9 * dt));
        camera.lookAt(_camTargetLook);
      } else {
        // Overhead tactical rank cam
        _camTargetPos.set(phys.x, 38, phys.z - 16);
        _camTargetLook.set(phys.x, 0, phys.z + 6);
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-6 * dt));
        camera.lookAt(_camTargetLook);
      }

      // Keep directional sun shadow frustum centered near player
      sunLight.position.set(phys.x + 110, THREE.MathUtils.lerp(165, 52, dusk), phys.z + THREE.MathUtils.lerp(90, -135, dusk));
      sunLight.target.position.set(phys.x, 0, phys.z);
      sunLight.target.updateMatrixWorld();

      // 12. Throttled HUD, Minimap & WebSocket Broadcasts
      if (phys.honkingTimer > 0) phys.honkingTimer -= dt;
      if (elapsed - phys.lastBroadcast > 0.08) {
        phys.lastBroadcast = elapsed;
        propsRef.current.onStateBroadcast({
          x: Number(phys.x.toFixed(2)),
          y: 0,
          z: Number(phys.z.toFixed(2)),
          heading: Number(phys.heading.toFixed(3)),
          speed: Number(speedKmh.toFixed(1)),
          passengers: phys.passengers,
          honking: phys.honkingTimer > 0,
        });
      }

      if (elapsed - phys.lastHudEmit > 0.08) {
        phys.lastHudEmit = elapsed;
        propsRef.current.onTelemetry({
          speedKmh: Math.round(speedKmh),
          rpm: Math.round(phys.rpm),
          gear: phys.gear,
          fuel: Math.round(phys.fuel),
          health: Math.round(phys.health),
          passengers: phys.passengers,
          maxPassengers: spec.capacity,
          currentArea: getDistrictName(phys.x, phys.z),
          nearestRankName: nearestRankInfo.rank.name,
          nearestRankDist: Math.round(nearestRankInfo.dist),
          activeDestination: phys.activeDestination,
          isAtPetrolStation: atFuel,
          isNearWavingPassenger: nearWaving,
          doorOpen: phys.doorOpen,
          roadRageLevel: Math.round(phys.roadRage),
          policeChaseActive: phys.policeChase,
          peakHourActive: isPeak,
          steeringAngle: phys.steerAngle,
          activeWeather: weatherState.activeWeather,
          wetness: Number(weatherState.wetness.toFixed(2)),
          wiperActive: weatherState.wiperActive,
          wiperSweepPhase: Number((0.5 - 0.5 * Math.cos(weatherState.wiperPhase)).toFixed(2)),
          engineOn: isEngineOn,
          sportMode: isSport,
          seatbeltOn: isBeltOn,
          collisionStrikes: phys.collisionStrikes,
          slipAngleDeg: phys.slipAngleDeg,
          isAirborne: phys.y > 0.15,
        });
      }

      if (elapsed - phys.lastMinimapEmit > 0.2) {
        phys.lastMinimapEmit = elapsed;
        propsRef.current.onMinimapUpdate({
          px: phys.x,
          pz: phys.z,
          pHeading: phys.heading,
          traffic: trafficAgents.map((a) => ({
            x: a.group.position.x,
            z: a.group.position.z,
            type: a.kind,
          })),
          peds: peds
            .filter((p) => p.boardedCooldown <= 0)
            .map((p) => ({ x: p.x, z: p.z, waving: p.waving })),
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Keep unused _upVec referenced cleanly
    void _upVec;
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      renderer.domElement.removeEventListener('dblclick', onCanvasDblClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else if (m.material) {
            m.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current.scene = null;
      sceneRefs.current.playerRig = null;
    };
  }, [actionsRef, controlInputRef, remotePlayersRef]);

  return <div ref={mountRef} className="w-full h-full relative" />;
};
