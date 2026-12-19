import * as THREE from 'three';
import { GraphicsQualitySetting, GraphicsTier } from '../types/game';

export interface GraphicsQualityProfile {
  setting: GraphicsQualitySetting;
  tier: GraphicsTier;
  isSoftwareGl: boolean;
  isLowEndMobile: boolean;
  isAndroid: boolean;
  antialias: boolean;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowDistance: number;
  shadowType: THREE.ShadowMapType;
  cameraFar: number;
  trafficCount: number;
  pedCount: number;
  rainCount: number;
  smokeCount: number;
  trafficCullDist: number;
  parkedCullDist: number;
  pedCullDist: number;
  textureSize: number;
  buildingTexSize: number;
  starCount: number;
  maxAnisotropy: number;
  allowNormalMaps: boolean;
  allowClearcoat: boolean;
  skipTrafficHeavyGlb: boolean;
  hudEmitInterval: number;
  minimapEmitInterval: number;
}

interface HardwareProbe {
  isSoftwareGl: boolean;
  isLowEndMobile: boolean;
  isAndroid: boolean;
  gpuName: string;
}

let cachedProbe: HardwareProbe | null = null;

export function probeDeviceHardware(): HardwareProbe {
  if (cachedProbe) return cachedProbe;
  if (typeof document === 'undefined') {
    cachedProbe = { isSoftwareGl: false, isLowEndMobile: false, isAndroid: false, gpuName: 'unknown' };
    return cachedProbe;
  }

  let isSoftwareGl = false;
  let gpuName = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) {
      isSoftwareGl = true;
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpuName = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
    }
  } catch {
    isSoftwareGl = false;
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isAndroid = /Android/i.test(ua);
  const isAndroidOrMobile = isAndroid || /iPhone|iPad|iPod|Mobile/i.test(ua);
  const coarsePointer =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const deviceMemory =
    typeof navigator !== 'undefined'
      ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8)
      : 8;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;

  // Detect budget mobile GPUs explicitly (Samsung A05s uses Snapdragon 680 / Adreno 610; also Mali-G52/G57/PowerVR)
  const isBudgetGpu =
    /Adreno\s*(\(TM\)\s*)?(4\d\d|5\d\d|610|612|616|618|619|702)|Mali-G(31|51|52|57|68|71|72)|Mali-T|PowerVR|IMG/i.test(
      gpuName
    );
  const isLowRamOrMobileTouch =
    (isAndroidOrMobile || coarsePointer) && (deviceMemory <= 4 || cores <= 8 || isBudgetGpu);

  cachedProbe = {
    isSoftwareGl,
    isLowEndMobile: !isSoftwareGl && (isBudgetGpu || isLowRamOrMobileTouch),
    isAndroid,
    gpuName,
  };
  return cachedProbe;
}

export function resolveGraphicsProfile(setting: GraphicsQualitySetting): GraphicsQualityProfile {
  const probe = probeDeviceHardware();
  let tier: GraphicsTier;
  if (setting === 'auto') {
    tier = probe.isAndroid || probe.isLowEndMobile ? 'medium' : 'high';
  } else {
    tier = setting;
  }
  if (probe.isAndroid && tier === 'low') {
    tier = 'medium';
  }

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  if (tier === 'low') {
    return {
      setting,
      tier: 'low',
      isSoftwareGl: probe.isSoftwareGl,
      isLowEndMobile: probe.isLowEndMobile,
      isAndroid: probe.isAndroid,
      antialias: false,
      maxPixelRatio: dpr >= 2 ? 0.8 : 0.95,
      shadowsEnabled: false,
      shadowMapSize: 512,
      shadowDistance: 60,
      shadowType: THREE.BasicShadowMap,
      cameraFar: 420,
      trafficCount: 12,
      pedCount: 16,
      rainCount: 200,
      smokeCount: 20,
      trafficCullDist: 170,
      parkedCullDist: 135,
      pedCullDist: 95,
      textureSize: 128,
      buildingTexSize: 128,
      starCount: 200,
      maxAnisotropy: 1,
      allowNormalMaps: false,
      allowClearcoat: false,
      skipTrafficHeavyGlb: true,
      hudEmitInterval: 0.14,
      minimapEmitInterval: 0.36,
    };
  }

  if (tier === 'medium') {
    return {
      setting,
      tier: 'medium',
      isSoftwareGl: probe.isSoftwareGl,
      isLowEndMobile: probe.isLowEndMobile,
      isAndroid: probe.isAndroid,
      antialias: false,
      maxPixelRatio: Math.min(dpr, 1.15),
      shadowsEnabled: !probe.isSoftwareGl,
      shadowMapSize: 768,
      shadowDistance: 75,
      shadowType: THREE.PCFShadowMap,
      cameraFar: 680,
      trafficCount: 17,
      pedCount: 24,
      rainCount: 360,
      smokeCount: 32,
      trafficCullDist: 235,
      parkedCullDist: 185,
      pedCullDist: 130,
      textureSize: 256,
      buildingTexSize: 256,
      starCount: 420,
      maxAnisotropy: 2,
      allowNormalMaps: false,
      allowClearcoat: false,
      skipTrafficHeavyGlb: false,
      hudEmitInterval: 0.11,
      minimapEmitInterval: 0.28,
    };
  }

  return {
    setting,
    tier: 'high',
    isSoftwareGl: probe.isSoftwareGl,
    isLowEndMobile: probe.isLowEndMobile,
    isAndroid: probe.isAndroid,
    antialias: !probe.isSoftwareGl,
    maxPixelRatio: probe.isSoftwareGl ? 1 : Math.min(dpr, 1.35),
    shadowsEnabled: !probe.isSoftwareGl,
    shadowMapSize: 1024,
    shadowDistance: 92,
    shadowType: THREE.PCFShadowMap,
    cameraFar: 920,
    trafficCount: 22,
    pedCount: 30,
    rainCount: 520,
    smokeCount: 44,
    trafficCullDist: 320,
    parkedCullDist: 240,
    pedCullDist: 160,
    textureSize: 256,
    buildingTexSize: 256,
    starCount: 600,
    maxAnisotropy: 4,
    allowNormalMaps: true,
    allowClearcoat: false,
    skipTrafficHeavyGlb: false,
    hudEmitInterval: 0.09,
    minimapEmitInterval: 0.22,
  };
}
