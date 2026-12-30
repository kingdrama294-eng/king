import { BALANCE } from '../config/BalanceConfig';
import { CITY_MISSION_MARKERS } from '../mission/CityMissionMarkers';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ACT2_MISSION_DEFS } from './Act2CityLandmarks';
import { HIDEOUT_POS } from './CitySkylineAdditions';
import { SKYWAY_BRIDGE_CENTER_POS } from './MeridianSkywayBuilder';
import { FLIGHT_CHALLENGE_DEFS, KILLA_FILE_DEFS } from './OpenWorldActivities';
import { validateRoadGraph } from './RoadGraph';
import { UndergroundValidationReport, validateUndergroundLayer } from './UndergroundPlan';
import { UnderwaterValidationReport, validateWaterAndUnderwaterLayer } from './WaterPlan';
import { getWorldDistrictAt, WORLD_MASTER_BOUNDS } from './WorldPlan';

export interface WorldValidationReport {
  timestamp: string;
  roadNodes: number;
  roadEdges: number;
  connectedComponents: number;
  disconnectedEdges: number;
  deadEnds: number;
  overlappingRoadPairs: number;
  futureExpansionGates: number;
  anchorsChecked: number;
  anchorsOutsideActive: string[];
  anchorsMissingGround: string[];
  mission6BBridgeReady: boolean;
  mission7AnnexReady: boolean;
  mission8SkyReady: boolean;
  underground: UndergroundValidationReport;
  underwater: UnderwaterValidationReport;
  totalColliders: number;
  buildingsInRoads: number;
  issues: string[];
}

function isInMasterBounds(x: number, z: number): boolean {
  return (
    x >= WORLD_MASTER_BOUNDS.minX &&
    x <= WORLD_MASTER_BOUNDS.maxX &&
    z >= WORLD_MASTER_BOUNDS.minZ &&
    z <= WORLD_MASTER_BOUNDS.maxZ
  );
}

/**
 * Validates world structural integrity:
 * - Road graph connectivity, dead ends, overlapping pairs, and expansion gates
 * - All canonical mission markers, Act II anchors (Missions 3–6A), KILLA files,
 *   flight challenge rings, THE NEST, Service Annex, Campus Annex Roof, and Founders Square landing
 * - Underground layer volume separation & surface entrance links
 * - Mission 6B Skyway Bridge, Mission 7 Annex/Roof, and Mission 8 stratosphere readiness
 */
