import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { DynamicObjectManager } from './DynamicObjectManager';
import { buildCompositeVehicleMesh, VehicleModelKind } from './VehicleModels';

export interface PropBuilderContext {
  materials: MaterialLibrary;
  collision: CollisionWorld;
  dynamicObjects?: DynamicObjectManager;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
}

export function createStreetlight(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const basePlinth = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.55, 10)),
    ctx.materials.darkSteel,
  );
  basePlinth.position.y = 0.275;
  group.add(basePlinth);

  const collar = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 10)),
    ctx.materials.brushedAluminum,
  );
  collar.position.y = 0.6;
  group.add(collar);

  const pole = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.065, 0.11, 5.1, 10)),
    ctx.materials.darkSteel,
  );
  pole.position.y = 3.1;
  group.add(pole);

  const cyberRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.14, 10)),
    ctx.materials.neonCyan,
  );
  cyberRing.position.y = 5.16;
  group.add(cyberRing);

  const arm = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.09, 0.09, 1.5)),
    ctx.materials.darkSteel,
  );
  arm.position.set(0, 5.55, 0.72);
  arm.rotation.x = -0.06;
  group.add(arm);

  const hood = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.38, 0.11, 0.62)),
    ctx.materials.scifiNavyPanel,
  );
  hood.position.set(0, 5.56, 1.38);
  group.add(hood);

  const lampMat = ctx.trackMat(ctx.materials.warmEmissiveLamp.clone());
  lampMat.userData.isStreetLamp = true;
  ctx.materials.registerStreetLampMaterial(lampMat);
  const bulb = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.26, 0.04, 0.44)),
    lampMat,
  );
  bulb.position.set(0, 5.49, 1.38);
  group.add(bulb);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.46, 5.6, 0.46, {
    blockCamera: false,
    tag: 'streetlight',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Streetlight Pole',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.5,
      height: 5.6,
      depth: 0.5,
      weight: 2.3,
      weightLabel: 'Medium',
      liftCost: 19,
      holdCostPerSec: 5.0,
      conductive: true,
      emissiveMat: lampMat,
      chainRadiusBonus: 2.4,
      destruction: {
        flammability: 'metal',
        breakHealth: 30,
        debrisColor: 0x475569,
        toppleOnBreak: true,
      },
    });
  }

  return group;
}

export function createTrafficSignal(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const base = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.55, 10)),
    ctx.materials.darkSteel,
  );
  base.position.y = 0.275;
  group.add(base);

  const mast = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 5.8, 10)),
    ctx.materials.darkSteel,
  );
  mast.position.y = 3.15;
  group.add(mast);

  // Pedestrian crosswalk signal box on mast
  const pedBox = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.26, 0.34, 0.24)),
    ctx.materials.scifiNavyPanel,
  );
  pedBox.position.set(0, 2.55, 0.22);
  group.add(pedBox);
  const pedFace = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(0.18, 0.24)),
    ctx.materials.neonCyan,
  );
  pedFace.position.set(0, 2.55, 0.345);
  group.add(pedFace);

  const cantilever = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 8)),
    ctx.materials.darkSteel,
  );
  cantilever.rotation.x = Math.PI / 2;
  cantilever.position.set(0, 5.8, 2.25);
  group.add(cantilever);

  // Street name sign blade mounted on cantilever
  const signBlade = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.55, 0.34, 0.06)),
    ctx.materials.streetSignMat,
  );
  signBlade.position.set(0, 5.8, 1.45);
  group.add(signBlade);

  // 3-Aspect Signal Head (Red / Amber / Green) with visors
  const housing = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.4, 1.28, 0.36)),
    ctx.materials.darkSteel,
  );
  housing.position.set(0, 5.5, 3.6);
  group.add(housing);

  const redMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a1010,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
    }),
  );
  const amberMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a2a08,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
    }),
  );
  const greenMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x103a1e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.25,
    }),
  );

  const lensGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 10));
  const visorGeo = ctx.trackGeo(
    new THREE.CylinderGeometry(0.115, 0.115, 0.14, 10, 1, true, 0, Math.PI),
  );
  const aspects: [number, THREE.MeshStandardMaterial][] = [
    [5.88, redMat],
    [5.5, amberMat],
    [5.12, greenMat],
  ];
  for (const [ly, mat] of aspects) {
    const lens = new THREE.Mesh(lensGeo, mat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, ly, 3.78);
    const visor = new THREE.Mesh(visorGeo, ctx.materials.darkSteel);
    visor.rotation.x = Math.PI / 2;
    visor.rotation.z = -Math.PI / 2;
    visor.position.set(0, ly + 0.02, 3.84);
    group.add(lens, visor);
  }

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.5, 5.9, 0.5, {
    blockCamera: false,
    tag: 'traffic-signal',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Traffic Signal Mast',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.56,
      height: 5.9,
      depth: 0.56,
      weight: 3.1,
      weightLabel: 'Heavy',
      liftCost: 26,
      holdCostPerSec: 6.8,
      conductive: true,
      emissiveMat: greenMat,
      chainRadiusBonus: 2.8,
    });
  }

  group.userData.signalMats = {
    redMat,
    amberMat,
    greenMat,
  };

  return group;
}

