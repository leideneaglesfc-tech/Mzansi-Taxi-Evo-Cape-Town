import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { CustomPropKind, DrivableVehicleKind, TaxiModelSpec, UpgradeState } from '../types/game';

export interface TaxiRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  hiaceBodyMesh: THREE.Object3D | null;
  slidingDoor: THREE.Object3D;
  doorwayStepwell?: THREE.Mesh;
  doorTargetLocal: THREE.Vector3;
  gaardjieGroup?: THREE.Group;
  gaardjieArm?: THREE.Group;
  gaardjieElbow?: THREE.Group;
  steeringWheel: THREE.Group;
  speedNeedle: THREE.Mesh;
  rpmNeedle: THREE.Mesh;
  gearStick: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  headlights: THREE.Mesh[];
  headlightSpot: THREE.SpotLight;
  headlightBeams: THREE.Mesh[];
  brakeLights: THREE.Mesh[];
  soundSpeakerGlow: THREE.Mesh | null;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  driverGroup: THREE.Group;
  lightRed?: THREE.Mesh;
  lightBlue?: THREE.Mesh;
  redLights?: THREE.Mesh[];
  blueLights?: THREE.Mesh[];
}

export interface EmergencyRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  lightRed: THREE.Mesh;
  lightBlue: THREE.Mesh;
  redLights?: THREE.Mesh[];
  blueLights?: THREE.Mesh[];
}

export interface PedestrianRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  // Legacy limb aliases for smooth compatibility
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

// --- GLB Model Cache & Auto-Scaler (with Draco Support) ---
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
gltfLoader.setDRACOLoader(dracoLoader);

const glbCache = new Map<string, THREE.Group>();
const glbPromises = new Map<string, Promise<THREE.Group | null>>();

function normalizeGlbScene(raw: THREE.Group, targetLength: number): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = raw.clone(true);

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (size.x > size.z * 1.15) {
    clone.rotation.y = Math.PI / 2;
    box.setFromObject(clone);
    box.getSize(size);
  }

  const maxHoriz = Math.max(size.z, size.x, 0.001);
  const scale = targetLength / maxHoriz;
  clone.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  clone.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  wrapper.add(clone);
  return wrapper;
}

function loadGlbNormalized(path: string, targetLength: number): Promise<THREE.Group | null> {
  const key = `${path}_${targetLength}`;
  if (glbCache.has(key)) {
    return Promise.resolve(glbCache.get(key)!.clone(true));
  }
  if (glbPromises.has(key)) {
    return glbPromises.get(key)!.then((g) => (g ? g.clone(true) : null));
  }

  const p = new Promise<THREE.Group | null>((resolve) => {
    gltfLoader.load(
      path,
      (gltf) => {
        const normalized = normalizeGlbScene(gltf.scene, targetLength);
        glbCache.set(key, normalized);
        resolve(normalized.clone(true));
      },
      undefined,
      (err) => {
        console.warn(`Failed to load GLB ${path}:`, err);
        resolve(null);
      }
    );
  });

  glbPromises.set(key, p);
  return p;
}

const EVEREST_GLB_PATH = '/SRG_security_Everest_2023.glb';
const AMBULANCE_GLB_PATH = '/ambulance_with_interior.glb';
const QUANTUM_GLX_2020_GLB_PATH = '/toyota_hiace_passenger_van_l2h3_glx_2020.glb';
const QUANTUM_GLX_2020_TARGET_LENGTH = 5.38;
const SAPS_HILUX_GLB_PATH = '/Saps_Hilux-Update3.glb';
const SAPS_HILUX_TARGET_LENGTH = 5.33;

void loadGlbNormalized(EVEREST_GLB_PATH, 4.92);
void loadGlbNormalized(AMBULANCE_GLB_PATH, 5.4);

const rawGlbCache = new Map<string, THREE.Group>();
const rawGlbPromises = new Map<string, Promise<THREE.Group | null>>();

function loadRawGlbOnce(path: string): Promise<THREE.Group | null> {
  if (rawGlbCache.has(path)) {
    return Promise.resolve(rawGlbCache.get(path)!);
  }
  if (rawGlbPromises.has(path)) {
    return rawGlbPromises.get(path)!;
  }
  const p = new Promise<THREE.Group | null>((resolve) => {
    gltfLoader.load(
      path,
      (gltf) => {
        rawGlbCache.set(path, gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        console.warn(`Optional GLB ${path} not loaded:`, err);
        resolve(null);
      }
    );
  });
  rawGlbPromises.set(path, p);
  return p;
}

function orientVanForwardPlusZ(obj: THREE.Object3D) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.x > size.z * 1.15) {
    obj.rotation.y += Math.PI / 2;
    obj.updateMatrixWorld(true);
    box.setFromObject(obj);
    box.getSize(size);
  }
  // Check top-half nose slope vs flat vertical rear tailgate to ensure front faces +Z
  const roofCutY = box.min.y + size.y * 0.68;
  let upperMinZ = Infinity;
  let upperMaxZ = -Infinity;
  const v = new THREE.Vector3();
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 4) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y >= roofCutY) {
        if (v.z < upperMinZ) upperMinZ = v.z;
        if (v.z > upperMaxZ) upperMaxZ = v.z;
      }
    }
  });
  if (Number.isFinite(upperMaxZ) && Number.isFinite(upperMinZ)) {
    const frontRecess = box.max.z - upperMaxZ;
    const rearRecess = upperMinZ - box.min.z;
    // Van front windshield leans back noticeably more than the flat rear tailgate
    if (rearRecess > frontRecess + size.z * 0.05) {
      obj.rotation.y += Math.PI;
      obj.updateMatrixWorld(true);
    }
  }
}

function isGlxPaintMaterial(meshName: string, mat: THREE.Material): boolean {
  const matName = (mat.name || '').toLowerCase();
  const mName = (meshName || '').toLowerCase();
  const combined = `${mName} ${matName}`;

  if (
    /glass|window|windshield|windscreen|glaze|tint|mirror_glass|headlight|taillight|light|lamp|signal|indicator|fog|reflector|lens|tire|tyre|rubber|wheel|rim|hub|disc|brake|caliper|chrome|trim|plastic|grille|grill|bumper_black|wiper|dash|interior|seat|cabin|steering|carpet|floor|chassis|underbody|exhaust|mudflap|license|plate|badge|emblem|logo/.test(
      combined
    )
  ) {
    return false;
  }

  const stdMat = mat as THREE.MeshStandardMaterial & { transmission?: number };
  if (mat.transparent || mat.opacity < 0.96 || (stdMat.transmission && stdMat.transmission > 0.1)) {
    return false;
  }
  if (stdMat.emissiveIntensity && stdMat.emissiveIntensity > 0.08 && stdMat.emissive?.getHex() !== 0) {
    return false;
  }
  if (stdMat.metalness !== undefined && stdMat.metalness > 0.65) {
    return false;
  }
  if (stdMat.color) {
    const luma = stdMat.color.r * 0.299 + stdMat.color.g * 0.587 + stdMat.color.b * 0.114;
    if (luma < 0.14) return false;
  }
  return true;
}

const glxPaintMatCache = new Map<string, THREE.Material>();

function buildNormalizedQuantumGlx2020(raw: THREE.Group, customColorHex: string): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = raw.clone(true);

  orientVanForwardPlusZ(clone);

  // Measure full bounding box first (including GLB wheels) to ground wheels cleanly at y = 0 & scale to 5.38m
  const fullBox = new THREE.Box3().setFromObject(clone);
  const fullSize = new THREE.Vector3();
  fullBox.getSize(fullSize);

  const lengthAxis = Math.max(fullSize.z, fullSize.x, 0.001);
  const uniformScale = QUANTUM_GLX_2020_TARGET_LENGTH / lengthAxis;
  clone.scale.setScalar(uniformScale);
  clone.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  clone.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  clone.updateMatrixWorld(true);

  // Hide baked separate wheel meshes if present, and cache painted material clones per color for fast mobile traffic reuse
  const meshBox = new THREE.Box3();
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const lowerName = (mesh.name || '').toLowerCase();
    meshBox.setFromObject(mesh);
    if (/wheel|tire|tyre|rim|hub|caliper|disc|brake/.test(lowerName) && meshBox.max.y < 0.85) {
      mesh.visible = false;
      return;
    }

    const applyTint = (origMat: THREE.Material) => {
      if (!isGlxPaintMaterial(mesh.name, origMat)) return origMat;
      const cacheKey = `${origMat.uuid}_${customColorHex}`;
      const existing = glxPaintMatCache.get(cacheKey);
      if (existing) return existing;

      const clonedMat = origMat.clone() as THREE.MeshPhysicalMaterial;
      clonedMat.color = new THREE.Color(customColorHex);
      if (clonedMat.roughness !== undefined) {
        clonedMat.roughness = Math.min(clonedMat.roughness, 0.28);
      }
      if (clonedMat.metalness !== undefined) {
        clonedMat.metalness = Math.min(clonedMat.metalness, 0.22);
      }
      clonedMat.userData = { ...(clonedMat.userData || {}), isGlxPaint: true, sharedPool: true };
      glxPaintMatCache.set(cacheKey, clonedMat);
      return clonedMat;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(applyTint);
    } else if (mesh.material) {
      mesh.material = applyTint(mesh.material);
    }
  });

  wrapper.add(clone);

  // Mount procedural South African flag ribbon stripes cleanly along both left (-X) and right (+X) side doors
  addSAFlagRibbonsToFlanks(wrapper, 0.946, 0.86, -0.05, 3.4, 0.62, false);

  return wrapper;
}

function buildNormalizedSapsHilux(raw: THREE.Group): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = raw.clone(true);

  orientVanForwardPlusZ(clone);

  const fullBox = new THREE.Box3().setFromObject(clone);
  const fullSize = new THREE.Vector3();
  fullBox.getSize(fullSize);

  const lengthAxis = Math.max(fullSize.z, fullSize.x, 0.001);
  const uniformScale = SAPS_HILUX_TARGET_LENGTH / lengthAxis;
  clone.scale.setScalar(uniformScale);
  clone.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  clone.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  clone.updateMatrixWorld(true);

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  wrapper.add(clone);
  return wrapper;
}

void loadRawGlbOnce(QUANTUM_GLX_2020_GLB_PATH);
void loadRawGlbOnce(SAPS_HILUX_GLB_PATH);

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

let cachedBeamTex: THREE.CanvasTexture | null = null;
function getHeadlightBeamTexture(): THREE.CanvasTexture {
  if (cachedBeamTex) return cachedBeamTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255, 248, 214, 0.9)');
  grad.addColorStop(0.35, 'rgba(255, 244, 194, 0.42)');
  grad.addColorStop(0.75, 'rgba(254, 240, 168, 0.12)');
  grad.addColorStop(1.0, 'rgba(254, 240, 168, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBeamTex = tex;
  return tex;
}

let cachedTireBumpTex: THREE.CanvasTexture | null = null;
function getTireBumpTexture(): THREE.CanvasTexture {
  if (cachedTireBumpTex) return cachedTireBumpTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(10, y + 2, 42, 10);
    ctx.fillRect(76, y + 6, 42, 10);
    ctx.fillStyle = '#222222';
    ctx.fillRect(54, y, 20, 16);
    ctx.fillStyle = '#ffffff';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  cachedTireBumpTex = tex;
  return tex;
}

function addContactShadow(parent: THREE.Group, width = 2.5, length = 5.2) {
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  parent.add(shadowPlane);
}

