import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { HumanoidAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel } from '../types';
import { MCPD_STATION_LAYOUT, McpdStationBuilder } from './McpdStationBuilder';

export type NpcCrimeKind =
  | 'mugging'
  | 'car_theft'
  | 'vandalism'
  | 'armed_robbery';

export type NpcSuspectState =
  | 'committing'
  | 'fleeing'
  | 'resisting'
  | 'subdued'
  | 'escorted_to_car'
  | 'in_cruiser'
  | 'escorted_to_cell'
  | 'imprisoned';

export interface ActiveCrimeIncident {
  id: number;
  kind: NpcCrimeKind;
  chargeLabel: string;
  suspectState: NpcSuspectState;
  suspectRig: HumanoidRig;
  cuffRing: THREE.Mesh;
  suspectPos: THREE.Vector3;
  suspectVel: THREE.Vector3;
  suspectYaw: number;
  suspectHp: number;
  suspectMaxHp: number;
  stamina: number;
  fleeDirX: number;
  fleeDirZ: number;
  steerAccum: number;
  actionCooldown: number;
  stateTimer: number;
  crimeOriginX: number;
  crimeOriginZ: number;
  assignedUnitId: string | null;
  assignedOfficerId: string | null;
  targetCellIndex: number;
  bookingStep: 'sally' | 'booking' | 'corridor' | 'cell';
  sentenceTimer: number;
  // Optional victim for mugging / robbery
  victimRig: HumanoidRig | null;
  victimPos: THREE.Vector3;
  victimYaw: number;
  victimFleeDirX: number;
  victimFleeDirZ: number;
  victimActive: boolean;
  lodAccum: number;
}

interface CrimeAnchor {
  x: number;
  z: number;
  district: string;
  kinds: NpcCrimeKind[];
}

interface StreetBolt {
  active: boolean;
  isPoliceStun: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  targetCrimeId: number;
}

const CRIME_ANCHORS: CrimeAnchor[] = [
  { x: -64, z: -56, district: 'Downtown Plaza', kinds: ['mugging', 'vandalism'] },
  { x: 54, z: -48, district: 'KILLA Financial Row', kinds: ['car_theft', 'armed_robbery'] },
  { x: 76, z: 44, district: 'Commercial Strip', kinds: ['armed_robbery', 'mugging'] },
  { x: -58, z: 68, district: 'Founders South', kinds: ['car_theft', 'vandalism'] },
  { x: -168, z: -72, district: 'Westgate Avenue', kinds: ['mugging', 'car_theft'] },
  { x: 148, z: -84, district: 'Midtown East', kinds: ['vandalism', 'armed_robbery'] },
  { x: 142, z: 128, district: 'University Walk', kinds: ['car_theft', 'mugging'] },
  { x: -42, z: -158, district: 'North Boulevard', kinds: ['armed_robbery', 'car_theft'] },
  { x: 46, z: 164, district: 'South Promenade', kinds: ['mugging', 'vandalism'] },
  { x: -248, z: 38, district: 'Lowell District', kinds: ['armed_robbery', 'mugging', 'vandalism'] },
  { x: 242, z: -18, district: 'Eastgate Market', kinds: ['mugging', 'car_theft'] },
];

const CHARGE_LABELS: Record<NpcCrimeKind, string[]> = {
  mugging: ['STREET ASSAULT', 'AGGRAVATED MUGGING'],
  car_theft: ['GRAND THEFT AUTO', 'VEHICLE TAMPERING'],
  vandalism: ['FELONY VANDALISM', 'PROPERTY DESTRUCTION'],
  armed_robbery: ['ARMED ROBBERY', 'DISCHARGING FIREARM'],
};

const SEEDED_INMATES = [
  { label: 'M. VANCE · ROBBERY', cellIndex: 0 },
  { label: 'D. KRUGER · GRAND THEFT', cellIndex: 1 },
];

const MAX_STREET_BOLTS = 28;

const _boltDummy = new THREE.Object3D();
const _boltZero = new THREE.Matrix4().makeScale(0, 0, 0);
const _frustum = new THREE.Frustum();
const _projMat = new THREE.Matrix4();
const _sphere = new THREE.Sphere(new THREE.Vector3(), 1.25);

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function makeCriminalAppearance(seed: number): HumanoidAppearance {
  const skins = [0xf0c2a0, 0xd4966e, 0xaf6f4b, 0x7d4c31];
  const jackets = [0x1f242d, 0x4c1d24, 0x2c221e, 0x27272a, 0x3b1f2b];
  const pants = [0x141820, 0x1e293b, 0x292524];
  const hairs = [0x111318, 0x2e1e14, 0x452a18, 0x1c1917];
  const hasBeanie = seed % 2 === 0;
  return {
    gender: seed % 5 === 0 ? 'female' : 'male',
    bodyType: seed % 3 === 0 ? 'broad' : 'athletic',
    hairStyle: seed % 5 === 0 ? 'ponytail' : 'buzz',
    clothingCategory: 'streetwear',
    lowerGarment: 'pants',
    footwear: 'boots',
    accessories: hasBeanie ? ['beanie', 'sunglasses'] : ['cap'],
    skinColor: skins[seed % skins.length],
    hairColor: hairs[(seed + 1) % hairs.length],
    shirtColor: 0x334155,
    jacketColor: jackets[seed % jackets.length],
    pantsColor: pants[seed % pants.length],
    shoeColor: 0x0f172a,
    accentColor: 0xef4444,
    accessoryColor: 0x18181b,
    hasOuterLayer: true,
    armorStyle: 'civilian',
    scaleY: 0.99 + (seed % 3) * 0.02,
  };
}

