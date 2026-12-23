import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { mergeStaticGroupMeshes } from './GeometryBatcher';
import {
  ExtendedVehicleClassId,
  pickVehicleVariety,
  VEHICLE_BALANCE,
  VEHICLE_BRANDS,
  VEHICLE_CLASS_BRAND,
  VEHICLE_LOD_BUDGETS,
  VEHICLE_PAINTS,
  VEHICLE_VARIANTS_BY_CLASS,
  VehicleBrandId,
  VehicleVariantSpec,
} from './VehicleDesignConfig';
import {
  countObjectTriangles,
  createLightBarGeo,
  createLoftedHullGeo,
  createRoundedBarGeo,
  createSideProfileExtrude,
  getSharedRainBeadTex,
  getSharedVehicleAoBlobTex,
  getSharedVehiclePaintGradientTex,
  normalizeForMerge,
} from './VehicleGeometryHelpers';
import { VEHICLE_DIMENSIONS } from './WorldScale';

export type VehicleModelKind = ExtendedVehicleClassId;

export interface VehicleTriCounts {
  lod0: number;
  lod1: number;
  lod2: number;
}

export interface VehicleScaleAuditResult {
  kind: VehicleModelKind;
  passed: boolean;
  measuredWidth: number;
  measuredHeight: number;
  measuredLength: number;
  targetWidth: number;
  targetHeight: number;
  targetLength: number;
  minY: number;
  notes: string[];
}

export interface BuiltVehicleModel {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  beaconRed?: THREE.Mesh;
  beaconBlue?: THREE.Mesh;
  waterTurret?: THREE.Group;
  towBoom?: THREE.Group;
  // 2030 redesign animated detail hooks (all optional for full backward compatibility)
  paintMat?: THREE.MeshPhysicalMaterial;
  accentStripMat?: THREE.MeshStandardMaterial;
  chargePortMat?: THREE.MeshStandardMaterial;
  wheelRimGlowMat?: THREE.MeshStandardMaterial;
  indicatorLeftMat?: THREE.MeshStandardMaterial;
  indicatorRightMat?: THREE.MeshStandardMaterial;
  underglowMat?: THREE.MeshBasicMaterial;
  rainOverlayMat?: THREE.MeshStandardMaterial;
  leftDoorPivot?: THREE.Group;
  rightDoorPivot?: THREE.Group;
  canopyPivot?: THREE.Group;
  rotors?: THREE.Object3D[];
  lod0Group?: THREE.Group;
  lod1Group?: THREE.Group;
  lod2Group?: THREE.Group;
  triCounts?: VehicleTriCounts;
  brandId?: VehicleBrandId;
  variantIndex?: number;
  paintIndex?: number;
  variantName?: string;
  paintName?: string;
  doorOpenProgress?: number;
  width: number;
  height: number;
  length: number;
  wheelRadius: number;
  colorHex: number;
  label: string;
}

export interface VehicleBuildOptions {
  kind: VehicleModelKind;
  colorHex: number;
  materials: MaterialLibrary;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  variantIndex?: number;
  paintIndex?: number;
  brandId?: VehicleBrandId;
  /** When true, keep lod0/lod1/lod2 children separate for interactive LOD switching & showroom inspection */
  includeLodLevels?: boolean;
  /** Optional rain wetness level (0..1) applied at build time */
  rainWetness?: number;
}

export interface VehicleInstancePart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  useInstancePaint: boolean;
}

export interface VehicleInstanceTemplate {
  kind: VehicleModelKind;
  parts: VehicleInstancePart[];
  lod1Parts: VehicleInstancePart[];
  lod2Parts: VehicleInstancePart[];
  wheelTireGeo: THREE.BufferGeometry;
  wheelRimGeo: THREE.BufferGeometry;
  wheelPositions: THREE.Vector3[];
  tireMat: THREE.Material;
  rimMat: THREE.Material;
  width: number;
  height: number;
  length: number;
  wheelRadius: number;
  label: string;
  triCounts: VehicleTriCounts;
}

export interface VehicleAnimState {
  elapsedTime: number;
  speedMs: number;
  dayFactor: number;
  isBraking?: boolean;
  isBoosting?: boolean;
  isParked?: boolean;
  turnSignal?: -1 | 0 | 1;
  doorsOpen?: boolean;
  rainWetness?: number;
}

export const ALL_GROUND_VEHICLE_KINDS: readonly VehicleModelKind[] = [
  'compact',
  'sedan',
  'taxi',
  'coupe',
  'suv',
  'pickup',
  'van',
  'truck',
  'bus',
  'motorbike',
  'hover_scooter',
  'police',
  'killa_security',
  'ambulance',
  'firetruck',
  'tow_rescue',
  'delivery_pod',
  'sanitation_truck',
  'street_cleaner',
];

export function getVehicleLabel(kind: VehicleModelKind): string {
  switch (kind) {
    case 'compact':
      return 'Meridian Bubble EV';
    case 'sedan':
      return 'Meridian Aero Fastback';
    case 'taxi':
      return 'Meridian Holo-Taxi';
    case 'coupe':
      return 'Aurora Lightblade Coupe';
    case 'suv':
      return 'Aurora Panorama SUV';
    case 'pickup':
      return 'Forge Crew Aero-Pickup';
    case 'van':
      return 'Pulse Glass Shuttle Van';
    case 'truck':
      return 'Forge Aero Logistics Hauler';
    case 'bus':
      return 'Meridian AeroCoach';
    case 'motorbike':
      return 'Volt Aero-Cycle';
    case 'hover_scooter':
      return 'Glider Hover-Scooter';
    case 'police':
      return 'MCPD Aero Interceptor';
    case 'killa_security':
      return 'KILLA Security Cruiser';
    case 'ambulance':
      return 'Bio-Med Rapid Pod';
    case 'firetruck':
      return 'MCFD Aero Fire Engine';
    case 'tow_rescue':
      return 'MCFD Heavy Rescue & Tow';
    case 'delivery_pod':
      return 'Pulse Autonomous Delivery Pod';
    case 'sanitation_truck':
      return 'CleanCity Aero Compactor';
    case 'street_cleaner':
      return 'Civic Sweep Bot';
    default:
      return 'Meridian Aero Fastback';
  }
}

