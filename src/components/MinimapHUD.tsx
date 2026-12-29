import { Compass } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { getRailMapPolyline } from '../game/transit/RailNetwork';
import { PlayerTelemetry } from '../game/types';
import { getFutureExpansionGates, PHONIX_ROAD_GRAPH } from '../game/world/RoadGraph';
import { WORLD_DISTRICTS } from '../game/world/WorldPlan';
import { REGION_DEFINITIONS } from '../game/world/WorldRegions';

interface MinimapHUDProps {
  telemetry: PlayerTelemetry;
  onOpenMap: () => void;
}

const SIZE = 116;
const HALF = SIZE * 0.5;
const VIEW_RADIUS_METERS = 210;
const SCALE = HALF / VIEW_RADIUS_METERS;

export function MinimapHUD({ telemetry, onOpenMap }: MinimapHUDProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const railPolyline = useMemo(() => getRailMapPolyline(), []);
  const roadEdges = useMemo(() => PHONIX_ROAD_GRAPH.getEdges(), []);
  const expansionGates = useMemo(() => getFutureExpansionGates(), []);
  const regionDef = useMemo(
    () =>
      REGION_DEFINITIONS.find((r) => r.id === telemetry.world.currentRegionId) ??
      REGION_DEFINITIONS[0],
    [telemetry.world.currentRegionId],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const px = telemetry.position.x;
    const pz = telemetry.position.z;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = '#060d18';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Subtle regional tint & concentric Meridian sector radar rings
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = regionDef.mapColor;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.restore();

    ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(HALF, HALF, HALF * 0.45, 0, Math.PI * 2);
    ctx.arc(HALF, HALF, HALF * 0.86, 0, Math.PI * 2);
    ctx.moveTo(HALF, 4);
    ctx.lineTo(HALF, SIZE - 4);
    ctx.moveTo(4, HALF);
    ctx.lineTo(SIZE - 4, HALF);
    ctx.stroke();

    const toMini = (wx: number, wz: number) => ({
      mx: HALF + (wx - px) * SCALE,
      my: HALF + (wz - pz) * SCALE,
    });

    // Nearby WorldPlan district polygons (reserved plots darkened as unexplored)
    for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
      const dist = WORLD_DISTRICTS[i];
      const poly = dist.polygon;
      if (poly.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      for (let k = 0; k < poly.length; k++) {
        const m = toMini(poly[k].x, poly[k].z);
        if (k === 0) ctx.moveTo(m.mx, m.my);
        else ctx.lineTo(m.mx, m.my);
      }
      ctx.closePath();
      ctx.globalAlpha = dist.status === 'reserved' ? 0.42 : 0.16;
      ctx.fillStyle = dist.status === 'reserved' ? '#020617' : dist.palette.mapHex;
      ctx.fill();
      ctx.globalAlpha = dist.status === 'reserved' ? 0.55 : 0.35;
      ctx.strokeStyle =
        dist.status === 'reserved'
          ? 'rgba(245, 158, 11, 0.55)'
          : dist.bossColorHex ?? 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 0.8;
      if (dist.status === 'reserved') ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.restore();
    }

    // Nearby city building silhouettes underneath roads
    const nearbyBuildings = telemetry.act2.nearbyBuildings;
    if (nearbyBuildings.length > 0) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 0.7;
      for (let i = 0; i < nearbyBuildings.length; i++) {
        const b = nearbyBuildings[i];
        const tl = toMini(b.minX, b.minZ);
        const w = Math.max(1.5, (b.maxX - b.minX) * SCALE);
        const h = Math.max(1.5, (b.maxZ - b.minZ) * SCALE);
        ctx.fillRect(tl.mx, tl.my, w, h);
        ctx.strokeRect(tl.mx, tl.my, w, h);
      }
    }

    // Nearby roads (Skyway, Avenues, Service links)
    const cullRange = VIEW_RADIUS_METERS + 120;
    for (let i = 0; i < roadEdges.length; i++) {
      const edge = roadEdges[i];
      const pts = edge.points;
      if (pts.length < 2) continue;
      const mid = pts[Math.floor(pts.length * 0.5)];
      if (Math.abs(mid.x - px) > cullRange + edge.totalLength * 0.5) continue;
      if (Math.abs(mid.z - pz) > cullRange + edge.totalLength * 0.5) continue;

      ctx.beginPath();
      for (let k = 0; k < pts.length; k++) {
        const m = toMini(pts[k].x, pts[k].z);
        if (k === 0) ctx.moveTo(m.mx, m.my);
        else ctx.lineTo(m.mx, m.my);
      }
      ctx.strokeStyle = edge.def.skywayLink
        ? 'rgba(250, 204, 21, 0.9)'
        : edge.def.roadType === 'highway'
          ? 'rgba(226, 232, 240, 0.85)'
          : edge.def.roadType === 'dirt'
            ? 'rgba(180, 128, 62, 0.55)'
            : 'rgba(148, 163, 184, 0.52)';
      ctx.lineWidth = edge.def.skywayLink || edge.def.roadType === 'highway' ? 2.4 : 1.3;
      ctx.stroke();
    }

    // Future expansion barrier gates
    for (let i = 0; i < expansionGates.length; i++) {
      const g = expansionGates[i];
      if (Math.abs(g.x - px) > cullRange || Math.abs(g.z - pz) > cullRange) continue;
      const gm = toMini(g.x, g.z);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gm.mx - 2.5, gm.my - 2.5, 5, 5);
    }

    // Nearby Maglev rail line
    for (let i = 0; i < railPolyline.length - 1; i++) {
      const a = railPolyline[i];
      const b = railPolyline[i + 1];
      if (
        Math.abs(a.x - px) > cullRange &&
        Math.abs(b.x - px) > cullRange &&
        Math.abs(a.z - pz) > cullRange &&
        Math.abs(b.z - pz) > cullRange
      ) {
        continue;
      }
      const pA = toMini(a.x, a.z);
      const pB = toMini(b.x, b.z);
      ctx.beginPath();
      ctx.moveTo(pA.mx, pA.my);
      ctx.lineTo(pB.mx, pB.my);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // KILLA Tower 120F orientation diamond (-42, -44)
    if (Math.abs(-42 - px) <= cullRange && Math.abs(-44 - pz) <= cullRange) {
      const km = toMini(-42, -44);
      ctx.save();
      ctx.translate(km.mx, km.my);
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 4.5);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fillStyle = '#ff2446';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }

    // THE NEST Subway Entrance (-93.6, 56)
    if (Math.abs(-93.6 - px) <= cullRange && Math.abs(56 - pz) <= cullRange) {
      const hm = toMini(-93.6, 56);
      ctx.beginPath();
      ctx.arc(hm.mx, hm.my, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Act II Mission Beacons
    for (const m of telemetry.act2.act2Missions) {
      if (m.status === 'locked') continue;
      if (Math.abs(m.x - px) > cullRange || Math.abs(m.z - pz) > cullRange) {
        continue;
      }
      const bm = toMini(m.x, m.z);
      ctx.beginPath();
      ctx.arc(bm.mx, bm.my, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = m.status === 'completed' ? '#22c55e' : m.colorHex;
      ctx.fill();
      ctx.strokeStyle = '#060d18';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Sector Landmarks
    for (const loc of telemetry.world.locations) {
      if (Math.abs(loc.x - px) > cullRange || Math.abs(loc.z - pz) > cullRange) {
        continue;
      }
      const m = toMini(loc.x, loc.z);
      ctx.beginPath();
      ctx.arc(m.mx, m.my, loc.discovered ? 3.0 : 2.1, 0, Math.PI * 2);
      ctx.fillStyle = loc.discovered ? '#38bdf8' : '#64748b';
      ctx.fill();
    }

    // Active un-synced KILLA Data-Nodes & Resistance Terminals
    if (telemetry.world.nodes) {
      for (const node of telemetry.world.nodes) {
        if (node.collected) continue;
        if (Math.abs(node.x - px) > cullRange || Math.abs(node.z - pz) > cullRange) {
          continue;
        }
        const nm = toMini(node.x, node.z);
        ctx.save();
        ctx.translate(nm.mx, nm.my);
        ctx.beginPath();
        ctx.moveTo(0, -3.2);
        ctx.lineTo(3.2, 0);
        ctx.lineTo(0, 3.2);
        ctx.lineTo(-3.2, 0);
        ctx.closePath();
        ctx.fillStyle = node.kind === 'resistance_terminal' ? '#4ade80' : '#00f0ff';
        ctx.fill();
        ctx.restore();
      }
    }

    // Revealed uncollected KILLA Files
    if (telemetry.act2.filesRevealedOnMap) {
      for (const f of telemetry.act2.killaFiles) {
        if (f.collected) continue;
        if (Math.abs(f.x - px) > cullRange || Math.abs(f.z - pz) > cullRange) {
          continue;
        }
        const fm = toMini(f.x, f.z);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(fm.mx - 2, fm.my - 2, 4, 4);
      }
    }

    // Active Street Event Pulse
    if (telemetry.act2.activeStreetEvent) {
      const ev = telemetry.act2.activeStreetEvent;
      if (Math.abs(ev.x - px) <= cullRange && Math.abs(ev.z - pz) <= cullRange) {
        const em = toMini(ev.x, ev.z);
        ctx.beginPath();
        ctx.arc(em.mx, em.my, 4.8, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(em.mx, em.my, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#f97316';
        ctx.fill();
      }
    }

    // Active Flight Challenge Next Ring Target
    if (telemetry.act2.flightChallenge.nextRingPos) {
      const rp = telemetry.act2.flightChallenge.nextRingPos;
      if (Math.abs(rp.x - px) <= cullRange && Math.abs(rp.z - pz) <= cullRange) {
        const rm = toMini(rp.x, rp.z);
        ctx.beginPath();
        ctx.arc(rm.mx, rm.my, 4.4, 0, Math.PI * 2);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Safehouses / Residences
    for (const h of telemetry.homes.houses) {
      if (Math.abs(h.x - px) > cullRange || Math.abs(h.z - pz) > cullRange) {
        continue;
      }
      const m = toMini(h.x, h.z);
      ctx.fillStyle = h.owned ? '#10b981' : '#f59e0b';
      ctx.fillRect(m.mx - 2.4, m.my - 2.4, 4.8, 4.8);
    }

    // Enterable City Shops & Hold-Up Alerts
    for (const s of telemetry.shops.shops) {
      if (Math.abs(s.x - px) > cullRange || Math.abs(s.z - pz) > cullRange) {
        continue;
      }
      const sm = toMini(s.x, s.z);
      if (s.hasHoldUp) {
        ctx.beginPath();
        ctx.arc(sm.mx, sm.my, 5.2, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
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
                : '#cbd5e1';
      ctx.fillRect(sm.mx - 2.2, sm.my - 2.2, 4.4, 4.4);
    }

    // Express Courier Destination Beacon
    if (telemetry.shops.courier) {
      const c = telemetry.shops.courier;
      if (
        Math.abs(c.targetX - px) <= cullRange &&
        Math.abs(c.targetZ - pz) <= cullRange
      ) {
        const cm = toMini(c.targetX, c.targetZ);
        ctx.beginPath();
        ctx.arc(cm.mx, cm.my, 5.4, 0, Math.PI * 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cm.mx, cm.my, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
      }
    }

    // Live transit, MCPD HQ, active 911 crimes & emergency units
    for (const veh of telemetry.transit.liveVehicles) {
      if (Math.abs(veh.x - px) > cullRange || Math.abs(veh.z - pz) > cullRange) {
        continue;
      }
      const m = toMini(veh.x, veh.z);
      if (veh.kind === 'mcpd') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(m.mx - 3.6, m.my - 3.6, 7.2, 7.2);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.strokeRect(m.mx - 3.6, m.my - 3.6, 7.2, 7.2);
        continue;
      }
      if (veh.kind === 'mcfd') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(m.mx - 3.6, m.my - 3.6, 7.2, 7.2);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1;
        ctx.strokeRect(m.mx - 3.6, m.my - 3.6, 7.2, 7.2);
        continue;
      }
      if (veh.kind === 'crime') {
        ctx.beginPath();
        ctx.arc(m.mx, m.my, 4.4, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(m.mx, m.my, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = '#f97316';
        ctx.fill();
        continue;
      }
      if (veh.kind === 'rescue') {
        ctx.beginPath();
        ctx.arc(m.mx, m.my, 4.4, 0, Math.PI * 2);
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(m.mx, m.my, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        continue;
      }
      ctx.fillStyle =
        veh.kind === 'police'
          ? '#60a5fa'
          : veh.kind === 'firetruck'
            ? '#f87171'
            : veh.kind === 'tow_rescue'
              ? '#fb923c'
              : '#38bdf8';
      ctx.fillRect(m.mx - 2, m.my - 2, 4, 4);
    }

    // Player heading chevron at radar origin
    const headingAngle = Math.atan2(
      Math.cos(telemetry.facingYaw),
      Math.sin(telemetry.facingYaw),
    );
    ctx.save();
    ctx.translate(HALF, HALF);
    ctx.rotate(headingAngle);
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#060d18';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }, [telemetry, railPolyline, roadEdges, expansionGates, regionDef]);

  return (
    <button
      type="button"
      onClick={(e) => {
        onOpenMap();
        e.currentTarget.blur();
      }}
      title="Open Meridian City Telemetry Map (M)"
      aria-label="Open Meridian City Telemetry Map"
      className="pointer-events-auto group relative hidden h-[102px] w-[102px] overflow-hidden rounded-lg border border-cyan-400/25 bg-[#060d18]/90 shadow-lg transition-colors hover:border-cyan-400/70 sm:block md:h-[116px] md:w-[116px]"
    >
      <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block h-full w-full" />
      <div className="pointer-events-none absolute top-1 left-1 flex items-center gap-0.5 rounded border border-cyan-400/20 bg-[#060d18]/85 px-1 py-0.5 text-[9px] font-bold tracking-wider text-cyan-200">
        <Compass className="h-2.5 w-2.5 text-cyan-400" />
        <span>N</span>
      </div>
      <div className="pointer-events-none absolute right-0 bottom-0 left-0 truncate border-t border-cyan-400/15 bg-[#060d18]/88 px-1.5 py-0.5 text-center text-[9px] font-semibold text-slate-100">
        {telemetry.world.currentRegionName}
      </div>
    </button>
  );
}
