import * as THREE from 'three';
import { sampleRoadCorridorFlatten } from './RoadGraph';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const WATER_SURFACE_Y = -0.35;

/**
 * Deterministic continuous heightfield across the entire country of PHONIX.
 * - Central Metropolis (|x|<290, |z|<290) is guaranteed flat at y = 0.
 * - Industrial District plateau sits cleanly at y = 0.
 * - Rural Countryside has gentle rolling pastures + Silver Creek riverbed.
 * - Coastal Bay slopes from sandy shore into ocean bed below WATER_SURFACE_Y (-0.35).
 * - Mountain & Wilderness rises into forested valleys, cliff peaks, and high ridges.
 * - Desert & Drylands features wind-sculpted sand dunes and mesa shelves.
 */
export function getTerrainHeight(x: number, z: number): number {
  // 1. Keep Central Metropolis (Downtown Core) strictly flat at y = 0
  const dxCentral = Math.max(0, Math.abs(x) - 265);
  const dzCentral = Math.max(0, Math.abs(z) - 265);
  const centralDist = Math.hypot(dxCentral, dzCentral);
  if (centralDist <= 0.01) {
    return 0;
  }
  const centralBlend = smoothstep(0, 45, centralDist);

  let h = 0;

  // 2. Industrial plateau (x in [280..840], z in [-380..240]) stays graded flat
  const inIndustrial = x > 280 && x < 840 && z > -380 && z < 240;
  if (inIndustrial) {
    h = 0;
  }

  // 2b. Commercial District graded urban terrace (x in [-1620..-860], z in [-500..500])
  if (x >= -1660 && x <= -840 && z >= -520 && z <= 520) {
    const cxT = smoothstep(-1660, -1580, x) * (1 - smoothstep(-890, -840, x));
    const czT = smoothstep(-520, -460, z) * (1 - smoothstep(460, 520, z));
    const commPad = cxT * czT;
    if (commPad >= 0.999) {
      return 0;
    }
    h = THREE.MathUtils.lerp(h, 0, commPad);
  }

  // 2c. Residential Suburbs gentle rolling green neighborhood (x in [860..1980], z in [-660..660])
  if (x > 860 && x <= 2040 && z >= -680 && z <= 680) {
    const sxT = smoothstep(860, 940, x) * (1 - smoothstep(1920, 2040, x));
    const szT = smoothstep(-680, -610, z) * (1 - smoothstep(610, 680, z));
    const subBlend = sxT * szT;
    const roll =
      Math.sin(x * 0.0085) * Math.cos(z * 0.009) * 1.15 +
      Math.sin((x - z) * 0.0055) * 0.65 +
      0.85;
    // Flatten school, park, hub roundabout, and rail station pads
    const dSchool = Math.hypot(x - 1180, z - -155);
    const dPark = Math.hypot(x - 1420, z - 125);
    const dRail = Math.hypot(x - 1280, z - 220);
    const padFlat = Math.min(
      smoothstep(48, 92, dSchool),
      smoothstep(52, 96, dPark),
      smoothstep(38, 74, dRail),
    );
    const subH = roll * padFlat;
    h = THREE.MathUtils.lerp(h, subH, subBlend);
  }

  // 2d. Permanent Lowell District urban terrace (x in [-404..-252], z in [206..358])
  if (x >= -428 && x <= -228 && z >= 182 && z <= 382) {
    const lxT = smoothstep(-428, -400, x) * (1 - smoothstep(-256, -228, x));
    const lzT = smoothstep(182, 210, z) * (1 - smoothstep(354, 382, z));
    const lowellPad = lxT * lzT;
    if (lowellPad >= 0.999) {
      return 0;
    }
    h = THREE.MathUtils.lerp(h, 0, lowellPad);
  }

  // 3. Coastal Region & Southern Sea (x < -100, z > 220, expanding south & west across bay)
  if (x < -100 && z > 220) {
    const shoreZ =
      515 +
      Math.sin(x * 0.011) * 32 +
      Math.cos(x * 0.024) * 14 -
      smoothstep(-880, -1450, x) * 140;
    if (z > shoreZ) {
      const seaT = smoothstep(shoreZ, shoreZ + 95, z);
      h = -3.8 * seaT;
    } else {
      const landT = smoothstep(shoreZ, shoreZ - 110, z);
      h = 1.4 * landT;
      // Western Lighthouse Headland Cliff around (-735, 545)
      const dCliff = Math.hypot(x - -735, z - 545);
      if (dCliff < 110) {
        h += 14.5 * (1 - smoothstep(28, 105, dCliff));
      }
    }
  }

  // 3b. Deep Meridian Bay Seabed, Barge Graveyard Channel & Drift Island Shelf (z > 540)
  if (x >= -1060 && x <= 260 && z > 540 && z <= 2280) {
    const bayX = smoothstep(-1060, -860, x) * (1 - smoothstep(80, 260, x));
    const bayZ = smoothstep(540, 680, z) * (1 - smoothstep(2080, 2280, z));
    const bayBlend = bayX * bayZ;
    // Gentle underwater ridge variation
    const seabedRipple =
      Math.sin(x * 0.014) * Math.cos(z * 0.013) * 1.15 +
      Math.sin((x + z) * 0.008) * 0.65;
    let bedH = -10.8 + seabedRipple;
    // Slightly deeper trough through the Barge Graveyard channel (-360, 1180)
    const dGrave = Math.hypot((x + 360) * 0.85, z - 1180);
    if (dGrave < 260) {
      bedH = THREE.MathUtils.lerp(bedH, -12.6, 1 - smoothstep(45, 260, dGrave));
    }
    // Shallow sandy shelf beneath Drift Island (-340, 1900)
    const dIsland = Math.hypot(x - -340, z - 1900);
    if (dIsland < 210) {
      bedH = THREE.MathUtils.lerp(bedH, -2.6, 1 - smoothstep(70, 210, dIsland));
    }
    // Rocky outcrop rising for Drift Island Lighthouse (-432, 1958)
    const dDriftRock = Math.hypot(x - -432, z - 1958);
    if (dDriftRock < 42) {
      bedH = Math.max(bedH, THREE.MathUtils.lerp(-2.6, 9.2, 1 - smoothstep(10, 42, dDriftRock)));
    }
    h = THREE.MathUtils.lerp(h, Math.min(h, bedH), bayBlend);
    if (dDriftRock < 42) {
      h = Math.max(h, THREE.MathUtils.lerp(-2.6, 9.2, 1 - smoothstep(10, 42, dDriftRock)));
    }
  }

  // 4. Rural Countryside (x in [-880..-280], z in [-460..220]) & Outer West Meadows (x < -1580)
  if (
    (x < -280 && x >= -900 && z >= -460 && z <= 220) ||
    (x < -1580 && z >= -750 && z <= 420)
  ) {
    const rolling =
      Math.sin(x * 0.016) * Math.cos(z * 0.015) * 3.6 +
      Math.sin((x + z) * 0.009) * 2.2 +
      2.0;
    const dTown = Math.hypot(x - -545, z - -85);
    const dFarm = Math.hypot(x - -690, z - -245);
    const padFlatten = Math.min(
      smoothstep(45, 90, dTown),
      smoothstep(40, 85, dFarm),
    );
    const edgeWest = x < -860 ? smoothstep(-1580, -1720, x) : 1.0;
    h = Math.max(h, rolling * padFlatten * edgeWest);

    if (x > -520 && x < -320) {
      const creekCenter = -420 + Math.sin(z * 0.015) * 26;
      const dCreek = Math.abs(x - creekCenter);
      if (dCreek < 24) {
        const carve = 1 - smoothstep(10, 24, dCreek);
        h = THREE.MathUtils.lerp(h, -2.4, carve);
      }
    }
  }

  // 5. Mountain & Wilderness (z < -280 across northern frontier, soaring peaks in core mountains & outer north)
  if (z < -280) {
    const mtnBlend = smoothstep(-280, -390, z);
    const latEnvelope =
      x >= -640 && x <= 680
        ? 1.0
        : 0.45 * smoothstep(-460, -760, z);
    const ridge1 = Math.sin(x * 0.012) * Math.cos(z * 0.013) * 14 + 14;
    const ridge2 = Math.abs(Math.sin(x * 0.022 + 0.7)) * 11;
    const baseAlpine = 4.0 + ridge1 * 0.65 + ridge2 * 0.5;

    // Carve central alpine valley around x in [-160, 160], z in [-730, -450]
    const valleyDx = Math.max(0, Math.abs(x) - 115);
    const valleyDz = Math.max(0, Math.abs(z + 590) - 125);
    const valleyDist = Math.hypot(valleyDx, valleyDz);
    const valleyCarve = 1 - smoothstep(0, 130, valleyDist);
    let mtnH = THREE.MathUtils.lerp(baseAlpine, 5.5, valleyCarve);

    const dSummit = Math.hypot(x - -245, z - -745);
    if (dSummit < 155) {
      mtnH = Math.max(mtnH, 43.0 * (1 - smoothstep(26, 150, dSummit)) + 6);
    }

    const dFalls = Math.hypot(x - 245, z - -685);
    if (dFalls < 130) {
      mtnH = Math.max(mtnH, 36.0 * (1 - smoothstep(24, 128, dFalls)) + 5);
    }

    // Northern mountain range & outer wilderness plateau (z < -790)
    if (z < -790) {
      const rimT = smoothstep(-790, -1080, z);
      const outerWave = Math.sin(x * 0.008) * Math.cos(z * 0.007) * 14;
      const peakCap = z < -1100 ? 16 + outerWave : 24 + rimT * 28 + Math.sin(x * 0.03) * 6;
      mtnH = Math.max(mtnH, peakCap);
    }

    // Reserved Highland: Observatory Hill (-120, -1920) peaking near ~64m with flat crest pad
    const dObsHill = Math.hypot(x - -120, z - -1920);
    if (dObsHill < 620) {
      const obsShape = 1 - smoothstep(90, 620, dObsHill);
      mtnH = Math.max(mtnH, 16 + obsShape * 48);
    }

    // Reserved Highland: Highfall Reservoir & Dam (1800, -1800) plateau near ~42m
    const dHighfall = Math.hypot(x - 1800, z - -1800);
    if (dHighfall < 680) {
      const hfShape = 1 - smoothstep(140, 680, dHighfall);
      mtnH = Math.max(mtnH, 12 + hfShape * 30);
    }

    // Outer northern mountain rim approaching world border (z < -2900)
    if (z < -2900) {
      const borderT = smoothstep(-2900, -3720, z);
      const ridgeVar = Math.sin(x * 0.0045) * 32 + Math.cos(x * 0.011) * 18;
      mtnH = Math.max(mtnH, 48 + borderT * 185 + ridgeVar * borderT);
    }

    // Keep Highway Tunnel approach flat around x = 0, z in [-520, -360]
    const dTunnelAxis = Math.abs(x);
    if (dTunnelAxis < 26 && z > -535 && z < -360) {
      const tunFlat = 1 - smoothstep(10, 26, dTunnelAxis);
      mtnH = THREE.MathUtils.lerp(mtnH, 1.2, tunFlat);
    }

    // Keep Commercial District (-1620..-860, z > -500) & Suburbs (880..1980, z > -650) protected from mountain spillover
    let zoneProtect = 1.0;
    if (x < -820 && z > -520) zoneProtect = smoothstep(-490, -600, z);
    if (x > 840 && z > -680) zoneProtect = smoothstep(-640, -760, z);

    h = Math.max(h, mtnH * mtnBlend * latEnvelope * zoneProtect);
  }

  // 6. Desert & Drylands (x > 120, z > 240, extending south/east past desert rim)
  if (x > 120 && z > 240) {
    const desBlend =
      smoothstep(120, 200, x) * smoothstep(240, 310, z);
    const dunes =
      Math.sin(x * 0.02 + Math.cos(z * 0.015) * 1.4) * 3.8 +
      Math.cos(z * 0.024) * 2.2 +
      3.5;

    const dOutpost = Math.hypot(x - 475, z - 530);
    const dRadar = Math.hypot(x - 695, z - 675);
    const padFlat = Math.min(
      smoothstep(40, 82, dOutpost),
      smoothstep(42, 85, dRadar),
    );
    let desH = THREE.MathUtils.lerp(1.2, dunes, padFlat);

    const dOasis = Math.hypot(x - 365, z - 755);
    if (dOasis < 44) {
      const oasisT = 1 - smoothstep(14, 44, dOasis);
      desH = THREE.MathUtils.lerp(desH, -1.5, oasisT);
    }

    // Protect Suburbs south edge from Desert spillover
    let subProtect = 1.0;
    if (x > 860 && z < 680) {
      subProtect = smoothstep(630, 740, z);
    }

    h = Math.max(h, desH * desBlend * subProtect);
  }

  // 7. Sapphire Bay Tidal Channel beneath Causeway Bridge (x in [-170, -70], z in [415, 485])
  if (x > -182 && x < -58 && z > 405 && z < 495) {
    const chDx = smoothstep(-182, -158, x) * (1 - smoothstep(-82, -58, x));
    const chDz = smoothstep(405, 428, z) * (1 - smoothstep(472, 495, z));
    h = THREE.MathUtils.lerp(h, -2.2, chDx * chDz);
  }

  // 8. PHONIX International Airport Plateau (x in [-24, 170], z in [418, 910]) graded flat at y = 0
  if (x > -34 && x < 186 && z > 406 && z < 925) {
    const axT = smoothstep(-34, -18, x) * (1 - smoothstep(170, 186, x));
    const azT = smoothstep(406, 422, z) * (1 - smoothstep(906, 925, z));
    h = THREE.MathUtils.lerp(h, 0, axT * azT);
  }

  // Smoothly flatten paved highway & road graph corridors to grade height
  const { factor: rf, baseY } = sampleRoadCorridorFlatten(x, z);
  const roadBaseY = rf < 0.999 ? baseY : z < -510 && Math.abs(x) < 160 ? 5.2 : 0;
  h = THREE.MathUtils.lerp(roadBaseY, h, rf);

  return h * centralBlend;
}

/**
 * Estimates terrain slope magnitude (rise/run) for cliff/steepness checks.
 */
export function getTerrainSlope(x: number, z: number): number {
  const eps = 1.2;
  const hx1 = getTerrainHeight(x + eps, z);
  const hx0 = getTerrainHeight(x - eps, z);
  const hz1 = getTerrainHeight(x, z + eps);
  const hz0 = getTerrainHeight(x, z - eps);
  const dx = (hx1 - hx0) / (2 * eps);
  const dz = (hz1 - hz0) / (2 * eps);
  return Math.hypot(dx, dz);
}
