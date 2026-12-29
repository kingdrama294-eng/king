import * as THREE from 'three';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { BALANCE } from '../config/BalanceConfig';
import {
  getHaleHideoutAdviceLine,
  HALES_HIDEOUT_INTRO_LINES,
  HIDEOUT_HALE_D12_LINE,
  HIDEOUT_HALE_DRAKE_ABSORBED_LINES,
  HIDEOUT_HALE_EMILY_ABSORBED_LINES,
  HIDEOUT_HALE_HOLLOW_FIRST_LINES,
  HIDEOUT_HALE_KAI_ABSORBED_LINES,
} from '../mission/DialogueData';
import {
  HIDEOUT_HALE_BRIAN_ABSORBED_LINES,
  HIDEOUT_HALE_MANIFEST_LINE,
} from '../mission/Mission6PartBContent';
import {
  formatNestClock,
  getDominantTone,
  getNestDayPhase,
  NEST_CONFESSION_INTRO_LINES,
  NEST_CONFESSION_RESPONSE_LINES,
  NEST_HALE_IDLE_LINES,
  NEST_HALE_POST_CONFESSION_LINES,
  NEST_RESIDENT_DIALOGUE,
  NestDayPhase,
} from '../mission/NestContent';
import {
  HALE_POST_VAULT_CONFESSION_LINES,
  HALE_POST_VAULT_FIRST_VISIT_LINE,
} from '../mission/Mission7PartCContent';
import {
  NEST_HALE_MARK_ABSORBED_LINES,
  NEST_HALE_MARK_SPARED_LINES,
  NEST_MARK_DRAKE_LINE,
  NEST_MARK_IDLE_LINES,
  NEST_MARK_TONE_LINES,
} from '../mission/Mission8Content';
import {
  DialogueAudioAdapter,
  DialogueEventId,
  DialogueScriptLine,
  toDialogueLineState,
} from '../mission/DialogueTypes';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  Act2MissionId,
  ColliderBox,
  DialogueLineState,
  HaleConfessionChoice,
  HeroId,
  HideoutStationId,
  ToneCounts,
} from '../types';
import { RegionBounds } from './WorldRegions';

class HideoutDialogueRunner {
  private queue: DialogueScriptLine[] = [];
  private index = 0;
  private commsTimer = 0;
  private pendingEvent: DialogueEventId | null = null;
  private audioAdapter: DialogueAudioAdapter | null = null;
  private onCompleteCb: (() => void) | null = null;

  public setAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.audioAdapter = adapter;
  }

  public enqueueSequence(lines: readonly DialogueScriptLine[], onComplete?: () => void): void {
    this.queue = [...lines];
    this.index = 0;
    this.commsTimer = 0;
    this.pendingEvent = null;
    this.onCompleteCb = onComplete ?? null;
    this.activateCurrentLine();
  }

  public clear(): void {
    this.queue = [];
    this.index = 0;
    this.commsTimer = 0;
    this.pendingEvent = null;
    this.onCompleteCb = null;
    this.audioAdapter?.stopLine();
  }

  public isActive(): boolean {
    return this.index < this.queue.length;
  }

  public advance(): void {
    if (!this.isActive()) return;
    this.audioAdapter?.stopLine();
    this.index++;
    this.commsTimer = 0;
    if (this.isActive()) {
      this.activateCurrentLine();
    } else if (this.onCompleteCb) {
      const cb = this.onCompleteCb;
      this.onCompleteCb = null;
      cb();
    }
  }

  public update(dt: number): void {
    if (!this.isActive()) return;
    const line = this.queue[this.index];
    if (line.mode === 'comms' && (line.commsDurationSec ?? 0) > 0) {
      this.commsTimer -= dt;
      if (this.commsTimer <= 0) {
        this.advance();
      }
    }
  }

  public consumeEvent(): DialogueEventId | null {
    const ev = this.pendingEvent;
    this.pendingEvent = null;
    return ev;
  }

  public getCameraShotId(): string | undefined {
    return this.isActive() ? this.queue[this.index].cameraShotId : undefined;
  }

  public getCurrentState(): DialogueLineState | null {
    if (!this.isActive()) return null;
    return toDialogueLineState(this.queue[this.index]);
  }

  private activateCurrentLine(): void {
    if (!this.isActive()) return;
    const line = this.queue[this.index];
    this.commsTimer = line.commsDurationSec ?? 0;
    if (line.eventId) {
      this.pendingEvent = line.eventId;
    }
    this.audioAdapter?.playLine(toDialogueLineState(line));
  }
}

export const HIDEOUT_WORLD_BOUNDS: RegionBounds = { ...BALANCE.nest.worldBounds };
export const HIDEOUT_SPAWN_POS = new THREE.Vector3(
  BALANCE.nest.spawnPos.x,
  BALANCE.nest.spawnPos.y,
  BALANCE.nest.spawnPos.z,
);
export const HIDEOUT_SPAWN_YAW = BALANCE.nest.spawnYaw;

export interface HideoutStationDef {
  id: HideoutStationId;
  label: string;
  x: number;
  z: number;
  radius: number;
}

const STATION_DEFS: readonly HideoutStationDef[] = [
  { id: 'mission_board', label: 'Press E · Mission Board (The Five Leads)', x: -13.2, z: 0.4, radius: 3.1 },
  { id: 'upgrade_station', label: 'Press E · Kindling Upgrade Rig', x: 6.2, z: -1.8, radius: 3.0 },
  { id: 'genome_map', label: 'Press E · Genome Map (Loadout)', x: -7.2, z: 2.3, radius: 3.1 },
  { id: 'files_terminal', label: 'Press E · Recovered KILLA Files Terminal', x: 12.6, z: 2.8, radius: 3.0 },
  { id: 'news_terminal', label: 'Press E · News Terminal (KILLA Broadcasts)', x: -10.8, z: -3.2, radius: 2.9 },
  { id: 'memory_wall', label: 'Press E · The Memory Wall', x: 23.0, z: -13.8, radius: 3.0 },
  { id: 'rest_cot', label: 'Press E · Rest (Skip to Morning · Full Heal)', x: -12.5, z: 17.6, radius: 3.1 },
  { id: 'reset_dummies', label: 'Press E · Reset Training Dummies', x: 20.6, z: 6.2, radius: 2.9 },
  { id: 'talk_hale', label: 'Press E · Talk to Dr. Lena Hale', x: -2.4, z: -3.2, radius: 3.0 },
  { id: 'talk_drake', label: 'Press E · Talk to Drake', x: 4.5, z: -4.2, radius: 3.3 },
  { id: 'talk_emily', label: 'Press E · Talk to Emily', x: 9.8, z: 1.5, radius: 3.8 },
  { id: 'talk_kai', label: 'Press E · Talk to Kai', x: -7.5, z: -4.2, radius: 3.2 },
  { id: 'talk_brian', label: 'Press E · Talk to Brian', x: 0.0, z: -4.5, radius: 4.0 },
  { id: 'talk_mark', label: 'Press E · Talk to Mark', x: -24.5, z: 16.5, radius: 3.4 },
  { id: 'exit_city', label: 'Press E · Return to Meridian City', x: 15.6, z: 9.8, radius: 3.2 },
];

export interface NestTrainingDummyState {
  id: string;
  label: string;
  kind: 'unarmored' | 'armored' | 'shielded' | 'attacker' | 'fast';
  position: THREE.Vector3;
  homePosition: THREE.Vector3;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  shieldActive: boolean;
  respawnTimer: number;
  attackTimer: number;
  phase: number;
  hitFlash: number;
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  shieldMesh: THREE.Mesh | null;
  armorRing: THREE.Mesh | null;
  hpBarFill: THREE.Mesh;
}

export interface NestCrewRoomRig {
  heroId: 'drake' | 'emily' | 'kai' | 'brian' | 'mark';
  zCenter: number;
  doorMesh: THREE.Mesh;
  doorColliderId: string;
  doorCollider: ColliderBox;
  roomLightMesh: THREE.MeshBasicMaterial;
  underGlowMesh: THREE.Mesh;
  underGlowMat: THREE.MeshBasicMaterial;
  decorGroup: THREE.Group;
  status: 'locked' | 'spared' | 'absorbed';
}

function makeTextTexture(
  text: string,
  width: number,
  height: number,
  bg: string,
  fg: string,
  borderColor?: string,
  font = 'bold 34px monospace',
  subtext?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, width - 12, height - 12);
    }
    ctx.fillStyle = fg;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width * 0.5, subtext ? height * 0.38 : height * 0.5);
    if (subtext) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(subtext, width * 0.5, height * 0.72);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCorkboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,220,175,0.06)';
      ctx.fillRect(Math.random() * 512, Math.random() * 256, 4, 4);
    }
    const cards = [
      { x: 40, y: 36, w: 96, h: 64, c: '#f97316', label: 'KLAXON' },
      { x: 185, y: 40, w: 98, h: 64, c: '#38bdf8', label: 'BLINK' },
      { x: 332, y: 38, w: 102, h: 64, c: '#a78bfa', label: 'MARIONETTE' },
      { x: 112, y: 142, w: 106, h: 64, c: '#facc15', label: 'TEMPO' },
      { x: 268, y: 142, w: 106, h: 64, c: '#ef4444', label: 'SUBLEVEL -30' },
    ];
    ctx.strokeStyle = 'rgba(239,68,68,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(88, 68); ctx.lineTo(234, 72); ctx.lineTo(383, 70);
    ctx.lineTo(321, 174); ctx.lineTo(165, 174); ctx.closePath();
    ctx.stroke();
    for (const card of cards) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.fillStyle = card.c;
      ctx.fillRect(card.x, card.y, card.w, 12);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(card.label, card.x + card.w * 0.5, card.y + 40);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFadedPhoenixTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    ctx.save();
    ctx.translate(256, 138);
    ctx.globalAlpha = 0.72;
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, 190);
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(0.55, '#ea580c');
    grad.addColorStop(1, 'rgba(124, 45, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.quadraticCurveTo(85, -30, 210, -70);
    ctx.quadraticCurveTo(135, 15, 70, 58);
    ctx.lineTo(0, 22);
    ctx.lineTo(-70, 58);
    ctx.quadraticCurveTo(-135, 15, -210, -70);
    ctx.quadraticCurveTo(-85, -30, 0, -82);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(254, 215, 170, 0.72)';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('THE NEST', 256, 224);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHazardStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#f59e0b';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 64); ctx.lineTo(x + 24, 64);
      ctx.lineTo(x + 48, 0); ctx.lineTo(x + 24, 0);
      ctx.closePath(); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

function makePostcardsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#473322';
    ctx.fillRect(0, 0, 256, 192);
    const colors = ['#38bdf8', '#f472b6', '#fbbf24', '#34d399', '#fb923c', '#a78bfa'];
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14 + col * 80, 18 + row * 82, 68, 52);
      ctx.fillStyle = colors[i];
      ctx.fillRect(18 + col * 80, 22 + row * 82, 60, 34);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChessboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#e2e8f0' : '#1e293b';
        ctx.fillRect(c * 16, r * 16, 16, 16);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Full connected interior scene for THE NEST (lazy-loaded on enter, fully disposed on exit).
 * Connected spaces (solid collision, loop walkways, zero dead ends):
 * 1. The Platform (main hub, rusted train car, faded phoenix mural, exit stairs)
 * 2. Hale's Lab (Mission Board, Upgrade Rig, Files Terminal, Genome Map double helix, News Terminal, Confession table)
 * 3. The Training Ground (5 dummies reused from Training Yard + Reset switch)
 * 4. The Ticket Hall (instanced benches, cots, blankets, kitchen, "SHELTER: OPEN", Rest cot)
 * 5. The Crew Quarters (5 office rooms: DRAKE, EMILY, KAI, BRIAN, MARK)
 * 6. The Memory Wall (bare pinboard & shelves, "MEMORIES: 0 / 5")
 */
export class HalesHideoutController {
  public readonly root: THREE.Group;
  private readonly collision: CollisionWorld;
  private readonly colliders: ColliderBox[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly lights: THREE.Light[] = [];

  private readonly dialogue = new HideoutDialogueRunner();
  private readonly hangLights: THREE.PointLight[] = [];
  private readonly windowMats: THREE.MeshBasicMaterial[] = [];
  private readonly stationRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; def: HideoutStationDef }[] = [];

  private readonly clockHourHand: THREE.Mesh;
  private readonly clockMinuteHand: THREE.Mesh;

