import * as THREE from 'three';
import { PlayerFacialHair, PlayerHairStyle } from '../types';
import { HairBuildOutput, mergeCleanGeometries } from './StylizedBodyGeometry';

/**
 * Fortnite-style hero body builders (~6.7 heads tall, ~1.75m total height, ~2,500-3,600 tris).
 * Uses exclusively smooth Lathes, Capsules, Spheres, Cylinders, and Tori — zero BoxGeometry.
 */

export function buildFortnitePelvisGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.072),
    new THREE.Vector2(0.118, -0.056),
    new THREE.Vector2(0.156, -0.012),
    new THREE.Vector2(0.158, 0.036),
    new THREE.Vector2(0.144, 0.078),
    new THREE.Vector2(0.001, 0.082),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.scale(1.06, 1.0, 0.74);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Thick chunky tactical utility belt with side cargo pouches.
 */
export function buildFortniteBeltGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.142, -0.028),
    new THREE.Vector2(0.166, -0.022),
    new THREE.Vector2(0.168, 0.022),
    new THREE.Vector2(0.142, 0.028),
  ];
  const belt = new THREE.LatheGeometry(pts, 8);
  belt.scale(1.08, 1.0, 0.76);

  const leftPouch = new THREE.CapsuleGeometry(0.028, 0.036, 1, 5);
  leftPouch.scale(0.85, 1.0, 1.15);
  leftPouch.rotateZ(0.08);
  leftPouch.translate(-0.166, -0.014, 0.028);

  const rightPouch = new THREE.CapsuleGeometry(0.028, 0.036, 1, 5);
  rightPouch.scale(0.85, 1.0, 1.15);
  rightPouch.rotateZ(-0.08);
  rightPouch.translate(0.166, -0.014, 0.028);

  const rearPouch = new THREE.CapsuleGeometry(0.025, 0.065, 1, 5);
  rearPouch.rotateZ(Math.PI / 2);
  rearPouch.scale(1.0, 0.9, 0.75);
  rearPouch.translate(0, -0.01, -0.125);

  return mergeCleanGeometries([belt, leftPouch, rightPouch, rearPouch]);
}

/**
 * Chunky metallic hero belt buckle.
 */
export function buildFortniteBuckleGeometry(): THREE.BufferGeometry {
  const plate = new THREE.CapsuleGeometry(0.025, 0.034, 1, 5);
  plate.rotateZ(Math.PI / 2);
  plate.scale(1.0, 1.0, 0.5);
  plate.translate(0, 0.0, 0.124);

  const core = new THREE.TorusGeometry(0.016, 0.006, 4, 6);
  core.scale(1.2, 0.9, 0.7);
  core.translate(0, 0.0, 0.132);

  return mergeCleanGeometries([plate, core]);
}

/**
 * Clear defined waist bridging pelvis and broad stylized ribcage.
 */
