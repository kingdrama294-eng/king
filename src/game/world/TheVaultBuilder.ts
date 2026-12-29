import * as THREE from 'three';
import { VaultAudio } from '../audio/VaultAudio';
import { BALANCE } from '../config/BalanceConfig';
import {
  VAULT_ARENA_SCRATCH_CAPTION,
  VAULT_AUDIO_LOGS,
  VAULT_D00_CRADLE_CAPTION,
  VAULT_ENTRY_COMMS_LINES,
  VAULT_FIRST_CALM_HALE_LINE,
  VAULT_FIRST_ENCOUNTER_LINES,
  VAULT_FROSTED_HAND_CAPTION,
  VAULT_OBSERVATION_INTRO_LINES,
  VAULT_OBSERVATION_RESPONSE_LINES,
  VAULT_PUPPET_FIRE_LINE,
  VAULT_STEALTH_HINT_LINE,
  VAULT_SUBLEVEL_LABELS,
  VaultAudioLogDef,
} from '../mission/Mission7PartAContent';
import {
  VAULT_ALL_AUDIO_LOGS,
  VAULT_CLEANERS_MUG_COLORS,
  VAULT_FINAL_LOG_SCRIPT,
  VAULT_PART_B_AUDIO_LOGS,
  VAULT_PART_B_SUBLEVEL_LABELS,
  VAULT_PERSONAL_POD_LABEL,
  VAULT_PERSONAL_POD_RESPONSE_LINES,
  VAULT_PERSONAL_POD_SUBLABEL,
  VAULT_POD_NOTES,
  VAULT_ROSA_CALMED_LINES,
  VAULT_ROSA_FOLLOW_TEXT,
  VAULT_ROSA_STRAY_HIT_TEXT,
  VAULT_ROSA_WAKE_TEXT,
  VAULT_SHORTCUT_LOCKED,
  VAULT_SHORTCUT_OPENED,
  VAULT_SUB30_DOOR_CAPTION,
  VAULT_SUB30_HANDPRINT_CAPTION,
  VaultPodNoteDef,
} from '../mission/Mission7PartBContent';
import {
  ASCENT_SPARED_HERO_LINES,
  HALE_RETURN_CONFESSION_FOLLOWUP,
  HALE_RETURN_OPENER,
  HALE_RETURN_REPLY_BY_TONE,
  HOLLOW_BOUNCE_HINT,
  HOLLOW_ENTRANCE_LINE,
  HOLLOW_HOLD_E_PROMPT,
  HOLLOW_PHASE2_LINE,
  HOLLOW_POST_MISSION_PROMPT,
  HOLLOW_PUPPET_FIRE_LINE,
  HOLLOW_REACH_PROMPT,
  HOLLOW_ROSA_DOOR_CAPTION,
  TOUCH_DIALOGUE_LINES,
  TOUCH_MEMORY_BEATS,
} from '../mission/Mission7PartCContent';
import { DialogueLineState, DialogueTone, HaleConfessionChoice, HeroId, VaultDiscardKind } from '../types';
import { DialogueScriptLine, toDialogueLineState } from '../mission/DialogueTypes';
import { CollisionWorld } from '../physics/CollisionWorld';
import { HollowBossVisuals, HollowPlateId } from './HollowBossBuilder';
import { VaultDiscardEntity } from './VaultDiscardEntity';

export const VAULT_ORIGIN = new THREE.Vector3(
  BALANCE.vault.originX,
  BALANCE.vault.originY,
  BALANCE.vault.originZ,
);

export type VaultSublevelJumpId = -10 | -12 | -14 | -15 | -16 | -17 | -18 | -19 | -20;

export type VaultSkeletonRoomId =
  | 'r_corridor21'
  | 'r_cleaners_wing'
  | 'r_corridor24'
  | 'r_discard_archive'
  | 'r_lower_atrium'
  | 'r_sub30_sign'
  | 'r_hollow_chamber'
  | 'r_ascent_shaft';

export const VAULT_SKELETON_ROOM_IDS: readonly { id: VaultSkeletonRoomId; label: string; sublevel: number }[] = [
  { id: 'r_corridor21', label: 'Corridor -21', sublevel: -21 },
  { id: 'r_cleaners_wing', label: "Cleaner's Wing (-22)", sublevel: -22 },
  { id: 'r_corridor24', label: 'Descent Corridor (-24)', sublevel: -24 },
  { id: 'r_discard_archive', label: 'Discard Archive (-26)', sublevel: -26 },
  { id: 'r_lower_atrium', label: 'Lower Atrium (-28)', sublevel: -28 },
  { id: 'r_sub30_sign', label: 'No Access Sign (-30)', sublevel: -30 },
  { id: 'r_hollow_chamber', label: "Hollow's Chamber (-30)", sublevel: -30 },
  { id: 'r_ascent_shaft', label: 'Ascent Shaft → Roof', sublevel: -30 },
];

function getSublevelLabelSafe(sublevel: number): { code: string; title: string } {
  const known = VAULT_SUBLEVEL_LABELS[sublevel] ?? VAULT_PART_B_SUBLEVEL_LABELS[sublevel];
  if (known) return known;
  return { code: `SUBLEVEL ${sublevel}`, title: sublevel <= -30 ? 'DISCARD ARCHIVE' : 'SEALED LOWER SECTOR' };
}

interface VaultRoomDef {
  id: string;
  label: string;
  sublevel: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  ceilingY: number;
  isAtrium?: boolean;
  isFlooded?: boolean;
  decayed?: boolean;
  lightHex?: number;
}

interface VaultLogPickup {
  def: VaultAudioLogDef;
  mesh: THREE.Mesh;
  glowSprite: THREE.Sprite;
  localPos: THREE.Vector3;
  collected: boolean;
}

interface VaultThrowableProp {
  id: string;
  kind: 'can' | 'bottle' | 'wrench';
  mesh: THREE.Mesh;
  localPos: THREE.Vector3;
  vel: THREE.Vector3;
  thrown: boolean;
  settled: boolean;
}

interface VaultDoor {
  id: string;
  mesh: THREE.Mesh;
  colliderId: string;
  open: boolean;
  lockType: 'pinpoint_keypad' | 'spark_switch' | 'tear_open' | 'shortcut';
  worldTriggerPos: THREE.Vector3;
  switchesRequired?: number;
  switchesLit?: number;
  openOffsetY: number;
  closedY: number;
}

export interface VaultCallbacks {
  onCheckpoint: (
    id:
      | 'mission7_part_a_entry'
      | 'mission7_part_a_checkpoint'
      | 'mission7_part_a_atrium'
      | 'mission7_part_a_sub20'
      | 'mission7_part_b_entry'
      | 'mission7_part_b_cleaners'
      | 'mission7_part_b_archive'
      | 'mission7_part_b_gallery'
      | 'mission7_part_b_atrium'
      | 'mission7_part_b_sub30'
      | 'mission7_part_c_chamber'
      | 'mission7_part_c_phase2'
      | 'mission7_part_c_reach'
      | 'mission7_part_c_ascent'
      | 'mission7_part_c_rooftop',
    worldPos: THREE.Vector3,
  ) => void;
  onLogCollected: (log: VaultAudioLogDef) => void;
  onObservationChoiceStart: () => void;
  onFlagTriggered: (flag: 'calmedFirstDiscard' | 'sawArenaScratches' | 'sawD00Cradle' | 'sawD12Drawing' | 'sawFrostedHand') => void;
  onDiscardCalmed: (kind: VaultDiscardKind, kindlingReward: number, totalCalmed: number, firstCalm: boolean) => void;
  onDiscardKnockedOut: (kind: VaultDiscardKind, totalKnockedOut: number) => void;
  onNoiseEmitted: (level: number) => void;
  onDamagePlayer: (amount: number, source: string) => void;
  onElevatorEndingComplete: () => void;
  onLowCeilingWarning?: () => void;
  onEnterArenaTunnel?: () => void;
  onAscendToCampusRoof?: () => void;
  /** Mission 7 Part B hooks */
  onRosaStateChange?: (patch: {
    calmed?: boolean;
    hurt?: boolean;
    resolved?: boolean;
    terminalRevealed?: boolean;
    harborLullabyHeard?: boolean;
  }) => void;
  onRosaStrayHit?: () => void;
  onPersonalPodChoiceStart?: () => void;
  onFinalLogStart?: () => void;
  onFinalLogComplete?: () => void;
  onPodInspected?: (podId: string) => void;
  onPartBEndingComplete?: () => void;
  /** Mission 7 Part C hooks */
  onHollowCalmed?: () => void;
  onMemoriesExplained?: () => void;
  onHaleReturnChoiceStart?: () => void;
  onAscentComplete?: () => void;
  onCameraShake?: (amount: number) => void;
  getSparedAllies?: () => HeroId[];
  getHaleConfession?: () => HaleConfessionChoice | null;
  getHollowDamageScale?: () => number;
}

const _tmpVec = new THREE.Vector3();

