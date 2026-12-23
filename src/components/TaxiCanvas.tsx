import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import {
  ActiveIncident,
  CameraMode,
  CheckpointEncounter,
  CustomPropKind,
  DrivableVehicleKind,
  GameOverState,
  GameRole,
  GlbVehicleRosterEntry,
  GraphicsQualitySetting,
  HudTelemetry,
  IndicatorMode,
  PlacedObject3D,
  RemotePlayer,
  SLANG_VOICE_LINES,
  TAXI_MODELS,
  TaxiModelSpec,
  TimeOfDay,
  TransmissionMode,
  UpgradeState,
  WeaponKind,
  WeatherMode,
  WeatherSetting,
  WiperMode,
} from '../types/game';
import {
  CAPE_TOWN_RANKS,
  EMERGENCY_GLB_MODELS,
  INTERSECTION_CURVE_RADIUS,
  PARKING_LOTS,
  PETROL_STATIONS,
  POLICE_STATIONS,
  POTHOLES,
  ROADBLOCKS,
  ROAD_WIDTH,
  SHOPS,
  TRAFFIC_GLB_MODELS,
  WORLD_HALF_SIZE,
  X_ROADS,
  Z_ROADS,
  getDistrictName,
  getLeftHandLaneHeading,
  getLeftHandLaneOffset,
  getNearestRank,
  isPointOnRoad,
} from '../game/mapData';
import {
  IncidentSceneRig,
  buildAccidentIncidentScene,
  buildProtestIncidentScene,
  buildPursuitBeacon,
  buildRobberyIncidentScene,
} from '../game/incidents';
import {
  EmergencyRig,
  GlbImportRole,
  PedestrianRig,
  TaxiRig,
  animateHumanArmedAim,
  animateHumanPanicCrouch,
  animateHumanSprint,
  animateHumanWalk,
  animateHumanWave,
  computeVisibleVehicleBounds,
  createCapeTownProp,
  createCivilianVehicle,
  createDrivableVehicleRig,
  createMetroAmbulance,
  createPedestrian,
  createPoliceVehicle,
  createSecuritySuv,
  createSesfikileTaxi,
  getSharedGltfLoader,
  makeHiaceLiveryMaterial,
  preloadAllRosterGlbs,
  registerCustomVehicleGlb,
  resetHumanPose,
  resolveGlbAssetUrl,
  resolveRosterEntryForUpload,
  setLightFlareIntensity,
} from '../game/models';
import { buildCapeTownWorld } from '../game/worldBuilder';
import { resolveGraphicsProfile } from '../game/graphicsProfile';
import { HornProfile, SirenStyle, audioEngine } from '../game/audioEngine';

function resolveHornProfile(
  vehicleKind: DrivableVehicleKind,
  rosterId?: string,
  label?: string
): HornProfile {
  const tag = `${rosterId || ''} ${label || ''}`.toLowerCase();
  if (tag.includes('gti') || tag.includes('golf')) return 'gti';
  if (vehicleKind === 'taxi' || tag.includes('hiace') || tag.includes('quantum')) return 'minibus';
  return 'standard';
}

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
  toggleEnterExitVehicle: () => void;
  walkToNearestVehicle: () => void;
  toggleIndicator: (target: 'left' | 'right' | 'hazard') => void;
  setIndicator: (mode: IndicatorMode) => void;
  honk: () => void;
  refuel: () => void;
  repairVehicle: () => void;
  teleportToRank: (x: number, z: number) => void;
  triggerPoliceChase: () => void;
  clearPoliceChase: () => void;
  spawnProp: (kind: Exclude<CustomPropKind, 'glb'>, label: string, scale: number) => PlacedObject3D;
  uploadGlb: (
    file: File,
    scale: number,
    role: GlbImportRole,
    onDone: (obj: PlacedObject3D, matchedVehicleLabel?: string) => void,
    onError: (msg: string) => void
  ) => void;
  spawnGlbFromUrl: (url: string, label: string, scale: number, onDone: (obj: PlacedObject3D) => void, onError: (msg: string) => void) => void;
  spawnRosterVehicle: (rosterId: string, onDone?: (label: string, isPolice: boolean) => void) => void;
  removeProp: (id: string) => void;
  clearProps: () => void;
  startRole: (role: GameRole) => void;
  restartCurrentRoleOrJob: () => void;
  nextResponderJob: () => void;
  respondToIncidentScene: () => void;
  toggleWeapon: () => void;
  fireWeapon: () => void;
  reloadWeapon: () => void;
  switchWeapon: () => void;
}

interface TaxiCanvasProps {
  taxiId: string;
  upgrades: UpgradeState;
  graphicsQuality: GraphicsQualitySetting;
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
    jobTarget?: { x: number; z: number; color: string; label: string } | null;
    activeIncident?: ActiveIncident | null;
  }) => void;
  homeMenuOpen?: boolean;
  onGameOver?: (state: GameOverState | null) => void;
  aiming?: boolean;
}

interface TrafficAgent {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  kind: 'sedan' | 'bakkie' | 'rival-taxi' | 'saps' | 'metro' | 'ambulance' | 'security';
  rosterId?: string;
  colorHex: string;
  glbPath?: string;
  targetLength?: number;
  rigEmergency?: EmergencyRig;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  posAlong: number;
  baseSpeed: number;
  curSpeed: number;
  aggressive: boolean;
  rageTimer: number;
  tiresDamaged?: number;
  chasingPlayer?: boolean;
  chaseX?: number;
  chaseZ?: number;
  chaseHeading?: number;
  suspectHp?: number;
  tacticalTask?: 'patrol' | 'backup_robbery' | 'backup_protest' | 'escort_delivery';
  escortTargetIdx?: number;
  suppressionCooldown?: number;
  hostileRival?: boolean;
  rivalFireCooldown?: number;
  rivalDisabledTimer?: number;
  navX?: number;
  navZ?: number;
  navHeading?: number;
}

interface ParkedVehicleEntry {
  id: string;
  rosterId?: string;
  kind: DrivableVehicleKind;
  label: string;
  colorHex: string;
  x: number;
  z: number;
  heading: number;
  rig: TaxiRig;
  glbPath?: string;
  targetLength?: number;
}

function getVehicleProfile(kind: DrivableVehicleKind, spec: TaxiModelSpec) {
  switch (kind) {
    case 'saps':
      return {
        label: 'SAPS 10111 Highway Patrol',
        maxSpeed: 176,
        accel: 1.38,
        handling: 1.24,
        capacity: 4,
        jobHint: 'Police Intercept (+R420)',
      };
    case 'metro':
      return {
        label: 'Cape Town Metro Police',
        maxSpeed: 172,
        accel: 1.34,
        handling: 1.22,
        capacity: 4,
        jobHint: 'Metro Pursuit (+R420)',
      };
    case 'ambulance':
      return {
        label: 'WC EMS 10177 Ambulance',
        maxSpeed: 164,
        accel: 1.28,
        handling: 1.12,
        capacity: 2,
        jobHint: 'EMS Rescue 10177 (+R550)',
      };
    case 'security':
      return {
        label: 'SAPS TRT V8 Tactical SUV',
        maxSpeed: 200,
        accel: 1.65,
        handling: 1.26,
        capacity: 4,
        jobHint: 'V8 200 km/h · Robbery & Protest Backup · Escorts (+R650)',
      };
    case 'bakkie':
      return {
        label: 'Utility 4x4 Bakkie',
        maxSpeed: 158,
        accel: 1.22,
        handling: 1.08,
        capacity: 4,
        jobHint: 'Freight Cargo Run (+R320)',
      };
    case 'sedan':
      return {
        label: 'Cape Town E-Hailing Sedan',
        maxSpeed: 168,
        accel: 1.26,
        handling: 1.18,
        capacity: 1,
        jobHint: 'VIP E-Hailing (+R240)',
      };
    case 'taxi':
    default:
      return {
        label: spec.name,
        maxSpeed: spec.maxSpeed,
        accel: spec.accel,
        handling: spec.handling,
        capacity: spec.capacity,
        jobHint: 'Rank Commuter Shuttle',
      };
  }
}

