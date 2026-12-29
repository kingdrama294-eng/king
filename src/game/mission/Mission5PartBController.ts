import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { PlayerController } from '../player/PlayerController';
import { BALANCE } from '../config/BalanceConfig';
import {
  BossChoiceTelemetry,
  BossOrderEntry,
  ChoiceWitnessType,
  DialogueLineState,
  Mission5CompleteStats,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import {
  LOWELL_CENTER_X,
  LOWELL_CENTER_Z,
  LOWELL_CLOCKTOWER_TOP_Y,
} from '../world/LowellDistrictBuilder';
import {
  getBossDifficultyScale,
  getForeshadowLevel,
  getLastBossDefeated,
} from './BossOrderSystem';
import {
  BossCounterDef,
  CHOICE_MOMENT_DEFS,
  getBossCounterDef,
  getBossReactionLine,
  getMission5Foreshadow,
} from './BossReactionsContent';
import { HeroChoiceOutcome, StoryCheckpointId } from './StorySave';

export type Mission5PartBPhase =
  | 'mindscape_intro'
  | 'memories'
  | 'boss_intro'
  | 'boss_fight'
  | 'shatter_transition'
  | 'defeat_line_1'
  | 'defeat_line_2'
  | 'choice'
  | 'spare_outcome'
  | 'absorb_outcome'
  | 'complete';

export type MemoryFragmentId = 'birthday' | 'mother' | 'tanks' | 'screaming' | 'cold';

interface MemoryFragmentRuntime {
  id: MemoryFragmentId;
  label: string;
  triggerPos: THREE.Vector3;
  triggerRadius: number;
  durationSec: number;
  activated: boolean;
  finished: boolean;
  timer: number;
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  postSpeaker?: 'PHONIX' | 'KAI';
  postColorHex?: string;
  postText?: string;
}

interface MarionetteCopyRuntime {
  index: number;
  isReal: boolean;
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.MeshBasicMaterial;
  orbitAngle: number;
  orbitRadius: number;
  attackCooldown: number;
  hesitateTimer: number;
  telegraphing: boolean;
  lunging: boolean;
  lungeTimer: number;
  lungeDir: THREE.Vector3;
  pos: THREE.Vector3;
  alive: boolean;
  respawnTimer: number;
  shatterFlash: number;
  revealTimer: number;
}

interface FlameCluster {
  mesh: THREE.Mesh;
  baseY: number;
  baseScale: number;
  speed: number;
  phase: number;
}

interface PlatformPiece {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  brokenOffset: THREE.Vector3;
  floatPhase: number;
}

interface PlayerMotionSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  t: number;
}

export interface Mission5PartBCallbacks {
  onShakeCamera: (amount: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onCheckpointReached?: (checkpoint: StoryCheckpointId) => void;
  onChoiceMade?: (
    heroId: 'kai',
    outcome: HeroChoiceOutcome,
    witnessType?: ChoiceWitnessType,
    witnessWeight?: number,
  ) => void;
  onMissionComplete?: (stats: Mission5CompleteStats) => void;
}

export const MINDSCAPE_ORIGIN = new THREE.Vector3(0, 120, -16000);
const BOSS_ARENA_CENTER = new THREE.Vector3(MINDSCAPE_ORIGIN.x, MINDSCAPE_ORIGIN.y + 4, MINDSCAPE_ORIGIN.z - 68);
const BOSS_BASE_MAX_HP = 1000;
const CHOICE_HOLD_SEC = CHOICE_MOMENT_DEFS.kai.holdSeconds;

/**
 * Mission 5, Part B: "THE MINDSCAPE"
 * Burning, shifting dream version of KILLA Tower inside Phonix's mind,
 * featuring 5 Stolen Memory Fragments, the 3-phase MARIONETTE mirror-copy
 * boss fight (hesitation tell), glass-shatter Clocktower defeat at night,
 * and the Spare / Absorb choice unlocking Ember Link (Slot 3).
 */
export class Mission5PartBController {
  public readonly root = new THREE.Group();
  public phase: Mission5PartBPhase = 'mindscape_intro';

  private readonly scene: THREE.Scene;
  private readonly player: PlayerController;
  private readonly sound: SoundEffects;
  private readonly particles: ParticleEffects;
  private readonly callbacks: Mission5PartBCallbacks;

  private readonly mindscapeGroup = new THREE.Group();
  private readonly defeatGroup = new THREE.Group();

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  private flames: FlameCluster[] = [];
  private driftingSlabs: { mesh: THREE.Mesh; baseY: number; amp: number; speed: number; phase: number }[] = [];
  private emberPoints: THREE.Points | null = null;
  private emberPositions: Float32Array | null = null;

  private memories: MemoryFragmentRuntime[] = [];
  private activeMemory: MemoryFragmentRuntime | null = null;
  private memoriesVisitedCount = 0;
  private mindscapeMemoryEffect: 'none' | 'screaming' | 'cold' | 'hand_glass' = 'none';
  private mindscapeMemoryLabel: string | null = null;
  private foreshadowOverrideLevel: 1 | 2 | 3 | 4 | null = null;
  private handGlassActive = false;
  private handGlassTimer = 0;
  private handGlassRepeatCooldown = 0;
  private handGlassOpacity = 0;

  // Boss fight runtime
  private maxHp = BOSS_BASE_MAX_HP;
  private damageScale = 1.0;
  private bossHp = BOSS_BASE_MAX_HP;
  private bossStage: 1 | 2 | 3 = 1;
  private lastBossOverride: BossOrderEntry | null | undefined = undefined;
  private bossReactionLine: string | null = null;
  private bossReactionTimer = 0;
  private activeCounterDef: BossCounterDef | null = null;
  private counterPhaseActive = false;
  private pullbackLatticeMesh: THREE.Mesh | null = null;
  private pullbackLatticeCooldown = 0;
  private copies: MarionetteCopyRuntime[] = [];
  private platformPieces: PlatformPiece[] = [];
  private platformSplitBlend = 0;
  private bossArenaRadius = 24;
  private kaiRealFigure: THREE.Group;
  private realKaiRevealTimer = 0;
  private combatLineShown = new Set<number>();
  private motionHistory: PlayerMotionSample[] = [];
  private realKaiHurtCooldown = 0;
  private attackWaveTimer = 2.6;
  private stringsCut: boolean[] = Array(BALANCE.choiceMoment.kaiStringsCount).fill(false);

  // Defeat & Choice props on Lowell Clocktower roof
  private defeatKaiFigure: THREE.Group;
  private sparkOrb: THREE.Mesh;
  private ashOrb: THREE.Mesh;
  private spareHoldProgress = 0;
  private absorbHoldProgress = 0;
  private chosenOutcome: HeroChoiceOutcome | null = null;
  private outcomeTimer = 0;
  private shatterFlash = 0;

  // Dialogue & banners
  private activeDialogue: DialogueLineState | null = null;
  private commsTimer = 0;
  private statusBannerText: string | null = null;
  private statusBannerTimer = 0;

  // Stats
  private animTime = 0;
  private phaseTimer = 0;
  private heartbeatTimer = 0;
  private carryTimesSpotted = 0;
  private carryBlocksFreed = 4;
  private completeStats: Mission5CompleteStats | null = null;

  // Saved original gravity/mood flags
  private inClocktowerPhase = false;

