import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { TransitAudioEmitter } from '../transit/TransitTypes';
import { MERIDIAN_PALETTE } from '../world/MeridianTheme';
import { NightGlowPool } from '../world/NightGlowPool';
import { generateNpcAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidRig } from '../npc/HumanoidRig';

import {
  createLightBarGeo,
  createLoftedHullGeo,
  createRoundedBarGeo,
  createSideProfileExtrude,
  getSharedVehiclePaintGradientTex,
  normalizeForMerge,
} from '../world/VehicleGeometryHelpers';
import { VEHICLE_BALANCE, VEHICLE_PAINTS } from '../world/VehicleDesignConfig';

export type SkyVehicleKind =
  | 'aero_taxi'
  | 'aero_coupe'
  | 'cargo_carrier'
  | 'sky_bus'
  | 'vtol_jet';

export const ALL_SKY_VEHICLE_KINDS: readonly SkyVehicleKind[] = [
  'aero_taxi',
  'aero_coupe',
  'cargo_carrier',
  'sky_bus',
  'vtol_jet',
];

type SkyAltitudeLayer = 'low' | 'mid' | 'high';
type SkyFlightPhase = 'cruise' | 'approach_pad' | 'pad_dwell' | 'takeoff_pad';

interface SkyLaneDef {
  id: string;
  layer: SkyAltitudeLayer;
  altitude: number;
  waypoints: THREE.Vector3[];
  cumulativeDist: number[];
  totalLength: number;
  cruiseSpeed: number;
  markerColor: number;
}

interface RooftopLandingPad {
  id: string;
  position: THREE.Vector3;
  entryLaneIdx: number;
  occupiedById: string | null;
}

interface FlyingVehicleSlot {
  id: string;
  kind: SkyVehicleKind;
  laneIdx: number;
  s: number;
  speed: number;
  maxSpeed: number;
  phase: SkyFlightPhase;
  phaseTimer: number;
  targetPadIdx: number;
  rejoinS: number;
  position: THREE.Vector3;
  startPos: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  hullColor: THREE.Color;
  glowColor: THREE.Color;
  bobPhase: number;
  cooldownLanding: number;
  bounceOffset: THREE.Vector3;
  bounceVel: THREE.Vector3;
  bounceRoll: number;
  bounceRollVel: number;
  bouncePitch: number;
  bouncePitchVel: number;
  bounceCooldown: number;
  collisionRadius: number;
}

interface AdAirshipSlot {
  id: string;
  group: THREE.Group;
  beaconMat: THREE.MeshBasicMaterial;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  speed: number;
  phase: number;
  position: THREE.Vector3;
  yaw: number;
}

const MAX_FLYING_POOL = 24;

const _posA = new THREE.Vector3();
const _dirA = new THREE.Vector3();
const _bounceDelta = new THREE.Vector3();
const _bounceResultDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _fanLocalQuat = new THREE.Quaternion();
const _fanWorldQuat = new THREE.Quaternion();
const _fanScaleVec = new THREE.Vector3(1, 1, 1);
const _fanPos = new THREE.Vector3();
const _fanMat = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere();

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Assigns uniform vertex colors to a geometry before merging so a single
 * InstancedMesh carries painted hull panels, dark tinted glass, and dark trim.
 */
