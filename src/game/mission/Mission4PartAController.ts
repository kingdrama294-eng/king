import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import { DialogueLineState, MissionObjectiveState, MissionTelemetry } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { BlinkScarSystem } from './BlinkScarSystem';
import { getForeshadowLevel } from './BossOrderSystem';
import { getMission4Foreshadow } from './BossReactionsContent';
import {
  MISSION4_PARTA_EMILY_TAUNTS,
  MISSION4_PARTA_ENDING_LINES,
  MISSION4_PARTA_FIRST_COUNTER_LINE,
  MISSION4_PARTA_INTRO_LINES,
} from './DialogueData';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import {
  MAGLEV_ORIGIN_X,
  MAGLEV_START_Z,
  MAGLEV_STATION_CENTER_Z,
  MAGLEV_TRACK_Y,
  MAGLEV_TRAIN_SPEED,
  MAGLEV_TUNNEL_PORTAL_Z,
  MAGLEV_WORLD_BOUNDS,
  MaglevSceneLayout,
  StunBoltProjectile,
  VAULT_CAR_COUNT,
  VAULT_CAR_LENGTH,
  VAULT_CAR_ROOF_OFFSET_Y,
  VAULT_CAR_STEP,
  VAULT_CAR_WIDTH,
  buildMaglevVaultTrainScene,
} from './MaglevVaultTrainBuilder';
import { StoryCheckpointId } from './StorySave';

export type Mission4PartAPhase =
  | 'intro_cutscene'
  | 'train_combat'
  | 'tunnel_entry'
  | 'ending_cutscene'
  | 'ending_explode'
  | 'complete';

export interface Mission4PartACallbacks {
  onShakeCamera: (amount: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onCheckpointReached: (checkpoint: StoryCheckpointId) => void;
  onRestartCheckpoint: () => void;
  onHandOffToPartB?: () => void;
}

const FALL_BEHIND_MAX_METERS = 88;
const _tmpObj = new THREE.Object3D();
const _tmpVec = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _boltGeo = new THREE.SphereGeometry(0.18, 8, 8);
const _boltMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

export class Mission4PartAController {
  public readonly root = new THREE.Group();
  public readonly layout: MaglevSceneLayout;
  public readonly blinkScars: BlinkScarSystem;

  private readonly sound: SoundEffects;
  private readonly collisionWorld: CollisionWorld;
  private readonly particles: ParticleEffects;
  private readonly callbacks: Mission4PartACallbacks;

  private phase: Mission4PartAPhase = 'intro_cutscene';
  private activeDialogue: DialogueLineState | null = null;
  private commsLine: DialogueLineState | null = null;
  private commsTimer = 0;
  private dialogueIdx = 0;
  private dialogueAudio: DialogueAudioAdapter | null = null;

  private trainZ = MAGLEV_START_Z;
  private trainSpeed = MAGLEV_TRAIN_SPEED;
  private elapsedSec = 0;
  private introAnimTimer = 0;
  private introPapersThrown = false;
  private emilyCarIndex = 6; // Emily moves frontward toward 0 (Car #01)
  private playerCarIndex = 7; // Start on rear Car #08
  private checkpointCar3Saved = false;
  private checkpointCar6Saved = false;
  private checkpointVaultSaved = false;

  private blinkAmbushCooldown = 4.2;
  private tauntCooldown = 7.5;
  private tauntIdx = 0;
  private perfectCounterBannerTimer = 0;
  private alertBanner: string | null = null;
  private alertTimer = 0;
  private hazardWarning: string | null = null;
  private fallBehindMeters: number | null = null;
  private fallBehindFailTimer = 0;
  private whooshTimer = 2.0;

  private endingTimer = 0;
  private fadeOutAlpha = 0;
  private toBeContinued = false;
  private stunBolts: StunBoltProjectile[] = [];
  private currentCheckpoint: StoryCheckpointId = 'mission4_part_a_intro';

  // GENESIS & D-00 foreshadowing
  private foreshadowOverrideLevel: 1 | 2 | 3 | 4 | null = null;
  private vaultTerminalMesh: THREE.Group | null = null;
  private vaultTerminalRead = false;
  private cryoCarPanel: THREE.Mesh | null = null;
  private cryoCarPrompt: string | null = null;
  private cryoHaleSpoken = false;
  private haleQuietFollowupTimer = 0;
  private foreshadowText: string | null = null;
  private foreshadowTextTimer = 0;
  private nearVaultTerminal = false;
  private extraGeos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];

  constructor(
    scene: THREE.Scene,
    sound: SoundEffects,
    collisionWorld: CollisionWorld,
    particles: ParticleEffects,
    callbacks: Mission4PartACallbacks,
  ) {
    this.sound = sound;
    this.collisionWorld = collisionWorld;
    this.particles = particles;
    this.callbacks = callbacks;

    this.layout = buildMaglevVaultTrainScene();
    this.buildForeshadowTrainProps();
    this.root.add(this.layout.root);

    this.blinkScars = new BlinkScarSystem(sound, {
      onFirstScarTutorial: () => {
        this.showAlert('BLINK SCAR incoming — Flame Dash (Shift) to dodge or Left Click right as she arrives!', 3.6);
      },
      onEmilyEmerge: () => {
        this.layout.emilyRightLeg.rotation.x = -0.9;
        this.layout.emilyRightArm.rotation.x = -1.2;
      },
      onEmilyStrikePlayer: (damage, knockbackVel, dodged) => {
        if (dodged) {
          this.showAlert('DODGED BLINK STRIKE', 1.4);
          this.sound.playTurnBoost();
        } else {
          this.callbacks.onShakeCamera(0.45);
          this.callbacks.onDamagePlayer(damage, knockbackVel);
        }
      },
      onPerfectCounter: (emilyPos, isFirstCounter) => {
        this.perfectCounterBannerTimer = 1.65;
        this.callbacks.onShakeCamera(0.62);
        this.particles.emitBurst(emilyPos, 24, 0x5eead4, 7.5, 0.55);
        if (isFirstCounter) {
          this.showCommsLine(MISSION4_PARTA_FIRST_COUNTER_LINE);
        }
      },
      onEmilyBlinkAway: () => {
        this.layout.emilyGroup.visible = false;
        this.layout.emilyRightLeg.rotation.x = 0;
        this.layout.emilyRightArm.rotation.x = 0;
      },
      onSpawnParticles: (pos, colorHex, count) => {
        this.particles.emitBurst(pos, count, colorHex, 6.2, 0.45);
      },
    });
    this.root.add(this.blinkScars.root);

    scene.add(this.root);
  }

