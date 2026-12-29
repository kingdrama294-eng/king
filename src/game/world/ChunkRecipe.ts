import { RegionId } from '../types';
import { OWNABLE_HOUSE_DEFS } from './HomeSystem';
import { PHONIX_ROAD_GRAPH, SampledRoadEdge } from './RoadGraph';
import { getTerrainHeight, WATER_SURFACE_Y } from './TerrainHeight';
import { getRegionAtPosition, WORLD_COUNTRY_BOUNDS } from './WorldRegions';
import { isPointInSkywayCorridor } from './SkywayRoute';
import {
  isInsideReservedDistrict,
  sampleBlendedDistrictStyle,
} from './WorldPlan';

export const CHUNK_SIZE = 256;
export type ChunkDetailLevel = 'near' | 'mid' | 'far';

export type ChunkBuildingKind =
  | 'skyscraper'
  | 'hotel'
  | 'stock_exchange'
  | 'mall'
  | 'supermarket'
  | 'cinema'
  | 'food_court'
  | 'retail_shop'
  | 'cafe_bistro'
  | 'street_market'
  | 'house_1f'
  | 'house_2f'
  | 'school'
  | 'park_playground'
  | 'billboard';

export interface ChunkBuildingPlacement {
  id: string;
  kind: ChunkBuildingKind;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  wallColor: number;
  roofColor: number;
  accentColor: number;
  hasDriveway?: boolean;
  hasGardenFence?: boolean;
  hasParkCar?: boolean;
}

export interface ChunkTreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  variant: 0 | 1 | 2;
}

export interface ChunkPropPlacement {
  kind:
    | 'lamp'
    | 'bench'
    | 'hydrant'
    | 'cafe_table'
    | 'trash_bin'
    | 'billboard'
    | 'charger'
    | 'vending'
    | 'trash_robot'
    | 'glow_planter'
    | 'wayfinder'
    | 'food_stall';
  x: number;
  y: number;
  z: number;
  rotY: number;
  color: number;
}

export interface ChunkVehiclePlacement {
  id: string;
  kind: 'sedan' | 'coupe' | 'suv' | 'van' | 'truck';
  x: number;
  y: number;
  z: number;
  rotY: number;
  color: number;
}

export interface ChunkNpcSpot {
  id: string;
  x: number;
  z: number;
  yaw: number;
  role: 'walker' | 'talker' | 'sitter' | 'phone' | 'commuter';
  waypoints: { x: number; z: number }[];
}

export interface ChunkWildlifeHook {
  id: string;
  x: number;
  y: number;
  z: number;
  biome: 'urban' | 'suburban' | 'park' | 'wild';
}

export interface ChunkRecipe {
  key: string;
  cx: number;
  cz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  primaryRegionId: RegionId;
  seed: number;
  buildings: ChunkBuildingPlacement[];
  trees: ChunkTreePlacement[];
  props: ChunkPropPlacement[];
  vehicles: ChunkVehiclePlacement[];
  npcSpots: ChunkNpcSpot[];
  wildlifeHooks: ChunkWildlifeHook[];
  hasCoastalWater: boolean;
}

export function makeChunkKey(cx: number, cz: number): string {
  return `${cx}:${cz}`;
}

export function hashCoordsSeed(cx: number, cz: number): number {
  let h = 2166136261 >>> 0;
  h ^= (cx + 1024) & 0xffff;
  h = Math.imul(h, 16777619) >>> 0;
  h ^= (cz + 1024) & 0xffff;
  h = Math.imul(h, 16777619) >>> 0;
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Indexed road lookup for fast chunk recipe generation
let roadIndexBuilt = false;
const chunkRoadCache = new Map<string, SampledRoadEdge[]>();

function ensureRoadIndex(): void {
  if (roadIndexBuilt) return;
  roadIndexBuilt = true;
  for (const edge of PHONIX_ROAD_GRAPH.getEdges()) {
    const pad = edge.baseWidth * 0.5 + 34;
    const minCx = Math.floor((edge.bounds.minX - pad) / CHUNK_SIZE);
    const maxCx = Math.floor((edge.bounds.maxX + pad) / CHUNK_SIZE);
    const minCz = Math.floor((edge.bounds.minZ - pad) / CHUNK_SIZE);
    const maxCz = Math.floor((edge.bounds.maxZ + pad) / CHUNK_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = makeChunkKey(cx, cz);
        let list = chunkRoadCache.get(key);
        if (!list) {
          list = [];
          chunkRoadCache.set(key, list);
        }
        list.push(edge);
      }
    }
  }
}