function makeStripeTexture(mainColor: string, stripeColor: string, label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = mainColor;
  ctx.fillRect(0, 0, 512, 256);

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

// Crisp Transparent South African Flag Ribbon Decal Texture for Ses'fikile Left & Right Flanks
let cachedSARibbonTex: THREE.CanvasTexture | null = null;
function getSARibbonDecalTexture(): THREE.CanvasTexture {
  if (cachedSARibbonTex) return cachedSARibbonTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  // Flowing South African Flag Ribbon sweeping smoothly from nose toward rear C-pillar
  const waveY = (x: number, offset: number) => {
    const t = x / 512;
    return 78 - Math.pow(t, 1.35) * 34 + Math.sin(t * Math.PI * 2.1) * 7 + offset;
  };

  const drawRibbonBand = (yTopOff: number, yBotOff: number, color: string) => {
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const y = waveY(x, yTopOff);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = 512; x >= 0; x -= 8) {
      ctx.lineTo(x, waveY(x, yBotOff));
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  // Red upper band, white borders, blue lower band
  drawRibbonBand(-22, -6, '#e03c31');
  drawRibbonBand(-6, 8, '#ffffff');
  drawRibbonBand(8, 24, '#001489');

  // Sweeping Green Y-ribbon down the center
  drawRibbonBand(-5, 7, '#007749');

  // Classic SA Y-fork at the front left end of the ribbon
  ctx.beginPath();
  ctx.moveTo(0, waveY(0, -24));
  ctx.lineTo(132, waveY(132, -5));
  ctx.lineTo(132, waveY(132, 7));
  ctx.lineTo(0, waveY(0, 26));
  ctx.closePath();
  ctx.fillStyle = '#007749';
  ctx.fill();

  // Gold chevron & Black hoist triangle at front tip
  ctx.beginPath();
  ctx.moveTo(0, waveY(0, -17));
  ctx.lineTo(96, waveY(96, 1));
  ctx.lineTo(0, waveY(0, 19));
  ctx.closePath();
  ctx.fillStyle = '#ffb81c';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, waveY(0, -11));
  ctx.lineTo(66, waveY(66, 1));
  ctx.lineTo(0, waveY(0, 13));
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSARibbonTex = tex;
  return tex;
}

// Sculpted Curved Toyota Hiace Ses'fikile Body Profile Geometry (cached)
let cachedCurvedSesfikileGeo: THREE.BufferGeometry | null = null;
function getCurvedSesfikileBodyGeometry(): THREE.BufferGeometry {
  if (cachedCurvedSesfikileGeo) return cachedCurvedSesfikileGeo;

  const shape = new THREE.Shape();
  // Profile in (Z, Y) meters: Rear (-2.42) to Front Nose (+2.54), Ground sill (0.38) to Roof (2.08)
  shape.moveTo(-2.40, 0.38);
  shape.lineTo(-2.44, 0.44);
  shape.quadraticCurveTo(-2.46, 1.18, -2.35, 1.94);
  shape.quadraticCurveTo(-2.26, 2.08, -2.02, 2.09);
  shape.bezierCurveTo(-0.7, 2.13, 0.75, 2.12, 1.56, 2.05);
  shape.quadraticCurveTo(1.80, 2.02, 1.92, 1.84);
  // Slanted panoramic windshield contour
  shape.lineTo(2.26, 1.24);
  // Curved Ses'fikile semi-bonnet nose & rounded bumper
  shape.quadraticCurveTo(2.42, 1.12, 2.52, 0.94);
  shape.quadraticCurveTo(2.58, 0.62, 2.46, 0.38);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 5,
    curveSegments: 20,
  });

  // Center width on Z before rotating so +Z is forward & X is width (-0.88..+0.88)
  geo.translate(0, 0, -0.88);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();

  // Normalize UVs smoothly to (Z -> u, Y -> v)
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const y = pos.getY(i);
      uv.setXY(i, (z + 2.52) / 5.12, (y - 0.34) / 1.82);
    }
    uv.needsUpdate = true;
  }

  cachedCurvedSesfikileGeo = geo;
  return geo;
}

function makeSignTexture(bg: string, fg: string, lines: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(lines[0] || '', 128, 54);
  if (lines[1]) {
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(lines[1], 128, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDetailedTaxiWheel(
  radius = 0.34,
  width = 0.22,
  rimColor = 0xcbd5e1,
  side: -1 | 1 = 1,
  rimStyle: 'alloy' | 'steelie' = 'alloy',
  detail: 'hero' | 'lod' = 'hero'
): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    bumpMap: detail === 'hero' ? getTireBumpTexture() : null,
    bumpScale: 0.025,
    roughness: 0.86,
    metalness: 0.08,
  });
  const isBrightChrome =
    rimStyle === 'alloy' && (rimColor === 0xcbd5e1 || rimColor === 0xe2e8f0 || rimColor === 0xf8fafc);

  if (detail === 'lod') {
    // Low-draw-call wheel (3 meshes instead of 35) for AI traffic and parked vehicles
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    g.add(tire);

    const rimLodMat = new THREE.MeshStandardMaterial({
      color: isBrightChrome ? 0xf8fafc : rimColor,
      roughness: isBrightChrome ? 0.14 : 0.35,
      metalness: isBrightChrome ? 0.92 : 0.72,
    });
    const rimBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width * 1.02, 14),
      rimLodMat
    );
    rimBarrel.rotation.z = Math.PI / 2;
    g.add(rimBarrel);

    const outerFace = side * (width * 0.49);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.075, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: isBrightChrome ? 0xe2e8f0 : 0x0f172a, roughness: 0.25, metalness: 0.85 })
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = outerFace;
    g.add(hub);
    return g;
  }

  const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.82, metalness: 0.05 });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: isBrightChrome ? 0xf8fafc : rimColor,
    roughness: isBrightChrome ? 0.07 : rimStyle === 'steelie' ? 0.32 : 0.24,
    metalness: isBrightChrome ? 0.96 : rimStyle === 'steelie' ? 0.72 : 0.86,
    clearcoat: isBrightChrome ? 1.0 : 0.35,
    clearcoatRoughness: 0.05,
    envMapIntensity: isBrightChrome ? 1.65 : 1.0,
  });
  const hubMat = new THREE.MeshPhysicalMaterial({
    color: isBrightChrome ? 0xe2e8f0 : 0x0f172a,
    roughness: 0.14,
    metalness: 0.92,
    clearcoat: 0.8,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.88 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const outerFace = side * (width * 0.48);
  const sidewallRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.62, radius * 0.9, 24), sidewallMat);
  sidewallRing.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  sidewallRing.position.x = side * (width * 0.502);
  g.add(sidewallRing);

  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width * 0.92, 24),
    rimMat
  );
  rimBarrel.rotation.z = Math.PI / 2;
  g.add(rimBarrel);

  // Polished Chrome Deep-Dish Outer Lip (or Steelie Rim Flange)
  const chromeLip = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.63, rimStyle === 'steelie' ? 0.018 : 0.022, 10, 28),
    rimMat
  );
  chromeLip.rotation.y = Math.PI / 2;
  chromeLip.position.x = outerFace + side * 0.006;
  g.add(chromeLip);

  if (rimStyle === 'steelie') {
    const steelDish = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.61, radius * 0.61, 0.022, 24),
      rimMat
    );
    steelDish.rotation.z = Math.PI / 2;
    steelDish.position.x = outerFace - side * 0.004;
    g.add(steelDish);

    const holeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const holeGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.014, 10);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(outerFace + side * 0.008, Math.cos(a) * radius * 0.43, Math.sin(a) * radius * 0.43);
      g.add(hole);
    }

    const steelHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.078, 0.042, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.6 })
    );
    steelHub.rotation.z = Math.PI / 2;
    steelHub.position.x = outerFace + side * 0.012;
    g.add(steelHub);
  } else {
    const spokeGeo = new THREE.BoxGeometry(0.028, radius * 0.58, 0.046);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(outerFace + side * 0.005, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
      spoke.rotation.x = a;
      g.add(spoke);
    }

    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.036, 16), hubMat);
    centerCap.rotation.z = Math.PI / 2;
    centerCap.position.x = outerFace + side * 0.01;
    g.add(centerCap);
  }

  const lugGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.028, 6);
  for (let l = 0; l < 6; l++) {
    const a = (l / 6) * Math.PI * 2 + 0.26;
    const lug = new THREE.Mesh(lugGeo, rimMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(outerFace + side * 0.015, Math.cos(a) * 0.088, Math.sin(a) * 0.088);
    g.add(lug);
  }

  const brakeDisc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.025, 18), discMat);
  brakeDisc.rotation.z = Math.PI / 2;
  brakeDisc.position.x = -side * 0.03;
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.075), caliperMat);
  caliper.position.set(-side * 0.03, radius * 0.26, 0.075);
  g.add(brakeDisc, caliper);

  return g;
}

// --- Original Toyota Quantum Hiace (.OBJ) Mesh Cache & Multi-Zone Vertex Coloring ---
let cachedHiaceBodyGeo: THREE.BufferGeometry | null = null;
let hiaceLoadPromise: Promise<THREE.BufferGeometry | null> | null = null;

function buildNormalizedHiaceBodyGeometry(objGroup: THREE.Group): THREE.BufferGeometry | null {
  const rawGeos: THREE.BufferGeometry[] = [];
  objGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.geometry) rawGeos.push(m.geometry.clone());
    }
  });
  if (rawGeos.length === 0) return null;
  const baseGeo = rawGeos[0];
  const posAttr = baseGeo.getAttribute('position');
  if (!posAttr) return null;

  let outGeo = baseGeo.clone();
  outGeo.computeBoundingBox();
  const bb = outGeo.boundingBox!;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  const scale = 4.9 / Math.max(0.001, bb.max.z - bb.min.z);
  outGeo.translate(-cx, -bb.min.y, -cz);
  outGeo.scale(scale, scale, scale);
  outGeo = outGeo.toNonIndexed();
  outGeo.computeVertexNormals();
  return outGeo;
}

function paintHiaceGeometryWithColor(baseGeo: THREE.BufferGeometry, mainColorHex: string): THREE.BufferGeometry {
  const geo = baseGeo.clone();
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);

  const bodyCol = new THREE.Color(mainColorHex);
  const darkGlassCol = new THREE.Color(0x0b1628);
  const tireCol = new THREE.Color(0x09090b);
  const rimCol = new THREE.Color(0x09090b);
  const bumperCol = new THREE.Color(0x1e293b);
  const chromeCol = new THREE.Color(0xf8fafc);
  const headCol = new THREE.Color(0xfef9c3);
  const tailCol = new THREE.Color(0xdc2626);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm ? norm.getX(i) : 0;
    const ny = norm ? norm.getY(i) : 0;
    const nz = norm ? norm.getZ(i) : 0;
    const ax = Math.abs(x);

    tmpCol.copy(bodyCol);

    // Side mirrors
    if (ax > 0.89 && y > 1.04) {
      tmpCol.copy(tireCol);
    }
    // Dark recessed wheel-well liners behind real rotating chrome alloy wheels
    else if (y < 0.56 && ax > 0.44 && (Math.abs(z - 1.35) < 0.46 || Math.abs(z + 1.44) < 0.46)) {
      if (ax > 0.72 && y > 0.14 && y < 0.48 && (Math.abs(z - 1.35) < 0.22 || Math.abs(z + 1.44) < 0.22)) {
        tmpCol.copy(rimCol);
      } else {
        tmpCol.copy(tireCol);
      }
    }
    // Lower bumpers
    else if (y < 0.48 && (z > 2.24 || z < -2.24 || Math.abs(nz) > 0.75)) {
      tmpCol.copy(bumperCol);
    }
    // Chrome front grille
    else if (y >= 0.52 && y <= 0.86 && z > 2.30 && ax < 0.54) {
      tmpCol.copy(chromeCol);
    }
    // Front wraparound headlights
    else if (y >= 0.54 && y <= 0.86 && z > 2.20 && ax >= 0.54 && ax < 0.84) {
      tmpCol.copy(headCol);
    }
    // Rear vertical taillights
    else if (y >= 0.58 && y <= 1.08 && z < -2.22 && ax >= 0.60) {
      tmpCol.copy(tailCol);
    }
    // Front panoramic windshield
    else if (y >= 1.12 && y <= 1.78 && z > 1.66 && ax < 0.80 && nz > 0.35) {
      tmpCol.copy(darkGlassCol);
    }
    // Side windows & rear tailgate glass (keep body pillars painted)
    else if (
      y >= 1.16 &&
      y <= 1.76 &&
      ((ax > 0.74 && Math.abs(nx) > 0.45 && z > -2.14 && z < 1.88 && Math.abs(z - 1.20) > 0.08) ||
        (z < -2.22 && nz < -0.5 && ax < 0.68))
    ) {
      tmpCol.copy(darkGlassCol);
    } else if (ny > 0.92 && y > 1.98) {
      tmpCol.copy(bodyCol);
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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

void preloadHiaceObjModel();

export function makeHiaceLiveryMaterial(mainColorHex: string, stripeColorHex: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: makeStripeTexture(mainColorHex, stripeColorHex, "SES'FIKILE"),
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  });
}

