import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';

export type HollowPlateId = 'shoulder' | 'back' | 'arm';

interface ShockwaveSlot {
  active: boolean;
  warning: boolean;
  warnTimer: number;
  radius: number;
  origin: THREE.Vector3;
  hitPlayer: boolean;
  warnMesh: THREE.Mesh;
  waveMesh: THREE.Mesh;
}

interface DebrisSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  life: number;
  caughtSafe: boolean;
}

interface AshSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  warm: boolean;
}

/**
 * Self-contained procedural 3D visual & pooled FX module for Mission 7 Part C:
 * - Composite Hollow (D-00) figure with breakable shoulder/back/arm armor plates and inner human silhouette
 * - Pooled shockwave rings (with 0.5s red warning ring)
 * - Instanced debris chunks (thrown rig/concrete pieces)
 * - Instanced ash & warm ember particles
 * - 6 Touch Memory Reveal diorama vignettes surrounding Pod D-00
 * - Ascent Shaft vertical lighting bank
 * Fully disposable on Vault exit with zero memory growth.
 */
export class HollowBossVisuals {
  public readonly root = new THREE.Group();
  public readonly hollowGroup = new THREE.Group();
  public readonly touchArcGroup = new THREE.Group();
  public readonly ascentLightsGroup = new THREE.Group();
  public readonly podWarmGlowMesh: THREE.Mesh;
  public readonly podWarmLight: THREE.PointLight;

  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];

  private readonly outerArmorGroup = new THREE.Group();
  private readonly innerFigureGroup = new THREE.Group();
  private readonly shoulderPlateGroup = new THREE.Group();
  private readonly backPlateGroup = new THREE.Group();
  private readonly armPlateGroup = new THREE.Group();
  private readonly armLeftPivot = new THREE.Group();
  private readonly armRightPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly restraintClubMesh: THREE.Mesh;

  private readonly shoulderGlowMat: THREE.MeshStandardMaterial;
  private readonly backGlowMat: THREE.MeshStandardMaterial;
  private readonly armGlowMat: THREE.MeshStandardMaterial;
  private readonly chestCrackMat: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly bounceFlashMat: THREE.MeshBasicMaterial;
  private readonly agitationRingMesh: THREE.Mesh;
  private readonly agitationRingMat: THREE.MeshBasicMaterial;
  private readonly bounceFlashMesh: THREE.Mesh;

  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly debrisSlots: DebrisSlot[] = [];
  private readonly ashInst: THREE.InstancedMesh;
  private readonly ashSlots: AshSlot[] = [];
  private readonly shaftLightMats: THREE.MeshBasicMaterial[] = [];
  private readonly touchBeatGroups: THREE.Group[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();

  private bounceFlashTimer = 0;

  constructor(parent: THREE.Group) {
    this.root.name = 'HollowBossPartC';
    parent.add(this.root);

    const hcfg = BALANCE.vaultPartC.hollow;
    const hcx = BALANCE.vaultPartC.chamberCenterX;
    const hcz = BALANCE.vaultPartC.chamberCenterZ;
    const hfy = BALANCE.vaultPartC.chamberFloorY;

    // Materials (varied roughness/metalness for PBR contrast)
    const darkPlateMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.42, metalness: 0.72 }),
    );
    const crackedPlateMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2b2429, roughness: 0.78, metalness: 0.35 }),
    );
    const innerSkinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88, metalness: 0.04 }),
    );
    const innerClothMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.94, metalness: 0.02 }),
    );

    this.shoulderGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b1f24,
        emissive: 0xef4444,
        emissiveIntensity: 1.4,
        roughness: 0.38,
        metalness: 0.65,
      }),
    );
    this.backGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b1f24,
        emissive: 0xf97316,
        emissiveIntensity: 1.4,
        roughness: 0.38,
        metalness: 0.65,
      }),
    );
    this.armGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b1f24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.38,
        metalness: 0.65,
      }),
    );
    this.chestCrackMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9 }),
    );
    this.eyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfff7ed }),
    );

    // ─── Inner smaller, thinner human figure (revealed when plating crumbles) ───
    const iTorso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.76, 1.35, 0.44)), innerClothMat);
    iTorso.position.set(0, 1.65, 0);
    const iPelvis = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.38, 0.38)), innerClothMat);
    iPelvis.position.set(0, 0.86, 0);
    const iLegL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.85, 8)), innerSkinMat);
    iLegL.position.set(-0.22, 0.42, 0);
    const iLegR = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.85, 8)), innerSkinMat);
    iLegR.position.set(0.22, 0.42, 0);
    const iArmL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 1.15, 8)), innerSkinMat);
    iArmL.position.set(-0.56, 1.52, 0.08);
    iArmL.rotation.z = 0.12;
    const iArmR = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 1.15, 8)), innerSkinMat);
    iArmR.position.set(0.56, 1.52, 0.08);
    iArmR.rotation.z = -0.12;
    this.innerFigureGroup.add(iTorso, iPelvis, iLegL, iLegR, iArmL, iArmR);

    // Calm human head with unmistakably clear, wide eyes
    const headMesh = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.36, 14, 14)), innerSkinMat);
    const eyeL = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.068, 10, 10)), this.eyeMat);
    eyeL.position.set(-0.12, 0.06, 0.3);
    const eyeR = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.068, 10, 10)), this.eyeMat);
    eyeR.position.set(0.12, 0.06, 0.3);
    const browShade = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.14)), darkPlateMat);
    browShade.position.set(0, 0.2, 0.26);
    this.headGroup.add(headMesh, eyeL, eyeR, browShade);
    this.headGroup.position.set(0, 2.75, 0.24);
    this.innerFigureGroup.add(this.headGroup);

    // ─── Outer massive, cracked, ill-fitting plating ───
    const chestHull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.15, 1.9, 1.45)), darkPlateMat);
    chestHull.position.set(0, 2.0, 0.05);
    chestHull.rotation.x = 0.18;
    const hunchCollar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.15, 1.4, 0.85, 8)), crackedPlateMat);
    hunchCollar.position.set(0, 2.9, -0.22);
    hunchCollar.rotation.x = 0.35;
    const chestCrack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.4, 0.18, 0.16)), this.chestCrackMat);
    chestCrack.position.set(0, 2.05, 0.78);
    chestCrack.rotation.z = -0.18;
    const legArmorL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, 1.15, 0.75)), crackedPlateMat);
    legArmorL.position.set(-0.62, 0.58, 0);
    const legArmorR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, 1.15, 0.75)), crackedPlateMat);
    legArmorR.position.set(0.62, 0.58, 0);
    this.outerArmorGroup.add(chestHull, hunchCollar, chestCrack, legArmorL, legArmorR);

    // Weak point 1: Shoulder plates (Phoenix Cry / Klaxon Inferno)
    const shL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.75, 1.15)), this.shoulderGlowMat);
    shL.position.set(-1.35, 2.85, 0.08);
    shL.rotation.z = 0.28;
    const shR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.75, 1.15)), this.shoulderGlowMat);
    shR.position.set(1.35, 2.85, 0.08);
    shR.rotation.z = -0.28;
    this.shoulderPlateGroup.add(shL, shR);
    this.outerArmorGroup.add(this.shoulderPlateGroup);

    // Weak point 2: Back plates (Flashpoint / Blink Pyre)
    const bk1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.25, 0.82, 0.42)), this.backGlowMat);
    bk1.position.set(0, 2.45, -0.88);
    const bk2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.36)), this.backGlowMat);
    bk2.position.set(0, 1.68, -0.82);
    this.backPlateGroup.add(bk1, bk2);
    this.outerArmorGroup.add(this.backPlateGroup);

    // Long hunched arms + fists + Weak point 3: Arm plating (Afterburn / Stopped Clock)
    this.armLeftPivot.position.set(-1.42, 2.55, 0.08);
    this.armRightPivot.position.set(1.42, 2.55, 0.08);
    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.56, 2.35, 0.58));
    const fistGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.68, 0.78));
    const lArmMesh = new THREE.Mesh(armGeo, darkPlateMat);
    lArmMesh.position.set(-0.18, -1.05, 0.12);
    const lFist = new THREE.Mesh(fistGeo, crackedPlateMat);
    lFist.position.set(-0.2, -2.35, 0.18);
    const rArmMesh = new THREE.Mesh(armGeo, darkPlateMat);
    rArmMesh.position.set(0.18, -1.05, 0.12);
    const rFist = new THREE.Mesh(fistGeo, crackedPlateMat);
    rFist.position.set(0.2, -2.35, 0.18);

    const apL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.92, 0.72)), this.armGlowMat);
    apL.position.set(-0.22, -1.15, 0.14);
    const apR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.92, 0.72)), this.armGlowMat);
    apR.position.set(0.22, -1.15, 0.14);
    this.armPlateGroup.add(apL, apR);
    this.armLeftPivot.add(lArmMesh, lFist);
    this.armRightPivot.add(rArmMesh, rFist);
    this.outerArmorGroup.add(this.armLeftPivot, this.armRightPivot, this.armPlateGroup);

    // Restraint rig beam held in Phase 2 wide arc swings
    this.restraintClubMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 4.6, 0.42)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.8 })),
    );
    this.restraintClubMesh.position.set(0.45, -2.45, 1.55);
    this.restraintClubMesh.rotation.x = Math.PI * 0.48;
    this.restraintClubMesh.visible = false;
    this.armRightPivot.add(this.restraintClubMesh);

    // Soft attack bounce flash dome
    this.bounceFlashMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0,
        wireframe: true,
        depthWrite: false,
      }),
    );
    this.bounceFlashMesh = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(2.4, 1)),
      this.bounceFlashMat,
    );
    this.bounceFlashMesh.position.set(0, 1.8, 0);

    // Agitation floor ring (amplified under Heat Sight V)
    const agRingGeo = this.trackGeo(new THREE.RingGeometry(2.6, 3.05, 32));
    agRingGeo.rotateX(-Math.PI / 2);
    this.agitationRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.agitationRingMesh = new THREE.Mesh(agRingGeo, this.agitationRingMat);
    this.agitationRingMesh.position.y = 0.08;

    this.hollowGroup.add(
      this.innerFigureGroup,
      this.outerArmorGroup,
      this.bounceFlashMesh,
      this.agitationRingMesh,
    );
    this.hollowGroup.position.set(hcfg.homePos.x, hcfg.homePos.y, hcfg.homePos.z);
    this.root.add(this.hollowGroup);

    // ─── Faint warm glow inside Pod D-00 (intensifies as scene warms) ───
    this.podWarmGlowMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.8, 3.0, 8.2, 16)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        }),
      ),
    );
    this.podWarmGlowMesh.position.set(hcx, hfy + 5.2, hcz);
    this.root.add(this.podWarmGlowMesh);

    this.podWarmLight = new THREE.PointLight(0xf59e0b, 18, 42, 1.4);
    this.podWarmLight.position.set(hcx, hfy + 5.8, hcz);
    this.root.add(this.podWarmLight);

    // ─── Pooled Shockwave Rings (with 0.5s red warning ring) ───
    const warnGeo = this.trackGeo(new THREE.RingGeometry(0.85, 1.0, 40));
    warnGeo.rotateX(-Math.PI / 2);
    const waveGeo = this.trackGeo(new THREE.TorusGeometry(1.0, 0.18, 8, 40));
    waveGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < hcfg.shockwavePoolSize; i++) {
      const warnMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      );
      const waveMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      const warnMesh = new THREE.Mesh(warnGeo, warnMat);
      const waveMesh = new THREE.Mesh(waveGeo, waveMat);
      warnMesh.visible = false;
      waveMesh.visible = false;
      this.root.add(warnMesh, waveMesh);
      this.shockwaves.push({
        active: false,
        warning: false,
        warnTimer: 0,
        radius: 1,
        origin: new THREE.Vector3(),
        hitPlayer: false,
        warnMesh,
        waveMesh,
      });
    }

    // ─── Instanced Debris Chunks ───
    const debGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.68, 0));
    const debMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.25 }),
    );
    this.debrisInst = new THREE.InstancedMesh(debGeo, debMat, hcfg.debrisPoolSize);
    this.debrisInst.frustumCulled = false;
    for (let i = 0; i < hcfg.debrisPoolSize; i++) {
      this.debrisSlots.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        life: 0,
        caughtSafe: false,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.root.add(this.debrisInst);

    // ─── Instanced Ash & Warm Ember Particles ───
    const ashGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.18));
    const ashMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.ashInst = new THREE.InstancedMesh(ashGeo, ashMat, hcfg.ashPoolSize);
    this.ashInst.frustumCulled = false;
    for (let i = 0; i < hcfg.ashPoolSize; i++) {
      this.ashSlots.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 1,
        warm: false,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.ashInst.setMatrixAt(i, this.dummy.matrix);
      this.ashInst.setColorAt(i, this.tempColor.setHex(0x94a3b8));
    }
    if (this.ashInst.instanceColor) this.ashInst.instanceColor.needsUpdate = true;
    this.root.add(this.ashInst);

    // ─── 6 Touch Memory Reveal diorama vignettes around Pod D-00 ───
    this.touchArcGroup.position.set(hcx, hfy + 2.2, hcz);
    this.touchArcGroup.visible = false;
    this.buildTouchMemoryVignettes();
    this.root.add(this.touchArcGroup);

    // ─── Ascent Shaft level lights (dark → warm as elevator ascends) ───
    this.ascentLightsGroup.position.set(-21, -34, -396);
    for (let i = 0; i < BALANCE.vaultPartC.ascent.shaftLightCount; i++) {
      const mat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
      this.shaftLightMats.push(mat);
      const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.8, 0.22, 0.25)), mat);
      strip.position.set(0, 2.2 + i * 2.4, -4.2);
      this.ascentLightsGroup.add(strip);
    }
    this.root.add(this.ascentLightsGroup);
  }

  private buildTouchMemoryVignettes(): void {
    const tints = [0xfbbf24, 0xfde68a, 0x93c5fd, 0xfca5a5, 0xbae6fd, 0xfb923c];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const ang = ((i - 2.5) / 5.5) * Math.PI * 0.9;
      g.position.set(Math.sin(ang) * 7.8, 0.6 + (i % 2) * 0.5, Math.cos(ang) * 6.8);
      g.lookAt(0, 0.6, 0);

      const frame = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.6, 2.2, 0.14)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: tints[i], transparent: true, opacity: 0.28, depthWrite: false })),
      );
      g.add(frame);

      if (i === 0) {
        // Birthday party: colored lit faces around a warm table
        const colors = [0xfde047, 0xfb923c, 0x86efac, 0x93c5fd];
        colors.forEach((hex, idx) => {
          const head = new THREE.Mesh(
            this.trackGeo(new THREE.SphereGeometry(0.22, 10, 10)),
            this.trackMat(new THREE.MeshBasicMaterial({ color: hex })),
          );
          head.position.set(-0.75 + idx * 0.5, 0.15, 0.25);
          g.add(head);
        });
      } else if (i === 1) {
        // Staff woman in pale uniform humming
        const torso = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.55, 0.9, 0.25)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })),
        );
        torso.position.set(0, -0.35, 0.25);
        const head = new THREE.Mesh(
          this.trackGeo(new THREE.SphereGeometry(0.26, 10, 10)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfde68a })),
        );
        head.position.set(0, 0.35, 0.25);
        g.add(torso, head);
      } else if (i === 2) {
        // Numbered glass tanks looking back
        [-0.7, 0, 0.7].forEach((x) => {
          const tank = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 10)),
            this.trackMat(new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.6 })),
          );
          tank.position.set(x, 0, 0.22);
          g.add(tank);
        });
      } else if (i === 3) {
        // Individual drifting voice ribbons
        for (let r = 0; r < 4; r++) {
          const ribbon = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.14, 0.95, 0.08)),
            this.trackMat(new THREE.MeshBasicMaterial({ color: r % 2 === 0 ? 0xfca5a5 : 0xfed7aa })),
          );
          ribbon.position.set(-0.6 + r * 0.4, (r % 2 === 0 ? 0.15 : -0.15), 0.25);
          ribbon.rotation.z = (r - 1.5) * 0.22;
          g.add(ribbon);
        }
      } else if (i === 4) {
        // Two hands meeting across frost
        const bigHand = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.45, 0.75, 0.16)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfdba74 })),
        );
        bigHand.position.set(-0.34, 0, 0.25);
        const smallHand = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.28, 0.5, 0.14)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 })),
        );
        smallHand.position.set(0.28, -0.05, 0.25);
        g.add(bigHand, smallHand);
      } else {
        // Malformed hand reaching toward another pod
        const reach = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.55, 0.92, 0.18)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfb923c })),
        );
        reach.position.set(-0.25, 0, 0.26);
        const otherPod = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 1.4, 12)),
          this.trackMat(new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.45 })),
        );
        otherPod.position.set(0.6, 0, 0.22);
        g.add(reach, otherPod);
      }

      this.touchBeatGroups.push(g);
      this.touchArcGroup.add(g);
    }
  }

  public triggerBounceFlash(): void {
    this.bounceFlashTimer = 0.28;
  }

  public spawnShockwave(originLocal: THREE.Vector3): void {
    const slot = this.shockwaves.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.warning = true;
    slot.warnTimer = BALANCE.vaultPartC.hollow.shockwaveWarnSec;
    slot.radius = 2.0;
    slot.hitPlayer = false;
    slot.origin.copy(originLocal);
    slot.warnMesh.position.set(originLocal.x, BALANCE.vaultPartC.chamberFloorY + 0.12, originLocal.z);
    slot.warnMesh.scale.setScalar(BALANCE.vaultPartC.hollow.shockwaveMaxRadius * 0.72);
    slot.warnMesh.visible = true;
    slot.waveMesh.visible = false;
  }

  public spawnDebris(originLocal: THREE.Vector3, targetLocal: THREE.Vector3): void {
    const slot = this.debrisSlots.find((s) => !s.active);
    if (!slot) return;
    const dir = targetLocal.clone().sub(originLocal).normalize();
    slot.active = true;
    slot.caughtSafe = false;
    slot.life = 5.0;
    slot.pos.copy(originLocal).add(new THREE.Vector3(0, 2.2, 0));
    slot.vel.copy(dir).multiplyScalar(BALANCE.vaultPartC.hollow.debrisSpeed);
    slot.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    slot.rotVel.set(2.5, 1.8, 2.1);
  }

  public catchOrParryNearestDebris(playerLocal: THREE.Vector3, radius: number): boolean {
    for (const d of this.debrisSlots) {
      if (d.active && !d.caughtSafe && d.pos.distanceTo(playerLocal) <= radius) {
        d.caughtSafe = true;
        d.vel.set(0, -1.8, 0);
        d.life = Math.min(d.life, 0.8);
        this.spawnAshBurst(d.pos, 6, true);
        return true;
      }
    }
    return false;
  }

  public spawnAshBurst(originLocal: THREE.Vector3, count: number, warm: boolean): void {
    let spawned = 0;
    for (const a of this.ashSlots) {
      if (a.active) continue;
      a.active = true;
      a.warm = warm;
      a.maxLife = warm ? 1.8 + Math.random() * 1.4 : 1.1 + Math.random() * 0.9;
      a.life = a.maxLife;
      a.scale = 0.65 + Math.random() * 0.7;
      a.pos.copy(originLocal).add(
        new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 2.1, (Math.random() - 0.5) * 1.6),
      );
      a.vel.set(
        (Math.random() - 0.5) * 2.2,
        warm ? 0.8 + Math.random() * 1.4 : -0.3 + Math.random() * 1.6,
        (Math.random() - 0.5) * 2.2,
      );
      spawned++;
      if (spawned >= count) break;
    }
  }

  public setPlateVisibility(broken: Record<HollowPlateId, boolean>, heatSightOn: boolean, agitationFrac: number): void {
    this.shoulderPlateGroup.visible = !broken.shoulder;
    this.backPlateGroup.visible = !broken.back;
    this.armPlateGroup.visible = !broken.arm;
    const boost = heatSightOn ? 3.2 : 1.2;
    this.shoulderGlowMat.emissiveIntensity = broken.shoulder ? 0 : boost;
    this.backGlowMat.emissiveIntensity = broken.back ? 0 : boost;
    this.armGlowMat.emissiveIntensity = broken.arm ? 0 : boost;
    this.agitationRingMat.opacity = heatSightOn ? 0.86 : 0.44 * Math.max(0.15, agitationFrac);
    this.agitationRingMat.color.setHex(
      agitationFrac > 0.66 ? 0xef4444 : agitationFrac > 0.33 ? 0xf97316 : 0xfbbf24,
    );
  }

  public setPhaseVisuals(
    phase: 'intro' | 'phase1' | 'phase2' | 'phase3' | 'calmed' | 'safe',
    elapsed: number,
    playerLocal: THREE.Vector3,
    isSwinging: boolean,
    puppetHoldActive: boolean,
  ): void {
    const facePlayer = () => {
      const dx = playerLocal.x - this.hollowGroup.position.x;
      const dz = playerLocal.z - this.hollowGroup.position.z;
      this.hollowGroup.rotation.y = Math.atan2(dx, dz);
    };
    this.restraintClubMesh.visible = phase === 'phase2';

    if (phase === 'calmed' || phase === 'safe') {
      this.outerArmorGroup.visible = false;
      this.innerFigureGroup.position.y = -0.35;
      this.agitationRingMesh.visible = false;
      this.headGroup.rotation.x = 0.08 + Math.sin(elapsed * 0.9) * 0.04;
      this.podWarmLight.color.setHex(0xfbbf24);
      this.podWarmLight.intensity = 42;
      (this.podWarmGlowMesh.material as THREE.MeshBasicMaterial).opacity = 0.34;
      facePlayer();
      return;
    }

    this.outerArmorGroup.visible = true;
    this.agitationRingMesh.visible = true;
    if (phase === 'intro') {
      this.innerFigureGroup.position.y = 0;
      this.chestCrackMat.color.setHex(0xef4444);
      this.armLeftPivot.rotation.x = -0.1;
      this.armRightPivot.rotation.x = -0.1;
      this.podWarmLight.intensity = 18;
      facePlayer();
    } else if (phase === 'phase3') {
      // Kneeling, quiet, fading glow
      this.innerFigureGroup.position.y = -0.58;
      this.outerArmorGroup.position.y = -0.58;
      this.chestCrackMat.color.setHex(0xf59e0b);
      this.chestCrackMat.opacity = 0.52;
      this.headGroup.rotation.x = 0.25;
      const swing = isSwinging ? Math.sin(elapsed * 5.2) * 0.9 : Math.sin(elapsed * 1.1) * 0.12;
      this.armLeftPivot.rotation.x = swing;
      this.armRightPivot.rotation.x = -swing * 0.6;
      this.podWarmLight.intensity = 28;
      (this.podWarmGlowMesh.material as THREE.MeshBasicMaterial).opacity = 0.24;
      facePlayer();
    } else {
      this.innerFigureGroup.position.y = 0;
      this.outerArmorGroup.position.y = 0;
      this.chestCrackMat.opacity = 0.9;
      this.headGroup.rotation.x = 0.05;
      if (puppetHoldActive) {
        this.armLeftPivot.rotation.x = -0.8;
        this.armRightPivot.rotation.x = -0.8;
      } else {
        const swing = isSwinging ? Math.sin(elapsed * 8.5) * 1.1 : Math.sin(elapsed * 2.2) * 0.18;
        this.armLeftPivot.rotation.x = swing;
        this.armRightPivot.rotation.x = -swing;
      }
      facePlayer();
    }
  }

  public setTouchArcState(active: boolean, memoryIndex: number, elapsed: number): void {
    this.touchArcGroup.visible = active;
    if (!active) return;
    this.touchArcGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.14;
    this.touchBeatGroups.forEach((g, idx) => {
      const focused = idx === memoryIndex - 1;
      const targetScale = focused ? 1.28 : 0.72;
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, targetScale, 0.08));
    });
  }

  public setAscentLights(progress: number): void {
    const litCount = Math.floor(progress * this.shaftLightMats.length);
    for (let i = 0; i < this.shaftLightMats.length; i++) {
      this.shaftLightMats[i].color.setHex(
        i <= litCount ? (progress > 0.65 ? 0xfef3c7 : 0xfbbf24) : 0x1e293b,
      );
    }
  }

  public updateEffects(
    dt: number,
    playerLocal: THREE.Vector3,
    playerGrounded: boolean,
    damageScale: number,
    onDamagePlayer: (amount: number, source: string) => void,
  ): void {
    // Bounce flash fade
    if (this.bounceFlashTimer > 0) {
      this.bounceFlashTimer = Math.max(0, this.bounceFlashTimer - dt);
      this.bounceFlashMat.opacity = (this.bounceFlashTimer / 0.28) * 0.7;
    } else {
      this.bounceFlashMat.opacity = 0;
    }

    // Shockwave pool
    const hcfg = BALANCE.vaultPartC.hollow;
    for (const s of this.shockwaves) {
      if (!s.active) continue;
      if (s.warning) {
        s.warnTimer -= dt;
        if (s.warnTimer <= 0) {
          s.warning = false;
          s.warnMesh.visible = false;
          s.waveMesh.visible = true;
          s.waveMesh.position.set(s.origin.x, hcfg.homePos.y + 0.35, s.origin.z);
        }
      } else {
        s.radius += hcfg.shockwaveSpeed * dt;
        s.waveMesh.scale.setScalar(s.radius);
        if (!s.hitPlayer && playerGrounded && playerLocal.y < hcfg.homePos.y + 1.35) {
          const dist = Math.hypot(playerLocal.x - s.origin.x, playerLocal.z - s.origin.z);
          if (Math.abs(dist - s.radius) < hcfg.shockwaveHitThickness) {
            s.hitPlayer = true;
            onDamagePlayer(Math.round(hcfg.baseSlamDamage * damageScale), 'hollow_shockwave');
          }
        }
        if (s.radius >= hcfg.shockwaveMaxRadius) {
          s.active = false;
          s.waveMesh.visible = false;
        }
      }
    }

    // Debris InstancedMesh pool
    let debDirty = false;
    for (let i = 0; i < this.debrisSlots.length; i++) {
      const d = this.debrisSlots[i];
      if (!d.active) continue;
      debDirty = true;
      d.life -= dt;
      d.pos.addScaledVector(d.vel, dt);
      d.rot.x += d.rotVel.x * dt;
      d.rot.y += d.rotVel.y * dt;
      if (!d.caughtSafe && d.pos.distanceTo(playerLocal) < 1.55) {
        d.active = false;
        onDamagePlayer(Math.round(hcfg.baseDebrisDamage * damageScale), 'hollow_debris');
      }
      if (d.life <= 0) {
        d.active = false;
      }
      if (d.active) {
        this.dummy.position.copy(d.pos);
        this.dummy.rotation.copy(d.rot);
        this.dummy.scale.setScalar(1);
      } else {
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.001);
      }
      this.dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }
    if (debDirty) this.debrisInst.instanceMatrix.needsUpdate = true;

    // Ash / Warm ember InstancedMesh pool
    let ashDirty = false;
    let ashColorDirty = false;
    for (let i = 0; i < this.ashSlots.length; i++) {
      const a = this.ashSlots[i];
      if (!a.active) continue;
      ashDirty = true;
      a.life -= dt;
      a.pos.addScaledVector(a.vel, dt);
      if (a.life <= 0) {
        a.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.001);
      } else {
        const frac = a.life / a.maxLife;
        this.dummy.position.copy(a.pos);
        this.dummy.rotation.set(a.life * 2, a.life * 1.4, 0);
        this.dummy.scale.setScalar(a.scale * frac);
        this.tempColor.setHex(a.warm ? 0xfbbf24 : 0x94a3b8);
        this.ashInst.setColorAt(i, this.tempColor);
        ashColorDirty = true;
      }
      this.dummy.updateMatrix();
      this.ashInst.setMatrixAt(i, this.dummy.matrix);
    }
    if (ashDirty) this.ashInst.instanceMatrix.needsUpdate = true;
    if (ashColorDirty && this.ashInst.instanceColor) this.ashInst.instanceColor.needsUpdate = true;
  }

  public clearActiveProjectiles(): void {
    for (const s of this.shockwaves) {
      s.active = false;
      s.warnMesh.visible = false;
      s.waveMesh.visible = false;
    }
    for (let i = 0; i < this.debrisSlots.length; i++) {
      this.debrisSlots[i].active = false;
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
    this.root.removeFromParent();
  }
}

