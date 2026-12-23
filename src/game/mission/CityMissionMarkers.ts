import * as THREE from 'three';
import { HIDEOUT_POS } from '../world/CitySkylineAdditions';
import { NightGlowPool } from '../world/NightGlowPool';

export interface CityMissionMarkerDef {
  id: 'mission1' | 'mission2' | 'hales_hideout';
  title: string;
  subtitle: string;
  x: number;
  y: number;
  z: number;
  colorHex: number;
}

interface LiveMarkerVisual {
  def: CityMissionMarkerDef;
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  core: THREE.Mesh;
  beam: THREE.Mesh;
}

export const CITY_MISSION_MARKERS: readonly CityMissionMarkerDef[] = [
  {
    id: 'mission1',
    title: 'Mission 1: Ignition',
    subtitle: 'KILLA Tower Sublevel Labs',
    x: -20,
    y: 0.22,
    z: -40,
    colorHex: 0xff7b00,
  },
  {
    id: 'mission2',
    title: 'Mission 2: Freefall',
    subtitle: 'Founders Plaza · Server Spire',
    x: 34,
    y: 0.24,
    z: -17,
    colorHex: 0x38bdf8,
  },
  {
    id: 'hales_hideout',
    title: "HALE'S HIDEOUT",
    subtitle: 'Abandoned Subway Entrance',
    x: HIDEOUT_POS.x + 4.4,
    y: 0.24,
    z: HIDEOUT_POS.z,
    colorHex: 0x22c55e,
  },
];

const TRIGGER_RADIUS_XZ = 3.2;
const TRIGGER_MAX_DY = 5.0;
const NEARBY_LABEL_RADIUS_XZ = 12.0;

export class CityMissionMarkers {
  public readonly root = new THREE.Group();
  private readonly visuals: LiveMarkerVisual[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private reenterCooldown = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'CityMissionMarkers';
    scene.add(this.root);

    const padGeo = this.trackGeo(new THREE.RingGeometry(1.75, 2.35, 28));
    padGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = this.trackGeo(new THREE.TorusGeometry(1.45, 0.055, 8, 28));
    innerRingGeo.rotateX(Math.PI / 2);
    const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.45, 0));
    const beamGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.45, 1.55, 22, 16, 1, true),
    );

    for (let i = 0; i < CITY_MISSION_MARKERS.length; i++) {
      const def = CITY_MISSION_MARKERS[i];
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: def.colorHex,
          transparent: true,
          opacity: 0.88,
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
          roughness: 0.15,
          metalness: 0.2,
        }),
      );

      const ringOuter = new THREE.Mesh(padGeo, ringMat);
      ringOuter.position.y = 0.06;

      const ringInner = new THREE.Mesh(innerRingGeo, ringMat);
      ringInner.position.y = 0.72;

      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 1.65;

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 11.0;

      group.add(ringOuter, ringInner, core, beam);
      this.root.add(group);
      this.visuals.push({
        def,
        group,
        ringOuter,
        ringInner,
        core,
        beam,
      });
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  public resetEntryCooldown(seconds = 1.6): void {
    this.reenterCooldown = Math.max(this.reenterCooldown, seconds);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    elapsed: number,
    enabled: boolean,
    mission2Completed = false,
  ): {
    triggeredMission: CityMissionMarkerDef | null;
    nearbyLabel: string | null;
  } {
    this.root.visible = enabled;
    if (!enabled) {
      return { triggeredMission: null, nearbyLabel: null };
    }

    if (this.reenterCooldown > 0) {
      this.reenterCooldown = Math.max(0, this.reenterCooldown - dt);
    }

    let triggeredMission: CityMissionMarkerDef | null = null;
    let nearbyLabel: string | null = null;
    let closestNearbyDist = NEARBY_LABEL_RADIUS_XZ;

    for (let i = 0; i < this.visuals.length; i++) {
      const v = this.visuals[i];
      const isVisible = v.def.id !== 'hales_hideout' || mission2Completed;
      v.group.visible = isVisible;
      if (!isVisible) continue;

      v.ringOuter.rotation.y = elapsed * 0.8 + i;
      v.ringInner.rotation.z = -elapsed * 1.3;
      v.ringInner.position.y = 0.72 + Math.sin(elapsed * 2.4 + i) * 0.12;
      v.core.rotation.y = elapsed * 1.9;
      v.core.position.y = 1.65 + Math.sin(elapsed * 2.8 + i) * 0.16;

      const distXZ = Math.hypot(playerPos.x - v.def.x, playerPos.z - v.def.z);
      const dy = Math.abs(playerPos.y - v.def.y);

      if (distXZ <= closestNearbyDist && dy <= TRIGGER_MAX_DY + 4) {
        closestNearbyDist = distXZ;
        nearbyLabel = `${v.def.title} (${v.def.subtitle})`;
      }

      if (
        this.reenterCooldown <= 0 &&
        !triggeredMission &&
        distXZ <= TRIGGER_RADIUS_XZ &&
        dy <= TRIGGER_MAX_DY
      ) {
        triggeredMission = v.def;
        this.reenterCooldown = 2.0;
      }
    }

    return { triggeredMission, nearbyLabel };
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (!this.root.visible) return;
    for (let i = 0; i < this.visuals.length; i++) {
      if (!this.visuals[i].group.visible) continue;
      const d = this.visuals[i].def;
      pool.submitAnchor(d.x, d.y + 1.4, d.z, d.y, d.colorHex, 3.6, 12.0);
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
