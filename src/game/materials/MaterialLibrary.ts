import * as THREE from 'three';
import {
  MERIDIAN_DISTRICT_THEME,
  MERIDIAN_MATERIAL_PRESETS,
  MERIDIAN_PALETTE,
  MERIDIAN_TIME_PRESETS,
} from '../world/MeridianTheme';
import { getSharedVehicleGlassGradientTex } from '../world/VehicleGeometryHelpers';
import { TextureBundle } from './ProceduralTextures';

export interface MaterialLibrary {
  asphalt: THREE.MeshStandardMaterial;
  asphaltShoulder: THREE.MeshStandardMaterial;
  roadMarkingWhite: THREE.MeshStandardMaterial;
  roadMarkingAmber: THREE.MeshStandardMaterial;
  tactileYellow: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  curb: THREE.MeshStandardMaterial;
  drainGrateMat: THREE.MeshStandardMaterial;
  plazaTile: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  concreteLight: THREE.MeshStandardMaterial;
  concreteMid: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  roofMembrane: THREE.MeshStandardMaterial;
  brickFacade: THREE.MeshStandardMaterial;
  glassCurtain: THREE.MeshPhysicalMaterial;
  glassStorefront: THREE.MeshPhysicalMaterial;
  windowGlassDark: THREE.MeshPhysicalMaterial;
  vehicleCabinGlass: THREE.MeshPhysicalMaterial;
  interiorWarmGlow: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  brushedAluminum: THREE.MeshStandardMaterial;
  warmEmissiveLamp: THREE.MeshStandardMaterial;
  beaconAmber: THREE.MeshStandardMaterial;
  woodBench: THREE.MeshStandardMaterial;
  hydrantRed: THREE.MeshStandardMaterial;
  horizonTerrain: THREE.MeshStandardMaterial;
  vertexTerrain: THREE.MeshStandardMaterial;
  stopSignMat: THREE.MeshStandardMaterial;
  speedSignMat: THREE.MeshStandardMaterial;
  speed55SignMat: THREE.MeshStandardMaterial;
  speed80SignMat: THREE.MeshStandardMaterial;
  speed100SignMat: THREE.MeshStandardMaterial;
  oneWaySignMat: THREE.MeshStandardMaterial;
  deadEndSignMat: THREE.MeshStandardMaterial;
  pedSignMat: THREE.MeshStandardMaterial;
  streetSignMat: THREE.MeshStandardMaterial;
  busMapMat: THREE.MeshStandardMaterial;
  manholeMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  // Meridian City 2030 Shared Palette Materials
  scifiWhitePanel: THREE.MeshPhysicalMaterial;
  scifiNavyPanel: THREE.MeshPhysicalMaterial;
  scifiCharcoal: THREE.MeshStandardMaterial;
  killaRedEmissive: THREE.MeshStandardMaterial;
  neonCyan: THREE.MeshStandardMaterial;
  neonMagenta: THREE.MeshStandardMaterial;
  neonViolet: THREE.MeshStandardMaterial;
  neonBlue: THREE.MeshStandardMaterial;
  neonLime: THREE.MeshStandardMaterial;
  neonOrange: THREE.MeshStandardMaterial;
  // Stage 3: Window-grid shader, animated holo-billboards, props & Lowell graffiti
  windowGridMat: THREE.MeshStandardMaterial;
  holoBillboardMat: THREE.MeshStandardMaterial;
  digitalWayfinderMat: THREE.MeshStandardMaterial;
  vendingFrontMat: THREE.MeshStandardMaterial;
  lowellGraffitiMat: THREE.MeshStandardMaterial;
  farSilhouetteMat: THREE.MeshStandardMaterial;
  createHoloSignMaterial: (tex: THREE.Texture, keySuffix: string) => THREE.MeshStandardMaterial;
  registerStreetLampMaterial: (mat: THREE.MeshStandardMaterial) => void;
  syncTimeOfDay: (
    nightGlow: number,
    groundDarken: number,
    rainWetness?: number,
    districtNeonHex?: number,
    skyHorizonHex?: number,
    elapsedTime?: number,
    blackoutFactor?: number,
  ) => void;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: TextureBundle,
): MaterialLibrary {
  const materials: THREE.Material[] = [];

  const track = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  // Shared uniforms updated once per frame (0 extra draw calls, 0 allocations)
  const sharedUniforms = {
    uTime: { value: 0 },
    uNightGlow: { value: 0 },
    uRainWetness: { value: 0 },
    uBlackoutFactor: { value: 0 },
    uDistrictNeon: { value: new THREE.Color(MERIDIAN_DISTRICT_THEME.central.primaryNeonHex) },
    uSkyHorizon: { value: new THREE.Color(MERIDIAN_TIME_PRESETS.day.skyHorizonHex) },
  };
  const _targetNeonCol = new THREE.Color();
  const _targetHorizonCol = new THREE.Color();

  const applyWorldAsphaltVariation = (
    mat: THREE.MeshStandardMaterial,
    keySuffix: string,
  ): void => {
    mat.customProgramCacheKey = () => `phonix-meridian-asphalt-${keySuffix}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.uniforms.uNightGlow = sharedUniforms.uNightGlow;
      shader.uniforms.uRainWetness = sharedUniforms.uRainWetness;
      shader.uniforms.uDistrictNeon = sharedUniforms.uDistrictNeon;
      shader.uniforms.uSkyHorizon = sharedUniforms.uSkyHorizon;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vAsphaltWPos;',
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 aWPos = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            aWPos = instanceMatrix * aWPos;
          #endif
          aWPos = modelMatrix * aWPos;
          vAsphaltWPos = aWPos.xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vAsphaltWPos;
          uniform float uTime;
          uniform float uNightGlow;
          uniform float uRainWetness;
          uniform vec3 uDistrictNeon;
          uniform vec3 uSkyHorizon;
          float phonixAsphaltHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          float phonixAsphaltNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            float a = phonixAsphaltHash(i);
            float b = phonixAsphaltHash(i + vec2(1.0, 0.0));
            float c = phonixAsphaltHash(i + vec2(0.0, 1.0));
            float d = phonixAsphaltHash(i + vec2(1.0, 1.0));
            return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
          }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float aMacro = phonixAsphaltNoise(vAsphaltWPos.xz * 0.032);
          float aMed = phonixAsphaltNoise(vAsphaltWPos.xz * 0.14 + vec2(17.3, 9.1));
          float aFine = phonixAsphaltNoise(vAsphaltWPos.xz * 0.58 + vec2(4.7, 29.4));
          float aPatch = (aMacro * 0.55 + aMed * 0.30 + aFine * 0.15) - 0.5;
          float aTone = clamp(1.0 + aPatch * 0.22, 0.84, 1.14);
          vec3 aTint = mix(vec3(0.95, 0.98, 1.05), vec3(1.02, 1.02, 1.04), aMed);
          float aPuddleShape = smoothstep(0.42, 0.72, aMacro * 0.72 + aMed * 0.28);
          float aWetFactor = clamp(uRainWetness * (0.28 + 0.72 * aPuddleShape), 0.0, 1.0);
          diffuseColor.rgb *= aTone * aTint * mix(1.0, 0.54, aWetFactor);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float aRoughMacro = phonixAsphaltNoise(vAsphaltWPos.xz * 0.045 + vec2(51.2, 13.7)) - 0.5;
          float aBaseRough = clamp(roughnessFactor + aRoughMacro * 0.15, 0.45, 0.96);
          float aWetSmooth = clamp(uRainWetness * (0.24 + 0.76 * smoothstep(0.42, 0.72, aMacro * 0.72 + aMed * 0.28)), 0.0, 1.0);
          roughnessFactor = mix(aBaseRough, 0.08, aWetSmooth);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float wetReflectDrive = max(uRainWetness, uNightGlow * 0.15);
          if (wetReflectDrive > 0.02) {
            vec3 toCam = normalize(cameraPosition - vAsphaltWPos);
            vec2 viewXZ = normalize(vec2(toCam.x, toCam.z) + vec2(0.0001));
            vec2 perpXZ = vec2(-viewXZ.y, viewXZ.x);
            float acrossCoord = dot(vAsphaltWPos.xz, perpXZ);
            float alongCoord = dot(vAsphaltWPos.xz, viewXZ);
            float puddleMask = mix(0.24, 1.0, smoothstep(0.40, 0.70, aMacro * 0.72 + aMed * 0.28));
            float ripple = sin(alongCoord * 1.9 + uTime * 3.8 + aFine * 6.0) * 0.5 + 0.5;
            float streakBandA = pow(max(0.0, sin(acrossCoord * 0.52 + aMed * 2.4)), 6.0);
            float streakBandB = pow(max(0.0, cos(acrossCoord * 0.37 - aMacro * 3.1)), 8.0);
            float alongMod = 0.45 + 0.55 * phonixAsphaltNoise(vec2(acrossCoord * 0.25, alongCoord * 0.045));
            float grazing = pow(1.0 - clamp(abs(toCam.y), 0.0, 1.0), 1.45);
            vec3 altNeon = mix(vec3(0.0, 0.94, 1.0), vec3(1.0, 0.18, 0.77), clamp(sin(acrossCoord * 0.19) * 0.5 + 0.5, 0.0, 1.0));
            vec3 neonCol = mix(uDistrictNeon, altNeon, 0.42);
            float nightBias = 0.22 + 0.78 * uNightGlow;
            float streakLum = (streakBandA * 0.72 + streakBandB * 0.62) * alongMod * (0.68 + 0.32 * ripple);
            vec3 skyWetSheen = uSkyHorizon * (0.14 * puddleMask * uRainWetness * grazing);
            totalEmissiveRadiance += neonCol * (streakLum * puddleMask * wetReflectDrive * grazing * nightBias * 0.85) + skyWetSheen;
          }`,
        );
    };
  };

  const applySciFiFresnelRim = (
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
    keySuffix: string,
    rimStrength: number,
  ): void => {
    mat.customProgramCacheKey = () => `phonix-meridian-fresnel-${keySuffix}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNightGlow = sharedUniforms.uNightGlow;
      shader.uniforms.uBlackoutFactor = sharedUniforms.uBlackoutFactor;
      shader.uniforms.uDistrictNeon = sharedUniforms.uDistrictNeon;
      shader.uniforms.uSkyHorizon = sharedUniforms.uSkyHorizon;

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uNightGlow;
          uniform float uBlackoutFactor;
          uniform vec3 uDistrictNeon;
          uniform vec3 uSkyHorizon;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 fViewDir = normalize(vViewPosition);
          float fFresnel = pow(1.0 - clamp(abs(dot(normalize(normal), fViewDir)), 0.0, 1.0), 3.1);
          vec3 fDayRim = uSkyHorizon * 0.82 + vec3(0.12, 0.28, 0.42);
          vec3 fNightRim = mix(uDistrictNeon, vec3(0.0, 0.94, 1.0), 0.35);
          vec3 fRimTint = mix(fDayRim, fNightRim, uNightGlow * 0.85);
          float fBlackoutAtten = 1.0 - clamp(uBlackoutFactor * 0.92, 0.0, 0.92);
          totalEmissiveRadiance += fRimTint * (fFresnel * ${rimStrength.toFixed(3)} * fBlackoutAtten);`,
        );
    };
  };

  const asphalt = track(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.86,
      metalness: 0.08,
    }),
  );
  applyWorldAsphaltVariation(asphalt, 'main');

  const asphaltShoulder = track(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: textures.asphaltRoughness,
      color: 0xbac4d4,
      roughness: 0.94,
      metalness: 0.05,
    }),
  );
  applyWorldAsphaltVariation(asphaltShoulder, 'shoulder');

  const roadMarkingWhite = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f6fc,
      roughness: 0.52,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const roadMarkingAmber = track(
    new THREE.MeshStandardMaterial({
      color: 0x00d9f5,
      emissive: 0x0088aa,
      emissiveIntensity: 0.14,
      roughness: 0.48,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const tactileYellow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.66,
      metalness: 0.08,
    }),
  );

  const sidewalk = track(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      normalMap: textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.78,
      metalness: 0.08,
    }),
  );

  const curb = track(
    new THREE.MeshStandardMaterial({
      color: 0x8d9cb0,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.66,
      metalness: 0.14,
    }),
  );

  const plazaTile = track(
    new THREE.MeshStandardMaterial({
      map: textures.plazaTile,
      normalMap: textures.plazaNormal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 0.54,
      metalness: 0.14,
    }),
  );

  const grass = track(
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const soil = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2d24,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  const bark = track(
    new THREE.MeshStandardMaterial({
      map: textures.bark,
      normalMap: textures.barkNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const foliageLight = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b8a4b,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const foliageMid = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b713f,
      roughness: 0.87,
      metalness: 0.0,
    }),
  );

  const foliageDeep = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a5732,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const concreteLight = track(
    new THREE.MeshStandardMaterial({
      map: textures.concretePanel,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      color: MERIDIAN_PALETTE.whiteGloss,
      roughness: 0.48,
      metalness: 0.14,
    }),
  );

  const concreteMid = track(
    new THREE.MeshStandardMaterial({
      map: textures.concretePanel,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      color: MERIDIAN_PALETTE.silverBrushed,
      roughness: 0.58,
      metalness: 0.2,
    }),
  );

  const concreteDark = track(
    new THREE.MeshStandardMaterial({
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      color: MERIDIAN_PALETTE.charcoalMid,
      roughness: 0.52,
      metalness: 0.34,
    }),
  );

  const roofMembrane = track(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      color: 0x455061,
      roughness: 0.84,
      metalness: 0.14,
    }),
  );

  const brickFacade = track(
    new THREE.MeshStandardMaterial({
      map: textures.brickFacade,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.82,
      metalness: 0.06,
    }),
  );

  const glassCurtain = track(
    new THREE.MeshPhysicalMaterial({
      map: textures.glassCurtain,
      roughnessMap: textures.glassRoughness,
      metalnessMap: textures.glassMetalness,
      color: 0x9ce2fc,
      emissive: 0x0ea5e9,
      emissiveMap: textures.glassCurtain,
      emissiveIntensity: 0.08,
      roughness: 1.0,
      metalness: 1.0,
      clearcoat: 0.96,
      clearcoatRoughness: 0.06,
      reflectivity: 0.92,
      envMapIntensity: 1.5,
    }),
  );
  applySciFiFresnelRim(glassCurtain, 'glassCurtain', 0.24);

  const glassStorefront = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9de6ff,
      emissive: 0x1a759f,
      emissiveIntensity: 0.18,
      roughness: 0.07,
      metalness: 0.22,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    }),
  );
  applySciFiFresnelRim(glassStorefront, 'glassStorefront', 0.22);

  const windowGlassDark = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x18314b,
      roughness: 0.07,
      metalness: 0.28,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    }),
  );
  applySciFiFresnelRim(windowGlassDark, 'windowGlassDark', 0.2);

  const vehicleCabinGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b6e8c,
      map: getSharedVehicleGlassGradientTex(),
      roughness: 0.06,
      metalness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.55,
    }),
  );

  const interiorWarmGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6fbff,
      emissive: 0x7ce8ff,
      emissiveIntensity: 0.12,
      roughness: 0.35,
      metalness: 0.08,
    }),
  );

  const darkSteel = track(
    new THREE.MeshStandardMaterial({
      color: MERIDIAN_PALETTE.navyDeep,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.25,
    }),
  );
  applySciFiFresnelRim(darkSteel, 'darkSteel', 0.14);

  const brushedAluminum = track(
    new THREE.MeshStandardMaterial({
      color: MERIDIAN_PALETTE.silverBright,
      roughness: 0.22,
      metalness: 0.9,
      envMapIntensity: 1.35,
    }),
  );
  applySciFiFresnelRim(brushedAluminum, 'brushedAluminum', 0.16);

  const warmEmissiveLamp = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8fbff,
      emissive: 0x8ef3ff,
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.1,
    }),
  );

  const beaconAmber = track(
    new THREE.MeshStandardMaterial({
      color: MERIDIAN_PALETTE.killaRed,
      emissive: MERIDIAN_PALETTE.killaRedNeon,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.36,
    }),
  );

  const woodBench = track(
    new THREE.MeshStandardMaterial({
      color: 0x7d5841,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );

  const hydrantRed = track(
    new THREE.MeshStandardMaterial({
      color: MERIDIAN_PALETTE.killaRed,
      roughness: 0.28,
      metalness: 0.5,
    }),
  );

  const horizonTerrain = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4e4c,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const vertexTerrain = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const stopSignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.stopSign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const speedSignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.speedSign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const speed55SignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.speed55Sign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const speed80SignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.speed80Sign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const speed100SignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.speed100Sign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const oneWaySignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.oneWaySign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const deadEndSignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.deadEndSign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const pedSignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.pedSign,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const streetSignMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.streetSign,
      roughness: 0.32,
      metalness: 0.18,
    }),
  );

  const busMapMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.busMapBoard,
      emissive: 0x0ea5e9,
      emissiveMap: textures.busMapBoard,
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.12,
    }),
  );

  const manholeMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.manholeCover,
      roughness: 0.42,
      metalness: 0.76,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const drainGrateMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.drainGrate,
      roughness: 0.48,
      metalness: 0.66,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  // Meridian City 2030 Shared Palette Materials
  const scifiWhitePanel = track(
    new THREE.MeshPhysicalMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.scifiWhitePanel,
    }),
  );
  applySciFiFresnelRim(scifiWhitePanel, 'scifiWhitePanel', 0.12);

  const scifiNavyPanel = track(
    new THREE.MeshPhysicalMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.scifiNavyPanel,
    }),
  );
  applySciFiFresnelRim(scifiNavyPanel, 'scifiNavyPanel', 0.18);

  const scifiCharcoal = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.scifiCharcoal,
    }),
  );
  applySciFiFresnelRim(scifiCharcoal, 'scifiCharcoal', 0.12);

  const killaRedEmissive = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.killaRedEmissive,
    }),
  );
  const neonCyan = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.neonCyan,
    }),
  );
  const neonMagenta = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.neonMagenta,
    }),
  );
  const neonViolet = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.neonViolet,
    }),
  );
  const neonBlue = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.neonBlue,
    }),
  );
  const neonLime = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.neonLime,
    }),
  );
  const neonOrange = track(
    new THREE.MeshStandardMaterial({
      ...MERIDIAN_MATERIAL_PRESETS.neonOrange,
    }),
  );

  // Stage 3A: Shared Window-Grid Emissive Material with Per-Instance Flicker & Off Flags
  const windowGridMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.windowGrid,
      emissive: 0xffffff,
      emissiveMap: textures.windowGrid,
      emissiveIntensity: 1.0,
      roughness: 0.12,
      metalness: 0.65,
      color: 0xffffff,
    }),
  );
  windowGridMat.customProgramCacheKey = () => 'phonix-meridian-window-grid-v1';
  windowGridMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uNightGlow = sharedUniforms.uNightGlow;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vWgUv;
        varying float vWgInstSeed;
        varying vec3 vWgWPos;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vWgUv = uv;
        vec4 wgOrigin = vec4(0.0, 0.0, 0.0, 1.0);
        vec4 wgWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wgOrigin = instanceMatrix * wgOrigin;
          wgWorld = instanceMatrix * wgWorld;
        #endif
        wgOrigin = modelMatrix * wgOrigin;
        wgWorld = modelMatrix * wgWorld;
        vWgWPos = wgWorld.xyz;
        vWgInstSeed = fract(sin(dot(wgOrigin.xz + vec2(wgOrigin.y * 0.37, 1.13), vec2(12.9898, 78.233))) * 43758.5453);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uNightGlow;
        varying vec2 vWgUv;
        varying float vWgInstSeed;
        varying vec3 vWgWPos;
        float phonixWgHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 wgCell = floor(vWgUv * vec2(8.0, 12.0));
        float wgBayHash = phonixWgHash(wgCell + vec2(vWgInstSeed * 23.0, floor(vWgWPos.y * 0.25)));
        float wgOccupancy = mix(0.28, 0.68, vWgInstSeed);
        float wgOnFlag = step(wgOccupancy, wgBayHash);
        // Subtle per-instance cyber flicker on ~15% of active bays
        float wgFlickerMask = step(0.85, fract(wgBayHash * 7.31 + vWgInstSeed));
        float wgPulse = sin(uTime * (4.5 + wgBayHash * 9.0) + vWgInstSeed * 40.0);
        float wgFlicker = mix(1.0, step(-0.55, wgPulse) * 0.85 + 0.15, wgFlickerMask);
        float wgDayDim = mix(0.06, 1.85, uNightGlow);
        totalEmissiveRadiance *= wgOnFlag * wgFlicker * wgDayDim;`,
      );
  };

  // Stage 3B: Animated Holographic Billboard Shader (scanlines, moving light sweep, subtle glitch pulse)
  const applyHoloBillboardShader = (
    mat: THREE.MeshStandardMaterial,
    keySuffix: string,
  ): THREE.MeshStandardMaterial => {
    mat.customProgramCacheKey = () => `phonix-meridian-holo-${keySuffix}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.uniforms.uNightGlow = sharedUniforms.uNightGlow;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vHoloUv;
          varying float vHoloSeed;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vHoloUv = uv;
          vec4 hOrg = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            hOrg = instanceMatrix * hOrg;
          #endif
          hOrg = modelMatrix * hOrg;
          vHoloSeed = fract(sin(dot(hOrg.xz, vec2(17.13, 91.7))) * 43758.5453);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uNightGlow;
          varying vec2 vHoloUv;
          varying float vHoloSeed;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float scan = 0.86 + 0.14 * sin(vHoloUv.y * 190.0 + uTime * 9.0);
          float sweepPos = fract(uTime * 0.28 + vHoloSeed);
          float sweep = exp(-pow((vHoloUv.y - sweepPos) * 8.5, 2.0)) * 0.45;
          float tickerWave = step(0.84, fract(vHoloUv.y * 2.0)) * (0.82 + 0.18 * sin(vHoloUv.x * 24.0 - uTime * 4.5));
          float shimmer = 0.92 + 0.08 * sin(uTime * 3.1 + vHoloSeed * 12.0);
          float holoBoost = mix(0.62, 1.65, uNightGlow);
          totalEmissiveRadiance = totalEmissiveRadiance * scan * shimmer * holoBoost
            + vec3(0.12, 0.55, 0.72) * sweep * holoBoost
            + totalEmissiveRadiance * tickerWave * 0.22;`,
        );
    };
    return mat;
  };

  const createHoloSignMaterial = (
    tex: THREE.Texture,
    keySuffix: string,
  ): THREE.MeshStandardMaterial => {
    const m = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.14,
        side: THREE.DoubleSide,
      }),
    );
    return applyHoloBillboardShader(m, keySuffix);
  };

  const holoBillboardMat = createHoloSignMaterial(
    textures.holoBillboardAtlas,
    'atlas',
  );

  const digitalWayfinderMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.digitalWayfinder,
      emissive: 0xffffff,
      emissiveMap: textures.digitalWayfinder,
      emissiveIntensity: 0.85,
      roughness: 0.24,
      metalness: 0.16,
    }),
  );

  const vendingFrontMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.vendingFront,
      emissive: 0xffffff,
      emissiveMap: textures.vendingFront,
      emissiveIntensity: 0.78,
      roughness: 0.22,
      metalness: 0.18,
    }),
  );

  const lowellGraffitiMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.lowellGraffiti,
      emissive: 0xffffff,
      emissiveMap: textures.lowellGraffiti,
      emissiveIntensity: 0.16,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.85,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    }),
  );

  const farSilhouetteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.2,
    }),
  );

  const streetLampMats: THREE.MeshStandardMaterial[] = [];

  // Base day colors for time-of-day darkening (zero allocation in syncTimeOfDay)
  const baseGrass = grass.color.clone();
  const baseSoil = soil.color.clone();
  const baseFoliageLight = foliageLight.color.clone();
  const baseFoliageMid = foliageMid.color.clone();
  const baseFoliageDeep = foliageDeep.color.clone();
  const baseHorizonTerrain = horizonTerrain.color.clone();
  const baseVertexTerrain = vertexTerrain.color.clone();
  const baseAsphalt = asphalt.color.clone();
  const baseAsphaltShoulder = asphaltShoulder.color.clone();
  const baseSidewalk = sidewalk.color.clone();
  const baseCurb = curb.color.clone();
  const basePlazaTile = plazaTile.color.clone();
  const baseConcreteLight = concreteLight.color.clone();
  const baseConcreteMid = concreteMid.color.clone();
  const baseConcreteDark = concreteDark.color.clone();
  const baseRoofMembrane = roofMembrane.color.clone();
  const baseBrickFacade = brickFacade.color.clone();
  const baseWoodBench = woodBench.color.clone();
  const baseScifiWhite = scifiWhitePanel.color.clone();
  const baseScifiNavy = scifiNavyPanel.color.clone();
  const baseScifiCharcoal = scifiCharcoal.color.clone();

  const registerStreetLampMaterial = (mat: THREE.MeshStandardMaterial) => {
    streetLampMats.push(mat);
  };

  const syncTimeOfDay = (
    nightGlow: number,
    groundDarken: number,
    rainWetness = 0,
    districtNeonHex = MERIDIAN_DISTRICT_THEME.central.primaryNeonHex,
    skyHorizonHex = MERIDIAN_TIME_PRESETS.day.skyHorizonHex,
    elapsedTime = 0,
    blackoutFactor = 0,
  ) => {
    sharedUniforms.uTime.value = elapsedTime;
    sharedUniforms.uNightGlow.value = nightGlow;
    sharedUniforms.uRainWetness.value = rainWetness;
    sharedUniforms.uBlackoutFactor.value = blackoutFactor;
    _targetNeonCol.setHex(districtNeonHex);
    sharedUniforms.uDistrictNeon.value.copy(_targetNeonCol);
    _targetHorizonCol.setHex(skyHorizonHex);
    sharedUniforms.uSkyHorizon.value.copy(_targetHorizonCol);

    // 1. Darken grass, foliage, pavement & unlit architecture smoothly at night / blackout
    const normGR = THREE.MathUtils.lerp(1.0, 0.3, groundDarken);
    const normGG = THREE.MathUtils.lerp(1.0, 0.31, groundDarken);
    const normGB = THREE.MathUtils.lerp(1.0, 0.44, groundDarken);
    const gR = THREE.MathUtils.lerp(normGR, 0.055, blackoutFactor);
    const gG = THREE.MathUtils.lerp(normGG, 0.06, blackoutFactor);
    const gB = THREE.MathUtils.lerp(normGB, 0.08, blackoutFactor);

    grass.color.setRGB(baseGrass.r * gR, baseGrass.g * gG, baseGrass.b * gB);
    vertexTerrain.color.setRGB(
      baseVertexTerrain.r * gR,
      baseVertexTerrain.g * gG,
      baseVertexTerrain.b * gB,
    );
    foliageLight.color.setRGB(
      baseFoliageLight.r * gR,
      baseFoliageLight.g * gG,
      baseFoliageLight.b * gB,
    );
    foliageMid.color.setRGB(
      baseFoliageMid.r * gR,
      baseFoliageMid.g * gG,
      baseFoliageMid.b * gB,
    );
    foliageDeep.color.setRGB(
      baseFoliageDeep.r * gR,
      baseFoliageDeep.g * gG,
      baseFoliageDeep.b * gB,
    );
    horizonTerrain.color.setRGB(
      baseHorizonTerrain.r * gR,
      baseHorizonTerrain.g * gG,
      baseHorizonTerrain.b * gB,
    );

    const soilScale = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(1.0, 0.44, groundDarken),
      0.06,
      blackoutFactor,
    );
    soil.color.setRGB(
      baseSoil.r * soilScale,
      baseSoil.g * soilScale,
      baseSoil.b * (soilScale + 0.06 * groundDarken * (1 - blackoutFactor)),
    );

    const normPaveR = THREE.MathUtils.lerp(1.0, 0.58, groundDarken);
    const normPaveB = THREE.MathUtils.lerp(1.0, 0.72, groundDarken);
    const paveR = THREE.MathUtils.lerp(normPaveR, 0.14, blackoutFactor);
    const paveB = THREE.MathUtils.lerp(normPaveB, 0.17, blackoutFactor);
    asphalt.color.setRGB(
      baseAsphalt.r * paveR,
      baseAsphalt.g * paveR,
      baseAsphalt.b * paveB,
    );
    asphaltShoulder.color.setRGB(
      baseAsphaltShoulder.r * paveR,
      baseAsphaltShoulder.g * paveR,
      baseAsphaltShoulder.b * paveB,
    );
    sidewalk.color.setRGB(
      baseSidewalk.r * paveR,
      baseSidewalk.g * paveR,
      baseSidewalk.b * paveB,
    );
    curb.color.setRGB(
      baseCurb.r * paveR,
      baseCurb.g * paveR,
      baseCurb.b * paveB,
    );
    plazaTile.color.setRGB(
      basePlazaTile.r * paveR,
      basePlazaTile.g * paveR,
      basePlazaTile.b * paveB,
    );

    const bldgScale = THREE.MathUtils.lerp(1.0, 0.16, blackoutFactor);
    const bldgBlue = THREE.MathUtils.lerp(1.0, 0.2, blackoutFactor);
    concreteLight.color.setRGB(
      baseConcreteLight.r * bldgScale,
      baseConcreteLight.g * bldgScale,
      baseConcreteLight.b * bldgBlue,
    );
    concreteMid.color.setRGB(
      baseConcreteMid.r * bldgScale,
      baseConcreteMid.g * bldgScale,
      baseConcreteMid.b * bldgBlue,
    );
    concreteDark.color.setRGB(
      baseConcreteDark.r * bldgScale,
      baseConcreteDark.g * bldgScale,
      baseConcreteDark.b * bldgBlue,
    );
    roofMembrane.color.setRGB(
      baseRoofMembrane.r * bldgScale,
      baseRoofMembrane.g * bldgScale,
      baseRoofMembrane.b * bldgBlue,
    );
    brickFacade.color.setRGB(
      baseBrickFacade.r * bldgScale,
      baseBrickFacade.g * bldgScale,
      baseBrickFacade.b * bldgBlue,
    );
    woodBench.color.setRGB(
      baseWoodBench.r * bldgScale,
      baseWoodBench.g * bldgScale,
      baseWoodBench.b * bldgBlue,
    );
    scifiWhitePanel.color.setRGB(
      baseScifiWhite.r * bldgScale,
      baseScifiWhite.g * bldgScale,
      baseScifiWhite.b * bldgBlue,
    );
    scifiNavyPanel.color.setRGB(
      baseScifiNavy.r * bldgScale,
      baseScifiNavy.g * bldgScale,
      baseScifiNavy.b * bldgBlue,
    );
    scifiCharcoal.color.setRGB(
      baseScifiCharcoal.r * bldgScale,
      baseScifiCharcoal.g * bldgScale,
      baseScifiCharcoal.b * bldgBlue,
    );

    // Subtle glossy wet stone response during rain showers & hurricanes
    plazaTile.roughness = THREE.MathUtils.lerp(0.54, 0.16, rainWetness);
    sidewalk.roughness = THREE.MathUtils.lerp(0.78, 0.28, rainWetness);
    roadMarkingAmber.emissiveIntensity = THREE.MathUtils.lerp(0.14, 0.55, nightGlow);

    // 2. Turn on streetlights, building windows, neon accents & signs smoothly at Dusk/Night/Blackout
    const lampIntensity = THREE.MathUtils.lerp(0.1, 2.65 + blackoutFactor * 0.75, nightGlow);
    warmEmissiveLamp.emissiveIntensity = lampIntensity;
    for (let i = 0; i < streetLampMats.length; i++) {
      const m = streetLampMats[i];
      if (!m.userData.brokenByDamage && !m.userData.overloaded) {
        m.emissiveIntensity = lampIntensity;
      }
    }

    const envBlackoutScale = 1 - blackoutFactor * 0.9;
    interiorWarmGlow.emissiveIntensity = THREE.MathUtils.lerp(
      0.1,
      2.3 + blackoutFactor * 0.65,
      nightGlow,
    );
    glassStorefront.emissiveIntensity = THREE.MathUtils.lerp(
      0.12,
      0.78 + blackoutFactor * 0.35,
      nightGlow,
    );
    glassStorefront.envMapIntensity =
      THREE.MathUtils.lerp(1.45, 0.52, nightGlow) * envBlackoutScale;
    glassCurtain.emissiveIntensity = THREE.MathUtils.lerp(
      0.08,
      0.55 + blackoutFactor * 0.25,
      nightGlow,
    );
    glassCurtain.envMapIntensity =
      THREE.MathUtils.lerp(1.5, 0.48, nightGlow) * envBlackoutScale;
    windowGlassDark.envMapIntensity =
      THREE.MathUtils.lerp(1.5, 0.4, nightGlow) * envBlackoutScale;
    vehicleCabinGlass.envMapIntensity =
      THREE.MathUtils.lerp(1.45, 0.42, nightGlow) * envBlackoutScale;
    beaconAmber.emissiveIntensity = THREE.MathUtils.lerp(0.4, 1.85, nightGlow);
    busMapMat.emissiveIntensity = THREE.MathUtils.lerp(0.22, 1.15, nightGlow);

    const neonBoost = THREE.MathUtils.lerp(0.65, 2.15 + blackoutFactor * 0.4, nightGlow);
    killaRedEmissive.emissiveIntensity = neonBoost * 0.95;
    neonCyan.emissiveIntensity = neonBoost;
    neonMagenta.emissiveIntensity = neonBoost * 0.96;
    neonViolet.emissiveIntensity = neonBoost * 0.92;
    neonBlue.emissiveIntensity = neonBoost * 0.94;
    neonLime.emissiveIntensity = neonBoost * 0.9;
    neonOrange.emissiveIntensity = neonBoost * 0.94;

    digitalWayfinderMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 1.45, nightGlow);
    vendingFrontMat.emissiveIntensity = THREE.MathUtils.lerp(0.32, 1.35, nightGlow);
    lowellGraffitiMat.emissiveIntensity = THREE.MathUtils.lerp(0.04, 0.32, nightGlow);
    const farShade = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.88, 0.22, groundDarken),
      0.03,
      blackoutFactor,
    );
    farSilhouetteMat.color.setRGB(farShade * 0.85, farShade * 0.9, farShade * 1.08);
  };

  return {
    asphalt,
    asphaltShoulder,
    roadMarkingWhite,
    roadMarkingAmber,
    tactileYellow,
    sidewalk,
    curb,
    drainGrateMat,
    plazaTile,
    grass,
    soil,
    bark,
    foliageLight,
    foliageMid,
    foliageDeep,
    concreteLight,
    concreteMid,
    concreteDark,
    roofMembrane,
    brickFacade,
    glassCurtain,
    glassStorefront,
    windowGlassDark,
    vehicleCabinGlass,
    interiorWarmGlow,
    darkSteel,
    brushedAluminum,
    warmEmissiveLamp,
    beaconAmber,
    woodBench,
    hydrantRed,
    horizonTerrain,
    vertexTerrain,
    stopSignMat,
    speedSignMat,
    speed55SignMat,
    speed80SignMat,
    speed100SignMat,
    oneWaySignMat,
    deadEndSignMat,
    pedSignMat,
    streetSignMat,
    busMapMat,
    manholeMat,
    contactShadowMat,
    scifiWhitePanel,
    scifiNavyPanel,
    scifiCharcoal,
    killaRedEmissive,
    neonCyan,
    neonMagenta,
    neonViolet,
    neonBlue,
    neonLime,
    neonOrange,
    windowGridMat,
    holoBillboardMat,
    digitalWayfinderMat,
    vendingFrontMat,
    lowellGraffitiMat,
    farSilhouetteMat,
    createHoloSignMaterial,
    registerStreetLampMaterial,
    syncTimeOfDay,
    dispose: () => {
      streetLampMats.length = 0;
      materials.forEach((m) => m.dispose());
    },
  };
}