let _sharedAoMat: THREE.MeshBasicMaterial | null = null;
function getSharedAoMat(): THREE.MeshBasicMaterial {
  if (_sharedAoMat) return _sharedAoMat;
  _sharedAoMat = new THREE.MeshBasicMaterial({
    map: getSharedVehicleAoBlobTex(),
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _sharedAoMat;
}

/**
 * Shared animated detail updater for player cars, showroom models, and parked/emergency rigs.
 */
export function updateVehicleVisualAnimations(
  model: BuiltVehicleModel,
  state: VehicleAnimState,
  dt: number,
): void {
  const cfg = VEHICLE_BALANCE.animation;
  const nightWeight = THREE.MathUtils.clamp(1 - state.dayFactor, 0, 1);
  const absSpeed = Math.abs(state.speedMs);
  const speedRatio = THREE.MathUtils.clamp(absSpeed / cfg.wheelRimMaxSpeedMs, 0, 1);

  // Full-width light bar & side strips follow nightFactor (+ boost pulse)
  const boostPulse = state.isBoosting
    ? 0.55 + 0.45 * Math.sin(state.elapsedTime * 18.0)
    : 0;
  const headEmissive = state.isBoosting
    ? cfg.boostLightBarEmissive + boostPulse * 0.7
    : THREE.MathUtils.lerp(cfg.nightEmissiveDayBase, cfg.nightEmissiveNightMax, nightWeight);
  model.headlightMat.emissiveIntensity = headEmissive;

  // Rear light bar flare on braking / dimming when parked
  const tailTarget = state.isBraking
    ? cfg.brakeFlareEmissive
    : state.isParked
      ? cfg.tailParkedEmissive * (0.6 + 0.7 * nightWeight)
      : THREE.MathUtils.lerp(cfg.tailIdleEmissive, 1.45, nightWeight) +
        (state.isBoosting ? 0.55 : 0);
  model.taillightMat.emissiveIntensity = THREE.MathUtils.damp(
    model.taillightMat.emissiveIntensity,
    tailTarget,
    14,
    Math.max(0.001, dt),
  );

  // Soft pulsing charge port when parked or idle
  if (model.chargePortMat) {
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsedTime * cfg.chargePulseSpeed);
    const activeGlow = state.isParked || absSpeed < 0.8 ? 1.0 : 0.35;
    model.chargePortMat.emissiveIntensity =
      THREE.MathUtils.lerp(cfg.chargePulseMinEmissive, cfg.chargePulseMaxEmissive, pulse) *
      activeGlow;
  }

  // Wheel rims glow brighter with speed and nightFactor
  if (model.wheelRimGlowMat) {
    const baseRim = THREE.MathUtils.lerp(0.18, 0.95, nightWeight);
    model.wheelRimGlowMat.emissiveIntensity =
      baseRim +
      speedRatio * (cfg.wheelRimMaxEmissive - baseRim) +
      (state.isBoosting ? 0.55 : 0);
  }

  // Accent light strip follows nightFactor + boost energy sweep
  if (model.accentStripMat) {
    model.accentStripMat.emissiveIntensity =
      THREE.MathUtils.lerp(0.28, 1.65, nightWeight) + boostPulse * 1.1;
  }

  // Underglow sprite/strip opacity follows nightFactor
  if (model.underglowMat) {
    model.underglowMat.opacity = state.isParked
      ? 0.08 * nightWeight
      : THREE.MathUtils.lerp(0.12, 0.52, nightWeight) + (state.isBoosting ? 0.16 : 0);
  }

  // Indicator sweep
  const blink = Math.sin(state.elapsedTime * Math.PI * 2 * cfg.indicatorBlinkHz) > 0;
  if (model.indicatorLeftMat) {
    model.indicatorLeftMat.emissiveIntensity =
      state.turnSignal === -1 && blink ? 2.4 : 0.05;
  }
  if (model.indicatorRightMat) {
    model.indicatorRightMat.emissiveIntensity =
      state.turnSignal === 1 && blink ? 2.4 : 0.05;
  }

  // Smooth door & canopy opening animation
  const targetOpen = state.doorsOpen ? 1 : 0;
  const currentOpen = model.doorOpenProgress ?? 0;
  const nextOpen = THREE.MathUtils.damp(
    currentOpen,
    targetOpen,
    cfg.doorAnimSpeed,
    Math.max(0.001, dt),
  );
  model.doorOpenProgress = nextOpen;
  if (model.leftDoorPivot) {
    model.leftDoorPivot.rotation.y = nextOpen * cfg.doorOpenAngleRad;
  }
  if (model.rightDoorPivot) {
    model.rightDoorPivot.rotation.y = -nextOpen * cfg.doorOpenAngleRad;
  }
  if (model.canopyPivot) {
    model.canopyPivot.rotation.x = -nextOpen * cfg.canopyOpenAngleRad;
  }

  // Active rotary parts (street cleaner brushes, thruster rings)
  if (model.rotors && model.rotors.length > 0) {
    const spinRate = state.isBoosting
      ? cfg.fanSpinBoostRadPerSec
      : absSpeed > 0.5
        ? cfg.fanSpinCruiseRadPerSec
        : cfg.fanSpinIdleRadPerSec;
    for (let i = 0; i < model.rotors.length; i++) {
      model.rotors[i].rotation.y += spinRate * dt * (i % 2 === 0 ? 1 : -1);
    }
  }

  // Rain / dirt overlay modulation (clean in dry weather, wet/beaded in rain)
  if (state.rainWetness !== undefined) {
    const wet = THREE.MathUtils.clamp(state.rainWetness, 0, 1);
    if (model.rainOverlayMat) {
      model.rainOverlayMat.opacity = wet * 0.42;
    }
    if (model.paintMat) {
      model.paintMat.clearcoat = THREE.MathUtils.clamp(0.88 + wet * 0.12, 0, 1);
      model.paintMat.clearcoatRoughness = THREE.MathUtils.lerp(0.11, 0.03, wet);
    }
  }
}

/**
 * Computes clean wheel geometry with glowing rim ring & aero shroud/spokes per variant.
 */
function buildWheelPartGeos(
  wheelRadius: number,
  tireW: number,
  wheelStyle: VehicleVariantSpec['wheelStyle'],
  segments = 14,
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  glowRingGeo: THREE.BufferGeometry;
} {
  // Smooth rounded-shoulder tire via LatheGeometry
  const rOut = wheelRadius;
  const rIn = wheelRadius * 0.63;
  const hw = tireW * 0.5;
  const lathePts = [
    new THREE.Vector2(rIn, -hw * 0.88),
    new THREE.Vector2(rOut * 0.94, -hw),
    new THREE.Vector2(rOut, -hw * 0.62),
    new THREE.Vector2(rOut, hw * 0.62),
    new THREE.Vector2(rOut * 0.94, hw),
    new THREE.Vector2(rIn, hw * 0.88),
  ];
  const tireGeo = new THREE.LatheGeometry(lathePts, segments);
  tireGeo.computeVertexNormals();

  // Rim hub/face styled per variant
  const rimParts: THREE.BufferGeometry[] = [];
  const hubCyl = new THREE.CylinderGeometry(
    wheelRadius * (wheelStyle === 'aero_shroud' ? 0.66 : 0.24),
    wheelRadius * (wheelStyle === 'aero_shroud' ? 0.66 : 0.24),
    tireW * (wheelStyle === 'aero_shroud' ? 0.94 : 0.98),
    8,
  );
  rimParts.push(normalizeForMerge(hubCyl));
  hubCyl.dispose();

  const spokeCount = wheelStyle === 'turbine' ? 5 : wheelStyle === 'rugged_spoke' ? 4 : 3;
  for (let s = 0; s < spokeCount; s++) {
    const sw = wheelStyle === 'rugged_spoke' ? 0.065 : wheelStyle === 'turbine' ? 0.042 : 0.05;
    const spoke = new THREE.BoxGeometry(wheelRadius * 1.18, tireW * 0.86, sw);
    spoke.rotateY((s * Math.PI) / spokeCount + (wheelStyle === 'turbine' ? 0.25 : 0));
    rimParts.push(normalizeForMerge(spoke));
    spoke.dispose();
  }
  const rimGeo = mergeGeometries(rimParts, false) ?? new THREE.CylinderGeometry(rIn, rIn, tireW, 8);
  for (const p of rimParts) p.dispose();
  rimGeo.computeVertexNormals();

  // Glowing rim ring around both outer & inner faces (sleek low-poly 4x10 torus)
  const ringL = new THREE.TorusGeometry(wheelRadius * 0.61, Math.max(0.016, wheelRadius * 0.05), 4, 10);
  ringL.rotateX(Math.PI / 2);
  ringL.translate(0, hw * 0.84, 0);
  const ringR = ringL.clone();
  ringR.translate(0, -hw * 1.68, 0);
  const glowRingGeo =
    mergeGeometries([normalizeForMerge(ringL), normalizeForMerge(ringR)], false) ?? ringL.clone();
  ringL.dispose();
  ringR.dispose();

  return { tireGeo, rimGeo, glowRingGeo };
}

interface InternalAssembleResult extends BuiltVehicleModel {
  paintMat: THREE.MeshPhysicalMaterial;
  tireMat: THREE.Material;
  wheelTireGeo: THREE.BufferGeometry;
  wheelRimGeo: THREE.BufferGeometry;
  wheelGlowRingGeo: THREE.BufferGeometry;
  wheelPositions: THREE.Vector3[];
}

interface AssembleOptions extends VehicleBuildOptions {
  sharedTireMat?: THREE.Material;
  sharedHeadlightMat?: THREE.MeshStandardMaterial;
  sharedTaillightMat?: THREE.MeshStandardMaterial;
  sharedEmergencyRedMat?: THREE.Material;
  sharedEmergencyBlueMat?: THREE.Material;
  forceWhitePaint?: boolean;
}

function getEffectiveBodyColor(
  kind: VehicleModelKind,
  fallbackHex: number,
  paintHex: number,
  forceWhitePaint?: boolean,
): number {
  if (forceWhitePaint) return 0xffffff;
  switch (kind) {
    case 'police':
      return 0x0b1f44;
    case 'killa_security':
      return 0xf1f5f9;
    case 'ambulance':
      return 0xf4f7fb;
    case 'firetruck':
      return 0xdc2626;
    case 'tow_rescue':
      return 0xe52535;
    case 'taxi':
      return 0xf4a900;
    case 'delivery_pod':
      return 0xf1f5f9;
    case 'sanitation_truck':
      return 0xeef3f7;
    case 'street_cleaner':
      return 0xeef3f7;
    default:
      return fallbackHex !== 0xffffff ? fallbackHex : paintHex;
  }
}

function getAxleZPositions(kind: VehicleModelKind, length: number): number[] {
  if (kind === 'hover_scooter') return [];
  if (kind === 'motorbike') return [-length * 0.34, length * 0.36];
  if (kind === 'bus' || kind === 'firetruck' || kind === 'sanitation_truck') {
    return [-length * 0.34, -length * 0.16, length * 0.32];
  }
  if (kind === 'truck' || kind === 'tow_rescue') {
    return [-length * 0.29, length * 0.32];
  }
  if (kind === 'delivery_pod' || kind === 'street_cleaner') {
    return [-length * 0.31, length * 0.3];
  }
  return [-length * 0.3, length * 0.31];
}

function addInteriorCabin(
  parent: THREE.Group,
  kind: VehicleModelKind,
  width: number,
  beltTop: number,
  cabinH: number,
  dashZ: number,
  seatZ: number,
  autonomousNoYoke: boolean,
  darkMat: THREE.Material,
  seatMat: THREE.Material,
  screenMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): void {
  if (kind === 'motorbike' || kind === 'hover_scooter' || kind === 'delivery_pod' || kind === 'street_cleaner') {
    return;
  }
  const innerW = width * 0.78;
  // Floating curved dashboard wing
  const dashGeo = trackGeo(createRoundedBarGeo(innerW, 0.15, 0.28, 0.05, 1));
  const dash = new THREE.Mesh(dashGeo, darkMat);
  dash.position.set(0, beltTop + 0.06, dashZ);
  parent.add(dash);

  // Panoramic curved floating screen
  const screenGeo = trackGeo(new THREE.BoxGeometry(innerW * 0.68, 0.12, 0.025));
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(0, beltTop + 0.16, dashZ - 0.12);
  screen.rotation.x = -0.22;
  parent.add(screen);

  // Glowing steering yoke (omitted on autonomous pods/pilotless trims)
  if (!autonomousNoYoke) {
    const yoke = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.125, 0.018, 6, 12, Math.PI * 1.35)),
      screenMat,
    );
    yoke.position.set(width * 0.23, beltTop + 0.15, dashZ - 0.2);
    yoke.rotation.set(0.45, 0, Math.PI * 0.82);
    parent.add(yoke);
  }

  // Contoured driver & passenger seats sized to HUMAN_SCALE
  const backH = Math.max(0.32, Math.min(0.48, cabinH * 0.7));
  const seatGeo = trackGeo(createRoundedBarGeo(0.42, backH, 0.12, 0.04, 1));
  const cushionGeo = trackGeo(createRoundedBarGeo(0.42, 0.1, 0.42, 0.04, 1));
  const seatPositions =
    kind === 'bus'
      ? [
          [width * 0.28, seatZ],
          [-width * 0.28, seatZ - 1.6],
          [width * 0.28, seatZ - 1.6],
          [-width * 0.28, seatZ - 3.6],
          [width * 0.28, seatZ - 3.6],
          [-width * 0.28, seatZ - 5.6],
          [width * 0.28, seatZ - 5.6],
        ]
      : [
          [width * 0.23, seatZ],
          [-width * 0.23, seatZ],
        ];
  for (const [sx, sz] of seatPositions) {
    const back = new THREE.Mesh(seatGeo, seatMat);
    back.position.set(sx, beltTop + backH * 0.36, sz - 0.12);
    back.rotation.x = -0.14;
    const cushion = new THREE.Mesh(cushionGeo, seatMat);
    cushion.position.set(sx, beltTop - 0.02, sz + 0.05);
    parent.add(back, cushion);
  }
}

function addVariantAccessories(
  parent: THREE.Group,
  variant: VehicleVariantSpec,
  kind: VehicleModelKind,
  width: number,
  length: number,
  beltY: number,
  roofY: number,
  cabinZ: number,
  cabinL: number,
  paintMat: THREE.Material,
  darkMat: THREE.Material,
  metalMat: THREE.Material,
  accentMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): void {
  const isTwoWheel = kind === 'motorbike' || kind === 'hover_scooter';
  const isHeavy = kind === 'bus' || kind === 'truck' || kind === 'firetruck' || kind === 'sanitation_truck';

  // Trim styles (stripes, decal bands, hood accent, aero blade)
  if (!isTwoWheel) {
    if (variant.trimStyle === 'side_stripe') {
      const stripGeo = trackGeo(createRoundedBarGeo(width + 0.03, 0.045, length * 0.72, 0.015, 1));
      const strip = new THREE.Mesh(stripGeo, accentMat);
      strip.position.set(0, beltY + 0.02, 0);
      parent.add(strip);
    } else if (variant.trimStyle === 'decal_band') {
      const bandGeo = trackGeo(createRoundedBarGeo(width + 0.025, 0.11, length * 0.66, 0.02, 1));
      const band = new THREE.Mesh(bandGeo, metalMat);
      band.position.set(0, beltY - 0.06, -0.05);
      parent.add(band);
    } else if (variant.trimStyle === 'hood_accent' && !isHeavy) {
      const accent = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width * 0.36, 0.035, length * 0.24, 0.012, 1)),
        accentMat,
      );
      accent.position.set(0, beltY + 0.32, length * 0.31);
      accent.rotation.x = 0.12;
      parent.add(accent);
    } else if (variant.trimStyle === 'aero_blade') {
      const bladeGeo = trackGeo(createRoundedBarGeo(0.05, 0.06, length * 0.62, 0.015, 1));
      for (const sx of [-1, 1]) {
        const b = new THREE.Mesh(bladeGeo, accentMat);
        b.position.set(sx * (width * 0.51), beltY - 0.14, 0);
        parent.add(b);
      }
    }
  }

  // Roof accessories (skip on emergency lightbar zones where overlapping)
  const skipRoofPod =
    kind === 'police' ||
    kind === 'killa_security' ||
    kind === 'ambulance' ||
    kind === 'firetruck' ||
    kind === 'tow_rescue' ||
    kind === 'taxi' ||
    isTwoWheel;

  if (!skipRoofPod) {
    if (variant.roofAccessory === 'roof_rack') {
      const railGeo = trackGeo(createRoundedBarGeo(0.06, 0.065, cabinL * 0.72, 0.02, 1));
      for (const sx of [-width * 0.32, width * 0.32]) {
        const rail = new THREE.Mesh(railGeo, metalMat);
        rail.position.set(sx, roofY + 0.045, cabinZ);
        parent.add(rail);
      }
      const crossGeo = trackGeo(createRoundedBarGeo(width * 0.66, 0.04, 0.06, 0.015, 1));
      for (const cz of [-cabinL * 0.24, cabinL * 0.22]) {
        const bar = new THREE.Mesh(crossGeo, metalMat);
        bar.position.set(0, roofY + 0.075, cabinZ + cz);
        parent.add(bar);
      }
    } else if (variant.roofAccessory === 'cargo_pod') {
      const pod = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(Math.min(0.85, width * 0.48), 0.26, Math.min(1.8, cabinL * 0.68), 0.09, 2)),
        paintMat,
      );
      pod.position.set(0, roofY + 0.14, cabinZ);
      pod.castShadow = true;
      parent.add(pod);
    } else if (variant.roofAccessory === 'sensor_fin') {
      const dome = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.11, 10)),
        darkMat,
      );
      dome.position.set(0, roofY + 0.06, cabinZ + cabinL * 0.14);
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.2, 0.02, 6, 12)),
        accentMat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, roofY + 0.07, cabinZ + cabinL * 0.14);
      parent.add(dome, ring);
    } else if (variant.roofAccessory === 'solar_strip') {
      const panel = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width * 0.56, 0.03, cabinL * 0.54, 0.01, 1)),
        darkMat,
      );
      panel.position.set(0, roofY + 0.022, cabinZ);
      parent.add(panel);
    }
  }

  // Personal touches (antenna fin, corner decal, spoiler lip, hanging cabin charm)
  if (variant.personalTouch === 'antenna_fin' && !isTwoWheel) {
    const fin = new THREE.Mesh(
      trackGeo(
        createSideProfileExtrude(
          [
            [-0.14, 0],
            [0.12, 0],
            [-0.08, 0.13],
          ],
          0.045,
          { bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, smoothCurves: false },
        ),
      ),
      darkMat,
    );
    fin.position.set(0, roofY + 0.01, cabinZ - cabinL * 0.34);
    parent.add(fin);
  } else if (variant.personalTouch === 'spoiler_lip' && !isHeavy && !isTwoWheel) {
    const lip = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.78, 0.045, 0.18, 0.015, 1)),
      darkMat,
    );
    lip.position.set(0, beltY + 0.34, -length * 0.44);
    parent.add(lip);
  } else if (variant.personalTouch === 'corner_decal' && !isTwoWheel) {
    const decal = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.02)),
      accentMat,
    );
    decal.position.set(width * 0.34, beltY + 0.18, -length * 0.46);
    parent.add(decal);
  } else if (variant.personalTouch === 'charm_hang' && !isTwoWheel && kind !== 'delivery_pod') {
    const charm = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.045, 0)),
      accentMat,
    );
    charm.position.set(0, roofY - 0.14, cabinZ + cabinL * 0.25);
    parent.add(charm);
  }
}

