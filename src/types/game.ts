export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'door' | 'overhead';
export type ControlScheme = 'wheel' | 'arrows';
export type TransmissionMode = 'auto' | 'manual';
export type RadioStationId = 'off' | 'umhlobo' | 'goodhope' | 'kfm';
export type CustomPropKind = 'braai' | 'spaza' | 'tree' | 'palm' | 'barrier' | 'ramp' | 'streetlight' | 'rank_shelter' | 'glb';
export type WeatherMode = 'sunny' | 'drizzle' | 'storm';
export type WeatherSetting = 'auto' | WeatherMode;
export type WiperMode = 'off' | 'slow' | 'fast' | 'auto';
export type TimeOfDay = 'day' | 'dusk';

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
    'Asambe mfwethu! Town, Town, R20!',
    'Shova, shova! Make space at the back!',
    'Aweh my bru, sharp sharp! Door closing!',
    'Gugulethu, Khayelitsha! Two seats left!',
    'Dankie sisi, pass the fare forward!',
  ],
  dropoff: [
    'Short left, driver! One dropping here!',
    'Sharp driver, by the robot please!',
    'Next stop! Keep the change, bra!',
    'Eish, stop at the corner spaza!',
  ],
  pothole: [
    'Eish! Watch the potholes, driver!',
    'Yho! My back! Slow down for that crater!',
    'Hayibo, you trying to break the shocks?!',
  ],
  roadRage: [
    'Jy ry soos n mal mens! Stay in your lane!',
    'Voetsek man! Use your indicator!',
    'Hey! Wat maak jy?! Dont cut me off!',
    'Tsek! You think you own Klipfontein Road?!',
  ],
  policeWarning: [
    'Heads up driver, Metro Police roadblock ahead!',
    'SAPS van spotted! Hide the cold drink money!',
    'Check your speed bra, traffic cops on the N2!',
  ],
  fuelLow: [
    'Eish driver, tank is dry! Pull into the Engen!',
    'Petrol light is on, we wont make Bellville!',
  ],
};
