import * as THREE from 'three';
import {
  CharacterQualityLevel,
  DestructionLevel,
  GraphicsQualityPreference,
  GraphicsQualityPreset,
  PlayerCustomization,
  PlayerHairStyle,
  ShadowsOverride,
} from './types';

export interface QualityPresetConfig {
  preset: GraphicsQualityPreset;
  label: string;
  pixelRatioCap: number;
  minAdaptiveScale: number;
  useComposer: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024;
  shadowMapType: THREE.ShadowMapType;
  shadowFrustumHalfExtent: number;
  shadowRefreshMovingSec: number;
  shadowRefreshIdleSec: number;
  maxNpcShadowCasters: number;
  maxEnemyShadowCasters: number;
  vehicleCastShadow: boolean;
  propShadowDistance: number;
  rimLightEnabled: boolean;
  maxInteriorLights: number;
  environmentReflections: boolean;
  propCullDistance: number;
  cameraFar: number;
  fogDensityMultiplier: number;
  maxActiveNpcs: number;
  npcSpawnRadius: number;
  npcDespawnRadius: number;
  maxActiveTraffic: number;
  trafficBubbleRadius: number;
  maxFlyingVehicles: number;
  maxCityDrones: number;
  maxMarineVessels: number;
  maxAirEmergencyUnits: number;
  maxCityRobots: number;
  maxActiveEnemies: number;
  chunkSize: number;
  nearChunkRadius: number;
  midChunkRadius: number;
  farChunkRadius: number;
  chunkBuildBudgetMs: number;
  maxNightGlowHalos: number;
  maxNightGlowPools: number;
  weatherParticlesEnabled: boolean;
}

const STORAGE_KEY = 'phonix_graphics_quality_v1';
const SHADOWS_STORAGE_KEY = 'phonix_shadows_override_v1';
const ADAPTIVE_RES_STORAGE_KEY = 'phonix_adaptive_res_v1';

