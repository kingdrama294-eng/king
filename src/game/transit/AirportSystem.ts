import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { TRANSIT_SCALE, VEHICLE_DIMENSIONS } from '../world/WorldScale';
import { generateNpcAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidRig } from '../npc/HumanoidRig';
import { AirportPassengerSystem } from './AirportPassengerSystem';
import { AirportSecurityFence } from './AirportSecurityFence';
import {
  AirportTerminalBuilder,
  GATE_WORLD_Z,
  TerminalFlightStatusRow,
} from './AirportTerminalBuilder';
import {
  ActiveRideInfo,
  ActiveRideProvider,
  LiveTransitMapMarker,
  RideCameraMode,
  TransitAudioEmitter,
  TransitStopMapMarker,
} from './TransitTypes';

type JetPhase =
  | 'parked_gate'
  | 'pushback'
  | 'taxi_out'
  | 'takeoff_roll'
  | 'circuit'
  | 'final_approach'
  | 'landing_roll'
  | 'taxi_in';

type HeliPhase = 'dwell' | 'climb' | 'cruise' | 'descend';

interface JetAircraft {
  id: string;
  flightCode: string;
  destination: string;
  label: string;
  routeName: string;
  gateIdx: 0 | 1 | 2;
  gateCode: string;
  gatePos: THREE.Vector3;
  gateYaw: number;
  group: THREE.Group;
  turbineSpinners: THREE.Object3D[];
  strobeMat: THREE.MeshStandardMaterial;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  phase: JetPhase;
  phaseTimer: number;
  pathIdx: number;
  activePath: THREE.Vector3[];
  circuitCurve: THREE.CatmullRomCurve3;
  circuitProgress: number;
  crewRigs: HumanoidRig[];
  crewAnimAccum: number;
  cameraMode: RideCameraMode;
  rideProvider: ActiveRideProvider;
}

interface SmallPropAircraft {
  id: string;
  group: THREE.Group;
  propeller: THREE.Object3D;
  pilotRig: HumanoidRig;
  pilotAnimAccum: number;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  curve: THREE.CatmullRomCurve3;
  progress: number;
}

interface ShuttleHelicopter {
  id: string;
  label: string;
  group: THREE.Group;
  mainRotor: THREE.Object3D;
  tailRotor: THREE.Object3D;
  pilotRig: HumanoidRig;
  pilotAnimAccum: number;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  speed: number;
  phase: HeliPhase;
  phaseTimer: number;
  targetPadIdx: 0 | 1; // 0 = Airport Pad, 1 = Hospital Rooftop Pad
  cameraMode: RideCameraMode;
  rideProvider: ActiveRideProvider;
}

