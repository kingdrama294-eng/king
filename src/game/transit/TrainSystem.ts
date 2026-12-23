import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { NightGlowPool } from '../world/NightGlowPool';
import { VEHICLE_DIMENSIONS } from '../world/WorldScale';
import { RailNetwork, RailStationSpec } from './RailNetwork';
import { generateNpcAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidRig } from '../npc/HumanoidRig';
import {
  ActiveRideInfo,
  ActiveRideProvider,
  LiveTransitMapMarker,
  RideCameraMode,
  TransitAudioEmitter,
} from './TransitTypes';

const CAR_COUNT = 5;
const CAR_LENGTH = VEHICLE_DIMENSIONS.trainCar.length; // 20.0m
const CAR_WIDTH = VEHICLE_DIMENSIONS.trainCar.width; // 3.05m
const CAR_HEIGHT = VEHICLE_DIMENSIONS.trainCar.height; // 3.9m
const CAR_SPACING = 20.8;

interface TrainCarInstance {
  group: THREE.Group;
  doorLeft: THREE.Mesh;
  doorRight: THREE.Mesh;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  colliderId: string;
}

interface ActiveTrain {
  id: string;
  name: string;
  routeName: string;
  headS: number;
  speed: number;
  targetMaxSpeed: number;
  cars: TrainCarInstance[];
  dwellTimer: number;
  dockedStationId: string | null;
  lastServedStationId: string | null;
  doorOpenRatio: number;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  operatorRig: HumanoidRig;
  operatorAnimAccum: number;
  cameraMode: RideCameraMode;
  rideProvider: ActiveRideProvider;
}

const _carPos = new THREE.Vector3();
const _carDir = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