const PRESET_CONFIGS: Record<GraphicsQualityPreset, QualityPresetConfig> = {
  ultra_low: {
    preset: 'ultra_low',
    label: 'Lite',
    pixelRatioCap: 0.78,
    minAdaptiveScale: 0.62,
    useComposer: false,
    shadowsEnabled: false,
    shadowMapSize: 512,
    shadowMapType: THREE.BasicShadowMap,
    shadowFrustumHalfExtent: 20,
    shadowRefreshMovingSec: 0.25,
    shadowRefreshIdleSec: 0.5,
    maxNpcShadowCasters: 0,
    maxEnemyShadowCasters: 0,
    vehicleCastShadow: false,
    propShadowDistance: 0,
    rimLightEnabled: false,
    maxInteriorLights: 1,
    environmentReflections: false,
    propCullDistance: 86,
    cameraFar: 320,
    fogDensityMultiplier: 1.85,
    maxActiveNpcs: 8,
    npcSpawnRadius: 72,
    npcDespawnRadius: 88,
    maxActiveTraffic: 5,
    trafficBubbleRadius: 112,
    maxFlyingVehicles: 2,
    maxCityDrones: 2,
    maxMarineVessels: 1,
    maxAirEmergencyUnits: 1,
    maxCityRobots: 3,
    maxActiveEnemies: 5,
    chunkSize: 160,
    nearChunkRadius: 120,
    midChunkRadius: 215,
    farChunkRadius: 320,
    chunkBuildBudgetMs: 1.8,
    maxNightGlowHalos: 24,
    maxNightGlowPools: 10,
    weatherParticlesEnabled: false,
  },
  low: {
    preset: 'low',
    label: 'Low',
    pixelRatioCap: 1.0,
    minAdaptiveScale: 0.65,
    useComposer: false,
    shadowsEnabled: true,
    shadowMapSize: 512,
    shadowMapType: THREE.BasicShadowMap,
    shadowFrustumHalfExtent: 24,
    shadowRefreshMovingSec: 0.16,
    shadowRefreshIdleSec: 0.3,
    maxNpcShadowCasters: 0,
    maxEnemyShadowCasters: 0,
    vehicleCastShadow: false,
    propShadowDistance: 0,
    rimLightEnabled: true,
    maxInteriorLights: 2,
    environmentReflections: true,
    propCullDistance: 120,
    cameraFar: 440,
    fogDensityMultiplier: 1.4,
    maxActiveNpcs: 16,
    npcSpawnRadius: 94,
    npcDespawnRadius: 110,
    maxActiveTraffic: 8,
    trafficBubbleRadius: 140,
    maxFlyingVehicles: 4,
    maxCityDrones: 4,
    maxMarineVessels: 3,
    maxAirEmergencyUnits: 1,
    maxCityRobots: 6,
    maxActiveEnemies: 8,
    chunkSize: 160,
    nearChunkRadius: 185,
    midChunkRadius: 320,
    farChunkRadius: 460,
    chunkBuildBudgetMs: 2.5,
    maxNightGlowHalos: 44,
    maxNightGlowPools: 20,
    weatherParticlesEnabled: false,
  },
  medium: {
    preset: 'medium',
    label: 'Medium',
    pixelRatioCap: 1.25,
    minAdaptiveScale: 0.68,
    useComposer: false,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowMapType: THREE.PCFShadowMap,
    shadowFrustumHalfExtent: 34,
    shadowRefreshMovingSec: 0.09,
    shadowRefreshIdleSec: 0.18,
    maxNpcShadowCasters: 3,
    maxEnemyShadowCasters: 3,
    vehicleCastShadow: true,
    propShadowDistance: 20,
    rimLightEnabled: true,
    maxInteriorLights: 3,
    environmentReflections: true,
    propCullDistance: 170,
    cameraFar: 600,
    fogDensityMultiplier: 1.12,
    maxActiveNpcs: 24,
    npcSpawnRadius: 112,
    npcDespawnRadius: 130,
    maxActiveTraffic: 12,
    trafficBubbleRadius: 170,
    maxFlyingVehicles: 8,
    maxCityDrones: 7,
    maxMarineVessels: 4,
    maxAirEmergencyUnits: 2,
    maxCityRobots: 9,
    maxActiveEnemies: 12,
    chunkSize: 160,
    nearChunkRadius: 240,
    midChunkRadius: 420,
    farChunkRadius: 600,
    chunkBuildBudgetMs: 3.5,
    maxNightGlowHalos: 72,
    maxNightGlowPools: 32,
    weatherParticlesEnabled: true,
  },
  high: {
    preset: 'high',
    label: 'High',
    pixelRatioCap: 1.5,
    minAdaptiveScale: 0.72,
    useComposer: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowMapType: THREE.PCFShadowMap,
    shadowFrustumHalfExtent: 42,
    shadowRefreshMovingSec: 0.06,
    shadowRefreshIdleSec: 0.12,
    maxNpcShadowCasters: 5,
    maxEnemyShadowCasters: 4,
    vehicleCastShadow: true,
    propShadowDistance: 30,
    rimLightEnabled: true,
    maxInteriorLights: 3,
    environmentReflections: true,
    propCullDistance: 225,
    cameraFar: 780,
    fogDensityMultiplier: 1.0,
    maxActiveNpcs: 30,
    npcSpawnRadius: 126,
    npcDespawnRadius: 146,
    maxActiveTraffic: 14,
    trafficBubbleRadius: 200,
    maxFlyingVehicles: 11,
    maxCityDrones: 9,
    maxMarineVessels: 5,
    maxAirEmergencyUnits: 3,
    maxCityRobots: 13,
    maxActiveEnemies: 15,
    chunkSize: 160,
    nearChunkRadius: 300,
    midChunkRadius: 520,
    farChunkRadius: 760,
    chunkBuildBudgetMs: 5.0,
    maxNightGlowHalos: 92,
    maxNightGlowPools: 42,
    weatherParticlesEnabled: true,
  },
};

export interface GpuDetectionResult {
  isSoftwareGl: boolean;
  rendererString: string;
  recommended: GraphicsQualityPreset;
}