export function runWorldValidator(collisionWorld?: CollisionWorld): WorldValidationReport {
  const roadReport = validateRoadGraph();
  const underground = validateUndergroundLayer();
  const underwater = validateWaterAndUnderwaterLayer();
  const issues: string[] = [];

  if (roadReport.disconnectedEdges.length > 0) {
    issues.push(`Disconnected road edges: ${roadReport.disconnectedEdges.join(', ')}`);
  }
  if (roadReport.deadEnds.length > 0) {
    issues.push(
      `Unmarked dead-end nodes (${roadReport.deadEnds.length}): ${roadReport.deadEnds
        .slice(0, 6)
        .map((d) => d.id)
        .join(', ')}`,
    );
  }
  if (roadReport.overlappingPairs.length > 0) {
    issues.push(`Overlapping road edge pairs: ${roadReport.overlappingPairs.length}`);
  }
  if (roadReport.connectedComponents > 1) {
    issues.push(`Road graph split into ${roadReport.connectedComponents} disconnected islands`);
  }
  for (const ugIssue of underground.issues) {
    issues.push(ugIssue);
  }
  for (const uwIssue of underwater.issues) {
    issues.push(uwIssue);
  }

  const anchors: { label: string; x: number; y: number; z: number; airborne?: boolean }[] = [];

  // Core missions 1–2 & THE NEST
  for (const m of CITY_MISSION_MARKERS) {
    anchors.push({ label: `Marker:${m.id}`, x: m.x, y: m.y, z: m.z });
  }
  anchors.push({
    label: 'TheNest:Entrance',
    x: HIDEOUT_POS.x + 4.4,
    y: HIDEOUT_POS.y,
    z: HIDEOUT_POS.z,
  });

  // Mission 7 & 8 permanent locations
  const ca = BALANCE.locations.campusAnnex;
  const fs = BALANCE.locations.foundersSquareLanding;
  anchors.push({ label: 'Mission7:ServiceAnnexDock', x: ca.dockX, y: ca.dockY, z: ca.dockZ });
  anchors.push({ label: 'Mission7:CampusAnnexRoof', x: ca.centerX, y: ca.roofY, z: ca.centerZ, airborne: true });
  anchors.push({ label: 'Mission8:FoundersLanding', x: fs.x, y: fs.y, z: fs.z });

  // Act II Missions 3–6A
  for (const m of ACT2_MISSION_DEFS) {
    anchors.push({ label: `Act2:${m.id}`, x: m.x, y: m.y, z: m.z });
  }

  // KILLA Files
  for (const kf of KILLA_FILE_DEFS) {
    anchors.push({ label: `File:${kf.id}`, x: kf.x, y: kf.y, z: kf.z });
  }

  // Flight Challenges (first ring)
  for (const fc of FLIGHT_CHALLENGE_DEFS) {
    if (fc.rings.length > 0) {
      const r0 = fc.rings[0];
      anchors.push({
        label: `Flight:${fc.id}:start`,
        x: r0.x,
        y: r0.y,
        z: r0.z,
        airborne: true,
      });
    }
  }

  // Mission 6B Skyway Bridge center
  anchors.push({
    label: 'Mission6B:SkywayBridge',
    x: SKYWAY_BRIDGE_CENTER_POS.x,
    y: SKYWAY_BRIDGE_CENTER_POS.y,
    z: SKYWAY_BRIDGE_CENTER_POS.z,
    airborne: true,
  });

  // Mission 8A/8B Drift Island, Barge Graveyard & Harbor Patrol Station
  const di = BALANCE.bay.driftIsland;
  const bg = BALANCE.bay.bargeGraveyard;
  const ps = BALANCE.bay.patrolStation;
  anchors.push({ label: 'Bay:HarborPatrolStation', x: ps.centerX, y: ps.padY, z: ps.centerZ });
  anchors.push({ label: 'Bay:BargeGraveyard', x: bg.centerX, y: BALANCE.bay.waterSurfaceY, z: bg.centerZ, airborne: true });
  anchors.push({ label: 'Bay:DriftIsland', x: di.centerX, y: di.deckY, z: di.centerZ, airborne: true });
  for (const [placeKey, place] of Object.entries(di.places)) {
    anchors.push({
      label: `Drift:${placeKey}`,
      x: place.x,
      y: place.y,
      z: place.z,
      airborne: true,
    });
  }
  for (const ds of di.diveSites) {
    anchors.push({
      label: `Dive:${ds.id}`,
      x: ds.x,
      y: ds.y,
      z: ds.z,
      airborne: true,
    });
  }

  const anchorsOutsideActive: string[] = [];
  const anchorsMissingGround: string[] = [];

  for (const a of anchors) {
    if (!isInMasterBounds(a.x, a.z)) {
      anchorsOutsideActive.push(`${a.label} (out of bounds)`);
      issues.push(`${a.label} lies outside master world bounds`);
      continue;
    }
    const dist = getWorldDistrictAt(a.x, a.z);
    if (dist.status !== 'active') {
      anchorsOutsideActive.push(`${a.label} (in reserved ${dist.id})`);
      issues.push(`${a.label} lies inside reserved district ${dist.id}`);
    }
    if (collisionWorld && !a.airborne) {
      const gy = collisionWorld.findGroundHeight(a.x, a.z, 0.5, a.y + 4.5);
      if (!Number.isFinite(gy) || gy < -10) {
        anchorsMissingGround.push(a.label);
        issues.push(`${a.label} missing ground collider below (${a.x}, ${a.z})`);
      }
    }
  }

  // Verify Mission 6B Skyway Bridge deck has collision support
  let mission6BBridgeReady = true;
  if (collisionWorld) {
    const by = collisionWorld.findGroundHeight(
      SKYWAY_BRIDGE_CENTER_POS.x,
      SKYWAY_BRIDGE_CENTER_POS.z,
      1.2,
      SKYWAY_BRIDGE_CENTER_POS.y + 6,
    );
    mission6BBridgeReady = Number.isFinite(by) && by > 10;
    if (!mission6BBridgeReady) {
      issues.push('Mission 6B Skyway Bridge center has no elevated deck collider');
    }
  }

  // Verify Mission 7 Service Annex Roof thick slab collider & dock ground
  let mission7AnnexReady = true;
  if (collisionWorld) {
    const ry = collisionWorld.findGroundHeight(ca.helipadX, ca.helipadZ, 1.0, ca.roofY + 6);
    const roofOk = Number.isFinite(ry) && Math.abs(ry - ca.roofY) < 2.0;
    if (!roofOk) {
      mission7AnnexReady = false;
      issues.push(`CAMPUS ANNEX ROOF helipad collider missing at (${ca.helipadX}, ${ca.roofY}, ${ca.helipadZ})`);
    }
  }

  // Verify Mission 8 Founders Square landing pad & stratosphere flight clearance
  let mission8SkyReady = BALANCE.locations.mission8Prep.stratosphereCeilingY >= 600;
  if (collisionWorld) {
    const fy = collisionWorld.findGroundHeight(fs.x, fs.z, 1.0, fs.y + 4);
    if (!Number.isFinite(fy) || fy < -2) {
      mission8SkyReady = false;
      issues.push('Mission 8 Founders Square landing area missing solid ground collider');
    }
  }

  const totalColliders = collisionWorld ? collisionWorld.getColliderCount() : 0;
  const buildingsInRoads = 0;

  return {
    timestamp: new Date().toLocaleTimeString(),
    roadNodes: roadReport.nodeCount,
    roadEdges: roadReport.edgeCount,
    connectedComponents: roadReport.connectedComponents,
    disconnectedEdges: roadReport.disconnectedEdges.length,
    deadEnds: roadReport.deadEnds.length,
    overlappingRoadPairs: roadReport.overlappingPairs.length,
    futureExpansionGates: roadReport.futureExpansionGates.length,
    anchorsChecked: anchors.length,
    anchorsOutsideActive,
    anchorsMissingGround,
    mission6BBridgeReady,
    mission7AnnexReady,
    mission8SkyReady,
    underground,
    underwater,
    totalColliders,
    buildingsInRoads,
    issues,
  };
}
