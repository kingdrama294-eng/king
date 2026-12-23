import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ColliderBox } from '../types';
import { NightGlowPool } from './NightGlowPool';

export const HALCYON_CENTER_X = 258;
export const HALCYON_CENTER_Z = -48;
export const HALCYON_WIDTH = 44; // X extent (-22..+22)
export const HALCYON_DEPTH = 38; // Z extent (-19..+19)
export const HALCYON_ROOF_Y = 192; // 2nd tallest building in Meridian City (below KILLA Tower)

export interface HalcyonRigHazard {
  index: number;
  pivot: THREE.Group;
  platform: THREE.Mesh;
  baseY: number;
  baseX: number;
  swingPhase: number;
  swingSpeed: number;
  worldPos: THREE.Vector3;
}

export interface HalcyonFlyingCar {
  mesh: THREE.Group;
  laneSide: 'north' | 'west';
  offset: number;
  speed: number;
  y: number;
  dir: number;
  worldPos: THREE.Vector3;
}

export interface HalcyonBurstPane {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  age: number;
  active: boolean;
}

function makeHalcyonGlassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#0f2942');
  grad.addColorStop(0.5, '#0b1e33');
  grad.addColorStop(1, '#061221');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Horizontal floor bands + subtle warm/cyan interior office glow
  for (let y = 0; y < 1024; y += 22) {
    ctx.fillStyle = '#071322';
    ctx.fillRect(0, y, 512, 4);
    for (let x = 8; x < 512; x += 32) {
      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const frac = seed - Math.floor(seed);
      if (frac > 0.62) {
        ctx.fillStyle =
          frac > 0.88
            ? 'rgba(94, 234, 212, 0.35)'
            : 'rgba(186, 230, 253, 0.28)';
        ctx.fillRect(x, y + 6, 24, 12);
      } else if (frac < 0.14) {
        ctx.fillStyle = 'rgba(253, 230, 138, 0.18)';
        ctx.fillRect(x, y + 6, 24, 12);
      }
    }
  }

  // Sleek vertical curtain-wall mullions
  ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 3, 1024);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeWeatherDisplayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(6, 24, 38, 0.72)';
  ctx.fillRect(8, 8, 496, 240);
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('HALCYON ATMOSPHERE · 2030', 30, 54);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('18°C', 30, 148);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('WIND: 42 KM/H NW', 240, 114);
  ctx.fillText('VISIBILITY: 14 KM', 240, 150);
  ctx.fillText('SKY LANE: ACTIVE', 30, 212);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('GUST ADVISORY', 300, 212);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHelipadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 200, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(256, 256, 170, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(166, 130, 42, 252);
  ctx.fillRect(304, 130, 42, 252);
  ctx.fillRect(166, 236, 180, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Permanent open-world landmark: HALCYON TOWER.
 * Second tallest skyscraper in Meridian City (192m), featuring a sleek 2030
 * glass facade, rooftop helipad, antenna arrays, gardens, holographic weather
 * display, hanging window-washing rigs, and an adjacent upper-floor flying car lane.
 */
export class HalcyonTowerBuilder {
  public readonly root = new THREE.Group();
  public readonly rigs: HalcyonRigHazard[] = [];
  public readonly flyingCars: HalcyonFlyingCar[] = [];
  public readonly antennaObstacles: { x: number; z: number; radius: number }[] = [];
  private readonly burstPanes: HalcyonBurstPane[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];

  private weatherHolo!: THREE.Group;
  private elapsed = 0;
  private combatMode = false;
  private paneTimer = 0;
  private detailHidden = false;
  private farAnimTick = 0;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'HalcyonTowerPermanent';
    this.root.position.set(HALCYON_CENTER_X, 0, HALCYON_CENTER_Z);
    scene.add(this.root);

    this.buildTowerStructure();
    this.buildRooftop();
    this.buildWindowWashingRigs();
    this.buildUpperFlyingCarLane();
    this.buildBurstPanePool();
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
  private addCollider(box: ColliderBox): void {
    this.colliderIds.push(box.id);
    this.collision.addBox(box);
  }

  private buildTowerStructure(): void {
    const glassTex = this.trackTex(makeHalcyonGlassTexture());
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: glassTex,
        color: 0xbae6fd,
        metalness: 0.72,
        roughness: 0.16,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.42,
      }),
    );
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.78,
        roughness: 0.28,
      }),
    );
    const darkTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.65,
        roughness: 0.35,
      }),
    );
    const tealAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x5eead4 }),
    );
    const cyanAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );

    // Wide stepped podium plaza (16m base)
    const podium = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(58, 12, 52)),
      steelMat,
    );
    podium.position.set(0, 6, 0);
    podium.receiveShadow = true;
    this.root.add(podium);

    // Sleek bevelled main shaft (Octagonal-trimmed silhouette via corner fins)
    const mainShaft = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(HALCYON_WIDTH, HALCYON_ROOF_Y - 12, HALCYON_DEPTH)),
      glassMat,
    );
    mainShaft.position.set(0, 12 + (HALCYON_ROOF_Y - 12) * 0.5, 0);
    this.root.add(mainShaft);

    // Main collision volume so players/vehicles can land on the flat rooftop (y=192)
    this.addCollider({
      id: 'halcyon-tower-shaft',
      minX: HALCYON_CENTER_X - HALCYON_WIDTH * 0.5,
      maxX: HALCYON_CENTER_X + HALCYON_WIDTH * 0.5,
      minY: 0,
      maxY: HALCYON_ROOF_Y,
      minZ: HALCYON_CENTER_Z - HALCYON_DEPTH * 0.5,
      maxZ: HALCYON_CENTER_Z + HALCYON_DEPTH * 0.5,
      blockCamera: true,
      tag: 'building',
    });

    // Tapered architectural corner ribs & soft neon vertical light strips
    const finGeo = this.trackGeo(new THREE.BoxGeometry(2.8, HALCYON_ROOF_Y - 8, 2.8));
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(0.42, HALCYON_ROOF_Y - 16, 0.42));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fin = new THREE.Mesh(finGeo, steelMat);
        fin.position.set(sx * (HALCYON_WIDTH * 0.5 - 0.3), (HALCYON_ROOF_Y - 8) * 0.5 + 4, sz * (HALCYON_DEPTH * 0.5 - 0.3));
        this.root.add(fin);

        const strip = new THREE.Mesh(stripGeo, sx === sz ? tealAccentMat : cyanAccentMat);
        strip.position.set(
          sx * (HALCYON_WIDTH * 0.5 + 1.05),
          (HALCYON_ROOF_Y - 16) * 0.5 + 8,
          sz * (HALCYON_DEPTH * 0.5 + 1.05),
        );
        this.root.add(strip);
      }
    }

    // Horizontal mid-tower & crown skybands (2030 sleek silhouette)
    const bandGeo = this.trackGeo(new THREE.BoxGeometry(HALCYON_WIDTH + 1.6, 1.4, HALCYON_DEPTH + 1.6));
    for (const by of [62, 126, 189.5]) {
      const band = new THREE.Mesh(bandGeo, darkTrimMat);
      band.position.y = by;
      this.root.add(band);
      const glow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(HALCYON_WIDTH + 1.9, 0.32, HALCYON_DEPTH + 1.9)),
        by === 189.5 ? tealAccentMat : cyanAccentMat,
      );
      glow.position.y = by + 0.55;
      this.root.add(glow);
    }

    // Ground lobby canopy facing West toward Downtown
    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(9, 0.9, 20)),
      steelMat,
    );
    canopy.position.set(-HALCYON_WIDTH * 0.5 - 10, 6.2, 0);
    this.root.add(canopy);
    const canopyGlow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(8.6, 0.25, 19.6)),
      tealAccentMat,
    );
    canopyGlow.position.set(-HALCYON_WIDTH * 0.5 - 10, 5.7, 0);
    this.root.add(canopyGlow);
  }

  private buildRooftop(): void {
    const roofDeckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.36, // Slightly glossy/slippery helipad feel
        metalness: 0.35,
      }),
    );
    const deck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(HALCYON_WIDTH + 0.4, 0.5, HALCYON_DEPTH + 0.4)),
      roofDeckMat,
    );
    deck.position.y = HALCYON_ROOF_Y - 0.15;
    deck.receiveShadow = true;
    this.root.add(deck);

    // Subtle low glass safety parapet along South/East edges (leave West/North open for flying lane tension)
    const parapetMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
      }),
    );
    const eastRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 1.1, HALCYON_DEPTH)),
      parapetMat,
    );
    eastRail.position.set(HALCYON_WIDTH * 0.5 - 0.2, HALCYON_ROOF_Y + 0.65, 0);
    const southRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(HALCYON_WIDTH, 1.1, 0.28)),
      parapetMat,
    );
    southRail.position.set(0, HALCYON_ROOF_Y + 0.65, HALCYON_DEPTH * 0.5 - 0.2);
    this.root.add(eastRail, southRail);

    // Central Helipad
    const helipadTex = this.trackTex(makeHelipadTexture());
    const helipad = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(11.5, 11.8, 0.18, 32)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: helipadTex,
          roughness: 0.22,
          metalness: 0.45,
          emissive: 0x0c4a6e,
          emissiveIntensity: 0.25,
        }),
      ),
    );
    helipad.position.set(0, HALCYON_ROOF_Y + 0.12, 0);
    this.root.add(helipad);

    // Rooftop Gardens (sleek raised planters + trees + glowing curbs)
    const planterMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
    );
    const grassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 }),
    );
    const foliageMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 }),
    );
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x573c28, roughness: 0.9 }),
    );
    const gardenSpots: [number, number][] = [
      [-15.5, 11.5],
      [15.5, 11.5],
      [15.5, -11.5],
      [-15.5, -11.5],
    ];
    for (const [gx, gz] of gardenSpots) {
      const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.5, 0.9, 8.5)), planterMat);
      box.position.set(gx, HALCYON_ROOF_Y + 0.45, gz);
      const turf = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.7, 0.16, 7.7)), grassMat);
      turf.position.set(gx, HALCYON_ROOF_Y + 0.92, gz);
      const trunk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 2.2, 6)), trunkMat);
      trunk.position.set(gx, HALCYON_ROOF_Y + 2.0, gz);
      const crown = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(1.85, 0)), foliageMat);
      crown.position.set(gx, HALCYON_ROOF_Y + 3.6, gz);
      this.root.add(box, turf, trunk, crown);
    }

    // Antenna arrays (also registered as dodge obstacles during Mission 4B rooftop fight)
    const mastMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 }),
    );
    const beaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const antCoords: [number, number, number][] = [
      [16.5, -2.5, 16],
      [-17.2, 3.0, 13],
      [9.8, -14.2, 12],
      [-10.2, 14.0, 11],
    ];
    for (const [ax, az, ah] of antCoords) {
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.95, 1.25, 1.4, 8)), planterMat);
      base.position.set(ax, HALCYON_ROOF_Y + 0.7, az);
      const mast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.38, ah, 8)), mastMat);
      mast.position.set(ax, HALCYON_ROOF_Y + ah * 0.5, az);
      const beacon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.32, 8, 8)), beaconMat);
      beacon.position.set(ax, HALCYON_ROOF_Y + ah + 0.25, az);
      const dish = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 0.22, 0.6)), mastMat);
      dish.position.set(ax, HALCYON_ROOF_Y + ah * 0.65, az);
      this.root.add(base, mast, beacon, dish);
      this.antennaObstacles.push({
        x: HALCYON_CENTER_X + ax,
        z: HALCYON_CENTER_Z + az,
        radius: 1.5,
      });
    }

    // Holographic Weather Display floating above North edge of roof
    this.weatherHolo = new THREE.Group();
    this.weatherHolo.position.set(0, HALCYON_ROOF_Y + 12.5, -13.5);
    const wTex = this.trackTex(makeWeatherDisplayTexture());
    const panel = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(15, 7.5)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: wTex,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    const holoRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(4.4, 0.08, 8, 28)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x5eead4,
          transparent: true,
          opacity: 0.6,
        }),
      ),
    );
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.y = -4.6;
    this.weatherHolo.add(panel, holoRing);
    this.root.add(this.weatherHolo);
  }

  private buildWindowWashingRigs(): void {
    const cableMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
    const rigMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.55, roughness: 0.35 }),
    );
    const railMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.4 }),
    );

    // 4 rigs hanging along the West glass facade (used for Mission 4 Part B face fight)
    const rigSpecs: [number, number][] = [
      [-12, 162],
      [-3, 148],
      [6, 170],
      [13, 154],
    ];
    rigSpecs.forEach(([rz, ry], idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(-HALCYON_WIDTH * 0.5 - 2.6, HALCYON_ROOF_Y, rz);
      const dropLen = HALCYON_ROOF_Y - ry;
      const cableL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, dropLen, 6)), cableMat);
      cableL.position.set(0, -dropLen * 0.5, -2.6);
      const cableR = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, dropLen, 6)), cableMat);
      cableR.position.set(0, -dropLen * 0.5, 2.6);

      const platform = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.45, 6.2)), rigMat);
      platform.position.set(0, -dropLen, 0);
      const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.0, 1.0, 6.0)), railMat);
      rail.position.set(0, -dropLen + 0.65, 0);

      pivot.add(cableL, cableR, platform, rail);
      this.root.add(pivot);
      this.rigs.push({
        index: idx,
        pivot,
        platform,
        baseY: ry,
        baseX: HALCYON_CENTER_X - HALCYON_WIDTH * 0.5 - 2.6,
        swingPhase: idx * 1.4,
        swingSpeed: 1.5 + idx * 0.28,
        worldPos: new THREE.Vector3(),
      });
    });
  }

  private buildUpperFlyingCarLane(): void {
    // Sleek 2030 flying cars zooming past right beside the upper floors/rooftop (North & West edge)
    const bodyColors = [0xe2e8f0, 0x38bdf8, 0xf8fafc, 0x1e293b, 0x5eead4];
    const carGeo = this.trackGeo(new THREE.BoxGeometry(5.6, 1.45, 2.4));
    const canopyGeo = this.trackGeo(new THREE.BoxGeometry(3.1, 0.65, 2.0));
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(5.75, 0.2, 2.5));
    const canopyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 }),
    );
    const frontLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    const tailLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));

    for (let i = 0; i < 6; i++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(
        carGeo,
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: bodyColors[i % bodyColors.length],
            metalness: 0.65,
            roughness: 0.22,
          }),
        ),
      );
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.set(0.2, 0.85, 0);
      const strip = new THREE.Mesh(stripGeo, i % 2 === 0 ? frontLightMat : tailLightMat);
      strip.position.y = -0.35;
      car.add(body, canopy, strip);

      const laneSide: 'north' | 'west' = i < 4 ? 'north' : 'west';
      const dir = i % 2 === 0 ? 1 : -1;
      const y = laneSide === 'north' ? HALCYON_ROOF_Y + 0.8 + (i % 2) * 2.2 : 162 + (i - 4) * 14;
      const offset = -110 + i * 44;

      this.root.add(car);
      this.flyingCars.push({
        mesh: car,
        laneSide,
        offset,
        speed: 44 + (i % 3) * 11,
        y,
        dir,
        worldPos: new THREE.Vector3(),
      });
    }
  }

  private buildBurstPanePool(): void {
    const paneGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 2.2, 2.2));
    for (let i = 0; i < 12; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
        }),
      );
      const mesh = new THREE.Mesh(paneGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.burstPanes.push({
        mesh,
        mat,
        vel: new THREE.Vector3(),
        age: 0,
        active: false,
      });
    }
  }

  public setCombatMode(active: boolean): void {
    this.combatMode = active;
  }

  public triggerGlassBurst(): void {
    const available = this.burstPanes.find((p) => !p.active);
    if (!available) return;
    available.active = true;
    available.age = 0;
    available.mesh.visible = true;
    available.mesh.position.set(
      -HALCYON_WIDTH * 0.5 - 0.5,
      146 + Math.random() * 34,
      (Math.random() - 0.5) * 26,
    );
    available.vel.set(-(14 + Math.random() * 10), (Math.random() - 0.3) * 6, (Math.random() - 0.5) * 8);
    available.mat.opacity = 0.85;
  }

  public getBurstPaneWorldPos(index: number, out: THREE.Vector3): THREE.Vector3 | null {
    const p = this.burstPanes[index];
    if (!p || !p.active) return null;
    return out.copy(p.mesh.position).add(this.root.position);
  }

  public getBurstPaneCount(): number {
    return this.burstPanes.length;
  }

  public update(dt: number, playerPos?: THREE.Vector3): void {
    this.elapsed += dt;
    this.farAnimTick++;

    let distSq = 0;
    if (playerPos && !this.combatMode) {
      const dx = playerPos.x - HALCYON_CENTER_X;
      const dz = playerPos.z - HALCYON_CENTER_Z;
      distSq = dx * dx + dz * dz;

      // Always keep the tall glass skyscraper & rooftop silhouette visible on the skyline;
      // only hide tiny moving street/facade details well past 580-650m with hysteresis.
      if (!this.detailHidden && distSq > 650 * 650) {
        this.detailHidden = true;
        for (let i = 0; i < this.flyingCars.length; i++) {
          this.flyingCars[i].mesh.visible = false;
        }
        for (let i = 0; i < this.rigs.length; i++) {
          this.rigs[i].pivot.visible = false;
        }
      } else if (this.detailHidden && distSq < 580 * 580) {
        this.detailHidden = false;
        for (let i = 0; i < this.flyingCars.length; i++) {
          this.flyingCars[i].mesh.visible = true;
        }
        for (let i = 0; i < this.rigs.length; i++) {
          this.rigs[i].pivot.visible = true;
        }
      }
      if (this.detailHidden) return;
    } else if (this.detailHidden) {
      this.detailHidden = false;
      for (let i = 0; i < this.flyingCars.length; i++) {
        this.flyingCars[i].mesh.visible = true;
      }
      for (let i = 0; i < this.rigs.length; i++) {
        this.rigs[i].pivot.visible = true;
      }
    }

    const isMidFar = !this.combatMode && distSq > 360 * 360;
    if (isMidFar && this.farAnimTick % 3 !== 0) {
      return;
    }

    if (this.weatherHolo) {
      this.weatherHolo.position.y = HALCYON_ROOF_Y + 12.5 + Math.sin(this.elapsed * 1.4) * 0.45;
      this.weatherHolo.rotation.y = Math.sin(this.elapsed * 0.35) * 0.14;
    }

    // Swing window-washing rigs (wilder during Mission 4B face combat)
    const swingAmp = this.combatMode ? 0.24 : 0.045;
    const speedMult = this.combatMode ? 2.1 : 0.65;
    for (const r of this.rigs) {
      r.pivot.rotation.z = Math.sin(this.elapsed * r.swingSpeed * speedMult + r.swingPhase) * swingAmp;
      r.pivot.rotation.x = Math.cos(this.elapsed * r.swingSpeed * 0.7 * speedMult + r.swingPhase) * (swingAmp * 0.45);
      if (this.combatMode || distSq < 260 * 260) {
        r.platform.getWorldPosition(r.worldPos);
      }
    }

    // Move upper-floor flying car lane
    const carStepDt = isMidFar ? dt * 3 : dt;
    for (const c of this.flyingCars) {
      c.offset += c.speed * c.dir * carStepDt;
      if (c.offset > 125) c.offset = -125;
      if (c.offset < -125) c.offset = 125;
      if (c.laneSide === 'north') {
        c.mesh.position.set(c.offset, c.y, -HALCYON_DEPTH * 0.5 - 3.6);
        c.mesh.rotation.y = c.dir > 0 ? 0 : Math.PI;
      } else {
        c.mesh.position.set(-HALCYON_WIDTH * 0.5 - 11.5, c.y, c.offset);
        c.mesh.rotation.y = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      if (this.combatMode || distSq < 260 * 260) {
        c.mesh.getWorldPosition(c.worldPos);
      }
    }

    // Bursting glass panes during Mission 4B face combat
    if (this.combatMode) {
      this.paneTimer += dt;
      if (this.paneTimer >= 1.65) {
        this.paneTimer = 0;
        this.triggerGlassBurst();
      }
    }
    for (const p of this.burstPanes) {
      if (!p.active) continue;
      p.age += dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 9.8 * dt;
      p.mesh.rotation.x += dt * 4.5;
      p.mesh.rotation.y += dt * 3.8;
      p.mat.opacity = Math.max(0, 0.85 * (1 - p.age / 2.2));
      if (p.age >= 2.2) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  public submitNightGlow(pool: NightGlowPool): void {
    pool.submitAnchor(
      HALCYON_CENTER_X,
      HALCYON_ROOF_Y + 2,
      HALCYON_CENTER_Z,
      0,
      0x5eead4,
      5.5,
      26,
    );
  }

  public dispose(): void {
    this.colliderIds.forEach((id) => this.collision.removeBox(id));
    this.root.parent?.remove(this.root);
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