export function buildFortniteWaistGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.01),
    new THREE.Vector2(0.134, 0.0),
    new THREE.Vector2(0.128, 0.052),
    new THREE.Vector2(0.138, 0.105),
    new THREE.Vector2(0.156, 0.152),
    new THREE.Vector2(0.001, 0.158),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.scale(1.06, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Broad-shouldered V-taper Fortnite hero puffy jacket with thick collar,
 * chunky padded shoulder caps, front pockets, lapels, and shoulder patch.
 */
export function buildFortniteTorsoGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.02),
    new THREE.Vector2(0.15, -0.008),
    new THREE.Vector2(0.162, 0.042),
    new THREE.Vector2(0.184, 0.125),
    new THREE.Vector2(0.214, 0.22),
    new THREE.Vector2(0.208, 0.282),
    new THREE.Vector2(0.132, 0.322),
    new THREE.Vector2(0.074, 0.336),
    new THREE.Vector2(0.001, 0.338),
  ];
  const main = new THREE.LatheGeometry(pts, 9);
  main.scale(1.08, 1.0, 0.68);

  const pos = main.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const chestWeight = Math.exp(-((y - 0.215) * (y - 0.215)) / 0.0065);
    if (z > 0.02) {
      pos.setZ(i, z + chestWeight * 0.022);
    } else if (z < -0.02) {
      pos.setZ(i, z - chestWeight * 0.012);
    }

    if (y < 0.055) {
      const ripple = Math.cos(Math.atan2(z, x) * 6) * 0.004;
      pos.setX(i, x * (1 + ripple));
    }
  }
  main.computeVertexNormals();

  // Chunky puffy jacket collar
  const collar = new THREE.TorusGeometry(0.094, 0.029, 4, 8);
  collar.rotateX(Math.PI / 2 + 0.14);
  collar.scale(1.12, 0.9, 1.02);
  collar.translate(0, 0.326, -0.006);

  // Thick lapels framing inner shirt V
  const leftLapel = new THREE.CapsuleGeometry(0.025, 0.16, 1, 5);
  leftLapel.rotateZ(0.24);
  leftLapel.rotateX(-0.08);
  leftLapel.scale(1.12, 1.0, 0.58);
  leftLapel.translate(-0.072, 0.228, 0.128);

  const rightLapel = new THREE.CapsuleGeometry(0.025, 0.16, 1, 5);
  rightLapel.rotateZ(-0.24);
  rightLapel.rotateX(-0.08);
  rightLapel.scale(1.12, 1.0, 0.58);
  rightLapel.translate(0.072, 0.228, 0.128);

  // Chunky chest/waist pockets
  const leftPocket = new THREE.CapsuleGeometry(0.014, 0.052, 1, 4);
  leftPocket.rotateZ(Math.PI / 2 + 0.14);
  leftPocket.scale(1.0, 1.0, 0.72);
  leftPocket.translate(-0.104, 0.062, 0.118);

  const rightPocket = new THREE.CapsuleGeometry(0.014, 0.052, 1, 4);
  rightPocket.rotateZ(Math.PI / 2 - 0.14);
  rightPocket.scale(1.0, 1.0, 0.72);
  rightPocket.translate(0.104, 0.062, 0.118);

  // Broad padded shoulder yoke shells
  const leftPad = new THREE.SphereGeometry(0.072, 6, 4);
  leftPad.scale(1.15, 0.56, 0.96);
  leftPad.rotateZ(0.32);
  leftPad.translate(-0.19, 0.285, 0.0);

  const rightPad = new THREE.SphereGeometry(0.072, 6, 4);
  rightPad.scale(1.15, 0.56, 0.96);
  rightPad.rotateZ(-0.32);
  rightPad.translate(0.19, 0.285, 0.0);

  return mergeCleanGeometries([
    main,
    collar,
    leftLapel,
    rightLapel,
    leftPocket,
    rightPocket,
    leftPad,
    rightPad,
  ]);
}

export function buildFortniteInnerShirtGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.078, 0.068, 0.25, 6, 1, false, -0.78, 1.56);
  geo.scale(1.05, 1.0, 0.76);
  geo.translate(0, 0.195, 0.048);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Harness straps + buckles + chest badge trim base.
 */
export function buildFortniteChestHarnessGeometry(): THREE.BufferGeometry {
  const strapL = new THREE.CapsuleGeometry(0.014, 0.23, 1, 4);
  strapL.rotateZ(0.12);
  strapL.scale(1.2, 1.0, 0.45);
  strapL.translate(-0.098, 0.19, 0.118);

  const strapR = new THREE.CapsuleGeometry(0.014, 0.23, 1, 4);
  strapR.rotateZ(-0.12);
  strapR.scale(1.2, 1.0, 0.45);
  strapR.translate(0.098, 0.19, 0.118);

  const badgePatch = new THREE.CylinderGeometry(0.028, 0.028, 0.012, 6);
  badgePatch.rotateZ(Math.PI / 2);
  badgePatch.translate(-0.208, 0.245, 0.0);

  return mergeCleanGeometries([strapL, strapR, badgePatch]);
}

/**
 * Glowing chest emblem + piping trim lines (1 merged draw call).
 */