function attachSharedRigInternals(
  root: THREE.Group,
  bodyGroup: THREE.Group,
  headlightY = 0.72,
  headlightZ = 2.48,
  cockpitZOffset = 0,
  rearBrakeZ = -2.42,
  doorX = -0.88
) {
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });

  const makeWiper = (px: number) => {
    const mount = new THREE.Group();
    mount.position.set(px, 1.19 + (cockpitZOffset > 0 ? 0.12 : 0), 2.24 + cockpitZOffset);
    mount.rotation.x = -0.42;
    const pivot = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.44, 0.014), trimMat);
    arm.position.set(0, 0.22, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.36, 0.018), trimMat);
    blade.position.set(0, 0.34, 0.01);
    pivot.add(arm, blade);
    pivot.rotation.z = 0.85;
    mount.add(pivot);
    bodyGroup.add(mount);
    return pivot;
  };
  const wiperLeft = makeWiper(-0.42);
  const wiperRight = makeWiper(0.32);

  const headlights: THREE.Mesh[] = [];
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  [-0.68, 0.68].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.08), hlMat.clone());
    hl.position.set(hx, headlightY, headlightZ);
    bodyGroup.add(hl);
    headlights.push(hl);
  });

  const headlightSpot = new THREE.SpotLight(0xfff4d6, 0, 90, Math.PI / 3.8, 0.58, 0.9);
  headlightSpot.position.set(0, headlightY + 0.08, headlightZ + 0.04);
  headlightSpot.target.position.set(0, 0.0, 24);
  headlightSpot.castShadow = false;
  bodyGroup.add(headlightSpot);
  bodyGroup.add(headlightSpot.target);

  const headlightBeams: THREE.Mesh[] = [];
  const beamLen = 15;
  const beamGeo = new THREE.ConeGeometry(2.1, beamLen, 16, 1, true);
  beamGeo.translate(0, -beamLen / 2, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamTex = getHeadlightBeamTexture();
  [-0.68, 0.68].forEach((hx) => {
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff8d6,
      map: beamTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(hx, headlightY, headlightZ + 0.04);
    beam.rotation.x = 0.045;
    beam.visible = false;
    bodyGroup.add(beam);
    headlightBeams.push(beam);
  });

  const brakeLights: THREE.Mesh[] = [];
  const blMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
  });
  [-0.78, 0.78].forEach((bx) => {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.08), blMat.clone());
    bl.position.set(bx, 0.82, rearBrakeZ);
    bodyGroup.add(bl);
    brakeLights.push(bl);
  });

  const cockpitY = cockpitZOffset > 0 ? 0.14 : 0;
  const dashBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.36, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
  );
  dashBoard.position.set(0, 1.06 + cockpitY, 1.84 + cockpitZOffset);
  bodyGroup.add(dashBoard);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.45, 1.24 + cockpitY, 1.62 + cockpitZOffset);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.025, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.5 })
  );
  const wheelSpoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.035, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
  );
  steeringWheel.add(wheelRim, wheelSpoke);
  bodyGroup.add(steeringWheel);

  const speedNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
  );
  speedNeedle.position.set(0.54, 1.25 + cockpitY, 1.72 + cockpitZOffset);
  bodyGroup.add(speedNeedle);

  const rpmNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  rpmNeedle.position.set(0.36, 1.25 + cockpitY, 1.72 + cockpitZOffset);
  bodyGroup.add(rpmNeedle);

  const gearStick = new THREE.Group();
  gearStick.position.set(0.12, 0.9 + cockpitY, 1.66 + cockpitZOffset);
  const stickRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8), chromeMat);
  stickRod.position.y = 0.14;
  const stickKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
  );
  stickKnob.position.y = 0.28;
  gearStick.add(stickRod, stickKnob);
  bodyGroup.add(gearStick);

  const driverGroup = new THREE.Group();
  const driverSkin = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.7 });
  const driverShirt = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.8 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), driverShirt);
  torso.position.set(0.45, 1.28 + cockpitY, 1.18 + cockpitZOffset);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), driverSkin);
  head.position.set(0.45, 1.64 + cockpitY, 1.18 + cockpitZOffset);
  driverGroup.add(torso, head);
  bodyGroup.add(driverGroup);

  const slidingDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.9, 1.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  slidingDoor.position.set(doorX, 1.05, 0.5);
  bodyGroup.add(slidingDoor);

  void root;
  return {
    slidingDoor,
    steeringWheel,
    speedNeedle,
    rpmNeedle,
    gearStick,
    headlights,
    headlightSpot,
    headlightBeams,
    brakeLights,
    wiperLeft,
    wiperRight,
    driverGroup,
  };
}

function makeUVSlicedRibbonPlane(w: number, h: number, u0: number, u1: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    uv.setX(i, THREE.MathUtils.lerp(u0, u1, u));
  }
  uv.needsUpdate = true;
  return geo;
}

function addSAFlagRibbonsToFlanks(
  parent: THREE.Group,
  xOffset: number,
  yPos = 0.86,
  zPos = -0.14,
  width = 3.45,
  height = 0.64,
  splitForLeftDoor = false
) {
  const ribbonMat = new THREE.MeshBasicMaterial({
    map: getSARibbonDecalTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });

  // Right flank (+X): full continuous ribbon
  const rightDecal = new THREE.Mesh(new THREE.PlaneGeometry(width, height), ribbonMat);
  rightDecal.position.set(xOffset, yPos, zPos);
  rightDecal.rotation.y = Math.PI / 2;
  parent.add(rightDecal);

  // Left flank (-X): either continuous or split around sliding doorway (-0.59 .. +0.59)
  if (!splitForLeftDoor) {
    const leftDecal = new THREE.Mesh(new THREE.PlaneGeometry(width, height), ribbonMat);
    leftDecal.position.set(-xOffset, yPos, zPos);
    leftDecal.rotation.y = -Math.PI / 2;
    leftDecal.scale.x = -1;
    parent.add(leftDecal);
  } else {
    const zMin = zPos - width / 2;
    const zMax = zPos + width / 2;
    const doorMin = -0.59;
    const doorMax = 0.59;
    const u0 = THREE.MathUtils.clamp((doorMin - zMin) / width, 0, 1);
    const u1 = THREE.MathUtils.clamp((doorMax - zMin) / width, 0, 1);

    if (doorMin > zMin + 0.05) {
      const rearW = doorMin - zMin;
      const rearDecal = new THREE.Mesh(makeUVSlicedRibbonPlane(rearW, height, 0, u0), ribbonMat);
      rearDecal.position.set(-xOffset, yPos, zMin + rearW / 2);
      rearDecal.rotation.y = -Math.PI / 2;
      rearDecal.scale.x = -1;
      parent.add(rearDecal);
    }
    if (zMax > doorMax + 0.05) {
      const frontW = zMax - doorMax;
      const frontDecal = new THREE.Mesh(makeUVSlicedRibbonPlane(frontW, height, u1, 1), ribbonMat);
      frontDecal.position.set(-xOffset, yPos, doorMax + frontW / 2);
      frontDecal.rotation.y = -Math.PI / 2;
      frontDecal.scale.x = -1;
      parent.add(frontDecal);
    }
  }
}

function buildCurvedSesfikileShell(mainColor: string, stripeColor: string, spec?: TaxiModelSpec): THREE.Group {
  const shell = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: mainColor,
    roughness: 0.26,
    metalness: 0.18,
    clearcoat: 0.86,
    clearcoatRoughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.22 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.94 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.06,
    metalness: 0.65,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  });

  const curvedBody = new THREE.Mesh(getCurvedSesfikileBodyGeometry(), bodyMat);
  curvedBody.castShadow = true;
  curvedBody.receiveShadow = true;
  shell.add(curvedBody);

  addSAFlagRibbonsToFlanks(shell, 0.972, 0.84, -0.14, 3.85, 0.7);
  const accentMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.32, metalness: 0.18 });
  ([-1, 1] as const).forEach((side) => {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 4.12), accentMat);
    belt.position.set(side * 0.968, 0.48, -0.12);
    shell.add(belt);
  });

  const frontBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.94, 14), trimMat);
  frontBumper.rotation.z = Math.PI / 2;
  frontBumper.scale.set(0.95, 1, 1.15);
  frontBumper.position.set(0, 0.44, 2.52);
  const rearBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.94, 14), trimMat);
  rearBumper.rotation.z = Math.PI / 2;
  rearBumper.position.set(0, 0.45, -2.44);
  shell.add(frontBumper, rearBumper);

  [0.72, 0.81, 0.90].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.045, 0.06), chromeMat);
    slat.position.set(0, gy, 2.59);
    shell.add(slat);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.72, 0.04), glassMat);
  windshield.position.set(0, 1.56, 2.13);
  windshield.rotation.x = -0.49;
  shell.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.64, 0.04), glassMat);
  rearGlass.position.set(0, 1.56, -2.44);
  rearGlass.rotation.x = 0.08;
  shell.add(rearGlass);

  const windowZOffsets = [1.34, 0.18, -0.96, -1.94];
  [-0.968, 0.968].forEach((sideX) => {
    windowZOffsets.forEach((wz) => {
      const sidePane = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.92), glassMat);
      sidePane.position.set(sideX, 1.58, wz);
      shell.add(sidePane);
    });
  });

  if (spec?.hasBullbar) {
    const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 10), chromeMat);
    bull.rotation.z = Math.PI / 2;
    bull.position.set(0, 0.64, 2.66);
    shell.add(bull);
  }
  if (spec?.hasRoofRack) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 2.9), trimMat);
    rack.position.set(0, 2.16, -0.35);
    shell.add(rack);
  }

  return shell;
}

function addQuantumWindowsAndTrim(parent: THREE.Group, includeSlidingDoorCutout = true) {
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.05,
    metalness: 0.3,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.74,
    envMapIntensity: 1.5,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    side: THREE.DoubleSide,
  });
  const rubberTrimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.15 });
  const chromeHandleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    metalness: 0.96,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });

  // 1. Panoramic Front Windshield + Black A-pillar Rubber Trim
  const wsGroup = new THREE.Group();
  wsGroup.position.set(0, 1.48, 1.855);
  wsGroup.rotation.x = -0.84;
  const windshieldPane = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 0.025), glassMat);
  const wsTopTrim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.045, 0.032), rubberTrimMat);
  wsTopTrim.position.y = 0.36;
  const wsBotTrim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.045, 0.032), rubberTrimMat);
  wsBotTrim.position.y = -0.36;
  wsGroup.add(windshieldPane, wsTopTrim, wsBotTrim);
  parent.add(wsGroup);

  // 2. Rear Tailgate Window + Black Frame
  const rearGroup = new THREE.Group();
  rearGroup.position.set(0, 1.49, -2.31);
  rearGroup.rotation.x = 0.13;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.56, 0.025), glassMat);
  const rearFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 0.03), rubberTrimMat);
  rearFrame.position.y = -0.28;
  rearGroup.add(rearGlass, rearFrame);
  parent.add(rearGroup);

  // 3. Flush Side Tumblehome Windows (~12 deg inward tilt matching Hiace.obj roof taper)
  const addSideWindow = (side: -1 | 1, zCenter: number, length: number, height = 0.54) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.79, 1.48, zCenter);
    wg.rotation.z = side * 0.2;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.024, height, length), glassMat);
    const botSash = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, length + 0.04), rubberTrimMat);
    botSash.position.y = -height * 0.5;
    const topSash = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, length + 0.04), rubberTrimMat);
    topSash.position.y = height * 0.5;
    const midDivider = new THREE.Mesh(new THREE.BoxGeometry(0.03, height, 0.036), rubberTrimMat);
    wg.add(pane, botSash, topSash, midDivider);
    parent.add(wg);
  };

  // Right flank (+X): Driver cab window, mid bay window, rear bay window
  addSideWindow(1, 1.38, 0.68, 0.52);
  addSideWindow(1, 0.04, 1.32, 0.55);
  addSideWindow(1, -1.46, 1.28, 0.55);

  // Left flank (-X): Front passenger cab window & rear bay window
  addSideWindow(-1, 1.38, 0.68, 0.52);
  addSideWindow(-1, -1.46, 1.28, 0.55);
  if (!includeSlidingDoorCutout) {
    // AI / Rival Quantum gets static mid-side window & sliding door seam + chrome handle
    addSideWindow(-1, 0.0, 1.18, 0.55);
    const staticHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.16), chromeHandleMat);
    staticHandle.position.set(-0.875, 1.04, 0.44);
    parent.add(staticHandle);
  }

  // Sliding Door Track Rail on Left Rear Quarter Panel + Chrome Cab Door Handles
  const slideRail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 1.32), rubberTrimMat);
  slideRail.position.set(-0.862, 1.16, -1.42);
  parent.add(slideRail);

  ([-1, 1] as const).forEach((side) => {
    const cabHandle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.048, 0.14), chromeHandleMat);
    cabHandle.position.set(side * 0.87, 1.04, 1.15);
    parent.add(cabHandle);
  });

  // Recessed Dark Cabin Stepwell Alcove + Bench Interior behind the Left Sliding Door
  if (includeSlidingDoorCutout) {
    const doorwayBackdrop = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 1.28, 1.18),
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    doorwayBackdrop.position.set(-0.842, 1.14, 0.0);
    const stepEdge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.2), rubberTrimMat);
    stepEdge.position.set(-0.848, 0.48, 0.0);
    const grabPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 8), chromeHandleMat);
    grabPole.position.set(-0.79, 1.05, 0.54);
    parent.add(doorwayBackdrop, stepEdge, grabPole);
  }
}

