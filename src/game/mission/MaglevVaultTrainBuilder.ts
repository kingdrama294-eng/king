import * as THREE from 'three';

export const MAGLEV_ORIGIN_X = 0;
export const MAGLEV_TRACK_Y = 40;
export const MAGLEV_START_Z = -10200;
export const MAGLEV_TUNNEL_PORTAL_Z = -11780;
export const MAGLEV_STATION_CENTER_Z = -12020;
export const MAGLEV_TRAIN_SPEED = 36; // m/s sleek express cruise

export const VAULT_CAR_COUNT = 8;
export const VAULT_CAR_LENGTH = 15.4;
export const VAULT_CAR_GAP = 1.45;
export const VAULT_CAR_STEP = VAULT_CAR_LENGTH + VAULT_CAR_GAP; // 16.85m
export const VAULT_CAR_WIDTH = 4.35;
export const VAULT_CAR_HEIGHT = 4.15;
export const VAULT_CAR_ROOF_OFFSET_Y = 4.25; // top surface relative to track Y

export const MAGLEV_WORLD_BOUNDS = {
  minX: -90,
  maxX: 90,
  minZ: -12220,
  maxZ: -10050,
};

export interface VaultCarMeta {
  index: number; // 0 = front Car #01, 7 = rear Car #08
  numberLabel: string; // '01' .. '08'
  localOffsetZ: number; // negative is frontward (-Z)
  group: THREE.Group;
  doorRingMatLeft: THREE.MeshBasicMaterial;
  doorRingMatRight: THREE.MeshBasicMaterial;
  vaultOpen: boolean;
  cleared: boolean;
}

export interface OverheadHazard {
  z: number;
  kind: 'bridge' | 'gantry' | 'sign';
  clearanceY: number; // player must duck below or jump/fly over
  group: THREE.Group;
  warnMat: THREE.MeshBasicMaterial;
  warned: boolean;
  hitChecked: boolean;
}

export interface KillaGuardEntity {
  id: string;
  carIndex: number;
  localOffsetZ: number;
  localOffsetX: number;
  group: THREE.Group;
  batonArm: THREE.Group;
  health: number;
  maxHealth: number;
  knockedOut: boolean;
  attackCooldown: number;
  staggerTimer: number;
  patrolPhase: number;
}

export interface SecurityDroneEntity {
  id: string;
  carIndex: number;
  localOffsetZ: number;
  hoverOffsetX: number;
  hoverHeight: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  health: number;
  maxHealth: number;
  knockedOut: boolean;
  fireCooldown: number;
  bobPhase: number;
}

export interface StunBoltProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
}

export interface MaglevSceneLayout {
  root: THREE.Group;
  trainGroup: THREE.Group;
  cars: VaultCarMeta[];
  hazards: OverheadHazard[];
  emilyGroup: THREE.Group;
  emilyRightArm: THREE.Group;
  emilyLeftArm: THREE.Group;
  emilyRightLeg: THREE.Group;
  emilyLeftLeg: THREE.Group;
  emilyFileProp: THREE.Mesh;
  guards: KillaGuardEntity[];
  drones: SecurityDroneEntity[];
  parallelTrains: THREE.Group[];
  windStreaks: THREE.InstancedMesh;
  windOffsets: { x: number; y: number; z: number; speed: number }[];
  papersMesh: THREE.InstancedMesh;
  paperStates: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; active: boolean }[];
  vaultStationInterior: THREE.Group;
  vaultExplosionFlash: THREE.Mesh;
  vaultExplosionMat: THREE.MeshBasicMaterial;
  frontCarInteriorGroup: THREE.Group;
  dispose: () => void;
}