const RUNWAY_CENTER_X = 12;
const RUNWAY_CENTER_Z = 670;
const TAXIWAY_X = 50;
const AIRPORT_HELIPAD = new THREE.Vector3(105, 0.25, 495);
const HOSPITAL_HELIPAD = new THREE.Vector3(158, 18.28, -148);

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function createRunwayNumberTexture(numStr: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '900 155px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 128, 134);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AirportSystem {
  public readonly root = new THREE.Group();
  private readonly airfieldStaticRoot = new THREE.Group();
  private readonly securityFence: AirportSecurityFence;
  private readonly terminalBuilder: AirportTerminalBuilder;
  private readonly passengers: AirportPassengerSystem;

  private readonly jets: JetAircraft[] = [];
  private propPlane!: SmallPropAircraft;
  private helicopter!: ShuttleHelicopter;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly runwayEdgeMats: THREE.MeshStandardMaterial[] = [];
  private readonly taxiEdgeMats: THREE.MeshStandardMaterial[] = [];
  private radarSpinner?: THREE.Object3D;
  private windsockPivot?: THREE.Group;
  private windsockCone?: THREE.Mesh;
  private beaconMat?: THREE.MeshStandardMaterial;
  private elapsed = 0;

  private readonly gateParkedFlags: [boolean, boolean, boolean] = [false, false, false];
  private readonly gateTaxiInFlags: [boolean, boolean, boolean] = [false, false, false];
  private readonly flightRowsScratch: TerminalFlightStatusRow[] = [];
  private readonly assetPool: CharacterAssetPool;
  private readonly ownsAssetPool: boolean;
  private refX = 0;
  private refZ = 0;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    sound?: SoundEffects,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixAirportSystem';
    scene.add(this.root);
    this.ownsAssetPool = !sharedAssetPool;
    this.assetPool = sharedAssetPool ?? new CharacterAssetPool();

    // 1. Static Airfield Infrastructure (merged tightly for fast draw calls)
    this.airfieldStaticRoot.name = 'PhonixAirfieldStatic';
    this.root.add(this.airfieldStaticRoot);
    this.buildAirfieldInfrastructure();
    mergeStaticGroupMeshes(this.airfieldStaticRoot, {
      spatialCellSize: 240,
      trackGeo: this.trackGeo,
    });

    // 2. Sealed Security Perimeter Fence + Auto-Opening Checkpoint Gates
    this.securityFence = new AirportSecurityFence(
      this.root,
      this.materialLib,
      this.collision,
      sound,
    );

    // 3. Expanded 2-Story Enterable International Terminal + Jetbridges + Carousels
    this.terminalBuilder = new AirportTerminalBuilder(
      this.root,
      this.materialLib,
      this.collision,
      sound,
    );

    // 4. Living Terminal Passengers, Crew & Apron Support Convoy
    this.passengers = new AirportPassengerSystem(this.root, this.materialLib);

    // 5. Active Flying Aircraft (3 Passenger Jets, Scenic Prop Plane, Med-Air Helicopter)
    this.buildJets();
    this.buildSmallPropPlane();
    this.buildShuttleHelicopter();
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private trackTex = <T extends THREE.Texture>(t: T): T => {
    this.textures.push(t);
    return t;
  };

  private buildAirfieldInfrastructure(): void {
    const rwW = TRANSIT_SCALE.airportRunwayWidth; // 45m
    const rwL = TRANSIT_SCALE.airportRunwayLength; // 420m

    // 1. Main Runway 01 / 19 (x = 12, z in [460, 880])
    const runway = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(rwW, 0.08, rwL)),
      this.materialLib.asphalt,
    );
    runway.position.set(RUNWAY_CENTER_X, 0.02, RUNWAY_CENTER_Z);
    runway.receiveShadow = true;
    this.airfieldStaticRoot.add(runway);

    // Centerline white dashed markings + side edge lines
    const dashGeo = this.trackGeo(new THREE.BoxGeometry(0.95, 0.02, 11.0));
    for (let z = 496; z <= 844; z += 22) {
      const dash = new THREE.Mesh(dashGeo, this.materialLib.roadMarkingWhite);
      dash.position.set(RUNWAY_CENTER_X, 0.068, z);
      this.airfieldStaticRoot.add(dash);
    }
    const edgeStripeGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.02, rwL - 12));
    for (const sx of [-1, 1]) {
      const es = new THREE.Mesh(edgeStripeGeo, this.materialLib.roadMarkingWhite);
      es.position.set(RUNWAY_CENTER_X + sx * (rwW * 0.5 - 1.1), 0.068, RUNWAY_CENTER_Z);
      this.airfieldStaticRoot.add(es);
    }

    // Aiming Point Blocks (1000ft markers) & Touchdown Zone Bars
    const aimGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 0.02, 18.0));
    for (const az of [525, 815]) {
      for (const sx of [-8.5, 8.5]) {
        const aim = new THREE.Mesh(aimGeo, this.materialLib.roadMarkingWhite);
        aim.position.set(RUNWAY_CENTER_X + sx, 0.068, az);
        this.airfieldStaticRoot.add(aim);
      }
    }

    // Threshold piano keys + Runway Designators ("19" North & "01" South)
    const keyGeo = this.trackGeo(new THREE.BoxGeometry(1.5, 0.02, 12.0));
    for (const tz of [468, 872]) {
      for (let kx = -16; kx <= 16; kx += 4) {
        if (Math.abs(kx) < 2) continue;
        const key = new THREE.Mesh(keyGeo, this.materialLib.roadMarkingWhite);
        key.position.set(RUNWAY_CENTER_X + kx, 0.068, tz);
        this.airfieldStaticRoot.add(key);
      }
    }

    const rwy01Tex = this.trackTex(createRunwayNumberTexture('01'));
    const rwy19Tex = this.trackTex(createRunwayNumberTexture('19'));
    for (const [tex, zPos, yaw] of [
      [rwy01Tex, 852, 0],
      [rwy19Tex, 488, Math.PI],
    ] as const) {
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          roughness: 0.85,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const decal = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(14, 14)), mat);
      decal.rotation.x = -Math.PI / 2;
      decal.rotation.z = yaw;
      decal.position.set(RUNWAY_CENTER_X, 0.075, zPos);
      this.airfieldStaticRoot.add(decal);
    }

    // Runway Edge Lights + Red End Stop Lights + PAPI Precision Glideslope Bars
    const rwLightGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 8, 6));
    const rwEdgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 1.4,
      }),
    );
    const apprMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x4ade80,
        emissiveIntensity: 1.8,
      }),
    );
    const papiRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2446,
        emissive: 0xff2446,
        emissiveIntensity: 2.0,
      }),
    );
    this.runwayEdgeMats.push(rwEdgeMat, apprMat, papiRedMat);

    for (let z = 464; z <= 876; z += 26) {
      for (const sx of [-1, 1]) {
        const lm = new THREE.Mesh(rwLightGeo, rwEdgeMat);
        lm.position.set(RUNWAY_CENTER_X + sx * (rwW * 0.5 + 0.6), 0.2, z);
        this.airfieldStaticRoot.add(lm);
      }
    }
    for (const az of [456, 884]) {
      for (let ax = -12; ax <= 12; ax += 6) {
        const am = new THREE.Mesh(rwLightGeo, apprMat);
        am.position.set(RUNWAY_CENTER_X + ax, 0.25, az);
        this.airfieldStaticRoot.add(am);
      }
    }
    // PAPI 4-light boxes left of Runway 01 & Runway 19
    for (const pz of [520, 818]) {
      for (let p = 0; p < 4; p++) {
        const box = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.9, 0.45, 0.7)),
          this.materialLib.darkSteel,
        );
        box.position.set(RUNWAY_CENTER_X - 24.5 - p * 1.1, 0.3, pz);
        const bulb = new THREE.Mesh(
          this.trackGeo(new THREE.SphereGeometry(0.18, 6, 6)),
          p < 2 ? papiRedMat : rwEdgeMat,
        );
        bulb.position.set(RUNWAY_CENTER_X - 24.5 - p * 1.1, 0.36, pz + 0.3);
        this.airfieldStaticRoot.add(box, bulb);
      }
    }

    // 2. Parallel Taxiway (x = 50, width = 18m) + 4 Connectors + Hold-Short Markings
    const taxi = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(18, 0.07, 412)),
      this.materialLib.asphalt,
    );
    taxi.position.set(TAXIWAY_X, 0.015, RUNWAY_CENTER_Z);
    taxi.receiveShadow = true;
    this.airfieldStaticRoot.add(taxi);

    const taxiCenter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.35, 0.02, 404)),
      this.materialLib.roadMarkingAmber,
    );
    taxiCenter.position.set(TAXIWAY_X, 0.055, RUNWAY_CENTER_Z);
    this.airfieldStaticRoot.add(taxiCenter);

    const connGeo = this.trackGeo(new THREE.BoxGeometry(24, 0.07, 18));
    const holdBarGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.02, 16));
    for (const cz of [480, 600, 720, 860]) {
      const conn = new THREE.Mesh(connGeo, this.materialLib.asphalt);
      conn.position.set(40, 0.015, cz);
      conn.receiveShadow = true;
      const holdBar = new THREE.Mesh(holdBarGeo, this.materialLib.roadMarkingAmber);
      holdBar.position.set(39.5, 0.06, cz);
      this.airfieldStaticRoot.add(conn, holdBar);
    }

    const blueTaxiMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.5,
      }),
    );
    this.taxiEdgeMats.push(blueTaxiMat);
    for (let z = 470; z <= 870; z += 32) {
      const bm = new THREE.Mesh(rwLightGeo, blueTaxiMat);
      bm.position.set(TAXIWAY_X - 9.4, 0.18, z);
      this.airfieldStaticRoot.add(bm);
    }

    // 3. Expanded Concrete Apron Pad (x in [58, 110], z in [510, 830]) + Gate Lead-in Lines
    const apron = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(52, 0.06, 320)),
      this.materialLib.concreteMid,
    );
    apron.position.set(84, 0.01, 670);
    apron.receiveShadow = true;
    this.airfieldStaticRoot.add(apron);

    const leadLineGeo = this.trackGeo(new THREE.BoxGeometry(34, 0.02, 0.32));
    const stopBarGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 0.02, 4.4));
    for (const gz of GATE_WORLD_Z) {
      const lead = new THREE.Mesh(leadLineGeo, this.materialLib.roadMarkingAmber);
      lead.position.set(76, 0.055, gz);
      const stopBar = new THREE.Mesh(stopBarGeo, this.materialLib.roadMarkingAmber);
      stopBar.position.set(95.5, 0.055, gz);
      this.airfieldStaticRoot.add(lead, stopBar);
    }

    // 4. Dynamic Windsock Mast at Midfield (x = 39, z = 660)
    const sockPole = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 8)),
      this.materialLib.scifiWhitePanel,
    );
    sockPole.position.set(39, 3.6, 660);
    this.airfieldStaticRoot.add(sockPole);

    const windsockPivot = new THREE.Group();
    windsockPivot.userData.noMerge = true;
    windsockPivot.position.set(39, 7.05, 660);
    const sockConeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 0.25,
        roughness: 0.55,
      }),
    );
    const sockCone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.42, 2.2, 10, 1, true)),
      sockConeMat,
    );
    sockCone.rotation.z = -Math.PI / 2;
    sockCone.position.set(1.1, 0, 0);
    windsockPivot.add(sockCone);
    this.windsockPivot = windsockPivot;
    this.windsockCone = sockCone;
    this.root.add(windsockPivot);

    // 5. ATC Control Tower (x = 96, z = 532, 30m tall)
    const atc = new THREE.Group();
    atc.position.set(96, 0, 532);
    const podium = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(10.5, 4.2, 10.5)),
      this.materialLib.scifiNavyPanel,
    );
    podium.position.y = 2.1;
    podium.castShadow = true;
    const shaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.7, 3.8, 23, 8)),
      this.materialLib.scifiWhitePanel,
    );
    shaft.position.y = 13.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const cabBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(5.6, 3.1, 2.2, 8)),
      this.materialLib.scifiNavyPanel,
    );
    cabBase.position.y = 25.0;
    const cabTelemetryRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(5.72, 5.5, 0.34, 8)),
      this.materialLib.neonCyan,
    );
    cabTelemetryRing.position.y = 25.9;
    const cabGlass = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(6.1, 5.2, 3.4, 8)),
      this.materialLib.glassStorefront,
    );
    cabGlass.position.y = 27.6;
    const cabDesk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 1.0, 8)),
      this.materialLib.scifiCharcoal,
    );
    cabDesk.position.y = 26.8;
    const cabRoof = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(4.0, 6.4, 1.15, 8)),
      this.materialLib.scifiNavyPanel,
    );
    cabRoof.position.y = 29.8;
    atc.add(podium, shaft, cabBase, cabTelemetryRing, cabGlass, cabDesk, cabRoof);

    const radar = new THREE.Group();
    radar.userData.noMerge = true;
    radar.position.set(0, 31.1, 0);
    const mast = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.9, 6)),
      this.materialLib.darkSteel,
    );
    const bar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.0, 0.48, 0.38)),
      this.materialLib.brushedAluminum,
    );
    bar.position.y = 0.88;
    radar.add(mast, bar);
    this.radarSpinner = radar;
    atc.add(radar);

    this.beaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2446,
        emissive: 0xff2446,
        emissiveIntensity: 2.2,
      }),
    );
    const beacon = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.35, 10, 8)),
      this.beaconMat,
    );
    beacon.position.y = 32.8;
    atc.add(beacon);

    this.airfieldStaticRoot.add(atc);
    this.collision.addCenteredBox('airport-atc-podium', 96, 0, 532, 10.6, 4.2, 10.6, {
      blockCamera: true,
      tag: 'building',
    });
    this.collision.addCenteredBox('airport-atc-tower', 96, 0, 532, 7.6, 30.2, 7.6, {
      blockCamera: true,
      tag: 'building',
    });

    // 6. Maintenance Hangar (x = 98, z = 805, open West bay!) + Fuel Farm + ARFF Fire Bay
    const hx = 98;
    const hz = 805;
    const hGroup = new THREE.Group();
    hGroup.position.set(hx, 0, hz);

    const hRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(26, 1.1, 36)),
      this.materialLib.scifiNavyPanel,
    );
    hRoof.position.set(0, 10.8, 0);
    hRoof.castShadow = true;
    const hFasciaTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.34, 0.38, 36.1)),
      this.materialLib.neonOrange,
    );
    hFasciaTrim.position.set(-12.95, 10.4, 0);
    const hBackWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.9, 10.8, 36)),
      this.materialLib.scifiCharcoal,
    );
    hBackWall.position.set(12.55, 5.4, 0);
    hGroup.add(hRoof, hFasciaTrim, hBackWall);

    const hSideWallGeo = this.trackGeo(new THREE.BoxGeometry(26, 10.8, 0.9));
    for (const sz of [-17.55, 17.55]) {
      const sw = new THREE.Mesh(hSideWallGeo, this.materialLib.scifiCharcoal);
      sw.position.set(0, 5.4, sz);
      sw.castShadow = true;
      hGroup.add(sw);
    }

    // Parked service business prop aircraft inside Hangar + workbench
    const parkedBizHull = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.95, 0.85, 11.0, 12)),
      this.materialLib.scifiWhitePanel,
    );
    parkedBizHull.rotation.z = Math.PI / 2;
    parkedBizHull.position.set(-1.5, 1.9, 0);
    const parkedBizWing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.8, 0.22, 13.0)),
      this.materialLib.brushedAluminum,
    );
    parkedBizWing.position.set(-1.0, 1.65, 0);
    hGroup.add(parkedBizHull, parkedBizWing);

    this.airfieldStaticRoot.add(hGroup);
    this.collision.addCenteredBox('airport-hangar-back', hx + 12.5, 0, hz, 1.1, 11.0, 36);
    this.collision.addCenteredBox('airport-hangar-n', hx, 0, hz - 17.5, 26, 11.0, 1.1);
    this.collision.addCenteredBox('airport-hangar-s', hx, 0, hz + 17.5, 26, 11.0, 1.1);
    this.collision.addCenteredBox('airport-hangar-roof', hx, 10.2, hz, 26, 1.2, 36, {
      blockCamera: true,
      tag: 'building',
    });

    // Jet-A1 Fuel Farm Tanks South of Hangar (x = 100, z = 852)
    for (const tz of [846, 856]) {
      const tank = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 11.0, 14)),
        this.materialLib.scifiWhitePanel,
      );
      tank.rotation.z = Math.PI / 2;
      tank.position.set(100, 2.6, tz);
      tank.castShadow = true;
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(2.24, 2.24, 0.65, 14)),
        this.materialLib.neonOrange,
      );
      band.rotation.z = Math.PI / 2;
      band.position.set(100, 2.6, tz);
      this.airfieldStaticRoot.add(tank, band);
      this.collision.addCenteredBox(`airport-fuel-${tz}`, 100, 0, tz, 11.2, 4.9, 4.5, {
        blockCamera: true,
        tag: 'prop',
      });
    }

    // ARFF Airport Crash Fire Rescue Truck parked beside Hangar (x = 80, z = 782)
    const arffMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.34, metalness: 0.25 }),
    );
    const arffBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.1, 2.6, 8.8)),
      arffMat,
    );
    arffBody.position.set(80, 1.65, 782);
    arffBody.castShadow = true;
    const arffCab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.95, 1.15, 2.4)),
      this.materialLib.glassStorefront,
    );
    arffCab.position.set(80, 2.2, 778.6);
    const arffTurret = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.6, 0.65, 1.6)),
      this.materialLib.darkSteel,
    );
    arffTurret.position.set(80, 3.25, 779.2);
    this.airfieldStaticRoot.add(arffBody, arffCab, arffTurret);
    this.collision.addCenteredBox('airport-arff-truck', 80, 0, 782, 3.2, 3.3, 8.9, {
      blockCamera: false,
      tag: 'prop',
    });

    // 7. Airport Helipad (x = 105, z = 495 — synced with SkyTrafficSystem)
    const pad = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(7.8, 8.2, 0.26, 24)),
      this.materialLib.concreteDark,
    );
    pad.position.set(AIRPORT_HELIPAD.x, 0.13, AIRPORT_HELIPAD.z);
    pad.receiveShadow = true;
    this.airfieldStaticRoot.add(pad);

    const hBar1 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.75, 0.05, 5.4)),
      this.materialLib.roadMarkingAmber,
    );
    hBar1.position.set(AIRPORT_HELIPAD.x - 1.7, 0.27, AIRPORT_HELIPAD.z);
    const hBar2 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.75, 0.05, 5.4)),
      this.materialLib.roadMarkingAmber,
    );
    hBar2.position.set(AIRPORT_HELIPAD.x + 1.7, 0.27, AIRPORT_HELIPAD.z);
    const hCross = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.4, 0.05, 0.75)),
      this.materialLib.roadMarkingAmber,
    );
    hCross.position.set(AIRPORT_HELIPAD.x, 0.27, AIRPORT_HELIPAD.z);
    this.airfieldStaticRoot.add(hBar1, hBar2, hCross);
  }

  private createPassengerJetMesh(accentHex: number): {
    group: THREE.Group;
    turbineSpinners: THREE.Object3D[];
    strobeMat: THREE.MeshStandardMaterial;
  } {
    const dim = VEHICLE_DIMENSIONS.passengerJet;
    const group = new THREE.Group();
    const turbineSpinners: THREE.Object3D[] = [];

    const fuselageMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeef4fc,
        roughness: 0.16,
        metalness: 0.5,
        clearcoat: 0.9,
      }),
    );
    const liveryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        roughness: 0.25,
        metalness: 0.42,
      }),
    );
    const wingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.28,
        metalness: 0.6,
      }),
    );
    const strobeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdcf8ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 2.1,
      }),
    );

    const hull = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.7, 2.6, 34, 18)),
      fuselageMat,
    );
    hull.rotation.x = Math.PI / 2;
    hull.position.set(0, 4.4, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    const nose = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(2.7, 7.2, 18)),
      fuselageMat,
    );
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 4.2, 20.4);
    nose.castShadow = true;
    group.add(nose);

    const cockpitTub = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.3, 0.35, 2.8)),
      this.materialLib.darkSteel,
    );
    cockpitTub.position.set(0, 5.15, 17.5);
    group.add(cockpitTub);

    const cockpitDash = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.05, 0.45, 0.42)),
      this.materialLib.darkSteel,
    );
    cockpitDash.position.set(0, 5.55, 18.55);
    group.add(cockpitDash);

    const cockpitGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.48, 1.05, 2.75)),
      this.materialLib.vehicleCabinGlass,
    );
    cockpitGlass.position.set(0, 5.95, 17.65);
    cockpitGlass.rotation.x = 0.22;
    group.add(cockpitGlass);

    const tailCone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(2.6, 6.8, 16)),
      fuselageMat,
    );
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.set(0, 4.5, -20.2);
    group.add(tailCone);

    const vStab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.45, 7.6, 6.2)),
      liveryMat,
    );
    vStab.position.set(0, 9.6, -18.5);
    vStab.rotation.x = -0.32;
    vStab.castShadow = true;
    group.add(vStab);

    for (const sx of [-1, 1]) {
      const hStab = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(7.6, 0.28, 3.2)),
        wingMat,
      );
      hStab.position.set(sx * 4.2, 5.2, -19.2);
      hStab.rotation.y = sx * 0.32;
      hStab.rotation.z = sx * 0.08;
      group.add(hStab);
    }

    const redNav = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xff2446, emissive: 0xff2446, emissiveIntensity: 2.2 }),
    );
    const greenNav = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 2.2 }),
    );
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(20.5, 0.45, 6.2)),
        wingMat,
      );
      wing.position.set(sx * 11.4, 3.3, 0.8);
      wing.rotation.y = sx * 0.26;
      wing.rotation.z = sx * 0.055;
      wing.castShadow = true;
      group.add(wing);

      const winglet = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.28, 2.2, 1.8)),
        liveryMat,
      );
      winglet.position.set(sx * (dim.width * 0.5 - 0.5), 4.6, -2.0);
      winglet.rotation.z = -sx * 0.24;
      group.add(winglet);

      const tipNav = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.28, 8, 6)),
        sx > 0 ? redNav : greenNav,
      );
      tipNav.position.set(sx * (dim.width * 0.5 - 0.3), 3.85, -2.0);
      group.add(tipNav);

      const nacelle = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(1.18, 1.05, 4.8, 14)),
        liveryMat,
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(sx * 7.6, 2.25, 2.8);
      nacelle.castShadow = true;
      group.add(nacelle);

      const intakeRing = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(1.2, 1.2, 0.22, 14)),
        this.materialLib.neonCyan,
      );
      intakeRing.rotation.x = Math.PI / 2;
      intakeRing.position.set(sx * 7.6, 2.25, 5.18);
      group.add(intakeRing);

      const fan = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.9, 0.22, 0.25)),
        this.materialLib.brushedAluminum,
      );
      fan.position.set(sx * 7.6, 2.25, 5.25);
      turbineSpinners.push(fan);
      group.add(fan);
    }

    const winMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f7ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 0.85,
      }),
    );
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 0.45, 29)),
        winMat,
      );
      strip.position.set(sx * 2.66, 5.1, 0.5);
      group.add(strip);

      const stripe = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 0.65, 32)),
        liveryMat,
      );
      stripe.position.set(sx * 2.66, 4.1, 0);
      group.add(stripe);
    }

    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 0.48, 12));
    wheelGeo.rotateZ(Math.PI / 2);
    const tireMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }),
    );
    for (const [gx, gz] of [
      [0, 14.5],
      [-3.8, -1.8],
      [3.8, -1.8],
    ]) {
      const strut = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 2.4, 8)),
        this.materialLib.darkSteel,
      );
      strut.position.set(gx, 1.4, gz);
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(gx, 0.65, gz);
      group.add(strut, wheel);
    }

    const strobe = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.32, 8, 6)),
      strobeMat,
    );
    strobe.position.set(0, 13.4, -19.8);
    group.add(strobe);

    return { group, turbineSpinners, strobeMat };
  }

  private buildJets(): void {
    // 3 Nose-In Gates (facing East +PI/2 directly into Terminal Jetbridges A1, B2, C3!)
    const jetSpecs = [
      {
        id: 'jet-phonix-1',
        flightCode: 'PA-740',
        destination: 'MERIDIAN LOOP',
        label: 'PHONIX Air 740',
        gateIdx: 0 as const,
        gateCode: 'A1',
        color: 0x00b4d8,
        gatePos: new THREE.Vector3(84.5, 0, GATE_WORLD_Z[0]),
        initialPhase: 'parked_gate' as JetPhase,
        initialTimer: 11.0,
        initialProg: 0,
      },
      {
        id: 'jet-phonix-2',
        flightCode: 'PA-880',
        destination: 'ALPINE NORTH',
        label: 'PHONIX Air 880',
        gateIdx: 1 as const,
        gateCode: 'B2',
        color: 0xe61c38,
        gatePos: new THREE.Vector3(84.5, 0, GATE_WORLD_Z[1]),
        initialPhase: 'circuit' as JetPhase,
        initialTimer: 0,
        initialProg: 0.34,
      },
      {
        id: 'jet-phonix-3',
        flightCode: 'MX-310',
        destination: 'COASTAL BAY',
        label: 'Meridian Express 310',
        gateIdx: 2 as const,
        gateCode: 'C3',
        color: 0xf59e0b,
        gatePos: new THREE.Vector3(84.5, 0, GATE_WORLD_Z[2]),
        initialPhase: 'circuit' as JetPhase,
        initialTimer: 0,
        initialProg: 0.78,
      },
    ];

    const buildJetCircuitCurve = () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(RUNWAY_CENTER_X, 24, 340),
          new THREE.Vector3(-420, 108, 160),
          new THREE.Vector3(-1280, 138, -40),
          new THREE.Vector3(-1180, 146, -1240),
          new THREE.Vector3(0, 152, -1480),
          new THREE.Vector3(1420, 142, -320),
          new THREE.Vector3(1460, 126, 620),
          new THREE.Vector3(480, 86, 1340),
          new THREE.Vector3(RUNWAY_CENTER_X, 52, 1180),
        ],
        false,
        'centripetal',
        0.45,
      );

    for (const spec of jetSpecs) {
      const built = this.createPassengerJetMesh(spec.color);
      const circuitCurve = buildJetCircuitCurve();
      const pos = new THREE.Vector3();
      let yaw = Math.PI / 2;

      if (spec.initialPhase === 'circuit') {
        circuitCurve.getPointAt(spec.initialProg, pos);
        circuitCurve.getTangentAt(spec.initialProg, _tmpVecA);
        yaw = Math.atan2(_tmpVecA.x, _tmpVecA.z);
      } else {
        pos.copy(spec.gatePos);
      }

      built.group.position.copy(pos);
      built.group.rotation.y = yaw;
      this.root.add(built.group);

      const crewRigs: HumanoidRig[] = [];
      for (let p = 0; p < 2; p++) {
        const base = generateNpcAppearance(`jet-crew-${spec.id}-${p}`, {
          role: 'commuter',
        });
        const rig = new HumanoidRig(
          this.assetPool,
          {
            ...base,
            clothingCategory: 'office',
            shirtColor: 0xf8fafc,
            jacketColor: 0x0b1526,
            pantsColor: 0x0f172a,
            accentColor: spec.color,
            hasTieOrNeckline: true,
            hasOuterLayer: true,
            accessories: ['cap', 'sunglasses'],
          },
          false,
        );
        rig.setCharacterQuality('medium');
        rig.setOutlinesActive(false);
        rig.setShadowCasting(false);
        rig.root.position.set(p === 0 ? 0.52 : -0.52, 5.2, 17.45);
        built.group.add(rig.root);
        crewRigs.push(rig);
      }

      const jet: JetAircraft = {
        id: spec.id,
        flightCode: spec.flightCode,
        destination: spec.destination,
        label: spec.label,
        routeName: `${spec.flightCode} · ${spec.destination}`,
        gateIdx: spec.gateIdx,
        gateCode: spec.gateCode,
        gatePos: spec.gatePos.clone(),
        gateYaw: Math.PI / 2,
        group: built.group,
        turbineSpinners: built.turbineSpinners,
        strobeMat: built.strobeMat,
        position: pos,
        yaw,
        pitch: 0,
        roll: 0,
        speed: spec.initialPhase === 'circuit' ? 68 : 0,
        phase: spec.initialPhase,
        phaseTimer: spec.initialTimer,
        pathIdx: 0,
        activePath: [],
        circuitCurve,
        circuitProgress: spec.initialProg,
        crewRigs,
        crewAnimAccum: 0,
        cameraMode: 'chase',
        rideProvider: null as unknown as ActiveRideProvider,
      };
      jet.rideProvider = this.createJetRideProvider(jet);
      this.jets.push(jet);
    }
  }

  private createJetRideProvider(jet: JetAircraft): ActiveRideProvider {
    return {
      getRideInfo: (): ActiveRideInfo => ({
        id: jet.id,
        kind: 'jet',
        label: jet.label,
        routeName: jet.routeName,
        nextStop:
          jet.phase === 'parked_gate'
            ? `Gate ${jet.gateCode} · Boarding Passengers`
            : jet.phase === 'pushback' || jet.phase === 'taxi_out' || jet.phase === 'takeoff_roll'
              ? 'Departing PHONIX Skyport'
              : jet.phase === 'circuit'
                ? 'Regional Sky Circuit'
                : `Arriving Gate ${jet.gateCode} · PHONIX Skyport`,
        speedMs: jet.speed,
        cameraMode: jet.cameraMode,
      }),
      getSeatPose: (mode, outPos, outLookDir) => {
        const fwdX = Math.sin(jet.yaw);
        const fwdZ = Math.cos(jet.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        if (mode === 'window') {
          outPos.set(
            jet.position.x + rightX * 3.1 + fwdX * 4.0,
            jet.position.y + 4.8,
            jet.position.z + rightZ * 3.1 + fwdZ * 4.0,
          );
          outLookDir
            .set(fwdX * 0.78 + rightX * 0.62, -0.1, fwdZ * 0.78 + rightZ * 0.62)
            .normalize();
        } else {
          outPos.set(jet.position.x, jet.position.y + 6.5, jet.position.z);
          outLookDir.set(fwdX, 0, fwdZ);
        }
        return { vehicleYaw: jet.yaw, chaseDistance: 46.0 };
      },
      getSafeDisembarkPosition: (outPos) => {
        if (jet.position.y > 4.0 || jet.speed > 8.0) {
          outPos.set(jet.position.x, jet.position.y - 1.5, jet.position.z);
          return true;
        }
        // Safely step out into the 2nd-floor Gate Departure Lounge inside Terminal!
        outPos.set(113.5, 5.5, jet.gatePos.z);
        return true;
      },
      toggleCameraMode: () => {
        jet.cameraMode = jet.cameraMode === 'chase' ? 'window' : 'chase';
        return jet.cameraMode;
      },
    };
  }

  private buildSmallPropPlane(): void {
    const dim = VEHICLE_DIMENSIONS.smallPlane;
    const g = new THREE.Group();
    const paintMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.28,
        metalness: 0.3,
        clearcoat: 0.7,
      }),
    );
    const stripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 }),
    );

    const fuselage = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.35, 0.78, dim.length)),
      paintMat,
    );
    fuselage.position.set(0, 1.05, 0);
    fuselage.castShadow = true;
    g.add(fuselage);

    const cabinDash = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 0.36, 0.45)),
      this.materialLib.darkSteel,
    );
    cabinDash.position.set(0, 1.56, 1.75);
    g.add(cabinDash);

    const cabinGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.28, 0.76, 2.35)),
      this.materialLib.vehicleCabinGlass,
    );
    cabinGlass.position.set(0, 1.72, 0.9);
    g.add(cabinGlass);

    const wing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(dim.width, 0.2, 1.65)),
      paintMat,
    );
    wing.position.set(0, 2.1, 0.4);
    wing.castShadow = true;
    g.add(wing);

    const hTail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.4, 0.14, 0.9)),
      stripeMat,
    );
    hTail.position.set(0, 1.5, -3.7);
    const vTail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 1.5, 1.2)),
      stripeMat,
    );
    vTail.position.set(0, 2.2, -3.6);
    g.add(hTail, vTail);

    const propeller = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.1, 0.16, 0.08)),
      this.materialLib.darkSteel,
    );
    propeller.position.set(0, 1.35, dim.length * 0.5 + 0.15);
    g.add(propeller);

    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(RUNWAY_CENTER_X - 8, 22, 410),
        new THREE.Vector3(-560, 78, 420),
        new THREE.Vector3(-1260, 92, 180),
        new THREE.Vector3(-960, 88, 920),
        new THREE.Vector3(-160, 78, 1280),
        new THREE.Vector3(1140, 84, 520),
        new THREE.Vector3(1220, 82, -160),
        new THREE.Vector3(440, 66, 260),
        new THREE.Vector3(RUNWAY_CENTER_X - 8, 36, 980),
        new THREE.Vector3(RUNWAY_CENTER_X - 8, 12, 720),
      ],
      true,
      'centripetal',
      0.45,
    );

    const pos = curve.getPointAt(0);
    g.position.copy(pos);
    this.root.add(g);

    const propPilotApp = generateNpcAppearance('prop-pilot-1', { role: 'commuter' });
    const propPilotRig = new HumanoidRig(
      this.assetPool,
      {
        ...propPilotApp,
        clothingCategory: 'smartCasual',
        shirtColor: 0xeef4fc,
        jacketColor: 0x78350f,
        pantsColor: 0x1e293b,
        hasOuterLayer: true,
        accessories: ['sunglasses', 'cap'],
      },
      false,
    );
    propPilotRig.setCharacterQuality('medium');
    propPilotRig.setOutlinesActive(false);
    propPilotRig.setShadowCasting(false);
    propPilotRig.root.position.set(0, 1.05, 0.75);
    g.add(propPilotRig.root);

    this.propPlane = {
      id: 'prop-cessna-1',
      group: g,
      propeller,
      pilotRig: propPilotRig,
      pilotAnimAccum: 0,
      position: pos,
      yaw: Math.PI,
      pitch: 0,
      roll: 0,
      speed: 36,
      curve,
      progress: 0,
    };
  }

  private buildShuttleHelicopter(): void {
    const dim = VEHICLE_DIMENSIONS.helicopter;
    const g = new THREE.Group();
    const hullMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b1526,
        roughness: 0.2,
        metalness: 0.55,
        clearcoat: 0.88,
      }),
    );
    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      }),
    );

    const cabin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.3, 1.9, 3.3)),
      hullMat,
    );
    cabin.position.set(0, 1.55, 0.05);
    cabin.castShadow = true;
    g.add(cabin);

    const cockpitFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.08, 0.22, 1.8)),
      this.materialLib.darkSteel,
    );
    cockpitFloor.position.set(0, 0.72, 2.55);
    g.add(cockpitFloor);

    const cockpitConsole = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 0.45, 0.42)),
      this.materialLib.darkSteel,
    );
    cockpitConsole.position.set(0, 1.04, 3.18);
    g.add(cockpitConsole);

    const noseGlass = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(1.26, 12, 10)),
      this.materialLib.vehicleCabinGlass,
    );
    noseGlass.scale.set(0.92, 0.82, 1.32);
    noseGlass.position.set(0, 1.48, 2.68);
    g.add(noseGlass);

    const stripe = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.36, 0.35, 5.0)),
      accentMat,
    );
    stripe.position.set(0, 1.25, 1.0);
    g.add(stripe);

    const tailBoom = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 6.2, 8)),
      hullMat,
    );
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 1.85, -4.4);
    tailBoom.castShadow = true;
    g.add(tailBoom);

    const skidGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.6, 8));
    skidGeo.rotateX(Math.PI / 2);
    for (const sx of [-1.05, 1.05]) {
      const skid = new THREE.Mesh(skidGeo, this.materialLib.brushedAluminum);
      skid.position.set(sx, 0.14, 1.1);
      g.add(skid);
    }

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 3.05, 0.8);
    const blade1 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(dim.width, 0.06, 0.36)),
      this.materialLib.darkSteel,
    );
    const blade2 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.06, dim.width)),
      this.materialLib.darkSteel,
    );
    mainRotor.add(blade1, blade2);
    g.add(mainRotor);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.35, 2.0, -7.2);
    const tBlade = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 1.75, 0.2)),
      this.materialLib.roadMarkingAmber,
    );
    tailRotor.add(tBlade);
    g.add(tailRotor);

    const startPos = AIRPORT_HELIPAD.clone();
    g.position.copy(startPos);
    this.root.add(g);

    const heliPilotApp = generateNpcAppearance('heli-pilot-1', { role: 'commuter' });
    const heliPilotRig = new HumanoidRig(
      this.assetPool,
      {
        ...heliPilotApp,
        clothingCategory: 'sportswear',
        shirtColor: 0xe0f2fe,
        jacketColor: 0x0f172a,
        pantsColor: 0x0f172a,
        hasOuterLayer: true,
        accessories: ['sunglasses', 'cap'],
      },
      false,
    );
    heliPilotRig.setCharacterQuality('medium');
    heliPilotRig.setOutlinesActive(false);
    heliPilotRig.setShadowCasting(false);
    heliPilotRig.root.position.set(0.45, 0.68, 2.35);
    g.add(heliPilotRig.root);

    const heli: ShuttleHelicopter = {
      id: 'heli-sky-shuttle',
      label: 'PHONIX Med-Air Shuttle',
      group: g,
      mainRotor,
      tailRotor,
      pilotRig: heliPilotRig,
      pilotAnimAccum: 0,
      position: startPos,
      yaw: 0,
      pitch: 0,
      speed: 0,
      phase: 'dwell',
      phaseTimer: 8.5,
      targetPadIdx: 1,
      cameraMode: 'chase',
      rideProvider: null as unknown as ActiveRideProvider,
    };

    heli.rideProvider = {
      getRideInfo: (): ActiveRideInfo => ({
        id: heli.id,
        kind: 'helicopter',
        label: heli.label,
        routeName: 'Hospital Roof ↔ Airport Helipad',
        nextStop:
          heli.targetPadIdx === 1
            ? 'Metropolis Hospital Helipad'
            : 'PHONIX Airport Helipad',
        speedMs: heli.speed,
        cameraMode: heli.cameraMode,
      }),
      getSeatPose: (mode, outPos, outLookDir) => {
        const fwdX = Math.sin(heli.yaw);
        const fwdZ = Math.cos(heli.yaw);
        if (mode === 'window') {
          outPos.set(
            heli.position.x + fwdX * 2.2,
            heli.position.y + 1.55,
            heli.position.z + fwdZ * 2.2,
          );
          outLookDir.set(fwdX, -0.14, fwdZ).normalize();
        } else {
          outPos.set(heli.position.x, heli.position.y + 1.9, heli.position.z);
          outLookDir.set(fwdX, 0, fwdZ);
        }
        return { vehicleYaw: heli.yaw, chaseDistance: 15.0 };
      },
      getSafeDisembarkPosition: (outPos) => {
        if (heli.phase === 'dwell') {
          const pad = heli.targetPadIdx === 1 ? AIRPORT_HELIPAD : HOSPITAL_HELIPAD;
          outPos.set(pad.x + 5.2, pad.y + 0.12, pad.z);
          return true;
        }
        outPos.set(heli.position.x + 2.5, heli.position.y - 1.2, heli.position.z);
        return true;
      },
      toggleCameraMode: () => {
        heli.cameraMode = heli.cameraMode === 'chase' ? 'window' : 'chase';
        return heli.cameraMode;
      },
    };

    this.helicopter = heli;
  }

  public getBoardingPrompt(playerPos: THREE.Vector3): string | null {
    if (this.helicopter.phase === 'dwell') {
      const dSq = this.helicopter.position.distanceToSquared(playerPos);
      if (dSq <= 10.5 * 10.5) {
        const dest =
          this.helicopter.targetPadIdx === 1
            ? 'Hospital Helipad'
            : 'PHONIX Airport';
        return `E · Board ${this.helicopter.label} (to ${dest})`;
      }
    }

    for (const j of this.jets) {
      if (j.phase !== 'parked_gate') continue;
      const inUpperGateLounge =
        playerPos.x >= 94 &&
        playerPos.x <= 118 &&
        Math.abs(playerPos.z - j.gatePos.z) < 7.5 &&
        playerPos.y >= 3.2 &&
        playerPos.y <= 7.8;
      const nearAircraftOnApron =
        Math.hypot(playerPos.x - j.position.x, playerPos.z - j.position.z) < 18.0 &&
        Math.abs(playerPos.y - j.position.y) < 6.5;

      if (inUpperGateLounge || nearAircraftOnApron) {
        return `E · Board ${j.label} (${j.flightCode} · Gate ${j.gateCode})`;
      }
    }
    return this.securityFence.getGatePrompt();
  }

  public tryBoardNearest(playerPos: THREE.Vector3): ActiveRideProvider | null {
    if (this.helicopter.phase === 'dwell') {
      if (this.helicopter.position.distanceToSquared(playerPos) <= 11.5 * 11.5) {
        this.helicopter.cameraMode = 'chase';
        return this.helicopter.rideProvider;
      }
    }
    for (const j of this.jets) {
      if (j.phase !== 'parked_gate') continue;
      const inUpperGateLounge =
        playerPos.x >= 94 &&
        playerPos.x <= 118 &&
        Math.abs(playerPos.z - j.gatePos.z) < 8.5 &&
        playerPos.y >= 3.0 &&
        playerPos.y <= 8.0;
      const nearAircraftOnApron =
        Math.hypot(playerPos.x - j.position.x, playerPos.z - j.position.z) < 20.0 &&
        Math.abs(playerPos.y - j.position.y) < 7.0;

      if (inUpperGateLounge || nearAircraftOnApron) {
        j.cameraMode = 'chase';
        return j.rideProvider;
      }
    }
    return null;
  }

  public getMapMarkers(): {
    vehicles: LiveTransitMapMarker[];
    stops: TransitStopMapMarker[];
  } {
    const vehicles: LiveTransitMapMarker[] = [
      ...this.jets.map((j) => ({
        id: j.id,
        kind: 'jet' as const,
        x: j.position.x,
        z: j.position.z,
        yaw: j.yaw,
        label: `${j.label} (${j.flightCode})`,
      })),
      {
        id: this.helicopter.id,
        kind: 'helicopter' as const,
        x: this.helicopter.position.x,
        z: this.helicopter.position.z,
        yaw: this.helicopter.yaw,
        label: this.helicopter.label,
      },
    ];
    const stops: TransitStopMapMarker[] = [
      {
        id: 'map-phonix-airport',
        kind: 'airport',
        x: 124,
        z: 650,
        label: 'PHONIX International Airport',
      },
      {
        id: 'map-hosp-helipad',
        kind: 'helipad',
        x: HOSPITAL_HELIPAD.x,
        z: HOSPITAL_HELIPAD.z,
        label: 'Hospital Rooftop Helipad',
      },
    ];
    return { vehicles, stops };
  }

  public getAudioEmitters(out: TransitAudioEmitter[]): void {
    for (const j of this.jets) {
      out.push({
        kind: 'jet',
        x: j.position.x,
        y: j.position.y,
        z: j.position.z,
        speed: j.speed,
      });
    }
    out.push({
      kind: 'helicopter',
      x: this.helicopter.position.x,
      y: this.helicopter.position.y,
      z: this.helicopter.position.z,
      speed: Math.max(12, this.helicopter.speed),
    });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isRidingId: string | null,
    camera?: THREE.Camera,
    dayFactor = 1.0,
    windSpeedMs = 3.0,
  ): void {
    this.elapsed += dt;

    // 1. Update ATC radar, aviation beacon, windsock & runway/taxiway night brightness
    if (this.radarSpinner) {
      this.radarSpinner.rotation.y += dt * 1.1;
    }
    if (this.beaconMat) {
      this.beaconMat.emissiveIntensity =
        Math.sin(this.elapsed * 4.2) > 0.2 ? 3.0 : 0.2;
    }
    if (this.windsockPivot && this.windsockCone) {
      const gust = Math.sin(this.elapsed * 2.1) * 0.14;
      this.windsockPivot.rotation.y = 0.65 + gust;
      const windLift = THREE.MathUtils.clamp((windSpeedMs - 2) / 28, 0, 1);
      this.windsockCone.rotation.z = THREE.MathUtils.lerp(-Math.PI * 0.72, -Math.PI * 0.5, windLift);
    }

    const nightBoost = THREE.MathUtils.lerp(1.1, 2.8, 1 - dayFactor);
    for (let i = 0; i < this.runwayEdgeMats.length; i++) {
      this.runwayEdgeMats[i].emissiveIntensity = nightBoost;
    }
    for (let i = 0; i < this.taxiEdgeMats.length; i++) {
      this.taxiEdgeMats[i].emissiveIntensity = nightBoost * 0.9;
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
    this.refX = camera ? camera.position.x : playerPos.x;
    this.refZ = camera ? camera.position.z : playerPos.z;

    // 2. Update Aircraft
    this.updateJets(dt, hasCamera, isRidingId);
    this.updateSmallPropPlane(dt, hasCamera);
    this.updateHelicopter(dt, hasCamera, isRidingId);

    // 3. Build Live Gate Flags & Flight Board Rows for Terminal & Passengers
    this.gateParkedFlags[0] = false;
    this.gateParkedFlags[1] = false;
    this.gateParkedFlags[2] = false;
    this.gateTaxiInFlags[0] = false;
    this.gateTaxiInFlags[1] = false;
    this.gateTaxiInFlags[2] = false;
    this.flightRowsScratch.length = 0;

    for (let i = 0; i < this.jets.length; i++) {
      const j = this.jets[i];
      if (j.phase === 'parked_gate') this.gateParkedFlags[j.gateIdx] = true;
      if (j.phase === 'taxi_in') this.gateTaxiInFlags[j.gateIdx] = true;

      let status = 'EN ROUTE';
      let accentColor = '#38bdf8';
      if (j.phase === 'parked_gate') {
        status = 'BOARDING';
        accentColor = '#22c55e';
      } else if (j.phase === 'pushback' || j.phase === 'taxi_out' || j.phase === 'takeoff_roll') {
        status = 'DEPARTING';
        accentColor = '#f59e0b';
      } else if (j.phase === 'final_approach' || j.phase === 'landing_roll' || j.phase === 'taxi_in') {
        status = 'ARRIVING';
        accentColor = '#4ade80';
      }
      this.flightRowsScratch.push({
        flightCode: j.flightCode,
        destination: j.destination,
        gate: j.gateCode,
        status,
        accentColor,
      });
    }

    // 4. Update Terminal Passengers, Airport Crew, Terminal Auto-Doors/Carousels & Perimeter Gates
    this.passengers.update(dt, playerPos, this.gateParkedFlags, this.gateTaxiInFlags);
    const actorPositions = this.passengers.getActorPositions();

    this.terminalBuilder.update(
      dt,
      playerPos,
      dayFactor,
      this.flightRowsScratch,
      this.gateParkedFlags,
      actorPositions,
    );
    this.securityFence.update(dt, playerPos, dayFactor, actorPositions);
  }

  private followWaypoints(
    jet: JetAircraft,
    dt: number,
    targetSpeed: number,
    onDone: () => void,
  ): void {
    const wp = jet.activePath[jet.pathIdx];
    if (!wp) {
      onDone();
      return;
    }
    const dx = wp.x - jet.position.x;
    const dy = wp.y - jet.position.y;
    const dz = wp.z - jet.position.z;
    const dist = Math.hypot(dx, dy, dz);

    jet.speed = THREE.MathUtils.lerp(jet.speed, targetSpeed, 1 - Math.exp(-2.6 * dt));
    if (dist < Math.max(2.5, jet.speed * dt * 2.2)) {
      jet.pathIdx++;
      if (jet.pathIdx >= jet.activePath.length) {
        onDone();
        return;
      }
    }

    const desiredYaw = Math.atan2(dx, dz);
    jet.yaw += shortestAngleDiff(jet.yaw, desiredYaw) * (1 - Math.exp(-3.5 * dt));
    const desiredPitch = -Math.asin(THREE.MathUtils.clamp(dy / Math.max(1, dist), -0.35, 0.35));
    jet.pitch = THREE.MathUtils.lerp(jet.pitch, desiredPitch, 1 - Math.exp(-4 * dt));
    jet.roll = THREE.MathUtils.lerp(jet.roll, 0, 1 - Math.exp(-4 * dt));

    jet.position.x += Math.sin(jet.yaw) * Math.cos(jet.pitch) * jet.speed * dt;
    jet.position.y += -Math.sin(jet.pitch) * jet.speed * dt;
    jet.position.z += Math.cos(jet.yaw) * Math.cos(jet.pitch) * jet.speed * dt;
  }

  private updateJets(
    dt: number,
    hasCamera: boolean,
    isRidingId: string | null,
  ): void {
    const strobeIntensity = Math.sin(this.elapsed * 7.5) > 0.72 ? 3.2 : 0.25;

    for (const jet of this.jets) {
      jet.strobeMat.emissiveIntensity = strobeIntensity;

      switch (jet.phase) {
        case 'parked_gate': {
          jet.speed = 0;
          jet.pitch = 0;
          jet.roll = 0;
          jet.phaseTimer -= dt;
          if (jet.phaseTimer <= 0) {
            jet.phase = 'pushback';
            jet.phaseTimer = 5.4;
          }
          break;
        }
        case 'pushback': {
          // Real pushback tug reversing jet off jetbridge onto Taxiway x = 50
          jet.speed = 4.6;
          jet.position.x = Math.max(TAXIWAY_X + 2, jet.position.x - 4.8 * dt);
          jet.position.z = THREE.MathUtils.lerp(
            jet.position.z,
            jet.gatePos.z + 6.0,
            1 - Math.exp(-0.8 * dt),
          );
          jet.yaw += shortestAngleDiff(jet.yaw, Math.PI * 0.85) * (1 - Math.exp(-0.9 * dt));
          jet.phaseTimer -= dt;
          if (jet.phaseTimer <= 0 || jet.position.x <= TAXIWAY_X + 3.5) {
            jet.phase = 'taxi_out';
            jet.pathIdx = 0;
            jet.activePath = [
              new THREE.Vector3(TAXIWAY_X, 0, Math.min(845, jet.gatePos.z + 35)),
              new THREE.Vector3(TAXIWAY_X, 0, 860),
              new THREE.Vector3(RUNWAY_CENTER_X, 0, 860),
              new THREE.Vector3(RUNWAY_CENTER_X, 0, 835),
            ];
          }
          break;
        }
        case 'taxi_out': {
          this.followWaypoints(jet, dt, 14.0, () => {
            jet.phase = 'takeoff_roll';
            jet.yaw = Math.PI; // Straight Northbound -Z along Runway 01
          });
          break;
        }
        case 'takeoff_roll': {
          jet.speed = Math.min(72.0, jet.speed + 16.5 * dt);
          const rotAlpha = THREE.MathUtils.smoothstep(jet.speed, 46, 68);
          jet.pitch = -0.22 * rotAlpha;
          jet.yaw += shortestAngleDiff(jet.yaw, Math.PI) * (1 - Math.exp(-6 * dt));
          jet.position.z -= jet.speed * dt;
          if (jet.speed > 48) {
            jet.position.y += (jet.speed - 45) * 0.45 * dt;
          }
          if (jet.position.z <= 430) {
            jet.phase = 'circuit';
            jet.circuitProgress = 0.01;
          }
          break;
        }
        case 'circuit': {
          jet.speed = THREE.MathUtils.lerp(jet.speed, 74.0, 1 - Math.exp(-2.0 * dt));
          const curveLen = jet.circuitCurve.getLength();
          jet.circuitProgress += (jet.speed * dt) / curveLen;
          if (jet.circuitProgress >= 1.0) {
            jet.phase = 'final_approach';
            jet.pathIdx = 0;
            jet.activePath = [
              new THREE.Vector3(RUNWAY_CENTER_X, 26, 1020),
              new THREE.Vector3(RUNWAY_CENTER_X, 4, 885),
              new THREE.Vector3(RUNWAY_CENTER_X, 0, 815),
            ];
          } else {
            jet.circuitCurve.getPointAt(jet.circuitProgress, _tmpVecA);
            jet.circuitCurve.getTangentAt(jet.circuitProgress, _tmpVecB).normalize();
            const targetYaw = Math.atan2(_tmpVecB.x, _tmpVecB.z);
            const yawErr = shortestAngleDiff(jet.yaw, targetYaw);
            jet.roll = THREE.MathUtils.lerp(
              jet.roll,
              THREE.MathUtils.clamp(-yawErr * 1.4, -0.38, 0.38),
              1 - Math.exp(-3.5 * dt),
            );
            jet.yaw = targetYaw;
            jet.pitch = -Math.asin(THREE.MathUtils.clamp(_tmpVecB.y, -0.4, 0.4));
            jet.position.copy(_tmpVecA);
          }
          break;
        }
        case 'final_approach': {
          this.followWaypoints(jet, dt, 44.0, () => {
            jet.phase = 'landing_roll';
          });
          break;
        }
        case 'landing_roll': {
          jet.speed = Math.max(12.0, jet.speed - 14.0 * dt);
          jet.pitch = THREE.MathUtils.lerp(jet.pitch, 0, 1 - Math.exp(-6 * dt));
          jet.roll = 0;
          jet.position.y = THREE.MathUtils.lerp(jet.position.y, 0, 1 - Math.exp(-8 * dt));
          jet.position.z -= jet.speed * dt;
          if (jet.position.z <= 498) {
            jet.phase = 'taxi_in';
            jet.pathIdx = 0;
            jet.activePath = [
              new THREE.Vector3(TAXIWAY_X, 0, 480),
              new THREE.Vector3(TAXIWAY_X, 0, jet.gatePos.z),
              new THREE.Vector3(jet.gatePos.x - 10, 0, jet.gatePos.z),
              jet.gatePos.clone(),
            ];
          }
          break;
        }
        case 'taxi_in': {
          this.followWaypoints(jet, dt, 13.0, () => {
            jet.phase = 'parked_gate';
            jet.phaseTimer = 14.0;
            jet.position.copy(jet.gatePos);
            jet.yaw = jet.gateYaw;
            jet.pitch = 0;
            this.passengers.notifyJetArrivedAtGate(jet.gateIdx);
          });
          break;
        }
      }

      const turbineSpin = (jet.speed * 0.5 + 8.0) * dt;
      for (const t of jet.turbineSpinners) {
        t.rotation.z += turbineSpin;
      }

      let visible = true;
      if (hasCamera && isRidingId !== jet.id) {
        _cullSphere.center.copy(jet.position);
        _cullSphere.radius = 28;
        visible = _frustum.intersectsSphere(_cullSphere);
      }
      jet.group.visible = visible;
      if (visible) {
        jet.group.position.copy(jet.position);
        jet.group.rotation.set(jet.pitch, jet.yaw, jet.roll, 'YXZ');
        const dSq = (jet.position.x - this.refX) ** 2 + (jet.position.z - this.refZ) ** 2;
        const showCrew = dSq < 135 * 135 || isRidingId === jet.id;
        for (let c = 0; c < jet.crewRigs.length; c++) {
          jet.crewRigs[c].root.visible = showCrew;
        }
        if (showCrew) {
          const lod: DetailLevel = dSq < 35 * 35 ? 0 : dSq < 75 * 75 ? 1 : 2;
          jet.crewAnimAccum += dt;
          if (lod === 0 || jet.crewAnimAccum >= 0.05) {
            const stepDt = lod === 0 ? dt : jet.crewAnimAccum;
            jet.crewAnimAccum = 0;
            for (let c = 0; c < jet.crewRigs.length; c++) {
              jet.crewRigs[c].setDetailLevel(lod);
              jet.crewRigs[c].updatePose(stepDt, 'drive', 0, 0, 0);
            }
          }
        }
      }
    }
  }

  private updateSmallPropPlane(dt: number, hasCamera: boolean): void {
    const p = this.propPlane;
    const len = p.curve.getLength();
    p.progress = (p.progress + (p.speed * dt) / len) % 1;
    p.curve.getPointAt(p.progress, _tmpVecA);
    p.curve.getTangentAt(p.progress, _tmpVecB).normalize();

    const targetYaw = Math.atan2(_tmpVecB.x, _tmpVecB.z);
    const yawDiff = shortestAngleDiff(p.yaw, targetYaw);
    p.roll = THREE.MathUtils.lerp(
      p.roll,
      THREE.MathUtils.clamp(-yawDiff * 2.2, -0.42, 0.42),
      1 - Math.exp(-4.0 * dt),
    );
    p.yaw = targetYaw;
    p.pitch = -Math.asin(THREE.MathUtils.clamp(_tmpVecB.y, -0.4, 0.4));
    p.position.copy(_tmpVecA);
    p.propeller.rotation.z += 28.0 * dt;

    let visible = true;
    if (hasCamera) {
      _cullSphere.center.copy(p.position);
      _cullSphere.radius = 9;
      visible = _frustum.intersectsSphere(_cullSphere);
    }
    p.group.visible = visible;
    if (visible) {
      p.group.position.copy(p.position);
      p.group.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
      const dSq = (p.position.x - this.refX) ** 2 + (p.position.z - this.refZ) ** 2;
      const showPilot = dSq < 125 * 125;
      p.pilotRig.root.visible = showPilot;
      if (showPilot) {
        const lod: DetailLevel = dSq < 32 * 32 ? 0 : dSq < 70 * 70 ? 1 : 2;
        p.pilotAnimAccum += dt;
        if (lod === 0 || p.pilotAnimAccum >= 0.05) {
          const stepDt = lod === 0 ? dt : p.pilotAnimAccum;
          p.pilotAnimAccum = 0;
          p.pilotRig.setDetailLevel(lod);
          p.pilotRig.updatePose(stepDt, 'drive', 0, 0, -p.roll);
        }
      }
    }
  }

  private updateHelicopter(
    dt: number,
    hasCamera: boolean,
    isRidingId: string | null,
  ): void {
    const h = this.helicopter;
    const targetPad = h.targetPadIdx === 0 ? AIRPORT_HELIPAD : HOSPITAL_HELIPAD;

    const rotorSpin = h.phase === 'dwell' ? 6.0 : 22.0;
    h.mainRotor.rotation.y += rotorSpin * dt;
    h.tailRotor.rotation.x += rotorSpin * 1.8 * dt;

    switch (h.phase) {
      case 'dwell': {
        h.speed = 0;
        h.pitch = 0;
        h.phaseTimer -= dt;
        if (h.phaseTimer <= 0) {
          h.phase = 'climb';
        }
        break;
      }
      case 'climb': {
        h.speed = 9.5;
        h.position.y += 9.5 * dt;
        if (h.position.y >= Math.max(targetPad.y + 34, 62)) {
          h.phase = 'cruise';
        }
        break;
      }
      case 'cruise': {
        const dx = targetPad.x - h.position.x;
        const dz = targetPad.z - h.position.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = Math.atan2(dx, dz);
        h.yaw += shortestAngleDiff(h.yaw, targetYaw) * (1 - Math.exp(-3.5 * dt));

        const desiredSpeed = dist < 45 ? Math.max(6, dist * 0.7) : 34.0;
        h.speed = THREE.MathUtils.lerp(h.speed, desiredSpeed, 1 - Math.exp(-2.8 * dt));
        h.pitch = THREE.MathUtils.lerp(
          h.pitch,
          THREE.MathUtils.clamp(h.speed * 0.0055, 0, 0.18),
          1 - Math.exp(-4 * dt),
        );

        if (dist > 1.2) {
          h.position.x += (dx / dist) * h.speed * dt;
          h.position.z += (dz / dist) * h.speed * dt;
        }
        h.position.y = THREE.MathUtils.lerp(h.position.y, 64.0, 1 - Math.exp(-2 * dt));

        if (dist < 2.2) {
          h.position.x = targetPad.x;
          h.position.z = targetPad.z;
          h.phase = 'descend';
        }
        break;
      }
      case 'descend': {
        h.speed = 6.0;
        h.pitch = THREE.MathUtils.lerp(h.pitch, 0, 1 - Math.exp(-6 * dt));
        h.position.y -= 7.2 * dt;
        if (h.position.y <= targetPad.y) {
          h.position.copy(targetPad);
          h.phase = 'dwell';
          h.phaseTimer = 10.5;
          h.targetPadIdx = h.targetPadIdx === 0 ? 1 : 0;
        }
        break;
      }
    }

    let visible = true;
    if (hasCamera && isRidingId !== h.id) {
      _cullSphere.center.copy(h.position);
      _cullSphere.radius = 9;
      visible = _frustum.intersectsSphere(_cullSphere);
    }
    h.group.visible = visible;
    if (visible) {
      h.group.position.copy(h.position);
      h.group.rotation.set(h.pitch, h.yaw, 0, 'YXZ');

      const dSq = (h.position.x - this.refX) ** 2 + (h.position.z - this.refZ) ** 2;
      const showPilot = dSq < 120 * 120 || isRidingId === h.id;
      h.pilotRig.root.visible = showPilot;
      if (showPilot) {
        const lod: DetailLevel = dSq < 28 * 28 ? 0 : dSq < 64 * 64 ? 1 : 2;
        const onPadInspect = h.phase === 'dwell' && h.phaseTimer > 2.2 && h.phaseTimer < 7.2;
        if (onPadInspect) {
          h.pilotRig.root.position.set(1.65, 0.05, 1.9);
          h.pilotRig.root.rotation.y = -Math.PI * 0.45;
        } else {
          h.pilotRig.root.position.set(0.45, 0.68, 2.35);
          h.pilotRig.root.rotation.y = 0;
        }
        h.pilotAnimAccum += dt;
        if (lod === 0 || h.pilotAnimAccum >= 0.05) {
          const stepDt = lod === 0 ? dt : h.pilotAnimAccum;
          h.pilotAnimAccum = 0;
          h.pilotRig.setDetailLevel(lod);
          h.pilotRig.updatePose(stepDt, onPadInspect ? 'interact' : 'drive', 0, 0, 0);
        }
      }
    }
  }

  public dispose(): void {
    for (const j of this.jets) {
      for (const r of j.crewRigs) r.dispose();
    }
    this.propPlane?.pilotRig.dispose();
    this.helicopter?.pilotRig.dispose();
    if (this.ownsAssetPool) {
      this.assetPool.dispose();
    }
    this.securityFence.dispose();
    this.terminalBuilder.dispose();
    this.passengers.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
