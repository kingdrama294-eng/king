import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ColliderBox } from '../types';
import { NightGlowPool } from './NightGlowPool';

// Positioned at the bay shoreline edge between Harbor and Downtown South
export const STORM_DRAINS_ENTRY_X = -318;
export const STORM_DRAINS_ENTRY_Z = 422;
export const STORM_DRAINS_FLOOR_Y = 0.2;
export const STORM_DRAINS_WIDTH = 24;
export const STORM_DRAINS_LENGTH = 84; // Runs North (+Z goes toward bay, -Z goes inland under city)
export const STORM_DRAINS_CEIL_Y = 8.4; // Low ceiling: no flying allowed inside!

export interface ElectrifiedWaterZone {
  id: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  minZ: number;
  maxZ: number;
  active: boolean;
  phaseOffset: number;
}

/**
 * Permanent open-world location: THE STORM DRAINS.
 * Huge concrete storm drain tunnel system at the edge of the bay with a large
 * grated entrance the player can walk into. Inside: shallow water floor, rusted
 * pipes, hanging cables, dim yellow work lights, and timed electrified water
 * hazards used in Mission 4 Part B.
 */
export class StormDrainsBuilder {
  public readonly root = new THREE.Group();
  public readonly electricZones: ElectrifiedWaterZone[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly colliderIds: string[] = [];
  private readonly workLightBulbs: THREE.MeshBasicMaterial[] = [];
  private readonly tunnelLights: THREE.Light[] = [];
  private tunnelLightsActive = false;
  private elapsed = 0;
  private hazardsActive = false;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'StormDrainsPermanent';
    this.root.position.set(STORM_DRAINS_ENTRY_X, STORM_DRAINS_FLOOR_Y, STORM_DRAINS_ENTRY_Z);
    scene.add(this.root);

    this.buildConcreteTunnel();
    this.buildGratedBayEntrance();
    this.buildPipesCablesAndWorkLights();
    this.buildElectrifiedWaterZones();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  private addCollider(box: ColliderBox): void {
    this.colliderIds.push(box.id);
    this.collision.addBox(box);
  }

  private buildConcreteTunnel(): void {
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f464e,
        roughness: 0.92,
        metalness: 0.08,
      }),
    );
    const darkWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262c34,
        roughness: 0.94,
        metalness: 0.05,
      }),
    );
    const waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e4756,
        emissive: 0x083344,
        emissiveIntensity: 0.35,
        roughness: 0.14,
        metalness: 0.55,
        transparent: true,
        opacity: 0.82,
      }),
    );

    const halfW = STORM_DRAINS_WIDTH * 0.5;
    const len = STORM_DRAINS_LENGTH;
    const centerZ = -len * 0.5;

    // Solid concrete base slab
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH + 4, 0.5, len + 8)),
      darkWallMat,
    );
    floor.position.set(0, -0.25, centerZ);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Shallow murky water sheet covering the tunnel floor
    const water = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(STORM_DRAINS_WIDTH - 1.2, len)),
      waterMat,
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.18, centerZ);
    this.root.add(water);

    // Left / Right side walkways slightly raised above water
    const ledgeGeo = this.trackGeo(new THREE.BoxGeometry(2.4, 0.55, len));
    for (const sx of [-1, 1]) {
      const ledge = new THREE.Mesh(ledgeGeo, concreteMat);
      ledge.position.set(sx * (halfW - 1.2), 0.28, centerZ);
      this.root.add(ledge);
    }

    // Thick side walls + back seal wall + low concrete ceiling
    const wallGeo = this.trackGeo(new THREE.BoxGeometry(1.4, STORM_DRAINS_CEIL_Y + 0.8, len));
    const leftWall = new THREE.Mesh(wallGeo, concreteMat);
    leftWall.position.set(-halfW - 0.5, STORM_DRAINS_CEIL_Y * 0.5, centerZ);
    const rightWall = new THREE.Mesh(wallGeo, concreteMat);
    rightWall.position.set(halfW + 0.5, STORM_DRAINS_CEIL_Y * 0.5, centerZ);
    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH + 3, STORM_DRAINS_CEIL_Y + 1, 1.5)),
      darkWallMat,
    );
    backWall.position.set(0, STORM_DRAINS_CEIL_Y * 0.5, -len);
    const ceiling = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH + 3, 1.2, len + 2)),
      concreteMat,
    );
    ceiling.position.set(0, STORM_DRAINS_CEIL_Y + 0.4, centerZ);
    this.root.add(leftWall, rightWall, backWall, ceiling);

    // Structural concrete ribs every 14m
    const ribGeoTop = this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH, 1.0, 1.4));
    const ribGeoSide = this.trackGeo(new THREE.BoxGeometry(1.2, STORM_DRAINS_CEIL_Y, 1.4));
    for (let z = -8; z > -len + 4; z -= 14) {
      const top = new THREE.Mesh(ribGeoTop, darkWallMat);
      top.position.set(0, STORM_DRAINS_CEIL_Y - 0.45, z);
      const lRib = new THREE.Mesh(ribGeoSide, darkWallMat);
      lRib.position.set(-halfW + 0.6, STORM_DRAINS_CEIL_Y * 0.5, z);
      const rRib = new THREE.Mesh(ribGeoSide, darkWallMat);
      rRib.position.set(halfW - 0.6, STORM_DRAINS_CEIL_Y * 0.5, z);
      this.root.add(top, lRib, rRib);
    }

    // Colliders for tunnel walls, back wall, and ceiling
    this.addCollider({
      id: 'storm-drains-west-wall',
      minX: STORM_DRAINS_ENTRY_X - halfW - 1.2,
      maxX: STORM_DRAINS_ENTRY_X - halfW + 0.2,
      minY: STORM_DRAINS_FLOOR_Y,
      maxY: STORM_DRAINS_FLOOR_Y + STORM_DRAINS_CEIL_Y + 1,
      minZ: STORM_DRAINS_ENTRY_Z - len,
      maxZ: STORM_DRAINS_ENTRY_Z,
      blockCamera: true,
      tag: 'wall',
    });
    this.addCollider({
      id: 'storm-drains-east-wall',
      minX: STORM_DRAINS_ENTRY_X + halfW - 0.2,
      maxX: STORM_DRAINS_ENTRY_X + halfW + 1.2,
      minY: STORM_DRAINS_FLOOR_Y,
      maxY: STORM_DRAINS_FLOOR_Y + STORM_DRAINS_CEIL_Y + 1,
      minZ: STORM_DRAINS_ENTRY_Z - len,
      maxZ: STORM_DRAINS_ENTRY_Z,
      blockCamera: true,
      tag: 'wall',
    });
    this.addCollider({
      id: 'storm-drains-back-wall',
      minX: STORM_DRAINS_ENTRY_X - halfW - 1,
      maxX: STORM_DRAINS_ENTRY_X + halfW + 1,
      minY: STORM_DRAINS_FLOOR_Y,
      maxY: STORM_DRAINS_FLOOR_Y + STORM_DRAINS_CEIL_Y + 1,
      minZ: STORM_DRAINS_ENTRY_Z - len - 1.5,
      maxZ: STORM_DRAINS_ENTRY_Z - len + 0.4,
      blockCamera: true,
      tag: 'wall',
    });
  }

  private buildGratedBayEntrance(): void {
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }),
    );
    const barMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.78, roughness: 0.42 }),
    );
    const hazardMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );

    // Massive bay-facing concrete headwall arch framing the tunnel mouth
    const headTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH + 8, 3.0, 2.2)),
      concreteMat,
    );
    headTop.position.set(0, STORM_DRAINS_CEIL_Y + 1.2, 0.2);
    const leftPillar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, STORM_DRAINS_CEIL_Y + 2, 2.4)),
      concreteMat,
    );
    leftPillar.position.set(-STORM_DRAINS_WIDTH * 0.5 - 2.1, STORM_DRAINS_CEIL_Y * 0.5, 0.2);
    const rightPillar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, STORM_DRAINS_CEIL_Y + 2, 2.4)),
      concreteMat,
    );
    rightPillar.position.set(STORM_DRAINS_WIDTH * 0.5 + 2.1, STORM_DRAINS_CEIL_Y * 0.5, 0.2);
    const warnStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH + 2, 0.45, 0.22)),
      hazardMat,
    );
    warnStrip.position.set(0, STORM_DRAINS_CEIL_Y - 0.1, 1.38);
    this.root.add(headTop, leftPillar, rightPillar, warnStrip);

    // Steel vertical grate bars flanking a wide open walk-in section in the center
    const barGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, STORM_DRAINS_CEIL_Y, 8));
    for (let x = -STORM_DRAINS_WIDTH * 0.5 + 1.2; x <= STORM_DRAINS_WIDTH * 0.5 - 1.2; x += 1.65) {
      if (Math.abs(x) < 4.4) continue; // Open central section so player can enter & explore!
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(x, STORM_DRAINS_CEIL_Y * 0.5, 0.4);
      this.root.add(bar);
    }
    const crossBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(STORM_DRAINS_WIDTH, 0.35, 0.35)),
      barMat,
    );
    crossBar.position.set(0, STORM_DRAINS_CEIL_Y * 0.72, 0.4);
    this.root.add(crossBar);
  }

  private buildPipesCablesAndWorkLights(): void {
    const rustMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c3f26, roughness: 0.78, metalness: 0.45 }),
    );
    const cableMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 }),
    );
    const halfW = STORM_DRAINS_WIDTH * 0.5;
    const len = STORM_DRAINS_LENGTH;

    // Large rusted outflow pipes running along both walls
    const pipeGeo = this.trackGeo(new THREE.CylinderGeometry(0.68, 0.68, len - 2, 10));
    pipeGeo.rotateX(Math.PI / 2);
    for (const sx of [-1, 1]) {
      for (const py of [2.1, 4.4]) {
        const pipe = new THREE.Mesh(pipeGeo, rustMat);
        pipe.position.set(sx * (halfW - 1.05), py, -len * 0.5);
        this.root.add(pipe);
      }
    }

    // Hanging broken power cables from the ceiling above electrified water zones
    const cableGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6));
    const sparkTipMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    for (const cz of [-20, -42, -64]) {
      for (const cx of [-4.2, 3.6]) {
        const cable = new THREE.Mesh(cableGeo, cableMat);
        cable.position.set(cx, STORM_DRAINS_CEIL_Y - 2.0, cz);
        cable.rotation.z = cx < 0 ? 0.28 : -0.24;
        const tip = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 6, 6)), sparkTipMat);
        tip.position.set(cx + (cx < 0 ? 0.5 : -0.45), STORM_DRAINS_CEIL_Y - 4.0, cz);
        this.root.add(cable, tip);
      }
    }

    // Dim yellow work lights mounted on ceiling ribs (emissive + 2 low-cost PointLights)
    const bulbGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 0.22, 0.45));
    for (let i = 0; i < 6; i++) {
      const bz = -10 - i * 13;
      const mat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      this.workLightBulbs.push(mat);
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(0, STORM_DRAINS_CEIL_Y - 0.95, bz);
      this.root.add(bulb);
    }

    const pt1 = new THREE.PointLight(0xfacc15, 22, 42, 1.3);
    pt1.position.set(0, 6.2, -24);
    pt1.visible = false;
    const pt2 = new THREE.PointLight(0xf59e0b, 20, 44, 1.3);
    pt2.position.set(0, 6.2, -62);
    pt2.visible = false;
    const hemi = new THREE.HemisphereLight(0xfde68a, 0x0f172a, 0.55);
    hemi.visible = false;
    this.tunnelLights.push(pt1, pt2, hemi);
    this.root.add(pt1, pt2, hemi);
  }

  private buildElectrifiedWaterZones(): void {
    // 3 sections of tunnel floor water that flash cyan-electric on a timer
    const zoneSpecs: [number, number, number][] = [
      [-14, -27, 0],
      [-36, -49, 2.0],
      [-58, -71, 4.0],
    ];
    zoneSpecs.forEach(([zMax, zMin, phaseOffset], idx) => {
      const depth = zMax - zMin;
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(STORM_DRAINS_WIDTH - 4.4, depth)),
        mat,
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, 0.24, (zMax + zMin) * 0.5);
      this.root.add(mesh);

      this.electricZones.push({
        id: idx,
        mesh,
        mat,
        minZ: STORM_DRAINS_ENTRY_Z + zMin,
        maxZ: STORM_DRAINS_ENTRY_Z + zMax,
        active: false,
        phaseOffset,
      });
    });
  }

  public setHazardsActive(active: boolean): void {
    this.hazardsActive = active;
    if (!active) {
      for (const z of this.electricZones) {
        z.active = false;
        z.mat.opacity = 0;
      }
    }
  }

  public isInsideTunnel(pos: THREE.Vector3): boolean {
    const halfW = STORM_DRAINS_WIDTH * 0.5 + 0.5;
    return (
      Math.abs(pos.x - STORM_DRAINS_ENTRY_X) <= halfW &&
      pos.z <= STORM_DRAINS_ENTRY_Z + 1.5 &&
      pos.z >= STORM_DRAINS_ENTRY_Z - STORM_DRAINS_LENGTH - 1.0 &&
      pos.y <= STORM_DRAINS_FLOOR_Y + STORM_DRAINS_CEIL_Y + 1.5
    );
  }

  public isPointInElectrifiedWater(pos: THREE.Vector3): boolean {
    if (!this.isInsideTunnel(pos) || pos.y > STORM_DRAINS_FLOOR_Y + 1.3) return false;
    // Raised dry ledges along outer 2.2m edges stay safe
    if (Math.abs(pos.x - STORM_DRAINS_ENTRY_X) >= STORM_DRAINS_WIDTH * 0.5 - 2.3) return false;
    for (const z of this.electricZones) {
      if (z.active && pos.z >= z.minZ && pos.z <= z.maxZ) {
        return true;
      }
    }
    return false;
  }

  public update(dt: number, playerPos?: THREE.Vector3): void {
    this.elapsed += dt;

    if (playerPos) {
      const dx = playerPos.x - STORM_DRAINS_ENTRY_X;
      const dz = playerPos.z - (STORM_DRAINS_ENTRY_Z - STORM_DRAINS_LENGTH * 0.5);
      const distSq = dx * dx + dz * dz;
      const nextActive = this.tunnelLightsActive
        ? distSq < 135 * 135
        : distSq < 105 * 105;
      if (nextActive !== this.tunnelLightsActive) {
        this.tunnelLightsActive = nextActive;
        for (let i = 0; i < this.tunnelLights.length; i++) {
          this.tunnelLights[i].visible = nextActive;
        }
      }
    }

    // Subtle yellow industrial flicker
    for (let i = 0; i < this.workLightBulbs.length; i++) {
      const flicker = Math.sin(this.elapsed * (4.5 + i * 1.9) + i) > 0.92 ? 0.5 : 1.0;
      this.workLightBulbs[i].color.setHex(flicker < 1 ? 0x854d0e : 0xfde047);
    }

    // Cycle electrified water warnings & arcs (always gentle telegraph in open world, full active in M4B)
    for (const z of this.electricZones) {
      const cycle = (this.elapsed + z.phaseOffset) % 6.0;
      if (cycle < 1.2) {
        // Warning shimmer
        z.active = false;
        z.mat.color.setHex(0xfacc15);
        z.mat.opacity = this.hazardsActive ? 0.16 + Math.abs(Math.sin(this.elapsed * 22)) * 0.22 : 0.08;
      } else if (cycle < 2.9) {
        // Electrified flash!
        z.active = this.hazardsActive;
        z.mat.color.setHex(0x67e8f9);
        z.mat.opacity = this.hazardsActive ? 0.45 + Math.abs(Math.sin(this.elapsed * 38)) * 0.35 : 0.14;
      } else {
        z.active = false;
        z.mat.opacity = 0;
      }
    }
  }

  public submitNightGlow(pool: NightGlowPool): void {
    pool.submitAnchor(
      STORM_DRAINS_ENTRY_X,
      STORM_DRAINS_FLOOR_Y + 4.0,
      STORM_DRAINS_ENTRY_Z,
      0,
      0xfacc15,
      3.5,
      14,
    );
  }

  public dispose(): void {
    this.colliderIds.forEach((id) => this.collision.removeBox(id));
    this.root.parent?.remove(this.root);
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
