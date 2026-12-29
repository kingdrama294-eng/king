import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { HumanoidRig } from '../npc/HumanoidRig';
import { PlayerCharacter } from '../player/PlayerCharacter';
import { PlayerController } from '../player/PlayerController';
import {
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import {
  CitySkylineAdditions,
  EMILY1_DROP_POS,
  FOUNDERS_CRATER_POS,
  TRAP_BILLBOARD_CENTER,
  TRAP_BILLBOARD_INSIDE_POS,
} from '../world/CitySkylineAdditions';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  MISSION2_PARTB_EMILY_1_LINE,
  MISSION2_PARTB_EMILY_2_LINE,
  MISSION2_PARTB_EMILY_3_LINE,
  MISSION2_PARTB_FREEFALL_COMMS,
  MISSION2_PARTB_MARK_STUNNED_LINE,
  MISSION2_PARTB_NEWS_ANCHOR_LINE,
  MISSION2_PARTB_VOSS_OFFICE_LINES,
} from './DialogueData';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import { createStandaloneMarkVisual, MarkBossVisual } from './ServerSpireBuilder';
import { StoryCheckpointId } from './StorySave';

export type Mission2PartBPhase =
  | 'freefall_passive'
  | 'freefall_steer'
  | 'pullup_sweep'
  | 'skyline_chase'
  | 'emily_grab_cutscene'
  | 'emily1_maglev'
  | 'emily2_billboard'
  | 'emily3_bay'
  | 'founders_slam'
  | 'rebirth_black'
  | 'rebirth_embers'
  | 'rebirth_crater_ash'
  | 'rebirth_fire_pillar'
  | 'rebirth_mark_reveal'
  | 'rebirth_crowd_pullback'
  | 'news_broadcast'
  | 'voss_office'
  | 'mission_complete';

