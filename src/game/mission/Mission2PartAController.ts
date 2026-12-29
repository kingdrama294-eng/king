import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { combatEvents } from '../combat/CombatEvents';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { EnemyClassStats, EnemyEntity } from '../enemies/EnemyEntity';
import { HumanoidPose } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import {
  BossBarTelemetry,
  DamageEvent,
  DialogueChoiceState,
  DialogueLineState,
  DialogueTone,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  DynamicObjectManager,
  DynamicProp,
} from '../world/DynamicObjectManager';
import {
  MISSION2_MARK_CHOICE,
  MISSION2_MARK_REPLIES,
  MISSION2_PARTA_CONSOLE_COMMS,
  MISSION2_PARTA_HALE_FALL_COMMS,
  MISSION2_PARTA_MARK_INTRO_LINES,
  MISSION2_PARTA_OVERPOWER_LINES,
} from './DialogueData';
import { incrementToneCountInSave } from './StorySave';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import {
  buildServerSpireLevel,
  ServerSpireLayout,
  SPIRE_BOUNDS,
  SPIRE_CENTER_X,
  SPIRE_CENTER_Z,
  SPIRE_EXTERIOR_BOUNDS,
  SPIRE_RADIUS,
} from './ServerSpireBuilder';

export type Mission2PartAPhase =
  | 'entry'
  | 'console_boot'
  | 'mark_intro_cutscene'
  | 'boss_fight'
  | 'ending_window_cutscene'
  | 'part_a_complete';

type BossAttackKind = 'idle' | 'punch_combo' | 'flying_charge' | 'grab_throw' | 'ground_slam';

type EndingSubPhase = 'grab_and_rush' | 'window_shatter' | 'exterior_fall' | 'fade_black';

export interface Mission2PartACallbacks {
  onShakeCamera: (amount: number) => void;
  onHitPause: (durationSec: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onCheckpointReached?: (checkpoint: 'mission2_part_a_entry' | 'mission2_part_a_boss' | 'mission2_part_a_complete') => void;
}

const MARK_MAX_HP = 1000;
const MARK_MIN_HP = 750; // 75% floor — unwinnable fight
const BOSS_SURVIVAL_SECONDS = 90;
const HITS_PER_OVERPOWER = 5;

const VANGUARD_STATS: EnemyClassStats = {
  label: 'VANGUARD',
  maxHealth: MARK_MAX_HP,
  moveSpeed: 9.5,
  detectionRange: 60,
  attackRange: 3.6,
  preferredRange: 2.8,
  damageMultiplier: 0.75,
  reactionDelay: 0,
  attackCooldown: 1.0,
  attackDamage: 24,
  retreatRatio: 0,
  tkWeight: 99,
  tkWeightLabel: 'Heavy',
  tkLiftCost: 999, // Cannot be lifted via Telekinesis
  height: 2.25,
  radius: 0.68,
};

export class Mission2PartAController {
  public readonly layout: ServerSpireLayout;
  private phase: Mission2PartAPhase = 'entry';
  private realTimeSec = 0;
  private phaseTimer = 0;
  private bossElapsedSec = 0;
  private alarmIntensity = 0.25;
  private fadeOutAlpha = 0;

  // Mark (Vanguard) Boss State
  private markPos = new THREE.Vector3(SPIRE_CENTER_X, 34, SPIRE_CENTER_Z - 4.2);
  private markVel = new THREE.Vector3();
  private markYaw = 0;
  private markHp = MARK_MAX_HP;
  private markIsFlying = false;
  private markIsCrouched = false;
  private markChargeGlow = 0;
  private markAttack: BossAttackKind = 'idle';
  private markAttackStage = 0;
  private markAttackTimer = 0;
  private markAttackCooldown = 1.1;
  private markChargeDir = new THREE.Vector3(0, 0, 1);
  private markHitConnected = false;
  private markShockwaveActive = false;
  private markShockwaveRadius = 0;
  private markShockwaveOrigin = new THREE.Vector3();
  private markShockwaveHitPlayer = false;

  // Scripted Overpower & Hit Tracking
  private playerHitsLanded = 0;
  private overpowerCount = 0;
  private lastHitCountedAt = -10;
  private overpowerActive = false;
  private overpowerTimer = 0;
  private overpowerPhase: 'catch' | 'throw' = 'catch';
  private overpowerThrowDir = new THREE.Vector3(0, 0, 1);

  // Grab & Throw tracking
  private playerGrabbed = false;
  private grabThrowTargetPos = new THREE.Vector3();

  // Ending cutscene tracking
  private endingSubPhase: EndingSubPhase = 'grab_and_rush';
  private endingTimer = 0;
  private fallStartPos = new THREE.Vector3();

  // Intro cutscene line cursor
  private introIndex = 0;
  private activeCutsceneLine: DialogueScriptLine | null = null;
  private activeComms: DialogueScriptLine | null = null;
  private commsTimer = 0;
  private audioAdapter?: DialogueAudioAdapter;
  private activeDialogueChoice: DialogueChoiceState | null = null;
  private markChoiceShown = false;
  private markReplyQueue: DialogueScriptLine[] = [];
  private markStaggerTimer = 0;
  private parryUnsub?: () => void;

  // Arena props spawned via DynamicObjectManager so Telekinesis has ammunition
  private readonly spawnedProps: DynamicProp[] = [];
  private disposed = false;

  // Camera override
  private readonly camPos = new THREE.Vector3();
  private readonly camLookAt = new THREE.Vector3();
  private readonly camOverride: CutsceneCameraOverride = {
    enabled: true,
    position: this.camPos,
    lookAt: this.camLookAt,
    fov: 54,
  };

  // Vanguard Boss Target exposed to player melee / fire / lightning / TK
  public readonly bossEnemyProxy: EnemyEntity;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects: DynamicObjectManager,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
    private readonly callbacks: Mission2PartACallbacks,
    audioAdapter?: DialogueAudioAdapter,
  ) {
    this.audioAdapter = audioAdapter;
    this.layout = buildServerSpireLevel(scene, collision);
    this.layout.markVisual.root.visible = false;

    // Spawn 6 tech crates/batteries inside the Spire so Telekinesis stays interactive
    this.spawnArenaProps();

    // Lightweight EnemyEntity-compatible target pointing at Mark's live position
    const self = this;
    const proxy = {
      id: 'boss-vanguard-mark',
      enemyClass: 'heavy' as const,
      stats: VANGUARD_STATS,
      position: this.markPos,
      velocity: this.markVel,
      aiState: 'Combat' as const,
      isHeld: false,
      isThrown: false,
      isBoss: true,
      get health() {
        return self.markHp;
      },
      set health(v: number) {
        self.markHp = Math.max(MARK_MIN_HP, v);
      },
      maxHealth: MARK_MAX_HP,
      isAlive: () =>
        self.phase === 'boss_fight' ||
        self.phase === 'mark_intro_cutscene' ||
        self.overpowerActive,
      isActivelyHostile: () => self.phase === 'boss_fight',
      getWorldCenter: (out: THREE.Vector3) =>
        out.set(self.markPos.x, self.markPos.y + 1.15, self.markPos.z),
      onDamage: (event: DamageEvent) => self.handleMarkDamaged(event),
      beginTelekinesisHold: () => false,
      launchFromTelekinesis: () => {},
      updateTelekinesisHold: () => {},
    };
    this.bossEnemyProxy = proxy as unknown as EnemyEntity;

    // Perfect Guard Burn parry staggers Mark briefly (0.5s) without opening him up
    // Mark's grab_throw attack cannot be parried
    this.parryUnsub = combatEvents.on('parry', (payload) => {
      if (this.phase !== 'boss_fight' || !payload.perfect) return;
      if (this.markAttack === 'grab_throw' || this.playerGrabbed) return;
      this.markStaggerTimer = 0.5;
      this.markVel.set(0, 0, 0);
      this.markChargeGlow = 0.45;
      this.particles.emitBurst(
        new THREE.Vector3(this.markPos.x, this.markPos.y + 1.35, this.markPos.z),
        10,
        0xfb923c,
        4.5,
        0.32,
        4,
        1.0,
      );
    });
  }