function makeSignTexture(top: string, bottom: string, accent: string, bg = '#0a0e14'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 504, 152);
  ctx.fillStyle = accent;
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(top, 256, 68);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(bottom, 256, 118);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDrawingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe8d5';
  ctx.fillRect(0, 0, 256, 256);
  // Child's crayon house
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 5;
  ctx.strokeRect(145, 110, 74, 68);
  ctx.beginPath();
  ctx.moveTo(136, 110);
  ctx.lineTo(182, 68);
  ctx.lineTo(228, 110);
  ctx.closePath();
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();
  // Woman in white coat
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.fillRect(36, 112, 34, 66);
  ctx.strokeRect(36, 112, 34, 66);
  ctx.beginPath();
  ctx.arc(53, 94, 14, 0, Math.PI * 2);
  ctx.stroke();
  // Small girl
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(102, 128, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a855f7';
  ctx.strokeRect(92, 140, 20, 38);
  // Signature
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 28px serif';
  ctx.fillText('D-12', 16, 232);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGlowSpriteTexture(colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, colorHex);
  grad.addColorStop(0.45, colorHex.replace('1)', '0.32)'));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFrostedHandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.fillRect(0, 0, 256, 256);
  // Dragged streaks
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  [80, 108, 134, 158, 182].forEach((x, idx) => {
    ctx.beginPath();
    ctx.moveTo(x, 38 + (idx % 2) * 14);
    ctx.lineTo(x + (idx - 2) * 4, 215);
    ctx.stroke();
  });
  // Palm smudge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.beginPath();
  ctx.ellipse(130, 82, 54, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGenomeScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#040a14';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 240);
  // Stylized double helix strands
  for (let x = 36; x < 476; x += 14) {
    const t = (x - 36) / 48;
    const y1 = 128 + Math.sin(t) * 44;
    const y2 = 128 - Math.sin(t) * 44;
    ctx.strokeStyle = 'rgba(125,211,252,0.45)';
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, y1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('SUBJECT 07: PRIMARY · GENOME MAP', 24, 38);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 15px monospace';
  ctx.fillText('ADAPTIVE VESSEL · SYNC: HALO ARRAY', 24, 232);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Lazy-loaded, fully disposable interior controller for THE VAULT (Mission 7 Part A: Sublevels -10 to -20).
 * Keeps lighting cheap (1 chest flashlight SpotLight + 2 pooled room PointLights + emissive sprites),
 * instances repeated props, and simulates only Discards inside the current room or neighboring chunks.
 */
export class TheVaultController {
  public readonly root = new THREE.Group();
  public readonly audio = new VaultAudio();

  private readonly rooms: VaultRoomDef[] = [];
  private readonly discards: VaultDiscardEntity[] = [];
  private readonly logs: VaultLogPickup[] = [];
  private readonly throwables: VaultThrowableProp[] = [];
  private readonly doors: VaultDoor[] = [];
  private readonly sparkSwitches: { id: string; mesh: THREE.Mesh; lit: boolean; doorId: string }[] = [];
  private readonly flickerStrips: { mat: THREE.MeshBasicMaterial; phase: number; base: number }[] = [];
  private readonly scratchMeshes: THREE.Mesh[] = [];
  private readonly hazardArcs: THREE.Mesh[] = [];
  private weakWallMesh: THREE.Mesh | null = null;
  private weakWallColliderId: string | null = null;
  private weakWallBroken = false;

  // Lighting pool (strictly bounded)
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private readonly pooledLights: THREE.PointLight[] = [];

  // Tracked disposables
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];

  // State
  private elapsed = 0;
  private currentRoom: VaultRoomDef;
  private flashlightOn: boolean;
  private discardAiEnabled = true;
  private showDiscardDebug = false;
  private sealedDoorsUnlocked = false;
  private readonly devLabelMeshes: THREE.Mesh[] = [];
  private sub20BulkheadMesh: THREE.Mesh | null = null;
  private readonly sub20BulkheadColliderId = 'vault_bulkhead_sub20';
  private sub20BulkheadColliderPresent = true;
  private arenaDoorMesh: THREE.Mesh | null = null;
  private arenaDoorGlowMat: THREE.MeshBasicMaterial | null = null;
  private noiseLevel = 0;
  private hazardTimer = 0;
  private hazardActive = false;

  // Story triggers & counters
  private introPlaying = false;
  private introTimer = 0;
  private firstEncounterTriggered = false;
  private stealthHintShown = false;
  private atriumHintShown = false;
  private frostedHandTriggered = false;
  private arenaScratchesTriggered = false;
  private d00CradleTriggered = false;
  private observationTriggered = false;
  private observationChoiceMade = false;
  private calmedFirstDiscard = false;
  private discardsCalmed = 0;
  private discardsKnockedOut = 0;
  private totalLogsFound = 0;

  // Dialogue queue
  private dialogueQueue: DialogueScriptLine[] = [];
  private dialogueTimer = 0;
  private dialogueCb: (() => void) | null = null;

  // Subtitles & banners
  private activeLogSubtitle: { code: string; speaker: 'GENESIS'; text: string; timer: number } | null = null;
  private foreShadowBanner: string | null = null;
  private foreShadowTimer = 0;
  private lowCeilingToast: string | null = null;
  private lowCeilingTimer = 0;

  // Slow soothing state
  private sootheTarget: VaultDiscardEntity | null = null;
  private sootheProgress = 0;

  // Ending elevator sequence (Part A -> Part B handoff)
  private endingState: 'none' | 'blackout' | 'card' | 'tbc' = 'none';
  private endingTimer = 0;
  private endingShadowMesh: THREE.Mesh | null = null;

  // Mission 7 Part B state
  private partBActive = false;
  private partBCardState: 'none' | 'sub20' | 'sub30' | 'tbc' = 'none';
  private partBCardTimer = 0;
  private showAllPodNotes = false;
  private vesselRevealed = false;
  private personalPodChoiceMade = false;
  private weakWall21Mesh: THREE.Mesh | null = null;
  private weakWall21ColliderId: string | null = null;
  private weakWall21Broken = false;
  private partBLogsFound = 0;
  private rosaTerminalLog: VaultLogPickup | null = null;
  private rosaTerminalRevealed = false;
  private readonly podNotes: { def: VaultPodNoteDef; mesh: THREE.Mesh; ring: THREE.Mesh; localPos: THREE.Vector3 }[] = [];
  private activePodNote: { subjectCode: string; status: 'empty' | 'cracked' | 'sealed'; note: string; timer: number } | null = null;
  private finalLogPlaying = false;
  private finalLogTriggered = false;
  private finalLogStepIndex = 0;
  private finalLogStepTimer = 0;
  private sub30HandTriggered = false;
  private sub30DoorPivot: THREE.Group | null = null;
  private sub30DoorOpenedSlightly = false;
  private sub30BreathingTimer = 0;
  private sub30TwinDoors: THREE.Mesh[] = [];
  private sub30TwinOpen = false;
  private sub30TwinColliderId = 'vault_door_sub30_twin';
  private archivePylonsLit = 0;

  // Rosa (D-03) composite entity & state
  private rosaGroup: THREE.Group | null = null;
  private rosaBody: THREE.Group | null = null;
  private rosaEyeMat: THREE.MeshBasicMaterial | null = null;
  private rosaPos = new THREE.Vector3(-12.5, -12.0, -200.2);
  private rosaStatus: 'waiting' | 'calmed' | 'following' | 'at_lift' | 'knocked_out' = 'waiting';
  private rosaCalmed = false;
  private rosaHurt = false;
  private rosaCrouchCalmTimer = 0;
  private rosaHumTimer = 1.5;
  private rosaKoWakeTimer = 0;
  private rosaToast: string | null = null;
  private rosaToastTimer = 0;
  private rosaStrayHitCooldown = 0;

  // Mission 7 Part C state: Hollow (D-00), The Touch, Ascent Shaft & Post-Mission Safe Vault
  private hollowVisuals!: HollowBossVisuals;
  private partCActive = false;
  private postMissionSafe = false;
  private sub30RoundDoorFullyOpen = false;
  private hollowPhase: 'intro' | 'phase1' | 'phase2' | 'phase3' | 'calmed' | 'safe' = 'intro';
  private hollowCalmed = false;
  private memoriesExplained = false;
  private hollowAgitation: number = BALANCE.vaultPartC.hollow.agitationMax;
  private hollowIntroTimer = 0;
  private hollowIntroSpoken = false;
  private hollowHintToast: string | null = null;
  private hollowHintTimer = 0;
  private hollowBounceHintShown = false;
  private hollowPuppetLineShown = false;
  private hollowPhase2LineShown = false;
  private hollowRosaHumTriggered = false;
  private hollowRosaPauseTimer = 0;
  private hollowShockwaveTimer = 2.6;
  private hollowDebrisTimer = 3.2;
  private hollowChargeTimer = 3.8;
  private hollowChargeActive = false;
  private hollowChargeDir = new THREE.Vector3(0, 0, 1);
  private hollowWallStunTimer = 0;
  private hollowParryStaggerTimer = 0;
  private hollowRigSwingTimer = 3.0;
  private hollowSwingingVisualTimer = 0;
  private hollowPuppetHoldTimer = 0;
  private hollowTimeSlowTimer = 0;
  private hollowHoldCalmTimer = 0;
  private hollowPlatesBroken: Record<HollowPlateId, boolean> = { shoulder: false, back: false, arm: false };
  private hollowPlateReformTimers: Record<HollowPlateId, number> = { shoulder: 0, back: 0, arm: 0 };
  private hollowDamageCooldown = 0;
  private touchCutsceneActive = false;
  private touchMemoryIndex = 0;
  private touchStepTimer = 0;
  private touchDialogueIndex = -1;
  private touchDialogueTimer = 0;
  private ascentActive = false;
  private ascentProgress = 0;
  private ascentCommsRestored = false;
  private ascentHaleChoiceAsked = false;
  private ascentNextFloorClick = 0;
  private ascentNextHeroIndex = 0;
  private ascentHeartbeatTimer = 1.0;

  // Checkpoints reached
  private readonly checkpointsHit = new Set<string>();

  // Held throwable
  private heldThrowable: VaultThrowableProp | null = null;

  private readonly callbacks: VaultCallbacks;
  private readonly scene: THREE.Scene;
  private readonly collision: CollisionWorld;

  constructor(
    scene: THREE.Scene,
    collision: CollisionWorld,
    callbacks: VaultCallbacks,
    initialSaveState: {
      flashlightOn: boolean;
      logsFound: readonly string[];
      calmedFirstDiscard: boolean;
      observationChoiceMade: boolean;
      sawArenaScratches: boolean;
      sawD00Cradle: boolean;
      sawFrostedHand: boolean;
      rosaCalmed?: boolean;
      rosaHurt?: boolean;
      rosaTerminalRevealed?: boolean;
      vesselRevealed?: boolean;
      personalPodToneMade?: boolean;
      hollowCalmed?: boolean;
      memoriesExplained?: boolean;
      postMissionSafe?: boolean;
    },
    muted = false,
  ) {
    this.scene = scene;
    this.collision = collision;
    this.callbacks = callbacks;
    this.root.name = 'TheVaultInterior';
    this.root.position.copy(VAULT_ORIGIN);
    scene.add(this.root);

    this.flashlightOn = initialSaveState.flashlightOn;
    this.calmedFirstDiscard = initialSaveState.calmedFirstDiscard;
    this.observationChoiceMade = initialSaveState.observationChoiceMade;
    this.arenaScratchesTriggered = initialSaveState.sawArenaScratches;
    this.d00CradleTriggered = initialSaveState.sawD00Cradle;
    this.frostedHandTriggered = initialSaveState.sawFrostedHand;
    this.rosaCalmed = Boolean(initialSaveState.rosaCalmed);
    this.rosaHurt = Boolean(initialSaveState.rosaHurt);
    this.rosaTerminalRevealed = Boolean(initialSaveState.rosaTerminalRevealed || initialSaveState.rosaCalmed);
    this.vesselRevealed = Boolean(initialSaveState.vesselRevealed);
    this.personalPodChoiceMade = Boolean(initialSaveState.personalPodToneMade);
    if (this.rosaCalmed) this.rosaStatus = 'at_lift';

    // Minimal horror lighting: 1 dim Hemisphere + 1 player SpotLight + 2 pooled room PointLights
    this.hemiLight = new THREE.HemisphereLight(0x283548, 0x0a0c10, 0.28);
    this.root.add(this.hemiLight);

    const fl = BALANCE.vault.flashlight;
    this.flashlight = new THREE.SpotLight(fl.colorHex, this.flashlightOn ? fl.intensity : 0, fl.distance, fl.angle, fl.penumbra, fl.decay);
    this.flashlight.castShadow = false;
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    for (let i = 0; i < BALANCE.vault.pooledRoomLights; i++) {
      const pl = new THREE.PointLight(0x94a3b8, 0, 18, 1.8);
      this.root.add(pl);
      this.pooledLights.push(pl);
    }

    // Build layout, props, pickups, doors, and 10 Discards
    this.defineRooms();
    this.currentRoom = this.rooms[0];
    this.buildGeometry();
    this.buildDoorsAndPuzzles();
    this.buildAudioLogs(initialSaveState.logsFound);
    this.buildThrowables();
    this.buildForeshadowingProps();
    this.buildLowerSkeleton();
    this.buildPartBContent(initialSaveState.logsFound);
    this.buildDiscards();
    this.hollowVisuals = new HollowBossVisuals(this.root);
    this.hollowCalmed = Boolean(initialSaveState.hollowCalmed);
    this.memoriesExplained = Boolean(initialSaveState.memoriesExplained);
    this.postMissionSafe = Boolean(initialSaveState.postMissionSafe);
    if (this.postMissionSafe) {
      this.enterPostMissionSafeState();
    }

    this.audio.start(muted);
    if (!this.postMissionSafe) {
      this.startIntroSequence();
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

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  private addWorldBox(
    id: string,
    lMinX: number,
    lMaxX: number,
    lMinY: number,
    lMaxY: number,
    lMinZ: number,
    lMaxZ: number,
    tag = 'building',
  ): void {
    const ox = VAULT_ORIGIN.x;
    const oy = VAULT_ORIGIN.y;
    const oz = VAULT_ORIGIN.z;
    this.collision.addBox({
      id,
      minX: ox + lMinX,
      maxX: ox + lMaxX,
      minY: oy + lMinY,
      maxY: oy + lMaxY,
      minZ: oz + lMinZ,
      maxZ: oz + lMaxZ,
      blockCamera: tag === 'building',
      tag,
    });
    this.colliderIds.push(id);
  }

  private defineRooms(): void {
    this.rooms.push(
      { id: 'r_entry', label: 'Freight Entry Hall', sublevel: -10, minX: -6, maxX: 6, minZ: -8, maxZ: 8, floorY: 0, ceilingY: 4.4, lightHex: 0x94a3b8 },
      { id: 'r_checkpoint', label: 'Security Checkpoint', sublevel: -11, minX: -5, maxX: 5, minZ: -20, maxZ: -8, floorY: 0, ceilingY: 4.4, lightHex: 0x64748b },
      { id: 'r_corridor12', label: 'Dusty Lab Corridor', sublevel: -12, minX: -4, maxX: 4, minZ: -44, maxZ: -20, floorY: 0, ceilingY: 4.4, lightHex: 0x94a3b8 },
      { id: 'r_teach_east', label: 'Storage Room (Distraction)', sublevel: -12, minX: 4, maxX: 20, minZ: -42, maxZ: -26, floorY: 0, ceilingY: 4.4, lightHex: 0x94a3b8 },
      { id: 'r_surgical', label: 'Old Surgical Lab', sublevel: -13, minX: -22, maxX: -4, minZ: -44, maxZ: -24, floorY: 0, ceilingY: 4.4, lightHex: 0x7dd3fc },
      { id: 'r_observation', label: 'Nursery Observation Room', sublevel: -14, minX: -10, maxX: 10, minZ: -60, maxZ: -44, floorY: 0, ceilingY: 4.4, lightHex: 0xfde68a },
      { id: 'r_blast_hall', label: 'Upper Atrium Approach', sublevel: -14, minX: 10, maxX: 26, minZ: -60, maxZ: -50, floorY: 0, ceilingY: 4.4, lightHex: 0x94a3b8 },
      { id: 'r_atrium', label: 'Atrium Shaft (Flight Open)', sublevel: -15, minX: 12, maxX: 30, minZ: -86, maxZ: -60, floorY: -12, ceilingY: 12, isAtrium: true, decayed: true, lightHex: 0x38bdf8 },
      { id: 'r_decayed15', label: 'Decayed Transit Hall', sublevel: -15, minX: 15, maxX: 27, minZ: -108, maxZ: -86, floorY: -12, ceilingY: -7.6, decayed: true, lightHex: 0x64748b },
      { id: 'r_scratched16', label: 'Scratched Containment', sublevel: -16, minX: -16, maxX: 15, minZ: -108, maxZ: -98, floorY: -12, ceilingY: -7.6, decayed: true, lightHex: 0xf59e0b },
      { id: 'r_flooded17', label: 'Flooded Server Room', sublevel: -17, minX: -32, maxX: -16, minZ: -124, maxZ: -92, floorY: -12, ceilingY: -7.6, isFlooded: true, decayed: true, lightHex: 0x38bdf8 },
      { id: 'r_cold18', label: 'Cold Storage Bay (D-00)', sublevel: -18, minX: -50, maxX: -32, minZ: -116, maxZ: -98, floorY: -12, ceilingY: -7.6, decayed: true, lightHex: 0xbae6fd },
      { id: 'r_collapsed19', label: 'Collapsed Corridor', sublevel: -19, minX: -26, maxX: -16, minZ: -148, maxZ: -124, floorY: -12, ceilingY: -7.6, decayed: true, lightHex: 0xfb923c },
      { id: 'r_sub20', label: 'Sublevel -20 Elevator Safe Room', sublevel: -20, minX: -28, maxX: -14, minZ: -166, maxZ: -148, floorY: -12, ceilingY: -7.6, decayed: true, lightHex: 0xfbbf24 },
      // Sublevels -20 to -30 skeleton (sealed behind r_sub20 south bulkhead unless unlocked / dev jump)
      { id: 'r_corridor21', label: 'Sublevel -21 Service Corridor', sublevel: -21, minX: -25, maxX: -17, minZ: -190, maxZ: -166, floorY: -12, ceilingY: -7.6, decayed: true, lightHex: 0x64748b },
      { id: 'r_cleaners_wing', label: "The Cleaner's Wing", sublevel: -22, minX: -36, maxX: -6, minZ: -214, maxZ: -190, floorY: -12, ceilingY: -7.2, decayed: true, lightHex: 0xfbbf24 },
      { id: 'r_corridor24', label: 'Sublevel -24 Descent Corridor', sublevel: -24, minX: -25, maxX: -17, minZ: -240, maxZ: -214, floorY: -16, ceilingY: -11.4, decayed: true, lightHex: 0x64748b },
      { id: 'r_discard_archive', label: 'The Discard Archive', sublevel: -26, minX: -48, maxX: 6, minZ: -284, maxZ: -240, floorY: -20, ceilingY: -9.0, decayed: true, lightHex: 0x7dd3fc },
      { id: 'r_lower_atrium', label: 'The Lower Atrium (Flight Open)', sublevel: -28, minX: -35, maxX: -7, minZ: -312, maxZ: -284, floorY: -34, ceilingY: -6.0, isAtrium: true, decayed: true, lightHex: 0x38bdf8 },
      { id: 'r_sub30_sign', label: 'Discard Archive. No Access', sublevel: -30, minX: -26, maxX: -16, minZ: -338, maxZ: -312, floorY: -34, ceilingY: -29.2, decayed: true, lightHex: 0x93c5fd },
      { id: 'r_hollow_chamber', label: "Hollow's Chamber", sublevel: -30, minX: -45, maxX: 3, minZ: -386, maxZ: -338, floorY: -34, ceilingY: -14.0, isAtrium: true, decayed: true, lightHex: 0xf59e0b },
      { id: 'r_ascent_shaft', label: 'Ascent Shaft → Campus Annex Roof', sublevel: -30, minX: -27, maxX: -15, minZ: -404, maxZ: -386, floorY: -34, ceilingY: -6.0, isAtrium: true, decayed: true, lightHex: 0x22c55e },
    );
  }

  private buildGeometry(): void {
    const cleanFloorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x29303b, roughness: 0.85, metalness: 0.08 }));
    const cleanWallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x38414e, roughness: 0.88, metalness: 0.05 }));
    const decayedFloorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.72, metalness: 0.14 }));
    const decayedWallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x272a2e, roughness: 0.94, metalness: 0.08 }));
    const ceilingMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.95 }));
    const waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f2533, roughness: 0.14, metalness: 0.45, transparent: true, opacity: 0.82 }),
    );
    const cableMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.75 }));
    const pipePositions: THREE.Vector3[] = [];
    const lightFixturePositions: THREE.Vector3[] = [];
    const cablePositions: THREE.Vector3[] = [];

    for (const r of this.rooms) {
      const w = r.maxX - r.minX;
      const d = r.maxZ - r.minZ;
      const cx = (r.minX + r.maxX) * 0.5;
      const cz = (r.minZ + r.maxZ) * 0.5;
      const h = r.ceilingY - r.floorY;

      // Floor slab + thick walkable collision
      const floor = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w + 0.8, 0.5, d + 0.8)),
        r.decayed ? decayedFloorMat : cleanFloorMat,
      );
      floor.position.set(cx, r.floorY - 0.25, cz);
      this.root.add(floor);
      this.addWorldBox(`vault_fl_${r.id}`, r.minX - 0.4, r.maxX + 0.4, r.floorY - 1.5, r.floorY, r.minZ - 0.4, r.maxZ + 0.4, 'floor');

      // Ceiling slab
      const ceil = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8)), ceilingMat);
      ceil.position.set(cx, r.ceilingY + 0.2, cz);
      this.root.add(ceil);

      // Sublevel sign on the north/west wall of each room
      const info = getSublevelLabelSafe(r.sublevel);
      const signTex = this.trackTex(makeSignTexture(info.code, r.label.toUpperCase(), r.decayed ? '#f59e0b' : '#7dd3fc'));
      const signMesh = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(3.2, 0.96)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: signTex })),
      );
      signMesh.position.set(cx, r.floorY + 2.65, r.minZ + 0.14);
      this.root.add(signMesh);

      // Flooded water sheet in Sublevel -17
      if (r.isFlooded) {
        const water = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(w, d)), waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.set(cx, r.floorY + 0.16, cz);
        this.root.add(water);
      }

      // Collect instanced pipes / ceiling light fixtures / hanging cables
      lightFixturePositions.push(new THREE.Vector3(cx, r.ceilingY - 0.12, cz));
      if (d > 14) {
        lightFixturePositions.push(new THREE.Vector3(cx, r.ceilingY - 0.12, cz + d * 0.28));
        lightFixturePositions.push(new THREE.Vector3(cx, r.ceilingY - 0.12, cz - d * 0.28));
      }
      pipePositions.push(new THREE.Vector3(r.minX + 0.35, r.ceilingY - 0.4, cz));
      if (r.decayed) {
        for (let k = 0; k < 3; k++) {
          cablePositions.push(new THREE.Vector3(r.minX + 1.5 + (k * w) / 3, r.ceilingY - 0.9, r.minZ + 2 + ((k * 7) % Math.max(2, d - 3))));
        }
      }

      // Decorative perimeter low-detail beams to frame corridor depth without blocking doorways
      const pillarMat = r.decayed ? decayedWallMat : cleanWallMat;
      const postGeo = this.trackGeo(new THREE.BoxGeometry(0.45, h, 0.45));
      const p1 = new THREE.Mesh(postGeo, pillarMat);
      p1.position.set(r.minX + 0.22, r.floorY + h * 0.5, r.minZ + 0.22);
      const p2 = new THREE.Mesh(postGeo, pillarMat);
      p2.position.set(r.maxX - 0.22, r.floorY + h * 0.5, r.minZ + 0.22);
      const p3 = new THREE.Mesh(postGeo, pillarMat);
      p3.position.set(r.minX + 0.22, r.floorY + h * 0.5, r.maxZ - 0.22);
      const p4 = new THREE.Mesh(postGeo, pillarMat);
      p4.position.set(r.maxX - 0.22, r.floorY + h * 0.5, r.maxZ - 0.22);
      this.root.add(p1, p2, p3, p4);
    }

    // Instanced ceiling light strips with subtle flickering emissive materials
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(1.8, 0.08, 0.26));
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lightFixturePositions.length; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xdbeafe : 0xfde68a }),
      );
      const m = new THREE.Mesh(stripGeo, mat);
      m.position.copy(lightFixturePositions[i]);
      this.root.add(m);
      this.flickerStrips.push({ mat, phase: i * 1.73, base: i % 4 === 0 ? 0.55 : 0.85 });
    }

    // Instanced pipes
    if (pipePositions.length > 0) {
      const pipeGeo = this.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 8.0, 6));
      pipeGeo.rotateX(Math.PI / 2);
      const pipes = new THREE.InstancedMesh(pipeGeo, decayedWallMat, pipePositions.length);
      pipePositions.forEach((p, idx) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        pipes.setMatrixAt(idx, dummy.matrix);
      });
      pipes.computeBoundingSphere();
      this.root.add(pipes);
    }

    // Instanced hanging cables in decayed lower sublevels (-15 to -20)
    if (cablePositions.length > 0) {
      const cableGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 5));
      const cables = new THREE.InstancedMesh(cableGeo, cableMat, cablePositions.length);
      cablePositions.forEach((p, idx) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, idx * 0.4, (idx % 2 === 0 ? 1 : -1) * 0.18);
        dummy.updateMatrix();
        cables.setMatrixAt(idx, dummy.matrix);
      });
      cables.computeBoundingSphere();
      this.root.add(cables);
    }

    // Exterior perimeter walls to seal the outer shell while keeping interior connected
    this.addWall(-6.2, 6.2, 0, 4.4, 8.1, 8.4, cleanWallMat, 'vault_south_entry');
    // Atrium descending stepped ledges so players can climb/glide OR fly smoothly
    const ledgeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.35 }));
    for (let s = 0; s < 5; s++) {
      const ly = -s * 2.4;
      const lx = s % 2 === 0 ? 15.2 : 26.8;
      const lz = -64 - s * 4.2;
      const ledge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 0.6, 4.2)), ledgeMat);
      ledge.position.set(lx, ly - 0.3, lz);
      this.root.add(ledge);
      this.addWorldBox(`vault_atrium_ledge_${s}`, lx - 2.8, lx + 2.8, ly - 0.9, ly, lz - 2.1, lz + 2.1, 'floor');
    }

    // Flooded server room (-17) electrical hazard arcs
    const rackMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 }));
    const arcMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
    for (let i = 0; i < 4; i++) {
      const rx = i % 2 === 0 ? -28 : -20;
      const rz = -98 - Math.floor(i / 2) * 14;
      const rack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 3.2, 1.0)), rackMat);
      rack.position.set(rx, -10.4, rz);
      this.root.add(rack);
      this.addWorldBox(`vault_rack_${i}`, rx - 1.1, rx + 1.1, -12, -8.8, rz - 0.5, rz + 0.5);

      const arc = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.95, 8, 8)), arcMat);
      arc.position.set(rx + (i % 2 === 0 ? 2.2 : -2.2), -11.4, rz + 2.0);
      arc.scale.set(1.4, 0.2, 1.4);
      arc.visible = false;
      this.root.add(arc);
      this.hazardArcs.push(arc);
    }

    // Collapsed Corridor (-19) weak wall (break with Blaze Fist OR Hulk charge)
    const weakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x57483f, roughness: 0.95, emissive: 0x451a03, emissiveIntensity: 0.35 }),
    );
    this.weakWallMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.2, 4.2, 0.85)), weakMat);
    this.weakWallMesh.position.set(-21, -9.9, -135);
    this.root.add(this.weakWallMesh);
    this.weakWallColliderId = 'vault_weak_wall_19';
    this.addWorldBox(this.weakWallColliderId, -25.6, -16.4, -12, -7.8, -135.45, -134.55);

    // Surgical lab (-13) gurneys
    const gurneyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.45 }));
    [-10, -16].forEach((gx) => {
      const g = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.1, 0.85, 2.3)), gurneyMat);
      g.position.set(gx, 0.42, -33);
      this.root.add(g);
    });

    // Observation Room (-14) Nursery glass window, padded room, toys, bed & D-12 drawing
    const nurseryBg = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16, 4.2, 6)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4a463d, roughness: 0.96 })),
    );
    nurseryBg.position.set(0, 2.1, -63.4);
    this.root.add(nurseryBg);

    const glassPane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(12, 2.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false })),
    );
    glassPane.position.set(0, 1.9, -59.85);
    this.root.add(glassPane);

    // Small bed + instanced toy blocks inside nursery
    const bed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.2, 0.55, 1.2)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })),
    );
    bed.position.set(-4.2, 0.28, -61.8);
    this.root.add(bed);
    const toyGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.32, 0.32));
    const toyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 }));
    const toys = new THREE.InstancedMesh(toyGeo, toyMat, 8);
    const toyColors = [0xf87171, 0x60a5fa, 0xfbbf24, 0x4ade80];
    for (let i = 0; i < 8; i++) {
      dummy.position.set(1.2 + (i % 4) * 0.95, 0.18, -61.2 - Math.floor(i / 4) * 1.1);
      dummy.rotation.set(0, i * 0.65, 0);
      dummy.updateMatrix();
      toys.setMatrixAt(i, dummy.matrix);
      toys.setColorAt(i, new THREE.Color(toyColors[i % toyColors.length]));
    }
    toys.computeBoundingSphere();
    this.root.add(toys);

    // D-12 drawing taped to the glass
    const drawingTex = this.trackTex(makeDrawingTexture());
    const drawing = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.15, 1.15)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: drawingTex })),
    );
    drawing.position.set(0.4, 1.55, -59.78);
    this.root.add(drawing);

    // Sublevel -20 Elevator Cab & heavy silhouette behind frosted glass
    const elevMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 }));
    const elevFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.2, 4.0, 4.2)), elevMat);
    elevFrame.position.set(-21, -10.0, -162.8);
    this.root.add(elevFrame);

    const elevSign = this.trackTex(makeSignTexture('ELEVATOR -20', 'DESCEND TO SUBLEVEL -30', '#fbbf24'));
    const elevSignMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.6, 1.0)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: elevSign })),
    );
    elevSignMesh.position.set(-21, -7.8, -160.5);
    this.root.add(elevSignMesh);

    this.endingShadowMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.6, 3.1, 0.4)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.92 })),
    );
    this.endingShadowMesh.position.set(-24.5, -10.4, -160.2);
    this.endingShadowMesh.visible = false;
    this.root.add(this.endingShadowMesh);
  }

  private addWall(
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material,
    id: string,
  ): void {
    const w = maxX - minX;
    const h = maxY - minY;
    const d = maxZ - minZ;
    const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    this.root.add(m);
    this.addWorldBox(id, minX, maxX, minY, maxY, minZ, maxZ);
  }

  private buildDoorsAndPuzzles(): void {
    const doorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 }));

    // 1. Sublevel -11 Security Checkpoint Door (opened with Sungaze Pinpoint on keypad!)
    const d1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 3.6, 0.45)), doorMat);
    d1.position.set(0, 1.8, -18.2);
    this.root.add(d1);
    this.addWorldBox('vault_door_cp', -2.1, 2.1, 0, 3.6, -18.45, -17.95);
    this.doors.push({
      id: 'cp_door',
      mesh: d1,
      colliderId: 'vault_door_cp',
      open: false,
      lockType: 'pinpoint_keypad',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x - 2.6, VAULT_ORIGIN.y + 1.4, VAULT_ORIGIN.z - 17.6),
      openOffsetY: 3.5,
      closedY: 1.8,
    });

    const kpGlow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.45, 0.65, 0.14)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
    );
    kpGlow.position.set(-2.6, 1.4, -17.7);
    this.root.add(kpGlow);

    // 2. Sublevel -14 Sealed Blast Door (hold E to tear open)
    const d2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 3.6, 4.0)), doorMat);
    d2.position.set(11.0, 1.8, -55);
    this.root.add(d2);
    this.addWorldBox('vault_door_blast', 10.75, 11.25, 0, 3.6, -57, -53);
    this.doors.push({
      id: 'blast_door',
      mesh: d2,
      colliderId: 'vault_door_blast',
      open: false,
      lockType: 'tear_open',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x + 11.0, VAULT_ORIGIN.y + 1.2, VAULT_ORIGIN.z - 55),
      openOffsetY: 3.5,
      closedY: 1.8,
    });

    // 3. Atrium Lower Transit Gate (2 Spark Burst switches)
    const d3 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.2, 3.8, 0.45)), doorMat);
    d3.position.set(21, -10.1, -86);
    this.root.add(d3);
    this.addWorldBox('vault_door_atrium', 18.4, 23.6, -12, -8.2, -86.25, -85.75);
    this.doors.push({
      id: 'atrium_gate',
      mesh: d3,
      colliderId: 'vault_door_atrium',
      open: false,
      lockType: 'spark_switch',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x + 21, VAULT_ORIGIN.y - 11, VAULT_ORIGIN.z - 86),
      switchesRequired: 2,
      switchesLit: 0,
      openOffsetY: 3.8,
      closedY: -10.1,
    });

    const swGeo = this.trackGeo(new THREE.OctahedronGeometry(0.45, 0));
    [{ id: 'sw_left', x: 16.5, z: -83.5 }, { id: 'sw_right', x: 25.5, z: -83.5 }].forEach((sw) => {
      const m = new THREE.Mesh(swGeo, this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })));
      m.position.set(sw.x, -9.8, sw.z);
      this.root.add(m);
      this.sparkSwitches.push({ id: sw.id, mesh: m, lit: false, doorId: 'atrium_gate' });
    });
  }

  private buildAudioLogs(alreadyFound: readonly string[]): void {
    const spots = [
      new THREE.Vector3(2.8, 0.9, -26),     // LOG 01 (-12)
      new THREE.Vector3(-18, 0.9, -34),     // LOG 02 (-13)
      new THREE.Vector3(6.8, 0.9, -52),     // LOG 03 (-14)
      new THREE.Vector3(2.5, -11.1, -99.5), // LOG 04 (-16)
      new THREE.Vector3(-28, -11.1, -118),  // LOG 05 (-17)
      new THREE.Vector3(-23, -11.1, -142),  // LOG 06 (-19)
    ];
    const glowTex = this.trackTex(makeGlowSpriteTexture('rgba(125,211,252,1)'));
    const recGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.3));

    VAULT_AUDIO_LOGS.forEach((def, idx) => {
      const collected = alreadyFound.includes(def.id);
      if (collected) this.totalLogsFound++;
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: collected ? 0x334155 : 0x7dd3fc,
          emissive: collected ? 0x000000 : 0x38bdf8,
          emissiveIntensity: collected ? 0 : 1.5,
          roughness: 0.3,
        }),
      );
      const mesh = new THREE.Mesh(recGeo, mat);
      mesh.position.copy(spots[idx]);
      this.root.add(mesh);

      const sp = new THREE.Sprite(
        this.trackMat(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: collected ? 0 : 0.72, depthWrite: false })),
      );
      sp.position.copy(spots[idx]).add(new THREE.Vector3(0, 0.35, 0));
      sp.scale.set(1.2, 1.2, 1);
      this.root.add(sp);

      this.logs.push({ def, mesh, glowSprite: sp, localPos: spots[idx].clone(), collected });
    });
  }

  private buildThrowables(): void {
    const spots: { pos: THREE.Vector3; kind: 'can' | 'bottle' | 'wrench' }[] = [
      { pos: new THREE.Vector3(7.5, 0.25, -31), kind: 'can' },
      { pos: new THREE.Vector3(10.2, 0.25, -37), kind: 'bottle' },
      { pos: new THREE.Vector3(-8.5, 0.25, -28), kind: 'wrench' },
      { pos: new THREE.Vector3(-2, -11.75, -104), kind: 'can' },
      { pos: new THREE.Vector3(-20, -11.75, -106), kind: 'bottle' },
    ];
    const geoCan = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8));
    const matCan = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.75 }));
    spots.forEach((s, idx) => {
      const m = new THREE.Mesh(geoCan, matCan);
      m.position.copy(s.pos);
      this.root.add(m);
      this.throwables.push({
        id: `vault_throw_${idx}`,
        kind: s.kind,
        mesh: m,
        localPos: s.pos.clone(),
        vel: new THREE.Vector3(),
        thrown: false,
        settled: true,
      });
    });
  }

  private buildForeshadowingProps(): void {
    // 1. Sublevel -15 frosted window with malformed hand dragging down glass
    const handTex = this.trackTex(makeFrostedHandTexture());
    const handWin = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.2, 2.8)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: handTex, transparent: true })),
    );
    handWin.position.set(21, -9.6, -107.7);
    this.root.add(handWin);

    // 2. Sublevel -16 Arena-matching scratch marks (revealed clearly in Heat Sight)
    const scratchMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.16 }),
    );
    for (let i = 0; i < 4; i++) {
      const sc = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 1.9, 0.05)), scratchMat);
      sc.position.set(1.5 + i * 0.26, -10.2, -98.18);
      sc.rotation.z = -0.22;
      this.root.add(sc);
      this.scratchMeshes.push(sc);
    }
    const ventSign = this.trackTex(makeSignTexture('ARENA QUARTER SERVICE', 'SEALED FROM THIS SIDE', '#f59e0b'));
    const ventMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(2.6, 0.8)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: ventSign })),
    );
    ventMesh.position.set(2.0, -9.1, -98.2);
    this.root.add(ventMesh);

    // 3. Sublevel -18 Cold Storage empty cryo cradle labelled "D-00"
    const cradleBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.6, 1.0, 1.4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 })),
    );
    cradleBase.position.set(-44, -11.5, -107);
    this.root.add(cradleBase);
    const frostShell = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.4, 0.9, 1.2)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.2 })),
    );
    frostShell.position.set(-44, -10.6, -107);
    this.root.add(frostShell);
    const d00Tex = this.trackTex(makeSignTexture('CRYO CRADLE D-00', 'EMPTY · FROST CLEARED BY HAND', '#7dd3fc'));
    const d00Sign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(2.8, 0.85)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: d00Tex })),
    );
    d00Sign.position.set(-44, -9.2, -108.5);
    this.root.add(d00Sign);

    // 4. Sealed ARENA QUARTER SERVICE bulkhead door in r_scratched16
    this.arenaDoorMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.4, 3.3, 0.36)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 })),
    );
    this.arenaDoorMesh.position.set(2.0, -10.35, -98.05);
    this.root.add(this.arenaDoorMesh);
    this.arenaDoorGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const aBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.6, 0.16, 0.18)), this.arenaDoorGlowMat);
    aBar.position.set(2.0, -8.62, -98.18);
    this.root.add(aBar);
  }

  private addDevLabel(text: string, sub: string, x: number, y: number, z: number, accent = '#38bdf8'): void {
    const tex = this.trackTex(makeSignTexture(text, sub, accent, '#08121f'));
    const mesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.8, 1.65)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: tex })),
    );
    mesh.position.set(x, y, z);
    mesh.visible = this.showDiscardDebug || this.sealedDoorsUnlocked;
    this.root.add(mesh);
    this.devLabelMeshes.push(mesh);
  }

  private buildLowerSkeleton(): void {
    const dummy = new THREE.Object3D();
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.68 }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.92 }));
    const darkWallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.92, metalness: 0.08 }));
    const frostMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.2, transparent: true, opacity: 0.62 }));

    // Locked bulkhead separating Sublevel -20 safe room from -21..-30 skeleton
    this.sub20BulkheadMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(10.0, 4.2, 0.55)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.46, metalness: 0.72 })),
    );
    this.sub20BulkheadMesh.position.set(-21, -9.9, -166.0);
    this.root.add(this.sub20BulkheadMesh);
    this.addWorldBox(this.sub20BulkheadColliderId, -26.0, -16.0, -12.0, -7.8, -166.35, -165.65, 'building');
    const bSignTex = this.trackTex(makeSignTexture('SUBLEVELS -21 TO -30', 'SEALED BULKHEAD · PART B / C', '#ef4444'));
    const bSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.4, 1.2)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: bSignTex })),
    );
    bSign.position.set(-21, -8.35, -165.65);
    this.root.add(bSign);

    // Connector stairs / ramps descending gently between sublevel floor heights
    const rampMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.85 }));
    const addStepBridge = (id: string, x1: number, x2: number, zStart: number, zEnd: number, yStart: number, yEnd: number) => {
      const steps = 6;
      const dz = (zEnd - zStart) / steps;
      const dy = (yEnd - yStart) / steps;
      for (let i = 0; i < steps; i++) {
        const sy = yStart + dy * (i + 1);
        const sz = zStart + dz * (i + 0.5);
        const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(x2 - x1, 0.45, Math.abs(dz) + 0.25)), rampMat);
        m.position.set((x1 + x2) * 0.5, sy - 0.225, sz);
        this.root.add(m);
        this.addWorldBox(`${id}_${i}`, x1, x2, sy - 1.2, sy, Math.min(zStart + dz * i, zStart + dz * (i + 1)), Math.max(zStart + dz * i, zStart + dz * (i + 1)), 'floor');
      }
    };
    addStepBridge('sk_step_22_24', -24.5, -17.5, -214, -220, -12, -16);
    addStepBridge('sk_step_24_26', -24.5, -17.5, -240, -248, -16, -20);
    addStepBridge('sk_step_26_28', -24.5, -17.5, -284, -296, -20, -34);

    // 1. Sublevel -22: THE CLEANER'S WING (break room + children's shrine)
    const table = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.2, 0.85, 2.2)), woodMat);
    table.position.set(-29, -11.58, -200);
    this.root.add(table);
    [-202, -198].forEach((bz) => {
      const bench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.8, 0.48, 0.55)), woodMat);
      bench.position.set(-29, -11.76, bz);
      this.root.add(bench);
    });
    // Shrine shelf + glowing memorial candles (emissive cylinders, no extra lights)
    const shrine = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.8, 1.35, 1.2)), darkWallMat);
    shrine.position.set(-12.5, -11.32, -202);
    this.root.add(shrine);
    const candleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.34, 6));
    const candleMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    const candles = new THREE.InstancedMesh(candleGeo, candleMat, 14);
    for (let i = 0; i < 14; i++) {
      dummy.position.set(-15.2 + i * 0.42, -10.48, -201.8 + ((i % 2) * 0.32));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      candles.setMatrixAt(i, dummy.matrix);
    }
    candles.computeBoundingSphere();
    this.root.add(candles);
    this.addDevLabel('PART B: ROSA ENCOUNTER', "THE CLEANER'S WING · SUBLEVEL -22", -21, -8.8, -213.6, '#fbbf24');

    // 2. Sublevel -26: THE DISCARD ARCHIVE (30 frosted cryo-pods D-01..D-30 + central gallery + catwalk)
    const podGeo = this.trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 3.6, 8));
    const podInst = new THREE.InstancedMesh(podGeo, frostMat, 30);
    const colEmpty = new THREE.Color(0x64748b);
    const colCracked = new THREE.Color(0xf59e0b);
    const colSealed = new THREE.Color(0x93c5fd);
    for (let i = 0; i < 30; i++) {
      const side = i < 15 ? -1 : 1;
      const idx = i % 15;
      const row = Math.floor(idx / 5);
      const col = idx % 5;
      const px = side * (10 + col * 5.2) - 21;
      const pz = -250 - row * 12;
      dummy.position.set(px, -18.2, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, i % 4 === 0 ? 0.94 : 1, 1);
      dummy.updateMatrix();
      podInst.setMatrixAt(i, dummy.matrix);
      podInst.setColorAt(i, i % 3 === 0 ? colEmpty : i % 3 === 1 ? colCracked : colSealed);
    }
    podInst.computeBoundingSphere();
    this.root.add(podInst);

    // Central control gallery & overhead catwalk
    const gallery = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10, 1.2, 12)), steelMat);
    gallery.position.set(-21, -19.4, -262);
    this.root.add(gallery);
    this.addWorldBox('sk_archive_gallery', -26, -16, -20.5, -18.8, -268, -256, 'floor');

    const catwalk = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(48, 0.55, 3.4)), steelMat);
    catwalk.position.set(-21, -13.5, -262);
    this.root.add(catwalk);
    this.addWorldBox('sk_archive_catwalk', -45, 3, -14.2, -13.2, -263.7, -260.3, 'floor');
    this.addDevLabel('PART B: ARCHIVE PUZZLE / LOGS', '30 PODS D-01 TO D-30 · SUBLEVEL -26', -21, -11.4, -283.5, '#7dd3fc');

    // 3. Sublevel -30: "DISCARD ARCHIVE. NO ACCESS" prologue-matching corridor
    const noAccTex = this.trackTex(makeSignTexture('DISCARD ARCHIVE. NO ACCESS', 'SUBLEVEL -30 · PROLOGUE CORRIDOR', '#ef4444'));
    const noAccSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.8, 1.65)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: noAccTex })),
    );
    noAccSign.position.set(-21, -30.5, -313.2);
    this.root.add(noAccSign);

    const hallPodGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 2.8, 1.8));
    const hallPods = new THREE.InstancedMesh(hallPodGeo, frostMat, 8);
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -24.5 : -17.5;
      dummy.position.set(side, -32.6, -317 - Math.floor(i / 2) * 5.2);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hallPods.setMatrixAt(i, dummy.matrix);
    }
    hallPods.computeBoundingSphere();
    this.root.add(hallPods);

    // 4. Sublevel -30: HOLLOW'S CHAMBER (round fighting ring, giant D-00 pod, collapsed ring, restraint rigs, ~100 wall scratches)
    const hcx = -21;
    const hcz = -362;
    const ringGeo = this.trackGeo(new THREE.RingGeometry(16, 22, 24));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, darkWallMat);
    ringMesh.position.set(hcx, -33.85, hcz);
    this.root.add(ringMesh);

    const d00Base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(4.2, 4.8, 1.6, 16)), steelMat);
    d00Base.position.set(hcx, -33.2, hcz);
    this.root.add(d00Base);
    const d00Pod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 8.8, 16)), frostMat);
    d00Pod.position.set(hcx, -28.0, hcz);
    this.root.add(d00Pod);
    this.addWorldBox('sk_hollow_d00_pod', hcx - 3.8, hcx + 3.8, -34, -23.5, hcz - 3.8, hcz + 3.8, 'building');

    const d00ZeroTex = this.trackTex(makeSignTexture('D-00', 'DISCARD ZERO · CONTAINMENT BREACHED', '#f59e0b'));
    const d00ZeroSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.2, 1.35)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: d00ZeroTex })),
    );
    d00ZeroSign.position.set(hcx, -22.2, hcz + 3.9);
    this.root.add(d00ZeroSign);

    // 4 heavy restraint gantry rigs around the central pod
    const rigGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 7.6, 1.1));
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const rx = hcx + Math.cos(ang) * 9.5;
      const rz = hcz + Math.sin(ang) * 9.5;
      const rig = new THREE.Mesh(rigGeo, steelMat);
      rig.position.set(rx, -30.2, rz);
      this.root.add(rig);
    }

    // ~100 instanced scratch marks around the chamber perimeter wall
    const scratchInstGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 2.3, 0.08));
    const scratchInstMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42 }));
    const scratchInst = new THREE.InstancedMesh(scratchInstGeo, scratchInstMat, 100);
    for (let i = 0; i < 100; i++) {
      const ang = (i / 100) * Math.PI * 2;
      const rWall = 22.8;
      dummy.position.set(hcx + Math.cos(ang) * rWall, -32.2 + ((i % 5) * 0.42), hcz + Math.sin(ang) * rWall);
      dummy.rotation.set(0, -ang + Math.PI / 2, ((i % 3) - 1) * 0.25);
      dummy.scale.set(1, 0.7 + (i % 4) * 0.18, 1);
      dummy.updateMatrix();
      scratchInst.setMatrixAt(i, dummy.matrix);
    }
    scratchInst.computeBoundingSphere();
    this.root.add(scratchInst);
    this.addDevLabel('PART C: HOLLOW CALMING FIGHT', 'ROUND ARENA · D-00 CENTRAL POD', hcx, -19.5, hcz - 22.8, '#f59e0b');

    // 5. ASCENT SHAFT → CAMPUS ANNEX ROOF
    const ascentCab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.4, 4.6, 5.2)), steelMat);
    ascentCab.position.set(-21, -31.7, -399);
    this.root.add(ascentCab);
    const ascSignTex = this.trackTex(makeSignTexture('ASCENT SHAFT', 'TO CAMPUS ANNEX ROOF (y=32m)', '#22c55e'));
    const ascSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.8, 1.4)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: ascSignTex })),
    );
    ascSign.position.set(-21, -28.6, -396.2);
    this.root.add(ascSign);
    this.addDevLabel('ASCENT SHAFT → CAMPUS ANNEX ROOF', 'EXIT TO SURFACE ROOFTOP', -21, -26.2, -396.2, '#22c55e');
  }

  private buildDiscards(): void {
    const specs: {
      id: string;
      kind: VaultDiscardKind;
      roomId: string;
      pos: [number, number, number];
      patrol: [number, number, number][];
      scriptedPassOnly?: boolean;
      startOnCeiling?: boolean;
    }[] = [
      // Scripted first encounter at Sublevel -12 corridor
      { id: 'd_scripted_12', kind: 'wanderer', roomId: 'r_corridor12', pos: [-3.0, 0, -31], patrol: [[-3.0, 0, -31], [3.0, 0, -31]], scriptedPassOnly: true },
      // Teaching patrol in Storage Room (-12E)
      { id: 'd_teach_e', kind: 'wanderer', roomId: 'r_teach_east', pos: [12, 0, -34], patrol: [[8, 0, -30], [17, 0, -30], [17, 0, -38], [8, 0, -38]] },
      // Climber in Surgical Lab (-13)
      { id: 'd_surg_climb', kind: 'climber', roomId: 'r_surgical', pos: [-14, 0, -32], patrol: [[-10, 0, -28], [-19, 0, -38]], startOnCeiling: true },
      // Atrium lower rim Wanderer (-15)
      { id: 'd_atrium_w', kind: 'wanderer', roomId: 'r_atrium', pos: [21, -12, -74], patrol: [[16, -12, -72], [26, -12, -78]] },
      // Scratched Containment (-16)
      { id: 'd_scr_w', kind: 'wanderer', roomId: 'r_scratched16', pos: [2, -12, -103], patrol: [[-10, -12, -103], [10, -12, -103]] },
      // Flooded Server Room pair (-17)
      { id: 'd_flood_w', kind: 'wanderer', roomId: 'r_flooded17', pos: [-24, -12, -102], patrol: [[-28, -12, -97], [-20, -12, -110]] },
      { id: 'd_flood_c', kind: 'climber', roomId: 'r_flooded17', pos: [-24, -12, -115], patrol: [[-29, -12, -114], [-19, -12, -118]], startOnCeiling: true },
      // Cold Storage (-18)
      { id: 'd_cold_w', kind: 'wanderer', roomId: 'r_cold18', pos: [-38, -12, -108], patrol: [[-36, -12, -104], [-42, -12, -112]] },
      // Collapsed Corridor (-19): Hulk + Wanderer pair
      { id: 'd_col_hulk', kind: 'hulk', roomId: 'r_collapsed19', pos: [-21, -12, -131], patrol: [[-23, -12, -128], [-19, -12, -133]] },
      { id: 'd_col_w', kind: 'wanderer', roomId: 'r_collapsed19', pos: [-22, -12, -141], patrol: [[-24, -12, -139], [-18, -12, -144]] },
      // --- Mission 7 Part B Discards (-21 to -28) ---
      // Sublevel -21 Long Corridors (5 Discards: pair of Wanderers, 1 Climber, 1 charging Hulk, 1 Wanderer by shortcut)
      { id: 'd_21_w1', kind: 'wanderer', roomId: 'r_corridor21', pos: [-23.0, -12, -170], patrol: [[-23.5, -12, -168], [-18.5, -12, -172]] },
      { id: 'd_21_w2', kind: 'wanderer', roomId: 'r_corridor21', pos: [-19.2, -12, -170.8], patrol: [[-18.8, -12, -168.5], [-23.2, -12, -172]] },
      { id: 'd_21_hulk', kind: 'hulk', roomId: 'r_corridor21', pos: [-21.0, -12, -176.2], patrol: [[-23.0, -12, -175], [-19.0, -12, -177.5]] },
      { id: 'd_21_climb', kind: 'climber', roomId: 'r_corridor21', pos: [-21.0, -12, -182.0], patrol: [[-23.0, -12, -181], [-19.0, -12, -183.5]], startOnCeiling: true },
      { id: 'd_21_w3', kind: 'wanderer', roomId: 'r_corridor21', pos: [-22.5, -12, -187.5], patrol: [[-23.5, -12, -186], [-18.5, -12, -188.5]] },
      // Sublevel -26 Discard Archive (6 Discards: 2 Hulks on aisles, 1 Climber on catwalk, 3 Wanderers)
      { id: 'd_26_hulk_w', kind: 'hulk', roomId: 'r_discard_archive', pos: [-34.0, -20, -258], patrol: [[-34.0, -20, -246], [-34.0, -20, -276]] },
      { id: 'd_26_hulk_e', kind: 'hulk', roomId: 'r_discard_archive', pos: [-8.0, -20, -270], patrol: [[-8.0, -20, -276], [-8.0, -20, -246]] },
      { id: 'd_26_cat_c', kind: 'climber', roomId: 'r_discard_archive', pos: [-30.0, -13.2, -262], patrol: [[-40.0, -13.2, -262], [-28.0, -13.2, -262]] },
      { id: 'd_26_w1', kind: 'wanderer', roomId: 'r_discard_archive', pos: [-40.0, -20, -248], patrol: [[-44.0, -20, -248], [-32.0, -20, -254]] },
      { id: 'd_26_w2', kind: 'wanderer', roomId: 'r_discard_archive', pos: [-2.0, -20, -248], patrol: [[-6.0, -20, -248], [2.0, -20, -258]] },
      { id: 'd_26_w3', kind: 'wanderer', roomId: 'r_discard_archive', pos: [-21.0, -20, -277], patrol: [[-30.0, -20, -277], [-12.0, -20, -277]] },
      // Sublevel -28 Lower Atrium (2 wall-dropping Climbers)
      { id: 'd_28_c1', kind: 'climber', roomId: 'r_lower_atrium', pos: [-29.0, -34, -296], patrol: [[-31.0, -34, -292], [-24.0, -34, -304]], startOnCeiling: true },
      { id: 'd_28_c2', kind: 'climber', roomId: 'r_lower_atrium', pos: [-13.0, -34, -302], patrol: [[-11.0, -34, -294], [-18.0, -34, -307]], startOnCeiling: true },
    ];

    for (const s of specs) {
      const entity = new VaultDiscardEntity({
        id: s.id,
        kind: s.kind,
        roomId: s.roomId,
        position: new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]),
        patrolPoints: s.patrol.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        scriptedPassOnly: s.scriptedPassOnly,
        startOnCeiling: s.startOnCeiling,
      });
      this.root.add(entity.root);
      this.discards.push(entity);
    }
  }

  private buildPartBContent(alreadyFound: readonly string[]): void {
    const dummy = new THREE.Object3D();
    const doorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 }));
    const weakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x57483f, roughness: 0.95, emissive: 0x451a03, emissiveIntensity: 0.35 }),
    );
    const glowTex = this.trackTex(makeGlowSpriteTexture('rgba(125,211,252,1)'));
    const recGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.3));

    // --- 1. Sublevel -21 Long Corridors puzzles: Pinpoint keypad, weak wall, Spark switch, far-side shortcut ---
    const d21Kp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 3.8, 0.42)), doorMat);
    d21Kp.position.set(-21, -10.1, -173.0);
    this.root.add(d21Kp);
    this.addWorldBox('vault_door_cp21', -24.6, -17.4, -12.0, -8.2, -173.25, -172.75);
    this.doors.push({
      id: 'cp_door_21',
      mesh: d21Kp,
      colliderId: 'vault_door_cp21',
      open: false,
      lockType: 'pinpoint_keypad',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x - 17.8, VAULT_ORIGIN.y - 10.6, VAULT_ORIGIN.z - 172.4),
      openOffsetY: 3.7,
      closedY: -10.1,
    });
    const kp21 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.45, 0.62, 0.14)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
    );
    kp21.position.set(-17.8, -10.6, -172.6);
    this.root.add(kp21);

    // Weak wall in -21 wide hall broken by Hulk charge or Blaze Fist
    this.weakWall21Mesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.8, 4.1, 0.8)), weakMat);
    this.weakWall21Mesh.position.set(-21, -9.95, BALANCE.vaultPartB.corridorWeakWallZ);
    this.root.add(this.weakWall21Mesh);
    this.weakWall21ColliderId = 'vault_weak_wall_21';
    this.addWorldBox(this.weakWall21ColliderId, -24.9, -17.1, -12, -7.9, BALANCE.vaultPartB.corridorWeakWallZ - 0.45, BALANCE.vaultPartB.corridorWeakWallZ + 0.45);

    // Spark switch door at -184.5
    const d21Sp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 3.8, 0.42)), doorMat);
    d21Sp.position.set(-21, -10.1, -184.5);
    this.root.add(d21Sp);
    this.addWorldBox('vault_door_sp21', -24.6, -17.4, -12.0, -8.2, -184.75, -184.25);
    this.doors.push({
      id: 'spark_door_21',
      mesh: d21Sp,
      colliderId: 'vault_door_sp21',
      open: false,
      lockType: 'spark_switch',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x - 21, VAULT_ORIGIN.y - 10.6, VAULT_ORIGIN.z - 184.5),
      switchesRequired: 1,
      switchesLit: 0,
      openOffsetY: 3.7,
      closedY: -10.1,
    });
    const sw21 = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.42, 0)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })),
    );
    sw21.position.set(-24.2, -9.8, -182.8);
    this.root.add(sw21);
    this.sparkSwitches.push({ id: 'sw_21_main', mesh: sw21, lit: false, doorId: 'spark_door_21' });

    // One-way shortcut door opening from Cleaner's Wing far side
    const dShortcut = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 3.8, 0.4)), doorMat);
    dShortcut.position.set(-21, -10.1, BALANCE.vaultPartB.shortcutDoorZ);
    this.root.add(dShortcut);
    this.addWorldBox('vault_door_shortcut22', -23.8, -18.2, -12, -8.2, BALANCE.vaultPartB.shortcutDoorZ - 0.25, BALANCE.vaultPartB.shortcutDoorZ + 0.25);
    this.doors.push({
      id: 'shortcut_22',
      mesh: dShortcut,
      colliderId: 'vault_door_shortcut22',
      open: false,
      lockType: 'shortcut',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x - 21, VAULT_ORIGIN.y - 10.6, VAULT_ORIGIN.z + BALANCE.vaultPartB.shortcutDoorZ),
      openOffsetY: 3.8,
      closedY: -10.1,
    });

    // --- 2. Cleaner's Wing (-22) dressing: mismatched mugs, faded staff schedule, radio, paper stars, drawings ---
    const mugGeo = this.trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.19, 8));
    const mugMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }));
    const mugs = new THREE.InstancedMesh(mugGeo, mugMat, VAULT_CLEANERS_MUG_COLORS.length);
    VAULT_CLEANERS_MUG_COLORS.forEach((col, i) => {
      dummy.position.set(-30.8 + i * 0.72, -11.06, -199.7 + ((i % 2) * 0.55));
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mugs.setMatrixAt(i, dummy.matrix);
      mugs.setColorAt(i, new THREE.Color(col));
    });
    mugs.computeBoundingSphere();
    this.root.add(mugs);

    const schedTex = this.trackTex(makeSignTexture('STAFF SCHEDULE · B-22', 'NIGHT SHIFT: R. — BREAK 02:00', '#94a3b8', '#1f2937'));
    const sched = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.4, 1.05)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: schedTex })),
    );
    sched.position.set(-35.8, -9.4, -200);
    sched.rotation.y = Math.PI / 2;
    this.root.add(sched);

    const radio = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.65, 0.38, 0.32)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.65, metalness: 0.3 })),
    );
    radio.position.set(-27.2, -10.96, -200.1);
    this.root.add(radio);
    const radioDot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.06)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 })),
    );
    radioDot.position.set(-27.2, -10.92, -199.9);
    this.root.add(radioDot);

    // Instanced little paper stars around Rosa's shrine
    const starGeo = this.trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    const starMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const stars = new THREE.InstancedMesh(starGeo, starMat, 18);
    for (let i = 0; i < 18; i++) {
      dummy.position.set(-15.5 + (i % 6) * 1.15, -9.3 - Math.floor(i / 6) * 0.48 + ((i % 2) * 0.14), -202.7);
      dummy.rotation.set(i * 0.4, i * 0.6, i * 0.3);
      dummy.scale.set(1, 1, 0.35);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    this.root.add(stars);

    // Pinned hand-drawn pictures beside shrine
    const drawTex = this.trackTex(makeDrawingTexture());
    for (let i = 0; i < 3; i++) {
      const pic = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.72, 0.72)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: drawTex })),
      );
      pic.position.set(-14.2 + i * 1.65, -9.8 + (i === 1 ? 0.18 : 0), -202.58);
      pic.rotation.z = (i - 1) * 0.08;
      this.root.add(pic);
    }

    // Build Rosa (D-03) composite figure in worn janitor's uniform
    this.buildRosaFigure();

    // --- 3. Discard Archive (-26) sealed shapes, 3 Spark pylons, gallery door, 10 pod notes, Personal Pod ---
    const shapeGeo = this.trackGeo(new THREE.CapsuleGeometry(0.45, 1.4, 4, 8));
    const shapeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.75 }));
    const sealedShapes = new THREE.InstancedMesh(shapeGeo, shapeMat, 10);
    for (let i = 0; i < 10; i++) {
      const pIdx = i * 3 + 2;
      const side = pIdx < 15 ? -1 : 1;
      const idx = pIdx % 15;
      const row = Math.floor(idx / 5);
      const col = idx % 5;
      const px = side * (10 + col * 5.2) - 21;
      const pz = -250 - row * 12;
      dummy.position.set(px, -18.2, pz);
      dummy.rotation.set(0.08 * (i % 2 === 0 ? 1 : -1), i * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sealedShapes.setMatrixAt(i, dummy.matrix);
    }
    sealedShapes.computeBoundingSphere();
    this.root.add(sealedShapes);

    // Gallery door sealed by 3 Spark Burst pylons
    const gPos = BALANCE.vaultPartB.archive.galleryDoorPos;
    const dGallery = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 3.8, 0.45)), doorMat);
    dGallery.position.set(gPos.x, gPos.y, gPos.z);
    this.root.add(dGallery);
    this.addWorldBox('vault_door_gallery', gPos.x - 2.8, gPos.x + 2.8, -19.3, -15.5, gPos.z - 0.25, gPos.z + 0.25);
    this.doors.push({
      id: 'archive_gallery_door',
      mesh: dGallery,
      colliderId: 'vault_door_gallery',
      open: false,
      lockType: 'spark_switch',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x + gPos.x, VAULT_ORIGIN.y + gPos.y, VAULT_ORIGIN.z + gPos.z),
      switchesRequired: BALANCE.vaultPartB.archive.pylonsRequired,
      switchesLit: 0,
      openOffsetY: 3.9,
      closedY: gPos.y,
    });
    const pylonGeo = this.trackGeo(new THREE.OctahedronGeometry(0.55, 0));
    BALANCE.vaultPartB.archive.pylonPositions.forEach((p) => {
      const m = new THREE.Mesh(pylonGeo, this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })));
      m.position.set(p.x, p.y, p.z);
      this.root.add(m);
      this.sparkSwitches.push({ id: p.id, mesh: m, lit: false, doorId: 'archive_gallery_door' });
    });

    // 10 Inspectable Pod Notes (D-01..D-30)
    const noteGeo = this.trackGeo(new THREE.BoxGeometry(0.36, 0.48, 0.08));
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.32, 0.46, 16));
    VAULT_POD_NOTES.forEach((def) => {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: def.status === 'sealed' ? 0x93c5fd : def.status === 'cracked' ? 0xfbbf24 : 0xcbd5e1,
        }),
      );
      const mesh = new THREE.Mesh(noteGeo, mat);
      const lp = new THREE.Vector3(def.localPos[0], def.localPos[1] + 0.1, def.localPos[2] + 1.32);
      mesh.position.copy(lp);
      this.root.add(mesh);

      const ring = new THREE.Mesh(
        ringGeo,
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })),
      );
      ring.position.copy(lp).add(new THREE.Vector3(0, 0, 0.08));
      ring.visible = false;
      this.root.add(ring);

      this.podNotes.push({ def, mesh, ring, localPos: lp });
    });

    // Personal Pod: SUBJECT 07: PRIMARY inside clean lit control gallery bay
    const pp = BALANCE.vaultPartB.archive.personalPodPos;
    const bayFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.6, 0.16, 4.4)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe })),
    );
    bayFloor.position.set(pp.x, pp.y - 0.02, pp.z);
    this.root.add(bayFloor);

    const primaryPod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.1, 1.18, 3.6, 14)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.35, transparent: true, opacity: 0.72, roughness: 0.18 })),
    );
    primaryPod.position.set(pp.x, pp.y + 1.8, pp.z);
    this.root.add(primaryPod);

    const ppSignTex = this.trackTex(makeSignTexture(VAULT_PERSONAL_POD_LABEL, VAULT_PERSONAL_POD_SUBLABEL, '#38bdf8', '#08121f'));
    const ppSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.0, 1.15)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: ppSignTex })),
    );
    ppSign.position.set(pp.x, pp.y + 4.2, pp.z + 0.8);
    this.root.add(ppSign);

    const genTex = this.trackTex(makeGenomeScreenTexture());
    const genScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.2, 1.6)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: genTex })),
    );
    genScreen.position.set(pp.x + 2.8, pp.y + 1.9, pp.z + 0.3);
    genScreen.rotation.y = -0.35;
    this.root.add(genScreen);

    // --- 4. Audio Logs #7-#12 ---
    const logSpotsB: Record<string, THREE.Vector3> = {
      genesis_log_07: new THREE.Vector3(-23.2, -11.1, -176.5),
      genesis_log_08: new THREE.Vector3(-18.5, -15.1, -228.0),
      genesis_log_09: new THREE.Vector3(-44.0, -19.1, -276.0),
      genesis_log_10: new THREE.Vector3(-32.0, -12.3, -262.0),
      genesis_log_11: new THREE.Vector3(
        BALANCE.vaultPartB.rosa.hiddenTerminalPos.x,
        BALANCE.vaultPartB.rosa.hiddenTerminalPos.y,
        BALANCE.vaultPartB.rosa.hiddenTerminalPos.z,
      ),
      genesis_log_12: new THREE.Vector3(-21.0, -17.9, -260.0),
    };
    VAULT_PART_B_AUDIO_LOGS.forEach((def) => {
      const lp = logSpotsB[def.id];
      const collected = alreadyFound.includes(def.id);
      if (collected) {
        this.totalLogsFound++;
        this.partBLogsFound++;
      }
      const isHiddenRosa = def.id === 'genesis_log_11';
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: collected ? 0x334155 : 0x7dd3fc,
          emissive: collected ? 0x000000 : isHiddenRosa ? 0xfbbf24 : 0x38bdf8,
          emissiveIntensity: collected ? 0 : isHiddenRosa && !this.rosaTerminalRevealed ? 0.15 : 1.5,
          roughness: 0.3,
        }),
      );
      const mesh = new THREE.Mesh(recGeo, mat);
      mesh.position.copy(lp);
      mesh.visible = def.id !== 'genesis_log_12'; // #12 triggers as Final Log gallery cutscene
      this.root.add(mesh);

      const sp = new THREE.Sprite(
        this.trackMat(new THREE.SpriteMaterial({
          map: glowTex,
          transparent: true,
          opacity: collected || def.id === 'genesis_log_12' ? 0 : isHiddenRosa && !this.rosaTerminalRevealed ? 0.1 : 0.72,
          depthWrite: false,
        })),
      );
      sp.position.copy(lp).add(new THREE.Vector3(0, 0.35, 0));
      sp.scale.set(1.2, 1.2, 1);
      this.root.add(sp);

      const entry: VaultLogPickup = { def, mesh, glowSprite: sp, localPos: lp.clone(), collected };
      this.logs.push(entry);
      if (isHiddenRosa) this.rosaTerminalLog = entry;
    });

    // --- 5. Lower Atrium (-28) twin sealed doors opened by Spark Burst switch ---
    const tL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 4.2, 0.45)), doorMat);
    tL.position.set(-22.9, -31.9, -311.8);
    const tR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 4.2, 0.45)), doorMat);
    tR.position.set(-19.1, -31.9, -311.8);
    this.root.add(tL, tR);
    this.sub30TwinDoors.push(tL, tR);
    this.addWorldBox(this.sub30TwinColliderId, -24.8, -17.2, -34, -29.6, -312.1, -311.5);
    this.doors.push({
      id: 'sub30_twin_doors',
      mesh: tL,
      colliderId: this.sub30TwinColliderId,
      open: false,
      lockType: 'spark_switch',
      worldTriggerPos: new THREE.Vector3(VAULT_ORIGIN.x - 21, VAULT_ORIGIN.y - 31.9, VAULT_ORIGIN.z - 311.8),
      switchesRequired: 1,
      switchesLit: 0,
      openOffsetY: 0,
      closedY: -31.9,
    });
    const sw28 = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.48, 0)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })),
    );
    sw28.position.set(-15.8, -31.0, -309.5);
    this.root.add(sw28);
    this.sparkSwitches.push({ id: 'sw_28_atrium', mesh: sw28, lit: false, doorId: 'sub30_twin_doors' });

    // --- 6. Sublevel -30 end frosted handprint window & sealed round steel door ---
    const handTex = this.trackTex(makeFrostedHandTexture());
    const sub30Hand = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.75, 2.2)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: handTex, transparent: true })),
    );
    sub30Hand.position.set(-18.2, -32.2, -333.2);
    sub30Hand.rotation.y = -Math.PI / 2;
    this.root.add(sub30Hand);

    this.sub30DoorPivot = new THREE.Group();
    this.sub30DoorPivot.position.set(-23.2, -31.8, BALANCE.vaultPartB.sub30.roundDoorZ);
    const roundDoor = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.35, 2.35, 0.55, 24)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 })),
    );
    roundDoor.rotation.x = Math.PI / 2;
    roundDoor.position.set(2.2, 0, 0);
    this.sub30DoorPivot.add(roundDoor);
    this.root.add(this.sub30DoorPivot);
    this.addWorldBox('vault_sub30_round_door', -25.8, -16.2, -34, -29.2, BALANCE.vaultPartB.sub30.roundDoorZ - 0.35, BALANCE.vaultPartB.sub30.roundDoorZ + 0.35, 'building');
  }

  private buildRosaFigure(): void {
    const g = new THREE.Group();
    const body = new THREE.Group();
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 }));
    const uniformMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d4a5e, roughness: 0.92 }));
    const badgeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    this.rosaEyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

    const torso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.62, 0.28)), uniformMat);
    torso.position.set(0, 0.86, 0);
    const apron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.48, 0.42, 0.31)), this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95 })));
    apron.position.set(0, 0.62, 0);
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.18, 10, 10)), skinMat);
    head.position.set(0, 1.32, 0.04);
    const eyeL = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.025, 6, 6)), this.rosaEyeMat);
    eyeL.position.set(-0.055, 0.02, 0.15);
    const eyeR = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.025, 6, 6)), this.rosaEyeMat);
    eyeR.position.set(0.055, 0.02, 0.15);
    head.add(eyeL, eyeR);
    const badge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.06, 0.04)), badgeMat);
    badge.position.set(0.12, 0.98, 0.15);

    body.add(torso, apron, head, badge);
    body.position.y = this.rosaCalmed ? 0 : -0.26;
    g.add(body);
    if (this.rosaCalmed) {
      this.rosaPos.set(BALANCE.vaultPartB.rosa.liftWaitPos.x, BALANCE.vaultPartB.rosa.liftWaitPos.y, BALANCE.vaultPartB.rosa.liftWaitPos.z);
    } else {
      this.rosaPos.set(BALANCE.vaultPartB.rosa.shrinePos.x, BALANCE.vaultPartB.rosa.shrinePos.y, BALANCE.vaultPartB.rosa.shrinePos.z);
    }
    g.position.copy(this.rosaPos);
    this.root.add(g);
    this.rosaGroup = g;
    this.rosaBody = body;
  }

  private startIntroSequence(): void {
    this.introPlaying = true;
    this.introTimer = BALANCE.vault.elevatorIntroDurationSec;
    this.enqueueDialogue(VAULT_ENTRY_COMMS_LINES);
    this.markCheckpoint('mission7_part_a_entry', new THREE.Vector3(0, 0.25, 5.5));
  }

  private markCheckpoint(
    id:
      | 'mission7_part_a_entry'
      | 'mission7_part_a_checkpoint'
      | 'mission7_part_a_atrium'
      | 'mission7_part_a_sub20'
      | 'mission7_part_b_entry'
      | 'mission7_part_b_cleaners'
      | 'mission7_part_b_archive'
      | 'mission7_part_b_gallery'
      | 'mission7_part_b_atrium'
      | 'mission7_part_b_sub30'
      | 'mission7_part_c_chamber'
      | 'mission7_part_c_phase2'
      | 'mission7_part_c_reach'
      | 'mission7_part_c_ascent'
      | 'mission7_part_c_rooftop',
    localPos: THREE.Vector3,
  ): void {
    if (this.checkpointsHit.has(id)) return;
    this.checkpointsHit.add(id);
    this.callbacks.onCheckpoint(id, localPos.clone().add(VAULT_ORIGIN));
  }

  public enqueueDialogue(lines: readonly DialogueScriptLine[], onComplete?: () => void): void {
    // Part B & Part C rule: comms stay DEAD until the Ascent Shaft passes Sublevel -20!
    const commsDeadNow = (this.partBActive || this.partCActive) && !this.ascentCommsRestored;
    const filtered = commsDeadNow ? lines.filter((l) => l.speaker !== 'HALE') : lines;
    if (filtered.length === 0) {
      onComplete?.();
      return;
    }
    this.dialogueQueue = [...filtered];
    this.dialogueTimer = filtered[0]?.commsDurationSec ?? 0;
    this.dialogueCb = onComplete ?? null;
  }

  public advanceDialogue(): void {
    if (this.dialogueQueue.length === 0) return;
    this.dialogueQueue.shift();
    if (this.dialogueQueue.length === 0) {
      const cb = this.dialogueCb;
      this.dialogueCb = null;
      cb?.();
    } else {
      this.dialogueTimer = this.dialogueQueue[0].commsDurationSec ?? 0;
    }
  }

  public getActiveDialogue(): DialogueLineState | null {
    if (this.dialogueQueue.length === 0) return null;
    return toDialogueLineState(this.dialogueQueue[0]);
  }

  public isInputBlocked(): boolean {
    return this.endingState !== 'none' || this.partBCardState !== 'none' || this.finalLogPlaying;
  }

  public getSublevelSpawnWorldPos(sub: VaultSublevelJumpId): THREE.Vector3 {
    const map: Record<VaultSublevelJumpId, [number, number, number]> = {
      [-10]: [0, 0.25, 5.5],
      [-12]: [0, 0.25, -23],
      [-14]: [0, 0.25, -52],
      [-15]: [21, -11.75, -66],
      [-16]: [4, -11.75, -103],
      [-17]: [-24, -11.75, -96],
      [-18]: [-36, -11.75, -107],
      [-19]: [-21, -11.75, -127],
      [-20]: [-21, -11.75, -153],
    };
    const [lx, ly, lz] = map[sub];
    return new THREE.Vector3(VAULT_ORIGIN.x + lx, VAULT_ORIGIN.y + ly, VAULT_ORIGIN.z + lz);
  }

  public getRoomSpawnWorldPos(roomId: VaultSkeletonRoomId): THREE.Vector3 {
    const map: Record<VaultSkeletonRoomId, [number, number, number]> = {
      r_corridor21: [-21, -11.75, -172],
      r_cleaners_wing: [-21, -11.75, -196],
      r_corridor24: [-21, -15.75, -226],
      r_discard_archive: [-21, -18.55, -260],
      r_lower_atrium: [-21, -33.75, -298],
      r_sub30_sign: [-21, -33.75, -318],
      r_hollow_chamber: [-21, -33.75, -346],
      r_ascent_shaft: [-21, -33.75, -392],
    };
    const [lx, ly, lz] = map[roomId];
    return new THREE.Vector3(VAULT_ORIGIN.x + lx, VAULT_ORIGIN.y + ly, VAULT_ORIGIN.z + lz);
  }

  public setSealedDoorsUnlocked(unlocked: boolean): void {
    this.sealedDoorsUnlocked = unlocked;
    if (this.sub20BulkheadMesh) {
      this.sub20BulkheadMesh.visible = !unlocked;
    }
    if (unlocked) {
      if (this.sub20BulkheadColliderPresent) {
        this.collision.removeBox(this.sub20BulkheadColliderId);
        this.sub20BulkheadColliderPresent = false;
      }
    } else if (!this.sub20BulkheadColliderPresent) {
      this.addWorldBox(this.sub20BulkheadColliderId, -26.0, -16.0, -12.0, -7.8, -166.35, -165.65, 'building');
      this.sub20BulkheadColliderPresent = true;
    }
    if (this.arenaDoorGlowMat) {
      this.arenaDoorGlowMat.color.setHex(unlocked ? 0x22c55e : 0xf59e0b);
    }
    for (const m of this.devLabelMeshes) {
      m.visible = this.showDiscardDebug || this.sealedDoorsUnlocked;
    }
  }

  public getDepthRatio(): number {
    return Math.max(0, Math.min(1, (-10 - this.currentRoom.sublevel) / 20));
  }

  public getCommsStaticLevel(): number {
    if (this.partBActive || this.endingState !== 'none') return 1;
    if (this.currentRoom.sublevel >= -11) return 0;
    return Math.min(0.85, (-11 - this.currentRoom.sublevel) / 10);
  }

  public toggleFlashlight(): boolean {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? BALANCE.vault.flashlight.intensity : 0;
    return this.flashlightOn;
  }

  public isFlashlightOn(): boolean {
    return this.flashlightOn;
  }

  public isFlightAllowedHere(): boolean {
    // Flight allowed in Atrium shaft (-15), Lower Atrium (-28), and Hollow's Chamber (-30) except during Phase 3 (The Reach)
    if (this.currentRoom.id === 'r_hollow_chamber') {
      return this.hollowPhase !== 'phase3' && !this.touchCutsceneActive && !this.ascentActive;
    }
    return this.currentRoom.id === 'r_atrium' || this.currentRoom.id === 'r_lower_atrium';
  }

  public isInFloodedWater(): boolean {
    return Boolean(this.currentRoom.isFlooded);
  }

  public showLowCeilingWarning(): void {
    this.lowCeilingToast = 'Low ceilings. Flight disabled.';
    this.lowCeilingTimer = 2.6;
    this.callbacks.onLowCeilingWarning?.();
  }

  public setDiscardAiEnabled(enabled: boolean): void {
    this.discardAiEnabled = enabled;
  }

  public setShowDiscardDebug(show: boolean): void {
    this.showDiscardDebug = show;
    for (const m of this.devLabelMeshes) {
      m.visible = this.showDiscardDebug || this.sealedDoorsUnlocked;
    }
  }

  public getDiscardAiEnabled(): boolean {
    return this.discardAiEnabled;
  }

  public getShowDiscardDebug(): boolean {
    return this.showDiscardDebug;
  }

  public startPartBDirect(showCard = true): void {
    this.partBActive = true;
    this.endingState = 'none';
    this.dialogueQueue = [];
    this.setSealedDoorsUnlocked(true);
    this.markCheckpoint('mission7_part_b_entry', new THREE.Vector3(-21, -11.75, -162));
    if (showCard) {
      this.partBCardState = 'sub20';
      this.partBCardTimer = BALANCE.vaultPartB.sublevel20CardSec;
    }
  }

  public playFinalLogNow(): void {
    if (this.finalLogPlaying) return;
    this.finalLogPlaying = true;
    this.finalLogTriggered = true;
    this.finalLogStepIndex = 0;
    this.finalLogStepTimer = VAULT_FINAL_LOG_SCRIPT[0].durationSec;
    this.callbacks.onFinalLogStart?.();
    const log12 = this.logs.find((l) => l.def.id === 'genesis_log_12');
    if (log12 && !log12.collected) {
      log12.collected = true;
      this.totalLogsFound++;
      this.partBLogsFound++;
      this.callbacks.onLogCollected(log12.def);
    }
  }

  public isFinalLogPlaying(): boolean {
    return this.finalLogPlaying;
  }

  public isCombatLocked(): boolean {
    return (
      (this.partCActive && this.currentRoom.id === 'r_hollow_chamber' && this.hollowPhase === 'phase3') ||
      this.touchCutsceneActive ||
      this.ascentActive
    );
  }

  public isAscentOrTouchActive(): boolean {
    return this.touchCutsceneActive || this.ascentActive;
  }

  public isDaybreakAllowed(): boolean {
    return false; // Always disabled inside THE VAULT including Hollow's Chamber
  }

  public isPhoenixCryGlassShatterAllowed(): boolean {
    return false;
  }

  public getHollowCutsceneCameraOverride(): {
    position: THREE.Vector3;
    lookAt: THREE.Vector3;
    fov: number;
  } | null {
    const hcx = BALANCE.vaultPartC.chamberCenterX;
    const hcz = BALANCE.vaultPartC.chamberCenterZ;
    const hfy = BALANCE.vaultPartC.chamberFloorY;
    if (this.touchCutsceneActive) {
      const ang = (this.touchMemoryIndex / 6) * 0.65 - 0.32;
      return {
        position: new THREE.Vector3(
          VAULT_ORIGIN.x + hcx + Math.sin(ang) * 9.5,
          VAULT_ORIGIN.y + hfy + 4.4,
          VAULT_ORIGIN.z + hcz + 11.2,
        ),
        lookAt: new THREE.Vector3(
          VAULT_ORIGIN.x + hcx,
          VAULT_ORIGIN.y + hfy + 3.0,
          VAULT_ORIGIN.z + hcz - 3.5,
        ),
        fov: 48,
      };
    }
    if (this.ascentActive) {
      const liftY = hfy + 2.2 + this.ascentProgress * 22;
      return {
        position: new THREE.Vector3(VAULT_ORIGIN.x - 21, VAULT_ORIGIN.y + liftY + 0.8, VAULT_ORIGIN.z - 392.4),
        lookAt: new THREE.Vector3(VAULT_ORIGIN.x - 21, VAULT_ORIGIN.y + liftY + 1.8, VAULT_ORIGIN.z - 399.5),
        fov: 54,
      };
    }
    if (this.partCActive && this.hollowPhase === 'intro') {
      const hp = this.hollowVisuals.hollowGroup.position;
      return {
        position: new THREE.Vector3(VAULT_ORIGIN.x + hcx + 4.2, VAULT_ORIGIN.y + hfy + 3.8, VAULT_ORIGIN.z + hcz + 13.5),
        lookAt: new THREE.Vector3(VAULT_ORIGIN.x + hp.x, VAULT_ORIGIN.y + hp.y + 2.2, VAULT_ORIGIN.z + hp.z),
        fov: 46,
      };
    }
    return null;
  }

  private openSub30RoundDoorFully(): void {
    if (this.sub30RoundDoorFullyOpen) return;
    this.sub30RoundDoorFullyOpen = true;
    this.sub30DoorOpenedSlightly = true;
    this.collision.removeBox('vault_sub30_round_door');
  }

  public enterPostMissionSafeState(): void {
    this.postMissionSafe = true;
    this.partBActive = true;
    this.partCActive = true;
    this.hollowCalmed = true;
    this.memoriesExplained = true;
    this.hollowPhase = 'safe';
    this.hollowAgitation = 0;
    this.ascentCommsRestored = true;
    this.discardAiEnabled = false;
    this.setSealedDoorsUnlocked(true);
    this.openSub30RoundDoorFully();
    for (const d of this.discards) {
      d.calm();
    }
    if (this.rosaCalmed && this.rosaGroup) {
      const dp = BALANCE.vaultPartC.touch.doorRosaPos;
      this.rosaStatus = 'at_lift';
      this.rosaPos.set(dp.x, dp.y, dp.z);
      this.rosaGroup.position.copy(this.rosaPos);
    }
  }

  public startPartCDirect(phase: 'chamber' | 'phase1' | 'phase2' | 'phase3' | 'touch' | 'ascent' = 'chamber'): void {
    this.partBActive = true;
    this.partCActive = true;
    this.endingState = 'none';
    this.partBCardState = 'none';
    this.finalLogPlaying = false;
    this.ascentActive = false;
    this.touchCutsceneActive = false;
    this.ascentCommsRestored = false;
    this.setSealedDoorsUnlocked(true);
    this.openSub30RoundDoorFully();
    this.hollowVisuals.clearActiveProjectiles();
    const hcfg = BALANCE.vaultPartC.hollow;
    this.hollowVisuals.hollowGroup.position.set(hcfg.homePos.x, hcfg.homePos.y, hcfg.homePos.z);
    this.hollowPlatesBroken = { shoulder: false, back: false, arm: false };
    this.hollowPlateReformTimers = { shoulder: 0, back: 0, arm: 0 };
    this.hollowHoldCalmTimer = 0;
    this.hollowWallStunTimer = 0;
    this.hollowParryStaggerTimer = 0;
    this.hollowPuppetHoldTimer = 0;
    this.hollowTimeSlowTimer = 0;
    this.hollowChargeActive = false;
    this.hollowRosaHumTriggered = false;
    this.hollowRosaPauseTimer = 0;
    this.markCheckpoint('mission7_part_c_chamber', new THREE.Vector3(BALANCE.vaultPartC.entrySpawnPos.x, BALANCE.vaultPartC.entrySpawnPos.y, BALANCE.vaultPartC.entrySpawnPos.z));

    if (phase === 'chamber') {
      this.hollowPhase = 'intro';
      this.hollowAgitation = hcfg.agitationMax;
      this.hollowIntroTimer = hcfg.entranceCutsceneSec;
      this.hollowIntroSpoken = false;
    } else if (phase === 'phase1') {
      this.hollowPhase = 'phase1';
      this.hollowAgitation = hcfg.agitationMax;
    } else if (phase === 'phase2') {
      this.hollowPhase = 'phase2';
      this.hollowAgitation = hcfg.phase2Threshold - 2;
      this.markCheckpoint('mission7_part_c_phase2', new THREE.Vector3(BALANCE.vaultPartC.entrySpawnPos.x, BALANCE.vaultPartC.entrySpawnPos.y, BALANCE.vaultPartC.entrySpawnPos.z));
    } else if (phase === 'phase3') {
      this.hollowPhase = 'phase3';
      this.hollowAgitation = hcfg.phase3Threshold - 2;
      this.markCheckpoint('mission7_part_c_reach', new THREE.Vector3(BALANCE.vaultPartC.entrySpawnPos.x, BALANCE.vaultPartC.entrySpawnPos.y, BALANCE.vaultPartC.entrySpawnPos.z));
    } else if (phase === 'touch') {
      this.startTouchCutscene();
    } else if (phase === 'ascent') {
      this.startAscentRide();
    }
  }

  public setHollowAgitation(value: number): void {
    const hcfg = BALANCE.vaultPartC.hollow;
    this.hollowAgitation = Math.max(0, Math.min(hcfg.agitationMax, value));
    if (this.hollowAgitation <= 0 && !this.hollowCalmed && !this.touchCutsceneActive) {
      this.startTouchCutscene();
    } else if (this.hollowAgitation <= hcfg.phase3Threshold && this.hollowPhase !== 'phase3' && !this.hollowCalmed) {
      this.hollowPhase = 'phase3';
      this.hollowVisuals.clearActiveProjectiles();
      this.hollowHintToast = HOLLOW_REACH_PROMPT;
      this.hollowHintTimer = 5.0;
    } else if (this.hollowAgitation <= hcfg.phase2Threshold && this.hollowPhase === 'phase1') {
      this.hollowPhase = 'phase2';
    }
  }

  public toggleRosaCalmedFlag(): boolean {
    this.rosaCalmed = !this.rosaCalmed;
    this.rosaStatus = this.rosaCalmed ? 'at_lift' : 'waiting';
    this.callbacks.onRosaStateChange?.({ calmed: this.rosaCalmed, resolved: true });
    return this.rosaCalmed;
  }

  private drainHollowAgitation(amount: number): void {
    if (this.hollowPhase === 'calmed' || this.hollowPhase === 'safe' || this.hollowPhase === 'intro') return;
    const hcfg = BALANCE.vaultPartC.hollow;
    this.hollowAgitation = Math.max(0, this.hollowAgitation - amount);
    if (this.hollowAgitation <= hcfg.phase2Threshold && this.hollowPhase === 'phase1') {
      this.hollowPhase = 'phase2';
      this.markCheckpoint('mission7_part_c_phase2', new THREE.Vector3(BALANCE.vaultPartC.entrySpawnPos.x, BALANCE.vaultPartC.entrySpawnPos.y, BALANCE.vaultPartC.entrySpawnPos.z));
      if (!this.hollowPhase2LineShown) {
        this.hollowPhase2LineShown = true;
        this.enqueueDialogue([{ id: 'm7c_hollow_p2', speaker: 'HOLLOW', mode: 'comms', commsDurationSec: 4.5, text: HOLLOW_PHASE2_LINE }]);
      }
      if (this.rosaCalmed && !this.hollowRosaHumTriggered) {
        this.hollowRosaHumTriggered = true;
        this.hollowRosaPauseTimer = hcfg.rosaPauseDurationSec;
        this.audio.playRosaHum(0.65);
      }
    }
    if (this.hollowAgitation <= hcfg.phase3Threshold && this.hollowPhase === 'phase2') {
      this.hollowPhase = 'phase3';
      this.hollowVisuals.clearActiveProjectiles();
      this.hollowChargeActive = false;
      this.markCheckpoint('mission7_part_c_reach', new THREE.Vector3(BALANCE.vaultPartC.entrySpawnPos.x, BALANCE.vaultPartC.entrySpawnPos.y, BALANCE.vaultPartC.entrySpawnPos.z));
      this.hollowHintToast = HOLLOW_REACH_PROMPT;
      this.hollowHintTimer = 5.5;
    }
  }

  private breakHollowPlate(plate: HollowPlateId): boolean {
    if (this.hollowPhase !== 'phase1' && this.hollowPhase !== 'phase2') return false;
    if (this.hollowPlatesBroken[plate]) return false;
    this.hollowPlatesBroken[plate] = true;
    this.hollowPlateReformTimers[plate] = BALANCE.vaultPartC.hollow.plateReFormSec;
    this.audio.playHollowPlateBreak();
    this.hollowVisuals.spawnAshBurst(this.hollowVisuals.hollowGroup.position, 14, false);
    this.drainHollowAgitation(BALANCE.vaultPartC.hollow.plateBreakDrain);
    this.callbacks.onCameraShake?.(0.35);
    return true;
  }

  public tryBreakHollowPlateByPower(
    kind: 'sound' | 'blink' | 'ember_link' | 'puppet_fire' | 'time_slow',
    playerWorldPos: THREE.Vector3,
  ): boolean {
    if (!this.partCActive || this.currentRoom.id !== 'r_hollow_chamber') return false;
    if (this.hollowPhase !== 'phase1' && this.hollowPhase !== 'phase2') return false;
    const local = playerWorldPos.clone().sub(VAULT_ORIGIN);
    if (local.distanceTo(this.hollowVisuals.hollowGroup.position) > 26) return false;
    if (kind === 'sound') return this.breakHollowPlate('shoulder');
    if (kind === 'blink') return this.breakHollowPlate('back');
    if (kind === 'time_slow') {
      this.hollowTimeSlowTimer = BALANCE.vaultPartC.hollow.timeSlowWindowSec;
      return this.breakHollowPlate('arm');
    }
    if (kind === 'ember_link') {
      this.hollowVisuals.spawnAshBurst(this.hollowVisuals.hollowGroup.position, 10, true);
      this.audio.playCalmChime();
      this.drainHollowAgitation(BALANCE.vaultPartC.hollow.emberLinkCalmDrain);
      return true;
    }
    if (kind === 'puppet_fire') {
      this.hollowPuppetHoldTimer = BALANCE.vaultPartC.hollow.puppetFireHoldSec;
      if (!this.hollowPuppetLineShown) {
        this.hollowPuppetLineShown = true;
        this.enqueueDialogue([{ id: 'm7c_hollow_puppet', speaker: 'PHONIX', mode: 'comms', commsDurationSec: 4.5, text: HOLLOW_PUPPET_FIRE_LINE }]);
      }
      return true;
    }
    return false;
  }

  public tryParryHollowAttack(playerWorldPos: THREE.Vector3): boolean {
    if (!this.partCActive || this.currentRoom.id !== 'r_hollow_chamber') return false;
    const local = playerWorldPos.clone().sub(VAULT_ORIGIN);
    if (this.hollowVisuals.catchOrParryNearestDebris(local, 4.8)) return true;
    if (this.hollowPhase === 'phase2' && local.distanceTo(this.hollowVisuals.hollowGroup.position) <= 8.5) {
      this.hollowParryStaggerTimer = BALANCE.vaultPartC.hollow.parryStaggerSec;
      const targetPlate = (['shoulder', 'back', 'arm'] as const).find((p) => !this.hollowPlatesBroken[p]);
      if (targetPlate) this.breakHollowPlate(targetPlate);
      return true;
    }
    return false;
  }

  public tryCatchHollowDebris(playerWorldPos: THREE.Vector3): boolean {
    if (!this.partCActive || this.currentRoom.id !== 'r_hollow_chamber') return false;
    return this.hollowVisuals.catchOrParryNearestDebris(playerWorldPos.clone().sub(VAULT_ORIGIN), 5.2);
  }

  public startTouchCutscene(): void {
    this.partCActive = true;
    this.touchCutsceneActive = true;
    this.hollowPhase = 'calmed';
    this.hollowCalmed = true;
    this.hollowAgitation = 0;
    this.hollowVisuals.clearActiveProjectiles();
    this.hollowVisuals.spawnAshBurst(this.hollowVisuals.hollowGroup.position, 42, true);
    this.audio.playTouchWarmChord();
    this.touchMemoryIndex = 1;
    this.touchStepTimer = TOUCH_MEMORY_BEATS[0].durationSec;
    this.touchDialogueIndex = -1;
    this.touchDialogueTimer = 0;
    this.callbacks.onHollowCalmed?.();
  }

  private finishTouchCutscene(): void {
    this.touchCutsceneActive = false;
    this.memoriesExplained = true;
    this.hollowPhase = 'calmed';
    this.callbacks.onMemoriesExplained?.();
    if (this.rosaCalmed && this.rosaGroup) {
      const dp = BALANCE.vaultPartC.touch.doorRosaPos;
      this.rosaStatus = 'at_lift';
      this.rosaPos.set(dp.x, dp.y, dp.z);
      this.rosaGroup.position.copy(this.rosaPos);
      this.foreShadowBanner = HOLLOW_ROSA_DOOR_CAPTION;
      this.foreShadowTimer = 5.5;
      this.audio.playRosaHum(0.5);
    }
  }

  public startAscentRide(): void {
    this.partCActive = true;
    this.ascentActive = true;
    this.touchCutsceneActive = false;
    this.ascentProgress = 0;
    this.ascentCommsRestored = false;
    this.ascentHaleChoiceAsked = false;
    this.ascentNextFloorClick = 0;
    this.ascentNextHeroIndex = 0;
    this.ascentHeartbeatTimer = 0.85;
    this.markCheckpoint('mission7_part_c_ascent', new THREE.Vector3(BALANCE.vaultPartC.ascentCabPos.x, BALANCE.vaultPartC.ascentCabPos.y, BALANCE.vaultPartC.ascentCabPos.z));
  }

  public applyHaleReturnTone(tone: DialogueTone): void {
    const confession = this.callbacks.getHaleConfession?.() ?? null;
    const lines: DialogueScriptLine[] = [
      {
        id: `m7c_hale_return_reply_${tone}`,
        speaker: 'HALE',
        mode: 'comms',
        commsDurationSec: 4.2,
        text: HALE_RETURN_REPLY_BY_TONE[tone],
      },
    ];
    if (confession) {
      lines.push({
        id: `m7c_hale_return_conf_${confession}`,
        speaker: 'HALE',
        mode: 'comms',
        commsDurationSec: 5.0,
        text: HALE_RETURN_CONFESSION_FOLLOWUP[confession],
      });
    }
    this.enqueueDialogue(lines);
  }

  public toggleRosaState(): 'waiting' | 'calmed' | 'knocked_out' {
    if (this.rosaStatus === 'waiting') {
      this.calmRosa(true);
      return 'calmed';
    }
    if (this.rosaStatus === 'calmed' || this.rosaStatus === 'following' || this.rosaStatus === 'at_lift') {
      this.rosaStatus = 'knocked_out';
      this.rosaCalmed = false;
      this.rosaHurt = false;
      this.rosaKoWakeTimer = BALANCE.vaultPartB.rosa.wakeAfterKoSec;
      if (this.rosaBody) this.rosaBody.rotation.x = Math.PI * 0.45;
      this.callbacks.onRosaStateChange?.({ calmed: false, hurt: false, resolved: true });
      return 'knocked_out';
    }
    this.rosaStatus = 'waiting';
    this.rosaCalmed = false;
    this.rosaHurt = false;
    this.rosaPos.set(BALANCE.vaultPartB.rosa.shrinePos.x, BALANCE.vaultPartB.rosa.shrinePos.y, BALANCE.vaultPartB.rosa.shrinePos.z);
    if (this.rosaBody) {
      this.rosaBody.rotation.x = 0;
      this.rosaBody.position.y = -0.26;
    }
    if (this.rosaGroup) this.rosaGroup.position.copy(this.rosaPos);
    this.callbacks.onRosaStateChange?.({ calmed: false, hurt: false, resolved: false });
    return 'waiting';
  }

  public toggleShowAllPodNotes(): boolean {
    this.showAllPodNotes = !this.showAllPodNotes;
    for (const p of this.podNotes) {
      p.ring.visible = this.showAllPodNotes;
    }
    return this.showAllPodNotes;
  }

  public applyPersonalPodChoiceTone(tone: DialogueTone): void {
    this.personalPodChoiceMade = true;
    this.enqueueDialogue(VAULT_PERSONAL_POD_RESPONSE_LINES[tone]);
  }

  public getRoomCheckpointSpawn(id: string): THREE.Vector3 {
    const map: Record<string, [number, number, number]> = {
      mission7_part_b_entry: [-21, -11.75, -162],
      mission7_part_b_cleaners: [-21, -11.75, -195],
      mission7_part_b_archive: [-21, -19.75, -246],
      mission7_part_b_gallery: [-21, -18.55, -261],
      mission7_part_b_atrium: [-21, -33.75, -296],
      mission7_part_b_sub30: [-21, -33.75, -316],
    };
    const p = map[id] ?? [-21, -11.75, -162];
    return new THREE.Vector3(VAULT_ORIGIN.x + p[0], VAULT_ORIGIN.y + p[1], VAULT_ORIGIN.z + p[2]);
  }

  private calmRosa(silent = false): void {
    if (this.rosaCalmed) return;
    this.rosaCalmed = true;
    this.rosaHurt = false;
    this.rosaStatus = 'following';
    this.rosaTerminalRevealed = true;
    if (this.rosaBody) {
      this.rosaBody.position.y = 0;
      this.rosaBody.rotation.x = 0;
    }
    if (this.rosaEyeMat) this.rosaEyeMat.color.setHex(0x86efac);
    if (this.rosaTerminalLog && !this.rosaTerminalLog.collected) {
      (this.rosaTerminalLog.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.8;
      this.rosaTerminalLog.glowSprite.material.opacity = 0.85;
    }
    this.audio.playCalmChime();
    this.rosaToast = VAULT_ROSA_FOLLOW_TEXT;
    this.rosaToastTimer = 5.0;
    if (!silent) {
      this.enqueueDialogue(VAULT_ROSA_CALMED_LINES);
      this.callbacks.onDiscardCalmed('wanderer', BALANCE.vaultPartB.rosa.calmKindlingReward, this.discardsCalmed + 1, false);
    }
    this.discardsCalmed++;
    this.callbacks.onRosaStateChange?.({ calmed: true, hurt: false, resolved: true, terminalRevealed: true });
  }

  public emitNoise(worldPos: THREE.Vector3, level: number): void {
    this.noiseLevel = Math.max(this.noiseLevel, Math.min(100, level));
    this.callbacks.onNoiseEmitted(this.noiseLevel);
    const local = worldPos.clone().sub(VAULT_ORIGIN);
    for (const d of this.discards) {
      d.hearNoise(local, level);
    }
    if (level >= 70) {
      this.audio.playNoisePing(level / 100);
    }
  }

  public handlePinpointHit(worldPoint: THREE.Vector3): boolean {
    for (const door of this.doors) {
      if (door.open || door.lockType !== 'pinpoint_keypad') continue;
      if (door.worldTriggerPos.distanceTo(worldPoint) <= 2.4) {
        this.openDoor(door);
        return true;
      }
    }
    return false;
  }

  public handleSparkBurstHit(worldPoint: THREE.Vector3): boolean {
    for (const sw of this.sparkSwitches) {
      if (sw.lit) continue;
      const wp = sw.mesh.position.clone().add(VAULT_ORIGIN);
      if (wp.distanceTo(worldPoint) <= 2.6) {
        sw.lit = true;
        (sw.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
        const door = this.doors.find((d) => d.id === sw.doorId);
        if (door && !door.open) {
          door.switchesLit = (door.switchesLit ?? 0) + 1;
          if (door.switchesLit >= (door.switchesRequired ?? 1)) {
            this.openDoor(door);
          }
        }
        return true;
      }
    }
    return false;
  }

  public tryBreakWeakWall(worldPoint: THREE.Vector3, radius = 3.2): boolean {
    let broke = false;
    if (!this.weakWallBroken && this.weakWallMesh && this.weakWallColliderId) {
      const wp = this.weakWallMesh.position.clone().add(VAULT_ORIGIN);
      if (wp.distanceTo(worldPoint) <= radius + 2.8) {
        this.breakWeakWall();
        broke = true;
      }
    }
    if (!this.weakWall21Broken && this.weakWall21Mesh && this.weakWall21ColliderId) {
      const wp = this.weakWall21Mesh.position.clone().add(VAULT_ORIGIN);
      if (wp.distanceTo(worldPoint) <= radius + 2.8) {
        this.breakWeakWall21();
        broke = true;
      }
    }
    return broke;
  }

  private breakWeakWall(): void {
    if (this.weakWallBroken || !this.weakWallMesh || !this.weakWallColliderId) return;
    this.weakWallBroken = true;
    this.weakWallMesh.visible = false;
    this.collision.removeBox(this.weakWallColliderId);
    this.emitNoise(this.weakWallMesh.position.clone().add(VAULT_ORIGIN), BALANCE.vault.noise.breakWall);
    this.audio.playPowerCutThud();
  }

  private breakWeakWall21(): void {
    if (this.weakWall21Broken || !this.weakWall21Mesh || !this.weakWall21ColliderId) return;
    this.weakWall21Broken = true;
    this.weakWall21Mesh.visible = false;
    this.collision.removeBox(this.weakWall21ColliderId);
    this.emitNoise(this.weakWall21Mesh.position.clone().add(VAULT_ORIGIN), BALANCE.vault.noise.breakWall);
    this.audio.playPowerCutThud();
  }

  private openDoor(door: VaultDoor): void {
    door.open = true;
    this.collision.removeBox(door.colliderId);
    if (door.id === 'sub30_twin_doors') {
      this.sub30TwinOpen = true;
      if (this.sub30TwinDoors[0]) this.sub30TwinDoors[0].position.x = -25.8;
      if (this.sub30TwinDoors[1]) this.sub30TwinDoors[1].position.x = -16.2;
      return;
    }
    door.mesh.position.y = door.closedY + door.openOffsetY;
    if (door.id === 'cp_door') {
      this.markCheckpoint('mission7_part_a_checkpoint', new THREE.Vector3(0, 0.25, -21));
    }
    if (door.id === 'archive_gallery_door') {
      this.archivePylonsLit = BALANCE.vaultPartB.archive.pylonsRequired;
    }
  }

  public hitDiscardsNear(worldPos: THREE.Vector3, radius: number, damage: number, isHeavyOrDive: boolean): boolean {
    const local = worldPos.clone().sub(VAULT_ORIGIN);
    // Mission 7 Part C: Hollow calming fight — regular attacks bounce off!
    if (this.partCActive && this.currentRoom.id === 'r_hollow_chamber' && this.hollowPhase !== 'calmed' && this.hollowPhase !== 'safe') {
      if (this.hollowPhase === 'phase3') return false;
      const distH = this.hollowVisuals.hollowGroup.position.distanceTo(local);
      if (distH <= radius + 3.0) {
        if (this.hollowWallStunTimer > 0 && isHeavyOrDive) {
          const nextPlate = (['shoulder', 'back', 'arm'] as const).find((p) => !this.hollowPlatesBroken[p]);
          if (nextPlate) {
            this.breakHollowPlate(nextPlate);
            return true;
          }
        }
        this.hollowVisuals.triggerBounceFlash();
        if (!this.hollowBounceHintShown) {
          this.hollowBounceHintShown = true;
          this.hollowHintToast = HOLLOW_BOUNCE_HINT;
          this.hollowHintTimer = BALANCE.vaultPartC.hollow.bounceHintSec;
        }
        return false;
      }
    }
    // Protect Rosa from stray attacks: show message & trigger checkpoint restart
    if (this.rosaGroup && this.rosaStatus === 'waiting' && this.rosaStrayHitCooldown <= 0) {
      if (this.rosaPos.distanceTo(local) <= radius + 1.4) {
        this.rosaStrayHitCooldown = 3.0;
        this.rosaToast = VAULT_ROSA_STRAY_HIT_TEXT;
        this.rosaToastTimer = 3.5;
        this.callbacks.onRosaStrayHit?.();
        return false;
      }
    }
    let hitAny = false;
    for (const d of this.discards) {
      if (!d.isActiveHostile()) continue;
      if (d.position.distanceTo(local) <= radius + 1.0) {
        hitAny = true;
        const res = d.applyDamage(damage, isHeavyOrDive);
        if (res.knockedOut) {
          this.discardsKnockedOut++;
          this.callbacks.onDiscardKnockedOut(d.kind, this.discardsKnockedOut);
        }
      }
    }
    if (hitAny) this.emitNoise(worldPos, BALANCE.vault.noise.combat);
    return hitAny;
  }

  public tryEmberLinkCalm(worldOrigin: THREE.Vector3, worldForward: THREE.Vector3): boolean {
    const localOrigin = worldOrigin.clone().sub(VAULT_ORIGIN);
    if (this.rosaStatus === 'waiting' && this.rosaPos.distanceTo(localOrigin) <= BALANCE.vault.calming.emberLinkRangeMeters) {
      this.calmRosa(false);
      return true;
    }
    let best: VaultDiscardEntity | null = null;
    let bestDist: number = BALANCE.vault.calming.emberLinkRangeMeters;
    for (const d of this.discards) {
      if (!d.isActiveHostile()) continue;
      const toD = d.position.clone().sub(localOrigin);
      const dist = toD.length();
      if (dist > bestDist) continue;
      toD.normalize();
      if (toD.dot(worldForward) < 0.45) continue;
      bestDist = dist;
      best = d;
    }
    if (!best) return false;
    this.performCalm(best);
    return true;
  }

  public tryPuppetFireOnDiscard(worldOrigin: THREE.Vector3): boolean {
    const localOrigin = worldOrigin.clone().sub(VAULT_ORIGIN);
    for (const d of this.discards) {
      if (!d.isActiveHostile()) continue;
      if (d.position.distanceTo(localOrigin) <= 18) {
        const firstTry = d.applyPuppetControl(6.0);
        if (firstTry) {
          this.enqueueDialogue([VAULT_PUPPET_FIRE_LINE]);
        }
        return true;
      }
    }
    return false;
  }

  private performCalm(d: VaultDiscardEntity): void {
    if (!d.calm()) return;
    this.discardsCalmed++;
    this.audio.playCalmChime();
    const isFirst = !this.calmedFirstDiscard;
    if (isFirst) {
      this.calmedFirstDiscard = true;
      this.enqueueDialogue([VAULT_FIRST_CALM_HALE_LINE]);
    }
    this.callbacks.onDiscardCalmed(d.kind, d.calmRewardKindling, this.discardsCalmed, isFirst);
  }

  public calmAllInCurrentRoom(): void {
    for (const d of this.discards) {
      if (d.roomId === this.currentRoom.id && d.isActiveHostile()) {
        this.performCalm(d);
      }
    }
  }

  public knockOutAllInCurrentRoom(): void {
    for (const d of this.discards) {
      if (d.roomId === this.currentRoom.id && d.isActiveHostile()) {
        if (d.knockOut()) {
          this.discardsKnockedOut++;
          this.callbacks.onDiscardKnockedOut(d.kind, this.discardsKnockedOut);
        }
      }
    }
  }

  public getNearestPrompt(playerWorldPos: THREE.Vector3): string | null {
    const local = playerWorldPos.clone().sub(VAULT_ORIGIN);
    if (this.endingState !== 'none' || this.partBCardState !== 'none' || this.finalLogPlaying) return null;

    for (const l of this.logs) {
      if (l.def.id === 'genesis_log_12') continue;
      if (!l.collected && l.localPos.distanceTo(local) <= 2.6) {
        if (l.def.id === 'genesis_log_11' && !this.rosaTerminalRevealed) continue;
        return `[E] Play ${l.def.code} · ${l.def.title}`;
      }
    }
    // Pod notes in Discard Archive (-26)
    for (const p of this.podNotes) {
      if (p.localPos.distanceTo(local) <= BALANCE.vaultPartB.archive.podInteractRangeMeters) {
        return `[E] Read Pod ${p.def.subjectCode}`;
      }
    }
    // Personal Pod: SUBJECT 07: PRIMARY
    const pp = BALANCE.vaultPartB.archive.personalPodPos;
    if (this.currentRoom.id === 'r_discard_archive' && !this.personalPodChoiceMade && local.distanceTo(new THREE.Vector3(pp.x, pp.y + 1.0, pp.z)) <= 3.6) {
      return '[E] Inspect SUBJECT 07: PRIMARY';
    }
    // Rosa calm prompt
    if (this.rosaStatus === 'waiting' && this.rosaPos.distanceTo(local) <= BALANCE.vaultPartB.rosa.calmPromptRangeMeters) {
      return this.flashlightOn
        ? '[Hold E 3s] Soothe Rosa · or crouch with Light OFF'
        : '[Crouch quietly] or [Hold E 3s] Soothe Rosa';
    }
    // Sublevel -30 sealed round door
    if (this.currentRoom.id === 'r_sub30_sign' && !this.sub30DoorOpenedSlightly && local.distanceTo(new THREE.Vector3(-21, -33.2, BALANCE.vaultPartB.sub30.roundDoorZ)) <= BALANCE.vaultPartB.sub30.doorInteractRangeMeters) {
      return '[E] Place hand on sealed round door';
    }
    for (const door of this.doors) {
      if (door.open) continue;
      if (door.lockType === 'shortcut' && door.worldTriggerPos.distanceTo(playerWorldPos) <= 3.6) {
        return local.z < BALANCE.vaultPartB.shortcutDoorZ
          ? '[E] Unlatch Shortcut Door'
          : VAULT_SHORTCUT_LOCKED;
      }
      if (door.lockType === 'tear_open' && door.worldTriggerPos.distanceTo(playerWorldPos) <= 3.6) {
        return '[E] Tear Open Sealed Blast Door';
      }
      if (door.lockType === 'pinpoint_keypad' && door.worldTriggerPos.distanceTo(playerWorldPos) <= 4.2) {
        return '[Z] Shoot Keypad with Sungaze Pinpoint';
      }
      if (door.lockType === 'spark_switch' && door.worldTriggerPos.distanceTo(playerWorldPos) <= 7.5) {
        return `[R] Spark Burst switches (${door.switchesLit ?? 0}/${door.switchesRequired ?? 2})`;
      }
    }
    if (this.heldThrowable) {
      return '[LMB] Toss Distraction Object';
    }
    for (const t of this.throwables) {
      if (t.settled && t.localPos.distanceTo(local) <= 2.4) {
        return `[E] Pick up ${t.kind}`;
      }
    }
    for (const d of this.discards) {
      if (d.canBeSoothedSlowly() && d.position.distanceTo(local) <= BALANCE.vault.calming.sootheRangeMeters) {
        return `[Hold E 3s] Soothe ${d.kind.toUpperCase()}`;
      }
    }
    if (this.currentRoom.id === 'r_scratched16' && local.distanceTo(new THREE.Vector3(2.0, -11.5, -98.2)) <= 3.8) {
      return this.sealedDoorsUnlocked
        ? '[E] Enter Arena Quarter Service Tunnel'
        : 'ARENA QUARTER SERVICE · SEALED FROM THIS SIDE';
    }
    if (this.currentRoom.id === 'r_hollow_chamber') {
      if (this.hollowPhase === 'phase3' && local.distanceTo(this.hollowVisuals.hollowGroup.position) <= BALANCE.vaultPartC.hollow.reachInteractRangeMeters) {
        return HOLLOW_HOLD_E_PROMPT;
      }
      if ((this.hollowPhase === 'calmed' || this.hollowPhase === 'safe') && local.distanceTo(this.hollowVisuals.hollowGroup.position) <= 5.2) {
        return HOLLOW_POST_MISSION_PROMPT;
      }
    }
    if (this.currentRoom.id === 'r_ascent_shaft' && local.distanceTo(new THREE.Vector3(-21, -33.5, -396)) <= 4.8) {
      if (this.ascentActive) return null;
      return this.sealedDoorsUnlocked || this.hollowCalmed || this.postMissionSafe
        ? '[E] Ascend Elevator → CAMPUS ANNEX ROOF (y=32m)'
        : 'ASCENT SHAFT · OFFLINE';
    }
    if (this.currentRoom.id === 'r_sub20' && !this.partBActive && local.distanceTo(new THREE.Vector3(-21, -11.5, -160)) <= 4.5) {
      return '[E] Descend Elevator (Sublevel -20)';
    }
    return null;
  }

  public handleInteractPress(playerWorldPos: THREE.Vector3): boolean {
    if (this.endingState !== 'none' || this.partBCardState !== 'none' || this.finalLogPlaying) return false;
    const local = playerWorldPos.clone().sub(VAULT_ORIGIN);

    // 1. Audio Logs (#1-#11; #12 plays automatically in control gallery)
    for (const l of this.logs) {
      if (l.def.id === 'genesis_log_12') continue;
      if (l.def.id === 'genesis_log_11' && !this.rosaTerminalRevealed) continue;
      if (!l.collected && l.localPos.distanceTo(local) <= 2.8) {
        l.collected = true;
        this.totalLogsFound++;
        if (VAULT_PART_B_AUDIO_LOGS.some((b) => b.id === l.def.id)) {
          this.partBLogsFound++;
        }
        l.glowSprite.visible = false;
        (l.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
        this.activeLogSubtitle = { code: l.def.code, speaker: 'GENESIS', text: l.def.body, timer: 8.5 };
        if (l.def.haleReaction && !this.partBActive && this.currentRoom.sublevel > -20) {
          this.enqueueDialogue([{ id: `${l.def.id}_hale`, speaker: 'HALE', mode: 'comms', commsDurationSec: 4.8, text: l.def.haleReaction }]);
        }
        this.callbacks.onLogCollected(l.def);
        return true;
      }
    }

    // 1b. Pod Notes (-26)
    for (const p of this.podNotes) {
      if (p.localPos.distanceTo(local) <= BALANCE.vaultPartB.archive.podInteractRangeMeters + 0.4) {
        this.audio.playPodNoteBeep();
        this.activePodNote = {
          subjectCode: p.def.subjectCode,
          status: p.def.status,
          note: p.def.note,
          timer: 6.5,
        };
        this.callbacks.onPodInspected?.(p.def.id);
        return true;
      }
    }

    // 1c. Personal Pod SUBJECT 07: PRIMARY
    const pp = BALANCE.vaultPartB.archive.personalPodPos;
    if (this.currentRoom.id === 'r_discard_archive' && !this.personalPodChoiceMade && local.distanceTo(new THREE.Vector3(pp.x, pp.y + 1.0, pp.z)) <= 3.8) {
      this.callbacks.onPersonalPodChoiceStart?.();
      return true;
    }

    // 1d. Sublevel -30 round steel door ending
    if (this.currentRoom.id === 'r_sub30_sign' && !this.sub30DoorOpenedSlightly && local.distanceTo(new THREE.Vector3(-21, -33.2, BALANCE.vaultPartB.sub30.roundDoorZ)) <= BALANCE.vaultPartB.sub30.doorInteractRangeMeters) {
      this.sub30DoorOpenedSlightly = true;
      this.audio.playHeavyBreathing();
      this.audio.playDoorCrack();
      this.foreShadowBanner = VAULT_SUB30_DOOR_CAPTION;
      this.foreShadowTimer = 3.2;
      this.partBCardState = 'sub30';
      this.partBCardTimer = BALANCE.vaultPartB.sublevel30CardSec;
      return true;
    }

    // 2. Doors (tear_open & far-side shortcut)
    for (const door of this.doors) {
      if (door.open) continue;
      if (door.lockType === 'tear_open' && door.worldTriggerPos.distanceTo(playerWorldPos) <= 3.8) {
        this.openDoor(door);
        this.emitNoise(door.worldTriggerPos, BALANCE.vault.noise.breakWall);
        return true;
      }
      if (door.lockType === 'shortcut' && door.worldTriggerPos.distanceTo(playerWorldPos) <= 3.8) {
        if (local.z < BALANCE.vaultPartB.shortcutDoorZ) {
          this.openDoor(door);
          this.rosaToast = VAULT_SHORTCUT_OPENED;
          this.rosaToastTimer = 3.0;
          return true;
        }
        this.rosaToast = VAULT_SHORTCUT_LOCKED;
        this.rosaToastTimer = 2.6;
        return true;
      }
    }

    // 3. Pick up throwable
    if (!this.heldThrowable) {
      for (const t of this.throwables) {
        if (t.settled && t.localPos.distanceTo(local) <= 2.6) {
          this.heldThrowable = t;
          t.settled = false;
          t.mesh.visible = false;
          return true;
        }
      }
    }

    // 4. Arena Quarter Service Tunnel Door (-16)
    if (
      this.currentRoom.id === 'r_scratched16' &&
      this.sealedDoorsUnlocked &&
      local.distanceTo(new THREE.Vector3(2.0, -11.5, -98.2)) <= 4.2
    ) {
      this.callbacks.onEnterArenaTunnel?.();
      return true;
    }

    // 5. Ascent Shaft → Campus Annex Roof (-30)
    if (
      this.currentRoom.id === 'r_ascent_shaft' &&
      (this.sealedDoorsUnlocked || this.hollowCalmed || this.postMissionSafe) &&
      local.distanceTo(new THREE.Vector3(-21, -33.5, -396)) <= 5.2
    ) {
      if (this.partCActive && !this.postMissionSafe) {
        this.startAscentRide();
      } else {
        this.callbacks.onAscendToCampusRoof?.();
      }
      return true;
    }

    // 6. Sublevel -20 Elevator -> seamlessly continues into Part B (unlocks bulkhead, kills comms!)
    if (this.currentRoom.id === 'r_sub20' && !this.partBActive && local.distanceTo(new THREE.Vector3(-21, -11.5, -160)) <= 4.8) {
      this.startElevatorEnding();
      return true;
    }

    return false;
  }

  public throwHeldDistraction(playerWorldPos: THREE.Vector3, forwardDir: THREE.Vector3): boolean {
    if (!this.heldThrowable) return false;
    const t = this.heldThrowable;
    this.heldThrowable = null;
    t.mesh.visible = true;
    t.localPos.copy(playerWorldPos).sub(VAULT_ORIGIN).add(new THREE.Vector3(0, 1.3, 0));
    t.vel.copy(forwardDir).multiplyScalar(14).add(new THREE.Vector3(0, 3.2, 0));
    t.thrown = true;
    t.settled = false;
    return true;
  }

  public applyObservationChoiceTone(tone: DialogueTone): void {
    this.observationChoiceMade = true;
    this.enqueueDialogue(VAULT_OBSERVATION_RESPONSE_LINES[tone]);
  }

  private startElevatorEnding(): void {
    this.endingState = 'blackout';
    this.endingTimer = BALANCE.vault.elevatorEndingBlackoutSec;
    this.audio.playPowerCutThud();
    if (this.endingShadowMesh) this.endingShadowMesh.visible = true;
    this.markCheckpoint('mission7_part_a_sub20', new THREE.Vector3(-21, -11.75, -155));
    this.enqueueDialogue([
      {
        id: 'm7a_sub20_end',
        speaker: 'HALE',
        mode: 'comms',
        commsDurationSec: 4.5,
        text: "Phonix... can you hear... below -20... I can't...",
      },
    ]);
  }

  public update(
    dt: number,
    playerWorldPos: THREE.Vector3,
    playerForward: THREE.Vector3,
    isCrouching: boolean,
    isMoving: boolean,
    isSprinting: boolean,
    holdInteractDown: boolean,
    heatSightOn: boolean,
  ): void {
    this.elapsed += dt;
    const localPlayer = playerWorldPos.clone().sub(VAULT_ORIGIN);

    // Update active room
    for (const r of this.rooms) {
      if (
        localPlayer.x >= r.minX &&
        localPlayer.x <= r.maxX &&
        localPlayer.z >= r.minZ &&
        localPlayer.z <= r.maxZ
      ) {
        if (this.currentRoom.id !== r.id) {
          this.currentRoom = r;
          if (r.id === 'r_atrium') {
            this.markCheckpoint('mission7_part_a_atrium', new THREE.Vector3(21, -11.75, -66));
            if (!this.atriumHintShown && !this.partBActive) {
              this.atriumHintShown = true;
              this.enqueueDialogue([{ id: 'm7a_atrium_flight', speaker: 'HALE', mode: 'comms', commsDurationSec: 4.5, text: "Open shaft ahead. You've got clearance to fly here—watch the lower power conduits." }]);
            }
          } else if (r.id === 'r_cleaners_wing') {
            this.partBActive = true;
            this.markCheckpoint('mission7_part_b_cleaners', new THREE.Vector3(-21, -11.75, -195));
          } else if (r.id === 'r_discard_archive') {
            this.partBActive = true;
            this.markCheckpoint('mission7_part_b_archive', new THREE.Vector3(-21, -19.75, -246));
          } else if (r.id === 'r_lower_atrium') {
            this.partBActive = true;
            this.markCheckpoint('mission7_part_b_atrium', new THREE.Vector3(-21, -33.75, -296));
          } else if (r.id === 'r_sub30_sign') {
            this.partBActive = true;
            this.markCheckpoint('mission7_part_b_sub30', new THREE.Vector3(-21, -33.75, -316));
          } else if (r.id === 'r_hollow_chamber') {
            this.partBActive = true;
            if (!this.postMissionSafe && !this.partCActive) {
              this.startPartCDirect('chamber');
            }
          }
        }
        break;
      }
    }

    // Flashlight tracks PHONIX's chest & forward direction
    this.flashlight.position.copy(playerWorldPos).add(new THREE.Vector3(0, 1.35, 0));
    this.flashlightTarget.position.copy(this.flashlight.position).addScaledVector(playerForward, 12);
    this.flashlight.intensity = this.endingState === 'blackout' || this.finalLogPlaying ? 0.8 : this.flashlightOn ? BALANCE.vault.flashlight.intensity : 0;

    // Reassign 2 pooled room lights to current room (dim dramatically during Final Log!)
    const r = this.currentRoom;
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;
    const blackout = this.endingState === 'blackout';
    const isWarmChamber =
      this.currentRoom.id === 'r_hollow_chamber' &&
      (this.touchCutsceneActive || this.hollowPhase === 'calmed' || this.hollowPhase === 'safe');
    const isAscent = this.ascentActive;
    const warmLerp = isAscent ? this.ascentProgress : isWarmChamber ? 1 : this.hollowPhase === 'phase3' ? 0.45 : 0;
    this.hemiLight.intensity = this.finalLogPlaying
      ? BALANCE.vaultPartB.finalLog.hemiDimIntensity
      : 0.28 + warmLerp * 0.42;
    this.pooledLights[0].position.set(cx, r.ceilingY - 0.5, cz);
    this.pooledLights[0].color.setHex(
      isWarmChamber || isAscent ? 0xfde68a : (r.lightHex ?? 0x94a3b8),
    );
    this.pooledLights[0].intensity = blackout
      ? 0
      : this.finalLogPlaying
        ? BALANCE.vaultPartB.finalLog.dimLightIntensity * 14
        : r.isAtrium
          ? 22 + warmLerp * 14
          : r.decayed
            ? 11
            : 16;
    this.pooledLights[1].position.set(cx, r.floorY + 2.0, cz - Math.min(6, (r.maxZ - r.minZ) * 0.28));
    this.pooledLights[1].color.setHex(isWarmChamber || isAscent ? 0xfbbf24 : r.decayed ? 0xf59e0b : 0xdbeafe);
    this.pooledLights[1].intensity = blackout || this.finalLogPlaying ? 0 : 7 + warmLerp * 10;

    // Flicker strips
    for (const s of this.flickerStrips) {
      const f = Math.sin(this.elapsed * 9.0 + s.phase) * Math.sin(this.elapsed * 23.0 + s.phase * 1.4);
      const b = blackout ? 0.04 : f > 0.72 ? 0.18 : s.base;
      s.mat.color.setScalar(b);
    }

    // Heat Sight reveals Arena scratches sharply
    for (const sc of this.scratchMeshes) {
      (sc.material as THREE.MeshBasicMaterial).opacity = heatSightOn ? 0.96 : 0.14;
    }

    // Player noise level update
    const targetNoise = isCrouching
      ? BALANCE.vault.noise.crouch
      : isMoving
        ? isSprinting
          ? BALANCE.vault.noise.sprint
          : BALANCE.vault.noise.walk
        : 0;
    if (targetNoise > this.noiseLevel) {
      this.noiseLevel = targetNoise;
    } else {
      this.noiseLevel = Math.max(targetNoise, this.noiseLevel - BALANCE.vault.noise.decayPerSec * dt);
    }

    // Dialogue auto-advance
    if (this.dialogueQueue.length > 0 && this.dialogueQueue[0].mode === 'comms') {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.advanceDialogue();
    }

    // Subtitles & banners timers
    if (this.activeLogSubtitle) {
      this.activeLogSubtitle.timer -= dt;
      if (this.activeLogSubtitle.timer <= 0) this.activeLogSubtitle = null;
    }
    if (this.foreShadowTimer > 0) {
      this.foreShadowTimer = Math.max(0, this.foreShadowTimer - dt);
      if (this.foreShadowTimer <= 0) this.foreShadowBanner = null;
    }
    if (this.lowCeilingTimer > 0) {
      this.lowCeilingTimer = Math.max(0, this.lowCeilingTimer - dt);
      if (this.lowCeilingTimer <= 0) this.lowCeilingToast = null;
    }
    if (this.introPlaying) {
      this.introTimer -= dt;
      if (this.introTimer <= 0) this.introPlaying = false;
    }

    // Story triggers
    if (!this.firstEncounterTriggered && this.currentRoom.id === 'r_corridor12' && localPlayer.z < -24) {
      this.firstEncounterTriggered = true;
      this.enqueueDialogue(VAULT_FIRST_ENCOUNTER_LINES);
    }
    if (!this.stealthHintShown && this.currentRoom.id === 'r_teach_east') {
      this.stealthHintShown = true;
      this.enqueueDialogue([VAULT_STEALTH_HINT_LINE]);
    }
    if (!this.observationTriggered && this.currentRoom.id === 'r_observation' && localPlayer.z < -53) {
      this.observationTriggered = true;
      this.callbacks.onFlagTriggered('sawD12Drawing');
      this.enqueueDialogue(VAULT_OBSERVATION_INTRO_LINES, () => {
        this.callbacks.onObservationChoiceStart();
      });
    }
    if (!this.frostedHandTriggered && this.currentRoom.id === 'r_decayed15' && localPlayer.z < -100) {
      this.frostedHandTriggered = true;
      this.audio.playFrostedHandDrag();
      this.foreShadowBanner = VAULT_FROSTED_HAND_CAPTION;
      this.foreShadowTimer = 5.0;
      this.callbacks.onFlagTriggered('sawFrostedHand');
    }
    if (!this.arenaScratchesTriggered && this.currentRoom.id === 'r_scratched16' && heatSightOn && localPlayer.x > -4 && localPlayer.x < 8) {
      this.arenaScratchesTriggered = true;
      this.foreShadowBanner = VAULT_ARENA_SCRATCH_CAPTION;
      this.foreShadowTimer = 5.5;
      this.callbacks.onFlagTriggered('sawArenaScratches');
    }
    if (!this.d00CradleTriggered && this.currentRoom.id === 'r_cold18' && localPlayer.x < -38) {
      this.d00CradleTriggered = true;
      this.foreShadowBanner = VAULT_D00_CRADLE_CAPTION;
      this.foreShadowTimer = 5.5;
      this.callbacks.onFlagTriggered('sawD00Cradle');
    }

    // Flooded server room (-17) electrical hazard timer
    const hz = BALANCE.vault.floodedHazard;
    this.hazardTimer = (this.hazardTimer + dt) % hz.cycleSec;
    this.hazardActive = this.hazardTimer < hz.activeSec;
    for (const arc of this.hazardArcs) {
      arc.visible = this.hazardActive && this.currentRoom.id === 'r_flooded17';
    }
    if (this.hazardActive && this.currentRoom.id === 'r_flooded17' && localPlayer.y <= -11.5) {
      this.callbacks.onDamagePlayer(hz.damagePerSec * dt, 'electrical_water');
    }

    // Update throwables
    for (const t of this.throwables) {
      if (!t.thrown) continue;
      t.vel.y -= 18 * dt;
      t.localPos.addScaledVector(t.vel, dt);
      const floorY = t.localPos.z < -60 ? -12 : 0;
      if (t.localPos.y <= floorY + 0.16) {
        t.localPos.y = floorY + 0.16;
        t.thrown = false;
        t.settled = true;
        t.vel.set(0, 0, 0);
        this.emitNoise(t.localPos.clone().add(VAULT_ORIGIN), BALANCE.vault.noise.throwableImpact);
      }
      t.mesh.position.copy(t.localPos);
    }

    // Part B UI timers
    if (this.activePodNote) {
      this.activePodNote.timer -= dt;
      if (this.activePodNote.timer <= 0) this.activePodNote = null;
    }
    if (this.rosaToastTimer > 0) {
      this.rosaToastTimer = Math.max(0, this.rosaToastTimer - dt);
      if (this.rosaToastTimer <= 0) this.rosaToast = null;
    }
    if (this.rosaStrayHitCooldown > 0) {
      this.rosaStrayHitCooldown = Math.max(0, this.rosaStrayHitCooldown - dt);
    }

    // Track archive pylons lit
    this.archivePylonsLit = this.sparkSwitches.filter((s) => s.doorId === 'archive_gallery_door' && s.lit).length;

    // Trigger Archive control gallery checkpoint & Final Log (#12) cutscene when gallery unlocked and entered
    if (this.currentRoom.id === 'r_discard_archive' && this.archivePylonsLit >= BALANCE.vaultPartB.archive.pylonsRequired) {
      const gc = BALANCE.vaultPartB.archive.galleryCenterPos;
      if (localPlayer.distanceTo(new THREE.Vector3(gc.x, gc.y, gc.z)) <= 6.2) {
        this.markCheckpoint('mission7_part_b_gallery', new THREE.Vector3(-21, -18.55, -261));
        if (!this.finalLogTriggered) {
          this.playFinalLogNow();
        }
      }
    }

    // Final Log (#12) cutscene progression
    if (this.finalLogPlaying) {
      this.finalLogStepTimer -= dt;
      if (this.finalLogStepTimer <= 0) {
        this.finalLogStepIndex++;
        if (this.finalLogStepIndex >= VAULT_FINAL_LOG_SCRIPT.length) {
          this.finalLogPlaying = false;
          this.vesselRevealed = true;
          this.callbacks.onFinalLogComplete?.();
        } else {
          this.finalLogStepTimer = VAULT_FINAL_LOG_SCRIPT[this.finalLogStepIndex].durationSec;
        }
      }
    }

    // Sublevel -30 handprint & heavy breathing ambience
    if (this.currentRoom.id === 'r_sub30_sign') {
      if (!this.sub30HandTriggered && localPlayer.z <= BALANCE.vaultPartB.sub30.handprintTriggerZ) {
        this.sub30HandTriggered = true;
        this.audio.playFrostedHandDrag();
        this.foreShadowBanner = VAULT_SUB30_HANDPRINT_CAPTION;
        this.foreShadowTimer = 5.0;
      }
      if (this.sub30DoorPivot) {
        const targetAng = this.sub30DoorOpenedSlightly ? BALANCE.vaultPartB.sub30.doorCrackAngleRad : 0;
        this.sub30DoorPivot.rotation.y = THREE.MathUtils.lerp(this.sub30DoorPivot.rotation.y, targetAng, dt * 2.2);
      }
      this.sub30BreathingTimer -= dt;
      if (this.sub30BreathingTimer <= 0 && localPlayer.z <= -326) {
        this.sub30BreathingTimer = 5.5 + BALANCE.vaultPartB.sub30.breathingPauseSec;
        this.audio.playHeavyBreathing();
      }
    }

    // Rosa (D-03) encounter behavior
    if (this.rosaGroup && this.currentRoom.id === 'r_cleaners_wing') {
      const rDist = this.rosaPos.distanceTo(localPlayer);
      if (this.rosaStatus === 'waiting') {
        this.rosaHumTimer -= dt;
        if (this.rosaHumTimer <= 0 && rDist <= BALANCE.vaultPartB.rosa.humHearRadiusMeters) {
          this.rosaHumTimer = BALANCE.vaultPartB.rosa.humIntervalSec;
          this.audio.playRosaHum(1 - rDist / BALANCE.vaultPartB.rosa.humHearRadiusMeters);
          this.callbacks.onRosaStateChange?.({ harborLullabyHeard: true });
        }
        // Calm by crouching/sitting quietly nearby with flashlight OFF
        if (isCrouching && !this.flashlightOn && rDist <= BALANCE.vaultPartB.rosa.crouchCalmRangeMeters) {
          this.rosaCrouchCalmTimer += dt;
          if (this.rosaCrouchCalmTimer >= BALANCE.vaultPartB.rosa.crouchCalmDurationSec) {
            this.calmRosa(false);
            this.rosaCrouchCalmTimer = 0;
          }
        } else {
          this.rosaCrouchCalmTimer = Math.max(0, this.rosaCrouchCalmTimer - dt * 0.5);
        }
      } else if (this.rosaStatus === 'following') {
        const lift = BALANCE.vaultPartB.rosa.liftWaitPos;
        const distToLift = Math.hypot(this.rosaPos.x - lift.x, this.rosaPos.z - lift.z);
        if (distToLift < 1.8) {
          this.rosaStatus = 'at_lift';
        } else if (rDist > BALANCE.vaultPartB.rosa.followStopDist) {
          const toTarget = new THREE.Vector3(
            (localPlayer.x + lift.x) * 0.5 - this.rosaPos.x,
            0,
            Math.min(localPlayer.z, this.rosaPos.z) - this.rosaPos.z,
          );
          if (toTarget.lengthSq() > 0.05) {
            toTarget.normalize();
            this.rosaPos.addScaledVector(toTarget, BALANCE.vaultPartB.rosa.followSpeed * dt);
            this.rosaGroup.position.copy(this.rosaPos);
            this.rosaGroup.rotation.y = Math.atan2(toTarget.x, toTarget.z);
          }
        }
      } else if (this.rosaStatus === 'knocked_out') {
        this.rosaKoWakeTimer -= dt;
        if (this.rosaKoWakeTimer <= 0) {
          this.rosaStatus = 'waiting';
          this.rosaPos.set(BALANCE.vaultPartB.rosa.shrinePos.x, BALANCE.vaultPartB.rosa.shrinePos.y, BALANCE.vaultPartB.rosa.shrinePos.z);
          this.rosaGroup.position.copy(this.rosaPos);
          if (this.rosaBody) this.rosaBody.rotation.x = 0;
          this.rosaToast = VAULT_ROSA_WAKE_TEXT;
          this.rosaToastTimer = 4.0;
        }
      }
    }

    // Slow soothing interaction (hold E 3s near Rosa OR stunned/calmable Discard)
    if (holdInteractDown && this.endingState === 'none' && this.partBCardState === 'none' && !this.finalLogPlaying) {
      if (this.rosaStatus === 'waiting' && this.rosaPos.distanceTo(localPlayer) <= BALANCE.vaultPartB.rosa.calmPromptRangeMeters) {
        this.sootheProgress = Math.min(1, this.sootheProgress + dt / BALANCE.vaultPartB.rosa.sootheHoldSec);
        if (this.sootheProgress >= 1) {
          this.calmRosa(false);
          this.sootheProgress = 0;
        }
      } else {
        if (!this.sootheTarget || !this.sootheTarget.canBeSoothedSlowly() || this.sootheTarget.position.distanceTo(localPlayer) > BALANCE.vault.calming.sootheRangeMeters + 0.6) {
          this.sootheTarget =
            this.discards.find(
              (d) => d.canBeSoothedSlowly() && d.position.distanceTo(localPlayer) <= BALANCE.vault.calming.sootheRangeMeters,
            ) ?? null;
          this.sootheProgress = 0;
        }
        if (this.sootheTarget) {
          this.sootheProgress = Math.min(1, this.sootheProgress + dt / BALANCE.vault.calming.sootheHoldSec);
          if (this.sootheProgress >= 1) {
            this.performCalm(this.sootheTarget);
            this.sootheTarget = null;
            this.sootheProgress = 0;
          }
        }
      }
    } else {
      this.sootheTarget = null;
      this.sootheProgress = 0;
    }

    // Update Discards only within active neighborhood radius (Performance Rules!)
    const activeDist = BALANCE.vault.aiActiveRadiusMeters;
    const clampDiscard = (p: THREE.Vector3) => {
      p.x = Math.max(-49, Math.min(29, p.x));
      p.z = Math.max(-336, Math.min(6, p.z));
    };
    for (const d of this.discards) {
      const dist = d.position.distanceTo(localPlayer);
      d.root.visible = dist <= activeDist + 8;
      if (dist > activeDist) continue;
      d.update(
        dt,
        localPlayer,
        this.noiseLevel,
        heatSightOn,
        this.showDiscardDebug,
        this.discardAiEnabled,
        clampDiscard,
        (dmg) => this.callbacks.onDamagePlayer(dmg, d.kind),
        (pos) => {
          if (!this.weakWallBroken && Math.abs(pos.z - -135) < 2.2) {
            this.breakWeakWall();
          }
          if (!this.weakWall21Broken && Math.abs(pos.z - BALANCE.vaultPartB.corridorWeakWallZ) < 2.4) {
            this.breakWeakWall21();
          }
        },
      );
    }

    // Update procedural horror audio
    this.audio.update(dt, this.getDepthRatio(), this.getCommsStaticLevel());

    // Elevator Part A -> Part B handoff (replaces old TBC screen!)
    if (this.endingState === 'blackout') {
      if (this.endingShadowMesh) {
        this.endingShadowMesh.position.x = THREE.MathUtils.lerp(this.endingShadowMesh.position.x, -18.0, dt * 1.4);
      }
      this.endingTimer -= dt;
      if (this.endingTimer <= 0) {
        this.endingState = 'card';
        this.endingTimer = BALANCE.vaultPartB.sublevel20CardSec;
      }
    } else if (this.endingState === 'card') {
      this.endingTimer -= dt;
      if (this.endingTimer <= 0) {
        this.endingState = 'none';
        if (this.endingShadowMesh) this.endingShadowMesh.visible = false;
        this.callbacks.onElevatorEndingComplete();
        this.startPartBDirect(false);
      }
    }

    // Part B intro/outro cards — Sublevel -30 now opens round door directly into Hollow's Chamber (Part C)!
    if (this.partBCardState === 'sub20') {
      this.partBCardTimer -= dt;
      if (this.partBCardTimer <= 0) this.partBCardState = 'none';
    } else if (this.partBCardState === 'sub30') {
      this.partBCardTimer -= dt;
      if (this.partBCardTimer <= 0) {
        this.partBCardState = 'none';
        this.callbacks.onPartBEndingComplete?.();
        this.openSub30RoundDoorFully();
        this.startPartCDirect('chamber');
      }
    }

    // ─── Mission 7 Part C: Hollow's Chamber, The Touch & Ascent Shaft ───
    if (this.hollowHintTimer > 0) {
      this.hollowHintTimer = Math.max(0, this.hollowHintTimer - dt);
      if (this.hollowHintTimer <= 0) this.hollowHintToast = null;
    }
    if (this.hollowDamageCooldown > 0) {
      this.hollowDamageCooldown = Math.max(0, this.hollowDamageCooldown - dt);
    }
    const hcfg = BALANCE.vaultPartC.hollow;
    const damageScale = this.callbacks.getHollowDamageScale?.() ?? 1.0;

    if (this.sub30RoundDoorFullyOpen && this.sub30DoorPivot) {
      this.sub30DoorPivot.rotation.y = THREE.MathUtils.lerp(
        this.sub30DoorPivot.rotation.y,
        BALANCE.vaultPartC.roundDoorOpenAngleRad,
        dt * 2.5,
      );
    }

    // Plate re-formation timers
    (['shoulder', 'back', 'arm'] as const).forEach((p) => {
      if (this.hollowPlatesBroken[p] && this.hollowPlateReformTimers[p] > 0) {
        this.hollowPlateReformTimers[p] -= dt;
        if (this.hollowPlateReformTimers[p] <= 0 && (this.hollowPhase === 'phase1' || this.hollowPhase === 'phase2')) {
          this.hollowPlatesBroken[p] = false;
        }
      }
    });

    if (this.touchCutsceneActive) {
      this.hollowVisuals.setTouchArcState(true, this.touchMemoryIndex, this.elapsed);
      if (this.touchMemoryIndex <= TOUCH_MEMORY_BEATS.length) {
        this.touchStepTimer -= dt;
        if (this.touchStepTimer <= 0) {
          this.touchMemoryIndex++;
          if (this.touchMemoryIndex <= TOUCH_MEMORY_BEATS.length) {
            this.touchStepTimer = TOUCH_MEMORY_BEATS[this.touchMemoryIndex - 1].durationSec;
          } else {
            this.touchDialogueIndex = 0;
            this.touchDialogueTimer = TOUCH_DIALOGUE_LINES[0].durationSec;
          }
        }
      } else {
        this.touchDialogueTimer -= dt;
        if (this.touchDialogueTimer <= 0) {
          this.touchDialogueIndex++;
          if (this.touchDialogueIndex >= TOUCH_DIALOGUE_LINES.length) {
            this.finishTouchCutscene();
          } else {
            this.touchDialogueTimer = TOUCH_DIALOGUE_LINES[this.touchDialogueIndex].durationSec;
          }
        }
      }
    } else {
      this.hollowVisuals.setTouchArcState(false, 0, this.elapsed);
    }

    if (this.ascentActive) {
      const acfg = BALANCE.vaultPartC.ascent;
      this.ascentProgress = Math.min(1, this.ascentProgress + dt / acfg.rideDurationSec);
      this.hollowVisuals.setAscentLights(this.ascentProgress);

      const expectedClick = Math.floor(this.ascentProgress * acfg.floorClickCount);
      if (expectedClick > this.ascentNextFloorClick) {
        this.ascentNextFloorClick = expectedClick;
        this.audio.playAscentLevelClick();
      }
      // Heartbeat slows & fades out during the long quiet ride
      this.ascentHeartbeatTimer -= dt;
      if (this.ascentHeartbeatTimer <= 0 && this.ascentProgress < 0.85) {
        this.ascentHeartbeatTimer = 0.9 + this.ascentProgress * 1.4;
        this.audio.playHeartbeatTick(Math.max(0, 1 - this.ascentProgress * 1.25));
      }
      if (!this.ascentCommsRestored && this.ascentProgress >= acfg.commsReturnProgress) {
        this.ascentCommsRestored = true;
        this.enqueueDialogue([HALE_RETURN_OPENER], () => {
          if (!this.ascentHaleChoiceAsked) {
            this.ascentHaleChoiceAsked = true;
            this.callbacks.onHaleReturnChoiceStart?.();
          }
        });
      }
      const spared = this.callbacks.getSparedAllies?.() ?? [];
      if (
        this.ascentHaleChoiceAsked &&
        this.dialogueQueue.length === 0 &&
        this.ascentNextHeroIndex < spared.length &&
        this.ascentProgress >= acfg.heroCommsStartProgress + this.ascentNextHeroIndex * acfg.heroCommsSpacingProgress
      ) {
        const hero = spared[this.ascentNextHeroIndex++];
        const text = ASCENT_SPARED_HERO_LINES[hero];
        if (text) {
          this.enqueueDialogue([{
            id: `m7c_ascent_${hero}`,
            speaker: hero.toUpperCase() as 'DRAKE' | 'EMILY' | 'KAI' | 'BRIAN',
            mode: 'comms',
            commsDurationSec: 4.5,
            text,
          }]);
        }
      }
      if (this.ascentProgress >= 1) {
        this.ascentActive = false;
        this.callbacks.onAscentComplete?.();
      }
    } else if (this.partCActive && this.currentRoom.id === 'r_hollow_chamber' && !this.touchCutsceneActive && !this.postMissionSafe) {
      const hPos = this.hollowVisuals.hollowGroup.position;
      const distToPlayer = hPos.distanceTo(localPlayer);
      if (this.hollowPuppetHoldTimer > 0) this.hollowPuppetHoldTimer = Math.max(0, this.hollowPuppetHoldTimer - dt);
      if (this.hollowTimeSlowTimer > 0) this.hollowTimeSlowTimer = Math.max(0, this.hollowTimeSlowTimer - dt);
      if (this.hollowWallStunTimer > 0) this.hollowWallStunTimer = Math.max(0, this.hollowWallStunTimer - dt);
      if (this.hollowParryStaggerTimer > 0) this.hollowParryStaggerTimer = Math.max(0, this.hollowParryStaggerTimer - dt);
      if (this.hollowSwingingVisualTimer > 0) this.hollowSwingingVisualTimer = Math.max(0, this.hollowSwingingVisualTimer - dt);
      const effDt = this.hollowTimeSlowTimer > 0 ? dt * 0.35 : dt;

      if (this.hollowPhase === 'intro') {
        this.hollowIntroTimer -= dt;
        if (!this.hollowIntroSpoken && this.hollowIntroTimer < hcfg.entranceCutsceneSec * 0.65) {
          this.hollowIntroSpoken = true;
          this.enqueueDialogue([{ id: 'm7c_hollow_sibling', speaker: 'HOLLOW', mode: 'comms', commsDurationSec: 3.4, text: HOLLOW_ENTRANCE_LINE }]);
        }
        if (this.hollowIntroTimer <= 0) {
          this.hollowPhase = 'phase1';
          this.audio.playHollowRoar();
          this.callbacks.onCameraShake?.(0.75);
        }
      } else if (this.hollowPhase === 'phase1' || this.hollowPhase === 'phase2') {
        // Rosa silent hum calming effect in Phase 2
        if (this.hollowPhase === 'phase2' && this.rosaCalmed) {
          this.drainHollowAgitation(hcfg.rosaPassiveDrainPerSec * dt);
        }
        if (this.hollowRosaPauseTimer > 0) {
          this.hollowRosaPauseTimer = Math.max(0, this.hollowRosaPauseTimer - dt);
        } else if (this.hollowPuppetHoldTimer <= 0 && this.hollowWallStunTimer <= 0 && this.hollowParryStaggerTimer <= 0) {
          // Shockwave slam
          this.hollowShockwaveTimer -= effDt;
          if (this.hollowShockwaveTimer <= 0) {
            this.hollowShockwaveTimer = hcfg.shockwaveIntervalPhase1Sec;
            this.hollowVisuals.spawnShockwave(hPos);
            this.audio.playHollowShockwave();
            this.callbacks.onCameraShake?.(0.4);
          }
          // Thrown debris chunk
          this.hollowDebrisTimer -= effDt;
          if (this.hollowDebrisTimer <= 0) {
            this.hollowDebrisTimer = hcfg.debrisIntervalPhase1Sec;
            this.hollowVisuals.spawnDebris(hPos, localPlayer);
          }
          // Charge attack (wall hit exposes weak point for Blaze Fist / dive fallback!)
          if (this.hollowChargeActive) {
            hPos.addScaledVector(this.hollowChargeDir, hcfg.chargeSpeed * effDt);
            const dx = hPos.x - BALANCE.vaultPartC.chamberCenterX;
            const dz = hPos.z - BALANCE.vaultPartC.chamberCenterZ;
            if (Math.hypot(dx, dz) >= BALANCE.vaultPartC.chamberRadius - 3.0) {
              this.hollowChargeActive = false;
              this.hollowWallStunTimer = hcfg.wallStunDurationSec;
              this.audio.playHollowShockwave();
              this.callbacks.onCameraShake?.(0.5);
            } else if (distToPlayer < 2.9 && this.hollowDamageCooldown <= 0) {
              this.hollowDamageCooldown = 1.2;
              this.callbacks.onDamagePlayer(Math.round(hcfg.baseChargeDamage * damageScale), 'hollow_charge');
            }
          } else {
            this.hollowChargeTimer -= effDt;
            if (this.hollowChargeTimer <= 0) {
              this.hollowChargeTimer = hcfg.chargeCooldownSec;
              this.hollowChargeActive = true;
              this.hollowChargeDir.copy(localPlayer).sub(hPos).setY(0).normalize();
            }
          }
          if (this.hollowPhase === 'phase2') {
            this.hollowRigSwingTimer -= effDt;
            if (this.hollowRigSwingTimer <= 0) {
              this.hollowRigSwingTimer = hcfg.rigSwingIntervalSec;
              this.hollowSwingingVisualTimer = 0.85;
              if (distToPlayer <= 7.2 && this.hollowDamageCooldown <= 0) {
                this.hollowDamageCooldown = 1.1;
                this.callbacks.onDamagePlayer(Math.round(hcfg.baseSlamDamage * damageScale), 'hollow_rig');
              }
            }
          }
        }
      } else if (this.hollowPhase === 'phase3') {
        // Phase 3: The Reach — slow blind swings, hold E 3s to calm
        this.hollowRigSwingTimer -= dt;
        if (this.hollowRigSwingTimer <= 0) {
          this.hollowRigSwingTimer = hcfg.reachSwingIntervalSec;
          this.hollowSwingingVisualTimer = 0.9;
          if (distToPlayer <= 4.4 && !isCrouching && this.hollowDamageCooldown <= 0) {
            this.hollowDamageCooldown = 1.2;
            this.hollowAgitation = Math.min(hcfg.phase3Threshold, this.hollowAgitation + hcfg.reachFlinchAgitationGain);
            this.callbacks.onDamagePlayer(Math.round(hcfg.baseReachSwingDamage * damageScale), 'hollow_reach');
          }
        }
        if (holdInteractDown && distToPlayer <= hcfg.reachInteractRangeMeters) {
          this.hollowHoldCalmTimer += dt;
          if (this.hollowHoldCalmTimer >= hcfg.reachHoldCalmSec) {
            this.hollowHoldCalmTimer = 0;
            this.startTouchCutscene();
          }
        } else if (this.hollowHoldCalmTimer > 0) {
          this.hollowHoldCalmTimer = 0;
          this.hollowAgitation = Math.min(hcfg.phase3Threshold, this.hollowAgitation + hcfg.reachCancelAgitationGain);
        }
      }
    }

    // Update Hollow 3D visuals & pooled FX
    const groundedApprox = localPlayer.y <= BALANCE.vaultPartC.chamberFloorY + 0.65;
    this.hollowVisuals.setPlateVisibility(
      this.hollowPlatesBroken,
      heatSightOn,
      this.hollowAgitation / hcfg.agitationMax,
    );
    this.hollowVisuals.setPhaseVisuals(
      this.hollowPhase,
      this.elapsed,
      localPlayer,
      this.hollowSwingingVisualTimer > 0,
      this.hollowPuppetHoldTimer > 0,
    );
    this.hollowVisuals.updateEffects(dt, localPlayer, groundedApprox, damageScale, this.callbacks.onDamagePlayer);

    void _tmpVec;
  }

  public getTelemetry() {
    const info = getSublevelLabelSafe(this.currentRoom.sublevel);
    const activeFinal = this.finalLogPlaying ? VAULT_FINAL_LOG_SCRIPT[this.finalLogStepIndex] : null;
    return {
      sublevel: this.currentRoom.sublevel,
      sublevelTitle: info.title,
      roomLabel: this.currentRoom.label,
      flashlightOn: this.flashlightOn,
      inAtrium: this.isFlightAllowedHere(),
      flightAllowed: this.isFlightAllowedHere(),
      lowCeilingToast: this.lowCeilingToast,
      noiseLevel: Math.round(this.noiseLevel),
      showNoiseMeter: this.noiseLevel > 4 || this.showDiscardDebug,
      commsStaticLevel: this.getCommsStaticLevel(),
      commsDead: this.partBActive || this.endingState !== 'none',
      discardsCalmed: this.discardsCalmed,
      discardsKnockedOut: this.discardsKnockedOut,
      discardsTotal: this.discards.length,
      logsFound: this.totalLogsFound,
      logsTotal: this.partBActive ? VAULT_ALL_AUDIO_LOGS.length : VAULT_AUDIO_LOGS.length,
      sootheProgress: this.sootheProgress,
      sootheTargetLabel:
        this.sootheProgress > 0 && this.rosaStatus === 'waiting' && !this.sootheTarget
          ? 'Soothing ROSA...'
          : this.sootheTarget
            ? `Calming ${this.sootheTarget.kind.toUpperCase()}...`
            : null,
      activeLogSubtitle: this.activeLogSubtitle
        ? {
            code: this.activeLogSubtitle.code,
            speaker: 'GENESIS' as const,
            text: this.activeLogSubtitle.text,
          }
        : null,
      showSublevel20Card: this.endingState === 'card',
      showToBeContinued: this.endingState === 'tbc',
      showDiscardDebug: this.showDiscardDebug,
      discardAiEnabled: this.discardAiEnabled,
      hazardActive: this.hazardActive && this.currentRoom.id === 'r_flooded17',
      foreShadowBanner: this.foreShadowBanner,
      observationChoiceMade: this.observationChoiceMade,
      partBActive: this.partBActive,
      showSublevel20IntroCard: this.partBCardState === 'sub20',
      showSublevel30Card: this.partBCardState === 'sub30',
      showPartBTbc: this.partBCardState === 'tbc',
      rosaStatus: this.rosaStatus,
      rosaCalmed: this.rosaCalmed,
      rosaHurt: this.rosaHurt,
      rosaCrouchCalmProgress: Math.min(1, this.rosaCrouchCalmTimer / BALANCE.vaultPartB.rosa.crouchCalmDurationSec),
      rosaToast: this.rosaToast,
      activePodNote: this.activePodNote
        ? {
            subjectCode: this.activePodNote.subjectCode,
            status: this.activePodNote.status,
            note: this.activePodNote.note,
          }
        : null,
      archivePylonsLit: this.archivePylonsLit,
      archivePylonsTotal: BALANCE.vaultPartB.archive.pylonsRequired,
      finalLogPlaying: this.finalLogPlaying,
      finalLogLine: activeFinal
        ? {
            speaker: activeFinal.speaker,
            code: activeFinal.code,
            text: activeFinal.text,
          }
        : null,
      showAllPodNotes: this.showAllPodNotes,
      vesselRevealed: this.vesselRevealed,
      partBLogsFound: this.partBLogsFound,
      partBLogsTotal: VAULT_PART_B_AUDIO_LOGS.length,
      partCActive: this.partCActive,
      hollowVisible:
        this.partCActive &&
        this.currentRoom.id === 'r_hollow_chamber' &&
        !this.touchCutsceneActive &&
        !this.ascentActive &&
        this.hollowPhase !== 'calmed' &&
        this.hollowPhase !== 'safe',
      hollowPhase: this.hollowPhase,
      hollowAgitation: Math.round(this.hollowAgitation),
      hollowAgitationMax: BALANCE.vaultPartC.hollow.agitationMax,
      hollowHintToast: this.hollowHintToast,
      hollowPrompt:
        this.partCActive && this.currentRoom.id === 'r_hollow_chamber' && this.hollowPhase === 'phase3'
          ? HOLLOW_REACH_PROMPT
          : null,
      hollowCalmed: this.hollowCalmed,
      hollowHoldProgress: Math.min(1, this.hollowHoldCalmTimer / BALANCE.vaultPartC.hollow.reachHoldCalmSec),
      hollowPlateStates: {
        shoulder: !this.hollowPlatesBroken.shoulder,
        back: !this.hollowPlatesBroken.back,
        arm: !this.hollowPlatesBroken.arm,
      },
      touchCutsceneActive: this.touchCutsceneActive,
      touchMemoryIndex: this.touchMemoryIndex,
      touchMemoryTitle:
        this.touchCutsceneActive && this.touchMemoryIndex <= TOUCH_MEMORY_BEATS.length
          ? TOUCH_MEMORY_BEATS[this.touchMemoryIndex - 1]?.title ?? null
          : null,
      touchMemoryCaption:
        this.touchCutsceneActive && this.touchMemoryIndex <= TOUCH_MEMORY_BEATS.length
          ? TOUCH_MEMORY_BEATS[this.touchMemoryIndex - 1]?.caption ?? null
          : null,
      touchSubtitle:
        this.touchCutsceneActive && this.touchDialogueIndex >= 0 && this.touchDialogueIndex < TOUCH_DIALOGUE_LINES.length
          ? {
              speaker: TOUCH_DIALOGUE_LINES[this.touchDialogueIndex].speaker,
              text: TOUCH_DIALOGUE_LINES[this.touchDialogueIndex].text,
            }
          : null,
      ascentActive: this.ascentActive,
      ascentProgress: this.ascentProgress,
      postMissionSafe: this.postMissionSafe,
    };
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public dispose(): void {
    this.audio.dispose();
    this.hollowVisuals.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
    if (this.flashlight.parent) this.flashlight.parent.remove(this.flashlight);
    if (this.flashlightTarget.parent) this.flashlightTarget.parent.remove(this.flashlightTarget);
    for (const d of this.discards) d.dispose();
    this.discards.length = 0;
    for (const id of this.colliderIds) this.collision.removeBox(id);
    this.colliderIds.length = 0;
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.texs.length = 0;
  }
}
