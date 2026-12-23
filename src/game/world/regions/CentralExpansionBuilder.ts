import * as THREE from 'three';
import {
  createBrickApartmentBlock,
  createGlassOfficeTower,
  createModernCivicBuilding,
  createRoadsideStation,
  createSkyBridge,
  createSuburbanHouse,
  createTownhouseRow,
} from '../CityBuildings';
import {
  createBarrel,
  createBillboard,
  createBollard,
  createBusShelter,
  createCafeTableSet,
  createChargingStation,
  createCrate,
  createDigitalWayfinder,
  createDumpster,
  createFireHydrant,
  createGlowingPlanter,
  createGraffitiDecal,
  createInstancedFences,
  createInstancedShrubs,
  createInstancedTrees,
  createJerseyBarrier,
  createParkBench,
  createParkedCar,
  createPicnicTable,
  createPowerTransformer,
  createRoadSign,
  createRobotFoodStall,
  createStreetlight,
  createStreetTree,
  createTrafficCone,
  createTrafficSignal,
  createTrashBin,
  createTrashRobot,
  createVendingKiosk,
  InstancedTreePlacement,
  PropBuilderContext,
} from '../CityProps';
import {
  addStaticBoxCollider,
  BuiltRegionContent,
  createHingedDoor,
  RegionBuildContext,
} from '../RegionBuilderTypes';

