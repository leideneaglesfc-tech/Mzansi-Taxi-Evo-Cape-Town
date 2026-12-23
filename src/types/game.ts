export type CameraMode = 'chase' | 'cockpit' | 'cabin' | 'hood' | 'door' | 'overhead';
export type ControlScheme = 'wheel' | 'arrows' | 'tilt';
export type TransmissionMode = 'auto' | 'manual';
export type RadioStationId = 'off' | 'umhlobo' | 'goodhope' | 'kfm';
export type CustomPropKind = 'braai' | 'spaza' | 'tree' | 'palm' | 'barrier' | 'ramp' | 'streetlight' | 'rank_shelter' | 'glb';
export type WeatherMode = 'sunny' | 'drizzle' | 'storm';
export type WeatherSetting = 'auto' | WeatherMode;
export type WiperMode = 'off' | 'slow' | 'fast' | 'auto';
export type TimeOfDay = 'day' | 'dusk';
export type DrivableVehicleKind = 'taxi' | 'saps' | 'metro' | 'ambulance' | 'security' | 'bakkie' | 'sedan';
export type GraphicsTier = 'low' | 'medium' | 'high';
export type GraphicsQualitySetting = 'auto' | GraphicsTier;
export type IndicatorMode = 'off' | 'left' | 'right' | 'hazard';
export type GameRole = 'taxi' | 'saps' | 'metro' | 'security' | 'ems';
export type IncidentKind = 'robbery' | 'accident' | 'pursuit' | 'alarm' | 'protest' | 'escort';
export type WeaponKind = 'pistol' | 'rifle';

export interface ActiveIncident {
  id: string;
  kind: IncidentKind;
  title: string;
  locationName: string;
  description: string;
  x: number;
  z: number;
  priority: 'HIGH' | 'CRITICAL' | 'CODE 3';
  reward: number;
  arrived: boolean;
  progress: number; // 0..100
  suspectsRemaining: number;
  suspectsTotal: number;
  targetVehicleLabel?: string;
}

export interface GameOverState {
  outcome: 'busted' | 'job_failed' | 'job_complete';
  role: GameRole;
  title: string;
  subtitle: string;
  reward?: number;
}

export interface GlbVehicleRosterEntry {
  id: string;
  label: string;
  path: string;
  fallbackPath: string;
  targetLength: number;
  kind: DrivableVehicleKind;
  trafficKind: 'sedan' | 'bakkie' | 'rival-taxi' | 'saps' | 'metro' | 'ambulance' | 'security';
  hasSaRibbon?: boolean;
  deliveryLivery?: boolean;
  sirenStyle?: 'saps' | 'security' | 'ambulance' | 'none';
  sapsLivery?: 'saps' | 'metro';
  hiddenWindowLights?: boolean;
  ambulanceLights?: boolean;
  allowBodyTint?: boolean;
  defaultColor?: string;
  headingOffset?: number;
}

export interface PlacedObject3D {
  id: string;
  kind: CustomPropKind;
  name: string;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
}

export interface RankLocation {
  id: string;
  name: string;
  suburb: string;
  x: number;
  z: number;
  plazaX: number;
  plazaZ: number;
  plazaHalfW?: number;
  plazaHalfD?: number;
  bayCount?: number;
  parkedMiniCount?: number;
  color: string;
  fareBase: number;
  description: string;
}

export interface TaxiModelSpec {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  baseColor: string;
  stripeColor: string;
  maxSpeed: number; // km/h
  accel: number;
  handling: number;
  capacity: number;
  hasBullbar: boolean;
  hasRoofRack: boolean;
  hasBodyKit: boolean;
  hasLightbar: boolean;
}

export interface UpgradeState {
  engineLevel: number; // 1..3
  suspensionLevel: number; // 1..3
  brakesLevel: number; // 1..3
  soundLevel: number; // 1..3
  customColor: string;
}

