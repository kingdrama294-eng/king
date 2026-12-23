import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { RegionId } from '../types';
import {
  DynamicObjectManager,
  DynamicProp,
  ElectricalTarget,
} from '../world/DynamicObjectManager';
import { RegionTrafficRouteSpec } from '../world/RegionBuilderTypes';
import {
  PHONIX_ROAD_GRAPH,
  SampledRoadEdge,
  TrafficSignalController,
} from '../world/RoadGraph';
import { VEHICLE_BALANCE, VEHICLE_PAINTS } from '../world/VehicleDesignConfig';
import {
  buildCompositeVehicleMesh,
  buildVehicleInstanceTemplate,
  VehicleInstanceTemplate,
  VehicleModelKind,
} from '../world/VehicleModels';
import { TransitAudioEmitter } from '../transit/TransitTypes';
import { NightGlowPool } from '../world/NightGlowPool';
import { getRegionAtPosition } from '../world/WorldRegions';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { TrafficDriverController } from './TrafficDriverController';

export type TrafficVehicleKind =
  | 'compact'
  | 'sedan'
  | 'coupe'
  | 'taxi'
  | 'van'
  | 'suv'
  | 'pickup'
  | 'motorbike'
  | 'hover_scooter'
  | 'bus'
  | 'truck'
  | 'police'
  | 'killa_security'
  | 'ambulance'
  | 'delivery_pod'
  | 'sanitation_truck'
  | 'street_cleaner';

export interface RoadRoute {
  id: string;
  regionId?: RegionId;
  waypoints: THREE.Vector3[];
}

interface TrafficVehicle {
  id: string;
  active: boolean;
  detachedForTk: boolean;
  regionId?: RegionId;
  kind: TrafficVehicleKind;
  baseColorHex: number;
  paintColor: THREE.Color;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  edgeId: string;
  direction: 1 | -1;
  laneIndex: number;
  distanceS: number;
  nextEdgeId: string | null;
  nextDirection: 1 | -1;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  wheelSpin: number;
  speed: number;
  maxSpeed: number;
  wheelRadius: number;
  width: number;
  height: number;
  length: number;
  colliderId: string;
  isStopped: boolean;
  blockedTimer: number;
  yieldBypassTimer: number;
  health: number;
  maxHealth: number;
  isBurning: boolean;
  isWrecked: boolean;
  wreckTimer: number;
  burnFireTimer: number;
  curbOffset: number;
  isParked: boolean;
  tkProp?: DynamicProp;
  electricalTarget?: ElectricalTarget;
  currentLod: 0 | 1 | 2;
}

interface InstancedPartSlot {
  mesh: THREE.InstancedMesh;
  useInstancePaint: boolean;
  baseCastShadow: boolean;
}

interface KindInstanceBatch {
  template: VehicleInstanceTemplate;
  partMeshes: InstancedPartSlot[];
  lod1Meshes: InstancedPartSlot[];
  lod2Meshes: InstancedPartSlot[];
  wheelTireInst: THREE.InstancedMesh;
  wheelRimInst: THREE.InstancedMesh;
  instanceCount: number;
  lod1Count: number;
  lod2Count: number;
  wheelCount: number;
}

const POOL_CAPACITY = 22;
const ACTIVE_BUBBLE_RADIUS = 195;
const SPAWN_MIN_RADIUS = 38;
const SPAWN_MAX_RADIUS = 165;

const _lanePos = new THREE.Vector3();
const _laneDir = new THREE.Vector3();
const _lookPos = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _toObs = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

const _carEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _carQuat = new THREE.Quaternion();
const _carMat = new THREE.Matrix4();
const _unitScale = new THREE.Vector3(1, 1, 1);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _wheelLocalQuat = new THREE.Quaternion();
const _wheelQuat = new THREE.Quaternion();
const _wheelPos = new THREE.Vector3();
const _wheelMat = new THREE.Matrix4();
const _charColor = new THREE.Color(0x1b1918);

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

const FLEET_TEMPLATE_SPECS: {
  kind: TrafficVehicleKind;
  color: number;
  paintIndex: number;
  variantIndex: number;
  speedFactor: number;
  underglowHex?: number;
}[] = [
  { kind: 'sedan', color: VEHICLE_PAINTS[0].hex, paintIndex: 0, variantIndex: 0, speedFactor: 1.0, underglowHex: 0x38bdf8 },
  { kind: 'taxi', color: 0xf59e0b, paintIndex: 3, variantIndex: 0, speedFactor: 0.98, underglowHex: 0x00f0ff },
  { kind: 'compact', color: VEHICLE_PAINTS[4].hex, paintIndex: 4, variantIndex: 1, speedFactor: 0.97 },
  { kind: 'coupe', color: VEHICLE_PAINTS[2].hex, paintIndex: 2, variantIndex: 0, speedFactor: 1.09, underglowHex: 0x7dd3fc },
  { kind: 'hover_scooter', color: VEHICLE_PAINTS[3].hex, paintIndex: 3, variantIndex: 1, speedFactor: 1.04, underglowHex: 0x38bdf8 },
  { kind: 'suv', color: VEHICLE_PAINTS[1].hex, paintIndex: 1, variantIndex: 0, speedFactor: 0.95 },
  { kind: 'delivery_pod', color: VEHICLE_PAINTS[7].hex, paintIndex: 7, variantIndex: 0, speedFactor: 0.72, underglowHex: 0xf97316 },
  { kind: 'pickup', color: VEHICLE_PAINTS[6].hex, paintIndex: 6, variantIndex: 1, speedFactor: 0.93 },
  { kind: 'motorbike', color: VEHICLE_PAINTS[5].hex, paintIndex: 5, variantIndex: 0, speedFactor: 1.14, underglowHex: 0xff2ec4 },
  { kind: 'van', color: VEHICLE_PAINTS[0].hex, paintIndex: 0, variantIndex: 1, speedFactor: 0.86 },
  { kind: 'killa_security', color: 0x1e2430, paintIndex: 1, variantIndex: 0, speedFactor: 1.07, underglowHex: 0xef4444 },
  { kind: 'sedan', color: VEHICLE_PAINTS[5].hex, paintIndex: 5, variantIndex: 2, speedFactor: 0.96 },
  { kind: 'street_cleaner', color: VEHICLE_PAINTS[4].hex, paintIndex: 4, variantIndex: 0, speedFactor: 0.62 },
  { kind: 'police', color: 0x0b1d3a, paintIndex: 2, variantIndex: 0, speedFactor: 1.08, underglowHex: 0x38bdf8 },
  { kind: 'truck', color: VEHICLE_PAINTS[1].hex, paintIndex: 1, variantIndex: 1, speedFactor: 0.78 },
  { kind: 'bus', color: VEHICLE_PAINTS[7].hex, paintIndex: 7, variantIndex: 1, speedFactor: 0.76 },
  { kind: 'coupe', color: VEHICLE_PAINTS[3].hex, paintIndex: 3, variantIndex: 2, speedFactor: 1.06, underglowHex: 0xf97316 },
  { kind: 'sanitation_truck', color: VEHICLE_PAINTS[4].hex, paintIndex: 4, variantIndex: 0, speedFactor: 0.74 },
  { kind: 'ambulance', color: 0xf1f6fc, paintIndex: 0, variantIndex: 0, speedFactor: 1.04 },
  { kind: 'compact', color: VEHICLE_PAINTS[6].hex, paintIndex: 6, variantIndex: 2, speedFactor: 0.96 },
  { kind: 'taxi', color: 0xea9a08, paintIndex: 3, variantIndex: 1, speedFactor: 0.97, underglowHex: 0xffb703 },
  { kind: 'suv', color: VEHICLE_PAINTS[2].hex, paintIndex: 2, variantIndex: 2, speedFactor: 0.95 },
];