export interface Mission2PartBCallbacks {
  onShakeCamera: (amount: number) => void;
  onHitPause: (durationSec: number) => void;
  onTriggerFlash: (amount: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onForceHealthZero: () => void;
  onRestoreFullHealth: () => void;
  onEnableFlight: () => void;
  onRebirthUnlocked: () => void;
  onCheckpointReached: (checkpoint: StoryCheckpointId) => void;
  onMissionComplete: (stats: {
    elapsedSeconds: number;
    timesCaught: number;
    ringsPassed: number;
    totalRings: number;
  }) => void;
}

const TOWER_NORTH_WALL_Z = -56.0;
const BAY_DROP_POS = new THREE.Vector3(-210, 74, 625);
const WATER_SURFACE_Y = -0.35;
const VOSS_OFFICE_ORIGIN = new THREE.Vector3(0, 0, -4500);

const SKYLINE_RINGS: { x: number; y: number; z: number; emilyTrigger?: 1 | 2 | 3 }[] = [
  { x: -24, y: 66, z: 6 },
  { x: 0, y: 54, z: 46 },
  { x: 18, y: 40, z: 82, emilyTrigger: 1 },
  { x: -34, y: 42, z: 90 },
  { x: -46, y: 46, z: 54 },
  { x: -8, y: 44, z: 72 },
  { x: 34, y: 38, z: 104 },
  { x: 56, y: 28, z: 128, emilyTrigger: 2 },
  { x: 18, y: 44, z: 158 },
  { x: -64, y: 52, z: 245 },
  { x: -138, y: 58, z: 395 },
  { x: -186, y: 62, z: 535, emilyTrigger: 3 },
  { x: -136, y: 46, z: 425 },
  { x: -50, y: 42, z: 215 },
  { x: 14, y: 36, z: 44 },
  { x: FOUNDERS_CRATER_POS.x, y: 28, z: FOUNDERS_CRATER_POS.z },
];

const TOWER_OBSTACLES: {
  kind: 'ledge' | 'gondola' | 'debris';
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}[] = [
  { kind: 'gondola', x: -46, y: 245, z: -61, w: 6.2, h: 1.5, d: 2.8 },
  { kind: 'ledge', x: -36, y: 218, z: -59.5, w: 7.4, h: 1.2, d: 4.5 },
  { kind: 'debris', x: -42, y: 192, z: -62.5, w: 4.2, h: 2.2, d: 3.4 },
  { kind: 'gondola', x: -37, y: 164, z: -61, w: 6.2, h: 1.5, d: 2.8 },
  { kind: 'ledge', x: -47, y: 136, z: -59.5, w: 7.4, h: 1.2, d: 4.5 },
  { kind: 'debris', x: -40, y: 108, z: -62, w: 4.6, h: 2.4, d: 3.2 },
];

function makePhoniXRebirthScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 288);
  bg.addColorStop(0, '#090714');
  bg.addColorStop(0.6, '#1f0d06');
  bg.addColorStop(1, '#3b1305');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 288);

  // Towering orange-gold fire column
  const colGrad = ctx.createLinearGradient(256, 20, 256, 280);
  colGrad.addColorStop(0, 'rgba(255, 130, 20, 0.08)');
  colGrad.addColorStop(0.35, 'rgba(255, 115, 0, 0.78)');
  colGrad.addColorStop(0.75, 'rgba(255, 220, 90, 0.95)');
  colGrad.addColorStop(1, 'rgba(255, 100, 0, 0.9)');
  ctx.fillStyle = colGrad;
  ctx.beginPath();
  ctx.moveTo(200, 288);
  ctx.lineTo(222, 16);
  ctx.lineTo(290, 16);
  ctx.lineTo(312, 288);
  ctx.closePath();
  ctx.fill();

  // Central rising silhouette
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(256, 152, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(246, 164, 20, 48);

  // News REC overlay
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(18, 18, 84, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px monospace';
  ctx.fillText('LIVE · CAM 04', 24, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class Mission2PartBController {
  private readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private phase: Mission2PartBPhase = 'freefall_passive';
  private realTimeSec = 0;
  private phaseTimer = 0;
  private chaseElapsedSec = 0;
  private fadeOutAlpha = 0;
  private rebirthUnlocked = false;
  private rebirthUnlockBanner = false;
  private rebirthUnlockBannerTimer = 0;
  private missionCompleteSent = false;

  // Chase Telemetry
  private activeRingIdx = 0;
  private ringsPassed = 0;
  private timesCaught = 0;
  private triggeredEmily = new Set<number>();

  // Freefall state
  private hitObstacles = new Set<number>();
  private fallDownSpeed = 38;
  private freefallStreaksInst!: THREE.InstancedMesh;
  private readonly streakDummy = new THREE.Object3D();

  // Skyline Rings Visuals
  private readonly ringMeshes: THREE.Mesh[] = [];
  private readonly ringMats: THREE.MeshBasicMaterial[] = [];
  private readonly ringBeaconMesh: THREE.Mesh;

  // Mark Pursuer
  private readonly markWrapper: { visual: MarkBossVisual; dispose: () => void };
  private markPos = new THREE.Vector3(-42, 325, -56);
  private markVel = new THREE.Vector3();
  private markYaw = 0;
  private markChargeTimer = 3.5;
  private markAttackCooldown = 1.5;
  private markFlyAway = false;

  // Emily Visual
  private readonly emilyPool = new CharacterAssetPool();
  private readonly emilyRig: HumanoidRig;
  private readonly emilyGroup = new THREE.Group();
  private readonly emilyOrbMat: THREE.MeshBasicMaterial;
  private pendingEmilyIndex: 1 | 2 | 3 = 1;
  private emilyGrabTimer = 0;
  private emilyGrabPhase: 'pop' | 'teleported' = 'pop';

  // Maglev Hazard State
  private maglevTrainPassed = false;
  private maglevHitPlayer = false;

  // Bay Plunge State
  private bayEnteredWater = false;

  // Founders First Rebirth Visuals (Fire Column + Crowd)
  private readonly rebirthFireGroup = new THREE.Group();
  private readonly fireCoreMat: THREE.MeshBasicMaterial;
  private readonly fireOuterMat: THREE.MeshBasicMaterial;
  private readonly fireShockMat: THREE.MeshBasicMaterial;
  private readonly fireCoreMesh: THREE.Mesh;
  private readonly fireOuterMesh: THREE.Mesh;
  private readonly fireShockRing: THREE.Mesh;
  private readonly crowdGroup = new THREE.Group();
  private readonly crowdRigs: HumanoidRig[] = [];

  // Voss Penthouse Office Set (z = -4500)
  private readonly vossOfficeGroup = new THREE.Group();
  private vossLineIndex = 0;

  // Dialogue & Camera
  private activeCutsceneLine: DialogueScriptLine | null = null;
  private activeComms: DialogueScriptLine | null = null;
  private commsTimer = 0;
  private audioAdapter: DialogueAudioAdapter | null = null;

  private readonly camPos = new THREE.Vector3();
  private readonly camLookAt = new THREE.Vector3();
  private camFov = 62;

  private readonly dummyVec = new THREE.Vector3();
  private disposed = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly cityAdditions: CitySkylineAdditions,
    private readonly particleEffects: ParticleEffects,
    private readonly sound: SoundEffects,
    private readonly callbacks: Mission2PartBCallbacks,
    initialCheckpoint: StoryCheckpointId = 'mission2_part_b_freefall',
  ) {
    this.root.name = 'Mission2PartB';
    scene.add(this.root);

    this.markWrapper = createStandaloneMarkVisual();
    this.markWrapper.visual.root.visible = false;
    this.root.add(this.markWrapper.visual.root);

    // Emily (Blink) Teal Silhouette Rig
    this.emilyRig = new HumanoidRig(
      this.emilyPool,
      {
        gender: 'female',
        armorStyle: 'standard',
        skinColor: 0xdab49d,
        shirtColor: 0x0d9488,
        jacketColor: 0x14b8a6,
        pantsColor: 0x0f172a,
        hairStyle: 'ponytail',
        hairColor: 0x0f766e,
        accentColor: 0x5eead4,
        scaleX: 0.96,
        scaleY: 0.98,
        scaleZ: 0.96,
        shoulderScale: 0.95,
        hipScale: 1.0,
        waistScale: 0.92,
        headScale: 0.98,
        hasOuterLayer: true,
      },
      false,
    );
    this.emilyRig.setShadowCasting(false);
    this.emilyOrbMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    const emilyOrb = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.7, 1.15, 24)),
      this.emilyOrbMat,
    );
    emilyOrb.rotation.x = Math.PI * 0.5;
    emilyOrb.position.y = 0.12;
    this.emilyGroup.add(this.emilyRig.root, emilyOrb);
    this.emilyGroup.visible = false;
    this.root.add(this.emilyGroup);

    this.buildTowerObstacles();
    this.buildFreefallWindStreaks();
    this.ringBeaconMesh = this.buildSkylineRings();
    this.constFireRefs = this.buildRebirthFireColumn();
    this.fireCoreMesh = this.constFireRefs.core;
    this.fireOuterMesh = this.constFireRefs.outer;
    this.fireShockRing = this.constFireRefs.shock;
    this.fireCoreMat = this.constFireRefs.coreMat;
    this.fireOuterMat = this.constFireRefs.outerMat;
    this.fireShockMat = this.constFireRefs.shockMat;
    this.buildFoundersCrowd();
    this.buildVossOfficeSet();

    this.cityAdditions.resetTrapBillboard();
    this.cityAdditions.setFoundersCraterVisible(false);

    void initialCheckpoint;
  }

  private constFireRefs!: {
    core: THREE.Mesh;
    outer: THREE.Mesh;
    shock: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    outerMat: THREE.MeshBasicMaterial;
    shockMat: THREE.MeshBasicMaterial;
  };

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

  private buildTowerObstacles(): void {
    const ledgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.6,
      }),
    );
    const gondolaMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.35,
        roughness: 0.4,
        metalness: 0.5,
      }),
    );
    const debrisMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.78,
        roughness: 0.15,
      }),
    );

    for (const ob of TOWER_OBSTACLES) {
      const m = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(ob.w, ob.h, ob.d)),
        ob.kind === 'gondola'
          ? gondolaMat
          : ob.kind === 'ledge'
            ? ledgeMat
            : debrisMat,
      );
      m.position.set(ob.x, ob.y, ob.z);
      this.root.add(m);
      if (ob.kind === 'gondola') {
        const cableGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 160, 6));
        for (const sx of [-ob.w * 0.44, ob.w * 0.44]) {
          const cab = new THREE.Mesh(cableGeo, ledgeMat);
          cab.position.set(ob.x + sx, ob.y + 80, ob.z);
          this.root.add(cab);
        }
      }
    }
  }

  private buildFreefallWindStreaks(): void {
    const geo = this.trackGeo(new THREE.BoxGeometry(0.08, 4.8, 0.08));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.45,
      }),
    );
    this.freefallStreaksInst = new THREE.InstancedMesh(geo, mat, 48);
    this.freefallStreaksInst.frustumCulled = false;
    this.freefallStreaksInst.visible = false;
    this.root.add(this.freefallStreaksInst);
  }

  private buildSkylineRings(): THREE.Mesh {
    const torusGeo = this.trackGeo(new THREE.TorusGeometry(6.8, 0.42, 10, 32));
    for (let i = 0; i < SKYLINE_RINGS.length; i++) {
      const r = SKYLINE_RINGS[i];
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: r.emilyTrigger ? 0x14b8a6 : 0xff8c1a,
          transparent: true,
          opacity: 0.85,
        }),
      );
      const mesh = new THREE.Mesh(torusGeo, mat);
      mesh.position.set(r.x, r.y, r.z);
      if (i < SKYLINE_RINGS.length - 1) {
        const next = SKYLINE_RINGS[i + 1];
        mesh.lookAt(next.x, next.y, next.z);
      } else {
        mesh.rotation.x = Math.PI * 0.5;
      }
      mesh.visible = false;
      this.root.add(mesh);
      this.ringMeshes.push(mesh);
      this.ringMats.push(mat);
    }

    const beacon = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 160, 10, 1, true)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff8c1a,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    beacon.visible = false;
    this.root.add(beacon);
    return beacon;
  }

  private buildRebirthFireColumn(): {
    core: THREE.Mesh;
    outer: THREE.Mesh;
    shock: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    outerMat: THREE.MeshBasicMaterial;
    shockMat: THREE.MeshBasicMaterial;
  } {
    this.rebirthFireGroup.position.copy(FOUNDERS_CRATER_POS);
    this.rebirthFireGroup.visible = false;
    this.root.add(this.rebirthFireGroup);

    const coreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const outerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff5a00,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const shockMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff7b00,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );

    const core = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.4, 2.2, 52, 18, 1, true)),
      coreMat,
    );
    core.position.y = 26;

    const outer = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(3.2, 4.4, 52, 20, 1, true)),
      outerMat,
    );
    outer.position.y = 26;

    const shock = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(1.2, 2.4, 32)),
      shockMat,
    );
    shock.rotation.x = -Math.PI * 0.5;
    shock.position.y = 0.25;

    this.rebirthFireGroup.add(core, outer, shock);
    return { core, outer, shock, coreMat, outerMat, shockMat };
  }

  private buildFoundersCrowd(): void {
    this.crowdGroup.visible = false;
    this.root.add(this.crowdGroup);

    const phoneMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    const phoneGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.24, 0.03));

    const crowdCount = 14;
    for (let i = 0; i < crowdCount; i++) {
      const a = (i / crowdCount) * Math.PI * 2 + 0.18;
      const dist = 12.5 + (i % 3) * 2.2;
      const rig = new HumanoidRig(
        this.emilyPool,
        {
          gender: i % 2 === 0 ? 'female' : 'male',
          armorStyle: 'civilian',
          skinColor: i % 3 === 0 ? 0xd9b39c : i % 3 === 1 ? 0x8d5524 : 0xf1c27d,
          shirtColor: i % 2 === 0 ? 0x334155 : 0x1e293b,
          jacketColor: i % 4 === 0 ? 0x475569 : i % 4 === 1 ? 0x3b82f6 : i % 4 === 2 ? 0x991b1b : 0x0f766e,
          pantsColor: 0x0f172a,
          hairStyle: i % 2 === 0 ? 'ponytail' : 'shortCrop',
          hairColor: 0x1e1b18,
          accentColor: 0x38bdf8,
          scaleX: 1,
          scaleY: 1,
          scaleZ: 1,
          shoulderScale: 1,
          hipScale: 1,
          waistScale: 1,
          headScale: 1,
          hasOuterLayer: true,
        },
        false,
      );
      rig.setShadowCasting(false);
      rig.root.position.set(
        FOUNDERS_CRATER_POS.x + Math.cos(a) * dist,
        0.22,
        FOUNDERS_CRATER_POS.z + Math.sin(a) * dist,
      );
      rig.root.lookAt(FOUNDERS_CRATER_POS.x, 0.22, FOUNDERS_CRATER_POS.z);

      // Glowing smartphone held up recording PHONIX
      const phone = new THREE.Mesh(phoneGeo, phoneMat);
      phone.position.set(0.28, 1.56, 0.42);
      rig.root.add(phone);

      this.crowdGroup.add(rig.root);
      this.crowdRigs.push(rig);
    }
  }

  private buildVossOfficeSet(): void {
    this.vossOfficeGroup.position.copy(VOSS_OFFICE_ORIGIN);
    this.vossOfficeGroup.visible = false;
    this.root.add(this.vossOfficeGroup);

    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0f17,
        roughness: 0.28,
        metalness: 0.45,
      }),
    );
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(28, 0.5, 24)),
      floorMat,
    );
    floor.position.set(0, -0.25, 0);
    this.vossOfficeGroup.add(floor);

    const darkWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x080b12,
        roughness: 0.65,
        metalness: 0.2,
      }),
    );
    const ceiling = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(28, 0.5, 24)),
      darkWallMat,
    );
    ceiling.position.set(0, 7.2, 0);
    this.vossOfficeGroup.add(ceiling);

    // Curved Wall of Glowing Screens showing PHONIX rising from fire
    const screenTex = this.trackTex(makePhoniXRebirthScreenTexture());
    const screenMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: screenTex }),
    );
    const frameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.8,
        roughness: 0.3,
      }),
    );

    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.22;
      const rad = 11.2;
      const sx = Math.sin(ang) * rad;
      const sz = -Math.cos(ang) * rad + 2.0;

      const screenGroup = new THREE.Group();
      screenGroup.position.set(sx, 3.3, sz);
      screenGroup.lookAt(0, 3.3, 4.5);

      const casing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.35, 3.4, 0.16)),
        frameMat,
      );
      const panel = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(2.15, 3.15)),
        screenMat,
      );
      panel.position.z = 0.09;
      screenGroup.add(casing, panel);
      this.vossOfficeGroup.add(screenGroup);
    }

    // Sleek executive desk
    const desk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.4, 0.9, 1.5)),
      frameMat,
    );
    desk.position.set(0, 0.45, -1.6);
    this.vossOfficeGroup.add(desk);

    // Voss standing facing the glowing screens (his back to the camera)
    const vossRig = new HumanoidRig(
      this.emilyPool,
      {
        gender: 'male',
        armorStyle: 'civilian',
        skinColor: 0xe6c8b6,
        shirtColor: 0x090b10,
        jacketColor: 0x18181b,
        pantsColor: 0x09090b,
        hairStyle: 'shortCrop',
        hairColor: 0x111111,
        accentColor: 0xef233c,
        scaleX: 0.98,
        scaleY: 1.04,
        scaleZ: 0.98,
        shoulderScale: 1.0,
        hipScale: 0.96,
        waistScale: 0.88,
        headScale: 0.98,
        hasOuterLayer: true,
      },
      false,
    );
    vossRig.setShadowCasting(false);
    vossRig.root.position.set(0, 0, -4.4);
    vossRig.root.rotation.y = Math.PI; // Facing -Z into wall of fire screens!
    this.vossOfficeGroup.add(vossRig.root);

    const officeLight = new THREE.PointLight(0xff7b00, 3.6, 22, 1.4);
    officeLight.position.set(0, 3.5, -5.0);
    this.vossOfficeGroup.add(officeLight);
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.audioAdapter = adapter;
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'freefall_passive' ||
      this.phase === 'pullup_sweep' ||
      this.phase === 'emily_grab_cutscene' ||
      this.phase === 'founders_slam' ||
      this.phase === 'rebirth_black' ||
      this.phase === 'rebirth_embers' ||
      this.phase === 'rebirth_crater_ash' ||
      this.phase === 'rebirth_fire_pillar' ||
      this.phase === 'rebirth_mark_reveal' ||
      this.phase === 'rebirth_crowd_pullback' ||
      this.phase === 'news_broadcast' ||
      this.phase === 'voss_office' ||
      this.phase === 'mission_complete'
    );
  }

  public isFlightAllowed(): boolean {
    return (
      this.phase === 'pullup_sweep' ||
      this.phase === 'skyline_chase' ||
      this.phase === 'emily1_maglev' ||
      this.phase === 'emily2_billboard' ||
      this.phase === 'emily3_bay'
    );
  }

  public isRebirthUnlocked(): boolean {
    return this.rebirthUnlocked;
  }

  public start(
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
    checkpoint: StoryCheckpointId = 'mission2_part_b_freefall',
  ): void {
    this.realTimeSec = 0;
    this.phaseTimer = 0;
    this.chaseElapsedSec = 0;
    this.fadeOutAlpha = 0;
    this.missionCompleteSent = false;
    this.rebirthUnlockBanner = false;
    this.rebirthUnlockBannerTimer = 0;
    this.activeCutsceneLine = null;
    this.activeComms = null;
    this.hitObstacles.clear();
    this.triggeredEmily.clear();
    this.cityAdditions.resetTrapBillboard();
    this.cityAdditions.setFoundersCraterVisible(false);
    playerCharacter.setAshState(0);
    playerCharacter.setCustomDivePose(null, false);
    this.rebirthFireGroup.visible = false;
    this.crowdGroup.visible = false;
    this.vossOfficeGroup.visible = false;
    this.emilyGroup.visible = false;

    playerController.setMaxFlightAltitude(380);

    if (checkpoint === 'mission2_part_b_emily1') {
      this.startChaseAtRing(playerController, 4, true);
      return;
    }
    if (checkpoint === 'mission2_part_b_emily2') {
      this.startChaseAtRing(playerController, 8, true);
      return;
    }
    if (checkpoint === 'mission2_part_b_emily3') {
      this.startChaseAtRing(playerController, 12, true);
      return;
    }
    if (checkpoint === 'mission2_part_b_founders') {
      this.triggerFoundersSlam(playerController, playerCharacter);
      return;
    }

    // Default: Freefall down the North Face of KILLA Tower
    this.phase = 'freefall_passive';
    this.fallDownSpeed = 38;
    playerController.setCutsceneLock(true, true);
    playerController.teleportTo(-42, 315, -60.5, 0);
    playerCharacter.setCustomDivePose(Math.PI * 0.92, false);
    this.markWrapper.visual.root.visible = false;
    this.freefallStreaksInst.visible = true;
    this.camPos.set(-42, 323, -64.5);
    this.camLookAt.set(-42, 210, -61);
    this.callbacks.onCheckpointReached('mission2_part_b_freefall');
  }

  private startChaseAtRing(
    playerController: PlayerController,
    ringIdx: number,
    skipPrecedingEmilies: boolean,
  ): void {
    this.phase = 'skyline_chase';
    this.activeRingIdx = Math.min(SKYLINE_RINGS.length - 1, ringIdx);
    this.ringsPassed = ringIdx;
    if (skipPrecedingEmilies) {
      if (ringIdx >= 4) this.triggeredEmily.add(1);
      if (ringIdx >= 8) this.triggeredEmily.add(2);
      if (ringIdx >= 12) this.triggeredEmily.add(3);
    }
    const r = SKYLINE_RINGS[Math.max(0, ringIdx - 1)];
    playerController.setCutsceneLock(false, false);
    playerController.teleportTo(r.x, r.y, r.z, 0);
    this.callbacks.onEnableFlight();
    this.markPos.set(r.x, r.y + 4, r.z - 22);
    this.markWrapper.visual.root.visible = true;
    this.setRingsVisible(true);
  }

  private showComms(line: DialogueScriptLine): void {
    this.activeComms = line;
    this.commsTimer = line.commsDurationSec ?? 4.5;
    this.audioAdapter?.playLine(toDialogueLineState(line));
  }

  private showCutsceneLine(line: DialogueScriptLine): void {
    this.activeCutsceneLine = line;
    this.audioAdapter?.playLine(toDialogueLineState(line));
  }

  public requestPullUp(
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): boolean {
    if (this.phase !== 'freefall_steer') return false;
    this.phase = 'pullup_sweep';
    this.phaseTimer = 0;
    this.freefallStreaksInst.visible = false;
    playerCharacter.setCustomDivePose(null, false);
    playerController.setCutsceneLock(true, true);
    this.callbacks.onEnableFlight();
    this.sound.playFlightTakeoff();
    return true;
  }

  public onPlayerAttackTriggered(playerController: PlayerController): boolean {
    if (this.phase !== 'emily2_billboard') return false;
    if (this.cityAdditions.isTrapBillboardShattered()) return false;

    this.cityAdditions.shatterTrapBillboard();
    this.sound.playBillboardShatter();
    this.callbacks.onShakeCamera(0.75);
    this.callbacks.onTriggerFlash(0.42);
    this.particleEffects.emitBurst(
      TRAP_BILLBOARD_CENTER,
      36,
      0xff7b00,
      14.0,
      0.7,
      10,
      1.8,
    );

    // Propel PHONIX out through shattered LED face into open air
    playerController.setCutsceneLock(false, false);
    playerController.teleportTo(
      TRAP_BILLBOARD_CENTER.x,
      TRAP_BILLBOARD_CENTER.y - 0.5,
      TRAP_BILLBOARD_CENTER.z - 5.2,
      Math.PI,
    );
    playerController.velocity.set(0, 3.5, -18);
    this.callbacks.onEnableFlight();
    this.callbacks.onCheckpointReached('mission2_part_b_emily2');

    this.phase = 'skyline_chase';
    this.activeRingIdx = 8; // Ring 9 toward Bay
    this.setRingsVisible(true);
    this.markPos.set(TRAP_BILLBOARD_CENTER.x + 12, TRAP_BILLBOARD_CENTER.y + 8, TRAP_BILLBOARD_CENTER.z + 24);
    this.markWrapper.visual.root.visible = true;
    return true;
  }

  public advanceDialogue(
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): void {
    if (this.phase === 'rebirth_mark_reveal' && this.activeCutsceneLine) {
      this.activeCutsceneLine = null;
      this.markFlyAway = true;
      this.sound.playFlightTakeoff();
      this.phase = 'rebirth_crowd_pullback';
      this.phaseTimer = 0;
      return;
    }

    if (this.phase === 'news_broadcast' && this.activeCutsceneLine) {
      this.activeCutsceneLine = null;
      this.enterVossOffice(playerController, playerCharacter);
      return;
    }

    if (this.phase === 'voss_office' && this.activeCutsceneLine) {
      if (this.vossLineIndex + 1 < MISSION2_PARTB_VOSS_OFFICE_LINES.length) {
        this.vossLineIndex++;
        this.showCutsceneLine(MISSION2_PARTB_VOSS_OFFICE_LINES[this.vossLineIndex]);
      } else {
        this.activeCutsceneLine = null;
        this.finishMission();
      }
      return;
    }

    if (this.activeComms) {
      this.activeComms = null;
    }
  }

  private finishMission(): void {
    if (this.missionCompleteSent) return;
    this.missionCompleteSent = true;
    this.phase = 'mission_complete';
    this.callbacks.onMissionComplete({
      elapsedSeconds: Number(this.chaseElapsedSec.toFixed(1)),
      timesCaught: this.timesCaught,
      ringsPassed: this.ringsPassed,
      totalRings: SKYLINE_RINGS.length,
    });
  }

  private setRingsVisible(visible: boolean): void {
    for (let i = 0; i < this.ringMeshes.length; i++) {
      this.ringMeshes[i].visible = visible && i >= this.activeRingIdx;
    }
    this.ringBeaconMesh.visible = visible;
  }

  private triggerEmilyAmbush(
    emilyIndex: 1 | 2 | 3,
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): void {
    this.triggeredEmily.add(emilyIndex);
    this.pendingEmilyIndex = emilyIndex;
    this.phase = 'emily_grab_cutscene';
    this.emilyGrabTimer = 0;
    this.emilyGrabPhase = 'pop';
    this.setRingsVisible(false);
    this.markWrapper.visual.root.visible = false;

    playerController.setCutsceneLock(true, true);
    playerCharacter.setCustomDivePose(null, false);
    this.sound.playEmilyTeleport();
    this.callbacks.onTriggerFlash(0.65);

    const p = playerController.position;
    this.emilyGroup.visible = true;
    this.emilyGroup.position.set(p.x + 0.85, p.y - 0.1, p.z + 0.85);
    this.emilyGroup.lookAt(p.x, p.y, p.z);
    this.particleEffects.emitBurst(p, 24, 0x14b8a6, 9.5, 0.55, 8, 1.4);
  }

  private triggerFoundersSlam(
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): void {
    this.phase = 'founders_slam';
    this.phaseTimer = 0;
    this.setRingsVisible(false);
    this.freefallStreaksInst.visible = false;
    playerController.setCutsceneLock(true, true);
    playerController.teleportTo(
      FOUNDERS_CRATER_POS.x,
      24,
      FOUNDERS_CRATER_POS.z,
      0,
    );
    playerCharacter.setCustomDivePose(null, false);
    this.markWrapper.visual.root.visible = true;
    this.markPos.set(FOUNDERS_CRATER_POS.x, 25.5, FOUNDERS_CRATER_POS.z - 0.8);
    this.callbacks.onCheckpointReached('mission2_part_b_founders');
  }

  private enterVossOffice(
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): void {
    this.phase = 'voss_office';
    this.phaseTimer = 0;
    this.vossLineIndex = 0;
    this.fadeOutAlpha = 0;
    this.crowdGroup.visible = false;
    this.markWrapper.visual.root.visible = false;
    this.rebirthFireGroup.visible = false;
    this.vossOfficeGroup.visible = true;
    playerController.setCutsceneLock(true, true);
    playerController.teleportTo(VOSS_OFFICE_ORIGIN.x, 100, VOSS_OFFICE_ORIGIN.z + 20, 0);
    playerCharacter.root.visible = false;
    this.camPos.set(VOSS_OFFICE_ORIGIN.x + 2.8, 2.35, VOSS_OFFICE_ORIGIN.z + 2.6);
    this.camLookAt.set(VOSS_OFFICE_ORIGIN.x, 2.5, VOSS_OFFICE_ORIGIN.z - 8.5);
    this.showCutsceneLine(MISSION2_PARTB_VOSS_OFFICE_LINES[0]);
  }

  public update(
    dt: number,
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): CutsceneCameraOverride | null {
    if (this.disposed) return null;
    this.realTimeSec += dt;
    if (
      this.phase !== 'mission_complete' &&
      this.phase !== 'news_broadcast' &&
      this.phase !== 'voss_office'
    ) {
      this.chaseElapsedSec += dt;
    }

    if (this.rebirthUnlockBannerTimer > 0) {
      this.rebirthUnlockBannerTimer -= dt;
      if (this.rebirthUnlockBannerTimer <= 0) {
        this.rebirthUnlockBanner = false;
      }
    }

    if (this.activeComms) {
      this.commsTimer -= dt;
      if (this.commsTimer <= 0) {
        this.activeComms = null;
      }
    }

    this.phaseTimer += dt;

    // ------------------------------------------------------------------
    // 1. FREEFALL PASSIVE (First 3 seconds plummeting down KILLA Tower)
    // ------------------------------------------------------------------
    if (this.phase === 'freefall_passive' || this.phase === 'freefall_steer') {
      this.fallDownSpeed = Math.min(58, this.fallDownSpeed + 8.5 * dt);
      const p = playerController.position;

      let vx = 0;
      let vz = 0;
      if (this.phase === 'freefall_steer') {
        const flags = playerController.getCombinedMoveFlags();
        const inp = playerController.getInputState();
        const steerX = Number(inp.right) - Number(inp.left);
        const steerZ = Number(inp.backward) - Number(inp.forward);
        vx = THREE.MathUtils.clamp(steerX + (flags.hasHorizMove && steerX === 0 ? 0 : 0), -1, 1) * 20;
        vz = steerZ * 14;
      }

      p.x = THREE.MathUtils.clamp(p.x + vx * dt, -56, -28);
      p.z = THREE.MathUtils.clamp(p.z + vz * dt, -76, TOWER_NORTH_WALL_Z - 1.5);
      p.y -= this.fallDownSpeed * dt;

      playerCharacter.root.position.copy(p);
      playerCharacter.root.rotation.y = 0;
      playerCharacter.updateAnimation(dt, 0, 20, false, -this.fallDownSpeed, p.y);

      // Wind streaks rushing upward past falling player
      for (let i = 0; i < 48; i++) {
        const sx = -56 + ((i * 19.3) % 28);
        const sz = -72 + ((i * 11.7) % 16);
        const syOffset = (((this.realTimeSec * 46 + i * 7.1) % 60) - 30);
        this.streakDummy.position.set(sx, p.y + syOffset, sz);
        this.streakDummy.updateMatrix();
        this.freefallStreaksInst.setMatrixAt(i, this.streakDummy.matrix);
      }
      this.freefallStreaksInst.instanceMatrix.needsUpdate = true;

      // Tower obstacle dodge check during steering
      if (this.phase === 'freefall_steer') {
        for (let i = 0; i < TOWER_OBSTACLES.length; i++) {
          if (this.hitObstacles.has(i)) continue;
          const ob = TOWER_OBSTACLES[i];
          if (
            Math.abs(p.x - ob.x) < ob.w * 0.55 &&
            Math.abs(p.y - ob.y) < ob.h * 0.9 &&
            Math.abs(p.z - ob.z) < ob.d * 0.65
          ) {
            this.hitObstacles.add(i);
            this.sound.playImpactCrash(p, true);
            this.callbacks.onShakeCamera(0.55);
            this.callbacks.onDamagePlayer(10);
            this.particleEffects.emitBurst(p, 16, 0xbae6fd, 9, 0.5, 8, 1.4);
          }
        }
      }

      if (this.phase === 'freefall_passive' && this.phaseTimer >= 3.0) {
        this.phase = 'freefall_steer';
        this.phaseTimer = 0;
        this.showComms(MISSION2_PARTB_FREEFALL_COMMS);
      }

      // Safety auto-pullup if player falls down close to street without pressing Space
      if (this.phase === 'freefall_steer' && p.y <= 36) {
        this.requestPullUp(playerController, playerCharacter);
      }

      // Dramatic camera looking DOWN past PHONIX at Meridian City rushing up
      this.camPos.set(p.x, p.y + 7.2, p.z - 4.2);
      this.camLookAt.set(p.x, Math.max(0, p.y - 68), p.z - 2.0);
      this.camFov = 72;
      return {
        enabled: true,
        position: this.camPos,
        lookAt: this.camLookAt,
        fov: this.camFov,
      };
    }

    // ------------------------------------------------------------------
    // 2. PULL-UP SWEEP OUT OVER CITY + MARK BURSTS OUT
    // ------------------------------------------------------------------
    if (this.phase === 'pullup_sweep') {
      const t = Math.min(1, this.phaseTimer / 1.25);
      const p = playerController.position;
      p.x = THREE.MathUtils.lerp(-42, -32, t);
      p.y = THREE.MathUtils.lerp(Math.max(58, p.y), 74, t * 0.65);
      p.z = THREE.MathUtils.lerp(p.z, -24, t);
      playerCharacter.root.position.copy(p);
      playerCharacter.root.rotation.y = Math.PI * 0.08;
      playerCharacter.updateAnimation(dt, 22, 23, false, 4, p.y, {
        isFlying: true,
        isFastFlight: true,
        isChannelingTelekinesis: false,
        lightningCastTimer: 0,
      });

      this.camPos.set(p.x - 3.5, p.y + 2.2, p.z - 6.8);
      this.camLookAt.set(p.x + 2, p.y + 0.5, p.z + 18);
      this.camFov = 68;

      if (this.phaseTimer >= 1.25) {
        playerController.setCutsceneLock(false, false);
        playerController.teleportTo(p.x, p.y, p.z, 0);
        playerController.velocity.set(4, 2, 18);
        this.markPos.set(-42, p.y + 18, -46);
        this.markWrapper.visual.root.visible = true;
        this.sound.playExplosionAt(18, 'medium', this.markPos);
        this.callbacks.onShakeCamera(0.45);
        this.phase = 'skyline_chase';
        this.activeRingIdx = 0;
        this.setRingsVisible(true);
      }
      return {
        enabled: true,
        position: this.camPos,
        lookAt: this.camLookAt,
        fov: this.camFov,
      };
    }

    // ------------------------------------------------------------------
    // 3. SKYLINE CHASE + RINGS + MARK PURSUER
    // ------------------------------------------------------------------
    if (this.phase === 'skyline_chase') {
      this.updateSkylineRings(dt, playerController, playerCharacter);
      this.updateMarkPursuer(dt, playerController);
      return null;
    }

    // ------------------------------------------------------------------
    // 4. EMILY TELEPORT GRAB CUTSCENE (Flash + Grab -> Hazard)
    // ------------------------------------------------------------------
    if (this.phase === 'emily_grab_cutscene') {
      this.emilyGrabTimer += dt;
      const p = playerController.position;

      if (this.emilyGrabPhase === 'pop') {
        this.emilyRig.updatePose(dt, 'meleeStrike', 0);
        this.emilyOrbMat.opacity = 0.55 + Math.sin(this.realTimeSec * 24) * 0.25;
        this.camPos.set(p.x + 2.8, p.y + 1.4, p.z + 3.2);
        this.camLookAt.set(p.x + 0.4, p.y + 0.8, p.z + 0.4);

        if (this.emilyGrabTimer >= 0.48) {
          this.emilyGrabPhase = 'teleported';
          this.emilyGrabTimer = 0;
          this.sound.playEmilyTeleport();
          this.callbacks.onTriggerFlash(0.88);
          this.callbacks.onShakeCamera(0.35);

          if (this.pendingEmilyIndex === 1) {
            playerController.teleportTo(
              EMILY1_DROP_POS.x,
              EMILY1_DROP_POS.y,
              EMILY1_DROP_POS.z,
              Math.PI * 0.5,
            );
            this.cityAdditions.positionTrainForEmilyAmbush();
            this.sound.playMaglevWhoosh();
            this.showComms(MISSION2_PARTB_EMILY_1_LINE);
          } else if (this.pendingEmilyIndex === 2) {
            playerController.teleportTo(
              TRAP_BILLBOARD_INSIDE_POS.x,
              TRAP_BILLBOARD_INSIDE_POS.y,
              TRAP_BILLBOARD_INSIDE_POS.z,
              Math.PI,
            );
            this.showComms(MISSION2_PARTB_EMILY_2_LINE);
          } else {
            playerController.teleportTo(
              BAY_DROP_POS.x,
              BAY_DROP_POS.y,
              BAY_DROP_POS.z,
              Math.PI,
            );
            this.showComms(MISSION2_PARTB_EMILY_3_LINE);
          }

          this.emilyGroup.position.set(
            playerController.position.x + 1.2,
            playerController.position.y + 0.3,
            playerController.position.z - 1.1,
          );
        }
        return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 64 };
      }

      // Fade out Emily in teal burst & drop player into interactive hazard
      this.emilyGroup.lookAt(p.x, p.y, p.z);
      this.emilyRig.updatePose(dt, 'idle', 0);
      this.camPos.set(p.x - 3.6, p.y + 1.8, p.z - 4.2);
      this.camLookAt.set(p.x, p.y + 0.8, p.z);

      if (this.emilyGrabTimer >= 0.55) {
        this.emilyGroup.visible = false;
        this.particleEffects.emitBurst(
          this.emilyGroup.position,
          26,
          0x14b8a6,
          10,
          0.55,
          8,
          1.4,
        );
        playerController.setCutsceneLock(false, false);

        if (this.pendingEmilyIndex === 1) {
          this.phase = 'emily1_maglev';
          this.phaseTimer = 0;
          this.maglevTrainPassed = false;
          this.maglevHitPlayer = false;
        } else if (this.pendingEmilyIndex === 2) {
          this.phase = 'emily2_billboard';
          this.phaseTimer = 0;
          this.cityAdditions.resetTrapBillboard();
        } else {
          this.phase = 'emily3_bay';
          this.phaseTimer = 0;
          this.bayEnteredWater = false;
        }
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 64 };
    }

    // ------------------------------------------------------------------
    // 5. EMILY HAZARD #1: MAGLEV TRACK ("Mind the gap!")
    // ------------------------------------------------------------------
    if (this.phase === 'emily1_maglev') {
      const p = playerController.position;
      const trainPos = this.cityAdditions.getTrainWorldPosition(this.dummyVec);
      const distToTrain = p.distanceTo(trainPos);

      if (!this.maglevHitPlayer && distToTrain < 5.6 && Math.abs(p.y - trainPos.y) < 3.4) {
        this.maglevHitPlayer = true;
        this.sound.playMaglevWhoosh();
        this.sound.playImpactCrash(p, true);
        this.callbacks.onShakeCamera(0.8);
        const knock = new THREE.Vector3(-12, 11, 14);
        this.callbacks.onDamagePlayer(26, knock);
        this.particleEffects.emitBurst(p, 24, 0x38bdf8, 11, 0.55, 8, 1.4);
      }

      if (trainPos.x < -18 && Math.abs(trainPos.z - 97) < 16) {
        this.maglevTrainPassed = true;
      }

      const clearedTrack =
        Math.abs(p.z - EMILY1_DROP_POS.z) > 4.2 ||
        p.y > EMILY1_DROP_POS.y + 3.8 ||
        this.maglevTrainPassed ||
        this.phaseTimer > 4.2;

      if (clearedTrack && (this.phaseTimer > 2.2 || this.maglevTrainPassed)) {
        this.callbacks.onCheckpointReached('mission2_part_b_emily1');
        this.phase = 'skyline_chase';
        this.activeRingIdx = 3;
        this.setRingsVisible(true);
        this.markPos.set(p.x + 18, p.y + 10, p.z - 22);
        this.markWrapper.visual.root.visible = true;
      }
      return null;
    }

    // ------------------------------------------------------------------
    // 6. EMILY HAZARD #2: TRAPPED INSIDE BILLBOARD ("You're on TV!")
    // ------------------------------------------------------------------
    if (this.phase === 'emily2_billboard') {
      const p = playerController.position;
      // Keep PHONIX inside the glowing billboard enclosure until shattered
      p.x = THREE.MathUtils.clamp(
        p.x,
        TRAP_BILLBOARD_CENTER.x - 5.1,
        TRAP_BILLBOARD_CENTER.x + 5.1,
      );
      p.y = THREE.MathUtils.clamp(
        p.y,
        TRAP_BILLBOARD_CENTER.y - 2.6,
        TRAP_BILLBOARD_CENTER.y + 2.5,
      );
      p.z = THREE.MathUtils.clamp(
        p.z,
        TRAP_BILLBOARD_CENTER.z + 0.5,
        TRAP_BILLBOARD_CENTER.z + 3.9,
      );
      return null;
    }

    // ------------------------------------------------------------------
    // 7. EMILY HAZARD #3: HIGH ABOVE SAPPHIRE BAY ("Bye, new kid!")
    // ------------------------------------------------------------------
    if (this.phase === 'emily3_bay') {
      const p = playerController.position;
      if (!this.bayEnteredWater) {
        // Plunge down into Sapphire Bay dark water
        playerController.velocity.y = Math.min(playerController.velocity.y - 34 * dt, -28);
        if (p.y <= WATER_SURFACE_Y + 0.4) {
          this.bayEnteredWater = true;
          p.y = WATER_SURFACE_Y + 0.25;
          playerController.velocity.y = 0;
          this.sound.playBaySplash();
          this.callbacks.onShakeCamera(0.55);
          this.particleEffects.emitBurst(p, 48, 0xe0f2fe, 14, 0.9, 10, 2.0);
          this.callbacks.onEnableFlight();
        }
      } else if (p.y >= 13.5) {
        this.callbacks.onCheckpointReached('mission2_part_b_emily3');
        this.phase = 'skyline_chase';
        this.activeRingIdx = 12; // Final 4 rings leading back to Founders Square
        this.setRingsVisible(true);
        this.markPos.set(p.x - 16, p.y + 12, p.z + 26);
        this.markWrapper.visual.root.visible = true;
      }
      return null;
    }

    // ------------------------------------------------------------------
    // 8. FOUNDERS SQUARE SLAM -> THE FIRST REBIRTH SEQUENCE
    // ------------------------------------------------------------------
    if (this.phase === 'founders_slam') {
      const t = Math.min(1, this.phaseTimer / 1.15);
      const dropY = THREE.MathUtils.lerp(24, FOUNDERS_CRATER_POS.y + 0.25, t * t);
      playerController.teleportTo(
        FOUNDERS_CRATER_POS.x,
        dropY,
        FOUNDERS_CRATER_POS.z,
        0,
      );
      this.markPos.set(FOUNDERS_CRATER_POS.x, dropY + 1.4, FOUNDERS_CRATER_POS.z - 0.9);
      this.markYaw = 0;
      this.markWrapper.visual.update(dt, 'meleeStrike', 18, dropY > 1, false, 0.9, this.realTimeSec);

      if (t >= 1 && this.phaseTimer < 1.25) {
        this.cityAdditions.setFoundersCraterVisible(true);
        this.sound.playImpactCrash(FOUNDERS_CRATER_POS, true);
        this.callbacks.onShakeCamera(1.1);
        this.callbacks.onForceHealthZero();
        this.particleEffects.emitBurst(FOUNDERS_CRATER_POS, 42, 0xf97316, 14, 0.85, 8, 1.8);
        playerCharacter.setCustomDivePose(null, true);
      }
      if (this.phaseTimer >= 1.15) {
        playerCharacter.setCustomDivePose(null, true);
        this.markPos.set(FOUNDERS_CRATER_POS.x, FOUNDERS_CRATER_POS.y + 0.05, FOUNDERS_CRATER_POS.z - 6.8);
      }
      this.fadeOutAlpha = THREE.MathUtils.clamp((this.phaseTimer - 1.35) / 0.8, 0, 1);

      this.camPos.set(FOUNDERS_CRATER_POS.x + 6.5, 4.8, FOUNDERS_CRATER_POS.z - 8.5);
      this.camLookAt.set(FOUNDERS_CRATER_POS.x, 0.8, FOUNDERS_CRATER_POS.z);

      if (this.phaseTimer >= 2.2) {
        this.phase = 'rebirth_black';
        this.phaseTimer = 0;
        this.fadeOutAlpha = 1;
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 56 };
    }

    if (this.phase === 'rebirth_black') {
      this.fadeOutAlpha = 1;
      if (this.phaseTimer >= 1.35) {
        this.phase = 'rebirth_embers';
        this.phaseTimer = 0;
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 54 };
    }

    if (this.phase === 'rebirth_embers') {
      this.fadeOutAlpha = Math.max(0.18, 1 - this.phaseTimer / 1.5);
      if (Math.random() < dt * 16) {
        this.particleEffects.emitBurst(
          new THREE.Vector3(
            FOUNDERS_CRATER_POS.x + (Math.random() - 0.5) * 4,
            0.35,
            FOUNDERS_CRATER_POS.z + (Math.random() - 0.5) * 4,
          ),
          3,
          0xff7b00,
          2.2,
          1.4,
          -1.5,
          1.2,
        );
      }
      this.camPos.set(FOUNDERS_CRATER_POS.x + 3.8, 2.4, FOUNDERS_CRATER_POS.z + 4.8);
      this.camLookAt.set(FOUNDERS_CRATER_POS.x, 0.4, FOUNDERS_CRATER_POS.z);
      if (this.phaseTimer >= 1.65) {
        this.phase = 'rebirth_crater_ash';
        this.phaseTimer = 0;
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 52 };
    }

    if (this.phase === 'rebirth_crater_ash') {
      this.fadeOutAlpha = Math.max(0, this.fadeOutAlpha - dt * 1.4);
      const ashT = Math.min(1, this.phaseTimer / 1.25);
      playerCharacter.setAshState(ashT);
      playerCharacter.updateAnimation(dt, 0, 10, true, 0, 0);

      // Grey ash flakes rising gently off PHONIX
      if (Math.random() < dt * 18) {
        this.particleEffects.emitBurst(
          new THREE.Vector3(
            FOUNDERS_CRATER_POS.x + (Math.random() - 0.5) * 1.4,
            0.35,
            FOUNDERS_CRATER_POS.z + (Math.random() - 0.5) * 1.4,
          ),
          3,
          this.phaseTimer > 1.5 ? 0xff7b00 : 0x94a3b8,
          2.0,
          1.2,
          -1.8,
          1.0,
        );
      }

      if (this.phaseTimer >= 2.2) {
        this.phase = 'rebirth_fire_pillar';
        this.phaseTimer = 0;
        this.rebirthFireGroup.visible = true;
        this.sound.playRebirthColumnRoar();
        this.callbacks.onShakeCamera(1.2);
        this.callbacks.onTriggerFlash(0.92);
        this.callbacks.onRestoreFullHealth();
        this.rebirthUnlocked = true;
        this.rebirthUnlockBanner = true;
        this.rebirthUnlockBannerTimer = 8.0;
        this.callbacks.onRebirthUnlocked();
        playerCharacter.setAshState(0);
        playerCharacter.setCustomDivePose(null, false);
        playerController.teleportTo(
          FOUNDERS_CRATER_POS.x,
          FOUNDERS_CRATER_POS.y + 0.1,
          FOUNDERS_CRATER_POS.z,
          0,
        );
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 50 };
    }

    if (this.phase === 'rebirth_fire_pillar') {
      const t = this.phaseTimer;
      const columnAlpha = t < 2.2 ? Math.min(1, t / 0.25) : Math.max(0, 1 - (t - 2.2) / 0.8);
      this.fireCoreMat.opacity = 0.94 * columnAlpha;
      this.fireOuterMat.opacity = 0.72 * columnAlpha;
      this.fireCoreMesh.scale.set(
        1 + Math.sin(t * 24) * 0.12,
        1,
        1 + Math.cos(t * 20) * 0.12,
      );
      this.fireOuterMesh.scale.set(
        1 + Math.sin(t * 17) * 0.18,
        1,
        1 + Math.cos(t * 19) * 0.18,
      );

      const shockRadius = 1 + t * 18;
      this.fireShockRing.scale.setScalar(shockRadius);
      this.fireShockMat.opacity = Math.max(0, 0.85 - t * 0.45);

      playerCharacter.updateAnimation(dt, 0, 10, true, 0, 0);
      this.markWrapper.visual.update(dt, 'idle', 0, false, false, 0.05, this.realTimeSec);

      this.camPos.set(
        FOUNDERS_CRATER_POS.x + 10.5,
        THREE.MathUtils.lerp(2.8, 7.5, Math.min(1, t / 2.2)),
        FOUNDERS_CRATER_POS.z + 11.5,
      );
      this.camLookAt.set(FOUNDERS_CRATER_POS.x, 4.5, FOUNDERS_CRATER_POS.z);

      if (t >= 3.0) {
        this.rebirthFireGroup.visible = false;
        this.phase = 'rebirth_mark_reveal';
        this.phaseTimer = 0;
        this.markFlyAway = false;
        this.markWrapper.visual.root.position.set(
          FOUNDERS_CRATER_POS.x,
          FOUNDERS_CRATER_POS.y,
          FOUNDERS_CRATER_POS.z + 6.5,
        );
        this.markWrapper.visual.root.rotation.y = Math.PI;
        this.showCutsceneLine(MISSION2_PARTB_MARK_STUNNED_LINE);
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 56 };
    }

    if (this.phase === 'rebirth_mark_reveal') {
      playerCharacter.updateAnimation(dt, 0, 10, true, 0, 0);
      this.markWrapper.visual.update(dt, 'idle', 0, false, false, 0, this.realTimeSec);
      this.camPos.set(FOUNDERS_CRATER_POS.x - 4.2, 2.3, FOUNDERS_CRATER_POS.z + 11.8);
      this.camLookAt.set(FOUNDERS_CRATER_POS.x, 1.5, FOUNDERS_CRATER_POS.z + 4.8);
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 50 };
    }

    if (this.phase === 'rebirth_crowd_pullback') {
      if (this.markFlyAway) {
        this.markWrapper.visual.root.position.y += 58 * dt;
        this.markWrapper.visual.update(dt, 'idle', 38, true, false, 0.85, this.realTimeSec);
        if (this.markWrapper.visual.root.position.y > 140) {
          this.markWrapper.visual.root.visible = false;
        }
      }
      this.crowdGroup.visible = true;
      for (let i = 0; i < this.crowdRigs.length; i++) {
        this.crowdRigs[i].updatePose(dt, 'idle', 0);
      }
      const pT = Math.min(1, this.phaseTimer / 2.6);
      this.camPos.set(
        FOUNDERS_CRATER_POS.x - THREE.MathUtils.lerp(4.2, 16.5, pT),
        THREE.MathUtils.lerp(2.5, 13.5, pT),
        FOUNDERS_CRATER_POS.z + THREE.MathUtils.lerp(11.8, 22.0, pT),
      );
      this.camLookAt.set(FOUNDERS_CRATER_POS.x, 1.2, FOUNDERS_CRATER_POS.z);

      if (this.phaseTimer >= 3.2) {
        this.phase = 'news_broadcast';
        this.phaseTimer = 0;
        this.sound.playNewsChime();
        this.showCutsceneLine(MISSION2_PARTB_NEWS_ANCHOR_LINE);
      }
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 56 };
    }

    // ------------------------------------------------------------------
    // 9. NEWS BROADCAST & VOSS'S OFFICE
    // ------------------------------------------------------------------
    if (this.phase === 'news_broadcast' || this.phase === 'voss_office') {
      return { enabled: true, position: this.camPos, lookAt: this.camLookAt, fov: 54 };
    }

    return null;
  }

  private updateSkylineRings(
    dt: number,
    playerController: PlayerController,
    playerCharacter: PlayerCharacter,
  ): void {
    const p = playerController.position;
    const targetRing = SKYLINE_RINGS[this.activeRingIdx];
    if (!targetRing) return;

    this.ringBeaconMesh.position.set(targetRing.x, targetRing.y, targetRing.z);

    for (let i = this.activeRingIdx; i < this.ringMeshes.length; i++) {
      const m = this.ringMeshes[i];
      const mat = this.ringMats[i];
      if (i === this.activeRingIdx) {
        mat.opacity = 0.85 + Math.sin(this.realTimeSec * 7.5) * 0.15;
        m.scale.setScalar(1.0 + Math.sin(this.realTimeSec * 4.5) * 0.07);
      } else {
        mat.opacity = 0.28;
        m.scale.setScalar(0.92);
      }
    }

    const d = Math.hypot(
      p.x - targetRing.x,
      (p.y - targetRing.y) * 0.72,
      p.z - targetRing.z,
    );

    if (d <= 9.5) {
      this.ringsPassed++;
      this.sound.playKeycardPickup();
      this.particleEffects.emitBurst(
        new THREE.Vector3(targetRing.x, targetRing.y, targetRing.z),
        22,
        targetRing.emilyTrigger ? 0x14b8a6 : 0xff8c1a,
        10,
        0.5,
        0,
        1.4,
      );
      this.ringMeshes[this.activeRingIdx].visible = false;

      const emilyTrig = targetRing.emilyTrigger;
      if (emilyTrig && !this.triggeredEmily.has(emilyTrig)) {
        this.triggerEmilyAmbush(emilyTrig, playerController, playerCharacter);
        return;
      }

      if (this.activeRingIdx + 1 >= SKYLINE_RINGS.length) {
        this.triggerFoundersSlam(playerController, playerCharacter);
        return;
      }
      this.activeRingIdx++;
    }
    void dt;
  }

  private updateMarkPursuer(
    dt: number,
    playerController: PlayerController,
  ): void {
    const p = playerController.position;
    this.markWrapper.visual.root.visible = true;
    this.markAttackCooldown = Math.max(0, this.markAttackCooldown - dt);
    this.markChargeTimer -= dt;

    const toPlayer = this.dummyVec.copy(p).sub(this.markPos);
    const dist = toPlayer.length();
    if (dist > 0.01) {
      this.markYaw = Math.atan2(toPlayer.x, toPlayer.z);
    }

    const isCharging = this.markChargeTimer <= 0;
    const speed = isCharging ? 38.0 : dist > 26 ? 27.5 : 19.5;
    if (dist > 0.1) {
      toPlayer.divideScalar(dist);
      this.markVel.lerp(toPlayer.multiplyScalar(speed), Math.min(1, dt * 6));
    }
    this.markPos.addScaledVector(this.markVel, dt);

    if (dist <= 2.9 && this.markAttackCooldown <= 0) {
      this.markAttackCooldown = 3.2;
      this.markChargeTimer = 4.5 + Math.random() * 2.5;
      this.timesCaught++;
      this.sound.playImpactCrash(p, true);
      this.callbacks.onShakeCamera(0.75);
      this.callbacks.onHitPause(0.06);

      // Keep PHONIX alive above 12 HP during skyline chase so Rebirth stays scripted at Founders Square
      const safeDamage = Math.max(0, Math.min(18, playerController.health - 12));
      const knock = this.markVel.clone().normalize().multiplyScalar(22);
      knock.y = 6.5;
      if (safeDamage > 0) {
        this.callbacks.onDamagePlayer(safeDamage, knock);
      } else {
        playerController.velocity.add(knock);
      }
      this.particleEffects.emitBurst(p, 24, 0x38bdf8, 12, 0.5, 4, 1.5);
    } else if (this.markChargeTimer < -1.8) {
      this.markChargeTimer = 4.2 + Math.random() * 2.5;
    }

    this.markWrapper.visual.root.position.copy(this.markPos);
    this.markWrapper.visual.root.rotation.y = this.markYaw;
    this.markWrapper.visual.update(
      dt,
      isCharging ? 'meleeStrike' : 'idle',
      this.markVel.length(),
      true,
      false,
      isCharging ? 0.95 : 0.35,
      this.realTimeSec,
    );
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (this.phase === 'skyline_chase') {
      const r = SKYLINE_RINGS[this.activeRingIdx];
      if (r) {
        pool.submitAnchor(r.x, r.y, r.z, r.y - 4, 0xff8c1a, 5.2, 16.0);
      }
    }
    if (this.markWrapper.visual.root.visible) {
      pool.submitAnchor(
        this.markPos.x,
        this.markPos.y + 1.2,
        this.markPos.z,
        this.markPos.y,
        0x38bdf8,
        3.2,
        10.0,
      );
    }
    if (this.rebirthFireGroup.visible) {
      pool.submitAnchor(
        FOUNDERS_CRATER_POS.x,
        8.0,
        FOUNDERS_CRATER_POS.z,
        0,
        0xff6b00,
        10.0,
        36.0,
      );
    }
  }

  public getTelemetrySummary(
    playerPos: THREE.Vector3,
    gameOver: boolean,
  ): MissionTelemetry {
    let objective: MissionObjectiveState | null = null;
    if (this.phase === 'freefall_steer') {
      objective = {
        title: 'Steer Clear & Pull Up',
        detail: 'Dodge tower debris and press SPACE to pull into flight!',
      };
    } else if (this.phase === 'skyline_chase') {
      const r = SKYLINE_RINGS[this.activeRingIdx];
      objective = {
        title: 'Escape Vanguard',
        detail: `Follow the skyline ring route (${this.ringsPassed}/${SKYLINE_RINGS.length})`,
        targetPos: r ? { x: r.x, y: r.y, z: r.z } : undefined,
        distanceMeters: r
          ? Math.round(Math.hypot(playerPos.x - r.x, playerPos.y - r.y, playerPos.z - r.z))
          : undefined,
      };
    } else if (this.phase === 'emily1_maglev') {
      objective = {
        title: 'Get off the Maglev Track!',
        detail: 'Oncoming train ahead — jump or fly clear!',
      };
    } else if (this.phase === 'emily2_billboard') {
      objective = {
        title: 'Break Out of the Billboard',
        detail: 'Attack the front LED screen (LMB or hold LMB Blaze Fist)!',
      };
    } else if (this.phase === 'emily3_bay') {
      objective = {
        title: 'Escape Sapphire Bay',
        detail: this.bayEnteredWater
          ? 'Fly upward back toward downtown Meridian City!'
          : 'Plunging toward the harbor — brace for impact!',
      };
    }

    return {
      mode: 'mission2_part_b',
      cutsceneActive: this.isInputBlocked(),
      activeDialogue: this.activeCutsceneLine
        ? toDialogueLineState(this.activeCutsceneLine)
        : this.activeComms
          ? toDialogueLineState(this.activeComms)
          : null,
      objective,
      interactionPrompt: null,
      holdInteractProgress: null,
      guardsNeutralized: 0,
      totalGuards: 0,
      doorsBreached: 0,
      elapsedSeconds: Number(this.chaseElapsedSec.toFixed(1)),
      partAComplete: false,
      missionComplete: this.phase === 'mission_complete',
      hasKeycard: false,
      flightEnabled: this.isFlightAllowed(),
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: this.rebirthUnlocked,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver,
      fadeOutAlpha: this.fadeOutAlpha,
      partLabel: 'Mission 2 · Freefall',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason: null,
      partBStats:
        this.phase === 'mission_complete'
          ? {
              elapsedSeconds: Number(this.chaseElapsedSec.toFixed(1)),
              timesCaught: this.timesCaught,
              ringsPassed: this.ringsPassed,
              totalRings: SKYLINE_RINGS.length,
            }
          : null,
      newsBroadcast:
        this.phase === 'news_broadcast'
          ? {
              headline:
                'KILLA INC: FIVE SUPERHUMANS ROGUE AFTER HQ ATTACK',
              ticker:
                'BREAKING · KILLA CORP CEO VOSS ADDRESSES MERIDIAN CITY · "TRUST KILLA\'S NEWEST PROTECTOR" · FOUNDERS SQUARE CORDONS IN PLACE ·',
            }
          : null,
      rebirthUnlockBanner: this.rebirthUnlockBanner,
      pullUpPrompt: this.phase === 'freefall_steer',
      billboardBreakPrompt: this.phase === 'emily2_billboard',
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.audioAdapter?.stopLine();
    this.markWrapper.dispose();
    this.emilyPool.dispose();
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
  }
}