export function createStreetTree(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  scale: number,
  rotY: number,
  idPrefix: string,
  withPlanterCurb = true,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  if (withPlanterCurb) {
    const planterRim = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(2.15, 0.24, 2.15)),
      ctx.materials.curb,
    );
    planterRim.position.y = 0.12;
    planterRim.receiveShadow = true;
    group.add(planterRim);

    const soilBed = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.78, 0.26, 1.78)),
      ctx.materials.soil,
    );
    soilBed.position.y = 0.13;
    soilBed.receiveShadow = true;
    group.add(soilBed);

    // Base border shrubs inside planter
    const shrubGeo = ctx.trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
    for (const [sx, sz] of [
      [-0.58, 0.56],
      [0.6, -0.52],
    ]) {
      const shrub = new THREE.Mesh(shrubGeo, ctx.materials.foliageMid);
      shrub.position.set(sx, 0.36, sz);
      shrub.scale.set(1.1, 0.75, 1.1);
      group.add(shrub);
    }

    ctx.collision.addCenteredBox(`${idPrefix}-curb`, x, y, z, 2.15, 0.24, 2.15, {
      blockCamera: false,
      tag: 'planter',
    });
  } else {
    const shadow = new THREE.Mesh(
      ctx.trackGeo(new THREE.PlaneGeometry(3.4 * scale, 3.4 * scale)),
      ctx.materials.contactShadowMat,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);
  }

  const treeRig = new THREE.Group();
  treeRig.scale.setScalar(scale);
  group.add(treeRig);

  // Flared root collar + tapered bark trunk
  const rootFlare = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.55, 8)),
    ctx.materials.bark,
  );
  rootFlare.position.y = 0.32;
  treeRig.add(rootFlare);

  const trunk = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 2.65, 8)),
    ctx.materials.bark,
  );
  trunk.position.y = 1.45;
  trunk.castShadow = false;
  trunk.receiveShadow = true;
  treeRig.add(trunk);

  const branch1 = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 1.3, 6)),
    ctx.materials.bark,
  );
  branch1.position.set(0.36, 2.45, 0.18);
  branch1.rotation.z = -0.58;
  branch1.rotation.x = 0.22;
  treeRig.add(branch1);

  const branch2 = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 1.2, 6)),
    ctx.materials.bark,
  );
  branch2.position.set(-0.34, 2.35, -0.22);
  branch2.rotation.z = 0.56;
  branch2.rotation.x = -0.24;
  treeRig.add(branch2);

  const branch3 = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.05, 0.09, 1.1, 6)),
    ctx.materials.bark,
  );
  branch3.position.set(-0.08, 2.55, 0.38);
  branch3.rotation.x = 0.62;
  treeRig.add(branch3);

  // 6-cluster multi-shade organic foliage crown
  const clusters: [number, number, number, number, THREE.Material][] = [
    [0, 3.65, 0, 1.3, ctx.materials.foliageDeep],
    [0.32, 4.45, 0.14, 0.96, ctx.materials.foliageLight],
    [-0.72, 3.35, -0.32, 0.92, ctx.materials.foliageMid],
    [0.74, 3.45, 0.35, 0.88, ctx.materials.foliageMid],
    [-0.2, 3.9, 0.68, 0.84, ctx.materials.foliageLight],
    [0.24, 3.3, -0.68, 0.86, ctx.materials.foliageDeep],
  ];
  for (const [cx, cy, cz, r, mat] of clusters) {
    const lobe = new THREE.Mesh(
      ctx.trackGeo(new THREE.DodecahedronGeometry(r, 1)),
      mat,
    );
    lobe.position.set(cx, cy, cz);
    lobe.castShadow = false;
    lobe.receiveShadow = true;
    treeRig.add(lobe);
  }

  ctx.collision.addCenteredBox(
    `${idPrefix}-trunk`,
    x,
    y,
    z,
    0.58 * scale,
    3.2 * scale,
    0.58 * scale,
    { blockCamera: false, tag: 'tree' },
  );

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'City Tree',
      mesh: group,
      colliderIds: [`${idPrefix}-trunk`],
      width: 1.4 * scale,
      height: 4.8 * scale,
      depth: 1.4 * scale,
      weight: 4.5,
      weightLabel: 'Heavy',
      liftCost: 34,
      holdCostPerSec: 8.5,
      destruction: {
        flammability: 'foliage',
        burnHealth: 36,
        breakHealth: 62,
        debrisColor: 0x3f2e21,
        collapseOnBurnOut: true,
        toppleOnBreak: true,
      },
    });
  }

  return group;
}

export function createParkBench(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const shadow = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(2.1, 0.85)),
    ctx.materials.contactShadowMat,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);

  // Slatted seat planks
  const plankGeo = ctx.trackGeo(new THREE.BoxGeometry(1.85, 0.055, 0.14));
  for (const sz of [-0.16, 0, 0.16]) {
    const plank = new THREE.Mesh(plankGeo, ctx.materials.woodBench);
    plank.position.set(0, 0.45, sz);
    plank.receiveShadow = true;
    group.add(plank);
  }

  // Slatted backrest planks
  for (const by of [0.65, 0.82]) {
    const back = new THREE.Mesh(plankGeo, ctx.materials.woodBench);
    back.position.set(0, by, -0.24);
    back.rotation.x = -0.18;
    group.add(back);
  }

  // Cast-iron legs, armrests & futuristic under-seat LED light strip
  const legGeo = ctx.trackGeo(new THREE.BoxGeometry(0.08, 0.46, 0.5));
  const armGeo = ctx.trackGeo(new THREE.BoxGeometry(0.08, 0.06, 0.46));
  const armPostGeo = ctx.trackGeo(new THREE.BoxGeometry(0.07, 0.22, 0.07));
  for (const lx of [-0.76, 0.76]) {
    const leg = new THREE.Mesh(legGeo, ctx.materials.darkSteel);
    leg.position.set(lx, 0.23, 0);
    const arm = new THREE.Mesh(armGeo, ctx.materials.brushedAluminum);
    arm.position.set(lx, 0.64, -0.02);
    const armPost = new THREE.Mesh(armPostGeo, ctx.materials.darkSteel);
    armPost.position.set(lx, 0.54, 0.18);
    group.add(leg, arm, armPost);
  }
  const ledStrip = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.52, 0.04, 0.08)),
    ctx.materials.neonCyan,
  );
  ledStrip.position.set(0, 0.38, 0.18);
  group.add(ledStrip);

  const isRotated = Math.abs(Math.sin(rotY)) > 0.7;
  const w = isRotated ? 0.6 : 1.9;
  const d = isRotated ? 1.9 : 0.6;
  ctx.collision.addCenteredBox(idPrefix, x, y, z, w, 0.52, d, {
    blockCamera: false,
    tag: 'bench',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Park Bench',
      mesh: group,
      colliderIds: [idPrefix],
      width: 1.9,
      height: 0.88,
      depth: 0.6,
      weight: 2.1,
      weightLabel: 'Medium',
      liftCost: 17,
      holdCostPerSec: 4.5,
      conductive: true,
      destruction: {
        flammability: 'wood',
        burnHealth: 32,
        breakHealth: 28,
        debrisColor: 0x92400e,
      },
    });
  }

  return group;
}

export function createFireHydrant(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const base = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.17, 0.21, 0.14, 10)),
    ctx.materials.hydrantRed,
  );
  base.position.y = 0.07;
  group.add(base);

  const body = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.13, 0.14, 0.54, 10)),
    ctx.materials.hydrantRed,
  );
  body.position.y = 0.41;
  group.add(body);

  const cap = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(0.135, 10, 8)),
    ctx.materials.brushedAluminum,
  );
  cap.position.y = 0.7;
  group.add(cap);

  const nozzle = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8)),
    ctx.materials.brushedAluminum,
  );
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.y = 0.49;
  group.add(nozzle);

  const frontNozzle = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 8)),
    ctx.materials.brushedAluminum,
  );
  frontNozzle.rotation.x = Math.PI / 2;
  frontNozzle.position.set(0, 0.45, 0.14);
  group.add(frontNozzle);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.4, 0.82, 0.4, {
    blockCamera: false,
    tag: 'hydrant',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Fire Hydrant',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.42,
      height: 0.84,
      depth: 0.42,
      weight: 1.5,
      weightLabel: 'Medium',
      liftCost: 14,
      holdCostPerSec: 3.6,
      conductive: true,
      chainRadiusBonus: 3.5,
      destruction: {
        flammability: 'metal',
        breakHealth: 45,
        debrisColor: 0xdc2626,
      },
    });
  }

  return group;
}