  private spawnArenaProps(): void {
    const spots: [number, number, 'cell' | 'crate'][] = [
      [-6.5, SPIRE_CENTER_Z + 7.5, 'crate'],
      [6.5, SPIRE_CENTER_Z + 7.5, 'crate'],
      [-8.5, SPIRE_CENTER_Z - 6.5, 'cell'],
      [8.5, SPIRE_CENTER_Z - 6.5, 'cell'],
      [-11.0, SPIRE_CENTER_Z + 1.0, 'crate'],
      [11.0, SPIRE_CENTER_Z + 1.0, 'crate'],
    ];
    for (let i = 0; i < spots.length; i++) {
      const [x, z, kind] = spots[i];
      const propId = `spire-prop-${i}`;
      const colliderId = `spire-prop-col-${i}`;
      const group = new THREE.Group();
      const isCell = kind === 'cell';
      const w = isCell ? 0.72 : 1.05;
      const h = isCell ? 1.15 : 0.95;
      const d = isCell ? 0.72 : 1.05;

      const bodyGeo = isCell
        ? new THREE.CylinderGeometry(0.34, 0.36, h, 10)
        : new THREE.BoxGeometry(w, h, d);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: isCell ? 0x0f172a : 0x334155,
        roughness: 0.45,
        metalness: 0.65,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = h * 0.5;
      group.add(bodyMesh);

      const trimGeo = new THREE.BoxGeometry(w * 0.85, 0.08, d * 0.85);
      const trimMat = new THREE.MeshStandardMaterial({
        color: isCell ? 0x38bdf8 : 0x64748b,
        emissive: isCell ? 0x0ea5e9 : 0x0284c7,
        emissiveIntensity: isCell ? 1.4 : 0.35,
        roughness: 0.3,
        metalness: 0.5,
      });
      const trimMesh = new THREE.Mesh(trimGeo, trimMat);
      trimMesh.position.y = h * 0.78;
      group.add(trimMesh);

      group.position.set(x, 0, z);
      this.layout.root.add(group);

      this.collision.addBox({
        id: colliderId,
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: 0,
        maxY: h,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });

      const prop = this.dynamicObjects.registerProp({
        id: propId,
        name: isCell ? 'Cryo Power Cell' : 'KILLA Tech Crate',
        mesh: group,
        colliderIds: [colliderId],
        width: w,
        height: h,
        depth: d,
        weight: isCell ? 1.4 : 1.8,
        weightLabel: 'Medium',
        liftCost: 14,
        holdCostPerSec: 4,
        conductive: isCell,
        emissiveMat: trimMat,
        destructible: {
          health: 65,
          debrisColor: isCell ? 0x38bdf8 : 0x64748b,
        },
      });
      this.spawnedProps.push(prop);
    }
  }

  public getWorldBounds() {
    return this.phase === 'ending_window_cutscene' || this.phase === 'part_a_complete'
      ? SPIRE_EXTERIOR_BOUNDS
      : SPIRE_BOUNDS;
  }

  public isPartAComplete(): boolean {
    return this.phase === 'part_a_complete';
  }

  public setAudioAdapter(adapter?: DialogueAudioAdapter): void {
    this.audioAdapter = adapter;
  }

  public setupAtEntry(playerController: PlayerController): void {
    this.phase = 'entry';
    this.phaseTimer = 0;
    this.bossElapsedSec = 0;
    this.markHp = MARK_MAX_HP;
    this.playerHitsLanded = 0;
    this.overpowerCount = 0;
    this.overpowerActive = false;
    this.playerGrabbed = false;
    this.layout.markVisual.root.visible = false;

    playerController.setWorldBounds(SPIRE_BOUNDS);
    const entry = this.layout.entryPos;
    playerController.setSpawnPoint(entry.x, entry.y, entry.z, Math.PI);
    playerController.teleportTo(entry.x, entry.y, entry.z, Math.PI);
    playerController.heal(999);
    playerController.setCutsceneLock(false, false);

    this.callbacks.onCheckpointReached?.('mission2_part_a_entry');
  }

