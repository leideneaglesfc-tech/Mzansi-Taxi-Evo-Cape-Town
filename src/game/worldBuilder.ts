import * as THREE from 'three';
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
  TRAFFIC_LIGHTS,
  WORLD_HALF_SIZE,
  X_ROADS,
  Z_ROADS,
  getRankFeederZ,
  getRankHalfSize,
  isPointOnRoad,
} from './mapData';
import {
  EmergencyRig,
  PedestrianRig,
  createCivilianVehicle,
  createPedestrian,
  createPoliceVehicle,
} from './models';
import { GraphicsQualityProfile, resolveGraphicsProfile } from './graphicsProfile';
import { DrivableVehicleKind } from '../types/game';

interface SharedShelterAssets {
  steelMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  yellowSignMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  greenPanelMat: THREE.MeshStandardMaterial;
  baseGeo: THREE.BoxGeometry;
  postGeo: THREE.CylinderGeometry;
  roofGeo: THREE.BoxGeometry;
  backPanelGeo: THREE.BoxGeometry;
  benchSeatGeo: THREE.BoxGeometry;
  legGeo: THREE.BoxGeometry;
  signPoleGeo: THREE.CylinderGeometry;
  signBoardGeo: THREE.BoxGeometry;
  signFaceGeo: THREE.PlaneGeometry;
}

function createSharedShelterAssets(): SharedShelterAssets {
  return {
    steelMat: new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.6, metalness: 0.7 }),
    roofMat: new THREE.MeshStandardMaterial({ color: 0x8a959e, roughness: 0.45, metalness: 0.8 }),
    woodMat: new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.85 }),
    yellowSignMat: new THREE.MeshStandardMaterial({ color: 0xf5b800, roughness: 0.4 }),
    concreteMat: new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.9 }),
    greenPanelMat: new THREE.MeshStandardMaterial({ color: 0x1e6b38, roughness: 0.7 }),
    baseGeo: new THREE.BoxGeometry(6.4, 0.15, 2.6),
    postGeo: new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8),
    roofGeo: new THREE.BoxGeometry(6.6, 0.08, 2.8),
    backPanelGeo: new THREE.BoxGeometry(5.6, 1.4, 0.05),
    benchSeatGeo: new THREE.BoxGeometry(5.0, 0.08, 0.45),
    legGeo: new THREE.BoxGeometry(0.08, 0.45, 0.4),
    signPoleGeo: new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8),
    signBoardGeo: new THREE.BoxGeometry(1.4, 0.55, 0.06),
    signFaceGeo: new THREE.PlaneGeometry(1.36, 0.51),
  };
}

function createTaxiRankShelter(
  rankName: string,
  assets: SharedShelterAssets,
  castShadows: boolean
): THREE.Group {
  const shelter = new THREE.Group();
  shelter.name = 'TaxiRankShelter';

  // 1. Concrete Base Slab
  const base = new THREE.Mesh(assets.baseGeo, assets.concreteMat);
  base.position.y = 0.075;
  base.receiveShadow = castShadows;
  shelter.add(base);

  // 2. Four Steel Support Posts
  const postPositions: [number, number][] = [
    [-2.8, -0.9],
    [2.8, -0.9],
    [-2.8, 0.9],
    [2.8, 0.9],
  ];

  postPositions.forEach(([x, z]) => {
    const post = new THREE.Mesh(assets.postGeo, assets.steelMat);
    const isFront = z > 0;
    post.scale.y = isFront ? 0.92 : 1.0;
    post.position.set(x, (2.6 * post.scale.y) / 2 + 0.15, z);
    post.castShadow = castShadows;
    shelter.add(post);
  });

  // 3. Slanted Corrugated Roof
  const roof = new THREE.Mesh(assets.roofGeo, assets.roofMat);
  roof.position.set(0, 2.65, 0);
  roof.rotation.x = 0.08;
  roof.castShadow = castShadows;
  shelter.add(roof);

  // 4. Back Windbreak Panel
  const backPanel = new THREE.Mesh(assets.backPanelGeo, assets.greenPanelMat);
  backPanel.position.set(0, 1.35, -0.9);
  shelter.add(backPanel);

  // 5. Commuter Bench
  const benchSeat = new THREE.Mesh(assets.benchSeatGeo, assets.woodMat);
  benchSeat.position.set(0, 0.6, -0.55);
  shelter.add(benchSeat);

  [-2.0, 0, 2.0].forEach((x) => {
    const leg = new THREE.Mesh(assets.legGeo, assets.steelMat);
    leg.position.set(x, 0.375, -0.55);
    shelter.add(leg);
  });

  // 6. Taxi Rank Sign Pole & Double-Sided Board
  const signPole = new THREE.Mesh(assets.signPoleGeo, assets.steelMat);
  signPole.position.set(3.6, 1.6, 0.6);
  shelter.add(signPole);

  const signBoard = new THREE.Mesh(assets.signBoardGeo, assets.yellowSignMat);
  signBoard.position.set(3.6, 2.9, 0.6);
  shelter.add(signBoard);

  // Canvas Text Texture for the Rank Name
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f5b800';
    ctx.fillRect(0, 0, 512, 200);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 180);

    ctx.fillStyle = '#111111';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAXI RANK', 256, 72, 460);

    ctx.font = 'bold 36px sans-serif';
    ctx.fillText(rankName.toUpperCase(), 256, 136, 460);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshBasicMaterial({ map: texture });

    const frontFace = new THREE.Mesh(assets.signFaceGeo, faceMat);
    frontFace.position.set(3.6, 2.9, 0.635);
    const backFace = new THREE.Mesh(assets.signFaceGeo, faceMat);
    backFace.position.set(3.6, 2.9, 0.565);
    backFace.rotation.y = Math.PI;
    shelter.add(frontFace, backFace);
  }

  return shelter;
}

interface SharedSpazaAssets {
  concreteMat: THREE.MeshLambertMaterial;
  steelDarkMat: THREE.MeshLambertMaterial;
  barMat: THREE.MeshLambertMaterial;
  woodMat: THREE.MeshLambertMaterial;
  windowDarkMat: THREE.MeshBasicMaterial;
  windowGlowMat: THREE.MeshBasicMaterial;
  awningMat: THREE.MeshStandardMaterial;
  doorMat: THREE.MeshStandardMaterial;
  signFrameMat: THREE.MeshLambertMaterial;
  crateRedMat: THREE.MeshLambertMaterial;
  crateBlueMat: THREE.MeshLambertMaterial;
  padGeo: THREE.BoxGeometry;
  bodyGeo: THREE.BoxGeometry;
  ribGeo: THREE.BoxGeometry;
  roofRibGeo: THREE.BoxGeometry;
  cornerPostGeo: THREE.BoxGeometry;
  roofCapGeo: THREE.BoxGeometry;
  windowBackGeo: THREE.BoxGeometry;
  windowGlowGeo: THREE.BoxGeometry;
  frameHorizGeo: THREE.BoxGeometry;
  frameVertGeo: THREE.BoxGeometry;
  barVertGeo: THREE.BoxGeometry;
  barHorizGeo: THREE.BoxGeometry;
  awningGeo: THREE.BoxGeometry;
  strutGeo: THREE.BoxGeometry;
  counterGeo: THREE.BoxGeometry;
  bracketGeo: THREE.BoxGeometry;
  doorGeo: THREE.BoxGeometry;
  handleGeo: THREE.BoxGeometry;
  signBoardGeo: THREE.BoxGeometry;
  signFaceGeo: THREE.PlaneGeometry;
  crateGeo: THREE.BoxGeometry;
}

function createSharedSpazaAssets(): SharedSpazaAssets {
  return {
    concreteMat: new THREE.MeshLambertMaterial({ color: 0x78716c }),
    steelDarkMat: new THREE.MeshLambertMaterial({ color: 0x1f2937 }),
    barMat: new THREE.MeshLambertMaterial({ color: 0x334155 }),
    woodMat: new THREE.MeshLambertMaterial({ color: 0x92400e }),
    windowDarkMat: new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    windowGlowMat: new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
    awningMat: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.25 }),
    doorMat: new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.55, metalness: 0.35 }),
    signFrameMat: new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
    crateRedMat: new THREE.MeshLambertMaterial({ color: 0xb91c1c }),
    crateBlueMat: new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }),
    padGeo: new THREE.BoxGeometry(6.6, 0.14, 3.2),
    bodyGeo: new THREE.BoxGeometry(6.0, 2.6, 2.5),
    ribGeo: new THREE.BoxGeometry(0.08, 2.48, 0.06),
    roofRibGeo: new THREE.BoxGeometry(0.08, 0.05, 2.42),
    cornerPostGeo: new THREE.BoxGeometry(0.14, 2.64, 0.14),
    roofCapGeo: new THREE.BoxGeometry(6.16, 0.08, 2.66),
    windowBackGeo: new THREE.BoxGeometry(3.4, 1.05, 0.08),
    windowGlowGeo: new THREE.BoxGeometry(3.26, 0.14, 0.03),
    frameHorizGeo: new THREE.BoxGeometry(3.52, 0.07, 0.1),
    frameVertGeo: new THREE.BoxGeometry(0.07, 1.12, 0.1),
    barVertGeo: new THREE.BoxGeometry(0.035, 1.02, 0.035),
    barHorizGeo: new THREE.BoxGeometry(3.36, 0.035, 0.035),
    awningGeo: new THREE.BoxGeometry(3.6, 0.06, 1.12),
    strutGeo: new THREE.BoxGeometry(0.04, 0.04, 0.92),
    counterGeo: new THREE.BoxGeometry(3.6, 0.08, 0.48),
    bracketGeo: new THREE.BoxGeometry(0.05, 0.38, 0.05),
    doorGeo: new THREE.BoxGeometry(0.86, 1.98, 0.06),
    handleGeo: new THREE.BoxGeometry(0.04, 0.14, 0.06),
    signBoardGeo: new THREE.BoxGeometry(5.2, 0.72, 0.08),
    signFaceGeo: new THREE.PlaneGeometry(5.12, 0.66),
    crateGeo: new THREE.BoxGeometry(0.42, 0.32, 0.3),
  };
}

let cachedSpazaAssets: SharedSpazaAssets | null = null;
function getSpazaAssets(): SharedSpazaAssets {
  if (!cachedSpazaAssets) {
    cachedSpazaAssets = createSharedSpazaAssets();
  }
  return cachedSpazaAssets;
}

const _spazaDummy = new THREE.Object3D();

