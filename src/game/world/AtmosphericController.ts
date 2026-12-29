import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import {
  NightModeOverride,
  RegionId,
  WeatherKind,
  WeatherOverride,
} from '../types';
import {
  MERIDIAN_BLACKOUT_PRESET,
  MERIDIAN_DISTRICT_THEME,
  MERIDIAN_TIME_PRESETS,
} from './MeridianTheme';
import { getRegionAtPosition } from './WorldRegions';

const WEATHER_PARTICLE_COUNT = 220;
const DAY_HOURS_PER_SEC = 1 / 36; // 1 in-game hour every 36 real seconds (~14m full cycle)

export interface TimePhaseWeights {
  dawn: number;
  day: number;
  dusk: number;
  night: number;
  normalNight: number;
  blackoutNight: number;
  dayFactor: number;
  nightGlow: number;
  groundDarken: number;
}

/**
 * Pure convex time-of-day partition tied directly to the 24-hour clock.
 * Guarantees Dawn (06-09), Day (09-17), Dusk (17-20), Normal Night (20-23 & 04-06),
 * and Blackout Night (~23:15-03:45) transition smoothly without snaps.
 */
export function computeTimePhaseWeights(
  hoursRaw: number,
  nightModeOverride: NightModeOverride = 'auto',
): TimePhaseWeights {
  const t = ((hoursRaw % 24) + 24) % 24;
  const dawnIn = THREE.MathUtils.smoothstep(t, 5.0, 6.2);
  const dayIn = THREE.MathUtils.smoothstep(t, 7.6, 9.1);
  const duskIn = THREE.MathUtils.smoothstep(t, 16.5, 17.65);
  const nightIn = THREE.MathUtils.smoothstep(t, 19.45, 20.65);

  const dawn = dawnIn * (1 - dayIn);
  const day = dayIn * (1 - duskIn);
  const dusk = duskIn * (1 - nightIn);
  const night = (1 - dawnIn) + nightIn;

  let blackoutBlend = 0;
  if (nightModeOverride === 'blackout') {
    blackoutBlend = 1;
  } else if (nightModeOverride === 'normal') {
    blackoutBlend = 0;
  } else {
    // Late night blackout window (~23:15 -> 03:45)
    if (t >= 22.9) {
      blackoutBlend = THREE.MathUtils.smoothstep(t, 22.9, 23.6);
    } else if (t <= 4.2) {
      blackoutBlend = 1 - THREE.MathUtils.smoothstep(t, 3.4, 4.2);
    }
  }

  const normalNight = night * (1 - blackoutBlend);
  const blackoutNight = night * blackoutBlend;

  // Overall daylight visibility [0..1] used by traffic/lighting systems
  const dayFactor = THREE.MathUtils.clamp(day + 0.56 * dawn + 0.48 * dusk, 0, 1);
  // Streetlamps, building windows, shop signs & headlights ramp up smoothly through Dusk and stay bright all Night
  const nightGlow = THREE.MathUtils.clamp(night + 0.72 * dusk + 0.34 * dawn, 0, 1);
  // Ground/grass darkening factor so grass never glows neon green at night
  const groundDarken = THREE.MathUtils.clamp(night + 0.44 * dusk + 0.32 * dawn, 0, 1);

  return {
    dawn,
    day,
    dusk,
    night,
    normalNight,
    blackoutNight,
    dayFactor,
    nightGlow,
    groundDarken,
  };
}

// Sky horizon / mid-band / zenith palette per phase (sourced from MeridianTheme)
const _dawnHorizon = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.skyHorizonHex);
const _dawnMid = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.skyMidHex);
const _dawnZenith = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.skyZenithHex);

const _dayHorizonBase = new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyHorizonHex);
const _dayMidBase = new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyMidHex);
const _dayZenith = new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyZenithHex);

const _duskHorizon = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.skyHorizonHex);
const _duskMid = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.skyMidHex);
const _duskZenith = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.skyZenithHex);

const _nightHorizon = new THREE.Color(MERIDIAN_TIME_PRESETS.night.skyHorizonHex);
const _nightMid = new THREE.Color(MERIDIAN_TIME_PRESETS.night.skyMidHex);
const _nightZenith = new THREE.Color(MERIDIAN_TIME_PRESETS.night.skyZenithHex);

const _blackoutHorizon = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.skyHorizonHex);
const _blackoutMid = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.skyMidHex);
const _blackoutZenith = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.skyZenithHex);

// Cloud lit & shaded colors per phase
const _cloudDawnLit = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.cloudLitHex);
const _cloudDayLit = new THREE.Color(MERIDIAN_TIME_PRESETS.day.cloudLitHex);
const _cloudDuskLit = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.cloudLitHex);
const _cloudNightLit = new THREE.Color(MERIDIAN_TIME_PRESETS.night.cloudLitHex);
const _cloudBlackoutLit = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.cloudLitHex);

const _cloudDawnShade = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.cloudShadeHex);
const _cloudDayShade = new THREE.Color(MERIDIAN_TIME_PRESETS.day.cloudShadeHex);
const _cloudDuskShade = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.cloudShadeHex);
const _cloudNightShade = new THREE.Color(MERIDIAN_TIME_PRESETS.night.cloudShadeHex);
const _cloudBlackoutShade = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.cloudShadeHex);

const _rainDayFog = new THREE.Color(0x637e96);
const _rainNightFog = new THREE.Color(0x0f1f3d);
const _rainBlackoutFog = new THREE.Color(0x02040a);

const _fogDayCol = new THREE.Color(0x9eb2c2);
const _fogNightCol = new THREE.Color(0x0d182b);
const _fogBlackoutCol = new THREE.Color(0x020307);

const _stormDayCol = new THREE.Color(0x2b3646);
const _stormNightCol = new THREE.Color(0x060b16);
const _stormBlackoutCol = new THREE.Color(0x010205);

// Directional light colors (Sun / Moon)
const _sunDawnCol = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.sunOrMoonColorHex);
const _sunDayCol = new THREE.Color(MERIDIAN_TIME_PRESETS.day.sunOrMoonColorHex);
const _sunDuskCol = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.sunOrMoonColorHex);
const _moonLightCol = new THREE.Color(MERIDIAN_TIME_PRESETS.night.sunOrMoonColorHex);
const _blackoutMoonCol = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.sunOrMoonColorHex);

// Hemisphere sky & ground bounce colors
const _hemiDawnSky = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.hemiSkyHex);
const _hemiDaySky = new THREE.Color(MERIDIAN_TIME_PRESETS.day.hemiSkyHex);
const _hemiDuskSky = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.hemiSkyHex);
const _hemiNightSky = new THREE.Color(MERIDIAN_TIME_PRESETS.night.hemiSkyHex);
const _hemiBlackoutSky = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.hemiSkyHex);

const _hemiDawnGround = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.hemiGroundHex);
const _hemiDayGround = new THREE.Color(MERIDIAN_TIME_PRESETS.day.hemiGroundHex);
const _hemiDuskGround = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.hemiGroundHex);
const _hemiNightGround = new THREE.Color(MERIDIAN_TIME_PRESETS.night.hemiGroundHex);
const _hemiBlackoutGround = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.hemiGroundHex);

// Ambient & rim fill colors
const _ambientDawnCol = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.ambientHex);
const _ambientDayCol = new THREE.Color(MERIDIAN_TIME_PRESETS.day.ambientHex);
const _ambientDuskCol = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.ambientHex);
const _ambientNightCol = new THREE.Color(MERIDIAN_TIME_PRESETS.night.ambientHex);
const _ambientBlackoutCol = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.ambientHex);

const _rimDawnCol = new THREE.Color(MERIDIAN_TIME_PRESETS.dawn.rimHex);
const _rimDayCol = new THREE.Color(MERIDIAN_TIME_PRESETS.day.rimHex);
const _rimDuskCol = new THREE.Color(MERIDIAN_TIME_PRESETS.dusk.rimHex);
const _rimNightCol = new THREE.Color(MERIDIAN_TIME_PRESETS.night.rimHex);
const _rimBlackoutCol = new THREE.Color(MERIDIAN_BLACKOUT_PRESET.rimHex);

const _lightningFlashCol = new THREE.Color(0xb8d4ff);

// Scratch objects (zero per-frame allocations)
const _regionTint = new THREE.Color();
const _dayHorizonCol = new THREE.Color();
const _dayMidCol = new THREE.Color();
const _targetSky = new THREE.Color();
const _targetMidSky = new THREE.Color();
const _targetZenith = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetCloudLit = new THREE.Color();
const _targetCloudShade = new THREE.Color();
const _targetPrimaryNeon = new THREE.Color();
const _targetSecondaryNeon = new THREE.Color();
const _sunDirScratch = new THREE.Vector3();
const _moonDirScratch = new THREE.Vector3();
const _sunPosScratch = new THREE.Vector3();
const _moonPosScratch = new THREE.Vector3();
const _lightPosScratch = new THREE.Vector3();
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();

