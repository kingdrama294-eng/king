import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  generateNpcAppearance,
  HumanoidAppearance,
} from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import {
  DetailLevel,
  ErrandPropKind,
  HumanoidPose,
  HumanoidRig,
} from '../npc/HumanoidRig';
import { SampledRoadEdge } from '../world/RoadGraph';
import {
  getVehicleSeatPoseLocal,
  VehicleModelKind,
} from '../world/VehicleModels';

export type TrafficErrandKind = 'buy' | 'gist' | 'visit';

export type TrafficDriverState =
  | 'driving'
  | 'pulling_over'
  | 'parked_exiting'
  | 'walking_to_errand'
  | 'doing_errand'
  | 'returning_to_car'
  | 'entering_car'
  | 'pulling_out'
  | 'fleeing';

export interface TrafficDriverVehicleView {
  id: string;
  active: boolean;
  detachedForTk: boolean;
  kind: VehicleModelKind;
  edgeId: string;
  direction: 1 | -1;
  laneIndex: number;
  distanceS: number;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  speed: number;
  maxSpeed: number;
  width: number;
  length: number;
  isBurning: boolean;
  isWrecked: boolean;
  curbOffset: number;
  isParked: boolean;
}

interface CityShopPoi {
  x: number;
  y: number;
  z: number;
  errand: TrafficErrandKind;
  prop: ErrandPropKind;
  doorX?: number;
  doorZ?: number;
  walkInside?: boolean;
  faceYaw?: number;
}

// Enterable shops + landmark cafes/kiosks across Meridian City
const CITY_ERRAND_POIS: readonly CityShopPoi[] = [
  { x: 42, y: 0.16, z: -161.4, doorX: 42, doorZ: -141.6, walkInside: true, faceYaw: Math.PI, errand: 'buy', prop: 'bag' }, // Meridian Grand Mall
  { x: -54, y: 0.16, z: -151.2, doorX: -54, doorZ: -139.6, walkInside: true, faceYaw: Math.PI, errand: 'buy', prop: 'cup' }, // Redline Bistro
  { x: -55, y: 0.16, z: 151.2, doorX: -55, doorZ: 139.6, walkInside: true, faceYaw: 0, errand: 'buy', prop: 'cup' }, // Emerald Roastery
  { x: -24, y: 0.16, z: -150.7, doorX: -24, doorZ: -140.1, walkInside: true, faceYaw: Math.PI, errand: 'buy', prop: 'bag' }, // Apex Outfitters
  { x: -175.0, y: 0.16, z: -18, doorX: -164.1, doorZ: -18, walkInside: true, faceYaw: -Math.PI * 0.5, errand: 'buy', prop: 'parcel' }, // Volt & Circuit Tech
  { x: 161.2, y: 0.16, z: 92, doorX: 149.6, doorZ: 92, walkInside: true, faceYaw: Math.PI * 0.5, errand: 'buy', prop: 'bag' }, // Eastbrook Med-Mart
  { x: -480, y: 0.96, z: 466.3, doorX: -480, doorZ: 478.4, walkInside: true, faceYaw: Math.PI, errand: 'buy', prop: 'cup' }, // Sapphire Coast Bistro
  { x: -523.1, y: 0.16, z: -24, doorX: -532.9, doorZ: -24, walkInside: true, faceYaw: Math.PI * 0.5, errand: 'buy', prop: 'bag' }, // Oakridge General
  { x: 28, y: 0, z: -140, errand: 'buy', prop: 'bag' }, // Mall Kiosk
  { x: 134, y: 0, z: 54, errand: 'buy', prop: 'cup' }, // Terminal Kiosk
  { x: -1140, y: 0, z: -28, errand: 'buy', prop: 'bag' }, // West Galleria Mall
  { x: -1380, y: 0, z: 26, errand: 'buy', prop: 'parcel' }, // Mercer Street Market
];

interface DriverSlot {
  vehicleId: string;
  kind: VehicleModelKind;
  rig: HumanoidRig;
  state: TrafficDriverState;
  errand: TrafficErrandKind;
  errandProp: ErrandPropKind;
  nextParkTimer: number;
  stateTimer: number;
  targetCurbOffset: number;
  insideBuilding: boolean;
  walkThroughDoor: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  facingYaw: number;
  prevYaw: number;
  walkSpeed: number;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  doorPos: THREE.Vector3;
  errandPos: THREE.Vector3;
  errandFaceYaw: number;
  friendIdx: number;
  lodAnimAccum: number;
  isGrounded: boolean;
  fleeDir: THREE.Vector3;
}

interface FriendSlot {
  rig: HumanoidRig;
  inUse: boolean;
  ownerVehicleId: string | null;
  position: THREE.Vector3;
  facingYaw: number;
  pose: HumanoidPose;
  lingeringTimer: number;
  lodAnimAccum: number;
}