function createSpazaShop(
  shopName: string,
  wallColor = 0x1d4ed8,
  assets: SharedSpazaAssets = getSpazaAssets(),
  castShadows = false
): THREE.Group {
  const shop = new THREE.Group();
  shop.name = 'SpazaShop';

  // 1. Concrete Pad (6.6m x 0.14m x 3.2m)
  const pad = new THREE.Mesh(assets.padGeo, assets.concreteMat);
  pad.position.set(0, 0.07, 0.1);
  pad.receiveShadow = castShadows;
  shop.add(pad);

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.62,
    metalness: 0.28,
  });

  // 2. Main Corrugated Shipping Container Body (6.0m x 2.6m x 2.5m)
  const body = new THREE.Mesh(assets.bodyGeo, wallMat);
  body.position.set(0, 1.44, 0);
  body.castShadow = castShadows;
  body.receiveShadow = castShadows;
  shop.add(body);

  // Corner steel posts
  [
    [-2.96, -1.21],
    [2.96, -1.21],
    [-2.96, 1.21],
    [2.96, 1.21],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(assets.cornerPostGeo, assets.steelDarkMat);
    post.position.set(cx, 1.44, cz);
    shop.add(post);
  });

  // Corrugation ribs via a single InstancedMesh (back, front flanks, sides)
  const ribCoords: { x: number; y: number; z: number; ry: number }[] = [];
  for (let x = -2.6; x <= 2.601; x += 0.4) {
    // Back wall full corrugation
    ribCoords.push({ x, y: 1.44, z: -1.27, ry: 0 });
    // Front wall outside the serving window & door
    if (x < -2.65 || x > 2.35) {
      ribCoords.push({ x, y: 1.44, z: 1.27, ry: 0 });
    }
  }
  for (let z = -0.9; z <= 0.901; z += 0.45) {
    ribCoords.push({ x: -3.02, y: 1.44, z, ry: Math.PI / 2 });
    ribCoords.push({ x: 3.02, y: 1.44, z, ry: Math.PI / 2 });
  }
  if (ribCoords.length > 0) {
    const ribsInst = new THREE.InstancedMesh(assets.ribGeo, wallMat, ribCoords.length);
    ribCoords.forEach((rc, i) => {
      _spazaDummy.position.set(rc.x, rc.y, rc.z);
      _spazaDummy.rotation.set(0, rc.ry, 0);
      _spazaDummy.scale.setScalar(1);
      _spazaDummy.updateMatrix();
      ribsInst.setMatrixAt(i, _spazaDummy.matrix);
    });
    ribsInst.instanceMatrix.needsUpdate = true;
    ribsInst.computeBoundingSphere();
    shop.add(ribsInst);
  }

  // Roof cap & subtle corrugation ribs
  const roofCap = new THREE.Mesh(assets.roofCapGeo, assets.steelDarkMat);
  roofCap.position.set(0, 2.76, 0);
  roofCap.castShadow = castShadows;
  shop.add(roofCap);

  const roofRibCount = 13;
  const roofRibs = new THREE.InstancedMesh(assets.roofRibGeo, wallMat, roofRibCount);
  for (let i = 0; i < roofRibCount; i++) {
    _spazaDummy.position.set(-2.6 + i * 0.43, 2.815, 0);
    _spazaDummy.rotation.set(0, 0, 0);
    _spazaDummy.scale.setScalar(1);
    _spazaDummy.updateMatrix();
    roofRibs.setMatrixAt(i, _spazaDummy.matrix);
  }
  roofRibs.instanceMatrix.needsUpdate = true;
  roofRibs.computeBoundingSphere();
  shop.add(roofRibs);

  // 3. Dark Serving Window with Vertical Steel Burglar Bars (offset slightly right to make room for door)
  const winX = 0.55;
  const winY = 1.48;
  const winZ = 1.24;

  const windowBack = new THREE.Mesh(assets.windowBackGeo, assets.windowDarkMat);
  windowBack.position.set(winX, winY, winZ);
  shop.add(windowBack);

  const interiorLight = new THREE.Mesh(assets.windowGlowGeo, assets.windowGlowMat);
  interiorLight.position.set(winX, winY + 0.41, winZ + 0.032);
  shop.add(interiorLight);

  // Window frame rails
  const frameTop = new THREE.Mesh(assets.frameHorizGeo, assets.steelDarkMat);
  frameTop.position.set(winX, winY + 0.54, winZ + 0.04);
  const frameBot = new THREE.Mesh(assets.frameHorizGeo, assets.steelDarkMat);
  frameBot.position.set(winX, winY - 0.54, winZ + 0.04);
  const frameL = new THREE.Mesh(assets.frameVertGeo, assets.steelDarkMat);
  frameL.position.set(winX - 1.72, winY, winZ + 0.04);
  const frameR = new THREE.Mesh(assets.frameVertGeo, assets.steelDarkMat);
  frameR.position.set(winX + 1.72, winY, winZ + 0.04);
  shop.add(frameTop, frameBot, frameL, frameR);

  // 10 Vertical steel burglar bars + 1 horizontal cross-bar
  const barsInst = new THREE.InstancedMesh(assets.barVertGeo, assets.barMat, 10);
  for (let i = 0; i < 10; i++) {
    const bx = winX - 1.44 + i * 0.32;
    _spazaDummy.position.set(bx, winY, winZ + 0.065);
    _spazaDummy.rotation.set(0, 0, 0);
    _spazaDummy.scale.setScalar(1);
    _spazaDummy.updateMatrix();
    barsInst.setMatrixAt(i, _spazaDummy.matrix);
  }
  barsInst.instanceMatrix.needsUpdate = true;
  barsInst.computeBoundingSphere();
  shop.add(barsInst);

  const crossBar = new THREE.Mesh(assets.barHorizGeo, assets.barMat);
  crossBar.position.set(winX, winY + 0.06, winZ + 0.065);
  shop.add(crossBar);

  // 4. Flip-Up Hatch Awning + angled support struts
  const awningPivot = new THREE.Group();
  awningPivot.position.set(winX, winY + 0.55, 1.27);
  awningPivot.rotation.x = 0.22; // tilts forward and slightly downward to shade customers
  const awning = new THREE.Mesh(assets.awningGeo, assets.awningMat);
  awning.position.set(0, 0, 0.56);
  awning.castShadow = castShadows;
  awningPivot.add(awning);
  shop.add(awningPivot);

  [-1.65, 1.65].forEach((sx) => {
    const strut = new THREE.Mesh(assets.strutGeo, assets.steelDarkMat);
    strut.position.set(winX + sx, winY + 0.2, 1.65);
    strut.rotation.x = -0.58;
    shop.add(strut);
  });

  // 5. Wooden Counter Shelf + brackets
  const counter = new THREE.Mesh(assets.counterGeo, assets.woodMat);
  counter.position.set(winX, winY - 0.54, 1.5);
  counter.castShadow = castShadows;
  counter.receiveShadow = castShadows;
  shop.add(counter);

  [-1.4, 0, 1.4].forEach((bx) => {
    const br = new THREE.Mesh(assets.bracketGeo, assets.steelDarkMat);
    br.position.set(winX + bx, winY - 0.72, 1.38);
    br.rotation.x = -0.68;
    shop.add(br);
  });

  // Side steel entry door
  const door = new THREE.Mesh(assets.doorGeo, assets.doorMat);
  door.position.set(-2.12, 1.13, 1.26);
  const handle = new THREE.Mesh(assets.handleGeo, assets.signFrameMat);
  handle.position.set(-1.82, 1.05, 1.31);
  shop.add(door, handle);

  // Stacked plastic cold-drink crates beside the counter
  const crate1 = new THREE.Mesh(assets.crateGeo, assets.crateRedMat);
  crate1.position.set(2.55, 0.3, 1.46);
  const crate2 = new THREE.Mesh(assets.crateGeo, assets.crateBlueMat);
  crate2.position.set(2.55, 0.62, 1.46);
  crate2.rotation.y = 0.08;
  shop.add(crate1, crate2);

  // 6. Yellow/Red Canvas-Textured Signboard (double-sided)
  const signBoard = new THREE.Mesh(assets.signBoardGeo, assets.signFrameMat);
  signBoard.position.set(0, 3.16, 1.22);
  shop.add(signBoard);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Yellow base with bold red border
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);

    // Lower red ribbon strip
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 74, 492, 44);

    // Shop Name
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shopName.toUpperCase(), 256, 42, 472);

    // Product tagline
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('AIRTIME • COLD DRINKS • AMAGWINYA', 256, 97, 476);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });

    const frontFace = new THREE.Mesh(assets.signFaceGeo, faceMat);
    frontFace.position.set(0, 3.16, 1.265);
    const backFace = new THREE.Mesh(assets.signFaceGeo, faceMat);
    backFace.position.set(0, 3.16, 1.175);
    backFace.rotation.y = Math.PI;
    shop.add(frontFace, backFace);
  }

  return shop;
}

interface SharedPassengerAssets {
  pelvisGeo: THREE.BoxGeometry;
  torsoGeo: THREE.BoxGeometry;
  skirtGeo: THREE.CylinderGeometry;
  neckGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  hairGeo: THREE.SphereGeometry;
  bunGeo: THREE.SphereGeometry;
  upperArmGeo: THREE.BoxGeometry;
  forearmGeo: THREE.BoxGeometry;
  handGeo: THREE.BoxGeometry;
  thighGeo: THREE.BoxGeometry;
  calfGeo: THREE.BoxGeometry;
  shoeGeo: THREE.BoxGeometry;
  skinMats: THREE.MeshLambertMaterial[];
  topMats: THREE.MeshLambertMaterial[];
  pantsMats: THREE.MeshLambertMaterial[];
  shoeMats: THREE.MeshLambertMaterial[];
  hairMats: THREE.MeshLambertMaterial[];
  elderHairMats: THREE.MeshLambertMaterial[];
  doekMats: THREE.MeshLambertMaterial[];
}

function createSharedPassengerAssets(): SharedPassengerAssets {
  const skinColors = [0x3b2214, 0x4a2c1a, 0x5c3824, 0x6f452d, 0x8d5a3b, 0xa87554];
  const topColors = [
    0x1d4ed8, 0xdc2626, 0x16a34a, 0xeab308, 0x9333ea,
    0xea580c, 0x0d9488, 0xf1f5f9, 0xec4899, 0x334155,
  ];
  const pantsColors = [0x1e293b, 0x1e3a8a, 0x374151, 0x44403c, 0x3f3f46, 0x1f2937];
  const shoeColors = [0x111827, 0x451a03, 0xe5e7eb];
  const hairColors = [0x0f0f10, 0x1c140e];
  const elderHairColors = [0xd4d4d8, 0x9ca3af];
  const doekColors = [0xd97706, 0xbe123c, 0x0f766e, 0x7c3aed, 0xeab308];

  return {
    pelvisGeo: new THREE.BoxGeometry(0.3, 0.14, 0.18),
    torsoGeo: new THREE.BoxGeometry(0.32, 0.44, 0.19),
    skirtGeo: new THREE.CylinderGeometry(0.155, 0.215, 0.34, 9),
    neckGeo: new THREE.CylinderGeometry(0.045, 0.05, 0.08, 6),
    headGeo: new THREE.SphereGeometry(0.11, 8, 7),
    hairGeo: new THREE.SphereGeometry(0.115, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
    bunGeo: new THREE.SphereGeometry(0.062, 6, 6),
    upperArmGeo: new THREE.BoxGeometry(0.085, 0.24, 0.085),
    forearmGeo: new THREE.BoxGeometry(0.074, 0.22, 0.074),
    handGeo: new THREE.BoxGeometry(0.062, 0.072, 0.054),
    thighGeo: new THREE.BoxGeometry(0.11, 0.39, 0.115),
    calfGeo: new THREE.BoxGeometry(0.095, 0.39, 0.1),
    shoeGeo: new THREE.BoxGeometry(0.1, 0.08, 0.2),
    skinMats: skinColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    topMats: topColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    pantsMats: pantsColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    shoeMats: shoeColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    hairMats: hairColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    elderHairMats: elderHairColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    doekMats: doekColors.map((c) => new THREE.MeshLambertMaterial({ color: c })),
  };
}

let cachedPassengerAssets: SharedPassengerAssets | null = null;
function getPassengerAssets(): SharedPassengerAssets {
  if (!cachedPassengerAssets) {
    cachedPassengerAssets = createSharedPassengerAssets();
  }
  return cachedPassengerAssets;
}

function createRankPassenger(
  isSeated: boolean,
  forceHail?: boolean,
  assets: SharedPassengerAssets = getPassengerAssets()
): THREE.Group {
  const person = new THREE.Group();
  person.name = isSeated ? 'RankPassengerSeated' : 'RankPassengerStanding';

  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const isFemale = Math.random() < 0.52;
  const ageRoll = Math.random();
  const isYouth = ageRoll < 0.22;
  const isElder = ageRoll > 0.78;
  const buildRoll = Math.random();
  const widthScale = isYouth ? 0.85 : buildRoll < 0.3 ? 0.88 : buildRoll > 0.74 ? 1.2 : 1.0;
  const heightScale = isYouth ? 0.84 : isElder ? 0.92 : isFemale ? 0.96 : 1.02;

  const skinMat = pick(assets.skinMats);
  const topMat = pick(assets.topMats);
  const pantsMat = pick(assets.pantsMats);
  const shoeMat = pick(assets.shoeMats);
  const hairMat = isElder ? pick(assets.elderHairMats) : pick(assets.hairMats);

  person.scale.set(widthScale * (isFemale ? 0.93 : 1.03), heightScale, widthScale);

  // Articulated Hips pivot (standing: feet flush at y=0; seated: pelvis bottom rests at local y=0.49)
  const hips = new THREE.Group();
  hips.position.y = isSeated ? 0.56 : 0.88;
  person.add(hips);

  const pelvis = new THREE.Mesh(assets.pelvisGeo, pantsMat);
  if (isFemale) pelvis.scale.set(1.12, 1.0, 1.08);
  hips.add(pelvis);

  // Torso pivot
  const torso = new THREE.Group();
  torso.position.y = 0.06;
  hips.add(torso);

  const chest = new THREE.Mesh(assets.torsoGeo, topMat);
  chest.position.y = 0.22;
  if (isFemale) chest.scale.set(0.9, 1.0, 0.96);
  torso.add(chest);

  const neck = new THREE.Mesh(assets.neckGeo, skinMat);
  neck.position.y = 0.46;
  torso.add(neck);

  // Head pivot
  const head = new THREE.Group();
  head.position.y = 0.5;
  head.rotation.y = (Math.random() - 0.5) * 0.42;
  torso.add(head);

  const skull = new THREE.Mesh(assets.headGeo, skinMat);
  skull.position.y = 0.1;
  head.add(skull);

  if (isFemale && isElder) {
    const doek = new THREE.Mesh(assets.hairGeo, pick(assets.doekMats));
    doek.scale.set(1.08, 1.15, 1.08);
    doek.position.set(0, 0.12, -0.005);
    const knot = new THREE.Mesh(assets.bunGeo, doek.material as THREE.MeshLambertMaterial);
    knot.position.set(0.04, 0.21, 0.04);
    head.add(doek, knot);
  } else {
    const hair = new THREE.Mesh(assets.hairGeo, hairMat);
    hair.position.set(0, 0.115, -0.01);
    head.add(hair);
    if (isFemale) {
      const bun = new THREE.Mesh(assets.bunGeo, hairMat);
      bun.position.set(0, 0.12, -0.115);
      head.add(bun);
    }
  }

  // Helper to build articulated shoulder -> elbow -> hand
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isFemale ? 0.18 : 0.2), 0.39, 0);
    const upperArm = new THREE.Mesh(assets.upperArmGeo, topMat);
    upperArm.position.y = -0.11;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.23;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(assets.forearmGeo, skinMat);
    forearm.position.y = -0.1;
    elbow.add(forearm);

    const hand = new THREE.Mesh(assets.handGeo, skinMat);
    hand.position.y = -0.22;
    elbow.add(hand);

    torso.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const wearSkirt = isFemale && !isSeated && Math.random() < 0.55;
  if (wearSkirt) {
    const skirt = new THREE.Mesh(assets.skirtGeo, pantsMat);
    skirt.position.set(0, -0.14, 0);
    hips.add(skirt);
  }

  // Helper to build articulated hip -> knee -> shoe
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.085, -0.02, 0);
    const legMat = wearSkirt ? skinMat : pantsMat;
    const thigh = new THREE.Mesh(assets.thighGeo, legMat);
    thigh.position.y = -0.195;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.39;
    hip.add(knee);

    const calf = new THREE.Mesh(assets.calfGeo, legMat);
    calf.position.y = -0.195;
    knee.add(calf);

    const shoe = new THREE.Mesh(assets.shoeGeo, shoeMat);
    shoe.position.set(0, -0.43, 0.045);
    knee.add(shoe);

    hips.add(hip);
    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  if (isSeated) {
    // Sitting pose on bench
    leftLeg.hip.rotation.set(-Math.PI / 2 + 0.04, 0.05, 0);
    rightLeg.hip.rotation.set(-Math.PI / 2 + 0.04, -0.05, 0);
    leftLeg.knee.rotation.x = Math.PI / 2 - 0.04;
    rightLeg.knee.rotation.x = Math.PI / 2 - 0.04;

    torso.rotation.x = -0.08;
    leftArm.shoulder.rotation.set(-0.28, 0, 0.08);
    leftArm.elbow.rotation.x = -0.68;
    rightArm.shoulder.rotation.set(-0.28, 0, -0.08);
    rightArm.elbow.rotation.x = -0.68;
  } else {
    // Standing pose; half raise an arm to hail taxis
    leftLeg.hip.rotation.z = 0.03;
    rightLeg.hip.rotation.z = -0.03;
    leftLeg.knee.rotation.x = 0.02;
    rightLeg.knee.rotation.x = 0.02;

    const isHailing = forceHail ?? Math.random() < 0.5;
    person.userData.isHailing = isHailing;

    if (isHailing) {
      rightArm.shoulder.rotation.set(-2.35, 0, -0.22);
      rightArm.elbow.rotation.x = -0.25;
      leftArm.shoulder.rotation.set(-0.12, 0, 0.1);
      leftArm.elbow.rotation.x = -0.22;
      head.rotation.x = -0.08;
    } else {
      leftArm.shoulder.rotation.set(-0.08, 0, 0.08);
      leftArm.elbow.rotation.x = -0.18;
      rightArm.shoulder.rotation.set(-0.22, 0, -0.1);
      rightArm.elbow.rotation.x = -0.55;
    }
  }

  return person;
}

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