function mixFivePhaseColors(
  out: THREE.Color,
  cDawn: THREE.Color,
  cDay: THREE.Color,
  cDusk: THREE.Color,
  cNight: THREE.Color,
  cBlackout: THREE.Color,
  w: TimePhaseWeights,
): THREE.Color {
  return out.setRGB(
    cDawn.r * w.dawn +
      cDay.r * w.day +
      cDusk.r * w.dusk +
      cNight.r * w.normalNight +
      cBlackout.r * w.blackoutNight,
    cDawn.g * w.dawn +
      cDay.g * w.day +
      cDusk.g * w.dusk +
      cNight.g * w.normalNight +
      cBlackout.g * w.blackoutNight,
    cDawn.b * w.dawn +
      cDay.b * w.day +
      cDusk.b * w.dusk +
      cNight.b * w.normalNight +
      cBlackout.b * w.blackoutNight,
  );
}

function mixNightWeatherTint(
  out: THREE.Color,
  dayCol: THREE.Color,
  nightCol: THREE.Color,
  blackoutCol: THREE.Color,
  w: TimePhaseWeights,
): THREE.Color {
  const nightMix = THREE.MathUtils.clamp(w.night + w.dusk * 0.35 + w.dawn * 0.25, 0, 1);
  out.copy(dayCol).lerp(nightCol, nightMix);
  if (w.blackoutNight > 0.001) {
    out.lerp(blackoutCol, w.blackoutNight);
  }
  return out;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uHorizonColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uZenithColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform float uTwilightStrength;
  uniform vec3 uMoonDir;
  uniform float uMoonIntensity;
  uniform float uStarIntensity;
  uniform float uCloudTime;
  uniform float uRainIntensity;
  uniform float uStormIntensity;
  uniform float uFogWeatherIntensity;
  uniform float uLightningFlash;
  uniform vec3 uCloudLitColor;
  uniform vec3 uCloudShadeColor;
  uniform vec3 uCityNeonPrimary;
  uniform vec3 uCityNeonSecondary;
  uniform float uCityHazeIntensity;
  uniform float uStratosphere;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Ultra-cheap 3-octave FBM for layered drifting clouds (0 extra draw calls)
  float fbmClouds(vec2 p) {
    float v = 0.0;
    v += 0.54 * noise2(p);
    v += 0.30 * noise2(p * 2.07 + vec2(13.1, 7.4));
    v += 0.16 * noise2(p * 4.19 + vec2(29.7, 19.2));
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // 3-stop sky dome gradient: horizon -> mid twilight/teal-azure band -> zenith
    float midT = smoothstep(0.0, 0.24, max(y, 0.0));
    float highT = pow(smoothstep(0.14, 0.92, max(y, 0.0)), 0.72);
    vec3 skyCol = mix(uHorizonColor, uMidSkyColor, midT);
    skyCol = mix(skyCol, uZenithColor, highT);

    // Subtle below-horizon blend so distant terrain merges cleanly into horizon fog
    float lowerT = clamp(-y * 4.5, 0.0, 1.0);
    skyCol = mix(skyCol, uHorizonColor * 0.65 + uGroundColor * 0.35, lowerT * 0.85);

    // Solar glow & disc during Dawn / Day / Dusk
    vec3 sunN = normalize(uSunDir);
    if (uSunIntensity > 0.01) {
      float sunDot = max(dot(dir, sunN), 0.0);
      float mieGlow = pow(sunDot, 10.0) * (0.28 + 0.42 * uTwilightStrength) * uSunIntensity;
      float tightHalo = pow(sunDot, 84.0) * 0.55 * uSunIntensity;
      float sunDisc = smoothstep(0.9986, 0.9996, sunDot) * 2.4 * uSunIntensity;
      skyCol += uSunColor * (mieGlow + tightHalo + sunDisc);

      // Warm horizon atmospheric scatter around sunrise/sunset
      float horizonGlow = exp(-abs(y) * 8.0) * uTwilightStrength * (0.35 + 0.65 * pow(sunDot, 2.0));
      skyCol = mix(skyCol, uHorizonColor * 1.08, clamp(horizonGlow * 0.5, 0.0, 0.55));
    }

    // Moon disc & cool lunar corona at night
    if (uMoonIntensity > 0.01 && y > -0.05) {
      vec3 mDir = normalize(uMoonDir);
      float moonDot = max(dot(dir, mDir), 0.0);
      float lunarHalo = pow(moonDot, 18.0) * 0.25 * uMoonIntensity;
      float tightLunarHalo = pow(moonDot, 180.0) * 0.38 * uMoonIntensity;
      float moonDisc = smoothstep(0.9989, 0.99942, moonDot);
      float mShade = 0.85 + 0.15 * sin(dir.x * 165.0 + dir.y * 130.0) * cos(dir.z * 140.0);
      skyCol += vec3(0.46, 0.66, 0.96) * (lunarHalo + tightLunarHalo);
      skyCol = mix(skyCol, vec3(0.92, 0.96, 1.0) * mShade, moonDisc * uMoonIntensity);
    }

    // Layered drifting clouds + twinkling star occlusion + storm lightning glow
    float cloudMaskForStars = 1.0;
    float cloudDensity = 0.0;
    float overcast = clamp(uRainIntensity * 0.72 + uStormIntensity, 0.0, 1.0);
    if (y > 0.018) {
      vec2 cloudUvHigh = dir.xz / (y + 0.18);
      vec2 cloudUvLow = dir.xz / (y + 0.32);

      float layerA = fbmClouds(cloudUvHigh * 0.55 + vec2(uCloudTime * 0.012, uCloudTime * 0.005));
      float layerB = fbmClouds(cloudUvLow * 0.95 + vec2(-uCloudTime * 0.018, uCloudTime * 0.009) + vec2(41.0, 17.0));

      float threshA = mix(0.51, 0.24, overcast);
      float threshB = mix(0.56, 0.29, overcast);
      float dA = smoothstep(threshA, threshA + 0.24, layerA);
      float dB = smoothstep(threshB, threshB + 0.22, layerB);

      cloudDensity = clamp(dA * 0.72 + dB * 0.55, 0.0, 1.0);
      float horizonFade = smoothstep(0.018, 0.16, y);
      float zenithFade = 1.0 - smoothstep(0.78, 1.0, y) * 0.25;
      float cloudAlpha = cloudDensity * horizonFade * zenithFade * mix(0.76, 0.98, overcast);

      // Cloud shading: bright sun side vs cool or stormy underside
      float sunForward = max(dot(dir, sunN), 0.0);
      float shadeFactor = clamp((dB - dA * 0.45) * 0.7 + 0.48 - sunForward * 0.28 + uStormIntensity * 0.18, 0.0, 1.0);
      vec3 cloudCol = mix(uCloudLitColor, uCloudShadeColor, shadeFactor);
      cloudCol += uSunColor * pow(sunForward, 4.0) * (0.14 + 0.26 * uTwilightStrength) * uSunIntensity;
      // Subtle city-neon underglow bouncing onto low night clouds
      cloudCol += mix(uCityNeonPrimary, uCityNeonSecondary, 0.45) * (0.08 * uCityHazeIntensity * (1.0 - smoothstep(0.1, 0.55, y)));

      skyCol = mix(skyCol, cloudCol, cloudAlpha);
      cloudMaskForStars = 1.0 - clamp(cloudAlpha * 1.15, 0.0, 0.96);
    }

    if (uLightningFlash > 0.005) {
      skyCol += vec3(0.72, 0.85, 1.0) * uLightningFlash * (0.22 + cloudDensity * 0.85);
    }

    if (uStarIntensity > 0.02 && y > 0.03) {
      vec3 starCell = floor(dir * 270.0);
      float h = hash31(starCell);
      if (h > 0.9942) {
        float twinkle = smoothstep(0.9942, 0.9999, h);
        float elevMask = smoothstep(0.03, 0.24, y);
        skyCol += vec3(0.84, 0.92, 1.0) * twinkle * elevMask * uStarIntensity * cloudMaskForStars * 1.45;
      }
    }

    // Distant Meridian City glowing horizon haze & soft megacity skyline bounce
    float weatherHazeDamp = 1.0 - clamp(uFogWeatherIntensity * 0.68 + uStormIntensity * 0.45, 0.0, 0.88);
    if (uCityHazeIntensity > 0.01 && y > -0.06 && y < 0.24) {
      float az = atan(dir.z, dir.x);
      float skylineWave = 0.5 + 0.5 * sin(az * 7.0 + 1.2) * cos(az * 13.0 - 0.6);
      float hazeBand = exp(-max(y, 0.0) * 18.0) * smoothstep(-0.06, 0.005, y);
      float neonBlend = 0.5 + 0.5 * sin(az * 3.0 + 0.7);
      vec3 neonHaze = mix(uCityNeonPrimary, uCityNeonSecondary, neonBlend);
      vec3 cityGlow = mix(neonHaze, vec3(0.75, 0.88, 1.0), 0.22);
      float glowStrength = hazeBand * (0.28 + 0.22 * skylineWave) * uCityHazeIntensity * weatherHazeDamp * (1.0 - uRainIntensity * 0.2);
      skyCol += cityGlow * glowStrength;
    }

    // Heavy fog softens the upper horizon band smoothly into the fog wall
    if (uFogWeatherIntensity > 0.02) {
      float fogVeil = uFogWeatherIntensity * (1.0 - smoothstep(0.04, 0.62, max(y, 0.0)));
      skyCol = mix(skyCol, uHorizonColor, clamp(fogVeil * 0.88, 0.0, 0.88));
    }

    // Permanent Stratosphere band: darkens sky to near-black, bright stars, thin horizon band, curved Earth glow
    if (uStratosphere > 0.005) {
      float s = clamp(uStratosphere, 0.0, 1.0);
      vec3 spaceBlack = vec3(0.005, 0.008, 0.018);
      float upperMask = smoothstep(-0.08, 0.28, y);
      skyCol = mix(skyCol, spaceBlack, s * (0.62 + 0.36 * upperMask));

      // Bright crisp starfield across upper sky hemisphere
      if (y > -0.04) {
        vec3 stCell = floor(dir * 210.0);
        float sh = hash31(stCell);
        if (sh > 0.986) {
          float br = smoothstep(0.986, 0.9995, sh);
          float tint = hash31(stCell + vec3(19.3, 7.1, 3.7));
          vec3 starRgb = mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.95, 0.84), tint);
          skyCol += starRgb * br * s * smoothstep(-0.04, 0.16, y) * 2.1;
        }
      }

      // Faint curved Earth arc below the horizon
      float curveOffset = -0.10 - dot(dir.xz, dir.xz) * 0.065;
      float limbBand = exp(-abs(y - curveOffset) * 34.0);
      vec3 atmoCyan = vec3(0.28, 0.68, 1.0);
      vec3 atmoEdge = vec3(0.84, 0.95, 1.0);
      skyCol += mix(atmoCyan, atmoEdge, smoothstep(0.35, 0.95, limbBand)) * limbBand * s * 0.95;

      // Subtle warm city-light haze pool directly below in the curved dark hemisphere
      if (y < curveOffset) {
        float belowMask = smoothstep(curveOffset, curveOffset - 0.38, y);
        vec3 planetDark = vec3(0.012, 0.024, 0.052);
        vec3 cityPool = mix(uCityNeonPrimary, vec3(1.0, 0.84, 0.56), 0.65) * 0.14;
        float lightPatch = smoothstep(0.62, 0.92, noise2(dir.xz * 26.0)) * belowMask;
        skyCol = mix(skyCol, planetDark + cityPool * lightPatch, belowMask * s * 0.68);
      }
    }

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export class AtmosphericController {
  public readonly root = new THREE.Group();
  public onLightningStrike?: (distanceNorm: number) => void;

  private timeOfDayHours = 14.2; // Starts early afternoon
  private nightModeOverride: NightModeOverride = 'auto';
  private weatherOverride: WeatherOverride = 'auto';
  private currentRegionId: RegionId = 'central';
  private targetFogDensity = 0.0029;
  private dayFactor = 1.0;
  private phaseWeights: TimePhaseWeights = computeTimePhaseWeights(14.2, 'auto');
  private snapNextUpdate = true;
  private elapsedAtmosphereSec = 0;
  private cloudTimeAccum = 0;
  private currentDistrictNeonHex = MERIDIAN_DISTRICT_THEME.central.primaryNeonHex;
  private currentSecondaryNeonHex = MERIDIAN_DISTRICT_THEME.central.secondaryNeonHex;
  private currentHorizonHex = MERIDIAN_TIME_PRESETS.day.skyHorizonHex;

  private weatherMode:
    | 'clear'
    | 'commercial'
    | 'suburbs'
    | 'smog'
    | 'coastal'
    | 'rural'
    | 'alpine'
    | 'dust' = 'clear';

  private readonly ambientLight: THREE.AmbientLight;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyDome: THREE.Mesh;

  private readonly weatherGeo: THREE.BufferGeometry;
  private readonly weatherMat: THREE.PointsMaterial;
  private readonly weatherPoints: THREE.Points;
  private readonly particleOffsets: Float32Array;
  private fogMultiplier = 1.0;
  private weatherEnabled = true;

  private weatherCycleTimer = 25;
  private rainIntensity = 0;
  private fogWeatherIntensity = 0;
  private hurricaneIntensity = 0;
  private windX = 0;
  private windZ = 0;
  private lightningFlash = 0;
  private lightningTimer = 5.5;

  private lockTimeOfDayHours: number | null = null;
  private indoorMissionOverride = false;
  private indoorAlarmPulse = 0;

  // Toggleable Mission 7 rooftop rain & Mission 8 storm/cloud deck (OFF by default in free roam)
  private rooftopRainActive = false;
  private rooftopRainCenter = new THREE.Vector3(
    BALANCE.locations.campusAnnex.centerX,
    BALANCE.locations.campusAnnex.roofY,
    BALANCE.locations.campusAnnex.centerZ,
  );
  private rooftopRainRadius: number = BALANCE.locations.rooftopRain.radius;
  private rooftopRainPoints: THREE.Points | null = null;
  private rooftopRainGeo: THREE.BufferGeometry | null = null;
  private rooftopRainMat: THREE.PointsMaterial | null = null;
  private rooftopRainOffsets: Float32Array | null = null;

  private missionStormActive = false;
  private cloudDeckGroup: THREE.Group | null = null;
  private cloudDeckGeos: THREE.BufferGeometry[] = [];
  private cloudDeckMats: THREE.Material[] = [];
  private readonly stratStarGeo: THREE.BufferGeometry;
  private readonly stratStarMat: THREE.PointsMaterial;
  private readonly stratStars: THREE.Points;
  private stratosphereFactor = 0;
  private stratosphereOverride: number | null = null;
  private stratPeakMb = 0;
  private stratClimbsCompleted = 0;
  private stratWasHigh = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly sunLight: THREE.DirectionalLight,
    private readonly hemiLight: THREE.HemisphereLight,
    private readonly rimLight: THREE.DirectionalLight,
  ) {
    this.root.name = 'PhonixAtmosphere';
    scene.add(this.root);

    this.ambientLight = new THREE.AmbientLight(
      MERIDIAN_TIME_PRESETS.day.ambientHex,
      MERIDIAN_TIME_PRESETS.day.ambientIntensity,
    );
    this.root.add(this.ambientLight);

    // Procedural Sky Dome (radius 680 within default high camera.far = 780)
    this.skyGeo = new THREE.SphereGeometry(680, 28, 18);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uHorizonColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyHorizonHex) },
        uMidSkyColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyMidHex) },
        uZenithColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyZenithHex) },
        uGroundColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.hemiGroundHex) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
        uSunColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.sunOrMoonColorHex) },
        uSunIntensity: { value: 1.0 },
        uTwilightStrength: { value: 0.0 },
        uMoonDir: { value: new THREE.Vector3(-0.35, 0.62, -0.45).normalize() },
        uMoonIntensity: { value: 0.0 },
        uStarIntensity: { value: 0.0 },
        uCloudTime: { value: 0.0 },
        uRainIntensity: { value: 0.0 },
        uStormIntensity: { value: 0.0 },
        uFogWeatherIntensity: { value: 0.0 },
        uLightningFlash: { value: 0.0 },
        uCloudLitColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.cloudLitHex) },
        uCloudShadeColor: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.cloudShadeHex) },
        uCityNeonPrimary: { value: new THREE.Color(MERIDIAN_DISTRICT_THEME.central.primaryNeonHex) },
        uCityNeonSecondary: { value: new THREE.Color(MERIDIAN_DISTRICT_THEME.central.secondaryNeonHex) },
        uCityHazeIntensity: { value: MERIDIAN_TIME_PRESETS.day.cityHazeIntensity },
        uStratosphere: { value: 0.0 },
      },
    });
    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyDome.name = 'PhonixSkyDome';
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;
    this.root.add(this.skyDome);

    // Pooled Stratosphere star points (zero real-time lights, zero per-frame allocations)
    const sCfg = BALANCE.stratosphere;
    const starPos = new Float32Array(sCfg.starCount * 3);
    const starCol = new Float32Array(sCfg.starCount * 3);
    for (let i = 0; i < sCfg.starCount; i++) {
      const u = ((i * 0.61803398875) % 1) * 2 - 1;
      const theta = i * 2.399963229728653;
      const elev = Math.max(-0.08, u);
      const radXY = Math.sqrt(Math.max(0, 1 - elev * elev));
      const r = sCfg.starSphereRadius;
      starPos[i * 3] = Math.cos(theta) * radXY * r;
      starPos[i * 3 + 1] = elev * r;
      starPos[i * 3 + 2] = Math.sin(theta) * radXY * r;
      const bright = 0.72 + ((i * 37) % 100) / 350;
      const warm = (i % 7) === 0;
      starCol[i * 3] = warm ? bright : bright * 0.86;
      starCol[i * 3 + 1] = warm ? bright * 0.94 : bright * 0.94;
      starCol[i * 3 + 2] = warm ? bright * 0.78 : bright;
    }
    this.stratStarGeo = new THREE.BufferGeometry();
    this.stratStarGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stratStarGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    this.stratStarMat = new THREE.PointsMaterial({
      size: 2.8,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stratStars = new THREE.Points(this.stratStarGeo, this.stratStarMat);
    this.stratStars.name = 'StratosphereStars';
    this.stratStars.frustumCulled = false;
    this.stratStars.visible = false;
    this.root.add(this.stratStars);

    this.particleOffsets = new Float32Array(WEATHER_PARTICLE_COUNT * 3);
    for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
      this.particleOffsets[i * 3] = (Math.random() - 0.5) * 34;
      this.particleOffsets[i * 3 + 1] = Math.random() * 14;
      this.particleOffsets[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }

    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particleOffsets, 3),
    );
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.22,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.frustumCulled = false;
    this.root.add(this.weatherPoints);
  }

  public setQualitySettings(
    fogMultiplier: number,
    weatherParticlesEnabled: boolean,
    cameraFar = 780,
  ): void {
    this.fogMultiplier = Math.max(0.5, fogMultiplier);
    this.weatherEnabled = weatherParticlesEnabled;
    this.weatherPoints.visible = weatherParticlesEnabled && !this.indoorMissionOverride;
    const domeScale = Math.min(1, Math.max(0.35, (cameraFar * 0.88) / 680));
    this.skyDome.scale.setScalar(domeScale);
  }

  public getTimeOfDayHours(): number {
    return this.timeOfDayHours;
  }

  public setTimeOfDay(hours: number, snap = true): void {
    this.timeOfDayHours = ((hours % 24) + 24) % 24;
    if (snap) {
      this.snapNextUpdate = true;
    }
  }

  public setTimeOfDayLock(hours: number | null): void {
    if (hours === null) {
      this.lockTimeOfDayHours = null;
      return;
    }
    this.lockTimeOfDayHours = ((hours % 24) + 24) % 24;
    this.timeOfDayHours = this.lockTimeOfDayHours;
    this.snapNextUpdate = true;
  }

  public advanceTimeOfDay(deltaHours: number): void {
    this.setTimeOfDay(this.timeOfDayHours + deltaHours, true);
  }

  public setNightModeOverride(mode: NightModeOverride, snap = true): void {
    this.nightModeOverride = mode;
    if (snap) {
      this.snapNextUpdate = true;
    }
  }

  public getNightModeOverride(): NightModeOverride {
    return this.nightModeOverride;
  }

  public getBlackoutFactor(): number {
    return this.phaseWeights.blackoutNight;
  }

  public setWeatherOverride(mode: WeatherOverride, snap = false): void {
    this.weatherOverride = mode;
    if (snap) {
      this.snapNextUpdate = true;
    }
  }

  public getWeatherOverride(): WeatherOverride {
    return this.weatherOverride;
  }

  public getActiveWeatherKind(): WeatherKind {
    if (this.hurricaneIntensity > 0.25) return 'hurricane';
    if (this.fogWeatherIntensity > 0.25 && this.rainIntensity < 0.35) return 'foggy';
    if (this.rainIntensity > 0.2) return 'rain';
    return 'clear';
  }

  public getTimeLabel(): string {
    const h = Math.floor(this.timeOfDayHours);
    const m = Math.floor((this.timeOfDayHours - h) * 60);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    let phase = this.phaseWeights.blackoutNight > 0.5 ? 'Blackout' : 'Night';
    if (h >= 6 && h < 9) phase = 'Dawn';
    else if (h >= 9 && h < 17) phase = 'Day';
    else if (h >= 17 && h < 20) phase = 'Dusk';
    return `${phase} · ${hh}:${mm}`;
  }

  public getRainIntensity(): number {
    return this.rainIntensity;
  }

  public getFogWeatherIntensity(): number {
    return this.fogWeatherIntensity;
  }

  public getHurricaneIntensity(): number {
    return this.hurricaneIntensity;
  }

  public getLightningFlash(): number {
    return this.lightningFlash;
  }

  public getWindX(): number {
    return this.windX;
  }

  public getWindZ(): number {
    return this.windZ;
  }

  public getWindSpeedMs(): number {
    return Math.hypot(this.windX, this.windZ);
  }

  public getWindVector(out: THREE.Vector2): THREE.Vector2 {
    return out.set(this.windX, this.windZ);
  }

  public setRainOverride(intensity: number | null): void {
    if (intensity === null) {
      this.weatherOverride = 'auto';
    } else if (intensity <= 0.05) {
      this.weatherOverride = 'clear';
    } else {
      this.weatherOverride = 'rain';
    }
  }

  public getDistrictNeonHex(): number {
    return this.currentDistrictNeonHex;
  }

  public getSecondaryNeonHex(): number {
    return this.currentSecondaryNeonHex;
  }

  public getSkyHorizonHex(): number {
    return this.currentHorizonHex;
  }

  public getElapsedTime(): number {
    return this.elapsedAtmosphereSec;
  }

  public setIndoorMissionOverride(enabled: boolean, alarmPulse = 0): void {
    const changed = this.indoorMissionOverride !== enabled;
    this.indoorMissionOverride = enabled;
    this.indoorAlarmPulse = THREE.MathUtils.clamp(alarmPulse, 0, 1);
    this.skyDome.visible = !enabled;
    this.weatherPoints.visible = !enabled && this.weatherEnabled;
    if (enabled) {
      this.lightningFlash = 0;
      this.windX = 0;
      this.windZ = 0;
    }
    if (!enabled && changed) {
      this.snapNextUpdate = true;
    }
  }

  public setLocalRooftopRain(active: boolean, center?: THREE.Vector3, radius?: number): void {
    this.rooftopRainActive = active;
    if (center) this.rooftopRainCenter.copy(center);
    if (radius !== undefined) this.rooftopRainRadius = radius;
    if (active && !this.rooftopRainPoints) {
      const cfg = BALANCE.locations.rooftopRain;
      this.rooftopRainOffsets = new Float32Array(cfg.particleCount * 3);
      for (let i = 0; i < cfg.particleCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.rooftopRainRadius;
        this.rooftopRainOffsets[i * 3] = Math.cos(ang) * r;
        this.rooftopRainOffsets[i * 3 + 1] = Math.random() * cfg.height;
        this.rooftopRainOffsets[i * 3 + 2] = Math.sin(ang) * r;
      }
      this.rooftopRainGeo = new THREE.BufferGeometry();
      this.rooftopRainGeo.setAttribute('position', new THREE.BufferAttribute(this.rooftopRainOffsets, 3));
      this.rooftopRainMat = new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.34,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      this.rooftopRainPoints = new THREE.Points(this.rooftopRainGeo, this.rooftopRainMat);
      this.rooftopRainPoints.frustumCulled = false;
      this.root.add(this.rooftopRainPoints);
    }
    if (this.rooftopRainPoints) {
      this.rooftopRainPoints.visible = active && !this.indoorMissionOverride;
      this.rooftopRainPoints.position.copy(this.rooftopRainCenter);
    }
  }

  public isRooftopRainActive(): boolean {
    return this.rooftopRainActive;
  }

  public setMissionStormMode(active: boolean): void {
    this.missionStormActive = active;
    if (active) {
      this.weatherOverride = 'hurricane';
      if (!this.cloudDeckGroup) {
        this.buildMissionCloudDeck();
      }
      if (this.cloudDeckGroup) {
        this.cloudDeckGroup.visible = !this.indoorMissionOverride;
      }
    } else {
      this.weatherOverride = 'auto';
      if (this.cloudDeckGroup) {
        this.cloudDeckGroup.visible = false;
      }
    }
    this.snapNextUpdate = true;
  }

  public isMissionStormActive(): boolean {
    return this.missionStormActive;
  }

  private buildMissionCloudDeck(): void {
    const cfg = BALANCE.locations.mission8Prep;
    const g = new THREE.Group();
    g.name = 'Mission8CloudDeck';
    const tileGeo = new THREE.BoxGeometry(118, 16, 94);
    const highMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const stormMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.cloudDeckGeos.push(tileGeo);
    this.cloudDeckMats.push(highMat, stormMat);

    const highDeck = new THREE.InstancedMesh(tileGeo, highMat, cfg.cloudDeckTileCount);
    const stormDeck = new THREE.InstancedMesh(tileGeo, stormMat, cfg.cloudDeckTileCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cfg.cloudDeckTileCount; i++) {
      const ang = (i / cfg.cloudDeckTileCount) * Math.PI * 2 + (i % 5) * 0.41;
      const dist = 60 + ((i * 97) % cfg.cloudDeckSpread);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const scaleX = 0.8 + (i % 4) * 0.35;
      const scaleZ = 0.85 + ((i * 3) % 4) * 0.3;
      dummy.position.set(x, cfg.cloudDeckY + (i % 3) * 14, z);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(scaleX, 0.7 + (i % 2) * 0.5, scaleZ);
      dummy.updateMatrix();
      highDeck.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x * 0.82, cfg.stormLayerY + ((i + 1) % 3) * 10, z * 0.82);
      dummy.rotation.set(0, -ang, 0);
      dummy.scale.set(scaleX * 0.95, 0.9, scaleZ * 0.95);
      dummy.updateMatrix();
      stormDeck.setMatrixAt(i, dummy.matrix);
    }
    highDeck.computeBoundingSphere();
    stormDeck.computeBoundingSphere();
    g.add(highDeck, stormDeck);
    this.cloudDeckGroup = g;
    this.root.add(g);
  }

  public update(dt: number, playerPos: THREE.Vector3): void {
    this.elapsedAtmosphereSec += dt;
    if (this.indoorMissionOverride) {
      this.hurricaneIntensity = 0;
      this.fogWeatherIntensity = 0;
      this.rainIntensity = 0;
      this.windX = 0;
      this.windZ = 0;
      this.lightningFlash = 0;

      const alarm = this.indoorAlarmPulse;
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.setRGB(
          0.02 + alarm * 0.1,
          0.04 + alarm * 0.01,
          0.08,
        );
      }
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setRGB(
          0.03 + alarm * 0.14,
          0.055 + alarm * 0.01,
          0.11,
        );
        this.scene.fog.density = 0.0085;
      }
      this.sunLight.position.set(playerPos.x + 8, 28, playerPos.z + 10);
      this.sunLight.target.position.set(playerPos.x, 0, playerPos.z);
      this.sunLight.target.updateMatrixWorld();
      this.sunLight.color.setRGB(0.62 + alarm * 0.35, 0.78 - alarm * 0.4, 0.96 - alarm * 0.5);
      this.sunLight.intensity = 0.38;
      this.hemiLight.color.setRGB(0.62 + alarm * 0.36, 0.8 - alarm * 0.42, 1.0 - alarm * 0.55);
      this.hemiLight.groundColor.setRGB(0.11 + alarm * 0.08, 0.15, 0.22);
      this.hemiLight.intensity = 1.05;
      this.ambientLight.color.setRGB(0.4 + alarm * 0.45, 0.56 - alarm * 0.28, 0.78 - alarm * 0.42);
      this.ambientLight.intensity = 0.55 + alarm * 0.22;
      this.rimLight.color.setRGB(0.28 + alarm * 0.65, 0.65 - alarm * 0.4, 1.0 - alarm * 0.65);
      this.rimLight.intensity = 0.32 + alarm * 0.25;
      this.scene.environmentIntensity = 0.24;
      this.skyDome.visible = false;
      this.weatherPoints.visible = false;
      return;
    }

    if (this.lockTimeOfDayHours !== null) {
      this.timeOfDayHours = this.lockTimeOfDayHours;
    } else {
      this.timeOfDayHours = (this.timeOfDayHours + dt * DAY_HOURS_PER_SEC) % 24;
    }

    this.weatherCycleTimer = (this.weatherCycleTimer + dt) % 240;
    const region = getRegionAtPosition(playerPos.x, playerPos.z);
    this.currentRegionId = region.id;
    this.weatherMode = region.ambientWeather;

    const districtTheme = MERIDIAN_DISTRICT_THEME[region.id];
    this.currentDistrictNeonHex = districtTheme.primaryNeonHex;
    this.currentSecondaryNeonHex = districtTheme.secondaryNeonHex;

    // Dynamic weather cycle: Clear -> Foggy -> Rain -> Hurricane -> Clear
    let targetFogWeather = 0;
    let targetRain = 0;
    let targetHurricane = 0;

    if (this.weatherOverride !== 'auto') {
      if (this.weatherOverride === 'foggy') {
        targetFogWeather = 1.0;
      } else if (this.weatherOverride === 'rain') {
        targetRain = 0.9;
      } else if (this.weatherOverride === 'hurricane') {
        targetHurricane = 1.0;
        targetRain = 1.0;
        targetFogWeather = 0.42;
      }
    } else {
      const cyc = this.weatherCycleTimer;
      if (cyc >= 95 && cyc < 140) {
        const phase = (cyc - 95) / 45;
        targetFogWeather = Math.sin(phase * Math.PI) * 0.92;
      } else if (cyc >= 140 && cyc < 180 && this.weatherMode !== 'dust') {
        const phase = (cyc - 140) / 40;
        const regionalBias =
          this.weatherMode === 'coastal' || this.weatherMode === 'alpine' ? 0.95 : 0.8;
        targetRain = Math.sin(phase * Math.PI) * regionalBias;
      } else if (cyc >= 180 && cyc < 228 && this.weatherMode !== 'dust') {
        const phase = (cyc - 180) / 48;
        const stormEnv = Math.sin(phase * Math.PI);
        targetHurricane = stormEnv;
        targetRain = stormEnv;
        targetFogWeather = stormEnv * 0.42;
      }
    }

    const weatherLerp = this.snapNextUpdate ? 1 : 1 - Math.exp(-1.15 * dt);
    this.fogWeatherIntensity = THREE.MathUtils.lerp(
      this.fogWeatherIntensity,
      targetFogWeather,
      weatherLerp,
    );
    this.rainIntensity = THREE.MathUtils.lerp(
      this.rainIntensity,
      targetRain,
      weatherLerp,
    );
    this.hurricaneIntensity = THREE.MathUtils.lerp(
      this.hurricaneIntensity,
      targetHurricane,
      weatherLerp,
    );

    // Dynamic gusts & hurricane wind vector
    const targetWindX =
      this.hurricaneIntensity > 0.02
        ? -(10.2 + 4.4 * Math.sin(this.elapsedAtmosphereSec * 0.72) + 1.8 * Math.cos(this.elapsedAtmosphereSec * 1.9)) *
          this.hurricaneIntensity
        : -1.1 * this.fogWeatherIntensity;
    const targetWindZ =
      this.hurricaneIntensity > 0.02
        ? (4.2 + 2.6 * Math.cos(this.elapsedAtmosphereSec * 0.56)) * this.hurricaneIntensity
        : 0.4 * this.fogWeatherIntensity;
    const windLerp = this.snapNextUpdate ? 1 : 1 - Math.exp(-2.2 * dt);
    this.windX = THREE.MathUtils.lerp(this.windX, targetWindX, windLerp);
    this.windZ = THREE.MathUtils.lerp(this.windZ, targetWindZ, windLerp);

    // Storm lightning bolts + procedural thunder dispatch
    if (this.hurricaneIntensity > 0.35) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 4.2 + Math.random() * 6.8;
        this.onLightningStrike?.(0.2 + Math.random() * 0.65);
      }
    } else {
      this.lightningTimer = Math.min(this.lightningTimer, 3.2);
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    const flickerPulse =
      this.lightningFlash > 0.15
        ? this.lightningFlash * (0.65 + 0.35 * Math.abs(Math.sin(this.elapsedAtmosphereSec * 52)))
        : this.lightningFlash;

    const w = computeTimePhaseWeights(this.timeOfDayHours, this.nightModeOverride);
    this.phaseWeights = w;
    this.dayFactor = w.dayFactor;

    this.cloudTimeAccum += dt * (1 + this.hurricaneIntensity * 4.5);

    // 1. Sky Palette (Horizon, Mid-Band, Zenith) smoothly driven by clock weights + blackout night + region tint
    _regionTint.setHex(region.skyTintHex);
    _dayHorizonCol.copy(_dayHorizonBase).lerp(_regionTint, 0.34);
    _dayMidCol.copy(_dayMidBase).lerp(_regionTint, 0.22);

    mixFivePhaseColors(
      _targetSky,
      _dawnHorizon,
      _dayHorizonCol,
      _duskHorizon,
      _nightHorizon,
      _blackoutHorizon,
      w,
    );
    mixFivePhaseColors(
      _targetMidSky,
      _dawnMid,
      _dayMidCol,
      _duskMid,
      _nightMid,
      _blackoutMid,
      w,
    );
    mixFivePhaseColors(
      _targetZenith,
      _dawnZenith,
      _dayZenith,
      _duskZenith,
      _nightZenith,
      _blackoutZenith,
      w,
    );

    mixFivePhaseColors(
      _targetCloudLit,
      _cloudDawnLit,
      _cloudDayLit,
      _cloudDuskLit,
      _cloudNightLit,
      _cloudBlackoutLit,
      w,
    );
    mixFivePhaseColors(
      _targetCloudShade,
      _cloudDawnShade,
      _cloudDayShade,
      _cloudDuskShade,
      _cloudNightShade,
      _cloudBlackoutShade,
      w,
    );

    if (this.rainIntensity > 0.04) {
      mixNightWeatherTint(_tmpColorA, _rainDayFog, _rainNightFog, _rainBlackoutFog, w);
      const rainMix = this.rainIntensity * 0.42;
      _targetSky.lerp(_tmpColorA, rainMix);
      _targetMidSky.lerp(_tmpColorA, rainMix * 0.85);
      _targetZenith.lerp(_tmpColorA, rainMix * 0.72);
      _targetCloudLit.lerp(_tmpColorA, rainMix * 0.7);
      _targetCloudShade.lerp(_tmpColorA, rainMix * 0.55);
    }

    if (this.hurricaneIntensity > 0.03) {
      mixNightWeatherTint(_tmpColorC, _stormDayCol, _stormNightCol, _stormBlackoutCol, w);
      const stormMix = this.hurricaneIntensity * 0.72;
      _targetSky.lerp(_tmpColorC, stormMix);
      _targetMidSky.lerp(_tmpColorC, stormMix * 0.9);
      _targetZenith.lerp(_tmpColorC, stormMix * 0.85);
      _targetCloudLit.lerp(_tmpColorC, stormMix * 0.85);
      _targetCloudShade.lerp(_tmpColorC, stormMix * 0.9);
    }

    if (this.fogWeatherIntensity > 0.03) {
      mixNightWeatherTint(_tmpColorB, _fogDayCol, _fogNightCol, _fogBlackoutCol, w);
      const fogMix = this.fogWeatherIntensity * (1 - this.hurricaneIntensity * 0.55) * 0.76;
      _targetSky.lerp(_tmpColorB, fogMix);
      _targetMidSky.lerp(_tmpColorB, fogMix * 0.68);
      _targetZenith.lerp(_tmpColorB, fogMix * 0.42);
      _targetCloudLit.lerp(_tmpColorB, fogMix * 0.5);
    }

    const hazeIntensity =
      (w.dawn * MERIDIAN_TIME_PRESETS.dawn.cityHazeIntensity +
        w.day * MERIDIAN_TIME_PRESETS.day.cityHazeIntensity +
        w.dusk * MERIDIAN_TIME_PRESETS.dusk.cityHazeIntensity +
        w.normalNight * MERIDIAN_TIME_PRESETS.night.cityHazeIntensity +
        w.blackoutNight * MERIDIAN_BLACKOUT_PRESET.cityHazeIntensity) *
      districtTheme.hazeStrength *
      (1 - this.hurricaneIntensity * 0.45);

    // Fog tracks sky horizon color plus muted distant city haze (suppressed during Blackout/Foggy)
    _targetPrimaryNeon.setHex(districtTheme.primaryNeonHex);
    _targetSecondaryNeon.setHex(districtTheme.secondaryNeonHex);
    _targetFog.copy(_targetSky);
    if (hazeIntensity > 0.15 && w.blackoutNight < 0.75) {
      _tmpColorB.copy(_targetPrimaryNeon).lerp(_targetSecondaryNeon, 0.45);
      const hazeFogWeight =
        Math.min(0.16, hazeIntensity * 0.12) *
        (1 - w.blackoutNight * 0.85) *
        (1 - this.fogWeatherIntensity * 0.75);
      _targetFog.lerp(_tmpColorB, hazeFogWeight);
    }

    const blendAlpha = this.snapNextUpdate ? 1 : 1 - Math.exp(-3.0 * dt);
    this.snapNextUpdate = false;

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_targetSky, blendAlpha);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(_targetFog, blendAlpha);
      this.currentHorizonHex = this.scene.fog.color.getHex();
      const baseDensity = region.fogDensity;
      const weatherDensityBoost =
        1 +
        w.normalNight * 0.14 +
        w.blackoutNight * 0.42 +
        this.rainIntensity * 0.32 +
        this.fogWeatherIntensity * 4.15 +
        this.hurricaneIntensity * 1.85;
      const sCfg = BALANCE.stratosphere;
      const altStrat =
        this.stratosphereOverride !== null
          ? this.stratosphereOverride
          : THREE.MathUtils.smoothstep(playerPos.y, sCfg.startY, sCfg.fullDarkY);
      this.stratosphereFactor = altStrat;
      const stratFogScale = 1 - altStrat * 0.82;
      this.targetFogDensity = baseDensity * weatherDensityBoost * this.fogMultiplier * stratFogScale;
      this.scene.fog.density = THREE.MathUtils.lerp(
        this.scene.fog.density,
        this.targetFogDensity,
        blendAlpha,
      );
    }

    // 2. Solar & Lunar Orbital Angles (long low-angle shadows during Dawn & Dusk)
    const sunProg = THREE.MathUtils.clamp((this.timeOfDayHours - 5.25) / 15.25, 0, 1);
    const sunAz = sunProg * Math.PI;
    const sunArc = Math.sin(sunProg * Math.PI);
    const sunElevRad = 0.19 + sunArc * 0.86;
    const cosSunElev = Math.cos(sunElevRad);
    _sunDirScratch
      .set(
        Math.cos(sunAz) * cosSunElev,
        Math.sin(sunElevRad),
        0.38 + Math.sin(sunAz) * 0.25 * cosSunElev,
      )
      .normalize();

    const wrappedNightHours =
      this.timeOfDayHours >= 19.25
        ? this.timeOfDayHours - 19.25
        : this.timeOfDayHours + 4.75;
    const moonProg = THREE.MathUtils.clamp(wrappedNightHours / 11.0, 0, 1);
    const moonAz = moonProg * Math.PI;
    const moonElevRad = 0.34 + Math.sin(moonProg * Math.PI) * 0.48;
    const cosMoonElev = Math.cos(moonElevRad);
    _moonDirScratch
      .set(
        -Math.cos(moonAz) * cosMoonElev,
        Math.sin(moonElevRad),
        -0.36 - Math.sin(moonAz) * 0.22 * cosMoonElev,
      )
      .normalize();

    const px = Math.round(playerPos.x / 2) * 2;
    const pz = Math.round(playerPos.z / 2) * 2;
    const targetY = Math.max(0, playerPos.y * 0.25);

    const orbitRadius = 112;
    _sunPosScratch.copy(_sunDirScratch).multiplyScalar(orbitRadius);
    _moonPosScratch.copy(_moonDirScratch).multiplyScalar(orbitRadius);
    _lightPosScratch.copy(_sunPosScratch).lerp(_moonPosScratch, w.night);

    this.sunLight.position.set(
      px + _lightPosScratch.x,
      Math.max(16, _lightPosScratch.y + targetY),
      pz + _lightPosScratch.z,
    );
    this.sunLight.target.position.set(px, targetY, pz);
    this.sunLight.target.updateMatrixWorld();

    mixFivePhaseColors(
      _tmpColorA,
      _sunDawnCol,
      _sunDayCol,
      _sunDuskCol,
      _moonLightCol,
      _blackoutMoonCol,
      w,
    );
    if (flickerPulse > 0.02) {
      _tmpColorA.lerp(_lightningFlashCol, Math.min(0.85, flickerPulse));
    }
    this.sunLight.color.lerp(_tmpColorA, blendAlpha);

    const sunTargetIntensity =
      w.dawn * MERIDIAN_TIME_PRESETS.dawn.sunOrMoonIntensity +
      w.day * MERIDIAN_TIME_PRESETS.day.sunOrMoonIntensity +
      w.dusk * MERIDIAN_TIME_PRESETS.dusk.sunOrMoonIntensity +
      w.normalNight * MERIDIAN_TIME_PRESETS.night.sunOrMoonIntensity +
      w.blackoutNight * MERIDIAN_BLACKOUT_PRESET.sunOrMoonIntensity;
    const weatherDim = Math.max(
      0.18,
      1 -
        this.rainIntensity * 0.28 -
        this.fogWeatherIntensity * 0.45 -
        this.hurricaneIntensity * 0.36,
    );
    const lightningSunBoost = flickerPulse * 1.45;
    this.sunLight.intensity = THREE.MathUtils.lerp(
      this.sunLight.intensity,
      sunTargetIntensity * weatherDim + lightningSunBoost,
      flickerPulse > 0.02 ? 0.5 : blendAlpha,
    );

    const shadowBlurRadius =
      1.6 + (w.dawn + w.dusk) * 1.05 + w.night * 0.5 + this.fogWeatherIntensity * 1.2;
    this.sunLight.shadow.radius = shadowBlurRadius;

    // 3. Hemisphere, Ambient, Rim & Environment IBL Attenuation
    mixFivePhaseColors(
      _tmpColorA,
      _hemiDawnSky,
      _hemiDaySky,
      _hemiDuskSky,
      _hemiNightSky,
      _hemiBlackoutSky,
      w,
    );
    if (flickerPulse > 0.02) {
      _tmpColorA.lerp(_lightningFlashCol, Math.min(0.6, flickerPulse * 0.6));
    }
    this.hemiLight.color.lerp(_tmpColorA, blendAlpha);

    mixFivePhaseColors(
      _tmpColorB,
      _hemiDawnGround,
      _hemiDayGround,
      _hemiDuskGround,
      _hemiNightGround,
      _hemiBlackoutGround,
      w,
    );
    this.hemiLight.groundColor.lerp(_tmpColorB, blendAlpha);

    const targetHemiIntensity =
      w.dawn * MERIDIAN_TIME_PRESETS.dawn.hemiIntensity +
      w.day * MERIDIAN_TIME_PRESETS.day.hemiIntensity +
      w.dusk * MERIDIAN_TIME_PRESETS.dusk.hemiIntensity +
      w.normalNight * MERIDIAN_TIME_PRESETS.night.hemiIntensity +
      w.blackoutNight * MERIDIAN_BLACKOUT_PRESET.hemiIntensity;
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      targetHemiIntensity * (1 - this.hurricaneIntensity * 0.25) + flickerPulse * 0.55,
      flickerPulse > 0.02 ? 0.5 : blendAlpha,
    );

    mixFivePhaseColors(
      _tmpColorA,
      _ambientDawnCol,
      _ambientDayCol,
      _ambientDuskCol,
      _ambientNightCol,
      _ambientBlackoutCol,
      w,
    );
    if (flickerPulse > 0.02) {
      _tmpColorA.lerp(_lightningFlashCol, Math.min(0.5, flickerPulse * 0.5));
    }
    this.ambientLight.color.lerp(_tmpColorA, blendAlpha);
    const targetAmbientIntensity =
      w.dawn * MERIDIAN_TIME_PRESETS.dawn.ambientIntensity +
      w.day * MERIDIAN_TIME_PRESETS.day.ambientIntensity +
      w.dusk * MERIDIAN_TIME_PRESETS.dusk.ambientIntensity +
      w.normalNight * MERIDIAN_TIME_PRESETS.night.ambientIntensity +
      w.blackoutNight * MERIDIAN_BLACKOUT_PRESET.ambientIntensity;
    this.ambientLight.intensity = THREE.MathUtils.lerp(
      this.ambientLight.intensity,
      targetAmbientIntensity + flickerPulse * 0.35,
      flickerPulse > 0.02 ? 0.5 : blendAlpha,
    );

    mixFivePhaseColors(
      _tmpColorA,
      _rimDawnCol,
      _rimDayCol,
      _rimDuskCol,
      _rimNightCol,
      _rimBlackoutCol,
      w,
    );
    this.rimLight.color.lerp(_tmpColorA, blendAlpha);
    const targetRimIntensity =
      w.dawn * MERIDIAN_TIME_PRESETS.dawn.rimIntensity +
      w.day * MERIDIAN_TIME_PRESETS.day.rimIntensity +
      w.dusk * MERIDIAN_TIME_PRESETS.dusk.rimIntensity +
      w.normalNight * MERIDIAN_TIME_PRESETS.night.rimIntensity +
      w.blackoutNight * MERIDIAN_BLACKOUT_PRESET.rimIntensity;
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      targetRimIntensity * (1 - this.fogWeatherIntensity * 0.55 - this.hurricaneIntensity * 0.45),
      blendAlpha,
    );

    // Throttle RoomEnvironment IBL at night & blackout so unlit areas stay dark
    const targetEnvIntensity =
      w.dawn * MERIDIAN_TIME_PRESETS.dawn.envIntensity +
      w.day * MERIDIAN_TIME_PRESETS.day.envIntensity +
      w.dusk * MERIDIAN_TIME_PRESETS.dusk.envIntensity +
      w.normalNight * MERIDIAN_TIME_PRESETS.night.envIntensity +
      w.blackoutNight * MERIDIAN_BLACKOUT_PRESET.envIntensity;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      this.scene.environmentIntensity,
      targetEnvIntensity * (1 - this.hurricaneIntensity * 0.35),
      blendAlpha,
    );

    // 4. Sync Sky Dome uniforms (sky gradient, clouds, sun, moon, stars, storm & lightning)
    const skyVisibility = Math.max(
      0,
      1 -
        Math.max(
          this.rainIntensity * 0.65,
          this.fogWeatherIntensity * 0.85,
          this.hurricaneIntensity * 0.92,
        ),
    );
    this.skyDome.position.copy(playerPos);
    this.skyMat.uniforms.uHorizonColor.value.lerp(_targetSky, blendAlpha);
    this.skyMat.uniforms.uMidSkyColor.value.lerp(_targetMidSky, blendAlpha);
    this.skyMat.uniforms.uZenithColor.value.lerp(_targetZenith, blendAlpha);
    this.skyMat.uniforms.uGroundColor.value.copy(this.hemiLight.groundColor);
    this.skyMat.uniforms.uSunDir.value.copy(_sunDirScratch);
    this.skyMat.uniforms.uSunColor.value.setRGB(
      _sunDawnCol.r * w.dawn + _sunDayCol.r * w.day + _sunDuskCol.r * w.dusk,
      _sunDawnCol.g * w.dawn + _sunDayCol.g * w.day + _sunDuskCol.g * w.dusk,
      _sunDawnCol.b * w.dawn + _sunDayCol.b * w.day + _sunDuskCol.b * w.dusk,
    );
    this.skyMat.uniforms.uSunIntensity.value =
      THREE.MathUtils.clamp(w.dawn * 0.95 + w.day * 1.0 + w.dusk * 0.95, 0, 1) *
      skyVisibility;
    this.skyMat.uniforms.uTwilightStrength.value = THREE.MathUtils.clamp(
      w.dawn + w.dusk,
      0,
      1,
    );
    this.skyMat.uniforms.uMoonDir.value.copy(_moonDirScratch);
    this.skyMat.uniforms.uMoonIntensity.value =
      THREE.MathUtils.clamp(
        w.normalNight * 1.0 + w.blackoutNight * 0.14 + w.dusk * 0.35 + w.dawn * 0.25,
        0,
        1,
      ) * skyVisibility;
    this.skyMat.uniforms.uStarIntensity.value =
      THREE.MathUtils.clamp(
        w.normalNight * 1.0 + w.blackoutNight * 0.45 + w.dusk * 0.25 - w.day * 0.5,
        0,
        1,
      ) * skyVisibility;

    this.skyMat.uniforms.uCloudTime.value = this.cloudTimeAccum;
    this.skyMat.uniforms.uRainIntensity.value = this.rainIntensity;
    this.skyMat.uniforms.uStormIntensity.value = this.hurricaneIntensity;
    this.skyMat.uniforms.uFogWeatherIntensity.value = this.fogWeatherIntensity;
    this.skyMat.uniforms.uLightningFlash.value = flickerPulse;
    this.skyMat.uniforms.uCloudLitColor.value.lerp(_targetCloudLit, blendAlpha);
    this.skyMat.uniforms.uCloudShadeColor.value.lerp(_targetCloudShade, blendAlpha);
    this.skyMat.uniforms.uCityNeonPrimary.value.lerp(_targetPrimaryNeon, blendAlpha);
    this.skyMat.uniforms.uCityNeonSecondary.value.lerp(_targetSecondaryNeon, blendAlpha);
    this.skyMat.uniforms.uCityHazeIntensity.value = THREE.MathUtils.lerp(
      this.skyMat.uniforms.uCityHazeIntensity.value,
      hazeIntensity * (1 - this.stratosphereFactor * 0.65),
      blendAlpha,
    );
    this.skyMat.uniforms.uStratosphere.value = this.stratosphereFactor;
    this.stratStars.position.copy(playerPos);
    const starOp = THREE.MathUtils.clamp((this.stratosphereFactor - 0.08) * 1.12, 0, 0.96);
    this.stratStarMat.opacity = starOp;
    this.stratStars.visible = !this.indoorMissionOverride && starOp > 0.01;

    // Memory check tracking across long vertical climbs & descents
    if (this.stratosphereFactor > 0.65) {
      this.stratWasHigh = true;
    } else if (this.stratWasHigh && this.stratosphereFactor < 0.05) {
      this.stratWasHigh = false;
      this.stratClimbsCompleted++;
    }
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    if (perfMem?.usedJSHeapSize) {
      const mb = perfMem.usedJSHeapSize / (1024 * 1024);
      if (mb > this.stratPeakMb) this.stratPeakMb = mb;
    }

    // Localized regional weather motes, fog wisps & rain/hurricane streaks around player
    if (this.weatherEnabled) {
      this.updateWeatherParticles(dt, playerPos);
    }

    // Optional toggleable Mission 7 rooftop rain sheet
    if (this.rooftopRainActive && this.rooftopRainPoints && this.rooftopRainOffsets && this.rooftopRainGeo) {
      this.rooftopRainPoints.visible = !this.indoorMissionOverride;
      this.rooftopRainPoints.position.copy(this.rooftopRainCenter);
      const rCfg = BALANCE.locations.rooftopRain;
      const arr = this.rooftopRainOffsets;
      for (let i = 0; i < rCfg.particleCount; i++) {
        const ix = i * 3;
        arr[ix + 1] -= rCfg.fallSpeed * dt;
        if (arr[ix + 1] < 0) arr[ix + 1] += rCfg.height;
      }
      this.rooftopRainGeo.attributes.position.needsUpdate = true;
    }

    // Slowly drift Mission 8 cloud deck if active
    if (this.cloudDeckGroup) {
      this.cloudDeckGroup.visible = this.missionStormActive && !this.indoorMissionOverride;
      if (this.cloudDeckGroup.visible) {
        this.cloudDeckGroup.rotation.y += dt * 0.012;
      }
    }
  }

  private updateWeatherParticles(dt: number, playerPos: THREE.Vector3): void {
    this.weatherPoints.position.set(playerPos.x, Math.max(0, playerPos.y), playerPos.z);

    let speedX = 0.5;
    let speedY = -0.35;
    let speedZ = 0.2;
    let targetOpacity = 0.0;
    let colorHex = 0xe2e8f0;
    let ptSize = 0.2;

    switch (this.weatherMode) {
      case 'dust':
        speedX = 4.5;
        speedY = -0.15;
        speedZ = 1.6;
        targetOpacity = 0.45;
        colorHex = 0xf5d090;
        ptSize = 0.24;
        break;
      case 'alpine':
        speedX = 1.1;
        speedY = -1.6;
        speedZ = 0.6;
        targetOpacity = 0.52;
        colorHex = 0xe0f2fe;
        ptSize = 0.22;
        break;
      case 'smog':
        speedX = 0.9;
        speedY = 0.45;
        speedZ = -0.5;
        targetOpacity = 0.34;
        colorHex = 0xfbbf24;
        ptSize = 0.19;
        break;
      case 'coastal':
        speedX = 2.4;
        speedY = 0.12;
        speedZ = -1.4;
        targetOpacity = 0.32;
        colorHex = 0xa5f3fc;
        ptSize = 0.22;
        break;
      case 'commercial':
        speedX = 1.4;
        speedY = 0.06;
        speedZ = -0.6;
        targetOpacity = 0.22;
        colorHex = 0xf5d0fe;
        ptSize = 0.18;
        break;
      case 'suburbs':
        speedX = 1.0;
        speedY = 0.05;
        speedZ = 0.5;
        targetOpacity = 0.24;
        colorHex = 0xbaf7ff;
        ptSize = 0.18;
        break;
      case 'rural':
        speedX = 1.2;
        speedY = 0.08;
        speedZ = 0.7;
        targetOpacity = 0.26;
        colorHex = 0xbbf7d0;
        ptSize = 0.17;
        break;
      default:
        targetOpacity = 0.12;
        colorHex = 0xbae6fd;
        break;
    }

    if (this.hurricaneIntensity > 0.15) {
      speedX = this.windX * 1.48;
      speedY = -20.5 - this.hurricaneIntensity * 8.0;
      speedZ = this.windZ * 1.48;
      targetOpacity = Math.max(targetOpacity, 0.48 + this.hurricaneIntensity * 0.42);
      colorHex = this.lightningFlash > 0.25 ? 0xe0f2fe : 0x93c5fd;
      ptSize = 0.34;
    } else if (this.rainIntensity > 0.12) {
      speedX = 2.0 + this.windX * 0.4;
      speedY = -13.2 - this.rainIntensity * 4.8;
      speedZ = 0.8 + this.windZ * 0.4;
      targetOpacity = Math.max(targetOpacity, 0.34 + this.rainIntensity * 0.45);
      colorHex = 0x7dd3fc;
      ptSize = 0.3;
    } else if (this.fogWeatherIntensity > 0.12) {
      speedX = this.windX * 0.85;
      speedY = 0.04;
      speedZ = this.windZ * 0.85;
      targetOpacity = Math.max(targetOpacity, 0.16 + this.fogWeatherIntensity * 0.22);
      colorHex = this.phaseWeights.blackoutNight > 0.5 ? 0x1e293b : 0xcbd5e1;
      ptSize = 0.38;
    }

    this.weatherMat.opacity = THREE.MathUtils.lerp(
      this.weatherMat.opacity,
      targetOpacity,
      1 - Math.exp(-3 * dt),
    );
    this.weatherMat.color.setHex(colorHex);
    this.weatherMat.size = ptSize;

    const arr = this.particleOffsets;
    for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
      const ix = i * 3;
      arr[ix] += speedX * dt;
      arr[ix + 1] += speedY * dt;
      arr[ix + 2] += speedZ * dt;

      if (arr[ix] > 17) arr[ix] -= 34;
      if (arr[ix] < -17) arr[ix] += 34;
      if (arr[ix + 1] > 14) arr[ix + 1] -= 14;
      if (arr[ix + 1] < 0) arr[ix + 1] += 14;
      if (arr[ix + 2] > 17) arr[ix + 2] -= 34;
      if (arr[ix + 2] < -17) arr[ix + 2] += 34;
    }
    this.weatherGeo.attributes.position.needsUpdate = true;
  }

  public getDayFactor(): number {
    return this.dayFactor;
  }

  public getPhaseWeights(): TimePhaseWeights {
    return this.phaseWeights;
  }

  public getCurrentRegionId(): RegionId {
    return this.currentRegionId;
  }

  public getStratosphereFactor(): number {
    return this.stratosphereFactor;
  }

  public setStratosphereOverride(val: number | null): void {
    this.stratosphereOverride = val;
  }

  public getStratosphereMemoryStats(): { currentMb: number; peakMb: number; climbsCompleted: number } {
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    const currentMb = perfMem?.usedJSHeapSize ? perfMem.usedJSHeapSize / (1024 * 1024) : 0;
    return {
      currentMb: Number(currentMb.toFixed(1)),
      peakMb: Number(Math.max(this.stratPeakMb, currentMb).toFixed(1)),
      climbsCompleted: this.stratClimbsCompleted,
    };
  }

  public dispose(): void {
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.stratStarGeo.dispose();
    this.stratStarMat.dispose();
    this.weatherGeo.dispose();
    this.weatherMat.dispose();
    this.rooftopRainGeo?.dispose();
    this.rooftopRainMat?.dispose();
    for (const g of this.cloudDeckGeos) g.dispose();
    for (const m of this.cloudDeckMats) m.dispose();
    this.cloudDeckGeos = [];
    this.cloudDeckMats = [];
  }
}