export function buildFortniteAccentTrimGeometry(): THREE.BufferGeometry {
  const emblemRing = new THREE.TorusGeometry(0.032, 0.0085, 4, 8);
  emblemRing.translate(0, 0.218, 0.138);

  const emblemCore = new THREE.SphereGeometry(0.014, 5, 4);
  emblemCore.scale(1.0, 1.2, 0.5);
  emblemCore.translate(0, 0.218, 0.138);

  const leftWing = new THREE.CapsuleGeometry(0.008, 0.042, 1, 4);
  leftWing.rotateZ(1.02);
  leftWing.translate(-0.042, 0.236, 0.138);

  const rightWing = new THREE.CapsuleGeometry(0.008, 0.042, 1, 4);
  rightWing.rotateZ(-1.02);
  rightWing.translate(0.042, 0.236, 0.138);

  const shoulderPipingL = new THREE.CapsuleGeometry(0.01, 0.088, 1, 4);
  shoulderPipingL.rotateZ(Math.PI / 2 - 0.24);
  shoulderPipingL.translate(-0.165, 0.304, 0.0);

  const shoulderPipingR = new THREE.CapsuleGeometry(0.01, 0.088, 1, 4);
  shoulderPipingR.rotateZ(Math.PI / 2 + 0.24);
  shoulderPipingR.translate(0.165, 0.304, 0.0);

  return mergeCleanGeometries([
    emblemRing,
    emblemCore,
    leftWing,
    rightWing,
    shoulderPipingL,
    shoulderPipingR,
  ]);
}

/**
 * Chunky stylized backpack with padded flap, twin side pockets, and straps.
 */
export function buildFortniteBackpackGeometry(): THREE.BufferGeometry {
  const shell = new THREE.SphereGeometry(0.155, 7, 5);
  shell.scale(0.88, 1.18, 0.52);
  shell.translate(0, 0.192, -0.156);

  const topFlap = new THREE.CapsuleGeometry(0.072, 0.13, 1, 5);
  topFlap.rotateZ(Math.PI / 2);
  topFlap.scale(1.0, 0.72, 0.76);
  topFlap.translate(0, 0.292, -0.16);

  const lowerPocket = new THREE.CapsuleGeometry(0.045, 0.11, 1, 5);
  lowerPocket.rotateZ(Math.PI / 2);
  lowerPocket.scale(1.0, 0.8, 0.7);
  lowerPocket.translate(0, 0.105, -0.205);

  const leftStrap = new THREE.TorusGeometry(0.125, 0.018, 4, 6, Math.PI * 0.92);
  leftStrap.rotateY(Math.PI / 2);
  leftStrap.rotateZ(-0.2);
  leftStrap.scale(1.0, 1.25, 1.0);
  leftStrap.translate(-0.115, 0.218, -0.015);

  const rightStrap = new THREE.TorusGeometry(0.125, 0.018, 4, 6, Math.PI * 0.92);
  rightStrap.rotateY(Math.PI / 2);
  rightStrap.rotateZ(-0.2);
  rightStrap.scale(1.0, 1.25, 1.0);
  rightStrap.translate(0.115, 0.218, -0.015);

  return mergeCleanGeometries([shell, topFlap, lowerPocket, leftStrap, rightStrap]);
}

/**
 * Slightly larger expressive Fortnite-style head (~0.262m tall -> ~6.7 heads total).
 */
