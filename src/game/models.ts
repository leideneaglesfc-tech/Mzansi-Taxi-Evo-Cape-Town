import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EMERGENCY_GLB_MODELS, TRAFFIC_GLB_MODELS } from './mapData';
import {
  CustomPropKind,
  DrivableVehicleKind,
  GlbVehicleRosterEntry,
  TaxiModelSpec,
  UpgradeState,
} from '../types/game';

export { EMERGENCY_GLB_MODELS, TRAFFIC_GLB_MODELS };

export type VehicleLightNode = THREE.Mesh | THREE.Sprite;

export interface CabinPassengerSlot {
  rig: PedestrianRig;
  seatPos: THREE.Vector3;
  poseVariant: number;
  phase: number;
  baseTorsoX: number;
  baseHeadX: number;
}

export interface TaxiRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  hiaceBodyMesh: THREE.Object3D | null;
  cabinInteriorGroup?: THREE.Group;
  cabinDriverRig?: PedestrianRig;
  cabinSlidingDoor?: THREE.Object3D;
  cabinPassengers?: CabinPassengerSlot[];
  slidingDoor: THREE.Object3D;
  doorwayStepwell?: THREE.Mesh;
  doorTargetLocal: THREE.Vector3;
  gaardjieRig?: PedestrianRig;
  gaardjieGroup?: THREE.Group;
  gaardjieTorso?: THREE.Group;
  gaardjieHead?: THREE.Group;
  gaardjieArm?: THREE.Group;
  gaardjieElbow?: THREE.Group;
  gaardjieLeftArm?: THREE.Group;
  gaardjieLeftElbow?: THREE.Group;
  steeringWheel: THREE.Group;
  speedNeedle: THREE.Mesh;
  rpmNeedle: THREE.Mesh;
  gearStick: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  headlights: VehicleLightNode[];
  headlightSpot: THREE.SpotLight;
  headlightBeams: THREE.Mesh[];
  brakeLights: VehicleLightNode[];
  indicatorLeft?: VehicleLightNode[];
  indicatorRight?: VehicleLightNode[];
  soundSpeakerGlow: THREE.Mesh | null;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  driverGroup: THREE.Group;
  cabinWeaponRack?: THREE.Group;
  cabinPistol?: THREE.Group;
  cabinRifle?: THREE.Group;
  lightRed?: VehicleLightNode;
  lightBlue?: VehicleLightNode;
  redLights?: VehicleLightNode[];
  blueLights?: VehicleLightNode[];
  glbPath?: string;
  targetLength?: number;
}

export interface EmergencyRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  lightRed?: VehicleLightNode;
  lightBlue?: VehicleLightNode;
  redLights?: VehicleLightNode[];
  blueLights?: VehicleLightNode[];
  glbPath?: string;
  targetLength?: number;
}

export type HumanGender = 'male' | 'female';
export type HumanAgeGroup = 'youth' | 'adult' | 'elder';
export type HumanBuild = 'slim' | 'average' | 'heavy';

export interface CharacterBoneRef {
  bone: THREE.Object3D;
  restLocalQuat: THREE.Quaternion;
  restRootQuat: THREE.Quaternion;
  restRootQuatInv: THREE.Quaternion;
  restLocalPos: THREE.Vector3;
}

export interface SkinnedHumanBinding {
  root: THREE.Group;
  normScale: number;
  hipsBaseY: number;
  armRestDropRad: number;
  hips?: CharacterBoneRef;
  spine?: CharacterBoneRef;
  spine1?: CharacterBoneRef;
  spine2?: CharacterBoneRef;
  neck?: CharacterBoneRef;
  head?: CharacterBoneRef;
  leftShoulder?: CharacterBoneRef;
  leftArm?: CharacterBoneRef;
  leftForeArm?: CharacterBoneRef;
  leftHand?: CharacterBoneRef;
  rightShoulder?: CharacterBoneRef;
  rightArm?: CharacterBoneRef;
  rightForeArm?: CharacterBoneRef;
  rightHand?: CharacterBoneRef;
  leftUpLeg?: CharacterBoneRef;
  leftLeg?: CharacterBoneRef;
  leftFoot?: CharacterBoneRef;
  rightUpLeg?: CharacterBoneRef;
  rightLeg?: CharacterBoneRef;
  rightFoot?: CharacterBoneRef;
  weaponMount?: THREE.Group;
  phoneMount?: THREE.Group;
  mixer?: THREE.AnimationMixer | null;
  clipActions?: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
  };
  activeAction?: THREE.AnimationAction | null;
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
  weaponPistol?: THREE.Group;
  weaponRifle?: THREE.Group;
  pendingRightHandProps?: THREE.Object3D[];
  gender?: HumanGender;
  ageGroup?: HumanAgeGroup;
  build?: HumanBuild;
  role?: HumanRole;
  mixer?: THREE.AnimationMixer | null;
  _skel?: SkinnedHumanBinding | null;
  _poseState?: {
    mode: 'idle' | 'walk' | 'sprint' | 'wave' | 'crouch' | 'aim' | 'seated' | 'climb' | 'gaardjie' | 'signal' | 'protest';
    seatedVariant?: number;
    hasPhone?: boolean;
    seatedSteer?: number;
    seatedPitch?: number;
    seatedRoll?: number;
    seatedHeadYaw?: number;
    seatedHeadPitch?: number;
    seatedRideBob?: number;
    weaponKind?: 'pistol' | 'rifle';
    aimMoving?: boolean;
    boarding?: boolean;
    calling?: boolean;
    guiding?: boolean;
    armsUp?: boolean;
    speedFactor?: number;
    phase: number;
    elapsed: number;
    climbProgress?: number;
  };
}

// --- GLB Model Cache, Fallback Loader & Auto-Normalizer (with Draco Support) ---
const GLTF_MAG_FILTERS: Record<number, THREE.MagnificationTextureFilter> = {
  9728: THREE.NearestFilter,
  9729: THREE.LinearFilter,
};

const GLTF_MIN_FILTERS: Record<number, THREE.MinificationTextureFilter> = {
  9728: THREE.NearestFilter,
  9729: THREE.LinearFilter,
  9984: THREE.NearestMipmapNearestFilter,
  9985: THREE.LinearMipmapNearestFilter,
  9986: THREE.NearestMipmapLinearFilter,
  9987: THREE.LinearMipmapLinearFilter,
};

const GLTF_WRAPPINGS: Record<number, THREE.Wrapping> = {
  33071: THREE.ClampToEdgeWrapping,
  33648: THREE.MirroredRepeatWrapping,
  10497: THREE.RepeatWrapping,
};

interface MinimalGltfTextureDef {
  name?: string;
  source?: number;
  sampler?: number;
}

interface MinimalGltfImageDef {
  name?: string;
  uri?: string;
  bufferView?: number;
  mimeType?: string;
  extras?: Record<string, unknown>;
}

interface MinimalGltfSamplerDef {
  magFilter?: number;
  minFilter?: number;
  wrapS?: number;
  wrapT?: number;
}

interface MinimalGltfParser {
  json: {
    textures?: MinimalGltfTextureDef[];
    images?: MinimalGltfImageDef[];
    samplers?: MinimalGltfSamplerDef[];
  };
  associations: Map<THREE.Object3D | THREE.Material | THREE.Texture, { textures?: number }>;
  getDependency: (type: 'bufferView', index: number) => Promise<ArrayBuffer | ArrayBufferView>;
}

function sniffRasterMimeType(bytes: Uint8Array, declared?: string): string | null {
  if (declared === 'image/ktx2' || declared === 'image/vnd-ms.dds' || declared === 'image/basis') {
    return null;
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  if (declared && declared.startsWith('image/')) {
    return declared;
  }
  return null;
}

function createFallbackWhiteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

function decodeImageBytesToCanvasTexture(
  bytes: Uint8Array,
  mimeType: string,
  maxDim = 1024
): Promise<THREE.Texture> {
  if (typeof Image === 'undefined' || typeof document === 'undefined' || typeof URL === 'undefined') {
    return Promise.resolve(new THREE.Texture());
  }
  return new Promise((resolve) => {
    const blob = new Blob([bytes as BlobPart], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      URL.revokeObjectURL(objectUrl);
      if (!w || !h) {
        resolve(createFallbackWhiteTexture());
        return;
      }
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const dw = Math.max(1, Math.round(w * scale));
      const dh = Math.max(1, Math.round(h * scale));
      try {
        const canvas = document.createElement('canvas');
        canvas.width = dw;
        canvas.height = dh;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, dw, dh);
          const tex = new THREE.CanvasTexture(canvas);
          tex.flipY = false;
          tex.needsUpdate = true;
          resolve(tex);
          return;
        }
      } catch {
        // Fall through to raw HTMLImageElement texture
      }
      const tex = new THREE.Texture(img);
      tex.flipY = false;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(createFallbackWhiteTexture());
    };
    img.src = objectUrl;
  });
}

function registerSafeEmbeddedTextureLoader(loader: GLTFLoader) {
  const sourceCaches = new WeakMap<object, Map<number, Promise<THREE.Texture>>>();
  const textureCaches = new WeakMap<object, Map<string, Promise<THREE.Texture>>>();

  loader.register((rawParser) => {
    const parser = rawParser as unknown as MinimalGltfParser;
    return {
      name: 'SAFE_EMBEDDED_TEXTURE_LOADER',
      loadTexture(textureIndex: number): Promise<THREE.Texture> | null {
        const textureDef = parser.json.textures?.[textureIndex];
        const sourceIndex = textureDef?.source;
        if (textureDef === undefined || sourceIndex === undefined) {
          return null;
        }
        const sourceDef = parser.json.images?.[sourceIndex];
        if (!sourceDef || sourceDef.bufferView === undefined) {
          // External URI textures stay on GLTFLoader's default path
          return null;
        }
        if (
          sourceDef.mimeType === 'image/ktx2' ||
          sourceDef.mimeType === 'image/vnd-ms.dds' ||
          sourceDef.mimeType === 'image/basis'
        ) {
          return null;
        }

        let texCache = textureCaches.get(parser);
        if (!texCache) {
          texCache = new Map();
          textureCaches.set(parser, texCache);
        }
        const cacheKey = `${sourceDef.bufferView}:${textureDef.sampler ?? 'default'}`;
        const existing = texCache.get(cacheKey);
        if (existing) {
          return existing;
        }

        let srcCache = sourceCaches.get(parser);
        if (!srcCache) {
          srcCache = new Map();
          sourceCaches.set(parser, srcCache);
        }

        let sourcePromise = srcCache.get(sourceIndex);
        if (!sourcePromise) {
          sourcePromise = parser
            .getDependency('bufferView', sourceDef.bufferView)
            .then(async (rawBuffer) => {
              const bytes =
                rawBuffer instanceof ArrayBuffer
                  ? new Uint8Array(rawBuffer)
                  : new Uint8Array(rawBuffer.buffer, rawBuffer.byteOffset, rawBuffer.byteLength);
              const mimeType = sniffRasterMimeType(bytes, sourceDef.mimeType);
              if (!mimeType) {
                return createFallbackWhiteTexture();
              }
              const tex = await decodeImageBytesToCanvasTexture(bytes, mimeType, 1024);
              tex.userData = { ...tex.userData, mimeType };
              return tex;
            })
            .catch(() => createFallbackWhiteTexture());
          srcCache.set(sourceIndex, sourcePromise);
        }

        const promise = sourcePromise
          .then((baseTexture) => {
            const texture = baseTexture.clone();
            texture.flipY = false;
            texture.name = textureDef.name || sourceDef.name || '';

            const sampler: MinimalGltfSamplerDef =
              (textureDef.sampler !== undefined ? parser.json.samplers?.[textureDef.sampler] : undefined) || {};

            texture.magFilter =
              (sampler.magFilter !== undefined ? GLTF_MAG_FILTERS[sampler.magFilter] : undefined) ?? THREE.LinearFilter;
            texture.minFilter =
              (sampler.minFilter !== undefined ? GLTF_MIN_FILTERS[sampler.minFilter] : undefined) ??
              THREE.LinearMipmapLinearFilter;
            texture.wrapS =
              (sampler.wrapS !== undefined ? GLTF_WRAPPINGS[sampler.wrapS] : undefined) ?? THREE.RepeatWrapping;
            texture.wrapT =
              (sampler.wrapT !== undefined ? GLTF_WRAPPINGS[sampler.wrapT] : undefined) ?? THREE.RepeatWrapping;
            texture.generateMipmaps =
              texture.minFilter !== THREE.NearestFilter && texture.minFilter !== THREE.LinearFilter;

            if (sourceDef.extras) {
              texture.userData = { ...texture.userData, ...sourceDef.extras };
            }
            if (baseTexture.userData?.mimeType) {
              texture.userData.mimeType = baseTexture.userData.mimeType;
            }
            texture.needsUpdate = true;

            parser.associations.set(texture, { textures: textureIndex });
            return texture;
          })
          .catch(() => createFallbackWhiteTexture());

        texCache.set(cacheKey, promise);
        return promise;
      },
    };
  });
}

const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
gltfLoader.setDRACOLoader(dracoLoader);
registerSafeEmbeddedTextureLoader(gltfLoader);

const RAW_BASE_URL = import.meta.env.BASE_URL || '/';
const ASSET_BASE_URL = RAW_BASE_URL.endsWith('/') ? RAW_BASE_URL : `${RAW_BASE_URL}/`;

const QUANTUM_GLX_2020_GLB_PATH = `${ASSET_BASE_URL}toyota_hiace_passenger_van_l2h3_glx_2020.glb`;
const QUANTUM_GLX_2020_TARGET_LENGTH = 5.38;
const TACTICAL_EVEREST_GLB_PATH = `${ASSET_BASE_URL}2018_ford_everestendeavour.glb`;
const TRT_TRAILBLAZER_GLB_PATH = `${ASSET_BASE_URL}2007_chevrolet_trailblazer.glb`;
const TRT_SUBURBAN_GLB_PATH = `${ASSET_BASE_URL}suburban_sheriff_cruiser.glb`;
const AMBULANCE_GLB_PATH = `${ASSET_BASE_URL}ambulance_with_interior.glb`;
const SAPS_HILUX_GLB_PATH = `${ASSET_BASE_URL}Saps_Hilux-Update3.glb`;
export const HUMAN_CHARACTER_GLB_PATH = `${ASSET_BASE_URL}human_character.glb`;
export const POLICE_CHARACTER_GLB_PATH = `${ASSET_BASE_URL}police_3d_model.glb`;

const rawGlbCache = new Map<string, THREE.Group>();
const rawGlbAnimationsCache = new Map<string, THREE.AnimationClip[]>();
const rawGlbPromises = new Map<string, Promise<THREE.Group | null>>();
const failedGlbPaths = new Set<string>();
const recessedMergedGeoCache = new Map<string, THREE.BufferGeometry>();

export type GlbDiagnosticStatus = 'loading' | 'loaded' | 'fallback' | 'error';

export interface GlbLoadDiagnostic {
  path: string;
  filename: string;
  url: string;
  label: string;
  status: GlbDiagnosticStatus;
  fallbackUsed?: string;
  error?: string;
  meshCount?: number;
  sizeM?: string;
}

const glbDiagnostics = new Map<string, GlbLoadDiagnostic>();
const glbDiagListeners = new Set<(items: GlbLoadDiagnostic[]) => void>();
let glbDiagEmitTimer: number | null = null;

function filenameFromPath(path: string): string {
  const clean = path.split('?')[0].split('#')[0];
  const last = clean.split('/').pop() || clean;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/**
 * Resolves a public/ .glb or .obj asset path using import.meta.env.BASE_URL so assets load
 * properly both at root and under GitHub Pages subpaths (/Mzansi-Taxi-Evo-Cape-Town/).
 * Idempotent: avoids double-prefixing BASE_URL and preserves exact case-sensitive filenames.
 */
export function resolveGlbAssetUrl(path: string): string {
  if (!path) return '';
  if (
    path.startsWith('procedural:') ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:')
  ) {
    return path;
  }
  const base = ASSET_BASE_URL;
  let stripped = path;
  if (base !== '/' && stripped.startsWith(base)) {
    stripped = stripped.slice(base.length);
  } else {
    stripped = stripped.replace(/^(?:\.\/|\/)+/, '');
  }
  let decoded = stripped;
  try {
    decoded = decodeURI(stripped);
  } catch {
    decoded = stripped;
  }
  return `${base}${encodeURI(decoded)}`;
}

function safeGlbUrl(path: string): string {
  return resolveGlbAssetUrl(path);
}

function lookupRosterLabel(path: string): string {
  const fn = filenameFromPath(path).toLowerCase();
  const all = [...TRAFFIC_GLB_MODELS, ...EMERGENCY_GLB_MODELS];
  const match = all.find((e) => filenameFromPath(e.path).toLowerCase() === fn);
  return match?.label || filenameFromPath(path);
}

function notifyGlbDiagListeners() {
  if (glbDiagEmitTimer !== null) return;
  glbDiagEmitTimer = window.setTimeout(() => {
    glbDiagEmitTimer = null;
    const snap = getGlbDiagnosticsSnapshot();
    glbDiagListeners.forEach((cb) => cb(snap));
  }, 60);
}

function updateGlbDiagnostic(path: string, patch: Partial<GlbLoadDiagnostic>) {
  if (!path || path.startsWith('procedural:')) return;
  const key = filenameFromPath(path);
  const existing = glbDiagnostics.get(key);
  const url = safeGlbUrl(path);
  const next: GlbLoadDiagnostic = {
    path,
    filename: key,
    url,
    label: existing?.label || lookupRosterLabel(path),
    status: existing?.status || 'loading',
    ...existing,
    ...patch,
  };
  glbDiagnostics.set(key, next);
  notifyGlbDiagListeners();
}

export function getGlbDiagnosticsSnapshot(): GlbLoadDiagnostic[] {
  const order: Record<GlbDiagnosticStatus, number> = { error: 0, fallback: 1, loading: 2, loaded: 3 };
  return Array.from(glbDiagnostics.values()).sort((a, b) => {
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return a.filename.localeCompare(b.filename);
  });
}

export function subscribeGlbDiagnostics(listener: (items: GlbLoadDiagnostic[]) => void): () => void {
  glbDiagListeners.add(listener);
  listener(getGlbDiagnosticsSnapshot());
  return () => {
    glbDiagListeners.delete(listener);
  };
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object') {
    const target = (err as { target?: { status?: number; statusText?: string } }).target;
    if (target?.status) return `HTTP ${target.status} ${target.statusText || ''}`.trim();
    const msg = (err as { message?: string }).message;
    if (msg) return msg;
  }
  return 'File missing or failed to load (404 / parse error)';
}

const GLB_CACHE_NAME = 'mzansi-glb-models-v1';
const REAL_CORE_GLB_PATHS = [
  QUANTUM_GLX_2020_GLB_PATH,
  `${ASSET_BASE_URL}2014_volkswagen_golf_gti_mk7.glb`,
  `${ASSET_BASE_URL}2018_ford_everestendeavour.glb`,
  AMBULANCE_GLB_PATH,
  `${ASSET_BASE_URL}ford_transit_l2h2.glb`,
  `${ASSET_BASE_URL}models/sesfikile_minibus.glb`,
];

const glbLoadQueue: (() => void)[] = [];
let activeGlbLoads = 0;
const MAX_CONCURRENT_GLB_LOADS = 2;

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    failedGlbPaths.clear();
  });
}

function baseDirFromUrl(url: string): string {
  const clean = url.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(0, idx + 1) : '/';
}

function isValidGlbOrGltfBuffer(buf: ArrayBuffer): boolean {
  if (!buf || buf.byteLength < 12) return false;
  const view = new Uint8Array(buf, 0, Math.min(32, buf.byteLength));
  // Binary GLB magic header: ASCII "glTF" (0x67, 0x6c, 0x54, 0x46)
  if (view[0] === 0x67 && view[1] === 0x6c && view[2] === 0x54 && view[3] === 0x46) {
    return true;
  }
  // Skip UTF-8 BOM & leading whitespace for JSON .gltf files
  let i = 0;
  if (view.length >= 3 && view[0] === 0xef && view[1] === 0xbb && view[2] === 0xbf) i = 3;
  while (i < view.length && (view[i] === 0x20 || view[i] === 0x09 || view[i] === 0x0a || view[i] === 0x0d)) {
    i++;
  }
  // Plain-text .gltf JSON must begin with '{'; reject HTML ('<', '<!doctype ...') immediately
  return i < view.length && view[i] === 0x7b;
}

async function readGlbFromCacheStorage(url: string): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(GLB_CACHE_NAME);
    const match = (await cache.match(url, { ignoreSearch: true })) || (await caches.match(url, { ignoreSearch: true }));
    if (!match) return null;
    const contentType = match.headers.get('content-type') || '';
    if (/text\/html/i.test(contentType)) {
      void cache.delete(url, { ignoreSearch: true });
      return null;
    }
    const buf = await match.arrayBuffer();
    if (!isValidGlbOrGltfBuffer(buf)) {
      void cache.delete(url, { ignoreSearch: true });
      return null;
    }
    return buf;
  } catch {
    return null;
  }
}

async function writeGlbToCacheStorage(url: string, response: Response): Promise<void> {
  if (typeof caches === 'undefined' || !response.ok) return;
  const contentType = response.headers.get('content-type') || '';
  if (/text\/html/i.test(contentType)) return;
  try {
    const cache = await caches.open(GLB_CACHE_NAME);
    await cache.put(url, response);
  } catch {
    // Storage quota full or unavailable — ignore safely
  }
}