export function detectGpuAndAutoQuality(): GpuDetectionResult {
  try {
    if (typeof document === 'undefined') {
      return {
        isSoftwareGl: true,
        rendererString: 'headless',
        recommended: 'ultra_low',
      };
    }

    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      return {
        isSoftwareGl: true,
        rendererString: 'unavailable',
        recommended: 'ultra_low',
      };
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const maxTexSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const isSoftware =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    if (isSoftware) {
      return {
        isSoftwareGl: true,
        rendererString: gpu,
        recommended: 'ultra_low',
      };
    }

    const cores =
      typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const devMem =
      typeof navigator !== 'undefined'
        ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8)
        : 8;

    const isDiscreteHighEnd =
      /RTX|GTX|Radeon RX|Radeon Pro|Apple M[2-9] Pro|Apple M[2-9] Max|Apple M[2-9] Ultra|Arc A/i.test(
        gpu,
      ) && maxTexSize >= 8192;
    const isModestIntegrated =
      /Intel|UHD|Iris|HD Graphics|Mali|Adreno|Vega [3-8]|Mobile/i.test(gpu) ||
      cores <= 4 ||
      devMem <= 4 ||
      maxTexSize < 8192;

    if (isModestIntegrated && (cores <= 2 || devMem <= 3)) {
      return {
        isSoftwareGl: false,
        rendererString: gpu,
        recommended: 'ultra_low',
      };
    }
    if (isModestIntegrated && (cores <= 4 || devMem <= 4)) {
      return {
        isSoftwareGl: false,
        rendererString: gpu,
        recommended: 'low',
      };
    }
    if (isDiscreteHighEnd && cores >= 6 && devMem >= 8) {
      return {
        isSoftwareGl: false,
        rendererString: gpu,
        recommended: 'high',
      };
    }

    return {
      isSoftwareGl: false,
      rendererString: gpu,
      recommended: 'medium',
    };
  } catch {
    return {
      isSoftwareGl: true,
      rendererString: 'error',
      recommended: 'ultra_low',
    };
  }
}

export function loadSavedQualityPreference(): GraphicsQualityPreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'auto';
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'ultra_low' ||
      raw === 'low' ||
      raw === 'medium' ||
      raw === 'high'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage access restriction
  }
  return 'auto';
}

export function saveQualityPreference(pref: GraphicsQualityPreference): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedShadowsOverride(): ShadowsOverride {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'auto';
    const raw = window.localStorage.getItem(SHADOWS_STORAGE_KEY);
    if (raw === 'auto' || raw === 'on' || raw === 'off') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function saveShadowsOverride(override: ShadowsOverride): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SHADOWS_STORAGE_KEY, override);
    }
  } catch {
    // Ignore storage errors
  }
}

export function resolveEffectiveShadowsEnabled(
  cfg: QualityPresetConfig,
  override: ShadowsOverride,
  isSoftwareGl: boolean,
): boolean {
  if (isSoftwareGl) return false;
  if (override === 'on') return true;
  if (override === 'off') return false;
  return cfg.shadowsEnabled;
}

export function loadSavedAdaptiveResEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(ADAPTIVE_RES_STORAGE_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function saveAdaptiveResEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ADAPTIVE_RES_STORAGE_KEY, String(enabled));
    }
  } catch {
    // Ignore storage errors
  }
}

export function resolveQualityPreset(
  pref: GraphicsQualityPreference,
  detected: GpuDetectionResult,
): GraphicsQualityPreset {
  if (pref === 'auto') return detected.recommended;
  return pref;
}

export function getQualityPresetConfig(
  preset: GraphicsQualityPreset,
): QualityPresetConfig {
  return PRESET_CONFIGS[preset];
}

export interface DestructionBudgetConfig {
  level: DestructionLevel;
  maxDetailedFires: number;
  maxTotalFires: number;
  maxScorchMarks: number;
  maxDebrisChunks: number;
  explosionDebrisMultiplier: number;
  maxExplosionLights: number;
  maxFireLights: number;
}

const DESTRUCTION_STORAGE_KEY = 'phonix_destruction_level_v1';

