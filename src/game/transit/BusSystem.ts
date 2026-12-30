import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { NightGlowPool } from '../world/NightGlowPool';
import {
  PHONIX_ROAD_GRAPH,
  SampledRoadEdge,
  TrafficSignalController,
} from '../world/RoadGraph';
import {
  buildCompositeVehicleMesh,
  getVehicleSeatPoseLocal,
} from '../world/VehicleModels';
import { TRANSIT_SCALE } from '../world/WorldScale';
import { generateNpcAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidRig } from '../npc/HumanoidRig';
import {
  ActiveRideInfo,
  ActiveRideProvider,
  LiveTransitMapMarker,
  RideCameraMode,
  TransitAudioEmitter,
  TransitStopMapMarker,
  TransitStopWaitPoint,
} from './TransitTypes';

interface RouteSegment {
  edgeId: string;
  direction: 1 | -1;
  length: number;
  stopId?: string;
  stopS?: number;
}

interface BusStopSpec {
  id: string;
  name: string;
  edgeId: string;
  direction: 1 | -1;
  fractionS: number;
  routeTag: string;
}

interface BuiltBusStop {
  spec: BusStopSpec;
  edge: SampledRoadEdge;
  stopS: number;
  curbStopPos: THREE.Vector3;
  waitPos: THREE.Vector3;
  approachWaypoints: THREE.Vector3[];
  facingYaw: number;
  shelterGroup: THREE.Group;
  boardingBusCount: number;
}

interface BusRouteSpec {
  id: string;
  name: string;
  lineCode: string;
  colorHex: number;
  segments: { edgeId: string; direction: 1 | -1; stopId?: string }[];
  coachOffsets: number[]; // Initial segment index ratio [0..1)
}

interface ActiveBusCoach {
  id: string;
  routeId: string;
  routeName: string;
  lineCode: string;
  segments: RouteSegment[];
  segIdx: number;
  distanceS: number;
  laneIndex: number;
  curbPullOffset: number;
  group: THREE.Group;
  doorPanel: THREE.Mesh;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  speed: number;
  maxSpeed: number;
  wheelRadius: number;
  width: number;
  height: number;
  length: number;
  colliderId: string;
  dwellTimer: number;
  doorOpenRatio: number;
  lastServedStopId: string | null;
  blockedTimer: number;
  bypassTimer: number;
  cameraMode: RideCameraMode;
  rideProvider: ActiveRideProvider;
  driverRig: HumanoidRig;
  passengerRigs: HumanoidRig[];
  crewAnimAccum: number;
}

const BUS_STOP_SPECS: BusStopSpec[] = [
  {
    id: 'stop-bus-terminal',
    name: 'Central Bus Terminal',
    edgeId: 'st-bus-terminal',
    direction: 1,
    fractionS: 0.52,
    routeTag: 'L1 · L2 · Terminal',
  },
  {
    id: 'stop-univ-north',
    name: 'University North Gate',
    edgeId: 'in-ring-s1',
    direction: 1,
    fractionS: 0.5,
    routeTag: 'L1 · Metro Civic',
  },
  {
    id: 'stop-west-plaza',
    name: 'West Plaza Crossing',
    edgeId: 'in-ring-w2',
    direction: 1,
    fractionS: 0.5,
    routeTag: 'L1 · Metro Civic',
  },
  {
    id: 'stop-hosp-mall',
    name: 'Hospital & Grand Mall',
    edgeId: 'in-ring-n2',
    direction: 1,
    fractionS: 0.54,
    routeTag: 'L1 · Metro Civic',
  },
  {
    id: 'stop-central-metro',
    name: 'Central Metro Interchange',
    edgeId: 'in-ring-e1',
    direction: 1,
    fractionS: 0.42,
    routeTag: 'L1 · Metro Rail',
  },
  {
    id: 'stop-airport-term',
    name: 'PHONIX Airport Concourse',
    edgeId: 'airport-terminal-front',
    direction: 1,
    fractionS: 0.5,
    routeTag: 'L2 · Skyport Express',
  },
  {
    id: 'stop-harbor',
    name: 'Sapphire Harbor Front',
    edgeId: 'bay-approach-w-1',
    direction: 1,
    fractionS: 0.16,
    routeTag: 'L2 · Skyport Express',
  },
  {
    id: 'stop-ind-power',
    name: 'Power Grid Industrial Ave',
    edgeId: 'hwy-east-2',
    direction: 1,
    fractionS: 0.72,
    routeTag: 'L3 · Cross-Country',
  },
  {
    id: 'stop-oakridge',
    name: 'Oakridge Village Square',
    edgeId: 'rd-oakridge-1',
    direction: -1,
    fractionS: 0.48,
    routeTag: 'L3 · Cross-Country',
  },
  {
    id: 'stop-comm-galleria',
    name: 'West Galleria Plaza',
    edgeId: 'hwy-comm-c',
    direction: 1,
    fractionS: 0.52,
    routeTag: 'L4 · East-West Express',
  },
  {
    id: 'stop-comm-market',
    name: 'Mercer Street Market',
    edgeId: 'comm-st-s2',
    direction: 1,
    fractionS: 0.5,
    routeTag: 'L4 · East-West Express',
  },
  {
    id: 'stop-sub-school',
    name: 'Oakwood Village Hub',
    edgeId: 'hwy-sub-e',
    direction: 1,
    fractionS: 0.48,
    routeTag: 'L4 · East-West Express',
  },
  {
    id: 'stop-sub-park',
    name: 'Brookside Park Green',
    edgeId: 'sub-st-s2',
    direction: -1,
    fractionS: 0.5,
    routeTag: 'L4 · East-West Express',
  },
];