export interface CheckpointEncounter {
  id: string;
  agency: 'SAPS' | 'Metro Police';
  vehicleType: string;
  reason: string;
  officialFine: number;
  bribeAmount: number;
  officerLine: string;
}

export interface RemotePlayer {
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

export interface ChatMessage {
  playerId: string;
  name: string;
  text: string;
  timestamp: number;
}

export interface HudTelemetry {
  speedKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..5 = gears
  fuel: number; // 0..100
  health: number; // 0..100 (suspension/body)
  passengers: number;
  maxPassengers: number;
  currentArea: string;
  nearestRankName: string;
  nearestRankDist: number;
  activeDestination: RankLocation | null;
  isAtPetrolStation: boolean;
  isNearWavingPassenger: boolean;
  doorOpen: boolean;
  roadRageLevel: number; // 0..100
  policeChaseActive: boolean;
  peakHourActive: boolean;
  steeringAngle: number; // -1..1
  activeWeather: WeatherMode;
  wetness: number; // 0..1
  wiperActive: boolean;
  wiperSweepPhase: number; // 0..1
  engineOn: boolean;
  sportMode: boolean;
  seatbeltOn: boolean;
  collisionStrikes: number; // 0..5
  slipAngleDeg: number;
  isAirborne: boolean;
  vehicleKind: DrivableVehicleKind;
  vehicleLabel: string;
  onFoot: boolean;
  nearbyVehicleLabel: string | null;
  nearbyVehicleJobHint: string | null;
  autoWalkingToVehicle?: boolean;
  nearestVehicleDist?: number | null;
  activeJobTitle: string;
  activeJobObjective: string;
  activeJobProgress: string;
  sirenActive: boolean;
  indicatorMode?: IndicatorMode;
  indicatorBlinkOn?: boolean;
  role?: GameRole;
  wantedLevel?: number;
  bustProgress?: number;
  weaponDrawn?: boolean;
  weaponKind?: WeaponKind;
  ammo?: number;
  maxAmmo?: number;
  reloading?: boolean;
  canUseWeapon?: boolean;
  activeIncident?: ActiveIncident | null;
  incidentDistM?: number;
}

export interface VoiceToast {
  id: number;
  speaker: string;
  text: string;
  tone: 'gaardjie' | 'passenger' | 'police' | 'rage' | 'radio';
}

export const TAXI_MODELS: TaxiModelSpec[] = [
  {
    id: 'sesfikile-classic',
    name: "Toyota Hiace Ses'fikile 2.7i",
    subtitle: 'CBD – Khayelitsha Workhorse',
    price: 0,
    baseColor: '#f8fafc',
    stripeColor: '#f59e0b',
    maxSpeed: 135,
    accel: 1.0,
    handling: 1.0,
    capacity: 15,
    hasBullbar: false,
    hasRoofRack: false,
    hasBodyKit: false,
    hasLightbar: false,
  },
  {
    id: 'sesfikile-siyaya',
    name: "Ses'fikile Siyaya Chrome Spec",
    subtitle: 'Bellville – Mitchells Plain Express',
    price: 450,
    baseColor: '#e2e8f0',
    stripeColor: '#0284c7',
    maxSpeed: 148,
    accel: 1.15,
    handling: 1.08,
    capacity: 15,
    hasBullbar: true,
    hasRoofRack: true,
    hasBodyKit: false,
    hasLightbar: false,
  },
  {
    id: 'sesfikile-gusheshe',
    name: "Ses'fikile Turbo Gusheshe Evo",
    subtitle: 'Gugulethu – Delft Street Tuned',
    price: 1100,
    baseColor: '#fef08a',
    stripeColor: '#dc2626',
    maxSpeed: 165,
    accel: 1.32,
    handling: 1.2,
    capacity: 16,
    hasBullbar: false,
    hasRoofRack: false,
    hasBodyKit: true,
    hasLightbar: false,
  },
  {
    id: 'sesfikile-ama2000',
    name: "Quantum-Trim VIP 'Ama-2000'",
    subtitle: 'Long-Distance Cape Flats Flagship',
    price: 2200,
    baseColor: '#0f172a',
    stripeColor: '#f59e0b',
    maxSpeed: 178,
    accel: 1.45,
    handling: 1.26,
    capacity: 16,
    hasBullbar: true,
    hasRoofRack: true,
    hasBodyKit: true,
    hasLightbar: true,
  },
  {
    id: 'quantum-glx-2020',
    name: 'Toyota Quantum GLX 2020',
    subtitle: 'L2H3 High-Roof Cape Tourer (5.38m)',
    price: 0,
    baseColor: '#f8fafc',
    stripeColor: '#0284c7',
    maxSpeed: 162,
    accel: 1.24,
    handling: 1.14,
    capacity: 16,
    hasBullbar: false,
    hasRoofRack: false,
    hasBodyKit: true,
    hasLightbar: false,
  },
];

export const RADIO_STATIONS: {
  id: RadioStationId;
  name: string;
  freq: string;
  genre: string;
  bpm: number;
}[] = [
  { id: 'umhlobo', name: 'Umhlobo Wenene FM', freq: '92.1 MHz', genre: 'Kwaito Classics & Township Groove', bpm: 105 },
  { id: 'goodhope', name: 'Good Hope FM', freq: '94.0 MHz', genre: 'Cape Flats Gqom & Hip-Hop', bpm: 124 },
  { id: 'kfm', name: 'Kfm 94.5', freq: '94.5 MHz', genre: 'Cape Town Traffic & House Funk', bpm: 116 },
  { id: 'off', name: 'Radio Off', freq: '---', genre: 'Authentic Street & Engine Ambience', bpm: 0 },
];

export const SLANG_VOICE_LINES = {
  pickup: [
    'Aweh my bru! Town, Town, twenty rand! Klim in!',
    'Hos my laaitie! Skuif agtertoe, make space at the back!',
    'Aweh my broe, sharp sharp! Sliding door closing!',
    'Mitchells Plain, Hanover Park, two seats left! Kom nou!',
    'Dankie my bru, pass the klippa forward to the front!',
  ],
  dropoff: [
    'Short left by the robots, driver! One dropping here!',
    'Sharp bosser, right by the corner shop please!',
    'Next stop my broe! Keep the change, aweh!',
    'Eish, drop me by the corner spaza, sharp sharp!',
  ],
  pothole: [
    'Yoh my bru! Watch daai big pothole, driver!',
    'Eina my rug! Slow down for that crater, bosser!',
    'Jirre, you trying to break the Quantum shocks?!',
  ],
  roadRage: [
    'Aweh ma se kind, watch waar jy ry ekse!',
    'Jy ry soos \'n doos bra, check jou lane man!',
    'Jirre my bru, moenie kak soek nie, jy gaan klap kry!',
    'Gaan kak man, kyk my bumper! Is jy blind of wat?!',
    'Hey bosser, jy\'s nie op N2 nie, ry ordentlik ekse!',
    'Naai man, check waar jy draai before ek uitklim my bru!',
    'Wat maak jy nou pappie?! Hou jou stuur vas ma se kind!',
  ],
  taxiViolence: [
    'Aweh, hierdie is ons route ekse! Klim weg van die rank af!',
    'Moenie hier laai nie bra, jy soek skote vanaand!',
    'Check daai rival taxi — hulle trek die 9mm uit, duk!',
    'Hulle skiet op ons Quantum! Trap gas my bru, aweh!',
    'Duidelik, daai route is warm nou! Hou die R5 gereed ekse!',
  ],
  policeWarning: [
    'Heads up bosser, Metro Police roadblock just ahead!',
    'SAPS Hilux van spotted by the bridge, ease up!',
    'Check your speed my broe, traffic cops on the N2!',
  ],
  fuelLow: [
    'Eish driver, tank is dry! Pull into the Engen nou!',
    'Petrol liggie is aan my bru, we wont make Bellville!',
  ],
};
