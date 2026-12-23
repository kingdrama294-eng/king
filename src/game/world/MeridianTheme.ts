import { RegionId } from '../types';

/**
 * MERIDIAN CITY (2030) — CENTRAL ART DIRECTION & THEME STYLE GUIDE
 *
 * Clean, glossy, corporate-futuristic metropolis controlled by KILLA Inc.
 * Bright neon sci-fi atmosphere on the surface with crisp architectural
 * contrast and zero extra real-time lights or reflection render passes.
 */

export const MERIDIAN_PALETTE = {
  // Architectural Bases (Deep Navy, Charcoal, Clean White & Silver)
  navyDeep: 0x0b1526,
  navyMid: 0x13223b,
  navyPanel: 0x192b49,
  charcoalDark: 0x171e29,
  charcoalMid: 0x242e3d,
  silverBright: 0xd4deec,
  silverBrushed: 0xb7c4d6,
  whiteGloss: 0xeef4fc,
  whitePanel: 0xdce5f2,

  // KILLA Inc. Corporate Brand
  killaRed: 0xe61c38,
  killaRedNeon: 0xff2446,
  killaCrimsonDark: 0x6b1020,

  // Vivid Neon Accents
  neonCyan: 0x00f0ff,
  neonMagenta: 0xff2ec4,
  neonViolet: 0x9d4edd,
  neonElectricBlue: 0x2563ff,
  neonLime: 0x4ade80,
  neonOrange: 0xff7b00,
  neonAmber: 0xffb703,

  // Surface & Glass Tints
  glassSkyTeal: 0x8ad8f0,
  glassDeepTeal: 0x1a384d,
  asphaltBase: 0x1e2530,
  plazaClean: 0xcbd6e6,
} as const;

export interface DistrictNeonTheme {
  primaryNeonHex: number;
  secondaryNeonHex: number;
  skyTintHex: number;
  fogHex: number;
  fogDensity: number;
  hazeStrength: number;
}

/**
 * Dominant neon signature & atmospheric haze per region.
 * Preserves existing RegionId keys across the world map and streaming system.
 */
export const MERIDIAN_DISTRICT_THEME: Record<RegionId, DistrictNeonTheme> = {
  central: {
    // KILLA Corporate Core: bold KILLA red + surgical cyan
    primaryNeonHex: MERIDIAN_PALETTE.killaRedNeon,
    secondaryNeonHex: MERIDIAN_PALETTE.neonCyan,
    skyTintHex: 0x9ed8ea,
    fogHex: 0x9dd5e8,
    fogDensity: 0.0029,
    hazeStrength: 1.0,
  },
  commercial: {
    // Galleria & Entertainment Grid: vivid magenta + ultraviolet
    primaryNeonHex: MERIDIAN_PALETTE.neonMagenta,
    secondaryNeonHex: MERIDIAN_PALETTE.neonViolet,
    skyTintHex: 0xb8cef0,
    fogHex: 0xb7ccec,
    fogDensity: 0.0028,
    hazeStrength: 0.95,
  },
  suburbs: {
    // Residential / Lowell Fringe: cool cyan + warm amber streetlamps
    primaryNeonHex: MERIDIAN_PALETTE.neonCyan,
    secondaryNeonHex: MERIDIAN_PALETTE.neonAmber,
    skyTintHex: 0xb2dfec,
    fogHex: 0xb4deea,
    fogDensity: 0.0025,
    hazeStrength: 0.62,
  },
  industrial: {
    // Biotech Reactors & Heavy Grid: electric blue + hazard orange
    primaryNeonHex: MERIDIAN_PALETTE.neonOrange,
    secondaryNeonHex: MERIDIAN_PALETTE.neonElectricBlue,
    skyTintHex: 0xaabcc9,
    fogHex: 0xa6b8c4,
    fogDensity: 0.0034,
    hazeStrength: 0.85,
  },
  coastal: {
    // Meridian Harbor & Bay: luminous aqua cyan + electric blue
    primaryNeonHex: MERIDIAN_PALETTE.neonCyan,
    secondaryNeonHex: MERIDIAN_PALETTE.neonElectricBlue,
    skyTintHex: 0x99def2,
    fogHex: 0xa2e0f2,
    fogDensity: 0.0026,
    hazeStrength: 0.58,
  },
  rural: {
    // Eco-Agritech Greenbelt: bio-lime + crisp teal
    primaryNeonHex: MERIDIAN_PALETTE.neonLime,
    secondaryNeonHex: MERIDIAN_PALETTE.neonCyan,
    skyTintHex: 0xb0dfd8,
    fogHex: 0xb3dfd6,
    fogDensity: 0.0026,
    hazeStrength: 0.42,
  },
  mountain: {
    // Northern Alpine Array: glacial cyan + violet relay beacons
    primaryNeonHex: MERIDIAN_PALETTE.neonViolet,
    secondaryNeonHex: MERIDIAN_PALETTE.neonCyan,
    skyTintHex: 0xa4cfe8,
    fogHex: 0xb2d8ec,
    fogDensity: 0.0031,
    hazeStrength: 0.36,
  },
  desert: {
    // Solar Array & Drylands: solar amber-orange + cyan telemetry
    primaryNeonHex: MERIDIAN_PALETTE.neonOrange,
    secondaryNeonHex: MERIDIAN_PALETTE.neonCyan,
    skyTintHex: 0xdccbb2,
    fogHex: 0xd7c5aa,
    fogDensity: 0.0032,
    hazeStrength: 0.45,
  },
};