function bakeVertexColor(
  geo: THREE.BufferGeometry,
  hex: number,
): THREE.BufferGeometry {
  const g = normalizeForMerge(geo);
  const count = g.getAttribute('position').count;
  const col = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function makeLaneLoop(
  id: string,
  layer: SkyAltitudeLayer,
  altitude: number,
  pts: [number, number][],
  cruiseSpeed: number,
  markerColor: number,
): SkyLaneDef {
  const waypoints = pts.map(([x, z]) => new THREE.Vector3(x, altitude, z));
  const cumulativeDist: number[] = [0];
  let total = 0;
  for (let i = 0; i < waypoints.length; i++) {
    const a = waypoints[i];
    const b = waypoints[(i + 1) % waypoints.length];
    total += a.distanceTo(b);
    cumulativeDist.push(total);
  }
  return {
    id,
    layer,
    altitude,
    waypoints,
    cumulativeDist,
    totalLength: Math.max(1, total),
    cruiseSpeed,
    markerColor,
  };
}

function sampleLaneLoop(
  lane: SkyLaneDef,
  s: number,
  outPos: THREE.Vector3,
  outDir: THREE.Vector3,
): void {
  const len = lane.totalLength;
  const wrapped = ((s % len) + len) % len;
  const pts = lane.waypoints;
  const dists = lane.cumulativeDist;
  let seg = 0;
  for (let i = 0; i < pts.length; i++) {
    if (wrapped >= dists[i] && wrapped <= dists[i + 1]) {
      seg = i;
      break;
    }
  }
  const a = pts[seg];
  const b = pts[(seg + 1) % pts.length];
  const segLen = Math.max(0.01, dists[seg + 1] - dists[seg]);
  const t = (wrapped - dists[seg]) / segLen;
  outPos.lerpVectors(a, b, t);
  outDir.subVectors(b, a).normalize();
}

interface SkyModelTemplate {
  hullGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
  fanBladeGeo: THREE.BufferGeometry;
  fanPositions: THREE.Vector3[];
  fanScale: number;
}

function buildSkyVehicleTemplate(kind: SkyVehicleKind): SkyModelTemplate {
  const hullParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const fanPositions: THREE.Vector3[] = [];
  let fanScale = 1.0;

  const pushHull = (
    geo: THREE.BufferGeometry,
    colorHex: number,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const g = bakeVertexColor(geo, colorHex);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(px, py, pz);
    hullParts.push(g);
    geo.dispose();
  };

  const pushGlass = (
    geo: THREE.BufferGeometry,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const g = normalizeForMerge(geo);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(px, py, pz);
    glassParts.push(g);
    geo.dispose();
  };

  const pushGlow = (
    geo: THREE.BufferGeometry,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const g = normalizeForMerge(geo);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(px, py, pz);
    glowParts.push(g);
    geo.dispose();
  };

  const pushPilotBust = (px: number, py: number, pz: number, suitHex = 0x1e293b) => {
    pushHull(new THREE.CapsuleGeometry(0.14, 0.16, 4, 6), suitHex, px, py + 0.04, pz);
    pushHull(new THREE.SphereGeometry(0.125, 8, 6), 0xe2e8f0, px, py + 0.28, pz + 0.01);
  };

  const pushFanPod = (px: number, py: number, pz: number, radius: number, shroudHex = 0x1c2432) => {
    // Sleek torus thruster shroud + glowing inner ring + rotor anchor
    pushHull(new THREE.TorusGeometry(radius, radius * 0.22, 6, 12), shroudHex, px, py, pz, Math.PI / 2);
    pushGlow(new THREE.TorusGeometry(radius * 0.84, radius * 0.08, 4, 12), px, py - 0.04, pz, Math.PI / 2);
    fanPositions.push(new THREE.Vector3(px, py - 0.02, pz));
  };

  if (kind === 'aero_taxi' || kind === 'aero_coupe') {
    const isTaxi = kind === 'aero_taxi';
    const len = isTaxi ? 4.5 : 4.35;
    const wid = isTaxi ? 1.92 : 1.88;
    const hl = len * 0.5;
    fanScale = 0.92;

    // Smooth lofted aerodynamic airframe (tapered teardrop fuselage)
    pushHull(
      createLoftedHullGeo(
        [
          { z: -hl * 0.98, halfW: wid * 0.26, bottomY: -0.08, topY: 0.22, chineRatio: 0.55 },
          { z: -hl * 0.55, halfW: wid * 0.44, bottomY: -0.22, topY: 0.34, chineRatio: 0.68 },
          { z: 0.0, halfW: wid * 0.48, bottomY: -0.26, topY: 0.36, chineRatio: 0.72 },
          { z: hl * 0.52, halfW: wid * 0.42, bottomY: -0.2, topY: 0.28, chineRatio: 0.64 },
          { z: hl * 1.0, halfW: wid * 0.19, bottomY: -0.06, topY: 0.1, chineRatio: 0.5 },
        ],
        10,
      ),
      0xffffff,
    );

    // Swept panoramic glass canopy bubble
    pushGlass(
      createLoftedHullGeo(
        [
          { z: -1.12, halfW: wid * 0.26, bottomY: 0.26, topY: 0.48, chineRatio: 0.78 },
          { z: -0.35, halfW: wid * 0.38, bottomY: 0.28, topY: 0.72, chineRatio: 0.85 },
          { z: 0.45, halfW: wid * 0.36, bottomY: 0.26, topY: 0.68, chineRatio: 0.82 },
          { z: 1.25, halfW: wid * 0.22, bottomY: 0.18, topY: 0.3, chineRatio: 0.7 },
        ],
        10,
      ),
    );

    // Visible floating seat + pilot inside glass bubble
    pushHull(createRoundedBarGeo(0.46, 0.22, 0.56, 0.04, 1), 0x1e293b, 0, 0.18, -0.02);
    pushPilotBust(0, 0.22, 0.04, isTaxi ? 0x0f172a : 0x334155);

    // Short swept aero winglets flanking rear flanks
    const wingletShape = createSideProfileExtrude(
      [
        [-0.45, 0],
        [0.45, 0],
        [-0.1, 0.52],
        [-0.58, 0.56],
      ],
      0.08,
      { bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 3 },
    );
    for (const sx of [-1, 1]) {
      pushHull(
        wingletShape.clone(),
        0x262c38,
        sx * (wid * 0.52),
        0.16,
        -hl * 0.62,
        0,
        0,
        -sx * 0.36,
      );
    }
    wingletShape.dispose();

    // 4 sleek recessed ducted fan pods (with animated inner blades)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (wid * 0.54);
        const pz = sz * (len * 0.3);
        pushHull(createRoundedBarGeo(0.32, 0.1, 0.2, 0.03, 1), 0x262c38, sx * (wid * 0.42), -0.06, pz);
        pushFanPod(px, -0.06, pz, 0.31);
      }
    }

    // Full-width nose & tail light bars + side accent strips
    pushGlow(createLightBarGeo(wid * 0.56, 0.055, 0.06), 0, 0.04, hl * 0.96);
    pushGlow(createLightBarGeo(wid * 0.54, 0.06, 0.06), 0, 0.08, -hl * 0.94);
    for (const sx of [-1, 1]) {
      pushGlow(createLightBarGeo(0.03, 0.035, len * 0.56), sx * (wid * 0.46), 0.04, 0.02);
    }
    // Taxi glowing halo ring on roof
    if (isTaxi) {
      pushGlow(new THREE.TorusGeometry(0.36, 0.035, 6, 14), 0, 0.78, 0.05, Math.PI / 2);
    }
  } else if (kind === 'cargo_carrier') {
    // Sleek 2030 twin-hull autonomous hover freighter
    fanScale = 1.45;
    pushHull(
      createLoftedHullGeo(
        [
          { z: -3.2, halfW: 0.95, bottomY: -0.35, topY: 0.78, chineRatio: 0.78 },
          { z: -1.8, halfW: 1.28, bottomY: -0.45, topY: 0.96, chineRatio: 0.84 },
          { z: 1.2, halfW: 1.24, bottomY: -0.44, topY: 0.92, chineRatio: 0.82 },
          { z: 2.8, halfW: 1.0, bottomY: -0.32, topY: 0.52, chineRatio: 0.7 },
          { z: 3.45, halfW: 0.52, bottomY: -0.14, topY: 0.16, chineRatio: 0.55 },
        ],
        10,
      ),
      0xffffff,
    );
    pushGlass(
      createLoftedHullGeo(
        [
          { z: 1.35, halfW: 0.95, bottomY: 0.25, topY: 0.84, chineRatio: 0.8 },
          { z: 2.45, halfW: 0.86, bottomY: 0.2, topY: 0.62, chineRatio: 0.74 },
          { z: 3.05, halfW: 0.56, bottomY: 0.12, topY: 0.32, chineRatio: 0.6 },
        ],
        8,
      ),
    );
    pushPilotBust(0.32, 0.28, 2.15, 0x0f172a);
    // Outrigger heavy thruster booms + 4 ring fans
    for (const sx of [-1, 1]) {
      pushHull(createRoundedBarGeo(0.34, 0.22, 4.4, 0.06, 1), 0x262c38, sx * 1.48, -0.22, -0.1);
      pushGlow(createLightBarGeo(0.06, 0.05, 4.1), sx * 1.66, -0.2, -0.1);
      for (const sz of [-1.85, 1.55]) {
        pushFanPod(sx * 1.58, -0.34, sz, 0.48);
      }
    }
    pushGlow(createLightBarGeo(1.38, 0.08, 0.07), 0, 0.02, 3.4);
    pushGlow(createLightBarGeo(1.62, 0.09, 0.07), 0, 0.2, -3.18);
  } else if (kind === 'sky_bus') {
    // Sleek glass-pod 2030 Air Bus with panoramic canopy & glowing ring thrusters
    fanScale = 1.55;
    pushHull(
      createLoftedHullGeo(
        [
          { z: -4.8, halfW: 0.72, bottomY: -0.45, topY: 0.48, chineRatio: 0.7 },
          { z: -3.2, halfW: 1.24, bottomY: -0.72, topY: 0.58, chineRatio: 0.85 },
          { z: 3.2, halfW: 1.24, bottomY: -0.72, topY: 0.58, chineRatio: 0.85 },
          { z: 4.8, halfW: 0.7, bottomY: -0.42, topY: 0.44, chineRatio: 0.68 },
        ],
        10,
      ),
      0xffffff,
    );
    // Upper floating roof shell
    pushHull(
      createRoundedBarGeo(2.18, 0.24, 8.6, 0.1, 2),
      0xdce5f2,
      0,
      0.92,
      0,
    );
    // Wrap-around glass pod midsection
    pushGlass(
      createLoftedHullGeo(
        [
          { z: -4.55, halfW: 0.64, bottomY: 0.06, topY: 0.86, chineRatio: 0.82 },
          { z: -3.0, halfW: 1.18, bottomY: 0.1, topY: 0.92, chineRatio: 0.9 },
          { z: 3.0, halfW: 1.18, bottomY: 0.1, topY: 0.92, chineRatio: 0.9 },
          { z: 4.55, halfW: 0.62, bottomY: 0.06, topY: 0.82, chineRatio: 0.8 },
        ],
        10,
      ),
    );
    pushPilotBust(0.45, 0.36, 3.65, 0x0369a1);
    pushPilotBust(-0.48, 0.36, 1.1, 0x334155);
    pushPilotBust(0.48, 0.36, -1.2, 0x475569);

    // 4 large ring thrusters along flanks
    for (const sx of [-1, 1]) {
      pushHull(createRoundedBarGeo(0.28, 0.2, 6.8, 0.06, 1), 0x1e2530, sx * 1.32, -0.46, 0);
      for (const sz of [-2.6, 2.6]) {
        pushFanPod(sx * 1.56, -0.5, sz, 0.54);
      }
      pushGlow(createLightBarGeo(0.05, 0.055, 7.6), sx * 1.24, -0.02, 0);
    }
    pushGlow(createLightBarGeo(1.42, 0.09, 0.07), 0, 0.88, 4.38);
    pushGlow(createLightBarGeo(1.48, 0.09, 0.07), 0, 0.04, -4.78);
  } else {
    // vtol_jet: sleek stealth delta-wing 2030 VTOL interceptor
    fanScale = 1.0;
    pushHull(
      createLoftedHullGeo(
        [
          { z: -3.6, halfW: 0.42, bottomY: -0.2, topY: 0.26, chineRatio: 0.65 },
          { z: -1.6, halfW: 0.78, bottomY: -0.32, topY: 0.34, chineRatio: 0.74 },
          { z: 1.4, halfW: 0.72, bottomY: -0.28, topY: 0.3, chineRatio: 0.7 },
          { z: 3.4, halfW: 0.42, bottomY: -0.16, topY: 0.14, chineRatio: 0.58 },
          { z: 4.9, halfW: 0.08, bottomY: -0.04, topY: 0.04, chineRatio: 0.5 },
        ],
        10,
      ),
      0xffffff,
    );
    pushGlass(
      createLoftedHullGeo(
        [
          { z: 0.45, halfW: 0.38, bottomY: 0.22, topY: 0.56, chineRatio: 0.8 },
          { z: 1.55, halfW: 0.42, bottomY: 0.22, topY: 0.62, chineRatio: 0.82 },
          { z: 2.65, halfW: 0.24, bottomY: 0.14, topY: 0.28, chineRatio: 0.65 },
        ],
        8,
      ),
    );
    pushPilotBust(0, 0.24, 1.5, 0x0b1526);

    // Swept delta wings + twin angled tail fins
    const wingGeo = createSideProfileExtrude(
      [
        [-1.85, 0],
        [1.1, 0],
        [-0.3, 0.1],
        [-1.85, 0.08],
      ],
      6.4,
      { bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 3 },
    );
    wingGeo.scale(1, 0.45, 0.85);
    pushHull(wingGeo, 0xd4deec, 0, -0.02, -0.55);

    const finGeo = createSideProfileExtrude(
      [
        [-0.75, 0],
        [0.42, 0],
        [-0.18, 1.05],
        [-0.72, 1.02],
      ],
      0.1,
      { bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 3 },
    );
    for (const sx of [-1, 1]) {
      pushHull(finGeo.clone(), 0xffffff, sx * 0.66, 0.28, -2.85, 0, 0, -sx * 0.34);
      pushGlow(new THREE.TorusGeometry(0.24, 0.055, 6, 12), sx * 0.42, 0.0, -3.55);
      pushFanPod(sx * 1.65, -0.08, -0.55, 0.36);
    }
    finGeo.dispose();
    pushGlow(createLightBarGeo(5.8, 0.045, 0.07), 0, 0.04, -0.45);
  }

  // Spinning cross-blade fan geometry (reused across all rotors via 1 instanced draw call)
  const b1 = normalizeForMerge(new THREE.BoxGeometry(0.56, 0.025, 0.09));
  const b2 = normalizeForMerge(new THREE.BoxGeometry(0.09, 0.025, 0.56));
  const hub = normalizeForMerge(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8));
  const fanBladeGeo = mergeGeometries([b1, b2, hub], false) ?? new THREE.BoxGeometry(0.5, 0.03, 0.1);
  b1.dispose();
  b2.dispose();
  hub.dispose();

  const hullGeo = mergeGeometries(hullParts, false) ?? new THREE.BoxGeometry(2, 1, 4);
  const glowGeo = mergeGeometries(glowParts, false) ?? new THREE.BoxGeometry(1, 0.2, 1);
  const glassGeo = mergeGeometries(glassParts, false) ?? new THREE.BoxGeometry(1, 0.3, 1);
  for (const g of hullParts) g.dispose();
  for (const g of glowParts) g.dispose();
  for (const g of glassParts) g.dispose();
  hullGeo.computeBoundingBox();
  hullGeo.computeBoundingSphere();
  glowGeo.computeBoundingBox();
  glowGeo.computeBoundingSphere();
  glassGeo.computeBoundingBox();
  glassGeo.computeBoundingSphere();
  fanBladeGeo.computeBoundingBox();
  fanBladeGeo.computeBoundingSphere();
  return { hullGeo, glowGeo, glassGeo, fanBladeGeo, fanPositions, fanScale };
}

