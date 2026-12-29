import * as THREE from 'three';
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
  Mission4CompleteStats,
  Mission4FightLocationId,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import {
  HALCYON_CENTER_X,
  HALCYON_CENTER_Z,
  HALCYON_ROOF_Y,
  HALCYON_WIDTH,
  HalcyonTowerBuilder,
} from '../world/HalcyonTowerBuilder';
import {
  STORM_DRAINS_ENTRY_X,
  STORM_DRAINS_ENTRY_Z,
  STORM_DRAINS_FLOOR_Y,
  StormDrainsBuilder,
} from '../world/StormDrainsBuilder';
import { BlinkScarSystem } from './BlinkScarSystem';
import { getBossDifficultyScale, getLastBossDefeated } from './BossOrderSystem';
import {
  BossCounterDef,
  CHOICE_MOMENT_DEFS,
  getBossCounterDef,
  getBossReactionLine,
} from './BossReactionsContent';
import {
  MISSION4_PARTB_DEFEAT_LINE_1,
  MISSION4_PARTB_DEFEAT_LINE_2,
  MISSION4_PARTB_SPARE_LINES,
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
  MaglevSceneLayout,
  VAULT_CAR_ROOF_OFFSET_Y,
  buildMaglevVaultTrainScene,
} from './MaglevVaultTrainBuilder';
import { HeroChoiceOutcome, StoryCheckpointId } from './StorySave';

export type Mission4PartBPhase =
  | 'combat'
  | 'defeat_line_1'
  | 'd12_file_closeup'
  | 'defeat_line_2'
  | 'choice'
  | 'spare_outcome'
  | 'absorb_outcome'
  | 'complete';

export interface Mission4PartBCallbacks {
  onShakeCamera: (amount: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onCheckpointReached?: (checkpoint: StoryCheckpointId) => void;
  onRecoverD12File?: () => void;
  onChoiceMade?: (
    heroId: 'emily',
    outcome: HeroChoiceOutcome,
    witnessType?: ChoiceWitnessType,
    witnessWeight?: number,
  ) => void;
  onMissionComplete?: (stats: Mission4CompleteStats) => void;
  onRequestFlightToggle?: (enabled: boolean) => void;
}

export const FIGHT_LOCATION_ORDER: readonly Mission4FightLocationId[] = [
  'vault_station',
  'halcyon_rooftop',
  'storm_drains',
  'halcyon_face',
  'vault_train',
];

const LOCATION_LABELS: Record<Mission4FightLocationId, string> = {
  vault_station: 'THE VAULT STATION',
  halcyon_rooftop: 'HALCYON TOWER ROOFTOP',
  storm_drains: 'THE STORM DRAINS',
  halcyon_face: 'FACE OF HALCYON TOWER',
  vault_train: 'MOVING VAULT TRAIN',
};

const BOSS_BASE_MAX_HP = 1000;
const TRAVEL_INTERVAL_SEC = 25.0;
const CHOICE_HOLD_SEC = CHOICE_MOMENT_DEFS.emily.holdSeconds;

const _tmpVec = new THREE.Vector3();

/**
 * Mission 4, Part B: BOSS FIGHT — BLINK (Emily).
 * Features the Travelling Fight across 5 locations (cycling every 25s or after
 * big combos), final phase (<25% HP) broken-film-reel teleport frenzy, Halcyon
 * rooftop defeat + D-12 file close-up, and the reusable Spare / Absorb choice.
 */
export class Mission4PartBController {
  public readonly root = new THREE.Group();
  public readonly layout: MaglevSceneLayout;
  public readonly blinkScars: BlinkScarSystem;

  private readonly sound: SoundEffects;
  private readonly collisionWorld: CollisionWorld;
  private readonly particles: ParticleEffects;
  private readonly halcyon: HalcyonTowerBuilder;
  private readonly stormDrains: StormDrainsBuilder;
  private readonly callbacks: Mission4PartBCallbacks;

  private phase: Mission4PartBPhase = 'combat';
  private maxHp = BOSS_BASE_MAX_HP;
  private damageScale = 1.0;
  private bossHp = BOSS_BASE_MAX_HP;
  private lastBossOverride: BossOrderEntry | null | undefined = undefined;
  private bossReactionLine: string | null = null;
  private bossReactionTimer = 0;
  private activeCounterDef: BossCounterDef | null = null;
  private counterPhaseActive = false;
  private emilyDodgeCooldown = 0;
  private elapsedSec = 0;
  private perfectCounters = 0;
  private scarCooldown = 1.4;
  private scarsInCycle = 0;
  private emilyRecoverTimer = 0;
  private emilyStaggerTimer = 0;

  private locationIndex = 0;
  private locationTimer = 0;
  private travelLocationBanner: string | null = null;
  private travelBannerTimer = 0;
  private flashOverlayTimer = 0;
  private finalPhaseSwitchTimer = 2.5;
  private filmGlitchIntensity = 0;
  private filmGlitchTimer = 0;
  private freezeFrameTimer = 0;
  private hazardWarning: string | null = null;
  private alertBanner: string | null = null;
  private alertTimer = 0;
  private perfectCounterBannerTimer = 0;

  // Moving train position in vault_train or vault_station hazard modes
  private trainZ = MAGLEV_START_Z;
  private stationTrainZ = MAGLEV_STATION_CENTER_Z + 120;
  private stationTrainDir = -1;
  private stationTrainActive = false;
  private trainDeltaZ = 0;
  private vaultRoofY = MAGLEV_TRACK_Y + VAULT_CAR_ROOF_OFFSET_Y;