export function buildCentralExpansion(ctx: RegionBuildContext): BuiltRegionContent {
  const group = new THREE.Group();
  group.name = 'Region_CentralExpansion';

  const propCtx: PropBuilderContext = {
    materials: ctx.materials,
    collision: ctx.collision,
    dynamicObjects: ctx.dynamicObjects,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
  };

  // Helper that records colliders added during expansion
  const addBox = (
    id: string,
    cx: number,
    by: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    blockCam = true,
    tag = 'building',
  ) => addStaticBoxCollider(ctx, id, cx, by, cz, w, h, d, { blockCamera: blockCam, tag });

  const regProp = (id: string) => ctx.trackProp(id);
  const regElec = (id: string) => ctx.trackElectrical(id);

  // 1. Outer Metropolis Ground Decks (leaving Underground Garage pit & Central Metro stairwell open!)
  // Garage pit: x in [-168, -128], z in [26, 70]
  // Central Metro stairwell pit: x in [88, 107], z in [-66, -34]
  const groundSegments: [number, number, number, number, string][] = [
    [0, -195, 590, 210, 'cen-north-apron'],
    [0, 195, 590, 210, 'cen-south-apron'],
    [203.5, 0, 193, 180, 'cen-east-outer-apron'],
    [97.5, -78, 19, 24, 'cen-metro-north-apron'],
    [97.5, 28, 19, 124, 'cen-metro-south-apron'],
    [-234, 0, 132, 180, 'cen-west-outer-apron'],
    [-107, 0, 42, 180, 'cen-west-inner-apron'],
    [-148, -32, 40, 116, 'cen-pit-north-apron'],
    [-148, 80, 40, 20, 'cen-pit-south-apron'],
  ];

  const outerPadMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2735,
      roughness: 0.84,
      metalness: 0.14,
    }),
  );

  for (const [cx, cz, w, d, name] of groundSegments) {
    const pad = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(w, 0.08, d)),
      outerPadMat,
    );
    pad.position.set(cx, -0.04, cz);
    pad.receiveShadow = true;
    group.add(pad);
  }

  // 2. Outer Ring Avenues & Boulevard geometry are now built continuously by RoadNetwork from PHONIX_ROAD_GRAPH.

  // 3. SKYSCRAPERS (Apex Tower 62m, Meridian Spire 48m, KILLA Financial Tower 52m)
  const buildSkyscraper = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    accentHex: number,
    id: string,
  ) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(x, 0, z);

    const podium = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(w + 6, 6, d + 6)),
      ctx.materials.scifiCharcoal,
    );
    podium.position.y = 3;
    podium.castShadow = true;
    podium.receiveShadow = true;
    sGroup.add(podium);

    // Storefront lobby glazing + colonnade columns around podium
    const podGlass = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(w + 6.16, 3.8, d + 2.8)),
      ctx.materials.glassStorefront,
    );
    podGlass.position.y = 2.4;
    sGroup.add(podGlass);
    const podColGeo = ctx.trackGeo(new THREE.BoxGeometry(0.65, 6.0, 0.65));
    for (const cx of [-w * 0.5 - 2.6, 0, w * 0.5 + 2.6]) {
      for (const cz of [-d * 0.5 - 2.6, d * 0.5 + 2.6]) {
        const col = new THREE.Mesh(podColGeo, ctx.materials.scifiNavyPanel);
        col.position.set(cx, 3, cz);
        col.castShadow = true;
        sGroup.add(col);
      }
    }

    const lowerShaft = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(w, h * 0.65, d)),
      ctx.materials.glassCurtain,
    );
    lowerShaft.position.y = 6 + h * 0.325;
    lowerShaft.castShadow = true;
    lowerShaft.receiveShadow = true;
    sGroup.add(lowerShaft);

    // Structural composite spandrel ledges on lower shaft
    const lowBandGeo = ctx.trackGeo(new THREE.BoxGeometry(w + 0.35, 0.32, d + 0.35));
    for (let fy = 11.5; fy < 6 + h * 0.65 - 1; fy += 6.0) {
      const band = new THREE.Mesh(lowBandGeo, ctx.materials.scifiWhitePanel);
      band.position.y = fy;
      sGroup.add(band);
    }

    const upperW = w * 0.76;
    const upperD = d * 0.76;
    const upperH = h * 0.35;
    const upperShaft = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(upperW, upperH, upperD)),
      ctx.materials.glassCurtain,
    );
    upperShaft.position.y = 6 + h * 0.65 + upperH * 0.5;
    upperShaft.castShadow = true;
    sGroup.add(upperShaft);

    const upBandGeo = ctx.trackGeo(new THREE.BoxGeometry(upperW + 0.3, 0.28, upperD + 0.3));
    for (let fy = 6 + h * 0.65 + 5.0; fy < 6 + h - 1.5; fy += 5.5) {
      const band = new THREE.Mesh(upBandGeo, ctx.materials.scifiNavyPanel);
      band.position.y = fy;
      sGroup.add(band);
    }

    const trimMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.95,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );

    // Vertical neon corner accent channels along lower shaft
    const finStripGeo = ctx.trackGeo(new THREE.BoxGeometry(0.24, h * 0.65 - 1, 0.24));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fin = new THREE.Mesh(finStripGeo, trimMat);
        fin.position.set(sx * (w * 0.5 + 0.12), 6 + h * 0.325, sz * (d * 0.5 + 0.12));
        sGroup.add(fin);
      }
    }

    const crown = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(upperW + 0.8, 1.2, upperD + 0.8)),
      trimMat,
    );
    crown.position.y = 6 + h + 0.6;
    sGroup.add(crown);

    const roofBox = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(upperW * 0.45, 2.2, upperD * 0.45)),
      ctx.materials.scifiNavyPanel,
    );
    roofBox.position.y = 6 + h + 2.1;
    sGroup.add(roofBox);

    const spire = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(0.18, 0.55, 8.5, 8)),
      ctx.materials.brushedAluminum,
    );
    spire.position.y = 6 + h + 5.8;
    sGroup.add(spire);

    group.add(sGroup);

    addBox(`${id}-pod`, x, 0, z, w + 6, 6, d + 6);
    addBox(`${id}-low`, x, 6, z, w, h * 0.65, d);
    addBox(`${id}-up`, x, 6 + h * 0.65, z, upperW, upperH + 1.2, upperD);
  };

  buildSkyscraper(-150, -155, 24, 55, 22, 0x00f0ff, 'sky-apex');
  buildSkyscraper(-186, -182, 20, 42, 20, 0x38bdf8, 'sky-meridian');
  buildSkyscraper(175, -180, 22, 46, 22, 0xe11d48, 'sky-financial');
  buildSkyscraper(195, -80, 22, 38, 18, 0xa855f7, 'sky-east-hub');

  // Elevated Sky Bridges connecting Meridian City towers
  group.add(
    createSkyBridge(propCtx, -158, 26, -163, -178, 26, -177, 4.4, ctx.materials.neonCyan),
    createSkyBridge(propCtx, 170, 14.5, -169, 162, 14.5, -158, 3.8, ctx.materials.killaRedEmissive),
  );

  // 4. METROPOLIS GENERAL HOSPITAL (x=158, z=-148) with Helipad + Interactive Door
  {
    const hx = 158;
    const hz = -148;
    const hosp = new THREE.Group();
    hosp.position.set(hx, 0, hz);

    const mainWing = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(34, 18, 22)),
      ctx.materials.scifiWhitePanel,
    );
    mainWing.position.y = 9;
    mainWing.castShadow = true;
    mainWing.receiveShadow = true;
    hosp.add(mainWing);

    // Framed hospital window rows across 4 floors
    const hWinGeo = ctx.trackGeo(new THREE.BoxGeometry(2.2, 1.7, 0.14));
    for (let fl = 0; fl < 3; fl++) {
      const wy = 6.2 + fl * 3.8;
      for (const wx of [-12.5, -8.5, 8.5, 12.5]) {
        const wF = new THREE.Mesh(hWinGeo, ctx.materials.windowGlassDark);
        wF.position.set(wx, wy, 11.02);
        const wB = new THREE.Mesh(hWinGeo, ctx.materials.windowGlassDark);
        wB.position.set(wx, wy, -11.02);
        hosp.add(wF, wB);
      }
    }

    const crossV = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.4, 4.6, 0.3)),
      ctx.materials.killaRedEmissive,
    );
    crossV.position.set(0, 13.5, 11.15);
    const crossH = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(4.6, 1.4, 0.3)),
      ctx.materials.killaRedEmissive,
    );
    crossH.position.set(0, 13.5, 11.15);
    hosp.add(crossV, crossH);

    // Rooftop Bio-Med Helipad + glowing cyan perimeter ring
    const padCircle = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(7.2, 7.2, 0.25, 24)),
      ctx.materials.scifiCharcoal,
    );
    padCircle.position.set(0, 18.12, 0);
    hosp.add(padCircle);

    const padRing = new THREE.Mesh(
      ctx.trackGeo(new THREE.TorusGeometry(6.8, 0.16, 6, 28)),
      ctx.materials.neonCyan,
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.set(0, 18.28, 0);
    hosp.add(padRing);

    const hBar1 = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.7, 0.06, 5.2)), ctx.materials.neonCyan);
    hBar1.position.set(-1.6, 18.28, 0);
    const hBar2 = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.7, 0.06, 5.2)), ctx.materials.neonCyan);
    hBar2.position.set(1.6, 18.28, 0);
    const hCross = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(3.2, 0.06, 0.7)), ctx.materials.neonCyan);
    hCross.position.set(0, 18.28, 0);
    hosp.add(hBar1, hBar2, hCross);

    const canopy = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(10, 0.4, 5)),
      ctx.materials.brushedAluminum,
    );
    canopy.position.set(0, 3.6, 13.5);
    canopy.castShadow = true;
    hosp.add(canopy);
    for (const cx of [-4.4, 4.4]) {
      const col = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 3.6, 10)), ctx.materials.brushedAluminum);
      col.position.set(cx, 1.8, 15.6);
      hosp.add(col);
    }

    group.add(hosp);
    addBox('cen-hospital', hx, 0, hz, 34, 18.2, 22);
    addBox('cen-hosp-canopy', hx, 3.4, hz + 13.5, 10, 0.45, 5, true, 'building');
    for (const cx of [-4.4, 4.4]) {
      addBox(`cen-hosp-col-${cx}`, hx + cx, 0, hz + 15.6, 0.55, 3.4, 0.55, false, 'pillar');
    }
    group.add(createHingedDoor(ctx, 'door-hospital', 'Hospital Lobby Door', hx, 0, hz + 11.3, 0, 0x0284c7));
    group.add(createParkedCar(propCtx, hx - 8, 0, hz + 15, Math.PI / 2, 0xffffff, 'amb-car-1', 'ambulance'));
    regProp('amb-car-1');
  }

  // 5. MCPD HEADQUARTERS (Precinct 01) is built dynamically at (-164, 154) by McpdStationBuilder.

  // 6. UNIVERSITY CAMPUS & SCHOOL (x=160, z=158)
  {
    const ux = 160;
    const uz = 158;
    group.add(createBrickApartmentBlock(propCtx, ux - 22, 0, uz, 'cen-univ-hall-w'));
    addBox('cen-univ-hall-w-base', ux - 22, 0, uz, 24, 20.2, 18);
    group.add(createModernCivicBuilding(propCtx, ux + 18, 0, uz - 10, 24, 14, 18, 'cen-univ-sci'));
    addBox('cen-univ-sci-col', ux + 18, 0, uz - 10, 24, 14, 18);

    // Quad lawn & clock monument
    const quadLawn = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(28, 0.14, 28)),
      ctx.materials.grass,
    );
    quadLawn.position.set(ux, 0.07, uz + 24);
    quadLawn.receiveShadow = true;
    group.add(quadLawn);

    const clockTower = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(3.6, 22, 3.6)),
      ctx.materials.scifiNavyPanel,
    );
    clockTower.position.set(ux, 11, uz + 24);
    clockTower.castShadow = true;
    group.add(clockTower);

    // Clock tower cornice, 4 glowing cyan clock dials, and spire
    const clockCap = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(4.1, 0.7, 4.1)),
      ctx.materials.scifiWhitePanel,
    );
    clockCap.position.set(ux, 22.1, uz + 24);
    const clockSpire = new THREE.Mesh(
      ctx.trackGeo(new THREE.ConeGeometry(2.3, 4.8, 4)),
      ctx.materials.brushedAluminum,
    );
    clockSpire.rotation.y = Math.PI / 4;
    clockSpire.position.set(ux, 24.8, uz + 24);
    group.add(clockCap, clockSpire);

    const dialGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 16));
    for (const [dx, dz, ry] of [
      [0, 1.82, 0],
      [0, -1.82, 0],
      [1.82, 0, Math.PI / 2],
      [-1.82, 0, Math.PI / 2],
    ]) {
      const dial = new THREE.Mesh(dialGeo, ctx.materials.neonCyan);
      dial.rotation.x = Math.PI / 2;
      dial.rotation.z = ry;
      dial.position.set(ux + dx, 18.8, uz + 24 + dz);
      group.add(dial);
    }

    addBox('cen-univ-clock', ux, 0, uz + 24, 3.6, 22, 3.6);
    group.add(
      createSkyBridge(propCtx, ux - 10.5, 11.2, uz, ux + 6.5, 11.2, uz - 10, 3.8, ctx.materials.neonViolet),
      createDigitalWayfinder(propCtx, ux - 16, 0, uz + 16, 0.3, 'cen-univ-wayfinder'),
      createGlowingPlanter(propCtx, ux - 8, 0.14, uz + 14, 0, 0x10b981, 'cen-univ-planter-1'),
      createGlowingPlanter(propCtx, ux + 8, 0.14, uz + 14, 0, 0x00f0ff, 'cen-univ-planter-2'),
    );
  }

  // 7. GRAND SHOPPING MALL & RESTAURANTS / CAFÉS (Enterable builds hosted in CityShopSystem)
  {
    // Residential neighborhoods along West & South outer strips
    group.add(createBrickApartmentBlock(propCtx, -172, 0, -45, 'cen-res-w1'));
    addBox('cen-res-w1-col', -172, 0, -45, 24, 20.2, 18);
    group.add(createBrickApartmentBlock(propCtx, -172, 0, 195, 'cen-res-sw2'));
    addBox('cen-res-sw2-col', -172, 0, 195, 24, 20.2, 18);
    group.add(createGlassOfficeTower(propCtx, 65, 0, 165, 'cen-comm-se'));
    addBox('cen-comm-se-pod', 65, 0, 165, 24, 4.6, 20);
    addBox('cen-comm-se-twr', 65, 4.6, 165, 20, 27.2, 16);
  }

  // 8. CENTRAL BUS TERMINAL (x=152, z=48)
  {
    const bx = 152;
    const bz = 48;
    const termGroup = new THREE.Group();
    termGroup.position.set(bx, 0, bz);

    const terminalHall = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16, 6, 26)),
      ctx.materials.scifiWhitePanel,
    );
    terminalHall.position.set(-10, 3, 0);
    terminalHall.castShadow = true;
    terminalHall.receiveShadow = true;
    termGroup.add(terminalHall);

    // Concourse glazing + cyan light edge & tactile platform boarding strip
    const concourseGlass = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(0.18, 3.6, 22)),
      ctx.materials.glassStorefront,
    );
    concourseGlass.position.set(-1.95, 2.3, 0);
    termGroup.add(concourseGlass);

    const boardingStrip = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(0.55, 0.04, 30)),
      ctx.materials.tactileYellow,
    );
    boardingStrip.position.set(1.2, 0.03, 0);
    termGroup.add(boardingStrip);

    const canopyRoof = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(18, 0.45, 32)),
      ctx.materials.scifiNavyPanel,
    );
    canopyRoof.position.set(8, 5.2, 0);
    canopyRoof.castShadow = true;
    termGroup.add(canopyRoof);
    const canopyNeon = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(0.22, 0.18, 32.2)),
      ctx.materials.neonCyan,
    );
    canopyNeon.position.set(17.0, 5.2, 0);
    termGroup.add(canopyNeon);

    // Steel truss ribs under canopy
    const trussGeo = ctx.trackGeo(new THREE.BoxGeometry(17.6, 0.28, 0.25));
    for (const tz of [-12, -6, 0, 6, 12]) {
      const truss = new THREE.Mesh(trussGeo, ctx.materials.darkSteel);
      truss.position.set(8, 4.86, tz);
      termGroup.add(truss);
    }

    const postGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 5.2, 8));
    for (const pzOff of [-12, 0, 12]) {
      const post = new THREE.Mesh(postGeo, ctx.materials.darkSteel);
      post.position.set(14, 2.6, pzOff);
      post.castShadow = true;
      termGroup.add(post);
    }

    // Two detailed 12m parked transit coaches (Telekinesis-liftable!)
    group.add(
      createParkedCar(propCtx, bx + 6, 0, bz - 7, Math.PI / 2, 0xf59e0b, 'cen-busterm-bus1', 'bus'),
      createParkedCar(propCtx, bx + 6, 0, bz + 7, Math.PI / 2, 0xd97706, 'cen-busterm-bus2', 'bus'),
    );

    group.add(termGroup);
    addBox('cen-busterm-hall', bx - 10, 0, bz, 16, 6, 26);
    addBox('cen-busterm-canopy', bx + 8, 4.95, bz, 18, 0.55, 32, true, 'building');
    group.add(createBusShelter(propCtx, bx + 18, 0, bz - 14, Math.PI / 2, 'cen-term-shelter'));
    regElec('elec-cen-term-shelter');
    group.add(createHingedDoor(ctx, 'door-busterm', 'Bus Terminal Concourse Door', bx - 1.8, 0, bz, Math.PI / 2, 0xd97706));
  }

  // 9. PARK & RECREATION AREA (x=42, z=150)
  {
    const px = 42;
    const pz = 150;
    const park = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(36, 0.14, 34)),
      ctx.materials.grass,
    );
    park.position.set(px, 0.07, pz);
    park.receiveShadow = true;
    group.add(park);

    const court = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16, 0.18, 10)),
      ctx.materials.brickFacade,
    );
    court.position.set(px, 0.09, pz);
    court.receiveShadow = true;
    group.add(court);

    addBox('cen-park-pad', px, 0, pz, 36, 0.18, 34, false, 'sidewalk');
    group.add(
      createStreetTree(propCtx, px - 13, 0.14, pz - 11, 1.15, 0.2, 'cen-park-t1'),
      createStreetTree(propCtx, px + 13, 0.14, pz + 11, 1.1, 1.1, 'cen-park-t2'),
      createParkBench(propCtx, px - 11, 0.14, pz + 8, 0, 'cen-park-b1'),
    );
    regProp('cen-park-b1');
  }

  // 10. UNDERGROUND PARKING GARAGE (x in [-168, -128], z in [26, 70], floorY = -3.8)
  {
    ctx.collision.addSubsurfaceZone({
      id: 'subsurface-garage',
      minX: -168,
      maxX: -128,
      minZ: 26,
      maxZ: 70,
      floorY: -3.8,
    });

    const ugGroup = new THREE.Group();
    const floorY = -3.8;

    // Basement concrete floor
    const floor = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(40, 0.3, 44)),
      ctx.materials.scifiCharcoal,
    );
    floor.position.set(-148, floorY - 0.15, 48);
    floor.receiveShadow = true;
    ugGroup.add(floor);
    addBox('ug-floor', -148, floorY - 0.3, 48, 40, 0.3, 44, false, 'floor');

    // Roof cover leaving open driveway ramp portal on x in [-144, -128], z in [28, 42]
    const roofWest = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(24, 0.4, 44)),
      ctx.materials.sidewalk,
    );
    roofWest.position.set(-156, -0.2, 48);
    roofWest.receiveShadow = true;
    ugGroup.add(roofWest);
    addBox('ug-roof-west', -156, -0.4, 48, 24, 0.4, 44, true, 'sidewalk');

    const roofSouthEast = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(16, 0.4, 28)),
      ctx.materials.sidewalk,
    );
    roofSouthEast.position.set(-136, -0.2, 56);
    roofSouthEast.receiveShadow = true;
    ugGroup.add(roofSouthEast);
    addBox('ug-roof-se', -136, -0.4, 56, 16, 0.4, 28, true, 'sidewalk');

    // Lowell Sub-Level Vault perimeter walls with crimson security strip
    const wallSpecs: [number, number, number, number, string][] = [
      [-167.5, 48, 1, 44, 'ug-wall-w'],
      [-148, 69.5, 40, 1, 'ug-wall-s'],
      [-148, 26.5, 40, 1, 'ug-wall-n'],
      [-128.5, 56, 1, 28, 'ug-wall-e'],
    ];
    for (const [wx, wz, ww, wd, wid] of wallSpecs) {
      const wMesh = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(ww, 3.8, wd)),
        ctx.materials.scifiNavyPanel,
      );
      wMesh.position.set(wx, floorY + 1.9, wz);
      ugGroup.add(wMesh);
      addBox(wid, wx, floorY, wz, ww, 3.8, wd, true, 'wall');
    }
    const vaultWarningTrim = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(0.18, 0.22, 42)),
      ctx.materials.killaRedEmissive,
    );
    vaultWarningTrim.position.set(-166.9, floorY + 2.8, 48);
    const vaultConduit = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(20, 0.14, 0.26)),
      ctx.materials.neonCyan,
    );
    vaultConduit.position.set(-152, -0.45, 52);
    ugGroup.add(vaultWarningTrim, vaultConduit);

    // Sloped Ramp stepped into 10 walkable tiers from x = -128 (y=0) to x = -144 (y=-3.8)
    const rampVisual = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(17.5, 0.35, 13.0)),
      ctx.materials.asphalt,
    );
    rampVisual.position.set(-136, -1.9, 34.5);
    rampVisual.rotation.z = Math.atan2(3.8, 16.0);
    rampVisual.receiveShadow = true;
    ugGroup.add(rampVisual);

    const steps = 10;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sx = -128 - t * 16.0;
      const sy = -t * 3.8;
      addBox(`ug-ramp-step-${s}`, sx, sy - 0.3, 34.5, 1.85, 0.35, 13.0, false, 'ramp');
    }

    // Basement support pillars + Vault security lights
    const pillarGeo = ctx.trackGeo(new THREE.BoxGeometry(0.9, 3.6, 0.9));
    for (const px of [-158, -148]) {
      for (const pz of [38, 56]) {
        const pil = new THREE.Mesh(pillarGeo, ctx.materials.scifiWhitePanel);
        pil.position.set(px, floorY + 1.8, pz);
        ugGroup.add(pil);
        addBox(`ug-pil-${px}-${pz}`, px, floorY, pz, 0.9, 3.6, 0.9, false, 'pillar');
      }
    }
    // Underground garage lighting is served by InteriorLightPool in PhonixEngine

    // Cars & conductive transformer inside basement
    group.add(
      createParkedCar(propCtx, -158, floorY, 61, 0, 0x3b82f6, 'ug-car-1'),
      createParkedCar(propCtx, -149, floorY, 61, 0, 0xdc2626, 'ug-car-2'),
      createPowerTransformer(propCtx, -163, floorY, 50, Math.PI / 2, 'ug-xfmr'),
      createVendingKiosk(propCtx, -135, floorY, 67.8, Math.PI, 'ug-vending-1'),
      // Lowell District Sub-Vault hand-painted resistance murals
      createGraffitiDecal(propCtx, -166.88, floorY + 1.8, 42, Math.PI / 2, 5.4, 2.5, 2),
      createGraffitiDecal(propCtx, -166.88, floorY + 1.8, 56, Math.PI / 2, 5.2, 2.4, 0),
      createGraffitiDecal(propCtx, -148, floorY + 1.8, 68.88, Math.PI, 6.2, 2.6, 1),
      createGraffitiDecal(propCtx, -154, floorY + 1.8, 27.12, 0, 5.6, 2.4, 3),
    );
    regProp('ug-car-1');
    regProp('ug-car-2');
    regProp('ug-vending-1');
    regElec('elec-ug-xfmr');

    group.add(ugGroup);
  }

  // 11. Streetlights, Traffic Signals, Power Transformers & Crates along outer Metropolis avenues
  const outerLamps: [number, number, number][] = [
    [-109, -60, Math.PI / 2],
    [-109, 60, Math.PI / 2],
    [109, -60, -Math.PI / 2],
    [109, 60, -Math.PI / 2],
    [-60, -109, 0],
    [60, -109, 0],
    [-60, 109, Math.PI],
    [60, 109, Math.PI],
  ];
  outerLamps.forEach(([lx, lz, rotY], i) => {
    group.add(createStreetlight(propCtx, lx, 0, lz, rotY, `cen-out-lamp-${i}`));
    regElec(`elec-cen-out-lamp-${i}`);
  });
  group.add(
    createTrafficSignal(propCtx, -108, 0, -108, 0, 'cen-out-sig-nw'),
    createTrafficSignal(propCtx, 108, 0, 108, Math.PI, 'cen-out-sig-se'),
    createFireHydrant(propCtx, 108, 0, -24, 'cen-out-hyd-1'),
    createBollard(propCtx, -126, 0, 29, 'cen-ug-bollard-1'),
    createBollard(propCtx, -126, 0, 40, 'cen-ug-bollard-2'),
    createCrate(propCtx, -138, 0, -132, 1.6, 1.0, 1.6, 'cen-out-crate-1'),
    createBarrel(propCtx, -140, 0, -132, 0xd97706, 'cen-out-barrel-1'),
    createRoadSign(propCtx, -108, 0, -96, 0, 'speed', 'cen-out-sign-1'),
    createRoadSign(propCtx, 108, 0, 96, Math.PI, 'stop', 'cen-out-sign-2'),
    createTrashBin(propCtx, -108, 0, 22, 'cen-out-bin-1'),
    createTrashBin(propCtx, 42, 0, -138, 'cen-out-bin-2'),
    createCafeTableSet(propCtx, -54, 0, -137, 0xb91c1c, 'cen-bistro-table-1'),
    createCafeTableSet(propCtx, -55, 0, 137, 0x047857, 'cen-cafe-table-1'),
    createJerseyBarrier(propCtx, -126, 0, 24, Math.PI / 2, 'cen-ug-barrier-1'),
    createTrafficCone(propCtx, -126, 0, 44, 'cen-ug-cone-1'),
    createDumpster(propCtx, 65, 0, -155, 0, 'cen-mall-dumpster-1'),
  );
  regElec('elec-cen-out-sig-nw');
  regElec('elec-cen-out-sig-se');
  regElec('elec-cen-out-hyd-1');
  regElec('elec-cen-ug-bollard-1');
  regElec('elec-cen-ug-bollard-2');
  regProp('cen-out-crate-1');
  regProp('cen-out-barrel-1');

  // 12. DENSE METROPOLIS NEIGHBORHOODS, TOWNHOUSES, ROADSIDE STATIONS & PARK STRIPS
  // Strictly clear of ±118 and ±216 avenues, N/S/E/W highways (±9m), and garage pit [-168..-128, 26..70]
  {
    const addLawnStrip = (lx: number, lz: number, lw: number, ld: number) => {
      const m = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(lw, 0.06, ld)),
        ctx.materials.grass,
      );
      m.position.set(lx, 0.03, lz);
      m.receiveShadow = true;
      group.add(m);
    };

    // North-Central commercial & townhouse belt (z = -148..-192; Apex Outfitters enterable at -24, -148 via CityShopSystem)
    group.add(
      createTownhouseRow(propCtx, -90, 0, -148, 0, 3, 'cen-th-nw1'),
      createTownhouseRow(propCtx, 92, 0, -148, 0, 3, 'cen-th-ne1'),
      createBrickApartmentBlock(propCtx, -94, 0, -190, 'cen-apt-nw2'),
      createTownhouseRow(propCtx, -24, 0, -190, Math.PI, 4, 'cen-th-n2'),
      createRoadsideStation(propCtx, 88, 0, -188, Math.PI, 0x0284c7, 'cen-gas-n'),
    );
    addBox('cen-apt-nw2-col', -94, 0, -190, 24, 20.2, 18);

    // West Inner & Outer Residential Neighborhoods (Volt & Circuit Tech enterable at -172, -18 via CityShopSystem)
    addLawnStrip(-254, -108, 36, 148);
    addLawnStrip(-254, 108, 36, 148);
    group.add(
      createTownhouseRow(propCtx, -172, 0, -86, Math.PI / 2, 3, 'cen-th-w1'),
      createTownhouseRow(propCtx, -172, 0, 92, Math.PI / 2, 3, 'cen-th-w2'),
      createSuburbanHouse(propCtx, -252, 0, -184, Math.PI / 2, 0xfef3c7, 0x7c2d12, 'cen-house-w1'),
      createSuburbanHouse(propCtx, -252, 0, -154, Math.PI / 2, 0xdbeafe, 0x334155, 'cen-house-w2'),
      createSuburbanHouse(propCtx, -252, 0, -54, Math.PI / 2, 0xdcfce7, 0x3f3f46, 'cen-house-w4'),
      createSuburbanHouse(propCtx, -252, 0, 52, Math.PI / 2, 0xfef9c3, 0x78350f, 'cen-house-w5'),
      createSuburbanHouse(propCtx, -252, 0, 84, Math.PI / 2, 0xe0e7ff, 0x334155, 'cen-house-w6'),
      createSuburbanHouse(propCtx, -252, 0, 152, Math.PI / 2, 0xf1f5f9, 0x7f1d1d, 'cen-house-w7'),
      createSuburbanHouse(propCtx, -252, 0, 184, Math.PI / 2, 0xffedd5, 0x3f3f46, 'cen-house-w8'),
    );

    // East Inner & Outer Metropolis Neighborhoods (Eastbrook Med-Mart enterable at 158, 92 via CityShopSystem)
    addLawnStrip(256, -110, 36, 150);
    addLawnStrip(256, 110, 36, 150);
    group.add(
      createBrickApartmentBlock(propCtx, 158, 0, -34, 'cen-apt-e1'),
      createTownhouseRow(propCtx, 158, 0, -82, -Math.PI / 2, 3, 'cen-th-e1'),
      createRoadsideStation(propCtx, 250, 0, -26, -Math.PI / 2, 0xd97706, 'cen-gas-e'),
      createSuburbanHouse(propCtx, 252, 0, -175, -Math.PI / 2, 0xfef3c7, 0x334155, 'cen-house-e1'),
      createSuburbanHouse(propCtx, 252, 0, -142, -Math.PI / 2, 0xe0f2fe, 0x475569, 'cen-house-e2'),
      createSuburbanHouse(propCtx, 252, 0, -82, -Math.PI / 2, 0xdcfce7, 0x7c2d12, 'cen-house-e3'),
      createSuburbanHouse(propCtx, 252, 0, 84, -Math.PI / 2, 0xffedd5, 0x78350f, 'cen-house-e5'),
      createTownhouseRow(propCtx, 252, 0, 156, -Math.PI / 2, 4, 'cen-th-e2'),
      createSuburbanHouse(propCtx, 252, 0, 252, -Math.PI / 2, 0xe2e8f0, 0x334155, 'cen-house-e6'),
    );
    addBox('cen-apt-e1-col', 158, 0, -34, 24, 20.2, 18);

    // North & South Outer Suburban Belts (z = ±252)
    addLawnStrip(-130, -254, 190, 36);
    addLawnStrip(110, -254, 150, 36);
    addLawnStrip(-130, 254, 190, 36);
    addLawnStrip(110, 254, 150, 36);
    group.add(
      createSuburbanHouse(propCtx, -245, 0, -252, 0, 0xe2e8f0, 0x334155, 'cen-house-n1'),
      createSuburbanHouse(propCtx, -98, 0, -252, 0, 0xfef3c7, 0x7c2d12, 'cen-house-n2'),
      createSuburbanHouse(propCtx, -60, 0, -252, 0, 0xdbeafe, 0x475569, 'cen-house-n3'),
      createSuburbanHouse(propCtx, -28, 0, -252, 0, 0xdcfce7, 0x3f3f46, 'cen-house-n4'),
      createSuburbanHouse(propCtx, 32, 0, -252, 0, 0xffedd5, 0x78350f, 'cen-house-n5'),
      createSuburbanHouse(propCtx, 74, 0, -252, 0, 0xf1f5f9, 0x334155, 'cen-house-n6'),
      createTownhouseRow(propCtx, 118, 0, -252, 0, 3, 'cen-th-n3'),
      // South neighborhoods
      createTownhouseRow(propCtx, -92, 0, 150, Math.PI, 3, 'cen-th-sw1'),
      createSuburbanHouse(propCtx, -92, 0, 188, 0, 0xe0f2fe, 0x7c2d12, 'cen-house-s2'),
      createSuburbanHouse(propCtx, -30, 0, 188, 0, 0xdcfce7, 0x334155, 'cen-house-s3'),
      createTownhouseRow(propCtx, 102, 0, 150, Math.PI, 3, 'cen-th-se1'),
      createSuburbanHouse(propCtx, -242, 0, 252, Math.PI, 0xf1f5f9, 0x3f3f46, 'cen-house-s4'),
      createSuburbanHouse(propCtx, -150, 0, 252, Math.PI, 0xffedd5, 0x78350f, 'cen-house-s5'),
      createSuburbanHouse(propCtx, -95, 0, 252, Math.PI, 0xdbeafe, 0x334155, 'cen-house-s6'),
      createSuburbanHouse(propCtx, -45, 0, 252, Math.PI, 0xfef9c3, 0x7c2d12, 'cen-house-s7'),
      createSuburbanHouse(propCtx, 45, 0, 252, Math.PI, 0xdcfce7, 0x475569, 'cen-house-s8'),
      createSuburbanHouse(propCtx, 98, 0, 252, Math.PI, 0xfce7f3, 0x334155, 'cen-house-s9'),
      createTownhouseRow(propCtx, 160, 0, 252, Math.PI, 4, 'cen-th-s2'),
    );

    // Boulevard lights along ±216m outer ring + park furniture + billboards + parked cars
    const blvdLamps: [number, number, number][] = [
      [-206, -135, -Math.PI / 2],
      [-206, 0, -Math.PI / 2],
      [-206, 135, -Math.PI / 2],
      [206, -135, Math.PI / 2],
      [206, 0, Math.PI / 2],
      [206, 135, Math.PI / 2],
      [-135, -206, Math.PI],
      [0, -206, Math.PI],
      [135, -206, Math.PI],
      [-135, 206, 0],
      [0, 206, 0],
      [135, 206, 0],
    ];
    blvdLamps.forEach(([lx, lz, rotY], i) => {
      group.add(createStreetlight(propCtx, lx, 0, lz, rotY, `cen-blvd-lamp-${i}`));
      regElec(`elec-cen-blvd-lamp-${i}`);
    });

    group.add(
      createBillboard(propCtx, 18, 0, -280, -0.2, 0x0b132b, 0x00f0ff, 'cen-bb-north'),
      createBillboard(propCtx, 278, 0, -18, -Math.PI / 2, 0x160a14, 0xe11d48, 'cen-bb-east'),
      createBillboard(propCtx, -278, 0, 18, Math.PI / 2, 0x0f172a, 0x84cc16, 'cen-bb-west'),
      createBillboard(propCtx, -18, 0, 280, Math.PI, 0x140d29, 0xa855f7, 'cen-bb-south'),
      createPicnicTable(propCtx, 36, 0.14, 158, 0, 'cen-park-picnic-1'),
      createPicnicTable(propCtx, 52, 0.14, 142, Math.PI / 2, 'cen-park-picnic-2'),
      createParkBench(propCtx, 52, 0.14, 158, Math.PI, 'cen-park-b2'),
      createParkBench(propCtx, 142, 0, -133, 0, 'cen-hosp-bench-1'),
      createTrashBin(propCtx, 144, 0, -133, 'cen-hosp-bin-1'),
      createParkedCar(propCtx, 42, 0, -136, Math.PI / 2, 0x2563eb, 'cen-mall-car-1', 'sedan'),
      createParkedCar(propCtx, 50, 0, -136, Math.PI / 2, 0x64748b, 'cen-mall-car-2', 'suv'),
      createParkedCar(propCtx, -24, 0, -136, -Math.PI / 2, 0xdc2626, 'cen-bistro-car-1', 'coupe'),
      createParkedCar(propCtx, 142, 0, 142, 0, 0x0f766e, 'cen-univ-car-1', 'sedan'),
      createParkedCar(propCtx, 174, 0, 142, 0, 0xf8fafc, 'cen-univ-car-2', 'van'),
      createParkedCar(propCtx, -238, 0, -154, 0, 0x1e3a8a, 'cen-sub-car-1', 'sedan'),
      createParkedCar(propCtx, -238, 0, 84, Math.PI, 0xb45309, 'cen-sub-car-2', 'suv'),
      createParkedCar(propCtx, 238, 0, -82, 0, 0x334155, 'cen-sub-car-3', 'sedan'),
      createParkedCar(propCtx, 238, 0, 84, Math.PI, 0x065f46, 'cen-sub-car-4', 'coupe'),
      createParkedCar(propCtx, -95, 0, 238, Math.PI / 2, 0x475569, 'cen-sub-car-5', 'van'),
      createParkedCar(propCtx, 45, 0, 238, -Math.PI / 2, 0x991b1b, 'cen-sub-car-6', 'sedan'),
      // Stage 3 sci-fi civic street props & Lowell resistance graffiti
      createChargingStation(propCtx, 60, 0, -140, 0, 'cen-mall-charger'),
      createChargingStation(propCtx, 134, 0, 40, Math.PI / 2, 'cen-term-charger'),
      createChargingStation(propCtx, 136, 0, -133, 0, 'cen-hosp-charger'),
      createVendingKiosk(propCtx, 134, 0, 54, Math.PI / 2, 'cen-term-vending'),
      createVendingKiosk(propCtx, 28, 0, -140, 0, 'cen-mall-vending'),
      createTrashRobot(propCtx, 36, 0, -138, 0.3, 'cen-mall-bot'),
      createTrashRobot(propCtx, 38, 0.14, 152, -0.5, 'cen-park-bot'),
      createDigitalWayfinder(propCtx, 136, 0, 24, Math.PI / 2, 'cen-term-wayfinder'),
      createDigitalWayfinder(propCtx, 22, 0, -132, 0, 'cen-mall-wayfinder'),
      createRobotFoodStall(propCtx, 32, 0.14, 134, 0, 0x00f0ff, 'cen-park-foodstall'),
      createRobotFoodStall(propCtx, 138, 0, 174, 0, 0xa855f7, 'cen-univ-foodstall'),
      createGlowingPlanter(propCtx, 144, 0, -134, 0, 0x00f0ff, 'cen-hosp-planter'),
      // Lowell West residences & side-alley resistance graffiti
      createGraffitiDecal(propCtx, -172, 2.1, -35.9, 0, 5.0, 2.3, 0),
      createGraffitiDecal(propCtx, -159.9, 2.1, -45, Math.PI / 2, 4.6, 2.2, 2),
      createGraffitiDecal(propCtx, -172, 2.1, 185.9, Math.PI, 5.2, 2.4, 1),
      createGraffitiDecal(propCtx, -184.1, 2.1, 195, -Math.PI / 2, 4.6, 2.2, 3),
    );
    regProp('cen-park-picnic-1');
    regProp('cen-park-picnic-2');
    regProp('cen-mall-car-1');
    regProp('cen-mall-car-2');
    regProp('cen-univ-car-1');
    regProp('cen-sub-car-1');
    regProp('cen-term-vending');
    regProp('cen-mall-vending');
    regProp('cen-mall-bot');
    regProp('cen-park-bot');
    regElec('elec-cen-mall-charger');
    regElec('elec-cen-term-charger');
    regElec('elec-cen-hosp-charger');

    // Instanced boulevard trees, neighborhood yard trees, shrubs, and fences
    const trees: InstancedTreePlacement[] = [];
    for (let p = -180; p <= 180; p += 36) {
      if (Math.abs(p) < 16 || Math.abs(Math.abs(p) - 118) < 16) continue;
      trees.push({ x: -203, y: 0, z: p, scale: 1.05, rotY: p * 0.2 });
      trees.push({ x: 203, y: 0, z: p, scale: 1.0, rotY: p * 0.3 });
      trees.push({ x: p, y: 0, z: -203, scale: 1.02, rotY: p * 0.4 });
      trees.push({ x: p, y: 0, z: 203, scale: 0.98, rotY: p * 0.5 });
    }
    for (const [tx, tz] of [
      [-103, -65], [-103, 65], [103, -65], [103, 65],
      [-65, -103], [65, -103], [-65, 103], [65, 103],
      [-262, -168], [-262, -70], [-262, 68], [-262, 168],
      [264, -158], [264, -68], [264, 66], [264, 175],
      [-115, -264], [-42, -264], [52, -264], [135, -264],
      [-115, 264], [-65, 264], [65, 264], [125, 264],
      [148, 174], [172, 192], [32, 140], [54, 162],
    ]) {
      trees.push({ x: tx, y: 0, z: tz, scale: 0.95 + ((Math.abs(tx + tz) % 7) * 0.04), rotY: tx * 0.1 });
    }
    group.add(createInstancedTrees(propCtx, 'deciduous', trees));

    const shrubs: InstancedTreePlacement[] = [];
    for (const t of trees) {
      shrubs.push({ x: t.x + 2.2, y: 0, z: t.z + 1.5, scale: 0.85, rotY: t.x });
      shrubs.push({ x: t.x - 1.8, y: 0, z: t.z - 2.0, scale: 0.72, rotY: t.z });
    }
    group.add(createInstancedShrubs(propCtx, shrubs, 0x3b7236));

    const fences = [
      ...[-190, -182, -174, -166, -158, -94, -86, -78, -50, 50, 58, 66, 74].map((fz) => ({
        x: -237,
        y: 0,
        z: fz,
        rotY: Math.PI / 2,
        len: 4.0,
      })),
      ...[-105, -97, -89, -65, -57, -49, 40, 48, 56, 92, 100, 108].map((fx) => ({
        x: fx,
        y: 0,
        z: 237,
        rotY: 0,
        len: 4.0,
      })),
    ];
    group.add(createInstancedFences(propCtx, fences, 0xe2e8f0));
  }

  return {
    id: 'central',
    group,
    colliderIds: [],
    propIds: [],
    electricalIds: [],
    doorIds: [],
    subsurfaceZoneIds: ['subsurface-garage'],
    npcSpecs: [
      { id: 'cen-npc-1', x: 145.6, z: -130.0, yaw: 0.4, role: 'talker' },
      { id: 'cen-npc-1b', x: 146.8, z: -130.0, yaw: -2.6, role: 'talker' },
      { id: 'cen-npc-2', x: -175, z: 125.5, yaw: 0.2, role: 'phone' },
      { id: 'cen-npc-sit-hosp', x: 142.0, z: -132.9, yaw: 0, role: 'sitter' },
      { id: 'cen-npc-sit-park', x: 31.0, z: 158.1, yaw: 0, role: 'sitter' },
      {
        id: 'cen-npc-3',
        x: 32,
        z: -134,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.7,
        waypoints: [
          { x: 20, z: -134 },
          { x: 62, z: -134 },
          { x: 62, z: -140 },
          { x: 20, z: -140 },
        ],
      },
      {
        id: 'cen-npc-4',
        x: 131,
        z: 36,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: 130, z: 28 },
          { x: 130, z: 66 },
          { x: 132.5, z: 66 },
          { x: 132.5, z: 28 },
        ],
      },
      {
        id: 'cen-npc-univ-w1',
        x: 152,
        z: 170,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.65,
        waypoints: [
          { x: 146, z: 168 },
          { x: 174, z: 168 },
          { x: 174, z: 194 },
          { x: 146, z: 194 },
        ],
      },
      { id: 'cen-npc-univ-t1', x: 155, z: 172, yaw: 0.4, role: 'talker' },
      { id: 'cen-npc-univ-t2', x: 156.2, z: 172.5, yaw: -2.7, role: 'talker' },
      { id: 'cen-npc-mall-ph', x: 46, z: -139, yaw: 0.2, role: 'phone' },
      { id: 'cen-npc-bistro-t1', x: -53, z: -139, yaw: 1.4, role: 'talker' },
      { id: 'cen-npc-bistro-t2', x: -51.8, z: -139, yaw: -1.6, role: 'talker' },
      {
        id: 'cen-npc-west-sub',
        x: -234,
        z: -165,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.55,
        waypoints: [
          { x: -234, z: -190 },
          { x: -234, z: -45 },
          { x: -238, z: -45 },
          { x: -238, z: -190 },
        ],
      },
      {
        id: 'cen-npc-east-sub',
        x: 234,
        z: -160,
        yaw: Math.PI,
        role: 'walker',
        walkSpeed: 1.6,
        waypoints: [
          { x: 234, z: -180 },
          { x: 234, z: -65 },
          { x: 238, z: -65 },
          { x: 238, z: -180 },
        ],
      },
      {
        id: 'cen-npc-south-walk',
        x: -80,
        z: 234,
        yaw: Math.PI / 2,
        role: 'walker',
        walkSpeed: 1.6,
        waypoints: [
          { x: -160, z: 234 },
          { x: -25, z: 234 },
          { x: -25, z: 238 },
          { x: -160, z: 238 },
        ],
      },
      {
        id: 'cen-npc-park-walk',
        x: 26,
        z: 146,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: 26, z: 136 },
          { x: 50, z: 136 },
          { x: 50, z: 162 },
          { x: 26, z: 162 },
        ],
      },
      { id: 'cen-npc-police-ph', x: -158, z: 126.0, yaw: -0.4, role: 'phone' },
      { id: 'cen-npc-gas-e', x: 242, z: -26, yaw: -Math.PI / 2, role: 'phone' },
      { id: 'cen-npc-gas-n', x: 88, z: -197, yaw: Math.PI, role: 'talker' },
    ],
    trafficRoutes: [
      {
        id: 'central-outer-ring',
        waypoints: [
          { x: -115, z: -115 },
          { x: 115, z: -115 },
          { x: 115, z: 115 },
          { x: -115, z: 115 },
        ],
        vehicles: [
          { kind: 'sedan', color: 0x1e40af, maxSpeed: 11.5, wpStart: 0 },
          { kind: 'coupe', color: 0x991b1b, maxSpeed: 12.4, wpStart: 0 },
          { kind: 'suv', color: 0x0f766e, maxSpeed: 10.4, wpStart: 1 },
          { kind: 'bus', color: 0xd97706, maxSpeed: 8.6, wpStart: 2 },
          { kind: 'van', color: 0xf1f5f9, maxSpeed: 9.6, wpStart: 3 },
        ],
      },
      {
        id: 'central-outer-boulevard',
        waypoints: [
          { x: -214, z: -214 },
          { x: -214, z: 214 },
          { x: 214, z: 214 },
          { x: 214, z: -214 },
        ],
        vehicles: [
          { kind: 'bus', color: 0xf59e0b, maxSpeed: 9.2, wpStart: 0 },
          { kind: 'sedan', color: 0x334155, maxSpeed: 12.2, wpStart: 1 },
          { kind: 'truck', color: 0x1e3a8a, maxSpeed: 9.8, wpStart: 2 },
          { kind: 'suv', color: 0x065f46, maxSpeed: 11.6, wpStart: 3 },
        ],
      },
    ],
    encounterZones: [
      {
        id: 'zone-cen-park',
        label: 'Metropolis South Park Patrol',
        center: { x: 42, y: 0.2, z: 150 },
        patrolPoints: [
          { x: 28, y: 0.2, z: 138 },
          { x: 50, y: 0.2, z: 138 },
          { x: 50, y: 0.2, z: 164 },
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 28,
      },
    ],
    dispose: () => {},
  };
}
