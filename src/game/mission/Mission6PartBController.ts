import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { SungazeSystem } from '../combat/SungazeSystem';
import { BALANCE } from '../config/BalanceConfig';
import { PlayerController } from '../player/PlayerController';
import {
  BossChoiceTelemetry,
  BossOrderEntry,
  ChoiceWitnessType,
  DialogueLineState,
  HeroId,
  Mission6CompleteStats,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  MeridianSkywayBuilder,
  SKYWAY_BRIDGE_T_END,
  SKYWAY_BRIDGE_T_START,
  SKYWAY_HALF_WIDTH,
} from '../world/MeridianSkywayBuilder';
import { getTerrainHeight, WATER_SURFACE_Y } from '../world/TerrainHeight';
import {
  getBossDifficultyScale,
  getLastBossDefeated,
} from './BossOrderSystem';
import {
  BossCounterDef,
  getBossCounterDef,
  getBossReactionLine,
  getChoiceMomentDef,
} from './BossReactionsContent';
import { DialogueScriptLine, toDialogueLineState } from './DialogueTypes';
import { MISSION6B_LINES } from './Mission6PartBContent';
import { HeroChoiceOutcome, StoryCheckpointId } from './StorySave';

export type Mission6PartBPhase =
  | 'intro_reaction'
  | 'phase1_too_fast'
  | 'sync_cutscene'
  | 'phase2_duel'
  | 'phase3_collapse'
  | 'brians_fall'
  | 'choice_moment'
  | 'spare_sprint'
  | 'spare_ending'
  | 'absorb_ending'
  | 'complete';

export interface Mission6PartBCallbacks {
  onShakeCamera: (amount: number) => void;
  onCheckpointReached?: (cp: StoryCheckpointId) => void;
  onDamagePlayer: (amount: number, knockDir: THREE.Vector3) => void;
  onAddEmberFill: (units: number) => void;
  onForceFillEmber: () => void;
  isEmberFull: () => boolean;
  onBeginSyncFlare: () => void;
  onEndSyncFlare: () => void;
  isPlayerParrying: () => boolean;
  onParrySuccess: () => void;
  onChoiceMade: (
    heroId: HeroId,
    outcome: HeroChoiceOutcome,
    witnessType: ChoiceWitnessType,
    witnessWeight: number,
  ) => void;
  onMissionComplete: (stats: Mission6CompleteStats) => void;
}

interface AfterImageSlot {
  mesh: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface FireTrailSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  life: number;
}

interface LightLineSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

interface SuspendedCable {
  id: string;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  debrisMesh: THREE.Mesh;
  anchorPos: THREE.Vector3;
  debrisBasePos: THREE.Vector3;
  cut: boolean;
  fallVel: number;
  hitChecked: boolean;
}

interface KickedFireball {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  active: boolean;
  life: number;
}

interface BridgeDeckSegment {
  basePos: THREE.Vector3;
  yaw: number;
  t: number;
  dropOffset: number;
  targetDrop: number;
  tiltZ: number;
  tiltX: number;
  floatPhase: number;
  colliderId: string;
}

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);

const DEBRIS_COUNT = 32;
const SPARK_COUNT = 32;
const AFTERIMAGE_COUNT = 12;
const FIRE_TRAIL_COUNT = 14;
const LIGHT_LINE_COUNT = 8;
const DECK_SEGMENT_COUNT = 8;
const DECK_CHUNK_HALF_W = SKYWAY_HALF_WIDTH * 0.95;
const DECK_CHUNK_HALF_D = 13.0;
const DEBRIS_CHUNK_BASE_W = 5.6;
const DEBRIS_CHUNK_BASE_D = 6.2;

/**
 * Mission 6, Part B: "ZERO SECOND" — BOSS FIGHT: TEMPO (Brian)
 *
 * Set on the permanent Skyway Bridge using the real route data & colliders:
 * - Reuses existing Skyway traffic vehicles when frozen during Sync
 * - Temporary InstancedMesh collapse chunks with thick (>=2.0u) CollisionWorld box colliders
 * - Disables skywaySafetyNet only during Phase 3 / Spare Sprint with bay-fall checkpoint respawn
 * - Finishes Spare Sprint on the real West Headland Toll Plaza land connection (-840, 1.4, 660)
 * - Zero real-time lights and zero per-frame heap allocations in update()
 */
export class Mission6PartBController {
  public readonly root = new THREE.Group();
  public phase: Mission6PartBPhase = 'intro_reaction';

  private bossHealth: number = BALANCE.mission6PartB.bossMaxHealth;
  private bossMaxHealth: number = BALANCE.mission6PartB.bossMaxHealth;
  private bossDamageMult = 1.0;

  private lastBossOverride: BossOrderEntry | null | undefined = undefined;
  private reactionLineText = '';
  private activeCounterDef: BossCounterDef | null = null;
  private counterActivated = false;
  private counterHintTimer = 0;

  private brianGroup: THREE.Group;
  private brianBodyMat: THREE.MeshStandardMaterial;
  private brianGlowMat: THREE.MeshBasicMaterial;
  private brianPos = new THREE.Vector3();
  private brianYaw = 0;
  private brianVisible = false;
  private brianStaggerTimer = 0;
  private brianGuardActive = false;
  private brianHitFlash = 0;
  private brianBreathPhase = 0;

  // Phase 1: Too Fast
  private p1Timer = 0;
  private p1DashCooldown = 1.4;
  private p1TelegraphTimer = 0;
  private p1TelegraphStart = new THREE.Vector3();
  private p1TelegraphEnd = new THREE.Vector3();
  private p1TelegraphActive = false;
  private p1FailsafeTriggered = false;
  private p1DodgeCooldown = 0;
  private telegraphMesh: THREE.Mesh;
  private telegraphMat: THREE.MeshBasicMaterial;

  // Phase 2 & 3 combat
  private p2AttackTimer = 1.4;
  private deckDropTimer = BALANCE.mission6PartB.phase2DeckDropIntervalSec;
  private deckDropCount = 0;
  private fireballCooldown = 3.2;
  private carPushCooldown = 4.6;
  private sungazeHoldOnBrianSec = 0;
  private heartbeatTimer = 0;
  private syncDone = false;

  // Arena bounds anchored on the Skyway Bridge
  private bridgeCenter = new THREE.Vector3();
  private bridgeForward = new THREE.Vector3(1, 0, 0);
  private bridgeRight = new THREE.Vector3(0, 0, 1);
  private bridgeBaseY = 30;
  private sprintGoalPos = new THREE.Vector3();
  private sprintStartPos = new THREE.Vector3();

  // Instanced temporary collapse chunks & sparks (real traffic is reused via MeridianSkywayBuilder)
  private debrisInst: THREE.InstancedMesh;
  private deckChunksInst: THREE.InstancedMesh;
  private debrisPositions: THREE.Vector3[] = [];
  private debrisRotations: THREE.Euler[] = [];
  private debrisScales: THREE.Vector3[] = [];
  private debrisColliderIds: string[] = [];
  private collapseCollidersActive = false;
  private sparkInst: THREE.InstancedMesh;
  private sparkBasePositions: THREE.Vector3[] = [];
  private goalBeaconMesh: THREE.Mesh;

  // Pooled decks, cables, fireballs, after-images, trails, light lines
  private deckSegments: BridgeDeckSegment[] = [];
  private cables: SuspendedCable[] = [];
  private fireballs: KickedFireball[] = [];
  private afterImages: AfterImageSlot[] = [];
  private afterImageSpawnTimer = 0;
  private fireTrailSlots: FireTrailSlot[] = [];
  private lightLineSlots: LightLineSlot[] = [];
  private carriedBrianMesh: THREE.Group;
  private statueLightGroup: THREE.Group;
  private statueLightMat: THREE.MeshBasicMaterial;
  private sprayColumn: THREE.Mesh;
  private sprayMat: THREE.MeshBasicMaterial;
  private dataDriveGroup: THREE.Group;
  private darkRedSparks: THREE.Mesh[] = [];

  // Dialogue & UI state
  private dialogueQueue: DialogueScriptLine[] = [];
  private activeDialogue: DialogueLineState | null = null;
  private phaseTimer = 0;
  private elapsedSeconds = 0;
  private animTime = 0;
  private parriesCount = 0;
  private alertText: string | null = null;
  private alertTimer = 0;
  private yellowTintStrength = 0;
  private flashIntensity = 0;
  private bridgeHazardText: string | null = null;
  private bridgeHazardTimer = 0;

  // Choice & Ending state
  private choiceSpareHold = 0;
  private choiceAbsorbHold = 0;
  private chosenOutcome: HeroChoiceOutcome | null = null;
  private spareSprintRemaining: number = BALANCE.mission6PartB.spareSprintDurationSec;
  private completeStats: Mission6CompleteStats | null = null;
  private bridgeCrashTriggered = false;
  private finishReported = false;

