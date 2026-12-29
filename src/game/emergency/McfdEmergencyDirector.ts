import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { HumanoidAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel } from '../types';
import {
  buildCompositeVehicleMesh,
  BuiltVehicleModel,
} from '../world/VehicleModels';
import {
  MCFD_STATION_LAYOUT,
  McfdStationBuilder,
} from './McfdStationBuilder';

export type McfdEmergencyKind =
  | 'cat_in_tree'
  | 'car_tow'
  | 'road_blockage'
  | 'fire_hazard';

export type McfdEmergencyStage =
  | 'awaiting_dispatch'
  | 'dispatched'
  | 'working'
  | 'towing'
  | 'resolved';

export interface ActiveMcfdEmergency {
  id: number;
  kind: McfdEmergencyKind;
  stage: McfdEmergencyStage;
  title: string;
  district: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  workProgress: number; // 0..1
  requiredWorkSeconds: number;
  assignedUnitId: string | null;
  assignedStationId: 's1' | 's2';
  // Optional Citizen witness / owner / stranded driver
  citizenRig: HumanoidRig | null;
  citizenPos: THREE.Vector3;
  citizenYaw: number;
  // Kind-specific pooled visuals & state
  rootGroup: THREE.Group;
  colliderId: string | null;
  // cat_in_tree
  catGroup: THREE.Group | null;
  catTail: THREE.Mesh | null;
  ladderGroup: THREE.Group | null;
  catRescued: boolean;
  // car_tow
  stalledCar: BuiltVehicleModel | null;
  carPos: THREE.Vector3;
  carYaw: number;
  carPitch: number;
  towHooked: boolean;
  smokeTimer: number;
  // road_blockage
  debrisMeshes: THREE.Object3D[];
  // fire_hazard
  fireIgnited: boolean;
  lodAccum: number;
}

interface RescueSiteDef {
  x: number;
  z: number;
  yaw: number;
  district: string;
  allowedKinds: McfdEmergencyKind[];
}

interface SmokePuff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  scale: number;
  life: number;
  maxLife: number;
}

const RESCUE_SITES: RescueSiteDef[] = [
  {
    x: -24,
    z: -118,
    yaw: Math.PI / 2,
    district: 'Civic North Blvd',
    allowedKinds: ['cat_in_tree', 'car_tow', 'road_blockage'],
  },
  {
    x: 118,
    z: 32,
    yaw: 0,
    district: 'East Commerce Ring',
    allowedKinds: ['car_tow', 'fire_hazard', 'cat_in_tree'],
  },
  {
    x: 48,
    z: 118,
    yaw: Math.PI / 2,
    district: 'Founders South Row',
    allowedKinds: ['cat_in_tree', 'road_blockage', 'car_tow'],
  },
  {
    x: -118,
    z: -48,
    yaw: 0,
    district: 'Apex Plaza Edge',
    allowedKinds: ['car_tow', 'road_blockage', 'fire_hazard'],
  },
  {
    x: -64,
    z: -216,
    yaw: Math.PI / 2,
    district: 'North Belt Blvd',
    allowedKinds: ['road_blockage', 'car_tow', 'cat_in_tree'],
  },
  {
    x: 216,
    z: -42,
    yaw: 0,
    district: 'East Belt Avenue',
    allowedKinds: ['car_tow', 'fire_hazard', 'cat_in_tree'],
  },
  {
    x: -58,
    z: 216,
    yaw: Math.PI / 2,
    district: 'South Belt Promenade',
    allowedKinds: ['cat_in_tree', 'car_tow', 'road_blockage'],
  },
  {
    x: 500,
    z: -128,
    yaw: Math.PI / 2,
    district: 'Power Grid Service Row',
    allowedKinds: ['road_blockage', 'car_tow', 'fire_hazard'],
  },
  {
    x: 620,
    z: 0,
    yaw: Math.PI / 2,
    district: 'Refinery Mainline',
    allowedKinds: ['fire_hazard', 'road_blockage', 'car_tow'],
  },
  {
    x: -216,
    z: 54,
    yaw: 0,
    district: 'Westgate Corridor',
    allowedKinds: ['cat_in_tree', 'car_tow', 'road_blockage'],
  },
];

const MAX_ACTIVE_RESCUES = 2;
const MAX_SMOKE_PUFFS = 32;

const _puffDummy = new THREE.Object3D();
const _puffZero = new THREE.Matrix4().makeScale(0, 0, 0);
const _frustum = new THREE.Frustum();
const _projMat = new THREE.Matrix4();
const _sphere = new THREE.Sphere(new THREE.Vector3(), 2.0);
const _carForward = new THREE.Vector3();

