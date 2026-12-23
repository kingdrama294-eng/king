import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import { SoundCoverBox, VisibleSoundSystem } from './VisibleSoundSystem';

export const ARENA_CENTER_X = 0;
export const ARENA_CENTER_Z = -5200;
export const ARENA_FLOOR_Y = 0;
export const ARENA_RADIUS = 56;
export const ARENA_EXT_CENTER_X = 0;
export const ARENA_EXT_CENTER_Z = -5420;

export const ARENA_WORLD_BOUNDS = {
  minX: ARENA_CENTER_X - 60,
  maxX: ARENA_CENTER_X + 60,
  minZ: ARENA_CENTER_Z - 60,
  maxZ: ARENA_CENTER_Z + 60,
};

export interface ArenaTowerVisual {
  id: string;
  label: string;
  exitIndex: number;
  position: THREE.Vector3;
  exitPosition: THREE.Vector3;
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  barrierMesh: THREE.Mesh;
  barrierMat: THREE.MeshBasicMaterial;
  barrierColliderId: string;
  health: number;
  maxHealth: number;
  destroyed: boolean;
  flashTimer: number;
}

export interface ArenaCivilianMember {
  localOffset: THREE.Vector3;
  pos: THREE.Vector3;
  speed: number;
  phase: number;
  color: THREE.Color;
  hurt: boolean;
  escaped: boolean;
}

export interface ArenaCivilianGroup {
  id: string;
  exitIndex: number;
  anchorPos: THREE.Vector3;
  count: number;
  state: 'huddled' | 'evacuating' | 'evacuated';
  calmProgress: number;
  members: ArenaCivilianMember[];
}

export interface ArenaLayout {
  root: THREE.Group;
  exteriorGroup: THREE.Group;
  interiorGroup: THREE.Group;
  drakeGroup: THREE.Group;
  drakeShieldMesh: THREE.Mesh;
  drakeShieldMat: THREE.MeshBasicMaterial;
  drakeLeftArm: THREE.Object3D;
  drakeRightArm: THREE.Object3D;
  drakeOriginPos: THREE.Vector3;
  stagePos: THREE.Vector3;
  towers: ArenaTowerVisual[];
  civGroups: ArenaCivilianGroup[];
  civBodyInst: THREE.InstancedMesh;
  civHeadInst: THREE.InstancedMesh;
  crowdBodyInst: THREE.InstancedMesh;
  crowdHeadInst: THREE.InstancedMesh;
  extDrones: THREE.Group[];
  spotCones: THREE.Mesh[];
  laserBeams: THREE.Mesh[];
  smokePlanes: THREE.Mesh[];
  eqCanvas: HTMLCanvasElement;
  eqCtx: CanvasRenderingContext2D;
  eqTex: THREE.CanvasTexture;
  colliderIds: string[];
  tkPropIds: string[];
  coverBoxes: SoundCoverBox[];
  dispose: () => void;
}