const MAX_FRIENDS = 6;
const DRIVER_RADIUS = 0.28;
const DRIVER_HEIGHT = 1.72;
const _localSeat = new THREE.Vector3();
const _worldSeat = new THREE.Vector3();
const _carQuat = new THREE.Quaternion();
const _carEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _rightVec = new THREE.Vector3();
const _fwdVec = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere(new THREE.Vector3(), 1.5);

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function buildDriverAppearance(
  index: number,
  kind: VehicleModelKind,
): HumanoidAppearance {
  const base = generateNpcAppearance(`traffic-driver-${index}-${kind}`, {
    role: 'commuter',
  });
  if (kind === 'bus') {
    return {
      ...base,
      clothingCategory: 'office',
      shirtColor: 0xe0f2fe,
      jacketColor: 0x0369a1,
      pantsColor: 0x0f172a,
      accentColor: 0x0284c7,
      hasTieOrNeckline: true,
      hasOuterLayer: true,
      accessories: ['watch', 'cap'],
    };
  }
  if (kind === 'police') {
    return {
      ...base,
      clothingCategory: 'office',
      shirtColor: 0x1e3a8a,
      jacketColor: 0x0f172a,
      pantsColor: 0x0f172a,
      accentColor: 0x38bdf8,
      hasTieOrNeckline: true,
      hasOuterLayer: true,
      accessories: ['cap', 'sunglasses'],
    };
  }
  if (kind === 'ambulance') {
    return {
      ...base,
      clothingCategory: 'office',
      shirtColor: 0xf8fafc,
      jacketColor: 0xdc2626,
      pantsColor: 0x1e293b,
      hasOuterLayer: true,
      accessories: ['watch'],
    };
  }
  return base;
}

export class TrafficDriverController {
  public readonly root = new THREE.Group();
  private readonly assetPool: CharacterAssetPool;
  private readonly ownsAssetPool: boolean;
  private readonly slots = new Map<string, DriverSlot>();
  private readonly friends: FriendSlot[] = [];
  private readonly walkingPositions: THREE.Vector3[] = [];
  private frameCounter = 0;
  private onDoorApproach?: (x: number, z: number) => void;

  public setDoorApproachCallback(cb: (x: number, z: number) => void): void {
    this.onDoorApproach = cb;
  }

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixTrafficDrivers';
    scene.add(this.root);
    this.ownsAssetPool = !sharedAssetPool;
    this.assetPool = sharedAssetPool ?? new CharacterAssetPool();