export interface TimeOfDayAtmospherePreset {
  skyHorizonHex: number;
  skyMidHex: number;
  skyZenithHex: number;
  cloudLitHex: number;
  cloudShadeHex: number;
  sunOrMoonColorHex: number;
  sunOrMoonIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  ambientHex: number;
  ambientIntensity: number;
  rimHex: number;
  rimIntensity: number;
  envIntensity: number;
  cityHazeIntensity: number;
}

/**
 * Sky, cloud, directional, ambient, hemi, rim & haze presets per phase.
 * Dusk uses rich purple-orange (never black); Night uses deep navy blue (never pitch black).
 */
export const MERIDIAN_TIME_PRESETS: Record<
  'dawn' | 'day' | 'dusk' | 'night',
  TimeOfDayAtmospherePreset
> = {
  dawn: {
    skyHorizonHex: 0xffa787,
    skyMidHex: 0xe684b6,
    skyZenithHex: 0x3b63b8,
    cloudLitHex: 0xffd2b8,
    cloudShadeHex: 0x7c5c94,
    sunOrMoonColorHex: 0xffc89e,
    sunOrMoonIntensity: 1.45,
    hemiSkyHex: 0xffbfe0,
    hemiGroundHex: 0x453542,
    hemiIntensity: 0.56,
    ambientHex: 0x3d3054,
    ambientIntensity: 0.12,
    rimHex: 0xf4a8d2,
    rimIntensity: 0.36,
    envIntensity: 0.48,
    cityHazeIntensity: 0.45,
  },
  day: {
    // Crisp blue-teal sci-fi daytime sky
    skyHorizonHex: 0x9fe0f2,
    skyMidHex: 0x4fa8df,
    skyZenithHex: 0x1e5dc2,
    cloudLitHex: 0xf5fbff,
    cloudShadeHex: 0x89b8d8,
    sunOrMoonColorHex: 0xfff8ee,
    sunOrMoonIntensity: 2.15,
    hemiSkyHex: 0xcff4ff,
    hemiGroundHex: 0x4d5663,
    hemiIntensity: 0.8,
    ambientHex: 0xd4f0ff,
    ambientIntensity: 0.09,
    rimHex: 0x8cd6ff,
    rimIntensity: 0.52,
    envIntensity: 1.0,
    cityHazeIntensity: 0.14,
  },
  dusk: {
    // Purple & orange sunset sky (never dark/black)
    skyHorizonHex: 0xff7f47,
    skyMidHex: 0x9b3e8c,
    skyZenithHex: 0x2b2060,
    cloudLitHex: 0xff9b66,
    cloudShadeHex: 0x4e2d6e,
    sunOrMoonColorHex: 0xff9254,
    sunOrMoonIntensity: 1.32,
    hemiSkyHex: 0xb96cc8,
    hemiGroundHex: 0x35253c,
    hemiIntensity: 0.48,
    ambientHex: 0x3a244f,
    ambientIntensity: 0.11,
    rimHex: 0xd47be0,
    rimIntensity: 0.34,
    envIntensity: 0.4,
    cityHazeIntensity: 0.78,
  },
  night: {
    // Deep blue night sky (never pure black) with cool moonlight & vivid neon contrast
    skyHorizonHex: 0x162d5c,
    skyMidHex: 0x0e2047,
    skyZenithHex: 0x08132e,
    cloudLitHex: 0x2b4b84,
    cloudShadeHex: 0x0d1b38,
    sunOrMoonColorHex: 0x84b3ed,
    sunOrMoonIntensity: 0.32,
    hemiSkyHex: 0x1e3870,
    hemiGroundHex: 0x080f1c,
    hemiIntensity: 0.21,
    ambientHex: 0x172d59,
    ambientIntensity: 0.14,
    rimHex: 0x4580c8,
    rimIntensity: 0.16,
    envIntensity: 0.14,
    cityHazeIntensity: 1.0,
  },
};

