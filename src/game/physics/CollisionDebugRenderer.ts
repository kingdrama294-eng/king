import * as THREE from 'three';
import { ColliderBox } from '../types';
import { SkywayValidationReport } from '../world/SkywayRoute';
import { CollisionWorld } from './CollisionWorld';

const ROAD_COLOR = 0x22c55e; // Green: road / deck / bridge / tunnel floor
const VEHICLE_COLOR = 0x3b82f6; // Blue: vehicles
const PROP_COLOR = 0xeab308; // Yellow: props / barriers / lamps / gantries / cables
const PROBLEM_COLOR = 0xef4444; // Red: validator problems (gaps / corridor violations)

const BOX_EDGES: readonly [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const _c = new THREE.Color();

function classifyColliderColor(box: ColliderBox, problemIds: Set<string>): number {
  if (problemIds.has(box.id)) return PROBLEM_COLOR;
  const tag = box.tag ?? '';
  if (
    tag === 'skyway-vehicle' ||
    tag === 'vehicle' ||
    box.id.includes('vehicle') ||
    box.id.includes('skyway-car')
  ) {
    return VEHICLE_COLOR;
  }
  if (
    tag === 'skyway' ||
    tag === 'skyway-deck' ||
    tag === 'skyway-tunnel-floor' ||
    tag === 'skyway-tunnel-roof' ||
    tag === 'bridge' ||
    tag === 'road' ||
    tag === 'ramp' ||
    tag === 'overpass' ||
    tag === 'tunnel-floor'
  ) {
    return ROAD_COLOR;
  }
  return PROP_COLOR;
}

/**
 * Developer debug wireframe visualizer for CollisionWorld & Skyway Validator problems.
 * Uses a single pooled LineSegments buffer geometry rebuilt only when toggled or moved >18m.
 */
export class CollisionDebugRenderer {
  public readonly root = new THREE.Group();
  public enabled = false;

  private readonly maxSegments = 4800;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.LineBasicMaterial;
  private readonly lines: THREE.LineSegments;
  private readonly problemIds = new Set<string>();
  private readonly problemMarkersGroup = new THREE.Group();
  private lastBuildPos = new THREE.Vector3(1e9, 1e9, 1e9);
  private rebuildTimer = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'CollisionDebugWireframes';
    this.root.visible = false;

    this.positions = new Float32Array(this.maxSegments * 2 * 3);
    this.colors = new Float32Array(this.maxSegments * 2 * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setDrawRange(0, 0);

    this.mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthTest: true,
    });
    this.lines = new THREE.LineSegments(this.geo, this.mat);
    this.lines.frustumCulled = false;

    this.root.add(this.lines, this.problemMarkersGroup);
    scene.add(this.root);
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    this.root.visible = on || this.problemMarkersGroup.children.length > 0;
    this.lines.visible = on;
    if (on) {
      this.lastBuildPos.set(1e9, 1e9, 1e9);
    }
  }

  public setValidationReport(report: SkywayValidationReport | null): void {
    this.problemIds.clear();
    while (this.problemMarkersGroup.children.length > 0) {
      const ch = this.problemMarkersGroup.children.pop()!;
      if (ch instanceof THREE.Mesh) {
        ch.geometry.dispose();
        (ch.material as THREE.Material).dispose();
      }
    }

    if (report) {
      const markerGeo = new THREE.SphereGeometry(2.2, 8, 8);
      const markerMat = new THREE.MeshBasicMaterial({
        color: PROBLEM_COLOR,
        wireframe: true,
        transparent: true,
        opacity: 0.9,
      });
      for (const d of report.disconnectedPairs) {
        const m = new THREE.Mesh(markerGeo.clone(), markerMat.clone());
        m.position.set(d.position.x, d.position.y + 2.0, d.position.z);
        this.problemMarkersGroup.add(m);
      }
      for (const v of report.corridorViolations) {
        this.problemIds.add(v.id);
        const m = new THREE.Mesh(markerGeo.clone(), markerMat.clone());
        m.position.set(v.position.x, Math.max(v.position.y, 12), v.position.z);
        this.problemMarkersGroup.add(m);
      }
      markerGeo.dispose();
      markerMat.dispose();
    }

    this.root.visible = this.enabled || this.problemMarkersGroup.children.length > 0;
    this.lastBuildPos.set(1e9, 1e9, 1e9);
  }

  public update(dt: number, collision: CollisionWorld, playerPos: THREE.Vector3): void {
    if (!this.enabled) return;
    this.rebuildTimer += dt;
    const movedSq = playerPos.distanceToSquared(this.lastBuildPos);
    if (movedSq < 14 * 14 && this.rebuildTimer < 0.25) return;
    this.rebuildTimer = 0;
    this.lastBuildPos.copy(playerPos);

    const nearby = collision.queryCollidersInRadius(playerPos.x, playerPos.z, 190);
    let segIdx = 0;
    const verts: [number, number, number][] = new Array(8);
    for (let k = 0; k < 8; k++) verts[k] = [0, 0, 0];

    for (let i = 0; i < nearby.length && segIdx + 12 <= this.maxSegments; i++) {
      const b = nearby[i];
      _c.setHex(classifyColliderColor(b, this.problemIds));

      if (
        b.yaw !== undefined &&
        b.yaw !== 0 &&
        b.cx !== undefined &&
        b.cz !== undefined &&
        b.halfW !== undefined &&
        b.halfD !== undefined
      ) {
        const cos = Math.cos(b.yaw);
        const sin = Math.sin(b.yaw);
        const corners: [number, number][] = [
          [-b.halfW, -b.halfD],
          [b.halfW, -b.halfD],
          [b.halfW, b.halfD],
          [-b.halfW, b.halfD],
        ];
        for (let k = 0; k < 4; k++) {
          const lx = corners[k][0];
          const lz = corners[k][1];
          const wx = b.cx + lx * cos + lz * sin;
          const wz = b.cz - lx * sin + lz * cos;
          verts[k][0] = wx;
          verts[k][1] = b.minY;
          verts[k][2] = wz;
          verts[k + 4][0] = wx;
          verts[k + 4][1] = b.maxY;
          verts[k + 4][2] = wz;
        }
      } else {
        verts[0][0] = b.minX; verts[0][1] = b.minY; verts[0][2] = b.minZ;
        verts[1][0] = b.maxX; verts[1][1] = b.minY; verts[1][2] = b.minZ;
        verts[2][0] = b.maxX; verts[2][1] = b.minY; verts[2][2] = b.maxZ;
        verts[3][0] = b.minX; verts[3][1] = b.minY; verts[3][2] = b.maxZ;
        verts[4][0] = b.minX; verts[4][1] = b.maxY; verts[4][2] = b.minZ;
        verts[5][0] = b.maxX; verts[5][1] = b.maxY; verts[5][2] = b.minZ;
        verts[6][0] = b.maxX; verts[6][1] = b.maxY; verts[6][2] = b.maxZ;
        verts[7][0] = b.minX; verts[7][1] = b.maxY; verts[7][2] = b.maxZ;
      }

      for (let e = 0; e < 12; e++) {
        const [a, d] = BOX_EDGES[e];
        const base = segIdx * 6;
        this.positions[base] = verts[a][0];
        this.positions[base + 1] = verts[a][1];
        this.positions[base + 2] = verts[a][2];
        this.positions[base + 3] = verts[d][0];
        this.positions[base + 4] = verts[d][1];
        this.positions[base + 5] = verts[d][2];
        this.colors[base] = _c.r;
        this.colors[base + 1] = _c.g;
        this.colors[base + 2] = _c.b;
        this.colors[base + 3] = _c.r;
        this.colors[base + 4] = _c.g;
        this.colors[base + 5] = _c.b;
        segIdx++;
      }
    }

    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, segIdx * 2);
  }

  public dispose(): void {
    this.setValidationReport(null);
    if (this.root.parent) this.root.parent.remove(this.root);
    this.geo.dispose();
    this.mat.dispose();
  }
}