const DESTRUCTION_BUDGETS: Record<DestructionLevel, DestructionBudgetConfig> = {
  low: {
    level: 'low',
    maxDetailedFires: 6,
    maxTotalFires: 12,
    maxScorchMarks: 10,
    maxDebrisChunks: 32,
    explosionDebrisMultiplier: 0.45,
    maxExplosionLights: 1,
    maxFireLights: 1,
  },
  medium: {
    level: 'medium',
    maxDetailedFires: 9,
    maxTotalFires: 18,
    maxScorchMarks: 18,
    maxDebrisChunks: 64,
    explosionDebrisMultiplier: 0.75,
    maxExplosionLights: 1,
    maxFireLights: 2,
  },
  high: {
    level: 'high',
    maxDetailedFires: 12,
    maxTotalFires: 28,
    maxScorchMarks: 28,
    maxDebrisChunks: 96,
    explosionDebrisMultiplier: 1.0,
    maxExplosionLights: 1,
    maxFireLights: 2,
  },
};

export function loadSavedDestructionLevel(
  fallbackQuality: GraphicsQualityPreset = 'medium',
): DestructionLevel {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(DESTRUCTION_STORAGE_KEY);
      if (raw === 'low' || raw === 'medium' || raw === 'high') {
        return raw;
      }
    }
  } catch {
    // Ignore storage restriction
  }
  return fallbackQuality === 'low' ? 'low' : fallbackQuality === 'high' ? 'high' : 'medium';
}

export function saveDestructionLevel(level: DestructionLevel): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DESTRUCTION_STORAGE_KEY, level);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getDestructionBudgetConfig(
  level: DestructionLevel,
): DestructionBudgetConfig {
  return DESTRUCTION_BUDGETS[level];
}

const CHARACTER_QUALITY_KEY = 'phonix_character_quality_v1';
const PLAYER_CUSTOMIZATION_KEY = 'phonix_player_customization_v1';

const VALID_HAIRSTYLES: ReadonlySet<PlayerHairStyle> = new Set([
  'spiky',
  'swoop',
  'braids',
  'buns',
  'afro',
  'curly',
  'ponytail',
  'long',
  'short',
  'bald',
]);

const VALID_FACIAL_HAIR: ReadonlySet<string> = new Set([
  'none',
  'stubble',
  'beard',
  'goatee',
]);

const LEGACY_HAIR_MAP: Record<string, PlayerHairStyle> = {
  shortCrop: 'short',
  sidePart: 'swoop',
  slickBack: 'swoop',
  undercut: 'spiky',
  curlyAfro: 'afro',
  ponytail: 'ponytail',
  bun: 'buns',
  bobCut: 'curly',
  longWavy: 'long',
  buzz: 'short',
};

export const DEFAULT_PLAYER_CUSTOMIZATION: PlayerCustomization = {
  hairStyle: 'swoop',
  facialHair: 'none',
  skinColor: 0xe2a882,
  hairColor: 0x1e1a18,
  jacketColor: 0x2255a4,
  shirtColor: 0xf1f5f9,
  pantsColor: 0x1d2432,
  bootColor: 0x181d27,
  accentColor: 'ability',
  showBackpack: true,
  showKneePads: true,
  showVisor: false,
  showCap: false,
};

export function loadSavedCharacterQuality(
  fallbackQuality: GraphicsQualityPreset = 'medium',
): CharacterQualityLevel {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(CHARACTER_QUALITY_KEY);
      if (raw === 'low' || raw === 'medium' || raw === 'high') {
        return raw;
      }
    }
  } catch {
    // Ignore storage restriction
  }
  return fallbackQuality === 'low' ? 'medium' : 'high';
}

