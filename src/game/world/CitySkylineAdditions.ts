import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { NightGlowPool } from './NightGlowPool';

export interface BillboardSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rotY: number;
  title: string;
  subtitle: string;
  badge: string;
  accentHex: string;
  bgHex: string;
  silhouetteKind: 'killa' | 'vanguard' | 'five' | 'tempo' | 'blink' | 'drake';
  isTrap?: boolean;
}

interface BreakShard {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
}

const MAGLEV_TRACK_Y = 26.0;
const MAGLEV_SPEED_U_PER_SEC = 0.036; // ~26 m/s around ~760m loop
const TRAP_SHARD_COUNT = 72;

export const HIDEOUT_POS = new THREE.Vector3(-98, 0.2, 56);
export const FOUNDERS_CRATER_POS = new THREE.Vector3(34, 0.21, -24);
export const EMILY1_DROP_POS = new THREE.Vector3(0, MAGLEV_TRACK_Y + 0.92, 97.6);
export const TRAP_BILLBOARD_CENTER = new THREE.Vector3(65, 21.5, 152.5);
export const TRAP_BILLBOARD_INSIDE_POS = new THREE.Vector3(65, 19.6, 154.6);

function makeBillboardTexture(spec: BillboardSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich sleek background gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, spec.bgHex);
  grad.addColorStop(0.65, '#070b14');
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal tech stripes
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = spec.accentHex;
  for (let i = -2; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 75, 0);
    ctx.lineTo(i * 75 + 24, 0);
    ctx.lineTo(i * 75 - 80, 256);
    ctx.lineTo(i * 75 - 104, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Accent border & corner brackets
  ctx.strokeStyle = spec.accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  // Stylized graphic emblem on right side
  ctx.save();
  ctx.translate(415, 128);
  ctx.fillStyle = spec.accentHex;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;

  if (spec.silhouetteKind === 'killa') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const r = 52;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('K', 0, 2);
  } else if (spec.silhouetteKind === 'vanguard') {
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(44, -36);
    ctx.lineTo(36, 24);
    ctx.lineTo(0, 58);
    ctx.lineTo(-36, 24);
    ctx.lineTo(-44, -36);
    ctx.closePath();
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  } else if (spec.silhouetteKind === 'five') {
    const colors = ['#38bdf8', '#facc15', '#14b8a6', '#a855f7', '#fb7185'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(-52 + i * 26, -12 + Math.abs(i - 2) * 8, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-59 + i * 26, 4 + Math.abs(i - 2) * 8, 14, 34);
    }
  } else if (spec.silhouetteKind === 'tempo') {
    ctx.beginPath();
    ctx.moveTo(12, -56);
    ctx.lineTo(-22, 4);
    ctx.lineTo(6, 4);
    ctx.lineTo(-14, 58);
    ctx.lineTo(32, -8);
    ctx.lineTo(2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (spec.silhouetteKind === 'blink') {
    for (const r of [48, 32, 16]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(-18, 0, i * 13, -0.8, 0.8);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Top badge
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(28, 28, 168, 28);
  ctx.fillStyle = '#050811';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.badge, 38, 42);

  // Main headline
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(spec.title, 28, 114);

  // Subtitle
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(spec.subtitle, 28, 162);

  // Footer microbar
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(28, 206, 260, 5);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 13px monospace';
  ctx.fillText('MERIDIAN CITY · KILLA NETWORK', 28, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCraterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 246);
  grad.addColorStop(0, 'rgba(10, 8, 7, 0.96)');
  grad.addColorStop(0.38, 'rgba(28, 18, 14, 0.88)');
  grad.addColorStop(0.72, 'rgba(30, 25, 22, 0.56)');
  grad.addColorStop(1, 'rgba(15, 15, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(256, 256, 246, 0, Math.PI * 2);
  ctx.fill();

  // Scorch rays & fracture cracks
  ctx.strokeStyle = 'rgba(255, 110, 20, 0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.14;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 18, 256 + Math.sin(a) * 18);
    ctx.lineTo(
      256 + Math.cos(a + 0.08) * 120,
      256 + Math.sin(a + 0.08) * 120,
    );
    ctx.lineTo(256 + Math.cos(a) * 215, 256 + Math.sin(a) * 215);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(5, 5, 7, 0.9)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(
      256 + Math.cos(a - 0.05) * 95,
      256 + Math.sin(a - 0.05) * 95,
    );
    ctx.lineTo(256 + Math.cos(a + 0.04) * 195, 256 + Math.sin(a + 0.04) * 195);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeHideoutSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07130d';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#4ade80';
  ctx.font = '800 32px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('METRO LINE 4 · CLOSED', 256, 46);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px monospace';
  ctx.fillText('SECTOR WEST ACCESS · RESTRICTED', 256, 88);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class CitySkylineAdditions {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];
  private readonly newsBillboards: {
    mat: THREE.MeshStandardMaterial;
    defaultTex: THREE.CanvasTexture;
    spec: BillboardSpec;
    defeatedTex: THREE.CanvasTexture | null;
  }[] = [];
  private klaxonDefeated = false;
  private blinkDefeated = false;

  private readonly maglevCurve: THREE.CatmullRomCurve3;
  private readonly maglevTrainGroup = new THREE.Group();
  private readonly maglevCars: THREE.Group[] = [];
  private trainProgress = 0.08;
  private readonly trainWorldPos = new THREE.Vector3();
  private readonly trainForward = new THREE.Vector3(1, 0, 0);

  // Interactive Trap Billboard (Emily #2)
  private trapScreenMesh!: THREE.Mesh;
  private trapScreenShattered = false;
  private trapShardsInst!: THREE.InstancedMesh;
  private readonly trapShards: BreakShard[] = [];
  private readonly shardDummy = new THREE.Object3D();

  // Founders Crater Decal
  private readonly craterGroup = new THREE.Group();
  private readonly hideoutSignMat: THREE.MeshBasicMaterial;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'MeridianCitySkylineAdditions';
    scene.add(this.root);

    // 1. Elevated Maglev Loop Curve (y = 26m, weaving cleanly between central blocks & outer avenues)
    this.maglevCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-82, MAGLEV_TRACK_Y, -96),
        new THREE.Vector3(0, MAGLEV_TRACK_Y, -98),
        new THREE.Vector3(82, MAGLEV_TRACK_Y, -96),
        new THREE.Vector3(100, MAGLEV_TRACK_Y, -50),
        new THREE.Vector3(102, MAGLEV_TRACK_Y, 0),
        new THREE.Vector3(98, MAGLEV_TRACK_Y, 55),
        new THREE.Vector3(82, MAGLEV_TRACK_Y, 96),
        new THREE.Vector3(0, MAGLEV_TRACK_Y, 97.6),
        new THREE.Vector3(-82, MAGLEV_TRACK_Y, 96),
        new THREE.Vector3(-100, MAGLEV_TRACK_Y, 52),
        new THREE.Vector3(-102, MAGLEV_TRACK_Y, 0),
        new THREE.Vector3(-98, MAGLEV_TRACK_Y, -52),
      ],
      true,
      'catmullrom',
      0.28,
    );

    this.buildMaglevViaduct();
    this.buildMaglevTrain();
    this.buildGiantBillboards();
    this.buildFoundersCrater();
    this.hideoutSignMat = this.buildAbandonedSubwayEntrance();
    this.updateTrainTransform();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  private buildMaglevViaduct(): void {
    const beamMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.65,
      }),
    );
    const railMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.65,
        roughness: 0.2,
      }),
    );

    const SEGMENTS = 128;
    const pts = this.maglevCurve.getSpacedPoints(SEGMENTS);

    const beamGeo = this.trackGeo(new THREE.BoxGeometry(3.8, 1.4, 1.0));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 0.22, 1.0));

    const beamInst = new THREE.InstancedMesh(beamGeo, beamMat, SEGMENTS);
    const railInst = new THREE.InstancedMesh(railGeo, railMat, SEGMENTS * 2);

    const dummy = new THREE.Object3D();
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    let railIdx = 0;
    for (let i = 0; i < SEGMENTS; i++) {
      pA.copy(pts[i]);
      pB.copy(pts[(i + 1) % SEGMENTS]);
      mid.addVectors(pA, pB).multiplyScalar(0.5);
      dir.subVectors(pB, pA);
      const len = dir.length();
      dir.normalize();
      right.crossVectors(dir, up).normalize();

      const yaw = Math.atan2(dir.x, dir.z);
      dummy.position.set(mid.x, MAGLEV_TRACK_Y - 0.72, mid.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, len * 1.06);
      dummy.updateMatrix();
      beamInst.setMatrixAt(i, dummy.matrix);

      const cos = Math.abs(Math.cos(yaw));
      const sin = Math.abs(Math.sin(yaw));
      const segId = `sky-maglev-deck-${i}`;
      this.collision.addCenteredBox(
        segId,
        mid.x,
        MAGLEV_TRACK_Y - 1.42,
        mid.z,
        3.9 * cos + len * 1.06 * sin,
        1.45,
        3.9 * sin + len * 1.06 * cos,
        { blockCamera: false, tag: 'bridge' },
      );
      this.colliderIds.push(segId);

      for (const side of [-1, 1]) {
        dummy.position.set(
          mid.x + right.x * side * 1.88,
          MAGLEV_TRACK_Y + 0.08,
          mid.z + right.z * side * 1.88,
        );
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, len * 1.06);
        dummy.updateMatrix();
        railInst.setMatrixAt(railIdx++, dummy.matrix);
      }
    }
    beamInst.instanceMatrix.needsUpdate = true;
    railInst.instanceMatrix.needsUpdate = true;
    this.root.add(beamInst, railInst);

    // Grounded concrete & neon piers placed cleanly along sidewalk corridors
    const pierPositions: [number, number][] = [
      [-60, -96],
      [0, -98],
      [60, -96],
      [100, -82],
      [102, 0],
      [98, 72],
      [60, 97],
      [-28, 97.4],
      [-78, 96],
      [-101, 20],
      [-101, -24],
      [-92, -82],
    ];
    const pierGeo = this.trackGeo(new THREE.CylinderGeometry(0.95, 1.35, MAGLEV_TRACK_Y - 1.4, 10));
    const pierCapGeo = this.trackGeo(new THREE.BoxGeometry(4.4, 1.1, 2.2));
    const pierBandGeo = this.trackGeo(new THREE.CylinderGeometry(1.02, 1.02, 0.35, 10));

    const pierInst = new THREE.InstancedMesh(pierGeo, beamMat, pierPositions.length);
    const bandInst = new THREE.InstancedMesh(pierBandGeo, railMat, pierPositions.length);

    pierPositions.forEach(([px, pz], idx) => {
      dummy.position.set(px, (MAGLEV_TRACK_Y - 1.4) * 0.5, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pierInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(px, MAGLEV_TRACK_Y - 3.0, pz);
      dummy.updateMatrix();
      bandInst.setMatrixAt(idx, dummy.matrix);

      const cap = new THREE.Mesh(pierCapGeo, beamMat);
      cap.position.set(px, MAGLEV_TRACK_Y - 1.4, pz);
      this.root.add(cap);

      const pierId = `sky-maglev-pier-${idx}`;
      this.collision.addCenteredBox(
        pierId,
        px,
        0,
        pz,
        2.3,
        MAGLEV_TRACK_Y - 1.4,
        2.3,
        { blockCamera: true, tag: 'pillar' },
      );
      this.colliderIds.push(pierId);
    });
    pierInst.instanceMatrix.needsUpdate = true;
    bandInst.instanceMatrix.needsUpdate = true;
    this.root.add(pierInst, bandInst);
  }

  private buildMaglevTrain(): void {
    this.root.add(this.maglevTrainGroup);

    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.25,
        metalness: 0.65,
      }),
    );
    const darkTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
        metalness: 0.5,
      }),
    );
    const glowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
      }),
    );
    const headlightMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );

    const carGeo = this.trackGeo(new THREE.BoxGeometry(2.75, 2.55, 8.6));
    const glassBandGeo = this.trackGeo(new THREE.BoxGeometry(2.82, 0.92, 7.6));
    const underStripGeo = this.trackGeo(new THREE.BoxGeometry(2.88, 0.22, 8.2));
    const noseGeo = this.trackGeo(new THREE.ConeGeometry(1.55, 3.6, 4));
    noseGeo.rotateY(Math.PI / 4);
    noseGeo.rotateX(Math.PI / 2);

    for (let c = 0; c < 3; c++) {
      const car = new THREE.Group();
      const shell = new THREE.Mesh(carGeo, bodyMat);
      shell.position.y = 1.48;
      car.add(shell);

      const glass = new THREE.Mesh(glassBandGeo, darkTrimMat);
      glass.position.y = 1.72;
      car.add(glass);

      const strip = new THREE.Mesh(underStripGeo, glowMat);
      strip.position.y = 0.44;
      car.add(strip);

      if (c === 0) {
        const nose = new THREE.Mesh(noseGeo, bodyMat);
        nose.scale.set(1.18, 0.92, 1.0);
        nose.position.set(0, 1.25, 5.9);
        car.add(nose);

        const beam = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(1.8, 0.32, 0.25)),
          headlightMat,
        );
        beam.position.set(0, 1.15, 7.45);
        car.add(beam);
      } else if (c === 2) {
        const tail = new THREE.Mesh(noseGeo, darkTrimMat);
        tail.rotation.y = Math.PI;
        tail.scale.set(1.14, 0.88, 0.9);
        tail.position.set(0, 1.25, -5.6);
        car.add(tail);
      }

      this.maglevCars.push(car);
      this.maglevTrainGroup.add(car);
    }
  }

  private buildGiantBillboards(): void {
    const specs: BillboardSpec[] = [
      {
        id: 'bb-killa-improve-trap',
        x: TRAP_BILLBOARD_CENTER.x,
        y: TRAP_BILLBOARD_CENTER.y,
        z: TRAP_BILLBOARD_CENTER.z,
        width: 11.8,
        height: 6.4,
        rotY: Math.PI, // Facing -Z toward downtown & skyline chase
        title: 'WE IMPROVED IT.',
        subtitle: 'NEXT-GEN BIO-GENESIS · KILLA INC',
        badge: 'KILLA INC.',
        accentHex: '#ff7b00',
        bgHex: '#1e1008',
        silhouetteKind: 'killa',
        isTrap: true,
      },
      {
        id: 'bb-vanguard-financial',
        x: 162.8,
        y: 30,
        z: -180,
        width: 14,
        height: 7.4,
        rotY: -Math.PI / 2,
        title: 'VANGUARD',
        subtitle: "MERIDIAN'S SHIELD · 6 YEARS STRONG",
        badge: 'THE FIVE · 01',
        accentHex: '#38bdf8',
        bgHex: '#08182e',
        silhouetteKind: 'vanguard',
      },
      {
        id: 'bb-five-apex',
        x: -136.8,
        y: 31,
        z: -155,
        width: 14.5,
        height: 7.5,
        rotY: Math.PI / 2,
        title: 'MEET THE FIVE',
        subtitle: 'PROTECTING MERIDIAN SINCE 2024',
        badge: 'KILLA HEROES',
        accentHex: '#f59e0b',
        bgHex: '#121828',
        silhouetteKind: 'five',
      },
      {
        id: 'bb-tempo-sw',
        x: -40,
        y: 22.5,
        z: 50.2,
        width: 12.2,
        height: 6.2,
        rotY: 0,
        title: 'FASTER THAN LIGHT',
        subtitle: 'TEMPO · KILLA TRANSIT PARTNERSHIP',
        badge: 'THE FIVE · 02',
        accentHex: '#facc15',
        bgHex: '#1f1806',
        silhouetteKind: 'tempo',
      },
      {
        id: 'bb-blink-east',
        x: 182.8,
        y: 27,
        z: -80,
        width: 13.0,
        height: 6.8,
        rotY: -Math.PI / 2,
        title: 'EVERYWHERE AT ONCE',
        subtitle: 'BLINK · KILLA QUANTUM LOGISTICS',
        badge: 'THE FIVE · 04',
        accentHex: '#14b8a6',
        bgHex: '#06201f',
        silhouetteKind: 'blink',
      },
      {
        id: 'bb-drake-se',
        x: 44,
        y: 19.5,
        z: 31.2,
        width: 11.4,
        height: 5.8,
        rotY: Math.PI,
        title: 'UNBREAKABLE VOICE',
        subtitle: 'DRAKE · HARBOR DEFENSE INITIATIVE',
        badge: 'THE FIVE · 03',
        accentHex: '#a855f7',
        bgHex: '#1a0a2e',
        silhouetteKind: 'drake',
      },
      {
        id: 'bb-killa-mall',
        x: 42,
        y: 12.6,
        z: -142.2,
        width: 13.2,
        height: 6.4,
        rotY: 0,
        title: 'KILLA INC: WE IMPROVED IT',
        subtitle: 'MERIDIAN TOWER FLAGSHIP EXPERIENCE',
        badge: 'SPONSORED',
        accentHex: '#fb7185',
        bgHex: '#240812',
        silhouetteKind: 'killa',
      },
    ];

    const frameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.4,
        metalness: 0.72,
      }),
    );

    for (const spec of specs) {
      const bbGroup = new THREE.Group();
      bbGroup.position.set(spec.x, spec.y, spec.z);
      bbGroup.rotation.y = spec.rotY;
      this.root.add(bbGroup);

      const tex = this.trackTex(makeBillboardTexture(spec));
      const screenMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 1.05,
          roughness: 0.25,
          metalness: 0.1,
          side: spec.isTrap ? THREE.DoubleSide : THREE.FrontSide,
          transparent: Boolean(spec.isTrap),
          opacity: spec.isTrap ? 0.94 : 1.0,
        }),
      );

      if (spec.isTrap) {
        // Recessed hollow LED trap box (4.4m deep behind screen) so PHONIX can be dropped inside & punch out!
        const boxDepth = 4.6;
        const wallMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            emissive: 0xff6b00,
            emissiveIntensity: 0.28,
            roughness: 0.5,
            side: THREE.DoubleSide,
          }),
        );
        const backPanel = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spec.width + 0.6, spec.height + 0.6, 0.3)),
          wallMat,
        );
        backPanel.position.z = -boxDepth;
        bbGroup.add(backPanel);

        const roof = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spec.width + 0.6, 0.3, boxDepth)),
          frameMat,
        );
        roof.position.set(0, spec.height * 0.5 + 0.15, -boxDepth * 0.5);
        const floor = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spec.width + 0.6, 0.35, boxDepth)),
          frameMat,
        );
        floor.position.set(0, -spec.height * 0.5 - 0.15, -boxDepth * 0.5);
        bbGroup.add(roof, floor);

        for (const sx of [-1, 1]) {
          const sideWall = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.35, spec.height + 0.6, boxDepth)),
            wallMat,
          );
          sideWall.position.set(sx * (spec.width * 0.5 + 0.15), 0, -boxDepth * 0.5);
          bbGroup.add(sideWall);
        }

        // Front breakable LED glass panel (sits at +Z in local billboard coords -> world Z = 152.5 facing -Z)
        this.trapScreenMesh = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(spec.width, spec.height)),
          screenMat,
        );
        this.trapScreenMesh.position.z = 0.05;
        bbGroup.add(this.trapScreenMesh);

        // Glowing frame trim
        const topTrim = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spec.width + 0.8, 0.25, 0.4)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff7b00 })),
        );
        topTrim.position.set(0, spec.height * 0.5 + 0.25, 0.1);
        bbGroup.add(topTrim);

        // Hollow room colliders oriented with rotY = Math.PI (local -Z -> world +Z)
        const baseTrapY = spec.y - spec.height * 0.5 - 0.35;
        this.collision.addCenteredBox(
          'bb-trap-back',
          spec.x,
          baseTrapY,
          spec.z + boxDepth,
          spec.width + 0.6,
          spec.height + 0.6,
          0.4,
          { blockCamera: true, tag: 'billboard' },
        );
        this.collision.addCenteredBox(
          'bb-trap-roof',
          spec.x,
          spec.y + spec.height * 0.5,
          spec.z + boxDepth * 0.5,
          spec.width + 0.6,
          0.4,
          boxDepth,
          { blockCamera: true, tag: 'billboard' },
        );
        this.collision.addCenteredBox(
          'bb-trap-floor',
          spec.x,
          baseTrapY,
          spec.z + boxDepth * 0.5,
          spec.width + 0.6,
          0.4,
          boxDepth,
          { blockCamera: true, tag: 'billboard' },
        );
        for (const sx of [-1, 1]) {
          const wallId = sx < 0 ? 'bb-trap-left' : 'bb-trap-right';
          this.collision.addCenteredBox(
            wallId,
            spec.x + sx * (spec.width * 0.5 + 0.15),
            baseTrapY,
            spec.z + boxDepth * 0.5,
            0.4,
            spec.height + 0.6,
            boxDepth,
            { blockCamera: true, tag: 'billboard' },
          );
          this.colliderIds.push(wallId);
        }
        this.collision.addCenteredBox(
          'bb-trap-front',
          spec.x,
          baseTrapY,
          spec.z - 0.05,
          spec.width,
          spec.height,
          0.35,
          { blockCamera: true, tag: 'billboard' },
        );
        this.colliderIds.push('bb-trap-back', 'bb-trap-roof', 'bb-trap-floor', 'bb-trap-front');
      } else {
        const casing = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spec.width + 0.7, spec.height + 0.7, 0.55)),
          frameMat,
        );
        bbGroup.add(casing);

        const face = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(spec.width, spec.height)),
          screenMat,
        );
        face.position.z = 0.3;
        bbGroup.add(face);
        this.newsBillboards.push({
          mat: screenMat,
          defaultTex: tex,
          spec,
          defeatedTex: null,
        });

        const cos = Math.abs(Math.cos(spec.rotY));
        const sin = Math.abs(Math.sin(spec.rotY));
        const bw = spec.width + 0.7;
        const bd = 0.75;
        const colId = `sky-bb-${spec.id}`;
        this.collision.addCenteredBox(
          colId,
          spec.x,
          spec.y - spec.height * 0.5 - 0.35,
          spec.z,
          bw * cos + bd * sin,
          spec.height + 0.7,
          bw * sin + bd * cos,
          { blockCamera: true, tag: 'billboard' },
        );
        this.colliderIds.push(colId);
      }
    }

    // Instanced colorful glowing pixel shards for Emily #2 Billboard Breakout
    const shardGeo = this.trackGeo(new THREE.BoxGeometry(0.7, 0.5, 0.18));
    const shardMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff9a3c,
        side: THREE.DoubleSide,
      }),
    );
    this.trapShardsInst = new THREE.InstancedMesh(shardGeo, shardMat, TRAP_SHARD_COUNT);
    this.trapShardsInst.visible = false;
    this.trapShardsInst.frustumCulled = false;
    this.root.add(this.trapShardsInst);

    for (let i = 0; i < TRAP_SHARD_COUNT; i++) {
      this.trapShards.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
      });
    }
  }

  private buildFoundersCrater(): void {
    this.craterGroup.position.copy(FOUNDERS_CRATER_POS);
    this.craterGroup.visible = false;
    this.root.add(this.craterGroup);

    const craterTex = this.trackTex(makeCraterTexture());
    const decalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: craterTex,
        transparent: true,
        roughness: 0.92,
        metalness: 0.08,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    const decal = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(6.4, 32)),
      decalMat,
    );
    decal.rotation.x = -Math.PI * 0.5;
    decal.position.y = 0.02;
    this.craterGroup.add(decal);

    // Charcoal rubble ring around crater rim
    const rubbleGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
    const rubbleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1c1917,
        roughness: 0.95,
      }),
    );
    const rubbleInst = new THREE.InstancedMesh(rubbleGeo, rubbleMat, 22);
    const d = new THREE.Object3D();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const rad = 3.2 + (i % 3) * 0.65;
      d.position.set(Math.cos(a) * rad, 0.08, Math.sin(a) * rad);
      d.rotation.set(i * 0.5, a, i * 0.3);
      d.scale.set(1.2 + (i % 2) * 0.5, 0.5, 1.0 + (i % 3) * 0.3);
      d.updateMatrix();
      rubbleInst.setMatrixAt(i, d.matrix);
    }
    rubbleInst.instanceMatrix.needsUpdate = true;
    this.craterGroup.add(rubbleInst);

    // Faint warm ember core ring in center of crater
    const emberMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff6b00,
        transparent: true,
        opacity: 0.32,
      }),
    );
    const emberCore = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.25, 1.1, 20)),
      emberMat,
    );
    emberCore.rotation.x = -Math.PI * 0.5;
    emberCore.position.y = 0.035;
    this.craterGroup.add(emberCore);
  }

  private buildAbandonedSubwayEntrance(): THREE.MeshBasicMaterial {
    const group = new THREE.Group();
    group.position.set(HIDEOUT_POS.x, 0, HIDEOUT_POS.z);
    group.rotation.y = Math.PI * 0.5; // Opens facing East toward downtown alley
    this.root.add(group);

    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.88,
        metalness: 0.12,
      }),
    );
    const rustIronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f2e26,
        roughness: 0.78,
        metalness: 0.55,
      }),
    );

    // Side & back concrete parapet walls framing a closed stairwell canopy
    for (const sz of [-2.2, 2.2]) {
      const side = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.2, 1.45, 0.38)),
        concreteMat,
      );
      side.position.set(0, 0.72, sz);
      group.add(side);
    }
    const back = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 2.8, 4.78)),
      concreteMat,
    );
    back.position.set(-2.9, 1.4, 0);
    group.add(back);

    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(6.4, 0.28, 4.9)),
      rustIronMat,
    );
    canopy.position.set(0, 2.85, 0);
    canopy.rotation.z = -0.08;
    group.add(canopy);

    // Dark recessed stairwell threshold + padlocked iron bars
    const darkHole = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.2, 2.6, 3.9)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x030712 })),
    );
    darkHole.position.set(-0.4, 1.3, 0);
    group.add(darkHole);

    const barGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.65, 6));
    for (let b = -3; b <= 3; b++) {
      const bar = new THREE.Mesh(barGeo, rustIronMat);
      bar.position.set(2.4, 1.32, b * 0.55);
      group.add(bar);
    }

    // Flickering green METRO LINE 4 · CLOSED sign over entrance
    const signTex = this.trackTex(makeHideoutSignTexture());
    const signMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: signTex,
      }),
    );
    const signMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 1.05, 4.2)),
      signMat,
    );
    signMesh.position.set(3.18, 2.55, 0);
    group.add(signMesh);

    // Colliders for abandoned subway station shell & roof canopy (rotated +90 deg Y)
    this.collision.addCenteredBox(
      'sky-hideout-canopy',
      HIDEOUT_POS.x,
      2.65,
      HIDEOUT_POS.z,
      4.9,
      0.45,
      6.4,
      { blockCamera: true, tag: 'building' },
    );
    this.collision.addCenteredBox(
      'sky-hideout-back',
      HIDEOUT_POS.x,
      0,
      HIDEOUT_POS.z + 2.9,
      4.8,
      2.85,
      0.45,
      { blockCamera: true, tag: 'wall' },
    );
    this.collision.addCenteredBox(
      'sky-hideout-gate',
      HIDEOUT_POS.x,
      0,
      HIDEOUT_POS.z - 2.4,
      4.1,
      2.7,
      0.35,
      { blockCamera: true, tag: 'wall' },
    );
    this.collision.addCenteredBox(
      'sky-hideout-side-w',
      HIDEOUT_POS.x - 2.2,
      0,
      HIDEOUT_POS.z,
      0.4,
      1.5,
      6.2,
      { blockCamera: true, tag: 'wall' },
    );
    this.collision.addCenteredBox(
      'sky-hideout-side-e',
      HIDEOUT_POS.x + 2.2,
      0,
      HIDEOUT_POS.z,
      0.4,
      1.5,
      6.2,
      { blockCamera: true, tag: 'wall' },
    );
    this.colliderIds.push(
      'sky-hideout-canopy',
      'sky-hideout-back',
      'sky-hideout-gate',
      'sky-hideout-side-w',
      'sky-hideout-side-e',
    );

    return signMat;
  }

  public shatterTrapBillboard(): void {
    if (this.trapScreenShattered) return;
    this.trapScreenShattered = true;
    this.trapScreenMesh.visible = false;
    this.collision.setBoxEnabled('bb-trap-front', false);
    this.trapShardsInst.visible = true;

    for (let i = 0; i < TRAP_SHARD_COUNT; i++) {
      const s = this.trapShards[i];
      s.active = true;
      s.x = TRAP_BILLBOARD_CENTER.x + (Math.random() - 0.5) * 10.5;
      s.y = TRAP_BILLBOARD_CENTER.y + (Math.random() - 0.5) * 5.2;
      s.z = TRAP_BILLBOARD_CENTER.z - 0.2;
      s.vx = (Math.random() - 0.5) * 16;
      s.vy = 2 + Math.random() * 10;
      s.vz = -14 - Math.random() * 16; // Explodes outward toward -Z!
      s.rx = Math.random() * 6;
      s.ry = Math.random() * 6;
      s.rz = Math.random() * 6;
      s.vrx = (Math.random() - 0.5) * 14;
      s.vry = (Math.random() - 0.5) * 14;
      s.vrz = (Math.random() - 0.5) * 14;
      s.scale = 0.65 + Math.random() * 0.85;
    }
  }

  public resetTrapBillboard(): void {
    this.trapScreenShattered = false;
    this.trapScreenMesh.visible = true;
    this.collision.setBoxEnabled('bb-trap-front', true);
    this.trapShardsInst.visible = false;
    for (let i = 0; i < this.trapShards.length; i++) {
      this.trapShards[i].active = false;
    }
  }

  public isTrapBillboardShattered(): boolean {
    return this.trapScreenShattered;
  }

  public setFoundersCraterVisible(visible: boolean): void {
    this.craterGroup.visible = visible;
  }

  public isFoundersCraterVisible(): boolean {
    return this.craterGroup.visible;
  }

  /**
   * Positions the maglev train along the loop directly for synchronized Emily #1 ambush.
   */
  public positionTrainForEmilyAmbush(): void {
    // South straight stretch around (62, 26, 97) moving West (-X) toward EMILY1_DROP_POS (0, 26.9, 97.6)
    // Sample closest u near (62, 26, 97)
    this.trainProgress = 0.54;
    this.updateTrainTransform();
  }

  public getTrainWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.trainWorldPos);
  }

  private readonly maglevTmpPos = new THREE.Vector3();
  private readonly maglevTmpTan = new THREE.Vector3();
  private maglevTick = 0;

  private updateTrainTransform(): void {
    const carOffsets = [0.015, 0, -0.015];
    for (let i = 0; i < this.maglevCars.length; i++) {
      const u = (((this.trainProgress + carOffsets[i]) % 1) + 1) % 1;
      this.maglevCurve.getPointAt(u, this.maglevTmpPos);
      this.maglevCurve.getTangentAt(u, this.maglevTmpTan);
      const car = this.maglevCars[i];
      car.position.set(this.maglevTmpPos.x, MAGLEV_TRACK_Y + 0.16, this.maglevTmpPos.z);
      car.rotation.set(0, Math.atan2(this.maglevTmpTan.x, this.maglevTmpTan.z), 0);
      if (i === 0) {
        this.trainWorldPos.copy(car.position);
        this.trainForward.copy(this.maglevTmpTan);
      }
    }
  }

  public update(dt: number, elapsedSec: number, playerPos?: THREE.Vector3): void {
    if (!this.root.visible) return;
    this.maglevTick++;
    this.trainProgress = (this.trainProgress + dt * MAGLEV_SPEED_U_PER_SEC) % 1;

    const dSq = playerPos
      ? playerPos.x * playerPos.x + playerPos.z * playerPos.z
      : 0;
    if (!playerPos || dSq < 520 * 520 || this.maglevTick % 4 === 0) {
      this.updateTrainTransform();
    }

    // Subtle green flicker on abandoned subway sign only when close enough to read
    if (!playerPos || dSq < 320 * 320) {
      const flicker = 0.85 + Math.sin(elapsedSec * 9.0) * 0.08 + (Math.sin(elapsedSec * 31.0) > 0.94 ? -0.35 : 0);
      this.hideoutSignMat.color.setScalar(Math.max(0.45, flicker));
    }

    // Animate shattering trap billboard shards
    if (this.trapShardsInst.visible) {
      let anyVisible = false;
      for (let i = 0; i < this.trapShards.length; i++) {
        const s = this.trapShards[i];
        if (!s.active) {
          this.shardDummy.position.set(0, -500, 0);
          this.shardDummy.scale.setScalar(0.001);
          this.shardDummy.updateMatrix();
          this.trapShardsInst.setMatrixAt(i, this.shardDummy.matrix);
          continue;
        }
        anyVisible = true;
        s.vy -= 22 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        s.rz += s.vrz * dt;
        if (s.y < -1) {
          s.active = false;
        }
        this.shardDummy.position.set(s.x, s.y, s.z);
        this.shardDummy.rotation.set(s.rx, s.ry, s.rz);
        this.shardDummy.scale.setScalar(s.scale);
        this.shardDummy.updateMatrix();
        this.trapShardsInst.setMatrixAt(i, this.shardDummy.matrix);
      }
      this.trapShardsInst.instanceMatrix.needsUpdate = true;
      if (!anyVisible) {
        this.trapShardsInst.visible = false;
      }
    }
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (!this.root.visible) return;
    pool.submitAnchor(
      this.trainWorldPos.x,
      this.trainWorldPos.y + 1.4,
      this.trainWorldPos.z,
      this.trainWorldPos.y,
      0x22d3ee,
      4.5,
      14.0,
    );
    pool.submitAnchor(
      TRAP_BILLBOARD_CENTER.x,
      TRAP_BILLBOARD_CENTER.y,
      TRAP_BILLBOARD_CENTER.z,
      0,
      0xff7b00,
      6.0,
      16.0,
    );
    pool.submitAnchor(
      HIDEOUT_POS.x + 2.5,
      2.4,
      HIDEOUT_POS.z,
      0,
      0x22c55e,
      3.0,
      9.0,
    );
  }

  public setKlaxonDefeated(defeated: boolean): void {
    if (this.klaxonDefeated === defeated) return;
    this.klaxonDefeated = defeated;
    for (const entry of this.newsBillboards) {
      if (defeated) {
        if (!entry.defeatedTex) {
          entry.defeatedTex = this.trackTex(
            makeBillboardTexture({
              ...entry.spec,
              title: 'KLAXON DEFEATED',
              subtitle: 'KLAXON DEFEATED AT MERIDIAN ARENA',
              badge: 'BREAKING NEWS',
              accentHex: '#fbbf24',
              bgHex: '#0c1020',
            }),
          );
        }
        entry.mat.map = entry.defeatedTex;
        entry.mat.emissiveMap = entry.defeatedTex;
      } else {
        entry.mat.map = entry.defaultTex;
        entry.mat.emissiveMap = entry.defaultTex;
      }
      entry.mat.needsUpdate = true;
    }
  }

  public setBlinkDefeated(defeated: boolean): void {
    if (this.blinkDefeated === defeated) return;
    this.blinkDefeated = defeated;
    for (const entry of this.newsBillboards) {
      if (defeated) {
        const blinkTex = this.trackTex(
          makeBillboardTexture({
            ...entry.spec,
            title: 'BLINK DEFEATED',
            subtitle: 'KILLA VAULT NETWORK SECURE',
            badge: 'BREAKING NEWS',
            accentHex: '#2dd4bf',
            bgHex: '#06181c',
          }),
        );
        entry.mat.map = blinkTex;
        entry.mat.emissiveMap = blinkTex;
      } else if (this.klaxonDefeated && entry.defeatedTex) {
        entry.mat.map = entry.defeatedTex;
        entry.mat.emissiveMap = entry.defeatedTex;
      } else {
        entry.mat.map = entry.defaultTex;
        entry.mat.emissiveMap = entry.defaultTex;
      }
      entry.mat.needsUpdate = true;
    }
  }

  private marionetteDefeated = false;

  public setMarionetteDefeated(defeated: boolean): void {
    if (this.marionetteDefeated === defeated) return;
    this.marionetteDefeated = defeated;
    for (const entry of this.newsBillboards) {
      if (defeated) {
        const mTex = this.trackTex(
          makeBillboardTexture({
            ...entry.spec,
            title: 'MARIONETTE DEFEATED',
            subtitle: 'LOWELL DISTRICT RESIDENTS RECOVERING',
            badge: 'BREAKING NEWS',
            accentHex: '#c084fc',
            bgHex: '#0d071a',
          }),
        );
        entry.mat.map = mTex;
        entry.mat.emissiveMap = mTex;
      } else if (this.blinkDefeated) {
        const blinkTex = this.trackTex(
          makeBillboardTexture({
            ...entry.spec,
            title: 'BLINK DEFEATED',
            subtitle: 'KILLA VAULT NETWORK SECURE',
            badge: 'BREAKING NEWS',
            accentHex: '#2dd4bf',
            bgHex: '#06181c',
          }),
        );
        entry.mat.map = blinkTex;
        entry.mat.emissiveMap = blinkTex;
      } else if (this.klaxonDefeated && entry.defeatedTex) {
        entry.mat.map = entry.defeatedTex;
        entry.mat.emissiveMap = entry.defeatedTex;
      } else {
        entry.mat.map = entry.defaultTex;
        entry.mat.emissiveMap = entry.defaultTex;
      }
      entry.mat.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.colliderIds.forEach((id) => this.collision.removeBox(id));
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
