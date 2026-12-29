import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { Act2MissionId, Act2MissionSummary } from '../types';
import { NightGlowPool } from './NightGlowPool';

export const MERIDIAN_ARENA_POS = new THREE.Vector3(-62, 0, -310);
export const LOWELL_ENTRANCE_POS = new THREE.Vector3(-194, 0, 142);
export const SKYWAY_RAMP_POS = new THREE.Vector3(38, 0, 304);
export const MAGLEV_STATION_POS = new THREE.Vector3(96, 0, -50);

export interface Act2MissionDef {
  id: Act2MissionId;
  title: string;
  hero: string;
  landmarkName: string;
  district: string;
  x: number;
  y: number;
  z: number;
  colorHex: number;
  accentCss: string;
  requiresDeadAir?: boolean;
}

export const ACT2_MISSION_DEFS: readonly Act2MissionDef[] = [
  {
    id: 'dead_air',
    title: 'Dead Air',
    hero: 'Drake · Acoustic Striker',
    landmarkName: 'Meridian Arena',
    district: 'ARENA QUARTER',
    x: -62,
    y: 0.28,
    z: -286,
    colorHex: 0xa855f7,
    accentCss: '#a855f7',
  },
  {
    id: 'hollow_city',
    title: 'Hollow City',
    hero: 'Kai · Telepath',
    landmarkName: 'Lowell District Entrance',
    district: 'LOWELL DISTRICT',
    x: -194,
    y: 0.28,
    z: 129,
    colorHex: 0x8b5cf6,
    accentCss: '#8b5cf6',
  },
  {
    id: 'zero_second',
    title: 'Zero Second',
    hero: 'Brian · Chronokinetic',
    landmarkName: 'Meridian Skyway On-Ramp',
    district: 'MERIDIAN SKYWAY',
    x: 38,
    y: 0.28,
    z: 288,
    colorHex: 0xfacc15,
    accentCss: '#facc15',
  },
  {
    id: 'blinkstorm',
    title: 'Blinkstorm',
    hero: 'Emily · Teleporter',
    landmarkName: 'Eastgate Maglev Station',
    district: 'HARBOR RAIL YARDS',
    x: 96,
    y: 0.28,
    z: -50,
    colorHex: 0x14b8a6,
    accentCss: '#14b8a6',
  },
];

export const THE_VAULT_POS = new THREE.Vector3(-26, 0.28, -165);

interface Act2BeaconVisual {
  def: Act2MissionDef;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  core: THREE.Mesh;
  beam: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshStandardMaterial;
}

const TRIGGER_RADIUS_XZ = 3.6;
const TRIGGER_MAX_DY = 5.0;
const NEARBY_LABEL_RADIUS_XZ = 14.0;