const BUS_ROUTES: BusRouteSpec[] = [
  {
    id: 'route-civic-loop',
    name: 'Line 1 · Central Civic Loop',
    lineCode: 'M1',
    colorHex: 0x00b4d8,
    coachOffsets: [0.0, 0.5],
    segments: [
      { edgeId: 'st-bus-terminal', direction: 1, stopId: 'stop-bus-terminal' },
      { edgeId: 'in-bus-link-w', direction: -1 },
      { edgeId: 'in-ring-s1', direction: 1, stopId: 'stop-univ-north' },
      { edgeId: 'in-ring-s2', direction: 1 },
      { edgeId: 'in-ring-w1', direction: 1 },
      { edgeId: 'in-ring-w2', direction: 1, stopId: 'stop-west-plaza' },
      { edgeId: 'in-ring-n1', direction: 1 },
      { edgeId: 'in-ring-n2', direction: 1, stopId: 'stop-hosp-mall' },
      { edgeId: 'in-ring-e1', direction: 1, stopId: 'stop-central-metro' },
      { edgeId: 'conn-out-e1', direction: 1 },
    ],
  },
  {
    id: 'route-skyport-express',
    name: 'Line 2 · Skyport & Harbor Express',
    lineCode: 'A2',
    colorHex: 0x2563ff,
    coachOffsets: [0.08, 0.56],
    segments: [
      { edgeId: 'st-bus-terminal', direction: 1, stopId: 'stop-bus-terminal' },
      { edgeId: 'in-bus-link-w', direction: -1 },
      { edgeId: 'in-ring-s1', direction: 1 },
      { edgeId: 'conn-out-s', direction: 1 },
      { edgeId: 'hwy-south-approach', direction: 1 },
      { edgeId: 'airport-spine-1', direction: 1 },
      { edgeId: 'airport-spine-2', direction: 1 },
      { edgeId: 'airport-terminal-loop-n', direction: 1 },
      { edgeId: 'airport-terminal-front', direction: 1, stopId: 'stop-airport-term' },
      { edgeId: 'airport-terminal-return', direction: 1 },
      { edgeId: 'hwy-se-desert-1b', direction: -1 },
      { edgeId: 'skyway-ramp-e', direction: -1 },
      { edgeId: 'skyway-viaduct', direction: -1 },
      { edgeId: 'skyway-ramp-w', direction: -1 },
      { edgeId: 'hwy-sw-coastal-1b', direction: 1 },
      { edgeId: 'bay-approach-w-1', direction: 1, stopId: 'stop-harbor' },
      { edgeId: 'bay-approach-w-2', direction: 1 },
      { edgeId: 'bay-causeway-bridge', direction: 1 },
      { edgeId: 'bay-approach-e', direction: 1 },
      { edgeId: 'airport-spine-2', direction: -1 },
      { edgeId: 'airport-spine-1', direction: -1 },
      { edgeId: 'hwy-south-approach', direction: -1 },
      { edgeId: 'conn-out-s', direction: -1 },
      { edgeId: 'in-ring-s1', direction: -1 },
      { edgeId: 'in-bus-link-w', direction: 1 },
      { edgeId: 'st-bus-terminal', direction: -1 },
    ],
  },
  {
    id: 'route-cross-country',
    name: 'Line 3 · Heartland & Industrial',
    lineCode: 'X3',
    colorHex: 0xff7b00,
    coachOffsets: [0.22],
    segments: [
      { edgeId: 'conn-out-e2', direction: 1 },
      { edgeId: 'hwy-east-1', direction: 1 },
      { edgeId: 'hwy-east-2', direction: 1, stopId: 'stop-ind-power' },
      { edgeId: 'hwy-east-3', direction: 1 },
      { edgeId: 'ind-ave-560-s', direction: 1 },
      { edgeId: 'ind-south-cross-1', direction: -1 },
      { edgeId: 'ind-ave-440-s', direction: -1 },
      { edgeId: 'hwy-east-2', direction: -1 },
      { edgeId: 'tun-fw-link-e', direction: -1 },
      { edgeId: 'tun-fw-ramp-e', direction: -1 },
      { edgeId: 'tun-fw-bore', direction: -1 },
      { edgeId: 'tun-fw-ramp-w', direction: -1 },
      { edgeId: 'tun-fw-link-w', direction: -1 },
      { edgeId: 'rd-oakridge-3', direction: -1 },
      { edgeId: 'rd-oakridge-2', direction: -1 },
      { edgeId: 'rd-oakridge-1', direction: -1, stopId: 'stop-oakridge' },
      { edgeId: 'hwy-west-2', direction: -1 },
      { edgeId: 'hwy-west-bridge', direction: -1 },
      { edgeId: 'hwy-west-1', direction: -1 },
      { edgeId: 'conn-out-w', direction: -1 },
      { edgeId: 'in-ring-w2', direction: 1 },
      { edgeId: 'in-ring-n1', direction: 1 },
      { edgeId: 'in-ring-n2', direction: 1 },
      { edgeId: 'in-ring-e1', direction: 1 },
      { edgeId: 'conn-out-e1', direction: 1 },
    ],
  },
  {
    id: 'route-east-west-express',
    name: 'Line 4 · Commercial & Suburbs Express',
    lineCode: 'X4',
    colorHex: 0x7c3aed,
    coachOffsets: [0.15, 0.65],
    segments: [
      { edgeId: 'hwy-west-1', direction: 1 },
      { edgeId: 'hwy-west-bridge', direction: 1 },
      { edgeId: 'hwy-west-2', direction: 1 },
      { edgeId: 'hwy-west-3', direction: 1 },
      { edgeId: 'hwy-comm-entry', direction: 1 },
      { edgeId: 'hwy-comm-c', direction: 1, stopId: 'stop-comm-galleria' },
      { edgeId: 'comm-st-cs', direction: 1 },
      { edgeId: 'comm-st-s2', direction: 1, stopId: 'stop-comm-market' },
      { edgeId: 'comm-st-ws', direction: -1 },
      { edgeId: 'hwy-comm-w', direction: -1 },
      { edgeId: 'hwy-comm-c', direction: -1 },
      { edgeId: 'hwy-comm-entry', direction: -1 },
      { edgeId: 'hwy-west-3', direction: -1 },
      { edgeId: 'hwy-west-2', direction: -1 },
      { edgeId: 'hwy-west-bridge', direction: -1 },
      { edgeId: 'hwy-west-1', direction: -1 },
      { edgeId: 'conn-out-w', direction: -1 },
      { edgeId: 'in-ring-w2', direction: 1 },
      { edgeId: 'in-ring-n1', direction: 1 },
      { edgeId: 'in-ring-n2', direction: 1 },
      { edgeId: 'in-ring-e1', direction: 1 },
      { edgeId: 'conn-out-e1', direction: 1 },
      { edgeId: 'conn-out-e2', direction: 1 },
      { edgeId: 'hwy-east-1', direction: 1 },
      { edgeId: 'hwy-east-2', direction: 1 },
      { edgeId: 'hwy-east-3', direction: 1 },
      { edgeId: 'hwy-east-4', direction: 1 },
      { edgeId: 'hwy-east-5', direction: 1 },
      { edgeId: 'hwy-sub-entry', direction: 1 },
      { edgeId: 'hwy-sub-hub', direction: 1 },
      { edgeId: 'hwy-sub-e', direction: 1, stopId: 'stop-sub-school' },
      { edgeId: 'sub-st-es', direction: 1 },
      { edgeId: 'sub-st-s2', direction: -1, stopId: 'stop-sub-park' },
      { edgeId: 'sub-st-cs', direction: -1 },
      { edgeId: 'hwy-sub-hub', direction: -1 },
      { edgeId: 'hwy-sub-entry', direction: -1 },
      { edgeId: 'hwy-east-5', direction: -1 },
      { edgeId: 'hwy-east-4', direction: -1 },
      { edgeId: 'hwy-east-3', direction: -1 },
      { edgeId: 'hwy-east-2', direction: -1 },
      { edgeId: 'hwy-east-1', direction: -1 },
      { edgeId: 'conn-out-e2', direction: -1 },
      { edgeId: 'conn-out-e1', direction: -1 },
      { edgeId: 'in-ring-e1', direction: -1 },
      { edgeId: 'in-ring-n2', direction: -1 },
      { edgeId: 'in-ring-n1', direction: -1 },
      { edgeId: 'in-ring-w2', direction: -1 },
      { edgeId: 'conn-out-w', direction: 1 },
    ],
  },
];