function makeCitizenAppearance(seed: number): HumanoidAppearance {
  const skins = [0xf2c8a8, 0xd8a07a, 0xb97a54, 0x8a5436];
  const jackets = [0x0284c7, 0x0f766e, 0xd97706, 0x475569, 0x7c3aed, 0x059669];
  const pants = [0x1e293b, 0x334155, 0x27272a];
  return {
    gender: seed % 2 === 0 ? 'female' : 'male',
    bodyType: 'average',
    hairStyle: seed % 2 === 0 ? 'ponytail' : 'shortCrop',
    clothingCategory: 'smartCasual',
    lowerGarment: 'pants',
    footwear: 'sneakers',
    accessories: seed % 3 === 0 ? ['glasses', 'watch'] : ['watch'],
    skinColor: skins[seed % skins.length],
    hairColor: 0x261a12,
    shirtColor: 0xf1f5f9,
    jacketColor: jackets[seed % jackets.length],
    pantsColor: pants[seed % pants.length],
    shoeColor: 0x111827,
    accentColor: 0x38bdf8,
    hasOuterLayer: true,
    armorStyle: 'civilian',
    scaleY: 0.98 + (seed % 3) * 0.02,
  };
}

export class McfdEmergencyDirector {
  public readonly root = new THREE.Group();
  private readonly events: ActiveMcfdEmergency[] = [];
  private readonly trackedGeos: THREE.BufferGeometry[] = [];
  private readonly trackedMats: THREE.Material[] = [];

  private readonly smokePuffs: SmokePuff[] = [];
  private readonly smokeGeo: THREE.SphereGeometry;
  private readonly smokeMat: THREE.MeshBasicMaterial;
  private readonly smokeInst: THREE.InstancedMesh;

  // Shared materials for emergency props
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly catFurMat: THREE.MeshStandardMaterial;
  private readonly catAccentMat: THREE.MeshStandardMaterial;
  private readonly coneMat: THREE.MeshStandardMaterial;
  private readonly coneStripeMat: THREE.MeshStandardMaterial;
  private readonly crateMat: THREE.MeshStandardMaterial;
  private readonly sparkBoxMat: THREE.MeshStandardMaterial;

  private nextEventId = 1;
  private spawnTimer = 2.6;
  private rescuesCompleted = 0;
  private elapsed = 0;
  private characterQuality: CharacterQualityLevel = 'high';

  private onEventSpawned?: (ev: ActiveMcfdEmergency) => void;
  private onIgniteFire?: (x: number, y: number, z: number, radius: number) => void;
  private onAwardEmbers?: (amount: number, reason: string) => void;

