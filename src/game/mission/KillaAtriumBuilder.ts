import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { HumanoidRig } from '../npc/HumanoidRig';
import { LabGlowAnchor } from './KillaLabBuilder';

export const ATRIUM_MIN_X = -22;
export const ATRIUM_MAX_X = 22;
export const ATRIUM_MIN_Z = -3360;
export const ATRIUM_MAX_Z = -3316;
export const ATRIUM_CENTER_X = 0;
export const ATRIUM_CENTER_Z = -3338;
export const ATRIUM_FLOORS = 20;
export const ATRIUM_FLOOR_HEIGHT = 3.4;
export const ATRIUM_ROOF_Y = ATRIUM_FLOORS * ATRIUM_FLOOR_HEIGHT; // 68m
export const ATRIUM_PEAK_Y = 75;
export const SKYBRIDGE_Y = 66.0;

export const ATRIUM_BOUNDS = {
  minX: -22,
  maxX: 22,
  minZ: -3360,
  maxZ: -3184,
} as const;

export interface CollapsingWalkway {
  id: string;
  meshGroup: THREE.Group;
  colliderId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
  currentY: number;
  fallVelY: number;
  rotX: number;
  rotZ: number;
  rotVelX: number;
  rotVelZ: number;
  triggered: boolean;
  settled: boolean;
  hitCooldown: number;
}

interface GlassPaneRecord {
  centerY: number;
  centerX: number;
  centerZ: number;
  shattered: boolean;
}

interface FallingShardState {
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

interface FallingChunkState {
  x: number;
  y: number;
  z: number;
  vy: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

interface FloatingParticleState {
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  scale: number;
  phase: number;
}

export interface KillaAtriumLayout {
  root: THREE.Group;
  colliderIds: string[];
  glowAnchors: LabGlowAnchor[];
  keycardDeskPos: THREE.Vector3;
  keycardPickupPos: THREE.Vector3;
  skybridgeLandingPos: THREE.Vector3;
  skybridgeLandingBox: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    minY: number;
  };
  walkways: CollapsingWalkway[];
  objectiveBeacon: THREE.Group;
  takeKeycardVisual: () => void;
  setAlarmState: (alarm: boolean, intensity: number) => void;
  updateShockwave: (shockwaveY: number, active: boolean, timeSec: number) => number;
  shatterAllRemainingPanes: () => void;
  updateDebris: (
    worldDt: number,
    realTimeSec: number,
    playerPos: THREE.Vector3,
    rainShardsActive: boolean,
    frozen: boolean,
  ) => {
    shardDamage: number;
    chunkDamage: number;
    walkwayDamage: number;
    collapsedWalkwayPos: THREE.Vector3 | null;
  };
  updateBrianVisual: (
    visible: boolean,
    pos: THREE.Vector3,
    yaw: number,
    walkSpeed: number,
    reachProgress: number,
    dt: number,
  ) => void;
  showBrianStreak: (
    active: boolean,
    from: THREE.Vector3,
    to: THREE.Vector3,
    alpha: number,
  ) => void;
  updateObjectiveBeacon: (
    target: THREE.Vector3 | null,
    timeSec: number,
  ) => void;
  dispose: () => void;
}

function makeSkybridgeSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07131f';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#34d399';
  ctx.fillRect(18, 18, 14, 92);
  ctx.fillRect(480, 18, 14, 92);

