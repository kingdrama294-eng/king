import * as THREE from 'three';

let _paintGradientTex: THREE.CanvasTexture | null = null;
let _glassGradientTex: THREE.CanvasTexture | null = null;
let _rainBeadTex: THREE.CanvasTexture | null = null;
let _aoBlobTex: THREE.CanvasTexture | null = null;

/**
 * Tiny shared vertical paint gradient (4x64) that gives clearcoat bodies
 * a subtle sky-lit upper flank and deeper lower skirt with zero heavy textures.
 */
export function getSharedVehiclePaintGradientTex(): THREE.CanvasTexture {
  if (_paintGradientTex) return _paintGradientTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0.0, '#ffffff');
    g.addColorStop(0.28, '#f6f8fb');
    g.addColorStop(0.55, '#dfe5ee');
    g.addColorStop(0.82, '#c6cfdc');
    g.addColorStop(1.0, '#adb7c6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  _paintGradientTex = tex;
  return tex;
}

/**
 * Tiny shared tinted glass reflection gradient (4x64) for wide canopies.
 */
export function getSharedVehicleGlassGradientTex(): THREE.CanvasTexture {
  if (_glassGradientTex) return _glassGradientTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0.0, '#6aa8d6');
    g.addColorStop(0.22, '#2d577c');
    g.addColorStop(0.52, '#10243a');
    g.addColorStop(0.76, '#1a3652');
    g.addColorStop(1.0, '#091524');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _glassGradientTex = tex;
  return tex;
}

/**
 * Cheap procedural raindrop/beading alpha & subtle sheen texture (64x64).
 */