function makeVictimAppearance(seed: number): HumanoidAppearance {
  const skins = [0xf2c8a8, 0xdaa17a, 0xb97a54, 0x8a5436];
  const jackets = [0x2563eb, 0x0d9488, 0xd97706, 0x64748b, 0x7c3aed];
  return {
    gender: seed % 2 === 0 ? 'female' : 'male',
    bodyType: 'average',
    hairStyle: seed % 2 === 0 ? 'ponytail' : 'shortCrop',
    clothingCategory: 'smartCasual',
    lowerGarment: 'pants',
    footwear: 'sneakers',
    accessories: ['watch'],
    skinColor: skins[seed % skins.length],
    hairColor: 0x261a12,
    shirtColor: 0xf1f5f9,
    jacketColor: jackets[seed % jackets.length],
    pantsColor: 0x1e293b,
    shoeColor: 0xf8fafc,
    accentColor: 0x38bdf8,
    hasOuterLayer: true,
    armorStyle: 'civilian',
  };
}

export class NpcCrimeDirector {
  public readonly root = new THREE.Group();
  private readonly crimes: ActiveCrimeIncident[] = [];
  private readonly bolts: StreetBolt[] = [];
  private readonly boltGeo: THREE.SphereGeometry;
  private readonly boltMat: THREE.MeshBasicMaterial;
  private readonly boltInst: THREE.InstancedMesh;
  private readonly cuffGeo: THREE.TorusGeometry;
  private readonly cuffMat: THREE.MeshBasicMaterial;

  private nextCrimeId = 1;
  private crimeSpawnTimer = 4.5; // first live crime spawns quickly after entering city
  private characterQuality: CharacterQualityLevel = 'high';
  private arrestsCompleted = 0;

  private onCrimeReported?: (crime: ActiveCrimeIncident) => void;

  constructor(
    scene: THREE.Scene,
    private readonly characterPool: CharacterAssetPool,
    private readonly collision: CollisionWorld,
    private readonly sound: SoundEffects,
    private readonly station: McpdStationBuilder,
  ) {
    this.root.name = 'PhonixNpcCrimes';
    scene.add(this.root);

    this.boltGeo = new THREE.SphereGeometry(0.11, 5, 4);
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.boltInst = new THREE.InstancedMesh(
      this.boltGeo,
      this.boltMat,
      MAX_STREET_BOLTS,
    );
    this.boltInst.count = 0;
    this.boltInst.frustumCulled = false;
    this.boltInst.name = 'PhonixStreetPoliceBolts';
    this.boltInst.setColorAt(0, _stunColor);
    this.root.add(this.boltInst);

    for (let i = 0; i < MAX_STREET_BOLTS; i++) {
      this.bolts.push({
        active: false,
        isPoliceStun: true,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        targetCrimeId: -1,
      });
    }

    this.cuffGeo = new THREE.TorusGeometry(0.24, 0.035, 6, 16);
    this.cuffGeo.rotateX(Math.PI / 2);
    this.cuffMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    this.seedInitialInmates();
  }

  public setOnCrimeReported(cb: (crime: ActiveCrimeIncident) => void): void {
    this.onCrimeReported = cb;
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    for (let i = 0; i < this.crimes.length; i++) {
      this.crimes[i].suspectRig.setCharacterQuality(level);
      this.crimes[i].victimRig?.setCharacterQuality(level);
    }
  }

