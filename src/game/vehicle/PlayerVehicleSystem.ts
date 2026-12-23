import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { TrafficManager } from '../traffic/TrafficManager';
import { ActiveRideInfo, ActiveRideProvider, RideCameraMode } from '../transit/TransitTypes';
import { getSubDistrictAtPosition } from '../world/DistrictDirectory';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  attachDriverCockpitDetail,
  buildCompositeVehicleMesh,
  BuiltVehicleModel,
  DriverCockpitRig,
  getVehicleLabel,
  updateVehicleVisualAnimations,
  VehicleModelKind,
} from '../world/VehicleModels';
import { WORLD_COUNTRY_BOUNDS } from '../world/WorldRegions';

interface VehicleHandlingSpec {
  maxSpeed: number;
  boostSpeed: number;
  reverseSpeed: number;
  accel: number;
  brakeDecel: number;
  turnRate: number;
}

const HANDLING_BY_KIND: Record<VehicleModelKind, VehicleHandlingSpec> = {
  compact: { maxSpeed: 29, boostSpeed: 37, reverseSpeed: 10.5, accel: 15.8, brakeDecel: 26, turnRate: 2.55 },
  coupe: { maxSpeed: 34, boostSpeed: 43, reverseSpeed: 12, accel: 17.5, brakeDecel: 28, turnRate: 2.35 },
  motorbike: { maxSpeed: 36, boostSpeed: 46, reverseSpeed: 9, accel: 20.5, brakeDecel: 30, turnRate: 2.8 },
  hover_scooter: { maxSpeed: 27, boostSpeed: 35, reverseSpeed: 8.5, accel: 19.0, brakeDecel: 26, turnRate: 2.95 },
  police: { maxSpeed: 35, boostSpeed: 44, reverseSpeed: 12, accel: 18.0, brakeDecel: 29, turnRate: 2.3 },
  killa_security: { maxSpeed: 34, boostSpeed: 43, reverseSpeed: 12, accel: 17.8, brakeDecel: 28, turnRate: 2.25 },
  sedan: { maxSpeed: 30, boostSpeed: 38, reverseSpeed: 11, accel: 15.0, brakeDecel: 26, turnRate: 2.2 },
  taxi: { maxSpeed: 30, boostSpeed: 38, reverseSpeed: 11, accel: 15.0, brakeDecel: 26, turnRate: 2.2 },
  suv: { maxSpeed: 28, boostSpeed: 35, reverseSpeed: 10.5, accel: 13.8, brakeDecel: 24, turnRate: 2.05 },
  pickup: { maxSpeed: 27, boostSpeed: 34, reverseSpeed: 10.0, accel: 13.2, brakeDecel: 23, turnRate: 1.95 },
  ambulance: { maxSpeed: 29, boostSpeed: 36, reverseSpeed: 10.5, accel: 14.0, brakeDecel: 25, turnRate: 2.0 },
  van: { maxSpeed: 25, boostSpeed: 31, reverseSpeed: 9.5, accel: 12.0, brakeDecel: 22, turnRate: 1.9 },
  delivery_pod: { maxSpeed: 18, boostSpeed: 23, reverseSpeed: 7.0, accel: 12.5, brakeDecel: 22, turnRate: 2.6 },
  street_cleaner: { maxSpeed: 15, boostSpeed: 19, reverseSpeed: 6.0, accel: 9.5, brakeDecel: 19, turnRate: 2.3 },
  truck: { maxSpeed: 22, boostSpeed: 27, reverseSpeed: 8.5, accel: 9.8, brakeDecel: 20, turnRate: 1.6 },
  sanitation_truck: { maxSpeed: 21, boostSpeed: 26, reverseSpeed: 8.0, accel: 9.4, brakeDecel: 19, turnRate: 1.55 },
  firetruck: { maxSpeed: 25, boostSpeed: 31, reverseSpeed: 8.5, accel: 11.2, brakeDecel: 21, turnRate: 1.55 },
  tow_rescue: { maxSpeed: 26, boostSpeed: 33, reverseSpeed: 9.5, accel: 12.2, brakeDecel: 22, turnRate: 1.75 },
  bus: { maxSpeed: 21, boostSpeed: 26, reverseSpeed: 8.0, accel: 9.2, brakeDecel: 19, turnRate: 1.5 },
};

const MAX_PERSISTENT_DRIVEN_CARS = 10;

interface DrivenVehicle {
  id: string;
  kind: VehicleModelKind;
  label: string;
  colorHex: number;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  builtModel: BuiltVehicleModel;
  doorAnimTimer: number;
  cockpit: DriverCockpitRig;
  width: number;
  height: number;
  length: number;
  wheelRadius: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steerNorm: number;
  wheelSpin: number;
  bodyColliderId: string;
  roofColliderId: string;
  tkProp?: DynamicProp;
  isOccupied: boolean;
  health: number;
  maxHealth: number;
  isBurning: boolean;
  burnFireTimer: number;
  isDestroyed: boolean;
}