function createQuantumSlidingDoorMesh(
  mainColor: string,
  stripeColor: string,
  driverLabel?: string
): THREE.Group {
  const doorGroup = new THREE.Group();

  const doorTex = makeStripeTexture(mainColor, stripeColor, driverLabel || "SES'FIKILE");
  const lowerDoorMat = new THREE.MeshPhysicalMaterial({
    map: doorTex,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.86,
    clearcoatRoughness: 0.12,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.05,
    metalness: 0.3,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.5,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.18 });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    metalness: 0.96,
    clearcoat: 1.0,
    envMapIntensity: 1.65,
  });

  // Lower Painted Door Skin + Belt Trim
  const lowerSkin = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.72, 1.18), lowerDoorMat);
  lowerSkin.position.set(0, -0.18, 0);
  lowerSkin.castShadow = true;
  doorGroup.add(lowerSkin);

  const scuffRail = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.06, 1.19), trimMat);
  scuffRail.position.set(-0.004, -0.46, 0);
  doorGroup.add(scuffRail);

  // Upper Window Frame (A/B Pillars + Header) + Glossy Sliding Door Glass
  const upperWindowWrap = new THREE.Group();
  upperWindowWrap.position.set(0.036, 0.48, 0);
  upperWindowWrap.rotation.z = -0.2;

  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.56, 1.08), glassMat);
  const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.62, 0.055), trimMat);
  frontPost.position.z = 0.565;
  const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.62, 0.055), trimMat);
  rearPost.position.z = -0.565;
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 1.18), trimMat);
  headerBar.position.y = 0.295;
  const ventDivider = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.56, 0.034), trimMat);
  upperWindowWrap.add(doorGlass, frontPost, rearPost, headerBar, ventDivider);
  doorGroup.add(upperWindowWrap);

  // Matching SA Flag Ribbon Segment attached directly to the sliding door skin
  const doorRibbonMat = new THREE.MeshBasicMaterial({
    map: getSARibbonDecalTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });
  const doorRibbon = new THREE.Mesh(makeUVSlicedRibbonPlane(1.18, 0.58, 0.3615, 0.7246), doorRibbonMat);
  doorRibbon.position.set(-0.028, -0.14, 0);
  doorRibbon.rotation.y = -Math.PI / 2;
  doorRibbon.scale.x = -1;
  doorGroup.add(doorRibbon);

  // Chrome Exterior Pull Handle
  const outerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.058, 0.16), chromeMat);
  outerHandle.position.set(-0.032, 0.06, 0.44);
  doorGroup.add(outerHandle);

  return doorGroup;
}

function createGaardjieOperator(): { group: THREE.Group; arm: THREE.Group; elbow: THREE.Group } {
  const g = new THREE.Group();
  const geos = getSharedHumanGeometries();
  const skinMat = getCachedHumanMat(0x7c4a2d, 0.72);
  const hairMat = getCachedHumanMat(0x18181b, 0.9);
  const eyeMat = getCachedHumanMat(0x09090b, 0.3);
  const hiVisMat = getCachedHumanMat(0xeab308, 0.52, 0.05, 0xca8a04, 0.26);
  const reflectiveMat = getCachedHumanMat(0xfef08a, 0.3, 0.1, 0xfacc15, 0.45);
  const hoodieMat = getCachedHumanMat(0x1e293b, 0.8);
  const pantsMat = getCachedHumanMat(0x0f172a, 0.85);
  const shoeMat = getCachedHumanMat(0x09090b, 0.75);

  // Articulated standing legs on stepwell
  ([-0.1, 0.1] as const).forEach((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.68, 0);
    const thigh = new THREE.Mesh(geos.thigh, pantsMat);
    thigh.scale.y = 0.82;
    thigh.position.y = -0.16;
    const shin = new THREE.Mesh(geos.shin, pantsMat);
    shin.scale.y = 0.82;
    shin.position.y = -0.48;
    const shoe = new THREE.Mesh(geos.shoe, shoeMat);
    shoe.position.set(0, -0.65, 0.035);
    leg.add(thigh, shin, shoe);
    g.add(leg);
  });

  // Hi-vis Gaardjie vest & reflective stripes
  const torso = new THREE.Group();
  torso.position.set(0, 0.68, 0);
  const chest = new THREE.Mesh(geos.torso, hiVisMat);
  chest.position.y = 0.3;
  chest.castShadow = true;
  const stripe = new THREE.Mesh(geos.vestStripe, reflectiveMat);
  stripe.position.y = 0.22;
  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.y = 0.54;
  torso.add(chest, stripe, neck);

  // Sculpted articulated head + facial features + Cape Town flat-brim cap
  const head = new THREE.Group();
  head.position.set(0, 0.65, 0);
  const cranium = new THREE.Mesh(geos.head, skinMat);
  cranium.scale.set(0.92, 1.08, 0.96);
  const eyeL = new THREE.Mesh(geos.eye, eyeMat);
  eyeL.position.set(-0.042, 0.02, 0.112);
  const eyeR = new THREE.Mesh(geos.eye, eyeMat);
  eyeR.position.set(0.042, 0.02, 0.112);
  const nose = new THREE.Mesh(geos.nose, skinMat);
  nose.position.set(0, -0.008, 0.125);
  const mouth = new THREE.Mesh(geos.mouth, hairMat);
  mouth.position.set(0, -0.052, 0.114);
  const capCrown = new THREE.Mesh(geos.capCrown, hoodieMat);
  capCrown.position.y = 0.078;
  const capBrim = new THREE.Mesh(geos.capBrim, hoodieMat);
  capBrim.position.set(0, 0.055, 0.12);
  head.add(cranium, eyeL, eyeR, nose, mouth, capCrown, capBrim);
  torso.add(head);

  // Left arm gripping doorway grab bar (shoulder + bent elbow)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.23, 0.48, 0);
  leftShoulder.rotation.x = -0.35;
  const lUpper = new THREE.Mesh(geos.upperArm, hoodieMat);
  lUpper.position.y = -0.11;
  const leftElbow = new THREE.Group();
  leftElbow.position.y = -0.22;
  leftElbow.rotation.x = -0.45;
  const lFore = new THREE.Mesh(geos.forearm, skinMat);
  lFore.position.y = -0.1;
  const lHand = new THREE.Mesh(geos.hand, skinMat);
  lHand.position.y = -0.22;
  leftElbow.add(lFore, lHand);
  leftShoulder.add(lUpper, leftElbow);
  torso.add(leftShoulder);

  // Animated Right Arm (shoulder -> elbow) operating sliding door & waving commuters aboard
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.23, 0.48, 0);
  const rUpper = new THREE.Mesh(geos.upperArm, hoodieMat);
  rUpper.position.y = -0.11;
  const rightElbow = new THREE.Group();
  rightElbow.position.y = -0.22;
  const rFore = new THREE.Mesh(geos.forearm, skinMat);
  rFore.position.y = -0.1;
  const rHand = new THREE.Mesh(geos.hand, skinMat);
  rHand.position.y = -0.22;
  rightElbow.add(rFore, rHand);
  rightShoulder.add(rUpper, rightElbow);
  torso.add(rightShoulder);

  g.add(torso);
  return { group: g, arm: rightShoulder, elbow: rightElbow };
}

function buildOriginalQuantumHiaceBody(
  mainColor: string,
  stripeColor: string,
  spec?: TaxiModelSpec,
  includeSlidingDoorCutout = true
): THREE.Group {
  const container = new THREE.Group();
  const fallbackShell = buildCurvedSesfikileShell(mainColor, stripeColor, spec);
  container.add(fallbackShell);

  const mountHiace = (hiaceGeo: THREE.BufferGeometry) => {
    const hiaceGroup = new THREE.Group();
    const paintedGeo = paintHiaceGeometryWithColor(hiaceGeo, mainColor);
    const mat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.16,
      clearcoat: 0.86,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(paintedGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hiaceGroup.add(mesh);

    // Glossy Reflective Tinted Windows & Sliding Door Cutout + Chrome Handles
    addQuantumWindowsAndTrim(hiaceGroup, includeSlidingDoorCutout);

    // Flowing South African Flag Ribbons along both flanks of the Quantum Hiace
    addSAFlagRibbonsToFlanks(hiaceGroup, 0.868, 0.84, -0.14, 3.25, 0.58, includeSlidingDoorCutout);

    const accentMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.35 });
    ([-1, 1] as const).forEach((side) => {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 3.72), accentMat);
      belt.position.set(side * 0.865, 0.48, -0.12);
      hiaceGroup.add(belt);
    });

    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.2 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
    if (spec?.hasBullbar) {
      const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 10), chromeMat);
      bull.rotation.z = Math.PI / 2;
      bull.position.set(0, 0.56, 2.52);
      hiaceGroup.add(bull);
    }
    if (spec?.hasRoofRack) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 2.75), trimMat);
      rack.position.set(0, 2.12, -0.25);
      hiaceGroup.add(rack);
    }

    container.add(hiaceGroup);
    fallbackShell.visible = false;
  };

  if (cachedHiaceBodyGeo) {
    mountHiace(cachedHiaceBodyGeo);
  } else {
    void preloadHiaceObjModel().then((geo) => {
      if (geo) mountHiace(geo);
    });
  }

  return container;
}

function buildQuantumGlx2020Container(
  mainColor: string,
  stripeColor: string,
  spec?: TaxiModelSpec
): THREE.Group {
  const container = new THREE.Group();

  // Scaled 5.38m high-roof L2H3 fallback shell displayed until /toyota_hiace_passenger_van_l2h3_glx_2020.glb loads
  const fallbackShell = buildCurvedSesfikileShell(mainColor, stripeColor, spec);
  fallbackShell.scale.set(1.04, 1.08, 1.075);
  container.add(fallbackShell);

  const attachGlx = (raw: THREE.Group) => {
    const normalized = buildNormalizedQuantumGlx2020(raw, mainColor);
    container.add(normalized);
    fallbackShell.visible = false;
  };

  const cachedRaw = rawGlbCache.get(QUANTUM_GLX_2020_GLB_PATH);
  if (cachedRaw) {
    attachGlx(cachedRaw);
  } else {
    void loadRawGlbOnce(QUANTUM_GLX_2020_GLB_PATH).then((raw) => {
      if (raw) attachGlx(raw);
    });
  }

  return container;
}

