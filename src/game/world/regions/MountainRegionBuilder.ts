import * as THREE from 'three';
import {
  createAlpineChalet,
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
  createJerseyBarrier,
  createParkBench,
  createParkedCar,
  createPicnicTable,
  createRoadSign,
  createStreetlight,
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

export function buildMountainRegion(ctx: RegionBuildContext): BuiltRegionContent {
  const group = new THREE.Group();
  group.name = 'Region_Mountain';

  const propCtx: PropBuilderContext = {
    materials: ctx.materials,
    collision: ctx.collision,
    dynamicObjects: ctx.dynamicObjects,
    trackGeo: ctx.trackGeo,
    trackMat: ctx.trackMat,
  };

  // 1. Alpine Heightfield Terrain Patch (Valley Greens -> Granite Cliff -> Snow Peaks)
  const terrain = createTerrainPatch(
    ctx,
    -580,
    640,
    -950,
    -280,
    72,
    56,
    (_x, y, _z, out) => {
      if (y > 34) {
        out.setHex(0xeaf0f6); // High snowline
      } else if (y > 19) {
        out.setHex(0x6b7280); // Alpine granite rock
      } else if (y > 7) {
        out.setHex(0x3f623c); // Mountain pine forest floor
      } else {
        out.setHex(0x4d7743); // Valley meadow
      }
    },
    -0.02,
  );
  group.add(terrain);

  // 2. MOUNTAIN PASS TUNNEL (x=0, z=-420..-500)
  {
    const tzCenter = -460;
    const tunLen = 80;
    const tunW = 14;
    const tunH = 7.2;

    const wallGeo = ctx.trackGeo(new THREE.BoxGeometry(2.4, tunH, tunLen));
    const wallL = new THREE.Mesh(wallGeo, ctx.materials.scifiNavyPanel);
    wallL.position.set(-tunW * 0.5 - 1.2, tunH * 0.5, tzCenter);
    wallL.castShadow = true;
    const wallR = new THREE.Mesh(wallGeo, ctx.materials.scifiNavyPanel);
    wallR.position.set(tunW * 0.5 + 1.2, tunH * 0.5, tzCenter);
    wallR.castShadow = true;

    const roof = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(tunW + 6, 3.0, tunLen)),
      ctx.materials.scifiCharcoal,
    );
    roof.position.set(0, tunH + 1.5, tzCenter);
    roof.castShadow = true;
    roof.receiveShadow = true;

    // Emissive interior guide strips & glowing portal trims (zero PointLights!)
    const stripGeo = ctx.trackGeo(new THREE.BoxGeometry(0.18, 0.28, tunLen - 3));
    for (const side of [-1, 1]) {
      const midStrip = new THREE.Mesh(stripGeo, ctx.materials.neonViolet);
      midStrip.position.set(side * (tunW * 0.5 - 0.05), 3.4, tzCenter);
      const topStrip = new THREE.Mesh(stripGeo, ctx.materials.neonCyan);
      topStrip.position.set(side * (tunW * 0.5 - 0.05), tunH - 0.6, tzCenter);
      group.add(midStrip, topStrip);
    }
    for (const pz of [tzCenter - tunLen * 0.5, tzCenter + tunLen * 0.5]) {
      const portalTrim = new THREE.Mesh(
        ctx.trackGeo(new THREE.BoxGeometry(tunW + 5.2, 0.32, 0.3)),
        ctx.materials.neonViolet,
      );
      portalTrim.position.set(0, tunH + 0.1, pz);
      group.add(portalTrim);
    }

    group.add(wallL, wallR, roof);
    addStaticBoxCollider(ctx, 'mtn-tun-wall-l', -tunW * 0.5 - 1.2, 0, tzCenter, 2.4, tunH + 2, tunLen);
    addStaticBoxCollider(ctx, 'mtn-tun-wall-r', tunW * 0.5 + 1.2, 0, tzCenter, 2.4, tunH + 2, tunLen);
    addStaticBoxCollider(ctx, 'mtn-tun-roof', 0, tunH, tzCenter, tunW + 6, 3.0, tunLen);
  }

  // 3. CRYSTAL FALLS WATERFALL & ALPINE RIVER BASIN (x=190, z=-660)
  const fallsUniforms = { uTime: { value: 0 } };
  {
    const fx = 195;
    const fz = -665;
    const basinY = getTerrainHeight(170, -640);

    // Granite cliff face behind waterfall
    const cliff = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(36, 34, 24)),
      ctx.materials.concreteDark,
    );
    cliff.position.set(fx + 14, basinY + 15, fz);
    cliff.castShadow = true;
    cliff.receiveShadow = true;
    group.add(cliff);
    addStaticBoxCollider(ctx, 'mtn-falls-cliff', fx + 14, basinY - 2, fz, 36, 34, 24);

    // Waterfall cascading water sheet with scrolling UV foam shader
    const fallsMat = ctx.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      }),
    );
    fallsMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = fallsUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.z += sin(position.y * 0.9 + uTime * 7.5) * 0.35;`,
        );
    };

    const waterfall = new THREE.Mesh(
      ctx.trackGeo(new THREE.PlaneGeometry(11, 27, 8, 18)),
      fallsMat,
    );
    waterfall.userData.noMerge = true;
    waterfall.rotation.y = -Math.PI / 2;
    waterfall.position.set(fx - 4.3, basinY + 13.5, fz);
    group.add(waterfall);

    // Alpine Pool & River flowing West into Valley
    const pool = new THREE.Mesh(
      ctx.trackGeo(new THREE.CircleGeometry(28, 24)),
      ctx.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0ea5e9,
          roughness: 0.14,
          transparent: true,
          opacity: 0.82,
        }),
      ),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(fx - 22, basinY + 0.45, fz + 6);
    group.add(pool);
  }

  // 4. HOLLOW PEAK NATURAL CAVE (x=-145, z=-600) with Telekinesis Cave Boulder!
  {
    const cx = -145;
    const cz = -605;
    const cy = getTerrainHeight(cx, cz);

    // Stone cavern left/right walls + arched rock ceiling leaving wide hollow interior
    const rockMat = ctx.materials.concreteDark;
    const wallL = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(4, 9, 28)), rockMat);
    wallL.position.set(cx - 8, cy + 4.5, cz - 8);
    const wallR = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(4, 9, 28)), rockMat);
    wallR.position.set(cx + 8, cy + 4.5, cz - 8);
    const backWall = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(20, 9, 4)), rockMat);
    backWall.position.set(cx, cy + 4.5, cz - 22);
    const ceiling = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(22, 4.5, 30)), rockMat);
    ceiling.position.set(cx, cy + 10.2, cz - 8);
    ceiling.castShadow = true;

    // Emissive cyan crystal veins illuminating the inner cavern (zero PointLights)
    const crystalL = new THREE.Mesh(
      ctx.trackGeo(new THREE.OctahedronGeometry(0.95, 0)),
      ctx.materials.neonCyan,
    );
    crystalL.scale.set(0.6, 2.4, 0.6);
    crystalL.position.set(cx - 5.2, cy + 3.2, cz - 14);
    const crystalR = new THREE.Mesh(
      ctx.trackGeo(new THREE.OctahedronGeometry(0.85, 0)),
      ctx.materials.neonViolet,
    );
    crystalR.scale.set(0.55, 2.1, 0.55);
    crystalR.position.set(cx + 5.2, cy + 3.0, cz - 16);

    group.add(wallL, wallR, backWall, ceiling, crystalL, crystalR);
    addStaticBoxCollider(ctx, 'mtn-cave-l', cx - 8, cy, cz - 8, 4, 9, 28);
    addStaticBoxCollider(ctx, 'mtn-cave-r', cx + 8, cy, cz - 8, 4, 9, 28);
    addStaticBoxCollider(ctx, 'mtn-cave-back', cx, cy, cz - 22, 20, 9, 4);
    addStaticBoxCollider(ctx, 'mtn-cave-ceil', cx, cy + 8, cz - 8, 22, 4.5, 30);

    // Heavy Cave Boulder blocking inner crystal chamber -> Liftable with Telekinesis!
    const boulderGroup = new THREE.Group();
    const bPos = { x: cx, y: cy, z: cz - 5 };
    boulderGroup.position.set(bPos.x, bPos.y, bPos.z);
    const boulderMesh = new THREE.Mesh(
      ctx.trackGeo(new THREE.DodecahedronGeometry(2.6, 1)),
      ctx.materials.concreteMid,
    );
    boulderMesh.position.y = 2.4;
    boulderMesh.castShadow = true;
    boulderGroup.add(boulderMesh);
    group.add(boulderGroup);

    addStaticBoxCollider(ctx, 'mtn-cave-boulder', bPos.x, bPos.y, bPos.z, 4.8, 4.8, 4.8, {
      blockCamera: false,
      tag: 'boulder',
    });
    ctx.dynamicObjects.registerProp({
      id: 'prop-mtn-cave-boulder',
      name: 'Ancient Cave Boulder',
      mesh: boulderGroup,
      colliderIds: ['mtn-cave-boulder'],
      width: 4.8,
      height: 4.8,
      depth: 4.8,
      weight: 3.4,
      weightLabel: 'Heavy',
      liftCost: 26,
      holdCostPerSec: 6.5,
    });
    ctx.trackProp('prop-mtn-cave-boulder');
  }

  // 5. EAGLE CREST FIRE LOOKOUT WATCHTOWER (x=-245, z=-745) + VALLEY RANGER CABIN
  {
    const tx = -245;
    const tz = -745;
    const ty = getTerrainHeight(tx, tz);

    const stilts = new THREE.Group();
    stilts.position.set(tx, ty, tz);
    const legGeo = ctx.trackGeo(new THREE.BoxGeometry(0.6, 8, 0.6));
    for (const [lx, lz] of [
      [-3.5, -3.5],
      [3.5, -3.5],
      [-3.5, 3.5],
      [3.5, 3.5],
    ]) {
      const leg = new THREE.Mesh(legGeo, ctx.materials.woodBench);
      leg.position.set(lx, 4, lz);
      leg.castShadow = true;
      stilts.add(leg);
    }
    const deck = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(9.5, 0.5, 9.5)),
      ctx.materials.scifiNavyPanel,
    );
    deck.position.y = 8.0;
    deck.castShadow = true;
    const deckRim = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(9.7, 0.2, 9.7)),
      ctx.materials.neonViolet,
    );
    deckRim.position.y = 8.25;
    stilts.add(deck, deckRim);

    const cabin = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(6.8, 3.6, 6.8)),
      ctx.materials.glassStorefront,
    );
    cabin.position.y = 10.0;
    stilts.add(cabin);

    const roof = new THREE.Mesh(
      ctx.trackGeo(new THREE.ConeGeometry(6.2, 2.4, 4)),
      ctx.materials.scifiCharcoal,
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 13.0;
    const beaconCap = new THREE.Mesh(
      ctx.trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 0.8, 8)),
      ctx.materials.killaRedEmissive,
    );
    beaconCap.position.y = 14.3;
    stilts.add(roof, beaconCap);
    group.add(stilts);
    addStaticBoxCollider(ctx, 'mtn-lookout-tower', tx, ty, tz, 9.5, 8.4, 9.5);
    addStaticBoxCollider(ctx, 'mtn-lookout-cabin', tx, ty + 8.4, tz, 6.8, 3.6, 6.8);
    addStaticBoxCollider(ctx, 'mtn-lookout-roof', tx, ty + 12.0, tz, 6.4, 2.2, 6.4);
  }

  // Remote Ranger Station Log Cabin in Valley (x=42, z=-580) + Hinged Door
  {
    const rx = 42;
    const rz = -580;
    const ry = getTerrainHeight(rx, rz);
    const cabin = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(12, 4.6, 10)),
      ctx.materials.woodBench,
    );
    cabin.position.set(rx, ry + 2.3, rz);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    group.add(cabin);
    const roof = new THREE.Mesh(
      ctx.trackGeo(new THREE.ConeGeometry(9.2, 3.2, 4)),
      ctx.materials.concreteDark,
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(rx, ry + 6.2, rz);
    group.add(roof);
    addStaticBoxCollider(ctx, 'mtn-ranger-cabin', rx, ry, rz, 12, 5.0, 10);
    group.add(
      createHingedDoor(ctx, 'door-mtn-cabin', 'Ranger Cabin Door', rx, ry, rz + 5.2, 0, 0x7c2d12),
    );
    group.add(createCrate(propCtx, rx + 8, ry, rz + 2, 1.5, 1.1, 1.5, 'mtn-crate-1'));
    ctx.trackProp('mtn-crate-1');
  }

  // 6. DENSE ALPINE PINE FOREST (InstancedMesh, 2-tiered evergreen crowns)
  const trunkGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 4.5, 7));
  const pineGeo = ctx.trackGeo(new THREE.ConeGeometry(2.75, 5.8, 7));
  const pineUpperGeo = ctx.trackGeo(new THREE.ConeGeometry(1.9, 4.8, 7));
  const pineCoords: [number, number, number][] = [];
  for (let i = 0; i < 240; i++) {
    const px = -510 + ((i * 193) % 1040);
    const pz = -880 + ((i * 271) % 540);
    if (Math.abs(px) < 18 && pz > -660) continue; // Keep highway/tunnel clear
    if (Math.hypot(px - 42, pz - -580) < 28) continue;
    if (Math.hypot(px - -145, pz - -605) < 26) continue;
    const py = getTerrainHeight(px, pz);
    if (py > 32) continue; // Above treeline
    pineCoords.push([px, pz, 0.8 + (i % 6) * 0.16]);
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, ctx.materials.bark, pineCoords.length);
  const pines = new THREE.InstancedMesh(pineGeo, ctx.materials.foliageDeep, pineCoords.length);
  const pinesUpper = new THREE.InstancedMesh(pineUpperGeo, ctx.materials.foliageMid, pineCoords.length);
  const dummy = new THREE.Object3D();
  pineCoords.forEach(([px, pz, sc], i) => {
    const py = getTerrainHeight(px, pz);
    dummy.position.set(px, py + 2.2 * sc, pz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 5.6 * sc, pz);
    dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 8.4 * sc, pz);
    dummy.updateMatrix();
    pinesUpper.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  pines.instanceMatrix.needsUpdate = true;
  pinesUpper.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  pines.computeBoundingSphere();
  pinesUpper.computeBoundingSphere();
  group.add(trunks, pines, pinesUpper);

  // Roadside mountain boulders, barriers & tunnel approach sign
  const b1Y = getTerrainHeight(-12, -395);
  const b2Y = getTerrainHeight(13, -530);
  const b3Y = getTerrainHeight(55, -572);
  group.add(
    createRoadSign(propCtx, 8.2, getTerrainHeight(8.2, -412), -412, 0, 'speed', 'mtn-sign-tunnel'),
    createJerseyBarrier(propCtx, -8.5, getTerrainHeight(-8.5, -416), -416, Math.PI / 2, 'mtn-barrier-1'),
    createJerseyBarrier(propCtx, 8.5, getTerrainHeight(8.5, -416), -416, Math.PI / 2, 'mtn-barrier-2'),
    createBoulder(propCtx, -12, b1Y, -395, 1.2, 'mtn-boulder-1'),
    createBoulder(propCtx, 13, b2Y, -530, 1.35, 'mtn-boulder-2'),
    createBoulder(propCtx, 55, b3Y, -572, 1.1, 'mtn-boulder-3'),
  );
  ctx.trackProp('mtn-sign-tunnel');
  ctx.trackProp('mtn-barrier-1');
  ctx.trackProp('mtn-barrier-2');
  ctx.trackProp('mtn-boulder-1');
  ctx.trackProp('mtn-boulder-2');
  ctx.trackProp('mtn-boulder-3');

  // 7. ALPINE CHALET VILLAGE, TRAILHEAD STATION & CRYSTAL FALLS PICNIC GROVE
  {
    const chaletSpots: [number, number, number, string][] = [
      [-78, -542, 0.2, 'mtn-chalet-1'],
      [-38, -542, -0.1, 'mtn-chalet-2'],
      [-82, -578, Math.PI / 2, 'mtn-chalet-3'],
      [74, -546, -0.2, 'mtn-chalet-4'],
      [82, -588, -Math.PI / 2, 'mtn-chalet-5'],
      [30, -626, Math.PI, 'mtn-chalet-6'],
      [76, -688, Math.PI - 0.15, 'mtn-chalet-7'],
    ];
    for (const [cx, cz, rotY, cid] of chaletSpots) {
      const cy = getTerrainHeight(cx, cz);
      group.add(createAlpineChalet(propCtx, cx, cy, cz, rotY, cid));
    }

    // Trailhead Fuel & Supply Station right north of tunnel exit
    const stY = getTerrainHeight(-24, -524);
    group.add(
      createRoadsideStation(propCtx, -24, stY, -524, Math.PI / 2, 0x15803d, 'mtn-trail-station'),
    );

    // Stone & Timber Ranger Bunkhouse across from Ranger Cabin
    const bhY = getTerrainHeight(24, -552);
    group.add(
      createSuburbanHouse(
        propCtx,
        24,
        bhY,
        -552,
        -Math.PI / 2,
        0x8c5a3c,
        0x334155,
        'mtn-bunkhouse',
        false,
      ),
    );

    // Valley Road & Crystal Falls Streetlights
    const lightSpots: [number, number, number][] = [
      [11, -545, -Math.PI / 2],
      [-11, -545, Math.PI / 2],
      [11, -605, -Math.PI / 2],
      [-11, -605, Math.PI / 2],
      [48, -640, Math.PI],
      [96, -646, Math.PI],
    ];
    lightSpots.forEach(([lx, lz, rotY], idx) => {
      const ly = getTerrainHeight(lx, lz);
      const id = `mtn-light-${idx}`;
      group.add(createStreetlight(propCtx, lx, ly, lz, rotY, id));
      ctx.trackProp(id);
    });

    // Trailhead Billboard
    const bbY = getTerrainHeight(18, -522);
    group.add(
      createBillboard(propCtx, 18, bbY, -522, -0.35, 0x160f2e, 0xa855f7, 'mtn-billboard-1'),
    );

    // Picnic tables & park benches at Ranger Cabin, Chalet green, & Crystal Falls overlook
    const picnicSpots: [number, number, number, string][] = [
      [53, -585, 0.25, 'mtn-picnic-1'],
      [-58, -558, -0.15, 'mtn-picnic-2'],
      [135, -648, -Math.PI / 3, 'mtn-picnic-3'],
      [138, -668, Math.PI / 4, 'mtn-picnic-4'],
    ];
    for (const [px, pz, rotY, pid] of picnicSpots) {
      group.add(createPicnicTable(propCtx, px, getTerrainHeight(px, pz), pz, rotY, pid));
      ctx.trackProp(pid);
    }

    const benchSpots: [number, number, number, string][] = [
      [34, -574, 0, 'mtn-bench-1'],
      [144, -658, -Math.PI / 2, 'mtn-bench-2'],
      [-24, -566, Math.PI / 2, 'mtn-bench-3'],
    ];
    for (const [bx, bz, rotY, bid] of benchSpots) {
      group.add(createParkBench(propCtx, bx, getTerrainHeight(bx, bz), bz, rotY, bid));
      ctx.trackProp(bid);
    }

    // Parked Vehicles & Woodshed Supply Clutter
    const parkedSpecs: [
      number,
      number,
      number,
      number,
      string,
      'suv' | 'van' | 'truck' | 'coupe',
    ][] = [
      [27, -576, 0.15, 0x166534, 'mtn-car-1', 'suv'],
      [-18, -536, Math.PI / 2, 0xd97706, 'mtn-car-2', 'van'],
      [-54, -546, Math.PI, 0x475569, 'mtn-car-3', 'truck'],
      [126, -668, -0.4, 0x0284c7, 'mtn-car-4', 'coupe'],
    ];
    for (const [vx, vz, rotY, col, vid, kind] of parkedSpecs) {
      group.add(createParkedCar(propCtx, vx, getTerrainHeight(vx, vz), vz, rotY, col, vid, kind));
      ctx.trackProp(vid);
    }

    group.add(
      createCrate(propCtx, 35, getTerrainHeight(35, -584), -584, 1.4, 1.0, 1.4, 'mtn-crate-2'),
      createBarrel(propCtx, 70, getTerrainHeight(70, -554), -554, 0x991b1b, 'mtn-barrel-1'),
      createCrate(propCtx, -75, getTerrainHeight(-75, -551), -551, 1.3, 1.0, 1.3, 'mtn-crate-3'),
    );
    ctx.trackProp('mtn-crate-2');
    ctx.trackProp('mtn-barrel-1');
    ctx.trackProp('mtn-crate-3');

    // Rustic Split-Rail Fences bordering valley meadow paths
    const fenceSegs: { x: number; y: number; z: number; rotY: number; len?: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const fx = -88 + i * 4.2;
      fenceSegs.push({ x: fx, y: getTerrainHeight(fx, -530), z: -530, rotY: 0, len: 4.1 });
      const fx2 = 62 + i * 4.2;
      fenceSegs.push({ x: fx2, y: getTerrainHeight(fx2, -534), z: -534, rotY: 0, len: 4.1 });
    }
    for (let i = 0; i < 6; i++) {
      const fz = -596 - i * 4.2;
      fenceSegs.push({ x: 92, y: getTerrainHeight(92, fz), z: fz, rotY: Math.PI / 2, len: 4.1 });
    }
    group.add(createInstancedFences(propCtx, fenceSegs, 0x6b4423));

    // Alpine Meadow Shrubs & Granite Boulder Clusters (InstancedMesh)
    const shrubs: InstancedTreePlacement[] = [];
    for (let i = 0; i < 120; i++) {
      const sx = -420 + ((i * 137) % 860);
      const sz = -820 + ((i * 211) % 480);
      if (Math.abs(sx) < 15 && sz > -650) continue;
      if (Math.hypot(sx - 42, sz - -580) < 16) continue;
      if (Math.hypot(sx - -145, sz - -605) < 18) continue;
      const sy = getTerrainHeight(sx, sz);
      if (sy > 26) continue;
      shrubs.push({
        x: sx,
        y: sy,
        z: sz,
        scale: 0.7 + (i % 5) * 0.2,
        rotY: (i * 0.9) % (Math.PI * 2),
      });
    }
    if (shrubs.length > 0) {
      group.add(createInstancedShrubs(propCtx, shrubs, 0x2f5a32));
    }

    const rocks: InstancedTreePlacement[] = [];
    for (let i = 0; i < 75; i++) {
      const rx = -460 + ((i * 167) % 940);
      const rz = -860 + ((i * 199) % 520);
      if (Math.abs(rx) < 16 && rz > -650) continue;
      if (Math.hypot(rx - 42, rz - -580) < 18) continue;
      const ry = getTerrainHeight(rx, rz);
      rocks.push({
        x: rx,
        y: ry,
        z: rz,
        scale: 0.75 + (i % 6) * 0.3,
        rotY: (i * 1.4) % (Math.PI * 2),
      });
    }
    if (rocks.length > 0) {
      group.add(createInstancedRocks(propCtx, rocks, 0x6b7280));
    }
  }

  return {
    id: 'mountain',
    group,
    colliderIds: [],
    propIds: [],
    electricalIds: [],
    doorIds: [],
    subsurfaceZoneIds: [],
    npcSpecs: [
      { id: 'mtn-npc-1', x: 42, z: -568, yaw: 0, role: 'talker' },
      { id: 'mtn-npc-2', x: 43.5, z: -566.5, yaw: Math.PI * 0.85, role: 'talker' },
      { id: 'mtn-npc-3', x: 52, z: -576, yaw: -Math.PI / 2, role: 'phone' },
      { id: 'mtn-npc-4', x: 34, z: -574, yaw: 0, role: 'sitter' },
      { id: 'mtn-npc-5', x: 144, z: -658, yaw: -Math.PI / 2, role: 'sitter' },
      { id: 'mtn-npc-6', x: -16, z: -532, yaw: 0, role: 'phone' },
      {
        id: 'mtn-npc-7',
        x: -60,
        z: -556,
        yaw: 0,
        role: 'walker',
        walkSpeed: 1.5,
        waypoints: [
          { x: -60, z: -556 },
          { x: -20, z: -556 },
          { x: -20, z: -588 },
          { x: -60, z: -588 },
        ],
      },
      {
        id: 'mtn-npc-8',
        x: 60,
        z: -560,
        yaw: Math.PI,
        role: 'walker',
        walkSpeed: 1.55,
        waypoints: [
          { x: 60, z: -560 },
          { x: 60, z: -618 },
          { x: 18, z: -618 },
          { x: 18, z: -560 },
        ],
      },
      {
        id: 'mtn-npc-9',
        x: 112,
        z: -652,
        yaw: Math.PI / 2,
        role: 'walker',
        walkSpeed: 1.45,
        waypoints: [
          { x: 112, z: -652 },
          { x: 142, z: -662 },
          { x: 112, z: -666 },
        ],
      },
      {
        id: 'mtn-npc-10',
        x: -102,
        z: -582,
        yaw: -Math.PI / 2,
        role: 'commuter',
        walkSpeed: 1.7,
        waypoints: [
          { x: -102, z: -582 },
          { x: -132, z: -592 },
          { x: -96, z: -598 },
        ],
      },
    ],
    trafficRoutes: [
      {
        id: 'mtn-valley-pass',
        waypoints: [
          { x: 3.5, y: 1.25, z: -340 },
          { x: 3.5, y: 5.2, z: -636 },
          { x: 132, y: 5.2, z: -656 },
          { x: 132, y: 5.2, z: -664 },
          { x: -3.5, y: 5.2, z: -644 },
          { x: -3.5, y: 1.25, z: -340 },
        ],
        vehicles: [
          { kind: 'van', color: 0x365314, maxSpeed: 10.5, wpStart: 0 },
          { kind: 'suv', color: 0x1e40af, maxSpeed: 11.4, wpStart: 2 },
          { kind: 'truck', color: 0x7c2d12, maxSpeed: 9.8, wpStart: 4 },
        ],
      },
    ],
    encounterZones: [
      {
        id: 'zone-mtn-valley',
        label: 'Wilderness Scouts',
        center: { x: -45, y: 5.5, z: -610 },
        patrolPoints: [
          { x: -65, y: 5.5, z: -590 },
          { x: -35, y: 5.5, z: -625 },
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 30,
      },
    ],
    onUpdate: (_dt, elapsed) => {
      fallsUniforms.uTime.value = elapsed;
    },
    dispose: () => {},
  };
}