const _lanePos = new THREE.Vector3();
const _laneDir = new THREE.Vector3();
const _lookPos = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _toObs = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class BusSystem {
  public readonly root = new THREE.Group();
  private readonly stopsRoot = new THREE.Group();
  private readonly stops = new Map<string, BuiltBusStop>();
  private readonly waitPoints: TransitStopWaitPoint[] = [];
  private readonly coaches: ActiveBusCoach[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly assetPool: CharacterAssetPool;
  private readonly ownsAssetPool: boolean;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly signalController?: TrafficSignalController,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixBusSystem';
    this.root.add(this.stopsRoot);
    scene.add(this.root);
    this.ownsAssetPool = !sharedAssetPool;
    this.assetPool = sharedAssetPool ?? new CharacterAssetPool();

    this.buildBusStops();
    this.buildRoutesAndCoaches();
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private buildBusStops(): void {
    const totemAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
    );

    for (const spec of BUS_STOP_SPECS) {
      const edge = PHONIX_ROAD_GRAPH.getEdge(spec.edgeId);
      if (!edge) continue;

      const stopS = edge.totalLength * spec.fractionS;
      const outerLane = Math.max(0, edge.lanesPerDir - 1);
      PHONIX_ROAD_GRAPH.sampleLanePoint(
        edge.def.id,
        spec.direction,
        outerLane,
        stopS,
        _lanePos,
        _laneDir,
      );

      // Right-hand curb perpendicular outward from travel direction
      _rightVec.set(-_laneDir.z, 0, _laneDir.x).normalize();
      const extraToCurb =
        edge.laneWidth * 0.5 + edge.shoulderWidth + 0.15;
      const curbStopPos = _lanePos.clone();
      const shelterCenter = _lanePos
        .clone()
        .addScaledVector(_rightVec, extraToCurb + 1.25);

      const groundY = Math.max(
        shelterCenter.y,
        this.collision.findGroundHeight(
          shelterCenter.x,
          shelterCenter.z,
          0.35,
          shelterCenter.y + 1.5,
          { walkableOnly: true },
        ),
      );
      shelterCenter.y = groundY;

      // Shelter faces toward roadway (-_rightVec)
      const faceYaw = Math.atan2(-_rightVec.x, -_rightVec.z);

      const shelter = new THREE.Group();
      shelter.position.set(shelterCenter.x, groundY, shelterCenter.z);
      shelter.rotation.y = faceYaw;

      const L = TRANSIT_SCALE.busStopShelterLength;
      const D = TRANSIT_SCALE.busStopShelterDepth;

      // Sidewalk shelter concrete pad
      const pad = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(L + 1.6, 0.14, D + 1.2)),
        this.materialLib.sidewalk,
      );
      pad.position.set(0, 0.07, 0.25);
      pad.receiveShadow = true;
      shelter.add(pad);

      // Meridian sleek roof canopy + glowing cyan fascia strip
      const roof = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(L, 0.14, D)),
        this.materialLib.scifiNavyPanel,
      );
      roof.position.set(0, 2.52, -0.1);
      roof.castShadow = true;
      shelter.add(roof);

      const roofTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(L + 0.04, 0.06, 0.08)),
        totemAccentMat,
      );
      roofTrim.position.set(0, 2.52, D * 0.5 - 0.1);
      shelter.add(roofTrim);

      // Back glazed wall + side windbreak
      const backGlass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(L - 0.16, 2.25, 0.07)),
        this.materialLib.glassStorefront,
      );
      backGlass.position.set(0, 1.32, -D * 0.44);
      shelter.add(backGlass);

      const sideGlass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.07, 2.25, D * 0.85)),
        this.materialLib.glassStorefront,
      );
      sideGlass.position.set(-L * 0.48, 1.32, -0.08);
      shelter.add(sideGlass);

      // Steel uprights
      const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 2.45, 8));
      for (const px of [-L * 0.46, 0, L * 0.46]) {
        const post = new THREE.Mesh(postGeo, this.materialLib.darkSteel);
        post.position.set(px, 1.32, -D * 0.44);
        post.castShadow = false;
        shelter.add(post);
      }

      // Bench
      const bench = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.3, 0.1, 0.5)),
        this.materialLib.woodBench,
      );
      bench.position.set(0.2, 0.56, -0.35);
      shelter.add(bench);

      // Transit Totem Pole with glowing cyan bus badge
      const totem = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.45, 2.95, 0.18)),
        this.materialLib.darkSteel,
      );
      totem.position.set(L * 0.5 + 0.55, 1.48, 0.25);
      totem.castShadow = false;
      shelter.add(totem);

      const badge = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.5, 0.55, 0.22)),
        totemAccentMat,
      );
      badge.position.set(L * 0.5 + 0.55, 2.6, 0.25);
      shelter.add(badge);

      // Curb tactile yellow boarding bar
      const tactile = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(L + 1.2, 0.04, 0.42)),
        this.materialLib.tactileYellow,
      );
      tactile.position.set(0, 0.15, D * 0.52);
      shelter.add(tactile);

      this.stopsRoot.add(shelter);

      // Small collider for shelter rear frame (open on street side so NPCs/player walk right under canopy!)
      this.collision.addCenteredBox(
        `busstop-back-${spec.id}`,
        shelterCenter.x - Math.sin(faceYaw) * (D * 0.44),
        groundY,
        shelterCenter.z - Math.cos(faceYaw) * (D * 0.44),
        Math.abs(Math.cos(faceYaw)) * L + 0.35,
        2.5,
        Math.abs(Math.sin(faceYaw)) * L + 0.35,
        { blockCamera: false, tag: 'street_furniture' },
      );

      const waitPos = shelterCenter
        .clone()
        .addScaledVector(_rightVec, 0.15);
      waitPos.y = groundY + 0.14;

      const sideApproach = waitPos
        .clone()
        .addScaledVector(_laneDir, -2.2);
      sideApproach.y = groundY + 0.14;

      const built: BuiltBusStop = {
        spec,
        edge,
        stopS,
        curbStopPos,
        waitPos,
        approachWaypoints: [
          sideApproach,
          waitPos.clone(),
        ],
        facingYaw: faceYaw,
        shelterGroup: shelter,
        boardingBusCount: 0,
      };
      this.stops.set(spec.id, built);

      this.waitPoints.push({
        id: spec.id,
        kind: 'bus',
        position: waitPos,
        facingYaw: faceYaw,
        approachWaypoints: built.approachWaypoints,
        isBoardingOpen: () => built.boardingBusCount > 0,
        onNpcBoarded: () => {},
      });
    }

    mergeStaticGroupMeshes(this.stopsRoot, {
      spatialCellSize: 220,
      trackGeo: this.trackGeo,
    });
  }

  private buildRoutesAndCoaches(): void {
    let coachIdx = 0;

    for (const route of BUS_ROUTES) {
      const segments: RouteSegment[] = [];
      for (const segSpec of route.segments) {
        const edge = PHONIX_ROAD_GRAPH.getEdge(segSpec.edgeId);
        if (!edge) continue;
        let stopS: number | undefined;
        if (segSpec.stopId) {
          const st = this.stops.get(segSpec.stopId);
          if (st) stopS = st.stopS;
        }
        segments.push({
          edgeId: edge.def.id,
          direction: segSpec.direction,
          length: edge.totalLength,
          stopId: segSpec.stopId,
          stopS,
        });
      }
      if (segments.length === 0) continue;

      for (let c = 0; c < route.coachOffsets.length; c++) {
        const offsetFrac = route.coachOffsets[c];
        const segIdx = Math.floor(offsetFrac * segments.length) % segments.length;
        const seg = segments[segIdx];
        const edge = PHONIX_ROAD_GRAPH.getEdge(seg.edgeId)!;
        const laneIndex = Math.max(0, edge.lanesPerDir - 1);
        const startS = seg.direction === 1 ? seg.length * 0.25 : seg.length * 0.75;

        const builtModel = buildCompositeVehicleMesh({
          kind: 'bus',
          colorHex: route.colorHex,
          materials: this.materialLib,
          trackGeo: this.trackGeo,
          trackMat: this.trackMat,
        });

        // Add animated curb-side double sliding passenger doors (local +X when facing +Z? Wait: right side of vehicle facing +Z is -X!)
        // Check: in Three.js vehicle facing +Z with yaw = atan2(dx, dz): local +X is LEFT, local -X is RIGHT!
        const doorGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 2.02, 1.35));
        const doorMat = this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x0f172a,
            roughness: 0.14,
            metalness: 0.25,
            transparent: true,
            opacity: 0.85,
          }),
        );
        const doorPanel = new THREE.Mesh(doorGeo, doorMat);
        doorPanel.position.set(-builtModel.width * 0.5 - 0.02, 1.36, 3.85);
        builtModel.group.add(doorPanel);

        // Soft warm interior passenger cabin strip light
        const cabinStrip = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(1.1, 0.06, 9.6)),
          this.materialLib.warmEmissiveLamp,
        );
        cabinStrip.position.set(0, 2.74, 0);
        builtModel.group.add(cabinStrip);

        PHONIX_ROAD_GRAPH.sampleLanePoint(
          edge.def.id,
          seg.direction,
          laneIndex,
          startS,
          _lanePos,
          _laneDir,
        );

        const pos = _lanePos.clone();
        const yaw = Math.atan2(_laneDir.x, _laneDir.z);
        builtModel.group.position.copy(pos);
        builtModel.group.rotation.y = yaw;
        this.root.add(builtModel.group);

        const id = `transit-bus-${coachIdx++}`;
        const colliderId = `col-${id}`;

        // Uniformed transit bus driver seated at driver wheel + 2 seated commuters
        const seatSpec = getVehicleSeatPoseLocal(
          'bus',
          builtModel.width,
          builtModel.length,
          1,
        );
        const driverBase = generateNpcAppearance(`bus-driver-${coachIdx}`, {
          role: 'commuter',
        });
        const driverRig = new HumanoidRig(
          this.assetPool,
          {
            ...driverBase,
            clothingCategory: 'office',
            shirtColor: 0xe0f2fe,
            jacketColor: 0x0369a1,
            pantsColor: 0x0f172a,
            accentColor: 0x0284c7,
            hasTieOrNeckline: true,
            hasOuterLayer: true,
            accessories: ['cap', 'watch'],
          },
          false,
        );
        driverRig.setCharacterQuality('medium');
        driverRig.setOutlinesActive(false);
        driverRig.setShadowCasting(false);
        driverRig.root.position.set(seatSpec.x, seatSpec.y, seatSpec.z);
        builtModel.group.add(driverRig.root);

        const passengerRigs: HumanoidRig[] = [];
        const seatOffsets: [number, number, number][] = [
          [-0.78, 0.96, 1.3],
          [0.76, 0.96, -1.6],
        ];
        for (let p = 0; p < seatOffsets.length; p++) {
          const pApp = generateNpcAppearance(`bus-rider-${coachIdx}-${p}`, {
            role: 'commuter',
          });
          const pRig = new HumanoidRig(this.assetPool, pApp, false);
          pRig.setCharacterQuality('low');
          pRig.setOutlinesActive(false);
          pRig.setShadowCasting(false);
          pRig.root.position.set(
            seatOffsets[p][0],
            seatOffsets[p][1],
            seatOffsets[p][2],
          );
          builtModel.group.add(pRig.root);
          passengerRigs.push(pRig);
        }

        this.collision.addCenteredBox(
          colliderId,
          pos.x,
          pos.y,
          pos.z,
          builtModel.width,
          builtModel.height,
          builtModel.length,
          { blockCamera: false, tag: 'vehicle' },
        );

        const coach: ActiveBusCoach = {
          id,
          routeId: route.id,
          routeName: route.name,
          lineCode: route.lineCode,
          segments,
          segIdx,
          distanceS: startS,
          laneIndex,
          curbPullOffset: 0,
          group: builtModel.group,
          doorPanel,
          wheels: builtModel.wheels,
          headlightMat: builtModel.headlightMat,
          taillightMat: builtModel.taillightMat,
          position: pos,
          yaw,
          pitch: 0,
          speed: 0,
          maxSpeed: Math.min(18.5, edge.speedLimitMs * 0.88),
          wheelRadius: 0.48,
          width: builtModel.width,
          height: builtModel.height,
          length: builtModel.length,
          colliderId,
          dwellTimer: 0,
          doorOpenRatio: 0,
          lastServedStopId: null,
          blockedTimer: 0,
          bypassTimer: 0,
          cameraMode: 'chase',
          rideProvider: null as unknown as ActiveRideProvider,
          driverRig,
          passengerRigs,
          crewAnimAccum: 0,
        };

        coach.rideProvider = this.createRideProvider(coach);
        this.coaches.push(coach);
      }
    }
  }

  private getNextStopName(coach: ActiveBusCoach): string {
    for (let offset = 0; offset < coach.segments.length; offset++) {
      const idx = (coach.segIdx + offset) % coach.segments.length;
      const seg = coach.segments[idx];
      if (seg.stopId) {
        if (offset === 0 && coach.lastServedStopId === seg.stopId) continue;
        return this.stops.get(seg.stopId)?.spec.name ?? 'Terminus';
      }
    }
    return 'Central Bus Terminal';
  }

  private createRideProvider(coach: ActiveBusCoach): ActiveRideProvider {
    return {
      getRideInfo: (): ActiveRideInfo => ({
        id: coach.id,
        kind: 'bus',
        label: `City Bus ${coach.lineCode}`,
        routeName: coach.routeName,
        nextStop: this.getNextStopName(coach),
        speedMs: coach.speed,
        cameraMode: coach.cameraMode,
      }),
      getSeatPose: (mode, outPos, outLookDir) => {
        const fwdX = Math.sin(coach.yaw);
        const fwdZ = Math.cos(coach.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        if (mode === 'window') {
          // Seated beside right curb-side panoramic window looking out/forward
          outPos.set(
            coach.position.x + rightX * 0.78 + fwdX * 1.6,
            coach.position.y + 1.85,
            coach.position.z + rightZ * 0.78 + fwdZ * 1.6,
          );
          outLookDir.set(fwdX * 0.75 + rightX * 0.66, -0.02, fwdZ * 0.75 + rightZ * 0.66).normalize();
        } else {
          outPos.set(coach.position.x, coach.position.y + 1.4, coach.position.z);
          outLookDir.set(fwdX, 0, fwdZ);
        }
        return { vehicleYaw: coach.yaw, chaseDistance: 12.0 };
      },
      getSafeDisembarkPosition: (outPos) => {
        const fwdX = Math.sin(coach.yaw);
        const fwdZ = Math.cos(coach.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        // Step onto right sidewalk beside front bus door
        const dx = coach.position.x + rightX * (coach.width * 0.5 + 1.4) + fwdX * 2.2;
        const dz = coach.position.z + rightZ * (coach.width * 0.5 + 1.4) + fwdZ * 2.2;
        const gy = this.collision.findGroundHeight(
          dx,
          dz,
          0.35,
          coach.position.y + 1.8,
          { walkableOnly: true },
        );
        outPos.set(dx, gy + 0.08, dz);
        return true;
      },
      toggleCameraMode: () => {
        coach.cameraMode = coach.cameraMode === 'chase' ? 'window' : 'chase';
        return coach.cameraMode;
      },
    };
  }

  public getBoardingPrompt(playerPos: THREE.Vector3): string | null {
    let nearest: ActiveBusCoach | null = null;
    let bestSq = 6.2 * 6.2;
    for (const c of this.coaches) {
      if (c.speed > 3.2) continue;
      if (Math.abs(c.position.y - playerPos.y) > 3.0) continue;
      const dSq =
        (c.position.x - playerPos.x) ** 2 + (c.position.z - playerPos.z) ** 2;
      // Front-half door proximity check
      if (dSq < 7.8 * 7.8 && dSq < bestSq + 16) {
        bestSq = dSq;
        nearest = c;
      }
    }
    if (!nearest) return null;
    return `E · Board ${nearest.lineCode} Bus (${nearest.routeName})`;
  }

  public tryBoardNearest(playerPos: THREE.Vector3): ActiveRideProvider | null {
    let nearest: ActiveBusCoach | null = null;
    let bestSq = 8.2 * 8.2;
    for (const c of this.coaches) {
      if (c.speed > 4.2) continue;
      if (Math.abs(c.position.y - playerPos.y) > 3.2) continue;
      const dSq =
        (c.position.x - playerPos.x) ** 2 + (c.position.z - playerPos.z) ** 2;
      if (dSq < bestSq) {
        bestSq = dSq;
        nearest = c;
      }
    }
    if (!nearest) return null;
    nearest.cameraMode = 'chase';
    return nearest.rideProvider;
  }

  public getStopWaitPoints(): readonly TransitStopWaitPoint[] {
    return this.waitPoints;
  }

  public submitNightGlowHeadlights(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.coaches.length; i++) {
      const c = this.coaches[i];
      if (!c.group.visible) continue;
      glowPool.submitHeadlights({
        x: c.position.x,
        y: c.position.y,
        z: c.position.z,
        yaw: c.yaw,
        halfWidth: c.width * 0.5,
        halfLength: c.length * 0.5,
        heightOffset: 0.72,
        colorHex: 0xb8f4ff,
      });
    }
  }

  public getAudioEmitters(out: TransitAudioEmitter[]): void {
    for (const c of this.coaches) {
      out.push({
        kind: 'bus',
        x: c.position.x,
        y: c.position.y,
        z: c.position.z,
        speed: c.speed,
      });
    }
  }

  public getMapMarkers(): {
    vehicles: LiveTransitMapMarker[];
    stops: TransitStopMapMarker[];
  } {
    const vehicles: LiveTransitMapMarker[] = this.coaches.map((c) => ({
      id: c.id,
      kind: 'bus',
      x: c.position.x,
      z: c.position.z,
      yaw: c.yaw,
      label: `Bus ${c.lineCode}`,
    }));
    const stops: TransitStopMapMarker[] = [];
    for (const st of this.stops.values()) {
      stops.push({
        id: st.spec.id,
        kind: 'bus_stop',
        x: st.waitPos.x,
        z: st.waitPos.z,
        label: st.spec.name,
      });
    }
    return { vehicles, stops };
  }

  public getCoachPositions(): readonly {
    id: string;
    position: THREE.Vector3;
    speed: number;
    width: number;
  }[] {
    return this.coaches;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isRidingBusId: string | null,
    trafficVehicles: readonly {
      id: string;
      position: THREE.Vector3;
      speed: number;
      isParked?: boolean;
      curbOffset?: number;
    }[],
    pedestrianPositions: readonly THREE.Vector3[],
    dynamicProps: readonly DynamicProp[],
    camera?: THREE.Camera,
    dayFactor = 1.0,
  ): void {
    // Reset stop boarding indicators cleanly each frame
    for (const st of this.stops.values()) {
      st.boardingBusCount = 0;
    }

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
    const nightWeight = THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    const headlightIntensity = THREE.MathUtils.lerp(0.6, 2.6, nightWeight);

    for (let i = 0; i < this.coaches.length; i++) {
      const c = this.coaches[i];
      const seg = c.segments[c.segIdx];
      const edge = PHONIX_ROAD_GRAPH.getEdge(seg.edgeId);
      if (!edge) continue;

      // Advance to next segment in closed route loop
      const remDist = seg.direction === 1 ? seg.length - c.distanceS : c.distanceS;
      if (remDist <= 1.1) {
        c.segIdx = (c.segIdx + 1) % c.segments.length;
        const nextSeg = c.segments[c.segIdx];
        const nextEdge = PHONIX_ROAD_GRAPH.getEdge(nextSeg.edgeId);
        if (nextEdge) {
          c.laneIndex = Math.max(0, nextEdge.lanesPerDir - 1);
          c.distanceS =
            nextSeg.direction === 1 ? 1.2 : Math.max(1.2, nextEdge.totalLength - 1.2);
          c.maxSpeed = Math.min(18.5, nextEdge.speedLimitMs * 0.88);
          c.lastServedStopId = null;
        }
      }

      const activeSeg = c.segments[c.segIdx];
      const activeEdge = PHONIX_ROAD_GRAPH.getEdge(activeSeg.edgeId) ?? edge;
      const activeRem =
        activeSeg.direction === 1
          ? activeEdge.totalLength - c.distanceS
          : c.distanceS;
      const arrivalNodeId =
        activeSeg.direction === 1 ? activeEdge.def.toNodeId : activeEdge.def.fromNodeId;
      const arrivalNode = PHONIX_ROAD_GRAPH.getNode(arrivalNodeId);

      // Handle stop dwell & sliding doors
      let waitingAtStop = false;
      let targetCurbOffset = 0;

      if (activeSeg.stopId && activeSeg.stopS !== undefined && c.lastServedStopId !== activeSeg.stopId) {
        const distToStop = (activeSeg.stopS - c.distanceS) * activeSeg.direction;
        if (distToStop > -1.5 && distToStop < 28.0) {
          targetCurbOffset = 0.85 * THREE.MathUtils.clamp(1 - distToStop / 28.0, 0.25, 1.0);
        }
        if (c.dwellTimer > 0) {
          waitingAtStop = true;
          c.dwellTimer -= dt;
          const stopObj = this.stops.get(activeSeg.stopId);
          if (stopObj) stopObj.boardingBusCount++;
          if (c.dwellTimer <= 0) {
            c.lastServedStopId = activeSeg.stopId;
          }
        } else if (Math.abs(distToStop) <= 1.8) {
          waitingAtStop = true;
          c.dwellTimer = 5.2;
          c.speed = 0;
          const stopObj = this.stops.get(activeSeg.stopId);
          if (stopObj) stopObj.boardingBusCount++;
        }
      }

      c.curbPullOffset = THREE.MathUtils.damp(c.curbPullOffset, targetCurbOffset, 4.5, dt);
      const targetDoorOpen = waitingAtStop ? 1 : 0;
      c.doorOpenRatio = THREE.MathUtils.damp(c.doorOpenRatio, targetDoorOpen, 7.5, dt);
      c.doorPanel.position.z = 3.85 - c.doorOpenRatio * 0.95;

      // Sample lane + curb pull-in + lookahead aim
      PHONIX_ROAD_GRAPH.sampleLanePoint(
        activeEdge.def.id,
        activeSeg.direction,
        c.laneIndex,
        c.distanceS,
        _lanePos,
        _laneDir,
      );
      _rightVec.set(-_laneDir.z, 0, _laneDir.x).normalize();
      _lanePos.addScaledVector(_rightVec, c.curbPullOffset);

      const lookDist = THREE.MathUtils.clamp(c.speed * 0.6 + 5.5, 5.5, 12.5);
      if (activeRem > lookDist) {
        const lookS = THREE.MathUtils.clamp(
          c.distanceS + activeSeg.direction * lookDist,
          0,
          activeEdge.totalLength,
        );
        PHONIX_ROAD_GRAPH.sampleLanePoint(
          activeEdge.def.id,
          activeSeg.direction,
          c.laneIndex,
          lookS,
          _lookPos,
          _lookDir,
        );
      } else {
        const nextSeg = c.segments[(c.segIdx + 1) % c.segments.length];
        const nextEdge = PHONIX_ROAD_GRAPH.getEdge(nextSeg.edgeId);
        if (nextEdge) {
          const spill = Math.max(1.0, lookDist - activeRem);
          const nextLane = Math.max(0, nextEdge.lanesPerDir - 1);
          const nextS =
            nextSeg.direction === 1
              ? Math.min(nextEdge.totalLength, spill)
              : Math.max(0, nextEdge.totalLength - spill);
          PHONIX_ROAD_GRAPH.sampleLanePoint(
            nextEdge.def.id,
            nextSeg.direction,
            nextLane,
            nextS,
            _lookPos,
            _lookDir,
          );
        } else {
          _lookPos.copy(_lanePos).addScaledVector(_laneDir, 5.0);
        }
      }

      const dxAim = _lookPos.x - c.position.x;
      const dzAim = _lookPos.z - c.position.z;
      const desiredYaw =
        dxAim * dxAim + dzAim * dzAim > 0.04
          ? Math.atan2(dxAim, dzAim)
          : Math.atan2(_laneDir.x, _laneDir.z);
      const yawDiff = shortestAngleDiff(c.yaw, desiredYaw);
      c.yaw += yawDiff * (1 - Math.exp(-6.2 * dt));

      const targetPitch = Math.asin(THREE.MathUtils.clamp(-_laneDir.y, -0.4, 0.4));
      c.pitch += (targetPitch - c.pitch) * (1 - Math.exp(-10 * dt));

      _fwd.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      let targetSpeed = waitingAtStop ? 0 : c.maxSpeed;

      // Approach stop smooth braking
      if (
        !waitingAtStop &&
        activeSeg.stopId &&
        activeSeg.stopS !== undefined &&
        c.lastServedStopId !== activeSeg.stopId
      ) {
        const distToStop = (activeSeg.stopS - c.distanceS) * activeSeg.direction;
        if (distToStop > 0 && distToStop < 26.0) {
          targetSpeed = Math.min(targetSpeed, Math.max(2.2, distToStop * 0.42));
        }
      }

      // Curve braking
      if (Math.abs(yawDiff) > 0.22) {
        targetSpeed = Math.min(targetSpeed, 6.8);
      }

      // Signal compliance
      if (
        !waitingAtStop &&
        this.signalController &&
        arrivalNode?.kind === 'signalized' &&
        activeRem > 5.0 &&
        activeRem < 28.0
      ) {
        const sig = this.signalController.getState(arrivalNode.id);
        if (sig) {
          const isNS = Math.abs(_laneDir.z) >= Math.abs(_laneDir.x);
          const aspect = isNS ? sig.nsAspect : sig.ewAspect;
          if (aspect === 'red' || (aspect === 'yellow' && activeRem > 12.0)) {
            targetSpeed = activeRem <= 13.0 ? 0 : Math.min(targetSpeed, (activeRem - 10) * 0.65);
          }
        }
      }

      if (c.bypassTimer > 0) c.bypassTimer = Math.max(0, c.bypassTimer - dt);

      // Yield to traffic cars, other buses, and pedestrians (ignore player if riding this bus!)
      if (!waitingAtStop && c.bypassTimer <= 0) {
        for (let k = 0; k < trafficVehicles.length; k++) {
          const tv = trafficVehicles[k];
          if (Math.abs(tv.position.y - c.position.y) > 2.2) continue;
          const dx = tv.position.x - c.position.x;
          const dz = tv.position.z - c.position.z;
          if (dx * dx + dz * dz > 24 * 24) continue;
          _toObs.set(dx, 0, dz);
          const fwdP = _toObs.dot(_fwd);
          const lat = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          const latClear =
            tv.isParked && (tv.curbOffset ?? 0) > 0.6 ? 1.85 : 2.6;
          if (fwdP > 0 && fwdP < 12.5 && lat < latClear) {
            targetSpeed = fwdP < 8.8 ? 0 : Math.min(targetSpeed, tv.speed);
          }
        }
        for (let j = 0; j < this.coaches.length; j++) {
          if (i === j) continue;
          const oc = this.coaches[j];
          if (Math.abs(oc.position.y - c.position.y) > 2.2) continue;
          const dx = oc.position.x - c.position.x;
          const dz = oc.position.z - c.position.z;
          if (dx * dx + dz * dz > 26 * 26) continue;
          _toObs.set(dx, 0, dz);
          const fwdP = _toObs.dot(_fwd);
          const lat = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          if (fwdP > 0 && fwdP < 16.5 && lat < 2.8) {
            targetSpeed = 0;
          }
        }
      }

      const distToRefSq = (c.position.x - refX) ** 2 + (c.position.z - refZ) ** 2;
      if (!waitingAtStop && distToRefSq < 110 * 110) {
        if (
          isRidingBusId !== c.id &&
          Math.abs(playerPos.y - c.position.y) < 2.5
        ) {
          _toObs.subVectors(playerPos, c.position);
          _toObs.y = 0;
          const fwdP = _toObs.dot(_fwd);
          const lat = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          if (fwdP > 1.0 && fwdP < 11.0 && lat < 2.1) {
            targetSpeed = 0;
          }
        }
        for (let p = 0; p < pedestrianPositions.length; p++) {
          const pp = pedestrianPositions[p];
          if (Math.abs(pp.y - c.position.y) > 2.2) continue;
          _toObs.subVectors(pp, c.position);
          _toObs.y = 0;
          const fwdP = _toObs.dot(_fwd);
          const lat = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          if (fwdP > 1.0 && fwdP < 10.5 && lat < 2.0) {
            targetSpeed = 0;
            break;
          }
        }
        for (let d = 0; d < dynamicProps.length; d++) {
          const prop = dynamicProps[d];
          if (Math.abs(prop.mesh.position.y - c.position.y) > 2.4) continue;
          _toObs.subVectors(prop.mesh.position, c.position);
          _toObs.y = 0;
          const fwdP = _toObs.dot(_fwd);
          const lat = Math.abs(_toObs.x * -_fwd.z + _toObs.z * _fwd.x);
          if (fwdP > 1.0 && fwdP < 10.5 + prop.boundingRadius && lat < 1.6 + prop.boundingRadius) {
            targetSpeed = 0;
            break;
          }
        }
      }

      if (!waitingAtStop && c.speed < 0.25) {
        c.blockedTimer += dt;
        if (c.blockedTimer > 15.0) {
          c.blockedTimer = 0;
          c.bypassTimer = 1.6;
        }
      } else {
        c.blockedTimer = 0;
      }

      const accelRate = targetSpeed < c.speed ? 8.5 : 3.2;
      c.speed = THREE.MathUtils.lerp(c.speed, targetSpeed, 1 - Math.exp(-accelRate * dt));
      if (c.speed < 0.05 && targetSpeed === 0) c.speed = 0;

      c.distanceS = THREE.MathUtils.clamp(
        c.distanceS + activeSeg.direction * c.speed * dt,
        0,
        activeEdge.totalLength,
      );

      PHONIX_ROAD_GRAPH.sampleLanePoint(
        activeEdge.def.id,
        activeSeg.direction,
        c.laneIndex,
        c.distanceS,
        _lanePos,
        _laneDir,
      );
      _rightVec.set(-_laneDir.z, 0, _laneDir.x).normalize();
      _lanePos.addScaledVector(_rightVec, c.curbPullOffset);

      c.position.x = THREE.MathUtils.lerp(c.position.x, _lanePos.x, 1 - Math.exp(-8.5 * dt));
      c.position.z = THREE.MathUtils.lerp(c.position.z, _lanePos.z, 1 - Math.exp(-8.5 * dt));

      const targetY = _lanePos.y;
      c.position.y = THREE.MathUtils.lerp(c.position.y, targetY, 1 - Math.exp(-14 * dt));

      // Visibility + frustum culling
      let visible = distToRefSq < 460 * 460 || isRidingBusId === c.id;
      if (visible && hasCamera && distToRefSq > 32 * 32 && isRidingBusId !== c.id) {
        _cullSphere.center.set(c.position.x, c.position.y + 1.5, c.position.z);
        _cullSphere.radius = 7.5;
        visible = _frustum.intersectsSphere(_cullSphere);
      }
      c.group.visible = visible;

      if (visible) {
        c.headlightMat.emissiveIntensity = headlightIntensity;
        c.taillightMat.emissiveIntensity =
          waitingAtStop || targetSpeed < c.speed - 0.5 ? 2.6 : 0.8;
        c.group.position.copy(c.position);
        c.group.rotation.set(c.pitch, c.yaw, 0, 'YXZ');

        const wDelta = (c.speed * dt) / c.wheelRadius;
        for (let w = 0; w < c.wheels.length; w++) {
          c.wheels[w].rotation.x += wDelta;
        }

        const showCrew = distToRefSq < 110 * 110 || isRidingBusId === c.id;
        c.driverRig.root.visible = showCrew;
        for (let p = 0; p < c.passengerRigs.length; p++) {
          c.passengerRigs[p].root.visible = showCrew;
        }
        if (showCrew) {
          const lod: DetailLevel =
            distToRefSq < 28 * 28 ? 0 : distToRefSq < 62 * 62 ? 1 : 2;
          c.crewAnimAccum += dt;
          if (lod === 0 || c.crewAnimAccum >= 0.05) {
            const stepDt = lod === 0 ? dt : c.crewAnimAccum;
            c.crewAnimAccum = 0;
            c.driverRig.setDetailLevel(lod);
            c.driverRig.updatePose(stepDt, 'drive', 0, 0, yawDiff * 1.4);
            for (let p = 0; p < c.passengerRigs.length; p++) {
              c.passengerRigs[p].setDetailLevel(lod);
              c.passengerRigs[p].updatePose(stepDt, 'sit', 0, 0, 0);
            }
          }
        }
      }

      const cos = Math.abs(Math.cos(c.yaw));
      const sin = Math.abs(Math.sin(c.yaw));
      this.collision.updateCenteredBox(
        c.colliderId,
        c.position.x,
        c.position.y,
        c.position.z,
        c.width * cos + c.length * sin,
        c.height,
        c.width * sin + c.length * cos,
      );
    }
  }

  public dispose(): void {
    for (const c of this.coaches) {
      c.driverRig.dispose();
      for (const p of c.passengerRigs) p.dispose();
    }
    if (this.ownsAssetPool) {
      this.assetPool.dispose();
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