/**
 * Builds a single standalone flying vehicle mesh group for the Developer Vehicle Showroom.
 */
export function buildSkyVehicleShowcaseMesh(
  kind: SkyVehicleKind,
  paintHex = VEHICLE_PAINTS[0].hex,
  glowHex = 0x38bdf8,
): {
  group: THREE.Group;
  rotors: THREE.Object3D[];
  glowMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const tpl = buildSkyVehicleTemplate(kind);
  const group = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    map: getSharedVehiclePaintGradientTex(),
    vertexColors: true,
    roughness: 0.2,
    metalness: 0.56,
    clearcoat: 0.94,
    clearcoatRoughness: 0.12,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1d33,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fanMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.3,
  });

  const hull = new THREE.Mesh(tpl.hullGeo, hullMat);
  const glow = new THREE.Mesh(tpl.glowGeo, glowMat);
  const glass = new THREE.Mesh(tpl.glassGeo, glassMat);
  group.add(hull, glow, glass);

  const rotors: THREE.Object3D[] = [];
  for (const fp of tpl.fanPositions) {
    const r = new THREE.Mesh(tpl.fanBladeGeo, fanMat);
    r.position.copy(fp);
    r.scale.setScalar(tpl.fanScale);
    group.add(r);
    rotors.push(r);
  }

  return {
    group,
    rotors,
    glowMat,
    dispose: () => {
      tpl.hullGeo.dispose();
      tpl.glowGeo.dispose();
      tpl.glassGeo.dispose();
      tpl.fanBladeGeo.dispose();
      hullMat.dispose();
      glowMat.dispose();
      glassMat.dispose();
      fanMat.dispose();
    },
  };
}

