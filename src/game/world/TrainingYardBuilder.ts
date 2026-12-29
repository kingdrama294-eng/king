import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { HumanoidRig, SharedHumanoidGeometries } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { SparkTarget, StartingKitSystem, WorldThrowable } from '../combat/StartingKitSystem';
import { SungazeSystem } from '../combat/SungazeSystem';

export const TRAINING_YARD_ORIGIN = new THREE.Vector3(0, 0, -22000);
export const TRAINING_YARD_SPAWN = new THREE.Vector3(0, 0.25, -22000 + 26);

function createGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255, 130, 20, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 130, 20, 0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  return tex;
}

function createLabelSprite(text: string, color: string): {
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
  mat: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.84)';
    ctx.fillRect(4, 6, 248, 36);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 7, 246, 34);
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 31);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.6, 0.86, 1);
  return { sprite, tex, mat };
}

export interface TrainingYardHandle {
  root: THREE.Group;
  dummies: EnemyEntity[];
  civilianPositions: THREE.Vector3[];
  attackDummyTimer: number;
  gateMesh: THREE.Mesh;
  gateOpen: boolean;
  glassCageIntact: boolean;
  shatterGlassAndLocks: (origin: THREE.Vector3, radius: number) => boolean;
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    isPlayerAlive: boolean,
    onDummySwing: (origin: THREE.Vector3, damage: number, attackerId: string) => void,
  ) => void;
  reset: () => void;
  dispose: () => void;
}

/**
 * Isolated flat testing arena reachable ONLY via the Developer Menu.
 * Tests every PHONIX Starting Kit move:
 * - Unarmored, Armored, Shielded, Attacking (Guard Burn), and Hidden (Heat Sight) dummies
 * - Throwable crates, parked car, lampposts
 * - Spark Burst beacons & switches
 * - Ledge & tall dive platforms
 * - "Person in danger" Heat Sight marker
 */