export function buildFortniteHeadGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.012),
    new THREE.Vector2(0.06, 0.004),
    new THREE.Vector2(0.086, 0.046),
    new THREE.Vector2(0.102, 0.102),
    new THREE.Vector2(0.107, 0.16),
    new THREE.Vector2(0.094, 0.21),
    new THREE.Vector2(0.054, 0.24),
    new THREE.Vector2(0.001, 0.25),
  ];
  const skull = new THREE.LatheGeometry(pts, 10);
  skull.scale(0.95, 1.0, 1.04);

  const pos = skull.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    if (y < 0.086 && z > 0) {
      const jawT = THREE.MathUtils.clamp((0.086 - y) / 0.096, 0, 1);
      x *= 1 - jawT * 0.26;
      z += jawT * 0.014;
    }
    if (y > 0.13 && z < 0) {
      z -= 0.009 * Math.sin(THREE.MathUtils.clamp((y - 0.13) / 0.11, 0, 1) * Math.PI);
    }
    if (y > 0.065 && y < 0.155 && z > 0.045) {
      z *= 0.95;
    }
    pos.setXYZ(i, x, y, z);
  }
  skull.computeVertexNormals();

  const leftEar = new THREE.CapsuleGeometry(0.018, 0.028, 1, 5);
  leftEar.rotateZ(0.2);
  leftEar.scale(0.62, 1.0, 0.85);
  leftEar.translate(-0.099, 0.104, -0.006);

  const rightEar = new THREE.CapsuleGeometry(0.018, 0.028, 1, 5);
  rightEar.rotateZ(-0.2);
  rightEar.scale(0.62, 1.0, 0.85);
  rightEar.translate(0.099, 0.104, -0.006);

  const nose = new THREE.CapsuleGeometry(0.0125, 0.024, 1, 5);
  nose.rotateX(-0.36);
  nose.scale(0.95, 1.0, 1.08);
  nose.translate(0, 0.102, 0.103);

  return mergeCleanGeometries([skull, leftEar, rightEar, nose]);
}

export function buildFortniteNeckGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.054, 0.064, 0.098, 7);
  geo.translate(0, 0.044, -0.004);
  geo.computeVertexNormals();
  return geo;
}

export function buildFortniteUpperArmGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.258),
    new THREE.Vector2(0.045, -0.244),
    new THREE.Vector2(0.052, -0.18),
    new THREE.Vector2(0.059, -0.095),
    new THREE.Vector2(0.064, -0.022),
    new THREE.Vector2(0.048, 0.018),
    new THREE.Vector2(0.001, 0.032),
  ];
  const geo = new THREE.LatheGeometry(pts, 7);
  geo.computeVertexNormals();
  return geo;
}

export function buildFortniteForearmGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.232),
    new THREE.Vector2(0.04, -0.224),
    new THREE.Vector2(0.047, -0.205),
    new THREE.Vector2(0.053, -0.105),
    new THREE.Vector2(0.048, -0.018),
    new THREE.Vector2(0.035, 0.012),
    new THREE.Vector2(0.001, 0.022),
  ];
  const geo = new THREE.LatheGeometry(pts, 7);
  geo.computeVertexNormals();
  return geo;
}

export function buildFortniteGloveCuffGeometry(): THREE.BufferGeometry {
  const cuff = new THREE.CylinderGeometry(0.046, 0.042, 0.055, 6);
  cuff.translate(0, -0.004, 0.002);

  const band = new THREE.TorusGeometry(0.044, 0.009, 4, 6);
  band.rotateX(Math.PI / 2);
  band.translate(0, 0.018, 0.002);

  return mergeCleanGeometries([cuff, band]);
}

export function buildFortniteHandGeometry(isRight: boolean): THREE.BufferGeometry {
  const side = isRight ? -1 : 1;

  const palm = new THREE.SphereGeometry(0.043, 6, 4);
  palm.scale(0.92, 1.16, 0.62);
  palm.translate(0, -0.046, 0.004);

  const fingers = new THREE.CapsuleGeometry(0.03, 0.046, 1, 5);
  fingers.scale(1.08, 1.0, 0.62);
  fingers.rotateX(0.18);
  fingers.translate(0, -0.095, 0.014);

  const thumb = new THREE.CapsuleGeometry(0.015, 0.036, 1, 4);
  thumb.rotateZ(side * -0.58);
  thumb.rotateX(0.28);
  thumb.translate(side * 0.034, -0.052, 0.026);

  return mergeCleanGeometries([palm, fingers, thumb]);
}