const _resolvePos = new THREE.Vector3();
const _resolveVel = new THREE.Vector3();
const _seatWorld = new THREE.Vector3();
const _carQuat = new THREE.Quaternion();
const _carEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class PlayerVehicleSystem {
  public readonly root = new THREE.Group();
  public onVehicleExplode?: (
    pos: THREE.Vector3,
    size: 'medium',
    debrisColor?: number,
  ) => void;
  public onVehicleBurnTick?: (pos: THREE.Vector3) => void;
  public onForceDisembarkRequired?: () => void;
  public onCrashSparks?: (pos: THREE.Vector3) => void;

  private readonly vehicles: DrivenVehicle[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly extraObstaclesScratch: {
    id: string;
    position: THREE.Vector3;
    speed: number;
    width: number;
  }[] = [];

  private activeVehicle: DrivenVehicle | null = null;
  private cameraMode: RideCameraMode = 'chase';
  private nextCarSeq = 1;
  private elapsedTime = 0;

  private readonly driveInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    boost: false,
    handbrake: false,
  };
  private readonly touchDriveInput = {
    throttle: 0,
    steer: 0,
    boost: false,
    handbrake: false,
  };

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects: DynamicObjectManager,
    private readonly traffic: TrafficManager,
    private readonly sound?: SoundEffects,
  ) {
    this.root.name = 'PhonixPlayerVehicles';
    scene.add(this.root);
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  public isDriving(): boolean {
    return this.activeVehicle !== null;
  }

  public honkHorn(): void {
    if (!this.activeVehicle || this.activeVehicle.isDestroyed) return;
    this.sound?.playHorn(false, this.activeVehicle.position);
  }

  public getActiveVehicleInfo(): {
    id: string;
    position: THREE.Vector3;
    speed: number;
    label: string;
    kind: VehicleModelKind;
  } | null {
    if (!this.activeVehicle) return null;
    return {
      id: this.activeVehicle.id,
      position: this.activeVehicle.position,
      speed: Math.abs(this.activeVehicle.speed),
      label: this.activeVehicle.label,
      kind: this.activeVehicle.kind,
    };
  }

  public fillActiveVehicleCameraState(out: {
    kind: VehicleModelKind;
    yaw: number;
    pitch: number;
    roll: number;
    speed: number;
    velocity: THREE.Vector3;
    steerNorm: number;
    isBoosting: boolean;
    isReversing: boolean;
    isHandbrake: boolean;
    upDotWorldUp: number;
    length: number;
    height: number;
    width: number;
  }): boolean {
    const v = this.activeVehicle;
    if (!v || v.isDestroyed) return false;
    out.kind = v.kind;
    out.yaw = v.yaw;
    out.pitch = v.pitch;
    out.roll = v.roll;
    out.speed = v.speed;
    out.velocity.copy(v.velocity);
    out.steerNorm = v.steerNorm;
    out.isBoosting =
      (this.driveInput.boost || this.touchDriveInput.boost) && v.speed > 3.0;
    out.isReversing = v.speed < -0.5;
    out.isHandbrake = this.driveInput.handbrake || this.touchDriveInput.handbrake;
    out.upDotWorldUp = Math.cos(v.pitch) * Math.cos(v.roll);
    out.length = v.length;
    out.height = v.height;
    out.width = v.width;
    return true;
  }

  public getTrafficObstacles(): readonly {
    id: string;
    position: THREE.Vector3;
    speed: number;
    width: number;
  }[] {
    this.extraObstaclesScratch.length = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.isOccupied) continue;
      this.extraObstaclesScratch.push({
        id: v.id,
        position: v.position,
        speed: Math.max(0, v.speed),
        width: v.width + 0.3,
      });
    }
    return this.extraObstaclesScratch;
  }

  public handleKeyDown(code: string): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.driveInput.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.driveInput.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.driveInput.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.driveInput.right = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.driveInput.boost = true;
        break;
      case 'Space':
        this.driveInput.handbrake = true;
        break;
    }
  }

  public handleKeyUp(code: string): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.driveInput.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.driveInput.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.driveInput.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.driveInput.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.driveInput.boost = false;
        break;
      case 'Space':
        this.driveInput.handbrake = false;
        break;
    }
  }

  public setTouchDriveInput(patch: {
    throttle?: number;
    steer?: number;
    boost?: boolean;
    handbrake?: boolean;
  }): void {
    if (patch.throttle !== undefined) {
      this.touchDriveInput.throttle = THREE.MathUtils.clamp(patch.throttle, -1, 1);
    }
    if (patch.steer !== undefined) {
      this.touchDriveInput.steer = THREE.MathUtils.clamp(patch.steer, -1, 1);
    }
    if (patch.boost !== undefined) {
      this.touchDriveInput.boost = patch.boost;
    }
    if (patch.handbrake !== undefined) {
      this.touchDriveInput.handbrake = patch.handbrake;
    }
  }

  public clearInputs(): void {
    this.driveInput.forward = false;
    this.driveInput.backward = false;
    this.driveInput.left = false;
    this.driveInput.right = false;
    this.driveInput.boost = false;
    this.driveInput.handbrake = false;
    this.touchDriveInput.throttle = 0;
    this.touchDriveInput.steer = 0;
    this.touchDriveInput.boost = false;
    this.touchDriveInput.handbrake = false;
  }

  private findNearestParkedVehicleProp(
    pos: THREE.Vector3,
    maxDist = 4.2,
  ): { prop: DynamicProp; distSq: number } | null {
    const props = this.dynamicObjects.getProps();
    let best: DynamicProp | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (!prop.vehicleInfo || prop.isHeld || prop.isDestroyed || prop.isSimulating) {
        continue;
      }
      // Traffic pool vehicles are handled via TrafficManager directly
      if (prop.id.startsWith('traffic-')) continue;

      const dy = Math.abs(prop.mesh.position.y - pos.y);
      if (dy > 2.6) continue;

      const dx = prop.mesh.position.x - pos.x;
      const dz = prop.mesh.position.z - pos.z;
      const dSq = dx * dx + dz * dz;
      const reach = maxDist + Math.max(prop.width, prop.depth) * 0.42;
      if (dSq <= reach * reach && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = prop;
      }
    }

    if (!best) return null;
    return { prop: best, distSq: bestDistSq };
  }

  public getEntryPrompt(
    playerPos: THREE.Vector3,
    telekinesisActive = false,
  ): string | null {
    if (this.activeVehicle) return null;

    const parked = this.findNearestParkedVehicleProp(playerPos);
    const trafficCar = this.traffic.findNearestVehicle(playerPos, 4.4);
    const keyHint = telekinesisActive ? 'Enter · Drive' : 'E / Enter · Drive';

    if (parked && (!trafficCar || parked.distSq <= trafficCar.distance * trafficCar.distance)) {
      const label = parked.prop.vehicleInfo?.label ?? 'Car';
      return `${keyHint} ${label}`;
    }
    if (trafficCar) {
      return `${keyHint} ${getVehicleLabel(trafficCar.kind as VehicleModelKind)}`;
    }
    return null;
  }

  public tryEnterNearestVehicle(playerPos: THREE.Vector3): ActiveRideProvider | null {
    if (this.activeVehicle) return null;

    const parked = this.findNearestParkedVehicleProp(playerPos);
    const trafficPeek = this.traffic.findNearestVehicle(playerPos, 4.4);

    const preferParked =
      parked !== null &&
      (!trafficPeek || parked.distSq <= trafficPeek.distance * trafficPeek.distance);

    let vehicle: DrivenVehicle | null = null;

    if (preferParked && parked) {
      const existing = this.vehicles.find(
        (v) => v.id === parked.prop.id && !v.isDestroyed,
      );
      if (existing) {
        vehicle = existing;
      } else {
        vehicle = this.promoteParkedPropToDrivenVehicle(parked.prop);
      }
    } else if (trafficPeek) {
      const claimed = this.traffic.claimVehicleForPlayer(playerPos, 4.6);
      if (claimed) {
        vehicle = this.spawnDrivenVehicle({
          kind: claimed.kind,
          colorHex: claimed.colorHex,
          position: claimed.position,
          yaw: claimed.yaw,
          pitch: claimed.pitch,
          initialSpeed: claimed.speed,
        });
      }
    }

    if (!vehicle) return null;

    this.enterVehicle(vehicle);
    return this.createRideProvider(vehicle);
  }

  private promoteParkedPropToDrivenVehicle(prop: DynamicProp): DrivenVehicle | null {
    const info = prop.vehicleInfo;
    if (!info) return null;

    const pos = prop.mesh.position.clone();
    const yaw = prop.mesh.rotation.y;

    // Remove the region/city static parked mesh and its old colliders so region unload
    // cannot dispose the car while the player drives it across the country!
    prop.mesh.visible = false;
    prop.mesh.parent?.remove(prop.mesh);
    this.collision.removeBoxes(prop.colliderIds);
    this.dynamicObjects.unregisterProp(prop.id);

    return this.spawnDrivenVehicle({
      kind: info.kind,
      colorHex: info.colorHex,
      position: pos,
      yaw,
      pitch: 0,
      initialSpeed: 0,
    });
  }

  private spawnDrivenVehicle(opts: {
    kind: VehicleModelKind;
    colorHex: number;
    position: THREE.Vector3;
    yaw: number;
    pitch: number;
    initialSpeed: number;
  }): DrivenVehicle {
    // Keep persistent driven vehicle count bounded for memory & draw call safety
    if (this.vehicles.length >= MAX_PERSISTENT_DRIVEN_CARS) {
      const idx = this.vehicles.findIndex((v) => !v.isOccupied);
      if (idx >= 0) {
        const old = this.vehicles[idx];
        this.vehicles.splice(idx, 1);
        this.root.remove(old.group);
        this.collision.removeBoxes([old.bodyColliderId, old.roofColliderId]);
        this.dynamicObjects.unregisterProp(old.id);
      }
    }

    const id = `driven-car-${this.nextCarSeq++}`;
    const built = buildCompositeVehicleMesh({
      kind: opts.kind,
      colorHex: opts.colorHex,
      materials: this.materialLib,
      trackGeo: this.trackGeo,
      trackMat: this.trackMat,
    });
    for (let i = 0; i < built.wheels.length; i++) {
      built.wheels[i].rotation.order = 'YXZ';
    }

    const cockpit = attachDriverCockpitDetail(
      built.group,
      opts.kind,
      built.width,
      built.height,
      built.length,
      this.materialLib,
      this.trackGeo,
      this.trackMat,
    );

    built.group.position.copy(opts.position);
    built.group.rotation.set(opts.pitch, opts.yaw, 0, 'YXZ');
    this.root.add(built.group);

    const bodyColliderId = `${id}-body`;
    const roofColliderId = `${id}-cabin`;
    this.collision.addCenteredBox(
      bodyColliderId,
      opts.position.x,
      opts.position.y,
      opts.position.z,
      built.width,
      Math.min(0.95, built.height * 0.62),
      built.length,
      { blockCamera: false, tag: 'vehicle' },
    );
    this.collision.addCenteredBox(
      roofColliderId,
      opts.position.x,
      opts.position.y + 0.9,
      opts.position.z,
      built.width * 0.76,
      Math.max(0.45, built.height - 0.9),
      built.length * 0.76,
      { blockCamera: false, tag: 'vehicle-roof' },
    );

    const vehicle: DrivenVehicle = {
      id,
      kind: opts.kind,
      label: built.label,
      colorHex: opts.colorHex,
      group: built.group,
      wheels: built.wheels,
      headlightMat: built.headlightMat,
      taillightMat: built.taillightMat,
      builtModel: built,
      doorAnimTimer: 0,
      cockpit,
      width: built.width,
      height: built.height,
      length: built.length,
      wheelRadius: built.wheelRadius,
      position: opts.position.clone(),
      velocity: new THREE.Vector3(
        Math.sin(opts.yaw) * opts.initialSpeed,
        0,
        Math.cos(opts.yaw) * opts.initialSpeed,
      ),
      yaw: opts.yaw,
      pitch: opts.pitch,
      roll: 0,
      speed: opts.initialSpeed,
      steerNorm: 0,
      wheelSpin: 0,
      bodyColliderId,
      roofColliderId,
      isOccupied: false,
      health: 100,
      maxHealth: 100,
      isBurning: false,
      burnFireTimer: 0,
      isDestroyed: false,
    };

    const isHeavyCoach = opts.kind === 'bus' || opts.kind === 'truck';
    const prop = this.dynamicObjects.registerProp({
      id,
      name: `Parked ${built.label}`,
      mesh: built.group,
      colliderIds: [bodyColliderId, roofColliderId],
      width: built.width,
      height: built.height,
      depth: built.length,
      weight: isHeavyCoach ? 7.0 : 4.4,
      weightLabel: 'Heavy',
      liftCost: isHeavyCoach ? 40 : 32,
      holdCostPerSec: isHeavyCoach ? 10.5 : 8.5,
      conductive: true,
      chainRadiusBonus: 4.5,
      destruction: {
        flammability: 'vehicle',
        burnHealth: 100,
        debrisColor: opts.colorHex,
        explosive: { size: 'medium' },
      },
      vehicleInfo: {
        kind: opts.kind,
        label: built.label,
        colorHex: opts.colorHex,
        wheelRadius: built.wheelRadius,
        width: built.width,
        height: built.height,
        length: built.length,
        wheels: built.wheels,
        headlightMat: built.headlightMat,
        taillightMat: built.taillightMat,
      },
    });
    vehicle.tkProp = prop;
    this.syncVehicleColliders(vehicle, false);
    this.vehicles.push(vehicle);
    return vehicle;
  }

  private enterVehicle(vehicle: DrivenVehicle): void {
    this.activeVehicle = vehicle;
    this.cameraMode = 'chase';
    vehicle.isOccupied = true;
    vehicle.cockpit.cockpitGroup.visible = false;
    this.clearInputs();

    // Disable parked car's own colliders while player drives so it doesn't collide with itself
    this.collision.setBoxEnabled(vehicle.bodyColliderId, false);
    this.collision.setBoxEnabled(vehicle.roofColliderId, false);

    // Sync from mesh position in case Telekinesis moved it previously
    vehicle.position.copy(vehicle.group.position);
    vehicle.yaw = vehicle.group.rotation.y;
    vehicle.doorAnimTimer = 0.65;
    vehicle.headlightMat.emissiveIntensity = 1.6;
    vehicle.taillightMat.emissiveIntensity = 0.85;
    this.sound?.playGuardDeflect();
  }

  private exitVehicle(vehicle: DrivenVehicle): void {
    if (this.activeVehicle !== vehicle) return;
    this.activeVehicle = null;
    vehicle.isOccupied = false;
    vehicle.cockpit.cockpitGroup.visible = false;
    vehicle.roll = 0;
    vehicle.doorAnimTimer = 0.85;
    this.clearInputs();

    vehicle.group.rotation.set(vehicle.pitch, vehicle.yaw, 0, 'YXZ');
    vehicle.headlightMat.emissiveIntensity = 0.45;
    vehicle.taillightMat.emissiveIntensity = 0.28;

    this.syncVehicleColliders(vehicle, true);
    this.sound?.playGuardDeflect();
  }

  private syncVehicleColliders(vehicle: DrivenVehicle, enabled: boolean): void {
    const cos = Math.abs(Math.cos(vehicle.yaw));
    const sin = Math.abs(Math.sin(vehicle.yaw));
    const effW = vehicle.width * cos + vehicle.length * sin;
    const effD = vehicle.width * sin + vehicle.length * cos;
    const lowerH = Math.min(0.95, vehicle.height * 0.62);
    const upperH = Math.max(0.45, vehicle.height - lowerH);

    this.collision.updateCenteredBox(
      vehicle.bodyColliderId,
      vehicle.position.x,
      vehicle.position.y,
      vehicle.position.z,
      effW,
      lowerH,
      effD,
    );
    this.collision.updateCenteredBox(
      vehicle.roofColliderId,
      vehicle.position.x,
      vehicle.position.y + lowerH,
      vehicle.position.z,
      effW * 0.76,
      upperH,
      effD * 0.76,
    );
    this.collision.setBoxEnabled(vehicle.bodyColliderId, enabled);
    this.collision.setBoxEnabled(vehicle.roofColliderId, enabled);
  }

  private createRideProvider(vehicle: DrivenVehicle): ActiveRideProvider {
    return {
      getRideInfo: (): ActiveRideInfo => {
        const district = getSubDistrictAtPosition(
          vehicle.position.x,
          vehicle.position.z,
        ).name;
        const speedKmh = Math.round(Math.abs(vehicle.speed) * 3.6);
        return {
          id: vehicle.id,
          kind: 'car',
          label: vehicle.label,
          routeName: district,
          nextStop: this.driveInput.boost && vehicle.speed > 4
            ? 'Turbo Boost Active'
            : speedKmh > 2
              ? 'WASD Drive · Space Brake'
              : 'Parked · W to Drive',
          speedMs: Math.abs(vehicle.speed),
          cameraMode: this.cameraMode,
        };
      },
      getSeatPose: (mode, outPos, outLookDir) => {
        const isCockpit = mode === 'window';
        vehicle.cockpit.cockpitGroup.visible = isCockpit;

        if (isCockpit) {
          _carEuler.set(vehicle.pitch, vehicle.yaw, vehicle.roll, 'YXZ');
          _carQuat.setFromEuler(_carEuler);
          _seatWorld
            .copy(vehicle.cockpit.driverSeatLocal)
            .applyQuaternion(_carQuat)
            .add(vehicle.position);
          outPos.copy(_seatWorld);
          outLookDir
            .set(
              Math.sin(vehicle.yaw),
              -Math.sin(vehicle.pitch) * 0.45,
              Math.cos(vehicle.yaw),
            )
            .normalize();
          return { vehicleYaw: vehicle.yaw, chaseDistance: 0.1 };
        }

        outPos.set(
          vehicle.position.x,
          vehicle.position.y + Math.max(0.45, vehicle.height * 0.55),
          vehicle.position.z,
        );
        outLookDir.set(Math.sin(vehicle.yaw), 0, Math.cos(vehicle.yaw)).normalize();
        const chaseDistance = THREE.MathUtils.clamp(vehicle.length * 1.48, 5.8, 12.0);
        return { vehicleYaw: vehicle.yaw, chaseDistance };
      },
      getSafeDisembarkPosition: (outPos) => {
        const candidates = [-1, 1];
        for (const side of candidates) {
          const offset = vehicle.width * 0.5 + 1.05;
          const cx = vehicle.position.x + Math.cos(vehicle.yaw) * offset * side;
          const cz = vehicle.position.z - Math.sin(vehicle.yaw) * offset * side;
          const gy = this.collision.findGroundHeight(
            cx,
            cz,
            0.35,
            vehicle.position.y + 2.0,
            { walkableOnly: true },
          );
          if (Math.abs(gy - vehicle.position.y) < 1.8) {
            outPos.set(cx, gy + 0.05, cz);
            this.exitVehicle(vehicle);
            return true;
          }
        }
        const rearDist = vehicle.length * 0.5 + 1.3;
        const rx = vehicle.position.x - Math.sin(vehicle.yaw) * rearDist;
        const rz = vehicle.position.z - Math.cos(vehicle.yaw) * rearDist;
        const rGy = this.collision.findGroundHeight(
          rx,
          rz,
          0.35,
          vehicle.position.y + 2.0,
          { walkableOnly: true },
        );
        outPos.set(rx, rGy + 0.05, rz);
        this.exitVehicle(vehicle);
        return true;
      },
      toggleCameraMode: () => {
        this.cameraMode = this.cameraMode === 'chase' ? 'window' : 'chase';
        vehicle.cockpit.cockpitGroup.visible = this.cameraMode === 'window';
        return this.cameraMode;
      },
    };
  }

  public forceStopDriving(): void {
    if (this.activeVehicle) {
      this.exitVehicle(this.activeVehicle);
    }
  }

  private destroyDrivenVehicle(v: DrivenVehicle): void {
    if (v.isDestroyed) return;
    if (v.isOccupied) {
      this.onForceDisembarkRequired?.();
      if (this.activeVehicle === v) {
        this.exitVehicle(v);
      }
    }
    const explodePos = v.position.clone();
    v.isDestroyed = true;
    v.isBurning = false;
    v.group.visible = false;
    this.root.remove(v.group);
    this.collision.removeBoxes([v.bodyColliderId, v.roofColliderId]);
    this.dynamicObjects.unregisterProp(v.id);
    const idx = this.vehicles.indexOf(v);
    if (idx >= 0) {
      this.vehicles.splice(idx, 1);
    }
    this.onVehicleExplode?.(explodePos, 'medium', v.colorHex);
  }

  public applyExplosionBlast(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    impulse: number,
  ): void {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.isDestroyed) continue;
      const dx = v.position.x - origin.x;
      const dy = v.position.y - origin.y;
      const dz = v.position.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      const reach = radius + Math.max(v.width, v.length) * 0.5;
      if (dist > reach) continue;

      const falloff = Math.max(0.2, 1 - dist / reach);
      v.health -= damage * falloff;
      const inv = dist > 0.1 ? 1 / dist : 1;
      const push = (impulse * 0.35 * falloff);
      v.velocity.x += dx * inv * push;
      v.velocity.z += dz * inv * push;
      v.speed *= 0.65;

      if (v.health <= 0) {
        this.destroyDrivenVehicle(v);
      } else if (v.health <= 40 && !v.isBurning) {
        v.isBurning = true;
        v.burnFireTimer = 0;
        this.onVehicleBurnTick?.(v.position);
      }
    }
  }

  public igniteInRadius(
    origin: THREE.Vector3,
    radius: number,
    heat: number,
  ): void {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.isDestroyed) continue;
      const dx = v.position.x - origin.x;
      const dz = v.position.z - origin.z;
      const reach = radius + Math.max(v.width, v.length) * 0.45;
      if (dx * dx + dz * dz <= reach * reach && Math.abs(v.position.y - origin.y) < 5.5) {
        v.health = Math.max(1, v.health - heat * 0.35);
        if (!v.isBurning) {
          v.isBurning = true;
          v.burnFireTimer = 0;
          this.onVehicleBurnTick?.(v.position);
        }
      }
    }
  }

  public update(dt: number, dayFactor: number, rainWetness = 0): void {
    this.elapsedTime += dt;
    // Sync persistent parked driven vehicles if moved by Telekinesis & tick fire
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (!v.isOccupied) {
        v.position.copy(v.group.position);
        v.yaw = v.group.rotation.y;
        if (v.doorAnimTimer > 0) v.doorAnimTimer = Math.max(0, v.doorAnimTimer - dt);
        updateVehicleVisualAnimations(
          v.builtModel,
          {
            elapsedTime: this.elapsedTime,
            speedMs: 0,
            dayFactor,
            isParked: true,
            doorsOpen: v.doorAnimTimer > 0.12,
            rainWetness,
          },
          dt,
        );
      }
      if (v.isBurning && !v.isDestroyed) {
        v.health -= dt * 7.5;
        v.burnFireTimer -= dt;
        if (v.burnFireTimer <= 0) {
          v.burnFireTimer = 0.55;
          this.onVehicleBurnTick?.(v.position);
        }
        if (v.health <= 0) {
          this.destroyDrivenVehicle(v);
        }
      }
    }

    const v = this.activeVehicle;
    if (!v || v.isDestroyed) return;

    const spec = HANDLING_BY_KIND[v.kind];
    const kbThrottle =
      (this.driveInput.forward ? 1 : 0) - (this.driveInput.backward ? 1 : 0);
    const kbSteer =
      (this.driveInput.left ? 1 : 0) - (this.driveInput.right ? 1 : 0);
    const throttle = THREE.MathUtils.clamp(
      kbThrottle + this.touchDriveInput.throttle,
      -1,
      1,
    );
    const steerInput = THREE.MathUtils.clamp(
      kbSteer + this.touchDriveInput.steer,
      -1,
      1,
    );
    const isBoost = this.driveInput.boost || this.touchDriveInput.boost;
    const isHandbrake =
      this.driveInput.handbrake || this.touchDriveInput.handbrake;

    // 1. Speed & Longitudinal Acceleration
    const topFwd = isBoost ? spec.boostSpeed : spec.maxSpeed;
    let targetSpeed = 0;
    if (isHandbrake) {
      targetSpeed = 0;
    } else if (throttle > 0.05) {
      targetSpeed = topFwd * throttle;
    } else if (throttle < -0.05) {
      targetSpeed = spec.reverseSpeed * throttle;
    }

    let rate = 2.6; // Coasting engine drag
    if (isHandbrake) {
      rate = spec.brakeDecel * 1.25;
    } else if (throttle > 0.05) {
      rate = v.speed < 0 ? spec.brakeDecel : spec.accel;
    } else if (throttle < -0.05) {
      rate = v.speed > 0 ? spec.brakeDecel : spec.accel * 0.75;
    }

    if (Math.abs(throttle) > 0.05 || isHandbrake) {
      const diff = targetSpeed - v.speed;
      const maxDelta = rate * dt;
      if (Math.abs(diff) <= maxDelta) {
        v.speed = targetSpeed;
      } else {
        v.speed += Math.sign(diff) * maxDelta;
      }
    } else {
      v.speed *= Math.exp(-1.45 * dt);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }

    // 2. Steering (speed-sensitive, reverses naturally)
    v.steerNorm = THREE.MathUtils.damp(v.steerNorm, steerInput, 11, dt);
    const absSpeed = Math.abs(v.speed);
    if (absSpeed > 0.25) {
      const speedFactor = THREE.MathUtils.clamp(absSpeed / 9.5, 0.28, 1.0);
      const highSpeedDamp = THREE.MathUtils.clamp(1.12 - absSpeed / 58, 0.55, 1.0);
      const dirSign = v.speed >= 0 ? 1 : -1;
      v.yaw += v.steerNorm * spec.turnRate * speedFactor * highSpeedDamp * dirSign * dt;
    }
    v.cockpit.steeringWheel.rotation.z = -v.steerNorm * 1.35;

    // 3. Apply Planar Velocity + Wall Collision Resolution
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    _resolvePos.copy(v.position);
    _resolveVel.set(fwdX * v.speed, v.velocity.y, fwdZ * v.speed);

    _resolvePos.x = THREE.MathUtils.clamp(
      _resolvePos.x + _resolveVel.x * dt,
      WORLD_COUNTRY_BOUNDS.minX + 6,
      WORLD_COUNTRY_BOUNDS.maxX - 6,
    );
    _resolvePos.z = THREE.MathUtils.clamp(
      _resolvePos.z + _resolveVel.z * dt,
      WORLD_COUNTRY_BOUNDS.minZ + 6,
      WORLD_COUNTRY_BOUNDS.maxZ - 6,
    );

    // Gravity & Ground Alignment (front & rear axle sampling for realistic hill/bridge/ramp tilt)
    const halfWheelbase = v.length * 0.34;
    const centerGround = this.collision.findGroundHeight(
      _resolvePos.x,
      _resolvePos.z,
      v.width * 0.44,
      _resolvePos.y + 0.55,
      { walkableOnly: true, ignoreColliderId: v.bodyColliderId },
    );

    if (_resolvePos.y > centerGround + 0.04 || _resolveVel.y > 0) {
      _resolveVel.y -= 22.0 * dt;
      _resolvePos.y += _resolveVel.y * dt;
    }
    if (_resolvePos.y <= centerGround + 0.02) {
      _resolvePos.y = THREE.MathUtils.lerp(
        _resolvePos.y,
        centerGround,
        1 - Math.exp(-20 * dt),
      );
      if (Math.abs(_resolvePos.y - centerGround) < 0.08) {
        _resolvePos.y = centerGround;
      }
      _resolveVel.y = 0;
    }

    // Horizontal building / barrier collision check (using character-style radius at bumper height)
    const prevX = _resolvePos.x;
    const prevZ = _resolvePos.z;
    const bumpPos = _resolvePos.clone();
    bumpPos.y += 0.32; // Clear sidewalks/curbs <= 0.32m smoothly so cars mount curbs effortlessly!
    const colRes = this.collision.resolvePropBox(
      bumpPos,
      _resolveVel,
      v.width * 0.46,
      v.height * 0.72,
      v.width * 0.46,
      v.bodyColliderId,
      0.15,
    );
    _resolvePos.x = bumpPos.x;
    _resolvePos.z = bumpPos.z;

    if (colRes.hit && colRes.impactSpeed > 4.5) {
      this.sound?.playImpactCrash(v.position, colRes.impactSpeed > 11);
      if (colRes.impactSpeed > 11) {
        this.onCrashSparks?.(v.position);
        const crashDmg = Math.round((colRes.impactSpeed - 10) * 4.2);
        v.health = Math.max(0, v.health - crashDmg);
        if (v.health <= 0) {
          this.destroyDrivenVehicle(v);
          return;
        }
        if (v.health <= 32 && !v.isBurning) {
          v.isBurning = true;
          v.burnFireTimer = 0;
          this.onVehicleBurnTick?.(v.position);
        }
      }
      // Compute projected speed along forward direction after bounce
      v.speed = (_resolveVel.x * fwdX + _resolveVel.z * fwdZ) * 0.72;
    } else if (Math.hypot(_resolvePos.x - prevX, _resolvePos.z - prevZ) > 0.08) {
      v.speed *= 0.86;
    }

    // Slope pitch from front & rear axle heights
    const frontGround = this.collision.findGroundHeight(
      _resolvePos.x + fwdX * halfWheelbase,
      _resolvePos.z + fwdZ * halfWheelbase,
      0.35,
      _resolvePos.y + 1.1,
      { walkableOnly: true, ignoreColliderId: v.bodyColliderId },
    );
    const rearGround = this.collision.findGroundHeight(
      _resolvePos.x - fwdX * halfWheelbase,
      _resolvePos.z - fwdZ * halfWheelbase,
      0.35,
      _resolvePos.y + 1.1,
      { walkableOnly: true, ignoreColliderId: v.bodyColliderId },
    );
    const slopePitch = Math.atan2(rearGround - frontGround, halfWheelbase * 2);
    const clampedSlope = THREE.MathUtils.clamp(slopePitch, -0.42, 0.42);
    const accelLean = -throttle * 0.025;
    const targetPitch = clampedSlope + accelLean;
    const leanStrength = v.kind === 'motorbike' ? 0.34 : 0.055;
    const targetRoll =
      (v.kind === 'motorbike' ? 1 : -1) *
      v.steerNorm *
      Math.min(1, absSpeed / 16) *
      leanStrength;

    v.pitch = v.pitch + (targetPitch - v.pitch) * (1 - Math.exp(-12 * dt));
    v.roll = v.roll + (targetRoll - v.roll) * (1 - Math.exp(-10 * dt));

    v.position.copy(_resolvePos);
    v.velocity.set(fwdX * v.speed, _resolveVel.y, fwdZ * v.speed);

    // 4. Visual Pose, Wheels & Lights
    v.group.position.copy(v.position);
    v.group.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');

    v.wheelSpin += (v.speed * dt) / Math.max(0.25, v.wheelRadius);
    for (let w = 0; w < v.wheels.length; w++) {
      const wheel = v.wheels[w];
      wheel.rotation.x = v.wheelSpin;
      // Slight front wheel steer visual (front wheels have positive z local offset)
      if (wheel.position.z > 0.2) {
        wheel.rotation.y = v.steerNorm * 0.36;
      }
    }

    if (v.doorAnimTimer > 0) v.doorAnimTimer = Math.max(0, v.doorAnimTimer - dt);
    const isBraking =
      this.driveInput.handbrake ||
      this.touchDriveInput.handbrake ||
      (throttle < -0.05 && v.speed > 0.4);
    const turnSignal: -1 | 0 | 1 =
      v.steerNorm > 0.25 ? -1 : v.steerNorm < -0.25 ? 1 : 0;
    updateVehicleVisualAnimations(
      v.builtModel,
      {
        elapsedTime: this.elapsedTime,
        speedMs: v.speed,
        dayFactor,
        isBraking,
        isBoosting: isBoost && v.speed > 3.5,
        isParked: false,
        turnSignal,
        doorsOpen: v.doorAnimTimer > 0.12,
        rainWetness,
      },
      dt,
    );
  }

  public submitNightGlowHeadlights(glowPool: NightGlowPool): void {
    const v = this.activeVehicle;
    if (!v || v.isDestroyed) return;
    glowPool.submitHeadlights({
      x: v.position.x,
      y: v.position.y,
      z: v.position.z,
      yaw: v.yaw,
      halfWidth: v.kind === 'motorbike' ? 0.06 : v.width * 0.5,
      halfLength: v.length * 0.5,
      heightOffset: v.kind === 'motorbike' ? 0.74 : 0.64,
      colorHex: 0xf0f9ff,
    });
    if (v.kind === 'coupe' || v.kind === 'motorbike' || v.kind === 'taxi' || v.kind === 'police') {
      const glowHex =
        v.kind === 'coupe'
          ? 0xff2ec4
          : v.kind === 'taxi'
            ? 0xffb703
            : 0x00f0ff;
      glowPool.submitUnderglow(
        v.position.x,
        v.position.y,
        v.position.z,
        glowHex,
        v.kind === 'motorbike' ? 1.85 : 3.4,
      );
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