export class TrainingYardBuilder {
  public static build(
    scene: THREE.Scene,
    collision: CollisionWorld,
    sharedGeos: SharedHumanoidGeometries,
    particles: ParticleEffects,
    sound: SoundEffects,
    startingKit: StartingKitSystem,
    onEnemyCallbacks: {
      fireProjectile: (origin: THREE.Vector3, dir: THREE.Vector3, speed: number, dmg: number, isElite: boolean, id: string) => void;
      heavySlam: (origin: THREE.Vector3, radius: number, dmg: number, id: string) => void;
      onDefeated: (e: EnemyEntity) => void;
    },
    sungaze?: SungazeSystem,
  ): TrainingYardHandle {
    const ox = TRAINING_YARD_ORIGIN.x;
    const oy = TRAINING_YARD_ORIGIN.y;
    const oz = TRAINING_YARD_ORIGIN.z;

    const root = new THREE.Group();
    root.name = 'TrainingYardArena';
    root.visible = false;
    scene.add(root);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const texs: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

    const gridTex = createGridTexture();
    texs.push(gridTex);

    // 1. Flat Grid Floor (120m x 120m)
    const floorGeo = trackGeo(new THREE.BoxGeometry(120, 1.0, 120));
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.72, metalness: 0.18 }));
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(ox, oy - 0.5, oz);
    root.add(floor);
    collision.addBox({
      id: 'ty_floor',
      minX: ox - 60, maxX: ox + 60,
      minY: oy - 1.5, maxY: oy,
      minZ: oz - 60, maxZ: oz + 60,
    });

    // Low perimeter curb
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a2638, roughness: 0.6, metalness: 0.4 }));
    const wallEdgeH = 3.2;
    const wallNSGeo = trackGeo(new THREE.BoxGeometry(120, wallEdgeH, 1.5));
    const wallEWGeo = trackGeo(new THREE.BoxGeometry(1.5, wallEdgeH, 120));
    const wN = new THREE.Mesh(wallNSGeo, wallMat); wN.position.set(ox, oy + wallEdgeH * 0.5, oz - 60);
    const wS = new THREE.Mesh(wallNSGeo, wallMat); wS.position.set(ox, oy + wallEdgeH * 0.5, oz + 60);
    const wE = new THREE.Mesh(wallEWGeo, wallMat); wE.position.set(ox + 60, oy + wallEdgeH * 0.5, oz);
    const wW = new THREE.Mesh(wallEWGeo, wallMat); wW.position.set(ox - 60, oy + wallEdgeH * 0.5, oz);
    root.add(wN, wS, wE, wW);

    const yardBounds = { minX: ox - 58, maxX: ox + 58, minZ: oz - 58, maxZ: oz + 58 };

    const addLabel = (text: string, color: string, x: number, y: number, z: number) => {
      const l = createLabelSprite(text, color);
      texs.push(l.tex);
      mats.push(l.mat);
      l.sprite.position.set(x, y, z);
      root.add(l.sprite);
    };

    // 2. Five Test Dummies (Unarmored, Armored, Shielded, Attacker, Hidden)
    const dummies: EnemyEntity[] = [];
    const spawnDummy = (
      id: string,
      enemyClass: 'standard' | 'heavy' | 'elite',
      x: number,
      z: number,
      label: string,
      color: string,
      opts?: { armor?: number; shield?: boolean; hidden?: boolean; attacker?: boolean },
    ) => {
      const pos = new THREE.Vector3(x, oy, z);
      const dummy = new EnemyEntity(
        id,
        enemyClass,
        pos,
        [pos.clone()],
        sharedGeos,
        collision,
        particles,
        sound,
        onEnemyCallbacks,
        { nonLethalOnly: true, frozen: !opts?.attacker, worldBounds: yardBounds },
      );
      if (opts?.armor) {
        dummy.maxArmor = opts.armor;
        dummy.armor = opts.armor;
      }
      if (opts?.shield) {
        dummy.shieldActive = true;
      }
      if (opts?.hidden) {
        dummy.isHidden = true;
        dummy.rig.root.visible = false; // Revealed clearly via Heat Sight!
      }
      dummy.maxHealth = 220;
      dummy.health = 220;
      dummy.grabbable = !opts?.hidden;
      root.add(dummy.rig.root);
      addLabel(label, color, x, oy + 3.2, z);
      dummies.push(dummy);
      return dummy;
    };

    spawnDummy('ty_unarmored', 'standard', ox - 12, oz + 2, 'UNARMORED', '#f8fafc');
    spawnDummy('ty_armored', 'heavy', ox - 4, oz + 2, 'ARMORED (BLAZE FIST)', '#fb923c', { armor: 100 });
    spawnDummy('ty_shielded', 'elite', ox + 4, oz + 2, 'SHIELDED (PHOENIX CRY)', '#38bdf8', { shield: true });
    const attackerDummy = spawnDummy('ty_attacker', 'standard', ox + 12, oz + 2, 'ATTACKER (GUARD BURN Q)', '#ef4444', { attacker: true });
    const hiddenDummy = spawnDummy('ty_hidden', 'elite', ox + 22, oz + 2, 'HIDDEN (HEAT SIGHT V)', '#facc15', { hidden: true });

    // Hidden marker for Heat Sight
    startingKit.registerHeatSightMarker({
      id: 'ty_marker_hidden',
      kind: 'hidden_enemy',
      position: new THREE.Vector3(ox + 22, oy + 1.2, oz + 2),
      label: 'HIDDEN TARGET',
    });

    // Person in danger dummy (civilian rig + Heat Sight marker)
    const dangerRig = new HumanoidRig(sharedGeos, {
      skinColor: 0xd9ad8e,
      shirtColor: 0x0ea5e9,
      jacketColor: 0xf97316,
      pantsColor: 0x1e293b,
      hairColor: 0x2b1f18,
      accentColor: 0xfbbf24,
      scaleX: 0.96, scaleY: 0.96, scaleZ: 0.96,
      shoulderScale: 0.94, hipScale: 1.0,
    }, false);
    dangerRig.root.position.set(ox - 24, oy, oz + 2);
    root.add(dangerRig.root);
    addLabel('PERSON IN DANGER (V)', '#ff6b00', ox - 24, oy + 3.0, oz + 2);
    startingKit.registerHeatSightMarker({
      id: 'ty_marker_danger',
      kind: 'danger_person',
      position: new THREE.Vector3(ox - 24, oy + 1.3, oz + 2),
      label: 'CIVILIAN IN DANGER',
    });

    // Glass cage & lock around trapped civilian (test for Phoenix Cry shatter!)
    const glassCageMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      }),
    );
    const glassCageGeo = trackGeo(new THREE.BoxGeometry(2.6, 2.8, 2.6));
    const glassCageMesh = new THREE.Mesh(glassCageGeo, glassCageMat);
    glassCageMesh.position.set(ox - 24, oy + 1.4, oz + 2);
    root.add(glassCageMesh);
    const lockMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const lockMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.55, 0.25)), lockMat);
    lockMesh.position.set(ox - 24, oy + 1.35, oz + 3.35);
    root.add(lockMesh);
    addLabel('GLASS / LOCK (PHOENIX CRY)', '#bae6fd', ox - 24, oy + 3.85, oz + 2);

    // Fast-moving dummy to test Flare Time (Hold G)
    const speedDummy = spawnDummy('ty_speed_dummy', 'elite', ox, oz - 24, 'FAST DUMMY (FLARE TIME G)', '#facc15');
    let speedDummyPhase = 0;

    // 3. Throwables: Crates, Parked Car, Lampposts
    const crateGeo = trackGeo(new THREE.BoxGeometry(1.3, 1.3, 1.3));
    const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 }));
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(crateGeo, crateMat);
      const pos = new THREE.Vector3(ox - 18 + i * 2.2, oy + 0.65, oz + 14);
      m.position.copy(pos);
      root.add(m);
      const wt: WorldThrowable = {
        id: `ty_crate_${i}`,
        kind: 'crate',
        label: 'Crate',
        mesh: m,
        position: pos.clone(),
        velocity: new THREE.Vector3(),
        homePosition: pos.clone(),
        homeRotation: new THREE.Euler(),
        radius: 0.85,
        height: 1.3,
        mass: 1.0,
        isHeld: false,
        isThrown: false,
        inYardOnly: true,
      };
      startingKit.registerWorldThrowable(wt);
    }
    addLabel('THROWABLES (RMB / LMB)', '#fb923c', ox - 16, oy + 2.8, oz + 14);

    // Parked Car
    const carGroup = new THREE.Group();
    const carBodyGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.95, 4.4));
    const carTopGeo = trackGeo(new THREE.BoxGeometry(1.8, 0.68, 2.2));
    const carMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.65 }));
    const carBody = new THREE.Mesh(carBodyGeo, carMat); carBody.position.y = 0.65;
    const carTop = new THREE.Mesh(carTopGeo, carMat); carTop.position.set(0, 1.4, -0.2);
    carGroup.add(carBody, carTop);
    const carPos = new THREE.Vector3(ox - 6, oy, oz + 16);
    carGroup.position.copy(carPos);
    root.add(carGroup);
    startingKit.registerWorldThrowable({
      id: 'ty_car_1',
      kind: 'car',
      label: 'Parked Car',
      mesh: carGroup,
      position: carPos.clone(),
      velocity: new THREE.Vector3(),
      homePosition: carPos.clone(),
      homeRotation: new THREE.Euler(),
      radius: 1.8,
      height: 1.8,
      mass: 2.6,
      isHeld: false,
      isThrown: false,
      inYardOnly: true,
    });

    // Two Lampposts
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8));
    const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 }));
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(poleGeo, poleMat);
      const pos = new THREE.Vector3(ox + 2 + i * 5.5, oy + 2.6, oz + 16);
      m.position.copy(pos);
      root.add(m);
      startingKit.registerWorldThrowable({
        id: `ty_lamp_${i}`,
        kind: 'lamppost',
        label: 'Lamppost',
        mesh: m,
        position: pos.clone(),
        velocity: new THREE.Vector3(),
        homePosition: pos.clone(),
        homeRotation: new THREE.Euler(),
        radius: 0.45,
        height: 5.2,
        mass: 1.4,
        isHeld: false,
        isThrown: false,
        inYardOnly: true,
      });
    }

    // 4. Spark Burst Beacons & Switch + Gate
    const beaconPedGeo = trackGeo(new THREE.CylinderGeometry(0.7, 0.85, 2.2, 10));
    const beaconPedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 }));
    const beaconOrbGeo = trackGeo(new THREE.SphereGeometry(0.52, 12, 10));

    for (let i = 0; i < 2; i++) {
      const bx = ox - 10 + i * 10;
      const bz = oz - 16;
      const ped = new THREE.Mesh(beaconPedGeo, beaconPedMat);
      ped.position.set(bx, oy + 1.1, bz);
      root.add(ped);
      const indMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x334155 }));
      const orb = new THREE.Mesh(beaconOrbGeo, indMat);
      orb.position.set(bx, oy + 2.75, bz);
      root.add(orb);
      const tgt: SparkTarget = {
        id: `ty_beacon_${i}`,
        kind: 'beacon',
        position: orb.position.clone(),
        radius: 1.1,
        activated: false,
        label: `Beacon ${i + 1}`,
        indicatorMesh: orb,
        indicatorMat: indMat,
      };
      startingKit.registerSparkTarget(tgt);
    }
    addLabel('SPARK BEACONS (R)', '#ff8c1a', ox - 5, oy + 4.4, oz - 16);

    // Gate controlled by Switch
    const gateGeo = trackGeo(new THREE.BoxGeometry(8, 5.2, 0.6));
    const gateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }));
    const gateMesh = new THREE.Mesh(gateGeo, gateMat);
    gateMesh.position.set(ox + 16, oy + 2.6, oz - 16);
    root.add(gateMesh);

    const swMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x334155 }));
    const swMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.1, 0.5)), swMat);
    swMesh.position.set(ox + 10.5, oy + 1.8, oz - 14.5);
    root.add(swMesh);
    addLabel('SPARK SWITCH (R)', '#fbbf24', ox + 10.5, oy + 3.4, oz - 14.5);

    // 4b. SUNGAZE Testing Station (east side of yard)
    const sgBaseX = ox + 26;
    const sgBaseZ = oz + 8;

    // Keypad Lock + small test shutter indicator
    const keypadMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const keypadMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.2, 0.35)), keypadMat);
    keypadMesh.position.set(sgBaseX - 6, oy + 1.8, sgBaseZ);
    root.add(keypadMesh);
    const kpShutterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 }));
    const kpShutter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 3.6, 0.4)), kpShutterMat);
    kpShutter.position.set(sgBaseX - 6, oy + 1.8, sgBaseZ - 1.4);
    root.add(kpShutter);
    let kpOpen = false;
    addLabel('KEYPAD LOCK (TAP Z)', '#fb923c', sgBaseX - 6, oy + 4.3, sgBaseZ);

    // Thin Cable
    const cableMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const cableMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8)), cableMat);
    cableMesh.position.set(sgBaseX, oy + 2.1, sgBaseZ);
    root.add(cableMesh);
    addLabel('THIN CABLE (TAP Z)', '#facc15', sgBaseX, oy + 4.8, sgBaseZ);

    // Fuse
    const fuseMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x64748b }));
    const fuseMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 1.15, 10)), fuseMat);
    fuseMesh.position.set(sgBaseX + 5.5, oy + 1.7, sgBaseZ);
    root.add(fuseMesh);
    addLabel('FUSE (TAP Z)', '#fb7185', sgBaseX + 5.5, oy + 3.4, sgBaseZ);

    // Thin Wood/Plastic Cover Wall (burns through)
    const coverMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9a6b41, roughness: 0.88 }));
    const coverMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 2.8, 0.25)), coverMat);
    coverMesh.position.set(sgBaseX + 12.5, oy + 1.4, sgBaseZ);
    root.add(coverMesh);
    addLabel('THIN COVER (Z)', '#d6a46d', sgBaseX + 12.5, oy + 3.6, sgBaseZ);

    // Row of 3 Armored Dummies (test Sunbeam armor melt without Blaze Fist)
    for (let i = 0; i < 3; i++) {
      const adPos = new THREE.Vector3(sgBaseX - 5 + i * 4.5, oy, sgBaseZ - 11);
      const ad = new EnemyEntity(
        `ty_sungaze_armored_${i}`,
        'heavy',
        adPos,
        [adPos],
        sharedGeos,
        collision,
        particles,
        sound,
        onEnemyCallbacks,
        { nonLethalOnly: true, frozen: true },
      );
      ad.armor = 90;
      ad.maxArmor = 90;
      dummies.push(ad);
      root.add(ad.rig.root);
    }
    addLabel('ARMORED DUMMIES (HOLD Z)', '#f97316', sgBaseX - 0.5, oy + 3.8, sgBaseZ - 11);

    // Crowd of safe civilian figures (test BEAM CUT OFF safety!)
    const civilianPositions: THREE.Vector3[] = [];
    const safeCivRigs: HumanoidRig[] = [];
    for (let i = 0; i < 3; i++) {
      const civPos = new THREE.Vector3(sgBaseX + 11.5 + (i - 1) * 2.1, oy, sgBaseZ - 9.5 + (i % 2) * 1.1);
      const rig = new HumanoidRig(sharedGeos, {
        skinColor: i === 1 ? 0xc68642 : 0xd9ad8e,
        shirtColor: i === 1 ? 0x38bdf8 : 0x22c55e,
        jacketColor: i === 2 ? 0x16a34a : 0x0ea5e9,
        pantsColor: 0x1e293b,
        hairColor: i === 0 ? 0x2b1f18 : 0x111827,
        accentColor: 0xe0f2fe,
        scaleX: 0.96,
        scaleY: 0.96,
        scaleZ: 0.96,
      });
      rig.root.position.copy(civPos);
      rig.root.rotation.y = Math.PI;
      root.add(rig.root);
      safeCivRigs.push(rig);
      civilianPositions.push(civPos);
    }
    addLabel('CIVILIANS · BEAM CUT OFF', '#34d399', sgBaseX + 11.5, oy + 3.3, sgBaseZ - 9.5);

    const registerSungazeTestTargets = () => {
      if (!sungaze) return;
      sungaze.clearTargetsByPrefix('ty_sg_');
      sungaze.registerTarget({
        id: 'ty_sg_keypad',
        kind: 'keypad_lock',
        position: keypadMesh.position.clone(),
        radius: 1.0,
        triggered: false,
        onTrigger: () => {
          kpOpen = true;
          keypadMat.color.setHex(0xef4444);
          particles.emitBurst(keypadMesh.position, 14, 0xff9f1c, 5, 0.4, 2, 0.7);
          sound.playPropShatter(keypadMesh.position);
        },
      });
      sungaze.registerTarget({
        id: 'ty_sg_cable',
        kind: 'cable',
        position: cableMesh.position.clone(),
        radius: 0.9,
        triggered: false,
        onTrigger: () => {
          cableMesh.visible = false;
          particles.emitBurst(cableMesh.position, 16, 0xfacc15, 6.5, 0.45, 3, 0.8);
          sound.playSungazePinpoint();
        },
      });
      sungaze.registerTarget({
        id: 'ty_sg_fuse',
        kind: 'fuse',
        position: fuseMesh.position.clone(),
        radius: 1.0,
        triggered: false,
        onTrigger: () => {
          fuseMat.color.setHex(0xff5500);
          particles.emitBurst(fuseMesh.position, 18, 0xff6b1a, 7, 0.5, 3, 0.9);
          sound.playFireIgnite(fuseMesh.position);
        },
      });
      sungaze.registerTarget({
        id: 'ty_sg_cover',
        kind: 'thin_cover',
        position: coverMesh.position.clone(),
        radius: 2.8,
        triggered: false,
        health: 55,
        maxHealth: 55,
        onHeat: () => {
          coverMat.color.setHex(0x451a03);
        },
        onTrigger: () => {
          coverMesh.visible = false;
          particles.emitBurst(coverMesh.position, 22, 0xff7b00, 6.5, 0.55, 2, 0.9);
          sound.playPropShatter(coverMesh.position);
        },
      });
    };
    registerSungazeTestTargets();

    const handle: TrainingYardHandle = {
      root,
      dummies,
      civilianPositions,
      attackDummyTimer: 1.8,
      gateMesh,
      gateOpen: false,
      glassCageIntact: true,
      shatterGlassAndLocks(origin, radius) {
        if (!handle.glassCageIntact) return false;
        if (glassCageMesh.position.distanceTo(origin) > radius + 2.2) return false;
        handle.glassCageIntact = false;
        glassCageMesh.visible = false;
        lockMesh.visible = false;
        particles.emitBurst(glassCageMesh.position, 28, 0xbae6fd, 9.5, 0.65, 2.5, 1.0);
        particles.emitBurst(lockMesh.position, 14, 0xfbbf24, 6.5, 0.5, 1.8, 0.8);
        sound.playGlassCascadeShatter();
        return true;
      },
      update(dt, playerPos, isPlayerAlive, onDummySwing) {
        if (!root.visible) return;

        // Animate gate & Sungaze keypad test shutter
        const targetGateY = handle.gateOpen ? oy + 7.2 : oy + 2.6;
        gateMesh.position.y = THREE.MathUtils.damp(gateMesh.position.y, targetGateY, 7, dt);
        const targetKpY = kpOpen ? oy + 5.2 : oy + 1.8;
        kpShutter.position.y = THREE.MathUtils.damp(kpShutter.position.y, targetKpY, 7, dt);

        // Reveal hidden dummy lightly when Heat Sight is toggled ON
        hiddenDummy.rig.root.visible = startingKit.heatSightActive || !hiddenDummy.isHidden;

        // Fast-moving dummy zig-zags rapidly (easy to catch during Flare Time!)
        if (speedDummy.isAlive()) {
          speedDummyPhase += dt * 4.4;
          const sx = ox + Math.sin(speedDummyPhase) * 14.5;
          const sz = oz - 24 + Math.cos(speedDummyPhase * 2.0) * 3.5;
          speedDummy.position.set(sx, oy, sz);
          speedDummy.rig.root.position.set(sx, oy, sz);
          speedDummy.rig.root.rotation.y = Math.cos(speedDummyPhase) > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        }

        // Keep test dummies alive and respawn them cleanly if knocked out
        for (let i = 0; i < dummies.length; i++) {
          const d = dummies[i];
          if (d.aiState === 'KnockedOut' || d.aiState === 'Defeated') {
            d.deathTimer += dt;
            if (d.deathTimer > 3.0) {
              d.deathTimer = 0;
              d.aiState = 'Idle';
              d.health = d.maxHealth;
              d.armor = d.maxArmor;
              d.position.copy(d.homePosition);
              d.rig.root.position.copy(d.homePosition);
              d.rig.root.scale.setScalar(1);
            }
            continue;
          }
          d.update(dt, playerPos, isPlayerAlive);
        }

        // Periodic telegraphed strike from the Guard Burn attacker dummy
        if (attackerDummy.isAlive() && attackerDummy.staggerTimer <= 0) {
          const dist = attackerDummy.position.distanceTo(playerPos);
          if (dist < 10.5) {
            handle.attackDummyTimer -= dt;
            if (handle.attackDummyTimer <= 0.4 && handle.attackDummyTimer > 0) {
              // Brief orange telegraph spark
              attackerDummy.rig.setMindControlGlow(1.0);
            }
            if (handle.attackDummyTimer <= 0) {
              handle.attackDummyTimer = 2.6;
              attackerDummy.rig.setMindControlGlow(0);
              onDummySwing(attackerDummy.position, 14, attackerDummy.id);
            }
          }
        }
      },
      reset() {
        handle.gateOpen = false;
        handle.attackDummyTimer = 1.8;
        gateMesh.position.y = oy + 2.6;
        kpOpen = false;
        kpShutter.position.y = oy + 1.8;
        keypadMat.color.setHex(0x38bdf8);
        cableMesh.visible = true;
        fuseMat.color.setHex(0x64748b);
        coverMesh.visible = true;
        coverMat.color.setHex(0x9a6b41);
        registerSungazeTestTargets();
        for (const d of dummies) {
          d.aiState = 'Idle';
          d.health = d.maxHealth;
          d.armor = d.maxArmor;
          d.position.copy(d.homePosition);
          d.rig.root.position.copy(d.homePosition);
          d.rig.root.scale.setScalar(1);
          d.staggerTimer = 0;
          d.burnTimer = 0;
        }
      },
      dispose() {
        startingKit.clearSparkTargetsByPrefix('ty_');
        startingKit.clearWorldThrowablesByPrefix('ty_');
        startingKit.clearHeatSightMarkersByPrefix('ty_');
        sungaze?.clearTargetsByPrefix('ty_sg_');
        for (const d of dummies) d.dispose();
        for (const r of safeCivRigs) r.dispose();
        dangerRig.dispose();
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
        texs.forEach((t) => t.dispose());
        if (root.parent) root.parent.remove(root);
      },
    };

    startingKit.registerSparkTarget({
      id: 'ty_switch_gate',
      kind: 'switch',
      position: swMesh.position.clone(),
      radius: 1.0,
      activated: false,
      label: 'Gate Switch',
      indicatorMesh: swMesh,
      indicatorMat: swMat,
      onActivate: (active) => {
        handle.gateOpen = active;
      },
    });

    // 5. Ledge & Tall Dive Platforms
    const platMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x263449, roughness: 0.65, metalness: 0.35 }));
    // Low ledge platform (4.2m high)
    const ledgeGeo = trackGeo(new THREE.BoxGeometry(10, 4.2, 6));
    const ledgeMesh = new THREE.Mesh(ledgeGeo, platMat);
    ledgeMesh.position.set(ox - 28, oy + 2.1, oz - 24);
    root.add(ledgeMesh);
    collision.addBox({
      id: 'ty_ledge_low',
      minX: ox - 33, maxX: ox - 23,
      minY: oy, maxY: oy + 4.2,
      minZ: oz - 27, maxZ: oz - 21,
    });
    addLabel('LEDGE GRAB (SPACE)', '#38bdf8', ox - 28, oy + 5.6, oz - 24);

    // Tall dive tower (18m high)
    const towerGeo = trackGeo(new THREE.BoxGeometry(9, 18, 9));
    const towerMesh = new THREE.Mesh(towerGeo, platMat);
    towerMesh.position.set(ox - 40, oy + 9, oz - 10);
    root.add(towerMesh);
    collision.addBox({
      id: 'ty_dive_tower',
      minX: ox - 44.5, maxX: ox - 35.5,
      minY: oy, maxY: oy + 18,
      minZ: oz - 14.5, maxZ: oz - 5.5,
    });
    addLabel('DIVE PLATFORM (C IN FLIGHT)', '#ff6a00', ox - 40, oy + 19.8, oz - 10);

    return handle;
  }
}