/**
 * Adds a sleek animated door pivot (left or right) for close-up enter/exit choreography.
 */
function addFlushDoorPanels(
  parent: THREE.Group,
  width: number,
  beltY: number,
  doorZ: number,
  doorLen: number,
  doorH: number,
  paintMat: THREE.Material,
  darkMat: THREE.Material,
  accentMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): { leftDoorPivot: THREE.Group; rightDoorPivot: THREE.Group } {
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.userData.noMerge = true;
  leftDoorPivot.position.set(width * 0.485, beltY, doorZ + doorLen * 0.5);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.userData.noMerge = true;
  rightDoorPivot.position.set(-width * 0.485, beltY, doorZ + doorLen * 0.5);

  const panelGeo = trackGeo(createRoundedBarGeo(0.055, doorH, doorLen, 0.02, 1));
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.024, 0.14));
  const trimGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.028, doorLen * 0.88));

  for (const [pivot, sign] of [
    [leftDoorPivot, 1],
    [rightDoorPivot, -1],
  ] as const) {
    const panel = new THREE.Mesh(panelGeo, paintMat);
    panel.userData.noMerge = true;
    panel.position.set(0, 0, -doorLen * 0.5);
    panel.castShadow = true;

    // Hidden flush door handle groove
    const handle = new THREE.Mesh(handleGeo, darkMat);
    handle.userData.noMerge = true;
    handle.position.set(sign * 0.026, doorH * 0.28, -doorLen * 0.68);

    // Subtle glowing horizon seam line along the door
    const seam = new THREE.Mesh(trimGeo, accentMat);
    seam.userData.noMerge = true;
    seam.position.set(sign * 0.026, -doorH * 0.22, -doorLen * 0.5);

    pivot.add(panel, handle, seam);
    parent.add(pivot);
  }

  return { leftDoorPivot, rightDoorPivot };
}

/**
 * Builds simplified LOD 1 (medium range: smooth body + glass band + glowing bars)
 * and LOD 2 (far range: ultra-low silhouette + glow stripe) for any class.
 */
function buildLodProxies(
  kind: VehicleModelKind,
  width: number,
  height: number,
  length: number,
  paintMat: THREE.Material,
  darkGlassMat: THREE.Material,
  headlightMat: THREE.Material,
  taillightMat: THREE.Material,
  accentMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): { lod1Group: THREE.Group; lod2Group: THREE.Group } {
  const lod1Group = new THREE.Group();
  lod1Group.name = 'LOD1';
  const lod2Group = new THREE.Group();
  lod2Group.name = 'LOD2';

  const isTwoWheel = kind === 'motorbike' || kind === 'hover_scooter';
  const bodyY = isTwoWheel ? height * 0.52 : height * 0.48;

  // LOD 1: single bevelled profile shell + tinted glass strip + front/rear light bars
  const bodyH1 = isTwoWheel ? height * 0.68 : height * 0.72;
  const l1Body = new THREE.Mesh(
    trackGeo(
      createRoundedBarGeo(
        width * 0.96,
        bodyH1,
        length * 0.96,
        Math.min(0.18, width * 0.14),
        1,
      ),
    ),
    paintMat,
  );
  l1Body.position.set(0, bodyY + (isTwoWheel ? 0.06 : -0.02), 0);
  l1Body.castShadow = false;
  lod1Group.add(l1Body);

  if (!isTwoWheel) {
    const l1Glass = new THREE.Mesh(
      trackGeo(
        createRoundedBarGeo(
          width * 0.84,
          height * 0.34,
          length * (kind === 'bus' ? 0.84 : kind === 'van' || kind === 'suv' || kind === 'ambulance' ? 0.62 : 0.48),
          0.09,
          1,
        ),
      ),
      darkGlassMat,
    );
    l1Glass.position.set(0, height * 0.72, kind === 'truck' ? length * 0.24 : 0);
    lod1Group.add(l1Glass);
  }

  const l1Front = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 0.78, 0.08, 0.06)),
    headlightMat,
  );
  l1Front.position.set(0, height * 0.44, length * 0.49);
  const l1Rear = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 0.78, 0.08, 0.06)),
    taillightMat,
  );
  l1Rear.position.set(0, height * 0.46, -length * 0.49);
  const l1Side = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 1.0, 0.055, length * 0.74)),
    accentMat,
  );
  l1Side.position.set(0, height * 0.28, 0);
  lod1Group.add(l1Front, l1Rear, l1Side);

  // LOD 2: minimal box silhouette (~12 tris) + 1 glowing stripe (~12 tris)
  const l2Body = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 0.94, height * 0.72, length * 0.94)),
    paintMat,
  );
  l2Body.position.set(0, height * 0.46, 0);
  const l2Stripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 0.98, 0.1, length * 0.98)),
    accentMat,
  );
  l2Stripe.position.set(0, height * 0.34, 0);
  lod2Group.add(l2Body, l2Stripe);

  return { lod1Group, lod2Group };
}