/**
 * Organized Multi-Altitude Sky-Lanes, Flying Vehicles, VTOLs & Holographic Ad Airships.
 * Uses instanced batches + pooled slots for 40-60 FPS desktop / 30+ FPS Android.
 */
export class SkyTrafficSystem {
  public readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly lanes: SkyLaneDef[] = [];
  private readonly pads: RooftopLandingPad[] = [];
  private readonly slots: FlyingVehicleSlot[] = [];
  private readonly airships: AdAirshipSlot[] = [];

  private readonly kindBatches = new Map<
    SkyVehicleKind,
    {
      hullInst: THREE.InstancedMesh;
      glowInst: THREE.InstancedMesh;
      glassInst: THREE.InstancedMesh;
      fanInst: THREE.InstancedMesh;
      fanPositions: THREE.Vector3[];
      fanScale: number;
      count: number;
      fanCount: number;
    }
  >();
  private skyGlowMat: THREE.MeshBasicMaterial | null = null;
  private readonly padPilotRigs: HumanoidRig[] = [];
  private readonly assetPool: CharacterAssetPool;
  private readonly ownsAssetPool: boolean;
  private laneGlowMat: THREE.MeshBasicMaterial | null = null;
  private maxActiveFlyers = MAX_FLYING_POOL;
  private elapsed = 0;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixSkyTraffic';
    scene.add(this.root);
    this.ownsAssetPool = !sharedAssetPool;
    this.assetPool = sharedAssetPool ?? new CharacterAssetPool();

