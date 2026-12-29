import * as THREE from 'three';
import { combatEvents, moveUnlocks, MoveId } from '../combat/CombatEvents';
import { SungazeSystem } from '../combat/SungazeSystem';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { EnemyAttackCallback, EnemyEntity } from '../enemies/EnemyEntity';
import { SharedHumanoidGeometries } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import {
  DialogueChoiceState,
  DialogueLineState,
  DialogueTone,
  MissionObjectiveState,
  MissionTelemetry,
  TutorialPromptState,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from '../world/DynamicObjectManager';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  MISSION1_HALE_NAME_CHOICE,
  MISSION1_HALE_NAME_REPLIES,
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
  incrementToneCountInSave,
  loadStorySaveCached,
  markTutorialSeenInSave,
} from './StorySave';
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

  // Gradual tutorial & dialogue choice state
  private tutorialStep = 0;
  private activeTutorialPrompt: TutorialPromptState | null = null;
  private tutorialPromptTimer = 0;
  private pendingTutorials: TutorialPromptState[] = [];
  private activeDialogueChoice: DialogueChoiceState | null = null;
  private haleChoiceShown = false;
  private pendingHaleChoiceAfterWakeComms = false;
  private parryDemoTriggered = false;
  private parrySlowMoTimer = 0;
  private parryUnsub?: () => void;

  // Sungaze tutorial shutter + glass window + keypad lock behind it (Lab 12)
  private sgShutterGroup: THREE.Group;
  private sgShutterOpen = false;
  private sgKeypadMat: THREE.MeshBasicMaterial;
  private sgKeypadPos = new THREE.Vector3(0, 1.85, -3281.45);
  private sgGeos: THREE.BufferGeometry[] = [];
  private sgMats: THREE.Material[] = [];
  private sungazeUnlockedInLab = false;
  private sungazeRef: SungazeSystem | null = null;
  private static readonly SG_SHUTTER_COL_ID = 'm1a_sg_shutter_col';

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
      // Pair of armored guards in Lab 12 showcase Sunbeam armor melt without Blaze Fist
      if (sp.id === 'lab12-guard-2' || sp.id === 'lab12-guard-3') {
        guard.armor = 75;
        guard.maxArmor = 75;
      }
      this.guards.push(guard);
      this.root.add(guard.rig.root);
    }

    // Build locked security shutter with glass window & glowing keypad lock behind it (right after Heat Sight room)
    this.sgShutterGroup = new THREE.Group();
    const sgShutterFrameGeo = new THREE.BoxGeometry(22, 1.15, 0.45);
    const sgShutterSideGeo = new THREE.BoxGeometry(8.2, 2.8, 0.45);
    const sgGlassGeo = new THREE.BoxGeometry(5.6, 2.15, 0.14);
    const sgKeypadGeo = new THREE.BoxGeometry(0.9, 1.1, 0.25);
    this.sgGeos.push(sgShutterFrameGeo, sgShutterSideGeo, sgGlassGeo, sgKeypadGeo);

    const sgSteelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.72,
      roughness: 0.34,
    });
    const sgGlassMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.sgKeypadMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.sgMats.push(sgSteelMat, sgGlassMat, this.sgKeypadMat);

    const topBar = new THREE.Mesh(sgShutterFrameGeo, sgSteelMat);
    topBar.position.set(0, 3.35, -3280.5);
    const leftPanel = new THREE.Mesh(sgShutterSideGeo, sgSteelMat);
    leftPanel.position.set(-6.9, 1.4, -3280.5);
    const rightPanel = new THREE.Mesh(sgShutterSideGeo, sgSteelMat);
    rightPanel.position.set(6.9, 1.4, -3280.5);
    const glassWin = new THREE.Mesh(sgGlassGeo, sgGlassMat);
    glassWin.position.set(0, 1.85, -3280.5);
    this.sgShutterGroup.add(topBar, leftPanel, rightPanel, glassWin);
    this.root.add(this.sgShutterGroup);

    // Keypad lock placed visibly behind the glass window
    const kpMesh = new THREE.Mesh(sgKeypadGeo, this.sgKeypadMat);
    kpMesh.position.copy(this.sgKeypadPos);
    this.root.add(kpMesh);

    this.collision.addBox({
      id: Mission1PartAController.SG_SHUTTER_COL_ID,
      minX: -11,
      maxX: 11,
      minY: 0,
      maxY: 4.0,
      minZ: -3280.85,
      maxZ: -3280.15,
      blockCamera: false,
      tag: 'sungaze_shutter',
    });

    // Lock Starting Kit moves initially so Mission 1 unlocks them gradually step by step
    moveUnlocks.setAll(false);
    this.parryUnsub = combatEvents.on('parry', (payload) => {
      if (this.phase === 'gameplay' && payload.perfect && !this.parryDemoTriggered) {
        this.parryDemoTriggered = true;
        this.parrySlowMoTimer = 1.15;
        this.queueTutorialPrompt({
          id: 'm1_guard_burn_demo',
          title: 'Perfect Parry!',
          keyHint: 'Q',
          detail: 'Time slows when Guard Burn catches an attack — strike back!',
        });
      }
    });

    // Apply initial cutscene beat state (Lab 7 tank suspended, Voss holo hidden initially)
    this.applyCutsceneLineSideEffects(MISSION1_PARTA_OPENING_CUTSCENE[0]);
  }

  public setAudioAdapter(adapter?: DialogueAudioAdapter): void {
    this.audioAdapter = adapter;
  }

  public registerSungazeTargets(sungaze: SungazeSystem): void {
    this.sungazeRef = sungaze;
    sungaze.clearTargetsByPrefix('m1a_sg_');
    sungaze.registerTarget({
      id: 'm1a_sg_keypad',
      kind: 'keypad_lock',
      position: this.sgKeypadPos.clone(),
      radius: 1.35,
      triggered: this.sgShutterOpen,
      onTrigger: () => {
        if (this.sgShutterOpen) return;
        this.sgShutterOpen = true;
        this.sgKeypadMat.color.setHex(0xef4444);
        this.collision.removeBox(Mission1PartAController.SG_SHUTTER_COL_ID);
        this.particles.emitBurst(this.sgKeypadPos, 20, 0xff9f1c, 6.5, 0.5, 2.5, 0.85);
        this.sound.playPropShatter(this.sgKeypadPos);
      },
    });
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
      this.pendingHaleChoiceAfterWakeComms = true;
      this.enqueueComms(MISSION1_PARTA_WAKE_COMMS, true);
    }
    this.advanceTutorialToStep(checkpoint === 'mission1_part_a_security' ? 6 : 1);
  }

  public isDialogueChoiceActive(): boolean {
    return this.activeDialogueChoice !== null;
  }

  public getParrySlowMoScale(): number {
    return this.parrySlowMoTimer > 0 ? 0.35 : 1.0;
  }

  public selectDialogueTone(tone: DialogueTone): boolean {
    if (!this.activeDialogueChoice) return false;
    if (this.activeDialogueChoice.id === MISSION1_HALE_NAME_CHOICE.id) {
      this.activeDialogueChoice = null;
      incrementToneCountInSave(tone);
      this.sound.playUiClick();
      const replies = MISSION1_HALE_NAME_REPLIES[tone];
      for (let i = 0; i < replies.length; i++) {
        this.commsQueue.push({
          ...replies[i],
          mode: 'comms',
          commsDurationSec: 3.6,
        });
      }
      if (!this.activeComms) {
        this.advanceCommsQueue();
      }
      return true;
    }
    return false;
  }

  private queueTutorialPrompt(prompt: TutorialPromptState): void {
    const save = loadStorySaveCached();
    if (save && save.showTutorialPrompts === false) return;
    if (save?.seenTutorials?.includes(prompt.id)) return;
    if (
      this.activeTutorialPrompt?.id === prompt.id ||
      this.pendingTutorials.some((p) => p.id === prompt.id)
    ) {
      return;
    }
    this.pendingTutorials.push(prompt);
  }

  private unlockMoveWithPrompt(move: MoveId, prompt: TutorialPromptState): void {
    moveUnlocks.setEnabled(move, true);
    this.queueTutorialPrompt(prompt);
  }

  private advanceTutorialToStep(step: number): void {
    if (step <= this.tutorialStep) return;
    while (this.tutorialStep < step) {
      this.tutorialStep++;
      switch (this.tutorialStep) {
        case 1:
          this.queueTutorialPrompt({
            id: 'm1_step1_move',
            title: 'Movement & Camera',
            keyHint: 'WASD + Mouse',
            detail: 'Move through Lab 7 and look around with the mouse.',
          });
          break;
        case 2:
          this.unlockMoveWithPrompt('combo', {
            id: 'm1_step2_combo',
            title: 'Attack Combo & Takedown',
            keyHint: 'LMB / Hold E',
            detail: 'Left click to stun guards. Hold E up close for a non-lethal takedown.',
          });
          break;
        case 3:
          this.queueTutorialPrompt({
            id: 'm1_step3_door',
            title: 'Tear Open Sealed Doors',
            keyHint: 'E',
            detail: 'Approach the blast door and press E to rip it off its frame.',
          });
          break;
        case 4:
          this.unlockMoveWithPrompt('grab_throw', {
            id: 'm1_step4_grab',
            title: 'Grab and Throw',
            keyHint: 'RMB → LMB',
            detail: 'Right click crates or desks to grab them, then Left click to throw.',
          });
          break;
        case 5:
          this.unlockMoveWithPrompt('blaze_fist', {
            id: 'm1_step5_blaze',
            title: 'Blaze Fist',
            keyHint: 'Hold LMB',
            detail: 'Hold Left click to charge a heavy punch that breaks shields & armor.',
          });
          break;
        case 6:
          this.unlockMoveWithPrompt('guard_burn', {
            id: 'm1_step6_guard',
            title: 'Guard Burn Parry',
            keyHint: 'Q',
            detail: 'Press Q just as a guard strikes for a slow-motion perfect parry.',
          });
          break;
        case 7:
          this.unlockMoveWithPrompt('spark_burst', {
            id: 'm1_step7_spark',
            title: 'Spark Burst',
            keyHint: 'R',
            detail: 'Press R to fire ranged bolts that trigger beacons and door switches.',
          });
          break;
        case 8:
          this.unlockMoveWithPrompt('heat_sight', {
            id: 'm1_step8_heat',
            title: 'Heat Sight',
            keyHint: 'V',
            detail: 'Press V to toggle Heat Sight and spot hidden guards in the dark.',
          });
          break;
        case 9:
          this.unlockMoveWithPrompt('flame_dash', {
            id: 'm1_step9_dash',
            title: 'Flame Dash',
            keyHint: 'Shift',
            detail: 'Press Shift to dash across gaps and sprint down the long hallway.',
          });
          break;
        case 10:
          this.unlockMoveWithPrompt('quake', {
            id: 'm1_step10_quake',
            title: 'Quake',
            keyHint: 'X',
            detail: 'Press X to slam the ground and stun groups of guards together.',
          });
          break;
      }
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
    const justFinishedWake =
      this.activeComms?.id === MISSION1_PARTA_WAKE_COMMS.id;
    if (this.commsQueue.length > 0) {
      const next = this.commsQueue.shift()!;
      this.activeComms = next;
      this.commsTimer = next.commsDurationSec ?? 6.5;
      this.playDialogueAudio(next);
    } else {
      this.activeComms = null;
      this.commsTimer = 0;
    }
    if (
      justFinishedWake &&
      this.pendingHaleChoiceAfterWakeComms &&
      !this.haleChoiceShown
    ) {
      this.pendingHaleChoiceAfterWakeComms = false;
      this.haleChoiceShown = true;
      this.activeDialogueChoice = MISSION1_HALE_NAME_CHOICE;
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
        this.pendingHaleChoiceAfterWakeComms = true;
        this.enqueueComms(MISSION1_PARTA_WAKE_COMMS, true);
        this.advanceTutorialToStep(1);
        this.callbacks.onCheckpointReached?.('mission1_part_a_labs');
      }
    } else if (this.phase === 'gameplay') {
      if (this.parrySlowMoTimer > 0) {
        this.parrySlowMoTimer = Math.max(0, this.parrySlowMoTimer - dt);
      }

      // Pause tutorial/comms progression while three-tone dialogue choice is open
      if (!this.activeDialogueChoice) {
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

        // Advance step-by-step gradual tutorials by progress through the labs
        const pZ = playerController.position.z;
        if (this.tutorialStep < 2 && pZ < -3207) {
          this.advanceTutorialToStep(2);
          if (!this.hasPlayedFirstGuardComms) {
            this.hasPlayedFirstGuardComms = true;
            this.enqueueComms(MISSION1_PARTA_FIRST_GUARD_COMMS, true);
          }
        } else if (this.tutorialStep < 3 && pZ < -3214) {
          this.advanceTutorialToStep(3);
        } else if (this.tutorialStep < 4 && this.doorsBreachedCount >= 1) {
          this.advanceTutorialToStep(4);
        } else if (this.tutorialStep < 5 && pZ < -3232) {
          this.advanceTutorialToStep(5);
        } else if (this.tutorialStep < 6 && this.doorsBreachedCount >= 2) {
          this.advanceTutorialToStep(6);
        } else if (this.tutorialStep < 7 && pZ < -3258) {
          this.advanceTutorialToStep(7);
        } else if (this.tutorialStep < 8 && this.doorsBreachedCount >= 3) {
          this.advanceTutorialToStep(8);
          if (!this.sungazeUnlockedInLab) {
            this.sungazeUnlockedInLab = true;
            moveUnlocks.setEnabled('sungaze_pinpoint', true);
            moveUnlocks.setEnabled('sungaze_sunbeam', true);
            this.queueTutorialPrompt({
              id: 'm1_step8b_sungaze',
              title: 'Sungaze',
              keyHint: 'Z',
              detail: 'SUNGAZE: Tap Z for a precise beam. Hold Z for a sustained beam.',
            });
          }
        } else if (this.tutorialStep < 9 && pZ < -3282) {
          this.advanceTutorialToStep(9);
        } else if (this.tutorialStep < 10 && pZ < -3295) {
          this.advanceTutorialToStep(10);
        }

        // Smoothly raise the Sungaze security shutter once keypad is melted
        const targetShutterY = this.sgShutterOpen ? 3.85 : 0;
        this.sgShutterGroup.position.y = THREE.MathUtils.damp(
          this.sgShutterGroup.position.y,
          targetShutterY,
          6.5,
          dt,
        );

        // Never interrupt dialogue: show pending tutorial prompt only when comms/choice are idle
        if (!this.activeComms && !this.activeDialogueChoice) {
          if (this.activeTutorialPrompt) {
            this.tutorialPromptTimer -= dt;
            if (this.tutorialPromptTimer <= 0) {
              this.activeTutorialPrompt = null;
            }
          } else if (this.pendingTutorials.length > 0) {
            const nextPrompt = this.pendingTutorials.shift()!;
            this.activeTutorialPrompt = nextPrompt;
            this.tutorialPromptTimer = 6.5;
            markTutorialSeenInSave(nextPrompt.id);
          }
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
      activeDialogueChoice: this.activeDialogueChoice,
      activeTutorialPrompt:
        !activeDialogue && !this.activeDialogueChoice ? this.activeTutorialPrompt : null,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.parryUnsub?.();
    this.parryUnsub = undefined;
    this.sungazeRef?.clearTargetsByPrefix('m1a_sg_');
    this.collision.removeBox(Mission1PartAController.SG_SHUTTER_COL_ID);
    for (let i = 0; i < this.sgGeos.length; i++) this.sgGeos[i].dispose();
    for (let i = 0; i < this.sgMats.length; i++) this.sgMats[i].dispose();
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