export function createBollard(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const basePlate = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 0.05, 10)),
    ctx.materials.darkSteel,
  );
  basePlate.position.y = 0.025;
  group.add(basePlate);

  const post = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.8, 10)),
    ctx.materials.darkSteel,
  );
  post.position.y = 0.42;
  group.add(post);

  const band = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.098, 0.098, 0.11, 10)),
    ctx.materials.neonCyan,
  );
  band.position.y = 0.68;
  group.add(band);

  const topDome = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(0.09, 10, 6)),
    ctx.materials.brushedAluminum,
  );
  topDome.position.y = 0.82;
  group.add(topDome);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.26, 0.85, 0.26, {
    blockCamera: false,
    tag: 'bollard',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Steel Bollard',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.28,
      height: 0.86,
      depth: 0.28,
      weight: 1.2,
      weightLabel: 'Light',
      liftCost: 11,
      holdCostPerSec: 3.0,
      conductive: true,
      chainRadiusBonus: 3.0,
    });
  }

  return group;
}

export function createBusShelter(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const postGeo = ctx.trackGeo(new THREE.BoxGeometry(0.1, 2.45, 0.1));
  for (const px of [-1.9, 0, 1.9]) {
    const post = new THREE.Mesh(postGeo, ctx.materials.darkSteel);
    post.position.set(px, 1.225, -0.7);
    group.add(post);
  }

  const backGlass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(3.7, 2.1, 0.05)),
    ctx.materials.glassStorefront,
  );
  backGlass.position.set(0, 1.25, -0.7);
  group.add(backGlass);

  // Side glass panel + illuminated transit route board
  const sideGlass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.05, 2.1, 1.35)),
    ctx.materials.glassStorefront,
  );
  sideGlass.position.set(-1.9, 1.25, -0.02);
  group.add(sideGlass);

  const mapBox = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.14, 1.85, 1.15)),
    ctx.materials.darkSteel,
  );
  mapBox.position.set(1.9, 1.25, -0.02);
  group.add(mapBox);

  const mapFace = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(1.05, 1.65)),
    ctx.materials.busMapMat,
  );
  mapFace.rotation.y = Math.PI / 2;
  mapFace.position.set(1.98, 1.25, -0.02);
  group.add(mapFace);

  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.3, 0.14, 1.95)),
    ctx.materials.scifiNavyPanel,
  );
  roof.position.set(0, 2.5, 0.05);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const roofStrip = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(3.7, 0.05, 0.12)),
    ctx.materials.neonCyan,
  );
  roofStrip.position.set(0, 2.42, 0.86);
  group.add(roofStrip);

  // Holographic floating transit display strip above canopy
  const holoHeader = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.6, 0.42, 0.04)),
    ctx.materials.holoBillboardMat,
  );
  holoHeader.position.set(0, 2.86, 0.78);
  group.add(holoHeader);

  const bench = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.6, 0.08, 0.46)),
    ctx.materials.woodBench,
  );
  bench.position.set(-0.3, 0.48, -0.32);
  group.add(bench);

  const benchLed = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.3, 0.04, 0.06)),
    ctx.materials.neonCyan,
  );
  benchLed.position.set(-0.3, 0.41, -0.14);
  group.add(benchLed);

  const pylon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.45, 2.35, 0.12)),
    ctx.materials.neonCyan,
  );
  pylon.position.set(2.35, 1.175, -0.5);
  group.add(pylon);

  const isRotated = Math.abs(Math.sin(rotY)) > 0.7;
  const w = isRotated ? 1.6 : 4.4;
  const d = isRotated ? 4.4 : 1.6;
  ctx.collision.addCenteredBox(idPrefix, x, y, z, w, 2.55, d, {
    blockCamera: true,
    tag: 'bus-shelter',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerElectricalTarget({
      id: `elec-${idPrefix}`,
      name: 'Bus Shelter',
      hitRadius: 2.2,
      chainRadiusBonus: 4.5,
      getWorldCenter: (out) => out.set(x, y + 1.35, z),
    });
  }

  return group;
}

export function createParkedCar(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  bodyColorHex: number,
  idPrefix: string,
  kind: VehicleModelKind = 'sedan',
): THREE.Group {
  // deterministic hash so parked neighbors never repeat identical paint/variant combos
  const seed = Math.abs(Math.round(x * 13.7 + z * 29.3 + rotY * 11));
  const built = buildCompositeVehicleMesh({
    kind,
    colorHex: bodyColorHex,
    materials: ctx.materials,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
    variantIndex: seed % 4,
    paintIndex: seed % 8,
  });
  built.group.position.set(x, y, z);
  built.group.rotation.y = rotY;
  // Slightly dimmer taillights when parked
  built.taillightMat.emissiveIntensity = 0.22;

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const effW = built.width * cos + built.length * sin;
  const effD = built.width * sin + built.length * cos;
  const lowerH = Math.min(0.95, built.height * 0.62);
  const upperH = Math.max(0.45, built.height - lowerH);

  ctx.collision.addCenteredBox(`${idPrefix}-body`, x, y, z, effW, lowerH, effD, {
    blockCamera: false,
    tag: 'vehicle',
  });
  ctx.collision.addCenteredBox(
    `${idPrefix}-cabin`,
    x,
    y + lowerH,
    z,
    effW * 0.76,
    upperH,
    effD * 0.76,
    { blockCamera: false, tag: 'vehicle-roof' },
  );

  if (ctx.dynamicObjects) {
    const isHeavyCoach = kind === 'bus' || kind === 'truck';
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: `Parked ${built.label}`,
      mesh: built.group,
      colliderIds: [`${idPrefix}-body`, `${idPrefix}-cabin`],
      width: built.width,
      height: built.height,
      depth: built.length,
      weight: isHeavyCoach ? 7.0 : 4.4,
      weightLabel: 'Heavy',
      liftCost: isHeavyCoach ? 40 : 32,
      holdCostPerSec: isHeavyCoach ? 10.5 : 8.5,
      conductive: true,
      chainRadiusBonus: 4.5,
      vehicleInfo: {
        kind,
        label: built.label,
        colorHex: built.colorHex,
        wheelRadius: built.wheelRadius,
        width: built.width,
        height: built.height,
        length: built.length,
        wheels: built.wheels,
        headlightMat: built.headlightMat,
        taillightMat: built.taillightMat,
      },
      destruction: {
        flammability: 'vehicle',
        burnHealth: 44,
        breakHealth: 78,
        debrisColor: 0x334155,
        explosive: { size: 'medium' },
      },
    });
  }

  return built.group;
}