function assembleVehicleModel(opts: AssembleOptions): InternalAssembleResult {
  const { kind, colorHex, materials, trackGeo, trackMat } = opts;
  const group = new THREE.Group();
  const lod0Group = new THREE.Group();
  lod0Group.name = 'LOD0';
  group.add(lod0Group);

  const dim = VEHICLE_DIMENSIONS[kind];
  const width = dim.width;
  const length = dim.length;
  const height = dim.height;
  const wheelRadius = dim.wheelRadius;
  const label = getVehicleLabel(kind);

  const brandId = opts.brandId ?? VEHICLE_CLASS_BRAND[kind];
  const brand = VEHICLE_BRANDS[brandId];
  const variants = VEHICLE_VARIANTS_BY_CLASS[kind];
  const autoVariety = pickVehicleVariety(colorHex, kind);
  const variantIndex =
    opts.variantIndex !== undefined
      ? Math.abs(opts.variantIndex) % variants.length
      : autoVariety.variantIndex;
  const paintIndex =
    opts.paintIndex !== undefined
      ? Math.abs(opts.paintIndex) % VEHICLE_PAINTS.length
      : autoVariety.paintIndex;
  const variant = variants[variantIndex];
  const paintSpec = VEHICLE_PAINTS[paintIndex];

  const baseColor = getEffectiveBodyColor(kind, colorHex, paintSpec.hex, opts.forceWhitePaint);
  const roofColor = opts.forceWhitePaint
    ? 0xffffff
    : variant.twoToneRoof || paintSpec.secondaryHex
      ? (paintSpec.secondaryHex ?? brand.secondaryHex)
      : baseColor;

  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: baseColor,
      map: getSharedVehiclePaintGradientTex(),
      roughness: Math.max(0.14, brand.roughness * 0.65 + paintSpec.roughness * 0.35),
      metalness: Math.min(0.92, brand.metalness * 0.5 + paintSpec.metalness * 0.5),
      clearcoat: Math.max(brand.clearcoat, paintSpec.clearcoat),
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
    }),
  );
  const secondaryPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: roofColor,
      roughness: 0.24,
      metalness: 0.58,
      clearcoat: 0.9,
      clearcoatRoughness: 0.09,
    }),
  );

  const accentHex = variant.accentHexOverride ?? brand.accentHex;
  const accentStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.15,
      roughness: 0.22,
      metalness: 0.35,
    }),
  );

  const tireMat =
    opts.sharedTireMat ??
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x151820,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );

  const headlightMat =
    opts.sharedHeadlightMat ??
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6f9ff,
        emissive: brand.lightBarHex,
        emissiveIntensity: 1.15,
        roughness: 0.15,
      }),
    );

  const taillightMat =
    opts.sharedTaillightMat ??
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa3162b,
        emissive: 0xff2446,
        emissiveIntensity: 1.0,
        roughness: 0.18,
      }),
    );

  const chargePortMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00f0ff,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );

  const wheelRimGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.55,
      roughness: 0.18,
    }),
  );

  const indicatorLeftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.06,
      roughness: 0.2,
    }),
  );
  const indicatorRightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.06,
      roughness: 0.2,
    }),
  );

  const underglowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );

  const rainOverlayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: getSharedRainBeadTex(),
      transparent: true,
      opacity: (opts.rainWetness ?? 0) * 0.42,
      roughness: 0.08,
      metalness: 0.15,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );

  // Soft fake ambient occlusion blob under every vehicle
  const aoPlane = new THREE.Mesh(
    trackGeo(
      new THREE.PlaneGeometry(
        width * (kind === 'motorbike' || kind === 'hover_scooter' ? 1.7 : 1.32),
        length * 1.18,
      ),
    ),
    getSharedAoMat(),
  );
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.y = 0.015;
  aoPlane.renderOrder = 1;
  group.add(aoPlane);

  const darkTrim = materials.scifiCharcoal;
  const darkSteel = materials.darkSteel;
  const brushedMetal = materials.brushedAluminum;
  const glassMat = materials.vehicleCabinGlass;

  const wheels: THREE.Mesh[] = [];
  const wheelPositions: THREE.Vector3[] = [];
  const rotors: THREE.Object3D[] = [];
  let beaconRed: THREE.Mesh | undefined;
  let beaconBlue: THREE.Mesh | undefined;
  let waterTurret: THREE.Group | undefined;
  let towBoom: THREE.Group | undefined;
  let leftDoorPivot: THREE.Group | undefined;
  let rightDoorPivot: THREE.Group | undefined;
  let canopyPivot: THREE.Group | undefined;

  const hw = length * 0.5;
  const barSpan = width * brand.lightBarWidthScale;
  const bumpScale = brand.bumperChunkScale;

  // ------------------------------------------------------------------
  // CLASS SILHOUETTES (smooth bevelled extrusions & lofted profiles)
  // ------------------------------------------------------------------
  if (kind === 'hover_scooter') {
    // Sleek floating curved deck + glowing ring thruster + angled stem
    const deckGeo = trackGeo(
      createSideProfileExtrude(
        [
          [-hw * 0.96, 0.28],
          [-hw * 0.45, 0.24],
          [hw * 0.48, 0.26],
          [hw * 0.96, 0.36],
          [hw * 0.85, 0.44],
          [-hw * 0.88, 0.4],
        ],
        width * 0.68,
        { bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 2, curveSegments: 5 },
      ),
    );
    const deck = new THREE.Mesh(deckGeo, paintMat);
    deck.castShadow = true;
    lod0Group.add(deck);

    // Underside glowing hover ring thrusters (front & rear)
    for (const tz of [-hw * 0.52, hw * 0.52]) {
      const housing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.22, 0.045, 8, 16)),
        darkSteel,
      );
      housing.rotation.x = Math.PI / 2;
      housing.position.set(0, 0.2, tz);
      const glow = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.16, 0.025, 6, 16)),
        accentStripMat,
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.set(0, 0.16, tz);
      const blade = new THREE.Group();
      blade.userData.noMerge = true;
      blade.position.set(0, 0.19, tz);
      const vane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.015, 0.05)), brushedMetal);
      vane.userData.noMerge = true;
      blade.add(vane);
      rotors.push(blade);
      lod0Group.add(housing, glow, blade);
    }

    // Swept steering stem + glowing grip bar
    const stem = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(0.08, 0.72, 0.12, 0.03, 1)),
      darkTrim,
    );
    stem.position.set(0, 0.72, hw * 0.62);
    stem.rotation.x = -0.26;
    const handle = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.92, 0.055, 0.06, 0.022, 1)),
      brushedMetal,
    );
    handle.position.set(0, height * 0.94, hw * 0.51);
    const frontBar = new THREE.Mesh(trackGeo(createLightBarGeo(0.28, 0.05, 0.05)), headlightMat);
    frontBar.position.set(0, height * 0.93, hw * 0.56);
    const tailBar = new THREE.Mesh(trackGeo(createLightBarGeo(0.28, 0.045, 0.05)), taillightMat);
    tailBar.position.set(0, 0.36, -hw * 0.94);
    lod0Group.add(stem, handle, frontBar, tailBar);
  } else if (kind === 'motorbike') {
    // Sculpted half/full fairing aero-cycle with smooth swept profile
    const fairingGeo = trackGeo(
      createSideProfileExtrude(
        [
          [-hw * 0.76, 0.68],
          [-hw * 0.2, 0.62],
          [hw * 0.18, 0.86],
          [hw * 0.64, 0.94],
          [hw * 0.88, 0.68],
          [hw * 0.52, 0.32],
          [-hw * 0.32, 0.34],
        ],
        width * 0.76,
        { bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 },
      ),
    );
    const fairing = new THREE.Mesh(fairingGeo, paintMat);
    fairing.castShadow = true;
    lod0Group.add(fairing);

    const chassis = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.42, 0.24, length * 0.56, 0.06, 1)),
      darkSteel,
    );
    chassis.position.set(0, 0.42, 0);
    lod0Group.add(chassis);

    const seat = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.48, 0.12, 0.68, 0.04, 1)),
      darkTrim,
    );
    seat.position.set(0, 0.72, -0.18);
    lod0Group.add(seat);

    const visor = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.58, 0.26, 0.06, 0.025, 1)),
      glassMat,
    );
    visor.position.set(0, 0.98, 0.54);
    visor.rotation.x = -0.58;
    lod0Group.add(visor);

    const bar = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.96, 0.05, 0.06, 0.02, 1)),
      brushedMetal,
    );
    bar.position.set(0, 0.92, 0.36);
    lod0Group.add(bar);

    const lightBarF = new THREE.Mesh(trackGeo(createLightBarGeo(0.32, 0.05, 0.05)), headlightMat);
    lightBarF.position.set(0, 0.72, hw * 0.88);
    const lightBarR = new THREE.Mesh(trackGeo(createLightBarGeo(0.3, 0.048, 0.05)), taillightMat);
    lightBarR.position.set(0, 0.78, -hw * 0.86);
    const sideStrip = new THREE.Mesh(trackGeo(createLightBarGeo(0.035, 0.04, 0.85)), accentStripMat);
    const sL = sideStrip.clone();
    sL.position.set(width * 0.39, 0.58, 0.14);
    const sR = sideStrip.clone();
    sR.position.set(-width * 0.39, 0.58, 0.14);
    lod0Group.add(lightBarF, lightBarR, sL, sR);
  } else if (kind === 'delivery_pod') {
    // Autonomous rounded capsule cargo pod with glowing halo & sensor dome
    const podGeo = trackGeo(
      createSideProfileExtrude(
        [
          [-hw * 0.92, 0.32],
          [-hw * 0.96, 0.86],
          [-hw * 0.72, height - 0.12],
          [hw * 0.58, height - 0.1],
          [hw * 0.95, 0.88],
          [hw * 0.92, 0.32],
        ],
        width,
        { bevelThickness: 0.16, bevelSize: 0.11, bevelSegments: 2, curveSegments: 7 },
      ),
    );
    const pod = new THREE.Mesh(podGeo, paintMat);
    pod.castShadow = true;
    pod.receiveShadow = true;
    lod0Group.add(pod);

    const visor = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.8, 0.34, 0.12, 0.04, 1)),
      glassMat,
    );
    visor.position.set(0, height * 0.68, hw * 0.89);
    const band = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width + 0.04, 0.09, length * 0.72, 0.03, 1)),
      accentStripMat,
    );
    band.position.set(0, 0.64, 0);
    const frontBar = new THREE.Mesh(trackGeo(createLightBarGeo(width * 0.72, 0.055, 0.05)), headlightMat);
    frontBar.position.set(0, 0.48, hw * 0.98);
    const rearBar = new THREE.Mesh(trackGeo(createLightBarGeo(width * 0.72, 0.055, 0.05)), taillightMat);
    rearBar.position.set(0, 0.54, -hw * 0.98);
    // Hinged top hatch canopy
    canopyPivot = new THREE.Group();
    canopyPivot.userData.noMerge = true;
    canopyPivot.position.set(0, height - 0.14, -hw * 0.38);
    const lid = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.76, 0.08, length * 0.56, 0.03, 1)),
      secondaryPaintMat,
    );
    lid.userData.noMerge = true;
    lid.position.set(0, 0.04, hw * 0.38);
    canopyPivot.add(lid);
    lod0Group.add(visor, band, frontBar, rearBar, canopyPivot);
  } else if (kind === 'street_cleaner') {
    // Compact autonomous rounded street sweeper with spinning front disc brushes
    const bodyGeo = trackGeo(
      createSideProfileExtrude(
        [
          [-hw * 0.94, 0.28],
          [-hw * 0.9, 0.96],
          [-hw * 0.52, height - 0.1],
          [hw * 0.35, height - 0.08],
          [hw * 0.86, 0.82],
          [hw * 0.94, 0.28],
        ],
        width,
        { bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 },
      ),
    );
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.castShadow = true;
    lod0Group.add(body);

    // Front spinning rotary brush discs
    for (const sx of [-width * 0.32, width * 0.32]) {
      const brushGroup = new THREE.Group();
      brushGroup.userData.noMerge = true;
      brushGroup.position.set(sx, 0.14, hw * 0.86);
      const disc = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12)),
        darkTrim,
      );
      disc.userData.noMerge = true;
      const spoke = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.62, 0.05, 0.08)),
        accentStripMat,
      );
      spoke.userData.noMerge = true;
      brushGroup.add(disc, spoke);
      rotors.push(brushGroup);
      lod0Group.add(brushGroup);
    }

    const halo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.28, 0.032, 6, 16)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.4,
        }),
      ),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, height + 0.02, -0.1);
    const frontBar = new THREE.Mesh(trackGeo(createLightBarGeo(width * 0.68, 0.055, 0.05)), headlightMat);
    frontBar.position.set(0, 0.56, hw * 0.96);
    const rearBar = new THREE.Mesh(trackGeo(createLightBarGeo(width * 0.68, 0.055, 0.05)), taillightMat);
    rearBar.position.set(0, 0.6, -hw * 0.96);
    lod0Group.add(halo, frontBar, rearBar);
  } else if (kind === 'bus') {
    // Streamlined 2030 AeroCoach: rounded tapered nose/tail, full panoramic glass band, zero flat ends
    const lowerGeo = trackGeo(
      createSideProfileExtrude(
        [
          [-hw * 0.96, 0.42],
          [-hw * 0.99, 1.32],
          [hw * 0.96, 1.32],
          [hw * 0.99, 0.56],
          [hw * 0.9, 0.42],
        ],
        width,
        { bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 2, curveSegments: 7 },
      ),
    );
    const lower = new THREE.Mesh(lowerGeo, paintMat);
    lower.castShadow = true;
    lower.receiveShadow = true;
    lod0Group.add(lower);

    const roofGeo = trackGeo(
      createSideProfileExtrude(
        [
          [-hw * 0.92, 2.58],
          [-hw * 0.72, 2.94],
          [hw * 0.74, 2.94],
          [hw * 0.94, 2.58],
        ],
        width * 0.96,
        { bevelThickness: 0.12, bevelSize: 0.09, bevelSegments: 2, curveSegments: 6 },
      ),
    );
    const roof = new THREE.Mesh(roofGeo, secondaryPaintMat);
    roof.castShadow = true;
    lod0Group.add(roof);

    // Panoramic tinted glass band wrapping nose, sides, and tail
    const glassBand = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.95, 1.24, length * 0.94, 0.14, 2)),
      glassMat,
    );
    glassBand.position.set(0, 1.96, 0.04);
    lod0Group.add(glassBand);

    // Flush aero mullions
    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.24, 0.11));
    for (let i = -3; i <= 3; i++) {
      for (const sx of [-1, 1]) {
        const m = new THREE.Mesh(mullionGeo, darkTrim);
        m.position.set(sx * (width * 0.475), 1.96, i * (length * 0.125));
        lod0Group.add(m);
      }
    }

    // Interior dashboard, yoke & passenger seats
    addInteriorCabin(
      lod0Group,
      kind,
      width,
      1.36,
      1.12,
      hw * 0.86,
      hw * 0.62,
      Boolean(variant.autonomousNoYoke),
      darkSteel,
      darkTrim,
      headlightMat,
      trackGeo,
    );

    // Full-width destination & horizon light bars
    const frontBar = new THREE.Mesh(trackGeo(createLightBarGeo(barSpan, 0.09, 0.08)), headlightMat);
    frontBar.position.set(0, 0.88, hw + 0.02);
    const destBar = new THREE.Mesh(trackGeo(createLightBarGeo(width * 0.72, 0.16, 0.07)), accentStripMat);
    destBar.position.set(0, 2.74, hw - 0.16);
    const rearBar = new THREE.Mesh(trackGeo(createLightBarGeo(barSpan, 0.09, 0.08)), taillightMat);
    rearBar.position.set(0, 0.92, -hw - 0.02);
    const sideGlow = new THREE.Mesh(
      trackGeo(createLightBarGeo(width + 0.03, 0.06, length * 0.88)),
      accentStripMat,
    );
    sideGlow.position.set(0, 0.68, 0);
    lod0Group.add(frontBar, destBar, rearBar, sideGlow);

    addVariantAccessories(
      lod0Group,
      variant,
      kind,
      width,
      length,
      1.05,
      2.96,
      0,
      length * 0.72,
      paintMat,
      darkTrim,
      brushedMetal,
      accentStripMat,
      trackGeo,
    );
  } else if (kind === 'truck' || kind === 'sanitation_truck') {
    // Rounded aero cab + seamless tapered cargo / compactor pod (zero flat box ends!)
    const isSan = kind === 'sanitation_truck';
    const cabLower = new THREE.Mesh(
      trackGeo(
        createSideProfileExtrude(
          [
            [hw * 0.14, 0.5],
            [hw * 0.14, 1.54],
            [hw * 0.92, 1.48],
            [hw * 0.98, 0.74],
            [hw * 0.92, 0.5],
          ],
          width * 0.94,
          { bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 },
        ),
      ),
      paintMat,
    );
    cabLower.castShadow = true;
    lod0Group.add(cabLower);

    const cabTop = new THREE.Mesh(
      trackGeo(
        createSideProfileExtrude(
          [
            [hw * 0.14, 1.5],
            [hw * 0.18, 2.58],
            [hw * 0.68, 2.54],
            [hw * 0.92, 1.5],
          ],
          width * 0.9,
          { bevelThickness: 0.12, bevelSize: 0.09, bevelSegments: 2, curveSegments: 6 },
        ),
      ),
      glassMat,
    );
    lod0Group.add(cabTop);

    // Smooth curved cargo / compactor pod seamlessly faired behind cab
    const podGeo = trackGeo(
      createSideProfileExtrude(
        isSan
          ? [
              [-hw * 0.96, 0.74],
              [-hw * 0.98, 2.15],
              [-hw * 0.68, 2.86],
              [hw * 0.12, 2.94],
              [hw * 0.12, 0.72],
            ]
          : [
              [-hw * 0.96, 0.72],
              [-hw * 0.94, 2.82],
              [hw * 0.12, 2.88],
              [hw * 0.12, 0.72],
            ],
        width,
        { bevelThickness: 0.18, bevelSize: 0.12, bevelSegments: 2, curveSegments: 6 },
      ),
    );
    const pod = new THREE.Mesh(podGeo, isSan ? secondaryPaintMat : paintMat);
    pod.castShadow = true;
    pod.receiveShadow = true;
    lod0Group.add(pod);

    const chassis = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.88, 0.28, length * 0.94, 0.08, 1)),
      darkSteel,
    );
    chassis.position.set(0, 0.56, 0);
    lod0Group.add(chassis);

    addInteriorCabin(
      lod0Group,
      kind,
      width,
      1.54,
      0.86,
      hw * 0.74,
      hw * 0.44,
      false,
      darkSteel,
      darkTrim,
      headlightMat,
      trackGeo,
    );

    const frontBar = new THREE.Mesh(trackGeo(createLightBarGeo(barSpan, 0.085, 0.08)), headlightMat);
    frontBar.position.set(0, 0.94, hw + 0.02);
    const rearBar = new THREE.Mesh(trackGeo(createLightBarGeo(barSpan, 0.085, 0.08)), taillightMat);
    rearBar.position.set(0, 1.0, -hw - 0.02);
    const podGlow = new THREE.Mesh(
      trackGeo(createLightBarGeo(width + 0.04, 0.075, length * 0.56)),
      accentStripMat,
    );
    podGlow.position.set(0, 1.18, -hw * 0.4);
    lod0Group.add(frontBar, rearBar, podGlow);

    if (isSan) {
      const amberMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.5,
        }),
      );
      beaconRed = new THREE.Mesh(trackGeo(createLightBarGeo(0.56, 0.12, 0.18)), amberMat);
      beaconRed.userData.noMerge = true;
      beaconRed.position.set(-0.34, 2.66, hw * 0.44);
      beaconBlue = new THREE.Mesh(trackGeo(createLightBarGeo(0.56, 0.12, 0.18)), amberMat);
      beaconBlue.userData.noMerge = true;
      beaconBlue.position.set(0.34, 2.66, hw * 0.44);
      lod0Group.add(beaconRed, beaconBlue);
    }

    addVariantAccessories(
      lod0Group,
      variant,
      kind,
      width,
      length,
      1.18,
      2.96,
      -hw * 0.36,
      length * 0.48,
      paintMat,
      darkTrim,
      brushedMetal,
      accentStripMat,
      trackGeo,
    );
  } else if (kind === 'firetruck' || kind === 'tow_rescue') {
    const isFire = kind === 'firetruck';
    // Sleek rounded MCFD cab + streamlined utility/equipment body
    const chassis = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.9, 0.3, length * 0.96, 0.08, 1)),
      darkSteel,
    );
    chassis.position.set(0, 0.56, 0);
    lod0Group.add(chassis);

    const cabGeo = trackGeo(
      createSideProfileExtrude(
        [
          [hw * 0.3, 0.54],
          [hw * 0.3, 2.52],
          [hw * 0.78, 2.48],
          [hw * 0.98, 1.48],
          [hw * 0.94, 0.54],
        ],
        width * 0.95,
        { bevelThickness: 0.15, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 },
      ),
    );
    const cab = new THREE.Mesh(cabGeo, paintMat);
    cab.castShadow = true;
    lod0Group.add(cab);

    const cabGlass = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.88, 0.8, length * 0.25, 0.08, 1)),
      glassMat,
    );
    cabGlass.position.set(0, 2.02, length * 0.34);
    lod0Group.add(cabGlass);

    if (isFire) {
      const rearBody = new THREE.Mesh(
        trackGeo(
          createSideProfileExtrude(
            [
              [-hw * 0.96, 0.68],
              [-hw * 0.94, 2.66],
              [hw * 0.28, 2.68],
              [hw * 0.28, 0.68],
            ],
            width,
            { bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 },
          ),
        ),
        paintMat,
      );
      rearBody.castShadow = true;
      lod0Group.add(rearBody);

      // Flush brushed-aluminum shutter panels
      const shutterGeo = trackGeo(createRoundedBarGeo(0.06, 1.08, length * 0.48, 0.02, 1));
      for (const sx of [-1, 1]) {
        const s = new THREE.Mesh(shutterGeo, brushedMetal);
        s.position.set(sx * (width * 0.5), 1.56, -length * 0.16);
        lod0Group.add(s);
      }

      // Clean white/red reflective aero stripe + amber accent
      const whiteStripe = new THREE.Mesh(
        trackGeo(createLightBarGeo(width + 0.04, 0.18, length * 0.92)),
        materials.scifiWhitePanel,
      );
      whiteStripe.position.set(0, 1.12, 0);
      const amberStrip = new THREE.Mesh(
        trackGeo(createLightBarGeo(width + 0.05, 0.07, length * 0.92)),
        accentStripMat,
      );
      amberStrip.position.set(0, 1.28, 0);
      lod0Group.add(whiteStripe, amberStrip);

      // Sleek aluminum ladder rack
      for (const sx of [-0.52, 0.52]) {
        const rail = new THREE.Mesh(
          trackGeo(createRoundedBarGeo(0.09, 0.12, length * 0.54, 0.03, 1)),
          brushedMetal,
        );
        rail.position.set(sx, 2.82, -length * 0.18);
        lod0Group.add(rail);
      }

      // Preserved pivoting roof water turret
      waterTurret = new THREE.Group();
      waterTurret.userData.noMerge = true;
      waterTurret.position.set(0, 2.74, length * 0.12);
      const base = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 10)),
        brushedMetal,
      );
      base.userData.noMerge = true;
      const nozzle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.1, 0.82, 8)),
        brushedMetal,
      );
      nozzle.userData.noMerge = true;
      nozzle.rotation.x = Math.PI / 2 - 0.18;
      nozzle.position.set(0, 0.2, 0.34);
      waterTurret.add(base, nozzle);
      lod0Group.add(waterTurret);
    } else {
      // Tow rescue deck + side tool lockers + preserved wrecker boom
      const bed = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width * 0.94, 0.22, length * 0.58, 0.05, 1)),
        darkTrim,
      );
      bed.position.set(0, 0.84, -length * 0.18);
      lod0Group.add(bed);
      const lockerGeo = trackGeo(createRoundedBarGeo(0.56, 0.84, length * 0.44, 0.08, 1));
      for (const sx of [-1, 1]) {
        const l = new THREE.Mesh(lockerGeo, paintMat);
        l.position.set(sx * (width * 0.36), 1.32, -length * 0.14);
        lod0Group.add(l);
      }
      const stripe = new THREE.Mesh(
        trackGeo(createLightBarGeo(width + 0.05, 0.12, length * 0.9)),
        accentStripMat,
      );
      stripe.position.set(0, 1.02, 0);
      lod0Group.add(stripe);

      towBoom = new THREE.Group();
      towBoom.userData.noMerge = true;
      towBoom.position.set(0, 0.96, -length * 0.16);
      const winch = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.82, 10)),
        brushedMetal,
      );
      winch.userData.noMerge = true;
      winch.rotation.z = Math.PI / 2;
      winch.position.set(0, 0.32, 0.1);
      const boomArm = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(0.24, 0.22, 2.55, 0.05, 1)),
        paintMat,
      );
      boomArm.userData.noMerge = true;
      boomArm.position.set(0, 1.4, -1.55);
      boomArm.rotation.x = 0.26;
      const fork = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(1.48, 0.12, 0.22, 0.04, 1)),
        accentStripMat,
      );
      fork.userData.noMerge = true;
      fork.position.set(0, -0.32, -2.95);
      towBoom.add(winch, boomArm, fork);
      lod0Group.add(towBoom);
    }

    const frontBar = new THREE.Mesh(trackGeo(createLightBarGeo(barSpan, 0.09, 0.08)), headlightMat);
    frontBar.position.set(0, 0.98, hw + 0.02);
    const rearBar = new THREE.Mesh(trackGeo(createLightBarGeo(barSpan, 0.09, 0.08)), taillightMat);
    rearBar.position.set(0, 0.94, -hw - 0.02);
    lod0Group.add(frontBar, rearBar);

    const redMat =
      opts.sharedEmergencyRedMat ??
      trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 }));
    const ambMat =
      opts.sharedEmergencyBlueMat ??
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.6 }));
    beaconRed = new THREE.Mesh(trackGeo(createLightBarGeo(0.68, 0.1, 0.22)), redMat);
    beaconRed.userData.noMerge = true;
    beaconRed.name = 'beaconRed';
    beaconRed.position.set(-0.36, isFire ? 2.66 : 2.52, length * 0.34);
    beaconBlue = new THREE.Mesh(trackGeo(createLightBarGeo(0.68, 0.1, 0.22)), ambMat);
    beaconBlue.userData.noMerge = true;
    beaconBlue.name = 'beaconBlue';
    beaconBlue.position.set(0.36, isFire ? 2.66 : 2.52, length * 0.34);
    lod0Group.add(beaconRed, beaconBlue);
  } else {
    // ------------------------------------------------------------------
    // SLEEK PASSENGER & UTILITY CARS:
    // compact, sedan, taxi, coupe, suv, pickup, van, police, killa_security, ambulance
    // ------------------------------------------------------------------
    const isCompact = kind === 'compact';
    const isCoupe = kind === 'coupe';
    const isSuv = kind === 'suv';
    const isPickup = kind === 'pickup';
    const isVan = kind === 'van' || kind === 'ambulance';
    const isAmbulance = kind === 'ambulance';
    const isPolice = kind === 'police';
    const isKillaSec = kind === 'killa_security';
    const isTaxi = kind === 'taxi';

    const beltTop = isVan ? 1.24 : isPickup ? 1.12 : isSuv ? 1.06 : isCoupe ? 0.84 : 0.9;
    const roofTop = height - 0.06;

    // Distinct smooth side profile per class!
    let lowerProfile: [number, number][];
    if (isCompact) {
      lowerProfile = [
        [-hw * 0.92, 0.3],
        [-hw * 0.96, 0.86],
        [-hw * 0.45, 0.92],
        [hw * 0.55, 0.9],
        [hw * 0.96, 0.72],
        [hw * 0.9, 0.3],
      ];
    } else if (isCoupe) {
      lowerProfile = [
        [-hw * 0.94, 0.26],
        [-hw * 0.96, 0.82],
        [-hw * 0.4, 0.88],
        [hw * 0.45, 0.82],
        [hw * 0.98, 0.56],
        [hw * 0.92, 0.26],
      ];
    } else if (isPickup) {
      lowerProfile = [
        [-hw * 0.96, 0.36],
        [-hw * 0.96, 1.12],
        [-hw * 0.16, 1.12],
        [hw * 0.52, 1.1],
        [hw * 0.97, 0.94],
        [hw * 0.92, 0.36],
      ];
    } else if (isVan) {
      lowerProfile = [
        [-hw * 0.96, 0.32],
        [-hw * 0.98, roofTop - 0.14],
        [-hw * 0.65, roofTop],
        [hw * 0.38, roofTop - 0.04],
        [hw * 0.76, beltTop + 0.12],
        [hw * 0.98, 0.86],
        [hw * 0.92, 0.32],
      ];
    } else if (isSuv) {
      lowerProfile = [
        [-hw * 0.96, 0.34],
        [-hw * 0.96, 1.06],
        [hw * 0.52, 1.04],
        [hw * 0.98, 0.82],
        [hw * 0.92, 0.34],
      ];
    } else {
      // sedan / taxi / police / killa_security (long tapered fastback)
      lowerProfile = [
        [-hw * 0.95, 0.28],
        [-hw * 0.96, 0.88],
        [-hw * 0.35, 0.92],
        [hw * 0.48, 0.88],
        [hw * 0.98, 0.64],
        [hw * 0.92, 0.28],
      ];
    }

    const bodyGeo = trackGeo(
      createSideProfileExtrude(lowerProfile, width, {
        bevelThickness: Math.min(0.16, width * 0.08),
        bevelSize: Math.min(0.11, width * 0.055),
        bevelSegments: 2,
        curveSegments: 7,
      }),
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    lod0Group.add(bodyMesh);

    // Wide tinted panoramic glass canopy / greenhouse
    const canopyZ = isVan ? hw * 0.46 : isPickup ? hw * 0.22 : isCompact ? -0.05 : -0.14;
    const canopyLen = isVan ? length * 0.3 : isPickup ? length * 0.38 : isSuv ? length * 0.62 : isCompact ? length * 0.68 : isCoupe ? length * 0.48 : length * 0.54;
    let canopyProfile: [number, number][];
    if (isCompact) {
      // Signature bubble canopy
      canopyProfile = [
        [-hw * 0.72, beltTop - 0.04],
        [-hw * 0.42, roofTop],
        [hw * 0.28, roofTop],
        [hw * 0.68, beltTop - 0.04],
      ];
    } else if (isCoupe) {
      canopyProfile = [
        [-hw * 0.68, beltTop - 0.05],
        [-hw * 0.22, roofTop],
        [hw * 0.14, roofTop],
        [hw * 0.54, beltTop - 0.05],
      ];
    } else if (isSuv) {
      canopyProfile = [
        [-hw * 0.78, beltTop - 0.04],
        [-hw * 0.62, roofTop],
        [hw * 0.34, roofTop],
        [hw * 0.58, beltTop - 0.04],
      ];
    } else if (isPickup) {
      canopyProfile = [
        [-hw * 0.18, beltTop - 0.04],
        [-hw * 0.12, roofTop],
        [hw * 0.38, roofTop],
        [hw * 0.64, beltTop - 0.04],
      ];
    } else if (isVan) {
      canopyProfile = [
        [hw * 0.16, beltTop - 0.12],
        [hw * 0.22, roofTop - 0.06],
        [hw * 0.66, roofTop - 0.1],
        [hw * 0.92, beltTop - 0.12],
      ];
    } else {
      // Swept fastback greenhouse
      canopyProfile = [
        [-hw * 0.78, beltTop - 0.04],
        [-hw * 0.28, roofTop],
        [hw * 0.2, roofTop],
        [hw * 0.56, beltTop - 0.04],
      ];
    }

    const canopyGeo = trackGeo(
      createSideProfileExtrude(canopyProfile, width * 0.84, {
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 2,
        curveSegments: 7,
      }),
    );
    const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);
    lod0Group.add(canopyMesh);

    // Optional solid sleek roof cap (two-tone / painted roof strip)
    if (!isCompact && !isVan) {
      const roofCap = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width * 0.74, 0.055, canopyLen * 0.58, 0.025, 1)),
        secondaryPaintMat,
      );
      roofCap.position.set(0, roofTop + 0.015, canopyZ - 0.04);
      roofCap.castShadow = true;
      lod0Group.add(roofCap);
    }

    // Modern interior visible through glass
    addInteriorCabin(
      lod0Group,
      kind,
      width,
      beltTop - 0.08,
      Math.max(0.45, roofTop - beltTop),
      isVan ? hw * 0.66 : canopyZ + canopyLen * 0.32,
      isVan ? hw * 0.34 : canopyZ + 0.06,
      Boolean(variant.autonomousNoYoke),
      darkSteel,
      darkTrim,
      headlightMat,
      trackGeo,
    );

    // Sleek animated flush doors (hidden handles + glowing horizon seam)
    if (!isVan && kind !== 'police' && kind !== 'killa_security') {
      const doors = addFlushDoorPanels(
        lod0Group,
        width,
        beltTop * 0.62,
        canopyZ,
        Math.min(1.42, canopyLen * 0.56),
        0.52,
        paintMat,
        darkTrim,
        accentStripMat,
        trackGeo,
      );
      leftDoorPivot = doors.leftDoorPivot;
      rightDoorPivot = doors.rightDoorPivot;
    }

    // Camera pods in place of wing mirrors (flush low-drag 2030 profile)
    const podGeo = trackGeo(createRoundedBarGeo(0.11, 0.048, 0.08, 0.015, 1));
    const podZ = isVan ? hw * 0.66 : canopyZ + canopyLen * 0.34;
    for (const sx of [-1, 1]) {
      const camPod = new THREE.Mesh(podGeo, darkSteel);
      camPod.position.set(sx * (width * 0.495), beltTop + 0.06, podZ);
      lod0Group.add(camPod);
    }

    // Sculpted bevelled front/rear lower aero bumpers (no slab boxes!)
    const bumpH = 0.16 * bumpScale;
    const frontBumper = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.92, bumpH, 0.24, 0.06, 1)),
      darkSteel,
    );
    frontBumper.position.set(0, 0.31, hw * 0.94);
    const rearBumper = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width * 0.94, bumpH, 0.24, 0.06, 1)),
      darkSteel,
    );
    rearBumper.position.set(0, 0.32, -hw * 0.94);
    lod0Group.add(frontBumper, rearBumper);

    // Full-width glowing front & rear light bars (NO round headlights!)
    const frontLightY = isVan ? 0.78 : isSuv || isPickup ? 0.78 : 0.58;
    const rearLightY = isVan ? 0.86 : isSuv || isPickup ? 0.84 : 0.64;
    const frontLightBar = new THREE.Mesh(
      trackGeo(createLightBarGeo(barSpan, 0.058, 0.07)),
      headlightMat,
    );
    frontLightBar.position.set(0, frontLightY, hw * 0.99);
    const rearLightBar = new THREE.Mesh(
      trackGeo(createLightBarGeo(barSpan * 1.02, 0.062, 0.07)),
      taillightMat,
    );
    rearLightBar.position.set(0, rearLightY, -hw * 0.99);
    lod0Group.add(frontLightBar, rearLightBar);

    // Thin glowing side horizon strips & underglow bar
    const sideGlowGeo = trackGeo(createLightBarGeo(0.032, 0.036, length * 0.62));
    const sGL = new THREE.Mesh(sideGlowGeo, accentStripMat);
    sGL.position.set(width * 0.495, 0.34, 0);
    const sGR = new THREE.Mesh(sideGlowGeo, accentStripMat);
    sGR.position.set(-width * 0.495, 0.34, 0);
    const underStrip = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(width * 0.78, length * 0.72)),
      underglowMat,
    );
    underStrip.rotation.x = Math.PI / 2;
    underStrip.position.set(0, 0.14, 0);
    lod0Group.add(sGL, sGR, underStrip);

    // Pulsing EV charge port node on rear-left quarter panel
    const chargeNode = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(0.03, 0.08, 0.12, 0.01, 1)),
      chargePortMat,
    );
    chargeNode.position.set(width * 0.502, beltTop - 0.14, -hw * 0.52);
    lod0Group.add(chargeNode);

    // Swept turn indicator strips
    const indGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.03, 0.04));
    const indL = new THREE.Mesh(indGeo, indicatorLeftMat);
    indL.position.set(width * 0.36, frontLightY + 0.055, hw * 0.99);
    const indR = new THREE.Mesh(indGeo, indicatorRightMat);
    indR.position.set(-width * 0.36, frontLightY + 0.055, hw * 0.99);
    lod0Group.add(indL, indR);

    // Class-specific hero details!
    if (isCoupe) {
      // Swept rear wing + full-width light blade
      const wing = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width * 0.88, 0.05, 0.28, 0.02, 1)),
        darkSteel,
      );
      wing.position.set(0, beltTop + 0.26, -hw * 0.88);
      const wingBlade = new THREE.Mesh(
        trackGeo(createLightBarGeo(width * 0.86, 0.035, 0.04)),
        accentStripMat,
      );
      wingBlade.position.set(0, beltTop + 0.27, -hw * 0.99);
      for (const sx of [-width * 0.28, width * 0.28]) {
        const strut = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.16)),
          darkSteel,
        );
        strut.position.set(sx, beltTop + 0.14, -hw * 0.86);
        lod0Group.add(strut);
      }
      lod0Group.add(wing, wingBlade);
    } else if (isTaxi) {
      // Glowing halo roof ring + livery band
      const halo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.32, 0.048, 8, 18)),
        accentStripMat,
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, roofTop + 0.1, canopyZ);
      const band = new THREE.Mesh(
        trackGeo(createLightBarGeo(width + 0.03, 0.11, length * 0.72)),
        materials.scifiNavyPanel,
      );
      band.position.set(0, 0.56, 0);
      lod0Group.add(halo, band);
    } else if (isSuv) {
      // Tall SUV roof light bar
      const suvBar = new THREE.Mesh(
        trackGeo(createLightBarGeo(width * 0.68, 0.055, 0.08)),
        headlightMat,
      );
      suvBar.position.set(0, roofTop + 0.055, canopyZ + canopyLen * 0.28);
      lod0Group.add(suvBar);
    } else if (isPickup) {
      // Integrated sloped cargo pod cover over truck bed
      const bedPod = new THREE.Mesh(
        trackGeo(
          createSideProfileExtrude(
            [
              [-hw * 0.92, 1.06],
              [-hw * 0.84, 1.38],
              [-hw * 0.16, roofTop - 0.08],
              [-hw * 0.16, 1.06],
            ],
            width * 0.9,
            { bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 2, curveSegments: 5 },
          ),
        ),
        secondaryPaintMat,
      );
      lod0Group.add(bedPod);
    } else if (isPolice || isKillaSec) {
      // Deep blue & white (MCPD) or crisp white & red (KILLA security) + slim aero light bar
      const doorBand = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width + 0.03, 0.44, length * 0.38, 0.04, 1)),
        isKillaSec ? materials.hydrantRed : materials.scifiWhitePanel,
      );
      doorBand.position.set(0, beltTop * 0.65, -0.08);
      const housing = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(1.06, 0.065, 0.2, 0.025, 1)),
        darkSteel,
      );
      housing.position.set(0, roofTop + 0.055, canopyZ);
      const redMat =
        opts.sharedEmergencyRedMat ??
        trackMat(new THREE.MeshStandardMaterial({ color: 0xff2446, emissive: 0xff2446, emissiveIntensity: 1.8 }));
      const secondMat = isKillaSec
        ? redMat
        : (opts.sharedEmergencyBlueMat ??
          trackMat(new THREE.MeshStandardMaterial({ color: 0x00b4d8, emissive: 0x00f0ff, emissiveIntensity: 1.8 })));
      beaconRed = new THREE.Mesh(trackGeo(createLightBarGeo(0.48, 0.095, 0.22)), redMat);
      beaconRed.userData.noMerge = true;
      beaconRed.name = 'beaconRed';
      beaconRed.position.set(-0.26, roofTop + 0.08, canopyZ);
      beaconBlue = new THREE.Mesh(trackGeo(createLightBarGeo(0.48, 0.095, 0.22)), secondMat);
      beaconBlue.userData.noMerge = true;
      beaconBlue.name = 'beaconBlue';
      beaconBlue.position.set(0.26, roofTop + 0.08, canopyZ);
      lod0Group.add(doorBand, housing, beaconRed, beaconBlue);
    } else if (isAmbulance) {
      const redStripe = new THREE.Mesh(
        trackGeo(createLightBarGeo(width + 0.04, 0.19, length * 0.9)),
        materials.hydrantRed,
      );
      redStripe.position.set(0, 0.92, 0);
      const cyanStrip = new THREE.Mesh(
        trackGeo(createLightBarGeo(width + 0.05, 0.075, length * 0.88)),
        headlightMat,
      );
      cyanStrip.position.set(0, 1.09, 0);
      const redMat =
        opts.sharedEmergencyRedMat ??
        trackMat(new THREE.MeshStandardMaterial({ color: 0xff2446, emissive: 0xff2446, emissiveIntensity: 1.8 }));
      const blueMat =
        opts.sharedEmergencyBlueMat ??
        trackMat(new THREE.MeshStandardMaterial({ color: 0xdcf8ff, emissive: 0x00f0ff, emissiveIntensity: 1.65 }));
      beaconRed = new THREE.Mesh(trackGeo(createLightBarGeo(0.56, 0.11, 0.24)), redMat);
      beaconRed.userData.noMerge = true;
      beaconRed.name = 'beaconRed';
      beaconRed.position.set(-0.32, roofTop + 0.04, hw * 0.34);
      beaconBlue = new THREE.Mesh(trackGeo(createLightBarGeo(0.56, 0.11, 0.24)), blueMat);
      beaconBlue.userData.noMerge = true;
      beaconBlue.name = 'beaconBlue';
      beaconBlue.position.set(0.32, roofTop + 0.04, hw * 0.34);
      lod0Group.add(redStripe, cyanStrip, beaconRed, beaconBlue);
    }

    addVariantAccessories(
      lod0Group,
      variant,
      kind,
      width,
      length,
      beltTop * 0.72,
      roofTop,
      canopyZ,
      canopyLen,
      paintMat,
      darkTrim,
      brushedMetal,
      accentStripMat,
      trackGeo,
    );
  }

  // Subtle wet rain-beading shell overlay for bad weather
  const rainOverlay = new THREE.Mesh(
    trackGeo(createRoundedBarGeo(width * 0.94, height * 0.45, length * 0.76, 0.12, 1)),
    rainOverlayMat,
  );
  rainOverlay.position.set(0, height * 0.62, 0);
  rainOverlay.userData.noMerge = true;
  rainOverlay.renderOrder = 2;
  lod0Group.add(rainOverlay);

  // Wheels + dark rounded wheel wells + glowing rim rings
  const tireW =
    kind === 'bus' || kind === 'truck' || kind === 'firetruck' || kind === 'tow_rescue' || kind === 'sanitation_truck'
      ? 0.31
      : kind === 'motorbike'
        ? 0.18
        : 0.24;
  const { tireGeo, rimGeo, glowRingGeo } = buildWheelPartGeos(
    wheelRadius,
    tireW,
    variant.wheelStyle,
    10,
  );
  trackGeo(tireGeo);
  trackGeo(rimGeo);
  trackGeo(glowRingGeo);

  const wellGeo = trackGeo(
    new THREE.CylinderGeometry(
      wheelRadius + 0.065,
      wheelRadius + 0.065,
      tireW + 0.04,
      6,
      1,
      true,
      0,
      Math.PI,
    ),
  );
  // Orient half-cylinder axis along X (axle) with curved arch strictly over wheel top (+Y)
  wellGeo.rotateZ(Math.PI / 2);
  wellGeo.rotateX(-Math.PI / 2);

  const axleZList = getAxleZPositions(kind, length);
  if (kind === 'motorbike') {
    for (const wz of axleZList) {
      const wheel = new THREE.Mesh(tireGeo, tireMat);
      wheel.userData.noMerge = true;
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, wheelRadius, wz);
      const rim = new THREE.Mesh(rimGeo, brushedMetal);
      const glowRing = new THREE.Mesh(glowRingGeo, wheelRimGlowMat);
      wheel.add(rim, glowRing);
      lod0Group.add(wheel);
      wheels.push(wheel);
      wheelPositions.push(new THREE.Vector3(0, wheelRadius, wz));
    }
  } else {
    const wheelX = width * 0.445;
    for (const wz of axleZList) {
      for (const sx of [-1, 1]) {
        const wx = sx * wheelX;
        const well = new THREE.Mesh(wellGeo, tireMat);
        well.position.set(wx - sx * 0.04, wheelRadius + 0.01, wz);
        lod0Group.add(well);

        const wheel = new THREE.Mesh(tireGeo, tireMat);
        wheel.userData.noMerge = true;
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, wheelRadius, wz);
        const rim = new THREE.Mesh(rimGeo, brushedMetal);
        const glowRing = new THREE.Mesh(glowRingGeo, wheelRimGlowMat);
        wheel.add(rim, glowRing);
        lod0Group.add(wheel);
        wheels.push(wheel);
        wheelPositions.push(new THREE.Vector3(wx, wheelRadius, wz));
      }
    }
  }

  // Build simplified LOD 1 and LOD 2 silhouettes
  const { lod1Group, lod2Group } = buildLodProxies(
    kind,
    width,
    height,
    length,
    paintMat,
    glassMat,
    headlightMat,
    taillightMat,
    accentStripMat,
    trackGeo,
  );
  const triCounts: VehicleTriCounts = {
    lod0: countObjectTriangles(lod0Group),
    lod1: countObjectTriangles(lod1Group),
    lod2: countObjectTriangles(lod2Group),
  };

  if (opts.includeLodLevels) {
    lod1Group.visible = false;
    lod2Group.visible = false;
    group.add(lod1Group, lod2Group);
  }

  return {
    group,
    wheels,
    headlightMat,
    taillightMat,
    beaconRed,
    beaconBlue,
    waterTurret,
    towBoom,
    paintMat,
    accentStripMat,
    chargePortMat,
    wheelRimGlowMat,
    indicatorLeftMat,
    indicatorRightMat,
    underglowMat,
    rainOverlayMat,
    leftDoorPivot,
    rightDoorPivot,
    canopyPivot,
    rotors,
    lod0Group,
    lod1Group,
    lod2Group,
    triCounts,
    brandId,
    variantIndex,
    paintIndex,
    variantName: variant.name,
    paintName: paintSpec.name,
    doorOpenProgress: 0,
    tireMat,
    wheelTireGeo: tireGeo,
    wheelRimGeo: rimGeo,
    wheelGlowRingGeo: glowRingGeo,
    wheelPositions,
    width,
    height,
    length,
    wheelRadius,
    colorHex: baseColor,
    label,
  };
}