  private seedInitialInmates(): void {
    for (let i = 0; i < SEEDED_INMATES.length; i++) {
      const spec = SEEDED_INMATES[i];
      const cell = this.station.cells[spec.cellIndex];
      if (!cell) continue;

      const rig = new HumanoidRig(
        this.characterPool,
        makeCriminalAppearance(i + 11),
        false,
      );
      rig.setCharacterQuality(this.characterQuality);
      rig.root.position.set(cell.centerX, cell.floorY, cell.centerZ);
      this.root.add(rig.root);

      const cuffRing = new THREE.Mesh(this.cuffGeo, this.cuffMat);
      cuffRing.visible = false;
      rig.root.add(cuffRing);

      cell.occupied = true;
      cell.occupantLabel = spec.label;

      this.crimes.push({
        id: this.nextCrimeId++,
        kind: i === 0 ? 'armed_robbery' : 'car_theft',
        chargeLabel: spec.label,
        suspectState: 'imprisoned',
        suspectRig: rig,
        cuffRing,
        suspectPos: new THREE.Vector3(cell.centerX, cell.floorY, cell.centerZ),
        suspectVel: new THREE.Vector3(),
        suspectYaw: Math.PI / 2,
        suspectHp: 100,
        suspectMaxHp: 100,
        stamina: 0,
        fleeDirX: 1,
        fleeDirZ: 0,
        steerAccum: 0,
        actionCooldown: 0,
        stateTimer: i * 11,
        crimeOriginX: cell.centerX,
        crimeOriginZ: cell.centerZ,
        assignedUnitId: null,
        assignedOfficerId: null,
        targetCellIndex: cell.index,
        bookingStep: 'cell',
        sentenceTimer: 52 + i * 18,
        victimRig: null,
        victimPos: new THREE.Vector3(),
        victimYaw: 0,
        victimFleeDirX: 0,
        victimFleeDirZ: 1,
        victimActive: false,
        lodAccum: 0,
      });
    }
  }

  public getArrestsCompleted(): number {
    return this.arrestsCompleted;
  }

  public getCrimes(): readonly ActiveCrimeIncident[] {
    return this.crimes;
  }

  public getCrimeById(id: number): ActiveCrimeIncident | undefined {
    for (let i = 0; i < this.crimes.length; i++) {
      if (this.crimes[i].id === id) return this.crimes[i];
    }
    return undefined;
  }

  public getActiveStreetCrimesCount(): number {
    let n = 0;
    for (let i = 0; i < this.crimes.length; i++) {
      if (this.crimes[i].suspectState !== 'imprisoned') n++;
    }
    return n;
  }

  public getInmatesCount(): number {
    let n = 0;
    for (let i = 0; i < this.station.cells.length; i++) {
      if (this.station.cells[i].occupied) n++;
    }
    return n;
  }