  private readonly haleGroup: THREE.Group;
  private readonly haleHead: THREE.Mesh;
  private haleTargetYaw = 0;
  private haleCurrentYaw = 0;
  private haleIdleIndex = 0;

  private readonly upgradeCoreMesh: THREE.Mesh;
  private readonly genomeHelixGroup: THREE.Group;
  private readonly genomeStrandNodes: { heroId: HeroId; mats: THREE.MeshBasicMaterial[]; meshes: THREE.Mesh[] }[] = [];
  private genomePulseTimers: Record<string, number> = {};

  private readonly confessionTableGroup: THREE.Group;
  private readonly confessionFragmentMeshes: THREE.Mesh[] = [];
  private readonly confessionMapMesh: THREE.Mesh;
  private readonly confessionAbsorbedFlickers: { heroId: HeroId; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private confessionActive = false;
  private confessionSlideT = 0;
  private confessionWaitingChoice = false;
  private confessionPhase: 'idle' | 'intro' | 'choice' | 'response' = 'idle';

  private readonly drakeGroup: THREE.Group;
  private readonly emilyGroup: THREE.Group;
  private readonly kaiGroup: THREE.Group;
  private readonly brianGroup: THREE.Group;
  private readonly markGroup: THREE.Group;
  private readonly markBandageMesh: THREE.Mesh;
  private readonly brianAfterImages: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private brianTrailTimer = 0;
  private brianTrailCursor = 0;
  private brianLapPhase = 0;
  private brianDir = 1;
  private brianZipTimer = 0;
  private brianZipIndex = 0;
  private emilyBlinkTimer = 2.6;
  private emilySpotIndex = 0;
  private readonly emilySpots: readonly { x: number; y: number; z: number; yaw: number }[] = [
    { x: 9.8, y: 0.0, z: 1.5, yaw: -1.4 },
    { x: -1.5, y: 2.38, z: -7.1, yaw: 0.15 }, // Train car roof
    { x: -10.5, y: 0.0, z: 2.8, yaw: 0.8 },
    { x: 4.5, y: 2.38, z: -7.1, yaw: -0.3 }, // Train car roof east
    { x: 11.2, y: 0.0, z: 8.0, yaw: -2.2 },
  ];

  private readonly crewRooms: NestCrewRoomRig[] = [];
  private readonly trainingDummies: NestTrainingDummyState[] = [];
  private trainingComboCount = 0;
  private trainingMaxCombo = 0;
  private trainingComboTimer = 0;
  private trainingParryCount = 0;
  private trainingDamageLog: { t: number; dmg: number }[] = [];
  private trainingTotalDamage = 0;
  private trainingResetCooldown = 0;

  private readonly trainingDroneGroup: THREE.Group;
  private igniteLessonStage: 'inactive' | 'explain' | 'charge' | 'catch_drone' = 'inactive';
  private igniteLessonPending = false;
  private trainingDroneAngle = 0;
  public onIgniteLessonChargeGauge: (() => void) | null = null;
  public onIgniteLessonComplete: (() => void) | null = null;

  private memoryWallPlaqueMesh: THREE.Mesh | null = null;
  private memoryWallPlaqueMat: THREE.MeshBasicMaterial | null = null;
  private memoryWallTex: THREE.CanvasTexture | null = null;
  private emilyNestScarGroup: THREE.Group | null = null;
  private emilyNestScarMat: THREE.MeshBasicMaterial | null = null;

  private drakeOutcome: 'spared' | 'absorbed' | null = null;
  private emilyOutcome: 'spared' | 'absorbed' | null = null;
  private kaiOutcome: 'spared' | 'absorbed' | null = null;
  private brianOutcome: 'spared' | 'absorbed' | null = null;
  private markOutcome: 'spared' | 'absorbed' | null = null;
  private blinkstormDone = false;
  private hollowCityDone = false;
  private zeroSecondDone = false;

  private drakeSparedVisible = false;
  private emilySparedVisible = false;
  private kaiSparedVisible = false;
  private brianSparedVisible = false;
  private markSparedVisible = false;
  private markWoundStage = 1;
  private markIdleIndex = 0;

  private residentIdleIndex: Record<'drake' | 'emily' | 'kai' | 'brian', number> = {
    drake: 0,
    emily: 0,
    kai: 0,
    brian: 0,
  };
  private toneCounts: ToneCounts = { spark: 0, ash: 0, flame: 0 };
  private haleConfession: HaleConfessionChoice | null = null;
  private postVaultFirstVisitPending = false;
  public onPostVaultFirstVisitShown?: () => void;

  private timeOfDay: number = BALANCE.nest.morningResetTime;
  private dayCyclePaused = false;
  private elapsed = 0;
  private active = false;
  private cutsceneActive = false;
  private talkingTo: 'none' | 'hale' | 'drake' | 'emily' | 'kai' | 'brian' | 'mark' = 'none';
  private nearestStation: { station: HideoutStationId; label: string } | null = null;
  private restFadeTimer = 0;

  private readonly camPosScratch = new THREE.Vector3();
  private readonly camLookScratch = new THREE.Vector3();
  private readonly ambientLight: THREE.HemisphereLight;
  private readonly newsScreenMat: THREE.MeshBasicMaterial;
  private readonly newsScreenGlow: THREE.MeshBasicMaterial;

  public onConfessionChoiceNeeded: (() => void) | null = null;
  public onConfessionComplete: ((choice: HaleConfessionChoice) => void) | null = null;

  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    this.collision = collision;
    this.root = new THREE.Group();
    this.root.name = 'TheNestFullInterior';
    this.root.visible = false;
    scene.add(this.root);

    // Track helpers
    const tGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geos.push(g); return g; };
    const tMat = <T extends THREE.Material>(m: T): T => { this.mats.push(m); return m; };
    const tTex = <T extends THREE.Texture>(t: T): T => { this.textures.push(t); return t; };

    const addBoxCollider = (id: string, minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number) => {
      const box: ColliderBox = { id, minX, maxX, minY, maxY, minZ, maxZ };
      this.colliders.push(box);
      return box;
    };

