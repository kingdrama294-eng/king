import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { IncidentEvent } from '../destruction/DestructionTypes';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { HumanoidAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel, EmergencyTelemetry } from '../types';
import { PHONIX_ROAD_GRAPH } from '../world/RoadGraph';
import {
  buildCompositeVehicleMesh,
  BuiltVehicleModel,
  getVehicleSeatPoseLocal,
} from '../world/VehicleModels';
import {
  EmergencyCallbacks,
  EmergencyIncident,
  EmergencyRouteSegment,
  EmergencySirenEmitter,
  EmergencyUnitRole,
  EmergencyUnitState,
} from './EmergencyTypes';
import {
  MCFD_STATION_LAYOUT,
  McfdLiveStatus,
  McfdStationBuilder,
} from './McfdStationBuilder';
import {
  ActiveMcfdEmergency,
  McfdEmergencyDirector,
} from './McfdEmergencyDirector';
import {
  MCPD_STATION_LAYOUT,
  McpdLiveStatus,
  McpdStationBuilder,
} from './McpdStationBuilder';
import { ActiveCrimeIncident, NpcCrimeDirector } from './NpcCrimeDirector';
import {
  buildEmergencyRoadRoute,
  findDispatchSpawnPoint,
  findNearestRoadEdgePoint,
} from './RoadPathfinder';

interface CrewMember {
  rig: HumanoidRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  sideSign: -1 | 1;
  deployed: boolean;
  fireCooldown: number;
  workTimer: number;
}

interface EmergencyUnit {
  id: string;
  role: EmergencyUnitRole;
  model: BuiltVehicleModel;
  colliderId: string;
  state: EmergencyUnitState;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  speed: number;
  maxSpeed: number;
  laneIndex: number;
  segments: EmergencyRouteSegment[];
  segIdx: number;
  distanceS: number;
  targetPos: THREE.Vector3;
  parkedPos: THREE.Vector3;
  incidentId: number | null;
  stateTimer: number;
  repathTimer: number;
  waterCooldown: number;
  sirenActive: boolean;
  crew: [CrewMember, CrewMember];
  // MCPD Station & Living Crime Assignment
  bayIndex: number; // 0..2 if MCPD station reserve cruiser, -1 otherwise
  patrolSlot: number; // >= 0 if assigned continuous city patrol
  policeTask: 'none' | 'player' | 'npc_crime';
  targetCrimeId: number | null;
  carryingPrisonerId: number | null;
  // MCFD Station & Rescue / Towing Assignment
  stationId: 's1' | 's2' | null;
  mcfdBayIndex: number; // >= 0 if parked inside MCFD Station 01 or Station 02 bay
  rescueEventId: number | null;
  towingEventId: number | null;
  stationWaypoints: { x: number; y: number; z: number }[];
  stationWpIdx: number;
  afterExitTarget: { x: number; y: number; z: number } | null;
  cruisePatrolTarget: { x: number; z: number };
}

interface WaterDrop {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface AirborneEmergencyUnit {
  id: string;
  role: EmergencyUnitRole;
  label: string;
  group: THREE.Group;
  beaconRed: THREE.Mesh;
  beaconBlue: THREE.Mesh;
  thrusterRing: THREE.Mesh;
  state: 'pooled' | 'helipad_parked' | 'active' | 'returning';
  position: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  speed: number;
  orbitPhase: number;
  stateTimer: number;
  actionCooldown: number;
  sirenActive: boolean;
}

const MAX_POLICE = 5; // 2 continuous city patrols + 3 station bay reserve units
const MAX_FIRETRUCKS = 2; // Station 01 Engine 01 + Station 02 Engine 02
const MAX_TOW_RESCUE = 2; // Station 01 Rescue Tow 01 + Station 02 Rescue Tow 02
const MAX_AMBULANCES = 2; // Station 01 Medic 01 + Reserve EMS
const MAX_WATER_DROPS = 56;
const MAX_INCIDENTS = 16;

const PATROL_LOOP_POINTS: { x: number; z: number }[] = [
  { x: 118, z: -118 },
  { x: 118, z: 118 },
  { x: -118, z: 118 },
  { x: -118, z: -118 },
  { x: 216, z: -64 },
  { x: -216, z: 48 },
  { x: 0, z: 216 },
  { x: 0, z: -216 },
];

const _tmpPos = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpOrigin = new THREE.Vector3();
const _tmpShotDir = new THREE.Vector3();
const _cabLocal = new THREE.Vector3();
const _cabWorld = new THREE.Vector3();
const _cabEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _cabQuat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function makeEmergencyCrewAppearance(
  role: EmergencyUnitRole,
  variant: number,
): HumanoidAppearance {
  const skins = [0xf1c7a6, 0xd8a07a, 0xb87852, 0x845234];
  const hairs = [0x1c1917, 0x3b2618, 0x5c3c22, 0x292524];
  const skinColor = skins[variant % skins.length];
  const hairColor = hairs[(variant + 1) % hairs.length];

  if (role === 'police') {
    return {
      gender: variant % 2 === 0 ? 'male' : 'female',
      bodyType: 'athletic',
      hairStyle: variant % 2 === 0 ? 'shortCrop' : 'ponytail',
      clothingCategory: 'office',
      lowerGarment: 'dressPants',
      footwear: 'boots',
      accessories: ['sunglasses', 'cap', 'watch'],
      skinColor,
      hairColor,
      shirtColor: 0xeef4fc,
      jacketColor: 0x0b1526,
      pantsColor: 0x0b1526,
      shoeColor: 0x111827,
      accentColor: 0x00f0ff,
      accessoryColor: 0x0b1526,
      hasOuterLayer: true,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 1.01,
    };
  }
  if (role === 'firetruck' || role === 'tow_rescue') {
    const isTow = role === 'tow_rescue';
    return {
      gender: variant % 3 === 0 ? 'female' : 'male',
      bodyType: 'broad',
      hairStyle: 'buzz',
      clothingCategory: 'sportswear',
      lowerGarment: 'pants',
      footwear: 'boots',
      accessories: ['cap', 'sunglasses'],
      skinColor,
      hairColor,
      shirtColor: 0x1e293b,
      jacketColor: isTow ? 0xea580c : 0xe61c38,
      pantsColor: 0x171e29,
      shoeColor: 0x111318,
      accentColor: isTow ? 0xfacc15 : 0xff7b00,
      accessoryColor: isTow ? 0xfacc15 : 0xff7b00,
      hasOuterLayer: true,
      armorStyle: 'civilian',
      scaleY: 1.02,
    };
  }
  return {
    gender: variant % 2 === 0 ? 'female' : 'male',
    bodyType: 'average',
    hairStyle: variant % 2 === 0 ? 'ponytail' : 'shortCrop',
    clothingCategory: 'smartCasual',
    lowerGarment: 'pants',
    footwear: 'sneakers',
    accessories: ['watch', 'glasses'],
    skinColor,
    hairColor,
    shirtColor: 0x00b4d8,
    jacketColor: 0xeef4fc,
    pantsColor: 0x13223b,
    shoeColor: 0x171e29,
    accentColor: 0x00f0ff,
    accessoryColor: 0x00b4d8,
    hasOuterLayer: true,
    armorStyle: 'civilian',
    scaleY: 1.0,
  };
}

export class EmergencyResponseManager {
  public readonly root = new THREE.Group();
  public readonly station: McpdStationBuilder;
  public readonly crimeDirector: NpcCrimeDirector;
  public readonly fireStation: McfdStationBuilder;
  public readonly mcfdDirector: McfdEmergencyDirector;

  private readonly characterPool: CharacterAssetPool;
  private readonly ownsAssetPool: boolean;
  private readonly trackedGeos: THREE.BufferGeometry[] = [];
  private readonly trackedMats: THREE.Material[] = [];

  private readonly units: EmergencyUnit[] = [];
  private readonly airUnits: AirborneEmergencyUnit[] = [];
  private readonly incidents: EmergencyIncident[] = [];
  private readonly obstaclesScratch: {
    id: string;
    position: THREE.Vector3;
    speed: number;
    width: number;
  }[] = [];
  private readonly sirenEmittersScratch: EmergencySirenEmitter[] = [];
  private readonly mapMarkersScratch: {
    id: string;
    kind:
      | 'police'
      | 'firetruck'
      | 'ambulance'
      | 'crime'
      | 'mcpd'
      | 'tow_rescue'
      | 'mcfd'
      | 'rescue';
    x: number;
    z: number;
    yaw: number;
    label: string;
  }[] = [];
  private readonly extraActorPositionsScratch: THREE.Vector3[] = [];
  private readonly extraVehiclePositionsScratch: THREE.Vector3[] = [];
  private readonly activeOfficerPositionsScratch: THREE.Vector3[] = [];

  private readonly waterDrops: WaterDrop[] = [];
  private readonly waterGeo: THREE.SphereGeometry;
  private readonly waterMat: THREE.MeshBasicMaterial;
  private readonly waterInst: THREE.InstancedMesh;

  private callbacks: EmergencyCallbacks = {};
  private nextIncidentId = 1;
  private elapsed = 0;
  private dispatchTickAccum = 0;

  private wantedHeat = 0;
  private wantedLevel = 0;
  private timeSinceCrime = 99;
  private firesExtinguished = 0;
  private civiliansTreated = 0;
  private lastKnownFireCount = 0;
  private maxAirUnits = 3;
  private characterQuality: CharacterQualityLevel = 'high';

  constructor(
    scene: THREE.Scene,
    private readonly materials: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly sound: SoundEffects,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixEmergencyServices';
    scene.add(this.root);
    this.ownsAssetPool = !sharedAssetPool;
    this.characterPool = sharedAssetPool ?? new CharacterAssetPool();

    this.station = new McpdStationBuilder(
      scene,
      materials,
      collision,
      this.characterPool,
      sound,
    );
    this.crimeDirector = new NpcCrimeDirector(
      scene,
      this.characterPool,
      collision,
      sound,
      this.station,
    );
    this.crimeDirector.setOnCrimeReported((crime) => {
      this.reportIncident({
        kind: 'disturbance',
        x: crime.crimeOriginX,
        y: crime.suspectPos.y,
        z: crime.crimeOriginZ,
        severity: crime.kind === 'armed_robbery' ? 2 : 1,
        source: 'world',
      });
    });

    this.fireStation = new McfdStationBuilder(
      scene,
      materials,
      collision,
      this.characterPool,
      sound,
    );
    this.mcfdDirector = new McfdEmergencyDirector(
      scene,
      materials,
      this.characterPool,
      collision,
      sound,
      this.fireStation,
    );
    this.mcfdDirector.setCallbacks({
      onIgniteFire: (x, y, z, radius) => {
        this.callbacks.onIgniteFire?.(x, y, z, radius);
      },
      onAwardEmbers: (amount, reason) => {
        this.callbacks.onAwardEmbers?.(amount, reason);
      },
    });

    this.initUnitPool();
    this.initAirUnitPool();
    this.seedInitialPoliceDeployment();

    this.waterGeo = new THREE.SphereGeometry(0.12, 5, 4);
    this.waterMat = new THREE.MeshBasicMaterial({
      color: 0xbfe9ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.waterInst = new THREE.InstancedMesh(
      this.waterGeo,
      this.waterMat,
      MAX_WATER_DROPS,
    );
    this.waterInst.count = 0;
    this.waterInst.frustumCulled = false;
    this.waterInst.name = 'PhonixFireWaterSpray';
    this.root.add(this.waterInst);

    for (let i = 0; i < MAX_WATER_DROPS; i++) {
      this.waterDrops.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
      });
    }
  }

  public setStationVisible(visible: boolean): void {
    this.station.root.visible = visible;
    this.fireStation.root.visible = visible;
  }

  public setMaxAirUnits(maxAir: number): void {
    this.maxAirUnits = THREE.MathUtils.clamp(Math.round(maxAir), 0, 3);
  }

  public setCallbacks(callbacks: EmergencyCallbacks): void {
    this.callbacks = callbacks;
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    this.station.setCharacterQuality(level);
    this.crimeDirector.setCharacterQuality(level);
    this.fireStation.setCharacterQuality(level);
    this.mcfdDirector.setCharacterQuality(level);
    for (let i = 0; i < this.units.length; i++) {
      for (const c of this.units[i].crew) {
        c.rig.setCharacterQuality(level);
      }
    }
  }

  private initUnitPool(): void {
    const specs: { role: EmergencyUnitRole; count: number; maxSpeed: number }[] = [
      { role: 'police', count: MAX_POLICE, maxSpeed: 22.0 },
      { role: 'firetruck', count: MAX_FIRETRUCKS, maxSpeed: 16.5 },
      { role: 'tow_rescue', count: MAX_TOW_RESCUE, maxSpeed: 18.0 },
      { role: 'ambulance', count: MAX_AMBULANCES, maxSpeed: 19.0 },
    ];

    let unitCounter = 0;
    for (const spec of specs) {
      for (let i = 0; i < spec.count; i++) {
        const id = `emer-${spec.role}-${i + 1}`;
        const model = buildCompositeVehicleMesh({
          kind: spec.role,
          colorHex:
            spec.role === 'firetruck' || spec.role === 'tow_rescue'
              ? 0xdc2626
              : spec.role === 'ambulance'
                ? 0xf8fafc
                : 0x111827,
          materials: this.materials,
          trackGeo: (g) => {
            this.trackedGeos.push(g);
            return g;
          },
          trackMat: (m) => {
            this.trackedMats.push(m);
            return m;
          },
        });
        model.group.visible = false;
        model.group.position.set(0, -120, 0);
        this.root.add(model.group);

        const colliderId = `emer-col-${unitCounter++}`;
        this.collision.addCenteredBox(
          colliderId,
          0,
          -120,
          0,
          model.width,
          model.height,
          model.length,
          { blockCamera: false, tag: 'vehicle' },
        );
        this.collision.setBoxEnabled(colliderId, false);

        const crewA = this.createCrewMember(spec.role, unitCounter * 2, -1);
        const crewB = this.createCrewMember(spec.role, unitCounter * 2 + 1, 1);

        const isPolice = spec.role === 'police';
        const patrolSlot = isPolice && i < 2 ? i : -1;
        const bayIndex = isPolice && i >= 2 ? i - 2 : -1;

        let stationId: 's1' | 's2' | null = null;
        let mcfdBayIndex = -1;
        if (spec.role === 'firetruck') {
          stationId = i === 0 ? 's1' : 's2';
          mcfdBayIndex = 0;
        } else if (spec.role === 'tow_rescue') {
          stationId = i === 0 ? 's1' : 's2';
          mcfdBayIndex = 1;
        } else if (spec.role === 'ambulance' && i === 0) {
          stationId = 's1';
          mcfdBayIndex = 2;
        }

        this.units.push({
          id,
          role: spec.role,
          model,
          colliderId,
          state: 'pooled',
          position: new THREE.Vector3(0, -120, 0),
          yaw: 0,
          pitch: 0,
          speed: 0,
          maxSpeed: spec.maxSpeed,
          laneIndex: 0,
          segments: [],
          segIdx: 0,
          distanceS: 0,
          targetPos: new THREE.Vector3(),
          parkedPos: new THREE.Vector3(),
          incidentId: null,
          stateTimer: 0,
          repathTimer: 0,
          waterCooldown: 0,
          sirenActive: false,
          crew: [crewA, crewB],
          bayIndex,
          patrolSlot,
          policeTask: 'none',
          targetCrimeId: null,
          carryingPrisonerId: null,
          stationId,
          mcfdBayIndex,
          rescueEventId: null,
          towingEventId: null,
          stationWaypoints: [],
          stationWpIdx: 0,
          afterExitTarget: null,
          cruisePatrolTarget: { x: 118, z: -118 },
        });
      }
    }
  }