/**
 * Ultra-dark blackout night preset where moonlight and ambient fill collapse so
 * streetlights, building windows, neon signage, and vehicle headlights are the primary illumination.
 */
export const MERIDIAN_BLACKOUT_PRESET: TimeOfDayAtmospherePreset = {
  skyHorizonHex: 0x020307,
  skyMidHex: 0x010205,
  skyZenithHex: 0x000103,
  cloudLitHex: 0x060912,
  cloudShadeHex: 0x010206,
  sunOrMoonColorHex: 0x182235,
  sunOrMoonIntensity: 0.018,
  hemiSkyHex: 0x050812,
  hemiGroundHex: 0x010204,
  hemiIntensity: 0.022,
  ambientHex: 0x04070f,
  ambientIntensity: 0.016,
  rimHex: 0x08101c,
  rimIntensity: 0.012,
  envIntensity: 0.014,
  cityHazeIntensity: 0.22,
};

export interface MaterialPresetSpec {
  color: number;
  roughness: number;
  metalness: number;
  emissive?: number;
  emissiveIntensity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  envMapIntensity?: number;
}

export const MERIDIAN_MATERIAL_PRESETS = {
  scifiWhitePanel: {
    color: MERIDIAN_PALETTE.whitePanel,
    roughness: 0.34,
    metalness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.25,
  } satisfies MaterialPresetSpec,
  scifiNavyPanel: {
    color: MERIDIAN_PALETTE.navyPanel,
    roughness: 0.32,
    metalness: 0.54,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.3,
  } satisfies MaterialPresetSpec,
  scifiCharcoal: {
    color: MERIDIAN_PALETTE.charcoalMid,
    roughness: 0.44,
    metalness: 0.52,
    envMapIntensity: 1.15,
  } satisfies MaterialPresetSpec,
  killaRedEmissive: {
    color: MERIDIAN_PALETTE.killaRed,
    emissive: MERIDIAN_PALETTE.killaRedNeon,
    emissiveIntensity: 1.65,
    roughness: 0.24,
    metalness: 0.2,
  } satisfies MaterialPresetSpec,
  neonCyan: {
    color: 0xb8fbff,
    emissive: MERIDIAN_PALETTE.neonCyan,
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.1,
  } satisfies MaterialPresetSpec,
  neonMagenta: {
    color: 0xffcef3,
    emissive: MERIDIAN_PALETTE.neonMagenta,
    emissiveIntensity: 1.8,
    roughness: 0.18,
    metalness: 0.1,
  } satisfies MaterialPresetSpec,
  neonViolet: {
    color: 0xe2c7ff,
    emissive: MERIDIAN_PALETTE.neonViolet,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.1,
  } satisfies MaterialPresetSpec,
  neonBlue: {
    color: 0xc2d8ff,
    emissive: MERIDIAN_PALETTE.neonElectricBlue,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.1,
  } satisfies MaterialPresetSpec,
  neonLime: {
    color: 0xcfffe0,
    emissive: MERIDIAN_PALETTE.neonLime,
    emissiveIntensity: 1.7,
    roughness: 0.2,
    metalness: 0.1,
  } satisfies MaterialPresetSpec,
  neonOrange: {
    color: 0xffe0c2,
    emissive: MERIDIAN_PALETTE.neonOrange,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.1,
  } satisfies MaterialPresetSpec,
} as const;