export function getSharedRainBeadTex(): THREE.CanvasTexture {
  if (_rainBeadTex) return _rainBeadTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    // Deterministic rain droplets & micro streaks
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 37) % 60) + 2;
      const ry = ((i * 53) % 60) + 2;
      const r = 0.8 + (i % 3) * 0.55;
      ctx.fillStyle = 'rgba(210, 235, 255, 0.42)';
      ctx.beginPath();
      ctx.ellipse(rx, ry, r, r * 1.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(rx - r * 0.25, ry - r * 0.35, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  _rainBeadTex = tex;
  return tex;
}

/**
 * Cheap radial contact AO blob texture (64x64) painted softly under vehicles.
 */
export function getSharedVehicleAoBlobTex(): THREE.CanvasTexture {
  if (_aoBlobTex) return _aoBlobTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
    g.addColorStop(0.0, 'rgba(3, 6, 12, 0.72)');
    g.addColorStop(0.55, 'rgba(3, 6, 12, 0.42)');
    g.addColorStop(0.85, 'rgba(3, 6, 12, 0.14)');
    g.addColorStop(1.0, 'rgba(3, 6, 12, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _aoBlobTex = tex;
  return tex;
}

/**
 * Creates a smooth bevelled side-profile extrusion oriented so that:
 * - profile X maps to vehicle Z (+Z = front nose)
 * - profile Y maps to vehicle Y (+Y = up)
 * - extrusion thickness is centered on vehicle X (width)
 */
export function createSideProfileExtrude(
  profile: [number, number][],
  width: number,
  options?: {
    bevelThickness?: number;
    bevelSize?: number;
    bevelSegments?: number;
    curveSegments?: number;
    smoothCurves?: boolean;
  },
): THREE.BufferGeometry {
  const bevelT = options?.bevelThickness ?? Math.min(0.11, width * 0.06);
  const bevelS = options?.bevelSize ?? Math.min(0.09, width * 0.05);
  const bevelSeg = Math.min(options?.bevelSegments ?? 1, 1);
  const curveSeg = Math.min(options?.curveSegments ?? 2, 2);
  const coreDepth = Math.max(0.04, width - bevelT * 2);

  const shape = new THREE.Shape();
  if (profile.length < 3) {
    shape.moveTo(-1, 0);
    shape.lineTo(1, 0);
    shape.lineTo(1, 1);
    shape.lineTo(-1, 1);
  } else if (options?.smoothCurves !== false) {
    // Smooth closed spline through profile points
    const n = profile.length;
    const mid = (a: [number, number], b: [number, number]): [number, number] => [
      (a[0] + b[0]) * 0.5,
      (a[1] + b[1]) * 0.5,
    ];
    const start = mid(profile[n - 1], profile[0]);
    shape.moveTo(start[0], start[1]);
    for (let i = 0; i < n; i++) {
      const curr = profile[i];
      const next = profile[(i + 1) % n];
      const m = mid(curr, next);
      shape.quadraticCurveTo(curr[0], curr[1], m[0], m[1]);
    }
  } else {
    shape.moveTo(profile[0][0], profile[0][1]);
    for (let i = 1; i < profile.length; i++) {
      shape.lineTo(profile[i][0], profile[i][1]);
    }
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: bevelSeg > 0 && (bevelT > 0 || bevelS > 0),
    bevelThickness: bevelT,
    bevelSize: bevelS,
    bevelSegments: bevelSeg,
    curveSegments: curveSeg,
  });

  // Center extrusion depth on Z before rotating so X->Z (+front), Z->-X
  geo.translate(0, 0, -coreDepth * 0.5);
  // Rotate around Y by -PI/2 so shape +X maps to world +Z (vehicle nose!)
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a rounded capsule-like bevelled bar (great for bumpers, cargo pods, spoilers, light bars).
 */
export function createRoundedBarGeo(
  width: number,
  height: number,
  depth: number,
  radius = 0.08,
  segments = 1,
): THREE.BufferGeometry {
  const seg = Math.min(segments, 1);
  const r = Math.min(radius, width * 0.28, height * 0.28, depth * 0.3);
  const bevelS = r * 0.72;
  const hw = Math.max(0.005, width * 0.5 - bevelS);
  const hh = Math.max(0.005, height * 0.5 - bevelS);
  const cr = Math.min(r * 0.55, hw * 0.65, hh * 0.65);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const core = Math.max(0.01, depth - r * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: core,
    bevelEnabled: seg > 0,
    bevelThickness: r,
    bevelSize: bevelS,
    bevelSegments: seg,
    curveSegments: 1,
  });
  geo.translate(0, 0, -core * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a tapered smooth hull profile (used for sleek boats & flying-car fuselages)
 * where cross-sections are lofted along Z from stern (-halfLen) to bow (+halfLen).
 */
export function createLoftedHullGeo(
  stations: { z: number; halfW: number; bottomY: number; topY: number; chineRatio?: number }[],
  ringSegs = 8,
): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringVertCount = ringSegs + 1;

  const zMin = stations[0].z;
  const zMax = stations[stations.length - 1].z;
  const zSpan = Math.max(0.01, zMax - zMin);

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const chine = st.chineRatio ?? 0.55;
    const midY = (st.bottomY + st.topY) * 0.5;
    const halfH = Math.max(0.01, (st.topY - st.bottomY) * 0.5);
    const vCoord = (st.z - zMin) / zSpan;

    for (let r = 0; r <= ringSegs; r++) {
      const a = (r / ringSegs) * Math.PI * 2;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      // Superellipse-like sleek hull cross-section (slightly fuller upper deck, tapered keel)
      const ySign = cosA >= 0 ? 1 : -1;
      const yMag = Math.pow(Math.abs(cosA), cosA >= 0 ? 0.72 : 1.05);
      const xScale = cosA < 0 ? 1.0 - (1.0 - chine) * Math.abs(cosA) * 0.55 : 0.96;
      const x = sinA * st.halfW * xScale;
      const y = midY + ySign * halfH * yMag;
      verts.push(x, y, st.z);
      uvs.push(r / ringSegs, vCoord);
    }
  }

  for (let s = 0; s < stations.length - 1; s++) {
    const baseA = s * ringVertCount;
    const baseB = (s + 1) * ringVertCount;
    for (let r = 0; r < ringSegs; r++) {
      const i0 = baseA + r;
      const i1 = baseA + r + 1;
      const i2 = baseB + r;
      const i3 = baseB + r + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  // Cap stern & bow
  const sternCenterIdx = verts.length / 3;
  verts.push(0, (stations[0].bottomY + stations[0].topY) * 0.5, stations[0].z);
  uvs.push(0.5, 0);
  for (let r = 0; r < ringSegs; r++) {
    indices.push(sternCenterIdx, r + 1, r);
  }

  const lastSt = stations[stations.length - 1];
  const bowBase = (stations.length - 1) * ringVertCount;
  const bowCenterIdx = verts.length / 3;
  verts.push(0, (lastSt.bottomY + lastSt.topY) * 0.5, lastSt.z);
  uvs.push(0.5, 1);
  for (let r = 0; r < ringSegs; r++) {
    indices.push(bowCenterIdx, bowBase + r, bowBase + r + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Counts triangles in any BufferGeometry or Object3D hierarchy (excluding instancing multiplier).
 */
export function countObjectTriangles(obj: THREE.Object3D): number {
  let total = 0;
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const g = mesh.geometry;
    if (g.index) {
      total += Math.floor(g.index.count / 3);
    } else if (g.attributes.position) {
      total += Math.floor(g.attributes.position.count / 3);
    }
  });
  return total;
}

/**
 * Normalizes a geometry so it is non-indexed and has normals & UVs before mergeGeometries().
 */
export function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

/**
 * Creates a smooth bevelled aero light bar spanning the front or rear fascia.
 */
export function createLightBarGeo(
  spanWidth: number,
  height = 0.055,
  depth = 0.06,
): THREE.BufferGeometry {
  return createRoundedBarGeo(spanWidth, height, depth, Math.min(height, depth) * 0.42, 1);
}