function makeVaultCarSideTexture(carNumber: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Clean 2030 white/pearl reinforced alloy skin
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f1f5f9');
  grad.addColorStop(0.55, '#cbd5e1');
  grad.addColorStop(1, '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle horizontal armor seams
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(0, 38, 1024, 6);
  ctx.fillRect(0, 206, 1024, 8);

  // Glowing teal strip accent band
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(0, 188, 1024, 12);
  ctx.fillStyle = '#99f6e4';
  ctx.fillRect(0, 191, 1024, 4);

  // Left: KILLA logo block
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(46, 70, 260, 88);
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 70, 260, 88);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KILLA', 176, 114);

  // Right: bold car number
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 112px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(carNumber, 965, 118);

  ctx.fillStyle = '#0d9488';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('VAULT UNIT', 960, 170);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeOverheadSignTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#08131f';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#99f6e4';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an articulated composite 3D character for Emily (teal #14b8a6 cropped jacket,
 * dark pants, teal hair #0f766e, glowing #5eead4 wrist/collar accents).
 */
export function createEmilyFigure(): {
  group: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  rightLeg: THREE.Group;
  leftLeg: THREE.Group;
  fileProp: THREE.Mesh;
} {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdab49d, roughness: 0.65, metalness: 0.02 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.36, metalness: 0.14 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.55, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.62, metalness: 0.12 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.3,
  });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.18, 0.72, 0.2);
  const bootGeo = new THREE.BoxGeometry(0.2, 0.18, 0.28);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.88, 0);
  const lLeg = new THREE.Mesh(legGeo, pantsMat);
  lLeg.position.y = -0.36;
  const lBoot = new THREE.Mesh(bootGeo, jacketMat);
  lBoot.position.set(0, -0.78, 0.04);
  leftLeg.add(lLeg, lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.88, 0);
  const rLeg = new THREE.Mesh(legGeo, pantsMat);
  rLeg.position.y = -0.36;
  const rBoot = new THREE.Mesh(bootGeo, jacketMat);
  rBoot.position.set(0, -0.78, 0.04);
  rightLeg.add(rLeg, rBoot);

  // Torso (cropped teal jacket + inner shirt + glowing collar)
  const midTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.22), shirtMat);
  midTorso.position.y = 1.02;
  const upperJacket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.28), jacketMat);
  upperJacket.position.y = 1.28;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 18), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.48;

  // Head + swept teal hair
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skinMat);
  head.position.y = 1.66;
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), hairMat);
  hairTop.position.set(0, 1.81, -0.02);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.12), hairMat);
  hairBack.position.set(0, 1.66, -0.14);

  // Arms with glowing blink cuffs
  const armGeo = new THREE.BoxGeometry(0.13, 0.56, 0.14);
  const cuffGeo = new THREE.BoxGeometry(0.15, 0.08, 0.16);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.42, 0);
  const lArm = new THREE.Mesh(armGeo, jacketMat);
  lArm.position.y = -0.26;
  const lCuff = new THREE.Mesh(cuffGeo, accentMat);
  lCuff.position.y = -0.5;
  leftArm.add(lArm, lCuff);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.42, 0);
  const rArm = new THREE.Mesh(armGeo, jacketMat);
  rArm.position.y = -0.26;
  const rCuff = new THREE.Mesh(cuffGeo, accentMat);
  rCuff.position.y = -0.5;
  rightArm.add(rArm, rCuff);

  // Crumpled file prop held in ending cutscene
  const fileProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.36, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, metalness: 0 }),
  );
  fileProp.position.set(0, -0.48, 0.24);
  fileProp.rotation.x = -0.6;
  fileProp.visible = false;
  rightArm.add(fileProp);

  group.add(leftLeg, rightLeg, midTorso, upperJacket, collar, head, hairTop, hairBack, leftArm, rightArm);
  return { group, rightArm, leftArm, rightLeg, leftLeg, fileProp };
}

function createKillaSecurityGuard(): {
  group: THREE.Group;
  batonArm: THREE.Group;
} {
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.25 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const batonMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.84, 0.24), darkMat);
  legs.position.y = 0.42;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), armorMat);
  torso.position.y = 1.15;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.08), darkMat);
  chestPlate.position.set(0, 1.2, 0.16);
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.34), armorMat);
  pauldronL.position.set(-0.34, 1.38, 0);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.34;

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.34), armorMat);
  helmet.position.y = 1.66;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.04), visorMat);
  visor.position.set(0, 1.67, 0.17);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), armorMat);
  leftArm.position.set(-0.36, 1.08, 0.06);

  const batonArm = new THREE.Group();
  batonArm.position.set(0.36, 1.32, 0);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), armorMat);
  rArm.position.y = -0.22;
  const batonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), darkMat);
  batonHandle.position.set(0, -0.48, 0.1);
  batonHandle.rotation.x = Math.PI / 2;
  const batonGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.62, 8), batonMat);
  batonGlow.position.set(0, -0.48, 0.48);
  batonGlow.rotation.x = Math.PI / 2;
  batonArm.add(rArm, batonHandle, batonGlow);

  group.add(legs, torso, chestPlate, pauldronL, pauldronR, helmet, visor, leftArm, batonArm);
  return { group, batonArm };
}