/**
 * Lightweight composite silhouette figure of MARK standing at the far edge of the
 * Campus Annex Roof with a torn cape whipping in the rain wind (end of Mission 7).
 */
export function buildRooftopMarkFigure(): {
  group: THREE.Group;
  capePivot: THREE.Group;
  dispose: () => void;
} {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const tm = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  const group = new THREE.Group();
  const suitMat = tm(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 }));
  const trimMat = tm(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.3 }));
  const capeMat = tm(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9, side: THREE.DoubleSide }));

  const legL = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 0.95, 0.24)), suitMat);
  legL.position.set(-0.16, 0.48, 0);
  const legR = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 0.95, 0.24)), suitMat);
  legR.position.set(0.16, 0.48, 0);
  const torso = new THREE.Mesh(tg(new THREE.BoxGeometry(0.66, 0.85, 0.36)), suitMat);
  torso.position.set(0, 1.38, 0);
  const collar = new THREE.Mesh(tg(new THREE.BoxGeometry(0.7, 0.12, 0.38)), trimMat);
  collar.position.set(0, 1.78, 0);
  const head = new THREE.Mesh(tg(new THREE.SphereGeometry(0.2, 12, 12)), suitMat);
  head.position.set(0, 2.02, 0);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.74, 0.2);
  const capeMain = new THREE.Mesh(tg(new THREE.PlaneGeometry(0.84, 1.55, 2, 4)), capeMat);
  capeMain.position.set(0, -0.78, 0.08);
  capePivot.add(capeMain);

  group.add(legL, legR, torso, collar, head, capePivot);
  return {
    group,
    capePivot,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      group.removeFromParent();
    },
  };
}