export function createSesfikileTaxi(
  spec: TaxiModelSpec,
  upgrades: UpgradeState,
  driverLabel?: string,
  wheelDetail: 'hero' | 'lod' = 'hero'
): TaxiRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainColor = upgrades.customColor || spec.baseColor;
  const isGlx2020 = spec.id === 'quantum-glx-2020';

  const hiaceShellContainer = isGlx2020
    ? buildQuantumGlx2020Container(mainColor, spec.stripeColor, spec)
    : buildOriginalQuantumHiaceBody(mainColor, spec.stripeColor, spec, true);
  bodyGroup.add(hiaceShellContainer);

  // Dark recessed doorway stepwell backdrop for GLX 2020 when sliding door opens on left (-X) side
  let doorwayStepwell: THREE.Mesh | undefined;
  if (isGlx2020) {
    doorwayStepwell = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 1.32, 1.24),
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        roughness: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      })
    );
    doorwayStepwell.position.set(-0.948, 1.04, 0.08);
    doorwayStepwell.visible = false;
    bodyGroup.add(doorwayStepwell);
  }

  // Sliding door & Gaardjie aligned cleanly to body flank (L2H3 GLX is 5.38m / body flank at x = ±0.938)
  const slidingDoor = createQuantumSlidingDoorMesh(mainColor, spec.stripeColor, driverLabel);
  if (isGlx2020) {
    slidingDoor.scale.set(1, 1.06, 1.06);
    slidingDoor.position.set(-0.964, 1.04, 0.08);
    slidingDoor.visible = false;
  } else {
    slidingDoor.position.set(-0.855, 0.98, 0.0);
  }
  bodyGroup.add(slidingDoor);

  // Cape Town Gaardjie Door Operator standing at the left sliding doorway
  const gaardjie = createGaardjieOperator();
  gaardjie.group.position.set(isGlx2020 ? -0.78 : -0.66, 0.45, isGlx2020 ? 0.36 : 0.28);
  gaardjie.group.rotation.y = -Math.PI / 4;
  bodyGroup.add(gaardjie.group);

  const shared = isGlx2020
    ? attachSharedRigInternals(root, bodyGroup, 0.78, 2.66, 0.22, -2.66, -0.964)
    : attachSharedRigInternals(root, bodyGroup, 0.68, 2.48);

  let soundSpeakerGlow: THREE.Mesh | null = null;
  if (upgrades.soundLevel > 1) {
    soundSpeakerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.34, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35 * upgrades.soundLevel,
      })
    );
    soundSpeakerGlow.position.set(0, 0.96, isGlx2020 ? -2.28 : -2.05);
    bodyGroup.add(soundSpeakerGlow);
  }

  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelRadius = isGlx2020 ? 0.368 : 0.34;
  const wheelWidth = isGlx2020 ? 0.235 : 0.22;
  const wheelCoords: [number, number, number, boolean, -1 | 1][] = isGlx2020
    ? [
        [-0.822, wheelRadius, 1.836, true, -1],
        [0.822, wheelRadius, 1.836, true, 1],
        [-0.822, wheelRadius, -1.93, false, -1],
        [0.822, wheelRadius, -1.93, false, 1],
      ]
    : [
        [-0.785, wheelRadius, 1.35, true, -1],
        [0.785, wheelRadius, 1.35, true, 1],
        [-0.785, wheelRadius, -1.44, false, -1],
        [0.785, wheelRadius, -1.44, false, 1],
      ];

  wheelCoords.forEach(([wx, wy, wz, isFront, side]) => {
    const w = createDetailedTaxiWheel(wheelRadius, wheelWidth, 0xf8fafc, side, 'alloy', wheelDetail);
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

  if (spec.hasLightbar) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 })
    );
    bar.position.set(0, 2.12, 1.35);
    bodyGroup.add(bar);
  }

  addContactShadow(root, isGlx2020 ? 2.6 : 2.5, isGlx2020 ? 5.75 : 5.4);

  return {
    group: root,
    bodyGroup,
    hiaceBodyMesh: hiaceShellContainer,
    slidingDoor,
    doorwayStepwell,
    doorTargetLocal: new THREE.Vector3(isGlx2020 ? -1.16 : -1.04, 0, isGlx2020 ? 0.08 : 0.0),
    gaardjieGroup: gaardjie.group,
    gaardjieArm: gaardjie.arm,
    gaardjieElbow: gaardjie.elbow,
    steeringWheel: shared.steeringWheel,
    speedNeedle: shared.speedNeedle,
    rpmNeedle: shared.rpmNeedle,
    gearStick: shared.gearStick,
    wheels,
    frontWheelPivots,
    headlights: shared.headlights,
    headlightSpot: shared.headlightSpot,
    headlightBeams: shared.headlightBeams,
    brakeLights: shared.brakeLights,
    soundSpeakerGlow,
    wiperLeft: shared.wiperLeft,
    wiperRight: shared.wiperRight,
    driverGroup: shared.driverGroup,
  };
}

// Unified Drivable Vehicle Factory so the driver can get into & drive ANY vehicle in Cape Town!
export function createDrivableVehicleRig(
  kind: DrivableVehicleKind,
  spec: TaxiModelSpec,
  upgrades: UpgradeState,
  colorHex = '#f8fafc',
  driverLabel?: string
): TaxiRig {
  if (kind === 'taxi') {
    return createSesfikileTaxi(spec, upgrades, driverLabel);
  }

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  let visualWheels: THREE.Group[] = [];
  let lightRed: THREE.Mesh | undefined;
  let lightBlue: THREE.Mesh | undefined;
  let redLights: THREE.Mesh[] | undefined;
  let blueLights: THREE.Mesh[] | undefined;
  let hlZ = 2.48;
  let hlY = 0.72;

  if (kind === 'saps' || kind === 'metro') {
    const em = createPoliceVehicle(kind === 'saps' ? 'SAPS' : 'Metro Police', 'toyota-hilux', 'hero');
    bodyGroup.add(em.group);
    visualWheels = em.wheels;
    lightRed = em.lightRed;
    lightBlue = em.lightBlue;
    redLights = em.redLights;
    blueLights = em.blueLights;
    hlZ = 2.62;
    hlY = 0.84;
  } else if (kind === 'ambulance') {
    const amb = createMetroAmbulance('hero', false);
    bodyGroup.add(amb.group);
    visualWheels = amb.wheels;
    lightRed = amb.lightRed;
    lightBlue = amb.lightBlue;
    hlZ = 2.72;
    hlY = 0.82;
  } else if (kind === 'security') {
    const sec = createSecuritySuv('hero', false);
    bodyGroup.add(sec.group);
    visualWheels = sec.wheels;
    lightRed = sec.lightRed;
    lightBlue = sec.lightBlue;
    hlZ = 2.48;
    hlY = 0.82;
  } else {
    const civ = createCivilianVehicle(kind === 'bakkie' ? 'bakkie' : 'sedan', colorHex, 'hero');
    bodyGroup.add(civ.group);
    visualWheels = civ.wheels;
    hlZ = kind === 'bakkie' ? 2.46 : 2.18;
    hlY = kind === 'bakkie' ? 0.78 : 0.64;
  }

  const shared = attachSharedRigInternals(root, bodyGroup, hlY, hlZ);
  shared.steeringWheel.visible = false;
  shared.speedNeedle.visible = false;
  shared.rpmNeedle.visible = false;
  shared.gearStick.visible = false;
  shared.wiperLeft.visible = false;
  shared.wiperRight.visible = false;
  shared.driverGroup.visible = false;

  return {
    group: root,
    bodyGroup,
    hiaceBodyMesh: null,
    slidingDoor: shared.slidingDoor,
    doorTargetLocal: new THREE.Vector3(-1.05, 0, -0.1),
    steeringWheel: shared.steeringWheel,
    speedNeedle: shared.speedNeedle,
    rpmNeedle: shared.rpmNeedle,
    gearStick: shared.gearStick,
    wheels: visualWheels,
    frontWheelPivots: [],
    headlights: shared.headlights,
    headlightSpot: shared.headlightSpot,
    headlightBeams: shared.headlightBeams,
    brakeLights: shared.brakeLights,
    soundSpeakerGlow: null,
    wiperLeft: shared.wiperLeft,
    wiperRight: shared.wiperRight,
    driverGroup: shared.driverGroup,
    lightRed,
    lightBlue,
    redLights,
    blueLights,
  };
}

// Sculpted Toyota Hilux Revo Double Cab & Contoured Prisoner Canopy Geometries (cached)
let cachedHiluxBodyGeo: THREE.BufferGeometry | null = null;
let cachedHiluxCabGeo: THREE.BufferGeometry | null = null;
let cachedHiluxCanopyGeo: THREE.BufferGeometry | null = null;

function getHiluxBodyGeometry(): THREE.BufferGeometry {
  if (cachedHiluxBodyGeo) return cachedHiluxBodyGeo;
  const s = new THREE.Shape();
  // Rear overhang -> rear wheel arch (z=-1.52) -> sill -> front wheel arch (z=+1.56) -> Hilux Revo nose & bonnet
  s.moveTo(-2.50, 0.42);
  s.lineTo(-2.02, 0.36);
  s.absarc(-1.52, 0.36, 0.45, Math.PI, 0, true);
  s.lineTo(-1.02, 0.34);
  s.lineTo(1.06, 0.34);
  s.absarc(1.56, 0.36, 0.45, Math.PI, 0, true);
  s.lineTo(2.04, 0.35);
  s.lineTo(2.48, 0.37);
  s.quadraticCurveTo(2.64, 0.44, 2.63, 0.68);
  s.quadraticCurveTo(2.60, 0.88, 2.46, 0.95);
  s.lineTo(1.36, 1.12);
  s.lineTo(-2.48, 1.10);
  s.quadraticCurveTo(-2.55, 0.82, -2.50, 0.42);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.68,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.84);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedHiluxBodyGeo = geo;
  return geo;
}

function getHiluxCabGeometry(): THREE.BufferGeometry {
  if (cachedHiluxCabGeo) return cachedHiluxCabGeo;
  const s = new THREE.Shape();
  s.moveTo(-0.56, 1.07);
  s.lineTo(-0.46, 1.77);
  s.quadraticCurveTo(0.08, 1.81, 0.60, 1.77);
  s.quadraticCurveTo(0.74, 1.75, 0.86, 1.64);
  s.lineTo(1.36, 1.08);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.77);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedHiluxCabGeo = geo;
  return geo;
}

function getHiluxCanopyGeometry(): THREE.BufferGeometry {
  if (cachedHiluxCanopyGeo) return cachedHiluxCanopyGeo;
  const s = new THREE.Shape();
  s.moveTo(-2.48, 1.07);
  s.lineTo(-2.34, 1.76);
  s.quadraticCurveTo(-2.22, 1.85, -1.96, 1.85);
  s.lineTo(-0.84, 1.84);
  s.quadraticCurveTo(-0.66, 1.83, -0.60, 1.74);
  s.lineTo(-0.60, 1.07);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.62,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.81);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedHiluxCanopyGeo = geo;
  return geo;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

