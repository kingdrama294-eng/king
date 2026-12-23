import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { MERIDIAN_PALETTE } from '../world/MeridianTheme';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { CutsceneCameraShot } from './DialogueTypes';

export const LAB_ORIGIN_Z = -3200;
export const LAB_CEIL_Y = 3.95;
export const LAB_BOUNDS = {
  minX: -18,
  maxX: 18,
  minZ: -3324,
  maxZ: -3184,
} as const;

export interface LabGlowAnchor {
  x: number;
  y: number;
  z: number;
  groundY: number;
  colorHex: number;
  size: number;
  range: number;
  kind: 'blue' | 'red' | 'amber' | 'atrium';
}

export interface SealedLabDoor {
  id: string;
  label: string;
  position: THREE.Vector3;
  doorGroup: THREE.Group;
  colliderId: string;
  redLedMat: THREE.MeshBasicMaterial;
  breached: boolean;
  animating: boolean;
  animTime: number;
  startPos: THREE.Vector3;
  throwVel: THREE.Vector3;
  spinVel: THREE.Vector3;
}

export interface LabGuardSpawn {
  id: string;
  spawnPos: THREE.Vector3;
  patrolPoints: THREE.Vector3[];
  facingYaw: number;
  frozenInitially?: boolean;
  roomLabel: string;
}

export interface ContainmentTankRig {
  group: THREE.Group;
  position: THREE.Vector3;
  intactGlass: THREE.Mesh;
  crackedGlass: THREE.Mesh;
  amberCore: THREE.Mesh;
  coreRings: THREE.Mesh[];
  fluidMat: THREE.MeshBasicMaterial;
  isCracked: boolean;
  isShattered: boolean;
}

export interface KillaLabLayout {
  root: THREE.Group;
  colliderIds: string[];
  propIds: string[];
  glowAnchors: LabGlowAnchor[];
  sealedDoors: SealedLabDoor[];
  guardSpawns: LabGuardSpawn[];
  tank: ContainmentTankRig;
  vossHologram: {
    group: THREE.Group;
    meshes: THREE.Mesh[];
    baseOpacities: number[];
    setVisibilityStrength: (strength: number) => void;
  };
  objectiveBeacon: THREE.Group;
  atriumTriggerPos: THREE.Vector3;
  cutsceneShots: Record<string, CutsceneCameraShot>;
  emergencyRedMat: THREE.MeshBasicMaterial;
  coldBlueMat: THREE.MeshBasicMaterial;
  setAlarmState: (alarm: boolean, intensity: number) => void;
  updateVisuals: (timeSec: number, dt: number, beaconTarget: THREE.Vector3 | null) => void;
  crackTank: () => void;
  shatterTank: (particles: ParticleEffects) => void;
  openAtriumDoors: (collision: CollisionWorld) => void;
  dispose: () => void;
}

interface RoomRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
}