  constructor(
    scene: THREE.Scene,
    private readonly materials: MaterialLibrary,
    private readonly characterPool: CharacterAssetPool,
    private readonly collision: CollisionWorld,
    private readonly sound: SoundEffects,
    private readonly fireStation: McfdStationBuilder,
  ) {
    this.root.name = 'PhonixMcfdEmergencies';
    scene.add(this.root);

    this.trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.92,
      metalness: 0.04,
    });
    this.foliageMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.85,
      metalness: 0.02,
    });
    this.catFurMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.65,
      metalness: 0.04,
    });
    this.catAccentMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.55,
    });
    this.coneMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    this.coneStripeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.crateMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.84,
      metalness: 0.1,
    });
    this.sparkBoxMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      roughness: 0.45,
      metalness: 0.55,
    });
    this.trackedMats.push(
      this.trunkMat,
      this.foliageMat,
      this.catFurMat,
      this.catAccentMat,
      this.coneMat,
      this.coneStripeMat,
      this.crateMat,
      this.sparkBoxMat,
    );

    this.smokeGeo = new THREE.SphereGeometry(0.26, 6, 5);
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.smokeInst = new THREE.InstancedMesh(
      this.smokeGeo,
      this.smokeMat,
      MAX_SMOKE_PUFFS,
    );
    this.smokeInst.count = 0;
    this.smokeInst.frustumCulled = false;
    this.smokeInst.name = 'PhonixMcfdRescueSmoke';
    this.root.add(this.smokeInst);

    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      this.smokePuffs.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vy: 1,
        scale: 1,
        life: 0,
        maxLife: 1,
      });
    }
  }

  public setCallbacks(opts: {
    onEventSpawned?: (ev: ActiveMcfdEmergency) => void;
    onIgniteFire?: (x: number, y: number, z: number, radius: number) => void;
    onAwardEmbers?: (amount: number, reason: string) => void;
  }): void {
    this.onEventSpawned = opts.onEventSpawned;
    this.onIgniteFire = opts.onIgniteFire;
    this.onAwardEmbers = opts.onAwardEmbers;
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
  }

  public getRescuesCompleted(): number {
    return this.rescuesCompleted;
  }

  public getActiveEvents(): readonly ActiveMcfdEmergency[] {
    return this.events;
  }

  public getActiveRescueCount(): number {
    let n = 0;
    for (const ev of this.events) {
      if (ev.stage !== 'resolved') n++;
    }
    return n;
  }

  public getEventById(id: number): ActiveMcfdEmergency | undefined {
    return this.events.find((e) => e.id === id);
  }

  public getActorPositions(out: THREE.Vector3[]): void {
    for (const ev of this.events) {
      if (ev.citizenRig) {
        out.push(ev.citizenPos);
      }
    }
  }

  public getInteractPrompt(playerPos: THREE.Vector3): string | null {
    for (const ev of this.events) {
      if (ev.stage === 'resolved' || ev.stage === 'towing') continue;
      if (ev.kind === 'cat_in_tree') {
        const dTree = Math.hypot(playerPos.x - ev.x, playerPos.z - ev.z);
        if (dTree < 4.5 && playerPos.y >= ev.y - 0.5 && playerPos.y <= ev.y + 8.5) {
          return 'E · Rescue Stranded Cat from Tree (+15 Kindling)';
        }
      } else if (ev.kind === 'car_tow') {
        const dCar = Math.hypot(playerPos.x - ev.carPos.x, playerPos.z - ev.carPos.z);
        if (dCar < 4.2 && Math.abs(playerPos.y - ev.carPos.y) < 3.0) {
          return 'E · Jump-Start & Assist Breakdown (+15 Kindling)';
        }
      } else if (ev.kind === 'road_blockage') {
        const dBlk = Math.hypot(playerPos.x - ev.x, playerPos.z - ev.z);
        if (dBlk < 5.0 && Math.abs(playerPos.y - ev.y) < 3.5) {
          return 'E · Clear Fallen Road Blockage (+15 Kindling)';
        }
      }
    }
    return null;
  }

  public tryPlayerAssist(playerPos: THREE.Vector3): string | null {
    for (const ev of this.events) {
      if (ev.stage === 'resolved' || ev.stage === 'towing') continue;
      if (ev.kind === 'cat_in_tree') {
        const dTree = Math.hypot(playerPos.x - ev.x, playerPos.z - ev.z);
        if (dTree < 4.5 && playerPos.y >= ev.y - 0.5 && playerPos.y <= ev.y + 8.5) {
          this.resolveEventImmediately(ev, 'Rescued stranded cat & returned to owner');
          this.onAwardEmbers?.(15, 'MCFD Hero Assist · Cat Rescue');
          this.sound.playEventClear();
          return 'CAT RESCUED · +15 Kindling';
        }
      } else if (ev.kind === 'car_tow') {
        const dCar = Math.hypot(playerPos.x - ev.carPos.x, playerPos.z - ev.carPos.z);
        if (dCar < 4.2 && Math.abs(playerPos.y - ev.carPos.y) < 3.0) {
          this.resolveEventImmediately(ev, 'Stalled vehicle jump-started');
          this.onAwardEmbers?.(15, 'MCFD Hero Assist · Roadside Aid');
          this.sound.playEventClear();
          return 'VEHICLE JUMP-STARTED · +15 Kindling';
        }
      } else if (ev.kind === 'road_blockage') {
        const dBlk = Math.hypot(playerPos.x - ev.x, playerPos.z - ev.z);
        if (dBlk < 5.0 && Math.abs(playerPos.y - ev.y) < 3.5) {
          this.resolveEventImmediately(ev, 'Storm road blockage cleared');
          this.onAwardEmbers?.(15, 'MCFD Hero Assist · Road Cleared');
          this.sound.playHeavySlam(ev);
          return 'ROAD BLOCKAGE CLEARED · +15 Kindling';
        }
      }
    }
    return null;
  }

  public handlePlayerImpact(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): string | null {
    if (damage <= 5) return null;
    for (const ev of this.events) {
      if (ev.stage === 'resolved') continue;
      if (ev.kind === 'road_blockage') {
        const d = Math.hypot(origin.x - ev.x, origin.z - ev.z);
        if (d <= radius + 3.2 && Math.abs(origin.y - ev.y) < 4.5) {
          this.resolveEventImmediately(ev, 'Blasted storm debris clear of lane');
          this.onAwardEmbers?.(15, 'MCFD Hero Assist · Debris Cleared');
          return 'STORM DEBRIS CLEARED · +15 Kindling';
        }
      }
    }
    return null;
  }

  private resolveEventImmediately(ev: ActiveMcfdEmergency, _reason: string): void {
    ev.stage = 'resolved';
    ev.workProgress = 1;
    ev.catRescued = true;
    if (ev.catGroup) ev.catGroup.visible = false;
    if (ev.ladderGroup) ev.ladderGroup.visible = false;
    for (const m of ev.debrisMeshes) m.visible = false;
    if (ev.colliderId) {
      this.collision.removeBox(ev.colliderId);
      ev.colliderId = null;
    }
    this.rescuesCompleted++;
  }

  private spawnNextEmergency(playerPos: THREE.Vector3): void {
    if (this.events.length >= MAX_ACTIVE_RESCUES) return;

    // Pick a site at moderate distance (not right on top of player or existing event)
    const candidates: RescueSiteDef[] = [];
    for (const site of RESCUE_SITES) {
      const distPlayer = Math.hypot(site.x - playerPos.x, site.z - playerPos.z);
      if (distPlayer < 26 || distPlayer > 680) continue;
      let tooClose = false;
      for (const existing of this.events) {
        if (Math.hypot(site.x - existing.x, site.z - existing.z) < 90) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) candidates.push(site);
    }
    if (candidates.length === 0) return;

    // Prefer nearby site on initial seed so player encounters living rescues organically
    candidates.sort((a, b) => {
      const da = Math.hypot(a.x - playerPos.x, a.z - playerPos.z);
      const db = Math.hypot(b.x - playerPos.x, b.z - playerPos.z);
      return da - db;
    });
    const pickSpan = Math.min(candidates.length, 4);
    const site = candidates[Math.floor(Math.random() * pickSpan)];

    // Variety guard: avoid duplicating active kind when possible
    const activeKinds = new Set(this.events.map((e) => e.kind));
    let pool = site.allowedKinds.filter((k) => !activeKinds.has(k));
    if (pool.length === 0) pool = site.allowedKinds;
    const kind = pool[Math.floor(Math.random() * pool.length)];

    const id = this.nextEventId++;
    const groundY = this.collision.getTerrainY(site.x, site.z);
    const s1 = MCFD_STATION_LAYOUT.station1;
    const s2 = MCFD_STATION_LAYOUT.station2;
    const assignedStationId: 's1' | 's2' =
      Math.hypot(site.x - s2.centerX, site.z - s2.centerZ) <
      Math.hypot(site.x - s1.centerX, site.z - s1.centerZ)
        ? 's2'
        : 's1';

    const rootGroup = new THREE.Group();
    rootGroup.name = `McfdRescue_${id}_${kind}`;
    this.root.add(rootGroup);

    const citizenRig = new HumanoidRig(
      this.characterPool,
      makeCitizenAppearance(id * 3 + 1),
      false,
    );
    citizenRig.root.name = `McfdCitizen_${id}`;
    this.root.add(citizenRig.root);

    const ev: ActiveMcfdEmergency = {
      id,
      kind,
      stage: 'awaiting_dispatch',
      title:
        kind === 'cat_in_tree'
          ? 'Stranded Cat Rescue'
          : kind === 'car_tow'
            ? 'Vehicle Breakdown & Tow'
            : kind === 'road_blockage'
              ? 'Fallen Tree Road Blockage'
              : 'Utility Electrical Blaze',
      district: site.district,
      x: site.x,
      y: groundY,
      z: site.z,
      yaw: site.yaw,
      age: 0,
      workProgress: 0,
      requiredWorkSeconds:
        kind === 'cat_in_tree'
          ? 7.5
          : kind === 'road_blockage'
            ? 8.5
            : kind === 'car_tow'
              ? 4.0
              : 6.5,
      assignedUnitId: null,
      assignedStationId,
      citizenRig,
      citizenPos: new THREE.Vector3(site.x + 2.4, groundY, site.z + 2.2),
      citizenYaw: Math.PI,
      rootGroup,
      colliderId: null,
      catGroup: null,
      catTail: null,
      ladderGroup: null,
      catRescued: false,
      stalledCar: null,
      carPos: new THREE.Vector3(site.x, groundY, site.z),
      carYaw: site.yaw,
      carPitch: -0.015,
      towHooked: false,
      smokeTimer: 0,
      debrisMeshes: [],
      fireIgnited: false,
      lodAccum: 0,
    };

    if (kind === 'cat_in_tree') {
      this.buildCatInTreeProps(ev);
    } else if (kind === 'car_tow') {
      this.buildCarTowProps(ev);
    } else if (kind === 'road_blockage') {
      this.buildRoadBlockageProps(ev);
    } else {
      this.buildFireHazardProps(ev);
    }

    this.events.push(ev);
    this.onEventSpawned?.(ev);
  }

  private buildCatInTreeProps(ev: ActiveMcfdEmergency): void {
    // Shift tree slightly toward sidewalk curb offset so fire engine has clean street pull-up
    const sideAngle = ev.yaw + Math.PI * 0.5;
    const tx = ev.x + Math.sin(sideAngle) * 7.8;
    const tz = ev.z + Math.cos(sideAngle) * 7.8;
    const ty = this.collision.getTerrainY(tx, tz);

    const treeGrp = new THREE.Group();
    treeGrp.position.set(tx, ty, tz);
    ev.rootGroup.add(treeGrp);

    // Tapered composite trunk
    const trunk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 5.4, 8)),
      this.trunkMat,
    );
    trunk.position.y = 2.7;
    trunk.castShadow = true;
    treeGrp.add(trunk);

    // Exposed splayed roots + limbs
    const rootGeo = this.trackGeo(new THREE.BoxGeometry(0.26, 0.22, 0.85));
    for (let r = 0; r < 3; r++) {
      const rt = new THREE.Mesh(rootGeo, this.trunkMat);
      const a = (r * Math.PI * 2) / 3;
      rt.position.set(Math.sin(a) * 0.45, 0.14, Math.cos(a) * 0.45);
      rt.rotation.y = a;
      rt.rotation.x = 0.22;
      treeGrp.add(rt);
    }

    const branch1 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 2.5, 6)),
      this.trunkMat,
    );
    branch1.position.set(-0.75, 4.7, 0.2);
    branch1.rotation.z = 0.72;
    const branch2 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 2.2, 6)),
      this.trunkMat,
    );
    branch2.position.set(0.7, 4.5, -0.35);
    branch2.rotation.z = -0.68;
    treeGrp.add(branch1, branch2);

    // Canopy clusters
    const foliageOffsets: [number, number, number, number][] = [
      [0, 6.2, 0, 1.9],
      [-1.15, 5.5, 0.35, 1.4],
      [1.05, 5.4, -0.45, 1.35],
      [0.2, 6.8, 0.4, 1.25],
    ];
    for (const [fx, fy, fz, rad] of foliageOffsets) {
      const canopy = new THREE.Mesh(
        this.trackGeo(new THREE.IcosahedronGeometry(rad, 1)),
        this.foliageMat,
      );
      canopy.position.set(fx, fy, fz);
      canopy.castShadow = true;
      treeGrp.add(canopy);
    }

    // 5-part 3D Orange Cat perched on left branch!
    const catGroup = new THREE.Group();
    catGroup.position.set(-1.35, 5.25, 0.28);
    const catBody = new THREE.Mesh(
      this.trackGeo(new THREE.CapsuleGeometry(0.13, 0.26, 4, 6)),
      this.catFurMat,
    );
    catBody.rotation.x = Math.PI / 2;
    const catHead = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.13, 8, 6)),
      this.catFurMat,
    );
    catHead.position.set(0, 0.16, 0.2);
    const earGeo = this.trackGeo(new THREE.ConeGeometry(0.045, 0.11, 4));
    for (const sx of [-0.075, 0.075]) {
      const ear = new THREE.Mesh(earGeo, this.catFurMat);
      ear.position.set(sx, 0.28, 0.18);
      catGroup.add(ear);
    }
    const muzzle = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.055, 6, 5)),
      this.catAccentMat,
    );
    muzzle.position.set(0, 0.13, 0.31);
    const catTail = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.03, 0.025, 0.36, 5)),
      this.catFurMat,
    );
    catTail.position.set(0, 0.18, -0.24);
    catTail.rotation.x = -0.65;
    catGroup.add(catBody, catHead, muzzle, catTail);
    treeGrp.add(catGroup);
    ev.catGroup = catGroup;
    ev.catTail = catTail;

    // Pooled Fire Extension Ladder (hidden until crew arrives & leans against branch!)
    const ladderGroup = new THREE.Group();
    ladderGroup.visible = false;
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 5.8, 0.08));
    for (const sx of [-0.24, 0.24]) {
      const rail = new THREE.Mesh(railGeo, this.materials.brushedAluminum);
      rail.position.set(sx, 2.9, 0);
      ladderGroup.add(rail);
    }
    const rungGeo = this.trackGeo(new THREE.BoxGeometry(0.48, 0.045, 0.045));
    for (let r = 0; r < 12; r++) {
      const rung = new THREE.Mesh(rungGeo, this.materials.brushedAluminum);
      rung.position.set(0, 0.45 + r * 0.45, 0);
      ladderGroup.add(rung);
    }
    ladderGroup.position.set(-2.55, 0, 1.35);
    ladderGroup.rotation.z = -0.26;
    ladderGroup.rotation.x = -0.22;
    treeGrp.add(ladderGroup);
    ev.ladderGroup = ladderGroup;

    // Worried owner standing under tree looking up
    ev.citizenPos.set(tx - 1.9, ty, tz + 1.8);
    ev.citizenYaw = Math.atan2(tx - ev.citizenPos.x, tz - ev.citizenPos.z);
  }

  private buildCarTowProps(ev: ActiveMcfdEmergency): void {
    const colors = [0x38bdf8, 0xa855f7, 0x94a3b8, 0xf59e0b];
    const car = buildCompositeVehicleMesh({
      kind: 'sedan',
      colorHex: colors[ev.id % colors.length],
      materials: this.materials,
      trackGeo: (g) => this.trackGeo(g),
      trackMat: (m) => this.trackMat(m),
    });
    // Slight curb pull-over offset
    const lateralX = Math.cos(ev.yaw) * 2.2;
    const lateralZ = -Math.sin(ev.yaw) * 2.2;
    ev.carPos.set(ev.x + lateralX, ev.y, ev.z + lateralZ);
    ev.carYaw = ev.yaw;
    ev.carPitch = -0.015;
    car.group.position.copy(ev.carPos);
    car.group.rotation.order = 'YXZ';
    car.group.rotation.set(ev.carPitch, ev.carYaw, 0);
    ev.rootGroup.add(car.group);
    ev.stalledCar = car;

    // Cones behind stalled vehicle
    for (let i = 0; i < 2; i++) {
      const cone = this.buildSafetyCone();
      cone.position.set(
        ev.carPos.x - Math.sin(ev.carYaw) * (3.6 + i * 1.6),
        ev.carPos.y,
        ev.carPos.z - Math.cos(ev.carYaw) * (3.6 + i * 1.6),
      );
      ev.rootGroup.add(cone);
      ev.debrisMeshes.push(cone);
    }

    // Stranded driver standing beside hood on shoulder
    ev.citizenPos.set(
      ev.carPos.x + Math.cos(ev.carYaw) * 1.6,
      ev.carPos.y,
      ev.carPos.z - Math.sin(ev.carYaw) * 1.6,
    );
    ev.citizenYaw = ev.carYaw - Math.PI * 0.5;
  }

  private buildRoadBlockageProps(ev: ActiveMcfdEmergency): void {
    const blkGroup = new THREE.Group();
    blkGroup.position.set(ev.x, ev.y, ev.z);
    blkGroup.rotation.y = ev.yaw;
    ev.rootGroup.add(blkGroup);

    // Fallen split storm tree trunk across lane
    const log = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 6.2, 8)),
      this.trunkMat,
    );
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.42, 0.1);
    log.castShadow = true;
    blkGroup.add(log);
    ev.debrisMeshes.push(log);

    const bough1 = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(1.15, 1)),
      this.foliageMat,
    );
    bough1.position.set(-2.3, 0.9, 0.4);
    bough1.castShadow = true;
    const bough2 = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(0.95, 1)),
      this.foliageMat,
    );
    bough2.position.set(2.2, 0.78, -0.35);
    bough2.castShadow = true;
    blkGroup.add(bough1, bough2);
    ev.debrisMeshes.push(bough1, bough2);

    // Crushed storm crates + warning cones
    const crate1 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 0.85, 1.05)),
      this.crateMat,
    );
    crate1.position.set(0.9, 0.43, 1.15);
    crate1.rotation.y = 0.38;
    const crate2 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.95, 0.72, 0.92)),
      this.crateMat,
    );
    crate2.position.set(-1.1, 0.36, -1.05);
    crate2.rotation.y = -0.32;
    blkGroup.add(crate1, crate2);
    ev.debrisMeshes.push(crate1, crate2);

    for (const cx of [-2.4, 0, 2.4]) {
      const cone = this.buildSafetyCone();
      cone.position.set(cx, 0, 2.2);
      blkGroup.add(cone);
      ev.debrisMeshes.push(cone);
    }

    // Physical road blockage collider box so vehicles & player collide until cleared
    const colliderId = `mcfd-roadblock-${ev.id}`;
    ev.colliderId = colliderId;
    this.collision.addCenteredBox(colliderId, ev.x, ev.y, ev.z, 5.4, 1.4, 2.6, {
      tag: 'prop',
    });

    ev.citizenPos.set(
      ev.x - Math.sin(ev.yaw) * 4.5,
      ev.y,
      ev.z - Math.cos(ev.yaw) * 4.5,
    );
    ev.citizenYaw = ev.yaw;
  }

  private buildFireHazardProps(ev: ActiveMcfdEmergency): void {
    const hzGroup = new THREE.Group();
    hzGroup.position.set(ev.x + 2.2, ev.y, ev.z + 2.0);
    ev.rootGroup.add(hzGroup);

    const vault = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 1.35, 1.2)),
      this.sparkBoxMat,
    );
    vault.position.y = 0.68;
    vault.castShadow = true;
    const crate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.95, 0.85, 0.9)),
      this.crateMat,
    );
    crate.position.set(1.15, 0.43, -0.35);
    crate.rotation.y = 0.25;
    hzGroup.add(vault, crate);
    ev.debrisMeshes.push(vault, crate);

    ev.citizenPos.set(ev.x - 2.6, ev.y, ev.z - 2.5);
    ev.citizenYaw = Math.atan2(ev.x - ev.citizenPos.x, ev.z - ev.citizenPos.z);
  }

  private buildSafetyCone(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.42)),
      this.coneMat,
    );
    base.position.y = 0.03;
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.16, 0.56, 8)),
      this.coneMat,
    );
    body.position.y = 0.31;
    const stripe = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.085, 0.115, 0.14, 8)),
      this.coneStripeMat,
    );
    stripe.position.y = 0.34;
    g.add(base, body, stripe);
    return g;
  }

  private emitSmokePuff(x: number, y: number, z: number): void {
    for (const p of this.smokePuffs) {
      if (!p.active) {
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.25;
        p.y = y;
        p.z = z + (Math.random() - 0.5) * 0.25;
        p.vy = 1.2 + Math.random() * 0.8;
        p.scale = 0.45 + Math.random() * 0.35;
        p.life = 0;
        p.maxLife = 1.25 + Math.random() * 0.5;
        return;
      }
    }
  }

  public advanceWorkForEvent(
    eventId: number,
    dt: number,
    towingRigPos?: THREE.Vector3,
    towingRigYaw?: number,
    towingRigLength = 7.2,
  ): 'working' | 'ready_to_tow' | 'towing' | 'resolved' | 'missing' {
    const ev = this.events.find((e) => e.id === eventId);
    if (!ev) return 'missing';
    if (ev.stage === 'resolved') return 'resolved';

    if (ev.kind === 'car_tow') {
      if (ev.stage === 'awaiting_dispatch' || ev.stage === 'dispatched') {
        ev.stage = 'working';
      }
      if (ev.stage === 'working') {
        ev.workProgress = Math.min(1, ev.workProgress + dt / ev.requiredWorkSeconds);
        if (ev.workProgress >= 1) {
          ev.stage = 'towing';
          ev.towHooked = true;
          return 'ready_to_tow';
        }
        return 'working';
      }
      if (ev.stage === 'towing' && towingRigPos !== undefined && towingRigYaw !== undefined) {
        // Hitch stalled sedan cleanly behind Tow Rig's rear stinger!
        const followOffset = towingRigLength * 0.5 + 2.4;
        ev.carPos.set(
          towingRigPos.x - Math.sin(towingRigYaw) * followOffset,
          towingRigPos.y + 0.14,
          towingRigPos.z - Math.cos(towingRigYaw) * followOffset,
        );
        ev.carYaw = towingRigYaw;
        ev.carPitch = 0.085;
        if (ev.stalledCar) {
          ev.stalledCar.group.position.copy(ev.carPos);
          ev.stalledCar.group.rotation.set(ev.carPitch, ev.carYaw, 0);
        }
        return 'towing';
      }
      return 'towing';
    }

    // cat_in_tree / road_blockage / fire_hazard on-scene crew resolution
    if (ev.stage === 'awaiting_dispatch' || ev.stage === 'dispatched') {
      ev.stage = 'working';
    }
    ev.workProgress = Math.min(1, ev.workProgress + dt / ev.requiredWorkSeconds);

    if (ev.kind === 'cat_in_tree') {
      if (ev.ladderGroup) ev.ladderGroup.visible = true;
      if (ev.catGroup && ev.workProgress > 0.72) {
        ev.catRescued = true;
        ev.catGroup.visible = false;
      }
    } else if (ev.kind === 'road_blockage') {
      const total = ev.debrisMeshes.length;
      const keep = Math.max(0, Math.ceil((1 - ev.workProgress) * total));
      for (let i = 0; i < total; i++) {
        ev.debrisMeshes[i].visible = i < keep;
      }
    }

    if (ev.workProgress >= 1) {
      this.resolveEventImmediately(ev, 'MCFD Crew resolved scene');
      return 'resolved';
    }
    return 'working';
  }

  public completeTowDelivery(eventId: number): void {
    const ev = this.events.find((e) => e.id === eventId);
    if (!ev) return;
    if (ev.stalledCar) {
      ev.stalledCar.group.visible = false;
    }
    this.resolveEventImmediately(ev, 'Vehicle towed safely to MCFD yard');
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera | null,
    activeFireCountNearFn: (x: number, y: number, z: number, r: number) => number,
  ): void {
    this.elapsed += dt;

    // 1. Maintain living city rescues & hazards
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.events.length === 0 ? 12 : 20 + Math.random() * 10;
      this.spawnNextEmergency(playerPos);
    }

    // 2. Frustum setup for actor animation & culling
    if (camera) {
      _projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projMat);
    }
    const outlineDistSq =
      this.characterQuality === 'high' ? 24 * 24 : this.characterQuality === 'medium' ? 16 * 16 : -1;

    // 3. Update active events + cleanup resolved
    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i];
      ev.age += dt;

      if (ev.stage === 'resolved') {
        if (ev.age > 3.0) {
          this.disposeEvent(ev);
          this.events.splice(i, 1);
        }
        continue;
      }

      // Trigger fire once event is near player or alive
      if (ev.kind === 'fire_hazard' && !ev.fireIgnited) {
        ev.fireIgnited = true;
        this.onIgniteFire?.(ev.x + 2.2, ev.y + 0.4, ev.z + 2.0, 2.2);
      }

      // Fire hazard resolves automatically once nearby FireSystem flames are extinguished
      if (
        ev.kind === 'fire_hazard' &&
        ev.fireIgnited &&
        ev.age > 3.0 &&
        ev.stage === 'working' &&
        activeFireCountNearFn(ev.x + 2.2, ev.y, ev.z + 2.0, 8.5) === 0
      ) {
        ev.workProgress = Math.max(ev.workProgress, 0.85);
      }

      // Animated 3D cat swaying tail & nervous hop on tree branch
      if (ev.kind === 'cat_in_tree' && ev.catGroup && ev.catTail && !ev.catRescued) {
        ev.catTail.rotation.z = Math.sin(this.elapsed * 5.2 + ev.id) * 0.45;
        ev.catGroup.rotation.y = Math.sin(this.elapsed * 1.6 + ev.id) * 0.35;
      }

      // Stalled breakdown car: flashing hazard lights & hood smoke
      if (ev.kind === 'car_tow' && ev.stalledCar) {
        const hazardOn = Math.sin(this.elapsed * 7.5 + ev.id) > 0;
        ev.stalledCar.taillightMat.emissive.setHex(0xf59e0b);
        ev.stalledCar.taillightMat.emissiveIntensity = hazardOn ? 1.8 : 0.15;
        if (!ev.towHooked) {
          ev.smokeTimer -= dt;
          if (ev.smokeTimer <= 0) {
            ev.smokeTimer = 0.28;
            _carForward.set(Math.sin(ev.carYaw), 0, Math.cos(ev.carYaw));
            this.emitSmokePuff(
              ev.carPos.x + _carForward.x * 1.55,
              ev.carPos.y + 1.05,
              ev.carPos.z + _carForward.z * 1.55,
            );
          }
        }
      }

      // Update citizen witness / owner rig
      if (ev.citizenRig) {
        const distSq = camera
          ? (ev.citizenPos.x - camera.position.x) ** 2 +
            (ev.citizenPos.z - camera.position.z) ** 2
          : 0;
        if (distSq > 95 * 95) {
          ev.citizenRig.root.visible = false;
        } else {
          ev.lodAccum += dt;
          if (distSq <= 32 * 32 || ev.lodAccum >= 0.08) {
            const effDt = ev.lodAccum;
            ev.lodAccum = 0;
            let visible = true;
            if (camera) {
              _sphere.center.set(ev.citizenPos.x, ev.citizenPos.y + 0.9, ev.citizenPos.z);
              visible = _frustum.intersectsSphere(_sphere);
            }
            ev.citizenRig.root.visible = visible;
            if (visible) {
              const lod: DetailLevel = distSq < 22 * 22 ? 0 : distSq < 54 * 54 ? 1 : 2;
              ev.citizenRig.setDetailLevel(lod);
              ev.citizenRig.setOutlinesActive(lod === 0 && distSq <= outlineDistSq);
              const pose: HumanoidPose =
                ev.towHooked || ev.catRescued
                  ? 'idle'
                  : Math.sin(this.elapsed * 2.2 + ev.id) > 0.2
                    ? 'interact'
                    : 'idle';
              ev.citizenRig.root.position.copy(ev.citizenPos);
              ev.citizenRig.root.rotation.y = ev.citizenYaw;
              ev.citizenRig.updatePose(effDt, pose, 0, 0, 0);
            }
          }
        }
      }
    }

    // 4. Smoke puffs instanced update
    let smokeCount = 0;
    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      const p = this.smokePuffs[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.y += p.vy * dt;
      const t = p.life / p.maxLife;
      const s = p.scale * (1 + t * 1.45) * (1 - t * 0.45);
      _puffDummy.position.set(p.x, p.y, p.z);
      _puffDummy.scale.setScalar(Math.max(0.05, s));
      _puffDummy.updateMatrix();
      this.smokeInst.setMatrixAt(smokeCount++, _puffDummy.matrix);
    }
    for (let j = smokeCount; j < MAX_SMOKE_PUFFS; j++) {
      this.smokeInst.setMatrixAt(j, _puffZero);
    }
    this.smokeInst.count = smokeCount;
    if (smokeCount > 0) this.smokeInst.instanceMatrix.needsUpdate = true;

    // Keep fireStation reference actively typed
    void this.fireStation;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.trackedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.trackedMats.push(m);
    return m;
  }

  private disposeEvent(ev: ActiveMcfdEmergency): void {
    if (ev.colliderId) {
      this.collision.removeBox(ev.colliderId);
      ev.colliderId = null;
    }
    if (ev.citizenRig) {
      ev.citizenRig.dispose();
      ev.citizenRig = null;
    }
    ev.rootGroup.removeFromParent();
  }

  public reset(): void {
    for (const ev of this.events) {
      this.disposeEvent(ev);
    }
    this.events.length = 0;
    this.spawnTimer = 2.6;
    for (const p of this.smokePuffs) p.active = false;
    this.smokeInst.count = 0;
  }

  public dispose(): void {
    this.reset();
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.trackedGeos.forEach((g) => g.dispose());
    this.trackedMats.forEach((m) => m.dispose());
  }
}
