import * as THREE from 'three';
import { GraphicsQualitySetting, GraphicsTier } from '../types/game';

export interface GraphicsQualityProfile {
  setting: GraphicsQualitySetting;
  tier: GraphicsTier;
  isSoftwareGl: boolean;
  isLowEndMobile: boolean;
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
  gpuName: string;
}

let cachedProbe: HardwareProbe | null = null;

export function probeDeviceHardware(): HardwareProbe {
  if (cachedProbe) return cachedProbe;
  if (typeof document === 'undefined') {
    cachedProbe = { isSoftwareGl: false, isLowEndMobile: false, gpuName: 'unknown' };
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
  const isAndroidOrMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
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
    gpuName,
  };
  return cachedProbe;
}

export function resolveGraphicsProfile(setting: GraphicsQualitySetting): GraphicsQualityProfile {
  const probe = probeDeviceHardware();
  let tier: GraphicsTier;
  if (setting === 'auto') {
    tier = probe.isLowEndMobile ? 'low' : 'high';
  } else {
    tier = setting;
  }

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  if (tier === 'low') {
    return {
      setting,
      tier: 'low',
      isSoftwareGl: probe.isSoftwareGl,
      isLowEndMobile: probe.isLowEndMobile,
      antialias: false,
      maxPixelRatio: dpr >= 2 ? 0.9 : 1.0,
      shadowsEnabled: false,
      shadowMapSize: 512,
      shadowDistance: 70,
      shadowType: THREE.BasicShadowMap,
      cameraFar: 560,
      trafficCount: 12,
      pedCount: 24,
      rainCount: 360,
      smokeCount: 28,
      trafficCullDist: 230,
      parkedCullDist: 190,
      pedCullDist: 135,
      textureSize: 256,
      buildingTexSize: 256,
      starCount: 320,
      maxAnisotropy: 1,
      allowNormalMaps: false,
      allowClearcoat: false,
      skipTrafficHeavyGlb: true,
      hudEmitInterval: 0.14,
      minimapEmitInterval: 0.34,
    };
  }

  if (tier === 'medium') {
    return {
      setting,
      tier: 'medium',
      isSoftwareGl: probe.isSoftwareGl,
      isLowEndMobile: probe.isLowEndMobile,
      antialias: false,
      maxPixelRatio: Math.min(dpr, 1.35),
      shadowsEnabled: !probe.isSoftwareGl,
      shadowMapSize: 1024,
      shadowDistance: 95,
      shadowType: THREE.PCFShadowMap,
      cameraFar: 920,
      trafficCount: 18,
      pedCount: 36,
      rainCount: 680,
      smokeCount: 48,
      trafficCullDist: 380,
      parkedCullDist: 310,
      pedCullDist: 220,
      textureSize: 512,
      buildingTexSize: 512,
      starCount: 600,
      maxAnisotropy: 2,
      allowNormalMaps: true,
      allowClearcoat: true,
      skipTrafficHeavyGlb: false,
      hudEmitInterval: 0.1,
      minimapEmitInterval: 0.25,
    };
  }

  return {
    setting,
    tier: 'high',
    isSoftwareGl: probe.isSoftwareGl,
    isLowEndMobile: probe.isLowEndMobile,
    antialias: !probe.isSoftwareGl,
    maxPixelRatio: probe.isSoftwareGl ? 1 : Math.min(dpr, 2),
    shadowsEnabled: !probe.isSoftwareGl,
    shadowMapSize: probe.isSoftwareGl ? 1024 : 2048,
    shadowDistance: 140,
    shadowType: THREE.PCFSoftShadowMap,
    cameraFar: 1750,
    trafficCount: 26,
    pedCount: 48,
    rainCount: 1100,
    smokeCount: 72,
    trafficCullDist: 800,
    parkedCullDist: 700,
    pedCullDist: 500,
    textureSize: 512,
    buildingTexSize: 512,
    starCount: 900,
    maxAnisotropy: 8,
    allowNormalMaps: true,
    allowClearcoat: true,
    skipTrafficHeavyGlb: false,
    hudEmitInterval: 0.08,
    minimapEmitInterval: 0.2,
  };
}