// Crisp SAPS Side Livery matching the Hilux 3D reference: yellow-blue-yellow stripe + thin lower pinstripe + SAPS Star + bold SAPS door lettering + wheel-arch cutouts (cached)
const policeSideTexCache = new Map<string, THREE.CanvasTexture>();
function makePoliceSideLiveryTexture(isMetro: boolean, flipForRightSide = false): THREE.CanvasTexture {
  const key = `${isMetro ? 'm' : 's'}_${flipForRightSide ? 'r' : 'l'}`;
  const cached = policeSideTexCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 256);

  // Left side (-X): u=0 is z=-2.42 (rear), u=1 is z=+2.36 (front). Right side (+X): u=0 is z=+2.36 (front), u=1 is z=-2.42 (rear)
  const zToPx = (z: number) =>
    flipForRightSide ? ((2.36 - z) / 4.78) * 1024 : ((z + 2.42) / 4.78) * 1024;
  const yToPx = (y: number) => ((1.12 - y) / 0.78) * 256;

  const blueCol = isMetro ? '#0284c7' : '#0b2d7a';
  const yellowCol = '#facc15';

  // Sweeping side band along load bed & doors, ramping gently up onto the front fender nose
  const drawSweepingBand = (yTop: number, yBot: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(zToPx(-2.42), yToPx(yTop));
    ctx.lineTo(zToPx(1.55), yToPx(yTop + 0.02));
    ctx.lineTo(zToPx(2.34), yToPx(yTop + 0.14));
    ctx.lineTo(zToPx(2.34), yToPx(yBot + 0.14));
    ctx.lineTo(zToPx(1.55), yToPx(yBot + 0.02));
    ctx.lineTo(zToPx(-2.42), yToPx(yBot));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  drawSweepingBand(0.95, 0.915, yellowCol); // Upper yellow trim
  drawSweepingBand(0.915, 0.805, blueCol); // Main royal SAPS blue stripe
  drawSweepingBand(0.805, 0.77, yellowCol); // Lower yellow trim
  drawSweepingBand(0.675, 0.648, blueCol); // Thin lower navy pinstripe along doors & load bed

  // Iconic 8-Pointed SAPS Star Crest centered on the front door straddling the stripe
  const cx = zToPx(0.70);
  const cy = yToPx(0.88);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#847e30';
  for (let p = 0; p < 8; p++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(9, -12);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = blueCol;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Bold SAPS / METRO lettering on the lower front door (always reads cleanly left-to-right!)
  ctx.fillStyle = blueCol;
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isMetro ? 'METRO' : 'SAPS', zToPx(0.70), yToPx(0.51));

  // Cut out clean semicircular front & rear wheel arches so decals never overlap the tires/wells
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  const rPx = (0.47 / 4.78) * 1024;
  ctx.beginPath();
  ctx.arc(zToPx(1.56), yToPx(0.36), rPx, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(zToPx(-1.52), yToPx(0.36), rPx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  policeSideTexCache.set(key, tex);
  return tex;
}

const policeBonnetTexCache = new Map<boolean, THREE.CanvasTexture>();
function makePoliceBonnetTexture(isMetro: boolean): THREE.CanvasTexture {
  const cached = policeBonnetTexCache.get(isMetro);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  const blueCol = isMetro ? '#0284c7' : '#0b2d7a';
  ctx.fillStyle = blueCol;
  ctx.font = '900 76px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isMetro ? 'METRO' : 'POLICE', 256, 118);

  ctx.font = '900 44px sans-serif';
  ctx.fillStyle = '#1e3a8a';
  ctx.fillText(isMetro ? 'CAPE TOWN' : 'SAPS', 256, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  policeBonnetTexCache.set(isMetro, tex);
  return tex;
}

export function createPoliceVehicle(
  agency: 'SAPS' | 'Metro Police',
  chassis: 'ford-ranger' | 'toyota-hilux' | 'suzuki-double-cab' = 'toyota-hilux',
  wheelDetail: 'hero' | 'lod' = 'hero'
): EmergencyRig {
  const g = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  g.add(fallbackGroup);

  const isMetro = agency === 'Metro Police';
  void chassis;

  const whitePaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.84,
    clearcoatRoughness: 0.1,
  });
  const leftLiveryMat = new THREE.MeshBasicMaterial({
    map: makePoliceSideLiveryTexture(isMetro, false),
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });
  const rightLiveryMat = new THREE.MeshBasicMaterial({
    map: makePoliceSideLiveryTexture(isMetro, true),
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });
  const bonnetMat = new THREE.MeshBasicMaterial({
    map: makePoliceBonnetTexture(isMetro),
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.2 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.92 });
  const headlightMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    emissive: 0xfef9c3,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.3,
    clearcoat: 1.0,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xdc2626,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });

  // 1. Sculpted White Toyota Hilux Revo Lower Body, Bonnet & Wheel Arch Cutouts
  const lowerBody = new THREE.Mesh(getHiluxBodyGeometry(), whitePaintMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  fallbackGroup.add(lowerBody);

  // Dark inner wheel-well liners + front & rear black rubber mudflaps
  [1.56, -1.52].forEach((wz) => {
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 1.72, 20, 1, false, 0, Math.PI),
      trimMat
    );
    liner.rotation.z = Math.PI / 2;
    liner.position.set(0, 0.36, wz);
    fallbackGroup.add(liner);
  });
  ([-0.82, 0.82] as const).forEach((mx) => {
    const frontFlap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.03), trimMat);
    frontFlap.position.set(mx, 0.23, 1.11);
    const rearFlap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.03), trimMat);
    rearFlap.position.set(mx, 0.23, -1.97);
    fallbackGroup.add(frontFlap, rearFlap);
  });

  // Bold "POLICE" / "SAPS" name cleanly on top of the sloped white Hilux bonnet
  const bonnetDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.62), bonnetMat);
  bonnetDecal.position.set(0, 1.09, 1.94);
  bonnetDecal.rotation.x = -Math.PI / 2 + 0.153;
  bonnetDecal.rotation.z = Math.PI;
  fallbackGroup.add(bonnetDecal);

  // 2. Authentic Hilux Revo 3-Slat Grille, Swept-Back Headlights & Fog-Light Bumper Pockets
  const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.28, 0.08), grilleMat);
  grilleHousing.position.set(0, 0.83, 2.58);
  fallbackGroup.add(grilleHousing);
  [0.77, 0.83, 0.89].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.1), chromeMat);
    slat.position.set(0, gy, 2.6);
    fallbackGroup.add(slat);
  });
  const emblemRing = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), chromeMat);
  emblemRing.rotation.x = Math.PI / 2;
  emblemRing.position.set(0, 0.83, 2.64);
  fallbackGroup.add(emblemRing);

  const lowerAirDam = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.08), trimMat);
  lowerAirDam.position.set(0, 0.5, 2.63);
  fallbackGroup.add(lowerAirDam);

  ([-1, 1] as const).forEach((side) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), headlightMat);
    hl.position.set(side * 0.67, 0.85, 2.48);
    hl.rotation.y = side * 0.28;
    hl.rotation.x = 0.08;
    const fogPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.1), trimMat);
    fogPocket.position.set(side * 0.68, 0.52, 2.59);
    fogPocket.rotation.y = side * 0.24;
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.12), tailMat);
    tl.position.set(side * 0.83, 0.88, -2.51);
    fallbackGroup.add(hl, fogPocket, tl);
  });

  // 3. Sculpted 4-Door Toyota Hilux Double Cab + Black Trim & Raked Windshield
  const cab = new THREE.Mesh(getHiluxCabGeometry(), whitePaintMat);
  cab.castShadow = true;
  cab.receiveShadow = true;
  fallbackGroup.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 0.03), glassMat);
  windshield.position.set(0, 1.44, 1.07);
  windshield.rotation.x = -0.82;
  fallbackGroup.add(windshield);

  const antennaBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.07), trimMat);
  antennaBase.position.set(-0.42, 1.83, 0.64);
  const antennaMast = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.22, 6), trimMat);
  antennaMast.position.set(-0.42, 1.93, 0.57);
  antennaMast.rotation.x = -0.45;
  fallbackGroup.add(antennaBase, antennaMast);

  ([-1, 1] as const).forEach((side) => {
    const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.66), glassMat);
    frontWin.position.set(side * 0.825, 1.42, 0.62);
    const rearWin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.6), glassMat);
    rearWin.position.set(side * 0.825, 1.42, -0.1);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.08), trimMat);
    bPillar.position.set(side * 0.822, 1.42, 0.25);

    [0.36, -0.34].forEach((hz) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.14), trimMat);
      handle.position.set(side * 0.895, 1.0, hz);
      fallbackGroup.add(handle);
    });

    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.06), trimMat);
    mirrorStem.position.set(side * 0.88, 1.15, 0.92);
    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.12), trimMat);
    mirrorHead.position.set(side * 0.96, 1.17, 0.92);
    fallbackGroup.add(frontWin, rearWin, bPillar, mirrorStem, mirrorHead);
  });

  // 4. Sculpted Contoured Fiberglass Prisoner Transporter Canopy + Internal Holding Bay Cage
  const canopy = new THREE.Mesh(getHiluxCanopyGeometry(), whitePaintMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  fallbackGroup.add(canopy);

  const canopyWinShape = makeRoundedRectShape(1.36, 0.44, 0.09);
  const canopyWinGeo = new THREE.ShapeGeometry(canopyWinShape);
  const canopyFrameShape = makeRoundedRectShape(1.42, 0.49, 0.1);
  const canopyFrameGeo = new THREE.ShapeGeometry(canopyFrameShape);

  ([-1, 1] as const).forEach((side) => {
    const frame = new THREE.Mesh(canopyFrameGeo, trimMat);
    frame.position.set(side * 0.868, 1.46, -1.52);
    frame.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;

    const win = new THREE.Mesh(canopyWinGeo, glassMat);
    win.position.set(side * 0.873, 1.46, -1.52);
    win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;

    const splitBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.44, 0.035), trimMat);
    splitBar.position.set(side * 0.875, 1.46, -1.56);
    fallbackGroup.add(frame, win, splitBar);

    // Steel security bars & interior wooden/steel prisoner bench inside holding bay
    for (let bz = -2.02; bz <= -1.04; bz += 0.24) {
      const cageBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), grilleMat);
      cageBar.position.set(side * 0.78, 1.46, bz);
      fallbackGroup.add(cageBar);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 1.42), grilleMat);
    bench.position.set(side * 0.52, 1.18, -1.52);
    fallbackGroup.add(bench);
  });

  // Rear canopy holding bay partition grille & rear door mesh
  for (let gx = -0.5; gx <= 0.5; gx += 0.2) {
    const rearGrilleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 6), grilleMat);
    rearGrilleBar.position.set(gx, 1.46, -2.35);
    fallbackGroup.add(rearGrilleBar);
  }

  const canopyRearWin = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.42, 0.03), glassMat);
  canopyRearWin.position.set(0, 1.46, -2.44);
  canopyRearWin.rotation.x = 0.2;
  const canopyRoofHandle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.05), chromeMat);
  canopyRoofHandle.position.set(0, 1.88, -2.14);
  fallbackGroup.add(canopyRearWin, canopyRoofHandle);

  // 5. Crisp SAPS / Metro Yellow-Blue-Yellow Side Livery + SAPS Star + Bold Lower Door "SAPS"
  ([-1, 1] as const).forEach((side) => {
    const liveryPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(4.78, 0.78),
      side > 0 ? rightLiveryMat : leftLiveryMat
    );
    liveryPanel.position.set(side * 0.902, 0.73, -0.03);
    liveryPanel.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    fallbackGroup.add(liveryPanel);
  });

  // 6. Dual Red/Blue Rooftop AND Prisoner Canopy Emergency Lightbars (active during patrols, roadblocks & chases)
  const makeLightbarMat = (colHex: number, emHex: number) =>
    new THREE.MeshPhysicalMaterial({
      color: colHex,
      emissive: emHex,
      emissiveIntensity: 1.5,
      roughness: 0.12,
      transparent: true,
      opacity: 0.92,
    });

  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.22), trimMat);
  barBase.position.set(0, 1.82, -0.14);
  const centerPod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.21), chromeMat);
  centerPod.position.set(0, 1.86, -0.14);
  const lightRed = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.2), makeLightbarMat(0xef4444, 0xef4444));
  lightRed.position.set(-0.34, 1.86, -0.14);
  const lightBlue = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.2), makeLightbarMat(0x38bdf8, 0x2563eb));
  lightBlue.position.set(0.34, 1.86, -0.14);
  g.add(barBase, centerPod, lightRed, lightBlue);

  // Secondary Canopy Roof Beacon Bar (rear prisoner holding bay flashers)
  const canopyBarBase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.18), trimMat);
  canopyBarBase.position.set(0, 1.86, -2.14);
  const canopyLightRed = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.16), makeLightbarMat(0xef4444, 0xef4444));
  canopyLightRed.position.set(-0.28, 1.9, -2.14);
  const canopyLightBlue = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.16), makeLightbarMat(0x38bdf8, 0x2563eb));
  canopyLightBlue.position.set(0.28, 1.9, -2.14);
  g.add(canopyBarBase, canopyLightRed, canopyLightBlue);

  // 7. Authentic Silver 16-Hole Stamped Steel Hilux Wheels
  const wheels: THREE.Group[] = [];
  ([
    [-0.82, 0.36, 1.56, -1],
    [0.82, 0.36, 1.56, 1],
    [-0.82, 0.36, -1.52, -1],
    [0.82, 0.36, -1.52, 1],
  ] as [number, number, number, -1 | 1][]).forEach(([wx, wy, wz, side]) => {
    const w = createDetailedTaxiWheel(0.36, 0.24, 0xcbd5e1, side, 'steelie', wheelDetail);
    w.position.set(wx, wy, wz);
    fallbackGroup.add(w);
    wheels.push(w);
  });

  // Load /Saps_Hilux-Update3.glb (5.33m, y=0, +Z forward) for SAPS patrols, roadblocks & pursuit units
  if (!isMetro) {
    const attachSapsGlb = (raw: THREE.Group) => {
      const normalized = buildNormalizedSapsHilux(raw);
      g.add(normalized);
      fallbackGroup.visible = false;
    };
    const cachedRaw = rawGlbCache.get(SAPS_HILUX_GLB_PATH);
    if (cachedRaw) {
      attachSapsGlb(cachedRaw);
    } else {
      void loadRawGlbOnce(SAPS_HILUX_GLB_PATH).then((raw) => {
        if (raw) attachSapsGlb(raw);
      });
    }
  }

  addContactShadow(g, 2.38, 5.45);
  return {
    group: g,
    wheels,
    lightRed,
    lightBlue,
    redLights: [lightRed, canopyLightRed],
    blueLights: [lightBlue, canopyLightBlue],
  };
}

export function createSecuritySuv(wheelDetail: 'hero' | 'lod' = 'hero', skipHeavyGlb = false): EmergencyRig {
  const g = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  g.add(fallbackGroup);

  const orangeMat = new THREE.MeshPhysicalMaterial({
    map: makeStripeTexture('#f97316', '#0f172a', 'ARMED RESPONSE'),
    roughness: 0.28,
    clearcoat: 0.78,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.08, metalness: 0.65 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.76, 4.86), orangeMat);
  body.position.set(0, 0.74, 0);
  body.castShadow = true;
  const blackHood = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 1.32), blackMat);
  blackHood.position.set(0, 1.12, 1.72);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.66, 2.86), blackMat);
  cabin.position.set(0, 1.44, -0.35);
  cabin.castShadow = true;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.52, 2.9), glassMat);
  glass.position.copy(cabin.position);
  fallbackGroup.add(body, blackHood, cabin, glass);

  const wheels: THREE.Group[] = [];
  ([
    [-0.86, 0.36, 1.48, -1],
    [0.86, 0.36, 1.48, 1],
    [-0.86, 0.36, -1.48, -1],
    [0.86, 0.36, -1.48, 1],
  ] as [number, number, number, -1 | 1][]).forEach(([wx, wy, wz, side]) => {
    const wh = createDetailedTaxiWheel(0.36, 0.24, 0x334155, side, 'alloy', wheelDetail);
    wh.position.set(wx, wy, wz);
    fallbackGroup.add(wh);
    wheels.push(wh);
  });

  // Orange & Amber/Red Armed Response Strobe Lightbar
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 0.22), blackMat);
  barBase.position.set(0, 1.88, 0.25);
  const lightRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.12, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 1.8 })
  );
  lightRed.position.set(-0.32, 1.94, 0.25);
  const lightBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.12, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 1.8 })
  );
  lightBlue.position.set(0.32, 1.94, 0.25);
  g.add(barBase, lightRed, lightBlue);

  if (!skipHeavyGlb) {
    void loadGlbNormalized(EVEREST_GLB_PATH, 4.92).then((model) => {
      if (model) {
        g.add(model);
        fallbackGroup.visible = false;
      }
    });
  }

  addContactShadow(g, 2.35, 5.15);
  return { group: g, wheels, lightRed, lightBlue };
}