  constructor(
    scene: THREE.Scene,
    player: PlayerController,
    sound: SoundEffects,
    particles: ParticleEffects,
    callbacks: Mission5PartBCallbacks,
    startCheckpoint: StoryCheckpointId = 'mission5_part_b_mindscape',
    carryStats?: { timesSpotted?: number; blocksFreed?: number },
  ) {
    this.scene = scene;
    this.player = player;
    this.sound = sound;
    this.particles = particles;
    this.callbacks = callbacks;
    this.carryTimesSpotted = carryStats?.timesSpotted ?? 0;
    this.carryBlocksFreed = carryStats?.blocksFreed ?? 4;

    this.root.name = 'Mission5PartBMindscape';
    this.mindscapeGroup.name = 'MindscapeDreamArena';
    this.defeatGroup.name = 'ClocktowerDefeatSet';
    this.root.add(this.mindscapeGroup);
    this.root.add(this.defeatGroup);
    this.defeatGroup.visible = false;
    scene.add(this.root);

    this.buildMindscapeEnvironment();
    this.buildMemoryFragments();
    this.buildBossArena();
    this.kaiRealFigure = this.buildKaiFigure(false);
    this.kaiRealFigure.visible = false;
    this.mindscapeGroup.add(this.kaiRealFigure);

    // Clocktower night defeat set
    this.defeatKaiFigure = this.buildKaiFigure(true);
    this.defeatKaiFigure.position.set(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 0.08, LOWELL_CENTER_Z + 3.2);
    this.defeatGroup.add(this.defeatKaiFigure);

    this.sparkOrb = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.32, 14, 12)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    this.sparkOrb.visible = false;
    this.defeatGroup.add(this.sparkOrb);

    this.ashOrb = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.45, 14, 12)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x991b1b,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    this.ashOrb.visible = false;
    this.defeatGroup.add(this.ashOrb);

    // Pooled purple pullback lattice for kai_pullback_lattice counter phase
    const latGeo = this.trackGeo(new THREE.RingGeometry(16.5, 18.0, 36));
    latGeo.rotateX(-Math.PI * 0.5);
    const latMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.pullbackLatticeMesh = new THREE.Mesh(latGeo, latMat);
    this.pullbackLatticeMesh.position.set(BOSS_ARENA_CENTER.x, BOSS_ARENA_CENTER.y + 0.35, BOSS_ARENA_CENTER.z);
    this.pullbackLatticeMesh.visible = false;
    this.mindscapeGroup.add(this.pullbackLatticeMesh);

