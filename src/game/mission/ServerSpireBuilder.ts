import * as THREE from 'three';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { LabGlowAnchor } from './KillaLabBuilder';

export const SPIRE_CENTER_X = 0;
export const SPIRE_CENTER_Z = -3520;
export const SPIRE_RADIUS = 22.0;
export const SPIRE_HEIGHT = 32.0;
export const SPIRE_FLOOR_Y = 0;
export const SPIRE_WALKWAY_1_Y = 8.4;
export const SPIRE_WALKWAY_2_Y = 17.0;

export const SPIRE_BOUNDS = {
  minX: -22.5,
  maxX: 22.5,
  minZ: SPIRE_CENTER_Z - 23.0,
  maxZ: SPIRE_CENTER_Z + 22.5,
} as const;

export const SPIRE_EXTERIOR_BOUNDS = {
  minX: -50,
  maxX: 50,
  minZ: SPIRE_CENTER_Z - 95,
  maxZ: SPIRE_CENTER_Z + 30,
} as const;

export interface DestructibleServerRack {
  id: string;
  group: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
  position: THREE.Vector3;
  baseY: number;
  radius: number;
  colliderId: string;
  intact: boolean;
  hp: number;
  maxHp: number;
  toppleProgress: number;
  toppleDirX: number;
  toppleDirZ: number;
  flickerTimer: number;
  sparkTimer: number;
}

interface HangingCableVisual {
  mesh: THREE.Mesh;
  phase: number;
  baseRotX: number;
  baseRotZ: number;
}

interface GlassBurstShard {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
}

interface CeilingDebrisChunk {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
}

export interface MarkBossVisual {
  root: THREE.Group;
  rig: HumanoidRig;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  chargeBeam: THREE.Mesh;
  chargeBeamMat: THREE.MeshBasicMaterial;
  update: (
    dt: number,
    pose: HumanoidPose,
    moveSpeed: number,
    isFlying: boolean,
    isCrouched: boolean,
    chargeGlow: number,
    timeSec: number,
  ) => void;
}

export interface ServerSpireLayout {
  root: THREE.Group;
  consolePos: THREE.Vector3;
  entryPos: THREE.Vector3;
  racks: DestructibleServerRack[];
  markVisual: MarkBossVisual;
  glowAnchors: LabGlowAnchor[];
  windowCenterPos: THREE.Vector3;
  setConsoleState: (state: 'idle' | 'scanning' | 'alert', timeSec: number) => void;
  triggerCeilingCollapse: () => void;
  revealFloorCracks: (pos: THREE.Vector3) => void;
  damageRack: (
    rack: DestructibleServerRack,
    amount: number,
    impulseDir: THREE.Vector3,
  ) => boolean;
  smashNearestRack: (
    pos: THREE.Vector3,
    impulseDir: THREE.Vector3,
    maxDist?: number,
  ) => DestructibleServerRack | null;
  triggerWindowShatter: () => void;
  updateVisuals: (dt: number, timeSec: number) => void;
  updateObjectiveBeacon: (target: THREE.Vector3 | null, timeSec: number) => void;
  dispose: () => void;
}

function makeServerRackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09111d';
  ctx.fillRect(0, 0, 256, 512);

  // Server blade bays
  for (let row = 0; row < 16; row++) {
    const y = 14 + row * 30;
    ctx.fillStyle = '#0f1c2e';
    ctx.fillRect(18, y, 220, 24);
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, y, 220, 24);

    // Glowing blue LED strips & activity dots
    ctx.fillStyle = row % 3 === 0 ? '#38bdf8' : '#0ea5e9';
    ctx.fillRect(28, y + 8, 92, 6);

    for (let d = 0; d < 5; d++) {
      ctx.fillStyle = (row + d) % 4 === 0 ? '#93c5fd' : '#0284c7';
      ctx.fillRect(142 + d * 16, y + 8, 8, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpireFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1320';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric tech rings
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 3;
  for (const r of [64, 128, 192, 238]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial panel lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 44, 256 + Math.sin(a) * 44);
    ctx.lineTo(256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkylineWindowsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 8; y < 248; y += 12) {
    for (let x = 8; x < 120; x += 14) {
      const rnd = ((x * 37 + y * 19) % 100) / 100;
      if (rnd < 0.28) continue;
      if (rnd > 0.88) {
        ctx.fillStyle = '#ff6b00';
      } else if (rnd > 0.65) {
        ctx.fillStyle = '#38bdf8';
      } else {
        ctx.fillStyle = '#e0f2fe';
      }
      ctx.fillRect(x, y, 8, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function buildServerSpireLevel(
  scene: THREE.Scene,
  collision: CollisionWorld,
): ServerSpireLayout {
  const root = new THREE.Group();
  root.name = 'mission2_server_spire';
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
  const floorTex = trackTex(makeSpireFloorTexture());
  const rackTex = trackTex(makeServerRackTexture());
  const skylineTex = trackTex(makeSkylineWindowsTexture());

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.34,
      metalness: 0.62,
    }),
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162030,
      roughness: 0.38,
      metalness: 0.78,
    }),
  );
  const frameSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263449,
      roughness: 0.3,
      metalness: 0.85,
    }),
  );
  const walkwayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2b3e,
      roughness: 0.48,
      metalness: 0.7,
    }),
  );
  const cableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1018,
      roughness: 0.72,
      metalness: 0.25,
    }),
  );
  const cyanNeonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const redAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2446,
      emissive: 0xff1e38,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    }),
  );
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.12,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // 1. Circular Floor & Ceiling Dome
  const floorGeo = trackGeo(new THREE.CylinderGeometry(SPIRE_RADIUS + 1.5, SPIRE_RADIUS + 1.5, 0.8, 40));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(SPIRE_CENTER_X, -0.4, SPIRE_CENTER_Z);
  staticGroup.add(floorMesh);
  addCol(
    'spire-floor-main',
    SPIRE_CENTER_X - 25,
    SPIRE_CENTER_X + 25,
    -1.2,
    0,
    SPIRE_CENTER_Z - 25,
    SPIRE_CENTER_Z + 25,
    'floor',
  );

  // Ceiling ring + central skylight/hatch area
  const ceilingRingGeo = trackGeo(
    new THREE.CylinderGeometry(SPIRE_RADIUS + 1.5, SPIRE_RADIUS + 1.5, 1.0, 40, 1, true),
  );
  const ceilingCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0e1726,
      roughness: 0.55,
      metalness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  const ceilingOuter = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(5.6, SPIRE_RADIUS + 1.4, 36)),
    ceilingCapMat,
  );
  ceilingOuter.rotation.x = Math.PI * 0.5;
  ceilingOuter.position.set(SPIRE_CENTER_X, SPIRE_HEIGHT, SPIRE_CENTER_Z);
  staticGroup.add(ceilingOuter);
  void ceilingRingGeo;

  // Breakable ceiling hatch (blasts open when Mark crashes in!)
  const ceilingHatchGroup = new THREE.Group();
  ceilingHatchGroup.position.set(SPIRE_CENTER_X, SPIRE_HEIGHT, SPIRE_CENTER_Z - 3.6);
  root.add(ceilingHatchGroup);
  const hatchPanel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.6, 5.6, 0.45, 20)),
    darkSteelMat,
  );
  ceilingHatchGroup.add(hatchPanel);
  const hatchTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(5.5, 0.14, 8, 28)),
    cyanNeonMat,
  );
  hatchTrim.rotation.x = Math.PI * 0.5;
  hatchTrim.position.y = -0.22;
  ceilingHatchGroup.add(hatchTrim);

  addCol(
    'spire-ceiling-cap',
    SPIRE_CENTER_X - 25,
    SPIRE_CENTER_X + 25,
    SPIRE_HEIGHT,
    SPIRE_HEIGHT + 1.2,
    SPIRE_CENTER_Z - 25,
    SPIRE_CENTER_Z + 25,
    'ceiling',
  );

  // 2. Circular Perimeter Wall Segments (South/East/West solid ribbed wall + North Giant Windows!)
  // Angle convention: angle = 0 is +Z (south entrance), Math.PI is -Z (north window panorama)
  const WALL_SEGMENTS = 28;
  const WINDOW_HALF_ARC = 1.04; // ~120 deg panoramic window facing -Z
  const windowBreakablePanes: THREE.Mesh[] = [];
  const wallSegGeo = trackGeo(new THREE.BoxGeometry(5.3, SPIRE_HEIGHT, 0.9));
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.65, SPIRE_HEIGHT, 1.35));
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.32, SPIRE_HEIGHT, 0.55));
  const paneGeo = trackGeo(new THREE.BoxGeometry(4.9, SPIRE_HEIGHT - 1.2, 0.12));

  for (let i = 0; i < WALL_SEGMENTS; i++) {
    const theta = (i / WALL_SEGMENTS) * Math.PI * 2;
    // Direction vector: x = sin(theta), z = cos(theta)
    // North (-Z) is theta = Math.PI
    const distFromNorth = Math.abs(
      Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI)),
    );
    const wx = SPIRE_CENTER_X + Math.sin(theta) * SPIRE_RADIUS;
    const wz = SPIRE_CENTER_Z + Math.cos(theta) * SPIRE_RADIUS;
    const yaw = theta;

    if (distFromNorth < WINDOW_HALF_ARC) {
      // Huge floor-to-ceiling window bay!
      const mullion = new THREE.Mesh(mullionGeo, frameSteelMat);
      mullion.position.set(wx, SPIRE_HEIGHT * 0.5, wz);
      mullion.rotation.y = yaw;
      staticGroup.add(mullion);

      // Horizontal transoms at walkway levels
      for (const ty of [SPIRE_WALKWAY_1_Y, SPIRE_WALKWAY_2_Y, SPIRE_HEIGHT - 0.6]) {
        const trans = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(5.1, 0.28, 0.45)),
          frameSteelMat,
        );
        trans.position.set(wx, ty, wz);
        trans.rotation.y = yaw;
        staticGroup.add(trans);
      }

      const pane = new THREE.Mesh(paneGeo, windowGlassMat);
      pane.position.set(wx, SPIRE_HEIGHT * 0.5, wz);
      pane.rotation.y = yaw;
      root.add(pane);
      windowBreakablePanes.push(pane);

      // Collision box for window (id 'spire-window-*' so we can open it during ending cutscene!)
      addCol(
        `spire-window-col-${i}`,
        wx - 2.2,
        wx + 2.2,
        0,
        SPIRE_HEIGHT,
        wz - 2.2,
        wz + 2.2,
        'window',
        true,
      );
    } else {
      // Solid paneled spire wall + ribbed column + cyan vertical light strip
      const seg = new THREE.Mesh(wallSegGeo, darkSteelMat);
      seg.position.set(wx, SPIRE_HEIGHT * 0.5, wz);
      seg.rotation.y = yaw;
      staticGroup.add(seg);

      const rib = new THREE.Mesh(ribGeo, frameSteelMat);
      rib.position.set(
        SPIRE_CENTER_X + Math.sin(theta) * (SPIRE_RADIUS - 0.4),
        SPIRE_HEIGHT * 0.5,
        SPIRE_CENTER_Z + Math.cos(theta) * (SPIRE_RADIUS - 0.4),
      );
      rib.rotation.y = yaw;
      staticGroup.add(rib);

      if (i % 2 === 0) {
        const strip = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.14, SPIRE_HEIGHT - 2.4, 0.14)),
          cyanNeonMat,
        );
        strip.position.set(
          SPIRE_CENTER_X + Math.sin(theta) * (SPIRE_RADIUS - 0.9),
          SPIRE_HEIGHT * 0.5,
          SPIRE_CENTER_Z + Math.cos(theta) * (SPIRE_RADIUS - 0.9),
        );
        strip.rotation.y = yaw;
        staticGroup.add(strip);
      }

      addCol(
        `spire-wall-col-${i}`,
        wx - 2.2,
        wx + 2.2,
        0,
        SPIRE_HEIGHT,
        wz - 2.2,
        wz + 2.2,
        'wall',
        true,
      );
    }
  }

  // Entry blast door detail on South wall (theta = 0 -> +Z)
  const entryDoor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 4.2, 0.5)),
    frameSteelMat,
  );
  entryDoor.position.set(SPIRE_CENTER_X, 2.1, SPIRE_CENTER_Z + SPIRE_RADIUS - 0.55);
  staticGroup.add(entryDoor);
  const entryTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.6, 0.16, 0.6)),
    redAccentMat,
  );
  entryTrim.position.set(SPIRE_CENTER_X, 4.25, SPIRE_CENTER_Z + SPIRE_RADIUS - 0.55);
  staticGroup.add(entryTrim);

  // 3. Multi-Level Metal Walkways (Level 1 @ 8.4m, Level 2 @ 17.0m) along South/East/West arc
  const walkwayArcSegments = 16;
  const deckGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.42, 4.4));
  const railGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.95, 0.1));
  for (const levelY of [SPIRE_WALKWAY_1_Y, SPIRE_WALKWAY_2_Y]) {
    for (let s = 0; s < walkwayArcSegments; s++) {
      const theta = -1.78 + (s / (walkwayArcSegments - 1)) * 3.56; // Centered around South (0)
      const rMid = SPIRE_RADIUS - 2.5;
      const px = SPIRE_CENTER_X + Math.sin(theta) * rMid;
      const pz = SPIRE_CENTER_Z + Math.cos(theta) * rMid;

      const deck = new THREE.Mesh(deckGeo, walkwayMat);
      deck.position.set(px, levelY - 0.21, pz);
      deck.rotation.y = theta;
      staticGroup.add(deck);

      const rail = new THREE.Mesh(railGeo, frameSteelMat);
      rail.position.set(
        SPIRE_CENTER_X + Math.sin(theta) * (rMid - 2.05),
        levelY + 0.48,
        SPIRE_CENTER_Z + Math.cos(theta) * (rMid - 2.05),
      );
      rail.rotation.y = theta;
      staticGroup.add(rail);

      const rimLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(5.5, 0.08, 0.12)),
        cyanNeonMat,
      );
      rimLight.position.set(
        SPIRE_CENTER_X + Math.sin(theta) * (rMid - 2.1),
        levelY - 0.12,
        SPIRE_CENTER_Z + Math.cos(theta) * (rMid - 2.1),
      );
      rimLight.rotation.y = theta;
      staticGroup.add(rimLight);

      addCol(
        `spire-walkway-${levelY}-${s}`,
        px - 2.35,
        px + 2.35,
        levelY - 0.45,
        levelY,
        pz - 2.35,
        pz + 2.35,
        'walkable',
      );
    }
  }

  // 4. Thick Hanging Cables from the Ceiling
  const hangingCables: HangingCableVisual[] = [];
  for (let c = 0; c < 10; c++) {
    const angle = (c / 10) * Math.PI * 2 + 0.22;
    const rStart = 4.2 + (c % 2) * 3.6;
    const rEnd = 14.5 + (c % 3) * 1.4;
    const dropY = 12.5 + (c % 3) * 3.8;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.sin(angle) * rStart, SPIRE_HEIGHT - 0.4, Math.cos(angle) * rStart),
      new THREE.Vector3(
        Math.sin(angle + 0.12) * ((rStart + rEnd) * 0.5),
        dropY,
        Math.cos(angle + 0.12) * ((rStart + rEnd) * 0.5),
      ),
      new THREE.Vector3(
        Math.sin(angle + 0.04) * rEnd,
        SPIRE_HEIGHT - 1.5,
        Math.cos(angle + 0.04) * rEnd,
      ),
    ]);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 16, 0.22 + (c % 2) * 0.09, 7, false));
    const cableMesh = new THREE.Mesh(tubeGeo, cableMat);
    cableMesh.position.set(SPIRE_CENTER_X, 0, SPIRE_CENTER_Z);
    root.add(cableMesh);
    hangingCables.push({
      mesh: cableMesh,
      phase: c * 0.77,
      baseRotX: 0,
      baseRotZ: 0,
    });
  }

  // 5. Central Control Console
  const consolePos = new THREE.Vector3(SPIRE_CENTER_X, 0, SPIRE_CENTER_Z);
  const consoleGroup = new THREE.Group();
  consoleGroup.position.copy(consolePos);
  root.add(consoleGroup);

  const dais = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.6, 3.0, 0.34, 24)),
    frameSteelMat,
  );
  dais.position.y = 0.17;
  consoleGroup.add(dais);
  addCol(
    'spire-console-dais',
    SPIRE_CENTER_X - 1.2,
    SPIRE_CENTER_X + 1.2,
    0,
    1.25,
    SPIRE_CENTER_Z - 1.0,
    SPIRE_CENTER_Z + 1.0,
    'console',
  );

  const consolePedestal = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.75, 1.15, 0.92)),
    darkSteelMat,
  );
  consolePedestal.position.set(0, 0.78, 0);
  consoleGroup.add(consolePedestal);

  const consoleScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0,
      roughness: 0.18,
    }),
  );
  const consoleScreen = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.52, 0.56, 0.08)),
    consoleScreenMat,
  );
  consoleScreen.position.set(0, 1.48, 0.18);
  consoleScreen.rotation.x = -0.58;
  consoleGroup.add(consoleScreen);

  const consoleHoloRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const consoleHoloRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.85, 1.04, 32)),
    consoleHoloRingMat,
  );
  consoleHoloRing.rotation.x = Math.PI * 0.5;
  consoleHoloRing.position.set(0, 2.05, 0);
  consoleGroup.add(consoleHoloRing);

  const consoleHoloRing2 = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.45, 0.58, 24)),
    consoleHoloRingMat,
  );
  consoleHoloRing2.rotation.x = Math.PI * 0.5;
  consoleHoloRing2.position.set(0, 2.35, 0);
  consoleGroup.add(consoleHoloRing2);

  // Floor Crack Visuals (hidden until Mark slams through ceiling)
  const floorCrackGroup = new THREE.Group();
  floorCrackGroup.visible = false;
  floorCrackGroup.position.set(SPIRE_CENTER_X, 0.03, SPIRE_CENTER_Z - 4.2);
  root.add(floorCrackGroup);
  const crackMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x04070d,
      transparent: true,
      opacity: 0.92,
    }),
  );
  for (let cr = 0; cr < 9; cr++) {
    const a = (cr / 9) * Math.PI * 2 + 0.18;
    const len = 2.4 + (cr % 3) * 1.1;
    const crack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.02, len)),
      crackMat,
    );
    crack.position.set(Math.sin(a) * len * 0.45, 0, Math.cos(a) * len * 0.45);
    crack.rotation.y = a;
    floorCrackGroup.add(crack);
  }

  // 6. Breakable Glowing Blue Server Racks (Ground & Level 1 Ring)
  const racks: DestructibleServerRack[] = [];
  const rackBodyGeo = trackGeo(new THREE.BoxGeometry(1.35, 3.05, 1.05));
  const rackFaceGeo = trackGeo(new THREE.PlaneGeometry(1.18, 2.82));
  const rackCapGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.18, 1.12));

  const createRack = (id: string, x: number, y: number, z: number, faceYaw: number) => {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(x, y, z);
    rackGroup.rotation.y = faceYaw;
    root.add(rackGroup);

    const body = new THREE.Mesh(rackBodyGeo, darkSteelMat);
    body.position.y = 1.525;
    rackGroup.add(body);

    const cap = new THREE.Mesh(rackCapGeo, frameSteelMat);
    cap.position.y = 3.12;
    rackGroup.add(cap);

    const screenMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: rackTex,
        emissiveMap: rackTex,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 1.55,
        roughness: 0.25,
        metalness: 0.3,
      }),
    );

    const frontFace = new THREE.Mesh(rackFaceGeo, screenMat);
    frontFace.position.set(0, 1.52, 0.54);
    rackGroup.add(frontFace);

    const backFace = new THREE.Mesh(rackFaceGeo, screenMat);
    backFace.position.set(0, 1.52, -0.54);
    backFace.rotation.y = Math.PI;
    rackGroup.add(backFace);

    const colId = `spire-rack-col-${id}`;
    addCol(colId, x - 0.72, x + 0.72, y, y + 3.15, z - 0.72, z + 0.72, 'rack', false);

    racks.push({
      id,
      group: rackGroup,
      screenMat,
      position: new THREE.Vector3(x, y, z),
      baseY: y,
      radius: 0.95,
      colliderId: colId,
      intact: true,
      hp: 80,
      maxHp: 80,
      toppleProgress: 0,
      toppleDirX: Math.sin(faceYaw),
      toppleDirZ: Math.cos(faceYaw),
      flickerTimer: 0,
      sparkTimer: 0,
    });
  };

  // Ground ring (10 racks positioned around the room, leaving open fight space & North windows clear)
  const groundRackAngles = [
    -2.22, -1.78, -1.32, -0.78, -0.38, 0.38, 0.78, 1.32, 1.78, 2.22,
  ];
  groundRackAngles.forEach((theta, idx) => {
    const r = idx % 2 === 0 ? 15.8 : 17.6;
    const x = SPIRE_CENTER_X + Math.sin(theta) * r;
    const z = SPIRE_CENTER_Z + Math.cos(theta) * r;
    createRack(`g-${idx}`, x, 0, z, theta + Math.PI);
  });

  // Level 1 Walkway ring (6 racks)
  const upperRackAngles = [-1.45, -0.92, -0.45, 0.45, 0.92, 1.45];
  upperRackAngles.forEach((theta, idx) => {
    const r = SPIRE_RADIUS - 2.3;
    const x = SPIRE_CENTER_X + Math.sin(theta) * r;
    const z = SPIRE_CENTER_Z + Math.cos(theta) * r;
    createRack(`u-${idx}`, x, SPIRE_WALKWAY_1_Y, z, theta + Math.PI);
  });

  // 7. Exterior 90-Floor Night City Vista (visible through floor-to-ceiling windows & exterior fall shot)
  const exteriorGroup = new THREE.Group();
  root.add(exteriorGroup);

  const killaDropMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a101d,
      roughness: 0.4,
      metalness: 0.75,
    }),
  );
  const killaTowerFlank = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(23.2, 26.5, 220, 24)),
    killaDropMat,
  );
  killaTowerFlank.position.set(SPIRE_CENTER_X, -110.6, SPIRE_CENTER_Z);
  exteriorGroup.add(killaTowerFlank);

  // Glowing crimson KILLA beacon trim on the exterior Spire rim
  const spireExteriorRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(23.4, 0.32, 8, 36)),
    redAccentMat,
  );
  spireExteriorRim.rotation.x = Math.PI * 0.5;
  spireExteriorRim.position.set(SPIRE_CENTER_X, -0.4, SPIRE_CENTER_Z);
  exteriorGroup.add(spireExteriorRim);

  // Distant Night Skyscrapers far below (y = -210 up to -35)
  const cityTowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: skylineTex,
      emissiveMap: skylineTex,
      emissive: new THREE.Color(0xbbe6ff),
      emissiveIntensity: 0.88,
      roughness: 0.5,
      metalness: 0.4,
    }),
  );
  const cityTowerGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const CITY_TOWER_COUNT = 64;
  const cityInst = new THREE.InstancedMesh(cityTowerGeo, cityTowerMat, CITY_TOWER_COUNT);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < CITY_TOWER_COUNT; i++) {
    const laneX = ((i * 73) % 420) - 210;
    const laneZ = SPIRE_CENTER_Z - 55 - ((i * 59) % 280);
    const w = 12 + (i % 5) * 4.5;
    const d = 12 + ((i * 3) % 5) * 4.5;
    const h = 75 + ((i * 29) % 120);
    dummy.position.set(laneX, -225 + h * 0.5, laneZ);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    cityInst.setMatrixAt(i, dummy.matrix);
  }
  cityInst.instanceMatrix.needsUpdate = true;
  cityInst.frustumCulled = false;
  exteriorGroup.add(cityInst);

  // Glowing night street grid plane far below
  const nightCityGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(700, 520)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x050914,
      }),
    ),
  );
  nightCityGround.rotation.x = -Math.PI * 0.5;
  nightCityGround.position.set(0, -225, SPIRE_CENTER_Z - 170);
  exteriorGroup.add(nightCityGround);

  // Merge interior static geometry for super fast draw call count
  mergeStaticGroupMeshes(staticGroup);

  // 8. Instanced Shattered Window Shards + Ceiling Collapse Debris
  const GLASS_SHARD_COUNT = 220;
  const shardGeo = trackGeo(new THREE.TetrahedronGeometry(0.45, 0));
  const shardMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.86,
      roughness: 0.08,
      metalness: 0.25,
    }),
  );
  const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, GLASS_SHARD_COUNT);
  shardInst.visible = false;
  shardInst.frustumCulled = false;
  root.add(shardInst);

  const glassShards: GlassBurstShard[] = Array.from({ length: GLASS_SHARD_COUNT }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    sx: 1,
    sy: 1,
    sz: 1,
  }));

  const CEIL_DEBRIS_COUNT = 44;
  const debrisGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
  const debrisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.35,
    }),
  );
  const ceilDebrisInst = new THREE.InstancedMesh(debrisGeo, debrisMat, CEIL_DEBRIS_COUNT);
  ceilDebrisInst.visible = false;
  ceilDebrisInst.frustumCulled = false;
  root.add(ceilDebrisInst);

  const ceilDebris: CeilingDebrisChunk[] = Array.from({ length: CEIL_DEBRIS_COUNT }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    scale: 1,
  }));

  // 9. Objective Beacon Ring
  const objectiveBeacon = new THREE.Group();
  objectiveBeacon.visible = false;
  root.add(objectiveBeacon);

  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff7b00,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const beaconRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.75, 1.05, 28)),
    beaconMat,
  );
  beaconRing.rotation.x = Math.PI * 0.5;
  objectiveBeacon.add(beaconRing);

  const beaconPillar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.32, 3.2, 14, 1, true)),
    beaconMat,
  );
  beaconPillar.position.y = 1.6;
  objectiveBeacon.add(beaconPillar);

  // 10. MARK (Vanguard) Procedural 3D Boss Character
  const charPool = new CharacterAssetPool();
  const markRig = new HumanoidRig(
    charPool,
    {
      gender: 'male',
      armorStyle: 'heavy',
      skinColor: 0xc29175,
      shirtColor: 0x0e2347,
      jacketColor: 0x1a468a,
      pantsColor: 0x0a162b,
      hairStyle: 'shortCrop',
      hairColor: 0x161b24,
      accentColor: 0x38bdf8,
      scaleX: 1.28,
      scaleY: 1.22,
      scaleZ: 1.28,
      shoulderScale: 1.22,
      hipScale: 1.04,
      waistScale: 1.02,
      headScale: 1.0,
      hasOuterLayer: true,
    },
    false,
  );
  markRig.setShadowCasting(false);

  // Note: heavy armorStyle puts a tactical helmet on headGroup in HumanoidRig; let's add a distinct glowing blue visor slit + visible jaw/cheek cut AND exposed rugged brow/cheek detail on headGroup!
  const markHead = markRig.headGroup;
  const cheekCutMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xef233c,
      side: THREE.DoubleSide,
    }),
  );
  const cheekCut = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.014, 0.014)),
    cheekCutMat,
  );
  // Placed clearly on Mark's left cheek forward of the faceplate
  cheekCut.position.set(0.056, 0.058, 0.118);
  cheekCut.rotation.z = -0.44;
  cheekCut.rotation.y = 0.25;
  markHead.add(cheekCut);

  // Glowing electric-blue eyes
  const markEyeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
    }),
  );
  for (const sx of [-0.042, 0.042]) {
    const eye = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.014, 0.02)),
      markEyeMat,
    );
    eye.position.set(sx, 0.115, 0.118);
    markHead.add(eye);
  }

  // Torn flowing blue cape attached to Mark's upper torso/shoulders
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.34, -0.14);
  markRig.torsoGroup.add(capePivot);

  const capeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e40af,
      emissive: 0x0b2559,
      emissiveIntensity: 0.45,
      roughness: 0.72,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  const capeStrips: { pivot: THREE.Group; phase: number; baseLength: number }[] = [];
  const stripConfigs = [
    { x: -0.17, w: 0.13, len: 1.05, rz: 0.07 },
    { x: -0.07, w: 0.15, len: 1.24, rz: 0.02 },
    { x: 0.05, w: 0.14, len: 1.16, rz: -0.02 },
    { x: 0.16, w: 0.12, len: 0.96, rz: -0.08 },
  ];
  for (let i = 0; i < stripConfigs.length; i++) {
    const cfg = stripConfigs[i];
    const sp = new THREE.Group();
    sp.position.set(cfg.x, 0, 0);
    sp.rotation.z = cfg.rz;
    capePivot.add(sp);

    const upperPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cfg.w, cfg.len * 0.68, 0.025)),
      capeMat,
    );
    upperPanel.position.y = -cfg.len * 0.34;
    sp.add(upperPanel);

    // Torn pointed lower tail
    const lowerTatter = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(cfg.w * 0.56, cfg.len * 0.38, 4)),
      capeMat,
    );
    lowerTatter.rotation.z = Math.PI;
    lowerTatter.scale.set(1, 1, 0.25);
    lowerTatter.position.y = -cfg.len * 0.82;
    sp.add(lowerTatter);

    capeStrips.push({ pivot: sp, phase: i * 1.15, baseLength: cfg.len });
  }

  // Mark kinetic aura ring & flying charge spear
  const markRoot = new THREE.Group();
  markRoot.add(markRig.root);
  root.add(markRoot);

  const auraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const auraRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.85, 1.25, 24)),
    auraMat,
  );
  auraRing.rotation.x = Math.PI * 0.5;
  auraRing.position.y = 0.2;
  markRoot.add(auraRing);

  const chargeBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const chargeBeam = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.15, 2.8, 16, 1, true)),
    chargeBeamMat,
  );
  chargeBeam.rotation.x = Math.PI * 0.5;
  chargeBeam.position.set(0, 1.15, 0.9);
  markRoot.add(chargeBeam);

  const markVisual: MarkBossVisual = {
    root: markRoot,
    rig: markRig,
    auraRing,
    auraMat,
    chargeBeam,
    chargeBeamMat,
    update: (dt, pose, moveSpeed, isFlying, isCrouched, chargeGlow, timeSec) => {
      markRig.updatePose(dt, pose, moveSpeed);

      if (isCrouched) {
        markRig.bodyRig.position.y = -0.34;
        markRig.torsoGroup.rotation.x = 0.45;
      } else if (isFlying) {
        markRig.torsoGroup.rotation.x = THREE.MathUtils.clamp(moveSpeed * 0.018, 0.08, 0.42);
      }

      // Billow torn cape strips behind Mark
      const billowLift = THREE.MathUtils.clamp(
        0.18 + moveSpeed * 0.032 + (isFlying ? 0.32 : 0),
        0.16,
        1.05,
      );
      capePivot.rotation.x = billowLift;
      for (let i = 0; i < capeStrips.length; i++) {
        const s = capeStrips[i];
        s.pivot.rotation.x =
          Math.sin(timeSec * (5.5 + moveSpeed * 0.35) + s.phase) *
          (0.11 + Math.min(0.24, moveSpeed * 0.018));
      }

      auraMat.opacity = chargeGlow * 0.72;
      auraRing.scale.setScalar(1.0 + Math.sin(timeSec * 12) * 0.14);
      chargeBeamMat.opacity = chargeGlow > 0.6 ? (chargeGlow - 0.6) * 1.1 : 0;
    },
  };

  // Night glow anchors for Spire lighting
  glowAnchors.push({
    x: SPIRE_CENTER_X,
    y: 2.2,
    z: SPIRE_CENTER_Z,
    groundY: 0,
    colorHex: 0x38bdf8,
    size: 6.2,
    range: 14,
    kind: 'blue',
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    glowAnchors.push({
      x: SPIRE_CENTER_X + Math.sin(a) * 16,
      y: 3.5,
      z: SPIRE_CENTER_Z + Math.cos(a) * 16,
      groundY: 0,
      colorHex: 0x0ea5e9,
      size: 4.8,
      range: 11,
      kind: 'blue',
    });
  }

  let ceilingCollapsed = false;
  let windowShattered = false;

  const triggerCeilingCollapse = () => {
    if (ceilingCollapsed) return;
    ceilingCollapsed = true;
    ceilingHatchGroup.visible = false;
    ceilDebrisInst.visible = true;
    for (let i = 0; i < CEIL_DEBRIS_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 4.8;
      ceilDebris[i] = {
        active: true,
        x: SPIRE_CENTER_X + Math.cos(a) * r,
        y: SPIRE_HEIGHT - 1.5 - Math.random() * 4,
        z: SPIRE_CENTER_Z - 3.6 + Math.sin(a) * r,
        vx: Math.cos(a) * (1.8 + Math.random() * 4.2),
        vy: -(8 + Math.random() * 14),
        vz: Math.sin(a) * (1.8 + Math.random() * 4.2),
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 8,
        vry: (Math.random() - 0.5) * 8,
        scale: 0.45 + Math.random() * 1.15,
      };
    }
  };

  const revealFloorCracks = (pos: THREE.Vector3) => {
    floorCrackGroup.position.set(pos.x, 0.03, pos.z);
    floorCrackGroup.visible = true;
  };

  const damageRack = (
    rack: DestructibleServerRack,
    amount: number,
    impulseDir: THREE.Vector3,
  ): boolean => {
    if (!rack.intact) return false;
    rack.hp = Math.max(0, rack.hp - amount);
    rack.flickerTimer = 0.75;
    rack.sparkTimer = 0.3;
    if (rack.hp <= 0) {
      rack.intact = false;
      collision.removeBox(rack.colliderId);
      const len = Math.hypot(impulseDir.x, impulseDir.z);
      if (len > 0.01) {
        rack.toppleDirX = impulseDir.x / len;
        rack.toppleDirZ = impulseDir.z / len;
      }
      return true;
    }
    return false;
  };

  const smashNearestRack = (
    pos: THREE.Vector3,
    impulseDir: THREE.Vector3,
    maxDist = 8.5,
  ): DestructibleServerRack | null => {
    let best: DestructibleServerRack | null = null;
    let bestDistSq = maxDist * maxDist;
    for (let i = 0; i < racks.length; i++) {
      const r = racks[i];
      if (!r.intact) continue;
      const dSq =
        (r.position.x - pos.x) ** 2 +
        (r.position.y + 1.4 - pos.y) ** 2 +
        (r.position.z - pos.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = r;
      }
    }
    if (best) {
      damageRack(best, 999, impulseDir);
    }
    return best;
  };

  const triggerWindowShatter = () => {
    if (windowShattered) return;
    windowShattered = true;
    for (const p of windowBreakablePanes) {
      p.visible = false;
    }
    for (let i = 0; i < WALL_SEGMENTS; i++) {
      collision.removeBox(`spire-window-col-${i}`);
    }
    shardInst.visible = true;
    for (let i = 0; i < GLASS_SHARD_COUNT; i++) {
      const spreadX = (Math.random() - 0.5) * 14;
      const spreadY = 3 + Math.random() * 14;
      glassShards[i] = {
        active: true,
        x: SPIRE_CENTER_X + spreadX,
        y: spreadY,
        z: SPIRE_CENTER_Z - SPIRE_RADIUS + 0.5,
        vx: (Math.random() - 0.5) * 14 + spreadX * 0.45,
        vy: (Math.random() - 0.35) * 10,
        vz: -(14 + Math.random() * 24),
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 16,
        vry: (Math.random() - 0.5) * 16,
        vrz: (Math.random() - 0.5) * 16,
        sx: 0.4 + Math.random() * 1.1,
        sy: 0.5 + Math.random() * 1.4,
        sz: 0.14 + Math.random() * 0.25,
      };
    }
  };

  const setConsoleState = (
    state: 'idle' | 'scanning' | 'alert',
    timeSec: number,
  ) => {
    consoleHoloRing.rotation.z = timeSec * (state === 'scanning' ? 2.4 : 0.7);
    consoleHoloRing2.rotation.z = -timeSec * (state === 'scanning' ? 3.2 : 1.1);
    if (state === 'alert') {
      consoleScreenMat.emissive.setHex(0xff3b30);
      consoleHoloRingMat.color.setHex(0xff3b30);
    } else if (state === 'scanning') {
      consoleScreenMat.emissive.setHex(0x34d399);
      consoleHoloRingMat.color.setHex(0x34d399);
    } else {
      consoleScreenMat.emissive.setHex(0x0ea5e9);
      consoleHoloRingMat.color.setHex(0x38bdf8);
    }
  };

  const updateVisuals = (dt: number, timeSec: number) => {
    // Sway ceiling cables slightly
    for (let i = 0; i < hangingCables.length; i++) {
      const c = hangingCables[i];
      c.mesh.rotation.x = Math.sin(timeSec * 0.9 + c.phase) * 0.015;
      c.mesh.rotation.z = Math.cos(timeSec * 0.75 + c.phase) * 0.015;
    }

    // Update breakable server racks (topple & flicker)
    for (let i = 0; i < racks.length; i++) {
      const r = racks[i];
      if (!r.intact) {
        r.toppleProgress = Math.min(1, r.toppleProgress + dt * 2.9);
        const angle = r.toppleProgress * (Math.PI * 0.47);
        r.group.rotation.x = r.toppleDirZ * angle;
        r.group.rotation.z = -r.toppleDirX * angle;
        r.group.position.y = r.baseY + Math.sin(r.toppleProgress * Math.PI) * 0.15;
        // Dying electrical flicker
        const flick = Math.sin(timeSec * 28 + i * 3.1) > 0.35 ? 0.4 : 0.05;
        r.screenMat.emissiveIntensity = flick;
      } else if (r.flickerTimer > 0) {
        r.flickerTimer = Math.max(0, r.flickerTimer - dt);
        r.screenMat.emissiveIntensity =
          Math.sin(timeSec * 42 + i) > 0 ? 2.1 : 0.25;
      } else {
        r.screenMat.emissiveIntensity = 1.45 + Math.sin(timeSec * 2.5 + i) * 0.2;
      }
    }

    // Ceiling collapse debris
    if (ceilDebrisInst.visible) {
      let anyActive = false;
      for (let i = 0; i < ceilDebris.length; i++) {
        const d = ceilDebris[i];
        if (!d.active) continue;
        anyActive = true;
        d.vy -= 26 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.rx += d.vrx * dt;
        d.ry += d.vry * dt;
        if (d.y <= 0.28) {
          d.y = 0.28;
          d.vy = 0;
          d.vx *= 0.6;
          d.vz *= 0.6;
          d.vrx = 0;
          d.vry = 0;
        }
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(d.rx, d.ry, d.rz);
        dummy.scale.setScalar(d.scale);
        dummy.updateMatrix();
        ceilDebrisInst.setMatrixAt(i, dummy.matrix);
      }
      if (anyActive) {
        ceilDebrisInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Shattered window glass shards
    if (shardInst.visible) {
      for (let i = 0; i < glassShards.length; i++) {
        const s = glassShards[i];
        if (!s.active) continue;
        s.vy -= 14 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        s.rz += s.vrz * dt;
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(s.rx, s.ry, s.rz);
        dummy.scale.set(s.sx, s.sy, s.sz);
        dummy.updateMatrix();
        shardInst.setMatrixAt(i, dummy.matrix);
      }
      shardInst.instanceMatrix.needsUpdate = true;
    }
  };

  const updateObjectiveBeacon = (
    target: THREE.Vector3 | null,
    timeSec: number,
  ) => {
    if (!target) {
      objectiveBeacon.visible = false;
      return;
    }
    objectiveBeacon.visible = true;
    objectiveBeacon.position.set(target.x, target.y + 0.08, target.z);
    const pulse = 1 + Math.sin(timeSec * 4.5) * 0.14;
    beaconRing.scale.setScalar(pulse);
    beaconMat.opacity = 0.55 + Math.sin(timeSec * 4.5) * 0.2;
  };

  const dispose = () => {
    for (const cid of colliderIds) {
      collision.removeBox(cid);
    }
    charPool.dispose();
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    if (root.parent) root.parent.remove(root);
  };

  return {
    root,
    consolePos,
    entryPos: new THREE.Vector3(SPIRE_CENTER_X, 0.25, SPIRE_CENTER_Z + 17.5),
    racks,
    markVisual,
    glowAnchors,
    windowCenterPos: new THREE.Vector3(SPIRE_CENTER_X, 8.0, SPIRE_CENTER_Z - SPIRE_RADIUS),
    setConsoleState,
    triggerCeilingCollapse,
    revealFloorCracks,
    damageRack,
    smashNearestRack,
    triggerWindowShatter,
    updateVisuals,
    updateObjectiveBeacon,
    dispose,
  };
}

export function createStandaloneMarkVisual(): {
  visual: MarkBossVisual;
  dispose: () => void;
} {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const charPool = new CharacterAssetPool();
  const markRig = new HumanoidRig(
    charPool,
    {
      gender: 'male',
      armorStyle: 'heavy',
      skinColor: 0xc29175,
      shirtColor: 0x0e2347,
      jacketColor: 0x1a468a,
      pantsColor: 0x0a162b,
      hairStyle: 'shortCrop',
      hairColor: 0x161b24,
      accentColor: 0x38bdf8,
      scaleX: 1.28,
      scaleY: 1.22,
      scaleZ: 1.28,
      shoulderScale: 1.22,
      hipScale: 1.04,
      waistScale: 1.02,
      headScale: 1.0,
      hasOuterLayer: true,
    },
    false,
  );
  markRig.setShadowCasting(false);

  const cheekCutMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xef233c,
      side: THREE.DoubleSide,
    }),
  );
  const cheekCut = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.014, 0.014)),
    cheekCutMat,
  );
  cheekCut.position.set(0.056, 0.058, 0.118);
  cheekCut.rotation.z = -0.44;
  cheekCut.rotation.y = 0.25;
  markRig.headGroup.add(cheekCut);

  const markEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  for (const sx of [-0.042, 0.042]) {
    const eye = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.014, 0.02)),
      markEyeMat,
    );
    eye.position.set(sx, 0.115, 0.118);
    markRig.headGroup.add(eye);
  }

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.34, -0.14);
  markRig.torsoGroup.add(capePivot);

  const capeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e40af,
      emissive: 0x0b2559,
      emissiveIntensity: 0.45,
      roughness: 0.72,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  const capeStrips: { pivot: THREE.Group; phase: number; baseLength: number }[] = [];
  const stripConfigs = [
    { x: -0.17, w: 0.13, len: 1.05, rz: 0.07 },
    { x: -0.07, w: 0.15, len: 1.24, rz: 0.02 },
    { x: 0.05, w: 0.14, len: 1.16, rz: -0.02 },
    { x: 0.16, w: 0.12, len: 0.96, rz: -0.08 },
  ];
  for (let i = 0; i < stripConfigs.length; i++) {
    const cfg = stripConfigs[i];
    const sp = new THREE.Group();
    sp.position.set(cfg.x, 0, 0);
    sp.rotation.z = cfg.rz;
    capePivot.add(sp);

    const upperPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cfg.w, cfg.len * 0.68, 0.025)),
      capeMat,
    );
    upperPanel.position.y = -cfg.len * 0.34;
    sp.add(upperPanel);

    const lowerTatter = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(cfg.w * 0.56, cfg.len * 0.38, 4)),
      capeMat,
    );
    lowerTatter.rotation.z = Math.PI;
    lowerTatter.scale.set(1, 1, 0.25);
    lowerTatter.position.y = -cfg.len * 0.82;
    sp.add(lowerTatter);

    capeStrips.push({ pivot: sp, phase: i * 1.15, baseLength: cfg.len });
  }

  const markRoot = new THREE.Group();
  markRoot.add(markRig.root);

  const auraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const auraRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.85, 1.25, 24)),
    auraMat,
  );
  auraRing.rotation.x = Math.PI * 0.5;
  auraRing.position.y = 0.2;
  markRoot.add(auraRing);

  const chargeBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const chargeBeam = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.15, 2.8, 16, 1, true)),
    chargeBeamMat,
  );
  chargeBeam.rotation.x = Math.PI * 0.5;
  chargeBeam.position.set(0, 1.15, 0.9);
  markRoot.add(chargeBeam);

  const visual: MarkBossVisual = {
    root: markRoot,
    rig: markRig,
    auraRing,
    auraMat,
    chargeBeam,
    chargeBeamMat,
    update: (dt, pose, moveSpeed, isFlying, isCrouched, chargeGlow, timeSec) => {
      markRig.updatePose(dt, pose, moveSpeed);
      if (isCrouched) {
        markRig.bodyRig.position.y = -0.34;
        markRig.torsoGroup.rotation.x = 0.45;
      } else if (isFlying) {
        markRig.torsoGroup.rotation.x = THREE.MathUtils.clamp(
          moveSpeed * 0.018,
          0.08,
          0.42,
        );
      }
      const billowLift = THREE.MathUtils.clamp(
        0.18 + moveSpeed * 0.032 + (isFlying ? 0.32 : 0),
        0.16,
        1.05,
      );
      capePivot.rotation.x = billowLift;
      for (let i = 0; i < capeStrips.length; i++) {
        const s = capeStrips[i];
        s.pivot.rotation.x =
          Math.sin(timeSec * (5.5 + moveSpeed * 0.35) + s.phase) *
          (0.11 + Math.min(0.24, moveSpeed * 0.018));
      }
      auraMat.opacity = chargeGlow * 0.72;
      auraRing.scale.setScalar(1.0 + Math.sin(timeSec * 12) * 0.14);
      chargeBeamMat.opacity = chargeGlow > 0.6 ? (chargeGlow - 0.6) * 1.1 : 0;
    },
  };

  return {
    visual,
    dispose: () => {
      charPool.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (markRoot.parent) markRoot.parent.remove(markRoot);
    },
  };
}
