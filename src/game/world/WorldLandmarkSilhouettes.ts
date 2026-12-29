import * as THREE from 'three';
import { getFutureExpansionGates } from './RoadGraph';
import { WATER_SURFACE_Y } from './TerrainHeight';
import { WORLD_DISTRICTS, WORLD_MASTER_BOUNDS, WorldLandmarkDef } from './WorldPlan';

/**
 * Renders always-visible low-poly distant silhouettes for active landmarks and
 * reserved expansion district placeholders, striped FUTURE EXPANSION barrier gates
 * at reserved road spurs, and a continuous natural world border (outer bay/sea,
 * distant northern mountain ring, and low-contrast outer wasteland apron).
 *
 * Performance Rules: ZERO real-time lights, matte MeshBasicMaterial / MeshLambertMaterial,
 * minimal draw calls, all silhouettes static with frustumCulled=true.
 */
export class WorldLandmarkSilhouettes {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'WorldLandmarkSilhouettes';
    this.buildOuterHorizonEdge();
    this.buildDistrictLandmarks();
    this.buildFutureExpansionGates();
    scene.add(this.root);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private buildOuterHorizonEdge(): void {
    const outerHalf = 7200;
    const innerHalf = WORLD_MASTER_BOUNDS.maxX; // 3840

    // 1. Extended outer sea plane on south/west horizon so world never ends in a void
    const seaGeo = this.trackGeo(new THREE.PlaneGeometry(outerHalf * 2, outerHalf * 2));
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0a2740,
        fog: true,
      }),
    );
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.y = WATER_SURFACE_Y - 1.2;
    seaMesh.name = 'WorldHorizonSea';
    this.root.add(seaMesh);

    // 2. Low-contrast outer salt-flat / wasteland ground skirt around land edges
    const skirtGeo = this.trackGeo(new THREE.RingGeometry(innerHalf * 0.96, outerHalf * 0.92, 48));
    skirtGeo.rotateX(-Math.PI / 2);
    const skirtMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x16202b,
        fog: true,
        side: THREE.DoubleSide,
      }),
    );
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = -3.6;
    skirt.name = 'WorldOuterWastelandSkirt';
    this.root.add(skirt);

    // 3. Distant alpine mountain ridge ring framing North, Northwest, and Northeast horizons
    const ridgeGroup = new THREE.Group();
    ridgeGroup.name = 'WorldHorizonMountainRing';
    const peakGeo = this.trackGeo(new THREE.ConeGeometry(1, 1, 6));
    const ridgeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1f2b3d,
        fog: true,
      }),
    );
    const peakCount = 34;
    const ridgeMesh = new THREE.InstancedMesh(peakGeo, ridgeMat, peakCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < peakCount; i++) {
      // Arc spanning NW -> N -> NE -> E border (angles from -PI*1.08 to -PI*0.04)
      const t = i / (peakCount - 1);
      const angle = -Math.PI * 1.08 + t * Math.PI * 1.04;
      const dist = 3980 + ((i * 211) % 520);
      const px = Math.cos(angle) * dist;
      const pz = Math.sin(angle) * dist;
      const height = 240 + ((i * 173) % 280);
      const radius = 340 + ((i * 97) % 240);
      dummy.position.set(px, height * 0.42 - 12, pz);
      dummy.scale.set(radius, height, radius * (0.8 + (i % 3) * 0.14));
      dummy.rotation.y = (i * 0.7) % Math.PI;
      dummy.updateMatrix();
      ridgeMesh.setMatrixAt(i, dummy.matrix);
    }
    ridgeMesh.instanceMatrix.needsUpdate = true;
    ridgeGroup.add(ridgeMesh);
    this.root.add(ridgeGroup);
  }

  private buildDistrictLandmarks(): void {
    const group = new THREE.Group();
    group.name = 'DistrictLandmarkSilhouettes';

    const spireGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 1, 1, 6));
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const domeGeo = this.trackGeo(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
    const beaconGeo = this.trackGeo(new THREE.CylinderGeometry(0.55, 0.9, 1, 8));
    const capGeo = this.trackGeo(new THREE.SphereGeometry(0.32, 8, 6));

    for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
      const dist = WORLD_DISTRICTS[i];
      // Active districts already contain their real detailed 3D buildings & landmarks.
      // Rendering low-poly silhouette shells on top of them produces dark untextured domes/wraps.
      if (dist.status !== 'reserved') continue;
      const lm = dist.landmark;
      this.addLandmarkMesh(group, lm, true, {
        spireGeo,
        boxGeo,
        domeGeo,
        beaconGeo,
        capGeo,
      });
    }

    this.root.add(group);
  }

  private addLandmarkMesh(
    parent: THREE.Group,
    lm: WorldLandmarkDef,
    isReserved: boolean,
    geos: {
      spireGeo: THREE.BufferGeometry;
      boxGeo: THREE.BufferGeometry;
      domeGeo: THREE.BufferGeometry;
      beaconGeo: THREE.BufferGeometry;
      capGeo: THREE.BufferGeometry;
    },
  ): void {
    const holder = new THREE.Group();
    holder.name = `Landmark_${lm.id}`;
    holder.position.set(lm.x, lm.baseY, lm.z);

    // Blend reserved placeholder hues toward misty horizon slate so none read as dark blobs
    const softColor = new THREE.Color(lm.colorHex).lerp(new THREE.Color(0x94a3b8), 0.55);
    const bodyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: softColor,
        fog: true,
        transparent: true,
        opacity: isReserved ? 0.28 : 0.45,
        depthWrite: false,
      }),
    );
    const accentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: lm.accentHex,
        fog: true,
        transparent: true,
        opacity: isReserved ? 0.42 : 0.65,
        depthWrite: false,
      }),
    );

    if (lm.shape === 'spire') {
      const m = new THREE.Mesh(geos.spireGeo, bodyMat);
      m.scale.set(lm.radius, lm.height, lm.radius);
      m.position.y = lm.height * 0.5;
      holder.add(m);
    } else if (lm.shape === 'dome') {
      const m = new THREE.Mesh(geos.domeGeo, bodyMat);
      m.scale.set(lm.radius, lm.height, lm.radius);
      holder.add(m);
    } else if (lm.shape === 'bridge_pylon') {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(geos.boxGeo, bodyMat);
        leg.scale.set(lm.radius * 0.35, lm.height, lm.radius * 0.35);
        leg.position.set(side * lm.radius * 1.4, lm.height * 0.5, 0);
        holder.add(leg);
      }
      const beam = new THREE.Mesh(geos.boxGeo, accentMat);
      beam.scale.set(lm.radius * 3.4, 3.2, 2.8);
      beam.position.set(0, lm.height * 0.78, 0);
      holder.add(beam);
    } else if (lm.shape === 'crane') {
      const mast = new THREE.Mesh(geos.boxGeo, bodyMat);
      mast.scale.set(lm.radius * 0.28, lm.height, lm.radius * 0.28);
      mast.position.y = lm.height * 0.5;
      holder.add(mast);
      const jib = new THREE.Mesh(geos.boxGeo, accentMat);
      jib.scale.set(lm.radius * 2.2, 2.4, 2.4);
      jib.position.set(lm.radius * 0.45, lm.height * 0.9, 0);
      holder.add(jib);
    } else if (lm.shape === 'dam') {
      const wall = new THREE.Mesh(geos.boxGeo, bodyMat);
      wall.scale.set(lm.radius * 2.6, lm.height, lm.radius * 0.45);
      wall.position.y = lm.height * 0.5;
      holder.add(wall);
    } else if (lm.shape === 'ship') {
      const hull = new THREE.Mesh(geos.boxGeo, bodyMat);
      hull.scale.set(lm.radius * 2.4, lm.height * 0.45, lm.radius * 0.7);
      hull.position.y = lm.height * 0.22;
      holder.add(hull);
      const bridge = new THREE.Mesh(geos.boxGeo, bodyMat);
      bridge.scale.set(lm.radius * 0.55, lm.height * 0.58, lm.radius * 0.52);
      bridge.position.set(-lm.radius * 0.5, lm.height * 0.65, 0);
      holder.add(bridge);
    } else if (lm.shape === 'beacon') {
      const tower = new THREE.Mesh(geos.beaconGeo, bodyMat);
      tower.scale.set(lm.radius, lm.height, lm.radius);
      tower.position.y = lm.height * 0.5;
      holder.add(tower);
    } else {
      const tower = new THREE.Mesh(geos.boxGeo, bodyMat);
      tower.scale.set(lm.radius * 1.15, lm.height, lm.radius * 1.15);
      tower.position.y = lm.height * 0.5;
      holder.add(tower);
    }

    // Subtle colored horizon orientation tip (no real-time light!)
    const tip = new THREE.Mesh(geos.capGeo, accentMat);
    tip.scale.setScalar(isReserved ? 8 : 6.5);
    tip.position.y = lm.height + 4;
    holder.add(tip);

    parent.add(holder);
  }

  private createBarrierTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 512, 128);
      // Hazard diagonal amber stripes top & bottom
      ctx.fillStyle = '#f59e0b';
      for (let x = -128; x < 640; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 24, 0);
        ctx.lineTo(x + 6, 26);
        ctx.lineTo(x - 18, 26);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x, 102);
        ctx.lineTo(x + 24, 102);
        ctx.lineTo(x + 6, 128);
        ctx.lineTo(x - 18, 128);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FUTURE EXPANSION', 256, 76);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  private buildFutureExpansionGates(): void {
    const gates = getFutureExpansionGates();
    if (gates.length === 0) return;

    const group = new THREE.Group();
    group.name = 'FutureExpansionGates';

    const barrierTex = this.createBarrierTexture();
    const signMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: barrierTex,
        fog: true,
        side: THREE.DoubleSide,
      }),
    );
    const postMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x334155,
        fog: true,
      }),
    );
    const stripeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        fog: true,
      }),
    );

    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 5.2, 0.9));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(14.5, 1.4, 0.65));
    const signGeo = this.trackGeo(new THREE.PlaneGeometry(11.6, 2.9));

    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      const holder = new THREE.Group();
      holder.position.set(g.x, g.y, g.z);
      holder.rotation.y = g.yaw;

      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(-7.1, 2.6, 0);
      const rightPost = new THREE.Mesh(postGeo, postMat);
      rightPost.position.set(7.1, 2.6, 0);

      const rail = new THREE.Mesh(railGeo, stripeMat);
      rail.position.set(0, 1.2, 0);

      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, 4.1, 0.35);

      holder.add(leftPost, rightPost, rail, sign);
      group.add(holder);
    }

    this.root.add(group);
  }

  public dispose(): void {
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