  ctx.font = '700 50px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ecfdf5';
  ctx.fillText('EXIT - SKYBRIDGE', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildKillaAtriumLevel(
  scene: THREE.Scene,
  collision: CollisionWorld,
): KillaAtriumLayout {
  const root = new THREE.Group();
  root.name = 'killa_atrium_level';
  scene.add(root);

  const staticGroup = new THREE.Group();
  root.add(staticGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const colliderIds: string[] = [];
  const glowAnchors: LabGlowAnchor[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const addCol = (
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    tag = 'wall',
    blockCamera = false,
  ) => {
    colliderIds.push(id);
    collision.addBox({
      id,
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      tag,
      blockCamera,
    });
  };

  // Materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16202e,
      roughness: 0.32,
      metalness: 0.42,
    }),
  );
  const frameMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263244,
      roughness: 0.36,
      metalness: 0.72,
    }),
  );
  const balconyDeckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.58,
    }),
  );
  const stoneFountainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.55,
      metalness: 0.25,
    }),
  );
  const woodBenchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c5c3e,
      roughness: 0.65,
      metalness: 0.12,
    }),
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.6,
      metalness: 0.08,
    }),
  );
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b3621,
      roughness: 0.78,
      metalness: 0.06,
    }),
  );
  const emergencyRedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff1e38,
    }),
  );
  const trimCyanMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    }),
  );
  const spireRedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xdc2626,
    }),
  );
  const nightCityBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x070d18,
      roughness: 0.85,
      metalness: 0.2,
    }),
  );
  const cityAmberGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
  );
  const cityCyanGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  );

  // =========================================================================
  // 1. ATRIUM FLOOR, THRESHOLD & BOUNDARY COLLIDERS
  // =========================================================================
  const atriumW = ATRIUM_MAX_X - ATRIUM_MIN_X; // 44
  const atriumD = ATRIUM_MAX_Z - ATRIUM_MIN_Z; // 44
  const mainFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(atriumW + 2, 0.5, atriumD + 2)),
    floorMat,
  );
  mainFloor.position.set(ATRIUM_CENTER_X, -0.25, ATRIUM_CENTER_Z);
  staticGroup.add(mainFloor);

  // Floor geometric trim ring around fountain
  const floorRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(6.8, 7.15, 36)),
    trimCyanMat,
  );
  floorRing.rotation.x = -Math.PI * 0.5;
  floorRing.position.set(0, 0.02, -3336);
  staticGroup.add(floorRing);

  // Outer perimeter invisible/structural wall colliders (south has doorway gap x=-2.4..2.4, y=0..3.6)
  addCol('atr-wall-west', ATRIUM_MIN_X - 0.6, ATRIUM_MIN_X + 0.25, 0, ATRIUM_PEAK_Y, ATRIUM_MIN_Z, ATRIUM_MAX_Z, 'wall', false);
  addCol('atr-wall-east', ATRIUM_MAX_X - 0.25, ATRIUM_MAX_X + 0.6, 0, ATRIUM_PEAK_Y, ATRIUM_MIN_Z, ATRIUM_MAX_Z, 'wall', false);
  addCol('atr-wall-north', ATRIUM_MIN_X, ATRIUM_MAX_X, 0, ATRIUM_PEAK_Y, ATRIUM_MIN_Z - 0.6, ATRIUM_MIN_Z + 0.25, 'wall', false);
  addCol('atr-wall-south-w', ATRIUM_MIN_X, -2.4, 0, ATRIUM_PEAK_Y, ATRIUM_MAX_Z - 0.4, ATRIUM_MAX_Z + 0.4, 'wall', false);
  addCol('atr-wall-south-e', 2.4, ATRIUM_MAX_X, 0, ATRIUM_PEAK_Y, ATRIUM_MAX_Z - 0.4, ATRIUM_MAX_Z + 0.4, 'wall', false);
  addCol('atr-wall-south-top', -2.4, 2.4, 3.6, ATRIUM_PEAK_Y, ATRIUM_MAX_Z - 0.4, ATRIUM_MAX_Z + 0.4, 'wall', false);
  addCol('atr-roof-cap', ATRIUM_MIN_X, ATRIUM_MAX_X, ATRIUM_ROOF_Y + 4.0, ATRIUM_PEAK_Y + 2, ATRIUM_MIN_Z, ATRIUM_MAX_Z, 'wall', false);

  // Lower south lobby walls flanking doorway at z = -3316 (connecting Part A width to Atrium width)
  const addFrameBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = frameMetalMat,
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    staticGroup.add(m);
  };
  addFrameBox(19.6, 3.6, 0.55, -12.2, 1.8, -3316.0, frameMetalMat);
  addFrameBox(19.6, 3.6, 0.55, 12.2, 1.8, -3316.0, frameMetalMat);
  addFrameBox(4.8, 0.65, 0.6, 0, 3.7, -3316.0, frameMetalMat);

  // =========================================================================
  // 2. 20-FLOOR METAL FRAME, RING BALCONIES & PULSING RED EMERGENCY STRIPS
  // =========================================================================
  const colsPerSide = 6;
  const stepX = atriumW / colsPerSide;
  const stepZ = atriumD / colsPerSide;

  // Vertical mullions along 4 sides
  for (let i = 0; i <= colsPerSide; i++) {
    const px = ATRIUM_MIN_X + i * stepX;
    addFrameBox(0.45, ATRIUM_ROOF_Y, 0.45, px, ATRIUM_ROOF_Y * 0.5, ATRIUM_MIN_Z);
    if (Math.abs(px) > 1.5) {
      addFrameBox(0.45, ATRIUM_ROOF_Y - 3.6, 0.45, px, 3.6 + (ATRIUM_ROOF_Y - 3.6) * 0.5, ATRIUM_MAX_Z);
    }
    const pz = ATRIUM_MIN_Z + i * stepZ;
    addFrameBox(0.45, ATRIUM_ROOF_Y, 0.45, ATRIUM_MIN_X, ATRIUM_ROOF_Y * 0.5, pz);
    addFrameBox(0.45, ATRIUM_ROOF_Y, 0.45, ATRIUM_MAX_X, ATRIUM_ROOF_Y * 0.5, pz);
  }

  // Horizontal ring beams across all 20 stories
  for (let f = 1; f <= ATRIUM_FLOORS; f++) {
    const y = f * ATRIUM_FLOOR_HEIGHT;
    addFrameBox(atriumW + 0.5, 0.34, 0.42, 0, y, ATRIUM_MIN_Z);
    addFrameBox(atriumW + 0.5, 0.34, 0.42, 0, y, ATRIUM_MAX_Z);
    addFrameBox(0.42, 0.34, atriumD + 0.5, ATRIUM_MIN_X, y, ATRIUM_CENTER_Z);
    addFrameBox(0.42, 0.34, atriumD + 0.5, ATRIUM_MAX_X, y, ATRIUM_CENTER_Z);

    // Emergency pulsing red strips every 2nd floor on corner columns
    if (f % 2 === 1) {
      addFrameBox(0.56, 0.24, 0.56, ATRIUM_MIN_X + 0.3, y - 0.5, ATRIUM_MIN_Z + 0.3, emergencyRedMat);
      addFrameBox(0.56, 0.24, 0.56, ATRIUM_MAX_X - 0.3, y - 0.5, ATRIUM_MIN_Z + 0.3, emergencyRedMat);
      addFrameBox(0.56, 0.24, 0.56, ATRIUM_MIN_X + 0.3, y - 0.5, ATRIUM_MAX_Z - 0.3, emergencyRedMat);
      addFrameBox(0.56, 0.24, 0.56, ATRIUM_MAX_X - 0.3, y - 0.5, ATRIUM_MAX_Z - 0.3, emergencyRedMat);
    }
  }

  // Ring balconies at tiers inside the perimeter (10, 20, 30, 40, 50, 60m)
  const balconyFloors = [10, 20, 30, 40, 50, 60];
  const balcDepth = 2.5;
  for (let b = 0; b < balconyFloors.length; b++) {
    const by = balconyFloors[b];
    // North & South rings
    addFrameBox(atriumW - 0.8, 0.36, balcDepth, 0, by, ATRIUM_MIN_Z + balcDepth * 0.5, balconyDeckMat);
    addFrameBox(atriumW - 0.8, 0.36, balcDepth, 0, by, ATRIUM_MAX_Z - balcDepth * 0.5, balconyDeckMat);
    // West & East rings
    addFrameBox(balcDepth, 0.36, atriumD - balcDepth * 2, ATRIUM_MIN_X + balcDepth * 0.5, by, ATRIUM_CENTER_Z, balconyDeckMat);
    addFrameBox(balcDepth, 0.36, atriumD - balcDepth * 2, ATRIUM_MAX_X - balcDepth * 0.5, by, ATRIUM_CENTER_Z, balconyDeckMat);

    // Glowing balcony edge trim
    addFrameBox(atriumW - 5.2, 0.08, 0.08, 0, by + 0.95, ATRIUM_MIN_Z + balcDepth, emergencyRedMat);
    addFrameBox(atriumW - 5.2, 0.08, 0.08, 0, by + 0.95, ATRIUM_MAX_Z - balcDepth, emergencyRedMat);
    addFrameBox(0.08, 0.08, atriumD - 5.2, ATRIUM_MIN_X + balcDepth, by + 0.95, ATRIUM_CENTER_Z, emergencyRedMat);
    addFrameBox(0.08, 0.08, atriumD - 5.2, ATRIUM_MAX_X - balcDepth, by + 0.95, ATRIUM_CENTER_Z, emergencyRedMat);

    glowAnchors.push({
      x: ATRIUM_MIN_X + 1.5,
      y: by + 1.2,
      z: ATRIUM_CENTER_Z,
      groundY: by,
      colorHex: 0xff2238,
      size: 6.0,
      range: 24,
      kind: 'red',
    });
    glowAnchors.push({
      x: ATRIUM_MAX_X - 1.5,
      y: by + 1.2,
      z: ATRIUM_CENTER_Z,
      groundY: by,
      colorHex: 0xff2238,
      size: 6.0,
      range: 24,
      kind: 'red',
    });
  }

  // Glass skylight steel truss ribs arching to y = 75m
  const ribCorners: [number, number][] = [
    [ATRIUM_MIN_X, ATRIUM_MIN_Z],
    [ATRIUM_MAX_X, ATRIUM_MIN_Z],
    [ATRIUM_MAX_X, ATRIUM_MAX_Z],
    [ATRIUM_MIN_X, ATRIUM_MAX_Z],
  ];
  for (let i = 0; i < 4; i++) {
    const [cx, cz] = ribCorners[i];
    const start = new THREE.Vector3(cx, ATRIUM_ROOF_Y, cz);
    const end = new THREE.Vector3(ATRIUM_CENTER_X, ATRIUM_PEAK_Y, ATRIUM_CENTER_Z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const rib = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.45, 0.45, len)),
      frameMetalMat,
    );
    rib.position.copy(start).addScaledVector(dir, 0.5);
    rib.lookAt(end);
    staticGroup.add(rib);
  }

  // =========================================================================
  // 3. GROUND FLOOR PROPS: DRY FOUNTAIN, BENCHES, POTTED TREES, SECURITY DESK
  // =========================================================================
  // Dry Fountain at (0, 0, -3336)
  const fx = 0;
  const fz = -3336;
  const basinOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.3, 4.5, 0.65, 28, 1, true)),
    stoneFountainMat,
  );
  basinOuter.position.set(fx, 0.325, fz);
  const basinRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(4.3, 0.28, 8, 28)),
    stoneFountainMat,
  );
  basinRim.rotation.x = Math.PI * 0.5;
  basinRim.position.set(fx, 0.65, fz);
  const basinBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 0.14, 28)),
    floorMat,
  );
  basinBase.position.set(fx, 0.08, fz);
  const centerTier1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.75, 1.05, 1.85, 16)),
    stoneFountainMat,
  );
  centerTier1.position.set(fx, 0.95, fz);
  const centerBowl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.75, 0.9, 0.42, 20)),
    stoneFountainMat,
  );
  centerBowl.position.set(fx, 1.85, fz);
  const drySpire = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.45, 1.3, 12)),
    stoneFountainMat,
  );
  drySpire.position.set(fx, 2.55, fz);
  staticGroup.add(basinOuter, basinRim, basinBase, centerTier1, centerBowl, drySpire);
  addCol('atr-fountain', fx - 4.3, fx + 4.3, 0, 2.6, fz - 4.3, fz + 4.3, 'prop', false);

  // 4 Benches around the fountain
  const benchConfigs: { x: number; z: number; rotY: number }[] = [
    { x: -7.5, z: -3336, rotY: Math.PI * 0.5 },
    { x: 0, z: -3343.8, rotY: 0 },
    { x: 0, z: -3328.2, rotY: 0 },
    { x: -6.8, z: -3326.5, rotY: 0.45 },
  ];
  for (let i = 0; i < benchConfigs.length; i++) {
    const b = benchConfigs[i];
    const seat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.72)),
      woodBenchMat,
    );
    seat.position.set(b.x, 0.5, b.z);
    seat.rotation.y = b.rotY;
    const leg1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.48, 0.66)),
      frameMetalMat,
    );
    leg1.position.set(
      b.x - Math.cos(b.rotY) * 1.0,
      0.24,
      b.z + Math.sin(b.rotY) * 1.0,
    );
    leg1.rotation.y = b.rotY;
    const leg2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.48, 0.66)),
      frameMetalMat,
    );
    leg2.position.set(
      b.x + Math.cos(b.rotY) * 1.0,
      0.24,
      b.z - Math.sin(b.rotY) * 1.0,
    );
    leg2.rotation.y = b.rotY;
    staticGroup.add(seat, leg1, leg2);
    const hw = Math.abs(Math.cos(b.rotY)) > 0.5 ? 1.35 : 0.45;
    const hd = Math.abs(Math.cos(b.rotY)) > 0.5 ? 0.45 : 1.35;
    addCol(`atr-bench-${i}`, b.x - hw, b.x + hw, 0, 0.75, b.z - hd, b.z + hd, 'prop', false);
  }

  // 6 Potted Atrium Trees along outer ground floor flanks
  const treePositions: [number, number][] = [
    [-15.5, -3324],
    [-15.5, -3338],
    [-15.5, -3352],
    [15.5, -3324],
    [15.5, -3352],
    [0, -3354],
  ];
  for (let i = 0; i < treePositions.length; i++) {
    const [tx, tz] = treePositions[i];
    const planter = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.15, 1.0, 0.72, 12)),
      stoneFountainMat,
    );
    planter.position.set(tx, 0.36, tz);
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 2.7, 8)),
      trunkMat,
    );
    trunk.position.set(tx, 1.95, tz);
    const crown1 = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(1.35, 1)),
      foliageMat,
    );
    crown1.position.set(tx, 3.6, tz);
    const crown2 = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(0.95, 1)),
      foliageMat,
    );
    crown2.position.set(tx + 0.55, 3.2, tz - 0.35);
    staticGroup.add(planter, trunk, crown1, crown2);
    addCol(`atr-tree-${i}`, tx - 1.15, tx + 1.15, 0, 4.4, tz - 1.15, tz + 1.15, 'prop', false);
  }

  // Ground-floor Security Desk at (8.5, 0, -3334)
  const deskPos = new THREE.Vector3(8.5, 0, -3334);
  const deskBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 1.08, 1.35)),
    frameMetalMat,
  );
  deskBody.position.set(deskPos.x, 0.54, deskPos.z);
  const deskTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.56, 0.1, 1.48)),
    balconyDeckMat,
  );
  deskTop.position.set(deskPos.x, 1.12, deskPos.z);
  const deskStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.42, 0.1, 0.08)),
    trimCyanMat,
  );
  deskStrip.position.set(deskPos.x, 0.85, deskPos.z + 0.69);
  const deskMonitor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 0.58, 0.08)),
    trimCyanMat,
  );
  deskMonitor.position.set(deskPos.x - 0.9, 1.48, deskPos.z - 0.25);
  deskMonitor.rotation.x = -0.22;
  staticGroup.add(deskBody, deskTop, deskStrip, deskMonitor);
  addCol(
    'atr-security-desk',
    deskPos.x - 1.8,
    deskPos.x + 1.8,
    0,
    1.5,
    deskPos.z - 0.78,
    deskPos.z + 0.78,
    'prop',
    false,
  );

  // Collectible Keycard sitting visibly on top of the security desk
  const keycardPickupPos = new THREE.Vector3(deskPos.x + 0.55, 1.24, deskPos.z + 0.28);
  const keycardGroup = new THREE.Group();
  keycardGroup.userData.noMerge = true;
  keycardGroup.position.copy(keycardPickupPos);
  root.add(keycardGroup);

  const keycardMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
  );
  const keycardBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.27)),
    keycardMat,
  );
  const keycardHalo = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.32, 0.42, 20)),
    keycardMat,
  );
  keycardHalo.rotation.x = -Math.PI * 0.5;
  keycardHalo.position.y = -0.02;
  keycardGroup.add(keycardBody, keycardHalo);

  // =========================================================================
  // 4. EXTERIOR NIGHT CITY SKYLINE & RED KILLA TOWER GLOW (SEEN THROUGH GLASS)
  // =========================================================================
  const cityPlacements: { x: number; z: number; w: number; h: number; d: number; crimson?: boolean }[] = [
    { x: -58, z: -3385, w: 18, h: 92, d: 18 },
    { x: -32, z: -3405, w: 22, h: 112, d: 20, crimson: true },
    { x: 0, z: -3415, w: 26, h: 128, d: 22, crimson: true },
    { x: 35, z: -3402, w: 20, h: 98, d: 20 },
    { x: 62, z: -3378, w: 18, h: 86, d: 18 },
    { x: -64, z: -3340, w: 20, h: 78, d: 22 },
    { x: -58, z: -3302, w: 18, h: 70, d: 18 },
    { x: 64, z: -3340, w: 20, h: 88, d: 22, crimson: true },
    { x: 60, z: -3298, w: 18, h: 68, d: 18 },
    { x: -46, z: -3274, w: 20, h: 80, d: 18 },
    { x: 46, z: -3274, w: 20, h: 82, d: 18 },
  ];
  for (let i = 0; i < cityPlacements.length; i++) {
    const c = cityPlacements[i];
    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(c.w, c.h, c.d)),
      nightCityBodyMat,
    );
    body.position.set(c.x, c.h * 0.5 - 12, c.z);
    staticGroup.add(body);

    const glowMat = c.crimson
      ? spireRedMat
      : i % 2 === 0
        ? cityCyanGlowMat
        : cityAmberGlowMat;
    // Vertical glowing spine + top crown beacon on exterior skyline towers
    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, c.h * 0.72, 1.1)),
      glowMat,
    );
    strip.position.set(c.x, c.h * 0.45 - 6, c.z + (c.z < ATRIUM_CENTER_Z ? c.d * 0.51 : -c.d * 0.51));
    staticGroup.add(strip);

    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(c.w * 0.85, 1.2, c.d * 0.85)),
      glowMat,
    );
    crown.position.set(c.x, c.h - 12.6, c.z);
    staticGroup.add(crown);
  }

  // Towering KILLA crimson exterior super-pillars casting red glow around the atrium
  addFrameBox(2.2, 84, 2.2, -26.5, 36, -3364, spireRedMat);
  addFrameBox(2.2, 84, 2.2, 26.5, 36, -3364, spireRedMat);
  addFrameBox(48, 2.4, 2.4, 0, 72, -3364, spireRedMat);

  // =========================================================================
  // 5. EXIT - SKYBRIDGE AT TOP (y = 66m)
  // =========================================================================
  const skybridgeMinX = -4.6;
  const skybridgeMaxX = 4.6;
  const skybridgeMinZ = -3359.0;
  const skybridgeMaxZ = -3342.0;
  const skybridgeDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.2, 0.55, 17.0)),
    balconyDeckMat,
  );
  skybridgeDeck.position.set(0, SKYBRIDGE_Y - 0.275, -3350.5);
  staticGroup.add(skybridgeDeck);

  // Illuminated landing pad border & railings
  addFrameBox(0.18, 1.1, 17.0, skybridgeMinX + 0.12, SKYBRIDGE_Y + 0.55, -3350.5, frameMetalMat);
  addFrameBox(0.18, 1.1, 17.0, skybridgeMaxX - 0.12, SKYBRIDGE_Y + 0.55, -3350.5, frameMetalMat);
  addFrameBox(9.2, 0.14, 0.14, 0, SKYBRIDGE_Y + 0.08, skybridgeMaxZ - 0.2, keycardMat);

  const skySignTex = trackTex(makeSkybridgeSignTexture());
  const skySignMat = trackMat(new THREE.MeshBasicMaterial({ map: skySignTex }));
  const skySignGantry = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.2, 1.65)),
    skySignMat,
  );
  skySignGantry.position.set(0, SKYBRIDGE_Y + 3.2, skybridgeMaxZ - 0.5);
  staticGroup.add(skySignGantry);
  // Gantry posts
  addFrameBox(0.28, 3.6, 0.28, -3.7, SKYBRIDGE_Y + 1.8, skybridgeMaxZ - 0.5, frameMetalMat);
  addFrameBox(0.28, 3.6, 0.28, 3.7, SKYBRIDGE_Y + 1.8, skybridgeMaxZ - 0.5, frameMetalMat);

  addCol(
    'atr-exit-skybridge',
    skybridgeMinX,
    skybridgeMaxX,
    SKYBRIDGE_Y - 0.65,
    SKYBRIDGE_Y,
    skybridgeMinZ,
    skybridgeMaxZ,
    'walkway',
    false,
  );

  const skybridgeLandingPos = new THREE.Vector3(0, SKYBRIDGE_Y, -3348.5);
  glowAnchors.push({
    x: 0,
    y: SKYBRIDGE_Y + 2.0,
    z: -3346,
    groundY: SKYBRIDGE_Y,
    colorHex: 0x34d399,
    size: 8.5,
    range: 28,
    kind: 'atrium',
  });

  // Merge all static architecture into crisp batches
  mergeStaticGroupMeshes(staticGroup, { spatialCellSize: 56, trackGeo });

  // =========================================================================
  // 6. COLLAPSIBLE WALKWAYS (BREAK LOOSE WHEN PLAYER ASCENDS PAST)
  // =========================================================================
  const walkwayConfigs: {
    id: string;
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
  }[] = [
    { id: 'atr-walkway-0', x: -7.5, y: 14.0, z: -3343, w: 13.0, d: 3.4 },
    { id: 'atr-walkway-1', x: 7.5, y: 24.0, z: -3333, w: 13.0, d: 3.4 },
    { id: 'atr-walkway-2', x: -5.0, y: 34.0, z: -3347, w: 14.0, d: 3.4 },
    { id: 'atr-walkway-3', x: 5.5, y: 44.0, z: -3331, w: 13.5, d: 3.4 },
    { id: 'atr-walkway-4', x: -2.0, y: 54.0, z: -3342, w: 15.0, d: 3.6 },
  ];
  const hazardMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  const walkways: CollapsingWalkway[] = [];
  for (let i = 0; i < walkwayConfigs.length; i++) {
    const wc = walkwayConfigs[i];
    const wg = new THREE.Group();
    wg.userData.noMerge = true;
    wg.position.set(wc.x, wc.y, wc.z);
    const deck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wc.w, 0.45, wc.d)),
      balconyDeckMat,
    );
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wc.w * 0.96, 0.1, wc.d + 0.08)),
      hazardMat,
    );
    stripe.position.y = 0.06;
    wg.add(deck, stripe);
    root.add(wg);

    addCol(
      wc.id,
      wc.x - wc.w * 0.5,
      wc.x + wc.w * 0.5,
      wc.y - 0.45,
      wc.y + 0.25,
      wc.z - wc.d * 0.5,
      wc.z + wc.d * 0.5,
      'walkway',
      false,
    );

    walkways.push({
      id: wc.id,
      meshGroup: wg,
      colliderId: wc.id,
      minX: wc.x - wc.w * 0.5,
      maxX: wc.x + wc.w * 0.5,
      minZ: wc.z - wc.d * 0.5,
      maxZ: wc.z + wc.d * 0.5,
      baseY: wc.y,
      currentY: wc.y,
      fallVelY: 0,
      rotX: 0,
      rotZ: 0,
      rotVelX: (i % 2 === 0 ? 1 : -1) * 0.42,
      rotVelZ: (i % 2 === 0 ? -1 : 1) * 0.35,
      triggered: false,
      settled: false,
      hitCooldown: 0,
    });
  }

  // =========================================================================
  // 7. HUNDREDS OF GLASS PANES (SINGLE INSTANCED MESH)
  // =========================================================================
  const paneRecords: GlassPaneRecord[] = [];
  const paneMatrices: THREE.Matrix4[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();

  const pushPane = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    rotX = 0,
    rotY = 0,
  ) => {
    paneRecords.push({ centerX: cx, centerY: cy, centerZ: cz, shattered: false });
    tmpP.set(cx, cy, cz);
    tmpEuler.set(rotX, rotY, 0);
    tmpQ.setFromEuler(tmpEuler);
    tmpS.set(sx, sy, sz);
    tmpM.compose(tmpP, tmpQ, tmpS);
    paneMatrices.push(tmpM.clone());
  };

  for (let f = 0; f < ATRIUM_FLOORS; f++) {
    const cy = (f + 0.5) * ATRIUM_FLOOR_HEIGHT;
    const h = ATRIUM_FLOOR_HEIGHT - 0.36;
    for (let c = 0; c < colsPerSide; c++) {
      const cx = ATRIUM_MIN_X + (c + 0.5) * stepX;
      // North wall panes
      pushPane(cx, cy, ATRIUM_MIN_Z, stepX - 0.46, h, 0.08);
      // South wall panes (skip bottom lobby floor behind doorway wall)
      if (f >= 1) {
        pushPane(cx, cy, ATRIUM_MAX_Z, stepX - 0.46, h, 0.08);
      }
      const cz = ATRIUM_MIN_Z + (c + 0.5) * stepZ;
      // West & East wall panes
      pushPane(ATRIUM_MIN_X, cy, cz, 0.08, h, stepZ - 0.46);
      pushPane(ATRIUM_MAX_X, cy, cz, 0.08, h, stepZ - 0.46);
    }
  }
  // Skylight roof glass panels
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      pushPane(
        ATRIUM_CENTER_X + gx * 12,
        ATRIUM_ROOF_Y + 3.6 - (Math.abs(gx) + Math.abs(gz)) * 0.7,
        ATRIUM_CENTER_Z + gz * 12,
        13.5,
        0.1,
        13.5,
      );
    }
  }

  const paneGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const paneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.65,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  const glassPaneInstanced = new THREE.InstancedMesh(
    paneGeo,
    paneMat,
    paneRecords.length,
  );
  glassPaneInstanced.userData.noMerge = true;
  glassPaneInstanced.frustumCulled = false;
  for (let i = 0; i < paneMatrices.length; i++) {
    glassPaneInstanced.setMatrixAt(i, paneMatrices[i]);
  }
  glassPaneInstanced.instanceMatrix.needsUpdate = true;
  root.add(glassPaneInstanced);

  // =========================================================================
  // 8. DRAKE'S RISING BLUE-WHITE SONIC SHOCKWAVE RING
  // =========================================================================
  const shockwaveGroup = new THREE.Group();
  shockwaveGroup.userData.noMerge = true;
  shockwaveGroup.visible = false;
  shockwaveGroup.position.set(ATRIUM_CENTER_X, -2, ATRIUM_CENTER_Z);
  root.add(shockwaveGroup);

  const shockOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const shockInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const shockTorus = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(23.5, 0.85, 12, 48)),
    shockOuterMat,
  );
  shockTorus.rotation.x = Math.PI * 0.5;
  const shockDisc = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(4.0, 23.0, 48)),
    shockInnerMat,
  );
  shockDisc.rotation.x = Math.PI * 0.5;
  const shockHalo = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(23.5, 21.0, 4.2, 42, 1, true)),
    shockInnerMat,
  );
  shockwaveGroup.add(shockTorus, shockDisc, shockHalo);

  // =========================================================================
  // 9. INSTANCED FALLING GLASS SHARDS, HEAVY FRAME CHUNKS, DROPLETS & SPARKS
  // =========================================================================
  const SHARD_COUNT = 420;
  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));
  const shardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      roughness: 0.08,
      metalness: 0.85,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    }),
  );
  const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
  shardInstanced.userData.noMerge = true;
  shardInstanced.visible = false;
  shardInstanced.frustumCulled = false;
  root.add(shardInstanced);

  const shardStates: FallingShardState[] = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    shardStates.push({
      x: ATRIUM_MIN_X + 2 + Math.random() * (atriumW - 4),
      y: 8 + Math.random() * (ATRIUM_ROOF_Y - 6),
      z: ATRIUM_MIN_Z + 2 + Math.random() * (atriumD - 4),
      vy: -(11 + Math.random() * 14),
      vx: (Math.random() - 0.5) * 4.2,
      vz: (Math.random() - 0.5) * 4.2,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 7.5,
      vry: (Math.random() - 0.5) * 7.5,
      vrz: (Math.random() - 0.5) * 7.5,
      scaleX: 0.45 + Math.random() * 1.1,
      scaleY: 0.9 + Math.random() * 1.8,
      scaleZ: 0.14 + Math.random() * 0.25,
    });
  }

  const CHUNK_COUNT = 26;
  const chunkGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const chunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x1e293b,
      roughness: 0.45,
      metalness: 0.78,
    }),
  );
  const chunkInstanced = new THREE.InstancedMesh(chunkGeo, chunkMat, CHUNK_COUNT);
  chunkInstanced.userData.noMerge = true;
  chunkInstanced.visible = false;
  chunkInstanced.frustumCulled = false;
  root.add(chunkInstanced);

  const chunkStates: FallingChunkState[] = [];
  for (let i = 0; i < CHUNK_COUNT; i++) {
    chunkStates.push({
      x: ATRIUM_MIN_X + 3.5 + Math.random() * (atriumW - 7),
      y: 18 + Math.random() * (ATRIUM_ROOF_Y - 12),
      z: ATRIUM_MIN_Z + 3.5 + Math.random() * (atriumD - 7),
      vy: -(13 + Math.random() * 9),
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rz: Math.random() * Math.PI,
      vrx: (Math.random() - 0.5) * 3.2,
      vry: (Math.random() - 0.5) * 3.2,
      scaleX: 1.5 + Math.random() * 2.1,
      scaleY: 0.45 + Math.random() * 0.4,
      scaleZ: 0.65 + Math.random() * 0.85,
    });
  }

  // Water droplets from broken sprinklers (concentrated near skybridge & upper shaft)
  const DROPLET_COUNT = 220;
  const dropletGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const dropletMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbfe9ff,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const dropletInstanced = new THREE.InstancedMesh(dropletGeo, dropletMat, DROPLET_COUNT);
  dropletInstanced.userData.noMerge = true;
  dropletInstanced.visible = false;
  dropletInstanced.frustumCulled = false;
  root.add(dropletInstanced);

  const dropletStates: FloatingParticleState[] = [];
  for (let i = 0; i < DROPLET_COUNT; i++) {
    dropletStates.push({
      x: -14 + Math.random() * 28,
      y: 44 + Math.random() * 27,
      z: -3359 + Math.random() * 26,
      vy: -(9 + Math.random() * 6),
      vx: (Math.random() - 0.5) * 1.4,
      vz: (Math.random() - 0.5) * 1.4,
      scale: 0.7 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Glowing star-like sparks
  const SPARK_COUNT = 160;
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.14, 0));
  const sparkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
    }),
  );
  const sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
  sparkInstanced.userData.noMerge = true;
  sparkInstanced.visible = false;
  sparkInstanced.frustumCulled = false;
  root.add(sparkInstanced);

  const sparkStates: FloatingParticleState[] = [];
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkStates.push({
      x: -15 + Math.random() * 30,
      y: 48 + Math.random() * 23,
      z: -3359 + Math.random() * 26,
      vy: -(4 + Math.random() * 5),
      vx: (Math.random() - 0.5) * 3.8,
      vz: (Math.random() - 0.5) * 3.8,
      scale: 0.65 + Math.random() * 0.95,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // =========================================================================
  // 10. BRIAN ("TEMPO" — YELLOW SPEEDSTER) RIG & YELLOW SPEED STREAKS
  // =========================================================================
  const charPool = new CharacterAssetPool();
  const brianRig = new HumanoidRig(
    charPool,
    {
      gender: 'male',
      bodyType: 'athletic',
      faceShape: 'oval',
      hairStyle: 'slickBack',
      clothingCategory: 'streetwear',
      lowerGarment: 'pants',
      footwear: 'sneakers',
      armorStyle: 'civilian',
      skinColor: 0xe6b89c,
      hairColor: 0x1c1917,
      shirtColor: 0x0f172a,
      jacketColor: 0xfacc15,
      pantsColor: 0x1e293b,
      shoeColor: 0x0f172a,
      accentColor: 0xfde047,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
    },
    false,
  );
  brianRig.setDetailLevel(0);
  brianRig.root.userData.noMerge = true;
  brianRig.root.visible = false;
  root.add(brianRig.root);

  const streakMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const streakMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.95, 1.0)),
    streakMat,
  );
  streakMesh.userData.noMerge = true;
  streakMesh.visible = false;
  root.add(streakMesh);

  // =========================================================================
  // 11. OBJECTIVE BEACON
  // =========================================================================
  const objectiveBeacon = new THREE.Group();
  objectiveBeacon.userData.noMerge = true;
  root.add(objectiveBeacon);

  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const beaconBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beaconRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.55, 0.78, 24)),
    beaconMat,
  );
  beaconRing.rotation.x = -Math.PI * 0.5;
  beaconRing.position.y = 0.08;
  const beaconBeam = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.5, 3.0, 16, 1, true)),
    beaconBeamMat,
  );
  beaconBeam.position.y = 1.5;
  const beaconDiamond = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.34, 0)),
    beaconMat,
  );
  beaconDiamond.position.y = 2.4;
  objectiveBeacon.add(beaconRing, beaconBeam, beaconDiamond);

  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  let paneNeedsUpdate = false;
  let shardHitCooldown = 0;
  let chunkHitCooldown = 0;

  return {
    root,
    colliderIds,
    glowAnchors,
    keycardDeskPos: deskPos,
    keycardPickupPos,
    skybridgeLandingPos,
    skybridgeLandingBox: {
      minX: skybridgeMinX,
      maxX: skybridgeMaxX,
      minZ: skybridgeMinZ,
      maxZ: skybridgeMaxZ,
      minY: SKYBRIDGE_Y - 0.6,
    },
    walkways,
    objectiveBeacon,
    takeKeycardVisual: () => {
      keycardGroup.visible = false;
    },
    setAlarmState: (alarm: boolean, intensity: number) => {
      const pulse = alarm ? 0.45 + 0.55 * intensity : 0.45;
      emergencyRedMat.color.setRGB(pulse, 0.08 * pulse, 0.14 * pulse);
    },
    updateShockwave: (shockwaveY: number, active: boolean, timeSec: number) => {
      shockwaveGroup.visible = active;
      if (!active) return 0;
      shockwaveGroup.position.y = shockwaveY;
      const wobble = 1.0 + Math.sin(timeSec * 22) * 0.035;
      shockwaveGroup.scale.set(wobble, 1, wobble);

      let newlyShattered = 0;
      for (let i = 0; i < paneRecords.length; i++) {
        const p = paneRecords[i];
        if (!p.shattered && p.centerY <= shockwaveY + 0.8) {
          p.shattered = true;
          glassPaneInstanced.setMatrixAt(i, zeroMatrix);
          paneNeedsUpdate = true;
          newlyShattered++;
        }
      }
      if (paneNeedsUpdate) {
        glassPaneInstanced.instanceMatrix.needsUpdate = true;
        paneNeedsUpdate = false;
      }
      return newlyShattered;
    },
    shatterAllRemainingPanes: () => {
      let changed = false;
      for (let i = 0; i < paneRecords.length; i++) {
        if (!paneRecords[i].shattered) {
          paneRecords[i].shattered = true;
          glassPaneInstanced.setMatrixAt(i, zeroMatrix);
          changed = true;
        }
      }
      if (changed) {
        glassPaneInstanced.instanceMatrix.needsUpdate = true;
      }
      shockwaveGroup.visible = false;
    },
    updateDebris: (
      worldDt: number,
      realTimeSec: number,
      playerPos: THREE.Vector3,
      rainShardsActive: boolean,
      frozen: boolean,
    ) => {
      shardInstanced.visible = rainShardsActive;
      chunkInstanced.visible = rainShardsActive;
      dropletInstanced.visible = rainShardsActive;
      sparkInstanced.visible = rainShardsActive;

      let shardDamage = 0;
      let chunkDamage = 0;
      let walkwayDamage = 0;
      let collapsedWalkwayPos: THREE.Vector3 | null = null;

      if (!rainShardsActive) {
        return { shardDamage, chunkDamage, walkwayDamage, collapsedWalkwayPos };
      }

      // Subtle shimmer pulse on stationary keycard halo if still present
      if (keycardGroup.visible) {
        const ks = 0.88 + 0.16 * Math.sin(realTimeSec * 4.5);
        keycardHalo.scale.set(ks, ks, 1);
        keycardBody.rotation.y = realTimeSec * 1.4;
      }

      shardHitCooldown = Math.max(0, shardHitCooldown - (frozen ? 0 : Math.max(worldDt, 0.004)));
      chunkHitCooldown = Math.max(0, chunkHitCooldown - (frozen ? 0 : Math.max(worldDt, 0.004)));

      // Update falling glass shards
      for (let i = 0; i < SHARD_COUNT; i++) {
        const s = shardStates[i];
        if (!frozen && worldDt > 0) {
          s.y += s.vy * worldDt;
          s.x += s.vx * worldDt;
          s.z += s.vz * worldDt;
          s.rx += s.vrx * worldDt;
          s.ry += s.vry * worldDt;
          s.rz += s.vrz * worldDt;
          if (s.y < 0.4) {
            s.y = ATRIUM_ROOF_Y + Math.random() * 5;
            s.x = ATRIUM_MIN_X + 2 + Math.random() * (atriumW - 4);
            s.z = ATRIUM_MIN_Z + 2 + Math.random() * (atriumD - 4);
          }

          // Check player hit radius during ascent
          if (shardHitCooldown <= 0 && playerPos.y > 2.0 && playerPos.y < SKYBRIDGE_Y - 0.5) {
            const dx = s.x - playerPos.x;
            const dy = s.y - (playerPos.y + 0.9);
            const dz = s.z - playerPos.z;
            if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
              shardDamage += 7;
              shardHitCooldown = 0.42;
              s.y = ATRIUM_ROOF_Y + 2;
            }
          }
        }

        tmpP.set(s.x, s.y, s.z);
        tmpEuler.set(s.rx, s.ry, s.rz);
        tmpQ.setFromEuler(tmpEuler);
        const glint = frozen ? 1.0 : 0.92 + 0.14 * Math.sin(realTimeSec * 8 + i);
        tmpS.set(s.scaleX * glint, s.scaleY * glint, s.scaleZ);
        tmpM.compose(tmpP, tmpQ, tmpS);
        shardInstanced.setMatrixAt(i, tmpM);
      }
      shardInstanced.instanceMatrix.needsUpdate = true;

      // Update heavy falling metal frame chunks
      for (let i = 0; i < CHUNK_COUNT; i++) {
        const c = chunkStates[i];
        if (!frozen && worldDt > 0) {
          c.y += c.vy * worldDt;
          c.rx += c.vrx * worldDt;
          c.ry += c.vry * worldDt;
          if (c.y < 0.8) {
            c.y = ATRIUM_ROOF_Y + 3 + Math.random() * 4;
            c.x = ATRIUM_MIN_X + 3.5 + Math.random() * (atriumW - 7);
            c.z = ATRIUM_MIN_Z + 3.5 + Math.random() * (atriumD - 7);
          }

          if (chunkHitCooldown <= 0 && playerPos.y > 2.0 && playerPos.y < SKYBRIDGE_Y - 0.5) {
            const dx = c.x - playerPos.x;
            const dy = c.y - (playerPos.y + 0.9);
            const dz = c.z - playerPos.z;
            if (dx * dx + dy * dy + dz * dz < 1.9 * 1.9) {
              chunkDamage += 24;
              chunkHitCooldown = 0.78;
            }
          }
        }
        tmpP.set(c.x, c.y, c.z);
        tmpEuler.set(c.rx, c.ry, c.rz);
        tmpQ.setFromEuler(tmpEuler);
        tmpS.set(c.scaleX, c.scaleY, c.scaleZ);
        tmpM.compose(tmpP, tmpQ, tmpS);
        chunkInstanced.setMatrixAt(i, tmpM);
      }
      chunkInstanced.instanceMatrix.needsUpdate = true;

      // Update sprinkler water droplets
      for (let i = 0; i < DROPLET_COUNT; i++) {
        const d = dropletStates[i];
        if (!frozen && worldDt > 0) {
          d.y += d.vy * worldDt;
          d.x += d.vx * worldDt;
          d.z += d.vz * worldDt;
          if (d.y < 1.0) {
            d.y = ATRIUM_ROOF_Y + 0.5;
            d.x = -14 + Math.random() * 28;
            d.z = -3359 + Math.random() * 26;
          }
        }
        tmpP.set(d.x, d.y, d.z);
        tmpQ.identity();
        tmpS.set(d.scale, d.scale * 1.65, d.scale);
        tmpM.compose(tmpP, tmpQ, tmpS);
        dropletInstanced.setMatrixAt(i, tmpM);
      }
      dropletInstanced.instanceMatrix.needsUpdate = true;

      // Update hanging/falling sparks
      for (let i = 0; i < SPARK_COUNT; i++) {
        const sp = sparkStates[i];
        if (!frozen && worldDt > 0) {
          sp.y += sp.vy * worldDt;
          sp.x += sp.vx * worldDt;
          sp.z += sp.vz * worldDt;
          if (sp.y < 2.0) {
            sp.y = ATRIUM_ROOF_Y - 1;
            sp.x = -15 + Math.random() * 30;
            sp.z = -3359 + Math.random() * 26;
          }
        }
        tmpP.set(sp.x, sp.y, sp.z);
        tmpEuler.set(realTimeSec * (frozen ? 0 : 4), sp.phase, 0);
        tmpQ.setFromEuler(tmpEuler);
        const starScale = sp.scale * (frozen ? 1.15 : 0.9 + 0.25 * Math.sin(realTimeSec * 12 + sp.phase));
        tmpS.setScalar(starScale);
        tmpM.compose(tmpP, tmpQ, tmpS);
        sparkInstanced.setMatrixAt(i, tmpM);
      }
      sparkInstanced.instanceMatrix.needsUpdate = true;

      // Trigger & drop collapsible walkways as player passes upward
      for (let i = 0; i < walkways.length; i++) {
        const w = walkways[i];
        if (!w.triggered && playerPos.y >= w.baseY - 3.4) {
          w.triggered = true;
          collision.removeBox(w.colliderId);
          collapsedWalkwayPos = new THREE.Vector3(
            (w.minX + w.maxX) * 0.5,
            w.baseY,
            (w.minZ + w.maxZ) * 0.5,
          );
        }
        if (w.triggered && !w.settled && !frozen && worldDt > 0) {
          w.fallVelY -= 16 * worldDt;
          w.currentY += w.fallVelY * worldDt;
          w.rotX += w.rotVelX * worldDt;
          w.rotZ += w.rotVelZ * worldDt;
          w.hitCooldown = Math.max(0, w.hitCooldown - worldDt);

          if (
            w.hitCooldown <= 0 &&
            playerPos.x >= w.minX - 0.6 &&
            playerPos.x <= w.maxX + 0.6 &&
            playerPos.z >= w.minZ - 0.6 &&
            playerPos.z <= w.maxZ + 0.6 &&
            Math.abs(playerPos.y + 0.8 - w.currentY) < 1.35
          ) {
            walkwayDamage += 28;
            w.hitCooldown = 0.85;
          }

          if (w.currentY <= 0.6) {
            w.currentY = 0.6;
            w.settled = true;
          }
          w.meshGroup.position.y = w.currentY;
          w.meshGroup.rotation.x = w.rotX;
          w.meshGroup.rotation.z = w.rotZ;
        }
      }

      return { shardDamage, chunkDamage, walkwayDamage, collapsedWalkwayPos };
    },
    updateBrianVisual: (
      visible: boolean,
      pos: THREE.Vector3,
      yaw: number,
      walkSpeed: number,
      reachProgress: number,
      dt: number,
    ) => {
      brianRig.root.visible = visible;
      if (!visible) return;
      brianRig.root.position.copy(pos);
      brianRig.root.rotation.y = yaw;
      brianRig.updatePose(dt, walkSpeed > 0.1 ? 'walk' : 'idle', walkSpeed);

      // Override arms into relaxed "hands in pockets" stroll, or extend right arm to take keycard
      brianRig.leftArmPivot.rotation.set(-0.18, 0.14, 0.22);
      brianRig.leftForearmPivot.rotation.set(-0.72, 0.0, -0.34);

      if (reachProgress > 0.01) {
        const ease = Math.sin(reachProgress * Math.PI);
        brianRig.rightArmPivot.rotation.set(
          THREE.MathUtils.lerp(-0.18, -1.35, ease),
          0,
          THREE.MathUtils.lerp(-0.22, -0.05, ease),
        );
        brianRig.rightForearmPivot.rotation.set(
          THREE.MathUtils.lerp(-0.72, -0.25, ease),
          0,
          THREE.MathUtils.lerp(0.34, 0.05, ease),
        );
      } else {
        brianRig.rightArmPivot.rotation.set(-0.18, -0.14, -0.22);
        brianRig.rightForearmPivot.rotation.set(-0.72, 0.0, 0.34);
      }
    },
    showBrianStreak: (
      active: boolean,
      from: THREE.Vector3,
      to: THREE.Vector3,
      alpha: number,
    ) => {
      streakMesh.visible = active;
      if (!active) return;
      const mid = new THREE.Vector3().lerpVectors(from, to, 0.5);
      mid.y += 1.05;
      const dist = Math.max(0.5, from.distanceTo(to));
      streakMesh.position.copy(mid);
      streakMesh.scale.set(0.35 + alpha * 0.25, 1.15, dist);
      streakMesh.lookAt(to.x, mid.y, to.z);
      streakMat.opacity = Math.max(0, Math.min(1, alpha));
    },
    updateObjectiveBeacon: (target: THREE.Vector3 | null, timeSec: number) => {
      if (target) {
        objectiveBeacon.visible = true;
        objectiveBeacon.position.copy(target);
        beaconDiamond.position.y = 2.2 + Math.sin(timeSec * 3.4) * 0.25;
        beaconDiamond.rotation.y = timeSec * 1.9;
        const s = 0.85 + 0.24 * Math.sin(timeSec * 4.2);
        beaconRing.scale.set(s, s, 1);
      } else {
        objectiveBeacon.visible = false;
      }
    },
    dispose: () => {
      collision.removeBoxes(colliderIds);
      brianRig.dispose();
      charPool.dispose();
      if (root.parent) {
        root.parent.remove(root);
      }
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
      for (let i = 0; i < textures.length; i++) textures[i].dispose();
    },
  };
}