export function createMetroAmbulance(wheelDetail: 'hero' | 'lod' = 'hero', skipHeavyGlb = false): EmergencyRig {
  const g = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  g.add(fallbackGroup);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: makeStripeTexture('#f8fafc', '#dc2626', 'WC EMS 10177'),
    roughness: 0.28,
    clearcoat: 0.75,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.82, 5.4), bodyMat);
  box.position.set(0, 1.24, 0);
  box.castShadow = true;
  fallbackGroup.add(box);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 0.68, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6 })
  );
  windshield.position.set(0, 1.54, 2.68);
  windshield.rotation.x = -0.25;
  fallbackGroup.add(windshield);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.26, 0.24), trimMat);
  bumper.position.set(0, 0.42, 2.74);
  fallbackGroup.add(bumper);

  const lightRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.14, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 })
  );
  lightRed.position.set(-0.42, 2.22, 2.1);

  const lightBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.14, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.8 })
  );
  lightBlue.position.set(0.42, 2.22, 2.1);
  g.add(lightRed, lightBlue);

  const wheels: THREE.Group[] = [];
  ([
    [-0.95, 0.36, 1.65, -1],
    [0.95, 0.36, 1.65, 1],
    [-0.95, 0.36, -1.65, -1],
    [0.95, 0.36, -1.65, 1],
  ] as [number, number, number, -1 | 1][]).forEach(([wx, wy, wz, side]) => {
    const w = createDetailedTaxiWheel(0.36, 0.24, 0xcbd5e1, side, 'alloy', wheelDetail);
    w.position.set(wx, wy, wz);
    fallbackGroup.add(w);
    wheels.push(w);
  });

  if (!skipHeavyGlb) {
    void loadGlbNormalized(AMBULANCE_GLB_PATH, 5.4).then((model) => {
      if (model) {
        g.add(model);
        fallbackGroup.visible = false;
      }
    });
  }

  addContactShadow(g, 2.6, 5.8);
  return { group: g, wheels, lightRed, lightBlue };
}

export function createCivilianVehicle(
  kind: 'sedan' | 'bakkie' | 'rival-taxi' | 'suv' | 'security' | string = 'sedan',
  colorHex = '#f8fafc',
  wheelDetail: 'hero' | 'lod' = 'lod'
): { group: THREE.Group; wheels: THREE.Group[] } {
  const g = new THREE.Group();
  const isTaxi = kind === 'rival-taxi' || kind === 'minibus' || kind === 'taxi';
  const isSecuritySuv = kind === 'security' || kind === 'suv';
  const isBakkie = kind === 'bakkie';

  if (isTaxi) {
    // All AI commuter minibus taxis & rank minibuses reuse /toyota_hiace_passenger_van_l2h3_glx_2020.glb
    const glxBody = buildQuantumGlx2020Container(colorHex, '#f59e0b');
    g.add(glxBody);
    const wheels: THREE.Group[] = [];
    ([
      [-0.822, 0.368, 1.836, -1],
      [0.822, 0.368, 1.836, 1],
      [-0.822, 0.368, -1.93, -1],
      [0.822, 0.368, -1.93, 1],
    ] as [number, number, number, -1 | 1][]).forEach(([wx, wy, wz, side]) => {
      const wh = createDetailedTaxiWheel(0.368, 0.235, 0xf8fafc, side, 'alloy', wheelDetail);
      wh.position.set(wx, wy, wz);
      g.add(wh);
      wheels.push(wh);
    });
    addContactShadow(g, 2.55, 5.7);
    return { group: g, wheels };
  }

  if (isSecuritySuv) {
    const sec = createSecuritySuv(wheelDetail);
    return { group: sec.group, wheels: sec.wheels };
  }

  const w = isBakkie ? 1.84 : 1.76;
  const h = isBakkie ? 0.66 : 0.64;
  const len = isBakkie ? 4.86 : 4.28;

  const bodyMat = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.32, clearcoat: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), bodyMat);
  body.position.set(0, 0.68, 0);
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.88, 0.56, isBakkie ? 1.65 : 2.1),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34 })
  );
  cabin.position.set(0, 1.28, isBakkie ? 0.36 : -0.15);
  cabin.castShadow = true;
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.82, 0.46, isBakkie ? 1.7 : 2.16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.55 })
  );
  glass.position.copy(cabin.position);
  g.add(cabin, glass);

  if (isBakkie) {
    const bedWall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.16, 1.85), trimMat);
    bedWall.position.set(0, 1.02, -1.42);
    g.add(bedWall);
  }

  const wheels: THREE.Group[] = [];
  ([
    [-w * 0.46, 0.32, len * 0.3, -1],
    [w * 0.46, 0.32, len * 0.3, 1],
    [-w * 0.46, 0.32, -len * 0.3, -1],
    [w * 0.46, 0.32, -len * 0.3, 1],
  ] as [number, number, number, -1 | 1][]).forEach(([wx, wy, wz, side]) => {
    const wh = createDetailedTaxiWheel(0.32, 0.2, 0x94a3b8, side, 'alloy', wheelDetail);
    wh.position.set(wx, wy, wz);
    g.add(wh);
    wheels.push(wh);
  });

  addContactShadow(g, 2.25, len + 0.35);
  return { group: g, wheels };
}

// --- Shared Low-Poly Geometries & Cached Materials for Mobile-Fast Articulated Humans ---
interface SharedHumanGeos {
  pelvis: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  vestStripe: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  brow: THREE.BufferGeometry;
  nose: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
  shoe: THREE.BufferGeometry;
  afro: THREE.BufferGeometry;
  fade: THREE.BufferGeometry;
  braidCrown: THREE.BufferGeometry;
  braidBun: THREE.BufferGeometry;
  beanie: THREE.BufferGeometry;
  capCrown: THREE.BufferGeometry;
  capBrim: THREE.BufferGeometry;
  capBadge: THREE.BufferGeometry;
}

let sharedHumanGeos: SharedHumanGeos | null = null;
function tagSharedGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.userData = { ...(geo.userData || {}), sharedPool: true };
  return geo;
}

function getSharedHumanGeometries(): SharedHumanGeos {
  if (sharedHumanGeos) return sharedHumanGeos;
  sharedHumanGeos = {
    pelvis: tagSharedGeo(new THREE.BoxGeometry(0.32, 0.14, 0.19)),
    torso: tagSharedGeo(new THREE.BoxGeometry(0.36, 0.41, 0.2)),
    vestStripe: tagSharedGeo(new THREE.BoxGeometry(0.375, 0.08, 0.212)),
    neck: tagSharedGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.1, 7)),
    head: tagSharedGeo(new THREE.SphereGeometry(0.125, 10, 9)),
    eye: tagSharedGeo(new THREE.BoxGeometry(0.022, 0.016, 0.016)),
    brow: tagSharedGeo(new THREE.BoxGeometry(0.032, 0.01, 0.018)),
    nose: tagSharedGeo(new THREE.BoxGeometry(0.022, 0.032, 0.028)),
    mouth: tagSharedGeo(new THREE.BoxGeometry(0.044, 0.012, 0.014)),
    ear: tagSharedGeo(new THREE.BoxGeometry(0.02, 0.038, 0.026)),
    upperArm: tagSharedGeo(new THREE.BoxGeometry(0.092, 0.23, 0.092)),
    forearm: tagSharedGeo(new THREE.BoxGeometry(0.076, 0.22, 0.076)),
    hand: tagSharedGeo(new THREE.SphereGeometry(0.042, 6, 6)),
    thigh: tagSharedGeo(new THREE.BoxGeometry(0.128, 0.4, 0.138)),
    shin: tagSharedGeo(new THREE.BoxGeometry(0.106, 0.39, 0.114)),
    shoe: tagSharedGeo(new THREE.BoxGeometry(0.12, 0.07, 0.2)),
    afro: tagSharedGeo(new THREE.SphereGeometry(0.148, 9, 8)),
    fade: tagSharedGeo(new THREE.CylinderGeometry(0.112, 0.106, 0.085, 9)),
    braidCrown: tagSharedGeo(new THREE.SphereGeometry(0.132, 8, 7)),
    braidBun: tagSharedGeo(new THREE.SphereGeometry(0.068, 7, 6)),
    beanie: tagSharedGeo(new THREE.SphereGeometry(0.134, 9, 7)),
    capCrown: tagSharedGeo(new THREE.CylinderGeometry(0.122, 0.132, 0.09, 10)),
    capBrim: tagSharedGeo(new THREE.BoxGeometry(0.22, 0.022, 0.135)),
    capBadge: tagSharedGeo(new THREE.BoxGeometry(0.034, 0.034, 0.018)),
  };
  return sharedHumanGeos;
}

const humanMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getCachedHumanMat(
  colorHex: number,
  roughness = 0.78,
  metalness = 0.04,
  emissiveHex = 0,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const key = `${colorHex}_${roughness}_${metalness}_${emissiveHex}_${emissiveIntensity}`;
  const existing = humanMatCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
    emissive: emissiveHex,
    emissiveIntensity,
  });
  mat.userData = { ...(mat.userData || {}), sharedPool: true };
  humanMatCache.set(key, mat);
  return mat;
}

const SA_SKIN_TONES = [0x4a2c1a, 0x6b3f24, 0x8d5534, 0xb57c52, 0xd4a17a, 0xe8bfa0];
const SA_HAIR_COLORS = [0x09090b, 0x18181b, 0x271c15, 0x3f2314];
const SA_BEANIE_COLORS = [0xeab308, 0xdc2626, 0x15803d, 0x1e293b, 0x0284c7];

export type HumanRole = 'civilian' | 'saps' | 'driver';
export type HumanHairStyle = 'afro' | 'fade' | 'braids' | 'beanie' | 'cap' | 'saps-cap';