export class TrafficManager {
  public readonly root = new THREE.Group();
  public onVehicleBurnTick?: (pos: THREE.Vector3) => void;
  public onVehicleExplode?: (
    pos: THREE.Vector3,
    size: 'medium',
    debrisColor?: number,
  ) => void;
  public onCrashSparks?: (pos: THREE.Vector3) => void;

  private readonly pool: TrafficVehicle[] = [];
  private readonly activeVehicles: TrafficVehicle[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly kindBatches = new Map<TrafficVehicleKind, KindInstanceBatch>();
  private readonly eligibleEdges: SampledRoadEdge[] = [];
  private readonly candidateEdgesScratch: { edge: SampledRoadEdge; distSq: number }[] = [];
  private readonly activeRegions = new Set<RegionId>(['central']);
  private readonly sharedHeadlightMat: THREE.MeshStandardMaterial;
  private readonly sharedTaillightMat: THREE.MeshStandardMaterial;
  private readonly drivers: TrafficDriverController;
  private readonly getEdgeById = (id: string) => PHONIX_ROAD_GRAPH.getEdge(id);
  private signalController?: TrafficSignalController;
  private spawnCooldown = 0;
  private maxActiveTraffic = POOL_CAPACITY;
  private activeBubbleRadius = ACTIVE_BUBBLE_RADIUS;
  private allowVehicleShadows = true;
  private sound?: SoundEffects;
  private hornCooldown = 1.5;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects?: DynamicObjectManager,
    signalController?: TrafficSignalController,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixTraffic';
    scene.add(this.root);
    this.signalController = signalController;
    this.drivers = new TrafficDriverController(scene, collision, sharedAssetPool);

    this.sharedHeadlightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdcf8ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.05,
      }),
    );
    this.sharedTaillightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0xff2446,
        emissiveIntensity: 0.95,
      }),
    );

    for (const edge of PHONIX_ROAD_GRAPH.getEdges()) {
      if (edge.def.roadType !== 'dirt' && edge.totalLength > 12) {
        this.eligibleEdges.push(edge);
      }
    }

    this.buildVehiclePool();
    this.buildInstancedBatches();
    this.seedInitialTraffic();
  }

  public setSignalController(controller: TrafficSignalController): void {
    this.signalController = controller;
  }

  public setSoundEffects(sound: SoundEffects): void {
    this.sound = sound;
  }

  public setDoorApproachCallback(cb: (x: number, z: number) => void): void {
    this.drivers.setDoorApproachCallback(cb);
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  public registerRegionRoutes(
    regionId: RegionId,
    _specs: RegionTrafficRouteSpec[],
  ): void {
    this.activeRegions.add(regionId);
  }

  public unregisterRegionRoutes(regionId: RegionId): void {
    this.activeRegions.delete(regionId);
  }

  private detachVehicleForTelekinesis(vehicleId: string): void {
    const idx = this.pool.findIndex((v) => v.id === vehicleId);
    if (idx < 0) return;
    const v = this.pool[idx];
    v.active = false;
    v.detachedForTk = true;
    this.drivers.onVehicleDisrupted(v);
    if (v.group.parent !== this.root) {
      this.root.add(v.group);
    }
    v.group.visible = true;
    this.rebuildActiveList();
  }

  private registerTrafficVehicleProp(
    vehicleId: string,
    kind: TrafficVehicleKind,
    label: string,
    group: THREE.Group,
    colliderId: string,
    width: number,
    height: number,
    length: number,
  ): { prop?: DynamicProp; electricalTarget?: ElectricalTarget } {
    if (!this.dynamicObjects) return {};

    const isHeavyCoach = kind === 'bus' || kind === 'truck';
    const isMidUtility = kind === 'van' || kind === 'suv' || kind === 'ambulance';

    const prop = this.dynamicObjects.registerProp({
      id: vehicleId,
      name: label,
      mesh: group,
      colliderIds: [colliderId],
      width,
      height,
      depth: length,
      weight: isHeavyCoach ? 7.2 : isMidUtility ? 5.0 : 4.2,
      weightLabel: 'Heavy',
      liftCost: isHeavyCoach ? 40 : 32,
      holdCostPerSec: isHeavyCoach ? 10.5 : 8.5,
      conductive: true,
      chainRadiusBonus: 4.5,
      onBeginLift: () => this.detachVehicleForTelekinesis(vehicleId),
      destruction: {
        flammability: 'vehicle',
        burnHealth: 95,
        debrisColor: 0x374151,
        explosive: { size: 'medium' },
      },
    });

    const electricalTarget = this.dynamicObjects
      .getElectricalTargets()
      .find((t) => t.id === `elec-${vehicleId}`);
    return { prop, electricalTarget };
  }

  private buildVehiclePool(): void {
    for (let i = 0; i < POOL_CAPACITY; i++) {
      const tpl = FLEET_TEMPLATE_SPECS[i % FLEET_TEMPLATE_SPECS.length];
      const built = buildCompositeVehicleMesh({
        kind: tpl.kind as VehicleModelKind,
        colorHex: tpl.color,
        materials: this.materialLib,
        trackGeo: this.trackGeo,
        trackMat: this.trackMat,
        variantIndex: tpl.variantIndex,
        paintIndex: tpl.paintIndex,
      });

      built.group.visible = false;
      // Keep composite group off the scene tree until Telekinesis detaches a car;
      // driving cars render via shared per-kind InstancedMesh batches.
      const vehicleId = `traffic-${i}`;
      const colliderId = `traffic-car-${i}`;
      this.collision.addCenteredBox(
        colliderId,
        0,
        -100,
        0,
        built.width,
        built.height,
        built.length,
        { blockCamera: false, tag: 'traffic' },
      );
      this.collision.setBoxEnabled(colliderId, false);

      const { prop, electricalTarget } = this.registerTrafficVehicleProp(
        vehicleId,
        tpl.kind,
        built.label,
        built.group,
        colliderId,
        built.width,
        built.height,
        built.length,
      );

      this.pool.push({
        id: vehicleId,
        active: false,
        detachedForTk: false,
        kind: tpl.kind,
        baseColorHex: tpl.color,
        paintColor: new THREE.Color(tpl.color),
        group: built.group,
        wheels: built.wheels,
        headlightMat: built.headlightMat,
        taillightMat: built.taillightMat,
        edgeId: 'conn-in-n',
        direction: 1,
        laneIndex: 0,
        distanceS: 0,
        nextEdgeId: null,
        nextDirection: 1,
        position: new THREE.Vector3(0, -100, 0),
        yaw: 0,
        pitch: 0,
        wheelSpin: 0,
        speed: 0,
        maxSpeed: 14 * tpl.speedFactor,
        wheelRadius:
          tpl.kind === 'truck' || tpl.kind === 'bus'
            ? 0.48
            : tpl.kind === 'motorbike'
              ? 0.3
              : 0.34,
        width: built.width,
        height: built.height,
        length: built.length,
        colliderId,
        isStopped: false,
        blockedTimer: 0,
        yieldBypassTimer: 0,
        health: 100,
        maxHealth: 100,
        isBurning: false,
        isWrecked: false,
        wreckTimer: 0,
        burnFireTimer: 0,
        curbOffset: 0,
        isParked: false,
        tkProp: prop,
        electricalTarget,
        currentLod: 0,
      });
      this.drivers.registerVehicle(i, this.pool[this.pool.length - 1]);
    }
  }

  private buildInstancedBatches(): void {
    const sharedMats = {
      tireMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x15171c,
          roughness: 0.86,
          metalness: 0.08,
        }),
      ),
      headlightMat: this.sharedHeadlightMat,
      taillightMat: this.sharedTaillightMat,
      cargoBoxMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xe5e7eb,
          roughness: 0.45,
          metalness: 0.25,
        }),
      ),
      emergencyRedMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 1.45,
        }),
      ),
      emergencyBlueMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          emissive: 0x3b82f6,
          emissiveIntensity: 1.45,
        }),
      ),
    };

    const countByKind = new Map<TrafficVehicleKind, number>();
    for (const v of this.pool) {
      countByKind.set(v.kind, (countByKind.get(v.kind) ?? 0) + 1);
    }

    const identity = new THREE.Matrix4();
    const white = new THREE.Color(0xffffff);

    for (const [kind, maxInstances] of countByKind) {
      const template = buildVehicleInstanceTemplate(
        kind as VehicleModelKind,
        this.materialLib,
        sharedMats,
        this.trackGeo,
        this.trackMat,
      );

      const buildMeshSlots = (
        parts: VehicleInstanceTemplate['parts'],
        allowShadow: boolean,
      ): InstancedPartSlot[] =>
        parts.map((part) => {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, maxInstances);
          inst.castShadow = allowShadow && this.allowVehicleShadows && part.castShadow;
          inst.receiveShadow = part.receiveShadow;
          inst.frustumCulled = false;
          inst.count = 0;
          if (part.useInstancePaint) {
            for (let i = 0; i < maxInstances; i++) {
              inst.setMatrixAt(i, identity);
              inst.setColorAt(i, white);
            }
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          }
          this.root.add(inst);
          return {
            mesh: inst,
            useInstancePaint: part.useInstancePaint,
            baseCastShadow: allowShadow && part.castShadow,
          };
        });

      const partMeshes = buildMeshSlots(template.parts, true);
      const lod1Meshes = buildMeshSlots(template.lod1Parts, false);
      const lod2Meshes = buildMeshSlots(template.lod2Parts, false);

      const maxWheels = Math.max(1, maxInstances * Math.max(1, template.wheelPositions.length));
      const wheelTireInst = new THREE.InstancedMesh(
        template.wheelTireGeo,
        template.tireMat,
        maxWheels,
      );
      wheelTireInst.castShadow = false;
      wheelTireInst.frustumCulled = false;
      wheelTireInst.count = 0;

      const wheelRimInst = new THREE.InstancedMesh(
        template.wheelRimGeo,
        template.rimMat,
        maxWheels,
      );
      wheelRimInst.castShadow = false;
      wheelRimInst.frustumCulled = false;
      wheelRimInst.count = 0;

      this.root.add(wheelTireInst, wheelRimInst);

      this.kindBatches.set(kind, {
        template,
        partMeshes,
        lod1Meshes,
        lod2Meshes,
        wheelTireInst,
        wheelRimInst,
        instanceCount: 0,
        lod1Count: 0,
        lod2Count: 0,
        wheelCount: 0,
      });
    }
  }

  private seedInitialTraffic(): void {
    // Seed up to 14 active vehicles on Central Metropolis roads near spawn
    let poolIdx = 0;
    for (let i = 0; i < this.eligibleEdges.length && poolIdx < 14; i++) {
      const edge = this.eligibleEdges[i];
      const midPt = edge.points[Math.floor(edge.points.length * 0.5)];
      if (Math.hypot(midPt.x, midPt.z) > 165) continue;

      const v = this.pool[poolIdx++];
      const dir: 1 | -1 = edge.def.oneWay ? 1 : poolIdx % 2 === 0 ? 1 : -1;
      const lane = poolIdx % Math.max(1, edge.lanesPerDir);
      const s = edge.totalLength * (0.25 + ((poolIdx * 0.17) % 0.5));
      this.placeVehicleOnEdge(v, edge, dir, lane, s);
    }
    this.rebuildActiveList();
  }

  private placeVehicleOnEdge(
    v: TrafficVehicle,
    edge: SampledRoadEdge,
    direction: 1 | -1,
    laneIndex: number,
    distanceS: number,
  ): void {
    v.active = true;
    v.detachedForTk = false;
    v.edgeId = edge.def.id;
    v.direction = direction;
    v.laneIndex = THREE.MathUtils.clamp(laneIndex, 0, Math.max(0, edge.lanesPerDir - 1));
    v.distanceS = THREE.MathUtils.clamp(distanceS, 2, Math.max(2, edge.totalLength - 2));
    v.nextEdgeId = null;
    v.blockedTimer = 0;
    v.yieldBypassTimer = 0;
    v.health = 100;
    v.maxHealth = 100;
    v.isBurning = false;
    v.isWrecked = false;
    v.wreckTimer = 0;
    v.burnFireTimer = 0;
    v.curbOffset = 0;
    v.isParked = false;
    v.paintColor.setHex(v.baseColorHex);
    this.drivers.onVehicleReset(v, this.pool.indexOf(v));

    PHONIX_ROAD_GRAPH.sampleLanePoint(
      edge.def.id,
      v.direction,
      v.laneIndex,
      v.distanceS,
      _lanePos,
      _laneDir,
    );
    v.position.copy(_lanePos);
    v.yaw = Math.atan2(_laneDir.x, _laneDir.z);
    v.pitch = Math.asin(THREE.MathUtils.clamp(-_laneDir.y, -0.45, 0.45));
    const speedFactor =
      v.kind === 'bus' || v.kind === 'truck'
        ? 0.78
        : v.kind === 'coupe' || v.kind === 'police'
          ? 1.06
          : 0.96;
    v.maxSpeed = Math.min(24.5, edge.speedLimitMs * speedFactor);
    v.speed = v.maxSpeed * 0.65;

    v.group.position.copy(v.position);
    v.group.rotation.set(v.pitch, v.yaw, 0, 'YXZ');
    // Driving vehicles are drawn via per-model InstancedMesh batches
    v.group.visible = false;
    this.collision.setBoxEnabled(v.colliderId, true);
    this.collision.updateCenteredBox(
      v.colliderId,
      v.position.x,
      v.position.y,
      v.position.z,
      v.width,
      v.height,
      v.length,
    );
  }

  private deactivateVehicle(v: TrafficVehicle): void {
    v.active = false;
    v.curbOffset = 0;
    v.isParked = false;
    v.group.visible = false;
    if (v.group.parent === this.root) {
      this.root.remove(v.group);
    }
    v.speed = 0;
    v.position.set(0, -100, 0);
    v.group.position.set(0, -100, 0);
    this.collision.setBoxEnabled(v.colliderId, false);
  }

  public setQualitySettings(
    maxActiveTraffic: number,
    bubbleRadius: number,
    allowShadows: boolean,
  ): void {
    this.maxActiveTraffic = THREE.MathUtils.clamp(maxActiveTraffic, 4, POOL_CAPACITY);
    this.activeBubbleRadius = Math.max(85, bubbleRadius);
    this.allowVehicleShadows = allowShadows;

    for (const batch of this.kindBatches.values()) {
      for (let p = 0; p < batch.partMeshes.length; p++) {
        const pm = batch.partMeshes[p];
        pm.mesh.castShadow = allowShadows && pm.baseCastShadow;
      }
    }

    if (this.activeVehicles.length > this.maxActiveTraffic) {
      for (let i = this.activeVehicles.length - 1; i >= this.maxActiveTraffic; i--) {
        this.deactivateVehicle(this.activeVehicles[i]);
      }
      this.rebuildActiveList();
    }
  }

  private rebuildActiveList(): void {
    this.activeVehicles.length = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) {
        this.activeVehicles.push(this.pool[i]);
      }
    }
  }

  private pickNextEdgeAtNode(
    currentEdge: SampledRoadEdge,
    currentDir: 1 | -1,
    arrivalNodeId: string,
    seedHint: number,
  ): { edge: SampledRoadEdge; direction: 1 | -1 } | null {
    const connectedIds = PHONIX_ROAD_GRAPH.getConnectedEdgeIds(arrivalNodeId);
    if (connectedIds.length === 0) return null;

    const options: { edge: SampledRoadEdge; direction: 1 | -1 }[] = [];
    for (let i = 0; i < connectedIds.length; i++) {
      const eid = connectedIds[i];
      const e = PHONIX_ROAD_GRAPH.getEdge(eid);
      if (!e || e.def.roadType === 'dirt') continue;
      if (eid === currentEdge.def.id) continue;

      if (e.def.fromNodeId === arrivalNodeId) {
        options.push({ edge: e, direction: 1 });
      } else if (e.def.toNodeId === arrivalNodeId && !e.def.oneWay) {
        options.push({ edge: e, direction: -1 });
      }
    }

    const arrivalNode = PHONIX_ROAD_GRAPH.getNode(arrivalNodeId);

    if (options.length === 0 || arrivalNode?.kind === 'cul_de_sac') {
      if (!currentEdge.def.oneWay) {
        return {
          edge: currentEdge,
          direction: currentDir === 1 ? -1 : 1,
        };
      }
      if (options.length === 0) return null;
    }

    const sameCategory: typeof options = [];
    const arterial: typeof options = [];
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      if (opt.edge.def.roadType === currentEdge.def.roadType) {
        sameCategory.push(opt);
      }
      if (
        opt.edge.def.roadType === 'highway' ||
        opt.edge.def.roadType === 'avenue' ||
        opt.edge.def.roadType === 'ramp'
      ) {
        arterial.push(opt);
      }
    }

    const roll = Math.abs(seedHint) % 10;
    if (sameCategory.length > 0 && roll < 5) {
      return sameCategory[Math.abs(seedHint) % sameCategory.length];
    }
    if (arterial.length > 0 && roll < 8) {
      return arterial[Math.abs(seedHint) % arterial.length];
    }
    return options[Math.abs(seedHint) % options.length];
  }

  private computeTargetVehicleCount(timeOfDayHours: number): number {
    const isRush =
      (timeOfDayHours >= 7 && timeOfDayHours <= 9.5) ||
      (timeOfDayHours >= 16 && timeOfDayHours <= 19.5);
    const isNight = timeOfDayHours < 5.5 || timeOfDayHours >= 22;
    const base = isRush ? 15 : isNight ? 10 : 14;
    return Math.min(this.maxActiveTraffic, base);
  }

  private maintainSpawnBubble(
    dt: number,
    refX: number,
    refZ: number,
    targetCount: number,
  ): void {
    this.spawnCooldown = Math.max(0, this.spawnCooldown - dt);
    if (this.spawnCooldown > 0) return;
    this.spawnCooldown = 0.4;

    const bubbleSq = this.activeBubbleRadius * this.activeBubbleRadius;
    const maxSpawnR = Math.min(SPAWN_MAX_RADIUS, this.activeBubbleRadius - 22);
    const minSpawnSq = SPAWN_MIN_RADIUS * SPAWN_MIN_RADIUS;
    const maxSpawnSq = maxSpawnR * maxSpawnR;

    let recycledAny = false;
    for (let i = 0; i < this.pool.length; i++) {
      const v = this.pool[i];
      // Reclaim idle TK-thrown vehicles once they settle far away from the camera
      if (v.detachedForTk) {
        if (v.tkProp && (v.tkProp.isHeld || v.tkProp.isSimulating)) continue;
        const dSq = (v.group.position.x - refX) ** 2 + (v.group.position.z - refZ) ** 2;
        if (dSq > bubbleSq) {
          v.detachedForTk = false;
          this.deactivateVehicle(v);
          recycledAny = true;
        }
        continue;
      }
      if (!v.active) continue;
      const dSq = (v.position.x - refX) ** 2 + (v.position.z - refZ) ** 2;
      if (dSq > bubbleSq) {
        this.deactivateVehicle(v);
        recycledAny = true;
      }
    }
    if (recycledAny) this.rebuildActiveList();

    if (this.activeVehicles.length >= targetCount) return;

    this.candidateEdgesScratch.length = 0;
    const maxMidCheck = maxSpawnR + 110;
    for (let i = 0; i < this.eligibleEdges.length; i++) {
      const edge = this.eligibleEdges[i];
      const mid = edge.points[Math.floor(edge.points.length * 0.5)];
      if (Math.abs(mid.x - refX) > maxMidCheck || Math.abs(mid.z - refZ) > maxMidCheck) {
        continue;
      }
      const dSq = (mid.x - refX) ** 2 + (mid.z - refZ) ** 2;
      if (dSq >= minSpawnSq && dSq <= maxSpawnSq) {
        this.candidateEdgesScratch.push({ edge, distSq: dSq });
      }
    }

    if (this.candidateEdgesScratch.length === 0) return;

    const regionId = getRegionAtPosition(refX, refZ).id;
    let spawned = 0;
    let attempts = 0;
    while (spawned < 3 && attempts < 6 && this.activeVehicles.length + spawned < targetCount) {
      attempts++;
      let chosen: TrafficVehicle | null = null;
      let fallback: TrafficVehicle | null = null;
      for (let i = 0; i < this.pool.length; i++) {
        const v = this.pool[i];
        if (
          v.active ||
          v.detachedForTk ||
          (v.electricalTarget && v.electricalTarget.overloadTimer > 0)
        ) {
          continue;
        }
        if (!fallback) fallback = v;
        const matchesRegion =
          regionId === 'suburbs'
            ? v.kind === 'sedan' || v.kind === 'suv' || v.kind === 'van' || v.kind === 'motorbike'
            : regionId === 'commercial'
              ? v.kind === 'coupe' || v.kind === 'sedan' || v.kind === 'van' || v.kind === 'taxi' || v.kind === 'motorbike'
              : regionId === 'central'
                ? v.kind === 'taxi' || v.kind === 'sedan' || v.kind === 'bus' || v.kind === 'police' || v.kind === 'coupe' || v.kind === 'motorbike'
                : true;
        if (matchesRegion) {
          chosen = v;
          break;
        }
      }
      const v = chosen ?? fallback;
      if (!v) break;

      const pick =
        this.candidateEdgesScratch[
          Math.floor(Math.random() * this.candidateEdgesScratch.length)
        ].edge;
      const dir: 1 | -1 = pick.def.oneWay ? 1 : Math.random() < 0.5 ? 1 : -1;
      const lane = Math.floor(Math.random() * Math.max(1, pick.lanesPerDir));
      const s = dir === 1 ? 6 : Math.max(4, pick.totalLength - 6);

      PHONIX_ROAD_GRAPH.sampleLanePoint(pick.def.id, dir, lane, s, _lanePos, _laneDir);
      let clear = true;
      for (let k = 0; k < this.activeVehicles.length; k++) {
        const o = this.activeVehicles[k];
        if (
          Math.abs(o.position.y - _lanePos.y) < 2.2 &&
          (o.position.x - _lanePos.x) ** 2 + (o.position.z - _lanePos.z) ** 2 < 16 * 16
        ) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      this.placeVehicleOnEdge(v, pick, dir, lane, s);
      spawned++;
    }

    if (spawned > 0) this.rebuildActiveList();
  }

  public getVehicleCount(): number {
    return this.activeVehicles.length;
  }

  public getVehicles(): readonly {
    id: string;
    position: THREE.Vector3;
    speed: number;
    isStopped: boolean;
  }[] {
    return this.activeVehicles;
  }

  public getWalkingDriverPositions(): readonly THREE.Vector3[] {
    return this.drivers.getWalkingDriverPositions();
  }

  public findNearestVehicle(
    pos: THREE.Vector3,
    maxDist = 4.4,
  ): {
    id: string;
    kind: TrafficVehicleKind;
    distance: number;
    position: THREE.Vector3;
  } | null {
    let best: TrafficVehicle | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];
      if (!v.active || v.detachedForTk || v.isWrecked) continue;
      if (Math.abs(v.position.y - pos.y) > 2.6) continue;
      const dx = v.position.x - pos.x;
      const dz = v.position.z - pos.z;
      const dSq = dx * dx + dz * dz;
      const reach = maxDist + Math.max(v.width, v.length) * 0.42;
      if (dSq <= reach * reach && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = v;
      }
    }
    if (!best) return null;
    return {
      id: best.id,
      kind: best.kind,
      distance: Math.sqrt(bestDistSq),
      position: best.position,
    };
  }

  public igniteInRadius(
    origin: THREE.Vector3,
    radius: number,
    heat: number,
  ): void {
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];
      if (!v.active || v.isWrecked) continue;
      const dx = v.position.x - origin.x;
      const dz = v.position.z - origin.z;
      const reach = radius + Math.max(v.width, v.length) * 0.45;
      if (dx * dx + dz * dz <= reach * reach && Math.abs(v.position.y - origin.y) < 5.5) {
        v.health = Math.max(1, v.health - heat * 0.45);
        if (!v.isBurning) {
          v.isBurning = true;
          v.burnFireTimer = 0;
          this.onVehicleBurnTick?.(v.position);
        }
      }
    }
  }

  public applyExplosionBlast(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    _impulse: number,
  ): void {
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];
      if (!v.active || v.isWrecked) continue;
      const dx = v.position.x - origin.x;
      const dy = v.position.y - origin.y;
      const dz = v.position.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      const reach = radius + Math.max(v.width, v.length) * 0.5;
      if (dist > reach) continue;

      const falloff = Math.max(0.2, 1 - dist / reach);
      v.health -= damage * falloff;
      v.speed *= 0.25;
      if (v.health <= 0) {
        v.health = 0;
        v.isBurning = false;
        v.isWrecked = true;
        v.wreckTimer = 8.5;
        v.speed = 0;
        v.paintColor.setHex(0x18181b);
        this.onVehicleExplode?.(v.position.clone(), 'medium', v.baseColorHex);
      } else if (v.health <= 58 && !v.isBurning) {
        v.isBurning = true;
        v.burnFireTimer = 0;
        this.onVehicleBurnTick?.(v.position);
      }
    }
  }

  public claimVehicleForPlayer(
    pos: THREE.Vector3,
    maxDist = 4.6,
  ): {
    kind: VehicleModelKind;
    colorHex: number;
    position: THREE.Vector3;
    yaw: number;
    pitch: number;
    speed: number;
    width: number;
    height: number;
    length: number;
    wheelRadius: number;
  } | null {
    let best: TrafficVehicle | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];
      if (!v.active || v.detachedForTk || v.isWrecked) continue;
      if (Math.abs(v.position.y - pos.y) > 2.6) continue;
      const dx = v.position.x - pos.x;
      const dz = v.position.z - pos.z;
      const dSq = dx * dx + dz * dz;
      const reach = maxDist + Math.max(v.width, v.length) * 0.42;
      if (dSq <= reach * reach && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = v;
      }
    }
    if (!best) return null;

    const snapshot = {
      kind: best.kind as VehicleModelKind,
      colorHex: best.paintColor.getHex(),
      position: best.position.clone(),
      yaw: best.yaw,
      pitch: best.pitch,
      speed: best.speed,
      width: best.width,
      height: best.height,
      length: best.length,
      wheelRadius: best.wheelRadius,
    };

    this.drivers.onVehicleClaimed(best);
    this.deactivateVehicle(best);
    this.rebuildActiveList();
    return snapshot;
  }

  public submitNightGlowHeadlights(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];
      if (!v.active || v.isWrecked || v.isParked) continue;
      glowPool.submitHeadlights({
        x: v.position.x,
        y: v.position.y,
        z: v.position.z,
        yaw: v.yaw,
        halfWidth: v.kind === 'motorbike' ? 0.06 : v.width * 0.5,
        halfLength: v.length * 0.5,
        heightOffset: v.kind === 'motorbike' ? 0.72 : 0.62,
        colorHex: 0xf0f9ff,
      });
      if (
        v.kind === 'coupe' ||
        v.kind === 'motorbike' ||
        v.kind === 'taxi' ||
        v.kind === 'police'
      ) {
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
          v.kind === 'motorbike' ? 1.85 : 3.2,
        );
      }
    }
  }

  public getAudioEmitters(out: TransitAudioEmitter[]): void {
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];
      if (!v.active) continue;
      out.push({
        kind: 'traffic',
        x: v.position.x,
        y: v.position.y,
        z: v.position.z,
        speed: v.speed,
      });
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    pedestrianPositions: readonly THREE.Vector3[],
    enemyPositions: readonly THREE.Vector3[],
    dynamicProps: readonly DynamicProp[],
    camera?: THREE.Camera,
    timeOfDayHours = 14.0,
    dayFactor = 1.0,
    extraVehicleObstacles: readonly {
      position: THREE.Vector3;
      speed: number;
      width?: number;
    }[] = [],
  ): void {
    const hasCamera = Boolean(camera);
    if (camera) {
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
    }
    const refX = camera ? camera.position.x : playerPos.x;
    const refZ = camera ? camera.position.z : playerPos.z;
    this.hornCooldown = Math.max(0, this.hornCooldown - dt);

    const targetCount = this.computeTargetVehicleCount(timeOfDayHours);
    this.maintainSpawnBubble(dt, refX, refZ, targetCount);

    const nightWeight = THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    const animCfg = VEHICLE_BALANCE.animation;
    this.sharedHeadlightMat.emissiveIntensity = THREE.MathUtils.lerp(
      animCfg.nightEmissiveDayBase,
      animCfg.nightEmissiveNightMax,
      nightWeight,
    );
    this.sharedTaillightMat.emissiveIntensity = THREE.MathUtils.lerp(
      animCfg.tailIdleEmissive * 0.72,
      animCfg.nightEmissiveNightMax * 0.75,
      nightWeight,
    );

    for (const batch of this.kindBatches.values()) {
      batch.instanceCount = 0;
      batch.lod1Count = 0;
      batch.lod2Count = 0;
      batch.wheelCount = 0;
    }

    let needRebuild = false;
    for (let i = 0; i < this.activeVehicles.length; i++) {
      const v = this.activeVehicles[i];

      if (v.isWrecked) {
        v.speed = 0;
        v.wreckTimer -= dt;
        if (v.wreckTimer <= 0) {
          this.deactivateVehicle(v);
          needRebuild = true;
          continue;
        }
        v.paintColor.setHex(0x18181b);
        const distToWreckSq = (v.position.x - refX) ** 2 + (v.position.z - refZ) ** 2;
        let wreckVisible = distToWreckSq < 205 * 205;
        if (wreckVisible && hasCamera && distToWreckSq > 26 * 26) {
          _cullSphere.center.set(v.position.x, v.position.y + 1.2, v.position.z);
          _cullSphere.radius = v.length * 0.65;
          wreckVisible = _frustum.intersectsSphere(_cullSphere);
        }
        if (wreckVisible) {
          const batch = this.kindBatches.get(v.kind);
          if (batch && batch.instanceCount < this.pool.length) {
            const slot = batch.instanceCount++;
            _carEuler.set(v.pitch, v.yaw, 0.08, 'YXZ');
            _carQuat.setFromEuler(_carEuler);
            _carMat.compose(v.position, _carQuat, _unitScale);
            for (let p = 0; p < batch.partMeshes.length; p++) {
              const pm = batch.partMeshes[p];
              pm.mesh.setMatrixAt(slot, _carMat);
              if (pm.useInstancePaint) {
                pm.mesh.setColorAt(slot, v.paintColor);
              }
            }
          }
        }
        continue;
      }

      if (v.isBurning) {
        v.health -= dt * 11.5;
        v.burnFireTimer -= dt;
        if (v.burnFireTimer <= 0) {
          v.burnFireTimer = 0.55;
          this.onVehicleBurnTick?.(v.position);
        }
        const charT = THREE.MathUtils.clamp(1 - v.health / v.maxHealth, 0, 0.9);
        v.paintColor.setHex(v.baseColorHex).lerp(_charColor, charT);
        if (v.health <= 0) {
          v.health = 0;
          v.isBurning = false;
          v.isWrecked = true;
          v.wreckTimer = 8.5;
          v.speed = 0;
          v.paintColor.setHex(0x18181b);
          this.onVehicleExplode?.(v.position.clone(), 'medium', v.baseColorHex);
          continue;
        }
      }

      const edge = PHONIX_ROAD_GRAPH.getEdge(v.edgeId);
      if (!edge) {
        this.deactivateVehicle(v);
        needRebuild = true;
        continue;
      }

      const arrivalNodeId =
        v.direction === 1 ? edge.def.toNodeId : edge.def.fromNodeId;
      const arrivalNode = PHONIX_ROAD_GRAPH.getNode(arrivalNodeId);
      const remDist =
        v.direction === 1 ? edge.totalLength - v.distanceS : v.distanceS;

      if (!v.nextEdgeId) {
        const chosen = this.pickNextEdgeAtNode(
          edge,
          v.direction,
          arrivalNodeId,
          i + Math.floor(v.distanceS),
        );
        if (chosen) {
          v.nextEdgeId = chosen.edge.def.id;
          v.nextDirection = chosen.direction;
        }
      }

      if (remDist <= 1.25 && v.nextEdgeId) {
        const nextEdge = PHONIX_ROAD_GRAPH.getEdge(v.nextEdgeId);
        if (nextEdge) {
          v.edgeId = nextEdge.def.id;
          v.direction = v.nextDirection;
          v.laneIndex = Math.min(v.laneIndex, Math.max(0, nextEdge.lanesPerDir - 1));
          v.distanceS =
            v.direction === 1 ? 1.5 : Math.max(1.5, nextEdge.totalLength - 1.5);
          v.nextEdgeId = null;
          const sf =
            v.kind === 'bus' || v.kind === 'truck'
              ? 0.78
              : v.kind === 'coupe' || v.kind === 'police'
                ? 1.06
                : 0.96;
          v.maxSpeed = Math.min(24.5, nextEdge.speedLimitMs * sf);
        }
      }

      const activeEdge = PHONIX_ROAD_GRAPH.getEdge(v.edgeId) ?? edge;
      const activeRem =
        v.direction === 1 ? activeEdge.totalLength - v.distanceS : v.distanceS;

      PHONIX_ROAD_GRAPH.sampleLanePoint(
        activeEdge.def.id,
        v.direction,
        v.laneIndex,
        v.distanceS,
        _lanePos,
        _laneDir,
      );

      const lookDist = THREE.MathUtils.clamp(v.speed * 0.55 + 4.5, 4.5, 11.5);
      if (activeRem > lookDist || !v.nextEdgeId) {
        const lookS = THREE.MathUtils.clamp(
          v.distanceS + v.direction * lookDist,
          0,
          activeEdge.totalLength,
        );
        PHONIX_ROAD_GRAPH.sampleLanePoint(
          activeEdge.def.id,
          v.direction,
          v.laneIndex,
          lookS,
          _lookPos,
          _lookDir,
        );
      } else {
        const nextEdge = PHONIX_ROAD_GRAPH.getEdge(v.nextEdgeId);
        if (nextEdge) {
          const spill = Math.max(1.0, lookDist - activeRem);
          const nextLane = Math.min(v.laneIndex, Math.max(0, nextEdge.lanesPerDir - 1));
          const nextS =
            v.nextDirection === 1
              ? Math.min(nextEdge.totalLength, spill)
              : Math.max(0, nextEdge.totalLength - spill);
          PHONIX_ROAD_GRAPH.sampleLanePoint(
            nextEdge.def.id,
            v.nextDirection,
            nextLane,
            nextS,
            _lookPos,
            _lookDir,
          );
        } else {
          _lookPos.copy(_lanePos).addScaledVector(_laneDir, 4.0);
        }
      }

      const driveInstr = this.drivers.getVehicleDriveInstruction(v.id);
      v.curbOffset = THREE.MathUtils.lerp(
        v.curbOffset,
        driveInstr.desiredCurbOffset,
        1 - Math.exp(-5.0 * dt),
      );

      if (driveInstr.freezePosition) {
        v.speed = 0;
        v.isStopped = true;
        v.blockedTimer = 0;
      }

      const dxAim = _lookPos.x - v.position.x + (-_laneDir.z) * v.curbOffset;
      const dzAim = _lookPos.z - v.position.z + _laneDir.x * v.curbOffset;
      const desiredYaw =
        dxAim * dxAim + dzAim * dzAim > 0.04
          ? Math.atan2(dxAim, dzAim)
          : Math.atan2(_laneDir.x, _laneDir.z);
      const yawDiff = shortestAngleDiff(v.yaw, desiredYaw);
      if (!driveInstr.freezePosition) {
        v.yaw += yawDiff * (1 - Math.exp(-7.5 * dt));

        const targetPitch = Math.asin(THREE.MathUtils.clamp(-_laneDir.y, -0.45, 0.45));
        v.pitch += (targetPitch - v.pitch) * (1 - Math.exp(-10 * dt));
      }

      _fwd.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));

      const distToRefSq =
        (v.position.x - refX) ** 2 + (v.position.z - refZ) ** 2;
      const nearActorChecks = distToRefSq < 110 * 110;

      if (v.yieldBypassTimer > 0) {
        v.yieldBypassTimer = Math.max(0, v.yieldBypassTimer - dt);
      }

      let targetSpeed = driveInstr.freezePosition ? 0 : v.maxSpeed;
      if (driveInstr.targetSpeedCap !== null) {
        targetSpeed = Math.min(targetSpeed, driveInstr.targetSpeedCap);
      }
      if (v.isBurning) {
        targetSpeed = Math.min(targetSpeed, 4.2);
      }
      if (v.electricalTarget && v.electricalTarget.overloadTimer > 0) {
        targetSpeed = 1.2;
      }

      if (Math.abs(yawDiff) > 0.25) {
        targetSpeed = Math.min(targetSpeed, 7.6);
      } else if (Math.abs(yawDiff) > 0.14) {
        targetSpeed = Math.min(targetSpeed, 11.2);
      }

      if (
        this.signalController &&
        arrivalNode?.kind === 'signalized' &&
        activeRem > 5.0 &&
        activeRem < 26.0
      ) {
        const sig = this.signalController.getState(arrivalNode.id);
        if (sig) {
          const isNS = Math.abs(_laneDir.z) >= Math.abs(_laneDir.x);
          const aspect = isNS ? sig.nsAspect : sig.ewAspect;
          if (aspect === 'red' || (aspect === 'yellow' && activeRem > 11.5)) {
            if (activeRem <= 12.0) {
              targetSpeed = 0;
            } else {
              targetSpeed = Math.min(targetSpeed, (activeRem - 9.0) * 0.7);
            }
          }
        }
      }

      if (
        arrivalNode?.kind === 'roundabout' &&
        activeRem < 22.0 &&
        distToRefSq < 150 * 150
      ) {
        targetSpeed = Math.min(targetSpeed, 9.2);
        if (activeRem < 8.5) {
          for (let j = 0; j < this.activeVehicles.length; j++) {
            if (i === j) continue;
            const o = this.activeVehicles[j];
            if (Math.abs(o.position.y - v.position.y) > 2.2) continue;
            const rSq =
              (o.position.x - arrivalNode.x) ** 2 +
              (o.position.z - arrivalNode.z) ** 2;
            if (rSq < 21 * 21 && o.speed > 1.0) {
              targetSpeed = 0;
              break;
            }
          }
        }
      }

      const stopDist = 6.2 + v.length * 0.45;
      const slowDist = stopDist + 10.5;

      if (v.yieldBypassTimer <= 0) {
        for (let j = 0; j < this.activeVehicles.length; j++) {
          if (i === j) continue;
          const other = this.activeVehicles[j];
          if (Math.abs(other.position.y - v.position.y) > 2.2) continue;
          const dx = other.position.x - v.position.x;
          const dz = other.position.z - v.position.z;
          if (dx * dx + dz * dz > slowDist * slowDist) continue;
          _toObs.set(dx, 0, dz);
          const forwardProj = _toObs.dot(_fwd);
          const lateral = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          const latClearance =
            other.isParked && other.curbOffset > 0.6
              ? (v.width + other.width) * 0.38
              : (v.width + other.width) * 0.52 + 0.35;
          if (forwardProj > 0 && lateral < latClearance) {
            if (forwardProj < stopDist) {
              targetSpeed = 0;
              break;
            } else {
              const t = (forwardProj - stopDist) / (slowDist - stopDist);
              targetSpeed = Math.min(targetSpeed, other.speed + t * 5.0);
            }
          }
        }

        if (targetSpeed > 0 && distToRefSq < 150 * 150) {
          for (let j = 0; j < extraVehicleObstacles.length; j++) {
            const obs = extraVehicleObstacles[j];
            if (Math.abs(obs.position.y - v.position.y) > 2.2) continue;
            const dx = obs.position.x - v.position.x;
            const dz = obs.position.z - v.position.z;
            if (dx * dx + dz * dz > (slowDist + 4) * (slowDist + 4)) continue;
            _toObs.set(dx, 0, dz);
            const forwardProj = _toObs.dot(_fwd);
            const lateral = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
            const obsW = obs.width ?? 2.6;
            if (forwardProj > 0 && lateral < (v.width + obsW) * 0.54 + 0.45) {
              if (forwardProj < stopDist + 2.5) {
                targetSpeed = 0;
                break;
              } else {
                const t = (forwardProj - (stopDist + 2.5)) / (slowDist - stopDist);
                targetSpeed = Math.min(targetSpeed, obs.speed + t * 4.5);
              }
            }
          }
        }
      }

      if (
        Math.abs(playerPos.y - v.position.y) < 2.4 &&
        distToRefSq < 120 * 120
      ) {
        _toObs.subVectors(playerPos, v.position);
        _toObs.y = 0;
        const forwardProj = _toObs.dot(_fwd);
        const lateral = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
        if (forwardProj > 0.5 && forwardProj < 9.5 && lateral < 1.9) {
          targetSpeed = forwardProj < 6.0 ? 0 : Math.min(targetSpeed, 3.0);
        }
      }

      if (nearActorChecks) {
        for (let p = 0; p < pedestrianPositions.length; p++) {
          const pedPos = pedestrianPositions[p];
          if (Math.abs(pedPos.y - v.position.y) > 2.2) continue;
          _toObs.subVectors(pedPos, v.position);
          _toObs.y = 0;
          const forwardProj = _toObs.dot(_fwd);
          const lateral = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          if (forwardProj > 0.5 && forwardProj < 7.8 && lateral < 1.85) {
            targetSpeed = 0;
            break;
          }
        }

        for (let e = 0; e < enemyPositions.length; e++) {
          const ePos = enemyPositions[e];
          if (Math.abs(ePos.y - v.position.y) > 2.2) continue;
          _toObs.subVectors(ePos, v.position);
          _toObs.y = 0;
          const forwardProj = _toObs.dot(_fwd);
          const lateral = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          if (forwardProj > 0.5 && forwardProj < 7.5 && lateral < 1.85) {
            targetSpeed = 0;
            break;
          }
        }

        for (let k = 0; k < dynamicProps.length; k++) {
          const prop = dynamicProps[k];
          if (
            prop.id === v.id ||
            Math.abs(prop.mesh.position.y - v.position.y) > 2.4
          ) {
            continue;
          }
          _toObs.subVectors(prop.mesh.position, v.position);
          _toObs.y = 0;
          const forwardProj = _toObs.dot(_fwd);
          const lateral = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          const clearance = 1.15 + prop.boundingRadius;
          if (
            prop.isSimulating &&
            prop.velocity.lengthSq() > 12 * 12 &&
            _toObs.lengthSq() < (clearance + 1.2) ** 2
          ) {
            v.health -= 24;
            this.onCrashSparks?.(v.position);
            if (v.health <= 52 && !v.isBurning) {
              v.isBurning = true;
              v.burnFireTimer = 0;
            }
          }
          if (
            forwardProj > 0.5 &&
            forwardProj < 7.8 + prop.boundingRadius &&
            lateral < clearance
          ) {
            targetSpeed = 0;
            break;
          }
        }
      }

      if (v.yieldBypassTimer > 0 && targetSpeed > 0) {
        targetSpeed = Math.min(targetSpeed, 4.2);
      }

      const accelRate = targetSpeed < v.speed ? 10.5 : 4.2;
      if (!driveInstr.freezePosition) {
        v.speed = THREE.MathUtils.lerp(
          v.speed,
          targetSpeed,
          1 - Math.exp(-accelRate * dt),
        );
        if (v.speed < 0.08 && targetSpeed === 0) {
          v.speed = 0;
        }

        v.isStopped = v.speed < 0.25;
        if (v.isStopped) {
          const prevBlocked = v.blockedTimer;
          v.blockedTimer += dt;
          if (
            prevBlocked < 2.2 &&
            v.blockedTimer >= 2.2 &&
            distToRefSq < 70 * 70 &&
            this.hornCooldown <= 0 &&
            Math.random() < 0.55
          ) {
            this.hornCooldown = 2.8 + Math.random() * 2.5;
            this.sound?.playHorn(undefined, v.position);
          }
          if (v.blockedTimer > 14.0) {
            v.blockedTimer = 0;
            v.yieldBypassTimer = 1.4;
          }
        } else {
          v.blockedTimer = 0;
        }

        const stepS = v.speed * dt;
        v.distanceS = THREE.MathUtils.clamp(
          v.distanceS + v.direction * stepS,
          0,
          activeEdge.totalLength,
        );

        PHONIX_ROAD_GRAPH.sampleLanePoint(
          activeEdge.def.id,
          v.direction,
          v.laneIndex,
          v.distanceS,
          _lanePos,
          _laneDir,
        );

        const targetX = _lanePos.x + -_laneDir.z * v.curbOffset;
        const targetZ = _lanePos.z + _laneDir.x * v.curbOffset;

        v.position.x = THREE.MathUtils.lerp(
          v.position.x,
          targetX,
          1 - Math.exp(-9.0 * dt),
        );
        v.position.z = THREE.MathUtils.lerp(
          v.position.z,
          targetZ,
          1 - Math.exp(-9.0 * dt),
        );

        const targetY = _lanePos.y;
        v.position.y = THREE.MathUtils.lerp(
          v.position.y,
          targetY,
          1 - Math.exp(-14 * dt),
        );

        // Keep group transform synced for Telekinesis scanning while hidden
        v.group.position.copy(v.position);
        v.group.rotation.set(v.pitch, v.yaw, 0, 'YXZ');
        v.wheelSpin += (v.speed * dt) / v.wheelRadius;
      }

      let isVisible = true;
      const maxCullSq =
        VEHICLE_BALANCE.lod.maxCullDistanceMeters * VEHICLE_BALANCE.lod.maxCullDistanceMeters;
      if (hasCamera && distToRefSq > 26 * 26) {
        if (distToRefSq > maxCullSq) {
          isVisible = false;
        } else {
          _cullSphere.center.set(v.position.x, v.position.y + 1.2, v.position.z);
          _cullSphere.radius = v.length * 0.65;
          isVisible = _frustum.intersectsSphere(_cullSphere);
        }
      }

      if (isVisible) {
        const batch = this.kindBatches.get(v.kind);
        if (batch) {
          // 3-tier distance LOD selection with hysteresis to avoid popping
          const dist = Math.sqrt(distToRefSq);
          const l1 = VEHICLE_BALANCE.lod.lod1DistanceMeters;
          const l2 = VEHICLE_BALANCE.lod.lod2DistanceMeters;
          const h = VEHICLE_BALANCE.lod.hysteresisMeters;
          if (v.currentLod === 0) {
            if (dist > l2 + h) v.currentLod = 2;
            else if (dist > l1 + h) v.currentLod = 1;
          } else if (v.currentLod === 1) {
            if (dist < l1 - h) v.currentLod = 0;
            else if (dist > l2 + h) v.currentLod = 2;
          } else {
            if (dist < l1 - h) v.currentLod = 0;
            else if (dist < l2 - h) v.currentLod = 1;
          }

          _carEuler.set(v.pitch, v.yaw, 0, 'YXZ');
          _carQuat.setFromEuler(_carEuler);
          _carMat.compose(v.position, _carQuat, _unitScale);

          if (v.currentLod === 0 && batch.instanceCount < this.pool.length) {
            const slot = batch.instanceCount++;
            for (let p = 0; p < batch.partMeshes.length; p++) {
              const pm = batch.partMeshes[p];
              pm.mesh.setMatrixAt(slot, _carMat);
              if (pm.useInstancePaint) {
                pm.mesh.setColorAt(slot, v.paintColor);
              }
            }

            _wheelLocalQuat.setFromAxisAngle(_xAxis, v.wheelSpin);
            _wheelQuat.multiplyQuaternions(_carQuat, _wheelLocalQuat);
            const wheelPositions = batch.template.wheelPositions;
            for (let w = 0; w < wheelPositions.length; w++) {
              _wheelPos.copy(wheelPositions[w]).applyQuaternion(_carQuat).add(v.position);
              _wheelMat.compose(_wheelPos, _wheelQuat, _unitScale);
              const wSlot = batch.wheelCount++;
              batch.wheelTireInst.setMatrixAt(wSlot, _wheelMat);
              batch.wheelRimInst.setMatrixAt(wSlot, _wheelMat);
            }
          } else if (v.currentLod === 1 && batch.lod1Count < this.pool.length) {
            const slot = batch.lod1Count++;
            for (let p = 0; p < batch.lod1Meshes.length; p++) {
              const pm = batch.lod1Meshes[p];
              pm.mesh.setMatrixAt(slot, _carMat);
              if (pm.useInstancePaint) {
                pm.mesh.setColorAt(slot, v.paintColor);
              }
            }
          } else if (batch.lod2Count < this.pool.length) {
            const slot = batch.lod2Count++;
            for (let p = 0; p < batch.lod2Meshes.length; p++) {
              const pm = batch.lod2Meshes[p];
              pm.mesh.setMatrixAt(slot, _carMat);
              if (pm.useInstancePaint) {
                pm.mesh.setColorAt(slot, v.paintColor);
              }
            }
          }
        }
      }

      const cos = Math.abs(Math.cos(v.yaw));
      const sin = Math.abs(Math.sin(v.yaw));
      const effW = v.width * cos + v.length * sin;
      const effD = v.width * sin + v.length * cos;
      this.collision.updateCenteredBox(
        v.colliderId,
        v.position.x,
        v.position.y,
        v.position.z,
        effW,
        v.height,
        effD,
      );
    }

    if (needRebuild) {
      this.rebuildActiveList();
    }

    for (const batch of this.kindBatches.values()) {
      const flushSlots = (slots: InstancedPartSlot[], count: number) => {
        for (let p = 0; p < slots.length; p++) {
          const pm = slots[p];
          pm.mesh.count = count;
          if (count > 0) {
            pm.mesh.instanceMatrix.needsUpdate = true;
            if (pm.useInstancePaint && pm.mesh.instanceColor) {
              pm.mesh.instanceColor.needsUpdate = true;
            }
          }
        }
      };
      flushSlots(batch.partMeshes, batch.instanceCount);
      flushSlots(batch.lod1Meshes, batch.lod1Count);
      flushSlots(batch.lod2Meshes, batch.lod2Count);

      batch.wheelTireInst.count = batch.wheelCount;
      batch.wheelRimInst.count = batch.wheelCount;
      if (batch.wheelCount > 0) {
        batch.wheelTireInst.instanceMatrix.needsUpdate = true;
        batch.wheelRimInst.instanceMatrix.needsUpdate = true;
      }
    }

    this.drivers.update(dt, this.pool, this.getEdgeById, camera, playerPos);
  }

  public dispose(): void {
    this.drivers.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
