import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { KillaHunterDrones } from '../enemies/KillaHunterDrones';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import {
  DialogueLineState,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import {
  MeridianSkywayBuilder,
  SKYWAY_BRIDGE_T_START,
  SKYWAY_DECK_WIDTH,
  SKYWAY_HALF_WIDTH,
} from '../world/MeridianSkywayBuilder';
import { StoryCheckpointId } from './StorySave';
import { getForeshadowLevel } from './BossOrderSystem';
import { getMission6Foreshadow } from './BossReactionsContent';

export type Mission6PartAPhase =
  | 'intro_hale_1'
  | 'intro_hale_2'
  | 'intro_convoy_pan'
  | 'intro_brian'
  | 'chase'
  | 'convoy'
  | 'bridge_freeze'
  | 'bridge_brian_1'
  | 'bridge_brian_2'
  | 'bridge_vanish'
  | 'to_be_continued';

interface ConvoyGuard {
  mesh: THREE.Group;
  hp: number;
  alive: boolean;
  localOffset: THREE.Vector3;
}

interface ConvoyTruck {
  index: number; // 0 = rear decoy, 1 = decoy 2, 2 = decoy 3, 3 = lead master records truck
  tOffset: number; // distance behind lead truck in spline t
  laneOffset: number;
  group: THREE.Group;
  doorL: THREE.Mesh;
  doorR: THREE.Mesh;
  caseMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  doorOpenProgress: number; // 0 -> 1
  doorRipped: boolean;
  guards: ConvoyGuard[];
  inspected: boolean;
  worldPos: THREE.Vector3;
  worldYaw: number;
}

interface SecurityCar {
  tOffset: number;
  laneOffset: number;
  targetLane: number;
  mesh: THREE.Group;
  worldPos: THREE.Vector3;
  ramCooldown: number;
}

interface ChaseHazard {
  kind: 'overturned_car' | 'fireball' | 'debris';
  mesh: THREE.Group;
  t: number;
  laneOffset: number;
  yOffset: number;
  worldPos: THREE.Vector3;
  hovering: boolean;
}

interface FrozenSpark {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
}

interface AfterImage {
  mesh: THREE.Group;
  life: number;
}

export interface Mission6PartACallbacks {
  onShakeCamera: (amount: number) => void;
  onCheckpointReached?: (cp: StoryCheckpointId) => void;
  onDamagePlayer: (amount: number, knockDir: THREE.Vector3) => void;
}

const BRIAN_FREEZE_LINES: readonly string[] = [
  'This is what my life looks like. All the time. Pretty, right?',
  'You\'re doing great. For a statue.',
  'Fun fact: I\'ve read every book in the city library. Took me a Tuesday.',
  'I\'ve been talking for ten minutes. For you, that was half a second.',
];

const _pA = new THREE.Vector3();
const _tA = new THREE.Vector3();
const _rA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const UP_VEC = new THREE.Vector3(0, 1, 0);

function makeLabelSprite(text: string, bg: string, fg: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = fg;
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.2, 1.15, 1);
  return sprite;
}

/**
 * Mission 6, Part A: "ZERO SECOND"
 * High-speed chase along the expanded 12-lane Meridian Skyway & Skyway Bridge,
 * featuring KILLA Hunter Drones, Brian's periodic 4s time freezes, door-ripping
 * armored convoy trucks, and the Skyway Bridge cliffhanger.
 */
export class Mission6PartAController {
  public readonly root = new THREE.Group();
  public readonly hunterDrones: KillaHunterDrones;
  public phase: Mission6PartAPhase = 'intro_hale_1';

  private convoyT = 0.24;
  private convoySpeed = 16.5; // world m/s along Skyway spline (fun to catch while flying!)
  private trucks: ConvoyTruck[] = [];
  private escorts: SecurityCar[] = [];
  private hazards: ChaseHazard[] = [];
  private frozenSparks: FrozenSpark[] = [];
  private afterImages: AfterImage[] = [];

  private brianGroup: THREE.Group;
  private dataDriveGroup: THREE.Group;
  private driveSprite: THREE.Sprite;
  private stolenItemMesh: THREE.Mesh;

  private activeDialogue: DialogueLineState | null = null;
  private phaseTimer = 0;
  private elapsedSeconds = 0;
  private animTime = 0;
  private droneCommsPlayed = false;
  private droneRespawnTimer = 0;
  private firstDroneSpawned = false;
  private convoyCheckpointReached = false;
  private collisionCooldown = 0;
  private doorHoldProgress = 0;
  private activeDoorTruck: ConvoyTruck | null = null;
  private lastFreezeLineIdx = -1;
  private freezeCount = 0;

  // Brian's time freeze state (~every 30s for 4s)
  private timeFrozen = false;
  private timeFreezeTimer = 0;
  private nextTimeFreezeIn = 26.0;
  private yellowTintStrength = 0;
  private clockTickAccum = 0;
  private brianAction: 'push_car' | 'turn_drone' | 'steal_item' | 'ruffle_hair' = 'push_car';
  private brianActionDone = false;
  private afterImageAccum = 0;
  private freezeEndedFlash = 0;

  // Visual / HUD state
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private hazardWarning: string | null = null;
  private fadeOutAlpha = 0;
  private decoysOpened = 0;
  private brianEndingT = 0;
  private lockWarningActive = false;

