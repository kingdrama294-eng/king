import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { CollisionWorld } from '../physics/CollisionWorld';

const ARENA_SHAFT_DOOR_POS = new THREE.Vector3(-62, 0.28, -272.6);

function makeCanvasSign(top: string, bottom: string, accent: string, bg = '#0f172a'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 152);
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(top, 256, 66);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(bottom, 256, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHelipadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252b34';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(256, 256, 200, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 172, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(164, 130, 38, 252);
  ctx.fillRect(310, 130, 38, 252);
  ctx.fillRect(164, 237, 184, 38);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLightPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
  grad.addColorStop(0.55, 'rgba(253, 224, 71, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface CampusAnnexTrigger {
  kind: 'service_annex_dock' | 'roof_elevator' | 'arena_shaft_door';
  prompt: string;
  locked: boolean;
}

/**
 * Permanent open-world landmark builder for Mission 7 & 8:
 * - KILLA TOWER SERVICE ANNEX (ground-floor loading dock, gatehouse, security lights, warning signs)
 * - CAMPUS ANNEX ROOF (mid-rise rooftop at y=32m with thick slab collider, parapet, tanks, HVAC, antenna, helipad, Ascent Shaft elevator housing)
 * - Meridian Arena exterior Stage Shaft Sealed Door (north entrance to Arena Service Tunnel)
 */
export class CampusAnnexBuilder {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];

  private gateUnlocked = false;
  private roofElevatorUnlocked = false;
  private arenaDoorUnlocked = false;

  private readonly slidingGateMesh: THREE.Mesh;
  private readonly boomArmPivot: THREE.Group;
  private readonly antennaBeaconMat: THREE.MeshBasicMaterial;
  private readonly roofSignMat: THREE.MeshBasicMaterial;
  private readonly roofLockedTex: THREE.CanvasTexture;
  private readonly roofUnlockedTex: THREE.CanvasTexture;
  private readonly roofDoorGlowMat: THREE.MeshBasicMaterial;
  private readonly arenaDoorGlowMat: THREE.MeshBasicMaterial;

  private elapsed = 0;
  private readonly cfg = BALANCE.locations.campusAnnex;
  private readonly dockPos = new THREE.Vector3(this.cfg.dockX, this.cfg.dockY, this.cfg.dockZ);
  private readonly roofElevPos = new THREE.Vector3(
    this.cfg.elevatorHousingX + this.cfg.elevatorHousingW * 0.5 + 1.4,
    this.cfg.roofY,
    this.cfg.elevatorHousingZ,
  );

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'CampusAnnexLandmark';
    scene.add(this.root);

    const concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.9, metalness: 0.08 }));
    const darkConcreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.94, metalness: 0.1 }));
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55, metalness: 0.58 }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.72 }));
    const hazardMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.68, metalness: 0.14 }));
    const tankMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x525b66, roughness: 0.62, metalness: 0.45 }));

    const cx = this.cfg.centerX;
    const cz = this.cfg.centerZ;
    const w = this.cfg.width;
    const d = this.cfg.depth;
    const roofY = this.cfg.roofY;
    const hw = w * 0.5;
    const hd = d * 0.5;

    // 1. Mid-rise main concrete body (windowless annex tower)
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, roofY - this.cfg.slabThickness, d)), concreteMat);
    body.position.set(cx, (roofY - this.cfg.slabThickness) * 0.5, cz);
    body.castShadow = false;
    body.receiveShadow = true;
    this.root.add(body);
    this.addCollider('campus_annex_body', cx - hw, cx + hw, 0, roofY - this.cfg.slabThickness, cz - hd, cz + hd, 'building');

    // Thick top roof deck slab collider (guaranteed solid landing for flight & Mission 7/8 roof beats)
    const slab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w + 0.6, this.cfg.slabThickness, d + 0.6)),
      darkConcreteMat,
    );
    slab.position.set(cx, roofY - this.cfg.slabThickness * 0.5, cz);
    slab.receiveShadow = true;
    this.root.add(slab);
    this.addCollider(
      'campus_annex_roof_slab',
      cx - hw - 0.3,
      cx + hw + 0.3,
      roofY - this.cfg.slabThickness,
      roofY,
      cz - hd - 0.3,
      cz + hd + 0.3,
      'roof',
    );

    // Architectural concrete ribs & horizontal steel belt bands so the facade reads cleanly as KILLA brutalism
    const beltGeoEW = this.trackGeo(new THREE.BoxGeometry(w + 1.0, 0.9, d + 1.0));
    [10, 20, roofY - 1.1].forEach((by) => {
      const belt = new THREE.Mesh(beltGeoEW, trimMat);
      belt.position.set(cx, by, cz);
      this.root.add(belt);
    });
    const ribGeo = this.trackGeo(new THREE.BoxGeometry(1.4, roofY, 1.4));
    for (let i = -3; i <= 3; i++) {
      const off = i * 11;
      [-hd - 0.35, hd + 0.35].forEach((rz) => {
        const rib = new THREE.Mesh(ribGeo, darkConcreteMat);
        rib.position.set(cx + off, roofY * 0.5, cz + rz);
        this.root.add(rib);
      });
      if (Math.abs(off) > 8) {
        [-hw - 0.35, hw + 0.35].forEach((rx) => {
          const rib = new THREE.Mesh(ribGeo, darkConcreteMat);
          rib.position.set(cx + rx, roofY * 0.5, cz + off);
          this.root.add(rib);
        });
      }
    }

    // 2. CAMPUS ANNEX ROOF parapet walls (all 4 edges)
    const ph = this.cfg.parapetHeight;
    const pt = this.cfg.parapetThickness;
    this.addParapet('annex_par_n', cx - hw, cx + hw, roofY, roofY + ph, cz - hd, cz - hd + pt, darkConcreteMat);
    this.addParapet('annex_par_s', cx - hw, cx + hw, roofY, roofY + ph, cz + hd - pt, cz + hd, darkConcreteMat);
    this.addParapet('annex_par_w', cx - hw, cx - hw + pt, roofY, roofY + ph, cz - hd + pt, cz + hd - pt, darkConcreteMat);
    this.addParapet('annex_par_e', cx + hw - pt, cx + hw, roofY, roofY + ph, cz - hd + pt, cz + hd - pt, darkConcreteMat);

    // 3. Rooftop Ascent Shaft Elevator Housing (center of roof, locked from surface until post-M7)
    const ew = this.cfg.elevatorHousingW;
    const eh = this.cfg.elevatorHousingH;
    const ed = this.cfg.elevatorHousingD;
    const ex = this.cfg.elevatorHousingX;
    const ez = this.cfg.elevatorHousingZ;
    const housing = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(ew, eh, ed)), steelMat);
    housing.position.set(ex, roofY + eh * 0.5, ez);
    this.root.add(housing);
    this.addCollider('annex_elev_housing', ex - ew * 0.5, ex + ew * 0.5, roofY, roofY + eh, ez - ed * 0.5, ez + ed * 0.5, 'building');

    const housingCap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(ew + 0.8, 0.45, ed + 0.8)), trimMat);
    housingCap.position.set(ex, roofY + eh + 0.22, ez);
    this.root.add(housingCap);

    // Elevator door facing East
    const rDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 3.8, 3.4)), darkConcreteMat);
    rDoor.position.set(ex + ew * 0.5 + 0.14, roofY + 1.9, ez);
    this.root.add(rDoor);
    this.roofDoorGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const rGlow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.22, 3.6)), this.roofDoorGlowMat);
    rGlow.position.set(ex + ew * 0.5 + 0.22, roofY + 4.0, ez);
    this.root.add(rGlow);

    this.roofLockedTex = this.trackTex(makeCanvasSign('ASCENT SHAFT · LOCKED', 'SEALED FROM SURFACE · SUBLEVEL -30', '#ef4444'));
    this.roofUnlockedTex = this.trackTex(makeCanvasSign('ASCENT SHAFT · READY', 'PRESS [E] TO ENTER SUBLEVEL -30', '#22c55e'));
    this.roofSignMat = this.trackMat(new THREE.MeshBasicMaterial({ map: this.roofLockedTex }));
    const rSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.8, 1.4)), this.roofSignMat);
    rSign.position.set(ex + ew * 0.5 + 0.26, roofY + 4.85, ez);
    rSign.rotation.y = Math.PI / 2;
    this.root.add(rSign);

    // 4. Rooftop Helipad ("H")
    const helipadTex = this.trackTex(makeHelipadTexture());
    const helipadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: helipadTex,
        roughness: 0.86,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const padSize = this.cfg.helipadRadius * 1.9;
    const pad = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(padSize, padSize)), helipadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(this.cfg.helipadX, roofY + 0.06, this.cfg.helipadZ);
    this.root.add(pad);

    // Corner amber helipad beacons (emissive spheres)
    const padLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    const padLightGeo = this.trackGeo(new THREE.SphereGeometry(0.28, 8, 8));
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        const b = new THREE.Mesh(padLightGeo, padLightMat);
        b.position.set(this.cfg.helipadX + sx * 9.8, roofY + 0.3, this.cfg.helipadZ + sz * 9.8);
        this.root.add(b);
      });
    });

    // 5. Twin water tanks on steel legs (SW roof corner)
    [-92, -82].forEach((tx, idx) => {
      const tz = -142;
      const tank = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 5.2, 12)), tankMat);
      tank.position.set(tx, roofY + 5.1, tz);
      this.root.add(tank);
      const cone = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(3.45, 1.8, 12)), darkConcreteMat);
      cone.position.set(tx, roofY + 8.6, tz);
      this.root.add(cone);
      const legGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 2.7, 0.32));
      [-1.8, 1.8].forEach((lx) => {
        [-1.8, 1.8].forEach((lz) => {
          const leg = new THREE.Mesh(legGeo, steelMat);
          leg.position.set(tx + lx, roofY + 1.35, tz + lz);
          this.root.add(leg);
        });
      });
      this.addCollider(`annex_tank_${idx}`, tx - 3.2, tx + 3.2, roofY, roofY + 8.8, tz - 3.2, tz + 3.2, 'building');
    });

    // 6. HVAC rooftop units (SE roof quadrant)
    [
      { x: -46, z: -144, w: 6.4, d: 4.2, h: 2.6 },
      { x: -46, z: -152, w: 5.2, d: 3.6, h: 2.2 },
      { x: -86, z: -168, w: 6.0, d: 4.4, h: 2.5 },
    ].forEach((u, idx) => {
      const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(u.w, u.h, u.d)), trimMat);
      box.position.set(u.x, roofY + u.h * 0.5, u.z);
      this.root.add(box);
      const shroud = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.1, 1.2, 0.5, 10)), steelMat);
      shroud.position.set(u.x, roofY + u.h + 0.25, u.z);
      this.root.add(shroud);
      this.addCollider(`annex_hvac_${idx}`, u.x - u.w * 0.5, u.x + u.w * 0.5, roofY, roofY + u.h, u.z - u.d * 0.5, u.z + u.d * 0.5, 'building');
    });

    // 7. Antenna Mast + blinking red beacon (NW roof corner)
    const ax = this.cfg.antennaX;
    const az = this.cfg.antennaZ;
    const ah = this.cfg.antennaHeight;
    const mast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.65, ah, 6)), steelMat);
    mast.position.set(ax, roofY + ah * 0.5, az);
    this.root.add(mast);
    this.antennaBeaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    const beacon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.55, 8, 8)), this.antennaBeaconMat);
    beacon.position.set(ax, roofY + ah + 0.5, az);
    this.root.add(beacon);

    // 8. Ground-floor KILLA TOWER SERVICE ANNEX Loading Dock (East facade facing killa-srv-bay)
    const dx = this.cfg.dockX;
    const dz = this.cfg.dockZ;
    const apron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.5, 0.28, 22)), darkConcreteMat);
    apron.position.set(dx, 0.14, dz);
    this.root.add(apron);
    this.addCollider('annex_dock_apron', dx - 5.2, dx + 5.2, -0.5, 0.28, dz - 11, dz + 11, 'sidewalk');

    // Canopy overhang above dock door
    const canopy = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.6, 0.55, 16)), steelMat);
    canopy.position.set(dx - 1.4, 5.4, dz);
    this.root.add(canopy);
    [-6.8, 6.8].forEach((oz) => {
      const col = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 5.4, 0.45)), darkConcreteMat);
      col.position.set(dx + 2.0, 2.7, dz + oz);
      this.root.add(col);
    });

    // Recessed dock doorway
    const bayBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 4.6, 7.2)), steelMat);
    bayBack.position.set(dx - 4.7, 2.3, dz);
    this.root.add(bayBack);

    // Sliding steel gate (slides aside when Confession shown / dev unlocked)
    this.slidingGateMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 4.1, 6.6)), hazardMat);
    this.slidingGateMesh.position.set(dx - 4.2, 2.05, dz);
    this.root.add(this.slidingGateMesh);

    // Warning signs above dock
    const authTex = this.trackTex(makeCanvasSign('AUTHORIZED PERSONNEL ONLY', 'KILLA TOWER SERVICE ANNEX', '#f59e0b', '#141418'));
    const authSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(6.8, 1.8)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: authTex })),
    );
    authSign.position.set(dx + 2.42, 6.2, dz);
    authSign.rotation.y = Math.PI / 2;
    this.root.add(authSign);

    const sealedTex = this.trackTex(makeCanvasSign('SUBLEVELS 10-30: SEALED', 'THE VAULT FREIGHT ENTRANCE', '#ef4444', '#160d10'));
    const sealedSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.6, 1.5)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: sealedTex })),
    );
    sealedSign.position.set(dx - 4.15, 4.65, dz);
    sealedSign.rotation.y = Math.PI / 2;
    this.root.add(sealedSign);

    // Gatehouse booth + barrier boom arm (SE of loading dock)
    const gx = this.cfg.gatehouseX;
    const gz = this.cfg.gatehouseZ;
    const booth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.6, 3.1, 3.6)), darkConcreteMat);
    booth.position.set(gx, 1.55, gz);
    this.root.add(booth);
    const boothRoof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.4, 0.3, 4.4)), steelMat);
    boothRoof.position.set(gx, 3.25, gz);
    this.root.add(boothRoof);
    const boothWin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.75, 1.15, 2.5)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.6, emissive: 0x0c4a6e, emissiveIntensity: 0.45 })),
    );
    boothWin.position.set(gx, 1.95, gz);
    this.root.add(boothWin);
    this.addCollider('annex_gatehouse', gx - 1.8, gx + 1.8, 0, 3.2, gz - 1.8, gz + 1.8, 'building');

    this.boomArmPivot = new THREE.Group();
    this.boomArmPivot.position.set(gx, 1.15, gz - 2.2);
    const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.18, 6.2)), hazardMat);
    arm.position.set(0, 0, -3.1);
    this.boomArmPivot.add(arm);
    this.root.add(this.boomArmPivot);

    // Security floodlight poles + emissive heads + ground light pools (no extra real lights!)
    const poolTex = this.trackTex(makeLightPoolTexture());
    const poolMat = this.trackMat(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false }));
    const bulbMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    [dz - 9, dz + 9].forEach((lz) => {
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 6)), steelMat);
      pole.position.set(dx + 3.2, 3.6, lz);
      this.root.add(pole);
      const bulb = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.85, 0.25, 0.45)), bulbMat);
      bulb.position.set(dx + 2.9, 7.2, lz);
      this.root.add(bulb);
      const pool = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(9.0, 9.0)), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(dx + 1.6, 0.31, lz);
      this.root.add(pool);
    });

    // 9. Meridian Arena Exterior Stage Shaft Sealed Door (north end of Arena Service Tunnel)
    const arenaDoorFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.2, 4.2, 0.85)), darkConcreteMat);
    arenaDoorFrame.position.set(ARENA_SHAFT_DOOR_POS.x, 2.1, ARENA_SHAFT_DOOR_POS.z);
    this.root.add(arenaDoorFrame);
    const arenaDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 3.5, 0.4)), steelMat);
    arenaDoor.position.set(ARENA_SHAFT_DOOR_POS.x, 1.75, ARENA_SHAFT_DOOR_POS.z + 0.35);
    this.root.add(arenaDoor);
    this.arenaDoorGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const aGlow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.9, 0.2, 0.15)), this.arenaDoorGlowMat);
    aGlow.position.set(ARENA_SHAFT_DOOR_POS.x, 3.65, ARENA_SHAFT_DOOR_POS.z + 0.55);
    this.root.add(aGlow);
    const aTex = this.trackTex(makeCanvasSign('STAGE SHAFT · SERVICE TUNNEL', 'LINKS TO THE VAULT (-16) · SEALED', '#f59e0b'));
    const aSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.4, 1.3)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: aTex })),
    );
    aSign.position.set(ARENA_SHAFT_DOOR_POS.x, 4.45, ARENA_SHAFT_DOOR_POS.z + 0.52);
    this.root.add(aSign);
  }

  private addParapet(
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material,
  ): void {
    const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ)), mat);
    m.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    this.root.add(m);
    this.addCollider(id, minX, maxX, minY, maxY, minZ, maxZ, 'building');
  }

  private addCollider(
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    tag: string,
  ): void {
    this.collision.addBox({ id, minX, maxX, minY, maxY, minZ, maxZ, blockCamera: tag === 'building', tag });
    this.colliderIds.push(id);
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
    this.texs.push(t);
    return t;
  }

  public setGateUnlocked(unlocked: boolean): void {
    this.gateUnlocked = unlocked;
  }

  public setRoofElevatorUnlocked(unlocked: boolean): void {
    if (this.roofElevatorUnlocked === unlocked) return;
    this.roofElevatorUnlocked = unlocked;
    this.roofSignMat.map = unlocked ? this.roofUnlockedTex : this.roofLockedTex;
    this.roofSignMat.needsUpdate = true;
    this.roofDoorGlowMat.color.setHex(unlocked ? 0x22c55e : 0xef4444);
  }

  public setArenaDoorUnlocked(unlocked: boolean): void {
    this.arenaDoorUnlocked = unlocked;
    this.arenaDoorGlowMat.color.setHex(unlocked ? 0x22c55e : 0xf59e0b);
  }

  public update(dt: number): void {
    this.elapsed += dt;
    // Blinking aviation beacon on top of Campus Annex antenna mast
    const on = Math.sin(this.elapsed * 3.1) > 0.45;
    this.antennaBeaconMat.color.setHex(on ? 0xff2626 : 0x450a0a);

    // Smoothly slide gate & lift boom arm when unlocked
    const targetGateZ = this.gateUnlocked ? this.cfg.dockZ - 6.2 : this.cfg.dockZ;
    this.slidingGateMesh.position.z = THREE.MathUtils.lerp(this.slidingGateMesh.position.z, targetGateZ, 1 - Math.exp(-5 * dt));
    const targetBoomRot = this.gateUnlocked ? -Math.PI * 0.42 : 0;
    this.boomArmPivot.rotation.x = THREE.MathUtils.lerp(this.boomArmPivot.rotation.x, targetBoomRot, 1 - Math.exp(-5 * dt));
  }

  public getNearestTrigger(playerPos: THREE.Vector3): CampusAnnexTrigger | null {
    if (playerPos.distanceTo(this.dockPos) <= this.cfg.triggerRadius + 2.0) {
      return {
        kind: 'service_annex_dock',
        locked: !this.gateUnlocked,
        prompt: this.gateUnlocked
          ? '[E] Enter KILLA Tower Service Annex (THE VAULT Entrance)'
          : 'KILLA TOWER SERVICE ANNEX · SEALED (Finish the Confession first)',
      };
    }
    if (
      Math.abs(playerPos.y - this.cfg.roofY) <= 4.5 &&
      playerPos.distanceTo(this.roofElevPos) <= 5.5
    ) {
      return {
        kind: 'roof_elevator',
        locked: !this.roofElevatorUnlocked,
        prompt: this.roofElevatorUnlocked
          ? '[E] Ascent Shaft · Descend to Sublevel -30 (HOLLOW CHAMBER)'
          : 'ASCENT SHAFT · LOCKED FROM SURFACE',
      };
    }
    if (playerPos.distanceTo(ARENA_SHAFT_DOOR_POS) <= 4.6) {
      return {
        kind: 'arena_shaft_door',
        locked: !this.arenaDoorUnlocked,
        prompt: this.arenaDoorUnlocked
          ? '[E] Enter Arena Quarter Service Tunnel (to Vault -16)'
          : 'MERIDIAN ARENA STAGE SHAFT · SEALED',
      };
    }
    return null;
  }

  public getRoofSpawnWorldPos(): THREE.Vector3 {
    return new THREE.Vector3(this.cfg.helipadX, this.cfg.roofY + 0.35, this.cfg.helipadZ);
  }

  public getDockSpawnWorldPos(): THREE.Vector3 {
    return new THREE.Vector3(this.cfg.dockX + 5.5, 0.35, this.cfg.dockZ);
  }

  public getArenaDoorSpawnWorldPos(): THREE.Vector3 {
    return new THREE.Vector3(ARENA_SHAFT_DOOR_POS.x, 0.35, ARENA_SHAFT_DOOR_POS.z + 3.2);
  }

  public dispose(): void {
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const id of this.colliderIds) this.collision.removeBox(id);
    this.colliderIds.length = 0;
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.texs.length = 0;
  }
}
