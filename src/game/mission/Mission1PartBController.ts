import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import { moveUnlocks } from '../combat/CombatEvents';
import {
  DialogueChoiceState,
  DialogueLineState,
  DialogueTone,
  MissionObjectiveState,
  MissionTelemetry,
  TutorialPromptState,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  MISSION1_BRIAN_CHOICE,
  MISSION1_BRIAN_REPLIES,
  MISSION1_PARTB_BRIAN_LINE_1,
  MISSION1_PARTB_BRIAN_LINE_2,
  MISSION1_PARTB_DRAKE_COMMS,
  MISSION1_PARTB_FLIGHT_COMMS,
  MISSION1_PARTB_KEYCARD_COMMS,
  MISSION1_PARTB_TEMPO_COMMS,
} from './DialogueData';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import {
  incrementToneCountInSave,
  loadStorySaveCached,
  markTutorialSeenInSave,
} from './StorySave';
import {
  ATRIUM_BOUNDS,
  ATRIUM_CENTER_Z,
  ATRIUM_PEAK_Y,
  buildKillaAtriumLevel,
  KillaAtriumLayout,
  SKYBRIDGE_Y,
} from './KillaAtriumBuilder';
import { markMission1Completed } from './MissionProgress';

export type Mission1PartBPhase =
  | 'enter_atrium'
  | 'keycard_hunt'
  | 'drake_rumble'
  | 'drake_shockwave'
  | 'fall_climb'
  | 'brian_freeze'
  | 'post_freeze_crash'
  | 'fading_out'
  | 'complete';

type BrianCutsceneSubPhase =
  | 'streak_in'
  | 'orbit_line1'
  | 'steal_keycard'
  | 'orbit_line2'
  | 'streak_out';

export interface Mission1PartBStats {
  elapsedSeconds: number;
  guardsNeutralized: number;
  totalGuards: number;
  doorsBreached: number;
  rebirthUsed: boolean;
}

export interface Mission1PartBCallbacks {
  onShakeCamera: (amount: number) => void;
  onDamagePlayer: (amount: number, source: 'shard' | 'heavy') => void;
  onUnlockFlight: () => void;
  onCheckpointReached?: (checkpoint: 'mission1_part_b_climb') => void;
  onMissionComplete?: (stats: Mission1PartBStats) => void;
}

const KEYCARD_INTERACT_RANGE = 3.25;

export class Mission1PartBController {
  public readonly layout: KillaAtriumLayout;
  private phase: Mission1PartBPhase = 'enter_atrium';
  private brianSubPhase: BrianCutsceneSubPhase = 'streak_in';

  private realTimeSec = 0;
  private gameplayElapsedSec: number;
  private readonly guardsNeutralized: number;
  private readonly totalGuards: number;
  private readonly doorsBreached: number;
  private rebirthUsed: boolean;
  private rebirthNoticeTimer = 0;

  private hasKeycard = false;
  private flightEnabled = false;
  private slowMoActive = false;
  private timeFrozen = false;
  private yellowTintStrength = 0;
  private shardDamageFlash = 0;
  private fadeOutAlpha = 0;

  private phaseTimer = 0;
  private shockwaveY = -2.0;
  private shatterSoundCooldown = 0;
  private alarmIntensity = 0;

  // Brian freeze & orbit cutscene state
  private brianVisible = false;
  private brianAngle = 0;
  private brianTotalAngle = 0;
  private brianPos = new THREE.Vector3();
  private brianYaw = 0;
  private brianReachProgress = 0;
  private keycardStolenFlash = false;
  private clockTickTimer = 0;
  private brianStreakStart = new THREE.Vector3(-14, SKYBRIDGE_Y, -3356);
  private brianStreakEnd = new THREE.Vector3(0, SKYBRIDGE_Y, -3348);

  private activeComms: DialogueScriptLine | null = null;
  private commsTimer = 0;
  private activeCutsceneLine: DialogueScriptLine | null = null;
  private activeDialogueChoice: DialogueChoiceState | null = null;
  private brianChoiceShown = false;
  private brianReplyQueue: DialogueScriptLine[] = [];
  private flightTricksQueued = false;
  private daybreakUnlockedPrompted = false;
  private activeTutorialPrompt: TutorialPromptState | null = null;
  private tutorialPromptTimer = 0;
  private pendingTutorials: TutorialPromptState[] = [];
  private audioAdapter?: DialogueAudioAdapter;
  private disposed = false;

