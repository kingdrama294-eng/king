import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import {
  addEmbersToSave,
  collectKillaFileInSave,
  saveFlightChallengeBestTimeInSave,
} from '../mission/StorySave';
import {
  FlightChallengeCourseSummary,
  FlightChallengeHudState,
  KillaFileSummary,
  StreetEventHudState,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { NightGlowPool } from './NightGlowPool';
import { getTerrainHeight } from './TerrainHeight';

export interface KillaFileDef {
  id: string;
  code: string;
  title: string;
  author: string;
  category: string;
  body: string;
  locationHint: string;
  regionName: string;
  x: number;
  y: number;
  z: number;
}

export const KILLA_FILE_REWARD_EMBERS = 40;

export const KILLA_FILE_DEFS: readonly KillaFileDef[] = [
  {
    id: 'kf-01',
    code: 'KILLA-07-A',
    title: 'Subject 07 Thermal Telemetry',
    author: 'Dr. Lena Hale · Lab 7 Lead',
    category: 'BIO-GENESIS',
    locationHint: 'Founders Plaza Overlook',
    regionName: 'Downtown Core',
    x: 24,
    y: 1.4,
    z: -42,
    body: 'Thermal output inside Tank 07 doubled overnight without exogenous fuel. Genesis logged the anomaly as combat readiness; my staff logged it as a pulse.',
  },
  {
    id: 'kf-02',
    code: 'KILLA-02-V',
    title: 'Project Vanguard Decommission Order',
    author: 'Director Ethan Voss',
    category: 'EXECUTIVE',
    locationHint: 'KILLA Bio-Med Trauma Helipad',
    regionName: 'KILLA Bio-Med Heights',
    x: 158,
    y: 19.4,
    z: -148,
    body: 'Mark Shaw served six years as the public face of Meridian security. Once Subject 07 passes atmospheric flight calibration, phase Vanguard out quietly.',
  },
  {
    id: 'kf-03',
    code: 'KILLA-03-D',
    title: 'Sub-Harmonic PA Amplification Specs',
    author: 'KILLA Acoustic Division',
    category: 'THE FIVE',
    locationHint: 'Meridian Arena West Concourse',
    regionName: 'North Downtown',
    x: -74,
    y: 1.5,
    z: -292,
    body: 'Drake requested hardware resonators calibrated to 18 Hz infrasound. At full stadium gain, shatter thresholds extend four city blocks.',
  },
  {
    id: 'kf-04',
    code: 'KILLA-04-K',
    title: 'Lowell Precinct Silent Relay Log',
    author: 'Watch Commander Ortiz',
    category: 'SECURITY',
    locationHint: 'Lowell Alley Behind Precinct',
    regionName: 'Lowell District',
    x: -178,
    y: 1.4,
    z: 158,
    body: 'Half our night shift stood motionless facing the entrance arch for eleven minutes. Nobody remembers giving the order, and all precinct cameras scrubbed themselves.',
  },
  {
    id: 'kf-05',
    code: 'KILLA-05-B',
    title: 'Chrono-Anchor Field Incidents',
    author: 'Transit Safety Board',
    category: 'INCIDENT',
    locationHint: 'Meridian Skyway South Overpass',
    regionName: 'South Skyway',
    x: 38,
    y: 9.2,
    z: 320,
    body: 'Traffic telemetry showed forty-two vehicles stopped in mid-lane on the South Skyway for nineteen minutes while onboard clocks read 00:00:00.',
  },
  {
    id: 'kf-06',
    code: 'KILLA-06-E',
    title: 'Quantum Fold Freight Manifest',
    author: 'Eastgate Logistics #44',
    category: 'TRANSIT',
    locationHint: 'Eastgate Maglev Viaduct Pier',
    regionName: 'Downtown Transit Hub',
    x: 102,
    y: 1.5,
    z: -32,
    body: 'Three bio-containment crates vanished straight off a 90 km/h Maglev carriage. Witness footage shows a single cyan afterimage on the roof.',
  },
  {
    id: 'kf-07',
    code: 'KILLA-07-U',
    title: 'Project Rebirth Contingency',
    author: 'GENESIS Core Archive',
    category: 'CLASSIFIED',
    locationHint: 'Founders Square Rooftop Ledge',
    regionName: 'Downtown Core',
    x: -44,
    y: 14.5,
    z: -24,
    body: 'Unlike Vanguard, Subject 07 cellular lattice collapses to superheated carbon upon fatal trauma, reforming from core ash with full thermal restoration.',
  },
  {
    id: 'kf-08',
    code: 'KILLA-08-R',
    title: 'Resistance Drop Frequency',
    author: 'Lowell Underground',
    category: 'RESISTANCE',
    locationHint: 'Meridian Tech University Clocktower Base',
    regionName: 'University Park',
    x: 160,
    y: 1.5,
    z: 174,
    body: 'If KILLA Tower floods the downtown newsfeeds, tune receivers to Line 4 closed-loop beacon. Dr. Hale kept an unmonitored bench beneath the West stairs.',
  },
  {
    id: 'kf-09',
    code: 'KILLA-09-H',
    title: 'Harbor Acoustic Damping Buoy',
    author: 'Port Authority Engineer',
    category: 'INFRASTRUCTURE',
    locationHint: 'Sapphire Harbor Pier Headland',
    regionName: 'Coastal Bayfront',
    x: -395,
    y: 2.2,
    z: 454,
    body: 'KILLA installed armored relay nodes along the bayfront breakwater without municipal permits. They draw power only when the Five drop off public radar.',
  },
  {
    id: 'kf-10',
    code: 'KILLA-10-Z',
    title: 'Sublevel -30 Genesis Core',
    author: 'GENESIS · System Root',
    category: 'CLASSIFIED',
    locationHint: 'Grand Mall Atrium Terrace',
    regionName: 'Midtown Holo-Market',
    x: 42,
    y: 10.6,
    z: -155,
    body: 'All five combat prototypes and Subject 07 trace back to Sublevel -30. Should Dr. Hale expose the origin strain, initiate citywide lockdown.',
  },
  {
    id: 'kf-11',
    code: 'KILLA-11-S',
    title: 'Skyport Diplomatic Charter Log',
    author: 'Airspace Control Desk',
    category: 'TRANSIT',
    locationHint: 'Meridian Skyport Upper Concourse',
    regionName: 'Meridian Skyport',
    x: 124,
    y: 6.6,
    z: 650,
    body: 'Unmarked KILLA stealth charters departed Gate B2 at 03:00 every Tuesday carrying cryo-stabilized tissue cylinders bound for offshore testing rigs.',
  },
  {
    id: 'kf-12',
    code: 'KILLA-12-G',
    title: 'East Basin Grid Siphon Report',
    author: 'Meridian Grid Ops',
    category: 'INFRASTRUCTURE',
    locationHint: 'Industrial Turbine Hall Roof',
    regionName: 'Industrial Zone',
    x: 458,
    y: 11.4,
    z: -195,
    body: 'Substation 4 logged an unlisted 18-megawatt surge feeding a shielded underground conduit under Foundry Row during Project Zero-Second tests.',
  },
  {
    id: 'kf-13',
    code: 'KILLA-13-L',
    title: 'Sapphire Signal Scrambler Key',
    author: 'Coastal Watch Post',
    category: 'SECURITY',
    locationHint: 'Sapphire Headland Lighthouse Ridge',
    regionName: 'Coastal Bayfront',
    x: -726,
    y: getTerrainHeight(-726, 545) + 1.4,
    z: 545,
    body: 'Before cutting the lighthouse transponder, patrol engineers captured an encrypted burst bouncing off Meridian Sat-4 toward the northern mountain pass.',
  },
  {
    id: 'kf-14',
    code: 'KILLA-14-M',
    title: 'Alpine Tunnel Seismic Readings',
    author: 'Geological Survey 09',
    category: 'CLASSIFIED',
    locationHint: 'Mountain Pass Tunnel Crown',
    regionName: 'Northern Peaks',
    x: 0,
    y: 11.6,
    z: -460,
    body: 'Borehole sensors above the expressway tunnel detected hollow reinforced chambers 90 meters below the ridge—built three years before KILLA Tower.',
  },
  {
    id: 'kf-15',
    code: 'KILLA-15-O',
    title: 'Oakridge Safehouse Courier Ledger',
    author: 'Resistance Courier #2',
    category: 'RESISTANCE',
    locationHint: 'Oakridge Homestead Barn Yard',
    regionName: 'Oakridge Valley',
    x: -722,
    y: getTerrainHeight(-722, 85) + 1.4,
    z: 85,
    body: 'Dr. Hale hid backup thermal genome reels inside the old valley barn before returning downtown. Only Phoenix-class bio-signatures can decrypt them.',
  },
  {
    id: 'kf-emily-d12',
    code: 'KILLA-04-D12',
    title: 'Subject 04 Lineage Record [REDACTED]',
    author: 'GENESIS · Sublevel -30 Archive',
    category: 'CLASSIFIED',
    locationHint: 'Recovered from Emily · Blinkstorm',
    regionName: 'Halcyon Tower Rooftop',
    x: 258,
    y: 193.5,
    z: -48,
    body: 'SUBJECT 04. LINEAGE: DERIVED FROM DISCARD D-12. [██████████████████████████████████] PUBLIC DESIGNATION: BLINK. [██████████████████████████] NOTE: RETENTION TIED TO TELEVISION APPROVAL RATINGS.',
  },
  {
    id: 'kf-brian-manifest',
    code: 'KILLA-CONVOY-06',
    title: 'Discard Program Convoy Manifest',
    author: 'KILLA Logistics · GENESIS Routing',
    category: 'CLASSIFIED',
    locationHint: 'Recovered from Brian · Zero Second',
    regionName: 'Skyway Bridge',
    x: -495,
    y: 34,
    z: 588,
    body: 'DISCARD ARCHIVE TRANSFER — SUBLEVEL -30 TO COLD STORAGE. ESCORT: ARMORED CONVOY 01–04. AUTO-ROUTING OVERRIDE: ACTIVE (GENESIS). [████████████████████████] APPENDED NOTE: Vessel compatibility: confirmed.',
  },
];

interface LiveKillaDrive {
  def: KillaFileDef;
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  collected: boolean;
}

interface FlightRingPoint {
  x: number;
  y: number;
  z: number;
}

export interface FlightChallengeCourseDef {
  id: string;
  title: string;
  district: string;
  goldMs: number;
  silverMs: number;
  bronzeMs: number;
  rewardEmbers: number;
  rings: readonly FlightRingPoint[];
}

export const FLIGHT_CHALLENGE_DEFS: readonly FlightChallengeCourseDef[] = [
  {
    id: 'fc-skyline-slalom',
    title: 'Downtown Skyline Slalom',
    district: 'Downtown Core',
    goldMs: 26000,
    silverMs: 34000,
    bronzeMs: 44000,
    rewardEmbers: 90,
    rings: [
      { x: 18, y: 20, z: -58 },
      { x: 46, y: 30, z: -92 },
      { x: 8, y: 40, z: -136 },
      { x: -46, y: 34, z: -120 },
      { x: -72, y: 26, z: -56 },
      { x: -52, y: 22, z: 12 },
      { x: -12, y: 28, z: 48 },
      { x: 24, y: 24, z: 12 },
    ],
  },
  {
    id: 'fc-maglev-sprint',
    title: 'Maglev Viaduct Sprint',
    district: 'Transit Corridor',
    goldMs: 25000,
    silverMs: 33000,
    bronzeMs: 42000,
    rewardEmbers: 95,
    rings: [
      { x: 96, y: 29, z: -12 },
      { x: 98, y: 29, z: 54 },
      { x: 64, y: 30, z: 97 },
      { x: -16, y: 30, z: 97 },
      { x: -88, y: 29, z: 72 },
      { x: -99, y: 29, z: 0 },
      { x: -84, y: 29, z: -76 },
      { x: -18, y: 30, z: -98 },
    ],
  },
  {
    id: 'fc-skyway-dive',
    title: 'South Skyway Dive Run',
    district: 'South Skyway & Bay',
    goldMs: 27000,
    silverMs: 35000,
    bronzeMs: 46000,
    rewardEmbers: 105,
    rings: [
      { x: 0, y: 44, z: 165 },
      { x: 22, y: 32, z: 224 },
      { x: 38, y: 18, z: 288 },
      { x: 0, y: 14, z: 336 },
      { x: -64, y: 18, z: 346 },
      { x: -124, y: 22, z: 336 },
      { x: -178, y: 16, z: 275 },
      { x: -128, y: 20, z: 210 },
    ],
  },
];

interface ActiveStreetEvent {
  id: string;
  kind: 'mugging' | 'bridge_car' | 'mind_control';
  title: string;
  detail: string;
  rewardEmbers: number;
  anchor: THREE.Vector3;
  progress: number;
  timer: number;
  targetsRemaining: number;
  root: THREE.Group;
  actorMeshes: THREE.Mesh[];
  actorHp: number[];
  actorAlive: boolean[];
  beaconRing: THREE.Mesh;
}

function getMedal(
  bestMs: number | null,
  def: FlightChallengeCourseDef,
): 'none' | 'bronze' | 'silver' | 'gold' {
  if (bestMs === null) return 'none';
  if (bestMs <= def.goldMs) return 'gold';
  if (bestMs <= def.silverMs) return 'silver';
  if (bestMs <= def.bronzeMs) return 'bronze';
  return 'none';
}

export class OpenWorldActivities {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  private readonly killaDrives: LiveKillaDrive[] = [];
  private readonly ringMeshes: THREE.Mesh[] = [];
  private readonly startBeacons: THREE.Mesh[] = [];
  private activeRingMat!: THREE.MeshBasicMaterial;
  private nextRingMat!: THREE.MeshBasicMaterial;
  private idleStartMat!: THREE.MeshBasicMaterial;

  private activeChallenge: FlightChallengeCourseDef | null = null;
  private passedRings = 0;
  private challengeElapsedMs = 0;
  private resultBanner: string | null = null;
  private resultBannerTimer = 0;
  private challengeStartCooldown = 0;

  private activeStreetEvent: ActiveStreetEvent | null = null;
  private eventCooldown = 9.0;
  private eventSeq = 0;
  private lastEventKindIdx = 0;

  private readonly tmpVec = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'OpenWorldActivities';
    scene.add(this.root);

    this.buildKillaFiles();
    this.buildFlightRingSystem();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private buildKillaFiles(): void {
    const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.76, 0.045, 6, 20));
    ringGeo.rotateX(Math.PI / 2);
    const beamGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.18, 0.45, 9.5, 10, 1, true),
    );

    const coreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.9,
        roughness: 0.15,
      }),
    );
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    for (const def of KILLA_FILE_DEFS) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);

      const core = new THREE.Mesh(coreGeo, coreMat);
      core.scale.set(0.85, 1.35, 0.85);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = -0.35;
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 4.6;

      group.add(core, ring, beam);
      this.root.add(group);
      this.killaDrives.push({
        def,
        group,
        core,
        ring,
        beam,
        collected: false,
      });
    }
  }

  private buildFlightRingSystem(): void {
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(4.4, 0.24, 10, 32));
    this.activeRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.94,
      }),
    );
    this.nextRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.52,
      }),
    );
    this.idleStartMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.72,
      }),
    );

    // Pool of 8 active-course ring meshes
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(ringGeo, this.nextRingMat);
      m.visible = false;
      this.root.add(m);
      this.ringMeshes.push(m);
    }

    // Permanent course start rings (visible when no challenge is active)
    for (let i = 0; i < FLIGHT_CHALLENGE_DEFS.length; i++) {
      const course = FLIGHT_CHALLENGE_DEFS[i];
      const p0 = course.rings[0];
      const p1 = course.rings[1];
      const m = new THREE.Mesh(ringGeo, this.idleStartMat);
      m.position.set(p0.x, p0.y, p0.z);
      m.lookAt(p1.x, p1.y, p1.z);
      this.root.add(m);
      this.startBeacons.push(m);
    }
  }

  public startFlightChallenge(courseId: string): FlightChallengeCourseDef | null {
    const def = FLIGHT_CHALLENGE_DEFS.find((c) => c.id === courseId) ?? null;
    if (!def) return null;
    this.activeChallenge = def;
    this.passedRings = 1;
    this.challengeElapsedMs = 0;
    this.resultBanner = null;
    this.resultBannerTimer = 0;
    this.challengeStartCooldown = 0.8;

    for (let i = 0; i < this.startBeacons.length; i++) {
      this.startBeacons[i].visible = false;
    }
    this.syncCourseRingMeshes();
    this.sound.playRingPass();
    return def;
  }

  public cancelFlightChallenge(): void {
    this.activeChallenge = null;
    this.passedRings = 0;
    this.challengeElapsedMs = 0;
    for (let i = 0; i < this.ringMeshes.length; i++) {
      this.ringMeshes[i].visible = false;
    }
  }

  private syncCourseRingMeshes(): void {
    const course = this.activeChallenge;
    for (let i = 0; i < this.ringMeshes.length; i++) {
      const mesh = this.ringMeshes[i];
      if (!course || i >= course.rings.length || i < this.passedRings) {
        mesh.visible = false;
        continue;
      }
      const pt = course.rings[i];
      const lookNext = course.rings[Math.min(i + 1, course.rings.length - 1)];
      mesh.visible = true;
      mesh.position.set(pt.x, pt.y, pt.z);
      if (i + 1 < course.rings.length) {
        mesh.lookAt(lookNext.x, lookNext.y, lookNext.z);
      } else if (i > 0) {
        const prev = course.rings[i - 1];
        mesh.lookAt(pt.x + (pt.x - prev.x), pt.y + (pt.y - prev.y), pt.z + (pt.z - prev.z));
      }
      mesh.material = i === this.passedRings ? this.activeRingMat : this.nextRingMat;
      mesh.scale.setScalar(i === this.passedRings ? 1.05 : 0.88);
    }
  }

  public handlePlayerPowerOrStrikeImpact(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): number {
    const ev = this.activeStreetEvent;
    if (!ev) return 0;

    let rewardTriggered = 0;
    const rSq = (radius + 1.4) * (radius + 1.4);

    if (ev.kind === 'mugging' || ev.kind === 'mind_control') {
      for (let i = 0; i < ev.actorMeshes.length; i++) {
        if (!ev.actorAlive[i]) continue;
        ev.actorMeshes[i].getWorldPosition(this.tmpVec);
        const dx = this.tmpVec.x - origin.x;
        const dy = this.tmpVec.y - origin.y;
        const dz = this.tmpVec.z - origin.z;
        if (dx * dx + dy * dy + dz * dz <= rSq) {
          ev.actorHp[i] -= Math.max(25, damage);
          this.particles.emitBurst(this.tmpVec, 8, 0xf97316, 4.5, 0.35, 8, 2.0);
          if (ev.actorHp[i] <= 0) {
            ev.actorAlive[i] = false;
            ev.actorMeshes[i].visible = false;
            ev.targetsRemaining = Math.max(0, ev.targetsRemaining - 1);
          }
        }
      }
      const totalTargets = ev.kind === 'mugging' ? 2 : 1;
      ev.progress = (totalTargets - ev.targetsRemaining) / totalTargets;
      if (ev.targetsRemaining <= 0) {
        rewardTriggered = this.completeStreetEvent();
      }
    } else if (ev.kind === 'bridge_car') {
      const dx = ev.anchor.x - origin.x;
      const dz = ev.anchor.z - origin.z;
      if (dx * dx + dz * dz <= (radius + 4.5) ** 2) {
        ev.progress = Math.min(1, ev.progress + 0.52);
        if (ev.progress >= 1) {
          rewardTriggered = this.completeStreetEvent();
        }
      }
    }

    return rewardTriggered;
  }

  public tryInteractWithActivities(
    playerPos: THREE.Vector3,
    eHeld: boolean,
    dt: number,
  ): {
    collectedFileTitle: string | null;
    eventRewardEmbers: number;
  } {
    let collectedFileTitle: string | null = null;
    let eventRewardEmbers = 0;

    // Proximity or E collection for KILLA Files
    for (let i = 0; i < this.killaDrives.length; i++) {
      const d = this.killaDrives[i];
      if (d.collected) continue;
      const distSq =
        (playerPos.x - d.def.x) ** 2 +
        (playerPos.y + 1.0 - d.def.y) ** 2 +
        (playerPos.z - d.def.z) ** 2;
      if (distSq <= 2.6 * 2.6 || (eHeld && distSq <= 4.2 * 4.2)) {
        const res = collectKillaFileInSave(d.def.id, KILLA_FILE_REWARD_EMBERS);
        d.collected = true;
        d.group.visible = false;
        if (res.newlyCollected) {
          this.sound.playKillaFilePickup();
          this.tmpVec.set(d.def.x, d.def.y, d.def.z);
          this.particles.emitBurst(this.tmpVec, 18, 0x38bdf8, 5.5, 0.65, 16, 2.5);
          collectedFileTitle = `${d.def.code}: ${d.def.title}`;
        }
      }
    }

    // Hold E near bridge_car street event to haul car safely onto roadway
    const ev = this.activeStreetEvent;
    if (ev && ev.kind === 'bridge_car' && eHeld) {
      const dx = playerPos.x - ev.anchor.x;
      const dz = playerPos.z - ev.anchor.z;
      if (dx * dx + dz * dz <= 6.5 * 6.5) {
        ev.progress = Math.min(1, ev.progress + dt * 0.55);
        if (ev.progress >= 1) {
          eventRewardEmbers = this.completeStreetEvent();
        }
      }
    }

    return { collectedFileTitle, eventRewardEmbers };
  }

  private completeStreetEvent(): number {
    const ev = this.activeStreetEvent;
    if (!ev) return 0;
    const reward = ev.rewardEmbers;
    addEmbersToSave(reward);
    this.sound.playEventClear();
    this.particles.emitBurst(ev.anchor, 24, 0x22c55e, 6.5, 0.75, 20, 2.8);
    this.resultBanner = `${ev.title} Resolved · +${reward} Kindling`;
    this.resultBannerTimer = 4.2;
    this.clearStreetEvent();
    this.eventCooldown = 18.0;
    return reward;
  }

  private clearStreetEvent(): void {
    if (!this.activeStreetEvent) return;
    const r = this.activeStreetEvent.root;
    this.root.remove(r);
    r.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
    this.activeStreetEvent = null;
  }

  private spawnStreetEventNear(playerPos: THREE.Vector3): void {
    this.clearStreetEvent();
    const angle = (this.eventSeq * 2.1 + 0.7) % (Math.PI * 2);
    const dist = 48 + (this.eventSeq % 3) * 10;
    const ex = THREE.MathUtils.clamp(playerPos.x + Math.cos(angle) * dist, -260, 260);
    const ez = THREE.MathUtils.clamp(playerPos.z + Math.sin(angle) * dist, -260, 260);

    const kinds: ('mugging' | 'bridge_car' | 'mind_control')[] = [
      'mugging',
      'bridge_car',
      'mind_control',
    ];
    const kind = kinds[this.lastEventKindIdx % kinds.length];
    this.lastEventKindIdx++;
    this.eventSeq++;

    const evGroup = new THREE.Group();
    evGroup.position.set(ex, 0.12, ez);

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.2, 24),
      new THREE.MeshBasicMaterial({
        color: kind === 'mugging' ? 0xef4444 : kind === 'bridge_car' ? 0xf97316 : 0xa855f7,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.05;
    evGroup.add(beaconRing);

    const actorMeshes: THREE.Mesh[] = [];
    const actorHp: number[] = [];
    const actorAlive: boolean[] = [];

    let title = 'Street Incident';
    let detail = 'Intervene to assist Meridian citizens';
    let rewardEmbers = 75;
    let targetsRemaining = 1;

    if (kind === 'mugging') {
      title = 'Back-Alley Mugging';
      detail = 'Knock out both armed KILLA enforcers threatening a citizen';
      rewardEmbers = 75;
      targetsRemaining = 2;

      const civ = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.28, 0.9, 6, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 }),
      );
      civ.position.set(0, 0.8, 0);
      evGroup.add(civ);

      for (const sx of [-1.8, 1.8]) {
        const thug = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.32, 1.0, 6, 8),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0x7f1d1d,
            emissiveIntensity: 0.4,
          }),
        );
        thug.position.set(sx, 0.9, 1.2);
        evGroup.add(thug);
        actorMeshes.push(thug);
        actorHp.push(45);
        actorAlive.push(true);
      }
    } else if (kind === 'bridge_car') {
      title = 'Stranded Armored Transport';
      detail = 'Hold [E] or blast near the overturned transport to stabilize it';
      rewardEmbers = 85;
      targetsRemaining = 1;

      const car = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.4, 4.4),
        new THREE.MeshStandardMaterial({
          color: 0xea580c,
          emissive: 0x9a3412,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        }),
      );
      car.position.set(0, 0.95, 0);
      car.rotation.z = 0.42;
      evGroup.add(car);
      actorMeshes.push(car);
      actorHp.push(60);
      actorAlive.push(true);
    } else {
      title = 'KILLA Mind-Relay Drone';
      detail = 'Destroy the hovering purple relay freeing entranced civilians';
      rewardEmbers = 80;
      targetsRemaining = 1;

      const drone = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68, 0),
        new THREE.MeshStandardMaterial({
          color: 0xc084fc,
          emissive: 0xa855f7,
          emissiveIntensity: 1.5,
        }),
      );
      drone.position.set(0, 2.2, 0);
      evGroup.add(drone);
      actorMeshes.push(drone);
      actorHp.push(40);
      actorAlive.push(true);

      for (const sx of [-2.1, 2.1]) {
        const civ = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.28, 0.9, 6, 8),
          new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.6 }),
        );
        civ.position.set(sx, 0.8, 0.6);
        evGroup.add(civ);
      }
    }

    this.root.add(evGroup);
    this.activeStreetEvent = {
      id: `se-${this.eventSeq}`,
      kind,
      title,
      detail,
      rewardEmbers,
      anchor: new THREE.Vector3(ex, 0.25, ez),
      progress: 0,
      timer: 75,
      targetsRemaining,
      root: evGroup,
      actorMeshes,
      actorHp,
      actorAlive,
      beaconRing,
    };
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    elapsed: number,
    enabled: boolean,
    collectedIds: readonly string[],
    isPlayerFlying: boolean,
  ): {
    completedChallengeBanner: string | null;
    nearbyFilePrompt: string | null;
  } {
    if (!enabled) {
      this.root.visible = false;
      return { completedChallengeBanner: null, nearbyFilePrompt: null };
    }
    this.root.visible = true;

    if (this.resultBannerTimer > 0) {
      this.resultBannerTimer = Math.max(0, this.resultBannerTimer - dt);
      if (this.resultBannerTimer <= 0) {
        this.resultBanner = null;
      }
    }
    if (this.challengeStartCooldown > 0) {
      this.challengeStartCooldown = Math.max(0, this.challengeStartCooldown - dt);
    }

    // Update 10 KILLA Files
    let nearbyFilePrompt: string | null = null;
    for (let i = 0; i < this.killaDrives.length; i++) {
      const d = this.killaDrives[i];
      d.collected = collectedIds.includes(d.def.id);
      d.group.visible = !d.collected;
      if (d.collected) continue;

      d.core.rotation.y = elapsed * 2.2 + i;
      d.core.position.y = Math.sin(elapsed * 2.8 + i) * 0.16;
      d.ring.rotation.z = elapsed * 1.4;

      const distXZ = Math.hypot(playerPos.x - d.def.x, playerPos.z - d.def.z);
      if (distXZ <= 4.0 && Math.abs(playerPos.y + 1.0 - d.def.y) <= 3.6) {
        nearbyFilePrompt = `Press E · Collect ${d.def.code} (${d.def.title})`;
      }
    }

    // Update Flight Ring Challenges
    let completedChallengeBanner: string | null = null;
    if (this.activeChallenge) {
      this.challengeElapsedMs += dt * 1000;
      const targetPt = this.activeChallenge.rings[this.passedRings];
      if (targetPt) {
        const dist = Math.hypot(
          playerPos.x - targetPt.x,
          playerPos.y + 0.9 - targetPt.y,
          playerPos.z - targetPt.z,
        );
        if (dist <= 5.4) {
          this.passedRings++;
          if (this.passedRings >= this.activeChallenge.rings.length) {
            const elapsedMs = Math.round(this.challengeElapsedMs);
            const medal = getMedal(elapsedMs, this.activeChallenge);
            const bonus =
              medal === 'gold'
                ? this.activeChallenge.rewardEmbers
                : medal === 'silver'
                  ? Math.round(this.activeChallenge.rewardEmbers * 0.75)
                  : Math.round(this.activeChallenge.rewardEmbers * 0.55);
            saveFlightChallengeBestTimeInSave(this.activeChallenge.id, elapsedMs, bonus);
            this.sound.playChallengeWin();
            const secText = (elapsedMs / 1000).toFixed(2);
            completedChallengeBanner = `${this.activeChallenge.title}: ${secText}s (${medal.toUpperCase()}) · +${bonus} Kindling`;
            this.resultBanner = completedChallengeBanner;
            this.resultBannerTimer = 5.5;
            this.challengeStartCooldown = 3.0;
            this.cancelFlightChallenge();
          } else {
            this.sound.playRingPass();
            this.syncCourseRingMeshes();
          }
        }
      }
      // Timeout or cancel if grounded too long? Keep forgiving so player can finish smoothly
    } else {
      for (let i = 0; i < this.startBeacons.length; i++) {
        const beacon = this.startBeacons[i];
        beacon.visible = true;
        beacon.scale.setScalar(1.0 + Math.sin(elapsed * 2.8 + i) * 0.05);
        if (this.challengeStartCooldown <= 0 && isPlayerFlying) {
          const p0 = FLIGHT_CHALLENGE_DEFS[i].rings[0];
          const dist = Math.hypot(
            playerPos.x - p0.x,
            playerPos.y + 0.9 - p0.y,
            playerPos.z - p0.z,
          );
          if (dist <= 5.2) {
            this.startFlightChallenge(FLIGHT_CHALLENGE_DEFS[i].id);
            break;
          }
        }
      }
    }

    // Update Dynamic Street Events
    if (this.activeStreetEvent) {
      const ev = this.activeStreetEvent;
      ev.timer -= dt;
      ev.beaconRing.scale.setScalar(1.0 + Math.sin(elapsed * 4.5) * 0.08);
      if (ev.kind === 'mind_control' && ev.actorAlive[0]) {
        ev.actorMeshes[0].rotation.y += dt * 3.0;
        ev.actorMeshes[0].position.y = 2.2 + Math.sin(elapsed * 3.4) * 0.25;
      }
      if (ev.timer <= 0) {
        this.clearStreetEvent();
        this.eventCooldown = 14.0;
      }
    } else {
      this.eventCooldown -= dt;
      if (this.eventCooldown <= 0) {
        this.spawnStreetEventNear(playerPos);
      }
    }

    return { completedChallengeBanner, nearbyFilePrompt };
  }

  public getKillaFileSummaries(collectedIds: readonly string[]): KillaFileSummary[] {
    return KILLA_FILE_DEFS.map((d) => ({
      id: d.id,
      code: d.code,
      title: d.title,
      author: d.author,
      category: d.category,
      body: d.body,
      locationHint: d.locationHint,
      regionName: d.regionName,
      x: d.x,
      y: d.y,
      z: d.z,
      collected: collectedIds.includes(d.id),
    }));
  }

  public getStreetEventHudState(playerPos: THREE.Vector3): StreetEventHudState | null {
    const ev = this.activeStreetEvent;
    if (!ev) return null;
    return {
      id: ev.id,
      kind: ev.kind,
      title: ev.title,
      detail: ev.detail,
      rewardEmbers: ev.rewardEmbers,
      x: ev.anchor.x,
      y: ev.anchor.y,
      z: ev.anchor.z,
      progress: Number(ev.progress.toFixed(2)),
      distanceMeters: Math.round(
        Math.hypot(playerPos.x - ev.anchor.x, playerPos.z - ev.anchor.z),
      ),
    };
  }

  public getFlightChallengeHudState(
    bestMsMap: Record<string, number>,
  ): FlightChallengeHudState {
    const courses: FlightChallengeCourseSummary[] = FLIGHT_CHALLENGE_DEFS.map((c) => {
      const bestMs = bestMsMap[c.id] ?? null;
      return {
        id: c.id,
        title: c.title,
        district: c.district,
        startX: c.rings[0].x,
        startY: c.rings[0].y,
        startZ: c.rings[0].z,
        bestMs,
        medal: getMedal(bestMs, c),
      };
    });

    const act = this.activeChallenge;
    const nextPt = act ? act.rings[this.passedRings] ?? null : null;
    return {
      activeChallengeId: act?.id ?? null,
      activeTitle: act?.title ?? null,
      passedRings: act ? this.passedRings : 0,
      totalRings: act ? act.rings.length : 0,
      elapsedMs: act ? Math.round(this.challengeElapsedMs) : 0,
      goldMs: act?.goldMs ?? 0,
      silverMs: act?.silverMs ?? 0,
      bronzeMs: act?.bronzeMs ?? 0,
      nextRingPos: nextPt ? { x: nextPt.x, y: nextPt.y, z: nextPt.z } : null,
      resultBanner: this.resultBanner,
      courses,
    };
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (!this.root.visible) return;
    for (let i = 0; i < this.killaDrives.length; i++) {
      const d = this.killaDrives[i];
      if (d.collected) continue;
      pool.submitAnchor(d.def.x, d.def.y, d.def.z, d.def.y - 1.2, 0x38bdf8, 2.5, 8.0);
    }
    if (this.activeStreetEvent) {
      const a = this.activeStreetEvent.anchor;
      pool.submitAnchor(a.x, a.y + 1.4, a.z, a.y, 0xef4444, 4.0, 12.0);
    }
  }

  public dispose(): void {
    this.clearStreetEvent();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
