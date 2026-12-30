import {
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  FileText,
  Flame,
  Home,
  MapPin,
  Moon,
  Navigation,
  Sparkles,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getRailMapPolyline } from '../game/transit/RailNetwork';
import {
  NightModeOverride,
  PlayerTelemetry,
  WeatherOverride,
  WorldDiscoveryState,
} from '../game/types';
import { getFutureExpansionGates, PHONIX_ROAD_GRAPH } from '../game/world/RoadGraph';
import { WORLD_DISTRICTS } from '../game/world/WorldPlan';
import { WATER_ROUTES } from '../game/world/WaterPlan';
import { BALANCE } from '../game/config/BalanceConfig';
import { loadStorySave } from '../game/mission/StorySave';
import { getUndergroundVolume } from '../game/world/UndergroundPlan';
import {
  DISCOVERY_LOCATIONS,
  REGION_DEFINITIONS,
  WORLD_COUNTRY_BOUNDS,
} from '../game/world/WorldRegions';

interface WorldMapModalProps {
  telemetry: PlayerTelemetry;
  onClose: () => void;
  onFastTravel: (locationId: string) => void;
  onFastTravelHouse: (houseId: string) => void;
  onFastTravelNest?: () => void;
  onSetActiveHome: (houseId: string) => void;
  onAdvanceTime: () => void;
  onSetNightModeOverride?: (mode: NightModeOverride) => void;
  onSetWeatherOverride?: (mode: WeatherOverride) => void;
  onStartFlightChallenge?: (courseId: string) => void;
  onToggleRevealFiles?: (revealed: boolean) => void;
}

const CANVAS_SIZE = 680;
const EXPLORE_CELL_SIZE = 80;
const ZOOM_OPTIONS: (1 | 2 | 3.5)[] = [1, 2, 3.5];

function getViewportBounds(
  zoom: number,
  playerX: number,
  playerZ: number,
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  if (zoom <= 1.01) {
    return WORLD_COUNTRY_BOUNDS;
  }
  const fullW = WORLD_COUNTRY_BOUNDS.maxX - WORLD_COUNTRY_BOUNDS.minX;
  const fullH = WORLD_COUNTRY_BOUNDS.maxZ - WORLD_COUNTRY_BOUNDS.minZ;
  const halfW = (fullW / zoom) * 0.5;
  const halfH = (fullH / zoom) * 0.5;
  const cx = Math.max(
    WORLD_COUNTRY_BOUNDS.minX + halfW,
    Math.min(WORLD_COUNTRY_BOUNDS.maxX - halfW, playerX),
  );
  const cz = Math.max(
    WORLD_COUNTRY_BOUNDS.minZ + halfH,
    Math.min(WORLD_COUNTRY_BOUNDS.maxZ - halfH, playerZ),
  );
  return {
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfH,
    maxZ: cz + halfH,
  };
}

function worldToMapView(
  x: number,
  z: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
): { mx: number; my: number } {
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxZ - bounds.minZ;
  return {
    mx: ((x - bounds.minX) / w) * CANVAS_SIZE,
    my: ((z - bounds.minZ) / h) * CANVAS_SIZE,
  };
}

function mapToWorldView(
  mx: number,
  my: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
): { x: number; z: number } {
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxZ - bounds.minZ;
  return {
    x: bounds.minX + (mx / CANVAS_SIZE) * w,
    z: bounds.minZ + (my / CANVAS_SIZE) * h,
  };
}