export function createPedestrian(
  shirtColor = 0xf59e0b,
  pantsColor = 0x1e293b,
  options?: { role?: HumanRole; seed?: number; hairStyle?: HumanHairStyle }
): PedestrianRig {
  const seed = options?.seed ?? Math.abs(shirtColor + pantsColor) % 97;
  const role: HumanRole = options?.role ?? 'civilian';
  const geos = getSharedHumanGeometries();

  const skinHex = SA_SKIN_TONES[seed % SA_SKIN_TONES.length];
  const hairHex = SA_HAIR_COLORS[seed % SA_HAIR_COLORS.length];
  const resolvedShirtHex = role === 'saps' ? 0x1e3a8a : shirtColor;
  const resolvedPantsHex = role === 'saps' ? 0x0f172a : pantsColor;

  const skinMat = getCachedHumanMat(skinHex, 0.72);
  const hairMat = getCachedHumanMat(hairHex, 0.9);
  const eyeMat = getCachedHumanMat(0x09090b, 0.35);
  const shirtMat = getCachedHumanMat(resolvedShirtHex, 0.82);
  const pantsMat = getCachedHumanMat(resolvedPantsHex, 0.85);
  const shoeMat = getCachedHumanMat(role === 'saps' ? 0x020617 : seed % 2 === 0 ? 0x18181b : 0xf1f5f9, 0.72);

  const styles: HumanHairStyle[] = ['afro', 'fade', 'braids', 'beanie', 'cap'];
  const hairStyle: HumanHairStyle =
    options?.hairStyle ?? (role === 'saps' ? 'saps-cap' : styles[seed % styles.length]);

  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Torso group pivoted at hip height (y = 0.84)
  const torso = new THREE.Group();
  torso.position.set(0, 0.84, 0);
  bodyRoot.add(torso);

  const pelvis = new THREE.Mesh(geos.pelvis, pantsMat);
  pelvis.position.y = 0.06;
  const chest = new THREE.Mesh(geos.torso, shirtMat);
  chest.position.y = 0.31;
  chest.castShadow = true;
  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.y = 0.55;
  torso.add(pelvis, chest, neck);

  if (role === 'saps') {
    const vestMat = getCachedHumanMat(0xa3e635, 0.45, 0.05, 0x84cc16, 0.25);
    const vestStripe = new THREE.Mesh(geos.vestStripe, vestMat);
    vestStripe.position.y = 0.26;
    const badge = new THREE.Mesh(geos.capBadge, getCachedHumanMat(0xfacc15, 0.25, 0.75));
    badge.position.set(0.09, 0.39, 0.105);
    torso.add(vestStripe, badge);
  }

  // Head + Facial Features + Hairstyles
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  torso.add(head);

  const cranium = new THREE.Mesh(geos.head, skinMat);
  cranium.scale.set(0.92, 1.08, 0.96);
  cranium.castShadow = true;

  const eyeL = new THREE.Mesh(geos.eye, eyeMat);
  eyeL.position.set(-0.042, 0.02, 0.112);
  const eyeR = new THREE.Mesh(geos.eye, eyeMat);
  eyeR.position.set(0.042, 0.02, 0.112);
  const browL = new THREE.Mesh(geos.brow, hairMat);
  browL.position.set(-0.042, 0.042, 0.112);
  const browR = new THREE.Mesh(geos.brow, hairMat);
  browR.position.set(0.042, 0.042, 0.112);
  const nose = new THREE.Mesh(geos.nose, skinMat);
  nose.position.set(0, -0.008, 0.125);
  const mouth = new THREE.Mesh(geos.mouth, hairMat);
  mouth.position.set(0, -0.052, 0.114);
  const earL = new THREE.Mesh(geos.ear, skinMat);
  earL.position.set(-0.116, 0.0, -0.005);
  const earR = new THREE.Mesh(geos.ear, skinMat);
  earR.position.set(0.116, 0.0, -0.005);
  head.add(cranium, eyeL, eyeR, browL, browR, nose, mouth, earL, earR);

  if (hairStyle === 'afro') {
    const afro = new THREE.Mesh(geos.afro, hairMat);
    afro.position.set(0, 0.052, -0.015);
    head.add(afro);
  } else if (hairStyle === 'fade') {
    const fade = new THREE.Mesh(geos.fade, hairMat);
    fade.position.set(0, 0.095, -0.008);
    head.add(fade);
  } else if (hairStyle === 'braids') {
    const crown = new THREE.Mesh(geos.braidCrown, hairMat);
    crown.position.set(0, 0.036, -0.015);
    const bun = new THREE.Mesh(geos.braidBun, hairMat);
    bun.position.set(0, 0.03, -0.145);
    head.add(crown, bun);
  } else if (hairStyle === 'beanie') {
    const beanie = new THREE.Mesh(geos.beanie, getCachedHumanMat(SA_BEANIE_COLORS[seed % SA_BEANIE_COLORS.length], 0.85));
    beanie.scale.set(0.95, 0.85, 0.98);
    beanie.position.set(0, 0.065, -0.008);
    head.add(beanie);
  } else if (hairStyle === 'cap') {
    const capCol = SA_BEANIE_COLORS[(seed + 2) % SA_BEANIE_COLORS.length];
    const capMat = getCachedHumanMat(capCol, 0.78);
    const capCrown = new THREE.Mesh(geos.capCrown, capMat);
    capCrown.position.y = 0.08;
    const capBrim = new THREE.Mesh(geos.capBrim, capMat);
    capBrim.position.set(0, 0.056, 0.118);
    head.add(capCrown, capBrim);
  } else if (hairStyle === 'saps-cap') {
    const capNavy = getCachedHumanMat(0x1e3a8a, 0.65);
    const visorBlack = getCachedHumanMat(0x020617, 0.35);
    const goldMat = getCachedHumanMat(0xfacc15, 0.25, 0.75);
    const capCrown = new THREE.Mesh(geos.capCrown, capNavy);
    capCrown.position.y = 0.082;
    const capBrim = new THREE.Mesh(geos.capBrim, visorBlack);
    capBrim.position.set(0, 0.055, 0.12);
    const badge = new THREE.Mesh(geos.capBadge, goldMat);
    badge.position.set(0, 0.09, 0.13);
    head.add(capCrown, capBrim, badge);
  }

  // Hierarchical Articulated Arms (Shoulder -> Elbow)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.49, 0);
    const upper = new THREE.Mesh(geos.upperArm, shirtMat);
    upper.position.y = -0.11;
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.22, 0);
    const forearm = new THREE.Mesh(geos.forearm, skinMat);
    forearm.position.y = -0.11;
    const hand = new THREE.Mesh(geos.hand, skinMat);
    hand.position.y = -0.22;
    elbow.add(forearm, hand);
    shoulder.add(upper, elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArmRig = buildArm(-1);
  const rightArmRig = buildArm(1);

  // Hierarchical Articulated Legs (Hip -> Knee -> Shoe)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, 0.84, 0);
    const thigh = new THREE.Mesh(geos.thigh, pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    const shin = new THREE.Mesh(geos.shin, pantsMat);
    shin.position.y = -0.19;
    const shoe = new THREE.Mesh(geos.shoe, shoeMat);
    shoe.position.set(0, -0.415, 0.035);
    knee.add(shin, shoe);
    hip.add(thigh, knee);
    bodyRoot.add(hip);
    return { hip, knee };
  };
  const leftLegRig = buildLeg(-1);
  const rightLegRig = buildLeg(1);

  return {
    group,
    bodyRoot,
    torso,
    head,
    rightShoulder: rightArmRig.shoulder,
    rightElbow: rightArmRig.elbow,
    leftShoulder: leftArmRig.shoulder,
    leftElbow: leftArmRig.elbow,
    rightHip: rightLegRig.hip,
    rightKnee: rightLegRig.knee,
    leftHip: leftLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightArm: rightArmRig.shoulder,
    leftArm: leftArmRig.shoulder,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
  };
}

export function animateHumanWalk(rig: PedestrianRig, phase: number, speedFactor = 1) {
  const amp = THREE.MathUtils.clamp(speedFactor, 0, 1.3);
  const s = Math.sin(phase);
  const c = Math.cos(phase);

  rig.bodyRoot.position.y = Math.abs(s) * 0.032 * amp;
  rig.torso.rotation.x = 0.06 * amp;
  rig.torso.rotation.y = s * 0.07 * amp;
  rig.head.rotation.x = 0;

  // Opposite hip & shoulder stride
  rig.leftHip.rotation.x = s * 0.56 * amp;
  rig.rightHip.rotation.x = -s * 0.56 * amp;
  // Positive X rotation folds shin backward realistically during foot clearance
  rig.leftKnee.rotation.x = Math.max(0.06, (-c * 0.68 + 0.22) * amp);
  rig.rightKnee.rotation.x = Math.max(0.06, (c * 0.68 + 0.22) * amp);

  rig.leftShoulder.rotation.z = 0.06;
  rig.rightShoulder.rotation.z = -0.06;
  rig.leftShoulder.rotation.x = -s * 0.48 * amp;
  rig.rightShoulder.rotation.x = s * 0.48 * amp;
  // Negative X rotation bends forearm forward/up at the elbow
  rig.leftElbow.rotation.x = -(0.22 + Math.max(0, -s) * 0.42) * amp;
  rig.rightElbow.rotation.x = -(0.22 + Math.max(0, s) * 0.42) * amp;
}

export function animateHumanWave(rig: PedestrianRig, elapsed: number, phaseOffset = 0) {
  const w = Math.sin(elapsed * 8.5 + phaseOffset);
  rig.bodyRoot.position.y = 0;
  rig.torso.rotation.x = 0.03;
  rig.torso.rotation.y = Math.sin(elapsed * 2 + phaseOffset) * 0.05;
  rig.head.rotation.x = 0;

  rig.leftHip.rotation.x = 0;
  rig.rightHip.rotation.x = 0;
  rig.leftKnee.rotation.x = 0.05;
  rig.rightKnee.rotation.x = 0.05;

  rig.leftShoulder.rotation.set(0.04, 0, 0.08);
  rig.leftElbow.rotation.set(-0.22, 0, 0);

  // Raise right arm & articulate forearm at elbow to hail taxi
  rig.rightShoulder.rotation.set(-0.28, 0, -2.25 + w * 0.24);
  rig.rightElbow.rotation.set(-0.48 - w * 0.4, 0, -0.3 + w * 0.26);
}

export function resetHumanPose(rig: PedestrianRig, dt: number) {
  const damp = 10;
  rig.bodyRoot.position.y = THREE.MathUtils.damp(rig.bodyRoot.position.y, 0, damp, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0, damp, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, damp, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0, damp, dt);

  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, 0, damp, dt);
  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, 0, damp, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0, damp, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0, damp, dt);

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, 0, damp, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, 0.05, damp, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.15, damp, dt);

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, 0, damp, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, -0.05, damp, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.15, damp, dt);
  rig.rightElbow.rotation.z = THREE.MathUtils.damp(rig.rightElbow.rotation.z, 0, damp, dt);
}

export function createCapeTownProp(kind: Exclude<CustomPropKind, 'glb'>): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'rank_shelter') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.42 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 3.6), concreteMat);
    pad.position.set(0, 0.11, 1.4);
    pad.receiveShadow = true;
    g.add(pad);

    [-4.6, 0, 4.6].forEach((px) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.7, 0.24), steelMat);
      col.position.set(px, 1.95, 2.3);
      col.castShadow = true;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 4.2), steelMat);
      brace.position.set(px, 3.75, 0.9);
      g.add(col, brace);
    });

    const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 5.2), roofMat);
    roof.position.set(0, 3.92, 0.9);
    roof.rotation.x = 0.06;
    roof.castShadow = true;
    g.add(roof);

    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(12.24, 0.24, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    fascia.position.set(0, 3.96, -1.65);
    g.add(fascia);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.9, 0.18),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#0f172a', '#facc15', ['TAXI RANK', 'SHELTER BAY']), roughness: 0.4 })
    );
    sign.position.set(0, 4.6, -1.65);
    g.add(sign);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.52), benchMat);
    bench.position.set(-2.2, 0.65, 1.6);
    const bench2 = bench.clone();
    bench2.position.x = 2.2;
    g.add(bench, bench2);
    return g;
  }

  if (kind === 'palm') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72, side: THREE.DoubleSide });
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 - s * 0.025, 0.28 - s * 0.025, 1.15, 8),
        trunkMat
      );
      seg.position.set(Math.sin(s * 0.35) * 0.14, 0.55 + s * 1.08, 0);
      seg.rotation.z = -0.05 * s;
      seg.castShadow = true;
      g.add(seg);
    }
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.35, 5), leafMat);
      frond.position.set(Math.cos(a) * 1.15, 5.75, Math.sin(a) * 1.15);
      frond.rotation.z = Math.cos(a) * -1.15;
      frond.rotation.x = Math.sin(a) * 1.15;
      frond.castShadow = true;
      g.add(frond);
    }
    return g;
  }

  if (kind === 'streetlight') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.32 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 8), poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.1), poleMat);
    arm.position.set(0.8, 6.1, 0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.28), poleMat);
    housing.position.set(1.55, 6.08, 0);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.8 })
    );
    bulb.position.set(1.55, 6.0, 0);
    g.add(pole, arm, housing, bulb);
    return g;
  }

  if (kind === 'tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.36, 2.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    const crown1 = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 2.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 })
    );
    crown1.position.y = 3.1;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 2.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.82 })
    );
    crown2.position.y = 4.3;
    crown2.castShadow = true;
    g.add(trunk, crown1, crown2);
    return g;
  }

  if (kind === 'braai') {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.92, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.5 })
    );
    drum.position.y = 0.46;
    drum.castShadow = true;
    const coals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 })
    );
    coals.position.y = 0.92;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })
    );
    pole.position.set(1.0, 1.3, 0);
    const umbrella = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7, side: THREE.DoubleSide })
    );
    umbrella.position.set(1.0, 2.6, 0);
    umbrella.castShadow = true;
    g.add(drum, coals, pole, umbrella);
    return g;
  }

  if (kind === 'spaza') {
    const container = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.5, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.25 })
    );
    container.position.y = 1.25;
    container.castShadow = true;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.14, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
    );
    awning.position.set(0, 2.1, 1.35);
    awning.rotation.x = 0.25;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.68, 0.08),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#0f172a', '#facc15', ['SPAZA SHOP', 'AIRTIME & ICE']) })
    );
    sign.position.set(0, 2.65, 1.12);
    g.add(container, awning, sign);
    return g;
  }

  if (kind === 'ramp') {
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.35, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 })
    );
    ramp.position.y = 0.17;
    ramp.castShadow = true;
    g.add(ramp);
    return g;
  }

  const barrier = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.85, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  );
  barrier.position.y = 0.42;
  barrier.castShadow = true;
  const coneL = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.65, 10),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.3 })
  );
  coneL.position.set(-1.55, 0.32, 0);
  const coneR = coneL.clone();
  coneR.position.set(1.55, 0.32, 0);
  g.add(barrier, coneL, coneR);
  return g;
}
