import * as THREE from 'three';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import {
  getHaleHideoutAdviceLine,
  HALES_HIDEOUT_INTRO_LINES,
  HIDEOUT_DRAKE_SPARED_LINES,
  HIDEOUT_EMILY_DRAKE_MIME_LINE,
  HIDEOUT_EMILY_SPARED_BASE_LINES,
  HIDEOUT_HALE_D12_LINE,
  HIDEOUT_HALE_DRAKE_ABSORBED_LINES,
  HIDEOUT_HALE_EMILY_ABSORBED_LINES,
  HIDEOUT_HALE_HOLLOW_FIRST_LINES,
  HIDEOUT_HALE_KAI_ABSORBED_LINES,
  HIDEOUT_KAI_SPARED_LINES,
} from '../mission/DialogueData';
import {
  DialogueAudioAdapter,
  DialogueEventId,
  DialogueScriptLine,
  toDialogueLineState,
} from '../mission/DialogueTypes';
import { CollisionWorld } from '../physics/CollisionWorld';
import { Act2MissionId, ColliderBox, DialogueLineState, HideoutStationId } from '../types';
import { RegionBounds } from './WorldRegions';

class HideoutDialogueRunner {
  private queue: DialogueScriptLine[] = [];
  private index = 0;
  private commsTimer = 0;
  private pendingEvent: DialogueEventId | null = null;
  private audioAdapter: DialogueAudioAdapter | null = null;

