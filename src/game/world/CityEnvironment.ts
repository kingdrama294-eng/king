import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  createBrickApartmentBlock,
  createCivicPlazaPavilion,
  createKillaTower,
  createModernCivicBuilding,
  createRetailPodium,
  createSkyBridge,
} from './CityBuildings';
import {
  createBarrel,
  createBollard,
  createBusShelter,
  createCafeTableSet,
  createChargingStation,
  createCrate,
  createDigitalWayfinder,
  createDumpster,
  createFireHydrant,
  createGlowingPlanter,
  createGraffitiDecal,
  createJerseyBarrier,
  createParkBench,
  createParkedCar,
  createPowerTransformer,
  createRoadSign,
  createRobotFoodStall,
  createStreetlight,
  createStreetTree,
  createTrafficCone,
  createTrafficSignal,
  createTrashBin,
  createTrashRobot,
  createVendingKiosk,
  PropBuilderContext,
} from './CityProps';
import { DynamicObjectManager } from './DynamicObjectManager';
import { mergeStaticGroupMeshes } from './GeometryBatcher';
import { SignalAspect } from './RoadGraph';
import { MERIDIAN_TIME_PRESETS } from './MeridianTheme';
import { INFRASTRUCTURE_SCALE } from './WorldScale';

const SIDEWALK_HEIGHT = INFRASTRUCTURE_SCALE.sidewalkHeight;
const SKY_HORIZON_COLOR = MERIDIAN_TIME_PRESETS.day.skyHorizonHex;

export class CityEnvironment {
  public readonly root = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly rimLight: THREE.DirectionalLight;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly nsSignals: THREE.Group[] = [];
  private readonly ewSignals: THREE.Group[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects?: DynamicObjectManager,
  ) {
    this.root.name = 'PhonixCityDistrict';
    scene.add(this.root);

    // Sky & matching horizon fog
    scene.background = new THREE.Color(SKY_HORIZON_COLOR);
    scene.fog = new THREE.FogExp2(SKY_HORIZON_COLOR, 0.0029);

    // Outdoor Daylight 3-Point Rig (Meridian City crisp glossy contrast)
    const dayPreset = MERIDIAN_TIME_PRESETS.day;
    this.hemiLight = new THREE.HemisphereLight(
      dayPreset.hemiSkyHex,
      dayPreset.hemiGroundHex,
      dayPreset.hemiIntensity,
    );
    this.hemiLight.position.set(0, 80, 0);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      dayPreset.sunOrMoonColorHex,
      dayPreset.sunOrMoonIntensity,
    );
    this.sunLight.position.set(55, 85, 42);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 210;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.024;
    this.sunLight.shadow.radius = 1.6;
    this.root.add(this.sunLight);
    this.root.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(
      dayPreset.rimHex,
      dayPreset.rimIntensity,
    );
    this.rimLight.position.set(-50, 40, -60);
    this.rimLight.castShadow = false;
    this.root.add(this.rimLight);

    this.buildDistrict();