function fetchGlbArrayBufferOfflineSafe(safePath: string): Promise<ArrayBuffer | null> {
  return (async () => {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (offline) {
      return await readGlbFromCacheStorage(safePath);
    }

    // Try Cache Storage first for instant, zero-bandwidth offline-capable loading
    const cachedBuf = await readGlbFromCacheStorage(safePath);
    if (cachedBuf && isValidGlbOrGltfBuffer(cachedBuf)) {
      return cachedBuf;
    }

    const res = await fetch(safePath, { cache: 'default' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText || ''}`.trim());
    }
    const contentType = res.headers.get('content-type') || '';
    if (/text\/html/i.test(contentType)) {
      throw new Error('Asset not found (returned HTML)');
    }
    const buf = await res.clone().arrayBuffer();
    if (!isValidGlbOrGltfBuffer(buf)) {
      throw new Error('Asset not found (invalid GLB/GLTF payload)');
    }
    void writeGlbToCacheStorage(safePath, res);
    return buf;
  })();
}

function pumpGlbLoadQueue() {
  while (activeGlbLoads < MAX_CONCURRENT_GLB_LOADS && glbLoadQueue.length > 0) {
    const startNext = glbLoadQueue.shift();
    if (startNext) startNext();
  }
}

function finalizeLoadedGltf(
  path: string,
  safePath: string,
  sceneRoot: THREE.Group,
  animations: THREE.AnimationClip[],
  resolve: (value: THREE.Group | null) => void
) {
  let meshCount = 0;
  sceneRoot.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshCount++;
  });
  const visBox = computeVisibleVehicleBounds(sceneRoot);
  const sz = new THREE.Vector3();
  visBox.getSize(sz);
  rawGlbCache.set(safePath, sceneRoot);
  rawGlbAnimationsCache.set(safePath, animations || []);
  const sizeM = `${sz.x.toFixed(1)}×${sz.y.toFixed(1)}×${sz.z.toFixed(1)}m`;
  updateGlbDiagnostic(path, {
    status: 'loaded',
    url: safePath,
    meshCount,
    sizeM,
    error: undefined,
    fallbackUsed: undefined,
  });
  activeGlbLoads = Math.max(0, activeGlbLoads - 1);
  window.setTimeout(pumpGlbLoadQueue, 16);
  resolve(sceneRoot);
}

function loadRawGlbOnce(path: string): Promise<THREE.Group | null> {
  if (!path || path.startsWith('procedural:')) {
    return Promise.resolve(null);
  }
  const safePath = safeGlbUrl(path);
  if (rawGlbCache.has(safePath)) {
    return Promise.resolve(rawGlbCache.get(safePath)!);
  }
  if (failedGlbPaths.has(safePath)) {
    return Promise.resolve(null);
  }
  if (rawGlbPromises.has(safePath)) {
    return rawGlbPromises.get(safePath)!;
  }
  updateGlbDiagnostic(path, { status: 'loading', url: safePath });
  const p = new Promise<THREE.Group | null>((resolve) => {
    const runLoad = () => {
      activeGlbLoads++;
      const handleFailure = (err: unknown) => {
        const msg = formatErrorMessage(err);
        const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        // Never permanently poison a GLB path because the user temporarily went offline
        if (!isOffline) {
          failedGlbPaths.add(safePath);
        } else {
          rawGlbPromises.delete(safePath);
        }
        updateGlbDiagnostic(path, {
          status: 'error',
          url: safePath,
          error: isOffline ? 'Offline (not cached yet)' : msg,
        });
        if (!isOffline) {
          console.warn(`[GLB ERROR] ${filenameFromPath(path)} -> ${safePath}: ${msg}`);
        }
        activeGlbLoads = Math.max(0, activeGlbLoads - 1);
        window.setTimeout(pumpGlbLoadQueue, 16);
        resolve(null);
      };

      const safeParseBuffer = (buf: ArrayBuffer) => {
        if (!isValidGlbOrGltfBuffer(buf)) {
          handleFailure(new Error('Invalid GLB/GLTF payload (expected binary glTF or JSON)'));
          return;
        }
        try {
          gltfLoader.parse(
            buf,
            baseDirFromUrl(safePath),
            (gltf) => finalizeLoadedGltf(path, safePath, gltf.scene, gltf.animations || [], resolve),
            (parseErr) => handleFailure(parseErr)
          );
        } catch (syncErr) {
          handleFailure(syncErr);
        }
      };

      fetchGlbArrayBufferOfflineSafe(safePath)
        .then((buf) => {
          if (!buf || !isValidGlbOrGltfBuffer(buf)) {
            handleFailure(new Error('Offline cache miss'));
            return;
          }
          safeParseBuffer(buf);
        })
        .catch(async (fetchErr) => {
          // Last-resort check in Cache Storage (handles flaky mobile connections)
          const fallbackBuf = await readGlbFromCacheStorage(safePath);
          if (fallbackBuf && isValidGlbOrGltfBuffer(fallbackBuf)) {
            safeParseBuffer(fallbackBuf);
            return;
          }
          handleFailure(fetchErr);
        });
    };
    glbLoadQueue.push(runLoad);
    pumpGlbLoadQueue();
  });
  rawGlbPromises.set(safePath, p);
  return p;
}

function findAnyCachedVehicleGlb(preferredPaths: string[]): { raw: THREE.Group; resolvedPath: string } | null {
  for (const p of preferredPaths) {
    const safe = safeGlbUrl(p);
    const hit = rawGlbCache.get(safe);
    if (hit) return { raw: hit, resolvedPath: safe };
  }
  return null;
}

async function loadRawGlbWithFallback(
  path: string,
  fallbackPath?: string
): Promise<{ raw: THREE.Group; resolvedPath: string } | null> {
  const primary = await loadRawGlbOnce(path);
  if (primary) {
    return { raw: primary, resolvedPath: safeGlbUrl(path) };
  }
  if (fallbackPath && fallbackPath !== path) {
    if (fallbackPath.startsWith('procedural:')) {
      const procLabel =
        fallbackPath === 'procedural:sedan'
          ? '3D Sedan'
          : fallbackPath === 'procedural:ford-ranger'
            ? '3D Ford Ranger Pickup'
            : fallbackPath === 'procedural:hatchback'
              ? '3D Hatchback'
              : fallbackPath === 'procedural:nissan-4x4'
                ? '3D Nissan 4x4'
                : 'Procedural Hilux Van';
      updateGlbDiagnostic(path, { status: 'fallback', fallbackUsed: procLabel });
      return null;
    }
    const fb = await loadRawGlbOnce(fallbackPath);
    if (fb) {
      updateGlbDiagnostic(path, { status: 'fallback', fallbackUsed: filenameFromPath(fallbackPath) });
      return { raw: fb, resolvedPath: safeGlbUrl(fallbackPath) };
    }
  }
  return null;
}

function getCachedGlbSync(path: string, fallbackPath?: string): { raw: THREE.Group; resolvedPath: string } | null {
  const safePath = safeGlbUrl(path);
  const direct = rawGlbCache.get(safePath);
  if (direct) return { raw: direct, resolvedPath: safePath };
  if (fallbackPath && !fallbackPath.startsWith('procedural:')) {
    const safeFb = safeGlbUrl(fallbackPath);
    const fb = rawGlbCache.get(safeFb);
    if (fb && (failedGlbPaths.has(safePath) || (typeof navigator !== 'undefined' && navigator.onLine === false))) {
      return { raw: fb, resolvedPath: safeFb };
    }
  }
  return null;
}

export type GlbImportRole = 'auto' | 'police' | 'traffic' | 'prop';

export function getSharedGltfLoader(): GLTFLoader {
  return gltfLoader;
}

export function registerCustomVehicleGlb(targetPath: string, sceneGroup: THREE.Group) {
  const safePath = safeGlbUrl(targetPath);
  failedGlbPaths.delete(safePath);
  rawGlbPromises.delete(safePath);
  let meshCount = 0;
  sceneGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshCount++;
  });
  const visBox = computeVisibleVehicleBounds(sceneGroup);
  const sz = new THREE.Vector3();
  visBox.getSize(sz);
  const sizeM = `${sz.x.toFixed(1)}×${sz.y.toFixed(1)}×${sz.z.toFixed(1)}m`;
  rawGlbCache.set(safePath, sceneGroup);
  updateGlbDiagnostic(targetPath, {
    status: 'loaded',
    url: `${safePath} (imported live)`,
    meshCount,
    sizeM,
    error: undefined,
    fallbackUsed: undefined,
  });
  console.info(`[GLB IMPORT OK] ${filenameFromPath(targetPath)} (${meshCount} meshes, raw ${sizeM})`);
  for (const key of Array.from(recessedMergedGeoCache.keys())) {
    if (key.startsWith(`${safePath}_`)) {
      recessedMergedGeoCache.delete(key);
    }
  }
}

export function resolveRosterEntryForUpload(
  fileName: string,
  role: GlbImportRole = 'auto'
): GlbVehicleRosterEntry | null {
  if (role === 'prop') return null;
  const lower = fileName.toLowerCase();

  if (role === 'auto' || role === 'police') {
    if (/nissan.*4x4|4x4/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-detective-nissan-4x4') || null;
    }
    if (/navara/.test(lower)) {
      return (
        EMERGENCY_GLB_MODELS.find((e) =>
          /saps/.test(lower) ? e.id === 'saps-navara-2021' : e.id === 'metro-navara-2021'
        ) || null
      );
    }
    if (/golf|mk7|2014_volkswagen/.test(lower)) {
      if (/unmarked|wc|traffic/.test(lower)) {
        return EMERGENCY_GLB_MODELS.find((e) => e.id === 'wc-traffic-unmarked-gti') || null;
      }
      if (/saps|metro|police/.test(lower) || role === 'police') {
        return (
          EMERGENCY_GLB_MODELS.find((e) =>
            /saps/.test(lower) ? e.id === 'saps-gti-mk7' : e.id === 'metro-gti-mk7'
          ) || null
        );
      }
    }
    if (/saps.*corolla|corolla.*saps|corolla.*police/.test(lower) || (role === 'police' && /corolla/.test(lower))) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-corolla-e180') || null;
    }
    if (/saps.*gti.*5|gti.*5/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-gti-5') || null;
    }
    if (/saps.*gti|\bgti\b|gti[-_\s]?update/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-gti-4') || null;
    }
    if (/saps.*hilux|hilux/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-hilux-3') || null;
    }
    if (/trailblazer|2007_chevrolet|chevrolet.*trailblazer/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-chevrolet-trailblazer') || null;
    }
    if (/suburbn|suburban|sheiff|sheriff|cruiser/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-suburban-cruiser') || null;
    }
    if (/everest|endeavour|tactical|trt/.test(lower)) {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-chevrolet-trailblazer') || null;
    }
    if (role === 'police') {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'saps-navara-2021') || EMERGENCY_GLB_MODELS[0];
    }
  }

  if (role === 'auto' || role === 'traffic') {
    if (/golf|mk7|2014_volkswagen/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'vw-golf-gti-white') || null;
    }
    if (/nissan.*4x4|4x4/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'nissan-4x4-traffic') || null;
    }
    if (/s-?presso|suzuki|hatch/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'suzuki-s-presso') || null;
    }
    if (/fortuner/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'fortuner-2015') || null;
    }
    if (/ranger/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'ford-ranger-2023') || null;
    }
    if (/corolla/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'corolla-e180-2014') || null;
    }
    if (/hiace|quantum/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'toyota-hiace-glx-2020') || null;
    }
    if (/transit/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'ford-transit-l2h2') || null;
    }
    if (/ambulance/.test(lower) && role === 'auto') {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'wc-ems-ambulance') || null;
    }
    if (/trailblazer|tactical|trt/.test(lower) && role === 'auto') {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-chevrolet-trailblazer') || null;
    }
    if (/suburbn|suburban|sheiff|sheriff|cruiser/.test(lower) && role === 'auto') {
      return EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-suburban-cruiser') || null;
    }
    if (/everest|endeavour/.test(lower)) {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'ford-everest-2018') || null;
    }
    if (role === 'traffic') {
      return TRAFFIC_GLB_MODELS.find((e) => e.id === 'fortuner-2015') || TRAFFIC_GLB_MODELS[0];
    }
  }

  return null;
}

// Preload vehicle roster GLBs calmly via the concurrency queue (avoids frame-1 stalls)
let preloadedAllRoster = false;
export function preloadAllRosterGlbs() {
  if (preloadedAllRoster) return;
  preloadedAllRoster = true;
  const seen = new Set<string>();
  const allPaths = [
    ...REAL_CORE_GLB_PATHS,
    ...TRAFFIC_GLB_MODELS.map((m) => m.path),
    ...EMERGENCY_GLB_MODELS.map((m) => m.path),
  ];
  const uniquePaths: string[] = [];
  for (const p of allPaths) {
    if (!p || p.startsWith('procedural:')) continue;
    const key = filenameFromPath(p).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniquePaths.push(p);
  }
  uniquePaths.forEach((p, idx) => {
    window.setTimeout(() => {
      void loadRawGlbOnce(p);
    }, 350 + idx * 240);
  });
}

const JUNK_PLANE_NAME_RE =
  /(?:^|[_\-.\s])(shadow[_\s]?plane|ground[_\s]?plane|ground|floor|backdrop|studio|stage|turntable|grid|skybox|skydome|camera|light|sun|env[_\s]?plane|catch|catcher)(?:$|[_\-.\d\s])/i;

function isLikelyJunkHelperPlane(mesh: THREE.Mesh, size: THREE.Vector3, medianArea: number): boolean {
  const combined = `${mesh.name || ''} ${mesh.parent?.name || ''}`;
  const footprint = Math.max(size.x, size.z);
  const thickness = size.y;
  const isVeryFlat = footprint > 0.001 && thickness / footprint < 0.045;
  const area = size.x * size.z;

  if (JUNK_PLANE_NAME_RE.test(combined) && isVeryFlat) {
    return true;
  }
  // Ignore unlabelled giant flat studio/shadow sheets exported below cars
  if (isVeryFlat && medianArea > 0 && area > medianArea * 12) {
    return true;
  }
  return false;
}

/**
 * Forces every genuine vehicle mesh visible and materials DoubleSide so single-sided faces
 * never disappear, while hiding baked studio/shadow ground planes so they don't break scale.
 */
export function forceVehicleVisibilityAndDoubleSide(root: THREE.Object3D): Set<THREE.Mesh> {
  root.updateMatrixWorld(true);
  const skippedMeshes = new Set<THREE.Mesh>();
  const candidates: { mesh: THREE.Mesh; size: THREE.Vector3; area: number }[] = [];
  const tempBox = new THREE.Box3();
  const tempSize = new THREE.Vector3();

  root.traverse((node) => {
    const asAny = node as { isCamera?: boolean; isLight?: boolean };
    if (asAny.isCamera || asAny.isLight) {
      node.visible = false;
      return;
    }
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) {
      node.visible = true;
      return;
    }
    const pos = mesh.geometry.getAttribute('position');
    if (!pos || pos.count === 0) {
      skippedMeshes.add(mesh);
      return;
    }
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    tempBox.setFromObject(mesh);
    if (tempBox.isEmpty()) {
      skippedMeshes.add(mesh);
      return;
    }
    tempBox.getSize(tempSize);
    if (!Number.isFinite(tempSize.x) || !Number.isFinite(tempSize.y) || !Number.isFinite(tempSize.z)) {
      skippedMeshes.add(mesh);
      return;
    }
    candidates.push({ mesh, size: tempSize.clone(), area: tempSize.x * tempSize.z });
  });

  // Only treat flat sheets as junk if there are multiple meshes so single-mesh cars are never discarded
  const areas = candidates.map((c) => c.area).sort((a, b) => a - b);
  const medianArea = areas.length >= 4 ? areas[Math.floor(areas.length * 0.5)] : 0;

  let keptCount = 0;
  for (const c of candidates) {
    if (candidates.length > 1 && isLikelyJunkHelperPlane(c.mesh, c.size, medianArea)) {
      skippedMeshes.add(c.mesh);
      c.mesh.visible = false;
    } else {
      keptCount++;
    }
  }
  // Safety net: if heuristic skipped everything, keep all meshes visible
  if (keptCount === 0) {
    skippedMeshes.clear();
  }

  for (const c of candidates) {
    if (skippedMeshes.has(c.mesh)) continue;
    c.mesh.visible = true;
    const mats = Array.isArray(c.mesh.material) ? c.mesh.material : c.mesh.material ? [c.mesh.material] : [];
    for (const mat of mats) {
      if (mat && 'side' in mat) {
        let changed = false;
        if (mat.side !== THREE.DoubleSide) {
          mat.side = THREE.DoubleSide;
          changed = true;
        }
        const physMat = mat as THREE.MeshPhysicalMaterial;
        if (typeof physMat.transmission === 'number' && physMat.transmission > 0.05) {
          physMat.transmission = 0;
          physMat.transparent = true;
          physMat.opacity = Math.min(physMat.opacity || 0.42, 0.42);
          physMat.depthWrite = false;
          changed = true;
        }
        if (changed) mat.needsUpdate = true;
      }
    }
  }

  return skippedMeshes;
}

/**
 * Computes a clean bounding box from visible vehicle geometry only, ignoring cameras, lights,
 * empty nodes, and oversized baked ground/shadow planes that would otherwise shrink the car.
 */
export function computeVisibleVehicleBounds(root: THREE.Object3D): THREE.Box3 {
  const skipped = forceVehicleVisibilityAndDoubleSide(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let added = 0;

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || skipped.has(mesh) || !mesh.visible) return;
    meshBox.setFromObject(mesh);
    if (meshBox.isEmpty()) return;
    if (
      !Number.isFinite(meshBox.min.x) ||
      !Number.isFinite(meshBox.min.y) ||
      !Number.isFinite(meshBox.min.z) ||
      !Number.isFinite(meshBox.max.x) ||
      !Number.isFinite(meshBox.max.y) ||
      !Number.isFinite(meshBox.max.z)
    ) {
      return;
    }
    box.union(meshBox);
    added++;
  });

  if (added === 0 || box.isEmpty()) {
    box.setFromObject(root);
  }
  return box;
}

function orientVehicleForwardPlusZ(obj: THREE.Object3D) {
  obj.updateMatrixWorld(true);
  const box = computeVisibleVehicleBounds(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.x > size.z * 1.12) {
    obj.rotation.y += Math.PI / 2;
    obj.updateMatrixWorld(true);
    box.copy(computeVisibleVehicleBounds(obj));
    box.getSize(size);
  }

  // First try named front (headlight/grille) vs rear (taillight/exhaust) meshes
  let frontCueSum = 0;
  let frontCueCount = 0;
  let rearCueSum = 0;
  let rearCueCount = 0;
  const meshBox = new THREE.Box3();
  const meshCenter = new THREE.Vector3();

  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const combined = `${mesh.name || ''} ${mesh.parent?.name || ''}`.toLowerCase();
    if (/headlight|front_light|grille|grill|bonnet|hood|windshield/.test(combined)) {
      meshBox.setFromObject(mesh);
      meshBox.getCenter(meshCenter);
      frontCueSum += meshCenter.z;
      frontCueCount++;
    } else if (/taillight|tail_light|rear_light|trunk|tailgate|exhaust/.test(combined)) {
      meshBox.setFromObject(mesh);
      meshBox.getCenter(meshCenter);
      rearCueSum += meshCenter.z;
      rearCueCount++;
    }
  });

  if (frontCueCount > 0 && rearCueCount > 0) {
    const frontAvgZ = frontCueSum / frontCueCount;
    const rearAvgZ = rearCueSum / rearCueCount;
    if (frontAvgZ < rearAvgZ - size.z * 0.1) {
      obj.rotation.y += Math.PI;
      obj.updateMatrixWorld(true);
    }
    return;
  }

  // Fallback geometric orientation using roof/cab recess profile
  const roofCutY = box.min.y + size.y * 0.68;
  let upperMinZ = Infinity;
  let upperMaxZ = -Infinity;
  const v = new THREE.Vector3();
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 900));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y >= roofCutY) {
        if (v.z < upperMinZ) upperMinZ = v.z;
        if (v.z > upperMaxZ) upperMaxZ = v.z;
      }
    }
  });

  if (Number.isFinite(upperMaxZ) && Number.isFinite(upperMinZ)) {
    const upperSpan = upperMaxZ - upperMinZ;
    const frontRecess = box.max.z - upperMaxZ;
    const rearRecess = upperMinZ - box.min.z;

    if (upperSpan >= size.z * 0.46) {
      // Vans, SUVs, sedans, canopy bakkies: hood/windshield recess is larger at +Z front
      if (rearRecess > frontRecess + size.z * 0.05) {
        obj.rotation.y += Math.PI;
        obj.updateMatrixWorld(true);
      }
    } else {
      // Open-bed pickup truck cab: open bed trails behind (-Z), so rearRecess > frontRecess when facing +Z
      if (frontRecess > rearRecess + size.z * 0.06) {
        obj.rotation.y += Math.PI;
        obj.updateMatrixWorld(true);
      }
    }
  }
}

function isVehiclePaintMaterial(meshName: string, mat: THREE.Material): boolean {
  const matName = (mat.name || '').toLowerCase();
  const mName = (meshName || '').toLowerCase();
  const combined = `${mName} ${matName}`;

  if (
    /glass|window|windshield|windscreen|glaze|tint|mirror_glass|headlight|taillight|light|lamp|signal|indicator|fog|reflector|lens|tire|tyre|rubber|wheel|rim|roda|hub|disc|brake|caliper|calliper|chrome|plastic|grille|grill|bumper_black|wiper|dash|interior|seat|seatbelt|belt|engine|radiator|suspension|strut|cabin|steering|carpet|floor|chassis|underbody|exhaust|mudflap|license|plate|badge|emblem|logo|secondary|trim/.test(
      combined
    ) ||
    /^grade\.|^boot_ok\./.test(matName)
  ) {
    return false;
  }

  if (/primary|car_paint|carpaint|body_paint|exterior_paint/.test(matName)) {
    return true;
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

const vehiclePaintMatCache = new Map<string, THREE.Material>();

const WHEEL_NAME_RE =
  /(?:^|[_\-.:\s]|3d)(wheel|wheels|tire|tyre|rim|roda|hub|front_left|front_right|rear_left|rear_right|fl|fr|rl|rr)(?:$|[_\-.:\d\s])/i;
const CALIPER_NAME_RE = /caliper|calliper/i;
const NON_WHEEL_NAME_RE =
  /caliper|calliper|disc|brake|steering|volante|spare|signal|dash|interior|door|mirror|bumper|fender|bonnet|hood|seat|panel|glass|light|lamp|exhaust|wiper|antenna|grille|grill|arch/i;

function getLocalWheelLabel(obj: THREE.Object3D, stopAt: THREE.Object3D): string {
  const parts: string[] = [];
  let cur: THREE.Object3D | null = obj;
  let depth = 0;
  // Walk at most 2 levels up (mesh + immediate wheel/hub parent) so top-level model names like
  // "Ford_Transit_..._HQinterior_..." never falsely poison real Wheel_* child nodes.
  while (cur && cur !== stopAt && depth < 2) {
    if (cur.parent && cur.parent !== stopAt && cur.name) {
      parts.push(cur.name);
    } else if (cur === obj && cur.name) {
      parts.push(cur.name);
    }
    cur = cur.parent;
    depth++;
  }
  return parts.join(' ').toLowerCase();
}

function attachNormalizedWheelsToGlb(
  wrapper: THREE.Group,
  clone: THREE.Group,
  fullSize: THREE.Vector3,
  resolvedPath: string,
  targetLength: number,
  wheelDetail: 'hero' | 'lod',
  outWheels: THREE.Group[],
  outFrontPivots: THREE.Group[],
  rimColor = 0xe2e8f0,
  recessTaxiDoorway = false
) {
  wrapper.updateMatrixWorld(true);

  type CornerKey = 'LF' | 'RF' | 'LR' | 'RR';
  const namedCorners: Record<CornerKey, THREE.Mesh[]> = { LF: [], RF: [], LR: [], RR: [] };
  const shapeCorners: Record<CornerKey, THREE.Mesh[]> = { LF: [], RF: [], LR: [], RR: [] };
  const frontCalipers: Record<'LF' | 'RF', THREE.Mesh[]> = { LF: [], RF: [] };
  const meshBox = new THREE.Box3();
  const meshCenter = new THREE.Vector3();
  const meshSize = new THREE.Vector3();

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    meshBox.setFromObject(mesh);
    if (meshBox.isEmpty()) return;
    meshBox.getCenter(meshCenter);
    meshBox.getSize(meshSize);

    const localLabel = getLocalWheelLabel(mesh, clone);
    const parentLabel = (mesh.parent && mesh.parent !== clone ? mesh.parent.name : '').toLowerCase();
    const corner: CornerKey = `${meshCenter.x < 0 ? 'L' : 'R'}${meshCenter.z >= 0 ? 'F' : 'R'}` as CornerKey;

    // Collect front brake calipers separately so they steer on Y without spinning on X
    if (
      (corner === 'LF' || corner === 'RF') &&
      CALIPER_NAME_RE.test(localLabel) &&
      meshCenter.y < fullSize.y * 0.52 &&
      Math.abs(meshCenter.x) > fullSize.x * 0.24
    ) {
      frontCalipers[corner].push(mesh);
      return;
    }

    if (NON_WHEEL_NAME_RE.test(localLabel)) return;

    const isNamedWheel = WHEEL_NAME_RE.test(localLabel) || WHEEL_NAME_RE.test(parentLabel);

    // Allow small wheel sub-parts (center caps / lug nuts) under wheel-named nodes so they don't float stationary
    if (isNamedWheel) {
      if (meshBox.min.y > 0.62 || meshCenter.y > fullSize.y * 0.56) return;
      if (meshSize.y < 0.008 || meshSize.y > 1.18) return;
      if (Math.abs(meshCenter.x) < fullSize.x * 0.22) return;
      namedCorners[corner].push(mesh);
      return;
    }

    // Must sit in the lower outer wheel zone for unnamed shape heuristics
    if (meshBox.min.y > 0.34 || meshCenter.y > fullSize.y * 0.52) return;
    if (meshSize.y < 0.24 || meshSize.y > 1.15) return;

    if (
      meshBox.min.y < 0.22 &&
      Math.abs(meshCenter.x) > fullSize.x * 0.26 &&
      Math.abs(meshCenter.z) > fullSize.z * 0.16 &&
      meshSize.y > 0.36 &&
      meshSize.x < 0.52 &&
      Math.abs(meshSize.y - meshSize.z) < 0.18
    ) {
      shapeCorners[corner].push(mesh);
    }
  });

  const hasAllNamed =
    namedCorners.LF.length > 0 &&
    namedCorners.RF.length > 0 &&
    namedCorners.LR.length > 0 &&
    namedCorners.RR.length > 0;
  const hasAllShaped =
    shapeCorners.LF.length > 0 &&
    shapeCorners.RF.length > 0 &&
    shapeCorners.LR.length > 0 &&
    shapeCorners.RR.length > 0;

  if (hasAllNamed || hasAllShaped) {
    const chosen = hasAllNamed ? namedCorners : shapeCorners;
    const cornerOrder: CornerKey[] = ['LF', 'RF', 'LR', 'RR'];
    const combinedBox = new THREE.Box3();
    const cornerCenter = new THREE.Vector3();
    const cornerSize = new THREE.Vector3();

    wrapper.updateMatrixWorld(true);
    for (const ck of cornerOrder) {
      const meshes = chosen[ck];
      // Center spin pivot tightly on primary outer tire/rim meshes (ignores small off-center sub-parts to prevent wobble)
      const primaryMeshes = meshes.filter((m) => {
        meshBox.setFromObject(m);
        meshBox.getSize(meshSize);
        return Math.max(meshSize.y, meshSize.z) >= 0.34;
      });
      const centerMeshes = primaryMeshes.length > 0 ? primaryMeshes : meshes;

      combinedBox.makeEmpty();
      for (const m of centerMeshes) {
        meshBox.setFromObject(m);
        combinedBox.union(meshBox);
      }
      combinedBox.getCenter(cornerCenter);
      combinedBox.getSize(cornerSize);

      const wheelRadius = THREE.MathUtils.clamp(Math.max(cornerSize.y, cornerSize.z) * 0.5, 0.28, 0.45);
      const spinPivot = new THREE.Group();
      spinPivot.userData.wheelRadius = wheelRadius;

      if (ck === 'LF' || ck === 'RF') {
        const steerPivot = new THREE.Group();
        steerPivot.position.copy(cornerCenter);
        wrapper.add(steerPivot);
        steerPivot.add(spinPivot);
        outFrontPivots.push(steerPivot);
        wrapper.updateMatrixWorld(true);
        for (const cal of frontCalipers[ck]) {
          steerPivot.attach(cal);
        }
      } else {
        spinPivot.position.copy(cornerCenter);
        wrapper.add(spinPivot);
      }

      wrapper.updateMatrixWorld(true);
      for (const m of meshes) {
        spinPivot.attach(m);
      }
      outWheels.push(spinPivot);
    }
    return;
  }

  // Fallback for single-merged-mesh GLBs (e.g. Hiace GLX, Ambulance):
  // Sample high-density lowest outer wheel-arch clusters using robust median Z so bumpers/skirts
  // never drag axles toward Z=0, recess baked static tires cleanly inward, and mount centered spinning wheels!
  const frontZSamples: number[] = [];
  const rearZSamples: number[] = [];
  const contactXSamples: number[] = [];
  const v = new THREE.Vector3();

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 24000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const az = Math.abs(v.z);
      const ax = Math.abs(v.x);
      if (
        v.y <= 0.115 &&
        ax > fullSize.x * 0.28 &&
        az > fullSize.z * 0.16 &&
        az < fullSize.z * 0.44
      ) {
        contactXSamples.push(ax);
        if (v.z > 0) frontZSamples.push(v.z);
        else rearZSamples.push(v.z);
      }
    }
  });

  frontZSamples.sort((a, b) => a - b);
  rearZSamples.sort((a, b) => a - b);
  contactXSamples.sort((a, b) => a - b);

  const frontZ =
    frontZSamples.length > 0
      ? THREE.MathUtils.clamp(
          frontZSamples[Math.floor(frontZSamples.length * 0.5)],
          fullSize.z * 0.22,
          fullSize.z * 0.39
        )
      : fullSize.z * 0.31;
  const rearZ =
    rearZSamples.length > 0
      ? THREE.MathUtils.clamp(
          rearZSamples[Math.floor(rearZSamples.length * 0.5)],
          -fullSize.z * 0.39,
          -fullSize.z * 0.21
        )
      : -fullSize.z * 0.31;
  const outerContactX =
    contactXSamples.length > 0
      ? contactXSamples[Math.floor(contactXSamples.length * 0.92)]
      : fullSize.x * 0.44;

  const wheelRadius = THREE.MathUtils.clamp(fullSize.y * 0.175, 0.32, 0.38);
  const wheelWidth = THREE.MathUtils.clamp(fullSize.x * 0.118, 0.20, 0.245);
  const trackHalfW =
    outerContactX > fullSize.x * 0.3
      ? THREE.MathUtils.clamp(outerContactX - wheelWidth * 0.34, fullSize.x * 0.37, fullSize.x * 0.46)
      : fullSize.x * 0.425;

  // Recess baked static tire vertices inside the 4 wheel wells (+ minibus sliding doorway step if enabled)
  const recessKey = `${resolvedPath}_${targetLength.toFixed(2)}_${recessTaxiDoorway ? 'taxi' : 'std'}`;
  let meshIdx = 0;
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;
    meshBox.setFromObject(mesh);
    if (meshBox.min.y > 0.24 && !recessTaxiDoorway) return;
    const gKey = `${recessKey}_${meshIdx++}`;
    const cachedGeo = recessedMergedGeoCache.get(gKey);
    if (cachedGeo) {
      mesh.geometry = cachedGeo;
      return;
    }

    const geoClone = mesh.geometry.clone();
    const pos = geoClone.getAttribute('position');
    if (pos) {
      const invMat = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
      const recessLimitX = trackHalfW - wheelWidth * 0.95;
      const hitRad = wheelRadius * 1.15;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        let modified = false;
        if (v.y < wheelRadius * 2.16 && Math.abs(v.x) > recessLimitX) {
          const nearFront = Math.hypot(v.y - wheelRadius, v.z - frontZ) < hitRad;
          const nearRear = Math.hypot(v.y - wheelRadius, v.z - rearZ) < hitRad;
          if (nearFront || nearRear) {
            v.x = Math.sign(v.x) * recessLimitX;
            modified = true;
          }
        }
        // On Hiace Quantum minibus taxi, tuck left sliding doorway sheet metal slightly inward so the
        // animated exterior sliding door sits flush in front of a crisp doorway stepwell recess
        if (
          recessTaxiDoorway &&
          v.x < -0.76 &&
          v.z >= -0.34 &&
          v.z <= 0.60 &&
          v.y >= 0.42 &&
          v.y <= 1.88
        ) {
          v.x = -0.75;
          modified = true;
        }
        if (modified) {
          v.applyMatrix4(invMat);
          pos.setXYZ(i, v.x, v.y, v.z);
        }
      }
      pos.needsUpdate = true;
      geoClone.computeBoundingBox();
      geoClone.computeBoundingSphere();
    }
    geoClone.userData = { ...(geoClone.userData || {}), sharedPool: true };
    recessedMergedGeoCache.set(gKey, geoClone);
    mesh.geometry = geoClone;
  });

  const proudTrackX = trackHalfW + 0.015;
  const coords: [number, number, number, boolean, -1 | 1][] = [
    [-proudTrackX, wheelRadius, frontZ, true, -1],
    [proudTrackX, wheelRadius, frontZ, true, 1],
    [-proudTrackX, wheelRadius, rearZ, false, -1],
    [proudTrackX, wheelRadius, rearZ, false, 1],
  ];

  for (const [wx, wy, wz, isFront, side] of coords) {
    const wh = createDetailedTaxiWheel(wheelRadius, wheelWidth, rimColor, side, 'alloy', wheelDetail);
    wh.userData.wheelRadius = wheelRadius;
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);
      steerPivot.add(wh);
      wrapper.add(steerPivot);
      outFrontPivots.push(steerPivot);
      outWheels.push(wh);
    } else {
      wh.position.set(wx, wy, wz);
      wrapper.add(wh);
      outWheels.push(wh);
    }
  }
}

function sampleCabinRoofMetrics(
  clone: THREE.Group,
  normSize: THREE.Vector3,
  zMinRatio = -0.22,
  zMaxRatio = 0.24
): { roofY: number; roofZ: number } {
  const ys: number[] = [];
  const v = new THREE.Vector3();
  const maxX = normSize.x * 0.22;
  const minZ = normSize.z * zMinRatio;
  const maxZ = normSize.z * zMaxRatio;
  const minY = normSize.y * 0.62;

  clone.updateMatrixWorld(true);
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 12000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(v.x) <= maxX && v.z >= minZ && v.z <= maxZ && v.y >= minY) {
        ys.push(v.y);
      }
    }
  });

  if (ys.length < 8) {
    return {
      roofY: normSize.y,
      roofZ: normSize.z >= 5.0 ? 0.16 : -0.04,
    };
  }

  ys.sort((a, b) => a - b);
  // Ignore isolated tall thin roof antennas/spoilers in top 2% if denser sheet-metal roof sits below
  const roofIdx = Math.min(ys.length - 1, Math.floor(ys.length * 0.94));
  const roofY = THREE.MathUtils.clamp(ys[roofIdx], normSize.y * 0.70, normSize.y);
  return {
    roofY,
    roofZ: normSize.z >= 5.0 ? 0.16 : -0.04,
  };
}

interface NormalizedGlbBuildOptions {
  targetLength: number;
  customColorHex?: string;
  allowBodyTint?: boolean;
  hasSaRibbon?: boolean;
  deliveryLivery?: boolean;
  sapsLivery?: 'saps' | 'metro';
  hiddenWindowLights?: boolean;
  ambulanceLights?: boolean;
  wheelDetail?: 'hero' | 'lod';
  rimColor?: number;
  outWheels: THREE.Group[];
  outFrontPivots: THREE.Group[];
  outRedLights?: VehicleLightNode[];
  outBlueLights?: VehicleLightNode[];
  castShadow?: boolean;
  headingOffset?: number;
}

function buildNormalizedVehicleFromRaw(
  raw: THREE.Group,
  resolvedPath: string,
  opts: NormalizedGlbBuildOptions
): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = raw.clone(true);

  orientVehicleForwardPlusZ(clone);
  if (opts.headingOffset) {
    clone.rotation.y += opts.headingOffset;
    clone.updateMatrixWorld(true);
  }

  // Strip factory Sheriff rooftop lightbars/sirens when Suburban serves as an unmarked black SAPS TRT unit
  if (opts.hiddenWindowLights && /suburb/i.test(resolvedPath)) {
    clone.traverse((child) => {
      const m = child as THREE.Mesh;
      if (!m.isMesh) return;
      const n = `${m.name || ''} ${m.parent?.name || ''}`.toLowerCase();
      if (/light_bar|roof_light|beacon|siren|sheriff/.test(n)) {
        m.visible = false;
      }
    });
  }

  const fullBox = computeVisibleVehicleBounds(clone);
  const fullSize = new THREE.Vector3();
  fullBox.getSize(fullSize);

  const lengthAxis = Math.max(fullSize.z, fullSize.x, 0.001);
  const uniformScale = THREE.MathUtils.clamp(opts.targetLength / lengthAxis, 0.0005, 500);
  clone.scale.setScalar(uniformScale);
  clone.updateMatrixWorld(true);

  const scaledBox = computeVisibleVehicleBounds(clone);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  clone.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  clone.updateMatrixWorld(true);

  const normBox = computeVisibleVehicleBounds(clone);
  const normSize = new THREE.Vector3();
  normBox.getSize(normSize);

  const applySapsLivery = Boolean(
    opts.sapsLivery && !/saps_gti-update|saps_hilux-update/i.test(resolvedPath)
  );
  const shouldTint = Boolean((opts.allowBodyTint && opts.customColorHex) || applySapsLivery);
  const tintHex = applySapsLivery ? '#f8fafc' : opts.customColorHex || '#f8fafc';

  const isEverestGlb = /everest/i.test(resolvedPath);
  const isHiaceTaxi = Boolean(opts.hasSaRibbon && /hiace/i.test(resolvedPath));

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.visible) return; // keep skipped ground/shadow planes & stripped sheriff bars hidden
    mesh.castShadow = opts.castShadow ?? opts.wheelDetail === 'hero';
    mesh.receiveShadow = opts.wheelDetail === 'hero';
    if (mesh.geometry && !mesh.geometry.boundingSphere) {
      mesh.geometry.computeBoundingSphere();
    }

    const ensureDoubleSide = (mat: THREE.Material) => {
      if ('side' in mat) mat.side = THREE.DoubleSide;
      if (isEverestGlb) {
        const stdMat = mat as THREE.MeshStandardMaterial;
        if (typeof stdMat.roughness === 'number') {
          stdMat.roughness = Math.min(stdMat.roughness, 0.44);
        }
        if (typeof stdMat.metalness === 'number') {
          stdMat.metalness = Math.min(stdMat.metalness, 0.28);
        }
        if (typeof stdMat.envMapIntensity === 'number') {
          stdMat.envMapIntensity = Math.max(stdMat.envMapIntensity || 1, 1.35);
        }
      }
      return mat;
    };

    const applyTint = (origMat: THREE.Material) => {
      ensureDoubleSide(origMat);
      if (!shouldTint || !isVehiclePaintMaterial(mesh.name, origMat)) return origMat;
      const cacheKey = `${origMat.uuid}_${tintHex}`;
      const existing = vehiclePaintMatCache.get(cacheKey);
      if (existing) return existing;

      const clonedMat = origMat.clone() as THREE.MeshPhysicalMaterial;
      clonedMat.color = new THREE.Color(tintHex);
      clonedMat.side = THREE.DoubleSide;
      clonedMat.transparent = false;
      clonedMat.opacity = 1;
      clonedMat.depthWrite = true;
      if (clonedMat.roughness !== undefined) {
        clonedMat.roughness = Math.min(clonedMat.roughness, 0.28);
      }
      if (clonedMat.metalness !== undefined) {
        clonedMat.metalness = Math.min(clonedMat.metalness, 0.22);
      }
      clonedMat.userData = { ...(clonedMat.userData || {}), sharedPool: true };
      vehiclePaintMatCache.set(cacheKey, clonedMat);
      return clonedMat;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(applyTint);
    } else if (mesh.material) {
      mesh.material = applyTint(mesh.material);
    }
  });

  wrapper.add(clone);

  attachNormalizedWheelsToGlb(
    wrapper,
    clone,
    normSize,
    resolvedPath,
    opts.targetLength,
    opts.wheelDetail ?? 'lod',
    opts.outWheels,
    opts.outFrontPivots,
    opts.rimColor ?? 0xe2e8f0,
    isHiaceTaxi
  );

  if (opts.hasSaRibbon) {
    const ribbonW = Math.min(3.35, normSize.z * 0.62);
    const ribbonH = THREE.MathUtils.clamp(normSize.y * 0.25, 0.34, 0.56);
    const ribbonY = THREE.MathUtils.clamp(normSize.y * 0.4, 0.54, 0.92);
    const flankSampler = createDoorFlankContourSampler(clone, normSize, ribbonY - ribbonH * 0.4, ribbonY + ribbonH * 0.4);
    addSAFlagRibbonsToFlanks(wrapper, flankSampler, ribbonY, -0.05, ribbonW, ribbonH);
  }

  if (opts.deliveryLivery) {
    attachProceduralDeliveryLivery(wrapper, clone, normSize);
  }

  if (applySapsLivery && opts.sapsLivery) {
    attachProceduralSapsLiveryAndLightbar(
      wrapper,
      clone,
      normSize,
      opts.sapsLivery,
      opts.outRedLights,
      opts.outBlueLights
    );
  } else if (opts.hiddenWindowLights) {
    const { roofY } = sampleCabinRoofMetrics(clone, normSize);
    attachHiddenWindowBlueLights(wrapper, normSize, opts.outRedLights, opts.outBlueLights, roofY);
  } else if (opts.ambulanceLights) {
    attachAmbulanceRoofLights(wrapper, clone, normSize, opts.outRedLights, opts.outBlueLights);
  }

  return wrapper;
}

// --- Cached Textures & Lightweight Additive Light Flares (Zero Blocky Boxes!) ---
let cachedGlowFlareTex: THREE.CanvasTexture | null = null;
function getGlowFlareTexture(): THREE.CanvasTexture {
  if (cachedGlowFlareTex) return cachedGlowFlareTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGlowFlareTex = tex;
  return tex;
}

function createGlowSprite(colorHex: number, size = 0.52, initialOpacity = 0.45): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getGlowFlareTexture(),
    color: colorHex,
    transparent: true,
    opacity: initialOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  sprite.userData.baseScale = size;
  return sprite;
}

export function setLightFlareIntensity(light: VehicleLightNode, active: boolean, strongOpacity = 0.9, idleOpacity = 0.12) {
  if ((light as THREE.Sprite).isSprite) {
    const sp = light as THREE.Sprite;
    const mat = sp.material as THREE.SpriteMaterial;
    const targetOpacity = active ? strongOpacity : idleOpacity;
    if (Math.abs(mat.opacity - targetOpacity) < 0.01) return;
    const base = (sp.userData.baseScale as number) || 0.5;
    mat.opacity = targetOpacity;
    const s = active ? base * 1.12 : base * 0.55;
    sp.scale.set(s, s, 1);
  } else {
    const m = light as THREE.Mesh;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat && 'emissiveIntensity' in mat) {
      const targetEm = active ? strongOpacity * 2.4 : idleOpacity * 1.5;
      if (Math.abs(mat.emissiveIntensity - targetEm) > 0.02) {
        mat.emissiveIntensity = targetEm;
      }
    }
  }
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

let cachedContactGeo: THREE.PlaneGeometry | null = null;
let cachedContactMat: THREE.MeshBasicMaterial | null = null;
function addContactShadow(parent: THREE.Group, width = 2.5, length = 5.2) {
  if (!cachedContactGeo) {
    cachedContactGeo = new THREE.PlaneGeometry(1, 1);
    cachedContactGeo.rotateX(-Math.PI / 2);
  }
  if (!cachedContactMat) {
    cachedContactMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
  }
  const shadowPlane = new THREE.Mesh(cachedContactGeo, cachedContactMat);
  shadowPlane.scale.set(width, 1, length);
  shadowPlane.position.y = 0.025;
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

// Crisp Transparent South African Flag Ribbon Decal Texture for Minibus Left & Right Flanks
let cachedSARibbonTex: THREE.CanvasTexture | null = null;
function getSARibbonDecalTexture(): THREE.CanvasTexture {
  if (cachedSARibbonTex) return cachedSARibbonTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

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

  drawRibbonBand(-22, -6, '#e03c31');
  drawRibbonBand(-6, 8, '#ffffff');
  drawRibbonBand(8, 24, '#001489');
  drawRibbonBand(-5, 7, '#007749');

  ctx.beginPath();
  ctx.moveTo(0, waveY(0, -24));
  ctx.lineTo(132, waveY(132, -5));
  ctx.lineTo(132, waveY(132, 7));
  ctx.lineTo(0, waveY(0, 26));
  ctx.closePath();
  ctx.fillStyle = '#007749';
  ctx.fill();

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

/**
 * Samples the true outer door/body X half-width across Z inside the door beltline band,
 * filtering out side-mirror protrusions so vehicle stripes hug the sheet metal flush (~8mm)
 * rather than floating in mid-air at the mirror width.
 */
function createDoorFlankContourSampler(
  clone: THREE.Object3D,
  normSize: THREE.Vector3,
  bandMinY: number,
  bandMaxY: number
): (worldZ: number) => number {
  const bins = 16;
  const zMin = -normSize.z * 0.45;
  const zMax = normSize.z * 0.45;
  const binMaxX = new Float32Array(bins);
  const v = new THREE.Vector3();

  clone.updateMatrixWorld(true);
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 6500));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y < bandMinY || v.y > bandMaxY) continue;
      if (v.z < zMin || v.z > zMax) continue;
      const ax = Math.abs(v.x);
      if (ax < normSize.x * 0.25) continue;
      const idx = Math.min(bins - 1, Math.max(0, Math.floor(((v.z - zMin) / (zMax - zMin)) * bins)));
      if (ax > binMaxX[idx]) binMaxX[idx] = ax;
    }
  });

  // Compute robust median door half-width from mid-cabin bins so mirrors never inflate the stripe offset
  const midSamples: number[] = [];
  for (let i = 3; i < bins - 3; i++) {
    if (binMaxX[i] > 0.1) midSamples.push(binMaxX[i]);
  }
  const fallbackHalfW = Math.min(normSize.x * 0.465, normSize.x * 0.5 - 0.04);
  if (midSamples.length === 0) {
    return () => fallbackHalfW;
  }
  midSamples.sort((a, b) => a - b);
  const medianX = midSamples[Math.floor(midSamples.length * 0.5)];
  const mirrorCap = Math.min(normSize.x * 0.49, medianX + 0.032);

  for (let i = 0; i < bins; i++) {
    if (binMaxX[i] <= 0.1) binMaxX[i] = medianX;
    else if (binMaxX[i] > mirrorCap) binMaxX[i] = medianX;
  }
  // 1-2-1 smoothing pass for crisp sheet-metal hugging curve
  const smoothed = new Float32Array(bins);
  for (let i = 0; i < bins; i++) {
    const prev = binMaxX[Math.max(0, i - 1)];
    const cur = binMaxX[i];
    const next = binMaxX[Math.min(bins - 1, i + 1)];
    smoothed[i] = (prev + cur * 2 + next) * 0.25;
  }

  return (worldZ: number) => {
    const t = THREE.MathUtils.clamp((worldZ - zMin) / (zMax - zMin), 0, 1) * (bins - 1);
    const i0 = Math.floor(t);
    const i1 = Math.min(bins - 1, i0 + 1);
    const frac = t - i0;
    return THREE.MathUtils.lerp(smoothed[i0], smoothed[i1], frac);
  };
}

function createConformingFlankPlane(
  width: number,
  height: number,
  zCenter: number,
  sampleHalfW: (worldZ: number) => number,
  side: 1 | -1,
  flipU = false,
  offsetMeters = 0.009
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 11, 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    // worldZ formula matches rotation.y = side * PI/2 (with optional scale.x = -1 flip)
    const worldZ = side > 0 ? zCenter - lx : flipU ? zCenter - lx : zCenter + lx;
    const xSurface = sampleHalfW(worldZ) + offsetMeters;
    pos.setZ(i, xSurface);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function addSAFlagRibbonsToFlanks(
  parent: THREE.Group,
  xOrSampler: number | ((worldZ: number) => number),
  yPos = 0.86,
  zPos = -0.05,
  width = 3.4,
  height = 0.62
) {
  const ribbonMat = new THREE.MeshBasicMaterial({
    map: getSARibbonDecalTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });

  if (typeof xOrSampler === 'number') {
    const rightDecal = new THREE.Mesh(new THREE.PlaneGeometry(width, height), ribbonMat);
    rightDecal.position.set(xOrSampler, yPos, zPos);
    rightDecal.rotation.y = Math.PI / 2;
    parent.add(rightDecal);

    const leftDecal = new THREE.Mesh(new THREE.PlaneGeometry(width, height), ribbonMat);
    leftDecal.position.set(-xOrSampler, yPos, zPos);
    leftDecal.rotation.y = -Math.PI / 2;
    leftDecal.scale.x = -1;
    parent.add(leftDecal);
    return;
  }

  const rightGeo = createConformingFlankPlane(width, height, zPos, xOrSampler, 1, false, 0.009);
  const rightDecal = new THREE.Mesh(rightGeo, ribbonMat);
  rightDecal.position.set(0, yPos, zPos);
  rightDecal.rotation.y = Math.PI / 2;
  parent.add(rightDecal);

  const leftGeo = createConformingFlankPlane(width, height, zPos, xOrSampler, -1, true, 0.009);
  const leftDecal = new THREE.Mesh(leftGeo, ribbonMat);
  leftDecal.position.set(0, yPos, zPos);
  leftDecal.rotation.y = -Math.PI / 2;
  leftDecal.scale.x = -1;
  parent.add(leftDecal);
}

const sapsSideDecalTexCache = new Map<string, THREE.CanvasTexture>();

function getSapsBattenburgDecalTexture(agency: 'saps' | 'metro'): THREE.CanvasTexture {
  const cached = sapsSideDecalTexCache.get(agency);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  const isMetro = agency === 'metro';
  const blue = isMetro ? '#0c2d6b' : '#0033a0';
  const yellow = '#facc15';

  // Crisp upper & lower horizontal pin-stripes
  ctx.fillStyle = blue;
  ctx.fillRect(0, 18, 512, 6);
  ctx.fillRect(0, 102, 512, 6);

  // Authentic SAPS Blue & Yellow Checkered Battenburg Side Stripe
  const cols = 16;
  const cellW = c.width / cols;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 === 0 ? blue : yellow;
    ctx.fillRect(i * cellW, 24, cellW + 0.5, 19);
    ctx.fillStyle = i % 2 === 0 ? yellow : blue;
    ctx.fillRect(i * cellW, 83, cellW + 0.5, 19);
  }

  // Solid royal blue center banner for crisp legibility
  ctx.fillStyle = blue;
  ctx.fillRect(0, 43, 512, 40);

  // Circular gold & blue police badge emblem on the left
  ctx.fillStyle = yellow;
  ctx.beginPath();
  ctx.arc(52, 63, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blue;
  ctx.beginPath();
  ctx.arc(52, 63, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = yellow;
  ctx.beginPath();
  ctx.arc(52, 63, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Bold "SAPS / POLICE" (or "METRO / POLICE") text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 31px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isMetro ? 'METRO · POLICE' : 'SAPS / POLICE', 278, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sapsSideDecalTexCache.set(agency, tex);
  return tex;
}

/**
 * Converts a normalized civilian-base GLB model into a South African Police Service (or Metro Police)
 * unit by mounting flush blue/yellow checkered side-stripe decals and a roof-centered LED lightbar.
 */
function attachProceduralSapsLiveryAndLightbar(
  wrapper: THREE.Group,
  clone: THREE.Group,
  normSize: THREE.Vector3,
  agency: 'saps' | 'metro',
  outRedLights?: VehicleLightNode[],
  outBlueLights?: VehicleLightNode[]
) {
  // 1. Body-conforming left & right door stripe decals hugging the scaled sheet metal (~9mm off door skin, never floating at mirror tips)
  const decalW = Math.min(2.75, normSize.z * 0.56);
  const decalH = THREE.MathUtils.clamp(normSize.y * 0.22, 0.26, 0.42);
  const decalY = THREE.MathUtils.clamp(normSize.y * 0.43, 0.54, 0.90);
  const decalZ = normSize.z * 0.015;
  const sampleDoorHalfW = createDoorFlankContourSampler(
    clone,
    normSize,
    decalY - decalH * 0.45,
    decalY + decalH * 0.45
  );

  const decalMat = new THREE.MeshBasicMaterial({
    map: getSapsBattenburgDecalTexture(agency),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });

  const rightGeo = createConformingFlankPlane(decalW, decalH, decalZ, sampleDoorHalfW, 1, false, 0.009);
  const rightDecal = new THREE.Mesh(rightGeo, decalMat);
  rightDecal.position.set(0, decalY, decalZ);
  rightDecal.rotation.y = Math.PI / 2;
  wrapper.add(rightDecal);

  const leftGeo = createConformingFlankPlane(decalW, decalH, decalZ, sampleDoorHalfW, -1, false, 0.009);
  const leftDecal = new THREE.Mesh(leftGeo, decalMat);
  leftDecal.position.set(0, decalY, decalZ);
  leftDecal.rotation.y = -Math.PI / 2;
  wrapper.add(leftDecal);

  // 2. Flashing red & blue LED rooftop lightbar seated flush on the sampled cabin roof sheet metal
  const sampled = sampleCabinRoofMetrics(clone, normSize);
  const roofY = sampled.roofY + 0.025;
  const barZ = sampled.roofZ;
  const barWidth = THREE.MathUtils.clamp(normSize.x * 0.58, 0.96, 1.24);
  const podLen = barWidth * 0.36;

  const barBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(barWidth, 0.065, 0.22), barBaseMat);
  barBase.position.set(0, roofY, barZ);
  wrapper.add(barBase);

  const redPodMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
    roughness: 0.12,
  });
  const bluePodMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.5,
    roughness: 0.12,
  });

  const podGeo = new THREE.CylinderGeometry(0.055, 0.055, podLen, 10);
  podGeo.rotateZ(Math.PI / 2);

  const redPod = new THREE.Mesh(podGeo, redPodMat);
  redPod.position.set(-barWidth * 0.28, roofY + 0.036, barZ);
  const bluePod = new THREE.Mesh(podGeo, bluePodMat);
  bluePod.position.set(barWidth * 0.28, roofY + 0.036, barZ);
  wrapper.add(redPod, bluePod);

  // Align additive red & blue flasher sprites directly onto the roof lightbar pods
  const redSprite = createGlowSprite(0xef4444, 0.96, 0.85);
  redSprite.position.set(-barWidth * 0.28, roofY + 0.075, barZ);
  const blueSprite = createGlowSprite(0x3b82f6, 0.96, 0.85);
  blueSprite.position.set(barWidth * 0.28, roofY + 0.075, barZ);
  wrapper.add(redSprite, blueSprite);

  // Populate/replace light arrays so flashers sync immediately without floating
  if (outRedLights) {
    for (const old of outRedLights) old.parent?.remove(old);
    outRedLights.length = 0;
    outRedLights.push(redPod, redSprite);
  }
  if (outBlueLights) {
    for (const old of outBlueLights) old.parent?.remove(old);
    outBlueLights.length = 0;
    outBlueLights.push(bluePod, blueSprite);
  }
}

function attachAmbulanceRoofLights(
  wrapper: THREE.Group,
  clone: THREE.Group,
  normSize: THREE.Vector3,
  outRedLights?: VehicleLightNode[],
  outBlueLights?: VehicleLightNode[]
) {
  const frontRoof = sampleCabinRoofMetrics(clone, normSize, 0.14, 0.36);
  const boxRoof = sampleCabinRoofMetrics(clone, normSize, -0.42, 0.06);
  const barWidth = THREE.MathUtils.clamp(normSize.x * 0.62, 1.05, 1.38);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 });
  const podGeo = new THREE.CylinderGeometry(0.055, 0.055, barWidth * 0.36, 10);
  podGeo.rotateZ(Math.PI / 2);

  const reds: VehicleLightNode[] = [];
  const whitesOrBlues: VehicleLightNode[] = [];

  const mountAmbBar = (roofY: number, z: number) => {
    const baseY = roofY + 0.024;
    const base = new THREE.Mesh(new THREE.BoxGeometry(barWidth, 0.06, 0.22), housingMat);
    base.position.set(0, baseY, z);
    wrapper.add(base);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
      roughness: 0.12,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.4,
      roughness: 0.12,
    });

    const redPod = new THREE.Mesh(podGeo, redMat);
    redPod.position.set(-barWidth * 0.28, baseY + 0.032, z);
    const whitePod = new THREE.Mesh(podGeo, whiteMat);
    whitePod.position.set(barWidth * 0.28, baseY + 0.032, z);
    wrapper.add(redPod, whitePod);

    const redSprite = createGlowSprite(0xef4444, 0.96, 0.85);
    redSprite.position.set(-barWidth * 0.28, baseY + 0.072, z);
    const whiteSprite = createGlowSprite(0xfef9c3, 0.96, 0.85);
    whiteSprite.position.set(barWidth * 0.28, baseY + 0.072, z);
    wrapper.add(redSprite, whiteSprite);

    reds.push(redPod, redSprite);
    whitesOrBlues.push(whitePod, whiteSprite);
  };

  mountAmbBar(frontRoof.roofY, normSize.z * 0.24);
  mountAmbBar(boxRoof.roofY, -normSize.z * 0.36);

  if (outRedLights) {
    for (const old of outRedLights) old.parent?.remove(old);
    outRedLights.length = 0;
    outRedLights.push(...reds);
  }
  if (outBlueLights) {
    for (const old of outBlueLights) old.parent?.remove(old);
    outBlueLights.length = 0;
    outBlueLights.push(...whitesOrBlues);
  }
}

let cachedDeliveryVanTex: THREE.CanvasTexture | null = null;
function getDeliveryVanDecalTexture(): THREE.CanvasTexture {
  if (cachedDeliveryVanTex) return cachedDeliveryVanTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Express navy + safety-orange courier swoosh for Ford Transit panel van sides
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 22, 512, 68);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 90, 512, 18);
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(0, 14, 512, 8);

  // Bold parcel emblem on left
  ctx.fillStyle = '#f97316';
  ctx.fillRect(28, 34, 44, 44);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 34, 44, 44);
  ctx.beginPath();
  ctx.moveTo(28, 50);
  ctx.lineTo(72, 50);
  ctx.moveTo(50, 34);
  ctx.lineTo(50, 78);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 31px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MZANSI EXPRESS', 92, 50);
  ctx.fillStyle = '#fed7aa';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('CAPE LOGISTICS · PARCEL DELIVERY', 94, 77);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedDeliveryVanTex = tex;
  return tex;
}

function attachProceduralDeliveryLivery(
  wrapper: THREE.Group,
  bodyRef: THREE.Object3D,
  normSize: THREE.Vector3
) {
  const decalW = Math.min(3.1, normSize.z * 0.56);
  const decalH = THREE.MathUtils.clamp(normSize.y * 0.34, 0.44, 0.72);
  const decalY = THREE.MathUtils.clamp(normSize.y * 0.52, 0.85, 1.38);
  const decalZ = -normSize.z * 0.1;
  const sampleDoorHalfW = createDoorFlankContourSampler(
    bodyRef,
    normSize,
    decalY - decalH * 0.42,
    decalY + decalH * 0.42
  );

  const decalMat = new THREE.MeshBasicMaterial({
    map: getDeliveryVanDecalTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });

  const rightGeo = createConformingFlankPlane(decalW, decalH, decalZ, sampleDoorHalfW, 1, false, 0.009);
  const rightDecal = new THREE.Mesh(rightGeo, decalMat);
  rightDecal.position.set(0, decalY, decalZ);
  rightDecal.rotation.y = Math.PI / 2;
  wrapper.add(rightDecal);

  const leftGeo = createConformingFlankPlane(decalW, decalH, decalZ, sampleDoorHalfW, -1, false, 0.009);
  const leftDecal = new THREE.Mesh(leftGeo, decalMat);
  leftDecal.position.set(0, decalY, decalZ);
  leftDecal.rotation.y = -Math.PI / 2;
  wrapper.add(leftDecal);
}

/**
 * Mounts stealth interior blue LED strobe lightbars tucked directly inside the front windshield
 * and rear window glass (used for unmarked Western Cape Traffic GTI & SAPS Detective Nissan 4x4).
 */
function attachHiddenWindowBlueLights(
  wrapper: THREE.Group,
  normSize: THREE.Vector3,
  outRedLights?: VehicleLightNode[],
  outBlueLights?: VehicleLightNode[],
  sampledRoofY?: number
) {
  const isPickupCab = normSize.z > 4.9;
  const effectiveRoofY = sampledRoofY ?? normSize.y;
  const frontBarY = THREE.MathUtils.clamp(effectiveRoofY - 0.26, 1.04, 1.72);
  const frontBarZ = normSize.z * (isPickupCab ? 0.17 : 0.21);
  const rearBarY = THREE.MathUtils.clamp(effectiveRoofY - 0.25, 1.04, 1.72);
  const rearBarZ = isPickupCab ? -normSize.z * 0.36 : -normSize.z * 0.34;

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.55, metalness: 0.4 });
  const ledGeo = new THREE.BoxGeometry(0.16, 0.028, 0.032);
  const housingGeo = new THREE.BoxGeometry(0.48, 0.04, 0.052);

  const phaseALights: VehicleLightNode[] = [];
  const phaseBLights: VehicleLightNode[] = [];

  const mountBar = (y: number, z: number) => {
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.set(0, y, z);
    wrapper.add(housing);

    const leftLedMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.4,
      roughness: 0.12,
    });
    const rightLedMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x2563eb,
      emissiveIntensity: 0.4,
      roughness: 0.12,
    });

    const leftLed = new THREE.Mesh(ledGeo, leftLedMat);
    leftLed.position.set(-0.13, y, z);
    const rightLed = new THREE.Mesh(ledGeo, rightLedMat);
    rightLed.position.set(0.13, y, z);
    wrapper.add(leftLed, rightLed);

    const leftSprite = createGlowSprite(0x3b82f6, 0.64, 0.14);
    leftSprite.position.set(-0.14, y, z + (z >= 0 ? 0.08 : -0.08));
    const rightSprite = createGlowSprite(0x2563eb, 0.64, 0.14);
    rightSprite.position.set(0.14, y, z + (z >= 0 ? 0.08 : -0.08));
    wrapper.add(leftSprite, rightSprite);

    phaseALights.push(leftLed, leftSprite);
    phaseBLights.push(rightLed, rightSprite);
  };

  mountBar(frontBarY, frontBarZ);
  mountBar(rearBarY, rearBarZ);

  if (outRedLights) {
    for (const old of outRedLights) old.parent?.remove(old);
    outRedLights.length = 0;
    outRedLights.push(...phaseALights);
  }
  if (outBlueLights) {
    for (const old of outBlueLights) old.parent?.remove(old);
    outBlueLights.length = 0;
    outBlueLights.push(...phaseBLights);
  }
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

  const chromeLip = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.63, rimStyle === 'steelie' ? 0.018 : 0.022, 10, 28),
    rimMat
  );
  chromeLip.rotation.y = Math.PI / 2;
  chromeLip.position.x = outerFace + side * 0.006;
  g.add(chromeLip);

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

/**
 * Lightweight invisible/point light beams + radial glow flare sprites for headlights & brake lights.
 * Adds ZERO blocky boxes or fake cockpit slabs so every .glb vehicle's real windows & lights shine through.
 */
function attachSharedRigInternals(
  bodyGroup: THREE.Group,
  headlightY = 0.78,
  headlightZ = 2.62,
  rearBrakeZ = -2.62,
  doorX = -0.96,
  halfTrackX = 0.68
) {
  const headlights: VehicleLightNode[] = [];
  [-halfTrackX, halfTrackX].forEach((hx) => {
    const hl = createGlowSprite(0xfef9c3, 0.62, 0.55);
    hl.position.set(hx, headlightY, headlightZ);
    bodyGroup.add(hl);
    headlights.push(hl);
  });

  const headlightSpot = new THREE.SpotLight(0xfff4d6, 0, 95, Math.PI / 3.8, 0.58, 0.9);
  headlightSpot.position.set(0, headlightY + 0.08, headlightZ + 0.05);
  headlightSpot.target.position.set(0, 0.0, 26);
  headlightSpot.castShadow = false;
  bodyGroup.add(headlightSpot);
  bodyGroup.add(headlightSpot.target);

  const headlightBeams: THREE.Mesh[] = [];
  const beamLen = 15;
  const beamGeo = new THREE.ConeGeometry(2.1, beamLen, 16, 1, true);
  beamGeo.translate(0, -beamLen / 2, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamTex = getHeadlightBeamTexture();
  [-halfTrackX, halfTrackX].forEach((hx) => {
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

  const brakeLights: VehicleLightNode[] = [];
  [-halfTrackX * 1.1, halfTrackX * 1.1].forEach((bx) => {
    const bl = createGlowSprite(0xef4444, 0.5, 0.25);
    bl.position.set(bx, headlightY + 0.06, rearBrakeZ);
    bodyGroup.add(bl);
    brakeLights.push(bl);
  });

  // Turn indicators (+X = driver's left, -X = driver's right when facing +Z)
  const indicatorLeft: VehicleLightNode[] = [];
  const flLeft = createGlowSprite(0xf59e0b, 0.48, 0.0);
  flLeft.position.set(halfTrackX * 1.18, headlightY + 0.02, headlightZ - 0.04);
  const rlLeft = createGlowSprite(0xf59e0b, 0.48, 0.0);
  rlLeft.position.set(halfTrackX * 1.2, headlightY + 0.06, rearBrakeZ + 0.02);
  bodyGroup.add(flLeft, rlLeft);
  indicatorLeft.push(flLeft, rlLeft);

  const indicatorRight: VehicleLightNode[] = [];
  const flRight = createGlowSprite(0xf59e0b, 0.48, 0.0);
  flRight.position.set(-halfTrackX * 1.18, headlightY + 0.02, headlightZ - 0.04);
  const rlRight = createGlowSprite(0xf59e0b, 0.48, 0.0);
  rlRight.position.set(-halfTrackX * 1.2, headlightY + 0.06, rearBrakeZ + 0.02);
  bodyGroup.add(flRight, rlRight);
  indicatorRight.push(flRight, rlRight);

  // Cockpit gauges/wheel (kept hidden unless cockpit camera view is active)
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.45, 1.38, 1.76);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.024, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.5 })
  );
  const wheelSpoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.032, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
  );
  steeringWheel.add(wheelRim, wheelSpoke);
  steeringWheel.visible = false;
  bodyGroup.add(steeringWheel);

  const speedNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
  );
  speedNeedle.position.set(0.54, 1.39, 1.86);
  speedNeedle.visible = false;
  bodyGroup.add(speedNeedle);

  const rpmNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  rpmNeedle.position.set(0.36, 1.39, 1.86);
  rpmNeedle.visible = false;
  bodyGroup.add(rpmNeedle);

  const gearStick = new THREE.Group();
  gearStick.position.set(0.12, 1.04, 1.8);
  const stickRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8), chromeMat);
  stickRod.position.y = 0.14;
  const stickKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
  );
  stickKnob.position.y = 0.28;
  gearStick.add(stickRod, stickKnob);
  gearStick.visible = false;
  bodyGroup.add(gearStick);

  const wiperLeft = new THREE.Group();
  const wiperRight = new THREE.Group();
  const driverGroup = new THREE.Group();
  driverGroup.visible = false;

  // Invisible sliding doorway anchor on -X (never draws a solid box over the GLB!)
  const slidingDoor = new THREE.Object3D();
  slidingDoor.position.set(doorX, 1.04, 0.08);
  bodyGroup.add(slidingDoor);

  // 3D Tactical Weapon Rack / Window Mount (9mm Service Pistol + R5 Rifle, shown during SAPS / Metro / Security shifts)
  const cabinWeaponRack = new THREE.Group();
  cabinWeaponRack.visible = false;
  const cabinPistol = build3DPistolMesh();
  cabinPistol.position.set(0.32, 1.36, 0.56);
  cabinPistol.rotation.set(0.05, 0.12, 0);
  cabinPistol.scale.setScalar(1.35);
  const cabinRifle = build3DRifleMesh();
  cabinRifle.position.set(0.16, 1.28, 0.42);
  cabinRifle.rotation.set(-0.22, 0.08, 0);
  cabinRifle.scale.setScalar(1.2);
  cabinWeaponRack.add(cabinPistol, cabinRifle);
  bodyGroup.add(cabinWeaponRack);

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
    indicatorLeft,
    indicatorRight,
    wiperLeft,
    wiperRight,
    driverGroup,
    cabinWeaponRack,
    cabinPistol,
    cabinRifle,
  };
}

function createGaardjieOperator(): {
  rig: PedestrianRig;
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arm: THREE.Group;
  elbow: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
} {
  const rig = createPedestrian(0xeab308, 0x0f172a, {
    role: 'driver',
    seed: 77,
    gender: 'male',
    ageGroup: 'adult',
    build: 'average',
  });
  rig._poseState = { mode: 'gaardjie', phase: 0, elapsed: 0, guiding: false, calling: false, boarding: false };
  return {
    rig,
    group: rig.group,
    torso: rig.torso,
    head: rig.head,
    arm: rig.rightShoulder,
    elbow: rig.rightElbow,
    leftArm: rig.leftShoulder,
    leftElbow: rig.leftElbow,
  };
}

function attachGlbModelIntoRoot(
  targetRoot: THREE.Group,
  wheels: THREE.Group[],
  frontWheelPivots: THREE.Group[],
  path: string,
  fallbackPath: string | undefined,
  opts: Omit<NormalizedGlbBuildOptions, 'outWheels' | 'outFrontPivots'>,
  onUnavailable?: () => void
) {
  const apply = (raw: THREE.Group, resolvedPath: string) => {
    const built = buildNormalizedVehicleFromRaw(raw, resolvedPath, {
      ...opts,
      outWheels: wheels,
      outFrontPivots: frontWheelPivots,
    });
    targetRoot.add(built);
  };

  const sync = getCachedGlbSync(path, fallbackPath);
  if (sync) {
    apply(sync.raw, sync.resolvedPath);
  } else {
    void loadRawGlbWithFallback(path, fallbackPath).then((res) => {
      if (res) apply(res.raw, res.resolvedPath);
      else onUnavailable?.();
    });
  }
}

// --- Toyota Quantum GLX Detailed 16-Seater Cabin Interior & Seated Commuter Avatars ---
let cachedCabinFloorTex: THREE.CanvasTexture | null = null;
function getCabinFloorTexture(): THREE.CanvasTexture {
  if (cachedCabinFloorTex) return cachedCabinFloorTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 512);
  // Subtle rubber tread ribs
  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#0f172a' : '#273449';
    ctx.fillRect(0, y, 256, 6);
  }
  // Left aisle protective checker runner
  ctx.fillStyle = '#334155';
  ctx.fillRect(58, 0, 74, 512);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(56, 0, 4, 512);
  ctx.fillRect(130, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  cachedCabinFloorTex = tex;
  return tex;
}

let cachedSeatFabricTex: THREE.CanvasTexture | null = null;
function getSeatMoquetteTexture(): THREE.CanvasTexture {
  if (cachedSeatFabricTex) return cachedSeatFabricTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      ctx.fillStyle = (x + y) % 32 === 0 ? '#0284c7' : '#334155';
      ctx.fillRect(x + 2, y + 2, 5, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x + 9, y + 9, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedSeatFabricTex = tex;
  return tex;
}

let cachedDashClusterTex: THREE.CanvasTexture | null = null;
function getDashClusterTexture(): THREE.CanvasTexture {
  if (cachedDashClusterTex) return cachedDashClusterTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, 256, 96);
  // Dual dial rings (RPM left, Speedo right)
  [64, 192].forEach((cx, idx) => {
    ctx.strokeStyle = idx === 0 ? '#f59e0b' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 50, 34, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();
    for (let t = 0; t <= 8; t++) {
      const a = Math.PI * 0.8 + (t / 8) * (Math.PI * 1.4);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 26, 50 + Math.sin(a) * 26);
      ctx.lineTo(cx + Math.cos(a) * 32, 50 + Math.sin(a) * 32);
      ctx.stroke();
    }
  });
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(108, 30, 40, 36);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GLX', 128, 45);
  ctx.fillText('D / R', 128, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedDashClusterTex = tex;
  return tex;
}

let cachedRoutePlacardTex: THREE.CanvasTexture | null = null;
function getRoutePlacardTexture(): THREE.CanvasTexture {
  if (cachedRoutePlacardTex) return cachedRoutePlacardTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 52, 256, 12);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAPE TOWN · BELLVILLE', 128, 39);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRoutePlacardTex = tex;
  return tex;
}

interface SharedCabinGeos {
  seatCushion: THREE.BufferGeometry;
  seatInsert: THREE.BufferGeometry;
  seatBack: THREE.BufferGeometry;
  seatBackInsert: THREE.BufferGeometry;
  headrest: THREE.BufferGeometry;
  seatLeg: THREE.BufferGeometry;
  curtainFold: THREE.BufferGeometry;
  handStrapLoop: THREE.BufferGeometry;
  phone: THREE.BufferGeometry;
}

let sharedCabinGeos: SharedCabinGeos | null = null;
function getSharedCabinGeos(): SharedCabinGeos {
  if (sharedCabinGeos) return sharedCabinGeos;
  sharedCabinGeos = {
    seatCushion: tagSharedGeo(new THREE.BoxGeometry(0.38, 0.1, 0.42)),
    seatInsert: tagSharedGeo(new THREE.BoxGeometry(0.28, 0.025, 0.34)),
    seatBack: tagSharedGeo(new THREE.BoxGeometry(0.37, 0.54, 0.09)),
    seatBackInsert: tagSharedGeo(new THREE.BoxGeometry(0.27, 0.42, 0.02)),
    headrest: tagSharedGeo(new THREE.BoxGeometry(0.21, 0.16, 0.075)),
    seatLeg: tagSharedGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.35, 6)),
    curtainFold: tagSharedGeo(new THREE.BoxGeometry(0.055, 0.72, 0.14)),
    handStrapLoop: tagSharedGeo(new THREE.TorusGeometry(0.042, 0.011, 6, 12)),
    phone: tagSharedGeo(new THREE.BoxGeometry(0.046, 0.088, 0.01)),
  };
  return sharedCabinGeos;
}

const QUANTUM_SEAT_LAYOUT: [number, number, number][] = [
  // Ordered cleanly so front window & rear rows fill visually first
  [0.21, 0.44, -1.86],  // 0: Rear bench right-center
  [-0.56, 0.44, 1.18],  // 1: Front co-driver window
  [0.62, 0.44, -1.10],  // 2: Row 4 right window
  [0.58, 0.44, -0.34],  // 3: Row 3 right window
  [-0.21, 0.44, -1.86], // 4: Rear bench left-center
  [0.58, 0.44, 0.42],   // 5: Row 2 right window
  [-0.62, 0.44, -1.10], // 6: Row 4 left window
  [0.62, 0.44, -1.86],  // 7: Rear bench right window
  [0.21, 0.44, -1.10],  // 8: Row 4 right-center
  [0.16, 0.44, -0.34],  // 9: Row 3 right aisle
  [-0.62, 0.44, -1.86], // 10: Rear bench left window
  [0.16, 0.44, 0.42],   // 11: Row 2 right aisle
  [-0.21, 0.44, -1.10], // 12: Row 4 left-center
  [-0.14, 0.44, 1.18],  // 13: Front middle passenger
  [-0.48, 0.44, -0.34], // 14: Row 3 left aisle jump seat
  [-0.48, 0.44, 0.42],  // 15: Row 2 left aisle jump seat
];

export function applySeatedCommuterPose(
  rig: PedestrianRig,
  poseVariant: number,
  hasPhoneMesh = false,
  isDriverWheel = false
) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'seated',
    seatedVariant: isDriverWheel ? 99 : poseVariant,
    hasPhone: hasPhoneMesh,
    seatedSteer: 0,
    seatedPitch: 0,
    seatedRoll: 0,
    seatedHeadYaw: 0,
    seatedHeadPitch: poseVariant === 1 ? 0.22 : 0,
    seatedRideBob: 0,
    phase: 0,
    elapsed: 0,
  };
  applyPoseImmediateIfBound(rig);
}

function createQuantumCabinInterior(stripeColorHex = '#f59e0b'): {
  interiorGroup: THREE.Group;
  driverRig: PedestrianRig;
  cabinSlidingDoor: THREE.Group;
  passengers: CabinPassengerSlot[];
} {
  const g = new THREE.Group();
  const cGeos = getSharedCabinGeos();

  const floorMat = new THREE.MeshStandardMaterial({
    map: getCabinFloorTexture(),
    roughness: 0.92,
    metalness: 0.04,
  });
  const trimSlateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.06 });
  const trimDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.08 });
  const headlinerMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88, side: THREE.DoubleSide });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.14 });
  const steelRailMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const vinylMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.05 });
  const fabricMat = new THREE.MeshStandardMaterial({
    map: getSeatMoquetteTexture(),
    roughness: 0.94,
    metalness: 0.02,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(stripeColorHex).lerp(new THREE.Color(0x7f1d1d), 0.68),
    roughness: 0.88,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
  const domeLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 0.9,
  });
  const windowTintMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Ribbed Cabin Floor & Left Boarding Stepwell
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.05, 4.34), floorMat);
  floor.position.set(0, 0.415, -0.2);
  floor.receiveShadow = true;
  g.add(floor);

  const stepLower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.88), trimDarkMat);
  stepLower.position.set(-0.82, 0.28, 0.16);
  const stepEdge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.88), hazardMat);
  stepEdge.position.set(-0.67, 0.422, 0.16);
  g.add(stepLower, stepEdge);

  // 2. Left & Right Lower Cabin Sidewalls (open doorway gap on -X from z = -0.28 to +0.60)
  const rightWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 4.32), trimSlateMat);
  rightWallLower.position.set(0.91, 0.74, -0.2);
  const leftRearWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 2.08), trimSlateMat);
  leftRearWallLower.position.set(-0.91, 0.74, -1.32);
  const leftFrontWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.36), trimSlateMat);
  leftFrontWallLower.position.set(-0.91, 0.74, 1.28);
  const rearTailLower = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 0.08), trimSlateMat);
  rearTailLower.position.set(0, 0.76, -2.35);
  g.add(rightWallLower, leftRearWallLower, leftFrontWallLower, rearTailLower);

  // 3. Structural Window Pillars + Gathered Taxi Curtains + Subtle Top Tint Band
  const rightPillarZs = [1.65, 0.86, 0.02, -0.78, -1.56, -2.34];
  rightPillarZs.forEach((pz, idx) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.08, 0.11), pillarMat);
    p.position.set(0.91, 1.58, pz);
    g.add(p);
    if (idx > 0 && idx < rightPillarZs.length) {
      const curtain = new THREE.Mesh(cGeos.curtainFold, curtainMat);
      curtain.position.set(0.87, 1.44, pz + 0.09);
      g.add(curtain);
    }
  });
  const leftPillarZs = [1.65, 0.62, -0.29, -0.96, -1.66, -2.34];
  leftPillarZs.forEach((pz, idx) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.08, 0.11), pillarMat);
    p.position.set(-0.91, 1.58, pz);
    g.add(p);
    if (idx >= 3) {
      const curtain = new THREE.Mesh(cGeos.curtainFold, curtainMat);
      curtain.position.set(-0.87, 1.44, pz + 0.09);
      g.add(curtain);
    }
  });

  // Upper header rails & subtle window tint strip (never blocks clear outdoor view)
  const rightHeader = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 4.32), pillarMat);
  rightHeader.position.set(0.91, 2.04, -0.2);
  const leftHeader = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 4.32), pillarMat);
  leftHeader.position.set(-0.91, 2.04, -0.2);
  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 0.1), pillarMat);
  rearHeader.position.set(0, 2.04, -2.35);
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 0.14), pillarMat);
  frontHeader.position.set(0, 2.02, 1.72);
  const tintBandR = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 0.18), windowTintMat);
  tintBandR.position.set(0.89, 1.88, -0.34);
  tintBandR.rotation.y = Math.PI / 2;
  const tintBandL = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.18), windowTintMat);
  tintBandL.position.set(-0.89, 1.88, -1.32);
  tintBandL.rotation.y = Math.PI / 2;
  g.add(rightHeader, leftHeader, rearHeader, frontHeader, tintBandR, tintBandL);

  // 4. Sliding Door Interior Panel (rides flush against steel guide rails via 3 roller brackets)
  const cabinSlidingDoor = new THREE.Group();
  cabinSlidingDoor.position.set(-0.905, 0.44, 0.165);
  const doorLower = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.60, 0.89), trimSlateMat);
  doorLower.position.set(0, 0.30, 0);
  const doorArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.055, 0.56), trimDarkMat);
  doorArmrest.position.set(0.038, 0.48, 0);
  const doorFrameF = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.92, 0.07), pillarMat);
  doorFrameF.position.set(0, 1.06, 0.41);
  const doorFrameB = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.92, 0.07), pillarMat);
  doorFrameB.position.set(0, 1.06, -0.41);
  const doorTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.08, 0.89), pillarMat);
  doorTopBar.position.set(0, 1.48, 0);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.16), steelRailMat);
  doorHandle.position.set(0.044, 0.62, 0.28);

  // Roller carriage brackets linking door cleanly to upper, mid, and lower rails
  const rollerGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.022, 8);
  const upperRollerArm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.026, 0.08), trimDarkMat);
  upperRollerArm.position.set(-0.02, 1.49, 0.31);
  const upperRollerWheel = new THREE.Mesh(rollerGeo, steelRailMat);
  upperRollerWheel.rotation.z = Math.PI / 2;
  upperRollerWheel.position.set(-0.035, 1.49, 0.31);
  const lowerRollerArm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.024, 0.08), trimDarkMat);
  lowerRollerArm.position.set(-0.02, 0.025, 0.31);
  const lowerRollerWheel = new THREE.Mesh(rollerGeo, steelRailMat);
  lowerRollerWheel.rotation.z = Math.PI / 2;
  lowerRollerWheel.position.set(-0.035, 0.025, 0.31);
  const midRollerArm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.028, 0.09), trimDarkMat);
  midRollerArm.position.set(-0.028, 0.60, -0.39);
  const midRollerWheel = new THREE.Mesh(rollerGeo, steelRailMat);
  midRollerWheel.rotation.z = Math.PI / 2;
  midRollerWheel.position.set(-0.05, 0.60, -0.39);
  cabinSlidingDoor.add(
    doorLower,
    doorArmrest,
    doorFrameF,
    doorFrameB,
    doorTopBar,
    doorHandle,
    upperRollerArm,
    upperRollerWheel,
    lowerRollerArm,
    lowerRollerWheel,
    midRollerArm,
    midRollerWheel
  );
  g.add(cabinSlidingDoor);

  // Upper, lower, and center-waist steel sliding door guide tracks along the left doorway
  const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 2.22), steelRailMat);
  upperRail.position.set(-0.94, 1.93, -0.44);
  const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 2.22), steelRailMat);
  lowerRail.position.set(-0.94, 0.455, -0.44);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 1.88), steelRailMat);
  midRail.position.set(-0.975, 1.04, -0.58);
  const railStopRear = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.05), trimDarkMat);
  railStopRear.position.set(-0.94, 1.93, -1.54);
  const railStopMidRear = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, 0.05), trimDarkMat);
  railStopMidRear.position.set(-0.975, 1.04, -1.51);
  // Subtle illuminated doorway grab rail on the front B-pillar so commuters & Gaardjie stand out clearly
  const entryGrabHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8),
    steelRailMat
  );
  entryGrabHandle.position.set(-0.84, 1.24, 0.60);
  g.add(upperRail, lowerRail, midRail, railStopRear, railStopMidRear, entryGrabHandle);

  // 5. High-Roof L2H3 Ceiling Liner, AC Console, Dome Lights & Overhead Grab Rails
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 4.18), headlinerMat);
  roof.position.set(0, 2.13, -0.25);
  const acSpine = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 3.65), pillarMat);
  acSpine.position.set(0, 2.08, -0.35);
  g.add(roof, acSpine);

  [-1.65, -0.45, 0.75].forEach((lz) => {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.42), domeLightMat);
    dome.position.set(0, 2.035, lz);
    g.add(dome);
  });

  [-0.36, 0.36].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 3.15, 8), steelRailMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(rx, 1.94, -0.42);
    g.add(rail);
    [-1.45, -0.68, 0.08, 0.82].forEach((sz) => {
      const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), pillarMat);
      bracket.position.set(rx, 2.02, sz);
      const loop = new THREE.Mesh(cGeos.handStrapLoop, strapMat);
      loop.position.set(rx, 1.87, sz + 0.18);
      loop.rotation.y = Math.PI / 2;
      g.add(bracket, loop);
    });
  });

  // 6. Front Quantum Dashboard Cowl, Gauge Binnacle, Radio Head Unit, Mirror & Route Board
  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 0.38), trimDarkMat);
  dashLower.position.set(0, 0.94, 1.96);
  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.24, 0.44), trimSlateMat);
  dashUpper.position.set(0, 1.24, 1.99);
  const binnacleHood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.26), trimDarkMat);
  binnacleHood.position.set(0.45, 1.41, 1.96);
  const gaugeFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.14),
    new THREE.MeshBasicMaterial({ map: getDashClusterTexture() })
  );
  gaugeFace.position.set(0.45, 1.39, 1.885);
  gaugeFace.rotation.y = Math.PI;
  const radioFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.16, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x020617, emissive: 0x0284c7, emissiveIntensity: 0.45 })
  );
  radioFace.position.set(0, 1.22, 1.77);
  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.32), trimDarkMat);
  centerConsole.position.set(0.1, 0.86, 1.8);
  const routeSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.11, 0.02),
    new THREE.MeshStandardMaterial({ map: getRoutePlacardTexture(), roughness: 0.4 })
  );
  routeSign.position.set(-0.52, 1.4, 1.95);
  routeSign.rotation.y = Math.PI - 0.12;
  const mirrorArm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), trimDarkMat);
  mirrorArm.position.set(0, 1.94, 1.66);
  const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.025), trimDarkMat);
  mirrorHead.position.set(0, 1.88, 1.64);
  g.add(dashLower, dashUpper, binnacleHood, gaugeFace, radioFace, centerConsole, routeSign, mirrorArm, mirrorHead);

  // 7. Driver Bucket Seat + Articulated Seated Driver (shown in Passenger Cabin view)
  const buildSeatMesh = (sx: number, sy: number, sz: number, isDriver = false) => {
    const s = new THREE.Group();
    s.position.set(sx, sy, sz);
    const cushion = new THREE.Mesh(cGeos.seatCushion, vinylMat);
    cushion.position.set(0, 0.37, 0.03);
    const cushionInsert = new THREE.Mesh(cGeos.seatInsert, fabricMat);
    cushionInsert.position.set(0, 0.415, 0.03);

    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.40, -0.15);
    backPivot.rotation.x = -0.14;
    const back = new THREE.Mesh(cGeos.seatBack, vinylMat);
    back.position.set(0, 0.25, 0);
    const backInsert = new THREE.Mesh(cGeos.seatBackInsert, fabricMat);
    backInsert.position.set(0, 0.25, 0.042);
    const headrest = new THREE.Mesh(cGeos.headrest, isDriver ? trimDarkMat : vinylMat);
    headrest.position.set(0, 0.59, 0.01);
    backPivot.add(back, backInsert, headrest);

    [-0.14, 0.14].forEach((lx) => {
      const legF = new THREE.Mesh(cGeos.seatLeg, steelRailMat);
      legF.position.set(lx, 0.175, 0.15);
      const legR = new THREE.Mesh(cGeos.seatLeg, steelRailMat);
      legR.position.set(lx, 0.175, -0.1);
      s.add(legF, legR);
    });
    s.add(cushion, cushionInsert, backPivot);
    return s;
  };

  g.add(buildSeatMesh(0.45, 0.44, 1.16, true));
  const driverRig = createPedestrian(0xf59e0b, 0x0f172a, {
    role: 'driver',
    seed: 3,
    gender: 'male',
    ageGroup: 'adult',
    isSeated: true,
  });
  driverRig.group.position.set(0.45, 0.44, 1.16);
  applySeatedCommuterPose(driverRig, 0, false, true);
  driverRig.group.visible = false;
  g.add(driverRig.group);

  // 8. 16 Passenger Seats + 16 Realistic Skinned Seated Commuter Avatars
  const paxShirts = [
    0x0ea5e9, 0xef4444, 0xf59e0b, 0x22c55e, 0xa855f7, 0xf43f5e, 0xe2e8f0, 0x0284c7,
    0xf97316, 0x10b981, 0xec4899, 0x6366f1, 0xeab308, 0x14b8a6, 0xbe123c, 0x3b82f6,
  ];
  const paxPants = [0x1e293b, 0x0f172a, 0x1e3a8a, 0x3f3f46];
  const passengers: CabinPassengerSlot[] = [];

  QUANTUM_SEAT_LAYOUT.forEach(([sx, sy, sz], idx) => {
    g.add(buildSeatMesh(sx, sy, sz, false));
    const rig = createPedestrian(paxShirts[idx % paxShirts.length], paxPants[idx % paxPants.length], {
      role: 'civilian',
      seed: idx * 7 + 5,
      isSeated: true,
    });
    const seatPos = new THREE.Vector3(sx, sy, sz);
    rig.group.position.copy(seatPos);
    const poseVariant = idx % 5;
    applySeatedCommuterPose(rig, poseVariant, true, false);
    rig.group.visible = false;
    g.add(rig.group);
    passengers.push({
      rig,
      seatPos,
      poseVariant,
      phase: idx * 1.17,
      baseTorsoX: -0.06,
      baseHeadX: poseVariant === 1 ? 0.22 : 0,
    });
  });

  g.visible = false;
  return { interiorGroup: g, driverRig, cabinSlidingDoor, passengers };
}

/**
 * Playable Minibus Taxi Rig — strictly backed by /toyota_hiace_passenger_van_l2h3_glx_2020.glb (5.38m)
 * with zero blocky fallback boxes or procedural box windows, plus detailed 16-seater Quantum GLX cabin interior.
 */
export function createSesfikileTaxi(
  spec: TaxiModelSpec,
  upgrades: UpgradeState,
  _driverLabel?: string,
  wheelDetail: 'hero' | 'lod' = 'hero'
): TaxiRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const glbContainer = new THREE.Group();
  bodyGroup.add(glbContainer);
  root.add(bodyGroup);

  const mainColor = upgrades.customColor || spec.baseColor || '#f8fafc';
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  attachGlbModelIntoRoot(
    glbContainer,
    wheels,
    frontWheelPivots,
    QUANTUM_GLX_2020_GLB_PATH,
    `${ASSET_BASE_URL}models/sesfikile_minibus.glb`,
    {
      targetLength: QUANTUM_GLX_2020_TARGET_LENGTH,
      customColorHex: mainColor,
      allowBodyTint: true,
      hasSaRibbon: true,
      wheelDetail,
      rimColor: 0xf8fafc,
      castShadow: wheelDetail === 'hero',
    },
    () => {
      // Offline cold-start safety net so the player taxi body is never invisible
      const anyCached = findAnyCachedVehicleGlb(REAL_CORE_GLB_PATHS);
      if (anyCached) {
        const built = buildNormalizedVehicleFromRaw(anyCached.raw, anyCached.resolvedPath, {
          targetLength: QUANTUM_GLX_2020_TARGET_LENGTH,
          customColorHex: mainColor,
          allowBodyTint: true,
          hasSaRibbon: true,
          wheelDetail,
          rimColor: 0xf8fafc,
          castShadow: wheelDetail === 'hero',
          outWheels: wheels,
          outFrontPivots: frontWheelPivots,
        });
        glbContainer.add(built);
        return;
      }
      const fb = buildProceduralCivilianModelRig('nissan-4x4', mainColor, wheelDetail, {
        targetLength: QUANTUM_GLX_2020_TARGET_LENGTH,
        rimColor: 0xf8fafc,
      });
      glbContainer.add(fb.group);
      wheels.push(...fb.wheels);
      frontWheelPivots.push(...fb.frontWheelPivots);
    }
  );

  // Build detailed 16-seater Quantum GLX cabin interior + commuter avatars for hero player taxis
  const cabin =
    wheelDetail === 'hero'
      ? createQuantumCabinInterior(spec.stripeColor || '#f59e0b')
      : undefined;
  if (cabin) {
    bodyGroup.add(cabin.interiorGroup);
  }

  // Articulated Cape Town Gaardjie Door Operator standing at left boarding doorway (-X)
  const gaardjie = createGaardjieOperator();
  gaardjie.group.position.set(-0.78, 0.45, 0.36);
  gaardjie.group.rotation.y = -Math.PI / 4;
  bodyGroup.add(gaardjie.group);

  const shared = attachSharedRigInternals(bodyGroup, 0.78, 2.66, -2.66, -0.925, 0.68);

  // Visible Exterior Quantum GLX Left Sliding Door, Black Track Rail & Recessed Doorway Stepwell
  const doorSkinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(mainColor),
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.45,
    clearcoatRoughness: 0.14,
  });
  const doorTrimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.58, metalness: 0.28 });
  const doorChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.88 });
  const doorStripeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.stripeColor || '#f59e0b'),
    roughness: 0.35,
  });
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090f1a,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  // Recessed dark interior doorway backdrop & step sill placed inside glbContainer so it follows exterior shell visibility
  const doorwayCav = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.38, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.92 })
  );
  doorwayCav.position.set(-0.79, 1.12, 0.10);
  const doorwayStep = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.35 })
  );
  doorwayStep.position.set(-0.83, 0.42, 0.10);
  // Fixed black exterior track rail running rearward along the left quarter panel
  const exteriorRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 1.32), doorTrimMat);
  exteriorRail.position.set(-0.942, 1.08, -0.98);
  glbContainer.add(doorwayCav, doorwayStep, exteriorRail);

  // Moving exterior sliding door attached directly to shared.slidingDoor (rest origin y = 1.04)
  const extDoorLower = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.68, 0.94), doorSkinMat);
  extDoorLower.position.set(0, -0.26, 0.02);
  const extDoorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.94), doorStripeMat);
  extDoorStripe.position.set(-0.002, -0.02, 0.02);
  const extDoorUpperFrame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.94), doorTrimMat);
  extDoorUpperFrame.position.set(0, 0.36, 0.02);
  const extDoorWindow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.42, 0.80), doorGlassMat);
  extDoorWindow.position.set(-0.001, 0.37, 0.02);
  const extDoorHeader = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.08, 0.94), doorSkinMat);
  extDoorHeader.position.set(0, 0.66, 0.02);
  const extDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.042, 0.13), doorChromeMat);
  extDoorHandle.position.set(-0.022, -0.02, 0.34);
  const extDoorRoller = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.038, 0.08), doorTrimMat);
  extDoorRoller.position.set(-0.006, 0.04, -0.42);
  shared.slidingDoor.add(
    extDoorLower,
    extDoorStripe,
    extDoorUpperFrame,
    extDoorWindow,
    extDoorHeader,
    extDoorHandle,
    extDoorRoller
  );

  addContactShadow(root, 2.55, 5.75);

  return {
    group: root,
    bodyGroup,
    hiaceBodyMesh: glbContainer,
    cabinInteriorGroup: cabin?.interiorGroup,
    cabinDriverRig: cabin?.driverRig,
    cabinSlidingDoor: cabin?.cabinSlidingDoor,
    cabinPassengers: cabin?.passengers,
    slidingDoor: shared.slidingDoor,
    doorTargetLocal: new THREE.Vector3(-1.16, 0, 0.08),
    gaardjieRig: gaardjie.rig,
    gaardjieGroup: gaardjie.group,
    gaardjieTorso: gaardjie.torso,
    gaardjieHead: gaardjie.head,
    gaardjieArm: gaardjie.arm,
    gaardjieElbow: gaardjie.elbow,
    gaardjieLeftArm: gaardjie.leftArm,
    gaardjieLeftElbow: gaardjie.leftElbow,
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
    indicatorLeft: shared.indicatorLeft,
    indicatorRight: shared.indicatorRight,
    soundSpeakerGlow: null,
    wiperLeft: shared.wiperLeft,
    wiperRight: shared.wiperRight,
    driverGroup: shared.driverGroup,
    cabinWeaponRack: shared.cabinWeaponRack,
    cabinPistol: shared.cabinPistol,
    cabinRifle: shared.cabinRifle,
    glbPath: QUANTUM_GLX_2020_GLB_PATH,
    targetLength: QUANTUM_GLX_2020_TARGET_LENGTH,
  };
}

const hiluxLiveryTexCache = new Map<string, THREE.CanvasTexture>();

function getHiluxPrisonerLiveryTexture(agency: 'SAPS' | 'Metro Police'): THREE.CanvasTexture {
  const key = agency;
  const cached = hiluxLiveryTexCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const isMetro = agency === 'Metro Police';
  const primaryBlue = isMetro ? '#0c2d6b' : '#1d4ed8';
  const accentGold = isMetro ? '#f59e0b' : '#facc15';

  // Transparent background so body paint shines through cleanly
  ctx.clearRect(0, 0, c.width, c.height);

  // Diagonal high-visibility reflective stripe band
  ctx.fillStyle = primaryBlue;
  ctx.fillRect(0, 96, 512, 46);
  ctx.fillStyle = accentGold;
  ctx.fillRect(0, 84, 512, 12);
  ctx.fillRect(0, 142, 512, 10);

  // Reflective amber/blue chevron tail markings
  for (let i = 0; i < 4; i++) {
    const x = 420 + i * 24;
    ctx.fillStyle = i % 2 === 0 ? accentGold : primaryBlue;
    ctx.beginPath();
    ctx.moveTo(x, 84);
    ctx.lineTo(x + 14, 84);
    ctx.lineTo(x + 30, 152);
    ctx.lineTo(x + 16, 152);
    ctx.closePath();
    ctx.fill();
  }

  // Bold badge emblem on the left
  ctx.fillStyle = accentGold;
  ctx.beginPath();
  ctx.arc(54, 118, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = primaryBlue;
  ctx.beginPath();
  ctx.arc(54, 118, 13, 0, Math.PI * 2);
  ctx.fill();

  // Agency Title & Prisoner Transport label
  ctx.fillStyle = primaryBlue;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(isMetro ? 'METRO POLICE' : 'SAPS POLICE', 88, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(isMetro ? 'PRISONER TRANSPORT · CAPE TOWN' : 'PRISONER UNIT · FLYING SQUAD', 88, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  hiluxLiveryTexCache.set(key, tex);
  return tex;
}

/**
 * Smooth Curved 3D Toyota Hilux Double-Cab Prisoner Transporter (non-blocky).
 * Uses beveled ExtrudeGeometry side profiles, rounded roof canopy arches, wheel-arch flares,
 * TubeGeometry chrome bullbar, barred prisoner compartment windows, double rear swing doors,
 * authentic Metro Police / SAPS liveries, flashing lightbar, and 4 rotating/steering wheels.
 */
export function createCurvedHiluxTransporterRig(
  agency: 'SAPS' | 'Metro Police',
  wheelDetail: 'hero' | 'lod' = 'hero'
): EmergencyRig {
  const isMetro = agency === 'Metro Police';
  const root = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const bodyWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.24,
    metalness: 0.14,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: isMetro ? 0xf1f5f9 : 0xeff6ff,
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
  });
  const accentBlueMat = new THREE.MeshStandardMaterial({
    color: isMetro ? 0x0c2d6b : 0x1d4ed8,
    roughness: 0.34,
    metalness: 0.25,
  });
  const accentGoldMat = new THREE.MeshStandardMaterial({
    color: isMetro ? 0xf59e0b : 0xfacc15,
    roughness: 0.32,
    metalness: 0.3,
    emissive: isMetro ? 0x92400e : 0x713f12,
    emissiveIntensity: 0.18,
  });
  const trimDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.18,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const prisonInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.95,
    metalness: 0.1,
  });
  const barSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.85,
  });

  // Helper: extrude a side-profile shape defined in (shapeX = worldZ, shapeY = worldY) symmetrically across X
  const extrudeSideProfile = (
    shape: THREE.Shape,
    width: number,
    bevelThickness: number,
    bevelSize: number,
    curveSegments: number
  ) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: wheelDetail === 'hero' ? 4 : 2,
      curveSegments,
    });
    geo.translate(0, 0, -width / 2);
    // Rotate so shape +X aligns with vehicle forward +Z, shape +Y remains up +Y
    geo.rotateY(-Math.PI / 2);
    return geo;
  };

  // 1. Sculpted Lower Body & Double-Cab Profile (curves hood, windshield, cab roof, curved fender lines)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-2.54, 0.48);
  cabShape.lineTo(2.42, 0.46);
  cabShape.quadraticCurveTo(2.64, 0.48, 2.66, 0.72); // rounded lower front bumper
  cabShape.quadraticCurveTo(2.68, 1.05, 2.48, 1.18); // sculpted nose/grille curve
  cabShape.quadraticCurveTo(2.02, 1.29, 1.46, 1.32); // smooth curved Hilux bonnet
  cabShape.lineTo(0.84, 1.88); // raked aerodynamic windshield A-pillar
  cabShape.quadraticCurveTo(0.68, 1.98, 0.42, 1.98); // smooth windshield header
  cabShape.lineTo(-0.22, 1.98); // double cab roof
  cabShape.quadraticCurveTo(-0.34, 1.96, -0.36, 1.84); // rear cab corner
  cabShape.lineTo(-0.38, 1.28); // step down behind double cab to canopy bed
  cabShape.lineTo(-2.48, 1.26); // bed sill
  cabShape.quadraticCurveTo(-2.62, 1.24, -2.62, 1.08);
  cabShape.lineTo(-2.62, 0.58);
  cabShape.quadraticCurveTo(-2.62, 0.48, -2.54, 0.48);

  const cabMesh = new THREE.Mesh(
    extrudeSideProfile(cabShape, 1.72, 0.08, 0.06, wheelDetail === 'hero' ? 14 : 8),
    bodyWhiteMat
  );
  cabMesh.castShadow = wheelDetail === 'hero';
  cabMesh.receiveShadow = true;
  root.add(cabMesh);

  // Subtle curved bonnet center power-bulge
  const hoodBulgeShape = new THREE.Shape();
  hoodBulgeShape.moveTo(1.36, 1.29);
  hoodBulgeShape.quadraticCurveTo(1.92, 1.34, 2.38, 1.2);
  hoodBulgeShape.lineTo(2.34, 1.14);
  hoodBulgeShape.lineTo(1.36, 1.22);
  const hoodBulge = new THREE.Mesh(
    extrudeSideProfile(hoodBulgeShape, 1.04, 0.04, 0.03, 8),
    bodyWhiteMat
  );
  root.add(hoodBulge);

  // Dark sculpted lower chassis skirt & bumpers
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-2.56, 0.42);
  skirtShape.lineTo(2.54, 0.42);
  skirtShape.quadraticCurveTo(2.68, 0.45, 2.68, 0.66);
  skirtShape.lineTo(2.36, 0.66);
  skirtShape.lineTo(-2.48, 0.64);
  skirtShape.lineTo(-2.65, 0.64);
  skirtShape.quadraticCurveTo(-2.66, 0.44, -2.56, 0.42);
  const skirtMesh = new THREE.Mesh(extrudeSideProfile(skirtShape, 1.76, 0.05, 0.04, 8), trimDarkMat);
  root.add(skirtMesh);

  // 2. Curved Rear Prisoner Transport Canopy (high arched aerodynamic steel shell)
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-2.52, 1.18);
  canopyShape.lineTo(-0.24, 1.18);
  canopyShape.lineTo(-0.24, 1.98);
  canopyShape.quadraticCurveTo(-0.26, 2.18, -0.54, 2.22); // aerodynamic cab-over transition curve
  canopyShape.lineTo(-2.3, 2.22); // tall prisoner bay curved roof
  canopyShape.quadraticCurveTo(-2.58, 2.2, -2.6, 1.94); // rounded rear canopy roof edge
  canopyShape.lineTo(-2.6, 1.28);
  canopyShape.quadraticCurveTo(-2.6, 1.18, -2.52, 1.18);

  const canopyMesh = new THREE.Mesh(
    extrudeSideProfile(canopyShape, 1.74, 0.09, 0.07, wheelDetail === 'hero' ? 14 : 8),
    canopyMat
  );
  canopyMesh.castShadow = wheelDetail === 'hero';
  canopyMesh.receiveShadow = true;
  root.add(canopyMesh);

  // Roofline blue accent stripe wrapping over the curved canopy
  const roofBandShape = new THREE.Shape();
  roofBandShape.moveTo(-2.48, 2.14);
  roofBandShape.lineTo(-0.46, 2.14);
  roofBandShape.lineTo(-0.46, 2.24);
  roofBandShape.quadraticCurveTo(-0.48, 2.29, -0.62, 2.29);
  roofBandShape.lineTo(-2.32, 2.29);
  roofBandShape.quadraticCurveTo(-2.48, 2.28, -2.48, 2.14);
  const roofBand = new THREE.Mesh(extrudeSideProfile(roofBandShape, 1.56, 0.04, 0.03, 8), accentBlueMat);
  root.add(roofBand);

  // 3. Recessed Dark Prisoner Compartment Windows + Horizontal/Vertical Stainless Steel Security Bars
  const sideBarSegs = wheelDetail === 'hero' ? 7 : 5;
  ([-1, 1] as const).forEach((side) => {
    const faceX = side * 0.968;
    // Recessed dark prisoner cell bay backing
    const cellWin = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.5), prisonInteriorMat);
    cellWin.position.set(faceX, 1.84, -1.42);
    cellWin.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(cellWin);

    // Outer rounded steel security frame
    const frameGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6);
    frameGeo.rotateX(Math.PI / 2);
    const topFrame = new THREE.Mesh(frameGeo, trimDarkMat);
    topFrame.position.set(faceX + side * 0.012, 2.09, -1.42);
    const botFrame = new THREE.Mesh(frameGeo, trimDarkMat);
    botFrame.position.set(faceX + side * 0.012, 1.59, -1.42);
    root.add(topFrame, botFrame);

    // Vertical stainless security bars inside window
    const vBarGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.5, 6);
    for (let i = 0; i < sideBarSegs; i++) {
      const bz = -2.2 + (i / (sideBarSegs - 1)) * 1.56;
      const bar = new THREE.Mesh(vBarGeo, barSteelMat);
      bar.position.set(faceX + side * 0.016, 1.84, bz);
      root.add(bar);
    }

    // Center horizontal cross-bar
    const hBarGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.86, 6);
    hBarGeo.rotateX(Math.PI / 2);
    const hBar = new THREE.Mesh(hBarGeo, barSteelMat);
    hBar.position.set(faceX + side * 0.018, 1.84, -1.42);
    root.add(hBar);

    // Double-Cab Side Windows (sloped front + rear door glass)
    const cabGlassShape = new THREE.Shape();
    cabGlassShape.moveTo(-0.18, 1.38);
    cabGlassShape.lineTo(1.24, 1.38);
    cabGlassShape.lineTo(0.78, 1.84);
    cabGlassShape.quadraticCurveTo(0.66, 1.88, 0.44, 1.88);
    cabGlassShape.lineTo(-0.12, 1.88);
    cabGlassShape.quadraticCurveTo(-0.18, 1.86, -0.18, 1.8);
    cabGlassShape.closePath();

    const sideCabGlass = new THREE.Mesh(
      new THREE.ShapeGeometry(cabGlassShape, 6),
      glassMat
    );
    sideCabGlass.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    sideCabGlass.position.x = side * 0.948;
    if (side < 0) sideCabGlass.scale.x = -1;
    root.add(sideCabGlass);

    // B-pillar dividing front & rear cab door windows
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.1), trimDarkMat);
    bPillar.position.set(side * 0.956, 1.62, 0.42);
    root.add(bPillar);

    // High-visibility Livery Decal Band flush against the curved cab/canopy side skin
    const decalMat = new THREE.MeshBasicMaterial({
      map: getHiluxPrisonerLiveryTexture(agency),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const flankDecal = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 0.98), decalMat);
    flankDecal.position.set(side * 0.946, 1.15, -0.78);
    flankDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(flankDecal);

    // Sculpted side mirror
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), trimDarkMat);
    mirrorArm.position.set(side * 0.98, 1.38, 1.04);
    const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), accentBlueMat);
    mirrorCap.scale.set(1.2, 0.72, 0.65);
    mirrorCap.position.set(side * 1.1, 1.4, 1.02);
    root.add(mirrorArm, mirrorCap);
  });

  // 4. Raked Wraparound Front Windshield
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.84), glassMat);
  windshield.position.set(0, 1.62, 1.16);
  windshield.rotation.x = -0.86;
  root.add(windshield);

  // 5. Rear Prisoner Bay Double Swing Doors, Barred Rear Windows & Chrome Step Bumper
  const rearDoorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.45, 0.03), trimDarkMat);
  rearDoorSeam.position.set(0, 1.38, -2.69);
  root.add(rearDoorSeam);

  ([-0.42, 0.42] as const).forEach((rx) => {
    const rearWin = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), prisonInteriorMat);
    rearWin.position.set(rx, 1.84, -2.7);
    rearWin.rotation.y = Math.PI;
    root.add(rearWin);

    [-0.14, 0, 0.14].forEach((bx) => {
      const rBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 6), barSteelMat);
      rBar.position.set(rx + bx, 1.84, -2.71);
      root.add(rBar);
    });

    // Chrome vertical rear lock rod & latch
    const lockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 6), chromeMat);
    lockRod.position.set(rx * 0.25, 1.24, -2.715);
    root.add(lockRod);
  });

  // High-visibility rear safety chevron strip & blue/gold stripe
  const rearGoldBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.11, 0.04), accentGoldMat);
  rearGoldBar.position.set(0, 0.94, -2.695);
  const rearBlueBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.22, 0.04), accentBlueMat);
  rearBlueBar.position.set(0, 1.12, -2.695);
  root.add(rearGoldBar, rearBlueBar);

  // Curved chrome rear step bumper
  const rearStep = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 0.24), chromeMat);
  rearStep.position.set(0, 0.46, -2.74);
  root.add(rearStep);

  // 6. Front Curved Grille, Emblem, Sculpted LED Headlights & TubeGeometry Chrome Bullbar
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.34, 0.08), trimDarkMat);
  grille.position.set(0, 0.96, 2.66);
  const grilleBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.055, 0.095), chromeMat);
  grilleBar1.position.set(0, 1.03, 2.67);
  const grilleBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.045, 0.095), chromeMat);
  grilleBar2.position.set(0, 0.92, 2.67);
  const frontEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 8, 16), chromeMat);
  frontEmblem.position.set(0, 1.03, 2.725);
  root.add(grille, grilleBar1, grilleBar2, frontEmblem);

  // Hood badge stripe
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.025, 0.24), accentBlueMat);
  hoodStripe.position.set(0, 1.255, 2.15);
  hoodStripe.rotation.x = 0.09;
  root.add(hoodStripe);

  // Wraparound TubeGeometry Chrome Bullbar
  const bullCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.84, 0.56, 2.6),
    new THREE.Vector3(-0.86, 1.06, 2.75),
    new THREE.Vector3(-0.42, 1.15, 2.86),
    new THREE.Vector3(0.42, 1.15, 2.86),
    new THREE.Vector3(0.86, 1.06, 2.75),
    new THREE.Vector3(0.84, 0.56, 2.6),
  ]);
  const bullBar = new THREE.Mesh(
    new THREE.TubeGeometry(bullCurve, wheelDetail === 'hero' ? 24 : 14, 0.042, 8, false),
    chromeMat
  );
  root.add(bullBar);

  // Sculpted LED Headlight Lenses + Taillight Lenses
  const hlLensMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });
  const tlLensMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.1,
    roughness: 0.15,
  });
  ([-0.68, 0.68] as const).forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), hlLensMat);
    hl.scale.set(1.38, 0.64, 0.45);
    hl.position.set(lx, 0.99, 2.62);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8), tlLensMat);
    tl.position.set(lx * 1.18, 1.02, -2.67);
    root.add(tl);
  });

  // 7. Curved Flared Wheel Arches + 4 Centered Spinning/Steering Detailed Hilux Wheels
  const wheelRadius = 0.39;
  const wheelWidth = 0.25;
  const archGeo = new THREE.TorusGeometry(wheelRadius + 0.075, 0.068, 8, 16, Math.PI);
  const wheelOffsets: { x: number; z: number; front: boolean; side: -1 | 1 }[] = [
    { x: -0.88, z: 1.66, front: true, side: -1 },
    { x: 0.88, z: 1.66, front: true, side: 1 },
    { x: -0.88, z: -1.56, front: false, side: -1 },
    { x: 0.88, z: -1.56, front: false, side: 1 },
  ];

  wheelOffsets.forEach((wo) => {
    // Rounded wheel-arch flare
    const arch = new THREE.Mesh(archGeo, trimDarkMat);
    arch.position.set(wo.side * 0.9, wheelRadius + 0.03, wo.z);
    arch.rotation.y = Math.PI / 2;
    root.add(arch);

    const wheelGroup = createDetailedTaxiWheel(
      wheelRadius,
      wheelWidth,
      isMetro ? 0xe2e8f0 : 0xcbd5e1,
      wo.side,
      'alloy',
      wheelDetail
    );
    wheelGroup.userData.wheelRadius = wheelRadius;

    if (wo.front) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wo.x, wheelRadius, wo.z);
      steerPivot.add(wheelGroup);
      root.add(steerPivot);
      frontWheelPivots.push(steerPivot);
    } else {
      wheelGroup.position.set(wo.x, wheelRadius, wo.z);
      root.add(wheelGroup);
    }
    wheels.push(wheelGroup);
  });

  // 8. Low-Profile Aerodynamic Rooftop Red/Blue LED Lightbar Housing + Flush Beacons (seated on roof)
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.24), trimDarkMat);
  barBase.position.set(0, 2.045, 0.16);
  const barRedPod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.44, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4, roughness: 0.12 })
  );
  barRedPod.rotation.z = Math.PI / 2;
  barRedPod.position.set(-0.34, 2.09, 0.16);
  const barBluePod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.44, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.4, roughness: 0.12 })
  );
  barBluePod.rotation.z = Math.PI / 2;
  barBluePod.position.set(0.34, 2.09, 0.16);
  const rearBarBase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.18), trimDarkMat);
  rearBarBase.position.set(0, 2.285, -2.28);
  root.add(barBase, barRedPod, barBluePod, rearBarBase);

  const redLights: VehicleLightNode[] = [];
  const blueLights: VehicleLightNode[] = [];
  const roofRed = createGlowSprite(0xef4444, 0.94, 0.78);
  roofRed.position.set(-0.36, 2.13, 0.16);
  const roofBlue = createGlowSprite(0x3b82f6, 0.94, 0.78);
  roofBlue.position.set(0.36, 2.13, 0.16);
  const rearRed = createGlowSprite(0xef4444, 0.76, 0.72);
  rearRed.position.set(-0.32, 2.31, -2.28);
  const rearBlue = createGlowSprite(0x3b82f6, 0.76, 0.72);
  rearBlue.position.set(0.32, 2.31, -2.28);
  root.add(roofRed, roofBlue, rearRed, rearBlue);
  redLights.push(barRedPod, roofRed, rearRed);
  blueLights.push(barBluePod, roofBlue, rearBlue);

  addContactShadow(root, 2.38, 5.75);

  return {
    group: root,
    wheels,
    frontWheelPivots,
    lightRed: roofRed,
    lightBlue: roofBlue,
    redLights,
    blueLights,
    glbPath: isMetro ? 'procedural:hilux-prisoner-metro' : 'procedural:hilux-prisoner-saps',
    targetLength: 5.4,
  };
}

type ProceduralVehicleStyle = 'sedan' | 'ford-ranger' | 'hatchback' | 'nissan-4x4';

function buildProceduralCivilianModelRig(
  style: ProceduralVehicleStyle,
  colorHex: string,
  wheelDetail: 'hero' | 'lod' = 'lod',
  opts?: {
    targetLength?: number;
    sapsLivery?: 'saps' | 'metro';
    hiddenWindowLights?: boolean;
    outWheels?: THREE.Group[];
    outFrontPivots?: THREE.Group[];
    outRedLights?: VehicleLightNode[];
    outBlueLights?: VehicleLightNode[];
    rimColor?: number;
  }
): {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
} {
  const g = new THREE.Group();
  const wheels = opts?.outWheels ?? [];
  const frontWheelPivots = opts?.outFrontPivots ?? [];

  const len =
    opts?.targetLength ||
    (style === 'ford-ranger'
      ? 5.34
      : style === 'nissan-4x4'
        ? 5.24
        : style === 'hatchback'
          ? 4.08
          : 4.62);
  const w = style === 'ford-ranger' || style === 'nissan-4x4' ? 1.92 : style === 'hatchback' ? 1.76 : 1.82;
  const isTruck = style === 'ford-ranger' || style === 'nissan-4x4';
  const bodyH = isTruck ? 0.62 : 0.48;
  const beltY = isTruck ? 1.06 : 0.84;
  const roofY = isTruck ? 1.74 : style === 'hatchback' ? 1.44 : 1.42;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: opts?.sapsLivery ? 0xf8fafc : new THREE.Color(colorHex || '#f8fafc'),
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.55,
    clearcoatRoughness: 0.12,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.68, metalness: 0.18 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.88 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.65 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.55 });

  // Lower body shell
  const lowerLen = isTruck ? len * 0.96 : len * 0.97;
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, lowerLen), paintMat);
  lowerBody.position.set(0, beltY - bodyH * 0.5, 0);
  lowerBody.castShadow = wheelDetail === 'hero';
  g.add(lowerBody);

  // Sloped hood deck
  const hoodLen = isTruck ? len * 0.28 : len * 0.27;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.11, hoodLen), paintMat);
  hood.position.set(0, beltY + 0.03, len * 0.31);
  hood.rotation.x = 0.07;
  g.add(hood);

  // Cabin upper greenhouse
  const cabLen = isTruck ? len * 0.39 : style === 'hatchback' ? len * 0.56 : len * 0.45;
  const cabZ = isTruck ? len * 0.03 : style === 'hatchback' ? -len * 0.07 : -len * 0.04;
  const cabH = roofY - beltY;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, cabH, cabLen), paintMat);
  cabin.position.set(0, beltY + cabH * 0.5, cabZ);
  cabin.castShadow = wheelDetail === 'hero';
  g.add(cabin);

  // Flush glazed windows (front windshield, rear window, and side windows)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, cabH * 0.88), glassMat);
  frontGlass.position.set(0, beltY + cabH * 0.52, cabZ + cabLen * 0.5 + 0.015);
  frontGlass.rotation.x = -0.34;
  g.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, cabH * 0.82), glassMat);
  rearGlass.position.set(0, beltY + cabH * 0.52, cabZ - cabLen * 0.5 - 0.015);
  rearGlass.rotation.y = Math.PI;
  rearGlass.rotation.x = isTruck ? -0.05 : -0.38;
  g.add(rearGlass);

  const sideWinGeo = new THREE.PlaneGeometry(cabLen * 0.84, cabH * 0.68);
  const sideWinR = new THREE.Mesh(sideWinGeo, glassMat);
  sideWinR.position.set(w * 0.435, beltY + cabH * 0.53, cabZ);
  sideWinR.rotation.y = Math.PI / 2;
  const sideWinL = new THREE.Mesh(sideWinGeo, glassMat);
  sideWinL.position.set(-w * 0.435, beltY + cabH * 0.53, cabZ);
  sideWinL.rotation.y = -Math.PI / 2;
  g.add(sideWinR, sideWinL);

  if (style === 'hatchback') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.06, 0.22), trimMat);
    spoiler.position.set(0, roofY + 0.02, cabZ - cabLen * 0.51);
    g.add(spoiler);
  } else if (style === 'sedan') {
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.14, len * 0.2), paintMat);
    trunk.position.set(0, beltY + 0.03, -len * 0.36);
    g.add(trunk);
  } else if (isTruck) {
    // Open rear pickup load bed cavity + sports rollbar + side steps
    const bedDepth = len * 0.33;
    const bedLiner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.14, bedDepth), trimMat);
    bedLiner.position.set(0, beltY - 0.02, -len * 0.3);
    g.add(bedLiner);

    const rollbar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.42, 0.08), style === 'nissan-4x4' ? chromeMat : trimMat);
    rollbar.position.set(0, beltY + 0.24, cabZ - cabLen * 0.52);
    g.add(rollbar);

    [-1, 1].forEach((side) => {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, len * 0.38), trimMat);
      step.position.set(side * (w * 0.52), 0.34, cabZ);
      g.add(step);
    });
  }

  // Front & rear bumpers + grille + headlamps + taillamps
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, 0.22, 0.16), trimMat);
  frontBumper.position.set(0, 0.4, len * 0.485);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, 0.22, 0.16), trimMat);
  rearBumper.position.set(0, 0.4, -len * 0.485);
  g.add(frontBumper, rearBumper);

  const grilleMat = style === 'nissan-4x4' || style === 'sedan' ? chromeMat : trimMat;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, isTruck ? 0.3 : 0.2, 0.06), grilleMat);
  grille.position.set(0, beltY - 0.2, len * 0.49);
  g.add(grille);

  if (style === 'ford-ranger') {
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.06, 0.08), paintMat);
    crossbar.position.set(0, beltY - 0.2, len * 0.5);
    g.add(crossbar);
  }

  [-1, 1].forEach((side) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.06), headMat);
    hl.position.set(side * (w * 0.34), beltY - 0.18, len * 0.49);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), tailMat);
    tl.position.set(side * (w * 0.37), beltY - 0.14, -len * 0.49);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.16), paintMat);
    mirror.position.set(side * (w * 0.52), beltY + 0.12, cabZ + cabLen * 0.32);
    g.add(hl, tl, mirror);
  });

  // 4 detailed spinning wheels
  const wheelRadius = isTruck ? 0.39 : 0.33;
  const wheelWidth = isTruck ? 0.25 : 0.21;
  const frontZ = len * 0.31;
  const rearZ = -len * 0.31;
  const trackHalfW = w * 0.44;
  const wheelCoords: [number, number, number, boolean, -1 | 1][] = [
    [-trackHalfW, wheelRadius, frontZ, true, -1],
    [trackHalfW, wheelRadius, frontZ, true, 1],
    [-trackHalfW, wheelRadius, rearZ, false, -1],
    [trackHalfW, wheelRadius, rearZ, false, 1],
  ];
  for (const [wx, wy, wz, isFront, side] of wheelCoords) {
    const wh = createDetailedTaxiWheel(wheelRadius, wheelWidth, opts?.rimColor ?? 0xcbd5e1, side, 'alloy', wheelDetail);
    wh.userData.wheelRadius = wheelRadius;
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);
      steerPivot.add(wh);
      g.add(steerPivot);
      frontWheelPivots.push(steerPivot);
      wheels.push(wh);
    } else {
      wh.position.set(wx, wy, wz);
      g.add(wh);
      wheels.push(wh);
    }
  }

  const normSize = new THREE.Vector3(w, roofY, len);
  if (opts?.sapsLivery) {
    attachProceduralSapsLiveryAndLightbar(
      g,
      g,
      normSize,
      opts.sapsLivery,
      opts.outRedLights,
      opts.outBlueLights
    );
  } else if (opts?.hiddenWindowLights) {
    attachHiddenWindowBlueLights(g, normSize, opts.outRedLights, opts.outBlueLights);
  }

  return { group: g, wheels, frontWheelPivots };
}

export function createPoliceVehicle(
  agency: 'SAPS' | 'Metro Police',
  chassisOrId: string = 'metro-navara-2021',
  wheelDetail: 'hero' | 'lod' = 'hero',
  rosterEntry?: GlbVehicleRosterEntry
): EmergencyRig {
  const entry =
    rosterEntry ||
    EMERGENCY_GLB_MODELS.find((e) => e.id === chassisOrId) ||
    EMERGENCY_GLB_MODELS.find((e) =>
      agency === 'Metro Police' ? e.id === 'metro-navara-2021' : e.id === 'saps-navara-2021'
    ) ||
    EMERGENCY_GLB_MODELS[0];

  const defaultGlbFallback =
    entry.fallbackPath && !entry.fallbackPath.startsWith('procedural:')
      ? entry.fallbackPath
      : entry.targetLength >= 4.85
        ? `${ASSET_BASE_URL}2018_ford_everestendeavour.glb`
        : `${ASSET_BASE_URL}2014_volkswagen_golf_gti_mk7.glb`;

  const g = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const isUnmarked = Boolean(entry.hiddenWindowLights);
  const resolvedAgency: 'SAPS' | 'Metro Police' =
    entry.kind === 'metro' ? 'Metro Police' : entry.kind === 'saps' ? 'SAPS' : agency;
  const sapsLivery: 'saps' | 'metro' | undefined = isUnmarked
    ? undefined
    : entry.sapsLivery ?? (resolvedAgency === 'Metro Police' ? 'metro' : 'saps');

  const redLights: VehicleLightNode[] = [];
  const blueLights: VehicleLightNode[] = [];
  addContactShadow(g, 2.35, entry.targetLength + 0.25);

  attachGlbModelIntoRoot(
    g,
    wheels,
    frontWheelPivots,
    entry.path,
    defaultGlbFallback,
    {
      targetLength: entry.targetLength,
      allowBodyTint: entry.allowBodyTint ?? Boolean(sapsLivery),
      customColorHex: sapsLivery ? '#f8fafc' : entry.defaultColor,
      sapsLivery,
      hiddenWindowLights: isUnmarked,
      hasSaRibbon: false,
      wheelDetail,
      rimColor: 0xcbd5e1,
      castShadow: wheelDetail === 'hero',
      headingOffset: entry.headingOffset,
      outRedLights: redLights,
      outBlueLights: blueLights,
    },
    () => {
      // Offline cold-start safety net: try any already-cached real 3D vehicle GLB before falling back
      const anyCached = findAnyCachedVehicleGlb([
        defaultGlbFallback,
        `${ASSET_BASE_URL}2018_ford_everestendeavour.glb`,
        `${ASSET_BASE_URL}2014_volkswagen_golf_gti_mk7.glb`,
        `${ASSET_BASE_URL}ford_transit_l2h2.glb`,
        ...REAL_CORE_GLB_PATHS,
      ]);
      if (anyCached) {
        const built = buildNormalizedVehicleFromRaw(anyCached.raw, anyCached.resolvedPath, {
          targetLength: entry.targetLength,
          allowBodyTint: true,
          customColorHex: sapsLivery ? '#f8fafc' : entry.defaultColor,
          sapsLivery,
          hiddenWindowLights: isUnmarked,
          hasSaRibbon: false,
          wheelDetail,
          rimColor: 0xcbd5e1,
          castShadow: wheelDetail === 'hero',
          outWheels: wheels,
          outFrontPivots: frontWheelPivots,
          outRedLights: redLights,
          outBlueLights: blueLights,
        });
        g.add(built);
        return;
      }
      // Last-resort offline-only guard so the police vehicle body never disappears if zero GLBs are cached
      const fb = createCurvedHiluxTransporterRig(resolvedAgency, wheelDetail);
      g.add(fb.group);
      wheels.push(...fb.wheels);
      frontWheelPivots.push(...fb.frontWheelPivots);
      if (fb.redLights) redLights.push(...fb.redLights);
      if (fb.blueLights) blueLights.push(...fb.blueLights);
    }
  );

  // Seated officer in SAPS/Metro Police 3D model uniform (right-hand drive)
  const isSuvOrBakkie = entry.targetLength >= 4.75;
  const sapsDriver = createPedestrian(0x1d4ed8, 0x0f172a, {
    role: 'saps',
    seed: resolvedAgency === 'Metro Police' ? 9 : 4,
    isSeated: true,
  });
  sapsDriver.group.scale.setScalar(0.84);
  sapsDriver.group.position.set(0.36, isSuvOrBakkie ? 0.34 : 0.16, 0.24);
  applySeatedCommuterPose(sapsDriver, 0, false, true);
  sapsDriver.group.name = 'SapsUniformDriver';
  g.add(sapsDriver.group);

  return {
    group: g,
    wheels,
    frontWheelPivots,
    lightRed: redLights[0],
    lightBlue: blueLights[0],
    redLights,
    blueLights,
    glbPath: entry.path,
    targetLength: entry.targetLength,
  };
}

export function createSecuritySuv(
  wheelDetail: 'hero' | 'lod' = 'hero',
  _skipHeavyGlb = false,
  rosterEntry?: GlbVehicleRosterEntry
): EmergencyRig {
  const entry =
    rosterEntry ||
    EMERGENCY_GLB_MODELS.find((e) => e.id === 'trt-chevrolet-trailblazer') ||
    {
      id: 'trt-chevrolet-trailblazer',
      label: 'SAPS TRT Chevrolet Trailblazer V8 (Unmarked)',
      path: TRT_TRAILBLAZER_GLB_PATH,
      fallbackPath: TACTICAL_EVEREST_GLB_PATH,
      targetLength: 4.92,
      kind: 'security' as DrivableVehicleKind,
      trafficKind: 'security' as const,
      sirenStyle: 'saps' as const,
      hiddenWindowLights: true,
      allowBodyTint: true,
      defaultColor: '#0b0f17',
    };

  const g = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const redLights: VehicleLightNode[] = [];
  const blueLights: VehicleLightNode[] = [];

  attachGlbModelIntoRoot(
    g,
    wheels,
    frontWheelPivots,
    entry.path,
    entry.fallbackPath,
    {
      targetLength: entry.targetLength,
      allowBodyTint: true,
      customColorHex: entry.defaultColor || '#0b0f17',
      hiddenWindowLights: true,
      hasSaRibbon: false,
      wheelDetail,
      rimColor: 0x94a3b8,
      castShadow: wheelDetail === 'hero',
      headingOffset: entry.headingOffset,
      outRedLights: redLights,
      outBlueLights: blueLights,
    },
    () => {
      // Offline safety net: normal black unmarked SUV with stealth interior blue lights
      const anyCached = findAnyCachedVehicleGlb([
        TRT_TRAILBLAZER_GLB_PATH,
        TRT_SUBURBAN_GLB_PATH,
        TACTICAL_EVEREST_GLB_PATH,
        `${ASSET_BASE_URL}nissan_4x4.glb`,
        ...REAL_CORE_GLB_PATHS,
      ]);
      if (anyCached) {
        const built = buildNormalizedVehicleFromRaw(anyCached.raw, anyCached.resolvedPath, {
          targetLength: entry.targetLength,
          allowBodyTint: true,
          customColorHex: '#0b0f17',
          hiddenWindowLights: true,
          hasSaRibbon: false,
          wheelDetail,
          rimColor: 0x94a3b8,
          castShadow: wheelDetail === 'hero',
          outWheels: wheels,
          outFrontPivots: frontWheelPivots,
          outRedLights: redLights,
          outBlueLights: blueLights,
        });
        g.add(built);
        return;
      }
      const fb = buildProceduralCivilianModelRig('nissan-4x4', '#0b0f17', wheelDetail, {
        targetLength: entry.targetLength,
        rimColor: 0x94a3b8,
        hiddenWindowLights: true,
        outRedLights: redLights,
        outBlueLights: blueLights,
      });
      g.add(fb.group);
      wheels.push(...fb.wheels);
      frontWheelPivots.push(...fb.frontWheelPivots);
    }
  );

  addContactShadow(g, 2.35, entry.targetLength + 0.25);

  // Seated officer in black unmarked SAPS Tactical Response uniform (right-hand drive)
  const trtDriver = createPedestrian(0x0f172a, 0x09090b, {
    role: 'security',
    seed: 12,
    isSeated: true,
  });
  trtDriver.group.scale.setScalar(0.84);
  trtDriver.group.position.set(0.38, 0.36, 0.22);
  applySeatedCommuterPose(trtDriver, 0, false, true);
  trtDriver.group.name = 'SapsTacticalResponseDriver';
  g.add(trtDriver.group);

  return {
    group: g,
    wheels,
    frontWheelPivots,
    lightRed: redLights[0],
    lightBlue: blueLights[0],
    redLights,
    blueLights,
    glbPath: entry.path,
    targetLength: entry.targetLength,
  };
}

export function createMetroAmbulance(
  wheelDetail: 'hero' | 'lod' = 'hero',
  _skipHeavyGlb = false,
  rosterEntry?: GlbVehicleRosterEntry
): EmergencyRig {
  const entry =
    rosterEntry ||
    EMERGENCY_GLB_MODELS.find((e) => e.id === 'wc-ems-ambulance') ||
    {
      id: 'wc-ems-ambulance',
      label: 'WC EMS 10177 Ambulance',
      path: AMBULANCE_GLB_PATH,
      fallbackPath: `${ASSET_BASE_URL}ford_transit_l2h2.glb`,
      targetLength: 5.6,
      kind: 'ambulance' as DrivableVehicleKind,
      trafficKind: 'ambulance' as const,
      sirenStyle: 'ambulance' as const,
    };

  const g = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const redLights: VehicleLightNode[] = [];
  const blueLights: VehicleLightNode[] = [];

  attachGlbModelIntoRoot(
    g,
    wheels,
    frontWheelPivots,
    entry.path,
    entry.fallbackPath,
    {
      targetLength: entry.targetLength,
      allowBodyTint: false,
      hasSaRibbon: false,
      ambulanceLights: entry.ambulanceLights ?? true,
      wheelDetail,
      rimColor: 0xcbd5e1,
      castShadow: wheelDetail === 'hero',
      headingOffset: entry.headingOffset,
      outRedLights: redLights,
      outBlueLights: blueLights,
    },
    () => {
      // Offline safety net so the EMS Ambulance body never disappears
      const anyCached = findAnyCachedVehicleGlb([
        `${ASSET_BASE_URL}ford_transit_l2h2.glb`,
        AMBULANCE_GLB_PATH,
        ...REAL_CORE_GLB_PATHS,
      ]);
      if (anyCached) {
        const built = buildNormalizedVehicleFromRaw(anyCached.raw, anyCached.resolvedPath, {
          targetLength: entry.targetLength,
          allowBodyTint: true,
          customColorHex: '#f8fafc',
          hasSaRibbon: false,
          ambulanceLights: true,
          wheelDetail,
          rimColor: 0xcbd5e1,
          castShadow: wheelDetail === 'hero',
          outWheels: wheels,
          outFrontPivots: frontWheelPivots,
          outRedLights: redLights,
          outBlueLights: blueLights,
        });
        g.add(built);
        return;
      }
      const fb = buildProceduralCivilianModelRig('nissan-4x4', '#f8fafc', wheelDetail, {
        targetLength: entry.targetLength,
        rimColor: 0xcbd5e1,
      });
      attachAmbulanceRoofLights(fb.group, fb.group, new THREE.Vector3(1.92, 1.74, entry.targetLength), redLights, blueLights);
      g.add(fb.group);
      wheels.push(...fb.wheels);
      frontWheelPivots.push(...fb.frontWheelPivots);
    }
  );

  addContactShadow(g, 2.55, entry.targetLength + 0.25);

  return {
    group: g,
    wheels,
    frontWheelPivots,
    lightRed: redLights[0],
    lightBlue: blueLights[0],
    redLights,
    blueLights,
    glbPath: entry.path,
    targetLength: entry.targetLength,
  };
}

export function createCivilianVehicle(
  kind: 'sedan' | 'bakkie' | 'rival-taxi' | 'suv' | 'security' | string = 'sedan',
  colorHex = '#f8fafc',
  wheelDetail: 'hero' | 'lod' = 'lod',
  rosterEntry?: GlbVehicleRosterEntry
): {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  modelPath: string;
  targetLength: number;
} {
  if (kind === 'security' || kind === 'suv') {
    const sec = createSecuritySuv(wheelDetail, false, rosterEntry);
    return {
      group: sec.group,
      wheels: sec.wheels,
      frontWheelPivots: sec.frontWheelPivots,
      modelPath: sec.glbPath || TRT_TRAILBLAZER_GLB_PATH,
      targetLength: sec.targetLength || 4.92,
    };
  }

  let entry = rosterEntry;
  if (!entry) {
    const normalizedKind = kind === 'minibus' || kind === 'taxi' ? 'rival-taxi' : kind;
    const pool = TRAFFIC_GLB_MODELS.filter((m) => m.trafficKind === normalizedKind);
    entry =
      pool[0] ||
      TRAFFIC_GLB_MODELS.find((m) => m.kind === normalizedKind) ||
      TRAFFIC_GLB_MODELS[0];
  }

  const g = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const resolvedColor = colorHex || entry.defaultColor || '#f8fafc';
  const rimColor = entry.hasSaRibbon ? 0xf8fafc : 0xcbd5e1;

  const buildProcFallback = (procPath: string) => {
    const procStyle: ProceduralVehicleStyle =
      procPath === 'procedural:ford-ranger'
        ? 'ford-ranger'
        : procPath === 'procedural:hatchback'
          ? 'hatchback'
          : procPath === 'procedural:nissan-4x4'
            ? 'nissan-4x4'
            : 'sedan';
    const proc = buildProceduralCivilianModelRig(procStyle, resolvedColor, wheelDetail, {
      targetLength: entry.targetLength,
      rimColor,
    });
    g.add(proc.group);
    wheels.push(...proc.wheels);
    frontWheelPivots.push(...proc.frontWheelPivots);
  };

  if (entry.path.startsWith('procedural:')) {
    buildProcFallback(entry.path);
  } else {
    attachGlbModelIntoRoot(
      g,
      wheels,
      frontWheelPivots,
      entry.path,
      entry.fallbackPath,
      {
        targetLength: entry.targetLength,
        customColorHex: resolvedColor,
        allowBodyTint: entry.allowBodyTint ?? true,
        hasSaRibbon: entry.hasSaRibbon ?? false,
        deliveryLivery: entry.deliveryLivery ?? false,
        wheelDetail,
        rimColor,
        castShadow: wheelDetail === 'hero',
        headingOffset: entry.headingOffset,
      },
      () => {
        const fb = entry.fallbackPath?.startsWith('procedural:')
          ? entry.fallbackPath
          : entry.kind === 'bakkie'
            ? 'procedural:ford-ranger'
            : 'procedural:sedan';
        buildProcFallback(fb);
      }
    );
  }

  addContactShadow(g, 2.35, entry.targetLength + 0.25);
  return {
    group: g,
    wheels,
    frontWheelPivots,
    modelPath: entry.path,
    targetLength: entry.targetLength,
  };
}

/**
 * Unified Drivable Vehicle Factory so the driver can get into & drive ANY GLB vehicle in Cape Town
 * without replacing or covering .glb windows/lights with blocky shapes.
 */
export function createDrivableVehicleRig(
  kind: DrivableVehicleKind,
  spec: TaxiModelSpec,
  upgrades: UpgradeState,
  colorHex = '#f8fafc',
  driverLabel?: string,
  glbPath?: string,
  targetLength?: number,
  rosterId?: string
): TaxiRig {
  if (kind === 'taxi' && (!glbPath || glbPath === QUANTUM_GLX_2020_GLB_PATH)) {
    return createSesfikileTaxi(spec, upgrades, driverLabel, 'hero');
  }

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const glbContainer = new THREE.Group();
  bodyGroup.add(glbContainer);
  root.add(bodyGroup);

  let visualWheels: THREE.Group[] = [];
  let frontWheelPivots: THREE.Group[] = [];
  let lightRed: VehicleLightNode | undefined;
  let lightBlue: VehicleLightNode | undefined;
  let redLights: VehicleLightNode[] | undefined;
  let blueLights: VehicleLightNode[] | undefined;
  let resolvedLength = targetLength || 4.9;
  let resolvedPath = glbPath;

  const allEntries = [...TRAFFIC_GLB_MODELS, ...EMERGENCY_GLB_MODELS];
  const rosterMatch = rosterId
    ? allEntries.find((m) => m.id === rosterId)
    : glbPath
      ? allEntries.find((m) => m.path === glbPath && m.kind === kind) ||
        allEntries.find((m) => m.path === glbPath || m.fallbackPath === glbPath)
      : undefined;

  if (kind === 'saps' || kind === 'metro') {
    const em = createPoliceVehicle(
      kind === 'saps' ? 'SAPS' : 'Metro Police',
      rosterMatch?.id || (kind === 'saps' ? 'saps-navara-2021' : 'metro-navara-2021'),
      'hero',
      rosterMatch
    );
    glbContainer.add(em.group);
    visualWheels = em.wheels;
    frontWheelPivots = em.frontWheelPivots;
    lightRed = em.lightRed;
    lightBlue = em.lightBlue;
    redLights = em.redLights;
    blueLights = em.blueLights;
    resolvedLength = em.targetLength || 5.33;
    resolvedPath = em.glbPath;
  } else if (kind === 'ambulance') {
    const amb = createMetroAmbulance('hero', false, rosterMatch);
    glbContainer.add(amb.group);
    visualWheels = amb.wheels;
    frontWheelPivots = amb.frontWheelPivots;
    lightRed = amb.lightRed;
    lightBlue = amb.lightBlue;
    redLights = amb.redLights;
    blueLights = amb.blueLights;
    resolvedLength = amb.targetLength || 5.6;
    resolvedPath = amb.glbPath;
  } else if (kind === 'security') {
    const sec = createSecuritySuv('hero', false, rosterMatch);
    glbContainer.add(sec.group);
    visualWheels = sec.wheels;
    frontWheelPivots = sec.frontWheelPivots;
    lightRed = sec.lightRed;
    lightBlue = sec.lightBlue;
    redLights = sec.redLights;
    blueLights = sec.blueLights;
    resolvedLength = sec.targetLength || 4.9;
    resolvedPath = sec.glbPath;
  } else {
    const civKind = kind === 'taxi' ? 'rival-taxi' : kind === 'bakkie' ? 'bakkie' : 'sedan';
    const civ = createCivilianVehicle(civKind, colorHex, 'hero', rosterMatch);
    glbContainer.add(civ.group);
    visualWheels = civ.wheels;
    frontWheelPivots = civ.frontWheelPivots;
    resolvedLength = civ.targetLength;
    resolvedPath = civ.modelPath;
  }

  const hlZ = resolvedLength * 0.48;
  const blZ = -resolvedLength * 0.48;
  const hlY = kind === 'sedan' ? 0.68 : 0.78;
  const shared = attachSharedRigInternals(bodyGroup, hlY, hlZ, blZ, -0.96, kind === 'sedan' ? 0.62 : 0.68);

  return {
    group: root,
    bodyGroup,
    hiaceBodyMesh: glbContainer,
    slidingDoor: shared.slidingDoor,
    doorTargetLocal: new THREE.Vector3(-1.05, 0, -0.1),
    steeringWheel: shared.steeringWheel,
    speedNeedle: shared.speedNeedle,
    rpmNeedle: shared.rpmNeedle,
    gearStick: shared.gearStick,
    wheels: visualWheels,
    frontWheelPivots,
    headlights: shared.headlights,
    headlightSpot: shared.headlightSpot,
    headlightBeams: shared.headlightBeams,
    brakeLights: shared.brakeLights,
    indicatorLeft: shared.indicatorLeft,
    indicatorRight: shared.indicatorRight,
    soundSpeakerGlow: null,
    wiperLeft: shared.wiperLeft,
    wiperRight: shared.wiperRight,
    driverGroup: shared.driverGroup,
    cabinWeaponRack: shared.cabinWeaponRack,
    cabinPistol: shared.cabinPistol,
    cabinRifle: shared.cabinRifle,
    lightRed,
    lightBlue,
    redLights,
    blueLights,
    glbPath: resolvedPath,
    targetLength: resolvedLength,
  };
}

// Unused helper retained solely to avoid breaking reference checks
void SAPS_HILUX_GLB_PATH;


// --- Skinned GLB Human & Police Character System (SkeletonUtils.clone + AnimationMixer + Bone Kinematics) ---
function tagSharedGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.userData = { ...(geo.userData || {}), sharedPool: true };
  return geo;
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
const SA_ELDER_HAIR_COLORS = [0xd4d4d8, 0x9ca3af, 0x71717a];

export type HumanRole = 'civilian' | 'saps' | 'security' | 'driver';
export type HumanHairStyle =
  | 'afro'
  | 'fade'
  | 'braids'
  | 'bob'
  | 'doek'
  | 'beanie'
  | 'cap'
  | 'flatcap'
  | 'bald'
  | 'saps-cap';

interface SharedWeaponGeos {
  pistolFrame: THREE.BufferGeometry;
  pistolSlide: THREE.BufferGeometry;
  pistolBarrel: THREE.BufferGeometry;
  pistolGrip: THREE.BufferGeometry;
  pistolGuard: THREE.BufferGeometry;
  pistolMagBase: THREE.BufferGeometry;
  pistolSight: THREE.BufferGeometry;
  rifleUpper: THREE.BufferGeometry;
  rifleLower: THREE.BufferGeometry;
  rifleHandguard: THREE.BufferGeometry;
  rifleBarrel: THREE.BufferGeometry;
  rifleMuzzle: THREE.BufferGeometry;
  rifleGasBlock: THREE.BufferGeometry;
  rifleStockTube: THREE.BufferGeometry;
  rifleStockPad: THREE.BufferGeometry;
  rifleMag: THREE.BufferGeometry;
  rifleGrip: THREE.BufferGeometry;
  rifleForegrip: THREE.BufferGeometry;
  rifleRail: THREE.BufferGeometry;
  rifleOpticBody: THREE.BufferGeometry;
  rifleOpticLens: THREE.BufferGeometry;
}

let sharedWeaponGeos: SharedWeaponGeos | null = null;
function getSharedWeaponGeos(): SharedWeaponGeos {
  if (sharedWeaponGeos) return sharedWeaponGeos;
  sharedWeaponGeos = {
    // 9mm Service Pistol (Z88 / Glock-style)
    pistolFrame: tagSharedGeo(new THREE.BoxGeometry(0.032, 0.024, 0.2)),
    pistolSlide: tagSharedGeo(new THREE.BoxGeometry(0.036, 0.034, 0.215)),
    pistolBarrel: tagSharedGeo(new THREE.CylinderGeometry(0.009, 0.01, 0.055, 8)),
    pistolGrip: tagSharedGeo(new THREE.BoxGeometry(0.03, 0.115, 0.05)),
    pistolGuard: tagSharedGeo(new THREE.BoxGeometry(0.018, 0.032, 0.056)),
    pistolMagBase: tagSharedGeo(new THREE.BoxGeometry(0.033, 0.016, 0.054)),
    pistolSight: tagSharedGeo(new THREE.BoxGeometry(0.009, 0.012, 0.014)),
    // R5 / M4 Tactical Assault Rifle
    rifleUpper: tagSharedGeo(new THREE.BoxGeometry(0.048, 0.046, 0.3)),
    rifleLower: tagSharedGeo(new THREE.BoxGeometry(0.044, 0.038, 0.24)),
    rifleHandguard: tagSharedGeo(new THREE.BoxGeometry(0.044, 0.052, 0.25)),
    rifleBarrel: tagSharedGeo(new THREE.CylinderGeometry(0.011, 0.012, 0.26, 8)),
    rifleMuzzle: tagSharedGeo(new THREE.CylinderGeometry(0.016, 0.015, 0.055, 8)),
    rifleGasBlock: tagSharedGeo(new THREE.BoxGeometry(0.022, 0.068, 0.028)),
    rifleStockTube: tagSharedGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8)),
    rifleStockPad: tagSharedGeo(new THREE.BoxGeometry(0.04, 0.118, 0.065)),
    rifleMag: tagSharedGeo(new THREE.BoxGeometry(0.03, 0.165, 0.058)),
    rifleGrip: tagSharedGeo(new THREE.BoxGeometry(0.03, 0.11, 0.046)),
    rifleForegrip: tagSharedGeo(new THREE.CylinderGeometry(0.014, 0.013, 0.095, 7)),
    rifleRail: tagSharedGeo(new THREE.BoxGeometry(0.026, 0.012, 0.44)),
    rifleOpticBody: tagSharedGeo(new THREE.BoxGeometry(0.034, 0.036, 0.088)),
    rifleOpticLens: tagSharedGeo(new THREE.BoxGeometry(0.026, 0.022, 0.012)),
  };
  return sharedWeaponGeos;
}

export function build3DPistolMesh(): THREE.Group {
  const g = new THREE.Group();
  const wg = getSharedWeaponGeos();
  const gunSteel = getCachedHumanMat(0x334155, 0.28, 0.85);
  const gunPolymer = getCachedHumanMat(0x0f172a, 0.62, 0.25);
  const gunDark = getCachedHumanMat(0x09090b, 0.45, 0.6);
  const sightDot = getCachedHumanMat(0xe2e8f0, 0.25, 0.2, 0xf8fafc, 0.45);

  const frame = new THREE.Mesh(wg.pistolFrame, gunPolymer);
  frame.position.set(0, 0.008, 0.095);
  const slide = new THREE.Mesh(wg.pistolSlide, gunSteel);
  slide.position.set(0, 0.032, 0.088);
  const barrel = new THREE.Mesh(wg.pistolBarrel, gunDark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.032, 0.205);
  const grip = new THREE.Mesh(wg.pistolGrip, gunPolymer);
  grip.position.set(0, -0.052, 0.015);
  grip.rotation.x = 0.24;
  const magBase = new THREE.Mesh(wg.pistolMagBase, gunDark);
  magBase.position.set(0, -0.11, 0.0);
  magBase.rotation.x = 0.24;
  const guard = new THREE.Mesh(wg.pistolGuard, gunPolymer);
  guard.position.set(0, -0.018, 0.068);
  const fSight = new THREE.Mesh(wg.pistolSight, sightDot);
  fSight.position.set(0, 0.053, 0.184);
  const rSight = new THREE.Mesh(wg.pistolSight, gunDark);
  rSight.position.set(0, 0.053, 0.0);
  g.add(frame, slide, barrel, grip, magBase, guard, fSight, rSight);
  return g;
}

export function build3DRifleMesh(): THREE.Group {
  const g = new THREE.Group();
  const wg = getSharedWeaponGeos();
  const gunSteel = getCachedHumanMat(0x273449, 0.32, 0.82);
  const gunMatte = getCachedHumanMat(0x0f172a, 0.62, 0.32);
  const gunDark = getCachedHumanMat(0x09090b, 0.42, 0.68);
  const sightGlow = getCachedHumanMat(0x38bdf8, 0.15, 0.2, 0x38bdf8, 0.75);

  const upper = new THREE.Mesh(wg.rifleUpper, gunSteel);
  upper.position.set(0, 0.032, 0.1);
  const lower = new THREE.Mesh(wg.rifleLower, gunMatte);
  lower.position.set(0, -0.004, 0.08);
  const handguard = new THREE.Mesh(wg.rifleHandguard, gunMatte);
  handguard.position.set(0, 0.024, 0.365);
  const barrel = new THREE.Mesh(wg.rifleBarrel, gunDark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, 0.56);
  const muzzle = new THREE.Mesh(wg.rifleMuzzle, gunSteel);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.03, 0.705);
  const gasBlock = new THREE.Mesh(wg.rifleGasBlock, gunDark);
  gasBlock.position.set(0, 0.052, 0.51);
  const stockTube = new THREE.Mesh(wg.rifleStockTube, gunSteel);
  stockTube.rotation.x = Math.PI / 2;
  stockTube.position.set(0, 0.022, -0.14);
  const stockPad = new THREE.Mesh(wg.rifleStockPad, gunMatte);
  stockPad.position.set(0, 0.006, -0.23);
  const mag = new THREE.Mesh(wg.rifleMag, gunDark);
  mag.position.set(0, -0.095, 0.17);
  mag.rotation.x = -0.2;
  const grip = new THREE.Mesh(wg.rifleGrip, gunMatte);
  grip.position.set(0, -0.06, 0.008);
  grip.rotation.x = 0.26;
  const foregrip = new THREE.Mesh(wg.rifleForegrip, gunMatte);
  foregrip.position.set(0, -0.048, 0.35);
  const rail = new THREE.Mesh(wg.rifleRail, gunDark);
  rail.position.set(0, 0.058, 0.2);
  const opticBody = new THREE.Mesh(wg.rifleOpticBody, gunDark);
  opticBody.position.set(0, 0.08, 0.11);
  const opticLens = new THREE.Mesh(wg.rifleOpticLens, sightGlow);
  opticLens.position.set(0, 0.082, 0.152);
  g.add(
    upper,
    lower,
    handguard,
    barrel,
    muzzle,
    gasBlock,
    stockTube,
    stockPad,
    mag,
    grip,
    foregrip,
    rail,
    opticBody,
    opticLens
  );
  return g;
}

const charTintedMatPool = new Map<string, THREE.Material>();

function getTintedCharacterMaterial(
  origMat: THREE.Material,
  slotColorHex: number,
  blendWeight: number
): THREE.Material {
  const mat = origMat as THREE.MeshStandardMaterial;
  if (!mat || !mat.isMeshStandardMaterial) return origMat;
  const key = `${origMat.uuid}_${slotColorHex}_${Math.round(blendWeight * 100)}`;
  const cached = charTintedMatPool.get(key);
  if (cached) return cached;
  const cloned = mat.clone();
  const tint = new THREE.Color(slotColorHex).lerp(new THREE.Color(0xffffff), 1 - blendWeight);
  cloned.color.copy(tint);
  cloned.roughness = THREE.MathUtils.clamp(cloned.roughness ?? 0.72, 0.35, 0.92);
  cloned.userData = { ...(cloned.userData || {}), sharedPool: true };
  charTintedMatPool.set(key, cloned);
  return cloned;
}

const GLB_HUMAN_TARGET_HEIGHT = 1.75;
const _tmpQuatA = new THREE.Quaternion();
const _tmpQuatB = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();

function applyBoneCharRotation(
  ref: CharacterBoneRef | undefined,
  ex: number,
  ey: number,
  ez: number,
  blend = 1
) {
  if (!ref) return;
  _tmpEuler.set(ex, ey, ez, 'YXZ');
  _tmpQuatA.setFromEuler(_tmpEuler);
  // Transform character-space delta rotation into bone-local space: q_localDelta = inv(Q0_world) * q_charDelta * Q0_world
  _tmpQuatB.copy(ref.restRootQuatInv).multiply(_tmpQuatA).multiply(ref.restRootQuat);
  _tmpQuatA.copy(ref.restLocalQuat).multiply(_tmpQuatB);
  if (blend >= 0.999) {
    ref.bone.quaternion.copy(_tmpQuatA);
  } else {
    ref.bone.quaternion.slerp(_tmpQuatA, blend);
  }
}

function normalizeBoneKey(name: string): string {
  return name
    .replace(/^mixamorig[:_]?/i, '')
    .replace(/_\d+$/, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

function findSkeletonBone(root: THREE.Object3D, patterns: RegExp[]): THREE.Object3D | undefined {
  let exact: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (exact) return;
    const key = normalizeBoneKey(obj.name || '');
    if (!key) return;
    for (const pat of patterns) {
      if (pat.test(key)) {
        exact = obj;
        return;
      }
    }
  });
  return exact;
}

function buildBoneRef(bone: THREE.Object3D | undefined, rootInvQuat: THREE.Quaternion): CharacterBoneRef | undefined {
  if (!bone) return undefined;
  const worldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(worldQ);
  const rootRelQ = rootInvQuat.clone().multiply(worldQ);
  return {
    bone,
    restLocalQuat: bone.quaternion.clone(),
    restRootQuat: rootRelQ.clone(),
    restRootQuatInv: rootRelQ.clone().invert(),
    restLocalPos: bone.position.clone(),
  };
}

function bindSkinnedCharacterToRig(
  rig: PedestrianRig,
  templateRoot: THREE.Group,
  animations: THREE.AnimationClip[],
  seed: number,
  role: HumanRole,
  shirtColor: number,
  pantsColor: number,
  isSeated: boolean,
  preserveOriginalMaterials = false
) {
  if (rig._skel) return;

  // Proper skinned clone so every NPC / officer / driver animates independently
  const cloned = SkeletonUtils.clone(templateRoot) as THREE.Group;
  cloned.position.set(0, 0, 0);
  cloned.rotation.set(0, 0, 0);
  cloned.scale.set(1, 1, 1);
  cloned.updateMatrixWorld(true);

  // Normalize height to ~1.75m and ground feet cleanly on Y = 0
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = size.y > 0.25 ? size.y : 1.75;
  const ageFactor =
    rig.ageGroup === 'youth'
      ? 0.87 + (seed % 3) * 0.015
      : rig.ageGroup === 'elder'
        ? 0.94 + (seed % 3) * 0.012
        : rig.gender === 'female'
          ? 0.96 + (seed % 4) * 0.012
          : 1.0 + (seed % 4) * 0.014;
  const roleFactor = role === 'saps' || role === 'security' ? 1.02 : 1.0;
  const normScale = (GLB_HUMAN_TARGET_HEIGHT / rawHeight) * ageFactor * roleFactor;
  const widthFactor =
    rig.build === 'slim' ? 0.93 : rig.build === 'heavy' ? 1.12 : rig.gender === 'female' ? 0.96 : 1.02;

  cloned.scale.set(normScale * widthFactor, normScale, normScale * widthFactor);
  cloned.updateMatrixWorld(true);

  const groundBox = new THREE.Box3().setFromObject(cloned);
  cloned.position.set(
    -center.x * normScale * widthFactor,
    Number.isFinite(groundBox.min.y) ? -groundBox.min.y : 0,
    -center.z * normScale * widthFactor
  );
  cloned.updateMatrixWorld(true);

  // Apply subtle material variations while sharing textures for smooth Android/mobile FPS
  const resolvedShirtHex =
    role === 'saps' ? 0x1d4ed8 : role === 'security' ? 0x0f172a : shirtColor;
  const resolvedPantsHex =
    role === 'saps' ? 0x0f172a : role === 'security' ? 0x09090b : pantsColor;
  const shoeHex = role === 'saps' || role === 'security' ? 0x09090b : seed % 2 === 0 ? 0x1e293b : 0xf1f5f9;
  const hairHex =
    rig.ageGroup === 'elder'
      ? SA_ELDER_HAIR_COLORS[seed % SA_ELDER_HAIR_COLORS.length]
      : SA_HAIR_COLORS[seed % SA_HAIR_COLORS.length];
  const skinHex = SA_SKIN_TONES[seed % SA_SKIN_TONES.length];

  cloned.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = !isSeated;
    mesh.receiveShadow = false;
    // Prevent skinned bone deformation bounds from clipping/disappearing on mobile WebGL
    mesh.frustumCulled = false;

    const meshName = (mesh.name || '').toLowerCase();
    if (meshName.includes('glasses') && (role === 'saps' || seed % 3 !== 0)) {
      mesh.visible = false;
    }

    const applyMat = (m: THREE.Material): THREE.Material => {
      const mName = ((m as THREE.MeshStandardMaterial).name || meshName).toLowerCase();
      if (/eye|teeth|lens|glass|cornea/.test(mName)) return m;
      if (/top|shirt|jacket|torso|vest|coat|upper|uniform/.test(mName)) {
        const w = role === 'saps' || role === 'security' || role === 'driver' ? 0.85 : 0.65;
        return getTintedCharacterMaterial(m, resolvedShirtHex, w);
      }
      if (/bottom|pant|trouser|jean|skirt|leg/.test(mName)) {
        const w = role === 'saps' || role === 'security' ? 0.85 : 0.68;
        return getTintedCharacterMaterial(m, resolvedPantsHex, w);
      }
      if (/foot|shoe|boot/.test(mName)) {
        return getTintedCharacterMaterial(m, shoeHex, 0.72);
      }
      if (/hair|brow|beard/.test(mName)) {
        return getTintedCharacterMaterial(m, hairHex, 0.55);
      }
      if (/skin|head|body|face|hand/.test(mName) && !/hair/.test(mName)) {
        return getTintedCharacterMaterial(m, skinHex, 0.45);
      }
      if (role === 'saps' || role === 'security') {
        return getTintedCharacterMaterial(m, resolvedShirtHex, 0.5);
      }
      return m;
    };

    if (!preserveOriginalMaterials) {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(applyMat);
      } else if (mesh.material) {
        mesh.material = applyMat(mesh.material);
      }
    }
  });

  // Extract normalized humanoid bones for realistic skeletal biomechanics
  const rootWorldQuat = new THREE.Quaternion();
  cloned.getWorldQuaternion(rootWorldQuat);
  const rootInvQuat = rootWorldQuat.clone().invert();

  const hips = buildBoneRef(findSkeletonBone(cloned, [/^hips$/, /^pelvis$/, /^rootjoint$/, /^mixamorighips$/]), rootInvQuat);
  const spine = buildBoneRef(findSkeletonBone(cloned, [/^spine$/, /^lowerback$/]), rootInvQuat);
  const spine1 = buildBoneRef(findSkeletonBone(cloned, [/^spine1$/, /^waist$/, /^abdomen$/]), rootInvQuat);
  const spine2 = buildBoneRef(findSkeletonBone(cloned, [/^spine2$/, /^chest$/, /^upperchest$/]), rootInvQuat);
  const neck = buildBoneRef(findSkeletonBone(cloned, [/^neck$/]), rootInvQuat);
  const head = buildBoneRef(findSkeletonBone(cloned, [/^head$/]), rootInvQuat);

  const leftShoulder = buildBoneRef(findSkeletonBone(cloned, [/^leftshoulder$/, /^lshoulder$/, /^claviclel$/]), rootInvQuat);
  const leftArm = buildBoneRef(findSkeletonBone(cloned, [/^leftarm$/, /^leftupperarm$/, /^upperarml$/]), rootInvQuat);
  const leftForeArm = buildBoneRef(findSkeletonBone(cloned, [/^leftforearm$/, /^leftlowerarm$/, /^forearml$/]), rootInvQuat);
  const leftHand = buildBoneRef(findSkeletonBone(cloned, [/^lefthand$/, /^handl$/]), rootInvQuat);

  const rightShoulder = buildBoneRef(findSkeletonBone(cloned, [/^rightshoulder$/, /^rshoulder$/, /^clavicler$/]), rootInvQuat);
  const rightArm = buildBoneRef(findSkeletonBone(cloned, [/^rightarm$/, /^rightupperarm$/, /^upperarmr$/]), rootInvQuat);
  const rightForeArm = buildBoneRef(findSkeletonBone(cloned, [/^rightforearm$/, /^rightlowerarm$/, /^forearmr$/]), rootInvQuat);
  const rightHand = buildBoneRef(findSkeletonBone(cloned, [/^righthand$/, /^handr$/]), rootInvQuat);

  const leftUpLeg = buildBoneRef(findSkeletonBone(cloned, [/^leftupleg$/, /^leftthigh$/, /^thighl$/]), rootInvQuat);
  const leftLeg = buildBoneRef(findSkeletonBone(cloned, [/^leftleg$/, /^leftshin$/, /^leftcalf$/, /^shinl$/]), rootInvQuat);
  const leftFoot = buildBoneRef(findSkeletonBone(cloned, [/^leftfoot$/, /^footl$/]), rootInvQuat);

  const rightUpLeg = buildBoneRef(findSkeletonBone(cloned, [/^rightupleg$/, /^rightthigh$/, /^thighr$/]), rootInvQuat);
  const rightLeg = buildBoneRef(findSkeletonBone(cloned, [/^rightleg$/, /^rightshin$/, /^rightcalf$/, /^shinr$/]), rootInvQuat);
  const rightFoot = buildBoneRef(findSkeletonBone(cloned, [/^rightfoot$/, /^footr$/]), rootInvQuat);

  // Measure arm A-pose/T-pose flare angle from LeftArm -> LeftForeArm relative to straight down (0, -1, 0)
  let armRestDropRad = 0.48;
  if (leftArm && leftForeArm) {
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    leftArm.bone.getWorldPosition(pA);
    leftForeArm.bone.getWorldPosition(pB);
    const armVec = pB.sub(pA).normalize();
    armRestDropRad = THREE.MathUtils.clamp(Math.atan2(Math.abs(armVec.x), Math.max(0.1, -armVec.y)), 0.1, 1.45);
  }

  // Attach weapon socket onto RightHand (or RightForeArm) bone oriented dead forward when armed-aiming
  const handParent = rightHand || rightForeArm;
  let weaponMount: THREE.Group | undefined;
  let phoneMount: THREE.Group | undefined;
  if (handParent) {
    weaponMount = new THREE.Group();
    const invScale = 1 / Math.max(0.05, normScale);
    weaponMount.scale.setScalar(invScale);
    weaponMount.position.set(0, 0.05, 0.015);

    // Compute exact local orientation inside RightHand that points barrel (+Z) dead forward when rightArm aims (-1.50 X, +armRestDropRad Z)
    const qAimDelta = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.5, 0, armRestDropRad, 'YXZ'));
    const qAimHand = qAimDelta.clone().multiply(handParent.restRootQuat);
    weaponMount.quaternion.copy(qAimHand.invert());

    if (rig.weaponPistol) {
      rig.weaponPistol.position.set(0, 0, 0);
      rig.weaponPistol.rotation.set(0, 0, 0);
      weaponMount.add(rig.weaponPistol);
    }
    if (rig.weaponRifle) {
      rig.weaponRifle.position.set(0, -0.02, -0.08);
      rig.weaponRifle.rotation.set(0, 0, 0);
      weaponMount.add(rig.weaponRifle);
    }
    if (rig.pendingRightHandProps && rig.pendingRightHandProps.length > 0) {
      for (const prop of rig.pendingRightHandProps) {
        weaponMount.add(prop);
      }
      rig.pendingRightHandProps = undefined;
    }
    handParent.bone.add(weaponMount);

    if (rig._poseState?.mode === 'seated' && rig._poseState.seatedVariant === 1 && rig._poseState.hasPhone) {
      phoneMount = new THREE.Group();
      phoneMount.scale.setScalar(invScale);
      phoneMount.position.set(0, 0.05, 0.02);
      const phone = new THREE.Mesh(
        getSharedCabinGeos().phone,
        getCachedHumanMat(0x0f172a, 0.2, 0.5, 0x38bdf8, 0.45)
      );
      phone.rotation.set(-0.6, 0.2, 0);
      phoneMount.add(phone);
      handParent.bone.add(phoneMount);
    }
  }

  // Wire THREE.AnimationMixer if the loaded .glb includes embedded animations
  let mixer: THREE.AnimationMixer | null = null;
  let clipActions: SkinnedHumanBinding['clipActions'];
  if (animations && animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    const findClip = (pat: RegExp) => animations.find((c) => pat.test(c.name || ''));
    const idleClip = findClip(/idle|stand|breath/i) || animations[0];
    const walkClip = findClip(/walk|patrol/i) || animations[Math.min(1, animations.length - 1)];
    const runClip = findClip(/run|sprint|flee/i) || walkClip;
    clipActions = {
      idle: idleClip ? mixer.clipAction(idleClip) : undefined,
      walk: walkClip ? mixer.clipAction(walkClip) : undefined,
      run: runClip ? mixer.clipAction(runClip) : undefined,
    };
    if (clipActions.idle) {
      clipActions.idle.play();
    }
    rig.mixer = mixer;
  }

  rig._skel = {
    root: cloned,
    normScale,
    hipsBaseY: hips ? hips.restLocalPos.y : 1.0,
    armRestDropRad,
    hips,
    spine,
    spine1,
    spine2,
    neck,
    head,
    leftShoulder,
    leftArm,
    leftForeArm,
    leftHand,
    rightShoulder,
    rightArm,
    rightForeArm,
    rightHand,
    leftUpLeg,
    leftLeg,
    leftFoot,
    rightUpLeg,
    rightLeg,
    rightFoot,
    weaponMount,
    phoneMount,
    mixer,
    clipActions,
    activeAction: clipActions?.idle || null,
  };

  rig.bodyRoot.add(cloned);
  applyPoseImmediateIfBound(rig);
}

function applyPoseImmediateIfBound(rig: PedestrianRig) {
  if (!rig._skel || !rig._poseState) return;
  driveSkinnedPose(rig, 1.0);
}

function switchEmbeddedClipIfAvailable(
  skel: SkinnedHumanBinding,
  kind: 'idle' | 'walk' | 'run',
  timeScale = 1
) {
  if (!skel.clipActions) return;
  const target = skel.clipActions[kind] || skel.clipActions.idle;
  if (!target) return;
  target.timeScale = timeScale;
  if (skel.activeAction !== target) {
    target.reset().setEffectiveWeight(1).play();
    if (skel.activeAction && skel.activeAction !== target) {
      skel.activeAction.crossFadeTo(target, 0.2, true);
    }
    skel.activeAction = target;
  }
}

function driveSkinnedPose(rig: PedestrianRig, blend: number) {
  const skel = rig._skel;
  const st = rig._poseState;
  if (!skel || !st) return;

  const drop = skel.armRestDropRad;
  const hasClips = Boolean(skel.mixer && skel.clipActions);

  // Use embedded GLB animation mixer when clips exist for standard locomotion
  if (hasClips && skel.mixer && (st.mode === 'idle' || st.mode === 'walk' || st.mode === 'sprint')) {
    if (st.mode === 'sprint') switchEmbeddedClipIfAvailable(skel, 'run', 1.25);
    else if (st.mode === 'walk') switchEmbeddedClipIfAvailable(skel, 'walk', st.speedFactor ?? 1);
    else switchEmbeddedClipIfAvailable(skel, 'idle', 1);
    return;
  }

  // Otherwise drive expressive, realistic multi-joint character-space human skeletal kinematics
  let hipYOffset = 0;
  let hipPitch = 0;
  let hipYaw = 0;
  let hipRoll = 0;
  let spinePitch = 0;
  let spineYaw = 0;
  let chestPitch = 0;
  let headPitch = 0;
  let headYaw = 0;

  let lHipX = 0, lHipZ = 0.02, lKneeX = 0.04, lFootX = 0;
  let rHipX = 0, rHipZ = -0.02, rKneeX = 0.04, rFootX = 0;
  let lArmX = 0, lArmY = 0, lArmZ = -drop;
  let lForeX = -0.18, lForeZ = 0;
  let rArmX = 0, rArmY = 0, rArmZ = drop;
  let rForeX = -0.18, rForeZ = 0;

  if (st.mode === 'idle') {
    const breath = Math.sin(st.elapsed * 2.1 + st.phase);
    const sway = Math.sin(st.elapsed * 1.1 + st.phase);
    hipRoll = sway * 0.025;
    spinePitch = 0.02 + breath * 0.015;
    chestPitch = breath * 0.02;
    headYaw = Math.sin(st.elapsed * 0.55 + st.phase) * 0.14;
    lArmX = -0.04;
    rArmX = -0.04;
    lForeX = -0.22;
    rForeX = -0.22;
  } else if (st.mode === 'walk') {
    const amp = THREE.MathUtils.clamp(st.speedFactor ?? 1, 0.2, 1.3);
    const s = Math.sin(st.phase);
    const c = Math.cos(st.phase);
    hipYOffset = Math.abs(s) * 0.036 * amp;
    hipYaw = s * 0.085 * amp;
    hipRoll = c * 0.032 * amp;
    spinePitch = (rig.ageGroup === 'elder' ? 0.09 : 0.055) * amp;
    spineYaw = -s * 0.09 * amp; // natural upper torso counter-twist
    chestPitch = 0.02 * amp;
    headYaw = s * 0.04 * amp;

    // Human gait: thigh swings forward (-X) & back (+X), knee folds backward (+X) cleanly on swing leg
    lHipX = -s * 0.56 * amp;
    rHipX = s * 0.56 * amp;
    lKneeX = Math.max(0.05, (c * 0.72 + 0.24) * amp);
    rKneeX = Math.max(0.05, (-c * 0.72 + 0.24) * amp);
    lFootX = (-s * 0.22 - Math.max(0, c) * 0.18) * amp;
    rFootX = (s * 0.22 - Math.max(0, -c) * 0.18) * amp;

    // Opposite natural arm swing with elbow bend on forward swing
    lArmX = s * 0.46 * amp;
    rArmX = -s * 0.46 * amp;
    lArmZ = -drop + 0.04;
    rArmZ = drop - 0.04;
    lForeX = -(0.22 + Math.max(0, -s) * 0.45) * amp;
    rForeX = -(0.22 + Math.max(0, s) * 0.45) * amp;
  } else if (st.mode === 'sprint') {
    const s = Math.sin(st.phase);
    const c = Math.cos(st.phase);
    const armsUp = Boolean(st.armsUp);
    hipYOffset = Math.abs(s) * 0.068;
    hipYaw = s * 0.12;
    spinePitch = armsUp ? 0.16 : 0.24;
    spineYaw = -s * 0.14;
    headPitch = -0.14;

    lHipX = -s * 0.92;
    rHipX = s * 0.92;
    lKneeX = Math.max(0.12, c * 1.12 + 0.44);
    rKneeX = Math.max(0.12, -c * 1.12 + 0.44);
    lFootX = -s * 0.35;
    rFootX = s * 0.35;

    if (armsUp) {
      lArmX = -1.45 + s * 0.24;
      rArmX = -1.45 - s * 0.24;
      lArmZ = -drop - 0.28;
      rArmZ = drop + 0.28;
      lForeX = -1.05;
      rForeX = -1.05;
    } else {
      lArmX = s * 0.88;
      rArmX = -s * 0.88;
      lArmZ = -drop + 0.05;
      rArmZ = drop - 0.05;
      lForeX = -1.18 - Math.max(0, -s) * 0.35;
      rForeX = -1.18 - Math.max(0, s) * 0.35;
    }
  } else if (st.mode === 'wave') {
    const w = Math.sin(st.elapsed * 8.5 + st.phase);
    hipRoll = -0.04;
    spinePitch = -0.03;
    spineYaw = -0.06;
    headYaw = Math.sin(st.elapsed * 2 + st.phase) * 0.08;
    lArmX = -0.08;
    lArmZ = -drop + 0.04;
    lForeX = -0.25;
    // Right arm raised high waving energetically to hail taxi
    rArmX = -1.35 + w * 0.14;
    rArmZ = -(Math.PI * 0.42) + w * 0.22;
    rForeX = -0.65 - w * 0.42;
  } else if (st.mode === 'crouch') {
    const tremble = Math.sin(st.elapsed * 16 + st.phase) * 0.03;
    hipYOffset = -0.36;
    spinePitch = 0.34 + tremble;
    spineYaw = Math.sin(st.elapsed * 4 + st.phase) * 0.12;
    headPitch = 0.24;
    lHipX = -1.05;
    rHipX = -1.02;
    lKneeX = 1.48;
    rKneeX = 1.44;
    lArmX = -2.0;
    rArmX = -2.0;
    lArmZ = -drop + 0.28;
    rArmZ = drop - 0.28;
    lForeX = -1.35;
    rForeX = -1.35;
  } else if (st.mode === 'aim') {
    const isRifle = st.weaponKind === 'rifle';
    const moving = Boolean(st.aimMoving);
    const s = Math.sin(st.phase);
    const c = Math.cos(st.phase);
    if (moving) {
      hipYOffset = Math.abs(s) * 0.024;
      lHipX = -s * 0.48;
      rHipX = s * 0.48;
      lKneeX = Math.max(0.06, c * 0.56 + 0.2);
      rKneeX = Math.max(0.06, -c * 0.56 + 0.2);
    } else {
      lHipX = -0.14;
      rHipX = 0.16;
      lKneeX = 0.14;
      rKneeX = 0.14;
    }
    hipYaw = isRifle ? 0.18 : 0.08;
    spinePitch = 0.04;
    chestPitch = 0.04;
    headYaw = isRifle ? -0.16 : -0.07;

    // Right arm straight forward aiming 9mm / R5 rifle along +Z
    rArmX = -1.5;
    rArmZ = drop;
    rForeX = -0.05;
    // Left support arm brought across chest to support grip / rifle forend
    lArmX = isRifle ? -1.32 : -1.25;
    lArmY = isRifle ? -0.34 : -0.26;
    lArmZ = -drop + 0.36;
    lForeX = -0.58;
  } else if (st.mode === 'seated') {
    const variant = st.seatedVariant ?? 0;
    const bob = st.seatedRideBob ?? 0;
    hipYOffset = -0.44 + bob;
    spinePitch = (st.seatedPitch ?? 0) - 0.06;
    hipRoll = st.seatedRoll ?? 0;
    headYaw = st.seatedHeadYaw ?? 0;
    headPitch = st.seatedHeadPitch ?? (variant === 1 ? 0.22 : 0);

    lHipX = -Math.PI * 0.48;
    rHipX = -Math.PI * 0.48;
    lHipZ = 0.045;
    rHipZ = -0.045;
    lKneeX = Math.PI * 0.47;
    rKneeX = Math.PI * 0.47;

    if (variant === 99) {
      // Driver hands gripping steering wheel cleanly
      const steer = THREE.MathUtils.clamp((st.seatedSteer ?? 0) * 0.25, -0.32, 0.32);
      lArmX = -1.04 + steer;
      rArmX = -1.04 - steer;
      lArmZ = -drop + 0.16;
      rArmZ = drop - 0.16;
      lForeX = -0.45;
      rForeX = -0.45;
    } else if (variant === 1) {
      // Checking mobile phone in right hand
      lArmX = -0.48;
      lArmZ = -drop + 0.14;
      lForeX = -0.78;
      rArmX = -0.72;
      rArmZ = drop - 0.16;
      rForeX = -1.15;
    } else if (variant === 2) {
      // Arm relaxed along window / backrest
      lArmX = -0.46;
      lArmZ = -drop + 0.14;
      lForeX = -0.82;
      rArmX = -0.35;
      rArmZ = drop + 0.22;
      rForeX = -0.68;
    } else if (variant === 3) {
      // Holding front seat backrest
      spinePitch += 0.06;
      lArmX = -0.96;
      lArmZ = -drop + 0.12;
      lForeX = -0.52;
      rArmX = -0.48;
      rArmZ = drop - 0.12;
      rForeX = -0.82;
    } else {
      // Relaxed hands resting near lap
      lArmX = -0.46;
      lArmZ = -drop + 0.18;
      lForeX = -0.86;
      rArmX = -0.46;
      rArmZ = drop - 0.18;
      rForeX = -0.86;
    }
  } else if (st.mode === 'climb') {
    const p = st.climbProgress ?? 0;
    const lift1 = Math.sin(Math.min(1, p * 2) * Math.PI);
    const lift2 = Math.sin(Math.max(0, Math.min(1, (p - 0.35) * 2)) * Math.PI);
    const duck = Math.sin(p * Math.PI);
    spinePitch = 0.42 * duck;
    headPitch = 0.28 * duck;
    rHipX = -0.92 * lift1;
    rKneeX = 1.24 * lift1;
    lHipX = -0.80 * lift2;
    lKneeX = 1.12 * lift2;
    lArmX = -0.95;
    lArmZ = -drop + 0.12;
    lForeX = -0.75;
    rArmX = -0.42;
    rArmZ = drop - 0.12;
    rForeX = -0.48;
  } else if (st.mode === 'gaardjie') {
    const t = st.elapsed;
    if (st.guiding) {
      const boarding = Boolean(st.boarding);
      const sweep = Math.sin(t * (boarding ? 6.2 : 5.0));
      const beckon = Math.sin(t * (boarding ? 7.6 : 5.8));
      spinePitch = boarding ? 0.12 : 0.05;
      spineYaw = sweep * 0.12;
      headPitch = boarding ? 0.1 + Math.sin(t * 5.2) * 0.06 : 0.04;
      headYaw = Math.sin(t * 2.4) * (boarding ? 0.22 : 0.28);
      // Right arm beckons commuters warmly inward toward the open sliding door
      rArmX = boarding ? -0.95 + beckon * 0.22 : -0.52 + beckon * 0.16;
      rArmZ = -0.65 - sweep * 0.34;
      rForeX = boarding ? -0.92 - Math.max(0, beckon) * 0.45 : -0.68 - sweep * 0.28;
      // Left arm touches doorway grab handle
      lArmX = boarding ? -0.62 : -0.45;
      lArmZ = -drop - 0.24 + sweep * 0.1;
      lForeX = -0.78;
    } else if (st.calling) {
      const w = Math.sin(t * 8.0);
      rArmX = -1.25 + w * 0.18;
      rArmZ = -1.2 + w * 0.24;
      rForeX = -0.58 - w * 0.32;
      lArmX = -0.25;
      lArmZ = -drop + 0.06;
      lForeX = -0.45;
    } else {
      const breath = Math.sin(t * 2.2);
      spinePitch = 0.02 + breath * 0.015;
      rArmX = -0.15;
      rArmZ = drop - 0.08;
      rForeX = -0.35;
      lArmX = -0.35;
      lArmZ = -drop + 0.1;
      lForeX = -0.48;
    }
  } else if (st.mode === 'signal') {
    const sig = Math.sin(st.elapsed * 4.5 + st.phase);
    lArmX = -0.12;
    lArmZ = -drop + 0.08;
    lForeX = -0.28;
    rArmX = -0.92 + sig * 0.15;
    rArmZ = -0.95 + sig * 0.22;
    rForeX = -0.82 - sig * 0.3;
  } else if (st.mode === 'protest') {
    const p = st.phase;
    spinePitch = 0.06;
    hipRoll = Math.sin(p * 0.7) * 0.06;
    rArmX = -2.1 + Math.sin(p) * 0.22;
    rArmZ = drop - 0.12;
    rForeX = -0.28;
    lArmX = -1.6 + Math.cos(p * 0.9) * 0.2;
    lArmZ = -drop - 0.12;
    lForeX = -0.35;
  }

  // Apply root pelvis vertical offset + all character-space bone rotations
  if (skel.hips) {
    skel.hips.bone.position.y = skel.hipsBaseY + hipYOffset / Math.max(0.1, skel.normScale);
  }
  applyBoneCharRotation(skel.hips, hipPitch, hipYaw, hipRoll, blend);
  applyBoneCharRotation(skel.spine, spinePitch * 0.55, spineYaw * 0.5, 0, blend);
  applyBoneCharRotation(skel.spine1, spinePitch * 0.45, spineYaw * 0.5, 0, blend);
  applyBoneCharRotation(skel.spine2, chestPitch, 0, 0, blend);
  applyBoneCharRotation(skel.head, headPitch, headYaw, 0, blend);

  applyBoneCharRotation(skel.leftUpLeg, lHipX, 0, lHipZ, blend);
  applyBoneCharRotation(skel.leftLeg, lKneeX, 0, 0, blend);
  applyBoneCharRotation(skel.leftFoot, lFootX, 0, 0, blend);

  applyBoneCharRotation(skel.rightUpLeg, rHipX, 0, rHipZ, blend);
  applyBoneCharRotation(skel.rightLeg, rKneeX, 0, 0, blend);
  applyBoneCharRotation(skel.rightFoot, rFootX, 0, 0, blend);

  applyBoneCharRotation(skel.leftArm, lArmX, lArmY, lArmZ, blend);
  applyBoneCharRotation(skel.leftForeArm, lForeX, 0, lForeZ, blend);
  applyBoneCharRotation(skel.rightArm, rArmX, rArmY, rArmZ, blend);
  applyBoneCharRotation(skel.rightForeArm, rForeX, 0, rForeZ, blend);
}

let characterGlbPreloaded = false;
function preloadCharacterGlbs() {
  if (characterGlbPreloaded || typeof window === 'undefined') return;
  characterGlbPreloaded = true;
  void loadRawGlbOnce(HUMAN_CHARACTER_GLB_PATH);
  void loadRawGlbOnce(POLICE_CHARACTER_GLB_PATH);
}


export function equipHumanWeapon(rig: PedestrianRig, weaponKind: 'pistol' | 'rifle' | 'none') {
  if (rig.weaponPistol) rig.weaponPistol.visible = weaponKind === 'pistol';
  if (rig.weaponRifle) rig.weaponRifle.visible = weaponKind === 'rifle';
}

export function attachRightHandProp(rig: PedestrianRig, prop: THREE.Object3D) {
  if (rig._skel?.weaponMount) {
    rig._skel.weaponMount.add(prop);
  } else {
    if (!rig.pendingRightHandProps) rig.pendingRightHandProps = [];
    rig.pendingRightHandProps.push(prop);
    rig.rightElbow.add(prop);
  }
}

export function createPedestrian(
  shirtColor = 0xf59e0b,
  pantsColor = 0x1e293b,
  options?: {
    role?: HumanRole;
    seed?: number;
    hairStyle?: HumanHairStyle;
    gender?: HumanGender;
    ageGroup?: HumanAgeGroup;
    build?: HumanBuild;
    carryBag?: boolean;
    initialWeapon?: 'pistol' | 'rifle' | 'none';
    isSeated?: boolean;
  }
): PedestrianRig {
  preloadCharacterGlbs();

  const seed = Math.abs(options?.seed ?? Math.abs(shirtColor + pantsColor) % 97);
  const role: HumanRole = options?.role ?? 'civilian';
  const isPolice = role === 'saps' || role === 'security';
  const isSeated = Boolean(options?.isSeated);

  const gender: HumanGender =
    options?.gender ?? (role === 'driver' || isPolice ? 'male' : seed % 2 === 0 ? 'female' : 'male');

  const agePool: HumanAgeGroup[] = ['youth', 'adult', 'adult', 'elder', 'adult'];
  const ageGroup: HumanAgeGroup =
    options?.ageGroup ?? (role === 'civilian' ? agePool[seed % agePool.length] : 'adult');

  const buildPool: HumanBuild[] = ['slim', 'average', 'heavy', 'average'];
  const build: HumanBuild =
    options?.build ??
    (ageGroup === 'youth'
      ? seed % 3 === 0
        ? 'average'
        : 'slim'
      : buildPool[(seed + 1) % buildPool.length]);

  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Structural bone-compatible anchor hierarchy (zero blocky fallback geometry)
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const rightShoulder = new THREE.Group();
  const rightElbow = new THREE.Group();
  const leftShoulder = new THREE.Group();
  const leftElbow = new THREE.Group();
  const rightHip = new THREE.Group();
  const rightKnee = new THREE.Group();
  const leftHip = new THREE.Group();
  const leftKnee = new THREE.Group();
  torso.add(head, leftShoulder, rightShoulder);
  leftShoulder.add(leftElbow);
  rightShoulder.add(rightElbow);
  leftHip.add(leftKnee);
  rightHip.add(rightKnee);
  bodyRoot.add(torso, leftHip, rightHip);

  // Pre-build 9mm Service Pistol & R5 Rifle (reparented onto RightHand bone once GLB binds)
  const weaponPistol = build3DPistolMesh();
  weaponPistol.visible = options?.initialWeapon === 'pistol';
  rightElbow.add(weaponPistol);

  const weaponRifle = build3DRifleMesh();
  weaponRifle.visible = options?.initialWeapon === 'rifle';
  rightElbow.add(weaponRifle);

  const rig: PedestrianRig = {
    group,
    bodyRoot,
    torso,
    head,
    rightShoulder,
    rightElbow,
    leftShoulder,
    leftElbow,
    rightHip,
    rightKnee,
    leftHip,
    leftKnee,
    rightArm: rightShoulder,
    leftArm: leftShoulder,
    leftLeg: leftHip,
    rightLeg: rightHip,
    weaponPistol,
    weaponRifle,
    gender,
    ageGroup,
    build,
    role,
    mixer: null,
    _skel: null,
    _poseState: { mode: 'idle', phase: seed * 0.4, elapsed: 0 },
  };

  const primaryGlb = isPolice ? POLICE_CHARACTER_GLB_PATH : HUMAN_CHARACTER_GLB_PATH;
  const fallbackGlb = isPolice ? HUMAN_CHARACTER_GLB_PATH : undefined;

  const syncHit = getCachedGlbSync(primaryGlb, fallbackGlb);
  if (syncHit) {
    const clips = rawGlbAnimationsCache.get(syncHit.resolvedPath) || [];
    const preserveOrig = isPolice && syncHit.resolvedPath.toLowerCase().includes('police_3d_model');
    bindSkinnedCharacterToRig(rig, syncHit.raw, clips, seed, role, shirtColor, pantsColor, isSeated, preserveOrig);
  } else {
    void loadRawGlbWithFallback(primaryGlb, fallbackGlb).then((res) => {
      if (!res) return;
      const clips = rawGlbAnimationsCache.get(res.resolvedPath) || [];
      const preserveOrig = isPolice && res.resolvedPath.toLowerCase().includes('police_3d_model');
      bindSkinnedCharacterToRig(rig, res.raw, clips, seed, role, shirtColor, pantsColor, isSeated, preserveOrig);
    });
  }

  return rig;
}

export function updateHumanRigAnimation(rig: PedestrianRig, dt: number, elapsed = 0) {
  if (rig.mixer) {
    rig.mixer.update(dt);
  }
  if (rig._poseState) {
    rig._poseState.elapsed = elapsed;
    driveSkinnedPose(rig, Math.min(1, dt * 14));
  }
}

export function animateHumanArmedAim(
  rig: PedestrianRig,
  moving: boolean,
  phase: number,
  weaponKind: 'pistol' | 'rifle',
  dt: number
) {
  equipHumanWeapon(rig, weaponKind);
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'aim',
    aimMoving: moving,
    weaponKind,
    phase,
    elapsed: (rig._poseState?.elapsed ?? 0) + dt,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 14));
}

export function animateHumanWalk(rig: PedestrianRig, phase: number, speedFactor = 1, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'walk',
    speedFactor,
    phase,
    elapsed: (rig._poseState?.elapsed ?? 0) + dt,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 16));
}

export function animateHumanSprint(rig: PedestrianRig, phase: number, armsUp = false, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'sprint',
    armsUp,
    phase,
    elapsed: (rig._poseState?.elapsed ?? 0) + dt,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 18));
}

export function animateHumanPanicCrouch(rig: PedestrianRig, elapsed: number, phaseOffset = 0, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'crouch',
    phase: phaseOffset,
    elapsed,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 16));
}

export function animateHumanWave(rig: PedestrianRig, elapsed: number, phaseOffset = 0, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'wave',
    phase: phaseOffset,
    elapsed,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 12));
}

export function animateHumanClimbIn(rig: PedestrianRig, climbProgress: number, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'climb',
    climbProgress,
    phase: 0,
    elapsed: (rig._poseState?.elapsed ?? 0) + dt,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, 1.0);
}

export function animateHumanGaardjie(
  rig: PedestrianRig,
  guiding: boolean,
  calling: boolean,
  boarding: boolean,
  elapsed: number,
  dt: number
) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'gaardjie',
    guiding,
    calling,
    boarding,
    phase: 0,
    elapsed,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 10));
}

export function animateHumanSignal(rig: PedestrianRig, elapsed: number, phaseOffset = 0, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'signal',
    phase: phaseOffset,
    elapsed,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 12));
}

export function animateHumanProtest(rig: PedestrianRig, phase: number, elapsed: number, dt = 0.016) {
  rig.bodyRoot.position.y = 0;
  rig._poseState = {
    mode: 'protest',
    phase,
    elapsed,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 12));
}

export function animateSeatedDriver(
  rig: PedestrianRig,
  steerAngle: number,
  bodyRoll: number,
  elapsed: number,
  dt = 0.016
) {
  rig._poseState = {
    ...(rig._poseState || { phase: 0 }),
    mode: 'seated',
    seatedVariant: 99,
    seatedSteer: steerAngle,
    seatedRoll: THREE.MathUtils.clamp(-bodyRoll * 0.55, -0.12, 0.12),
    seatedHeadYaw: THREE.MathUtils.clamp(-steerAngle * 0.35, -0.25, 0.25),
    elapsed,
  };
  driveSkinnedPose(rig, Math.min(1, dt * 14));
}

export function animateSeatedPassenger(
  slot: CabinPassengerSlot,
  speedRatio: number,
  bodyPitch: number,
  bodyRoll: number,
  elapsed: number,
  dt = 0.016
) {
  const rideBob =
    Math.sin(elapsed * (3.2 + speedRatio * 4.5) + slot.phase) * (0.005 + speedRatio * 0.011);
  slot.rig._poseState = {
    ...(slot.rig._poseState || { phase: slot.phase }),
    mode: 'seated',
    seatedVariant: slot.poseVariant,
    seatedRideBob: rideBob,
    seatedPitch: -bodyPitch * 0.55,
    seatedRoll: THREE.MathUtils.clamp(-bodyRoll * 0.72, -0.14, 0.14),
    seatedHeadYaw: Math.sin(elapsed * 0.72 + slot.phase) * 0.24,
    seatedHeadPitch: slot.baseHeadX + Math.sin(elapsed * 1.4 + slot.phase) * 0.04,
    elapsed,
  };
  driveSkinnedPose(slot.rig, Math.min(1, dt * 12));
}

export function resetHumanPose(rig: PedestrianRig, dt: number) {
  rig.bodyRoot.position.y = THREE.MathUtils.damp(rig.bodyRoot.position.y, 0, 10, dt);
  rig._poseState = {
    mode: 'idle',
    phase: rig._poseState?.phase ?? 0,
    elapsed: (rig._poseState?.elapsed ?? 0) + dt,
  };
  if (rig.mixer) rig.mixer.update(dt);
  driveSkinnedPose(rig, Math.min(1, dt * 10));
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