export function createCrate(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const box = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w, h, d)),
    ctx.materials.woodBench,
  );
  box.position.y = h / 2;
  box.receiveShadow = true;
  group.add(box);

  // Corner steel brackets & top rim
  const frame = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.05, 0.09, d + 0.05)),
    ctx.materials.darkSteel,
  );
  frame.position.y = h - 0.045;
  const bottomRim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.05, 0.08, d + 0.05)),
    ctx.materials.darkSteel,
  );
  bottomRim.position.y = 0.04;
  group.add(frame, bottomRim);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, w, h, d, {
    blockCamera: false,
    tag: 'crate',
  });

  if (ctx.dynamicObjects) {
    const volume = w * h * d;
    const isMedium = volume > 2.8;
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: isMedium ? 'Heavy Crate' : 'Supply Crate',
      mesh: group,
      colliderIds: [idPrefix],
      width: w,
      height: h,
      depth: d,
      weight: isMedium ? 2.0 : 1.1,
      weightLabel: isMedium ? 'Medium' : 'Light',
      liftCost: isMedium ? 16 : 9,
      holdCostPerSec: isMedium ? 4.5 : 2.8,
      conductive: true,
      destruction: {
        flammability: 'wood',
        burnHealth: 26,
        breakHealth: 24,
        debrisColor: 0x92400e,
      },
    });
  }

  return group;
}

export function createBarrel(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  colorHex: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const isFuelDrum =
    colorHex === 0xb91c1c || colorHex === 0x991b1b || colorHex === 0xd97706;

  const drumMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.4,
      metalness: 0.65,
    }),
  );

  const body = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 1.02, 14)),
    drumMat,
  );
  body.position.y = 0.51;
  body.receiveShadow = true;
  group.add(body);

  if (isFuelDrum) {
    const warnBand = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(0.366, 0.366, 0.16, 14)),
      ctx.materials.beaconAmber,
    );
    warnBand.position.y = 0.67;
    group.add(warnBand);
  }

  const rimGeo = ctx.trackGeo(new THREE.TorusGeometry(0.365, 0.025, 6, 16));
  for (const ry of [0.22, 0.51, 0.84]) {
    const rim = new THREE.Mesh(rimGeo, ctx.materials.darkSteel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = ry;
    group.add(rim);
  }

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.76, 1.02, 0.76, {
    blockCamera: false,
    tag: 'barrel',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: isFuelDrum ? 'Fuel Barrel' : 'Metal Barrel',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.76,
      height: 1.02,
      depth: 0.76,
      weight: 1.0,
      weightLabel: 'Light',
      liftCost: 8,
      holdCostPerSec: 2.5,
      conductive: true,
      destruction: isFuelDrum
        ? {
            flammability: 'explosive',
            burnHealth: 18,
            breakHealth: 16,
            debrisColor: colorHex,
            explosive: { size: 'medium' },
          }
        : {
            flammability: 'metal',
            burnHealth: 65,
            breakHealth: 36,
            debrisColor: colorHex,
          },
    });
  }

  return group;
}

export function createPowerTransformer(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const plinth = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.7, 0.22, 1.3)),
    ctx.materials.concreteMid,
  );
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  group.add(plinth);

  const cabinet = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.45, 1.55, 1.05)),
    ctx.materials.scifiNavyPanel,
  );
  cabinet.position.y = 0.22 + 0.775;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Cooling fins
  const finGeo = ctx.trackGeo(new THREE.BoxGeometry(0.06, 1.15, 1.12));
  for (const fx of [-0.52, -0.26, 0, 0.26, 0.52]) {
    const fin = new THREE.Mesh(finGeo, ctx.materials.darkSteel);
    fin.position.set(fx, 1.0, 0);
    group.add(fin);
  }

  // Top porcelain high-voltage bushings
  const bushGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.34, 8));
  for (const bx of [-0.36, 0, 0.36]) {
    const bush = new THREE.Mesh(bushGeo, ctx.materials.brushedAluminum);
    bush.position.set(bx, 1.94, 0);
    group.add(bush);
  }

  const indicatorMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );
  const indicator = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.88, 0.16, 0.06)),
    indicatorMat,
  );
  indicator.position.set(0, 1.42, 0.54);
  group.add(indicator);

  const warnStripe = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.48, 0.09, 1.08)),
    ctx.materials.neonOrange,
  );
  warnStripe.position.y = 0.34;
  group.add(warnStripe);

  const isRotated = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRotated ? 1.3 : 1.7,
    1.85,
    isRotated ? 1.7 : 1.3,
    { blockCamera: true, tag: 'transformer' },
  );

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Power Transformer',
      mesh: group,
      colliderIds: [idPrefix],
      width: 1.7,
      height: 1.95,
      depth: 1.3,
      weight: 3.8,
      weightLabel: 'Heavy',
      liftCost: 30,
      holdCostPerSec: 8.0,
      conductive: true,
      emissiveMat: indicatorMat,
      chainRadiusBonus: 7.0,
      destruction: {
        flammability: 'metal',
        burnHealth: 62,
        breakHealth: 52,
        debrisColor: 0x334155,
        explosive: { size: 'medium' },
      },
    });
  }

  return group;
}

export function createRoadSign(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  signKind: 'stop' | 'speed' | 'ped',
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const post = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 2.6, 8)),
    ctx.materials.brushedAluminum,
  );
  post.position.y = 1.3;
  group.add(post);

  const plateMat =
    signKind === 'stop'
      ? ctx.materials.stopSignMat
      : signKind === 'speed'
        ? ctx.materials.speedSignMat
        : ctx.materials.pedSignMat;
  const plateBack = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.68, 0.74, 0.03)),
    ctx.materials.brushedAluminum,
  );
  plateBack.position.set(0, 2.25, 0);
  group.add(plateBack);

  const face = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(0.66, 0.72)),
    plateMat,
  );
  face.position.set(0, 2.25, 0.02);
  group.add(face);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.24, 2.6, 0.24, {
    blockCamera: false,
    tag: 'sign',
  });

  if (ctx.dynamicObjects) {
    const label =
      signKind === 'stop'
        ? 'Stop Sign'
        : signKind === 'speed'
          ? 'Speed Limit Sign'
          : 'Crosswalk Sign';
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: label,
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.45,
      height: 2.6,
      depth: 0.45,
      weight: 0.85,
      weightLabel: 'Light',
      liftCost: 8,
      holdCostPerSec: 2.2,
      conductive: true,
      destruction: {
        flammability: 'metal',
        breakHealth: 24,
        debrisColor: 0x94a3b8,
        toppleOnBreak: true,
      },
    });
  }

  return group;
}