function distSqToChunkRoads(
  cx: number,
  cz: number,
  x: number,
  z: number,
): number {
  ensureRoadIndex();
  const edges = chunkRoadCache.get(makeChunkKey(cx, cz));
  if (!edges || edges.length === 0) return Infinity;
  let minDistSq = Infinity;
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const hw = edge.baseWidth * 0.5 + edge.sidewalkWidth;
    if (
      x < edge.bounds.minX - hw - 28 ||
      x > edge.bounds.maxX + hw + 28 ||
      z < edge.bounds.minZ - hw - 28 ||
      z > edge.bounds.maxZ + hw + 28
    ) {
      continue;
    }
    const pts = edge.points;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
      const dx = x - (a.x + abx * t);
      const dz = z - (a.z + abz * t);
      const d = Math.max(0, Math.hypot(dx, dz) - hw);
      const dSq = d * d;
      if (dSq < minDistSq) minDistSq = dSq;
    }
  }
  return minDistSq;
}

function isBlockedPlacement(
  cx: number,
  cz: number,
  x: number,
  z: number,
  clearanceRadius: number,
  allowDowntownFixed = false,
): boolean {
  // Country bounds safety margin
  if (
    x < WORLD_COUNTRY_BOUNDS.minX + 24 ||
    x > WORLD_COUNTRY_BOUNDS.maxX - 24 ||
    z < WORLD_COUNTRY_BOUNDS.minZ + 24 ||
    z > WORLD_COUNTRY_BOUNDS.maxZ - 24
  ) {
    return true;
  }

  // Legacy Central Metropolis core [-300..300] (unless explicit new Downtown landmarks)
  if (!allowDowntownFixed && Math.abs(x) < 306 && Math.abs(z) < 306) {
    return true;
  }

  // Legacy Region Builders coverage areas (Industrial, Rural, Coastal, Mountain, Desert)
  // Keep outer legacy hubs unobstructed so zero clipping occurs with legacy builders
  if (x >= 295 && x <= 845 && z >= -390 && z <= 255) return true; // Industrial
  if (x >= -885 && x <= -295 && z >= -465 && z <= 225) return true; // Rural
  if (x >= -885 && x <= -75 && z >= 215 && z <= 885) return true; // Coastal
  if (x >= -565 && x <= 625 && z >= -945 && z <= -295) return true; // Mountain
  if (x >= 115 && x <= 905 && z >= 245 && z <= 905) return true; // Desert + Airport

  // Underground garage & metro stairwell
  if (x > -176 && x < -120 && z > 18 && z < 78) return true;
  if (x > 82 && x < 114 && z > -72 && z < -28) return true;

  // PHONIX Airport runway safety
  if (x > -34 && x < 192 && z > 400 && z < 935) return true;

  // Meridian Skyway + Skyway Bridge clearance corridor (single source of truth)
  if (isPointInSkywayCorridor(x, z, Math.max(0, clearanceRadius))) return true;

  // Keep reserved future-expansion districts sparse and unobstructed for later authoring
  if (!allowDowntownFixed && isInsideReservedDistrict(x, z)) return true;

  // Ownable interiorized houses exclusion
  for (let i = 0; i < OWNABLE_HOUSE_DEFS.length; i++) {
    const h = OWNABLE_HOUSE_DEFS[i];
    if (Math.hypot(x - h.x, z - h.z) < clearanceRadius + 22) {
      return true;
    }
  }

  // Rail track avoidance (West Commercial spur & East Suburbs spur)
  if (Math.hypot(x - -1180, z - -120) < clearanceRadius + 22) return true;
  if (Math.hypot(x - 1280, z - 220) < clearanceRadius + 22) return true;

  // Road corridor clearance
  if (distSqToChunkRoads(cx, cz, x, z) < clearanceRadius * clearanceRadius) {
    return true;
  }

  // Water avoidance
  const groundY = getTerrainHeight(x, z);
  if (groundY < WATER_SURFACE_Y + 0.35) {
    return true;
  }

  return false;
}

