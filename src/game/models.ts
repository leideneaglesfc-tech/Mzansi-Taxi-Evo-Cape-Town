import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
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

// --- GLB Model Cache & Auto-Scaler ---
dracoLoader.setDecoderPath('https://gstatic.com');
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://gstatic.com');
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

  // Measure bounding box to center X/Z, rest wheels at Y = 0, and scale to real-world meters
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // If the model was exported sideways (X longer than Z), rotate +90 deg so forward is +Z
  if (size.x > size.z * 1.15) {
    clone.rotation.y = Math.PI / 2;
    box.setFromObject(clone);
    box.getSize(size);
    box.getCenter(center);
  }

  const maxHoriz = Math.max(size.z, size.x, 0.001);
  const scale = targetLength / maxHoriz;
  clone.scale.setScalar(scale);

  // Recompute after scaling to place tires cleanly on Y = 0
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

// Preload all 5 GLB assets immediately when module loads
const MODEL_PATHS = {
  sesfikile: './Sesfikile-Updated3.glb',
  sapsGti: './Saps_GTI-Update5.glb',
  sapsHilux: './Saps_Hilux-Update3.glb',
  srgEverest: './SRG_security_Everest_2023.glb',
  fortuner: './2015_toyota_fortuner.glb',
};

void loadGlbNormalized(MODEL_PATHS.sesfikile, 4.85);
void loadGlbNormalized(MODEL_PATHS.sapsGti, 4.35);
void loadGlbNormalized(MODEL_PATHS.sapsHilux, 5.15);
void loadGlbNormalized(MODEL_PATHS.srgEverest, 4.92);
void loadGlbNormalized(MODEL_PATHS.fortuner, 4.82);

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

export function createDetailedTaxiWheel(
  radius = 0.34,
  width = 0.22,
  rimColor = 0xcbd5e1,
  side: -1 | 1 = 1
): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.24, metalness: 0.86 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.86, 18),
    rimMat
  );
  rimBarrel.rotation.z = Math.PI / 2;
  g.add(rimBarrel);

  const outerFace = side * (width * 0.48);
  const spokeGeo = new THREE.BoxGeometry(0.02, radius * 0.52, 0.04);
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.set(outerFace, Math.cos(a) * radius * 0.28, Math.sin(a) * radius * 0.28);
    spoke.rotation.x = a;
    g.add(spoke);
  }

  return g;
}

function applyTintToTaxiModel(model: THREE.Group, customColor?: string) {
  if (!customColor) return;
  const tint = new THREE.Color(customColor);
  model.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      const std = m as THREE.MeshStandardMaterial;
      if (std.color && std.color.r > 0.72 && std.color.g > 0.72 && std.color.b > 0.72) {
        const cloned = std.clone();
        cloned.color.copy(tint);
        mesh.material = cloned;
      }
    });
  });
}