export function createTrashBin(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const drum = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.28, 0.26, 0.85, 12)),
    ctx.materials.scifiNavyPanel,
  );
  drum.position.y = 0.425;
  drum.receiveShadow = true;
  group.add(drum);

  const recycleRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.292, 0.292, 0.06, 12)),
    ctx.materials.neonLime,
  );
  recycleRing.position.y = 0.79;
  group.add(recycleRing);

  const hood = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.2, 0.3, 0.24, 12)),
    ctx.materials.brushedAluminum,
  );
  hood.position.y = 0.96;
  group.add(hood);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.6, 1.08, 0.6, {
    blockCamera: false,
    tag: 'prop',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'City Trash Bin',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.6,
      height: 1.08,
      depth: 0.6,
      weight: 0.95,
      weightLabel: 'Light',
      liftCost: 8,
      holdCostPerSec: 2.4,
      conductive: true,
      destruction: {
        flammability: 'metal',
        burnHealth: 42,
        breakHealth: 26,
        debrisColor: 0x263238,
      },
    });
  }

  return group;
}

export function createCafeTableSet(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  umbrellaColor: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const shadow = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(2.2, 2.2)),
    ctx.materials.contactShadowMat,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const ped = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.05, 0.24, 0.74, 10)),
    ctx.materials.darkSteel,
  );
  ped.position.y = 0.37;
  group.add(ped);

  const top = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 14)),
    ctx.materials.woodBench,
  );
  top.position.y = 0.76;
  top.receiveShadow = true;
  group.add(top);

  const umbPole = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 8)),
    ctx.materials.brushedAluminum,
  );
  umbPole.position.y = 1.25;
  group.add(umbPole);

  const canopyMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: umbrellaColor,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const umbrella = new THREE.Mesh(
    ctx.trackGeo(new THREE.ConeGeometry(1.18, 0.45, 8)),
    canopyMat,
  );
  umbrella.position.y = 2.38;
  group.add(umbrella);

  // Two side bistro chairs
  const chairSeatGeo = ctx.trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.42));
  const chairLegGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6));
  for (const sx of [-0.74, 0.74]) {
    const seat = new THREE.Mesh(chairSeatGeo, ctx.materials.darkSteel);
    seat.position.set(sx, 0.44, 0);
    const leg = new THREE.Mesh(chairLegGeo, ctx.materials.darkSteel);
    leg.position.set(sx, 0.22, 0);
    group.add(seat, leg);
  }

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 1.8, 0.9, 1.1, {
    blockCamera: false,
    tag: 'furniture',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Café Patio Table',
      mesh: group,
      colliderIds: [idPrefix],
      width: 1.8,
      height: 2.45,
      depth: 1.1,
      weight: 1.35,
      weightLabel: 'Light',
      liftCost: 12,
      holdCostPerSec: 3.2,
      conductive: true,
      destruction: {
        flammability: 'wood',
        burnHealth: 24,
        breakHealth: 22,
        debrisColor: 0x92400e,
      },
    });
  }

  return group;
}

export function createJerseyBarrier(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const base = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.4, 0.35, 0.68)),
    ctx.materials.concreteMid,
  );
  base.position.y = 0.175;
  base.receiveShadow = true;
  group.add(base);

  const upper = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.4, 0.65, 0.38)),
    ctx.materials.concreteLight,
  );
  upper.position.y = 0.675;
  upper.receiveShadow = true;
  group.add(upper);

  const reflector = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.4)),
    ctx.materials.beaconAmber,
  );
  reflector.position.y = 0.88;
  group.add(reflector);

  const isRot = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRot ? 0.7 : 2.4,
    1.0,
    isRot ? 2.4 : 0.7,
    { blockCamera: false, tag: 'barrier' },
  );

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Concrete Road Barrier',
      mesh: group,
      colliderIds: [idPrefix],
      width: 2.4,
      height: 1.0,
      depth: 0.7,
      weight: 3.6,
      weightLabel: 'Heavy',
      liftCost: 27,
      holdCostPerSec: 6.5,
    });
  }

  return group;
}

export function createTrafficCone(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const coneMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.45,
      metalness: 0.06,
    }),
  );

  const base = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.42)),
    ctx.materials.darkSteel,
  );
  base.position.y = 0.025;
  group.add(base);

  const cone = new THREE.Mesh(
    ctx.trackGeo(new THREE.ConeGeometry(0.16, 0.68, 12)),
    coneMat,
  );
  cone.position.y = 0.39;
  group.add(cone);

  const stripe = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.095, 0.125, 0.14, 12)),
    ctx.materials.roadMarkingWhite,
  );
  stripe.position.y = 0.44;
  group.add(stripe);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.42, 0.74, 0.42, {
    blockCamera: false,
    tag: 'cone',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Traffic Cone',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.42,
      height: 0.74,
      depth: 0.42,
      weight: 0.5,
      weightLabel: 'Light',
      liftCost: 5,
      holdCostPerSec: 1.5,
    });
  }

  return group;
}

export function createDumpster(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const greenSteel = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e4d3b,
      roughness: 0.52,
      metalness: 0.58,
    }),
  );

  const body = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.1, 1.25, 1.35)),
    greenSteel,
  );
  body.position.y = 0.68;
  body.receiveShadow = true;
  group.add(body);

  const lid = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.05, 0.12, 1.3)),
    ctx.materials.darkSteel,
  );
  lid.position.y = 1.34;
  lid.rotation.x = 0.08;
  group.add(lid);

  const isRot = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRot ? 1.4 : 2.15,
    1.4,
    isRot ? 2.15 : 1.4,
    { blockCamera: true, tag: 'dumpster' },
  );

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Steel Dumpster',
      mesh: group,
      colliderIds: [idPrefix],
      width: 2.15,
      height: 1.4,
      depth: 1.4,
      weight: 4.1,
      weightLabel: 'Heavy',
      liftCost: 31,
      holdCostPerSec: 8.2,
      conductive: true,
      destruction: {
        flammability: 'metal',
        burnHealth: 68,
        breakHealth: 70,
        debrisColor: 0x1e4d3b,
      },
    });
  }

  return group;
}

export function createBoulder(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  radius: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const rock = new THREE.Mesh(
    ctx.trackGeo(new THREE.DodecahedronGeometry(radius, 0)),
    ctx.materials.concreteMid,
  );
  rock.position.y = radius * 0.78;
  rock.scale.set(1.12, 0.86, 0.96);
  rock.receiveShadow = true;
  group.add(rock);

  const diam = radius * 2.0;
  ctx.collision.addCenteredBox(idPrefix, x, y, z, diam, radius * 1.7, diam, {
    blockCamera: false,
    tag: 'boulder',
  });

  if (ctx.dynamicObjects) {
    const isHeavy = radius >= 1.1;
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: isHeavy ? 'Granite Boulder' : 'Field Rock',
      mesh: group,
      colliderIds: [idPrefix],
      width: diam,
      height: radius * 1.7,
      depth: diam,
      weight: isHeavy ? 2.9 : 1.6,
      weightLabel: isHeavy ? 'Heavy' : 'Medium',
      liftCost: isHeavy ? 24 : 14,
      holdCostPerSec: isHeavy ? 6.0 : 3.8,
    });
  }

  return group;
}

