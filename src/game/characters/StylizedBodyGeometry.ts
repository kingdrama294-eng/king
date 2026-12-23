import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HairStyle } from '../npc/CharacterAppearance';

export interface SculptedGeometryResult {
  geometry: THREE.BufferGeometry;
  triangleCount: number;
}

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  // Ensure consistent attribute set (position, normal, uv) for safe merging
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  if (!nonIndexed.getAttribute('uv')) {
    const count = nonIndexed.getAttribute('position').count;
    nonIndexed.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(count * 2), 2),
    );
  }
  // Drop any mismatched extra attributes if present
  for (const name of Object.keys(nonIndexed.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      nonIndexed.deleteAttribute(name);
    }
  }
  return nonIndexed;
}

export function mergeCleanGeometries(
  parts: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const normalized = parts.map((g) => normalizeForMerge(g));
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < normalized.length; i++) normalized[i].dispose();
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  if (!merged) {
    return new THREE.SphereGeometry(0.05, 8, 8);
  }
  merged.computeVertexNormals();
  return merged;
}

export function countGeometryTriangles(geo: THREE.BufferGeometry): number {
  if (geo.index) return geo.index.count / 3;
  const pos = geo.getAttribute('position');
  return pos ? pos.count / 3 : 0;
}

/**
 * Smooth rounded Lathe-based pelvis with realistic hip taper and zero box edges.
 * Origin sits at pelvis center (y = 0). Spans y = [-0.075 .. +0.085].
 */
export function buildPelvisGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.075),
    new THREE.Vector2(0.115, -0.06),
    new THREE.Vector2(0.152, -0.015),
    new THREE.Vector2(0.156, 0.035),
    new THREE.Vector2(0.145, 0.082),
    new THREE.Vector2(0.001, 0.085),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(1.06, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted curved belt ring.
 */
export function buildBeltGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.146, -0.024),
    new THREE.Vector2(0.158, -0.018),
    new THREE.Vector2(0.158, 0.018),
    new THREE.Vector2(0.146, 0.024),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(1.06, 1.0, 0.73);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lower abdomen / waist bridge connecting pelvis to chest (`spineGroup` local space).
 * Spans y = [0.0 .. 0.165].
 */
export function buildWaistGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.01),
    new THREE.Vector2(0.136, 0.0),
    new THREE.Vector2(0.132, 0.055),
    new THREE.Vector2(0.138, 0.115),
    new THREE.Vector2(0.152, 0.165),
    new THREE.Vector2(0.001, 0.17),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(1.06, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Athletic sculpted stylized jacket torso with chest expansion, collarbone taper,
 * gentle cloth fold/hem flare, and subtle pectoral/back contour.
 * Origin at base of upper torso (`torsoGroup`), spans y = [0 .. 0.34].
 */
export function buildSculptedTorsoGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.02),
    new THREE.Vector2(0.152, -0.008),
    new THREE.Vector2(0.158, 0.04),
    new THREE.Vector2(0.172, 0.12),
    new THREE.Vector2(0.194, 0.215),
    new THREE.Vector2(0.188, 0.275),
    new THREE.Vector2(0.122, 0.315),
    new THREE.Vector2(0.072, 0.33),
    new THREE.Vector2(0.001, 0.332),
  ];
  const main = new THREE.LatheGeometry(pts, 10);
  main.scale(1.06, 1.0, 0.67);

  const pos = main.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const chestWeight = Math.exp(-((y - 0.21) * (y - 0.21)) / 0.006);
    if (z > 0.02) {
      pos.setZ(i, z + chestWeight * 0.016);
    } else if (z < -0.02) {
      pos.setZ(i, z - chestWeight * 0.01);
    }

    if (y < 0.05) {
      const ripple = Math.cos(Math.atan2(z, x) * 6) * 0.003;
      pos.setX(i, x * (1 + ripple));
    }
  }
  main.computeVertexNormals();

  const collar = new THREE.TorusGeometry(0.088, 0.024, 5, 10);
  collar.rotateX(Math.PI / 2 + 0.12);
  collar.scale(1.08, 0.88, 1.0);
  collar.translate(0, 0.322, -0.005);

  const leftLapel = new THREE.CapsuleGeometry(0.022, 0.16, 2, 5);
  leftLapel.rotateZ(0.22);
  leftLapel.rotateX(-0.08);
  leftLapel.scale(1.1, 1.0, 0.55);
  leftLapel.translate(-0.068, 0.225, 0.118);

  const rightLapel = new THREE.CapsuleGeometry(0.022, 0.16, 2, 5);
  rightLapel.rotateZ(-0.22);
  rightLapel.rotateX(-0.08);
  rightLapel.scale(1.1, 1.0, 0.55);
  rightLapel.translate(0.068, 0.225, 0.118);

  const leftPocket = new THREE.CapsuleGeometry(0.008, 0.055, 1, 5);
  leftPocket.rotateZ(Math.PI / 2 + 0.15);
  leftPocket.translate(-0.095, 0.055, 0.105);

  const rightPocket = new THREE.CapsuleGeometry(0.008, 0.055, 1, 5);
  rightPocket.rotateZ(Math.PI / 2 - 0.15);
  rightPocket.translate(0.095, 0.055, 0.105);

  return mergeCleanGeometries([
    main,
    collar,
    leftLapel,
    rightLapel,
    leftPocket,
    rightPocket,
  ]);
}