export function createSesfikileTaxi(spec: TaxiModelSpec, upgrades: UpgradeState, _driverLabel?: string): TaxiRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainColor = upgrades.customColor || spec.baseColor;
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });

  // Load real Sesfikile-Updated3.glb
  void loadGlbNormalized(MODEL_PATHS.sesfikile, 4.85).then((model) => {
    if (!model) return;
    if (upgrades.customColor) {
      applyTintToTaxiModel(model, upgrades.customColor);
    }
    bodyGroup.add(model);
  });

  // Invisible functional rig nodes expected by App.tsx animations
  const slidingDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.9, 1.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  slidingDoor.position.set(-0.88, 1.05, 0.5);
  bodyGroup.add(slidingDoor);

  const makeWiper = (px: number) => {
    const mount = new THREE.Group();
    mount.position.set(px, 1.18, 2.08);
    mount.rotation.x = -0.28;
    const pivot = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.42, 0.015), trimMat);
    arm.position.set(0, 0.21, 0);
    pivot.add(arm);
    pivot.rotation.z = 0.85;
    mount.add(pivot);
    bodyGroup.add(mount);
    return pivot;
  };
  const wiperLeft = makeWiper(-0.38);
  const wiperRight = makeWiper(0.3);

  const headlights: THREE.Mesh[] = [];
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.85,
  });
  [-0.64, 0.64].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), hlMat.clone());
    hl.position.set(hx, 0.72, 2.36);
    bodyGroup.add(hl);
    headlights.push(hl);
  });

  const brakeLights: THREE.Mesh[] = [];
  const blMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
  });
  [-0.74, 0.74].forEach((bx) => {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.06), blMat.clone());
    bl.position.set(bx, 0.78, -2.38);
    bodyGroup.add(bl);
    brakeLights.push(bl);
  });

  let soundSpeakerGlow: THREE.Mesh | null = null;
  if (upgrades.soundLevel > 1) {
    soundSpeakerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.3, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35 * upgrades.soundLevel,
      })
    );
    soundSpeakerGlow.position.set(0, 0.95, -1.95);
    bodyGroup.add(soundSpeakerGlow);
  }

  // Interior Cockpit (RHD: driver on right x = +0.46)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.46, 1.18, 1.56);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.024, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 })
  );
  const wheelSpoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.032, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
  );
  steeringWheel.add(wheelRim, wheelSpoke);
  bodyGroup.add(steeringWheel);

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

  const gearStick = new THREE.Group();
  gearStick.position.set(0.14, 0.86, 1.62);
  const stickRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8), chromeMat);
  stickRod.position.y = 0.14;
  const stickKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
  );
  stickKnob.position.y = 0.28;
  gearStick.add(stickRod, stickKnob);
  bodyGroup.add(gearStick);

  const driverGroup = new THREE.Group();
  bodyGroup.add(driverGroup);

  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelCoords: [number, number, number, boolean][] = [
    [-0.78, 0.34, 1.34, true],
    [0.78, 0.34, 1.34, true],
    [-0.78, 0.34, -1.43, false],
    [0.78, 0.34, -1.43, false],
  ];

  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const w = new THREE.Group();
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
      new THREE.BoxGeometry(1.1, 0.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 })
    );
    bar.position.set(0, 2.12, 1.5);
    bodyGroup.add(bar);
  }

  void mainColor;
  addContactShadow(root, 2.6, 5.4);

  return {
    group: root,
    bodyGroup,
    hiaceBodyMesh: null,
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

let policeSpawnCounter = 0;

export function createPoliceVehicle(
  _agency: 'SAPS' | 'Metro Police',
  chassis: 'ford-ranger' | 'toyota-hilux' | 'suzuki-double-cab'
): EmergencyRig {
  const g = new THREE.Group();

  const useHilux = chassis === 'toyota-hilux' || policeSpawnCounter % 2 === 1;
  policeSpawnCounter++;

  const modelPath = useHilux ? MODEL_PATHS.sapsHilux : MODEL_PATHS.sapsGti;
  const targetLen = useHilux ? 5.15 : 4.35;
  const lightHeight = useHilux ? 1.92 : 1.56;

  void loadGlbNormalized(modelPath, targetLen).then((model) => {
    if (model) g.add(model);
  });

  const lightRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.11, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 })
  );
  lightRed.position.set(-0.28, lightHeight, 0.15);

  const lightBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.11, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.6 })
  );
  lightBlue.position.set(0.28, lightHeight, 0.15);

  g.add(lightRed, lightBlue);
  addContactShadow(g, 2.4, targetLen + 0.4);

  const wheels: THREE.Group[] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];

  return { group: g, wheels, lightRed, lightBlue };
}

let civilianSpawnCounter = 0;