  public startAtBossCheckpoint(playerController: PlayerController): void {
    this.layout.triggerCeilingCollapse();
    this.layout.revealFloorCracks(
      new THREE.Vector3(SPIRE_CENTER_X, 0, SPIRE_CENTER_Z - 4.2),
    );
    this.layout.setConsoleState('alert', 0);

    this.markPos.set(SPIRE_CENTER_X, 0.05, SPIRE_CENTER_Z - 5.2);
    this.markVel.set(0, 0, 0);
    this.markYaw = 0;
    this.markHp = MARK_MAX_HP;
    this.markIsCrouched = false;
    this.markIsFlying = false;
    this.layout.markVisual.root.visible = true;
    this.layout.markVisual.root.position.copy(this.markPos);

    this.phase = 'boss_fight';
    this.phaseTimer = 0;
    this.bossElapsedSec = 0;
    this.playerHitsLanded = 0;
    this.overpowerCount = 0;
    this.overpowerActive = false;
    this.playerGrabbed = false;
    this.markAttack = 'idle';
    this.markAttackCooldown = 1.0;

    playerController.setWorldBounds(SPIRE_BOUNDS);
    playerController.setSpawnPoint(SPIRE_CENTER_X, 0.25, SPIRE_CENTER_Z + 8.0, Math.PI);
    playerController.teleportTo(SPIRE_CENTER_X, 0.25, SPIRE_CENTER_Z + 8.0, Math.PI);
    playerController.heal(999);
    playerController.setCutsceneLock(false, false);
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'mark_intro_cutscene' ||
      this.phase === 'ending_window_cutscene' ||
      this.phase === 'part_a_complete' ||
      this.overpowerActive ||
      this.playerGrabbed
    );
  }

  public isFlightAllowed(): boolean {
    return (
      this.phase === 'entry' ||
      this.phase === 'console_boot' ||
      this.phase === 'boss_fight'
    );
  }

  public getBossEnemies(): readonly EnemyEntity[] {
    if (this.phase === 'boss_fight') {
      return [this.bossEnemyProxy];
    }
    return [];
  }

  public getBossEnemyTarget(): EnemyEntity | null {
    return this.phase === 'boss_fight' ? this.bossEnemyProxy : null;
  }

  /**
   * Sungaze vs Vanguard (Mark): tiny stagger only (~0.2s), never opens him up,
   * and respects the 75% HP floor so the scripted overpower remains intact.
   */
  public applySungazeHit(damage: number): void {
    if (this.phase !== 'boss_fight' || this.overpowerActive) return;
    this.markStaggerTimer = Math.max(this.markStaggerTimer, BALANCE.sungaze.markBossStaggerSec);
    this.markHp = Math.max(MARK_MAX_HP * 0.75, this.markHp - Math.max(0, damage * 0.35));
    this.sound.playUiClick();
  }

  public getAlarmIntensity(): number {
    return this.alarmIntensity;
  }

  public getActiveBossBar(): BossBarTelemetry | null {
    if (this.phase !== 'boss_fight' && !this.overpowerActive) {
      return null;
    }
    return {
      label: 'VANGUARD',
      health: this.markHp,
      maxHealth: MARK_MAX_HP,
      phaseText: `${Math.max(0, Math.ceil(BOSS_SURVIVAL_SECONDS - this.bossElapsedSec))}s`,
    };
  }

  public handleInteractPress(playerPos: THREE.Vector3): boolean {
    if (this.phase === 'entry') {
      const dist = Math.hypot(
        playerPos.x - this.layout.consolePos.x,
        playerPos.z - this.layout.consolePos.z,
      );
      if (dist <= 4.4 && playerPos.y <= 3.0) {
        this.triggerConsoleBoot();
        return true;
      }
    }
    return false;
  }

  public handlePlayerImpact(
    pos: THREE.Vector3,
    impulseDir: THREE.Vector3,
    range = 3.6,
    damage = 55,
  ): void {
    if (this.phase === 'ending_window_cutscene' || this.phase === 'part_a_complete') {
      return;
    }
    let bestRack = null;
    let bestDistSq = range * range;
    for (let i = 0; i < this.layout.racks.length; i++) {
      const rack = this.layout.racks[i];
      if (!rack.intact) continue;
      const dSq =
        (rack.position.x - pos.x) ** 2 +
        (rack.position.y + 1.5 - pos.y) ** 2 +
        (rack.position.z - pos.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestRack = rack;
      }
    }
    if (bestRack) {
      const broken = this.layout.damageRack(bestRack, damage, impulseDir);
      this.sound.playImpactCrash(bestRack.position, broken);
      this.particles.emitBurst(
        new THREE.Vector3(
          bestRack.position.x,
          bestRack.position.y + 1.5,
          bestRack.position.z,
        ),
        broken ? 20 : 10,
        0x38bdf8,
        broken ? 7.8 : 5.0,
        0.5,
        8,
        1.3,
      );
    }
  }

  public isDialogueChoiceActive(): boolean {
    return this.activeDialogueChoice !== null;
  }

  public isMarkGrabActive(): boolean {
    return this.markAttack === 'grab_throw' || this.playerGrabbed;
  }

  public selectDialogueTone(tone: DialogueTone): boolean {
    if (!this.activeDialogueChoice) return false;
    if (this.activeDialogueChoice.id === MISSION2_MARK_CHOICE.id) {
      this.activeDialogueChoice = null;
      incrementToneCountInSave(tone);
      this.sound.playUiClick();
      this.markReplyQueue = [...MISSION2_MARK_REPLIES[tone]];
      const first = this.markReplyQueue.shift();
      if (first) {
        this.setCutsceneLine(first);
      } else {
        this.beginBossFight();
      }
      return true;
    }
    return false;
  }

  public advanceDialogue(): void {
    if (this.activeDialogueChoice) return;

    if (this.phase === 'mark_intro_cutscene') {
      if (!this.markChoiceShown) {
        this.markChoiceShown = true;
        this.activeDialogueChoice = MISSION2_MARK_CHOICE;
        return;
      }
      if (this.markReplyQueue.length > 0) {
        const next = this.markReplyQueue.shift()!;
        this.setCutsceneLine(next);
        return;
      }
      this.introIndex++;
      if (this.introIndex >= MISSION2_PARTA_MARK_INTRO_LINES.length) {
        this.activeCutsceneLine = null;
        this.audioAdapter?.stopLine();
        this.beginBossFight();
      } else {
        this.setCutsceneLine(MISSION2_PARTA_MARK_INTRO_LINES[this.introIndex]);
      }
      return;
    }

    if (this.overpowerActive && this.overpowerPhase === 'catch') {
      this.executeOverpowerThrow();
    }
  }

  private setCutsceneLine(line: DialogueScriptLine | null): void {
    this.activeCutsceneLine = line;
    if (line) {
      this.audioAdapter?.playLine(toDialogueLineState(line));
    } else {
      this.audioAdapter?.stopLine();
    }
  }

  private showComms(line: DialogueScriptLine): void {
    this.activeComms = line;
    this.commsTimer = line.commsDurationSec ?? 5.5;
    this.audioAdapter?.playLine(toDialogueLineState(line));
  }

  private triggerConsoleBoot(): void {
    if (this.phase !== 'entry') return;
    this.phase = 'console_boot';
    this.phaseTimer = 0;
    this.layout.setConsoleState('scanning', this.realTimeSec);
    this.sound.playUiToggle();
    this.showComms(MISSION2_PARTA_CONSOLE_COMMS);
  }

  private startMarkIntroCutscene(playerController: PlayerController): void {
    this.phase = 'mark_intro_cutscene';
    this.phaseTimer = 0;
    this.introIndex = 0;
    this.activeComms = null;
    this.alarmIntensity = 0.72;
    this.layout.setConsoleState('alert', this.realTimeSec);

    // Position PHONIX cleanly facing the console / north drop zone
    playerController.setCutsceneLock(true, true);
    playerController.teleportTo(SPIRE_CENTER_X, 0.25, SPIRE_CENTER_Z + 4.4, Math.PI);

    // Ceiling collapse crash!
    this.layout.triggerCeilingCollapse();
    this.sound.playImpactCrash(new THREE.Vector3(SPIRE_CENTER_X, 6, SPIRE_CENTER_Z - 4.2), true);
    this.callbacks.onShakeCamera(0.65);
    this.particles.emitBurst(
      new THREE.Vector3(SPIRE_CENTER_X, 26, SPIRE_CENTER_Z - 4.2),
      32,
      0x38bdf8,
      9.0,
      0.85,
      10,
      2.0,
    );

    this.markPos.set(SPIRE_CENTER_X, 28, SPIRE_CENTER_Z - 4.2);
    this.markYaw = 0;
    this.markIsCrouched = true;
    this.markIsFlying = true;
    this.layout.markVisual.root.visible = true;
    this.layout.markVisual.root.position.copy(this.markPos);

    this.setCutsceneLine(MISSION2_PARTA_MARK_INTRO_LINES[0]);
  }

  private beginBossFight(): void {
    this.phase = 'boss_fight';
    this.phaseTimer = 0;
    this.bossElapsedSec = 0;
    this.markIsCrouched = false;
    this.markIsFlying = false;
    this.markHp = MARK_MAX_HP;
    this.markAttack = 'idle';
    this.markAttackCooldown = 0.85;
    this.playerHitsLanded = 0;
    this.overpowerCount = 0;
    this.overpowerActive = false;
    this.playerGrabbed = false;
    this.callbacks.onCheckpointReached?.('mission2_part_a_boss');
  }

  private handleMarkDamaged(event: DamageEvent): void {
    if (this.phase !== 'boss_fight' || this.overpowerActive) return;

    // Clamped at 75% HP — fight is unwinnable
    const rawDamage = Math.max(4, Math.round(event.amount * 0.55));
    this.markHp = Math.max(MARK_MIN_HP, this.markHp - rawDamage);
    this.markChargeGlow = Math.max(this.markChargeGlow, 0.35);

    // Blaze Fist & Quake deal reduced micro-stagger on Mark without opening him up
    if (event.isHeavyBreak && this.markAttack !== 'grab_throw' && !this.playerGrabbed) {
      this.markStaggerTimer = Math.max(this.markStaggerTimer, 0.18);
    }

    const hitPos = new THREE.Vector3(event.hitPoint.x, event.hitPoint.y, event.hitPoint.z);
    this.particles.emitBurst(hitPos, 10, 0x38bdf8, 5.2, 0.35, 6, 1.2);
    this.sound.playMeleeHit(hitPos);

    // Rate-limit continuous beams so 5 discrete hits feel responsive & clear
    if (this.realTimeSec - this.lastHitCountedAt >= 0.28) {
      this.lastHitCountedAt = this.realTimeSec;
      this.playerHitsLanded++;
      if (
        this.playerHitsLanded % HITS_PER_OVERPOWER === 0 &&
        this.overpowerCount < MISSION2_PARTA_OVERPOWER_LINES.length
      ) {
        this.triggerScriptedOverpower();
      }
    }
  }

  private triggerScriptedOverpower(): void {
    const lineIndex = this.overpowerCount;
    this.overpowerCount++;
    this.overpowerActive = true;
    this.overpowerPhase = 'catch';
    this.overpowerTimer = 0;
    this.markAttack = 'idle';
    this.playerGrabbed = false;
    this.markChargeGlow = 0.95;

    this.callbacks.onHitPause(0.085);
    this.callbacks.onShakeCamera(0.32);
    this.sound.playImpactCrash(this.markPos, false);

    const mid = this.markPos.clone().add(new THREE.Vector3(0, 1.3, 0));
    this.particles.spawnShockwave(mid, 0x38bdf8, 0.35, 3.6, 0.32);
    this.particles.emitBurst(mid, 18, 0x7dd3fc, 6.5, 0.45, 4, 1.2);

    this.setCutsceneLine(MISSION2_PARTA_OVERPOWER_LINES[lineIndex]);
  }

  private executeOverpowerThrow(): void {
    if (!this.overpowerActive || this.overpowerPhase !== 'throw' && this.overpowerPhase !== 'catch') {
      return;
    }
    this.overpowerPhase = 'throw';
    this.overpowerTimer = 0;
    this.activeCutsceneLine = null;
    this.audioAdapter?.stopLine();

    // Pick throw direction away from Mark toward nearest server rack or open wall
    const toCenter = new THREE.Vector3(
      SPIRE_CENTER_X - this.markPos.x,
      0,
      SPIRE_CENTER_Z - this.markPos.z,
    );
    if (toCenter.lengthSq() < 0.2) {
      toCenter.set(Math.sin(this.markYaw), 0, Math.cos(this.markYaw));
    }
    toCenter.normalize();
    this.overpowerThrowDir.copy(toCenter);

    const throwVel = toCenter.clone().multiplyScalar(25);
    throwVel.y = 5.4;

    this.callbacks.onHitPause(0.075);
    this.callbacks.onShakeCamera(0.56);
    this.sound.playHeavySlam(this.markPos);
    this.applyBossDamageToPlayer(14, throwVel);
  }

  private applyBossDamageToPlayer(
    amount: number,
    knockbackVel?: THREE.Vector3,
  ): void {
    this.callbacks.onDamagePlayer(amount, knockbackVel);
  }

  private startEndingWindowCutscene(playerController: PlayerController): void {
    if (
      this.phase === 'ending_window_cutscene' ||
      this.phase === 'part_a_complete'
    ) {
      return;
    }
    this.phase = 'ending_window_cutscene';
    this.endingSubPhase = 'grab_and_rush';
    this.endingTimer = 0;
    this.overpowerActive = false;
    this.playerGrabbed = false;
    this.activeCutsceneLine = null;
    this.markAttack = 'idle';
    this.markChargeGlow = 1.0;
    this.markIsFlying = true;
    this.markIsCrouched = false;

    playerController.setWorldBounds(SPIRE_EXTERIOR_BOUNDS);
    playerController.setCutsceneLock(true, true);

    // Position Mark & PHONIX south of center ready for the full-speed bullrush through the north windows
    this.markPos.set(SPIRE_CENTER_X, 6.2, SPIRE_CENTER_Z + 8.0);
    this.markYaw = Math.PI; // Facing North (-Z)
    this.layout.markVisual.root.position.copy(this.markPos);
    this.layout.markVisual.root.rotation.y = this.markYaw;
    playerController.teleportTo(SPIRE_CENTER_X, 6.2, SPIRE_CENTER_Z + 6.9, 0);
  }

  public update(
    dt: number,
    playerController: PlayerController,
    currentHealth: number,
    maxHealth: number,
  ): {
    cutsceneCamera?: CutsceneCameraOverride;
    activeDialogue: DialogueLineState | null;
    objective: MissionObjectiveState | null;
    interactionPrompt: string | null;
    shouldEndBossEarly?: boolean;
  } {
    if (this.disposed) {
      return {
        activeDialogue: null,
        objective: null,
        interactionPrompt: null,
      };
    }

    this.realTimeSec += dt;
    this.layout.updateVisuals(dt, this.realTimeSec);

    if (this.commsTimer > 0) {
      this.commsTimer = Math.max(0, this.commsTimer - dt);
      if (this.commsTimer <= 0) {
        this.activeComms = null;
      }
    }

    // Check if thrown dynamic props smash any server rack!
    const props = this.dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (!p.isSimulating || p.velocity.lengthSq() < 36) continue;
      for (let r = 0; r < this.layout.racks.length; r++) {
        const rack = this.layout.racks[r];
        if (!rack.intact) continue;
        const dSq =
          (p.mesh.position.x - rack.position.x) ** 2 +
          (p.mesh.position.y - (rack.position.y + 1.5)) ** 2 +
          (p.mesh.position.z - rack.position.z) ** 2;
        if (dSq < 2.2 * 2.2) {
          this.layout.damageRack(rack, 999, p.velocity);
          this.sound.playImpactCrash(rack.position, true);
          this.particles.emitBurst(
            new THREE.Vector3(rack.position.x, rack.position.y + 1.6, rack.position.z),
            20,
            0x38bdf8,
            7.2,
            0.55,
            8,
            1.4,
          );
          break;
        }
      }
    }

    // Phase state machine
    let cutsceneCamera: CutsceneCameraOverride | undefined;
    let objective: MissionObjectiveState | null = null;
    let interactionPrompt: string | null = null;

    if (this.phase === 'entry') {
      this.layout.setConsoleState('idle', this.realTimeSec);
      this.layout.updateObjectiveBeacon(this.layout.consolePos, this.realTimeSec);
      const dist = Math.hypot(
        playerController.position.x - this.layout.consolePos.x,
        playerController.position.z - this.layout.consolePos.z,
      );
      objective = {
        title: 'Reach the control console',
        detail: 'Access KILLA Spire core to locate an exit route',
        targetPos: {
          x: this.layout.consolePos.x,
          y: 1.5,
          z: this.layout.consolePos.z,
        },
        distanceMeters: Math.round(dist),
      };
      if (dist <= 3.5 && playerController.position.y <= 3.0) {
        this.triggerConsoleBoot();
      } else if (dist <= 4.8 && playerController.position.y <= 3.2) {
        interactionPrompt = 'Press E to access control console';
      }
    } else if (this.phase === 'console_boot') {
      this.phaseTimer += dt;
      this.layout.setConsoleState('scanning', this.realTimeSec);
      this.layout.updateObjectiveBeacon(null, this.realTimeSec);
      objective = {
        title: 'Hold position',
        detail: 'Dr. Hale is pulling the Spire exit route...',
      };
      if (this.phaseTimer >= 2.35) {
        this.startMarkIntroCutscene(playerController);
      }
    } else if (this.phase === 'mark_intro_cutscene') {
      this.phaseTimer += dt;
      this.layout.updateObjectiveBeacon(null, this.realTimeSec);
      // Drop Mark down onto floor with massive impact at ~0.42s
      if (this.markPos.y > 0.05) {
        this.markPos.y = Math.max(0.05, this.markPos.y - 68 * dt);
        if (this.markPos.y <= 0.06) {
          this.markPos.y = 0.05;
          this.markIsFlying = false;
          this.markIsCrouched = true;
          this.layout.revealFloorCracks(this.markPos);
          this.sound.playHeavySlam(this.markPos);
          this.callbacks.onShakeCamera(0.75);
          this.particles.spawnShockwave(
            new THREE.Vector3(this.markPos.x, 0.14, this.markPos.z),
            0x38bdf8,
            0.7,
            9.5,
            0.55,
          );
          this.particles.emitBurst(this.markPos, 28, 0x94a3b8, 8.5, 0.75, 10, 2.0);
        }
      }
      this.layout.markVisual.root.position.copy(this.markPos);
      this.layout.markVisual.root.rotation.y = this.markYaw;
      this.layout.markVisual.update(
        dt,
        'idle',
        0,
        this.markIsFlying,
        this.markIsCrouched,
        0.35,
        this.realTimeSec,
      );

      const shotId = this.activeCutsceneLine?.cameraShotId ?? 'mark_landing';
      if (shotId === 'phonix_standoff') {
        this.camPos.set(SPIRE_CENTER_X + 2.8, 1.9, SPIRE_CENTER_Z + 1.2);
        this.camLookAt.set(
          playerController.position.x,
          1.35,
          playerController.position.z,
        );
      } else if (shotId === 'mark_closeup') {
        this.camPos.set(this.markPos.x - 1.4, 2.15, this.markPos.z + 2.6);
        this.camLookAt.set(this.markPos.x, 1.85, this.markPos.z);
      } else {
        this.camPos.set(SPIRE_CENTER_X + 4.4, 2.4, SPIRE_CENTER_Z + 2.2);
        this.camLookAt.set(this.markPos.x, 1.35, this.markPos.z);
      }
      cutsceneCamera = this.camOverride;
    } else if (this.phase === 'boss_fight') {
      this.layout.updateObjectiveBeacon(null, this.realTimeSec);

      // Early ending if player drops below 15% health (Mark stops attacking, never kills)
      if (currentHealth < maxHealth * 0.15) {
        this.startEndingWindowCutscene(playerController);
      } else if (this.overpowerActive) {
        this.updateOverpowerMoment(dt, playerController);
        cutsceneCamera = this.camOverride;
      } else {
        this.bossElapsedSec += dt;
        // 90 seconds survival OR 3rd scripted overpower ends fight
        if (
          this.bossElapsedSec >= BOSS_SURVIVAL_SECONDS ||
          this.overpowerCount >= MISSION2_PARTA_OVERPOWER_LINES.length
        ) {
          this.startEndingWindowCutscene(playerController);
        } else {
          this.updateBossFightAI(dt, playerController);
        }
      }

      const secsLeft = Math.max(0, Math.ceil(BOSS_SURVIVAL_SECONDS - this.bossElapsedSec));
      objective = {
        title: 'Survive',
        detail: `Hold out against Vanguard · ${secsLeft}s remaining`,
        targetPos: {
          x: this.markPos.x,
          y: this.markPos.y + 1.2,
          z: this.markPos.z,
        },
        distanceMeters: Math.round(this.markPos.distanceTo(playerController.position)),
      };
    } else if (this.phase === 'ending_window_cutscene') {
      this.updateEndingCutscene(dt, playerController);
      cutsceneCamera = this.camOverride;
    }

    const activeDialogue = this.activeCutsceneLine
      ? toDialogueLineState(this.activeCutsceneLine)
      : this.activeComms
        ? toDialogueLineState(this.activeComms)
        : null;

    return {
      cutsceneCamera,
      activeDialogue,
      objective,
      interactionPrompt,
    };
  }

  private updateOverpowerMoment(
    dt: number,
    playerController: PlayerController,
  ): void {
    this.overpowerTimer += dt;
    playerController.setCutsceneLock(true, true);

    if (this.overpowerPhase === 'catch') {
      // Lock player right in front of Mark, fist caught!
      const forwardX = Math.sin(this.markYaw);
      const forwardZ = Math.cos(this.markYaw);
      playerController.teleportTo(
        this.markPos.x + forwardX * 1.45,
        this.markPos.y,
        this.markPos.z + forwardZ * 1.45,
        this.markYaw + Math.PI,
      );
      this.layout.markVisual.root.position.copy(this.markPos);
      this.layout.markVisual.root.rotation.y = this.markYaw;
      this.layout.markVisual.update(
        dt,
        'meleeStrike',
        0,
        this.markPos.y > 0.4,
        false,
        0.9,
        this.realTimeSec,
      );

      this.camPos.set(
        this.markPos.x + forwardZ * 3.1 + forwardX * 0.7,
        this.markPos.y + 1.85,
        this.markPos.z - forwardX * 3.1 + forwardZ * 0.7,
      );
      this.camLookAt.set(
        this.markPos.x + forwardX * 0.65,
        this.markPos.y + 1.35,
        this.markPos.z + forwardZ * 0.65,
      );

      if (this.overpowerTimer >= 2.5) {
        this.executeOverpowerThrow();
      }
    } else {
      // Brief camera follow after Mark throws PHONIX across the Spire
      this.layout.markVisual.update(
        dt,
        'idle',
        0,
        this.markPos.y > 0.4,
        false,
        0.35,
        this.realTimeSec,
      );
      this.camPos.lerp(
        new THREE.Vector3(
          playerController.position.x + 3.5,
          playerController.position.y + 2.5,
          playerController.position.z + 4.0,
        ),
        Math.min(1, dt * 8),
      );
      this.camLookAt.copy(playerController.position).add(new THREE.Vector3(0, 1, 0));

      if (this.overpowerTimer >= 0.45) {
        const rack = this.layout.smashNearestRack(
          playerController.position,
          this.overpowerThrowDir,
          5.5,
        );
        if (rack) {
          this.sound.playImpactCrash(rack.position, true);
          this.particles.emitBurst(rack.position, 22, 0x38bdf8, 8.0, 0.55, 8, 1.6);
        }
        this.overpowerActive = false;
        playerController.setCutsceneLock(false, false);

        if (this.overpowerCount >= MISSION2_PARTA_OVERPOWER_LINES.length) {
          this.startEndingWindowCutscene(playerController);
        }
      }
    }
  }

  private updateBossFightAI(
    dt: number,
    playerController: PlayerController,
  ): void {
    const pPos = playerController.position;
    this.markChargeGlow = Math.max(0, this.markChargeGlow - dt * 1.4);

    if (this.markStaggerTimer > 0) {
      this.markStaggerTimer = Math.max(0, this.markStaggerTimer - dt);
      this.markVel.multiplyScalar(Math.max(0, 1 - dt * 10));
      this.moveMarkInSpire(dt);
      this.syncMarkVisual(dt, 'idle');
      return;
    }

    // Update ground slam shockwave expansion
    if (this.markShockwaveActive) {
      this.markShockwaveRadius += 24 * dt;
      const distXZ = Math.hypot(
        pPos.x - this.markShockwaveOrigin.x,
        pPos.z - this.markShockwaveOrigin.z,
      );
      if (
        !this.markShockwaveHitPlayer &&
        Math.abs(distXZ - this.markShockwaveRadius) < 1.9 &&
        pPos.y < 2.9
      ) {
        this.markShockwaveHitPlayer = true;
        const push = new THREE.Vector3(
          pPos.x - this.markShockwaveOrigin.x,
          0,
          pPos.z - this.markShockwaveOrigin.z,
        );
        if (push.lengthSq() < 0.01) push.set(0, 0, 1);
        push.normalize().multiplyScalar(15);
        push.y = 7.5;
        this.callbacks.onHitPause(0.065);
        this.callbacks.onShakeCamera(0.45);
        this.applyBossDamageToPlayer(24, push);
      }
      if (this.markShockwaveRadius >= 24) {
        this.markShockwaveActive = false;
      }
    }

    // Grabbed-by-Mark state during Grab & Throw attack
    if (this.playerGrabbed) {
      this.markAttackTimer += dt;
      const fx = Math.sin(this.markYaw);
      const fz = Math.cos(this.markYaw);
      playerController.setCutsceneLock(true, true);
      playerController.teleportTo(
        this.markPos.x + fx * 1.1,
        this.markPos.y + 0.65,
        this.markPos.z + fz * 1.1,
        this.markYaw + Math.PI,
      );
      if (this.markAttackTimer >= 0.45) {
        this.playerGrabbed = false;
        playerController.setCutsceneLock(false, false);
        const dir = this.grabThrowTargetPos.clone().sub(this.markPos);
        dir.y = 0;
        if (dir.lengthSq() < 0.05) dir.set(fx, 0, fz);
        dir.normalize();
        const launch = dir.clone().multiplyScalar(25);
        launch.y = 5.2;
        this.callbacks.onHitPause(0.07);
        this.callbacks.onShakeCamera(0.52);
        this.sound.playImpactCrash(this.markPos, true);
        this.applyBossDamageToPlayer(26, launch);

        const smashed = this.layout.smashNearestRack(
          this.grabThrowTargetPos,
          dir,
          7.5,
        );
        if (smashed) {
          this.sound.playImpactCrash(smashed.position, true);
          this.particles.emitBurst(
            new THREE.Vector3(smashed.position.x, smashed.position.y + 1.5, smashed.position.z),
            24,
            0x38bdf8,
            8.5,
            0.55,
            8,
            1.6,
          );
        }
        this.markAttack = 'idle';
        this.markAttackCooldown = 1.15;
      }
      this.syncMarkVisual(dt, 'meleeStrike');
      return;
    }

    const toPlayer = pPos.clone().sub(this.markPos);
    const dist = toPlayer.length();
    const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);

    if (this.markAttack === 'idle') {
      // Smoothly face & pursue PHONIX (flying if player flies!)
      this.markYaw = targetYaw;
      const shouldFly = pPos.y > 1.6 || this.markPos.y > 0.5;
      this.markIsFlying = shouldFly;

      const chaseSpeed = shouldFly ? 12.2 : 8.8;
      if (dist > 2.8) {
        const dir = toPlayer.clone().normalize();
        this.markVel.lerp(dir.multiplyScalar(chaseSpeed), Math.min(1, dt * 6));
      } else {
        this.markVel.multiplyScalar(Math.max(0, 1 - dt * 8));
      }

      if (!shouldFly && this.markPos.y > 0.05) {
        this.markVel.y = -10;
      } else if (!shouldFly) {
        this.markPos.y = 0.05;
        this.markVel.y = 0;
      }

      this.moveMarkInSpire(dt);

      this.markAttackCooldown -= dt;
      if (this.markAttackCooldown <= 0) {
        this.chooseNextBossAttack(dist, pPos);
      }

      this.syncMarkVisual(dt, this.markVel.length() > 1.5 ? 'run' : 'idle');
      return;
    }

    if (this.markAttack === 'punch_combo') {
      this.markAttackTimer += dt;
      this.markYaw = targetYaw;
      this.markChargeGlow = 0.65;

      // Step toward player between combo punches
      if (dist > 2.2) {
        this.markVel.copy(toPlayer.normalize().multiplyScalar(11.0));
      } else {
        this.markVel.multiplyScalar(0.5);
      }
      this.moveMarkInSpire(dt);

      if (this.markAttackStage === 0 && this.markAttackTimer >= 0.34) {
        this.markAttackStage = 1;
        this.sound.playMeleeSwing();
        if (dist <= 4.1) {
          const kb = toPlayer.clone().normalize().multiplyScalar(13.5);
          kb.y = 4.2;
          this.callbacks.onHitPause(0.055);
          this.callbacks.onShakeCamera(0.36);
          this.sound.playMeleeHit(pPos);
          this.applyBossDamageToPlayer(18, kb);
        }
      } else if (this.markAttackStage === 1 && this.markAttackTimer >= 0.72) {
        this.markAttackStage = 2;
        this.sound.playMeleeSwing();
        if (dist <= 4.3) {
          const kb = toPlayer.clone().normalize().multiplyScalar(20.0);
          kb.y = 6.2;
          this.callbacks.onHitPause(0.075);
          this.callbacks.onShakeCamera(0.48);
          this.sound.playHeavySlam(pPos);
          this.applyBossDamageToPlayer(24, kb);
        }
      } else if (this.markAttackTimer >= 1.05) {
        this.markAttack = 'idle';
        this.markAttackCooldown = 0.85;
      }

      this.syncMarkVisual(dt, 'meleeStrike');
      return;
    }

    if (this.markAttack === 'flying_charge') {
      this.markAttackTimer += dt;
      this.markIsFlying = true;
      this.markChargeGlow = 1.0;

      if (this.markAttackStage === 0) {
        // 0.55s windup lock-on
        this.markYaw = targetYaw;
        this.markVel.set(0, Math.max(0, (pPos.y - this.markPos.y) * 2.5), 0);
        this.moveMarkInSpire(dt);
        if (this.markAttackTimer >= 0.55) {
          this.markAttackStage = 1;
          this.markAttackTimer = 0;
          this.markHitConnected = false;
          this.markChargeDir.copy(pPos).sub(this.markPos);
          if (this.markChargeDir.lengthSq() < 0.05) {
            this.markChargeDir.set(Math.sin(this.markYaw), 0, Math.cos(this.markYaw));
          }
          this.markChargeDir.normalize();
          this.sound.playTelekinesisThrow();
          this.particles.spawnShockwave(
            this.markPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
            0x38bdf8,
            0.4,
            4.2,
            0.35,
          );
        }
      } else {
        // High-speed bullrush across the room!
        this.markVel.copy(this.markChargeDir).multiplyScalar(33.0);
        this.moveMarkInSpire(dt);

        // Smash any server rack in Mark's flight path
        const hitRack = this.layout.smashNearestRack(this.markPos, this.markChargeDir, 2.4);
        if (hitRack) {
          this.sound.playImpactCrash(hitRack.position, true);
          this.callbacks.onShakeCamera(0.32);
          this.particles.emitBurst(hitRack.position, 18, 0x38bdf8, 7.5, 0.5, 8, 1.4);
        }

        if (!this.markHitConnected && this.markPos.distanceTo(pPos) <= 2.35) {
          this.markHitConnected = true;
          const kb = this.markChargeDir.clone().multiplyScalar(22.0);
          kb.y = 6.5;
          this.callbacks.onHitPause(0.08);
          this.callbacks.onShakeCamera(0.55);
          this.sound.playHeavySlam(pPos);
          this.applyBossDamageToPlayer(28, kb);
        }

        const rFromCenter = Math.hypot(
          this.markPos.x - SPIRE_CENTER_X,
          this.markPos.z - SPIRE_CENTER_Z,
        );
        if (this.markAttackTimer >= 0.68 || rFromCenter >= SPIRE_RADIUS - 2.3) {
          this.markVel.set(0, 0, 0);
          this.markAttack = 'idle';
          this.markAttackCooldown = 1.0;
        }
      }

      this.syncMarkVisual(dt, 'run');
      return;
    }

    if (this.markAttack === 'grab_throw') {
      this.markAttackTimer += dt;
      this.markYaw = targetYaw;
      this.markIsFlying = pPos.y > 1.4 || this.markPos.y > 0.5;
      this.markChargeGlow = 0.75;

      const lungeDir = toPlayer.clone().normalize();
      this.markVel.copy(lungeDir.multiplyScalar(15.5));
      this.moveMarkInSpire(dt);

      if (this.markPos.distanceTo(pPos) <= 2.7) {
        // Caught PHONIX! Pick nearest intact server rack as throw destination
        this.playerGrabbed = true;
        this.markAttackTimer = 0;
        const intact = this.layout.racks.filter((r) => r.intact);
        if (intact.length > 0) {
          const chosen = intact[Math.floor(Math.random() * intact.length)];
          this.grabThrowTargetPos.copy(chosen.position);
        } else {
          this.grabThrowTargetPos.set(
            SPIRE_CENTER_X + Math.sin(this.markYaw) * 16,
            0,
            SPIRE_CENTER_Z + Math.cos(this.markYaw) * 16,
          );
        }
      } else if (this.markAttackTimer >= 1.15) {
        this.markAttack = 'idle';
        this.markAttackCooldown = 0.8;
      }

      this.syncMarkVisual(dt, 'combatAim');
      return;
    }

    if (this.markAttack === 'ground_slam') {
      this.markAttackTimer += dt;
      this.markChargeGlow = 0.9;

      if (this.markAttackStage === 0) {
        // Rise up for leap windup
        this.markIsFlying = true;
        this.markVel.set(toPlayer.x * 0.8, 12.0, toPlayer.z * 0.8);
        this.moveMarkInSpire(dt);
        if (this.markAttackTimer >= 0.42) {
          this.markAttackStage = 1;
          this.markAttackTimer = 0;
        }
      } else if (this.markAttackStage === 1) {
        // Plummet down onto Spire floor
        this.markVel.set(0, -34.0, 0);
        this.moveMarkInSpire(dt);
        if (this.markPos.y <= 0.1) {
          this.markPos.y = 0.05;
          this.markVel.set(0, 0, 0);
          this.markIsFlying = false;
          this.markAttackStage = 2;
          this.markAttackTimer = 0;

          this.markShockwaveActive = true;
          this.markShockwaveRadius = 1.0;
          this.markShockwaveOrigin.copy(this.markPos);
          this.markShockwaveHitPlayer = false;

          this.sound.playHeavySlam(this.markPos);
          this.callbacks.onShakeCamera(0.6);
          this.particles.spawnShockwave(
            new THREE.Vector3(this.markPos.x, 0.15, this.markPos.z),
            0x38bdf8,
            0.9,
            22.0,
            0.78,
          );
          this.particles.emitBurst(this.markPos, 28, 0x7dd3fc, 9.5, 0.65, 9, 2.0);
        }
      } else if (this.markAttackTimer >= 0.45) {
        this.markAttack = 'idle';
        this.markAttackCooldown = 1.05;
      }

      this.syncMarkVisual(dt, 'meleeStrike');
    }
  }

  private chooseNextBossAttack(dist: number, playerPos: THREE.Vector3): void {
    this.markAttackTimer = 0;
    this.markAttackStage = 0;

    if (dist <= 4.0) {
      const r = Math.random();
      if (r < 0.42) {
        this.markAttack = 'grab_throw';
      } else if (r < 0.78) {
        this.markAttack = 'punch_combo';
      } else {
        this.markAttack = 'ground_slam';
      }
      return;
    }

    if (dist > 8.5 || playerPos.y > 4.5) {
      this.markAttack = Math.random() < 0.68 ? 'flying_charge' : 'ground_slam';
      return;
    }

    const r = Math.random();
    if (r < 0.36) {
      this.markAttack = 'punch_combo';
    } else if (r < 0.68) {
      this.markAttack = 'flying_charge';
    } else {
      this.markAttack = 'ground_slam';
    }
  }

  private moveMarkInSpire(dt: number): void {
    this.markPos.addScaledVector(this.markVel, dt);
    this.markPos.y = THREE.MathUtils.clamp(this.markPos.y, 0.05, 25.5);

    const dx = this.markPos.x - SPIRE_CENTER_X;
    const dz = this.markPos.z - SPIRE_CENTER_Z;
    const r = Math.hypot(dx, dz);
    const maxR = SPIRE_RADIUS - 2.0;
    if (r > maxR) {
      this.markPos.x = SPIRE_CENTER_X + (dx / r) * maxR;
      this.markPos.z = SPIRE_CENTER_Z + (dz / r) * maxR;
    }
  }

  private syncMarkVisual(dt: number, pose: HumanoidPose): void {
    this.layout.markVisual.root.position.copy(this.markPos);
    this.layout.markVisual.root.rotation.y = this.markYaw;
    this.layout.markVisual.update(
      dt,
      pose,
      this.markVel.length(),
      this.markIsFlying,
      this.markIsCrouched,
      this.markChargeGlow,
      this.realTimeSec,
    );
  }

  private updateEndingCutscene(
    dt: number,
    playerController: PlayerController,
  ): void {
    this.endingTimer += dt;

    if (this.endingSubPhase === 'grab_and_rush') {
      // Mark grabs PHONIX by the collar and rockets straight North across the Spire toward the windows!
      const speed = 34.0;
      this.markPos.z -= speed * dt;
      this.markPos.y = THREE.MathUtils.lerp(this.markPos.y, 8.2, dt * 4);
      this.layout.markVisual.root.position.copy(this.markPos);
      this.layout.markVisual.root.rotation.y = Math.PI;
      this.layout.markVisual.update(dt, 'run', speed, true, false, 1.0, this.realTimeSec);

      playerController.teleportTo(
        this.markPos.x,
        this.markPos.y + 0.15,
        this.markPos.z - 1.05,
        0,
      );

      this.camPos.set(this.markPos.x + 4.8, this.markPos.y + 1.8, this.markPos.z - 6.5);
      this.camLookAt.set(this.markPos.x, this.markPos.y + 0.9, this.markPos.z);

      if (this.markPos.z <= SPIRE_CENTER_Z - SPIRE_RADIUS + 1.2) {
        this.endingSubPhase = 'window_shatter';
        this.endingTimer = 0;
        this.layout.triggerWindowShatter();
        this.sound.playGlassCascadeShatter();
        this.sound.playImpactCrash(this.markPos, true);
        this.callbacks.onShakeCamera(0.85);
        this.particles.emitBurst(this.markPos, 36, 0xbae6fd, 12, 0.9, 6, 1.8);
      }
    } else if (this.endingSubPhase === 'window_shatter') {
      // Burst straight out through the shattered glass into the open night sky
      this.markPos.z -= 28 * dt;
      this.layout.markVisual.root.position.copy(this.markPos);
      this.layout.markVisual.update(dt, 'run', 28, true, false, 0.8, this.realTimeSec);
      playerController.teleportTo(
        this.markPos.x,
        this.markPos.y + 0.15,
        this.markPos.z - 1.15,
        0,
      );

      // Exterior camera outside the Tower looking back at the shattering window!
      this.camPos.set(
        SPIRE_CENTER_X + 12,
        6.5,
        SPIRE_CENTER_Z - SPIRE_RADIUS - 26,
      );
      this.camLookAt.set(this.markPos.x, this.markPos.y + 0.8, this.markPos.z);

      if (this.endingTimer >= 0.72) {
        this.endingSubPhase = 'exterior_fall';
        this.endingTimer = 0;
        this.fallStartPos.copy(playerController.position);
        this.showComms(MISSION2_PARTA_HALE_FALL_COMMS);
      }
    } else if (this.endingSubPhase === 'exterior_fall') {
      // Mark hovers outside Tower while PHONIX begins to plummet 90 floors above Meridian City!
      this.layout.markVisual.update(dt, 'idle', 0, true, false, 0.3, this.realTimeSec);

      const fallT = this.endingTimer;
      const dropY = this.fallStartPos.y - 0.5 * 22 * fallT * fallT;
      const driftZ = this.fallStartPos.z - 8 * fallT;
      playerController.teleportTo(this.fallStartPos.x, dropY, driftZ, 0);

      // Camera frames PHONIX falling against the illuminated night city skyline far below
      this.camPos.set(
        this.fallStartPos.x + 7.5,
        Math.max(dropY + 8.5, -18),
        driftZ - 14,
      );
      this.camLookAt.set(this.fallStartPos.x, dropY, driftZ);

      if (this.endingTimer >= 3.2) {
        this.endingSubPhase = 'fade_black';
        this.endingTimer = 0;
      }
    } else if (this.endingSubPhase === 'fade_black') {
      this.fadeOutAlpha = Math.min(1, this.endingTimer / 1.0);
      const fallT = 3.2 + this.endingTimer;
      const dropY = this.fallStartPos.y - 0.5 * 22 * fallT * fallT;
      playerController.teleportTo(this.fallStartPos.x, dropY, this.fallStartPos.z - 25, 0);
      this.camLookAt.set(this.fallStartPos.x, dropY, this.fallStartPos.z - 25);

      if (this.endingTimer >= 1.1) {
        this.phase = 'part_a_complete';
        this.activeComms = null;
        this.callbacks.onCheckpointReached?.('mission2_part_a_complete');
      }
    }
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    const anchors = this.layout.glowAnchors;
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      pool.submitAnchor(a.x, a.y, a.z, a.groundY, a.colorHex, a.size, a.range);
    }
    if (this.markShockwaveActive) {
      pool.submitAnchor(
        this.markShockwaveOrigin.x,
        0.5,
        this.markShockwaveOrigin.z,
        0,
        0x38bdf8,
        4.2,
        Math.max(6, this.markShockwaveRadius),
      );
    }
  }

  public getTelemetrySummary(
    playerPos: THREE.Vector3,
    interactionPrompt: string | null,
    gameOver: boolean,
  ): MissionTelemetry {
    const objective: MissionObjectiveState | null =
      this.phase === 'entry'
        ? {
            title: 'Reach the control console',
            detail: 'Access KILLA Spire core to locate an exit route',
            targetPos: {
              x: this.layout.consolePos.x,
              y: 1.5,
              z: this.layout.consolePos.z,
            },
            distanceMeters: Math.round(
              Math.hypot(
                playerPos.x - this.layout.consolePos.x,
                playerPos.z - this.layout.consolePos.z,
              ),
            ),
          }
        : this.phase === 'console_boot'
          ? {
              title: 'Hold position',
              detail: 'Dr. Hale is pulling the Spire exit route...',
            }
          : this.phase === 'boss_fight'
            ? {
                title: 'Survive',
                detail: `Hold out against Vanguard · ${Math.max(0, Math.ceil(BOSS_SURVIVAL_SECONDS - this.bossElapsedSec))}s`,
                targetPos: {
                  x: this.markPos.x,
                  y: this.markPos.y + 1.2,
                  z: this.markPos.z,
                },
                distanceMeters: Math.round(this.markPos.distanceTo(playerPos)),
              }
            : null;

    return {
      mode: 'mission2_part_a',
      cutsceneActive: this.isInputBlocked(),
      partAComplete: false,
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: this.isFlightAllowed(),
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: false,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver,
      fadeOutAlpha: this.fadeOutAlpha,
      partLabel: 'Mission 2 · Server Spire',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason: null,
      objective,
      activeDialogue: this.activeCutsceneLine
        ? toDialogueLineState(this.activeCutsceneLine)
        : this.activeComms
          ? toDialogueLineState(this.activeComms)
          : null,
      interactionPrompt,
      holdInteractProgress: null,
      guardsNeutralized: 0,
      totalGuards: 0,
      doorsBreached: 0,
      elapsedSeconds: Number(this.bossElapsedSec.toFixed(1)),
      bossBar: this.getActiveBossBar(),
      toBeContinued: false,
      survivalSecondsRemaining:
        this.phase === 'boss_fight'
          ? Math.max(0, Math.ceil(BOSS_SURVIVAL_SECONDS - this.bossElapsedSec))
          : null,
      activeDialogueChoice: this.activeDialogueChoice,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.parryUnsub?.();
    this.parryUnsub = undefined;
    this.audioAdapter?.stopLine();
    for (const p of this.spawnedProps) {
      this.dynamicObjects.unregisterProp(p.id);
      this.collision.removeBoxes(p.colliderIds);
      p.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            for (const mat of m.material) mat.dispose();
          } else {
            m.material.dispose();
          }
        }
      });
    }
    this.layout.dispose();
  }
}