/**
 * Inner curved shirt chest panel visible through jacket V-neck.
 */
export function buildInnerShirtGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.072, 0.066, 0.25, 8, 1, false, -0.75, 1.5);
  geo.scale(1.0, 1.0, 0.72);
  geo.translate(0, 0.195, 0.042);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted backpack shell + shoulder harness straps (merged).
 */
export function buildBackpackGeometry(): THREE.BufferGeometry {
  const shell = new THREE.SphereGeometry(0.145, 8, 6);
  shell.scale(0.86, 1.18, 0.5);
  shell.translate(0, 0.19, -0.148);

  const topFlap = new THREE.CapsuleGeometry(0.065, 0.12, 2, 5);
  topFlap.rotateZ(Math.PI / 2);
  topFlap.scale(1.0, 0.7, 0.75);
  topFlap.translate(0, 0.285, -0.152);

  const leftStrap = new THREE.TorusGeometry(0.115, 0.015, 4, 8, Math.PI * 0.92);
  leftStrap.rotateY(Math.PI / 2);
  leftStrap.rotateZ(-0.2);
  leftStrap.scale(1.0, 1.25, 1.0);
  leftStrap.translate(-0.105, 0.215, -0.015);

  const rightStrap = new THREE.TorusGeometry(0.115, 0.015, 4, 8, Math.PI * 0.92);
  rightStrap.rotateY(Math.PI / 2);
  rightStrap.rotateZ(-0.2);
  rightStrap.scale(1.0, 1.25, 1.0);
  rightStrap.translate(0.105, 0.215, -0.015);

  return mergeCleanGeometries([shell, topFlap, leftStrap, rightStrap]);
}

/**
 * Sculpted stylized human head with cranium, cheekbones, jaw taper, chin, ears, and nose.
 * Origin sits at base of skull/jawline inside `headGroup` (`y = 0` at neck-chin junction).
 * Total head height: `0.245m` (`-0.015` chin to `+0.23` crown).
 */