  private buildForeshadowTrainProps(): void {
    // 1. Open vault terminal mounted atop Car #04 (index 3)
    const car4 = this.layout.cars[3];
    if (car4) {
      const tg = new THREE.Group();
      const baseGeo = new THREE.BoxGeometry(1.1, 1.0, 0.7);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 });
      const scrGeo = new THREE.PlaneGeometry(0.9, 0.56);
      const scrMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.5;
      const scr = new THREE.Mesh(scrGeo, scrMat);
      scr.position.set(0, 1.05, 0.16);
      scr.rotation.x = -0.35;
      tg.add(base, scr);
      tg.position.set(1.25, VAULT_CAR_ROOF_OFFSET_Y, car4.localOffsetZ);
      this.layout.trainGroup.add(tg);
      this.vaultTerminalMesh = tg;
      this.extraGeos.push(baseGeo, scrGeo);
      this.extraMats.push(baseMat, scrMat);
    }

    // 2. Sealed D-00 cryo transport frosted panel & inner scratch marks on Car #02 (index 1)
    const car2 = this.layout.cars[1];
    if (car2) {
      const frostGeo = new THREE.PlaneGeometry(2.6, 1.45);
      const frostMat = new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      });
      const panel = new THREE.Mesh(frostGeo, frostMat);
      panel.position.set(VAULT_CAR_WIDTH * 0.5 + 0.06, VAULT_CAR_ROOF_OFFSET_Y - 1.15, car2.localOffsetZ);
      panel.rotation.y = Math.PI * 0.5;
      const scGeo = new THREE.BoxGeometry(0.04, 0.9, 0.03);
      const scMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(scGeo, scMat);
        s.position.set(-0.35 + i * 0.35, 0, 0.04);
        s.rotation.z = 0.18;
        panel.add(s);
      }
      this.layout.trainGroup.add(panel);
      this.cryoCarPanel = panel;
      this.extraGeos.push(frostGeo, scGeo);
      this.extraMats.push(frostMat, scMat);
    }
  }

  public setForeshadowOverrideLevel(level: 1 | 2 | 3 | 4 | null): void {
    this.foreshadowOverrideLevel = level;
  }

  private getEffectiveForeshadowLevel(): 1 | 2 | 3 | 4 {
    return this.foreshadowOverrideLevel ?? getForeshadowLevel();
  }

  public triggerForeshadowScene(overrideLevel?: 1 | 2 | 3 | 4): void {
    const lvl = overrideLevel ?? this.getEffectiveForeshadowLevel();
    const cfg = getMission4Foreshadow(lvl);
    this.vaultTerminalRead = true;
    if (cfg.genesisLine) {
      this.commsLine = {
        id: 'm4-foreshadow-terminal',
        speaker: 'PHONIX',
        speakerLabel: 'VAULT TERMINAL (LOG)',
        colorHex: '#fbbf24',
        text: '"Adaptive potential of Subject 07 exceeds every projection. I am... pleased."',
        mode: 'comms',
      };
      this.commsTimer = Math.max(3.6, cfg.haleQuietSec + 1.4);
      this.haleQuietFollowupTimer = cfg.haleQuietSec > 0 ? cfg.haleQuietSec : 2.2;
      this.foreshadowText = 'GENESIS LOG · Adaptive potential exceeds every projection.';
      this.foreshadowTextTimer = 5.2;
    } else {
      this.foreshadowText = 'Vault terminal left unlocked. Data partially corrupted.';
      this.foreshadowTextTimer = 3.6;
    }
    this.sound.playKeycardPickup();
  }

  public tryInteract(player: PlayerController): boolean {
    if (this.phase !== 'train_combat') return false;
    if (this.nearVaultTerminal) {
      this.triggerForeshadowScene();
      return true;
    }
    return false;
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.dialogueAudio = adapter;
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'intro_cutscene' ||
      this.phase === 'ending_cutscene' ||
      this.phase === 'ending_explode' ||
      this.phase === 'complete' ||
      this.blinkScars.isTutorialPaused()
    );
  }

  public isSlowMoActive(): boolean {
    return this.blinkScars.isSlowMoActive();
  }

  public dismissTutorial(): void {
    this.blinkScars.dismissTutorial();
  }

  private getTrainDeckSurfaceY(x: number, z: number): number {
    // Inside Vault Station ending
    if (this.phase === 'ending_cutscene' || this.phase === 'ending_explode' || this.phase === 'complete') {
      return MAGLEV_TRACK_Y + 0.65;
    }
    // Check if player is above any armored vault car roof
    if (Math.abs(x - MAGLEV_ORIGIN_X) <= VAULT_CAR_WIDTH * 0.56 + 0.35) {
      const localZ = z - this.trainZ;
      const minLocalZ = -VAULT_CAR_LENGTH * 0.5 - 1.2;
      const maxLocalZ = (VAULT_CAR_COUNT - 1) * VAULT_CAR_STEP + VAULT_CAR_LENGTH * 0.5 + 0.8;
      if (localZ >= minLocalZ && localZ <= maxLocalZ) {
        return MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y;
      }
    }
    // Elevated viaduct track deck
    if (Math.abs(x - MAGLEV_ORIGIN_X) <= 5.0) {
      return MAGLEV_TRACK_Y;
    }
    // Lower catch-up safety plane slightly below viaduct
    return MAGLEV_TRACK_Y - 12;
  }

  public start(player: PlayerController, checkpoint: StoryCheckpointId = 'mission4_part_a_intro'): void {
    this.currentCheckpoint = checkpoint;
    this.collisionWorld.clear();
    this.collisionWorld.setTerrainHeightFn((x, z) => this.getTrainDeckSurfaceY(x, z));
    player.setWorldBounds(MAGLEV_WORLD_BOUNDS);
    player.setMaxFlightAltitude(MAGLEV_TRACK_Y + 55);
    player.setExternalWind(0, 1.4);

    // Reset state
    this.blinkScars.clear();
    this.clearBolts();
    this.introAnimTimer = 0;
    this.introPapersThrown = false;
    this.layout.emilyFileProp.visible = false;
    this.layout.frontCarInteriorGroup.visible = false;
    this.layout.vaultExplosionFlash.visible = false;
    this.toBeContinued = false;
    this.fadeOutAlpha = 0;
    this.endingTimer = 0;
    this.fallBehindFailTimer = 0;
    this.fallBehindMeters = null;
    this.hazardWarning = null;
    this.perfectCounterBannerTimer = 0;
    this.elapsedSec = 0;

    for (const c of this.layout.cars) {
      c.cleared = false;
      c.vaultOpen = false;
      c.doorRingMatLeft.color.setHex(0x14b8a6);
      c.doorRingMatRight.color.setHex(0x14b8a6);
    }

    // Reset guards and drones
    for (const g of this.layout.guards) {
      g.knockedOut = false;
      g.health = g.maxHealth;
      g.staggerTimer = 0;
      g.group.rotation.x = 0;
      g.group.position.set(
        g.localOffsetX,
        VAULT_CAR_ROOF_OFFSET_Y,
        this.layout.cars[g.carIndex].localOffsetZ + g.localOffsetZ,
      );
      g.group.visible = true;
    }
    for (const d of this.layout.drones) {
      d.knockedOut = false;
      d.health = d.maxHealth;
      d.group.rotation.set(0, 0, 0);
      d.group.position.set(d.hoverOffsetX, d.hoverHeight, this.layout.cars[d.carIndex].localOffsetZ);
      d.group.visible = true;
    }

    if (checkpoint === 'mission4_part_a_vault') {
      this.trainZ = MAGLEV_TUNNEL_PORTAL_Z + 12;
      this.trainSpeed = MAGLEV_TRAIN_SPEED;
      this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);
      this.phase = 'tunnel_entry';
      this.checkpointCar3Saved = true;
      this.checkpointCar6Saved = true;
      this.checkpointVaultSaved = true;
      this.emilyCarIndex = 0;
      this.playerCarIndex = 0;
      player.teleportTo(
        MAGLEV_ORIGIN_X,
        MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 0.1,
        this.trainZ + 1.5,
        Math.PI,
      );
      return;
    }

    if (checkpoint === 'mission4_part_a_car6') {
      this.trainZ = MAGLEV_START_Z - 980;
      this.trainSpeed = MAGLEV_TRAIN_SPEED;
      this.checkpointCar3Saved = true;
      this.checkpointCar6Saved = true;
      this.emilyCarIndex = 1;
      this.playerCarIndex = 2;
      for (let i = 3; i < VAULT_CAR_COUNT; i++) {
        this.layout.cars[i].cleared = true;
        this.layout.cars[i].doorRingMatLeft.color.setHex(0x22c55e);
        this.layout.cars[i].doorRingMatRight.color.setHex(0x22c55e);
      }
      this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);
      this.phase = 'train_combat';
      player.setCutsceneLock(false, false);
      player.teleportTo(
        MAGLEV_ORIGIN_X,
        MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 0.15,
        this.trainZ + this.layout.cars[2].localOffsetZ,
        Math.PI,
      );
      this.showAlert('CHECKPOINT: Front Vault Cars', 2.2);
      return;
    }

    if (checkpoint === 'mission4_part_a_car3') {
      this.trainZ = MAGLEV_START_Z - 520;
      this.trainSpeed = MAGLEV_TRAIN_SPEED;
      this.checkpointCar3Saved = true;
      this.emilyCarIndex = 3;
      this.playerCarIndex = 4;
      for (let i = 5; i < VAULT_CAR_COUNT; i++) {
        this.layout.cars[i].cleared = true;
        this.layout.cars[i].doorRingMatLeft.color.setHex(0x22c55e);
        this.layout.cars[i].doorRingMatRight.color.setHex(0x22c55e);
      }
      this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);
      this.phase = 'train_combat';
      player.setCutsceneLock(false, false);
      player.teleportTo(
        MAGLEV_ORIGIN_X,
        MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 0.15,
        this.trainZ + this.layout.cars[4].localOffsetZ,
        Math.PI,
      );
      this.showAlert('CHECKPOINT: Mid-Train Cars', 2.2);
      return;
    }

    // Default: Intro cutscene
    this.trainZ = MAGLEV_START_Z;
    this.trainSpeed = MAGLEV_TRAIN_SPEED;
    this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);
    this.emilyCarIndex = 6;
    this.playerCarIndex = 7;
    this.phase = 'intro_cutscene';
    this.dialogueIdx = 0;

    player.setCutsceneLock(true, false);
    player.teleportTo(
      MAGLEV_ORIGIN_X,
      MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 0.1,
      this.trainZ + this.layout.cars[7].localOffsetZ,
      Math.PI,
    );

    this.layout.emilyGroup.visible = true;
    this.layout.emilyGroup.position.set(
      MAGLEV_ORIGIN_X,
      MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y,
      this.trainZ + this.layout.cars[6].localOffsetZ + 2.5,
    );
    this.layout.emilyGroup.rotation.y = 0; // face Phonix (+Z)
    this.showScriptLine(MISSION4_PARTA_INTRO_LINES[0]);
    this.sound.playMaglevWhoosh();
  }

  private showScriptLine(line: DialogueScriptLine): void {
    const state = toDialogueLineState(line);
    this.activeDialogue = state;
    this.dialogueAudio?.playLine(state);

    if (line.eventId === 'emily_vault_raid') {
      this.sound.playEmilyTeleport();
      this.triggerIntroPaperScatter();
    } else if (line.eventId === 'emily_blink_away') {
      this.sound.playEmilyTeleport();
    } else if (line.eventId === 'emily_vault_reading') {
      this.layout.emilyFileProp.visible = true;
    }
  }

  private showCommsLine(line: DialogueScriptLine): void {
    const state = toDialogueLineState(line);
    this.commsLine = state;
    this.commsTimer = line.commsDurationSec ?? 3.2;
    this.dialogueAudio?.playLine(state);
  }

  private showAlert(text: string, duration = 2.2): void {
    this.alertBanner = text;
    this.alertTimer = duration;
  }

  private triggerIntroPaperScatter(): void {
    if (this.introPapersThrown) return;
    this.introPapersThrown = true;
    const baseZ = this.trainZ + this.layout.cars[6].localOffsetZ + 2.0;
    const baseY = MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 1.5;
    for (const p of this.layout.paperStates) {
      p.active = true;
      p.x = MAGLEV_ORIGIN_X + (Math.random() - 0.5) * 1.4;
      p.y = baseY + (Math.random() - 0.4) * 1.2;
      p.z = baseZ + (Math.random() - 0.5) * 1.8;
      p.vx = (Math.random() - 0.5) * 8.5;
      p.vy = 2.0 + Math.random() * 5.2;
      p.vz = 14 + Math.random() * 18;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
    }
  }

  public advanceDialogue(player: PlayerController): void {
    if (this.blinkScars.isTutorialPaused()) {
      this.blinkScars.dismissTutorial();
      return;
    }
    if (this.phase === 'intro_cutscene') {
      this.dialogueIdx++;
      if (this.dialogueIdx < MISSION4_PARTA_INTRO_LINES.length) {
        this.showScriptLine(MISSION4_PARTA_INTRO_LINES[this.dialogueIdx]);
      } else {
        // Emily blinks away -> start gameplay!
        this.activeDialogue = null;
        this.dialogueAudio?.stopLine();
        const emilyPos = this.layout.emilyGroup.position.clone().add(new THREE.Vector3(0, 1.0, 0));
        this.particles.emitBurst(emilyPos, 20, 0x5eead4, 7.0, 0.5);
        this.sound.playEmilyTeleport();
        this.layout.emilyGroup.visible = false;
        this.phase = 'train_combat';
        player.setCutsceneLock(false, false);
        this.showAlert('REACH THE FRONT OF THE VAULT TRAIN', 2.8);
      }
      return;
    }

    if (this.phase === 'ending_cutscene') {
      this.dialogueIdx++;
      if (this.dialogueIdx >= MISSION4_PARTA_ENDING_LINES.length) {
        this.activeDialogue = null;
        this.dialogueAudio?.stopLine();
        this.phase = 'ending_explode';
        this.endingTimer = 0;
        this.layout.emilyFileProp.visible = false;
        this.layout.emilyGroup.rotation.y = 0; // turns toward Phonix
        this.layout.vaultExplosionFlash.visible = true;
        this.layout.vaultExplosionFlash.position.copy(
          this.layout.emilyGroup.position,
        ).add(new THREE.Vector3(0, 1.2, 0));
        this.sound.playRebirthColumnRoar();
        this.callbacks.onShakeCamera(0.85);
      }
      return;
    }

    if (this.commsLine) {
      this.commsLine = null;
      this.commsTimer = 0;
    }
  }

  public handlePlayerImpact(hitPos: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.phase !== 'train_combat') return false;
    let hitAny = false;

    // 1. Check Perfect Counter against Emily's Blink Scar first!
    if (this.blinkScars.checkPlayerMeleeHit(hitPos, Math.max(radius, 3.8))) {
      hitAny = true;
    }

    // 2. Non-lethal takedown on armored KILLA Security Guards
    const worldGuardPos = _tmpVec;
    for (const g of this.layout.guards) {
      if (g.knockedOut) continue;
      g.group.getWorldPosition(worldGuardPos);
      worldGuardPos.y += 1.0;
      if (worldGuardPos.distanceTo(hitPos) <= radius + 0.9) {
        g.health = Math.max(0, g.health - damage);
        g.staggerTimer = 0.45;
        this.particles.emitBurst(worldGuardPos, 8, 0x38bdf8, 5.2, 0.4);
        hitAny = true;
        if (g.health <= 0) {
          g.knockedOut = true;
          g.group.rotation.x = Math.PI / 2;
          g.group.position.y = VAULT_CAR_ROOF_OFFSET_Y + 0.18;
          this.sound.playEnemyDefeat();
          this.showAlert('GUARD KNOCKED OUT', 1.1);
        } else {
          this.sound.playMeleeHit();
        }
      }
    }

    // 3. Disable flying Security Drones
    for (const d of this.layout.drones) {
      if (d.knockedOut) continue;
      d.group.getWorldPosition(worldGuardPos);
      if (worldGuardPos.distanceTo(hitPos) <= radius + 1.1) {
        d.health = Math.max(0, d.health - damage);
        this.particles.emitBurst(worldGuardPos, 10, 0x7dd3fc, 6.0, 0.45);
        hitAny = true;
        if (d.health <= 0) {
          d.knockedOut = true;
          d.group.rotation.z = 0.8;
          this.sound.playEnemyDefeat();
        } else {
          this.sound.playMeleeHit();
        }
      }
    }

    return hitAny;
  }

  public handlePhoenixCry(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    halfAngleRad: number,
    range: number,
    damage: number,
    staggerSec: number,
  ): number {
    if (this.phase !== 'train_combat') return 0;
    let count = 0;
    const wPos = _tmpVec;

    for (const g of this.layout.guards) {
      if (g.knockedOut) continue;
      g.group.getWorldPosition(wPos);
      wPos.y += 1.0;
      const to = wPos.clone().sub(origin);
      const dist = to.length();
      if (dist > range) continue;
      if (to.normalize().angleTo(direction) > halfAngleRad) continue;

      g.health = Math.max(0, g.health - damage * 1.15);
      g.staggerTimer = Math.max(g.staggerTimer, staggerSec + 0.6);
      g.localOffsetZ += 1.4;
      count++;
      this.particles.emitBurst(wPos, 10, 0x38bdf8, 5.8, 0.45);
      if (g.health <= 0) {
        g.knockedOut = true;
        g.group.rotation.x = Math.PI / 2;
        g.group.position.y = VAULT_CAR_ROOF_OFFSET_Y + 0.18;
      }
    }

    for (const d of this.layout.drones) {
      if (d.knockedOut) continue;
      d.group.getWorldPosition(wPos);
      const to = wPos.clone().sub(origin);
      if (to.length() > range) continue;
      if (to.normalize().angleTo(direction) > halfAngleRad) continue;

      d.health = Math.max(0, d.health - damage * 1.25);
      count++;
      this.particles.emitBurst(wPos, 12, 0x7dd3fc, 6.2, 0.45);
      if (d.health <= 0) {
        d.knockedOut = true;
      }
    }

    if (this.blinkScars.canCounterNow()) {
      this.blinkScars.checkPlayerMeleeHit(origin.clone().addScaledVector(direction, 3.0), 4.5);
    }

    return count;
  }

  private clearBolts(): void {
    for (const b of this.stunBolts) {
      this.root.remove(b.mesh);
    }
    this.stunBolts.length = 0;
  }

  private updateWindAndPapers(dt: number, playerPos: THREE.Vector3): void {
    const speedFactor = this.trainSpeed / MAGLEV_TRAIN_SPEED;
    for (let i = 0; i < this.layout.windOffsets.length; i++) {
      const w = this.layout.windOffsets[i];
      w.z += w.speed * Math.max(0.2, speedFactor) * dt;
      if (w.z > 40) {
        w.z = -50;
        w.x = (Math.random() - 0.5) * 18;
        w.y = 0.5 + Math.random() * 10;
      }
      _tmpObj.position.set(
        MAGLEV_ORIGIN_X + w.x,
        MAGLEV_TRACK_Y + w.y,
        playerPos.z + w.z,
      );
      _tmpObj.rotation.set(0, 0, 0);
      _tmpObj.scale.set(1, 1, Math.max(0.35, speedFactor));
      _tmpObj.updateMatrix();
      this.layout.windStreaks.setMatrixAt(i, _tmpObj.matrix);
    }
    this.layout.windStreaks.instanceMatrix.needsUpdate = true;

    let anyPaper = false;
    for (let i = 0; i < this.layout.paperStates.length; i++) {
      const p = this.layout.paperStates[i];
      if (p.active) {
        anyPaper = true;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 2.4 * dt;
        p.rx += 4.2 * dt;
        p.ry += 5.1 * dt;
        if (p.y < MAGLEV_TRACK_Y - 12 || p.z > this.trainZ + 180) {
          p.active = false;
          p.y = -200;
        }
      }
      _tmpObj.position.set(p.x, p.y, p.z);
      _tmpObj.rotation.set(p.rx, p.ry, 0);
      _tmpObj.scale.setScalar(p.active ? 1 : 0.001);
      _tmpObj.updateMatrix();
      this.layout.papersMesh.setMatrixAt(i, _tmpObj.matrix);
    }
    if (anyPaper || this.introPapersThrown) {
      this.layout.papersMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateParallelTrains(dt: number): void {
    for (const pt of this.layout.parallelTrains) {
      pt.position.z += 64 * dt;
      if (pt.position.z > this.trainZ + 220) {
        pt.position.z = this.trainZ - 520 - Math.random() * 240;
      }
    }
  }

  public update(
    rawDt: number,
    player: PlayerController,
    cameraPos: THREE.Vector3,
  ): CutsceneCameraOverride | null {
    const dt = rawDt * this.blinkScars.getTimeScale();
    this.elapsedSec += rawDt;

    if (this.commsTimer > 0) {
      this.commsTimer -= rawDt;
      if (this.commsTimer <= 0) this.commsLine = null;
    }
    if (this.alertTimer > 0) {
      this.alertTimer -= rawDt;
      if (this.alertTimer <= 0) this.alertBanner = null;
    }
    if (this.perfectCounterBannerTimer > 0) {
      this.perfectCounterBannerTimer -= rawDt;
    }
    if (this.haleQuietFollowupTimer > 0) {
      this.haleQuietFollowupTimer = Math.max(0, this.haleQuietFollowupTimer - rawDt);
      if (this.haleQuietFollowupTimer === 0) {
        this.commsLine = {
          id: 'm4-foreshadow-hale-quiet',
          speaker: 'HALE',
          speakerLabel: 'HALE (COMMS)',
          colorHex: '#4ade80',
          text: 'Keep moving.',
          mode: 'comms',
        };
        this.commsTimer = 2.6;
      }
    }
    if (this.foreshadowTextTimer > 0) {
      this.foreshadowTextTimer = Math.max(0, this.foreshadowTextTimer - rawDt);
      if (this.foreshadowTextTimer === 0) this.foreshadowText = null;
    }

    // Carry world train forward along -Z (except when stopped in Vault Station)
    let trainDeltaZ = 0;
    if (!this.blinkScars.isTutorialPaused()) {
      if (this.phase === 'intro_cutscene' || this.phase === 'train_combat') {
        trainDeltaZ = -this.trainSpeed * dt;
        this.trainZ += trainDeltaZ;
        // Loop train smoothly back before tunnel during prolonged combat until player reaches Car #01
        if (this.phase === 'train_combat' && this.playerCarIndex > 0 && this.trainZ < MAGLEV_TUNNEL_PORTAL_Z + 120) {
          const shift = 960;
          this.trainZ += shift;
          player.position.z += shift;
          trainDeltaZ = 0;
          for (const h of this.layout.hazards) {
            h.warned = false;
            h.hitChecked = false;
          }
        }
      } else if (this.phase === 'tunnel_entry') {
        this.trainSpeed = Math.max(0, this.trainSpeed - 18.5 * rawDt);
        trainDeltaZ = -this.trainSpeed * rawDt;
        this.trainZ += trainDeltaZ;
        if (this.trainZ <= MAGLEV_STATION_CENTER_Z + 10 || this.trainSpeed <= 0.4) {
          this.trainSpeed = 0;
          this.phase = 'ending_cutscene';
          this.dialogueIdx = 0;
          this.layout.frontCarInteriorGroup.visible = true;
          this.layout.emilyGroup.visible = true;
          this.layout.emilyFileProp.visible = true;
          this.layout.emilyGroup.position.set(
            MAGLEV_ORIGIN_X,
            MAGLEV_TRACK_Y + 0.65,
            this.trainZ - 2.6,
          );
          this.layout.emilyGroup.rotation.y = Math.PI; // facing away from Phonix
          player.setCutsceneLock(true, false);
          player.teleportTo(
            MAGLEV_ORIGIN_X,
            MAGLEV_TRACK_Y + 0.65,
            this.trainZ + 2.4,
            Math.PI,
          );
          this.showScriptLine(MISSION4_PARTA_ENDING_LINES[0]);
        }
      }
    }

    this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);

    // Carry player smoothly with the speeding train when grounded on roof OR flying in its slipstream
    if (
      (this.phase === 'train_combat' || this.phase === 'tunnel_entry') &&
      trainDeltaZ !== 0 &&
      !this.blinkScars.isTutorialPaused()
    ) {
      const roofY = MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y;
      const localZ = player.position.z - this.trainZ;
      const minLocalZ = -VAULT_CAR_LENGTH * 0.5 - 2.0;
      const maxLocalZ = (VAULT_CAR_COUNT - 1) * VAULT_CAR_STEP + VAULT_CAR_LENGTH * 0.5 + 2.0;
      const onRoofXZ =
        Math.abs(player.position.x - MAGLEV_ORIGIN_X) <= VAULT_CAR_WIDTH * 0.72 &&
        localZ >= minLocalZ &&
        localZ <= maxLocalZ;
      const inSlipstreamXZ =
        Math.abs(player.position.x - MAGLEV_ORIGIN_X) <= 22 &&
        localZ >= -VAULT_CAR_LENGTH * 0.5 - 12 &&
        localZ <= maxLocalZ + 10 &&
        player.position.y >= MAGLEV_TRACK_Y - 6;

      if (onRoofXZ && !player.isFlying() && Math.abs(player.position.y - roofY) < 2.2) {
        player.position.z += trainDeltaZ;
      } else if (player.isFlying() && inSlipstreamXZ) {
        // Stay effortlessly matched beside or above the speeding vault train while flying
        player.position.z += trainDeltaZ;
      } else if (player.isFlying() && localZ > maxLocalZ + 10 && player.velocity.z < -2) {
        // When behind the train tail, flying forward (and boosting with Shift) gives real catch-up thrust
        const forwardRatio = THREE.MathUtils.clamp(-player.velocity.z / 12, 0, 2.2);
        const catchupExtra = (this.trainSpeed * 0.65 + 16 * forwardRatio) * dt;
        player.position.z -= catchupExtra;
      }
    }

    this.updateWindAndPapers(rawDt, player.position);
    this.updateParallelTrains(rawDt);

    // Subtle train rumble shake & rushing whoosh during active riding
    if (this.phase === 'train_combat') {
      this.whooshTimer -= rawDt;
      if (this.whooshTimer <= 0) {
        this.whooshTimer = 4.6 + Math.random() * 3.0;
        this.sound.playMaglevWhoosh();
      }
      if (player.isGrounded && !player.isFlying()) {
        this.callbacks.onShakeCamera(0.032);
      }
    }

    // --- Phase: Intro Cutscene ---
    if (this.phase === 'intro_cutscene') {
      this.introAnimTimer += rawDt;
      player.position.z = this.trainZ + this.layout.cars[7].localOffsetZ;
      this.layout.emilyGroup.position.set(
        MAGLEV_ORIGIN_X,
        MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y,
        this.trainZ + this.layout.cars[6].localOffsetZ + 2.2,
      );
      const line = MISSION4_PARTA_INTRO_LINES[this.dialogueIdx];
      if (line?.cameraShotId === 'maglev_wide') {
        return {
          enabled: true,
          position: new THREE.Vector3(
            MAGLEV_ORIGIN_X + 14.5,
            MAGLEV_TRACK_Y + 9.2,
            this.trainZ + this.layout.cars[6].localOffsetZ + 12.0,
          ),
          lookAt: new THREE.Vector3(
            MAGLEV_ORIGIN_X,
            MAGLEV_TRACK_Y + 4.4,
            this.trainZ + this.layout.cars[6].localOffsetZ + 1.5,
          ),
          fov: 56,
        };
      }
      if (line?.cameraShotId === 'phonix_closeup') {
        return {
          enabled: true,
          position: new THREE.Vector3(
            player.position.x + 1.8,
            player.position.y + 1.75,
            player.position.z - 4.2,
          ),
          lookAt: new THREE.Vector3(player.position.x, player.position.y + 1.4, player.position.z),
          fov: 45,
        };
      }
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.layout.emilyGroup.position.x - 2.1,
          this.layout.emilyGroup.position.y + 1.9,
          this.layout.emilyGroup.position.z + 4.4,
        ),
        lookAt: new THREE.Vector3(
          this.layout.emilyGroup.position.x,
          this.layout.emilyGroup.position.y + 1.35,
          this.layout.emilyGroup.position.z,
        ),
        fov: 44,
      };
    }

    // --- Phase: Active Train-Top Combat ---
    if (this.phase === 'train_combat') {
      // Determine which car the player is currently on/nearest
      const pLocalZ = player.position.z - this.trainZ;
      const estimatedCar = THREE.MathUtils.clamp(
        Math.round(pLocalZ / VAULT_CAR_STEP),
        0,
        VAULT_CAR_COUNT - 1,
      );
      if (estimatedCar < this.playerCarIndex) {
        for (let i = this.playerCarIndex; i > estimatedCar; i--) {
          this.layout.cars[i].cleared = true;
          this.layout.cars[i].doorRingMatLeft.color.setHex(0x22c55e);
          this.layout.cars[i].doorRingMatRight.color.setHex(0x22c55e);
        }
        this.playerCarIndex = estimatedCar;
        this.emilyCarIndex = Math.max(0, estimatedCar - 1);
        this.layout.cars[this.emilyCarIndex].vaultOpen = true;
        this.layout.cars[this.emilyCarIndex].doorRingMatLeft.color.setHex(0x5eead4);
        this.layout.cars[this.emilyCarIndex].doorRingMatRight.color.setHex(0x5eead4);

        if (!this.checkpointCar3Saved && this.playerCarIndex <= 4) {
          this.checkpointCar3Saved = true;
          this.currentCheckpoint = 'mission4_part_a_car3';
          this.callbacks.onCheckpointReached('mission4_part_a_car3');
          this.showAlert('CHECKPOINT SAVED · Mid-Train Cars', 2.0);
        } else if (!this.checkpointCar6Saved && this.playerCarIndex <= 2) {
          this.checkpointCar6Saved = true;
          this.currentCheckpoint = 'mission4_part_a_car6';
          this.callbacks.onCheckpointReached('mission4_part_a_car6');
          this.showAlert('CHECKPOINT SAVED · Front Vault Cars', 2.0);
        }
      }

      // Vault terminal & sealed D-00 cryo car proximity checks
      this.nearVaultTerminal = false;
      this.cryoCarPrompt = null;
      const car4 = this.layout.cars[3];
      if (car4 && !this.vaultTerminalRead) {
        const termZ = this.trainZ + car4.localOffsetZ;
        const distT = Math.hypot(player.position.x - (MAGLEV_ORIGIN_X + 1.25), player.position.z - termZ);
        if (distT < 6.5) {
          this.nearVaultTerminal = true;
        }
      }
      const car2 = this.layout.cars[1];
      if (car2) {
        const cryoZ = this.trainZ + car2.localOffsetZ;
        const distC = Math.hypot(player.position.x - MAGLEV_ORIGIN_X, player.position.z - cryoZ);
        if (distC < 15.5) {
          const cfg4 = getMission4Foreshadow(this.getEffectiveForeshadowLevel());
          if (this.cryoCarPanel && this.cryoCarPanel.material instanceof THREE.MeshBasicMaterial) {
            this.cryoCarPanel.material.opacity = cfg4.d00FrostStrong ? 0.92 : 0.65;
          }
          this.cryoCarPrompt = 'SEALED CRYO CAR · D-00 (Inner scratch marks on frosted glass)';
          if (!this.cryoHaleSpoken) {
            this.cryoHaleSpoken = true;
            this.commsLine = {
              id: 'm4-foreshadow-d00',
              speaker: 'HALE',
              speakerLabel: 'HALE (COMMS)',
              colorHex: '#4ade80',
              text: "That car isn't on the manifest.",
              mode: 'comms',
            };
            this.commsTimer = 3.6;
          }
        }
      }

      // Trigger tunnel entry when player reaches front Car #01!
      if (this.playerCarIndex === 0 && !this.checkpointVaultSaved) {
        this.checkpointVaultSaved = true;
        this.layout.cars[0].cleared = true;
        this.currentCheckpoint = 'mission4_part_a_vault';
        this.callbacks.onCheckpointReached('mission4_part_a_vault');
        this.blinkScars.clear();
        this.clearBolts();
        this.trainZ = MAGLEV_TUNNEL_PORTAL_Z + 18;
        player.position.z = this.trainZ + 1.5;
        this.phase = 'tunnel_entry';
        this.showAlert('ENTERING KILLA VAULT STATION', 2.6);
        this.sound.playMaglevWhoosh();
        return null;
      }

      // Check fall-behind distance relative to tail Car #08
      const tailWorldZ = this.trainZ + (VAULT_CAR_COUNT - 1) * VAULT_CAR_STEP + VAULT_CAR_LENGTH * 0.5;
      const behind = player.position.z - tailWorldZ;
      if (behind > 6) {
        this.fallBehindMeters = Math.round(behind);
        if (behind > FALL_BEHIND_MAX_METERS) {
          this.fallBehindFailTimer += rawDt;
          if (this.fallBehindFailTimer >= 1.2) {
            this.showAlert('TOO FAR BEHIND — Restarting checkpoint', 1.8);
            this.callbacks.onRestartCheckpoint();
          }
        } else {
          this.fallBehindFailTimer = 0;
        }
      } else {
        this.fallBehindMeters = null;
        this.fallBehindFailTimer = 0;
      }

      // Overhead Hazards with warning flash!
      this.hazardWarning = null;
      for (const h of this.layout.hazards) {
        const dz = player.position.z - h.z; // positive while hazard is ahead (-Z) of player
        if (dz > 0 && dz < 72) {
          this.hazardWarning = h.kind === 'bridge' ? 'LOW BRIDGE — DUCK (C) OR JUMP!' : 'OVERHEAD SIGN — DUCK (C) OR FLY!';
          const flash = Math.sin(this.elapsedSec * 22) > 0;
          h.warnMat.color.setHex(flash ? 0xef4444 : 0xf59e0b);
          if (!h.warned && dz < 48) {
            h.warned = true;
            this.sound.playUiToggle();
          }
        }
        if (!h.hitChecked && Math.abs(dz) < 1.6 && Math.abs(player.position.x - MAGLEV_ORIGIN_X) < 3.4) {
          const isLowDuck = player.isCrouching();
          const headY = player.position.y + (isLowDuck ? 0.9 : 1.72);
          const isAbove = player.position.y > h.clearanceY + 0.55;
          if (headY > h.clearanceY && !isAbove && !player.isDashing()) {
            h.hitChecked = true;
            this.callbacks.onShakeCamera(0.6);
            this.callbacks.onDamagePlayer(16, new THREE.Vector3(0, 6.5, 16));
            this.showAlert('HIT OVERHEAD BEAM! Duck with C or fly over!', 2.2);
          }
        }
      }

      // Reusable Blink Scar ambushes (single & 2-3 decoy clusters)
      _tmpForward.set(Math.sin(player.facingYaw), 0, Math.cos(player.facingYaw)).normalize();
      this.blinkScars.update(
        rawDt,
        player.position,
        cameraPos,
        player.isDodging(),
        trainDeltaZ,
        this.layout.emilyGroup,
      );

      if (!this.blinkScars.isActive() && this.fallBehindMeters === null) {
        this.blinkAmbushCooldown -= dt;
        if (this.blinkAmbushCooldown <= 0) {
          const decoys = this.playerCarIndex <= 5 ? (Math.random() < 0.6 ? 2 : 1) : 0;
          this.blinkScars.spawnAmbush(
            player.position,
            _tmpForward,
            decoys,
            -this.trainZ,
            this.trainZ,
            MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y,
          );
          this.blinkAmbushCooldown = 4.6 + Math.random() * 2.4;
        }
      }

      // Emily banter taunts
      this.tauntCooldown -= dt;
      if (this.tauntCooldown <= 0 && !this.commsLine) {
        this.showCommsLine(MISSION4_PARTA_EMILY_TAUNTS[this.tauntIdx % MISSION4_PARTA_EMILY_TAUNTS.length]);
        this.tauntIdx++;
        this.tauntCooldown = 11.5 + Math.random() * 5.0;
      }

      // Update KILLA Security Guards (non-lethal melee stun baton)
      for (const g of this.layout.guards) {
        if (g.knockedOut) continue;
        if (g.staggerTimer > 0) {
          g.staggerTimer = Math.max(0, g.staggerTimer - dt);
          continue;
        }
        g.patrolPhase += dt * 1.4;
        const gWorld = _tmpVec;
        g.group.getWorldPosition(gWorld);
        const distToPlayer = gWorld.distanceTo(player.position);
        if (distToPlayer < 16) {
          g.group.lookAt(player.position.x, gWorld.y, player.position.z);
          if (distToPlayer > 2.15) {
            const pLocZ = player.position.z - this.trainZ;
            const step = 3.2 * dt;
            g.localOffsetZ += Math.sign(pLocZ - (this.layout.cars[g.carIndex].localOffsetZ + g.localOffsetZ)) * step;
            g.localOffsetX += THREE.MathUtils.clamp(player.position.x - g.localOffsetX, -step, step);
            g.localOffsetX = THREE.MathUtils.clamp(g.localOffsetX, -1.7, 1.7);
            g.group.position.set(
              g.localOffsetX,
              VAULT_CAR_ROOF_OFFSET_Y,
              this.layout.cars[g.carIndex].localOffsetZ + g.localOffsetZ,
            );
          } else {
            g.attackCooldown -= dt;
            g.batonArm.rotation.x = Math.sin(this.elapsedSec * 9) * 0.45 - 0.5;
            if (g.attackCooldown <= 0) {
              g.attackCooldown = 1.6;
              this.callbacks.onDamagePlayer(
                8,
                player.position.clone().sub(gWorld).setY(0.2).normalize().multiplyScalar(5.5),
              );
              this.sound.playMeleeHit();
            }
          }
        }
      }

      // Update Security Drones firing stun bolts
      for (const d of this.layout.drones) {
        if (d.knockedOut) {
          d.group.position.y = Math.max(-10, d.group.position.y - 12 * dt);
          continue;
        }
        d.bobPhase += dt * 2.2;
        d.ringMesh.rotation.z += dt * 3.8;
        d.group.position.y = d.hoverHeight + Math.sin(d.bobPhase) * 0.55;
        const dWorld = _tmpVec;
        d.group.getWorldPosition(dWorld);
        if (dWorld.distanceTo(player.position) < 28) {
          d.group.lookAt(player.position);
          d.fireCooldown -= dt;
          if (d.fireCooldown <= 0) {
            d.fireCooldown = 2.6 + Math.random() * 1.1;
            const dir = player.position.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(dWorld).normalize();
            const mesh = new THREE.Mesh(_boltGeo, _boltMat);
            mesh.position.copy(dWorld);
            this.root.add(mesh);
            this.stunBolts.push({
              mesh,
              pos: dWorld.clone(),
              vel: dir.multiplyScalar(22),
              age: 0,
            });
            this.sound.playEnemyShot(false);
          }
        }
      }

      // Update stun bolts
      for (let i = this.stunBolts.length - 1; i >= 0; i--) {
        const b = this.stunBolts[i];
        b.age += dt;
        b.pos.addScaledVector(b.vel, dt);
        b.pos.z += trainDeltaZ;
        b.mesh.position.copy(b.pos);
        if (b.pos.distanceTo(player.position.clone().add(new THREE.Vector3(0, 1.0, 0))) < 1.15) {
          if (!player.isDodging()) {
            this.callbacks.onDamagePlayer(6);
          }
          this.root.remove(b.mesh);
          this.stunBolts.splice(i, 1);
          continue;
        }
        if (b.age > 2.4) {
          this.root.remove(b.mesh);
          this.stunBolts.splice(i, 1);
        }
      }

      return null;
    }

    // --- Phase: Tunnel Entry Braking ---
    if (this.phase === 'tunnel_entry') {
      return {
        enabled: true,
        position: new THREE.Vector3(
          MAGLEV_ORIGIN_X + 7.5,
          MAGLEV_TRACK_Y + 7.2,
          this.trainZ + 12.5,
        ),
        lookAt: new THREE.Vector3(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y + 3.8, this.trainZ - 14),
        fov: 58,
      };
    }

    // --- Phase: Ending Cutscene inside Front Vault Car #01 ---
    if (this.phase === 'ending_cutscene') {
      return {
        enabled: true,
        position: new THREE.Vector3(
          MAGLEV_ORIGIN_X + 1.9,
          MAGLEV_TRACK_Y + 2.35,
          this.trainZ + 3.4,
        ),
        lookAt: new THREE.Vector3(
          MAGLEV_ORIGIN_X,
          MAGLEV_TRACK_Y + 1.95,
          this.trainZ - 2.6,
        ),
        fov: 46,
      };
    }

    // --- Phase: Ending Teal Explosion -> Fade to Black -> TO BE CONTINUED ---
    if (this.phase === 'ending_explode') {
      this.endingTimer += rawDt;
      const scale = 1 + this.endingTimer * 26;
      this.layout.vaultExplosionFlash.scale.setScalar(scale);
      this.layout.vaultExplosionMat.opacity = Math.min(0.95, this.endingTimer * 1.4);
      this.fadeOutAlpha = Math.min(1, Math.max(0, (this.endingTimer - 0.65) / 0.85));
      if (this.endingTimer >= 1.55) {
        this.phase = 'complete';
        if (this.callbacks.onHandOffToPartB) {
          this.callbacks.onHandOffToPartB();
        } else {
          this.toBeContinued = true;
        }
      }
      return {
        enabled: true,
        position: new THREE.Vector3(MAGLEV_ORIGIN_X + 2.4, MAGLEV_TRACK_Y + 2.4, this.trainZ + 4.2),
        lookAt: new THREE.Vector3(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y + 1.9, this.trainZ - 2.2),
        fov: 54,
      };
    }

    return null;
  }

  public getTelemetrySummary(playerPos: THREE.Vector3, gameOver: boolean): MissionTelemetry {
    const frontCarZ = this.trainZ;
    const distToFront = Math.max(0, Math.round(playerPos.z - frontCarZ));
    const clearedCars = this.layout.cars.filter((c) => c.cleared).length;
    const progress = THREE.MathUtils.clamp(
      (VAULT_CAR_COUNT - 1 - this.playerCarIndex) / (VAULT_CAR_COUNT - 1),
      0,
      1,
    );

    const objective: MissionObjectiveState | null =
      this.phase === 'train_combat'
        ? {
            title: 'Reach the front of the vault train',
            detail:
              this.fallBehindMeters !== null
                ? `Catch up to the train! (${this.fallBehindMeters}m behind — Fly with F)`
                : `Car ${this.layout.cars[this.playerCarIndex]?.numberLabel ?? '08'} → Car 01 · Duck (C) under beams`,
            targetPos: { x: MAGLEV_ORIGIN_X, y: MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y + 1, z: frontCarZ },
            distanceMeters: distToFront,
          }
        : null;

    return {
      mode: 'mission4_part_a',
      cutsceneActive: this.isInputBlocked() && !this.toBeContinued && !this.blinkScars.isTutorialPaused(),
      activeDialogue: this.activeDialogue ?? this.commsLine,
      objective,
      interactionPrompt:
        this.phase === 'train_combat' && this.blinkScars.canCounterNow()
          ? 'PUNCH NOW — PERFECT COUNTER!'
          : this.phase === 'train_combat' && this.nearVaultTerminal
            ? 'Press E · Read Vault Terminal'
            : null,
      holdInteractProgress: null,
      guardsNeutralized: this.layout.guards.filter((g) => g.knockedOut).length,
      totalGuards: this.layout.guards.length,
      doorsBreached: clearedCars,
      elapsedSeconds: Number(this.elapsedSec.toFixed(1)),
      partAComplete: this.toBeContinued,
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: this.phase === 'train_combat',
      slowMoActive: this.blinkScars.isSlowMoActive(),
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver,
      fadeOutAlpha: this.fadeOutAlpha,
      partLabel: 'Mission 4 · Blinkstorm (Part A)',
      altitudeMeters: Math.max(0, Math.round(playerPos.y - MAGLEV_TRACK_Y)),
      flightLockedReason: null,
      toBeContinued: this.toBeContinued,
      toBeContinuedTitle: this.toBeContinued ? 'BLINKSTORM' : null,
      toBeContinuedSubtitle: this.toBeContinued ? 'Chapter Four · Part A Complete' : null,
      missionAlert: this.alertBanner,
      trainProgress: progress,
      trainCars: this.layout.cars
        .slice()
        .reverse() // Display Car 08 (rear) -> Car 01 (front) left-to-right
        .map((c) => ({
          index: c.index,
          numberLabel: c.numberLabel,
          cleared: c.cleared,
          emilyHere: c.index === this.emilyCarIndex,
          playerHere: c.index === this.playerCarIndex,
          checkpoint: c.index === 4 || c.index === 2 || c.index === 0,
        })),
      hazardWarning: this.hazardWarning,
      blinkScarTutorial: this.blinkScars.isTutorialPaused(),
      perfectCounterBanner: this.perfectCounterBannerTimer > 0,
      fallBehindMeters: this.fallBehindMeters,
      foreshadowLevel: this.getEffectiveForeshadowLevel(),
      foreshadowText: this.foreshadowText,
      cryoCarPrompt: this.cryoCarPrompt,
    };
  }

  public dispose(): void {
    this.clearBolts();
    this.blinkScars.dispose();
    this.layout.dispose();
    this.extraGeos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
    this.root.parent?.remove(this.root);
  }
}
