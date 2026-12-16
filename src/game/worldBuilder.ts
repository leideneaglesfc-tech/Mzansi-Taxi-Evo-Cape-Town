import * as THREE from 'three';
import {
  CAPE_TOWN_RANKS,
  PARKING_LOTS,
  PETROL_STATIONS,
  POTHOLES,
  RANK_PLAZA_HALF_D,
  RANK_PLAZA_HALF_W,
  ROADBLOCKS,
  ROAD_WIDTH,
  TRAFFIC_LIGHTS,
  WORLD_HALF_SIZE,
  X_ROADS,
  Z_ROADS,
  isPointOnRoad,
} from './mapData';
import { createCivilianVehicle } from './models';

export interface TrafficLightMeshes {
  red: THREE.Mesh;
  amber: THREE.Mesh;
  green: THREE.Mesh;
  phaseOffset: number;
  x: number;
  z: number;
}

export interface StaticCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  kind: 'building' | 'car' | 'tree' | 'barrier';
}

export interface WorldRefs {
  trafficLightMeshes: TrafficLightMeshes[];
  rankBeaconRings: THREE.Mesh[];
  roadMat: THREE.MeshPhysicalMaterial;
  oceanMat: THREE.MeshStandardMaterial;
  colliders: StaticCollider[];
  starField: THREE.Points;
  lampGlowMats: THREE.MeshStandardMaterial[];
  lampPools: THREE.Mesh[];
}

function makeAsphaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#272a30';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 30 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#474f3b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(138, 120, 88, 0.25)' : 'rgba(54, 72, 42, 0.28)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRankSignTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase(), 256, 82);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '24px sans-serif';
  ctx.fillText(subtitle, 256, 126);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCapeTownWorld(scene: THREE.Scene, maxAnisotropy: number): WorldRefs {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // 1. Extended Ground Terrain & Table Bay Ocean
  const groundTex = makeGroundTexture();
  groundTex.anisotropy = maxAnisotropy;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  const oceanMat = new THREE.MeshStandardMaterial({ color: 0x0e4d6e, roughness: 0.22, metalness: 0.45 });
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 540),
    oceanMat
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.01, -660);
  worldGroup.add(ocean);

  // 2. Iconic Table Mountain, Devil's Peak & Lion's Head Backdrop
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92, flatShading: true });
  const fynbosMat = new THREE.MeshStandardMaterial({ color: 0x3b4d36, roughness: 0.94, flatShading: true });

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(165, 225, 118, 7), mountainMat);
  tableBase.position.set(-290, 58, -470);
  tableBase.scale.set(1.65, 1, 0.72);
  worldGroup.add(tableBase);

  const tablePlateau = new THREE.Mesh(new THREE.BoxGeometry(270, 92, 96), mountainMat);
  tablePlateau.position.set(-290, 68, -470);
  worldGroup.add(tablePlateau);

  const devilsPeak = new THREE.Mesh(new THREE.ConeGeometry(88, 128, 6), fynbosMat);
  devilsPeak.position.set(-100, 62, -460);
  worldGroup.add(devilsPeak);

  const lionsHead = new THREE.Mesh(new THREE.ConeGeometry(72, 102, 7), fynbosMat);
  lionsHead.position.set(-485, 49, -430);
  worldGroup.add(lionsHead);

  // 3. Drivable Asphalt Road Grid (Y = 0.03 offset to eliminate Z-fighting)
  const asphaltTex = makeAsphaltTexture();
  asphaltTex.anisotropy = maxAnisotropy;
  const roadMat = new THREE.MeshPhysicalMaterial({
    map: asphaltTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.06,
    clearcoat: 0.0,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.45,
  });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });

  const roadLen = 560;
  X_ROADS.forEach((rx) => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, 0.03, 10);
    road.receiveShadow = true;
    worldGroup.add(road);

    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, roadLen), lineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(rx, 0.05, 10);
    worldGroup.add(centerLine);
  });

  Z_ROADS.forEach((rz) => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(580, ROAD_WIDTH), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.04, rz);
    road.receiveShadow = true;
    worldGroup.add(road);

    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(580, 0.28), whiteLineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(0, 0.06, rz);
    worldGroup.add(centerLine);
  });

  const colliders: StaticCollider[] = [];
  const lampGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampPools: THREE.Mesh[] = [];

  // 3b. Parking Plazas with White Stall Lines, Streetlamps & Parked Cars (like realistic driving sims)
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 });
  const parkedPalette = ['#f8fafc', '#0f766e', '#dc2626', '#2563eb', '#475569', '#eab308'];
  let parkedIdx = 0;

  PARKING_LOTS.forEach((lot) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(lot.halfW * 2, lot.halfD * 2), roadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(lot.x, 0.045, lot.z);
    pad.receiveShadow = true;
    worldGroup.add(pad);

    // Painted white parking bay lines (2 rows)
    const rowOffsets = [-lot.halfD + 7.5, lot.halfD - 7.5];
    rowOffsets.forEach((rzOff, rIdx) => {
      for (let bx = -lot.halfW + 6; bx <= lot.halfW - 6; bx += 4.2) {
        const stallLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.2), whiteLineMat);
        stallLine.rotation.x = -Math.PI / 2;
        stallLine.position.set(lot.x + bx, 0.065, lot.z + rzOff);
        worldGroup.add(stallLine);

        // Place parked cars in ~55% of bays, leaving plenty of open spaces to park & drift
        if ((Math.abs(Math.round(bx)) + rIdx) % 2 === 0 && bx < lot.halfW - 9) {
          const carCol = parkedPalette[parkedIdx % parkedPalette.length];
          const kind = parkedIdx % 3 === 0 ? 'bakkie' : 'sedan';
          parkedIdx++;
          const { group } = createCivilianVehicle(kind, carCol);
          const carX = lot.x + bx + 2.1;
          const carZ = lot.z + rzOff;
          group.position.set(carX, 0, carZ);
          group.rotation.y = rIdx === 0 ? 0 : Math.PI;
          worldGroup.add(group);
          colliders.push({ x: carX, z: carZ, halfW: 1.05, halfD: 2.35, kind: 'car' });
        }
      }
    });

    // Boulevard streetlamps + carport roof shelter over northern parking row
    const carportLen = lot.halfW * 1.75;
    const carportZ = lot.z - lot.halfD + 7.5;
    const carportRoof = new THREE.Mesh(
      new THREE.BoxGeometry(carportLen, 0.14, 5.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.62 })
    );
    carportRoof.position.set(lot.x, 3.85, carportZ);
    carportRoof.rotation.x = 0.06;
    carportRoof.castShadow = true;
    const carportTrim = new THREE.Mesh(
      new THREE.BoxGeometry(carportLen + 0.08, 0.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    carportTrim.position.set(lot.x, 3.68, carportZ + 2.88);
    worldGroup.add(carportRoof, carportTrim);

    [-lot.halfW + 3, 0, lot.halfW - 3].forEach((lx) => {
      const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.9, 8), lampPoleMat);
      cPost.position.set(lot.x + lx, 1.95, carportZ - 2.65);
      cPost.castShadow = true;
      const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.5), lampPoleMat);
      cArm.position.set(lot.x + lx, 3.74, carportZ);
      worldGroup.add(cPost, cArm);
      colliders.push({ x: lot.x + lx, z: carportZ - 2.65, halfW: 0.25, halfD: 0.25, kind: 'barrier' });

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 8), lampPoleMat);
      pole.position.set(lot.x + lx, 3.6, lot.z + lot.halfD - 1.5);
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde68a,
        emissiveIntensity: 0.3,
      });
      lampGlowMats.push(glowMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), glowMat);
      bulb.position.set(lot.x + lx, 7.2, lot.z + lot.halfD - 1.9);
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(7.5, 20),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.0, depthWrite: false })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lot.x + lx, 0.068, lot.z + lot.halfD - 3.2);
      lampPools.push(pool);
      worldGroup.add(pole, bulb, pool);
    });
  });

  // 4. Potholes
  const craterMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.98 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.95 });
  POTHOLES.forEach((ph) => {
    const rim = new THREE.Mesh(new THREE.CircleGeometry(ph.radius, 14), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(ph.x, 0.07, ph.z);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(ph.radius * 0.74, 14), craterMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(ph.x, 0.075, ph.z);
    worldGroup.add(rim, hole);
  });

  // 5. 7 Cape Town Covered Parking Taxi Ranks (Paved Bays, Feeder Aprons, Boarding Platforms, Cantilevered Roof Shelters, Signboards)
  const rankBeaconRings: THREE.Mesh[] = [];
  const rankSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.76, roughness: 0.34 });
  const rankRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.42 });
  const concretePlatformMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.05 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });

  CAPE_TOWN_RANKS.forEach((rank, rIdx) => {
    const sx = rank.plazaX >= rank.x ? 1 : -1;
    const sz = rank.plazaZ >= rank.z ? 1 : -1;

    // Seamless asphalt parking plaza + two wide feeder driveways to arterial roads
    const plazaPad = new THREE.Mesh(
      new THREE.PlaneGeometry(RANK_PLAZA_HALF_W * 2, RANK_PLAZA_HALF_D * 2),
      roadMat
    );
    plazaPad.rotation.x = -Math.PI / 2;
    plazaPad.position.set(rank.plazaX, 0.046, rank.plazaZ);
    plazaPad.receiveShadow = true;
    worldGroup.add(plazaPad);

    const xFeederLen = Math.abs(rank.plazaX - rank.x);
    const xFeeder = new THREE.Mesh(new THREE.PlaneGeometry(xFeederLen, 11.5), roadMat);
    xFeeder.rotation.x = -Math.PI / 2;
    xFeeder.position.set((rank.x + rank.plazaX) / 2, 0.043, rank.plazaZ);
    xFeeder.receiveShadow = true;
    worldGroup.add(xFeeder);

    const zFeederLen = Math.abs(rank.plazaZ - rank.z);
    const zFeeder = new THREE.Mesh(new THREE.PlaneGeometry(11.5, zFeederLen), roadMat);
    zFeeder.rotation.x = -Math.PI / 2;
    zFeeder.position.set(rank.plazaX, 0.043, (rank.z + rank.plazaZ) / 2);
    zFeeder.receiveShadow = true;
    worldGroup.add(zFeeder);

    const g = new THREE.Group();
    g.position.set(rank.plazaX, 0, rank.plazaZ);

    const rankAccentMat = new THREE.MeshStandardMaterial({ color: rank.color, roughness: 0.4, metalness: 0.2 });

    // Raised concrete commuter boarding platform along inner flank (sz * 8.2)
    const platZ = sz * 8.2;
    const platform = new THREE.Mesh(new THREE.BoxGeometry(25, 0.22, 3.6), concretePlatformMat);
    platform.position.set(0, 0.11, platZ);
    platform.receiveShadow = true;
    g.add(platform);

    const curbStripe = new THREE.Mesh(new THREE.BoxGeometry(25.04, 0.23, 0.28), lineMat);
    curbStripe.position.set(0, 0.115, platZ - sz * 1.72);
    g.add(curbStripe);

    colliders.push({
      x: rank.plazaX,
      z: rank.plazaZ + platZ,
      halfW: 12.6,
      halfD: 1.9,
      kind: 'barrier',
    });

    // Commuter benches & protective bollards on the boarding island
    [-7.5, 0, 7.5].forEach((bx) => {
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.48), rankSteelMat);
      legL.position.set(bx - 0.8, 0.43, platZ + sz * 0.45);
      const legR = legL.clone();
      legR.position.x = bx + 0.8;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.52), benchWoodMat);
      seat.position.set(bx, 0.65, platZ + sz * 0.45);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.08), benchWoodMat);
      back.position.set(bx, 0.9, platZ + sz * 0.72);
      g.add(legL, legR, seat, back);
    });

    [-11.8, -5.8, 5.8, 11.8].forEach((bx) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8), lineMat);
      bollard.position.set(bx, 0.52, platZ - sz * 1.45);
      g.add(bollard);
    });

    // 5 Painted Yellow Taxi Parking Bays right in front of the boarding platform
    const bayLineZ = sz * 3.1;
    [-12.0, -7.2, -2.4, 2.4, 7.2, 12.0].forEach((lx) => {
      const stallDivider = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 6.2), lineMat);
      stallDivider.rotation.x = -Math.PI / 2;
      stallDivider.position.set(lx, 0.068, bayLineZ);
      g.add(stallDivider);
    });
    // Wheel stop bars & entry lane centerline
    [-9.6, -4.8, 0, 4.8, 9.6].forEach((bx) => {
      const stopBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.24), lineMat);
      stopBar.position.set(bx, 0.045, platZ - sz * 2.4);
      g.add(stopBar);
    });

    // Cantilevered Steel Roof Shelter Canopy covering all 5 bays + boarding island (4.35m clearance)
    const roofCenterZ = sz * 4.2;
    const colZ = platZ + sz * 0.1;
    const roofSignDir = -sz;

    [-11.4, -3.8, 3.8, 11.4].forEach((cx) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.45, 0.62), concretePlatformMat);
      plinth.position.set(cx, 0.34, colZ);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.3, 0.28), rankSteelMat);
      col.position.set(cx, 2.35, colZ);
      col.castShadow = true;

      // Cantilevered steel roof rafter projecting out over the 5 parking bays
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 12.6), rankSteelMat);
      rafter.position.set(cx, 4.46, roofCenterZ);
      rafter.rotation.x = sz * 0.05;

      // Diagonal steel knee brace
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 3.1), rankSteelMat);
      brace.position.set(cx, 3.65, colZ - sz * 1.15);
      brace.rotation.x = sz * 0.62;

      g.add(plinth, col, rafter, brace);
    });

    // Longitudinal purlins under the roof
    [-sz * 1.2, sz * 3.8, sz * 8.4].forEach((pz) => {
      const purlin = new THREE.Mesh(new THREE.BoxGeometry(26.0, 0.14, 0.16), rankSteelMat);
      purlin.position.set(0, 4.45 + (pz - roofCenterZ) * sz * 0.05, pz);
      g.add(purlin);
    });

    // Main corrugated steel roof deck (26.4m x 13.0m) + physical ribs + colored fascia trim
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.16, 13.0), rankRoofMat);
    shelterRoof.position.set(0, 4.65, roofCenterZ);
    shelterRoof.rotation.x = sz * 0.05;
    shelterRoof.castShadow = true;
    shelterRoof.receiveShadow = true;
    g.add(shelterRoof);

    for (let rx = -12.6; rx <= 12.6; rx += 1.4) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 13.02), rankSteelMat);
      rib.position.set(rx, 4.75, roofCenterZ);
      rib.rotation.x = sz * 0.05;
      g.add(rib);
    }

    const frontEdgeZ = roofCenterZ - sz * 6.45;
    const fasciaFront = new THREE.Mesh(new THREE.BoxGeometry(26.5, 0.34, 0.18), rankAccentMat);
    fasciaFront.position.set(0, 4.92, frontEdgeZ);
    g.add(fasciaFront);

    // Double-sided illuminated Taxi Rank Signboard mounted on the roof fascia facing incoming drivers
    const signTex = makeRankSignTexture(`${rank.name} RANK`, `${rank.suburb} · Bays 1-5`, rank.color);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 2.1, 0.28),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.38 })
    );
    signBoard.position.set(0, 6.05, frontEdgeZ);
    signBoard.rotation.y = roofSignDir > 0 ? 0 : Math.PI;
    g.add(signBoard);

    // Under-canopy warm LED luminaires + ground light pool
    const underGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde68a,
      emissiveIntensity: 0.35,
    });
    lampGlowMats.push(underGlowMat);
    [-7.2, 0, 7.2].forEach((lx) => {
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.24), underGlowMat);
      ledBar.position.set(lx, 4.42, bayLineZ);
      g.add(ledBar);
    });

    const rankLightPool = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 11.5),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.0, depthWrite: false })
    );
    rankLightPool.rotation.x = -Math.PI / 2;
    rankLightPool.position.set(0, 0.069, bayLineZ);
    lampPools.push(rankLightPool);
    g.add(rankLightPool);

    // 2 Parked Rival Ses'fikile Minibuses inside Bays 1 (-9.6) & 4 (+4.8), leaving Bays 2, 3 & 5 open for player
    [-9.6, 4.8].forEach((bayX, bIdx) => {
      const parkedCol = (rIdx + bIdx) % 2 === 0 ? '#f8fafc' : '#fef08a';
      const { group: taxiMesh } = createCivilianVehicle('rival-taxi', parkedCol);
      taxiMesh.position.set(bayX, 0, bayLineZ + sz * 0.4);
      taxiMesh.rotation.y = sz > 0 ? 0 : Math.PI;
      g.add(taxiMesh);
      colliders.push({
        x: rank.plazaX + bayX,
        z: rank.plazaZ + bayLineZ + sz * 0.4,
        halfW: 1.05,
        halfD: 2.4,
        kind: 'car',
      });
    });

    // Glowing drop-off bay ring inside open Bay 3 under the roof shelter
    const bayRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.75, 32),
      new THREE.MeshBasicMaterial({ color: rank.color, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    bayRing.rotation.x = -Math.PI / 2;
    bayRing.position.set(0, 0.08, bayLineZ);
    g.add(bayRing);
    rankBeaconRings.push(bayRing);

    worldGroup.add(g);
  });

  // 6. Petrol Stations (Canopy + Fuel Pumps + Illuminated Bay)
  PETROL_STATIONS.forEach((st) => {
    const g = new THREE.Group();
    g.position.set(st.x, 0, st.z);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.5, 9),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 })
    );
    canopy.position.set(0, 4.4, -12.5);
    canopy.castShadow = true;
    g.add(canopy);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(14.1, 0.18, 9.1),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5 })
    );
    trim.position.set(0, 4.15, -12.5);
    g.add(trim);

    [-4.2, 4.2].forEach((px) => {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 4.4, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
      );
      col.position.set(px, 2.2, -12.5);
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 1.6, 0.6),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      );
      pump.position.set(px, 0.8, -11.5);
      g.add(col, pump);
    });

    const fuelPad = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 4.8, 28),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    fuelPad.rotation.x = -Math.PI / 2;
    fuelPad.position.set(0, 0.08, -9.5);
    g.add(fuelPad);

    worldGroup.add(g);
  });

  // 7. SAPS / Metro Police Roadblock Props
  const coneGeo = new THREE.ConeGeometry(0.28, 0.72, 10);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.25 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

  ROADBLOCKS.forEach((rb) => {
    const g = new THREE.Group();
    g.position.set(rb.x, 0, rb.z);
    if (rb.orientation === 'ew') g.rotation.y = Math.PI / 2;

    [-5.5, -2.8, 0, 2.8, 5.5].forEach((cx) => {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(cx, 0.36, 0);
      g.add(cone);
    });

    const barrier = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.9, 0.24), barrierMat);
    barrier.position.set(-4.2, 0.45, 2.2);
    g.add(barrier);

    worldGroup.add(g);
  });

  // 8. Traffic Lights (Robots on dual corners of every major road intersection)
  const trafficLightMeshes: TrafficLightMeshes[] = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 });
  TRAFFIC_LIGHTS.forEach((tl) => {
    ([
      { ox: 10.5, oz: 10.5, rotY: 0 },
      { ox: -10.5, oz: -10.5, rotY: Math.PI },
    ] as const).forEach(({ ox, oz, rotY }) => {
      const g = new THREE.Group();
      g.position.set(tl.x + ox, 0, tl.z + oz);
      g.rotation.y = rotY;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 5.1, 8), poleMat);
      pole.position.y = 2.55;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.12), poleMat);
      arm.position.set(-0.6, 4.95, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.48, 0.45), poleMat);
      head.position.set(-1.1, 4.55, 0);
      g.add(pole, arm, head);

      const red = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4 })
      );
      red.position.set(-1.1, 5.0, 0.22);
      const amber = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.1 })
      );
      amber.position.set(-1.1, 4.55, 0.22);
      const green = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 })
      );
      green.position.set(-1.1, 4.1, 0.22);
      g.add(red, amber, green);

      worldGroup.add(g);
      trafficLightMeshes.push({ red, amber, green, phaseOffset: tl.phaseOffset, x: tl.x, z: tl.z });
    });
  });

  // 8b. Roadside Boulevard Streetlights (Instanced along all X_ROADS & Z_ROADS)
  const streetLampSpots: { x: number; z: number; rotY: number }[] = [];
  const nearIntersection = (x: number, z: number) =>
    X_ROADS.some((rx) => Math.abs(x - rx) < 15) && Z_ROADS.some((rz) => Math.abs(z - rz) < 15);
  const nearReservedZone = (x: number, z: number) =>
    CAPE_TOWN_RANKS.some(
      (r) =>
        Math.hypot(x - r.x, z - r.z) < 20 ||
        (Math.abs(x - r.plazaX) < RANK_PLAZA_HALF_W + 4 && Math.abs(z - r.plazaZ) < RANK_PLAZA_HALF_D + 4)
    ) ||
    PETROL_STATIONS.some((s) => Math.hypot(x - s.x, z - s.z) < 20) ||
    PARKING_LOTS.some((l) => Math.abs(x - l.x) < l.halfW + 4 && Math.abs(z - l.z) < l.halfD + 4);

  X_ROADS.forEach((rx) => {
    for (let z = -230; z <= 250; z += 56) {
      if (!nearIntersection(rx, z) && !nearReservedZone(rx, z)) {
        streetLampSpots.push({ x: rx - 10.4, z, rotY: 0 });
        streetLampSpots.push({ x: rx + 10.4, z: z + 28, rotY: Math.PI });
      }
    }
  });
  Z_ROADS.forEach((rz) => {
    for (let x = -230; x <= 230; x += 56) {
      if (!nearIntersection(x, rz) && !nearReservedZone(x, rz)) {
        streetLampSpots.push({ x, z: rz - 10.4, rotY: -Math.PI / 2 });
        streetLampSpots.push({ x: x + 28, z: rz + 10.4, rotY: Math.PI / 2 });
      }
    }
  });

  if (streetLampSpots.length > 0) {
    const slPoleGeo = new THREE.CylinderGeometry(0.08, 0.13, 6.0, 8);
    slPoleGeo.translate(0, 3.0, 0);
    const slArmGeo = new THREE.BoxGeometry(1.55, 0.1, 0.1);
    slArmGeo.translate(0.75, 5.95, 0);
    const slBulbGeo = new THREE.BoxGeometry(0.46, 0.1, 0.24);
    slBulbGeo.translate(1.4, 5.9, 0);
    const slPoolGeo = new THREE.CircleGeometry(6.8, 16);
    slPoolGeo.rotateX(-Math.PI / 2);
    slPoolGeo.translate(1.5, 0.066, 0);

    const slPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.34 });
    const slBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde047,
      emissiveIntensity: 0.3,
    });
    const slPoolMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    lampGlowMats.push(slBulbMat);

    const slPoleInst = new THREE.InstancedMesh(slPoleGeo, slPoleMat, streetLampSpots.length);
    const slArmInst = new THREE.InstancedMesh(slArmGeo, slPoleMat, streetLampSpots.length);
    const slBulbInst = new THREE.InstancedMesh(slBulbGeo, slBulbMat, streetLampSpots.length);
    const slPoolInst = new THREE.InstancedMesh(slPoolGeo, slPoolMat, streetLampSpots.length);
    lampPools.push(slPoolInst);

    const lDummy = new THREE.Object3D();
    streetLampSpots.forEach((sp, i) => {
      lDummy.position.set(sp.x, 0, sp.z);
      lDummy.rotation.set(0, sp.rotY, 0);
      lDummy.scale.setScalar(1);
      lDummy.updateMatrix();
      slPoleInst.setMatrixAt(i, lDummy.matrix);
      slArmInst.setMatrixAt(i, lDummy.matrix);
      slBulbInst.setMatrixAt(i, lDummy.matrix);
      slPoolInst.setMatrixAt(i, lDummy.matrix);
    });
    slPoleInst.instanceMatrix.needsUpdate = true;
    slArmInst.instanceMatrix.needsUpdate = true;
    slBulbInst.instanceMatrix.needsUpdate = true;
    slPoolInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(slPoleInst, slArmInst, slBulbInst, slPoolInst);
  }

  // 9. Cape Town Buildings (CBD Towers, Bellville Commercial, Township RDP & Spaza Container Shops)
  const buildingColors = [0x94a3b8, 0x64748b, 0xd6d3d1, 0xcbd5e1, 0xb45309, 0x0e7490, 0xbe123c, 0x15803d];
  const buildingMats = buildingColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.12 })
  );

  for (let gx = -320; gx <= 320; gx += 46) {
    for (let gz = -300; gz <= 320; gz += 46) {
      if (isPointOnRoad(gx, gz, 14)) continue;
      // Keep clear of rank shelters & stations & parking plazas
      if (
        CAPE_TOWN_RANKS.some(
          (r) => Math.hypot(gx - r.x, gz - r.z) < 30 || (Math.abs(gx - r.plazaX) < 25 && Math.abs(gz - r.plazaZ) < 22)
        )
      ) {
        continue;
      }
      if (PETROL_STATIONS.some((s) => Math.hypot(gx - s.x, gz - s.z) < 26)) continue;
      if (PARKING_LOTS.some((l) => Math.abs(gx - l.x) < l.halfW + 14 && Math.abs(gz - l.z) < l.halfD + 14)) continue;

      const isCBD = gx < -170 && gz < -150;
      const isTownship = gz > -20;
      const width = isCBD ? 18 + ((Math.abs(gx * 7) % 10)) : isTownship ? 8 + (Math.abs(gx) % 6) : 12 + (Math.abs(gz) % 8);
      const depth = isCBD ? 18 + ((Math.abs(gz * 3) % 10)) : isTownship ? 7 + (Math.abs(gz) % 5) : 12;
      const height = isCBD
        ? 26 + ((Math.abs(gx * gz) % 42))
        : isTownship
          ? 3.8 + ((Math.abs(gx + gz) % 4))
          : 10 + ((Math.abs(gx * 5 + gz) % 14));

      const matIdx = Math.abs(Math.floor(gx + gz)) % buildingMats.length;
      const b = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), buildingMats[matIdx]);
      b.position.set(gx, height / 2, gz);
      b.castShadow = true;
      b.receiveShadow = true;
      worldGroup.add(b);
      colliders.push({ x: gx, z: gz, halfW: width / 2, halfD: depth / 2, kind: 'building' });
    }
  }

  // 10. Instanced 3D Trees & Roadside Cape Town Palm Trees
  const palmCoords: [number, number][] = [];
  X_ROADS.forEach((rx) => {
    for (let z = -215; z <= 235; z += 44) {
      if (!nearIntersection(rx, z) && !nearReservedZone(rx, z)) {
        palmCoords.push([rx - 12.2, z + 12]);
        palmCoords.push([rx + 12.2, z - 12]);
      }
    }
  });
  Z_ROADS.forEach((rz) => {
    for (let x = -215; x <= 215; x += 48) {
      if (!nearIntersection(x, rz) && !nearReservedZone(x, rz)) {
        palmCoords.push([x + 12, rz - 12.2]);
        palmCoords.push([x - 12, rz + 12.2]);
      }
    }
  });

  if (palmCoords.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 5.6, 8);
    palmTrunkGeo.translate(0, 2.8, 0);
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.92 });
    const frondGeo = new THREE.ConeGeometry(0.45, 2.5, 5);
    frondGeo.rotateZ(-Math.PI / 2.4);
    frondGeo.scale(1, 0.25, 1);
    frondGeo.translate(1.15, -0.15, 0);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, side: THREE.DoubleSide });

    const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCoords.length);
    const palmFrondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmCoords.length * 8);
    palmTrunkInst.castShadow = true;
    palmFrondInst.castShadow = true;

    const pDummy = new THREE.Object3D();
    const pCol = new THREE.Color();
    const frondGreens = [0x2d7a47, 0x358f54, 0x256d3d, 0x40916c];

    palmCoords.forEach(([px, pz], idx) => {
      const s = 0.88 + ((idx * 13) % 25) / 100;
      const lean = ((idx % 3) - 1) * 0.04;
      pDummy.position.set(px, 0, pz);
      pDummy.rotation.set(lean, (idx * 0.9) % (Math.PI * 2), -lean);
      pDummy.scale.set(s, s, s);
      pDummy.updateMatrix();
      palmTrunkInst.setMatrixAt(idx, pDummy.matrix);

      for (let f = 0; f < 8; f++) {
        pDummy.position.set(px, 5.45 * s, pz);
        pDummy.rotation.set(0, (f / 8) * Math.PI * 2 + idx * 0.4, 0.14);
        pDummy.scale.set(s, s, s);
        pDummy.updateMatrix();
        const fIdx = idx * 8 + f;
        palmFrondInst.setMatrixAt(fIdx, pDummy.matrix);
        pCol.setHex(frondGreens[(idx + f) % frondGreens.length]);
        palmFrondInst.setColorAt(fIdx, pCol);
      }
      colliders.push({ x: px, z: pz, halfW: 0.5, halfD: 0.5, kind: 'tree' });
    });

    palmTrunkInst.instanceMatrix.needsUpdate = true;
    palmFrondInst.instanceMatrix.needsUpdate = true;
    if (palmFrondInst.instanceColor) palmFrondInst.instanceColor.needsUpdate = true;
    palmTrunkInst.computeBoundingSphere();
    palmFrondInst.computeBoundingSphere();
    worldGroup.add(palmTrunkInst, palmFrondInst);
  }

  const treeCoords: [number, number][] = [];
  for (let i = 0; i < 180; i++) {
    const angle = i * 2.39996;
    const rad = 40 + (i * 2.1);
    const tx = Math.cos(angle) * Math.min(WORLD_HALF_SIZE - 20, rad);
    const tz = Math.sin(angle) * Math.min(WORLD_HALF_SIZE - 20, rad);
    if (!isPointOnRoad(tx, tz, 13)) {
      treeCoords.push([tx, tz]);
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7);
  trunkGeo.translate(0, 1.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const canopyGeo = new THREE.DodecahedronGeometry(2.3, 1);
  canopyGeo.translate(0, 4.2, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const greens = [0x2d6a4f, 0x40916c, 0x52b788, 0x386641, 0x6a994e];

  treeCoords.forEach(([tx, tz], idx) => {
    const s = 0.85 + ((idx * 17) % 30) / 100;
    dummy.position.set(tx, 0, tz);
    dummy.rotation.y = (idx * 1.1) % (Math.PI * 2);
    dummy.scale.set(s, s * (0.9 + ((idx % 5) * 0.08)), s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    canopyInst.setMatrixAt(idx, dummy.matrix);
    cColor.setHex(greens[idx % greens.length]);
    canopyInst.setColorAt(idx, cColor);
    colliders.push({ x: tx, z: tz, halfW: 0.7, halfD: 0.7, kind: 'tree' });
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();

  worldGroup.add(trunkInst, canopyInst);

  // 11. Dusk Starfield Dome (shown in Dusk mode)
  const starCount = 420;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 680;
    starPositions[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPositions[i * 3 + 1] = 110 + Math.sin(phi) * r;
    starPositions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starField = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xf8fafc, size: 2.2, transparent: true, opacity: 0.0, fog: false })
  );
  worldGroup.add(starField);

  return {
    trafficLightMeshes,
    rankBeaconRings,
    roadMat,
    oceanMat,
    colliders,
    starField,
    lampGlowMats,
    lampPools,
  };
}