  /**
   * Fires a non-lethal MCPD stun bolt toward the suspect or a criminal muzzle bolt toward an officer.
   */
  public fireStreetBolt(
    originX: number,
    originY: number,
    originZ: number,
    targetX: number,
    targetY: number,
    targetZ: number,
    isPoliceStun: boolean,
    targetCrimeId: number,
  ): void {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (b.active) continue;
      const dx = targetX - originX;
      const dy = targetY - originY;
      const dz = targetZ - originZ;
      const dist = Math.max(0.5, Math.hypot(dx, dy, dz));
      const spd = isPoliceStun ? 32 : 28;
      b.active = true;
      b.isPoliceStun = isPoliceStun;
      b.x = originX;
      b.y = originY;
      b.z = originZ;
      b.vx = (dx / dist) * spd + (Math.random() - 0.5) * 1.4;
      b.vy = (dy / dist) * spd;
      b.vz = (dz / dist) * spd + (Math.random() - 0.5) * 1.4;
      b.life = 0;
      b.targetCrimeId = targetCrimeId;
      return;
    }
  }

  public applyOfficerStunHit(
    crimeId: number,
    damage: number,
    fromX: number,
    fromZ: number,
  ): void {
    const crime = this.getCrimeById(crimeId);
    if (
      !crime ||
      crime.suspectState === 'subdued' ||
      crime.suspectState === 'escorted_to_car' ||
      crime.suspectState === 'in_cruiser' ||
      crime.suspectState === 'escorted_to_cell' ||
      crime.suspectState === 'imprisoned'
    ) {
      return;
    }
    crime.suspectHp = Math.max(0, crime.suspectHp - damage);
    const dx = crime.suspectPos.x - fromX;
    const dz = crime.suspectPos.z - fromZ;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    if (crime.suspectHp <= 18) {
      this.subdueCrime(crime);
    } else if (crime.suspectState === 'committing') {
      crime.fleeDirX = dx / len;
      crime.fleeDirZ = dz / len;
      crime.suspectState = crime.kind === 'armed_robbery' ? 'resisting' : 'fleeing';
      crime.stateTimer = 0;
    }
  }

  /**
   * Lets PHONIX punch, slam, or blast an autonomous street criminal into submission!
   */
  public handlePlayerImpact(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): { subduedCount: number; chargeLabel: string | null } {
    let subduedCount = 0;
    let chargeLabel: string | null = null;
    const rSq = (radius + 0.8) * (radius + 0.8);

    for (let i = 0; i < this.crimes.length; i++) {
      const c = this.crimes[i];
      if (
        c.suspectState !== 'committing' &&
        c.suspectState !== 'fleeing' &&
        c.suspectState !== 'resisting'
      ) {
        continue;
      }
      const dx = c.suspectPos.x - origin.x;
      const dz = c.suspectPos.z - origin.z;
      const dy = Math.abs(c.suspectPos.y - origin.y);
      if (dx * dx + dz * dz <= rSq && dy < 3.4) {
        c.suspectHp = Math.max(0, c.suspectHp - damage * 1.6);
        const pushLen = Math.max(0.1, Math.hypot(dx, dz));
        c.suspectPos.x += (dx / pushLen) * 0.9;
        c.suspectPos.z += (dz / pushLen) * 0.9;
        if (c.suspectHp <= 45 || damage >= 18) {
          this.subdueCrime(c);
          subduedCount++;
          chargeLabel = c.chargeLabel;
        }
      }
    }
    return { subduedCount, chargeLabel };
  }

  public subdueCrime(crime: ActiveCrimeIncident): void {
    if (
      crime.suspectState === 'subdued' ||
      crime.suspectState === 'escorted_to_car' ||
      crime.suspectState === 'in_cruiser' ||
      crime.suspectState === 'escorted_to_cell' ||
      crime.suspectState === 'imprisoned'
    ) {
      return;
    }
    crime.suspectState = 'subdued';
    crime.stateTimer = 0;
    crime.suspectVel.set(0, 0, 0);
    crime.cuffRing.visible = true;
    crime.cuffRing.position.set(0, 1.02, 0.24);
    crime.victimActive = false;
    if (crime.victimRig) {
      crime.victimRig.root.visible = false;
    }
  }

  public allocateCellForCrime(crime: ActiveCrimeIncident): number {
    if (crime.targetCellIndex >= 0) return crime.targetCellIndex;
    for (let i = 0; i < this.station.cells.length; i++) {
      if (!this.station.cells[i].occupied) {
        this.station.cells[i].occupied = true;
        this.station.cells[i].occupantLabel = crime.chargeLabel;
        crime.targetCellIndex = i;
        return i;
      }
    }
    // If all 5 cells are full, release oldest inmate cleanly and reuse slot 0
    for (let i = 0; i < this.crimes.length; i++) {
      const other = this.crimes[i];
      if (other !== crime && other.suspectState === 'imprisoned') {
        const reused = other.targetCellIndex;
        this.releaseCrime(i);
        const cell = this.station.cells[reused];
        if (cell) {
          cell.occupied = true;
          cell.occupantLabel = crime.chargeLabel;
          crime.targetCellIndex = reused;
          return reused;
        }
      }
    }
    return 0;
  }

  public finalizePrisonerBooking(crime: ActiveCrimeIncident): void {
    const cellIdx = this.allocateCellForCrime(crime);
    const cell = this.station.cells[cellIdx];
    crime.suspectState = 'imprisoned';
    crime.stateTimer = 0;
    crime.sentenceTimer = 48 + Math.random() * 24;
    crime.cuffRing.visible = false;
    crime.assignedUnitId = null;
    crime.assignedOfficerId = null;
    this.arrestsCompleted++;

    if (cell) {
      cell.occupied = true;
      cell.occupantLabel = crime.chargeLabel;
      crime.suspectPos.set(cell.centerX, cell.floorY, cell.centerZ);
      crime.suspectRig.root.position.copy(crime.suspectPos);
      crime.suspectRig.root.rotation.set(0, Math.PI / 2, 0);
      crime.suspectRig.root.visible = true;
    }
  }

  private spawnAutonomousCrime(playerPos: THREE.Vector3): void {
    // Pick an anchor at least 26m away from existing active crimes & not right on top of player spawn
    const candidateOffsets: number[] = [];
    const baseOffset = Math.floor(Math.random() * CRIME_ANCHORS.length);
    for (let k = 0; k < CRIME_ANCHORS.length; k++) {
      candidateOffsets.push((baseOffset + k) % CRIME_ANCHORS.length);
    }

    let chosen: CrimeAnchor | null = null;
    for (let i = 0; i < candidateOffsets.length; i++) {
      const anc = CRIME_ANCHORS[candidateOffsets[i]];
      let tooClose = false;
      for (let j = 0; j < this.crimes.length; j++) {
        const cr = this.crimes[j];
        if (cr.suspectState === 'imprisoned') continue;
        if (
          (cr.crimeOriginX - anc.x) ** 2 + (cr.crimeOriginZ - anc.z) ** 2 <
          52 * 52
        ) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      // Slightly prefer anchors within ~30..240m of player so player can witness them or patrol encounters them
      const dPlayerSq = (anc.x - playerPos.x) ** 2 + (anc.z - playerPos.z) ** 2;
      if (dPlayerSq > 14 * 14) {
        chosen = anc;
        break;
      }
    }
    if (!chosen) chosen = CRIME_ANCHORS[baseOffset];

    const kind = chosen.kinds[Math.floor(Math.random() * chosen.kinds.length)];
    const labels = CHARGE_LABELS[kind];
    const chargeLabel = `${labels[Math.floor(Math.random() * labels.length)]} · ${chosen.district.toUpperCase()}`;

    const jitterX = chosen.x + (Math.random() - 0.5) * 6;
    const jitterZ = chosen.z + (Math.random() - 0.5) * 6;
    const groundY = this.collision.findGroundHeight(jitterX, jitterZ, 0.35, 3.0, {
      walkableOnly: true,
    });

    const id = this.nextCrimeId++;
    const suspectRig = new HumanoidRig(
      this.characterPool,
      makeCriminalAppearance(id),
      false,
    );
    suspectRig.setCharacterQuality(this.characterQuality);
    suspectRig.root.position.set(jitterX, groundY, jitterZ);
    this.root.add(suspectRig.root);

    const cuffRing = new THREE.Mesh(this.cuffGeo, this.cuffMat);
    cuffRing.visible = false;
    suspectRig.root.add(cuffRing);

    let victimRig: HumanoidRig | null = null;
    const victimPos = new THREE.Vector3(jitterX + 1.4, groundY, jitterZ + 0.8);
    let victimActive = false;

    if (kind === 'mugging' || kind === 'armed_robbery') {
      victimRig = new HumanoidRig(
        this.characterPool,
        makeVictimAppearance(id + 3),
        false,
      );
      victimRig.setCharacterQuality(this.characterQuality);
      victimRig.root.position.copy(victimPos);
      victimRig.root.rotation.y = Math.atan2(jitterX - victimPos.x, jitterZ - victimPos.z);
      this.root.add(victimRig.root);
      victimActive = true;
    }

    const ang = Math.random() * Math.PI * 2;
    const crime: ActiveCrimeIncident = {
      id,
      kind,
      chargeLabel,
      suspectState: 'committing',
      suspectRig,
      cuffRing,
      suspectPos: new THREE.Vector3(jitterX, groundY, jitterZ),
      suspectVel: new THREE.Vector3(),
      suspectYaw: ang,
      suspectHp: kind === 'armed_robbery' ? 120 : 85,
      suspectMaxHp: kind === 'armed_robbery' ? 120 : 85,
      stamina: 26 + Math.random() * 14,
      fleeDirX: Math.cos(ang),
      fleeDirZ: Math.sin(ang),
      steerAccum: 0,
      actionCooldown: 1.0,
      stateTimer: 0,
      crimeOriginX: jitterX,
      crimeOriginZ: jitterZ,
      assignedUnitId: null,
      assignedOfficerId: null,
      targetCellIndex: -1,
      bookingStep: 'sally',
      sentenceTimer: 0,
      victimRig,
      victimPos,
      victimYaw: Math.PI,
      victimFleeDirX: Math.cos(ang + 1.2),
      victimFleeDirZ: Math.sin(ang + 1.2),
      victimActive,
      lodAccum: 0,
    };

    this.crimes.push(crime);
    this.onCrimeReported?.(crime);
  }

  private releaseCrime(index: number): void {
    const crime = this.crimes[index];
    if (!crime) return;
    if (crime.targetCellIndex >= 0 && this.station.cells[crime.targetCellIndex]) {
      const cell = this.station.cells[crime.targetCellIndex];
      cell.occupied = false;
      cell.occupantLabel = 'VACANT';
    }
    this.root.remove(crime.suspectRig.root);
    crime.suspectRig.dispose();
    if (crime.victimRig) {
      this.root.remove(crime.victimRig.root);
      crime.victimRig.dispose();
    }
    this.crimes.splice(index, 1);
  }

  public reset(): void {
    while (this.crimes.length > 0) {
      this.releaseCrime(this.crimes.length - 1);
    }
    for (let i = 0; i < this.bolts.length; i++) {
      this.bolts[i].active = false;
    }
    this.boltInst.count = 0;
    this.crimeSpawnTimer = 4.0;
    this.arrestsCompleted = 0;
    this.seedInitialInmates();
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera | null,
    activeOfficerPositions: readonly THREE.Vector3[],
  ): void {
    // 1. Dynamic crime spawn timer (keeps 2 active autonomous crimes cycling across Meridian)
    this.crimeSpawnTimer -= dt;
    if (this.crimeSpawnTimer <= 0) {
      if (this.getActiveStreetCrimesCount() < 2) {
        this.spawnAutonomousCrime(playerPos);
      }
      this.crimeSpawnTimer = 13 + Math.random() * 8;
    }

    // 2. Frustum setup for NPC culling
    const camPos = camera ? camera.position : playerPos;
    if (camera) {
      camera.updateMatrixWorld();
      _projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projMat);
    }
    const outlineDistSq =
      this.characterQuality === 'high'
        ? 24 * 24
        : this.characterQuality === 'medium'
          ? 16 * 16
          : -1;

    // 3. Update active bolts
    this.updateStreetBolts(dt);

    // 4. Update all crime incidents & suspects
    for (let i = this.crimes.length - 1; i >= 0; i--) {
      const c = this.crimes[i];
      c.stateTimer += dt;

      if (c.suspectState === 'committing') {
        this.updateSuspectCommitting(c, dt, activeOfficerPositions);
      } else if (c.suspectState === 'fleeing') {
        this.updateSuspectFleeing(c, dt, activeOfficerPositions);
      } else if (c.suspectState === 'resisting') {
        this.updateSuspectResisting(c, dt, activeOfficerPositions);
      } else if (c.suspectState === 'subdued') {
        // If no police collected suspect after a long time, clean up smoothly
        if (c.stateTimer > 55 && !c.assignedUnitId) {
          this.releaseCrime(i);
          continue;
        }
      } else if (c.suspectState === 'imprisoned') {
        this.updateInmateInsideCell(c, dt);
        c.sentenceTimer -= dt;
        if (c.sentenceTimer <= 0 && this.crimes.length > 2) {
          this.releaseCrime(i);
          continue;
        }
      }

      // Victim escape animation
      if (c.victimActive && c.victimRig) {
        if (c.suspectState === 'fleeing' || c.suspectState === 'resisting' || c.stateTimer > 2.5) {
          c.victimPos.x += c.victimFleeDirX * 3.8 * dt;
          c.victimPos.z += c.victimFleeDirZ * 3.8 * dt;
          c.victimYaw = Math.atan2(c.victimFleeDirX, c.victimFleeDirZ);
          c.victimRig.root.position.copy(c.victimPos);
          c.victimRig.root.rotation.y = c.victimYaw;
          c.victimRig.updatePose(dt, 'flee', 3.8, 0, 0);
          if (c.stateTimer > 16) {
            c.victimActive = false;
            c.victimRig.root.visible = false;
          }
        } else {
          c.victimRig.updatePose(dt, 'stagger', 0, 0, 0);
        }
      }

      // Visibility & LOD for suspect rig (skip in_cruiser which EmergencyResponseManager positions directly)
      if (c.suspectState !== 'in_cruiser') {
        const dSq =
          (c.suspectPos.x - camPos.x) ** 2 +
          (c.suspectPos.y - camPos.y) ** 2 +
          (c.suspectPos.z - camPos.z) ** 2;
        let visible = dSq < 115 * 115;
        if (visible && camera) {
          _sphere.center.set(c.suspectPos.x, c.suspectPos.y + 0.95, c.suspectPos.z);
          visible = dSq < 20 * 20 || _frustum.intersectsSphere(_sphere);
        }
        c.suspectRig.root.visible = visible;
        if (visible) {
          const lod: DetailLevel = dSq < 24 * 24 ? 0 : dSq < 56 * 56 ? 1 : 2;
          c.suspectRig.setDetailLevel(lod);
          c.suspectRig.setOutlinesActive(lod === 0 && dSq <= outlineDistSq);

          const pose = this.getPoseForSuspect(c);
          const spd = Math.hypot(c.suspectVel.x, c.suspectVel.z);
          if (lod === 2) {
            c.lodAccum += dt;
            if (c.lodAccum >= 0.12) {
              c.suspectRig.updatePose(c.lodAccum, pose, spd, 0, 0);
              c.lodAccum = 0;
            }
          } else {
            c.lodAccum = 0;
            c.suspectRig.updatePose(dt, pose, spd, 0, 0);
          }
        }
      }
    }
  }

  private getPoseForSuspect(c: ActiveCrimeIncident): HumanoidPose {
    if (c.suspectState === 'committing') {
      if (c.kind === 'car_theft') return 'interact';
      if (c.kind === 'armed_robbery') return 'combatAim';
      return 'meleeStrike';
    }
    if (c.suspectState === 'fleeing') return 'flee';
    if (c.suspectState === 'resisting') return 'combatAim';
    if (c.suspectState === 'subdued') return 'stagger';
    if (c.suspectState === 'escorted_to_car' || c.suspectState === 'escorted_to_cell') {
      return Math.hypot(c.suspectVel.x, c.suspectVel.z) > 0.25 ? 'walk' : 'idle';
    }
    if (c.suspectState === 'imprisoned') {
      return Math.hypot(c.suspectVel.x, c.suspectVel.z) > 0.2 ? 'walk' : 'idle';
    }
    return 'idle';
  }

  private updateSuspectCommitting(
    c: ActiveCrimeIncident,
    dt: number,
    officers: readonly THREE.Vector3[],
  ): void {
    // Check if police officer is close -> react!
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      const dSq = (o.x - c.suspectPos.x) ** 2 + (o.z - c.suspectPos.z) ** 2;
      if (dSq < 22 * 22) {
        const dx = c.suspectPos.x - o.x;
        const dz = c.suspectPos.z - o.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        c.fleeDirX = dx / len;
        c.fleeDirZ = dz / len;
        c.suspectState =
          c.kind === 'armed_robbery' || Math.random() < 0.28 ? 'resisting' : 'fleeing';
        c.stateTimer = 0;
        return;
      }
    }

    if (c.kind === 'mugging' && c.victimActive) {
      const dx = c.victimPos.x - c.suspectPos.x;
      const dz = c.victimPos.z - c.suspectPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        c.suspectVel.set((dx / dist) * 2.4, -2, (dz / dist) * 2.4);
        c.suspectPos.x += c.suspectVel.x * dt;
        c.suspectPos.z += c.suspectVel.z * dt;
        c.suspectYaw = Math.atan2(dx, dz);
      } else {
        c.suspectVel.set(0, 0, 0);
      }
    }
    c.suspectRig.root.position.copy(c.suspectPos);
    c.suspectRig.root.rotation.y = c.suspectYaw;

    // After 10s without police reaching yet, suspect tries to slip away
    if (c.stateTimer > 10) {
      c.suspectState = 'fleeing';
      c.stateTimer = 0;
    }
  }

  private updateSuspectFleeing(
    c: ActiveCrimeIncident,
    dt: number,
    officers: readonly THREE.Vector3[],
  ): void {
    // Repel from closest officer
    let closestOffDistSq = 9999;
    let closestOff: THREE.Vector3 | null = null;
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      const dSq = (o.x - c.suspectPos.x) ** 2 + (o.z - c.suspectPos.z) ** 2;
      if (dSq < closestOffDistSq) {
        closestOffDistSq = dSq;
        closestOff = o;
      }
    }

    if (closestOff && closestOffDistSq < 30 * 30) {
      const rx = c.suspectPos.x - closestOff.x;
      const rz = c.suspectPos.z - closestOff.z;
      const rLen = Math.max(0.2, Math.hypot(rx, rz));
      c.fleeDirX = THREE.MathUtils.lerp(c.fleeDirX, rx / rLen, 2.5 * dt);
      c.fleeDirZ = THREE.MathUtils.lerp(c.fleeDirZ, rz / rLen, 2.5 * dt);
      const fl = Math.max(0.1, Math.hypot(c.fleeDirX, c.fleeDirZ));
      c.fleeDirX /= fl;
      c.fleeDirZ /= fl;
    }

    // Stamina winds down during sprint so police realistically catch up & cuff!
    c.stamina = Math.max(0, c.stamina - dt);
    const runSpeed = c.stamina > 4 ? 5.1 : 3.2;

    c.suspectVel.x = c.fleeDirX * runSpeed;
    c.suspectVel.z = c.fleeDirZ * runSpeed;
    c.suspectVel.y = -2.0;

    c.suspectPos.x += c.suspectVel.x * dt;
    c.suspectPos.z += c.suspectVel.z * dt;

    const res = this.collision.resolveCharacter(
      c.suspectPos,
      c.suspectVel,
      0.32,
      1.75,
      0.3,
      true,
      true,
    );
    if (res.collidedHorizontal) {
      // Turn ~75 deg along unobstructed direction
      const turn = c.id % 2 === 0 ? 1.25 : -1.25;
      const cosT = Math.cos(turn);
      const sinT = Math.sin(turn);
      const nx = c.fleeDirX * cosT - c.fleeDirZ * sinT;
      const nz = c.fleeDirX * sinT + c.fleeDirZ * cosT;
      c.fleeDirX = nx;
      c.fleeDirZ = nz;
    }

    // Keep inside playable city limits
    if (Math.abs(c.suspectPos.x) > 310 || Math.abs(c.suspectPos.z) > 310) {
      const inLen = Math.hypot(c.suspectPos.x, c.suspectPos.z) || 1;
      c.fleeDirX = -c.suspectPos.x / inLen;
      c.fleeDirZ = -c.suspectPos.z / inLen;
    }

    const desiredYaw = Math.atan2(c.fleeDirX, c.fleeDirZ);
    c.suspectYaw += shortestAngleDiff(c.suspectYaw, desiredYaw) * (1 - Math.exp(-9 * dt));
    c.suspectRig.root.position.copy(c.suspectPos);
    c.suspectRig.root.rotation.y = c.suspectYaw;

    // Cornered & surrendered?
    if (closestOffDistSq < 2.2 * 2.2 && (c.stamina <= 8 || c.stateTimer > 12)) {
      this.subdueCrime(c);
    }
  }

  private updateSuspectResisting(
    c: ActiveCrimeIncident,
    dt: number,
    officers: readonly THREE.Vector3[],
  ): void {
    let closestOff: THREE.Vector3 | null = null;
    let closestDistSq = 9999;
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      const dSq = (o.x - c.suspectPos.x) ** 2 + (o.z - c.suspectPos.z) ** 2;
      if (dSq < closestDistSq) {
        closestDistSq = dSq;
        closestOff = o;
      }
    }

    if (!closestOff || closestDistSq > 40 * 40) {
      c.suspectState = 'fleeing';
      return;
    }

    const dx = closestOff.x - c.suspectPos.x;
    const dz = closestOff.z - c.suspectPos.z;
    const dist = Math.max(0.2, Math.hypot(dx, dz));
    const targetYaw = Math.atan2(dx, dz);
    c.suspectYaw += shortestAngleDiff(c.suspectYaw, targetYaw) * (1 - Math.exp(-10 * dt));

    // Lateral evasive sidestep while aiming
    c.steerAccum += dt;
    const strafeSign = Math.sin(c.steerAccum * 1.4 + c.id) >= 0 ? 1 : -1;
    const sideX = (dz / dist) * strafeSign;
    const sideZ = (-dx / dist) * strafeSign;
    c.suspectVel.set(sideX * 1.9, -2, sideZ * 1.9);
    c.suspectPos.x += c.suspectVel.x * dt;
    c.suspectPos.z += c.suspectVel.z * dt;
    this.collision.resolveCharacter(
      c.suspectPos,
      c.suspectVel,
      0.32,
      1.75,
      0.28,
      true,
      true,
    );

    c.suspectRig.root.position.copy(c.suspectPos);
    c.suspectRig.root.rotation.y = c.suspectYaw;

    c.actionCooldown -= dt;
    if (c.actionCooldown <= 0 && dist < 28) {
      c.actionCooldown = 1.65 + Math.random() * 0.7;
      this.fireStreetBolt(
        c.suspectPos.x,
        c.suspectPos.y + 1.38,
        c.suspectPos.z,
        closestOff.x,
        closestOff.y + 1.25,
        closestOff.z,
        false,
        c.id,
      );
      if (dist < 42) {
        this.sound.playEnemyShot(false, c.suspectPos);
      }
    }

    if (c.suspectHp <= 18) {
      this.subdueCrime(c);
    }
  }

  private updateInmateInsideCell(c: ActiveCrimeIncident, dt: number): void {
    const cell = this.station.cells[c.targetCellIndex];
    if (!cell) return;
    // Gentle pacing inside cell bounds [cell.centerX - 1.5 .. cell.centerX + 2.1]
    const phase = c.stateTimer * 0.45 + c.id * 1.9;
    const walking = Math.sin(phase * 0.5) > 0.1;
    if (walking) {
      const targetX = cell.centerX + 0.6 + Math.sin(phase) * 1.6;
      const targetZ = cell.centerZ + Math.cos(phase * 0.7) * 1.6;
      const dx = targetX - c.suspectPos.x;
      const dz = targetZ - c.suspectPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.15) {
        c.suspectVel.set((dx / d) * 1.15, 0, (dz / d) * 1.15);
        c.suspectPos.x += c.suspectVel.x * dt;
        c.suspectPos.z += c.suspectVel.z * dt;
        c.suspectYaw = Math.atan2(dx, dz);
      } else {
        c.suspectVel.set(0, 0, 0);
      }
    } else {
      c.suspectVel.set(0, 0, 0);
      c.suspectYaw = Math.PI / 2;
    }
    c.suspectPos.y = cell.floorY;
    c.suspectRig.root.position.copy(c.suspectPos);
    c.suspectRig.root.rotation.y = c.suspectYaw;
  }

  private updateStreetBolts(dt: number): void {
    let activeCount = 0;
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;
      b.life += dt;
      if (b.life > 1.1) {
        b.active = false;
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Hit check against target suspect if police stun bolt
      if (b.isPoliceStun && b.targetCrimeId >= 0) {
        const cr = this.getCrimeById(b.targetCrimeId);
        if (cr && (cr.suspectState === 'fleeing' || cr.suspectState === 'resisting')) {
          const dSq =
            (b.x - cr.suspectPos.x) ** 2 +
            (b.z - cr.suspectPos.z) ** 2 +
            (b.y - (cr.suspectPos.y + 1.05)) ** 2;
          if (dSq < 1.15 * 1.15) {
            this.applyOfficerStunHit(cr.id, 28, b.x - b.vx, b.z - b.vz);
            b.active = false;
            continue;
          }
        }
      }

      _boltDummy.position.set(b.x, b.y, b.z);
      _boltDummy.rotation.set(0, 0, 0);
      _boltDummy.scale.set(
        b.isPoliceStun ? 1.1 : 0.9,
        b.isPoliceStun ? 1.1 : 0.9,
        2.1,
      );
      _boltDummy.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
      _boltDummy.updateMatrix();
      this.boltInst.setMatrixAt(activeCount, _boltDummy.matrix);
      this.boltInst.setColorAt(
        activeCount,
        b.isPoliceStun ? _stunColor : _criminalShotColor,
      );
      activeCount++;
    }

    for (let i = activeCount; i < this.boltInst.count; i++) {
      this.boltInst.setMatrixAt(i, _boltZero);
    }
    this.boltInst.count = activeCount;
    this.boltInst.instanceMatrix.needsUpdate = true;
    if (this.boltInst.instanceColor) {
      this.boltInst.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    while (this.crimes.length > 0) {
      this.releaseCrime(this.crimes.length - 1);
    }
    this.boltGeo.dispose();
    this.boltMat.dispose();
    this.cuffGeo.dispose();
    this.cuffMat.dispose();
  }
}

const _stunColor = new THREE.Color(0x38bdf8);
const _criminalShotColor = new THREE.Color(0xff6b2b);