const COMMERCIAL_WALLS = [0xe2e8f0, 0x1b243b, 0xdbeafe, 0x25324d, 0xf8fafc, 0x162238];
const COMMERCIAL_ACCENTS = [0xff2ec4, 0xa855f7, 0x00f0ff, 0xe11d48, 0x38bdf8, 0xf97316];
const SUBURB_WALLS = [0xf8fafc, 0xe2e8f0, 0xe0f2fe, 0xf1f5f9, 0xdbeafe, 0x1e293b];
const SUBURB_ROOFS = [0x1e293b, 0x0f172a, 0x334155, 0x1b243b, 0x25324d];
const SUBURB_ACCENTS = [0x10b981, 0x00f0ff, 0xa855f7, 0x38bdf8, 0x84cc16];
const CAR_COLORS = [0x2563eb, 0xe11d48, 0x0ea5e9, 0xe2e8f0, 0x1e293b, 0xa855f7, 0x10b981];

export function generateChunkRecipe(cx: number, cz: number): ChunkRecipe {
  const minX = cx * CHUNK_SIZE;
  const maxX = minX + CHUNK_SIZE;
  const minZ = cz * CHUNK_SIZE;
  const maxZ = minZ + CHUNK_SIZE;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;
  const key = makeChunkKey(cx, cz);
  const seed = hashCoordsSeed(cx, cz);
  const rng = createRng(seed);

  const primaryRegion = getRegionAtPosition(centerX, centerZ);
  const buildings: ChunkBuildingPlacement[] = [];
  const trees: ChunkTreePlacement[] = [];
  const props: ChunkPropPlacement[] = [];
  const vehicles: ChunkVehiclePlacement[] = [];
  const npcSpots: ChunkNpcSpot[] = [];
  const wildlifeHooks: ChunkWildlifeHook[] = [];

  const inCommercial =
    centerX >= -1600 && centerX <= -880 && centerZ >= -480 && centerZ <= 480;
  const inSuburbs =
    centerX >= 900 && centerX <= 1960 && centerZ >= -640 && centerZ <= 640;

  // =========================================================================
  // 1. DOWNTOWN CORE ENRICHMENTS (Stock Exchange, Grand Meridian Hotel, Billboards)
  // =========================================================================
  if (minX <= -176 && maxX > -176 && minZ <= -252 && maxZ > -252) {
    buildings.push({
      id: `${key}-stock-exchange`,
      kind: 'stock_exchange',
      x: -176,
      y: 0,
      z: -252,
      w: 36,
      h: 19,
      d: 24,
      rotY: 0,
      wallColor: 0xf1f5f9,
      roofColor: 0x12192b,
      accentColor: 0x00f0ff,
    });
    npcSpots.push({
      id: `${key}-npc-ex1`,
      x: -176,
      z: -234,
      yaw: 0,
      role: 'commuter',
      waypoints: [
        { x: -192, z: -234 },
        { x: -160, z: -234 },
      ],
    });
  }
  if (minX <= 44 && maxX > 44 && minZ <= -190 && maxZ > -190) {
    buildings.push({
      id: `${key}-grand-hotel`,
      kind: 'hotel',
      x: 44,
      y: 0,
      z: -190,
      w: 28,
      h: 34,
      d: 20,
      rotY: Math.PI,
      wallColor: 0x25324d,
      roofColor: 0x0b132b,
      accentColor: 0xa855f7,
    });
    npcSpots.push({
      id: `${key}-npc-hotel1`,
      x: 44,
      z: -203,
      yaw: Math.PI,
      role: 'talker',
      waypoints: [
        { x: 32, z: -203 },
        { x: 56, z: -203 },
      ],
    });
  }

  // Outer Downtown high-rise rim (just outside ±305..±390 where open)
  if (
    Math.abs(centerX) < 420 &&
    Math.abs(centerZ) < 420 &&
    (Math.abs(centerX) > 280 || Math.abs(centerZ) > 280)
  ) {
    for (let slot = 0; slot < 3; slot++) {
      const bx = minX + 34 + rng() * (CHUNK_SIZE - 68);
      const bz = minZ + 34 + rng() * (CHUNK_SIZE - 68);
      if (isBlockedPlacement(cx, cz, bx, bz, 18)) continue;
      const by = getTerrainHeight(bx, bz);
      if (Math.abs(by) > 3.5) continue;
      const style = sampleBlendedDistrictStyle(bx, bz);
      const bw = 18 + rng() * 10;
      const bd = 18 + rng() * 10;
      const minH = Math.max(12, style.minHeight * 0.65);
      const maxH = Math.max(minH + 14, Math.min(82, style.maxHeight * 0.65));
      const bh = minH + rng() * (maxH - minH);
      buildings.push({
        id: `${key}-dt-${slot}`,
        kind: slot === 0 && rng() < 0.45 ? 'billboard' : 'skyscraper',
        x: bx,
        y: by,
        z: bz,
        w: bw,
        h: bh,
        d: bd,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        wallColor: rng() < 0.6 ? style.wallHex : COMMERCIAL_WALLS[Math.floor(rng() * COMMERCIAL_WALLS.length)],
        roofColor: style.roofHex,
        accentColor: style.accentHex,
      });
    }
    const dtPropKinds: ChunkPropPlacement['kind'][] = ['wayfinder', 'charger', 'vending', 'glow_planter'];
    for (let p = 0; p < dtPropKinds.length; p++) {
      const px = minX + 24 + rng() * (CHUNK_SIZE - 48);
      const pz = minZ + 24 + rng() * (CHUNK_SIZE - 48);
      if (isBlockedPlacement(cx, cz, px, pz, 5.2)) continue;
      const py = getTerrainHeight(px, pz);
      if (Math.abs(py) > 3.5) continue;
      props.push({
        kind: dtPropKinds[p],
        x: px,
        y: py,
        z: pz,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        color: COMMERCIAL_ACCENTS[p % COMMERCIAL_ACCENTS.length],
      });
    }
  }

  // =========================================================================
  // 2. COMMERCIAL DISTRICT (West Galleria Mall, Cinema, Food Court, Markets, Shops)
  // =========================================================================
  if (inCommercial) {
    // Explicit flagship landmarks anchored in their exact blocks
    if (minX <= -1045 && maxX > -1045 && minZ <= -75 && maxZ > -75) {
      buildings.push({
        id: `${key}-west-galleria`,
        kind: 'mall',
        x: -1045,
        y: 0,
        z: -75,
        w: 66,
        h: 16,
        d: 44,
        rotY: 0,
        wallColor: 0xf1f5f9,
        roofColor: 0x12192b,
        accentColor: 0xff2ec4,
      });
      vehicles.push({
        id: `${key}-mall-car-1`,
        kind: 'sedan',
        x: -1075,
        y: 0,
        z: -42,
        rotY: 0,
        color: 0x2563eb,
      });
      vehicles.push({
        id: `${key}-mall-car-2`,
        kind: 'suv',
        x: -1015,
        y: 0,
        z: -42,
        rotY: Math.PI,
        color: 0xe11d48,
      });
      npcSpots.push({
        id: `${key}-npc-mall1`,
        x: -1045,
        z: -45,
        yaw: 0,
        role: 'walker',
        waypoints: [
          { x: -1072, z: -45 },
          { x: -1018, z: -45 },
        ],
      });
    }

    if (minX <= -1045 && maxX > -1045 && minZ <= 92 && maxZ > 92) {
      buildings.push({
        id: `${key}-starlight-cinema`,
        kind: 'cinema',
        x: -1045,
        y: 0,
        z: 92,
        w: 42,
        h: 15,
        d: 32,
        rotY: Math.PI,
        wallColor: 0x1b243b,
        roofColor: 0x0b132b,
        accentColor: 0xff2ec4,
      });
      buildings.push({
        id: `${key}-food-court`,
        kind: 'food_court',
        x: -985,
        y: 0,
        z: 92,
        w: 24,
        h: 7.5,
        d: 26,
        rotY: -Math.PI / 2,
        wallColor: 0xe2e8f0,
        roofColor: 0x1e293b,
        accentColor: 0x00f0ff,
      });
      props.push(
        { kind: 'cafe_table', x: -1005, y: 0, z: 92, rotY: 0, color: 0x00f0ff },
        { kind: 'cafe_table', x: -1005, y: 0, z: 100, rotY: 0.4, color: 0xff2ec4 },
      );
      npcSpots.push({
        id: `${key}-npc-cine1`,
        x: -1020,
        z: 112,
        yaw: 0,
        role: 'talker',
        waypoints: [
          { x: -1045, z: 112 },
          { x: -1000, z: 102 },
        ],
      });
    }

    if (minX <= -1265 && maxX > -1265 && minZ <= 95 && maxZ > 95) {
      buildings.push({
        id: `${key}-street-market`,
        kind: 'street_market',
        x: -1265,
        y: 0,
        z: 95,
        w: 54,
        h: 4.5,
        d: 44,
        rotY: 0,
        wallColor: 0x25324d,
        roofColor: 0xa855f7,
        accentColor: 0x00f0ff,
      });
      npcSpots.push(
        {
          id: `${key}-npc-mkt1`,
          x: -1272,
          z: 95,
          yaw: Math.PI / 2,
          role: 'walker',
          waypoints: [
            { x: -1285, z: 95 },
            { x: -1245, z: 95 },
          ],
        },
        {
          id: `${key}-npc-mkt2`,
          x: -1255,
          z: 82,
          yaw: 0,
          role: 'talker',
          waypoints: [
            { x: -1255, z: 82 },
            { x: -1255, z: 108 },
          ],
        },
      );
    }

    // Procedural retail grid (supermarkets, cafes, shops, billboards) on remaining lots
    const gridOffsets = [-42, 42];
    let lotIdx = 0;
    for (const gx of gridOffsets) {
      for (const gz of gridOffsets) {
        lotIdx++;
        const bx = centerX + gx + (rng() - 0.5) * 14;
        const bz = centerZ + gz + (rng() - 0.5) * 14;
        // Skip near flagship landmarks
        if (Math.hypot(bx - -1045, bz - -75) < 58) continue;
        if (Math.hypot(bx - -1015, bz - 92) < 52) continue;
        if (Math.hypot(bx - -1265, bz - 95) < 50) continue;
        if (isBlockedPlacement(cx, cz, bx, bz, 18)) continue;

        const roll = rng();
        const kind: ChunkBuildingKind =
          roll < 0.24
            ? 'supermarket'
            : roll < 0.52
              ? 'retail_shop'
              : roll < 0.78
                ? 'cafe_bistro'
                : roll < 0.9
                  ? 'food_court'
                  : 'billboard';

        const bw = kind === 'supermarket' ? 28 : kind === 'billboard' ? 12 : 17 + rng() * 6;
        const bd = kind === 'supermarket' ? 22 : kind === 'billboard' ? 4 : 15 + rng() * 5;
        const bh = kind === 'supermarket' ? 8.2 : kind === 'billboard' ? 11 : 6.4 + rng() * 6.5;
        const rotY = Math.floor(rng() * 4) * (Math.PI / 2);

        buildings.push({
          id: `${key}-com-${lotIdx}`,
          kind,
          x: bx,
          y: 0,
          z: bz,
          w: bw,
          h: bh,
          d: bd,
          rotY,
          wallColor: COMMERCIAL_WALLS[Math.floor(rng() * COMMERCIAL_WALLS.length)],
          roofColor: 0x334155,
          accentColor: COMMERCIAL_ACCENTS[Math.floor(rng() * COMMERCIAL_ACCENTS.length)],
        });

        if (kind === 'cafe_bistro') {
          props.push({
            kind: 'cafe_table',
            x: bx + Math.sin(rotY) * (bd * 0.5 + 3.0),
            y: 0,
            z: bz + Math.cos(rotY) * (bd * 0.5 + 3.0),
            rotY,
            color: COMMERCIAL_ACCENTS[lotIdx % COMMERCIAL_ACCENTS.length],
          });
        }

        if (lotIdx <= 2 && rng() < 0.65) {
          vehicles.push({
            id: `${key}-cveh-${lotIdx}`,
            kind: rng() < 0.35 ? 'van' : rng() < 0.7 ? 'coupe' : 'sedan',
            x: bx - Math.sin(rotY) * (bd * 0.5 + 4.5),
            y: 0,
            z: bz - Math.cos(rotY) * (bd * 0.5 + 4.5),
            rotY: rotY + Math.PI / 2,
            color: CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)],
          });
        }
      }
    }

    // Commercial boulevard trees, streetlights & shopper NPCs
    for (let t = 0; t < 6; t++) {
      const tx = minX + 18 + rng() * (CHUNK_SIZE - 36);
      const tz = minZ + 18 + rng() * (CHUNK_SIZE - 36);
      if (isBlockedPlacement(cx, cz, tx, tz, 6.5)) continue;
      trees.push({
        x: tx,
        y: 0,
        z: tz,
        scale: 0.9 + rng() * 0.35,
        rotY: rng() * Math.PI * 2,
        variant: (t % 3) as 0 | 1 | 2,
      });
    }
    const comPropPool: ChunkPropPlacement['kind'][] = [
      'bench',
      'lamp',
      'charger',
      'vending',
      'trash_robot',
      'glow_planter',
      'wayfinder',
      'food_stall',
    ];
    for (let l = 0; l < 6; l++) {
      const lx = minX + 20 + rng() * (CHUNK_SIZE - 40);
      const lz = minZ + 20 + rng() * (CHUNK_SIZE - 40);
      if (isBlockedPlacement(cx, cz, lx, lz, 5.2)) continue;
      const pKind = comPropPool[(l + Math.floor(rng() * comPropPool.length)) % comPropPool.length];
      props.push({
        kind: pKind,
        x: lx,
        y: 0,
        z: lz,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        color: COMMERCIAL_ACCENTS[l % COMMERCIAL_ACCENTS.length],
      });
    }
    for (let n = 0; n < 3; n++) {
      const nx = minX + 28 + rng() * (CHUNK_SIZE - 56);
      const nz = minZ + 28 + rng() * (CHUNK_SIZE - 56);
      if (isBlockedPlacement(cx, cz, nx, nz, 5.0)) continue;
      npcSpots.push({
        id: `${key}-cnpc-${n}`,
        x: nx,
        z: nz,
        yaw: rng() * Math.PI * 2,
        role: n === 0 ? 'phone' : 'walker',
        waypoints: [
          { x: nx, z: nz },
          { x: nx + (rng() - 0.5) * 26, z: nz + (rng() - 0.5) * 26 },
        ],
      });
    }
  }

  // =========================================================================
  // 3. RESIDENTIAL SUBURBS (Houses, Gardens, Driveways, School, Playground Parks)
  // =========================================================================
  if (inSuburbs) {
    // Oakwood Elementary School at (1310, -125)
    if (minX <= 1310 && maxX > 1310 && minZ <= -125 && maxZ > -125) {
      const sy = getTerrainHeight(1310, -125);
      buildings.push({
        id: `${key}-oakwood-school`,
        kind: 'school',
        x: 1310,
        y: sy,
        z: -125,
        w: 58,
        h: 12.5,
        d: 40,
        rotY: 0,
        wallColor: 0xf1f5f9,
        roofColor: 0x1b243b,
        accentColor: 0x10b981,
      });
      npcSpots.push(
        {
          id: `${key}-npc-sch1`,
          x: 1310,
          z: -95,
          yaw: 0,
          role: 'talker',
          waypoints: [
            { x: 1295, z: -95 },
            { x: 1325, z: -95 },
          ],
        },
        {
          id: `${key}-npc-sch2`,
          x: 1288,
          z: -102,
          yaw: Math.PI / 2,
          role: 'walker',
          waypoints: [
            { x: 1288, z: -102 },
            { x: 1332, z: -102 },
          ],
        },
      );
    }

    // Brookside Park & Playground at (1420, 125)
    if (minX <= 1420 && maxX > 1420 && minZ <= 125 && maxZ > 125) {
      const py = getTerrainHeight(1420, 125);
      buildings.push({
        id: `${key}-brookside-park`,
        kind: 'park_playground',
        x: 1420,
        y: py,
        z: 125,
        w: 52,
        h: 4.5,
        d: 46,
        rotY: 0,
        wallColor: 0xfef3c7,
        roofColor: 0x059669,
        accentColor: 0xf59e0b,
      });
      npcSpots.push({
        id: `${key}-npc-park1`,
        x: 1412,
        z: 130,
        yaw: 0.4,
        role: 'sitter',
        waypoints: [
          { x: 1408, z: 130 },
          { x: 1432, z: 118 },
        ],
      });
      wildlifeHooks.push({
        id: `${key}-park-bird`,
        x: 1428,
        y: py,
        z: 115,
        biome: 'park',
      });
    }

    // Suburban House Lots with fenced gardens, driveways, and parked family cars
    const lotStep = 40;
    let hIdx = 0;
    for (let lx = minX + 24; lx <= maxX - 24; lx += lotStep) {
      for (let lz = minZ + 24; lz <= maxZ - 24; lz += lotStep) {
        hIdx++;
        const hx = lx + (rng() - 0.5) * 8;
        const hz = lz + (rng() - 0.5) * 8;
        if (Math.hypot(hx - 1310, hz - -125) < 56) continue;
        if (Math.hypot(hx - 1420, hz - 125) < 52) continue;
        if (isBlockedPlacement(cx, cz, hx, hz, 16)) continue;

        const hy = getTerrainHeight(hx, hz);
        const isSmallPark = hIdx === 6 && rng() < 0.25;
        const kind: ChunkBuildingKind = isSmallPark
          ? 'park_playground'
          : rng() < 0.52
            ? 'house_2f'
            : 'house_1f';
        const rotY = Math.floor(rng() * 4) * (Math.PI / 2);

        buildings.push({
          id: `${key}-sub-${hIdx}`,
          kind,
          x: hx,
          y: hy,
          z: hz,
          w: isSmallPark ? 26 : 12 + rng() * 3.5,
          h: isSmallPark ? 3.5 : kind === 'house_2f' ? 7.2 : 4.6,
          d: isSmallPark ? 24 : 10.5 + rng() * 3.0,
          rotY,
          wallColor: SUBURB_WALLS[Math.floor(rng() * SUBURB_WALLS.length)],
          roofColor: SUBURB_ROOFS[Math.floor(rng() * SUBURB_ROOFS.length)],
          accentColor: SUBURB_ACCENTS[Math.floor(rng() * SUBURB_ACCENTS.length)],
          hasDriveway: !isSmallPark,
          hasGardenFence: !isSmallPark,
          hasParkCar: !isSmallPark && rng() < 0.55,
        });

        if (!isSmallPark && vehicles.length < 3 && rng() < 0.45) {
          const fwdX = Math.sin(rotY);
          const fwdZ = Math.cos(rotY);
          const rightX = -fwdZ;
          const rightZ = fwdX;
          vehicles.push({
            id: `${key}-sveh-${hIdx}`,
            kind: rng() < 0.5 ? 'suv' : 'sedan',
            x: hx + rightX * 6.8 + fwdX * 6.5,
            y: hy,
            z: hz + rightZ * 6.8 + fwdZ * 6.5,
            rotY,
            color: CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)],
          });
        }

        if (!isSmallPark && npcSpots.length < 3 && rng() < 0.45) {
          npcSpots.push({
            id: `${key}-snpc-${hIdx}`,
            x: hx + Math.sin(rotY) * 8.2,
            z: hz + Math.cos(rotY) * 8.2,
            yaw: rotY,
            role: rng() < 0.4 ? 'talker' : 'walker',
            waypoints: [
              { x: hx + Math.sin(rotY) * 8.2, z: hz + Math.cos(rotY) * 8.2 },
              {
                x: hx + Math.sin(rotY) * 11 + (rng() - 0.5) * 14,
                z: hz + Math.cos(rotY) * 11 + (rng() - 0.5) * 14,
              },
            ],
          });
        }
      }
    }

    // Suburban garden & avenue shade trees + hydrants/lamps
    for (let t = 0; t < 11; t++) {
      const tx = minX + 12 + rng() * (CHUNK_SIZE - 24);
      const tz = minZ + 12 + rng() * (CHUNK_SIZE - 24);
      if (isBlockedPlacement(cx, cz, tx, tz, 6.0)) continue;
      trees.push({
        x: tx,
        y: getTerrainHeight(tx, tz),
        z: tz,
        scale: 0.88 + rng() * 0.45,
        rotY: rng() * Math.PI * 2,
        variant: (t % 3) as 0 | 1 | 2,
      });
    }
    const subPropPool: ChunkPropPlacement['kind'][] = [
      'hydrant',
      'bench',
      'lamp',
      'glow_planter',
      'charger',
      'trash_robot',
    ];
    for (let p = 0; p < 5; p++) {
      const px = minX + 20 + rng() * (CHUNK_SIZE - 40);
      const pz = minZ + 20 + rng() * (CHUNK_SIZE - 40);
      if (isBlockedPlacement(cx, cz, px, pz, 4.8)) continue;
      props.push({
        kind: subPropPool[p % subPropPool.length],
        x: px,
        y: getTerrainHeight(px, pz),
        z: pz,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        color: SUBURB_ACCENTS[p % SUBURB_ACCENTS.length],
      });
    }
    wildlifeHooks.push({
      id: `${key}-sub-wild`,
      x: centerX,
      y: getTerrainHeight(centerX, centerZ),
      z: centerZ,
      biome: 'suburban',
    });
  }

  // =========================================================================
  // 4. OUTER FRONTIER CHUNKS (Countryside, Northern Forest, Desert Shrubs, Reserved Sparse Scrub)
  // =========================================================================
  if (!inCommercial && !inSuburbs && (Math.abs(centerX) > 320 || Math.abs(centerZ) > 320)) {
    const centerStyle = sampleBlendedDistrictStyle(centerX, centerZ);
    const isReservedCenter = centerStyle.isReserved;
    const isDesertSouth = centerX > 250 && centerZ > 260;
    const treeQuota = isReservedCenter ? 3 : isDesertSouth ? 2 : Math.round(5 + centerStyle.density * 6);
    for (let t = 0; t < treeQuota; t++) {
      const tx = minX + 18 + rng() * (CHUNK_SIZE - 36);
      const tz = minZ + 18 + rng() * (CHUNK_SIZE - 36);
      // Allow sparse frontier trees even inside reserved districts, while avoiding roads/water/skyway
      if (
        tx < WORLD_COUNTRY_BOUNDS.minX + 24 ||
        tx > WORLD_COUNTRY_BOUNDS.maxX - 24 ||
        tz < WORLD_COUNTRY_BOUNDS.minZ + 24 ||
        tz > WORLD_COUNTRY_BOUNDS.maxZ - 24
      ) continue;
      if (isPointInSkywayCorridor(tx, tz, 10)) continue;
      if (distSqToChunkRoads(cx, cz, tx, tz) < 49) continue;
      const ty = getTerrainHeight(tx, tz);
      if (ty < WATER_SURFACE_Y + 0.45) continue;
      if (!isReservedCenter && isBlockedPlacement(cx, cz, tx, tz, 7.0)) continue;
      trees.push({
        x: tx,
        y: ty,
        z: tz,
        scale: isReservedCenter ? 0.85 + rng() * 0.45 : 0.95 + rng() * 0.55,
        rotY: rng() * Math.PI * 2,
        variant: (t % 3) as 0 | 1 | 2,
      });
    }
    if (!isReservedCenter) {
      wildlifeHooks.push({
        id: `${key}-wild`,
        x: centerX,
        y: getTerrainHeight(centerX, centerZ),
        z: centerZ,
        biome: 'wild',
      });
    }
  }

  // Coastal water slab needed if chunk lies in southern bay outside legacy Coastal patch
  const hasCoastalWater =
    minX < -100 &&
    maxZ > 360 &&
    !(minX >= -880 && maxX <= -80 && minZ >= 220 && maxZ <= 880);

  return {
    key,
    cx,
    cz,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX,
    centerZ,
    primaryRegionId: primaryRegion.id,
    seed,
    buildings,
    trees,
    props,
    vehicles,
    npcSpots,
    wildlifeHooks,
    hasCoastalWater,
  };
}
