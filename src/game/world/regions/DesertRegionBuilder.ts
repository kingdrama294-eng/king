import * as THREE from 'three';
import {
  createDesertAdobeHouse,
  createRetailPodium,
  createRoadsideStation,
} from '../CityBuildings';
import {
  createBarrel,
  createBillboard,
  createBoulder,
  createCrate,
  createDumpster,
  createInstancedFences,
  createInstancedRocks,
  createInstancedShrubs,
  createInstancedTrees,
  createParkBench,
  createParkedCar,
  createPicnicTable,
  createPowerTransformer,
  createRoadSign,
  createStreetlight,
  createTrafficCone,
  InstancedTreePlacement,
  PropBuilderContext,
} from '../CityProps';
import {
  addStaticBoxCollider,
  BuiltRegionContent,
  createHingedDoor,
  createTerrainPatch,
  RegionBuildContext,
} from '../RegionBuilderTypes';
import { getTerrainHeight } from '../TerrainHeight';

export function buildDesertRegion(ctx: RegionBuildContext): BuiltRegionContent {
  const group = new THREE.Group();
  group.name = 'Region_Desert';

  const propCtx: PropBuilderContext = {
    materials: ctx.materials,
    collision: ctx.collision,
    dynamicObjects: ctx.dynamicObjects,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
  };

  // 1. Desert Dunes & Canyon Terrain Patch
  const terrain = createTerrainPatch(
    ctx,
    110,
    920,
    240,
    920,
    56,
    56,
    (x, y, z, out) => {
      const dOasis = Math.hypot(x - 365, z - 755);
      if (dOasis < 36) {
        out.setHex(0x6d9645); // Oasis grass fringe
      } else if (y > 6.5) {
        out.setHex(0xb8643c); // Red canyon clay
      } else {
        out.setHex(0xd6a96c); // Warm golden desert sand
      }
    },
    -0.02,
  );
  group.add(terrain);

  const mesaMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9a4a2e, roughness: 0.92 }),
  );
  const cactusMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3f6e3a, roughness: 0.86 }),
  );
  const hangarMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x25324d, roughness: 0.42, metalness: 0.65 }),
  );

  // 2. RED ROCK MESAS & NATURAL CANYON ARCH (x=645, z=435)
  {
    const mesaConfigs: [number, number, number, number, number][] = [
      [580, 340, 44, 22, 34],
      [780, 520, 50, 28, 40],
      [285, 790, 46, 20, 36],
      [440, 825, 38, 18, 32],
    ];
    mesaConfigs.forEach(([mx, mz, mw, mh, md], idx) => {
      const my = getTerrainHeight(mx, mz);
      const mesa = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(mw, mh, md)), mesaMat);
      mesa.position.set(mx, my + mh * 0.5 - 1, mz);
      mesa.castShadow = true;
      mesa.receiveShadow = true;
      group.add(mesa);
      addStaticBoxCollider(ctx, `des-mesa-${idx}`, mx, my - 1, mz, mw, mh, md);
    });

    // Natural Canyon Arch (climbable pillars + high top bridge holding Shard)
    const ax = 645;
    const az = 435;
    const ay = getTerrainHeight(ax, az);
    const pilGeo = ctx.trackGeo(new THREE.BoxGeometry(8, 22, 10));
    const pilL = new THREE.Mesh(pilGeo, mesaMat);
    pilL.position.set(ax - 12, ay + 11, az);
    pilL.castShadow = true;
    const pilR = new THREE.Mesh(pilGeo, mesaMat);
    pilR.position.set(ax + 12, ay + 11, az);
    pilR.castShadow = true;
    const span = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(34, 4.5, 11)), mesaMat);
    span.position.set(ax, ay + 22, az);
    span.castShadow = true;
    group.add(pilL, pilR, span);
    addStaticBoxCollider(ctx, 'des-arch-l', ax - 12, ay, az, 8, 22, 10);
    addStaticBoxCollider(ctx, 'des-arch-r', ax + 12, ay, az, 8, 22, 10);
    addStaticBoxCollider(ctx, 'des-arch-top', ax, ay + 20, az, 34, 4.5, 11);
  }

  // 3. SUNSTONE ROUTE OUTPOST SETTLEMENT (x=475, z=530)
  {
    const ox = 475;
    const oz = 530;
    const oy = getTerrainHeight(ox, oz);

    const diner = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16, 4.8, 11)),
      ctx.materials.scifiWhitePanel,
    );
    diner.position.set(ox, oy + 2.4, oz - 12);
    diner.castShadow = true;
    const dinerRim = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16.3, 0.28, 11.3)),
      ctx.materials.neonOrange,
    );
    dinerRim.position.set(ox, oy + 4.8, oz - 12);
    group.add(diner, dinerRim);
    addStaticBoxCollider(ctx, 'des-outpost-diner', ox, oy, oz - 12, 16, 4.8, 11);
    group.add(
      createHingedDoor(ctx, 'door-des-diner', 'Desert Diner Door', ox, oy, oz - 6.3, 0, 0xf97316),
    );

    // Fuel Canopy & Pumps
    const canopy = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16, 0.5, 9)),
      ctx.materials.scifiNavyPanel,
    );
    canopy.position.set(ox, oy + 4.8, oz + 8);
    canopy.castShadow = true;
    const canopyTrim = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16.2, 0.18, 9.2)),
      ctx.materials.neonOrange,
    );
    canopyTrim.position.set(ox, oy + 4.85, oz + 8);
    group.add(canopy, canopyTrim);
    for (const px of [ox - 5, ox + 5]) {
      const post = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 4.8, 8)),
        ctx.materials.darkSteel,
      );
      post.position.set(px, oy + 2.4, oz + 8);
      group.add(post);
      addStaticBoxCollider(ctx, `des-outpost-col-${px}`, px, oy, oz + 8, 0.55, 4.6, 0.55);
    }
    addStaticBoxCollider(ctx, 'des-outpost-canopy', ox, oy + 4.55, oz + 8, 16, 0.55, 9);

    group.add(
      createParkedCar(propCtx, ox - 4, oy, oz + 8, Math.PI / 2, 0x92400e, 'des-car-1', 'suv'),
      createCrate(propCtx, ox + 11, oy, oz - 10, 1.5, 1.1, 1.5, 'des-crate-1'),
      createBarrel(propCtx, ox + 13, oy, oz - 9, 0xd97706, 'des-barrel-1'),
      createDumpster(propCtx, ox - 11, oy, oz - 12, Math.PI / 2, 'des-dumpster-1'),
      createRoadSign(propCtx, ox + 10, oy, oz + 12, 0, 'speed', 'des-sign-speed'),
      createTrafficCone(propCtx, ox + 8, oy, oz + 4, 'des-cone-1'),
      createTrafficCone(propCtx, ox + 8, oy, oz + 12, 'des-cone-2'),
    );
    ctx.trackProp('des-car-1');
    ctx.trackProp('des-crate-1');
    ctx.trackProp('des-barrel-1');
    ctx.trackProp('des-dumpster-1');
    ctx.trackProp('des-sign-speed');
    ctx.trackProp('des-cone-1');
    ctx.trackProp('des-cone-2');
  }

  // 4. ABANDONED AIRFIELD HANGAR (x=320, z=665)
  {
    const hx = 320;
    const hz = 665;
    const hy = getTerrainHeight(hx, hz);

    const sideGeo = ctx.trackGeo(new THREE.BoxGeometry(1.2, 8, 28));
    const wallL = new THREE.Mesh(sideGeo, hangarMat);
    wallL.position.set(hx - 10, hy + 4, hz);
    const wallR = new THREE.Mesh(sideGeo, hangarMat);
    wallR.position.set(hx + 10, hy + 4, hz);
    const roof = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(11, 11, 28, 12, 1, false, 0, Math.PI)),
      hangarMat,
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(hx, hy + 8, hz);
    roof.castShadow = true;
    const hangarPortal = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(18.8, 0.35, 0.35)),
      ctx.materials.neonCyan,
    );
    hangarPortal.position.set(hx, hy + 8.1, hz + 13.9);
    group.add(wallL, wallR, roof, hangarPortal);
    addStaticBoxCollider(ctx, 'des-hangar-l', hx - 10, hy, hz, 1.2, 8, 28);
    addStaticBoxCollider(ctx, 'des-hangar-r', hx + 10, hy, hz, 1.2, 8, 28);
    addStaticBoxCollider(ctx, 'des-hangar-roof', hx, hy + 8, hz, 21, 5, 28);
    group.add(
      createBarrel(propCtx, hx - 4, hy, hz, 0x78350f, 'des-hangar-barrel-1'),
      createCrate(propCtx, hx + 4, hy, hz + 3, 1.6, 1.1, 1.6, 'des-hangar-crate-1'),
    );
    ctx.trackProp('des-hangar-barrel-1');
    ctx.trackProp('des-hangar-crate-1');
  }

  // 5. HELIOS RADAR & SOLAR FACILITY (x=695, z=675) — Conductive Electrical Array
  const radarDishes: THREE.Group[] = [];
  {
    const rx = 695;
    const rz = 675;
    const ry = getTerrainHeight(rx, rz);

    const bunker = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(18, 6.5, 16)),
      ctx.materials.scifiCharcoal,
    );
    bunker.position.set(rx, ry + 3.25, rz);
    bunker.castShadow = true;
    bunker.receiveShadow = true;
    const bunkerTrim = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(18.3, 0.3, 16.3)),
      ctx.materials.neonOrange,
    );
    bunkerTrim.position.set(rx, ry + 6.4, rz);
    group.add(bunker, bunkerTrim);
    addStaticBoxCollider(ctx, 'des-radar-bunker', rx, ry, rz, 18, 6.5, 16);

    const dishMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0x00f0ff,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.6,
      }),
    );

    for (const [dx, dz] of [
      [-5, -4],
      [6, 5],
    ]) {
      const tower = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(0.6, 1.1, 7, 10)),
        ctx.materials.darkSteel,
      );
      tower.position.set(rx + dx, ry + 10, rz + dz);
      const dishPivot = new THREE.Group();
      dishPivot.userData.noMerge = true;
      dishPivot.position.set(rx + dx, ry + 13.5, rz + dz);
      const dish = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(3.2, 0.5, 1.4, 16)),
        dishMat,
      );
      dish.rotation.x = Math.PI / 3;
      dishPivot.add(dish);
      group.add(tower, dishPivot);
      radarDishes.push(dishPivot);
      addStaticBoxCollider(ctx, `des-radar-tower-${dx}`, rx + dx, ry + 6.5, rz + dz, 2.2, 7.0, 2.2);
    }

    group.add(createPowerTransformer(propCtx, rx - 12, ry, rz + 4, 0, 'des-radar-xfmr'));
    ctx.trackElectrical('elec-des-radar-xfmr');
    ctx.dynamicObjects.registerElectricalTarget({
      id: 'elec-des-radar-dish',
      name: 'Radar Telemetry Dish',
      hitRadius: 3.6,
      chainRadiusBonus: 8.5,
      emissiveMat: dishMat,
      getWorldCenter: (out) => out.set(rx + 6, ry + 13.5, rz + 5),
    });
    ctx.trackElectrical('elec-des-radar-dish');
  }

  // 6. HIDDEN CANYON OASIS POOL & PALM TREES (x=365, z=755)
  {
    const ox = 365;
    const oz = 755;
    const pool = new THREE.Mesh(
      ctx.trackGeo(new THREE.CircleGeometry(19, 24)),
      ctx.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0ea5e9,
          roughness: 0.14,
          transparent: true,
          opacity: 0.85,
        }),
      ),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(ox, -0.35, oz);
    group.add(pool);

    for (let p = 0; p < 6; p++) {
      const angle = (p / 6) * Math.PI * 2;
      const px = ox + Math.cos(angle) * 23;
      const pz = oz + Math.sin(angle) * 23;
      const py = getTerrainHeight(px, pz);
      const palmTrunk = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(0.25, 0.42, 7.5, 7)),
        ctx.materials.bark,
      );
      palmTrunk.position.set(px, py + 3.75, pz);
      palmTrunk.castShadow = true;
      const crown = new THREE.Mesh(
        ctx.trackGeo(new THREE.ConeGeometry(2.8, 1.8, 7)),
        ctx.materials.foliageLight,
      );
      crown.position.set(px, py + 7.8, pz);
      group.add(palmTrunk, crown);
    }
  }

  // 7. Saguaro Cacti with branching arms via InstancedMesh
  const cactusGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 4.2, 8));
  const armGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 1.6, 7));
  const cactiCoords: [number, number][] = [];
  for (let i = 0; i < 75; i++) {
    const cx = 180 + ((i * 157) % 690);
    const cz = 290 + ((i * 223) % 580);
    if (Math.hypot(cx - 475, cz - 530) < 55) continue;
    if (Math.hypot(cx - 695, cz - 675) < 50) continue;
    if (Math.hypot(cx - 365, cz - 755) < 42) continue;
    cactiCoords.push([cx, cz]);
  }
  const cactiMesh = new THREE.InstancedMesh(cactusGeo, cactusMat, cactiCoords.length);
  const cactiArmsL = new THREE.InstancedMesh(armGeo, cactusMat, cactiCoords.length);
  const cactiArmsR = new THREE.InstancedMesh(armGeo, cactusMat, cactiCoords.length);
  const dummy = new THREE.Object3D();
  cactiCoords.forEach(([cx, cz], i) => {
    const cy = getTerrainHeight(cx, cz);
    const sc = 0.75 + (i % 5) * 0.18;
    const yaw = (i * 1.1) % (Math.PI * 2);

    dummy.rotation.set(0, yaw, 0);
    dummy.position.set(cx, cy + 2.0 * sc, cz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    cactiMesh.setMatrixAt(i, dummy.matrix);

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    dummy.rotation.set(0, yaw, 0.28);
    dummy.position.set(cx + cosY * 0.65 * sc, cy + 2.35 * sc, cz - sinY * 0.65 * sc);
    dummy.updateMatrix();
    cactiArmsL.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(0, yaw, -0.32);
    dummy.position.set(cx - cosY * 0.65 * sc, cy + 2.75 * sc, cz + sinY * 0.65 * sc);
    dummy.updateMatrix();
    cactiArmsR.setMatrixAt(i, dummy.matrix);
  });
  cactiMesh.instanceMatrix.needsUpdate = true;
  cactiArmsL.instanceMatrix.needsUpdate = true;
  cactiArmsR.instanceMatrix.needsUpdate = true;
  cactiMesh.computeBoundingSphere();
  cactiArmsL.computeBoundingSphere();
  cactiArmsR.computeBoundingSphere();
  group.add(cactiMesh, cactiArmsL, cactiArmsR);

  // Desert Canyon Boulders (Telekinesis-liftable)
  for (const [idx, bx, bz, rad] of [
    [1, 495, 515, 1.15],
    [2, 622, 446, 1.35],
    [3, 336, 650, 1.05],
  ] as [number, number, number, number][]) {
    const by = getTerrainHeight(bx, bz);
    group.add(createBoulder(propCtx, bx, by, bz, rad, `des-boulder-${idx}`));
    ctx.trackProp(`des-boulder-${idx}`);
  }

  // 8. SUNSTONE ADOBE SETTLEMENT, SERVICE STATION, OASIS CAMP & DESERT CLUTTER
  {
    // Seven warm desert adobe dwellings framing Sunstone Outpost
    const adobeSpots: [number, number, number, number, string][] = [
      [430, 546, 0.25, 0xd4a373, 'des-adobe-1'],
      [420, 568, Math.PI / 2, 0xc98a5b, 'des-adobe-2'],
      [506, 496, -0.25, 0xddbfa0, 'des-adobe-3'],
      [528, 522, -Math.PI / 2, 0xc2784a, 'des-adobe-4'],
      [452, 578, Math.PI, 0xd6b08c, 'des-adobe-5'],
      [496, 582, Math.PI - 0.15, 0xc98a5b, 'des-adobe-6'],
      [398, 734, -0.3, 0xd4a373, 'des-adobe-oasis'],
    ];
    for (const [ax, az, rotY, col, aid] of adobeSpots) {
      group.add(createDesertAdobeHouse(propCtx, ax, getTerrainHeight(ax, az), az, rotY, col, aid));
    }

    // Sunstone General Store / Roadside Motel (north of highway corridor)
    const storeY = getTerrainHeight(458, 476);
    group.add(
      createRetailPodium(propCtx, 458, storeY, 476, 16, 4.6, 11, 0, 0xb45309, 'des-store-1'),
    );
    addStaticBoxCollider(ctx, 'des-store-1', 458, storeY, 476, 16, 4.8, 11);

    // Mid-Route Desert Service Station near early Sunstone bend
    const stY = getTerrainHeight(286, 428);
    group.add(
      createRoadsideStation(propCtx, 286, stY, 428, -0.58, 0xd97706, 'des-station-1'),
    );

    // Outpost Streetlights & Billboards
    const lightSpots: [number, number, number][] = [
      [458, 520, 0],
      [492, 542, Math.PI],
      [442, 560, Math.PI / 2],
      [512, 548, -Math.PI / 2],
      [304, 412, Math.PI],
      [678, 668, -Math.PI / 2],
    ];
    lightSpots.forEach(([lx, lz, rotY], idx) => {
      const id = `des-light-${idx}`;
      group.add(createStreetlight(propCtx, lx, getTerrainHeight(lx, lz), lz, rotY, id));
      ctx.trackProp(id);
    });

    group.add(
      createBillboard(
        propCtx,
        236,
        getTerrainHeight(236, 392),
        392,
        -0.55,
        0x1b120b,
        0xf97316,
        'des-billboard-1',
      ),
      createBillboard(
        propCtx,
        516,
        getTerrainHeight(516, 578),
        578,
        -0.62,
        0x0c1428,
        0x00f0ff,
        'des-billboard-2',
      ),
    );

    // Picnic tables & benches at Outpost diner patio and Oasis edge
    const picnicSpots: [number, number, number, string][] = [
      [464, 518, 0, 'des-picnic-1'],
      [386, 748, -Math.PI / 4, 'des-picnic-2'],
    ];
    for (const [px, pz, rotY, pid] of picnicSpots) {
      group.add(createPicnicTable(propCtx, px, getTerrainHeight(px, pz), pz, rotY, pid));
      ctx.trackProp(pid);
    }

    const benchSpots: [number, number, number, string][] = [
      [468, 526, 0, 'des-bench-1'],
      [346, 756, Math.PI / 2, 'des-bench-2'],
    ];
    for (const [bx, bz, rotY, bid] of benchSpots) {
      group.add(createParkBench(propCtx, bx, getTerrainHeight(bx, bz), bz, rotY, bid));
      ctx.trackProp(bid);
    }

    // Parked Vehicles & Hangar / Oasis Supply Clutter
    const parkedSpecs: [
      number,
      number,
      number,
      number,
      string,
      'truck' | 'van' | 'sedan' | 'suv',
    ][] = [
      [296, 430, 0.95, 0x334155, 'des-car-2', 'truck'],
      [444, 500, Math.PI / 2, 0xd97706, 'des-car-3', 'van'],
      [338, 668, 0.25, 0x64748b, 'des-car-4', 'truck'],
      [392, 742, -0.5, 0x15803d, 'des-car-5', 'suv'],
      [682, 686, 0.4, 0x9ca3af, 'des-car-6', 'sedan'],
    ];
    for (const [vx, vz, rotY, col, vid, kind] of parkedSpecs) {
      group.add(createParkedCar(propCtx, vx, getTerrainHeight(vx, vz), vz, rotY, col, vid, kind));
      ctx.trackProp(vid);
    }

    group.add(
      createCrate(propCtx, 390, getTerrainHeight(390, 748), 748, 1.4, 1.0, 1.4, 'des-oasis-crate-1'),
      createBarrel(propCtx, 392, getTerrainHeight(392, 750), 750, 0x0284c7, 'des-oasis-barrel-1'),
      createCrate(propCtx, 314, getTerrainHeight(314, 678), 678, 1.6, 1.1, 1.6, 'des-hangar-crate-2'),
    );
    ctx.trackProp('des-oasis-crate-1');
    ctx.trackProp('des-oasis-barrel-1');
    ctx.trackProp('des-hangar-crate-2');

    // Outer Oasis Date Palm Grove (InstancedMesh)
    const oasisPalms: InstancedTreePlacement[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rad = 28 + (i % 3) * 4.5;
      const px = 365 + Math.cos(a) * rad;
      const pz = 755 + Math.sin(a) * rad;
      if (Math.hypot(px - 398, pz - 734) < 9) continue;
      oasisPalms.push({
        x: px,
        y: getTerrainHeight(px, pz),
        z: pz,
        scale: 0.9 + (i % 4) * 0.14,
        rotY: a,
      });
    }
    group.add(createInstancedTrees(propCtx, 'palm', oasisPalms));

    // Rustic Wood Corral Fences around Sunstone Homes
    const fenceSegs: { x: number; y: number; z: number; rotY: number; len?: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const fx = 420 + i * 4.2;
      fenceSegs.push({ x: fx, y: getTerrainHeight(fx, 594), z: 594, rotY: 0, len: 4.1 });
      const fx2 = 490 + i * 4.2;
      fenceSegs.push({ x: fx2, y: getTerrainHeight(fx2, 482), z: 482, rotY: 0, len: 4.1 });
    }
    group.add(createInstancedFences(propCtx, fenceSegs, 0x8a6443));

    // Desert Scrub Bushes & Red Sandstone Boulders across dunes (InstancedMesh)
    const scrubs: InstancedTreePlacement[] = [];
    for (let i = 0; i < 110; i++) {
      const sx = 188 + ((i * 179) % 690);
      const sz = 280 + ((i * 233) % 600);
      if (Math.hypot(sx - 475, sz - 530) < 42) continue;
      if (Math.hypot(sx - 695, sz - 675) < 35) continue;
      if (Math.hypot(sx - 365, sz - 755) < 22) continue;
      scrubs.push({
        x: sx,
        y: getTerrainHeight(sx, sz),
        z: sz,
        scale: 0.65 + (i % 5) * 0.2,
        rotY: (i * 0.8) % (Math.PI * 2),
      });
    }
    group.add(createInstancedShrubs(propCtx, scrubs, 0x6b7c42));

    const rocks: InstancedTreePlacement[] = [];
    for (let i = 0; i < 85; i++) {
      const rx = 185 + ((i * 193) % 690);
      const rz = 290 + ((i * 251) % 580);
      if (Math.hypot(rx - 475, rz - 530) < 44) continue;
      if (Math.hypot(rx - 695, rz - 675) < 38) continue;
      rocks.push({
        x: rx,
        y: getTerrainHeight(rx, rz),
        z: rz,
        scale: 0.75 + (i % 6) * 0.34,
        rotY: (i * 1.2) % (Math.PI * 2),
      });
    }
    group.add(createInstancedRocks(propCtx, rocks, 0x9a4a2e));
  }

  return {
    id: 'desert',
    group,
    colliderIds: [],
    propIds: [],
    electricalIds: [],
    doorIds: [],
    subsurfaceZoneIds: [],
    npcSpecs: [
      { id: 'des-npc-1', x: 471, z: 526, yaw: 0.4, role: 'talker' },
      { id: 'des-npc-2', x: 472.2, z: 526.4, yaw: -2.6, role: 'talker' },
      { id: 'des-npc-3', x: 482, z: 536, yaw: Math.PI, role: 'phone' },
      { id: 'des-npc-4', x: 468, z: 526, yaw: 0, role: 'sitter' },
      { id: 'des-npc-5', x: 346, z: 756, yaw: Math.PI / 2, role: 'sitter' },
      { id: 'des-npc-6', x: 298, z: 422, yaw: 0.4, role: 'phone' },
      {
        id: 'des-npc-7',
        x: 438,
        z: 506,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: 438, z: 506 },
          { x: 495, z: 506 },
          { x: 495, z: 562 },
          { x: 438, z: 562 },
        ],
      },
      {
        id: 'des-npc-8',
        x: 418,
        z: 540,
        yaw: Math.PI / 2,
        role: 'walker',
        walkSpeed: 1.55,
        waypoints: [
          { x: 418, z: 540 },
          { x: 454, z: 566 },
          { x: 502, z: 568 },
          { x: 454, z: 542 },
        ],
      },
      {
        id: 'des-npc-9',
        x: 332,
        z: 676,
        yaw: 0,
        role: 'commuter',
        walkSpeed: 1.65,
        waypoints: [
          { x: 332, z: 676 },
          { x: 382, z: 734 },
          { x: 346, z: 730 },
        ],
      },
      {
        id: 'des-npc-10',
        x: 678,
        z: 676,
        yaw: Math.PI,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: 678, z: 676 },
          { x: 660, z: 658 },
          { x: 672, z: 690 },
        ],
      },
    ],
    trafficRoutes: [
      {
        id: 'des-highway-route',
        waypoints: [
          { x: 242, y: 0.1, z: 365 },
          { x: 482, y: 0.1, z: 528 },
          { x: 682, y: 0.1, z: 658 },
          { x: 676, y: 0.1, z: 665 },
          { x: 476, y: 0.1, z: 535 },
          { x: 236, y: 0.1, z: 373 },
        ],
        vehicles: [
          { kind: 'suv', color: 0xb45309, maxSpeed: 13.0, wpStart: 0 },
          { kind: 'truck', color: 0x475569, maxSpeed: 11.2, wpStart: 2 },
          { kind: 'coupe', color: 0xdc2626, maxSpeed: 14.0, wpStart: 3 },
          { kind: 'bus', color: 0xeab308, maxSpeed: 10.2, wpStart: 5 },
        ],
      },
    ],
    encounterZones: [
      {
        id: 'zone-des-radar',
        label: 'Radar Array Guards',
        center: { x: 670, y: 2.0, z: 660 },
        patrolPoints: [
          { x: 660, y: 2.0, z: 650 },
          { x: 685, y: 2.0, z: 695 },
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 28,
      },
    ],
    onUpdate: (dt) => {
      for (const d of radarDishes) {
        d.rotation.y += dt * 0.45;
      }
    },
    dispose: () => {},
  };
}
