import * as THREE from 'three';
import { createRetailPodium, createSuburbanHouse } from '../CityBuildings';
import {
  createBarrel,
  createBillboard,
  createBoulder,
  createCafeTableSet,
  createCrate,
  createInstancedBeachSets,
  createInstancedRocks,
  createInstancedShrubs,
  createInstancedTrees,
  createParkBench,
  createParkedCar,
  createPicnicTable,
  createRoadSign,
  createStreetlight,
  createStreetTree,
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
import { getTerrainHeight, WATER_SURFACE_Y } from '../TerrainHeight';

export function buildCoastalRegion(ctx: RegionBuildContext): BuiltRegionContent {
  const group = new THREE.Group();
  group.name = 'Region_Coastal';

  const propCtx: PropBuilderContext = {
    materials: ctx.materials,
    collision: ctx.collision,
    dynamicObjects: ctx.dynamicObjects,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
  };

  // 1. Coastal Heightfield Terrain (Green Bluff -> Golden Sandy Beach -> Seabed)
  const terrain = createTerrainPatch(
    ctx,
    -900,
    -60,
    210,
    900,
    60,
    56,
    (_x, y, z, out) => {
      if (y < WATER_SURFACE_Y + 0.4) {
        out.setHex(0xc2a97e); // Submerged / wet sand
      } else if (z > 465 && y < 3.5) {
        out.setHex(0xe5cfa3); // Dry golden beach sand
      } else if (y > 6.5) {
        out.setHex(0x6e736b); // Sea cliff rock
      } else {
        out.setHex(0x4c7848); // Coastal turf grass
      }
    },
    -0.02,
  );
  group.add(terrain);

  // 2. Animated PBR Sapphire Ocean Water Surface
  const waterUniforms = { uTime: { value: 0 } };
  const waterMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e7490,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 1.35,
    }),
  );
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.x * 0.08 + uTime * 1.9) * 0.16 + cos(position.z * 0.11 + uTime * 1.4) * 0.12;`,
      );
  };

  const oceanGeo = ctx.trackGeo(new THREE.PlaneGeometry(920, 520, 48, 32));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, waterMat);
  oceanMesh.userData.noMerge = true;
  oceanMesh.position.set(-480, WATER_SURFACE_Y, 720);
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Coastal Promenade Highway collider (surface rendered continuously by RoadNetwork)
  addStaticBoxCollider(ctx, 'coast-promenade-road', -450, 0, 446, 520, 0.96, 16, {
    blockCamera: false,
    tag: 'road',
  });

  // 4. MERIDIAN PORT HARBOR & SMART MARINA PIERS (x=-395, z=515..645)
  const pierDeckY = 1.4;
  const harborQuay = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(95, 2.6, 36)),
    ctx.materials.scifiCharcoal,
  );
  harborQuay.position.set(-395, pierDeckY - 1.3, 520);
  harborQuay.receiveShadow = true;
  const quayEdgeTrim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(95, 0.24, 0.35)),
    ctx.materials.neonCyan,
  );
  quayEdgeTrim.position.set(-395, pierDeckY - 0.1, 537.8);
  group.add(harborQuay, quayEdgeTrim);
  addStaticBoxCollider(ctx, 'coast-quay', -395, -1.2, 520, 95, 2.6, 36, {
    blockCamera: false,
    tag: 'pier',
  });

  // Two jutting smart-composite shipping piers with cyan safety edge rails
  for (const px of [-422, -372]) {
    const pier = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(12, 0.6, 115)),
      ctx.materials.scifiNavyPanel,
    );
    pier.position.set(px, pierDeckY - 0.3, 595);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
    for (const side of [-5.8, 5.8]) {
      const railTrim = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.16, 114)),
        ctx.materials.neonCyan,
      );
      railTrim.position.set(px + side, pierDeckY + 0.02, 595);
      group.add(railTrim);
    }
    addStaticBoxCollider(ctx, `coast-pier-${px}`, px, 0, 595, 12, pierDeckY, 115, {
      blockCamera: false,
      tag: 'pier',
    });
  }

  // Harbor Dockmaster Office with Hinged Door
  const dockOffice = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(14, 5.2, 10)),
    ctx.materials.scifiWhitePanel,
  );
  dockOffice.position.set(-360, pierDeckY + 2.6, 514);
  dockOffice.castShadow = true;
  const dockOfficeRim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(14.3, 0.28, 10.3)),
    ctx.materials.neonCyan,
  );
  dockOfficeRim.position.set(-360, pierDeckY + 5.1, 514);
  group.add(dockOffice, dockOfficeRim);
  addStaticBoxCollider(ctx, 'coast-dock-office', -360, pierDeckY, 514, 14, 5.2, 10);
  group.add(
    createHingedDoor(
      ctx,
      'door-coast-harbor',
      'Harbor Office Door',
      -360,
      pierDeckY,
      519.2,
      0,
      0x0369a1,
    ),
  );

  // Cargo Boat & Sailboats bobbing in Harbor
  const boats: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
  const buildBoat = (
    bx: number,
    bz: number,
    length: number,
    colorHex: number,
    withSail: boolean,
  ) => {
    const boat = new THREE.Group();
    boat.userData.noMerge = true;
    boat.position.set(bx, WATER_SURFACE_Y + 0.15, bz);
    const hullMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.2 }),
    );
    const hull = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(length * 0.34, 1.4, length)),
      hullMat,
    );
    hull.position.y = 0.5;
    hull.castShadow = true;
    boat.add(hull);

    const cabin = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(length * 0.24, 1.5, length * 0.35)),
      ctx.materials.concreteLight,
    );
    cabin.position.set(0, 1.8, -length * 0.12);
    cabin.castShadow = true;
    boat.add(cabin);

    if (withSail) {
      const mast = new THREE.Mesh(
        ctx.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 8.5, 8)),
        ctx.materials.brushedAluminum,
      );
      mast.position.set(0, 5.2, 0.5);
      const sail = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(0.08, 6.2, 3.8)),
        ctx.materials.concreteLight,
      );
      sail.position.set(0, 5.4, -1.2);
      boat.add(mast, sail);
    }

    group.add(boat);
    addStaticBoxCollider(ctx, `coast-boat-${bx}`, bx, WATER_SURFACE_Y, bz, length * 0.36, 2.2, length, {
      blockCamera: false,
      tag: 'boat',
    });
    boats.push({ mesh: boat, baseY: WATER_SURFACE_Y + 0.15, phase: bx * 0.03 });
  };

  buildBoat(-395, 608, 16, 0x991b1b, false);
  buildBoat(-448, 635, 11, 0xf8fafc, true);
  buildBoat(-342, 650, 12, 0x1e40af, true);

  // 5. WATERFRONT RESTAURANTS, BEACHFRONT HOTELS & COASTAL VILLAS
  const groundAt = (x: number, z: number) => Math.max(0.8, getTerrainHeight(x, z));

  // Waterfront Restaurant hosted as enterable Sapphire Coast Bistro in CityShopSystem

  // Beachfront Resort Hotel (x=-565, z=430)
  {
    const hx = -565;
    const hz = 415;
    const hy = groundAt(hx, hz);
    const hotel = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(34, 18, 20)),
      ctx.materials.scifiWhitePanel,
    );
    hotel.position.set(hx, hy + 9, hz);
    hotel.castShadow = true;
    hotel.receiveShadow = true;
    group.add(hotel);

    const glassBand = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(34.2, 14, 14)),
      ctx.materials.glassCurtain,
    );
    glassBand.position.set(hx, hy + 9.5, hz);
    group.add(glassBand);

    // Harbor-facing balconies & rooftop parapet
    const balcGeo = ctx.trackGeo(new THREE.BoxGeometry(30, 0.26, 1.4));
    const railGeo = ctx.trackGeo(new THREE.BoxGeometry(30, 0.72, 0.08));
    for (let fl = 0; fl < 3; fl++) {
      const fy = hy + 5.2 + fl * 4.2;
      const slab = new THREE.Mesh(balcGeo, ctx.materials.scifiWhitePanel);
      slab.position.set(hx, fy, hz + 10.65);
      slab.castShadow = true;
      const glassRail = new THREE.Mesh(railGeo, ctx.materials.glassCurtain);
      glassRail.position.set(hx, fy + 0.45, hz + 11.3);
      group.add(slab, glassRail);
    }
    const hotelParapet = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(34.5, 0.65, 20.5)),
      ctx.materials.scifiNavyPanel,
    );
    hotelParapet.position.set(hx, hy + 18.2, hz);
    const hotelNeonCrown = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(34.7, 0.3, 20.7)),
      ctx.materials.neonCyan,
    );
    hotelNeonCrown.position.set(hx, hy + 18.6, hz);
    group.add(hotelParapet, hotelNeonCrown);

    addStaticBoxCollider(ctx, 'coast-hotel', hx, hy, hz, 34, 18, 20);
  }

  // Coastal Residential Villas
  const villaWinGeo = ctx.trackGeo(new THREE.BoxGeometry(1.7, 1.5, 0.14));
  for (const [vx, vz] of [
    [-615, 360],
    [-580, 360],
    [-650, 390],
  ]) {
    const vy = getTerrainHeight(vx, vz);
    const villa = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(11, 5.2, 10)),
      ctx.materials.concreteLight,
    );
    villa.position.set(vx, vy + 2.6, vz);
    villa.castShadow = true;
    villa.receiveShadow = true;
    group.add(villa);

    for (const wx of [-3.0, 3.0]) {
      const wF = new THREE.Mesh(villaWinGeo, ctx.materials.interiorWarmGlow);
      wF.position.set(vx + wx, vy + 2.8, vz + 5.02);
      const wB = new THREE.Mesh(villaWinGeo, ctx.materials.windowGlassDark);
      wB.position.set(vx + wx, vy + 2.8, vz - 5.02);
      group.add(wF, wB);
    }
    const door = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.4, 2.3, 0.18)),
      ctx.materials.woodBench,
    );
    door.position.set(vx, vy + 1.15, vz + 5.02);
    group.add(door);

    const roof = new THREE.Mesh(
      ctx.trackGeo(new THREE.ConeGeometry(8.6, 2.9, 4)),
      ctx.materials.brickFacade,
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(vx, vy + 6.65, vz);
    roof.castShadow = true;
    group.add(roof);
    addStaticBoxCollider(ctx, `coast-villa-${vx}-${vz}`, vx, vy, vz, 11, 6.5, 10);
  }

  // 6. CLIFFSIDE LIGHTHOUSE AT BEACON BAY (x=-735, z=545)
  const lhX = -735;
  const lhZ = 545;
  const lhBaseY = getTerrainHeight(lhX, lhZ);
  const beaconMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    }),
  );
  const beaconGroup = new THREE.Group();
  beaconGroup.userData.noMerge = true;
  {
    const lh = new THREE.Group();
    lh.position.set(lhX, lhBaseY, lhZ);

    const plinth = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(3.8, 4.2, 2.0, 16)),
      ctx.materials.scifiCharcoal,
    );
    plinth.position.y = 1.0;
    lh.add(plinth);

    const tower = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(2.1, 3.4, 22, 16)),
      ctx.materials.scifiWhitePanel,
    );
    tower.position.y = 11;
    tower.castShadow = true;
    lh.add(tower);

    const stripe = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(2.5, 2.9, 6, 16)),
      ctx.materials.killaRedEmissive,
    );
    stripe.position.y = 11;
    lh.add(stripe);

    const gallery = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 0.6, 16)),
      ctx.materials.scifiNavyPanel,
    );
    gallery.position.y = 22.3;
    lh.add(gallery);

    const lantern = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 12)),
      beaconMat,
    );
    lantern.position.y = 23.8;
    lh.add(lantern);

    const dome = new THREE.Mesh(
      ctx.trackGeo(new THREE.ConeGeometry(2.1, 1.6, 12)),
      ctx.materials.scifiNavyPanel,
    );
    dome.position.y = 25.7;
    lh.add(dome);

    beaconGroup.position.set(0, 23.8, 0);
    const beam = new THREE.Mesh(
      ctx.trackGeo(new THREE.ConeGeometry(4.5, 24, 12, 1, true)),
      ctx.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.x = 12;
    beaconGroup.add(beam);
    lh.add(beaconGroup);

    group.add(lh);
    addStaticBoxCollider(ctx, 'coast-lighthouse', lhX, lhBaseY, lhZ, 6.8, 25, 6.8);
    ctx.dynamicObjects.registerElectricalTarget({
      id: 'elec-coast-lighthouse',
      name: 'Lighthouse Beacon Array',
      hitRadius: 3.4,
      chainRadiusBonus: 8.0,
      emissiveMat: beaconMat,
      getWorldCenter: (out) => out.set(lhX, lhBaseY + 23.8, lhZ),
    });
    ctx.trackElectrical('elec-coast-lighthouse');
  }

  // Props along Pier & Promenade
  for (let i = 0; i < 4; i++) {
    const lx = -580 + i * 90;
    const ly = Math.max(0.9, getTerrainHeight(lx, 437));
    group.add(createStreetlight(propCtx, lx, ly, 437, 0, `coast-lamp-${i}`));
    ctx.trackElectrical(`elec-coast-lamp-${i}`);
  }
  const cafeY = groundAt(-480, 470);
  const boulderY1 = getTerrainHeight(-695, 510);
  const boulderY2 = getTerrainHeight(-718, 535);
  group.add(
    createCrate(propCtx, -395, pierDeckY, 534, 1.5, 1.1, 1.5, 'coast-pier-crate-1'),
    createBarrel(propCtx, -393, pierDeckY, 535, 0x0284c7, 'coast-pier-barrel-1'),
    createParkBench(propCtx, -460, Math.max(0.9, getTerrainHeight(-460, 456)), 456, 0, 'coast-bench-1'),
    createParkBench(propCtx, -432, Math.max(0.9, getTerrainHeight(-432, 456)), 456, 0, 'coast-bench-2'),
    createParkedCar(propCtx, -520, Math.max(0.96, getTerrainHeight(-520, 452.6)), 452.6, Math.PI / 2, 0x0ea5e9, 'coast-car-1', 'coupe'),
    createStreetTree(propCtx, -510, Math.max(0.9, getTerrainHeight(-510, 432)), 432, 1.05, 0.4, 'coast-tree-1'),
    createCafeTableSet(propCtx, -474, cafeY, 480, 0x0284c7, 'coast-cafe-1'),
    createCafeTableSet(propCtx, -486, cafeY, 480, 0xea580c, 'coast-cafe-2'),
    createTrashBin(propCtx, -456, Math.max(0.9, getTerrainHeight(-456, 456)), 456, 'coast-bin-1'),
    createTrashBin(propCtx, -391, pierDeckY, 526, 'coast-bin-2'),
    createRoadSign(propCtx, -545, Math.max(0.9, getTerrainHeight(-545, 437)), 437, 0, 'ped', 'coast-sign-ped'),
    createRoadSign(propCtx, -395, Math.max(0.9, getTerrainHeight(-395, 437)), 437, 0, 'speed', 'coast-sign-speed'),
    createBoulder(propCtx, -695, boulderY1, 510, 1.15, 'coast-boulder-1'),
    createBoulder(propCtx, -718, boulderY2, 535, 1.35, 'coast-boulder-2'),
  );
  ctx.trackProp('coast-pier-crate-1');
  ctx.trackProp('coast-pier-barrel-1');
  ctx.trackProp('coast-bench-1');
  ctx.trackProp('coast-bench-2');
  ctx.trackProp('coast-car-1');
  ctx.trackProp('coast-cafe-1');
  ctx.trackProp('coast-cafe-2');
  ctx.trackProp('coast-bin-1');
  ctx.trackProp('coast-bin-2');
  ctx.trackProp('coast-sign-ped');
  ctx.trackProp('coast-sign-speed');
  ctx.trackProp('coast-boulder-1');
  ctx.trackProp('coast-boulder-2');

  // 7. COASTAL VILLAGE VILLAS, BOARDWALK SHOPS, BEACH UMBRELLAS & PALMS
  {
    const coastHouses: [number, number, number, number, number][] = [
      [-655, 355, 0, 0xfef3c7, 0xc2410c],
      [-620, 325, 0, 0xe0f2fe, 0x0369a1],
      [-545, 345, 0, 0xffedd5, 0xb45309],
      [-505, 355, 0, 0xdcfce7, 0x0f766e],
      [-465, 375, 0, 0xf1f5f9, 0x475569],
      [-425, 385, 0, 0xfef9c3, 0x9a3412],
      [-340, 412, 0, 0xe0e7ff, 0x334155],
      [-300, 412, 0, 0xfce7f3, 0x7c2d12],
    ];
    coastHouses.forEach(([hx, hz, rot, wCol, rCol], idx) => {
      const hy = Math.max(0.6, getTerrainHeight(hx, hz));
      group.add(
        createSuburbanHouse(propCtx, hx, hy, hz, rot, wCol, rCol, `coast-house-${idx}`, idx % 2 === 0),
      );
    });

    // Extra boardwalk retail shops & pier cargo
    const shop1Y = groundAt(-442, 470);
    const shop2Y = groundAt(-525, 470);
    group.add(
      createRetailPodium(propCtx, -442, shop1Y, 470, 15, 5.2, 12, 0, 0x0ea5e9, 'coast-surf-shop'),
      createRetailPodium(propCtx, -525, shop2Y, 470, 15, 5.2, 12, 0, 0xf59e0b, 'coast-gelato-shop'),
      createBillboard(propCtx, -275, groundAt(-275, 428), 428, 0.35, 0x0b132b, 0x00f0ff, 'coast-bb-1'),
      createPicnicTable(propCtx, -455, Math.max(0.9, getTerrainHeight(-455, 462)), 462, 0, 'coast-picnic-1'),
      createPicnicTable(propCtx, -502, Math.max(0.9, getTerrainHeight(-502, 462)), 462, 0, 'coast-picnic-2'),
      createParkedCar(propCtx, -552, Math.max(0.9, getTerrainHeight(-552, 434)), 434, Math.PI / 2, 0x0284c7, 'coast-car-2', 'sedan'),
      createParkedCar(propCtx, -468, Math.max(0.9, getTerrainHeight(-468, 434)), 434, -Math.PI / 2, 0xfef3c7, 'coast-car-3', 'van'),
      createParkedCar(propCtx, -365, Math.max(0.9, getTerrainHeight(-365, 434)), 434, Math.PI / 2, 0xb91c1c, 'coast-car-4', 'suv'),
      createParkedCar(propCtx, -610, Math.max(0.9, getTerrainHeight(-610, 434)), 434, 0, 0x0f766e, 'coast-car-5', 'sedan'),
      createCrate(propCtx, -372, pierDeckY, 565, 1.6, 1.2, 1.6, 'coast-pier-crate-2'),
      createCrate(propCtx, -370, pierDeckY, 568, 1.4, 1.0, 1.4, 'coast-pier-crate-3'),
      createBarrel(propCtx, -422, pierDeckY, 558, 0xd97706, 'coast-pier-barrel-2'),
    );
    addStaticBoxCollider(ctx, 'coast-surf-shop', -442, shop1Y, 470, 15, 5.4, 12);
    addStaticBoxCollider(ctx, 'coast-gelato-shop', -525, shop2Y, 470, 15, 5.4, 12);
    ctx.trackProp('coast-picnic-1');
    ctx.trackProp('coast-picnic-2');
    ctx.trackProp('coast-car-2');
    ctx.trackProp('coast-car-3');
    ctx.trackProp('coast-car-4');
    ctx.trackProp('coast-pier-crate-2');

    // Extra sailboats anchored in the bay
    buildBoat(-520, 610, 11, 0x0284c7, true);
    buildBoat(-590, 625, 10, 0xfbbf24, true);

    // 22 colorful beach umbrellas & loungers along golden Crescent Beach
    const umbColors = [0x0284c7, 0xea580c, 0x16a34a, 0xeab308, 0xdc2626];
    const beachSpots: { x: number; y: number; z: number; rotY: number; color: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const bx = -645 + i * 10.5;
      const bz = 486 + (i % 2) * 10;
      const by = getTerrainHeight(bx, bz);
      if (by < WATER_SURFACE_Y + 0.35) continue;
      beachSpots.push({
        x: bx,
        y: by,
        z: bz,
        rotY: (i % 3) * 0.25,
        color: umbColors[i % umbColors.length],
      });
    }
    group.add(createInstancedBeachSets(propCtx, beachSpots));

    // Coastal palms along promenade & beach, plus lush bluff trees, shrubs, and cliff rocks
    const palms: InstancedTreePlacement[] = [];
    for (let px = -660; px <= -250; px += 22) {
      if (Math.abs(px + 395) < 42) continue;
      palms.push({ x: px, y: Math.max(0.5, getTerrainHeight(px, 458)), z: 458, scale: 0.95 + (Math.abs(px) % 3) * 0.1, rotY: px * 0.3 });
    }
    group.add(createInstancedTrees(propCtx, 'palm', palms));

    const bluffTrees: InstancedTreePlacement[] = [];
    for (let i = 0; i < 42; i++) {
      const tx = -720 + ((i * 113) % 520);
      const tz = 265 + ((i * 79) % 150);
      if (Math.hypot(tx + 565, tz - 415) < 35) continue;
      // Keep the permanent Lowell District neighborhood clear of random bluff trees
      if (tx >= -408 && tx <= -250 && tz >= 204 && tz <= 362) continue;
      bluffTrees.push({ x: tx, y: getTerrainHeight(tx, tz), z: tz, scale: 0.9 + (i % 4) * 0.12, rotY: i });
    }
    group.add(createInstancedTrees(propCtx, 'deciduous', bluffTrees));
    group.add(createInstancedShrubs(propCtx, bluffTrees, 0x3f7a44));

    const cliffRocks: InstancedTreePlacement[] = [];
    for (let i = 0; i < 28; i++) {
      const rx = -775 + (i % 7) * 24;
      const rz = 475 + Math.floor(i / 7) * 24;
      const ry = getTerrainHeight(rx, rz);
      if (ry < 0.2) continue;
      cliffRocks.push({ x: rx, y: ry, z: rz, scale: 1.1 + (i % 3) * 0.35, rotY: i * 0.8 });
    }
    group.add(createInstancedRocks(propCtx, cliffRocks, 0x6b7280));
  }

  return {
    id: 'coastal',
    group,
    colliderIds: [],
    propIds: [],
    electricalIds: [],
    doorIds: [],
    subsurfaceZoneIds: [],
    npcSpecs: [
      { id: 'coast-npc-1', x: -480, z: 458, yaw: 0, role: 'talker' },
      { id: 'coast-npc-1b', x: -478.8, z: 458, yaw: Math.PI, role: 'talker' },
      { id: 'coast-npc-2', x: -395, z: 545, yaw: Math.PI, role: 'phone' },
      { id: 'coast-npc-sit-1', x: -460, z: 456.1, yaw: 0, role: 'sitter' },
      { id: 'coast-npc-sit-2', x: -432, z: 456.1, yaw: 0, role: 'sitter' },
      {
        id: 'coast-npc-3',
        x: -545,
        z: 455,
        yaw: Math.PI / 2,
        role: 'walker',
        walkSpeed: 1.55,
        waypoints: [
          { x: -610, z: 455 },
          { x: -430, z: 455 },
          { x: -430, z: 460 },
          { x: -610, z: 460 },
        ],
      },
      {
        id: 'coast-npc-4',
        x: -550,
        z: 492,
        yaw: -Math.PI / 2,
        role: 'walker',
        walkSpeed: 1.4,
        waypoints: [
          { x: -620, z: 494 },
          { x: -470, z: 494 },
          { x: -470, z: 486 },
          { x: -620, z: 486 },
        ],
      },
      {
        id: 'coast-npc-5',
        x: -422,
        z: 560,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: -422, z: 525 },
          { x: -422, z: 625 },
          { x: -425, z: 625 },
          { x: -425, z: 525 },
        ],
      },
      { id: 'coast-npc-6', x: -522, z: 460, yaw: 0.5, role: 'talker' },
      { id: 'coast-npc-7', x: -520.8, z: 460, yaw: -2.5, role: 'talker' },
      { id: 'coast-npc-8', x: -444, z: 460, yaw: 0, role: 'phone' },
      { id: 'coast-npc-9', x: -565, z: 432, yaw: 0, role: 'talker' },
      {
        id: 'coast-npc-10',
        x: -590,
        z: 345,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.45,
        waypoints: [
          { x: -630, z: 345 },
          { x: -500, z: 345 },
          { x: -500, z: 349 },
          { x: -630, z: 349 },
        ],
      },
    ],
    trafficRoutes: [
      {
        id: 'coast-promenade-route',
        waypoints: [
          { x: -680, y: 0.95, z: 441.8 },
          { x: -240, y: 0.95, z: 441.8 },
          { x: -240, y: 0.95, z: 448.2 },
          { x: -680, y: 0.95, z: 448.2 },
        ],
        vehicles: [
          { kind: 'coupe', color: 0x06b6d4, maxSpeed: 10.5, wpStart: 0 },
          { kind: 'sedan', color: 0xe11d48, maxSpeed: 10.2, wpStart: 1 },
          { kind: 'suv', color: 0xf8fafc, maxSpeed: 9.8, wpStart: 2 },
          { kind: 'bus', color: 0xf59e0b, maxSpeed: 8.6, wpStart: 3 },
        ],
      },
    ],
    encounterZones: [
      {
        id: 'zone-coast-dock',
        label: 'Harbor Pier Patrol',
        center: { x: -422, y: 1.5, z: 530 },
        patrolPoints: [
          { x: -422, y: 1.5, z: 526 },
          { x: -422, y: 1.5, z: 595 },
          { x: -422, y: 1.5, z: 526 },
          { x: -372, y: 1.5, z: 526 },
          { x: -372, y: 1.5, z: 575 },
          { x: -372, y: 1.5, z: 526 },
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 28,
      },
    ],
    onUpdate: (dt, elapsed) => {
      waterUniforms.uTime.value = elapsed;
      beaconGroup.rotation.y += dt * 0.9;
      for (const b of boats) {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 1.8 + b.phase) * 0.16;
        b.mesh.rotation.z = Math.sin(elapsed * 1.3 + b.phase) * 0.04;
      }
    },
    dispose: () => {},
  };
}