export function buildFortniteThighGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.415),
    new THREE.Vector2(0.06, -0.398),
    new THREE.Vector2(0.069, -0.3),
    new THREE.Vector2(0.083, -0.15),
    new THREE.Vector2(0.087, -0.025),
    new THREE.Vector2(0.065, 0.02),
    new THREE.Vector2(0.001, 0.032),
  ];
  const geo = new THREE.LatheGeometry(pts, 7);
  geo.scale(0.96, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

export function buildFortniteCalfGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.054, -0.328),
    new THREE.Vector2(0.064, -0.21),
    new THREE.Vector2(0.071, -0.11),
    new THREE.Vector2(0.062, -0.018),
    new THREE.Vector2(0.048, 0.016),
    new THREE.Vector2(0.001, 0.024),
  ];
  const geo = new THREE.LatheGeometry(pts, 7);
  geo.scale(0.96, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

export function buildFortniteKneePadGeometry(): THREE.BufferGeometry {
  const shell = new THREE.SphereGeometry(0.056, 6, 4);
  shell.scale(0.95, 1.18, 0.55);
  shell.translate(0, -0.005, 0.056);

  const topStrap = new THREE.TorusGeometry(0.057, 0.008, 4, 6);
  topStrap.rotateX(Math.PI / 2);
  topStrap.translate(0, -0.008, 0.002);

  return mergeCleanGeometries([shell, topStrap]);
}

/**
 * Big, rounded, chunky Fortnite-style hero boots with padded cuff collar and bold toe box.
 * Ankle pivot sits at world y = 0.10m; sole bottom sits flush at -0.100m (world y = 0).
 */
export function buildFortniteBootUpperGeometry(): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(0.064, 0.066, 0.115, 7);
  shaft.translate(0, 0.006, -0.002);

  const ankleCollar = new THREE.TorusGeometry(0.061, 0.015, 4, 7);
  ankleCollar.rotateX(Math.PI / 2);
  ankleCollar.translate(0, 0.058, -0.002);

  const toeBox = new THREE.CapsuleGeometry(0.059, 0.095, 1, 5);
  toeBox.rotateX(Math.PI / 2);
  toeBox.scale(1.06, 0.78, 1.0);
  toeBox.translate(0, -0.036, 0.056);

  const heel = new THREE.SphereGeometry(0.06, 6, 4);
  heel.scale(1.04, 0.78, 1.08);
  heel.translate(0, -0.034, -0.018);

  return mergeCleanGeometries([shaft, ankleCollar, toeBox, heel]);
}

export function buildFortniteBootSoleGeometry(): THREE.BufferGeometry {
  const sole = new THREE.CapsuleGeometry(0.062, 0.132, 1, 5);
  sole.rotateX(Math.PI / 2);
  sole.scale(1.1, 0.48, 1.0);
  sole.translate(0, -0.07, 0.042);
  sole.computeVertexNormals();
  return sole;
}

export function buildFortniteVisorGeometry(): THREE.BufferGeometry {
  const frame = new THREE.CapsuleGeometry(0.018, 0.098, 1, 5);
  frame.rotateZ(Math.PI / 2);
  frame.scale(1.0, 0.92, 0.56);
  frame.translate(0, 0.122, 0.102);

  const leftTemple = new THREE.CapsuleGeometry(0.007, 0.088, 1, 4);
  leftTemple.rotateX(Math.PI / 2);
  leftTemple.translate(-0.072, 0.125, 0.054);

  const rightTemple = new THREE.CapsuleGeometry(0.007, 0.088, 1, 4);
  rightTemple.rotateX(Math.PI / 2);
  rightTemple.translate(0.072, 0.125, 0.054);

  return mergeCleanGeometries([frame, leftTemple, rightTemple]);
}