export function buildSculptedHeadGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.012),
    new THREE.Vector2(0.056, 0.004),
    new THREE.Vector2(0.078, 0.042),
    new THREE.Vector2(0.092, 0.095),
    new THREE.Vector2(0.097, 0.148),
    new THREE.Vector2(0.084, 0.195),
    new THREE.Vector2(0.048, 0.222),
    new THREE.Vector2(0.001, 0.23),
  ];
  const skull = new THREE.LatheGeometry(pts, 14);
  skull.scale(0.92, 1.0, 1.04);

  const pos = skull.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    if (y < 0.08 && z > 0) {
      const jawT = THREE.MathUtils.clamp((0.08 - y) / 0.09, 0, 1);
      x *= 1 - jawT * 0.28;
      z += jawT * 0.014;
    }
    if (y > 0.12 && z < 0) {
      z -= 0.008 * Math.sin(THREE.MathUtils.clamp((y - 0.12) / 0.1, 0, 1) * Math.PI);
    }
    if (y > 0.06 && y < 0.145 && z > 0.04) {
      z *= 0.94;
    }
    pos.setXYZ(i, x, y, z);
  }
  skull.computeVertexNormals();

  const leftEar = new THREE.CapsuleGeometry(0.016, 0.026, 3, 6);
  leftEar.rotateZ(0.18);
  leftEar.scale(0.6, 1.0, 0.85);
  leftEar.translate(-0.088, 0.096, -0.006);

  const rightEar = new THREE.CapsuleGeometry(0.016, 0.026, 3, 6);
  rightEar.rotateZ(-0.18);
  rightEar.scale(0.6, 1.0, 0.85);
  rightEar.translate(0.088, 0.096, -0.006);

  const nose = new THREE.CapsuleGeometry(0.011, 0.026, 3, 6);
  nose.rotateX(-0.34);
  nose.scale(0.9, 1.0, 1.05);
  nose.translate(0, 0.095, 0.092);

  return mergeCleanGeometries([skull, leftEar, rightEar, nose]);
}

/**
 * Tapered smooth neck connecting torso collar to sculpted jaw.
 */
export function buildNeckGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.05, 0.06, 0.1, 9);
  geo.translate(0, 0.045, -0.004);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted upper arm (deltoid shoulder cap -> bicep taper -> elbow).
 * Origin at shoulder pivot, extends down `-0.26m`.
 */
export function buildUpperArmGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.268),
    new THREE.Vector2(0.041, -0.255),
    new THREE.Vector2(0.046, -0.19),
    new THREE.Vector2(0.053, -0.105),
    new THREE.Vector2(0.058, -0.025),
    new THREE.Vector2(0.044, 0.018),
    new THREE.Vector2(0.001, 0.032),
  ];
  const geo = new THREE.LatheGeometry(pts, 9);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted forearm (elbow cap -> muscular forearm -> tapered sleeve cuff).
 * Origin at elbow pivot, extends down `-0.24m`.
 */
export function buildForearmGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.242),
    new THREE.Vector2(0.035, -0.235),
    new THREE.Vector2(0.04, -0.22),
    new THREE.Vector2(0.046, -0.115),
    new THREE.Vector2(0.043, -0.02),
    new THREE.Vector2(0.032, 0.012),
    new THREE.Vector2(0.001, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 9);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted mitten-style hand with curved finger arc & distinct angled thumb.
 * Origin at wrist pivot (`y = 0`), extends down `-0.115m`.
 */
export function buildHandGeometry(isRight: boolean): THREE.BufferGeometry {
  const side = isRight ? -1 : 1;

  const palm = new THREE.SphereGeometry(0.036, 7, 5);
  palm.scale(0.86, 1.18, 0.56);
  palm.translate(0, -0.042, 0.004);

  const fingers = new THREE.CapsuleGeometry(0.025, 0.042, 2, 5);
  fingers.scale(1.06, 1.0, 0.56);
  fingers.rotateX(0.16);
  fingers.translate(0, -0.088, 0.012);

  const thumb = new THREE.CapsuleGeometry(0.013, 0.034, 1, 4);
  thumb.rotateZ(side * -0.58);
  thumb.rotateX(0.28);
  thumb.translate(side * 0.028, -0.048, 0.022);

  return mergeCleanGeometries([palm, fingers, thumb]);
}

/**
 * Sleek fingerless glove wrist cuff framing the forearm-to-hand transition.
 */
export function buildGloveCuffGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.038, 0.035, 0.042, 7);
  geo.translate(0, -0.012, 0.002);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted thigh (hip joint -> quad/hamstring curve -> knee cap).
 * Origin at hip pivot, extends down `-0.42m`.
 */