    const skipObjects = new Set<THREE.Object3D>([
      ...this.nsSignals,
      ...this.ewSignals,
    ]);
    if (this.dynamicObjects) {
      const props = this.dynamicObjects.getProps();
      for (let i = 0; i < props.length; i++) {
        skipObjects.add(props[i].mesh);
      }
    }
    mergeStaticGroupMeshes(this.root, {
      spatialCellSize: 96,
      trackGeo: this.trackGeo,
      skipObjects,
    });
  }

  private trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    this.geometries.push(geo);
    return geo;
  };

  private trackMat = <T extends THREE.Material>(mat: T): T => {
    this.materials.push(mat);
    return mat;
  };

  private buildDistrict(): void {
    const ctx: PropBuilderContext = {
      materials: this.materialLib,
      collision: this.collision,
      dynamicObjects: this.dynamicObjects,
      trackGeo: this.trackGeo,
      trackMat: this.trackMat,
    };

    this.collision.setBaseGroundY(0);

    // 1. Core Ground Base Pad (confined to ±86m so outer Metropolis garage pit & sea stay unobstructed)
    const terrainGeo = this.trackGeo(new THREE.PlaneGeometry(172, 172));
    const terrain = new THREE.Mesh(terrainGeo, this.materialLib.horizonTerrain);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.06;
    terrain.receiveShadow = true;
    this.root.add(terrain);

    // 2. District Asphalt Road Bed (156m x 156m at y = 0)
    const roadBed = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(156, 156)),
      this.materialLib.asphalt,
    );
    roadBed.rotation.x = -Math.PI / 2;
    roadBed.position.y = 0;
    roadBed.receiveShadow = true;
    this.root.add(roadBed);

    // 3. Road Markings & Crosswalks
    this.buildRoadMarkings();

    // 4. Four Core City Blocks (Sidewalk Decks y = 0 .. 0.14)
    const blockCenters: [number, number, string][] = [
      [-36, -36, 'NW'],
      [36, -36, 'NE'],
      [-36, 36, 'SW'],
      [36, 36, 'SE'],
    ];

    const blockGeo = this.trackGeo(
      new THREE.BoxGeometry(56, SIDEWALK_HEIGHT, 56),
    );
    const curbLongGeo = this.trackGeo(
      new THREE.BoxGeometry(56.2, SIDEWALK_HEIGHT + 0.02, 0.24),
    );
    const curbSideGeo = this.trackGeo(
      new THREE.BoxGeometry(0.24, SIDEWALK_HEIGHT + 0.02, 56.2),
    );
    const curbY = (SIDEWALK_HEIGHT + 0.02) / 2;

    for (const [bx, bz, tag] of blockCenters) {
      const deck = new THREE.Mesh(blockGeo, this.materialLib.sidewalk);
      deck.position.set(bx, SIDEWALK_HEIGHT / 2, bz);
      deck.receiveShadow = true;
      this.root.add(deck);

      // Granite block perimeter curbs
      for (const side of [-1, 1]) {
        const curbZ = new THREE.Mesh(curbLongGeo, this.materialLib.curb);
        curbZ.position.set(bx, curbY, bz + side * 28.0);
        curbZ.receiveShadow = true;
        this.root.add(curbZ);

        const curbX = new THREE.Mesh(curbSideGeo, this.materialLib.curb);
        curbX.position.set(bx + side * 28.0, curbY, bz);
        curbX.receiveShadow = true;
        this.root.add(curbX);
      }

      this.collision.addCenteredBox(
        `block-deck-${tag}`,
        bx,
        0,
        bz,
        56,
        SIDEWALK_HEIGHT,
        56,
        { blockCamera: false, tag: 'sidewalk' },
      );
    }

    // Yellow tactile crosswalk curb strips at the 8 intersection corners (InstancedMesh)
    const tacGeo = this.trackGeo(new THREE.BoxGeometry(1, 0.025, 1));
    const tacInst = new THREE.InstancedMesh(
      tacGeo,
      this.materialLib.tactileYellow,
      8,
    );
    const tacDummy = new THREE.Object3D();
    let tacIdx = 0;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        tacDummy.position.set(sx * 10.5, SIDEWALK_HEIGHT + 0.012, sz * 8.65);
        tacDummy.scale.set(3.4, 1, 0.65);
        tacDummy.updateMatrix();
        tacInst.setMatrixAt(tacIdx++, tacDummy.matrix);

        tacDummy.position.set(sx * 8.65, SIDEWALK_HEIGHT + 0.012, sz * 10.5);
        tacDummy.scale.set(0.65, 1, 3.4);
        tacDummy.updateMatrix();
        tacInst.setMatrixAt(tacIdx++, tacDummy.matrix);
      }
    }
    tacInst.instanceMatrix.needsUpdate = true;
    tacInst.computeBoundingSphere();
    this.root.add(tacInst);

    // Outer perimeter sidewalks (framing the outer ring road at ±76..±86)
    this.buildOuterSidewalks();

    // 5. Block NW (-64..-8, -64..-8): 120-Floor KILLA Tower Flagship + Bio-Cafe + Pocket Park
    this.root.add(
      createKillaTower(ctx, -42, SIDEWALK_HEIGHT, -44, 'killa-tower'),
    );
    this.root.add(
      createRetailPodium(
        ctx,
        -22,
        SIDEWALK_HEIGHT,
        -20,
        16,
        6.2,
        14,
        0,
        0x7c3aed,
        'nw-cafe',
      ),
    );
    // Pocket park lawn in NW corner near intersection
    this.addGrassLawn(-48, -20, 14, 14);
    this.root.add(
      createStreetTree(ctx, -50, SIDEWALK_HEIGHT, -22, 1.05, 0.4, 'nw-tree-1'),
      createStreetTree(ctx, -44, SIDEWALK_HEIGHT, -16, 0.92, 1.9, 'nw-tree-2'),
      createParkBench(ctx, -39, SIDEWALK_HEIGHT, -14, 0, 'nw-bench-1'),
      createParkBench(ctx, -20, SIDEWALK_HEIGHT, -11.2, 0, 'nw-bench-2'),
      createCafeTableSet(ctx, -28, SIDEWALK_HEIGHT, -11.4, 0x7c3aed, 'nw-cafe-table-1'),
      createCafeTableSet(ctx, -32, SIDEWALK_HEIGHT, -11.4, 0x06b6d4, 'nw-cafe-table-2'),
      createDumpster(ctx, -59, SIDEWALK_HEIGHT, -44, 0, 'nw-dumpster-1'),
      createVendingKiosk(ctx, -14.5, SIDEWALK_HEIGHT, -21, -Math.PI / 2, 'nw-vending-1'),
      createDigitalWayfinder(ctx, -11.6, SIDEWALK_HEIGHT, -13.2, Math.PI / 4, 'nw-wayfinder'),
      createChargingStation(ctx, -11.8, SIDEWALK_HEIGHT, -32, Math.PI / 2, 'nw-charger-1'),
      createSkyBridge(ctx, -28, 12.2, -44, 34, 12.2, -44, 4.2, this.materialLib.neonCyan),
    );

    // 6. Block NE (+8..+64, -64..-8): Founders Plaza + Walkable Stepped Pavilion + Meridian Cultural Hub
    const plazaFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(46, 0.04, 46)),
      this.materialLib.plazaTile,
    );
    plazaFloor.position.set(34, SIDEWALK_HEIGHT + 0.02, -34);
    plazaFloor.receiveShadow = true;
    this.root.add(plazaFloor);
    // Illuminated cyan perimeter inlaid light strips framing Founders Plaza
    const plazaRimNS = this.trackGeo(new THREE.BoxGeometry(46.2, 0.06, 0.28));
    const plazaRimEW = this.trackGeo(new THREE.BoxGeometry(0.28, 0.06, 46.2));
    for (const s of [-1, 1]) {
      const rNS = new THREE.Mesh(plazaRimNS, this.materialLib.neonCyan);
      rNS.position.set(34, SIDEWALK_HEIGHT + 0.03, -34 + s * 23);
      const rEW = new THREE.Mesh(plazaRimEW, this.materialLib.neonCyan);
      rEW.position.set(34 + s * 23, SIDEWALK_HEIGHT + 0.03, -34);
      this.root.add(rNS, rEW);
    }
    this.collision.addCenteredBox(
      'ne-plaza-pad',
      34,
      SIDEWALK_HEIGHT,
      -34,
      46,
      0.04,
      46,
      { blockCamera: false, tag: 'plaza' },
    );

    const plazaBaseY = SIDEWALK_HEIGHT + 0.04;
    this.root.add(
      createCivicPlazaPavilion(ctx, 25, plazaBaseY, -25, 'ne-pavilion'),
      createModernCivicBuilding(
        ctx,
        46,
        plazaBaseY,
        -46,
        24,
        14,
        18,
        'ne-civic-center',
      ),
    );
    this.addGrassLawn(48, -20, 12, 12);
    this.root.add(
      createStreetTree(ctx, 48, plazaBaseY, -20, 1.15, 0.8, 'ne-tree-1'),
      createStreetTree(ctx, 20, plazaBaseY, -48, 1.0, 2.2, 'ne-tree-2'),
      createParkBench(ctx, 16, plazaBaseY, -34, Math.PI / 2, 'ne-bench-1'),
      createParkBench(ctx, 34, plazaBaseY, -14, 0, 'ne-bench-2'),
      createCrate(ctx, 38, plazaBaseY, -25, 1.4, 0.8, 1.4, 'ne-crate-1'),
      createCrate(ctx, 39.6, plazaBaseY, -25, 1.4, 1.35, 1.4, 'ne-crate-2'),
      createGlowingPlanter(ctx, 16, plazaBaseY, -16, 0, 0x00f0ff, 'ne-planter-1'),
      createGlowingPlanter(ctx, 50, plazaBaseY, -16, 0, 0x10b981, 'ne-planter-2'),
      createTrashRobot(ctx, 18.5, plazaBaseY, -22, Math.PI / 3, 'ne-trash-bot'),
      createRobotFoodStall(ctx, 48, plazaBaseY, -31, -Math.PI / 2, 0x00f0ff, 'ne-food-stall'),
    );

    // 7. Block SW (-64..-8, +8..+64): Meridian Tower Residences + Cyber Market + Courtyard
    this.root.add(
      createBrickApartmentBlock(ctx, -40, SIDEWALK_HEIGHT, 40, 'sw-apartments'),
      createRetailPodium(
        ctx,
        -20,
        SIDEWALK_HEIGHT,
        20,
        15,
        5.8,
        14,
        Math.PI,
        0x0284c7,
        'sw-market',
      ),
    );
    this.addGrassLawn(-46, 18, 16, 14);
    this.root.add(
      createStreetTree(ctx, -48, SIDEWALK_HEIGHT, 18, 1.08, 1.2, 'sw-tree-1'),
      createStreetTree(ctx, -40, SIDEWALK_HEIGHT, 16, 0.96, 2.8, 'sw-tree-2'),
      createParkBench(ctx, -28, SIDEWALK_HEIGHT, 12, Math.PI, 'sw-bench-1'),
      createCafeTableSet(ctx, -33, SIDEWALK_HEIGHT, 12.2, 0x1d4ed8, 'sw-cafe-table-1'),
      createParkBench(ctx, -56, SIDEWALK_HEIGHT, 24, Math.PI / 2, 'sw-bench-2'),
      createRobotFoodStall(ctx, -24, SIDEWALK_HEIGHT, 36, Math.PI / 2, 0xff2ec4, 'sw-food-stall'),
      createVendingKiosk(ctx, -14, SIDEWALK_HEIGHT, 26, Math.PI, 'sw-vending-1'),
      createGraffitiDecal(ctx, -27.94, SIDEWALK_HEIGHT + 2.1, 40, Math.PI / 2, 4.6, 2.4, 0),
      createGraffitiDecal(ctx, -40, SIDEWALK_HEIGHT + 2.1, 49.06, 0, 5.2, 2.5, 1),
    );

    // 8. Block SE (+8..+64, +8..+64): Tech Annex + Bus Shelter + Jump/Physics Test Yard
    this.root.add(
      createModernCivicBuilding(
        ctx,
        44,
        SIDEWALK_HEIGHT,
        42,
        22,
        15,
        20,
        'se-tech-annex',
      ),
      createBusShelter(ctx, 11.2, SIDEWALK_HEIGHT, 24, Math.PI / 2, 'se-bus-stop'),
    );
    // Physics & jump platform yard in SE near intersection
    this.addGrassLawn(46, 18, 14, 14);
    this.root.add(
      createStreetTree(ctx, 48, SIDEWALK_HEIGHT, 18, 1.1, 0.3, 'se-tree-1'),
      createCrate(ctx, 20, SIDEWALK_HEIGHT, 20, 1.6, 0.65, 1.6, 'se-crate-1'),
      createCrate(ctx, 22, SIDEWALK_HEIGHT, 20, 1.6, 1.2, 1.6, 'se-crate-2'),
      createCrate(ctx, 24.2, SIDEWALK_HEIGHT, 20, 1.8, 1.75, 1.8, 'se-crate-3'),
      createCrate(ctx, 20, SIDEWALK_HEIGHT, 24, 2.2, 0.95, 1.4, 'se-crate-4'),
      createBarrel(ctx, 16.5, SIDEWALK_HEIGHT, 16.5, 0x2563eb, 'se-barrel-1'),
      createBarrel(ctx, 17.6, SIDEWALK_HEIGHT, 17.2, 0xb91c1c, 'se-barrel-2'),
      createBarrel(ctx, 16.2, SIDEWALK_HEIGHT, 18.0, 0xd97706, 'se-barrel-3'),
      createBarrel(ctx, -14.0, SIDEWALK_HEIGHT, 13.5, 0x2563eb, 'sw-barrel-1'),
      createBarrel(ctx, -15.2, SIDEWALK_HEIGHT, 14.0, 0xd97706, 'sw-barrel-2'),
      createBarrel(ctx, 14.5, plazaBaseY, -14.5, 0xb91c1c, 'ne-barrel-1'),
      createPowerTransformer(ctx, 13.5, SIDEWALK_HEIGHT, 11.2, 0, 'xfmr-se'),
      createPowerTransformer(ctx, -13.5, SIDEWALK_HEIGHT, -11.2, Math.PI, 'xfmr-nw'),
      createPowerTransformer(ctx, 13.5, plazaBaseY, -11.5, Math.PI, 'xfmr-ne'),
      createPowerTransformer(ctx, -13.5, SIDEWALK_HEIGHT, 11.2, 0, 'xfmr-sw'),
      createDigitalWayfinder(ctx, 11.6, SIDEWALK_HEIGHT, 13.2, -Math.PI * 0.75, 'se-wayfinder'),
      createChargingStation(ctx, 11.8, SIDEWALK_HEIGHT, 32, -Math.PI / 2, 'se-charger-1'),
      createTrashRobot(ctx, 14.8, SIDEWALK_HEIGHT, 26, -Math.PI / 4, 'se-trash-bot'),
      createGlowingPlanter(ctx, 30, SIDEWALK_HEIGHT, 30, 0.4, 0xa855f7, 'se-planter-1'),
    );

    // 9. Streetlights, Traffic Signals, Hydrants, Bollards, Sidewalk Trees
    this.populateStreetFurniture(ctx);

    // 10. Parked Vehicles along Roads
    this.populateVehicles(ctx);

    // 11. Perimeter Safety Barriers & Distant Skyline Backdrop
    this.buildPerimeterAndSkyline();

    // 12. Merge static city block/curb/lawn/wall/building geometry while preserving dynamic props & signals
    const skipObjects = new Set<THREE.Object3D>([
      ...this.nsSignals,
      ...this.ewSignals,
    ]);
    if (this.dynamicObjects) {
      const props = this.dynamicObjects.getProps();
      for (let i = 0; i < props.length; i++) {
        skipObjects.add(props[i].mesh);
      }
    }
    mergeStaticGroupMeshes(this.root, {
      trackGeo: this.trackGeo,
      skipObjects,
    });
  }

  private addGrassLawn(cx: number, cz: number, w: number, d: number): void {
    const lawn = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w, 0.03, d)),
      this.materialLib.grass,
    );
    lawn.position.set(cx, SIDEWALK_HEIGHT + 0.015, cz);
    lawn.receiveShadow = true;
    this.root.add(lawn);
  }

  private buildOuterSidewalks(): void {
    const segments: [number, number, number, number, string][] = [
      [0, -81, 172, 10, 'north'],
      [0, 81, 172, 10, 'south'],
      [-81, 0, 10, 152, 'west'],
      [81, 0, 10, 152, 'east'],
    ];

    for (const [cx, cz, w, d, name] of segments) {
      const mesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, SIDEWALK_HEIGHT, d)),
        this.materialLib.sidewalk,
      );
      mesh.position.set(cx, SIDEWALK_HEIGHT / 2, cz);
      mesh.receiveShadow = true;
      this.root.add(mesh);

      this.collision.addCenteredBox(
        `outer-walk-${name}`,
        cx,
        0,
        cz,
        w,
        SIDEWALK_HEIGHT,
        d,
        { blockCamera: false, tag: 'sidewalk' },
      );
    }
  }

  private buildRoadMarkings(): void {
    const dummy = new THREE.Object3D();
    const unitPlane = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    unitPlane.rotateX(-Math.PI / 2);

    // 1. Double solid amber centerlines on N-S Avenue and E-W Street (4 instances in 1 InstancedMesh)
    const centerSegLen = 61;
    const centerMid = 14.8 + centerSegLen / 2;
    const amberInst = new THREE.InstancedMesh(
      unitPlane,
      this.materialLib.roadMarkingAmber,
      8,
    );
    amberInst.receiveShadow = true;
    let aIdx = 0;
    for (const dirSign of [-1, 1]) {
      for (const lineOff of [-0.17, 0.17]) {
        dummy.position.set(lineOff, 0.014, dirSign * centerMid);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.14, 1, centerSegLen);
        dummy.updateMatrix();
        amberInst.setMatrixAt(aIdx++, dummy.matrix);

        dummy.position.set(dirSign * centerMid, 0.014, lineOff);
        dummy.scale.set(centerSegLen, 1, 0.14);
        dummy.updateMatrix();
        amberInst.setMatrixAt(aIdx++, dummy.matrix);
      }
    }
    amberInst.instanceMatrix.needsUpdate = true;
    amberInst.computeBoundingSphere();
    this.root.add(amberInst);

    // 2. White lane dividers + stop bars + arrow shafts + zebra crosswalks (92 instances in 1 InstancedMesh)
    const dashCoords = [-68, -60, -52, -44, -36, -28, -20, 20, 28, 36, 44, 52, 60, 68];
    const whiteCount = dashCoords.length * 4 + 4 + 4 + 7 * 4;
    const whiteInst = new THREE.InstancedMesh(
      unitPlane,
      this.materialLib.roadMarkingWhite,
      whiteCount,
    );
    whiteInst.receiveShadow = true;
    let wIdx = 0;

    for (const pos of dashCoords) {
      for (const laneOff of [-4.1, 4.1]) {
        dummy.position.set(laneOff, 0.014, pos);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.13, 1, 2.8);
        dummy.updateMatrix();
        whiteInst.setMatrixAt(wIdx++, dummy.matrix);

        dummy.position.set(pos, 0.014, laneOff);
        dummy.scale.set(2.8, 1, 0.13);
        dummy.updateMatrix();
        whiteInst.setMatrixAt(wIdx++, dummy.matrix);
      }
    }

    for (const s of [-1, 1]) {
      dummy.position.set(-s * 2.1, 0.015, s * 14.0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(3.6, 1, 0.44);
      dummy.updateMatrix();
      whiteInst.setMatrixAt(wIdx++, dummy.matrix);

      dummy.position.set(s * 14.0, 0.015, s * 2.1);
      dummy.scale.set(0.44, 1, 3.6);
      dummy.updateMatrix();
      whiteInst.setMatrixAt(wIdx++, dummy.matrix);
    }

    const arrows: [number, number, number][] = [
      [-2.1, 20.5, 0],
      [2.1, -20.5, Math.PI],
      [20.5, 2.1, Math.PI / 2],
      [-20.5, -2.1, -Math.PI / 2],
    ];
    for (const [ax, az, yaw] of arrows) {
      dummy.position.set(ax, 0.015, az);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(0.22, 1, 1.8);
      dummy.updateMatrix();
      whiteInst.setMatrixAt(wIdx++, dummy.matrix);
    }

    for (let i = -3; i <= 3; i++) {
      const offset = i * 1.8;
      for (const zCross of [-10.5, 10.5]) {
        dummy.position.set(offset, 0.016, zCross);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.65, 1, 3.2);
        dummy.updateMatrix();
        whiteInst.setMatrixAt(wIdx++, dummy.matrix);
      }
      for (const xCross of [-10.5, 10.5]) {
        dummy.position.set(xCross, 0.016, offset);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(3.2, 1, 0.65);
        dummy.updateMatrix();
        whiteInst.setMatrixAt(wIdx++, dummy.matrix);
      }
    }
    whiteInst.instanceMatrix.needsUpdate = true;
    whiteInst.computeBoundingSphere();
    this.root.add(whiteInst);

    // 3. Arrow heads (4 instances in 1 InstancedMesh)
    const arrowHeadGeo = this.trackGeo(new THREE.CircleGeometry(0.42, 3));
    arrowHeadGeo.rotateX(-Math.PI / 2);
    arrowHeadGeo.rotateY(Math.PI / 2);
    const arrowHeads = new THREE.InstancedMesh(
      arrowHeadGeo,
      this.materialLib.roadMarkingWhite,
      arrows.length,
    );
    arrows.forEach(([ax, az, yaw], idx) => {
      dummy.position.set(ax - Math.sin(yaw) * 1.05, 0.015, az - Math.cos(yaw) * 1.05);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      arrowHeads.setMatrixAt(idx, dummy.matrix);
    });
    arrowHeads.instanceMatrix.needsUpdate = true;
    arrowHeads.computeBoundingSphere();
    this.root.add(arrowHeads);

    // 4. Cast-iron manhole covers & curbside storm drain grates (InstancedMesh)
    const manholeGeo = this.trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 0.025, 12));
    const mhCoords: [number, number][] = [
      [-1.4, -26],
      [1.4, 26],
      [26, -1.4],
      [-26, 1.4],
      [0, 0],
    ];
    const mhInst = new THREE.InstancedMesh(
      manholeGeo,
      this.materialLib.darkSteel,
      mhCoords.length,
    );
    mhInst.receiveShadow = true;
    mhCoords.forEach(([mx, mz], idx) => {
      dummy.position.set(mx, 0.012, mz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mhInst.setMatrixAt(idx, dummy.matrix);
    });
    mhInst.instanceMatrix.needsUpdate = true;
    mhInst.computeBoundingSphere();
    this.root.add(mhInst);

    const grateGeo = this.trackGeo(new THREE.BoxGeometry(0.6, 0.025, 1.1));
    const grateInst = new THREE.InstancedMesh(grateGeo, this.materialLib.drainGrateMat, 8);
    let gIdx = 0;
    for (const side of [-1, 1]) {
      for (const p of [-34, 34]) {
        dummy.position.set(side * 7.55, 0.012, p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        grateInst.setMatrixAt(gIdx++, dummy.matrix);

        dummy.position.set(p, 0.012, side * 7.55);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.updateMatrix();
        grateInst.setMatrixAt(gIdx++, dummy.matrix);
      }
    }
    grateInst.instanceMatrix.needsUpdate = true;
    grateInst.computeBoundingSphere();
    this.root.add(grateInst);
  }

  private populateStreetFurniture(ctx: PropBuilderContext): void {
    // 4 Traffic signals at main intersection corners
    const sigNW = createTrafficSignal(ctx, -9.2, SIDEWALK_HEIGHT, -9.2, 0, 'sig-nw');
    const sigNE = createTrafficSignal(ctx, 9.2, SIDEWALK_HEIGHT, -9.2, -Math.PI / 2, 'sig-ne');
    const sigSE = createTrafficSignal(ctx, 9.2, SIDEWALK_HEIGHT, 9.2, Math.PI, 'sig-se');
    const sigSW = createTrafficSignal(ctx, -9.2, SIDEWALK_HEIGHT, 9.2, Math.PI / 2, 'sig-sw');
    this.nsSignals.push(sigNW, sigSE);
    this.ewSignals.push(sigNE, sigSW);
    this.root.add(sigNW, sigNE, sigSE, sigSW);

    // Streetlights lining the main avenue & street
    const lampCoords: [number, number, number][] = [
      [-9.2, -24, Math.PI / 2],
      [-9.2, -48, Math.PI / 2],
      [9.2, -24, -Math.PI / 2],
      [9.2, -48, -Math.PI / 2],
      [-9.2, 24, Math.PI / 2],
      [-9.2, 48, Math.PI / 2],
      [9.2, 24, -Math.PI / 2],
      [9.2, 48, -Math.PI / 2],
      [-26, -9.2, 0],
      [-50, -9.2, 0],
      [26, -9.2, 0],
      [50, -9.2, 0],
      [-26, 9.2, Math.PI],
      [-50, 9.2, Math.PI],
      [26, 9.2, Math.PI],
      [50, 9.2, Math.PI],
    ];
    lampCoords.forEach(([lx, lz, rotY], idx) => {
      this.root.add(
        createStreetlight(ctx, lx, SIDEWALK_HEIGHT, lz, rotY, `lamp-${idx}`),
      );
    });

    // Boulevard street trees along avenue sidewalks
    const treeCoords: [number, number, number][] = [
      [-10.4, -36, 0.95],
      [10.4, -36, 1.05],
      [-10.4, 36, 1.0],
      [10.4, 36, 0.92],
      [-36, -10.4, 1.02],
      [36, -10.4, 0.98],
      [-36, 10.4, 1.06],
      [36, 10.4, 0.94],
    ];
    treeCoords.forEach(([tx, tz, sc], idx) => {
      this.root.add(
        createStreetTree(
          ctx,
          tx,
          SIDEWALK_HEIGHT,
          tz,
          sc,
          idx * 0.9,
          `blvd-tree-${idx}`,
        ),
      );
    });

    // Hydrants, corner bollards, road signs, trash bins & construction barriers
    this.root.add(
      createFireHydrant(ctx, -9.6, SIDEWALK_HEIGHT, -14, 'hydrant-1'),
      createFireHydrant(ctx, 9.6, SIDEWALK_HEIGHT, 14, 'hydrant-2'),
      createBollard(ctx, -10.5, SIDEWALK_HEIGHT, -10.5, 'bollard-1'),
      createBollard(ctx, 10.5, SIDEWALK_HEIGHT, -10.5, 'bollard-2'),
      createBollard(ctx, 10.5, SIDEWALK_HEIGHT, 10.5, 'bollard-3'),
      createBollard(ctx, -10.5, SIDEWALK_HEIGHT, 10.5, 'bollard-4'),
      createRoadSign(ctx, -8.8, SIDEWALK_HEIGHT, -15.2, 0, 'stop', 'sign-stop-nw'),
      createRoadSign(ctx, 8.8, SIDEWALK_HEIGHT, 15.2, Math.PI, 'stop', 'sign-stop-se'),
      createRoadSign(ctx, -8.8, SIDEWALK_HEIGHT, 28, Math.PI / 2, 'speed', 'sign-spd-sw'),
      createRoadSign(ctx, 8.8, SIDEWALK_HEIGHT, -28, -Math.PI / 2, 'ped', 'sign-ped-ne'),
      createTrashBin(ctx, -10.2, SIDEWALK_HEIGHT, -18.5, 'bin-nw-1'),
      createTrashBin(ctx, 10.2, SIDEWALK_HEIGHT, -18.5, 'bin-ne-1'),
      createTrashBin(ctx, -10.2, SIDEWALK_HEIGHT, 18.5, 'bin-sw-1'),
      createTrashBin(ctx, 10.2, SIDEWALK_HEIGHT, 18.5, 'bin-se-1'),
      createJerseyBarrier(ctx, 15.5, SIDEWALK_HEIGHT, 29, 0, 'se-barrier-1'),
      createJerseyBarrier(ctx, 18.4, SIDEWALK_HEIGHT, 29, 0, 'se-barrier-2'),
      createTrafficCone(ctx, 13.6, SIDEWALK_HEIGHT, 28.2, 'se-cone-1'),
      createTrafficCone(ctx, 13.6, SIDEWALK_HEIGHT, 30.2, 'se-cone-2'),
      createDumpster(ctx, -29, SIDEWALK_HEIGHT, 28, Math.PI / 2, 'sw-dumpster-1'),
      createParkBench(ctx, 22, SIDEWALK_HEIGHT, 11.4, Math.PI, 'se-bench-1'),
      createParkBench(ctx, -61, SIDEWALK_HEIGHT, -26, Math.PI / 2, 'nw-bench-3'),
      createStreetlight(ctx, -78, SIDEWALK_HEIGHT, -42, Math.PI / 2, 'out-lamp-w1'),
      createStreetlight(ctx, -78, SIDEWALK_HEIGHT, 42, Math.PI / 2, 'out-lamp-w2'),
      createStreetlight(ctx, 78, SIDEWALK_HEIGHT, -42, -Math.PI / 2, 'out-lamp-e1'),
      createStreetlight(ctx, 78, SIDEWALK_HEIGHT, 42, -Math.PI / 2, 'out-lamp-e2'),
      createStreetTree(ctx, -78, SIDEWALK_HEIGHT, -20, 1.0, 0.7, 'out-tree-1'),
      createStreetTree(ctx, 78, SIDEWALK_HEIGHT, 20, 1.05, 1.5, 'out-tree-2'),
      createStreetTree(ctx, -20, SIDEWALK_HEIGHT, -78, 0.95, 2.1, 'out-tree-3'),
      createStreetTree(ctx, 20, SIDEWALK_HEIGHT, 78, 1.02, 0.3, 'out-tree-4'),
    );
  }

  private populateVehicles(ctx: PropBuilderContext): void {
    this.root.add(
      createParkedCar(ctx, -5.8, 0, -28, 0, 0x2c4a6e, 'car-1', 'sedan'),
      createParkedCar(ctx, -5.8, 0, -37, 0, 0x8b2e2e, 'car-2', 'suv'),
      createParkedCar(ctx, 5.8, 0, 31, Math.PI, 0xd4d7dc, 'car-3', 'coupe'),
      createParkedCar(ctx, -31, 0, 5.8, Math.PI / 2, 0x3b4d42, 'car-4', 'van'),
      createParkedCar(ctx, 32, 0, -5.8, -Math.PI / 2, 0x383d46, 'car-5', 'truck'),
      createParkedCar(ctx, 5.8, 0, -34, Math.PI, 0x0f766e, 'car-6', 'sedan'),
      createParkedCar(ctx, -38, 0, -5.8, -Math.PI / 2, 0xb45309, 'car-7', 'coupe'),
      createParkedCar(ctx, 38, 0, 5.8, Math.PI / 2, 0x1e293b, 'car-8', 'suv'),
    );
  }

  private buildPerimeterAndSkyline(): void {
    // Low concrete perimeter curb/barriers at ±84m with 15m-wide open N/S/E/W highway portals
    const barrierThick = 1.2;
    const barrierHeight = 1.1;
    const halfSpan = 76.5;

    const borders: [number, number, number, number, string][] = [
      [-45.75, -84, halfSpan, barrierThick, 'north-w'],
      [45.75, -84, halfSpan, barrierThick, 'north-e'],
      [-45.75, 84, halfSpan, barrierThick, 'south-w'],
      [45.75, 84, halfSpan, barrierThick, 'south-e'],
      [-84, -45.75, barrierThick, halfSpan, 'west-n'],
      [-84, 45.75, barrierThick, halfSpan, 'west-s'],
      [84, -45.75, barrierThick, halfSpan, 'east-n'],
      [84, 45.75, barrierThick, halfSpan, 'east-s'],
    ];

    for (const [bx, bz, w, d, name] of borders) {
      const wall = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, barrierHeight, d)),
        this.materialLib.concreteMid,
      );
      wall.position.set(bx, SIDEWALK_HEIGHT + barrierHeight / 2, bz);
      wall.castShadow = false;
      wall.receiveShadow = true;
      this.root.add(wall);

      this.collision.addCenteredBox(
        `perimeter-${name}`,
        bx,
        SIDEWALK_HEIGHT,
        bz,
        w,
        barrierHeight + 2,
        d,
        { blockCamera: false, tag: 'boundary' },
      );
    }
  }

  public syncCentralSignals(nsAspect: SignalAspect, ewAspect: SignalAspect): void {
    const apply = (groups: THREE.Group[], aspect: SignalAspect) => {
      for (let i = 0; i < groups.length; i++) {
        const mats = groups[i].userData.signalMats as
          | {
              redMat: THREE.MeshStandardMaterial;
              amberMat: THREE.MeshStandardMaterial;
              greenMat: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (!mats) continue;
        mats.redMat.emissiveIntensity = aspect === 'red' ? 2.0 : 0.14;
        mats.amberMat.emissiveIntensity = aspect === 'yellow' ? 2.0 : 0.14;
        mats.greenMat.emissiveIntensity = aspect === 'green' ? 2.0 : 0.14;
      }
    };
    apply(this.nsSignals, nsAspect);
    apply(this.ewSignals, ewAspect);
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