export function createPicnicTable(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const top = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.0, 0.1, 0.95)),
    ctx.materials.woodBench,
  );
  top.position.y = 0.76;
  top.receiveShadow = true;
  group.add(top);

  const seatGeo = ctx.trackGeo(new THREE.BoxGeometry(2.0, 0.08, 0.34));
  for (const sz of [-0.68, 0.68]) {
    const seat = new THREE.Mesh(seatGeo, ctx.materials.woodBench);
    seat.position.set(0, 0.44, sz);
    group.add(seat);
  }

  const legGeo = ctx.trackGeo(new THREE.BoxGeometry(0.1, 0.75, 1.48));
  for (const lx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(legGeo, ctx.materials.darkSteel);
    leg.position.set(lx, 0.38, 0);
    group.add(leg);
  }

  const isRot = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRot ? 1.7 : 2.05,
    0.85,
    isRot ? 2.05 : 1.7,
    { blockCamera: false, tag: 'furniture' },
  );

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Timber Picnic Table',
      mesh: group,
      colliderIds: [idPrefix],
      width: 2.05,
      height: 0.85,
      depth: 1.7,
      weight: 1.5,
      weightLabel: 'Light',
      liftCost: 13,
      holdCostPerSec: 3.4,
      destruction: {
        flammability: 'wood',
        burnHealth: 30,
        breakHealth: 28,
        debrisColor: 0x92400e,
      },
    });
  }

  return group;
}

export function createBillboard(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  panelHex: number,
  accentHex: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const postGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 6.2, 8));
  for (const px of [-2.4, 2.4]) {
    const post = new THREE.Mesh(postGeo, ctx.materials.darkSteel);
    post.position.set(px, 3.1, 0);
    post.castShadow = false;
    group.add(post);
  }

  const frame = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(8.2, 3.8, 0.36)),
    ctx.materials.scifiNavyPanel,
  );
  frame.position.set(0, 6.8, 0);
  frame.castShadow = true;
  group.add(frame);

  const faceMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: panelHex,
      roughness: 0.28,
      metalness: 0.35,
    }),
  );
  const face = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(7.8, 3.4, 0.4)),
    faceMat,
  );
  face.position.set(0, 6.8, 0);
  group.add(face);

  const stripeMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    }),
  );
  const stripe = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(6.8, 0.75, 0.44)),
    stripeMat,
  );
  stripe.position.set(0, 7.2, 0);
  group.add(stripe);

  const topTrim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(8.26, 0.14, 0.42)),
    ctx.materials.neonCyan,
  );
  topTrim.position.set(0, 8.72, 0);
  group.add(topTrim);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 1.0, 6.0, 1.0, {
    blockCamera: false,
    tag: 'sign',
  });
  return group;
}

export interface InstancedTreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
}

/**
 * Renders an entire grove of deciduous, pine, or palm trees in just 2 InstancedMesh draw calls.
 */
export function createInstancedTrees(
  ctx: PropBuilderContext,
  kind: 'deciduous' | 'pine' | 'palm',
  placements: readonly InstancedTreePlacement[],
): THREE.Group {
  const group = new THREE.Group();
  if (placements.length === 0) return group;

  const trunkGeo =
    kind === 'palm'
      ? ctx.trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 6.2, 7))
      : kind === 'pine'
        ? ctx.trackGeo(new THREE.CylinderGeometry(0.18, 0.3, 3.6, 7))
        : ctx.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 2.8, 7));

  const crownGeo =
    kind === 'pine'
      ? ctx.trackGeo(new THREE.ConeGeometry(1.9, 5.4, 7))
      : kind === 'palm'
        ? ctx.trackGeo(new THREE.ConeGeometry(2.5, 1.25, 7))
        : ctx.trackGeo(new THREE.DodecahedronGeometry(1.75, 1));

  const trunkMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'palm' ? 0x7c5b3e : 0x5c3d28,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const crownMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'pine' ? 0x1e4d34 : kind === 'palm' ? 0x2f7d44 : 0x3b7a3e,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, placements.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, placements.length);
  trunks.castShadow = false;
  crowns.castShadow = false;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const trunkCenterY = kind === 'palm' ? 3.0 : kind === 'pine' ? 1.8 : 1.4;
  const crownCenterY = kind === 'palm' ? 6.0 : kind === 'pine' ? 4.8 : 3.6;

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y + trunkCenterY * p.scale, p.z);
    dummy.rotation.set(kind === 'palm' ? 0.06 : 0, p.rotY, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + crownCenterY * p.scale, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(
      p.scale,
      kind === 'palm' ? p.scale * 0.72 : p.scale,
      p.scale,
    );
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  }

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);
  return group;
}

/**
 * Renders shrubs, hedges, desert scrub, or wildflower clumps in 1 InstancedMesh draw call.
 */
export function createInstancedShrubs(
  ctx: PropBuilderContext,
  placements: readonly InstancedTreePlacement[],
  colorHex = 0x3d7337,
): THREE.InstancedMesh {
  const geo = ctx.trackGeo(new THREE.DodecahedronGeometry(0.75, 0));
  const mat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, placements.length));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y + 0.42 * p.scale, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(p.scale * 1.25, p.scale * 0.75, p.scale * 1.1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Renders decorative rock clusters & boulders across wilderness/beach/desert in 1 InstancedMesh.
 */
export function createInstancedRocks(
  ctx: PropBuilderContext,
  placements: readonly InstancedTreePlacement[],
  colorHex = 0x71717a,
): THREE.InstancedMesh {
  const geo = ctx.trackGeo(new THREE.DodecahedronGeometry(0.9, 0));
  const mat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, placements.length));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y + 0.42 * p.scale, p.z);
    dummy.rotation.set(0.2 * p.rotY, p.rotY, 0.1 * p.rotY);
    dummy.scale.set(p.scale * 1.25, p.scale * 0.75, p.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Renders wooden split-rail pasture fences or low picket yard fences in 2 InstancedMesh draw calls.
 */
export function createInstancedFences(
  ctx: PropBuilderContext,
  segments: readonly { x: number; y: number; z: number; rotY: number; len?: number }[],
  colorHex = 0x7c5b3e,
): THREE.Group {
  const group = new THREE.Group();
  if (segments.length === 0) return group;

  const mat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.88,
      metalness: 0.03,
    }),
  );
  const railGeo = ctx.trackGeo(new THREE.BoxGeometry(1, 0.1, 0.08));
  const postGeo = ctx.trackGeo(new THREE.BoxGeometry(0.14, 1.05, 0.14));

  const rails = new THREE.InstancedMesh(railGeo, mat, segments.length * 2);
  const posts = new THREE.InstancedMesh(postGeo, mat, segments.length * 2);
  rails.castShadow = false;
  posts.castShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const len = s.len ?? 4.0;
    const cos = Math.cos(s.rotY);
    const sin = Math.sin(s.rotY);

    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(len, 1, 1);
    dummy.position.set(s.x, s.y + 0.42, s.z);
    dummy.updateMatrix();
    rails.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(s.x, s.y + 0.82, s.z);
    dummy.updateMatrix();
    rails.setMatrixAt(i * 2 + 1, dummy.matrix);

    dummy.scale.set(1, 1, 1);
    dummy.position.set(s.x - cos * len * 0.48, s.y + 0.52, s.z + sin * len * 0.48);
    dummy.updateMatrix();
    posts.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(s.x + cos * len * 0.48, s.y + 0.52, s.z - sin * len * 0.48);
    dummy.updateMatrix();
    posts.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  rails.instanceMatrix.needsUpdate = true;
  posts.instanceMatrix.needsUpdate = true;
  rails.computeBoundingSphere();
  posts.computeBoundingSphere();
  group.add(rails, posts);
  return group;
}