export function buildThighGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.43),
    new THREE.Vector2(0.056, -0.415),
    new THREE.Vector2(0.064, -0.32),
    new THREE.Vector2(0.078, -0.16),
    new THREE.Vector2(0.082, -0.03),
    new THREE.Vector2(0.062, 0.02),
    new THREE.Vector2(0.001, 0.032),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.scale(0.95, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted calf / lower pant leg (knee -> calf muscle -> tapered boot-top cuff).
 * Origin at knee pivot, extends down `-0.38m`.
 */
export function buildCalfGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.345),
    new THREE.Vector2(0.048, -0.335),
    new THREE.Vector2(0.058, -0.22),
    new THREE.Vector2(0.065, -0.115),
    new THREE.Vector2(0.057, -0.02),
    new THREE.Vector2(0.044, 0.016),
    new THREE.Vector2(0.001, 0.024),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.scale(0.94, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted upper boot shaft + rounded toe cap.
 * Origin at ankle pivot (`y = 0` at ankle, extends down to `-0.062m` where sole meets ground).
 */
export function buildBootUpperGeometry(): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(0.052, 0.054, 0.11, 8);
  shaft.translate(0, 0.008, -0.002);

  const toeBox = new THREE.CapsuleGeometry(0.048, 0.085, 2, 6);
  toeBox.rotateX(Math.PI / 2);
  toeBox.scale(1.02, 0.72, 1.0);
  toeBox.translate(0, -0.034, 0.048);

  const heel = new THREE.SphereGeometry(0.051, 6, 5);
  heel.scale(1.0, 0.75, 1.05);
  heel.translate(0, -0.032, -0.018);

  return mergeCleanGeometries([shaft, toeBox, heel]);
}

/**
 * Distinct rubber outsole beneath boot (sits cleanly at `y = -0.08m` from ankle = `y = 0` world).
 */
export function buildBootSoleGeometry(): THREE.BufferGeometry {
  const sole = new THREE.CapsuleGeometry(0.051, 0.115, 2, 6);
  sole.rotateX(Math.PI / 2);
  sole.scale(1.06, 0.42, 1.0);
  sole.translate(0, -0.062, 0.036);
  sole.computeVertexNormals();
  return sole;
}

export interface HairBuildOutput {
  staticGeometry: THREE.BufferGeometry;
  tailGeometry: THREE.BufferGeometry | null;
  tailPivotOffset: [number, number, number];
}

/**
 * Builds one of 10 stylized smooth hairstyles (with optional articulated tail mesh
 * for spring secondary motion on `ponytail` & `longWavy`).
 * All coordinates are in `headGroup` local space.
 */
