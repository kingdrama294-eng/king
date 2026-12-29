import * as THREE from 'three';
import { BeatMusicEngine } from '../audio/BeatMusicEngine';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import { BALANCE } from '../config/BalanceConfig';
import {
  BossChoiceTelemetry,
  BossOrderEntry,
  ChoiceWitnessType,
  DialogueLineState,
  Mission3CompleteStats,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from '../world/DynamicObjectManager';
import {
  getBossDifficultyScale,
  getLastBossDefeated,
} from './BossOrderSystem';
import {
  BossCounterDef,
  CHOICE_MOMENT_DEFS,
  getBossCounterDef,
  getBossReactionLine,
} from './BossReactionsContent';
import {
  MISSION3_PARTB_DEFEAT_LINES,
  MISSION3_PARTB_SPARE_LINES,
} from './DialogueData';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import {
  ARENA_CENTER_X,
  ARENA_CENTER_Z,
  ARENA_WORLD_BOUNDS,
  ArenaLayout,
  buildMeridianArena,
} from './MeridianArenaBuilder';
import { HeroChoiceOutcome, StoryCheckpointId } from './StorySave';
import { SoundCoverBox, VisibleSoundSystem } from './VisibleSoundSystem';

export type Mission3PartBPhase =
  | 'phase1'
  | 'phase2'
  | 'phase3_charge'
  | 'phase3_blast'
  | 'phase3_exhausted'
  | 'defeat_dialogue'
  | 'choice'
  | 'spare_outcome'
  | 'absorb_outcome'
  | 'complete';

export interface Mission3PartBCallbacks {
  onShakeCamera: (amount: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onCheckpointReached?: (checkpoint: StoryCheckpointId) => void;
  onChoiceMade?: (
    heroId: 'drake',
    outcome: HeroChoiceOutcome,
    witnessType?: ChoiceWitnessType,
    witnessWeight?: number,
  ) => void;
  onMissionComplete?: (stats: Mission3CompleteStats) => void;
}

interface RigSupportNode {
  id: string;
  mesh: THREE.Mesh;
  beam: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  basePos: THREE.Vector3;
  hp: number;
  dropped: boolean;
  dropVel: number;
}

interface SwingingSpotlight {
  pivot: THREE.Group;
  head: THREE.Mesh;
  phase: number;
  speed: number;
  amp: number;
  hitCooldown: number;
}

interface FlameJetVisual {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  activeTimer: number;
  maxHeight: number;
}

const BOSS_BASE_MAX_HP = 900;
const CHOICE_HOLD_SEC = CHOICE_MOMENT_DEFS.drake.holdSeconds;

const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();

export class Mission3PartBController {
  public readonly root = new THREE.Group();
  public readonly soundSystem = new VisibleSoundSystem();
  public readonly beatMusic: BeatMusicEngine;
  public readonly layout: ArenaLayout;

  private readonly sound: SoundEffects;
  private readonly collisionWorld: CollisionWorld;
  private readonly dynamicObjects: DynamicObjectManager;
  private readonly particles: ParticleEffects;
  private readonly callbacks: Mission3PartBCallbacks;

  private phase: Mission3PartBPhase = 'phase1';
  private maxHp = BOSS_BASE_MAX_HP;
  private damageScale = 1.0;
  private bossHp = BOSS_BASE_MAX_HP;
  private lastBossOverride: BossOrderEntry | null | undefined = undefined;
  private bossReactionLine: string | null = null;
  private bossReactionTimer = 0;
  private activeCounterDef: BossCounterDef | null = null;
  private counterPhaseActive = false;
  private counterRingCooldown = 0;
  private counterRingActive = false;
  private counterRingRadius = 0;
  private counterRingHitPlayer = false;
  private counterRingMesh: THREE.Mesh | null = null;
  private lastNoteWaveMesh: THREE.Mesh | null = null;
  private lastNoteWaveRadius = 1.5;
  private elapsedSec = 0;
  private partAElapsedCarry = 0;
  private civiliansSavedCarry = 200;
  private civiliansHurtCarry = 0;

  private activeDialogue: DialogueLineState | null = null;
  private dialogueIdx = 0;
  private dialogueAudio: DialogueAudioAdapter | null = null;

  private alertBanner: string | null = null;
  private alertTimer = 0;
  private eqDrawTimer = 0;

  // Phase 1 directional scream state
  private screamsInSet = 0;
  private breathTimer = 0;
  private pendingScreamDir = new THREE.Vector3(0, 0, 1);
  private screamTelegraphTimer = 0;
  private warningConeMesh!: THREE.Mesh;
  private warningConeMat!: THREE.MeshBasicMaterial;
  private blastConeMesh!: THREE.Mesh;
  private blastConeMat!: THREE.MeshBasicMaterial;
  private blastConeTimer = 0;

  // Phase 2 rig & hazards
  private rigGroup = new THREE.Group();
  private rigSupports: RigSupportNode[] = [];
  private swingingSpots: SwingingSpotlight[] = [];
  private flameJets: FlameJetVisual[] = [];
  private scaffoldGroups: THREE.Group[] = [];
  private drakeStunTimer = 0;
  private drakeTargetPos = new THREE.Vector3();
  private drakeGlowMat!: THREE.MeshStandardMaterial;
  private defeatSpotLight!: THREE.SpotLight;
  private defeatSpotCone!: THREE.Mesh;
  private scorchMarkMesh!: THREE.Mesh;

  // Phase 3 cycle state
  private phase3Timer = 0;
  private phase3FacingYaw = 0;
  private phase3BlastFired = false;
  private stageDestructionLevel = 0;

  // Choice & outcome cinematic state
  private spareHoldProgress = 0;
  private absorbHoldProgress = 0;
  private chosenOutcome: HeroChoiceOutcome | null = null;
  private outcomeTimer = 0;
  private sparkOrb!: THREE.Mesh;
  private sparkOrbMat!: THREE.MeshBasicMaterial;
  private missionComplete = false;
  private completeStats: Mission3CompleteStats | null = null;
  private fadeOutAlpha = 0;
  private slowMoActive = false;
  private pendingDefeatSetup = false;

  private extraGeos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];

  constructor(
    scene: THREE.Scene,
    sound: SoundEffects,
    collisionWorld: CollisionWorld,
    dynamicObjects: DynamicObjectManager,
    particles: ParticleEffects,
    callbacks: Mission3PartBCallbacks,
  ) {
    this.sound = sound;
    this.collisionWorld = collisionWorld;
    this.dynamicObjects = dynamicObjects;
    this.particles = particles;
    this.callbacks = callbacks;

    this.beatMusic = new BeatMusicEngine(sound, 120);
    this.layout = buildMeridianArena(collisionWorld, dynamicObjects, this.soundSystem);
    this.root.add(this.layout.root, this.soundSystem.root);
    this.buildBattlefieldElements();
    scene.add(this.root);

    this.beatMusic.onBeat((beatIndex, isDownbeat) => {
      this.onBeatFired(beatIndex, isDownbeat);
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.extraGeos.push(g);
    return g;
  }
  private trackMat<T extends THREE.Material>(m: T): T {
    this.extraMats.push(m);
    return m;
  }

  private buildBattlefieldElements(): void {
    // Hide exterior plaza & evacuable civilians for Part B boss arena
    this.layout.exteriorGroup.visible = false;
    this.layout.interiorGroup.visible = true;
    this.layout.civBodyInst.visible = false;
    this.layout.civHeadInst.visible = false;
    for (const t of this.layout.towers) {
      t.destroyed = true;
      t.health = 0;
      t.coreMat.emissiveIntensity = 0.05;
      t.coreMat.color.setHex(0x1e293b);
      t.ringMat.color.setHex(0x334155);
      t.barrierMesh.visible = false;
    }

    // Grab Drake's primary body material for Phase 3 glow intensity
    this.layout.drakeShieldMesh.visible = false;
    this.layout.drakeGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (obj.material.emissive.getHex() === 0x38bdf8) {
          this.drakeGlowMat = obj.material;
        }
      }
    });

    const stageX = this.layout.stagePos.x;
    const stageZ = this.layout.stagePos.z;

    const trussMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x263449, metalness: 0.85, roughness: 0.26 }),
    );

    // 1. Scaffolding Towers flanking stage (tilt/collapse during Phase 3)
    for (const sx of [-18.5, 18.5]) {
      const sc = new THREE.Group();
      sc.position.set(stageX + sx, 0, stageZ + 1.5);
      const pGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 19, 0.45));
      for (const ox of [-1.4, 1.4]) {
        for (const oz of [-1.4, 1.4]) {
          const post = new THREE.Mesh(pGeo, trussMat);
          post.position.set(ox, 9.5, oz);
          sc.add(post);
        }
      }
      for (let y = 4; y <= 16; y += 4) {
        const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 0.28, 3.2)), trussMat);
        deck.position.y = y;
        sc.add(deck);
      }
      this.root.add(sc);
      this.scaffoldGroups.push(sc);
    }

    // 2. Extra destructible speaker stacks around battlefield floor
    const extraStacks = [
      { id: 'b-spk-1', x: -16, z: 2 },
      { id: 'b-spk-2', x: 16, z: 2 },
      { id: 'b-spk-3', x: -8, z: -12 },
      { id: 'b-spk-4', x: 8, z: -12 },
    ];
    for (const sp of extraStacks) {
      const wx = ARENA_CENTER_X + sp.x;
      const wz = ARENA_CENTER_Z + sp.z;
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.65, roughness: 0.38 }),
      );
      const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.0, 3.6, 2.2)), mat);
      m.position.set(wx, 1.8, wz);
      const trim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.6, 0.16, 2.3)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
      );
      trim.position.y = 1.0;
      m.add(trim);
      this.root.add(m);
      const cid = `m3b_${sp.id}`;
      this.collisionWorld.addBox({
        id: cid,
        minX: wx - 2.0,
        maxX: wx + 2.0,
        minY: 0,
        maxY: 3.6,
        minZ: wz - 1.1,
        maxZ: wz + 1.1,
        tag: 'arena_cover',
      });
      const cover: SoundCoverBox = {
        id: sp.id,
        minX: wx - 2.0,
        maxX: wx + 2.0,
        minY: 0,
        maxY: 3.6,
        minZ: wz - 1.1,
        maxZ: wz + 1.1,
        destructible: true,
        hp: 3,
        maxHp: 3,
        broken: false,
        mesh: m,
        colliderId: cid,
        onHit: (b) => {
          mat.color.setHex(b.hp === 2 ? 0x334155 : 0x7f1d1d);
        },
        onBreak: (b) => {
          m.visible = false;
          if (b.colliderId) this.collisionWorld.removeBox(b.colliderId);
        },
      };
      this.soundSystem.addCover(cover);
    }

    // 3. Huge Hanging Lighting Rig above stage (Phase 2 arena) with 4 punchable support nodes
    this.rigGroup.position.set(stageX, 16.2, stageZ + 7.5);
    const rigBeamCoords: [number, number, number][] = [
      [-12, 0, 0],
      [-4, 0, 2],
      [4, 0, 2],
      [12, 0, 0],
    ];
    rigBeamCoords.forEach(([ox, oy, oz], idx) => {
      const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 1.0, 1.4)), trussMat);
      beam.position.set(ox, oy, oz);
      this.rigGroup.add(beam);

      const nodeMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.8,
          roughness: 0.25,
        }),
      );
      const node = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(1.15, 0)), nodeMat);
      node.position.set(ox, oy + 1.4, oz);
      this.rigGroup.add(node);

      const cable = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 14, 6)), trussMat);
      cable.position.set(ox, oy + 8.4, oz);
      this.rigGroup.add(cable);

      this.rigSupports.push({
        id: `rig-sup-${idx}`,
        mesh: node,
        beam,
        mat: nodeMat,
        basePos: new THREE.Vector3(stageX + ox, 16.2 + oy, stageZ + 7.5 + oz),
        hp: 80,
        dropped: false,
        dropVel: 0,
      });
    });
    this.root.add(this.rigGroup);

    // 4. Swinging Spotlights on Chains (Phase 2 knockback hazard)
    const chainGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 12, 6));
    const canGeo = this.trackGeo(new THREE.CylinderGeometry(0.85, 1.25, 1.8, 12));
    const spotGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    const swingSpecs = [
      { x: -10, z: -12, speed: 1.65, amp: 0.72, phase: 0 },
      { x: 10, z: -12, speed: 1.55, amp: 0.72, phase: Math.PI },
      { x: -4, z: -2, speed: 1.85, amp: 0.68, phase: 1.1 },
      { x: 4, z: -2, speed: 1.75, amp: 0.68, phase: 4.2 },
    ];
    for (const s of swingSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(ARENA_CENTER_X + s.x, 22, ARENA_CENTER_Z + s.z);
      const chain = new THREE.Mesh(chainGeo, trussMat);
      chain.position.y = -6;
      const head = new THREE.Mesh(canGeo, spotGlowMat);
      head.position.y = -12;
      pivot.add(chain, head);
      pivot.visible = false;
      this.root.add(pivot);
      this.swingingSpots.push({
        pivot,
        head,
        phase: s.phase,
        speed: s.speed,
        amp: s.amp,
        hitCooldown: 0,
      });
    }

    // 5. Pyrotechnic Flame Jets around stage edge
    const jetGeo = this.trackGeo(new THREE.ConeGeometry(1.35, 1.0, 12, 1, true));
    jetGeo.translate(0, 0.5, 0);
    for (let i = 0; i < 6; i++) {
      const jx = stageX - 12.5 + i * 5.0;
      const jz = stageZ + 7.2;
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff6b00,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const mesh = new THREE.Mesh(jetGeo, mat);
      mesh.position.set(jx, 3.2, jz);
      mesh.visible = false;
      this.root.add(mesh);
      this.flameJets.push({
        mesh,
        mat,
        pos: new THREE.Vector3(jx, 3.2, jz),
        activeTimer: 0,
        maxHeight: 11.5,
      });
    }

    // 6. Ground Warning Cone (1-beat telegraph before directional scream)
    const warnGeo = this.trackGeo(new THREE.ConeGeometry(12, 34, 16, 1, true));
    warnGeo.translate(0, -17, 0);
    warnGeo.rotateX(Math.PI / 2);
    this.warningConeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.warningConeMesh = new THREE.Mesh(warnGeo, this.warningConeMat);
    this.warningConeMesh.visible = false;
    this.root.add(this.warningConeMesh);

    // 7. Actual Visible Sonic Blast Cone (for Phase 1 screams & Phase 3 Final Scream)
    const blastGeo = this.trackGeo(new THREE.ConeGeometry(1, 1, 20, 1, true));
    blastGeo.translate(0, -0.5, 0);
    blastGeo.rotateX(Math.PI / 2);
    this.blastConeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.blastConeMesh = new THREE.Mesh(blastGeo, this.blastConeMat);
    this.blastConeMesh.visible = false;
    this.root.add(this.blastConeMesh);

    // 8. Defeat Single Overhead Spotlight & Cone
    this.defeatSpotLight = new THREE.SpotLight(0xe0f2fe, 0, 50, Math.PI / 9, 0.55, 1.2);
    this.defeatSpotLight.position.set(stageX, 24, stageZ + 2.5);
    this.defeatSpotLight.target = this.layout.drakeGroup;
    this.root.add(this.defeatSpotLight);

    const dcGeo = this.trackGeo(new THREE.ConeGeometry(6.5, 22, 20, 1, true));
    const dcMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.defeatSpotCone = new THREE.Mesh(dcGeo, dcMat);
    this.defeatSpotCone.position.set(stageX, 14, stageZ + 2.5);
    this.defeatSpotCone.visible = false;
    this.root.add(this.defeatSpotCone);

    // 9. Scorch mark decal left if Drake is ABSORBED
    const scGeo = this.trackGeo(new THREE.CircleGeometry(2.6, 20));
    scGeo.rotateX(-Math.PI / 2);
    const scMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0a0505,
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.scorchMarkMesh = new THREE.Mesh(scGeo, scMat);
    this.scorchMarkMesh.position.set(stageX, 3.26, stageZ + 2.5);
    this.scorchMarkMesh.visible = false;
    this.root.add(this.scorchMarkMesh);

    // 10. Choice golden spark orb (for SPARE outcome)
    this.sparkOrbMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    this.sparkOrb = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.42, 12, 10)), this.sparkOrbMat);
    this.sparkOrb.visible = false;
    this.root.add(this.sparkOrb);

    // 11. Pooled floor shockwave ring for drake_sound_rings counter phase
    const cRingGeo = this.trackGeo(new THREE.RingGeometry(0.86, 1.0, 48));
    cRingGeo.rotateX(-Math.PI / 2);
    const cRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.counterRingMesh = new THREE.Mesh(cRingGeo, cRingMat);
    this.counterRingMesh.position.y = 0.35;
    this.counterRingMesh.visible = false;
    this.root.add(this.counterRingMesh);

    // 12. The Last Note slow-mo final wave ring
    const lnGeo = this.trackGeo(new THREE.TorusGeometry(1.0, 0.08, 12, 36));
    const lnMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.lastNoteWaveMesh = new THREE.Mesh(lnGeo, lnMat);
    this.lastNoteWaveMesh.visible = false;
    this.root.add(this.lastNoteWaveMesh);
  }

  public setLastBossOverride(override: BossOrderEntry | null | undefined): void {
    this.lastBossOverride = override;
  }

  public isAntiControlActive(): boolean {
    return (
      this.counterPhaseActive &&
      this.activeCounterDef?.counterKey === 'drake_anti_control' &&
      !this.isInputBlocked()
    );
  }

  public jumpToChoiceMoment(player: PlayerController): void {
    this.bossHp = 0;
    this.enterDefeatSequence(player);
    this.activeDialogue = null;
    this.dialogueAudio?.stopLine();
    this.phase = 'choice';
    this.slowMoActive = true;
    this.spareHoldProgress = 0;
    this.absorbHoldProgress = 0;
    this.lastNoteWaveRadius = 1.2;
    if (this.lastNoteWaveMesh) {
      this.lastNoteWaveMesh.visible = true;
      this.lastNoteWaveMesh.position.copy(this.layout.drakeGroup.position).add(new THREE.Vector3(0, 1.35, 0.4));
    }
    player.setCutsceneLock(true, true);
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.dialogueAudio = adapter;
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'defeat_dialogue' ||
      this.phase === 'choice' ||
      this.phase === 'spare_outcome' ||
      this.phase === 'absorb_outcome' ||
      this.phase === 'complete'
    );
  }

  public start(
    player: PlayerController,
    checkpoint?: StoryCheckpointId,
    carry?: { elapsedSeconds: number; civiliansSaved: number; civiliansHurt: number },
  ): void {
    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(ARENA_WORLD_BOUNDS);
    player.setWorldBounds(ARENA_WORLD_BOUNDS);
    player.setMaxFlightAltitude(27);
    player.teleportTo(ARENA_CENTER_X, 0.05, ARENA_CENTER_Z + 12, Math.PI);

    this.partAElapsedCarry = carry?.elapsedSeconds ?? 0;
    this.civiliansSavedCarry = carry?.civiliansSaved ?? 200;
    this.civiliansHurtCarry = carry?.civiliansHurt ?? 0;
    this.elapsedSec = 0;
    this.missionComplete = false;
    this.completeStats = null;
    this.fadeOutAlpha = 0;
    this.slowMoActive = false;

    if (checkpoint === 'mission3_part_b_defeat') {
      this.bossHp = 0;
      this.enterDefeatSequence(player);
      return;
    }

    const scale = getBossDifficultyScale();
    this.maxHp = Math.round(BOSS_BASE_MAX_HP * scale.healthMultiplier);
    this.damageScale = scale.damageMultiplier;
    const lastBoss =
      this.lastBossOverride !== undefined ? this.lastBossOverride : getLastBossDefeated();
    const rLine = getBossReactionLine('drake', lastBoss);
    this.bossReactionLine = rLine || null;
    this.bossReactionTimer = rLine ? 6.0 : 0;
    this.activeCounterDef = getBossCounterDef('drake', lastBoss);
    this.counterPhaseActive = false;
    this.counterRingActive = false;
    this.counterRingCooldown = 1.2;
    if (this.counterRingMesh) this.counterRingMesh.visible = false;
    if (this.lastNoteWaveMesh) this.lastNoteWaveMesh.visible = false;

    this.phase = 'phase1';
    this.bossHp = this.maxHp;
    this.layout.drakeGroup.position.copy(this.layout.drakeOriginPos);
    player.setCutsceneLock(false, false);
    this.beatMusic.setIntensity(1.0);
    this.beatMusic.start();
    this.showAlert('KLAXON · PHASE 1: THE STAGE', 3.0);
    this.callbacks.onCheckpointReached?.('mission3_part_b_boss');
  }

  private showAlert(text: string, sec: number): void {
    this.alertBanner = text;
    this.alertTimer = sec;
  }

  private showScriptLine(line: DialogueScriptLine): void {
    const state = toDialogueLineState(line);
    this.activeDialogue = state;
    this.dialogueAudio?.playLine(state);
  }

  public advanceDialogue(player: PlayerController): void {
    if (this.phase === 'defeat_dialogue') {
      this.dialogueIdx++;
      if (this.dialogueIdx < MISSION3_PARTB_DEFEAT_LINES.length) {
        this.showScriptLine(MISSION3_PARTB_DEFEAT_LINES[this.dialogueIdx]);
      } else {
        this.activeDialogue = null;
        this.dialogueAudio?.stopLine();
        this.phase = 'choice';
        this.slowMoActive = true;
        this.spareHoldProgress = 0;
        this.absorbHoldProgress = 0;
        this.lastNoteWaveRadius = 1.2;
        if (this.lastNoteWaveMesh) {
          this.lastNoteWaveMesh.visible = true;
          this.lastNoteWaveMesh.position.copy(this.layout.drakeGroup.position).add(new THREE.Vector3(0, 1.35, 0.4));
        }
        player.setCutsceneLock(true, true);
      }
    } else if (this.phase === 'spare_outcome' && this.activeDialogue) {
      this.activeDialogue = null;
      this.dialogueAudio?.stopLine();
      this.finishMission('spared');
    }
  }

  private onBeatFired(beatIndex: number, isDownbeat: boolean): void {
    if (this.phase === 'phase1') {
      if (this.breathTimer > 0) return;

      // Telegraph on beat N, fire scream on beat N+1
      if (this.screamTelegraphTimer > 0) {
        this.fireDirectionalScream(this.pendingScreamDir, 30, 12, 16, 15);
        this.screamTelegraphTimer = 0;
        this.warningConeMesh.visible = false;
        this.screamsInSet++;
        if (this.screamsInSet >= 3) {
          this.screamsInSet = 0;
          this.breathTimer = 2.0;
          this.showAlert('DRAKE CATCHING BREATH — STRIKE NOW!', 2.0);
        }
      } else if (beatIndex % 2 === 0) {
        this.screamTelegraphTimer = this.beatMusic.getBeatIntervalSec();
        this.warningConeMesh.visible = true;
        this.warningConeMat.opacity = 0.42;
      }
    } else if (this.phase === 'phase2') {
      // Pyrotechnic flame jets erupt on the beat
      for (let i = 0; i < this.flameJets.length; i++) {
        if ((beatIndex + i) % 2 === 0 || isDownbeat) {
          this.flameJets[i].activeTimer = 0.42;
          this.flameJets[i].mesh.visible = true;
        }
      }
      if (this.drakeStunTimer <= 0 && beatIndex % 2 === 1) {
        this.fireDirectionalScream(this.pendingScreamDir, 36, 9, 14, 14);
      }
    } else if (this.phase === 'phase3_charge') {
      // Flame jets flare up during 3s charge climax
      for (let i = 0; i < this.flameJets.length; i++) {
        this.flameJets[i].activeTimer = 0.35;
        this.flameJets[i].mesh.visible = true;
      }
    }
  }

  private fireDirectionalScream(
    dir: THREE.Vector3,
    range: number,
    endRadius: number,
    damage: number,
    knockback: number,
  ): void {
    const origin = this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const normDir = dir.clone().normalize();
    this.blastConeMesh.position.copy(origin);
    this.blastConeMesh.lookAt(origin.x + normDir.x * 10, origin.y + normDir.y * 10, origin.z + normDir.z * 10);
    this.blastConeMesh.scale.set(endRadius, endRadius, range);
    this.blastConeMesh.visible = true;
    this.blastConeMat.opacity = 0.65;
    this.blastConeTimer = 0.42;

    this.soundSystem.spawnWave({
      origin,
      kind: 'ring',
      maxRadius: range,
      speed: 38,
      damage: 0,
      knockback: 0,
      damagesPlayer: false,
      colorHex: 0xbae6fd,
    });
    this.sound.playDrakeRumble();
    this.callbacks.onShakeCamera(0.28);

    // Check cone hit against player with cover occlusion
    const toP = _tmpVec.subVectors(this.lastPlayerPos, origin);
    const dist = toP.length();
    if (dist <= range && dist > 0.2) {
      const cosAng = toP.normalize().dot(normDir);
      const coneHalfCos = Math.cos(Math.atan2(endRadius, range));
      if (cosAng >= coneHalfCos) {
        const blocker = this.soundSystem.findBlockingCover(
          origin.x, origin.y, origin.z,
          this.lastPlayerPos.x, this.lastPlayerPos.y + 1.0, this.lastPlayerPos.z,
        );
        if (blocker) {
          if (blocker.destructible) {
            blocker.hp = Math.max(0, blocker.hp - 1);
            blocker.onHit?.(blocker);
            this.particles.emitBurst(
              new THREE.Vector3((blocker.minX + blocker.maxX) * 0.5, 2.0, (blocker.minZ + blocker.maxZ) * 0.5),
              12, 0xbae6fd, 7, 0.4, 6, 2,
            );
            if (blocker.hp <= 0) {
              blocker.broken = true;
              blocker.onBreak?.(blocker);
            }
          }
        } else {
          this.callbacks.onDamagePlayer(
            Math.round(damage * this.damageScale),
            normDir.clone().multiplyScalar(knockback),
          );
        }
      }
    }
  }

  private lastPlayerPos = new THREE.Vector3();

  private damageBoss(damage: number): void {
    if (
      this.phase === 'defeat_dialogue' ||
      this.phase === 'choice' ||
      this.phase === 'spare_outcome' ||
      this.phase === 'absorb_outcome' ||
      this.phase === 'complete'
    ) {
      return;
    }

    // Phase 3 rule: ONLY damageable during the 4s silence exhaustion window!
    if (this.phase === 'phase3_charge' || this.phase === 'phase3_blast') {
      this.particles.emitBurst(
        this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
        8, 0xbae6fd, 6, 0.25, 2, 1,
      );
      this.sound.playShardHit();
      return;
    }

    // Phase 1 rewards catching breath; Phase 2 rewards stunned window
    let mult = 1.0;
    if (this.phase === 'phase1') {
      mult = this.breathTimer > 0 ? 1.45 : 0.65;
    } else if (this.phase === 'phase2') {
      mult = this.drakeStunTimer > 0 ? 1.6 : 0.85;
    } else if (this.phase === 'phase3_exhausted') {
      mult = 1.35;
    }

    this.bossHp = Math.max(0, this.bossHp - damage * mult);
    this.particles.emitBurst(
      this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.6, 0)),
      16, 0x7dd3fc, 9.5, 0.4, 5, 2,
    );
    this.sound.playHeavyChunkHit();
    this.callbacks.onShakeCamera(0.22);

    if (this.bossHp <= 0) {
      this.enterDefeatSequence();
      return;
    }

    if (
      !this.counterPhaseActive &&
      this.activeCounterDef &&
      this.bossHp <= this.maxHp * BALANCE.bossCounters.triggerHealthRatio
    ) {
      this.counterPhaseActive = true;
      this.counterRingCooldown = 0.8;
      this.showAlert(this.activeCounterDef.hintText, 4.2);
    }

    if (this.phase === 'phase1' && this.bossHp <= this.maxHp * 0.66) {
      this.enterPhase2();
    } else if (this.phase === 'phase2' && this.bossHp <= this.maxHp * 0.33) {
      this.enterPhase3();
    }
  }

  private enterPhase2(): void {
    this.phase = 'phase2';
    this.warningConeMesh.visible = false;
    this.screamTelegraphTimer = 0;
    this.breathTimer = 0;
    for (const s of this.swingingSpots) s.pivot.visible = true;
    this.showAlert('PHASE 2: THE RIGS — FLY UP!', 3.6);
    this.layout.drakeGroup.position.set(this.layout.stagePos.x, 16.5, this.layout.stagePos.z + 7.5);
    this.sound.playGlassCascadeShatter();
    this.callbacks.onShakeCamera(0.5);
  }

  private enterPhase3(): void {
    this.phase = 'phase3_charge';
    this.phase3Timer = 0;
    this.phase3BlastFired = false;
    this.drakeStunTimer = 0;
    for (const s of this.swingingSpots) s.pivot.visible = false;
    this.layout.drakeGroup.position.copy(this.layout.drakeOriginPos);
    this.beatMusic.setIntensity(1.0);
    if (!this.beatMusic.isRunning()) this.beatMusic.start();
    this.showAlert('PHASE 3: FINAL SCREAM — GET BEHIND HIM!', 3.2);
  }

  private enterDefeatSequence(player?: PlayerController): void {
    this.phase = 'defeat_dialogue';
    this.dialogueIdx = 0;
    this.beatMusic.stop();
    this.soundSystem.clearWaves();
    this.warningConeMesh.visible = false;
    this.blastConeMesh.visible = false;
    for (const s of this.swingingSpots) s.pivot.visible = false;
    for (const j of this.flameJets) j.mesh.visible = false;

    this.layout.drakeGroup.position.copy(this.layout.drakeOriginPos);
    this.layout.drakeGroup.position.y = 2.65; // On his knees
    this.layout.drakeGroup.rotation.x = 0.25;
    this.defeatSpotLight.intensity = 120;
    this.defeatSpotCone.visible = true;

    // Dim arena stage lights to single spotlight
    this.layout.interiorGroup.traverse((o) => {
      if (o instanceof THREE.HemisphereLight) o.intensity = 0.14;
      if (o instanceof THREE.DirectionalLight) o.intensity = 0.12;
      if (o instanceof THREE.PointLight) o.intensity = 2;
    });

    if (player) {
      this.pendingDefeatSetup = false;
      player.setCutsceneLock(true, true);
      player.teleportTo(
        this.layout.drakeOriginPos.x,
        3.2,
        this.layout.drakeOriginPos.z + 3.4,
        Math.PI,
      );
    } else {
      this.pendingDefeatSetup = true;
    }

    this.callbacks.onCheckpointReached?.('mission3_part_b_defeat');
    this.showScriptLine(MISSION3_PARTB_DEFEAT_LINES[0]);
  }

  private executeChoice(outcome: HeroChoiceOutcome): void {
    this.chosenOutcome = outcome;
    this.outcomeTimer = 0;
    const def = CHOICE_MOMENT_DEFS.drake;
    if (this.lastNoteWaveMesh) this.lastNoteWaveMesh.visible = false;
    this.callbacks.onChoiceMade?.('drake', outcome, def.witnessType, def.witnessWeight);

    if (outcome === 'spared') {
      this.phase = 'spare_outcome';
      this.sparkOrb.visible = true;
      this.sparkOrb.position.copy(this.layout.drakeGroup.position).add(new THREE.Vector3(0, 1.3, 0));
      this.sound.playKeycardPickup();
      this.showScriptLine(MISSION3_PARTB_SPARE_LINES[0]);
    } else {
      this.phase = 'absorb_outcome';
      this.sound.playDrakeRumble();
      this.particles.emitBurst(
        this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        55, 0x991b1b, 10.5, 1.2, -2.5, 3.0,
      );
      this.particles.emitBurst(
        this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        35, 0x52525b, 7.0, 1.0, -1.5, 2.5,
      );
    }
  }

  private finishMission(outcome: HeroChoiceOutcome): void {
    this.phase = 'complete';
    this.missionComplete = true;
    this.slowMoActive = false;
    this.completeStats = {
      elapsedSeconds: Number((this.partAElapsedCarry + this.elapsedSec).toFixed(1)),
      civiliansSaved: this.civiliansSavedCarry,
      civiliansHurt: this.civiliansHurtCarry,
      choice: outcome,
    };
    this.callbacks.onMissionComplete?.(this.completeStats);
  }

  public handlePlayerImpact(pos: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.isInputBlocked()) return false;
    let hit = false;

    // 1. Phase 2 rig support nodes
    if (this.phase === 'phase2') {
      for (const sup of this.rigSupports) {
        if (sup.dropped) continue;
        const worldPos = sup.mesh.getWorldPosition(_tmpVec2);
        if (pos.distanceTo(worldPos) <= radius + 3.2) {
          sup.hp -= damage;
          this.particles.emitBurst(worldPos, 16, 0xfbbf24, 9.5, 0.45, 7, 2);
          this.sound.playHeavyChunkHit();
          hit = true;
          if (sup.hp <= 0) {
            sup.dropped = true;
            sup.mat.emissiveIntensity = 0.05;
            sup.mat.color.setHex(0x334155);
            this.drakeStunTimer = 3.5;
            this.showAlert('RIG DROPPED · DRAKE STUNNED!', 2.8);
            this.sound.playGlassCascadeShatter();
            this.callbacks.onShakeCamera(0.55);
          }
        }
      }
    }

    // 2. Hit Drake directly
    if (pos.distanceTo(this.layout.drakeGroup.position) <= radius + 3.6) {
      this.damageBoss(damage);
      hit = true;
    }

    return hit;
  }

  private drawEqualizer(pulse: number): void {
    const ctx = this.layout.eqCtx;
    const w = this.layout.eqCanvas.width;
    const h = this.layout.eqCanvas.height;
    ctx.fillStyle = this.phase === 'phase3_exhausted' ? '#02060e' : '#041226';
    ctx.fillRect(0, 0, w, h);
    if (this.phase === 'phase3_exhausted' || this.phase === 'defeat_dialogue' || this.phase === 'choice') {
      this.layout.eqTex.needsUpdate = true;
      return;
    }
    const bars = 24;
    const bw = (w - 32) / bars;
    for (let i = 0; i < bars; i++) {
      const wave = Math.sin(this.elapsedSec * 9.0 + i * 0.52) * 0.5 + 0.5;
      const barH = (28 + wave * (h - 48)) * (0.45 + pulse * 0.65);
      const x = 16 + i * bw;
      const grad = ctx.createLinearGradient(0, h, 0, h - barH);
      if (this.phase === 'phase3_charge' || this.phase === 'phase3_blast') {
        grad.addColorStop(0, '#dc2626');
        grad.addColorStop(0.6, '#f97316');
        grad.addColorStop(1, '#ffffff');
      } else {
        grad.addColorStop(0, '#0284c7');
        grad.addColorStop(0.65, '#38bdf8');
        grad.addColorStop(1, '#e0f2fe');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, h - barH, bw - 4, barH);
    }
    this.layout.eqTex.needsUpdate = true;
  }

  public update(
    dt: number,
    player: PlayerController,
    holdE: boolean,
    holdQ: boolean,
  ): CutsceneCameraOverride | null {
    const scaledDt = this.slowMoActive ? dt * BALANCE.choiceMoment.slowMoScale : dt;
    this.elapsedSec += scaledDt;
    this.lastPlayerPos.copy(player.position);

    this.beatMusic.update(dt);
    if (this.alertTimer > 0) {
      this.alertTimer = Math.max(0, this.alertTimer - dt);
      if (this.alertTimer === 0) this.alertBanner = null;
    }
    if (this.bossReactionTimer > 0) {
      this.bossReactionTimer = Math.max(0, this.bossReactionTimer - dt);
      if (this.bossReactionTimer === 0) this.bossReactionLine = null;
    }
    if (this.drakeStunTimer > 0) this.drakeStunTimer = Math.max(0, this.drakeStunTimer - dt);
    if (this.breathTimer > 0) this.breathTimer = Math.max(0, this.breathTimer - dt);

    // Drake counter phase: sweeping floor sound shockwave rings vs Emily/blinkers
    if (
      this.counterPhaseActive &&
      this.activeCounterDef?.counterKey === 'drake_sound_rings' &&
      !this.isInputBlocked() &&
      this.counterRingMesh
    ) {
      if (!this.counterRingActive) {
        this.counterRingCooldown -= dt;
        if (this.counterRingCooldown <= 0) {
          this.counterRingActive = true;
          this.counterRingRadius = 1.6;
          this.counterRingHitPlayer = false;
          this.counterRingMesh.visible = true;
          this.counterRingMesh.position.set(
            this.layout.drakeGroup.position.x,
            0.35,
            this.layout.drakeGroup.position.z,
          );
        }
      } else {
        this.counterRingRadius += BALANCE.bossCounters.drakeRingSpeedMs * dt;
        this.counterRingMesh.scale.set(this.counterRingRadius, this.counterRingRadius, 1);
        const dx = player.position.x - this.counterRingMesh.position.x;
        const dz = player.position.z - this.counterRingMesh.position.z;
        const pDist = Math.hypot(dx, dz);
        if (
          !this.counterRingHitPlayer &&
          Math.abs(pDist - this.counterRingRadius) < 1.35 &&
          player.position.y < 2.2
        ) {
          this.counterRingHitPlayer = true;
          this.callbacks.onDamagePlayer(
            Math.round(BALANCE.bossCounters.drakeRingDamage * this.damageScale),
          );
          this.callbacks.onShakeCamera(0.28);
        }
        if (this.counterRingRadius >= BALANCE.bossCounters.drakeRingMaxRadius) {
          this.counterRingActive = false;
          this.counterRingMesh.visible = false;
          this.counterRingCooldown = BALANCE.bossCounters.drakeRingCooldownSec;
        }
      }
    }

    const pulse = this.beatMusic.getBeatPulse();

    // Animate equalizer + sweeping spotlights/lasers
    this.eqDrawTimer += dt;
    if (this.eqDrawTimer >= 0.08) {
      this.eqDrawTimer = 0;
      this.drawEqualizer(pulse);
    }
    for (let i = 0; i < this.layout.spotCones.length; i++) {
      const c = this.layout.spotCones[i];
      if (this.phase === 'defeat_dialogue' || this.phase === 'choice' || this.phase === 'spare_outcome' || this.phase === 'absorb_outcome') {
        c.visible = false;
      } else {
        c.visible = true;
        c.rotation.z = Math.sin(this.elapsedSec * 1.4 + i) * 0.5;
      }
    }

    // Update blast cone fade
    if (this.blastConeTimer > 0) {
      this.blastConeTimer = Math.max(0, this.blastConeTimer - dt);
      this.blastConeMat.opacity = (this.blastConeTimer / 0.42) * 0.72;
      if (this.blastConeTimer <= 0) this.blastConeMesh.visible = false;
    }

    // Update pyrotechnic flame jets
    for (const j of this.flameJets) {
      if (j.activeTimer > 0) {
        j.activeTimer = Math.max(0, j.activeTimer - dt);
        const h = j.maxHeight * Math.min(1, j.activeTimer / 0.25);
        j.mesh.scale.set(1, Math.max(0.2, h), 1);
        j.mat.opacity = 0.72 * Math.min(1, j.activeTimer / 0.25);
        // Check player flame contact
        if (
          Math.abs(player.position.x - j.pos.x) < 1.9 &&
          Math.abs(player.position.z - j.pos.z) < 1.9 &&
          player.position.y < j.pos.y + h
        ) {
          this.callbacks.onDamagePlayer(8 * dt * 2.5);
        }
        if (j.activeTimer <= 0) j.mesh.visible = false;
      }
    }

    // Animate dropped rig beam sections
    for (const sup of this.rigSupports) {
      if (sup.dropped && sup.beam.position.y > -13.5) {
        sup.dropVel += 18 * dt;
        sup.beam.position.y -= sup.dropVel * dt;
        sup.beam.rotation.z += dt * 0.9;
        sup.mesh.position.y = sup.beam.position.y + 1.4;
      }
    }

    // Phase 1 Logic
    if (this.phase === 'phase1') {
      if (this.breathTimer <= 0) {
        this.layout.drakeGroup.rotation.x = 0;
        this.layout.drakeGroup.position.x =
          this.layout.drakeOriginPos.x + Math.sin(this.elapsedSec * 0.9) * 8.5;
        this.pendingScreamDir
          .subVectors(player.position, this.layout.drakeGroup.position)
          .setY(0)
          .normalize();
        if (this.screamTelegraphTimer > 0) {
          this.screamTelegraphTimer = Math.max(0, this.screamTelegraphTimer - dt);
          this.warningConeMesh.position.set(
            this.layout.drakeGroup.position.x,
            0.25,
            this.layout.drakeGroup.position.z,
          );
          this.warningConeMesh.lookAt(
            this.layout.drakeGroup.position.x + this.pendingScreamDir.x * 20,
            0.25,
            this.layout.drakeGroup.position.z + this.pendingScreamDir.z * 20,
          );
          this.warningConeMat.opacity = 0.25 + Math.abs(Math.sin(this.elapsedSec * 22)) * 0.35;
        }
      } else {
        this.layout.drakeGroup.rotation.x = 0.22;
      }
    }

    // Phase 2 Logic (Aerial lighting rig + swinging spotlights)
    if (this.phase === 'phase2') {
      if (this.drakeStunTimer > 0) {
        this.layout.drakeGroup.rotation.x = 0.38;
        this.layout.drakeGroup.position.y = 14.8 + Math.sin(this.elapsedSec * 6) * 0.15;
      } else {
        this.layout.drakeGroup.rotation.x = 0;
        this.drakeTargetPos.set(
          this.layout.stagePos.x + Math.sin(this.elapsedSec * 0.85) * 11.5,
          16.5,
          this.layout.stagePos.z + 7.5 + Math.cos(this.elapsedSec * 1.1) * 1.8,
        );
        this.layout.drakeGroup.position.lerp(this.drakeTargetPos, Math.min(1, dt * 3.5));
        this.pendingScreamDir.subVectors(player.position, this.layout.drakeGroup.position).normalize();
      }

      for (const sp of this.swingingSpots) {
        sp.pivot.rotation.z = Math.sin(this.elapsedSec * sp.speed + sp.phase) * sp.amp;
        if (sp.hitCooldown > 0) sp.hitCooldown = Math.max(0, sp.hitCooldown - dt);
        else {
          const wp = sp.head.getWorldPosition(_tmpVec);
          if (player.position.distanceTo(wp) < 2.6) {
            sp.hitCooldown = 0.85;
            const kb = _tmpVec2.subVectors(player.position, wp).normalize().multiplyScalar(18);
            this.callbacks.onDamagePlayer(12, kb);
            this.callbacks.onShakeCamera(0.32);
          }
        }
      }
    }

    // Phase 3 Charge (3s climax build)
    if (this.phase === 'phase3_charge') {
      this.phase3Timer += dt;
      // Turn to lock facing at start of charge so player can run/fly behind!
      if (this.phase3Timer < 1.2) {
        const dx = player.position.x - this.layout.drakeGroup.position.x;
        const dz = player.position.z - this.layout.drakeGroup.position.z;
        this.phase3FacingYaw = Math.atan2(dx, dz);
        this.layout.drakeGroup.rotation.y = this.phase3FacingYaw;
      }
      if (this.drakeGlowMat) {
        this.drakeGlowMat.emissiveIntensity = 0.6 + (this.phase3Timer / 3.0) * 4.5;
      }
      // Show warning cone filling entire front sector
      this.warningConeMesh.visible = true;
      this.warningConeMesh.position.set(
        this.layout.drakeGroup.position.x,
        0.35,
        this.layout.drakeGroup.position.z,
      );
      const fwdX = Math.sin(this.phase3FacingYaw);
      const fwdZ = Math.cos(this.phase3FacingYaw);
      this.warningConeMesh.lookAt(
        this.layout.drakeGroup.position.x + fwdX * 30,
        0.35,
        this.layout.drakeGroup.position.z + fwdZ * 30,
      );
      this.warningConeMat.color.setHex(0xf97316);
      this.warningConeMat.opacity = 0.22 + (this.phase3Timer / 3.0) * 0.45;

      if (this.phase3Timer >= 3.0 && !this.phase3BlastFired) {
        this.phase3BlastFired = true;
        this.phase = 'phase3_blast';
        this.phase3Timer = 0;
        this.warningConeMesh.visible = false;
        this.warningConeMat.color.setHex(0x38bdf8);

        // Tear stage further apart each cycle
        this.stageDestructionLevel++;
        this.scaffoldGroups.forEach((sc, i) => {
          sc.rotation.z = (i === 0 ? 1 : -1) * Math.min(0.65, this.stageDestructionLevel * 0.18);
        });

        const fDir = new THREE.Vector3(fwdX, 0, fwdZ);
        this.blastConeMesh.position.copy(this.layout.drakeGroup.position).add(new THREE.Vector3(0, 1.5, 0));
        this.blastConeMesh.lookAt(
          this.layout.drakeGroup.position.x + fwdX * 40,
          4.5,
          this.layout.drakeGroup.position.z + fwdZ * 40,
        );
        this.blastConeMesh.scale.set(28, 18, 60);
        this.blastConeMesh.visible = true;
        this.blastConeMat.opacity = 0.85;
        this.blastConeTimer = 0.9;

        this.sound.playGlassCascadeShatter();
        this.sound.playDrakeRumble();
        this.callbacks.onShakeCamera(0.95);
        this.particles.emitBurst(
          this.layout.drakeGroup.position.clone().addScaledVector(fDir, 10),
          60, 0xe0f2fe, 22, 0.9, 6, 3,
        );

        // Damage everything in front of Drake; behind him is the ONLY safe spot!
        const toP = _tmpVec.subVectors(player.position, this.layout.drakeGroup.position).setY(0);
        if (toP.dot(fDir) > -0.5) {
          this.callbacks.onDamagePlayer(48, fDir.clone().multiplyScalar(28));
        } else {
          this.showAlert('SAFE BEHIND DRAKE · STRIKE IN THE SILENCE!', 2.4);
        }
      }
    } else if (this.phase === 'phase3_blast') {
      this.phase3Timer += dt;
      if (this.phase3Timer >= 0.85) {
        this.phase = 'phase3_exhausted';
        this.phase3Timer = 0;
        this.beatMusic.stop(); // TOTAL SILENCE for 4 seconds!
        if (this.drakeGlowMat) this.drakeGlowMat.emissiveIntensity = 0.1;
        this.layout.drakeGroup.rotation.x = 0.42;
        this.showAlert('TOTAL SILENCE — DRAKE IS EXHAUSTED!', 3.6);
      }
    } else if (this.phase === 'phase3_exhausted') {
      this.phase3Timer += dt;
      if (this.phase3Timer >= 4.0) {
        this.layout.drakeGroup.rotation.x = 0;
        this.enterPhase3();
      }
    }

    // Update sound waves
    this.soundSystem.update(dt, player.position, (dmg, kb) => {
      if (!this.isInputBlocked()) this.callbacks.onDamagePlayer(dmg, kb);
    });

    // Cinematic Choice & Outcome Cameras
    if (this.phase === 'defeat_dialogue') {
      if (this.pendingDefeatSetup) {
        this.pendingDefeatSetup = false;
        player.setCutsceneLock(true, true);
        player.teleportTo(
          this.layout.drakeOriginPos.x,
          3.2,
          this.layout.drakeOriginPos.z + 3.4,
          Math.PI,
        );
      }
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.layout.drakeGroup.position.x + 2.2,
          this.layout.drakeGroup.position.y + 1.8,
          this.layout.drakeGroup.position.z + 4.4,
        ),
        lookAt: new THREE.Vector3(
          this.layout.drakeGroup.position.x,
          this.layout.drakeGroup.position.y + 1.25,
          this.layout.drakeGroup.position.z,
        ),
        fov: 42,
      };
    }

    if (this.phase === 'choice') {
      if (this.lastNoteWaveMesh) {
        this.lastNoteWaveRadius += dt * 0.9;
        if (this.lastNoteWaveRadius > 4.2) this.lastNoteWaveRadius = 1.1;
        this.lastNoteWaveMesh.scale.setScalar(this.lastNoteWaveRadius);
        this.lastNoteWaveMesh.lookAt(player.position.x, player.position.y + 1.2, player.position.z);
      }
      if (holdE) {
        this.spareHoldProgress = Math.min(1, this.spareHoldProgress + dt / CHOICE_HOLD_SEC);
        this.absorbHoldProgress = 0;
        if (this.spareHoldProgress >= 1) this.executeChoice('spared');
      } else if (holdQ) {
        this.absorbHoldProgress = Math.min(1, this.absorbHoldProgress + dt / CHOICE_HOLD_SEC);
        this.spareHoldProgress = 0;
        if (this.absorbHoldProgress >= 1) this.executeChoice('absorbed');
      } else {
        this.spareHoldProgress = 0;
        this.absorbHoldProgress = 0;
      }

      return {
        enabled: true,
        position: new THREE.Vector3(
          this.layout.drakeGroup.position.x - 1.8,
          this.layout.drakeGroup.position.y + 1.65,
          this.layout.drakeGroup.position.z + 4.2,
        ),
        lookAt: new THREE.Vector3(
          this.layout.drakeGroup.position.x,
          this.layout.drakeGroup.position.y + 1.2,
          this.layout.drakeGroup.position.z,
        ),
        fov: 40,
      };
    }

    if (this.phase === 'spare_outcome') {
      this.outcomeTimer += dt;
      const t = Math.min(1, this.outcomeTimer / 1.4);
      this.sparkOrb.position.lerpVectors(
        this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        t,
      );
      if (t >= 1) this.sparkOrb.visible = false;
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.layout.drakeGroup.position.x + 2.4,
          this.layout.drakeGroup.position.y + 1.9,
          this.layout.drakeGroup.position.z + 4.8,
        ),
        lookAt: this.layout.drakeGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0.8)),
        fov: 44,
      };
    }

    if (this.phase === 'absorb_outcome') {
      this.outcomeTimer += dt;
      const t = Math.min(1, this.outcomeTimer / 2.2);
      // Turn to grey ash and shrink away into scorch mark
      this.layout.drakeGroup.scale.set(1, Math.max(0.01, 1 - t), 1);
      if (this.drakeGlowMat) {
        this.drakeGlowMat.color.setHex(0x52525b);
        this.drakeGlowMat.emissive.setHex(0x991b1b);
        this.drakeGlowMat.emissiveIntensity = 1.5 * (1 - t);
      }
      if (t > 0.35) this.scorchMarkMesh.visible = true;
      if (t >= 1) {
        this.layout.drakeGroup.visible = false;
        this.finishMission('absorbed');
      }
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.layout.drakeGroup.position.x + 2.8,
          this.layout.drakeGroup.position.y + 2.1,
          this.layout.drakeGroup.position.z + 5.2,
        ),
        lookAt: this.layout.drakeOriginPos.clone().add(new THREE.Vector3(0, 1.0, 0)),
        fov: 44,
      };
    }

    return null;
  }

  public getTelemetrySummary(playerPos: THREE.Vector3, gameOver: boolean): MissionTelemetry {
    const phaseLabel =
      this.phase === 'phase1'
        ? 'Phase 1 · The Stage'
        : this.phase === 'phase2'
          ? 'Phase 2 · The Rigs'
          : this.phase === 'phase3_charge' || this.phase === 'phase3_blast' || this.phase === 'phase3_exhausted'
            ? 'Phase 3 · Final Scream'
            : 'Defeated';

    let objective: MissionObjectiveState | null = null;
    if (!this.isInputBlocked()) {
      objective = {
        title: 'Defeat KLAXON',
        detail:
          this.phase === 'phase1'
            ? 'Dodge cone screams · Hit Drake when catching breath'
            : this.phase === 'phase2'
              ? 'Fly to the lighting rig · Punch supports to stun'
              : 'Get behind Drake before the blast · Strike in silence',
        targetPos: {
          x: this.layout.drakeGroup.position.x,
          y: this.layout.drakeGroup.position.y + 1.5,
          z: this.layout.drakeGroup.position.z,
        },
        distanceMeters: Math.round(playerPos.distanceTo(this.layout.drakeGroup.position)),
      };
    }

    const choiceDef = CHOICE_MOMENT_DEFS.drake;
    const bossChoice: BossChoiceTelemetry | null =
      this.phase === 'choice'
        ? {
            heroId: 'drake',
            bossLabel: choiceDef.bossLabel,
            powerName: 'Phoenix Cry',
            spareHoldProgress: this.spareHoldProgress,
            absorbHoldProgress: this.absorbHoldProgress,
            spareLabel: choiceDef.spareLabel,
            absorbLabel: choiceDef.absorbLabel,
            spareActionText: choiceDef.spareActionText,
            absorbActionText: choiceDef.absorbActionText,
            spareMode: choiceDef.spareMode,
            witnessLabel: choiceDef.witnessLabel,
            isLiveBroadcast: true,
          }
        : null;

    return {
      mode: 'mission3_part_b',
      cutsceneActive: this.isInputBlocked() && !this.missionComplete,
      activeDialogue: this.activeDialogue,
      objective,
      interactionPrompt: null,
      holdInteractProgress: null,
      guardsNeutralized: 0,
      totalGuards: 0,
      doorsBreached: 0,
      elapsedSeconds: Number(this.elapsedSec.toFixed(1)),
      partAComplete: true,
      missionComplete: this.missionComplete,
      hasKeycard: false,
      flightEnabled: !this.isInputBlocked(),
      slowMoActive: this.slowMoActive,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver,
      fadeOutAlpha: this.fadeOutAlpha,
      partLabel: 'Mission 3 · KLAXON (Part B)',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason: null,
      bossBar:
        !this.isInputBlocked()
          ? {
              label: 'KLAXON',
              health: Math.round(this.bossHp),
              maxHealth: this.maxHp,
              phaseText: phaseLabel,
            }
          : null,
      bossChoice,
      mission3Stats: this.completeStats,
      beatPulse:
        !this.isInputBlocked() && this.beatMusic.isRunning()
          ? this.beatMusic.getBeatPulse()
          : undefined,
      beatIndex:
        !this.isInputBlocked() && this.beatMusic.isRunning()
          ? this.beatMusic.getBeatIndex()
          : undefined,
      missionAlert: this.alertBanner,
      bossReactionLine: this.bossReactionLine,
      counterPhaseHint:
        this.counterPhaseActive && !this.isInputBlocked()
          ? (this.activeCounterDef?.hintText ?? null)
          : null,
      liveBroadcastBadge: this.phase !== 'complete',
    };
  }

  public dispose(): void {
    this.beatMusic.dispose();
    this.layout.dispose();
    this.soundSystem.dispose();
    this.extraGeos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
    this.root.parent?.remove(this.root);
  }
}