    for (let i = 0; i < MAX_FRIENDS; i++) {
      const appearance = generateNpcAppearance(`traffic-friend-${i}`, {
        role: 'talker',
      });
      const rig = new HumanoidRig(this.assetPool, appearance, false);
      rig.root.visible = false;
      rig.setCharacterQuality('medium');
      rig.setOutlinesActive(false);
      rig.setShadowCasting(false);
      this.root.add(rig.root);
      this.friends.push({
        rig,
        inUse: false,
        ownerVehicleId: null,
        position: new THREE.Vector3(0, -100, 0),
        facingYaw: 0,
        pose: 'talk',
        lingeringTimer: 0,
        lodAnimAccum: 0,
      });
    }
  }

  public registerVehicle(index: number, vehicle: TrafficDriverVehicleView): void {
    const appearance = buildDriverAppearance(index, vehicle.kind);
    const rig = new HumanoidRig(this.assetPool, appearance, false);
    rig.root.visible = false;
    rig.setCharacterQuality('medium');
    rig.setOutlinesActive(false);
    rig.setShadowCasting(false);
    this.root.add(rig.root);

    this.slots.set(vehicle.id, {
      vehicleId: vehicle.id,
      kind: vehicle.kind,
      rig,
      state: 'driving',
      errand: 'buy',
      errandProp: 'none',
      nextParkTimer: 4.5 + (index % 6) * 3.8,
      stateTimer: 0,
      targetCurbOffset: 0,
      insideBuilding: false,
      walkThroughDoor: false,
      position: new THREE.Vector3(0, -100, 0),
      velocity: new THREE.Vector3(),
      facingYaw: 0,
      prevYaw: 0,
      walkSpeed: 1.48 + (index % 4) * 0.12,
      waypoints: [
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ],
      waypointIndex: 0,
      doorPos: new THREE.Vector3(),
      errandPos: new THREE.Vector3(),
      errandFaceYaw: 0,
      friendIdx: -1,
      lodAnimAccum: 0,
      isGrounded: true,
      fleeDir: new THREE.Vector3(1, 0, 0),
    });
  }

  public onVehicleReset(vehicle: TrafficDriverVehicleView, indexHint: number): void {
    const slot = this.slots.get(vehicle.id);
    if (!slot) return;
    this.releaseFriend(slot);
    slot.state = 'driving';
    slot.insideBuilding = false;
    slot.walkThroughDoor = false;
    slot.nextParkTimer = 5.5 + ((indexHint * 3.7) % 16);
    slot.stateTimer = 0;
    slot.targetCurbOffset = 0;
    slot.rig.setHeldErrandProp('none');
    slot.rig.root.visible = false;
    vehicle.curbOffset = 0;
    vehicle.isParked = false;
  }

  public onVehicleClaimed(vehicle: TrafficDriverVehicleView): void {
    const slot = this.slots.get(vehicle.id);
    if (!slot) return;

    if (slot.state === 'driving' || slot.state === 'pulling_over' || slot.state === 'pulling_out') {
      // Driver pops out startled onto the street side when player takes the vehicle
      this.computeDoorAndCurbPoints(vehicle, slot);
      slot.position.copy(slot.doorPos);
      slot.facingYaw = vehicle.yaw + Math.PI * 0.5;
      slot.prevYaw = slot.facingYaw;
      slot.rig.setHeldErrandProp('none');
      slot.state = 'fleeing';
      slot.stateTimer = 7.0;
      slot.insideBuilding = false;
      slot.fleeDir.set(Math.cos(vehicle.yaw), 0, -Math.sin(vehicle.yaw)).normalize();
      vehicle.curbOffset = 0;
      vehicle.isParked = false;
    } else if (
      slot.state === 'parked_exiting' ||
      slot.state === 'walking_to_errand' ||
      slot.state === 'doing_errand' ||
      slot.state === 'returning_to_car' ||
      slot.state === 'entering_car'
    ) {
      this.releaseFriend(slot);
      slot.state = 'fleeing';
      slot.stateTimer = 6.5;
      slot.insideBuilding = false;
      slot.fleeDir
        .subVectors(slot.position, vehicle.position)
        .setY(0)
        .normalize();
      if (slot.fleeDir.lengthSq() < 0.01) slot.fleeDir.set(1, 0, 0);
    }
  }

  public onVehicleDisrupted(vehicle: TrafficDriverVehicleView): void {
    const slot = this.slots.get(vehicle.id);
    if (!slot) return;
    if (
      slot.state === 'walking_to_errand' ||
      slot.state === 'doing_errand' ||
      slot.state === 'returning_to_car' ||
      slot.state === 'parked_exiting' ||
      slot.state === 'entering_car'
    ) {
      this.releaseFriend(slot);
      slot.state = 'fleeing';
      slot.stateTimer = 7.5;
      slot.insideBuilding = false;
      slot.fleeDir
        .subVectors(slot.position, vehicle.position)
        .setY(0)
        .normalize();
      if (slot.fleeDir.lengthSq() < 0.01) slot.fleeDir.set(0, 0, 1);
    } else if (slot.state !== 'fleeing') {
      slot.rig.root.visible = false;
      slot.state = 'driving';
      vehicle.curbOffset = 0;
      vehicle.isParked = false;
    }
  }

  public getVehicleDriveInstruction(
    vehicleId: string,
  ): {
    freezePosition: boolean;
    desiredCurbOffset: number;
    targetSpeedCap: number | null;
    isParkedForLights: boolean;
  } {
    const slot = this.slots.get(vehicleId);
    if (!slot) {
      return {
        freezePosition: false,
        desiredCurbOffset: 0,
        targetSpeedCap: null,
        isParkedForLights: false,
      };
    }

    switch (slot.state) {
      case 'pulling_over':
        return {
          freezePosition: false,
          desiredCurbOffset: slot.targetCurbOffset,
          targetSpeedCap: Math.max(0, Math.min(4.8, slot.stateTimer * 2.2)),
          isParkedForLights: false,
        };
      case 'parked_exiting':
      case 'walking_to_errand':
      case 'doing_errand':
      case 'returning_to_car':
      case 'entering_car':
        return {
          freezePosition: true,
          desiredCurbOffset: slot.targetCurbOffset,
          targetSpeedCap: 0,
          isParkedForLights: true,
        };
      case 'pulling_out':
        return {
          freezePosition: false,
          desiredCurbOffset: 0,
          targetSpeedCap: 7.5,
          isParkedForLights: false,
        };
      default:
        return {
          freezePosition: false,
          desiredCurbOffset: 0,
          targetSpeedCap: null,
          isParkedForLights: false,
        };
    }
  }

  public getWalkingDriverPositions(): readonly THREE.Vector3[] {
    return this.walkingPositions;
  }

  private releaseFriend(slot: DriverSlot): void {
    if (slot.friendIdx < 0 || slot.friendIdx >= this.friends.length) return;
    const f = this.friends[slot.friendIdx];
    f.inUse = false;
    f.ownerVehicleId = null;
    f.lingeringTimer = 2.0;
    slot.friendIdx = -1;
  }

  private acquireFriend(ownerId: string): number {
    for (let i = 0; i < this.friends.length; i++) {
      if (!this.friends[i].inUse && this.friends[i].lingeringTimer <= 0) {
        this.friends[i].inUse = true;
        this.friends[i].ownerVehicleId = ownerId;
        return i;
      }
    }
    for (let i = 0; i < this.friends.length; i++) {
      if (!this.friends[i].inUse) {
        this.friends[i].inUse = true;
        this.friends[i].ownerVehicleId = ownerId;
        this.friends[i].lingeringTimer = 0;
        return i;
      }
    }
    return -1;
  }

  private computeDoorAndCurbPoints(
    vehicle: TrafficDriverVehicleView,
    slot: DriverSlot,
  ): void {
    const sinY = Math.sin(vehicle.yaw);
    const cosY = Math.cos(vehicle.yaw);
    _fwdVec.set(sinY, 0, cosY).normalize();
    // Vehicle local -X points right (+curb); local +X points left (driver side)
    _rightVec.set(-cosY, 0, sinY).normalize();

    // Driver steps onto the street/curb beside the vehicle, then steps onto sidewalk
    const stepSideSign = vehicle.kind === 'motorbike' ? -1 : 1;
    const lateralDoor = stepSideSign * (vehicle.width * 0.5 + 0.52);
    const doorX = vehicle.position.x - _rightVec.x * lateralDoor;
    const doorZ = vehicle.position.z - _rightVec.z * lateralDoor;
    const groundDoorY = this.collision.findGroundHeight(
      doorX,
      doorZ,
      DRIVER_RADIUS,
      vehicle.position.y + 2.0,
      { walkableOnly: true },
    );
    slot.doorPos.set(
      doorX,
      Math.abs(groundDoorY - vehicle.position.y) < 1.6 ? groundDoorY : vehicle.position.y,
      doorZ,
    );
  }

  private setupErrandPlan(
    vehicle: TrafficDriverVehicleView,
    slot: DriverSlot,
    edge: SampledRoadEdge,
  ): boolean {
    const sinY = Math.sin(vehicle.yaw);
    const cosY = Math.cos(vehicle.yaw);
    _fwdVec.set(sinY, 0, cosY).normalize();
    _rightVec.set(-cosY, 0, sinY).normalize();

    this.computeDoorAndCurbPoints(vehicle, slot);

    // Waypoint 0: sidewalk curb right beside the parked vehicle
    const curbSideX =
      vehicle.position.x + _rightVec.x * (vehicle.width * 0.5 + 1.25);
    const curbSideZ =
      vehicle.position.z + _rightVec.z * (vehicle.width * 0.5 + 1.25);
    const curbGroundY = this.collision.findGroundHeight(
      curbSideX,
      curbSideZ,
      DRIVER_RADIUS,
      vehicle.position.y + 2.2,
      { walkableOnly: true },
    );
    if (Math.abs(curbGroundY - vehicle.position.y) > 1.8) {
      return false;
    }

    // Check nearby curated city POIs & enterable shops first
    let chosenPoi: CityShopPoi | null = null;
    let bestPoiDistSq = 46 * 46;
    for (let i = 0; i < CITY_ERRAND_POIS.length; i++) {
      const poi = CITY_ERRAND_POIS[i];
      if (!poi.walkInside && Math.abs(poi.y - curbGroundY) > 2.2) continue;
      const refX = poi.doorX ?? poi.x;
      const refZ = poi.doorZ ?? poi.z;
      const dSq =
        (refX - curbSideX) * (refX - curbSideX) +
        (refZ - curbSideZ) * (refZ - curbSideZ);
      if (dSq > 6 * 6 && dSq < bestPoiDistSq) {
        bestPoiDistSq = dSq;
        chosenPoi = poi;
      }
    }

    slot.walkThroughDoor = Boolean(chosenPoi?.walkInside);
    const roll = Math.random();
    if (chosenPoi) {
      slot.errand = chosenPoi.errand;
      slot.errandProp = chosenPoi.prop;
      const ey = this.collision.findGroundHeight(
        chosenPoi.x,
        chosenPoi.z,
        DRIVER_RADIUS,
        curbGroundY + 2.4,
        { walkableOnly: true },
      );
      slot.errandPos.set(
        chosenPoi.x,
        Math.abs(ey - curbGroundY) < 2.2 ? ey : curbGroundY + 0.16,
        chosenPoi.z,
      );
    } else {
      slot.errand = roll < 0.38 ? 'buy' : roll < 0.72 ? 'gist' : 'visit';
      slot.errandProp =
        slot.errand === 'buy'
          ? Math.random() < 0.45
            ? 'bag'
            : Math.random() < 0.75
              ? 'cup'
              : 'parcel'
          : 'none';

      const alongSign = Math.random() < 0.5 ? 1 : -1;
      const alongDist = 9 + Math.random() * 14;
      const deeperSidewalk =
        slot.errand === 'gist'
          ? 1.5
          : 2.1 + Math.min(2.2, edge.sidewalkWidth * 0.45);
      const ex =
        vehicle.position.x +
        _rightVec.x * (vehicle.width * 0.5 + deeperSidewalk) +
        _fwdVec.x * (alongSign * alongDist);
      const ez =
        vehicle.position.z +
        _rightVec.z * (vehicle.width * 0.5 + deeperSidewalk) +
        _fwdVec.z * (alongSign * alongDist);
      const ey = this.collision.findGroundHeight(
        ex,
        ez,
        DRIVER_RADIUS,
        curbGroundY + 2.2,
        { walkableOnly: true },
      );
      if (Math.abs(ey - curbGroundY) > 1.8) {
        return false;
      }
      slot.errandPos.set(ex, ey, ez);
    }

    slot.waypoints[0].set(curbSideX, curbGroundY, curbSideZ);
    if (chosenPoi?.walkInside && chosenPoi.doorX !== undefined && chosenPoi.doorZ !== undefined) {
      const doorY = this.collision.findGroundHeight(
        chosenPoi.doorX,
        chosenPoi.doorZ,
        DRIVER_RADIUS,
        curbGroundY + 2.4,
        { walkableOnly: true },
      );
      slot.waypoints[1].set(
        chosenPoi.doorX,
        Math.abs(doorY - curbGroundY) < 2.0 ? doorY : curbGroundY + 0.16,
        chosenPoi.doorZ,
      );
    } else {
      const midX =
        slot.errandPos.x -
        _rightVec.x * (slot.errand === 'gist' ? 0.35 : 0.85);
      const midZ =
        slot.errandPos.z -
        _rightVec.z * (slot.errand === 'gist' ? 0.35 : 0.85);
      const midY = this.collision.findGroundHeight(
        midX,
        midZ,
        DRIVER_RADIUS,
        curbGroundY + 2.2,
        { walkableOnly: true },
      );
      slot.waypoints[1].set(
        midX,
        Math.abs(midY - curbGroundY) < 1.8 ? midY : curbGroundY,
        midZ,
      );
    }
    slot.waypoints[2].copy(slot.errandPos);
    slot.waypointIndex = 0;

    if (slot.errand === 'gist') {
      const fIdx = this.acquireFriend(vehicle.id);
      if (fIdx < 0) {
        slot.errand = 'buy';
        slot.errandProp = 'cup';
      } else {
        slot.friendIdx = fIdx;
        const f = this.friends[fIdx];
        const partnerX = slot.errandPos.x + _fwdVec.x * 1.12;
        const partnerZ = slot.errandPos.z + _fwdVec.z * 1.12;
        const partnerY = this.collision.findGroundHeight(
          partnerX,
          partnerZ,
          DRIVER_RADIUS,
          slot.errandPos.y + 2.0,
          { walkableOnly: true },
        );
        f.position.set(
          partnerX,
          Math.abs(partnerY - slot.errandPos.y) < 1.6 ? partnerY : slot.errandPos.y,
          partnerZ,
        );
        f.facingYaw = Math.atan2(
          slot.errandPos.x - f.position.x,
          slot.errandPos.z - f.position.z,
        );
        f.pose = Math.random() < 0.35 ? 'phone' : 'talk';
        f.rig.root.position.copy(f.position);
        f.rig.root.rotation.set(0, f.facingYaw, 0);
        f.rig.root.visible = true;
        slot.errandFaceYaw = Math.atan2(
          f.position.x - slot.errandPos.x,
          f.position.z - slot.errandPos.z,
        );
      }
    }

    if (slot.errand !== 'gist') {
      slot.errandFaceYaw =
        chosenPoi?.faceYaw !== undefined
          ? chosenPoi.faceYaw
          : Math.atan2(_rightVec.x, _rightVec.z);
    }
    return true;
  }

  private canStartPullOver(
    vehicle: TrafficDriverVehicleView,
    slot: DriverSlot,
    edge: SampledRoadEdge | undefined,
    vehicles: readonly TrafficDriverVehicleView[],
    refX: number,
    refZ: number,
  ): boolean {
    if (!edge) return false;
    // Public buses stick to BusSystem stops; keep traffic-pooled buses driving smoothly
    if (vehicle.kind === 'bus') return false;
    if (vehicle.isBurning || vehicle.isWrecked || vehicle.speed < 2.5) return false;

    const rt = edge.def.roadType;
    if (rt !== 'commercial' && rt !== 'residential' && rt !== 'service') return false;
    if (
      edge.def.structure === 'bridge' ||
      edge.def.structure === 'overpass' ||
      edge.def.structure === 'tunnel'
    ) {
      return false;
    }
    if (edge.totalLength < 34 || edge.sidewalkWidth < 1.2) return false;
    // Must be in the curb-adjacent lane (highest laneIndex for that direction)
    if (vehicle.laneIndex !== Math.max(0, edge.lanesPerDir - 1)) return false;

    const rem =
      vehicle.direction === 1
        ? edge.totalLength - vehicle.distanceS
        : vehicle.distanceS;
    if (rem < 18 || vehicle.distanceS < 14) return false;

    const dSq =
      (vehicle.position.x - refX) ** 2 + (vehicle.position.z - refZ) ** 2;
    if (dSq > 118 * 118) return false;

    // Avoid crowding two parked vehicles right next to each other
    for (let i = 0; i < vehicles.length; i++) {
      const o = vehicles[i];
      if (!o.active || o.id === vehicle.id) continue;
      if (o.curbOffset > 0.35 || o.isParked) {
        const odSq =
          (o.position.x - vehicle.position.x) ** 2 +
          (o.position.z - vehicle.position.z) ** 2;
        if (odSq < 22 * 22) return false;
      }
    }

    // Also limit simultaneous out-of-car errands to keep traffic flowing organically
    let outCount = 0;
    for (const s of this.slots.values()) {
      if (s.state !== 'driving' && s !== slot) outCount++;
    }
    return outCount < 6;
  }

  private positionSeatedDriver(
    vehicle: TrafficDriverVehicleView,
    slot: DriverSlot,
    dt: number,
    lod: DetailLevel,
    steerHint: number,
  ): void {
    const spec = getVehicleSeatPoseLocal(
      vehicle.kind,
      vehicle.width,
      vehicle.length,
      1,
    );
    _carEuler.set(vehicle.pitch, vehicle.yaw, 0, 'YXZ');
    _carQuat.setFromEuler(_carEuler);
    _localSeat.set(spec.x, spec.y, spec.z);
    _worldSeat.copy(_localSeat).applyQuaternion(_carQuat).add(vehicle.position);

    slot.rig.root.position.copy(_worldSeat);
    slot.rig.root.quaternion.copy(_carQuat);
    slot.rig.setDetailLevel(lod);
    slot.rig.setHeldErrandProp('none');
    slot.rig.root.visible = true;
    slot.rig.updatePose(dt, spec.pose, 0, 0, steerHint);
  }

  public update(
    dt: number,
    vehicles: readonly TrafficDriverVehicleView[],
    edgesById: (id: string) => SampledRoadEdge | undefined,
    camera?: THREE.Camera,
    playerPos?: THREE.Vector3,
  ): void {
    this.frameCounter++;
    this.walkingPositions.length = 0;

    const hasCamera = Boolean(camera);
    if (camera) {
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
    }
    const refX = camera ? camera.position.x : playerPos ? playerPos.x : 0;
    const refZ = camera ? camera.position.z : playerPos ? playerPos.z : 0;

    // Update lingering/active friends even if owner left
    for (let i = 0; i < this.friends.length; i++) {
      const f = this.friends[i];
      if (!f.inUse && f.lingeringTimer > 0) {
        f.lingeringTimer = Math.max(0, f.lingeringTimer - dt);
        if (f.lingeringTimer <= 0) {
          f.rig.root.visible = false;
        }
      }
      if (!f.rig.root.visible) continue;
      const dSq = (f.position.x - refX) ** 2 + (f.position.z - refZ) ** 2;
      if (dSq > 115 * 115) {
        f.rig.root.visible = false;
        continue;
      }
      const lod: DetailLevel = dSq < 28 * 28 ? 0 : dSq < 62 * 62 ? 1 : 2;
      f.rig.setDetailLevel(lod);
      f.lodAnimAccum += dt;
      if (lod === 0 || f.lodAnimAccum >= 0.05) {
        const stepDt = lod === 0 ? dt : f.lodAnimAccum;
        f.lodAnimAccum = 0;
        f.rig.updatePose(stepDt, f.pose, 0, 0, 0);
      }
      this.walkingPositions.push(f.position);
    }

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const slot = this.slots.get(v.id);
      if (!slot) continue;

      // Active vehicle reset / wrecked / TK detached checks
      if (!v.active || v.detachedForTk || v.isWrecked) {
        if (slot.state === 'fleeing') {
          this.updateFleeingDriver(slot, dt, refX, refZ);
        } else {
          if (slot.friendIdx >= 0) this.releaseFriend(slot);
          slot.rig.root.visible = false;
          slot.state = 'driving';
          slot.insideBuilding = false;
        }
        continue;
      }

      if (v.isBurning && slot.state !== 'fleeing') {
        this.onVehicleDisrupted(v);
      }

      const dSq = (v.position.x - refX) ** 2 + (v.position.z - refZ) ** 2;
      const edge = edgesById(v.edgeId);

      // Update driver state machine
      if (slot.state === 'driving') {
        v.isParked = false;
        slot.nextParkTimer -= dt;
        if (
          slot.nextParkTimer <= 0 &&
          this.canStartPullOver(v, slot, edge, vehicles, refX, refZ) &&
          edge
        ) {
          slot.state = 'pulling_over';
          slot.stateTimer = 2.4;
          slot.targetCurbOffset =
            edge.laneWidth * 0.5 + Math.min(1.0, Math.max(0.42, edge.shoulderWidth * 0.72));
        }
      } else if (slot.state === 'pulling_over') {
        slot.stateTimer -= dt;
        if (slot.stateTimer <= 0 || (v.speed < 0.35 && Math.abs(v.curbOffset - slot.targetCurbOffset) < 0.12)) {
          if (edge && this.setupErrandPlan(v, slot, edge)) {
            v.isParked = true;
            slot.state = 'parked_exiting';
            slot.stateTimer = 0.65;
            slot.position.copy(slot.doorPos);
            slot.facingYaw = v.yaw + Math.PI * 0.5;
            slot.prevYaw = slot.facingYaw;
            slot.rig.root.quaternion.set(0, 0, 0, 1);
          } else {
            // Road side unsuitable here; glide back out cleanly
            slot.state = 'pulling_out';
            slot.stateTimer = 1.4;
            slot.targetCurbOffset = 0;
          }
        }
      } else if (slot.state === 'parked_exiting') {
        v.isParked = true;
        slot.stateTimer -= dt;
        this.walkingPositions.push(slot.position);
        if (slot.stateTimer <= 0) {
          slot.state = 'walking_to_errand';
          slot.waypointIndex = 0;
        }
      } else if (slot.state === 'walking_to_errand') {
        v.isParked = true;
        if (slot.walkThroughDoor) {
          this.onDoorApproach?.(slot.position.x, slot.position.z);
        }
        const target = slot.waypoints[slot.waypointIndex];
        const arrived = this.stepWalkToward(slot, target, dt);
        this.walkingPositions.push(slot.position);
        if (arrived) {
          slot.waypointIndex++;
          if (slot.waypointIndex >= slot.waypoints.length) {
            slot.state = 'doing_errand';
            slot.stateTimer =
              slot.errand === 'gist'
                ? 8.0 + Math.random() * 4.5
                : slot.errand === 'visit'
                  ? 5.5 + Math.random() * 3.0
                  : 3.4 + Math.random() * 2.2;
            slot.insideBuilding = false;
            if (slot.friendIdx >= 0) {
              const f = this.friends[slot.friendIdx];
              f.pose = Math.random() < 0.3 ? 'cheer' : 'talk';
            }
          }
        }
      } else if (slot.state === 'doing_errand') {
        v.isParked = true;
        slot.stateTimer -= dt;
        if (slot.errand === 'visit' && !slot.walkThroughDoor) {
          if (slot.stateTimer < 4.8 && slot.stateTimer > 1.0) {
            slot.insideBuilding = true;
          } else {
            slot.insideBuilding = false;
          }
        }
        if (!slot.insideBuilding) {
          this.walkingPositions.push(slot.position);
        }
        const diff = shortestAngleDiff(slot.facingYaw, slot.errandFaceYaw);
        slot.facingYaw += diff * Math.min(1, 8 * dt);

        if (slot.errand === 'buy' && slot.stateTimer < 1.2) {
          slot.rig.setHeldErrandProp(slot.errandProp);
        }

        if (slot.stateTimer <= 0) {
          slot.insideBuilding = false;
          if (slot.friendIdx >= 0) {
            this.friends[slot.friendIdx].pose = 'cheer';
            this.releaseFriend(slot);
          }
          slot.state = 'returning_to_car';
          slot.waypointIndex = slot.waypoints.length - 1;
        }
      } else if (slot.state === 'returning_to_car') {
        v.isParked = true;
        if (slot.walkThroughDoor) {
          this.onDoorApproach?.(slot.position.x, slot.position.z);
        }
        const target =
          slot.waypointIndex >= 0
            ? slot.waypoints[slot.waypointIndex]
            : slot.doorPos;
        const arrived = this.stepWalkToward(slot, target, dt);
        this.walkingPositions.push(slot.position);
        if (arrived) {
          if (slot.waypointIndex >= 0) {
            slot.waypointIndex--;
          } else {
            slot.state = 'entering_car';
            slot.stateTimer = 0.6;
          }
        }
      } else if (slot.state === 'entering_car') {
        v.isParked = true;
        slot.stateTimer -= dt;
        this.walkingPositions.push(slot.position);
        if (slot.stateTimer <= 0) {
          slot.rig.setHeldErrandProp('none');
          slot.state = 'pulling_out';
          slot.stateTimer = 1.8;
          slot.targetCurbOffset = 0;
          v.isParked = false;
        }
      } else if (slot.state === 'pulling_out') {
        v.isParked = false;
        slot.stateTimer -= dt;
        if (slot.stateTimer <= 0 && Math.abs(v.curbOffset) < 0.08) {
          slot.state = 'driving';
          slot.nextParkTimer = 18 + Math.random() * 20;
        }
      } else if (slot.state === 'fleeing') {
        this.updateFleeingDriver(slot, dt, refX, refZ);
        continue;
      }

      // Render driver rig with distance & frustum culling
      if (slot.insideBuilding) {
        slot.rig.root.visible = false;
        continue;
      }

      const rigDistSq =
        slot.state === 'driving' ||
        slot.state === 'pulling_over' ||
        slot.state === 'pulling_out'
          ? dSq
          : (slot.position.x - refX) ** 2 + (slot.position.z - refZ) ** 2;

      let visible = rigDistSq < 112 * 112;
      if (visible && hasCamera && rigDistSq > 18 * 18) {
        const cx =
          slot.state === 'driving' ||
          slot.state === 'pulling_over' ||
          slot.state === 'pulling_out'
            ? v.position.x
            : slot.position.x;
        const cy =
          slot.state === 'driving' ||
          slot.state === 'pulling_over' ||
          slot.state === 'pulling_out'
            ? v.position.y + 1.0
            : slot.position.y + 1.0;
        const cz =
          slot.state === 'driving' ||
          slot.state === 'pulling_over' ||
          slot.state === 'pulling_out'
            ? v.position.z
            : slot.position.z;
        _cullSphere.center.set(cx, cy, cz);
        _cullSphere.radius = 1.6;
        visible = _frustum.intersectsSphere(_cullSphere);
      }

      if (!visible) {
        slot.rig.root.visible = false;
        continue;
      }

      const lod: DetailLevel = rigDistSq < 26 * 26 ? 0 : rigDistSq < 60 * 60 ? 1 : 2;
      if (
        slot.state === 'driving' ||
        slot.state === 'pulling_over' ||
        slot.state === 'pulling_out'
      ) {
        const steerHint =
          slot.state === 'pulling_over'
            ? -0.35
            : slot.state === 'pulling_out'
              ? 0.35
              : 0;
        this.positionSeatedDriver(v, slot, dt, lod, steerHint);
      } else {
        slot.rig.setDetailLevel(lod);
        slot.rig.root.position.copy(slot.position);
        slot.rig.root.rotation.set(0, slot.facingYaw, 0);
        slot.rig.root.visible = true;

        let pose: HumanoidPose = 'idle';
        if (slot.state === 'walking_to_errand' || slot.state === 'returning_to_car') {
          pose = 'walk';
        } else if (slot.state === 'parked_exiting' || slot.state === 'entering_car') {
          pose = 'interact';
        } else if (slot.state === 'doing_errand') {
          pose =
            slot.errand === 'gist'
              ? Math.sin(slot.stateTimer * 0.9) > 0.3
                ? 'talk'
                : 'idle'
              : 'interact';
        }

        const turnDelta = shortestAngleDiff(slot.prevYaw, slot.facingYaw);
        slot.prevYaw = slot.facingYaw;
        const speedNorm = slot.velocity.length();
        slot.lodAnimAccum += dt;
        if (lod === 0 || slot.lodAnimAccum >= 0.05) {
          const stepDt = lod === 0 ? dt : slot.lodAnimAccum;
          slot.lodAnimAccum = 0;
          slot.rig.updatePose(stepDt, pose, speedNorm, 0, turnDelta / Math.max(dt, 0.016));
        }
      }
    }
  }

  private stepWalkToward(
    slot: DriverSlot,
    target: THREE.Vector3,
    dt: number,
  ): boolean {
    _toTarget.set(target.x - slot.position.x, 0, target.z - slot.position.z);
    const dist = _toTarget.length();
    if (dist < 0.42) {
      slot.velocity.set(0, 0, 0);
      return true;
    }

    const inv = 1 / dist;
    const dirX = _toTarget.x * inv;
    const dirZ = _toTarget.z * inv;
    const desiredYaw = Math.atan2(dirX, dirZ);
    slot.facingYaw += shortestAngleDiff(slot.facingYaw, desiredYaw) * Math.min(1, 9 * dt);

    slot.velocity.x = dirX * slot.walkSpeed;
    slot.velocity.z = dirZ * slot.walkSpeed;
    slot.position.x += slot.velocity.x * dt;
    slot.position.z += slot.velocity.z * dt;

    const res = this.collision.resolveCharacter(
      slot.position,
      slot.velocity,
      DRIVER_RADIUS,
      DRIVER_HEIGHT,
      0.42,
      slot.isGrounded,
      true,
    );
    slot.isGrounded = res.isGrounded;

    // Gentle recovery if blocked against wall/curb for too long
    const nextDist = Math.hypot(target.x - slot.position.x, target.z - slot.position.z);
    return nextDist < 0.48;
  }

  private updateFleeingDriver(
    slot: DriverSlot,
    dt: number,
    refX: number,
    refZ: number,
  ): void {
    slot.stateTimer -= dt;
    if (slot.stateTimer <= 0) {
      slot.rig.root.visible = false;
      slot.rig.setHeldErrandProp('none');
      slot.state = 'driving';
      return;
    }
    const speed = 3.9;
    slot.velocity.x = slot.fleeDir.x * speed;
    slot.velocity.z = slot.fleeDir.z * speed;
    slot.position.x += slot.velocity.x * dt;
    slot.position.z += slot.velocity.z * dt;
    const res = this.collision.resolveCharacter(
      slot.position,
      slot.velocity,
      DRIVER_RADIUS,
      DRIVER_HEIGHT,
      0.42,
      slot.isGrounded,
      true,
    );
    slot.isGrounded = res.isGrounded;
    if (res.collidedHorizontal) {
      slot.fleeDir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, 0.9);
    }
    slot.facingYaw = Math.atan2(slot.fleeDir.x, slot.fleeDir.z);

    const dSq = (slot.position.x - refX) ** 2 + (slot.position.z - refZ) ** 2;
    if (dSq > 110 * 110) {
      slot.rig.root.visible = false;
      return;
    }
    this.walkingPositions.push(slot.position);
    slot.rig.setDetailLevel(dSq < 28 * 28 ? 0 : 1);
    slot.rig.root.position.copy(slot.position);
    slot.rig.root.rotation.set(0, slot.facingYaw, 0);
    slot.rig.root.visible = true;
    slot.rig.updatePose(dt, 'flee', speed, 0, 0);
  }

  public dispose(): void {
    for (const slot of this.slots.values()) {
      slot.rig.dispose();
    }
    this.slots.clear();
    for (let i = 0; i < this.friends.length; i++) {
      this.friends[i].rig.dispose();
    }
    this.friends.length = 0;
    if (this.ownsAssetPool) {
      this.assetPool.dispose();
    }
  }
}