  private readonly camPos = new THREE.Vector3();
  private readonly camLookAt = new THREE.Vector3();
  private readonly camOverride: CutsceneCameraOverride = {
    enabled: true,
    position: this.camPos,
    lookAt: this.camLookAt,
    fov: 54,
  };

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
    private readonly callbacks: Mission1PartBCallbacks,
    initialStats: Mission1PartBStats,
    audioAdapter?: DialogueAudioAdapter,
  ) {
    this.audioAdapter = audioAdapter;
    this.gameplayElapsedSec = initialStats.elapsedSeconds;
    this.guardsNeutralized = initialStats.guardsNeutralized;
    this.totalGuards = initialStats.totalGuards;
    this.doorsBreached = initialStats.doorsBreached;
    this.rebirthUsed = initialStats.rebirthUsed;

    this.layout = buildKillaAtriumLevel(scene, collision);
  }

  public getWorldBounds() {
    return ATRIUM_BOUNDS;
  }

  public setAudioAdapter(adapter?: DialogueAudioAdapter): void {
    this.audioAdapter = adapter;
  }

  public startAtAtriumEntrance(playerController: PlayerController): void {
    playerController.setWorldBounds(ATRIUM_BOUNDS);
    playerController.setSpawnPoint(0, 0.25, -3318, Math.PI);
    playerController.teleportTo(0, 0.25, -3318, Math.PI);
    playerController.setCutsceneLock(false, false);
  }

  public startAtClimbCheckpoint(playerController: PlayerController): void {
    this.hasKeycard = true;
    this.layout.takeKeycardVisual();
    this.layout.shatterAllRemainingPanes();
    this.flightEnabled = true;
    this.slowMoActive = true;
    this.phase = 'fall_climb';
    this.phaseTimer = 0;
    this.sound.setMuffled(true);

    playerController.setWorldBounds(ATRIUM_BOUNDS);
    playerController.setSpawnPoint(0, 0.3, -3334, Math.PI);
    playerController.teleportTo(0, 0.3, -3334, Math.PI);
    playerController.setCutsceneLock(false, false);

    this.callbacks.onUnlockFlight();
    this.showComms(MISSION1_PARTB_FLIGHT_COMMS);
  }

  public isFlightAllowed(): boolean {
    return this.flightEnabled && !this.timeFrozen;
  }

  public isCutsceneLocked(): boolean {
    return (
      this.phase === 'brian_freeze' ||
      this.phase === 'fading_out' ||
      this.phase === 'complete'
    );
  }

  public isSlowMotion(): boolean {
    return this.slowMoActive;
  }

  public isTimeFrozen(): boolean {
    return this.timeFrozen;
  }

  public getAlarmIntensity(): number {
    return this.alarmIntensity;
  }

  public markRebirthTriggered(): void {
    this.rebirthUsed = true;
    this.rebirthNoticeTimer = 2.6;
  }

  public getInteractionPrompt(playerPos: THREE.Vector3): string | null {
    if (this.phase !== 'keycard_hunt' || this.hasKeycard) return null;
    const dist = playerPos.distanceTo(this.layout.keycardPickupPos);
    if (dist <= KEYCARD_INTERACT_RANGE) {
      return 'Press E to take keycard';
    }
    return null;
  }

  public handleInteractPress(playerPos: THREE.Vector3): boolean {
    if (this.phase !== 'keycard_hunt' || this.hasKeycard) return false;
    const dist = playerPos.distanceTo(this.layout.keycardPickupPos);
    if (dist > KEYCARD_INTERACT_RANGE) return false;

    this.hasKeycard = true;
    this.layout.takeKeycardVisual();
    this.sound.playKeycardPickup();
    this.particles.emitBurst(
      this.layout.keycardPickupPos,
      18,
      0x4ade80,
      4.5,
      0.55,
      5,
      0.65,
    );

    // Trigger Drake's Scream sequence
    this.phase = 'drake_rumble';
    this.phaseTimer = 0;
    this.showComms(MISSION1_PARTB_DRAKE_COMMS);
    this.sound.playDrakeRumble();
    return true;
  }

  public isDialogueChoiceActive(): boolean {
    return this.activeDialogueChoice !== null;
  }

  public selectDialogueTone(tone: DialogueTone): boolean {
    if (!this.activeDialogueChoice) return false;
    if (this.activeDialogueChoice.id === MISSION1_BRIAN_CHOICE.id) {
      this.activeDialogueChoice = null;
      incrementToneCountInSave(tone);
      this.sound.playUiClick();
      const replies = [...MISSION1_BRIAN_REPLIES[tone]];
      this.brianReplyQueue = replies;
      const first = this.brianReplyQueue.shift();
      if (first) {
        this.setCutsceneLine(first);
      } else {
        this.brianSubPhase = 'steal_keycard';
        this.phaseTimer = 0;
        this.keycardStolenFlash = false;
        this.activeCutsceneLine = null;
      }
      return true;
    }
    return false;
  }

  private queueFlightTricksTutorials(): void {
    if (this.flightTricksQueued) return;
    this.flightTricksQueued = true;
    moveUnlocks.setEnabled('wing_roll', true);
    moveUnlocks.setEnabled('hover_brake', true);
    moveUnlocks.setEnabled('ledge_grab', true);
    moveUnlocks.setEnabled('dive', true);

    const save = loadStorySaveCached();
    if (save && save.showTutorialPrompts === false) return;
    const tricks: TutorialPromptState[] = [
      {
        id: 'm1b_flight_wing_roll',
        title: 'Wing Roll (Optional)',
        keyHint: 'A / D + Shift',
        detail: 'Tap left or right while boosting to dodge falling shards.',
      },
      {
        id: 'm1b_flight_hover_brake',
        title: 'Hover-Brake (Optional)',
        keyHint: 'Release WASD',
        detail: 'Release movement keys to brake smoothly in mid-air.',
      },
      {
        id: 'm1b_flight_ledge_grab',
        title: 'Ledge Grab (Optional)',
        keyHint: 'Space near ledge',
        detail: 'Approach any walkway ledge to mantle cleanly onto it.',
      },
      {
        id: 'm1b_flight_dive',
        title: 'Dive Charge (Optional)',
        keyHint: 'Hold C in flight',
        detail: 'Descend fast to charge your next impact attack.',
      },
    ];
    for (const t of tricks) {
      if (!save?.seenTutorials?.includes(t.id)) {
        this.pendingTutorials.push(t);
      }
    }
  }

  public advanceDialogue(): boolean {
    if (this.activeDialogueChoice) return true;

    if (this.phase === 'brian_freeze') {
      if (this.brianSubPhase === 'orbit_line1') {
        if (!this.brianChoiceShown) {
          this.brianChoiceShown = true;
          this.activeDialogueChoice = MISSION1_BRIAN_CHOICE;
          return true;
        }
        if (this.brianReplyQueue.length > 0) {
          const next = this.brianReplyQueue.shift()!;
          this.setCutsceneLine(next);
          return true;
        }
        this.brianSubPhase = 'steal_keycard';
        this.phaseTimer = 0;
        this.keycardStolenFlash = false;
        this.activeCutsceneLine = null;
        this.audioAdapter?.stopLine();
        return true;
      }
      if (this.brianSubPhase === 'orbit_line2') {
        this.brianSubPhase = 'streak_out';
        this.phaseTimer = 0;
        this.activeCutsceneLine = null;
        this.audioAdapter?.stopLine();
        return true;
      }
      return true;
    }

    if (this.activeComms) {
      this.activeComms = null;
      this.audioAdapter?.stopLine();
      return true;
    }
    return false;
  }

  private showComms(line: DialogueScriptLine): void {
    this.activeComms = line;
    this.commsTimer = line.commsDurationSec ?? 6.5;
    this.audioAdapter?.playLine(toDialogueLineState(line));
  }

  private setCutsceneLine(line: DialogueScriptLine | null): void {
    this.activeCutsceneLine = line;
    if (line) {
      this.audioAdapter?.playLine(toDialogueLineState(line));
    } else {
      this.audioAdapter?.stopLine();
    }
  }

  public update(
    dt: number,
    playerController: PlayerController,
  ): {
    cutsceneCamera: CutsceneCameraOverride | null;
    playerTimeScale: number;
    worldTimeScale: number;
  } {
    this.realTimeSec += dt;
    this.rebirthNoticeTimer = Math.max(0, this.rebirthNoticeTimer - dt);
    this.shardDamageFlash = Math.max(0, this.shardDamageFlash - dt * 2.8);

    if (this.phase !== 'complete' && this.phase !== 'fading_out') {
      this.gameplayElapsedSec += dt;
    }

    // Update pulsing red alarm
    this.alarmIntensity = 0.55 + 0.45 * Math.abs(Math.sin(this.realTimeSec * 4.6));
    this.layout.setAlarmState(true, this.alarmIntensity);

    // Tick comms auto-hide timer
    if (this.activeComms) {
      this.commsTimer -= dt;
      if (this.commsTimer <= 0) {
        this.activeComms = null;
        this.audioAdapter?.stopLine();
      }
    }

    let playerTimeScale = 1.0;
    let worldTimeScale = 1.0;
    let rainShardsActive = false;
    let cutsceneCamera: CutsceneCameraOverride | null = null;
    const pPos = playerController.position;

    if (this.phase === 'enter_atrium') {
      this.phaseTimer += dt;
      if (pPos.z < -3320.5 || this.phaseTimer > 3.2) {
        this.phase = 'keycard_hunt';
        this.phaseTimer = 0;
        this.showComms(MISSION1_PARTB_KEYCARD_COMMS);
      }
    } else if (this.phase === 'keycard_hunt') {
      this.phaseTimer += dt;
    } else if (this.phase === 'drake_rumble') {
      this.phaseTimer += dt;
      const shakeRamp = Math.min(1, this.phaseTimer / 1.65);
      this.callbacks.onShakeCamera(0.08 + shakeRamp * 0.42);
      if (this.phaseTimer >= 1.65) {
        this.phase = 'drake_shockwave';
        this.phaseTimer = 0;
        this.shockwaveY = -1.5;
        this.sound.playGlassCascadeShatter();
        this.particles.spawnShockwave(
          new THREE.Vector3(0, 0.9, ATRIUM_CENTER_Z),
          0x7dd3fc,
          2.2,
          24.0,
          0.95,
        );
        this.callbacks.onShakeCamera(0.65);
      }
    } else if (this.phase === 'drake_shockwave') {
      this.phaseTimer += dt;
      this.shockwaveY += 46.0 * dt;
      const brokenCount = this.layout.updateShockwave(
        this.shockwaveY,
        true,
        this.realTimeSec,
      );
      this.shatterSoundCooldown = Math.max(0, this.shatterSoundCooldown - dt);
      if (brokenCount > 0 && this.shatterSoundCooldown <= 0) {
        this.shatterSoundCooldown = 0.22;
        this.callbacks.onShakeCamera(0.24);
      }

      if (this.shockwaveY > 18 && !this.slowMoActive) {
        this.slowMoActive = true;
        this.flightEnabled = true;
        this.sound.setMuffled(true);
        this.callbacks.onUnlockFlight();
        this.callbacks.onCheckpointReached?.('mission1_part_b_climb');
        this.showComms(MISSION1_PARTB_FLIGHT_COMMS);
      }

      rainShardsActive = this.shockwaveY > 14;
      worldTimeScale = this.slowMoActive ? 0.3 : 1.0;
      playerTimeScale = this.slowMoActive ? 0.94 : 1.0;

      if (this.shockwaveY >= ATRIUM_PEAK_Y + 4) {
        this.layout.shatterAllRemainingPanes();
        this.phase = 'fall_climb';
        this.phaseTimer = 0;
        if (!this.flightEnabled) {
          this.flightEnabled = true;
          this.slowMoActive = true;
          this.sound.setMuffled(true);
          this.callbacks.onUnlockFlight();
          this.callbacks.onCheckpointReached?.('mission1_part_b_climb');
          this.showComms(MISSION1_PARTB_FLIGHT_COMMS);
        }
      }
    } else if (this.phase === 'fall_climb') {
      this.phaseTimer += dt;
      rainShardsActive = true;
      this.slowMoActive = true;
      worldTimeScale = 0.3;
      playerTimeScale = 0.94;

      if (this.phaseTimer > 3.2 && !this.flightTricksQueued) {
        this.queueFlightTricksTutorials();
      }
      if (!this.daybreakUnlockedPrompted && this.phaseTimer > 3.8 && pPos.y >= 16) {
        this.daybreakUnlockedPrompted = true;
        moveUnlocks.setEnabled('sungaze_daybreak', true);
        const save = loadStorySaveCached();
        if (!save || save.showTutorialPrompts !== false) {
          this.pendingTutorials.push({
            id: 'm1b_sungaze_daybreak_optional',
            title: 'Daybreak (Optional)',
            keyHint: 'Hold Z (3s)',
            detail: 'DAYBREAK: Hold Z while flying for 3 seconds.',
          });
        }
      }
      if (!this.activeComms && !this.activeDialogueChoice) {
        if (this.activeTutorialPrompt) {
          this.tutorialPromptTimer -= dt;
          if (this.tutorialPromptTimer <= 0) {
            this.activeTutorialPrompt = null;
          }
        } else if (this.pendingTutorials.length > 0) {
          const nextPrompt = this.pendingTutorials.shift()!;
          this.activeTutorialPrompt = nextPrompt;
          this.tutorialPromptTimer = 4.5;
          markTutorialSeenInSave(nextPrompt.id);
        }
      }

      // Check landing on EXIT - SKYBRIDGE
      const sb = this.layout.skybridgeLandingBox;
      if (
        pPos.x >= sb.minX - 0.3 &&
        pPos.x <= sb.maxX + 0.3 &&
        pPos.z >= sb.minZ - 0.3 &&
        pPos.z <= sb.maxZ + 0.3 &&
        pPos.y >= SKYBRIDGE_Y - 0.7 &&
        pPos.y <= SKYBRIDGE_Y + 2.4 &&
        playerController.velocity.y <= 4.5
      ) {
        // Snap onto skybridge and freeze time!
        pPos.y = SKYBRIDGE_Y;
        pPos.x = THREE.MathUtils.clamp(pPos.x, -3.2, 3.2);
        pPos.z = THREE.MathUtils.clamp(pPos.z, sb.minZ + 2.2, sb.maxZ - 2.2);
        playerController.velocity.set(0, 0, 0);
        playerController.setCutsceneLock(true, false);

        this.phase = 'brian_freeze';
        this.brianSubPhase = 'streak_in';
        this.phaseTimer = 0;
        this.timeFrozen = true;
        this.slowMoActive = false;
        this.yellowTintStrength = 0.88;
        this.clockTickTimer = 0.25;
        this.activeComms = null;
        this.sound.setMuffled(false);
        this.sound.setTimeFrozenSound(true);
        this.sound.playTimeFreezeSnap();

        this.brianAngle = 0.15;
        this.brianTotalAngle = 0;
        const orbitR = 3.2;
        this.brianStreakStart.set(pPos.x - 16, SKYBRIDGE_Y, pPos.z - 12);
        this.brianStreakEnd.set(
          pPos.x + Math.cos(this.brianAngle) * orbitR,
          SKYBRIDGE_Y,
          pPos.z + Math.sin(this.brianAngle) * orbitR,
        );
        this.brianPos.copy(this.brianStreakEnd);
      }
    } else if (this.phase === 'brian_freeze') {
      rainShardsActive = true;
      worldTimeScale = 0;
      playerTimeScale = 0;
      this.timeFrozen = true;
      this.yellowTintStrength = THREE.MathUtils.damp(
        this.yellowTintStrength,
        0.92,
        10,
        dt,
      );

      // Faint ticking clock sound while time is frozen
      this.clockTickTimer -= dt;
      if (this.clockTickTimer <= 0) {
        this.clockTickTimer = 0.82;
        this.sound.playClockTick();
      }

      const orbitR = 3.25;
      const angularRate = 0.56;

      if (this.brianSubPhase === 'streak_in') {
        this.phaseTimer += dt;
        const t = Math.min(1, this.phaseTimer / 0.42);
        this.layout.showBrianStreak(
          true,
          this.brianStreakStart,
          this.brianStreakEnd,
          1 - t * 0.4,
        );
        if (this.phaseTimer >= 0.42) {
          this.layout.showBrianStreak(false, this.brianStreakStart, this.brianStreakEnd, 0);
          this.brianVisible = true;
          this.brianSubPhase = 'orbit_line1';
          this.phaseTimer = 0;
          this.setCutsceneLine(MISSION1_PARTB_BRIAN_LINE_1);
        }
      } else if (this.brianSubPhase === 'orbit_line1') {
        this.phaseTimer += dt;
        // Stroll slowly around PHONIX with hands in pockets
        const dAng = angularRate * dt;
        this.brianAngle += dAng;
        this.brianTotalAngle += dAng;
        this.brianPos.set(
          pPos.x + Math.cos(this.brianAngle) * orbitR,
          SKYBRIDGE_Y,
          pPos.z + Math.sin(this.brianAngle) * orbitR,
        );
        // Tangent heading along circle
        this.brianYaw = Math.atan2(
          -Math.sin(this.brianAngle),
          Math.cos(this.brianAngle),
        );
        this.brianReachProgress = 0;
      } else if (this.brianSubPhase === 'steal_keycard') {
        this.phaseTimer += dt;
        // Walk slightly closer in front of PHONIX & reach out to take keycard
        const closeR = THREE.MathUtils.lerp(orbitR, 1.35, Math.min(1, this.phaseTimer / 0.55));
        this.brianAngle += angularRate * 0.35 * dt;
        this.brianPos.set(
          pPos.x + Math.cos(this.brianAngle) * closeR,
          SKYBRIDGE_Y,
          pPos.z + Math.sin(this.brianAngle) * closeR,
        );
        this.brianYaw = Math.atan2(pPos.x - this.brianPos.x, pPos.z - this.brianPos.z);

        const reachPhase = THREE.MathUtils.clamp((this.phaseTimer - 0.35) / 0.85, 0, 1);
        this.brianReachProgress = reachPhase;

        if (!this.keycardStolenFlash && this.phaseTimer >= 0.78) {
          this.keycardStolenFlash = true;
          this.hasKeycard = false;
          this.particles.emitBurst(
            new THREE.Vector3(pPos.x, SKYBRIDGE_Y + 1.15, pPos.z),
            20,
            0xfacc15,
            3.5,
            0.55,
            0,
            0.7,
          );
        }

        if (this.phaseTimer >= 1.38) {
          this.brianReachProgress = 0;
          this.brianSubPhase = 'orbit_line2';
          this.phaseTimer = 0;
          this.setCutsceneLine(MISSION1_PARTB_BRIAN_LINE_2);
        }
      } else if (this.brianSubPhase === 'orbit_line2') {
        this.phaseTimer += dt;
        const dAng = angularRate * 0.9 * dt;
        this.brianAngle += dAng;
        this.brianTotalAngle += dAng;
        const rOut = THREE.MathUtils.lerp(1.35, orbitR, Math.min(1, this.phaseTimer / 0.9));
        this.brianPos.set(
          pPos.x + Math.cos(this.brianAngle) * rOut,
          SKYBRIDGE_Y,
          pPos.z + Math.sin(this.brianAngle) * rOut,
        );
        this.brianYaw = Math.atan2(
          -Math.sin(this.brianAngle),
          Math.cos(this.brianAngle),
        );
      } else if (this.brianSubPhase === 'streak_out') {
        this.phaseTimer += dt;
        this.brianVisible = false;
        const streakTarget = new THREE.Vector3(
          pPos.x + 18,
          SKYBRIDGE_Y,
          pPos.z + 10,
        );
        const t = Math.min(1, this.phaseTimer / 0.36);
        this.layout.showBrianStreak(true, this.brianPos, streakTarget, 1 - t);
        if (this.phaseTimer >= 0.36) {
          this.layout.showBrianStreak(false, this.brianPos, streakTarget, 0);
          // Snap time back!
          this.timeFrozen = false;
          this.yellowTintStrength = 0;
          this.sound.setTimeFrozenSound(false);
          this.sound.playTimeResumeCrash();
          this.callbacks.onShakeCamera(0.48);

          playerController.setCutsceneLock(false, false);
          this.phase = 'post_freeze_crash';
          this.phaseTimer = 0;
          this.showComms(MISSION1_PARTB_TEMPO_COMMS);
        }
      }

      // Orbit camera smoothly with Brian around PHONIX
      const camAng = this.brianAngle + 1.05;
      const camR = 5.4;
      this.camPos.set(
        pPos.x + Math.cos(camAng) * camR,
        SKYBRIDGE_Y + 2.15,
        pPos.z + Math.sin(camAng) * camR,
      );
      this.camLookAt.set(
        (pPos.x + this.brianPos.x) * 0.5,
        SKYBRIDGE_Y + 1.15,
        (pPos.z + this.brianPos.z) * 0.5,
      );
      cutsceneCamera = this.camOverride;

      this.layout.updateBrianVisual(
        this.brianVisible,
        this.brianPos,
        this.brianYaw,
        this.brianSubPhase === 'orbit_line1' || this.brianSubPhase === 'orbit_line2' ? 1.5 : 0.0,
        this.brianReachProgress,
        dt,
      );
    } else if (this.phase === 'post_freeze_crash') {
      this.phaseTimer += dt;
      rainShardsActive = true;
      worldTimeScale = 1.65; // Shards finish falling fast after time unfreezes!
      playerTimeScale = 1.0;

      if (this.phaseTimer >= 5.6 && !this.activeComms) {
        this.phase = 'fading_out';
        this.phaseTimer = 0;
      } else if (this.phaseTimer >= 6.8) {
        this.phase = 'fading_out';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'fading_out') {
      this.phaseTimer += dt;
      rainShardsActive = true;
      worldTimeScale = 1.0;
      playerTimeScale = 0;
      this.fadeOutAlpha = Math.min(1, this.phaseTimer / 1.25);
      if (this.phaseTimer >= 1.35) {
        markMission1Completed();
        this.callbacks.onMissionComplete?.({
          elapsedSeconds: Number(this.gameplayElapsedSec.toFixed(1)),
          guardsNeutralized: this.guardsNeutralized,
          totalGuards: this.totalGuards,
          doorsBreached: this.doorsBreached,
          rebirthUsed: this.rebirthUsed,
        });
        this.phase = 'complete';
      }
    } else if (this.phase === 'complete') {
      rainShardsActive = false;
      this.fadeOutAlpha = 1;
      playerTimeScale = 0;
      worldTimeScale = 0;
    }

    // Update falling shards, heavy chunks, droplets, sparks & collapsing walkways
    const worldDt = dt * worldTimeScale;
    const debrisResult = this.layout.updateDebris(
      worldDt,
      this.realTimeSec,
      pPos,
      rainShardsActive,
      this.timeFrozen,
    );

    if (debrisResult.collapsedWalkwayPos) {
      this.sound.playImpactCrash(debrisResult.collapsedWalkwayPos, true);
      this.particles.emitBurst(
        debrisResult.collapsedWalkwayPos,
        18,
        0xf97316,
        5.5,
        0.65,
        10,
        1.1,
      );
      this.callbacks.onShakeCamera(0.22);
    }

    if (this.phase === 'fall_climb') {
      if (debrisResult.shardDamage > 0) {
        this.shardDamageFlash = 1.0;
        this.sound.playShardHit();
        this.callbacks.onShakeCamera(0.16);
        this.callbacks.onDamagePlayer(debrisResult.shardDamage, 'shard');
      }
      if (debrisResult.chunkDamage > 0) {
        this.shardDamageFlash = 1.0;
        this.sound.playHeavyChunkHit();
        this.callbacks.onShakeCamera(0.35);
        this.callbacks.onDamagePlayer(debrisResult.chunkDamage, 'heavy');
      }
      if (debrisResult.walkwayDamage > 0) {
        this.shardDamageFlash = 1.0;
        this.sound.playHeavyChunkHit();
        this.callbacks.onShakeCamera(0.38);
        this.callbacks.onDamagePlayer(debrisResult.walkwayDamage, 'heavy');
      }
    }

    // Objective beacon position
    const obj = this.computeObjective(pPos);
    const beaconTarget =
      obj.targetPos &&
      (this.phase === 'enter_atrium' ||
        this.phase === 'keycard_hunt' ||
        this.phase === 'fall_climb')
        ? new THREE.Vector3(obj.targetPos.x, obj.targetPos.y, obj.targetPos.z)
        : null;
    this.layout.updateObjectiveBeacon(beaconTarget, this.realTimeSec);

    return {
      cutsceneCamera,
      playerTimeScale,
      worldTimeScale,
    };
  }

  private computeObjective(playerPos: THREE.Vector3): MissionObjectiveState {
    if (this.phase === 'enter_atrium') {
      const target = new THREE.Vector3(0, 0.2, -3324);
      return {
        title: 'Enter the Atrium',
        detail: 'Step into KILLA Tower main glass atrium',
        targetPos: { x: target.x, y: target.y, z: target.z },
        distanceMeters: Math.round(playerPos.distanceTo(target)),
      };
    }
    if (this.phase === 'keycard_hunt') {
      const target = this.layout.keycardPickupPos;
      return {
        title: 'Take the keycard',
        detail: "Retrieve Dr. Hale's keycard from the security desk",
        targetPos: { x: target.x, y: 0.2, z: target.z },
        distanceMeters: Math.round(playerPos.distanceTo(target)),
      };
    }
    if (
      this.phase === 'drake_rumble' ||
      this.phase === 'drake_shockwave' ||
      this.phase === 'fall_climb'
    ) {
      const target = this.layout.skybridgeLandingPos;
      return {
        title: 'Reach the skybridge',
        detail: 'Fly upward and weave between falling shards & walkways',
        targetPos: { x: target.x, y: target.y, z: target.z },
        distanceMeters: Math.round(playerPos.distanceTo(target)),
      };
    }
    if (this.phase === 'brian_freeze') {
      return {
        title: 'Time Frozen',
        detail: 'Tempo has stopped time on the skybridge',
        distanceMeters: 0,
      };
    }
    return {
      title: 'Find Another Way Out',
      detail: 'Awaiting Dr. Hale extraction route',
      distanceMeters: 0,
    };
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    const alarmFlash = this.alarmIntensity;
    for (let i = 0; i < this.layout.glowAnchors.length; i++) {
      const a = this.layout.glowAnchors[i];
      if (a.kind === 'red') {
        pool.submitAnchor(
          a.x,
          a.y,
          a.z,
          a.groundY,
          a.colorHex,
          a.size * (0.7 + alarmFlash * 1.15),
          a.range,
        );
      } else {
        pool.submitAnchor(a.x, a.y, a.z, a.groundY, a.colorHex, a.size, a.range);
      }
    }
  }

  public getTelemetrySummary(
    playerPos: THREE.Vector3,
    interactionPrompt: string | null,
  ): MissionTelemetry {
    const objective = this.computeObjective(playerPos);
    let activeDialogue: DialogueLineState | null = null;
    if (this.activeCutsceneLine) {
      activeDialogue = toDialogueLineState(this.activeCutsceneLine);
    } else if (this.activeComms) {
      activeDialogue = toDialogueLineState(this.activeComms);
    }

    return {
      mode: 'mission1_part_b',
      cutsceneActive:
        this.phase === 'brian_freeze' ||
        this.phase === 'fading_out' ||
        this.phase === 'complete',
      partAComplete: false,
      missionComplete: this.phase === 'complete',
      hasKeycard: this.hasKeycard,
      flightEnabled: this.flightEnabled,
      slowMoActive: this.slowMoActive,
      timeFrozen: this.timeFrozen,
      yellowTintStrength: Number(this.yellowTintStrength.toFixed(2)),
      shardDamageFlash: Number(this.shardDamageFlash.toFixed(2)),
      rebirthUnlocked: false,
      rebirthUsed: this.rebirthUsed,
      rebirthNotice: this.rebirthNoticeTimer > 0,
      gameOver: false,
      fadeOutAlpha: Number(this.fadeOutAlpha.toFixed(2)),
      partLabel: 'Mission 1 · The Atrium',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason: this.flightEnabled
        ? null
        : 'Wait until you clear the lobby — keep low',
      objective,
      activeDialogue,
      interactionPrompt,
      holdInteractProgress: null,
      guardsNeutralized: this.guardsNeutralized,
      totalGuards: this.totalGuards,
      doorsBreached: this.doorsBreached,
      elapsedSeconds: Number(this.gameplayElapsedSec.toFixed(1)),
      activeDialogueChoice: this.activeDialogueChoice,
      activeTutorialPrompt:
        !activeDialogue && !this.activeDialogueChoice ? this.activeTutorialPrompt : null,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.sound.setMuffled(false);
    this.sound.setTimeFrozenSound(false);
    this.audioAdapter?.stopLine();
    this.layout.dispose();
  }
}
