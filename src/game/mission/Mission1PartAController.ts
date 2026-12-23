import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { EnemyAttackCallback, EnemyEntity } from '../enemies/EnemyEntity';
import { SharedHumanoidGeometries } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import {
  DialogueLineState,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from '../world/DynamicObjectManager';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  MISSION1_PARTA_FIRST_GUARD_COMMS,
  MISSION1_PARTA_FLIGHT_LOCKED_COMMS,
  MISSION1_PARTA_OPENING_CUTSCENE,
  MISSION1_PARTA_WAKE_COMMS,
} from './DialogueData';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import {
  buildKillaLabLevel,
  KillaLabLayout,
  LAB_BOUNDS,
  SealedLabDoor,
} from './KillaLabBuilder';

export type Mission1PartAPhase =
  | 'cutscene'
  | 'quake_shatter'
  | 'gameplay'
  | 'complete';

export interface Mission1PartACallbacks {
  fireProjectile: EnemyAttackCallback['fireProjectile'];
  heavySlam: EnemyAttackCallback['heavySlam'];
  onShakeCamera: (amount: number) => void;
  onAudioEvent?: (line: DialogueScriptLine) => void;
  onCheckpointReached?: (checkpoint: 'mission1_part_a_labs' | 'mission1_part_a_security') => void;
}

const KNOCKOUT_HOLD_DURATION = 1.0;
const DOOR_TEAR_RANGE = 3.25;
const KNOCKOUT_RANGE = 2.65;
const ATRIUM_COMPLETE_RADIUS = 3.6;

export class Mission1PartAController {
  public readonly root = new THREE.Group();
  private readonly sharedGeos = new SharedHumanoidGeometries();
  private readonly layout: KillaLabLayout;
  private readonly guards: EnemyEntity[] = [];

  private phase: Mission1PartAPhase = 'cutscene';
  private cutsceneIndex = 0;
  private quakeTimer = 0;
  private tankCracked = false;
  private tankShattered = false;
  private elapsedSec = 0;
  private gameplayElapsedSec = 0;

  private activeComms: DialogueScriptLine | null = null;
  private commsTimer = 0;
  private commsQueue: DialogueScriptLine[] = [];