    // Shared materials (kept minimal & warm)
    const concreteMat = tMat(new THREE.MeshStandardMaterial({ color: 0x363b44, roughness: 0.9, metalness: 0.06 }));
    const darkConcreteMat = tMat(new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.92, metalness: 0.08 }));
    const tileFloorMat = tMat(new THREE.MeshStandardMaterial({ color: 0x2f3540, roughness: 0.78, metalness: 0.08 }));
    const hallFloorMat = tMat(new THREE.MeshStandardMaterial({ color: 0x3b3832, roughness: 0.85, metalness: 0.05 }));
    const woodMat = tMat(new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.84, metalness: 0.04 }));
    const steelMat = tMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 }));
    const rustMat = tMat(new THREE.MeshStandardMaterial({ color: 0x6b3a24, roughness: 0.86, metalness: 0.25 }));

    // Ambient warm underground bounce (removed on dispose!)
    this.ambientLight = new THREE.HemisphereLight(0xffdfb0, 0x242838, 0.88);
    this.root.add(this.ambientLight);
    this.lights.push(this.ambientLight);

    // ─── 1. MAIN FLOORS & TRACK BED ───
    const platformFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(36, 0.6, 19)), tileFloorMat);
    platformFloor.position.set(0, -0.3, 4.0);
    this.root.add(platformFloor);
    addBoxCollider('nest_floor_platform', -18, 18, -1.5, 0, -5.5, 13.5);

    const trackBed = new THREE.Mesh(tGeo(new THREE.BoxGeometry(48, 0.6, 6.2)), darkConcreteMat);
    trackBed.position.set(0, -1.35, -8.5);
    this.root.add(trackBed);
    addBoxCollider('nest_floor_track', -24, 24, -2.0, -1.05, -11.6, -5.4);

    // Instanced rail ties
    const tieGeo = tGeo(new THREE.BoxGeometry(0.28, 0.14, 2.2));
    const tieCount = 32;
    const ties = new THREE.InstancedMesh(tieGeo, woodMat, tieCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tieCount; i++) {
      dummy.position.set(-22 + i * 1.4, -0.98, -7.2);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ties.setMatrixAt(i, dummy.matrix);
    }
    ties.instanceMatrix.needsUpdate = true;
    this.root.add(ties);

    const railGeo = tGeo(new THREE.BoxGeometry(46, 0.12, 0.12));
    const rail1 = new THREE.Mesh(railGeo, steelMat); rail1.position.set(0, -0.9, -6.5);
    const rail2 = new THREE.Mesh(railGeo, steelMat); rail2.position.set(0, -0.9, -7.9);
    this.root.add(rail1, rail2);

    // North track back wall
    const northWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(78, 8.2, 0.8)), concreteMat);
    northWall.position.set(0, 3.6, -11.8);
    this.root.add(northWall);
    addBoxCollider('nest_wall_north', -39, 39, -1, 8, -12.4, -11.4);

    // High station windows along south upper wall (tinted by day/night cycle!)
    const winGeo = tGeo(new THREE.PlaneGeometry(4.4, 2.0));
    for (let i = -2; i <= 2; i++) {
      const wMat = tMat(new THREE.MeshBasicMaterial({ color: 0xfde68a, side: THREE.DoubleSide }));
      this.windowMats.push(wMat);
      const win = new THREE.Mesh(winGeo, wMat);
      win.position.set(i * 6.5, 6.2, 13.3);
      win.rotation.y = Math.PI;
      this.root.add(win);
    }

    // Animated station wall clock above platform
    const clockFaceTex = tTex(makeTextTexture('12', 128, 128, '#e2e8f0', '#0f172a', '#475569', 'bold 26px monospace'));
    const clockRing = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.18, 24)), steelMat);
    clockRing.rotation.x = Math.PI * 0.5;
    clockRing.position.set(0, 5.2, -11.35);
    const clockFace = new THREE.Mesh(
      tGeo(new THREE.CircleGeometry(1.02, 24)),
      tMat(new THREE.MeshBasicMaterial({ map: clockFaceTex })),
    );
    clockFace.position.set(0, 5.2, -11.24);
    this.clockHourHand = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(0.1, 0.55, 0.06)),
      tMat(new THREE.MeshBasicMaterial({ color: 0x0f172a })),
    );
    this.clockHourHand.position.set(0, 5.2, -11.18);
    this.clockMinuteHand = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(0.06, 0.82, 0.06)),
      tMat(new THREE.MeshBasicMaterial({ color: 0xb91c1c })),
    );
    this.clockMinuteHand.position.set(0, 5.2, -11.14);
    this.root.add(clockRing, clockFace, this.clockHourHand, this.clockMinuteHand);

    // Faded Phoenix passphrase wall mural on south platform wall
    const phoenixTex = tTex(makeFadedPhoenixTexture());
    const phoenixWall = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(8.5, 4.2)),
      tMat(new THREE.MeshBasicMaterial({ map: phoenixTex, transparent: true, depthWrite: false })),
    );
    phoenixWall.position.set(0, 2.7, 13.28);
    phoenixWall.rotation.y = Math.PI;
    this.root.add(phoenixWall);

    // Rusted Train Car (walkable roof for Emily/Brian!)
    const trainGroup = new THREE.Group();
    const carBody = new THREE.Mesh(tGeo(new THREE.BoxGeometry(19, 3.0, 2.9)), rustMat);
    carBody.position.set(-1.0, 0.8, -7.2);
    const carRoof = new THREE.Mesh(tGeo(new THREE.BoxGeometry(19.2, 0.25, 3.0)), darkConcreteMat);
    carRoof.position.set(-1.0, 2.32, -7.2);
    const carWinMat = tMat(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    for (let i = 0; i < 6; i++) {
      const cw = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.9, 1.0, 0.08)), carWinMat);
      cw.position.set(-8.0 + i * 2.8, 1.15, -5.73);
      trainGroup.add(cw);
    }
    trainGroup.add(carBody, carRoof);
    this.root.add(trainGroup);
    addBoxCollider('nest_train_car', -10.5, 8.5, -1.0, 2.42, -8.65, -5.75);

    // Warm hanging work lights (capped to 4 on Platform + 1 Lab + 1 Corridor for perf)
    const lampShadeGeo = tGeo(new THREE.ConeGeometry(0.45, 0.3, 10));
    const lampBulbGeo = tGeo(new THREE.SphereGeometry(0.14, 8, 8));
    const lampBulbMat = tMat(new THREE.MeshBasicMaterial({ color: 0xffe4b5 }));
    const lampPositions = [
      new THREE.Vector3(-9, 5.4, 2),
      new THREE.Vector3(0, 5.4, 3.5),
      new THREE.Vector3(9, 5.4, 2.5),
      new THREE.Vector3(0, 5.4, 17.0),
      new THREE.Vector3(-24, 4.9, 3.0),
      new THREE.Vector3(28, 5.4, 0.0),
    ];
    for (let i = 0; i < lampPositions.length; i++) {
      const p = lampPositions[i];
      const shade = new THREE.Mesh(lampShadeGeo, steelMat); shade.position.copy(p);
      const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat); bulb.position.set(p.x, p.y - 0.14, p.z);
      this.root.add(shade, bulb);
      const pl = new THREE.PointLight(i === 1 ? 0xffcf88 : 0xffdfad, BALANCE.nest.workLightBaseIntensity, 28, 1.4);
      pl.position.set(p.x, p.y - 0.4, p.z);
      this.root.add(pl);
      this.hangLights.push(pl);
      this.lights.push(pl);
    }

    // Ceiling slabs (visual enclosure)
    const ceilPlatform = new THREE.Mesh(tGeo(new THREE.BoxGeometry(80, 0.5, 44)), darkConcreteMat);
    ceilPlatform.position.set(0, 8.0, 0.5);
    this.root.add(ceilPlatform);

    // ─── 2. HALE'S LAB STATIONS ───
    // Mission Board
    const boardTex = tTex(makeCorkboardTexture());
    const boardFrame = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.8, 2.2, 0.18)), woodMat);
    boardFrame.position.set(-13.8, 2.0, 0.2);
    boardFrame.rotation.y = Math.PI * 0.42;
    const boardFace = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(3.5, 1.9)),
      tMat(new THREE.MeshBasicMaterial({ map: boardTex })),
    );
    boardFace.position.set(-13.7, 2.0, 0.24);
    boardFace.rotation.y = Math.PI * 0.42;
    this.root.add(boardFrame, boardFace);

    // Kindling Upgrade Rig
    const upgPed = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.95, 1.1, 1.0, 14)), steelMat);
    upgPed.position.set(6.2, 0.5, -1.8);
    this.upgradeCoreMesh = new THREE.Mesh(
      tGeo(new THREE.OctahedronGeometry(0.45, 0)),
      tMat(new THREE.MeshBasicMaterial({ color: 0xf97316, wireframe: true })),
    );
    this.upgradeCoreMesh.position.set(6.2, 1.75, -1.8);
    this.root.add(upgPed, this.upgradeCoreMesh);

    // Files Terminal
    const filesDesk = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.4, 1.0, 1.1)), steelMat);
    filesDesk.position.set(12.6, 0.5, 2.8);
    const filesScreen = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(1.5, 0.9)),
      tMat(new THREE.MeshBasicMaterial({ color: 0x06b6d4 })),
    );
    filesScreen.position.set(12.6, 1.65, 2.8);
    filesScreen.rotation.y = -Math.PI * 0.5;
    this.root.add(filesDesk, filesScreen);

    // News Terminal (battered TV + KILLA broadcast screen)
    const tvStand = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.6, 0.95, 0.9)), darkConcreteMat);
    tvStand.position.set(-10.8, 0.47, -3.2);
    const tvBody = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.9, 1.3, 0.95)), steelMat);
    tvBody.position.set(-10.8, 1.6, -3.2);
    const tvTex = tTex(makeTextTexture('KILLA NEWS', 256, 128, '#1b0b0b', '#fca5a5', '#ef4444', 'bold 28px monospace', 'BROADCAST TERMINAL'));
    this.newsScreenMat = tMat(new THREE.MeshBasicMaterial({ map: tvTex }));
    const tvScreen = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(1.62, 1.02)), this.newsScreenMat);
    tvScreen.position.set(-10.8, 1.6, -2.71);
    this.newsScreenGlow = tMat(new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.2 }));
    const tvAura = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(2.1, 1.45)), this.newsScreenGlow);
    tvAura.position.set(-10.8, 1.6, -2.72);
    this.root.add(tvStand, tvBody, tvScreen, tvAura);

    // Cluttered Lab Workbench & City Monitors
    const bench = new THREE.Mesh(tGeo(new THREE.BoxGeometry(4.2, 0.95, 1.2)), woodMat);
    bench.position.set(-2.4, 0.47, -4.4);
    const seq1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.7, 0.45, 0.5)), steelMat);
    seq1.position.set(-3.5, 1.18, -4.4);
    const seq2 = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.52, 8)), tMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
    seq2.position.set(-1.3, 1.2, -4.4);
    this.root.add(bench, seq1, seq2);

    // Tall Glowing Genome Map Double Helix Centerpiece (all 5 hero strands!)
    const helixBase = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.05, 1.2, 0.65, 16)), steelMat);
    helixBase.position.set(-7.2, 0.32, 2.3);
    this.root.add(helixBase);
    this.genomeHelixGroup = new THREE.Group();
    this.genomeHelixGroup.position.set(-7.2, 2.4, 2.3);
    this.root.add(this.genomeHelixGroup);

    const nodeGeo = tGeo(new THREE.SphereGeometry(0.16, 10, 8));
    const rungGeo = tGeo(new THREE.BoxGeometry(0.95, 0.05, 0.05));
    const rungMat = tMat(new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 }));
    const heroOrder: HeroId[] = ['drake', 'emily', 'kai', 'brian', 'mark'];
    for (const hId of heroOrder) {
      this.genomeStrandNodes.push({ heroId: hId, mats: [], meshes: [] });
    }
    for (let i = 0; i < 15; i++) {
      const heroIdx = Math.floor(i / 3);
      const strand = this.genomeStrandNodes[heroIdx];
      const y = -1.35 + i * 0.22;
      const angle = i * 0.68;
      const m1 = tMat(new THREE.MeshBasicMaterial({ color: 0x64748b }));
      const m2 = tMat(new THREE.MeshBasicMaterial({ color: 0x64748b }));
      const n1 = new THREE.Mesh(nodeGeo, m1); n1.position.set(Math.cos(angle) * 0.56, y, Math.sin(angle) * 0.56);
      const n2 = new THREE.Mesh(nodeGeo, m2); n2.position.set(-Math.cos(angle) * 0.56, y, -Math.sin(angle) * 0.56);
      const rung = new THREE.Mesh(rungGeo, rungMat); rung.position.set(0, y, 0); rung.rotation.y = -angle;
      this.genomeHelixGroup.add(n1, n2, rung);
      strand.mats.push(m1, m2);
      strand.meshes.push(n1, n2);
    }

    // Confession Glowing Holo-Table (4 vault fragments → SUBLEVEL -30 map)
    this.confessionTableGroup = new THREE.Group();
    this.confessionTableGroup.position.set(-2.6, 0.92, -1.6);
    const tableSlab = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.6, 0.14, 1.4)), tMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 })));
    const tableGlow = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(2.35, 1.15)),
      tMat(new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.18, side: THREE.DoubleSide })),
    );
    tableGlow.rotation.x = -Math.PI * 0.5;
    tableGlow.position.y = 0.08;
    this.confessionTableGroup.add(tableSlab, tableGlow);

    const fragGeo = tGeo(new THREE.BoxGeometry(0.45, 0.05, 0.34));
    const fragColors = [0xf97316, 0x38bdf8, 0xa78bfa, 0xfacc15];
    for (let i = 0; i < 4; i++) {
      const fm = new THREE.Mesh(fragGeo, tMat(new THREE.MeshBasicMaterial({ color: fragColors[i] })));
      fm.visible = false;
      this.confessionTableGroup.add(fm);
      this.confessionFragmentMeshes.push(fm);
    }
    const mapTex = tTex(makeTextTexture('SUBLEVEL -30', 256, 128, '#08121f', '#fde047', '#ef4444', 'bold 28px monospace', 'KILLA TOWER BASE'));
    this.confessionMapMesh = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(1.75, 0.9)),
      tMat(new THREE.MeshBasicMaterial({ map: mapTex, transparent: true, opacity: 0, side: THREE.DoubleSide })),
    );
    this.confessionMapMesh.rotation.x = -Math.PI * 0.5;
    this.confessionMapMesh.position.y = 0.12;
    this.confessionTableGroup.add(this.confessionMapMesh);
    this.root.add(this.confessionTableGroup);

    // Absorbed hero dark-red flicker silhouettes for Confession scene
    const flickerGeo = tGeo(new THREE.CapsuleGeometry(0.32, 1.1, 4, 8));
    heroOrder.slice(0, 4).forEach((hId, idx) => {
      const fm = tMat(new THREE.MeshBasicMaterial({ color: 0x7f1d1d, transparent: true, opacity: 0, depthWrite: false }));
      const mesh = new THREE.Mesh(flickerGeo, fm);
      mesh.position.set(-5.8 + idx * 2.2, 1.0, -4.6);
      mesh.visible = false;
      this.root.add(mesh);
      this.confessionAbsorbedFlickers.push({ heroId: hId, mesh, mat: fm });
    });

    // ─── 3. TRAINING GROUND (East Wing x: 18..38, z: -9..9) ───
    const tgFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(20, 0.6, 18)), darkConcreteMat);
    tgFloor.position.set(28, -0.3, 0);
    this.root.add(tgFloor);
    addBoxCollider('nest_floor_training', 18, 38, -1.5, 0, -9, 9);

    const hazardTex = tTex(makeHazardStripeTexture());
    const hazardMat = tMat(new THREE.MeshBasicMaterial({ map: hazardTex }));
    const matBorder = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(14, 0.4)), hazardMat);
    matBorder.rotation.x = -Math.PI * 0.5;
    matBorder.position.set(28, 0.02, 5.2);
    this.root.add(matBorder);

    const tgMat = new THREE.Mesh(tGeo(new THREE.BoxGeometry(13.5, 0.08, 10.5)), tMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })));
    tgMat.position.set(28, 0.04, -0.5);
    this.root.add(tgMat);

    // Training Ground Reset Switch
    const swPed = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.9, 1.5, 0.6)), steelMat);
    swPed.position.set(20.6, 0.75, 6.2);
    const swButton = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.45, 0.45, 0.16)), tMat(new THREE.MeshBasicMaterial({ color: 0x22c55e })));
    swButton.position.set(20.6, 1.15, 5.88);
    this.root.add(swPed, swButton);

    // Sign above Training Ground entrance
    const tgSignTex = tTex(makeTextTexture('TRAINING GROUND', 256, 64, '#0f172a', '#fb923c', '#f97316', 'bold 26px monospace'));
    const tgSign = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(3.8, 0.95)), tMat(new THREE.MeshBasicMaterial({ map: tgSignTex })));
    tgSign.position.set(18.2, 4.4, 2.0);
    tgSign.rotation.y = -Math.PI * 0.5;
    this.root.add(tgSign);

    // Outer walls for Training Ground
    const tgEastWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.8, 8.2, 18.8)), concreteMat);
    tgEastWall.position.set(38.4, 3.6, 0);
    const tgSouthWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(20.8, 8.2, 0.8)), concreteMat);
    tgSouthWall.position.set(28, 3.6, 9.4);
    this.root.add(tgEastWall, tgSouthWall);
    addBoxCollider('nest_wall_tg_east', 38.0, 39.2, -1, 8, -9.5, 9.8);
    addBoxCollider('nest_wall_tg_south', 18.0, 38.8, -1, 8, 9.0, 9.8);

    // Build 5 Training Dummies (reusing Training Yard's 5 archetypes!)
    const dummyBodyGeo = tGeo(new THREE.CapsuleGeometry(0.38, 1.0, 6, 10));
    const dummyHeadGeo = tGeo(new THREE.SphereGeometry(0.28, 10, 8));
    const dummyShieldGeo = tGeo(new THREE.CylinderGeometry(0.75, 0.75, 1.9, 12, 1, true));
    const dummyRingGeo = tGeo(new THREE.TorusGeometry(0.56, 0.07, 6, 14));
    const barBgGeo = tGeo(new THREE.PlaneGeometry(1.1, 0.14));
    const barBgMat = tMat(new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    const barFillGeo = tGeo(new THREE.PlaneGeometry(1.04, 0.1));
    const barFillMat = tMat(new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));

    const dummySpecs: { id: string; label: string; kind: NestTrainingDummyState['kind']; x: number; z: number; color: number; armor?: number; shield?: boolean }[] = [
      { id: 'nest_d_unarmored', label: 'UNARMORED', kind: 'unarmored', x: 23.0, z: -2.0, color: 0xf8fafc },
      { id: 'nest_d_armored', label: 'ARMORED', kind: 'armored', x: 26.0, z: -2.0, color: 0xfb923c, armor: BALANCE.nest.training.dummyArmoredArmor },
      { id: 'nest_d_shielded', label: 'SHIELDED', kind: 'shielded', x: 29.0, z: -2.0, color: 0x38bdf8, shield: true },
      { id: 'nest_d_attacker', label: 'ATTACKING', kind: 'attacker', x: 32.0, z: -2.0, color: 0xef4444 },
      { id: 'nest_d_fast', label: 'FAST', kind: 'fast', x: 28.0, z: -4.8, color: 0xfacc15 },
    ];
    for (const sp of dummySpecs) {
      const grp = new THREE.Group();
      grp.position.set(sp.x, 0, sp.z);
      const bMat = tMat(new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.55, metalness: 0.25 }));
      const body = new THREE.Mesh(dummyBodyGeo, bMat); body.position.y = 1.0;
      const head = new THREE.Mesh(dummyHeadGeo, bMat); head.position.y = 1.9;
      grp.add(body, head);
      let shieldMesh: THREE.Mesh | null = null;
      if (sp.shield) {
        shieldMesh = new THREE.Mesh(dummyShieldGeo, tMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, side: THREE.DoubleSide })));
        shieldMesh.position.y = 1.1;
        grp.add(shieldMesh);
      }
      let armorRing: THREE.Mesh | null = null;
      if (sp.armor) {
        armorRing = new THREE.Mesh(dummyRingGeo, tMat(new THREE.MeshBasicMaterial({ color: 0xfb923c })));
        armorRing.rotation.x = Math.PI * 0.5;
        armorRing.position.y = 1.25;
        grp.add(armorRing);
      }
      const bg = new THREE.Mesh(barBgGeo, barBgMat); bg.position.y = 2.55;
      const fill = new THREE.Mesh(barFillGeo, barFillMat); fill.position.set(0, 2.55, 0.01);
      grp.add(bg, fill);
      this.root.add(grp);
      this.trainingDummies.push({
        id: sp.id,
        label: sp.label,
        kind: sp.kind,
        position: new THREE.Vector3(sp.x, 0, sp.z),
        homePosition: new THREE.Vector3(sp.x, 0, sp.z),
        hp: BALANCE.nest.training.dummyMaxHealth,
        maxHp: BALANCE.nest.training.dummyMaxHealth,
        armor: sp.armor ?? 0,
        maxArmor: sp.armor ?? 0,
        shieldActive: Boolean(sp.shield),
        respawnTimer: 0,
        attackTimer: BALANCE.nest.training.attackerIntervalSec,
        phase: 0,
        hitFlash: 0,
        group: grp,
        bodyMat: bMat,
        shieldMesh,
        armorRing,
        hpBarFill: fill,
      });
    }

    // ─── 4. TICKET HALL (South Wing x: -24..10, z: 13.5..21.2) ───
    const thFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(34, 0.6, 8.0)), hallFloorMat);
    thFloor.position.set(-7, -0.3, 17.5);
    this.root.add(thFloor);
    addBoxCollider('nest_floor_ticket_hall', -24, 10, -1.5, 0, 13.5, 21.5);

    const thSouthWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(34.8, 8.2, 0.8)), concreteMat);
    thSouthWall.position.set(-7, 3.6, 21.6);
    const thEastWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.8, 8.2, 8.4)), concreteMat);
    thEastWall.position.set(10.2, 3.6, 17.5);
    this.root.add(thSouthWall, thEastWall);
    addBoxCollider('nest_wall_th_south', -24.5, 10.6, -1, 8, 21.2, 22.0);
    addBoxCollider('nest_wall_th_east', 9.8, 10.6, -1, 8, 13.5, 21.6);

    // "SHELTER: OPEN" sign
    const shelterTex = tTex(makeTextTexture('SHELTER: OPEN', 256, 64, '#06281e', '#6ee7b7', '#34d399', 'bold 28px monospace'));
    const shelterSign = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(3.8, 0.95)), tMat(new THREE.MeshBasicMaterial({ map: shelterTex })));
    shelterSign.position.set(-6.0, 3.8, 21.15);
    shelterSign.rotation.y = Math.PI;
    this.root.add(shelterSign);

    // Instanced benches (4), cots (6), stacked blankets (6)
    const benchGeo = tGeo(new THREE.BoxGeometry(2.8, 0.45, 0.65));
    const benches = new THREE.InstancedMesh(benchGeo, woodMat, 4);
    for (let i = 0; i < 4; i++) {
      dummy.position.set(-2.5 + (i % 2) * 5.0, 0.23, 15.8 + Math.floor(i / 2) * 3.0);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      benches.setMatrixAt(i, dummy.matrix);
    }
    benches.instanceMatrix.needsUpdate = true;
    this.root.add(benches);

    const cotGeo = tGeo(new THREE.BoxGeometry(1.1, 0.38, 2.2));
    const cotMat = tMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }));
    const cots = new THREE.InstancedMesh(cotGeo, cotMat, 6);
    const blanketGeo = tGeo(new THREE.BoxGeometry(0.92, 0.14, 0.7));
    const blanketMat = tMat(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92 }));
    const blankets = new THREE.InstancedMesh(blanketGeo, blanketMat, 6);
    for (let i = 0; i < 6; i++) {
      const cx = -18.5 + i * 2.1;
      dummy.position.set(cx, 0.19, 18.6);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      cots.setMatrixAt(i, dummy.matrix);
      dummy.position.set(cx, 0.45, 19.2);
      dummy.updateMatrix();
      blankets.setMatrixAt(i, dummy.matrix);
    }
    cots.instanceMatrix.needsUpdate = true;
    blankets.instanceMatrix.needsUpdate = true;
    this.root.add(cots, blankets);

    // Small kitchen counter & supplies shelf
    const kitchen = new THREE.Mesh(tGeo(new THREE.BoxGeometry(4.2, 0.95, 1.0)), steelMat);
    kitchen.position.set(6.5, 0.47, 19.8);
    const shelf = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.8, 2.2, 3.2)), woodMat);
    shelf.position.set(9.4, 1.1, 16.5);
    this.root.add(kitchen, shelf);

    // Partition walls between Platform and Ticket Hall with two wide openings (no dead ends!)
    const partL = new THREE.Mesh(tGeo(new THREE.BoxGeometry(6, 5.2, 0.45)), concreteMat); partL.position.set(-15, 2.6, 13.5);
    const partR = new THREE.Mesh(tGeo(new THREE.BoxGeometry(6, 5.2, 0.45)), concreteMat); partR.position.set(7.5, 2.6, 13.5);
    this.root.add(partL, partR);
    addBoxCollider('nest_part_th_l', -18, -12, 0, 5.2, 13.25, 13.75);
    addBoxCollider('nest_part_th_r', 4.5, 10.5, 0, 5.2, 13.25, 13.75);

    // ─── 5. CREW QUARTERS (West Wing x: -39..-18, z: -12..21.5) ───
    const cqFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(21, 0.6, 33.5)), tileFloorMat);
    cqFloor.position.set(-28.5, -0.3, 4.75);
    this.root.add(cqFloor);
    addBoxCollider('nest_floor_crew', -39, -18, -1.5, 0, -12, 21.5);

    const cqWestWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.8, 8.2, 34)), concreteMat);
    cqWestWall.position.set(-39.2, 3.6, 4.75);
    const cqSouthWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(21, 8.2, 0.8)), concreteMat);
    cqSouthWall.position.set(-28.5, 3.6, 21.6);
    this.root.add(cqWestWall, cqSouthWall);
    addBoxCollider('nest_wall_cq_west', -39.6, -38.8, -1, 8, -12, 21.8);
    addBoxCollider('nest_wall_cq_south', -39.2, -18, -1, 8, 21.2, 22.0);

    // 5 small office rooms along west side of corridor (x: -38.5..-29)
    const crewDefs: { id: 'drake' | 'emily' | 'kai' | 'brian' | 'mark'; plate: string; z: number }[] = [
      { id: 'drake', plate: 'DRAKE', z: -7.5 },
      { id: 'emily', plate: 'EMILY', z: -1.5 },
      { id: 'kai', plate: 'KAI', z: 4.5 },
      { id: 'brian', plate: 'BRIAN', z: 10.5 },
      { id: 'mark', plate: 'MARK', z: 16.5 },
    ];
    const roomDividerGeo = tGeo(new THREE.BoxGeometry(9.5, 4.8, 0.35));
    const roomDoorGeo = tGeo(new THREE.BoxGeometry(0.22, 3.0, 2.2));
    const roomDoorMat = tMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.4 }));
    const plateGeo = tGeo(new THREE.PlaneGeometry(1.5, 0.45));

    for (let i = 0; i < crewDefs.length; i++) {
      const cd = crewDefs[i];
      // Horizontal divider wall above/below
      const div = new THREE.Mesh(roomDividerGeo, concreteMat);
      div.position.set(-33.7, 2.4, cd.z - 3.0);
      this.root.add(div);
      addBoxCollider(`nest_crew_div_${cd.id}`, -38.8, -28.9, 0, 5.0, cd.z - 3.2, cd.z - 2.8);

      // Room front wall flanking door
      const fw1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.35, 4.8, 1.9)), concreteMat); fw1.position.set(-29.0, 2.4, cd.z - 2.05);
      const fw2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.35, 4.8, 1.9)), concreteMat); fw2.position.set(-29.0, 2.4, cd.z + 2.05);
      this.root.add(fw1, fw2);
      addBoxCollider(`nest_crew_fw1_${cd.id}`, -29.2, -28.8, 0, 5.0, cd.z - 3.0, cd.z - 1.1);
      addBoxCollider(`nest_crew_fw2_${cd.id}`, -29.2, -28.8, 0, 5.0, cd.z + 1.1, cd.z + 3.0);

      // Door plate
      const pTex = tTex(makeTextTexture(cd.plate, 192, 64, '#0f172a', '#e2e8f0', '#64748b', 'bold 30px monospace'));
      const plate = new THREE.Mesh(plateGeo, tMat(new THREE.MeshBasicMaterial({ map: pTex })));
      plate.position.set(-28.78, 3.45, cd.z);
      plate.rotation.y = Math.PI * 0.5;
      this.root.add(plate);

      // Door slab + collider
      const doorMesh = new THREE.Mesh(roomDoorGeo, roomDoorMat);
      doorMesh.position.set(-29.0, 1.5, cd.z);
      this.root.add(doorMesh);
      const dCol = addBoxCollider(`nest_crew_door_${cd.id}`, -29.25, -28.75, 0, 3.2, cd.z - 1.1, cd.z + 1.1);

      // Ceiling light panel inside room (lit when spared!)
      const rLightMat = tMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      const rLight = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.4, 0.12, 1.4)), rLightMat);
      rLight.position.set(-33.5, 4.4, cd.z);
      this.root.add(rLight);

      // Faint dark-red under-door glow when absorbed
      const ugMat = tMat(new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      const ugMesh = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(1.8, 2.2)), ugMat);
      ugMesh.rotation.x = -Math.PI * 0.5;
      ugMesh.position.set(-28.2, 0.03, cd.z);
      this.root.add(ugMesh);

      // Personal room decor (visible when spared!)
      const decor = new THREE.Group();
      decor.position.set(-33.5, 0, cd.z);
      if (cd.id === 'drake') {
        const gCase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.45, 0.25, 1.35)), tMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })));
        gCase.position.set(-1.5, 0.13, -0.6);
        const notes = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.7, 0.55, 0.6)), tMat(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 })));
        notes.position.set(-0.2, 0.28, 1.1);
        decor.add(gCase, notes);
      } else if (cd.id === 'emily') {
        const pcTex = tTex(makePostcardsTexture());
        const pcBoard = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(2.4, 1.8)), tMat(new THREE.MeshBasicMaterial({ map: pcTex })));
        pcBoard.position.set(-4.6, 2.0, 0);
        pcBoard.rotation.y = Math.PI * 0.5;
        decor.add(pcBoard);
      } else if (cd.id === 'kai') {
        const table = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.2, 0.78, 1.2)), woodMat);
        table.position.set(-1.2, 0.39, 0);
        const cbTex = tTex(makeChessboardTexture());
        const board = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(0.9, 0.9)), tMat(new THREE.MeshBasicMaterial({ map: cbTex })));
        board.rotation.x = -Math.PI * 0.5;
        board.position.set(-1.2, 0.8, 0);
        decor.add(table, board);
      } else if (cd.id === 'brian') {
        const rack = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.4, 2.2, 2.6)), steelMat);
        rack.position.set(-4.4, 1.1, 0);
        const shoeGeo = tGeo(new THREE.BoxGeometry(0.28, 0.18, 0.42));
        const shoeMat = tMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }));
        const shoes = new THREE.InstancedMesh(shoeGeo, shoeMat, 8);
        for (let s = 0; s < 8; s++) {
          dummy.position.set(-4.2, 0.45 + Math.floor(s / 4) * 0.7, -0.9 + (s % 4) * 0.6);
          dummy.updateMatrix();
          shoes.setMatrixAt(s, dummy.matrix);
        }
        shoes.instanceMatrix.needsUpdate = true;
        const stoppedClock = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16)), tMat(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })));
        stoppedClock.rotation.z = Math.PI * 0.5;
        stoppedClock.position.set(-4.6, 2.9, 0);
        decor.add(rack, shoes, stoppedClock);
      } else if (cd.id === 'mark') {
        // Cape rack with Mark's torn red cape hanging when spared
        const capeRack = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.2, 2.0, 2.4)), steelMat);
        capeRack.position.set(-4.2, 1.0, 0);
        const capeHanging = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.14, 1.45, 0.88)),
          tMat(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9 })),
        );
        capeHanging.position.set(-4.02, 1.12, -0.35);
        decor.add(capeRack, capeHanging);
      }
      decor.visible = false;
      this.root.add(decor);

      this.crewRooms.push({
        heroId: cd.id,
        zCenter: cd.z,
        doorMesh,
        doorColliderId: dCol.id,
        doorCollider: dCol,
        roomLightMesh: rLightMat,
        underGlowMesh: ugMesh,
        underGlowMat: ugMat,
        decorGroup: decor,
        status: 'locked',
      });
    }

    // ─── 6. THE MEMORY WALL (North-East Alcove x: 18..28, z: -18..-9) ───
    const mwFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(11, 0.6, 10)), darkConcreteMat);
    mwFloor.position.set(23.2, -0.3, -13.5);
    this.root.add(mwFloor);
    addBoxCollider('nest_floor_memory_wall', 17.8, 28.6, -1.5, 0, -18.5, -8.5);

    const mwBackWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(11.4, 7.6, 0.8)), concreteMat);
    mwBackWall.position.set(23.2, 3.6, -18.4);
    this.root.add(mwBackWall);
    addBoxCollider('nest_wall_mw_back', 17.8, 28.8, -1, 8, -18.8, -18.0);

    // Bare cork pinboard & empty shelves
    const bareCork = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 2.4, 0.16)), tMat(new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.96 })));
    bareCork.position.set(23.2, 2.3, -17.9);
    const mwShelf1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 0.16, 0.6)), woodMat); mwShelf1.position.set(23.2, 0.95, -17.65);
    const mwShelf2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 0.16, 0.6)), woodMat); mwShelf2.position.set(23.2, 0.35, -17.65);
    this.root.add(bareCork, mwShelf1, mwShelf2);

    this.memoryWallTex = tTex(makeTextTexture('MEMORIES: 0 / 5', 256, 64, '#0f172a', '#cbd5e1', '#64748b', 'bold 26px monospace'));
    this.memoryWallPlaqueMat = tMat(new THREE.MeshBasicMaterial({ map: this.memoryWallTex }));
    this.memoryWallPlaqueMesh = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(3.2, 0.8)), this.memoryWallPlaqueMat);
    this.memoryWallPlaqueMesh.position.set(23.2, 4.1, -17.85);
    this.root.add(this.memoryWallPlaqueMesh);

    // Lit Exit back to Meridian City
    const exitSignTex = tTex(makeTextTexture('EXIT · MERIDIAN', 256, 64, '#062c1e', '#a7f3d0', '#10b981', 'bold 24px monospace'));
    const exitArch = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.2, 3.8, 0.4)), steelMat);
    exitArch.position.set(15.6, 1.9, 12.2);
    const exitSign = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(2.8, 0.7)), tMat(new THREE.MeshBasicMaterial({ map: exitSignTex })));
    exitSign.position.set(15.6, 3.45, 11.95);
    exitSign.rotation.y = Math.PI;
    this.root.add(exitArch, exitSign);

    // ─── NPCs ───
    const makeNpc = (bodyColor: number, headColor: number, coatColor?: number) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(tGeo(new THREE.CapsuleGeometry(0.28, 0.9, 5, 8)), tMat(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.72 })));
      body.position.y = 0.95;
      const head = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.24, 10, 8)), tMat(new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.65 })));
      head.position.y = 1.72;
      grp.add(body, head);
      if (coatColor !== undefined) {
        const coat = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.26, 0.36, 0.78, 8)), tMat(new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.8 })));
        coat.position.y = 0.72;
        grp.add(coat);
      }
      return { grp, head };
    };

    const hale = makeNpc(0xe2e8f0, 0xd9ad8e, 0xf1f5f9);
    hale.grp.position.set(-2.4, 0, -3.2);
    this.root.add(hale.grp);
    this.haleGroup = hale.grp;
    this.haleHead = hale.head;

    const drake = makeNpc(0xf97316, 0xd69e72, 0x1e293b);
    drake.grp.position.set(4.5, 0, -4.2);
    drake.grp.visible = false;
    this.root.add(drake.grp);
    this.drakeGroup = drake.grp;

    const emily = makeNpc(0x38bdf8, 0xdcb49a, 0x0f172a);
    emily.grp.position.set(9.8, 0, 1.5);
    emily.grp.visible = false;
    this.root.add(emily.grp);
    this.emilyGroup = emily.grp;

    const kai = makeNpc(0xa78bfa, 0xc68b59, 0x1e1b4b);
    kai.grp.position.set(-7.5, 0, -4.2);
    kai.grp.visible = false;
    this.root.add(kai.grp);
    this.kaiGroup = kai.grp;

    const brian = makeNpc(0xfacc15, 0xd9a886, 0xca8a04);
    brian.grp.position.set(0, -0.95, -6.35);
    brian.grp.visible = false;
    this.root.add(brian.grp);
    this.brianGroup = brian.grp;

    const mark = makeNpc(0x38bdf8, 0xd4a373, 0x1e293b);
    mark.grp.position.set(-24.5, 0, 16.5);
    mark.grp.visible = false;
    this.markBandageMesh = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(0.54, 0.16, 0.32)),
      tMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })),
    );
    this.markBandageMesh.position.set(0, 1.28, 0);
    mark.grp.add(this.markBandageMesh);
    this.root.add(mark.grp);
    this.markGroup = mark.grp;

    // Pooled Brian yellow blur after-images
    const ghostGeo = tGeo(new THREE.CapsuleGeometry(0.24, 0.85, 4, 6));
    for (let i = 0; i < 6; i++) {
      const gm = tMat(new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, depthWrite: false }));
      const mesh = new THREE.Mesh(ghostGeo, gm);
      mesh.visible = false;
      this.root.add(mesh);
      this.brianAfterImages.push({ mesh, mat: gm });
    }

    // Ignite Lesson Training Drone
    this.trainingDroneGroup = new THREE.Group();
    const dCore = new THREE.Mesh(tGeo(new THREE.OctahedronGeometry(0.42, 0)), tMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b })));
    const dRing = new THREE.Mesh(tGeo(new THREE.TorusGeometry(0.62, 0.05, 6, 16)), tMat(new THREE.MeshBasicMaterial({ color: 0xfef08a })));
    this.trainingDroneGroup.add(dCore, dRing);
    this.trainingDroneGroup.visible = false;
    this.root.add(this.trainingDroneGroup);

    // Station glowing floor rings
    const ringGeo = tGeo(new THREE.RingGeometry(0.9, 1.15, 24));
    for (const def of STATION_DEFS) {
      const color =
        def.id === 'exit_city' ? 0x10b981
        : def.id === 'news_terminal' ? 0xef4444
        : def.id === 'genome_map' ? 0xa78bfa
        : def.id === 'rest_cot' ? 0x38bdf8
        : def.id === 'reset_dummies' ? 0x22c55e
        : 0xf59e0b;
      const mat = tMat(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.48, side: THREE.DoubleSide }));
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(def.x, 0.04, def.z);
      this.root.add(mesh);
      this.stationRings.push({ mesh, mat, def });
    }
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.dialogue.setAudioAdapter(adapter);
  }

  public setActive(active: boolean, playFirstVisitCutscene: boolean): void {
    if (active === this.active) return;
    this.active = active;
    this.root.visible = active;

    if (active) {
      for (const c of this.colliders) {
        if (c.id.startsWith('nest_crew_door_')) {
          const room = this.crewRooms.find((r) => r.doorColliderId === c.id);
          if (room && room.status === 'spared') continue;
        }
        this.collision.addBox(c);
      }
      if (playFirstVisitCutscene) {
        this.cutsceneActive = true;
        this.dialogue.enqueueSequence(HALES_HIDEOUT_INTRO_LINES, () => {
          this.cutsceneActive = false;
        });
      }
    } else {
      for (const c of this.colliders) {
        this.collision.removeBox(c.id);
      }
      this.dialogue.clear();
      this.cutsceneActive = false;
      this.talkingTo = 'none';
      this.confessionActive = false;
    }
  }

  public setTimeOfDay(t: number): void {
    this.timeOfDay = ((t % 1) + 1) % 1;
  }

  public getTimeOfDay(): number {
    return this.timeOfDay;
  }

  public getDayPhase(): NestDayPhase {
    return getNestDayPhase(this.timeOfDay);
  }

  public getClockText(): string {
    return formatNestClock(this.timeOfDay);
  }

  public setDayCyclePaused(paused: boolean): void {
    this.dayCyclePaused = paused;
  }

  public isDayCyclePaused(): boolean {
    return this.dayCyclePaused;
  }

  public triggerRestMorningSkip(): void {
    this.timeOfDay = BALANCE.nest.morningResetTime;
    this.restFadeTimer = BALANCE.nest.restFadeDurationSec;
  }

  public getRestFadeAlpha(): number {
    if (this.restFadeTimer <= 0) return 0;
    const half = BALANCE.nest.restFadeDurationSec * 0.5;
    if (this.restFadeTimer > half) {
      return 1 - (this.restFadeTimer - half) / half;
    }
    return this.restFadeTimer / half;
  }

  public setToneCounts(counts: ToneCounts): void {
    this.toneCounts = { ...counts };
  }

  public setHaleConfession(choice: HaleConfessionChoice | null): void {
    this.haleConfession = choice;
  }

  public setPostVaultFirstVisitPending(pending: boolean): void {
    this.postVaultFirstVisitPending = pending;
  }

  public setMemoryWallCount(count: number): void {
    if (!this.memoryWallPlaqueMat) return;
    if (this.memoryWallTex) {
      this.memoryWallTex.dispose();
    }
    this.memoryWallTex = makeTextTexture(
      `MEMORIES: ${count} / ${BALANCE.nest.memoryWallCapacity}`,
      256,
      64,
      '#0f172a',
      count > 0 ? '#fde68a' : '#cbd5e1',
      count > 0 ? '#f59e0b' : '#64748b',
      'bold 26px monospace',
    );
    this.textures.push(this.memoryWallTex);
    this.memoryWallPlaqueMat.map = this.memoryWallTex;
    this.memoryWallPlaqueMat.needsUpdate = true;
  }

  public setCrewRoomStatus(heroId: 'drake' | 'emily' | 'kai' | 'brian' | 'mark', status: 'locked' | 'spared' | 'absorbed'): void {
    const room = this.crewRooms.find((r) => r.heroId === heroId);
    if (!room) return;
    room.status = status;
    if (status === 'spared') {
      room.doorMesh.rotation.y = Math.PI * 0.48;
      room.doorMesh.position.set(-28.1, 1.5, room.zCenter + 0.9);
      room.roomLightMesh.color.setHex(0xfde68a);
      room.underGlowMat.opacity = 0;
      room.decorGroup.visible = true;
      if (this.active) this.collision.removeBox(room.doorColliderId);
    } else if (status === 'absorbed') {
      room.doorMesh.rotation.y = 0;
      room.doorMesh.position.set(-29.0, 1.5, room.zCenter);
      room.roomLightMesh.color.setHex(0x1f0a0a);
      room.underGlowMat.opacity = 0.38;
      room.decorGroup.visible = false;
      if (this.active) this.collision.addBox(room.doorCollider);
    } else {
      room.doorMesh.rotation.y = 0;
      room.doorMesh.position.set(-29.0, 1.5, room.zCenter);
      room.roomLightMesh.color.setHex(0x0f172a);
      room.underGlowMat.opacity = 0;
      room.decorGroup.visible = false;
      if (this.active) this.collision.addBox(room.doorCollider);
    }
  }

  public getCrewStatuses(): Record<'drake' | 'emily' | 'kai' | 'brian' | 'mark', 'locked' | 'spared' | 'absorbed'> {
    const out: Record<'drake' | 'emily' | 'kai' | 'brian' | 'mark', 'locked' | 'spared' | 'absorbed'> = {
      drake: 'locked',
      emily: 'locked',
      kai: 'locked',
      brian: 'locked',
      mark: 'locked',
    };
    for (const r of this.crewRooms) {
      out[r.heroId] = r.status;
    }
    return out;
  }

  public syncGenomeHelix(heroChoices: Record<string, 'spared' | 'absorbed'>, wokenStrands?: readonly string[]): void {
    const wokenSet = new Set(wokenStrands ?? []);
    for (const strand of this.genomeStrandNodes) {
      const outcome = heroChoices[strand.heroId];
      const color =
        outcome === 'spared' ? 0xfbbf24
        : outcome === 'absorbed' ? 0x991b1b
        : 0x64748b;
      for (const m of strand.mats) {
        m.color.setHex(color);
      }
      if (outcome && !wokenSet.has(strand.heroId)) {
        this.genomePulseTimers[strand.heroId] = 2.6;
      }
    }
    this.setCrewRoomStatus('drake', heroChoices.drake ?? 'locked');
    this.setCrewRoomStatus('emily', heroChoices.emily ?? 'locked');
    this.setCrewRoomStatus('kai', heroChoices.kai ?? 'locked');
    this.setCrewRoomStatus('brian', heroChoices.brian ?? 'locked');
    this.setCrewRoomStatus('mark', this.markOutcome ?? 'locked');
  }

  public setDrakeOutcome(outcome: 'spared' | 'absorbed' | null): void {
    this.drakeOutcome = outcome;
    this.drakeSparedVisible = outcome === 'spared';
    this.drakeGroup.visible = this.drakeSparedVisible;
    this.setCrewRoomStatus('drake', outcome ?? 'locked');
  }

  public setEmilyOutcome(outcome: 'spared' | 'absorbed' | null, blinkstormDone: boolean): void {
    this.emilyOutcome = outcome;
    this.blinkstormDone = blinkstormDone;
    this.emilySparedVisible = outcome === 'spared' && blinkstormDone;
    this.emilyGroup.visible = this.emilySparedVisible;
    this.setCrewRoomStatus('emily', outcome ?? 'locked');
  }

  public setKaiOutcome(outcome: 'spared' | 'absorbed' | null, hollowCityDone: boolean): void {
    this.kaiOutcome = outcome;
    this.hollowCityDone = hollowCityDone;
    this.kaiSparedVisible = outcome === 'spared' && hollowCityDone;
    this.kaiGroup.visible = this.kaiSparedVisible;
    this.setCrewRoomStatus('kai', outcome ?? 'locked');
  }

  public setBrianOutcome(outcome: 'spared' | 'absorbed' | null, zeroSecondDone: boolean): void {
    this.brianOutcome = outcome;
    this.zeroSecondDone = zeroSecondDone;
    this.brianSparedVisible = outcome === 'spared' && zeroSecondDone;
    this.brianGroup.visible = this.brianSparedVisible;
    this.setCrewRoomStatus('brian', outcome ?? 'locked');
  }

  public setMarkOutcome(outcome: 'spared' | 'absorbed' | null, woundStage?: number): void {
    this.markOutcome = outcome;
    this.markSparedVisible = outcome === 'spared';
    this.markGroup.visible = this.markSparedVisible;
    if (typeof woundStage === 'number') {
      this.markWoundStage = Math.max(0, Math.min(4, Math.floor(woundStage)));
    }
    this.markBandageMesh.visible = this.markSparedVisible && this.markWoundStage < 4;
    this.markBandageMesh.scale.y = Math.max(0.35, 1.0 - (this.markWoundStage - 1) * 0.22);
    this.setCrewRoomStatus('mark', outcome ?? 'locked');
  }

  public queueIgniteLesson(pending: boolean): void {
    this.igniteLessonPending = pending;
  }

  public isTrainingDroneActive(): boolean {
    return this.igniteLessonStage === 'catch_drone' && this.trainingDroneGroup.visible;
  }

  public getTrainingDronePosition(): THREE.Vector3 {
    return this.trainingDroneGroup.position;
  }

  public completeTrainingDroneCatch(): void {
    this.igniteLessonStage = 'inactive';
    this.trainingDroneGroup.visible = false;
    this.igniteLessonPending = false;
    this.onIgniteLessonComplete?.();
  }

  public isInputBlocked(): boolean {
    return this.cutsceneActive || this.talkingTo !== 'none' || this.confessionActive || this.dialogue.isActive();
  }

  public isConfessionActive(): boolean {
    return this.confessionActive;
  }

  public isConfessionWaitingChoice(): boolean {
    return this.confessionWaitingChoice;
  }

  public getActiveDialogue(): DialogueLineState | null {
    return this.dialogue.getCurrentState();
  }

  public getNearestStationPrompt(): { station: HideoutStationId; label: string } | null {
    return this.nearestStation;
  }

  public getActiveSpaceName(pos: THREE.Vector3): string {
    if (pos.x < -18) return 'Crew Quarters';
    if (pos.x > 18 && pos.z < -8.5) return 'Memory Wall';
    if (pos.x > 18) return 'Training Ground';
    if (pos.z > 13.5) return 'Ticket Hall';
    if (pos.x < -1.5 && pos.z < 5.2) return "Hale's Lab";
    return 'The Platform';
  }

  // ─── Confession Interlude ───
  public startConfession(): void {
    this.confessionActive = true;
    this.confessionPhase = 'intro';
    this.confessionSlideT = 0;
    this.confessionWaitingChoice = false;
    this.timeOfDay = 0.96; // NIGHT for canon scene
    this.dayCyclePaused = true;

    const starts = [
      new THREE.Vector3(-0.95, 0.12, -0.45),
      new THREE.Vector3(0.95, 0.12, -0.45),
      new THREE.Vector3(-0.95, 0.12, 0.45),
      new THREE.Vector3(0.95, 0.12, 0.45),
    ];
    for (let i = 0; i < this.confessionFragmentMeshes.length; i++) {
      this.confessionFragmentMeshes[i].visible = true;
      this.confessionFragmentMeshes[i].position.copy(starts[i]);
    }
    // Position spared heroes listening in background; absorbed flicker dark red
    if (this.drakeSparedVisible) this.drakeGroup.position.set(1.6, 0, -4.6);
    if (this.emilySparedVisible) this.emilyGroup.position.set(-5.8, 0, -2.5);
    if (this.kaiSparedVisible) this.kaiGroup.position.set(-4.8, 0, -4.9);
    if (this.brianSparedVisible) this.brianGroup.position.set(2.8, 0, -3.5);

    const outcomeMap: Record<HeroId, 'spared' | 'absorbed' | null> = {
      drake: this.drakeOutcome,
      emily: this.emilyOutcome,
      kai: this.kaiOutcome,
      brian: this.brianOutcome,
      mark: this.markOutcome,
    };
    for (const fl of this.confessionAbsorbedFlickers) {
      fl.mesh.visible = outcomeMap[fl.heroId] === 'absorbed';
    }

    this.dialogue.enqueueSequence(NEST_CONFESSION_INTRO_LINES, () => {
      this.confessionPhase = 'choice';
      this.confessionWaitingChoice = true;
      this.onConfessionChoiceNeeded?.();
    });
  }

  public finishConfessionChoice(choice: HaleConfessionChoice): void {
    this.confessionWaitingChoice = false;
    this.confessionPhase = 'response';
    this.haleConfession = choice;
    this.dialogue.enqueueSequence(NEST_CONFESSION_RESPONSE_LINES[choice], () => {
      this.confessionActive = false;
      this.confessionPhase = 'idle';
      this.dayCyclePaused = false;
      for (const fl of this.confessionAbsorbedFlickers) {
        fl.mesh.visible = false;
      }
      this.onConfessionComplete?.(choice);
    });
  }

  // ─── Dialogue Actions ───
  public startHaleAdvice(act2Completed: readonly Act2MissionId[], filesCount: number): void {
    this.talkingTo = 'hale';
    this.haleTargetYaw = 0.4;

    if (this.igniteLessonPending && this.igniteLessonStage === 'inactive') {
      this.igniteLessonStage = 'explain';
      this.dialogue.enqueueSequence(
        [
          { id: 'nest_ignite_lesson_1', speaker: 'HALE', mode: 'cutscene', cameraShotId: 'hale_closeup', text: 'Your Ember gauge is awake. When it hits full, Ignite lets you catch things faster than your eyes.' },
          { id: 'nest_ignite_lesson_2', speaker: 'HALE', mode: 'cutscene', cameraShotId: 'hale_closeup', text: 'Hold G and tag the fast drone I just launched over the platform.' },
        ],
        () => {
          this.igniteLessonStage = 'catch_drone';
          this.trainingDroneGroup.visible = true;
          this.onIgniteLessonChargeGauge?.();
          this.talkingTo = 'none';
        },
      );
      return;
    }

    const lines: DialogueScriptLine[] = [];
    if (this.postVaultFirstVisitPending) {
      this.postVaultFirstVisitPending = false;
      this.onPostVaultFirstVisitShown?.();
      lines.push({
        id: 'nest_hale_post_vault_1',
        speaker: 'HALE',
        mode: 'cutscene',
        cameraShotId: 'hale_closeup',
        text: HALE_POST_VAULT_FIRST_VISIT_LINE,
      });
      if (this.haleConfession) {
        lines.push({
          id: `nest_hale_post_vault_${this.haleConfession}`,
          speaker: 'HALE',
          mode: 'cutscene',
          cameraShotId: 'hale_closeup',
          text: HALE_POST_VAULT_CONFESSION_LINES[this.haleConfession],
        });
      }
      this.dialogue.enqueueSequence(lines, () => {
        this.talkingTo = 'none';
      });
      return;
    }
    if (this.haleConfession) {
      const followups = NEST_HALE_POST_CONFESSION_LINES[this.haleConfession];
      lines.push({ id: `nest_hale_post_${this.haleConfession}_${this.haleIdleIndex}`, speaker: 'HALE', mode: 'cutscene', cameraShotId: 'hale_closeup', text: followups[this.haleIdleIndex % followups.length] });
      this.haleIdleIndex++;
    } else if (this.drakeOutcome === 'absorbed' && this.haleIdleIndex % 3 === 0) {
      lines.push(...HIDEOUT_HALE_DRAKE_ABSORBED_LINES);
      this.haleIdleIndex++;
    } else if (this.emilyOutcome === 'absorbed' && this.haleIdleIndex % 3 === 1) {
      lines.push(...HIDEOUT_HALE_EMILY_ABSORBED_LINES);
      this.haleIdleIndex++;
    } else if (this.kaiOutcome === 'absorbed' && this.haleIdleIndex % 3 === 2) {
      lines.push(...HIDEOUT_HALE_KAI_ABSORBED_LINES);
      this.haleIdleIndex++;
    } else if (this.markOutcome === 'spared' && this.haleIdleIndex % 5 === 0) {
      NEST_HALE_MARK_SPARED_LINES.forEach((t, idx) =>
        lines.push({ id: `nest_hale_mark_spared_${idx}`, speaker: 'HALE', mode: 'cutscene', cameraShotId: 'hale_closeup', text: t }),
      );
      this.haleIdleIndex++;
    } else if (this.markOutcome === 'absorbed' && this.haleIdleIndex % 5 === 0) {
      NEST_HALE_MARK_ABSORBED_LINES.forEach((t, idx) =>
        lines.push({ id: `nest_hale_mark_absorbed_${idx}`, speaker: 'HALE', mode: 'cutscene', cameraShotId: 'hale_closeup', text: t }),
      );
      this.haleIdleIndex++;
    } else if (this.brianOutcome === 'absorbed' && this.haleIdleIndex % 4 === 0) {
      lines.push(...HIDEOUT_HALE_BRIAN_ABSORBED_LINES);
      this.haleIdleIndex++;
    } else if (this.hollowCityDone && this.haleIdleIndex === 0) {
      lines.push(...HIDEOUT_HALE_HOLLOW_FIRST_LINES);
      this.haleIdleIndex++;
    } else if (this.zeroSecondDone && this.haleIdleIndex === 1) {
      lines.push(HIDEOUT_HALE_MANIFEST_LINE);
      this.haleIdleIndex++;
    } else if (this.drakeOutcome === 'spared' && this.haleIdleIndex === 2) {
      lines.push(HIDEOUT_HALE_D12_LINE);
      this.haleIdleIndex++;
    } else if (this.haleIdleIndex % 2 === 0) {
      const text = NEST_HALE_IDLE_LINES[this.haleIdleIndex % NEST_HALE_IDLE_LINES.length];
      lines.push({ id: `nest_hale_idle_${this.haleIdleIndex}`, speaker: 'HALE', mode: 'cutscene', cameraShotId: 'hale_closeup', text });
      this.haleIdleIndex++;
    } else {
      lines.push(getHaleHideoutAdviceLine([...act2Completed], filesCount));
      this.haleIdleIndex++;
    }
    this.dialogue.enqueueSequence(lines, () => {
      this.talkingTo = 'none';
    });
  }

  private startResidentTalk(hero: 'drake' | 'emily' | 'kai' | 'brian'): void {
    this.talkingTo = hero;
    const pack = NEST_RESIDENT_DIALOGUE[hero];
    let text: string;
    if (this.haleConfession && this.residentIdleIndex[hero] === 0) {
      text = pack.postConfessionLines[this.haleConfession];
    } else if (this.residentIdleIndex[hero] % 3 === 2) {
      text = pack.toneReactions[getDominantTone(this.toneCounts)];
    } else {
      text = pack.idleLines[this.residentIdleIndex[hero] % pack.idleLines.length];
    }
    this.residentIdleIndex[hero]++;
    this.dialogue.enqueueSequence(
      [{ id: `nest_resident_${hero}_${this.residentIdleIndex[hero]}`, speaker: pack.speaker, mode: 'cutscene', text }],
      () => {
        this.talkingTo = 'none';
      },
    );
  }

  public startDrakeTalk(): void { this.startResidentTalk('drake'); }
  public startEmilyTalk(): void { this.startResidentTalk('emily'); }
  public startKaiTalk(): void { this.startResidentTalk('kai'); }
  public startBrianTalk(): void { this.startResidentTalk('brian'); }

  public startMarkTalk(): void {
    this.talkingTo = 'mark';
    let text: string;
    if (this.drakeOutcome === 'spared' && this.markIdleIndex === 1) {
      text = NEST_MARK_DRAKE_LINE;
    } else if (this.markIdleIndex % 3 === 2) {
      text = NEST_MARK_TONE_LINES[getDominantTone(this.toneCounts)];
    } else {
      text = NEST_MARK_IDLE_LINES[this.markIdleIndex % NEST_MARK_IDLE_LINES.length];
    }
    this.markIdleIndex++;
    this.dialogue.enqueueSequence(
      [{ id: `nest_resident_mark_${this.markIdleIndex}`, speaker: 'MARK', mode: 'cutscene', text }],
      () => {
        this.talkingTo = 'none';
      },
    );
  }

  public advanceDialogue(): void {
    if (!this.dialogue.isActive()) return;
    this.dialogue.advance();
  }

  // ─── Training Ground Actions ───
  public getTrainingDummies(): readonly NestTrainingDummyState[] {
    return this.trainingDummies;
  }

  public hitTrainingDummyNear(origin: THREE.Vector3, radius: number, damage: number, isBlazeOrHeavy = false, isCry = false): boolean {
    let hitAny = false;
    for (const d of this.trainingDummies) {
      if (d.hp <= 0) continue;
      if (d.position.distanceTo(origin) > radius + 0.9) continue;
      let dealt = damage;
      if (d.shieldActive) {
        if (isCry) {
          d.shieldActive = false;
          if (d.shieldMesh) d.shieldMesh.visible = false;
        } else {
          dealt *= 0.25;
        }
      }
      if (d.armor > 0) {
        const armorDmg = isBlazeOrHeavy ? dealt * 1.4 : dealt * 0.45;
        d.armor = Math.max(0, d.armor - armorDmg);
        if (d.armor <= 0 && d.armorRing) d.armorRing.visible = false;
        dealt *= d.armor > 0 ? 0.4 : 1.0;
      }
      d.hp = Math.max(0, d.hp - dealt);
      d.hitFlash = 0.2;
      this.trainingComboCount = (this.trainingComboCount % 5) + 1;
      if (this.trainingComboCount > this.trainingMaxCombo) this.trainingMaxCombo = this.trainingComboCount;
      this.trainingComboTimer = BALANCE.nest.training.comboWindowMs / 1000;
      this.trainingTotalDamage += dealt;
      this.trainingDamageLog.push({ t: this.elapsed, dmg: dealt });
      if (d.hp <= 0) {
        d.respawnTimer = BALANCE.nest.training.dummyRespawnDelaySec;
        d.group.visible = false;
      }
      hitAny = true;
    }
    return hitAny;
  }

  public recordTrainingParry(): void {
    this.trainingParryCount++;
  }

  public resetTrainingDummies(): void {
    if (this.trainingResetCooldown > 0) return;
    this.trainingResetCooldown = BALANCE.nest.training.resetSwitchCooldownSec;
    this.trainingComboCount = 0;
    this.trainingComboTimer = 0;
    this.trainingParryCount = 0;
    this.trainingDamageLog = [];
    this.trainingTotalDamage = 0;
    for (const d of this.trainingDummies) {
      d.hp = d.maxHp;
      d.armor = d.maxArmor;
      d.shieldActive = d.kind === 'shielded';
      d.respawnTimer = 0;
      d.group.visible = true;
      d.position.copy(d.homePosition);
      d.group.position.copy(d.homePosition);
      if (d.shieldMesh) d.shieldMesh.visible = d.shieldActive;
      if (d.armorRing) d.armorRing.visible = d.armor > 0;
    }
  }

  public getTrainingTelemetry() {
    const winSec = BALANCE.nest.training.dpsWindowSec;
    const cutoff = this.elapsed - winSec;
    let sum = 0;
    for (let i = this.trainingDamageLog.length - 1; i >= 0; i--) {
      if (this.trainingDamageLog[i].t < cutoff) break;
      sum += this.trainingDamageLog[i].dmg;
    }
    const maxWin = BALANCE.nest.training.comboWindowMs / 1000;
    return {
      comboCount: this.trainingComboCount,
      maxCombo: this.trainingMaxCombo,
      comboWindowRatio: maxWin > 0 ? Math.max(0, Math.min(1, this.trainingComboTimer / maxWin)) : 0,
      parryCount: this.trainingParryCount,
      dps: Math.round(sum / winSec),
      totalDamage: Math.round(this.trainingTotalDamage),
    };
  }

  // ─── Frame Update ───
  public update(
    dt: number,
    playerPos: THREE.Vector3,
    onDummySwing?: (origin: THREE.Vector3, damage: number, attackerId: string) => void,
  ): { cutsceneCamera?: CutsceneCameraOverride } {
    if (!this.active) return {};
    this.elapsed += dt;
    this.dialogue.update(dt);
    const ev = this.dialogue.consumeEvent();
    if (ev === 'hale_hideout_turn') {
      this.haleTargetYaw = 0.52;
    }

    if (this.restFadeTimer > 0) {
      this.restFadeTimer = Math.max(0, this.restFadeTimer - dt);
    }
    if (this.trainingResetCooldown > 0) {
      this.trainingResetCooldown = Math.max(0, this.trainingResetCooldown - dt);
    }

    // 1. Nest Day/Night Cycle (~10 real minutes, paused during Confession or dev toggle)
    if (!this.dayCyclePaused && !this.confessionActive) {
      this.timeOfDay = (this.timeOfDay + dt / BALANCE.nest.dayCycleDurationSec) % 1;
    }
    const phase = this.getDayPhase();
    const winHex =
      phase === 'morning' ? 0xfde68a
      : phase === 'afternoon' ? 0xe0f2fe
      : phase === 'evening' ? 0xfb923c
      : 0x1e293b;
    for (const wm of this.windowMats) {
      wm.color.setHex(winHex);
    }
    this.ambientLight.intensity =
      phase === 'morning' ? 0.94
      : phase === 'afternoon' ? 1.05
      : phase === 'evening' ? 0.82
      : 0.62;
    const hours = this.timeOfDay * 12;
    this.clockHourHand.rotation.z = -(hours / 12) * Math.PI * 2;
    this.clockMinuteHand.rotation.z = -(this.timeOfDay * 24 % 1) * Math.PI * 2;

    // 2. Confession table fragment slide animation
    if (this.confessionActive) {
      this.confessionSlideT = Math.min(1, this.confessionSlideT + dt / BALANCE.nest.confession.fragmentSlideDurationSec);
      const ease = 1 - Math.pow(1 - this.confessionSlideT, 3);
      const starts = [
        new THREE.Vector3(-0.95, 0.12, -0.45),
        new THREE.Vector3(0.95, 0.12, -0.45),
        new THREE.Vector3(-0.95, 0.12, 0.45),
        new THREE.Vector3(0.95, 0.12, 0.45),
      ];
      const targets = [
        new THREE.Vector3(-0.24, 0.12, -0.18),
        new THREE.Vector3(0.24, 0.12, -0.18),
        new THREE.Vector3(-0.24, 0.12, 0.18),
        new THREE.Vector3(0.24, 0.12, 0.18),
      ];
      for (let i = 0; i < 4; i++) {
        this.confessionFragmentMeshes[i].position.lerpVectors(starts[i], targets[i], ease);
      }
      (this.confessionMapMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (this.confessionSlideT - 0.55) / 0.45);
      for (const fl of this.confessionAbsorbedFlickers) {
        if (!fl.mesh.visible) continue;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * BALANCE.nest.confession.absorbedFlickerSpeed);
        fl.mat.opacity =
          BALANCE.nest.confession.absorbedFlickerMinOpacity +
          pulse * (BALANCE.nest.confession.absorbedFlickerMaxOpacity - BALANCE.nest.confession.absorbedFlickerMinOpacity);
      }
    }

    // 3. Spared Hero Daily Routines (only simulate closely when player is within range!)
    const activeDist = BALANCE.nest.residentActiveDistance;
    if (this.drakeSparedVisible && !this.confessionActive && this.talkingTo !== 'drake') {
      if (phase === 'morning') {
        this.drakeGroup.position.set(-4.5, 0, 16.5); // Ticket Hall on milk crate
      } else {
        this.drakeGroup.position.set(4.5, 0, -4.2); // Platform
      }
      this.drakeGroup.position.y = Math.sin(this.elapsed * 2.1) * 0.02;
    }
    if (this.kaiSparedVisible && !this.confessionActive && this.talkingTo !== 'kai') {
      if (phase === 'afternoon') {
        this.kaiGroup.position.set(-34.2, 0, 4.5); // At chessboard in his room
      } else {
        this.kaiGroup.position.set(-7.5, 0, -4.2); // Meditating on platform edge
      }
    }
    if (this.emilySparedVisible && !this.confessionActive && this.talkingTo !== 'emily') {
      if (playerPos.distanceTo(this.emilyGroup.position) < activeDist) {
        this.emilyBlinkTimer -= dt;
        if (this.emilyBlinkTimer <= 0) {
          this.emilyBlinkTimer =
            BALANCE.nest.emilyBlinkMinSec +
            Math.random() * (BALANCE.nest.emilyBlinkMaxSec - BALANCE.nest.emilyBlinkMinSec);
          this.emilySpotIndex = (this.emilySpotIndex + 1) % this.emilySpots.length;
          const sp = this.emilySpots[this.emilySpotIndex];
          this.emilyGroup.position.set(sp.x, sp.y, sp.z);
          this.emilyGroup.rotation.y = sp.yaw;
        }
      }
    }
    if (this.brianSparedVisible && !this.confessionActive && this.talkingTo !== 'brian') {
      if (phase === 'afternoon') {
        this.brianGroup.position.set(1.5, 2.38, -7.2); // Resting on train car roof
      } else if (phase === 'evening') {
        this.brianZipTimer -= dt;
        if (this.brianZipTimer <= 0) {
          this.brianZipTimer = BALANCE.nest.brianZipIntervalSec;
          this.brianZipIndex = (this.brianZipIndex + 1) % 4;
          const zSpots = [-7.5, -1.5, 4.5, 10.5];
          this.brianGroup.position.set(-25.5, 0, zSpots[this.brianZipIndex]);
        }
      } else if (playerPos.distanceTo(this.brianGroup.position) < activeDist) {
        const prevX = this.brianGroup.position.x;
        this.brianLapPhase += dt * BALANCE.nest.brianLapSpeedRadSec;
        const bx = Math.sin(this.brianLapPhase) * 14.5;
        this.brianDir = bx >= prevX ? 1 : -1;
        this.brianGroup.position.set(bx, -0.95, -6.35);
        this.brianGroup.rotation.y = this.brianDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        this.brianTrailTimer -= dt;
        if (this.brianTrailTimer <= 0) {
          this.brianTrailTimer = 0.05;
          const img = this.brianAfterImages[this.brianTrailCursor];
          this.brianTrailCursor = (this.brianTrailCursor + 1) % this.brianAfterImages.length;
          img.mesh.position.set(bx, -0.15, -6.35);
          img.mesh.visible = true;
          img.mat.opacity = 0.48;
        }
      }
      for (const img of this.brianAfterImages) {
        if (!img.mesh.visible) continue;
        img.mat.opacity -= dt * 1.9;
        if (img.mat.opacity <= 0.01) {
          img.mesh.visible = false;
          img.mat.opacity = 0;
        }
      }
    }

    if (this.markSparedVisible && !this.confessionActive && this.talkingTo !== 'mark') {
      if (phase === 'morning') {
        this.markGroup.position.set(-24.5, 0, 16.5); // Mending cape in his room
      } else if (phase === 'afternoon') {
        this.markGroup.position.set(11.5, 0, -5.2); // Standing at platform edge
      } else {
        this.markGroup.position.set(-0.6, 0, 9.2); // Evening/night near painted phoenix wall
      }
    }

    // 4. Training Ground Dummies Update
    if (this.trainingComboTimer > 0) {
      this.trainingComboTimer = Math.max(0, this.trainingComboTimer - dt);
      if (this.trainingComboTimer <= 0) this.trainingComboCount = 0;
    }
    for (const d of this.trainingDummies) {
      if (d.hp <= 0) {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.hp = d.maxHp;
          d.armor = d.maxArmor;
          d.shieldActive = d.kind === 'shielded';
          d.group.visible = true;
          if (d.shieldMesh) d.shieldMesh.visible = d.shieldActive;
          if (d.armorRing) d.armorRing.visible = d.armor > 0;
        }
        continue;
      }
      if (d.hitFlash > 0) {
        d.hitFlash = Math.max(0, d.hitFlash - dt);
        d.bodyMat.emissive.setHex(d.hitFlash > 0 ? 0xff7700 : 0x000000);
        d.bodyMat.emissiveIntensity = d.hitFlash > 0 ? 0.9 : 0;
      }
      const ratio = d.hp / d.maxHp;
      d.hpBarFill.scale.x = Math.max(0.01, ratio);
      if (d.kind === 'fast') {
        d.phase += dt * BALANCE.nest.training.fastDummySpeedRadSec;
        const fx = d.homePosition.x + Math.sin(d.phase) * 4.2;
        d.position.set(fx, 0, d.homePosition.z);
        d.group.position.set(fx, 0, d.homePosition.z);
      } else if (d.kind === 'attacker' && onDummySwing && playerPos.distanceTo(d.position) < 6.5) {
        d.attackTimer -= dt;
        if (d.attackTimer <= BALANCE.nest.training.attackerTelegraphSec && d.attackTimer > 0) {
          d.bodyMat.emissive.setHex(0xef4444);
          d.bodyMat.emissiveIntensity = 1.0;
        }
        if (d.attackTimer <= 0) {
          d.attackTimer = BALANCE.nest.training.attackerIntervalSec;
          d.bodyMat.emissive.setHex(0x000000);
          onDummySwing(d.position, BALANCE.nest.training.attackerDamage, d.id);
        }
      }
    }

    // 5. Genome Map wake-up pulse & ambient station animations
    this.genomeHelixGroup.rotation.y += dt * 0.85;
    for (const strand of this.genomeStrandNodes) {
      const pTimer = this.genomePulseTimers[strand.heroId] ?? 0;
      if (pTimer > 0) {
        this.genomePulseTimers[strand.heroId] = Math.max(0, pTimer - dt);
        const s = 1 + Math.sin(this.elapsed * 10) * 0.35;
        for (const m of strand.meshes) m.scale.setScalar(s);
      } else {
        for (const m of strand.meshes) m.scale.setScalar(1);
      }
    }

    this.upgradeCoreMesh.rotation.y += dt * 1.3;
    this.upgradeCoreMesh.position.y = 1.75 + Math.sin(this.elapsed * 2.8) * 0.08;
    this.newsScreenGlow.opacity = 0.14 + Math.sin(this.elapsed * 4.2) * 0.06;

    // Subtle flicker on hanging work lights
    for (let i = 0; i < this.hangLights.length; i++) {
      const f = i === 1 ? 1 + Math.sin(this.elapsed * 18) * 0.04 : 1 + Math.sin(this.elapsed * 2.8 + i) * 0.03;
      this.hangLights[i].intensity = BALANCE.nest.workLightBaseIntensity * f;
    }

    // Smooth Hale head/body idle
    let diff = this.haleTargetYaw - this.haleCurrentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.haleCurrentYaw += diff * (1 - Math.exp(-5.5 * dt));
    this.haleGroup.rotation.y = this.haleCurrentYaw;
    this.haleHead.position.y = 1.72 + Math.sin(this.elapsed * 2.1) * 0.014;

    if (this.emilyNestScarGroup && this.emilyNestScarGroup.visible && this.emilyNestScarMat) {
      this.emilyNestScarMat.opacity = 0.56 + Math.sin(this.elapsed * 3.1) * 0.16;
    }

    // Ignite lesson training drone
    if (this.igniteLessonStage === 'catch_drone' && this.trainingDroneGroup.visible) {
      this.trainingDroneAngle += dt * 6.0;
      this.trainingDroneGroup.position.set(
        Math.sin(this.trainingDroneAngle) * 10.5,
        1.7 + Math.sin(this.trainingDroneAngle * 2.3) * 0.65,
        1.2 + Math.cos(this.trainingDroneAngle * 1.4) * 5.2,
      );
      this.trainingDroneGroup.rotation.y += dt * 8.5;
    }

    // Nearest station check
    let closestStation: { station: HideoutStationId; label: string } | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.stationRings.length; i++) {
      const r = this.stationRings[i];
      const st = r.def;
      if (st.id === 'talk_drake' && !this.drakeSparedVisible) { r.mesh.visible = false; continue; }
      if (st.id === 'talk_emily' && !this.emilySparedVisible) { r.mesh.visible = false; continue; }
      if (st.id === 'talk_kai' && !this.kaiSparedVisible) { r.mesh.visible = false; continue; }
      if (st.id === 'talk_brian' && !this.brianSparedVisible) { r.mesh.visible = false; continue; }
      if (st.id === 'talk_mark' && !this.markSparedVisible) { r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      let sx = st.x;
      let sz = st.z;
      if (st.id === 'talk_drake') { sx = this.drakeGroup.position.x; sz = this.drakeGroup.position.z; }
      if (st.id === 'talk_emily') { sx = this.emilyGroup.position.x; sz = this.emilyGroup.position.z; }
      if (st.id === 'talk_kai') { sx = this.kaiGroup.position.x; sz = this.kaiGroup.position.z; }
      if (st.id === 'talk_brian') { sx = this.brianGroup.position.x; sz = this.brianGroup.position.z; }
      if (st.id === 'talk_mark') { sx = this.markGroup.position.x; sz = this.markGroup.position.z; }
      r.mesh.position.set(sx, 0.04, sz);
      const d = Math.hypot(playerPos.x - sx, playerPos.z - sz);
      const isNear = d <= st.radius;
      r.mat.opacity = isNear ? 0.96 : 0.42 + Math.sin(this.elapsed * 3 + i) * 0.12;
      r.mesh.scale.setScalar(isNear ? 1.12 : 1.0);
      if (isNear && d < bestDist) {
        bestDist = d;
        closestStation = { station: st.id, label: st.label };
      }
    }
    this.nearestStation = closestStation;

    // Camera overrides for Confession & dialogue
    let cutsceneCamera: CutsceneCameraOverride | undefined;
    if (this.confessionActive) {
      const shot = this.dialogue.getCameraShotId() ?? 'confession_table';
      if (shot === 'confession_map') {
        this.camPosScratch.set(-2.6, 2.35, -0.35);
        this.camLookScratch.set(-2.6, 0.98, -1.6);
      } else if (shot === 'confession_hale_close' || shot === 'confession_hale_beat') {
        this.camPosScratch.set(-1.3, 1.8, -0.9);
        this.camLookScratch.set(-2.4, 1.6, -3.2);
      } else if (shot === 'confession_phonix_close') {
        this.camPosScratch.set(-1.1, 1.75, 1.1);
        this.camLookScratch.set(playerPos.x, 1.55, playerPos.z);
      } else if (shot === 'confession_exit') {
        this.camPosScratch.set(4.5, 2.3, 3.8);
        this.camLookScratch.set(14.5, 1.8, 10.5);
      } else {
        this.camPosScratch.set(1.2, 2.1, 1.4);
        this.camLookScratch.set(-2.5, 1.35, -2.4);
      }
      cutsceneCamera = { enabled: true, position: this.camPosScratch, lookAt: this.camLookScratch };
    } else if (this.cutsceneActive) {
      const shot = this.dialogue.getCameraShotId() ?? 'hale_turn';
      if (shot === 'phonix_closeup') {
        this.camPosScratch.set(-1.1, 1.75, 1.4);
        this.camLookScratch.set(playerPos.x, 1.55, playerPos.z);
      } else if (shot === 'hale_closeup') {
        this.camPosScratch.set(-0.9, 1.75, -0.9);
        this.camLookScratch.set(-2.4, 1.6, -3.2);
      } else {
        this.camPosScratch.set(2.2, 2.1, 2.2);
        this.camLookScratch.set(-2.4, 1.45, -3.2);
      }
      cutsceneCamera = { enabled: true, position: this.camPosScratch, lookAt: this.camLookScratch };
    } else if (this.talkingTo === 'hale') {
      this.camPosScratch.set(-0.7, 1.8, -0.8);
      this.camLookScratch.set(-2.4, 1.55, -3.2);
      cutsceneCamera = { enabled: true, position: this.camPosScratch, lookAt: this.camLookScratch };
    } else if (this.talkingTo !== 'none') {
      const targetGrp =
        this.talkingTo === 'drake' ? this.drakeGroup
        : this.talkingTo === 'emily' ? this.emilyGroup
        : this.talkingTo === 'kai' ? this.kaiGroup
        : this.brianGroup;
      this.camPosScratch.set(targetGrp.position.x + 2.2, Math.max(1.75, targetGrp.position.y + 1.5), targetGrp.position.z + 3.0);
      this.camLookScratch.set(targetGrp.position.x, targetGrp.position.y + 1.25, targetGrp.position.z);
      cutsceneCamera = { enabled: true, position: this.camPosScratch, lookAt: this.camLookScratch };
    }

    return { cutsceneCamera };
  }

  public setEmilyNestScar(visible: boolean): void {
    if (!this.emilyNestScarGroup) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0x14b8a6,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerGeo = new THREE.RingGeometry(0.95, 1.25, 24);
      const innerGeo = new THREE.CircleGeometry(0.92, 24);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0x042f2e,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      grp.add(new THREE.Mesh(innerGeo, innerMat), new THREE.Mesh(outerGeo, mat));
      grp.position.set(-14.2, 2.25, 2.4);
      grp.rotation.y = Math.PI * 0.5;
      this.root.add(grp);
      this.emilyNestScarGroup = grp;
      this.emilyNestScarMat = mat;
      this.geos.push(outerGeo, innerGeo);
      this.mats.push(mat, innerMat);
    }
    this.emilyNestScarGroup.visible = visible;
  }

  /** Complete teardown — frees every geometry, material, texture, light, and collider. */
  public dispose(): void {
    this.setActive(false, false);
    for (const c of this.colliders) {
      this.collision.removeBox(c.id);
    }
    this.colliders.length = 0;
    for (const l of this.lights) {
      l.dispose?.();
    }
    this.lights.length = 0;
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.geos.length = 0;
    this.mats.length = 0;
    this.textures.length = 0;
    this.root.clear();
  }
}