/**
 * Renders beach umbrellas & loungers along Crescent Beach in 3 InstancedMesh draw calls.
 */
export function createInstancedBeachSets(
  ctx: PropBuilderContext,
  spots: readonly { x: number; y: number; z: number; rotY: number; color: number }[],
): THREE.Group {
  const group = new THREE.Group();
  if (spots.length === 0) return group;

  const poleGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.035, 0.04, 2.2, 7));
  const canopyGeo = ctx.trackGeo(new THREE.ConeGeometry(1.35, 0.52, 8));
  const loungerGeo = ctx.trackGeo(new THREE.BoxGeometry(0.75, 0.24, 1.9));

  const canopyMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );

  const poles = new THREE.InstancedMesh(poleGeo, ctx.materials.brushedAluminum, spots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  const loungers = new THREE.InstancedMesh(loungerGeo, ctx.materials.concreteLight, spots.length);
  canopies.castShadow = false;
  loungers.castShadow = false;

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    dummy.position.set(s.x, s.y + 1.1, s.z);
    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, s.y + 2.2, s.z);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    c.setHex(s.color);
    canopies.setColorAt(i, c);

    dummy.position.set(s.x + Math.cos(s.rotY) * 0.9, s.y + 0.14, s.z - Math.sin(s.rotY) * 0.9);
    dummy.updateMatrix();
    loungers.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  loungers.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  canopies.computeBoundingSphere();
  loungers.computeBoundingSphere();
  group.add(poles, canopies, loungers);
  return group;
}

/**
 * Sleek EV / cyber-cell rapid charging station with luminous cyan & lime status bars.
 */
export function createChargingStation(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const pad = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.5, 0.1, 1.1)),
    ctx.materials.scifiCharcoal,
  );
  pad.position.y = 0.05;
  group.add(pad);

  const body = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.86, 2.05, 0.44)),
    ctx.materials.scifiWhitePanel,
  );
  body.position.y = 1.1;
  body.receiveShadow = true;
  group.add(body);

  const archRim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.98, 2.18, 0.34)),
    ctx.materials.scifiNavyPanel,
  );
  archRim.position.y = 1.12;
  group.add(archRim);

  const screen = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(0.56, 0.92)),
    ctx.materials.neonCyan,
  );
  screen.position.set(0, 1.42, 0.23);
  group.add(screen);

  const readyBar = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.68, 0.09, 0.48)),
    ctx.materials.neonLime,
  );
  readyBar.position.set(0, 2.1, 0);
  group.add(readyBar);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 1.2, 2.2, 0.9, {
    blockCamera: false,
    tag: 'prop',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerElectricalTarget({
      id: `elec-${idPrefix}`,
      name: 'Cyber Charging Station',
      hitRadius: 1.5,
      chainRadiusBonus: 5.5,
      getWorldCenter: (out) => out.set(x, y + 1.2, z),
    });
  }

  return group;
}

/**
 * Illuminated multilingual cyber vending kiosk (KILLA-DRINK / SYNAPSE).
 */
export function createVendingKiosk(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const cabinet = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.32, 2.25, 0.96)),
    ctx.materials.scifiNavyPanel,
  );
  cabinet.position.y = 1.125;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  const front = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(1.12, 2.02)),
    ctx.materials.vendingFrontMat,
  );
  front.position.set(0, 1.14, 0.49);
  group.add(front);

  const topCrest = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.36, 0.12, 1.02)),
    ctx.materials.neonCyan,
  );
  topCrest.position.y = 2.28;
  group.add(topCrest);

  const isRot = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRot ? 1.0 : 1.35,
    2.3,
    isRot ? 1.35 : 1.0,
    { blockCamera: false, tag: 'prop' },
  );

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Cyber Vending Kiosk',
      mesh: group,
      colliderIds: [idPrefix],
      width: 1.35,
      height: 2.3,
      depth: 1.0,
      weight: 2.8,
      weightLabel: 'Medium',
      liftCost: 22,
      holdCostPerSec: 5.5,
      conductive: true,
      emissiveMat: ctx.materials.neonCyan,
      chainRadiusBonus: 3.5,
      destruction: {
        flammability: 'metal',
        breakHealth: 45,
        debrisColor: 0x0f172a,
      },
    });
  }

  return group;
}

/**
 * Autonomous wheeled cyber sanitation / trash robot with glowing optical strip.
 */
export function createTrashRobot(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const chassis = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.4, 0.44, 0.72, 12)),
    ctx.materials.scifiWhitePanel,
  );
  chassis.position.y = 0.48;
  chassis.receiveShadow = true;
  group.add(chassis);

  const lid = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(0.4, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    ctx.materials.scifiNavyPanel,
  );
  lid.position.y = 0.84;
  group.add(lid);

  const visor = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.54, 0.12, 0.14)),
    ctx.materials.neonCyan,
  );
  visor.position.set(0, 0.72, 0.37);
  group.add(visor);

  const antenna = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 6)),
    ctx.materials.brushedAluminum,
  );
  antenna.position.set(0.18, 1.15, -0.1);
  group.add(antenna);

  const beacon = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(0.06, 8, 6)),
    ctx.materials.beaconAmber,
  );
  beacon.position.set(0.18, 1.35, -0.1);
  group.add(beacon);

  const wheelGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10));
  for (const wx of [-0.42, 0.42]) {
    const wMesh = new THREE.Mesh(wheelGeo, ctx.materials.darkSteel);
    wMesh.rotation.z = Math.PI / 2;
    wMesh.position.set(wx, 0.14, 0);
    group.add(wMesh);
  }

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 0.9, 1.2, 0.9, {
    blockCamera: false,
    tag: 'prop',
  });

  if (ctx.dynamicObjects) {
    ctx.dynamicObjects.registerProp({
      id: idPrefix,
      name: 'Trash Robot Unit',
      mesh: group,
      colliderIds: [idPrefix],
      width: 0.9,
      height: 1.2,
      depth: 0.9,
      weight: 1.4,
      weightLabel: 'Light',
      liftCost: 11,
      holdCostPerSec: 3.0,
      conductive: true,
      emissiveMat: ctx.materials.neonCyan,
      chainRadiusBonus: 3.0,
      destruction: {
        flammability: 'metal',
        breakHealth: 32,
        debrisColor: 0xe2e8f0,
      },
    });
  }

  return group;
}