export interface WorldParkedSpot {
  id: string;
  rosterId?: string;
  kind: DrivableVehicleKind;
  colorHex: string;
  x: number;
  z: number;
  heading: number;
  mesh: THREE.Object3D;
  colliderIndex: number;
  glbPath?: string;
  targetLength?: number;
}

export interface WorldRefs {
  trafficLightMeshes: TrafficLightMeshes[];
  rankBeaconRings: THREE.Mesh[];
  roadMat: THREE.MeshPhysicalMaterial;
  oceanMat: THREE.MeshStandardMaterial;
  oceanNormalTex: THREE.DataTexture;
  buildingEmissiveMats: THREE.MeshStandardMaterial[];
  colliders: StaticCollider[];
  parkedSpots: WorldParkedSpot[];
  roadblockUnits: { rig: EmergencyRig; x: number; z: number; rosterId: string; agency: 'SAPS' | 'Metro Police' }[];
  roadblockOfficers: { rig: PedestrianRig; x: number; z: number; phase: number }[];
  starField: THREE.Points;
  lampGlowMats: THREE.MeshStandardMaterial[];
  lampPools: (THREE.Mesh | THREE.InstancedMesh)[];
}

function buildNormalTextureFromHeight(height: Float32Array, size: number, strength: number, repeat: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) & (size - 1);
    const yp = (y + 1) & (size - 1);
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) & (size - 1);
      const xp = (x + 1) & (size - 1);
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeAsphaltPBRTextures(maxAnisotropy: number, size: number, allowNormals: boolean) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const laneWave = Math.sin((y / size) * Math.PI * 4) * 0.5 + 0.5;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const fine = rand();
      const coarse = Math.sin(x * 0.08 + y * 0.05) * Math.cos(x * 0.04 - y * 0.07) * 0.5 + 0.5;
      const tireWear =
        Math.exp(-Math.pow((x / size - 0.28) * 6.5, 2)) +
        Math.exp(-Math.pow((x / size - 0.72) * 6.5, 2));
      const hVal = fine * 0.68 + coarse * 0.32 - tireWear * 0.16;
      height[idx] = hVal;

      const base = 34 + hVal * 26 - tireWear * 5;
      const p4 = idx * 4;
      albedo[p4] = Math.max(18, Math.min(82, Math.round(base)));
      albedo[p4 + 1] = Math.max(19, Math.min(85, Math.round(base + 2)));
      albedo[p4 + 2] = Math.max(22, Math.min(90, Math.round(base + 5)));
      albedo[p4 + 3] = 255;

      const rVal = Math.max(
        70,
        Math.min(248, Math.round(215 - tireWear * 65 - coarse * 25 + (fine - 0.5) * 45 + laneWave * 8))
      );
      rough[p4] = rVal;
      rough[p4 + 1] = rVal;
      rough[p4 + 2] = rVal;
      rough[p4 + 3] = 255;
    }
  }

  const repeat = 72;
  const map = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(rough, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.needsUpdate = true;

  const normalMap = allowNormals ? buildNormalTextureFromHeight(height, size, 2.8, repeat) : null;
  if (normalMap) normalMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, normalMap };
}

function makeGroundPBRTextures(maxAnisotropy: number, size: number, allowNormals: boolean) {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  let seed = 4049;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const n1 = Math.sin(x * 0.045) * Math.cos(y * 0.055) * 0.5 + 0.5;
      const n2 = Math.sin((x + y) * 0.025) * 0.5 + 0.5;
      const grit = rand();
      const h = grit * 0.45 + n1 * 0.35 + n2 * 0.2;
      height[idx] = h;

      const patch = n1 * 0.6 + n2 * 0.4;
      const p4 = idx * 4;
      if (patch > 0.58) {
        albedo[p4] = Math.round(62 + grit * 26);
        albedo[p4 + 1] = Math.round(80 + grit * 28);
        albedo[p4 + 2] = Math.round(52 + grit * 18);
      } else {
        albedo[p4] = Math.round(108 + grit * 34);
        albedo[p4 + 1] = Math.round(98 + grit * 28);
        albedo[p4 + 2] = Math.round(74 + grit * 20);
      }
      albedo[p4 + 3] = 255;
    }
  }

  const repeat = 52;
  const map = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;

  const normalMap = allowNormals ? buildNormalTextureFromHeight(height, size, 2.2, repeat) : null;
  if (normalMap) normalMap.anisotropy = maxAnisotropy;
  return { map, normalMap };
}

function makeOceanNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const swell = Math.sin(u * 3 + v * 2) * 0.45 + Math.cos(u * 5 - v * 4) * 0.35 + Math.sin(u * 9 + v * 7) * 0.2;
      height[y * size + x] = swell * 0.5 + 0.5;
    }
  }
  const tex = buildNormalTextureFromHeight(height, size, 1.9, 28);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeConcretePBRTextures(maxAnisotropy: number) {
  const size = 256;
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  let seed = 889;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const joint = x % 64 < 2 || y % 64 < 2 ? -0.35 : 0;
      const g = rand() * 0.45 + Math.sin(x * 0.14) * 0.08;
      height[idx] = g + joint;
      const v = Math.max(90, Math.min(188, Math.round(136 + (g - 0.25) * 42 + joint * 55)));
      const p4 = idx * 4;
      albedo[p4] = v;
      albedo[p4 + 1] = v + 2;
      albedo[p4 + 2] = v + 6;
      albedo[p4 + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(height, size, 1.8, 6);
  normalMap.anisotropy = maxAnisotropy;
  return { map, normalMap };
}

function makeMountainRockTextures(maxAnisotropy: number) {
  const size = 256;
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  let seed = 2027;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    const strata = Math.sin((y / size) * Math.PI * 16) * 0.5 + 0.5;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const crack = Math.sin(x * 0.09 + strata * 2.5) * 0.5 + 0.5;
      const h = strata * 0.55 + crack * 0.25 + rand() * 0.2;
      height[idx] = h;
      const p4 = idx * 4;
      albedo[p4] = Math.round(78 + h * 46);
      albedo[p4 + 1] = Math.round(74 + h * 42);
      albedo[p4 + 2] = Math.round(72 + h * 36);
      albedo[p4 + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(height, size, 3.0, 4);
  normalMap.anisotropy = maxAnisotropy;
  return { map, normalMap };
}

function makeBuildingMaterialSet(baseHex: string, isCBD: boolean, texSize = 512) {
  const c = document.createElement('canvas');
  c.width = texSize;
  c.height = texSize;
  const ctx = c.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = texSize;
  emCanvas.height = texSize;
  const emCtx = emCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, texSize, texSize);
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, texSize, texSize);

  const speckCount = texSize <= 256 ? 450 : 1600;
  for (let i = 0; i < speckCount; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.065)';
    ctx.fillRect(Math.random() * texSize, Math.random() * texSize, 4, 4);
  }

  const cols = isCBD ? 8 : 5;
  const rows = isCBD ? 10 : 4;
  const padX = texSize / cols;
  const padY = texSize / rows;
  const marginX = texSize <= 256 ? 5 : 10;
  const marginY = texSize <= 256 ? 6 : 12;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, r * padY, texSize, 3);
    for (let col = 0; col < cols; col++) {
      const lit = (r * 7 + col * 13 + (isCBD ? 1 : 0)) % 4 === 0;
      const warm = (r + col) % 3 === 0;
      const wx = col * padX + marginX;
      const wy = r * padY + marginY;
      const ww = padX - marginX * 2;
      const wh = padY - marginY * 2;

      ctx.fillStyle = lit ? (warm ? '#fde68a' : '#bae6fd') : '#0f172a';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = texSize <= 256 ? 1 : 2;
      ctx.strokeRect(wx, wy, ww, wh);

      if (lit) {
        emCtx.fillStyle = warm ? '#fbbf24' : '#7dd3fc';
        emCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return new THREE.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.08,
    roughness: isCBD ? 0.56 : 0.78,
    metalness: isCBD ? 0.32 : 0.08,
  });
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