export function saveCharacterQuality(level: CharacterQualityLevel): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CHARACTER_QUALITY_KEY, level);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedPlayerCustomization(): PlayerCustomization {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PLAYER_CUSTOMIZATION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const rawHair = typeof parsed.hairStyle === 'string' ? parsed.hairStyle : '';
        const migratedHair: PlayerHairStyle = VALID_HAIRSTYLES.has(rawHair as PlayerHairStyle)
          ? (rawHair as PlayerHairStyle)
          : LEGACY_HAIR_MAP[rawHair] ?? DEFAULT_PLAYER_CUSTOMIZATION.hairStyle;
        const rawFacial = typeof parsed.facialHair === 'string' ? parsed.facialHair : '';
        return {
          hairStyle: migratedHair,
          facialHair: VALID_FACIAL_HAIR.has(rawFacial)
            ? (rawFacial as PlayerCustomization['facialHair'])
            : DEFAULT_PLAYER_CUSTOMIZATION.facialHair,
          skinColor:
            typeof parsed.skinColor === 'number' && Number.isFinite(parsed.skinColor)
              ? parsed.skinColor
              : DEFAULT_PLAYER_CUSTOMIZATION.skinColor,
          hairColor:
            typeof parsed.hairColor === 'number' && Number.isFinite(parsed.hairColor)
              ? parsed.hairColor
              : DEFAULT_PLAYER_CUSTOMIZATION.hairColor,
          jacketColor:
            typeof parsed.jacketColor === 'number' && Number.isFinite(parsed.jacketColor)
              ? parsed.jacketColor
              : DEFAULT_PLAYER_CUSTOMIZATION.jacketColor,
          shirtColor:
            typeof parsed.shirtColor === 'number' && Number.isFinite(parsed.shirtColor)
              ? parsed.shirtColor
              : DEFAULT_PLAYER_CUSTOMIZATION.shirtColor,
          pantsColor:
            typeof parsed.pantsColor === 'number' && Number.isFinite(parsed.pantsColor)
              ? parsed.pantsColor
              : DEFAULT_PLAYER_CUSTOMIZATION.pantsColor,
          bootColor:
            typeof parsed.bootColor === 'number' && Number.isFinite(parsed.bootColor)
              ? parsed.bootColor
              : DEFAULT_PLAYER_CUSTOMIZATION.bootColor,
          accentColor:
            parsed.accentColor === 'ability' ||
            (typeof parsed.accentColor === 'number' && Number.isFinite(parsed.accentColor))
              ? parsed.accentColor
              : DEFAULT_PLAYER_CUSTOMIZATION.accentColor,
          showBackpack:
            typeof parsed.showBackpack === 'boolean'
              ? parsed.showBackpack
              : DEFAULT_PLAYER_CUSTOMIZATION.showBackpack,
          showKneePads:
            typeof parsed.showKneePads === 'boolean'
              ? parsed.showKneePads
              : DEFAULT_PLAYER_CUSTOMIZATION.showKneePads,
          showVisor:
            typeof parsed.showVisor === 'boolean'
              ? parsed.showVisor
              : DEFAULT_PLAYER_CUSTOMIZATION.showVisor,
          showCap:
            typeof parsed.showCap === 'boolean'
              ? parsed.showCap
              : DEFAULT_PLAYER_CUSTOMIZATION.showCap,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_PLAYER_CUSTOMIZATION };
}

export function savePlayerCustomization(config: PlayerCustomization): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PLAYER_CUSTOMIZATION_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage errors
  }
}

const AUDIO_VOLUMES_KEY = 'phonix_audio_volumes_v1';

export function loadSavedAudioVolumes(defaults: {
  master: number;
  music: number;
  effects: number;
  vehicles: number;
  voices: number;
  ambience: number;
  ui: number;
}): {
  master: number;
  music: number;
  effects: number;
  vehicles: number;
  voices: number;
  ambience: number;
  ui: number;
} {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(AUDIO_VOLUMES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const clamp = (k: keyof typeof defaults) => {
          const val = parsed[k];
          return typeof val === 'number' && Number.isFinite(val)
            ? Math.max(0, Math.min(1, val))
            : defaults[k];
        };
        return {
          master: clamp('master'),
          music: clamp('music'),
          effects: clamp('effects'),
          vehicles: clamp('vehicles'),
          voices: clamp('voices'),
          ambience: clamp('ambience'),
          ui: clamp('ui'),
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { ...defaults };
}

export function saveAudioVolumes(volumes: {
  master: number;
  music: number;
  effects: number;
  vehicles: number;
  voices: number;
  ambience: number;
  ui: number;
}): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AUDIO_VOLUMES_KEY, JSON.stringify(volumes));
    }
  } catch {
    // Ignore storage errors
  }
}