export function WorldMapModal({
  telemetry,
  onClose,
  onFastTravel,
  onFastTravelHouse,
  onFastTravelNest,
  onSetActiveHome,
  onAdvanceTime,
  onSetNightModeOverride,
  onSetWeatherOverride,
  onStartFlightChallenge,
  onToggleRevealFiles,
}: WorldMapModalProps) {
  const isMissionActive = telemetry.mission.mode !== 'open_world';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedLocId, setSelectedLocId] = useState<string>(
    'loc-central-plaza',
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [directoryTab, setDirectoryTab] = useState<'sites' | 'nodes' | 'trials'>('sites');
  const [zoomLevel, setZoomLevel] = useState<1 | 2 | 3.5>(1);

  const { world, act2 } = telemetry;
  const viewBounds = useMemo(
    () =>
      getViewportBounds(zoomLevel, telemetry.position.x, telemetry.position.z),
    [zoomLevel, telemetry.position.x, telemetry.position.z],
  );

  const selectedLocation = useMemo<WorldDiscoveryState | undefined>(
    () => world.locations.find((l) => l.id === selectedLocId),
    [world.locations, selectedLocId],
  );
  const selectedDef = useMemo(
    () => DISCOVERY_LOCATIONS.find((l) => l.id === selectedLocId),
    [selectedLocId],
  );
  const railPolyline = useMemo(() => getRailMapPolyline(), []);
  const roadEdges = useMemo(() => PHONIX_ROAD_GRAPH.getEdges(), []);
  const expansionGates = useMemo(() => getFutureExpansionGates(), []);
  const currentRegionDef = useMemo(
    () =>
      REGION_DEFINITIONS.find((r) => r.id === world.currentRegionId) ??
      REGION_DEFINITIONS[0],
    [world.currentRegionId],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const worldToMap = (x: number, z: number) => worldToMapView(x, z, viewBounds);

    const exploredSet = new Set(world.exploredCells);
    const scaleX = CANVAS_SIZE / (viewBounds.maxX - viewBounds.minX);
    const scaleZ = CANVAS_SIZE / (viewBounds.maxZ - viewBounds.minZ);

    // 1. Background Meridian City grid landmass
    ctx.fillStyle = '#060d18';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 2. WorldPlan District Polygons (active tinted, reserved fogged as UNEXPLORED)
    for (const dist of WORLD_DISTRICTS) {
      const poly = dist.polygon;
      if (poly.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      poly.forEach((pt, idx) => {
        const p = worldToMap(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(p.mx, p.my);
        else ctx.lineTo(p.mx, p.my);
      });
      ctx.closePath();
      ctx.globalAlpha = dist.status === 'reserved' ? 0.56 : 0.42;
      ctx.fillStyle = dist.status === 'reserved' ? '#0b1220' : dist.palette.mapHex;
      ctx.fill();
      ctx.globalAlpha = dist.status === 'reserved' ? 0.65 : 0.6;
      ctx.strokeStyle =
        dist.status === 'reserved'
          ? 'rgba(245, 158, 11, 0.5)'
          : dist.bossColorHex ?? 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = dist.status === 'reserved' ? 1.2 : 1.1;
      if (dist.status === 'reserved') ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Coastal Sapphire Bay shoreline ocean fill (x < -100, z > shoreline)
    ctx.save();
    ctx.beginPath();
    let started = false;
    for (let x = WORLD_COUNTRY_BOUNDS.minX; x <= -100; x += 96) {
      const shoreZ =
        515 + Math.sin(x * 0.011) * 32 + Math.cos(x * 0.024) * 14;
      const p = worldToMap(x, shoreZ);
      if (!started) {
        ctx.moveTo(p.mx, p.my);
        started = true;
      } else {
        ctx.lineTo(p.mx, p.my);
      }
    }
    const seCorner = worldToMap(-100, WORLD_COUNTRY_BOUNDS.maxZ);
    const swCorner = worldToMap(
      WORLD_COUNTRY_BOUNDS.minX,
      WORLD_COUNTRY_BOUNDS.maxZ,
    );
    ctx.lineTo(seCorner.mx, seCorner.my);
    ctx.lineTo(swCorner.mx, swCorner.my);
    ctx.closePath();
    ctx.fillStyle = 'rgba(14, 116, 144, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 3b. Water Routes Layer (Smuggler channel, shipping approach, KILLA patrol lanes)
    const bayTel = telemetry.bay;
    const showRoutes = Boolean(bayTel?.showWaterRoutes || world.exploredCells.length > 0);
    if (showRoutes) {
      for (const route of WATER_ROUTES) {
        if (route.waypoints.length < 2) continue;
        ctx.save();
        ctx.beginPath();
        route.waypoints.forEach((wp, idx) => {
          const p = worldToMap(wp.x, wp.z);
          if (idx === 0) ctx.moveTo(p.mx, p.my);
          else ctx.lineTo(p.mx, p.my);
        });
        if (route.kind === 'smuggler') {
          ctx.strokeStyle = 'rgba(245, 194, 88, 0.65)';
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 1.6;
        } else if (route.kind === 'patrol') {
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.52)';
          ctx.setLineDash([3, 4]);
          ctx.lineWidth = 1.3;
        } else {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
          ctx.lineWidth = 1.6;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3c. Barge Graveyard, Patrol Station & Dive Sites markers
    {
      const bg = BALANCE.bay.bargeGraveyard;
      const bp = worldToMap(bg.centerX, bg.centerZ);
      ctx.save();
      ctx.fillStyle = '#a16207';
      ctx.fillRect(bp.mx - 4, bp.my - 4, 8, 8);
      ctx.font = '700 8px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('BARGE GRAVEYARD', bp.mx + 7, bp.my + 3);
      ctx.restore();

      const ps = BALANCE.bay.patrolStation;
      const pp = worldToMap(ps.centerX, ps.centerZ);
      ctx.save();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(pp.mx, pp.my, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 8px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#fecaca';
      ctx.fillText('PATROL STN', pp.mx + 7, pp.my + 3);
      ctx.restore();

      if (bayTel?.showWaterRoutes || bayTel?.driftIslandReached) {
        for (const ds of BALANCE.bay.driftIsland.diveSites) {
          const dp = worldToMap(ds.x, ds.z);
          ctx.save();
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(dp.mx, dp.my, 4.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Fogged UNEXPLORED Drift Island mask until reached
      if (!bayTel?.driftIslandReached) {
        const di = BALANCE.bay.driftIsland;
        const ip = worldToMap(di.centerX, di.centerZ);
        const fogR = Math.max(18, Math.abs(worldToMap(di.centerX + 165, di.centerZ).mx - ip.mx));
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 34, 0.86)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(ip.mx, ip.my, fogR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 8px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText('UNEXPLORED', ip.mx, ip.my + 3);
        ctx.restore();
      }
    }

    // 4. Silver Creek river in Rural Countryside
    ctx.save();
    ctx.beginPath();
    for (let z = -440; z <= 210; z += 18) {
      const rx = -420 + Math.sin(z * 0.015) * 26;
      const p = worldToMap(rx, z);
      if (z === -440) ctx.moveTo(p.mx, p.my);
      else ctx.lineTo(p.mx, p.my);
    }
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    // 5. Coordinate grid lines (every 600m across ±3600m)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let g = -3600; g <= 3600; g += 600) {
      const gx = worldToMap(g, 0).mx;
      const gz = worldToMap(0, g).my;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gz);
      ctx.lineTo(CANVAS_SIZE, gz);
      ctx.stroke();
    }

    // 6. Central District Inner Street Cross silhouette
    const cenBoxTL = worldToMap(-84, -84);
    const cenBoxBR = worldToMap(84, 84);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      cenBoxTL.mx,
      cenBoxTL.my,
      cenBoxBR.mx - cenBoxTL.mx,
      cenBoxBR.my - cenBoxTL.my,
    );

    // 7. Unified Road Network from PHONIX_ROAD_GRAPH (Skyway, Avenues, Spurs)
    for (const edge of roadEdges) {
      const pts = edge.points;
      if (pts.length < 2) continue;
      ctx.save();
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const p = worldToMap(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(p.mx, p.my);
        else ctx.lineTo(p.mx, p.my);
      });
      const isMinorStreet =
        edge.def.roadType === 'residential' ||
        edge.def.roadType === 'service' ||
        edge.def.roadType === 'street';
      ctx.strokeStyle = edge.def.skywayLink
        ? '#facc15'
        : edge.def.roadType === 'highway'
          ? '#e2e8f0'
          : edge.def.roadType === 'dirt'
            ? '#a16207'
            : isMinorStreet
              ? '#64748b'
              : '#cbd5e1';
      ctx.lineWidth = edge.def.skywayLink
        ? 3.1
        : edge.def.roadType === 'highway'
          ? 2.8
          : isMinorStreet
            ? 1.15
            : 1.9;
      if (edge.def.roadType === 'dirt') ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.restore();
    }

    // 7a. Future expansion barrier gate markers on outer spurs
    for (const g of expansionGates) {
      const gp = worldToMap(g.x, g.z);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gp.mx - 3, gp.my - 3, 6, 6);
    }

    // 7b. Countrywide Rail Loop (surface/bridge solid cyan vs underground dashed)
    for (let i = 0; i < railPolyline.length - 1; i++) {
      const a = railPolyline[i];
      const b = railPolyline[i + 1];
      const pA = worldToMap(a.x, a.z);
      const pB = worldToMap(b.x, b.z);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pA.mx, pA.my);
      ctx.lineTo(pB.mx, pB.my);
      ctx.strokeStyle = a.underground ? '#38bdf8' : '#22d3ee';
      ctx.lineWidth = a.underground ? 1.8 : 2.4;
      if (a.underground) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Fog of War mask for unexplored cells
    const minCx = Math.floor(viewBounds.minX / EXPLORE_CELL_SIZE);
    const maxCx = Math.ceil(viewBounds.maxX / EXPLORE_CELL_SIZE);
    const minCz = Math.floor(viewBounds.minZ / EXPLORE_CELL_SIZE);
    const maxCz = Math.ceil(viewBounds.maxZ / EXPLORE_CELL_SIZE);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
    const cellW = EXPLORE_CELL_SIZE * scaleX;
    const cellH = EXPLORE_CELL_SIZE * scaleZ;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        if (exploredSet.has(`${cx},${cz}`)) continue;
        const p = worldToMap(cx * EXPLORE_CELL_SIZE, cz * EXPLORE_CELL_SIZE);
        ctx.fillRect(p.mx, p.my, cellW + 0.6, cellH + 0.6);
      }
    }

    // 9. WorldPlan District Names & Unexplored Reserved Labels
    ctx.font = '600 9.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const dist of WORLD_DISTRICTS) {
      if (dist.status === 'active' && zoomLevel < 1.5 && dist.id === 'storm_drains') continue;
      const c = worldToMap(dist.center.x, dist.center.z);
      const label =
        dist.status === 'reserved'
          ? 'UNEXPLORED'
          : dist.name.toUpperCase();
      ctx.fillStyle =
        dist.status === 'reserved'
          ? 'rgba(15, 23, 42, 0.85)'
          : 'rgba(15, 23, 42, 0.78)';
      const txtW = ctx.measureText(label).width + 10;
      ctx.fillRect(c.mx - txtW * 0.5, c.my - 12, txtW, 14);
      ctx.fillStyle =
        dist.status === 'reserved'
          ? '#94a3b8'
          : dist.bossColorHex ?? '#e2e8f0';
      ctx.fillText(label, c.mx, c.my - 2);
    }

    // 10. Sector Landmarks (discovered vs hidden '?')
    for (const loc of world.locations) {
      const p = worldToMap(loc.x, loc.z);
      const isSelected = loc.id === selectedLocId;

      ctx.save();
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(p.mx, p.my, 11, 0, Math.PI * 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(p.mx, p.my, loc.discovered ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = loc.discovered
        ? loc.category === 'hidden'
          ? '#c084fc'
          : '#38bdf8'
        : '#475569';
      ctx.fill();
      ctx.strokeStyle = '#060d18';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (loc.discovered) {
        ctx.font = '600 10px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(loc.name, p.mx + 8, p.my + 3);
      } else {
        ctx.font = '700 9px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText('?', p.mx, p.my + 3);
      }
      ctx.restore();
    }

    // 10a. KILLA Inc. 120F Tower Spire Marker (-42, -44)
    {
      const kp = worldToMap(-42, -44);
      ctx.save();
      ctx.translate(kp.mx, kp.my);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fillStyle = '#ff2446';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // 10a2. Interactive KILLA Data-Nodes (Cyan) & Resistance Terminals (Lime)
    if (world.nodes) {
      for (const node of world.nodes) {
        const np = worldToMap(node.x, node.z);
        const isSelNode = node.id === selectedNodeId;
        ctx.save();
        ctx.translate(np.mx, np.my);
        if (isSelNode) {
          ctx.beginPath();
          ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.beginPath();
        if (node.collected) {
          ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
          ctx.fillStyle =
            node.kind === 'resistance_terminal'
              ? 'rgba(74, 222, 128, 0.35)'
              : 'rgba(0, 240, 255, 0.35)';
          ctx.fill();
        } else {
          ctx.moveTo(0, -4.4);
          ctx.lineTo(4.4, 0);
          ctx.lineTo(0, 4.4);
          ctx.lineTo(-4.4, 0);
          ctx.closePath();
          ctx.fillStyle =
            node.kind === 'resistance_terminal' ? '#4ade80' : '#00f0ff';
          ctx.fill();
          ctx.strokeStyle = '#060d18';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 10b. Transit Stops & Hubs
    for (const stop of telemetry.transit.stops) {
      const sp = worldToMap(stop.x, stop.z);
      ctx.save();
      if (stop.kind === 'metro_station') {
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(sp.mx - 3, sp.my - 3, 6, 6);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.strokeRect(sp.mx - 3, sp.my - 3, 6, 6);
      } else if (stop.kind === 'airport' || stop.kind === 'helipad') {
        ctx.fillStyle = stop.kind === 'airport' ? '#38bdf8' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(sp.mx, sp.my, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(sp.mx, sp.my, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10b2. Ownable Houses (emerald house icon when owned, amber outline when for sale)
    for (const h of telemetry.homes.houses) {
      const hp = worldToMap(h.x, h.z);
      ctx.save();
      ctx.translate(hp.mx, hp.my);
      if (h.isActiveHome) {
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, -5.5);
      ctx.lineTo(5.2, -0.5);
      ctx.lineTo(3.8, -0.5);
      ctx.lineTo(3.8, 4.5);
      ctx.lineTo(-3.8, 4.5);
      ctx.lineTo(-3.8, -0.5);
      ctx.lineTo(-5.2, -0.5);
      ctx.closePath();
      ctx.fillStyle = h.owned ? '#10b981' : '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // 10b3. Enterable City Shops & Hold-Up Alerts
    for (const s of telemetry.shops.shops) {
      const sp = worldToMap(s.x, s.z);
      ctx.save();
      ctx.translate(sp.mx, sp.my);
      if (s.hasHoldUp) {
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
      ctx.fillStyle = s.supportsUpgrades
        ? '#38bdf8'
        : s.category === 'medmart'
          ? '#14b8a6'
          : s.category === 'cafe'
            ? '#34d399'
            : s.category === 'bistro'
              ? '#fb923c'
              : s.category === 'apparel'
                ? '#c084fc'
                : '#e2e8f0';
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.strokeStyle = '#060d18';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-3.5, -3.5, 7, 7);
      if (s.hasHoldUp || zoomLevel >= 1.55) {
        ctx.font = '600 8.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = s.hasHoldUp ? '#fca5a5' : '#e2e8f0';
        ctx.fillText(s.hasHoldUp ? `HOLD-UP · ${s.name}` : s.name, 7, 3);
      }
      ctx.restore();
    }

    // 10b4. Express Courier Destination Target
    if (telemetry.shops.courier) {
      const c = telemetry.shops.courier;
      const cp = worldToMap(c.targetX, c.targetZ);
      ctx.save();
      ctx.translate(cp.mx, cp.my);
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.font = '700 8.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`COURIER · ${c.timeRemaining}s`, 11, 3);
      ctx.restore();
    }

    // 10c. Live Buses, Trains, Jets, Helicopters, MCPD & Emergency Units
    for (const veh of telemetry.transit.liveVehicles) {
      const vp = worldToMap(veh.x, veh.z);
      ctx.save();
      ctx.translate(vp.mx, vp.my);
      if (veh.kind === 'mcpd') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.font = '700 9px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText('MCPD HQ', 8, 3);
        ctx.restore();
        continue;
      }
      if (veh.kind === 'mcfd') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.font = '700 9px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(veh.id.includes('s2') ? 'MCFD 02' : 'MCFD HQ', 8, 3);
        ctx.restore();
        continue;
      }
      if (veh.kind === 'crime') {
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#f97316';
        ctx.fill();
        ctx.font = '700 8.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('911', 9, 3);
        ctx.restore();
        continue;
      }
      if (veh.kind === 'rescue') {
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.font = '700 8.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fde68a';
        ctx.fillText('MCFD', 9, 3);
        ctx.restore();
        continue;
      }
      const mapYaw = Math.atan2(Math.cos(veh.yaw), Math.sin(veh.yaw));
      ctx.rotate(mapYaw);
      if (veh.kind === 'train') {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-6, -2.2, 12, 4.4);
      } else if (veh.kind === 'bus') {
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(-3.5, -1.8, 7, 3.6);
      } else if (veh.kind === 'police') {
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(-3.2, -1.6, 6.4, 3.2);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, -1.6, 2.2, 3.2);
      } else if (veh.kind === 'firetruck') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-4.2, -1.9, 8.4, 3.8);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(1.2, -1.5, 2, 3);
      } else if (veh.kind === 'tow_rescue') {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(-4.0, -1.8, 8.0, 3.6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-3.4, -1.3, 2.2, 2.6);
      } else if (veh.kind === 'ambulance') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-3.6, -1.7, 7.2, 3.4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-1, -1.4, 2, 2.8);
      } else {
        ctx.fillStyle = veh.kind === 'jet' ? '#f8fafc' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-3.5, -3.5);
        ctx.lineTo(-3.5, 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 10c. Canon Boss District Labels (color-coded to each hero)
    {
      const canonDistricts: { name: string; color: string; x: number; z: number }[] = [
        { name: 'ARENA QUARTER', color: '#a855f7', x: -62, z: -315 },
        { name: 'HARBOR RAIL YARDS', color: '#14b8a6', x: 145, z: -55 },
        { name: 'LOWELL DISTRICT', color: '#8b5cf6', x: -194, z: 140 },
        { name: 'MERIDIAN SKYWAY', color: '#facc15', x: 38, z: 345 },
      ];
      ctx.save();
      ctx.font = '800 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const d of canonDistricts) {
        const dp = worldToMap(d.x, d.z);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        const w = ctx.measureText(d.name).width + 10;
        ctx.fillRect(dp.mx - w * 0.5, dp.my - 25, w, 14);
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(dp.mx - w * 0.5, dp.my - 25, w, 14);
        ctx.fillStyle = d.color;
        ctx.fillText(d.name, dp.mx, dp.my - 14.5);
      }
      ctx.restore();
    }

    // 10d. THE NEST Subway Entrance (-93.6, 56)
    {
      const hp = worldToMap(-93.6, 56);
      ctx.save();
      ctx.translate(hp.mx, hp.my);
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();

      ctx.font = '800 9.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText('THE NEST', 11, 3);
      ctx.restore();
    }

    // 10d2. Mission 7 & 8 Permanent Locations: Service Annex, Campus Annex Roof, Vault ghost footprint, Arena Service Tunnel
    const mapSave = loadStorySave();
    const annexCfg = BALANCE.locations.campusAnnex;
    const showVaultFootprint = Boolean(
      mapSave?.vaultEntered || telemetry.worldPlanDebug?.undergroundOverlayVisible,
    );
    if (showVaultFootprint) {
      const vaultVol = getUndergroundVolume('ug-the-vault');
      if (vaultVol) {
        const vMin = worldToMap(vaultVol.minX, vaultVol.minZ);
        const vMax = worldToMap(vaultVol.maxX, vaultVol.maxZ);
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
        ctx.fillRect(vMin.mx, vMin.my, vMax.mx - vMin.mx, vMax.my - vMin.my);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(vMin.mx, vMin.my, vMax.mx - vMin.mx, vMax.my - vMin.my);
        ctx.setLineDash([]);
        ctx.font = '700 8.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(254, 202, 202, 0.85)';
        ctx.fillText('THE VAULT (UNDERGROUND · 400×400m)', (vMin.mx + vMax.mx) * 0.5, vMin.my + 12);
        ctx.restore();
      }
    }

    // Arena Quarter Service Tunnel dashed underground link
    const tNorth = worldToMap(-62, -286);
    const tSouth = worldToMap(-62, -166);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tNorth.mx, tNorth.my);
    ctx.lineTo(tSouth.mx, tSouth.my);
    ctx.strokeStyle = mapSave?.arenaTunnelExplored ? '#38bdf8' : 'rgba(192, 132, 252, 0.78)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 8px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = mapSave?.arenaTunnelExplored ? '#7dd3fc' : '#d8b4fe';
    ctx.fillText(
      mapSave?.arenaTunnelExplored ? 'SERVICE TUNNEL' : 'TUNNEL · UNEXPLORED',
      (tNorth.mx + tSouth.mx) * 0.5 + 5,
      (tNorth.my + tSouth.my) * 0.5,
    );
    ctx.restore();

    // Campus Annex Roof footprint & label
    const roofMin = worldToMap(annexCfg.centerX - annexCfg.width * 0.5, annexCfg.centerZ - annexCfg.depth * 0.5);
    const roofMax = worldToMap(annexCfg.centerX + annexCfg.width * 0.5, annexCfg.centerZ + annexCfg.depth * 0.5);
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(roofMin.mx, roofMin.my, roofMax.mx - roofMin.mx, roofMax.my - roofMin.my);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(roofMin.mx, roofMin.my, roofMax.mx - roofMin.mx, roofMax.my - roofMin.my);
    ctx.font = '800 8px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('ANNEX ROOF', (roofMin.mx + roofMax.mx) * 0.5, (roofMin.my + roofMax.my) * 0.5 + 3);
    ctx.restore();

    // Service Annex / THE VAULT marker at KILLA Campus loading dock (-26, -165)
    {
      const vp = worldToMap(annexCfg.dockX, annexCfg.dockZ);
      ctx.save();
      ctx.translate(vp.mx, vp.my);
      ctx.beginPath();
      ctx.arc(0, 0, act2.vaultUnlocked ? 10 : 7, 0, Math.PI * 2);
      ctx.fillStyle = act2.vaultUnlocked ? 'rgba(239, 68, 68, 0.28)' : 'rgba(245, 158, 11, 0.24)';
      ctx.fill();
      ctx.strokeStyle = act2.vaultUnlocked ? '#f87171' : '#f59e0b';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = act2.vaultUnlocked ? '#fca5a5' : '#fde68a';
      ctx.fill();

      ctx.font = '800 8.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = act2.vaultUnlocked ? '#fecaca' : '#fde68a';
      ctx.fillText(act2.vaultUnlocked ? 'SERVICE ANNEX · THE VAULT' : 'SERVICE ANNEX', 12, 3);
      ctx.restore();
    }

    // 10e. Act II Mission Leads
    for (const m of act2.act2Missions) {
      if (m.status === 'locked') continue;
      const mp = worldToMap(m.x, m.z);
      ctx.save();
      ctx.translate(mp.mx, mp.my);
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.strokeStyle = m.status === 'completed' ? '#34d399' : m.colorHex;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fillStyle = m.status === 'completed' ? '#10b981' : m.colorHex;
      ctx.fill();

      ctx.font = '700 9.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(m.title, 10, 3);
      ctx.restore();
    }

    // 10f. Flight Ring Trials
    for (const c of act2.flightChallenge.courses) {
      const fp = worldToMap(c.startX, c.startZ);
      ctx.save();
      ctx.translate(fp.mx, fp.my);
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.restore();
    }

    // 10g. KILLA Files (Collected or Revealed)
    for (const kf of act2.killaFiles) {
      if (!kf.collected && !act2.filesRevealedOnMap) continue;
      const kfp = worldToMap(kf.x, kf.z);
      ctx.save();
      ctx.translate(kfp.mx, kfp.my);
      if (kf.collected) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillRect(-2, -2, 4, 4);
      } else {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
      }
      ctx.restore();
    }

    // 10h. Active Street Event
    if (act2.activeStreetEvent) {
      const ep = worldToMap(act2.activeStreetEvent.x, act2.activeStreetEvent.z);
      ctx.save();
      ctx.translate(ep.mx, ep.my);
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.restore();
    }

    // 11. Live Player Position & Heading Arrow
    const pPos = worldToMap(telemetry.position.x, telemetry.position.z);
    // Character local +Z forward -> world (sin(facingYaw), cos(facingYaw))
    const headingAngle = Math.atan2(
      Math.cos(telemetry.facingYaw),
      Math.sin(telemetry.facingYaw),
    );
    ctx.save();
    ctx.translate(pPos.mx, pPos.my);
    ctx.rotate(headingAngle);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5.5);
    ctx.closePath();
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }, [telemetry, world, act2, selectedLocId, selectedNodeId, railPolyline, roadEdges, expansionGates, viewBounds]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const my = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    const wCoord = mapToWorldView(mx, my, viewBounds);

    let closestId: string | null = null;
    let closestKind: 'loc' | 'node' | null = null;
    let closestDist = 140 / zoomLevel;
    for (const loc of world.locations) {
      const d = Math.hypot(loc.x - wCoord.x, loc.z - wCoord.z);
      if (d < closestDist) {
        closestDist = d;
        closestId = loc.id;
        closestKind = 'loc';
      }
    }
    if (world.nodes) {
      for (const node of world.nodes) {
        const d = Math.hypot(node.x - wCoord.x, node.z - wCoord.z);
        if (d < closestDist) {
          closestDist = d;
          closestId = node.id;
          closestKind = 'node';
        }
      }
    }
    if (closestKind === 'loc' && closestId) {
      setSelectedLocId(closestId);
      setSelectedNodeId(null);
      setDirectoryTab('sites');
    } else if (closestKind === 'node' && closestId) {
      setSelectedNodeId(closestId);
      setDirectoryTab('nodes');
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Meridian City Telemetry Map"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#030712]/90 p-3 sm:p-6"
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-cyan-400/20 bg-[#0b1322] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-cyan-400/15 bg-[#060d18] px-5 py-3">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider text-white">
                MERIDIAN CITY — SECTOR TELEMETRY
              </h2>
              <p className="text-xs text-slate-400">
                Current Area:{' '}
                <span className="font-semibold text-sky-300">
                  {world.currentRegionName}
                </span>
                {world.currentDistrictName ? (
                  <span className="text-slate-200">
                    {' '}
                    · {world.currentDistrictName}
                  </span>
                ) : null}{' '}
                · Coords ({Math.round(telemetry.position.x)},{' '}
                {Math.round(telemetry.position.y)},{' '}
                {Math.round(telemetry.position.z)})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Map zoom level"
              className="inline-flex items-center overflow-hidden rounded-md border border-white/15 bg-slate-800"
            >
              {ZOOM_OPTIONS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoomLevel(z)}
                  className={`px-2 py-1.5 font-mono-tabular text-xs font-semibold transition-colors ${
                    zoomLevel === z
                      ? 'bg-sky-500/30 text-sky-200'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {z}x
                </button>
              ))}
            </div>

            {onSetNightModeOverride && (
              <div
                role="group"
                aria-label="Night mode"
                className="inline-flex items-center overflow-hidden rounded-md border border-white/15 bg-slate-800"
              >
                <span className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                  <Moon className="h-3.5 w-3.5 text-indigo-300" />
                </span>
                {(
                  [
                    { value: 'auto', label: 'Auto' },
                    { value: 'normal', label: 'Night' },
                    { value: 'blackout', label: 'Dark' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetNightModeOverride(opt.value)}
                    className={`border-l border-white/10 px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      world.nightModeOverride === opt.value
                        ? 'bg-indigo-500/35 text-indigo-100'
                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {onSetWeatherOverride && (
              <div
                role="group"
                aria-label="Weather mode"
                className="inline-flex items-center overflow-hidden rounded-md border border-white/15 bg-slate-800"
              >
                <span className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                  {telemetry.destruction.activeWeather === 'hurricane' ? (
                    <CloudLightning className="h-3.5 w-3.5 text-sky-300" />
                  ) : telemetry.destruction.activeWeather === 'foggy' ? (
                    <CloudFog className="h-3.5 w-3.5 text-slate-300" />
                  ) : (
                    <CloudRain className="h-3.5 w-3.5 text-sky-300" />
                  )}
                </span>
                {(
                  [
                    { value: 'auto', label: 'Auto' },
                    { value: 'clear', label: 'Clear' },
                    { value: 'foggy', label: 'Fog' },
                    { value: 'rain', label: 'Rain' },
                    { value: 'hurricane', label: 'Storm' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetWeatherOverride(opt.value)}
                    className={`border-l border-white/10 px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      telemetry.destruction.weatherOverride === opt.value
                        ? 'bg-cyan-500/30 text-cyan-100'
                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onAdvanceTime}
              title="Advance time of day by 3 hours to test lighting"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              <span>{world.timeOfDayLabel} (+3h)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
              <span>Close (M)</span>
            </button>
          </div>
        </div>

        {/* Body: Map Canvas (Left) + Region & Fast Travel Directory (Right) */}
        <div className="touch-pan-y flex flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row lg:overflow-hidden">
          {/* Interactive Map Canvas */}
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-white/10 bg-slate-950 p-2">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              onClick={handleCanvasClick}
              className="aspect-square max-h-[68vh] w-full max-w-[680px] cursor-crosshair rounded border border-white/10"
            />
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" />
                Player Vector
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[#ff2446]" />
                KILLA Tower 120F
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rotate-45 bg-[#00f0ff]" />
                KILLA Data-Node
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rotate-45 bg-[#4ade80]" />
                Resistance Terminal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
                Mapped Sector Site
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 bg-cyan-400" />
                Maglev Loop
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Safehouse
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-emerald-400 bg-emerald-500/40" />
                THE NEST
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-yellow-400" />
                Flight Trial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 bg-orange-500 ring-1 ring-sky-400" />
                KILLA File
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 border border-sky-200 bg-sky-600" />
                MCPD HQ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 border border-amber-200 bg-red-700" />
                MCFD Stations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-orange-400 bg-yellow-400" />
                MCFD Rescue
              </span>
            </div>
          </div>

          {/* Right Panel: Progress, Safehouses, Selected Site + Directory / Data-Nodes */}
          <div className="touch-pan-y flex w-full shrink-0 flex-col gap-3 lg:w-88 lg:overflow-y-auto">
            {/* Meridian Telemetry Stats & Credits */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Sector Sites</span>
                </div>
                <div className="mt-1 font-mono-tabular text-lg font-bold text-white">
                  {world.discoveredCount} / {world.totalLocations}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Nodes &amp; Credits</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span className="font-mono-tabular text-sm font-bold text-white">
                    {world.shardsCollected}/{world.totalShards}
                  </span>
                  <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                    ${telemetry.homes.credits.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-white/10 pt-1 text-[10px]">
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-orange-300">
                    <Flame className="h-3 w-3 text-orange-400" />
                    {act2.embers} Kindling
                  </span>
                  <span className="font-mono-tabular text-cyan-300">
                    Files {act2.filesCollectedCount}/{act2.totalKillaFiles}
                  </span>
                </div>
              </div>
            </div>

            {/* Safehouses / Residences */}
            <div className="flex flex-col overflow-hidden rounded-lg border border-white/10 bg-slate-950/90">
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-xs font-semibold text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Safehouses ({telemetry.homes.ownedCount}/{telemetry.homes.totalHouses})</span>
                </span>
                <span className="text-[10px] text-slate-400">
                  {isMissionActive ? 'Locked mid-mission' : 'Approach door · Press E'}
                </span>
              </div>
              {onFastTravelNest && (
                <div className="border-b border-white/10 bg-emerald-950/25 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-emerald-200">THE NEST</span>
                        {act2.nest && (
                          <span className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono-tabular text-[9px] text-amber-200 uppercase">
                            {act2.nest.clockText} · {act2.nest.phase}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {telemetry.mission.mode === 'hales_hideout' && act2.nest
                          ? `Inside · ${act2.nest.activeSpace}`
                          : 'Primary base · Abandoned subway station'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isMissionActive}
                      onClick={() => {
                        onFastTravelNest();
                        onClose();
                      }}
                      className={`shrink-0 rounded px-2.5 py-1 text-[10px] font-bold transition-colors ${
                        isMissionActive
                          ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      Fast Travel
                    </button>
                  </div>

                  {/* Small THE NEST interior schematic map */}
                  {act2.nest && (
                    <div className="mt-2 rounded border border-emerald-400/20 bg-[#050b12] p-1.5">
                      <svg viewBox="-41 -20 82 44" className="h-24 w-full" aria-label="THE NEST Interior Map">
                        {/* Crew Quarters */}
                        <rect x="-39" y="-12" width="21" height="33.5" fill="#172030" stroke="#475569" strokeWidth="0.4" />
                        <text x="-24" y="-8.5" fill="#94a3b8" fontSize="2.2" textAnchor="middle">CREW</text>
                        {(['drake', 'emily', 'kai', 'brian', 'mark'] as const).map((hId, idx) => {
                          const st = act2.nest!.crewStatuses[hId];
                          const fill = st === 'spared' ? '#fbbf24' : st === 'absorbed' ? '#991b1b' : '#334155';
                          return (
                            <rect
                              key={hId}
                              x="-38"
                              y={-10 + idx * 6}
                              width="8.5"
                              height="5"
                              fill={fill}
                              opacity="0.7"
                              stroke="#e2e8f0"
                              strokeWidth="0.25"
                            />
                          );
                        })}
                        {/* Platform & Lab */}
                        <rect x="-18" y="-11" width="36" height="24.5" fill="#1f2937" stroke="#f59e0b" strokeWidth="0.45" />
                        <text x="0" y="1" fill="#fde68a" fontSize="2.8" fontWeight="bold" textAnchor="middle">PLATFORM</text>
                        <text x="-10" y="-3" fill="#38bdf8" fontSize="2.2" textAnchor="middle">LAB</text>
                        {/* Ticket Hall */}
                        <rect x="-24" y="13.5" width="34" height="8" fill="#1e2a24" stroke="#34d399" strokeWidth="0.4" />
                        <text x="-7" y="18.3" fill="#6ee7b7" fontSize="2.3" textAnchor="middle">TICKET HALL · SHELTER</text>
                        {/* Training Ground */}
                        <rect x="18" y="-9" width="20" height="18" fill="#231c24" stroke="#fb923c" strokeWidth="0.4" />
                        <text x="28" y="0.5" fill="#fdba74" fontSize="2.3" textAnchor="middle">TRAINING</text>
                        {/* Memory Wall */}
                        <rect x="18" y="-18.5" width="10.5" height="9.5" fill="#1a1f2c" stroke="#94a3b8" strokeWidth="0.4" />
                        <text x="23.2" y="-13" fill="#cbd5e1" fontSize="1.9" textAnchor="middle">MEM {act2.nest.memoryWallCount}/{act2.nest.memoryWallCapacity}</text>
                        {/* Player dot when inside */}
                        {telemetry.mission.mode === 'hales_hideout' && (
                          <circle cx={act2.nest.playerX} cy={act2.nest.playerZ} r="1.4" fill="#f97316" stroke="#ffffff" strokeWidth="0.45" />
                        )}
                      </svg>
                    </div>
                  )}
                </div>
              )}
              <div className="touch-pan-y max-h-40 divide-y divide-white/5 overflow-y-auto">
                {telemetry.homes.houses.map((house) => (
                  <div
                    key={house.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-white">
                        {house.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {house.district} ·{' '}
                        {house.owned
                          ? house.isActiveHome
                            ? 'Primary Home'
                            : 'Owned'
                          : `$${house.price.toLocaleString('en-US')}`}
                      </div>
                    </div>
                    {house.owned ? (
                      <div className="flex shrink-0 items-center gap-1">
                        {!house.isActiveHome && (
                          <button
                            type="button"
                            onClick={() => onSetActiveHome(house.id)}
                            className="rounded border border-white/15 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                          >
                            Set Home
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isMissionActive}
                          onClick={() => onFastTravelHouse(house.id)}
                          className={`rounded px-2 py-1 text-[10px] font-semibold ${
                            isMissionActive
                              ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                          }`}
                        >
                          Go Home
                        </button>
                      </div>
                    ) : (
                      <span className="shrink-0 font-mono-tabular text-[10px] font-semibold text-amber-300">
                        For Sale
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Active Region Summary */}
            <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                {currentRegionDef.subtitle}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {currentRegionDef.description}
              </p>
              <div className="mt-2 text-[11px] text-slate-400">
                Streamed Regions:{' '}
                <span className="font-mono-tabular text-slate-200">
                  {world.loadedRegions.join(', ')}
                </span>
              </div>
            </div>

            {/* Selected Location Inspector & Optional Fast Travel */}
            {selectedLocation && selectedDef && (
              <div className="rounded-lg border border-sky-500/35 bg-slate-950 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    {selectedLocation.discovered
                      ? selectedLocation.name
                      : 'Unexplored Landmark'}
                  </h3>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      selectedLocation.discovered
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {selectedLocation.discovered ? 'Discovered' : 'Locked'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  {selectedLocation.discovered
                    ? selectedDef.description
                    : 'Explore this area in the open world to reveal details and unlock Fast Travel.'}
                </p>
                {selectedLocation.discovered && (
                  <button
                    type="button"
                    disabled={isMissionActive}
                    onClick={() => onFastTravel(selectedLocation.id)}
                    className={`mt-3 flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      isMissionActive
                        ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                        : 'bg-sky-600 text-white hover:bg-sky-500'
                    }`}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>
                      {isMissionActive
                        ? 'Fast Travel disabled mid-mission'
                        : 'Fast Travel (Optional)'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Sector Directory, Data-Nodes & Flight Trials */}
            <div className="flex flex-1 flex-col overflow-hidden rounded-lg border border-white/10 bg-slate-950/90">
              <div className="grid grid-cols-3 border-b border-white/10 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDirectoryTab('sites')}
                  className={`border-r border-white/10 px-2 py-2 transition-colors ${
                    directoryTab === 'sites'
                      ? 'bg-cyan-500/15 text-cyan-200'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  Sectors ({world.locations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryTab('nodes')}
                  className={`border-r border-white/10 px-2 py-2 transition-colors ${
                    directoryTab === 'nodes'
                      ? 'bg-cyan-500/15 text-cyan-200'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  Nodes ({world.shardsCollected}/{world.totalShards})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryTab('trials')}
                  className={`px-2 py-2 transition-colors ${
                    directoryTab === 'trials'
                      ? 'bg-amber-500/15 text-amber-200'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  Trials &amp; Files
                </button>
              </div>

              {directoryTab === 'sites' ? (
                <div className="touch-pan-y max-h-56 divide-y divide-white/5 overflow-y-auto">
                  {world.locations.map((loc) => {
                    const reg = REGION_DEFINITIONS.find(
                      (r) => r.id === loc.regionId,
                    );
                    const active = loc.id === selectedLocId;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => {
                          setSelectedLocId(loc.id);
                          setSelectedNodeId(null);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'bg-cyan-500/15 text-white'
                            : 'text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate font-medium">
                            {loc.discovered ? loc.name : 'Unmapped Signal'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {reg?.name}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 font-mono-tabular text-[10px] ${
                            loc.discovered ? 'text-cyan-300' : 'text-slate-500'
                          }`}
                        >
                          {loc.discovered ? 'Synced' : '?'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="touch-pan-y max-h-56 divide-y divide-white/5 overflow-y-auto">
                  {directoryTab === 'nodes' ? (
                    (world.nodes ?? []).map((node) => {
                      const reg = REGION_DEFINITIONS.find(
                        (r) => r.id === node.regionId,
                      );
                      const active = node.id === selectedNodeId;
                      const isTerminal = node.kind === 'resistance_terminal';
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`block w-full px-3 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-cyan-500/15 text-white'
                              : 'text-slate-300 hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-white">
                              {node.name}
                            </span>
                            <span
                              className={`shrink-0 font-mono-tabular text-[10px] font-semibold ${
                                node.collected
                                  ? 'text-emerald-400'
                                  : isTerminal
                                    ? 'text-lime-300'
                                    : 'text-cyan-300'
                              }`}
                            >
                              {node.collected
                                ? 'DECRYPTED'
                                : isTerminal
                                  ? 'RESISTANCE'
                                  : 'KILLA NODE'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {reg?.name}
                            {!node.collected && node.requiresNote
                              ? ` · ${node.requiresNote}`
                              : ''}
                          </div>
                          {node.collected && (
                            <p className="mt-1 text-[11px] leading-snug text-cyan-200/90">
                              {node.intelNote}
                            </p>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <div className="space-y-2 p-2.5 text-xs">
                      <div className="flex items-center justify-between rounded border border-cyan-400/25 bg-cyan-950/20 px-2.5 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-200">
                          <FileText className="h-3.5 w-3.5 text-cyan-300" />
                          <span>
                            KILLA Files ({act2.filesCollectedCount}/{act2.totalKillaFiles})
                          </span>
                        </div>
                        {onToggleRevealFiles && (
                          <button
                            type="button"
                            onClick={() => onToggleRevealFiles(!act2.filesRevealedOnMap)}
                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                              act2.filesRevealedOnMap
                                ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                                : 'border-white/15 bg-slate-900 text-slate-300 hover:border-cyan-400/50'
                            }`}
                          >
                            {act2.filesRevealedOnMap ? 'Pins Shown' : 'Reveal Pins'}
                          </button>
                        )}
                      </div>

                      {act2.flightChallenge.courses.map((course) => (
                        <div
                          key={course.id}
                          className="flex items-center justify-between gap-2 rounded border border-white/10 bg-slate-900/75 px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-semibold text-white">
                              <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                              <span className="truncate">{course.title}</span>
                            </div>
                            <div className="mt-0.5 font-mono-tabular text-[10px] text-slate-400">
                              {course.district} ·{' '}
                              {course.bestMs !== null
                                ? `Best ${(course.bestMs / 1000).toFixed(2)}s (${course.medal.toUpperCase()})`
                                : 'No time recorded'}
                            </div>
                          </div>
                          {onStartFlightChallenge && (
                            <button
                              type="button"
                              onClick={() => {
                                onStartFlightChallenge(course.id);
                                onClose();
                              }}
                              className="shrink-0 rounded bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-amber-500"
                            >
                              Launch
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
