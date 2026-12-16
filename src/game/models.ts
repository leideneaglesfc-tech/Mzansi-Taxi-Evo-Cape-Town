import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { TaxiModelSpec, UpgradeState } from '../types/game';

export interface TaxiRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  hiaceBodyMesh: THREE.Mesh | null;
  slidingDoor: THREE.Mesh;
  steeringWheel: THREE.Group;
  speedNeedle: THREE.Mesh;
  rpmNeedle: THREE.Mesh;
  gearStick: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  headlights: THREE.Mesh[];
  brakeLights: THREE.Mesh[];
  soundSpeakerGlow: THREE.Mesh | null;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  driverGroup: THREE.Group;
}

export interface EmergencyRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  lightRed: THREE.Mesh;
  lightBlue: THREE.Mesh;
}

export interface PedestrianRig {
  group: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

let cachedContactTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactTex) return cachedContactTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactTex = tex;
  return tex;
}

function makeStripeTexture(mainColor: string, stripeColor: string, label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = mainColor;
  ctx.fillRect(0, 0, 512, 256);

  // Classic South African minibus cheatline stripe
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 142, 512, 26);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 168, 512, 6);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePoliceLiveryTexture(agency: 'SAPS' | 'Metro Police', modelLabel: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  if (agency === 'SAPS') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 125, 512, 34);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 114, 512, 11);
    ctx.fillRect(0, 159, 512, 10);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAPS POLICE', 256, 95);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 120, 512, 32);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 152, 512, 18);
    // Battenburg blocks
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#0284c7' : '#facc15';
      ctx.fillRect(i * 44, 174, 44, 16);
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CAPE TOWN METRO POLICE', 256, 94);
  }

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(modelLabel, 256, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDetailedTaxiWheel(
  radius = 0.38,
  width = 0.25,
  rimColor = 0xcbd5e1,
  side: -1 | 1 = 1
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SesfikileDetailedWheel';
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.08 });
  const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.78, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.24, metalness: 0.86 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.94 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.82 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.35 });

  // Outer tire barrel + chamfered shoulder rings
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const outerFace = side * (width * 0.5);
  const rimShoulder = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.68, 0.028, 8, 22),
    sidewallMat
  );
  rimShoulder.rotation.y = Math.PI / 2;
  rimShoulder.position.x = outerFace * 0.88;
  g.add(rimShoulder);

  // Tread blocks around tire circumference
  const treadGeo = new THREE.BoxGeometry(width * 0.92, 0.018, 0.065);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const tr = new THREE.Mesh(treadGeo, sidewallMat);
    tr.position.set(0, Math.cos(a) * radius, Math.sin(a) * radius);
    tr.rotation.x = a;
    g.add(tr);
  }

  // Alloy wheel barrel & deep lip
  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.63, radius * 0.63, width * 0.84, 20),
    rimMat
  );
  rimBarrel.rotation.z = Math.PI / 2;
  g.add(rimBarrel);

  // 6 sculpted alloy spokes on outer face
  const spokeGeo = new THREE.BoxGeometry(0.025, radius * 0.54, 0.045);
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.set(outerFace * 0.86, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
    spoke.rotation.x = a;
    g.add(spoke);
  }

  // Center hub cap & 6 chrome lug nuts
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.21, radius * 0.23, width * 0.98, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.78 })
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const lugGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.04, 6);
  for (let l = 0; l < 6; l++) {
    const a = (l / 6) * Math.PI * 2 + Math.PI / 6;
    const lug = new THREE.Mesh(lugGeo, chromeMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(outerFace * 0.95, Math.cos(a) * radius * 0.14, Math.sin(a) * radius * 0.14);
    g.add(lug);
  }

  // Ventilated inner brake rotor & caliper
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, 0.035, 18), rotorMat);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = -side * (width * 0.2);
  g.add(rotor);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.09), caliperMat);
  caliper.position.set(-side * (width * 0.22), radius * 0.28, -radius * 0.22);
  g.add(caliper);

  return g;
}

function makeWheel(radius = 0.38, width = 0.24, rimColor = 0xcbd5e1, side: -1 | 1 = 1): THREE.Group {
  return createDetailedTaxiWheel(radius, width, rimColor, side);
}