export function createCivilianVehicle(
  kind: 'sedan' | 'bakkie' | 'rival-taxi' | 'suv' | string = 'sedan',
  _colorHex = '#f8fafc'
): { group: THREE.Group; wheels: THREE.Group[] } {
  const g = new THREE.Group();

  let modelPath = MODEL_PATHS.fortuner;
  let targetLen = 4.82;

  if (kind === 'rival-taxi' || kind === 'minibus' || kind === 'taxi') {
    modelPath = MODEL_PATHS.sesfikile;
    targetLen = 4.85;
  } else {
    const useEverest = kind === 'bakkie' || civilianSpawnCounter % 2 === 0;
    civilianSpawnCounter++;
    modelPath = useEverest ? MODEL_PATHS.srgEverest : MODEL_PATHS.fortuner;
    targetLen = useEverest ? 4.92 : 4.82;
  }

  void loadGlbNormalized(modelPath, targetLen).then((model) => {
    if (model) g.add(model);
  });

  addContactShadow(g, 2.4, targetLen + 0.35);

  const wheels: THREE.Group[] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];

  return { group: g, wheels };
}

// --- Realistic Multi-Part Human Characters ---
const SKIN_TONES = [0x8d5524, 0xc68642, 0x6b3e26, 0x52301e, 0xa86b3c, 0xd99b66];
const SHIRT_COLORS = [0x1d4ed8, 0xdc2626, 0xfacc15, 0x059669, 0xf8fafc, 0x7c3aed, 0xea580c, 0x0f172a];
const TROUSER_COLORS = [0x1e293b, 0x0f172a, 0x334155, 0x3f3f46, 0x1e3a8a, 0x78350f];

export function createPedestrian(seed = 0): PedestrianRig {
  const group = new THREE.Group();

  const skinColor = SKIN_TONES[Math.abs(seed) % SKIN_TONES.length];
  const shirtColor = SHIRT_COLORS[Math.abs(seed * 3 + 1) % SHIRT_COLORS.length];
  const pantsColor = TROUSER_COLORS[Math.abs(seed * 5 + 2) % TROUSER_COLORS.length];
  const hasHat = seed % 3 === 0;
  const hasBackpack = seed % 4 === 1;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68, metalness: 0.04 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.14, 0.18, 12), pantsMat);
  hips.position.y = 0.88;
  hips.scale.set(1.15, 1, 0.78);
  hips.castShadow = true;
  group.add(hips);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.145, 0.46, 14), shirtMat);
  torso.position.y = 1.18;
  torso.scale.set(1.18, 1, 0.74);
  torso.castShadow = true;
  group.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10), skinMat);
  neck.position.y = 1.44;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), skinMat);
  head.position.set(0, 1.56, 0.01);
  head.scale.set(0.92, 1.08, 0.98);
  head.castShadow = true;
  group.add(head);

  if (hasHat) {
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 })
    );
    capCrown.position.set(0, 1.58, 0.01);
    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.015, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 })
    );
    capBrim.position.set(0, 1.58, 0.09);
    capBrim.scale.set(0.85, 1, 0.8);
    group.add(capCrown, capBrim);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.117, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hair.position.set(0, 1.57, -0.005);
    hair.rotation.x = -0.25;
    group.add(hair);
  }

  if (hasBackpack) {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    pack.position.set(0, 1.18, -0.15);
    pack.castShadow = true;
    group.add(pack);
  }

  const buildArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.22, 1.36, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.24, 10), shirtMat);
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.24, 10), skinMat);
    forearm.position.y = -0.34;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), skinMat);
    hand.position.y = -0.47;

    armPivot.add(shoulder, upperArm, forearm, hand);
    group.add(armPivot);
    return armPivot;
  };

  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.095, 0.82, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.38, 10), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.38, 10), pantsMat);
    shin.position.y = -0.56;
    shin.castShadow = true;

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.07, 0.19), shoeMat);
    shoe.position.set(0, -0.78, 0.035);
    shoe.castShadow = true;

    legPivot.add(thigh, shin, shoe);
    group.add(legPivot);
    return legPivot;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const pedShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 16),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  pedShadow.rotation.x = -Math.PI / 2;
  pedShadow.position.y = 0.02;
  group.add(pedShadow);

  return { group, rightArm, leftArm, leftLeg, rightLeg };
}