function createDrakeHoloTexture(subtitle: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#041226');
  grad.addColorStop(0.5, '#0b254a');
  grad.addColorStop(1, '#041226');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Sound wave arcs behind Drake silhouette
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 4;
  for (let r = 34; r <= 122; r += 26) {
    ctx.beginPath();
    ctx.arc(118, 128, r, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  }

  // Stylized blue-white figure silhouette
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(100, 92, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(64, 210);
  ctx.lineTo(74, 122);
  ctx.lineTo(126, 122);
  ctx.lineTo(138, 210);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('DRAKE', 190, 118);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(subtitle, 192, 158);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMeridianArena(
  collisionWorld: CollisionWorld,
  dynamicObjects: DynamicObjectManager,
  soundSystem: VisibleSoundSystem,
): ArenaLayout {
  const root = new THREE.Group();
  const exteriorGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  root.add(exteriorGroup, interiorGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const colliderIds: string[] = [];
  const tkPropIds: string[] = [];
  const coverBoxes: SoundCoverBox[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const addCollider = (
    id: string,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    tag = 'arena_wall',
  ) => {
    colliderIds.push(id);
    collisionWorld.addBox({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: cy - h * 0.5,
      maxY: cy + h * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      tag,
    });
  };

  // Shared 2030 sleek glass-and-steel arena materials
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x162235, metalness: 0.78, roughness: 0.28 }),
  );
  const darkFloorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.35, roughness: 0.38 }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      metalness: 0.15,
      roughness: 0.1,
      transparent: true,
      opacity: 0.38,
      clearcoat: 1.0,
    }),
  );
  const neonBlueMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const drakeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.45,
    }),
  );

  // =========================================================================
  // EXTERIOR NIGHT PLAZA (Intro Cutscene Shot 1)
  // =========================================================================
  const extPlaza = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(110, 0.5, 90)),
    darkFloorMat,
  );
  extPlaza.position.set(ARENA_EXT_CENTER_X, -0.25, ARENA_EXT_CENTER_Z);
  exteriorGroup.add(extPlaza);

  const extFacade = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(42, 46, 26, 24)),
    steelMat,
  );
  extFacade.position.set(ARENA_EXT_CENTER_X, 13, ARENA_EXT_CENTER_Z - 34);
  exteriorGroup.add(extFacade);

  const extGlassBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(43.2, 44.5, 8, 24)),
    glassMat,
  );
  extGlassBand.position.set(ARENA_EXT_CENTER_X, 16, ARENA_EXT_CENTER_Z - 34);
  exteriorGroup.add(extGlassBand);

  const extNeonRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(45.2, 0.38, 10, 48)),
    neonBlueMat,
  );
  extNeonRing.rotation.x = Math.PI / 2;
  extNeonRing.position.set(ARENA_EXT_CENTER_X, 24.5, ARENA_EXT_CENTER_Z - 34);
  exteriorGroup.add(extNeonRing);

  const extHoloTex = createDrakeHoloTexture('LIVE · MERIDIAN ARENA 2030');
  textures.push(extHoloTex);
  const extHoloMat = trackMat(
    new THREE.MeshBasicMaterial({ map: extHoloTex, side: THREE.DoubleSide }),
  );
  const extScreenL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 12)), extHoloMat);
  extScreenL.position.set(ARENA_EXT_CENTER_X - 18, 19, ARENA_EXT_CENTER_Z + 5);
  extScreenL.rotation.y = 0.28;
  const extScreenR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 12)), extHoloMat);
  extScreenR.position.set(ARENA_EXT_CENTER_X + 18, 19, ARENA_EXT_CENTER_Z + 5);
  extScreenR.rotation.y = -0.28;
  exteriorGroup.add(extScreenL, extScreenR);

  // Exterior packed crowd (instanced silhouettes)
  const extCrowdCount = 260;
  const cBodyGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.92, 0.3));
  const cHeadGeo = trackGeo(new THREE.SphereGeometry(0.2, 8, 6));
  const cBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }));
  const cHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdcb99c, roughness: 0.7 }));
  const extCrowdBody = new THREE.InstancedMesh(cBodyGeo, cBodyMat, extCrowdCount);
  const extCrowdHead = new THREE.InstancedMesh(cHeadGeo, cHeadMat, extCrowdCount);
  const _m = new THREE.Matrix4();
  const _col = new THREE.Color();
  const extPalette = [0x1e293b, 0x334155, 0x0f766e, 0x1d4ed8, 0x7c3aed, 0x475569];
  for (let i = 0; i < extCrowdCount; i++) {
    const a = (i / extCrowdCount) * Math.PI * 1.15 - Math.PI * 0.575;
    const rad = 11 + (i % 13) * 1.9 + ((i * 7) % 5) * 0.25;
    const px = ARENA_EXT_CENTER_X + Math.sin(a) * rad * 1.45;
    const pz = ARENA_EXT_CENTER_Z + 12 + Math.cos(a) * rad * 0.65;
    _m.makeTranslation(px, 0.65, pz);
    extCrowdBody.setMatrixAt(i, _m);
    _m.makeTranslation(px, 1.32, pz);
    extCrowdHead.setMatrixAt(i, _m);
    extCrowdBody.setColorAt(i, _col.setHex(extPalette[i % extPalette.length]));
  }
  extCrowdBody.computeBoundingSphere();
  extCrowdHead.computeBoundingSphere();
  exteriorGroup.add(extCrowdBody, extCrowdHead);

  // 4 Circling news drones
  const extDrones: THREE.Group[] = [];
  const droneBodyGeo = trackGeo(new THREE.OctahedronGeometry(0.65, 1));
  const droneLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const droneConeGeo = trackGeo(new THREE.ConeGeometry(2.6, 12, 12, 1, true));
  const droneConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const dg = new THREE.Group();
    const hull = new THREE.Mesh(droneBodyGeo, steelMat);
    const lens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 8, 6)), droneLightMat);
    lens.position.set(0, -0.3, 0.45);
    const beam = new THREE.Mesh(droneConeGeo, droneConeMat);
    beam.position.set(0, -6.2, 0);
    dg.add(hull, lens, beam);
    dg.position.set(ARENA_EXT_CENTER_X + Math.cos(i * 1.57) * 26, 18 + (i % 2) * 4, ARENA_EXT_CENTER_Z + 12);
    exteriorGroup.add(dg);
    extDrones.push(dg);
  }

  // Soft exterior lighting
  const extHemi = new THREE.HemisphereLight(0x7dd3fc, 0x0b1220, 0.9);
  extHemi.position.set(ARENA_EXT_CENTER_X, 40, ARENA_EXT_CENTER_Z);
  exteriorGroup.add(extHemi);

  // =========================================================================
  // INTERIOR CONCERT STADIUM
  // =========================================================================
  const floor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(ARENA_RADIUS + 8, ARENA_RADIUS + 8, 1.0, 40)),
    darkFloorMat,
  );
  floor.position.set(ARENA_CENTER_X, ARENA_FLOOR_Y - 0.5, ARENA_CENTER_Z);
  floor.receiveShadow = true;
  interiorGroup.add(floor);

  // Floor glowing accent grid rings
  for (const r of [16, 30, 44]) {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(r, 0.14, 8, 64)),
      trackMat(new THREE.MeshBasicMaterial({ color: r === 30 ? 0x38bdf8 : 0x1d4ed8 })),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(ARENA_CENTER_X, 0.04, ARENA_CENTER_Z);
    interiorGroup.add(ring);
  }

  // Stadium Perimeter Wall & Tiered Seating Bowl
  const wallGeo = trackGeo(new THREE.CylinderGeometry(ARENA_RADIUS + 6, ARENA_RADIUS + 6, 30, 32, 1, true));
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d1729,
      metalness: 0.65,
      roughness: 0.4,
      side: THREE.BackSide,
    }),
  );
  const stadiumWall = new THREE.Mesh(wallGeo, wallMat);
  stadiumWall.position.set(ARENA_CENTER_X, 15, ARENA_CENTER_Z);
  interiorGroup.add(stadiumWall);

  // Roof ring + glowing truss
  const roofRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(ARENA_RADIUS + 7, ARENA_RADIUS + 7, 1.5, 32)),
    steelMat,
  );
  roofRing.position.set(ARENA_CENTER_X, 31.5, ARENA_CENTER_Z);
  interiorGroup.add(roofRing);

  const trussRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(32, 0.45, 8, 36)),
    neonBlueMat,
  );
  trussRing.rotation.x = Math.PI / 2;
  trussRing.position.set(ARENA_CENTER_X, 24.5, ARENA_CENTER_Z);
  interiorGroup.add(trussRing);

  // Tiered seating decks
  for (let tier = 0; tier < 4; tier++) {
    const rad = ARENA_RADIUS - 7 + tier * 3.1;
    const h = 1.6 + tier * 2.5;
    const deck = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(rad, 1.5, 6, 36)),
      steelMat,
    );
    deck.rotation.x = Math.PI / 2;
    deck.scale.set(1, 1, 0.85);
    deck.position.set(ARENA_CENTER_X, h, ARENA_CENTER_Z);
    interiorGroup.add(deck);
  }

  // Packed instanced stadium crowd (1,400 simple figures representing 40,000 fans)
  const crowdCount = 1400;
  const crowdBodyInst = new THREE.InstancedMesh(cBodyGeo, cBodyMat, crowdCount);
  const crowdHeadInst = new THREE.InstancedMesh(cHeadGeo, cHeadMat, crowdCount);
  const crowdPalette = [0x1e293b, 0x0284c7, 0x38bdf8, 0x6366f1, 0x334155, 0x0f766e, 0xe0f2fe];
  let idx = 0;
  for (let tier = 0; tier < 4 && idx < crowdCount; tier++) {
    const rad = ARENA_RADIUS - 7.1 + tier * 3.05;
    const y = 3.05 + tier * 2.5;
    const rowCount = Math.floor(crowdCount / 4);
    for (let j = 0; j < rowCount && idx < crowdCount; j++) {
      // Leave gap directly behind the giant stage
      const ang = (j / rowCount) * Math.PI * 1.58 + Math.PI * 0.21;
      const cx = ARENA_CENTER_X + Math.sin(ang) * rad;
      const cz = ARENA_CENTER_Z + Math.cos(ang) * rad;
      _m.makeTranslation(cx, y, cz);
      crowdBodyInst.setMatrixAt(idx, _m);
      _m.makeTranslation(cx, y + 0.65, cz);
      crowdHeadInst.setMatrixAt(idx, _m);
      crowdBodyInst.setColorAt(idx, _col.setHex(crowdPalette[idx % crowdPalette.length]));
      idx++;
    }
  }
  crowdBodyInst.count = idx;
  crowdHeadInst.count = idx;
  crowdBodyInst.computeBoundingSphere();
  crowdHeadInst.computeBoundingSphere();
  interiorGroup.add(crowdBodyInst, crowdHeadInst);

  // Massive North Stage
  const stagePos = new THREE.Vector3(ARENA_CENTER_X, 0, ARENA_CENTER_Z - 26);
  const stageDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(30, 3.2, 16)),
    steelMat,
  );
  stageDeck.position.set(stagePos.x, 1.6, stagePos.z);
  interiorGroup.add(stageDeck);

  const stageTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(30.4, 0.35, 16.4)),
    neonBlueMat,
  );
  stageTrim.position.set(stagePos.x, 3.22, stagePos.z);
  interiorGroup.add(stageTrim);

  // Catwalk jutting slightly out from stage
  const catwalk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6, 3.0, 9)),
    steelMat,
  );
  catwalk.position.set(stagePos.x, 1.5, stagePos.z + 11.5);
  interiorGroup.add(catwalk);

  addCollider('m3a_stage_deck', stagePos.x, 1.6, stagePos.z, 30, 3.2, 16, 'stage');
  addCollider('m3a_catwalk', stagePos.x, 1.5, stagePos.z + 11.5, 6, 3.0, 9, 'stage');

  // Giant Animated Equalizer Screen behind Drake
  const eqCanvas = document.createElement('canvas');
  eqCanvas.width = 512;
  eqCanvas.height = 192;
  const eqCtx = eqCanvas.getContext('2d')!;
  const eqTex = new THREE.CanvasTexture(eqCanvas);
  eqTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(eqTex);
  const screenMat = trackMat(new THREE.MeshBasicMaterial({ map: eqTex, side: THREE.DoubleSide }));
  const mainScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 13)), screenMat);
  mainScreen.position.set(stagePos.x, 11.5, stagePos.z - 8.5);
  interiorGroup.add(mainScreen);

  const sideScreenL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 9)), extHoloMat);
  sideScreenL.position.set(stagePos.x - 24, 10.5, stagePos.z - 4);
  sideScreenL.rotation.y = 0.45;
  const sideScreenR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 9)), extHoloMat);
  sideScreenR.position.set(stagePos.x + 24, 10.5, stagePos.z - 4);
  sideScreenR.rotation.y = -0.45;
  interiorGroup.add(sideScreenL, sideScreenR);

  // Sweeping spotlights & lasers
  const spotCones: THREE.Mesh[] = [];
  const spotGeo = trackGeo(new THREE.ConeGeometry(4.6, 26, 14, 1, true));
  const spotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cone = new THREE.Mesh(spotGeo, spotMat);
    cone.position.set(ARENA_CENTER_X + Math.sin(a) * 26, 15, ARENA_CENTER_Z + Math.cos(a) * 26);
    interiorGroup.add(cone);
    spotCones.push(cone);
  }

  const laserBeams: THREE.Mesh[] = [];
  const laserGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 52, 6));
  const laserMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (let i = 0; i < 6; i++) {
    const beam = new THREE.Mesh(laserGeo, laserMat);
    beam.position.set(stagePos.x - 12 + i * 4.8, 12, stagePos.z + 6);
    interiorGroup.add(beam);
    laserBeams.push(beam);
  }

  // Concert haze / smoke planes near stage edge
  const smokePlanes: THREE.Mesh[] = [];
  const smokeGeo = trackGeo(new THREE.PlaneGeometry(18, 6));
  const smokeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(smokeGeo, smokeMat);
    sp.position.set(stagePos.x - 12 + i * 8, 3.0, stagePos.z + 7 + (i % 2) * 3);
    interiorGroup.add(sp);
    smokePlanes.push(sp);
  }

  // Drake Rig (flashy blue-white stage outfit + microphone + shimmering sound shield)
  const drakeGroup = new THREE.Group();
  const drakeOriginPos = new THREE.Vector3(stagePos.x, 3.2, stagePos.z + 2.5);
  drakeGroup.position.copy(drakeOriginPos);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.95, 0.28));
  const legL = new THREE.Mesh(legGeo, steelMat);
  legL.position.set(-0.2, 0.48, 0);
  const legR = new THREE.Mesh(legGeo, steelMat);
  legR.position.set(0.2, 0.48, 0);

  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.98, 0.42)), drakeWhiteMat);
  torso.position.set(0, 1.42, 0);
  const coatSkirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.55, 0.48)), drakeWhiteMat);
  coatSkirt.position.set(0, 0.85, -0.05);
  const shoulders = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.24, 0.48)), neonBlueMat);
  shoulders.position.set(0, 1.85, 0);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 12, 10)), drakeWhiteMat);
  head.position.set(0, 2.22, 0);
  const visor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.22)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
  );
  visor.position.set(0, 2.25, 0.18);

  const armGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.85, 0.22));
  const drakeLeftArm = new THREE.Group();
  drakeLeftArm.position.set(-0.56, 1.8, 0);
  const lArmMesh = new THREE.Mesh(armGeo, drakeWhiteMat);
  lArmMesh.position.set(0, -0.35, 0);
  drakeLeftArm.add(lArmMesh);

  const drakeRightArm = new THREE.Group();
  drakeRightArm.position.set(0.56, 1.8, 0);
  const rArmMesh = new THREE.Mesh(armGeo, drakeWhiteMat);
  rArmMesh.position.set(0, -0.35, 0);
  const mic = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.03, 0.36, 8)), neonBlueMat);
  mic.rotation.x = Math.PI * 0.45;
  mic.position.set(0, -0.68, 0.2);
  drakeRightArm.add(rArmMesh, mic);

  const drakeShieldMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      wireframe: true,
    }),
  );
  const drakeShieldMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(2.65, 18, 14)),
    drakeShieldMat,
  );
  drakeShieldMesh.position.set(0, 1.35, 0);

  drakeGroup.add(legL, legR, torso, coatSkirt, shoulders, head, visor, drakeLeftArm, drakeRightArm, drakeShieldMesh);
  interiorGroup.add(drakeGroup);

  // =========================================================================
  // 4 AMPLIFIER TOWERS & 4 EXIT SOUND BARRIERS
  // =========================================================================
  const towerDefs = [
    { id: 'tower-nw', label: 'WEST AMP', tx: -28, tz: -6, ex: -44, ez: -6, erot: Math.PI / 2 },
    { id: 'tower-ne', label: 'EAST AMP', tx: 28, tz: -6, ex: 44, ez: -6, erot: -Math.PI / 2 },
    { id: 'tower-sw', label: 'SW AMP', tx: -22, tz: 24, ex: -32, ez: 36, erot: 0.68 },
    { id: 'tower-se', label: 'SE AMP', tx: 22, tz: 24, ex: 32, ez: 36, erot: -0.68 },
  ];

  const towers: ArenaTowerVisual[] = [];
  for (let i = 0; i < towerDefs.length; i++) {
    const def = towerDefs[i];
    const tx = ARENA_CENTER_X + def.tx;
    const tz = ARENA_CENTER_Z + def.tz;
    const ex = ARENA_CENTER_X + def.ex;
    const ez = ARENA_CENTER_Z + def.ez;

    const tg = new THREE.Group();
    tg.position.set(tx, ARENA_FLOOR_Y, tz);

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 1.2, 4.6)), steelMat);
    base.position.y = 0.6;
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 9.2, 3.2)), steelMat);
    pylon.position.y = 5.4;

    const coreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      }),
    );
    const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.45, 7.2, 1.2)), coreMat);
    core.position.y = 5.4;
    const coreCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 7.2, 3.45)), coreMat);
    coreCross.position.y = 5.4;

    const ringMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
    const dish = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.5, 0.22, 8, 24)), ringMat);
    dish.position.y = 10.6;
    dish.rotation.x = Math.PI / 2;

    tg.add(base, pylon, core, coreCross, dish);
    interiorGroup.add(tg);

    addCollider(`m3a_${def.id}`, tx, 5.2, tz, 4.4, 10.4, 4.4, 'amp_tower');

    // Exit frame & glowing sound barrier
    const exitFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.2, 8.2, 1.4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 })),
    );
    exitFrame.position.set(ex, 4.1, ez);
    exitFrame.rotation.y = def.erot;
    interiorGroup.add(exitFrame);

    const exitSignMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    const exitSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.7, 0.35)), exitSignMat);
    exitSign.position.set(ex, 8.6, ez);
    exitSign.rotation.y = def.erot;
    interiorGroup.add(exitSign);

    const barrierMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const barrierMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 7.6, 0.5)), barrierMat);
    barrierMesh.position.set(ex, 3.8, ez);
    barrierMesh.rotation.y = def.erot;
    barrierMesh.visible = false; // Slams down during intro cutscene
    interiorGroup.add(barrierMesh);

    const barrierColliderId = `m3a_barrier_${i}`;

    towers.push({
      id: def.id,
      label: def.label,
      exitIndex: i,
      position: new THREE.Vector3(tx, 0, tz),
      exitPosition: new THREE.Vector3(ex, 0, ez),
      group: tg,
      coreMat,
      ringMat,
      barrierMesh,
      barrierMat,
      barrierColliderId,
      health: 260,
      maxHealth: 260,
      destroyed: false,
      flashTimer: 0,
    });
  }

  // =========================================================================
  // COVER OBJECTS (Solid speaker stacks + destructible acoustic crates)
  // =========================================================================
  const coverSpecs = [
    { id: 'cov-sp-1', x: -11, z: -6, w: 4.5, h: 3.4, d: 2.2, dest: false },
    { id: 'cov-sp-2', x: 11, z: -6, w: 4.5, h: 3.4, d: 2.2, dest: false },
    { id: 'cov-cr-1', x: 0, z: 4, w: 4.8, h: 2.8, d: 2.0, dest: true },
    { id: 'cov-cr-2', x: -16, z: 10, w: 3.8, h: 2.8, d: 2.2, dest: true },
    { id: 'cov-cr-3', x: 16, z: 10, w: 3.8, h: 2.8, d: 2.2, dest: true },
    { id: 'cov-cr-4', x: -8, z: 20, w: 4.2, h: 2.6, d: 2.0, dest: true },
    { id: 'cov-cr-5', x: 8, z: 20, w: 4.2, h: 2.6, d: 2.0, dest: true },
    { id: 'cov-sp-3', x: 0, z: 32, w: 5.5, h: 3.2, d: 2.4, dest: false },
  ];

  soundSystem.clearCovers();
  for (const cs of coverSpecs) {
    const cx = ARENA_CENTER_X + cs.x;
    const cz = ARENA_CENTER_Z + cs.z;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cs.dest ? 0x334155 : 0x111827,
        roughness: cs.dest ? 0.6 : 0.35,
        metalness: cs.dest ? 0.25 : 0.72,
      }),
    );
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cs.w, cs.h, cs.d)), mat);
    mesh.position.set(cx, cs.h * 0.5, cz);
    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cs.w * 0.9, 0.14, cs.d + 0.08)),
      trackMat(new THREE.MeshBasicMaterial({ color: cs.dest ? 0x38bdf8 : 0x7dd3fc })),
    );
    strip.position.y = cs.h * 0.28;
    mesh.add(strip);
    interiorGroup.add(mesh);

    const cid = `m3a_${cs.id}`;
    addCollider(cid, cx, cs.h * 0.5, cz, cs.w, cs.h, cs.d, 'arena_cover');

    const box: SoundCoverBox = {
      id: cs.id,
      minX: cx - cs.w * 0.5,
      maxX: cx + cs.w * 0.5,
      minY: 0,
      maxY: cs.h,
      minZ: cz - cs.d * 0.5,
      maxZ: cz + cs.d * 0.5,
      destructible: cs.dest,
      hp: cs.dest ? 3 : 999,
      maxHp: cs.dest ? 3 : 999,
      broken: false,
      mesh,
      colliderId: cid,
      onHit: (b) => {
        if (b.destructible) {
          mat.color.setHex(b.hp === 2 ? 0x475569 : 0x7f1d1d);
          mesh.scale.set(1, 0.94, 1);
        }
      },
      onBreak: (b) => {
        mesh.visible = false;
        if (b.colliderId) {
          collisionWorld.removeBox(b.colliderId);
        }
      },
    };
    soundSystem.addCover(box);
    coverBoxes.push(box);
  }

  // =========================================================================
  // HEAVY THROWABLE TELEKINESIS PROPS (Speaker Cases / Subwoofer Crates)
  // =========================================================================
  const propCoords: [number, number][] = [
    [-19, -11], [-18, 2], [-31, 4], [-14, 18], [-25, 16],
    [19, -11], [18, 2], [31, 4], [14, 18], [25, 16],
    [-6, 12], [6, 12], [-10, 29], [10, 29],
  ];
  const propMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.32 }),
  );
  const propGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
  );
  propCoords.forEach(([ox, oz], pIdx) => {
    const px = ARENA_CENTER_X + ox;
    const pz = ARENA_CENTER_Z + oz;
    const pg = new THREE.Group();
    const boxMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.35, 1.5)), propMat);
    const woofer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.56, 14)), propGlowMat);
    woofer.rotation.x = Math.PI / 2;
    pg.add(boxMesh, woofer);
    pg.position.set(px, 0.675, pz);
    interiorGroup.add(pg);

    const pid = `m3a-tk-prop-${pIdx}`;
    tkPropIds.push(pid);
    dynamicObjects.registerProp({
      id: pid,
      name: 'Subwoofer Case',
      mesh: pg,
      colliderIds: [],
      width: 1.5,
      height: 1.35,
      depth: 1.5,
      weight: 3.2,
      weightLabel: 'Heavy',
      liftCost: 12,
      holdCostPerSec: 3.5,
      conductive: true,
      emissiveMat: propGlowMat,
    } as Parameters<DynamicObjectManager['registerProp']>[0]);
  });

  // =========================================================================
  // 10 CIVILIAN HUDDLE GROUPS (20 each = 200 Evacuable Civilians)
  // =========================================================================
  const civGroupDefs = [
    { x: -34, z: -12, exitIndex: 0 },
    { x: -36, z: 2, exitIndex: 0 },
    { x: -25, z: -14, exitIndex: 0 },
    { x: 34, z: -12, exitIndex: 1 },
    { x: 36, z: 2, exitIndex: 1 },
    { x: 25, z: -14, exitIndex: 1 },
    { x: -30, z: 20, exitIndex: 2 },
    { x: -16, z: 32, exitIndex: 2 },
    { x: 30, z: 20, exitIndex: 3 },
    { x: 16, z: 32, exitIndex: 3 },
  ];

  const civGroups: ArenaCivilianGroup[] = [];
  const totalCivs = civGroupDefs.length * 20;
  const civBodyInst = new THREE.InstancedMesh(cBodyGeo, cBodyMat, totalCivs);
  const civHeadInst = new THREE.InstancedMesh(cHeadGeo, cHeadMat, totalCivs);
  civBodyInst.frustumCulled = false;
  civHeadInst.frustumCulled = false;

  const civColors = [0x38bdf8, 0xfbbf24, 0x34d399, 0xf472b6, 0xa78bfa, 0xe2e8f0];
  let civCursor = 0;
  civGroupDefs.forEach((gd, gIdx) => {
    const anchor = new THREE.Vector3(ARENA_CENTER_X + gd.x, 0, ARENA_CENTER_Z + gd.z);
    const members: ArenaCivilianMember[] = [];
    for (let m = 0; m < 20; m++) {
      const a = (m / 20) * Math.PI * 2;
      const r = 1.0 + (m % 3) * 1.15;
      const off = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      const col = new THREE.Color(civColors[(gIdx + m) % civColors.length]);
      members.push({
        localOffset: off,
        pos: anchor.clone().add(off),
        speed: 6.2 + (m % 5) * 0.6,
        phase: (gIdx * 1.7 + m * 0.41) % (Math.PI * 2),
        color: col,
        hurt: false,
        escaped: false,
      });
      _m.makeTranslation(anchor.x + off.x, 0.55, anchor.z + off.z);
      civBodyInst.setMatrixAt(civCursor, _m);
      _m.makeTranslation(anchor.x + off.x, 1.18, anchor.z + off.z);
      civHeadInst.setMatrixAt(civCursor, _m);
      civBodyInst.setColorAt(civCursor, col);
      civCursor++;
    }
    civGroups.push({
      id: `civ-group-${gIdx}`,
      exitIndex: gd.exitIndex,
      anchorPos: anchor,
      count: 20,
      state: 'huddled',
      calmProgress: 0,
      members,
    });
  });
  civBodyInst.instanceMatrix.needsUpdate = true;
  civHeadInst.instanceMatrix.needsUpdate = true;
  if (civBodyInst.instanceColor) civBodyInst.instanceColor.needsUpdate = true;
  interiorGroup.add(civBodyInst, civHeadInst);

  // Interior Ambient & Stage Key Lights (kept lean — zero shadow map thrashing)
  const intHemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.95);
  intHemi.position.set(ARENA_CENTER_X, 28, ARENA_CENTER_Z);
  const stageDir = new THREE.DirectionalLight(0xe0f2fe, 1.35);
  stageDir.position.set(ARENA_CENTER_X, 26, ARENA_CENTER_Z - 6);
  const stagePoint = new THREE.PointLight(0x38bdf8, 45, 72, 1.5);
  stagePoint.position.set(stagePos.x, 10, stagePos.z + 5);
  interiorGroup.add(intHemi, stageDir, stagePoint);

  const dispose = () => {
    for (const id of colliderIds) {
      collisionWorld.removeBox(id);
    }
    for (const t of towers) {
      collisionWorld.removeBox(t.barrierColliderId);
    }
    for (const pid of tkPropIds) {
      dynamicObjects.unregisterProp(pid);
    }
    soundSystem.clearCovers();
    soundSystem.clearWaves();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    exteriorGroup,
    interiorGroup,
    drakeGroup,
    drakeShieldMesh,
    drakeShieldMat,
    drakeLeftArm,
    drakeRightArm,
    drakeOriginPos,
    stagePos,
    towers,
    civGroups,
    civBodyInst,
    civHeadInst,
    crowdBodyInst,
    crowdHeadInst,
    extDrones,
    spotCones,
    laserBeams,
    smokePlanes,
    eqCanvas,
    eqCtx,
    eqTex,
    colliderIds,
    tkPropIds,
    coverBoxes,
    dispose,
  };
}