export function createTaxiSideMirrors(housingColor: string | number = 0x1e293b): THREE.Group {
  const pair = new THREE.Group();
  pair.name = 'SesfikileSideMirrors';
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.25 });
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: housingColor,
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.65,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.04,
    metalness: 0.96,
  });

  ([-1, 1] as const).forEach((side) => {
    const m = new THREE.Group();
    m.name = side === -1 ? 'LeftMirror' : 'RightMirror';
    m.position.set(side * 0.98, 1.44, 2.02);

    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.12), bracketMat);
    const armUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.03), bracketMat);
    armUpper.position.set(side * 0.09, 0.05, 0.02);
    const armLower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.03), bracketMat);
    armLower.position.set(side * 0.09, -0.05, 0.02);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.14), shellMat);
    housing.position.set(side * 0.19, 0.01, -0.01);
    housing.rotation.y = side * 0.18;
    housing.castShadow = true;

    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.185), glassMat);
    mirrorGlass.position.set(side * 0.19, 0.01, -0.082);
    mirrorGlass.rotation.y = Math.PI + side * 0.18;

    m.add(basePlate, armUpper, armLower, housing, mirrorGlass);
    pair.add(m);
  });

  return pair;
}

let cachedHiaceBodyGeo: THREE.BufferGeometry | null = null;
let hiaceLoadPromise: Promise<THREE.BufferGeometry | null> | null = null;

