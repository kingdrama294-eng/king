import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel, RegionId } from '../types';
import { TransitStopWaitPoint } from '../transit/TransitTypes';
import { ChunkNpcSpot } from '../world/ChunkRecipe';
import { RegionNpcSpec } from '../world/RegionBuilderTypes';
import { PHONIX_ROAD_GRAPH, TrafficSignalController } from '../world/RoadGraph';
import { WORLD_COUNTRY_BOUNDS } from '../world/WorldRegions';
import { generateNpcAppearance, HumanoidAppearance } from './CharacterAppearance';
import { CharacterAssetPool } from './CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from './HumanoidRig';

type PedestrianRole = 'walker' | 'talker' | 'sitter' | 'phone' | 'commuter';
type PedestrianMood = 'normal' | 'lookUp' | 'cheer' | 'film' | 'fleeing';

interface NpcDescriptor {
  id: string;
  regionId?: RegionId;
  sourceKey?: string;
  role: PedestrianRole;
  appearance: HumanoidAppearance;
  position: THREE.Vector3;
  facingYaw: number;
  walkSpeed: number;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  homePos: THREE.Vector3;
  homeYaw: number;
  insideBuilding: boolean;
  insideTimer: number;
  doorInteracted: boolean;
  transitStopRef?: TransitStopWaitPoint;
  transitStage?: 'to_stop' | 'waiting' | 'from_stop';
  activeAgent: PedestrianAgent | null;
}

interface PedestrianAgent {
  descriptor: NpcDescriptor;
  id: string;
  regionId?: RegionId;
  sourceKey?: string;
  role: PedestrianRole;
  rig: HumanoidRig;
  appearanceSignature?: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  facingYaw: number;
  prevYaw: number;
  walkSpeed: number;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  homePos: THREE.Vector3;
  homeYaw: number;
  mood: PedestrianMood;
  moodTimer: number;
  fleeOrigin: THREE.Vector3;
  lastDisturbanceId: number;
  insideBuilding: boolean;
  insideTimer: number;
  interactTimer: number;
  doorInteracted: boolean;
  pauseTimer: number;
  steerSide: number;
  steerTimer: number;
  lodAnimAccum: number;
  aiAccumDt: number;
  isInjured: boolean;
  injuredTimer: number;
  transitStopRef?: TransitStopWaitPoint;
  transitStage?: 'to_stop' | 'waiting' | 'from_stop';
}

const _toTarget = new THREE.Vector3();
const _sep = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _agentSphere = new THREE.Sphere(new THREE.Vector3(), 1.35);