  // GENESIS & Hollow foreshadowing state (scaled 1–4 by bosses defeated)
  private foreshadowOverrideLevel: (1 | 2 | 3 | 4) | null = null;
  private genesisDashboardText: string | null = null;
  private genesisDashboardTimer = 0;
  private foreshadowText: string | null = null;
  private foreshadowTextTimer = 0;
  private yieldForeshadowTriggered = false;
  private trucksYieldActive = false;
  private hunchedFigureGroup: THREE.Group;
  private hunchedHeadPivot: THREE.Group;
  private hunchedFigureVisible = false;

  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly player: PlayerController,
    private readonly sound: SoundEffects,
    private readonly collisionWorld: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly skyway: MeridianSkywayBuilder,
    private readonly callbacks: Mission6PartACallbacks,
    startCheckpoint: StoryCheckpointId = 'mission6_part_a_intro',
  ) {
    this.root.name = 'Mission6PartAZeroSecond';
    scene.add(this.root);

    this.hunterDrones = new KillaHunterDrones(scene, collisionWorld, particles, sound);

    this.brianGroup = this.buildBrianFigure();
    this.brianGroup.visible = false;
    this.root.add(this.brianGroup);

    // Glowing data drive marked "DISCARD PROGRAM: MASTER RECORDS"
    this.dataDriveGroup = new THREE.Group();
    const driveBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.65)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 })),
    );
    const driveCore = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.26, 0)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    );
    this.driveSprite = makeLabelSprite('DISCARD PROGRAM: MASTER RECORDS', '#0b0f19', '#facc15');
    this.driveSprite.position.set(0, 1.05, 0);
    this.dataDriveGroup.add(driveBody, driveCore, this.driveSprite);
    this.dataDriveGroup.visible = false;
    this.root.add(this.dataDriveGroup);

    this.stolenItemMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.7, 0.45, 0.9)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
    );
    this.stolenItemMesh.visible = false;
    this.root.add(this.stolenItemMesh);

    this.buildConvoy();
    this.buildEscorts();
    this.buildChaseHazards();

    // Hunched figure silhouette standing inside a tunnel mouth under the Skyway.
    // Visible ONLY during Brian's time freezes — slowly turns its head toward PHONIX.
    const hunched = this.buildHunchedFigure();
    this.hunchedFigureGroup = hunched.group;
    this.hunchedHeadPivot = hunched.headPivot;
    this.hunchedFigureGroup.visible = false;
    this.root.add(this.hunchedFigureGroup);

    // Handle checkpoints cleanly
    let preOpen = 0;
    if (startCheckpoint === 'mission6_part_a_convoy') {
      this.convoyT = 0.36;
      this.convoyCheckpointReached = true;
      this.phase = 'convoy';
    } else if (startCheckpoint === 'mission6_part_a_t1') {
      this.convoyT = 0.42;
      this.convoyCheckpointReached = true;
      preOpen = 1;
      this.phase = 'convoy';
    } else if (startCheckpoint === 'mission6_part_a_t2') {
      this.convoyT = 0.50;
      this.convoyCheckpointReached = true;
      preOpen = 2;
      this.phase = 'convoy';
    } else if (startCheckpoint === 'mission6_part_a_t3') {
      this.convoyT = SKYWAY_BRIDGE_T_START + 0.04;
      this.convoyCheckpointReached = true;
      preOpen = 3;
      this.phase = 'convoy';
    } else {
      this.convoyT = 0.25;
      this.phase = 'intro_hale_1';
      this.phaseTimer = 4.2;
      this.activeDialogue = {
        id: 'm6-hale-1',
        speaker: 'HALE',
        speakerLabel: 'HALE (COMMS)',
        colorHex: '#4ade80',
        text: "KILLA's moving the master records of the Discard program tonight. Armored convoy, on the Skyway. Brian's going after it.",
        mode: 'comms',
      };
      this.callbacks.onCheckpointReached?.('mission6_part_a_intro');
    }

    for (let i = 0; i < preOpen; i++) {
      const tr = this.trucks[i];
      if (!tr) continue;
      tr.doorRipped = true;
      tr.doorOpenProgress = 1;
      tr.inspected = true;
      tr.beaconMesh.visible = false;
      tr.caseMesh.visible = false;
      for (const g of tr.guards) {
        g.alive = false;
        g.mesh.visible = false;
      }
      this.decoysOpened++;
    }

    this.updateConvoyTransforms(0);

    // Position player aloft above the Skyway looking straight down the highway toward the convoy
    const spawnT = this.phase === 'convoy' ? Math.max(0.18, this.convoyT - 0.045) : 0.14;
    this.skyway.sampleAt(spawnT, _pA, _tA);
    const spawnYaw = Math.atan2(_tA.x, _tA.z);
    this.player.teleportTo(_pA.x, _pA.y + 11.5, _pA.z, spawnYaw);
    this.player.heal(120);

    if (this.phase === 'convoy') {
      this.spawnHunterPack();
      this.showBanner(`CHECKPOINT · ${this.decoysOpened}/3 DECOYS CHECKED`);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private buildBrianFigure(): THREE.Group {
    const g = new THREE.Group();
    const suitMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.55,
      }),
    );
    const darkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.3,
        metalness: 0.65,
      }),
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe5b89b, roughness: 0.65 }),
    );
    const visorMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

    const torso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.72, 0.32)), suitMat);
    torso.position.y = 1.18;
    const chestStripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.58, 0.35)), darkMat);
    chestStripe.position.y = 1.18;
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8)), skinMat);
    head.position.y = 1.76;
    const hair = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.4)), darkMat);
    hair.position.set(0, 1.9, -0.02);
    const visor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.08)), visorMat);
    visor.position.set(0, 1.76, 0.19);
    const legL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.2, 0.78, 0.22)), suitMat);
    legL.position.set(-0.15, 0.42, 0);
    const legR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.2, 0.78, 0.22)), darkMat);
    legR.position.set(0.15, 0.42, 0);
    const armL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.18)), suitMat);
    armL.position.set(-0.38, 1.14, 0.08);
    const armR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.18)), suitMat);
    armR.position.set(0.38, 1.14, 0.08);
    armR.name = 'brianArmR';

    g.add(torso, chestStripe, head, hair, visor, legL, legR, armL, armR);
    return g;
  }

  private buildHunchedFigure(): { group: THREE.Group; headPivot: THREE.Group } {
    const group = new THREE.Group();
    const darkMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x06080f }),
    );
    const rimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.48,
      }),
    );
    const tunnelFrameMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x0b0f19 }),
    );

    // Subtle dark tunnel-mouth backing recess under the Skyway
    const archBack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.6, 5.2, 1.2)),
      tunnelFrameMat,
    );
    archBack.position.set(0, 2.6, -1.5);
    group.add(archBack);

    // Hunched body silhouette
    const legs = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.95, 1.15, 0.72)),
      darkMat,
    );
    legs.position.set(0, 0.58, 0);

    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.38, 1.35, 0.92)),
      darkMat,
    );
    torso.position.set(0, 1.65, 0.14);
    torso.rotation.x = 0.28;

    const shoulders = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.62, 0.44, 0.84)),
      rimMat,
    );
    shoulders.position.set(0, 2.22, 0.24);
    shoulders.rotation.x = 0.2;

    const armL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, 1.48, 0.34)),
      darkMat,
    );
    armL.position.set(-0.84, 1.35, 0.25);
    armL.rotation.z = 0.08;

    const armR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.34, 1.56, 0.36)),
      darkMat,
    );
    armR.position.set(0.86, 1.3, 0.28);
    armR.rotation.z = -0.1;

    // Head pivot turns slowly toward the player while everything else is frozen
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 2.42, 0.38);

    const head = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.34, 8, 6)),
      darkMat,
    );
    head.scale.set(0.92, 1.08, 1.06);
    head.position.set(0, 0.24, 0.05);

    const glintMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.42,
      }),
    );
    const eyeL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.04)),
      glintMat,
    );
    eyeL.position.set(-0.11, 0.27, 0.37);
    const eyeR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.04)),
      glintMat,
    );
    eyeR.position.set(0.11, 0.27, 0.37);

    headPivot.add(head, eyeL, eyeR);
    group.add(legs, torso, shoulders, armL, armR, headPivot);
    return { group, headPivot };
  }

  public getEffectiveForeshadowLevel(): 1 | 2 | 3 | 4 {
    return this.foreshadowOverrideLevel ?? getForeshadowLevel();
  }

  public setForeshadowOverrideLevel(level: (1 | 2 | 3 | 4) | null): void {
    this.foreshadowOverrideLevel = level;
  }

  public triggerForeshadowScene(level?: 1 | 2 | 3 | 4): void {
    if (level) {
      this.foreshadowOverrideLevel = level;
    }
    const lvl = this.getEffectiveForeshadowLevel();
    const cfg = getMission6Foreshadow(lvl);
    this.yieldForeshadowTriggered = true;
    this.trucksYieldActive = true;
    if (cfg.dashboardGenesisText) {
      this.genesisDashboardText = "Route cleared. You're welcome.";
      this.genesisDashboardTimer = 5.2;
    } else {
      this.genesisDashboardText = null;
      this.genesisDashboardTimer = 0;
    }
    if (cfg.manifestLine) {
      this.foreshadowText = 'MANIFEST: "Vessel compatibility: confirmed."';
      this.foreshadowTextTimer = 5.6;
    }
    if (!this.timeFrozen) {
      this.triggerBrianTimeFreeze();
    } else {
      this.positionHunchedFigureUnderSkyway();
    }
  }

  private positionHunchedFigureUnderSkyway(): void {
    const skyT = Math.max(0.08, Math.min(0.88, this.convoyT + 0.01));
    this.skyway.sampleAt(skyT, _pA, _tA, _rA);
    this.hunchedFigureGroup.position.set(
      _pA.x + _rA.x * 11.5,
      Math.max(0, _pA.y - 12.2),
      _pA.z + _rA.z * 11.5,
    );
    this.hunchedFigureGroup.rotation.y = Math.atan2(
      this.player.position.x - this.hunchedFigureGroup.position.x,
      this.player.position.z - this.hunchedFigureGroup.position.z,
    );
    this.hunchedHeadPivot.rotation.set(0, -0.55, 0);
    this.hunchedFigureGroup.visible = true;
    this.hunchedFigureVisible = true;
  }

  private buildConvoy(): void {
    const whiteArmor = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.34, metalness: 0.45 }),
    );
    const redStripe = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.32,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    const darkChassis = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.45 }),
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.1, metalness: 0.9 }),
    );
    const headLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
    const tailLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff1e3c }));

    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(3.8, 3.2, 10.6));
    const cabGeo = this.trackGeo(new THREE.BoxGeometry(3.6, 2.7, 3.4));
    const stripeGeo = this.trackGeo(new THREE.BoxGeometry(3.92, 0.48, 10.2));
    const roofCapGeo = this.trackGeo(new THREE.BoxGeometry(3.3, 0.35, 9.8));
    const doorGeo = this.trackGeo(new THREE.BoxGeometry(1.75, 2.7, 0.25));
    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 0.5, 10));
    wheelGeo.rotateZ(Math.PI * 0.5);
    const caseGeo = this.trackGeo(new THREE.BoxGeometry(1.3, 0.7, 1.0));
    const guardBodyGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.85, 0.35));
    const guardHeadGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 8, 6));
    const guardVisorGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.12));
    const guardMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 }));
    const guardVisorMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff2446 }));

    // 4 heavy armored KILLA trucks (index 3 is the Lead Truck!)
    const offsets = [
      { tOffset: -0.072, lane: 9.2 },  // Rear decoy 1
      { tOffset: -0.048, lane: 14.5 }, // Decoy 2
      { tOffset: -0.024, lane: 6.2 },  // Decoy 3
      { tOffset: 0.0, lane: 10.5 },    // Lead truck (master records)
    ];

    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const box = new THREE.Mesh(bodyGeo, whiteArmor);
      box.position.set(0, 2.55, -1.6);
      const stripe = new THREE.Mesh(stripeGeo, redStripe);
      stripe.position.set(0, 2.55, -1.6);
      const roof = new THREE.Mesh(roofCapGeo, darkChassis);
      roof.position.set(0, 4.2, -1.6);
      const cab = new THREE.Mesh(cabGeo, whiteArmor);
      cab.position.set(0, 2.15, 5.2);
      const windshield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 0.9, 0.2)), glassMat);
      windshield.position.set(0, 2.65, 6.9);
      const hl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 0.22, 0.2)), headLightMat);
      hl.position.set(0, 1.35, 6.94);
      const tl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 0.22, 0.2)), tailLightMat);
      tl.position.set(0, 1.25, -6.96);

      // Tearable rear doors
      const doorL = new THREE.Mesh(doorGeo, whiteArmor);
      doorL.position.set(-0.92, 2.55, -7.02);
      const doorR = new THREE.Mesh(doorGeo, whiteArmor);
      doorR.position.set(0.92, 2.55, -7.02);

      // Wheels
      for (const wz of [-5.2, -2.0, 1.4, 5.0]) {
        for (const wx of [-1.95, 1.95]) {
          const w = new THREE.Mesh(wheelGeo, darkChassis);
          w.position.set(wx, 0.72, wz);
          g.add(w);
        }
      }

      // Locked data case visible inside after doors are ripped
      const caseMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: i === 3 ? 0xfacc15 : 0x38bdf8 }),
      );
      const caseMesh = new THREE.Mesh(caseGeo, caseMat);
      caseMesh.position.set(0, 1.65, -4.4);
      caseMesh.visible = false;

      // Objective roof beacon
      const beaconMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: i === 3 ? 0xfacc15 : 0xff2446,
          transparent: true,
          opacity: 0.78,
        }),
      );
      const beaconMesh = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.95, 0)), beaconMat);
      beaconMesh.position.set(0, 6.5, -1.6);

      // KILLA guards stationed inside each truck
      const guards: ConvoyGuard[] = [];
      for (let gi = 0; gi < 2; gi++) {
        const gg = new THREE.Group();
        const gb = new THREE.Mesh(guardBodyGeo, guardMat);
        gb.position.y = 1.05;
        const gh = new THREE.Mesh(guardHeadGeo, guardMat);
        gh.position.y = 1.65;
        const gv = new THREE.Mesh(guardVisorGeo, guardVisorMat);
        gv.position.set(0, 1.65, -0.18);
        gg.add(gb, gh, gv);
        const lo = new THREE.Vector3(gi === 0 ? -0.9 : 0.9, 1.1, -6.2);
        gg.position.copy(lo);
        gg.visible = false;
        g.add(gg);
        guards.push({ mesh: gg, hp: 60, alive: true, localOffset: lo });
      }

      g.add(box, stripe, roof, cab, windshield, hl, tl, doorL, doorR, caseMesh, beaconMesh);
      this.root.add(g);

      this.trucks.push({
        index: i,
        tOffset: offsets[i].tOffset,
        laneOffset: offsets[i].lane,
        group: g,
        doorL,
        doorR,
        caseMesh,
        beaconMesh,
        doorOpenProgress: 0,
        doorRipped: false,
        guards,
        inspected: false,
        worldPos: new THREE.Vector3(),
        worldYaw: 0,
      });
    }
  }

  private buildEscorts(): void {
    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.7 }),
    );
    const barMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff2446 }));
    const carGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 1.0, 4.9));
    const cabinGeo = this.trackGeo(new THREE.BoxGeometry(1.85, 0.7, 2.5));
    const barGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 0.22, 0.35));
    const cabMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.9 }));

    const cfg = [
      { tOffset: -0.09, lane: 4.5 },
      { tOffset: -0.06, lane: 17.5 },
      { tOffset: -0.012, lane: 16.5 },
      { tOffset: 0.014, lane: 7.5 },
    ];
    for (const c of cfg) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(carGeo, bodyMat);
      body.position.y = 0.7;
      const cab = new THREE.Mesh(cabinGeo, cabMat);
      cab.position.set(0, 1.4, -0.2);
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(0, 1.85, 0.1);
      g.add(body, cab, bar);
      this.root.add(g);
      this.escorts.push({
        tOffset: c.tOffset,
        laneOffset: c.lane,
        targetLane: c.lane,
        mesh: g,
        worldPos: new THREE.Vector3(),
        ramCooldown: 2 + Math.random() * 2,
      });
    }
  }

  private buildChaseHazards(): void {
    const wreckMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
    const fireMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.82 }),
    );
    const emberMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const sparkGeo = this.trackGeo(new THREE.OctahedronGeometry(0.18, 0));

    const ts = [0.22, 0.29, 0.35, 0.42, 0.56, 0.65, 0.74];
    for (let i = 0; i < ts.length; i++) {
      const g = new THREE.Group();
      const isFire = i % 2 === 1;
      const kind: ChaseHazard['kind'] = isFire ? 'fireball' : 'overturned_car';
      const lane = (i % 2 === 0 ? -1 : 1) * (4.5 + (i % 3) * 4.5);

      if (kind === 'overturned_car') {
        const car = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 1.0, 4.7)), wreckMat);
        car.rotation.z = 2.65;
        car.rotation.y = 0.4 + i * 0.6;
        g.add(car);
        // Frozen sparks above wreck
        for (let s = 0; s < 6; s++) {
          const sp = new THREE.Mesh(sparkGeo, emberMat);
          const off = new THREE.Vector3(
            (Math.random() - 0.5) * 4.5,
            1.2 + Math.random() * 4.2,
            (Math.random() - 0.5) * 4.5,
          );
          sp.position.copy(off);
          g.add(sp);
          this.frozenSparks.push({ mesh: sp, basePos: off });
        }
      } else {
        const ball = new THREE.Mesh(this.trackGeo(new THREE.IcosahedronGeometry(2.6, 1)), fireMat);
        ball.position.y = 2.6;
        g.add(ball);
        const core = new THREE.Mesh(this.trackGeo(new THREE.IcosahedronGeometry(1.5, 0)), emberMat);
        core.position.y = 2.6;
        g.add(core);
      }

      this.skyway.sampleAt(ts[i], _pA, _tA, _rA);
      const wp = new THREE.Vector3(_pA.x + _rA.x * lane, _pA.y + 0.4, _pA.z + _rA.z * lane);
      g.position.copy(wp);
      this.root.add(g);

      this.hazards.push({
        kind,
        mesh: g,
        t: ts[i],
        laneOffset: lane,
        yOffset: kind === 'overturned_car' ? 0.4 : 0.0,
        worldPos: wp,
        hovering: false,
      });
    }
  }

  private spawnHunterPack(): void {
    this.firstDroneSpawned = true;
    this.skyway.sampleAt(Math.min(0.95, this.convoyT + 0.02), _pA);
    this.hunterDrones.spawnPack(new THREE.Vector3(_pA.x, _pA.y + 13, _pA.z), 4);
    if (!this.droneCommsPlayed) {
      this.droneCommsPlayed = true;
      this.activeDialogue = {
        id: 'm6-hale-drones',
        speaker: 'HALE',
        speakerLabel: 'HALE (COMMS)',
        colorHex: '#4ade80',
        text: "Those are new. KILLA built those to hunt the Five. Now they're hunting you too.",
        mode: 'comms',
      };
    }
  }

  private triggerBrianTimeFreeze(): void {
    this.timeFrozen = true;
    this.timeFreezeTimer = 4.0;
    this.clockTickAccum = 0.05;
    this.brianActionDone = false;
    this.hunterDrones.setTimeFrozen(true);
    this.sound.playTimeFreezeSnap();
    this.sound.setTimeFrozenSound(true);
    this.skyway.setTrafficVisible(true);

    const actions: Mission6PartAController['brianAction'][] = [
      'push_car',
      'turn_drone',
      'steal_item',
      'ruffle_hair',
    ];
    this.brianAction = actions[this.freezeCount % actions.length];
    this.freezeCount++;

    this.lastFreezeLineIdx = (this.lastFreezeLineIdx + 1) % BRIAN_FREEZE_LINES.length;
    this.activeDialogue = {
      id: `m6-brian-freeze-${this.freezeCount}`,
      speaker: 'BRIAN',
      speakerLabel: 'BRIAN',
      colorHex: '#facc15',
      text: BRIAN_FREEZE_LINES[this.lastFreezeLineIdx],
      mode: 'comms',
    };

    // Place Brian near the player at start of freeze
    this.brianGroup.visible = true;
    const p = this.player.position;
    this.brianGroup.position.set(p.x + 8, p.y, p.z + 6);

    // Reveal the hunched figure inside the tunnel mouth under the Skyway
    this.positionHunchedFigureUnderSkyway();
  }

  private endBrianTimeFreeze(): void {
    this.timeFrozen = false;
    this.timeFreezeTimer = 0;
    this.nextTimeFreezeIn = 29.0 + Math.random() * 4.0;
    this.freezeEndedFlash = 1.0;
    this.brianGroup.visible = false;
    this.stolenItemMesh.visible = false;
    this.hunchedFigureGroup.visible = false;
    this.hunchedFigureVisible = false;
    this.hunterDrones.setTimeFrozen(false);
    this.sound.setTimeFrozenSound(false);
    this.sound.playTimeResumeCrash();
    this.callbacks.onShakeCamera(0.45);
  }

  private spawnAfterImage(pos: THREE.Vector3, yaw: number): void {
    const ghost = new THREE.Group();
    const gMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.85, 0.35), gMat);
    m.position.y = 0.95;
    ghost.add(m);
    ghost.position.copy(pos);
    ghost.rotation.y = yaw;
    this.root.add(ghost);
    this.afterImages.push({ mesh: ghost, life: 0.32 });
  }

  private updateConvoyTransforms(dt: number): void {
    const speedFactor = this.timeFrozen ? 0 : 1;
    // Speed up slightly once all 3 decoys are opened so climax reaches the Skyway Bridge!
    let targetSpeed = 14.5;
    if (this.trucksYieldActive) {
      targetSpeed = 5.2;
    } else if (this.decoysOpened >= 3 && this.convoyT < SKYWAY_BRIDGE_T_START + 0.14) {
      targetSpeed = 32;
    } else if (this.convoyT > 0.78) {
      targetSpeed = 6.0;
    }
    this.convoySpeed = THREE.MathUtils.damp(this.convoySpeed, targetSpeed, this.trucksYieldActive ? 4.6 : 2.2, dt);

    if (this.phase === 'intro_hale_1' || this.phase === 'intro_hale_2' || this.phase === 'intro_convoy_pan' || this.phase === 'intro_brian' || this.phase === 'chase' || this.phase === 'convoy') {
      this.convoyT = Math.min(0.84, this.convoyT + (this.convoySpeed / this.skyway.totalLength) * dt * speedFactor);
    }

    for (const tr of this.trucks) {
      const t = Math.max(0.05, Math.min(0.95, this.convoyT + tr.tOffset));
      this.skyway.sampleAt(t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      tr.worldPos.set(_pA.x + _rA.x * tr.laneOffset, _pA.y, _pA.z + _rA.z * tr.laneOffset);
      tr.worldYaw = yaw;
      tr.group.position.copy(tr.worldPos);
      tr.group.rotation.y = yaw;
      tr.beaconMesh.rotation.y += dt * 2.2 * speedFactor;
      tr.beaconMesh.position.y = 6.4 + Math.sin(this.animTime * 3 + tr.index) * 0.45;

      // Animate ripped rear doors swinging wide open
      const swing = tr.doorOpenProgress * 1.65;
      tr.doorL.position.x = -0.92 - tr.doorOpenProgress * 0.9;
      tr.doorL.rotation.y = -swing;
      tr.doorR.position.x = 0.92 + tr.doorOpenProgress * 0.9;
      tr.doorR.rotation.y = swing;
    }

    for (const es of this.escorts) {
      const t = Math.max(0.04, Math.min(0.96, this.convoyT + es.tOffset));
      this.skyway.sampleAt(t, _pA, _tA, _rA);
      if (!this.timeFrozen) {
        es.ramCooldown = Math.max(0, es.ramCooldown - dt);
        if (this.phase === 'convoy' && es.ramCooldown <= 0) {
          const dist = es.mesh.position.distanceTo(this.player.position);
          if (dist < 42) {
            // Try weaving toward player lane
            const dx = this.player.position.x - _pA.x;
            const dz = this.player.position.z - _pA.z;
            const proj = dx * _rA.x + dz * _rA.z;
            es.targetLane = Math.max(-SKYWAY_HALF_WIDTH + 3, Math.min(SKYWAY_HALF_WIDTH - 3, proj));
            es.ramCooldown = 3.2;
          }
        }
        es.laneOffset = THREE.MathUtils.damp(es.laneOffset, es.targetLane, 2.5, dt);
      }
      es.worldPos.set(_pA.x + _rA.x * es.laneOffset, _pA.y, _pA.z + _rA.z * es.laneOffset);
      es.mesh.position.copy(es.worldPos);
      es.mesh.rotation.y = Math.atan2(_tA.x, _tA.z);
    }
  }

  public advanceDialogue(): void {
    if (this.phase === 'intro_hale_1') {
      this.phase = 'intro_hale_2';
      this.phaseTimer = 4.0;
      this.activeDialogue = {
        id: 'm6-hale-2',
        speaker: 'HALE',
        speakerLabel: 'HALE (COMMS)',
        colorHex: '#4ade80',
        text: "Phonix, I need those records. More than I can explain right now.",
        mode: 'comms',
      };
    } else if (this.phase === 'intro_hale_2') {
      this.phase = 'intro_convoy_pan';
      this.phaseTimer = 3.0;
      this.activeDialogue = null;
    } else if (this.phase === 'intro_convoy_pan') {
      this.phase = 'intro_brian';
      this.phaseTimer = 3.8;
      this.brianGroup.visible = true;
      this.activeDialogue = {
        id: 'm6-brian-intro',
        speaker: 'BRIAN',
        speakerLabel: 'BRIAN',
        colorHex: '#facc15',
        text: "New kid! You want in? It's a race. I'm winning.",
        mode: 'cutscene',
      };
    } else if (this.phase === 'intro_brian') {
      this.beginChasePhase();
    } else if (this.phase === 'bridge_brian_1') {
      this.phase = 'bridge_brian_2';
      this.phaseTimer = 4.0;
      this.activeDialogue = {
        id: 'm6-brian-end-2',
        speaker: 'BRIAN',
        speakerLabel: 'BRIAN',
        colorHex: '#facc15',
        text: "You want it? Fine. Let's see how fast you really are.",
        mode: 'cutscene',
      };
    } else if (this.phase === 'bridge_brian_2') {
      this.phase = 'bridge_vanish';
      this.phaseTimer = 1.6;
      this.brianGroup.visible = false;
      this.dataDriveGroup.visible = false;
      this.particles.emitBurst(this.brianGroup.position, 28, 0xfacc15, 14, 0.5, 1.3, 1.2);
      this.endBrianTimeFreeze();
    } else if (this.activeDialogue && this.activeDialogue.mode === 'comms') {
      this.activeDialogue = null;
    }
  }

  private beginChasePhase(): void {
    this.phase = 'chase';
    this.brianGroup.visible = false;
    this.activeDialogue = null;
    this.showBanner('REACH THE CONVOY');
    this.spawnHunterPack();
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'intro_hale_1' ||
      this.phase === 'intro_hale_2' ||
      this.phase === 'intro_convoy_pan' ||
      this.phase === 'intro_brian' ||
      this.phase === 'bridge_freeze' ||
      this.phase === 'bridge_brian_1' ||
      this.phase === 'bridge_brian_2' ||
      this.phase === 'bridge_vanish' ||
      this.phase === 'to_be_continued'
    );
  }

  public isTimeFrozen(): boolean {
    return this.timeFrozen;
  }

  public getPlayerTimeScale(): number {
    return this.timeFrozen ? 0.24 : 1.0;
  }

  public getCameraOverride(): CutsceneCameraOverride | null {
    const lead = this.trucks[3];
    if (!lead) return null;

    if (this.phase === 'intro_hale_1' || this.phase === 'intro_hale_2' || this.phase === 'intro_convoy_pan') {
      this.skyway.sampleAt(Math.min(0.95, this.convoyT - 0.025), _pA, _tA, _rA);
      return {
        enabled: true,
        position: new THREE.Vector3(_pA.x - _rA.x * 22, _pA.y + 18, _pA.z - _rA.z * 22),
        lookAt: lead.worldPos.clone().add(new THREE.Vector3(0, 3.2, 0)),
        fov: 62,
      };
    }

    if (this.phase === 'intro_brian') {
      const bPos = this.brianGroup.position;
      return {
        enabled: true,
        position: bPos.clone().add(new THREE.Vector3(8, 3.2, 10)),
        lookAt: bPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
        fov: 54,
      };
    }

    if (
      this.phase === 'bridge_freeze' ||
      this.phase === 'bridge_brian_1' ||
      this.phase === 'bridge_brian_2' ||
      this.phase === 'bridge_vanish' ||
      this.phase === 'to_be_continued'
    ) {
      const bPos = this.brianGroup.position;
      return {
        enabled: true,
        position: bPos.clone().add(new THREE.Vector3(-5.8, 2.5, 7.6)),
        lookAt: bPos.clone().add(new THREE.Vector3(0, 1.6, 0)),
        fov: 50,
      };
    }

    return null;
  }

  public handlePlayerImpact(hitPos: THREE.Vector3, radius: number, damage: number): void {
    // 1. Hit KILLA Hunter Drones (normal punch blocked by shield!)
    const droneRes = this.hunterDrones.handleNormalHit(hitPos, radius, damage);
    if (droneRes.blockedByShield) {
      this.showBanner('DRONE SHIELDED — USE PHOENIX CRY (1) OR FLASHPOINT (2)');
    }

    // 2. Hit KILLA convoy guards inside ripped trucks
    for (const tr of this.trucks) {
      if (!tr.doorRipped) continue;
      for (const guard of tr.guards) {
        if (!guard.alive) continue;
        guard.mesh.getWorldPosition(_pB);
        if (_pB.distanceTo(hitPos) <= radius + 2.2) {
          guard.hp -= damage;
          this.particles.emitBurst(_pB, 10, 0xf97316, 5, 0.35, 0.7, 0.6);
          if (guard.hp <= 0) {
            guard.alive = false;
            guard.mesh.visible = false;
            this.sound.playHeavyChunkHit();
            this.checkTruckInspected(tr);
          }
        }
      }
    }
  }

  public handlePhoenixCry(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    halfAngleRad: number,
    range: number,
    damage: number,
  ): void {
    const res = this.hunterDrones.handlePhoenixCry(origin, forward, halfAngleRad, range, damage);
    if (res.shattered > 0) {
      this.showBanner(`SHIELD SHATTERED ×${res.shattered}`);
    }
    this.handlePlayerImpact(origin.clone().addScaledVector(forward, 6), range * 0.55, damage * 0.5);
  }

  public handleFlashpointBlast(origin: THREE.Vector3, radius: number, damage: number): void {
    this.hunterDrones.handleFlashpointBlast(origin, radius, damage);
    this.handlePlayerImpact(origin, radius, damage);
  }

  public handleEmberLink(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    range: number,
    durationSec: number,
    variant: 'resonance' | 'scorched',
  ): boolean {
    const linked = this.hunterDrones.tryEmberLink(origin, forward, range, durationSec, variant);
    if (linked) {
      this.showBanner(
        variant === 'scorched'
          ? 'EMBER LINK — DRONE OVERCHARGED'
          : 'EMBER LINK — DRONE TURNED ON PACK',
      );
      return true;
    }
    return false;
  }

  private checkTruckInspected(tr: ConvoyTruck): void {
    if (tr.inspected || !tr.doorRipped) return;
    if (tr.guards.some((g) => g.alive)) return;
    tr.inspected = true;
    tr.beaconMesh.visible = false;
    tr.caseMesh.visible = false;

    if (tr.index < 3) {
      this.decoysOpened++;
      const lines = [
        'Empty? Ugh. Me too. Keep looking!',
        "Wow. KILLA's got trust issues.",
        'Lead truck. Race you.',
      ];
      this.activeDialogue = {
        id: `m6-brian-decoy-${this.decoysOpened}`,
        speaker: 'BRIAN',
        speakerLabel: 'BRIAN',
        colorHex: '#facc15',
        text: lines[this.decoysOpened - 1] ?? 'Keep looking!',
        mode: 'comms',
      };
      this.sound.playUiClick();
      if (this.decoysOpened === 1) this.callbacks.onCheckpointReached?.('mission6_part_a_t1');
      if (this.decoysOpened === 2) this.callbacks.onCheckpointReached?.('mission6_part_a_t2');
      if (this.decoysOpened === 3) {
        this.callbacks.onCheckpointReached?.('mission6_part_a_t3');
        this.showBanner('LEAD TRUCK AHEAD — SKYWAY BRIDGE');
      }
    } else {
      // Lead truck opened on the Skyway Bridge -> Final Time Freeze climax!
      this.triggerBridgeEnding();
    }
  }

  private triggerBridgeEnding(): void {
    this.phase = 'bridge_freeze';
    this.phaseTimer = 1.6;
    this.timeFrozen = true;
    this.yellowTintStrength = 0.88;
    this.hunterDrones.setTimeFrozen(true);
    this.sound.playTimeFreezeSnap();
    this.sound.setTimeFrozenSound(true);

    const lead = this.trucks[3];
    this.skyway.sampleAt(Math.min(0.9, this.convoyT), _pA, _tA, _rA);
    this.brianGroup.visible = true;
    this.brianGroup.position.copy(lead.worldPos).addScaledVector(_rA, -4.4);
    this.brianGroup.position.y = lead.worldPos.y;
    this.brianGroup.lookAt(this.player.position.x, lead.worldPos.y, this.player.position.z);

    this.dataDriveGroup.visible = true;
    this.dataDriveGroup.position.copy(this.brianGroup.position).add(new THREE.Vector3(0, 1.5, 0));
    this.brianEndingT = 0;
    this.activeDialogue = null;

    const cfg = getMission6Foreshadow(this.getEffectiveForeshadowLevel());
    if (cfg.manifestLine) {
      this.foreshadowText = 'MANIFEST: "Vessel compatibility: confirmed."';
      this.foreshadowTextTimer = 6.5;
    }
    this.positionHunchedFigureUnderSkyway();
  }

  private showBanner(text: string): void {
    this.statusBanner = text;
    this.statusBannerTimer = 3.2;
  }

  public update(dt: number, keyEHeld: boolean, playerIsDashing: boolean): void {
    this.animTime += dt;
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }
    if (this.genesisDashboardTimer > 0) {
      this.genesisDashboardTimer = Math.max(0, this.genesisDashboardTimer - dt);
      if (this.genesisDashboardTimer <= 0) {
        this.genesisDashboardText = null;
        this.trucksYieldActive = false;
      }
    }
    if (this.foreshadowTextTimer > 0) {
      this.foreshadowTextTimer = Math.max(0, this.foreshadowTextTimer - dt);
      if (this.foreshadowTextTimer <= 0) this.foreshadowText = null;
    }
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (this.freezeEndedFlash > 0) this.freezeEndedFlash = Math.max(0, this.freezeEndedFlash - dt * 2.5);

    // During ANY time freeze, the hunched figure is the ONLY thing that slowly turns its head
    if (this.timeFrozen && this.hunchedFigureVisible) {
      const cfg = getMission6Foreshadow(this.getEffectiveForeshadowLevel());
      const targetLocalYaw = 0.42;
      this.hunchedHeadPivot.rotation.y = Math.min(
        targetLocalYaw,
        this.hunchedHeadPivot.rotation.y + cfg.hunchedFigureTurnSpeed * dt,
      );
    }

    // Smooth yellow tint during Brian's time freezes
    const targetTint = this.timeFrozen ? 0.82 : 0;
    this.yellowTintStrength = THREE.MathUtils.damp(this.yellowTintStrength, targetTint, 8, dt);

    // Fade Brian after-images
    for (let i = this.afterImages.length - 1; i >= 0; i--) {
      const a = this.afterImages[i];
      a.life -= dt;
      if (a.life <= 0) {
        if (a.mesh.parent) a.mesh.parent.remove(a.mesh);
        this.afterImages.splice(i, 1);
      } else {
        const m = (a.mesh.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.opacity = (a.life / 0.32) * 0.45;
      }
    }

    this.updateConvoyTransforms(dt);

    // Keep player above Skyway deck minimum safety
    const skyInfo = this.skyway.findClosestT(this.player.position);

    // Intro Cutscene State Machine
    if (
      this.phase === 'intro_hale_1' ||
      this.phase === 'intro_hale_2' ||
      this.phase === 'intro_convoy_pan' ||
      this.phase === 'intro_brian'
    ) {
      this.phaseTimer -= dt;
      if (this.phase === 'intro_brian') {
        const lead = this.trucks[3];
        this.skyway.sampleAt(this.convoyT, _pA, _tA, _rA);
        this.brianGroup.position.copy(lead.worldPos).addScaledVector(_rA, -3.6).addScaledVector(_tA, -1.0);
        this.brianGroup.rotation.y = Math.atan2(_tA.x, _tA.z) + 0.6;
        const arm = this.brianGroup.getObjectByName('brianArmR');
        if (arm) arm.rotation.z = -2.2 + Math.sin(this.animTime * 14) * 0.35;
        this.afterImageAccum += dt;
        if (this.afterImageAccum >= 0.08) {
          this.afterImageAccum = 0;
          this.spawnAfterImage(this.brianGroup.position, this.brianGroup.rotation.y);
        }
      }
      if (this.phaseTimer <= 0) {
        this.advanceDialogue();
      }
      return;
    }

    // Bridge Ending Cutscene State Machine
    if (
      this.phase === 'bridge_freeze' ||
      this.phase === 'bridge_brian_1' ||
      this.phase === 'bridge_brian_2' ||
      this.phase === 'bridge_vanish'
    ) {
      this.brianEndingT += dt;
      this.clockTickAccum -= dt;
      if (this.clockTickAccum <= 0) {
        this.clockTickAccum = 0.55;
        this.sound.playClockTick();
      }
      // Toss & catch glowing data drive
      if (this.dataDriveGroup.visible) {
        this.dataDriveGroup.position.set(
          this.brianGroup.position.x + 0.3,
          this.brianGroup.position.y + 1.5 + Math.abs(Math.sin(this.brianEndingT * 3.8)) * 0.85,
          this.brianGroup.position.z + 0.3,
        );
        this.dataDriveGroup.rotation.y += dt * 2.5;
      }

      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.phase === 'bridge_freeze') {
          this.phase = 'bridge_brian_1';
          this.phaseTimer = 3.8;
          this.activeDialogue = {
            id: 'm6-brian-end-1',
            speaker: 'BRIAN',
            speakerLabel: 'BRIAN',
            colorHex: '#facc15',
            text: 'Finders keepers, new kid.',
            mode: 'cutscene',
          };
        } else if (this.phase === 'bridge_brian_1') {
          this.advanceDialogue();
        } else if (this.phase === 'bridge_brian_2') {
          this.advanceDialogue();
        } else if (this.phase === 'bridge_vanish') {
          this.fadeOutAlpha = 1;
          this.phase = 'to_be_continued';
          this.activeDialogue = null;
        }
      }
      return;
    }

    if (this.phase === 'to_be_continued') {
      this.fadeOutAlpha = 1;
      return;
    }

    // Active Gameplay (chase & convoy)
    this.elapsedSeconds += dt;

    // Periodic Brian Time Freeze (~every 30s for 4s)
    if (this.timeFrozen) {
      this.timeFreezeTimer -= dt;
      this.clockTickAccum -= dt;
      if (this.clockTickAccum <= 0) {
        this.clockTickAccum = 0.5;
        this.sound.playClockTick();
      }
      // Brian zips around at full speed messing with the scene!
      const p = this.player.position;
      this.afterImageAccum += dt;
      if (this.afterImageAccum >= 0.06) {
        this.afterImageAccum = 0;
        this.spawnAfterImage(this.brianGroup.position, this.brianGroup.rotation.y);
      }
      const prog = 1 - Math.max(0, this.timeFreezeTimer / 4.0);
      this.brianGroup.position.set(
        p.x + Math.sin(prog * Math.PI * 5) * 9,
        p.y + Math.sin(prog * Math.PI * 2) * 1.4,
        p.z + Math.cos(prog * Math.PI * 5) * 9,
      );
      this.brianGroup.rotation.y += dt * 12;

      if (!this.brianActionDone && prog > 0.45) {
        this.brianActionDone = true;
        if (this.brianAction === 'push_car' && this.hazards[0]) {
          this.hazards[0].worldPos.set(p.x, p.y + 0.5, p.z + 11);
          this.hazards[0].mesh.position.copy(this.hazards[0].worldPos);
        } else if (this.brianAction === 'turn_drone' && this.hunterDrones.drones[0]) {
          this.hunterDrones.drones[0].group.lookAt(p);
          this.hunterDrones.drones[0].lockTimer = 0.35;
        } else if (this.brianAction === 'steal_item') {
          this.stolenItemMesh.visible = true;
          this.stolenItemMesh.position.copy(this.brianGroup.position).add(new THREE.Vector3(0, 1.3, 0));
        } else if (this.brianAction === 'ruffle_hair') {
          this.particles.emitBurst(p.clone().add(new THREE.Vector3(0, 2, 0)), 14, 0xfacc15, 4, 0.4, 0.6, 0.6);
          this.callbacks.onShakeCamera(0.28);
        }
      }
      if (this.stolenItemMesh.visible) {
        this.stolenItemMesh.position.copy(this.brianGroup.position).add(new THREE.Vector3(0, 1.3, 0));
      }

      if (this.timeFreezeTimer <= 0) {
        this.endBrianTimeFreeze();
      }
    } else {
      this.nextTimeFreezeIn -= dt;
      if (this.nextTimeFreezeIn <= 0 && this.firstDroneSpawned) {
        this.triggerBrianTimeFreeze();
      }
    }

    // Distance check to switch from Chase -> Convoy
    const lead = this.trucks[3];
    const distToConvoy = lead ? this.player.position.distanceTo(lead.worldPos) : 999;
    if (this.phase === 'chase' && distToConvoy < 72) {
      this.phase = 'convoy';
      if (!this.convoyCheckpointReached) {
        this.convoyCheckpointReached = true;
        this.callbacks.onCheckpointReached?.('mission6_part_a_convoy');
      }
      this.showBanner('FIND THE MASTER RECORDS — HOLD E AT TRUCK DOORS');
    }

    // GENESIS foreshadowing: self-driving KILLA trucks brake cleanly to yield at the exact moment
    if (!this.yieldForeshadowTriggered && !this.timeFrozen && (this.phase === 'chase' || this.phase === 'convoy')) {
      const cfg = getMission6Foreshadow(this.getEffectiveForeshadowLevel());
      if (cfg.trucksYield && distToConvoy < 38) {
        this.yieldForeshadowTriggered = true;
        this.trucksYieldActive = true;
        if (cfg.dashboardGenesisText) {
          this.genesisDashboardText = "Route cleared. You're welcome.";
          this.genesisDashboardTimer = 4.6;
        }
      }
    }

    // Keep hunter drones attacking in packs throughout chase & convoy
    if (!this.timeFrozen) {
      if (this.hunterDrones.getAliveCount() === 0) {
        this.droneRespawnTimer += dt;
        if (this.droneRespawnTimer > 7.5) {
          this.droneRespawnTimer = 0;
          this.spawnHunterPack();
        }
      } else {
        this.droneRespawnTimer = 0;
      }
    }

    this.hunterDrones.update(
      dt,
      this.player.position,
      playerIsDashing,
      skyInfo.deckY,
      (amount, knockDir) => this.callbacks.onDamagePlayer(amount, knockDir),
      (locking) => {
        this.lockWarningActive = locking;
      },
    );

    // Hazard & heavy vehicle collisions (hurt & knock back player)
    if (!this.timeFrozen && this.collisionCooldown <= 0) {
      for (const h of this.hazards) {
        const d = this.player.position.distanceTo(h.worldPos);
        if (d < 4.2) {
          this.collisionCooldown = 1.0;
          _dir.copy(this.player.position).sub(h.worldPos).normalize();
          this.callbacks.onDamagePlayer(h.kind === 'fireball' ? 14 : 10, _dir);
          this.callbacks.onShakeCamera(0.4);
          break;
        }
      }
      for (const es of this.escorts) {
        const d = this.player.position.distanceTo(es.worldPos);
        if (d < 3.8) {
          this.collisionCooldown = 1.1;
          _dir.copy(this.player.position).sub(es.worldPos).normalize();
          this.callbacks.onDamagePlayer(12, _dir);
          this.callbacks.onShakeCamera(0.38);
          break;
        }
      }
    }

    // Convoy Rear Door Ripping (Hold E)
    this.activeDoorTruck = null;
    if (this.phase === 'convoy' || this.phase === 'chase') {
      for (const tr of this.trucks) {
        if (tr.doorRipped) {
          tr.doorOpenProgress = Math.min(1, tr.doorOpenProgress + dt * 2.2);
          continue;
        }
        // Only unlock lead truck after 3 decoys inspected (or allow ripping any decoy immediately)
        if (tr.index === 3 && this.decoysOpened < 3) continue;
        if (tr.worldPos.distanceTo(this.player.position) < 16.5) {
          this.activeDoorTruck = tr;
          break;
        }
      }

      if (this.activeDoorTruck && keyEHeld && !this.timeFrozen) {
        this.doorHoldProgress += dt / 1.3;
        if (this.doorHoldProgress >= 1) {
          const tr = this.activeDoorTruck;
          tr.doorRipped = true;
          this.doorHoldProgress = 0;
          this.sound.playHeavyChunkHit();
          this.particles.emitBurst(tr.worldPos, 18, 0xf97316, 7, 0.45, 0.9, 0.9);
          this.callbacks.onShakeCamera(0.45);
          tr.caseMesh.visible = true;
          for (const g of tr.guards) {
            g.mesh.visible = true;
          }
          if (tr.index === 3) {
            // Instant climax freeze as player rips open the lead truck on the Skyway Bridge!
            this.triggerBridgeEnding();
          } else {
            this.showBanner('KNOCK OUT THE GUARDS INSIDE!');
          }
        }
      } else {
        this.doorHoldProgress = Math.max(0, this.doorHoldProgress - dt * 1.6);
      }
    }

    // Frozen spark twinkle during time freeze
    for (const sp of this.frozenSparks) {
      if (this.timeFrozen) {
        sp.mesh.scale.setScalar(1.25 + Math.sin(this.animTime * 8) * 0.25);
      } else {
        sp.mesh.scale.setScalar(0.85);
      }
    }

    this.hazardWarning = this.lockWarningActive
      ? 'DRONE LOCK-ON — DASH OR BREAK LINE OF SIGHT'
      : this.timeFrozen
        ? 'TIME FROZEN'
        : null;
  }

  public getTelemetry(): MissionTelemetry {
    const targetTruck =
      this.trucks.find((tr) => !tr.inspected && (tr.index < 3 || this.decoysOpened >= 3)) ??
      this.trucks[3];

    let objective: MissionObjectiveState | null = null;
    if (this.phase === 'chase') {
      objective = {
        title: 'Reach the convoy',
        detail: 'Weave through Skyway traffic and Hunter Drones',
        targetPos: {
          x: targetTruck.worldPos.x,
          y: targetTruck.worldPos.y + 4,
          z: targetTruck.worldPos.z,
        },
        distanceMeters: Math.round(this.player.position.distanceTo(targetTruck.worldPos)),
      };
    } else if (this.phase === 'convoy') {
      objective = {
        title: 'Find the master records',
        detail:
          this.decoysOpened < 3
            ? `Search armored trucks (${this.decoysOpened}/3 decoys checked)`
            : 'Rip open the lead truck on the Skyway Bridge',
        targetPos: {
          x: targetTruck.worldPos.x,
          y: targetTruck.worldPos.y + 4,
          z: targetTruck.worldPos.z,
        },
        distanceMeters: Math.round(this.player.position.distanceTo(targetTruck.worldPos)),
      };
    }

    return {
      mode: 'mission6_part_a',
      cutsceneActive: this.isInputBlocked() && this.phase !== 'to_be_continued',
      activeDialogue: this.activeDialogue,
      objective,
      interactionPrompt: this.activeDoorTruck
        ? 'Hold [E] Rip Open Rear Doors'
        : null,
      holdInteractProgress:
        this.activeDoorTruck && this.doorHoldProgress > 0.02
          ? { label: 'RIPPING DOORS', progress: Math.min(1, this.doorHoldProgress) }
          : null,
      guardsNeutralized: this.decoysOpened,
      totalGuards: 4,
      doorsBreached: this.trucks.filter((t) => t.doorRipped).length,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      partAComplete: this.phase === 'to_be_continued',
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: true,
      slowMoActive: this.timeFrozen,
      timeFrozen: this.timeFrozen,
      yellowTintStrength: Number(this.yellowTintStrength.toFixed(2)),
      shardDamageFlash: this.freezeEndedFlash * 0.4,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver: false,
      fadeOutAlpha: this.fadeOutAlpha,
      partLabel: 'Mission 6 · Part A: ZERO SECOND',
      altitudeMeters: Math.round(Math.max(0, this.player.position.y)),
      flightLockedReason: null,
      hazardWarning: this.hazardWarning,
      statusBanner: this.statusBanner,
      toBeContinued: this.phase === 'to_be_continued',
      toBeContinuedTitle: this.phase === 'to_be_continued' ? 'ZERO SECOND' : null,
      toBeContinuedSubtitle:
        this.phase === 'to_be_continued' ? 'Chapter Six · Part A Complete' : null,
      foreshadowLevel: this.getEffectiveForeshadowLevel(),
      foreshadowText: this.foreshadowText,
      genesisDashboardText: this.genesisDashboardText,
      hunchedFigureVisible: this.hunchedFigureVisible,
    };
  }

  public dispose(): void {
    this.sound.setTimeFrozenSound(false);
    this.hunterDrones.dispose();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    const mat = this.driveSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.dispose();
    for (const a of this.afterImages) {
      const m = a.mesh.children[0] as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.afterImages.length = 0;
  }
}