function makeSignTexture(
  title: string,
  subtitle: string,
  accentCss: string,
  bgCss = '#0b1220',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgCss;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = accentCss;
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 62);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Act2CityLandmarks {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];
  private readonly beacons: Act2BeaconVisual[] = [];
  private arenaSignGlowMat?: THREE.MeshBasicMaterial;
  private arenaDefaultTex?: THREE.CanvasTexture;
  private arenaDefeatedTex?: THREE.CanvasTexture;
  private klaxonDefeated = false;
  private skywaySignMat?: THREE.MeshBasicMaterial;
  private skywayDefaultTex?: THREE.CanvasTexture;
  private skywayClosedTex?: THREE.CanvasTexture;
  private skywayReopenedTex?: THREE.CanvasTexture;
  private tempoState: 'open' | 'closed' | 'reopened' = 'open';
  private reenterCooldown = 0;
  private vaultBeacon?: {
    group: THREE.Group;
    outerRing: THREE.Mesh;
    innerRing: THREE.Mesh;
    core: THREE.Mesh;
    beam: THREE.Mesh;
  };

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'Act2CityLandmarks';
    scene.add(this.root);

    this.buildMeridianArena();
    this.buildLowellDistrictEntrance();
    this.buildSkywayOnRamp();
    this.buildMissionBeacons();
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

  private addBox(
    id: string,
    cx: number,
    by: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    tag = 'building',
  ): void {
    this.collision.addBox({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: by,
      maxY: by + h,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      blockCamera: tag === 'building',
      tag,
    });
    this.colliderIds.push(id);
  }

  private buildMeridianArena(): void {
    const group = new THREE.Group();
    group.position.copy(MERIDIAN_ARENA_POS);
    this.root.add(group);

    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.72,
        metalness: 0.28,
      }),
    );
    const panelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.55,
      }),
    );
    const domeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.25,
        metalness: 0.78,
      }),
    );
    const neonPurple = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 1.45,
        roughness: 0.2,
      }),
    );

    const plaza = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(44, 0.28, 38)),
      concreteMat,
    );
    plaza.position.set(0, 0.14, 4);
    plaza.receiveShadow = true;
    group.add(plaza);

    const bowl = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(16.5, 18.2, 11.5, 24)),
      panelMat,
    );
    bowl.scale.set(1.18, 1, 0.92);
    bowl.position.set(0, 5.8, -4);
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    group.add(bowl);

    const crown = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(16.9, 0.36, 10, 32)),
      neonPurple,
    );
    crown.rotation.x = Math.PI / 2;
    crown.scale.set(1.18, 0.92, 1);
    crown.position.set(0, 11.4, -4);
    group.add(crown);

    const dome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(15.6, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)),
      domeMat,
    );
    dome.scale.set(1.16, 0.48, 0.9);
    dome.position.set(0, 9.6, -4);
    group.add(dome);

    const finGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 12.2, 3.2));
    for (const [fx, fz, ry] of [
      [-15, 6, 0.55],
      [15, 6, -0.55],
      [-15, -14, -0.55],
      [15, -14, 0.55],
    ]) {
      const fin = new THREE.Mesh(finGeo, neonPurple);
      fin.position.set(fx, 6.2, fz);
      fin.rotation.y = ry;
      group.add(fin);
    }

    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16, 0.7, 5.2)),
      panelMat,
    );
    canopy.position.set(0, 4.8, 13.5);
    group.add(canopy);

    const marqueeTex = this.trackTex(
      makeSignTexture('MERIDIAN ARENA', 'SONIC DOME · TONIGHT: SOLD OUT', '#c084fc', '#120822'),
    );
    this.arenaDefaultTex = marqueeTex;
    this.arenaSignGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: marqueeTex }),
    );
    const marquee = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(14.5, 3.4)),
      this.arenaSignGlowMat,
    );
    marquee.position.set(0, 6.8, 13.8);
    group.add(marquee);

    this.addBox('act2-arena-main', MERIDIAN_ARENA_POS.x, 0, MERIDIAN_ARENA_POS.z - 4, 38, 14, 32, 'building');
    this.addBox('act2-arena-pad', MERIDIAN_ARENA_POS.x, 0, MERIDIAN_ARENA_POS.z + 4, 44, 0.28, 38, 'sidewalk');
  }

  private buildLowellDistrictEntrance(): void {
    const group = new THREE.Group();
    group.position.copy(LOWELL_ENTRANCE_POS);
    this.root.add(group);

    const brickMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        roughness: 0.86,
        metalness: 0.08,
      }),
    );
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.65,
      }),
    );
    const tealNeon = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf }),
    );
    const amberNeon = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );

    const pierGeo = this.trackGeo(new THREE.BoxGeometry(3.2, 8.6, 3.2));
    for (const sx of [-7.5, 7.5]) {
      const pier = new THREE.Mesh(pierGeo, brickMat);
      pier.position.set(sx, 4.3, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      const cap = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.8, 0.7, 3.8)),
        steelMat,
      );
      cap.position.set(sx, 8.85, 0);
      group.add(cap);

      const strip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.32, 6.2, 0.32)),
        tealNeon,
      );
      strip.position.set(sx - Math.sign(sx) * 1.5, 4.3, 1.5);
      group.add(strip);
    }

    const spanBeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(19.2, 1.4, 2.2)),
      steelMat,
    );
    spanBeam.position.set(0, 9.4, 0);
    spanBeam.castShadow = true;
    group.add(spanBeam);

    const signTex = this.trackTex(
      makeSignTexture('LOWELL DISTRICT', 'MERIDIAN HERITAGE · SECTOR 03', '#2dd4bf', '#1a0f0a'),
    );
    const signMat = this.trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    for (const dir of [1, -1]) {
      const sign = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(14.5, 3.0)),
        signMat,
      );
      sign.position.set(0, 9.6, dir * 1.15);
      if (dir < 0) sign.rotation.y = Math.PI;
      group.add(sign);
    }

    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.18, 8, 6));
    for (let i = -5; i <= 5; i++) {
      const bulb = new THREE.Mesh(bulbGeo, i % 2 === 0 ? amberNeon : tealNeon);
      bulb.position.set(i * 1.15, 8.45 - Math.cos(i * 0.25) * 0.35, 0);
      group.add(bulb);
    }

    this.addBox('act2-lowell-pier-w', LOWELL_ENTRANCE_POS.x - 7.5, 0, LOWELL_ENTRANCE_POS.z, 3.2, 9.0, 3.2, 'building');
    this.addBox('act2-lowell-pier-e', LOWELL_ENTRANCE_POS.x + 7.5, 0, LOWELL_ENTRANCE_POS.z, 3.2, 9.0, 3.2, 'building');
  }

  private buildSkywayOnRamp(): void {
    const group = new THREE.Group();
    group.position.copy(SKYWAY_RAMP_POS);
    this.root.add(group);

    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.78,
        metalness: 0.18,
      }),
    );
    const darkRoadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.85,
      }),
    );
    const amberGlow = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );

    const rampLen = 33.0;
    const rampAngle = Math.atan2(7.8, 32.0);
    const deck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(10.4, 0.7, rampLen)),
      darkRoadMat,
    );
    deck.position.set(0, 3.7, 2);
    deck.rotation.x = -rampAngle;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 1.15, rampLen));
    for (const sx of [-5.0, 5.0]) {
      const rail = new THREE.Mesh(railGeo, concreteMat);
      rail.position.set(sx, 4.45, 2);
      rail.rotation.x = -rampAngle;
      group.add(rail);
    }

    const chevGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 0.08, 0.55));
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const cz = -14 + t * 32;
      const cy = t * 7.8 + 0.36;
      const chev = new THREE.Mesh(chevGeo, amberGlow);
      chev.position.set(0, cy, cz);
      chev.rotation.x = -rampAngle;
      group.add(chev);
    }

    const colGeo = this.trackGeo(new THREE.CylinderGeometry(0.8, 1.05, 7.6, 10));
    for (const sx of [-3.6, 3.6]) {
      const col = new THREE.Mesh(colGeo, concreteMat);
      col.position.set(sx, 3.6, 15.5);
      col.castShadow = true;
      group.add(col);
    }

    const gantry = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(12.2, 0.85, 0.85)),
      concreteMat,
    );
    gantry.position.set(0, 6.2, -12.5);
    group.add(gantry);
    for (const sx of [-5.7, 5.7]) {
      const leg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.65, 6.2, 0.65)),
        concreteMat,
      );
      leg.position.set(sx, 3.1, -12.5);
      group.add(leg);
    }

    const signTex = this.trackTex(
      makeSignTexture('MERIDIAN SKYWAY', 'EXPRESS ELEVATED ON-RAMP · SOUTH', '#facc15', '#171408'),
    );
    this.skywayDefaultTex = signTex;
    this.skywaySignMat = this.trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    const sign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(9.6, 2.2)),
      this.skywaySignMat,
    );
    sign.position.set(0, 6.3, -13.0);
    sign.rotation.y = Math.PI;
    group.add(sign);

    const steps = 10;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sz = SKYWAY_RAMP_POS.z - 14 + t * 32;
      const sy = t * 7.8;
      this.addBox(`act2-skyway-step-${s}`, SKYWAY_RAMP_POS.x, sy - 0.5, sz, 10.2, 0.55, 3.6, 'ramp');
    }
  }

  private buildMissionBeacons(): void {
    const padGeo = this.trackGeo(new THREE.RingGeometry(1.85, 2.5, 28));
    padGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = this.trackGeo(new THREE.TorusGeometry(1.5, 0.06, 8, 28));
    innerRingGeo.rotateX(Math.PI / 2);
    const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.48, 0));
    const beamGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.45, 1.55, 24, 16, 1, true),
    );

    for (const def of ACT2_MISSION_DEFS) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);
      group.visible = false;

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: def.colorHex,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      const beamMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: def.colorHex,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const coreMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: def.colorHex,
          emissiveIntensity: 1.8,
          roughness: 0.18,
          metalness: 0.2,
        }),
      );

      const outerRing = new THREE.Mesh(padGeo, ringMat);
      outerRing.position.y = 0.06;
      const innerRing = new THREE.Mesh(innerRingGeo, ringMat);
      innerRing.position.y = 0.78;
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 1.7;
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 12.0;

      group.add(outerRing, innerRing, core, beam);
      this.root.add(group);
      this.beacons.push({
        def,
        group,
        outerRing,
        innerRing,
        core,
        beam,
        ringMat,
        beamMat,
        coreMat,
      });
    }

    // Build glowing THE VAULT marker at base of KILLA Tower (shown when all 4 fragments collected)
    const vGroup = new THREE.Group();
    vGroup.position.copy(THE_VAULT_POS);
    vGroup.visible = false;
    const vRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      }),
    );
    const vBeamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const vCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfecaca,
        emissive: 0xef4444,
        emissiveIntensity: 2.2,
        roughness: 0.15,
        metalness: 0.35,
      }),
    );
    const vOuter = new THREE.Mesh(padGeo, vRingMat);
    vOuter.position.y = 0.08;
    const vInner = new THREE.Mesh(innerRingGeo, vRingMat);
    vInner.position.y = 0.95;
    const vCore = new THREE.Mesh(coreGeo, vCoreMat);
    vCore.position.y = 1.95;
    const vBeam = new THREE.Mesh(beamGeo, vBeamMat);
    vBeam.position.y = 14.0;
    vBeam.scale.set(1.25, 1.35, 1.25);
    vGroup.add(vOuter, vInner, vCore, vBeam);
    this.root.add(vGroup);
    this.vaultBeacon = {
      group: vGroup,
      outerRing: vOuter,
      innerRing: vInner,
      core: vCore,
      beam: vBeam,
    };
  }

  public resetEntryCooldown(seconds = 2.0): void {
    this.reenterCooldown = Math.max(this.reenterCooldown, seconds);
  }

  public setKlaxonDefeated(defeated: boolean): void {
    if (this.klaxonDefeated === defeated || !this.arenaSignGlowMat) return;
    this.klaxonDefeated = defeated;
    if (defeated && !this.arenaDefeatedTex) {
      this.arenaDefeatedTex = this.trackTex(
        makeSignTexture(
          'MERIDIAN ARENA',
          'KLAXON DEFEATED AT MERIDIAN ARENA',
          '#fbbf24',
          '#0c1020',
        ),
      );
    }
    const nextTex = defeated ? this.arenaDefeatedTex : this.arenaDefaultTex;
    if (nextTex) {
      this.arenaSignGlowMat.map = nextTex;
      this.arenaSignGlowMat.needsUpdate = true;
    }
  }

  public setTempoDefeated(defeated: boolean, reopened = false): void {
    const target: 'open' | 'closed' | 'reopened' = !defeated
      ? 'open'
      : reopened
        ? 'reopened'
        : 'closed';
    if (this.tempoState === target || !this.skywaySignMat) return;
    this.tempoState = target;
    if (target === 'closed' && !this.skywayClosedTex) {
      this.skywayClosedTex = this.trackTex(
        makeSignTexture(
          'TEMPO DEFEATED',
          'SKYWAY BRIDGE CLOSED FOR REPAIRS.',
          '#facc15',
          '#1a1405',
        ),
      );
    } else if (target === 'reopened' && !this.skywayReopenedTex) {
      this.skywayReopenedTex = this.trackTex(
        makeSignTexture(
          'MERIDIAN SKYWAY',
          'SKYWAY BRIDGE REOPENS.',
          '#22c55e',
          '#061b12',
        ),
      );
    }
    const nextTex =
      target === 'closed'
        ? this.skywayClosedTex
        : target === 'reopened'
          ? this.skywayReopenedTex
          : this.skywayDefaultTex;
    if (nextTex) {
      this.skywaySignMat.map = nextTex;
      this.skywaySignMat.needsUpdate = true;
    }
  }

  public getMissionSummaries(
    act2Unlocked: boolean,
    completedIds: readonly Act2MissionId[],
  ): Act2MissionSummary[] {
    return ACT2_MISSION_DEFS.map((def) => {
      const completed = completedIds.includes(def.id);
      const unlocked = act2Unlocked || completed;
      return {
        id: def.id,
        title: def.title,
        hero: def.hero,
        district: `${def.landmarkName} · ${def.district}`,
        colorHex: def.accentCss,
        status: completed ? 'completed' : unlocked ? 'available' : 'locked',
        x: def.x,
        y: def.y,
        z: def.z,
      };
    });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    elapsed: number,
    enabled: boolean,
    act2Unlocked: boolean,
    completedIds: readonly Act2MissionId[],
    vaultUnlocked = false,
  ): {
    triggeredMission: Act2MissionDef | null;
    triggeredVault: boolean;
    nearbyLabel: string | null;
  } {
    if (!enabled) {
      for (let i = 0; i < this.beacons.length; i++) {
        this.beacons[i].group.visible = false;
      }
      if (this.vaultBeacon) this.vaultBeacon.group.visible = false;
      return { triggeredMission: null, triggeredVault: false, nearbyLabel: null };
    }

    if (this.reenterCooldown > 0) {
      this.reenterCooldown = Math.max(0, this.reenterCooldown - dt);
    }

    let triggeredMission: Act2MissionDef | null = null;
    let triggeredVault = false;
    let nearbyLabel: string | null = null;
    let closestDist = NEARBY_LABEL_RADIUS_XZ;

    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      const completed = completedIds.includes(b.def.id);
      const available = act2Unlocked;
      const showBeacon = act2Unlocked && (available || completed);
      b.group.visible = showBeacon;
      if (!showBeacon) continue;

      if (completed) {
        b.ringMat.color.setHex(0x22c55e);
        b.ringMat.opacity = 0.55;
        b.beamMat.color.setHex(0x22c55e);
        b.beamMat.opacity = 0.08;
        b.coreMat.emissive.setHex(0x22c55e);
      } else {
        b.ringMat.color.setHex(b.def.colorHex);
        b.ringMat.opacity = 0.88;
        b.beamMat.color.setHex(b.def.colorHex);
        b.beamMat.opacity = 0.16;
        b.coreMat.emissive.setHex(b.def.colorHex);
      }

      b.outerRing.rotation.y = elapsed * 0.75 + i;
      b.innerRing.rotation.z = -elapsed * 1.25;
      b.innerRing.position.y = 0.78 + Math.sin(elapsed * 2.5 + i) * 0.12;
      b.core.rotation.y = elapsed * 1.8;
      b.core.position.y = 1.7 + Math.sin(elapsed * 2.9 + i) * 0.16;

      const distXZ = Math.hypot(playerPos.x - b.def.x, playerPos.z - b.def.z);
      const dy = Math.abs(playerPos.y - b.def.y);

      if (distXZ <= closestDist && dy <= TRIGGER_MAX_DY + 5) {
        closestDist = distXZ;
        nearbyLabel = completed
          ? `${b.def.title} · ${b.def.landmarkName} (Cleared)`
          : `${b.def.title} · ${b.def.hero}`;
      }

      if (
        !completed &&
        available &&
        this.reenterCooldown <= 0 &&
        !triggeredMission &&
        distXZ <= TRIGGER_RADIUS_XZ &&
        dy <= TRIGGER_MAX_DY
      ) {
        triggeredMission = b.def;
        this.reenterCooldown = 2.4;
      }
    }

    if (this.vaultBeacon) {
      this.vaultBeacon.group.visible = vaultUnlocked;
      if (vaultUnlocked) {
        this.vaultBeacon.outerRing.rotation.y = elapsed * 0.9;
        this.vaultBeacon.innerRing.rotation.z = -elapsed * 1.5;
        this.vaultBeacon.core.rotation.y = elapsed * 2.1;
        this.vaultBeacon.core.position.y = 1.95 + Math.sin(elapsed * 3.1) * 0.2;

        const vDist = Math.hypot(playerPos.x - THE_VAULT_POS.x, playerPos.z - THE_VAULT_POS.z);
        const vDy = Math.abs(playerPos.y - THE_VAULT_POS.y);
        if (vDist <= closestDist && vDy <= TRIGGER_MAX_DY + 5) {
          closestDist = vDist;
          nearbyLabel = 'THE VAULT · Sublevel -30 (COMING SOON)';
        }
        if (this.reenterCooldown <= 0 && !triggeredMission && vDist <= TRIGGER_RADIUS_XZ && vDy <= TRIGGER_MAX_DY) {
          triggeredVault = true;
          this.reenterCooldown = 2.6;
        }
      }
    }

    return { triggeredMission, triggeredVault, nearbyLabel };
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (!this.root.visible) return;
    pool.submitAnchor(
      MERIDIAN_ARENA_POS.x,
      7.2,
      MERIDIAN_ARENA_POS.z + 13.5,
      0,
      0xa855f7,
      5.5,
      16.0,
    );
    pool.submitAnchor(
      LOWELL_ENTRANCE_POS.x,
      9.4,
      LOWELL_ENTRANCE_POS.z,
      0,
      0x2dd4bf,
      4.5,
      14.0,
    );
    pool.submitAnchor(
      SKYWAY_RAMP_POS.x,
      6.4,
      SKYWAY_RAMP_POS.z - 12.5,
      0,
      0xfacc15,
      4.5,
      14.0,
    );
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      if (!b.group.visible) continue;
      pool.submitAnchor(b.def.x, b.def.y + 1.5, b.def.z, b.def.y, b.def.colorHex, 3.6, 12.0);
    }
    if (this.vaultBeacon?.group.visible) {
      pool.submitAnchor(THE_VAULT_POS.x, THE_VAULT_POS.y + 2.0, THE_VAULT_POS.z, THE_VAULT_POS.y, 0xef4444, 4.8, 16.0);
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