function buildNormalizedHiaceBodyGeometry(objGroup: THREE.Group): THREE.BufferGeometry | null {
  const posList: number[] = [];
  objGroup.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const posAttr = g.getAttribute('position');
    if (!posAttr) return;
    for (let i = 0; i < posAttr.count; i++) {
      posList.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    }
  });
  if (posList.length < 9) return null;

  // Separate connected components by quantized vertex position to strip static OBJ wheels (minY < 5)
  const triCount = Math.floor(posList.length / 9);
  const vertKeyToId = new Map<string, number>();
  const vertIds = new Int32Array(triCount * 3);
  const vertYs: number[] = [];

  for (let i = 0; i < triCount * 3; i++) {
    const vx = posList[i * 3];
    const vy = posList[i * 3 + 1];
    const vz = posList[i * 3 + 2];
    const key = `${Math.round(vx * 100)}_${Math.round(vy * 100)}_${Math.round(vz * 100)}`;
    let id = vertKeyToId.get(key);
    if (id === undefined) {
      id = vertYs.length;
      vertKeyToId.set(key, id);
      vertYs.push(vy);
    }
    vertIds[i] = id;
  }

  const parent = Int32Array.from({ length: vertYs.length }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  for (let t = 0; t < triCount; t++) {
    const a = vertIds[t * 3];
    const b = vertIds[t * 3 + 1];
    const c = vertIds[t * 3 + 2];
    union(a, b);
    union(a, c);
  }

  const compMinY = new Map<number, number>();
  for (let id = 0; id < vertYs.length; id++) {
    const r = find(id);
    const prev = compMinY.get(r);
    if (prev === undefined || vertYs[id] < prev) {
      compMinY.set(r, vertYs[id]);
    }
  }

  // Filter out the 12 static wheel components (minY < 5) and normalize to real-world Hiace scale (4.85m long)
  const cx = 4.8337095;
  const minY = -4.339558;
  const cz = 37.314194;
  const scale = 4.85 / 402.481354;

  const filteredPos: number[] = [];
  for (let t = 0; t < triCount; t++) {
    const r = find(vertIds[t * 3]);
    if ((compMinY.get(r) ?? 0) < 5) continue;
    for (let k = 0; k < 3; k++) {
      const idx = (t * 3 + k) * 3;
      filteredPos.push(
        (posList[idx] - cx) * scale,
        (posList[idx + 1] - minY) * scale,
        (posList[idx + 2] - cz) * scale
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(filteredPos, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function preloadHiaceObjModel(): Promise<THREE.BufferGeometry | null> {
  if (cachedHiaceBodyGeo) return Promise.resolve(cachedHiaceBodyGeo);
  if (hiaceLoadPromise) return hiaceLoadPromise;
  hiaceLoadPromise = new Promise((resolve) => {
    const loader = new OBJLoader();
    loader.load(
      '/models/Hiace.obj',
      (obj) => {
        cachedHiaceBodyGeo = buildNormalizedHiaceBodyGeometry(obj);
        resolve(cachedHiaceBodyGeo);
      },
      undefined,
      () => resolve(null)
    );
  });
  return hiaceLoadPromise;
}

export function makeHiaceLiveryMaterial(mainColorHex: string, stripeColorHex: string): THREE.MeshPhysicalMaterial {
  const mainCol = new THREE.Color(mainColorHex);
  const stripeCol = new THREE.Color(stripeColorHex);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBodyColor = { value: mainCol };
    shader.uniforms.uStripeColor = { value: stripeCol };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vHiacePos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vHiacePos = position;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBodyColor;
        uniform vec3 uStripeColor;
        varying vec3 vHiacePos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 paint = uBodyColor;
        float ax = abs(vHiacePos.x);
        float y = vHiacePos.y;
        float z = vHiacePos.z;

        // Lower sills & front/rear bumpers
        if (y < 0.42 || (z > 2.24 && y < 0.56) || (z < -2.26 && y < 0.58)) {
          paint = vec3(0.08, 0.10, 0.14);
        }
        // Classic SA Ses'fikile cheatline stripe along flanks
        if (y >= 0.78 && y <= 0.94 && z > -2.28 && z < 2.24) {
          paint = (y > 0.915 || y < 0.805) ? vec3(0.06, 0.08, 0.12) : uStripeColor;
        }
        // Tinted side cabin windows (leaving crisp pillars)
        bool sideWindow = ax > 0.62 && y > 1.08 && y < 1.68 && (
          (z > 0.55 && z < 1.65) ||
          (z > -0.78 && z < 0.32) ||
          (z > -2.06 && z < -1.02)
        );
        // Front windshield & rear tailgate window
        bool frontGlass = y > 1.14 && y < 1.72 && z > 1.58 && ax < 0.72;
        bool rearGlass = y > 1.16 && y < 1.68 && z < -2.14 && ax < 0.72;
        if (sideWindow || frontGlass || rearGlass) {
          paint = vec3(0.04, 0.07, 0.12);
        }
        // Sculpted side mirrors
        if (ax > 0.86 && y > 1.08 && y < 1.50 && z > 1.60 && z < 1.94) {
          paint = vec3(0.09, 0.11, 0.16);
        }
        // Chrome front grille
        if (z > 2.28 && ax < 0.46 && y > 0.66 && y < 0.94) {
          paint = vec3(0.76, 0.80, 0.86);
        }
        diffuseColor.rgb *= paint;`
      );
  };
  return mat;
}

export function createSesfikileTaxi(spec: TaxiModelSpec, upgrades: UpgradeState, driverLabel?: string): TaxiRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainColor = upgrades.customColor || spec.baseColor;
  const liveryTex = makeStripeTexture(mainColor, spec.stripeColor, driverLabel || "SES'FIKILE CAPE TOWN");

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.3,
    metalness: 0.22,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: mainColor, roughness: 0.35, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.6,
    transparent: true,
    opacity: 0.72,
  });

  const fallbackShell = new THREE.Group();
  bodyGroup.add(fallbackShell);

  // 1. Procedural fallback hull (hidden automatically once Hiace.obj geometry mounts)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.84, 4.76), bodyMat);
  lowerHull.position.set(0, 0.78, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  fallbackShell.add(lowerHull);

  // 2. Upper cabin roof & pillars
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 4.32), roofMat);
  roof.position.set(0, 2.02, -0.1);
  roof.castShadow = true;
  fallbackShell.add(roof);

  // Corner pillars
  const pillarGeo = new THREE.BoxGeometry(0.12, 0.82, 0.12);
  [
    [-0.86, 1.58, 1.98],
    [0.86, 1.58, 1.98],
    [-0.86, 1.58, -2.18],
    [0.86, 1.58, -2.18],
    [0.86, 1.58, 0.4],
    [0.86, 1.58, -0.9],
  ].forEach(([px, py, pz]) => {
    const p = new THREE.Mesh(pillarGeo, roofMat);
    p.position.set(px, py, pz);
    fallbackShell.add(p);
  });

  // 3. Glass greenhouse (windshield, rear, right windows, left rear window)
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.74), glassMat);
  windshield.position.set(0, 1.58, 2.26);
  windshield.rotation.x = -0.22;
  fallbackShell.add(windshield);

  // Windshield Wipers (pivoted at bottom of glass, visible inside cockpit & outside)
  const makeWiper = (px: number) => {
    const mount = new THREE.Group();
    mount.position.set(px, 1.18, 2.12);
    mount.rotation.x = -0.28;
    const pivot = new THREE.Group();
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.44, 0.015),
      trimMat
    );
    arm.position.set(0, 0.22, 0);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.42, 0.025),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 })
    );
    blade.position.set(0, 0.36, -0.01);
    pivot.add(arm, blade);
    pivot.rotation.z = 0.85; // parked position
    mount.add(pivot);
    bodyGroup.add(mount);
    return pivot;
  };
  const wiperLeft = makeWiper(-0.38);
  const wiperRight = makeWiper(0.3);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.68), glassMat);
  rearGlass.position.set(0, 1.58, -2.38);
  rearGlass.rotation.y = Math.PI;
  fallbackShell.add(rearGlass);

  const rightSideGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 0.68), glassMat);
  rightSideGlass.position.set(0.95, 1.58, -0.15);
  rightSideGlass.rotation.y = Math.PI / 2;
  fallbackShell.add(rightSideGlass);

  const leftBackGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.68), glassMat);
  leftBackGlass.position.set(-0.95, 1.58, -0.95);
  leftBackGlass.rotation.y = -Math.PI / 2;
  fallbackShell.add(leftBackGlass);

  // 4. Sliding Passenger Door (left side for SA RHD) & Detailed Side Mirrors
  const slidingDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.18, 1.25), bodyMat);
  slidingDoor.position.set(-0.82, 1.05, 0.62);
  slidingDoor.castShadow = true;
  bodyGroup.add(slidingDoor);

  const sideMirrors = createTaxiSideMirrors(mainColor);
  fallbackShell.add(sideMirrors);

  // 5. Front bumper, grille, headlights, brake lights
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.28, 0.22), trimMat);
  frontBumper.position.set(0, 0.45, 2.38);
  fallbackShell.add(frontBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 0.08), chromeMat);
  grille.position.set(0, 0.84, 2.39);
  fallbackShell.add(grille);

  const headlights: THREE.Mesh[] = [];
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });
  [-0.64, 0.64].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), hlMat.clone());
    hl.position.set(hx, 0.72, 2.32);
    bodyGroup.add(hl);
    headlights.push(hl);
  });

  const brakeLights: THREE.Mesh[] = [];
  const blMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  [-0.74, 0.74].forEach((bx) => {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.08), blMat.clone());
    bl.position.set(bx, 0.78, -2.35);
    bodyGroup.add(bl);
    brakeLights.push(bl);
  });

  // 6. Roof Signboard ("TAXI")
  const signBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.2, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.3 })
  );
  signBase.position.set(0, 2.13, 1.15);
  bodyGroup.add(signBase);

  // Mount real 3D Hiace.obj body shell (synchronously if cached, otherwise right when preload finishes)
  let hiaceBodyMesh: THREE.Mesh | null = null;
  const hiaceMat = makeHiaceLiveryMaterial(mainColor, spec.stripeColor);
  const attachHiaceBody = (geo: THREE.BufferGeometry) => {
    const mesh = new THREE.Mesh(geo, hiaceMat);
    mesh.name = 'HiaceObjBody';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    fallbackShell.visible = false;
    bodyGroup.add(mesh);
    hiaceBodyMesh = mesh;
  };
  if (cachedHiaceBodyGeo) {
    attachHiaceBody(cachedHiaceBodyGeo);
  } else {
    void preloadHiaceObjModel().then((geo) => {
      if (geo) attachHiaceBody(geo);
    });
  }

  // Optional upgrades & variant hardware
  if (spec.hasBullbar) {
    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.34, 0.12), chromeMat);
    bullbar.position.set(0, 0.64, 2.52);
    bodyGroup.add(bullbar);
  }
  if (spec.hasRoofRack) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 2.7), trimMat);
    rack.position.set(0, 2.15, -0.5);
    bodyGroup.add(rack);
  }
  if (spec.hasBodyKit) {
    const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 4.4), trimMat);
    skirtL.position.set(-0.98, 0.34, 0);
    const skirtR = skirtL.clone();
    skirtR.position.x = 0.98;
    bodyGroup.add(skirtL, skirtR);
  }
  if (spec.hasLightbar) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.1, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 })
    );
    bar.position.set(0, 2.14, 1.75);
    bodyGroup.add(bar);
  }

  let soundSpeakerGlow: THREE.Mesh | null = null;
  if (upgrades.soundLevel > 1) {
    soundSpeakerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.36, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35 * upgrades.soundLevel,
      })
    );
    soundSpeakerGlow.position.set(0, 0.95, -1.95);
    bodyGroup.add(soundSpeakerGlow);
  }

  // 7. Interior Cockpit (RHD: driver on right x = +0.46)
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 0.38, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 })
  );
  dash.position.set(0, 1.04, 1.88);
  bodyGroup.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.46, 1.18, 1.58);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.025, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 })
  );
  const wheelSpoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.035, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
  );
  steeringWheel.add(wheelRim, wheelSpoke);
  bodyGroup.add(steeringWheel);

  // Dashboard gauges (visible in Cockpit Camera)
  const gaugeBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x020617, emissive: 0x0f172a, roughness: 0.4 })
  );
  gaugeBacking.position.set(0.46, 1.21, 1.72);
  bodyGroup.add(gaugeBacking);

  const speedNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
  );
  speedNeedle.position.set(0.54, 1.21, 1.69);
  bodyGroup.add(speedNeedle);

  const rpmNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  rpmNeedle.position.set(0.38, 1.21, 1.69);
  bodyGroup.add(rpmNeedle);

  // Gear Stick
  const gearStick = new THREE.Group();
  gearStick.position.set(0.14, 0.86, 1.62);
  const stickRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8),
    chromeMat
  );
  stickRod.position.y = 0.14;
  const stickKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
  );
  stickKnob.position.y = 0.28;
  gearStick.add(stickRod, stickKnob);
  bodyGroup.add(gearStick);

  // Driver Silhouette in RHD seat (visible through windshield, hidden in cockpit cam)
  const driverGroup = new THREE.Group();
  const driverShirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.42, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  driverShirt.position.set(0.46, 1.32, 1.12);
  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.75 })
  );
  driverHead.position.set(0.46, 1.66, 1.12);
  const driverCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.125, 0.06, 10),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
  );
  driverCap.position.set(0.46, 1.75, 1.12);
  driverGroup.add(driverShirt, driverHead, driverCap);
  bodyGroup.add(driverGroup);

  // 8. 4 Detailed Wheels aligned to Hiace.obj wheel wells (Front wheels inside steering pivots)
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const rimCol = upgrades.brakesLevel > 1 ? 0xf59e0b : 0xcbd5e1;

  const wheelCoords: [number, number, number, boolean][] = [
    [-0.78, 0.34, 1.34, true],
    [0.78, 0.34, 1.34, true],
    [-0.78, 0.34, -1.43, false],
    [0.78, 0.34, -1.43, false],
  ];

  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const side: -1 | 1 = wx < 0 ? -1 : 1;
    const w = makeWheel(0.34, 0.22, rimCol, side);
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      pivot.add(w);
      root.add(pivot);
      frontWheelPivots.push(pivot);
      wheels.push(w);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
      wheels.push(w);
    }
  });

  // Contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.4),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  return {
    group: root,
    bodyGroup,
    get hiaceBodyMesh() {
      return hiaceBodyMesh;
    },
    slidingDoor,
    steeringWheel,
    speedNeedle,
    rpmNeedle,
    gearStick,
    wheels,
    frontWheelPivots,
    headlights,
    brakeLights,
    soundSpeakerGlow,
    wiperLeft,
    wiperRight,
    driverGroup,
  };
}

export function createPoliceVehicle(
  agency: 'SAPS' | 'Metro Police',
  chassis: 'ford-ranger' | 'toyota-hilux' | 'suzuki-double-cab'
): EmergencyRig {
  const g = new THREE.Group();
  const label =
    chassis === 'ford-ranger'
      ? 'FORD RANGER 4x4'
      : chassis === 'toyota-hilux'
        ? 'TOYOTA HILUX GD-6'
        : 'SUZUKI DOUBLE CAB';
  const tex = makePoliceLiveryTexture(agency, label);
  const bodyMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.32, metalness: 0.2, clearcoat: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.65 });

  // Lower body / pickup frame
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.72, 4.95), bodyMat);
  base.position.set(0, 0.74, 0);
  base.castShadow = true;
  g.add(base);

  // Double-cab greenhouse
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.68, 2.2), bodyMat);
  cab.position.set(0, 1.42, 0.35);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.56), glassMat);
  windshield.position.set(0, 1.42, 1.46);
  windshield.rotation.x = -0.3;
  g.add(windshield);

  // Rollbar & Bullbar
  const rollbar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.55, 0.14), darkMat);
  rollbar.position.set(0, 1.38, -0.9);
  g.add(rollbar);

  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 0.14), darkMat);
  bullbar.position.set(0, 0.72, 2.52);
  g.add(bullbar);

  // Flashing Lightbar
  const lightRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.14, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 })
  );
  lightRed.position.set(-0.36, 1.84, 0.4);
  const lightBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.14, 0.22),
    new THREE.MeshStandardMaterial({
      color: agency === 'SAPS' ? 0x3b82f6 : 0xf59e0b,
      emissive: agency === 'SAPS' ? 0x3b82f6 : 0xf59e0b,
      emissiveIntensity: 1.5,
    })
  );
  lightBlue.position.set(0.36, 1.84, 0.4);
  g.add(lightRed, lightBlue);

  const wheels: THREE.Group[] = [];
  [
    [-0.9, 0.4, 1.55],
    [0.9, 0.4, 1.55],
    [-0.9, 0.4, -1.5],
    [0.9, 0.4, -1.5],
  ].forEach(([wx, wy, wz]) => {
    const w = makeWheel(0.4, 0.26, 0x94a3b8);
    w.position.set(wx, wy, wz);
    g.add(w);
    wheels.push(w);
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.4),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.6 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  return { group: g, wheels, lightRed, lightBlue };
}

export function createMetroAmbulance(): EmergencyRig {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 128, 512, 34);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('METRO EMS AMBULANCE', 256, 90);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const boxMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.3, clearcoat: 0.6 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  const patientBox = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.75, 3.45), boxMat);
  patientBox.position.set(0, 1.3, -0.75);
  patientBox.castShadow = true;
  g.add(patientBox);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.25, 1.45), cabMat);
  cab.position.set(0, 1.05, 1.65);
  cab.castShadow = true;
  g.add(cab);

  const lightRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.16, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.7 })
  );
  lightRed.position.set(-0.42, 2.24, 0.75);
  const lightBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.16, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.5 })
  );
  lightBlue.position.set(0.42, 2.24, 0.75);
  g.add(lightRed, lightBlue);

  const wheels: THREE.Group[] = [];
  [
    [-0.96, 0.4, 1.6],
    [0.96, 0.4, 1.6],
    [-0.96, 0.4, -1.5],
    [0.96, 0.4, -1.5],
  ].forEach(([wx, wy, wz]) => {
    const w = makeWheel(0.4, 0.26, 0xe2e8f0);
    w.position.set(wx, wy, wz);
    g.add(w);
    wheels.push(w);
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 5.6),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.6 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  return { group: g, wheels, lightRed, lightBlue };
}

export function createCivilianVehicle(style: 'sedan' | 'bakkie' | 'rival-taxi', colorHex: string): {
  group: THREE.Group;
  wheels: THREE.Group[];
} {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.35, metalness: 0.25, clearcoat: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.6 });

  if (style === 'rival-taxi') {
    const fallbackGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.55, 4.65), bodyMat);
    body.position.set(0, 1.15, 0);
    body.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.93, 0.18, 4.66),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    stripe.position.set(0, 0.92, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 3.6), glassMat);
    glass.position.set(0, 1.54, -0.05);
    fallbackGroup.add(body, stripe, glass);
    g.add(fallbackGroup);

    const mountRivalHiace = (geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, makeHiaceLiveryMaterial(colorHex, '#f59e0b'));
      m.castShadow = true;
      m.receiveShadow = true;
      fallbackGroup.visible = false;
      g.add(m);
    };
    if (cachedHiaceBodyGeo) {
      mountRivalHiace(cachedHiaceBodyGeo);
    } else {
      void preloadHiaceObjModel().then((geo) => {
        if (geo) mountRivalHiace(geo);
      });
    }
  } else if (style === 'bakkie') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 4.75), bodyMat);
    base.position.set(0, 0.74, 0);
    base.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.66, 2.0), bodyMat);
    cab.position.set(0, 1.4, 0.35);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 1.4), glassMat);
    glass.position.set(0, 1.44, 0.4);
    g.add(base, cab, glass);
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.62, 4.35), bodyMat);
    hull.position.set(0, 0.64, 0);
    hull.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.15), bodyMat);
    cabin.position.set(0, 1.2, -0.15);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 1.75), glassMat);
    glass.position.set(0, 1.22, -0.15);
    g.add(hull, cabin, glass);
  }

  const wheels: THREE.Group[] = [];
  const wheelSpec = style === 'rival-taxi' ? { r: 0.34, w: 0.22, x: 0.78, zF: 1.34, zR: -1.43 } : { r: 0.36, w: 0.22, x: 0.84, zF: 1.38, zR: -1.38 };
  [
    [-wheelSpec.x, wheelSpec.r, wheelSpec.zF],
    [wheelSpec.x, wheelSpec.r, wheelSpec.zF],
    [-wheelSpec.x, wheelSpec.r, wheelSpec.zR],
    [wheelSpec.x, wheelSpec.r, wheelSpec.zR],
  ].forEach(([wx, wy, wz]) => {
    const w = makeWheel(wheelSpec.r, wheelSpec.w, 0x94a3b8, wx < 0 ? -1 : 1);
    w.position.set(wx, wy, wz);
    g.add(w);
    wheels.push(w);
  });

  return { group: g, wheels };
}

export function createPedestrian(shirtHex: number, pantsHex: number): PedestrianRig {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), skinMat);
  head.position.y = 1.58;
  head.castShadow = true;
  group.add(head);

  const makeArm = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.36, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), shirtMat);
    limb.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), skinMat);
    hand.position.y = -0.48;
    pivot.add(limb, hand);
    group.add(pivot);
    return pivot;
  };

  const makeLeg = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.82, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.76, 0.16), pantsMat);
    leg.position.y = -0.38;
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
    );
    shoe.position.set(0, -0.77, 0.04);
    pivot.add(leg, shoe);
    group.add(pivot);
    return pivot;
  };

  const leftArm = makeArm(-0.29);
  const rightArm = makeArm(0.29);
  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);

  return { group, rightArm, leftArm, leftLeg, rightLeg };
}

export function createPalmTreeModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CapePalmTree';
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2d7a47, roughness: 0.72, side: THREE.DoubleSide });

  // Slightly curved segmented palm trunk
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21 - i * 0.015, 0.25 - i * 0.015, 1.05, 8),
      trunkMat
    );
    seg.position.set(i * 0.06, 0.5 + i * 0.95, 0);
    seg.rotation.z = -0.04 * i;
    seg.castShadow = true;
    g.add(seg);
  }

  // 8 arching tropical palm fronds
  const crownCenter = new THREE.Group();
  crownCenter.position.set(0.3, 5.7, 0);
  for (let f = 0; f < 8; f++) {
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = (f / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.7, 5), frondMat);
    leaf.rotation.z = -Math.PI / 2.5;
    leaf.scale.set(0.22, 1, 1);
    leaf.position.set(1.25, -0.25, 0);
    leaf.castShadow = true;
    frondPivot.add(leaf);
    crownCenter.add(frondPivot);
  }
  g.add(crownCenter);
  return g;
}

export function createBoulevardStreetlightModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CapeTownStreetlight';
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.32 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde047,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.45, 10), poleMat);
  base.position.y = 0.225;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 6.2, 10), poleMat);
  pole.position.y = 3.1;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.1), poleMat);
  arm.position.set(0.75, 6.1, 0);
  arm.rotation.z = 0.12;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.3), poleMat);
  head.position.set(1.45, 6.18, 0);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.24), lampMat);
  bulb.position.set(1.45, 6.1, 0);

  g.add(base, pole, arm, head, bulb);
  return g;
}

export function createTrafficLightModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CapeTownTrafficLight';
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 5.1, 10), poleMat);
  pole.position.y = 2.55;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), poleMat);
  arm.position.set(0.65, 4.95, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.5, 0.46), poleMat);
  head.position.set(1.2, 4.55, 0);

  const red = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 })
  );
  red.position.set(1.2, 5.0, 0.22);
  const amber = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.2 })
  );
  amber.position.set(1.2, 4.55, 0.22);
  const green = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.2 })
  );
  green.position.set(1.2, 4.1, 0.22);

  g.add(pole, arm, head, red, amber, green);
  return g;
}

export function createTaxiRankShelterProp(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'TaxiRankRoofShelter';
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.05 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.68 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 1.3,
  });

  // Raised passenger platform + yellow safety edge
  const platform = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 2.2), concreteMat);
  platform.position.set(0, 0.09, -2.8);
  platform.receiveShadow = true;
  g.add(platform);

  const curb = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.19, 0.22), accentMat);
  curb.position.set(0, 0.095, -1.78);
  g.add(curb);

  // 3 steel columns + concrete plinths + cantilevered trusses
  [-4.4, 0, 4.4].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.35, 0.48), concreteMat);
    plinth.position.set(px, 0.25, -2.9);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.1, 0.24), steelMat);
    post.position.set(px, 2.2, -2.9);
    post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 6.2), steelMat);
    arm.position.set(px, 4.18, -0.35);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.4), steelMat);
    brace.position.set(px, 3.45, -1.9);
    brace.rotation.x = 0.58;
    g.add(plinth, post, arm, brace);
  });

  // Sloped corrugated canopy roof + accent fascia + under-roof lights
  const roof = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 6.6), roofMat);
  roof.position.set(0, 4.35, -0.35);
  roof.rotation.x = -0.05;
  roof.castShadow = true;
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(11.46, 0.28, 0.16), accentMat);
  fascia.position.set(0, 4.45, 2.9);
  g.add(roof, fascia);

  for (let rx = -5.2; rx <= 5.2; rx += 0.8) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 6.62), steelMat);
    rib.position.set(rx, 4.45, -0.35);
    rib.rotation.x = -0.05;
    g.add(rib);
  }

  [-2.8, 2.8].forEach((lx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.18), glowMat);
    strip.position.set(lx, 4.08, 0.6);
    g.add(strip);
  });

  return g;
}

export function createCapeTownProp(
  kind: 'braai' | 'spaza' | 'tree' | 'palm' | 'barrier' | 'ramp' | 'streetlight' | 'rank_shelter'
): THREE.Group {
  if (kind === 'palm') return createPalmTreeModel();
  if (kind === 'streetlight') return createBoulevardStreetlightModel();
  if (kind === 'rank_shelter') return createTaxiRankShelterProp();

  const g = new THREE.Group();

  if (kind === 'braai') {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.95, 14),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.45 })
    );
    drum.position.y = 0.55;
    drum.castShadow = true;
    const coals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.4 })
    );
    coals.position.y = 1.03;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 })
    );
    pole.position.set(-0.9, 1.25, 0);
    const umbrella = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 })
    );
    umbrella.position.set(-0.9, 2.55, 0);
    umbrella.castShadow = true;
    g.add(drum, coals, pole, umbrella);
  } else if (kind === 'spaza') {
    const container = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.6, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.35 })
    );
    container.position.y = 1.3;
    container.castShadow = true;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.12, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
    );
    awning.position.set(0, 2.25, 1.55);
    awning.rotation.x = 0.22;
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.9, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 })
    );
    counter.position.set(0, 0.45, 1.3);
    g.add(container, awning, counter);
  } else if (kind === 'tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.38, 3.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 })
    );
    trunk.position.y = 1.8;
    trunk.castShadow = true;
    const canopy1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.9, 1),
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.82 })
    );
    canopy1.position.y = 4.1;
    canopy1.castShadow = true;
    const canopy2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.3, 1),
      new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.82 })
    );
    canopy2.position.set(0.9, 3.5, 0.4);
    g.add(trunk, canopy1, canopy2);
  } else if (kind === 'barrier') {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.95, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    );
    bar.position.y = 0.48;
    bar.castShadow = true;
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.3 });
    [-2.0, 2.0].forEach((cx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 10), coneMat);
      cone.position.set(cx, 0.36, 0);
      g.add(cone);
    });
    g.add(bar);
  } else {
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.36, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 })
    );
    ramp.position.y = 0.18;
    ramp.rotation.x = 0.14;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(4.22, 0.38, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
    );
    stripe.position.y = 0.18;
    stripe.rotation.x = 0.14;
    g.add(ramp, stripe);
  }

  return g;
}