export function buildCompositeVehicleMesh(
  opts: VehicleBuildOptions,
): BuiltVehicleModel {
  const assembled = assembleVehicleModel(opts);

  // Merge static non-wheel body meshes per material to keep draw calls minimal
  if (assembled.lod0Group) {
    mergeStaticGroupMeshes(assembled.lod0Group, {
      trackGeo: opts.trackGeo,
    });
  }
  if (opts.includeLodLevels) {
    if (assembled.lod1Group) {
      mergeStaticGroupMeshes(assembled.lod1Group, { trackGeo: opts.trackGeo });
    }
    if (assembled.lod2Group) {
      mergeStaticGroupMeshes(assembled.lod2Group, { trackGeo: opts.trackGeo });
    }
  }

  return {
    group: assembled.group,
    wheels: assembled.wheels,
    headlightMat: assembled.headlightMat,
    taillightMat: assembled.taillightMat,
    beaconRed: assembled.beaconRed,
    beaconBlue: assembled.beaconBlue,
    waterTurret: assembled.waterTurret,
    towBoom: assembled.towBoom,
    paintMat: assembled.paintMat,
    accentStripMat: assembled.accentStripMat,
    chargePortMat: assembled.chargePortMat,
    wheelRimGlowMat: assembled.wheelRimGlowMat,
    indicatorLeftMat: assembled.indicatorLeftMat,
    indicatorRightMat: assembled.indicatorRightMat,
    underglowMat: assembled.underglowMat,
    rainOverlayMat: assembled.rainOverlayMat,
    leftDoorPivot: assembled.leftDoorPivot,
    rightDoorPivot: assembled.rightDoorPivot,
    canopyPivot: assembled.canopyPivot,
    rotors: assembled.rotors,
    lod0Group: assembled.lod0Group,
    lod1Group: assembled.lod1Group,
    lod2Group: assembled.lod2Group,
    triCounts: assembled.triCounts,
    brandId: assembled.brandId,
    variantIndex: assembled.variantIndex,
    paintIndex: assembled.paintIndex,
    variantName: assembled.variantName,
    paintName: assembled.paintName,
    doorOpenProgress: 0,
    width: assembled.width,
    height: assembled.height,
    length: assembled.length,
    wheelRadius: assembled.wheelRadius,
    colorHex: opts.colorHex,
    label: assembled.label,
  };
}

