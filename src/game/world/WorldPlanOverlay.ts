import * as THREE from 'three';
import { CHUNK_SIZE } from './ChunkRecipe';
import { PHONIX_ROAD_GRAPH } from './RoadGraph';
import { UNDERGROUND_VOLUMES } from './UndergroundPlan';
import { WORLD_DISTRICTS, WORLD_MASTER_BOUNDS } from './WorldPlan';

/**
 * Developer debug wireframe overlay visualizing the World Master Plan & Underground Layer in 3D:
 * - Active district boundary polygons (cyan)
 * - Reserved expansion district plots (amber)
 * - Unified road graph edges (emerald / yellow for skyway links)
 * - 256m streaming chunk grid (subtle slate)
 * - Underground Layer volumes & vertical shafts (depth-tested false, toggleable separately)
 */
export class WorldPlanOverlay {
  public readonly root = new THREE.Group();
  private readonly undergroundGroup = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private visibleState = false;
  private undergroundVisible = false;
  private built = false;
  private undergroundBuilt = false;

  constructor(private readonly scene: THREE.Scene) {
    this.root.name = 'WorldPlanOverlay';
    this.undergroundGroup.name = 'UndergroundLayerOverlay';
    this.undergroundGroup.visible = false;
    this.root.visible = false;
    this.root.add(this.undergroundGroup);
  }

  public isVisible(): boolean {
    return this.visibleState;
  }

  public isUndergroundVisible(): boolean {
    return this.undergroundVisible;
  }

  public setVisible(show: boolean): void {
    this.visibleState = show;
    if (show && !this.built) {
      this.build();
    }
    this.root.visible = this.visibleState || this.undergroundVisible;
    if (this.root.visible && !this.root.parent) {
      this.scene.add(this.root);
    }
  }

  public setUndergroundVisible(show: boolean): void {
    this.undergroundVisible = show;
    if (show && !this.undergroundBuilt) {
      this.buildUnderground();
    }
    this.undergroundGroup.visible = show;
    this.root.visible = this.visibleState || this.undergroundVisible;
    if (this.root.visible && !this.root.parent) {
      this.scene.add(this.root);
    }
  }

  public toggle(): boolean {
    this.setVisible(!this.visibleState);
    return this.visibleState;
  }

  public toggleUnderground(): boolean {
    this.setUndergroundVisible(!this.undergroundVisible);
    return this.undergroundVisible;
  }

  private addLines(
    targetGroup: THREE.Group,
    verts: number[],
    colorHex: number,
    opacity: number,
  ): void {
    if (verts.length === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: opacity < 1,
      opacity,
      depthTest: false,
    });
    const segs = new THREE.LineSegments(geo, mat);
    segs.renderOrder = 998;
    segs.frustumCulled = false;
    targetGroup.add(segs);
    this.geos.push(geo);
    this.mats.push(mat);
  }

  private build(): void {
    if (this.built) return;
    this.built = true;

    const activeVerts: number[] = [];
    const reservedVerts: number[] = [];
    const polyY = 26;

    for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
      const d = WORLD_DISTRICTS[i];
      const target = d.status === 'reserved' ? reservedVerts : activeVerts;
      const poly = d.polygon;
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        target.push(a.x, polyY, a.z, b.x, polyY, b.z);
        target.push(a.x, 0, a.z, a.x, polyY, a.z);
      }
    }
    this.addLines(this.root, activeVerts, 0x38bdf8, 0.85);
    this.addLines(this.root, reservedVerts, 0xf59e0b, 0.85);

    const roadVerts: number[] = [];
    const skywayVerts: number[] = [];
    const edges = PHONIX_ROAD_GRAPH.getEdges();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const tgt = e.def.skywayLink ? skywayVerts : roadVerts;
      const pts = e.points;
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k];
        const b = pts[k + 1];
        tgt.push(a.x, a.y + 18, a.z, b.x, b.y + 18, b.z);
      }
    }
    this.addLines(this.root, roadVerts, 0x34d399, 0.72);
    this.addLines(this.root, skywayVerts, 0xfacc15, 0.92);

    const gridVerts: number[] = [];
    const minX = WORLD_MASTER_BOUNDS.minX;
    const maxX = WORLD_MASTER_BOUNDS.maxX;
    const minZ = WORLD_MASTER_BOUNDS.minZ;
    const maxZ = WORLD_MASTER_BOUNDS.maxZ;
    const gy = 10;
    for (let x = minX; x <= maxX; x += CHUNK_SIZE) {
      gridVerts.push(x, gy, minZ, x, gy, maxZ);
    }
    for (let z = minZ; z <= maxZ; z += CHUNK_SIZE) {
      gridVerts.push(minX, gy, z, maxX, gy, z);
    }
    this.addLines(this.root, gridVerts, 0x64748b, 0.25);

    if (!this.root.parent) {
      this.scene.add(this.root);
    }
  }

  private buildUnderground(): void {
    if (this.undergroundBuilt) return;
    this.undergroundBuilt = true;

    for (const v of UNDERGROUND_VOLUMES) {
      // Draw surface-projected ghost outline at y=4 AND real 3D box at [minY..maxY]
      const verts: number[] = [];
      const x0 = v.minX;
      const x1 = v.maxX;
      const z0 = v.minZ;
      const z1 = v.maxZ;
      const y0 = v.minY;
      const y1 = v.maxY;
      const ghostY = 4;

      // Bottom & top rings
      const addRect = (ry: number) => {
        verts.push(
          x0, ry, z0, x1, ry, z0,
          x1, ry, z0, x1, ry, z1,
          x1, ry, z1, x0, ry, z1,
          x0, ry, z1, x0, ry, z0,
        );
      };
      addRect(y0);
      addRect(y1);
      addRect(ghostY);

      // Vertical box edges
      verts.push(
        x0, y0, z0, x0, y1, z0,
        x1, y0, z0, x1, y1, z0,
        x1, y0, z1, x1, y1, z1,
        x0, y0, z1, x0, y1, z1,
      );

      // Entrance riser pin connecting volume center to surface entrance
      verts.push(
        v.entrancePos.x, y1, v.entrancePos.z,
        v.entrancePos.x, Math.max(v.entrancePos.y + 12, 12), v.entrancePos.z,
      );

      this.addLines(this.undergroundGroup, verts, v.colorHex, 0.92);
    }

    if (!this.root.parent) {
      this.scene.add(this.root);
    }
  }

  public dispose(): void {
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