    this.initSkyLanesAndPads();
    this.buildSkyLaneMarkers();
    this.buildVehicleBatchesAndPool();
    this.buildAdAirships();
    this.buildPadPilots();
  }

  private buildPadPilots(): void {
    for (let i = 0; i < 4; i++) {
      const app = generateNpcAppearance(`sky-pad-pilot-${i}`, { role: 'commuter' });
      const rig = new HumanoidRig(
        this.assetPool,
        {
          ...app,
          clothingCategory: 'sportswear',
          shirtColor: 0xe0f2fe,
          jacketColor: 0x0f172a,
          pantsColor: 0x0f172a,
          hasOuterLayer: true,
          accessories: ['sunglasses'],
        },
        false,
      );
      rig.setCharacterQuality('medium');
      rig.setOutlinesActive(false);
      rig.setShadowCasting(false);
      rig.root.visible = false;
      this.root.add(rig.root);
      this.padPilotRigs.push(rig);
    }
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private initSkyLanesAndPads(): void {
    // 0: LOW Central Inner Loop (y = 28m, clockwise)
    this.lanes.push(
      makeLaneLoop(
        'sky-low-inner',
        'low',
        28,
        [
          [-118, -118],
          [118, -118],
          [118, 118],
          [-118, 118],
        ],
        19.5,
        MERIDIAN_PALETTE.neonCyan,
      ),
    );
    // 1: LOW Cross-City Boulevard Sky-Corridor (y = 33m, counter-clockwise)
    this.lanes.push(
      makeLaneLoop(
        'sky-low-cross',
        'low',
        33,
        [
          [-230, 0],
          [-16, -210],
          [220, 0],
          [16, 210],
        ],
        21.0,
        MERIDIAN_PALETTE.neonCyan,
      ),
    );
    // 2: MID Meridian Arterial Loop (y = 54m)
    this.lanes.push(
      makeLaneLoop(
        'sky-mid-arterial',
        'mid',
        54,
        [
          [-225, -225],
          [225, -225],
          [225, 225],
          [-225, 225],
        ],
        27.0,
        MERIDIAN_PALETTE.neonMagenta,
      ),
    );
    // 3: HIGH Express Metro-Regional Corridor (y = 82m)
    this.lanes.push(
      makeLaneLoop(
        'sky-high-express',
        'high',
        82,
        [
          [-920, -240],
          [-180, -320],
          [560, -220],
          [820, 160],
          [140, 560],
          [-560, 480],
        ],
        38.0,
        MERIDIAN_PALETTE.neonElectricBlue,
      ),
    );

    // Rooftop landing & takeoff pads matching real Meridian skyscrapers & Airport
    this.pads.push(
      { id: 'pad-hospital', position: new THREE.Vector3(158, 18.6, -148), entryLaneIdx: 0, occupiedById: null },
      { id: 'pad-airport', position: new THREE.Vector3(105, 0.55, 495), entryLaneIdx: 3, occupiedById: null },
      { id: 'pad-apex', position: new THREE.Vector3(-150, 61.5, -155), entryLaneIdx: 2, occupiedById: null },
      { id: 'pad-financial', position: new THREE.Vector3(175, 52.5, -180), entryLaneIdx: 2, occupiedById: null },
      { id: 'pad-easthub', position: new THREE.Vector3(195, 44.5, -80), entryLaneIdx: 1, occupiedById: null },
      { id: 'pad-midtown', position: new THREE.Vector3(18, 22.0, -142), entryLaneIdx: 0, occupiedById: null },
    );
  }

  private buildSkyLaneMarkers(): void {
    // 2030 visual direction: flying cars travel along clean, invisible sky lanes
    // between buildings at staggered altitudes without floating metal lane brackets.
    this.laneGlowMat = null;
  }

  private buildVehicleBatchesAndPool(): void {
    const hullMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: getSharedVehiclePaintGradientTex(),
        vertexColors: true,
        roughness: 0.2,
        metalness: 0.56,
        clearcoat: 0.94,
        clearcoatRoughness: 0.12,
      }),
    );
    const glowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );
    this.skyGlowMat = glowMat;
    const fanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.72,
        roughness: 0.3,
      }),
    );

    const fleetSpecs: {
      kind: SkyVehicleKind;
      laneIdx: number;
      sFrac: number;
      hullHex: number;
      glowHex: number;
      speedMul: number;
    }[] = [
      // Low urban sky-lane (sleek glowing flying cars)
      { kind: 'aero_taxi', laneIdx: 0, sFrac: 0.04, hullHex: 0xf59e0b, glowHex: 0x00f0ff, speedMul: 1.0 },
      { kind: 'aero_coupe', laneIdx: 0, sFrac: 0.21, hullHex: 0xeef4fc, glowHex: 0x38bdf8, speedMul: 1.12 },
      { kind: 'aero_coupe', laneIdx: 0, sFrac: 0.37, hullHex: 0x0f172a, glowHex: 0xff2ec4, speedMul: 1.06 },
      { kind: 'aero_taxi', laneIdx: 0, sFrac: 0.54, hullHex: 0xea9a08, glowHex: 0x00f0ff, speedMul: 1.0 },
      { kind: 'aero_coupe', laneIdx: 0, sFrac: 0.72, hullHex: 0xdbeafe, glowHex: 0x67e8f9, speedMul: 1.1 },
      { kind: 'aero_coupe', laneIdx: 0, sFrac: 0.89, hullHex: 0x1e293b, glowHex: 0x38bdf8, speedMul: 1.05 },
      // Mid-low corridor
      { kind: 'aero_coupe', laneIdx: 1, sFrac: 0.06, hullHex: 0x2563ff, glowHex: 0x00f0ff, speedMul: 1.1 },
      { kind: 'aero_coupe', laneIdx: 1, sFrac: 0.24, hullHex: 0xf8fafc, glowHex: 0x7dd3fc, speedMul: 1.14 },
      { kind: 'aero_taxi', laneIdx: 1, sFrac: 0.41, hullHex: 0xf59e0b, glowHex: 0x00f0ff, speedMul: 1.02 },
      { kind: 'sky_bus', laneIdx: 1, sFrac: 0.56, hullHex: 0xdce5f2, glowHex: 0x00f0ff, speedMul: 0.84 },
      { kind: 'aero_coupe', laneIdx: 1, sFrac: 0.71, hullHex: 0x0f172a, glowHex: 0x818cf8, speedMul: 1.08 },
      { kind: 'cargo_carrier', laneIdx: 1, sFrac: 0.86, hullHex: 0x1e293b, glowHex: 0xff7b00, speedMul: 0.8 },
      // Mid-high corridor
      { kind: 'aero_coupe', laneIdx: 2, sFrac: 0.05, hullHex: 0xe61c38, glowHex: 0xff2ec4, speedMul: 1.08 },
      { kind: 'aero_coupe', laneIdx: 2, sFrac: 0.22, hullHex: 0xe2e8f0, glowHex: 0x38bdf8, speedMul: 1.15 },
      { kind: 'aero_taxi', laneIdx: 2, sFrac: 0.39, hullHex: 0xf59e0b, glowHex: 0x00f0ff, speedMul: 1.0 },
      { kind: 'aero_coupe', laneIdx: 2, sFrac: 0.55, hullHex: 0x1e3a8a, glowHex: 0x67e8f9, speedMul: 1.12 },
      { kind: 'cargo_carrier', laneIdx: 2, sFrac: 0.73, hullHex: 0x13223b, glowHex: 0xff7b00, speedMul: 0.82 },
      { kind: 'aero_coupe', laneIdx: 2, sFrac: 0.90, hullHex: 0xf1f5f9, glowHex: 0xa78bfa, speedMul: 1.1 },
      // High expressway corridor
      { kind: 'sky_bus', laneIdx: 3, sFrac: 0.1, hullHex: 0xeef4fc, glowHex: 0x00f0ff, speedMul: 0.88 },
      { kind: 'aero_coupe', laneIdx: 3, sFrac: 0.28, hullHex: 0x0f172a, glowHex: 0x38bdf8, speedMul: 1.18 },
      { kind: 'vtol_jet', laneIdx: 3, sFrac: 0.46, hullHex: 0x0b1526, glowHex: 0x00f0ff, speedMul: 1.24 },
      { kind: 'aero_coupe', laneIdx: 3, sFrac: 0.63, hullHex: 0xf8fafc, glowHex: 0x00f0ff, speedMul: 1.16 },
      { kind: 'vtol_jet', laneIdx: 3, sFrac: 0.78, hullHex: 0x192b49, glowHex: 0xe61c38, speedMul: 1.2 },
      { kind: 'aero_coupe', laneIdx: 3, sFrac: 0.92, hullHex: 0x334155, glowHex: 0x67e8f9, speedMul: 1.15 },
    ];

    const countByKind = new Map<SkyVehicleKind, number>();
    for (const s of fleetSpecs) {
      countByKind.set(s.kind, (countByKind.get(s.kind) ?? 0) + 1);
    }

    const identity = new THREE.Matrix4();
    const white = new THREE.Color(0xffffff);

    for (const [kind, maxCount] of countByKind) {
      const tpl = buildSkyVehicleTemplate(kind);
      this.trackGeo(tpl.hullGeo);
      this.trackGeo(tpl.glowGeo);
      this.trackGeo(tpl.glassGeo);
      this.trackGeo(tpl.fanBladeGeo);

      const hullInst = new THREE.InstancedMesh(tpl.hullGeo, hullMat, maxCount);
      const glowInst = new THREE.InstancedMesh(tpl.glowGeo, glowMat, maxCount);
      const glassInst = new THREE.InstancedMesh(
        tpl.glassGeo,
        this.materialLib.vehicleCabinGlass,
        maxCount,
      );
      const maxFans = Math.max(1, maxCount * Math.max(1, tpl.fanPositions.length));
      const fanInst = new THREE.InstancedMesh(tpl.fanBladeGeo, fanMat, maxFans);

      hullInst.frustumCulled = false;
      glowInst.frustumCulled = false;
      glassInst.frustumCulled = false;
      fanInst.frustumCulled = false;
      hullInst.castShadow = false;
      glowInst.castShadow = false;
      glassInst.castShadow = false;
      fanInst.castShadow = false;
      for (let i = 0; i < maxCount; i++) {
        hullInst.setMatrixAt(i, identity);
        glowInst.setMatrixAt(i, identity);
        glassInst.setMatrixAt(i, identity);
        hullInst.setColorAt(i, white);
        glowInst.setColorAt(i, white);
      }
      if (hullInst.instanceColor) hullInst.instanceColor.needsUpdate = true;
      if (glowInst.instanceColor) glowInst.instanceColor.needsUpdate = true;
      hullInst.count = 0;
      glowInst.count = 0;
      glassInst.count = 0;
      fanInst.count = 0;

      this.root.add(hullInst, glowInst, glassInst, fanInst);
      this.kindBatches.set(kind, {
        hullInst,
        glowInst,
        glassInst,
        fanInst,
        fanPositions: tpl.fanPositions,
        fanScale: tpl.fanScale,
        count: 0,
        fanCount: 0,
      });
    }

    for (let i = 0; i < fleetSpecs.length; i++) {
      const spec = fleetSpecs[i];
      const lane = this.lanes[spec.laneIdx];
      const s = lane.totalLength * spec.sFrac;
      sampleLaneLoop(lane, s, _posA, _dirA);
      const maxSpeed = lane.cruiseSpeed * spec.speedMul;

      const colRadius =
        spec.kind === 'sky_bus' || spec.kind === 'cargo_carrier'
          ? 4.6
          : spec.kind === 'vtol_jet'
            ? 3.8
            : 2.9;

      this.slots.push({
        id: `sky-flyer-${i}`,
        kind: spec.kind,
        laneIdx: spec.laneIdx,
        s,
        speed: maxSpeed,
        maxSpeed,
        phase: 'cruise',
        phaseTimer: 0,
        targetPadIdx: -1,
        rejoinS: s,
        position: _posA.clone(),
        startPos: _posA.clone(),
        yaw: Math.atan2(_dirA.x, _dirA.z),
        pitch: 0,
        roll: 0,
        hullColor: new THREE.Color(spec.hullHex),
        glowColor: new THREE.Color(spec.glowHex),
        bobPhase: i * 1.37,
        cooldownLanding: 6 + i * 2.5,
        bounceOffset: new THREE.Vector3(),
        bounceVel: new THREE.Vector3(),
        bounceRoll: 0,
        bounceRollVel: 0,
        bouncePitch: 0,
        bouncePitchVel: 0,
        bounceCooldown: 0,
        collisionRadius: colRadius,
      });
    }
  }

  /**
   * Lightweight player-vs-flying-car bounce check.
   * When the player hits a flying car, it visibly bounces off its lane with
   * a damped spring roll/offset and carries on smoothly along its route.
   */
  public checkPlayerCollision(
    playerPos: THREE.Vector3,
    playerRadius: number,
    playerVel?: THREE.Vector3,
  ): { hit: boolean; pushDir: THREE.Vector3; impactSpeed: number; hitPos: THREE.Vector3 } | null {
    const activeCap = Math.min(this.maxActiveFlyers, this.slots.length);
    for (let i = 0; i < activeCap; i++) {
      const f = this.slots[i];
      if (f.bounceCooldown > 0) continue;
      _bounceDelta.set(
        f.position.x - playerPos.x,
        f.position.y - (playerPos.y + 0.9),
        f.position.z - playerPos.z,
      );
      const minDist = f.collisionRadius + playerRadius;
      const distSq = _bounceDelta.lengthSq();
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(Math.max(0.0001, distSq));
        _bounceResultDir.copy(_bounceDelta).divideScalar(dist);
        const relSpeed = Math.max(8, f.speed * 0.7 + (playerVel ? playerVel.length() * 0.6 : 6));
        f.bounceVel.addScaledVector(_bounceResultDir, Math.min(22, relSpeed * 0.95));
        f.bounceVel.y += 3.2;
        f.bounceRollVel = (Math.random() > 0.5 ? 1 : -1) * (4.2 + Math.random() * 2.5);
        f.bouncePitchVel = (Math.random() - 0.5) * 3.4;
        f.bounceCooldown = 0.72;
        return {
          hit: true,
          pushDir: _bounceResultDir.clone().negate(),
          impactSpeed: relSpeed,
          hitPos: f.position.clone(),
        };
      }
    }
    return null;
  }

  private buildAdAirships(): void {
    // 2 slow orbital holographic billboard airships high above Meridian City
    const defs = [
      {
        id: 'airship-killa',
        cx: 0,
        cz: -30,
        rx: 290,
        rz: 240,
        alt: 108,
        speed: 0.036,
        phase: 0.3,
        hullHex: 0x0b1526,
        finHex: MERIDIAN_PALETTE.killaRed,
      },
      {
        id: 'airship-meridian',
        cx: -320,
        cz: 40,
        rx: 420,
        rz: 310,
        alt: 122,
        speed: -0.028,
        phase: 3.1,
        hullHex: 0xdce5f2,
        finHex: MERIDIAN_PALETTE.neonCyan,
      },
    ];

    const bodyGeo = this.trackGeo(new THREE.SphereGeometry(5.8, 18, 12));
    bodyGeo.scale(1.0, 0.86, 3.3); // ~38m long sleek dirigible
    const gondolaGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 1.5, 9.5));
    const finGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 4.4, 5.2));
    const sideFinGeo = this.trackGeo(new THREE.BoxGeometry(9.2, 0.24, 4.2));
    const bannerGeo = this.trackGeo(new THREE.PlaneGeometry(18.0, 4.4));
    const beaconGeo = this.trackGeo(new THREE.SphereGeometry(0.42, 8, 6));

    for (const def of defs) {
      const g = new THREE.Group();
      const hullMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: def.hullHex,
          roughness: 0.28,
          metalness: 0.45,
          clearcoat: 0.72,
        }),
      );
      const finMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.finHex,
          emissive: def.finHex,
          emissiveIntensity: 0.9,
          roughness: 0.3,
        }),
      );
      const beaconMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: MERIDIAN_PALETTE.killaRedNeon }),
      );

      const hull = new THREE.Mesh(bodyGeo, hullMat);
      g.add(hull);

      const gondola = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.6, 1.35, 7.2)),
        this.materialLib.scifiCharcoal,
      );
      gondola.position.set(0, -5.25, 0.1);
      g.add(gondola);

      const bridgeFloor = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.4, 0.25, 2.6)),
        this.materialLib.darkSteel,
      );
      bridgeFloor.position.set(0, -5.75, 4.9);
      g.add(bridgeFloor);

      const bridgeGlass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.42, 1.1, 2.55)),
        this.materialLib.vehicleCabinGlass,
      );
      bridgeGlass.position.set(0, -5.15, 4.9);
      g.add(bridgeGlass);

      // Visible bridge captain silhouette at forward observation helm
      const captTorso = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.46, 0.56, 0.28)),
        this.materialLib.scifiNavyPanel,
      );
      captTorso.position.set(0, -5.25, 4.95);
      const captHead = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.18, 8, 6)),
        this.materialLib.scifiWhitePanel,
      );
      captHead.position.set(0, -4.85, 4.95);
      g.add(captTorso, captHead);

      const vFin = new THREE.Mesh(finGeo, finMat);
      vFin.position.set(0, 3.8, -13.5);
      const hFin = new THREE.Mesh(sideFinGeo, finMat);
      hFin.position.set(0, 0, -13.5);
      g.add(vFin, hFin);

      // Holographic ad billboards flanking both sides of the dirigible
      for (const sx of [-1, 1]) {
        const banner = new THREE.Mesh(bannerGeo, this.materialLib.holoBillboardMat);
        banner.position.set(sx * 5.95, 0, 0);
        banner.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(banner);
      }

      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, 5.2, 0);
      g.add(beacon);

      const px = def.cx + Math.cos(def.phase) * def.rx;
      const pz = def.cz + Math.sin(def.phase) * def.rz;
      g.position.set(px, def.alt, pz);
      this.root.add(g);

      this.airships.push({
        id: def.id,
        group: g,
        beaconMat,
        centerX: def.cx,
        centerZ: def.cz,
        radiusX: def.rx,
        radiusZ: def.rz,
        altitude: def.alt,
        speed: def.speed,
        phase: def.phase,
        position: new THREE.Vector3(px, def.alt, pz),
        yaw: 0,
      });
    }
  }

  public setQualityCap(maxFlyingVehicles: number): void {
    this.maxActiveFlyers = THREE.MathUtils.clamp(maxFlyingVehicles, 4, MAX_FLYING_POOL);
  }

  public getAudioEmitters(out: TransitAudioEmitter[]): void {
    const activeCap = Math.min(this.maxActiveFlyers, this.slots.length);
    for (let i = 0; i < activeCap; i++) {
      const s = this.slots[i];
      if (s.phase === 'pad_dwell') continue;
      if (s.kind === 'vtol_jet' || s.kind === 'sky_bus' || i % 3 === 0) {
        out.push({
          kind: s.kind === 'vtol_jet' ? 'jet' : 'traffic',
          x: s.position.x,
          y: s.position.y,
          z: s.position.z,
          speed: s.speed,
        });
      }
    }
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    const activeCap = Math.min(this.maxActiveFlyers, this.slots.length);
    for (let i = 0; i < activeCap; i++) {
      const s = this.slots[i];
      const isLow = s.position.y < 36;
      glowPool.submitAnchor(
        s.position.x,
        s.position.y - 0.18,
        s.position.z,
        isLow ? Math.max(0.15, s.position.y - 8.5) : s.position.y - 1.5,
        s.glowColor.getHex(),
        s.kind === 'sky_bus' || s.kind === 'vtol_jet' ? 3.8 : 2.6,
        isLow ? 4.2 : 0,
      );
    }
  }

  public update(dt: number, camera?: THREE.Camera, dayFactor = 1.0): void {
    this.elapsed += dt;
    const nightWeight = THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    if (this.laneGlowMat) {
      this.laneGlowMat.opacity = THREE.MathUtils.lerp(0.22, 0.62, nightWeight);
    }
    if (this.skyGlowMat) {
      const gScale = THREE.MathUtils.lerp(0.72, 1.0, nightWeight);
      this.skyGlowMat.color.setRGB(gScale, gScale, gScale);
    }

    const hasCamera = Boolean(camera);
    if (camera) {
      camera.updateMatrixWorld();
      _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreen);
    }
    const camX = camera ? camera.position.x : 0;
    const camZ = camera ? camera.position.z : 0;

    for (const b of this.kindBatches.values()) {
      b.count = 0;
      b.fanCount = 0;
    }

    const activeCap = Math.min(this.maxActiveFlyers, this.slots.length);

    for (let r = 0; r < this.padPilotRigs.length; r++) {
      this.padPilotRigs[r].root.visible = false;
    }
    let padPilotIdx = 0;

    for (let i = 0; i < activeCap; i++) {
      const f = this.slots[i];
      const lane = this.lanes[f.laneIdx];
      f.cooldownLanding = Math.max(0, f.cooldownLanding - dt);

      if (f.phase === 'cruise') {
        // Sky-lane traffic separation: keep safe spacing behind lead flyers on same lane
        let targetSpeed = f.maxSpeed;
        for (let j = 0; j < activeCap; j++) {
          if (i === j) continue;
          const o = this.slots[j];
          if (o.laneIdx !== f.laneIdx || o.phase !== 'cruise') continue;
          const fwd =
            ((o.s - f.s) % lane.totalLength + lane.totalLength) % lane.totalLength;
          if (fwd > 0.5 && fwd < 36) {
            targetSpeed =
              fwd < 16
                ? Math.min(targetSpeed, o.speed * 0.45)
                : Math.min(targetSpeed, o.speed + (fwd - 16) * 0.35);
          }
        }

        f.speed = THREE.MathUtils.lerp(f.speed, targetSpeed, 1 - Math.exp(-3.2 * dt));
        f.s = (f.s + f.speed * dt) % lane.totalLength;
        sampleLaneLoop(lane, f.s, _posA, _dirA);
        _posA.y += Math.sin(this.elapsed * 1.8 + f.bobPhase) * 0.32;

        const targetYaw = Math.atan2(_dirA.x, _dirA.z);
        const yawDiff = shortestAngleDiff(f.yaw, targetYaw);
        f.roll = THREE.MathUtils.lerp(
          f.roll,
          THREE.MathUtils.clamp(-yawDiff * 1.6, -0.32, 0.32),
          1 - Math.exp(-5.0 * dt),
        );
        f.yaw += yawDiff * (1 - Math.exp(-6.5 * dt));
        f.pitch = THREE.MathUtils.lerp(f.pitch, 0.04, 1 - Math.exp(-4.0 * dt));
        f.position.copy(_posA);

        // Occasional organized landing at nearby unoccupied rooftop pad
        if (
          (f.kind === 'aero_taxi' || f.kind === 'aero_coupe') &&
          f.cooldownLanding <= 0
        ) {
          for (let p = 0; p < this.pads.length; p++) {
            const pad = this.pads[p];
            if (pad.entryLaneIdx !== f.laneIdx || pad.occupiedById !== null) continue;
            const dSq =
              (pad.position.x - f.position.x) ** 2 +
              (pad.position.z - f.position.z) ** 2;
            if (dSq < 56 * 56) {
              pad.occupiedById = f.id;
              f.phase = 'approach_pad';
              f.phaseTimer = 0;
              f.targetPadIdx = p;
              f.rejoinS = (f.s + 52) % lane.totalLength;
              f.startPos.copy(f.position);
              break;
            }
          }
        }
      } else if (f.phase === 'approach_pad') {
        const pad = this.pads[f.targetPadIdx];
        f.phaseTimer += dt * 0.24;
        const t = THREE.MathUtils.smoothstep(Math.min(1, f.phaseTimer), 0, 1);
        f.position.lerpVectors(f.startPos, pad.position, t);
        // Smooth arc descent
        f.position.y += Math.sin(t * Math.PI) * 3.5;
        const dx = pad.position.x - f.startPos.x;
        const dz = pad.position.z - f.startPos.z;
        if (dx * dx + dz * dz > 1) {
          const desiredYaw = Math.atan2(dx, dz);
          f.yaw += shortestAngleDiff(f.yaw, desiredYaw) * (1 - Math.exp(-5.0 * dt));
        }
        f.pitch = THREE.MathUtils.lerp(f.pitch, -0.14 * (1 - t), 1 - Math.exp(-5.0 * dt));
        f.roll = THREE.MathUtils.lerp(f.roll, 0, 1 - Math.exp(-6.0 * dt));
        f.speed = f.maxSpeed * (1 - t);
        if (f.phaseTimer >= 1.0) {
          f.position.copy(pad.position);
          f.phase = 'pad_dwell';
          f.phaseTimer = 5.2;
          f.speed = 0;
        }
      } else if (f.phase === 'pad_dwell') {
        const pad = this.pads[f.targetPadIdx];
        f.phaseTimer -= dt;
        f.pitch = THREE.MathUtils.lerp(f.pitch, 0, 1 - Math.exp(-6.0 * dt));
        if (
          f.phaseTimer > 0.8 &&
          f.phaseTimer < 4.5 &&
          padPilotIdx < this.padPilotRigs.length
        ) {
          const dSqPad = (f.position.x - camX) ** 2 + (f.position.z - camZ) ** 2;
          if (dSqPad < 120 * 120) {
            const pRig = this.padPilotRigs[padPilotIdx++];
            pRig.root.position.set(
              f.position.x + Math.cos(f.yaw) * 1.45,
              f.position.y - 0.12,
              f.position.z - Math.sin(f.yaw) * 1.45,
            );
            pRig.root.rotation.set(0, f.yaw - Math.PI * 0.35, 0);
            pRig.root.visible = true;
            const lod: DetailLevel = dSqPad < 28 * 28 ? 0 : dSqPad < 64 * 64 ? 1 : 2;
            pRig.setDetailLevel(lod);
            pRig.updatePose(dt, f.phaseTimer > 2.6 ? 'phone' : 'interact', 0, 0, 0);
          }
        }
        if (f.phaseTimer <= 0) {
          f.phase = 'takeoff_pad';
          f.phaseTimer = 0;
          f.startPos.copy(pad.position);
          pad.occupiedById = null;
        }
      } else if (f.phase === 'takeoff_pad') {
        f.phaseTimer += dt * 0.28;
        const t = THREE.MathUtils.smoothstep(Math.min(1, f.phaseTimer), 0, 1);
        sampleLaneLoop(lane, f.rejoinS, _posA, _dirA);
        f.position.lerpVectors(f.startPos, _posA, t);
        f.position.y += Math.sin(t * Math.PI) * 4.2;
        const desiredYaw = Math.atan2(_dirA.x, _dirA.z);
        f.yaw += shortestAngleDiff(f.yaw, desiredYaw) * (1 - Math.exp(-4.5 * dt));
        f.pitch = THREE.MathUtils.lerp(f.pitch, -0.18 * Math.sin(t * Math.PI), 1 - Math.exp(-5.0 * dt));
        f.speed = f.maxSpeed * t;
        if (f.phaseTimer >= 1.0) {
          f.s = f.rejoinS;
          f.phase = 'cruise';
          f.cooldownLanding = 18 + (i % 4) * 5;
          f.targetPadIdx = -1;
        }
      }

      // Spring-damped bounce recovery after player collision
      if (f.bounceCooldown > 0) f.bounceCooldown = Math.max(0, f.bounceCooldown - dt);
      if (
        f.bounceOffset.lengthSq() > 0.0004 ||
        f.bounceVel.lengthSq() > 0.0004 ||
        Math.abs(f.bounceRoll) > 0.002 ||
        Math.abs(f.bounceRollVel) > 0.002
      ) {
        const k = 16.0;
        const c = 5.4;
        f.bounceVel.x += (-k * f.bounceOffset.x - c * f.bounceVel.x) * dt;
        f.bounceVel.y += (-k * f.bounceOffset.y - c * f.bounceVel.y) * dt;
        f.bounceVel.z += (-k * f.bounceOffset.z - c * f.bounceVel.z) * dt;
        f.bounceOffset.addScaledVector(f.bounceVel, dt);

        f.bounceRollVel += (-22 * f.bounceRoll - 6.2 * f.bounceRollVel) * dt;
        f.bounceRoll += f.bounceRollVel * dt;
        f.bouncePitchVel += (-22 * f.bouncePitch - 6.2 * f.bouncePitchVel) * dt;
        f.bouncePitch += f.bouncePitchVel * dt;

        f.position.add(f.bounceOffset);
      } else {
        f.bounceOffset.set(0, 0, 0);
        f.bounceVel.set(0, 0, 0);
        f.bounceRoll = 0;
        f.bounceRollVel = 0;
        f.bouncePitch = 0;
        f.bouncePitchVel = 0;
      }

      // Frustum & distance cull before pushing into InstancedMesh
      const distSq = (f.position.x - camX) ** 2 + (f.position.z - camZ) ** 2;
      let visible = distSq < 680 * 680;
      if (visible && hasCamera && distSq > 45 * 45) {
        _cullSphere.center.copy(f.position);
        _cullSphere.radius = 6.5;
        visible = _frustum.intersectsSphere(_cullSphere);
      }

      if (visible) {
        const batch = this.kindBatches.get(f.kind);
        if (batch && batch.count < batch.hullInst.instanceMatrix.count) {
          const slot = batch.count++;
          _euler.set(f.pitch + f.bouncePitch, f.yaw, f.roll + f.bounceRoll, 'YXZ');
          _quat.setFromEuler(_euler);
          _mat4.compose(f.position, _quat, _scale);
          batch.hullInst.setMatrixAt(slot, _mat4);
          batch.glowInst.setMatrixAt(slot, _mat4);
          batch.glassInst.setMatrixAt(slot, _mat4);
          batch.hullInst.setColorAt(slot, f.hullColor);
          batch.glowInst.setColorAt(slot, f.glowColor);

          // Spin ducted fan blades only within 220m (sub-pixel past that distance)
          if (distSq < 220 * 220) {
            const fanSpeed =
              f.phase === 'pad_dwell'
                ? VEHICLE_BALANCE.animation.fanSpinIdleRadPerSec
                : VEHICLE_BALANCE.animation.fanSpinCruiseRadPerSec;
            const fanAngle = this.elapsed * fanSpeed + f.bobPhase;
            const fLocalQuat = _fanLocalQuat.setFromAxisAngle(_yAxis, fanAngle);
            const fWorldQuat = _fanWorldQuat.multiplyQuaternions(_quat, fLocalQuat);
            _fanScaleVec.setScalar(batch.fanScale);
            for (let fp = 0; fp < batch.fanPositions.length; fp++) {
              if (batch.fanCount >= batch.fanInst.instanceMatrix.count) break;
              _fanPos.copy(batch.fanPositions[fp]).applyQuaternion(_quat).add(f.position);
              _fanMat.compose(_fanPos, fWorldQuat, _fanScaleVec);
              batch.fanInst.setMatrixAt(batch.fanCount++, _fanMat);
            }
          }
        }
      }
    }

    for (const batch of this.kindBatches.values()) {
      batch.hullInst.count = batch.count;
      batch.glowInst.count = batch.count;
      batch.glassInst.count = batch.count;
      batch.fanInst.count = batch.fanCount;
      if (batch.count > 0) {
        batch.hullInst.instanceMatrix.needsUpdate = true;
        batch.glowInst.instanceMatrix.needsUpdate = true;
        batch.glassInst.instanceMatrix.needsUpdate = true;
        if (batch.hullInst.instanceColor) batch.hullInst.instanceColor.needsUpdate = true;
        if (batch.glowInst.instanceColor) batch.glowInst.instanceColor.needsUpdate = true;
      }
      if (batch.fanCount > 0) {
        batch.fanInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Update orbital Ad Airships
    const beaconFlash = Math.sin(this.elapsed * 4.5) > 0.35;
    for (let i = 0; i < this.airships.length; i++) {
      const a = this.airships[i];
      const ang = this.elapsed * a.speed + a.phase;
      const nx = a.centerX + Math.cos(ang) * a.radiusX;
      const nz = a.centerZ + Math.sin(ang) * a.radiusZ;
      const ny = a.altitude + Math.sin(this.elapsed * 0.7 + i) * 1.4;
      const vx = -Math.sin(ang) * a.radiusX * a.speed;
      const vz = Math.cos(ang) * a.radiusZ * a.speed;
      a.yaw = Math.atan2(vx, vz);
      a.position.set(nx, ny, nz);

      let visible = true;
      if (hasCamera) {
        _cullSphere.center.copy(a.position);
        _cullSphere.radius = 24;
        visible = _frustum.intersectsSphere(_cullSphere);
      }
      a.group.visible = visible;
      if (visible) {
        a.group.position.copy(a.position);
        a.group.rotation.set(0, a.yaw, 0, 'YXZ');
        a.beaconMat.color.setHex(
          beaconFlash ? MERIDIAN_PALETTE.killaRedNeon : 0x550814,
        );
      }
    }
  }

  public dispose(): void {
    for (const r of this.padPilotRigs) {
      r.dispose();
    }
    if (this.ownsAssetPool) {
      this.assetPool.dispose();
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