function makeDoorSignTexture(label: string, accentHex = '#38bdf8'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#09111f';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  // Corner chevron accents
  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 16, 14, 96);
  ctx.fillRect(482, 16, 14, 96);

  ctx.font = '700 62px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e2f1ff';
  ctx.fillText(label, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCrackedGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255, 244, 214, 0.92)';
  ctx.lineWidth = 3;
  const seeds = [
    [256, 240],
    [130, 170],
    [390, 290],
  ];
  for (const [cx, cy] of seeds) {
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + (i % 2) * 0.12;
      const len = 65 + (i % 3) * 55;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let px = cx;
      let py = cy;
      for (let s = 1; s <= 4; s++) {
        const dist = (len * s) / 4;
        const jit = ((s * 37 + i * 19) % 18) - 9;
        px = cx + Math.cos(ang) * dist + jit;
        py = cy + Math.sin(ang) * dist + jit * 0.6;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildKillaLabLevel(
  scene: THREE.Scene,
  collision: CollisionWorld,
  dynamicObjects: DynamicObjectManager,
): KillaLabLayout {
  const root = new THREE.Group();
  root.name = 'KillaTowerLabsPartA';
  scene.add(root);

  const staticGroup = new THREE.Group();
  root.add(staticGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const colliderIds: string[] = [];
  const propIds: string[] = [];
  const glowAnchors: LabGlowAnchor[] = [];
  const sealedDoors: SealedLabDoor[] = [];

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

  const addBoxCol = (
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    tag: string,
    blockCamera = true,
  ) => {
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
    colliderIds.push(id);
  };

  // Lab Materials (crisp sci-fi white & grey panels, charcoal structural trim, cold blue & emergency red)
  const matWallWhite = trackMat(
    new THREE.MeshStandardMaterial({
      color: MERIDIAN_PALETTE.whitePanel,
      roughness: 0.42,
      metalness: 0.14,
    }),
  );
  const matWallGrey = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x627084,
      roughness: 0.48,
      metalness: 0.25,
    }),
  );
  const matDarkTrim = trackMat(
    new THREE.MeshStandardMaterial({
      color: MERIDIAN_PALETTE.charcoalDark,
      roughness: 0.45,
      metalness: 0.55,
    }),
  );
  const matFloor = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263142,
      roughness: 0.28,
      metalness: 0.22,
    }),
  );
  const matCeiling = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2333,
      roughness: 0.6,
      metalness: 0.25,
    }),
  );
  const matGlass = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8be2ff,
      emissive: 0x0b3954,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.15,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const coldBlueMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x8ce8ff,
    }),
  );
  const emergencyRedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff2446,
    }),
  );
  const matPropWood = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b485b,
      roughness: 0.45,
      metalness: 0.2,
    }),
  );
  const matCrateBody = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.5,
      metalness: 0.35,
    }),
  );
  const matCrateAccent = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
    }),
  );
  const matDeskTop = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0dce9,
      roughness: 0.32,
      metalness: 0.25,
    }),
  );
  const matChairPad = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.65,
      metalness: 0.15,
    }),
  );

  // Helper to stamp panelled walls (white upper panels, grey lower wainscot, dark baseboard, ceiling beam & cold blue strip)
  const addWallSegment = (
    id: string,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    yBase = 0,
    height = LAB_CEIL_Y,
    thick = 0.55,
    hasGlassWindow = false,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const isAlongX = Math.abs(dx) >= Math.abs(dz);
    const w = isAlongX ? len : thick;
    const d = isAlongX ? thick : len;

    if (hasGlassWindow && len >= 3.2) {
      // Lower grey wall + upper header + tinted glass observation pane
      const lowerH = 1.1;
      const upperH = 0.75;
      const winH = height - lowerH - upperH;

      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, lowerH, d)), matWallGrey);
      lower.position.set(cx, yBase + lowerH * 0.5, cz);
      lower.receiveShadow = true;
      staticGroup.add(lower);

      const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, upperH, d)), matWallWhite);
      upper.position.set(cx, yBase + height - upperH * 0.5, cz);
      staticGroup.add(upper);

      const glassW = isAlongX ? len - 0.35 : 0.08;
      const glassD = isAlongX ? 0.08 : len - 0.35;
      const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(glassW, winH, glassD)), matGlass);
      glass.position.set(cx, yBase + lowerH + winH * 0.5, cz);
      staticGroup.add(glass);

      // Mullion posts
      const frame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(isAlongX ? 0.14 : thick + 0.06, height, isAlongX ? thick + 0.06 : 0.14)),
        matDarkTrim,
      );
      frame.position.set(cx, yBase + height * 0.5, cz);
      staticGroup.add(frame);
    } else {
      // Lower grey bulkhead + upper crisp white panel
      const lowerH = 1.15;
      const upperH = height - lowerH;

      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, lowerH, d)), matWallGrey);
      lower.position.set(cx, yBase + lowerH * 0.5, cz);
      lower.receiveShadow = true;
      staticGroup.add(lower);

      const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, upperH, d)), matWallWhite);
      upper.position.set(cx, yBase + lowerH + upperH * 0.5, cz);
      upper.receiveShadow = true;
      staticGroup.add(upper);

      // Horizontal seam / trim molding
      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + (isAlongX ? 0 : 0.06), 0.1, d + (isAlongX ? 0.06 : 0))),
        matDarkTrim,
      );
      trim.position.set(cx, yBase + lowerH, cz);
      staticGroup.add(trim);
    }

    // Vertical panel ribs every ~4m for clean sci-fi lab architectural detail
    const ribCount = Math.floor(len / 4.2);
    for (let r = 1; r < ribCount; r++) {
      const t = r / ribCount - 0.5;
      const rx = cx + dx * t;
      const rz = cz + dz * t;
      const rib = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(isAlongX ? 0.16 : thick + 0.08, height, isAlongX ? thick + 0.08 : 0.16)),
        matDarkTrim,
      );
      rib.position.set(rx, yBase + height * 0.5, rz);
      staticGroup.add(rib);
    }

    addBoxCol(
      id,
      cx - w * 0.5,
      cx + w * 0.5,
      yBase,
      yBase + height,
      cz - d * 0.5,
      cz + d * 0.5,
      'wall',
      true,
    );
  };

  // Helper to stamp a room floor, ceiling, cold blue overhead strips, and red emergency beacons
  const addRoomVolume = (id: string, rect: RoomRect, blueStrips = true, emergencyNodes = true) => {
    const h = rect.height ?? LAB_CEIL_Y;
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const cx = (rect.minX + rect.maxX) * 0.5;
    const cz = (rect.minZ + rect.maxZ) * 0.5;

    const floorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.4, d)), matFloor);
    floorMesh.position.set(cx, -0.2, cz);
    floorMesh.receiveShadow = true;
    staticGroup.add(floorMesh);

    addBoxCol(
      `${id}-floor`,
      rect.minX - 0.5,
      rect.maxX + 0.5,
      -0.6,
      0,
      rect.minZ - 0.5,
      rect.maxZ + 0.5,
      'floor',
      false,
    );

    const ceilMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.4, d)), matCeiling);
    ceilMesh.position.set(cx, h + 0.2, cz);
    staticGroup.add(ceilMesh);

    addBoxCol(
      `${id}-ceil`,
      rect.minX - 0.5,
      rect.maxX + 0.5,
      h,
      h + 0.6,
      rect.minZ - 0.5,
      rect.maxZ + 0.5,
      'ceiling',
      true,
    );

    if (blueStrips) {
      const numRows = Math.max(1, Math.round(d / 7));
      for (let i = 0; i < numRows; i++) {
        const z = rect.minZ + ((i + 0.5) / numRows) * d;
        const strip = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(Math.min(w * 0.55, 4.2), 0.08, 0.34)),
          coldBlueMat,
        );
        strip.position.set(cx, h - 0.04, z);
        staticGroup.add(strip);
        glowAnchors.push({
          x: cx,
          y: h - 0.2,
          z,
          groundY: 0,
          colorHex: 0x38bdf8,
          size: 3.4,
          range: 9.0,
          kind: 'blue',
        });
      }
    }

    if (emergencyNodes) {
      const zMid = cz;
      const beaconX = w >= 8 ? rect.maxX - 0.35 : rect.minX + 0.35;
      const beacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.28, 0.42)), emergencyRedMat);
      beacon.position.set(beaconX, h - 0.45, zMid);
      staticGroup.add(beacon);
      glowAnchors.push({
        x: beaconX,
        y: h - 0.45,
        z: zMid,
        groundY: 0,
        colorHex: 0xff2446,
        size: 2.6,
        range: 8.0,
        kind: 'red',
      });
    }
  };

  // Door Frame with Labelled Placard & optional Sealed Door
  const addDoorPortal = (
    id: string,
    zPos: number,
    roomHalfW: number,
    doorHalfW: number,
    labelText: string,
    sealed: boolean,
    wallThick = 0.6,
  ) => {
    // Left and right solid wall stubs flanking the doorway
    addWallSegment(`${id}-wL`, -roomHalfW, zPos, -doorHalfW, zPos, 0, LAB_CEIL_Y, wallThick, false);
    addWallSegment(`${id}-wR`, doorHalfW, zPos, roomHalfW, zPos, 0, LAB_CEIL_Y, wallThick, false);

    // Header lintel above doorway (y = 3.15 .. LAB_CEIL_Y)
    const doorH = 3.15;
    const headerH = LAB_CEIL_Y - doorH;
    const header = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(doorHalfW * 2, headerH, wallThick)),
      matDarkTrim,
    );
    header.position.set(0, doorH + headerH * 0.5, zPos);
    staticGroup.add(header);
    addBoxCol(
      `${id}-lintel`,
      -doorHalfW,
      doorHalfW,
      doorH,
      LAB_CEIL_Y,
      zPos - wallThick * 0.5,
      zPos + wallThick * 0.5,
      'wall',
      true,
    );

    // Labelled Sign Placard on BOTH sides (+Z south approach side + -Z interior side)
    const signTex = trackTex(makeDoorSignTexture(labelText, labelText === 'ATRIUM' ? '#ff7b00' : '#00f0ff'));
    const signMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: signTex,
      }),
    );
    const signGeo = trackGeo(new THREE.PlaneGeometry(2.3, 0.58));

    const signFront = new THREE.Mesh(signGeo, signMat);
    signFront.position.set(0, 3.48, zPos + wallThick * 0.5 + 0.03);
    staticGroup.add(signFront);

    const signBack = new THREE.Mesh(signGeo, signMat);
    signBack.position.set(0, 3.48, zPos - wallThick * 0.5 - 0.03);
    signBack.rotation.y = Math.PI;
    staticGroup.add(signBack);

    if (sealed) {
      const doorGroup = new THREE.Group();
      doorGroup.userData.noMerge = true;
      doorGroup.position.set(0, 0, zPos);
      root.add(doorGroup);

      const leafMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.36,
          metalness: 0.65,
        }),
      );
      const braceMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.45,
          metalness: 0.7,
        }),
      );
      const redLedMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff2446,
        }),
      );

      const fullW = doorHalfW * 2 - 0.08;
      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(fullW, doorH - 0.06, 0.24)), leafMat);
      slab.position.set(0, doorH * 0.5, 0);
      doorGroup.add(slab);

      const seam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, doorH - 0.14, 0.28)), braceMat);
      seam.position.set(0, doorH * 0.5, 0);
      doorGroup.add(seam);

      const lockBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(fullW * 0.85, 0.18, 0.3)), braceMat);
      lockBar.position.set(0, 1.45, 0);
      doorGroup.add(lockBar);

      const ledFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.1, 0.32)), redLedMat);
      ledFront.position.set(0, 1.66, 0);
      doorGroup.add(ledFront);

      const colId = `lab-sealed-door-${id}`;
      addBoxCol(
        colId,
        -doorHalfW,
        doorHalfW,
        0,
        doorH,
        zPos - 0.25,
        zPos + 0.25,
        'door',
        true,
      );

      glowAnchors.push({
        x: 0,
        y: 1.7,
        z: zPos + 0.45,
        groundY: 0,
        colorHex: 0xff2446,
        size: 2.2,
        range: 7.0,
        kind: 'red',
      });

      sealedDoors.push({
        id,
        label: labelText,
        position: new THREE.Vector3(0, 0, zPos),
        doorGroup,
        colliderId: colId,
        redLedMat,
        breached: false,
        animating: false,
        animTime: 0,
        startPos: new THREE.Vector3(0, 0, zPos),
        throwVel: new THREE.Vector3(),
        spinVel: new THREE.Vector3(),
      });
    }
  };

  // Helper to spawn throwable dynamic props (crates, desks, chairs)
  const spawnCrate = (id: string, x: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.userData.noMerge = true;
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.9, 0.95)), matCrateBody);
    body.position.y = 0.45;
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.1, 0.98)), matCrateAccent);
    stripe.position.y = 0.72;
    g.add(body, stripe);
    root.add(g);

    const colId = `col-${id}`;
    addBoxCol(colId, x - 0.48, x + 0.48, 0, 0.9, z - 0.48, z + 0.48, 'prop', false);
    dynamicObjects.registerProp({
      id,
      name: 'KILLA Supply Crate',
      mesh: g,
      colliderIds: [colId],
      width: 0.95,
      height: 0.9,
      depth: 0.95,
      weight: 1.4,
      weightLabel: 'Light',
      liftCost: 6,
      holdCostPerSec: 1.5,
      destructible: { health: 90, debrisColor: 0x475569 },
    });
    propIds.push(id);
    colliderIds.push(colId);
  };

  const spawnDesk = (id: string, x: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.userData.noMerge = true;
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.1, 0.85)), matDeskTop);
    top.position.y = 0.76;
    const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.72, 0.74)), matDarkTrim);
    legL.position.set(-0.74, 0.36, 0);
    const legR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.72, 0.74)), matDarkTrim);
    legR.position.set(0.74, 0.36, 0);
    const monitor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.38, 0.06)), coldBlueMat);
    monitor.position.set(0, 1.0, -0.2);
    g.add(top, legL, legR, monitor);
    root.add(g);

    const colId = `col-${id}`;
    addBoxCol(colId, x - 0.85, x + 0.85, 0, 0.85, z - 0.45, z + 0.45, 'prop', false);
    dynamicObjects.registerProp({
      id,
      name: 'Lab Workstation Desk',
      mesh: g,
      colliderIds: [colId],
      width: 1.7,
      height: 0.85,
      depth: 0.85,
      weight: 2.1,
      weightLabel: 'Medium',
      liftCost: 10,
      holdCostPerSec: 2.5,
      destructible: { health: 110, debrisColor: 0xd0dce9 },
    });
    propIds.push(id);
    colliderIds.push(colId);
  };

  const spawnChair = (id: string, x: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.userData.noMerge = true;
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 10)), matDarkTrim);
    base.position.y = 0.04;
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8)), matDarkTrim);
    stem.position.y = 0.26;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.08, 0.5)), matChairPad);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.52, 0.08)), matChairPad);
    back.position.set(0, 0.74, -0.22);
    g.add(base, stem, seat, back);
    root.add(g);

    const colId = `col-${id}`;
    addBoxCol(colId, x - 0.3, x + 0.3, 0, 0.95, z - 0.3, z + 0.3, 'prop', false);
    dynamicObjects.registerProp({
      id,
      name: 'Lab Task Chair',
      mesh: g,
      colliderIds: [colId],
      width: 0.58,
      height: 0.98,
      depth: 0.58,
      weight: 0.9,
      weightLabel: 'Light',
      liftCost: 5,
      holdCostPerSec: 1.0,
      destructible: { health: 65, debrisColor: 0x334155 },
    });
    propIds.push(id);
    colliderIds.push(colId);
  };

  // Static decorative observation cryo pods (behind glass)
  const addStaticBioPod = (x: number, z: number, colorHex: number) => {
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 0.35, 16)), matDarkTrim);
    ped.position.set(x, 0.175, z);
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 16)), matDarkTrim);
    cap.position.set(x, 3.35, z);
    const fluid = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 2.8, 16)),
      trackMat(new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.32 })),
    );
    fluid.position.set(x, 1.85, z);
    const shell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.84, 0.84, 2.85, 18)), matGlass);
    shell.position.set(x, 1.85, z);
    staticGroup.add(ped, cap, fluid, shell);
  };

  // =========================================================================
  // 1. LAB 7 — Containment Chamber (z: -3209 .. -3191, x: -8 .. 8)
  // =========================================================================
  addRoomVolume('lab7', { minX: -8, maxX: 8, minZ: -3209, maxZ: -3191 }, false, true);
  addWallSegment('lab7-south', -8, -3191, 8, -3191, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('lab7-west', -8, -3209, -8, -3191, 0, LAB_CEIL_Y, 0.6, true);
  addWallSegment('lab7-east', 8, -3209, 8, -3191, 0, LAB_CEIL_Y, 0.6, true);
  addDoorPortal('lab7', -3209, 8, 1.8, 'LAB 7', true);

  // Dark atmosphere observation booths behind Lab 7 side glass
  addRoomVolume('lab7-obs-w', { minX: -12, maxX: -8, minZ: -3206, maxZ: -3194 }, false, false);
  addWallSegment('lab7-obs-w-outer', -12, -3206, -12, -3194);
  addWallSegment('lab7-obs-w-n', -12, -3206, -8, -3206);
  addWallSegment('lab7-obs-w-s', -12, -3194, -8, -3194);

  addRoomVolume('lab7-obs-e', { minX: 8, maxX: 12, minZ: -3206, maxZ: -3194 }, false, false);
  addWallSegment('lab7-obs-e-outer', 12, -3206, 12, -3194);
  addWallSegment('lab7-obs-e-n', 8, -3206, 12, -3206);
  addWallSegment('lab7-obs-e-s', 8, -3194, 12, -3194);

  // Hero Amber Containment Tank in Center of Lab 7
  const tankGroup = new THREE.Group();
  tankGroup.userData.noMerge = true;
  const tankPos = new THREE.Vector3(0, 0, -3200.5);
  tankGroup.position.copy(tankPos);
  root.add(tankGroup);

  const tankBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161d2b,
      roughness: 0.34,
      metalness: 0.72,
    }),
  );
  const tankRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffb703,
    }),
  );
  const fluidMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffa200,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const intactGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffdf9e,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const crackedTex = trackTex(makeCrackedGlassTexture());
  const crackedGlassMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: crackedTex,
      color: 0xfff3d1,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const tankBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.55, 1.75, 0.45, 24)), tankBaseMat);
  tankBase.position.y = 0.225;
  const tankCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.65, 1.5, 0.42, 24)), tankBaseMat);
  tankCap.position.y = 3.55;
  const amberCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 2.95, 20)), fluidMat);
  amberCore.position.y = 1.9;
  amberCore.renderOrder = 1;

  const intactGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.32, 1.32, 2.95, 24, 1, true)), intactGlassMat);
  intactGlass.position.y = 1.9;
  intactGlass.renderOrder = 2;

  const crackedGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.33, 1.33, 2.95, 24, 1, true)), crackedGlassMat);
  crackedGlass.position.y = 1.9;
  crackedGlass.visible = false;
  crackedGlass.renderOrder = 3;

  const coreRings: THREE.Mesh[] = [];
  for (let r = 0; r < 3; r++) {
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.35, 0.045, 8, 28)), tankRingMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.52 + r * 1.4;
    tankGroup.add(ring);
    coreRings.push(ring);
  }
  // Base collider for tank pedestal
  addBoxCol(
    'lab7-tank-base',
    tankPos.x - 1.35,
    tankPos.x + 1.35,
    0,
    3.6,
    tankPos.z - 1.35,
    tankPos.z + 1.35,
    'tank',
    false,
  );
  tankGroup.add(tankBase, tankCap, amberCore, intactGlass, crackedGlass);

  glowAnchors.push({
    x: tankPos.x,
    y: 1.9,
    z: tankPos.z,
    groundY: 0,
    colorHex: 0xffb703,
    size: 6.2,
    range: 14.0,
    kind: 'amber',
  });

  // Translucent Red Hologram of VOSS inside Lab 7
  const vossGroup = new THREE.Group();
  vossGroup.userData.noMerge = true;
  vossGroup.position.set(-2.9, 0, -3202.8);
  vossGroup.rotation.y = 0.72;
  vossGroup.visible = false;
  root.add(vossGroup);

  const vossMeshes: THREE.Mesh[] = [];
  const vossBaseOpacities: number[] = [];
  const makeHoloMat = (op: number) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff2446,
        transparent: true,
        opacity: op,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

  const holoPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.78, 0.1, 18)), makeHoloMat(0.68));
  holoPad.position.y = 0.05;
  const holoBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.68, 2.05, 16, 1, true)), makeHoloMat(0.16));
  holoBeam.position.y = 1.05;
  const holoTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.19, 0.72, 12)), makeHoloMat(0.62));
  holoTorso.position.y = 1.24;
  const holoShoulders = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.18, 0.24)), makeHoloMat(0.58));
  holoShoulders.position.y = 1.54;
  const holoHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 14, 12)), makeHoloMat(0.72));
  holoHead.position.y = 1.82;
  const holoCoat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.34, 0.85, 12)), makeHoloMat(0.42));
  holoCoat.position.y = 0.52;

  for (const m of [holoPad, holoBeam, holoTorso, holoShoulders, holoHead, holoCoat]) {
    vossGroup.add(m);
    vossMeshes.push(m);
    vossBaseOpacities.push((m.material as THREE.MeshBasicMaterial).opacity);
  }

  // Some cover crates in Lab 7 away from the tank
  spawnCrate('lab7-crate-w', -5.8, -3206.4, 0.2);
  spawnChair('lab7-chair-w', -5.4, -3196.2, 0.8);

  // =========================================================================
  // 2. CORRIDOR 1 (z: -3223 .. -3209, x: -3.2 .. 3.2)
  // =========================================================================
  addRoomVolume('corr1', { minX: -3.2, maxX: 3.2, minZ: -3223, maxZ: -3209 }, true, false);
  addWallSegment('corr1-west', -3.2, -3223, -3.2, -3209, 0, LAB_CEIL_Y, 0.55, true);
  addWallSegment('corr1-east', 3.2, -3223, 3.2, -3209, 0, LAB_CEIL_Y, 0.55, true);
  // Glass viewing bays beside Corridor 1
  addRoomVolume('corr1-bay-w', { minX: -7.5, maxX: -3.2, minZ: -3221, maxZ: -3211 }, false, false);
  addWallSegment('corr1-bay-w-out', -7.5, -3221, -7.5, -3211);
  addWallSegment('corr1-bay-w-n', -7.5, -3221, -3.2, -3221);
  addWallSegment('corr1-bay-w-s', -7.5, -3211, -3.2, -3211);
  addStaticBioPod(-5.4, -3216, 0x00f0ff);

  addRoomVolume('corr1-bay-e', { minX: 3.2, maxX: 7.5, minZ: -3221, maxZ: -3211 }, false, false);
  addWallSegment('corr1-bay-e-out', 7.5, -3221, 7.5, -3211);
  addWallSegment('corr1-bay-e-n', 3.2, -3221, 7.5, -3221);
  addWallSegment('corr1-bay-e-s', 3.2, -3211, 7.5, -3211);
  addStaticBioPod(5.4, -3216, 0x00f0ff);

  spawnCrate('corr1-crate-1', -2.1, -3218.5, 0.15);

  // =========================================================================
  // 3. LAB 8 — Biotech Observation Bay (z: -3243 .. -3223, x: -10 .. 10)
  // =========================================================================
  addRoomVolume('lab8', { minX: -10, maxX: 10, minZ: -3243, maxZ: -3223 }, true, true);
  addDoorPortal('lab8-entry', -3223, 10, 3.2, 'LAB 8', false);
  addWallSegment('lab8-west', -10, -3243, -10, -3223, 0, LAB_CEIL_Y, 0.6, true);
  addWallSegment('lab8-east', 10, -3243, 10, -3223, 0, LAB_CEIL_Y, 0.6, true);
  addDoorPortal('lab8-exit', -3243, 10, 2.0, 'SECURITY', true);

  // Interior glass partition with doorway gap
  addWallSegment('lab8-part-w', -10, -3233, -2.5, -3233, 0, LAB_CEIL_Y, 0.42, true);
  addWallSegment('lab8-part-e', 2.5, -3233, 10, -3233, 0, LAB_CEIL_Y, 0.42, true);

  spawnDesk('lab8-desk-1', -6.2, -3228.5, 0.1);
  spawnChair('lab8-chair-1', -6.2, -3227.3, Math.PI);
  spawnCrate('lab8-crate-1', 6.4, -3227.0, 0.4);
  spawnDesk('lab8-desk-2', 6.2, -3238.2, -0.35);
  spawnChair('lab8-chair-2', 6.0, -3237.0, 2.9);
  spawnCrate('lab8-crate-2', -6.8, -3238.5, -0.2);

  // =========================================================================
  // 4. SECURITY HUB (z: -3271 .. -3243, x: -6.5 .. 6.5)
  // =========================================================================
  addRoomVolume('sec', { minX: -6.5, maxX: 6.5, minZ: -3271, maxZ: -3243 }, true, true);
  addWallSegment('sec-s-w', -6.5, -3243, -2.0, -3243, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('sec-s-e', 2.0, -3243, 6.5, -3243, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('sec-west', -6.5, -3271, -6.5, -3243, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('sec-east', 6.5, -3271, 6.5, -3243, 0, LAB_CEIL_Y, 0.6, false);
  addDoorPortal('sec-exit', -3271, 6.5, 2.0, 'LAB 12', true);

  spawnDesk('sec-desk-1', -3.6, -3254.0, Math.PI * 0.5);
  spawnChair('sec-chair-1', -4.6, -3254.0, -Math.PI * 0.5);
  spawnDesk('sec-desk-2', 3.6, -3261.0, -Math.PI * 0.5);
  spawnChair('sec-chair-2', 4.6, -3261.0, Math.PI * 0.5);
  spawnCrate('sec-crate-1', -1.8, -3249.0, 0.25);
  spawnCrate('sec-crate-2', 2.4, -3266.5, -0.3);

  // =========================================================================
  // 5. LAB 12 — Subject Stasis Wing (z: -3295 .. -3271, x: -11 .. 11)
  // =========================================================================
  addRoomVolume('lab12', { minX: -11, maxX: 11, minZ: -3295, maxZ: -3271 }, true, true);
  addDoorPortal('lab12-entry', -3271, 11, 6.5, 'LAB 12', false);
  addWallSegment('lab12-west', -11, -3295, -11, -3271, 0, LAB_CEIL_Y, 0.6, true);
  addWallSegment('lab12-east', 11, -3295, 11, -3271, 0, LAB_CEIL_Y, 0.6, true);
  addDoorPortal('lab12-exit', -3295, 11, 2.2, 'SECTOR ATRIUM', true);

  // Stasis chambers housing "the Five" behind reinforced glass bays
  addRoomVolume('lab12-cryo-w', { minX: -15, maxX: -11, minZ: -3291, maxZ: -3275 }, false, false);
  addWallSegment('lab12-cryo-w-out', -15, -3291, -15, -3275);
  addWallSegment('lab12-cryo-w-n', -15, -3291, -11, -3291);
  addWallSegment('lab12-cryo-w-s', -15, -3275, -11, -3275);
  addStaticBioPod(-13, -3279, 0x00f0ff);
  addStaticBioPod(-13, -3283, 0xffb703);
  addStaticBioPod(-13, -3287, 0x00f0ff);

  addRoomVolume('lab12-cryo-e', { minX: 11, maxX: 15, minZ: -3291, maxZ: -3275 }, false, false);
  addWallSegment('lab12-cryo-e-out', 15, -3291, 15, -3275);
  addWallSegment('lab12-cryo-e-n', 11, -3291, 15, -3291);
  addWallSegment('lab12-cryo-e-s', 11, -3275, 15, -3275);
  addStaticBioPod(13, -3280, 0x9d4edd);
  addStaticBioPod(13, -3286, 0x00f0ff);

  spawnCrate('lab12-crate-1', -5.4, -3277.0, 0.1);
  spawnDesk('lab12-desk-1', 5.8, -3282.0, 0.25);
  spawnChair('lab12-chair-1', 5.6, -3280.8, 3.0);
  spawnCrate('lab12-crate-2', -6.0, -3288.5, -0.4);
  spawnChair('lab12-chair-2', -4.2, -3283.0, 0.7);

  // =========================================================================
  // 6. ATRIUM APPROACH & ATRIUM DOUBLE DOORS (z: -3316 .. -3295, x: -5.5 .. 5.5)
  // =========================================================================
  addRoomVolume('atrium-hall', { minX: -5.5, maxX: 5.5, minZ: -3316, maxZ: -3295 }, true, true);
  addWallSegment('atr-s-w', -5.5, -3295, -2.2, -3295, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('atr-s-e', 2.2, -3295, 5.5, -3295, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('atr-west', -5.5, -3316, -5.5, -3295, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('atr-east', 5.5, -3316, 5.5, -3295, 0, LAB_CEIL_Y, 0.6, false);
  addWallSegment('atr-n-w', -5.5, -3316, -2.4, -3316, 0, LAB_CEIL_Y, 0.7, false);
  addWallSegment('atr-n-e', 2.4, -3316, 5.5, -3316, 0, LAB_CEIL_Y, 0.7, false);

  spawnCrate('atr-crate-1', -3.6, -3301.5, 0.2);
  spawnDesk('atr-desk-1', 3.4, -3305.5, -0.45);
  spawnChair('atr-chair-1', 2.6, -3304.2, 0.9);

  // Grand "ATRIUM" Double Doors at z = -3316
  const atrDoorH = 3.5;
  const atrSignTex = trackTex(makeDoorSignTexture('ATRIUM', '#ff7b00'));
  const atrSignMat = trackMat(new THREE.MeshBasicMaterial({ map: atrSignTex }));
  const atrHeaderSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 0.82)), atrSignMat);
  atrHeaderSign.position.set(0, 3.55, -3315.48);
  staticGroup.add(atrHeaderSign);

  const atrDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce5f2,
      roughness: 0.25,
      metalness: 0.58,
    }),
  );
  const atrGlowGapMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
    }),
  );
  const atrLeftLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, atrDoorH, 0.35)), atrDoorMat);
  atrLeftLeaf.position.set(-1.18, atrDoorH * 0.5, -3315.8);
  atrLeftLeaf.userData.noMerge = true;
  const atrRightLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, atrDoorH, 0.35)), atrDoorMat);
  atrRightLeaf.position.set(1.18, atrDoorH * 0.5, -3315.8);
  atrRightLeaf.userData.noMerge = true;
  const atrGapGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, atrDoorH - 0.1, 0.42)), atrGlowGapMat);
  atrGapGlow.position.set(0, atrDoorH * 0.5, -3315.75);
  atrGapGlow.userData.noMerge = true;
  root.add(atrLeftLeaf, atrRightLeaf, atrGapGlow);
  addBoxCol('atr-double-doors', -2.4, 2.4, 0, LAB_CEIL_Y, -3316.2, -3315.5, 'wall', true);
  let atriumDoorsOpening = false;
  let atriumDoorOpenProgress = 0;

  glowAnchors.push({
    x: 0,
    y: 1.8,
    z: -3314.5,
    groundY: 0,
    colorHex: 0xffb703,
    size: 5.5,
    range: 14.0,
    kind: 'atrium',
  });

  // Merge all static architectural meshes into clean material batches!
  mergeStaticGroupMeshes(staticGroup, { spatialCellSize: 48, trackGeo });

  // World-Space Glowing Objective Beacon
  const objectiveBeacon = new THREE.Group();
  objectiveBeacon.userData.noMerge = true;
  root.add(objectiveBeacon);

  const beaconRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff7b00,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  const beaconBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff9f1c,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beaconRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.45, 0.62, 24)), beaconRingMat);
  beaconRing.rotation.x = -Math.PI * 0.5;
  beaconRing.position.y = 0.08;
  const beaconBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.42, 2.4, 16, 1, true)), beaconBeamMat);
  beaconBeam.position.y = 1.25;
  const beaconDiamond = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), beaconRingMat);
  beaconDiamond.position.y = 2.05;
  objectiveBeacon.add(beaconRing, beaconBeam, beaconDiamond);

  // Mind-Controlled Guard Spawns (10 Guards across KILLA Labs)
  const guardSpawns: LabGuardSpawn[] = [
    {
      id: 'lab7-kai-guard',
      spawnPos: new THREE.Vector3(4.8, 0, -3206.2),
      patrolPoints: [
        new THREE.Vector3(4.8, 0, -3206.2),
        new THREE.Vector3(-4.2, 0, -3205.8),
      ],
      facingYaw: -2.4,
      frozenInitially: true,
      roomLabel: 'LAB 7',
    },
    {
      id: 'lab8-guard-1',
      spawnPos: new THREE.Vector3(-4.4, 0, -3229.2),
      patrolPoints: [
        new THREE.Vector3(-4.4, 0, -3229.2),
        new THREE.Vector3(2.2, 0, -3229.2),
      ],
      facingYaw: 0.2,
      roomLabel: 'LAB 8',
    },
    {
      id: 'lab8-guard-2',
      spawnPos: new THREE.Vector3(3.6, 0, -3238.4),
      patrolPoints: [
        new THREE.Vector3(3.6, 0, -3238.4),
        new THREE.Vector3(-3.6, 0, -3238.4),
      ],
      facingYaw: -0.3,
      roomLabel: 'LAB 8',
    },
    {
      id: 'sec-guard-1',
      spawnPos: new THREE.Vector3(0, 0, -3252.0),
      patrolPoints: [
        new THREE.Vector3(-2.0, 0, -3252.0),
        new THREE.Vector3(2.0, 0, -3252.0),
      ],
      facingYaw: 0,
      roomLabel: 'SECURITY',
    },
    {
      id: 'sec-guard-2',
      spawnPos: new THREE.Vector3(-2.6, 0, -3262.0),
      patrolPoints: [
        new THREE.Vector3(-2.6, 0, -3262.0),
        new THREE.Vector3(2.6, 0, -3262.0),
      ],
      facingYaw: 0,
      roomLabel: 'SECURITY',
    },
    {
      id: 'sec-guard-3',
      spawnPos: new THREE.Vector3(0, 0, -3267.5),
      patrolPoints: [
        new THREE.Vector3(0, 0, -3267.5),
        new THREE.Vector3(0, 0, -3260.0),
      ],
      facingYaw: 0,
      roomLabel: 'SECURITY',
    },
    {
      id: 'lab12-guard-1',
      spawnPos: new THREE.Vector3(-4.8, 0, -3278.5),
      patrolPoints: [
        new THREE.Vector3(-4.8, 0, -3278.5),
        new THREE.Vector3(4.8, 0, -3278.5),
      ],
      facingYaw: 0,
      roomLabel: 'LAB 12',
    },
    {
      id: 'lab12-guard-2',
      spawnPos: new THREE.Vector3(4.8, 0, -3286.0),
      patrolPoints: [
        new THREE.Vector3(4.8, 0, -3286.0),
        new THREE.Vector3(-4.8, 0, -3286.0),
      ],
      facingYaw: 0,
      roomLabel: 'LAB 12',
    },
    {
      id: 'lab12-guard-3',
      spawnPos: new THREE.Vector3(0, 0, -3291.5),
      patrolPoints: [
        new THREE.Vector3(-3.0, 0, -3291.5),
        new THREE.Vector3(3.0, 0, -3291.5),
      ],
      facingYaw: 0,
      roomLabel: 'LAB 12',
    },
    {
      id: 'atrium-guard-1',
      spawnPos: new THREE.Vector3(-2.4, 0, -3307.5),
      patrolPoints: [
        new THREE.Vector3(-2.4, 0, -3307.5),
        new THREE.Vector3(2.4, 0, -3307.5),
      ],
      facingYaw: 0,
      roomLabel: 'ATRIUM CORRIDOR',
    },
  ];

  // Opening Cutscene Fixed Camera Shots
  const cutsceneShots: Record<string, CutsceneCameraShot> = {
    tank_wide: {
      id: 'tank_wide',
      position: new THREE.Vector3(4.6, 2.05, -3194.2),
      lookAt: new THREE.Vector3(0, 1.55, -3200.5),
      fov: 50,
    },
    voss_holo: {
      id: 'voss_holo',
      position: new THREE.Vector3(1.5, 1.75, -3197.4),
      lookAt: new THREE.Vector3(-2.35, 1.48, -3202.5),
      fov: 46,
    },
    tank_close: {
      id: 'tank_close',
      position: new THREE.Vector3(-2.2, 1.8, -3196.6),
      lookAt: new THREE.Vector3(0, 1.62, -3200.5),
      fov: 45,
    },
    guard_corner: {
      id: 'guard_corner',
      position: new THREE.Vector3(1.6, 1.68, -3202.5),
      lookAt: new THREE.Vector3(4.8, 1.48, -3206.2),
      fov: 48,
    },
  };

  const tankRig: ContainmentTankRig = {
    group: tankGroup,
    position: tankPos,
    intactGlass,
    crackedGlass,
    amberCore,
    coreRings,
    fluidMat,
    isCracked: false,
    isShattered: false,
  };

  let vossTargetStrength = 0;
  let vossCurrentStrength = 0;

  return {
    root,
    colliderIds,
    propIds,
    glowAnchors,
    sealedDoors,
    guardSpawns,
    tank: tankRig,
    vossHologram: {
      group: vossGroup,
      meshes: vossMeshes,
      baseOpacities: vossBaseOpacities,
      setVisibilityStrength: (strength: number) => {
        vossTargetStrength = THREE.MathUtils.clamp(strength, 0, 1);
        if (strength > 0.01) {
          vossGroup.visible = true;
        }
      },
    },
    objectiveBeacon,
    atriumTriggerPos: new THREE.Vector3(0, 0, -3313.4),
    cutsceneShots,
    emergencyRedMat,
    coldBlueMat,
    setAlarmState: (alarm: boolean, intensity: number) => {
      if (alarm) {
        const pulse = Math.max(0.15, intensity);
        emergencyRedMat.color.setRGB(1.0 * pulse, 0.14 * pulse, 0.27 * pulse);
        coldBlueMat.color.setRGB(0.28, 0.42, 0.56);
      } else {
        emergencyRedMat.color.setHex(0xff2446);
        coldBlueMat.color.setHex(0x8ce8ff);
      }
    },
    updateVisuals: (timeSec: number, dt: number, beaconTarget: THREE.Vector3 | null) => {
      // Containment rings shimmer
      for (let i = 0; i < coreRings.length; i++) {
        coreRings[i].rotation.z = timeSec * (0.4 + i * 0.15);
      }
      if (!tankRig.isShattered) {
        fluidMat.opacity = 0.24 + Math.sin(timeSec * 2.2) * 0.04;
      }

      // Smooth hologram appear/flicker fade
      vossCurrentStrength = THREE.MathUtils.damp(vossCurrentStrength, vossTargetStrength, 10, dt);
      if (vossCurrentStrength < 0.015 && vossTargetStrength <= 0.01) {
        vossGroup.visible = false;
      } else if (vossGroup.visible) {
        const flicker = 0.88 + 0.12 * Math.sin(timeSec * 34.0);
        for (let i = 0; i < vossMeshes.length; i++) {
          const mat = vossMeshes[i].material as THREE.MeshBasicMaterial;
          mat.opacity = vossBaseOpacities[i] * vossCurrentStrength * flicker;
        }
      }

      // Animate torn-open blast doors flying aside & settling on the floor
      for (let i = 0; i < sealedDoors.length; i++) {
        const door = sealedDoors[i];
        if (!door.animating) continue;
        door.animTime += dt;
        door.throwVel.y -= 18 * dt;
        door.doorGroup.position.addScaledVector(door.throwVel, dt);
        door.doorGroup.rotation.x += door.spinVel.x * dt;
        door.doorGroup.rotation.y += door.spinVel.y * dt;
        door.doorGroup.rotation.z += door.spinVel.z * dt;
        if (door.doorGroup.position.y < 0.28) {
          door.doorGroup.position.y = 0.28;
          door.throwVel.multiplyScalar(0.4);
          door.throwVel.y = 0;
          door.spinVel.multiplyScalar(0.35);
          if (door.animTime > 0.85) {
            door.animating = false;
          }
        }
      }

      // Objective beacon pulse & float
      if (beaconTarget) {
        objectiveBeacon.visible = true;
        objectiveBeacon.position.copy(beaconTarget);
        beaconDiamond.position.y = 1.9 + Math.sin(timeSec * 3.4) * 0.2;
        beaconDiamond.rotation.y = timeSec * 1.8;
        const s = 0.85 + 0.22 * Math.sin(timeSec * 4.2);
        beaconRing.scale.set(s, s, 1);
      } else {
        objectiveBeacon.visible = false;
      }

      // Smoothly slide Atrium double doors open upon Part B transition
      if (atriumDoorsOpening && atriumDoorOpenProgress < 1) {
        atriumDoorOpenProgress = Math.min(1, atriumDoorOpenProgress + dt * 1.45);
        const eased = 1 - Math.pow(1 - atriumDoorOpenProgress, 3);
        atrLeftLeaf.position.x = THREE.MathUtils.lerp(-1.18, -3.55, eased);
        atrRightLeaf.position.x = THREE.MathUtils.lerp(1.18, 3.55, eased);
        atrGapGlow.visible = false;
      }
    },
    crackTank: () => {
      tankRig.isCracked = true;
      crackedGlass.visible = true;
    },
    shatterTank: (particles: ParticleEffects) => {
      if (tankRig.isShattered) return;
      tankRig.isShattered = true;
      intactGlass.visible = false;
      crackedGlass.visible = false;
      amberCore.visible = false;
      const center = new THREE.Vector3(tankPos.x, 1.85, tankPos.z);
      particles.emitBurst(center, 44, 0xd8f3ff, 9.5, 0.9, 14, 1.6);
      particles.emitBurst(center, 28, 0xffb703, 7.2, 0.75, 8, 1.2);
      particles.spawnShockwave(center, 0xffb703, 0.5, 6.2, 0.45);
    },
    openAtriumDoors: (col: CollisionWorld) => {
      if (atriumDoorsOpening) return;
      atriumDoorsOpening = true;
      col.removeBox('atr-double-doors');
    },
    dispose: () => {
      for (let i = 0; i < propIds.length; i++) {
        dynamicObjects.unregisterProp(propIds[i]);
      }
      collision.removeBoxes(colliderIds);
      if (root.parent) {
        root.parent.remove(root);
      }
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
      for (let i = 0; i < textures.length; i++) textures[i].dispose();
    },
  };
}