/**
 * Architectural octagonal planter pod with bioluminescent glowing flora & LED rim.
 */
export function createGlowingPlanter(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  floraHex: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const pod = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(1.15, 0.95, 0.62, 8)),
    ctx.materials.scifiWhitePanel,
  );
  pod.position.y = 0.31;
  pod.receiveShadow = true;
  group.add(pod);

  const rimMat = ctx.materials.neonCyan;
  const rim = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(1.18, 1.18, 0.08, 8)),
    rimMat,
  );
  rim.position.y = 0.58;
  group.add(rim);

  const soil = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 8)),
    ctx.materials.soil,
  );
  soil.position.y = 0.6;
  group.add(soil);

  const floraMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: floraHex,
      emissive: floraHex,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    }),
  );
  const fronds: [number, number, number, number][] = [
    [0, 1.15, 0, 0.42],
    [-0.4, 0.92, 0.28, 0.28],
    [0.42, 0.96, -0.22, 0.3],
    [0.08, 0.88, 0.44, 0.24],
  ];
  for (const [fx, fy, fz, rad] of fronds) {
    const leaf = new THREE.Mesh(
      ctx.trackGeo(new THREE.OctahedronGeometry(rad, 0)),
      floraMat,
    );
    leaf.position.set(fx, fy, fz);
    leaf.scale.set(0.85, 1.45, 0.85);
    group.add(leaf);
  }

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 2.2, 0.7, 2.2, {
    blockCamera: false,
    tag: 'planter',
  });

  return group;
}

/**
 * Digital directional wayfinder totem with multilingual navigation signs & arrows.
 */
export function createDigitalWayfinder(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const plinth = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.25, 0.24, 0.52)),
    ctx.materials.scifiCharcoal,
  );
  plinth.position.y = 0.12;
  group.add(plinth);

  const pylon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.06, 2.85, 0.26)),
    ctx.materials.scifiNavyPanel,
  );
  pylon.position.y = 1.65;
  pylon.receiveShadow = true;
  group.add(pylon);

  const screenGeo = ctx.trackGeo(new THREE.PlaneGeometry(0.94, 2.38));
  const front = new THREE.Mesh(screenGeo, ctx.materials.digitalWayfinderMat);
  front.position.set(0, 1.72, 0.14);
  const back = new THREE.Mesh(screenGeo, ctx.materials.digitalWayfinderMat);
  back.position.set(0, 1.72, -0.14);
  back.rotation.y = Math.PI;
  group.add(front, back);

  const crown = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.12, 0.1, 0.32)),
    ctx.materials.killaRedEmissive,
  );
  crown.position.y = 3.12;
  group.add(crown);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, 1.15, 3.1, 0.45, {
    blockCamera: false,
    tag: 'sign',
  });

  return group;
}

/**
 * Robot-operated cyber street-food stall with neon awning, menu display, and counter service robot.
 */
export function createRobotFoodStall(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  accentHex: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const floorDeck = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.4, 0.12, 2.8)),
    ctx.materials.scifiCharcoal,
  );
  floorDeck.position.y = 0.06;
  group.add(floorDeck);

  // Back kitchen module & counter bar
  const backWall = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.2, 2.8, 0.3)),
    ctx.materials.scifiNavyPanel,
  );
  backWall.position.set(0, 1.5, -1.15);
  group.add(backWall);

  const counter = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.0, 1.02, 0.8)),
    ctx.materials.scifiWhitePanel,
  );
  counter.position.set(0, 0.62, 0.72);
  counter.receiveShadow = true;
  group.add(counter);

  const counterGlow = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(3.7, 0.1, 0.84)),
    ctx.materials.neonCyan,
  );
  counterGlow.position.set(0, 1.04, 0.72);
  group.add(counterGlow);

  // Canopy roof & animated holo menu board
  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.6, 0.2, 3.2)),
    ctx.materials.scifiNavyPanel,
  );
  roof.position.set(0, 3.02, 0.1);
  roof.castShadow = true;
  group.add(roof);

  const awningMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    }),
  );
  const neonTrim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.66, 0.12, 0.18)),
    awningMat,
  );
  neonTrim.position.set(0, 2.98, 1.72);
  group.add(neonTrim);

  const menuBoard = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(3.4, 0.82)),
    ctx.materials.holoBillboardMat,
  );
  menuBoard.position.set(0, 2.38, -0.96);
  group.add(menuBoard);

  // Corner stanchions
  const postGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.85, 8));
  for (const px of [-1.95, 1.95]) {
    const post = new THREE.Mesh(postGeo, ctx.materials.brushedAluminum);
    post.position.set(px, 1.54, 1.25);
    group.add(post);
  }

  // Service chef robot behind the counter
  const botTorso = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.85, 10)),
    ctx.materials.scifiWhitePanel,
  );
  botTorso.position.set(0, 1.48, -0.12);
  const botHead = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.42, 0.3, 0.34)),
    ctx.materials.scifiNavyPanel,
  );
  botHead.position.set(0, 2.1, -0.12);
  const botVisor = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.32, 0.1, 0.36)),
    ctx.materials.neonCyan,
  );
  botVisor.position.set(0, 2.12, -0.12);
  group.add(botTorso, botHead, botVisor);

  const isRot = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRot ? 2.8 : 4.4,
    3.0,
    isRot ? 4.4 : 2.8,
    { blockCamera: true, tag: 'building' },
  );

  return group;
}

/**
 * Hand-painted Lowell District graffiti / resistance symbol decal mapped to one of the 4 atlas tiles.
 */
export function createGraffitiDecal(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  variant: 0 | 1 | 2 | 3,
): THREE.Mesh {
  const geo = ctx.trackGeo(new THREE.PlaneGeometry(w, h));
  const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute;
  const col = variant % 2;
  const row = variant < 2 ? 1 : 0; // UV v=1 is top row
  const u0 = col * 0.5 + 0.015;
  const u1 = col * 0.5 + 0.485;
  const v0 = row * 0.5 + 0.015;
  const v1 = row * 0.5 + 0.485;
  uvAttr.setXY(0, u0, v1);
  uvAttr.setXY(1, u1, v1);
  uvAttr.setXY(2, u0, v0);
  uvAttr.setXY(3, u1, v0);
  uvAttr.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, ctx.materials.lowellGraffitiMat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  return mesh;
}

