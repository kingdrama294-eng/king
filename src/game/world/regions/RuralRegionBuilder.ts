import * as THREE from 'three';
import {
  createRoadsideStation,
  createSuburbanHouse,
} from '../CityBuildings';
import {
  createBarrel,
  createBillboard,
  createBoulder,
  createCrate,
  createInstancedFences,
  createInstancedRocks,
  createInstancedShrubs,
  createInstancedTrees,
  createParkBench,
  createParkedCar,
  createPicnicTable,
  createRoadSign,
  createStreetlight,
  createTrashBin,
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

export function buildRuralRegion(ctx: RegionBuildContext): BuiltRegionContent {
  const group = new THREE.Group();
  group.name = 'Region_Rural';

  const propCtx: PropBuilderContext = {
    materials: ctx.materials,
    collision: ctx.collision,
    dynamicObjects: ctx.dynamicObjects,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
  };

  // 1. Rolling Green Pasture & Riverbed Terrain Patch
  const terrain = createTerrainPatch(
    ctx,
    -900,
    -280,
    -470,
    230,
    56,
    60,
    (x, y, z, out) => {
      const creekCenter = -420 + Math.sin(z * 0.015) * 26;
      const dCreek = Math.abs(x - creekCenter);
      if (dCreek < 15 && y < -0.5) {
        out.setHex(0x8c7b65); // Riverbed pebble/sand
      } else if (x < -640 && x > -760 && z < -180 && z > -290) {
        out.setHex(0x6b563a); // Tilled farmland soil
      } else if (y > 4.5) {
        out.setHex(0x4b743c); // Upland grass
      } else {
        out.setHex(0x5b8a47); // Meadow green
      }
    },
    -0.02,
  );
  group.add(terrain);

  // 2. Silver Creek Winding River Surface (y = -0.9)
  const riverPoints: THREE.Vector3[] = [];
  for (let z = -450; z <= 210; z += 30) {
    const rx = -420 + Math.sin(z * 0.015) * 26;
    riverPoints.push(new THREE.Vector3(rx, -0.88, z));
  }
  const riverMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e6b82,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
    }),
  );
  for (let i = 0; i < riverPoints.length - 1; i++) {
    const a = riverPoints[i];
    const b = riverPoints[i + 1];
    const len = a.distanceTo(b) + 4;
    const seg = new THREE.Mesh(ctx.trackGeo(new THREE.PlaneGeometry(24, len)), riverMat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
    seg.position.set((a.x + b.x) * 0.5, -0.88, (a.z + b.z) * 0.5);
    group.add(seg);
  }

  // 3. STEEL TRUSS RIVER BRIDGE (spanning Silver Creek at x=-420, z=0)
  {
    const bx = -420;
    const bz = 0;
    const bridgeDeck = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(64, 0.5, 13)),
      ctx.materials.asphalt,
    );
    bridgeDeck.position.set(bx, 0.35, bz);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    group.add(bridgeDeck);
    addStaticBoxCollider(ctx, 'rural-bridge-deck', bx, -0.1, bz, 64, 0.7, 13, {
      blockCamera: false,
      tag: 'bridge',
    });

    // Composite truss side rails & overhead arch beams with neon lime guide strips
    const trussGeo = ctx.trackGeo(new THREE.BoxGeometry(62, 1.2, 0.4));
    for (const tz of [-6.3, 6.3]) {
      const rail = new THREE.Mesh(trussGeo, ctx.materials.scifiNavyPanel);
      rail.position.set(bx, 1.2, tz);
      rail.castShadow = true;
      const railTrim = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(62, 0.18, 0.44)),
        ctx.materials.neonLime,
      );
      railTrim.position.set(bx, 1.85, tz);
      group.add(rail, railTrim);
      addStaticBoxCollider(ctx, `rural-bridge-rail-${tz}`, bx, 0.6, tz, 62, 1.2, 0.5);
    }
    for (const ax of [-20, 0, 20]) {
      const postL = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(0.6, 5.8, 0.6)),
        ctx.materials.scifiNavyPanel,
      );
      postL.position.set(bx + ax, 3.5, -6.2);
      const postR = postL.clone();
      postR.position.z = 6.2;
      const topBeam = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(0.8, 0.7, 13)),
        ctx.materials.scifiNavyPanel,
      );
      topBeam.position.set(bx + ax, 6.5, 0);
      const beamTrim = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(0.86, 0.16, 13.1)),
        ctx.materials.neonLime,
      );
      beamTrim.position.set(bx + ax, 6.88, 0);
      group.add(postL, postR, topBeam, beamTrim);
      addStaticBoxCollider(ctx, `rural-bridge-arch-${ax}`, bx + ax, 6.15, 0, 1.2, 0.7, 13, {
        blockCamera: false,
        tag: 'bridge-arch',
      });
    }
  }

  // 4. OAKRIDGE VILLAGE SQUARE (x=-545, z=-85)
  const townPadY = getTerrainHeight(-545, -85);
  const dirtMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.95 }),
  );
  const redBarnMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x992b24, roughness: 0.82 }),
  );
  const timberMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.85 }),
  );

  // Town road & Dirt path to Farmstead are now rendered continuously by RoadNetwork from PHONIX_ROAD_GRAPH.

  const createCottage = (cx: number, cz: number, rotY: number, wallColor: number, id: string) => {
    const cy = getTerrainHeight(cx, cz);
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    cGroup.rotation.y = rotY;

    const wMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85 }),
    );
    const body = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(9.5, 4.4, 8)), wMat);
    body.position.y = 2.2;
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);

    const roof = new THREE.Mesh(ctx.trackGeo(new THREE.ConeGeometry(7.2, 3.2, 4)), timberMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.9;
    roof.castShadow = true;
    cGroup.add(roof);

    const porch = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(5, 0.25, 2.2)), ctx.materials.woodBench);
    porch.position.set(0, 0.15, 5.1);
    cGroup.add(porch);

    group.add(cGroup);
    addStaticBoxCollider(ctx, `rural-${id}`, cx, cy, cz, 9.6, 5.0, 8.2);
  };

  // Town Hall + Hinged Door
  createCottage(-562, -85, Math.PI / 2, 0xe2e8f0, 'town-hall');
  group.add(
    createHingedDoor(
      ctx,
      'door-rural-townhall',
      'Oakridge Town Hall Door',
      -557.0,
      getTerrainHeight(-562, -85),
      -85,
      Math.PI / 2,
      0x92400e,
    ),
  );
  createCottage(-562, -112, Math.PI / 2, 0xfef3c7, 'general-store');
  createCottage(-526, -80, -Math.PI / 2, 0xdbeafe, 'village-clinic');
  createCottage(-562, -52, Math.PI / 2, 0xf1f5f9, 'cottage-2');

  // 5. REDWOOD VALLEY FARMSTEAD: BARN, SILOS, WINDMILL & HAY BALES (x=-690, z=-245)
  const fy = getTerrainHeight(-690, -245);
  {
    const bx = -690;
    const bz = -245;

    const barn = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(16, 7.5, 20)), redBarnMat);
    barn.position.set(bx, fy + 3.75, bz);
    barn.castShadow = true;
    barn.receiveShadow = true;
    group.add(barn);

    const barnRoof = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(0.1, 10.2, 20.5, 3)),
      ctx.materials.concreteDark,
    );
    barnRoof.rotation.x = Math.PI / 2;
    barnRoof.position.set(bx, fy + 9.4, bz);
    barnRoof.castShadow = true;
    group.add(barnRoof);
    addStaticBoxCollider(ctx, 'rural-barn', bx, fy, bz, 16, 8.5, 20);
    group.add(
      createHingedDoor(
        ctx,
        'door-rural-barn',
        'Farm Barn Door',
        bx,
        fy,
        bz + 10.2,
        0,
        0x7f1d1d,
      ),
    );

    // Twin Agri-Tech Grain Silos
    for (const sz of [bz - 5, bz + 5]) {
      const silo = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 13, 14)),
        ctx.materials.scifiWhitePanel,
      );
      silo.position.set(bx - 12, fy + 6.5, sz);
      silo.castShadow = true;
      const siloCollar = new THREE.Mesh(
        ctx.trackGeo(new THREE.TorusGeometry(3.26, 0.14, 6, 14)),
        ctx.materials.neonLime,
      );
      siloCollar.rotation.x = Math.PI / 2;
      siloCollar.position.set(bx - 12, fy + 11.8, sz);
      group.add(silo, siloCollar);
    }
    addStaticBoxCollider(ctx, 'rural-silo-1', bx - 12, fy, bz - 5, 6.4, 13, 6.4);
    addStaticBoxCollider(ctx, 'rural-silo-2', bx - 12, fy, bz + 5, 6.4, 13, 6.4);
  }

  // Farm Windmill at (-690, -268) with rotating blades + rooftop platform
  const wmBlades = new THREE.Group();
  wmBlades.userData.noMerge = true;
  {
    const wx = -690;
    const wz = -268;
    const wy = getTerrainHeight(wx, wz);
    const tower = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(1.3, 2.8, 14, 8)),
      ctx.materials.scifiWhitePanel,
    );
    tower.position.set(wx, wy + 7, wz);
    tower.castShadow = true;
    group.add(tower);

    const platform = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(3.8, 0.4, 3.8)),
      ctx.materials.scifiNavyPanel,
    );
    platform.position.set(wx, wy + 14.2, wz);
    group.add(platform);
    addStaticBoxCollider(ctx, 'rural-windmill', wx, wy, wz, 4.2, 14.4, 4.2);

    wmBlades.position.set(wx, wy + 13.0, wz + 1.8);
    const bladeGeo = ctx.trackGeo(new THREE.BoxGeometry(0.45, 5.2, 0.12));
    for (let b = 0; b < 4; b++) {
      const pivot = new THREE.Group();
      pivot.rotation.z = (b * Math.PI) / 2;
      const blade = new THREE.Mesh(bladeGeo, ctx.materials.scifiWhitePanel);
      blade.position.y = 2.6;
      pivot.add(blade);
      wmBlades.add(pivot);
    }
    group.add(wmBlades);
  }

  // Hay Bales (Telekinesis-liftable & destructible!)
  const hayMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.92 }),
  );
  for (let h = 0; h < 6; h++) {
    const hx = -668 + (h % 3) * 3.0;
    const hz = -238 + Math.floor(h / 3) * 3.0;
    const hy = getTerrainHeight(hx, hz);
    const hayGroup = new THREE.Group();
    hayGroup.position.set(hx, hy, hz);
    const bale = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 1.35, 12)),
      hayMat,
    );
    bale.rotation.z = Math.PI / 2;
    bale.position.y = 0.75;
    bale.castShadow = true;
    hayGroup.add(bale);
    group.add(hayGroup);

    const colId = `rural-hay-${h}`;
    addStaticBoxCollider(ctx, colId, hx, hy, hz, 1.5, 1.5, 1.5, {
      blockCamera: false,
      tag: 'hay',
    });
    ctx.dynamicObjects.registerProp({
      id: `prop-rural-hay-${h}`,
      name: 'Golden Hay Bale',
      mesh: hayGroup,
      colliderIds: [colId],
      width: 1.5,
      height: 1.5,
      depth: 1.5,
      weight: 0.9,
      weightLabel: 'Light',
      liftCost: 7,
      holdCostPerSec: 2.2,
      destructible: { health: 30, debrisColor: 0xeab308 },
    });
    ctx.trackProp(`prop-rural-hay-${h}`);
  }

  // 6. Pine Grove & Rural Trees via InstancedMesh (2-tiered foliage crowns)
  const trunkGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 4.0, 7));
  const crownGeo = ctx.trackGeo(new THREE.ConeGeometry(2.45, 4.6, 8));
  const upperCrownGeo = ctx.trackGeo(new THREE.ConeGeometry(1.75, 4.0, 8));
  const treeSpots: [number, number, number][] = [];
  for (let i = 0; i < 65; i++) {
    const tx = -830 + ((i * 137) % 480);
    const tz = -420 + ((i * 211) % 580);
    // Keep away from river, highway, and town square
    if (Math.abs(tz) < 20) continue;
    if (Math.hypot(tx - -545, tz - -85) < 60) continue;
    if (Math.hypot(tx - -690, tz - -245) < 48) continue;
    if (Math.abs(tx - (-420 + Math.sin(tz * 0.015) * 26)) < 26) continue;
    treeSpots.push([tx, tz, 0.85 + (i % 5) * 0.14]);
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, ctx.materials.bark, treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, ctx.materials.foliageDeep, treeSpots.length);
  const upperCrowns = new THREE.InstancedMesh(upperCrownGeo, ctx.materials.foliageMid, treeSpots.length);
  const dummy = new THREE.Object3D();
  treeSpots.forEach(([tx, tz, sc], i) => {
    const ty = getTerrainHeight(tx, tz);
    dummy.position.set(tx, ty + 2 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 4.9 * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 7.2 * sc, tz);
    dummy.updateMatrix();
    upperCrowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  upperCrowns.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  upperCrowns.computeBoundingSphere();
  group.add(trunks, crowns, upperCrowns);

  // Town streetlights, crates, bench, signs, bin & field boulders
  const rockY1 = getTerrainHeight(-458, -16);
  const rockY2 = getTerrainHeight(-655, -225);
  group.add(
    createStreetlight(propCtx, -553, townPadY, -95, Math.PI / 2, 'rural-lamp-1'),
    createStreetlight(propCtx, -537, townPadY, -75, -Math.PI / 2, 'rural-lamp-2'),
    createParkBench(propCtx, -552, townPadY, -74, Math.PI / 2, 'rural-bench-1'),
    createCrate(propCtx, -555, townPadY, -104, 1.4, 1.0, 1.4, 'rural-crate-1'),
    createTrashBin(propCtx, -552, townPadY, -78, 'rural-bin-1'),
    createRoadSign(propCtx, -536, townPadY, -62, 0, 'stop', 'rural-sign-stop'),
    createRoadSign(propCtx, -536, townPadY, -118, Math.PI, 'speed', 'rural-sign-speed'),
    createBoulder(propCtx, -458, rockY1, -16, 1.05, 'rural-boulder-1'),
    createBoulder(propCtx, -655, rockY2, -225, 1.25, 'rural-boulder-2'),
  );
  ctx.trackElectrical('elec-rural-lamp-1');
  ctx.trackElectrical('elec-rural-lamp-2');
  ctx.trackProp('rural-bench-1');
  ctx.trackProp('rural-crate-1');
  ctx.trackProp('rural-bin-1');
  ctx.trackProp('rural-sign-stop');
  ctx.trackProp('rural-sign-speed');
  ctx.trackProp('rural-boulder-1');
  ctx.trackProp('rural-boulder-2');

  // 7. EXPANDED OAKRIDGE VILLAGE, COUNTRY STATION, SECOND FARMSTEAD, FENCES & ORCHARDS
  {
    const ruralHouses: [number, number, number, number, number][] = [
      [-564, -142, Math.PI / 2, 0xfef3c7, 0x7c2d12],
      [-564, -172, Math.PI / 2, 0xe0f2fe, 0x334155],
      [-524, -142, -Math.PI / 2, 0xdcfce7, 0x475569],
      [-524, -172, -Math.PI / 2, 0xffedd5, 0x78350f],
      [-524, -46, -Math.PI / 2, 0xf1f5f9, 0x3f3f46],
      [-592, -85, 0, 0xfef9c3, 0x7c2d12],
      [-592, -45, 0, 0xe2e8f0, 0x334155],
      [-495, -75, Math.PI, 0xfce7f3, 0x475569],
      [-605, 34, 0, 0xdbeafe, 0x78350f],
      [-645, 42, 0, 0xfef3c7, 0x3f3f46],
    ];
    ruralHouses.forEach(([hx, hz, rot, wCol, rCol], idx) => {
      const hy = getTerrainHeight(hx, hz);
      group.add(
        createSuburbanHouse(propCtx, hx, hy, hz, rot, wCol, rCol, `rural-house-${idx}`, idx % 2 === 0),
      );
    });

    // Roadside Fuel Station near Main St & Highway junction (General Store hosted enterable in CityShopSystem)
    const stY = getTerrainHeight(-514, 24);
    const picY = getTerrainHeight(-468, 28);
    group.add(
      createRoadsideStation(propCtx, -514, stY, 24, Math.PI, 0x16a34a, 'rural-fuel-station'),
      createBillboard(propCtx, -352, getTerrainHeight(-352, -16), -16, Math.PI * 0.35, 0x0f291e, 0x39ff14, 'rural-bb-1'),
      createPicnicTable(propCtx, -468, picY, 28, 0.2, 'rural-picnic-1'),
      createPicnicTable(propCtx, -468, picY, 35, -0.1, 'rural-picnic-2'),
      createParkBench(propCtx, -460, picY, 22, -Math.PI / 2, 'rural-creek-bench'),
      createParkedCar(propCtx, -534, townPadY, -66, 0, 0x3f6212, 'rural-truck-1', 'truck'),
      createParkedCar(propCtx, -556, townPadY, -126, Math.PI, 0xb45309, 'rural-car-1', 'suv'),
      createParkedCar(propCtx, -514, getTerrainHeight(-514, 18), 18, Math.PI / 2, 0x1e40af, 'rural-car-2', 'sedan'),
      createParkedCar(propCtx, -674, fy, -244, 0, 0x991b1b, 'rural-farm-truck', 'truck'),
      createBarrel(propCtx, -672, fy, -252, 0xb91c1c, 'rural-farm-barrel-1'),
      createCrate(propCtx, -670, fy, -252, 1.5, 1.1, 1.5, 'rural-farm-crate-1'),
    );
    ctx.trackProp('rural-picnic-1');
    ctx.trackProp('rural-picnic-2');
    ctx.trackProp('rural-truck-1');
    ctx.trackProp('rural-car-1');
    ctx.trackProp('rural-farm-truck');

    // Second South-West Valley Homestead Barn + Silo (x=-735, z=85)
    const bx2 = -735;
    const bz2 = 85;
    const by2 = getTerrainHeight(bx2, bz2);
    const barn2 = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(14, 6.8, 18)), redBarnMat);
    barn2.position.set(bx2, by2 + 3.4, bz2);
    barn2.castShadow = true;
    barn2.receiveShadow = true;
    const roof2 = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(0.1, 9.0, 18.5, 3)),
      ctx.materials.concreteDark,
    );
    roof2.rotation.x = Math.PI / 2;
    roof2.position.set(bx2, by2 + 8.4, bz2);
    addStaticBoxCollider(ctx, 'rural-barn-2-roof', bx2, by2 + 6.8, bz2, 12, 3.2, 18.2);
    const silo3 = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(2.8, 2.8, 11.5, 12)),
      ctx.materials.scifiWhitePanel,
    );
    silo3.position.set(bx2 + 11, by2 + 5.75, bz2 - 4);
    silo3.castShadow = true;
    const silo3Collar = new THREE.Mesh(
      ctx.trackGeo(new THREE.TorusGeometry(2.86, 0.12, 6, 12)),
      ctx.materials.neonLime,
    );
    silo3Collar.rotation.x = Math.PI / 2;
    silo3Collar.position.set(bx2 + 11, by2 + 10.4, bz2 - 4);
    group.add(barn2, roof2, silo3, silo3Collar);
    addStaticBoxCollider(ctx, 'rural-barn-2', bx2, by2, bz2, 14, 8.0, 18);
    addStaticBoxCollider(ctx, 'rural-silo-3', bx2 + 11, by2, bz2 - 4, 5.6, 11.5, 5.6);

    // Split-rail pasture fences lining Oakridge outskirts & farmsteads
    const fenceSegs: { x: number; y: number; z: number; rotY: number; len?: number }[] = [];
    for (let fx = -735; fx <= -645; fx += 6) {
      fenceSegs.push({ x: fx, y: getTerrainHeight(fx, -210), z: -210, rotY: 0, len: 5.8 });
      fenceSegs.push({ x: fx, y: getTerrainHeight(fx, -285), z: -285, rotY: 0, len: 5.8 });
    }
    for (let fz = -180; fz <= -30; fz += 6) {
      fenceSegs.push({ x: -576, y: getTerrainHeight(-576, fz), z: fz, rotY: Math.PI / 2, len: 5.8 });
      fenceSegs.push({ x: -512, y: getTerrainHeight(-512, fz), z: fz, rotY: Math.PI / 2, len: 5.8 });
    }
    group.add(createInstancedFences(propCtx, fenceSegs, 0x7c5b3e));

    // Deciduous orchards, shrubs, and field stones
    const orchard: InstancedTreePlacement[] = [];
    for (let i = 0; i < 48; i++) {
      const ox = -790 + ((i * 97) % 440);
      const oz = -380 + ((i * 149) % 520);
      if (Math.abs(oz) < 20 || Math.hypot(ox + 545, oz + 85) < 55) continue;
      if (Math.abs(ox - (-420 + Math.sin(oz * 0.015) * 26)) < 24) continue;
      orchard.push({ x: ox, y: getTerrainHeight(ox, oz), z: oz, scale: 0.9 + (i % 4) * 0.14, rotY: i * 0.5 });
    }
    group.add(createInstancedTrees(propCtx, 'deciduous', orchard));
    group.add(createInstancedShrubs(propCtx, orchard, 0x4d803d));
    group.add(createInstancedRocks(propCtx, orchard.slice(0, 22), 0x78716c));
  }

  return {
    id: 'rural',
    group,
    colliderIds: [],
    propIds: [],
    electricalIds: [],
    doorIds: [],
    subsurfaceZoneIds: [],
    npcSpecs: [
      { id: 'rural-npc-1', x: -552, z: -85, yaw: Math.PI / 2, role: 'talker' },
      { id: 'rural-npc-1b', x: -550.8, z: -85, yaw: -Math.PI / 2, role: 'talker' },
      { id: 'rural-npc-2', x: -535, z: -90, yaw: -Math.PI / 2, role: 'phone' },
      { id: 'rural-npc-sit-1', x: -552.1, z: -74, yaw: Math.PI / 2, role: 'sitter' },
      { id: 'rural-npc-sit-2', x: -460.1, z: 22, yaw: -Math.PI / 2, role: 'sitter' },
      {
        id: 'rural-npc-3',
        x: -545,
        z: -60,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.45,
        waypoints: [
          { x: -540, z: -165 },
          { x: -540, z: -30 },
          { x: -550, z: -30 },
          { x: -550, z: -165 },
        ],
      },
      {
        id: 'rural-npc-4',
        x: -536,
        z: -120,
        yaw: Math.PI,
        role: 'walker',
        walkSpeed: 1.55,
        waypoints: [
          { x: -536, z: -40 },
          { x: -536, z: -175 },
          { x: -538.5, z: -175 },
          { x: -538.5, z: -40 },
        ],
      },
      {
        id: 'rural-npc-5',
        x: -679,
        z: -245,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.4,
        waypoints: [
          { x: -680, z: -260 },
          { x: -677, z: -260 },
          { x: -677, z: -228 },
          { x: -680, z: -228 },
        ],
      },
      { id: 'rural-npc-6', x: -522, z: 16, yaw: 0.4, role: 'talker' },
      { id: 'rural-npc-7', x: -520.8, z: 16, yaw: -2.6, role: 'talker' },
      { id: 'rural-npc-8', x: -535, z: -22, yaw: -Math.PI / 2, role: 'phone' },
      { id: 'rural-npc-9', x: -692, z: -232, yaw: 0, role: 'talker' },
      { id: 'rural-npc-10', x: -468, z: 32, yaw: 1.2, role: 'phone' },
    ],
    trafficRoutes: [
      {
        id: 'rural-valley-road',
        waypoints: [
          { x: -547.5, y: townPadY, z: -185 },
          { x: -547.5, y: townPadY, z: 3.5 },
          { x: -330, y: 0.4, z: 3.5 },
          { x: -330, y: 0.4, z: -3.5 },
          { x: -542.5, y: townPadY, z: -3.5 },
          { x: -542.5, y: townPadY, z: -185 },
        ],
        vehicles: [
          { kind: 'truck', color: 0x3f6212, maxSpeed: 8.8, wpStart: 0 },
          { kind: 'sedan', color: 0x1e40af, maxSpeed: 10.2, wpStart: 2 },
          { kind: 'van', color: 0xfef3c7, maxSpeed: 9.2, wpStart: 4 },
        ],
      },
    ],
    encounterZones: [
      {
        id: 'zone-rural-farm',
        label: 'Backroad Marauders',
        center: { x: -660, y: fy + 0.5, z: -210 },
        patrolPoints: [
          { x: -670, y: fy + 0.5, z: -200 },
          { x: -645, y: fy + 0.5, z: -225 },
        ],
        composition: ['standard', 'standard'],
        respawnInterval: 30,
      },
    ],
    onUpdate: (dt) => {
      wmBlades.rotation.z += dt * 1.1;
    },
    dispose: () => {},
  };
}
