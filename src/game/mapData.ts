import { GlbVehicleRosterEntry, RankLocation } from '../types/game';

const ASSET_BASE = (() => {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
})();

/**
 * Easy-to-extend Civilian Traffic & Parked Vehicle GLB Roster.
 * Add any new .glb into public/ and append an entry here.
 */
export const TRAFFIC_GLB_MODELS: GlbVehicleRosterEntry[] = [
  {
    id: 'corolla-e180-2014',
    label: 'Toyota Corolla E180 Sedan',
    path: `${ASSET_BASE}2014_toyota_corolla_e180_eu_with_interior.glb`,
    fallbackPath: 'procedural:sedan',
    targetLength: 4.62,
    kind: 'sedan',
    trafficKind: 'sedan',
    allowBodyTint: true,
    defaultColor: '#f1f5f9',
  },
  {
    id: 'vw-golf-gti-white',
    label: 'VW Golf GTI Mk7 (White)',
    path: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    fallbackPath: 'procedural:hatchback',
    targetLength: 4.27,
    kind: 'sedan',
    trafficKind: 'sedan',
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'suzuki-s-presso',
    label: 'Suzuki S-Presso Hatchback',
    path: `${ASSET_BASE}suzuki_s-presso.glb`,
    fallbackPath: 'procedural:hatchback',
    targetLength: 3.66,
    kind: 'sedan',
    trafficKind: 'sedan',
    allowBodyTint: true,
    defaultColor: '#f97316',
  },
  {
    id: 'hatchback-city',
    label: 'Cape City Hatchback',
    path: 'procedural:hatchback',
    fallbackPath: 'procedural:hatchback',
    targetLength: 3.95,
    kind: 'sedan',
    trafficKind: 'sedan',
    allowBodyTint: true,
    defaultColor: '#0284c7',
  },
  {
    id: 'sedan-city',
    label: 'Executive Street Sedan',
    path: 'procedural:sedan',
    fallbackPath: 'procedural:sedan',
    targetLength: 4.58,
    kind: 'sedan',
    trafficKind: 'sedan',
    allowBodyTint: true,
    defaultColor: '#334155',
  },
  {
    id: 'ford-ranger-2023',
    label: 'Ford Ranger Sport Pickup',
    path: `${ASSET_BASE}${encodeURI('Ford Ranger 2023 Sport.glb')}`,
    fallbackPath: 'procedural:ford-ranger',
    targetLength: 5.37,
    kind: 'bakkie',
    trafficKind: 'bakkie',
    allowBodyTint: true,
    defaultColor: '#b91c1c',
  },
  {
    id: 'nissan-4x4-traffic',
    label: 'Nissan 4x4 Double Cab',
    path: `${ASSET_BASE}nissan_4x4.glb`,
    fallbackPath: 'procedural:nissan-4x4',
    targetLength: 5.26,
    kind: 'bakkie',
    trafficKind: 'bakkie',
    allowBodyTint: true,
    defaultColor: '#475569',
  },
  {
    id: 'ford-everest-2018',
    label: 'Ford Everest 2018 (Brown)',
    path: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    fallbackPath: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    targetLength: 4.89,
    kind: 'bakkie',
    trafficKind: 'bakkie',
    allowBodyTint: true,
    defaultColor: '#6b4226',
  },
  {
    id: 'fortuner-2015',
    label: 'Toyota Fortuner 2015',
    path: `${ASSET_BASE}2015_toyota_fortuner.glb`,
    fallbackPath: 'procedural:nissan-4x4',
    targetLength: 4.80,
    kind: 'bakkie',
    trafficKind: 'bakkie',
    allowBodyTint: true,
    defaultColor: '#475569',
  },
  {
    id: 'ford-transit-l2h2',
    label: 'Ford Transit Delivery Van',
    path: `${ASSET_BASE}ford_transit_l2h2.glb`,
    fallbackPath: `${ASSET_BASE}ford_transit_l2h2.glb`,
    targetLength: 5.53,
    kind: 'bakkie',
    trafficKind: 'bakkie',
    hasSaRibbon: false,
    deliveryLivery: true,
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'toyota-hiace-glx-2020',
    label: 'Toyota Quantum GLX Minibus',
    path: `${ASSET_BASE}toyota_hiace_passenger_van_l2h3_glx_2020.glb`,
    fallbackPath: `${ASSET_BASE}toyota_hiace_passenger_van_l2h3_glx_2020.glb`,
    targetLength: 5.38,
    kind: 'taxi',
    trafficKind: 'rival-taxi',
    hasSaRibbon: true,
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
];

/**
 * Dedicated Emergency & Tactical Response GLB Roster (patrols, roadblocks, pursuits, medical response).
 */
export const EMERGENCY_GLB_MODELS: GlbVehicleRosterEntry[] = [
  {
    id: 'metro-gti-mk7',
    label: 'Metro Police Golf GTI Mk7',
    path: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    fallbackPath: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    targetLength: 4.27,
    kind: 'metro',
    trafficKind: 'metro',
    sirenStyle: 'saps',
    sapsLivery: 'metro',
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'wc-traffic-unmarked-gti',
    label: 'WC Traffic Unmarked Golf GTI Mk7',
    path: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    fallbackPath: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    targetLength: 4.27,
    kind: 'metro',
    trafficKind: 'metro',
    sirenStyle: 'saps',
    hiddenWindowLights: true,
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'saps-detective-nissan-4x4',
    label: 'SAPS Detective Unmarked SUV',
    path: `${ASSET_BASE}nissan_4x4.glb`,
    fallbackPath: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    targetLength: 5.05,
    kind: 'saps',
    trafficKind: 'saps',
    sirenStyle: 'saps',
    hiddenWindowLights: true,
    allowBodyTint: true,
    defaultColor: '#1e293b',
  },
  {
    id: 'metro-navara-2021',
    label: 'Metro Police Tactical SUV',
    path: `${ASSET_BASE}nissan_navara_2021_calibre_e.glb`,
    fallbackPath: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    targetLength: 5.05,
    kind: 'metro',
    trafficKind: 'metro',
    sirenStyle: 'saps',
    sapsLivery: 'metro',
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'saps-navara-2021',
    label: 'SAPS Tactical Response SUV',
    path: `${ASSET_BASE}nissan_navara_2021_calibre_e.glb`,
    fallbackPath: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    targetLength: 5.05,
    kind: 'saps',
    trafficKind: 'saps',
    sirenStyle: 'saps',
    sapsLivery: 'saps',
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'saps-gti-mk7',
    label: 'SAPS Highway Patrol GTI Mk7',
    path: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    fallbackPath: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    targetLength: 4.27,
    kind: 'saps',
    trafficKind: 'saps',
    sirenStyle: 'saps',
    sapsLivery: 'saps',
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'saps-corolla-e180',
    label: 'SAPS Visible Policing Corolla',
    path: `${ASSET_BASE}2014_toyota_corolla_e180_eu_with_interior.glb`,
    fallbackPath: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    targetLength: 4.62,
    kind: 'saps',
    trafficKind: 'saps',
    sirenStyle: 'saps',
    sapsLivery: 'saps',
    allowBodyTint: true,
    defaultColor: '#f8fafc',
  },
  {
    id: 'saps-gti-4',
    label: 'SAPS Highway GTI Unit',
    path: `${ASSET_BASE}Saps_GTI-Update4.glb`,
    fallbackPath: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    targetLength: 4.28,
    kind: 'saps',
    trafficKind: 'saps',
    sirenStyle: 'saps',
    sapsLivery: 'saps',
  },
  {
    id: 'saps-gti-5',
    label: 'SAPS Interceptor GTI',
    path: `${ASSET_BASE}Saps_GTI-Update5.glb`,
    fallbackPath: `${ASSET_BASE}2014_volkswagen_golf_gti_mk7.glb`,
    targetLength: 4.28,
    kind: 'metro',
    trafficKind: 'metro',
    sirenStyle: 'saps',
    sapsLivery: 'metro',
  },
  {
    id: 'saps-hilux-3',
    label: 'SAPS Prisoner Transporter Van',
    path: `${ASSET_BASE}Saps_Hilux-Update3.glb`,
    fallbackPath: `${ASSET_BASE}ford_transit_l2h2.glb`,
    targetLength: 5.53,
    kind: 'saps',
    trafficKind: 'saps',
    sirenStyle: 'saps',
    sapsLivery: 'saps',
  },
  {
    id: 'trt-chevrolet-trailblazer',
    label: 'SAPS TRT Chevrolet Trailblazer V8 (Unmarked)',
    path: `${ASSET_BASE}2007_chevrolet_trailblazer.glb`,
    fallbackPath: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    targetLength: 4.92,
    kind: 'security',
    trafficKind: 'security',
    sirenStyle: 'saps',
    hiddenWindowLights: true,
    allowBodyTint: true,
    defaultColor: '#0b0f17',
  },
  {
    id: 'trt-suburban-cruiser',
    label: 'SAPS TRT Suburban Tactical V8 (Unmarked)',
    path: `${ASSET_BASE}suburban_sheriff_cruiser.glb`,
    fallbackPath: `${ASSET_BASE}2018_ford_everestendeavour.glb`,
    targetLength: 5.55,
    kind: 'security',
    trafficKind: 'security',
    sirenStyle: 'saps',
    hiddenWindowLights: true,
    allowBodyTint: true,
    defaultColor: '#0b0f17',
  },
  {
    id: 'wc-ems-ambulance',
    label: 'WC EMS 10177 Ambulance',
    path: `${ASSET_BASE}ambulance_with_interior.glb`,
    fallbackPath: `${ASSET_BASE}ford_transit_l2h2.glb`,
    targetLength: 5.60,
    kind: 'ambulance',
    trafficKind: 'ambulance',
    sirenStyle: 'ambulance',
    ambulanceLights: true,
  },
];

export const WORLD_HALF_SIZE = 740;
export const ROAD_WIDTH = 18;
export const LANE_CENTER_OFFSET = 4.5; // Exact center of each 9m half-road (SA left-hand driving)
export const INTERSECTION_CURVE_RADIUS = 8.5;

// Expanded 6x6 arterial grid coordinates in meters (~1.48km x 1.48km Cape Town basin)
export const X_ROADS = [-560, -340, -120, 120, 340, 560];
export const Z_ROADS = [-520, -300, -80, 140, 340, 540];

/**
 * Right-handed Y-up South African LEFT-hand lane offset.
 * - Along X road (+X east => rotation.y = +PI/2): left side is -Z (-LANE_CENTER_OFFSET)
 * - Along X road (-X west => rotation.y = -PI/2): left side is +Z (+LANE_CENTER_OFFSET)
 * - Along Z road (+Z south => rotation.y = 0):    left side is +X (+LANE_CENTER_OFFSET)
 * - Along Z road (-Z north => rotation.y = PI):   left side is -X (-LANE_CENTER_OFFSET)
 */
export function getLeftHandLaneOffset(axis: 'x' | 'z', dir: 1 | -1): number {
  if (axis === 'x') return dir === 1 ? -LANE_CENTER_OFFSET : LANE_CENTER_OFFSET;
  return dir === 1 ? LANE_CENTER_OFFSET : -LANE_CENTER_OFFSET;
}

export function getLeftHandLaneHeading(axis: 'x' | 'z', dir: 1 | -1): number {
  if (axis === 'x') return dir === 1 ? Math.PI / 2 : -Math.PI / 2;
  return dir === 1 ? 0 : Math.PI;
}

export interface ParkingLotZone {
  id: string;
  name: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export const PARKING_LOTS: ParkingLotZone[] = [
  { id: 'lot-cbd', name: 'CBD Grand Parade Parking', x: -450, z: -410, halfW: 36, halfD: 26 },
  { id: 'lot-parow', name: 'Parow Centre Parking', x: -20, z: -410, halfW: 32, halfD: 24 },
  { id: 'lot-gugs', name: 'Gugulethu Mall Lot', x: -230, z: 30, halfW: 30, halfD: 22 },
  { id: 'lot-mitchells', name: 'Liberty Promenade Lot', x: -230, z: 440, halfW: 34, halfD: 24 },
];

export const CAPE_TOWN_RANKS: RankLocation[] = [
  {
    id: 'cbd',
    name: 'Cape Town CBD',
    suburb: 'Station Deck Rank',
    x: -560,
    z: -520,
    plazaX: -494,
    plazaZ: -480,
    plazaHalfW: 42,
    plazaHalfD: 22,
    bayCount: 32,
    parkedMiniCount: 14,
    color: '#f59e0b',
    fareBase: 24,
    description: 'Massive 32-bay Grand Parade & Station Deck commuter terminus under Table Mountain.',
  },
  {
    id: 'parow',
    name: 'Parow',
    suburb: 'Voortrekker Rd Rank',
    x: -120,
    z: -520,
    plazaX: -62,
    plazaZ: -480,
    plazaHalfW: 34,
    plazaHalfD: 22,
    bayCount: 24,
    parkedMiniCount: 11,
    color: '#38bdf8',
    fareBase: 18,
    description: 'Expansive 24-bay Voortrekker Road commercial rank with twin covered lanes.',
  },
  {
    id: 'bellville',
    name: 'Bellville',
    suburb: 'Bellville Interchange',
    x: 560,
    z: -520,
    plazaX: 490,
    plazaZ: -478,
    plazaHalfW: 44,
    plazaHalfD: 22,
    bayCount: 34,
    parkedMiniCount: 15,
    color: '#a855f7',
    fareBase: 22,
    description: 'Major 34-bay northern suburbs taxi & train transport interchange.',
  },
  {
    id: 'gugulethu',
    name: 'Gugulethu',
    suburb: 'NY1 / Gugs Square',
    x: -340,
    z: 140,
    plazaX: -308,
    plazaZ: 170,
    color: '#22c55e',
    fareBase: 16,
    description: 'Iconic NY1 township corridor with braai stands, music, and dense commuters.',
  },
  {
    id: 'delft',
    name: 'Delft',
    suburb: 'Delft Main Rd Rank',
    x: 560,
    z: 140,
    plazaX: 528,
    plazaZ: 170,
    color: '#fb923c',
    fareBase: 20,
    description: 'Fast-growing eastern rank near the R300 with sandy shoulders & potholes.',
  },
  {
    id: 'mitchells-plain',
    name: 'Mitchells Plain',
    suburb: 'Town Centre Rank',
    x: -340,
    z: 540,
    plazaX: -308,
    plazaZ: 510,
    color: '#ec4899',
    fareBase: 21,
    description: 'Massive Cape Flats plaza rank serving Spine Rd and AZ Berman.',
  },
  {
    id: 'khayelitsha',
    name: 'Khayelitsha',
    suburb: 'Site C / Makhaza Rank',
    x: 560,
    z: 540,
    plazaX: 528,
    plazaZ: 510,
    color: '#ef4444',
    fareBase: 25,
    description: 'High-energy eastern rank along Spine Rd & N2 expressway.',
  },
];

export interface PetrolStation {
  id: string;
  name: string;
  brand: string;
  storeName: string;
  x: number;
  z: number;
  pricePerLiter: number;
}

export const PETROL_STATIONS: PetrolStation[] = [
  { id: 'fuel-cbd', name: 'CBD Forecourt', brand: 'Engen', storeName: 'Engen QuickShop CBD', x: -430, z: -520, pricePerLiter: 24.5 },
  { id: 'fuel-parow', name: 'Parow Motors', brand: 'Astron', storeName: 'FreshStop Parow', x: 56, z: -300, pricePerLiter: 24.2 },
  { id: 'fuel-bellville', name: 'Bellville Shell', brand: 'Shell', storeName: 'Shell Select Bellville', x: 230, z: -520, pricePerLiter: 24.4 },
  { id: 'fuel-gugs', name: 'NY1 Express Fuel', brand: 'Engen', storeName: 'QuickShop NY1 Gugulethu', x: -60, z: 140, pricePerLiter: 23.8 },
  { id: 'fuel-khaya', name: 'Site C Fuel', brand: 'Total', storeName: 'Bonjour Store Site C', x: 230, z: 340, pricePerLiter: 23.9 },
];

export interface ShopLocation {
  id: string;
  name: string;
  category: 'cafe' | 'spaza' | 'superette' | 'market' | 'bakery';
  accentColor: string;
  awningColor: string;
  x: number;
  z: number;
  rotationY: number; // faces road
  roadX: number;
  roadZ: number;
}

export const SHOPS: ShopLocation[] = [
  {
    id: 'shop-cbd-cafe',
    name: 'Long St Corner Café',
    category: 'cafe',
    accentColor: '#f59e0b',
    awningColor: '#b45309',
    x: -540,
    z: -410,
    rotationY: -Math.PI / 2,
    roadX: -560,
    roadZ: -410,
  },
  {
    id: 'shop-woodstock-bakery',
    name: 'Woodstock Bakery & Deli',
    category: 'bakery',
    accentColor: '#fb7185',
    awningColor: '#be123c',
    x: -320,
    z: -190,
    rotationY: -Math.PI / 2,
    roadX: -340,
    roadZ: -190,
  },
  {
    id: 'shop-parow-plaza',
    name: 'Parow QuickMart',
    category: 'superette',
    accentColor: '#38bdf8',
    awningColor: '#0369a1',
    x: -230,
    z: -500,
    rotationY: Math.PI,
    roadX: -230,
    roadZ: -520,
  },
  {
    id: 'shop-bellville-express',
    name: 'Bellville Express Store',
    category: 'superette',
    accentColor: '#a855f7',
    awningColor: '#6b21a8',
    x: 230,
    z: -280,
    rotationY: Math.PI,
    roadX: 230,
    roadZ: -300,
  },
  {
    id: 'shop-gugs-spaza',
    name: 'NY1 Mzansi Spaza',
    category: 'spaza',
    accentColor: '#22c55e',
    awningColor: '#15803d',
    x: -230,
    z: 160,
    rotationY: Math.PI,
    roadX: -230,
    roadZ: 140,
  },
  {
    id: 'shop-delft-market',
    name: 'Delft Superette',
    category: 'market',
    accentColor: '#fb923c',
    awningColor: '#c2410c',
    x: 450,
    z: -60,
    rotationY: Math.PI,
    roadX: 450,
    roadZ: -80,
  },
  {
    id: 'shop-mitchells-mart',
    name: 'Mitchells Plain Cash & Carry',
    category: 'market',
    accentColor: '#facc15',
    awningColor: '#a16207',
    x: -230,
    z: 520,
    rotationY: 0,
    roadX: -230,
    roadZ: 540,
  },
  {
    id: 'shop-khaya-mini',
    name: 'Site C Mini-Mart',
    category: 'spaza',
    accentColor: '#14b8a6',
    awningColor: '#0f766e',
    x: 450,
    z: 360,
    rotationY: Math.PI,
    roadX: 450,
    roadZ: 340,
  },
];

export interface PoliceStationLocation {
  id: string;
  name: string;
  area: string;
  x: number;
  z: number;
  rotationY: number; // +Z in local group faces toward road
  roadX: number;
  roadZ: number;
  patrolRosterId: string;
}

export const POLICE_STATIONS: PoliceStationLocation[] = [
  {
    id: 'saps-cbd',
    name: 'SAPS Cape Town Central',
    area: 'Cape Town CBD',
    x: -450,
    z: -322,
    rotationY: 0,
    roadX: -450,
    roadZ: -300,
    patrolRosterId: 'saps-gti-4',
  },
  {
    id: 'saps-woodstock',
    name: 'SAPS Woodstock',
    area: 'Woodstock / Salt River',
    x: -230,
    z: -278,
    rotationY: Math.PI,
    roadX: -230,
    roadZ: -300,
    patrolRosterId: 'metro-gti-mk7',
  },
  {
    id: 'saps-parow',
    name: 'SAPS Parow',
    area: 'Parow',
    x: 0,
    z: -322,
    rotationY: 0,
    roadX: 0,
    roadZ: -300,
    patrolRosterId: 'saps-corolla-e180',
  },
  {
    id: 'saps-bellville',
    name: 'SAPS Bellville',
    area: 'Bellville',
    x: 230,
    z: -498,
    rotationY: Math.PI,
    roadX: 230,
    roadZ: -520,
    patrolRosterId: 'saps-navara-2021',
  },
  {
    id: 'saps-gugulethu',
    name: 'SAPS Gugulethu',
    area: 'Gugulethu / Athlone',
    x: -230,
    z: -58,
    rotationY: Math.PI,
    roadX: -230,
    roadZ: -80,
    patrolRosterId: 'saps-hilux-3',
  },
  {
    id: 'saps-delft',
    name: 'SAPS Delft',
    area: 'Delft',
    x: 450,
    z: 118,
    rotationY: 0,
    roadX: 450,
    roadZ: 140,
    patrolRosterId: 'metro-navara-2021',
  },
  {
    id: 'saps-mitchells-plain',
    name: 'SAPS Mitchells Plain',
    area: 'Mitchells Plain',
    x: -230,
    z: 318,
    rotationY: 0,
    roadX: -230,
    roadZ: 340,
    patrolRosterId: 'saps-gti-5',
  },
  {
    id: 'saps-khayelitsha',
    name: 'SAPS Khayelitsha',
    area: 'Khayelitsha',
    x: 450,
    z: 518,
    rotationY: 0,
    roadX: 450,
    roadZ: 540,
    patrolRosterId: 'metro-gti-mk7',
  },
];

export interface PotholeSpot {
  id: string;
  x: number;
  z: number;
  radius: number;
  depth: number;
}

export const POTHOLES: PotholeSpot[] = [
  { id: 'ph1', x: -340, z: -180, radius: 2.2, depth: 0.7 },
  { id: 'ph2', x: -230, z: 140, radius: 2.5, depth: 0.9 },
  { id: 'ph3', x: 10, z: 140, radius: 2.0, depth: 0.65 },
  { id: 'ph4', x: 560, z: -160, radius: 2.6, depth: 0.95 },
  { id: 'ph5', x: 450, z: 340, radius: 2.3, depth: 0.8 },
  { id: 'ph6', x: -340, z: 390, radius: 2.4, depth: 0.85 },
  { id: 'ph7', x: 10, z: 540, radius: 2.1, depth: 0.75 },
  { id: 'ph8', x: 340, z: -380, radius: 1.9, depth: 0.6 },
  { id: 'ph9', x: -560, z: -360, radius: 2.2, depth: 0.7 },
  { id: 'ph10', x: 560, z: 280, radius: 2.5, depth: 0.9 },
  { id: 'ph11', x: -120, z: 340, radius: 2.2, depth: 0.8 },
  { id: 'ph12', x: 240, z: -80, radius: 2.0, depth: 0.7 },
  { id: 'ph13', x: -450, z: -80, radius: 2.1, depth: 0.75 },
  { id: 'ph14', x: 120, z: 440, radius: 2.4, depth: 0.85 },
];

export interface RoadblockZone {
  id: string;
  name: string;
  agency: 'SAPS' | 'Metro Police';
  x: number;
  z: number;
  orientation: 'ns' | 'ew';
}

export const ROADBLOCKS: RoadblockZone[] = [
  { id: 'rb-n2', name: 'N2 Borcherds Quarry Blockade', agency: 'SAPS', x: 0, z: 140, orientation: 'ew' },
  { id: 'rb-r300', name: 'R300 Delft Checkpoint', agency: 'Metro Police', x: 560, z: -220, orientation: 'ns' },
  { id: 'rb-m7', name: 'Mitchells Plain Vanguard Blitz', agency: 'Metro Police', x: -340, z: 280, orientation: 'ns' },
  { id: 'rb-n1', name: 'N1 Goodwood Speed Trap', agency: 'Metro Police', x: 120, z: -410, orientation: 'ns' },
  { id: 'rb-khaya', name: 'Spine Rd Makhaza Roadblock', agency: 'SAPS', x: 240, z: 540, orientation: 'ew' },
];

export interface TrafficLightNode {
  id: string;
  x: number;
  z: number;
  phaseOffset: number;
}

export const TRAFFIC_LIGHTS: TrafficLightNode[] = [
  { id: 'tl-1', x: -560, z: -300, phaseOffset: 2 },
  { id: 'tl-2', x: -340, z: -300, phaseOffset: 0 },
  { id: 'tl-3', x: -120, z: -300, phaseOffset: 8 },
  { id: 'tl-4', x: 120, z: -300, phaseOffset: 4 },
  { id: 'tl-5', x: 340, z: -300, phaseOffset: 10 },
  { id: 'tl-6', x: 560, z: -300, phaseOffset: 6 },
  { id: 'tl-7', x: -340, z: -520, phaseOffset: 1 },
  { id: 'tl-8', x: 120, z: -520, phaseOffset: 5 },
  { id: 'tl-9', x: 340, z: -520, phaseOffset: 3 },
  { id: 'tl-10', x: -560, z: -80, phaseOffset: 7 },
  { id: 'tl-11', x: -340, z: -80, phaseOffset: 4 },
  { id: 'tl-12', x: -120, z: -80, phaseOffset: 9 },
  { id: 'tl-13', x: 120, z: -80, phaseOffset: 2 },
  { id: 'tl-14', x: 340, z: -80, phaseOffset: 6 },
  { id: 'tl-15', x: 560, z: -80, phaseOffset: 11 },
  { id: 'tl-16', x: -560, z: 140, phaseOffset: 3 },
  { id: 'tl-17', x: -120, z: 140, phaseOffset: 8 },
  { id: 'tl-18', x: 120, z: 140, phaseOffset: 1 },
  { id: 'tl-19', x: 340, z: 140, phaseOffset: 5 },
  { id: 'tl-20', x: -340, z: 340, phaseOffset: 10 },
  { id: 'tl-21', x: -120, z: 340, phaseOffset: 2 },
  { id: 'tl-22', x: 120, z: 340, phaseOffset: 7 },
  { id: 'tl-23', x: 340, z: 340, phaseOffset: 4 },
  { id: 'tl-24', x: 560, z: 340, phaseOffset: 9 },
  { id: 'tl-25', x: 120, z: 540, phaseOffset: 6 },
];

export const RANK_PLAZA_HALF_W = 15;
export const RANK_PLAZA_HALF_D = 12;

export function getRankHalfSize(r: RankLocation): { halfW: number; halfD: number } {
  return {
    halfW: r.plazaHalfW ?? RANK_PLAZA_HALF_W,
    halfD: r.plazaHalfD ?? RANK_PLAZA_HALF_D,
  };
}

export function getRankFeederZ(r: RankLocation): number {
  if ((r.bayCount ?? 5) > 10) {
    const sz = r.plazaZ >= r.z ? 1 : -1;
    return r.plazaZ - sz * 14;
  }
  return r.plazaZ;
}

export function isPointOnRoad(x: number, z: number, margin = 1): boolean {
  const half = ROAD_WIDTH / 2 + margin;
  for (const rx of X_ROADS) {
    if (Math.abs(x - rx) <= half && z >= -560 && z <= 580) return true;
  }
  for (const rz of Z_ROADS) {
    if (Math.abs(z - rz) <= half && x >= -600 && x <= 600) return true;
  }
  // Curved intersection corner fillets
  const cornerBound = ROAD_WIDTH / 2 + INTERSECTION_CURVE_RADIUS;
  for (const rx of X_ROADS) {
    const dx = Math.abs(x - rx);
    if (dx > cornerBound) continue;
    for (const rz of Z_ROADS) {
      const dz = Math.abs(z - rz);
      if (dz <= cornerBound) {
        const distFromCurbCenter = Math.hypot(cornerBound - dx, cornerBound - dz);
        if (distFromCurbCenter >= INTERSECTION_CURVE_RADIUS - margin) {
          return true;
        }
      }
    }
  }
  for (const lot of PARKING_LOTS) {
    if (Math.abs(x - lot.x) <= lot.halfW + margin && Math.abs(z - lot.z) <= lot.halfD + margin) {
      return true;
    }
  }
  for (const r of CAPE_TOWN_RANKS) {
    const { halfW, halfD } = getRankHalfSize(r);
    if (Math.abs(x - r.plazaX) <= halfW + margin && Math.abs(z - r.plazaZ) <= halfD + margin) {
      return true;
    }
    const feederZ = getRankFeederZ(r);
    const minX = Math.min(r.x, r.plazaX);
    const maxX = Math.max(r.x, r.plazaX);
    if (x >= minX - margin && x <= maxX + margin && Math.abs(z - feederZ) <= 6.5 + margin) {
      return true;
    }
    const minZ = Math.min(r.z, r.plazaZ);
    const maxZ = Math.max(r.z, r.plazaZ);
    if (z >= minZ - margin && z <= maxZ + margin && Math.abs(x - r.plazaX) <= 6.5 + margin) {
      return true;
    }
  }
  return false;
}

export function getNearestRank(x: number, z: number): { rank: RankLocation; dist: number } {
  let best = CAPE_TOWN_RANKS[0];
  let bestDist = Infinity;
  for (const r of CAPE_TOWN_RANKS) {
    const { halfW, halfD } = getRankHalfSize(r);
    const clampedX = Math.max(r.plazaX - halfW, Math.min(x, r.plazaX + halfW));
    const clampedZ = Math.max(r.plazaZ - halfD, Math.min(z, r.plazaZ + halfD));
    const d = Math.min(Math.hypot(x - r.x, z - r.z), Math.hypot(x - clampedX, z - clampedZ));
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return { rank: best, dist: bestDist };
}

export function getDistrictName(x: number, z: number): string {
  const { rank, dist } = getNearestRank(x, z);
  if (dist < 80) return `${rank.name} (${rank.suburb})`;
  if (z < -260) return x < -200 ? 'Woodstock / Salt River N2' : x > 200 ? 'Bellville / Goodwood' : 'Parow Voortrekker Rd';
  if (z < 200) return x < 0 ? 'Gugulethu / Athlone' : 'Delft / Blue Downs';
  return x < 80 ? 'Mitchells Plain / Spine Rd' : 'Khayelitsha / Site C';
}