export class TrainSystem {
  public readonly root = new THREE.Group();
  private readonly trains: ActiveTrain[] = [];
  private readonly leadPositionsScratch: THREE.Vector3[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly assetPool: CharacterAssetPool;
  private readonly ownsAssetPool: boolean;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly railNetwork: RailNetwork,
    sharedAssetPool?: CharacterAssetPool,
  ) {
    this.root.name = 'PhonixTrains';
    scene.add(this.root);
    this.ownsAssetPool = !sharedAssetPool;
    this.assetPool = sharedAssetPool ?? new CharacterAssetPool();

    this.spawnTrains();
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private spawnTrains(): void {
    const trainDefs = [
      { id: 'train-express-1', name: 'PHONIX Express 101', color: 0x00b4d8, glowColor: 0x00f0ff, startFrac: 0.02 },
      { id: 'train-express-2', name: 'PHONIX Express 204', color: 0x7c3aed, glowColor: 0x9d4edd, startFrac: 0.52 },
    ];

    const bogieGeo = this.trackGeo(new THREE.BoxGeometry(2.5, 0.55, 3.2));
    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.2, 12));
    wheelGeo.rotateZ(Math.PI / 2);
    const roofPodGeo = this.trackGeo(new THREE.BoxGeometry(1.8, 0.28, 3.4));
    const winStripGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.92, CAR_LENGTH - 3.6));
    const maglevStripGeo = this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH + 0.06, 0.1, CAR_LENGTH - 0.5));
    const doorGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 2.15, 1.55));
    const gangwayGeo = this.trackGeo(new THREE.BoxGeometry(2.1, 2.75, 0.9));

    const winGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f7ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.12,
      }),
    );

    for (const def of trainDefs) {
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xeef4fc,
          roughness: 0.18,
          metalness: 0.55,
          clearcoat: 0.85,
        }),
      );
      const stripeMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.color,
          roughness: 0.26,
          metalness: 0.45,
        }),
      );
      const maglevGlowMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.glowColor,
          emissive: def.glowColor,
          emissiveIntensity: 1.25,
          roughness: 0.2,
        }),
      );
      const doorMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b1526,
          roughness: 0.28,
          metalness: 0.55,
        }),
      );
      const headlightMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdcf8ff,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.85,
        }),
      );
      const taillightMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          emissive: 0xff2446,
          emissiveIntensity: 1.35,
        }),
      );

      const headS = this.railNetwork.totalLength * def.startFrac;
      const cars: TrainCarInstance[] = [];

      for (let c = 0; c < CAR_COUNT; c++) {
        const carGroup = new THREE.Group();
        const isFrontCab = c === 0;
        const isRearCab = c === CAR_COUNT - 1;

        // Sleek maglev repulsor skirts & recessed bogies
        for (const bz of [-6.8, 6.8]) {
          const bogie = new THREE.Mesh(bogieGeo, this.materialLib.darkSteel);
          bogie.position.set(0, 0.56, bz);
          carGroup.add(bogie);
          const repulsorGlow = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(2.2, 0.14, 3.0)),
            maglevGlowMat,
          );
          repulsorGlow.position.set(0, 0.28, bz);
          carGroup.add(repulsorGlow);
          for (const wx of [-0.72, 0.72]) {
            for (const wz of [bz - 0.9, bz + 0.9]) {
              const wh = new THREE.Mesh(wheelGeo, this.materialLib.brushedAluminum);
              wh.position.set(wx, 0.48, wz);
              carGroup.add(wh);
            }
          }
        }
        const skirtGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.48, CAR_LENGTH - 1.2));
        for (const sx of [-1, 1]) {
          const skirt = new THREE.Mesh(skirtGeo, this.materialLib.darkSteel);
          skirt.position.set(sx * (CAR_WIDTH * 0.5 + 0.01), 0.78, 0);
          carGroup.add(skirt);
        }

        // Main passenger coach shell (floor at y = 1.05m matching platformHeightMeters!)
        if (isFrontCab) {
          // Lower hull + recessed upper operator cab at nose so driver is visible through glass
          const lowerHull = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH, 1.05, CAR_LENGTH - 0.3)),
            bodyMat,
          );
          lowerHull.position.set(0, 1.575, 0);
          lowerHull.castShadow = true;
          lowerHull.receiveShadow = true;
          carGroup.add(lowerHull);

          const rearUpper = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH, CAR_HEIGHT - 2.1, CAR_LENGTH - 2.2)),
            bodyMat,
          );
          rearUpper.position.set(0, 2.1 + (CAR_HEIGHT - 2.1) * 0.5, -0.95);
          rearUpper.castShadow = true;
          rearUpper.receiveShadow = true;
          carGroup.add(rearUpper);

          // Cab roof canopy + slim front corner pillars + interior console
          const cabRoof = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH * 0.94, 0.24, 2.1)),
            bodyMat,
          );
          cabRoof.position.set(0, CAR_HEIGHT - 0.12, CAR_LENGTH * 0.5 - 0.95);
          carGroup.add(cabRoof);

          const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 1.55, 0.18));
          for (const px of [-CAR_WIDTH * 0.44, CAR_WIDTH * 0.44]) {
            const pillar = new THREE.Mesh(pillarGeo, this.materialLib.darkSteel);
            pillar.position.set(px, 2.85, CAR_LENGTH * 0.5 - 0.02);
            carGroup.add(pillar);
          }

          const cabFloor = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH * 0.86, 0.2, 1.85)),
            this.materialLib.darkSteel,
          );
          cabFloor.position.set(0, 2.0, CAR_LENGTH * 0.5 - 0.92);
          carGroup.add(cabFloor);

          const consoleDesk = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(1.5, 0.52, 0.48)),
            this.materialLib.darkSteel,
          );
          consoleDesk.position.set(0, 2.34, CAR_LENGTH * 0.5 - 0.28);
          carGroup.add(consoleDesk);

          const holoPanel = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.95, 0.22, 0.08)),
            maglevGlowMat,
          );
          holoPanel.position.set(0, 2.66, CAR_LENGTH * 0.5 - 0.24);
          holoPanel.rotation.x = -0.35;
          carGroup.add(holoPanel);
        } else {
          const shell = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH, CAR_HEIGHT - 1.05, CAR_LENGTH - 0.3)),
            bodyMat,
          );
          shell.position.set(0, 1.05 + (CAR_HEIGHT - 1.05) * 0.5, 0);
          shell.castShadow = true;
          shell.receiveShadow = true;
          carGroup.add(shell);
        }

        // Livery accent stripe + lower maglev glow rail
        const stripe = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH + 0.04, 0.52, CAR_LENGTH - 0.25)),
          stripeMat,
        );
        stripe.position.set(0, 1.5, 0);
        carGroup.add(stripe);

        const maglevGlow = new THREE.Mesh(maglevStripGeo, maglevGlowMat);
        maglevGlow.position.set(0, 1.12, 0);
        carGroup.add(maglevGlow);

        // Panoramic illuminated side windows
        for (const sx of [-1, 1]) {
          const win = new THREE.Mesh(
            isFrontCab
              ? this.trackGeo(new THREE.BoxGeometry(0.08, 0.92, CAR_LENGTH - 5.4))
              : winStripGeo,
            winGlowMat,
          );
          win.position.set(
            sx * (CAR_WIDTH * 0.5 + 0.01),
            2.55,
            isFrontCab ? -0.95 : 0,
          );
          carGroup.add(win);
        }

        // Rooftop aero fin & induction pods
        for (const rz of [-4.6, 4.6]) {
          const pod = new THREE.Mesh(roofPodGeo, this.materialLib.concreteMid);
          pod.position.set(0, CAR_HEIGHT + 0.14, rz);
          carGroup.add(pod);
        }

        // Sliding doors (left & right centered around mid-car)
        const doorLeft = new THREE.Mesh(doorGeo, doorMat);
        doorLeft.position.set(CAR_WIDTH * 0.5 + 0.03, 2.1, 4.2);
        const doorRight = new THREE.Mesh(doorGeo, doorMat);
        doorRight.position.set(-CAR_WIDTH * 0.5 - 0.03, 2.1, 4.2);
        carGroup.add(doorLeft, doorRight);

        // Articulated bellows behind every non-tail car
        if (!isRearCab) {
          const gangway = new THREE.Mesh(gangwayGeo, this.materialLib.darkSteel);
          gangway.position.set(0, 2.25, -CAR_LENGTH * 0.5 - 0.35);
          carGroup.add(gangway);
        }

        // Aerodynamic sloped hover-tram nose, splitter & lamps on lead & tail cabs
        if (isFrontCab || isRearCab) {
          const dirSign = isFrontCab ? 1 : -1;
          const nose = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH * 0.92, 1.45, 1.75)),
            stripeMat,
          );
          nose.position.set(0, 1.68, dirSign * (CAR_LENGTH * 0.5 + 0.52));
          nose.rotation.x = dirSign * 0.28;
          carGroup.add(nose);

          const splitter = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH * 0.86, 0.18, 1.15)),
            maglevGlowMat,
          );
          splitter.position.set(0, 0.95, dirSign * (CAR_LENGTH * 0.5 + 1.05));
          carGroup.add(splitter);

          const cabGlass = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(CAR_WIDTH * 0.84, 1.32, 0.1)),
            isFrontCab ? this.materialLib.vehicleCabinGlass : this.materialLib.windowGlassDark,
          );
          cabGlass.position.set(0, 2.95, dirSign * (CAR_LENGTH * 0.5 + 0.12));
          cabGlass.rotation.x = dirSign * -0.22;
          carGroup.add(cabGlass);

          if (isFrontCab) {
            const sideCabGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 1.25, 1.8));
            for (const sx of [-1, 1]) {
              const sideCabGlass = new THREE.Mesh(
                sideCabGeo,
                this.materialLib.vehicleCabinGlass,
              );
              sideCabGlass.position.set(
                sx * (CAR_WIDTH * 0.46),
                2.95,
                CAR_LENGTH * 0.5 - 0.95,
              );
              carGroup.add(sideCabGlass);
            }
          }

          const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 0.22, 0.12));
          for (const lx of [-0.95, 0.95]) {
            const lamp = new THREE.Mesh(
              lampGeo,
              isFrontCab ? headlightMat : taillightMat,
            );
            lamp.position.set(lx, 1.45, dirSign * (CAR_LENGTH * 0.5 + 1.38));
            carGroup.add(lamp);
          }
        }

        const sCar = headS - c * CAR_SPACING;
        this.railNetwork.sampleAtS(sCar, _carPos, _carDir);
        const yaw = Math.atan2(_carDir.x, _carDir.z);
        const pitch = -Math.asin(THREE.MathUtils.clamp(_carDir.y, -0.45, 0.45));
        carGroup.position.copy(_carPos);
        carGroup.rotation.set(pitch, yaw, 0, 'YXZ');
        this.root.add(carGroup);

        const colliderId = `col-${def.id}-car-${c}`;
        this.collision.addCenteredBox(
          colliderId,
          _carPos.x,
          _carPos.y,
          _carPos.z,
          CAR_WIDTH,
          CAR_HEIGHT,
          CAR_LENGTH,
          { blockCamera: false, tag: 'vehicle' },
        );

        cars.push({
          group: carGroup,
          doorLeft,
          doorRight,
          position: _carPos.clone(),
          yaw,
          pitch,
          colliderId,
        });
      }

      // Uniformed train operator seated inside lead cab
      const opBase = generateNpcAppearance(`train-op-${def.id}`, {
        role: 'commuter',
      });
      const operatorRig = new HumanoidRig(
        this.assetPool,
        {
          ...opBase,
          clothingCategory: 'office',
          shirtColor: 0xe0f2fe,
          jacketColor: 0x0f172a,
          pantsColor: 0x0f172a,
          accentColor: def.color,
          hasTieOrNeckline: true,
          hasOuterLayer: true,
          accessories: ['cap', 'watch'],
        },
        false,
      );
      operatorRig.setCharacterQuality('medium');
      operatorRig.setOutlinesActive(false);
      operatorRig.setShadowCasting(false);
      operatorRig.root.position.set(0, 2.02, CAR_LENGTH * 0.5 - 0.82);
      cars[0].group.add(operatorRig.root);

      const train: ActiveTrain = {
        id: def.id,
        name: def.name,
        routeName: 'Countrywide Metro & Rail Loop',
        headS,
        speed: 14,
        targetMaxSpeed: 26,
        cars,
        dwellTimer: 0,
        dockedStationId: null,
        lastServedStationId: null,
        doorOpenRatio: 0,
        headlightMat,
        taillightMat,
        operatorRig,
        operatorAnimAccum: 0,
        cameraMode: 'chase',
        rideProvider: null as unknown as ActiveRideProvider,
      };
      train.rideProvider = this.createRideProvider(train);
      this.trains.push(train);
    }
  }

  private getNextStationName(train: ActiveTrain): string {
    const stations = this.railNetwork.stations;
    if (stations.length === 0) return 'Central Metro';
    const len = this.railNetwork.totalLength;
    let bestStation: RailStationSpec = stations[0];
    let bestFwd = Infinity;
    for (const st of stations) {
      if (st.id === train.dockedStationId || st.id === train.lastServedStationId) {
        continue;
      }
      const fwd = ((st.sCenter - train.headS) % len + len) % len;
      if (fwd < bestFwd) {
        bestFwd = fwd;
        bestStation = st;
      }
    }
    return bestStation.name;
  }

  private createRideProvider(train: ActiveTrain): ActiveRideProvider {
    return {
      getRideInfo: (): ActiveRideInfo => ({
        id: train.id,
        kind: 'train',
        label: train.name,
        routeName: train.routeName,
        nextStop: this.getNextStationName(train),
        speedMs: train.speed,
        cameraMode: train.cameraMode,
      }),
      getSeatPose: (mode, outPos, outLookDir) => {
        // Seat inside Car 1 (2nd passenger coach) or track lead cab in chase mode
        const viewCar = train.cars[1] ?? train.cars[0];
        const fwdX = Math.sin(viewCar.yaw);
        const fwdZ = Math.cos(viewCar.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        if (mode === 'window') {
          outPos.set(
            viewCar.position.x + rightX * 0.95 + fwdX * 1.5,
            viewCar.position.y + 2.55,
            viewCar.position.z + rightZ * 0.95 + fwdZ * 1.5,
          );
          outLookDir
            .set(fwdX * 0.72 + rightX * 0.69, -0.02, fwdZ * 0.72 + rightZ * 0.69)
            .normalize();
        } else {
          outPos.set(viewCar.position.x, viewCar.position.y + 2.5, viewCar.position.z);
          outLookDir.set(fwdX, 0, fwdZ);
        }
        return { vehicleYaw: viewCar.yaw, chaseDistance: 19.0 };
      },
      getSafeDisembarkPosition: (outPos) => {
        const car = train.cars[1] ?? train.cars[0];
        // If at or near any station platform, disembark cleanly onto that platform!
        let bestSt: RailStationSpec | null = null;
        let bestDistSq = 48 * 48;
        for (const st of this.railNetwork.stations) {
          const dSq =
            (car.position.x - st.trackX) ** 2 +
            (car.position.z - st.trackZ) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestSt = st;
          }
        }
        if (bestSt) {
          const platX = bestSt.trackX + bestSt.platformOffsetX * 0.85;
          outPos.set(platX, bestSt.trackY + 1.12, bestSt.trackZ);
          return true;
        }
        const fwdX = Math.sin(car.yaw);
        const fwdZ = Math.cos(car.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        const dx = car.position.x + rightX * 3.4;
        const dz = car.position.z + rightZ * 3.4;
        const gy = this.collision.findGroundHeight(dx, dz, 0.35, car.position.y + 2.5, {
          walkableOnly: true,
        });
        outPos.set(dx, Math.max(gy, car.position.y) + 0.1, dz);
        return true;
      },
      toggleCameraMode: () => {
        train.cameraMode = train.cameraMode === 'chase' ? 'window' : 'chase';
        return train.cameraMode;
      },
    };
  }

  public getBoardingPrompt(playerPos: THREE.Vector3): string | null {
    for (const tr of this.trains) {
      if (tr.speed > 5.0) continue;
      for (const car of tr.cars) {
        if (Math.abs(car.position.y - playerPos.y) > 3.6) continue;
        const dSq =
          (car.position.x - playerPos.x) ** 2 +
          (car.position.z - playerPos.z) ** 2;
        if (dSq <= 11.5 * 11.5) {
          return `E · Board ${tr.name}`;
        }
      }
    }
    return null;
  }

  public tryBoardNearest(playerPos: THREE.Vector3): ActiveRideProvider | null {
    for (const tr of this.trains) {
      if (tr.speed > 7.5) continue;
      for (const car of tr.cars) {
        if (Math.abs(car.position.y - playerPos.y) > 4.0) continue;
        const dSq =
          (car.position.x - playerPos.x) ** 2 +
          (car.position.z - playerPos.z) ** 2;
        if (dSq <= 12.0 * 12.0) {
          tr.cameraMode = 'chase';
          return tr.rideProvider;
        }
      }
    }
    return null;
  }

  public getMapMarkers(): LiveTransitMapMarker[] {
    return this.trains.map((tr) => ({
      id: tr.id,
      kind: 'train',
      x: tr.cars[0].position.x,
      z: tr.cars[0].position.z,
      yaw: tr.cars[0].yaw,
      label: tr.name,
    }));
  }

  public getAudioEmitters(out: TransitAudioEmitter[]): void {
    for (const tr of this.trains) {
      out.push({
        kind: 'train',
        x: tr.cars[1].position.x,
        y: tr.cars[1].position.y,
        z: tr.cars[1].position.z,
        speed: tr.speed,
      });
    }
  }

  public submitNightGlowHeadlights(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.trains.length; i++) {
      const lead = this.trains[i].cars[0];
      glowPool.submitHeadlights({
        x: lead.position.x,
        y: lead.position.y,
        z: lead.position.z,
        yaw: lead.yaw,
        halfWidth: CAR_WIDTH * 0.42,
        halfLength: CAR_LENGTH * 0.5,
        heightOffset: 1.05,
        colorHex: 0xb8f4ff,
      });
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isRidingTrainId: string | null,
    camera?: THREE.Camera,
    dayFactor = 1.0,
  ): void {
    const nightWeight = THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    const headlightIntensity = THREE.MathUtils.lerp(0.45, 2.75, nightWeight);
    for (let tIdx = 0; tIdx < this.trains.length; tIdx++) {
      this.trains[tIdx].headlightMat.emissiveIntensity = headlightIntensity;
    }
    const len = this.railNetwork.totalLength;
    for (const st of this.railNetwork.stations) {
      this.railNetwork.setStationBoardingCount(st.id, 0);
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

    this.leadPositionsScratch.length = 0;

    for (let tIdx = 0; tIdx < this.trains.length; tIdx++) {
      const tr = this.trains[tIdx];
      // Mid-train center relative to headS so 5-car train centers cleanly at station platform
      const centerS = ((tr.headS - CAR_SPACING * 2) % len + len) % len;

      let targetSpeed = 27.0; // ~97 km/h open-corridor express speed
      if (tr.cars[0].position.y < -1.0 || tr.cars[0].position.y > 4.0) {
        targetSpeed = 19.5;
      }

      // Station stop scheduling
      if (tr.dwellTimer > 0) {
        tr.dwellTimer -= dt;
        targetSpeed = 0;
        tr.speed = 0;
        if (tr.dockedStationId) {
          this.railNetwork.setStationBoardingCount(tr.dockedStationId, 1);
        }
        if (tr.dwellTimer <= 0) {
          tr.lastServedStationId = tr.dockedStationId;
          tr.dockedStationId = null;
        }
      } else {
        for (const st of this.railNetwork.stations) {
          if (tr.lastServedStationId === st.id) continue;
          const fwdToStation = ((st.sCenter - centerS) % len + len) % len;
          if (fwdToStation <= 3.2) {
            tr.dockedStationId = st.id;
            tr.dwellTimer = 6.0;
            tr.speed = 0;
            targetSpeed = 0;
            this.railNetwork.setStationBoardingCount(st.id, 1);
            break;
          } else if (fwdToStation < 98.0) {
            targetSpeed = Math.min(targetSpeed, Math.max(3.5, fwdToStation * 0.28));
          }
        }
      }

      // Separation safety check from other train on same loop
      if (tr.dwellTimer <= 0) {
        for (let o = 0; o < this.trains.length; o++) {
          if (o === tIdx) continue;
          const aheadDist =
            ((this.trains[o].headS - CAR_SPACING * CAR_COUNT - tr.headS) % len + len) % len;
          if (aheadDist < 120) {
            targetSpeed = aheadDist < 45 ? 0 : Math.min(targetSpeed, aheadDist * 0.22);
          }
        }
      }

      const rate = targetSpeed < tr.speed ? 5.2 : 2.8;
      tr.speed = THREE.MathUtils.lerp(tr.speed, targetSpeed, 1 - Math.exp(-rate * dt));
      if (tr.speed < 0.05 && targetSpeed === 0) tr.speed = 0;

      tr.headS = (tr.headS + tr.speed * dt) % len;

      const targetDoor = tr.dwellTimer > 0 ? 1 : 0;
      tr.doorOpenRatio = THREE.MathUtils.damp(tr.doorOpenRatio, targetDoor, 7.0, dt);

      for (let c = 0; c < tr.cars.length; c++) {
        const car = tr.cars[c];
        const sCar = tr.headS - c * CAR_SPACING;
        this.railNetwork.sampleAtS(sCar, _carPos, _carDir);

        car.position.copy(_carPos);
        car.yaw = Math.atan2(_carDir.x, _carDir.z);
        car.pitch = -Math.asin(THREE.MathUtils.clamp(_carDir.y, -0.45, 0.45));

        car.doorLeft.position.z = 4.2 - tr.doorOpenRatio * 1.1;
        car.doorRight.position.z = 4.2 - tr.doorOpenRatio * 1.1;

        const dSq = (car.position.x - refX) ** 2 + (car.position.z - refZ) ** 2;
        let visible = dSq < 560 * 560 || isRidingTrainId === tr.id;
        if (visible && hasCamera && dSq > 40 * 40 && isRidingTrainId !== tr.id) {
          _cullSphere.center.set(car.position.x, car.position.y + 2.0, car.position.z);
          _cullSphere.radius = 12.0;
          visible = _frustum.intersectsSphere(_cullSphere);
        }
        car.group.visible = visible;
        if (visible) {
          car.group.position.copy(car.position);
          car.group.rotation.set(car.pitch, car.yaw, 0, 'YXZ');
          if (c === 0) {
            const showOp = dSq < 120 * 120 || isRidingTrainId === tr.id;
            tr.operatorRig.root.visible = showOp;
            if (showOp) {
              const lod: DetailLevel =
                dSq < 30 * 30 ? 0 : dSq < 68 * 68 ? 1 : 2;
              tr.operatorAnimAccum += dt;
              if (lod === 0 || tr.operatorAnimAccum >= 0.05) {
                const stepDt = lod === 0 ? dt : tr.operatorAnimAccum;
                tr.operatorAnimAccum = 0;
                tr.operatorRig.setDetailLevel(lod);
                tr.operatorRig.updatePose(stepDt, 'drive', 0, 0, 0);
              }
            }
          }
        }

        const cos = Math.abs(Math.cos(car.yaw));
        const sin = Math.abs(Math.sin(car.yaw));
        this.collision.updateCenteredBox(
          car.colliderId,
          car.position.x,
          car.position.y,
          car.position.z,
          CAR_WIDTH * cos + CAR_LENGTH * sin,
          CAR_HEIGHT,
          CAR_WIDTH * sin + CAR_LENGTH * cos,
        );
      }

      this.leadPositionsScratch.push(tr.cars[0].position);
    }

    this.railNetwork.update(dt, this.leadPositionsScratch);
  }

  public dispose(): void {
    for (const tr of this.trains) {
      tr.operatorRig.dispose();
    }
    if (this.ownsAssetPool) {
      this.assetPool.dispose();
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