  private hasPlayedFlightLockedComms = false;
  private hasPlayedFirstGuardComms = false;
  private holdKnockoutTimer = 0;
  private holdKnockoutTargetId: string | null = null;
  private doorsBreachedCount = 0;
  private alarmIntensity = 0;
  private audioAdapter?: DialogueAudioAdapter;
  private disposed = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects: DynamicObjectManager,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
    private readonly callbacks: Mission1PartACallbacks,
    audioAdapter?: DialogueAudioAdapter,
  ) {
    this.root.name = 'Mission1PartARoot';
    this.audioAdapter = audioAdapter;
    this.layout = buildKillaLabLevel(scene, collision, dynamicObjects);
    scene.add(this.root);

    // Build all 10 mind-controlled, non-lethal KILLA lab guards
    const enemyCallbacks: EnemyAttackCallback = {
      fireProjectile: callbacks.fireProjectile,
      heavySlam: callbacks.heavySlam,
      onDefeated: () => {
        // Non-lethal takedown handled inside EnemyEntity.knockOut()
      },
    };

    for (let i = 0; i < this.layout.guardSpawns.length; i++) {
      const sp = this.layout.guardSpawns[i];
      const guard = new EnemyEntity(
        sp.id,
        'standard',
        sp.spawnPos,
        sp.patrolPoints,
        this.sharedGeos,
        collision,
        particles,
        sound,
        enemyCallbacks,
        {
          mindControlled: true,
          nonLethalOnly: true,
          frozen: Boolean(sp.frozenInitially),
          syncClockOffset: i * 0.12,
          worldBounds: LAB_BOUNDS,
        },
      );
      guard.facingYaw = sp.facingYaw;
      this.guards.push(guard);
      this.root.add(guard.rig.root);
    }

    // Apply initial cutscene beat state (Lab 7 tank suspended, Voss holo hidden initially)
    this.applyCutsceneLineSideEffects(MISSION1_PARTA_OPENING_CUTSCENE[0]);
  }

  public setAudioAdapter(adapter?: DialogueAudioAdapter): void {
    this.audioAdapter = adapter;
  }

  public setupPlayerForOpening(playerController: PlayerController): void {
    // PHONIX floats inside the Lab 7 amber containment tank during opening cutscene
    playerController.setWorldBounds(LAB_BOUNDS);
    playerController.setSpawnPoint(0, 0.2, -3203.2, Math.PI);
    playerController.teleportTo(
      this.layout.tank.position.x,
      0.88,
      this.layout.tank.position.z,
      0,
    );
    playerController.setCutsceneLock(true, true);
  }

  public startAtCheckpoint(
    checkpoint: 'mission1_part_a_labs' | 'mission1_part_a_security',
    playerController: PlayerController,
  ): void {
    // Skip tank cutscene and place PHONIX directly into lab gameplay at the saved checkpoint
    this.layout.crackTank();
    this.layout.tank.isShattered = true;
    this.layout.tank.intactGlass.visible = false;
    this.layout.tank.crackedGlass.visible = false;
    this.layout.tank.amberCore.visible = false;
    this.layout.tank.fluidMat.opacity = 0;
    this.layout.vossHologram.setVisibilityStrength(0);
    this.phase = 'gameplay';
    this.alarmIntensity = 0.25;
    this.layout.setAlarmState(true, 0.65);

    for (let i = 0; i < this.guards.length; i++) {
      this.guards[i].frozen = false;
    }

    playerController.setWorldBounds(LAB_BOUNDS);
    playerController.setCutsceneLock(false, false);

    if (checkpoint === 'mission1_part_a_security') {
      // Pre-breach Lab 7 and Lab 8 blast doors so Security Hub progression matches
      for (let i = 0; i < 2 && i < this.layout.sealedDoors.length; i++) {
        const door = this.layout.sealedDoors[i];
        if (!door.breached) {
          door.breached = true;
          door.animating = false;
          door.doorGroup.visible = false;
          door.redLedMat.color.setHex(0x16a34a);
          this.collision.removeBox(door.colliderId);
          this.doorsBreachedCount++;
        }
      }
      const secSpawnZ = this.layout.sealedDoors[1]
        ? this.layout.sealedDoors[1].position.z - 3.0
        : -3254;
      playerController.setSpawnPoint(0, 0.25, secSpawnZ, Math.PI);
      playerController.teleportTo(0, 0.25, secSpawnZ, Math.PI);
    } else {
      playerController.setSpawnPoint(0, 0.25, -3203.2, Math.PI);
      playerController.teleportTo(0, 0.25, -3203.2, Math.PI);
      this.enqueueComms(MISSION1_PARTA_WAKE_COMMS, true);
    }
  }

  public respawnPlayerInLabs(playerController: PlayerController): void {
    if (this.phase === 'cutscene' || this.phase === 'quake_shatter') return;
    playerController.setWorldBounds(LAB_BOUNDS);
    playerController.setSpawnPoint(0, 0.2, -3203.2, Math.PI);
    playerController.resetToSpawn();
  }

  public getGuards(): readonly EnemyEntity[] {
    return this.guards;
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'cutscene' ||
      this.phase === 'quake_shatter' ||
      this.phase === 'complete'
    );
  }

  public isComplete(): boolean {
    return this.phase === 'complete';
  }

  public getAlarmIntensity(): number {
    return this.alarmIntensity;
  }

  public notifyFlightLockedAttempt(): void {
    if (this.phase !== 'gameplay') return;
    if (!this.hasPlayedFlightLockedComms) {
      this.hasPlayedFlightLockedComms = true;
      this.enqueueComms(MISSION1_PARTA_FLIGHT_LOCKED_COMMS, true);
    } else if (!this.activeComms) {
      this.enqueueComms(MISSION1_PARTA_FLIGHT_LOCKED_COMMS, false);
    }
  }

  private enqueueComms(line: DialogueScriptLine, priority = false): void {
    if (priority) {
      this.activeComms = line;
      this.commsTimer = line.commsDurationSec ?? 6.5;
      this.playDialogueAudio(line);
      return;
    }
    if (!this.activeComms) {
      this.activeComms = line;
      this.commsTimer = line.commsDurationSec ?? 6.5;
      this.playDialogueAudio(line);
    } else {
      this.commsQueue.push(line);
    }
  }

  private playDialogueAudio(line: DialogueScriptLine): void {
    this.audioAdapter?.playLine(toDialogueLineState(line));
    this.callbacks.onAudioEvent?.(line);
  }

  private applyCutsceneLineSideEffects(line: DialogueScriptLine): void {
    if (line.eventId === 'voss_appear') {
      this.layout.vossHologram.setVisibilityStrength(1);
      this.sound.playUiToggle();
    } else if (line.eventId === 'voss_fade') {
      this.layout.vossHologram.setVisibilityStrength(0);
    }
    this.playDialogueAudio(line);
  }

  public advanceDialogue(): void {
    if (this.phase === 'cutscene') {
      this.sound.playUiClick();
      if (this.cutsceneIndex < MISSION1_PARTA_OPENING_CUTSCENE.length - 1) {
        this.cutsceneIndex++;
        this.applyCutsceneLineSideEffects(
          MISSION1_PARTA_OPENING_CUTSCENE[this.cutsceneIndex],
        );
      } else {
        // Begin tank shatter & emergency blackout quake sequence
        this.phase = 'quake_shatter';
        this.quakeTimer = 0;
        this.tankCracked = false;
        this.tankShattered = false;
        this.audioAdapter?.stopLine();
        this.sound.playExplosionAt(4, 'medium', this.layout.tank.position);
      }
      return;
    }

    if (this.phase === 'gameplay' && this.activeComms) {
      this.sound.playUiClick();
      this.advanceCommsQueue();
    }
  }

  private advanceCommsQueue(): void {
    this.audioAdapter?.stopLine();
    if (this.commsQueue.length > 0) {
      const next = this.commsQueue.shift()!;
      this.activeComms = next;
      this.commsTimer = next.commsDurationSec ?? 6.5;
      this.playDialogueAudio(next);
    } else {
      this.activeComms = null;
      this.commsTimer = 0;
    }
  }

  public getNearestSealedDoor(playerPos: THREE.Vector3): SealedLabDoor | null {
    let best: SealedLabDoor | null = null;
    let bestDistSq = DOOR_TEAR_RANGE * DOOR_TEAR_RANGE;
    for (let i = 0; i < this.layout.sealedDoors.length; i++) {
      const door = this.layout.sealedDoors[i];
      if (door.breached) continue;
      const dx = door.position.x - playerPos.x;
      const dz = door.position.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = door;
      }
    }
    return best;
  }

  public tryTearOpenDoor(playerController: PlayerController): boolean {
    if (this.phase !== 'gameplay') return false;
    const door = this.getNearestSealedDoor(playerController.position);
    if (!door) return false;

    door.breached = true;
    door.animating = true;
    door.animTime = 0;
    door.redLedMat.color.setHex(0x16a34a);
    this.doorsBreachedCount++;

    // Remove physical barrier immediately
    this.collision.removeBox(door.colliderId);

    // Rip & throw door cleanly down the corridor away from PHONIX
    const pushDirZ =
      door.position.z <= playerController.position.z ? -1 : 1;
    const sideDirX = door.position.x <= 0 ? -1 : 1;
    door.throwVel.set(sideDirX * 5.2, 4.8, pushDirZ * 10.5);
    door.spinVel.set(
      (Math.random() - 0.5) * 4.5,
      (Math.random() - 0.5) * 6.0,
      sideDirX * 5.0,
    );

    const sparkPos = new THREE.Vector3(door.position.x, 1.4, door.position.z);
    this.particles.emitBurst(sparkPos, 24, 0xfbbf24, 8.5, 0.55, 11, 2.2);
    this.particles.spawnShockwave(sparkPos, 0xff7b00, 0.35, 3.6, 0.32, Math.PI / 2);
    this.sound.playImpactCrash(sparkPos, true);
    this.callbacks.onShakeCamera(0.32);

    // Nearby guards investigate the noise
    for (let i = 0; i < this.guards.length; i++) {
      const g = this.guards[i];
      if (!g.isAlive() || g.frozen) continue;
      if (g.position.distanceTo(sparkPos) < 18) {
        g.receiveDisturbance(sparkPos.x, sparkPos.y, sparkPos.z, 'explosion');
      }
    }
    if (this.doorsBreachedCount === 2) {
      this.callbacks.onCheckpointReached?.('mission1_part_a_security');
    }
    return true;
  }

  public getNearestKnockoutCandidate(playerPos: THREE.Vector3): EnemyEntity | null {
    if (this.phase !== 'gameplay') return null;
    let best: EnemyEntity | null = null;
    let bestDistSq = KNOCKOUT_RANGE * KNOCKOUT_RANGE;
    for (let i = 0; i < this.guards.length; i++) {
      const g = this.guards[i];
      if (!g.canBeKnockedOut()) continue;
      const dx = g.position.x - playerPos.x;
      const dz = g.position.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = g;
      }
    }
    return best;
  }

  public update(
    dt: number,
    playerController: PlayerController,
    isInteractHeld: boolean,
  ): {
    cutsceneCamera: CutsceneCameraOverride | undefined;
    objective: MissionObjectiveState;
    activeDialogue: DialogueLineState | null;
    interactionPrompt: string | null;
    holdInteractProgress: { label: string; progress: number } | null;
    guardsNeutralized: number;
    totalGuards: number;
    doorsBreached: number;
    elapsedSeconds: number;
  } {
    this.elapsedSec += dt;

    // 1. Update Phase State Machine
    let cutsceneCamera: CutsceneCameraOverride | undefined;

    if (this.phase === 'cutscene') {
      const activeLine = MISSION1_PARTA_OPENING_CUTSCENE[this.cutsceneIndex];
      const shot =
        this.layout.cutsceneShots[activeLine.cameraShotId ?? 'tank_wide'];
      if (shot) {
        const subtleFloatY = Math.sin(this.elapsedSec * 1.1) * 0.04;
        cutsceneCamera = {
          enabled: true,
          position: new THREE.Vector3(
            shot.position.x,
            shot.position.y + subtleFloatY,
            shot.position.z,
          ),
          lookAt: shot.lookAt,
          fov: shot.fov,
        };
      }
      this.alarmIntensity = 0;
      this.layout.setAlarmState(false, 0);
      // Gentle hover inside tank
      playerController.position.y = 0.88 + Math.sin(this.elapsedSec * 1.4) * 0.05;
    } else if (this.phase === 'quake_shatter') {
      this.quakeTimer += dt;
      const alarmFlash = 0.45 + 0.55 * Math.abs(Math.sin(this.quakeTimer * 13.5));
      this.alarmIntensity = alarmFlash;
      this.layout.setAlarmState(true, alarmFlash);
      this.callbacks.onShakeCamera(0.26);

      const closeShot = this.layout.cutsceneShots.tank_close;
      if (closeShot) {
        const jitterX = (Math.random() - 0.5) * 0.14;
        const jitterY = (Math.random() - 0.5) * 0.11;
        cutsceneCamera = {
          enabled: true,
          position: new THREE.Vector3(
            closeShot.position.x + jitterX,
            closeShot.position.y + jitterY,
            closeShot.position.z,
          ),
          lookAt: closeShot.lookAt,
          fov: closeShot.fov,
        };
      }

      if (!this.tankCracked && this.quakeTimer >= 0.42) {
        this.tankCracked = true;
        this.layout.crackTank();
        this.sound.playPropShatter();
      }

      if (!this.tankShattered && this.quakeTimer >= 1.42) {
        this.tankShattered = true;
        this.layout.shatterTank(this.particles);
        this.sound.playPropShatter();
        this.sound.playImpactCrash(this.layout.tank.position, true);
        // Drop PHONIX cleanly onto the Lab 7 floor just in front of tank plinth
        playerController.teleportTo(0, 0.25, -3203.2, Math.PI);
        playerController.setCutsceneLock(false, false);
      }

      if (this.quakeTimer >= 2.25) {
        this.phase = 'gameplay';
        this.alarmIntensity = 0.25;
        this.layout.setAlarmState(true, 0.65);
        // Release frozen KAI guard to investigate
        for (let i = 0; i < this.guards.length; i++) {
          this.guards[i].frozen = false;
        }
        this.enqueueComms(MISSION1_PARTA_WAKE_COMMS, true);
        this.callbacks.onCheckpointReached?.('mission1_part_a_labs');
      }
    } else if (this.phase === 'gameplay') {
      this.gameplayElapsedSec += dt;
      // Subtle pulsing emergency wing lighting
      const pulse = 0.48 + 0.38 * Math.sin(this.elapsedSec * 3.1);
      this.alarmIntensity = pulse * 0.35;
      this.layout.setAlarmState(true, pulse);

      if (this.activeComms) {
        this.commsTimer -= dt;
        if (this.commsTimer <= 0) {
          this.advanceCommsQueue();
        }
      }

      // Check Atrium double-door arrival
      const pPos = playerController.position;
      const distAtrium = Math.hypot(
        pPos.x - this.layout.atriumTriggerPos.x,
        pPos.z - this.layout.atriumTriggerPos.z,
      );
      if (distAtrium <= ATRIUM_COMPLETE_RADIUS) {
        this.phase = 'complete';
        playerController.clearInputs();
        this.audioAdapter?.stopLine();
        this.sound.playUiToggle();
      }
    }

    // 2. Update All Lab Guards & Detect First Combat For HALE Comms
    const pPos = playerController.position;
    const isPlayerAlive = playerController.health > 0;
    for (let i = 0; i < this.guards.length; i++) {
      const guard = this.guards[i];
      guard.update(dt, pPos, isPlayerAlive);

      if (
        this.phase === 'gameplay' &&
        !this.hasPlayedFirstGuardComms &&
        (guard.isActivelyHostile() ||
          guard.isStunned() ||
          guard.health < guard.maxHealth)
      ) {
        this.hasPlayedFirstGuardComms = true;
        this.enqueueComms(MISSION1_PARTA_FIRST_GUARD_COMMS, true);
      }
    }

    // 3. Handle Non-Lethal "Hold E to knock out" Progression
    let interactionPrompt: string | null = null;
    let holdInteractProgress: { label: string; progress: number } | null = null;

    if (this.phase === 'gameplay') {
      const koTarget = this.getNearestKnockoutCandidate(pPos);
      const sealedDoor = this.getNearestSealedDoor(pPos);

      if (koTarget) {
        interactionPrompt = 'Hold E to knock out';
        if (isInteractHeld) {
          if (this.holdKnockoutTargetId !== koTarget.id) {
            this.holdKnockoutTargetId = koTarget.id;
            this.holdKnockoutTimer = 0;
          }
          this.holdKnockoutTimer += dt;
          const pct = THREE.MathUtils.clamp(
            this.holdKnockoutTimer / KNOCKOUT_HOLD_DURATION,
            0,
            1,
          );
          holdInteractProgress = { label: 'Hold E to knock out', progress: pct };
          if (this.holdKnockoutTimer >= KNOCKOUT_HOLD_DURATION) {
            koTarget.knockOut();
            this.holdKnockoutTimer = 0;
            this.holdKnockoutTargetId = null;
            holdInteractProgress = null;
            this.callbacks.onShakeCamera(0.14);
          }
        } else {
          this.holdKnockoutTimer = 0;
          this.holdKnockoutTargetId = null;
        }
      } else {
        this.holdKnockoutTimer = 0;
        this.holdKnockoutTargetId = null;
        if (sealedDoor) {
          interactionPrompt = 'Press E to tear open';
        }
      }
    }

    // 4. Compute Objective & World Beacon Target
    const objective = this.computeObjective(pPos);
    const beaconPos =
      this.phase === 'gameplay' && objective.targetPos
        ? new THREE.Vector3(
            objective.targetPos.x,
            objective.targetPos.y,
            objective.targetPos.z,
          )
        : null;
    this.layout.updateVisuals(this.elapsedSec, dt, beaconPos);

    // 5. Compute Active Dialogue Line Telemetry
    let activeDialogue: DialogueLineState | null = null;
    if (this.phase === 'cutscene') {
      activeDialogue = toDialogueLineState(
        MISSION1_PARTA_OPENING_CUTSCENE[this.cutsceneIndex],
      );
    } else if (this.phase === 'gameplay' && this.activeComms) {
      activeDialogue = toDialogueLineState(this.activeComms);
    }

    let neutralizedCount = 0;
    for (let i = 0; i < this.guards.length; i++) {
      if (this.guards[i].isKnockedOut() || this.guards[i].isStunned()) {
        neutralizedCount++;
      }
    }

    return {
      cutsceneCamera,
      objective,
      activeDialogue,
      interactionPrompt,
      holdInteractProgress,
      guardsNeutralized: neutralizedCount,
      totalGuards: this.guards.length,
      doorsBreached: this.doorsBreachedCount,
      elapsedSeconds: this.gameplayElapsedSec,
    };
  }

  private computeObjective(playerPos: THREE.Vector3): MissionObjectiveState {
    if (this.phase === 'cutscene' || this.phase === 'quake_shatter') {
      return {
        title: 'Escape Lab 7',
        detail: 'Hold position — Containment diagnostics active',
        targetPos: {
          x: this.layout.sealedDoors[0].position.x,
          y: 0.1,
          z: this.layout.sealedDoors[0].position.z,
        },
        distanceMeters: 0,
      };
    }

    // Guide through each sequential sealed door until ATRIUM
    const doorLab7 = this.layout.sealedDoors[0];
    const doorLab8 = this.layout.sealedDoors[1];
    const doorSec = this.layout.sealedDoors[2];
    const doorLab12 = this.layout.sealedDoors[3];

    let targetPos = this.layout.atriumTriggerPos;
    let title = 'Escape to the Atrium';
    let detail = 'Reach the ATRIUM double doors ahead';

    if (!doorLab7.breached) {
      targetPos = doorLab7.position;
      title = 'Escape Lab 7';
      detail = 'Tear open the sealed blast door ahead';
    } else if (!doorLab8.breached) {
      targetPos = doorLab8.position;
      title = 'Clear Biotech Wing (Lab 8)';
      detail = 'Breach Lab 8 exit toward Security';
    } else if (!doorSec.breached) {
      targetPos = doorSec.position;
      title = 'Cross Security Hub';
      detail = 'Neutralize or bypass guards and force the Security door';
    } else if (!doorLab12.breached) {
      targetPos = doorLab12.position;
      title = 'Pass Through Lab 12';
      detail = 'Force the Sector Atrium blast door';
    }

    const dist = Math.round(
      Math.hypot(playerPos.x - targetPos.x, playerPos.z - targetPos.z),
    );

    return {
      title,
      detail,
      targetPos: {
        x: targetPos.x,
        y: 0.12,
        z: targetPos.z,
      },
      distanceMeters: dist,
    };
  }

  public triggerAtriumOpening(): void {
    this.layout.openAtriumDoors(this.collision);
    this.activeComms = null;
    this.commsQueue.length = 0;
    this.audioAdapter?.stopLine();
  }

  public updateBackgroundVisuals(dt: number): void {
    this.elapsedSec += dt;
    this.alarmIntensity = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsedSec * 4.6));
    this.layout.setAlarmState(true, this.alarmIntensity);
    this.layout.updateVisuals(this.elapsedSec, dt, null);
  }

  public getCarriedStats(): {
    guardsNeutralized: number;
    totalGuards: number;
    elapsedSeconds: number;
    doorsBreached: number;
  } {
    let neutralizedCount = 0;
    for (let i = 0; i < this.guards.length; i++) {
      if (this.guards[i].isKnockedOut() || this.guards[i].isStunned()) {
        neutralizedCount++;
      }
    }
    return {
      guardsNeutralized: neutralizedCount,
      totalGuards: this.guards.length,
      elapsedSeconds: this.gameplayElapsedSec,
      doorsBreached: this.doorsBreachedCount,
    };
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    const alarmFlash = this.alarmIntensity;
    for (let i = 0; i < this.layout.glowAnchors.length; i++) {
      const a = this.layout.glowAnchors[i];
      if (a.kind === 'red') {
        const strength =
          this.phase === 'cutscene' ? 0.5 : 0.75 + alarmFlash * 1.4;
        pool.submitAnchor(
          a.x,
          a.y,
          a.z,
          a.groundY,
          a.colorHex,
          a.size * strength,
          a.range,
        );
      } else if (a.kind === 'amber' && this.layout.tank.isShattered) {
        continue;
      } else {
        pool.submitAnchor(a.x, a.y, a.z, a.groundY, a.colorHex, a.size, a.range);
      }
    }
  }

  public getTelemetrySummary(
    playerPos: THREE.Vector3,
    holdProgress: { label: string; progress: number } | null,
    interactionPrompt: string | null,
  ): MissionTelemetry {
    const objective = this.computeObjective(playerPos);
    let activeDialogue: DialogueLineState | null = null;
    if (this.phase === 'cutscene') {
      activeDialogue = toDialogueLineState(
        MISSION1_PARTA_OPENING_CUTSCENE[this.cutsceneIndex],
      );
    } else if (this.phase === 'gameplay' && this.activeComms) {
      activeDialogue = toDialogueLineState(this.activeComms);
    }

    let neutralizedCount = 0;
    for (let i = 0; i < this.guards.length; i++) {
      if (this.guards[i].isKnockedOut() || this.guards[i].isStunned()) {
        neutralizedCount++;
      }
    }

    return {
      mode: 'mission1_part_a',
      cutsceneActive:
        this.phase === 'cutscene' || this.phase === 'quake_shatter',
      partAComplete: this.phase === 'complete',
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: false,
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: false,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver: false,
      fadeOutAlpha: 0,
      partLabel: 'Mission 1 · KILLA Labs',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason:
        this.phase === 'gameplay'
          ? 'Ceilings too tight inside KILLA Labs'
          : null,
      objective,
      activeDialogue,
      interactionPrompt,
      holdInteractProgress: holdProgress,
      guardsNeutralized: neutralizedCount,
      totalGuards: this.guards.length,
      doorsBreached: this.doorsBreachedCount,
      elapsedSeconds: Number(this.gameplayElapsedSec.toFixed(1)),
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.audioAdapter?.stopLine();
    for (let i = 0; i < this.guards.length; i++) {
      this.guards[i].dispose();
    }
    this.guards.length = 0;
    this.layout.dispose();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.sharedGeos.dispose();
  }
}
