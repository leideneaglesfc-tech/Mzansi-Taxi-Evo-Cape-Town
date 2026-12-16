import { RankLocation } from '../types/game';

export const WORLD_HALF_SIZE = 380;
export const ROAD_WIDTH = 18;

// Arterial grid coordinates in meters
export const X_ROADS = [-260, -140, 0, 140, 260];
export const Z_ROADS = [-240, -100, 40, 160, 260];

export interface ParkingLotZone {
  id: string;
  name: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export const PARKING_LOTS: ParkingLotZone[] = [
  { id: 'lot-cbd', name: 'CBD Grand Parade Parking', x: -205, z: -175, halfW: 32, halfD: 24 },
  { id: 'lot-gugs', name: 'Gugulethu Mall Lot', x: -72, z: -30, halfW: 26, halfD: 20 },
];

export const CAPE_TOWN_RANKS: RankLocation[] = [
  {
    id: 'cbd',
    name: 'Cape Town CBD',
    suburb: 'Station Deck Rank',
    x: -260,
    z: -240,
    plazaX: -233,
    plazaZ: -215,
    color: '#f59e0b',
    fareBase: 24,
    description: 'Bustling Grand Parade & Station Deck commuter hub under Table Mountain.',
  },
  {
    id: 'parow',
    name: 'Parow',
    suburb: 'Voortrekker Rd Rank',
    x: 0,
    z: -240,
    plazaX: 27,
    plazaZ: -215,
    color: '#38bdf8',
    fareBase: 18,
    description: 'Busy commercial strip along Voortrekker Road with peak-hour robots.',
  },
  {
    id: 'bellville',
    name: 'Bellville',
    suburb: 'Bellville Interchange',
    x: 260,
    z: -240,
    plazaX: 233,
    plazaZ: -215,
    color: '#a855f7',
    fareBase: 22,
    description: 'Major northern suburbs taxi & train transport interchange.',
  },
  {
    id: 'gugulethu',
    name: 'Gugulethu',
    suburb: 'NY1 / Gugs Square',
    x: -140,
    z: 40,
    plazaX: -113,
    plazaZ: 65,
    color: '#22c55e',
    fareBase: 16,
    description: 'Iconic NY1 township corridor with braai stands, music, and dense commuters.',
  },
  {
    id: 'delft',
    name: 'Delft',
    suburb: 'Delft Main Rd Rank',
    x: 260,
    z: 40,
    plazaX: 233,
    plazaZ: 65,
    color: '#fb923c',
    fareBase: 20,
    description: 'Fast-growing eastern rank near the R300 with sandy shoulders & potholes.',
  },
  {
    id: 'mitchells-plain',
    name: 'Mitchells Plain',
    suburb: 'Town Centre Rank',
    x: -140,
    z: 260,
    plazaX: -113,
    plazaZ: 235,
    color: '#ec4899',
    fareBase: 21,
    description: 'Massive Cape Flats plaza rank serving Spine Rd and AZ Berman.',
  },
  {
    id: 'khayelitsha',
    name: 'Khayelitsha',
    suburb: 'Site C / Makhaza Rank',
    x: 260,
    z: 260,
    plazaX: 233,
    plazaZ: 235,
    color: '#ef4444',
    fareBase: 25,
    description: 'High-energy eastern rank along Spine Rd & N2 expressway.',
  },
];

export interface PetrolStation {
  id: string;
  name: string;
  brand: string;
  x: number;
  z: number;
  pricePerLiter: number;
}

export const PETROL_STATIONS: PetrolStation[] = [
  { id: 'fuel-cbd', name: 'CBD Forecourt', brand: 'Engen QuickShop', x: -200, z: -240, pricePerLiter: 24.5 },
  { id: 'fuel-parow', name: 'Parow Motors', brand: 'Astron Energy', x: 70, z: -100, pricePerLiter: 24.2 },
  { id: 'fuel-khaya', name: 'Site C Fuel', brand: 'TotalEnergies', x: 140, z: 160, pricePerLiter: 23.9 },
];

export interface PotholeSpot {
  id: string;
  x: number;
  z: number;
  radius: number;
  depth: number;
}

export const POTHOLES: PotholeSpot[] = [
  { id: 'ph1', x: -140, z: -40, radius: 2.1, depth: 0.7 },
  { id: 'ph2', x: -70, z: 40, radius: 2.4, depth: 0.9 },
  { id: 'ph3', x: 70, z: 40, radius: 1.9, depth: 0.65 },
  { id: 'ph4', x: 260, z: -30, radius: 2.5, depth: 0.95 },
  { id: 'ph5', x: 200, z: 160, radius: 2.2, depth: 0.8 },
  { id: 'ph6', x: -140, z: 190, radius: 2.3, depth: 0.85 },
  { id: 'ph7', x: 40, z: 260, radius: 2.0, depth: 0.75 },
  { id: 'ph8', x: 140, z: -170, radius: 1.8, depth: 0.6 },
  { id: 'ph9', x: -260, z: -150, radius: 2.1, depth: 0.7 },
  { id: 'ph10', x: 260, z: 120, radius: 2.4, depth: 0.9 },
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
  { id: 'rb-n2', name: 'N2 Borcherds Quarry Blockade', agency: 'SAPS', x: 0, z: 40, orientation: 'ew' },
  { id: 'rb-r300', name: 'R300 Delft Checkpoint', agency: 'Metro Police', x: 260, z: -140, orientation: 'ns' },
  { id: 'rb-m7', name: 'Mitchells Plain Vanguard Blitz', agency: 'Metro Police', x: -140, z: 110, orientation: 'ns' },
];

export interface TrafficLightNode {
  id: string;
  x: number;
  z: number;
  phaseOffset: number;
}

export const TRAFFIC_LIGHTS: TrafficLightNode[] = [
  { id: 'tl-1', x: -260, z: -100, phaseOffset: 2 },
  { id: 'tl-2', x: -140, z: -100, phaseOffset: 0 },
  { id: 'tl-3', x: 0, z: -100, phaseOffset: 8 },
  { id: 'tl-4', x: 140, z: -100, phaseOffset: 4 },
  { id: 'tl-5', x: 260, z: -100, phaseOffset: 10 },
  { id: 'tl-6', x: -140, z: -240, phaseOffset: 6 },
  { id: 'tl-7', x: 140, z: -240, phaseOffset: 1 },
  { id: 'tl-8', x: -260, z: 40, phaseOffset: 5 },
  { id: 'tl-9', x: 140, z: 40, phaseOffset: 6 },
  { id: 'tl-10', x: -260, z: 160, phaseOffset: 3 },
  { id: 'tl-11', x: -140, z: 160, phaseOffset: 10 },
  { id: 'tl-12', x: 0, z: 160, phaseOffset: 2 },
  { id: 'tl-13', x: 140, z: 160, phaseOffset: 7 },
  { id: 'tl-14', x: 260, z: 160, phaseOffset: 9 },
  { id: 'tl-15', x: 0, z: 260, phaseOffset: 4 },
];

export const RANK_PLAZA_HALF_W = 15;
export const RANK_PLAZA_HALF_D = 12;

export function isPointOnRoad(x: number, z: number, margin = 1): boolean {
  const half = ROAD_WIDTH / 2 + margin;
  for (const rx of X_ROADS) {
    if (Math.abs(x - rx) <= half && z >= -260 && z <= 280) return true;
  }
  for (const rz of Z_ROADS) {
    if (Math.abs(z - rz) <= half && x >= -280 && x <= 280) return true;
  }
  for (const lot of PARKING_LOTS) {
    if (Math.abs(x - lot.x) <= lot.halfW + margin && Math.abs(z - lot.z) <= lot.halfD + margin) {
      return true;
    }
  }
  for (const r of CAPE_TOWN_RANKS) {
    if (Math.abs(x - r.plazaX) <= RANK_PLAZA_HALF_W + margin && Math.abs(z - r.plazaZ) <= RANK_PLAZA_HALF_D + margin) {
      return true;
    }
    // Feeder driveway aprons connecting rank plaza to X_ROAD & Z_ROAD
    const minX = Math.min(r.x, r.plazaX);
    const maxX = Math.max(r.x, r.plazaX);
    if (x >= minX - margin && x <= maxX + margin && Math.abs(z - r.plazaZ) <= 6 + margin) {
      return true;
    }
    const minZ = Math.min(r.z, r.plazaZ);
    const maxZ = Math.max(r.z, r.plazaZ);
    if (z >= minZ - margin && z <= maxZ + margin && Math.abs(x - r.plazaX) <= 6 + margin) {
      return true;
    }
  }
  return false;
}

export function getNearestRank(x: number, z: number): { rank: RankLocation; dist: number } {
  let best = CAPE_TOWN_RANKS[0];
  let bestDist = Infinity;
  for (const r of CAPE_TOWN_RANKS) {
    const d = Math.min(Math.hypot(x - r.x, z - r.z), Math.hypot(x - r.plazaX, z - r.plazaZ));
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return { rank: best, dist: bestDist };
}

export function getDistrictName(x: number, z: number): string {
  const { rank, dist } = getNearestRank(x, z);
  if (dist < 65) return `${rank.name} (${rank.suburb})`;
  if (z < -150) return x < -80 ? 'Woodstock / Salt River N2' : x > 100 ? 'Bellville / Goodwood' : 'Parow Voortrekker Rd';
  if (z < 90) return x < 0 ? 'Gugulethu / Athlone' : 'Delft / Blue Downs';
  return x < 40 ? 'Mitchells Plain / Spine Rd' : 'Khayelitsha / Site C';
}