/**
 * Validates any built vehicle model against WorldScale.VEHICLE_DIMENSIONS and triangle budgets.
 */
export function auditVehicleScale(
  kind: VehicleModelKind,
  model: BuiltVehicleModel,
): VehicleScaleAuditResult {
  const dim = VEHICLE_DIMENSIONS[kind];
  const tol = VEHICLE_BALANCE.scaleAudit;
  const box = new THREE.Box3();
  const target = model.lod0Group ?? model.group;
  target.updateMatrixWorld(true);
  box.setFromObject(target);
  const size = new THREE.Vector3();
  box.getSize(size);

  const notes: string[] = [];
  const wDrift = Math.abs(size.x - dim.width) / dim.width;
  const hDrift = Math.abs(size.y - dim.height) / dim.height;
  const lDrift = Math.abs(size.z - dim.length) / dim.length;
  if (wDrift > tol.widthToleranceRatio) {
    notes.push(`Width drift ${(wDrift * 100).toFixed(0)}%`);
  }
  if (hDrift > tol.heightToleranceRatio) {
    notes.push(`Height drift ${(hDrift * 100).toFixed(0)}%`);
  }
  if (lDrift > tol.lengthToleranceRatio) {
    notes.push(`Length drift ${(lDrift * 100).toFixed(0)}%`);
  }
  if (box.min.y < tol.minGroundClearanceMeters || box.min.y > tol.maxGroundClearanceMeters) {
    notes.push(`Ground clearance ${box.min.y.toFixed(2)}m`);
  }

  const budget = VEHICLE_LOD_BUDGETS[kind];
  if (model.triCounts) {
    if (model.triCounts.lod0 > budget.lod0MaxTris) {
      notes.push(`LOD0 tris ${model.triCounts.lod0} > ${budget.lod0MaxTris}`);
    }
    if (model.triCounts.lod1 > budget.lod1MaxTris) {
      notes.push(`LOD1 tris ${model.triCounts.lod1} > ${budget.lod1MaxTris}`);
    }
    if (model.triCounts.lod2 > budget.lod2MaxTris) {
      notes.push(`LOD2 tris ${model.triCounts.lod2} > ${budget.lod2MaxTris}`);
    }
  }

  return {
    kind,
    passed: notes.length === 0,
    measuredWidth: Number(size.x.toFixed(2)),
    measuredHeight: Number(size.y.toFixed(2)),
    measuredLength: Number(size.z.toFixed(2)),
    targetWidth: dim.width,
    targetHeight: dim.height,
    targetLength: dim.length,
    minY: Number(box.min.y.toFixed(2)),
    notes,
  };
}