  // Reusable camera override
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camOverride: CutsceneCameraOverride = {
    enabled: false,
    position: this.camPos,
    lookAt: this.camLook,
    fov: 54,
  };

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly skyway: MeridianSkywayBuilder,
    private readonly player: PlayerController,
    private readonly sound: SoundEffects,
    private readonly particles: ParticleEffects,
    private readonly sungaze: SungazeSystem,
    private readonly callbacks: Mission6PartBCallbacks,
    startCheckpoint: StoryCheckpointId = 'mission6_part_b_boss',
    lastBossOverride?: BossOrderEntry | null,
    defeatedBeforeCount?: number,
  ) {
    this.root.name = 'Mission6PartB_Tempo';
    scene.add(this.root);

    this.lastBossOverride = lastBossOverride;
    const effectiveLastBoss =
      lastBossOverride !== undefined ? lastBossOverride : getLastBossDefeated();
    const diff = getBossDifficultyScale(defeatedBeforeCount);
    this.bossMaxHealth = Math.round(
      BALANCE.mission6PartB.bossMaxHealth * diff.healthMultiplier,
    );
    this.bossHealth = this.bossMaxHealth;
    this.bossDamageMult = diff.damageMultiplier;
    this.reactionLineText = getBossReactionLine('brian', effectiveLastBoss);
    this.activeCounterDef = getBossCounterDef('brian', effectiveLastBoss);
    // Ignore Brian's own entry during his own fight
    if (this.activeCounterDef?.counterKey === 'brian_outrun_trail') {
      this.activeCounterDef = null;
    }

    // Anchor coordinates on the permanent Skyway Bridge span
    const midT = (SKYWAY_BRIDGE_T_START + SKYWAY_BRIDGE_T_END) * 0.5;
    this.skyway.sampleAt(midT, this.bridgeCenter, this.bridgeForward, this.bridgeRight);
    this.bridgeBaseY = this.bridgeCenter.y;
    this.skyway.sampleAt(
      BALANCE.mission6PartB.spareSprintStartT,
      this.sprintStartPos,
    );
    // Real land connection: West Headland Toll Plaza (sky-bridge-toll from RoadGraph.ts)
    const tollX = BALANCE.mission6PartB.spareSprintGoalX;
    const tollZ = BALANCE.mission6PartB.spareSprintGoalZ;
    this.sprintGoalPos.set(tollX, getTerrainHeight(tollX, tollZ), tollZ);

    const goalRingGeo = new THREE.RingGeometry(4.2, 6.2, 32);
    const goalRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.goalBeaconMesh = new THREE.Mesh(goalRingGeo, goalRingMat);
    this.goalBeaconMesh.rotation.x = -Math.PI / 2;
    this.goalBeaconMesh.position.set(this.sprintGoalPos.x, this.sprintGoalPos.y + 0.35, this.sprintGoalPos.z);
    this.goalBeaconMesh.visible = false;
    this.root.add(this.goalBeaconMesh);

    // --- Brian (TEMPO) composite figure ---
    const bGrp = new THREE.Group();
    this.brianBodyMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.25,
    });
    this.brianGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.34), this.brianBodyMat);
    torso.position.y = 1.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), this.brianBodyMat);
    head.position.y = 1.88;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    visor.position.set(0, 1.9, 0.2);
    const legGeo = new THREE.BoxGeometry(0.2, 0.72, 0.22);
    const legL = new THREE.Mesh(legGeo, this.brianBodyMat);
    legL.position.set(-0.16, 0.38, 0);
    const legR = new THREE.Mesh(legGeo, this.brianBodyMat);
    legR.position.set(0.16, 0.38, 0);
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 2.2, 12, 1, true), this.brianGlowMat);
    aura.position.y = 1.1;
    bGrp.add(torso, head, visor, legL, legR, aura);
    bGrp.visible = false;
    this.root.add(bGrp);
    this.brianGroup = bGrp;

    // --- Carried Brian rig (Spare Sprint) ---
    this.carriedBrianMesh = bGrp.clone();
    this.carriedBrianMesh.scale.setScalar(0.85);
    this.carriedBrianMesh.rotation.z = Math.PI * 0.45;
    this.carriedBrianMesh.visible = false;
    this.root.add(this.carriedBrianMesh);

    // --- Statue of Light (Absorb Ending) ---
    this.statueLightGroup = new THREE.Group();
    this.statueLightMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stTorso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.98, 0.38), this.statueLightMat);
    stTorso.position.y = 1.2;
    const stHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), this.statueLightMat);
    stHead.position.y = 1.92;
    this.statueLightGroup.add(stTorso, stHead);
    this.statueLightGroup.visible = false;
    this.root.add(this.statueLightGroup);

    // --- Dark Red Sparks streaming into PHONIX on Absorb ---
    const drSparkGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const drSparkMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(drSparkGeo, drSparkMat);
      s.visible = false;
      this.root.add(s);
      this.darkRedSparks.push(s);
    }

    // --- Glowing Convoy Manifest Data Drive ---
    this.dataDriveGroup = new THREE.Group();
    const driveBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.62),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    const driveRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.04, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    driveRing.rotation.x = Math.PI / 2;
    this.dataDriveGroup.add(driveBody, driveRing);
    this.dataDriveGroup.visible = false;
    this.root.add(this.dataDriveGroup);

    // --- Bridge Bay Crash Spray Column ---
    this.sprayMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sprayColumn = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 28, 68, 16, 1, true),
      this.sprayMat,
    );
    this.sprayColumn.position.set(this.bridgeCenter.x, 12, this.bridgeCenter.z);
    this.sprayColumn.visible = false;
    this.root.add(this.sprayColumn);

    // --- Phase 1 Yellow Telegraph Line ---
    this.telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.telegraphMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1), this.telegraphMat);
    this.telegraphMesh.rotation.x = -Math.PI / 2;
    this.telegraphMesh.visible = false;
    this.root.add(this.telegraphMesh);

    // --- Pooled After-Images ---
    const aiGeo = new THREE.BoxGeometry(0.56, 1.75, 0.34);
    for (let i = 0; i < AFTERIMAGE_COUNT; i++) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(aiGeo, mat);
      m.position.y = 0.92;
      grp.add(m);
      grp.visible = false;
      this.root.add(grp);
      this.afterImages.push({ mesh: grp, mat, life: 0, maxLife: 0.55 });
    }

    // --- Pooled Flame Dash Hanging Fire Trails ---
    const ftGeo = new THREE.PlaneGeometry(1.4, 3.6);
    for (let i = 0; i < FIRE_TRAIL_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ftGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.root.add(mesh);
      this.fireTrailSlots.push({ mesh, mat, pos: new THREE.Vector3(), life: 0 });
    }

    // --- Pooled Sungaze Hanging Light Lines ---
    const llGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 6, 1, true);
    for (let i = 0; i < LIGHT_LINE_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(llGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.lightLineSlots.push({ mesh, mat, life: 0 });
    }

    // --- Instanced Temporary Concrete Falling Chunks (32 thick platforms >= 2.0u) ---
    const debThick = BALANCE.mission6PartB.debrisChunkColliderThickness;
    const debGeo = new THREE.BoxGeometry(DEBRIS_CHUNK_BASE_W, debThick, DEBRIS_CHUNK_BASE_D);
    const debMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
      metalness: 0.1,
    });
    this.debrisInst = new THREE.InstancedMesh(debGeo, debMat, DEBRIS_COUNT);
    this.debrisInst.frustumCulled = false;
    this.debrisInst.visible = false;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const frac = i / (DEBRIS_COUNT - 1);
      const t = SKYWAY_BRIDGE_T_START + 0.04 + frac * (SKYWAY_BRIDGE_T_END - SKYWAY_BRIDGE_T_START - 0.08);
      this.skyway.sampleAt(t, _tmpV1, _tmpV2, _tmpRight);
      const side = ((i % 3) - 1) * 11.5 + Math.cos(i * 4.3) * 3.2;
      const p = _tmpV1.clone().addScaledVector(_tmpRight, side);
      p.y += 3.0 + (i % 5) * 2.4;
      this.debrisPositions.push(p);
      this.debrisRotations.push(new THREE.Euler(Math.sin(i) * 0.08, i * 0.7, Math.cos(i) * 0.08));
      const sc = 0.85 + (i % 4) * 0.22;
      this.debrisScales.push(new THREE.Vector3(sc, 1.0, sc * 1.1));
      this.debrisColliderIds.push(`m6b-temp-debris-${i}`);
    }
    this.root.add(this.debrisInst);

    // --- Instanced Frozen Sparks ---
    const spGeo = new THREE.OctahedronGeometry(0.18, 0);
    const spMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkInst = new THREE.InstancedMesh(spGeo, spMat, SPARK_COUNT);
    this.sparkInst.frustumCulled = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const p = this.bridgeCenter.clone().add(
        new THREE.Vector3(
          Math.sin(i * 3.7) * 28,
          1.5 + (i % 6) * 2.2,
          Math.cos(i * 2.9) * 22,
        ),
      );
      this.sparkBasePositions.push(p);
    }
    this.root.add(this.sparkInst);

    // --- Temporary Instanced Collapsing Deck Chunks (overlay only during Phase 3 / Spare Sprint) ---
    const deckThick = BALANCE.mission6PartB.deckChunkColliderThickness;
    const deckGeo = new THREE.BoxGeometry(
      DECK_CHUNK_HALF_W * 2,
      deckThick,
      DECK_CHUNK_HALF_D * 2,
    );
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.86,
      metalness: 0.12,
    });
    this.deckChunksInst = new THREE.InstancedMesh(deckGeo, deckMat, DECK_SEGMENT_COUNT);
    this.deckChunksInst.frustumCulled = false;
    this.deckChunksInst.visible = false;
    for (let i = 0; i < DECK_SEGMENT_COUNT; i++) {
      const t =
        SKYWAY_BRIDGE_T_START +
        0.04 +
        (i / (DECK_SEGMENT_COUNT - 1)) * (SKYWAY_BRIDGE_T_END - SKYWAY_BRIDGE_T_START - 0.08);
      this.skyway.sampleAt(t, _tmpV1, _tmpV2, _tmpRight);
      const basePos = _tmpV1.clone();
      basePos.y -= deckThick * 0.5;
      this.deckSegments.push({
        basePos,
        yaw: Math.atan2(_tmpV2.x, _tmpV2.z),
        t,
        dropOffset: 0,
        targetDrop: 0,
        tiltZ: 0,
        tiltX: 0,
        floatPhase: i * 1.15,
        colliderId: `m6b-temp-deck-${i}`,
      });
    }
    this.root.add(this.deckChunksInst);

    // --- 8 Cuttable Suspension Cables with Hanging Debris (Pinpoint Sungaze) ---
    const cableGeo = new THREE.CylinderGeometry(0.14, 0.14, 18, 6);
    const hangDebGeo = new THREE.BoxGeometry(4.4, 2.2, 4.4);
    const hangDebMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.8,
      metalness: 0.2,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rad = 16 + (i % 2) * 8;
      const anchor = this.bridgeCenter.clone().add(
        new THREE.Vector3(Math.cos(ang) * rad, 24, Math.sin(ang) * rad),
      );
      const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const cableMesh = new THREE.Mesh(cableGeo, mat);
      cableMesh.position.set(anchor.x, anchor.y - 9, anchor.z);
      const debPos = new THREE.Vector3(anchor.x, anchor.y - 16, anchor.z);
      const debrisMesh = new THREE.Mesh(hangDebGeo, hangDebMat);
      debrisMesh.position.copy(debPos);
      this.root.add(cableMesh, debrisMesh);
      this.cables.push({
        id: `m6b_cable_${i}`,
        mesh: cableMesh,
        mat,
        debrisMesh,
        anchorPos: anchor,
        debrisBasePos: debPos,
        cut: false,
        fallVel: 0,
        hitChecked: false,
      });
    }
    this.registerSungazeCableTargets();

    // --- 6 Pooled Kicked Frozen Fireballs ---
    const fbGeo = new THREE.SphereGeometry(1.15, 12, 10);
    const fbMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(fbGeo, fbMat);
      m.visible = false;
      this.root.add(m);
      this.fireballs.push({
        mesh: m,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        active: false,
        life: 0,
      });
    }

    // Place player & Brian cleanly and apply starting checkpoint
    this.placeAtCheckpoint(startCheckpoint);
    this.updateInstancedProps(0);
  }

  private registerSungazeCableTargets(): void {
    this.sungaze.clearTargetsByPrefix('m6b_cable_');
    for (const c of this.cables) {
      this.sungaze.registerTarget({
        id: c.id,
        kind: 'cable',
        position: c.mesh.position.clone(),
        radius: 1.85,
        triggered: c.cut,
        onTrigger: (form) => {
          if (c.cut) return;
          if (form === 'pinpoint' || form === 'daybreak') {
            c.cut = true;
            c.mesh.visible = false;
            c.fallVel = 0;
            this.sound.playPropShatter();
            this.particles.emitBurst(c.anchorPos, 16, 0xfacc15, 8, 0.45, 1.2, 0.9);
            this.showAlert('CABLE SNAPPED — DEBRIS FALLING', 1.8);
          }
        },
      });
    }
  }

  private placeAtCheckpoint(cp: StoryCheckpointId): void {
    const startP = this.bridgeCenter.clone().addScaledVector(this.bridgeForward, -18);
    startP.y = this.bridgeBaseY + 0.6;
    this.player.teleportTo(startP.x, startP.y, startP.z, Math.atan2(this.bridgeForward.x, this.bridgeForward.z));
    this.brianPos.copy(this.bridgeCenter).addScaledVector(this.bridgeForward, 18);
    this.brianPos.y = this.bridgeBaseY + 0.2;
    this.brianGroup.position.copy(this.brianPos);

    if (cp === 'mission6_part_b_sync') {
      this.enterSyncMode(false);
      this.phase = 'phase2_duel';
      this.bossHealth = this.bossMaxHealth;
      this.brianVisible = true;
      this.brianGroup.visible = true;
    } else if (cp === 'mission6_part_b_phase3') {
      this.enterSyncMode(false);
      this.bossHealth = Math.round(this.bossMaxHealth * 0.48);
      this.enterPhase3();
    } else if (cp === 'mission6_part_b_choice') {
      this.enterSyncMode(false);
      this.bossHealth = 0;
      this.enterChoiceMoment();
    } else {
      // Standard start: Phase 1 intro (with stored boss reaction line if any)
      this.callbacks.onCheckpointReached?.('mission6_part_b_boss');
      if (this.reactionLineText) {
        this.phase = 'intro_reaction';
        this.enqueueDialogue([
          {
            id: 'm6b-reaction',
            speaker: 'BRIAN',
            text: this.reactionLineText,
            mode: 'comms',
          },
          MISSION6B_LINES.halePhase1Hint,
        ]);
      } else {
        this.phase = 'phase1_too_fast';
        this.enqueueDialogue([MISSION6B_LINES.halePhase1Hint]);
      }
    }
  }

  public jumpToSync(): void {
    this.dialogueQueue.length = 0;
    this.activeDialogue = null;
    this.enterSyncMode(true);
  }

  public jumpToPhase3(): void {
    this.dialogueQueue.length = 0;
    this.activeDialogue = null;
    this.enterSyncMode(false);
    this.bossHealth = Math.round(this.bossMaxHealth * 0.48);
    this.enterPhase3();
  }

  public jumpToChoiceMoment(): void {
    this.dialogueQueue.length = 0;
    this.activeDialogue = null;
    this.enterSyncMode(false);
    this.bossHealth = 0;
    this.enterChoiceMoment();
  }

  public startSpareSprintSolo(): void {
    this.dialogueQueue.length = 0;
    this.activeDialogue = null;
    this.enterSyncMode(false);
    this.chosenOutcome = 'spared';
    this.callbacks.onChoiceMade(
      'brian',
      'spared',
      'unseen',
      BALANCE.choiceMoment.witnessWeights.unseen,
    );
    this.startSpareSprint();
  }

  public notifySyncIgniteFired(): void {
    if (this.phase === 'phase1_too_fast') {
      this.enterSyncMode(true);
    }
  }

  private enterSyncMode(playDialogue: boolean): void {
    if (!this.syncDone) {
      this.syncDone = true;
      this.callbacks.onCheckpointReached?.('mission6_part_b_sync');
    }
    this.callbacks.onBeginSyncFlare();
    this.skyway.setTrafficFrozen(true, true);
    this.sound.setMuffled(true);
    this.sound.playTimeFreezeSnap();
    this.yellowTintStrength = BALANCE.mission6PartB.syncTintStrength;
    this.brianVisible = true;
    this.brianGroup.visible = true;
    this.p1TelegraphActive = false;
    this.telegraphMesh.visible = false;
    this.flashIntensity = 0.85;
    this.heartbeatTimer = 0.25;
    this.brianPos.copy(this.bridgeCenter).addScaledVector(this.bridgeForward, 14);
    this.brianPos.y = this.bridgeBaseY + 0.2;
    this.brianGroup.position.copy(this.brianPos);
    if (playDialogue) {
      this.phase = 'sync_cutscene';
      this.phaseTimer = 0;
      this.enqueueDialogue([MISSION6B_LINES.brianSync]);
    } else {
      this.phase = 'phase2_duel';
    }
  }

  private setCollapseLayerActive(active: boolean): void {
    this.deckChunksInst.visible = active;
    this.debrisInst.visible = active;
    this.skyway.setBridgeSpanCollidersEnabled(!active);

    if (active && !this.collapseCollidersActive) {
      this.collapseCollidersActive = true;
      const deckThick = BALANCE.mission6PartB.deckChunkColliderThickness;
      for (let i = 0; i < this.deckSegments.length; i++) {
        const seg = this.deckSegments[i];
        this.collision.addOrientedBox(
          seg.colliderId,
          seg.basePos.x,
          seg.basePos.y - seg.dropOffset - deckThick * 0.5,
          seg.basePos.z,
          DECK_CHUNK_HALF_W,
          deckThick,
          DECK_CHUNK_HALF_D,
          seg.yaw,
          { blockCamera: false, tag: 'skyway-collapse-chunk' },
        );
      }
      const debThick = BALANCE.mission6PartB.debrisChunkColliderThickness;
      for (let i = 0; i < this.debrisPositions.length; i++) {
        const dp = this.debrisPositions[i];
        const sc = this.debrisScales[i];
        this.collision.addOrientedBox(
          this.debrisColliderIds[i],
          dp.x,
          dp.y - debThick * 0.5,
          dp.z,
          DEBRIS_CHUNK_BASE_W * 0.5 * sc.x,
          debThick,
          DEBRIS_CHUNK_BASE_D * 0.5 * sc.z,
          this.debrisRotations[i].y,
          { blockCamera: false, tag: 'skyway-collapse-chunk' },
        );
      }
    } else if (!active && this.collapseCollidersActive) {
      this.collapseCollidersActive = false;
      for (let i = 0; i < this.deckSegments.length; i++) {
        this.collision.removeBox(this.deckSegments[i].colliderId);
      }
      for (let i = 0; i < this.debrisColliderIds.length; i++) {
        this.collision.removeBox(this.debrisColliderIds[i]);
      }
    }
  }

  private enterPhase3(): void {
    this.phase = 'phase3_collapse';
    this.goalBeaconMesh.visible = false;
    this.setCollapseLayerActive(true);
    this.brianVisible = true;
    this.brianGroup.visible = true;
    this.callbacks.onCheckpointReached?.('mission6_part_b_phase3');
    this.sound.playDrakeRumble();
    this.callbacks.onShakeCamera(0.75);
    this.showHazard('BRIDGE COLLAPSING — FIGHT ACROSS FLOATING CHUNKS!', 4.0);
    // Activate counter phase at <= 50% HP if another boss was beaten
    if (!this.counterActivated && this.activeCounterDef) {
      this.counterActivated = true;
      this.counterHintTimer = 5.0;
      this.showAlert(`COUNTER: ${this.activeCounterDef.hintText}`, 4.5);
    }
  }

  private enterBriansFall(): void {
    this.phase = 'brians_fall';
    this.phaseTimer = 0;
    this.goalBeaconMesh.visible = false;
    this.bossHealth = 0;
    this.brianVisible = true;
    this.brianGroup.visible = true;
    this.brianStaggerTimer = 0;
    this.sound.playTimeResumeCrash();
    this.enqueueDialogue([...MISSION6B_LINES.brianFallExchange]);
  }

  private enterChoiceMoment(): void {
    this.phase = 'choice_moment';
    this.phaseTimer = 0;
    this.goalBeaconMesh.visible = false;
    this.choiceSpareHold = 0;
    this.choiceAbsorbHold = 0;
    this.brianVisible = true;
    this.brianGroup.visible = true;
    this.callbacks.onCheckpointReached?.('mission6_part_b_choice');
    // Position Brian cleanly in front of PHONIX
    this.brianPos.copy(this.player.position).addScaledVector(this.bridgeForward, 3.6);
    this.brianPos.y = this.player.position.y;
    this.brianGroup.position.copy(this.brianPos);
    this.brianGroup.lookAt(this.player.position.x, this.brianPos.y, this.player.position.z);
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  private startSpareSprint(): void {
    this.phase = 'spare_sprint';
    this.phaseTimer = 0;
    this.setCollapseLayerActive(true);
    this.goalBeaconMesh.visible = true;
    this.spareSprintRemaining = BALANCE.mission6PartB.spareSprintDurationSec;
    this.brianVisible = false;
    this.brianGroup.visible = false;
    this.carriedBrianMesh.visible = true;
    const toGoalYaw = Math.atan2(
      this.sprintGoalPos.x - this.sprintStartPos.x,
      this.sprintGoalPos.z - this.sprintStartPos.z,
    );
    this.player.teleportTo(
      this.sprintStartPos.x,
      this.sprintStartPos.y + 1.4,
      this.sprintStartPos.z,
      toGoalYaw,
    );
    this.showAlert('RUN BRIAN TO WEST HEADLAND!', 2.6);
  }

  private triggerBridgeBayCrash(): void {
    if (this.bridgeCrashTriggered) return;
    this.bridgeCrashTriggered = true;
    this.goalBeaconMesh.visible = false;
    this.setCollapseLayerActive(false);
    this.skyway.restoreBridgeAndTraffic();
    this.callbacks.onEndSyncFlare();
    this.sound.setMuffled(false);
    this.yellowTintStrength = 0;
    this.sound.playBaySplash();
    this.sound.playHeavyChunkHit();
    this.callbacks.onShakeCamera(1.1);
    this.sprayColumn.visible = true;
    this.sprayMat.opacity = 0.85;
    this.particles.emitBurst(this.bridgeCenter, 42, 0xe0f2fe, 18, 1.35, 3.5, 2.2);
  }

  private finishMission(outcome: HeroChoiceOutcome): void {
    if (this.finishReported) return;
    this.finishReported = true;
    this.chosenOutcome = outcome;
    this.carriedBrianMesh.visible = false;
    this.dataDriveGroup.visible = false;
    this.goalBeaconMesh.visible = false;
    this.setCollapseLayerActive(false);
    this.skyway.restoreBridgeAndTraffic();
    this.phase = 'complete';
    const stats: Mission6CompleteStats = {
      elapsedSeconds: Math.max(1, Math.round(this.elapsedSeconds)),
      parries: this.parriesCount,
      choice: outcome,
    };
    this.completeStats = stats;
    this.callbacks.onMissionComplete(stats);
  }

  // --- External hooks called by PhonixEngine ---

  public isSafetyNetDisabled(): boolean {
    return this.phase === 'phase3_collapse' || this.phase === 'spare_sprint';
  }

  public getGroundHeight(x: number, z: number): number {
    // Always return real world terrain height so bay falls actually reach the water
    // and the West Headland toll plaza finish is grounded at real elevation.
    // The real Skyway Bridge deck colliders and thick temporary collapse chunks handle all elevated surfaces.
    return getTerrainHeight(x, z);
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'intro_reaction' ||
      this.phase === 'sync_cutscene' ||
      this.phase === 'brians_fall' ||
      this.phase === 'choice_moment' ||
      this.phase === 'spare_ending' ||
      this.phase === 'absorb_ending' ||
      this.phase === 'complete'
    );
  }

  public isPhase1EmberReady(): boolean {
    return this.phase === 'phase1_too_fast' && this.callbacks.isEmberFull();
  }

  public isFrozenWorldActive(): boolean {
    return this.syncDone && this.phase !== 'spare_ending' && this.phase !== 'absorb_ending' && this.phase !== 'complete';
  }

  public getBrianPosition(): THREE.Vector3 {
    return this.brianPos;
  }

  public recordFlameDashTrail(pos: THREE.Vector3): void {
    // Pool a hanging fire line that Brian avoids in the Frozen Duel
    for (let i = 0; i < this.fireTrailSlots.length; i++) {
      const s = this.fireTrailSlots[i];
      if (s.life <= 0) {
        s.pos.copy(pos);
        s.mesh.position.set(pos.x, pos.y + 0.15, pos.z);
        s.mesh.rotation.z = this.player.facingYaw;
        s.mat.opacity = 0.72;
        s.mesh.visible = true;
        s.life = 5.5;
        return;
      }
    }
  }

  public recordSungazeLightLine(start: THREE.Vector3, end: THREE.Vector3): void {
    if (!this.isFrozenWorldActive()) return;
    for (let i = 0; i < this.lightLineSlots.length; i++) {
      const s = this.lightLineSlots[i];
      if (s.life <= 0) {
        _tmpV1.subVectors(end, start);
        const len = Math.max(0.5, _tmpV1.length());
        s.mesh.scale.set(1, len, 1);
        s.mesh.position.copy(start).addScaledVector(_tmpV1, 0.5);
        s.mesh.quaternion.setFromUnitVectors(_UP, _tmpV1.normalize());
        s.mat.opacity = 0.75;
        s.mesh.visible = true;
        s.life = 6.0;
        return;
      }
    }
  }

  public handlePlayerImpact(pos: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.phase === 'phase1_too_fast') {
      // Cannot be damaged in Phase 1
      this.showAlert('TOO FAST — FILL YOUR GAUGE & IGNITE!', 1.3);
      return false;
    }
    if (this.phase !== 'phase2_duel' && this.phase !== 'phase3_collapse') return false;
    if (pos.distanceTo(this.brianPos) > radius + 1.8) return false;

    this.applyBossDamage(damage);
    return true;
  }

  public handleSungazeHit(
    form: 'pinpoint' | 'sunbeam' | 'daybreak',
    hitPoint: THREE.Vector3,
    start: THREE.Vector3,
    dt: number,
  ): boolean {
    this.recordSungazeLightLine(start, hitPoint);
    if (this.phase === 'phase1_too_fast') return false;
    if (this.phase !== 'phase2_duel' && this.phase !== 'phase3_collapse') return false;
    if (hitPoint.distanceTo(this.brianPos) > 2.6) return false;

    if (form === 'sunbeam') {
      this.sungazeHoldOnBrianSec += dt;
      if (this.sungazeHoldOnBrianSec >= BALANCE.mission6PartB.sungazeDodgeHoldSec) {
        // Brian dodges a beam held on him for > 1 second
        this.sungazeHoldOnBrianSec = 0;
        this.dashBrianSideways();
        this.showAlert('TEMPO DODGED THE BEAM!', 1.2);
        return false;
      }
      // Brief stun only — cannot break his guard
      this.brianStaggerTimer = Math.max(this.brianStaggerTimer, BALANCE.mission6PartB.sunbeamBriefStunSec * 0.45);
      this.applyBossDamage(18 * dt);
      return true;
    }
    if (form === 'pinpoint') {
      this.applyBossDamage(14);
      return true;
    }
    return false;
  }

  public tryCounterPhoenixCry(): boolean {
    if (!this.counterActivated || this.activeCounterDef?.counterKey !== 'brian_outrun_cone') {
      return false;
    }
    // Outruns cone and always arrives behind PHONIX
    _tmpV1.set(Math.sin(this.player.facingYaw), 0, Math.cos(this.player.facingYaw));
    this.brianPos.copy(this.player.position).addScaledVector(_tmpV1, -4.2);
    this.brianPos.y = this.player.position.y;
    this.brianGroup.position.copy(this.brianPos);
    this.spawnAfterImage(this.brianPos, 0.5);
    this.showAlert('TEMPO OUTRAN THE CONE — BEHIND YOU!', 1.6);
    return true;
  }

  public tryCounterFlashpoint(dest: THREE.Vector3): boolean {
    if (!this.counterActivated || this.activeCounterDef?.counterKey !== 'brian_wait_destination') {
      return false;
    }
    // Waits at teleport destination & counter-strikes
    this.brianPos.copy(dest).addScaledVector(this.bridgeRight, 2.2);
    this.brianGroup.position.copy(this.brianPos);
    this.spawnAfterImage(this.brianPos, 0.5);
    _tmpV1.copy(this.player.position).sub(this.brianPos).normalize();
    this.callbacks.onDamagePlayer(BALANCE.mission6PartB.phase2AttackDamage * this.bossDamageMult, _tmpV1);
    this.showAlert('TEMPO WAS WAITING AT YOUR BLINK!', 1.6);
    return true;
  }

  public isImmuneToEmberLink(): boolean {
    return this.counterActivated && this.activeCounterDef?.counterKey === 'brian_too_fast_link';
  }

  public applyBossDamage(amount: number): void {
    if (this.phase !== 'phase2_duel' && this.phase !== 'phase3_collapse') return;
    if (amount <= 0) return;
    const effective = this.brianGuardActive ? amount * 0.35 : amount;
    this.bossHealth = Math.max(0, this.bossHealth - effective);
    this.brianHitFlash = 0.14;
    this.particles.emitBurst(this.brianPos.clone().add(_UP), 8, 0xfacc15, 6, 0.3, 0.8, 0.7);

    if (this.phase === 'phase2_duel' && this.bossHealth <= this.bossMaxHealth * BALANCE.mission6PartB.counterHealthRatio) {
      this.enterPhase3();
    } else if (this.bossHealth <= 0) {
      this.enterBriansFall();
    }
  }

  public advanceDialogue(): void {
    if (this.dialogueQueue.length > 0) {
      this.showDialogueLine(this.dialogueQueue.shift()!);
      return;
    }
    this.activeDialogue = null;
    if (this.phase === 'intro_reaction') {
      this.phase = 'phase1_too_fast';
    } else if (this.phase === 'sync_cutscene') {
      this.phase = 'phase2_duel';
    } else if (this.phase === 'brians_fall') {
      this.enterChoiceMoment();
    } else if (this.phase === 'spare_ending') {
      this.finishMission('spared');
    } else if (this.phase === 'absorb_ending') {
      this.finishMission('absorbed');
    }
  }

  private enqueueDialogue(lines: DialogueScriptLine[]): void {
    this.dialogueQueue.push(...lines);
    if (!this.activeDialogue && this.dialogueQueue.length > 0) {
      this.showDialogueLine(this.dialogueQueue.shift()!);
    }
  }

  private showDialogueLine(line: DialogueScriptLine): void {
    this.activeDialogue = toDialogueLineState(line);
  }

  private showAlert(text: string, sec: number): void {
    this.alertText = text;
    this.alertTimer = sec;
  }

  private showHazard(text: string, sec: number): void {
    this.bridgeHazardText = text;
    this.bridgeHazardTimer = sec;
  }

  private dashBrianSideways(): void {
    const dir = Math.random() > 0.5 ? 1 : -1;
    this.spawnAfterImage(this.brianPos, 0.45);
    this.brianPos.addScaledVector(this.bridgeRight, dir * 8.5);
    this.brianGroup.position.copy(this.brianPos);
    this.sound.playEmilyTeleport();
  }

  private spawnAfterImage(pos: THREE.Vector3, maxLife: number): void {
    for (let i = 0; i < this.afterImages.length; i++) {
      const slot = this.afterImages[i];
      if (slot.life <= 0) {
        slot.mesh.position.copy(pos);
        slot.mesh.rotation.y = this.brianYaw;
        slot.maxLife = maxLife;
        slot.life = maxLife;
        slot.mat.opacity = 0.62;
        slot.mesh.visible = true;
        return;
      }
    }
  }

  public update(dt: number, keyEHeld: boolean, keyQHeld: boolean): void {
    this.animTime += dt;
    this.phaseTimer += dt;
    if (this.phase !== 'complete') {
      this.elapsedSeconds += dt;
    }
    if (this.alertTimer > 0) this.alertTimer = Math.max(0, this.alertTimer - dt);
    if (this.bridgeHazardTimer > 0) this.bridgeHazardTimer = Math.max(0, this.bridgeHazardTimer - dt);
    if (this.counterHintTimer > 0) this.counterHintTimer = Math.max(0, this.counterHintTimer - dt);
    if (this.flashIntensity > 0) this.flashIntensity = Math.max(0, this.flashIntensity - dt * 1.4);
    if (this.p1DodgeCooldown > 0) this.p1DodgeCooldown = Math.max(0, this.p1DodgeCooldown - dt);
    if (this.brianStaggerTimer > 0) this.brianStaggerTimer = Math.max(0, this.brianStaggerTimer - dt);
    if (this.brianHitFlash > 0) {
      this.brianHitFlash = Math.max(0, this.brianHitFlash - dt);
      this.brianBodyMat.emissiveIntensity = 2.6;
    } else if (this.phase === 'phase3_collapse') {
      // Flickering yellow glow as Brian slows in Phase 3
      const flick = Math.sin(this.animTime * 22) > 0.35 ? 0.95 : 0.25;
      this.brianBodyMat.emissiveIntensity = flick;
      this.brianGlowMat.opacity = flick * 0.45;
    } else {
      this.brianBodyMat.emissiveIntensity = 0.75;
      this.brianGlowMat.opacity = 0.55;
    }

    // Heartbeat audio in frozen world
    if (this.isFrozenWorldActive()) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = BALANCE.mission6PartB.syncHeartbeatIntervalSec;
        this.sound.playHeartbeat();
      }
    }

    // Decay pooled after-images, fire trails, sungaze light lines
    for (let i = 0; i < this.afterImages.length; i++) {
      const s = this.afterImages[i];
      if (s.life > 0) {
        s.life -= dt;
        if (s.life <= 0) {
          s.mesh.visible = false;
        } else {
          s.mat.opacity = 0.58 * (s.life / s.maxLife);
        }
      }
    }
    for (let i = 0; i < this.fireTrailSlots.length; i++) {
      const f = this.fireTrailSlots[i];
      if (f.life > 0) {
        f.life -= dt;
        if (f.life <= 0) f.mesh.visible = false;
        else f.mat.opacity = Math.min(0.7, f.life * 0.25);
      }
    }
    for (let i = 0; i < this.lightLineSlots.length; i++) {
      const l = this.lightLineSlots[i];
      if (l.life > 0) {
        l.life -= dt;
        if (l.life <= 0) l.mesh.visible = false;
        else l.mat.opacity = Math.min(0.75, l.life * 0.25);
      }
    }

    // Cuttable suspension cable falling debris physics
    for (const c of this.cables) {
      if (c.cut && c.debrisMesh.position.y > this.bridgeBaseY - 4) {
        c.fallVel += 26 * dt;
        c.debrisMesh.position.y -= c.fallVel * dt;
        c.debrisMesh.rotation.x += dt * 1.4;
        if (!c.hitChecked && c.debrisMesh.position.distanceTo(this.brianPos) < 5.5) {
          c.hitChecked = true;
          this.applyBossDamage(BALANCE.mission6PartB.phase2CableDropDamage);
          this.brianStaggerTimer = 2.0;
          this.sound.playHeavyChunkHit();
          this.callbacks.onShakeCamera(0.65);
          this.particles.emitBurst(this.brianPos, 24, 0xfacc15, 11, 0.7, 1.8, 1.4);
          this.showAlert('DIRECT HIT! DEBRIS CRUSHED TEMPO!', 2.2);
        }
      }
    }

    // Active kicked fireballs
    for (const fb of this.fireballs) {
      if (!fb.active) continue;
      fb.life -= dt;
      fb.pos.addScaledVector(fb.vel, dt);
      fb.mesh.position.copy(fb.pos);
      if (fb.pos.distanceTo(this.player.position) < 2.2) {
        fb.active = false;
        fb.mesh.visible = false;
        _tmpV1.copy(fb.vel).normalize();
        this.callbacks.onDamagePlayer(BALANCE.mission6PartB.phase2FireballDamage * this.bossDamageMult, _tmpV1);
        this.particles.emitBurst(fb.pos, 22, 0xf97316, 11, 0.6, 2.0, 1.5);
        this.sound.playExplosionAt(fb.pos.distanceTo(this.player.position), 'medium', fb.pos);
        this.callbacks.onShakeCamera(0.45);
      } else if (fb.life <= 0) {
        fb.active = false;
        fb.mesh.visible = false;
      }
    }

    // Spray column fade after bridge bay crash
    if (this.sprayColumn.visible) {
      this.sprayColumn.position.y += dt * 6;
      this.sprayMat.opacity = Math.max(0, this.sprayMat.opacity - dt * 0.22);
      if (this.sprayMat.opacity <= 0.01) this.sprayColumn.visible = false;
    }

    // Bay-fall checkpoint respawn during Phase 3 / Spare Sprint (safety net intentionally disabled!)
    if (
      (this.phase === 'phase3_collapse' || this.phase === 'spare_sprint') &&
      this.player.position.y < WATER_SURFACE_Y + 0.5
    ) {
      this.sound.playBaySplash();
      this.callbacks.onShakeCamera(0.45);
      if (this.phase === 'spare_sprint') {
        this.showAlert('FELL IN THE BAY — RETRYING SPRINT!', 1.8);
        this.startSpareSprint();
      } else {
        const respawnSeg = this.deckSegments[Math.floor(this.deckSegments.length * 0.5)];
        this.player.teleportTo(
          respawnSeg.basePos.x,
          respawnSeg.basePos.y - respawnSeg.dropOffset + 2.8,
          respawnSeg.basePos.z,
          respawnSeg.yaw,
        );
        this.showAlert('FELL IN THE BAY — RESPAWNED AT LAST CHECKPOINT', 2.0);
      }
    }

    // Update temporary collapse deck chunks & instanced props
    this.updateBridgeDeck(dt);
    this.updateInstancedProps(dt);

    // Phase-specific logic
    if (this.phase === 'phase1_too_fast') {
      this.updatePhase1(dt);
    } else if (this.phase === 'phase2_duel' || this.phase === 'phase3_collapse') {
      this.updatePhase2And3(dt, this.phase === 'phase3_collapse');
    } else if (this.phase === 'choice_moment') {
      this.updateChoiceMoment(dt, keyEHeld, keyQHeld);
    } else if (this.phase === 'spare_sprint') {
      this.updateSpareSprint(dt);
    } else if (this.phase === 'absorb_ending') {
      this.updateAbsorbEnding(dt);
    }
  }

  private updatePhase1(dt: number): void {
    this.p1Timer += dt;
    // Hale 45s failsafe so the player can never get stuck
    if (!this.p1FailsafeTriggered && this.p1Timer >= BALANCE.mission6PartB.phase1FailsafeSeconds) {
      this.p1FailsafeTriggered = true;
      this.callbacks.onForceFillEmber();
      this.enqueueDialogue([MISSION6B_LINES.halePhase1Failsafe]);
    }

    if (this.p1TelegraphActive) {
      this.p1TelegraphTimer -= dt;
      this.telegraphMat.opacity = 0.85;
      if (this.p1TelegraphTimer <= 0) {
        this.p1TelegraphActive = false;
        this.telegraphMesh.visible = false;
        // Strike across the flashed line!
        this.spawnAfterImage(this.p1TelegraphStart, 0.5);
        _tmpV1.lerpVectors(this.p1TelegraphStart, this.p1TelegraphEnd, 0.5);
        this.spawnAfterImage(_tmpV1, 0.48);
        this.spawnAfterImage(this.p1TelegraphEnd, 0.45);
        this.sound.playEmilyTeleport();

        const distToPlayer = this.player.position.distanceTo(_tmpV1);
        if (distToPlayer < 6.0) {
          if (this.callbacks.isPlayerParrying()) {
            this.parriesCount++;
            this.callbacks.onParrySuccess();
            this.callbacks.onAddEmberFill(BALANCE.mission6PartB.phase1ParryEmberFill);
            this.brianStaggerTimer = BALANCE.mission6PartB.phase1ParryStaggerSec;
            this.brianGroup.visible = true;
            this.brianGroup.position.copy(_tmpV1);
            this.particles.emitBurst(_tmpV1, 18, 0xfacc15, 9, 0.45, 1.5, 1.1);
            this.showAlert('PARRIED! EMBER SURGED', 1.2);
          } else if (this.player.isDashing() || this.player.isWingRolling()) {
            if (this.p1DodgeCooldown <= 0) {
              this.p1DodgeCooldown = 0.6;
              this.callbacks.onAddEmberFill(BALANCE.mission6PartB.phase1DodgeEmberFill);
              this.showAlert('DODGED! EMBER SURGED', 1.1);
            }
          } else {
            _tmpV2.copy(this.p1TelegraphEnd).sub(this.p1TelegraphStart).normalize();
            this.callbacks.onDamagePlayer(
              BALANCE.mission6PartB.phase1AmbushDamage * this.bossDamageMult,
              _tmpV2,
            );
            this.callbacks.onShakeCamera(0.4);
          }
        }
        this.p1DashCooldown = THREE.MathUtils.lerp(
          BALANCE.mission6PartB.phase1DashCooldownMinSec,
          BALANCE.mission6PartB.phase1DashCooldownMaxSec,
          Math.random(),
        );
      }
      return;
    }

    if (this.brianStaggerTimer <= 0) {
      this.brianGroup.visible = false;
    }

    this.p1DashCooldown -= dt;
    if (this.p1DashCooldown <= 0) {
      const ang = Math.random() * Math.PI * 2;
      _tmpV1.set(Math.cos(ang), 0, Math.sin(ang));
      this.p1TelegraphStart.copy(this.player.position).addScaledVector(_tmpV1, -13);
      this.p1TelegraphEnd.copy(this.player.position).addScaledVector(_tmpV1, 13);
      this.p1TelegraphStart.y = this.player.position.y + 0.4;
      this.p1TelegraphEnd.y = this.player.position.y + 0.4;
      _tmpV2.subVectors(this.p1TelegraphEnd, this.p1TelegraphStart);
      this.telegraphMesh.scale.set(1, _tmpV2.length(), 1);
      this.telegraphMesh.position.lerpVectors(this.p1TelegraphStart, this.p1TelegraphEnd, 0.5);
      this.telegraphMesh.quaternion.setFromUnitVectors(_UP, _tmpV2.normalize());
      this.telegraphMesh.visible = true;
      this.p1TelegraphTimer = BALANCE.mission6PartB.phase1TelegraphSeconds;
      this.p1TelegraphActive = true;
      this.sound.playClockTick();
    }
  }

  private updatePhase2And3(dt: number, isPhase3: boolean): void {
    this.brianBreathPhase += dt * (isPhase3 ? 5.2 : 2.2);
    this.brianGroup.visible = true;
    this.brianGroup.position.copy(this.brianPos);
    this.brianGroup.position.y += isPhase3 ? Math.sin(this.brianBreathPhase) * 0.08 : 0;
    this.brianGroup.lookAt(this.player.position.x, this.brianPos.y, this.player.position.z);
    this.brianYaw = this.brianGroup.rotation.y;

    // Periodic deck tremor hazard every 20s in Phase 2 (real bridge stays intact until Phase 3)
    if (!isPhase3) {
      this.deckDropTimer -= dt;
      if (this.deckDropTimer <= 0) {
        this.deckDropTimer = BALANCE.mission6PartB.phase2DeckDropIntervalSec;
        this.deckDropCount++;
        this.sound.playDrakeRumble();
        this.callbacks.onShakeCamera(0.55);
        this.showHazard('BRIDGE TREMORING — STRUCTURAL INTEGRITY FAILING!', 2.6);
      }
    }

    if (this.brianStaggerTimer > 0) return;

    // Move Brian around player while steering clear of Flame Dash fire trails
    _tmpV1.copy(this.player.position).sub(this.brianPos);
    const dist = _tmpV1.length();
    if (dist > 0.1) _tmpV1.normalize();
    _tmpV3.copy(_tmpV1);
    if (isPhase3) {
      // Runs in desperate circles to exhaust PHONIX
      _tmpV3.cross(_UP).normalize();
      if (dist > 14) _tmpV3.addScaledVector(_tmpV1, 0.85).normalize();
    } else if (dist < 4.5) {
      _tmpV3.multiplyScalar(-0.4);
    }
    // Avoid hanging Flame Dash fire lines
    for (let i = 0; i < this.fireTrailSlots.length; i++) {
      const f = this.fireTrailSlots[i];
      if (f.life <= 0) continue;
      if (this.brianPos.distanceTo(f.pos) < BALANCE.mission6PartB.fireTrailAvoidRadius) {
        _tmpV2.copy(this.brianPos).sub(f.pos).normalize();
        _tmpV3.addScaledVector(_tmpV2, 1.8).normalize();
      }
    }
    const moveSpeed = isPhase3 ? 12.5 : 15.0;
    this.brianPos.addScaledVector(_tmpV3, moveSpeed * dt);
    if (isPhase3) {
      this.brianPos.y = THREE.MathUtils.lerp(this.brianPos.y, this.player.position.y, dt * 1.8);
    } else {
      this.brianPos.y = this.getGroundHeight(this.brianPos.x, this.brianPos.z) + 0.15;
    }

    this.afterImageSpawnTimer -= dt;
    if (this.afterImageSpawnTimer <= 0) {
      this.afterImageSpawnTimer = isPhase3 ? 0.22 : 0.11;
      this.spawnAfterImage(this.brianPos, isPhase3 ? 0.24 : 0.48);
    }

    // Kicked frozen fireballs
    this.fireballCooldown -= dt;
    if (this.fireballCooldown <= 0) {
      this.fireballCooldown = isPhase3 ? 2.6 : 3.8;
      this.spawnKickedFireball();
    }

    // Pushed frozen car attack
    this.carPushCooldown -= dt;
    if (this.carPushCooldown <= 0 && dist < 18) {
      this.carPushCooldown = isPhase3 ? 3.5 : 5.2;
      this.pushNearestFrozenCar();
    }

    // Melee rush strike
    this.p2AttackTimer -= dt;
    if (this.p2AttackTimer <= 0 && dist < 6.0) {
      this.p2AttackTimer = isPhase3
        ? BALANCE.mission6PartB.phase3AttackIntervalSec
        : BALANCE.mission6PartB.phase2AttackIntervalSec;
      if (this.callbacks.isPlayerParrying()) {
        this.parriesCount++;
        this.callbacks.onParrySuccess();
        this.brianStaggerTimer = 0.85;
        this.showAlert('PARRIED TEMPO!', 1.2);
      } else {
        this.callbacks.onDamagePlayer(
          (isPhase3 ? BALANCE.mission6PartB.phase3AttackDamage : BALANCE.mission6PartB.phase2AttackDamage) *
            this.bossDamageMult,
          _tmpV1,
        );
        this.callbacks.onShakeCamera(0.32);
      }
    }
  }

  private spawnKickedFireball(): void {
    for (const fb of this.fireballs) {
      if (!fb.active) {
        fb.active = true;
        fb.life = 4.5;
        fb.pos.copy(this.brianPos).add(new THREE.Vector3(0, 1.4, 0));
        fb.vel
          .copy(this.player.position)
          .add(new THREE.Vector3(0, 1.0, 0))
          .sub(fb.pos)
          .normalize()
          .multiplyScalar(BALANCE.mission6PartB.phase2FireballSpeed);
        fb.mesh.position.copy(fb.pos);
        fb.mesh.visible = true;
        this.sound.playFireCast();
        return;
      }
    }
  }

  private pushNearestFrozenCar(): void {
    if (
      this.skyway.pushNearestFrozenVehicle(
        this.brianPos,
        this.player.position,
        22,
      )
    ) {
      this.sound.playHeavyChunkHit();
    }
  }

  private updateChoiceMoment(dt: number, keyEHeld: boolean, keyQHeld: boolean): void {
    const holdDur = BALANCE.choiceMoment.holdSeconds;
    if (keyEHeld && !keyQHeld) {
      this.choiceSpareHold = Math.min(1, this.choiceSpareHold + dt / holdDur);
      this.choiceAbsorbHold = Math.max(0, this.choiceAbsorbHold - dt * 2.5);
      if (this.choiceSpareHold >= 1) {
        this.chosenOutcome = 'spared';
        this.callbacks.onChoiceMade(
          'brian',
          'spared',
          'unseen',
          BALANCE.choiceMoment.witnessWeights.unseen,
        );
        this.startSpareSprint();
      }
    } else if (keyQHeld && !keyEHeld) {
      this.choiceAbsorbHold = Math.min(1, this.choiceAbsorbHold + dt / holdDur);
      this.choiceSpareHold = Math.max(0, this.choiceSpareHold - dt * 2.5);
      if (this.choiceAbsorbHold >= 1) {
        this.chosenOutcome = 'absorbed';
        this.callbacks.onChoiceMade(
          'brian',
          'absorbed',
          'unseen',
          BALANCE.choiceMoment.witnessWeights.unseen,
        );
        this.phase = 'absorb_ending';
        this.phaseTimer = 0;
        this.brianGroup.visible = false;
        this.statueLightGroup.visible = true;
        this.statueLightGroup.position.copy(this.brianPos);
        this.triggerBridgeBayCrash();
        this.enqueueDialogue([MISSION6B_LINES.brianAbsorbEnding]);
      }
    } else {
      // Releasing early cancels progress so the player can change their mind
      this.choiceSpareHold = Math.max(0, this.choiceSpareHold - dt * 2.2);
      this.choiceAbsorbHold = Math.max(0, this.choiceAbsorbHold - dt * 2.2);
    }
  }

  private updateSpareSprint(dt: number): void {
    this.carriedBrianMesh.position.copy(this.player.position).add(new THREE.Vector3(0.45, 1.45, 0));
    this.carriedBrianMesh.rotation.y = this.player.facingYaw;

    this.spareSprintRemaining = Math.max(0, this.spareSprintRemaining - dt);
    if (this.goalBeaconMesh.visible) {
      const pulse = 1.0 + Math.sin(this.animTime * 6.0) * 0.14;
      this.goalBeaconMesh.scale.set(pulse, pulse, 1);
    }
    if (
      Math.hypot(
        this.player.position.x - this.sprintGoalPos.x,
        this.player.position.z - this.sprintGoalPos.z,
      ) < BALANCE.mission6PartB.spareSprintGoalRadius
    ) {
      this.goalBeaconMesh.visible = false;
      this.carriedBrianMesh.visible = false;
      this.brianGroup.visible = true;
      this.brianPos.copy(this.player.position).addScaledVector(this.bridgeForward, 3.0);
      this.brianGroup.position.copy(this.brianPos);
      this.dataDriveGroup.visible = true;
      this.dataDriveGroup.position.copy(this.brianPos).add(new THREE.Vector3(0, 1.6, 0));
      this.triggerBridgeBayCrash();
      this.phase = 'spare_ending';
      this.phaseTimer = 0;
      this.enqueueDialogue([MISSION6B_LINES.brianSpareEnding]);
      return;
    }

    if (this.spareSprintRemaining <= 0) {
      // Generous checkpoint: restart ONLY the sprint, keeping Spare locked
      this.showAlert('TOO SLOW — RETRYING SPRINT!', 1.8);
      this.startSpareSprint();
    }
  }

  private updateAbsorbEnding(dt: number): void {
    this.statueLightMat.opacity = Math.max(0, 1 - this.phaseTimer * 0.35);
    const t = Math.min(1, this.phaseTimer / 2.2);
    for (let i = 0; i < this.darkRedSparks.length; i++) {
      const s = this.darkRedSparks[i];
      s.visible = true;
      const frac = Math.min(1, Math.max(0, t * 1.4 - i * 0.04));
      s.position.lerpVectors(this.brianPos, this.player.position, frac);
      s.position.y += 1.2 + Math.sin(frac * Math.PI) * (1.8 + (i % 3) * 0.6);
    }
    this.dataDriveGroup.visible = true;
    this.dataDriveGroup.position.lerpVectors(
      this.brianPos.clone().add(new THREE.Vector3(0, 2.2, 0)),
      this.player.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
      Math.min(1, this.phaseTimer / 2.4),
    );
    this.dataDriveGroup.rotation.y += dt * 2.5;
  }

  private updateBridgeDeck(dt: number): void {
    const collapseActive = this.collapseCollidersActive;
    const deckThick = BALANCE.mission6PartB.deckChunkColliderThickness;
    for (let i = 0; i < this.deckSegments.length; i++) {
      const seg = this.deckSegments[i];
      if (collapseActive) {
        seg.dropOffset = THREE.MathUtils.lerp(
          seg.dropOffset,
          seg.targetDrop + 2.2 + Math.sin(this.animTime * 0.55 + seg.floatPhase) * 2.4,
          dt * 0.85,
        );
        seg.tiltZ = THREE.MathUtils.lerp(seg.tiltZ, Math.sin(seg.floatPhase) * 0.08, dt * 0.7);
      } else {
        seg.dropOffset = THREE.MathUtils.lerp(seg.dropOffset, 0, dt * 1.4);
      }

      const cy = seg.basePos.y - seg.dropOffset;
      _tmpV1.set(seg.basePos.x, cy, seg.basePos.z);
      _tmpEuler.set(0, seg.yaw, seg.tiltZ);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(1, 1, 1);
      _tmpMat4.compose(_tmpV1, _tmpQuat, _tmpScale);
      this.deckChunksInst.setMatrixAt(i, _tmpMat4);

      if (collapseActive) {
        this.collision.updateOrientedBox(
          seg.colliderId,
          seg.basePos.x,
          cy - deckThick * 0.5,
          seg.basePos.z,
          DECK_CHUNK_HALF_W,
          deckThick,
          DECK_CHUNK_HALF_D,
          seg.yaw,
        );
      }
    }
    this.deckChunksInst.instanceMatrix.needsUpdate = true;
  }

  private updateInstancedProps(_dt: number): void {
    const collapseActive = this.collapseCollidersActive;
    const debThick = BALANCE.mission6PartB.debrisChunkColliderThickness;
    // Temporary concrete debris chunks (>= 2.0u thick oriented box colliders)
    for (let i = 0; i < this.debrisPositions.length; i++) {
      const dp = this.debrisPositions[i];
      const sc = this.debrisScales[i];
      const bob = collapseActive ? Math.sin(this.animTime * 0.7 + i * 0.8) * 0.45 : 0;
      const cy = dp.y + bob;
      _tmpV1.set(dp.x, cy, dp.z);
      _tmpQuat.setFromEuler(this.debrisRotations[i]);
      _tmpMat4.compose(_tmpV1, _tmpQuat, sc);
      this.debrisInst.setMatrixAt(i, _tmpMat4);

      if (collapseActive) {
        this.collision.updateOrientedBox(
          this.debrisColliderIds[i],
          dp.x,
          cy - debThick * 0.5,
          dp.z,
          DEBRIS_CHUNK_BASE_W * 0.5 * sc.x,
          debThick,
          DEBRIS_CHUNK_BASE_D * 0.5 * sc.z,
          this.debrisRotations[i].y,
        );
      }
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;

    // Suspended golden sparks
    for (let i = 0; i < this.sparkBasePositions.length; i++) {
      const sp = this.sparkBasePositions[i];
      _tmpV1.set(sp.x, sp.y + Math.sin(this.animTime * 1.4 + i) * 0.28, sp.z);
      _tmpQuat.identity();
      _tmpScale.setScalar(this.isFrozenWorldActive() ? 1.25 : 0.75);
      _tmpMat4.compose(_tmpV1, _tmpQuat, _tmpScale);
      this.sparkInst.setMatrixAt(i, _tmpMat4);
    }
    this.sparkInst.instanceMatrix.needsUpdate = true;
  }

  public getCameraOverride(): CutsceneCameraOverride | null {
    if (this.phase === 'choice_moment') {
      _tmpV1.lerpVectors(this.player.position, this.brianPos, 0.5);
      this.camPos.copy(_tmpV1).addScaledVector(this.bridgeRight, 4.6);
      this.camPos.y += 2.2;
      this.camLook.copy(_tmpV1).add(new THREE.Vector3(0, 1.35, 0));
      return this.camOverride;
    }
    if (this.phase === 'sync_cutscene') {
      this.camPos.copy(this.brianPos).addScaledVector(this.bridgeForward, -5.5).addScaledVector(this.bridgeRight, 2.2);
      this.camPos.y += 1.9;
      this.camLook.copy(this.brianPos).add(new THREE.Vector3(0, 1.3, 0));
      return this.camOverride;
    }
    return null;
  }

  public getTelemetry(): MissionTelemetry {
    const choiceDef = getChoiceMomentDef('brian');
    const bossChoice: BossChoiceTelemetry | null =
      this.phase === 'choice_moment'
        ? {
            heroId: 'brian',
            bossLabel: choiceDef.bossLabel,
            powerName: 'Afterburn / Stopped Clock',
            spareHoldProgress: this.choiceSpareHold,
            absorbHoldProgress: this.choiceAbsorbHold,
            spareLabel: choiceDef.spareLabel,
            absorbLabel: choiceDef.absorbLabel,
            spareActionText: choiceDef.spareActionText,
            absorbActionText: choiceDef.absorbActionText,
            spareMode: 'hold_e',
            witnessLabel: choiceDef.witnessLabel,
            isLiveBroadcast: false,
          }
        : null;

    let objective: MissionObjectiveState | null = null;
    if (this.phase === 'phase1_too_fast') {
      objective = {
        title: 'Fill the Ember Gauge',
        detail: 'Parry (Q) or dodge (Shift / Wing Roll) Tempo, then Hold G to Ignite',
      };
    } else if (this.phase === 'phase2_duel') {
      objective = {
        title: 'Duel TEMPO in frozen time',
        detail: 'Cut cables (Pinpoint Z) or trap him with Flame Dash trails',
        targetPos: { x: this.brianPos.x, y: this.brianPos.y + 1.5, z: this.brianPos.z },
        distanceMeters: Math.round(this.player.position.distanceTo(this.brianPos)),
      };
    } else if (this.phase === 'phase3_collapse') {
      objective = {
        title: 'Finish TEMPO across the collapse',
        detail: 'Use flight & floating road chunks to catch him',
        targetPos: { x: this.brianPos.x, y: this.brianPos.y + 1.5, z: this.brianPos.z },
        distanceMeters: Math.round(this.player.position.distanceTo(this.brianPos)),
      };
    } else if (this.phase === 'spare_sprint') {
      objective = {
        title: 'Reach solid ground!',
        detail: 'Carry Brian off the Skyway Bridge before time snaps back',
        targetPos: { x: this.sprintGoalPos.x, y: this.sprintGoalPos.y + 2, z: this.sprintGoalPos.z },
        distanceMeters: Math.round(this.player.position.distanceTo(this.sprintGoalPos)),
      };
    }

    return {
      mode: 'mission6_part_b',
      cutsceneActive: this.isInputBlocked() && this.phase !== 'choice_moment' && this.phase !== 'complete',
      activeDialogue: this.activeDialogue,
      objective,
      interactionPrompt: null,
      holdInteractProgress: null,
      guardsNeutralized: 0,
      totalGuards: 0,
      doorsBreached: 0,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      partAComplete: true,
      missionComplete: this.phase === 'complete',
      hasKeycard: false,
      flightEnabled: true,
      slowMoActive: this.isFrozenWorldActive(),
      timeFrozen: this.isFrozenWorldActive(),
      yellowTintStrength: Number(this.yellowTintStrength.toFixed(2)),
      shardDamageFlash: this.flashIntensity * 0.45,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver: false,
      fadeOutAlpha: 0,
      partLabel: 'Mission 6 · TEMPO (Part B)',
      altitudeMeters: Math.round(this.player.position.y),
      flightLockedReason: null,
      bossBar:
        this.phase !== 'complete' &&
        this.phase !== 'choice_moment' &&
        this.phase !== 'spare_sprint' &&
        this.phase !== 'spare_ending' &&
        this.phase !== 'absorb_ending'
          ? {
              label: 'TEMPO',
              health: Math.ceil(this.bossHealth),
              maxHealth: this.bossMaxHealth,
              phaseText:
                this.phase === 'phase1_too_fast'
                  ? 'PHASE 1 · TOO FAST'
                  : this.phase === 'phase3_collapse'
                    ? 'PHASE 3 · THE COLLAPSE'
                    : 'PHASE 2 · FROZEN DUEL',
            }
          : null,
      bossChoice,
      missionAlert: this.alertTimer > 0 ? this.alertText : null,
      counterPhaseHint:
        this.counterHintTimer > 0 && this.activeCounterDef
          ? this.activeCounterDef.hintText
          : null,
      bossReactionLine:
        this.phase === 'intro_reaction' ? this.reactionLineText : null,
      mission6Stats: this.completeStats ?? undefined,
      showIgnitePrompt: this.isPhase1EmberReady(),
      spareSprintTimer:
        this.phase === 'spare_sprint'
          ? {
              remaining: Number(this.spareSprintRemaining.toFixed(2)),
              max: BALANCE.mission6PartB.spareSprintDurationSec,
            }
          : null,
      bridgeHazardText: this.bridgeHazardTimer > 0 ? this.bridgeHazardText : null,
    };
  }

  public dispose(): void {
    this.setCollapseLayerActive(false);
    this.sungaze.clearTargetsByPrefix('m6b_cable_');
    this.callbacks.onEndSyncFlare();
    this.sound.setMuffled(false);
    this.skyway.restoreBridgeAndTraffic();
    if (this.root.parent) this.root.parent.remove(this.root);

    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
  }
}