  public setAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.audioAdapter = adapter;
  }

  public enqueueSequence(lines: readonly DialogueScriptLine[]): void {
    this.queue = [...lines];
    this.index = 0;
    this.commsTimer = 0;
    this.pendingEvent = null;
    this.activateCurrentLine();
  }

  public clear(): void {
    this.queue = [];
    this.index = 0;
    this.commsTimer = 0;
    this.pendingEvent = null;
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

export const HIDEOUT_WORLD_BOUNDS: RegionBounds = {
  minX: -17.5,
  maxX: 17.5,
  minZ: -5.2,
  maxZ: 13.5,
};

export const HIDEOUT_SPAWN_POS = new THREE.Vector3(0, 0.25, 9.2);
export const HIDEOUT_SPAWN_YAW = Math.PI;

export interface HideoutStationDef {
  id: HideoutStationId;
  label: string;
  x: number;
  z: number;
  radius: number;
}

const STATION_DEFS: readonly HideoutStationDef[] = [
  {
    id: 'mission_board',
    label: 'Press E · Mission Board (The Five Leads)',
    x: -12.5,
    z: 0.4,
    radius: 3.1,
  },
  {
    id: 'upgrade_station',
    label: 'Press E · Ember Upgrade Rig',
    x: 6.2,
    z: -1.8,
    radius: 3.0,
  },
  {
    id: 'files_terminal',
    label: 'Press E · Recovered KILLA Files Terminal',
    x: 12.6,
    z: 2.8,
    radius: 3.0,
  },
  {
    id: 'talk_hale',
    label: 'Press E · Talk to Dr. Lena Hale',
    x: -2.4,
    z: -3.2,
    radius: 3.0,
  },
  {
    id: 'talk_drake',
    label: 'Press E · Talk to Drake',
    x: 4.5,
    z: -4.4,
    radius: 3.4,
  },
  {
    id: 'talk_emily',
    label: 'Press E · Talk to Emily',
    x: 9.8,
    z: 1.5,
    radius: 3.8,
  },
  {
    id: 'talk_kai',
    label: 'Press E · Talk to Kai',
    x: -7.5,
    z: -4.2,
    radius: 3.4,
  },
  {
    id: 'exit_city',
    label: 'Press E · Return to Meridian City',
    x: 0,
    z: 12.4,
    radius: 2.9,
  },
];

function makeCorkboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3f2e21';
  ctx.fillRect(0, 0, 512, 288);

  // Blueprint city map base
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(28, 28, 250, 228);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (let i = 48; i < 270; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 28);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  for (let j = 48; j < 256; j += 28) {
    ctx.beginPath();
    ctx.moveTo(28, j);
    ctx.lineTo(278, j);
    ctx.stroke();
  }

  // Photo cards of the Five on right
  const cards: [number, number, string, string][] = [
    [304, 28, '#a855f7', 'DRAKE · ARENA'],
    [408, 28, '#14b8a6', 'EMILY · MAGLEV'],
    [304, 152, '#8b5cf6', 'KAI · LOWELL'],
    [408, 152, '#facc15', 'BRIAN · SKYWAY'],
  ];
  const pins: [number, number][] = [
    [120, 72],
    [224, 138],
    [72, 186],
    [186, 224],
  ];

  cards.forEach(([x, y, col, label], idx) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x, y, 86, 102);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 6, y + 6, 74, 68);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x + 43, y + 36, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 43, y + 90);

    // Red string connecting pin on map to photo
    const [px, py] = pins[idx];
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x + 12, y + 12);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGraffitiTexture(label: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 192);
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 10;
  ctx.strokeText(label, 256, 112);
  ctx.fillStyle = accent;
  ctx.fillText(label, 256, 112);
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('WE ARE NOT PROPERTY · LOWELL', 256, 152);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HalesHideoutController {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly colliderBoxes: ColliderBox[] = [];
  private collidersActive = false;

  private readonly dialogue = new HideoutDialogueRunner();
  private readonly haleGroup = new THREE.Group();
  private haleHead!: THREE.Mesh;
  private haleTargetYaw = 0;
  private haleCurrentYaw = 0;
  private readonly drakeGroup = new THREE.Group();
  private drakeSparedVisible = false;
  private drakeOutcome: 'spared' | 'absorbed' | null = null;
  private talkingToDrake = false;

  private readonly emilyGroup = new THREE.Group();
  private emilySparedVisible = false;
  private emilyOutcome: 'spared' | 'absorbed' | null = null;
  private talkingToEmily = false;
  private emilySpotIndex = 0;
  private emilyBlinkTimer = 3.2;
  private emilyTalkIndex = 0;
  private blinkstormCompleted = false;
  private readonly emilySpots: readonly { x: number; y: number; z: number; yaw: number }[] = [
    { x: -6.0, y: 2.35, z: -8.6, yaw: 0.2 }, // Top of rusted subway car
    { x: 11.4, y: 0.0, z: 1.8, yaw: -Math.PI * 0.5 }, // By stolen KILLA monitors
    { x: -8.8, y: 4.05, z: -3.8, yaw: 0.45 }, // Perched on overhead pipe near ceiling
  ];

  private readonly kaiGroup = new THREE.Group();
  private kaiSparedVisible = false;
  private kaiOutcome: 'spared' | 'absorbed' | null = null;
  private talkingToKai = false;
  private kaiTalkIndex = 0;
  private hollowCityCompleted = false;
  private hollowCityFirstHalePlayed = false;

  private readonly stationRings: { id: HideoutStationId; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly hangLights: THREE.PointLight[] = [];
  private upgradeCoreMesh!: THREE.Mesh;
  private cutsceneActive = false;
  private talkingToHale = false;
  private elapsed = 0;
  private nearestStation: { station: HideoutStationId; label: string } | null = null;

  private readonly camPosScratch = new THREE.Vector3();
  private readonly camLookScratch = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'HalesHideoutSubway';
    this.root.visible = false;
    scene.add(this.root);

    this.buildSubwayStation();
    this.buildDrHaleNpc();
    this.buildDrakeTrainNpc();
    this.buildEmilyHideoutNpc();
    this.buildKaiHideoutNpc();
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
    this.textures.push(t);
    return t;
  }

  private registerCollider(box: ColliderBox): void {
    this.colliderBoxes.push(box);
  }

  private buildSubwayStation(): void {
    const tileMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f4959,
        roughness: 0.72,
        metalness: 0.12,
      }),
    );
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x29303d,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );
    const darkTunnelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x11151d,
        roughness: 0.92,
      }),
    );
    const rustMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b3a28,
        roughness: 0.85,
        metalness: 0.45,
      }),
    );
    const warmBulbMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
    );
    const greenScreenMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    const amberGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf97316 }),
    );
    const cyanGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    );

    // Concrete platform floor (z from -5.8 to +14.5)
    const platform = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(38, 0.5, 20.5)),
      concreteMat,
    );
    platform.position.set(0, -0.25, 4.4);
    platform.receiveShadow = true;
    this.root.add(platform);

    // Recessed track pit (z from -12.5 to -5.8, depth -1.2)
    const trackBed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(44, 0.4, 7.4)),
      darkTunnelMat,
    );
    trackBed.position.set(0, -1.4, -9.2);
    this.root.add(trackBed);

    // Steel rails + wooden ties
    const railGeo = this.trackGeo(new THREE.BoxGeometry(44, 0.16, 0.18));
    for (const rz of [-10.4, -7.8]) {
      const rail = new THREE.Mesh(railGeo, rustMat);
      rail.position.set(0, -1.12, rz);
      this.root.add(rail);
    }
    const tieGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.14, 3.2));
    for (let x = -20; x <= 20; x += 1.4) {
      const tie = new THREE.Mesh(tieGeo, rustMat);
      tie.position.set(x, -1.16, -9.1);
      this.root.add(tie);
    }

    // Rusted abandoned subway car sitting on the tracks
    const carGroup = new THREE.Group();
    carGroup.position.set(-1.5, -0.95, -9.1);
    const carBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(19.5, 3.2, 3.1)),
      rustMat,
    );
    carBody.position.y = 1.6;
    carGroup.add(carBody);
    const carWinGeo = this.trackGeo(new THREE.BoxGeometry(1.7, 1.0, 3.18));
    for (let wx = -7.5; wx <= 7.5; wx += 2.5) {
      const w = new THREE.Mesh(carWinGeo, darkTunnelMat);
      w.position.set(wx, 1.9, 0);
      carGroup.add(w);
    }
    const carStripe = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(19.6, 0.24, 3.16)),
      amberGlowMat,
    );
    carStripe.position.y = 1.0;
    carGroup.add(carStripe);
    this.root.add(carGroup);

    // Walls & Vaulted Subway Ceiling
    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(44, 7.8, 0.6)),
      tileMat,
    );
    backWall.position.set(0, 2.7, -12.8);
    const frontWallL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16, 6.8, 0.6)),
      tileMat,
    );
    frontWallL.position.set(-11, 3.4, 14.3);
    const frontWallR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16, 6.8, 0.6)),
      tileMat,
    );
    frontWallR.position.set(11, 3.4, 14.3);
    const wallW = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.6, 7.6, 27.6)),
      tileMat,
    );
    wallW.position.set(-18.5, 3.1, 1.0);
    const wallE = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.6, 7.6, 27.6)),
      tileMat,
    );
    wallE.position.set(18.5, 3.1, 1.0);
    const ceiling = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(44, 0.6, 28)),
      darkTunnelMat,
    );
    ceiling.position.set(0, 6.8, 0.8);
    this.root.add(backWall, frontWallL, frontWallR, wallW, wallE, ceiling);

    // Graffiti murals along subway tile walls
    const graf1 = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(7.2, 2.7)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.trackTex(makeGraffitiTexture('NO MASTERS', '#f97316')),
          transparent: true,
        }),
      ),
    );
    graf1.position.set(11, 2.5, -12.42);
    const graf2 = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(6.4, 2.4)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.trackTex(makeGraffitiTexture('LINE 4 CLOSED', '#22d3ee')),
          transparent: true,
        }),
      ),
    );
    graf2.rotation.y = -Math.PI / 2;
    graf2.position.set(18.1, 2.3, -2.5);
    this.root.add(graf1, graf2);

    // Platform columns along edge
    const colGeo = this.trackGeo(new THREE.BoxGeometry(0.75, 6.8, 0.75));
    for (const cx of [-12, -4, 4, 12]) {
      const col = new THREE.Mesh(colGeo, rustMat);
      col.position.set(cx, 3.4, -4.8);
      this.root.add(col);
      this.registerCollider({
        id: `hideout-col-${cx}`,
        minX: cx - 0.45,
        maxX: cx + 0.45,
        minY: 0,
        maxY: 6.8,
        minZ: -5.25,
        maxZ: -4.35,
        blockCamera: true,
        tag: 'wall',
      });
    }

    // Tactile yellow platform safety edge
    const edgeStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(36, 0.05, 0.42)),
      amberGlowMat,
    );
    edgeStrip.position.set(0, 0.03, -5.55);
    this.root.add(edgeStrip);

    // Exit Stairwell up to Meridian City (x=0, z=12..15)
    for (let s = 0; s < 6; s++) {
      const step = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(5.6, 0.35, 0.9)),
        concreteMat,
      );
      step.position.set(0, s * 0.25 + 0.12, 11.4 + s * 0.65);
      this.root.add(step);
    }
    const exitSign = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.2, 0.65, 0.22)),
      greenScreenMat,
    );
    exitSign.position.set(0, 3.4, 13.8);
    this.root.add(exitSign);

    // Warm cozy lighting & hanging industrial work lamps (4 PointLights total)
    const ambient = new THREE.HemisphereLight(0xfde68a, 0x1e293b, 0.85);
    this.root.add(ambient);

    const lampPositions: [number, number, number, number][] = [
      [-11.5, 4.4, 0.8, 0xfbbf24],
      [-2.0, 4.5, -1.8, 0x34d399],
      [6.5, 4.4, -0.5, 0xf97316],
      [11.5, 4.4, 3.2, 0xfde68a],
    ];
    const shadeGeo = this.trackGeo(new THREE.ConeGeometry(0.45, 0.35, 10));
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 8, 8));
    const cordGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6));
    lampPositions.forEach(([lx, ly, lz, color]) => {
      const cord = new THREE.Mesh(cordGeo, darkTunnelMat);
      cord.position.set(lx, ly + 1.15, lz);
      const shade = new THREE.Mesh(shadeGeo, rustMat);
      shade.position.set(lx, ly, lz);
      const bulb = new THREE.Mesh(bulbGeo, warmBulbMat);
      bulb.position.set(lx, ly - 0.14, lz);
      const pt = new THREE.PointLight(color, 18, 22, 1.4);
      pt.position.set(lx, ly - 0.3, lz);
      this.root.add(cord, shade, bulb, pt);
      this.hangLights.push(pt);
    });

    // STATION 1: MISSION BOARD (West wall/island at x=-12.5, z=0.4)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(-14.2, 0, 0.4);
    boardGroup.rotation.y = Math.PI / 2;
    const boardFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.8, 3.1, 0.28)),
      rustMat,
    );
    boardFrame.position.y = 2.0;
    const boardFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.3, 2.75)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.trackTex(makeCorkboardTexture()),
        }),
      ),
    );
    boardFace.position.set(0, 2.0, 0.16);
    boardGroup.add(boardFrame, boardFace);
    this.root.add(boardGroup);

    // STATION 2: UPGRADE STATION (Ember Kinetic Rig at x=6.2, z=-2.2)
    const upgGroup = new THREE.Group();
    upgGroup.position.set(6.2, 0, -2.2);
    const upgBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.15, 1.35, 1.0, 12)),
      concreteMat,
    );
    upgBase.position.y = 0.5;
    this.upgradeCoreMesh = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.55, 1)),
      amberGlowMat,
    );
    this.upgradeCoreMesh.position.y = 1.75;
    const upgRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.92, 0.06, 8, 24)),
      cyanGlowMat,
    );
    upgRing.rotation.x = Math.PI / 2;
    upgRing.position.y = 1.75;
    upgGroup.add(upgBase, this.upgradeCoreMesh, upgRing);
    this.root.add(upgGroup);
    this.registerCollider({
      id: 'hideout-upgrade-rig',
      minX: 5.0,
      maxX: 7.4,
      minY: 0,
      maxY: 2.5,
      minZ: -3.4,
      maxZ: -1.0,
      tag: 'prop',
    });

    // STATION 3: FILES TERMINAL (Stolen KILLA console at x=12.8, z=3.0)
    const termGroup = new THREE.Group();
    termGroup.position.set(13.2, 0, 3.0);
    termGroup.rotation.y = -Math.PI / 2;
    const desk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.6, 0.95, 1.4)),
      concreteMat,
    );
    desk.position.y = 0.48;
    termGroup.add(desk);
    for (const [mx, rot] of [
      [-1.0, 0.22],
      [0, 0],
      [1.0, -0.22],
    ]) {
      const mon = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.08)),
        cyanGlowMat,
      );
      mon.position.set(mx, 1.38, -0.25);
      mon.rotation.y = rot;
      termGroup.add(mon);
    }
    this.root.add(termGroup);
    this.registerCollider({
      id: 'hideout-files-desk',
      minX: 12.2,
      maxX: 14.2,
      minY: 0,
      maxY: 1.8,
      minZ: 1.2,
      maxZ: 4.8,
      tag: 'prop',
    });

    // Hale's Main Research Desk (x=-2.4, z=-4.2)
    const haleDesk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.4, 0.95, 1.2)),
      concreteMat,
    );
    haleDesk.position.set(-2.4, 0.48, -4.3);
    const haleMon1 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.3, 0.8, 0.08)),
      greenScreenMat,
    );
    haleMon1.position.set(-3.1, 1.42, -4.5);
    const haleMon2 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.3, 0.8, 0.08)),
      cyanGlowMat,
    );
    haleMon2.position.set(-1.7, 1.42, -4.5);
    this.root.add(haleDesk, haleMon1, haleMon2);
    this.registerCollider({
      id: 'hideout-hale-desk',
      minX: -4.7,
      maxX: -0.1,
      minY: 0,
      maxY: 1.9,
      minZ: -5.0,
      maxZ: -3.6,
      tag: 'prop',
    });

    // Glowing floor interaction rings for each station
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.95, 1.25, 24));
    ringGeo.rotateX(-Math.PI / 2);
    const ringColors: Record<HideoutStationId, number> = {
      mission_board: 0xf97316,
      upgrade_station: 0xfacc15,
      files_terminal: 0x22d3ee,
      talk_hale: 0x22c55e,
      talk_drake: 0xe0f2fe,
      talk_emily: 0x2dd4bf,
      talk_kai: 0xa855f7,
      exit_city: 0x38bdf8,
    };
    for (const s of STATION_DEFS) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: ringColors[s.id],
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        }),
      );
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.position.set(s.x, 0.04, s.z);
      this.root.add(mesh);
      this.stationRings.push({ id: s.id, mesh, mat });
    }
  }

  private buildDrHaleNpc(): void {
    // Dr. Lena Hale: stylized green figure in a crisp lab coat
    this.haleGroup.position.set(-2.4, 0, -3.2);
    this.haleGroup.rotation.y = Math.PI; // Initially facing her monitors (-Z)
    this.haleCurrentYaw = Math.PI;
    this.haleTargetYaw = Math.PI;

    const greenSuit = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x15803d,
        emissiveIntensity: 0.25,
        roughness: 0.45,
      }),
    );
    const labCoat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.65,
      }),
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x86efac,
        emissive: 0x22c55e,
        emissiveIntensity: 0.18,
        roughness: 0.5,
      }),
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x064e3b,
        roughness: 0.6,
      }),
    );

    const legs = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.85, 10)),
      greenSuit,
    );
    legs.position.y = 0.43;
    const coat = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.88, 12)),
      labCoat,
    );
    coat.position.y = 1.12;
    this.haleHead = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.2, 14, 12)),
      skinMat,
    );
    this.haleHead.position.y = 1.72;
    const hair = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.215, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      hairMat,
    );
    hair.position.set(0, 1.75, -0.02);

    this.haleGroup.add(legs, coat, this.haleHead, hair);
    this.root.add(this.haleGroup);
  }

  private buildDrakeTrainNpc(): void {
    // Seated on the front edge of the rusted subway car (z = -7.5, y = 0.72) with blanket over shoulders
    this.drakeGroup.position.set(4.5, 0.72, -7.4);
    this.drakeGroup.rotation.y = 0.12;
    this.drakeGroup.visible = false;

    const blueWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      }),
    );
    const blanketMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.92,
      }),
    );
    const darkPants = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }),
    );
    const headMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdcb99c, roughness: 0.55 }),
    );

    const legs = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.26, 0.65)), darkPants);
    legs.position.set(0, 0.15, 0.35);
    const lowerLegs = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.22)), darkPants);
    lowerLegs.position.set(0, -0.18, 0.62);
    const torso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.76, 0.38)), blueWhiteMat);
    torso.position.set(0, 0.58, 0.05);
    // Draped wool blanket over shoulders
    const blanket = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.54, 0.5)), blanketMat);
    blanket.position.set(0, 0.68, -0.02);
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.2, 12, 10)), headMat);
    head.position.set(0, 1.18, 0.08);
    const hair = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.32)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.45 })),
    );
    hair.position.set(0, 1.32, 0.04);

    this.drakeGroup.add(legs, lowerLegs, torso, blanket, head, hair);
    this.root.add(this.drakeGroup);
  }

  private buildEmilyHideoutNpc(): void {
    const start = this.emilySpots[0];
    this.emilyGroup.position.set(start.x, start.y, start.z);
    this.emilyGroup.rotation.y = start.yaw;
    this.emilyGroup.visible = false;

    const jacketMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: 0x0d9488,
        emissiveIntensity: 0.35,
        roughness: 0.42,
      }),
    );
    const darkPants = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 }),
    );
    const headMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdcb99c, roughness: 0.55 }),
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.4 }),
    );

    const legs = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.4, 0.78, 0.28)), darkPants);
    legs.position.y = 0.39;
    const jacket = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, 0.62, 0.34)), jacketMat);
    jacket.position.y = 1.05;
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.19, 12, 10)), headMat);
    head.position.y = 1.56;
    const hair = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.32)), hairMat);
    hair.position.set(0, 1.7, -0.02);

    this.emilyGroup.add(legs, jacket, head, hair);
    this.root.add(this.emilyGroup);
  }

  private buildKaiHideoutNpc(): void {
    // Sitting cross-legged on the platform edge with eyes closed
    this.kaiGroup.position.set(-7.5, 0.28, -4.6);
    this.kaiGroup.rotation.y = 0.28;
    this.kaiGroup.visible = false;

    const coatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b0764,
        emissive: 0x6b21a8,
        emissiveIntensity: 0.32,
        roughness: 0.55,
      }),
    );
    const pantsMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.78 }),
    );
    const headMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdcb99c, roughness: 0.58 }),
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.55 }),
    );

    // Cross-legged seated base
    const crossedLegs = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.32, 0.12, 8, 14)), pantsMat);
    crossedLegs.rotation.x = Math.PI * 0.5;
    crossedLegs.position.y = 0.12;
    const torso = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.74, 10)), coatMat);
    torso.position.y = 0.54;
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.19, 12, 10)), headMat);
    head.position.y = 1.06;
    const hair = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.205, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat,
    );
    hair.position.set(0, 1.09, -0.02);

    this.kaiGroup.add(crossedLegs, torso, head, hair);
    this.root.add(this.kaiGroup);
  }

  public setDrakeOutcome(outcome: 'spared' | 'absorbed' | null): void {
    this.drakeOutcome = outcome;
    this.drakeSparedVisible = outcome === 'spared';
    this.drakeGroup.visible = this.drakeSparedVisible;
  }

  public setEmilyOutcome(outcome: 'spared' | 'absorbed' | null, completed = false): void {
    this.emilyOutcome = outcome;
    this.blinkstormCompleted = completed || outcome !== null;
    this.emilySparedVisible = outcome === 'spared';
    this.emilyGroup.visible = this.emilySparedVisible;
  }

  public setKaiOutcome(outcome: 'spared' | 'absorbed' | null, completed = false): void {
    this.kaiOutcome = outcome;
    this.hollowCityCompleted = completed || outcome !== null;
    this.kaiSparedVisible = outcome === 'spared';
    this.kaiGroup.visible = this.kaiSparedVisible;
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.dialogue.setAudioAdapter(adapter);
  }

  public setActive(active: boolean, playIntroCutscene = false): void {
    this.root.visible = active;
    if (active && !this.collidersActive) {
      for (const box of this.colliderBoxes) {
        this.collision.addBox(box);
      }
      this.collidersActive = true;
    } else if (!active && this.collidersActive) {
      for (const box of this.colliderBoxes) {
        this.collision.removeBox(box.id);
      }
      this.collidersActive = false;
    }

    if (!active) {
      this.cutsceneActive = false;
      this.talkingToHale = false;
      this.dialogue.clear();
      this.nearestStation = null;
      return;
    }

    this.talkingToHale = false;
    if (playIntroCutscene) {
      this.cutsceneActive = true;
      this.haleCurrentYaw = Math.PI;
      this.haleTargetYaw = Math.PI;
      this.haleGroup.rotation.y = Math.PI;
      this.dialogue.enqueueSequence(HALES_HIDEOUT_INTRO_LINES);
    } else {
      this.cutsceneActive = false;
      this.haleCurrentYaw = 0;
      this.haleTargetYaw = 0;
      this.haleGroup.rotation.y = 0;
      this.dialogue.clear();
    }
  }

  public startHaleAdvice(
    completedAct2: Act2MissionId[],
    collectedFilesCount: number,
  ): void {
    if (this.cutsceneActive) return;
    this.talkingToHale = true;
    this.talkingToDrake = false;
    this.talkingToEmily = false;
    this.talkingToKai = false;
    this.haleTargetYaw = 0;

    if (this.hollowCityCompleted && !this.hollowCityFirstHalePlayed) {
      this.hollowCityFirstHalePlayed = true;
      this.dialogue.enqueueSequence(HIDEOUT_HALE_HOLLOW_FIRST_LINES);
      return;
    }
    if (this.kaiOutcome === 'absorbed') {
      this.dialogue.enqueueSequence(HIDEOUT_HALE_KAI_ABSORBED_LINES);
      return;
    }
    if (this.emilyOutcome === 'absorbed') {
      this.dialogue.enqueueSequence([
        ...HIDEOUT_HALE_EMILY_ABSORBED_LINES,
        HIDEOUT_HALE_D12_LINE,
      ]);
      return;
    }
    if (this.drakeOutcome === 'absorbed') {
      this.dialogue.enqueueSequence(
        this.blinkstormCompleted
          ? [...HIDEOUT_HALE_DRAKE_ABSORBED_LINES, HIDEOUT_HALE_D12_LINE]
          : HIDEOUT_HALE_DRAKE_ABSORBED_LINES,
      );
      return;
    }
    const baseAdvice = getHaleHideoutAdviceLine(completedAct2, collectedFilesCount);
    this.dialogue.enqueueSequence(
      this.blinkstormCompleted ? [baseAdvice, HIDEOUT_HALE_D12_LINE] : [baseAdvice],
    );
  }

  public startDrakeTalk(): void {
    if (this.cutsceneActive || !this.drakeSparedVisible) return;
    this.talkingToDrake = true;
    this.talkingToHale = false;
    this.talkingToEmily = false;
    this.talkingToKai = false;
    this.dialogue.enqueueSequence(HIDEOUT_DRAKE_SPARED_LINES);
  }

  public startEmilyTalk(): void {
    if (this.cutsceneActive || !this.emilySparedVisible) return;
    this.talkingToEmily = true;
    this.talkingToHale = false;
    this.talkingToDrake = false;
    this.talkingToKai = false;
    const pool =
      this.drakeOutcome === 'spared'
        ? [...HIDEOUT_EMILY_SPARED_BASE_LINES, HIDEOUT_EMILY_DRAKE_MIME_LINE]
        : [...HIDEOUT_EMILY_SPARED_BASE_LINES];
    const line = pool[this.emilyTalkIndex % pool.length];
    this.emilyTalkIndex++;
    this.dialogue.enqueueSequence([line]);
  }

  public startKaiTalk(): void {
    if (this.cutsceneActive || !this.kaiSparedVisible) return;
    this.talkingToKai = true;
    this.talkingToHale = false;
    this.talkingToDrake = false;
    this.talkingToEmily = false;
    const line = HIDEOUT_KAI_SPARED_LINES[this.kaiTalkIndex % HIDEOUT_KAI_SPARED_LINES.length];
    this.kaiTalkIndex++;
    this.dialogue.enqueueSequence([line]);
  }

  public advanceDialogue(): void {
    if (!this.dialogue.isActive()) return;
    this.dialogue.advance();
    const ev = this.dialogue.consumeEvent();
    if (ev === 'hale_hideout_turn') {
      this.haleTargetYaw = 0;
    }
    if (!this.dialogue.isActive()) {
      this.cutsceneActive = false;
      this.talkingToHale = false;
      this.talkingToDrake = false;
      this.talkingToEmily = false;
      this.talkingToKai = false;
    }
  }

  public isInputBlocked(): boolean {
    return (
      this.cutsceneActive ||
      this.talkingToHale ||
      this.talkingToDrake ||
      this.talkingToEmily ||
      this.talkingToKai
    );
  }

  public getActiveDialogue(): DialogueLineState | null {
    return this.dialogue.getCurrentState();
  }

  public getNearestStationPrompt(): { station: HideoutStationId; label: string } | null {
    return this.isInputBlocked() ? null : this.nearestStation;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
  ): {
    cutsceneCamera: CutsceneCameraOverride | undefined;
  } {
    if (!this.root.visible) {
      return { cutsceneCamera: undefined };
    }

    this.elapsed += dt;
    this.dialogue.update(dt);
    const ev = this.dialogue.consumeEvent();
    if (ev === 'hale_hideout_turn') {
      this.haleTargetYaw = 0;
    }

    if (
      (this.cutsceneActive ||
        this.talkingToHale ||
        this.talkingToDrake ||
        this.talkingToEmily ||
        this.talkingToKai) &&
      !this.dialogue.isActive()
    ) {
      this.cutsceneActive = false;
      this.talkingToHale = false;
      this.talkingToDrake = false;
      this.talkingToEmily = false;
      this.talkingToKai = false;
    }

    // Emily blinks between train car roof, monitors, and ceiling pipe every few seconds
    if (this.emilySparedVisible && !this.talkingToEmily) {
      this.emilyBlinkTimer -= dt;
      if (this.emilyBlinkTimer <= 0) {
        this.emilyBlinkTimer = 3.8 + Math.random() * 2.2;
        this.emilySpotIndex = (this.emilySpotIndex + 1) % this.emilySpots.length;
        const sp = this.emilySpots[this.emilySpotIndex];
        this.emilyGroup.position.set(sp.x, sp.y, sp.z);
        this.emilyGroup.rotation.y = sp.yaw;
      }
    }

    // Smoothly turn Hale toward Phonix when cue fires
    let diff = this.haleTargetYaw - this.haleCurrentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.haleCurrentYaw += diff * (1 - Math.exp(-5.5 * dt));
    this.haleGroup.rotation.y = this.haleCurrentYaw;
    this.haleHead.position.y = 1.72 + Math.sin(this.elapsed * 2.2) * 0.014;

    // Subtle flicker on underground work lights + spinning upgrade core
    for (let i = 0; i < this.hangLights.length; i++) {
      const f = i === 1 ? 1 + Math.sin(this.elapsed * 19) * 0.05 : 1 + Math.sin(this.elapsed * 3.1 + i) * 0.04;
      this.hangLights[i].intensity = 18 * f;
    }
    this.upgradeCoreMesh.rotation.y += dt * 1.4;
    this.upgradeCoreMesh.position.y = 1.75 + Math.sin(this.elapsed * 2.8) * 0.08;

    // Nearest station check
    let closestStation: { station: HideoutStationId; label: string } | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < STATION_DEFS.length; i++) {
      const st = STATION_DEFS[i];
      const ring = this.stationRings[i];
      if (st.id === 'talk_drake' && !this.drakeSparedVisible) {
        ring.mesh.visible = false;
        continue;
      }
      if (st.id === 'talk_emily' && !this.emilySparedVisible) {
        ring.mesh.visible = false;
        continue;
      }
      if (st.id === 'talk_kai' && !this.kaiSparedVisible) {
        ring.mesh.visible = false;
        continue;
      }
      ring.mesh.visible = true;
      const sx = st.id === 'talk_emily' ? this.emilyGroup.position.x : st.x;
      const sz = st.id === 'talk_emily' ? this.emilyGroup.position.z : st.z;
      if (st.id === 'talk_emily') {
        ring.mesh.position.set(sx, 0.04, sz);
      }
      const d = Math.hypot(playerPos.x - sx, playerPos.z - sz);
      const active = d <= st.radius;
      ring.mat.opacity = active ? 0.95 : 0.45 + Math.sin(this.elapsed * 3 + i) * 0.12;
      ring.mesh.scale.setScalar(active ? 1.12 : 1.0);
      if (active && d < bestDist) {
        bestDist = d;
        closestStation = { station: st.id, label: st.label };
      }
    }
    this.nearestStation = closestStation;

    // Fixed camera angles during first-visit cutscene or Hale talk
    let cutsceneCamera: CutsceneCameraOverride | undefined;
    if (this.cutsceneActive) {
      const shot = this.dialogue.getCameraShotId() ?? 'hale_turn';
      if (shot === 'phonix_closeup') {
        this.camPosScratch.set(-1.1, 1.75, 1.4);
        this.camLookScratch.set(playerPos.x, 1.55, playerPos.z);
      } else if (shot === 'hale_closeup') {
        this.camPosScratch.set(-0.9, 1.75, -0.9);
        this.camLookScratch.set(-2.4, 1.6, -3.2);
      } else if (shot === 'hideout_wide') {
        this.camPosScratch.set(8.8, 3.6, 7.8);
        this.camLookScratch.set(-2.2, 1.4, -2.5);
      } else {
        // hale_turn
        this.camPosScratch.set(1.6, 1.9, 1.5);
        this.camLookScratch.set(-2.4, 1.45, -3.2);
      }
      cutsceneCamera = {
        enabled: true,
        position: this.camPosScratch,
        lookAt: this.camLookScratch,
      };
    } else if (this.talkingToDrake) {
      const shot = this.dialogue.getCameraShotId();
      if (shot === 'hale_closeup') {
        this.camPosScratch.set(-0.6, 1.8, -0.8);
        this.camLookScratch.set(-2.4, 1.55, -3.2);
      } else {
        this.camPosScratch.set(3.4, 2.2, -3.6);
        this.camLookScratch.set(4.5, 1.55, -7.4);
      }
      cutsceneCamera = {
        enabled: true,
        position: this.camPosScratch,
        lookAt: this.camLookScratch,
      };
    } else if (this.talkingToEmily) {
      this.camPosScratch.set(
        this.emilyGroup.position.x + 2.2,
        Math.max(1.8, this.emilyGroup.position.y + 1.6),
        this.emilyGroup.position.z + 3.4,
      );
      this.camLookScratch.set(
        this.emilyGroup.position.x,
        this.emilyGroup.position.y + 1.25,
        this.emilyGroup.position.z,
      );
      cutsceneCamera = {
        enabled: true,
        position: this.camPosScratch,
        lookAt: this.camLookScratch,
      };
    } else if (this.talkingToKai) {
      this.camPosScratch.set(-5.2, 1.85, -1.6);
      this.camLookScratch.set(-7.5, 1.05, -4.6);
      cutsceneCamera = {
        enabled: true,
        position: this.camPosScratch,
        lookAt: this.camLookScratch,
      };
    } else if (this.talkingToHale) {
      this.camPosScratch.set(-0.6, 1.8, -0.8);
      this.camLookScratch.set(-2.4, 1.55, -3.2);
      cutsceneCamera = {
        enabled: true,
        position: this.camPosScratch,
        lookAt: this.camLookScratch,
      };
    }

    return { cutsceneCamera };
  }

  public dispose(): void {
    this.setActive(false, false);
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