export interface DriverCockpitRig {
  cockpitGroup: THREE.Group;
  steeringWheel: THREE.Group;
  driverSeatLocal: THREE.Vector3;
}

export interface VehicleSeatPoseSpec {
  x: number;
  y: number;
  z: number;
  pose: 'drive' | 'rideBike' | 'sit';
}

export function getVehicleSeatPoseLocal(
  kind: VehicleModelKind,
  width: number,
  length: number,
  seatSideSign: 1 | -1 = 1,
): VehicleSeatPoseSpec {
  if (kind === 'motorbike' || kind === 'hover_scooter') {
    return { x: 0, y: 0.24, z: -0.18, pose: 'rideBike' };
  }
  if (kind === 'bus') {
    return {
      x: seatSideSign * width * 0.28,
      y: 0.98,
      z: length * 0.36,
      pose: seatSideSign === 1 ? 'drive' : 'sit',
    };
  }
  if (kind === 'truck' || kind === 'sanitation_truck') {
    return {
      x: seatSideSign * width * 0.24,
      y: 0.94,
      z: length * 0.32,
      pose: seatSideSign === 1 ? 'drive' : 'sit',
    };
  }
  if (kind === 'firetruck' || kind === 'tow_rescue') {
    return {
      x: seatSideSign * width * 0.25,
      y: kind === 'tow_rescue' ? 0.96 : 1.08,
      z: length * 0.32,
      pose: seatSideSign === 1 ? 'drive' : 'sit',
    };
  }
  if (kind === 'van' || kind === 'ambulance') {
    return {
      x: seatSideSign * width * 0.24,
      y: 0.56,
      z: length * 0.18,
      pose: seatSideSign === 1 ? 'drive' : 'sit',
    };
  }
  if (kind === 'suv' || kind === 'pickup') {
    return {
      x: seatSideSign * width * 0.24,
      y: 0.34,
      z: 0.02,
      pose: seatSideSign === 1 ? 'drive' : 'sit',
    };
  }
  if (kind === 'coupe') {
    return {
      x: seatSideSign * width * 0.23,
      y: 0.1,
      z: -0.1,
      pose: seatSideSign === 1 ? 'drive' : 'sit',
    };
  }
  return {
    x: seatSideSign * width * 0.23,
    y: 0.18,
    z: -0.06,
    pose: seatSideSign === 1 ? 'drive' : 'sit',
  };
}