export function buildHairStyleGeometries(
  style: HairStyle,
): HairBuildOutput {
  const parts: THREE.BufferGeometry[] = [];
  let tailGeometry: THREE.BufferGeometry | null = null;
  let tailPivotOffset: [number, number, number] = [0, 0.13, -0.095];

  // Shared close-fitting skull cap base covering crown and back of skull cleanly
  const makeBaseCap = (radiusX = 0.099, radiusY = 0.098, radiusZ = 0.106, y = 0.145) => {
    const cap = new THREE.SphereGeometry(1, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62);
    cap.scale(radiusX, radiusY, radiusZ);
    cap.rotateX(-0.24);
    cap.translate(0, y, -0.01);
    return cap;
  };

  switch (style) {
    case 'buzz': {
      const cap = makeBaseCap(0.096, 0.095, 0.103, 0.142);
      const back = new THREE.SphereGeometry(0.088, 9, 6);
      back.scale(0.95, 0.92, 0.85);
      back.translate(0, 0.125, -0.025);
      parts.push(cap, back);
      break;
    }

    case 'shortCrop': {
      parts.push(makeBaseCap(0.103, 0.104, 0.112, 0.148));
      const backFade = new THREE.CapsuleGeometry(0.072, 0.04, 3, 7);
      backFade.scale(1.18, 1.0, 0.78);
      backFade.translate(0, 0.11, -0.036);
      parts.push(backFade);

      const tuftSpecs: [number, number, number, number, number, number][] = [
        [-0.036, 0.212, 0.056, 0.028, 0.055, -0.55],
        [0.0, 0.222, 0.064, 0.032, 0.062, -0.68],
        [0.038, 0.21, 0.054, 0.028, 0.052, -0.5],
      ];
      for (const [x, y, z, r, l, rx] of tuftSpecs) {
        const tuft = new THREE.CapsuleGeometry(r, l, 2, 6);
        tuft.rotateX(rx);
        tuft.translate(x, y, z);
        parts.push(tuft);
      }
      break;
    }

    case 'sidePart': {
      parts.push(makeBaseCap(0.104, 0.102, 0.113, 0.148));
      const backCrown = new THREE.SphereGeometry(0.094, 9, 7);
      backCrown.scale(1.0, 0.96, 0.92);
      backCrown.translate(0, 0.132, -0.026);
      parts.push(backCrown);

      const mainSwoop = new THREE.CapsuleGeometry(0.042, 0.105, 3, 7);
      mainSwoop.rotateZ(-1.05);
      mainSwoop.rotateY(0.28);
      mainSwoop.rotateX(-0.22);
      mainSwoop.scale(1.0, 1.0, 0.72);
      mainSwoop.translate(0.018, 0.216, 0.046);
      parts.push(mainSwoop);

      const frontLock = new THREE.CapsuleGeometry(0.024, 0.065, 2, 6);
      frontLock.rotateZ(-0.62);
      frontLock.rotateX(-0.55);
      frontLock.translate(0.056, 0.186, 0.072);
      parts.push(frontLock);

      const leftTemple = new THREE.CapsuleGeometry(0.02, 0.048, 2, 5);
      leftTemple.rotateZ(0.18);
      leftTemple.translate(-0.086, 0.142, 0.024);
      parts.push(leftTemple);
      break;
    }

    case 'slickBack': {
      parts.push(makeBaseCap(0.104, 0.108, 0.115, 0.15));
      for (let i = -2; i <= 2; i++) {
        const ridge = new THREE.CapsuleGeometry(0.026, 0.125, 2, 6);
        ridge.rotateX(1.18);
        ridge.rotateY(i * 0.14);
        ridge.translate(i * 0.028, 0.218 - Math.abs(i) * 0.008, 0.005);
        parts.push(ridge);
      }
      const nape = new THREE.CapsuleGeometry(0.068, 0.05, 3, 7);
      nape.scale(1.12, 1.0, 0.65);
      nape.translate(0, 0.102, -0.055);
      parts.push(nape);
      break;
    }

    case 'undercut': {
      parts.push(makeBaseCap(0.097, 0.095, 0.104, 0.142));
      const topWave = new THREE.CapsuleGeometry(0.058, 0.115, 3, 7);
      topWave.rotateX(1.22);
      topWave.scale(1.15, 1.0, 0.85);
      topWave.translate(0.008, 0.232, 0.02);
      parts.push(topWave);

      const frontCrest = new THREE.CapsuleGeometry(0.036, 0.07, 2, 6);
      frontCrest.rotateZ(-0.45);
      frontCrest.rotateX(-0.85);
      frontCrest.translate(0.022, 0.236, 0.072);
      parts.push(frontCrest);
      break;
    }

    case 'curlyAfro': {
      parts.push(makeBaseCap(0.114, 0.114, 0.12, 0.152));
      const curlOffsets: [number, number, number, number][] = [
        [0, 0.246, 0.012, 0.068],
        [-0.068, 0.214, 0.012, 0.062],
        [0.068, 0.214, 0.012, 0.062],
        [-0.088, 0.155, -0.018, 0.056],
        [0.088, 0.155, -0.018, 0.056],
        [0, 0.195, -0.084, 0.072],
        [0, 0.118, -0.092, 0.06],
      ];
      for (const [x, y, z, r] of curlOffsets) {
        const puff = new THREE.SphereGeometry(r, 7, 5);
        puff.translate(x, y, z);
        parts.push(puff);
      }
      break;
    }

    case 'ponytail': {
      parts.push(makeBaseCap(0.102, 0.101, 0.11, 0.146));
      const backPull = new THREE.SphereGeometry(0.088, 9, 7);
      backPull.scale(0.98, 0.94, 0.92);
      backPull.translate(0, 0.132, -0.03);
      parts.push(backPull);

      const band = new THREE.TorusGeometry(0.032, 0.009, 5, 9);
      band.rotateX(0.35);
      band.translate(0, 0.155, -0.105);
      parts.push(band);

      tailPivotOffset = [0, 0.155, -0.106];
      const tailUpper = new THREE.CapsuleGeometry(0.033, 0.095, 3, 7);
      tailUpper.rotateX(0.32);
      tailUpper.translate(0, -0.052, -0.028);
      const tailTip = new THREE.ConeGeometry(0.032, 0.09, 7);
      tailTip.rotateX(Math.PI + 0.25);
      tailTip.translate(0, -0.13, -0.048);
      tailGeometry = mergeCleanGeometries([tailUpper, tailTip]);
      break;
    }

    case 'bun': {
      parts.push(makeBaseCap(0.102, 0.101, 0.11, 0.146));
      const backPull = new THREE.SphereGeometry(0.088, 9, 7);
      backPull.scale(0.98, 0.94, 0.92);
      backPull.translate(0, 0.132, -0.03);
      parts.push(backPull);

      const bun = new THREE.SphereGeometry(0.055, 9, 7);
      bun.scale(1.02, 0.9, 1.02);
      bun.translate(0, 0.215, -0.086);
      parts.push(bun);
      break;
    }

    case 'bobCut': {
      parts.push(makeBaseCap(0.108, 0.106, 0.115, 0.15));
      const backShell = new THREE.CylinderGeometry(0.102, 0.112, 0.14, 10, 1, false, Math.PI * 0.24, Math.PI * 1.52);
      backShell.scale(1.0, 1.0, 1.04);
      backShell.translate(0, 0.085, -0.015);
      parts.push(backShell);

      const leftBang = new THREE.CapsuleGeometry(0.025, 0.085, 2, 6);
      leftBang.rotateZ(0.12);
      leftBang.rotateX(-0.18);
      leftBang.translate(-0.082, 0.128, 0.052);
      parts.push(leftBang);

      const rightBang = new THREE.CapsuleGeometry(0.025, 0.085, 2, 6);
      rightBang.rotateZ(-0.12);
      rightBang.rotateX(-0.18);
      rightBang.translate(0.082, 0.128, 0.052);
      parts.push(rightBang);
      break;
    }

    case 'longWavy': {
      parts.push(makeBaseCap(0.106, 0.105, 0.114, 0.15));
      const leftSide = new THREE.CapsuleGeometry(0.026, 0.135, 3, 6);
      leftSide.rotateZ(0.08);
      leftSide.rotateX(-0.12);
      leftSide.translate(-0.086, 0.095, 0.036);
      parts.push(leftSide);

      const rightSide = new THREE.CapsuleGeometry(0.026, 0.135, 3, 6);
      rightSide.rotateZ(-0.08);
      rightSide.rotateX(-0.12);
      rightSide.translate(0.086, 0.095, 0.036);
      parts.push(rightSide);

      tailPivotOffset = [0, 0.145, -0.075];
      const backCenter = new THREE.CapsuleGeometry(0.068, 0.16, 3, 7);
      backCenter.scale(1.32, 1.0, 0.56);
      backCenter.rotateX(0.14);
      backCenter.translate(0, -0.095, -0.015);
      const backWaveTip = new THREE.CapsuleGeometry(0.058, 0.09, 3, 6);
      backWaveTip.scale(1.28, 1.0, 0.5);
      backWaveTip.rotateX(0.2);
      backWaveTip.translate(0, -0.185, -0.03);
      tailGeometry = mergeCleanGeometries([backCenter, backWaveTip]);
      break;
    }
  }

  return {
    staticGeometry: mergeCleanGeometries(parts),
    tailGeometry,
    tailPivotOffset,
  };
}