export function buildFortniteCapGeometry(): THREE.BufferGeometry {
  const dome = new THREE.SphereGeometry(0.114, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
  dome.scale(0.98, 0.92, 1.08);
  dome.rotateX(-0.14);
  dome.translate(0, 0.165, -0.008);

  const brim = new THREE.CylinderGeometry(0.092, 0.108, 0.016, 7, 1, false, -0.95, 1.9);
  brim.scale(1.06, 1.0, 0.95);
  brim.rotateX(0.16);
  brim.translate(0, 0.165, 0.072);

  return mergeCleanGeometries([dome, brim]);
}

export function buildFortniteFacialHairGeometry(
  style: PlayerFacialHair,
): THREE.BufferGeometry | null {
  if (style === 'none') return null;

  if (style === 'stubble') {
    const chinWrap = new THREE.SphereGeometry(0.088, 7, 4, 0, Math.PI, Math.PI * 0.52, Math.PI * 0.44);
    chinWrap.scale(0.95, 0.9, 1.08);
    chinWrap.rotateY(-Math.PI / 2);
    chinWrap.translate(0, 0.068, 0.008);
    chinWrap.computeVertexNormals();
    return chinWrap;
  }

  if (style === 'goatee') {
    const stache = new THREE.CapsuleGeometry(0.011, 0.036, 1, 4);
    stache.rotateZ(Math.PI / 2);
    stache.scale(1.0, 0.85, 0.72);
    stache.translate(0, 0.073, 0.097);

    const chinPatch = new THREE.CapsuleGeometry(0.022, 0.024, 1, 4);
    chinPatch.rotateX(0.25);
    chinPatch.scale(1.0, 1.0, 0.75);
    chinPatch.translate(0, 0.016, 0.084);

    return mergeCleanGeometries([stache, chinPatch]);
  }

  const jawBeard = new THREE.CapsuleGeometry(0.048, 0.068, 1, 5);
  jawBeard.rotateZ(Math.PI / 2);
  jawBeard.scale(1.06, 0.92, 0.88);
  jawBeard.translate(0, 0.034, 0.056);

  const chinPoint = new THREE.SphereGeometry(0.042, 6, 4);
  chinPoint.scale(0.92, 1.1, 0.82);
  chinPoint.translate(0, 0.012, 0.074);

  const cheekL = new THREE.CapsuleGeometry(0.022, 0.05, 1, 4);
  cheekL.rotateZ(-0.22);
  cheekL.rotateX(0.32);
  cheekL.translate(-0.072, 0.066, 0.042);

  const cheekR = new THREE.CapsuleGeometry(0.022, 0.05, 1, 4);
  cheekR.rotateZ(0.22);
  cheekR.rotateX(0.32);
  cheekR.translate(0.072, 0.066, 0.042);

  const stache = new THREE.CapsuleGeometry(0.013, 0.044, 1, 4);
  stache.rotateZ(Math.PI / 2);
  stache.scale(1.0, 0.9, 0.75);
  stache.translate(0, 0.073, 0.098);

  return mergeCleanGeometries([jawBeard, chinPoint, cheekL, cheekR, stache]);
}

export function buildFortniteHairGeometries(
  style: PlayerHairStyle,
): HairBuildOutput {
  if (style === 'bald') {
    const tiny = new THREE.SphereGeometry(0.002, 4, 3);
    return {
      staticGeometry: tiny,
      tailGeometry: null,
      tailPivotOffset: [0, 0.14, -0.1],
    };
  }

  const parts: THREE.BufferGeometry[] = [];
  let tailGeometry: THREE.BufferGeometry | null = null;
  let tailPivotOffset: [number, number, number] = [0, 0.145, -0.105];

  const makeBaseCap = (rx = 0.11, ry = 0.108, rz = 0.116, y = 0.16) => {
    const cap = new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
    cap.scale(rx, ry, rz);
    cap.rotateX(-0.24);
    cap.translate(0, y, -0.01);
    return cap;
  };

  switch (style) {
    case 'short': {
      parts.push(makeBaseCap(0.11, 0.108, 0.118, 0.156));
      const fadeBack = new THREE.CapsuleGeometry(0.078, 0.042, 1, 5);
      fadeBack.scale(1.18, 1.0, 0.8);
      fadeBack.translate(0, 0.118, -0.038);
      parts.push(fadeBack);

      const ridge = new THREE.CapsuleGeometry(0.044, 0.075, 1, 5);
      ridge.rotateX(1.18);
      ridge.scale(1.15, 1.0, 0.75);
      ridge.translate(0, 0.244, 0.032);
      parts.push(ridge);
      break;
    }

    case 'swoop': {
      parts.push(makeBaseCap(0.114, 0.112, 0.122, 0.16));
      const back = new THREE.SphereGeometry(0.102, 7, 5);
      back.scale(1.0, 0.96, 0.92);
      back.translate(0, 0.144, -0.028);
      parts.push(back);

      const mainSwoop = new THREE.CapsuleGeometry(0.048, 0.115, 1, 5);
      mainSwoop.rotateZ(-1.02);
      mainSwoop.rotateY(0.28);
      mainSwoop.rotateX(-0.22);
      mainSwoop.scale(1.05, 1.0, 0.76);
      mainSwoop.translate(0.018, 0.242, 0.052);
      parts.push(mainSwoop);

      const swoopTip = new THREE.CapsuleGeometry(0.032, 0.075, 1, 5);
      swoopTip.rotateZ(-0.62);
      swoopTip.rotateX(-0.56);
      swoopTip.translate(0.068, 0.205, 0.084);
      parts.push(swoopTip);
      break;
    }

    case 'spiky': {
      parts.push(makeBaseCap(0.11, 0.108, 0.118, 0.156));
      const spikeSpecs: [number, number, number, number, number, number, number][] = [
        [0, 0.275, 0.045, 0.038, 0.095, -0.58, 0],
        [-0.048, 0.26, 0.035, 0.034, 0.085, -0.46, 0.35],
        [0.048, 0.26, 0.035, 0.034, 0.085, -0.46, -0.35],
        [0, 0.27, -0.025, 0.038, 0.09, 0.45, 0],
        [-0.052, 0.242, -0.042, 0.034, 0.075, 0.52, 0.42],
        [0.052, 0.242, -0.042, 0.034, 0.075, 0.52, -0.42],
      ];
      for (const [x, y, z, r, h, rx, rz] of spikeSpecs) {
        const cone = new THREE.ConeGeometry(r, h, 5);
        cone.rotateX(rx);
        cone.rotateZ(rz);
        cone.translate(x, y, z);
        parts.push(cone);
      }
      break;
    }

    case 'braids': {
      parts.push(makeBaseCap(0.11, 0.108, 0.118, 0.158));
      for (let i = -1; i <= 1; i++) {
        const ridge = new THREE.CapsuleGeometry(0.028, 0.11, 1, 5);
        ridge.rotateX(1.26);
        ridge.translate(i * 0.048, 0.238 - Math.abs(i) * 0.015, 0.0);
        parts.push(ridge);
      }

      tailPivotOffset = [0, 0.145, -0.088];
      const braidParts: THREE.BufferGeometry[] = [];
      for (const side of [-1, 1]) {
        for (let b = 0; b < 3; b++) {
          const bead = new THREE.SphereGeometry(0.03 - b * 0.003, 5, 4);
          bead.scale(1.0, 1.25, 0.92);
          bead.translate(side * 0.068, -0.035 - b * 0.052, -0.018 - b * 0.008);
          braidParts.push(bead);
        }
      }
      tailGeometry = mergeCleanGeometries(braidParts);
      break;
    }

    case 'buns': {
      parts.push(makeBaseCap(0.111, 0.108, 0.118, 0.158));
      const leftBun = new THREE.SphereGeometry(0.062, 7, 5);
      leftBun.scale(1.0, 0.92, 0.98);
      leftBun.translate(-0.082, 0.252, -0.035);

      const rightBun = new THREE.SphereGeometry(0.062, 7, 5);
      rightBun.scale(1.0, 0.92, 0.98);
      rightBun.translate(0.082, 0.252, -0.035);

      const leftBang = new THREE.CapsuleGeometry(0.022, 0.07, 1, 4);
      leftBang.rotateZ(0.24);
      leftBang.rotateX(-0.22);
      leftBang.translate(-0.086, 0.165, 0.062);

      const rightBang = new THREE.CapsuleGeometry(0.022, 0.07, 1, 4);
      rightBang.rotateZ(-0.24);
      rightBang.rotateX(-0.22);
      rightBang.translate(0.086, 0.165, 0.062);

      parts.push(leftBun, rightBun, leftBang, rightBang);
      break;
    }

    case 'afro': {
      parts.push(makeBaseCap(0.124, 0.122, 0.128, 0.165));
      const puffs: [number, number, number, number][] = [
        [0, 0.268, 0.01, 0.084],
        [-0.08, 0.232, 0.008, 0.074],
        [0.08, 0.232, 0.008, 0.074],
        [-0.098, 0.166, -0.02, 0.064],
        [0.098, 0.166, -0.02, 0.064],
        [0, 0.212, -0.092, 0.082],
        [0, 0.13, -0.1, 0.068],
      ];
      for (const [x, y, z, r] of puffs) {
        const puff = new THREE.SphereGeometry(r, 6, 4);
        puff.translate(x, y, z);
        parts.push(puff);
      }
      break;
    }

    case 'curly': {
      parts.push(makeBaseCap(0.114, 0.112, 0.12, 0.16));
      const curls: [number, number, number, number][] = [
        [-0.045, 0.256, 0.048, 0.044],
        [0.015, 0.266, 0.052, 0.048],
        [0.064, 0.248, 0.036, 0.042],
        [-0.072, 0.228, -0.006, 0.045],
        [0.0, 0.256, -0.025, 0.05],
        [0.07, 0.224, -0.01, 0.044],
        [0.0, 0.195, -0.086, 0.052],
        [-0.055, 0.175, -0.076, 0.042],
        [0.055, 0.175, -0.076, 0.042],
      ];
      for (const [x, y, z, r] of curls) {
        const curl = new THREE.SphereGeometry(r, 5, 4);
        curl.translate(x, y, z);
        parts.push(curl);
      }
      break;
    }

    case 'ponytail': {
      parts.push(makeBaseCap(0.111, 0.109, 0.118, 0.158));
      const back = new THREE.SphereGeometry(0.096, 7, 5);
      back.scale(0.98, 0.94, 0.92);
      back.translate(0, 0.144, -0.034);
      parts.push(back);

      const band = new THREE.TorusGeometry(0.036, 0.011, 4, 7);
      band.rotateX(0.35);
      band.translate(0, 0.172, -0.114);
      parts.push(band);

      tailPivotOffset = [0, 0.172, -0.115];
      const upper = new THREE.CapsuleGeometry(0.038, 0.105, 1, 5);
      upper.rotateX(0.34);
      upper.translate(0, -0.056, -0.032);

      const tip = new THREE.ConeGeometry(0.036, 0.1, 6);
      tip.rotateX(Math.PI + 0.26);
      tip.translate(0, -0.142, -0.056);

      tailGeometry = mergeCleanGeometries([upper, tip]);
      break;
    }

    case 'long': {
      parts.push(makeBaseCap(0.114, 0.112, 0.122, 0.162));
      const leftLock = new THREE.CapsuleGeometry(0.03, 0.145, 1, 5);
      leftLock.rotateZ(0.08);
      leftLock.rotateX(-0.14);
      leftLock.translate(-0.096, 0.104, 0.042);

      const rightLock = new THREE.CapsuleGeometry(0.03, 0.145, 1, 5);
      rightLock.rotateZ(-0.08);
      rightLock.rotateX(-0.14);
      rightLock.translate(0.096, 0.104, 0.042);
      parts.push(leftLock, rightLock);

      tailPivotOffset = [0, 0.156, -0.082];
      const cape = new THREE.CapsuleGeometry(0.076, 0.17, 1, 5);
      cape.scale(1.32, 1.0, 0.56);
      cape.rotateX(0.14);
      cape.translate(0, -0.102, -0.018);

      const capeTip = new THREE.CapsuleGeometry(0.064, 0.1, 1, 5);
      capeTip.scale(1.28, 1.0, 0.5);
      capeTip.rotateX(0.2);
      capeTip.translate(0, -0.2, -0.036);

      tailGeometry = mergeCleanGeometries([cape, capeTip]);
      break;
    }
  }

  return {
    staticGeometry: mergeCleanGeometries(parts),
    tailGeometry,
    tailPivotOffset,
  };
}