interface PedAgent {
  rig: PedestrianRig;
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  waving: boolean;
  canHail: boolean;
  boardedCooldown: number;
  destinationRankIdx: number;
  walkPhase: number;
  state: 'idle' | 'walking_to_door' | 'climbing_in' | 'shop_group' | 'panic_flee' | 'panic_crouch';
  stateTimer: number;
  panicTimer: number;
  panicVx: number;
  panicVz: number;
  homeState: 'idle' | 'shop_group';
  patrolAxis?: 'x' | 'z';
  patrolSpan?: number;
  patrolSpeed?: number;
  patrolDir?: 1 | -1;
  groupLeaderOffset?: number;
  groupLateralOffset?: number;
  groupPhase?: number;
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
const _smokeDryCol = new THREE.Color(0xe2e8f0);
const _smokeSprayCol = new THREE.Color(0xbae6fd);
const _smokeDummy = new THREE.Object3D();

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const TaxiCanvas: React.FC<TaxiCanvasProps> = ({
  taxiId,
  upgrades,
  graphicsQuality,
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
  homeMenuOpen = false,
  onGameOver,
  aiming = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const persistedPhysRef = useRef<{
    x: number;
    y: number;
    z: number;
    heading: number;
    fuel: number;
    health: number;
    passengers: number;
    vehicleKind: DrivableVehicleKind;
  } | null>(null);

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
    homeMenuOpen,
    onGameOver,
    aiming,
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
    homeMenuOpen,
    onGameOver,
    aiming,
  };

  const sceneRefs = useRef<{
    scene: THREE.Scene | null;
    playerRig: TaxiRig | null;
    taxiId: string;
    upgrades: UpgradeState;
    vehicleKind: DrivableVehicleKind;
    resetToTaxi?: () => void;
  }>({ scene: null, playerRig: null, taxiId, upgrades, vehicleKind: 'taxi' });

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
      nextRig.group.position.set(-450, 0, -435);
    }
    scene.add(nextRig.group);
    sceneRefs.current.playerRig = nextRig;
    sceneRefs.current.taxiId = taxiId;
    sceneRefs.current.upgrades = upgrades;
    sceneRefs.current.vehicleKind = 'taxi';
    sceneRefs.current.resetToTaxi?.();
  }, [taxiId, upgrades]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const quality = resolveGraphicsProfile(graphicsQuality);
    const isSoftwareGl = quality.isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: quality.antialias,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = quality.shadowsEnabled;
    renderer.shadowMap.type = quality.shadowType;
    if (quality.shadowsEnabled && (quality.isAndroid || quality.isLowEndMobile || quality.tier === 'low')) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9bc4e2);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x9bc4e2, 0.0017);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(62, container.clientWidth / container.clientHeight, 0.15, quality.cameraFar);
    camera.position.set(-450, 6, -455);

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x57534e, 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.position.set(160, 210, 120);
    sunLight.castShadow = quality.shadowsEnabled;
    sunLight.shadow.mapSize.width = quality.shadowMapSize;
    sunLight.shadow.mapSize.height = quality.shadowMapSize;
    sunLight.shadow.radius = quality.tier === 'low' ? 1 : 2.5;
    const d = quality.shadowDistance;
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

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), quality.maxAnisotropy);
    const worldRefs = buildCapeTownWorld(scene, maxAniso, quality);

    // 3D Cape Town Winter Rain Streak System (centered dynamically around player)
    const rainCount = quality.rainCount;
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

    // 3D Tire Drift Smoke & Wet Road Spray Pool
    const smokeCount = quality.smokeCount;
    const smokeGeo = new THREE.SphereGeometry(0.32, 7, 7);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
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
      baseScale: 0.45,
    }));
    let smokeCursor = 0;
    _smokeDummy.position.set(0, -50, 0);
    _smokeDummy.scale.setScalar(0.001);
    _smokeDummy.updateMatrix();
    for (let i = 0; i < smokeCount; i++) {
      smokeInst.setMatrixAt(i, _smokeDummy.matrix);
      smokeInst.setColorAt(i, _smokeDryCol);
    }
    smokeInst.instanceMatrix.needsUpdate = true;
    if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
    scene.add(smokeInst);

    // Player Taxi Rig + On-Foot Driver Character + Parked Fleet at CBD Lot
    const savedState = persistedPhysRef.current;
    const initialSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
    const initialRig = createSesfikileTaxi(initialSpec, sceneRefs.current.upgrades, initialSpec.name.slice(0, 22));
    initialRig.group.position.set(savedState ? savedState.x : -450, savedState ? savedState.y : 0, savedState ? savedState.z : -435);
    initialRig.group.rotation.y = savedState ? savedState.heading : 0;
    scene.add(initialRig.group);
    sceneRefs.current.scene = scene;
    sceneRefs.current.playerRig = initialRig;
    sceneRefs.current.vehicleKind = 'taxi';

    // Pre-built uniform-matched on-foot player avatars (mobile-friendly shared human geometries)
    const driverWalkRigCivilian = createPedestrian(0xf59e0b, 0x1e293b, { role: 'driver', seed: 1, hairStyle: 'cap' });
    const driverWalkRigSaps = createPedestrian(0x1d4ed8, 0x0f172a, { role: 'saps', seed: 4, hairStyle: 'saps-cap' });
    const driverWalkRigSecurity = createPedestrian(0x0f172a, 0x09090b, { role: 'security', seed: 12, hairStyle: 'saps-cap' });
    driverWalkRigCivilian.group.visible = false;
    driverWalkRigSaps.group.visible = false;
    driverWalkRigSecurity.group.visible = false;
    scene.add(driverWalkRigCivilian.group, driverWalkRigSaps.group, driverWalkRigSecurity.group);
    let driverWalkRig = driverWalkRigCivilian;
    const syncDriverWalkUniform = (kind: DrivableVehicleKind, role: GameRole) => {
      driverWalkRigCivilian.group.visible = false;
      driverWalkRigSaps.group.visible = false;
      driverWalkRigSecurity.group.visible = false;
      if (kind === 'saps' || kind === 'metro' || role === 'saps' || role === 'metro') {
        driverWalkRig = driverWalkRigSaps;
      } else if (kind === 'security' || role === 'security') {
        driverWalkRig = driverWalkRigSecurity;
      } else {
        driverWalkRig = driverWalkRigCivilian;
      }
    };

    // Zero-GC mobile-friendly realistic accident VFX pools (metal sparks + tumbling bumper/glass debris)
    const sparkCount = quality.tier === 'low' ? 18 : 34;
    const sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.34);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 });
    const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sparkInst.frustumCulled = false;
    const sparkSlots = Array.from({ length: sparkCount }, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.35,
    }));
    let sparkCursor = 0;
    let sparkWasActive = false;

    const debrisCount = quality.tier === 'low' ? 16 : 28;
    const debrisGeo = new THREE.BoxGeometry(0.18, 0.06, 0.14);
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25 });
    const debrisInst = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    debrisInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    debrisInst.frustumCulled = false;
    const _debrisGlassCol = new THREE.Color(0xbae6fd);
    const _debrisPlasticCol = new THREE.Color(0x1e293b);
    const _debrisPaintCol = new THREE.Color(0xdc2626);
    const _smokeEngineLightCol = new THREE.Color(0xdbeafe);
    const _smokeEngineDarkCol = new THREE.Color(0x334155);
    const debrisSlots = Array.from({ length: debrisCount }, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      life: 0,
      maxLife: 2.2,
    }));
    let debrisCursor = 0;
    let debrisWasActive = false;
    let engineSmokeCooldown = 0;
    let impactShake = 0;
    let impactRoll = 0;

    // Hide spark & debris slots initially off-screen
    _smokeDummy.position.set(0, -50, 0);
    _smokeDummy.scale.setScalar(0.001);
    _smokeDummy.updateMatrix();
    for (let i = 0; i < sparkCount; i++) sparkInst.setMatrixAt(i, _smokeDummy.matrix);
    for (let i = 0; i < debrisCount; i++) {
      debrisInst.setMatrixAt(i, _smokeDummy.matrix);
      debrisInst.setColorAt(i, i % 2 === 0 ? _debrisGlassCol : _debrisPlasticCol);
    }
    sparkInst.instanceMatrix.needsUpdate = true;
    debrisInst.instanceMatrix.needsUpdate = true;
    if (debrisInst.instanceColor) debrisInst.instanceColor.needsUpdate = true;
    scene.add(sparkInst, debrisInst);

    const triggerAccidentBurst = (cx: number, cz: number, cy: number, intensity: number) => {
      const power = THREE.MathUtils.clamp(intensity, 2.5, 22);
      const nSparks = Math.min(sparkCount, Math.max(4, Math.round(power * 1.15)));
      for (let i = 0; i < nSparks; i++) {
        const s = sparkSlots[sparkCursor % sparkCount];
        sparkCursor++;
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.6 + Math.random() * (power * 0.55);
        s.active = true;
        s.x = cx + (Math.random() - 0.5) * 0.35;
        s.y = cy + Math.random() * 0.25;
        s.z = cz + (Math.random() - 0.5) * 0.35;
        s.vx = Math.cos(ang) * spd;
        s.vy = 2.2 + Math.random() * (power * 0.35);
        s.vz = Math.sin(ang) * spd;
        s.life = 0;
        s.maxLife = 0.22 + Math.random() * 0.28;
      }
      const nDebris = Math.min(debrisCount, Math.max(2, Math.round(power * 0.55)));
      let debColDirty = false;
      for (let i = 0; i < nDebris; i++) {
        const idx = debrisCursor % debrisCount;
        const d = debrisSlots[idx];
        debrisCursor++;
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * (power * 0.35);
        d.active = true;
        d.x = cx + (Math.random() - 0.5) * 0.55;
        d.y = cy + Math.random() * 0.28;
        d.z = cz + (Math.random() - 0.5) * 0.55;
        d.vx = Math.cos(ang) * spd;
        d.vy = 2.4 + Math.random() * 3.4;
        d.vz = Math.sin(ang) * spd;
        d.rx = Math.random() * 6;
        d.ry = Math.random() * 6;
        d.rz = Math.random() * 6;
        d.vrx = (Math.random() - 0.5) * 14;
        d.vry = (Math.random() - 0.5) * 14;
        d.life = 0;
        d.maxLife = 1.4 + Math.random() * 1.4;
        debrisInst.setColorAt(
          idx,
          i % 3 === 0 ? _debrisGlassCol : i % 3 === 1 ? _debrisPlasticCol : _debrisPaintCol
        );
        debColDirty = true;
      }
      if (debColDirty && debrisInst.instanceColor) debrisInst.instanceColor.needsUpdate = true;
      impactShake = Math.max(impactShake, Math.min(0.68, power * 0.038));
      impactRoll = (Math.random() > 0.5 ? 1 : -1) * Math.min(0.14, power * 0.008);
    };

    // 3D Pulsing Job Beacon (for Police Suspect, EMS Rescue, & Cargo Pallet)
    const jobBeaconGroup = new THREE.Group();
    const jobRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.3, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    jobRing.rotation.x = -Math.PI / 2;
    jobRing.position.y = 0.08;
    const jobBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.9, 14, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    jobBeam.position.y = 7;
    const jobCargoBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.1, 1.5),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 })
    );
    jobCargoBox.position.y = 0.55;
    jobCargoBox.visible = false;
    jobBeaconGroup.add(jobRing, jobBeam, jobCargoBox);
    jobBeaconGroup.visible = false;
    scene.add(jobBeaconGroup);

    // Defer heavy GLB roster preloading so first frame & low-end devices never stall
    const preloadTimerId = !quality.skipTrafficHeavyGlb
      ? window.setTimeout(() => {
          if (!disposed) preloadAllRosterGlbs();
        }, 2600)
      : 0;

    const parkedVehicles: ParkedVehicleEntry[] = [];
    // Showcase key SAPS/Emergency, Unmarked, Delivery & Civilian .glb vehicles near CBD starting rank
    const starterFleet: {
      kind: DrivableVehicleKind;
      rosterId: string;
      colorHex: string;
      x: number;
      z: number;
      heading: number;
    }[] = [
      // Hero front row (z = -425): Metro GTI, Unmarked WC Traffic GTI, SAPS Detective Nissan 4x4 & Black Unmarked SAPS TRT V8 SUVs
      { kind: 'metro', rosterId: 'metro-gti-mk7', colorHex: '#f8fafc', x: -458, z: -425, heading: Math.PI - 0.3 },
      { kind: 'metro', rosterId: 'wc-traffic-unmarked-gti', colorHex: '#f8fafc', x: -449, z: -425, heading: Math.PI + 0.1 },
      { kind: 'saps', rosterId: 'saps-detective-nissan-4x4', colorHex: '#1e293b', x: -441, z: -425, heading: Math.PI + 0.35 },
      { kind: 'security', rosterId: 'trt-chevrolet-trailblazer', colorHex: '#0b0f17', x: -433, z: -424, heading: Math.PI + 0.5 },
      { kind: 'security', rosterId: 'trt-suburban-cruiser', colorHex: '#0b0f17', x: -424, z: -425, heading: Math.PI + 0.42 },
      // Middle row (z = -414): White GTI, Brown Everest 2018, Ford Ranger Pickup & Ford Transit Delivery Van
      { kind: 'sedan', rosterId: 'vw-golf-gti-white', colorHex: '#f8fafc', x: -468, z: -414, heading: Math.PI },
      { kind: 'bakkie', rosterId: 'ford-everest-2018', colorHex: '#6b4226', x: -459, z: -414, heading: Math.PI },
      { kind: 'bakkie', rosterId: 'ford-ranger-2023', colorHex: '#b91c1c', x: -441, z: -414, heading: Math.PI },
      { kind: 'bakkie', rosterId: 'ford-transit-l2h2', colorHex: '#f8fafc', x: -432, z: -414, heading: Math.PI },
      // Back row (z = -402): EMS Ambulance & Nissan 4x4 Civilian
      { kind: 'ambulance', rosterId: 'wc-ems-ambulance', colorHex: '#f8fafc', x: -456, z: -402, heading: Math.PI },
      { kind: 'bakkie', rosterId: 'nissan-4x4-traffic', colorHex: '#475569', x: -444, z: -402, heading: Math.PI },
    ];
    const allRosterEntries = [...TRAFFIC_GLB_MODELS, ...EMERGENCY_GLB_MODELS];
    starterFleet.forEach((sf, sIdx) => {
      const roster = allRosterEntries.find((r) => r.id === sf.rosterId);
      const prof = getVehicleProfile(sf.kind, initialSpec);
      const rig = createDrivableVehicleRig(
        sf.kind,
        initialSpec,
        sceneRefs.current.upgrades,
        sf.colorHex,
        roster?.label || prof.label,
        roster?.path,
        roster?.targetLength,
        roster?.id
      );
      rig.group.position.set(sf.x, 0, sf.z);
      rig.group.rotation.y = sf.heading;
      rig.headlightSpot.intensity = 0;
      rig.headlights.forEach((hl) => setLightFlareIntensity(hl, false, 0.9, 0.1));
      rig.headlightBeams.forEach((b) => {
        b.visible = false;
      });
      scene.add(rig.group);
      parkedVehicles.push({
        id: `parked_${sf.kind}_${sIdx}`,
        rosterId: roster?.id || sf.rosterId,
        kind: sf.kind,
        label: roster?.label || prof.label,
        colorHex: sf.colorHex,
        x: sf.x,
        z: sf.z,
        heading: sf.heading,
        rig,
        glbPath: rig.glbPath || roster?.path,
        targetLength: rig.targetLength || roster?.targetLength,
      });
    });

    // Spawn AI Traffic balanced across every quality tier: sedans, Rangers, hatchbacks, brown Everest,
    // white GTI, Metro GTI, unmarked WC Traffic GTI, Nissan 4x4 civilian & SAPS Detective unmarked, and Ford Transit Delivery Van
    const trafficAgents: TrafficAgent[] = [];
    const trafficSpecs: {
      rosterId: string;
      color?: string;
      aggressive: boolean;
    }[] = [
      { rosterId: 'vw-golf-gti-white', color: '#f8fafc', aggressive: false },
      { rosterId: 'metro-gti-mk7', color: '#f8fafc', aggressive: false },
      { rosterId: 'wc-traffic-unmarked-gti', color: '#f8fafc', aggressive: false },
      { rosterId: 'trt-chevrolet-trailblazer', color: '#0b0f17', aggressive: false },
      { rosterId: 'saps-detective-nissan-4x4', color: '#1e293b', aggressive: false },
      { rosterId: 'ford-everest-2018', color: '#6b4226', aggressive: false },
      { rosterId: 'ford-transit-l2h2', color: '#f8fafc', aggressive: false },
      { rosterId: 'ford-ranger-2023', color: '#b91c1c', aggressive: true },
      { rosterId: 'nissan-4x4-traffic', color: '#475569', aggressive: false },
      { rosterId: 'corolla-e180-2014', color: '#e2e8f0', aggressive: false },
      { rosterId: 'suzuki-s-presso', color: '#f97316', aggressive: false },
      { rosterId: 'trt-suburban-cruiser', color: '#0b0f17', aggressive: false },
      { rosterId: 'toyota-hiace-glx-2020', color: '#f8fafc', aggressive: true },
      { rosterId: 'hatchback-city', color: '#0284c7', aggressive: false },
      { rosterId: 'toyota-hiace-glx-2020', color: '#e2e8f0', aggressive: true },
      { rosterId: 'ford-ranger-2023', color: '#1d4ed8', aggressive: false },
      { rosterId: 'wc-ems-ambulance', aggressive: false },
      { rosterId: 'toyota-hiace-glx-2020', color: '#fef3c7', aggressive: true },
      { rosterId: 'ford-everest-2018', color: '#6b4226', aggressive: false },
      { rosterId: 'ford-transit-l2h2', color: '#f8fafc', aggressive: false },
      { rosterId: 'sedan-city', color: '#0f766e', aggressive: false },
      { rosterId: 'hatchback-city', color: '#eab308', aggressive: false },
      { rosterId: 'saps-gti-mk7', color: '#f8fafc', aggressive: false },
    ];

    const buildTrafficMeshForRoster = (roster: GlbVehicleRosterEntry, colorHex: string) => {
      const kind: TrafficAgent['kind'] = roster.trafficKind;
      if (kind === 'saps' || kind === 'metro') {
        const rigEmergency = createPoliceVehicle(kind === 'metro' ? 'Metro Police' : 'SAPS', roster.id, 'lod', roster);
        return { kind, group: rigEmergency.group, wheels: rigEmergency.wheels, frontWheelPivots: rigEmergency.frontWheelPivots, rigEmergency };
      }
      if (kind === 'ambulance') {
        const rigEmergency = createMetroAmbulance('lod', false, roster);
        return { kind, group: rigEmergency.group, wheels: rigEmergency.wheels, frontWheelPivots: rigEmergency.frontWheelPivots, rigEmergency };
      }
      if (kind === 'security') {
        const rigEmergency = createSecuritySuv('lod', false, roster);
        return { kind, group: rigEmergency.group, wheels: rigEmergency.wheels, frontWheelPivots: rigEmergency.frontWheelPivots, rigEmergency };
      }
      const civ = createCivilianVehicle(kind, colorHex, 'lod', roster);
      return { kind, group: civ.group, wheels: civ.wheels, frontWheelPivots: civ.frontWheelPivots, rigEmergency: undefined };
    };

    trafficSpecs.slice(0, quality.trafficCount).forEach((ts, idx) => {
      const roster =
        allRosterEntries.find((e) => e.id === ts.rosterId) ||
        TRAFFIC_GLB_MODELS[idx % TRAFFIC_GLB_MODELS.length];
      const kind: TrafficAgent['kind'] = roster.trafficKind;
      const colorHex =
        ts.color ||
        roster.defaultColor ||
        (kind === 'saps' || kind === 'metro'
          ? '#e2e8f0'
          : kind === 'security'
            ? '#0b0f17'
            : '#f8fafc');
      const built = buildTrafficMeshForRoster(roster, colorHex);

      const axis: 'x' | 'z' = idx % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = idx % 4 < 2 ? 1 : -1;
      const laneOffset = getLeftHandLaneOffset(axis, dir);
      const laneCoord =
        (axis === 'x' ? Z_ROADS[idx % Z_ROADS.length] : X_ROADS[idx % X_ROADS.length]) + laneOffset;
      const posAlong = -510 + ((idx * 107) % 1020);

      if (axis === 'x') {
        built.group.position.set(posAlong, 0, laneCoord);
        built.group.rotation.y = getLeftHandLaneHeading('x', dir);
      } else {
        built.group.position.set(laneCoord, 0, posAlong);
        built.group.rotation.y = getLeftHandLaneHeading('z', dir);
      }

      scene.add(built.group);
      trafficAgents.push({
        group: built.group,
        wheels: built.wheels,
        frontWheelPivots: built.frontWheelPivots,
        kind,
        rosterId: roster.id,
        colorHex,
        glbPath: built.rigEmergency?.glbPath || roster.path,
        targetLength: built.rigEmergency?.targetLength || roster.targetLength,
        rigEmergency: built.rigEmergency,
        axis,
        laneCoord,
        dir,
        posAlong,
        baseSpeed: kind === 'ambulance' ? 21 : ts.aggressive ? 18 : 13,
        curSpeed: 12,
        aggressive: ts.aggressive,
        rageTimer: 0,
      });
    });

    // Spawn Realistic Waving Pedestrians along sidewalks & ranks
    const peds: PedAgent[] = [];
    const shirtPalette = [0xf59e0b, 0x0ea5e9, 0xef4444, 0x22c55e, 0xa855f7, 0xf43f5e, 0xf8fafc];
    const pantsPalette = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46];

    for (let i = 0; i < quality.pedCount; i++) {
      const rig = createPedestrian(shirtPalette[i % shirtPalette.length], pantsPalette[i % pantsPalette.length], {
        role: 'civilian',
        seed: i,
      });
      let px = 0;
      let pz = 0;
      if (i < CAPE_TOWN_RANKS.length * 2) {
        const rank = CAPE_TOWN_RANKS[i % CAPE_TOWN_RANKS.length];
        const isLarge = (rank.bayCount ?? 5) > 10;
        if (isLarge) {
          const slot = Math.floor(i / CAPE_TOWN_RANKS.length);
          px = rank.plazaX + (slot === 0 ? -12 : 12);
          pz = rank.plazaZ + (slot === 0 ? -2.2 : 2.2);
        } else {
          const sz = rank.plazaZ >= rank.z ? 1 : -1;
          px = rank.plazaX + (i < CAPE_TOWN_RANKS.length ? -4.8 : 0.4);
          pz = rank.plazaZ + sz * 5.9;
        }
      } else {
        const onZ = i % 2 === 0;
        if (onZ) {
          px = X_ROADS[i % X_ROADS.length] + (i % 4 < 2 ? 10.4 : -10.4);
          pz = -510 + ((i * 83) % 1020);
        } else {
          pz = Z_ROADS[i % Z_ROADS.length] + (i % 4 < 2 ? 10.4 : -10.4);
          px = -530 + ((i * 97) % 1060);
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
        canHail: true,
        boardedCooldown: 0,
        destinationRankIdx: (i * 3 + 2) % CAPE_TOWN_RANKS.length,
        walkPhase: i * 0.7,
        state: 'idle',
        stateTimer: 0,
        panicTimer: 0,
        panicVx: 0,
        panicVz: 0,
        homeState: 'idle',
      });
    }

    // Spawn Realistic Walking Groups at every Shopfront (couples, friends, families with bags)
    SHOPS.forEach((shop, shopIdx) => {
      const toRoadX = Math.sign(shop.roadX - shop.x);
      const toRoadZ = Math.sign(shop.roadZ - shop.z);
      // Center of concrete promenade sidewalk directly between storefront & road curb
      const promX = shop.x + toRoadX * 7.2;
      const promZ = shop.z + toRoadZ * 7.2;
      const patrolAxis: 'x' | 'z' = Math.abs(toRoadX) > 0 ? 'z' : 'x';

      // Two distinct walking social groups per shop (group A: 3 people, group B: 2 people)
      const groupConfigs: { members: { gender: 'male' | 'female'; age: 'youth' | 'adult' | 'elder'; build: 'slim' | 'average' | 'heavy'; bag: boolean }[]; dir: 1 | -1; lat: number; phase: number }[] = [
        {
          dir: 1,
          lat: -0.75,
          phase: shopIdx * 1.1,
          members: [
            { gender: 'female', age: 'adult', build: 'average', bag: true },
            { gender: 'female', age: 'elder', build: 'heavy', bag: true },
            { gender: 'male', age: 'youth', build: 'slim', bag: false },
          ],
        },
        {
          dir: -1,
          lat: 0.75,
          phase: shopIdx * 1.7 + 2.4,
          members: [
            { gender: 'male', age: 'adult', build: 'heavy', bag: true },
            { gender: 'female', age: 'adult', build: 'slim', bag: true },
          ],
        },
      ];

      groupConfigs.forEach((grp, gIdx) => {
        grp.members.forEach((m, mIdx) => {
          const seed = 180 + shopIdx * 19 + gIdx * 7 + mIdx * 3;
          const rig = createPedestrian(
            shirtPalette[(seed + mIdx) % shirtPalette.length],
            pantsPalette[(seed + gIdx) % pantsPalette.length],
            {
              role: 'civilian',
              seed,
              gender: m.gender,
              ageGroup: m.age,
              build: m.build,
              carryBag: m.bag,
            }
          );
          const leaderOff = (mIdx - 1) * 0.72;
          const lateralOff = grp.lat + (mIdx % 2 === 0 ? -0.45 : 0.45);
          const sx = patrolAxis === 'x' ? promX + leaderOff : promX + lateralOff;
          const sz = patrolAxis === 'z' ? promZ + leaderOff : promZ + lateralOff;
          rig.group.position.set(sx, 0, sz);
          scene.add(rig.group);
          peds.push({
            rig,
            x: sx,
            z: sz,
            baseX: promX,
            baseZ: promZ,
            waving: false,
            canHail: false,
            boardedCooldown: 0,
            destinationRankIdx: shopIdx % CAPE_TOWN_RANKS.length,
            walkPhase: grp.phase + mIdx * 0.55,
            state: 'shop_group',
            stateTimer: 0,
            panicTimer: 0,
            panicVx: 0,
            panicVz: 0,
            homeState: 'shop_group',
            patrolAxis,
            patrolSpan: 10.5,
            patrolSpeed: 1.35 + (gIdx % 2) * 0.25,
            patrolDir: grp.dir,
            groupLeaderOffset: leaderOff,
            groupLateralOffset: lateralOff,
            groupPhase: grp.phase,
          });
        });
      });
    });

    let lastPanicToastAtMs = 0;
    const triggerGunfirePanic = (shotX: number, shotZ: number) => {
      let panickedCount = 0;
      for (const ped of peds) {
        if (ped.boardedCooldown > 0 || ped.state === 'climbing_in') continue;
        const dx = ped.x - shotX;
        const dz = ped.z - shotZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 68) continue;

        ped.waving = false;
        if (ped.state === 'walking_to_door') {
          ped.stateTimer = 0;
        }
        const isElder = ped.rig.ageGroup === 'elder';
        const isYouth = ped.rig.ageGroup === 'youth';
        const shouldCrouch =
          dist < 16 || (isElder && dist < 26 && Math.random() < 0.5) || Math.random() < 0.26;

        ped.panicTimer = 6.5 + Math.random() * 3.5;
        if (shouldCrouch) {
          ped.state = 'panic_crouch';
          ped.panicVx = 0;
          ped.panicVz = 0;
        } else {
          ped.state = 'panic_flee';
          const baseAng = dist > 0.4 ? Math.atan2(dx, dz) : Math.random() * Math.PI * 2;
          const scatter = baseAng + (Math.random() - 0.5) * 0.65;
          const fleeSpeed = isYouth ? 5.9 : isElder ? 3.8 : 5.2;
          ped.panicVx = Math.sin(scatter) * fleeSpeed;
          ped.panicVz = Math.cos(scatter) * fleeSpeed;
        }
        panickedCount++;
      }
      const nowMs = performance.now();
      if (panickedCount > 0 && nowMs - lastPanicToastAtMs > 9500) {
        lastPanicToastAtMs = nowMs;
        propsRef.current.onVoiceToast(
          'Bystander',
          'Haaibo! Shots fired — everybody get down and run!',
          'rage'
        );
      }
    };

    // Remote Multiplayer Taxis map & Custom Placed 3D Objects
    const remoteRigs = new Map<string, { rig: TaxiRig; targetX: number; targetZ: number; targetHeading: number }>();
    const customObjectsMap = new Map<string, { mesh: THREE.Object3D; kind: CustomPropKind; x: number; z: number }>();
    const gltfLoader = getSharedGltfLoader();
    const objLoader = new OBJLoader();

    const spawnLiveRosterAgentNearPlayer = (roster: GlbVehicleRosterEntry): TrafficAgent => {
      // Snap onto closest arterial road ahead of the player so it immediately patrols / drives in traffic
      let bestXRoad = X_ROADS[0];
      let bestXDist = Infinity;
      X_ROADS.forEach((rx) => {
        const d = Math.abs(phys.x - rx);
        if (d < bestXDist) {
          bestXDist = d;
          bestXRoad = rx;
        }
      });
      let bestZRoad = Z_ROADS[0];
      let bestZDist = Infinity;
      Z_ROADS.forEach((rz) => {
        const d = Math.abs(phys.z - rz);
        if (d < bestZDist) {
          bestZDist = d;
          bestZRoad = rz;
        }
      });

      const axis: 'x' | 'z' = bestZDist <= bestXDist ? 'x' : 'z';
      const fwd = axis === 'x' ? Math.sin(phys.heading) : Math.cos(phys.heading);
      const dir: 1 | -1 = fwd >= 0 ? 1 : -1;
      const laneCoord = (axis === 'x' ? bestZRoad : bestXRoad) + getLeftHandLaneOffset(axis, dir);
      const posAlong = THREE.MathUtils.clamp(
        (axis === 'x' ? phys.x : phys.z) + dir * 18,
        axis === 'x' ? -565 : -535,
        axis === 'x' ? 565 : 555
      );

      const colorHex =
        roster.defaultColor ||
        (roster.trafficKind === 'saps' || roster.trafficKind === 'metro'
          ? '#e2e8f0'
          : roster.trafficKind === 'security'
            ? '#0b0f17'
            : '#f8fafc');
      const built = buildTrafficMeshForRoster(roster, colorHex);
      if (axis === 'x') {
        built.group.position.set(posAlong, 0, laneCoord);
        built.group.rotation.y = getLeftHandLaneHeading('x', dir);
      } else {
        built.group.position.set(laneCoord, 0, posAlong);
        built.group.rotation.y = getLeftHandLaneHeading('z', dir);
      }
      scene.add(built.group);

      const agent: TrafficAgent = {
        group: built.group,
        wheels: built.wheels,
        frontWheelPivots: built.frontWheelPivots,
        kind: built.kind,
        rosterId: roster.id,
        colorHex,
        glbPath: built.rigEmergency?.glbPath || roster.path,
        targetLength: built.rigEmergency?.targetLength || roster.targetLength,
        rigEmergency: built.rigEmergency,
        axis,
        laneCoord,
        dir,
        posAlong,
        baseSpeed: built.kind === 'saps' || built.kind === 'metro' ? 16 : built.kind === 'ambulance' ? 21 : 14,
        curSpeed: 10,
        aggressive: built.kind === 'bakkie' && roster.id === 'ford-ranger-2023',
        rageTimer: 0,
      };
      trafficAgents.push(agent);
      return agent;
    };

    const refreshRosterVisuals = (roster: GlbVehicleRosterEntry) => {
      trafficAgents.forEach((ag) => {
        if (ag.rosterId !== roster.id && ag.glbPath !== roster.path) return;
        const pos = ag.group.position.clone();
        const rot = ag.group.rotation.clone();
        scene.remove(ag.group);
        const built = buildTrafficMeshForRoster(roster, ag.colorHex);
        built.group.position.copy(pos);
        built.group.rotation.copy(rot);
        scene.add(built.group);
        ag.group = built.group;
        ag.wheels = built.wheels;
        ag.frontWheelPivots = built.frontWheelPivots;
        ag.rigEmergency = built.rigEmergency;
        ag.glbPath = roster.path;
        ag.targetLength = roster.targetLength;
      });

      if (roster.trafficKind === 'saps' || roster.trafficKind === 'metro') {
        worldRefs.roadblockUnits.forEach((unit) => {
          if (unit.rosterId !== roster.id && unit.rig.glbPath !== roster.path) return;
          const parent = unit.rig.group.parent || scene;
          const pos = unit.rig.group.position.clone();
          const rot = unit.rig.group.rotation.clone();
          parent.remove(unit.rig.group);
          const nextRig = createPoliceVehicle(unit.agency, roster.id, 'lod', roster);
          nextRig.group.position.copy(pos);
          nextRig.group.rotation.copy(rot);
          parent.add(nextRig.group);
          unit.rig = nextRig;
        });
      }

      parkedVehicles.forEach((pv) => {
        if (pv.glbPath !== roster.path && pv.rosterId !== roster.id) return;
        const pos = pv.rig.group.position.clone();
        const rot = pv.rig.group.rotation.clone();
        scene.remove(pv.rig.group);
        const nextRig = createDrivableVehicleRig(
          pv.kind,
          initialSpec,
          sceneRefs.current.upgrades,
          pv.colorHex,
          pv.label,
          roster.path,
          roster.targetLength,
          pv.rosterId || roster.id
        );
        nextRig.group.position.copy(pos);
        nextRig.group.rotation.copy(rot);
        nextRig.headlightSpot.intensity = 0;
        nextRig.headlights.forEach((hl) => setLightFlareIntensity(hl, false, 0.9, 0.1));
        nextRig.headlightBeams.forEach((b) => {
          b.visible = false;
        });
        scene.add(nextRig.group);
        pv.rig = nextRig;
      });
    };

    // Physics State (Rigid-body 2D/3D slip, yaw inertia, 4-corner suspension, collision strikes)
    const phys = {
      x: savedState ? savedState.x : -450,
      y: savedState ? savedState.y : 0,
      z: savedState ? savedState.z : -435,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: savedState ? savedState.heading : 0, // 0 = +Z
      yawRate: 0,
      speed: 0, // signed longitudinal speed m/s
      prevVForward: 0,
      steerAngle: 0,
      slipAngleDeg: 0,
      rpm: 850,
      gear: 1, // -1, 0, 1..5
      fuel: savedState ? savedState.fuel : 94,
      health: savedState ? savedState.health : 100,
      collisionStrikes: 0,
      collisionCooldown: 0,
      passengers: savedState ? savedState.passengers : 2,
      activeDestination: CAPE_TOWN_RANKS[3], // Gugulethu first trip
      doorOpen: false,
      doorTimer: 0,
      doorProgress: 0,
      suspensionY: 0,
      suspensionVel: 0,
      bodyRoll: 0,
      rollVel: 0,
      bodyPitch: 0,
      pitchVel: 0,
      curbCooldown: 0,
      roadRage: 0,
      policeChase: false,
      honkingTimer: 0,
      potholeCooldown: 0,
      checkpointCooldown: 0,
      stationServiceCooldown: 0,
      lastBroadcast: 0,
      lastHudEmit: 0,
      lastMinimapEmit: 0,
      lastTrafficRageLine: 0,
      lastFuelWarn: 0,
      lastBeltWarn: 0,
      smokeCooldown: 0,
      sprayCooldown: 0,
      vehicleKind: 'taxi' as DrivableVehicleKind,
      vehicleRosterId: 'toyota-hiace-glx-2020' as string | undefined,
      vehicleLabel: initialSpec.name,
      vehicleColor: sceneRefs.current.upgrades.customColor,
      onFoot: false,
      walkPhase: 0,
      sirenActive: false,
      jobStage: 'pickup' as 'pickup' | 'dropoff',
      jobTargetX: CAPE_TOWN_RANKS[3].plazaX,
      jobTargetZ: CAPE_TOWN_RANKS[3].plazaZ,
      jobTargetName: CAPE_TOWN_RANKS[3].name,
      suspectAgentIdx: -1,
      escortAgentIdx: -1,
      securityMode: 'robbery_backup' as 'robbery_backup' | 'protest_backup' | 'delivery_escort',
      jobsCompleted: 0,
      cleanRun: true,
      nearWaving: false,
      nearbyVehicleLabel: null as string | null,
      nearbyVehicleJobHint: null as string | null,
      autoWalkingToVehicle: false,
      autoWalkTargetX: 0,
      autoWalkTargetZ: 0,
      autoWalkTargetLabel: '',
      nearestVehicleDist: null as number | null,
      indicatorMode: 'off' as IndicatorMode,
      indicatorTimer: 0,
      indicatorBlinkOn: false,
      indicatorAutoCancelArmed: false,
      role: 'taxi' as GameRole,
      wantedLevel: 0,
      bustProgress: 0,
      gameOver: null as GameOverState | null,
      weaponDrawn: false,
      weaponKind: 'pistol' as WeaponKind,
      ammo: 15,
      maxAmmo: 15,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      activeIncident: null as ActiveIncident | null,
      jobSequenceIdx: 0,
      escapeTimer: 0,
    };

    // Active 3D incident scene, pursuit roof beacon, and firearm tracer/muzzle VFX
    let activeIncidentRig: IncidentSceneRig | null = null;
    const pursuitBeacon = buildPursuitBeacon();
    pursuitBeacon.visible = false;
    scene.add(pursuitBeacon);

    const muzzleFlashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
    );
    muzzleFlashMesh.visible = false;
    scene.add(muzzleFlashMesh);

    const tracerGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 1),
    ]);
    const tracerMat = new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });
    const tracerLine = new THREE.Line(tracerGeo, tracerMat);
    tracerLine.visible = false;
    scene.add(tracerLine);

    const impactSparkMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 })
    );
    impactSparkMesh.visible = false;
    scene.add(impactSparkMesh);
    let muzzleFlashTimer = 0;

    // Reset all AI police units from active player chase
    const clearAiPoliceChase = () => {
      trafficAgents.forEach((a) => {
        a.chasingPlayer = false;
        a.chaseX = undefined;
        a.chaseZ = undefined;
        a.chaseHeading = undefined;
      });
    };

    const clearAiTacticalBackup = () => {
      trafficAgents.forEach((a) => {
        if (a.tacticalTask === 'backup_robbery' || a.tacticalTask === 'backup_protest') {
          a.tacticalTask = 'patrol';
          a.suppressionCooldown = 0;
        }
      });
    };

    const dispatchTacticalBackupForIncident = (
      incX: number,
      incZ: number,
      mode: 'robbery' | 'protest'
    ) => {
      let trtUnits = trafficAgents.filter((a) => a.kind === 'security');
      if (trtUnits.length === 0) {
        const trtRoster =
          EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-chevrolet-trailblazer') ||
          EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-suburban-cruiser');
        if (trtRoster) {
          const built = buildTrafficMeshForRoster(trtRoster, '#0b0f17');
          const axis: 'x' | 'z' = 'x';
          const dir: 1 | -1 = 1;
          const laneCoord = Z_ROADS[0] + getLeftHandLaneOffset(axis, dir);
          built.group.position.set(incX - 85, 0, laneCoord);
          built.group.rotation.y = getLeftHandLaneHeading(axis, dir);
          scene.add(built.group);
          const spawned: TrafficAgent = {
            group: built.group,
            wheels: built.wheels,
            frontWheelPivots: built.frontWheelPivots,
            kind: built.kind,
            rosterId: trtRoster.id,
            colorHex: '#0b0f17',
            glbPath: built.rigEmergency?.glbPath || trtRoster.path,
            targetLength: built.rigEmergency?.targetLength || trtRoster.targetLength,
            rigEmergency: built.rigEmergency,
            axis,
            laneCoord,
            dir,
            posAlong: incX - 85,
            baseSpeed: 18,
            curSpeed: 16,
            aggressive: false,
            rageTimer: 0,
          };
          trafficAgents.push(spawned);
          trtUnits = [spawned];
        }
      }

      const task = mode === 'robbery' ? 'backup_robbery' : 'backup_protest';
      trtUnits.forEach((u, idx) => {
        u.tacticalTask = task;
        u.escortTargetIdx = undefined;
        u.suppressionCooldown = 1.6 + idx * 0.9;
        const curX = u.navX ?? u.group.position.x;
        const curZ = u.navZ ?? u.group.position.z;
        const dist = Math.hypot(curX - incX, curZ - incZ);

        // Always bring the lead black unmarked SAPS Tactical Response SUV onto a nearby road (~85m) for Armed Robberies
        if (idx === 0 && mode === 'robbery' && dist > 155) {
          const bestRoadX = X_ROADS.reduce((b, r) => (Math.abs(r - incX) < Math.abs(b - incX) ? r : b), X_ROADS[0]);
          const bestRoadZ = Z_ROADS.reduce((b, r) => (Math.abs(r - incZ) < Math.abs(b - incZ) ? r : b), Z_ROADS[0]);
          const useXAxis = Math.abs(bestRoadZ - incZ) <= Math.abs(bestRoadX - incX);
          if (useXAxis) {
            const sign = curX >= incX ? 1 : -1;
            const spawnX = THREE.MathUtils.clamp(incX + sign * 85, -560, 560);
            const dir: 1 | -1 = sign === 1 ? -1 : 1;
            const spawnZ = bestRoadZ + getLeftHandLaneOffset('x', dir);
            u.navX = spawnX;
            u.navZ = spawnZ;
            u.navHeading = getLeftHandLaneHeading('x', dir);
          } else {
            const sign = curZ >= incZ ? 1 : -1;
            const spawnZ = THREE.MathUtils.clamp(incZ + sign * 85, -520, 520);
            const dir: 1 | -1 = sign === 1 ? -1 : 1;
            const spawnX = bestRoadX + getLeftHandLaneOffset('z', dir);
            u.navX = spawnX;
            u.navZ = spawnZ;
            u.navHeading = getLeftHandLaneHeading('z', dir);
          }
          u.group.position.set(u.navX, 0, u.navZ);
          u.group.rotation.y = u.navHeading;
        } else {
          u.navX = curX;
          u.navZ = curZ;
          u.navHeading = u.navHeading ?? u.group.rotation.y;
        }
      });

      // Also dispatch nearest marked SAPS patrol unit so SAPS & Tactical Response coordinate on scene
      const sapsUnits = trafficAgents
        .filter((a) => a.kind === 'saps')
        .sort(
          (a, b) =>
            Math.hypot(a.group.position.x - incX, a.group.position.z - incZ) -
            Math.hypot(b.group.position.x - incX, b.group.position.z - incZ)
        );
      if (sapsUnits[0]) {
        const s = sapsUnits[0];
        s.tacticalTask = task;
        s.navX = s.navX ?? s.group.position.x;
        s.navZ = s.navZ ?? s.group.position.z;
        s.navHeading = s.navHeading ?? s.group.rotation.y;
      }
    };

    const clearActiveIncidentScene = () => {
      if (activeIncidentRig) {
        activeIncidentRig.dispose();
        activeIncidentRig = null;
      }
      pursuitBeacon.visible = false;
      phys.activeIncident = null;
      phys.bustProgress = 0;
      phys.escortAgentIdx = -1;
      clearAiTacticalBackup();
    };

    const triggerGameOverState = (
      outcome: GameOverState['outcome'],
      title: string,
      subtitle: string,
      reward?: number
    ) => {
      if (phys.gameOver) return;
      const st: GameOverState = { outcome, role: phys.role, title, subtitle, reward };
      phys.gameOver = st;
      phys.vx = 0;
      phys.vz = 0;
      phys.speed = 0;
      if (outcome === 'busted' || outcome === 'job_failed') {
        audioEngine.playBustedSting();
      } else {
        audioEngine.playFareCollect();
      }
      propsRef.current.onGameOver?.(st);
    };

    const assignJobForVehicle = (kind: DrivableVehicleKind) => {
      clearActiveIncidentScene();
      phys.jobStage = 'pickup';
      phys.cleanRun = true;
      phys.suspectAgentIdx = -1;
      phys.escortAgentIdx = -1;
      phys.passengers = 0;
      phys.escapeTimer = 0;

      if (kind === 'taxi') {
        phys.sirenActive = false;
        phys.role = 'taxi';
        phys.weaponDrawn = false;
        phys.activeDestination = CAPE_TOWN_RANKS[Math.floor(Math.random() * CAPE_TOWN_RANKS.length)];
        const msg = 'Sesfikile ready! Stay in the left lane and pick up waving commuters!';
        propsRef.current.onVoiceToast('Gaardjie', msg, 'gaardjie');
        audioEngine.speakSlang(msg, 'gaardjie');
      } else if (kind === 'saps' || kind === 'metro') {
        phys.role = kind;
        phys.weaponDrawn = true;
        phys.sirenActive = true;
        phys.policeChase = false;
        clearAiPoliceChase();
        const cycle = phys.jobSequenceIdx % 4;
        phys.jobSequenceIdx += 1;

        if (cycle === 0) {
          // Armed robbery at a Shop or Gas Station Convenience Store!
          const useFuelStore = Math.random() < 0.45;
          if (useFuelStore) {
            const st = pickRandom(PETROL_STATIONS);
            const sx = st.x;
            const sz = st.z - 16.5;
            activeIncidentRig = buildRobberyIncidentScene(sx, sz, 2, 0, false);
            scene.add(activeIncidentRig.group);
            phys.jobTargetX = sx;
            phys.jobTargetZ = sz;
            phys.jobTargetName = st.storeName;
            phys.activeIncident = {
              id: `inc_rob_${Date.now()}`,
              kind: 'robbery',
              title: 'Armed Convenience Store Robbery',
              locationName: st.storeName,
              description: 'Armed suspects at fuel store. Black unmarked SAPS Tactical Response en route as backup!',
              x: sx,
              z: sz,
              priority: 'CRITICAL',
              reward: 650,
              arrived: false,
              progress: 0,
              suspectsRemaining: 2,
              suspectsTotal: 2,
            };
          } else {
            const shop = pickRandom(SHOPS);
            const fx = Math.sin(shop.rotationY);
            const fz = Math.cos(shop.rotationY);
            const sx = shop.x + fx * 8.0;
            const sz = shop.z + fz * 8.0;
            activeIncidentRig = buildRobberyIncidentScene(sx, sz, 2, shop.rotationY, false);
            scene.add(activeIncidentRig.group);
            phys.jobTargetX = sx;
            phys.jobTargetZ = sz;
            phys.jobTargetName = shop.name;
            phys.activeIncident = {
              id: `inc_rob_${Date.now()}`,
              kind: 'robbery',
              title: 'Armed Shop Holdup',
              locationName: shop.name,
              description: 'Suspects outside storefront. Unmarked SAPS Tactical Response responding as backup!',
              x: sx,
              z: sz,
              priority: 'CRITICAL',
              reward: 650,
              arrived: false,
              progress: 0,
              suspectsRemaining: 2,
              suspectsTotal: 2,
            };
          }
          dispatchTacticalBackupForIncident(phys.jobTargetX, phys.jobTargetZ, 'robbery');
          audioEngine.playDispatchAlert();
          const msg = `All units! Armed robbery at ${phys.jobTargetName}. SAPS Tactical Response backup en route!`;
          propsRef.current.onVoiceToast(kind === 'saps' ? 'SAPS 10111' : 'Metro Dispatch', msg, 'police');
          audioEngine.speakSlang(msg, 'police');
        } else if (cycle === 1) {
          // Pursuit of fleeing minibus taxi!
          const taxis = trafficAgents
            .map((a, idx) => ({ a, idx }))
            .filter(({ a }) => a.kind === 'rival-taxi');
          const others = trafficAgents
            .map((a, idx) => ({ a, idx }))
            .filter(({ a }) => a.kind === 'bakkie' || a.kind === 'sedan');
          const pool = taxis.length > 0 ? taxis : others;
          const chosen =
            pool.find(({ a }) => Math.hypot(a.group.position.x - phys.x, a.group.position.z - phys.z) > 90) ||
            pool[0];
          if (chosen) {
            chosen.a.tiresDamaged = 0;
            chosen.a.suspectHp = 100;
            phys.suspectAgentIdx = chosen.idx;
            phys.jobTargetX = chosen.a.group.position.x;
            phys.jobTargetZ = chosen.a.group.position.z;
            phys.jobTargetName = getDistrictName(phys.jobTargetX, phys.jobTargetZ);
            pursuitBeacon.visible = true;
            phys.activeIncident = {
              id: `inc_pur_${Date.now()}`,
              kind: 'pursuit',
              title: chosen.a.kind === 'rival-taxi' ? 'Fleeing Minibus Taxi Pursuit' : 'Reckless Vehicle Pursuit',
              locationName: phys.jobTargetName,
              description: 'Box in the vehicle or fire warning/tire shots from patrol car to stop & bust driver.',
              x: phys.jobTargetX,
              z: phys.jobTargetZ,
              priority: 'CODE 3',
              reward: 520,
              arrived: false,
              progress: 0,
              suspectsRemaining: 1,
              suspectsTotal: 1,
              targetVehicleLabel: chosen.a.kind === 'rival-taxi' ? 'Toyota Quantum Minibus' : 'Suspect Vehicle',
            };
            audioEngine.playDispatchAlert();
            const msg = `Pursuit! Fleeing ${chosen.a.kind === 'rival-taxi' ? 'minibus taxi' : 'suspect'} near ${phys.jobTargetName}. Firearm ready!`;
            propsRef.current.onVoiceToast(kind === 'saps' ? 'SAPS 10111' : 'Metro Dispatch', msg, 'police');
            audioEngine.speakSlang(msg, 'police');
          }
        } else if (cycle === 2) {
          // Road accident scene!
          const roadZ = pickRandom(Z_ROADS);
          const roadX = X_ROADS[1] + 55 + Math.random() * 110;
          activeIncidentRig = buildAccidentIncidentScene(roadX, roadZ + getLeftHandLaneOffset('x', -1), Math.PI / 2);
          scene.add(activeIncidentRig.group);
          phys.jobTargetX = roadX;
          phys.jobTargetZ = roadZ + getLeftHandLaneOffset('x', -1);
          phys.jobTargetName = getDistrictName(phys.jobTargetX, phys.jobTargetZ);
          phys.activeIncident = {
            id: `inc_acc_${Date.now()}`,
            kind: 'accident',
            title: 'Multi-Vehicle Road Accident',
            locationName: phys.jobTargetName,
            description: 'Stop near the cones to secure the crash site and clear the lane.',
            x: phys.jobTargetX,
            z: phys.jobTargetZ,
            priority: 'HIGH',
            reward: 480,
            arrived: false,
            progress: 0,
            suspectsRemaining: 0,
            suspectsTotal: 0,
          };
          audioEngine.playDispatchAlert();
          const msg = `Accident reported near ${phys.jobTargetName}! Secure the scene and direct traffic.`;
          propsRef.current.onVoiceToast(kind === 'saps' ? 'SAPS 10111' : 'Metro Dispatch', msg, 'police');
          audioEngine.speakSlang(msg, 'police');
        } else {
          // Street protest barricade needing crowd dispersal & Tactical Response support!
          const roadZ = pickRandom(Z_ROADS);
          const roadX = pickRandom(X_ROADS) + 75;
          const px = THREE.MathUtils.clamp(roadX, -500, 500);
          const pz = roadZ + getLeftHandLaneOffset('x', 1);
          activeIncidentRig = buildProtestIncidentScene(px, pz, Math.PI / 2);
          scene.add(activeIncidentRig.group);
          phys.jobTargetX = px;
          phys.jobTargetZ = pz;
          phys.jobTargetName = getDistrictName(px, pz);
          phys.activeIncident = {
            id: `inc_prot_${Date.now()}`,
            kind: 'protest',
            title: 'Service Delivery Street Protest',
            locationName: phys.jobTargetName,
            description: 'Hold perimeter with SAPS Tactical Response backup to disperse crowd & clear barricade.',
            x: px,
            z: pz,
            priority: 'HIGH',
            reward: 540,
            arrived: false,
            progress: 0,
            suspectsRemaining: 0,
            suspectsTotal: 0,
          };
          dispatchTacticalBackupForIncident(px, pz, 'protest');
          audioEngine.playDispatchAlert();
          const msg = `Public Order alert near ${phys.jobTargetName}! Tactical Response backup rolling to protest!`;
          propsRef.current.onVoiceToast(kind === 'saps' ? 'SAPS 10111' : 'Metro Dispatch', msg, 'police');
          audioEngine.speakSlang(msg, 'police');
        }
      } else if (kind === 'ambulance') {
        phys.role = 'ems';
        phys.weaponDrawn = false;
        phys.sirenActive = true;
        phys.policeChase = false;
        clearAiPoliceChase();
        const roadZ = pickRandom(Z_ROADS);
        const roadX = pickRandom(X_ROADS) + 60;
        const ax = THREE.MathUtils.clamp(roadX, -520, 520);
        const az = roadZ + getLeftHandLaneOffset('x', 1);
        activeIncidentRig = buildAccidentIncidentScene(ax, az, Math.PI / 2);
        scene.add(activeIncidentRig.group);
        phys.jobTargetX = ax;
        phys.jobTargetZ = az;
        phys.jobTargetName = getDistrictName(ax, az);
        phys.activeIncident = {
          id: `inc_ems_${Date.now()}`,
          kind: 'accident',
          title: 'Road Crash Medical Rescue',
          locationName: phys.jobTargetName,
          description: 'Respond Code Red, stabilize the injured commuter, and rush to CBD Hospital.',
          x: ax,
          z: az,
          priority: 'CRITICAL',
          reward: 600,
          arrived: false,
          progress: 0,
          suspectsRemaining: 0,
          suspectsTotal: 0,
        };
        audioEngine.playDispatchAlert();
        const msg = `Priority 1 crash rescue at ${phys.jobTargetName}! Lights and sirens, respond!`;
        propsRef.current.onVoiceToast('EMS 10177 Control', msg, 'radio');
        audioEngine.speakSlang(msg, 'radio');
      } else if (kind === 'security') {
        phys.role = 'security';
        phys.weaponDrawn = true;
        phys.sirenActive = true;
        phys.policeChase = false;
        clearAiPoliceChase();
        const trtCycle = phys.jobSequenceIdx % 3;
        phys.jobSequenceIdx += 1;

        if (trtCycle === 0) {
          phys.securityMode = 'robbery_backup';
          const useFuelStore = Math.random() < 0.45;
          if (useFuelStore) {
            const st = pickRandom(PETROL_STATIONS);
            const sx = st.x;
            const sz = st.z - 16.5;
            activeIncidentRig = buildRobberyIncidentScene(sx, sz, 2, 0, true);
            scene.add(activeIncidentRig.group);
            phys.jobTargetX = sx;
            phys.jobTargetZ = sz;
            phys.jobTargetName = st.storeName;
          } else {
            const shop = pickRandom(SHOPS);
            const fx = Math.sin(shop.rotationY);
            const fz = Math.cos(shop.rotationY);
            const sx = shop.x + fx * 8.0;
            const sz = shop.z + fz * 8.0;
            activeIncidentRig = buildRobberyIncidentScene(sx, sz, 2, shop.rotationY, true);
            scene.add(activeIncidentRig.group);
            phys.jobTargetX = sx;
            phys.jobTargetZ = sz;
            phys.jobTargetName = shop.name;
          }
          phys.activeIncident = {
            id: `inc_trt_rob_${Date.now()}`,
            kind: 'robbery',
            title: 'Backup SAPS: Armed Robbery',
            locationName: phys.jobTargetName,
            description: 'SAPS unit on scene under fire! Back up SAPS and neutralize armed suspects.',
            x: phys.jobTargetX,
            z: phys.jobTargetZ,
            priority: 'CRITICAL',
            reward: 650,
            arrived: false,
            progress: 0,
            suspectsRemaining: 2,
            suspectsTotal: 2,
          };
          dispatchTacticalBackupForIncident(phys.jobTargetX, phys.jobTargetZ, 'robbery');
          audioEngine.playDispatchAlert();
          const msg = `TRT Backup! SAPS under fire at ${phys.jobTargetName} armed robbery! Respond Code 3!`;
          propsRef.current.onVoiceToast('SAPS TRT Control', msg, 'police');
          audioEngine.speakSlang(msg, 'police');
        } else if (trtCycle === 1) {
          phys.securityMode = 'protest_backup';
          const roadZ = pickRandom(Z_ROADS);
          const roadX = pickRandom(X_ROADS) + 75;
          const px = THREE.MathUtils.clamp(roadX, -500, 500);
          const pz = roadZ + getLeftHandLaneOffset('x', 1);
          activeIncidentRig = buildProtestIncidentScene(px, pz, Math.PI / 2);
          scene.add(activeIncidentRig.group);
          phys.jobTargetX = px;
          phys.jobTargetZ = pz;
          phys.jobTargetName = getDistrictName(px, pz);
          phys.activeIncident = {
            id: `inc_trt_prot_${Date.now()}`,
            kind: 'protest',
            title: 'Backup SAPS: Road Protest',
            locationName: phys.jobTargetName,
            description: 'Back up SAPS at burning barricade and safely disperse the protest crowd.',
            x: px,
            z: pz,
            priority: 'HIGH',
            reward: 540,
            arrived: false,
            progress: 0,
            suspectsRemaining: 0,
            suspectsTotal: 0,
          };
          dispatchTacticalBackupForIncident(px, pz, 'protest');
          audioEngine.playDispatchAlert();
          const msg = `Public Order Backup! SAPS holding protest line near ${phys.jobTargetName}!`;
          propsRef.current.onVoiceToast('SAPS TRT Control', msg, 'police');
          audioEngine.speakSlang(msg, 'police');
        } else {
          phys.securityMode = 'delivery_escort';
          let vanIdx = trafficAgents.findIndex((a) => a.rosterId === 'ford-transit-l2h2');
          if (vanIdx < 0) {
            vanIdx = trafficAgents.findIndex((a) => a.kind === 'bakkie');
          }
          if (vanIdx >= 0) {
            const van = trafficAgents[vanIdx];
            // Position delivery van cleanly ahead on an arterial so escort starts smoothly
            const bestZRoad = Z_ROADS.reduce((b, r) => (Math.abs(r - phys.z) < Math.abs(b - phys.z) ? r : b), Z_ROADS[0]);
            van.axis = 'x';
            van.dir = 1;
            van.laneCoord = bestZRoad + getLeftHandLaneOffset('x', 1);
            van.posAlong = THREE.MathUtils.clamp(phys.x + 36, -500, 420);
            van.curSpeed = 12;
            van.group.position.set(van.posAlong, 0, van.laneCoord);
            van.group.rotation.y = getLeftHandLaneHeading('x', 1);
            phys.escortAgentIdx = vanIdx;
            phys.jobTargetX = van.posAlong;
            phys.jobTargetZ = van.laneCoord;
            phys.jobTargetName = getDistrictName(van.posAlong, van.laneCoord);
            pursuitBeacon.visible = true;
            phys.activeIncident = {
              id: `inc_trt_esc_${Date.now()}`,
              kind: 'escort',
              title: 'Escort Delivery Vehicle',
              locationName: 'Mzansi Express Van',
              description: 'Stay within 36m behind the Mzansi Express delivery van to protect high-value cargo.',
              x: van.posAlong,
              z: van.laneCoord,
              priority: 'CODE 3',
              reward: 480,
              arrived: false,
              progress: 0,
              suspectsRemaining: 0,
              suspectsTotal: 0,
              targetVehicleLabel: 'Mzansi Express Delivery Van',
            };
            audioEngine.playDispatchAlert();
            const msg = `Escort Duty! Protect the Mzansi Express delivery van near ${phys.jobTargetName}!`;
            propsRef.current.onVoiceToast('SAPS TRT Control', msg, 'police');
            audioEngine.speakSlang(msg, 'police');
          }
        }
      } else if (kind === 'bakkie') {
        phys.role = 'taxi';
        phys.weaponDrawn = false;
        phys.sirenActive = false;
        const isVan = phys.vehicleRosterId === 'ford-transit-l2h2';
        const farLots = PARKING_LOTS.filter((l) => Math.hypot(l.x - phys.x, l.z - phys.z) > 120);
        const lot = pickRandom(farLots.length ? farLots : PARKING_LOTS);
        phys.jobTargetX = lot.x + 8;
        phys.jobTargetZ = lot.z;
        phys.jobTargetName = lot.name;
        propsRef.current.onVoiceToast(
          isVan ? 'Courier Dispatch' : 'Freight Dispatch',
          isVan
            ? `Pick up express parcel crates from ${lot.name} for delivery (+R320)!`
            : `Collect cargo pallet from ${lot.name} for delivery (+R320)!`,
          'radio'
        );
      } else if (kind === 'sedan') {
        phys.role = 'taxi';
        phys.weaponDrawn = false;
        phys.sirenActive = false;
        const rank = pickRandom(CAPE_TOWN_RANKS);
        phys.activeDestination = rank;
        phys.jobTargetX = rank.plazaX;
        phys.jobTargetZ = rank.plazaZ;
        phys.jobTargetName = rank.name;
        propsRef.current.onVoiceToast(
          'E-Hailing App',
          'Online for VIP Trips! Pick up any single waving rider near the road.',
          'passenger'
        );
      }
    };

    sceneRefs.current.resetToTaxi = () => {
      phys.onFoot = false;
      driverWalkRig.group.visible = false;
      phys.vehicleKind = 'taxi';
      const curSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
      phys.vehicleLabel = curSpec.name;
      phys.vehicleColor = sceneRefs.current.upgrades.customColor;
      phys.sirenActive = false;
      phys.suspectAgentIdx = -1;
      phys.passengers = 0;
    };

    const camOrbit = {
      yaw: 0,
      pitch: 0.12,
      dragging: false,
      pointerId: null as number | null,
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

    // Multi-Touch Safe 360° Camera Orbit Drag on WebGL Canvas (double-click resets behind taxi)
    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (camOrbit.pointerId !== null) return;
      camOrbit.pointerId = e.pointerId;
      camOrbit.dragging = true;
      camOrbit.lastX = e.clientX;
      camOrbit.lastY = e.clientY;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (!camOrbit.dragging || e.pointerId !== camOrbit.pointerId) return;
      const dx = e.clientX - camOrbit.lastX;
      const dy = e.clientY - camOrbit.lastY;
      camOrbit.lastX = e.clientX;
      camOrbit.lastY = e.clientY;
      const isCssRotated = window.innerHeight > window.innerWidth;
      const visDx = isCssRotated ? dy : dx;
      const visDy = isCssRotated ? -dx : dy;
      if (phys.onFoot) {
        phys.heading -= visDx * 0.0085;
        camOrbit.yaw = 0;
      } else {
        camOrbit.yaw -= visDx * 0.008;
      }
      camOrbit.pitch = THREE.MathUtils.clamp(camOrbit.pitch + visDy * 0.005, -0.05, 0.72);
    };
    const onCanvasPointerUp = (e: PointerEvent) => {
      if (e.pointerId === camOrbit.pointerId) {
        camOrbit.dragging = false;
        camOrbit.pointerId = null;
        try {
          if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release failures
        }
      }
    };
    const onCanvasDblClick = () => {
      camOrbit.yaw = 0;
      camOrbit.pitch = 0.12;
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('pointercancel', onCanvasPointerUp);
    renderer.domElement.addEventListener('dblclick', onCanvasDblClick);

    // Keyboard input listener
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
      audioEngine.init();
      if (e.code === 'KeyE') actionsRef.current?.shiftUp();
      if (e.code === 'KeyQ') actionsRef.current?.shiftDown();
      if (e.code === 'KeyH' && !e.repeat) actionsRef.current?.honk();
      if (e.code === 'KeyF') actionsRef.current?.toggleDoorPickup();
      if (e.code === 'KeyG') actionsRef.current?.toggleEnterExitVehicle();
      if (e.code === 'BracketLeft') actionsRef.current?.toggleIndicator('left');
      if (e.code === 'BracketRight') actionsRef.current?.toggleIndicator('right');
      if (e.code === 'KeyX') actionsRef.current?.toggleIndicator('hazard');
      if (e.code === 'KeyC') actionsRef.current?.toggleWeapon();
      if (e.code === 'KeyV' || e.code === 'KeyJ') actionsRef.current?.fireWeapon();
      if (e.code === 'KeyR') actionsRef.current?.reloadWeapon();
      if (e.code === 'KeyB') actionsRef.current?.switchWeapon();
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
        phys.doorTimer = phys.doorOpen ? 4.2 : 0;
        audioEngine.playDoorSlide(phys.doorOpen);
      },
      setIndicator: (mode: IndicatorMode) => {
        if (phys.onFoot && mode !== 'off') return;
        if (phys.indicatorMode === mode) return;
        phys.indicatorMode = mode;
        phys.indicatorTimer = 0;
        phys.indicatorAutoCancelArmed = false;
        if (mode === 'off') {
          phys.indicatorBlinkOn = false;
          audioEngine.playIndicatorTick(false);
        } else {
          phys.indicatorBlinkOn = true;
          audioEngine.playIndicatorTick(true);
        }
      },
      toggleIndicator: (target: 'left' | 'right' | 'hazard') => {
        if (phys.onFoot) return;
        const next: IndicatorMode = phys.indicatorMode === target ? 'off' : target;
        actionsRef.current?.setIndicator(next);
      },
      walkToNearestVehicle: () => {
        if (!phys.onFoot) {
          propsRef.current.onVoiceToast('Driver', 'Exit your vehicle first to walk to another one.', 'radio');
          return;
        }
        if (phys.autoWalkingToVehicle) {
          phys.autoWalkingToVehicle = false;
          propsRef.current.onVoiceToast('On Foot', 'Stopped walking to vehicle.', 'radio');
          return;
        }
        let bestX = 0;
        let bestZ = 0;
        let bestLabel = '';
        let bestDist = Infinity;

        for (const pv of parkedVehicles) {
          const d = Math.hypot(pv.x - phys.x, pv.z - phys.z);
          if (d < bestDist) {
            bestDist = d;
            bestX = pv.x;
            bestZ = pv.z;
            bestLabel = pv.label;
          }
        }
        for (const sp of worldRefs.parkedSpots) {
          const d = Math.hypot(sp.x - phys.x, sp.z - phys.z);
          if (d < bestDist) {
            bestDist = d;
            bestX = sp.x;
            bestZ = sp.z;
            const curSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
            bestLabel = getVehicleProfile(sp.kind, curSpec).label;
          }
        }
        for (const ag of trafficAgents) {
          const ax = ag.group.position.x;
          const az = ag.group.position.z;
          const d = Math.hypot(ax - phys.x, az - phys.z);
          if (d < bestDist) {
            bestDist = d;
            bestX = ax;
            bestZ = az;
            const curSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
            const mappedKind: DrivableVehicleKind = ag.kind === 'rival-taxi' ? 'taxi' : ag.kind;
            bestLabel = getVehicleProfile(mappedKind, curSpec).label;
          }
        }

        if (!Number.isFinite(bestDist)) {
          propsRef.current.onVoiceToast('On Foot', 'No nearby vehicles found.', 'radio');
          return;
        }
        if (bestDist <= 5.4) {
          actionsRef.current?.toggleEnterExitVehicle();
          return;
        }
        phys.autoWalkingToVehicle = true;
        phys.autoWalkTargetX = bestX;
        phys.autoWalkTargetZ = bestZ;
        phys.autoWalkTargetLabel = bestLabel;
        propsRef.current.onVoiceToast('On Foot', `Walking to ${bestLabel} (${Math.round(bestDist)}m)...`, 'radio');
      },
      toggleEnterExitVehicle: () => {
        phys.autoWalkingToVehicle = false;
        const curSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
        if (!phys.onFoot) {
          if (Math.hypot(phys.vx, phys.vz) > 8.5) {
            propsRef.current.onVoiceToast('Driver', 'Slow down under 30 km/h before stepping out!', 'gaardjie');
            return;
          }
          const currentRig = sceneRefs.current.playerRig;
          if (currentRig) {
            currentRig.headlightSpot.intensity = 0;
            currentRig.headlights.forEach((hl) => setLightFlareIntensity(hl, false, 0.9, 0.1));
            currentRig.brakeLights.forEach((bl) => setLightFlareIntensity(bl, false, 0.88, 0.1));
            currentRig.indicatorLeft?.forEach((il) => setLightFlareIntensity(il, false, 0.95, 0.0));
            currentRig.indicatorRight?.forEach((ir) => setLightFlareIntensity(ir, false, 0.95, 0.0));
            currentRig.headlightBeams.forEach((b) => {
              b.visible = false;
            });
            parkedVehicles.push({
              id: `parked_${Date.now()}`,
              rosterId: phys.vehicleRosterId,
              kind: phys.vehicleKind,
              label: phys.vehicleLabel,
              colorHex: phys.vehicleColor,
              x: phys.x,
              z: phys.z,
              heading: phys.heading,
              rig: currentRig,
              glbPath: currentRig.glbPath,
              targetLength: currentRig.targetLength,
            });
          }
          // Step out onto driver side
          phys.x += Math.cos(phys.heading) * 2.15;
          phys.z -= Math.sin(phys.heading) * 2.15;
          phys.vx = 0;
          phys.vz = 0;
          phys.speed = 0;
          phys.yawRate = 0;
          phys.onFoot = true;
          phys.sirenActive = false;
          phys.indicatorMode = 'off';
          phys.indicatorBlinkOn = false;
          phys.indicatorTimer = 0;
          phys.indicatorAutoCancelArmed = false;
          sceneRefs.current.playerRig = null;
          syncDriverWalkUniform(phys.vehicleKind, phys.role);
          driverWalkRig.group.position.set(phys.x, 0, phys.z);
          driverWalkRig.group.rotation.y = phys.heading;
          driverWalkRig.group.visible = true;
          audioEngine.playDoorSlide();
          propsRef.current.onVoiceToast('On Foot', 'Walk to any parked or passing vehicle and press Enter (G)!', 'radio');
          return;
        }

        // On foot -> Enter closest parked fleet, world rank/lot parked spot, or AI traffic vehicle
        let bestParkedIdx = -1;
        let bestParkedDist = 6.5;
        for (let i = 0; i < parkedVehicles.length; i++) {
          const d = Math.hypot(parkedVehicles[i].x - phys.x, parkedVehicles[i].z - phys.z);
          if (d < bestParkedDist) {
            bestParkedDist = d;
            bestParkedIdx = i;
          }
        }

        let bestSpotIdx = -1;
        let bestSpotDist = 6.5;
        for (let i = 0; i < worldRefs.parkedSpots.length; i++) {
          const sp = worldRefs.parkedSpots[i];
          const d = Math.hypot(sp.x - phys.x, sp.z - phys.z);
          if (d < bestSpotDist) {
            bestSpotDist = d;
            bestSpotIdx = i;
          }
        }

        let bestAgentIdx = -1;
        let bestAgentDist = 7.2;
        for (let i = 0; i < trafficAgents.length; i++) {
          const d = Math.hypot(trafficAgents[i].group.position.x - phys.x, trafficAgents[i].group.position.z - phys.z);
          if (d < bestAgentDist) {
            bestAgentDist = d;
            bestAgentIdx = i;
          }
        }

        if (bestParkedIdx >= 0 && bestParkedDist <= bestSpotDist && bestParkedDist <= bestAgentDist) {
          const [picked] = parkedVehicles.splice(bestParkedIdx, 1);
          sceneRefs.current.playerRig = picked.rig;
          sceneRefs.current.vehicleKind = picked.kind;
          phys.x = picked.x;
          phys.z = picked.z;
          phys.heading = picked.heading;
          phys.vx = 0;
          phys.vz = 0;
          phys.speed = 0;
          phys.health = 100;
          phys.collisionStrikes = 0;
          phys.fuel = Math.max(phys.fuel, 85);
          phys.vehicleKind = picked.kind;
          phys.vehicleRosterId = picked.rosterId;
          phys.vehicleLabel = picked.label;
          phys.vehicleColor = picked.colorHex;
          phys.onFoot = false;
          driverWalkRig.group.visible = false;
          audioEngine.playDoorSlide();
          audioEngine.playStarterCrank();
          assignJobForVehicle(picked.kind);
          return;
        }

        if (bestSpotIdx >= 0 && bestSpotDist <= bestAgentDist) {
          const [spot] = worldRefs.parkedSpots.splice(bestSpotIdx, 1);
          spot.mesh.parent?.remove(spot.mesh);
          const col = worldRefs.colliders[spot.colliderIndex];
          if (col) {
            col.x = 99999;
            col.z = 99999;
            col.halfW = 0;
            col.halfD = 0;
          }
          const spotRoster = spot.rosterId
            ? allRosterEntries.find((e) => e.id === spot.rosterId)
            : undefined;
          const prof = getVehicleProfile(spot.kind, curSpec);
          const resolvedLabel = spotRoster?.label || prof.label;
          const nextRig = createDrivableVehicleRig(
            spot.kind,
            curSpec,
            { ...sceneRefs.current.upgrades, customColor: spot.colorHex },
            spot.colorHex,
            resolvedLabel,
            spot.glbPath,
            spot.targetLength,
            spot.rosterId
          );
          nextRig.group.position.set(spot.x, 0, spot.z);
          nextRig.group.rotation.y = spot.heading;
          scene.add(nextRig.group);
          sceneRefs.current.playerRig = nextRig;
          sceneRefs.current.vehicleKind = spot.kind;

          phys.x = spot.x;
          phys.z = spot.z;
          phys.heading = spot.heading;
          phys.vx = 0;
          phys.vz = 0;
          phys.speed = 0;
          phys.health = 100;
          phys.collisionStrikes = 0;
          phys.fuel = Math.max(phys.fuel, 90);
          phys.vehicleKind = spot.kind;
          phys.vehicleRosterId = spot.rosterId;
          phys.vehicleLabel = resolvedLabel;
          phys.vehicleColor = spot.colorHex;
          phys.onFoot = false;
          driverWalkRig.group.visible = false;
          audioEngine.playDoorSlide();
          audioEngine.playStarterCrank();
          assignJobForVehicle(spot.kind);
          return;
        }

        if (bestAgentIdx >= 0) {
          const agent = trafficAgents[bestAgentIdx];
          const mappedKind: DrivableVehicleKind = agent.kind === 'rival-taxi' ? 'taxi' : agent.kind;
          const agentRoster = agent.rosterId
            ? allRosterEntries.find((e) => e.id === agent.rosterId)
            : undefined;
          const prof = getVehicleProfile(mappedKind, curSpec);
          const resolvedLabel = agentRoster?.label || prof.label;
          const nextRig = createDrivableVehicleRig(
            mappedKind,
            curSpec,
            { ...sceneRefs.current.upgrades, customColor: agent.colorHex },
            agent.colorHex,
            resolvedLabel,
            agent.glbPath,
            agent.targetLength,
            agent.rosterId
          );
          const ax = agent.group.position.x;
          const az = agent.group.position.z;
          const aRot = agent.group.rotation.y;
          nextRig.group.position.set(ax, 0, az);
          nextRig.group.rotation.y = aRot;
          scene.add(nextRig.group);
          sceneRefs.current.playerRig = nextRig;
          sceneRefs.current.vehicleKind = mappedKind;

          // Respawn AI traffic unit further down its lane
          agent.posAlong = agent.posAlong > 0 ? agent.posAlong - 420 : agent.posAlong + 420;
          if (agent.axis === 'x') agent.group.position.x = agent.posAlong;
          else agent.group.position.z = agent.posAlong;

          phys.x = ax;
          phys.z = az;
          phys.heading = aRot;
          phys.vx = 0;
          phys.vz = 0;
          phys.speed = 0;
          phys.health = 100;
          phys.collisionStrikes = 0;
          phys.fuel = Math.max(phys.fuel, 80);
          phys.vehicleKind = mappedKind;
          phys.vehicleRosterId = agent.rosterId;
          phys.vehicleLabel = resolvedLabel;
          phys.vehicleColor = agent.colorHex;
          phys.onFoot = false;
          driverWalkRig.group.visible = false;
          audioEngine.playDoorSlide();
          audioEngine.playStarterCrank();
          if (mappedKind !== 'saps' && mappedKind !== 'metro' && mappedKind !== 'security') {
            phys.roadRage = Math.min(100, phys.roadRage + 25);
          }
          assignJobForVehicle(mappedKind);
          return;
        }

        propsRef.current.onVoiceToast('On Foot', 'Walk closer (within 5m) to a vehicle to get in!', 'radio');
      },
      honk: () => {
        if (
          phys.vehicleKind === 'saps' ||
          phys.vehicleKind === 'metro' ||
          phys.vehicleKind === 'ambulance' ||
          phys.vehicleKind === 'security'
        ) {
          phys.sirenActive = !phys.sirenActive;
          propsRef.current.onVoiceToast(
            phys.vehicleKind === 'ambulance'
              ? 'EMS 10177'
              : phys.vehicleKind === 'security'
                ? 'SAPS Tactical'
                : 'Dispatch',
            phys.sirenActive ? 'Emergency Siren & Blue Lights ON!' : 'Emergency Siren OFF',
            'police'
          );
        }
        phys.honkingTimer = 0.25;
        audioEngine.playHorn(
          resolveHornProfile(phys.vehicleKind, phys.vehicleRosterId, phys.vehicleLabel)
        );
      },
      refuel: () => {
        const needed = 100 - phys.fuel;
        if (needed < 2) return;
        const cost = Math.max(25, Math.round(needed * 3.5));
        if (propsRef.current.onSpendMoney(cost)) {
          phys.fuel = 100;
          audioEngine.playFareCollect();
          const line = `Sharp boss! Full tank for R${cost}. Safe travels!`;
          propsRef.current.onVoiceToast('Petrol Attendant', line, 'passenger');
          audioEngine.speakSlang(line, 'driver');
        } else {
          const line = `Eish my bru, need R${cost} for a full tank!`;
          propsRef.current.onVoiceToast('Petrol Attendant', line, 'passenger');
          audioEngine.speakSlang(line, 'driver');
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
          if ((matched.bayCount ?? 5) > 10) {
            phys.x = matched.plazaX;
            phys.z = matched.plazaZ - sz * 15.5;
            phys.heading = Math.PI / 2;
          } else {
            phys.x = matched.plazaX;
            phys.z = matched.plazaZ - sz * 5.5;
            phys.heading = sz > 0 ? 0 : Math.PI;
          }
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
        phys.wantedLevel = Math.max(phys.wantedLevel, 2);
        // Enlist nearest 2 patrolling SAPS/Metro units to actively pursue player
        const units = trafficAgents
          .filter((a) => a.kind === 'saps' || a.kind === 'metro')
          .sort(
            (a, b) =>
              Math.hypot(a.group.position.x - phys.x, a.group.position.z - phys.z) -
              Math.hypot(b.group.position.x - phys.x, b.group.position.z - phys.z)
          );
        units.slice(0, 2).forEach((u) => {
          u.chasingPlayer = true;
          u.chaseX = u.group.position.x;
          u.chaseZ = u.group.position.z;
          u.chaseHeading = u.group.rotation.y;
        });
        audioEngine.playDispatchAlert();
        propsRef.current.onVoiceToast(
          'Metro Dispatch',
          'All units! Suspect fleeing — patrol cars in active pursuit!',
          'police'
        );
      },
      clearPoliceChase: () => {
        phys.policeChase = false;
        phys.wantedLevel = 0;
        phys.bustProgress = 0;
        clearAiPoliceChase();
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
      uploadGlb: (file, scale, role, onDone, onError) => {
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
          const box = computeVisibleVehicleBounds(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = THREE.MathUtils.clamp((3.8 / maxDim) * scale, 0.0005, 500);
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
              (gltf) => {
                const matchedRoster = resolveRosterEntryForUpload(file.name, role);
                if (matchedRoster) {
                  registerCustomVehicleGlb(matchedRoster.path, gltf.scene);
                  refreshRosterVisuals(matchedRoster);
                  const liveAgent = spawnLiveRosterAgentNearPlayer(matchedRoster);
                  onDone(
                    {
                      id: `roster_${matchedRoster.id}_${Date.now()}`,
                      kind: 'glb',
                      name: matchedRoster.label,
                      x: liveAgent.group.position.x,
                      z: liveAgent.group.position.z,
                      rotationY: liveAgent.group.rotation.y,
                      scale: 1,
                    },
                    matchedRoster.label
                  );
                  return;
                }
                placeModel(gltf.scene);
              },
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
          const box = computeVisibleVehicleBounds(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = THREE.MathUtils.clamp((4.85 / maxDim) * scale, 0.0005, 500);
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

        const safeUrl = resolveGlbAssetUrl(url);
        if (/\.obj$/i.test(safeUrl)) {
          objLoader.load(
            safeUrl,
            (obj) => {
              const mat = makeHiaceLiveryMaterial('#f8fafc', '#f59e0b');
              obj.traverse((c) => {
                if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = mat;
              });
              placeLoaded(obj);
            },
            undefined,
            () => onError(`Could not load ${label} (.obj at ${safeUrl}).`)
          );
          return;
        }

        gltfLoader.load(
          safeUrl,
          (gltf) => placeLoaded(gltf.scene),
          undefined,
          () => onError(`Could not load ${label} (${safeUrl}). Place it in public/ or import it live above.`)
        );
      },
      spawnRosterVehicle: (rosterId, onDone) => {
        const roster = allRosterEntries.find((e) => e.id === rosterId);
        if (!roster) return;
        spawnLiveRosterAgentNearPlayer(roster);
        const isPolice = roster.trafficKind === 'saps' || roster.trafficKind === 'metro';
        onDone?.(roster.label, isPolice);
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
      startRole: (role: GameRole) => {
        const curSpec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
        clearActiveIncidentScene();
        clearAiPoliceChase();
        phys.gameOver = null;
        propsRef.current.onGameOver?.(null);
        phys.policeChase = false;
        phys.wantedLevel = 0;
        phys.bustProgress = 0;
        phys.collisionStrikes = 0;
        phys.health = 100;
        phys.fuel = 100;
        phys.vx = 0;
        phys.vz = 0;
        phys.y = 0;
        phys.vy = 0;
        phys.yawRate = 0;
        phys.speed = 0;
        phys.onFoot = false;
        phys.autoWalkingToVehicle = false;
        phys.weaponDrawn = false;
        phys.ammo = phys.weaponKind === 'rifle' ? 30 : 15;
        phys.maxAmmo = phys.weaponKind === 'rifle' ? 30 : 15;
        phys.reloading = false;
        phys.reloadTimer = 0;
        driverWalkRig.group.visible = false;
        phys.role = role;

        // Place vehicle squarely inside the South African LEFT-hand road lane!
        let spawnX = X_ROADS[0] + getLeftHandLaneOffset('z', 1); // -560 + 4.5 = -555.5 facing +Z
        let spawnZ = -440;
        let spawnHeading = getLeftHandLaneHeading('z', 1);
        let targetKind: DrivableVehicleKind = 'taxi';
        let targetRosterId = 'toyota-hiace-glx-2020';
        let targetColor = sceneRefs.current.upgrades.customColor;

        if (role === 'saps') {
          targetKind = 'saps';
          targetRosterId = 'saps-gti-mk7';
          targetColor = '#f8fafc';
          spawnX = -450;
          spawnZ = Z_ROADS[0] + getLeftHandLaneOffset('x', 1); // -520 - 4.5 = -524.5 facing +X
          spawnHeading = getLeftHandLaneHeading('x', 1);
        } else if (role === 'metro') {
          targetKind = 'metro';
          targetRosterId = 'metro-navara-2021';
          targetColor = '#f8fafc';
          spawnX = -220;
          spawnZ = Z_ROADS[0] + getLeftHandLaneOffset('x', 1);
          spawnHeading = getLeftHandLaneHeading('x', 1);
        } else if (role === 'security') {
          targetKind = 'security';
          targetRosterId =
            phys.jobSequenceIdx % 2 === 0 ? 'trt-chevrolet-trailblazer' : 'trt-suburban-cruiser';
          targetColor = '#0b0f17';
          spawnX = -320;
          spawnZ = Z_ROADS[0] + getLeftHandLaneOffset('x', 1);
          spawnHeading = getLeftHandLaneHeading('x', 1);
        } else if (role === 'ems') {
          targetKind = 'ambulance';
          targetRosterId = 'wc-ems-ambulance';
          targetColor = '#f8fafc';
          spawnX = -380;
          spawnZ = Z_ROADS[1] + getLeftHandLaneOffset('x', 1);
          spawnHeading = getLeftHandLaneHeading('x', 1);
        }

        const prevRig = sceneRefs.current.playerRig;
        if (prevRig) scene.remove(prevRig.group);

        const roster = allRosterEntries.find((r) => r.id === targetRosterId);
        const prof = getVehicleProfile(targetKind, curSpec);
        const nextRig =
          role === 'taxi'
            ? createSesfikileTaxi(curSpec, sceneRefs.current.upgrades, curSpec.name.slice(0, 22))
            : createDrivableVehicleRig(
                targetKind,
                curSpec,
                { ...sceneRefs.current.upgrades, customColor: targetColor },
                targetColor,
                roster?.label || prof.label,
                roster?.path,
                roster?.targetLength,
                roster?.id || targetRosterId
              );
        nextRig.group.position.set(spawnX, 0, spawnZ);
        nextRig.group.rotation.y = spawnHeading;
        scene.add(nextRig.group);
        sceneRefs.current.playerRig = nextRig;
        sceneRefs.current.vehicleKind = targetKind;

        phys.x = spawnX;
        phys.z = spawnZ;
        phys.heading = spawnHeading;
        phys.vehicleKind = targetKind;
        phys.vehicleRosterId = roster?.id || targetRosterId;
        phys.vehicleLabel = role === 'taxi' ? curSpec.name : roster?.label || prof.label;
        phys.vehicleColor = targetColor;
        audioEngine.playStarterCrank();
        assignJobForVehicle(targetKind);
      },
      restartCurrentRoleOrJob: () => {
        if (phys.role === 'taxi') {
          actionsRef.current?.startRole('taxi');
          return;
        }
        // Responder restart current job with fresh health/ammo/vehicle
        phys.gameOver = null;
        propsRef.current.onGameOver?.(null);
        phys.health = 100;
        phys.collisionStrikes = 0;
        phys.fuel = 100;
        phys.vx = 0;
        phys.vz = 0;
        phys.speed = 0;
        phys.bustProgress = 0;
        phys.ammo = phys.maxAmmo;
        phys.reloading = false;
        assignJobForVehicle(phys.vehicleKind);
      },
      nextResponderJob: () => {
        phys.gameOver = null;
        propsRef.current.onGameOver?.(null);
        phys.health = Math.max(phys.health, 80);
        phys.ammo = phys.maxAmmo;
        phys.reloading = false;
        assignJobForVehicle(phys.vehicleKind);
      },
      respondToIncidentScene: () => {
        if (!phys.activeIncident) return;
        const inc = phys.activeIncident;
        const targetX = THREE.MathUtils.clamp(inc.x, -560, 560);
        const targetZ = THREE.MathUtils.clamp(inc.z + 14, -520, 540);
        phys.x = targetX;
        phys.z = targetZ;
        phys.heading = Math.atan2(inc.x - targetX, inc.z - targetZ);
        phys.vx = 0;
        phys.vz = 0;
        phys.speed = 0;
        phys.y = 0;
        propsRef.current.onVoiceToast(
          'Dispatch',
          `Arriving at ${inc.title} — ${inc.locationName}!`,
          'police'
        );
      },
      toggleWeapon: () => {
        const canUse =
          phys.role === 'taxi' ||
          phys.role === 'saps' ||
          phys.role === 'metro' ||
          phys.role === 'security' ||
          phys.vehicleKind === 'taxi' ||
          phys.vehicleKind === 'saps' ||
          phys.vehicleKind === 'metro' ||
          phys.vehicleKind === 'security';
        if (!canUse) {
          propsRef.current.onVoiceToast('Notice', 'Firearms are carried by Taxi Drivers and SAPS / Metro / TRT units.', 'radio');
          return;
        }
        phys.weaponDrawn = !phys.weaponDrawn;
        audioEngine.playIndicatorTick(phys.weaponDrawn);
        propsRef.current.onVoiceToast(
          phys.weaponKind === 'rifle' ? 'R5 Rifle' : '9mm Sidearm',
          phys.weaponDrawn ? 'Weapon drawn & ready!' : 'Weapon holstered.',
          phys.role === 'taxi' ? 'gaardjie' : 'police'
        );
      },
      switchWeapon: () => {
        const canUse =
          phys.role === 'taxi' ||
          phys.role === 'saps' ||
          phys.role === 'metro' ||
          phys.role === 'security' ||
          phys.vehicleKind === 'taxi' ||
          phys.vehicleKind === 'saps' ||
          phys.vehicleKind === 'metro' ||
          phys.vehicleKind === 'security';
        if (!canUse) return;
        phys.weaponKind = phys.weaponKind === 'pistol' ? 'rifle' : 'pistol';
        phys.maxAmmo = phys.weaponKind === 'rifle' ? 30 : 15;
        phys.ammo = phys.maxAmmo;
        phys.reloading = false;
        phys.weaponDrawn = true;
        audioEngine.playReload();
        propsRef.current.onVoiceToast(
          'Armory',
          `Switched to ${phys.weaponKind === 'rifle' ? 'R5 Tactical Rifle (30 rnds)' : '9mm Pistol (15 rnds)'}`,
          phys.role === 'taxi' ? 'gaardjie' : 'police'
        );
      },
      reloadWeapon: () => {
        if (phys.reloading || phys.ammo >= phys.maxAmmo) return;
        phys.reloading = true;
        phys.reloadTimer = phys.weaponKind === 'rifle' ? 1.5 : 1.05;
        audioEngine.playReload();
      },
      fireWeapon: () => {
        const canUse =
          phys.role === 'taxi' ||
          phys.role === 'saps' ||
          phys.role === 'metro' ||
          phys.role === 'security' ||
          phys.vehicleKind === 'taxi' ||
          phys.vehicleKind === 'saps' ||
          phys.vehicleKind === 'metro' ||
          phys.vehicleKind === 'security';
        if (!canUse || phys.gameOver) return;
        if (!phys.weaponDrawn) phys.weaponDrawn = true;
        if (phys.reloading) return;
        if (phys.fireCooldown > 0) return;
        if (phys.ammo <= 0) {
          actionsRef.current?.reloadWeapon();
          return;
        }
        phys.ammo -= 1;
        phys.fireCooldown = phys.weaponKind === 'rifle' ? 0.14 : 0.24;
        audioEngine.playGunshot(phys.weaponKind);

        const damage = phys.weaponKind === 'rifle' ? 34 : 24;
        const originX = phys.x + Math.sin(phys.heading) * (phys.onFoot ? 0.6 : 1.4);
        const originY = phys.onFoot ? 1.38 : 1.55;
        const originZ = phys.z + Math.cos(phys.heading) * (phys.onFoot ? 0.6 : 1.4);
        triggerGunfirePanic(originX, originZ);

        let hitX = originX + Math.sin(phys.heading) * 42;
        let hitY = originY;
        let hitZ = originZ + Math.cos(phys.heading) * 42;
        let bestDist = 75;
        let hitKind: 'none' | 'suspect' | 'vehicle' | 'rival_taxi' = 'none';
        let hitSuspectIdx = -1;
        let hitRivalIdx = -1;

        // 1. Check armed robbery suspects (generous aim-assist for Android & PC!)
        const curIncident = activeIncidentRig;
        if (curIncident && curIncident.suspects.length > 0) {
          curIncident.suspects.forEach((s, i) => {
            if (s.neutralized) return;
            const d = Math.hypot(s.x - phys.x, s.z - phys.z);
            if (d < bestDist) {
              bestDist = d;
              hitX = s.x;
              hitY = 1.25;
              hitZ = s.z;
              hitKind = 'suspect';
              hitSuspectIdx = i;
            }
          });
        }

        // 2. Check fleeing suspect vehicle / minibus taxi (available even while chasing in patrol car!)
        if (hitSuspectIdx < 0 && phys.suspectAgentIdx >= 0) {
          const sus = trafficAgents[phys.suspectAgentIdx];
          if (sus) {
            const sx = sus.group.position.x;
            const sz = sus.group.position.z;
            const d = Math.hypot(sx - phys.x, sz - phys.z);
            if (d < 85) {
              hitX = sx;
              hitY = 0.85;
              hitZ = sz;
              hitKind = 'vehicle';
            }
          }
        }

        // 3. Check nearby hostile or aggressive rival minibus taxis (Taxi Violence skirmish)
        if (hitKind === 'none') {
          let bestRivalDist = 68;
          for (let aIdx = 0; aIdx < trafficAgents.length; aIdx++) {
            const ag = trafficAgents[aIdx];
            if (ag.kind !== 'rival-taxi' || (ag.rivalDisabledTimer ?? 0) > 0) continue;
            const d = Math.hypot(ag.group.position.x - phys.x, ag.group.position.z - phys.z);
            const scoreDist = ag.hostileRival ? d * 0.65 : d;
            if (d < 68 && scoreDist < bestRivalDist) {
              bestRivalDist = scoreDist;
              hitRivalIdx = aIdx;
              hitX = ag.group.position.x;
              hitY = 0.95;
              hitZ = ag.group.position.z;
              hitKind = 'rival_taxi';
            }
          }
        }

        // Trigger muzzle flash, tracer line, and impact spark
        muzzleFlashMesh.position.set(originX, originY, originZ);
        muzzleFlashMesh.visible = true;
        const posAttr = tracerGeo.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, originX, originY, originZ);
        posAttr.setXYZ(1, hitX, hitY, hitZ);
        posAttr.needsUpdate = true;
        tracerLine.visible = true;
        impactSparkMesh.position.set(hitX, hitY, hitZ);
        impactSparkMesh.visible = hitKind !== 'none';
        muzzleFlashTimer = 0.085;

        if (hitSuspectIdx >= 0 && activeIncidentRig) {
          const s = activeIncidentRig.suspects[hitSuspectIdx];
          s.hp -= damage;
          if (s.hp <= 0 && !s.neutralized) {
            s.neutralized = true;
            s.rig.group.rotation.x = -Math.PI / 2;
            s.rig.group.position.y = 0.16;
            const rem = activeIncidentRig.suspects.filter((x) => !x.neutralized).length;
            if (phys.activeIncident) {
              phys.activeIncident.suspectsRemaining = rem;
              phys.activeIncident.progress = Math.round(
                ((phys.activeIncident.suspectsTotal - rem) / Math.max(1, phys.activeIncident.suspectsTotal)) * 100
              );
            }
            propsRef.current.onVoiceToast(
              'Dispatch',
              rem > 0 ? `Suspect down! ${rem} armed suspect remaining!` : 'All robbery suspects neutralized!',
              'police'
            );
            if (rem === 0 && phys.activeIncident) {
              const reward = phys.activeIncident.reward;
              phys.jobsCompleted += 1;
              propsRef.current.onEarnMoney(reward, `${phys.activeIncident.title}`);
              triggerGameOverState(
                'job_complete',
                'Robbery Stopped',
                `All armed suspects at ${phys.activeIncident.locationName} neutralized & scene secured.`,
                reward
              );
            }
          }
        } else if (hitKind === 'vehicle' && phys.suspectAgentIdx >= 0) {
          const sus = trafficAgents[phys.suspectAgentIdx];
          if (sus) {
            sus.tiresDamaged = (sus.tiresDamaged || 0) + 1;
            sus.suspectHp = Math.max(0, (sus.suspectHp ?? 100) - (phys.weaponKind === 'rifle' ? 22 : 14));
            sus.curSpeed *= 0.68;
            if (sus.tiresDamaged === 2 || sus.tiresDamaged === 4) {
              audioEngine.playTirePop();
              propsRef.current.onVoiceToast(
                'Pursuit Unit',
                'Direct hit! Suspect minibus tire punctured — slowing down!',
                'police'
              );
            }
            if ((sus.suspectHp ?? 100) <= 0) {
              sus.curSpeed = 0;
              const reward = phys.activeIncident?.reward ?? 520;
              phys.jobsCompleted += 1;
              propsRef.current.onEarnMoney(reward, 'Fleeing Vehicle Disabled & Driver Busted');
              triggerGameOverState(
                'job_complete',
                'Suspect Busted',
                'Fleeing minibus taxi disabled and driver taken into custody.',
                reward
              );
            }
          }
        } else if (hitKind === 'rival_taxi' && hitRivalIdx >= 0) {
          const rival = trafficAgents[hitRivalIdx];
          if (rival) {
            const wasHostile = Boolean(rival.hostileRival);
            rival.hostileRival = true;
            rival.rageTimer = 8.0;
            rival.tiresDamaged = (rival.tiresDamaged || 0) + 1;
            rival.suspectHp = Math.max(0, (rival.suspectHp ?? 90) - (phys.weaponKind === 'rifle' ? 32 : 22));
            rival.curSpeed *= 0.65;
            if (rival.tiresDamaged === 2 || rival.tiresDamaged === 4) {
              audioEngine.playTirePop();
            }
            // Shooting an innocent taxi unprovoked draws SAPS attention!
            if (phys.role === 'taxi' && !wasHostile && phys.wantedLevel < 2) {
              phys.wantedLevel = Math.min(3, phys.wantedLevel + 1);
            }
            if ((rival.suspectHp ?? 90) <= 0) {
              rival.rivalDisabledTimer = 18;
              rival.hostileRival = false;
              rival.curSpeed = 0;
              triggerAccidentBurst(rival.group.position.x, rival.group.position.z, 0.85, 8);
              const bonus = phys.role === 'taxi' ? 320 : 420;
              propsRef.current.onEarnMoney(bonus, 'Rival Taxi Shooter Neutralized');
              propsRef.current.onVoiceToast(
                phys.role === 'taxi' ? 'Route Control' : 'SAPS Unit',
                `Rival taxi neutralized! +R${bonus} route security bonus!`,
                phys.role === 'taxi' ? 'gaardjie' : 'police'
              );
            }
          }
        } else if (phys.role === 'taxi' && hitKind === 'none') {
          // Firing wildly in the street raises local police heat
          phys.wantedLevel = Math.min(3, phys.wantedLevel + 1);
        }

        if (phys.ammo === 0) {
          actionsRef.current?.reloadWeapon();
        }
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
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : null;
    resizeObserver?.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let frameCounter = 0;
    let disposed = false;
    let lastDuskApplied = -1;
    let lastWetApplied = -1;
    let smokeWasActive = false;
    const minimapTrafficBuf: { x: number; z: number; type: string }[] = [];
    const minimapPedsBuf: { x: number; z: number; waving: boolean }[] = [];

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

    let lastTrafficLightUpdate = -1;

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
        scene.fog.density = THREE.MathUtils.lerp(0.0017, 0.0052, rInt) + dusk * 0.0006;
      }
      hemiLight.color.lerpColors(_hemiDryCol, _hemiDuskCol, dusk);
      hemiLight.color.lerp(_hemiStormCol, rInt * 0.7);
      hemiLight.intensity = THREE.MathUtils.lerp(0.75, 0.48, Math.max(rInt, dusk * 0.7)) + weatherState.lightningFlash * 0.55;
      sunLight.color.lerpColors(_sunDayCol, _sunDuskCol, dusk);
      sunLight.intensity = THREE.MathUtils.lerp(1.85, 0.58, Math.max(rInt, dusk * 0.65)) + weatherState.lightningFlash * 2.5;

      // Dusk Stars, Streetlamps & Illuminated City Windows (dirty-checked)
      if (Math.abs(dusk - lastDuskApplied) > 0.008) {
        lastDuskApplied = dusk;
        const starMat = worldRefs.starField.material as THREE.PointsMaterial;
        starMat.opacity = Math.max(0, dusk * (1 - rInt * 0.9) * 0.85);
        worldRefs.lampGlowMats.forEach((lm) => {
          lm.emissiveIntensity = 0.25 + dusk * 1.9;
        });
        worldRefs.lampPools.forEach((lp) => {
          (lp.material as THREE.MeshBasicMaterial).opacity = dusk * 0.22;
        });
        for (const bm of worldRefs.buildingEmissiveMats) {
          bm.emissiveIntensity = 0.06 + dusk * 0.85;
        }
      }

      // Wet Asphalt PBR Reflections & Ocean Wave Normal Animation (dirty-checked to prevent per-frame material thrashing)
      const wet = weatherState.wetness;
      if (Math.abs(wet - lastWetApplied) > 0.008 || Math.abs(dusk - lastDuskApplied) > 0.008) {
        lastWetApplied = wet;
        worldRefs.roadMat.roughness = THREE.MathUtils.lerp(0.88, 0.14, wet);
        if (quality.allowClearcoat) {
          worldRefs.roadMat.clearcoat = THREE.MathUtils.lerp(0.0, 0.88, wet);
          worldRefs.roadMat.clearcoatRoughness = THREE.MathUtils.lerp(0.35, 0.07, wet);
        } else {
          worldRefs.roadMat.clearcoat = 0;
        }
        worldRefs.roadMat.envMapIntensity = THREE.MathUtils.lerp(0.45, 1.85, wet) + dusk * 0.35;
        worldRefs.roadMat.color.lerpColors(_roadDryCol, _roadWetCol, wet);
        worldRefs.oceanMat.roughness = THREE.MathUtils.lerp(0.28, 0.12, wet);
        worldRefs.oceanMat.color.lerpColors(_oceanDryCol, _oceanDuskCol, dusk);
        worldRefs.oceanMat.color.lerp(_oceanStormCol, rInt * 0.65);
      }
      worldRefs.oceanNormalTex.offset.x = (worldRefs.oceanNormalTex.offset.x + dt * 0.028) % 1;
      worldRefs.oceanNormalTex.offset.y = (worldRefs.oceanNormalTex.offset.y + dt * 0.016) % 1;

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

      // Weapon timers & VFX decay
      if (muzzleFlashTimer > 0) {
        muzzleFlashTimer -= dt;
        if (muzzleFlashTimer <= 0) {
          muzzleFlashMesh.visible = false;
          tracerLine.visible = false;
          impactSparkMesh.visible = false;
        }
      }
      if (phys.fireCooldown > 0) phys.fireCooldown -= dt;
      if (phys.reloading) {
        phys.reloadTimer -= dt;
        if (phys.reloadTimer <= 0) {
          phys.ammo = phys.maxAmmo;
          phys.reloading = false;
        }
      }

      // Animate active 3D incident scene
      if (activeIncidentRig) {
        activeIncidentRig.smokePuffs.forEach((p) => {
          p.phase += dt * 2.2;
          p.mesh.position.y = p.baseY + (p.phase % 2.5);
          const sc = 1 + (p.phase % 2.5) * 0.45;
          p.mesh.scale.set(sc, sc, sc);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.65 - (p.phase % 2.5) * 0.24);
        });
        const hazBlink = Math.sin(elapsed * 9) > 0;
        activeIncidentRig.hazardLights.forEach((m) => {
          (m.material as THREE.MeshBasicMaterial).opacity = hazBlink ? 1.0 : 0.2;
        });
        const alarmBlink = Math.sin(elapsed * 14) > 0;
        activeIncidentRig.alarmLightMeshes.forEach((m) => {
          (m.material as THREE.MeshBasicMaterial).opacity = alarmBlink ? 1.0 : 0.2;
        });

        if (activeIncidentRig.suspects.length > 0) {
          const incPos = activeIncidentRig.group.position;
          activeIncidentRig.suspects.forEach((s) => {
            if (s.neutralized) return;
            const dToPlayer = Math.hypot(s.x - phys.x, s.z - phys.z);
            if (phys.activeIncident?.arrived || dToPlayer < 48) {
              s.fleeing = true;
            }

            if (s.fleeing) {
              if (s.aimPauseTimer > 0) {
                s.aimPauseTimer -= dt;
                const aimAngle = Math.atan2(phys.x - s.x, phys.z - s.z);
                s.rig.group.rotation.y = aimAngle;
                animateHumanArmedAim(s.rig, false, s.walkPhase, s.weaponKind, dt);
              } else {
                // Robbers sprint away & weave around the neighborhood perimeter
                const awayAngle = Math.atan2(s.x - phys.x, s.z - phys.z);
                const weave = Math.sin(elapsed * 1.15 + s.evadeSeed) * 0.68;
                let moveAngle = awayAngle + weave;

                // Keep fleeing robbers within 42m of incident anchor so pursuit stays playable
                const dOrigin = Math.hypot(s.x - s.originX, s.z - s.originZ);
                if (dOrigin > 38) {
                  const backAngle = Math.atan2(s.originX - s.x, s.originZ - s.z);
                  moveAngle = backAngle + Math.sin(elapsed * 1.5 + s.evadeSeed) * 0.55;
                }

                s.vx = Math.sin(moveAngle) * s.sprintSpeed;
                s.vz = Math.cos(moveAngle) * s.sprintSpeed;
                let nextX = s.x + s.vx * dt;
                let nextZ = s.z + s.vz * dt;

                // Push robbers cleanly around buildings & shop walls
                for (const col of worldRefs.colliders) {
                  if (col.kind !== 'building') continue;
                  const rx = nextX - col.x;
                  const rz = nextZ - col.z;
                  const ox = col.halfW + 0.6 - Math.abs(rx);
                  const oz = col.halfD + 0.6 - Math.abs(rz);
                  if (ox > 0 && oz > 0) {
                    if (ox < oz) nextX += rx >= 0 ? ox : -ox;
                    else nextZ += rz >= 0 ? oz : -oz;
                  }
                }

                s.x = THREE.MathUtils.clamp(nextX, -WORLD_HALF_SIZE + 25, WORLD_HALF_SIZE - 25);
                s.z = THREE.MathUtils.clamp(nextZ, -WORLD_HALF_SIZE + 25, WORLD_HALF_SIZE - 25);
                s.rig.group.position.set(s.x - incPos.x, 0, s.z - incPos.z);
                s.rig.group.rotation.y = Math.atan2(s.vx, s.vz);
                s.walkPhase += dt * 13.5;
                animateHumanSprint(s.rig, s.walkPhase, false);
              }

              // Pause briefly while running to fire back at pursuing player
              if (phys.activeIncident?.arrived && dToPlayer < 36 && !propsRef.current.homeMenuOpen && !phys.gameOver) {
                s.fireCooldown -= dt;
                if (s.fireCooldown <= 0) {
                  s.fireCooldown = 2.4 + Math.random() * 1.5;
                  s.aimPauseTimer = 0.42;
                  audioEngine.playGunshot(s.weaponKind);
                  triggerGunfirePanic(s.x, s.z);
                  if (Math.random() < 0.34) {
                    phys.health = Math.max(0, phys.health - 12);
                    propsRef.current.onVoiceToast('Tactical', 'Officer under fire! Chase down fleeing suspects!', 'police');
                    if (phys.health <= 0) {
                      triggerGameOverState(
                        'job_failed',
                        'Officer Down',
                        'You were neutralized by armed suspects on scene.'
                      );
                    }
                  }
                }
              }
            } else if (dToPlayer < 52) {
              const targetAngle = Math.atan2(phys.x - s.x, phys.z - s.z);
              s.rig.group.rotation.y = targetAngle;
            }
          });
        }

        if (activeIncidentRig.protesters && activeIncidentRig.protesters.length > 0) {
          const incHeading = activeIncidentRig.group.rotation.y;
          activeIncidentRig.protesters.forEach((p) => {
            if (p.dispersed) {
              p.phase += dt * 11;
              const localAngle = p.fleeAngle - incHeading;
              p.rig.group.position.x += Math.sin(localAngle) * 4.6 * dt;
              p.rig.group.position.z += Math.cos(localAngle) * 4.6 * dt;
              p.rig.group.rotation.y = localAngle;
              animateHumanSprint(p.rig, p.phase, false);
            } else {
              p.phase += dt * 4.2;
              p.rig.rightShoulder.rotation.x = -2.2 + Math.sin(p.phase) * 0.25;
              p.rig.leftShoulder.rotation.x = -1.6 + Math.cos(p.phase * 0.9) * 0.2;
              p.rig.torso.rotation.z = Math.sin(p.phase * 0.7) * 0.06;
            }
          });
        }
      }

      // Sync pursuit / escort beacon & active incident coordinates to live target vehicle
      if (pursuitBeacon.visible) {
        const targetIdx =
          phys.activeIncident?.kind === 'escort' && phys.escortAgentIdx >= 0
            ? phys.escortAgentIdx
            : phys.suspectAgentIdx;
        if (targetIdx >= 0) {
          const targetAgent = trafficAgents[targetIdx];
          if (targetAgent) {
            pursuitBeacon.position.set(targetAgent.group.position.x, 0, targetAgent.group.position.z);
            pursuitBeacon.rotation.y += dt * 3.5;
            if (phys.activeIncident) {
              phys.activeIncident.x = targetAgent.group.position.x;
              phys.activeIncident.z = targetAgent.group.position.z;
              phys.jobTargetX = targetAgent.group.position.x;
              phys.jobTargetZ = targetAgent.group.position.z;
            }
          }
        }
      }

      const isHomeMenu = Boolean(propsRef.current.homeMenuOpen);
      const isControlsLocked = isHomeMenu || Boolean(phys.gameOver);

      const playerRig = sceneRefs.current.playerRig;
      const spec = TAXI_MODELS.find((m) => m.id === sceneRefs.current.taxiId) || TAXI_MODELS[0];
      const vProfile = getVehicleProfile(phys.vehicleKind, spec);
      const upg = sceneRefs.current.upgrades;

      // 1. Gather Player Controls (Keyboard + Touch/Wheel HUD)
      const hudCtrl = controlInputRef.current;
      const kbThrottle = keys['KeyW'] || keys['ArrowUp'] ? 1 : 0;
      const kbBrake = keys['KeyS'] || keys['ArrowDown'] ? 1 : 0;
      const kbSteer = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
      const kbHandbrake = Boolean(keys['Space']);

      const throttle = isControlsLocked ? 0 : Math.max(hudCtrl.throttle, kbThrottle);
      const brake = isControlsLocked ? 1 : Math.max(hudCtrl.brake, kbBrake);
      const targetSteer = isControlsLocked ? 0 : Math.abs(kbSteer) > 0.01 ? kbSteer : -hudCtrl.steer;
      const handbrake = isControlsLocked ? true : hudCtrl.handbrake || kbHandbrake;

      phys.steerAngle = THREE.MathUtils.damp(
        phys.steerAngle,
        targetSteer,
        Math.abs(targetSteer) < 0.05 ? 13.5 : 10.5,
        dt
      );

      // 2. Rigid-Body Physics OR On-Foot Walking Movement
      const isTrtV8 = phys.vehicleKind === 'security';
      const sportMult = isSport ? 1.24 : 1.0;
      const strikeCap = phys.collisionStrikes >= 5 ? 0.35 : 1.0;
      const maxSpeedMs = isTrtV8
        ? (200 / 3.6) * strikeCap
        : (vProfile.maxSpeed / 3.6) * (1 + (upg.engineLevel - 1) * 0.14) * (isSport ? 1.12 : 1.0) * strikeCap;
      const enginePower = 13.5 * vProfile.accel * (isTrtV8 ? 1.0 : 1 + (upg.engineLevel - 1) * 0.16) * sportMult;
      const wetBrakeMult = 1 - weatherState.wetness * 0.34;
      const brakePower = 26 * (1 + (upg.brakesLevel - 1) * 0.18) * wetBrakeMult;

      const fx = Math.sin(phys.heading);
      const fz = Math.cos(phys.heading);
      const rx = Math.cos(phys.heading);
      const rz = -Math.sin(phys.heading);

      let vForward = phys.vx * fx + phys.vz * fz;
      let vLateral = phys.vx * rx + phys.vz * rz;
      let speedKmh = Math.hypot(phys.vx, phys.vz) * 3.6;
      const onRoad = isPointOnRoad(phys.x, phys.z, 1.5);
      const isGrounded = phys.y <= 0.04;
      const gearMaxSpeeds = isTrtV8
        ? [0, 46, 86, 126, 165, maxSpeedMs * 3.6]
        : [0, 36, 66, 98, 136, maxSpeedMs * 3.6];
      const gearRatios = isTrtV8
        ? [0, 1.58, 1.28, 1.04, 0.86, 0.72]
        : [0, 1.38, 1.08, 0.88, 0.75, 0.64];

      if (phys.onFoot) {
        const manualMove = throttle > 0.08 || brake > 0.08 || Math.abs(phys.steerAngle) > 0.14;
        if (phys.autoWalkingToVehicle && manualMove) {
          phys.autoWalkingToVehicle = false;
        }

        let walkSpeed = 0;
        let autoSprint = false;
        if (phys.autoWalkingToVehicle) {
          // Track closest vehicle live so moving traffic stays accurate
          let tX = phys.autoWalkTargetX;
          let tZ = phys.autoWalkTargetZ;
          let bestDist = Infinity;
          for (const pv of parkedVehicles) {
            const d = Math.hypot(pv.x - phys.x, pv.z - phys.z);
            if (d < bestDist) {
              bestDist = d;
              tX = pv.x;
              tZ = pv.z;
            }
          }
          for (const sp of worldRefs.parkedSpots) {
            const d = Math.hypot(sp.x - phys.x, sp.z - phys.z);
            if (d < bestDist) {
              bestDist = d;
              tX = sp.x;
              tZ = sp.z;
            }
          }
          for (const ag of trafficAgents) {
            const ax = ag.group.position.x;
            const az = ag.group.position.z;
            const d = Math.hypot(ax - phys.x, az - phys.z);
            if (d < bestDist) {
              bestDist = d;
              tX = ax;
              tZ = az;
            }
          }
          phys.autoWalkTargetX = tX;
          phys.autoWalkTargetZ = tZ;

          if (bestDist <= 5.2) {
            phys.autoWalkingToVehicle = false;
            actionsRef.current?.toggleEnterExitVehicle();
          } else {
            const desiredHeading = Math.atan2(tX - phys.x, tZ - phys.z);
            let hDiff = desiredHeading - phys.heading;
            while (hDiff > Math.PI) hDiff -= Math.PI * 2;
            while (hDiff < -Math.PI) hDiff += Math.PI * 2;
            phys.heading += Math.sign(hDiff) * Math.min(Math.abs(hDiff), 6.5 * dt);
            walkSpeed = bestDist > 12 ? 8.2 : 6.4;
            autoSprint = bestDist > 12;
          }
        } else {
          const sprint = handbrake || Boolean(keys['ShiftLeft']) || Boolean(keys['ShiftRight']);
          autoSprint = sprint;
          walkSpeed = (sprint ? 9.6 : 5.4) * (throttle - brake * 0.75);
          phys.heading += phys.steerAngle * 3.1 * dt;
        }

        const wfx = Math.sin(phys.heading);
        const wfz = Math.cos(phys.heading);
        phys.vx = wfx * walkSpeed;
        phys.vz = wfz * walkSpeed;
        phys.speed = walkSpeed;
        vForward = walkSpeed;
        vLateral = 0;
        speedKmh = Math.abs(walkSpeed) * 3.6;
        phys.x += phys.vx * dt;
        phys.z += phys.vz * dt;
        phys.y = 0;
        phys.vy = 0;
        phys.yawRate = 0;
        phys.suspensionY = 0;
        phys.bodyRoll = 0;
        phys.bodyPitch = 0;
        phys.gear = 0;

        const canUseWeaponNow =
          phys.role === 'taxi' ||
          phys.role === 'saps' ||
          phys.role === 'metro' ||
          phys.role === 'security' ||
          phys.vehicleKind === 'taxi' ||
          phys.vehicleKind === 'saps' ||
          phys.vehicleKind === 'metro' ||
          phys.vehicleKind === 'security';
        const showArmedOnFoot = canUseWeaponNow && Boolean(phys.weaponDrawn || propsRef.current.aiming);
        if (driverWalkRig.weaponPistol) {
          driverWalkRig.weaponPistol.visible = showArmedOnFoot && phys.weaponKind === 'pistol';
        }
        if (driverWalkRig.weaponRifle) {
          driverWalkRig.weaponRifle.visible = showArmedOnFoot && phys.weaponKind === 'rifle';
        }

        const isMoving = Math.abs(walkSpeed) > 0.35;
        if (isMoving) {
          phys.walkPhase += dt * (autoSprint ? 12 : 7.5);
        }
        if (showArmedOnFoot) {
          animateHumanArmedAim(driverWalkRig, isMoving, phys.walkPhase, phys.weaponKind, dt);
        } else if (isMoving) {
          animateHumanWalk(driverWalkRig, phys.walkPhase, autoSprint ? 1.15 : 0.88);
        } else {
          resetHumanPose(driverWalkRig, dt);
        }
        driverWalkRig.group.position.set(phys.x, 0, phys.z);
        driverWalkRig.group.rotation.y = phys.heading;
      } else {
        phys.speed = vForward;

        if (transMode === 'auto') {
          const prevGear = phys.gear;
          if (brake > 0.2 && vForward <= 0.6) {
            phys.gear = -1;
          } else if (throttle > 0.1 && phys.gear <= 0) {
            phys.gear = 1;
          } else if (phys.gear > 0) {
            if (isTrtV8) {
              if (speedKmh > 158) phys.gear = 5;
              else if (speedKmh > 118) phys.gear = 4;
              else if (speedKmh > 78) phys.gear = 3;
              else if (speedKmh > 38) phys.gear = 2;
              else phys.gear = 1;
            } else {
              if (speedKmh > 108) phys.gear = 5;
              else if (speedKmh > 78) phys.gear = 4;
              else if (speedKmh > 48) phys.gear = 3;
              else if (speedKmh > 24) phys.gear = 2;
              else phys.gear = 1;
            }
          }
          if (phys.gear !== prevGear && (throttle > 0.05 || brake > 0.1)) {
            audioEngine.playGearShift();
          }
        }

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

        const rollingDrag = onRoad
          ? throttle > 0.05
            ? THREE.MathUtils.lerp(0.16, 0.13, weatherState.wetness)
            : THREE.MathUtils.lerp(0.32, 0.25, weatherState.wetness)
          : 1.95;

        // Grounded traction vs airborne (with longitudinal weight transfer & high-speed hydroplaning)
        const longAccelEst = (vForward - phys.prevVForward) / Math.max(0.008, dt);
        const frontLoad = THREE.MathUtils.clamp(1 - longAccelEst * 0.022, 0.72, 1.28);
        const hydroplane =
          weatherState.wetness > 0.45 && Math.abs(vForward) > 18
            ? Math.min(0.24, (Math.abs(vForward) - 18) * 0.015 * weatherState.wetness)
            : 0;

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
            const hbRate = Math.abs(phys.steerAngle) > 0.25 ? 3.2 : 5.2;
            vForward *= Math.exp(-(hbRate - weatherState.wetness * 0.9) * dt);
            if (Math.abs(vForward) < 0.45 && throttle < 0.1) vForward = 0;
          }
          vForward *= Math.exp(-rollingDrag * dt);
          vForward = THREE.MathUtils.clamp(vForward, -12, maxSpeedMs);

          // Lateral tire grip (planted road handling + controlled drift in wet / sport / handbrake)
          const baseLatGrip = onRoad ? 9.6 : 4.9;
          const wetLatFactor = 1 - weatherState.wetness * 0.42 - hydroplane;
          const sportSlipFactor = isSport && throttle > 0.6 ? 0.76 : 1.0;
          const lateralGrip = handbrake ? 1.85 : baseLatGrip * wetLatFactor * sportSlipFactor;
          vLateral *= Math.exp(-lateralGrip * dt);
        }

        // Yaw inertia & speed-sensitive steering response
        const speedFactor = Math.min(1, Math.abs(vForward) / 5.0);
        const dirSign = vForward >= -0.25 ? 1 : -1;
        const wetGripMult = 1 - weatherState.wetness * 0.14 - hydroplane * 0.5;
        const turnBite = THREE.MathUtils.lerp(0.88, 1.18, (frontLoad - 0.72) / 0.56);
        const highSpeedSteerScale = THREE.MathUtils.lerp(1.06, 0.58, THREE.MathUtils.clamp((speedKmh - 26) / 112, 0, 1));
        const targetYawRate =
          phys.steerAngle *
          (handbrake ? 2.95 : isSport ? 2.3 : 2.0) *
          highSpeedSteerScale *
          vProfile.handling *
          wetGripMult *
          turnBite *
          speedFactor *
          dirSign;
        phys.yawRate = THREE.MathUtils.damp(phys.yawRate, isGrounded ? targetYawRate : phys.yawRate * 0.98, 11.2, dt);
        phys.heading += phys.yawRate * dt;

        // Reconstruct world-space velocity
        const nfx2 = Math.sin(phys.heading);
        const nfz2 = Math.cos(phys.heading);
        const nrx2 = Math.cos(phys.heading);
        const nrz2 = -Math.sin(phys.heading);
        phys.vx = nfx2 * vForward + nrx2 * vLateral;
        phys.vz = nfz2 * vForward + nrz2 * vLateral;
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
      }

      const nfx = Math.sin(phys.heading);
      const nfz = Math.cos(phys.heading);
      const nrx = Math.cos(phys.heading);
      const nrz = -Math.sin(phys.heading);

      // 2b. Real 3D AABB & Vehicle Collision Physics
      phys.collisionCooldown = Math.max(0, phys.collisionCooldown - dt);
      const taxiRadius = phys.onFoot ? 0.55 : 1.15;
      for (const col of worldRefs.colliders) {
        if (Math.abs(col.x - phys.x) > col.halfW + 4 || Math.abs(col.z - phys.z) > col.halfD + 4) continue;
        // Check front & rear bumper spheres against collider AABB
        const offsets = phys.onFoot ? [0] : [1.15, -1.15];
        for (const offset of offsets) {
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
            if (!phys.onFoot) {
              const vn = phys.vx * nx + phys.vz * nz;
              if (vn < 0) {
                const impactSpeed = -vn;
                phys.vx -= 1.38 * vn * nx;
                phys.vz -= 1.38 * vn * nz;
                phys.vx *= 0.72;
                phys.vz *= 0.72;
                phys.yawRate += (offset > 0 ? 1 : -1) * (nx * nfz - nz * nfx) * impactSpeed * 0.25;
                if (impactSpeed > 2.2) {
                  triggerAccidentBurst(closestX, closestZ, 0.72, impactSpeed);
                }
                if (impactSpeed > 3.6 && phys.collisionCooldown <= 0) {
                  phys.collisionCooldown = 1.1;
                  phys.collisionStrikes = Math.min(5, phys.collisionStrikes + 1);
                  phys.cleanRun = false;
                  phys.health = Math.max(10, phys.health - Math.round(impactSpeed * 1.45));
                  phys.suspensionVel = -Math.min(4.2, impactSpeed * 0.3);
                  phys.bodyRoll += (offset > 0 ? 1 : -1) * Math.min(0.16, impactSpeed * 0.012);
                  audioEngine.playCollision(impactSpeed / 14);
                  if (phys.collisionStrikes >= 5) {
                    propsRef.current.onVoiceToast('Mechanic', '5/5 Strikes! Limp mode active — Repair in Garage or HUD!', 'rage');
                  }
                }
              }
            }
          }
        }
      }

      // Keep inside Cape Town perimeter
      phys.x = THREE.MathUtils.clamp(phys.x, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);
      phys.z = THREE.MathUtils.clamp(phys.z, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);

      // Slip angle & tire smoke + wet road spray + screech audio
      const totalSpeed = Math.hypot(phys.vx, phys.vz);
      phys.slipAngleDeg = totalSpeed > 1.5 ? Math.round((Math.atan2(Math.abs(vLateral), Math.abs(vForward) + 0.5) * 180) / Math.PI) : 0;
      const isDrifting =
        isGrounded &&
        (Math.abs(vLateral) > 2.1 || (handbrake && Math.abs(vForward) > 3.2) || (isSport && isEngineOn && throttle > 0.85 && totalSpeed > 1.5 && totalSpeed < 10));
      const slipAudio = isDrifting ? Math.min(1, (Math.abs(vLateral) + (handbrake ? 3 : 0)) / 9) * (1 - weatherState.wetness * 0.5) : 0;
      audioEngine.updateTireScreech(slipAudio);

      phys.smokeCooldown = Math.max(0, phys.smokeCooldown - dt);
      phys.sprayCooldown = Math.max(0, phys.sprayCooldown - dt);
      let colorDirty = false;
      if (isDrifting && phys.smokeCooldown <= 0) {
        phys.smokeCooldown = 0.045;
        [-0.86, 0.86].forEach((wheelSide) => {
          const idx = smokeCursor % smokeCount;
          const slot = smokeSlots[idx];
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
          slot.baseScale = 0.45;
          smokeInst.setColorAt(idx, _smokeDryCol);
          colorDirty = true;
        });
      } else if (isGrounded && wet > 0.25 && totalSpeed > 7 && phys.sprayCooldown <= 0) {
        phys.sprayCooldown = 0.055;
        for (const axleZ of [1.35, -1.45]) {
          for (const wheelSide of [-0.86, 0.86]) {
            const idx = smokeCursor % smokeCount;
            const slot = smokeSlots[idx];
            smokeCursor++;
            slot.active = true;
            slot.x = phys.x + nfx * axleZ + nrx * wheelSide;
            slot.y = phys.y + 0.14;
            slot.z = phys.z + nfz * axleZ + nrz * wheelSide;
            slot.vx = (Math.random() - 0.5) * 1.4 + phys.vx * 0.15;
            slot.vy = 0.85 + Math.random() * 0.65;
            slot.vz = (Math.random() - 0.5) * 1.4 + phys.vz * 0.15;
            slot.life = 0;
            slot.maxLife = 0.28 + Math.random() * 0.16;
            slot.baseScale = 0.28;
            smokeInst.setColorAt(idx, _smokeSprayCol);
            colorDirty = true;
          }
        }
      }
      // Damaged radiator steam / dark engine smoke rising from bonnet
      engineSmokeCooldown = Math.max(0, engineSmokeCooldown - dt);
      if (!phys.onFoot && phys.health < 65 && engineSmokeCooldown <= 0) {
        const heavyDmg = phys.health < 35;
        engineSmokeCooldown = heavyDmg ? 0.075 : 0.14;
        const idx = smokeCursor % smokeCount;
        const slot = smokeSlots[idx];
        smokeCursor++;
        slot.active = true;
        slot.x = phys.x + nfx * 1.65 + (Math.random() - 0.5) * 0.35;
        slot.y = phys.y + 1.02;
        slot.z = phys.z + nfz * 1.65 + (Math.random() - 0.5) * 0.35;
        slot.vx = (Math.random() - 0.5) * 0.6;
        slot.vy = heavyDmg ? 2.1 + Math.random() * 0.8 : 1.5 + Math.random() * 0.5;
        slot.vz = (Math.random() - 0.5) * 0.6;
        slot.life = 0;
        slot.maxLife = heavyDmg ? 0.95 : 0.65;
        slot.baseScale = heavyDmg ? 0.52 : 0.34;
        smokeInst.setColorAt(idx, heavyDmg ? _smokeEngineDarkCol : _smokeEngineLightCol);
        colorDirty = true;
      }
      if (colorDirty && smokeInst.instanceColor) {
        smokeInst.instanceColor.needsUpdate = true;
      }

      // Update Tire Smoke & Spray Particles (only upload GPU matrix buffer when active)
      let anySmokeActive = false;
      for (let i = 0; i < smokeCount; i++) {
        const s = smokeSlots[i];
        if (!s.active) continue;
        anySmokeActive = true;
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
          const sc = (s.baseScale + t * 1.75) * (1 - t * 0.35);
          _smokeDummy.position.set(s.x, s.y, s.z);
          _smokeDummy.scale.setScalar(sc);
          _smokeDummy.rotation.set(0, 0, 0);
          _smokeDummy.updateMatrix();
          smokeInst.setMatrixAt(i, _smokeDummy.matrix);
        }
      }
      if (anySmokeActive || smokeWasActive) {
        smokeInst.instanceMatrix.needsUpdate = true;
      }
      smokeWasActive = anySmokeActive;

      // Update realistic collision sparks (with gravity)
      let anySparkActive = false;
      for (let i = 0; i < sparkCount; i++) {
        const sp = sparkSlots[i];
        if (!sp.active) continue;
        anySparkActive = true;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          _smokeDummy.position.set(0, -50, 0);
          _smokeDummy.scale.setScalar(0.001);
          _smokeDummy.updateMatrix();
          sparkInst.setMatrixAt(i, _smokeDummy.matrix);
        } else {
          sp.vy -= 14.5 * dt;
          sp.x += sp.vx * dt;
          sp.y = Math.max(0.05, sp.y + sp.vy * dt);
          sp.z += sp.vz * dt;
          const fade = 1 - sp.life / sp.maxLife;
          _smokeDummy.position.set(sp.x, sp.y, sp.z);
          _smokeDummy.rotation.set(0, Math.atan2(sp.vx, sp.vz), 0);
          _smokeDummy.scale.set(fade, fade, 0.7 + fade * 1.1);
          _smokeDummy.updateMatrix();
          sparkInst.setMatrixAt(i, _smokeDummy.matrix);
        }
      }
      if (anySparkActive || sparkWasActive) {
        sparkInst.instanceMatrix.needsUpdate = true;
      }
      sparkWasActive = anySparkActive;

      // Update tumbling plastic/glass collision debris (bounces & settles on asphalt)
      let anyDebrisActive = false;
      for (let i = 0; i < debrisCount; i++) {
        const d = debrisSlots[i];
        if (!d.active) continue;
        anyDebrisActive = true;
        d.life += dt;
        if (d.life >= d.maxLife) {
          d.active = false;
          _smokeDummy.position.set(0, -50, 0);
          _smokeDummy.scale.setScalar(0.001);
          _smokeDummy.updateMatrix();
          debrisInst.setMatrixAt(i, _smokeDummy.matrix);
        } else {
          d.vy -= 16.0 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.y < 0.05) {
            d.y = 0.05;
            d.vy = Math.abs(d.vy) > 0.6 ? -d.vy * 0.36 : 0;
            d.vx *= 0.68;
            d.vz *= 0.68;
            d.vrx *= 0.65;
            d.vry *= 0.65;
          }
          d.rx += d.vrx * dt;
          d.ry += d.vry * dt;
          const fade = d.life > d.maxLife * 0.75 ? (d.maxLife - d.life) / (d.maxLife * 0.25) : 1;
          _smokeDummy.position.set(d.x, d.y, d.z);
          _smokeDummy.rotation.set(d.rx, d.ry, d.rz);
          _smokeDummy.scale.setScalar(Math.max(0.01, fade));
          _smokeDummy.updateMatrix();
          debrisInst.setMatrixAt(i, _smokeDummy.matrix);
        }
      }
      if (anyDebrisActive || debrisWasActive) {
        debrisInst.instanceMatrix.needsUpdate = true;
      }
      debrisWasActive = anyDebrisActive;

      // RPM simulation
      const maxRpm = isSport ? 7800 : 7200;
      const gearTop = phys.gear > 0 ? gearMaxSpeeds[phys.gear] : 38;
      const targetRpm = !isEngineOn
        ? 0
        : phys.gear === 0
          ? 850 + throttle * (isSport ? 5800 : 4800)
          : 900 + (speedKmh / Math.max(20, gearTop)) * (isSport ? 5900 : 5400) + throttle * 700;
      phys.rpm = THREE.MathUtils.damp(phys.rpm, Math.min(maxRpm, targetRpm), isEngineOn ? 10 : 5, dt);

      // Seatbelt safety check (vehicles only)
      if (
        !phys.onFoot &&
        !isBeltOn &&
        speedKmh > 46 &&
        elapsed - phys.lastBeltWarn > 14 &&
        phys.vehicleKind !== 'saps' &&
        phys.vehicleKind !== 'metro' &&
        phys.vehicleKind !== 'security'
      ) {
        phys.lastBeltWarn = elapsed;
        const beltLine = 'Hey driver, click your seatbelt! Metro fines are steep!';
        propsRef.current.onVoiceToast('Gaardjie', beltLine, 'gaardjie');
        audioEngine.speakSlang(beltLine, 'gaardjie');
      }

      // Fuel burn & low-fuel warning
      if (!phys.onFoot && isEngineOn && totalSpeed > 0.5) {
        phys.fuel = Math.max(0, phys.fuel - (0.045 + throttle * 0.08 * (isSport ? 1.25 : 1)) * dt);
      }
      if (!phys.onFoot && phys.fuel < 15 && elapsed - phys.lastFuelWarn > 18) {
        phys.lastFuelWarn = elapsed;
        const line = pickRandom(SLANG_VOICE_LINES.fuelLow);
        propsRef.current.onVoiceToast('Gaardjie', line, 'gaardjie');
        audioEngine.speakSlang(line, 'gaardjie');
      }

      // 3. Pothole & Ramp Jump Physics + 4-Corner Weight Transfer
      phys.potholeCooldown = Math.max(0, phys.potholeCooldown - dt);
      if (!phys.onFoot) {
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
              audioEngine.speakSlang(line, 'passenger');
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

        // Curb, Rank Platform & Off-Road Chatter Physics
        phys.curbCooldown = Math.max(0, phys.curbCooldown - dt);
        if (isGrounded && totalSpeed > 3.2 && phys.curbCooldown <= 0) {
          const cornerBound = ROAD_WIDTH / 2 + INTERSECTION_CURVE_RADIUS;
          let hitCurb = false;
          for (const rxPos of X_ROADS) {
            const dx = Math.abs(phys.x - rxPos);
            if (dx > cornerBound + 0.8) continue;
            for (const rzPos of Z_ROADS) {
              const dz = Math.abs(phys.z - rzPos);
              if (dz <= cornerBound + 0.8) {
                const radial = Math.hypot(cornerBound - dx, cornerBound - dz);
                if (radial >= INTERSECTION_CURVE_RADIUS - 0.5 && radial <= INTERSECTION_CURVE_RADIUS + 0.45) {
                  hitCurb = true;
                  break;
                }
              }
            }
            if (hitCurb) break;
          }
          if (!hitCurb) {
            for (const r of CAPE_TOWN_RANKS) {
              if ((r.bayCount ?? 5) > 10) {
                const baysPerRow = Math.ceil((r.bayCount ?? 24) / 2);
                const platHalfW = (baysPerRow * 4.6 + 2.4) / 2;
                if (Math.abs(phys.x - r.plazaX) <= platHalfW + 0.2 && Math.abs(phys.z - r.plazaZ) <= 3.1) {
                  hitCurb = true;
                  break;
                }
              } else {
                const sz = r.plazaZ >= r.z ? 1 : -1;
                if (Math.abs(phys.x - r.plazaX) <= 12.6 && Math.abs(phys.z - (r.plazaZ + sz * 8.2)) <= 1.8) {
                  hitCurb = true;
                  break;
                }
              }
            }
          }
          if (hitCurb) {
            phys.curbCooldown = 0.28;
            const jolt = Math.min(2.1, totalSpeed * 0.14) * (1 - (upg.suspensionLevel - 1) * 0.18);
            phys.suspensionVel += jolt;
            phys.rollVel += (phys.steerAngle >= 0 ? -1 : 1) * jolt * 0.45;
          }
        }
        if (!onRoad && isGrounded && totalSpeed > 4) {
          const chatter = Math.sin(elapsed * 26) * Math.min(0.65, totalSpeed * 0.035);
          phys.suspensionVel += chatter * 12 * dt;
          phys.rollVel += Math.cos(elapsed * 19) * 1.4 * dt;
        }
      }

      // Spring suspension solver (firmer in Sport mode)
      const springStiff = isSport ? 148 : 112;
      const springForce = -springStiff * phys.suspensionY - 12.5 * phys.suspensionVel;
      phys.suspensionVel += springForce * dt;
      phys.suspensionY += phys.suspensionVel * dt;

      // 2nd-Order Spring-Damper Weight Transfer Pitch & Cornering Roll
      const longAccel = (vForward - phys.prevVForward) / Math.max(0.008, dt);
      phys.prevVForward = vForward;
      const latAccel = vForward * phys.yawRate;
      const targetPitch = THREE.MathUtils.clamp(-longAccel * (isSport ? 0.0032 : 0.0048), -0.08, 0.08);
      const targetRoll = THREE.MathUtils.clamp(-latAccel * (isSport ? 0.0072 : 0.0112), -0.14, 0.14);
      const rollK = isSport ? 105 : 78;
      const pitchK = isSport ? 115 : 85;
      phys.rollVel += (rollK * (targetRoll - phys.bodyRoll) - 13 * phys.rollVel) * dt;
      phys.bodyRoll += phys.rollVel * dt;
      phys.pitchVel += (pitchK * (targetPitch - phys.bodyPitch) - 14 * phys.pitchVel) * dt;
      phys.bodyPitch += phys.pitchVel * dt;

      // Update Player 3D Rig
      if (playerRig && !phys.onFoot) {
        playerRig.group.position.set(phys.x, phys.y, phys.z);
        playerRig.group.rotation.y = phys.heading;
        playerRig.bodyGroup.position.y = phys.suspensionY;
        playerRig.bodyGroup.rotation.z = phys.bodyRoll;
        playerRig.bodyGroup.rotation.x = phys.bodyPitch;
        playerRig.driverGroup.visible = false;
        const hasCabinInterior = Boolean(playerRig.cabinInteriorGroup);
        const isInteriorCam = camMode === 'cockpit' || camMode === 'cabin';
        const hideExteriorShell = camMode === 'cockpit' || (camMode === 'cabin' && hasCabinInterior);
        if (playerRig.hiaceBodyMesh) {
          playerRig.hiaceBodyMesh.visible = !hideExteriorShell;
        }
        playerRig.slidingDoor.visible = !hideExteriorShell;
        if (playerRig.cabinInteriorGroup) {
          playerRig.cabinInteriorGroup.visible = isInteriorCam;
        }
        if (playerRig.cabinDriverRig) {
          playerRig.cabinDriverRig.group.visible = camMode === 'cabin';
        }

        // 2-stage mechanical minibus sliding door animation:
        // Stage 1 (0.00 -> 0.16): clean unlatch straight out onto the steel guide rails
        // Stage 2 (0.14 -> 1.00): dead-straight smooth glide backward flush against the rails
        if (phys.doorTimer > 0) {
          phys.doorTimer -= dt;
          if (phys.doorTimer <= 0 && phys.doorOpen) {
            phys.doorOpen = false;
            audioEngine.playDoorSlide(false);
          }
        }
        const doorTarget = phys.doorOpen ? 1 : 0;
        const doorSpeed = phys.doorOpen ? 1.65 : 1.32; // crisp ~0.60s open, ~0.76s soft close
        if (phys.doorProgress < doorTarget) {
          phys.doorProgress = Math.min(doorTarget, phys.doorProgress + doorSpeed * dt);
        } else if (phys.doorProgress > doorTarget) {
          phys.doorProgress = Math.max(doorTarget, phys.doorProgress - doorSpeed * dt);
        }
        const smooth01 = (v: number) => v * v * (3 - 2 * v);
        const kickT = smooth01(THREE.MathUtils.clamp(phys.doorProgress / 0.16, 0, 1));
        const slideT = smooth01(THREE.MathUtils.clamp((phys.doorProgress - 0.14) / 0.86, 0, 1));
        const latchLift = (1 - kickT) * -0.003;
        // Tiny latch release tick during Stage 1 only — strictly parallel (0 rad) while riding the rails
        const trackYaw = Math.sin(kickT * Math.PI) * -0.006 * (1 - slideT);

        const closedDoorX = -0.925;
        const closedDoorZ = 0.08;
        playerRig.slidingDoor.position.set(
          closedDoorX - kickT * 0.052,
          1.04 + latchLift,
          closedDoorZ - slideT * 1.12
        );
        playerRig.slidingDoor.rotation.y = trackYaw;

        if (playerRig.cabinSlidingDoor) {
          // Seats door roller wheels dead-center onto upper/mid/lower rails at x = -0.922
          playerRig.cabinSlidingDoor.position.set(
            -0.905 - kickT * 0.017,
            0.44 + latchLift,
            0.165 - slideT * 1.105
          );
          playerRig.cabinSlidingDoor.rotation.y = trackYaw;
        }

        if (playerRig.cabinPassengers && isInteriorCam) {
          const activePaxCount = Math.min(playerRig.cabinPassengers.length, Math.max(0, Math.round(phys.passengers)));
          const speedRatio = Math.min(1, Math.abs(phys.speed) / 22);
          for (let i = 0; i < playerRig.cabinPassengers.length; i++) {
            const slot = playerRig.cabinPassengers[i];
            const isSeated = i < activePaxCount;
            if (slot.rig.group.visible !== isSeated) {
              slot.rig.group.visible = isSeated;
            }
            if (isSeated) {
              const rideBob =
                Math.sin(elapsed * (3.2 + speedRatio * 4.5) + slot.phase) * (0.005 + speedRatio * 0.011);
              slot.rig.bodyRoot.position.y = -0.41 + rideBob;
              slot.rig.torso.rotation.x = slot.baseTorsoX - phys.bodyPitch * 0.55;
              slot.rig.torso.rotation.z = THREE.MathUtils.clamp(-phys.bodyRoll * 0.72, -0.14, 0.14);
              slot.rig.head.rotation.y = Math.sin(elapsed * 0.72 + slot.phase) * 0.24;
              slot.rig.head.rotation.x = slot.baseHeadX + Math.sin(elapsed * 1.4 + slot.phase) * 0.04;
            }
          }
          if (playerRig.cabinDriverRig && playerRig.cabinDriverRig.group.visible) {
            playerRig.cabinDriverRig.torso.rotation.z = THREE.MathUtils.clamp(-phys.bodyRoll * 0.55, -0.12, 0.12);
            playerRig.cabinDriverRig.head.rotation.y = THREE.MathUtils.clamp(-phys.steerAngle * 0.35, -0.25, 0.25);
          }
        }

        if (playerRig.gaardjieGroup && playerRig.gaardjieArm) {
          playerRig.gaardjieGroup.visible = camMode !== 'cockpit' && phys.vehicleKind === 'taxi';
          let boardingNow = false;
          if (phys.doorOpen) {
            for (let i = 0; i < peds.length; i++) {
              if (peds[i].state !== 'idle') {
                boardingNow = true;
                break;
              }
            }
          }
          // Step cleanly onto the curb beside the front edge of the open doorway (z = 0.58)
          // so passengers walk straight past his beckoning arm into the cabin at z = 0.08
          const stepOutT = smooth01(THREE.MathUtils.clamp((phys.doorProgress - 0.18) / 0.82, 0, 1));
          const targetGX = THREE.MathUtils.lerp(-0.76, -1.18, stepOutT);
          const targetGYPos = THREE.MathUtils.lerp(0.42, 0.02, stepOutT);
          const targetGZ = THREE.MathUtils.lerp(0.40, 0.58, stepOutT);
          const targetYaw = boardingNow
            ? -Math.PI * 0.78 // turn warmly toward approaching commuters
            : THREE.MathUtils.lerp(-Math.PI / 5, -Math.PI * 0.62, stepOutT);

          playerRig.gaardjieGroup.position.x = THREE.MathUtils.damp(playerRig.gaardjieGroup.position.x, targetGX, 7, dt);
          playerRig.gaardjieGroup.position.y = THREE.MathUtils.damp(playerRig.gaardjieGroup.position.y, targetGYPos, 7, dt);
          playerRig.gaardjieGroup.position.z = THREE.MathUtils.damp(playerRig.gaardjieGroup.position.z, targetGZ, 7, dt);
          playerRig.gaardjieGroup.rotation.y = THREE.MathUtils.damp(
            playerRig.gaardjieGroup.rotation.y,
            targetYaw,
            6.5,
            dt
          );

          const gaardjieGuiding = phys.doorOpen || stepOutT > 0.15;
          const gaardjieCalling = phys.nearWaving;

          if (gaardjieGuiding) {
            // Sweeping two-arm "step inside!" guiding gesture
            const sweep = Math.sin(elapsed * (boardingNow ? 6.2 : 5.0));
            const beckon = Math.sin(elapsed * (boardingNow ? 7.6 : 5.8));
            // Right arm sweeps smoothly from the curb inward toward the open sliding doorway
            playerRig.gaardjieArm.rotation.z = THREE.MathUtils.damp(
              playerRig.gaardjieArm.rotation.z,
              boardingNow ? -0.95 - sweep * 0.36 : -1.55 + sweep * 0.32,
              9,
              dt
            );
            playerRig.gaardjieArm.rotation.x = THREE.MathUtils.damp(
              playerRig.gaardjieArm.rotation.x,
              boardingNow ? -0.92 + beckon * 0.22 : -0.42 + beckon * 0.14,
              9,
              dt
            );
            if (playerRig.gaardjieElbow) {
              playerRig.gaardjieElbow.rotation.x = THREE.MathUtils.damp(
                playerRig.gaardjieElbow.rotation.x,
                boardingNow ? -0.95 - Math.max(0, beckon) * 0.48 : -0.68 - sweep * 0.32,
                10,
                dt
              );
            }
            // Left arm reaches slightly back toward the doorway grab rail guiding passengers up the stepwell
            if (playerRig.gaardjieLeftArm) {
              playerRig.gaardjieLeftArm.rotation.z = THREE.MathUtils.damp(
                playerRig.gaardjieLeftArm.rotation.z,
                0.55 + sweep * 0.10,
                8,
                dt
              );
              playerRig.gaardjieLeftArm.rotation.x = THREE.MathUtils.damp(
                playerRig.gaardjieLeftArm.rotation.x,
                boardingNow ? -0.62 : -0.45,
                8,
                dt
              );
            }
            if (playerRig.gaardjieLeftElbow) {
              playerRig.gaardjieLeftElbow.rotation.x = THREE.MathUtils.damp(
                playerRig.gaardjieLeftElbow.rotation.x,
                -0.82,
                8,
                dt
              );
            }
            if (playerRig.gaardjieTorso) {
              playerRig.gaardjieTorso.rotation.x = THREE.MathUtils.damp(
                playerRig.gaardjieTorso.rotation.x,
                boardingNow ? 0.14 : 0.06,
                7,
                dt
              );
            }
            if (playerRig.gaardjieHead) {
              playerRig.gaardjieHead.rotation.x = boardingNow ? 0.12 + Math.sin(elapsed * 5.2) * 0.08 : 0.04;
              playerRig.gaardjieHead.rotation.y = Math.sin(elapsed * 2.4) * (boardingNow ? 0.22 : 0.30);
            }
          } else if (gaardjieCalling) {
            const w = Math.sin(elapsed * 8.0);
            playerRig.gaardjieArm.rotation.z = -1.9 + w * 0.32;
            playerRig.gaardjieArm.rotation.x = -0.18;
            if (playerRig.gaardjieElbow) {
              playerRig.gaardjieElbow.rotation.x = -0.52 - w * 0.34;
            }
          } else {
            playerRig.gaardjieArm.rotation.z = THREE.MathUtils.damp(playerRig.gaardjieArm.rotation.z, -0.18, 8, dt);
            playerRig.gaardjieArm.rotation.x = THREE.MathUtils.damp(playerRig.gaardjieArm.rotation.x, 0, 8, dt);
            if (playerRig.gaardjieElbow) {
              playerRig.gaardjieElbow.rotation.x = THREE.MathUtils.damp(playerRig.gaardjieElbow.rotation.x, -0.15, 8, dt);
            }
            if (playerRig.gaardjieLeftArm) {
              playerRig.gaardjieLeftArm.rotation.z = THREE.MathUtils.damp(playerRig.gaardjieLeftArm.rotation.z, 0.12, 8, dt);
              playerRig.gaardjieLeftArm.rotation.x = THREE.MathUtils.damp(playerRig.gaardjieLeftArm.rotation.x, -0.35, 8, dt);
            }
            if (playerRig.gaardjieLeftElbow) {
              playerRig.gaardjieLeftElbow.rotation.x = THREE.MathUtils.damp(playerRig.gaardjieLeftElbow.rotation.x, -0.45, 8, dt);
            }
            if (playerRig.gaardjieTorso) {
              playerRig.gaardjieTorso.rotation.x = THREE.MathUtils.damp(playerRig.gaardjieTorso.rotation.x, 0, 8, dt);
            }
            if (playerRig.gaardjieHead) {
              playerRig.gaardjieHead.rotation.x = THREE.MathUtils.damp(playerRig.gaardjieHead.rotation.x, 0, 8, dt);
              playerRig.gaardjieHead.rotation.y = THREE.MathUtils.damp(playerRig.gaardjieHead.rotation.y, 0, 8, dt);
            }
          }
        }

        // Steering wheel, dashboard needles, gear stick & patrol firearm mount
        const showCockpitGauges = isInteriorCam;
        playerRig.steeringWheel.visible = showCockpitGauges;
        playerRig.speedNeedle.visible = showCockpitGauges;
        playerRig.rpmNeedle.visible = showCockpitGauges;
        playerRig.gearStick.visible = showCockpitGauges;
        if (playerRig.cabinWeaponRack) {
          const armedShift =
            (phys.role === 'taxi' ||
              phys.role === 'saps' ||
              phys.role === 'metro' ||
              phys.role === 'security' ||
              phys.vehicleKind === 'taxi' ||
              phys.vehicleKind === 'saps' ||
              phys.vehicleKind === 'metro' ||
              phys.vehicleKind === 'security') &&
            Boolean(phys.weaponDrawn);
          playerRig.cabinWeaponRack.visible = armedShift;
          if (playerRig.cabinPistol) playerRig.cabinPistol.visible = armedShift && phys.weaponKind === 'pistol';
          if (playerRig.cabinRifle) playerRig.cabinRifle.visible = armedShift && phys.weaponKind === 'rifle';
        }
        playerRig.steeringWheel.rotation.z = phys.steerAngle * 1.65;
        playerRig.speedNeedle.rotation.z = -1.2 + (speedKmh / Math.max(180, vProfile.maxSpeed)) * 2.4;
        playerRig.rpmNeedle.rotation.z = -1.2 + (phys.rpm / 7200) * 2.4;
        playerRig.gearStick.rotation.x = phys.gear === -1 ? 0.25 : phys.gear % 2 === 1 ? -0.22 : 0.18;

        playerRig.frontWheelPivots.forEach((p) => {
          p.rotation.y = phys.steerAngle * 0.48;
        });
        playerRig.wheels.forEach((w) => {
          const radius = (w.userData.wheelRadius as number) || 0.36;
          w.rotation.x += (phys.speed / radius) * dt;
        });

        playerRig.headlights.forEach((hl) => {
          setLightFlareIntensity(hl, lightsOn, 0.92, 0.12);
        });
        playerRig.headlightSpot.intensity = lightsOn ? THREE.MathUtils.lerp(6.0, 24.0, dusk) : 0;
        playerRig.headlightSpot.target.updateMatrixWorld();
        playerRig.headlightBeams.forEach((beam) => {
          beam.visible = lightsOn;
          (beam.material as THREE.MeshBasicMaterial).opacity = lightsOn ? THREE.MathUtils.lerp(0.12, 0.34, dusk) : 0;
        });
        const brakingNow = brake > 0.1 || handbrake;
        playerRig.brakeLights.forEach((bl) => {
          setLightFlareIntensity(bl, brakingNow, 0.92, 0.16);
        });

        // Turn indicators & hazard lights
        if (phys.indicatorMode !== 'off') {
          phys.indicatorTimer += dt;
          if (phys.indicatorTimer >= 0.42) {
            phys.indicatorTimer -= 0.42;
            phys.indicatorBlinkOn = !phys.indicatorBlinkOn;
            audioEngine.playIndicatorTick(phys.indicatorBlinkOn);
          }
          // Auto-cancel left/right indicator after completing a turn
          if (phys.indicatorMode === 'left') {
            if (phys.steerAngle > 0.35 && speedKmh > 10) {
              phys.indicatorAutoCancelArmed = true;
            } else if (phys.indicatorAutoCancelArmed && Math.abs(phys.steerAngle) < 0.08) {
              phys.indicatorMode = 'off';
              phys.indicatorBlinkOn = false;
              phys.indicatorTimer = 0;
              phys.indicatorAutoCancelArmed = false;
            }
          } else if (phys.indicatorMode === 'right') {
            if (phys.steerAngle < -0.35 && speedKmh > 10) {
              phys.indicatorAutoCancelArmed = true;
            } else if (phys.indicatorAutoCancelArmed && Math.abs(phys.steerAngle) < 0.08) {
              phys.indicatorMode = 'off';
              phys.indicatorBlinkOn = false;
              phys.indicatorTimer = 0;
              phys.indicatorAutoCancelArmed = false;
            }
          }
        } else {
          phys.indicatorBlinkOn = false;
        }
        const leftActive =
          phys.indicatorBlinkOn && (phys.indicatorMode === 'left' || phys.indicatorMode === 'hazard');
        const rightActive =
          phys.indicatorBlinkOn && (phys.indicatorMode === 'right' || phys.indicatorMode === 'hazard');
        playerRig.indicatorLeft?.forEach((il) => {
          setLightFlareIntensity(il, leftActive, 0.96, 0.0);
        });
        playerRig.indicatorRight?.forEach((ir) => {
          setLightFlareIntensity(ir, rightActive, 0.96, 0.0);
        });

        playerRig.wiperLeft.rotation.z = weatherState.wiperAngle;
        playerRig.wiperRight.rotation.z = weatherState.wiperAngle;

        const reds = playerRig.redLights || (playerRig.lightRed ? [playerRig.lightRed] : []);
        const blues = playerRig.blueLights || (playerRig.lightBlue ? [playerRig.lightBlue] : []);
        if (reds.length > 0 || blues.length > 0) {
          const flash = phys.sirenActive && Math.sin(elapsed * 15) > 0;
          reds.forEach((m) => {
            setLightFlareIntensity(m, phys.sirenActive && flash, 0.95, 0.14);
          });
          blues.forEach((m) => {
            setLightFlareIntensity(m, phys.sirenActive && !flash, 0.95, 0.14);
          });
        }
      }

      // 4. Update Traffic Lights (throttled ~3 Hz to cut per-frame material mutations)
      if (elapsed - lastTrafficLightUpdate > 0.35) {
        lastTrafficLightUpdate = elapsed;
        for (const tl of worldRefs.trafficLightMeshes) {
          const cycle = (elapsed + tl.phaseOffset) % 20;
          const isGreen = cycle < 9;
          const isAmber = cycle >= 9 && cycle < 11.5;
          (tl.green.material as THREE.MeshStandardMaterial).emissiveIntensity = isGreen ? 1.6 : 0.08;
          (tl.amber.material as THREE.MeshStandardMaterial).emissiveIntensity = isAmber ? 1.6 : 0.08;
          (tl.red.material as THREE.MeshStandardMaterial).emissiveIntensity = !isGreen && !isAmber ? 1.6 : 0.08;
        }
      }

      // 5. Update AI Traffic (Peak Hour Queues, Red Lights, Road Rage, Tactical Backup, Delivery Escorts, Pursuit)
      if (phys.activeIncident?.kind === 'robbery') {
        const hasBackup = trafficAgents.some(
          (a) => a.kind === 'security' && a.tacticalTask === 'backup_robbery'
        );
        if (!hasBackup) {
          dispatchTacticalBackupForIncident(phys.activeIncident.x, phys.activeIncident.z, 'robbery');
        }
      } else if (phys.activeIncident?.kind === 'protest') {
        const hasBackup = trafficAgents.some(
          (a) => a.kind === 'security' && a.tacticalTask === 'backup_protest'
        );
        if (!hasBackup) {
          dispatchTacticalBackupForIncident(phys.activeIncident.x, phys.activeIncident.z, 'protest');
        }
      }

      let closestSirenDist = 999;
      let closestSirenDoppler = 1.0;
      const peakFactor = isPeak ? 0.72 : 1.0;

      for (let aIdx = 0; aIdx < trafficAgents.length; aIdx++) {
        const agent = trafficAgents[aIdx];
        if (agent.rageTimer > 0) agent.rageTimer -= dt;

        const isPoliceSuspect =
          !phys.onFoot &&
          (phys.vehicleKind === 'saps' || phys.vehicleKind === 'metro') &&
          phys.suspectAgentIdx === aIdx;

        // Assign idle Black Unmarked SAPS Tactical Response units to escort delivery vehicles
        if (
          agent.kind === 'security' &&
          !agent.chasingPlayer &&
          agent.tacticalTask !== 'backup_robbery' &&
          agent.tacticalTask !== 'backup_protest'
        ) {
          const curEscort =
            agent.escortTargetIdx !== undefined ? trafficAgents[agent.escortTargetIdx] : undefined;
          if (!curEscort || curEscort.chasingPlayer) {
            const deliveryIdx = trafficAgents.findIndex(
              (v, vIdx) =>
                (v.rosterId === 'ford-transit-l2h2' || v.kind === 'bakkie') &&
                !v.chasingPlayer &&
                !trafficAgents.some(
                  (other, oIdx) => oIdx !== aIdx && other.escortTargetIdx === vIdx
                )
            );
            if (deliveryIdx >= 0) {
              agent.tacticalTask = 'escort_delivery';
              agent.escortTargetIdx = deliveryIdx;
            } else {
              agent.tacticalTask = 'patrol';
              agent.escortTargetIdx = undefined;
            }
          } else {
            agent.tacticalTask = 'escort_delivery';
          }
        }

        const isTacticalBackup =
          (agent.tacticalTask === 'backup_robbery' || agent.tacticalTask === 'backup_protest') &&
          Boolean(phys.activeIncident);
        const isEscortConvoy =
          agent.kind === 'security' &&
          agent.tacticalTask === 'escort_delivery' &&
          agent.escortTargetIdx !== undefined &&
          Boolean(trafficAgents[agent.escortTargetIdx]);

        // Check red light ahead
        let mustSlow = false;
        if (!isPoliceSuspect && !isTacticalBackup && !isEscortConvoy) {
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
        }

        // Check player proximity for queue / on-foot hailing slowdown / physical collision
        const ax = agent.group.position.x;
        const az = agent.group.position.z;
        const distPlayer = Math.hypot(ax - phys.x, az - phys.z);
        if (distPlayer < (phys.onFoot ? 15.0 : 9.5)) {
          mustSlow = true;
          const minBodyDist = phys.onFoot ? 2.5 : 3.6;
          if (distPlayer < minBodyDist) {
            const dx = phys.x - ax;
            const dz = phys.z - az;
            const d = distPlayer || 0.01;
            const nx = dx / d;
            const nz = dz / d;
            phys.x += nx * (minBodyDist - d);
            phys.z += nz * (minBodyDist - d);
            if (!phys.onFoot) {
              const vn = phys.vx * nx + phys.vz * nz;
              if (vn < 0) {
                const impact = -vn;
                phys.vx -= 1.35 * vn * nx;
                phys.vz -= 1.35 * vn * nz;
                phys.vx *= 0.7;
                phys.vz *= 0.7;
                agent.curSpeed *= 0.25;
                // Transfer real lateral knockback to struck AI vehicle
                const hitX = (phys.x + ax) * 0.5;
                const hitZ = (phys.z + az) * 0.5;
                if (impact > 2.2) {
                  triggerAccidentBurst(hitX, hitZ, 0.78, impact);
                  phys.yawRate += (nx * nfz - nz * nfx) * impact * 0.2;
                  phys.bodyRoll += (nx * nrz - nz * nrx) * Math.min(0.16, impact * 0.015);
                }
                if (impact > 3.5 && phys.collisionCooldown <= 0) {
                  phys.collisionCooldown = 1.0;
                  phys.collisionStrikes = Math.min(5, phys.collisionStrikes + 1);
                  phys.cleanRun = false;
                  phys.health = Math.max(10, phys.health - Math.round(6 + impact * 0.9));
                  phys.suspensionVel = -Math.min(4.0, impact * 0.28);
                  audioEngine.playCollision(impact / 13);
                  audioEngine.playHorn(
                    resolveHornProfile(
                      agent.kind === 'rival-taxi' ? 'taxi' : agent.kind,
                      agent.rosterId
                    )
                  );
                }
              }
              if (totalSpeed > 2) {
                phys.roadRage = Math.min(100, phys.roadRage + 24);
                agent.rageTimer = 4.0;
                if (agent.kind === 'rival-taxi' && (agent.rivalDisabledTimer ?? 0) <= 0) {
                  agent.hostileRival = true;
                  agent.rivalFireCooldown = Math.min(agent.rivalFireCooldown ?? 1.5, 1.2);
                }
                if (elapsed - phys.lastTrafficRageLine > 4.5) {
                  phys.lastTrafficRageLine = elapsed;
                  const rageLine =
                    agent.kind === 'rival-taxi'
                      ? pickRandom(SLANG_VOICE_LINES.taxiViolence)
                      : pickRandom(SLANG_VOICE_LINES.roadRage);
                  propsRef.current.onVoiceToast(
                    agent.kind === 'rival-taxi' ? 'Rival Taxi Driver' : 'Angry Motorist',
                    rageLine,
                    'rage'
                  );
                  audioEngine.speakSlang(rageLine, 'rage');
                }
              }
            }
          }
        }

        // Rival-taxi route war & armed taxi violence (rival vs rival OR hostile rival vs player)
        if (agent.kind === 'rival-taxi') {
          if ((agent.rivalDisabledTimer ?? 0) > 0) {
            agent.rivalDisabledTimer = Math.max(0, (agent.rivalDisabledTimer ?? 0) - dt);
            mustSlow = true;
            if (agent.rivalDisabledTimer <= 0) {
              agent.suspectHp = 100;
              agent.tiresDamaged = 0;
              agent.hostileRival = false;
            }
          } else {
            agent.rivalFireCooldown = Math.max(0, (agent.rivalFireCooldown ?? 0) - dt);

            // Check nearby player taxi near ranks to spark route turf war
            const nearContestedRank = CAPE_TOWN_RANKS.some(
              (r) => Math.hypot(r.x - ax, r.z - az) < 95
            );
            if (
              !agent.hostileRival &&
              phys.role === 'taxi' &&
              !phys.onFoot &&
              distPlayer < 30 &&
              agent.aggressive &&
              nearContestedRank &&
              Math.random() < dt * 0.28
            ) {
              agent.hostileRival = true;
              agent.rageTimer = 9.0;
              agent.rivalFireCooldown = 1.4;
              const turfMsg = pickRandom(SLANG_VOICE_LINES.taxiViolence);
              propsRef.current.onVoiceToast('Taxi Turf War', turfMsg, 'rage');
              audioEngine.speakSlang(turfMsg, 'rage');
            }

            // Hostile rival taxi opens fire on player taxi with 9mm / R5
            if (
              agent.hostileRival &&
              distPlayer < 48 &&
              distPlayer > 4 &&
              agent.rivalFireCooldown <= 0 &&
              !propsRef.current.homeMenuOpen &&
              !phys.gameOver
            ) {
              agent.rivalFireCooldown = 2.8 + Math.random() * 1.4;
              const usesRifle = (aIdx % 3 === 0);
              audioEngine.playGunshot(usesRifle ? 'rifle' : 'pistol');
              triggerGunfirePanic(ax, az);
              const hitPos = tracerGeo.getAttribute('position') as THREE.BufferAttribute;
              hitPos.setXYZ(0, ax, 1.45, az);
              hitPos.setXYZ(1, phys.x, 1.15, phys.z);
              hitPos.needsUpdate = true;
              tracerLine.visible = true;
              muzzleFlashMesh.position.set(ax, 1.45, az);
              muzzleFlashMesh.visible = true;
              impactSparkMesh.position.set(phys.x, 1.15, phys.z);
              impactSparkMesh.visible = true;
              muzzleFlashTimer = 0.08;
              if (!phys.onFoot) {
                phys.health = Math.max(12, phys.health - (usesRifle ? 5 : 3));
              }
            } else if (agent.rivalFireCooldown <= 0 && distPlayer < 95 && !propsRef.current.homeMenuOpen) {
              // Rival taxi vs other rival taxi shootout on roads/ranks
              const otherRival = trafficAgents.find(
                (o, oIdx) =>
                  oIdx !== aIdx &&
                  o.kind === 'rival-taxi' &&
                  (o.rivalDisabledTimer ?? 0) <= 0 &&
                  Math.hypot(o.group.position.x - ax, o.group.position.z - az) < 34
              );
              if (otherRival && Math.random() < dt * 0.45) {
                agent.rivalFireCooldown = 4.2 + Math.random() * 2.5;
                agent.rageTimer = 4.5;
                otherRival.rageTimer = 4.5;
                audioEngine.playGunshot(aIdx % 2 === 0 ? 'pistol' : 'rifle');
                audioEngine.playHorn('minibus');
                triggerGunfirePanic(ax, az);
                const hitPos = tracerGeo.getAttribute('position') as THREE.BufferAttribute;
                hitPos.setXYZ(0, ax, 1.45, az);
                hitPos.setXYZ(1, otherRival.group.position.x, 1.15, otherRival.group.position.z);
                hitPos.needsUpdate = true;
                tracerLine.visible = true;
                muzzleFlashMesh.position.set(ax, 1.45, az);
                muzzleFlashMesh.visible = true;
                impactSparkMesh.position.set(otherRival.group.position.x, 1.15, otherRival.group.position.z);
                impactSparkMesh.visible = true;
                muzzleFlashTimer = 0.08;
                if (distPlayer < 55 && elapsed - phys.lastTrafficRageLine > 6.5) {
                  phys.lastTrafficRageLine = elapsed;
                  const clashLine = pickRandom(SLANG_VOICE_LINES.taxiViolence);
                  propsRef.current.onVoiceToast('Taxi Violence Alert', clashLine, 'rage');
                }
              }
            }
          }
        }

        // Suspect flees faster; other traffic yields when player has active siren
        let targetV = mustSlow ? 0 : agent.baseSpeed * peakFactor;
        if ((agent.rivalDisabledTimer ?? 0) > 0) {
          targetV = 0;
        } else if (isPoliceSuspect) {
          agent.rageTimer = 1.0;
          targetV = mustSlow ? 4 : agent.baseSpeed * 1.42;
        } else if (!phys.onFoot && phys.sirenActive && distPlayer < 24 && !isTacticalBackup) {
          targetV *= 0.25;
        } else if (agent.aggressive && !mustSlow && isPeak) {
          targetV *= 1.18;
        }

        if (
          (phys.policeChase && (agent.kind === 'saps' || agent.kind === 'metro')) ||
          ((agent.kind === 'security' || agent.kind === 'saps') && isTacticalBackup) ||
          agent.kind === 'ambulance'
        ) {
          if (distPlayer < 95 && distPlayer < closestSirenDist) {
            closestSirenDist = distPlayer;
            // Compute Doppler shift from relative closing/receding speed along line of sight
            const rdx = phys.x - agent.group.position.x;
            const rdz = phys.z - agent.group.position.z;
            const rLen = Math.max(1, Math.hypot(rdx, rdz));
            const freeHeading =
              agent.chasingPlayer && agent.chaseHeading !== undefined
                ? agent.chaseHeading
                : agent.navX !== undefined && agent.navHeading !== undefined
                  ? agent.navHeading
                  : undefined;
            const avx =
              freeHeading !== undefined
                ? Math.sin(freeHeading) * agent.curSpeed
                : agent.axis === 'x'
                  ? agent.dir * agent.curSpeed
                  : 0;
            const avz =
              freeHeading !== undefined
                ? Math.cos(freeHeading) * agent.curSpeed
                : agent.axis === 'z'
                  ? agent.dir * agent.curSpeed
                  : 0;
            const approachSpeed = ((avx - phys.vx) * rdx + (avz - phys.vz) * rdz) / rLen;
            closestSirenDoppler = THREE.MathUtils.clamp(1 + approachSpeed / 195, 0.9, 1.1);
          }
        }

        let swerve = 0;
        if (agent.chasingPlayer && phys.policeChase && phys.role === 'taxi') {
          if (agent.chaseX === undefined) agent.chaseX = agent.group.position.x;
          if (agent.chaseZ === undefined) agent.chaseZ = agent.group.position.z;
          if (agent.chaseHeading === undefined) agent.chaseHeading = agent.group.rotation.y;

          const toPlayerX = phys.x - agent.chaseX;
          const toPlayerZ = phys.z - agent.chaseZ;
          const targetHeading = Math.atan2(toPlayerX, toPlayerZ);

          let diff = targetHeading - agent.chaseHeading;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          agent.chaseHeading += THREE.MathUtils.clamp(diff, -2.6 * dt, 2.6 * dt);

          const chaseSpeed = 22.5; // ~81 km/h pursuit intercept speed
          agent.curSpeed = chaseSpeed;
          agent.chaseX += Math.sin(agent.chaseHeading) * chaseSpeed * dt;
          agent.chaseZ += Math.cos(agent.chaseHeading) * chaseSpeed * dt;

          agent.group.position.set(agent.chaseX, 0, agent.chaseZ);
          agent.group.rotation.y = agent.chaseHeading;
        } else if (isTacticalBackup && phys.activeIncident) {
          if (agent.navX === undefined) agent.navX = agent.group.position.x;
          if (agent.navZ === undefined) agent.navZ = agent.group.position.z;
          if (agent.navHeading === undefined) agent.navHeading = agent.group.rotation.y;

          const pAngle = (aIdx % 6) * 1.05 + 0.45;
          const standOff = agent.kind === 'security' ? 12.8 : 15.2;
          const goalX = phys.activeIncident.x + Math.sin(pAngle) * standOff;
          const goalZ = phys.activeIncident.z + Math.cos(pAngle) * standOff;
          const dxGoal = goalX - agent.navX;
          const dzGoal = goalZ - agent.navZ;
          const dGoal = Math.hypot(dxGoal, dzGoal);

          if (dGoal > 1.9) {
            const desiredH = Math.atan2(dxGoal, dzGoal);
            let diff = desiredH - agent.navHeading;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            agent.navHeading += THREE.MathUtils.clamp(diff, -2.9 * dt, 2.9 * dt);
            const rushSpeed = dGoal > 24 ? 22.5 : THREE.MathUtils.clamp(dGoal * 1.25, 3.2, 15.0);
            agent.curSpeed = THREE.MathUtils.damp(agent.curSpeed, rushSpeed, 6, dt);
            agent.navX += Math.sin(agent.navHeading) * agent.curSpeed * dt;
            agent.navZ += Math.cos(agent.navHeading) * agent.curSpeed * dt;
          } else {
            agent.curSpeed = THREE.MathUtils.damp(agent.curSpeed, 0, 8, dt);
            const faceH = Math.atan2(
              phys.activeIncident.x - agent.navX,
              phys.activeIncident.z - agent.navZ
            );
            let diff = faceH - agent.navHeading;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            agent.navHeading += THREE.MathUtils.clamp(diff, -2.0 * dt, 2.0 * dt);
          }
          agent.group.position.set(agent.navX, 0, agent.navZ);
          agent.group.rotation.y = agent.navHeading;

          // Black Unmarked SAPS Tactical Response unit provides suppression cover fire at armed robberies
          if (
            agent.kind === 'security' &&
            agent.tacticalTask === 'backup_robbery' &&
            phys.activeIncident.kind === 'robbery' &&
            phys.activeIncident.arrived &&
            dGoal < 16 &&
            activeIncidentRig &&
            !propsRef.current.homeMenuOpen &&
            !phys.gameOver
          ) {
            agent.suppressionCooldown = (agent.suppressionCooldown ?? 2.0) - dt;
            if (agent.suppressionCooldown <= 0) {
              agent.suppressionCooldown = 2.8 + Math.random() * 1.6;
              const liveSuspect = activeIncidentRig.suspects.find(
                (s) => !s.neutralized && Math.hypot(s.x - agent.navX!, s.z - agent.navZ!) < 46
              );
              if (liveSuspect) {
                audioEngine.playGunshot('rifle');
                liveSuspect.hp -= 12;
                if (liveSuspect.hp <= 0 && !liveSuspect.neutralized) {
                  liveSuspect.neutralized = true;
                  liveSuspect.rig.group.rotation.x = -Math.PI / 2;
                  liveSuspect.rig.group.position.y = 0.16;
                  const rem = activeIncidentRig.suspects.filter((x) => !x.neutralized).length;
                  phys.activeIncident.suspectsRemaining = rem;
                  phys.activeIncident.progress = Math.round(
                    ((phys.activeIncident.suspectsTotal - rem) /
                      Math.max(1, phys.activeIncident.suspectsTotal)) *
                      100
                  );
                  propsRef.current.onVoiceToast(
                    'SAPS Tactical Backup',
                    rem > 0
                      ? 'Suspect neutralized by Tactical Response cover fire!'
                      : 'All armed suspects neutralized by SAPS & Tactical Response!',
                    'police'
                  );
                  if (rem === 0) {
                    const reward = phys.activeIncident.reward;
                    phys.jobsCompleted += 1;
                    propsRef.current.onEarnMoney(reward, phys.activeIncident.title);
                    triggerGameOverState(
                      'job_complete',
                      'Robbery Stopped',
                      `SAPS & Tactical Response neutralized all armed suspects at ${phys.activeIncident.locationName}.`,
                      reward
                    );
                  }
                }
              }
            }
          }
        } else if (isEscortConvoy && agent.escortTargetIdx !== undefined) {
          const van = trafficAgents[agent.escortTargetIdx];
          const vRot = van.group.rotation.y;
          const trailX = van.group.position.x - Math.sin(vRot) * 10.5;
          const trailZ = van.group.position.z - Math.cos(vRot) * 10.5;
          if (agent.navX === undefined || Math.hypot(trailX - agent.navX, trailZ - (agent.navZ ?? 0)) > 95) {
            agent.navX = trailX;
            agent.navZ = trailZ;
            agent.navHeading = vRot;
          }
          if (agent.navHeading === undefined) agent.navHeading = vRot;
          const dxTrail = trailX - agent.navX;
          const dzTrail = trailZ - agent.navZ!;
          const dTrail = Math.hypot(dxTrail, dzTrail);
          const desiredH = dTrail > 2.2 ? Math.atan2(dxTrail, dzTrail) : vRot;
          let diff = desiredH - agent.navHeading;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          agent.navHeading += THREE.MathUtils.clamp(diff, -2.8 * dt, 2.8 * dt);

          const escortSpeed = Math.max(
            0,
            van.curSpeed + THREE.MathUtils.clamp((dTrail - 2.0) * 1.15, -3.5, 9.0)
          );
          agent.curSpeed = THREE.MathUtils.damp(agent.curSpeed, mustSlow ? 0 : escortSpeed, 6, dt);
          agent.navX += Math.sin(agent.navHeading) * agent.curSpeed * dt;
          agent.navZ! += Math.cos(agent.navHeading) * agent.curSpeed * dt;
          agent.group.position.set(agent.navX, 0, agent.navZ!);
          agent.group.rotation.y = agent.navHeading;
        } else {
          if (agent.navX !== undefined) {
            agent.navX = undefined;
            agent.navZ = undefined;
            agent.navHeading = undefined;
          }
          agent.curSpeed = THREE.MathUtils.damp(agent.curSpeed, targetV, phys.onFoot && mustSlow ? 12 : 4.5, dt);
          agent.posAlong += agent.curSpeed * agent.dir * dt;
          const minBound = agent.axis === 'x' ? -585 : -550;
          const maxBound = agent.axis === 'x' ? 585 : 570;
          if (agent.posAlong > maxBound) agent.posAlong = minBound;
          if (agent.posAlong < minBound) agent.posAlong = maxBound;

          swerve = agent.aggressive && agent.rageTimer > 0 ? Math.sin(elapsed * 8) * 1.4 : 0;
          if (agent.axis === 'x') {
            agent.group.position.set(agent.posAlong, 0, agent.laneCoord + swerve);
            agent.group.rotation.y = agent.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            agent.group.position.set(agent.laneCoord + swerve, 0, agent.posAlong);
            agent.group.rotation.y = agent.dir === 1 ? 0 : Math.PI;
          }
        }

        const inDrawDist = distPlayer < quality.trafficCullDist;
        if (agent.group.visible !== inDrawDist) {
          agent.group.visible = inDrawDist;
        }

        if (isPoliceSuspect) {
          phys.jobTargetX = agent.group.position.x;
          phys.jobTargetZ = agent.group.position.z;
          phys.jobTargetName = getDistrictName(phys.jobTargetX, phys.jobTargetZ);
        }

        if (inDrawDist && distPlayer < 95) {
          const aiSteer = swerve !== 0 ? Math.cos(elapsed * 8) * 0.22 : 0;
          agent.frontWheelPivots.forEach((p) => {
            p.rotation.y = aiSteer;
          });
          agent.wheels.forEach((w) => {
            const radius = (w.userData.wheelRadius as number) || 0.36;
            w.rotation.x += (agent.curSpeed / radius) * dt;
          });

          if (agent.rigEmergency) {
            const isUnmarkedUnit =
              agent.kind === 'security' ||
              agent.rosterId === 'trt-chevrolet-trailblazer' ||
              agent.rosterId === 'trt-suburban-cruiser' ||
              agent.rosterId === 'wc-traffic-unmarked-gti' ||
              agent.rosterId === 'saps-detective-nissan-4x4';
            const strobeActive =
              !isUnmarkedUnit ||
              phys.policeChase ||
              agent.chasingPlayer ||
              isTacticalBackup ||
              isEscortConvoy ||
              Math.floor(elapsed / 4) % 2 === 0;
            const flash = strobeActive && Math.sin(elapsed * 14) > 0;
            const dimFloor = isUnmarkedUnit ? 0.02 : 0.14;
            const reds = (agent.rigEmergency.redLights || [agent.rigEmergency.lightRed]).filter(Boolean);
            const blues = (agent.rigEmergency.blueLights || [agent.rigEmergency.lightBlue]).filter(Boolean);
            reds.forEach((m) => {
              if (m) setLightFlareIntensity(m, strobeActive && flash, 0.92, dimFloor);
            });
            blues.forEach((m) => {
              if (m) setLightFlareIntensity(m, strobeActive && !flash, 0.92, dimFloor);
            });
          }
        }
      }

      // Check police chase proximity to player and calculate bustProgress
      if (phys.policeChase && phys.role === 'taxi' && !phys.gameOver) {
        const chasingUnits = trafficAgents.filter((a) => a.chasingPlayer);
        let minChaseDist = 999;
        chasingUnits.forEach((u) => {
          const d = Math.hypot(u.group.position.x - phys.x, u.group.position.z - phys.z);
          if (d < minChaseDist) minChaseDist = d;
        });

        const playerSpeedKmh = Math.hypot(phys.vx, phys.vz) * 3.6;
        const isPinned = minChaseDist < 6.8;
        const isCornered = minChaseDist < 11.0 && playerSpeedKmh < 28;

        if (isPinned || isCornered) {
          phys.bustProgress = Math.min(100, phys.bustProgress + dt * (isPinned ? 65 : 45));
          if (phys.bustProgress >= 100) {
            triggerGameOverState(
              'busted',
              'BUSTED!',
              'Cape Town SAPS & Metro Police stopped and arrested you.'
            );
          }
        } else if (minChaseDist > 140) {
          phys.escapeTimer += dt;
          if (phys.escapeTimer > 6.0) {
            actionsRef.current?.clearPoliceChase();
            propsRef.current.onVoiceToast('Dispatch', 'You lost the police! Stay low.', 'gaardjie');
          }
        } else {
          phys.bustProgress = Math.max(0, phys.bustProgress - dt * 16);
          phys.escapeTimer = 0;
        }
      } else {
        phys.bustProgress = 0;
      }

      // 5a. Pulse SAPS Roadblock Patrol Lightbars & Animate Roadblock Officers
      const rbFlash = Math.sin(elapsed * 15) > 0;
      for (const unit of worldRefs.roadblockUnits) {
        const dRb = Math.hypot(unit.x - phys.x, unit.z - phys.z);
        const vis = dRb < quality.trafficCullDist;
        if (unit.rig.group.visible !== vis) unit.rig.group.visible = vis;
        if (vis) {
          const reds = (unit.rig.redLights || [unit.rig.lightRed]).filter(Boolean);
          const blues = (unit.rig.blueLights || [unit.rig.lightBlue]).filter(Boolean);
          reds.forEach((m) => {
            if (m) setLightFlareIntensity(m, rbFlash, 0.94, 0.15);
          });
          blues.forEach((m) => {
            if (m) setLightFlareIntensity(m, !rbFlash, 0.94, 0.15);
          });
        }
      }
      for (const off of worldRefs.roadblockOfficers) {
        const dOff = Math.hypot(off.x - phys.x, off.z - phys.z);
        const vis = dOff < quality.pedCullDist;
        if (off.rig.group.visible !== vis) off.rig.group.visible = vis;
        if (vis) {
          if (dOff < 28) {
            // Officer signals passing traffic cleanly
            const sig = Math.sin(elapsed * 4.5 + off.phase);
            off.rig.rightShoulder.rotation.set(-0.65, 0, -1.25 + sig * 0.25);
            off.rig.rightElbow.rotation.set(-0.85 - sig * 0.3, 0, 0);
          } else {
            resetHumanPose(off.rig, dt);
          }
        }
      }

      // Distance-cull parked fleet & world parked vehicles for low-end mobile GPUs
      for (let i = 0; i < parkedVehicles.length; i++) {
        const pv = parkedVehicles[i];
        const vis = Math.hypot(pv.x - phys.x, pv.z - phys.z) < quality.parkedCullDist;
        if (pv.rig.group.visible !== vis) pv.rig.group.visible = vis;
      }
      for (let i = 0; i < worldRefs.parkedSpots.length; i++) {
        const sp = worldRefs.parkedSpots[i];
        const vis = Math.hypot(sp.x - phys.x, sp.z - phys.z) < quality.parkedCullDist;
        if (sp.mesh.visible !== vis) sp.mesh.visible = vis;
      }

      phys.roadRage = Math.max(0, phys.roadRage - 3.5 * dt);

      // 5b. Nearby Vehicle Detection when On Foot
      if (phys.onFoot) {
        let bestLabel: string | null = null;
        let bestHint: string | null = null;
        let bestDist = 7.2;
        let anyDist = Infinity;
        for (const pv of parkedVehicles) {
          const d = Math.hypot(pv.x - phys.x, pv.z - phys.z);
          if (d < anyDist) anyDist = d;
          if (d < bestDist) {
            bestDist = d;
            bestLabel = pv.label;
            bestHint = getVehicleProfile(pv.kind, spec).jobHint;
          }
        }
        for (const sp of worldRefs.parkedSpots) {
          const d = Math.hypot(sp.x - phys.x, sp.z - phys.z);
          if (d < anyDist) anyDist = d;
          if (d < bestDist) {
            bestDist = d;
            const prof = getVehicleProfile(sp.kind, spec);
            bestLabel = prof.label;
            bestHint = prof.jobHint;
          }
        }
        for (const ag of trafficAgents) {
          const d = Math.hypot(ag.group.position.x - phys.x, ag.group.position.z - phys.z);
          if (d < anyDist) anyDist = d;
          if (d < bestDist) {
            bestDist = d;
            const mappedKind: DrivableVehicleKind = ag.kind === 'rival-taxi' ? 'taxi' : ag.kind;
            const prof = getVehicleProfile(mappedKind, spec);
            bestLabel = prof.label;
            bestHint = prof.jobHint;
          }
        }
        phys.nearbyVehicleLabel = bestLabel;
        phys.nearbyVehicleJobHint = bestHint;
        phys.nearestVehicleDist = Number.isFinite(anyDist) ? Math.round(anyDist) : null;
      } else {
        phys.nearbyVehicleLabel = null;
        phys.nearbyVehicleJobHint = null;
        phys.nearestVehicleDist = null;
      }

      // 6. Pedestrians, Commuter Hailing & Climbing-Into-Minibus Boarding Sequence
      let nearWaving = false;
      const canBoardPeds = !phys.onFoot && (phys.vehicleKind === 'taxi' || phys.vehicleKind === 'sedan');
      const maxSeatCap = phys.vehicleKind === 'sedan' ? 1 : vProfile.capacity;

      const doorLocalX = playerRig?.doorTargetLocal.x ?? -1.08;
      const doorLocalZ = playerRig?.doorTargetLocal.z ?? 0.08;
      const doorWorldX = phys.x + nrx * doorLocalX + nfx * doorLocalZ;
      const doorWorldZ = phys.z + nrz * doorLocalX + nfz * doorLocalZ;
      const cabinWorldX = phys.x + nrx * -0.34 + nfx * doorLocalZ;
      const cabinWorldZ = phys.z + nrz * -0.34 + nfz * doorLocalZ;

      let activeBoarders = 0;
      for (const p of peds) {
        if (p.state === 'walking_to_door' || p.state === 'climbing_in') activeBoarders++;
      }

      for (const ped of peds) {
        if (ped.boardedCooldown > 0) {
          ped.boardedCooldown -= dt;
          ped.rig.group.visible = false;
          continue;
        }

        const dist = Math.hypot(ped.x - phys.x, ped.z - phys.z);
        const isPanicState = ped.state === 'panic_flee' || ped.state === 'panic_crouch';
        const pedVisible =
          ped.state === 'walking_to_door' ||
          ped.state === 'climbing_in' ||
          (isPanicState && dist < quality.pedCullDist + 25) ||
          dist < quality.pedCullDist;
        if (ped.rig.group.visible !== pedVisible) {
          ped.rig.group.visible = pedVisible;
        }

        if (ped.state === 'panic_crouch') {
          ped.panicTimer -= dt;
          if (ped.panicTimer <= 0) {
            ped.state = ped.homeState;
            ped.rig.bodyRoot.position.y = 0;
            resetHumanPose(ped.rig, dt);
          } else if (pedVisible) {
            ped.rig.group.position.set(ped.x, 0, ped.z);
            animateHumanPanicCrouch(ped.rig, elapsed, ped.walkPhase);
          }
          continue;
        }

        if (ped.state === 'panic_flee') {
          ped.panicTimer -= dt;
          if (ped.panicTimer <= 0) {
            ped.state = ped.homeState;
            ped.rig.bodyRoot.position.y = 0;
            if (ped.homeState === 'idle') {
              ped.baseX = ped.x;
              ped.baseZ = ped.z;
            }
            resetHumanPose(ped.rig, dt);
          } else {
            let nx = ped.x + ped.panicVx * dt;
            let nz = ped.z + ped.panicVz * dt;
            for (const col of worldRefs.colliders) {
              if (col.kind !== 'building') continue;
              const rx = nx - col.x;
              const rz = nz - col.z;
              const ox = col.halfW + 0.55 - Math.abs(rx);
              const oz = col.halfD + 0.55 - Math.abs(rz);
              if (ox > 0 && oz > 0) {
                if (ox < oz) nx += rx >= 0 ? ox : -ox;
                else nz += rz >= 0 ? oz : -oz;
              }
            }
            ped.x = THREE.MathUtils.clamp(nx, -WORLD_HALF_SIZE + 20, WORLD_HALF_SIZE - 20);
            ped.z = THREE.MathUtils.clamp(nz, -WORLD_HALF_SIZE + 20, WORLD_HALF_SIZE - 20);
            ped.walkPhase += dt * 13.2;
            if (pedVisible) {
              ped.rig.group.position.set(ped.x, 0, ped.z);
              ped.rig.group.rotation.y = Math.atan2(ped.panicVx, ped.panicVz);
              animateHumanSprint(ped.rig, ped.walkPhase, ped.rig.ageGroup !== 'youth');
            }
          }
          continue;
        }

        if (ped.state === 'shop_group') {
          if (pedVisible) {
            const speed = ped.patrolSpeed ?? 1.4;
            const span = ped.patrolSpan ?? 10.5;
            const phase = elapsed * (speed / span) + (ped.groupPhase ?? 0);
            const osc = Math.sin(phase);
            const velSign = Math.cos(phase) >= 0 ? 1 : -1;
            const leaderOff = ped.groupLeaderOffset ?? 0;
            const lateralOff = ped.groupLateralOffset ?? 0;
            const along = osc * span + leaderOff * velSign;

            if (ped.patrolAxis === 'z') {
              ped.x = ped.baseX + lateralOff;
              ped.z = ped.baseZ + along;
              ped.rig.group.rotation.y = velSign > 0 ? 0 : Math.PI;
            } else {
              ped.x = ped.baseX + along;
              ped.z = ped.baseZ + lateralOff;
              ped.rig.group.rotation.y = velSign > 0 ? Math.PI / 2 : -Math.PI / 2;
            }
            ped.walkPhase += dt * 4.2;
            ped.rig.group.position.set(ped.x, 0, ped.z);
            animateHumanWalk(ped.rig, ped.walkPhase, 0.85);
          }
          continue;
        }

        if (ped.state === 'walking_to_door') {
          ped.stateTimer += dt;
          if (!canBoardPeds || Math.abs(phys.speed) > 4.2 || phys.passengers >= maxSeatCap || ped.stateTimer > 5.0) {
            ped.state = ped.homeState;
            ped.stateTimer = 0;
            activeBoarders = Math.max(0, activeBoarders - 1);
            resetHumanPose(ped.rig, dt);
          } else {
            if (phys.vehicleKind === 'taxi') {
              phys.doorOpen = true;
              phys.doorTimer = Math.max(phys.doorTimer, 1.8);
            }
            const dxDoor = doorWorldX - ped.x;
            const dzDoor = doorWorldZ - ped.z;
            const distDoor = Math.hypot(dxDoor, dzDoor);
            if (distDoor < 0.55) {
              ped.state = 'climbing_in';
              ped.stateTimer = 0;
              if (phys.vehicleKind === 'taxi' && !phys.doorOpen) {
                audioEngine.playDoorSlide(true);
              }
            } else {
              const stepDist = Math.min(distDoor, 3.5 * dt);
              ped.x += (dxDoor / distDoor) * stepDist;
              ped.z += (dzDoor / distDoor) * stepDist;
              ped.walkPhase += dt * 8.4;
              ped.rig.group.position.set(ped.x, 0, ped.z);
              ped.rig.group.rotation.y = Math.atan2(dxDoor, dzDoor);
              animateHumanWalk(ped.rig, ped.walkPhase, 1.05);
            }
          }
          continue;
        }

        if (ped.state === 'climbing_in') {
          ped.stateTimer += dt;
          const climbDur = 0.72;
          const p = Math.min(1, ped.stateTimer / climbDur);
          if (phys.vehicleKind === 'taxi') {
            phys.doorOpen = true;
            phys.doorTimer = Math.max(phys.doorTimer, 1.2);
          }

          // Smoothly step up onto the stepwell and duck into the minibus cabin doorway
          const cx = THREE.MathUtils.lerp(doorWorldX, cabinWorldX, p);
          const cz = THREE.MathUtils.lerp(doorWorldZ, cabinWorldZ, p);
          const cy = Math.sin(p * Math.PI * 0.72) * 0.46;
          ped.rig.group.position.set(cx, cy, cz);
          ped.rig.group.rotation.y = phys.heading + Math.PI / 2;

          // Knee-lift climb & doorway duck animation
          const lift1 = Math.sin(Math.min(1, p * 2) * Math.PI);
          const lift2 = Math.sin(Math.max(0, Math.min(1, (p - 0.35) * 2)) * Math.PI);
          ped.rig.rightHip.rotation.x = -0.95 * lift1;
          ped.rig.rightKnee.rotation.x = 1.25 * lift1;
          ped.rig.leftHip.rotation.x = -0.82 * lift2;
          ped.rig.leftKnee.rotation.x = 1.12 * lift2;

          // Grab doorframe rail with left hand & duck head/torso smoothly
          ped.rig.leftShoulder.rotation.set(-0.9, 0, 0.12);
          ped.rig.leftElbow.rotation.set(-0.72, 0, 0);
          ped.rig.rightShoulder.rotation.set(-0.35, 0, -0.15);
          ped.rig.rightElbow.rotation.set(-0.45, 0, 0);
          const duck = Math.sin(p * Math.PI);
          ped.rig.torso.rotation.x = 0.46 * duck;
          ped.rig.head.rotation.x = 0.34 * duck;

          if (p >= 1) {
            if (canBoardPeds && phys.passengers < maxSeatCap) {
              phys.passengers += 1;
              const destRank = CAPE_TOWN_RANKS[ped.destinationRankIdx];
              phys.activeDestination = destRank;
              if (phys.vehicleKind === 'sedan') {
                phys.jobStage = 'dropoff';
                phys.jobTargetX = destRank.plazaX;
                phys.jobTargetZ = destRank.plazaZ;
                phys.jobTargetName = destRank.name;
                phys.cleanRun = true;
                audioEngine.playFareCollect();
                propsRef.current.onEarnMoney(40, `VIP Pickup -> ${destRank.name}`);
                propsRef.current.onVoiceToast(
                  'VIP Rider',
                  `Molo driver! Take me smoothly to ${destRank.name} (+R40 flagfall)!`,
                  'passenger'
                );
              } else {
                const fare = destRank.fareBase + Math.floor(Math.random() * 6);
                audioEngine.playFareCollect();
                propsRef.current.onEarnMoney(fare, `Fare -> ${destRank.name}`);
                const line = pickRandom(SLANG_VOICE_LINES.pickup);
                propsRef.current.onVoiceToast('Gaardjie', `${line} (+R${fare})`, 'gaardjie');
                audioEngine.speakSlang(line, 'gaardjie');
              }
            }
            ped.state = ped.homeState;
            ped.stateTimer = 0;
            ped.boardedCooldown = 22;
            ped.x = ped.baseX;
            ped.z = ped.baseZ;
            ped.rig.group.position.set(ped.baseX, 0, ped.baseZ);
            ped.rig.bodyRoot.position.y = 0;
            ped.rig.torso.rotation.set(0, 0, 0);
            ped.rig.head.rotation.set(0, 0, 0);
            ped.rig.group.visible = false;
            activeBoarders = Math.max(0, activeBoarders - 1);
            if (activeBoarders === 0) {
              phys.doorTimer = Math.max(phys.doorTimer, 1.1);
            }
          }
          continue;
        }

        // Idle / Hailing commuters on sidewalks & ranks
        if (ped.canHail && (dist < 42 || (phys.honkingTimer > 0 && dist < 58))) {
          ped.waving = true;
        }
        if (canBoardPeds && ped.canHail && dist < 13.5 && ped.waving) {
          nearWaving = true;
          if (
            Math.abs(phys.speed) < 3.4 &&
            phys.passengers + activeBoarders < maxSeatCap &&
            activeBoarders < 2 &&
            (phys.doorOpen || dist < 11.2)
          ) {
            ped.state = 'walking_to_door';
            ped.stateTimer = 0;
            activeBoarders++;
            if (phys.vehicleKind === 'taxi') {
              phys.doorOpen = true;
              phys.doorTimer = Math.max(phys.doorTimer, 4.2);
              audioEngine.playDoorSlide();
            }
          }
        }

        // Animate waving arm toward taxi or natural sidewalk walking stride only when visible
        if (pedVisible) {
          if (ped.waving) {
            ped.rig.group.lookAt(phys.x, 0, phys.z);
            animateHumanWave(ped.rig, elapsed, ped.walkPhase);
          } else {
            ped.walkPhase += dt * 3.8;
            const prevX = ped.x;
            ped.x = ped.baseX + Math.sin(ped.walkPhase * 0.25) * 2.5;
            ped.rig.group.position.set(ped.x, 0, ped.z);
            ped.rig.group.rotation.y = ped.x >= prevX ? Math.PI / 2 : -Math.PI / 2;
            animateHumanWalk(ped.rig, ped.walkPhase, 0.78);
          }
        }
      }
      phys.nearWaving = nearWaving;

      const nearestRankInfo = getNearestRank(phys.x, phys.z);

      // Taxi Rank Drop-Off
      if (!phys.onFoot && phys.vehicleKind === 'taxi' && nearestRankInfo.dist < 12 && Math.abs(phys.speed) < 3.5 && phys.passengers > 0) {
        const dropped = phys.passengers;
        const bonus = dropped * 12;
        phys.passengers = 0;
        phys.jobsCompleted += 1;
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
        audioEngine.speakSlang(line, 'gaardjie');
      }

      // Sedan VIP E-Hailing Drop-Off
      if (!phys.onFoot && phys.vehicleKind === 'sedan' && phys.passengers > 0 && phys.jobStage === 'dropoff') {
        const distDest = Math.hypot(phys.x - phys.jobTargetX, phys.z - phys.jobTargetZ);
        if (distDest < 15 && Math.abs(phys.speed) < 4.5) {
          const tip = phys.cleanRun ? 80 : 0;
          const totalPay = 240 + tip;
          phys.passengers = 0;
          phys.jobsCompleted += 1;
          audioEngine.playFareCollect();
          propsRef.current.onEarnMoney(totalPay, `VIP Trip (${phys.jobTargetName})`);
          propsRef.current.onVoiceToast(
            'VIP Rider',
            `Smooth ride! +R240 fare${tip > 0 ? ` & +R${tip} tip` : ''}!`,
            'passenger'
          );
          assignJobForVehicle('sedan');
        }
      }

      // Active Incident Scene Handling (Robbery, Accident, Pursuit)
      if (phys.activeIncident) {
        const dInc = Math.hypot(phys.activeIncident.x - phys.x, phys.activeIncident.z - phys.z);
        if (dInc < 42 && !phys.activeIncident.arrived) {
          phys.activeIncident.arrived = true;
          propsRef.current.onVoiceToast(
            'Dispatch',
            `On scene at ${phys.activeIncident.locationName}!`,
            'police'
          );
        }

        // Accident scene resolution (SAPS / Metro)
        if (phys.activeIncident.kind === 'accident' && (phys.vehicleKind === 'saps' || phys.vehicleKind === 'metro')) {
          if (dInc < 16 && totalSpeed < 7.5) {
            phys.activeIncident.progress = Math.min(100, phys.activeIncident.progress + dt * 42);
            if (phys.activeIncident.progress >= 100) {
              const reward = phys.activeIncident.reward;
              phys.jobsCompleted += 1;
              audioEngine.playFareCollect();
              propsRef.current.onEarnMoney(reward, phys.activeIncident.title);
              triggerGameOverState(
                'job_complete',
                'Accident Scene Secured',
                `Crash site at ${phys.activeIncident.locationName} cleared and traffic flow restored.`,
                reward
              );
            }
          }
        }

        // Protest dispersal & barricade clearance (SAPS / Metro / SAPS Tactical Response)
        if (
          phys.activeIncident.kind === 'protest' &&
          (phys.vehicleKind === 'saps' || phys.vehicleKind === 'metro' || phys.vehicleKind === 'security')
        ) {
          if (dInc < 22 && totalSpeed < 10) {
            activeIncidentRig?.protesters?.forEach((p) => {
              p.dispersed = true;
            });
            phys.activeIncident.progress = Math.min(100, phys.activeIncident.progress + dt * 28);
            if (phys.activeIncident.progress >= 100) {
              const reward = phys.activeIncident.reward;
              phys.jobsCompleted += 1;
              audioEngine.playFareCollect();
              propsRef.current.onEarnMoney(reward, phys.activeIncident.title);
              triggerGameOverState(
                'job_complete',
                'Protest Dispersed',
                `Public order restored at ${phys.activeIncident.locationName} with Tactical Response backup.`,
                reward
              );
            }
          }
        }

        // Delivery vehicle escort mission (SAPS Tactical Response)
        if (
          !phys.onFoot &&
          phys.vehicleKind === 'security' &&
          phys.activeIncident.kind === 'escort' &&
          phys.escortAgentIdx >= 0
        ) {
          const van = trafficAgents[phys.escortAgentIdx];
          if (van) {
            const dEscort = Math.hypot(van.group.position.x - phys.x, van.group.position.z - phys.z);
            if (dEscort < 38) {
              phys.activeIncident.arrived = true;
              phys.activeIncident.progress = Math.min(100, phys.activeIncident.progress + dt * 5.8);
              if (phys.activeIncident.progress >= 100) {
                const reward = phys.activeIncident.reward;
                phys.jobsCompleted += 1;
                audioEngine.playFareCollect();
                propsRef.current.onEarnMoney(reward, 'Delivery Vehicle Escort Completed');
                triggerGameOverState(
                  'job_complete',
                  'Delivery Escorted Safely',
                  'Mzansi Express delivery van reached its sector safely under SAPS Tactical cover.',
                  reward
                );
              }
            }
          }
        }

        // Close-range suspect apprehension during Robbery scene
        if (phys.activeIncident.kind === 'robbery' && activeIncidentRig) {
          activeIncidentRig.suspects.forEach((s) => {
            if (s.neutralized) return;
            const dSus = Math.hypot(s.x - phys.x, s.z - phys.z);
            if (dSus < 4.8 && totalSpeed < 6.0) {
              s.neutralized = true;
              s.rig.group.rotation.x = -Math.PI / 2;
              s.rig.group.position.y = 0.16;
              const rem = activeIncidentRig?.suspects.filter((x) => !x.neutralized).length ?? 0;
              if (phys.activeIncident) {
                phys.activeIncident.suspectsRemaining = rem;
                phys.activeIncident.progress = Math.round(
                  ((phys.activeIncident.suspectsTotal - rem) / Math.max(1, phys.activeIncident.suspectsTotal)) * 100
                );
              }
              propsRef.current.onVoiceToast('Arrest', 'Suspect handcuffed and secured!', 'police');
              if (rem === 0 && phys.activeIncident) {
                const reward = phys.activeIncident.reward;
                phys.jobsCompleted += 1;
                audioEngine.playFareCollect();
                propsRef.current.onEarnMoney(reward, phys.activeIncident.title);
                triggerGameOverState(
                  'job_complete',
                  'Robbery Stopped',
                  `All suspects at ${phys.activeIncident.locationName} arrested and stolen property recovered.`,
                  reward
                );
              }
            }
          });
        }
      }

      // Police SAPS / Metro Intercept Job
      if (!phys.onFoot && (phys.vehicleKind === 'saps' || phys.vehicleKind === 'metro') && phys.suspectAgentIdx >= 0) {
        const suspect = trafficAgents[phys.suspectAgentIdx];
        if (suspect) {
          const dSus = Math.hypot(suspect.group.position.x - phys.x, suspect.group.position.z - phys.z);
          if (dSus < 11.5 && totalSpeed < 22) {
            const reward = phys.activeIncident?.reward ?? 520;
            phys.jobsCompleted += 1;
            audioEngine.playFareCollect();
            propsRef.current.onEarnMoney(reward, `${phys.vehicleKind === 'saps' ? 'SAPS' : 'Metro'} Suspect Arrest`);
            triggerGameOverState(
              'job_complete',
              'Suspect Busted',
              'Fleeing vehicle intercepted and driver taken into custody.',
              reward
            );
          }
        }
      }

      // Ambulance EMS 10177 Rescue Job
      if (!phys.onFoot && phys.vehicleKind === 'ambulance') {
        const dTarget = Math.hypot(phys.x - phys.jobTargetX, phys.z - phys.jobTargetZ);
        if (phys.jobStage === 'pickup' && dTarget < 14.5 && totalSpeed < 7.5) {
          clearActiveIncidentScene();
          phys.jobStage = 'dropoff';
          phys.passengers = 1;
          const hospital = CAPE_TOWN_RANKS[0];
          phys.jobTargetX = hospital.plazaX;
          phys.jobTargetZ = hospital.plazaZ;
          phys.jobTargetName = 'Cape Town CBD Hospital';
          phys.activeIncident = {
            id: `inc_ems_drop_${Date.now()}`,
            kind: 'accident',
            title: 'Rush Patient to Trauma Bay',
            locationName: 'Cape Town CBD Hospital',
            description: 'Patient stabilized and onboard. Rush Code Red to CBD Hospital Trauma Bay!',
            x: hospital.plazaX,
            z: hospital.plazaZ,
            priority: 'CRITICAL',
            reward: 600,
            arrived: false,
            progress: 50,
            suspectsRemaining: 0,
            suspectsTotal: 0,
          };
          audioEngine.playFareCollect();
          propsRef.current.onVoiceToast(
            'EMS 10177',
            'Patient stabilized & loaded! Rush Code Red to Cape Town CBD Hospital!',
            'radio'
          );
        } else if (phys.jobStage === 'dropoff' && dTarget < 15.5 && totalSpeed < 7.5) {
          phys.passengers = 0;
          phys.jobsCompleted += 1;
          const reward = phys.activeIncident?.reward ?? 600;
          audioEngine.playFareCollect();
          propsRef.current.onEarnMoney(reward, 'EMS 10177 Rescue Complete');
          triggerGameOverState(
            'job_complete',
            'Patient Delivered',
            'Patient safely admitted to Trauma Bay. Outstanding response!',
            reward
          );
        }
      }

      // Check unit damage state for non-taxi responder roles
      if (phys.role !== 'taxi' && phys.collisionStrikes >= 5 && phys.health <= 15 && !phys.gameOver) {
        triggerGameOverState(
          'job_failed',
          'Patrol Unit Totalled',
          'Your vehicle sustained catastrophic damage in the line of duty.'
        );
      }

      // Bakkie / Express Delivery Cargo Run Job
      if (!phys.onFoot && phys.vehicleKind === 'bakkie') {
        const dTarget = Math.hypot(phys.x - phys.jobTargetX, phys.z - phys.jobTargetZ);
        if (phys.jobStage === 'pickup' && dTarget < 12.5 && totalSpeed < 7.5) {
          phys.jobStage = 'dropoff';
          phys.passengers = 1;
          const farRanks = CAPE_TOWN_RANKS.filter((r) => Math.hypot(r.plazaX - phys.x, r.plazaZ - phys.z) > 160);
          const dest = pickRandom(farRanks.length ? farRanks : CAPE_TOWN_RANKS);
          phys.jobTargetX = dest.plazaX;
          phys.jobTargetZ = dest.plazaZ;
          phys.jobTargetName = `${dest.name} Depot`;
          audioEngine.playFareCollect();
          propsRef.current.onVoiceToast(
            'Freight Dispatch',
            `Cargo strapped! Deliver pallet to ${dest.name} Depot (+R320)!`,
            'radio'
          );
        } else if (phys.jobStage === 'dropoff' && dTarget < 13.5 && totalSpeed < 7.5) {
          phys.passengers = 0;
          phys.jobsCompleted += 1;
          audioEngine.playFareCollect();
          propsRef.current.onEarnMoney(320, `Cargo Delivered (${phys.jobTargetName})`);
          propsRef.current.onVoiceToast(
            'Warehouse Boss',
            `Sharp delivery at ${phys.jobTargetName}! +R320 paid!`,
            'passenger'
          );
          assignJobForVehicle('bakkie');
        }
      }

      // Update 3D Pulsing Job Beacon
      const showJobBeacon =
        !phys.onFoot &&
        (phys.vehicleKind === 'saps' ||
          phys.vehicleKind === 'metro' ||
          phys.vehicleKind === 'security' ||
          phys.vehicleKind === 'ambulance' ||
          phys.vehicleKind === 'bakkie' ||
          (phys.vehicleKind === 'sedan' && phys.jobStage === 'dropoff'));
      jobBeaconGroup.visible = showJobBeacon;
      if (showJobBeacon) {
        jobBeaconGroup.position.set(phys.jobTargetX, 0, phys.jobTargetZ);
        const pulse = 1 + Math.sin(elapsed * 5) * 0.14;
        jobRing.scale.set(pulse, pulse, 1);
        const beaconColorHex =
          phys.vehicleKind === 'saps' || phys.vehicleKind === 'metro'
            ? Math.sin(elapsed * 12) > 0
              ? 0xef4444
              : 0x3b82f6
            : phys.vehicleKind === 'security'
              ? phys.securityMode === 'protest_backup'
                ? Math.sin(elapsed * 12) > 0
                  ? 0xf59e0b
                  : 0x38bdf8
                : phys.securityMode === 'delivery_escort'
                  ? Math.sin(elapsed * 10) > 0
                    ? 0x22c55e
                    : 0x38bdf8
                  : Math.sin(elapsed * 12) > 0
                    ? 0xef4444
                    : 0x3b82f6
              : phys.vehicleKind === 'ambulance'
                ? phys.jobStage === 'pickup'
                  ? 0xef4444
                  : 0x22c55e
                : phys.vehicleKind === 'bakkie'
                  ? 0xf59e0b
                  : 0x38bdf8;
        (jobRing.material as THREE.MeshBasicMaterial).color.setHex(beaconColorHex);
        (jobBeam.material as THREE.MeshBasicMaterial).color.setHex(beaconColorHex);
        jobCargoBox.visible = phys.vehicleKind === 'bakkie' && phys.jobStage === 'pickup';
        jobCargoBox.rotation.y = elapsed * 1.1;
      }

      // Rank Beacon Pulse (near player only)
      worldRefs.rankBeaconRings.forEach((ring, i) => {
        if (Math.hypot(ring.position.x - phys.x, ring.position.z - phys.z) < 180) {
          const s = 1 + Math.sin(elapsed * 2.5 + i) * 0.08;
          ring.scale.set(s, s, 1);
        }
      });

      // 7. Petrol Station Detection & SAPS District Police Station Service
      const atFuel = !phys.onFoot && PETROL_STATIONS.some((st) => Math.hypot(phys.x - st.x, phys.z - (st.z - 9.5)) < 11);
      phys.stationServiceCooldown = Math.max(0, phys.stationServiceCooldown - dt);
      if (phys.stationServiceCooldown <= 0 && totalSpeed < 10) {
        const nearStation = POLICE_STATIONS.find(
          (ps) => Math.hypot(phys.x - ps.x, phys.z - ps.z) < 18
        );
        if (nearStation) {
          const isDutyUnit =
            phys.role === 'saps' ||
            phys.role === 'metro' ||
            phys.role === 'security' ||
            phys.vehicleKind === 'saps' ||
            phys.vehicleKind === 'metro' ||
            phys.vehicleKind === 'security';
          if (isDutyUnit) {
            const needsSupply = phys.ammo < phys.maxAmmo || phys.health < 99 || phys.fuel < 92;
            if (needsSupply) {
              phys.stationServiceCooldown = 25;
              phys.ammo = phys.maxAmmo;
              phys.reloading = false;
              phys.health = 100;
              phys.collisionStrikes = 0;
              phys.fuel = Math.max(phys.fuel, 95);
              audioEngine.playReload();
              propsRef.current.onVoiceToast(
                `${nearStation.name} Quartermaster`,
                'Patrol unit refueled, repaired & armoury magazine topped up. Stay sharp out there!',
                'police'
              );
            }
          }
        }
      }

      // 8. Police Roadblock Checkpoint Detection (exempt when on foot or driving Emergency / Police / Security vehicles)
      phys.checkpointCooldown = Math.max(0, phys.checkpointCooldown - dt);
      const exemptFromRoadblock =
        phys.onFoot ||
        phys.vehicleKind === 'saps' ||
        phys.vehicleKind === 'metro' ||
        phys.vehicleKind === 'ambulance' ||
        phys.vehicleKind === 'security';
      if (!exemptFromRoadblock && phys.checkpointCooldown <= 0) {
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
            const officerLine =
              rb.agency === 'Metro Police'
                ? 'Aweh driver! License and disk please. Looks like your rear tyres are smooth.'
                : 'Aweh my bru! SAPS roadblock. Where is your route permit for this vehicle?';
            audioEngine.speakSlang(officerLine, 'police');
            propsRef.current.onCheckpointTrigger({
              id: rb.id,
              agency: rb.agency,
              vehicleType: pickRandom(vehicleTypes),
              reason: pickRandom(reasons),
              officialFine: rb.agency === 'Metro Police' ? 500 : 350,
              bribeAmount: 120,
              officerLine,
            });
            break;
          }
        }
      }

      // 9. Update Audio Engine (Engine RPM + Sirens)
      audioEngine.updateEngine(
        phys.rpm,
        throttle,
        speedKmh,
        !phys.onFoot && isEngineOn,
        isSport,
        isTrtV8 ? 'v8' : 'standard'
      );
      const sirenProx = closestSirenDist < 90 ? 1 - closestSirenDist / 90 : 0;
      const activeSirenLvl = Math.max(
        !phys.onFoot && phys.sirenActive ? 0.72 : 0,
        phys.policeChase ? Math.max(0.55, sirenProx) : sirenProx
      );
      const sirenStyle: SirenStyle =
        !phys.onFoot && phys.sirenActive
          ? phys.vehicleKind === 'ambulance'
            ? 'ambulance'
            : 'saps'
          : 'saps';
      const activeDoppler = !phys.onFoot && phys.sirenActive ? 1.0 : closestSirenDoppler;
      audioEngine.updateSiren(activeSirenLvl, elapsed, sirenStyle, activeDoppler);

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
          }, rPlayer.name, 'lod');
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

      // 11. Camera Choreography (On-Foot 3rd-Person OR 6 Vehicle Modes incl. Passenger Cabin View)
      _forwardVec.set(Math.sin(phys.heading), 0, Math.cos(phys.heading));
      const desiredFov =
        camMode === 'cabin' && !phys.onFoot
          ? 72
          : camMode === 'cockpit' && !phys.onFoot
            ? 68
            : 60 + Math.min(14, speedKmh * 0.08);
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 5, dt);
        camera.updateProjectionMatrix();
      }

      if (isHomeMenu) {
        const orbitR = 36;
        const orbitH = 14;
        const orbitAngle = elapsed * 0.14;
        const focalX = -450;
        const focalZ = -435;
        camera.position.set(focalX + Math.sin(orbitAngle) * orbitR, orbitH, focalZ + Math.cos(orbitAngle) * orbitR);
        camera.lookAt(focalX, 2.2, focalZ);
      } else if (phys.onFoot && camMode !== 'overhead') {
        const orbitAngle = phys.heading + camOrbit.yaw;
        const isAimingOnFoot = Boolean(propsRef.current.aiming || phys.weaponDrawn);
        const distBack = isAimingOnFoot ? 2.95 : 4.5;
        const camH = (isAimingOnFoot ? 1.72 : 2.05) + camOrbit.pitch * 3.4;
        const shoulderRightX = isAimingOnFoot ? -Math.cos(orbitAngle) * 0.52 : 0;
        const shoulderRightZ = isAimingOnFoot ? Math.sin(orbitAngle) * 0.52 : 0;
        _camTargetPos.set(
          phys.x - Math.sin(orbitAngle) * distBack + shoulderRightX,
          camH,
          phys.z - Math.cos(orbitAngle) * distBack + shoulderRightZ
        );
        const lookRange = isAimingOnFoot ? 10 : 3.2;
        _camTargetLook.set(
          phys.x + Math.sin(orbitAngle) * lookRange + shoulderRightX * 0.5,
          (isAimingOnFoot ? 1.42 : 1.3) - (camOrbit.pitch - 0.12) * 3.2,
          phys.z + Math.cos(orbitAngle) * lookRange + shoulderRightZ * 0.5
        );
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-12 * dt));
        camera.lookAt(_camTargetLook);
      } else if (camMode === 'chase') {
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
        // Inside RHD driver seat aligned with 5.38m GLB minibus & SUV proportions (drag to glance at passengers!)
        const isTaxiCam = phys.vehicleKind === 'taxi';
        const cockpitFwd = isTaxiCam ? 1.15 : 0.65;
        const cockpitH = isTaxiCam ? 1.74 : 1.48;
        const rightVecX = Math.cos(phys.heading);
        const rightVecZ = -Math.sin(phys.heading);
        _camTargetPos.set(
          phys.x + rightVecX * (0.45 - phys.bodyRoll * 0.22) + _forwardVec.x * cockpitFwd,
          cockpitH + phys.y + phys.suspensionY * 1.15,
          phys.z + rightVecZ * (0.45 - phys.bodyRoll * 0.22) + _forwardVec.z * cockpitFwd
        );
        const lookDirX = Math.sin(phys.heading + camOrbit.yaw);
        const lookDirZ = Math.cos(phys.heading + camOrbit.yaw);
        _camTargetLook.set(
          _camTargetPos.x + lookDirX * 12,
          (isTaxiCam ? 1.56 : 1.32) + phys.y + phys.bodyPitch * 2.2 - (camOrbit.pitch - 0.12) * 3.5,
          _camTargetPos.z + lookDirZ * 12
        );
        camera.position.copy(_camTargetPos);
        camera.lookAt(_camTargetLook);
      } else if (camMode === 'cabin') {
        const rightVecX = Math.cos(phys.heading);
        const rightVecZ = -Math.sin(phys.heading);
        if (playerRig?.cabinInteriorGroup) {
          // Inside Toyota Quantum GLX front-aisle looking back across all 16 passenger seats & commuter avatars
          const camLocalX = -0.34;
          const camLocalY = 1.62;
          const camLocalZ = 1.04;
          _camTargetPos.set(
            phys.x + rightVecX * (camLocalX - phys.bodyRoll * 0.18) + _forwardVec.x * camLocalZ,
            camLocalY + phys.y + phys.suspensionY * 1.1,
            phys.z + rightVecZ * (camLocalX - phys.bodyRoll * 0.18) + _forwardVec.z * camLocalZ
          );
          const lookAngle = phys.heading + Math.PI - 0.16 + camOrbit.yaw;
          const lookDirX = Math.sin(lookAngle);
          const lookDirZ = Math.cos(lookAngle);
          const pitchDrop = (camOrbit.pitch - 0.12) * 2.4;
          _camTargetLook.set(
            _camTargetPos.x + lookDirX * 3.0,
            1.28 + phys.y + phys.suspensionY * 0.9 - pitchDrop,
            _camTargetPos.z + lookDirZ * 3.0
          );
          camera.position.copy(_camTargetPos);
          camera.lookAt(_camTargetLook);
        } else {
          _camTargetPos.set(
            phys.x - rightVecX * 0.25 - _forwardVec.x * 0.35,
            1.44 + phys.y + phys.suspensionY,
            phys.z - rightVecZ * 0.25 - _forwardVec.z * 0.35
          );
          const lookDirX = Math.sin(phys.heading + camOrbit.yaw);
          const lookDirZ = Math.cos(phys.heading + camOrbit.yaw);
          _camTargetLook.set(
            _camTargetPos.x + lookDirX * 10,
            1.28 + phys.y,
            _camTargetPos.z + lookDirZ * 10
          );
          camera.position.copy(_camTargetPos);
          camera.lookAt(_camTargetLook);
        }
      } else if (camMode === 'hood') {
        const isTaxiCam = phys.vehicleKind === 'taxi';
        const hoodFwd = isTaxiCam ? 2.48 : 2.15;
        const hoodH = isTaxiCam ? 1.66 : 1.46;
        _camTargetPos.set(phys.x + _forwardVec.x * hoodFwd, hoodH + phys.y + phys.suspensionY, phys.z + _forwardVec.z * hoodFwd);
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

      // Exponentially damped camera shake & micro roll from vehicle impacts
      if (impactShake > 0.002) {
        camera.position.x += (Math.random() - 0.5) * impactShake;
        camera.position.y += (Math.random() - 0.5) * impactShake * 0.65;
        camera.position.z += (Math.random() - 0.5) * impactShake;
        camera.rotation.z += impactRoll;
        impactShake = THREE.MathUtils.damp(impactShake, 0, 11, dt);
        impactRoll = THREE.MathUtils.damp(impactRoll, 0, 12, dt);
      }

      // Keep directional sun shadow frustum centered near player (throttle shadow pass on mobile/Android)
      frameCounter += 1;
      if (
        !quality.shadowsEnabled ||
        (!quality.isAndroid && !quality.isLowEndMobile && quality.tier !== 'low') ||
        frameCounter % (quality.isLowEndMobile ? 3 : 2) === 0
      ) {
        sunLight.position.set(phys.x + 110, THREE.MathUtils.lerp(165, 52, dusk), phys.z + THREE.MathUtils.lerp(90, -135, dusk));
        sunLight.target.position.set(phys.x, 0, phys.z);
        sunLight.target.updateMatrixWorld();
        if (quality.shadowsEnabled && !renderer.shadowMap.autoUpdate) {
          renderer.shadowMap.needsUpdate = true;
        }
      }

      // Compute active job strings + minimap job target
      const distJobM = Math.round(Math.hypot(phys.x - phys.jobTargetX, phys.z - phys.jobTargetZ));
      let activeJobTitle = 'Commuter Shuttle';
      let activeJobObjective =
        phys.passengers === 0
          ? 'Stop by waving commuters along curbs'
          : `Drop passengers at ${phys.activeDestination?.name || nearestRankInfo.rank.name}`;
      let activeJobProgress = `${phys.passengers}/${maxSeatCap} Pax`;
      let minimapJobTarget: { x: number; z: number; color: string; label: string } | null = null;

      if (phys.activeIncident) {
        const inc = phys.activeIncident;
        activeJobTitle = inc.title;
        activeJobObjective = `${inc.description} (${distJobM}m)`;
        activeJobProgress =
          inc.kind === 'robbery'
            ? `${inc.suspectsRemaining} Suspects Left`
            : inc.kind === 'accident'
              ? `${Math.round(inc.progress)}% Secured`
              : inc.kind === 'protest'
                ? `${Math.round(inc.progress)}% Dispersed`
                : inc.kind === 'escort'
                  ? `${Math.round(inc.progress)}% Escorted`
                  : `${distJobM}m to Target`;
        minimapJobTarget = {
          x: phys.jobTargetX,
          z: phys.jobTargetZ,
          color:
            inc.kind === 'robbery'
              ? '#ef4444'
              : inc.kind === 'accident' || inc.kind === 'protest'
                ? '#f59e0b'
                : inc.kind === 'escort'
                  ? '#22c55e'
                  : '#38bdf8',
          label: inc.kind.toUpperCase(),
        };
      } else if (phys.onFoot) {
        activeJobTitle = 'On Foot · Free Roam';
        activeJobObjective = phys.nearbyVehicleLabel
          ? `Press G / Enter to drive ${phys.nearbyVehicleLabel}`
          : 'Walk up to any parked or traffic vehicle (CBD Lot has Unmarked Tactical SUV, SAPS, EMS, Bakkie & Sedan)';
        activeJobProgress = `${phys.jobsCompleted} Jobs Done`;
      } else if (phys.vehicleKind === 'saps' || phys.vehicleKind === 'metro') {
        activeJobTitle = phys.vehicleKind === 'saps' ? 'SAPS 10111 Pursuit' : 'Metro Police Intercept';
        activeJobObjective = `Intercept fleeing suspect near ${phys.jobTargetName} (${distJobM}m)`;
        activeJobProgress = phys.sirenActive ? 'SIREN ON · +R420' : 'Hoot (H) for Siren · +R420';
        minimapJobTarget = { x: phys.jobTargetX, z: phys.jobTargetZ, color: '#38bdf8', label: 'Suspect' };
      } else if (phys.vehicleKind === 'security') {
        activeJobTitle = 'SAPS Tactical Response (TRT)';
        activeJobObjective = `Back up SAPS at robberies & protests or escort delivery vans (${distJobM}m)`;
        activeJobProgress = phys.sirenActive ? 'SIREN ON · TRT' : 'Siren (H) · TRT';
        minimapJobTarget = { x: phys.jobTargetX, z: phys.jobTargetZ, color: '#1d4ed8', label: 'TRT' };
      } else if (phys.vehicleKind === 'ambulance') {
        activeJobTitle = 'WC EMS 10177 Rescue';
        activeJobObjective =
          phys.jobStage === 'pickup'
            ? `Respond to emergency in ${phys.jobTargetName} (${distJobM}m)`
            : `Rush patient to CBD Hospital (${distJobM}m)`;
        activeJobProgress = phys.jobStage === 'pickup' ? 'Code Red · +R550' : 'Patient Onboard';
        minimapJobTarget = {
          x: phys.jobTargetX,
          z: phys.jobTargetZ,
          color: phys.jobStage === 'pickup' ? '#ef4444' : '#22c55e',
          label: phys.jobStage === 'pickup' ? 'EMS' : 'Hospital',
        };
      } else if (phys.vehicleKind === 'bakkie') {
        const isVan = phys.vehicleRosterId === 'ford-transit-l2h2';
        activeJobTitle = isVan ? 'Express Parcel Delivery' : '4x4 Cargo Logistics';
        activeJobObjective =
          phys.jobStage === 'pickup'
            ? isVan
              ? `Load parcel crates at ${phys.jobTargetName} (${distJobM}m)`
              : `Collect cargo pallet at ${phys.jobTargetName} (${distJobM}m)`
            : isVan
              ? `Deliver parcels to ${phys.jobTargetName} (${distJobM}m)`
              : `Deliver freight to ${phys.jobTargetName} (${distJobM}m)`;
        activeJobProgress =
          phys.jobStage === 'pickup'
            ? isVan
              ? 'Empty Van · +R320'
              : 'Empty Bed · +R320'
            : isVan
              ? 'Parcels Loaded'
              : 'Cargo Loaded';
        minimapJobTarget = {
          x: phys.jobTargetX,
          z: phys.jobTargetZ,
          color: '#f59e0b',
          label: isVan ? 'Parcels' : 'Cargo',
        };
      } else if (phys.vehicleKind === 'sedan') {
        activeJobTitle = 'VIP E-Hailing Trip';
        activeJobObjective =
          phys.passengers === 0
            ? 'Pick up 1 waving VIP rider near the road'
            : `Smooth drive to ${phys.jobTargetName} (${distJobM}m)`;
        activeJobProgress = phys.passengers === 0 ? 'Waiting Rider' : phys.cleanRun ? 'Clean Bonus +R80' : '1/1 VIP';
        if (phys.jobStage === 'dropoff') {
          minimapJobTarget = { x: phys.jobTargetX, z: phys.jobTargetZ, color: '#38bdf8', label: 'VIP Drop' };
        }
      }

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

      if (elapsed - phys.lastHudEmit > quality.hudEmitInterval) {
        phys.lastHudEmit = elapsed;
        propsRef.current.onTelemetry({
          speedKmh: Math.round(speedKmh),
          rpm: Math.round(phys.rpm),
          gear: phys.gear,
          fuel: Math.round(phys.fuel),
          health: Math.round(phys.health),
          passengers: phys.passengers,
          maxPassengers: maxSeatCap,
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
          vehicleKind: phys.vehicleKind,
          vehicleLabel: phys.onFoot ? 'On Foot (Mzanzi Driver)' : phys.vehicleLabel,
          onFoot: phys.onFoot,
          nearbyVehicleLabel: phys.nearbyVehicleLabel,
          nearbyVehicleJobHint: phys.nearbyVehicleJobHint,
          autoWalkingToVehicle: phys.autoWalkingToVehicle,
          nearestVehicleDist: phys.nearestVehicleDist,
          activeJobTitle,
          activeJobObjective,
          activeJobProgress,
          sirenActive: phys.sirenActive,
          indicatorMode: phys.indicatorMode,
          indicatorBlinkOn: phys.indicatorBlinkOn,
          role: phys.role,
          wantedLevel: phys.wantedLevel,
          bustProgress: Math.round(phys.bustProgress),
          weaponDrawn: phys.weaponDrawn,
          weaponKind: phys.weaponKind,
          ammo: phys.ammo,
          maxAmmo: phys.maxAmmo,
          reloading: phys.reloading,
          canUseWeapon:
            phys.role === 'taxi' ||
            phys.role === 'saps' ||
            phys.role === 'metro' ||
            phys.role === 'security' ||
            phys.vehicleKind === 'taxi' ||
            phys.vehicleKind === 'saps' ||
            phys.vehicleKind === 'metro' ||
            phys.vehicleKind === 'security',
          activeIncident: phys.activeIncident ? { ...phys.activeIncident } : null,
          incidentDistM: phys.activeIncident
            ? Math.round(Math.hypot(phys.activeIncident.x - phys.x, phys.activeIncident.z - phys.z))
            : undefined,
        });
      }

      if (elapsed - phys.lastMinimapEmit > quality.minimapEmitInterval) {
        phys.lastMinimapEmit = elapsed;
        minimapTrafficBuf.length = trafficAgents.length;
        for (let i = 0; i < trafficAgents.length; i++) {
          const a = trafficAgents[i];
          if (!minimapTrafficBuf[i]) {
            minimapTrafficBuf[i] = { x: a.group.position.x, z: a.group.position.z, type: a.kind };
          } else {
            minimapTrafficBuf[i].x = a.group.position.x;
            minimapTrafficBuf[i].z = a.group.position.z;
            minimapTrafficBuf[i].type = a.kind;
          }
        }
        let pedOut = 0;
        for (let i = 0; i < peds.length; i++) {
          const p = peds[i];
          if (p.boardedCooldown > 0) continue;
          if (!minimapPedsBuf[pedOut]) {
            minimapPedsBuf[pedOut] = { x: p.x, z: p.z, waving: p.waving };
          } else {
            minimapPedsBuf[pedOut].x = p.x;
            minimapPedsBuf[pedOut].z = p.z;
            minimapPedsBuf[pedOut].waving = p.waving;
          }
          pedOut++;
        }
        minimapPedsBuf.length = pedOut;
        propsRef.current.onMinimapUpdate({
          px: phys.x,
          pz: phys.z,
          pHeading: phys.heading,
          traffic: minimapTrafficBuf.slice(0),
          peds: minimapPedsBuf.slice(0),
          jobTarget: minimapJobTarget,
          activeIncident: phys.activeIncident ? { ...phys.activeIncident } : null,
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
      persistedPhysRef.current = {
        x: phys.x,
        y: phys.y,
        z: phys.z,
        heading: phys.heading,
        fuel: phys.fuel,
        health: phys.health,
        passengers: phys.passengers,
        vehicleKind: phys.vehicleKind,
      };
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (preloadTimerId) clearTimeout(preloadTimerId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      window.removeEventListener('pointercancel', onCanvasPointerUp);
      renderer.domElement.removeEventListener('dblclick', onCanvasDblClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          const m = obj as THREE.Mesh;
          if (!m.geometry.userData?.sharedPool) {
            m.geometry.dispose();
          }
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => {
              if (!mat.userData?.sharedPool) mat.dispose();
            });
          } else if (m.material && !m.material.userData?.sharedPool) {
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
  }, [actionsRef, controlInputRef, remotePlayersRef, graphicsQuality]);

  return <div ref={mountRef} className="w-full h-full relative touch-none select-none" />;
};
