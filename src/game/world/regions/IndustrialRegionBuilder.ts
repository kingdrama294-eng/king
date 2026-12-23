import * as THREE from 'three';
import {
  createIndustrialWarehouse,
  createRoadsideStation,
  createTownhouseRow,
} from '../CityBuildings';
import {
  createBarrel,
  createBillboard,
  createCrate,
  createDumpster,
  createInstancedShrubs,
  createInstancedTrees,
  createJerseyBarrier,
  createParkBench,
  createParkedCar,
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

export function buildIndustrialRegion(ctx: RegionBuildContext): BuiltRegionContent {
  const group = new THREE.Group();
  group.name = 'Region_Industrial';

  const propCtx: PropBuilderContext = {
    materials: ctx.materials,
    collision: ctx.collision,
    dynamicObjects: ctx.dynamicObjects,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
  };

  // 1. Industrial Terrain Pad (x in [290, 840], z in [-390, 260])
  const terrain = createTerrainPatch(
    ctx,
    290,
    840,
    -390,
    260,
    36,
    36,
    (_x, _y, _z, out) => {
      out.setHex(0x2e3542);
    },
    -0.05,
  );
  group.add(terrain);

  // Concrete & Asphalt Industrial Roads
  const yardSlabMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x263144, roughness: 0.72, metalness: 0.18 }),
  );
  const steelYellowMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.55 }),
  );
  const rustSteelMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 }),
  );

  // Industrial paved expressway & cross avenues are rendered continuously by RoadNetwork.

  // 2. POWER STATION & HIGH-VOLTAGE SUBSTATION (x=440, z=-165)
  let vaultGateOpen = false;
  let vaultGateY = 1.6;
  const vaultGateMesh = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(8, 3.2, 0.5)),
    steelYellowMat,
  );
  vaultGateMesh.userData.noMerge = true;
  vaultGateMesh.position.set(442, 1.6, -173.5);
  vaultGateMesh.castShadow = true;
  group.add(vaultGateMesh);
  addStaticBoxCollider(ctx, 'ind-substation-gate', 442, 0, -173.5, 8, 3.2, 0.5, {
    blockCamera: false,
    tag: 'gate',
  });

  // Twin Hyperbolic-style Cooling Towers (Clean White Composite + Reactor Neon Rings)
  for (const cx of [396, 420]) {
    const tower = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(5.5, 8.2, 24, 16, 1, false)),
      ctx.materials.scifiWhitePanel,
    );
    tower.position.set(cx, 12, -196);
    tower.castShadow = true;
    tower.receiveShadow = true;
    const orangeRing = new THREE.Mesh(
      ctx.trackGeo(new THREE.TorusGeometry(6.6, 0.24, 6, 18)),
      ctx.materials.neonOrange,
    );
    orangeRing.rotation.x = Math.PI / 2;
    orangeRing.position.set(cx, 16, -196);
    const cyanCrown = new THREE.Mesh(
      ctx.trackGeo(new THREE.TorusGeometry(5.6, 0.2, 6, 18)),
      ctx.materials.neonCyan,
    );
    cyanCrown.rotation.x = Math.PI / 2;
    cyanCrown.position.set(cx, 23.5, -196);
    group.add(tower, orangeRing, cyanCrown);
    addStaticBoxCollider(ctx, `ind-cool-${cx}`, cx, 0, -196, 15, 24, 15);
  }

  // Turbine Control Hall + Interactive Door
  const turbineHall = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(28, 10, 18)),
    ctx.materials.scifiNavyPanel,
  );
  turbineHall.position.set(458, 5, -195);
  turbineHall.castShadow = true;
  turbineHall.receiveShadow = true;
  const turbineTrim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(28.4, 0.4, 18.4)),
    ctx.materials.neonOrange,
  );
  turbineTrim.position.set(458, 9.6, -195);
  group.add(turbineHall, turbineTrim);
  addStaticBoxCollider(ctx, 'ind-turbine-hall', 458, 0, -195, 28, 10, 18);
  group.add(
    createHingedDoor(ctx, 'door-ind-turbine', 'Power Control Room Door', 458, 0, -185.8, 0, 0xf97316),
  );

  // Substation Fence + 4 High-Voltage Transformers (hitting with Lightning opens Vault Gate!)
  const xfmrPositions: [number, number][] = [
    [432, -162],
    [452, -162],
    [432, -148],
    [452, -148],
  ];
  xfmrPositions.forEach(([tx, tz], i) => {
    const xfmr = createPowerTransformer(propCtx, tx, 0, tz, 0, `ind-xfmr-${i}`);
    group.add(xfmr);
    ctx.trackElectrical(`elec-ind-xfmr-${i}`);
  });

  // Dedicated Substation Surge Pylon wired to open the Vault Gate when shocked by Lightning
  const pylonMesh = new THREE.Group();
  pylonMesh.position.set(442, 0, -169);
  const pylonMast = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.3, 0.55, 7.5, 8)),
    ctx.materials.darkSteel,
  );
  pylonMast.position.y = 3.75;
  pylonMast.castShadow = true;
  const coilMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );
  const coil = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.85, 0.16, 8, 16)), coilMat);
  coil.rotation.x = Math.PI / 2;
  coil.position.y = 6.5;
  pylonMesh.add(pylonMast, coil);
  group.add(pylonMesh);
  addStaticBoxCollider(ctx, 'ind-surge-pylon', 442, 0, -169, 1.2, 7.5, 1.2);
  ctx.dynamicObjects.registerElectricalTarget({
    id: 'elec-ind-vault-pylon',
    name: 'Substation Vault Conduit',
    hitRadius: 1.8,
    chainRadiusBonus: 8.5,
    emissiveMat: coilMat,
    getWorldCenter: (out) => out.set(442, 5.2, -169),
  });
  ctx.trackElectrical('elec-ind-vault-pylon');

  // Side walls framing vault cache
  for (const wx of [436, 448]) {
    const wall = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(2.5, 3.6, 10)),
      ctx.materials.scifiCharcoal,
    );
    wall.position.set(wx, 1.8, -178);
    group.add(wall);
    addStaticBoxCollider(ctx, `ind-vault-wall-${wx}`, wx, 0, -178, 2.5, 3.6, 10);
  }

  // 3. HEAVY MANUFACTURING FACTORIES & FUSION STACKS (x=600, z=-150)
  for (const [fx, fz, fid] of [
    [590, -155, 'fac-1'],
    [655, -155, 'fac-2'],
    [655, 115, 'fac-3'],
  ] as [number, number, string][]) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, 0, fz);

    const hall = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(42, 13, 30)),
      ctx.materials.scifiCharcoal,
    );
    hall.position.y = 6.5;
    hall.castShadow = true;
    hall.receiveShadow = true;
    fGroup.add(hall);

    const fascia = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(42.4, 0.35, 30.4)),
      ctx.materials.neonOrange,
    );
    fascia.position.y = 12.6;
    fGroup.add(fascia);

    // Sawtooth roof ridges
    for (const rx of [-12, 0, 12]) {
      const ridge = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(0.1, 6.0, 28, 3)),
        ctx.materials.scifiNavyPanel,
      );
      ridge.rotation.x = Math.PI / 2;
      ridge.position.set(rx, 15.2, 0);
      ridge.castShadow = true;
      fGroup.add(ridge);
    }

    // Smokestacks with cyan exhaust collars
    for (const sx of [-15, 15]) {
      const stack = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(1.1, 1.5, 26, 12)),
        rustSteelMat,
      );
      stack.position.set(sx, 13, -10);
      stack.castShadow = true;
      const collar = new THREE.Mesh(
        ctx.trackGeo(new THREE.TorusGeometry(1.25, 0.16, 6, 12)),
        ctx.materials.neonCyan,
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(sx, 24.8, -10);
      fGroup.add(stack, collar);
    }

    group.add(fGroup);
    addStaticBoxCollider(ctx, `ind-${fid}`, fx, 0, fz, 42, 14, 30);
    addStaticBoxCollider(ctx, `ind-${fid}-roof`, fx, 13.5, fz, 34, 3.4, 28);
    for (const sx of [-15, 15]) {
      addStaticBoxCollider(ctx, `ind-${fid}-stack-${sx}`, fx + sx, 0, fz - 10, 2.8, 26, 2.8);
    }
  }

  // 4. FREIGHT RAILWAY CORRIDOR & RAILCARS (z = -42, x = 280..760)
  {
    const railZ = -42;
    const gravel = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(480, 0.14, 7.5)),
      ctx.materials.soil,
    );
    gravel.position.set(520, 0.07, railZ);
    gravel.receiveShadow = true;
    group.add(gravel);

    const railGeo = ctx.trackGeo(new THREE.BoxGeometry(480, 0.14, 0.16));
    for (const rzOff of [-1.05, 1.05]) {
      const rail = new THREE.Mesh(railGeo, ctx.materials.brushedAluminum);
      rail.position.set(520, 0.21, railZ + rzOff);
      group.add(rail);
    }

    // Sleepers via InstancedMesh
    const tieGeo = ctx.trackGeo(new THREE.BoxGeometry(0.32, 0.1, 3.2));
    const tieCount = 160;
    const ties = new THREE.InstancedMesh(tieGeo, ctx.materials.woodBench, tieCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tieCount; i++) {
      dummy.position.set(285 + i * 3.0, 0.16, railZ);
      dummy.updateMatrix();
      ties.setMatrixAt(i, dummy.matrix);
    }
    ties.instanceMatrix.needsUpdate = true;
    ties.computeBoundingSphere();
    group.add(ties);

    // Parked Locomotive & 3 Freight Railcars
    const carColors = [0xb91c1c, 0x1d4ed8, 0x047857, 0xd97706];
    carColors.forEach((col, i) => {
      const cx = 485 + i * 19;
      const mat = ctx.trackMat(
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.45 }),
      );
      const car = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(16, 3.6, 3.1)), mat);
      car.position.set(cx, 2.1, railZ);
      car.castShadow = true;
      car.receiveShadow = true;
      group.add(car);
      addStaticBoxCollider(ctx, `ind-railcar-${i}`, cx, 0, railZ, 16, 3.9, 3.1);
    });
  }

  // 5. SHIPPING YARD, GANTRY CRANE, CONTAINERS & CONSTRUCTION SITE (x=560, z=135)
  {
    const sx = 560;
    const sz = 135;

    // Storage Silos
    for (let i = 0; i < 3; i++) {
      const siloX = 375 + i * 18;
      const silo = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(6.5, 6.5, 18, 16)),
        ctx.materials.scifiWhitePanel,
      );
      silo.position.set(siloX, 9, 125);
      silo.castShadow = true;
      const siloRim = new THREE.Mesh(
        ctx.trackGeo(new THREE.TorusGeometry(6.58, 0.18, 6, 16)),
        ctx.materials.neonCyan,
      );
      siloRim.rotation.x = Math.PI / 2;
      siloRim.position.set(siloX, 16.5, 125);
      group.add(silo, siloRim);
      addStaticBoxCollider(ctx, `ind-silo-${i}`, siloX, 0, 125, 13, 18, 13);
    }

    // Gantry Crane Straddling Container Rows (y=20m top bridge holds Shard)
    const gantry = new THREE.Group();
    gantry.position.set(sx, 0, sz);
    const legGeo = ctx.trackGeo(new THREE.BoxGeometry(1.4, 20, 1.4));
    for (const [lx, lz] of [
      [-14, -14],
      [14, -14],
      [-14, 14],
      [14, 14],
    ]) {
      const leg = new THREE.Mesh(legGeo, steelYellowMat);
      leg.position.set(lx, 10, lz);
      leg.castShadow = true;
      gantry.add(leg);
      addStaticBoxCollider(ctx, `ind-gantry-leg-${lx}-${lz}`, sx + lx, 0, sz + lz, 1.5, 20, 1.5);
    }
    const bridge = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(32, 1.8, 30)),
      steelYellowMat,
    );
    bridge.position.set(0, 19.8, 0);
    bridge.castShadow = true;
    gantry.add(bridge);
    addStaticBoxCollider(ctx, 'ind-gantry-deck', sx, 19.0, sz, 32, 1.8, 30);
    group.add(gantry);

    // Stacked Shipping Containers (climbeable + conductive!)
    const contSpecs: [number, number, number, number, string][] = [
      [sx - 6, 0, sz - 4, 0x0284c7, 'c1'],
      [sx + 6, 0, sz - 4, 0xb91c1c, 'c2'],
      [sx - 6, 3.0, sz - 4, 0x047857, 'c3'],
      [sx - 6, 0, sz + 6, 0xd97706, 'c4'],
    ];
    for (const [cx, cy, cz, col, cid] of contSpecs) {
      const cMat = ctx.trackMat(
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.4 }),
      );
      const box = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(9.5, 3.0, 3.2)), cMat);
      box.position.set(cx, cy + 1.5, cz);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);
      addStaticBoxCollider(ctx, `ind-cont-${cid}`, cx, cy, cz, 9.5, 3.0, 3.2);

      // Register container as conductive electrical target!
      ctx.dynamicObjects.registerElectricalTarget({
        id: `elec-ind-cont-${cid}`,
        name: 'Steel Shipping Container',
        hitRadius: 3.5,
        chainRadiusBonus: 5.0,
        getWorldCenter: (out) => out.set(cx, cy + 1.5, cz),
      });
      ctx.trackElectrical(`elec-ind-cont-${cid}`);
    }

    // Dynamic & Destructible Telekinesis Crates & Barrels in Yard
    for (let i = 0; i < 6; i++) {
      const cx = sx - 16 + (i % 3) * 3.5;
      const cz = sz + 18 + Math.floor(i / 3) * 3.5;
      const crate = createCrate(propCtx, cx, 0, cz, 1.5, 1.2, 1.5, `ind-crate-${i}`);
      group.add(crate);
      ctx.trackProp(`ind-crate-${i}`);
      const barrel = createBarrel(propCtx, cx + 1.8, 0, cz + 0.4, 0x2563eb, `ind-barrel-${i}`);
      group.add(barrel);
      ctx.trackProp(`ind-barrel-${i}`);
    }
  }

  // Streetlights along Industrial roads (cleared for 3-lane expressway shoulder)
  for (let i = 0; i < 6; i++) {
    const lx = 340 + i * 70;
    group.add(createStreetlight(propCtx, lx, 0, -12.6, 0, `ind-lamp-${i}`));
    ctx.trackElectrical(`elec-ind-lamp-${i}`);
  }

  // Industrial road signs, barriers, dumpsters & safety cones (all Telekinesis-interactive)
  group.add(
    createRoadSign(propCtx, 431, 0, -14, 0, 'speed', 'ind-sign-speed-1'),
    createRoadSign(propCtx, 551, 0, -14, 0, 'stop', 'ind-sign-stop-1'),
    createJerseyBarrier(propCtx, 434, 0, -171, 0, 'ind-barrier-1'),
    createJerseyBarrier(propCtx, 450, 0, -171, 0, 'ind-barrier-2'),
    createJerseyBarrier(propCtx, 542, 0, 122, Math.PI / 2, 'ind-barrier-3'),
    createDumpster(propCtx, 612, 0, -142, 0, 'ind-dumpster-1'),
    createDumpster(propCtx, 536, 0, 134, Math.PI / 2, 'ind-dumpster-2'),
    createTrafficCone(propCtx, 438, 0, -168, 'ind-cone-1'),
    createTrafficCone(propCtx, 446, 0, -168, 'ind-cone-2'),
    createTrafficCone(propCtx, 540, 0, 118, 'ind-cone-3'),
    createTrafficCone(propCtx, 540, 0, 126, 'ind-cone-4'),
  );
  ctx.trackProp('ind-sign-speed-1');
  ctx.trackProp('ind-sign-stop-1');
  ctx.trackProp('ind-barrier-1');
  ctx.trackProp('ind-barrier-2');
  ctx.trackProp('ind-barrier-3');
  ctx.trackProp('ind-dumpster-1');
  ctx.trackProp('ind-dumpster-2');
  ctx.trackProp('ind-cone-1');
  ctx.trackProp('ind-cone-2');
  ctx.trackProp('ind-cone-3');
  ctx.trackProp('ind-cone-4');

  // 6. EXTRA LOGISTICS WAREHOUSES, TANK FARM, WORKER QUARTERS & PARKED TRUCKS
  {
    group.add(
      createIndustrialWarehouse(propCtx, 376, 0, -108, Math.PI / 2, 26, 9.5, 18, 0x64748b, 'ind-wh-1'),
      createIndustrialWarehouse(propCtx, 498, 0, -108, -Math.PI / 2, 28, 9.5, 18, 0x475569, 'ind-wh-2'),
      createIndustrialWarehouse(propCtx, 498, 0, 52, -Math.PI / 2, 28, 10, 20, 0x57534e, 'ind-wh-3'),
      createIndustrialWarehouse(propCtx, 622, 0, 48, Math.PI / 2, 30, 10, 20, 0x64748b, 'ind-wh-4'),
      createIndustrialWarehouse(propCtx, 730, 0, -68, Math.PI, 28, 11, 20, 0x4b5563, 'ind-wh-5'),
      createRoadsideStation(propCtx, 368, 0, 28, Math.PI, 0xd97706, 'ind-fuel-stop'),
      createTownhouseRow(propCtx, 355, 0, 92, Math.PI / 2, 3, 'ind-worker-row-1'),
      createTownhouseRow(propCtx, 355, 0, 148, Math.PI / 2, 3, 'ind-worker-row-2'),
      createBillboard(propCtx, 326, 0, -16, Math.PI * 0.25, 0x1c120b, 0xf97316, 'ind-bb-1'),
      createParkBench(propCtx, 456, 0, -180, Math.PI, 'ind-bench-1'),
      createParkedCar(propCtx, 392, 0, -96, 0, 0x475569, 'ind-truck-1', 'truck'),
      createParkedCar(propCtx, 512, 0, 68, Math.PI / 2, 0xd97706, 'ind-truck-2', 'truck'),
      createParkedCar(propCtx, 634, 0, 32, -Math.PI / 2, 0xf8fafc, 'ind-van-1', 'van'),
      createParkedCar(propCtx, 376, 0, 14, Math.PI / 2, 0x1e40af, 'ind-car-1', 'sedan'),
      createParkedCar(propCtx, 454, 0, -172, Math.PI, 0x334155, 'ind-suv-1', 'suv'),
      createParkedCar(propCtx, 718, 0, -48, 0, 0x991b1b, 'ind-truck-3', 'truck'),
    );
    ctx.trackProp('ind-truck-1');
    ctx.trackProp('ind-truck-2');
    ctx.trackProp('ind-van-1');
    ctx.trackProp('ind-car-1');

    // Cylindrical Chemical / Oil Storage Tank Farm (x=735, z=-150)
    for (let tx = 0; tx < 2; tx++) {
      for (let tz = 0; tz < 2; tz++) {
        const cx = 724 + tx * 22;
        const cz = -168 + tz * 22;
        const tank = new THREE.Mesh(
          ctx.trackGeo(new THREE.CylinderGeometry(7.2, 7.2, 11, 18)),
          ctx.materials.scifiWhitePanel,
        );
        tank.position.set(cx, 5.5, cz);
        tank.castShadow = true;
        tank.receiveShadow = true;
        const rim = new THREE.Mesh(
          ctx.trackGeo(new THREE.TorusGeometry(7.25, 0.22, 6, 18)),
          ctx.materials.killaRedEmissive,
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(cx, 10.6, cz);
        group.add(tank, rim);
        addStaticBoxCollider(ctx, `ind-tank-${tx}-${tz}`, cx, 0, cz, 14.4, 11, 14.4);
      }
    }

    // Perimeter trees & hardy scrub around Industrial outskirts
    const indTrees: InstancedTreePlacement[] = [];
    for (let i = 0; i < 36; i++) {
      const side = i % 3;
      const px = side === 0 ? 316 : side === 1 ? 785 : 330 + i * 12;
      const pz = side === 2 ? -245 : -240 + (i % 12) * 38;
      if (Math.abs(pz) < 18 || Math.abs(pz + 42) < 16) continue;
      indTrees.push({ x: px, y: 0, z: pz, scale: 0.95 + (i % 3) * 0.12, rotY: i * 0.7 });
    }
    group.add(createInstancedTrees(propCtx, 'deciduous', indTrees));
    group.add(createInstancedShrubs(propCtx, indTrees, 0x4d6b3c));
  }

  const vaultTarget = ctx.dynamicObjects
    .getElectricalTargets()
    .find((t) => t.id === 'elec-ind-vault-pylon');

  return {
    id: 'industrial',
    group,
    colliderIds: [],
    propIds: [],
    electricalIds: [],
    doorIds: [],
    subsurfaceZoneIds: [],
    npcSpecs: [
      { id: 'ind-npc-1', x: 462, z: -180, yaw: 0, role: 'talker' },
      { id: 'ind-npc-1b', x: 463.2, z: -180, yaw: Math.PI, role: 'talker' },
      { id: 'ind-npc-2', x: 545, z: 120, yaw: Math.PI / 2, role: 'phone' },
      { id: 'ind-npc-sit-1', x: 456, z: -179.9, yaw: Math.PI, role: 'sitter' },
      {
        id: 'ind-npc-3',
        x: 446,
        z: 30,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.6,
        waypoints: [
          { x: 448, z: 12 },
          { x: 448, z: 95 },
          { x: 452, z: 95 },
          { x: 452, z: 12 },
        ],
      },
      {
        id: 'ind-npc-4',
        x: 568,
        z: -60,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.55,
        waypoints: [
          { x: 568, z: -120 },
          { x: 568, z: 60 },
          { x: 572, z: 60 },
          { x: 572, z: -120 },
        ],
      },
      {
        id: 'ind-npc-5',
        x: 374,
        z: 96,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: 374, z: 45 },
          { x: 374, z: 160 },
          { x: 380, z: 160 },
          { x: 380, z: 45 },
        ],
      },
      { id: 'ind-npc-6', x: 386, z: -92, yaw: 1.2, role: 'talker' },
      { id: 'ind-npc-7', x: 387.2, z: -92, yaw: -1.8, role: 'talker' },
      { id: 'ind-npc-8', x: 610, z: 58, yaw: -0.6, role: 'phone' },
      { id: 'ind-npc-9', x: 382, z: 22, yaw: 0.4, role: 'talker' },
      { id: 'ind-npc-10', x: 690, z: -30, yaw: Math.PI, role: 'phone' },
      {
        id: 'ind-npc-11',
        x: 490,
        z: -10,
        yaw: Math.PI / 2,
        role: 'walker',
        walkSpeed: 1.65,
        waypoints: [
          { x: 460, z: -10 },
          { x: 550, z: -10 },
          { x: 550, z: -14 },
          { x: 460, z: -14 },
        ],
      },
    ],
    trafficRoutes: [
      {
        id: 'ind-freight-loop',
        waypoints: [
          { x: 443, z: -140 },
          { x: 563, z: -140 },
          { x: 563, z: 100 },
          { x: 443, z: 100 },
        ],
        vehicles: [
          { kind: 'truck', color: 0xd97706, maxSpeed: 8.8, wpStart: 0 },
          { kind: 'van', color: 0xe2e8f0, maxSpeed: 9.2, wpStart: 1 },
          { kind: 'suv', color: 0x334155, maxSpeed: 9.6, wpStart: 2 },
        ],
      },
      {
        id: 'ind-east-ring',
        waypoints: [
          { x: 557, z: -3.5 },
          { x: 683, z: -3.5 },
          { x: 683, z: 112 },
          { x: 677, z: 112 },
          { x: 677, z: 3.5 },
          { x: 557, z: 3.5 },
        ],
        vehicles: [
          { kind: 'truck', color: 0x991b1b, maxSpeed: 9.0, wpStart: 0 },
          { kind: 'sedan', color: 0x1e3a8a, maxSpeed: 10.8, wpStart: 3 },
        ],
      },
    ],
    encounterZones: [
      {
        id: 'zone-ind-power',
        label: 'Substation Enforcers',
        center: { x: 442, y: 0.2, z: -135 },
        patrolPoints: [
          { x: 425, y: 0.2, z: -135 },
          { x: 460, y: 0.2, z: -135 },
          { x: 460, y: 0.2, z: -110 },
        ],
        composition: ['standard', 'heavy'],
        respawnInterval: 26,
      },
      {
        id: 'zone-ind-yard',
        label: 'Shipping Yard Raiders',
        center: { x: 560, y: 0.2, z: 105 },
        patrolPoints: [
          { x: 540, y: 0.2, z: 95 },
          { x: 580, y: 0.2, z: 95 },
          { x: 580, y: 0.2, z: 120 },
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 28,
      },
    ],
    onUpdate: (dt) => {
      if (!vaultGateOpen && vaultTarget && vaultTarget.overloadTimer > 0) {
        vaultGateOpen = true;
        ctx.collision.setBoxEnabled('ind-substation-gate', false);
      }
      const targetY = vaultGateOpen ? -1.8 : 1.6;
      vaultGateY = THREE.MathUtils.damp(vaultGateY, targetY, 6, dt);
      vaultGateMesh.position.y = vaultGateY;
    },
    dispose: () => {},
  };
}
