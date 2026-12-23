import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';

interface FenceSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  axisAligned: boolean;
}

export interface MotorizedSecurityGate {
  id: string;
  label: string;
  centerX: number;
  centerZ: number;
  /** 0 = East-West gate spanning X (cars drive N/S), Math.PI/2 = North-South gate spanning Z (cars drive E/W) */
  rotY: number;
  colliderId: string;
  leftLeaf: THREE.Group;
  rightLeaf: THREE.Group;
  boomArmPivot: THREE.Group;
  statusLightMat: THREE.MeshStandardMaterial;
  openProgress: number;
  targetOpen: boolean;
  wasOpen: boolean;
  holdOpenTimer: number;
}

function createChainLinkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(186, 198, 212, 0.85)';
  ctx.lineWidth = 3.2;
  const step = 16;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 128);
    ctx.lineTo(i + 128, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createSecuritySignTexture(title: string, sub: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#091224';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = accent;
  ctx.fillRect(20, 20, 472, 26);
  ctx.fillStyle = '#070b14';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PHONIX INTERNATIONAL SKYPORT · RESTRICTED AREA', 256, 33);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(title, 256, 98);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(sub, 256, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AirportSecurityFence {
  public readonly root = new THREE.Group();
  private readonly gates: MotorizedSecurityGate[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private activePrompt: string | null = null;
  private beaconMat!: THREE.MeshStandardMaterial;
  private elapsed = 0;

  constructor(
    parent: THREE.Group,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly sound?: SoundEffects,
  ) {
    this.root.name = 'PhonixAirportSecurityPerimeter';
    parent.add(this.root);
    this.buildPerimeter();
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private trackTex = <T extends THREE.Texture>(t: T): T => {
    this.textures.push(t);
    return t;
  };

  private buildPerimeter(): void {
    // Continuous sealed perimeter polygon around airfield, connecting directly into
    // North (z=565) & South (z=735) walls of the Terminal Building (x in [110..139]).
    // Gaps exist ONLY at North Security Gate (x=84.5..99.5, z=444) and
    // East Cargo Security Gate (x=128, z=787.5..802.5).
    const segments: FenceSegment[] = [
      // North fence West of main security gate
      { x1: -15, z1: 444, x2: 84.5, z2: 444, axisAligned: true },
      // North fence East of main security gate
      { x1: 99.5, z1: 444, x2: 112, z2: 444, axisAligned: true },
      // Northeast angled shoulder clearing airport-terminal-loop-n curb road
      { x1: 112, z1: 444, x2: 128, z2: 488, axisAligned: false },
      // East fence from NE shoulder to Terminal North Wall (z=565)
      { x1: 128, z1: 488, x2: 128, z2: 565, axisAligned: true },
      // East fence from Terminal South Wall (z=735) down to Cargo Gate (z=787.5)
      { x1: 128, z1: 735, x2: 128, z2: 787.5, axisAligned: true },
      // East fence South of Cargo Gate to SE corner
      { x1: 128, z1: 802.5, x2: 128, z2: 842, axisAligned: true },
      // Southeast angled corner clearing airport rail spur
      { x1: 128, z1: 842, x2: 88, z2: 888, axisAligned: false },
      // South Runway 01 perimeter fence
      { x1: 88, z1: 888, x2: -15, z2: 888, axisAligned: true },
      // West Coastal airfield perimeter fence
      { x1: -15, z1: 888, x2: -15, z2: 444, axisAligned: true },
    ];

    const meshTex = this.trackTex(createChainLinkTexture());
    const chainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: meshTex,
        color: 0xcbd5e1,
        roughness: 0.52,
        metalness: 0.65,
        transparent: true,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
      }),
    );
    const hazardMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.42,
        metalness: 0.28,
      }),
    );
    const redStripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.42,
        metalness: 0.18,
      }),
    );
    this.beaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2446,
        emissive: 0xff2446,
        emissiveIntensity: 1.8,
      }),
    );
    const warningTex = this.trackTex(
      createSecuritySignTexture('RESTRICTED AIRFIELD', 'AUTHORIZED PERSONNEL ONLY', '#f59e0b'),
    );
    const warningSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: warningTex,
        emissive: 0xf59e0b,
        emissiveMap: warningTex,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      }),
    );

    const postTransforms: THREE.Matrix4[] = [];
    const wireTransforms: THREE.Matrix4[] = [];
    const plinthTransforms: THREE.Matrix4[] = [];
    const beaconTransforms: THREE.Matrix4[] = [];
    const signTransforms: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz); // local +Z runs along segment
      const cx = (seg.x1 + seg.x2) * 0.5;
      const cz = (seg.z1 + seg.z2) * 0.5;

      // Visual continuous chain-link fence panel for the segment
      const panelGroup = new THREE.Group();
      panelGroup.position.set(cx, 0, cz);
      panelGroup.rotation.y = yaw;

      // Jersey concrete base curb
      const basePlinth = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.52, len)),
        this.materialLib.concreteMid,
      );
      basePlinth.position.set(0, 0.26, 0);
      basePlinth.receiveShadow = true;
      panelGroup.add(basePlinth);

      // Top rail bar
      const topRail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, len)),
        this.materialLib.brushedAluminum,
      );
      topRail.position.set(0, 3.05, 0);
      panelGroup.add(topRail);

      // Chain-link mesh curtain (stretches UV horizontally cleanly per ~5m bay)
      const panelGeo = this.trackGeo(new THREE.PlaneGeometry(len, 2.55));
      panelGeo.rotateY(Math.PI / 2);
      const uv = panelGeo.attributes.uv as THREE.BufferAttribute;
      const uReps = Math.max(1, len / 4.2);
      for (let k = 0; k < uv.count; k++) {
        uv.setX(k, uv.getX(k) * uReps);
      }
      const meshPanel = new THREE.Mesh(panelGeo, chainMat);
      meshPanel.position.set(0, 1.78, 0);
      panelGroup.add(meshPanel);

      // Angled 3-strand barbed security wire crown along top
      for (const strandH of [3.22, 3.38, 3.54]) {
        const offsetOut = (strandH - 3.05) * 0.65;
        const strand = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.03, 0.03, len)),
          this.materialLib.darkSteel,
        );
        strand.position.set(offsetOut, strandH, 0);
        panelGroup.add(strand);
      }

      this.root.add(panelGroup);

      // Register Posts, Outrigger Brackets, Warning Plaques & Red Perimeter Beacons
      const postSpacing = 5.0;
      const postCount = Math.max(2, Math.round(len / postSpacing) + 1);
      for (let p = 0; p < postCount; p++) {
        const t = p / (postCount - 1);
        const px = THREE.MathUtils.lerp(seg.x1, seg.x2, t);
        const pz = THREE.MathUtils.lerp(seg.z1, seg.z2, t);

        dummy.position.set(px, 1.56, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postTransforms.push(dummy.matrix.clone());

        dummy.position.set(px + Math.cos(yaw) * 0.16, 3.32, pz - Math.sin(yaw) * 0.16);
        dummy.rotation.set(0, yaw, -0.55);
        dummy.updateMatrix();
        wireTransforms.push(dummy.matrix.clone());

        if (p % 6 === 2 && len > 20) {
          dummy.position.set(px, 1.9, pz);
          dummy.rotation.set(0, yaw + Math.PI / 2, 0);
          dummy.updateMatrix();
          signTransforms.push(dummy.matrix.clone());
        }
        if (p % 8 === 0) {
          dummy.position.set(px, 3.65, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          beaconTransforms.push(dummy.matrix.clone());
        }
      }

      // Solid Collision Boxes along segment
      if (seg.axisAligned) {
        const isZ = Math.abs(dz) > Math.abs(dx);
        this.collision.addCenteredBox(
          `airport-fence-${sIdx}`,
          cx,
          0,
          cz,
          isZ ? 0.65 : len,
          3.7,
          isZ ? len : 0.65,
          { blockCamera: false, tag: 'fence' },
        );
      } else {
        const subCount = Math.max(4, Math.ceil(len / 8));
        for (let k = 0; k < subCount; k++) {
          const t = (k + 0.5) / subCount;
          const sx = THREE.MathUtils.lerp(seg.x1, seg.x2, t);
          const sz = THREE.MathUtils.lerp(seg.z1, seg.z2, t);
          const subLen = len / subCount + 1.2;
          const boxW = Math.max(1.2, Math.abs(dx / subCount) + 1.0);
          const boxD = Math.max(1.2, Math.abs(dz / subCount) + 1.0);
          void subLen;
          this.collision.addCenteredBox(
            `airport-fence-${sIdx}-${k}`,
            sx,
            0,
            sz,
            boxW,
            3.7,
            boxD,
            { blockCamera: false, tag: 'fence' },
          );
        }
      }
    }

    // Batch repeated fence posts, outriggers, beacons & warning signs via InstancedMesh
    if (postTransforms.length > 0) {
      const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 3.12, 8));
      const postInst = new THREE.InstancedMesh(
        postGeo,
        this.materialLib.brushedAluminum,
        postTransforms.length,
      );
      postTransforms.forEach((m, idx) => postInst.setMatrixAt(idx, m));
      postInst.instanceMatrix.needsUpdate = true;
      postInst.computeBoundingSphere();
      this.root.add(postInst);
    }

    if (wireTransforms.length > 0) {
      const armGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.62, 0.06));
      const armInst = new THREE.InstancedMesh(
        armGeo,
        this.materialLib.darkSteel,
        wireTransforms.length,
      );
      wireTransforms.forEach((m, idx) => armInst.setMatrixAt(idx, m));
      armInst.instanceMatrix.needsUpdate = true;
      armInst.computeBoundingSphere();
      this.root.add(armInst);
    }

    if (beaconTransforms.length > 0) {
      const bGeo = this.trackGeo(new THREE.SphereGeometry(0.14, 8, 6));
      const bInst = new THREE.InstancedMesh(bGeo, this.beaconMat, beaconTransforms.length);
      beaconTransforms.forEach((m, idx) => bInst.setMatrixAt(idx, m));
      bInst.instanceMatrix.needsUpdate = true;
      bInst.computeBoundingSphere();
      this.root.add(bInst);
    }

    if (signTransforms.length > 0) {
      const sGeo = this.trackGeo(new THREE.BoxGeometry(1.5, 0.56, 0.08));
      const sInst = new THREE.InstancedMesh(sGeo, warningSignMat, signTransforms.length);
      signTransforms.forEach((m, idx) => sInst.setMatrixAt(idx, m));
      sInst.instanceMatrix.needsUpdate = true;
      sInst.computeBoundingSphere();
      this.root.add(sInst);
    }

    void plinthTransforms;

    // -----------------------------------------------------------------
    // Motorized Security Checkpoint Gates (North Main Gate & Cargo Gate)
    // -----------------------------------------------------------------
    this.buildMotorizedGate(
      'gate-north-access',
      'North Airfield Security Gate',
      92,
      444,
      0,
      hazardMat,
      redStripeMat,
    );

    // Connector paved service driveway from airport-gate road (118,434) through North Gate (92,444) into Helipad/Apron
    const driveOutside = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(13.5, 0.05, 22)),
      this.materialLib.asphalt,
    );
    driveOutside.position.set(103, 0.015, 434);
    driveOutside.rotation.y = 0.42;
    driveOutside.receiveShadow = true;
    const driveInside = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(12.5, 0.05, 86)),
      this.materialLib.asphalt,
    );
    driveInside.position.set(92, 0.015, 487);
    driveInside.receiveShadow = true;
    this.root.add(driveOutside, driveInside);

    this.buildMotorizedGate(
      'gate-east-cargo',
      'East Hangar & Cargo Security Gate',
      128,
      795,
      Math.PI / 2,
      hazardMat,
      redStripeMat,
    );

    // Cargo apron connector driveway out to east perimeter road
    const cargoApronDrive = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(36, 0.05, 13.0)),
      this.materialLib.asphalt,
    );
    cargoApronDrive.position.set(126, 0.015, 795);
    cargoApronDrive.receiveShadow = true;
    this.root.add(cargoApronDrive);
  }

  private buildMotorizedGate(
    id: string,
    label: string,
    cx: number,
    cz: number,
    rotY: number,
    hazardMat: THREE.Material,
    redStripeMat: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    this.root.add(g);

    const statusLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2446,
        emissive: 0xff2446,
        emissiveIntensity: 2.2,
      }),
    );

    // Twin Heavy Gate Pylons & Overhead Security Arch Gantry (15m clear opening)
    const pylonGeo = this.trackGeo(new THREE.BoxGeometry(0.95, 5.2, 0.95));
    for (const sx of [-7.6, 7.6]) {
      const pylon = new THREE.Mesh(pylonGeo, this.materialLib.scifiNavyPanel);
      pylon.position.set(sx, 2.6, 0);
      pylon.castShadow = true;
      g.add(pylon);

      const stripe = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.0, 0.45, 1.0)),
        hazardMat,
      );
      stripe.position.set(sx, 0.9, 0);
      g.add(stripe);

      const beacon = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.24, 10, 8)),
        statusLightMat,
      );
      beacon.position.set(sx, 5.45, 0);
      g.add(beacon);
    }

    // Overhead Portal Beam & Illuminated Security Checkpoint Sign
    const gantry = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16.2, 0.85, 1.1)),
      this.materialLib.scifiNavyPanel,
    );
    gantry.position.set(0, 5.1, 0);
    gantry.castShadow = true;
    g.add(gantry);

    const signTex = this.trackTex(
      createSecuritySignTexture('SECURITY CHECKPOINT', 'AUTO-GATE · APPROACH TO OPEN', '#00f0ff'),
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0x00f0ff,
        emissiveMap: signTex,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      }),
    );
    const signGeo = this.trackGeo(new THREE.BoxGeometry(9.6, 1.35, 0.14));
    for (const sz of [-0.62, 0.62]) {
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, 5.3, sz);
      g.add(sign);
    }

    // Guardhouse Booth beside West/North gate pylon (-10.2, 0, -2.4)
    const boothX = -10.4;
    const boothZ = -2.6;
    const boothBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.4, 2.8, 3.0)),
      this.materialLib.scifiWhitePanel,
    );
    boothBody.position.set(boothX, 1.4, boothZ);
    boothBody.castShadow = true;
    const boothGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.46, 1.25, 3.06)),
      this.materialLib.glassStorefront,
    );
    boothGlass.position.set(boothX, 1.9, boothZ);
    const boothRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 0.28, 3.8)),
      this.materialLib.scifiNavyPanel,
    );
    boothRoof.position.set(boothX, 2.95, boothZ);
    const deskGlow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.4, 0.45, 0.4)),
      this.materialLib.neonCyan,
    );
    deskGlow.position.set(boothX, 1.35, boothZ + 0.6);
    g.add(boothBody, boothGlass, boothRoof, deskGlow);

    // Bi-Parting Motorized Sliding Steel Gate Leaves
    const makeLeaf = (side: -1 | 1): THREE.Group => {
      const leaf = new THREE.Group();
      leaf.userData.noMerge = true;
      leaf.position.set(side * 3.65, 0, 0);

      const frameTop = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(7.2, 0.14, 0.18)),
        this.materialLib.darkSteel,
      );
      frameTop.position.set(0, 3.0, 0);
      const frameBot = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(7.2, 0.26, 0.22)),
        hazardMat,
      );
      frameBot.position.set(0, 0.22, 0);
      leaf.add(frameTop, frameBot);

      // Vertical security pickets
      const picketGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 2.7, 0.08));
      for (let px = -3.3; px <= 3.31; px += 0.55) {
        const bar = new THREE.Mesh(picketGeo, this.materialLib.brushedAluminum);
        bar.position.set(px, 1.6, 0);
        leaf.add(bar);
      }

      const midBand = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(7.1, 0.22, 0.16)),
        hazardMat,
      );
      midBand.position.set(0, 1.45, 0);
      leaf.add(midBand);

      g.add(leaf);
      return leaf;
    };

    const leftLeaf = makeLeaf(-1);
    const rightLeaf = makeLeaf(1);

    // Red/White Striped Boom Barrier Arm on East/South pylon
    const boomPivot = new THREE.Group();
    boomPivot.userData.noMerge = true;
    boomPivot.position.set(6.8, 1.15, 0.72);
    for (let seg = 0; seg < 6; seg++) {
      const segMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.1, 0.13, 0.09)),
        seg % 2 === 0 ? redStripeMat : this.materialLib.scifiWhitePanel,
      );
      segMesh.position.set(-0.6 - seg * 1.12, 0, 0);
      boomPivot.add(segMesh);
    }
    g.add(boomPivot);

    // Guardhouse collider + Solid Gate Collider (toggled open/closed!)
    const absCos = Math.abs(Math.cos(rotY));
    const absSin = Math.abs(Math.sin(rotY));
    const boothWorldX = cx + boothX * Math.cos(rotY) + boothZ * Math.sin(rotY);
    const boothWorldZ = cz - boothX * Math.sin(rotY) + boothZ * Math.cos(rotY);
    this.collision.addCenteredBox(
      `airport-guardhouse-${id}`,
      boothWorldX,
      0,
      boothWorldZ,
      3.6 * absCos + 3.2 * absSin,
      3.1,
      3.6 * absSin + 3.2 * absCos,
      { blockCamera: true, tag: 'building' },
    );

    const colliderId = `airport-gate-col-${id}`;
    this.collision.addCenteredBox(
      colliderId,
      cx,
      0,
      cz,
      14.8 * absCos + 0.7 * absSin,
      3.3,
      14.8 * absSin + 0.7 * absCos,
      { blockCamera: false, tag: 'gate' },
    );

    this.gates.push({
      id,
      label,
      centerX: cx,
      centerZ: cz,
      rotY,
      colliderId,
      leftLeaf,
      rightLeaf,
      boomArmPivot: boomPivot,
      statusLightMat,
      openProgress: 0,
      targetOpen: false,
      wasOpen: false,
      holdOpenTimer: 0,
    });
  }

  public getGatePrompt(): string | null {
    return this.activePrompt;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    dayFactor: number,
    extraActorPositions?: readonly THREE.Vector3[],
  ): void {
    this.elapsed += dt;
    if (this.beaconMat) {
      const pulse = Math.sin(this.elapsed * 3.8) > 0.25 ? 2.4 : 0.35;
      this.beaconMat.emissiveIntensity = pulse * THREE.MathUtils.lerp(0.6, 1.35, 1 - dayFactor);
    }

    let prompt: string | null = null;
    const triggerDistSq = 13.5 * 13.5;

    for (let i = 0; i < this.gates.length; i++) {
      const gate = this.gates[i];
      const pDistSq =
        (playerPos.x - gate.centerX) ** 2 + (playerPos.z - gate.centerZ) ** 2;
      const playerNear = pDistSq <= triggerDistSq && playerPos.y < 10.5;

      let actorNear = playerNear;
      if (!actorNear && extraActorPositions) {
        for (let a = 0; a < extraActorPositions.length; a++) {
          const ap = extraActorPositions[a];
          const dSq = (ap.x - gate.centerX) ** 2 + (ap.z - gate.centerZ) ** 2;
          if (dSq <= 10.5 * 10.5 && ap.y < 6.0) {
            actorNear = true;
            break;
          }
        }
      }

      if (actorNear) {
        gate.holdOpenTimer = 1.6;
      } else if (gate.holdOpenTimer > 0) {
        gate.holdOpenTimer = Math.max(0, gate.holdOpenTimer - dt);
      }

      gate.targetOpen = gate.holdOpenTimer > 0;
      if (gate.targetOpen !== gate.wasOpen) {
        gate.wasOpen = gate.targetOpen;
        if (playerNear || pDistSq <= 34 * 34) {
          this.sound?.playGuardDeflect();
        }
      }

      const targetVal = gate.targetOpen ? 1 : 0;
      gate.openProgress = THREE.MathUtils.damp(gate.openProgress, targetVal, 4.8, dt);

      // Slide double leaves outward 7.0m and lift boom arm 82 degrees
      const slide = gate.openProgress * 6.95;
      gate.leftLeaf.position.x = -3.65 - slide;
      gate.rightLeaf.position.x = 3.65 + slide;
      gate.boomArmPivot.rotation.z = -gate.openProgress * 1.42;

      const isClear = gate.openProgress >= 0.72;
      this.collision.setBoxEnabled(gate.colliderId, !isClear);

      if (gate.openProgress > 0.72) {
        gate.statusLightMat.color.setHex(0x22c55e);
        gate.statusLightMat.emissive.setHex(0x22c55e);
        gate.statusLightMat.emissiveIntensity = 2.0;
      } else if (gate.targetOpen || gate.openProgress > 0.05) {
        gate.statusLightMat.color.setHex(0xf59e0b);
        gate.statusLightMat.emissive.setHex(0xf59e0b);
        gate.statusLightMat.emissiveIntensity =
          Math.sin(this.elapsed * 12.0) > 0 ? 2.6 : 0.4;
      } else {
        gate.statusLightMat.color.setHex(0xff2446);
        gate.statusLightMat.emissive.setHex(0xff2446);
        gate.statusLightMat.emissiveIntensity = 2.0;
      }

      if (pDistSq <= 16.0 * 16.0 && playerPos.y < 8.0) {
        prompt = isClear
          ? `${gate.label} · Clear`
          : `${gate.label} · Opening...`;
      }
    }

    this.activePrompt = prompt;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