  // Active Emily actor placed in world (rooftop/drains/face/station/train)
  private emilyWorldPos = new THREE.Vector3();
  private pendingTeleportPlayer: { x: number; y: number; z: number; yaw: number; enableFlight?: boolean; disableFlight?: boolean } | null = null;
  private windDir = new THREE.Vector3(1, 0, 0.2).normalize();
  private elecDamageCooldown = 0;
  private rigHitCooldown = 0;
  private carHitCooldown = 0;

  // Defeat & Choice cutscene props
  private activeDialogue: DialogueLineState | null = null;
  private dialogueAudio: DialogueAudioAdapter | null = null;
  private spareHoldProgress = 0;
  private absorbHoldProgress = 0;
  private chosenOutcome: HeroChoiceOutcome | null = null;
  private outcomeTimer = 0;
  private completeStats: Mission4CompleteStats | null = null;
  private d12Recovered = false;
  private sparkOrb!: THREE.Mesh;
  private burnedFileProp!: THREE.Mesh;

  private extraGeos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];

  constructor(
    scene: THREE.Scene,
    sound: SoundEffects,
    collisionWorld: CollisionWorld,
    particles: ParticleEffects,
    halcyon: HalcyonTowerBuilder,
    stormDrains: StormDrainsBuilder,
    callbacks: Mission4PartBCallbacks,
  ) {
    this.sound = sound;
    this.collisionWorld = collisionWorld;
    this.particles = particles;
    this.halcyon = halcyon;
    this.stormDrains = stormDrains;
    this.callbacks = callbacks;

    this.layout = buildMaglevVaultTrainScene();
    this.root.add(this.layout.root);

    // Move Emily into root so she can travel freely between Maglev & Open World landmarks
    this.layout.emilyGroup.parent?.remove(this.layout.emilyGroup);
    this.root.add(this.layout.emilyGroup);

    // Spare golden spark & burned D-12 file prop for rooftop defeat
    this.sparkOrb = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.28, 12, 12)),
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
    this.root.add(this.sparkOrb);

    this.burnedFileProp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.55, 0.04, 0.72)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x292524,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.45,
          roughness: 0.92,
        }),
      ),
    );
    this.burnedFileProp.visible = false;
    this.root.add(this.burnedFileProp);

    this.blinkScars = new BlinkScarSystem(sound, {
      onEmilyEmerge: (pos) => {
        this.emilyWorldPos.copy(pos);
        this.layout.emilyGroup.visible = true;
      },
      onEmilyStrikePlayer: (dmg, kb, dodged) => {
        if (dodged) {
          this.showAlert('DODGED!', 1.2);
          return;
        }
        if (dmg > 0) {
          this.callbacks.onDamagePlayer(dmg, kb);
          this.callbacks.onShakeCamera(0.26);
        }
      },
      onPerfectCounter: (emilyPos) => {
        this.perfectCounters++;
        this.perfectCounterBannerTimer = 1.4;
        this.emilyRecoverTimer = 1.8;
        this.damageBoss(140, true);
        this.callbacks.onShakeCamera(0.42);
        this.particles.emitBurst(emilyPos, 28, 0x5eead4, 12.5, 0.52, 4, 1.5);
        // After a big combo (3 scars) teleport right away (if not final phase)
        if (this.bossHp > this.maxHp * 0.25 && this.scarsInCycle >= 3 && this.phase === 'combat') {
          this.triggerTravelToNextLocation(false);
        }
      },
      onEmilyBlinkAway: () => {
        this.emilyRecoverTimer = 1.1; // Brief post-combo opening for normal punches
        if (this.bossHp > this.maxHp * 0.25 && this.scarsInCycle >= 3 && this.phase === 'combat') {
          this.triggerTravelToNextLocation(false);
        }
      },
      onSpawnParticles: (pos, colorHex, count) => {
        this.particles.emitBurst(pos, count, colorHex, 9.5, 0.42, 3, 1.0);
      },
    });
    this.root.add(this.blinkScars.root);

    // Hide guards & drones from Part A — Part B is pure 1v1 Blink boss fight
    for (const g of this.layout.guards) g.group.visible = false;
    for (const d of this.layout.drones) d.group.visible = false;
    this.layout.vaultStationInterior.visible = true;

    scene.add(this.root);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.extraGeos.push(g);
    return g;
  }
  private trackMat<T extends THREE.Material>(m: T): T {
    this.extraMats.push(m);
    return m;
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.dialogueAudio = adapter;
  }

  public getCurrentLocationId(): Mission4FightLocationId {
    return FIGHT_LOCATION_ORDER[this.locationIndex];
  }

  public isFlightAllowed(): boolean {
    if (this.isInputBlocked()) return false;
    return this.getCurrentLocationId() !== 'storm_drains';
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'defeat_line_1' ||
      this.phase === 'd12_file_closeup' ||
      this.phase === 'defeat_line_2' ||
      this.phase === 'choice' ||
      this.phase === 'spare_outcome' ||
      this.phase === 'absorb_outcome' ||
      this.phase === 'complete'
    );
  }

  public start(
    player: PlayerController,
    checkpoint: StoryCheckpointId = 'mission4_part_b_boss',
    startLocation: Mission4FightLocationId = 'vault_station',
  ): void {
    const scale = getBossDifficultyScale();
    this.maxHp = Math.round(BOSS_BASE_MAX_HP * scale.healthMultiplier);
    this.damageScale = scale.damageMultiplier;
    const lastBoss =
      this.lastBossOverride !== undefined ? this.lastBossOverride : getLastBossDefeated();
    const rLine = getBossReactionLine('emily', lastBoss);
    this.bossReactionLine = rLine || null;
    this.bossReactionTimer = rLine ? 6.0 : 0;
    this.activeCounterDef = getBossCounterDef('emily', lastBoss);
    this.counterPhaseActive = false;
    this.emilyDodgeCooldown = 0;

    this.phase = 'combat';
    this.bossHp = this.maxHp;
    this.elapsedSec = 0;
    this.perfectCounters = 0;
    this.scarsInCycle = 0;
    this.scarCooldown = 1.2;
    this.locationTimer = 0;
    this.spareHoldProgress = 0;
    this.absorbHoldProgress = 0;
    this.chosenOutcome = null;
    this.outcomeTimer = 0;
    this.completeStats = null;
    this.d12Recovered = false;
    this.activeDialogue = null;
    this.burnedFileProp.visible = false;
    this.sparkOrb.visible = false;
    this.layout.emilyGroup.scale.set(1, 1, 1);
    this.layout.emilyFileProp.visible = false;
    this.blinkScars.clear();

    if (checkpoint === 'mission4_part_b_defeat') {
      this.bossHp = 0;
      this.enterDefeatSequence(player);
      return;
    }

    const idx = Math.max(0, FIGHT_LOCATION_ORDER.indexOf(startLocation));
    this.applyLocation(idx, player, false);
  }

  public jumpToLocation(locationId: Mission4FightLocationId, player: PlayerController): void {
    const idx = FIGHT_LOCATION_ORDER.indexOf(locationId);
    if (idx < 0) return;
    if (this.phase !== 'combat') {
      this.start(player, 'mission4_part_b_boss', locationId);
      return;
    }
    this.applyLocation(idx, player, false);
  }

  public setLastBossOverride(override: BossOrderEntry | null | undefined): void {
    this.lastBossOverride = override;
  }

  public jumpToChoiceMoment(player: PlayerController): void {
    this.bossHp = 0;
    this.enterDefeatSequence(player);
    this.activeDialogue = null;
    this.dialogueAudio?.stopLine();
    this.phase = 'choice';
    this.spareHoldProgress = 0;
    this.absorbHoldProgress = 0;
    player.setCutsceneLock(true, true);
  }

  public tryBlinkDodgeLink(): boolean {
    if (
      this.counterPhaseActive &&
      this.activeCounterDef?.counterKey === 'emily_blink_dodge_link' &&
      this.emilyDodgeCooldown <= 0 &&
      this.phase === 'combat'
    ) {
      this.emilyDodgeCooldown = BALANCE.bossCounters.emilyDodgeCooldownSec;
      this.sound.playEmilyTeleport();
      this.emilyWorldPos.x += (Math.random() < 0.5 ? -1 : 1) * 9.5;
      this.layout.emilyGroup.position.copy(this.emilyWorldPos);
      this.particles.emitBurst(this.emilyWorldPos, 18, 0x5eead4, 9, 0.4);
      this.showAlert('BLINK SLIPPED OUT OF RANGE!', 1.5);
      return true;
    }
    return false;
  }

  private showAlert(text: string, duration = 2.4): void {
    this.alertBanner = text;
    this.alertTimer = duration;
  }

  private showScriptLine(line: DialogueScriptLine): void {
    const state = toDialogueLineState(line);
    this.activeDialogue = state;
    this.dialogueAudio?.playLine(state);
  }

  private triggerTravelToNextLocation(isFinalGlitch: boolean): void {
    const nextIdx = (this.locationIndex + 1) % FIGHT_LOCATION_ORDER.length;
    this.applyLocation(nextIdx, undefined, isFinalGlitch);
  }

  private applyLocation(index: number, player?: PlayerController, isFinalGlitch = false): void {
    this.locationIndex = index;
    const loc = FIGHT_LOCATION_ORDER[index];
    this.locationTimer = 0;
    this.scarsInCycle = 0;
    this.scarCooldown = isFinalGlitch ? 0.55 : 1.05;
    this.blinkScars.clear();

    this.sound.playEmilyTeleport();
    this.callbacks.onShakeCamera(isFinalGlitch ? 0.55 : 0.35);

    this.travelLocationBanner = LOCATION_LABELS[loc];
    this.travelBannerTimer = 2.6;
    this.flashOverlayTimer = 0.25;

    if (isFinalGlitch) {
      this.filmGlitchTimer = 0.85;
      this.filmGlitchIntensity = 1.0;
      this.freezeFrameTimer = 0.08;
    }

    // Configure landmark hazard states
    this.halcyon.setCombatMode(loc === 'halcyon_face');
    this.stormDrains.setHazardsActive(loc === 'storm_drains');
    this.stationTrainActive = loc === 'vault_station';

    let px = 0;
    let py = 0;
    let pz = 0;
    let pyaw = 0;
    let enableFlight = false;
    let disableFlight = false;

    if (loc === 'vault_station') {
      this.stationTrainZ = MAGLEV_STATION_CENTER_Z + 95;
      this.stationTrainDir = -1;
      this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.stationTrainZ);
      px = MAGLEV_ORIGIN_X + 7.5;
      py = MAGLEV_TRACK_Y + 0.3;
      pz = MAGLEV_STATION_CENTER_Z;
      pyaw = -Math.PI * 0.5;
      this.emilyWorldPos.set(MAGLEV_ORIGIN_X - 5.5, MAGLEV_TRACK_Y + 0.3, MAGLEV_STATION_CENTER_Z - 4);
      this.showAlert('WATCH THE TRACKS — VAULT TRAIN INBOUND!', 2.6);
    } else if (loc === 'halcyon_rooftop') {
      px = HALCYON_CENTER_X;
      py = HALCYON_ROOF_Y + 0.35;
      pz = HALCYON_CENTER_Z + 6.5;
      pyaw = Math.PI;
      this.emilyWorldPos.set(HALCYON_CENTER_X, HALCYON_ROOF_Y + 0.35, HALCYON_CENTER_Z - 5.5);
      this.showAlert('STRONG WIND · AVOID THE FLYING CAR LANE!', 2.6);
    } else if (loc === 'storm_drains') {
      px = STORM_DRAINS_ENTRY_X;
      py = STORM_DRAINS_FLOOR_Y + 0.35;
      pz = STORM_DRAINS_ENTRY_Z - 14;
      pyaw = Math.PI;
      this.emilyWorldPos.set(STORM_DRAINS_ENTRY_X, STORM_DRAINS_FLOOR_Y + 0.35, STORM_DRAINS_ENTRY_Z - 26);
      disableFlight = true;
      this.showAlert('LOW CEILING · FLIGHT DISABLED · AVOID ELECTRIFIED WATER!', 3.0);
    } else if (loc === 'halcyon_face') {
      px = HALCYON_CENTER_X - HALCYON_WIDTH * 0.5 - 14;
      py = 160;
      pz = HALCYON_CENTER_Z + 4;
      pyaw = -Math.PI * 0.5;
      enableFlight = true;
      this.emilyWorldPos.set(HALCYON_CENTER_X - HALCYON_WIDTH * 0.5 - 12, 162, HALCYON_CENTER_Z - 6);
      this.showAlert('AERIAL FIGHT · DODGE SWINGING RIGS & BURSTING GLASS!', 2.8);
    } else {
      // vault_train
      this.trainZ = MAGLEV_START_Z + 220;
      this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);
      px = MAGLEV_ORIGIN_X;
      py = this.vaultRoofY + 0.25;
      pz = this.trainZ - 32;
      pyaw = 0;
      this.emilyWorldPos.set(MAGLEV_ORIGIN_X, this.vaultRoofY + 0.25, this.trainZ - 44);
      this.showAlert('ON TOP OF THE VAULT TRAIN · DUCK OVERHEAD BEAMS!', 2.6);
    }

    this.layout.emilyGroup.visible = true;
    this.layout.emilyGroup.position.copy(this.emilyWorldPos);
    this.particles.emitBurst(this.emilyWorldPos.clone().add(new THREE.Vector3(0, 1, 0)), 26, 0x14b8a6, 11, 0.45, 3, 1.2);

    if (player) {
      if (disableFlight) this.callbacks.onRequestFlightToggle?.(false);
      if (enableFlight) this.callbacks.onRequestFlightToggle?.(true);
      player.teleportTo(px, py, pz, pyaw);
      this.pendingTeleportPlayer = null;
    } else {
      this.pendingTeleportPlayer = { x: px, y: py, z: pz, yaw: pyaw, enableFlight, disableFlight };
    }
  }

  private damageBoss(baseDamage: number, isCounter = false, isStaggeredHit = false): void {
    if (this.phase !== 'combat') return;
    let mult = 1.0;
    if (!isCounter) {
      if (this.emilyStaggerTimer > 0 || isStaggeredHit) {
        mult = 1.0;
      } else if (this.emilyRecoverTimer > 0) {
        mult = 1.1;
      } else {
        // Normal hits barely scratch Blink unless recovering or countered!
        mult = 0.22;
      }
    }

    this.bossHp = Math.max(0, this.bossHp - baseDamage * mult);
    this.particles.emitBurst(
      this.layout.emilyGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
      isCounter ? 22 : 10,
      isCounter ? 0x5eead4 : 0x99f6e4,
      isCounter ? 10.5 : 6.0,
      0.38,
      3,
      1.1,
    );
    this.sound.playMeleeHit();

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
      this.showAlert(this.activeCounterDef.hintText, 4.2);
    }

    if (this.bossHp <= this.maxHp * 0.25 && this.finalPhaseSwitchTimer > 2.9) {
      this.finalPhaseSwitchTimer = 2.6;
      this.showAlert('BLINK IS PANICKING — KEEP COUNTERING!', 2.8);
    }
  }

  public handlePlayerImpact(pos: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.phase !== 'combat') return false;
    // 1. Check Perfect Counter inside BlinkScarSystem first
    if (this.blinkScars.checkPlayerMeleeHit(pos, radius + 1.8)) {
      return true;
    }
    // 2. Direct hit on Emily while visible
    if (
      this.layout.emilyGroup.visible &&
      pos.distanceTo(this.layout.emilyGroup.position) <= radius + 2.8
    ) {
      this.damageBoss(damage, false, this.emilyStaggerTimer > 0);
      if (this.emilyRecoverTimer <= 0 && this.emilyStaggerTimer <= 0) {
        this.showAlert('LOW DMG — USE PERFECT COUNTERS OR PHOENIX CRY!', 1.6);
      }
      return true;
    }
    return false;
  }

  public handlePhoenixCry(origin: THREE.Vector3, dir: THREE.Vector3, range: number, damage: number): void {
    if (this.phase !== 'combat' || !this.layout.emilyGroup.visible) return;
    if (
      this.counterPhaseActive &&
      this.activeCounterDef?.counterKey === 'emily_blink_dodge_sound' &&
      this.emilyDodgeCooldown <= 0
    ) {
      this.emilyDodgeCooldown = BALANCE.bossCounters.emilyDodgeCooldownSec;
      this.sound.playEmilyTeleport();
      this.emilyWorldPos.x += (Math.random() < 0.5 ? -1 : 1) * 7.5;
      this.layout.emilyGroup.position.copy(this.emilyWorldPos);
      this.particles.emitBurst(this.emilyWorldPos, 18, 0x5eead4, 9, 0.4);
      this.showAlert('BLINK DODGED THE CONE!', 1.5);
      return;
    }
    const toE = _tmpVec.subVectors(this.layout.emilyGroup.position, origin);
    const dist = toE.length();
    if (dist > range + 2.5 || dist < 0.2) return;
    if (toE.normalize().dot(dir) >= 0.45) {
      this.emilyStaggerTimer = 2.2;
      this.emilyRecoverTimer = 2.2;
      this.damageBoss(damage * 1.15, false, true);
      this.showAlert('BLINK STAGGERED!', 1.8);
      this.callbacks.onShakeCamera(0.32);
    }
  }

  private enterDefeatSequence(player?: PlayerController): void {
    this.phase = 'defeat_line_1';
    this.blinkScars.clear();
    this.halcyon.setCombatMode(false);
    this.stormDrains.setHazardsActive(false);
    this.stationTrainActive = false;
    this.filmGlitchIntensity = 0;
    this.travelLocationBanner = null;
    this.hazardWarning = null;
    this.activeDialogue = null;

    // Ends on Halcyon Tower rooftop at night with city lights below
    this.locationIndex = FIGHT_LOCATION_ORDER.indexOf('halcyon_rooftop');
    this.emilyWorldPos.set(HALCYON_CENTER_X, HALCYON_ROOF_Y + 0.15, HALCYON_CENTER_Z - 2.0);
    this.layout.emilyGroup.visible = true;
    this.layout.emilyGroup.position.copy(this.emilyWorldPos);
    this.layout.emilyGroup.rotation.set(0.28, 0, 0);
    this.layout.emilyFileProp.visible = true;

    const px = HALCYON_CENTER_X;
    const py = HALCYON_ROOF_Y + 0.3;
    const pz = HALCYON_CENTER_Z + 2.4;
    if (player) {
      player.setCutsceneLock(true, true);
      this.callbacks.onRequestFlightToggle?.(false);
      player.teleportTo(px, py, pz, Math.PI);
    } else {
      this.pendingTeleportPlayer = { x: px, y: py, z: pz, yaw: Math.PI, disableFlight: true };
    }

    this.callbacks.onCheckpointReached?.('mission4_part_b_defeat');
    this.showScriptLine(MISSION4_PARTB_DEFEAT_LINE_1);
  }

  public advanceDialogue(): void {
    this.dialogueAudio?.stopLine();
    if (this.phase === 'defeat_line_1') {
      this.phase = 'd12_file_closeup';
      this.activeDialogue = null;
      if (!this.d12Recovered) {
        this.d12Recovered = true;
        this.callbacks.onRecoverD12File?.();
      }
      return;
    }
    if (this.phase === 'd12_file_closeup') {
      this.phase = 'defeat_line_2';
      this.showScriptLine(MISSION4_PARTB_DEFEAT_LINE_2);
      return;
    }
    if (this.phase === 'defeat_line_2') {
      this.phase = 'choice';
      this.activeDialogue = null;
      this.spareHoldProgress = 0;
      this.absorbHoldProgress = 0;
      return;
    }
    if (this.phase === 'spare_outcome') {
      this.activeDialogue = null;
      this.finishMission('spared');
    }
  }

  private executeChoice(outcome: HeroChoiceOutcome): void {
    this.chosenOutcome = outcome;
    this.outcomeTimer = 0;
    const def = CHOICE_MOMENT_DEFS.emily;
    this.callbacks.onChoiceMade?.('emily', outcome, def.witnessType, def.witnessWeight);

    if (outcome === 'spared') {
      this.phase = 'spare_outcome';
      this.sparkOrb.visible = true;
      this.sparkOrb.position.copy(this.emilyWorldPos).add(new THREE.Vector3(0, 1.15, 0));
      this.sound.playKeycardPickup();
      this.showScriptLine(MISSION4_PARTB_SPARE_LINES[0]);
    } else {
      this.phase = 'absorb_outcome';
      this.sound.playDrakeRumble();
      this.particles.emitBurst(
        this.emilyWorldPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
        52, 0x991b1b, 10.5, 1.25, -2.5, 3.0,
      );
      this.particles.emitBurst(
        this.emilyWorldPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
        34, 0x52525b, 7.2, 1.0, -1.5, 2.4,
      );
    }
  }

  private finishMission(outcome: HeroChoiceOutcome): void {
    this.phase = 'complete';
    this.completeStats = {
      elapsedSeconds: Number(this.elapsedSec.toFixed(1)),
      perfectCounters: this.perfectCounters,
      choice: outcome,
    };
    this.callbacks.onMissionComplete?.(this.completeStats);
  }

  public update(
    dt: number,
    player: PlayerController,
    cameraPos: THREE.Vector3,
    isPlayerDodging: boolean,
    holdE: boolean,
    holdQ: boolean,
  ): CutsceneCameraOverride | null {
    // Handle deferred player teleport (e.g. triggered during update loop)
    if (this.pendingTeleportPlayer) {
      const tp = this.pendingTeleportPlayer;
      if (tp.disableFlight) this.callbacks.onRequestFlightToggle?.(false);
      if (tp.enableFlight) this.callbacks.onRequestFlightToggle?.(true);
      player.teleportTo(tp.x, tp.y, tp.z, tp.yaw);
      if (this.phase === 'defeat_line_1') {
        player.setCutsceneLock(true, true);
      }
      this.pendingTeleportPlayer = null;
    }

    // Freeze frame effect on broken film reel switch
    if (this.freezeFrameTimer > 0) {
      this.freezeFrameTimer = Math.max(0, this.freezeFrameTimer - dt);
      return null;
    }

    if (this.alertTimer > 0) {
      this.alertTimer = Math.max(0, this.alertTimer - dt);
      if (this.alertTimer === 0) this.alertBanner = null;
    }
    if (this.bossReactionTimer > 0) {
      this.bossReactionTimer = Math.max(0, this.bossReactionTimer - dt);
      if (this.bossReactionTimer === 0) this.bossReactionLine = null;
    }
    if (this.emilyDodgeCooldown > 0) {
      this.emilyDodgeCooldown = Math.max(0, this.emilyDodgeCooldown - dt);
    }
    if (this.travelBannerTimer > 0) {
      this.travelBannerTimer = Math.max(0, this.travelBannerTimer - dt);
      if (this.travelBannerTimer === 0) this.travelLocationBanner = null;
    }
    if (this.flashOverlayTimer > 0) {
      this.flashOverlayTimer = Math.max(0, this.flashOverlayTimer - dt);
    }
    if (this.filmGlitchTimer > 0) {
      this.filmGlitchTimer = Math.max(0, this.filmGlitchTimer - dt);
      this.filmGlitchIntensity = Math.min(1, this.filmGlitchTimer / 0.85);
    } else {
      this.filmGlitchIntensity = 0;
    }
    if (this.perfectCounterBannerTimer > 0) {
      this.perfectCounterBannerTimer = Math.max(0, this.perfectCounterBannerTimer - dt);
    }
    if (this.emilyRecoverTimer > 0) this.emilyRecoverTimer = Math.max(0, this.emilyRecoverTimer - dt);
    if (this.emilyStaggerTimer > 0) this.emilyStaggerTimer = Math.max(0, this.emilyStaggerTimer - dt);
    if (this.elecDamageCooldown > 0) this.elecDamageCooldown = Math.max(0, this.elecDamageCooldown - dt);
    if (this.rigHitCooldown > 0) this.rigHitCooldown = Math.max(0, this.rigHitCooldown - dt);
    if (this.carHitCooldown > 0) this.carHitCooldown = Math.max(0, this.carHitCooldown - dt);

    if (this.phase === 'combat') {
      this.elapsedSec += dt;
      const loc = this.getCurrentLocationId();
      const isFinalPhase = this.bossHp <= this.maxHp * 0.25;

      // Travelling fight timer (25s normal, or 2-3s panic frenzy below 25% HP!)
      if (isFinalPhase) {
        this.finalPhaseSwitchTimer -= dt;
        if (this.finalPhaseSwitchTimer <= 0) {
          this.finalPhaseSwitchTimer = 2.1 + Math.random() * 0.9;
          this.triggerTravelToNextLocation(true);
        }
      } else {
        this.locationTimer += dt;
        if (this.locationTimer >= TRAVEL_INTERVAL_SEC) {
          this.triggerTravelToNextLocation(false);
        }
      }

      // Location-specific movement & hazard logic
      this.trainDeltaZ = 0;
      this.hazardWarning = null;

      if (loc === 'vault_station') {
        if (this.stationTrainActive) {
          this.stationTrainZ += this.stationTrainDir * 24 * dt;
          if (this.stationTrainZ < MAGLEV_STATION_CENTER_Z - 140) {
            this.stationTrainDir = 1;
          } else if (this.stationTrainZ > MAGLEV_STATION_CENTER_Z + 140) {
            this.stationTrainDir = -1;
          }
          this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.stationTrainZ);
          const nearTrack = Math.abs(player.position.x - MAGLEV_ORIGIN_X) < 3.4;
          const distZ = Math.abs(player.position.z - (this.stationTrainZ - 55));
          if (nearTrack && distZ < 58 && player.position.y < MAGLEV_TRACK_Y + 3.5) {
            this.hazardWarning = 'TRAIN ON TRACK — MOVE TO PLATFORM!';
            if (this.carHitCooldown <= 0) {
              this.carHitCooldown = 0.8;
              const side = player.position.x >= MAGLEV_ORIGIN_X ? 1 : -1;
              this.callbacks.onDamagePlayer(18, new THREE.Vector3(side * 16, 4, 0));
            }
          }
        }
      } else if (loc === 'halcyon_rooftop') {
        // Strong rooftop wind pushes player sideways
        player.position.addScaledVector(this.windDir, 3.8 * dt);
        // Prevent falling unfairly deep below roof without warning; flying cars hit hard near edge!
        if (player.position.y < HALCYON_ROOF_Y - 12 && !player.isFlying()) {
          player.teleportTo(HALCYON_CENTER_X, HALCYON_ROOF_Y + 0.4, HALCYON_CENTER_Z, 0);
        }
        for (const c of this.halcyon.flyingCars) {
          if (c.worldPos.distanceTo(player.position) < 4.5 && this.carHitCooldown <= 0) {
            this.carHitCooldown = 1.0;
            this.hazardWarning = 'FLYING CAR LANE — STAY ON ROOFTOP!';
            this.callbacks.onDamagePlayer(22, new THREE.Vector3(0, 5, 16));
            this.callbacks.onShakeCamera(0.45);
          }
        }
      } else if (loc === 'storm_drains') {
        // Shallow water slows horizontal speed gently while inside drains
        if (player.isGrounded && Math.abs(player.position.x - STORM_DRAINS_ENTRY_X) < 9.5) {
          player.velocity.x *= 0.9;
          player.velocity.z *= 0.9;
        }
        if (this.stormDrains.isPointInElectrifiedWater(player.position) && this.elecDamageCooldown <= 0) {
          this.elecDamageCooldown = 0.65;
          this.hazardWarning = 'ELECTRIFIED WATER — JUMP TO SIDE LEDGES!';
          this.callbacks.onDamagePlayer(14, new THREE.Vector3(0, 5.5, 0));
          this.callbacks.onShakeCamera(0.28);
        }
      } else if (loc === 'halcyon_face') {
        // Swinging window-washing rigs & bursting glass panes
        for (const r of this.halcyon.rigs) {
          if (r.worldPos.distanceTo(player.position) < 4.8 && this.rigHitCooldown <= 0) {
            this.rigHitCooldown = 0.9;
            this.hazardWarning = 'WINDOW-WASHING RIG!';
            this.callbacks.onDamagePlayer(16, new THREE.Vector3(-12, 3, 6));
            this.callbacks.onShakeCamera(0.32);
          }
        }
        const count = this.halcyon.getBurstPaneCount();
        for (let i = 0; i < count; i++) {
          const wp = this.halcyon.getBurstPaneWorldPos(i, _tmpVec);
          if (wp && wp.distanceTo(player.position) < 2.6 && this.carHitCooldown <= 0) {
            this.carHitCooldown = 0.65;
            this.callbacks.onDamagePlayer(9, new THREE.Vector3(-8, 1, 0));
          }
        }
      } else if (loc === 'vault_train') {
        // Moving train through the city with overhead beams
        this.trainDeltaZ = -MAGLEV_TRAIN_SPEED * dt;
        this.trainZ += this.trainDeltaZ;
        if (this.trainZ < MAGLEV_START_Z - 900) {
          const shift = 900;
          this.trainZ += shift;
          player.position.z += shift;
        }
        this.layout.trainGroup.position.set(MAGLEV_ORIGIN_X, MAGLEV_TRACK_Y, this.trainZ);
        if (player.position.z >= this.trainZ - 140 && player.position.z <= this.trainZ + 12) {
          if (Math.abs(player.position.x - MAGLEV_ORIGIN_X) < 12) {
            player.position.z += this.trainDeltaZ;
          }
        }
        // Overhead sign/gantry check
        for (const h of this.layout.hazards) {
          const dz = Math.abs(player.position.z - h.z);
          if (dz < 18 && dz > 2) this.hazardWarning = 'OVERHEAD BEAM — DUCK OR FLY!';
          if (dz < 1.8 && player.position.y + 1.4 > h.clearanceY && this.carHitCooldown <= 0) {
            this.carHitCooldown = 0.85;
            this.callbacks.onDamagePlayer(12, new THREE.Vector3(0, 0, 12));
          }
        }
      }

      // Spawn Blink Scars around player (faster + 2 decoys in final phase!)
      if (!this.blinkScars.isActive()) {
        this.scarCooldown -= dt;
        if (this.scarCooldown <= 0) {
          const forward = new THREE.Vector3(Math.sin(player.facingYaw), 0, Math.cos(player.facingYaw));
          const decoys = isFinalPhase ? 2 : this.scarsInCycle >= 1 ? 1 : 0;
          this.blinkScars.spawnAmbush(
            player.position,
            forward,
            decoys,
            0,
            loc === 'vault_train' ? this.trainZ : undefined,
            loc === 'vault_train' ? this.vaultRoofY : player.position.y,
          );
          this.scarsInCycle++;
          this.scarCooldown = isFinalPhase ? 0.65 : 1.55;
        }
      }

      this.blinkScars.update(
        dt,
        player.position,
        cameraPos,
        isPlayerDodging,
        this.trainDeltaZ,
        this.layout.emilyGroup,
      );
      return null;
    }

    // Defeat / D-12 File / Choice Cinematic Cameras on Halcyon Rooftop
    if (
      this.phase === 'defeat_line_1' ||
      this.phase === 'd12_file_closeup' ||
      this.phase === 'defeat_line_2'
    ) {
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.emilyWorldPos.x + 2.1,
          this.emilyWorldPos.y + 1.65,
          this.emilyWorldPos.z + 3.8,
        ),
        lookAt: new THREE.Vector3(
          this.emilyWorldPos.x,
          this.emilyWorldPos.y + 1.05,
          this.emilyWorldPos.z,
        ),
        fov: 42,
      };
    }

    if (this.phase === 'choice') {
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
          this.emilyWorldPos.x - 1.9,
          this.emilyWorldPos.y + 1.55,
          this.emilyWorldPos.z + 3.9,
        ),
        lookAt: new THREE.Vector3(
          this.emilyWorldPos.x,
          this.emilyWorldPos.y + 1.05,
          this.emilyWorldPos.z,
        ),
        fov: 40,
      };
    }

    if (this.phase === 'spare_outcome') {
      this.outcomeTimer += dt;
      const t = Math.min(1, this.outcomeTimer / 1.4);
      this.sparkOrb.position.lerpVectors(
        this.emilyWorldPos.clone().add(new THREE.Vector3(0, 1.15, 0)),
        player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        t,
      );
      if (t >= 1) this.sparkOrb.visible = false;
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.emilyWorldPos.x + 2.3,
          this.emilyWorldPos.y + 1.8,
          this.emilyWorldPos.z + 4.4,
        ),
        lookAt: this.emilyWorldPos.clone().add(new THREE.Vector3(0, 1.0, 0.5)),
        fov: 44,
      };
    }

    if (this.phase === 'absorb_outcome') {
      this.outcomeTimer += dt;
      const t = Math.min(1, this.outcomeTimer / 2.2);
      this.layout.emilyGroup.scale.set(1, Math.max(0.01, 1 - t), 1);
      if (t > 0.32) {
        this.burnedFileProp.visible = true;
        this.burnedFileProp.position.set(this.emilyWorldPos.x, HALCYON_ROOF_Y + 0.22, this.emilyWorldPos.z + 0.2);
      }
      if (t >= 1) {
        this.layout.emilyGroup.visible = false;
        this.finishMission('absorbed');
      }
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.emilyWorldPos.x + 2.6,
          this.emilyWorldPos.y + 1.9,
          this.emilyWorldPos.z + 4.8,
        ),
        lookAt: this.emilyWorldPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        fov: 44,
      };
    }

    return null;
  }

  public getTelemetrySummary(playerPos: THREE.Vector3, gameOver: boolean): MissionTelemetry {
    const loc = this.getCurrentLocationId();
    const isFinalPhase = this.bossHp <= this.maxHp * 0.25;

    let objective: MissionObjectiveState | null = null;
    if (!this.isInputBlocked()) {
      objective = {
        title: 'Defeat BLINK',
        detail: isFinalPhase
          ? 'FINAL PHASE · Panic teleports · Perfect Counter to finish!'
          : `Perfect Counter Emily's blink scars · ${LOCATION_LABELS[loc]}`,
        targetPos: {
          x: this.layout.emilyGroup.position.x,
          y: this.layout.emilyGroup.position.y + 1.2,
          z: this.layout.emilyGroup.position.z,
        },
        distanceMeters: Math.round(playerPos.distanceTo(this.layout.emilyGroup.position)),
      };
    }

    const choiceDef = CHOICE_MOMENT_DEFS.emily;
    const bossChoice: BossChoiceTelemetry | null =
      this.phase === 'choice'
        ? {
            heroId: 'emily',
            bossLabel: choiceDef.bossLabel,
            powerName: 'Flashpoint',
            spareHoldProgress: this.spareHoldProgress,
            absorbHoldProgress: this.absorbHoldProgress,
            spareLabel: choiceDef.spareLabel,
            absorbLabel: choiceDef.absorbLabel,
            spareActionText: choiceDef.spareActionText,
            absorbActionText: choiceDef.absorbActionText,
            spareMode: choiceDef.spareMode,
            witnessLabel: choiceDef.witnessLabel,
          }
        : null;

    return {
      mode: 'mission4_part_b',
      cutsceneActive: this.isInputBlocked() && this.phase !== 'complete',
      activeDialogue: this.activeDialogue,
      objective,
      interactionPrompt: null,
      holdInteractProgress: null,
      guardsNeutralized: 0,
      totalGuards: 0,
      doorsBreached: 0,
      elapsedSeconds: Number(this.elapsedSec.toFixed(1)),
      partAComplete: true,
      missionComplete: this.phase === 'complete',
      hasKeycard: false,
      flightEnabled: this.isFlightAllowed(),
      flightLockedReason:
        !this.isInputBlocked() && loc === 'storm_drains'
          ? 'Low Ceiling · Storm Drains'
          : null,
      slowMoActive: this.blinkScars.isSlowMoActive() || this.phase === 'choice',
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: this.flashOverlayTimer > 0 ? this.flashOverlayTimer / 0.25 : 0,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver,
      fadeOutAlpha: 0,
      partLabel: `Mission 4 · BLINK (${LOCATION_LABELS[loc]})`,
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      bossBar: !this.isInputBlocked()
        ? {
            label: 'BLINK',
            health: Math.round(this.bossHp),
            maxHealth: this.maxHp,
            phaseText: isFinalPhase
              ? 'FINAL PHASE · BROKEN REEL'
              : LOCATION_LABELS[loc],
          }
        : null,
      bossChoice,
      mission4Stats: this.completeStats,
      missionAlert: this.alertBanner,
      hazardWarning: this.hazardWarning,
      perfectCounterBanner: this.perfectCounterBannerTimer > 0,
      travelLocationBanner: this.travelLocationBanner,
      filmGlitchIntensity: this.filmGlitchIntensity,
      d12FileCloseUp: this.phase === 'd12_file_closeup',
      fightLocationId: loc,
      bossReactionLine: this.bossReactionLine,
      counterPhaseHint:
        this.counterPhaseActive && !this.isInputBlocked()
          ? (this.activeCounterDef?.hintText ?? null)
          : null,
    };
  }

  public dispose(): void {
    this.halcyon.setCombatMode(false);
    this.stormDrains.setHazardsActive(false);
    this.blinkScars.dispose();
    this.layout.dispose();
    this.extraGeos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
    this.root.parent?.remove(this.root);
  }
}