const MOUSE_SENSITIVITY_KEY = 'phonix_mouse_sensitivity_v1';

export function loadSavedMouseSensitivity(): number {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(MOUSE_SENSITIVITY_KEY);
      if (raw) {
        const val = Number(raw);
        if (Number.isFinite(val)) {
          return Math.max(0.3, Math.min(2.5, val));
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return 1.0;
}

export function saveMouseSensitivity(value: number): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        MOUSE_SENSITIVITY_KEY,
        String(Math.max(0.3, Math.min(2.5, value))),
      );
    }
  } catch {
    // Ignore storage errors
  }
}

const CAMERA_COMFORT_KEY = 'phonix_camera_comfort_v1';

const VALID_FOLLOW_STRENGTHS = new Set(['off', 'low', 'normal', 'high']);
const VALID_SHAKE_LEVELS = new Set(['off', 'low', 'normal']);

export const DEFAULT_SAVED_CAMERA_COMFORT = {
  followStrength: 'normal' as const,
  fovEffects: true,
  shakeLevel: 'normal' as const,
  rollWithBank: false,
  autoFollowOnFoot: false,
  recentreDelaySec: 1.5,
  lookAhead: true,
  reducedMotion: false,
};

export function loadSavedCameraComfort(): {
  followStrength: 'off' | 'low' | 'normal' | 'high';
  fovEffects: boolean;
  shakeLevel: 'off' | 'low' | 'normal';
  rollWithBank: boolean;
  autoFollowOnFoot: boolean;
  recentreDelaySec: number;
  lookAhead: boolean;
  reducedMotion: boolean;
} {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(CAMERA_COMFORT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        return {
          followStrength:
            typeof parsed.followStrength === 'string' &&
            VALID_FOLLOW_STRENGTHS.has(parsed.followStrength)
              ? (parsed.followStrength as 'off' | 'low' | 'normal' | 'high')
              : DEFAULT_SAVED_CAMERA_COMFORT.followStrength,
          fovEffects:
            typeof parsed.fovEffects === 'boolean'
              ? parsed.fovEffects
              : DEFAULT_SAVED_CAMERA_COMFORT.fovEffects,
          shakeLevel:
            typeof parsed.shakeLevel === 'string' &&
            VALID_SHAKE_LEVELS.has(parsed.shakeLevel)
              ? (parsed.shakeLevel as 'off' | 'low' | 'normal')
              : DEFAULT_SAVED_CAMERA_COMFORT.shakeLevel,
          rollWithBank:
            typeof parsed.rollWithBank === 'boolean'
              ? parsed.rollWithBank
              : DEFAULT_SAVED_CAMERA_COMFORT.rollWithBank,
          autoFollowOnFoot:
            typeof parsed.autoFollowOnFoot === 'boolean'
              ? parsed.autoFollowOnFoot
              : DEFAULT_SAVED_CAMERA_COMFORT.autoFollowOnFoot,
          recentreDelaySec:
            typeof parsed.recentreDelaySec === 'number' &&
            Number.isFinite(parsed.recentreDelaySec)
              ? Math.max(0.4, Math.min(5.0, parsed.recentreDelaySec))
              : DEFAULT_SAVED_CAMERA_COMFORT.recentreDelaySec,
          lookAhead:
            typeof parsed.lookAhead === 'boolean'
              ? parsed.lookAhead
              : DEFAULT_SAVED_CAMERA_COMFORT.lookAhead,
          reducedMotion:
            typeof parsed.reducedMotion === 'boolean'
              ? parsed.reducedMotion
              : DEFAULT_SAVED_CAMERA_COMFORT.reducedMotion,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_SAVED_CAMERA_COMFORT };
}

export function saveCameraComfort(settings: {
  followStrength: 'off' | 'low' | 'normal' | 'high';
  fovEffects: boolean;
  shakeLevel: 'off' | 'low' | 'normal';
  rollWithBank: boolean;
  autoFollowOnFoot: boolean;
  recentreDelaySec: number;
  lookAhead: boolean;
  reducedMotion: boolean;
}): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CAMERA_COMFORT_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage errors
  }
}