/**
 * Modern 2030 curved dashboard, wide floating screen & glowing steering yoke
 * for first-person cockpit camera inside player-driven vehicles.
 */
export function attachDriverCockpitDetail(
  vehicleGroup: THREE.Group,
  kind: VehicleModelKind,
  width: number,
  height: number,
  length: number,
  materials: MaterialLibrary,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: <T extends THREE.Material>(mat: T) => T,
): DriverCockpitRig {
  const isBus = kind === 'bus';
  const isTruck = kind === 'truck' || kind === 'tow_rescue' || kind === 'sanitation_truck';
  const isVan = kind === 'van' || kind === 'ambulance';
  const isSuv = kind === 'suv' || kind === 'pickup';
  const isTwoWheel = kind === 'motorbike' || kind === 'hover_scooter';

  const seatX = isTwoWheel ? 0 : isBus ? width * 0.28 : width * 0.23;
  const seatY = isTwoWheel
    ? 0.96
    : isBus
      ? 1.72
      : isTruck
        ? 1.56
        : isVan
          ? 1.18
          : isSuv
            ? 1.06
            : 0.92;
  const seatZ = isTwoWheel
    ? -0.08
    : isBus
      ? length * 0.38
      : isTruck
        ? length * 0.3
        : isVan
          ? length * 0.16
          : 0.04;

  const cockpitGroup = new THREE.Group();
  cockpitGroup.name = 'DriverCockpit';
  cockpitGroup.visible = false;

  const dashMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1526,
      roughness: 0.36,
      metalness: 0.44,
      clearcoat: 0.6,
    }),
  );
  const screenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.55,
      roughness: 0.12,
    }),
  );

  const steeringWheel = new THREE.Group();
  if (isTwoWheel) {
    const hudVisor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 0.09)), screenMat);
    hudVisor.rotation.y = Math.PI;
    hudVisor.position.set(0, seatY + 0.06, 0.42);
    cockpitGroup.add(hudVisor);
    const steeringPivot = new THREE.Group();
    steeringPivot.position.set(0, seatY - 0.04, 0.38);
    steeringPivot.add(steeringWheel);
    cockpitGroup.add(steeringPivot);
    vehicleGroup.add(cockpitGroup);
    return {
      cockpitGroup,
      steeringWheel,
      driverSeatLocal: new THREE.Vector3(0, seatY + 0.14, seatZ),
    };
  }

  // Swept floating curved dashboard wing
  const dash = new THREE.Mesh(
    trackGeo(createRoundedBarGeo(width * 0.8, 0.2, 0.38, 0.06, 2)),
    dashMat,
  );
  dash.position.set(0, seatY - 0.14, seatZ + 0.56);
  cockpitGroup.add(dash);

  // Full-width floating glass screen
  const wideScreen = new THREE.Mesh(
    trackGeo(createRoundedBarGeo(width * 0.56, 0.14, 0.03, 0.01, 1)),
    screenMat,
  );
  wideScreen.position.set(0, seatY - 0.01, seatZ + 0.46);
  wideScreen.rotation.x = -0.18;
  cockpitGroup.add(wideScreen);

  // Slim A-pillar trims
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.56, 0.07));
  for (const sx of [-1, 1]) {
    const pil = new THREE.Mesh(pillarGeo, dashMat);
    pil.position.set(sx * width * 0.41, seatY + 0.18, seatZ + 0.6);
    pil.rotation.x = -0.35;
    cockpitGroup.add(pil);
  }

  // Glowing 2030 aero steering yoke
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(seatX, seatY - 0.06, seatZ + 0.36);
  steeringPivot.rotation.x = 0.45;
  cockpitGroup.add(steeringPivot);

  const yokeArc = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.16, 0.02, 8, 16, Math.PI * 1.32)),
    dashMat,
  );
  yokeArc.rotation.z = Math.PI * 0.84;
  const glowStrip = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.145, 0.008, 6, 14, Math.PI * 1.15)),
    screenMat,
  );
  glowStrip.rotation.z = Math.PI * 0.92;
  const hub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10)),
    materials.brushedAluminum,
  );
  hub.rotation.x = Math.PI / 2;
  const spoke = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.028, 0.02)),
    materials.darkSteel,
  );
  steeringWheel.add(yokeArc, glowStrip, hub, spoke);
  steeringPivot.add(steeringWheel);

  vehicleGroup.add(cockpitGroup);

  return {
    cockpitGroup,
    steeringWheel,
    driverSeatLocal: new THREE.Vector3(
      seatX,
      Math.min(height - 0.3, seatY + 0.14),
      seatZ - 0.04,
    ),
  };
}

function bakeGroupToInstanceParts(
  root: THREE.Group,
  kind: VehicleModelKind,
  paintMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): VehicleInstancePart[] {
  root.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    {
      material: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      useInstancePaint: boolean;
      geos: THREE.BufferGeometry[];
    }
  >();

  const fixedLivery =
    kind === 'police' ||
    kind === 'killa_security' ||
    kind === 'ambulance' ||
    kind === 'firetruck' ||
    kind === 'tow_rescue' ||
    kind === 'taxi' ||
    kind === 'delivery_pod' ||
    kind === 'sanitation_truck' ||
    kind === 'street_cleaner';

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (Array.isArray(mesh.material) || !mesh.material) return;
    const mat = mesh.material;
    const g = normalizeForMerge(mesh.geometry);
    g.applyMatrix4(mesh.matrixWorld);

    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        useInstancePaint: mat === paintMat && !fixedLivery,
        geos: [],
      };
      buckets.set(key, bucket);
    }
    bucket.geos.push(g);
  });

  const parts: VehicleInstancePart[] = [];
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    trackGeo(merged);
    if (b.material === paintMat) {
      trackMat(b.material);
    }
    parts.push({
      geometry: merged,
      material: b.material,
      castShadow: b.castShadow,
      receiveShadow: b.receiveShadow,
      useInstancePaint: b.useInstancePaint,
    });
  }
  return parts;
}

export function buildVehicleInstanceTemplate(
  kind: VehicleModelKind,
  materials: MaterialLibrary,
  sharedMats: {
    tireMat: THREE.Material;
    headlightMat: THREE.MeshStandardMaterial;
    taillightMat: THREE.MeshStandardMaterial;
    cargoBoxMat: THREE.Material;
    emergencyRedMat: THREE.Material;
    emergencyBlueMat: THREE.Material;
  },
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: <T extends THREE.Material>(mat: T) => T,
  variantIndex?: number,
): VehicleInstanceTemplate {
  const tempGeos: THREE.BufferGeometry[] = [];
  const tempMats: THREE.Material[] = [];

  const fixedLivery =
    kind === 'police' ||
    kind === 'killa_security' ||
    kind === 'ambulance' ||
    kind === 'firetruck' ||
    kind === 'tow_rescue' ||
    kind === 'taxi' ||
    kind === 'delivery_pod' ||
    kind === 'sanitation_truck' ||
    kind === 'street_cleaner';

  const assembled = assembleVehicleModel({
    kind,
    colorHex: 0xffffff,
    materials,
    variantIndex,
    includeLodLevels: false,
    trackGeo: (g) => {
      tempGeos.push(g);
      return g;
    },
    trackMat: (m) => {
      tempMats.push(m);
      return m;
    },
    sharedTireMat: sharedMats.tireMat,
    sharedHeadlightMat: sharedMats.headlightMat,
    sharedTaillightMat: sharedMats.taillightMat,
    sharedEmergencyRedMat: sharedMats.emergencyRedMat,
    sharedEmergencyBlueMat: sharedMats.emergencyBlueMat,
    forceWhitePaint: !fixedLivery,
  });

  // Remove live rotating wheel meshes before merging static body
  for (const w of assembled.wheels) {
    w.parent?.remove(w);
  }

  const lod0Parts = bakeGroupToInstanceParts(
    assembled.lod0Group ?? assembled.group,
    kind,
    assembled.paintMat,
    trackGeo,
    trackMat,
  );
  const lod1Parts = assembled.lod1Group
    ? bakeGroupToInstanceParts(assembled.lod1Group, kind, assembled.paintMat, trackGeo, trackMat)
    : lod0Parts;
  const lod2Parts = assembled.lod2Group
    ? bakeGroupToInstanceParts(assembled.lod2Group, kind, assembled.paintMat, trackGeo, trackMat)
    : lod1Parts;

  // Oriented wheel geometries (rotated Z = PI/2 so instance applies spin around X)
  const wheelTireGeo = assembled.wheelTireGeo.clone();
  wheelTireGeo.rotateZ(Math.PI / 2);
  wheelTireGeo.computeBoundingBox();
  wheelTireGeo.computeBoundingSphere();
  trackGeo(wheelTireGeo);

  const rimMerged = mergeGeometries(
    [normalizeForMerge(assembled.wheelRimGeo), normalizeForMerge(assembled.wheelGlowRingGeo)],
    false,
  );
  const wheelRimGeo = rimMerged ?? assembled.wheelRimGeo.clone();
  wheelRimGeo.rotateZ(Math.PI / 2);
  wheelRimGeo.computeBoundingBox();
  wheelRimGeo.computeBoundingSphere();
  trackGeo(wheelRimGeo);

  // Track any per-template accent/glow materials that ended up referenced by instanced parts
  const referencedMats = new Set<THREE.Material>();
  for (const list of [lod0Parts, lod1Parts, lod2Parts]) {
    for (const p of list) referencedMats.add(p.material);
  }
  for (const m of tempMats) {
    if (referencedMats.has(m)) {
      trackMat(m);
    } else if (m !== assembled.paintMat) {
      m.dispose();
    }
  }
  for (const g of tempGeos) g.dispose();

  return {
    kind,
    parts: lod0Parts,
    lod1Parts,
    lod2Parts,
    wheelTireGeo,
    wheelRimGeo,
    wheelPositions: assembled.wheelPositions,
    tireMat: sharedMats.tireMat,
    rimMat: materials.brushedAluminum,
    width: assembled.width,
    height: assembled.height,
    length: assembled.length,
    wheelRadius: assembled.wheelRadius,
    label: assembled.label,
    triCounts: assembled.triCounts ?? { lod0: 0, lod1: 0, lod2: 0 },
  };
}