function createSecurityDrone(): { group: THREE.Group; ringMesh: THREE.Mesh } {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.48 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.3 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), shellMat);
  core.scale.set(1.15, 0.62, 1.15);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 8, 24), darkMat);
  rim.rotation.x = Math.PI / 2;
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 6, 24), eyeMat);
  ringMesh.rotation.x = Math.PI / 2;
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), eyeMat);
  lens.position.set(0, -0.04, 0.42);
  const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.35), darkMat);
  emitter.position.set(0, -0.26, 0.18);

  group.add(core, rim, ringMesh, lens, emitter);
  return { group, ringMesh };
}

function createSleekParallelMaglev(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.85 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });

  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    car.position.z = i * 16.2;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 15.0), bodyMat);
    hull.position.y = 1.8;
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.9, 13.8), glassMat);
    win.position.y = 2.25;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.18, 14.8), glowMat);
    strip.position.y = 0.65;
    car.add(hull, win, strip);
    if (i === 0) {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.75, 5.2, 8), bodyMat);
      nose.rotation.x = -Math.PI / 2;
      nose.scale.set(1.0, 1.0, 0.88);
      nose.position.set(0, 1.55, -10.1);
      car.add(nose);
    }
    g.add(car);
  }
  return g;
}

export function buildMaglevVaultTrainScene(): MaglevSceneLayout {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Materials
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.65 }));
  const trackWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.32 }));
  const vaultBodyMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.26, metalness: 0.38 }));
  const armorDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.58 }));
  const roofPadMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62, metalness: 0.32 }));
  const tealGlowMat = track(new THREE.MeshBasicMaterial({ color: 0x14b8a6 }));
  const tealBrightMat = track(new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
  const glassFinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.26,
      roughness: 0.12,
      metalness: 0.75,
    }),
  );

  // 1. Elevated sleek maglev viaduct (main track + parallel express track)
  const viaductLen = 1900;
  const viaductCenterZ = MAGLEV_START_Z - viaductLen / 2 + 120;

  const mainDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.8, 1.35, viaductLen)),
    trackWhiteMat,
  );
  mainDeck.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y - 0.68, viaductCenterZ);
  root.add(mainDeck);

  // Glowing teal maglev guide strips on main track
  for (const sx of [-2.05, 2.05]) {
    const rail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.14, viaductLen)),
      tealGlowMat,
    );
    rail.position.set(sx, MAGLEV_TRACK_Y + 0.02, viaductCenterZ);
    root.add(rail);
  }
  // Underside teal accent trim
  for (const sx of [-4.45, 4.45]) {
    const strip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.24, viaductLen)),
      tealBrightMat,
    );
    strip.position.set(sx, MAGLEV_TRACK_Y - 0.6, viaductCenterZ);
    root.add(strip);
    const fin = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, 1.15, viaductLen)),
      glassFinMat,
    );
    fin.position.set(sx, MAGLEV_TRACK_Y + 0.52, viaductCenterZ);
    root.add(fin);
  }

  // Parallel track off to the left (+X/-X) with passing sleek white maglev trains
  const paraDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.2, 1.2, viaductLen)),
    trackWhiteMat,
  );
  paraDeck.position.set(-14.5, MAGLEV_TRACK_Y - 2.2, viaductCenterZ);
  root.add(paraDeck);
  for (const sx of [-16.3, -12.7]) {
    const pRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.22, 0.14, viaductLen)),
      tealGlowMat,
    );
    pRail.position.set(sx, MAGLEV_TRACK_Y - 1.56, viaductCenterZ);
    root.add(pRail);
  }

  // Support pylons (instanced)
  const pylonCount = 46;
  const pylonGeo = track(new THREE.CylinderGeometry(1.15, 1.75, 46, 8));
  const pylonInst = new THREE.InstancedMesh(pylonGeo, steelMat, pylonCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pylonCount; i++) {
    dummy.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y - 24.0, MAGLEV_START_Z + 80 - i * 40);
    dummy.updateMatrix();
    pylonInst.setMatrixAt(i, dummy.matrix);
  }
  pylonInst.instanceMatrix.needsUpdate = true;
  pylonInst.computeBoundingSphere();
  root.add(pylonInst);

  // Flanking 2030 sleek skyline towers (instanced for high FPS)
  const towerGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const towerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1c2e,
      roughness: 0.25,
      metalness: 0.65,
    }),
  );
  const towerCount = 96;
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  const glowBandGeo = track(new THREE.BoxGeometry(1, 0.7, 1));
  const glowBands = new THREE.InstancedMesh(glowBandGeo, tealBrightMat, towerCount);
  const tint = new THREE.Color();

  for (let i = 0; i < towerCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const distX = 32 + ((i * 19) % 58);
    const z = MAGLEV_START_Z + 60 - Math.floor(i / 2) * 34;
    const h = 48 + ((i * 27) % 105);
    const w = 12 + ((i * 7) % 16);
    const d = 14 + ((i * 11) % 18);

    dummy.position.set(side * distX, h * 0.5 - 12, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.56 + (i % 5) * 0.015, 0.22, 0.16 + (i % 4) * 0.04);
    towers.setColorAt(i, tint);

    dummy.position.set(side * distX, h - 14, z);
    dummy.scale.set(w + 0.4, 1.0, d + 0.4);
    dummy.updateMatrix();
    glowBands.setMatrixAt(i, dummy.matrix);
  }
  towers.instanceMatrix.needsUpdate = true;
  if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
  towers.computeBoundingSphere();
  glowBands.instanceMatrix.needsUpdate = true;
  glowBands.computeBoundingSphere();
  root.add(towers, glowBands);

  // Parallel passing maglev trains
  const parallelTrains: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const t = createSleekParallelMaglev();
    t.position.set(-14.5, MAGLEV_TRACK_Y - 1.5, MAGLEV_START_Z - 260 - i * 480);
    root.add(t);
    parallelTrains.push(t);
  }

  // 2. Armored Vault Train (8 cars: #01 front locomotive/vault -> #08 tail)
  const trainGroup = new THREE.Group();
  trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, MAGLEV_START_Z);
  root.add(trainGroup);

  const cars: VaultCarMeta[] = [];
  const frontCarInteriorGroup = new THREE.Group();
  frontCarInteriorGroup.visible = false;

  const vaultDoorFrameGeo = track(new THREE.TorusGeometry(1.18, 0.18, 10, 24));
  const vaultDoorDiscGeo = track(new THREE.CylinderGeometry(1.06, 1.06, 0.22, 24));
  const vaultSpokeGeo = track(new THREE.BoxGeometry(1.82, 0.14, 0.28));

  for (let i = 0; i < VAULT_CAR_COUNT; i++) {
    const numStr = String(i + 1).padStart(2, '0');
    const localOffsetZ = i * VAULT_CAR_STEP; // Car #01 is at local 0 (frontward -Z), Car #08 at +7*step
    const carGroup = new THREE.Group();
    carGroup.position.set(0, 0, localOffsetZ);

    const sideTex = track(makeVaultCarSideTexture(numStr));
    const sideMat = track(
      new THREE.MeshStandardMaterial({
        map: sideTex,
        roughness: 0.3,
        metalness: 0.42,
      }),
    );

    // Reinforced main armored chassis
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(VAULT_CAR_WIDTH, VAULT_CAR_HEIGHT - 0.55, VAULT_CAR_LENGTH)),
      vaultBodyMat,
    );
    body.position.y = 2.15;
    carGroup.add(body);

    // Dark armored lower skirt
    const skirt = new THREE.Mesh(
      track(new THREE.BoxGeometry(VAULT_CAR_WIDTH + 0.18, 0.72, VAULT_CAR_LENGTH - 0.4)),
      armorDarkMat,
    );
    skirt.position.y = 0.55;
    carGroup.add(skirt);

    // Left & Right KILLA logo / car number panels
    const panelGeo = track(new THREE.PlaneGeometry(VAULT_CAR_LENGTH - 0.6, VAULT_CAR_HEIGHT - 1.25));
    const leftPanel = new THREE.Mesh(panelGeo, sideMat);
    leftPanel.position.set(-VAULT_CAR_WIDTH / 2 - 0.02, 2.28, 0);
    leftPanel.rotation.y = -Math.PI / 2;
    const rightPanel = new THREE.Mesh(panelGeo, sideMat);
    rightPanel.position.set(VAULT_CAR_WIDTH / 2 + 0.02, 2.28, 0);
    rightPanel.rotation.y = Math.PI / 2;
    carGroup.add(leftPanel, rightPanel);

    // Walkable bevelled roof deck + anti-slip grip rails
    const roofDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(VAULT_CAR_WIDTH - 0.2, 0.24, VAULT_CAR_LENGTH - 0.2)),
      roofPadMat,
    );
    roofDeck.position.y = VAULT_CAR_ROOF_OFFSET_Y - 0.12;
    carGroup.add(roofDeck);

    for (const rx of [-1.96, 1.96]) {
      const strip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.14, 0.14, VAULT_CAR_LENGTH - 0.6)),
        tealBrightMat,
      );
      strip.position.set(rx, VAULT_CAR_ROOF_OFFSET_Y + 0.02, 0);
      carGroup.add(strip);
    }

    // Large circular vault doors on both sides
    const doorRingMatLeft = track(new THREE.MeshBasicMaterial({ color: 0x14b8a6 }));
    const doorRingMatRight = track(new THREE.MeshBasicMaterial({ color: 0x14b8a6 }));

    for (const side of [-1, 1]) {
      const doorGroup = new THREE.Group();
      doorGroup.position.set(side * (VAULT_CAR_WIDTH / 2 + 0.08), 2.15, 0);
      doorGroup.rotation.z = side === 1 ? Math.PI / 2 : -Math.PI / 2;

      const disc = new THREE.Mesh(vaultDoorDiscGeo, armorDarkMat);
      const frame = new THREE.Mesh(vaultDoorFrameGeo, steelMat);
      frame.rotation.x = Math.PI / 2;
      const glowRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.95, 0.055, 8, 24)),
        side === -1 ? doorRingMatLeft : doorRingMatRight,
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = 0.11;

      const spokeA = new THREE.Mesh(vaultSpokeGeo, vaultBodyMat);
      spokeA.position.y = 0.08;
      const spokeB = spokeA.clone();
      spokeB.rotation.y = Math.PI / 2;
      doorGroup.add(disc, frame, glowRing, spokeA, spokeB);
      carGroup.add(doorGroup);
    }

    // Sleek coupler bridge between cars
    if (i < VAULT_CAR_COUNT - 1) {
      const bridge = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.6, 0.28, VAULT_CAR_GAP + 0.6)),
        armorDarkMat,
      );
      bridge.position.set(0, VAULT_CAR_ROOF_OFFSET_Y - 0.16, VAULT_CAR_LENGTH / 2 + VAULT_CAR_GAP / 2);
      carGroup.add(bridge);
    }

    // Front armored aerodynamic nose on Car #01
    if (i === 0) {
      const nose = new THREE.Mesh(
        track(new THREE.ConeGeometry(2.35, 6.2, 8)),
        vaultBodyMat,
      );
      nose.rotation.x = -Math.PI / 2;
      nose.scale.set(1.05, 1.0, 0.92);
      nose.position.set(0, 2.05, -VAULT_CAR_LENGTH / 2 - 2.95);
      const noseVisor = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.5, 0.72, 1.8)),
        track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 })),
      );
      noseVisor.position.set(0, 3.0, -VAULT_CAR_LENGTH / 2 - 1.1);
      const headlampBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.6, 0.18, 0.25)),
        track(new THREE.MeshBasicMaterial({ color: 0xe0f2fe })),
      );
      headlampBar.position.set(0, 1.25, -VAULT_CAR_LENGTH / 2 - 5.15);
      carGroup.add(nose, noseVisor, headlampBar);

      // Ending cutscene interior cavity inside front Car #01
      const intFloor = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.6, 0.2, 11.0)),
        track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 })),
      );
      intFloor.position.set(0, 0.55, 0);
      const intBackWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.8, 4.4, 0.25)),
        armorDarkMat,
      );
      intBackWall.position.set(0, 2.6, -5.4);
      const intSideL = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.25, 4.4, 11.0)),
        vaultBodyMat,
      );
      intSideL.position.set(-2.85, 2.6, 0);
      const intSideR = intSideL.clone();
      intSideR.position.x = 2.85;
      const intCeil = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.8, 0.25, 11.0)),
        armorDarkMat,
      );
      intCeil.position.set(0, 4.75, 0);
      const intLight = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, 0.08, 8.2)),
        track(new THREE.MeshBasicMaterial({ color: 0xf8fafc })),
      );
      intLight.position.set(0, 4.58, 0);
      frontCarInteriorGroup.add(intFloor, intBackWall, intSideL, intSideR, intCeil, intLight);
      carGroup.add(frontCarInteriorGroup);
    }

    trainGroup.add(carGroup);
    cars.push({
      index: i,
      numberLabel: numStr,
      localOffsetZ,
      group: carGroup,
      doorRingMatLeft,
      doorRingMatRight,
      vaultOpen: false,
      cleared: false,
    });
  }

  // 3. Overhead Hazards (bridges, gantries, holographic signs)
  const hazards: OverheadHazard[] = [];
  const hazardKinds: ('bridge' | 'gantry' | 'sign')[] = ['sign', 'gantry', 'bridge'];
  const hazardLabels = ['SECTOR 04 · MAGLEV', 'KILLA TRANSIT EXPRESS', 'CAUTION · CLEARANCE 2.0M'];
  for (let i = 0; i < 12; i++) {
    const z = MAGLEV_START_Z - 140 - i * 130;
    const kind = hazardKinds[i % hazardKinds.length];
    const g = new THREE.Group();
    g.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, z);

    const warnMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));

    // Support legs outside train clearance
    const legGeo = track(new THREE.BoxGeometry(0.9, 10.5, 1.1));
    const legL = new THREE.Mesh(legGeo, steelMat);
    legL.position.set(-5.6, 5.2, 0);
    const legR = new THREE.Mesh(legGeo, steelMat);
    legR.position.set(5.6, 5.2, 0);
    g.add(legL, legR);

    // Crossbar low enough that standing player gets hit, crouching/jumping/flying clears!
    const clearanceY = MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 1.18;
    const beamY = VAULT_CAR_ROOF_OFFSET_Y + 1.78;
    const beamHeight = kind === 'bridge' ? 1.45 : kind === 'sign' ? 1.15 : 0.85;
    const beam = new THREE.Mesh(
      track(new THREE.BoxGeometry(11.8, beamHeight, kind === 'bridge' ? 3.2 : 0.95)),
      kind === 'sign' ? armorDarkMat : steelMat,
    );
    beam.position.set(0, beamY, 0);
    g.add(beam);

    // Flashing warning strip on front & underside face
    const strip = new THREE.Mesh(
      track(new THREE.BoxGeometry(10.6, 0.24, kind === 'bridge' ? 3.32 : 1.08)),
      warnMat,
    );
    strip.position.set(0, beamY - beamHeight * 0.42, 0);
    g.add(strip);

    if (kind === 'sign') {
      const signTex = track(makeOverheadSignTexture(hazardLabels[i % hazardLabels.length]));
      const signFace = new THREE.Mesh(
        track(new THREE.PlaneGeometry(8.2, 1.02)),
        track(new THREE.MeshBasicMaterial({ map: signTex })),
      );
      signFace.position.set(0, beamY, 0.52);
      g.add(signFace);
    }

    root.add(g);
    hazards.push({
      z,
      kind,
      clearanceY,
      group: g,
      warnMat,
      warned: false,
      hitChecked: false,
    });
  }

  // 4. Tunnel diving down into Underground KILLA Vault Station
  const tunnelLen = 190;
  const tunnelGroup = new THREE.Group();
  tunnelGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, MAGLEV_TUNNEL_PORTAL_Z - tunnelLen / 2);
  const tunnelShellMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.35, side: THREE.BackSide }));
  const tunnelTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(11.5, 11.5, tunnelLen, 16, 1, true)),
    tunnelShellMat,
  );
  tunnelTube.rotation.x = Math.PI / 2;
  tunnelTube.position.y = 4.2;
  tunnelGroup.add(tunnelTube);

  for (let r = 0; r < 10; r++) {
    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(10.8, 0.35, 8, 24)),
      r % 2 === 0 ? steelMat : tealGlowMat,
    );
    ring.position.set(0, 4.2, tunnelLen / 2 - r * 19);
    tunnelGroup.add(ring);
  }
  root.add(tunnelGroup);

  // Underground KILLA Vault Station (cold, cavernous concrete, rows of vault doors, harsh white lights)
  const vaultStationInterior = new THREE.Group();
  vaultStationInterior.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, MAGLEV_STATION_CENTER_Z);

  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.14 }));
  const harshLightMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));

  const stFloor = new THREE.Mesh(track(new THREE.BoxGeometry(48, 1.5, 220)), concreteMat);
  stFloor.position.set(0, -0.8, 0);
  const stCeil = new THREE.Mesh(track(new THREE.BoxGeometry(48, 2.0, 220)), concreteMat);
  stCeil.position.set(0, 18.5, 0);
  const stWallL = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 20, 220)), concreteMat);
  stWallL.position.set(-23.5, 9.0, 0);
  const stWallR = stWallL.clone();
  stWallR.position.x = 23.5;
  const stBack = new THREE.Mesh(track(new THREE.BoxGeometry(48, 20, 2.0)), concreteMat);
  stBack.position.set(0, 9.0, -109);
  vaultStationInterior.add(stFloor, stCeil, stWallL, stWallR, stBack);

  // Harsh white overhead light strips
  for (let lz = -85; lz <= 85; lz += 22) {
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(28, 0.25, 0.85)), harshLightMat);
    strip.position.set(0, 17.3, lz);
    vaultStationInterior.add(strip);
  }

  // Rows of massive circular vault doors along both station walls
  for (const side of [-1, 1]) {
    for (let dz = -75; dz <= 75; dz += 25) {
      const vd = new THREE.Group();
      vd.position.set(side * 22.2, 6.2, dz);
      vd.rotation.z = side === -1 ? -Math.PI / 2 : Math.PI / 2;
      const frame = new THREE.Mesh(track(new THREE.TorusGeometry(3.8, 0.42, 10, 24)), steelMat);
      frame.rotation.x = Math.PI / 2;
      const plate = new THREE.Mesh(track(new THREE.CylinderGeometry(3.55, 3.55, 0.35, 24)), armorDarkMat);
      const vGlow = new THREE.Mesh(track(new THREE.TorusGeometry(3.2, 0.1, 8, 24)), tealGlowMat);
      vGlow.rotation.x = Math.PI / 2;
      vGlow.position.y = 0.22;
      vd.add(frame, plate, vGlow);
      vaultStationInterior.add(vd);
    }
  }
  root.add(vaultStationInterior);

  // 5. Wind streaks rushing past train
  const windCount = 72;
  const windGeo = track(new THREE.BoxGeometry(0.035, 0.035, 5.2));
  const windMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  const windStreaks = new THREE.InstancedMesh(windGeo, windMat, windCount);
  const windOffsets: { x: number; y: number; z: number; speed: number }[] = [];
  for (let i = 0; i < windCount; i++) {
    windOffsets.push({
      x: (Math.random() - 0.5) * 18,
      y: 0.5 + Math.random() * 10,
      z: (Math.random() - 0.5) * 90,
      speed: 48 + Math.random() * 34,
    });
  }
  windStreaks.frustumCulled = false;
  root.add(windStreaks);

  // 6. Scattering paper files for Emily's intro cutscene
  const paperCount = 48;
  const paperGeo = track(new THREE.PlaneGeometry(0.38, 0.5));
  const paperMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      side: THREE.DoubleSide,
    }),
  );
  const papersMesh = new THREE.InstancedMesh(paperGeo, paperMat, paperCount);
  papersMesh.frustumCulled = false;
  const paperStates = Array.from({ length: paperCount }, () => ({
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    active: false,
  }));
  root.add(papersMesh);

  // 7. Emily 3D figure
  const emilyRig = createEmilyFigure();
  emilyRig.group.visible = false;
  root.add(emilyRig.group);

  // 8. KILLA Security Guards (non-lethal white armor) on cars
  const guards: KillaGuardEntity[] = [];
  const guardCarAssignments = [7, 6, 5, 4, 3, 2, 1, 0];
  let gIdx = 0;
  for (const carIdx of guardCarAssignments) {
    const countOnCar = carIdx === 7 || carIdx === 3 || carIdx === 0 ? 2 : 1;
    for (let k = 0; k < countOnCar; k++) {
      const rig = createKillaSecurityGuard();
      const localOffsetX = countOnCar === 1 ? 0 : k === 0 ? -1.15 : 1.15;
      const localOffsetZ = (k === 0 ? -2.2 : 2.6);
      rig.group.position.set(
        localOffsetX,
        VAULT_CAR_ROOF_OFFSET_Y,
        cars[carIdx].localOffsetZ + localOffsetZ,
      );
      trainGroup.add(rig.group);
      guards.push({
        id: `killa_guard_${gIdx++}`,
        carIndex: carIdx,
        localOffsetZ,
        localOffsetX,
        group: rig.group,
        batonArm: rig.batonArm,
        health: 75,
        maxHealth: 75,
        knockedOut: false,
        attackCooldown: 0.8 + Math.random() * 0.6,
        staggerTimer: 0,
        patrolPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  // 9. Small flying Security Drones firing stun bolts
  const drones: SecurityDroneEntity[] = [];
  const droneCarAssignments = [6, 4, 2, 1];
  droneCarAssignments.forEach((carIdx, dIdx) => {
    const rig = createSecurityDrone();
    const hoverOffsetX = dIdx % 2 === 0 ? -3.4 : 3.4;
    const hoverHeight = VAULT_CAR_ROOF_OFFSET_Y + 3.4;
    rig.group.position.set(hoverOffsetX, hoverHeight, cars[carIdx].localOffsetZ);
    trainGroup.add(rig.group);
    drones.push({
      id: `killa_drone_${dIdx}`,
      carIndex: carIdx,
      localOffsetZ: 0,
      hoverOffsetX,
      hoverHeight,
      group: rig.group,
      ringMesh: rig.ringMesh,
      health: 52,
      maxHealth: 52,
      knockedOut: false,
      fireCooldown: 1.8 + dIdx * 0.35,
      bobPhase: dIdx * 1.4,
    });
  });

  // 10. Teal explosion sphere for ending cutscene
  const vaultExplosionMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const vaultExplosionFlash = new THREE.Mesh(
    track(new THREE.SphereGeometry(1, 20, 16)),
    vaultExplosionMat,
  );
  vaultExplosionFlash.visible = false;
  root.add(vaultExplosionFlash);

  return {
    root,
    trainGroup,
    cars,
    hazards,
    emilyGroup: emilyRig.group,
    emilyRightArm: emilyRig.rightArm,
    emilyLeftArm: emilyRig.leftArm,
    emilyRightLeg: emilyRig.rightLeg,
    emilyLeftLeg: emilyRig.leftLeg,
    emilyFileProp: emilyRig.fileProp,
    guards,
    drones,
    parallelTrains,
    windStreaks,
    windOffsets,
    papersMesh,
    paperStates,
    vaultStationInterior,
    vaultExplosionFlash,
    vaultExplosionMat,
    frontCarInteriorGroup,
    dispose: () => {
      for (const d of disposables) d.dispose();
      root.parent?.remove(root);
    },
  };
}