export function buildCapeTownWorld(
  scene: THREE.Scene,
  maxAnisotropy: number,
  quality: GraphicsQualityProfile = resolveGraphicsProfile('high')
): WorldRefs {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);
  const castShadows = quality.shadowsEnabled;

  // 1. Extended Ground Terrain PBR & Table Bay Animated Ocean
  const groundPBR = makeGroundPBRTextures(maxAnisotropy, quality.textureSize, quality.allowNormalMaps);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(3400, 3400),
    new THREE.MeshStandardMaterial({
      map: groundPBR.map,
      normalMap: groundPBR.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = castShadows;
  worldGroup.add(ground);

  const oceanNormalTex = makeOceanNormalTexture(maxAnisotropy);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0e4d6e,
    normalMap: quality.allowNormalMaps ? oceanNormalTex : null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.18,
    metalness: 0.62,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3400, 950), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.01, -1120);
  worldGroup.add(ocean);

  // 2. Iconic Table Mountain, Devil's Peak & Lion's Head with Stratified Sandstone PBR Textures
  const mountainTex = makeMountainRockTextures(maxAnisotropy);
  const mountainMat = new THREE.MeshStandardMaterial({
    map: mountainTex.map,
    normalMap: quality.allowNormalMaps ? mountainTex.normalMap : null,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0x8b95a5,
    roughness: 0.9,
    flatShading: true,
  });
  const fynbosMat = new THREE.MeshStandardMaterial({
    map: mountainTex.map,
    normalMap: quality.allowNormalMaps ? mountainTex.normalMap : null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: 0x526b4b,
    roughness: 0.92,
    flatShading: true,
  });

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(280, 380, 195, 9), mountainMat);
  tableBase.position.set(-460, 95, -790);
  tableBase.scale.set(1.75, 1, 0.75);
  worldGroup.add(tableBase);

  const tablePlateau = new THREE.Mesh(new THREE.BoxGeometry(450, 155, 150), mountainMat);
  tablePlateau.position.set(-460, 112, -790);
  worldGroup.add(tablePlateau);

  const devilsPeak = new THREE.Mesh(new THREE.ConeGeometry(140, 205, 7), fynbosMat);
  devilsPeak.position.set(-165, 98, -770);
  worldGroup.add(devilsPeak);

  const lionsHead = new THREE.Mesh(new THREE.ConeGeometry(118, 162, 8), fynbosMat);
  lionsHead.position.set(-760, 78, -720);
  worldGroup.add(lionsHead);

  // 3. Expanded 6x6 Drivable Asphalt PBR Road Grid (1.48km Basin) + Curved Intersections
  const asphaltPBR = makeAsphaltPBRTextures(maxAnisotropy, quality.textureSize, quality.allowNormalMaps);
  const concretePBR = makeConcretePBRTextures(maxAnisotropy);

  const roadMat = new THREE.MeshPhysicalMaterial({
    map: asphaltPBR.map,
    normalMap: asphaltPBR.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: quality.allowClearcoat ? asphaltPBR.roughnessMap : null,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.06,
    clearcoat: 0.0,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.45,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    map: concretePBR.map,
    normalMap: quality.allowNormalMaps ? concretePBR.normalMap : null,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.88,
  });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });

  const xRoadSpan = 1200;
  const xRoadMidX = 0;
  const zRoadSpan = 1140;
  const zRoadMidZ = 10;

  X_ROADS.forEach((rx) => {
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH + 3.2, zRoadSpan), sidewalkMat);
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(rx, 0.018, zRoadMidZ);
    sidewalk.receiveShadow = castShadows;
    worldGroup.add(sidewalk);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, zRoadSpan), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, 0.032, zRoadMidZ);
    road.receiveShadow = castShadows;
    worldGroup.add(road);

    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, zRoadSpan), lineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(rx, 0.052, zRoadMidZ);
    worldGroup.add(centerLine);

    [-8.35, 8.35].forEach((edgeOff) => {
      const edgeLine = new THREE.Mesh(new THREE.PlaneGeometry(0.2, zRoadSpan), whiteLineMat);
      edgeLine.rotation.x = -Math.PI / 2;
      edgeLine.position.set(rx + edgeOff, 0.051, zRoadMidZ);
      worldGroup.add(edgeLine);
    });
  });

  Z_ROADS.forEach((rz) => {
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(xRoadSpan, ROAD_WIDTH + 3.2), sidewalkMat);
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(xRoadMidX, 0.022, rz);
    sidewalk.receiveShadow = castShadows;
    worldGroup.add(sidewalk);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(xRoadSpan, ROAD_WIDTH), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(xRoadMidX, 0.04, rz);
    road.receiveShadow = castShadows;
    worldGroup.add(road);

    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(xRoadSpan, 0.28), lineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(xRoadMidX, 0.058, rz);
    worldGroup.add(centerLine);

    [-8.35, 8.35].forEach((edgeOff) => {
      const edgeLine = new THREE.Mesh(new THREE.PlaneGeometry(xRoadSpan, 0.2), whiteLineMat);
      edgeLine.rotation.x = -Math.PI / 2;
      edgeLine.position.set(xRoadMidX, 0.057, rz + edgeOff);
      worldGroup.add(edgeLine);
    });
  });

  // 3a. Instanced Curved Intersection Corner Fillets, Curved Sidewalk Curbs & Crosswalks
  const R = INTERSECTION_CURVE_RADIUS;
  const filletShape = new THREE.Shape();
  filletShape.moveTo(0, 0);
  filletShape.lineTo(R, 0);
  filletShape.absarc(R, R, R, -Math.PI / 2, -Math.PI, true);
  filletShape.lineTo(0, 0);
  const filletGeo = new THREE.ShapeGeometry(filletShape, 14);
  filletGeo.rotateX(-Math.PI / 2);

  const curbGeo = new THREE.RingGeometry(R - 0.1, R + 1.45, 14, 1, Math.PI, Math.PI / 2);
  curbGeo.rotateX(-Math.PI / 2);
  curbGeo.translate(R, 0.046, R);

  const edgeStripeGeo = new THREE.RingGeometry(R - 0.16, R + 0.08, 14, 1, Math.PI, Math.PI / 2);
  edgeStripeGeo.rotateX(-Math.PI / 2);
  edgeStripeGeo.translate(R, 0.055, R);

  const cornerTransforms: { x: number; z: number; rotY: number }[] = [];
  const halfW = ROAD_WIDTH / 2;
  X_ROADS.forEach((rx) => {
    Z_ROADS.forEach((rz) => {
      cornerTransforms.push({ x: rx + halfW, z: rz + halfW, rotY: 0 });
      cornerTransforms.push({ x: rx - halfW, z: rz + halfW, rotY: -Math.PI / 2 });
      cornerTransforms.push({ x: rx - halfW, z: rz - halfW, rotY: Math.PI });
      cornerTransforms.push({ x: rx + halfW, z: rz - halfW, rotY: Math.PI / 2 });
    });
  });

  const filletInst = new THREE.InstancedMesh(filletGeo, roadMat, cornerTransforms.length);
  const curbInst = new THREE.InstancedMesh(curbGeo, sidewalkMat, cornerTransforms.length);
  const edgeInst = new THREE.InstancedMesh(edgeStripeGeo, lineMat, cornerTransforms.length);
  filletInst.receiveShadow = castShadows;
  curbInst.receiveShadow = castShadows;

  const cornerDummy = new THREE.Object3D();
  cornerTransforms.forEach((ct, i) => {
    cornerDummy.position.set(ct.x, 0.044, ct.z);
    cornerDummy.rotation.set(0, ct.rotY, 0);
    cornerDummy.scale.setScalar(1);
    cornerDummy.updateMatrix();
    filletInst.setMatrixAt(i, cornerDummy.matrix);
    curbInst.setMatrixAt(i, cornerDummy.matrix);
    edgeInst.setMatrixAt(i, cornerDummy.matrix);
  });
  filletInst.instanceMatrix.needsUpdate = true;
  curbInst.instanceMatrix.needsUpdate = true;
  edgeInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(filletInst, curbInst, edgeInst);

  const zebraCount = X_ROADS.length * Z_ROADS.length * 4 * 5;
  const zebraGeo = new THREE.PlaneGeometry(0.72, 2.5);
  zebraGeo.rotateX(-Math.PI / 2);
  const zebraInst = new THREE.InstancedMesh(zebraGeo, whiteLineMat, zebraCount);
  const zDummy = new THREE.Object3D();
  let zIdx = 0;
  X_ROADS.forEach((rx) => {
    Z_ROADS.forEach((rz) => {
      const cwDist = halfW + R + 1.8;
      for (let s = -2; s <= 2; s++) {
        zDummy.position.set(rx + s * 2.7, 0.06, rz - cwDist);
        zDummy.rotation.set(0, 0, 0);
        zDummy.updateMatrix();
        zebraInst.setMatrixAt(zIdx++, zDummy.matrix);

        zDummy.position.set(rx + s * 2.7, 0.06, rz + cwDist);
        zDummy.updateMatrix();
        zebraInst.setMatrixAt(zIdx++, zDummy.matrix);

        zDummy.position.set(rx - cwDist, 0.06, rz + s * 2.7);
        zDummy.rotation.set(0, Math.PI / 2, 0);
        zDummy.updateMatrix();
        zebraInst.setMatrixAt(zIdx++, zDummy.matrix);

        zDummy.position.set(rx + cwDist, 0.06, rz + s * 2.7);
        zDummy.updateMatrix();
        zebraInst.setMatrixAt(zIdx++, zDummy.matrix);
      }
    });
  });
  zebraInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(zebraInst);

  const colliders: StaticCollider[] = [];
  const parkedSpots: WorldParkedSpot[] = [];
  const lampGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampPools: (THREE.Mesh | THREE.InstancedMesh)[] = [];

  // 3b. Parking Plazas with White Stall Lines & Parked Vehicles
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 });
  const parkedPalette = ['#f8fafc', '#0f766e', '#dc2626', '#2563eb', '#475569', '#eab308'];
  let parkedIdx = 0;

  PARKING_LOTS.forEach((lot) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(lot.halfW * 2, lot.halfD * 2), roadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(lot.x, 0.045, lot.z);
    pad.receiveShadow = castShadows;
    worldGroup.add(pad);

    const rowOffsets = lot.id === 'lot-cbd' ? [lot.halfD - 7.5] : [-lot.halfD + 7.5, lot.halfD - 7.5];
    let lotCars = 0;
    const maxLotCars = quality.tier === 'low' ? 2 : 3;
    rowOffsets.forEach((rzOff, rIdx) => {
      for (let bx = -lot.halfW + 6; bx <= lot.halfW - 6; bx += 4.2) {
        const stallLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.2), whiteLineMat);
        stallLine.rotation.x = -Math.PI / 2;
        stallLine.position.set(lot.x + bx, 0.065, lot.z + rzOff);
        worldGroup.add(stallLine);

        if (lotCars < maxLotCars && (Math.abs(Math.round(bx)) + rIdx) % 4 === 0 && bx < lot.halfW - 9) {
          lotCars++;
          const spotNum = parkedIdx++;
          const rosterEntry = TRAFFIC_GLB_MODELS[spotNum % TRAFFIC_GLB_MODELS.length];
          const carCol =
            rosterEntry.id === 'ford-everest-2018' ||
            rosterEntry.id === 'vw-golf-gti-white' ||
            rosterEntry.id === 'ford-transit-l2h2'
              ? rosterEntry.defaultColor || '#f8fafc'
              : parkedPalette[spotNum % parkedPalette.length];
          const kind: DrivableVehicleKind = rosterEntry.kind;
          const res = createCivilianVehicle(rosterEntry.trafficKind, carCol, 'lod', rosterEntry);
          const carX = lot.x + bx + 2.1;
          const carZ = lot.z + rzOff;
          const heading = lot.id === 'lot-cbd' ? Math.PI : rIdx === 0 ? 0 : Math.PI;
          res.group.position.set(carX, 0, carZ);
          res.group.rotation.y = heading;
          worldGroup.add(res.group);
          const colliderIndex = colliders.length;
          colliders.push({ x: carX, z: carZ, halfW: 1.05, halfD: 2.35, kind: 'car' });
          parkedSpots.push({
            id: `lot_${lot.id}_${spotNum}`,
            rosterId: rosterEntry.id,
            kind,
            colorHex: carCol,
            x: carX,
            z: carZ,
            heading,
            mesh: res.group,
            colliderIndex,
            glbPath: res.modelPath,
            targetLength: res.targetLength,
          });
        }
      }
    });

    if (lot.id !== 'lot-cbd') {
      const carportLen = lot.halfW * 1.75;
      const carportZ = lot.z - lot.halfD + 7.5;
      const carportRoof = new THREE.Mesh(
        new THREE.BoxGeometry(carportLen, 0.14, 5.8),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.62 })
      );
    carportRoof.position.set(lot.x, 3.85, carportZ);
    carportRoof.rotation.x = 0.06;
    carportRoof.castShadow = castShadows;
    const carportTrim = new THREE.Mesh(
      new THREE.BoxGeometry(carportLen + 0.08, 0.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    carportTrim.position.set(lot.x, 3.68, carportZ + 2.88);
    worldGroup.add(carportRoof, carportTrim);

    [-lot.halfW + 3, 0, lot.halfW - 3].forEach((lx) => {
      const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.9, 8), lampPoleMat);
      cPost.position.set(lot.x + lx, 1.95, carportZ - 2.65);
      const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.5), lampPoleMat);
      cArm.position.set(lot.x + lx, 3.74, carportZ);
      worldGroup.add(cPost, cArm);
        colliders.push({ x: lot.x + lx, z: carportZ - 2.65, halfW: 0.25, halfD: 0.25, kind: 'barrier' });
      });
    }

    [-lot.halfW + 3, 0, lot.halfW - 3].forEach((lx) => {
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

  // 5. 7 Cape Town Covered Parking Taxi Ranks
  const rankBeaconRings: THREE.Mesh[] = [];
  const rankSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.76, roughness: 0.34 });
  const rankRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.42 });
  const concretePlatformMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.9,
    metalness: 0.05,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });

  const shelterAssets = createSharedShelterAssets();
  const spazaAssets = getSpazaAssets();
  const passengerAssets = getPassengerAssets();

  const SPAZA_SHOP_NAMES = [
    'Station Spaza',
    'Voortrekker Tuck',
    'Interchange Spaza',
    'NY1 Fresh Spaza',
    'Delft Corner Shop',
    'Town Centre Spaza',
    'Site C Amagwinya',
  ];
  const SPAZA_WALL_COLORS = [
    0x1d4ed8,
    0x15803d,
    0xb91c1c,
    0xd97706,
    0x0f766e,
    0xc2410c,
    0x6d28d9,
  ];

  CAPE_TOWN_RANKS.forEach((rank, rIdx) => {
    const sz = rank.plazaZ >= rank.z ? 1 : -1;
    const { halfW: plazaHalfW, halfD: plazaHalfD } = getRankHalfSize(rank);
    const feederZ = getRankFeederZ(rank);
    const isLargeTerminus = (rank.bayCount ?? 5) > 10;

    // Place passenger waiting shelters along the back edge of every rank plaza
    // (small ranks place one left-of-center to leave clear space for the side Spaza shop)
    const shelterOffsetsX = isLargeTerminus ? [-10, 10] : [-5.5];
    shelterOffsetsX.forEach((offsetX, sIdx) => {
      const shelter = createTaxiRankShelter(rank.name, shelterAssets, castShadows);
      const shelterX = rank.plazaX + offsetX;
      const shelterZ = rank.plazaZ + sz * (plazaHalfD - 2.2);

      shelter.position.set(shelterX, 0, shelterZ);
      // Face the shelter toward the taxi bays / road
      shelter.rotation.y = sz === 1 ? Math.PI : 0;
      worldGroup.add(shelter);

      colliders.push({
        x: shelterX,
        z: shelterZ,
        halfW: 3.3,
        halfD: 1.4,
        kind: 'building',
      });

      // 2 seated commuters on each shelter's bench (bench seat top at y=0.64, slab at y=0.15)
      [-1.15, 1.15].forEach((bx) => {
        const seated = createRankPassenger(true, false, passengerAssets);
        seated.position.set(bx, 0.15, -0.52);
        shelter.add(seated);
      });

      // 2 standing/hailing commuters beside each shelter (one hailing per shelter)
      const standingPositions: [number, number, boolean][] = [
        [-3.8, 0.35, sIdx % 2 === 1],
        [4.3, 0.25, sIdx % 2 === 0],
      ];
      standingPositions.forEach(([px, pz, hail]) => {
        const standing = createRankPassenger(false, hail, passengerAssets);
        standing.position.set(px, 0, pz);
        standing.rotation.y = (Math.random() - 0.5) * 0.4;
        shelter.add(standing);
      });
    });

    // Spawn a South African container Spaza shop on the side edge of every rank plaza
    const spaza = createSpazaShop(
      SPAZA_SHOP_NAMES[rIdx % SPAZA_SHOP_NAMES.length],
      SPAZA_WALL_COLORS[rIdx % SPAZA_WALL_COLORS.length],
      spazaAssets,
      castShadows
    );
    const spazaX = rank.plazaX + (plazaHalfW - 4.2);
    const spazaZ = rank.plazaZ + sz * (plazaHalfD - 2.6);
    spaza.position.set(spazaX, 0, spazaZ);
    spaza.rotation.y = sz === 1 ? Math.PI : 0;
    worldGroup.add(spaza);

    colliders.push({
      x: spazaX,
      z: spazaZ,
      halfW: 3.2,
      halfD: 1.7,
      kind: 'building',
    });

    const plazaPad = new THREE.Mesh(
      new THREE.PlaneGeometry(plazaHalfW * 2, plazaHalfD * 2),
      roadMat
    );
    plazaPad.rotation.x = -Math.PI / 2;
    plazaPad.position.set(rank.plazaX, 0.046, rank.plazaZ);
    plazaPad.receiveShadow = true;
    worldGroup.add(plazaPad);

    const xFeederLen = Math.abs(rank.plazaX - rank.x);
    const xFeeder = new THREE.Mesh(new THREE.PlaneGeometry(xFeederLen, isLargeTerminus ? 13.0 : 11.5), roadMat);
    xFeeder.rotation.x = -Math.PI / 2;
    xFeeder.position.set((rank.x + rank.plazaX) / 2, 0.043, feederZ);
    xFeeder.receiveShadow = true;
    worldGroup.add(xFeeder);

    const zFeederLen = Math.abs(rank.plazaZ - rank.z);
    const zFeeder = new THREE.Mesh(new THREE.PlaneGeometry(isLargeTerminus ? 13.0 : 11.5, zFeederLen), roadMat);
    zFeeder.rotation.x = -Math.PI / 2;
    zFeeder.position.set(rank.plazaX, 0.043, (rank.z + rank.plazaZ) / 2);
    zFeeder.receiveShadow = true;
    worldGroup.add(zFeeder);

    const g = new THREE.Group();
    g.position.set(rank.plazaX, 0, rank.plazaZ);

    const rankAccentMat = new THREE.MeshStandardMaterial({ color: rank.color, roughness: 0.4, metalness: 0.2 });

    if (isLargeTerminus) {
      const totalBays = rank.bayCount ?? 24;
      const baysPerRow = Math.ceil(totalBays / 2);
      const southBays = totalBays - baysPerRow;
      const bayPitch = 4.6;
      const platWidth = baysPerRow * bayPitch + 2.4;
      const platDepth = 6.0;

      // Central elevated concrete passenger boarding concourse
      const platform = new THREE.Mesh(new THREE.BoxGeometry(platWidth, 0.22, platDepth), concretePlatformMat);
      platform.position.set(0, 0.11, 0);
      platform.receiveShadow = true;
      g.add(platform);

      [-1, 1].forEach((side) => {
        const curbStripe = new THREE.Mesh(new THREE.BoxGeometry(platWidth + 0.04, 0.23, 0.28), lineMat);
        curbStripe.position.set(0, 0.115, side * (platDepth / 2 - 0.14));
        g.add(curbStripe);
      });

      colliders.push({
        x: rank.plazaX,
        z: rank.plazaZ,
        halfW: platWidth / 2 + 0.15,
        halfD: platDepth / 2 + 0.1,
        kind: 'barrier',
      });

      const dummy = new THREE.Object3D();

      // Instanced commuter benches along both sides of the central island
      const benchXs: number[] = [];
      for (let bx = -platWidth / 2 + 6; bx <= platWidth / 2 - 6; bx += 11) {
        benchXs.push(bx);
      }
      if (benchXs.length > 0) {
        const benchGeo = new THREE.BoxGeometry(2.2, 0.1, 0.56);
        const legGeo = new THREE.BoxGeometry(0.14, 0.42, 0.5);
        const seatInst = new THREE.InstancedMesh(benchGeo, benchWoodMat, benchXs.length * 2);
        const legInst = new THREE.InstancedMesh(legGeo, rankSteelMat, benchXs.length * 4);
        let sIdx = 0;
        let lIdx = 0;
        [-0.95, 0.95].forEach((bz) => {
          benchXs.forEach((bx) => {
            dummy.position.set(bx, 0.65, bz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            seatInst.setMatrixAt(sIdx++, dummy.matrix);

            [-0.85, 0.85].forEach((lox) => {
              dummy.position.set(bx + lox, 0.43, bz);
              dummy.updateMatrix();
              legInst.setMatrixAt(lIdx++, dummy.matrix);
            });
          });
        });
        seatInst.instanceMatrix.needsUpdate = true;
        legInst.instanceMatrix.needsUpdate = true;
        g.add(seatInst, legInst);
      }

      // Instanced yellow safety bollards along both boarding curbs
      const bollardXs: number[] = [];
      for (let bx = -platWidth / 2 + 1.5; bx <= platWidth / 2 - 1.5; bx += 5.5) {
        bollardXs.push(bx);
      }
      if (bollardXs.length > 0) {
        const bollardGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8);
        const bollardInst = new THREE.InstancedMesh(bollardGeo, lineMat, bollardXs.length * 2);
        let bi = 0;
        [-2.62, 2.62].forEach((bz) => {
          bollardXs.forEach((bx) => {
            dummy.position.set(bx, 0.52, bz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            bollardInst.setMatrixAt(bi++, dummy.matrix);
          });
        });
        bollardInst.instanceMatrix.needsUpdate = true;
        g.add(bollardInst);
      }

      // Instanced painted bay divider lines (North & South rows)
      const northLines = baysPerRow + 1;
      const southLines = southBays + 1;
      const divGeo = new THREE.PlaneGeometry(0.18, 7.0);
      divGeo.rotateX(-Math.PI / 2);
      const divInst = new THREE.InstancedMesh(divGeo, lineMat, northLines + southLines);
      let di = 0;
      const northStartLineX = -(baysPerRow * bayPitch) / 2;
      for (let i = 0; i <= baysPerRow; i++) {
        dummy.position.set(northStartLineX + i * bayPitch, 0.068, -6.7);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        divInst.setMatrixAt(di++, dummy.matrix);
      }
      const southStartLineX = -(southBays * bayPitch) / 2;
      for (let i = 0; i <= southBays; i++) {
        dummy.position.set(southStartLineX + i * bayPitch, 0.068, 6.7);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        divInst.setMatrixAt(di++, dummy.matrix);
      }
      divInst.instanceMatrix.needsUpdate = true;
      g.add(divInst);

      // Instanced yellow wheel-stop bars for every bay
      const stopGeo = new THREE.BoxGeometry(2.6, 0.09, 0.24);
      const stopInst = new THREE.InstancedMesh(stopGeo, lineMat, totalBays);
      let sti = 0;
      for (let i = 0; i < baysPerRow; i++) {
        const bx = -((baysPerRow - 1) * bayPitch) / 2 + i * bayPitch;
        dummy.position.set(bx, 0.045, -3.95);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stopInst.setMatrixAt(sti++, dummy.matrix);
      }
      for (let i = 0; i < southBays; i++) {
        const bx = -((southBays - 1) * bayPitch) / 2 + i * bayPitch;
        dummy.position.set(bx, 0.045, 3.95);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stopInst.setMatrixAt(sti++, dummy.matrix);
      }
      stopInst.instanceMatrix.needsUpdate = true;
      g.add(stopInst);

      // Steel shelter columns + cross rafters along central spine
      const colXs: number[] = [];
      const colCount = Math.max(5, Math.round(platWidth / 12) + 1);
      for (let c = 0; c < colCount; c++) {
        colXs.push(-platWidth / 2 + 2.5 + (c * (platWidth - 5)) / (colCount - 1));
      }
      const plinthGeo = new THREE.BoxGeometry(0.68, 0.45, 0.68);
      const colGeo = new THREE.BoxGeometry(0.32, 4.75, 0.32);
      const rafterGeo = new THREE.BoxGeometry(0.24, 0.28, 20.8);
      const plinthInst = new THREE.InstancedMesh(plinthGeo, concretePlatformMat, colXs.length);
      const colInst = new THREE.InstancedMesh(colGeo, rankSteelMat, colXs.length);
      const rafterInst = new THREE.InstancedMesh(rafterGeo, rankSteelMat, colXs.length);
      colInst.castShadow = castShadows;
      colXs.forEach((cx, ci) => {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.position.set(cx, 0.34, 0);
        dummy.updateMatrix();
        plinthInst.setMatrixAt(ci, dummy.matrix);

        dummy.position.set(cx, 2.58, 0);
        dummy.updateMatrix();
        colInst.setMatrixAt(ci, dummy.matrix);

        dummy.position.set(cx, 4.92, 0);
        dummy.updateMatrix();
        rafterInst.setMatrixAt(ci, dummy.matrix);
      });
      plinthInst.instanceMatrix.needsUpdate = true;
      colInst.instanceMatrix.needsUpdate = true;
      rafterInst.instanceMatrix.needsUpdate = true;
      g.add(plinthInst, colInst, rafterInst);

      // Roof deck covering both bay rows & central island
      const roofW = platWidth + 2.0;
      const roofD = 21.0;
      const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.18, roofD), rankRoofMat);
      shelterRoof.position.set(0, 5.1, 0);
      shelterRoof.castShadow = castShadows;
      shelterRoof.receiveShadow = true;
      g.add(shelterRoof);

      // Instanced roof ribs
      const ribCount = Math.floor(roofW / 2.2) + 1;
      const ribGeo = new THREE.BoxGeometry(0.14, 0.08, roofD + 0.04);
      const ribInst = new THREE.InstancedMesh(ribGeo, rankSteelMat, ribCount);
      for (let ri = 0; ri < ribCount; ri++) {
        const rx = -roofW / 2 + 0.4 + (ri * (roofW - 0.8)) / Math.max(1, ribCount - 1);
        dummy.position.set(rx, 5.21, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        ribInst.setMatrixAt(ri, dummy.matrix);
      }
      ribInst.instanceMatrix.needsUpdate = true;
      g.add(ribInst);

      // Accent fascia & dual illuminated rank signs facing North & South drive aisles
      const signTex = makeRankSignTexture(`${rank.name} RANK`, `${rank.suburb} · Bays 1-${totalBays}`, rank.color);
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.38 });
      [-1, 1].forEach((side) => {
        const edgeZ = side * (roofD / 2 - 0.05);
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.1, 0.36, 0.2), rankAccentMat);
        fascia.position.set(0, 5.32, edgeZ);
        const signBoard = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.3, 0.3), signMat);
        signBoard.position.set(0, 6.58, edgeZ);
        signBoard.rotation.y = side > 0 ? 0 : Math.PI;
        g.add(fascia, signBoard);
      });

      // Under-canopy LED bars + night light pool
      const underGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde68a,
        emissiveIntensity: 0.35,
      });
      lampGlowMats.push(underGlowMat);
      const ledGeo = new THREE.BoxGeometry(4.2, 0.08, 0.24);
      const ledXs: number[] = [];
      for (let lx = -platWidth / 2 + 8; lx <= platWidth / 2 - 8; lx += 12) {
        ledXs.push(lx);
      }
      if (ledXs.length > 0) {
        const ledInst = new THREE.InstancedMesh(ledGeo, underGlowMat, ledXs.length * 2);
        let li = 0;
        [-6.5, 6.5].forEach((lz) => {
          ledXs.forEach((lx) => {
            dummy.position.set(lx, 4.95, lz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            ledInst.setMatrixAt(li++, dummy.matrix);
          });
        });
        ledInst.instanceMatrix.needsUpdate = true;
        g.add(ledInst);
      }

      const rankLightPool = new THREE.Mesh(
        new THREE.PlaneGeometry(platWidth, roofD),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.0, depthWrite: false })
      );
      rankLightPool.rotation.x = -Math.PI / 2;
      rankLightPool.position.set(0, 0.069, 0);
      lampPools.push(rankLightPool);
      g.add(rankLightPool);

      // Park 3–5 drivable Toyota Quantum minibuses spaced across North & South bays (keeps frame 1 super smooth)
      const parkedCap = quality.tier === 'low' ? 3 : 5;
      const parkedCount = Math.min(parkedCap, totalBays, rank.parkedMiniCount ?? 5);
      const rankPaintColors = ['#f8fafc', '#fef08a', '#e2e8f0', '#f1f5f9'];
      const pickedBays: number[] = [];
      for (let k = 0; k < parkedCount; k++) {
        let bayIdx = Math.floor(((k + 0.5) * totalBays) / parkedCount);
        while (pickedBays.includes(bayIdx) && bayIdx + 1 < totalBays) bayIdx++;
        if (!pickedBays.includes(bayIdx)) pickedBays.push(bayIdx);
      }

      const rankTaxis = TRAFFIC_GLB_MODELS.filter((m) => m.kind === 'taxi');
      pickedBays.forEach((bayIdx, k) => {
        const isNorthRow = bayIdx < baysPerRow;
        const rowSlot = isNorthRow ? bayIdx : bayIdx - baysPerRow;
        const rowCount = isNorthRow ? baysPerRow : southBays;
        const bayX = -((rowCount - 1) * bayPitch) / 2 + rowSlot * bayPitch;
        const bayZ = isNorthRow ? -6.7 : 6.7;
        const heading = isNorthRow ? (k % 3 === 0 ? 0 : Math.PI) : (k % 3 === 0 ? Math.PI : 0);
        const parkedCol = rankPaintColors[(rIdx + k) % rankPaintColors.length];
        const taxiEntry = rankTaxis.length > 0 ? rankTaxis[(rIdx + k) % rankTaxis.length] : undefined;

        const taxiRes = createCivilianVehicle('rival-taxi', parkedCol, 'lod', taxiEntry);
        const taxiMesh = taxiRes.group;
        taxiMesh.position.set(bayX, 0, bayZ);
        taxiMesh.rotation.y = heading;
        g.add(taxiMesh);

        const worldX = rank.plazaX + bayX;
        const worldZ = rank.plazaZ + bayZ;
        const colliderIndex = colliders.length;
        colliders.push({
          x: worldX,
          z: worldZ,
          halfW: 1.05,
          halfD: 2.5,
          kind: 'car',
        });
        parkedSpots.push({
          id: `rank_${rank.id}_${k}`,
          kind: 'taxi',
          colorHex: parkedCol,
          x: worldX,
          z: worldZ,
          heading,
          mesh: taxiMesh,
          colliderIndex,
          glbPath: taxiRes.modelPath,
          targetLength: taxiRes.targetLength,
        });
      });

      const bayRing = new THREE.Mesh(
        new THREE.RingGeometry(2.3, 3.0, 32),
        new THREE.MeshBasicMaterial({ color: rank.color, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      bayRing.rotation.x = -Math.PI / 2;
      bayRing.position.set(0, 0.08, -sz * 15);
      g.add(bayRing);
      rankBeaconRings.push(bayRing);

      worldGroup.add(g);
      return;
    }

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

    const bayLineZ = sz * 3.1;
    [-12.0, -7.2, -2.4, 2.4, 7.2, 12.0].forEach((lx) => {
      const stallDivider = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 6.2), lineMat);
      stallDivider.rotation.x = -Math.PI / 2;
      stallDivider.position.set(lx, 0.068, bayLineZ);
      g.add(stallDivider);
    });

    [-9.6, -4.8, 0, 4.8, 9.6].forEach((bx) => {
      const stopBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.24), lineMat);
      stopBar.position.set(bx, 0.045, platZ - sz * 2.4);
      g.add(stopBar);
    });

    const roofCenterZ = sz * 4.2;
    const colZ = platZ + sz * 0.1;
    const roofSignDir = -sz;

    [-11.4, -3.8, 3.8, 11.4].forEach((cx) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.45, 0.62), concretePlatformMat);
      plinth.position.set(cx, 0.34, colZ);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.3, 0.28), rankSteelMat);
      col.position.set(cx, 2.35, colZ);
      col.castShadow = true;

      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 12.6), rankSteelMat);
      rafter.position.set(cx, 4.46, roofCenterZ);
      rafter.rotation.x = sz * 0.05;

      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 3.1), rankSteelMat);
      brace.position.set(cx, 3.65, colZ - sz * 1.15);
      brace.rotation.x = sz * 0.62;

      g.add(plinth, col, rafter, brace);
    });

    [-sz * 1.2, sz * 3.8, sz * 8.4].forEach((pz) => {
      const purlin = new THREE.Mesh(new THREE.BoxGeometry(26.0, 0.14, 0.16), rankSteelMat);
      purlin.position.set(0, 4.45 + (pz - roofCenterZ) * sz * 0.05, pz);
      g.add(purlin);
    });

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

    const signTex = makeRankSignTexture(`${rank.name} RANK`, `${rank.suburb} · Bays 1-5`, rank.color);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 2.1, 0.28),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.38 })
    );
    signBoard.position.set(0, 6.05, frontEdgeZ);
    signBoard.rotation.y = roofSignDir > 0 ? 0 : Math.PI;
    g.add(signBoard);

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

    const smallRankTaxis = TRAFFIC_GLB_MODELS.filter((m) => m.kind === 'taxi');
    [-9.6, 4.8].forEach((bayX, bIdx) => {
      const parkedCol = (rIdx + bIdx) % 2 === 0 ? '#f8fafc' : '#fef08a';
      const taxiEntry = smallRankTaxis.length > 0 ? smallRankTaxis[(rIdx + bIdx) % smallRankTaxis.length] : undefined;
      const taxiRes = createCivilianVehicle('rival-taxi', parkedCol, 'lod', taxiEntry);
      const taxiMesh = taxiRes.group;
      const heading = sz > 0 ? 0 : Math.PI;
      taxiMesh.position.set(bayX, 0, bayLineZ + sz * 0.4);
      taxiMesh.rotation.y = heading;
      g.add(taxiMesh);
      const worldX = rank.plazaX + bayX;
      const worldZ = rank.plazaZ + bayLineZ + sz * 0.4;
      const colliderIndex = colliders.length;
      colliders.push({
        x: worldX,
        z: worldZ,
        halfW: 1.05,
        halfD: 2.4,
        kind: 'car',
      });
      parkedSpots.push({
        id: `rank_${rank.id}_${bIdx}`,
        kind: 'taxi',
        colorHex: parkedCol,
        x: worldX,
        z: worldZ,
        heading,
        mesh: taxiMesh,
        colliderIndex,
        glbPath: taxiRes.modelPath,
        targetLength: taxiRes.targetLength,
      });
    });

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

  // Helper for crisp shop / convenience store sign textures
  const makeShopSignTexture = (title: string, subtitle: string, bg: string, accent: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 512, 16);
      ctx.fillRect(0, 112, 512, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title.toUpperCase().slice(0, 22), 256, 54);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(subtitle.toUpperCase(), 256, 92);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  // 6. Gas Station Forecourts & Convenience Stores
  PETROL_STATIONS.forEach((st) => {
    const g = new THREE.Group();
    g.position.set(st.x, 0, st.z);

    // Brand colors
    const isShell = st.brand === 'Shell';
    const isTotal = st.brand === 'Total';
    const isAstron = st.brand === 'Astron';
    const primaryHex = isShell ? 0xdc2626 : isTotal ? 0xe11d48 : isAstron ? 0x16a34a : 0x0284c7;
    const accentHex = isShell ? 0xfacc15 : isTotal ? 0xf59e0b : isAstron ? 0xf97316 : 0xf59e0b;
    const primaryCss = isShell ? '#dc2626' : isTotal ? '#e11d48' : isAstron ? '#16a34a' : '#0284c7';
    const accentCss = isShell ? '#facc15' : '#f59e0b';

    // Connected forecourt concrete apron flush with road shoulder
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.036, -18.5);
    apron.receiveShadow = castShadows;
    g.add(apron);

    // Overhead Fuel Canopy
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.32, metalness: 0.28 })
    );
    canopy.position.set(0, 4.7, -14.2);
    canopy.castShadow = castShadows;
    g.add(canopy);

    const canopyUnder = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 9.2),
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    canopyUnder.rotation.x = Math.PI / 2;
    canopyUnder.position.set(0, 4.32, -14.2);
    g.add(canopyUnder);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 0.22, 10.2),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.5 })
    );
    trim.position.set(0, 4.38, -14.2);
    g.add(trim);

    // Canopy sign band (reuse single canvas texture)
    const canopySignTex = makeShopSignTexture(st.brand, st.storeName, primaryCss, accentCss);
    const canopySign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 0.65),
      new THREE.MeshStandardMaterial({
        map: canopySignTex,
        emissive: 0xffffff,
        emissiveMap: canopySignTex,
        emissiveIntensity: 0.25,
      })
    );
    canopySign.position.set(0, 4.72, -9.12);
    g.add(canopySign);

    // Twin Fuel Islands with Pumps & Columns
    [-4.6, 4.6].forEach((px) => {
      const island = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.22, 5.2),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 })
      );
      island.position.set(px, 0.11, -14.2);
      g.add(island);

      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 4.6, 0.48),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
      );
      col.position.set(px, 2.3, -14.2);
      g.add(col);

      [-1.55, 1.55].forEach((pzOff) => {
        const pump = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 1.75, 0.68),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 })
        );
        pump.position.set(px, 0.98, -14.2 + pzOff);
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.36, 0.7),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45 })
        );
        screen.position.set(px, 1.45, -14.2 + pzOff);
        g.add(pump, screen);
      });
    });

    // Convenience Store Building behind forecourt
    const storeW = 16.4;
    const storeH = 4.6;
    const storeD = 8.4;
    const storeZ = -25.6;
    const storeBody = new THREE.Mesh(
      new THREE.BoxGeometry(storeW, storeH, storeD),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })
    );
    storeBody.position.set(0, storeH / 2, storeZ);
    storeBody.castShadow = castShadows;
    storeBody.receiveShadow = true;
    g.add(storeBody);

    const storeFascia = new THREE.Mesh(
      new THREE.BoxGeometry(storeW + 0.4, 1.05, storeD + 0.4),
      new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.36 })
    );
    storeFascia.position.set(0, storeH - 0.3, storeZ);
    g.add(storeFascia);

    const storeSignTex = makeShopSignTexture(st.storeName, 'OPEN 24 HOURS · FUEL & ATM', '#0f172a', accentCss);
    const storeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.8, 1.15),
      new THREE.MeshBasicMaterial({ map: storeSignTex })
    );
    storeSign.position.set(0, storeH - 0.25, storeZ + storeD / 2 + 0.24);
    g.add(storeSign);

    // Lit Glass Storefront Window + Sliding Door
    const storeWindowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.2,
    });
    const leftWin = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.4), storeWindowMat);
    leftWin.position.set(-4.6, 1.5, storeZ + storeD / 2 + 0.03);
    const rightWin = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.4), storeWindowMat);
    rightWin.position.set(4.6, 1.5, storeZ + storeD / 2 + 0.03);
    const doorFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.25 })
    );
    doorFrame.position.set(0, 1.32, storeZ + storeD / 2 + 0.04);
    g.add(leftWin, rightWin, doorFrame);

    // Roadside Price Pylon (set well back from road curb)
    const pylonPole = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 6.2, 0.45),
      new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.36 })
    );
    pylonPole.position.set(10.5, 3.1, -11.4);
    const pylonFace = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 2.4, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.42 })
    );
    pylonFace.position.set(10.5, 4.4, -11.4);
    g.add(pylonPole, pylonFace);

    // Safety Bollards
    [-6.2, -3.0, 3.0, 6.2].forEach((bx) => {
      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
      );
      bollard.position.set(bx, 0.45, storeZ + storeD / 2 + 1.1);
      g.add(bollard);
    });

    const fuelPad = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 4.8, 28),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    fuelPad.rotation.x = -Math.PI / 2;
    fuelPad.position.set(0, 0.08, -10.8);
    g.add(fuelPad);

    colliders.push({ x: st.x, z: st.z + storeZ, halfW: storeW / 2, halfD: storeD / 2, kind: 'building' });
    worldGroup.add(g);
  });

  // 6b. Named Cape Town Shops, Spaza Stores & Corner Cafés
  SHOPS.forEach((shop) => {
    const g = new THREE.Group();
    g.position.set(shop.x, 0, shop.z);
    g.rotation.y = shop.rotationY;

    const w = shop.category === 'spaza' ? 10.5 : 14.5;
    const h = shop.category === 'spaza' ? 3.8 : 5.2;
    const d = shop.category === 'spaza' ? 7.2 : 9.0;

    // Apron paving pad connecting shopfront toward road
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 4.5, d + 7.5),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.035, 3.0);
    apron.receiveShadow = castShadows;
    g.add(apron);

    // Main store body
    const wallColor = shop.category === 'spaza' ? 0xfef3c7 : 0xe2e8f0;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.72 })
    );
    body.position.set(0, h / 2, 0);
    body.castShadow = castShadows;
    body.receiveShadow = castShadows;
    g.add(body);

    // Colored parapet stripe & rooftop AC box
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.35, 0.85, d + 0.35),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(shop.accentColor), roughness: 0.42 })
    );
    parapet.position.set(0, h - 0.1, 0);
    g.add(parapet);

    const acBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.9, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.45 })
    );
    acBox.position.set(w * 0.25, h + 0.75, -d * 0.2);
    g.add(acBox);

    // Slanted storefront awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.2, 0.18, 2.3),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(shop.awningColor), roughness: 0.55 })
    );
    awning.position.set(0, 2.85, d / 2 + 1.0);
    awning.rotation.x = 0.24;
    awning.castShadow = false;
    g.add(awning);

    // Branded storefront signboard
    const signTex = makeShopSignTexture(
      shop.name,
      shop.category === 'spaza' ? 'AIRTIME · COLD DRINKS · GROCERIES' : 'CONVENIENCE STORE · OPEN LATE',
      '#0f172a',
      shop.accentColor
    );
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(11.5, w - 0.8), 1.2),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, h - 0.15, d / 2 + 0.22);
    g.add(sign);

    // Illuminated display windows & entrance door
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.5,
      roughness: 0.18,
    });
    const winW = w * 0.34;
    const winL = new THREE.Mesh(new THREE.PlaneGeometry(winW, 2.0), winMat);
    winL.position.set(-w * 0.28, 1.4, d / 2 + 0.03);
    const winR = new THREE.Mesh(new THREE.PlaneGeometry(winW, 2.0), winMat);
    winR.position.set(w * 0.28, 1.4, d / 2 + 0.03);
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.35),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
    );
    door.position.set(0, 1.18, d / 2 + 0.04);
    g.add(winL, winR, door);

    // Security bollards outside door
    [-2.4, 2.4].forEach((bx) => {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
      );
      b.position.set(bx, 0.42, d / 2 + 2.1);
      g.add(b);
    });

    const isRotated = Math.abs(Math.sin(shop.rotationY)) > 0.5;
    colliders.push({
      x: shop.x,
      z: shop.z,
      halfW: isRotated ? d / 2 : w / 2,
      halfD: isRotated ? w / 2 : d / 2,
      kind: 'building',
    });
    worldGroup.add(g);
  });

  // 6c. Area SAPS Police Stations (One per Cape Town District)
  const sapsWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 });
  const sapsBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.36, metalness: 0.25 });
  const sapsGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.3 });
  const sapsApronMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
  const sapsGlassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.25,
  });
  const sapsBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 1.5,
  });

  POLICE_STATIONS.forEach((ps, psIdx) => {
    const g = new THREE.Group();
    g.position.set(ps.x, 0, ps.z);
    g.rotation.y = ps.rotationY;

    const w = 17.2;
    const h = 5.4;
    const d = 9.4;

    // Concrete station forecourt apron reaching road shoulder
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), sapsApronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.036, 5.2);
    apron.receiveShadow = castShadows;
    g.add(apron);

    // Main station Charge Office building
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sapsWallMat);
    body.position.set(0, h / 2, 0);
    body.castShadow = castShadows;
    body.receiveShadow = castShadows;
    g.add(body);

    // SAPS Royal Blue upper fascia + yellow/gold stripe
    const upperBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.25, d + 0.3), sapsBlueMat);
    upperBand.position.set(0, h - 0.5, 0);
    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.24, d + 0.36), sapsGoldMat);
    goldBand.position.set(0, h - 1.18, 0);
    g.add(upperBand, goldBand);

    // Covered portico & twin pillars at Charge Office entrance
    const portico = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.32, 3.0), sapsBlueMat);
    portico.position.set(0, 3.35, d / 2 + 1.45);
    const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.3, 0.42), sapsBlueMat);
    pLeft.position.set(-2.9, 1.65, d / 2 + 2.55);
    const pRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.3, 0.42), sapsBlueMat);
    pRight.position.set(2.9, 1.65, d / 2 + 2.55);
    g.add(portico, pLeft, pRight);

    // Illuminated SAPS Station Signboard & Blue Entrance Beacon Dome
    const signTex = makeShopSignTexture(ps.name, 'SAPS 10111 CHARGE OFFICE · 24H', '#1e3a8a', '#facc15');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(13.0, 1.25),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, h - 0.48, d / 2 + 0.22);
    const beaconDome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), sapsBeaconMat);
    beaconDome.position.set(0, 3.72, d / 2 + 2.5);
    g.add(sign, beaconDome);

    // Reception windows + double sliding glass door
    const winL = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.0), sapsGlassMat);
    winL.position.set(-5.6, 1.65, d / 2 + 0.03);
    const winR = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.0), sapsGlassMat);
    winR.position.set(5.6, 1.65, d / 2 + 0.03);
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.5), sapsGlassMat);
    doorGlass.position.set(0, 1.25, d / 2 + 0.04);
    g.add(winL, winR, doorGlass);

    // Reserved SAPS Patrol Parking Bay & Drivable Station Patrol Vehicle
    const bayStripe = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.16), sapsGoldMat);
    bayStripe.rotation.x = -Math.PI / 2;
    bayStripe.position.set(-6.5, 0.06, d / 2 + 6.4);
    g.add(bayStripe);

    const patrolEntry =
      EMERGENCY_GLB_MODELS.find((e) => e.id === ps.patrolRosterId) ||
      EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-gti-mk7') ||
      EMERGENCY_GLB_MODELS[0];
    const agency: 'SAPS' | 'Metro Police' = patrolEntry.kind === 'metro' ? 'Metro Police' : 'SAPS';
    const patrolRig = createPoliceVehicle(agency, patrolEntry.id, 'lod', patrolEntry);
    const localPatrolX = -6.5;
    const localPatrolZ = d / 2 + 3.4;
    const cosY = Math.cos(ps.rotationY);
    const sinY = Math.sin(ps.rotationY);
    const worldPatrolX = ps.x + localPatrolX * cosY + localPatrolZ * sinY;
    const worldPatrolZ = ps.z - localPatrolX * sinY + localPatrolZ * cosY;
    const worldPatrolHeading = ps.rotationY + Math.PI / 2;
    patrolRig.group.position.set(localPatrolX, 0, localPatrolZ);
    patrolRig.group.rotation.y = Math.PI / 2;
    g.add(patrolRig.group);

    const patrolColliderIdx = colliders.length;
    colliders.push({ x: worldPatrolX, z: worldPatrolZ, halfW: 1.3, halfD: 2.3, kind: 'car' });
    parkedSpots.push({
      id: `station_${ps.id}_${psIdx}`,
      rosterId: patrolEntry.id,
      kind: patrolEntry.kind,
      colorHex: patrolEntry.defaultColor || '#f8fafc',
      x: worldPatrolX,
      z: worldPatrolZ,
      heading: worldPatrolHeading,
      mesh: patrolRig.group,
      colliderIndex: patrolColliderIdx,
      glbPath: patrolRig.glbPath || patrolEntry.path,
      targetLength: patrolRig.targetLength || patrolEntry.targetLength,
    });

    const isRotated = Math.abs(Math.sin(ps.rotationY)) > 0.5;
    colliders.push({
      x: ps.x,
      z: ps.z,
      halfW: isRotated ? d / 2 : w / 2,
      halfD: isRotated ? w / 2 : d / 2,
      kind: 'building',
    });
    worldGroup.add(g);
  });

  // 7. SAPS / Metro Police Roadblock Props, Parked Hilux Patrol Units & Articulated SAPS Officers
  const coneGeo = new THREE.ConeGeometry(0.28, 0.72, 10);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.25 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const roadblockUnits: { rig: EmergencyRig; x: number; z: number; rosterId: string; agency: 'SAPS' | 'Metro Police' }[] = [];
  const roadblockOfficers: { rig: PedestrianRig; x: number; z: number; phase: number }[] = [];

  ROADBLOCKS.forEach((rb, rbIdx) => {
    const g = new THREE.Group();
    g.position.set(rb.x, 0, rb.z);
    const isEW = rb.orientation === 'ew';
    if (isEW) g.rotation.y = Math.PI / 2;

    [-6.6, -4.6, 4.6, 6.6].forEach((cx) => {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(cx, 0.36, 0);
      g.add(cone);
    });

    const barrier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.24), barrierMat);
    barrier.position.set(-6.9, 0.45, 2.1);
    g.add(barrier);

    // Park a SAPS / Metro Police patrol unit (Navara 2021, Golf GTI Mk7, or Corolla E180) neatly on the road shoulder
    const sapsPool = ['saps-navara-2021', 'saps-gti-mk7', 'saps-corolla-e180'];
    const metroPool = ['metro-navara-2021', 'metro-gti-mk7'];
    const patrolId =
      rb.agency === 'Metro Police'
        ? metroPool[rbIdx % metroPool.length]
        : sapsPool[rbIdx % sapsPool.length];
    const patrolEntry = EMERGENCY_GLB_MODELS.find((e) => e.id === patrolId);
    const patrolRosterId = patrolEntry?.id || patrolId;
    const patrolRig = createPoliceVehicle(rb.agency, patrolRosterId, 'lod', patrolEntry);
    patrolRig.group.position.set(-8.6, 0, -2.6);
    patrolRig.group.rotation.y = 0.24;
    g.add(patrolRig.group);

    // Compute world coordinates for distance-culled lightbar pulsing & officer waving
    const cosY = isEW ? 0 : 1;
    const sinY = isEW ? 1 : 0;
    const toWorld = (lx: number, lz: number) => ({
      wx: rb.x + lx * cosY + lz * sinY,
      wz: rb.z - lx * sinY + lz * cosY,
    });

    const unitPos = toWorld(-8.6, -2.6);
    roadblockUnits.push({ rig: patrolRig, x: unitPos.wx, z: unitPos.wz, rosterId: patrolRosterId, agency: rb.agency });
    colliders.push({ x: unitPos.wx, z: unitPos.wz, halfW: 1.25, halfD: 2.45, kind: 'car' });

    // Spawn 2 articulated SAPS officers in uniform beside the barrier and patrol bay
    ([
      { lx: -2.2, lz: 2.5, rotY: 0.15, phase: rbIdx * 1.3 },
      { lx: 4.8, lz: -1.4, rotY: -0.45, phase: rbIdx * 1.3 + 1.8 },
    ] as const).forEach((o, oIdx) => {
      const officerRig = createPedestrian(0x1e3a8a, 0x0f172a, { role: 'saps', seed: rbIdx * 4 + oIdx });
      officerRig.group.position.set(o.lx, 0, o.lz);
      officerRig.group.rotation.y = o.rotY;
      g.add(officerRig.group);
      const oWorld = toWorld(o.lx, o.lz);
      roadblockOfficers.push({ rig: officerRig, x: oWorld.wx, z: oWorld.wz, phase: o.phase });
    });

    worldGroup.add(g);
  });

  // 8. Traffic Lights (shared geometry instances for minimal draw/memory overhead)
  const trafficLightMeshes: TrafficLightMeshes[] = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 });
  const tlPoleGeo = new THREE.CylinderGeometry(0.14, 0.17, 5.1, 8);
  const tlArmGeo = new THREE.BoxGeometry(1.3, 0.12, 0.12);
  const tlHeadGeo = new THREE.BoxGeometry(0.55, 1.48, 0.45);
  const tlBulbGeo = new THREE.SphereGeometry(0.15, 8, 8);
  TRAFFIC_LIGHTS.forEach((tl) => {
    ([
      { ox: 12.8, oz: 12.8, rotY: 0 },
      { ox: -12.8, oz: -12.8, rotY: Math.PI },
    ] as const).forEach(({ ox, oz, rotY }) => {
      const poleX = tl.x + ox;
      const poleZ = tl.z + oz;
      if (isPointOnRoad(poleX, poleZ, 1.0)) return;
      const g = new THREE.Group();
      g.position.set(poleX, 0, poleZ);
      g.rotation.y = rotY;

      const pole = new THREE.Mesh(tlPoleGeo, poleMat);
      pole.position.y = 2.55;
      const arm = new THREE.Mesh(tlArmGeo, poleMat);
      arm.position.set(-0.6, 4.95, 0);
      const head = new THREE.Mesh(tlHeadGeo, poleMat);
      head.position.set(-1.1, 4.55, 0);
      g.add(pole, arm, head);

      const red = new THREE.Mesh(
        tlBulbGeo,
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4 })
      );
      red.position.set(-1.1, 5.0, 0.22);
      const amber = new THREE.Mesh(
        tlBulbGeo,
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.1 })
      );
      amber.position.set(-1.1, 4.55, 0.22);
      const green = new THREE.Mesh(
        tlBulbGeo,
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 })
      );
      green.position.set(-1.1, 4.1, 0.22);
      g.add(red, amber, green);

      worldGroup.add(g);
      trafficLightMeshes.push({ red, amber, green, phaseOffset: tl.phaseOffset, x: tl.x, z: tl.z });
    });
  });

  // 8b. Roadside Boulevard Streetlights (strictly outside road asphalt, corners & driveways)
  const streetLampSpots: { x: number; z: number; rotY: number }[] = [];
  const nearIntersection = (x: number, z: number) =>
    X_ROADS.some((rx) => Math.abs(x - rx) < 26) && Z_ROADS.some((rz) => Math.abs(z - rz) < 26);
  const nearReservedZone = (x: number, z: number) =>
    CAPE_TOWN_RANKS.some((r) => {
      const { halfW, halfD } = getRankHalfSize(r);
      return (
        Math.hypot(x - r.x, z - r.z) < 26 ||
        (Math.abs(x - r.plazaX) < halfW + 8 && Math.abs(z - r.plazaZ) < halfD + 8)
      );
    }) ||
    PETROL_STATIONS.some((s) => Math.abs(x - s.x) < 22 && Math.abs(z - (s.z - 16)) < 22) ||
    SHOPS.some((s) => Math.hypot(x - s.x, z - s.z) < 22) ||
    POLICE_STATIONS.some((ps) => Math.hypot(x - ps.x, z - ps.z) < 26) ||
    PARKING_LOTS.some((l) => Math.abs(x - l.x) < l.halfW + 8 && Math.abs(z - l.z) < l.halfD + 8);
  const tryPushStreetLamp = (px: number, pz: number, rotY: number) => {
    if (isPointOnRoad(px, pz, 1.8)) return;
    if (nearIntersection(px, pz)) return;
    if (nearReservedZone(px, pz)) return;
    streetLampSpots.push({ x: px, z: pz, rotY });
  };

  X_ROADS.forEach((rx) => {
    for (let z = -515; z <= 535; z += 70) {
      tryPushStreetLamp(rx - 11.8, z, 0);
      tryPushStreetLamp(rx + 11.8, z + 35, Math.PI);
    }
  });
  Z_ROADS.forEach((rz) => {
    for (let x = -540; x <= 540; x += 70) {
      tryPushStreetLamp(x, rz - 11.8, -Math.PI / 2);
      tryPushStreetLamp(x + 35, rz + 11.8, Math.PI / 2);
    }
  });

  if (streetLampSpots.length > 0) {
    const slPoleGeo = new THREE.CylinderGeometry(0.08, 0.13, 6.0, 8);
    slPoleGeo.translate(0, 3.0, 0);
    const slArmGeo = new THREE.BoxGeometry(1.9, 0.1, 0.1);
    slArmGeo.translate(0.95, 5.95, 0);
    const slBulbGeo = new THREE.BoxGeometry(0.46, 0.1, 0.24);
    slBulbGeo.translate(1.85, 5.9, 0);
    const slPoolGeo = new THREE.CircleGeometry(6.8, 16);
    slPoolGeo.rotateX(-Math.PI / 2);
    slPoolGeo.translate(2.0, 0.066, 0);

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

  // 9. Cape Town Buildings with Lit Window Emissive Maps (Instanced per material for minimal draw calls)
  const buildingColors = ['#94a3b8', '#64748b', '#d6d3d1', '#cbd5e1', '#b45309', '#0e7490', '#be123c', '#15803d'];
  const cbdMats = buildingColors.map((c) => makeBuildingMaterialSet(c, true, quality.buildingTexSize));
  const subMats = buildingColors.map((c) => makeBuildingMaterialSet(c, false, quality.buildingTexSize));
  const buildingEmissiveMats = [...cbdMats, ...subMats];

  interface BuildingPlacement {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
  }
  const cbdBuckets: BuildingPlacement[][] = buildingColors.map(() => []);
  const subBuckets: BuildingPlacement[][] = buildingColors.map(() => []);

  for (let gx = -510; gx <= 510; gx += 62) {
    for (let gz = -480; gz <= 500; gz += 62) {
      if (isPointOnRoad(gx, gz, 16)) continue;
      if (
        CAPE_TOWN_RANKS.some((r) => {
          const { halfW, halfD } = getRankHalfSize(r);
          return (
            Math.hypot(gx - r.x, gz - r.z) < 32 ||
            (Math.abs(gx - r.plazaX) < halfW + 14 && Math.abs(gz - r.plazaZ) < halfD + 14)
          );
        })
      ) {
        continue;
      }
      if (PETROL_STATIONS.some((s) => Math.hypot(gx - s.x, gz - s.z) < 36)) continue;
      if (SHOPS.some((s) => Math.hypot(gx - s.x, gz - s.z) < 26)) continue;
      if (POLICE_STATIONS.some((ps) => Math.hypot(gx - ps.x, gz - ps.z) < 28)) continue;
      if (PARKING_LOTS.some((l) => Math.abs(gx - l.x) < l.halfW + 15 && Math.abs(gz - l.z) < l.halfD + 15)) continue;

      const isCBD = gx < -200 && gz < -240;
      const isTownship = gz > 0;
      const width = isCBD ? 20 + (Math.abs(gx * 7) % 10) : isTownship ? 9 + (Math.abs(gx) % 6) : 14 + (Math.abs(gz) % 8);
      const depth = isCBD ? 20 + (Math.abs(gz * 3) % 10) : isTownship ? 8 + (Math.abs(gz) % 5) : 14;
      const height = isCBD
        ? 28 + (Math.abs(gx * gz) % 44)
        : isTownship
          ? 3.8 + (Math.abs(gx + gz) % 4)
          : 11 + (Math.abs(gx * 5 + gz) % 14);

      const matIdx = Math.abs(Math.floor(gx + gz)) % buildingColors.length;
      (isCBD ? cbdBuckets[matIdx] : subBuckets[matIdx]).push({
        x: gx,
        z: gz,
        w: width,
        h: height,
        d: depth,
      });
      colliders.push({ x: gx, z: gz, halfW: width / 2, halfD: depth / 2, kind: 'building' });
    }
  }

  const unitBuildingGeo = new THREE.BoxGeometry(1, 1, 1);
  const bDummy = new THREE.Object3D();
  const buildInstancedGroup = (buckets: BuildingPlacement[][], mats: THREE.MeshStandardMaterial[], allowCast: boolean) => {
    buckets.forEach((items, idx) => {
      if (items.length === 0) return;
      const inst = new THREE.InstancedMesh(unitBuildingGeo, mats[idx], items.length);
      inst.castShadow = allowCast;
      inst.receiveShadow = castShadows;
      items.forEach((it, i) => {
        bDummy.position.set(it.x, it.h / 2, it.z);
        bDummy.rotation.set(0, 0, 0);
        bDummy.scale.set(it.w, it.h, it.d);
        bDummy.updateMatrix();
        inst.setMatrixAt(i, bDummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      worldGroup.add(inst);
    });
  };
  buildInstancedGroup(cbdBuckets, cbdMats, castShadows);
  buildInstancedGroup(subBuckets, subMats, false);

  // 10. Roadside Cape Town Palm Trees
  const palmCoords: [number, number][] = [];
  X_ROADS.forEach((rx) => {
    for (let z = -505; z <= 515; z += 56) {
      if (!nearIntersection(rx, z) && !nearReservedZone(rx, z)) {
        palmCoords.push([rx - 12.6, z + 14]);
        palmCoords.push([rx + 12.6, z - 14]);
      }
    }
  });
  Z_ROADS.forEach((rz) => {
    for (let x = -530; x <= 530; x += 62) {
      if (!nearIntersection(x, rz) && !nearReservedZone(x, rz)) {
        palmCoords.push([x + 14, rz - 12.6]);
        palmCoords.push([x - 14, rz + 12.6]);
      }
    }
  });

  if (palmCoords.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 5.4, 8);
    trunkGeo.translate(0, 2.7, 0);
    const crownGeo = new THREE.ConeGeometry(2.1, 2.4, 7);
    crownGeo.translate(0, 5.8, 0);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCoords.length);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, palmCoords.length);
    const dummy = new THREE.Object3D();

    palmCoords.forEach(([px, pz], i) => {
      dummy.position.set(px, 0, pz);
      dummy.rotation.y = (i * 1.3) % (Math.PI * 2);
      dummy.scale.setScalar(0.9 + (i % 3) * 0.12);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      crownInst.setMatrixAt(i, dummy.matrix);
      colliders.push({ x: px, z: pz, halfW: 0.35, halfD: 0.35, kind: 'tree' });
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(trunkInst, crownInst);
  }

  // 11. Night Sky Starfield
  const starCount = quality.starCount;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * WORLD_HALF_SIZE * 4.5;
    starPos[i * 3 + 1] = 140 + Math.random() * 240;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * WORLD_HALF_SIZE * 4.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starField = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.4, transparent: true, opacity: 0 })
  );
  worldGroup.add(starField);

  return {
    trafficLightMeshes,
    rankBeaconRings,
    roadMat,
    oceanMat,
    oceanNormalTex,
    buildingEmissiveMats,
    colliders,
    parkedSpots,
    roadblockUnits,
    roadblockOfficers,
    starField,
    lampGlowMats,
    lampPools,
  };
}