const MAX_ACTIVE_NPCS = 28;
const NPC_SPAWN_RADIUS = 128;
const NPC_DESPAWN_RADIUS = 148;
const NPC_SHADOW_DIST_SQ = 26 * 26;

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class PedestrianManager {
  public readonly root = new THREE.Group();
  private readonly sharedGeos = new CharacterAssetPool();
  private readonly descriptors: NpcDescriptor[] = [];
  private readonly agents: PedestrianAgent[] = [];
  private readonly candidateScratch: { desc: NpcDescriptor; distSq: number }[] = [];
  private readonly activeSignatures = new Set<string>();
  private readonly rigCache = new Map<string, HumanoidRig>();
  private readonly signalizedNodes = PHONIX_ROAD_GRAPH.getNodes().filter(
    (n) => n.kind === 'signalized' && n.hasCrosswalks !== false,
  );
  private bubbleCooldown = 0;
  private maxActiveNpcs = MAX_ACTIVE_NPCS;
  private spawnRadius = NPC_SPAWN_RADIUS;
  private despawnRadius = NPC_DESPAWN_RADIUS;
  private maxShadowCasters = 6;
  private characterQuality: CharacterQualityLevel = 'high';
  private frameCounter = 0;
  private sound?: SoundEffects;
  private chatterCooldown = 2.0;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly disturbances: DisturbanceBus,
  ) {
    this.root.name = 'PhonixPedestrians';
    scene.add(this.root);
    this.spawnCityPopulation();
  }

  public setSoundEffects(sound: SoundEffects): void {
    this.sound = sound;
  }

  public getNearbyCount(pos: THREE.Vector3, radiusMeters = 45): number {
    const rSq = radiusMeters * radiusMeters;
    let count = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.insideBuilding) continue;
      const dx = a.position.x - pos.x;
      const dz = a.position.z - pos.z;
      if (dx * dx + dz * dz <= rSq) count++;
    }
    return count;
  }

  private registerDescriptor(
    id: string,
    role: PedestrianRole,
    startX: number,
    startZ: number,
    facingYaw: number,
    walkSpeed: number,
    waypoints: THREE.Vector3[],
    variantIndex: number,
    regionId?: RegionId,
    startY?: number,
    initialWaypointIndex = 0,
    transitStopRef?: TransitStopWaitPoint,
    transitStage?: 'to_stop' | 'waiting' | 'from_stop',
  ): NpcDescriptor {
    const appearance = generateNpcAppearance(`${id}#${variantIndex}`, {
      role,
      walkSpeed,
      regionId,
      avoidSignatures: this.activeSignatures,
    });
    if (appearance.signature) this.activeSignatures.add(appearance.signature);

    const maxProbeY =
      startY !== undefined
        ? startY + 1.5
        : Math.max(this.collision.getTerrainY(startX, startZ), 0) + 4.0;
    const groundY = this.collision.findGroundHeight(startX, startZ, 0.25, maxProbeY, {
      walkableOnly: true,
    });
    const position = new THREE.Vector3(startX, groundY, startZ);

    const desc: NpcDescriptor = {
      id,
      regionId,
      role,
      appearance,
      position,
      facingYaw,
      walkSpeed,
      waypoints,
      waypointIndex: initialWaypointIndex,
      homePos: position.clone(),
      homeYaw: facingYaw,
      insideBuilding: false,
      insideTimer: 0,
      doorInteracted: false,
      transitStopRef,
      transitStage,
      activeAgent: null,
    };
    this.descriptors.push(desc);
    return desc;
  }

  private activateDescriptor(desc: NpcDescriptor): PedestrianAgent {
    let rig = this.rigCache.get(desc.id);
    if (rig) {
      this.rigCache.delete(desc.id);
    } else {
      rig = new HumanoidRig(this.sharedGeos, desc.appearance, true);
    }
    rig.setCharacterQuality(this.characterQuality);
    rig.setShadowCasting(false);
    rig.root.position.copy(desc.position);
    rig.root.rotation.y = desc.facingYaw;
    rig.root.visible = !desc.insideBuilding;
    this.root.add(rig.root);

    const agent: PedestrianAgent = {
      descriptor: desc,
      id: desc.id,
      regionId: desc.regionId,
      sourceKey: desc.sourceKey,
      role: desc.role,
      rig,
      appearanceSignature: desc.appearance.signature,
      position: desc.position.clone(),
      velocity: new THREE.Vector3(),
      facingYaw: desc.facingYaw,
      prevYaw: desc.facingYaw,
      walkSpeed: desc.walkSpeed,
      waypoints: desc.waypoints,
      waypointIndex: desc.waypointIndex,
      homePos: desc.homePos,
      homeYaw: desc.homeYaw,
      mood: 'normal',
      moodTimer: 0,
      fleeOrigin: new THREE.Vector3(),
      lastDisturbanceId: 0,
      insideBuilding: desc.insideBuilding,
      insideTimer: desc.insideTimer,
      interactTimer: 0,
      doorInteracted: desc.doorInteracted,
      pauseTimer: 0,
      steerSide: 1,
      steerTimer: 0,
      lodAnimAccum: 0,
      aiAccumDt: 0,
      isInjured: false,
      injuredTimer: 0,
      transitStopRef: desc.transitStopRef,
      transitStage: desc.transitStage,
    };
    desc.activeAgent = agent;
    this.agents.push(agent);
    return agent;
  }

  public setQualitySettings(
    maxActiveNpcs: number,
    spawnRadius: number,
    despawnRadius: number,
    maxShadowCasters: number,
  ): void {
    this.maxActiveNpcs = THREE.MathUtils.clamp(maxActiveNpcs, 8, 36);
    this.spawnRadius = Math.max(60, spawnRadius);
    this.despawnRadius = Math.max(this.spawnRadius + 14, despawnRadius);
    this.maxShadowCasters = Math.max(0, maxShadowCasters);

    while (this.agents.length > this.maxActiveNpcs) {
      this.deactivateAgentAt(this.agents.length - 1);
    }
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    for (let i = 0; i < this.agents.length; i++) {
      this.agents[i].rig.setCharacterQuality(level);
    }
    for (const cached of this.rigCache.values()) {
      cached.setCharacterQuality(level);
    }
  }

  private deactivateAgentAt(index: number): void {
    const agent = this.agents[index];
    const desc = agent.descriptor;
    desc.position.copy(agent.position);
    desc.facingYaw = agent.facingYaw;
    desc.waypointIndex = agent.waypointIndex;
    desc.insideBuilding = agent.insideBuilding;
    desc.insideTimer = agent.insideTimer;
    desc.doorInteracted = agent.doorInteracted;
    desc.transitStage = agent.transitStage;
    desc.activeAgent = null;

    this.root.remove(agent.rig.root);
    if (this.rigCache.size >= 48) {
      const oldestKey = this.rigCache.keys().next().value;
      if (oldestKey !== undefined) {
        const oldestRig = this.rigCache.get(oldestKey);
        oldestRig?.dispose();
        this.rigCache.delete(oldestKey);
      }
    }
    this.rigCache.set(desc.id, agent.rig);
    this.agents.splice(index, 1);
  }

  private maintainNpcBubble(
    dt: number,
    refX: number,
    refZ: number,
    immediateFill = false,
  ): void {
    if (!immediateFill) {
      this.bubbleCooldown = Math.max(0, this.bubbleCooldown - dt);
      if (this.bubbleCooldown > 0) return;
      this.bubbleCooldown = 0.35;
    }

    const despawnSq = this.despawnRadius * this.despawnRadius;
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const ped = this.agents[i];
      const dSq = (ped.position.x - refX) ** 2 + (ped.position.z - refZ) ** 2;
      if (dSq > despawnSq) {
        this.deactivateAgentAt(i);
      }
    }

    if (this.agents.length >= this.maxActiveNpcs) return;

    const spawnSq = this.spawnRadius * this.spawnRadius;
    this.candidateScratch.length = 0;
    for (let i = 0; i < this.descriptors.length; i++) {
      const desc = this.descriptors[i];
      if (desc.activeAgent) continue;
      const dSq = (desc.position.x - refX) ** 2 + (desc.position.z - refZ) ** 2;
      if (dSq <= spawnSq) {
        this.candidateScratch.push({ desc, distSq: dSq });
      }
    }

    if (this.candidateScratch.length === 0) return;
    this.candidateScratch.sort((a, b) => a.distSq - b.distSq);

    const maxNew = immediateFill ? this.maxActiveNpcs : 4;
    let added = 0;
    for (
      let i = 0;
      i < this.candidateScratch.length &&
      this.agents.length < this.maxActiveNpcs &&
      added < maxNew;
      i++
    ) {
      this.activateDescriptor(this.candidateScratch[i].desc);
      added++;
    }
  }

  public registerRegionNpcs(regionId: RegionId, specs: RegionNpcSpec[]): void {
    this.unregisterRegionNpcs(regionId);
    let seed = regionId.length * 13 + 7;
    for (const s of specs) {
      const wps = (s.waypoints ?? []).map((wp) => {
        const maxProbeY = Math.max(this.collision.getTerrainY(wp.x, wp.z), 0) + 4.0;
        return new THREE.Vector3(
          wp.x,
          this.collision.findGroundHeight(wp.x, wp.z, 0.25, maxProbeY, {
            walkableOnly: true,
          }),
          wp.z,
        );
      });
      const desc = this.registerDescriptor(
        `${regionId}-${s.id}`,
        s.role,
        s.x,
        s.z,
        s.yaw,
        s.walkSpeed ?? 1.6,
        wps,
        seed++,
        regionId,
        undefined,
        wps.length > 1 ? 1 : 0,
      );
      desc.sourceKey = `reg-${regionId}`;
    }
  }

  public unregisterRegionNpcs(regionId: RegionId): void {
    const src = `reg-${regionId}`;
    for (let i = this.agents.length - 1; i >= 0; i--) {
      if (
        this.agents[i].sourceKey === src ||
        (!this.agents[i].sourceKey && this.agents[i].regionId === regionId)
      ) {
        this.deactivateAgentAt(i);
      }
    }
    for (let i = this.descriptors.length - 1; i >= 0; i--) {
      const d = this.descriptors[i];
      if (d.sourceKey === src || (!d.sourceKey && d.regionId === regionId)) {
        const sig = d.appearance.signature;
        if (sig) this.activeSignatures.delete(sig);
        this.descriptors.splice(i, 1);
      }
    }
  }

  public registerChunkNpcs(
    chunkKey: string,
    regionId: RegionId,
    spots: ChunkNpcSpot[],
  ): void {
    this.unregisterChunkNpcs(chunkKey);
    const src = `chk-${chunkKey}`;
    let seed = chunkKey.length * 31 + 19;
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const wps = (s.waypoints ?? []).map((wp) => {
        const maxProbeY = Math.max(this.collision.getTerrainY(wp.x, wp.z), 0) + 4.0;
        return new THREE.Vector3(
          wp.x,
          this.collision.findGroundHeight(wp.x, wp.z, 0.25, maxProbeY, {
            walkableOnly: true,
          }),
          wp.z,
        );
      });
      const desc = this.registerDescriptor(
        `${src}-${s.id}`,
        s.role,
        s.x,
        s.z,
        s.yaw,
        s.role === 'walker' ? 1.62 : 1.45,
        wps,
        seed++,
        regionId,
        undefined,
        wps.length > 1 ? 1 : 0,
      );
      desc.sourceKey = src;
    }
  }

  public unregisterChunkNpcs(chunkKey: string): void {
    const src = `chk-${chunkKey}`;
    for (let i = this.agents.length - 1; i >= 0; i--) {
      if (this.agents[i].sourceKey === src) {
        this.deactivateAgentAt(i);
      }
    }
    for (let i = this.descriptors.length - 1; i >= 0; i--) {
      if (this.descriptors[i].sourceKey === src) {
        const sig = this.descriptors[i].appearance.signature;
        if (sig) this.activeSignatures.delete(sig);
        this.descriptors.splice(i, 1);
      }
    }
  }

  public registerTransitCommuters(stops: readonly TransitStopWaitPoint[]): void {
    for (let i = this.agents.length - 1; i >= 0; i--) {
      if (this.agents[i].transitStopRef) {
        this.deactivateAgentAt(i);
      }
    }
    for (let i = this.descriptors.length - 1; i >= 0; i--) {
      if (this.descriptors[i].transitStopRef) {
        const sig = this.descriptors[i].appearance.signature;
        if (sig) this.activeSignatures.delete(sig);
        this.descriptors.splice(i, 1);
      }
    }

    let seed = 401;
    const step = stops.length > 8 ? 2 : 1;
    let spawned = 0;
    for (let i = 0; i < stops.length && spawned < 8; i += step) {
      const stop = stops[i];
      const entry = stop.approachWaypoints[0] ?? stop.position;
      const wps = [entry.clone(), stop.position.clone()];
      this.registerDescriptor(
        `transit-commuter-${stop.id}`,
        'commuter',
        entry.x,
        entry.z,
        stop.facingYaw,
        1.55 + (spawned % 3) * 0.14,
        wps,
        seed++,
        undefined,
        entry.y,
        wps.length > 1 ? 1 : 0,
        stop,
        'to_stop',
      );
      spawned++;
    }
  }

  private spawnCityPopulation(): void {
    let idx = 0;

    const walkerLoops: THREE.Vector3[][] = [
      [
        new THREE.Vector3(-11.8, 0.14, -11.8),
        new THREE.Vector3(11.8, 0.14, -11.8),
        new THREE.Vector3(11.8, 0.14, 11.8),
        new THREE.Vector3(-11.8, 0.14, 11.8),
      ],
      [
        new THREE.Vector3(-11.2, 0.14, 11.2),
        new THREE.Vector3(11.2, 0.14, 11.2),
        new THREE.Vector3(11.2, 0.14, -11.2),
        new THREE.Vector3(-11.2, 0.14, -11.2),
      ],
      [
        new THREE.Vector3(-11.5, 0.14, -56),
        new THREE.Vector3(-11.5, 0.14, -12),
        new THREE.Vector3(-11.5, 0.14, 12),
        new THREE.Vector3(-11.5, 0.14, 56),
        new THREE.Vector3(-13.5, 0.14, 56),
        new THREE.Vector3(-13.5, 0.14, -56),
      ],
      [
        new THREE.Vector3(11.8, 0.14, 54),
        new THREE.Vector3(11.8, 0.14, 12),
        new THREE.Vector3(12.2, 0.18, -12),
        new THREE.Vector3(12.2, 0.18, -50),
        new THREE.Vector3(30, 0.18, -50),
        new THREE.Vector3(30, 0.18, -36),
        new THREE.Vector3(13.8, 0.18, -14),
      ],
      [
        new THREE.Vector3(-56, 0.14, 11.8),
        new THREE.Vector3(-12, 0.14, 11.8),
        new THREE.Vector3(12, 0.14, 11.8),
        new THREE.Vector3(56, 0.14, 11.8),
        new THREE.Vector3(56, 0.14, 13.8),
        new THREE.Vector3(-56, 0.14, 13.8),
      ],
      [
        new THREE.Vector3(56, 0.14, -11.8),
        new THREE.Vector3(12, 0.14, -11.8),
        new THREE.Vector3(-12, 0.14, -11.8),
        new THREE.Vector3(-56, 0.14, -11.8),
        new THREE.Vector3(-56, 0.14, -13.6),
        new THREE.Vector3(56, 0.14, -13.6),
      ],
      [
        new THREE.Vector3(-77.5, 0.14, -77.5),
        new THREE.Vector3(77.5, 0.14, -77.5),
        new THREE.Vector3(77.5, 0.14, -18),
        new THREE.Vector3(62, 0.14, -18),
        new THREE.Vector3(62, 0.14, -62),
        new THREE.Vector3(-77.5, 0.14, -62),
      ],
      [
        new THREE.Vector3(77.5, 0.14, 77.5),
        new THREE.Vector3(-77.5, 0.14, 77.5),
        new THREE.Vector3(-77.5, 0.14, 18),
        new THREE.Vector3(-62, 0.14, 18),
        new THREE.Vector3(-62, 0.14, 62),
        new THREE.Vector3(77.5, 0.14, 62),
      ],
    ];

    const walkerSpeeds = [1.45, 1.75, 2.05, 1.55, 1.85, 2.2];
    walkerLoops.forEach((loop, loopIdx) => {
      for (let copy = 0; copy < 2; copy++) {
        const startWp = (copy * Math.floor(loop.length / 2)) % loop.length;
        const p = loop[startWp];
        this.registerDescriptor(
          `ped-walker-${loopIdx}-${copy}`,
          'walker',
          p.x,
          p.z,
          0,
          walkerSpeeds[(loopIdx + copy) % walkerSpeeds.length],
          loop,
          idx++,
          undefined,
          undefined,
          (startWp + 1) % loop.length,
        );
      }
    });

    this.registerDescriptor('ped-talk-1a', 'talker', -24.0, -10.8, Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-1b', 'talker', -22.8, -10.8, -Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-2a', 'talker', 24.0, -13.6, Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-2b', 'talker', 25.2, -13.6, -Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-3a', 'talker', -25.0, 12.2, Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-3b', 'talker', -23.8, 12.2, -Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-4a', 'talker', 24.5, -24.0, 0.4, 1.5, [], idx++);
    this.registerDescriptor('ped-talk-4b', 'talker', 25.4, -23.0, -2.7, 1.5, [], idx++);

    this.registerDescriptor('ped-sit-1', 'sitter', -39.2, -13.9, 0, 1.5, [], idx++);
    this.registerDescriptor('ped-sit-2', 'sitter', 16.1, -34.0, Math.PI / 2, 1.5, [], idx++);
    this.registerDescriptor('ped-sit-3', 'sitter', 33.7, -13.9, 0, 1.5, [], idx++);
    this.registerDescriptor('ped-sit-4', 'sitter', -28.0, 11.9, Math.PI, 1.5, [], idx++);
    this.registerDescriptor('ped-sit-5', 'sitter', -20.0, -11.1, 0, 1.5, [], idx++);

    this.registerDescriptor('ped-phone-1', 'phone', 12.6, 23.6, -Math.PI / 2, 1.4, [], idx++);
    this.registerDescriptor('ped-phone-2', 'phone', -36.0, -29.2, 0.3, 1.4, [], idx++);
    this.registerDescriptor('ped-phone-3', 'phone', -15.6, 11.2, Math.PI * 0.85, 1.4, [], idx++);
    this.registerDescriptor('ped-phone-4', 'phone', 31.0, 12.8, -0.6, 1.4, [], idx++);

    const commuterRoutes: THREE.Vector3[][] = [
      [
        new THREE.Vector3(-11.8, 0.14, -12.2),
        new THREE.Vector3(-18.0, 0.14, -12.3),
        new THREE.Vector3(-22.0, 0.14, -12.55),
      ],
      [
        new THREE.Vector3(-34.0, 0.14, -27.5),
        new THREE.Vector3(-40.0, 0.14, -29.5),
        new THREE.Vector3(-40.0, 0.14, -31.2),
      ],
      [
        new THREE.Vector3(-11.8, 0.14, 12.2),
        new THREE.Vector3(-17.0, 0.14, 12.3),
        new THREE.Vector3(-20.0, 0.14, 12.55),
      ],
      [
        new THREE.Vector3(34.0, 0.18, -32.0),
        new THREE.Vector3(42.0, 0.18, -35.0),
        new THREE.Vector3(46.0, 0.18, -36.6),
      ],
    ];
    commuterRoutes.forEach((route, rIdx) => {
      this.registerDescriptor(
        `ped-commuter-${rIdx}`,
        'commuter',
        route[0].x,
        route[0].z,
        0,
        1.65,
        route,
        idx++,
        undefined,
        undefined,
        1,
      );
    });

    // Populate initial active pool (capped at MAX_ACTIVE_NPCS = 28) around player spawn
    this.maintainNpcBubble(0, 0, 14, true);
  }

  public getPedestrians(): readonly PedestrianAgent[] {
    return this.agents;
  }

  public getCount(): number {
    return this.agents.length;
  }

  public isPedestrianBlockingLine(
    start: THREE.Vector3,
    end: THREE.Vector3,
    safetyRadius: number,
  ): boolean {
    const abx = end.x - start.x;
    const aby = end.y - start.y;
    const abz = end.z - start.z;
    const lenSq = abx * abx + aby * aby + abz * abz;
    if (lenSq < 1e-4) return false;
    const maxDistSq = (safetyRadius + 0.5) * (safetyRadius + 0.5);
    for (let i = 0; i < this.agents.length; i++) {
      const ped = this.agents[i];
      if (ped.insideBuilding) continue;
      const p = ped.position;
      const cy = p.y + 1.0;
      const t = Math.max(
        0,
        Math.min(1, ((p.x - start.x) * abx + (cy - start.y) * aby + (p.z - start.z) * abz) / lenSq),
      );
      const dx = p.x - (start.x + abx * t);
      const dy = cy - (start.y + aby * t);
      const dz = p.z - (start.z + abz * t);
      if (dx * dx + dy * dy + dz * dz <= maxDistSq) return true;
    }
    return false;
  }

  public getInjuredPositions(
    out: { id: string; position: THREE.Vector3 }[],
  ): void {
    out.length = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const ped = this.agents[i];
      if (!ped.insideBuilding && ped.isInjured) {
        out.push({ id: ped.id, position: ped.position });
      }
    }
  }

  public treatInjuredNear(
    x: number,
    y: number,
    z: number,
    radius: number,
  ): number {
    const rSq = radius * radius;
    let treated = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const ped = this.agents[i];
      if (ped.insideBuilding || !ped.isInjured) continue;
      const dx = ped.position.x - x;
      const dy = ped.position.y - y;
      const dz = ped.position.z - z;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        ped.isInjured = false;
        ped.injuredTimer = 0;
        ped.mood = 'normal';
        ped.moodTimer = 0;
        ped.pauseTimer = 0.85;
        treated++;
      }
    }
    return treated;
  }

  public reactToBlast(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): void {
    const outerRadius = radius + 14;
    const outerSq = outerRadius * outerRadius;
    const coreRadius = radius * 0.72;
    for (let i = 0; i < this.agents.length; i++) {
      const ped = this.agents[i];
      if (ped.insideBuilding) continue;
      const dx = ped.position.x - origin.x;
      const dz = ped.position.z - origin.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > outerSq) continue;
      const dist = Math.sqrt(dSq);

      ped.fleeOrigin.copy(origin);
      ped.pauseTimer = 0;
      ped.interactTimer = 0;

      if (dist <= coreRadius && damage >= 40) {
        ped.isInjured = true;
        ped.injuredTimer = 14.0;
        ped.mood = 'fleeing';
        ped.moodTimer = 7.5;
        if (dist > 0.1) {
          ped.position.x += (dx / dist) * 1.4;
          ped.position.z += (dz / dist) * 1.4;
          this.collision.resolveCharacter(
            ped.position,
            ped.velocity,
            0.3,
            1.72,
            0.25,
            true,
            true,
          );
        }
      } else {
        ped.mood = 'fleeing';
        ped.moodTimer = 7.0 + Math.random() * 2.5;
      }
    }
  }

  public reactToHeat(
    origin: THREE.Vector3,
    radius: number,
    _heat: number,
  ): void {
    const reachSq = (radius + 3.0) ** 2;
    for (let i = 0; i < this.agents.length; i++) {
      const ped = this.agents[i];
      if (ped.insideBuilding || ped.isInjured) continue;
      const dx = ped.position.x - origin.x;
      const dz = ped.position.z - origin.z;
      if (dx * dx + dz * dz <= reachSq && Math.abs(ped.position.y - origin.y) < 4.5) {
        ped.mood = 'fleeing';
        ped.moodTimer = Math.max(ped.moodTimer, 5.5);
        ped.fleeOrigin.copy(origin);
        ped.pauseTimer = 0;
        ped.interactTimer = 0;
      }
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isPlayerFlying: boolean,
    playerAltitude: number,
    camera?: THREE.Camera,
    signalController?: TrafficSignalController,
    vehicleObstacles?: readonly { position: THREE.Vector3; speed: number }[],
    activeFires?: readonly { x: number; y: number; z: number; radius: number }[],
    isPlayerUsingPowers = false,
  ): void {
    this.frameCounter++;
    this.chatterCooldown = Math.max(0, this.chatterCooldown - dt);
    const activeDisturbances = this.disturbances.getActive();
    const hasCamera = Boolean(camera);
    if (camera) {
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
    }

    const refX = camera ? camera.position.x : playerPos.x;
    const refZ = camera ? camera.position.z : playerPos.z;
    this.maintainNpcBubble(dt, refX, refZ, false);

    const despawnSq = this.despawnRadius * this.despawnRadius;
    let shadowCastersUsed = 0;

    for (let i = 0; i < this.agents.length; i++) {
      const ped = this.agents[i];

      if (ped.insideBuilding) {
        ped.insideTimer -= dt;
        if (ped.insideTimer <= 0) {
          ped.insideBuilding = false;
          ped.doorInteracted = false;
          ped.rig.root.visible = true;
          ped.waypointIndex = 0;
          if (ped.transitStopRef) {
            ped.transitStage = 'from_stop';
          }
        }
        continue;
      }

      const distToRefSq =
        (ped.position.x - refX) ** 2 + (ped.position.z - refZ) ** 2;
      const distToPlayerSq =
        (ped.position.x - playerPos.x) ** 2 + (ped.position.z - playerPos.z) ** 2;

      const lod: DetailLevel =
        distToRefSq < 26 * 26 ? 0 : distToRefSq < 58 * 58 ? 1 : 2;
      ped.rig.setDetailLevel(lod);

      let shouldRender = distToRefSq < despawnSq;
      if (shouldRender && hasCamera) {
        _agentSphere.center.set(ped.position.x, ped.position.y + 0.95, ped.position.z);
        const inFrustum = _frustum.intersectsSphere(_agentSphere);
        shouldRender = inFrustum || distToRefSq < 16 * 16;
      }
      ped.rig.root.visible = shouldRender;

      const outlineDistSq =
        this.characterQuality === 'high'
          ? 24 * 24
          : this.characterQuality === 'medium'
            ? 16 * 16
            : -1;
      ped.rig.setOutlinesActive(
        shouldRender && lod === 0 && distToRefSq <= outlineDistSq,
      );

      const allowShadow =
        shouldRender &&
        this.maxShadowCasters > 0 &&
        distToRefSq < NPC_SHADOW_DIST_SQ &&
        lod === 0 &&
        shadowCastersUsed < this.maxShadowCasters;
      ped.rig.setShadowCasting(allowShadow);
      if (allowShadow) shadowCastersUsed++;

      // Spread AI raycasts & steering across frames for mid/far or off-screen NPCs
      const stride =
        lod === 0 ||
        ped.isInjured ||
        ped.mood === 'fleeing' ||
        ped.mood === 'lookUp' ||
        ped.mood === 'cheer' ||
        ped.mood === 'film' ||
        ped.interactTimer > 0
          ? 1
          : shouldRender && lod === 1
            ? 2
            : 4;

      ped.aiAccumDt += dt;
      if (stride > 1 && (i + this.frameCounter) % stride !== 0) {
        if (shouldRender && lod === 1) {
          const spd = Math.hypot(ped.velocity.x, ped.velocity.z);
          const pose: HumanoidPose =
            ped.role === 'sitter'
              ? 'sit'
              : ped.role === 'talker'
                ? 'talk'
                : ped.role === 'phone'
                  ? 'phone'
                  : spd > 2.0
                    ? 'run'
                    : spd > 0.25
                      ? 'walk'
                      : 'idle';
          ped.rig.updatePose(dt, pose, spd, 0, 0);
        }
        continue;
      }

      const stepDt = stride === 1 ? dt : Math.min(ped.aiAccumDt, 0.2);
      ped.aiAccumDt = 0;

      for (let d = 0; d < activeDisturbances.length; d++) {
        const distEv = activeDisturbances[d];
        if (distEv.id <= ped.lastDisturbanceId) continue;
        if (
          distEv.severity !== 'combat' &&
          distEv.severity !== 'supernatural' &&
          distEv.severity !== 'explosion'
        ) {
          continue;
        }
        const dx = ped.position.x - distEv.x;
        const dz = ped.position.z - distEv.z;
        const maxR = distEv.radius + 4;
        if (dx * dx + dz * dz <= maxR * maxR) {
          const wasFleeing = ped.mood === 'fleeing';
          ped.lastDisturbanceId = distEv.id;
          ped.mood = 'fleeing';
          ped.moodTimer = 5.5 + Math.random() * 2.5;
          ped.fleeOrigin.set(distEv.x, distEv.y, distEv.z);
          ped.pauseTimer = 0;
          ped.interactTimer = 0;
          if (!wasFleeing && distToPlayerSq < 36 * 36 && this.chatterCooldown <= 0) {
            this.chatterCooldown = 1.4;
            this.sound?.playNpcChatter('panic', ped.position);
          }
        }
      }

      if (!ped.isInjured && activeFires && activeFires.length > 0 && ped.mood !== 'fleeing') {
        for (let f = 0; f < activeFires.length; f++) {
          const fire = activeFires[f];
          const fDx = ped.position.x - fire.x;
          const fDz = ped.position.z - fire.z;
          const panicR = 13.5 + fire.radius;
          if (
            fDx * fDx + fDz * fDz <= panicR * panicR &&
            Math.abs(ped.position.y - fire.y) < 6.0
          ) {
            ped.mood = 'fleeing';
            ped.moodTimer = 6.0 + Math.random() * 2.0;
            ped.fleeOrigin.set(fire.x, fire.y, fire.z);
            ped.pauseTimer = 0;
            ped.interactTimer = 0;
            if (distToPlayerSq < 36 * 36 && this.chatterCooldown <= 0) {
              this.chatterCooldown = 1.6;
              this.sound?.playNpcChatter('panic', ped.position);
            }
            break;
          }
        }
      }

      if (
        !ped.isInjured &&
        ped.mood === 'normal' &&
        (isPlayerFlying || isPlayerUsingPowers) &&
        distToPlayerSq < 26 * 26 &&
        ped.role !== 'sitter'
      ) {
        if (isPlayerUsingPowers && distToPlayerSq < 11 * 11) {
          ped.mood = 'fleeing';
          ped.moodTimer = 3.8 + Math.random() * 1.4;
          ped.fleeOrigin.copy(playerPos);
          ped.pauseTimer = 0;
          ped.interactTimer = 0;
          if (this.chatterCooldown <= 0) {
            this.chatterCooldown = 2.0;
            this.sound?.playNpcChatter('panic', ped.position);
          }
        } else {
          const reactionRoll = (i + this.frameCounter) % 3;
          ped.mood =
            reactionRoll === 0
              ? 'cheer'
              : reactionRoll === 1 || ped.role === 'phone'
                ? 'film'
                : 'lookUp';
          ped.moodTimer = 2.6 + Math.random() * 1.2;
          if (this.chatterCooldown <= 0) {
            this.chatterCooldown = 3.0;
            this.sound?.playNpcChatter('excited', ped.position);
          }
        }
      } else if (
        !ped.isInjured &&
        ped.mood === 'normal' &&
        (ped.role === 'talker' || ped.pauseTimer > 0) &&
        distToPlayerSq < 16 * 16 &&
        this.chatterCooldown <= 0 &&
        Math.random() < stepDt * 0.45
      ) {
        this.chatterCooldown = 3.6 + Math.random() * 2.5;
        this.sound?.playNpcChatter('casual', ped.position);
      }

      if (!ped.isInjured && ped.moodTimer > 0) {
        ped.moodTimer -= stepDt;
        if (ped.moodTimer <= 0) {
          if (ped.mood === 'fleeing' && ped.waypoints.length > 0) {
            let bestIdx = ped.waypointIndex;
            let bestDistSq = Infinity;
            for (let w = 0; w < ped.waypoints.length; w++) {
              const wp = ped.waypoints[w];
              const dSq =
                (wp.x - ped.position.x) ** 2 + (wp.z - ped.position.z) ** 2;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                bestIdx = w;
              }
            }
            ped.waypointIndex = bestIdx;
          }
          ped.mood = 'normal';
        }
      }

      ped.prevYaw = ped.facingYaw;
      let pose: HumanoidPose = 'idle';
      let currentSpeed = 0;

      if (ped.isInjured) {
        ped.injuredTimer -= stepDt;
        ped.velocity.set(0, 0, 0);
        pose = ped.injuredTimer > 3.5 ? 'stagger' : 'defeated';
        if (ped.injuredTimer <= 0) {
          ped.isInjured = false;
          ped.mood = 'fleeing';
          ped.moodTimer = 5.5;
        }
      } else if (ped.mood === 'fleeing') {
        pose = 'flee';
        _toTarget.subVectors(ped.position, ped.fleeOrigin);
        _toTarget.y = 0;
        if (_toTarget.lengthSq() < 0.01) {
          _toTarget.set(1, 0, 0);
        }
        _toTarget.normalize();
        this.steerAroundBuildings(ped, _toTarget, stepDt);

        const fleeSpeed = 4.35;
        ped.velocity.x = THREE.MathUtils.lerp(ped.velocity.x, _toTarget.x * fleeSpeed, 1 - Math.exp(-8 * stepDt));
        ped.velocity.z = THREE.MathUtils.lerp(ped.velocity.z, _toTarget.z * fleeSpeed, 1 - Math.exp(-8 * stepDt));
        this.movePedestrianWithCollision(ped, stepDt, i);
        currentSpeed = Math.hypot(ped.velocity.x, ped.velocity.z);
      } else if (
        ped.mood === 'lookUp' ||
        ped.mood === 'cheer' ||
        ped.mood === 'film'
      ) {
        pose = ped.mood;
        ped.velocity.set(0, 0, 0);
        const lookYaw = Math.atan2(
          playerPos.x - ped.position.x,
          playerPos.z - ped.position.z,
        );
        const diff = shortestAngleDiff(ped.facingYaw, lookYaw);
        ped.facingYaw += diff * (1 - Math.exp(-6 * stepDt));
      } else {
        if (ped.role === 'sitter') {
          pose = 'sit';
          ped.position.copy(ped.homePos);
          ped.facingYaw = ped.homeYaw;
          ped.velocity.set(0, 0, 0);
        } else if (ped.role === 'talker') {
          pose = 'talk';
          this.returnToHomeOrHold(ped, stepDt);
        } else if (ped.role === 'phone') {
          pose = 'phone';
          this.returnToHomeOrHold(ped, stepDt);
        } else {
          if (ped.transitStopRef && ped.transitStage === 'waiting') {
            pose = 'idle';
            ped.velocity.set(0, 0, 0);
            const diff = shortestAngleDiff(ped.facingYaw, ped.transitStopRef.facingYaw);
            ped.facingYaw += diff * (1 - Math.exp(-8 * stepDt));
            if (ped.transitStopRef.isBoardingOpen()) {
              ped.transitStopRef.onNpcBoarded();
              ped.insideBuilding = true;
              ped.insideTimer = 9.5 + Math.random() * 6.0;
              ped.transitStage = 'from_stop';
              ped.rig.root.visible = false;
              ped.rig.setShadowCasting(false);
              continue;
            }
          } else if (ped.interactTimer > 0) {
            ped.interactTimer -= stepDt;
            pose = 'interact';
            ped.velocity.set(0, 0, 0);
            if (ped.interactTimer <= 0 && ped.role === 'commuter') {
              ped.insideBuilding = true;
              ped.insideTimer = 4.5 + Math.random() * 4.0;
              ped.rig.root.visible = false;
              ped.rig.setShadowCasting(false);
              continue;
            }
          } else if (ped.pauseTimer > 0) {
            ped.pauseTimer -= stepDt;
            pose = 'idle';
            ped.velocity.set(0, 0, 0);
          } else if (ped.waypoints.length > 0) {
            const target = ped.waypoints[ped.waypointIndex];
            _toTarget.set(target.x - ped.position.x, 0, target.z - ped.position.z);
            const dist = _toTarget.length();
            if (dist < 0.65) {
              if (ped.transitStopRef) {
                if (ped.waypointIndex === ped.waypoints.length - 1) {
                  ped.transitStage = 'waiting';
                  ped.velocity.set(0, 0, 0);
                  pose = 'idle';
                } else {
                  ped.waypointIndex = (ped.waypointIndex + 1) % ped.waypoints.length;
                  ped.transitStage = 'to_stop';
                  ped.pauseTimer = 1.4;
                }
              } else if (ped.role === 'commuter' && ped.waypointIndex === ped.waypoints.length - 1) {
                if (!ped.doorInteracted) {
                  ped.doorInteracted = true;
                  ped.interactTimer = 0.55;
                  ped.velocity.set(0, 0, 0);
                  pose = 'interact';
                } else {
                  ped.insideBuilding = true;
                  ped.insideTimer = 4.5 + Math.random() * 4.0;
                  ped.rig.root.visible = false;
                  ped.rig.setShadowCasting(false);
                  continue;
                }
              } else {
                ped.waypointIndex = (ped.waypointIndex + 1) % ped.waypoints.length;
                if (ped.role === 'commuter' && ped.waypointIndex === 0) {
                  ped.pauseTimer = 1.2;
                }
              }
            } else {
              _toTarget.divideScalar(dist);

              let yieldForTraffic = false;
              if (
                signalController &&
                !ped.transitStopRef &&
                Math.abs(ped.position.y) < 1.5
              ) {
                for (let n = 0; n < this.signalizedNodes.length; n++) {
                  const node = this.signalizedNodes[n];
                  const ndx = node.x - ped.position.x;
                  const ndz = node.z - ped.position.z;
                  const nDist = Math.hypot(ndx, ndz);
                  if (nDist >= 10.8 && nDist <= 17.5) {
                    const intoDot = (ndx * _toTarget.x + ndz * _toTarget.z) / nDist;
                    if (intoDot > 0.55) {
                      const sig = signalController.getState(node.id);
                      if (sig) {
                        const walkAllowed =
                          Math.abs(_toTarget.x) > Math.abs(_toTarget.z)
                            ? sig.pedWalkEW
                            : sig.pedWalkNS;
                        if (!walkAllowed) {
                          yieldForTraffic = true;
                          break;
                        }
                      }
                    }
                  }
                }
              }

              if (!yieldForTraffic && vehicleObstacles && vehicleObstacles.length > 0) {
                for (let v = 0; v < vehicleObstacles.length; v++) {
                  const veh = vehicleObstacles[v];
                  if (veh.speed < 1.2 || Math.abs(veh.position.y - ped.position.y) > 2.0) {
                    continue;
                  }
                  const vx = veh.position.x - ped.position.x;
                  const vz = veh.position.z - ped.position.z;
                  const vDistSq = vx * vx + vz * vz;
                  if (vDistSq < 6.5 * 6.5) {
                    const vDist = Math.sqrt(vDistSq) || 1;
                    const fwdApproach = (vx * _toTarget.x + vz * _toTarget.z) / vDist;
                    if (fwdApproach > 0.15) {
                      yieldForTraffic = true;
                      break;
                    }
                  }
                }
              }

              if (yieldForTraffic) {
                ped.velocity.set(0, 0, 0);
                pose = 'idle';
              } else {
                if (dist > 1.2) {
                  this.steerAroundBuildings(ped, _toTarget, stepDt);
                }
                ped.velocity.x = THREE.MathUtils.lerp(
                  ped.velocity.x,
                  _toTarget.x * ped.walkSpeed,
                  1 - Math.exp(-7 * stepDt),
                );
                ped.velocity.z = THREE.MathUtils.lerp(
                  ped.velocity.z,
                  _toTarget.z * ped.walkSpeed,
                  1 - Math.exp(-7 * stepDt),
                );
                this.movePedestrianWithCollision(ped, stepDt, i);
                currentSpeed = Math.hypot(ped.velocity.x, ped.velocity.z);
                pose = currentSpeed > 2.0 ? 'run' : currentSpeed > 0.25 ? 'walk' : 'idle';
              }
            }
          }
        }
      }

      if (
        currentSpeed > 0.2 &&
        ped.mood !== 'lookUp' &&
        ped.mood !== 'cheer' &&
        ped.mood !== 'film'
      ) {
        const targetYaw = Math.atan2(ped.velocity.x, ped.velocity.z);
        const diff = shortestAngleDiff(ped.facingYaw, targetYaw);
        ped.facingYaw += diff * (1 - Math.exp(-10 * stepDt));
      }

      ped.rig.root.position.copy(ped.position);
      ped.rig.root.rotation.y = ped.facingYaw;

      if (!shouldRender) {
        continue;
      }

      const turnRate =
        stepDt > 1e-4 ? shortestAngleDiff(ped.prevYaw, ped.facingYaw) / stepDt : 0;

      if (lod === 2 && pose !== 'flee') {
        ped.lodAnimAccum += stepDt;
        if (ped.lodAnimAccum >= 0.125) {
          ped.rig.updatePose(ped.lodAnimAccum, pose, currentSpeed, 0, turnRate);
          ped.lodAnimAccum = 0;
        }
      } else {
        ped.lodAnimAccum = 0;
        ped.rig.updatePose(stepDt, pose, currentSpeed, 0, turnRate);
      }
    }
  }

  private steerAroundBuildings(
    ped: PedestrianAgent,
    dir: THREE.Vector3,
    dt: number,
  ): void {
    _rayOrigin.set(ped.position.x, ped.position.y + 0.9, ped.position.z);
    _rayDir.copy(dir).normalize();
    const frontHit = this.collision.raycastWorld(_rayOrigin, _rayDir, 2.0);

    if (frontHit) {
      if (ped.steerTimer <= 0) {
        const leftX = -dir.z;
        const leftZ = dir.x;
        _rayDir.set(leftX, 0, leftZ);
        const leftHit = this.collision.raycastWorld(_rayOrigin, _rayDir, 8.0);
        const rightHit = this.collision.raycastWorld(
          _rayOrigin,
          _rayDir.set(dir.z, 0, -dir.x),
          8.0,
        );
        const leftClear = leftHit ? leftHit.distance : 8.0;
        const rightClear = rightHit ? rightHit.distance : 8.0;
        ped.steerSide = leftClear >= rightClear ? 1 : -1;
      }
      ped.steerTimer = 1.4;
      const tangX = -dir.z * ped.steerSide;
      const tangZ = dir.x * ped.steerSide;
      dir.set(dir.x * 0.22 + tangX * 0.98, 0, dir.z * 0.22 + tangZ * 0.98).normalize();
    } else if (ped.steerTimer > 0) {
      ped.steerTimer = Math.max(0, ped.steerTimer - dt);
    }
  }

  private returnToHomeOrHold(ped: PedestrianAgent, dt: number): void {
    const dx = ped.homePos.x - ped.position.x;
    const dz = ped.homePos.z - ped.position.z;
    if (dx * dx + dz * dz > 0.4) {
      const dist = Math.hypot(dx, dz);
      _toTarget.set(dx / dist, 0, dz / dist);
      this.steerAroundBuildings(ped, _toTarget, dt);
      ped.velocity.x = _toTarget.x * ped.walkSpeed;
      ped.velocity.z = _toTarget.z * ped.walkSpeed;
      this.movePedestrianWithCollision(ped, dt, -1);
      const targetYaw = Math.atan2(ped.velocity.x, ped.velocity.z);
      ped.facingYaw += shortestAngleDiff(ped.facingYaw, targetYaw) * (1 - Math.exp(-8 * dt));
    } else {
      ped.velocity.set(0, 0, 0);
      ped.facingYaw += shortestAngleDiff(ped.facingYaw, ped.homeYaw) * (1 - Math.exp(-6 * dt));
    }
  }

  private movePedestrianWithCollision(
    ped: PedestrianAgent,
    dt: number,
    selfIndex: number,
  ): void {
    _sep.set(0, 0, 0);
    for (let j = 0; j < this.agents.length; j++) {
      if (j === selfIndex || this.agents[j].insideBuilding) continue;
      const other = this.agents[j];
      const dx = ped.position.x - other.position.x;
      const dz = ped.position.z - other.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < 0.85 * 0.85 && dSq > 1e-4) {
        const d = Math.sqrt(dSq);
        const push = (0.85 - d) * 3.0;
        _sep.x += (dx / d) * push;
        _sep.z += (dz / d) * push;
      }
    }

    const preX = ped.position.x;
    const preZ = ped.position.z;

    ped.position.x += (ped.velocity.x + _sep.x) * dt;
    ped.position.z += (ped.velocity.z + _sep.z) * dt;

    if (!ped.regionId && !ped.transitStopRef) {
      ped.position.x = THREE.MathUtils.clamp(ped.position.x, -80, 80);
      ped.position.z = THREE.MathUtils.clamp(ped.position.z, -80, 80);
    } else {
      ped.position.x = THREE.MathUtils.clamp(
        ped.position.x,
        WORLD_COUNTRY_BOUNDS.minX + 10,
        WORLD_COUNTRY_BOUNDS.maxX - 10,
      );
      ped.position.z = THREE.MathUtils.clamp(
        ped.position.z,
        WORLD_COUNTRY_BOUNDS.minZ + 10,
        WORLD_COUNTRY_BOUNDS.maxZ - 10,
      );
    }

    ped.velocity.y = -2.0;
    const colRes = this.collision.resolveCharacter(
      ped.position,
      ped.velocity,
      0.3,
      1.72,
      0.25,
      true,
      true,
    );

    if (colRes.collidedHorizontal) {
      const movedSq =
        (ped.position.x - preX) ** 2 + (ped.position.z - preZ) ** 2;
      if (movedSq < 0.0004) {
        const tangSign = selfIndex % 2 === 0 ? 1 : -1;
        const speed = Math.max(1.2, Math.hypot(ped.velocity.x, ped.velocity.z));
        const dirLen = Math.hypot(_toTarget.x, _toTarget.z) || 1;
        const nx = _toTarget.x / dirLen;
        const nz = _toTarget.z / dirLen;
        ped.position.x += -nz * tangSign * speed * 0.7 * dt;
        ped.position.z += nx * tangSign * speed * 0.7 * dt;
        this.collision.resolveCharacter(
          ped.position,
          ped.velocity,
          0.3,
          1.72,
          0.25,
          true,
          true,
        );
      }
    }
  }

  public dispose(): void {
    this.agents.forEach((a) => a.rig.dispose());
    this.agents.length = 0;
    for (const cached of this.rigCache.values()) {
      cached.dispose();
    }
    this.rigCache.clear();
    this.descriptors.length = 0;
    this.sharedGeos.dispose();
  }
}