    // Initialize checkpoint state
    this.player.revive();
    if (startCheckpoint === 'mission5_part_b_boss') {
      this.enterBossFight(true);
    } else if (startCheckpoint === 'mission5_part_b_defeat') {
      this.enterClocktowerDefeat();
    } else {
      this.inClocktowerPhase = false;
      this.mindscapeGroup.visible = true;
      this.defeatGroup.visible = false;
      this.player.teleportTo(MINDSCAPE_ORIGIN.x, MINDSCAPE_ORIGIN.y + 0.8, MINDSCAPE_ORIGIN.z + 24, 0);
      this.phase = 'mindscape_intro';
      this.phaseTimer = 4.2;
      this.activeDialogue = {
        id: 'm5b-intro-kai',
        speaker: 'KAI',
        speakerLabel: 'KAI',
        colorHex: '#a855f7',
        text: "Let's see what they put inside you.",
        mode: 'cutscene',
      };
      this.callbacks.onCheckpointReached?.('mission5_part_b_mindscape');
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

  public isClocktowerDefeatActive(): boolean {
    return this.inClocktowerPhase;
  }

  /**
   * Computes ground Y inside the isolated Mindscape arena or falls back to
   * the Lowell Clocktower rooftop once the Mindscape shatters.
   */
  public getGroundHeight(x: number, z: number): number {
    if (this.inClocktowerPhase) {
      return LOWELL_CLOCKTOWER_TOP_Y;
    }
    const relX = x - MINDSCAPE_ORIGIN.x;
    const relZ = z - MINDSCAPE_ORIGIN.z;
    // Main circular boss platform at (0, +4, -68)
    const distBoss = Math.hypot(relX, relZ + 68);
    if (distBoss <= this.bossArenaRadius + 2.5) {
      return BOSS_ARENA_CENTER.y;
    }
    // Corridor walkway bridging from spawn (+24) to boss arena (-68)
    if (Math.abs(relX) <= 13 && relZ <= 30 && relZ >= -68) {
      const rampT = THREE.MathUtils.clamp((24 - relZ) / 92, 0, 1);
      return MINDSCAPE_ORIGIN.y + rampT * 4.0;
    }
    // Return generous void floor well below so player can float/recover upward
    return MINDSCAPE_ORIGIN.y - 16;
  }

  private addFlameCluster(pos: THREE.Vector3, colorHex: number, scale: number, parent: THREE.Object3D): void {
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const geo = this.trackGeo(new THREE.ConeGeometry(0.95 * scale, 3.2 * scale, 7));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.position.y += 1.4 * scale;
    parent.add(mesh);
    this.flames.push({
      mesh,
      baseY: mesh.position.y,
      baseScale: 1,
      speed: 1.1 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private buildMindscapeEnvironment(): void {
    const ox = MINDSCAPE_ORIGIN.x;
    const oy = MINDSCAPE_ORIGIN.y;
    const oz = MINDSCAPE_ORIGIN.z;

    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161224,
        emissive: 0x2a0f44,
        emissiveIntensity: 0.35,
        roughness: 0.45,
        metalness: 0.5,
      }),
    );
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2030,
        roughness: 0.52,
        metalness: 0.65,
      }),
    );
    const tankGlassMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.25,
        wireframe: false,
        depthWrite: false,
      }),
    );

    // Subtle warm orange & purple ambient lights
    const orangeLight = new THREE.PointLight(0xff7b00, 18, 95, 1.4);
    orangeLight.position.set(ox - 12, oy + 14, oz + 8);
    this.mindscapeGroup.add(orangeLight);
    const purpleLight = new THREE.PointLight(0xa855f7, 22, 110, 1.3);
    purpleLight.position.set(ox + 12, oy + 16, oz - 38);
    this.mindscapeGroup.add(purpleLight);
    const bossLight = new THREE.PointLight(0xc084fc, 28, 120, 1.2);
    bossLight.position.set(BOSS_ARENA_CENTER.x, BOSS_ARENA_CENTER.y + 18, BOSS_ARENA_CENTER.z);
    this.mindscapeGroup.add(bossLight);

    // Slanted floating dream walkway from Lab 7 spawn (+24) to boss arena (-44)
    const walkway = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 1.0, 76)), floorMat);
    walkway.position.set(ox, oy + 1.2, oz - 10);
    walkway.rotation.x = 0.045;
    this.mindscapeGroup.add(walkway);

    // Warped Lab 7 tilted glass containment tank behind spawn
    const labTank = new THREE.Group();
    labTank.position.set(ox, oy + 5.5, oz + 29);
    labTank.rotation.set(0.18, 0.25, -0.22);
    const cyl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 10, 14)), tankGlassMat);
    labTank.add(cyl);
    const capGeo = this.trackGeo(new THREE.CylinderGeometry(3.6, 3.6, 0.8, 14));
    const capTop = new THREE.Mesh(capGeo, wallMat);
    capTop.position.y = 5.2;
    const capBot = new THREE.Mesh(capGeo, wallMat);
    capBot.position.y = -5.2;
    labTank.add(capTop, capBot);
    this.mindscapeGroup.add(labTank);

    // Warped KILLA lab corridors twisting at dreamlike angles flanking the path
    const archGeo = this.trackGeo(new THREE.BoxGeometry(14, 1.1, 2.2));
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 12, 2.2));
    for (let i = 0; i < 6; i++) {
      const zPos = oz + 14 - i * 11.5;
      const arch = new THREE.Group();
      arch.position.set(ox + Math.sin(i * 1.1) * 2.2, oy + 1.5 + i * 0.45, zPos);
      arch.rotation.z = Math.sin(i * 1.7) * 0.28;
      arch.rotation.y = Math.cos(i * 1.3) * 0.14;
      const top = new THREE.Mesh(archGeo, wallMat);
      top.position.y = 10.5;
      const lp = new THREE.Mesh(pillarGeo, wallMat);
      lp.position.set(-7.5, 5.2, 0);
      const rp = new THREE.Mesh(pillarGeo, wallMat);
      rp.position.set(7.5, 5.2, 0);
      arch.add(top, lp, rp);
      this.mindscapeGroup.add(arch);

      // Slow silent orange + purple flames alternating & mixing
      const sideX = i % 2 === 0 ? -7.2 : 7.2;
      this.addFlameCluster(new THREE.Vector3(ox + sideX, oy + 1.0 + i * 0.4, zPos), 0xff7b00, 1.15, this.mindscapeGroup);
      this.addFlameCluster(new THREE.Vector3(ox - sideX, oy + 1.0 + i * 0.4, zPos), 0xa855f7, 1.25, this.mindscapeGroup);
    }

    // Broken drifting atrium slabs floating in the void
    const slabGeo = this.trackGeo(new THREE.BoxGeometry(7.5, 0.9, 5.5));
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const mesh = new THREE.Mesh(slabGeo, floorMat);
      const sx = ox + side * (16 + (i % 3) * 9.5);
      const sy = oy + 4 + (i % 4) * 5.2;
      const sz = oz + 12 - i * 8.5;
      mesh.position.set(sx, sy, sz);
      mesh.rotation.set((i % 3) * 0.18 - 0.12, i * 0.5, side * 0.24);
      this.mindscapeGroup.add(mesh);
      this.driftingSlabs.push({
        mesh,
        baseY: sy,
        amp: 0.9 + (i % 3) * 0.55,
        speed: 0.45 + (i % 4) * 0.12,
        phase: i * 1.1,
      });
    }

    // Giant tilted shattered Atrium ring soaring overhead
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      }),
    );
    const atriumRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(32, 0.9, 8, 36)), ringMat);
    atriumRing.position.set(BOSS_ARENA_CENTER.x, BOSS_ARENA_CENTER.y + 18, BOSS_ARENA_CENTER.z);
    atriumRing.rotation.set(Math.PI * 0.42, 0.2, 0.35);
    this.mindscapeGroup.add(atriumRing);

    // Floating ember particles filling the dark void
    const count = 240;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    const cOrange = new THREE.Color(0xff7b00);
    const cPurple = new THREE.Color(0xa855f7);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = ox + (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = oy - 6 + Math.random() * 54;
      pos[i * 3 + 2] = oz + 36 - Math.random() * 145;
      const c = i % 2 === 0 ? cOrange : cPurple;
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    const pGeo = this.trackGeo(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.emberPositions = pos;
    const pMat = this.trackMat(
      new THREE.PointsMaterial({
        size: 0.65,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.emberPoints = new THREE.Points(pGeo, pMat);
    this.mindscapeGroup.add(this.emberPoints);
  }

  private createMemoryMat(hex: number, opacity = 0.0): THREE.MeshBasicMaterial {
    return this.trackMat(
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  }

  private buildMemoryFragments(): void {
    const ox = MINDSCAPE_ORIGIN.x;
    const oy = MINDSCAPE_ORIGIN.y;
    const oz = MINDSCAPE_ORIGIN.z;

    // 1. A Child's Birthday Party (warm yellow)
    const m1Group = new THREE.Group();
    m1Group.position.set(ox, oy + 0.6, oz + 12);
    const m1Mats: THREE.MeshBasicMaterial[] = [];
    const yellow = this.createMemoryMat(0xfde047);
    const pink = this.createMemoryMat(0xfda4af);
    const warm = this.createMemoryMat(0xf59e0b);
    m1Mats.push(yellow, pink, warm);
    const table = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.1, 2.1, 0.25, 14)), warm);
    table.position.y = 1.0;
    const cake = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 0.45, 12)), yellow);
    cake.position.y = 1.38;
    m1Group.add(table, cake);
    for (let c = 0; c < 5; c++) {
      const a = (c / 5) * Math.PI * 2;
      const candle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6)), yellow);
      candle.position.set(Math.cos(a) * 0.32, 1.78, Math.sin(a) * 0.32);
      m1Group.add(candle);
      const balloon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.45, 10, 8)), c % 2 === 0 ? pink : yellow);
      balloon.position.set(Math.cos(a) * 2.6, 3.6 + (c % 2) * 0.5, Math.sin(a) * 2.6);
      m1Group.add(balloon);
      const child = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.28, 0.85, 4, 8)), warm);
      child.position.set(Math.cos(a + 0.4) * 3.1, 0.9, Math.sin(a + 0.4) * 3.1);
      m1Group.add(child);
    }
    this.mindscapeGroup.add(m1Group);

    // 2. A Mother's Face (enormous soft glowing warm silhouette looking down)
    const m2Group = new THREE.Group();
    m2Group.position.set(ox, oy + 6.5, oz - 1);
    const m2Mat = this.createMemoryMat(0xfed7aa);
    const face = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(4.6, 18, 16)), m2Mat);
    face.scale.set(0.86, 1.15, 0.45);
    face.rotation.x = 0.45;
    const halo = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(6.2, 0.28, 8, 32)), m2Mat);
    halo.rotation.x = 0.45;
    m2Group.add(face, halo);
    this.mindscapeGroup.add(m2Group);

    // 3. The Tanks (rows of cold green glowing tanks with small floating shapes)
    const m3Group = new THREE.Group();
    m3Group.position.set(ox, oy + 1.5, oz - 14);
    const m3TankMat = this.createMemoryMat(0x4ade80);
    const m3ShapeMat = this.createMemoryMat(0xbbf7d0);
    for (const side of [-1, 1]) {
      for (let r = -1; r <= 1; r++) {
        const tank = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 4.4, 12)), m3TankMat);
        tank.position.set(side * 5.2, 2.2, r * 3.8);
        const child = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.28, 0.9, 4, 8)), m3ShapeMat);
        child.position.set(side * 5.2, 2.3, r * 3.8);
        m3Group.add(tank, child);
      }
    }
    this.mindscapeGroup.add(m3Group);

    // 4. Screaming (dark jagged distortion silhouettes)
    const m4Group = new THREE.Group();
    m4Group.position.set(ox, oy + 2.2, oz - 27);
    const m4Mat = this.createMemoryMat(0xf43f5e);
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(1.2, 5.8, 4)), m4Mat);
      const a = (i / 6) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 5.5, 2.6, Math.sin(a) * 4.5);
      shard.rotation.z = Math.cos(a) * 0.5;
      m4Group.add(shard);
    }
    this.mindscapeGroup.add(m4Group);

    // 5. Cold (pale ice blue frosted ring)
    const m5Group = new THREE.Group();
    m5Group.position.set(ox, oy + 3.0, oz - 39);
    const m5Mat = this.createMemoryMat(0xbae6fd);
    const iceRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(6.8, 0.45, 8, 28)), m5Mat);
    iceRing.rotation.x = Math.PI * 0.5;
    m5Group.add(iceRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spire = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.55, 4.2, 5)), m5Mat);
      spire.position.set(Math.cos(a) * 6.5, 1.5, Math.sin(a) * 6.5);
      m5Group.add(spire);
    }
    this.mindscapeGroup.add(m5Group);

    this.memories = [
      {
        id: 'birthday',
        label: "MEMORY I · A CHILD'S BIRTHDAY PARTY",
        triggerPos: new THREE.Vector3(ox, oy + 0.6, oz + 12),
        triggerRadius: 7.5,
        durationSec: 4.5,
        activated: false,
        finished: false,
        timer: 0,
        group: m1Group,
        mats: m1Mats,
        postSpeaker: 'PHONIX',
        postColorHex: '#ff7b00',
        postText: "I've never been to a birthday party.",
      },
      {
        id: 'mother',
        label: "MEMORY II · A MOTHER'S FACE",
        triggerPos: new THREE.Vector3(ox, oy + 1.2, oz - 1),
        triggerRadius: 7.5,
        durationSec: 4.5,
        activated: false,
        finished: false,
        timer: 0,
        group: m2Group,
        mats: [m2Mat],
        postSpeaker: 'PHONIX',
        postColorHex: '#ff7b00',
        postText: "I don't have a mother.",
      },
      {
        id: 'tanks',
        label: 'MEMORY III · THE TANKS',
        triggerPos: new THREE.Vector3(ox, oy + 1.8, oz - 14),
        triggerRadius: 7.5,
        durationSec: 4.6,
        activated: false,
        finished: false,
        timer: 0,
        group: m3Group,
        mats: [m3TankMat, m3ShapeMat],
        postSpeaker: 'KAI',
        postColorHex: '#a855f7',
        postText: "These aren't yours. Whose are these?",
      },
      {
        id: 'screaming',
        label: 'MEMORY IV · SCREAMING',
        triggerPos: new THREE.Vector3(ox, oy + 2.4, oz - 27),
        triggerRadius: 7.5,
        durationSec: 3.4,
        activated: false,
        finished: false,
        timer: 0,
        group: m4Group,
        mats: [m4Mat],
      },
      {
        id: 'cold',
        label: 'MEMORY V · COLD',
        triggerPos: new THREE.Vector3(ox, oy + 3.0, oz - 39),
        triggerRadius: 7.5,
        durationSec: 4.2,
        activated: false,
        finished: false,
        timer: 0,
        group: m5Group,
        mats: [m5Mat],
        postSpeaker: 'KAI',
        postColorHex: '#a855f7',
        postText: "What are you? You're not new. You're stitched together from everything they threw away.",
      },
    ];
  }

  private buildBossArena(): void {
    const cx = BOSS_ARENA_CENTER.x;
    const cy = BOSS_ARENA_CENTER.y;
    const cz = BOSS_ARENA_CENTER.z;

    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1633,
        emissive: 0x3b0764,
        emissiveIntensity: 0.25,
        roughness: 0.4,
        metalness: 0.55,
      }),
    );

    // 8 radial wedge sectors forming the circular platform (split apart in Phase 2!)
    const segCount = 8;
    const sliceAngle = (Math.PI * 2) / segCount;
    for (let i = 0; i < segCount; i++) {
      const midA = i * sliceAngle + sliceAngle * 0.5;
      const geo = this.trackGeo(
        new THREE.CylinderGeometry(
          this.bossArenaRadius,
          this.bossArenaRadius - 1.2,
          1.4,
          6,
          1,
          false,
          i * sliceAngle,
          sliceAngle - 0.03,
        ),
      );
      const mesh = new THREE.Mesh(geo, stoneMat);
      mesh.position.set(cx, cy - 0.7, cz);
      this.mindscapeGroup.add(mesh);
      this.platformPieces.push({
        mesh,
        basePos: mesh.position.clone(),
        brokenOffset: new THREE.Vector3(Math.cos(midA) * 7.2, (i % 2 === 0 ? 1.8 : -1.5), Math.sin(midA) * 7.2),
        floatPhase: i * 0.85,
      });
    }

    // Ring of slow silent flames around the arena (alternating Phonix orange & Kai purple)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const color = i % 2 === 0 ? 0xff7b00 : 0xa855f7;
      this.addFlameCluster(
        new THREE.Vector3(cx + Math.cos(a) * (this.bossArenaRadius + 1.2), cy - 0.2, cz + Math.sin(a) * (this.bossArenaRadius + 1.2)),
        color,
        1.55,
        this.mindscapeGroup,
      );
    }
  }

  private buildKaiFigure(kneeling: boolean): THREE.Group {
    const g = new THREE.Group();
    const coatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b0764,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.55,
        roughness: 0.48,
      }),
    );
    const headMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xddd6fe, emissive: 0xa855f7, emissiveIntensity: 0.4 }),
    );
    const height = kneeling ? 1.25 : 2.1;
    const coat = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.62, height, 10)), coatMat);
    coat.position.y = height * 0.5;
    g.add(coat);
    const shoulders = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.3, 0.42)), coatMat);
    shoulders.position.y = height - 0.18;
    g.add(shoulders);
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.27, 12, 10)), headMat);
    head.position.y = height + 0.25;
    g.add(head);
    return g;
  }

  private createCopyEntity(index: number, isReal: boolean): MarionetteCopyRuntime {
    const g = new THREE.Group();
    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8b4fe,
        emissive: 0xa855f7,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        metalness: 0.35,
      }),
    );
    const headMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf3e8ff,
        emissive: 0xc084fc,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.86,
        roughness: 0.1,
      }),
    );
    const edgeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe9d5ff,
        transparent: true,
        opacity: 0.45,
        wireframe: true,
      }),
    );

    const torso = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.38, 0.92, 6, 10)), bodyMat);
    torso.position.y = 1.05;
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.26, 12, 10)), headMat);
    head.position.y = 1.85;
    const wire = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.42, 0.98, 4, 8)), edgeMat);
    wire.position.y = 1.05;
    g.add(torso, head, wire);
    this.mindscapeGroup.add(g);

    return {
      index,
      isReal,
      group: g,
      bodyMat,
      headMat,
      edgeMat,
      orbitAngle: index * 1.1,
      orbitRadius: 9.5 + (index % 2) * 3.0,
      attackCooldown: 2.0,
      hesitateTimer: 0,
      telegraphing: false,
      lunging: false,
      lungeTimer: 0,
      lungeDir: new THREE.Vector3(),
      pos: new THREE.Vector3(BOSS_ARENA_CENTER.x, BOSS_ARENA_CENTER.y, BOSS_ARENA_CENTER.z),
      alive: true,
      respawnTimer: 0,
      shatterFlash: 0,
      revealTimer: 0,
    };
  }

  private clearCopies(): void {
    for (const c of this.copies) {
      this.mindscapeGroup.remove(c.group);
      c.bodyMat.dispose();
      c.headMat.dispose();
      c.edgeMat.dispose();
    }
    this.copies = [];
  }

  private spawnCopiesForStage(stage: 1 | 2 | 3): void {
    this.clearCopies();
    const count = stage === 1 ? 3 : stage === 2 ? 5 : 8;
    const realIndex = Math.floor(Math.random() * count);
    for (let i = 0; i < count; i++) {
      const c = this.createCopyEntity(i, i === realIndex);
      const a = (i / count) * Math.PI * 2;
      c.orbitAngle = a;
      c.orbitRadius = stage === 3 ? 11.5 : 10.0;
      c.pos.set(
        BOSS_ARENA_CENTER.x + Math.cos(a) * c.orbitRadius,
        BOSS_ARENA_CENTER.y,
        BOSS_ARENA_CENTER.z + Math.sin(a) * c.orbitRadius,
      );
      c.group.position.copy(c.pos);
      this.copies.push(c);
    }
  }

  public setLastBossOverride(override: BossOrderEntry | null | undefined): void {
    this.lastBossOverride = override;
  }

  public setForeshadowOverrideLevel(level: 1 | 2 | 3 | 4 | null): void {
    this.foreshadowOverrideLevel = level;
  }

  private getEffectiveForeshadowLevel(): 1 | 2 | 3 | 4 {
    return this.foreshadowOverrideLevel ?? getForeshadowLevel();
  }

  public areCopiesDeaf(): boolean {
    return (
      this.phase === 'boss_fight' &&
      this.counterPhaseActive &&
      this.activeCounterDef?.counterKey === 'kai_deaf_copies'
    );
  }

  public tryPullbackBlink(originPos: THREE.Vector3): boolean {
    if (
      this.phase === 'boss_fight' &&
      this.counterPhaseActive &&
      this.activeCounterDef?.counterKey === 'kai_pullback_lattice' &&
      this.pullbackLatticeCooldown <= 0
    ) {
      this.pullbackLatticeCooldown = BALANCE.bossCounters.kaiLatticeCooldownSec;
      this.player.teleportTo(originPos.x, originPos.y, originPos.z, this.player.facingYaw);
      this.sound.playGlassCascadeShatter();
      this.showBanner('VIOLET LATTICE SNAPPED YOU BACK!', 1.8);
      return true;
    }
    return false;
  }

  public triggerForeshadowScene(overrideLevel?: 1 | 2 | 3 | 4): void {
    const lvl = overrideLevel ?? this.getEffectiveForeshadowLevel();
    const cfg = getMission5Foreshadow(lvl);
    this.handGlassActive = true;
    this.handGlassTimer = cfg.handGlassDurationSec;
    this.handGlassOpacity = cfg.handGlassOpacity;
    this.handGlassRepeatCooldown = 9.0;
    this.mindscapeMemoryEffect = 'hand_glass';
    this.mindscapeMemoryLabel = 'MEMORY VI · HAND ON FROSTED GLASS';
    if (cfg.showLine) {
      this.activeDialogue = {
        id: `m5b-genesis-foreshadow-${Date.now()}`,
        speaker: 'KAI',
        speakerLabel: 'KAI',
        colorHex: '#a855f7',
        text: "There's someone else in here with you. Patient. Watching. Like a parent standing over a crib.",
        mode: 'comms',
      };
      this.commsTimer = 5.4;
    }
  }

  public jumpToChoiceMoment(): void {
    this.bossHp = 0;
    this.enterClocktowerDefeat();
    this.activeDialogue = null;
    this.phase = 'choice';
    this.spareHoldProgress = 0;
    this.absorbHoldProgress = 0;
    this.stringsCut = Array(BALANCE.choiceMoment.kaiStringsCount).fill(false);
  }

  public cutString(index: number): void {
    if (this.phase !== 'choice') return;
    if (index < 0 || index >= this.stringsCut.length || this.stringsCut[index]) return;
    this.stringsCut[index] = true;
    this.sound.playGlassCascadeShatter();
    this.callbacks.onShakeCamera(0.14);
    if (this.stringsCut.every(Boolean)) {
      this.phase = 'spare_outcome';
      this.chosenOutcome = 'spared';
      this.sparkOrb.visible = true;
      this.sparkOrb.position.copy(this.defeatKaiFigure.position).add(new THREE.Vector3(0, 1.4, 0));
      this.outcomeTimer = 0;
      this.activeDialogue = {
        id: 'm5b-spare-kai',
        speaker: 'KAI',
        speakerLabel: 'KAI',
        colorHex: '#fde68a',
        text: "...Thank you. I don't know what to do with that.",
        mode: 'cutscene',
      };
    }
  }

  private enterBossFight(teleportPlayer = false): void {
    const scale = getBossDifficultyScale();
    this.maxHp = Math.round(BOSS_BASE_MAX_HP * scale.healthMultiplier);
    this.damageScale = scale.damageMultiplier;
    const lastBoss =
      this.lastBossOverride !== undefined ? this.lastBossOverride : getLastBossDefeated();
    const rLine = getBossReactionLine('kai', lastBoss);
    this.bossReactionLine = rLine || null;
    this.bossReactionTimer = rLine ? 6.0 : 0;
    this.activeCounterDef = getBossCounterDef('kai', lastBoss);
    this.counterPhaseActive = false;
    this.pullbackLatticeCooldown = 0;
    if (this.pullbackLatticeMesh) this.pullbackLatticeMesh.visible = false;

    this.inClocktowerPhase = false;
    this.mindscapeGroup.visible = true;
    this.defeatGroup.visible = false;
    this.mindscapeMemoryEffect = 'none';
    this.mindscapeMemoryLabel = null;
    this.bossHp = this.maxHp;
    this.bossStage = 1;
    this.platformSplitBlend = 0;
    this.motionHistory = [];
    this.combatLineShown.clear();
    this.phase = 'boss_fight';
    this.callbacks.onCheckpointReached?.('mission5_part_b_boss');

    if (teleportPlayer) {
      this.player.teleportTo(BOSS_ARENA_CENTER.x, BOSS_ARENA_CENTER.y + 0.5, BOSS_ARENA_CENTER.z + 15, 0);
    }
    this.spawnCopiesForStage(1);
    this.pushCombatLine(1, 'Look at them. They all have your face. Which one is real?');
    this.showBanner('WATCH FOR THE ONE THAT HESITATES');
  }

  private enterClocktowerDefeat(): void {
    this.inClocktowerPhase = true;
    this.mindscapeGroup.visible = false;
    this.defeatGroup.visible = true;
    this.mindscapeMemoryEffect = 'none';
    this.mindscapeMemoryLabel = null;
    this.clearCopies();
    this.player.teleportTo(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 0.25, LOWELL_CENTER_Z - 2.6, Math.PI);
    this.phase = 'defeat_line_1';
    this.callbacks.onCheckpointReached?.('mission5_part_b_defeat');
    this.activeDialogue = {
      id: 'm5b-defeat-1',
      speaker: 'KAI',
      speakerLabel: 'KAI',
      colorHex: '#a855f7',
      text: "I've been inside ten thousand heads. Yours is the first one that was crowded.",
      mode: 'cutscene',
    };
  }

  private pushCombatLine(key: number, text: string): void {
    if (this.combatLineShown.has(key)) return;
    this.combatLineShown.add(key);
    this.activeDialogue = {
      id: `m5b-kai-combat-${key}`,
      speaker: 'KAI',
      speakerLabel: 'KAI',
      colorHex: '#a855f7',
      text,
      mode: 'comms',
    };
    this.commsTimer = 5.2;
  }

  private showBanner(text: string, dur = 3.2): void {
    this.statusBannerText = text;
    this.statusBannerTimer = dur;
  }

  public advanceDialogue(): void {
    if (this.phase === 'mindscape_intro') {
      this.activeDialogue = null;
      this.phase = 'memories';
      this.showBanner('WALK THROUGH THE MEMORIES TO REACH KAI');
    } else if (this.phase === 'defeat_line_1') {
      this.phase = 'defeat_line_2';
      this.activeDialogue = {
        id: 'm5b-defeat-2',
        speaker: 'KAI',
        speakerLabel: 'KAI',
        colorHex: '#a855f7',
        text: 'There were children in there, Phonix. Whatever you are, they built you out of children.',
        mode: 'cutscene',
      };
    } else if (this.phase === 'defeat_line_2') {
      this.activeDialogue = null;
      this.phase = 'choice';
      this.spareHoldProgress = 0;
      this.absorbHoldProgress = 0;
      this.stringsCut = Array(BALANCE.choiceMoment.kaiStringsCount).fill(false);
    } else if (this.phase === 'spare_outcome') {
      this.finishMission('spared');
    } else if (this.commsTimer > 0) {
      this.activeDialogue = null;
      this.commsTimer = 0;
    }
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'mindscape_intro' ||
      this.phase === 'shatter_transition' ||
      this.phase === 'defeat_line_1' ||
      this.phase === 'defeat_line_2' ||
      this.phase === 'choice' ||
      this.phase === 'spare_outcome' ||
      this.phase === 'absorb_outcome' ||
      this.phase === 'complete'
    );
  }

  public handlePlayerImpact(point: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.phase !== 'boss_fight') return false;
    let hitAny = false;
    for (const c of this.copies) {
      if (!c.alive) continue;
      const dist = c.pos.distanceTo(point);
      if (dist > radius + 1.8) continue;
      hitAny = true;

      if (!c.isReal) {
        // Fake copy shatters like glass and respawns immediately!
        c.alive = false;
        c.group.visible = false;
        c.respawnTimer = 0.55;
        this.particles.emitBurst(c.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 22, 0xd8b4fe, 10, 0.45, 2.5, 1.1);
        this.sound.playGlassCascadeShatter();
        this.showBanner('GLASS COPY — FIND THE ONE THAT HESITATES', 1.8);
      } else {
        // Real Kai hit! Heavy damage + brief reveal in long purple coat + reshuffle!
        if (this.realKaiHurtCooldown > 0) continue;
        this.realKaiHurtCooldown = 0.45;
        const heavyDmg = Math.max(85, damage * 1.9);
        this.bossHp = Math.max(0, this.bossHp - heavyDmg);
        this.realKaiRevealTimer = 0.85;
        this.kaiRealFigure.visible = true;
        this.kaiRealFigure.position.copy(c.pos);
        this.kaiRealFigure.lookAt(this.player.position.x, c.pos.y, this.player.position.z);
        this.particles.emitBurst(c.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 34, 0xfbbf24, 12, 0.6, 2.0, 1.4);
        this.sound.playHeavyChunkHit();
        this.callbacks.onShakeCamera(0.45);
        this.showBanner('REAL KAI HIT!', 1.5);

        if (this.bossHp <= 0) {
          this.triggerMindscapeShatter();
          return true;
        }
        if (
          !this.counterPhaseActive &&
          this.activeCounterDef &&
          this.bossHp <= this.maxHp * BALANCE.bossCounters.triggerHealthRatio
        ) {
          this.counterPhaseActive = true;
          if (
            this.activeCounterDef.counterKey === 'kai_pullback_lattice' &&
            this.pullbackLatticeMesh
          ) {
            this.pullbackLatticeMesh.visible = true;
          }
          this.showBanner(this.activeCounterDef.hintText, 4.2);
        }
        // Check phase transitions
        if (this.bossStage === 1 && this.bossHp <= this.maxHp * 0.66) {
          this.bossStage = 2;
          this.pushCombatLine(2, "I can hear them in here, Phonix. Dozens of them. They're all so young.");
          this.showBanner('PHASE 2 · PLATFORM SHATTERED', 2.8);
        } else if (this.bossStage === 2 && this.bossHp <= this.maxHp * 0.33) {
          this.bossStage = 3;
          this.pushCombatLine(3, 'You hesitate too, you know. Just like me.');
          this.showBanner('PHASE 3 · 8 MIRROR COPIES', 2.8);
        }
        // Scatter & reshuffle all copies
        this.spawnCopiesForStage(this.bossStage);
        return true;
      }
    }
    return hitAny;
  }

  private triggerMindscapeShatter(): void {
    this.phase = 'shatter_transition';
    this.phaseTimer = 1.65;
    this.shatterFlash = 1.0;
    this.sound.playGlassCascadeShatter();
    this.callbacks.onShakeCamera(0.75);
    this.clearCopies();
  }

  private finishMission(outcome: HeroChoiceOutcome): void {
    this.chosenOutcome = outcome;
    this.phase = 'complete';
    const def = CHOICE_MOMENT_DEFS.kai;
    this.callbacks.onChoiceMade?.('kai', outcome, def.witnessType, def.witnessWeight);
    const stats: Mission5CompleteStats = {
      elapsedSeconds: Math.round(this.animTime * 10) / 10,
      timesSpotted: this.carryTimesSpotted,
      blocksFreed: this.carryBlocksFreed,
      choice: outcome,
    };
    this.completeStats = stats;
    this.callbacks.onMissionComplete?.(stats);
  }

  public getCameraOverride(): CutsceneCameraOverride | null {
    if (this.phase === 'mindscape_intro') {
      return {
        enabled: true,
        position: new THREE.Vector3(MINDSCAPE_ORIGIN.x + 8, MINDSCAPE_ORIGIN.y + 5.2, MINDSCAPE_ORIGIN.z + 31),
        lookAt: new THREE.Vector3(MINDSCAPE_ORIGIN.x, MINDSCAPE_ORIGIN.y + 2.2, MINDSCAPE_ORIGIN.z + 2),
        fov: 58,
      };
    }
    if (
      this.phase === 'defeat_line_1' ||
      this.phase === 'defeat_line_2' ||
      this.phase === 'choice' ||
      this.phase === 'spare_outcome' ||
      this.phase === 'absorb_outcome'
    ) {
      return {
        enabled: true,
        position: new THREE.Vector3(LOWELL_CENTER_X + 4.8, LOWELL_CLOCKTOWER_TOP_Y + 2.6, LOWELL_CENTER_Z + 1.2),
        lookAt: new THREE.Vector3(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 1.35, LOWELL_CENTER_Z + 3.0),
        fov: 48,
      };
    }
    return null;
  }

  public update(dt: number, keyEHeld: boolean, keyQHeld: boolean): void {
    this.animTime += dt;
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
      if (this.statusBannerTimer === 0) this.statusBannerText = null;
    }
    if (this.commsTimer > 0) {
      this.commsTimer = Math.max(0, this.commsTimer - dt);
      if (this.commsTimer === 0) this.activeDialogue = null;
    }
    if (this.realKaiHurtCooldown > 0) {
      this.realKaiHurtCooldown = Math.max(0, this.realKaiHurtCooldown - dt);
    }
    if (this.realKaiRevealTimer > 0) {
      this.realKaiRevealTimer = Math.max(0, this.realKaiRevealTimer - dt);
      if (this.realKaiRevealTimer === 0) this.kaiRealFigure.visible = false;
    }
    if (this.shatterFlash > 0) {
      this.shatterFlash = Math.max(0, this.shatterFlash - dt * 1.15);
    }
    if (this.bossReactionTimer > 0) {
      this.bossReactionTimer = Math.max(0, this.bossReactionTimer - dt);
      if (this.bossReactionTimer === 0) this.bossReactionLine = null;
    }
    if (this.pullbackLatticeCooldown > 0) {
      this.pullbackLatticeCooldown = Math.max(0, this.pullbackLatticeCooldown - dt);
    }
    if (this.handGlassActive) {
      if (this.handGlassTimer > 0) {
        this.handGlassTimer = Math.max(0, this.handGlassTimer - dt);
        this.mindscapeMemoryEffect = 'hand_glass';
        if (this.handGlassTimer === 0) {
          this.mindscapeMemoryEffect = 'none';
          this.mindscapeMemoryLabel = null;
          this.handGlassRepeatCooldown = 7.5;
        }
      } else if (this.phase === 'memories' || this.phase === 'boss_fight') {
        this.handGlassRepeatCooldown -= dt;
        if (this.handGlassRepeatCooldown <= 0) {
          const cfg = getMission5Foreshadow(this.getEffectiveForeshadowLevel());
          this.handGlassTimer = Math.min(2.4, cfg.handGlassDurationSec);
          this.handGlassOpacity = cfg.handGlassOpacity * 0.85;
          this.mindscapeMemoryEffect = 'hand_glass';
        }
      }
    }

    // Subtle heartbeat camera breath inside the Mindscape
    if (!this.inClocktowerPhase) {
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= 1.35) {
        this.heartbeatTimer = 0;
        this.callbacks.onShakeCamera(this.mindscapeMemoryEffect === 'screaming' ? 0.25 : 0.03);
      }

      // Animate slow silent orange & purple flames
      for (const f of this.flames) {
        const s = 0.86 + Math.sin(this.animTime * f.speed + f.phase) * 0.2;
        f.mesh.scale.set(1, s, 1);
        f.mesh.position.y = f.baseY + Math.sin(this.animTime * f.speed * 0.8 + f.phase) * 0.14;
      }

      // Drifting broken atrium slabs
      for (const sl of this.driftingSlabs) {
        sl.mesh.position.y = sl.baseY + Math.sin(this.animTime * sl.speed + sl.phase) * sl.amp;
        sl.mesh.rotation.y += dt * 0.05;
      }

      // Gently drifting void embers upward
      if (this.emberPoints && this.emberPositions) {
        const arr = this.emberPositions;
        for (let i = 1; i < arr.length; i += 3) {
          arr[i] += dt * 1.6;
          if (arr[i] > MINDSCAPE_ORIGIN.y + 48) {
            arr[i] = MINDSCAPE_ORIGIN.y - 6;
          }
        }
        (this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      }

      // Split circular boss platform in Phase 2+
      const targetSplit = this.bossStage >= 2 ? 1.0 : 0.0;
      this.platformSplitBlend += (targetSplit - this.platformSplitBlend) * Math.min(1, dt * 1.6);
      for (const p of this.platformPieces) {
        p.mesh.position.set(
          p.basePos.x + p.brokenOffset.x * this.platformSplitBlend,
          p.basePos.y +
            p.brokenOffset.y * this.platformSplitBlend +
            Math.sin(this.animTime * 0.9 + p.floatPhase) * 0.45 * this.platformSplitBlend,
          p.basePos.z + p.brokenOffset.z * this.platformSplitBlend,
        );
      }
    }

    if (this.phase === 'mindscape_intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.activeDialogue = null;
        this.phase = 'memories';
        this.showBanner('WALK THROUGH THE MEMORIES TO REACH KAI');
      }
      return;
    }

    if (this.phase === 'memories') {
      // Gentle dreamlike floaty gravity pulse when airborne
      if (!this.player.isGrounded && !this.player.isFlying()) {
        this.player.velocity.y += dt * 9.5;
      }

      // Trigger memory fragments as Phonix moves down the corridor
      for (const mem of this.memories) {
        if (!mem.activated && this.player.position.distanceTo(mem.triggerPos) <= mem.triggerRadius) {
          mem.activated = true;
          mem.timer = mem.durationSec;
          this.activeMemory = mem;
          this.memoriesVisitedCount++;
          this.mindscapeMemoryLabel = mem.label;
          if (mem.id === 'screaming') {
            this.mindscapeMemoryEffect = 'screaming';
            this.callbacks.onShakeCamera(0.55);
          } else if (mem.id === 'cold') {
            this.mindscapeMemoryEffect = 'cold';
          } else {
            this.mindscapeMemoryEffect = 'none';
          }
          this.sound.playGlassCascadeShatter();
        }
        if (mem.activated && !mem.finished) {
          mem.timer -= dt;
          const progress = 1 - Math.max(0, mem.timer / mem.durationSec);
          const alpha = progress < 0.2 ? progress / 0.2 : progress > 0.78 ? (1 - progress) / 0.22 : 1.0;
          const op = Math.max(0, Math.min(0.62, alpha * 0.58));
          for (const m of mem.mats) m.opacity = op;
          mem.group.rotation.y += dt * 0.22;
          if (mem.timer <= 0) {
            mem.finished = true;
            for (const m of mem.mats) m.opacity = 0;
            this.mindscapeMemoryEffect = 'none';
            this.mindscapeMemoryLabel = null;
            if (mem.postText && mem.postSpeaker) {
              this.activeDialogue = {
                id: `m5b-mem-post-${mem.id}`,
                speaker: mem.postSpeaker,
                speakerLabel: mem.postSpeaker,
                colorHex: mem.postColorHex ?? '#ff7b00',
                text: mem.postText,
                mode: 'comms',
              };
              this.commsTimer = 4.5;
            }
            if (mem.id === 'cold') {
              this.triggerForeshadowScene();
            }
          }
        }
      }

      // Entering circular boss arena starts Marionette boss fight
      const distBoss = Math.hypot(
        this.player.position.x - BOSS_ARENA_CENTER.x,
        this.player.position.z - BOSS_ARENA_CENTER.z,
      );
      if (distBoss <= this.bossArenaRadius - 2) {
        this.enterBossFight(false);
      }
      return;
    }

    if (this.phase === 'boss_fight') {
      // Gentle dreamlike floaty gravity pulse
      if (!this.player.isGrounded && !this.player.isFlying()) {
        this.player.velocity.y += dt * 8.0;
      }

      // Record player motion history for Phase 3 real-time mirror copies (with real Kai lagging ~0.38s!)
      this.motionHistory.push({
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        yaw: this.player.facingYaw,
        t: this.animTime,
      });
      while (this.motionHistory.length > 90 && this.animTime - this.motionHistory[0].t > 1.2) {
        this.motionHistory.shift();
      }

      // Coordinated attack wave timer (fakes strike instantly, real Kai hesitates 0.42s!)
      this.attackWaveTimer -= dt;
      if (this.attackWaveTimer <= 0) {
        this.attackWaveTimer = this.bossStage === 3 ? 2.6 : 3.2;
        for (const c of this.copies) {
          if (!c.alive) continue;
          c.telegraphing = true;
          c.hesitateTimer = c.isReal ? 0.42 : 0.0;
        }
      }

      const laggedSample = this.sampleHistory(this.animTime - 0.38);

      for (const c of this.copies) {
        if (!c.alive) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.alive = true;
            c.group.visible = true;
            const a = Math.random() * Math.PI * 2;
            c.pos.set(
              BOSS_ARENA_CENTER.x + Math.cos(a) * 11,
              BOSS_ARENA_CENTER.y,
              BOSS_ARENA_CENTER.z + Math.sin(a) * 11,
            );
            c.group.position.copy(c.pos);
          }
          continue;
        }

        if (c.telegraphing) {
          c.hesitateTimer -= dt;
          if (c.hesitateTimer <= 0) {
            c.telegraphing = false;
            c.lunging = true;
            c.lungeTimer = 0.36;
            c.lungeDir.copy(this.player.position).sub(c.pos).setY(0).normalize();
          }
        }

        if (c.lunging) {
          c.lungeTimer -= dt;
          c.pos.addScaledVector(c.lungeDir, dt * 19.5);
          if (c.pos.distanceTo(this.player.position) < 2.2) {
            this.callbacks.onDamagePlayer(
              Math.round((c.isReal ? 12 : 7) * this.damageScale),
              c.lungeDir.clone().multiplyScalar(8),
            );
            c.lunging = false;
          } else if (c.lungeTimer <= 0) {
            c.lunging = false;
          }
        } else if (this.bossStage === 3) {
          // Phase 3: 8 copies mirror player movement in real time (real Kai lags slightly behind!)
          const a = (c.index / this.copies.length) * Math.PI * 2;
          const ref = c.isReal && laggedSample ? laggedSample : this.player.position;
          const offX = Math.cos(a) * 8.5;
          const offZ = Math.sin(a) * 8.5;
          const tx = BOSS_ARENA_CENTER.x + (ref.x - BOSS_ARENA_CENTER.x) * -0.55 + offX;
          const tz = BOSS_ARENA_CENTER.z + (ref.z - BOSS_ARENA_CENTER.z) * -0.55 + offZ;
          c.pos.x += (tx - c.pos.x) * Math.min(1, dt * (c.isReal ? 4.2 : 9.0));
          c.pos.z += (tz - c.pos.z) * Math.min(1, dt * (c.isReal ? 4.2 : 9.0));
          c.pos.y = BOSS_ARENA_CENTER.y;
        } else {
          // Orbit smoothly around Phonix
          c.orbitAngle += dt * (0.55 + (this.bossStage - 1) * 0.25);
          const tx = BOSS_ARENA_CENTER.x + Math.cos(c.orbitAngle) * c.orbitRadius;
          const tz = BOSS_ARENA_CENTER.z + Math.sin(c.orbitAngle) * c.orbitRadius;
          c.pos.x += (tx - c.pos.x) * Math.min(1, dt * 4.5);
          c.pos.z += (tz - c.pos.z) * Math.min(1, dt * 4.5);
          c.pos.y = BOSS_ARENA_CENTER.y + (this.bossStage === 2 ? Math.sin(this.animTime * 1.4 + c.index) * 0.35 : 0);
        }

        c.group.position.copy(c.pos);
        c.group.lookAt(this.player.position.x, c.pos.y, this.player.position.z);
        // Subtle hesitation posture pulse on real Kai during telegraph
        const scalePulse = c.telegraphing && c.isReal ? 0.94 : c.telegraphing ? 1.08 : 1.0;
        c.group.scale.setScalar(scalePulse);
      }
      return;
    }

    if (this.phase === 'shatter_transition') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.enterClocktowerDefeat();
      }
      return;
    }

    if (this.phase === 'choice') {
      if (keyQHeld) {
        this.absorbHoldProgress = Math.min(1, this.absorbHoldProgress + dt / CHOICE_HOLD_SEC);
        if (this.absorbHoldProgress >= 1) {
          this.phase = 'absorb_outcome';
          this.chosenOutcome = 'absorbed';
          this.outcomeTimer = 2.6;
          this.ashOrb.visible = true;
          this.ashOrb.position.copy(this.defeatKaiFigure.position).add(new THREE.Vector3(0, 1.2, 0));
          this.defeatKaiFigure.visible = false;
          this.particles.emitBurst(this.ashOrb.position, 42, 0x991b1b, 10, 0.9, 1.2, 1.8);
          this.sound.playHeavyChunkHit();
        }
      } else {
        this.absorbHoldProgress = 0;
      }
      void keyEHeld;
      return;
    }

    if (this.phase === 'spare_outcome') {
      this.outcomeTimer += dt;
      const t = Math.min(1, this.outcomeTimer / 1.8);
      this.sparkOrb.position.lerpVectors(
        this.defeatKaiFigure.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        t,
      );
      if (t >= 1) this.sparkOrb.visible = false;
      return;
    }

    if (this.phase === 'absorb_outcome') {
      this.outcomeTimer -= dt;
      this.ashOrb.position.lerp(this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)), Math.min(1, dt * 3.5));
      if (this.outcomeTimer <= 0) {
        this.ashOrb.visible = false;
        this.finishMission('absorbed');
      }
    }
  }

  private sampleHistory(targetTime: number): PlayerMotionSample | null {
    for (let i = this.motionHistory.length - 1; i >= 0; i--) {
      if (this.motionHistory[i].t <= targetTime) return this.motionHistory[i];
    }
    return this.motionHistory[0] ?? null;
  }

  public getTelemetry(): MissionTelemetry {
    const choiceDef = CHOICE_MOMENT_DEFS.kai;
    const bossChoice: BossChoiceTelemetry | undefined =
      this.phase === 'choice'
        ? {
            heroId: 'kai',
            bossLabel: choiceDef.bossLabel,
            powerName: 'Ember Link',
            spareHoldProgress:
              this.stringsCut.filter(Boolean).length / Math.max(1, this.stringsCut.length),
            absorbHoldProgress: this.absorbHoldProgress,
            spareLabel: choiceDef.spareLabel,
            absorbLabel: choiceDef.absorbLabel,
            spareActionText: choiceDef.spareActionText,
            absorbActionText: choiceDef.absorbActionText,
            spareMode: choiceDef.spareMode,
            stringsCut: [...this.stringsCut],
            stringsTotal: this.stringsCut.length,
            witnessLabel: choiceDef.witnessLabel,
          }
        : undefined;

    const objective: MissionObjectiveState = this.inClocktowerPhase
      ? {
          title: 'Lowell Clocktower · Final Choice',
          detail: this.phase === 'choice' ? 'Hold E to Spare or Hold Q to Absorb Kai' : 'Confront Kai above Lowell District',
          targetPos: { x: LOWELL_CENTER_X, y: LOWELL_CLOCKTOWER_TOP_Y, z: LOWELL_CENTER_Z },
          distanceMeters: Math.round(this.player.position.distanceTo(this.defeatKaiFigure.position)),
        }
      : this.phase === 'boss_fight'
        ? {
            title: 'Defeat MARIONETTE',
            detail: 'Strike the glass copy that hesitates before attacking',
            targetPos: { x: BOSS_ARENA_CENTER.x, y: BOSS_ARENA_CENTER.y, z: BOSS_ARENA_CENTER.z },
            distanceMeters: Math.round(this.player.position.distanceTo(BOSS_ARENA_CENTER)),
          }
        : {
            title: `Cross the Mindscape (${this.memoriesVisitedCount}/5 memories)`,
            detail: 'Walk through the shifting tower toward the burning ring',
            targetPos: { x: BOSS_ARENA_CENTER.x, y: BOSS_ARENA_CENTER.y, z: BOSS_ARENA_CENTER.z },
            distanceMeters: Math.round(this.player.position.distanceTo(BOSS_ARENA_CENTER)),
          };

    return {
      mode: 'mission5_part_b',
      cutsceneActive: this.isInputBlocked() && this.phase !== 'choice',
      activeDialogue: this.activeDialogue,
      objective,
      interactionPrompt: null,
      holdInteractProgress: null,
      guardsNeutralized: this.memoriesVisitedCount,
      totalGuards: 5,
      doorsBreached: 0,
      elapsedSeconds: this.animTime,
      partAComplete: false,
      missionComplete: this.phase === 'complete',
      hasKeycard: false,
      flightEnabled: true,
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver: false,
      fadeOutAlpha: 0,
      partLabel: 'MISSION 5 · THE MINDSCAPE (PART B)',
      altitudeMeters: Math.round(Math.max(0, this.player.position.y - (this.inClocktowerPhase ? LOWELL_CLOCKTOWER_TOP_Y : MINDSCAPE_ORIGIN.y))),
      flightLockedReason: null,
      statusBanner: this.statusBannerText,
      bossBar:
        this.phase === 'boss_fight'
          ? {
              label: 'MARIONETTE',
              health: Math.round(this.bossHp),
              maxHealth: this.maxHp,
              phaseText: `PHASE ${this.bossStage} · Strike the copy that hesitates`,
            }
          : null,
      bossChoice,
      mission5Stats: this.completeStats ?? undefined,
      mindscapeMemoryEffect: this.mindscapeMemoryEffect,
      mindscapeMemoryLabel: this.mindscapeMemoryLabel,
      mindscapeShatterFlash: this.shatterFlash,
      foreshadowLevel: this.getEffectiveForeshadowLevel(),
      handGlassForeshadow: this.handGlassActive && this.handGlassTimer > 0,
      handGlassOpacity: this.handGlassOpacity,
      bossReactionLine: this.bossReactionLine,
      counterPhaseHint:
        this.counterPhaseActive && this.phase === 'boss_fight'
          ? (this.activeCounterDef?.hintText ?? null)
          : null,
    };
  }

  public dispose(): void {
    this.clearCopies();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.root.parent?.remove(this.root);
    void this.scene;
  }
}