  private initAirUnitPool(): void {
    const specs: {
      id: string;
      role: EmergencyUnitRole;
      label: string;
      hullColor: number;
      glowColor: number;
      phase: number;
    }[] = [
      {
        id: 'air-police-1',
        role: 'police',
        label: 'MCPD Air Interceptor',
        hullColor: 0x0b1526,
        glowColor: 0x38bdf8,
        phase: 0.4,
      },
      {
        id: 'air-fire-1',
        role: 'firetruck',
        label: 'Aero Fire Suppression VTOL',
        hullColor: 0xdc2626,
        glowColor: 0xff7b00,
        phase: 2.1,
      },
      {
        id: 'air-ems-1',
        role: 'ambulance',
        label: 'Meridian Air-Ambulance',
        hullColor: 0xeef4fc,
        glowColor: 0x00f0ff,
        phase: 4.0,
      },
    ];

    const bodyGeo = new THREE.BoxGeometry(1.7, 0.95, 4.4);
    const wingGeo = new THREE.BoxGeometry(5.2, 0.16, 1.35);
    const podGeo = new THREE.CylinderGeometry(0.46, 0.52, 1.35, 10);
    const cockpitGeo = new THREE.BoxGeometry(1.25, 0.62, 1.6);
    const pilotTorsoGeo = new THREE.BoxGeometry(0.36, 0.4, 0.24);
    const pilotHeadGeo = new THREE.SphereGeometry(0.14, 8, 6);
    const consoleGeo = new THREE.BoxGeometry(0.92, 0.28, 0.44);
    const strobeGeo = new THREE.BoxGeometry(0.42, 0.16, 0.24);
    const ringGeo = new THREE.TorusGeometry(0.42, 0.08, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    this.trackedGeos.push(
      bodyGeo,
      wingGeo,
      podGeo,
      cockpitGeo,
      pilotTorsoGeo,
      pilotHeadGeo,
      consoleGeo,
      strobeGeo,
      ringGeo,
    );

    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1526,
      roughness: 0.72,
      metalness: 0.2,
    });
    const pilotHelmetMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.45,
    });
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x2288ff });
    this.trackedMats.push(interiorMat, pilotHelmetMat, redMat, blueMat);

    for (const s of specs) {
      const group = new THREE.Group();
      const hullMat = new THREE.MeshStandardMaterial({
        color: s.hullColor,
        roughness: 0.28,
        metalness: 0.65,
      });
      const glowMat = new THREE.MeshBasicMaterial({ color: s.glowColor });
      this.trackedMats.push(hullMat, glowMat);

      const body = new THREE.Mesh(bodyGeo, hullMat);
      const wing = new THREE.Mesh(wingGeo, hullMat);
      wing.position.set(0, 0.12, -0.2);

      const consoleMesh = new THREE.Mesh(consoleGeo, interiorMat);
      consoleMesh.position.set(0, 0.2, 1.48);

      const pilotTorso = new THREE.Mesh(pilotTorsoGeo, interiorMat);
      pilotTorso.position.set(0, 0.28, 1.05);
      const pilotHelmet = new THREE.Mesh(pilotHeadGeo, pilotHelmetMat);
      pilotHelmet.position.set(0, 0.54, 1.05);

      const cockpit = new THREE.Mesh(cockpitGeo, this.materials.vehicleCabinGlass);
      cockpit.position.set(0, 0.35, 1.15);

      const podL = new THREE.Mesh(podGeo, hullMat);
      podL.position.set(-2.3, 0.02, -0.2);
      const podR = new THREE.Mesh(podGeo, hullMat);
      podR.position.set(2.3, 0.02, -0.2);

      const thrusterRing = new THREE.Mesh(ringGeo, glowMat);
      thrusterRing.position.set(0, -0.45, -0.3);

      const beaconRed = new THREE.Mesh(strobeGeo, redMat);
      beaconRed.position.set(-0.38, 0.62, 0.2);
      const beaconBlue = new THREE.Mesh(strobeGeo, blueMat);
      beaconBlue.position.set(0.38, 0.62, 0.2);

      group.add(
        body,
        wing,
        consoleMesh,
        pilotTorso,
        pilotHelmet,
        cockpit,
        podL,
        podR,
        thrusterRing,
        beaconRed,
        beaconBlue,
      );
      group.visible = false;
      group.position.set(0, 90, 0);
      this.root.add(group);

      this.airUnits.push({
        id: s.id,
        role: s.role,
        label: s.label,
        group,
        beaconRed,
        beaconBlue,
        thrusterRing,
        state: 'pooled',
        position: new THREE.Vector3(0, 90, 0),
        targetPos: new THREE.Vector3(),
        yaw: 0,
        speed: 0,
        orbitPhase: s.phase,
        stateTimer: 0,
        actionCooldown: 0,
        sirenActive: false,
      });
    }
  }

  private seedInitialPoliceDeployment(): void {
    // 1. Place Reserve Cruisers inside MCPD Sally Port Garage Bays + 2 City Patrols on Streets
    const patrolStarts = [
      { x: 118, z: -20, tx: 118, tz: 118 },
      { x: -118, z: 32, tx: -118, tz: -118 },
    ];

    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      if (unit.role === 'police') {
        if (unit.bayIndex >= 0) {
          this.parkCruiserInBay(unit);
        } else if (unit.patrolSlot >= 0) {
          const ps = patrolStarts[unit.patrolSlot % patrolStarts.length];
          this.startRoadPatrolFromPoint(unit, ps.x, ps.z, ps.tx, ps.tz);
        }
      } else if (unit.stationId && unit.mcfdBayIndex >= 0) {
        // Park MCFD Engines, Rescue Tow Trucks & Medic 01 inside real MCFD Station Bays!
        this.parkMcfdUnitInBay(unit);
      }
    }

    // 2. Park MCPD Air Interceptor & MCFD Aero Fire Suppression VTOL visibly on their Rooftop Helipads!
    for (let i = 0; i < this.airUnits.length; i++) {
      const au = this.airUnits[i];
      if (au.role === 'police') {
        const pad = MCPD_STATION_LAYOUT.helipad;
        au.state = 'helipad_parked';
        au.position.set(pad.x, pad.y + 0.55, pad.z);
        au.yaw = Math.PI;
        au.speed = 0;
        au.sirenActive = false;
        au.group.position.copy(au.position);
        au.group.rotation.set(0, au.yaw, 0);
        au.beaconRed.visible = false;
        au.beaconBlue.visible = false;
        au.group.visible = true;
      } else if (au.role === 'firetruck') {
        const pad = MCFD_STATION_LAYOUT.station1.helipad;
        au.state = 'helipad_parked';
        au.position.set(pad.x, pad.y + 0.55, pad.z);
        au.yaw = 0;
        au.speed = 0;
        au.sirenActive = false;
        au.group.position.copy(au.position);
        au.group.rotation.set(0, au.yaw, 0);
        au.beaconRed.visible = false;
        au.beaconBlue.visible = false;
        au.group.visible = true;
      }
    }
  }

  private parkMcfdUnitInBay(unit: EmergencyUnit): void {
    const stationCfg =
      unit.stationId === 's2'
        ? MCFD_STATION_LAYOUT.station2
        : MCFD_STATION_LAYOUT.station1;
    const bayIdx = Math.max(0, unit.mcfdBayIndex) % stationCfg.bays.length;
    const bay = stationCfg.bays[bayIdx];
    unit.state = 'station_parked';
    unit.rescueEventId = null;
    unit.towingEventId = null;
    unit.speed = 0;
    unit.sirenActive = false;
    unit.incidentId = null;
    unit.segments.length = 0;
    unit.position.set(bay.x, bay.y, bay.z);
    unit.yaw = bay.yaw;
    unit.pitch = 0;
    unit.model.group.position.copy(unit.position);
    unit.model.group.rotation.set(0, unit.yaw, 0);
    unit.model.group.visible = true;
    this.collision.setBoxEnabled(unit.colliderId, true);
    this.syncUnitCollider(unit);
    for (const c of unit.crew) {
      c.deployed = false;
    }
  }

  private launchMcfdUnitFromStation(
    unit: EmergencyUnit,
    targetX: number,
    targetY: number,
    targetZ: number,
    rescueEventId: number | null,
  ): void {
    const isS2 = unit.stationId === 's2';
    const stationCfg = isS2
      ? MCFD_STATION_LAYOUT.station2
      : MCFD_STATION_LAYOUT.station1;
    const bayIdx = Math.max(0, unit.mcfdBayIndex) % stationCfg.bays.length;
    const bay = stationCfg.bays[bayIdx];

    unit.state = 'exiting_station';
    unit.rescueEventId = rescueEventId;
    unit.towingEventId = null;
    unit.speed = 3.8;
    unit.stateTimer = 0;
    unit.sirenActive = true;
    unit.afterExitTarget = { x: targetX, y: targetY, z: targetZ };
    unit.targetPos.set(targetX, targetY, targetZ);

    if (isS2) {
      unit.stationWaypoints = [
        { x: bay.x, y: 0.14, z: 192.0 },
        { x: 490.0, y: 0.05, z: 187.0 },
        { ...MCFD_STATION_LAYOUT.station2.streetJoin },
      ];
      this.fireStation.triggerStationAlarm('s2', true);
      this.fireStation.triggerGarageDoorOpenNear(bay.x, 198.0);
    } else {
      unit.stationWaypoints = [
        { x: bay.x, y: 0.14, z: -234.0 },
        { x: 170.5, y: 0.05, z: -222.0 },
        { ...MCFD_STATION_LAYOUT.station1.streetJoin },
      ];
      this.fireStation.triggerStationAlarm('s1', true);
      this.fireStation.triggerGarageDoorOpenNear(bay.x, -240.0);
    }
    unit.stationWpIdx = 0;
    for (const c of unit.crew) {
      c.deployed = false;
    }
  }

  private parkCruiserInBay(unit: EmergencyUnit): void {
    const bayIdx = Math.max(0, unit.bayIndex) % MCPD_STATION_LAYOUT.garageBays.length;
    const bay = MCPD_STATION_LAYOUT.garageBays[bayIdx];
    unit.state = 'station_parked';
    unit.policeTask = 'none';
    unit.targetCrimeId = null;
    unit.carryingPrisonerId = null;
    unit.speed = 0;
    unit.sirenActive = false;
    unit.incidentId = null;
    unit.segments.length = 0;
    unit.position.set(bay.x, bay.y, bay.z);
    unit.yaw = bay.yaw;
    unit.pitch = 0;
    unit.model.group.position.copy(unit.position);
    unit.model.group.rotation.set(0, unit.yaw, 0);
    unit.model.group.visible = true;
    this.collision.setBoxEnabled(unit.colliderId, true);
    this.syncUnitCollider(unit);
    for (const c of unit.crew) {
      c.deployed = false;
    }
  }

  private startRoadPatrolFromPoint(
    unit: EmergencyUnit,
    startX: number,
    startZ: number,
    destX: number,
    destZ: number,
  ): void {
    const near = findNearestRoadEdgePoint(startX, startZ);
    if (!near) return;
    const route = buildEmergencyRoadRoute(near.edge.def.id, near.distanceS, destX, destZ);
    if (route.segments.length === 0) return;

    unit.state = 'patrolling';
    unit.policeTask = 'none';
    unit.targetCrimeId = null;
    unit.carryingPrisonerId = null;
    unit.sirenActive = false;
    unit.maxSpeed = 12.8;
    unit.segments = route.segments;
    unit.segIdx = 0;
    unit.distanceS = route.segments[0].startS;
    unit.laneIndex = Math.max(0, near.edge.lanesPerDir - 1);
    unit.speed = 8.5;
    unit.stateTimer = 0;
    unit.cruisePatrolTarget = { x: destX, z: destZ };

    const first = unit.segments[0];
    PHONIX_ROAD_GRAPH.sampleLanePoint(
      first.edgeId,
      first.direction,
      unit.laneIndex,
      unit.distanceS,
      _tmpPos,
      _tmpDir,
    );
    unit.position.copy(_tmpPos);
    unit.yaw = Math.atan2(_tmpDir.x, _tmpDir.z);
    unit.pitch = 0;
    unit.model.group.position.copy(unit.position);
    unit.model.group.rotation.set(0, unit.yaw, 0);
    unit.model.group.visible = true;
    this.collision.setBoxEnabled(unit.colliderId, true);
    this.syncUnitCollider(unit);
    for (const c of unit.crew) {
      c.deployed = false;
    }
  }

  private pickNextPatrolWaypoint(unit: EmergencyUnit): void {
    const nextIdx =
      (Math.floor(Math.random() * PATROL_LOOP_POINTS.length) + unit.patrolSlot + 1) %
      PATROL_LOOP_POINTS.length;
    const wp = PATROL_LOOP_POINTS[nextIdx];
    unit.cruisePatrolTarget = { x: wp.x, z: wp.z };
    unit.maxSpeed = 12.8;
    unit.sirenActive = false;
    this.rerouteUnitTo(unit, wp.x, 0, wp.z);
  }

  private launchStationCruiser(
    unit: EmergencyUnit,
    targetX: number,
    targetY: number,
    targetZ: number,
    task: 'player' | 'npc_crime',
    crimeId: number | null,
  ): void {
    unit.state = 'exiting_station';
    unit.policeTask = task;
    unit.targetCrimeId = crimeId;
    unit.maxSpeed = 22.0;
    unit.speed = 4.0;
    unit.stateTimer = 0;
    unit.sirenActive = true;
    unit.afterExitTarget = { x: targetX, y: targetY, z: targetZ };
    unit.stationWaypoints = [
      { x: -135.8, y: 0.14, z: 138.0 },
      { ...MCPD_STATION_LAYOUT.sallyPortNorthExit },
      { x: -131.5, y: 0.05, z: 120.5 },
      { x: -118.0, y: 0.0, z: 118.0 },
    ];
    unit.stationWpIdx = 0;
    for (const c of unit.crew) {
      c.deployed = false;
    }
    this.station.triggerGarageDoorOpenNear(-136.0, 134.0);
  }

  private createCrewMember(
    role: EmergencyUnitRole,
    variant: number,
    sideSign: -1 | 1,
  ): CrewMember {
    const app = makeEmergencyCrewAppearance(role, variant);
    const rig = new HumanoidRig(this.characterPool, app, false);
    rig.setCharacterQuality(this.characterQuality);
    rig.root.visible = false;
    rig.root.position.set(0, -120, 0);
    this.root.add(rig.root);

    return {
      rig,
      position: new THREE.Vector3(0, -120, 0),
      velocity: new THREE.Vector3(),
      yaw: 0,
      sideSign,
      deployed: false,
      fireCooldown: 0.6 + (variant % 3) * 0.25,
      workTimer: 0,
    };
  }

  public reportIncident(
    event:
      | IncidentEvent
      | {
          kind: 'fire' | 'explosion' | 'hazard' | 'disturbance';
          x: number;
          y: number;
          z: number;
          severity: 'small' | 'medium' | 'large' | 1 | 2 | 3;
          source?: 'player' | 'world';
        },
  ): void {
    const severity: 1 | 2 | 3 =
      event.severity === 'large' || event.severity === 3
        ? 3
        : event.severity === 'medium' || event.severity === 2
          ? 2
          : 1;

    if (event.source === 'player') {
      const heatGain =
        event.kind === 'explosion'
          ? severity === 3
            ? 34
            : severity === 2
              ? 24
              : 14
          : event.kind === 'fire'
            ? 12
            : 10;
      this.addCrimeHeat(heatGain);
    } else if (event.kind === 'explosion') {
      this.addCrimeHeat(6);
    }

    const mappedKind: EmergencyIncident['kind'] =
      event.kind === 'hazard' ? 'explosion' : event.kind;

    for (let i = 0; i < this.incidents.length; i++) {
      const inc = this.incidents[i];
      const dSq = (inc.x - event.x) ** 2 + (inc.z - event.z) ** 2;
      if (dSq < 22 * 22 && inc.age < 12) {
        inc.x = (inc.x + event.x) * 0.5;
        inc.y = (inc.y + event.y) * 0.5;
        inc.z = (inc.z + event.z) * 0.5;
        inc.severity = Math.max(inc.severity, severity) as 1 | 2 | 3;
        inc.age = 0;
        if (mappedKind === 'fire') inc.kind = 'fire';
        return;
      }
    }

    if (this.incidents.length >= MAX_INCIDENTS) {
      this.incidents.shift();
    }
    this.incidents.push({
      id: this.nextIncidentId++,
      kind: mappedKind,
      x: event.x,
      y: event.y,
      z: event.z,
      severity,
      age: 0,
      assignedPolice: false,
      assignedFire: false,
      assignedAmbulance: false,
    });
  }

  public reportPlayerCrime(amount: number, x: number, y: number, z: number): void {
    this.addCrimeHeat(amount);
    this.reportIncident({
      kind: 'disturbance',
      x,
      y,
      z,
      severity: amount >= 22 ? 2 : 1,
      source: 'player',
    });
  }

  public handlePlayerImpactOnSuspects(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): { subduedCount: number; chargeLabel: string | null } {
    return this.crimeDirector.handlePlayerImpact(origin, radius, damage);
  }

  public handlePlayerImpactOnWorld(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): string | null {
    return this.mcfdDirector.handlePlayerImpact(origin, radius, damage);
  }

  public getStationInteractPrompt(playerPos: THREE.Vector3): string | null {
    return (
      this.station.getInteractPrompt(playerPos) ??
      this.fireStation.getInteractPrompt(playerPos) ??
      this.mcfdDirector.getInteractPrompt(playerPos)
    );
  }

  public tryStationInteract(
    playerPos: THREE.Vector3,
    onSlideFirePole?: (targetX: number, targetY: number, targetZ: number) => void,
  ): string | null {
    const live = this.buildLiveStatus();
    const mcpdRes = this.station.tryInteract(playerPos, live);
    if (mcpdRes) return mcpdRes;

    const mcfdStatus = this.buildMcfdLiveStatus();
    const mcfdRes = this.fireStation.tryInteract(playerPos, mcfdStatus, onSlideFirePole);
    if (mcfdRes) return mcfdRes;

    return this.mcfdDirector.tryPlayerAssist(playerPos);
  }

  public submitInteriorLights(
    pool: { submit: (x: number, y: number, z: number, color: number, intensity: number, distance?: number, decay?: number) => void },
    dayFactor: number,
  ): void {
    this.station.submitInteriorLights(pool, dayFactor);
    this.fireStation.submitInteriorLights(pool, dayFactor);
  }

  private addCrimeHeat(amount: number): void {
    const prevLevel = this.wantedLevel;
    this.wantedHeat = THREE.MathUtils.clamp(this.wantedHeat + amount, 0, 100);
    this.timeSinceCrime = 0;
    this.recomputeWantedLevel();
    if (this.wantedLevel > prevLevel) {
      this.sound.playDispatchChime(this.wantedLevel);
      if (this.wantedLevel === 1) {
        this.callbacks.onDispatchAlert?.('MCPD Alert · Cruiser Dispatched', 1);
      } else if (this.wantedLevel === 2) {
        this.callbacks.onDispatchAlert?.('Wanted Level 2 · MCPD Pursuit', 2);
      } else if (this.wantedLevel === 3) {
        this.callbacks.onDispatchAlert?.('Wanted Level 3 · Tactical Intercept', 3);
      } else if (this.wantedLevel === 4) {
        this.callbacks.onDispatchAlert?.('Wanted Level 4 · City Lockdown', 4);
      }
    }
  }

  private recomputeWantedLevel(): void {
    const h = this.wantedHeat;
    if (h >= 84) this.wantedLevel = 4;
    else if (h >= 58) this.wantedLevel = 3;
    else if (h >= 34) this.wantedLevel = 2;
    else if (h >= 15) this.wantedLevel = 1;
    else this.wantedLevel = 0;
  }

  public reset(): void {
    this.wantedHeat = 0;
    this.wantedLevel = 0;
    this.timeSinceCrime = 99;
    this.incidents.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      this.returnUnitToPool(this.units[i]);
    }
    for (let i = 0; i < this.waterDrops.length; i++) {
      this.waterDrops[i].active = false;
    }
    this.waterInst.count = 0;
    this.crimeDirector.reset();
    this.mcfdDirector.reset();
    this.seedInitialPoliceDeployment();
  }

  private returnUnitToPool(unit: EmergencyUnit): void {
    if (unit.role === 'police') {
      if (unit.bayIndex >= 0) {
        this.parkCruiserInBay(unit);
        return;
      }
      if (unit.patrolSlot >= 0) {
        const pt = PATROL_LOOP_POINTS[unit.patrolSlot % PATROL_LOOP_POINTS.length];
        this.startRoadPatrolFromPoint(unit, pt.x, pt.z, -pt.x, -pt.z);
        return;
      }
    } else if (unit.stationId && unit.mcfdBayIndex >= 0) {
      if (unit.towingEventId !== null) {
        this.mcfdDirector.completeTowDelivery(unit.towingEventId);
      }
      this.parkMcfdUnitInBay(unit);
      return;
    }

    unit.state = 'pooled';
    unit.policeTask = 'none';
    unit.targetCrimeId = null;
    unit.carryingPrisonerId = null;
    unit.rescueEventId = null;
    unit.towingEventId = null;
    unit.speed = 0;
    unit.sirenActive = false;
    unit.incidentId = null;
    unit.segments.length = 0;
    unit.model.group.visible = false;
    unit.model.group.position.set(0, -120, 0);
    unit.position.set(0, -120, 0);
    this.collision.setBoxEnabled(unit.colliderId, false);
    for (const c of unit.crew) {
      c.deployed = false;
      c.rig.root.visible = false;
      c.rig.root.position.set(0, -120, 0);
    }
  }

  private countActiveRole(role: EmergencyUnitRole): number {
    let n = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (
        u.role === role &&
        u.state !== 'pooled' &&
        u.state !== 'returning' &&
        u.state !== 'station_parked'
      ) {
        n++;
      }
    }
    return n;
  }

  private countPoliceAssignedToPlayer(): number {
    let n = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (
        u.role === 'police' &&
        u.policeTask === 'player' &&
        u.state !== 'pooled' &&
        u.state !== 'station_parked'
      ) {
        n++;
      }
    }
    return n;
  }

  private findPooledUnit(role: EmergencyUnitRole): EmergencyUnit | null {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role === role && u.state === 'pooled') {
        return u;
      }
    }
    return null;
  }

  private findAvailableMcfdUnit(
    role: 'firetruck' | 'tow_rescue' | 'ambulance',
    nearX: number,
    nearZ: number,
  ): EmergencyUnit | null {
    // 1. Prefer a station-parked apparatus from the nearest MCFD station
    let bestBay: EmergencyUnit | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role !== role || u.state !== 'station_parked') continue;
      const dSq = (u.position.x - nearX) ** 2 + (u.position.z - nearZ) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestBay = u;
      }
    }
    if (bestBay) return bestBay;

    // 2. Fallback to pooled reserve unit
    return this.findPooledUnit(role);
  }

  private findAvailablePoliceCruiser(nearX: number, nearZ: number): EmergencyUnit | null {
    // 1. Prefer a patrolling cruiser already near the incident (realistic beat cop response!)
    let bestPatrol: EmergencyUnit | null = null;
    let bestDistSq = 185 * 185;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role !== 'police' || u.state !== 'patrolling') continue;
      const dSq = (u.position.x - nearX) ** 2 + (u.position.z - nearZ) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPatrol = u;
      }
    }
    if (bestPatrol) return bestPatrol;

    // 2. Dispatch a Station Reserve Cruiser directly out of MCPD Sally Port Bay!
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role === 'police' && u.state === 'station_parked') {
        return u;
      }
    }

    // 3. Fallback: any patrolling unit anywhere
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role === 'police' && u.state === 'patrolling') {
        return u;
      }
    }
    return null;
  }

  private dispatchUnitTo(
    unit: EmergencyUnit,
    targetX: number,
    targetY: number,
    targetZ: number,
    incidentId: number | null,
    spawnMinDist = 66,
    spawnMaxDist = 140,
  ): boolean {
    const spawn = findDispatchSpawnPoint(
      targetX,
      targetZ,
      spawnMinDist,
      spawnMaxDist,
    );
    if (!spawn) return false;

    const route = buildEmergencyRoadRoute(
      spawn.edge.def.id,
      spawn.distanceS,
      targetX,
      targetZ,
    );
    if (route.segments.length === 0) return false;

    unit.state = 'enroute';
    unit.incidentId = incidentId;
    unit.targetPos.set(targetX, targetY, targetZ);
    unit.parkedPos.copy(route.stopPoint);
    unit.segments = route.segments;
    unit.segIdx = 0;
    unit.distanceS = route.segments[0].startS;
    unit.laneIndex = Math.max(0, spawn.edge.lanesPerDir - 1);
    unit.speed = 6.5;
    unit.stateTimer = 0;
    unit.repathTimer = 2.4;
    unit.sirenActive = true;

    const firstSeg = unit.segments[0];
    PHONIX_ROAD_GRAPH.sampleLanePoint(
      firstSeg.edgeId,
      firstSeg.direction,
      unit.laneIndex,
      unit.distanceS,
      _tmpPos,
      _tmpDir,
    );
    unit.position.copy(_tmpPos);
    unit.yaw = Math.atan2(_tmpDir.x, _tmpDir.z);
    unit.pitch = 0;

    unit.model.group.position.copy(unit.position);
    unit.model.group.rotation.set(0, unit.yaw, 0);
    unit.model.group.visible = true;
    this.collision.setBoxEnabled(unit.colliderId, true);
    this.syncUnitCollider(unit);

    for (const c of unit.crew) {
      c.deployed = false;
    }

    return true;
  }

  private rerouteUnitTo(
    unit: EmergencyUnit,
    targetX: number,
    targetY: number,
    targetZ: number,
  ): void {
    const nearest = findNearestRoadEdgePoint(unit.position.x, unit.position.z);
    if (!nearest) return;
    const route = buildEmergencyRoadRoute(
      nearest.edge.def.id,
      nearest.distanceS,
      targetX,
      targetZ,
    );
    if (route.segments.length === 0) return;

    unit.targetPos.set(targetX, targetY, targetZ);
    unit.parkedPos.copy(route.stopPoint);
    unit.segments = route.segments;
    unit.segIdx = 0;
    unit.distanceS = route.segments[0].startS;
  }

  private beginUnitDeparture(unit: EmergencyUnit): void {
    unit.policeTask = 'none';
    unit.targetCrimeId = null;
    unit.rescueEventId = null;

    if (unit.role === 'police') {
      for (const c of unit.crew) {
        c.deployed = false;
      }
      if (unit.bayIndex >= 0 || unit.carryingPrisonerId !== null) {
        // Drive back to MCPD Sally Port (-118, 118 -> Garage Bay)
        unit.state = 'returning';
        unit.sirenActive = false;
        unit.maxSpeed = 16.5;
        unit.stateTimer = 0;
        this.rerouteUnitTo(
          unit,
          MCPD_STATION_LAYOUT.sallyPortStreetJoin.x + 17.8, // in-sw (-118, 118)
          0,
          118.0,
        );
        return;
      }
      if (unit.patrolSlot >= 0) {
        unit.state = 'patrolling';
        this.pickNextPatrolWaypoint(unit);
        return;
      }
    }

    if (unit.stationId && unit.mcfdBayIndex >= 0) {
      // MCFD Fire / Rescue / Ambulance returns cleanly down roads to Station 01 or Station 02!
      const join =
        unit.stationId === 's2'
          ? MCFD_STATION_LAYOUT.station2.streetJoin
          : MCFD_STATION_LAYOUT.station1.streetJoin;
      unit.state = 'returning';
      unit.sirenActive = false;
      unit.maxSpeed = unit.towingEventId !== null ? 13.5 : 16.5;
      unit.stateTimer = 0;
      for (const c of unit.crew) {
        c.deployed = false;
      }
      this.rerouteUnitTo(unit, join.x, 0, join.z);
      return;
    }

    unit.state = 'returning';
    unit.sirenActive = false;
    unit.stateTimer = 0;
    for (const c of unit.crew) {
      c.deployed = false;
    }

    const awayX = unit.position.x + Math.sin(unit.yaw) * 145;
    const awayZ = unit.position.z + Math.cos(unit.yaw) * 145;
    this.rerouteUnitTo(unit, awayX, unit.position.y, awayZ);
  }

  private syncUnitCollider(unit: EmergencyUnit): void {
    const absCos = Math.abs(Math.cos(unit.yaw));
    const absSin = Math.abs(Math.sin(unit.yaw));
    const effW = unit.model.width * absCos + unit.model.length * absSin;
    const effL = unit.model.length * absCos + unit.model.width * absSin;
    this.collision.updateCenteredBox(
      unit.colliderId,
      unit.position.x,
      unit.position.y,
      unit.position.z,
      effW,
      unit.model.height,
      effL,
    );
  }

  private runDispatchDirector(
    dt: number,
    playerPos: THREE.Vector3,
    activeFires: readonly { id: number; x: number; y: number; z: number; radius: number }[],
    injuredCivilians: readonly { id: string; position: THREE.Vector3 }[],
  ): void {
    this.dispatchTickAccum += dt;
    if (this.dispatchTickAccum < 0.55) return;
    this.dispatchTickAccum = 0;

    for (let i = this.incidents.length - 1; i >= 0; i--) {
      this.incidents[i].age += 0.55;
      if (this.incidents[i].age > 42) {
        this.incidents.splice(i, 1);
      }
    }

    if (this.lastKnownFireCount > activeFires.length) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.role === 'firetruck' && u.state === 'on_scene') {
          this.firesExtinguished += this.lastKnownFireCount - activeFires.length;
          break;
        }
      }
    }
    this.lastKnownFireCount = activeFires.length;

    // 1. MCFD Station Fire Engine Dispatch (Active Fires)
    if (activeFires.length > 0 && this.countActiveRole('firetruck') < MAX_FIRETRUCKS) {
      for (let f = 0; f < activeFires.length; f++) {
        const fire = activeFires[f];
        let covered = false;
        for (let uIdx = 0; uIdx < this.units.length; uIdx++) {
          const u = this.units[uIdx];
          if (
            u.role !== 'firetruck' ||
            u.state === 'pooled' ||
            u.state === 'returning' ||
            u.state === 'station_parked' ||
            u.state === 'entering_station'
          ) {
            continue;
          }
          const dSq = (u.targetPos.x - fire.x) ** 2 + (u.targetPos.z - fire.z) ** 2;
          if (dSq < 28 * 28) {
            covered = true;
            break;
          }
        }
        if (!covered) {
          const truck = this.findAvailableMcfdUnit('firetruck', fire.x, fire.z);
          if (truck) {
            if (truck.state === 'station_parked') {
              this.launchMcfdUnitFromStation(truck, fire.x, fire.y, fire.z, null);
            } else {
              this.dispatchUnitTo(truck, fire.x, fire.y, fire.z, null);
            }
          }
          break;
        }
      }
    }

    // 1b. MCFD Station Dispatch to Living World Rescues (Cat in Tree, Car Tow, Road Blockage, Utility Fire)
    const rescues = this.mcfdDirector.getActiveEvents();
    for (let rIdx = 0; rIdx < rescues.length; rIdx++) {
      const ev = rescues[rIdx];
      if (ev.stage === 'resolved' || ev.stage === 'towing') continue;

      let hasUnit = false;
      if (ev.assignedUnitId) {
        for (let uIdx = 0; uIdx < this.units.length; uIdx++) {
          const u = this.units[uIdx];
          if (
            u.id === ev.assignedUnitId &&
            u.rescueEventId === ev.id &&
            u.state !== 'pooled' &&
            u.state !== 'station_parked'
          ) {
            hasUnit = true;
            break;
          }
        }
      }
      if (hasUnit) continue;

      const preferredRole: 'tow_rescue' | 'firetruck' =
        ev.kind === 'car_tow' ? 'tow_rescue' : 'firetruck';
      let rig = this.findAvailableMcfdUnit(preferredRole, ev.x, ev.z);
      if (!rig && ev.kind === 'road_blockage') {
        rig = this.findAvailableMcfdUnit('tow_rescue', ev.x, ev.z);
      }
      if (!rig) continue;

      ev.assignedUnitId = rig.id;
      ev.stage = 'dispatched';
      if (rig.state === 'station_parked') {
        this.launchMcfdUnitFromStation(rig, ev.x, ev.y, ev.z, ev.id);
      } else {
        rig.rescueEventId = ev.id;
        this.dispatchUnitTo(rig, ev.x, ev.y, ev.z, null);
      }
    }

    // 2. Ambulance Dispatch (Station 01 Medic 01 + Reserve EMS)
    if (
      injuredCivilians.length > 0 &&
      this.countActiveRole('ambulance') < MAX_AMBULANCES
    ) {
      for (let j = 0; j < injuredCivilians.length; j++) {
        const inj = injuredCivilians[j].position;
        let covered = false;
        for (let uIdx = 0; uIdx < this.units.length; uIdx++) {
          const u = this.units[uIdx];
          if (
            u.role !== 'ambulance' ||
            u.state === 'pooled' ||
            u.state === 'returning' ||
            u.state === 'station_parked' ||
            u.state === 'entering_station'
          ) {
            continue;
          }
          const dSq = (u.targetPos.x - inj.x) ** 2 + (u.targetPos.z - inj.z) ** 2;
          if (dSq < 28 * 28) {
            covered = true;
            break;
          }
        }
        if (!covered) {
          const amb = this.findAvailableMcfdUnit('ambulance', inj.x, inj.z);
          if (amb) {
            if (amb.state === 'station_parked') {
              this.launchMcfdUnitFromStation(amb, inj.x, inj.y, inj.z, null);
            } else {
              this.dispatchUnitTo(amb, inj.x, inj.y, inj.z, null);
            }
          }
          break;
        }
      }
    }

    // 3. MCPD Dispatch to Autonomous NPC Street Crimes!
    const crimes = this.crimeDirector.getCrimes();
    for (let cIdx = 0; cIdx < crimes.length; cIdx++) {
      const crime = crimes[cIdx];
      if (
        crime.suspectState !== 'committing' &&
        crime.suspectState !== 'fleeing' &&
        crime.suspectState !== 'resisting' &&
        crime.suspectState !== 'subdued'
      ) {
        continue;
      }

      // Verify assigned unit still owns this crime
      let hasUnit = false;
      if (crime.assignedUnitId) {
        for (let uIdx = 0; uIdx < this.units.length; uIdx++) {
          const u = this.units[uIdx];
          if (
            u.id === crime.assignedUnitId &&
            u.targetCrimeId === crime.id &&
            u.state !== 'pooled' &&
            u.state !== 'station_parked'
          ) {
            hasUnit = true;
            break;
          }
        }
      }
      if (hasUnit) continue;

      const cruiser = this.findAvailablePoliceCruiser(
        crime.suspectPos.x,
        crime.suspectPos.z,
      );
      if (!cruiser) continue;

      crime.assignedUnitId = cruiser.id;
      if (cruiser.state === 'station_parked') {
        this.launchStationCruiser(
          cruiser,
          crime.suspectPos.x,
          crime.suspectPos.y,
          crime.suspectPos.z,
          'npc_crime',
          crime.id,
        );
      } else {
        cruiser.state = 'enroute';
        cruiser.policeTask = 'npc_crime';
        cruiser.targetCrimeId = crime.id;
        cruiser.maxSpeed = 22.0;
        cruiser.sirenActive = true;
        cruiser.stateTimer = 0;
        cruiser.repathTimer = 1.6;
        this.rerouteUnitTo(
          cruiser,
          crime.suspectPos.x,
          crime.suspectPos.y,
          crime.suspectPos.z,
        );
      }
    }

    // 4. MCPD Dispatch to Player Wanted Pursuit (from Patrol or MCPD Garage)
    const desiredPlayerPolice =
      this.wantedLevel >= 3
        ? 3
        : this.wantedLevel === 2
          ? 2
          : this.wantedLevel === 1
            ? 1
            : 0;
    const assignedToPlayer = this.countPoliceAssignedToPlayer();
    if (assignedToPlayer < desiredPlayerPolice) {
      const cruiser = this.findAvailablePoliceCruiser(playerPos.x, playerPos.z);
      if (cruiser) {
        if (cruiser.state === 'station_parked') {
          this.launchStationCruiser(
            cruiser,
            playerPos.x,
            playerPos.y,
            playerPos.z,
            'player',
            null,
          );
        } else {
          cruiser.state = 'enroute';
          cruiser.policeTask = 'player';
          cruiser.targetCrimeId = null;
          cruiser.maxSpeed = 22.0;
          cruiser.sirenActive = true;
          cruiser.stateTimer = 0;
          cruiser.repathTimer = 1.8;
          this.rerouteUnitTo(cruiser, playerPos.x, playerPos.y, playerPos.z);
        }
      }
    }
  }

  private updateVehicleMovement(unit: EmergencyUnit, dt: number): boolean {
    if (unit.segments.length === 0 || unit.segIdx >= unit.segments.length) {
      unit.speed = Math.max(0, unit.speed - 18 * dt);
      return true;
    }

    const seg = unit.segments[unit.segIdx];
    const edge = PHONIX_ROAD_GRAPH.getEdge(seg.edgeId);
    if (!edge) {
      unit.segIdx++;
      return false;
    }

    const distToEnd = Math.abs(seg.endS - unit.distanceS);
    const isFinalSeg = unit.segIdx === unit.segments.length - 1;
    const targetSpeed =
      isFinalSeg && distToEnd < 18
        ? THREE.MathUtils.lerp(4.5, unit.maxSpeed, distToEnd / 18)
        : unit.maxSpeed;

    unit.speed = THREE.MathUtils.lerp(
      unit.speed,
      targetSpeed,
      1 - Math.exp(-3.4 * dt),
    );

    const step = unit.speed * dt * seg.direction;
    unit.distanceS += step;

    const reachedEnd =
      seg.direction === 1
        ? unit.distanceS >= seg.endS - 0.35
        : unit.distanceS <= seg.endS + 0.35;

    if (reachedEnd) {
      unit.distanceS = seg.endS;
      unit.segIdx++;
      if (unit.segIdx < unit.segments.length) {
        unit.distanceS = unit.segments[unit.segIdx].startS;
      } else {
        unit.speed = 0;
        return true;
      }
    }

    const curSeg = unit.segments[Math.min(unit.segIdx, unit.segments.length - 1)];
    const curEdge = PHONIX_ROAD_GRAPH.getEdge(curSeg.edgeId);
    const safeLane = curEdge
      ? Math.min(unit.laneIndex, Math.max(0, curEdge.lanesPerDir - 1))
      : 0;

    if (
      PHONIX_ROAD_GRAPH.sampleLanePoint(
        curSeg.edgeId,
        curSeg.direction,
        safeLane,
        unit.distanceS,
        _tmpPos,
        _tmpDir,
      )
    ) {
      if (unit.segIdx === unit.segments.length - 1 && distToEnd < 14 && unit.state !== 'patrolling') {
        const pull = (1 - distToEnd / 14) * 1.45;
        const rx = -_tmpDir.z;
        const rz = _tmpDir.x;
        _tmpPos.x += rx * pull;
        _tmpPos.z += rz * pull;
      }

      const prevX = unit.position.x;
      const prevZ = unit.position.z;
      unit.position.lerp(_tmpPos, 1 - Math.exp(-12 * dt));

      const moveDx = unit.position.x - prevX;
      const moveDz = unit.position.z - prevZ;
      const desiredYaw =
        moveDx * moveDx + moveDz * moveDz > 0.002
          ? Math.atan2(moveDx, moveDz)
          : Math.atan2(_tmpDir.x, _tmpDir.z);
      unit.yaw += shortestAngleDiff(unit.yaw, desiredYaw) * (1 - Math.exp(-9 * dt));
      const horiz = Math.hypot(_tmpDir.x, _tmpDir.z) || 1;
      unit.pitch = THREE.MathUtils.lerp(
        unit.pitch,
        -Math.atan2(_tmpDir.y, horiz),
        1 - Math.exp(-8 * dt),
      );

      unit.model.group.position.copy(unit.position);
      unit.model.group.rotation.set(unit.pitch, unit.yaw, 0);

      const spin = (unit.speed * dt) / Math.max(0.2, unit.model.wheelRadius);
      for (let w = 0; w < unit.model.wheels.length; w++) {
        unit.model.wheels[w].rotation.x += spin;
      }

      this.syncUnitCollider(unit);
    }

    return false;
  }

  private updateStationDriveWaypoints(
    unit: EmergencyUnit,
    dt: number,
    driveSpeed: number,
  ): boolean {
    if (unit.stationWpIdx >= unit.stationWaypoints.length) {
      unit.speed = 0;
      return true;
    }

    // Trigger Sally Port / MCFD Roll-Up Apparatus Bay Doors automatically
    this.station.triggerGarageDoorOpenNear(unit.position.x, unit.position.z);
    this.fireStation.triggerGarageDoorOpenNear(unit.position.x, unit.position.z);

    const wp = unit.stationWaypoints[unit.stationWpIdx];
    const dx = wp.x - unit.position.x;
    const dz = wp.z - unit.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.85) {
      unit.stationWpIdx++;
      if (unit.stationWpIdx >= unit.stationWaypoints.length) {
        unit.position.set(wp.x, wp.y, wp.z);
        unit.model.group.position.copy(unit.position);
        unit.speed = 0;
        this.syncUnitCollider(unit);
        return true;
      }
      return false;
    }

    unit.speed = THREE.MathUtils.lerp(unit.speed, driveSpeed, 1 - Math.exp(-5 * dt));
    const step = Math.min(dist, unit.speed * dt);
    unit.position.x += (dx / dist) * step;
    unit.position.z += (dz / dist) * step;
    unit.position.y = THREE.MathUtils.lerp(unit.position.y, wp.y, 1 - Math.exp(-6 * dt));
    const desiredYaw = Math.atan2(dx, dz);
    unit.yaw += shortestAngleDiff(unit.yaw, desiredYaw) * (1 - Math.exp(-9 * dt));
    unit.pitch = 0;

    unit.model.group.position.copy(unit.position);
    unit.model.group.rotation.set(0, unit.yaw, 0);

    const spin = (unit.speed * dt) / Math.max(0.2, unit.model.wheelRadius);
    for (let w = 0; w < unit.model.wheels.length; w++) {
      unit.model.wheels[w].rotation.x += spin;
    }
    this.syncUnitCollider(unit);
    return false;
  }

  private deployCrewAroundVehicle(unit: EmergencyUnit): void {
    const rightX = Math.cos(unit.yaw);
    const rightZ = -Math.sin(unit.yaw);
    const fwdX = Math.sin(unit.yaw);
    const fwdZ = Math.cos(unit.yaw);

    for (let i = 0; i < unit.crew.length; i++) {
      const c = unit.crew[i];
      if (c.deployed) continue;
      c.deployed = true;
      c.workTimer = 0;
      const lateral = c.sideSign * (unit.model.width * 0.5 + 0.95);
      const longOffset = i === 0 ? 0.6 : -0.6;
      c.position.set(
        unit.position.x + rightX * lateral + fwdX * longOffset,
        unit.position.y,
        unit.position.z + rightZ * lateral + fwdZ * longOffset,
      );
      c.velocity.set(0, 0, 0);
      c.yaw = unit.yaw;
      c.rig.root.position.copy(c.position);
      c.rig.root.rotation.set(0, c.yaw, 0);
      c.rig.root.visible = true;
    }
  }

  private moveCrewToward(
    c: CrewMember,
    targetX: number,
    targetZ: number,
    stopRadius: number,
    runSpeed: number,
    dt: number,
  ): { dist: number; arrived: boolean } {
    const dx = targetX - c.position.x;
    const dz = targetZ - c.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= stopRadius) {
      c.velocity.x = 0;
      c.velocity.z = 0;
      const lookYaw = Math.atan2(dx, dz);
      c.yaw += shortestAngleDiff(c.yaw, lookYaw) * (1 - Math.exp(-10 * dt));
      c.rig.root.position.copy(c.position);
      c.rig.root.rotation.y = c.yaw;
      return { dist, arrived: true };
    }

    const inv = 1 / Math.max(0.01, dist);
    c.velocity.x = dx * inv * runSpeed;
    c.velocity.z = dz * inv * runSpeed;
    c.position.x += c.velocity.x * dt;
    c.position.z += c.velocity.z * dt;
    c.velocity.y = -2.0;

    this.collision.resolveCharacter(
      c.position,
      c.velocity,
      0.3,
      1.74,
      0.28,
      true,
      true,
    );

    const targetYaw = Math.atan2(dx, dz);
    c.yaw += shortestAngleDiff(c.yaw, targetYaw) * (1 - Math.exp(-10 * dt));
    c.rig.root.position.copy(c.position);
    c.rig.root.rotation.y = c.yaw;
    return { dist, arrived: false };
  }

  private spawnWaterSprayBurst(
    unit: EmergencyUnit,
    targetX: number,
    targetY: number,
    targetZ: number,
  ): void {
    const turret = unit.model.waterTurret;
    if (turret) {
      turret.getWorldPosition(_tmpOrigin);
      _tmpOrigin.y += 0.22;
    } else {
      _tmpOrigin.set(unit.position.x, unit.position.y + 2.8, unit.position.z);
    }

    _tmpDir.set(
      targetX - _tmpOrigin.x,
      targetY + 0.5 - _tmpOrigin.y,
      targetZ - _tmpOrigin.z,
    );
    const dist = Math.max(1.5, _tmpDir.length());
    _tmpDir.divideScalar(dist);

    let spawned = 0;
    for (let i = 0; i < this.waterDrops.length && spawned < 2; i++) {
      const d = this.waterDrops[i];
      if (d.active) continue;
      d.active = true;
      d.x = _tmpOrigin.x + _tmpDir.x * 0.7;
      d.y = _tmpOrigin.y + _tmpDir.y * 0.7;
      d.z = _tmpOrigin.z + _tmpDir.z * 0.7;
      const spd = THREE.MathUtils.clamp(dist * 1.45, 14, 28);
      d.vx = _tmpDir.x * spd + (Math.random() - 0.5) * 1.3;
      d.vy = _tmpDir.y * spd + 2.4 + (Math.random() - 0.5) * 0.8;
      d.vz = _tmpDir.z * spd + (Math.random() - 0.5) * 1.3;
      d.life = 0;
      d.maxLife = THREE.MathUtils.clamp(dist / spd + 0.14, 0.25, 1.05);
      spawned++;
    }
  }

  private updateWaterParticles(dt: number): void {
    let activeCount = 0;
    for (let i = 0; i < this.waterDrops.length; i++) {
      const d = this.waterDrops[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        continue;
      }
      d.vy -= 9.5 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;

      const s = 0.85 + (d.life / d.maxLife) * 1.1;
      _dummy.position.set(d.x, d.y, d.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      this.waterInst.setMatrixAt(activeCount++, _dummy.matrix);
    }

    for (let i = activeCount; i < this.waterInst.count; i++) {
      this.waterInst.setMatrixAt(i, _zeroMat);
    }
    this.waterInst.count = activeCount;
    this.waterInst.instanceMatrix.needsUpdate = true;
  }

  private buildLiveStatus(): McpdLiveStatus {
    const cruiserCoords: { x: number; z: number; state: string }[] = [];
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role === 'police' && u.state !== 'pooled') {
        cruiserCoords.push({ x: u.position.x, z: u.position.z, state: u.state });
      }
    }
    const crimeCoords: { x: number; z: number; label: string }[] = [];
    const crimes = this.crimeDirector.getCrimes();
    for (let i = 0; i < crimes.length; i++) {
      const cr = crimes[i];
      if (cr.suspectState !== 'imprisoned') {
        crimeCoords.push({ x: cr.suspectPos.x, z: cr.suspectPos.z, label: cr.chargeLabel });
      }
    }

    return {
      activePolice: this.countActiveRole('police'),
      activeCrimes: crimeCoords.length,
      arrestsTotal: this.crimeDirector.getArrestsCompleted(),
      inmatesCount: this.crimeDirector.getInmatesCount(),
      wantedLevel: this.wantedLevel,
      cruiserCoords,
      crimeCoords,
    };
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    cameraPos: THREE.Vector3,
    activeFires: readonly { id: number; x: number; y: number; z: number; radius: number }[],
    injuredCivilians: readonly { id: string; position: THREE.Vector3 }[],
    camera: THREE.Camera | null = null,
    dayFactor = 0.08,
  ): void {
    this.elapsed += dt;

    // Gather deployed police positions for NPC criminal detection / evasion
    this.activeOfficerPositionsScratch.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role !== 'police' || u.state === 'pooled' || u.state === 'station_parked') {
        continue;
      }
      for (const c of u.crew) {
        if (c.deployed) {
          this.activeOfficerPositionsScratch.push(c.position);
        }
      }
    }

    const activeFiresCountNear = (x: number, y: number, z: number, r: number): number => {
      let c = 0;
      const rSq = r * r;
      for (let f = 0; f < activeFires.length; f++) {
        const fire = activeFires[f];
        if ((fire.x - x) ** 2 + (fire.z - z) ** 2 <= rSq && Math.abs(fire.y - y) < 8) {
          c++;
        }
      }
      return c;
    };

    // 1. Living City Crime Simulation + Living MCFD Rescues & Hazards
    this.crimeDirector.update(dt, playerPos, camera, this.activeOfficerPositionsScratch);
    this.mcfdDirector.update(dt, playerPos, camera, activeFiresCountNear);

    // 2. Central Dispatch Director
    this.runDispatchDirector(dt, playerPos, activeFires, injuredCivilians);

    // 3. Wanted / Alert cooldown & escape decay
    this.timeSinceCrime += dt;
    let closestPoliceDistSq = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (
        u.role !== 'police' ||
        u.policeTask !== 'player' ||
        u.state === 'pooled' ||
        u.state === 'returning' ||
        u.state === 'station_parked'
      ) {
        continue;
      }
      const dSq =
        (u.position.x - playerPos.x) ** 2 + (u.position.z - playerPos.z) ** 2;
      if (dSq < closestPoliceDistSq) closestPoliceDistSq = dSq;
    }

    if (this.wantedHeat > 0) {
      const quietDelay = closestPoliceDistSq > 55 * 55 ? 5.5 : 10.5;
      if (this.timeSinceCrime > quietDelay) {
        const decayRate = closestPoliceDistSq > 55 * 55 ? 9.5 : 4.2;
        this.wantedHeat = Math.max(0, this.wantedHeat - decayRate * dt);
        this.recomputeWantedLevel();
      }
    }

    // 4. Update active & patrolling emergency units
    const flashStep = Math.floor(this.elapsed * 7.5) % 2 === 0;
    this.sirenEmittersScratch.length = 0;
    this.extraActorPositionsScratch.length = 0;
    this.extraVehiclePositionsScratch.length = 0;

    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      if (unit.state === 'pooled') continue;

      if (unit.state !== 'station_parked' && unit.state !== 'booking') {
        this.extraVehiclePositionsScratch.push(unit.position);
      }

      const lightsOn =
        unit.state === 'enroute' ||
        unit.state === 'exiting_station' ||
        (unit.state === 'on_scene' &&
          (unit.policeTask !== 'none' || unit.rescueEventId !== null || unit.role === 'firetruck')) ||
        (unit.state === 'returning' && unit.towingEventId !== null);

      if (unit.model.beaconRed) {
        unit.model.beaconRed.visible = lightsOn && flashStep;
      }
      if (unit.model.beaconBlue) {
        unit.model.beaconBlue.visible = lightsOn && !flashStep;
      }

      unit.stateTimer += dt;

      if (unit.state === 'station_parked') {
        // Parked neatly in MCPD or MCFD Apparatus Bay
      } else if (unit.state === 'exiting_station') {
        const doneExit = this.updateStationDriveWaypoints(unit, dt, 10.5);
        if (doneExit) {
          unit.state = 'enroute';
          unit.stateTimer = 0;
          unit.repathTimer = 1.4;
          const dest = unit.afterExitTarget ?? { x: playerPos.x, y: playerPos.y, z: playerPos.z };
          this.rerouteUnitTo(unit, dest.x, dest.y, dest.z);
        }
      } else if (unit.state === 'patrolling') {
        const arrived = this.updateVehicleMovement(unit, dt);
        if (arrived || unit.stateTimer > 28) {
          unit.stateTimer = 0;
          this.pickNextPatrolWaypoint(unit);
        }
      } else if (unit.state === 'enroute') {
        if (unit.role === 'police' && unit.policeTask === 'player' && this.wantedLevel > 0) {
          unit.repathTimer -= dt;
          const distToTargetSq =
            (unit.targetPos.x - playerPos.x) ** 2 +
            (unit.targetPos.z - playerPos.z) ** 2;
          if (unit.repathTimer <= 0 && distToTargetSq > 16 * 16) {
            unit.repathTimer = 2.4;
            this.rerouteUnitTo(unit, playerPos.x, playerPos.y, playerPos.z);
          }
          const distToPlayerSq =
            (unit.position.x - playerPos.x) ** 2 +
            (unit.position.z - playerPos.z) ** 2;
          if (distToPlayerSq < 21 * 21 && Math.abs(playerPos.y - unit.position.y) < 12) {
            unit.state = 'on_scene';
            unit.speed = 0;
            unit.stateTimer = 0;
            this.deployCrewAroundVehicle(unit);
            continue;
          }
        } else if (
          unit.role === 'police' &&
          unit.policeTask === 'npc_crime' &&
          unit.targetCrimeId !== null
        ) {
          const crime = this.crimeDirector.getCrimeById(unit.targetCrimeId);
          if (!crime || crime.suspectState === 'imprisoned') {
            this.beginUnitDeparture(unit);
            continue;
          }
          unit.repathTimer -= dt;
          const distToTargetSq =
            (unit.targetPos.x - crime.suspectPos.x) ** 2 +
            (unit.targetPos.z - crime.suspectPos.z) ** 2;
          if (unit.repathTimer <= 0 && distToTargetSq > 14 * 14) {
            unit.repathTimer = 1.8;
            this.rerouteUnitTo(
              unit,
              crime.suspectPos.x,
              crime.suspectPos.y,
              crime.suspectPos.z,
            );
          }
          const distToSuspectSq =
            (unit.position.x - crime.suspectPos.x) ** 2 +
            (unit.position.z - crime.suspectPos.z) ** 2;
          if (distToSuspectSq < 17 * 17) {
            unit.state = 'on_scene';
            unit.speed = 0;
            unit.stateTimer = 0;
            this.deployCrewAroundVehicle(unit);
            continue;
          }
        } else if (unit.rescueEventId !== null) {
          const ev = this.mcfdDirector.getEventById(unit.rescueEventId);
          if (!ev || ev.stage === 'resolved') {
            unit.rescueEventId = null;
            this.beginUnitDeparture(unit);
            continue;
          }
          const dRescueSq =
            (unit.position.x - ev.x) ** 2 + (unit.position.z - ev.z) ** 2;
          if (dRescueSq < 15.5 * 15.5) {
            unit.state = 'on_scene';
            unit.speed = 0;
            unit.stateTimer = 0;
            this.deployCrewAroundVehicle(unit);
            continue;
          }
        }

        const arrived = this.updateVehicleMovement(unit, dt);
        if (arrived || unit.stateTimer > 36) {
          unit.state = 'on_scene';
          unit.speed = 0;
          unit.stateTimer = 0;
          this.deployCrewAroundVehicle(unit);
        }
      } else if (unit.state === 'on_scene') {
        if (unit.role === 'police') {
          if (unit.policeTask === 'npc_crime') {
            this.updatePoliceNpcCrime(unit, dt);
          } else {
            this.updatePoliceOnScene(unit, dt, playerPos, playerAlive);
          }
        } else if (unit.rescueEventId !== null) {
          this.updateMcfdRescueOnScene(unit, dt, cameraPos, activeFires);
        } else if (unit.role === 'firetruck') {
          this.updateFiretruckOnScene(unit, dt, cameraPos, activeFires);
        } else if (unit.role === 'ambulance') {
          this.updateAmbulanceOnScene(unit, dt, injuredCivilians);
        } else {
          if (unit.stateTimer > 2.5) this.beginUnitDeparture(unit);
        }
      } else if (unit.state === 'returning') {
        const arrived = this.updateVehicleMovement(unit, dt);

        // If tow truck is physically towing a breakdown sedan, pull it behind stinger!
        if (unit.towingEventId !== null) {
          this.mcfdDirector.advanceWorkForEvent(
            unit.towingEventId,
            dt,
            unit.position,
            unit.yaw,
            unit.model.length,
          );
        }

        if (unit.role === 'police' && (unit.bayIndex >= 0 || unit.carryingPrisonerId !== null)) {
          const distToJunctionSq =
            (unit.position.x - (-118.0)) ** 2 + (unit.position.z - 118.0) ** 2;
          if (arrived || distToJunctionSq < 12 * 12 || unit.stateTimer > 24) {
            const targetBayIdx = unit.bayIndex >= 0 ? unit.bayIndex : 0;
            const bay = MCPD_STATION_LAYOUT.garageBays[targetBayIdx];
            unit.state = 'entering_station';
            unit.stateTimer = 0;
            unit.stationWpIdx = 0;
            unit.stationWaypoints = [
              { x: -128.5, y: 0.08, z: 121.5 },
              { ...MCPD_STATION_LAYOUT.sallyPortNorthExit },
              { x: -135.8, y: 0.14, z: 141.0 },
              { x: bay.x, y: bay.y, z: bay.z },
            ];
            this.station.triggerGarageDoorOpenNear(-136.0, 134.0);
          }
        } else if (unit.stationId && unit.mcfdBayIndex >= 0) {
          const isS2 = unit.stationId === 's2';
          const stationCfg = isS2
            ? MCFD_STATION_LAYOUT.station2
            : MCFD_STATION_LAYOUT.station1;
          const join = stationCfg.streetJoin;
          const distToJoinSq =
            (unit.position.x - join.x) ** 2 + (unit.position.z - join.z) ** 2;
          if (arrived || distToJoinSq < 14 * 14 || unit.stateTimer > 32) {
            const bayIdx = Math.max(0, unit.mcfdBayIndex) % stationCfg.bays.length;
            const bay = stationCfg.bays[bayIdx];
            unit.state = 'entering_station';
            unit.stateTimer = 0;
            unit.stationWpIdx = 0;
            if (isS2) {
              unit.stationWaypoints = [
                { x: 472.0, y: 0.05, z: 190.0 },
                { x: 472.0, y: 0.05, z: 233.0 },
                { x: bay.x, y: 0.08, z: 233.0 },
                { x: bay.x, y: bay.y, z: bay.z },
              ];
              this.fireStation.triggerGarageDoorOpenNear(bay.x, 224.0);
            } else {
              unit.stationWaypoints = [
                { x: 148.5, y: 0.05, z: -224.0 },
                { x: 148.5, y: 0.05, z: -275.0 },
                { x: bay.x, y: 0.08, z: -275.0 },
                { x: bay.x, y: bay.y, z: bay.z },
              ];
              this.fireStation.triggerGarageDoorOpenNear(bay.x, -266.0);
            }
          }
        } else {
          const distToCamSq =
            (unit.position.x - cameraPos.x) ** 2 +
            (unit.position.z - cameraPos.z) ** 2;
          if (arrived || unit.stateTimer > 12 || distToCamSq > 175 * 175) {
            this.returnUnitToPool(unit);
            continue;
          }
        }
      } else if (unit.state === 'entering_station') {
        const arrivedInBay = this.updateStationDriveWaypoints(unit, dt, 9.0);
        if (unit.towingEventId !== null) {
          this.mcfdDirector.advanceWorkForEvent(
            unit.towingEventId,
            dt,
            unit.position,
            unit.yaw,
            unit.model.length,
          );
        }
        if (arrivedInBay) {
          if (unit.towingEventId !== null) {
            this.mcfdDirector.completeTowDelivery(unit.towingEventId);
            unit.towingEventId = null;
          }
          if (unit.carryingPrisonerId !== null) {
            unit.state = 'booking';
            unit.stateTimer = 0;
            this.deployCrewAroundVehicle(unit);
            const prisoner = this.crimeDirector.getCrimeById(unit.carryingPrisonerId);
            if (prisoner) {
              prisoner.suspectState = 'escorted_to_cell';
              prisoner.bookingStep = 'sally';
              prisoner.stateTimer = 0;
              prisoner.suspectPos.set(unit.position.x - 1.6, 0.22, unit.position.z);
              this.crimeDirector.allocateCellForCrime(prisoner);
            }
          } else if (unit.stationId && unit.mcfdBayIndex >= 0) {
            this.parkMcfdUnitInBay(unit);
          } else if (unit.bayIndex >= 0) {
            this.parkCruiserInBay(unit);
          } else {
            // Patrol unit just dropped off or returned -> resume patrol
            this.launchBackOutFromStationToPatrol(unit);
          }
        }
      } else if (unit.state === 'booking') {
        this.updatePrisonerBookingWalk(unit, dt);
      }

      // Sync seated prisoner inside rear cab of cruiser!
      if (unit.carryingPrisonerId !== null && unit.state !== 'booking') {
        const prisoner = this.crimeDirector.getCrimeById(unit.carryingPrisonerId);
        if (prisoner && prisoner.suspectState === 'in_cruiser') {
          _cabEuler.set(unit.pitch, unit.yaw, 0, 'YXZ');
          _cabQuat.setFromEuler(_cabEuler);
          _cabLocal.set(0, 0.16, -0.78);
          _cabWorld.copy(_cabLocal).applyQuaternion(_cabQuat).add(unit.position);
          prisoner.suspectPos.copy(_cabWorld);
          prisoner.suspectRig.root.position.copy(_cabWorld);
          prisoner.suspectRig.root.quaternion.copy(_cabQuat);
          prisoner.suspectRig.root.visible = unit.model.group.visible;
          prisoner.suspectRig.updatePose(dt, 'sit', 0, 0, 0);
        }
      }

      if (unit.sirenActive) {
        this.sirenEmittersScratch.push({
          role: unit.role === 'tow_rescue' ? 'firetruck' : unit.role,
          x: unit.position.x,
          y: unit.position.y,
          z: unit.position.z,
          sirenActive: true,
        });
      }

      // Sync crew seated inside cab vs deployed on foot
      const outlineDistSq =
        this.characterQuality === 'high'
          ? 24 * 24
          : this.characterQuality === 'medium'
            ? 16 * 16
            : -1;
      const unitDistSq =
        (unit.position.x - cameraPos.x) ** 2 + (unit.position.z - cameraPos.z) ** 2;
      _cabEuler.set(unit.pitch, unit.yaw, 0, 'YXZ');
      _cabQuat.setFromEuler(_cabEuler);

      for (let k = 0; k < unit.crew.length; k++) {
        const c = unit.crew[k];
        if (!c.deployed) {
          const showSeated = unit.model.group.visible && unitDistSq < 110 * 110;
          c.rig.root.visible = showSeated;
          if (showSeated) {
            const seatSpec = getVehicleSeatPoseLocal(
              unit.role,
              unit.model.width,
              unit.model.length,
              k === 0 ? 1 : -1,
            );
            _cabLocal.set(seatSpec.x, seatSpec.y, seatSpec.z);
            _cabWorld.copy(_cabLocal).applyQuaternion(_cabQuat).add(unit.position);
            c.rig.root.position.copy(_cabWorld);
            c.rig.root.quaternion.copy(_cabQuat);
            const lod: DetailLevel =
              unitDistSq < 26 * 26 ? 0 : unitDistSq < 58 * 58 ? 1 : 2;
            c.rig.setDetailLevel(lod);
            c.rig.setOutlinesActive(false);
            c.rig.updatePose(dt, seatSpec.pose, 0, 0, 0);
          }
          continue;
        }
        this.extraActorPositionsScratch.push(c.position);
        const dSq =
          (c.position.x - cameraPos.x) ** 2 + (c.position.z - cameraPos.z) ** 2;
        const lod: DetailLevel = dSq < 26 * 26 ? 0 : dSq < 58 * 58 ? 1 : 2;
        c.rig.setDetailLevel(lod);
        c.rig.setOutlinesActive(lod === 0 && dSq <= outlineDistSq);
      }
    }

    // Include suspects being escorted & MCFD citizens in station auto-door triggers
    const crimes = this.crimeDirector.getCrimes();
    for (let i = 0; i < crimes.length; i++) {
      if (crimes[i].suspectState === 'escorted_to_cell') {
        this.extraActorPositionsScratch.push(crimes[i].suspectPos);
      }
    }
    this.mcfdDirector.getActorPositions(this.extraActorPositionsScratch);

    // 5. Update MCPD Headquarters & MCFD Stations (doors, jail gates, dispatch screens, firefighter shifts)
    const liveStatus = this.buildLiveStatus();
    this.station.update(
      dt,
      playerPos,
      camera,
      dayFactor,
      liveStatus,
      this.extraActorPositionsScratch,
      this.extraVehiclePositionsScratch,
    );

    const mcfdStatus = this.buildMcfdLiveStatus();
    this.fireStation.update(
      dt,
      playerPos,
      camera,
      dayFactor,
      mcfdStatus,
      this.extraActorPositionsScratch,
      this.extraVehiclePositionsScratch,
    );

    // 6. Airborne units (MCPD interceptor on MCPD Rooftop + Aero Fire VTOL on MCFD Station 01 Rooftop!)
    this.updateAirborneUnits(
      dt,
      playerPos,
      playerAlive,
      cameraPos,
      activeFires,
      injuredCivilians,
      flashStep,
    );

    this.updateWaterParticles(dt);
    this.sound.updateEmergencySirens(
      cameraPos,
      this.sirenEmittersScratch,
      this.elapsed,
    );
  }

  private buildMcfdLiveStatus(): McfdLiveStatus {
    const engineLocations: {
      id: string;
      label: string;
      state: string;
      x: number;
      z: number;
    }[] = [];
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.role === 'firetruck' || u.role === 'tow_rescue' || u.role === 'ambulance') {
        engineLocations.push({
          id: u.id,
          label: u.model.label,
          state: u.state,
          x: u.position.x,
          z: u.position.z,
        });
      }
    }
    const rescueSummaries: { kind: string; label: string; x: number; z: number }[] = [];
    const evs = this.mcfdDirector.getActiveEvents();
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (e.stage !== 'resolved') {
        rescueSummaries.push({ kind: e.kind, label: e.title, x: e.x, z: e.z });
      }
    }
    return {
      activeFireEngines: this.countActiveRole('firetruck'),
      activeRescueTow: this.countActiveRole('tow_rescue'),
      activeAmbulances: this.countActiveRole('ambulance'),
      activeWorldRescues: rescueSummaries.length,
      rescuesCompleted: this.mcfdDirector.getRescuesCompleted(),
      firesExtinguished: this.firesExtinguished,
      s1AlarmActive: false,
      s2AlarmActive: false,
      engineLocations,
      rescueSummaries,
    };
  }

  private updateMcfdRescueOnScene(
    unit: EmergencyUnit,
    dt: number,
    cameraPos: THREE.Vector3,
    activeFires: readonly { id: number; x: number; y: number; z: number; radius: number }[],
  ): void {
    const ev =
      unit.rescueEventId !== null
        ? this.mcfdDirector.getEventById(unit.rescueEventId)
        : undefined;
    if (!ev || ev.stage === 'resolved') {
      unit.rescueEventId = null;
      unit.sirenActive = false;
      this.beginUnitDeparture(unit);
      return;
    }

    unit.sirenActive = ev.kind === 'fire_hazard';
    const status = this.mcfdDirector.advanceWorkForEvent(ev.id, dt);

    if (status === 'ready_to_tow') {
      // Hitched broken-down sedan onto Rescue Tow boom! Depart & tow to MCFD Station yard!
      this.sound.playGuardDeflect();
      unit.towingEventId = ev.id;
      unit.rescueEventId = null;
      for (const c of unit.crew) {
        c.deployed = false;
      }
      this.beginUnitDeparture(unit);
      return;
    }

    if (status === 'resolved') {
      unit.rescueEventId = null;
      unit.sirenActive = false;
      this.beginUnitDeparture(unit);
      return;
    }

    // Water turret & hose suppression for electrical fire hazard
    if (ev.kind === 'fire_hazard') {
      const fx = ev.x + 2.2;
      const fy = ev.y + 0.5;
      const fz = ev.z + 2.0;
      if (unit.model.waterTurret) {
        const worldAimYaw = Math.atan2(fx - unit.position.x, fz - unit.position.z);
        unit.model.waterTurret.rotation.y = shortestAngleDiff(unit.yaw, worldAimYaw);
      }
      unit.waterCooldown -= dt;
      if (unit.waterCooldown <= 0) {
        unit.waterCooldown = 0.09;
        this.spawnWaterSprayBurst(unit, fx, fy, fz);
        const camDist = Math.hypot(
          unit.position.x - cameraPos.x,
          unit.position.z - cameraPos.z,
        );
        this.sound.playWaterSprayHiss(camDist, unit.position);
      }
      const ex =
        this.callbacks.onApplyWaterSuppression?.(fx, fy, fz, 5.2, dt * 1.15) ?? 0;
      if (ex > 0) this.firesExtinguished += ex;
      void activeFires;
    }

    // Crew action choreography for each MCFD emergency type
    for (let i = 0; i < unit.crew.length; i++) {
      const c = unit.crew[i];
      if (!c.deployed) continue;

      let tx = ev.x + c.sideSign * 1.8;
      let tz = ev.z + (i === 0 ? 1.5 : -1.5);
      let climbY: number | null = null;
      let workPose: HumanoidPose = 'interact';

      if (ev.kind === 'cat_in_tree') {
        const sideAngle = ev.yaw + Math.PI * 0.5;
        const treeX = ev.x + Math.sin(sideAngle) * 7.8;
        const treeZ = ev.z + Math.cos(sideAngle) * 7.8;
        if (i === 0) {
          // Firefighter 1 climbs aluminum ladder up to cat branch and brings cat down!
          const ladderBaseX = treeX - 2.55;
          const ladderBaseZ = treeZ + 1.35;
          tx = ladderBaseX;
          tz = ladderBaseZ;
          const p = ev.workProgress;
          if (p > 0.22 && p < 0.78) {
            const climbNorm =
              p < 0.52 ? (p - 0.22) / 0.3 : 1 - (p - 0.52) / 0.26;
            climbY = ev.y + Math.max(0, Math.min(1, climbNorm)) * 3.8;
          }
        } else {
          // Firefighter 2 stabilizes ladder & speaks with citizen
          tx = treeX - 2.9;
          tz = treeZ + 2.2;
        }
      } else if (ev.kind === 'car_tow') {
        tx = ev.carPos.x + Math.sin(ev.carYaw) * 2.4 + c.sideSign * 0.9;
        tz = ev.carPos.z + Math.cos(ev.carYaw) * 2.4;
      } else if (ev.kind === 'road_blockage') {
        tx = ev.x + c.sideSign * 1.9;
        tz = ev.z + (i === 0 ? 2.1 : -2.1);
        workPose = Math.sin(this.elapsed * 4.5 + i) > 0 ? 'meleeStrike' : 'interact';
      } else {
        tx = ev.x + 2.2 + c.sideSign * 3.6;
        tz = ev.z + 2.0 + 3.4;
        workPose = 'combatAim';
      }

      if (climbY !== null) {
        c.position.set(tx, climbY, tz);
        c.velocity.set(0, 0, 0);
        c.rig.root.position.copy(c.position);
        c.rig.root.rotation.y = Math.atan2(ev.x - tx, ev.z - tz);
        c.rig.updatePose(dt, 'interact', 0, 0, 0);
      } else {
        const move = this.moveCrewToward(c, tx, tz, 1.15, 3.8, dt);
        const spd = Math.hypot(c.velocity.x, c.velocity.z);
        if (move.arrived) {
          const faceYaw = Math.atan2(ev.x - c.position.x, ev.z - c.position.z);
          c.yaw += shortestAngleDiff(c.yaw, faceYaw) * (1 - Math.exp(-8 * dt));
          c.rig.root.rotation.y = c.yaw;
        }
        c.rig.updatePose(
          dt,
          spd > 2.0 ? 'run' : spd > 0.2 ? 'walk' : workPose,
          spd,
          0,
          0,
        );
      }
    }
  }

  private launchBackOutFromStationToPatrol(unit: EmergencyUnit): void {
    unit.policeTask = 'none';
    unit.targetCrimeId = null;
    unit.carryingPrisonerId = null;
    unit.state = 'exiting_station';
    unit.sirenActive = false;
    unit.stateTimer = 0;
    const patrolWp = PATROL_LOOP_POINTS[unit.patrolSlot % PATROL_LOOP_POINTS.length];
    unit.afterExitTarget = { x: patrolWp.x, y: 0, z: patrolWp.z };
    unit.stationWaypoints = [
      { x: -135.8, y: 0.14, z: 138.0 },
      { ...MCPD_STATION_LAYOUT.sallyPortNorthExit },
      { x: -131.5, y: 0.05, z: 120.5 },
      { x: -118.0, y: 0.0, z: 118.0 },
    ];
    unit.stationWpIdx = 0;
    for (const c of unit.crew) {
      c.deployed = false;
    }
    this.station.triggerGarageDoorOpenNear(-136.0, 134.0);
  }

  private updatePoliceNpcCrime(unit: EmergencyUnit, dt: number): void {
    const crime =
      unit.targetCrimeId !== null
        ? this.crimeDirector.getCrimeById(unit.targetCrimeId)
        : undefined;

    if (!crime || crime.suspectState === 'imprisoned') {
      this.beginUnitDeparture(unit);
      return;
    }

    // If suspect fled > 29m away before arrest, re-embark cruiser and chase down roads!
    const distSuspectToCar = Math.hypot(
      crime.suspectPos.x - unit.position.x,
      crime.suspectPos.z - unit.position.z,
    );
    if (
      (crime.suspectState === 'fleeing' || crime.suspectState === 'resisting' || crime.suspectState === 'committing') &&
      distSuspectToCar > 29
    ) {
      for (const c of unit.crew) {
        c.deployed = false;
      }
      unit.state = 'enroute';
      unit.sirenActive = true;
      unit.repathTimer = 0.25;
      this.rerouteUnitTo(
        unit,
        crime.suspectPos.x,
        crime.suspectPos.y,
        crime.suspectPos.z,
      );
      return;
    }

    unit.sirenActive =
      crime.suspectState === 'committing' ||
      crime.suspectState === 'fleeing' ||
      crime.suspectState === 'resisting';

    if (crime.suspectState === 'subdued') {
      // Crew 0 walks to suspect to cuff/escort; Crew 1 stands guard near cruiser
      const lead = unit.crew[0];
      const cover = unit.crew[1];
      const toSus = this.moveCrewToward(
        lead,
        crime.suspectPos.x,
        crime.suspectPos.z,
        1.5,
        4.4,
        dt,
      );
      const leadSpd = Math.hypot(lead.velocity.x, lead.velocity.z);
      lead.rig.updatePose(dt, leadSpd > 1.8 ? 'run' : leadSpd > 0.2 ? 'walk' : 'interact', leadSpd, 0, 0);

      const coverSpd = Math.hypot(cover.velocity.x, cover.velocity.z);
      cover.rig.updatePose(dt, coverSpd > 0.2 ? 'walk' : 'combatAim', coverSpd, 0, 0);

      if (toSus.arrived) {
        crime.suspectState = 'escorted_to_car';
        crime.stateTimer = 0;
      }
      return;
    }

    if (crime.suspectState === 'escorted_to_car') {
      // Lead officer walks back to cruiser door while prisoner walks right behind them!
      const rearDoorX = unit.position.x - Math.cos(unit.yaw) * 1.45 - Math.sin(unit.yaw) * 0.5;
      const rearDoorZ = unit.position.z + Math.sin(unit.yaw) * 1.45 - Math.cos(unit.yaw) * 0.5;
      const lead = unit.crew[0];
      const cover = unit.crew[1];

      const offMove = this.moveCrewToward(lead, rearDoorX, rearDoorZ, 0.9, 2.7, dt);
      const leadSpd = Math.hypot(lead.velocity.x, lead.velocity.z);
      lead.rig.updatePose(dt, leadSpd > 0.2 ? 'walk' : 'idle', leadSpd, 0, 0);
      cover.rig.updatePose(dt, 'idle', 0, 0, 0);

      const suspDx = rearDoorX - crime.suspectPos.x;
      const suspDz = rearDoorZ - crime.suspectPos.z;
      const suspDist = Math.hypot(suspDx, suspDz);
      if (suspDist > 0.55) {
        const spd = 2.55;
        crime.suspectVel.set((suspDx / suspDist) * spd, -2, (suspDz / suspDist) * spd);
        crime.suspectPos.x += crime.suspectVel.x * dt;
        crime.suspectPos.z += crime.suspectVel.z * dt;
        this.collision.resolveCharacter(
          crime.suspectPos,
          crime.suspectVel,
          0.3,
          1.74,
          0.28,
          true,
          true,
        );
        crime.suspectYaw = Math.atan2(suspDx, suspDz);
        crime.suspectRig.root.position.copy(crime.suspectPos);
        crime.suspectRig.root.rotation.y = crime.suspectYaw;
      } else if (offMove.arrived || crime.stateTimer > 6.5) {
        // Load suspect into rear cruiser seat & transport straight back to MCPD Precinct 01!
        crime.suspectState = 'in_cruiser';
        crime.stateTimer = 0;
        crime.suspectVel.set(0, 0, 0);
        unit.carryingPrisonerId = crime.id;
        this.sound.playGuardDeflect();
        for (const c of unit.crew) {
          c.deployed = false;
        }
        unit.state = 'returning';
        unit.sirenActive = false;
        unit.maxSpeed = 17.5;
        unit.stateTimer = 0;
        this.rerouteUnitTo(unit, -118.0, 0, 118.0);
      }
      return;
    }

    // Active pursuit or armed standoff against suspect!
    const isArmedStandoff = crime.suspectState === 'resisting';
    for (let i = 0; i < unit.crew.length; i++) {
      const c = unit.crew[i];
      if (!c.deployed) continue;

      if (isArmedStandoff) {
        // Tactical standoff: flank +/- 0.5 rad at 10.5m and fire non-lethal stun bolts
        const angToOff = Math.atan2(
          c.position.x - crime.suspectPos.x,
          c.position.z - crime.suspectPos.z,
        );
        const targetAng = angToOff + c.sideSign * 0.48;
        const tx = crime.suspectPos.x + Math.sin(targetAng) * 10.5;
        const tz = crime.suspectPos.z + Math.cos(targetAng) * 10.5;
        const move = this.moveCrewToward(c, tx, tz, 1.8, 4.4, dt);
        const spd = Math.hypot(c.velocity.x, c.velocity.z);
        let pose: HumanoidPose = spd > 2.0 ? 'run' : spd > 0.2 ? 'walk' : 'combatAim';

        const distToSuspect = Math.hypot(
          crime.suspectPos.x - c.position.x,
          crime.suspectPos.z - c.position.z,
        );
        if (move.arrived || distToSuspect < 16) {
          const aimYaw = Math.atan2(
            crime.suspectPos.x - c.position.x,
            crime.suspectPos.z - c.position.z,
          );
          c.yaw += shortestAngleDiff(c.yaw, aimYaw) * (1 - Math.exp(-10 * dt));
          c.rig.root.rotation.y = c.yaw;
          pose = 'combatAim';

          c.fireCooldown -= dt;
          if (c.fireCooldown <= 0) {
            c.fireCooldown = 1.05 + Math.random() * 0.4;
            this.crimeDirector.fireStreetBolt(
              c.position.x,
              c.position.y + 1.38,
              c.position.z,
              crime.suspectPos.x,
              crime.suspectPos.y + 1.15,
              crime.suspectPos.z,
              true,
              crime.id,
            );
            if (distToSuspect < 44) {
              this.sound.playEnemyShot(true, c.position);
            }
          }
        }
        c.rig.updatePose(dt, pose, spd, 0, 0);
      } else {
        // Sprint pincer pursuit to corner & cuff unarmed / fleeing suspect!
        const leadDirX = crime.fleeDirX;
        const leadDirZ = crime.fleeDirZ;
        const tx =
          i === 0
            ? crime.suspectPos.x
            : crime.suspectPos.x + leadDirX * 3.8 + c.sideSign * 1.4;
        const tz =
          i === 0
            ? crime.suspectPos.z
            : crime.suspectPos.z + leadDirZ * 3.8 + c.sideSign * 1.4;

        const move = this.moveCrewToward(c, tx, tz, 1.3, 5.45, dt);
        const spd = Math.hypot(c.velocity.x, c.velocity.z);
        c.rig.updatePose(dt, spd > 2.2 ? 'run' : spd > 0.2 ? 'walk' : 'idle', spd, 0, 0);

        const actualDist = Math.hypot(
          crime.suspectPos.x - c.position.x,
          crime.suspectPos.z - c.position.z,
        );
        if (actualDist < 1.85 || move.dist < 1.55) {
          this.crimeDirector.subdueCrime(crime);
          this.sound.playGuardDeflect();
          break;
        }
      }
    }
  }

  private updatePrisonerBookingWalk(unit: EmergencyUnit, dt: number): void {
    const prisoner =
      unit.carryingPrisonerId !== null
        ? this.crimeDirector.getCrimeById(unit.carryingPrisonerId)
        : undefined;

    if (!prisoner || prisoner.suspectState === 'imprisoned') {
      unit.carryingPrisonerId = null;
      if (unit.bayIndex >= 0) {
        this.parkCruiserInBay(unit);
      } else {
        this.launchBackOutFromStationToPatrol(unit);
      }
      return;
    }

    const cellIdx = Math.max(0, prisoner.targetCellIndex);
    const cell = this.station.cells[cellIdx];
    const lead = unit.crew[0];
    const guard = unit.crew[1];

    // Second officer waits proudly inside the Sally Port beside the cruiser
    guard.rig.updatePose(dt, 'idle', 0, 0, 0);

    let destX: number = MCPD_STATION_LAYOUT.sallyPortDropoffWalk.x;
    let destZ: number = MCPD_STATION_LAYOUT.sallyPortDropoffWalk.z;

    if (prisoner.bookingStep === 'sally') {
      destX = -148.5;
      destZ = 158.0;
    } else if (prisoner.bookingStep === 'booking') {
      destX = MCPD_STATION_LAYOUT.bookingCounterSpot.x;
      destZ = MCPD_STATION_LAYOUT.bookingCounterSpot.z;
    } else if (prisoner.bookingStep === 'corridor') {
      destX = -187.0;
      destZ = cell ? cell.gateZ : 141.0;
      this.station.triggerCellGateOpen(cellIdx, 4.5);
    } else {
      destX = cell ? cell.centerX : -194.0;
      destZ = cell ? cell.centerZ : 142.5;
      this.station.triggerCellGateOpen(cellIdx, 4.0);
    }

    // Move escorting officer ahead to waypoint, prisoner walks right behind officer!
    const leadDestX =
      prisoner.bookingStep === 'cell' && cell ? cell.gateX + 1.5 : destX;
    const offMove = this.moveCrewToward(lead, leadDestX, destZ, 0.85, 2.35, dt);
    const offSpd = Math.hypot(lead.velocity.x, lead.velocity.z);
    lead.rig.updatePose(dt, offSpd > 0.2 ? 'walk' : 'idle', offSpd, 0, 0);

    const pDx = destX - prisoner.suspectPos.x;
    const pDz = destZ - prisoner.suspectPos.z;
    const pDist = Math.hypot(pDx, pDz);
    if (pDist > 0.45) {
      const spd = 2.15;
      prisoner.suspectVel.set((pDx / pDist) * spd, 0, (pDz / pDist) * spd);
      prisoner.suspectPos.x += prisoner.suspectVel.x * dt;
      prisoner.suspectPos.z += prisoner.suspectVel.z * dt;
      prisoner.suspectPos.y = MCPD_STATION_LAYOUT.groundY;
      prisoner.suspectYaw = Math.atan2(pDx, pDz);
    } else {
      prisoner.suspectVel.set(0, 0, 0);
    }
    prisoner.suspectRig.root.position.copy(prisoner.suspectPos);
    prisoner.suspectRig.root.rotation.y = prisoner.suspectYaw;

    // Advance booking stages cleanly
    if (pDist < 0.75 && offMove.arrived) {
      if (prisoner.bookingStep === 'sally') {
        prisoner.bookingStep = 'booking';
        prisoner.stateTimer = 0;
      } else if (prisoner.bookingStep === 'booking') {
        if (prisoner.stateTimer > 1.3) {
          prisoner.bookingStep = 'corridor';
          prisoner.stateTimer = 0;
          this.station.triggerCellGateOpen(cellIdx, 5.0);
        }
      } else if (prisoner.bookingStep === 'corridor') {
        prisoner.bookingStep = 'cell';
        prisoner.stateTimer = 0;
        this.station.triggerCellGateOpen(cellIdx, 4.5);
      } else {
        // Locked inside cell!
        this.crimeDirector.finalizePrisonerBooking(prisoner);
        unit.carryingPrisonerId = null;
        if (unit.bayIndex >= 0) {
          this.parkCruiserInBay(unit);
        } else {
          this.launchBackOutFromStationToPatrol(unit);
        }
      }
    }
  }

  private updateAirborneUnits(
    dt: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    cameraPos: THREE.Vector3,
    activeFires: readonly { id: number; x: number; y: number; z: number; radius: number }[],
    injuredCivilians: readonly { id: string; position: THREE.Vector3 }[],
    flashStep: boolean,
  ): void {
    let activeAirCount = 0;
    for (let i = 0; i < this.airUnits.length; i++) {
      const st = this.airUnits[i].state;
      if (st !== 'pooled' && st !== 'helipad_parked') activeAirCount++;
    }

    // Check if an armed NPC crime standoff warrants air support
    let armedCrime: ActiveCrimeIncident | null = null;
    const crimes = this.crimeDirector.getCrimes();
    for (let i = 0; i < crimes.length; i++) {
      if (crimes[i].suspectState === 'resisting') {
        armedCrime = crimes[i];
        break;
      }
    }

    for (let i = 0; i < this.airUnits.length; i++) {
      const au = this.airUnits[i];

      let desiredTargetX = 0;
      let desiredTargetY = 0;
      let desiredTargetZ = 0;
      let shouldDeploy = false;

      if (au.role === 'police') {
        if (this.wantedLevel >= 2 && playerAlive) {
          shouldDeploy = true;
          const orbAng = this.elapsed * 0.55 + au.orbitPhase;
          desiredTargetX = playerPos.x + Math.cos(orbAng) * 24;
          desiredTargetY = Math.max(playerPos.y + 18, 22);
          desiredTargetZ = playerPos.z + Math.sin(orbAng) * 24;
        } else if (armedCrime) {
          shouldDeploy = true;
          const orbAng = this.elapsed * 0.45 + au.orbitPhase;
          desiredTargetX = armedCrime.suspectPos.x + Math.cos(orbAng) * 18;
          desiredTargetY = armedCrime.suspectPos.y + 20;
          desiredTargetZ = armedCrime.suspectPos.z + Math.sin(orbAng) * 18;
        }
      } else if (au.role === 'firetruck' && activeFires.length > 0) {
        shouldDeploy = true;
        const f = activeFires[0];
        desiredTargetX = f.x + Math.cos(this.elapsed * 0.45 + au.orbitPhase) * 4.5;
        desiredTargetY = f.y + 14.0;
        desiredTargetZ = f.z + Math.sin(this.elapsed * 0.45 + au.orbitPhase) * 4.5;
      } else if (au.role === 'ambulance' && injuredCivilians.length > 0) {
        shouldDeploy = true;
        const inj = injuredCivilians[0].position;
        desiredTargetX = inj.x + 2.5;
        desiredTargetY = inj.y + 12.0;
        desiredTargetZ = inj.z - 2.5;
      }

      if (au.state === 'helipad_parked') {
        if (shouldDeploy && activeAirCount < this.maxAirUnits) {
          au.state = 'active';
          au.stateTimer = 0;
          au.actionCooldown = 0.8;
          au.targetPos.set(desiredTargetX, desiredTargetY, desiredTargetZ);
          au.sirenActive = true;
          activeAirCount++;
        } else {
          au.beaconRed.visible = false;
          au.beaconBlue.visible = false;
          continue;
        }
      }

      if (au.state === 'pooled') {
        if (shouldDeploy && activeAirCount < this.maxAirUnits) {
          au.state = 'active';
          au.stateTimer = 0;
          au.actionCooldown = 0.6;
          const spawnAng = Math.random() * Math.PI * 2;
          au.position.set(
            desiredTargetX + Math.cos(spawnAng) * 95,
            desiredTargetY + 26,
            desiredTargetZ + Math.sin(spawnAng) * 95,
          );
          au.targetPos.set(desiredTargetX, desiredTargetY, desiredTargetZ);
          au.group.visible = true;
          au.sirenActive = true;
          activeAirCount++;
        } else {
          continue;
        }
      }

      au.stateTimer += dt;

      if (!shouldDeploy || (activeAirCount > this.maxAirUnits && au.state === 'active' && i >= this.maxAirUnits)) {
        au.state = 'returning';
        au.sirenActive = false;
      }

      if (au.state === 'active') {
        // First climb clear of rooftop helipad if just launched!
        if (au.position.y < 16 && au.stateTimer < 1.8) {
          desiredTargetX = au.position.x;
          desiredTargetY = 24;
          desiredTargetZ = au.position.z;
        }
        au.targetPos.set(desiredTargetX, desiredTargetY, desiredTargetZ);
        const dx = au.targetPos.x - au.position.x;
        const dy = au.targetPos.y - au.position.y;
        const dz = au.targetPos.z - au.position.z;
        const dist = Math.hypot(dx, dy, dz);
        const cruiseSpeed = dist > 18 ? 34 : dist > 5 ? 16 : 6;
        au.speed = THREE.MathUtils.lerp(au.speed, cruiseSpeed, 1 - Math.exp(-3.5 * dt));

        if (dist > 0.4) {
          const step = Math.min(dist, au.speed * dt) / dist;
          au.position.x += dx * step;
          au.position.y += dy * step;
          au.position.z += dz * step;
          const desiredYaw = Math.atan2(dx, dz);
          au.yaw += shortestAngleDiff(au.yaw, desiredYaw) * (1 - Math.exp(-4.5 * dt));
        }

        au.actionCooldown -= dt;
        if (dist < 28 && au.actionCooldown <= 0) {
          if (au.role === 'police' && this.wantedLevel >= 3 && playerAlive) {
            au.actionCooldown = 1.9;
            _tmpOrigin.copy(au.position);
            _tmpOrigin.y -= 0.7;
            _tmpShotDir
              .set(
                playerPos.x - _tmpOrigin.x,
                playerPos.y + 1.0 - _tmpOrigin.y,
                playerPos.z - _tmpOrigin.z,
              )
              .normalize();
            this.callbacks.onFireOfficerShot?.(
              _tmpOrigin,
              _tmpShotDir,
              36,
              6.5,
              true,
              au.id,
            );
          } else if (au.role === 'firetruck' && activeFires.length > 0) {
            au.actionCooldown = 0.14;
            const f = activeFires[0];
            this.spawnWaterSprayBurst(
              {
                position: au.position,
                model: {},
              } as unknown as EmergencyUnit,
              f.x,
              f.y,
              f.z,
            );
            const ex =
              this.callbacks.onApplyWaterSuppression?.(
                f.x,
                f.y,
                f.z,
                4.2 + f.radius,
                dt * 1.1,
              ) ?? 0;
            if (ex > 0) this.firesExtinguished += ex;
          } else if (au.role === 'ambulance' && injuredCivilians.length > 0) {
            au.actionCooldown = 2.0;
            const inj = injuredCivilians[0].position;
            const tr = this.callbacks.onTreatInjuredNear?.(inj.x, inj.y, inj.z, 6.0) ?? 0;
            if (tr > 0) this.civiliansTreated += tr;
          }
        }
      } else {
        // Returning: Police Air Interceptor & MCFD Aero Fire VTOL land cleanly back on their Rooftop Helipads!
        if (au.role === 'police' || au.role === 'firetruck') {
          const pad =
            au.role === 'police'
              ? MCPD_STATION_LAYOUT.helipad
              : MCFD_STATION_LAYOUT.station1.helipad;
          const horizDist = Math.hypot(pad.x - au.position.x, pad.z - au.position.z);
          const targetAlt = horizDist > 12 ? 25.0 : pad.y + 0.55;
          const dx = pad.x - au.position.x;
          const dy = targetAlt - au.position.y;
          const dz = pad.z - au.position.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < 0.7 && horizDist < 2.2) {
            au.state = 'helipad_parked';
            au.position.set(pad.x, pad.y + 0.55, pad.z);
            au.yaw = au.role === 'police' ? Math.PI : 0;
            au.speed = 0;
            au.sirenActive = false;
            au.group.position.copy(au.position);
            au.group.rotation.set(0, au.yaw, 0);
            au.beaconRed.visible = false;
            au.beaconBlue.visible = false;
            continue;
          }
          const spd = horizDist > 16 ? 28 : 9;
          const step = Math.min(d, spd * dt) / Math.max(0.1, d);
          au.position.x += dx * step;
          au.position.y += dy * step;
          au.position.z += dz * step;
          if (horizDist > 1.5) {
            const desiredYaw = Math.atan2(dx, dz);
            au.yaw += shortestAngleDiff(au.yaw, desiredYaw) * (1 - Math.exp(-4.0 * dt));
          }
        } else {
          au.position.x += Math.sin(au.yaw) * 32 * dt;
          au.position.y += 14 * dt;
          au.position.z += Math.cos(au.yaw) * 32 * dt;
          const dCamSq =
            (au.position.x - cameraPos.x) ** 2 + (au.position.z - cameraPos.z) ** 2;
          if (au.position.y > 95 || dCamSq > 220 * 220) {
            au.state = 'pooled';
            au.group.visible = false;
            au.sirenActive = false;
            continue;
          }
        }
      }

      au.beaconRed.visible = au.state === 'active' && flashStep;
      au.beaconBlue.visible = au.state === 'active' && !flashStep;
      au.thrusterRing.rotation.z += dt * 8.0;
      au.group.position.copy(au.position);
      au.group.rotation.set(
        au.state === 'active' ? 0.08 : 0,
        au.yaw,
        au.state === 'active' ? Math.sin(this.elapsed * 1.6 + au.orbitPhase) * 0.06 : 0,
        'YXZ',
      );

      if (au.sirenActive) {
        this.sirenEmittersScratch.push({
          role: au.role === 'tow_rescue' ? 'firetruck' : au.role,
          x: au.position.x,
          y: au.position.y,
          z: au.position.z,
          sirenActive: true,
        });
      }
    }
  }

  private updatePoliceOnScene(
    unit: EmergencyUnit,
    dt: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
  ): void {
    if (this.wantedLevel === 0) {
      unit.sirenActive = false;
      if (unit.stateTimer > 3.5) {
        this.beginUnitDeparture(unit);
      }
      return;
    }

    const distToPlayer = Math.hypot(
      playerPos.x - unit.position.x,
      playerPos.z - unit.position.z,
    );

    if (distToPlayer > 38) {
      for (const c of unit.crew) {
        c.deployed = false;
      }
      unit.state = 'enroute';
      unit.sirenActive = true;
      unit.repathTimer = 0.2;
      this.rerouteUnitTo(unit, playerPos.x, playerPos.y, playerPos.z);
      return;
    }

    unit.sirenActive = distToPlayer < 45;

    for (let i = 0; i < unit.crew.length; i++) {
      const c = unit.crew[i];
      if (!c.deployed) continue;

      const flankAngle = c.sideSign * 0.42;
      const dx = unit.position.x - playerPos.x;
      const dz = unit.position.z - playerPos.z;
      const baseAngle = Math.atan2(dx, dz) + flankAngle;
      const standoffX = playerPos.x + Math.sin(baseAngle) * 13.5;
      const standoffZ = playerPos.z + Math.cos(baseAngle) * 13.5;

      const move = this.moveCrewToward(c, standoffX, standoffZ, 1.4, 4.4, dt);
      const speed = Math.hypot(c.velocity.x, c.velocity.z);
      let pose: HumanoidPose = speed > 2.2 ? 'run' : speed > 0.2 ? 'walk' : 'combatAim';

      const distOfficerToPlayer = Math.hypot(
        playerPos.x - c.position.x,
        playerPos.z - c.position.z,
      );

      if (move.arrived || distOfficerToPlayer <= 20) {
        const aimYaw = Math.atan2(
          playerPos.x - c.position.x,
          playerPos.z - c.position.z,
        );
        c.yaw += shortestAngleDiff(c.yaw, aimYaw) * (1 - Math.exp(-10 * dt));
        c.rig.root.rotation.y = c.yaw;
        pose = 'combatAim';

        c.fireCooldown -= dt;
        if (
          c.fireCooldown <= 0 &&
          playerAlive &&
          this.wantedLevel >= 1 &&
          distOfficerToPlayer <= 34
        ) {
          c.fireCooldown = Math.max(0.85, 1.85 - this.wantedLevel * 0.22);
          _tmpOrigin.set(c.position.x, c.position.y + 1.38, c.position.z);
          _tmpShotDir
            .set(
              playerPos.x - _tmpOrigin.x,
              playerPos.y + 1.05 - _tmpOrigin.y,
              playerPos.z - _tmpOrigin.z,
            )
            .normalize();
          const boltDamage = 5 + this.wantedLevel * 1.5;
          this.callbacks.onFireOfficerShot?.(
            _tmpOrigin,
            _tmpShotDir,
            34,
            boltDamage,
            this.wantedLevel >= 3,
            `${unit.id}-off-${i}`,
          );
        }
      }

      c.rig.updatePose(dt, pose, speed, 0, 0);
    }
  }

  private updateFiretruckOnScene(
    unit: EmergencyUnit,
    dt: number,
    cameraPos: THREE.Vector3,
    activeFires: readonly { id: number; x: number; y: number; z: number; radius: number }[],
  ): void {
    let nearestFire: { id: number; x: number; y: number; z: number; radius: number } | null = null;
    let bestDistSq = 48 * 48;
    for (let f = 0; f < activeFires.length; f++) {
      const fire = activeFires[f];
      const dSq = (fire.x - unit.position.x) ** 2 + (fire.z - unit.position.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearestFire = fire;
      }
    }

    if (!nearestFire) {
      unit.sirenActive = false;
      if (unit.stateTimer > 3.2) {
        this.beginUnitDeparture(unit);
      }
      return;
    }

    unit.stateTimer = 0;
    unit.targetPos.set(nearestFire.x, nearestFire.y, nearestFire.z);

    if (bestDistSq > 26 * 26) {
      for (const c of unit.crew) {
        c.deployed = false;
      }
      unit.state = 'enroute';
      this.rerouteUnitTo(unit, nearestFire.x, nearestFire.y, nearestFire.z);
      return;
    }

    if (unit.model.waterTurret) {
      const worldAimYaw = Math.atan2(
        nearestFire.x - unit.position.x,
        nearestFire.z - unit.position.z,
      );
      unit.model.waterTurret.rotation.y = shortestAngleDiff(unit.yaw, worldAimYaw);
    }

    unit.waterCooldown -= dt;
    if (unit.waterCooldown <= 0) {
      unit.waterCooldown = 0.085;
      this.spawnWaterSprayBurst(
        unit,
        nearestFire.x,
        nearestFire.y,
        nearestFire.z,
      );
      const camDist = Math.hypot(
        unit.position.x - cameraPos.x,
        unit.position.z - cameraPos.z,
      );
      this.sound.playWaterSprayHiss(camDist, unit.position);
    }

    const extinguished =
      this.callbacks.onApplyWaterSuppression?.(
        nearestFire.x,
        nearestFire.y,
        nearestFire.z,
        3.6 + nearestFire.radius,
        dt * 1.15,
      ) ?? 0;
    if (extinguished > 0) {
      this.firesExtinguished += extinguished;
    }

    for (let i = 0; i < unit.crew.length; i++) {
      const c = unit.crew[i];
      if (!c.deployed) continue;
      const angleToTruck = Math.atan2(
        unit.position.x - nearestFire.x,
        unit.position.z - nearestFire.z,
      );
      const standYaw = angleToTruck + c.sideSign * 0.45;
      const sx = nearestFire.x + Math.sin(standYaw) * 6.5;
      const sz = nearestFire.z + Math.cos(standYaw) * 6.5;

      const move = this.moveCrewToward(c, sx, sz, 1.2, 3.8, dt);
      const spd = Math.hypot(c.velocity.x, c.velocity.z);
      if (move.arrived) {
        const faceFireYaw = Math.atan2(
          nearestFire.x - c.position.x,
          nearestFire.z - c.position.z,
        );
        c.yaw += shortestAngleDiff(c.yaw, faceFireYaw) * (1 - Math.exp(-8 * dt));
        c.rig.root.rotation.y = c.yaw;
      }
      c.rig.updatePose(
        dt,
        spd > 2.0 ? 'run' : spd > 0.2 ? 'walk' : 'combatAim',
        spd,
        0,
        0,
      );
    }
  }

  private updateAmbulanceOnScene(
    unit: EmergencyUnit,
    dt: number,
    injuredCivilians: readonly { id: string; position: THREE.Vector3 }[],
  ): void {
    let nearestInj: THREE.Vector3 | null = null;
    let bestDistSq = 55 * 55;

    for (let i = 0; i < injuredCivilians.length; i++) {
      const pos = injuredCivilians[i].position;
      const dSq = (pos.x - unit.position.x) ** 2 + (pos.z - unit.position.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearestInj = pos;
      }
    }

    if (!nearestInj) {
      unit.sirenActive = false;
      if (unit.stateTimer > 2.8) {
        this.beginUnitDeparture(unit);
      }
      return;
    }

    unit.stateTimer = 0;
    unit.sirenActive = false;

    for (let i = 0; i < unit.crew.length; i++) {
      const c = unit.crew[i];
      if (!c.deployed) continue;
      const tx = nearestInj.x + c.sideSign * 1.1;
      const tz = nearestInj.z + (i === 0 ? 0.5 : -0.5);
      const move = this.moveCrewToward(c, tx, tz, 1.4, 3.6, dt);
      const spd = Math.hypot(c.velocity.x, c.velocity.z);
      let pose: HumanoidPose = spd > 2.0 ? 'run' : spd > 0.2 ? 'walk' : 'interact';

      if (move.arrived) {
        c.workTimer += dt;
        pose = 'interact';
        if (c.workTimer >= 1.65) {
          const treated =
            this.callbacks.onTreatInjuredNear?.(
              nearestInj.x,
              nearestInj.y,
              nearestInj.z,
              4.5,
            ) ?? 0;
          if (treated > 0) {
            this.civiliansTreated += treated;
          }
          c.workTimer = 0;
        }
      }
      c.rig.updatePose(dt, pose, spd, 0, 0);
    }
  }

  public getVehicleObstacles(): readonly {
    id: string;
    position: THREE.Vector3;
    speed: number;
    width: number;
  }[] {
    this.obstaclesScratch.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state === 'pooled') continue;
      this.obstaclesScratch.push({
        id: u.id,
        position: u.position,
        speed: u.speed,
        width: u.model.width,
      });
    }
    return this.obstaclesScratch;
  }

  public getMapMarkers(): readonly {
    id: string;
    kind:
      | 'police'
      | 'firetruck'
      | 'ambulance'
      | 'crime'
      | 'mcpd'
      | 'tow_rescue'
      | 'mcfd'
      | 'rescue';
    x: number;
    z: number;
    yaw: number;
    label: string;
  }[] {
    this.mapMarkersScratch.length = 0;

    // MCPD Precinct 01 HQ + MCFD Fire Stations
    this.mapMarkersScratch.push(
      {
        id: 'mcpd-hq-marker',
        kind: 'mcpd',
        x: MCPD_STATION_LAYOUT.centerX,
        z: MCPD_STATION_LAYOUT.centerZ,
        yaw: 0,
        label: 'MCPD Precinct 01 HQ',
      },
      {
        id: 'mcfd-hq-marker',
        kind: 'mcfd',
        x: MCFD_STATION_LAYOUT.station1.centerX,
        z: MCFD_STATION_LAYOUT.station1.centerZ,
        yaw: 0,
        label: 'MCFD Headquarters · Station 01',
      },
      {
        id: 'mcfd-s2-marker',
        kind: 'mcfd',
        x: MCFD_STATION_LAYOUT.station2.centerX,
        z: MCFD_STATION_LAYOUT.station2.centerZ,
        yaw: 0,
        label: 'MCFD Station 02 · Eastside',
      },
    );

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state === 'pooled' || u.state === 'station_parked') continue;
      this.mapMarkersScratch.push({
        id: u.id,
        kind: u.role,
        x: u.position.x,
        z: u.position.z,
        yaw: u.yaw,
        label: u.model.label,
      });
    }
    for (let i = 0; i < this.airUnits.length; i++) {
      const au = this.airUnits[i];
      if (au.state === 'pooled' || au.state === 'helipad_parked') continue;
      this.mapMarkersScratch.push({
        id: au.id,
        kind: au.role,
        x: au.position.x,
        z: au.position.z,
        yaw: au.yaw,
        label: au.label,
      });
    }

    const crimes = this.crimeDirector.getCrimes();
    for (let i = 0; i < crimes.length; i++) {
      const cr = crimes[i];
      if (
        cr.suspectState === 'committing' ||
        cr.suspectState === 'fleeing' ||
        cr.suspectState === 'resisting'
      ) {
        this.mapMarkersScratch.push({
          id: `crime-${cr.id}`,
          kind: 'crime',
          x: cr.suspectPos.x,
          z: cr.suspectPos.z,
          yaw: 0,
          label: `911 · ${cr.chargeLabel}`,
        });
      }
    }

    const rescues = this.mcfdDirector.getActiveEvents();
    for (let i = 0; i < rescues.length; i++) {
      const rv = rescues[i];
      if (rv.stage === 'resolved') continue;
      this.mapMarkersScratch.push({
        id: `mcfd-rescue-${rv.id}`,
        kind: 'rescue',
        x: rv.kind === 'car_tow' ? rv.carPos.x : rv.x,
        z: rv.kind === 'car_tow' ? rv.carPos.z : rv.z,
        yaw: 0,
        label: `MCFD · ${rv.title}`,
      });
    }

    return this.mapMarkersScratch;
  }

  public getTelemetry(): EmergencyTelemetry {
    const activePolice = this.countActiveRole('police');
    const activeFireTrucks =
      this.countActiveRole('firetruck') + this.countActiveRole('tow_rescue');
    const activeAmbulances = this.countActiveRole('ambulance');
    const activeStreetCrimes = this.crimeDirector.getActiveStreetCrimesCount();
    const activeMcfdRescues = this.mcfdDirector.getActiveRescueCount();

    let alertLabel = 'Patrols Active · Clear';
    if (this.wantedLevel >= 4) alertLabel = 'City Lockdown';
    else if (this.wantedLevel === 3) alertLabel = 'Tactical Intercept';
    else if (this.wantedLevel === 2) alertLabel = 'Police Pursuit';
    else if (this.wantedLevel === 1) alertLabel = 'Police Dispatched';
    else if (activeStreetCrimes > 0) alertLabel = 'MCPD Responding to 911 Call';
    else if (activeFireTrucks > 0 || activeAmbulances > 0 || activeMcfdRescues > 0) {
      alertLabel = 'MCFD & EMS Responding';
    }

    return {
      wantedLevel: this.wantedLevel,
      wantedProgress: Number((this.wantedHeat / 100).toFixed(2)),
      alertLabel,
      activePolice,
      activeFireTrucks,
      activeAmbulances,
      activeIncidents:
        this.incidents.length + activeStreetCrimes + activeMcfdRescues,
      firesExtinguished: this.firesExtinguished,
      civiliansTreated: this.civiliansTreated,
    };
  }

  public dispose(): void {
    this.station.dispose();
    this.crimeDirector.dispose();
    this.fireStation.dispose();
    this.mcfdDirector.dispose();
    for (const u of this.units) {
      for (const c of u.crew) {
        c.rig.dispose();
      }
      this.collision.setBoxEnabled(u.colliderId, false);
    }
    this.units.length = 0;
    if (this.ownsAssetPool) {
      this.characterPool.dispose();
    }
    this.waterGeo.dispose();
    this.waterMat.dispose();
    for (const g of this.trackedGeos) g.dispose();
    for (const m of this.trackedMats) m.dispose();
  }
}
