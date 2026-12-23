import * as THREE from 'three';
import { PropBuilderContext } from './CityProps';
import { mergeStaticGroupMeshes } from './GeometryBatcher';

/**
 * Helper to add a framed 3D window bay (sill, frame, dark glass or interior glow).
 */
function addFramedWindow(
  group: THREE.Group,
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  litWarm = false,
): void {
  const win = new THREE.Group();
  win.position.set(x, y, z);
  win.rotation.y = rotY;

  const frame = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.1)),
    ctx.materials.darkSteel,
  );
  win.add(frame);

  const pane = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w, h, 0.13)),
    litWarm ? ctx.materials.interiorWarmGlow : ctx.materials.windowGlassDark,
  );
  win.add(pane);

  const sill = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.24, 0.1, 0.2)),
    ctx.materials.concreteLight,
  );
  sill.position.set(0, -h * 0.5 - 0.08, 0.05);
  win.add(sill);

  group.add(win);
}

/**
 * Helper to build a rooftop HVAC chiller unit with fan grille.
 */
function addRooftopHvac(
  group: THREE.Group,
  ctx: PropBuilderContext,
  x: number,
  roofY: number,
  z: number,
  scale = 1,
): void {
  const hvac = new THREE.Group();
  hvac.position.set(x, roofY, z);

  const box = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.2 * scale, 1.15 * scale, 1.6 * scale)),
    ctx.materials.concreteMid,
  );
  box.position.y = 0.575 * scale;
  box.castShadow = true;
  box.receiveShadow = true;
  hvac.add(box);

  const fan = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.45 * scale, 0.45 * scale, 0.16 * scale, 12)),
    ctx.materials.darkSteel,
  );
  fan.position.set(-0.4 * scale, 1.2 * scale, 0);
  hvac.add(fan);

  const louvre = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.8 * scale, 0.65 * scale, 1.65 * scale)),
    ctx.materials.brushedAluminum,
  );
  louvre.position.set(0.55 * scale, 0.6 * scale, 0);
  hvac.add(louvre);

  group.add(hvac);
}

/**
 * Glass & steel mid-rise office tower with podium, pilasters, entrance vestibule, spandrels, and rooftop HVAC.
 */
export function createGlassOfficeTower(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // Ground-floor podium (sleek Meridian 2030 charcoal & cyan-lit glazing)
  const podiumW = 24;
  const podiumH = 4.6;
  const podiumD = 20;
  const podium = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podiumW, podiumH, podiumD)),
    ctx.materials.scifiCharcoal,
  );
  podium.position.y = podiumH / 2;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Storefront glass wrap around podium with vertical brushed aluminum pilasters
  const storefront = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podiumW + 0.14, 3.25, podiumD - 2.4)),
    ctx.materials.glassStorefront,
  );
  storefront.position.y = 1.95;
  group.add(storefront);

  const storefrontZ = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podiumW - 2.6, 3.25, podiumD + 0.14)),
    ctx.materials.glassStorefront,
  );
  storefrontZ.position.y = 1.95;
  group.add(storefrontZ);

  const pilasterGeo = ctx.trackGeo(new THREE.BoxGeometry(0.45, 3.6, 0.35));
  for (let px = -9; px <= 9; px += 4.5) {
    for (const side of [-1, 1]) {
      const pil = new THREE.Mesh(pilasterGeo, ctx.materials.brushedAluminum);
      pil.position.set(px, 2.0, side * (podiumD / 2 + 0.08));
      pil.castShadow = true;
      group.add(pil);
    }
  }

  // Modeled double-door entrance vestibule (+Z)
  const doorFrame = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(3.4, 2.9, 0.28)),
    ctx.materials.darkSteel,
  );
  doorFrame.position.set(0, 1.45, podiumD / 2 + 0.14);
  group.add(doorFrame);
  const doorGlass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.9, 2.55, 0.32)),
    ctx.materials.interiorWarmGlow,
  );
  doorGlass.position.set(0, 1.4, podiumD / 2 + 0.15);
  group.add(doorGlass);
  const mullion = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.1, 2.6, 0.36)),
    ctx.materials.brushedAluminum,
  );
  mullion.position.set(0, 1.4, podiumD / 2 + 0.16);
  group.add(mullion);

  // Entrance canopy facing +Z with glowing cyan edge strip
  const canopy = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(7.6, 0.28, 2.6)),
    ctx.materials.scifiNavyPanel,
  );
  canopy.position.set(0, 3.8, podiumD / 2 + 1.2);
  canopy.castShadow = true;
  group.add(canopy);
  const soffitLight = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(6.8, 0.12, 0.22)),
    ctx.materials.neonCyan,
  );
  soffitLight.position.set(0, 3.8, podiumD / 2 + 2.52);
  group.add(soffitLight);

  // Upper glass tower shaft
  const towerW = 20;
  const towerH = 26;
  const towerD = 16;
  const tower = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(towerW, towerH, towerD)),
    ctx.materials.glassCurtain,
  );
  tower.position.y = podiumH + towerH / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  // Extruded white composite spandrel floor bands every 4.2m
  const bandGeo = ctx.trackGeo(new THREE.BoxGeometry(towerW + 0.26, 0.34, towerD + 0.26));
  for (let fy = podiumH + 4.2; fy < podiumH + towerH - 1.5; fy += 4.2) {
    const band = new THREE.Mesh(bandGeo, ctx.materials.scifiWhitePanel);
    band.position.y = fy;
    group.add(band);
  }

  // Cyber window-grid facade overlays (dynamic occupancy flicker/off shader at night)
  const wgGeoZ = ctx.trackGeo(new THREE.PlaneGeometry(towerW - 1.6, towerH - 2.2));
  const wgFront = new THREE.Mesh(wgGeoZ, ctx.materials.windowGridMat);
  wgFront.position.set(0, podiumH + towerH / 2, towerD / 2 + 0.08);
  const wgBack = new THREE.Mesh(wgGeoZ, ctx.materials.windowGridMat);
  wgBack.position.set(0, podiumH + towerH / 2, -towerD / 2 - 0.08);
  wgBack.rotation.y = Math.PI;
  const wgGeoX = ctx.trackGeo(new THREE.PlaneGeometry(towerD - 1.6, towerH - 2.2));
  const wgRight = new THREE.Mesh(wgGeoX, ctx.materials.windowGridMat);
  wgRight.position.set(towerW / 2 + 0.08, podiumH + towerH / 2, 0);
  wgRight.rotation.y = Math.PI / 2;
  const wgLeft = new THREE.Mesh(wgGeoX, ctx.materials.windowGridMat);
  wgLeft.position.set(-towerW / 2 - 0.08, podiumH + towerH / 2, 0);
  wgLeft.rotation.y = -Math.PI / 2;
  group.add(wgFront, wgBack, wgRight, wgLeft);

  // Facade animated holographic display on front podium setback (+Z)
  const holoFrame = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(9.6, 5.2, 0.25)),
    ctx.materials.scifiNavyPanel,
  );
  holoFrame.position.set(0, podiumH + 5.8, towerD / 2 + 0.22);
  const holoScreen = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(9.0, 4.6)),
    ctx.materials.holoBillboardMat,
  );
  holoScreen.position.set(0, podiumH + 5.8, towerD / 2 + 0.37);
  group.add(holoFrame, holoScreen);

  // Vertical garden terrace planters on podium corners
  const vgBoxGeo = ctx.trackGeo(new THREE.BoxGeometry(3.2, 0.65, 1.4));
  const vgFoliageGeo = ctx.trackGeo(new THREE.BoxGeometry(2.9, 0.75, 1.1));
  const vgRimGeo = ctx.trackGeo(new THREE.BoxGeometry(3.26, 0.1, 1.46));
  for (const sx of [-1, 1]) {
    const px = sx * (podiumW * 0.5 - 2.2);
    const pz = podiumD * 0.5 - 0.85;
    const podBox = new THREE.Mesh(vgBoxGeo, ctx.materials.scifiWhitePanel);
    podBox.position.set(px, podiumH + 0.32, pz);
    const foliage = new THREE.Mesh(vgFoliageGeo, ctx.materials.foliageLight);
    foliage.position.set(px, podiumH + 0.92, pz);
    const rim = new THREE.Mesh(vgRimGeo, ctx.materials.neonLime);
    rim.position.set(px, podiumH + 0.62, pz);
    group.add(podBox, foliage, rim);
  }

  // Structural corner columns & neon-rimmed crown parapet
  const colGeo = ctx.trackGeo(new THREE.BoxGeometry(0.95, towerH + 0.5, 0.95));
  const corners: [number, number][] = [
    [-towerW / 2, -towerD / 2],
    [towerW / 2, -towerD / 2],
    [-towerW / 2, towerD / 2],
    [towerW / 2, towerD / 2],
  ];
  for (const [cx, cz] of corners) {
    const col = new THREE.Mesh(colGeo, ctx.materials.scifiNavyPanel);
    col.position.set(cx, podiumH + towerH / 2, cz);
    col.castShadow = true;
    group.add(col);
  }

  const crown = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(towerW + 0.7, 1.15, towerD + 0.7)),
    ctx.materials.scifiWhitePanel,
  );
  crown.position.y = podiumH + towerH + 0.45;
  crown.castShadow = true;
  group.add(crown);

  const crownNeon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(towerW + 0.85, 0.24, towerD + 0.85)),
    ctx.materials.neonCyan,
  );
  crownNeon.position.y = podiumH + towerH + 0.12;
  group.add(crownNeon);

  const roofCap = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(towerW - 0.8, 0.14, towerD - 0.8)),
    ctx.materials.roofMembrane,
  );
  roofCap.position.y = podiumH + towerH + 0.98;
  roofCap.receiveShadow = true;
  group.add(roofCap);

  // Rooftop mechanical penthouse + HVAC chillers + mast + Sky-Taxi Landing Pad (H)
  const roofY = podiumH + towerH + 1.05;
  const mech = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(6.4, 2.5, 5.2)),
    ctx.materials.scifiCharcoal,
  );
  mech.position.set(-5.2, roofY + 1.25, -3.2);
  mech.castShadow = true;
  group.add(mech);
  addRooftopHvac(group, ctx, -5.2, roofY, 3.8, 1.05);

  const padDisk = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(4.4, 4.6, 0.18, 20)),
    ctx.materials.scifiCharcoal,
  );
  padDisk.position.set(3.4, roofY + 0.09, 0);
  const padRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(4.1, 0.12, 6, 24)),
    ctx.materials.neonCyan,
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(3.4, roofY + 0.2, 0);
  const hSideGeo = ctx.trackGeo(new THREE.BoxGeometry(0.45, 0.06, 3.2));
  const hL = new THREE.Mesh(hSideGeo, ctx.materials.neonCyan);
  hL.position.set(2.3, roofY + 0.2, 0);
  const hR = new THREE.Mesh(hSideGeo, ctx.materials.neonCyan);
  hR.position.set(4.5, roofY + 0.2, 0);
  const hBar = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.2, 0.06, 0.45)),
    ctx.materials.neonCyan,
  );
  hBar.position.set(3.4, roofY + 0.2, 0);
  group.add(padDisk, padRing, hL, hR, hBar);

  const mast = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.08, 0.16, 5.4, 8)),
    ctx.materials.darkSteel,
  );
  mast.position.set(-5.2, roofY + 5.2, -3.2);
  const mastTip = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(0.22, 8, 6)),
    ctx.materials.killaRedEmissive,
  );
  mastTip.position.set(-5.2, roofY + 7.95, -3.2);
  group.add(mast, mastTip);

  ctx.collision.addCenteredBox(
    `${idPrefix}-podium`,
    x,
    y,
    z,
    podiumW,
    podiumH,
    podiumD,
    { blockCamera: true, tag: 'building' },
  );
  ctx.collision.addCenteredBox(
    `${idPrefix}-tower`,
    x,
    y + podiumH,
    z,
    towerW,
    towerH + 1.2,
    towerD,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * 120-Floor KILLA Inc. Megatower (~390m roofline, 428m twin spire) with bold red 3D KILLA emblems,
 * multi-tier setback shafts, sky-bridge truss bands, and rooftop helipad.
 */
export function createKillaTower(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // Helper to stamp a bold red 3D "K" KILLA crest on any face
  const addKillaCrest = (
    cx: number,
    cy: number,
    cz: number,
    rotY: number,
    scale: number,
  ) => {
    const crest = new THREE.Group();
    crest.position.set(cx, cy, cz);
    crest.rotation.y = rotY;

    // Backing dark-navy plate
    const plate = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(6.8 * scale, 7.4 * scale, 0.25 * scale)),
      ctx.materials.scifiNavyPanel,
    );
    crest.add(plate);

    // K vertical spine
    const spine = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.1 * scale, 5.4 * scale, 0.48 * scale)),
      ctx.materials.killaRedEmissive,
    );
    spine.position.set(-1.5 * scale, 0, 0.14 * scale);
    crest.add(spine);

    // K upper diagonal
    const legUp = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.05 * scale, 3.6 * scale, 0.48 * scale)),
      ctx.materials.killaRedEmissive,
    );
    legUp.position.set(0.45 * scale, 1.18 * scale, 0.14 * scale);
    legUp.rotation.z = -0.72;
    crest.add(legUp);

    // K lower diagonal
    const legDown = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.05 * scale, 3.6 * scale, 0.48 * scale)),
      ctx.materials.killaRedEmissive,
    );
    legDown.position.set(0.5 * scale, -1.18 * scale, 0.14 * scale);
    legDown.rotation.z = 0.72;
    crest.add(legDown);

    // Framing red top & bottom accent bars
    const barGeo = ctx.trackGeo(new THREE.BoxGeometry(6.4 * scale, 0.36 * scale, 0.4 * scale));
    const topBar = new THREE.Mesh(barGeo, ctx.materials.killaRedEmissive);
    topBar.position.set(0, 3.25 * scale, 0.1 * scale);
    const botBar = new THREE.Mesh(barGeo, ctx.materials.killaRedEmissive);
    botBar.position.set(0, -3.25 * scale, 0.1 * scale);
    crest.add(topBar, botBar);

    group.add(crest);
  };

  // Tier 1: Monumental Corporate Podium (Floors 1-4, h = 16m)
  const podW = 28;
  const podH = 16;
  const podD = 24;
  const podium = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podW, podH, podD)),
    ctx.materials.scifiCharcoal,
  );
  podium.position.y = podH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Double-height lobby glazing on X & Z podium faces
  const podGlassX = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podW + 0.18, 9.6, podD - 3.6)),
    ctx.materials.glassStorefront,
  );
  podGlassX.position.y = 5.4;
  const podGlassZ = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podW - 3.6, 9.6, podD + 0.18)),
    ctx.materials.glassStorefront,
  );
  podGlassZ.position.y = 5.4;
  group.add(podGlassX, podGlassZ);

  // Glossy white corporate blade ribs around podium
  const finGeo = ctx.trackGeo(new THREE.BoxGeometry(0.65, podH - 0.6, 0.7));
  for (let fx = -10.5; fx <= 10.5; fx += 5.25) {
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, ctx.materials.scifiWhitePanel);
      fin.position.set(fx, podH * 0.5, side * (podD * 0.5 + 0.18));
      group.add(fin);
    }
  }

  // Red illuminated KILLA security perimeter collar on podium crown
  const podCollar = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(podW + 0.6, 0.75, podD + 0.6)),
    ctx.materials.killaRedEmissive,
  );
  podCollar.position.y = podH - 0.5;
  group.add(podCollar);

  // Grand Founders Plaza entrance canopy (+Z) & crest
  const canopy = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(12.5, 0.5, 4.2)),
    ctx.materials.brushedAluminum,
  );
  canopy.position.set(0, 5.2, podD * 0.5 + 2.0);
  canopy.castShadow = true;
  group.add(canopy);
  const canopyNeon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(12.6, 0.18, 0.25)),
    ctx.materials.killaRedEmissive,
  );
  canopyNeon.position.set(0, 5.2, podD * 0.5 + 4.12);
  group.add(canopyNeon);
  addKillaCrest(0, 11.4, podD * 0.5 + 0.35, 0, 0.72);
  addKillaCrest(podW * 0.5 + 0.35, 11.4, 0, Math.PI / 2, 0.72);

  // Tier 2: Lower Tower Shaft (Floors 5-45, h = 140m -> y = 16..156)
  const lowW = 22;
  const lowH = 140;
  const lowD = 20;
  const lowerShaft = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(lowW, lowH, lowD)),
    ctx.materials.glassCurtain,
  );
  lowerShaft.position.y = podH + lowH * 0.5;
  lowerShaft.castShadow = true;
  lowerShaft.receiveShadow = true;
  group.add(lowerShaft);

  // Navy armored corner buttresses + crisp cyan corner vertical channels
  const buttressGeo = ctx.trackGeo(new THREE.BoxGeometry(2.1, lowH + 1.0, 2.1));
  const cyanStripLowGeo = ctx.trackGeo(new THREE.BoxGeometry(0.28, lowH - 4, 0.28));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const but = new THREE.Mesh(buttressGeo, ctx.materials.scifiNavyPanel);
      but.position.set(sx * (lowW * 0.5 - 0.5), podH + lowH * 0.5, sz * (lowD * 0.5 - 0.5));
      group.add(but);

      const strip = new THREE.Mesh(cyanStripLowGeo, ctx.materials.neonCyan);
      strip.position.set(sx * (lowW * 0.5 + 0.16), podH + lowH * 0.5, sz * (lowD * 0.5 + 0.16));
      group.add(strip);
    }
  }

  // White structural sky-deck bands every 35m
  const lowBandGeo = ctx.trackGeo(new THREE.BoxGeometry(lowW + 0.65, 1.4, lowD + 0.65));
  for (let by = podH + 35; by < podH + lowH - 5; by += 35) {
    const band = new THREE.Mesh(lowBandGeo, ctx.materials.scifiWhitePanel);
    band.position.y = by;
    group.add(band);
  }
  const lowCrownRed = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(lowW + 0.9, 0.85, lowD + 0.9)),
    ctx.materials.killaRedEmissive,
  );
  lowCrownRed.position.y = podH + lowH - 0.4;
  group.add(lowCrownRed);

  // Tier 3: Mid Tower Shaft (Floors 46-90, h = 138m -> y = 156..294)
  const midBaseY = podH + lowH;
  const midW = 17;
  const midH = 138;
  const midD = 15;
  const midShaft = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(midW, midH, midD)),
    ctx.materials.glassCurtain,
  );
  midShaft.position.y = midBaseY + midH * 0.5;
  midShaft.castShadow = true;
  group.add(midShaft);

  const midBladeGeo = ctx.trackGeo(new THREE.BoxGeometry(1.4, midH, 1.4));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const blade = new THREE.Mesh(midBladeGeo, ctx.materials.scifiWhitePanel);
      blade.position.set(sx * (midW * 0.5 - 0.25), midBaseY + midH * 0.5, sz * (midD * 0.5 - 0.25));
      group.add(blade);
    }
  }
  const midBandGeo = ctx.trackGeo(new THREE.BoxGeometry(midW + 0.6, 1.2, midD + 0.6));
  for (let by = midBaseY + 34; by < midBaseY + midH - 6; by += 34) {
    const band = new THREE.Mesh(midBandGeo, ctx.materials.scifiNavyPanel);
    band.position.y = by;
    group.add(band);
  }
  const midCrownRed = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(midW + 1.0, 0.95, midD + 1.0)),
    ctx.materials.killaRedEmissive,
  );
  midCrownRed.position.y = midBaseY + midH - 0.35;
  group.add(midCrownRed);

  // Tier 4: Executive Upper Penthouse (Floors 91-120, h = 96m -> y = 294..390)
  const upBaseY = midBaseY + midH;
  const upW = 12.5;
  const upH = 96;
  const upD = 11.5;
  const upShaft = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(upW, upH, upD)),
    ctx.materials.scifiNavyPanel,
  );
  upShaft.position.y = upBaseY + upH * 0.5;
  group.add(upShaft);

  const upGlassCore = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(upW - 2.2, upH - 4, upD + 0.25)),
    ctx.materials.glassCurtain,
  );
  upGlassCore.position.y = upBaseY + upH * 0.5;
  const upGlassCoreX = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(upW + 0.25, upH - 4, upD - 2.2)),
    ctx.materials.glassCurtain,
  );
  upGlassCoreX.position.y = upBaseY + upH * 0.5;
  group.add(upGlassCore, upGlassCoreX);

  // Giant bold red KILLA crests high on the 312m skyline faces (all 4 cardinal directions!)
  addKillaCrest(0, upBaseY + 24, upD * 0.5 + 0.3, 0, 1.35);
  addKillaCrest(0, upBaseY + 24, -upD * 0.5 - 0.3, Math.PI, 1.35);
  addKillaCrest(upW * 0.5 + 0.3, upBaseY + 24, 0, Math.PI / 2, 1.35);
  addKillaCrest(-upW * 0.5 - 0.3, upBaseY + 24, 0, -Math.PI / 2, 1.35);

  // Rooftop Crown Deck (y = 390m) + Executive Helipad + Twin 428m Spire
  const roofY = upBaseY + upH;
  const crownDeck = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(upW + 1.4, 3.6, upD + 1.4)),
    ctx.materials.scifiWhitePanel,
  );
  crownDeck.position.y = roofY + 1.8;
  group.add(crownDeck);

  const crownRedRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(upW + 1.7, 0.9, upD + 1.7)),
    ctx.materials.killaRedEmissive,
  );
  crownRedRing.position.y = roofY + 3.2;
  group.add(crownRedRing);

  const penthouse = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(6.8, 5.2, 6.4)),
    ctx.materials.scifiCharcoal,
  );
  penthouse.position.set(0, roofY + 6.2, 0);
  group.add(penthouse);

  // Twin spires rising to 428m with red KILLA aviation tips
  const spireGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.62, 32, 8));
  const beaconTipGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 8));
  for (const sx of [-1.8, 1.8]) {
    const spire = new THREE.Mesh(spireGeo, ctx.materials.brushedAluminum);
    spire.position.set(sx, roofY + 22, 0);
    group.add(spire);

    const tip = new THREE.Mesh(beaconTipGeo, ctx.materials.killaRedEmissive);
    tip.position.set(sx, roofY + 38.5, 0);
    group.add(tip);
  }

  // Stepped collision boxes so player can land on podium, mid setbacks, and 390m roof
  ctx.collision.addCenteredBox(`${idPrefix}-pod`, x, y, z, podW, podH, podD, {
    blockCamera: true,
    tag: 'building',
  });
  ctx.collision.addCenteredBox(`${idPrefix}-low`, x, y + podH, z, lowW, lowH, lowD, {
    blockCamera: true,
    tag: 'building',
  });
  ctx.collision.addCenteredBox(`${idPrefix}-mid`, x, y + midBaseY, z, midW, midH, midD, {
    blockCamera: true,
    tag: 'building',
  });
  ctx.collision.addCenteredBox(`${idPrefix}-up`, x, y + upBaseY, z, upW + 1.4, upH + 3.8, upD + 1.4, {
    blockCamera: true,
    tag: 'building',
  });

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Brick & concrete urban residential apartment block with 3D framed windows, glass-rail balconies, and rooftop bulkhead.
 */
export function createBrickApartmentBlock(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const baseW = 24;
  const baseH = 4.0;
  const baseD = 18;

  const base = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(baseW, baseH, baseD)),
    ctx.materials.concreteMid,
  );
  base.position.y = baseH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Ground-floor stone cornice trim + residential lobby entrance (+Z)
  const plinthTrim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(baseW + 0.3, 0.35, baseD + 0.3)),
    ctx.materials.concreteLight,
  );
  plinthTrim.position.y = baseH;
  group.add(plinthTrim);

  const lobbyDoor = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.6, 2.7, 0.25)),
    ctx.materials.darkSteel,
  );
  lobbyDoor.position.set(0, 1.35, baseD / 2 + 0.05);
  group.add(lobbyDoor);
  const lobbyGlass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(2.1, 2.35, 0.28)),
    ctx.materials.interiorWarmGlow,
  );
  lobbyGlass.position.set(0, 1.32, baseD / 2 + 0.06);
  group.add(lobbyGlass);
  const lobbyCanopy = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.2, 0.22, 1.5)),
    ctx.materials.darkSteel,
  );
  lobbyCanopy.position.set(0, 3.1, baseD / 2 + 0.72);
  lobbyCanopy.castShadow = true;
  group.add(lobbyCanopy);

  // Ground floor windows
  for (const gx of [-8.2, -4.4, 4.4, 8.2]) {
    addFramedWindow(group, ctx, gx, 2.0, baseD / 2 + 0.02, 0, 1.9, 1.8, gx > 0);
    addFramedWindow(group, ctx, gx, 2.0, -baseD / 2 - 0.02, Math.PI, 1.9, 1.8, false);
  }

  const bodyH = 15.5;
  const bodyW = baseW - 0.8;
  const bodyD = baseD - 0.8;
  const body = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(bodyW, bodyH, bodyD)),
    ctx.materials.scifiNavyPanel,
  );
  body.position.y = baseH + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Vertical cyan light trim band on front edge
  const vNeon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.22, bodyH - 0.8, 0.22)),
    ctx.materials.neonCyan,
  );
  vNeon.position.set(-bodyW * 0.5 + 0.2, baseH + bodyH / 2, bodyD * 0.5 + 0.04);
  group.add(vNeon);

  // Modeled 3D window grid + front & rear balconies
  const balconyGeo = ctx.trackGeo(new THREE.BoxGeometry(4.2, 0.24, 1.35));
  const railBarGeo = ctx.trackGeo(new THREE.BoxGeometry(4.2, 0.09, 0.1));
  const glassRailGeo = ctx.trackGeo(new THREE.BoxGeometry(4.06, 0.72, 0.06));
  const postGeo = ctx.trackGeo(new THREE.BoxGeometry(0.08, 0.82, 0.08));

  for (let floor = 0; floor < 3; floor++) {
    const fy = baseH + 2.2 + floor * 4.4;
    // Windows between and flanking balconies on +Z / -Z
    for (const [wi, wx] of [-8.8, -3.3, 3.3, 8.8].entries()) {
      const lit = (floor + wi) % 3 === 0;
      addFramedWindow(group, ctx, wx, fy + 1.1, bodyD / 2 + 0.02, 0, 1.7, 2.0, lit);
      addFramedWindow(group, ctx, wx, fy + 1.1, -bodyD / 2 - 0.02, Math.PI, 1.7, 2.0, !lit && floor === 1);
    }
    // Side elevation windows (±X)
    for (const wz of [-4.6, 0, 4.6]) {
      addFramedWindow(group, ctx, bodyW / 2 + 0.02, fy + 1.1, wz, Math.PI / 2, 1.65, 1.95, floor === 2);
      addFramedWindow(group, ctx, -bodyW / 2 - 0.02, fy + 1.1, wz, -Math.PI / 2, 1.65, 1.95, false);
    }

    // Architectural balconies along front (+Z) and back (-Z)
    for (const bx of [-6.4, 0, 6.4]) {
      for (const side of [1, -1]) {
        const zEdge = side * (baseD / 2 - 0.1);
        const slab = new THREE.Mesh(balconyGeo, ctx.materials.concreteLight);
        slab.position.set(bx, fy, zEdge);
        slab.castShadow = true;
        slab.receiveShadow = true;
        group.add(slab);

        const railZ = side * (baseD / 2 + 0.52);
        const glassPanel = new THREE.Mesh(glassRailGeo, ctx.materials.glassCurtain);
        glassPanel.position.set(bx, fy + 0.48, railZ);
        group.add(glassPanel);

        const topRail = new THREE.Mesh(railBarGeo, ctx.materials.darkSteel);
        topRail.position.set(bx, fy + 0.88, railZ);
        group.add(topRail);

        for (const pxOff of [-2.04, 2.04]) {
          const post = new THREE.Mesh(postGeo, ctx.materials.darkSteel);
          post.position.set(bx + pxOff, fy + 0.48, railZ);
          group.add(post);
        }

        if (floor === 1 && bx === 0) {
          const ledStrip = new THREE.Mesh(
            ctx.trackGeo(new THREE.BoxGeometry(4.0, 0.08, 0.1)),
            ctx.materials.neonCyan,
          );
          ledStrip.position.set(bx, fy - 0.08, railZ);
          group.add(ledStrip);
        }
      }
    }
  }

  // Parapet roof cap + dark roof membrane + rooftop garden planters + antenna mast
  const parapet = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(baseW - 0.3, 0.72, baseD - 0.3)),
    ctx.materials.scifiCharcoal,
  );
  parapet.position.y = baseH + bodyH + 0.36;
  parapet.castShadow = true;
  group.add(parapet);

  const roofDeck = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(baseW - 1.4, 0.12, baseD - 1.4)),
    ctx.materials.roofMembrane,
  );
  roofDeck.position.y = baseH + bodyH + 0.72;
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // Rooftop sky-garden planters
  const rgPlanterGeo = ctx.trackGeo(new THREE.BoxGeometry(4.6, 0.42, 2.0));
  const rgGreenGeo = ctx.trackGeo(new THREE.BoxGeometry(4.2, 0.55, 1.6));
  for (const gz of [-5.2, 5.2]) {
    const pod = new THREE.Mesh(rgPlanterGeo, ctx.materials.scifiWhitePanel);
    pod.position.set(-2.4, baseH + bodyH + 0.96, gz);
    const shrubs = new THREE.Mesh(rgGreenGeo, ctx.materials.foliageLight);
    shrubs.position.set(-2.4, baseH + bodyH + 1.38, gz);
    group.add(pod, shrubs);
  }

  const roofBox = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(5.5, 2.2, 4.5)),
    ctx.materials.concreteMid,
  );
  roofBox.position.set(4, baseH + bodyH + 1.8, -2);
  roofBox.castShadow = true;
  group.add(roofBox);
  const aptAntenna = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.06, 0.12, 4.2, 6)),
    ctx.materials.brushedAluminum,
  );
  aptAntenna.position.set(4, baseH + bodyH + 4.9, -2);
  const aptBeacon = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(0.16, 8, 6)),
    ctx.materials.killaRedEmissive,
  );
  aptBeacon.position.set(4, baseH + bodyH + 7.0, -2);
  group.add(aptAntenna, aptBeacon);
  addRooftopHvac(group, ctx, -5.2, baseH + bodyH + 0.78, 2.4, 1.0);

  ctx.collision.addCenteredBox(
    `${idPrefix}-base`,
    x,
    y,
    z,
    baseW,
    baseH + bodyH + 0.7,
    baseD,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Corner retail café / market podium with storefront mullions, warm interior glass, entry door, awning, and roof condenser.
 */
export function createRetailPodium(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rotY: number,
  awningColor: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const shell = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w, h, d)),
    ctx.materials.scifiWhitePanel,
  );
  shell.position.y = h / 2;
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // Dark slate kickplate base
  const kickplate = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.08, 0.55, d + 0.08)),
    ctx.materials.scifiCharcoal,
  );
  kickplate.position.y = 0.275;
  group.add(kickplate);

  // Glowing display glass + storefront mullions
  const glass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.82, h * 0.54, d + 0.14)),
    ctx.materials.glassStorefront,
  );
  glass.position.y = h * 0.36;
  group.add(glass);

  const warmDisplay = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.74, h * 0.42, d + 0.06)),
    ctx.materials.interiorWarmGlow,
  );
  warmDisplay.position.y = h * 0.34;
  group.add(warmDisplay);

  const mullionGeo = ctx.trackGeo(new THREE.BoxGeometry(0.14, h * 0.56, 0.2));
  const bayCount = Math.max(2, Math.round(w / 4.2));
  for (let i = 0; i <= bayCount; i++) {
    const mx = -w * 0.41 + (i / bayCount) * (w * 0.82);
    const mFront = new THREE.Mesh(mullionGeo, ctx.materials.darkSteel);
    mFront.position.set(mx, h * 0.36, d / 2 + 0.06);
    group.add(mFront);
  }

  // Entry door frame (+Z)
  const door = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.75, 2.45, 0.24)),
    ctx.materials.darkSteel,
  );
  door.position.set(0, 1.225, d / 2 + 0.1);
  group.add(door);

  const awningMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: awningColor,
      emissive: awningColor,
      emissiveIntensity: 0.22,
      roughness: 0.38,
      metalness: 0.28,
    }),
  );
  const awning = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.86, 0.2, 1.85)),
    awningMat,
  );
  awning.position.set(0, h * 0.68, d / 2 + 0.86);
  awning.rotation.x = 0.2;
  awning.castShadow = true;
  group.add(awning);

  // Holographic neon fascia bar above awning
  const fascia = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.76, 0.52, 0.18)),
    ctx.materials.scifiNavyPanel,
  );
  fascia.position.set(0, h * 0.82, d / 2 + 0.12);
  group.add(fascia);
  const fasciaLight = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.68, 0.16, 0.22)),
    awningMat,
  );
  fasciaLight.position.set(0, h * 0.82, d / 2 + 0.14);
  group.add(fasciaLight);

  const trim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4)),
    ctx.materials.scifiNavyPanel,
  );
  trim.position.y = h + 0.2;
  trim.castShadow = true;
  group.add(trim);

  const roofMem = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w - 0.4, 0.08, d - 0.4)),
    ctx.materials.roofMembrane,
  );
  roofMem.position.y = h + 0.4;
  group.add(roofMem);
  addRooftopHvac(group, ctx, -w * 0.2, h + 0.44, -d * 0.15, 0.7);

  const isRotated = Math.abs(Math.sin(rotY)) > 0.7;
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    isRotated ? d : w,
    h + 0.45,
    isRotated ? w : d,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Walkable multi-tiered Civic Plaza Pavilion with stairs, upper terrace, louvered pergola, and perimeter rails.
 */
export function createCivicPlazaPavilion(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const tiers = [
    { w: 16, h: 0.26, d: 16, dy: 0 },
    { w: 13.4, h: 0.26, d: 13.4, dy: 0.26 },
    { w: 10.8, h: 0.26, d: 10.8, dy: 0.52 },
    { w: 8.2, h: 0.26, d: 8.2, dy: 0.78 },
  ];

  tiers.forEach((tier, idx) => {
    const mesh = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(tier.w, tier.h, tier.d)),
      idx % 2 === 0 ? ctx.materials.plazaTile : ctx.materials.concreteLight,
    );
    mesh.position.y = tier.dy + tier.h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    ctx.collision.addCenteredBox(
      `${idPrefix}-tier-${idx}`,
      x,
      y + tier.dy,
      z,
      tier.w,
      tier.h,
      tier.d,
      { blockCamera: false, tag: 'plaza-step' },
    );
  });

  // Pergola pillars at top terrace corners (base y = 1.04)
  const topY = 1.04;
  const pillarGeo = ctx.trackGeo(new THREE.BoxGeometry(0.45, 3.6, 0.45));
  const offsets: [number, number][] = [
    [-3.4, -3.4],
    [3.4, -3.4],
    [-3.4, 3.4],
    [3.4, 3.4],
  ];
  offsets.forEach(([px, pz], idx) => {
    const pillar = new THREE.Mesh(pillarGeo, ctx.materials.darkSteel);
    pillar.position.set(px, topY + 1.8, pz);
    pillar.castShadow = true;
    group.add(pillar);

    ctx.collision.addCenteredBox(
      `${idPrefix}-pillar-${idx}`,
      x + px,
      y + topY,
      z + pz,
      0.48,
      3.6,
      0.48,
      { blockCamera: false, tag: 'pillar' },
    );
  });

  // Subtle corner glass-steel windbreak rails between rear pillars
  const backRail = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(6.4, 0.85, 0.08)),
    ctx.materials.glassCurtain,
  );
  backRail.position.set(0, topY + 0.45, -3.4);
  group.add(backRail);

  // Louvered pergola slats under roof
  const slatGeo = ctx.trackGeo(new THREE.BoxGeometry(7.2, 0.14, 0.16));
  for (let sz = -3.0; sz <= 3.0; sz += 1.0) {
    const slat = new THREE.Mesh(slatGeo, ctx.materials.woodBench);
    slat.position.set(0, topY + 3.48, sz);
    group.add(slat);
  }

  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(8.2, 0.28, 8.2)),
    ctx.materials.scifiWhitePanel,
  );
  roof.position.y = topY + 3.74;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const accentBeam = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(7.2, 0.16, 7.2)),
    ctx.materials.neonCyan,
  );
  accentBeam.position.y = topY + 3.56;
  group.add(accentBeam);

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Modern Civic Cultural / Tech Annex building with recessed colonnade, modeled window strips, portico, and rooftop HVAC.
 */
export function createModernCivicBuilding(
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

  const mainMass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w, h, d)),
    ctx.materials.scifiWhitePanel,
  );
  mainMass.position.y = h / 2;
  mainMass.castShadow = true;
  mainMass.receiveShadow = true;
  group.add(mainMass);

  // Vertical glass atrium band + horizontal aluminum louvers
  const atrium = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.45, h * 0.88, d + 0.2)),
    ctx.materials.glassCurtain,
  );
  atrium.position.y = h * 0.46;
  group.add(atrium);

  // Framed side & corner windows
  const floors = Math.max(2, Math.floor(h / 4.0));
  for (let f = 0; f < floors; f++) {
    const wy = 2.6 + f * 3.8;
    if (wy > h - 1.5) break;
    for (const wx of [-w * 0.36, w * 0.36]) {
      addFramedWindow(group, ctx, wx, wy, d / 2 + 0.02, 0, 2.2, 1.9, f === 0);
      addFramedWindow(group, ctx, wx, wy, -d / 2 - 0.02, Math.PI, 2.2, 1.9, false);
    }
    for (const wz of [-d * 0.28, 0, d * 0.28]) {
      addFramedWindow(group, ctx, w / 2 + 0.02, wy, wz, Math.PI / 2, 2.0, 1.8, f === 1);
      addFramedWindow(group, ctx, -w / 2 - 0.02, wy, wz, -Math.PI / 2, 2.0, 1.8, false);
    }
  }

  // Ground entrance canopy (+Z)
  const canopy = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.46, 0.3, 2.2)),
    ctx.materials.brushedAluminum,
  );
  canopy.position.set(0, 3.6, d / 2 + 1.05);
  canopy.castShadow = true;
  group.add(canopy);

  // Parapet + architectural roof fins + cyan crest strip + rooftop HVAC
  const parapet = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.25, 0.45, d + 0.25)),
    ctx.materials.scifiNavyPanel,
  );
  parapet.position.y = h + 0.15;
  group.add(parapet);

  const roofNeon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.35, 0.16, d + 0.35)),
    ctx.materials.neonCyan,
  );
  roofNeon.position.y = h - 0.08;
  group.add(roofNeon);

  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(0.35, 0.65, d + 0.6)),
      ctx.materials.scifiWhitePanel,
    );
    fin.position.set(i * (w * 0.18), h + 0.35, 0);
    fin.castShadow = true;
    group.add(fin);
  }
  addRooftopHvac(group, ctx, -w * 0.26, h + 0.38, -d * 0.18, 0.95);

  // Rooftop geodesic bio-dome + glowing perimeter ring + rooftop holo-display
  const domeR = Math.min(w, d) * 0.24;
  const dome = new THREE.Mesh(
    ctx.trackGeo(new THREE.SphereGeometry(domeR, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    ctx.materials.glassCurtain,
  );
  dome.position.set(w * 0.14, h + 0.34, 0);
  const domeRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(domeR + 0.08, 0.12, 6, 20)),
    ctx.materials.neonCyan,
  );
  domeRing.rotation.x = Math.PI / 2;
  domeRing.position.set(w * 0.14, h + 0.4, 0);
  group.add(dome, domeRing);

  const roofHoloFrame = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w * 0.44, 3.1, 0.24)),
    ctx.materials.scifiNavyPanel,
  );
  roofHoloFrame.position.set(0, h + 1.85, d * 0.38);
  const roofHoloScreen = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(w * 0.4, 2.7)),
    ctx.materials.holoBillboardMat,
  );
  roofHoloScreen.position.set(0, h + 1.85, d * 0.38 + 0.15);
  group.add(roofHoloFrame, roofHoloScreen);

  ctx.collision.addCenteredBox(idPrefix, x, y, z, w, h + 0.4, d, {
    blockCamera: true,
    tag: 'building',
  });

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Detailed multi-part suburban house with foundation plinth, pitched gable roof,
 * chimney, front porch with steps & columns, framed windows, door, and optional attached garage.
 */
export function createSuburbanHouse(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  wallColorHex: number,
  roofColorHex: number,
  idPrefix: string,
  withGarage = true,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const wallMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: wallColorHex,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const roofMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: roofColorHex,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  const w = 9.2;
  const h = 5.0;
  const d = 7.6;

  // Stone foundation plinth
  const plinth = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.35)),
    ctx.materials.concreteMid,
  );
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main house shell
  const body = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w, h, d)),
    wallMat,
  );
  body.position.y = 0.38 + h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Pitched 4-sided hipped roof + fascia eaves
  const eaves = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.9, 0.22, d + 0.9)),
    ctx.materials.concreteLight,
  );
  eaves.position.y = 0.38 + h + 0.06;
  eaves.castShadow = true;
  group.add(eaves);

  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.ConeGeometry(7.0, 2.75, 4)),
    roofMat,
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.04, 1.0, d / w);
  roof.position.y = 0.38 + h + 1.48;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Brick chimney
  const chimney = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.85, 2.4, 0.85)),
    ctx.materials.brickFacade,
  );
  chimney.position.set(-w * 0.28, 0.38 + h + 1.5, -d * 0.18);
  chimney.castShadow = true;
  group.add(chimney);

  // Front porch deck, steps, canopy roof, and twin posts (+Z)
  const porchDeck = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.2, 0.34, 1.8)),
    ctx.materials.concreteLight,
  );
  porchDeck.position.set(-0.4, 0.17, d * 0.5 + 0.9);
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  const porchRoof = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(4.4, 0.2, 2.0)),
    roofMat,
  );
  porchRoof.position.set(-0.4, 3.05, d * 0.5 + 0.95);
  porchRoof.castShadow = true;
  group.add(porchRoof);

  const postGeo = ctx.trackGeo(new THREE.BoxGeometry(0.18, 2.7, 0.18));
  for (const px of [-2.2, 1.4]) {
    const post = new THREE.Mesh(postGeo, ctx.materials.concreteLight);
    post.position.set(px, 1.68, d * 0.5 + 1.68);
    post.castShadow = true;
    group.add(post);
  }

  // Front entry door + warm porch lamp
  const door = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.15, 2.25, 0.16)),
    ctx.materials.woodBench,
  );
  door.position.set(-0.4, 1.5, d * 0.5 + 0.04);
  group.add(door);

  // Windows across front, rear, and sides
  addFramedWindow(group, ctx, -3.0, 2.1, d * 0.5 + 0.02, 0, 1.45, 1.35, true);
  addFramedWindow(group, ctx, 2.6, 2.1, d * 0.5 + 0.02, 0, 1.6, 1.35, false);
  addFramedWindow(group, ctx, -2.8, 4.15, d * 0.5 + 0.02, 0, 1.35, 1.15, false);
  addFramedWindow(group, ctx, 0.0, 4.15, d * 0.5 + 0.02, 0, 1.35, 1.15, true);
  addFramedWindow(group, ctx, 2.8, 4.15, d * 0.5 + 0.02, 0, 1.35, 1.15, false);
  addFramedWindow(group, ctx, -2.2, 2.2, -d * 0.5 - 0.02, Math.PI, 1.5, 1.3, false);
  addFramedWindow(group, ctx, 2.2, 2.2, -d * 0.5 - 0.02, Math.PI, 1.5, 1.3, true);
  addFramedWindow(group, ctx, -w * 0.5 - 0.02, 2.2, 0, -Math.PI / 2, 1.5, 1.3, false);

  let totalW = w;
  let offsetX = 0;
  if (withGarage) {
    const gw = 4.2;
    const gh = 3.2;
    const gd = 5.6;
    const gx = w * 0.5 + gw * 0.5 - 0.1;
    const gz = 0.6;
    const garage = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(gw, gh, gd)),
      wallMat,
    );
    garage.position.set(gx, 0.38 + gh * 0.5, gz);
    garage.castShadow = true;
    garage.receiveShadow = true;
    group.add(garage);

    const gRoof = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(gw + 0.5, 0.28, gd + 0.5)),
      roofMat,
    );
    gRoof.position.set(gx, 0.38 + gh + 0.14, gz);
    gRoof.castShadow = true;
    group.add(gRoof);

    const gDoor = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(2.9, 2.35, 0.14)),
      ctx.materials.concreteLight,
    );
    gDoor.position.set(gx, 1.55, gz + gd * 0.5 + 0.03);
    group.add(gDoor);

    totalW = w + gw;
    offsetX = gw * 0.5;
  } else {
    addFramedWindow(group, ctx, w * 0.5 + 0.02, 2.2, 0, Math.PI / 2, 1.5, 1.3, false);
  }

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const cx = x + offsetX * Math.cos(rotY);
  const cz = z - offsetX * Math.sin(rotY);
  ctx.collision.addCenteredBox(
    idPrefix,
    cx,
    y,
    cz,
    totalW * cos + d * sin,
    0.38 + h + 1.8,
    totalW * sin + d * cos,
    { blockCamera: true, tag: 'building' },
  );
  ctx.collision.addCenteredBox(
    `${idPrefix}-ridge`,
    x,
    y + 0.38 + h + 1.8,
    z,
    w * 0.58 * cos + d * 0.58 * sin,
    1.1,
    w * 0.58 * sin + d * 0.58 * cos,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Connected urban brick/stucco townhouse row (3 or 4 units) with stoops, bay windows, and cornices.
 */
export function createTownhouseRow(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  units: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const palette = [0x8b4232, 0x5c6670, 0x9c7a54, 0x475569];
  const unitW = 6.0;
  const unitH = 8.4;
  const unitD = 9.2;
  const totalW = units * unitW;

  for (let u = 0; u < units; u++) {
    const ux = -totalW * 0.5 + (u + 0.5) * unitW;
    const hVar = unitH + (u % 2 === 0 ? 0.35 : -0.2);
    const mat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: palette[u % palette.length],
        roughness: 0.78,
        metalness: 0.05,
      }),
    );

    const bay = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(unitW - 0.08, hVar, unitD)),
      mat,
    );
    bay.position.set(ux, hVar * 0.5, 0);
    bay.castShadow = true;
    bay.receiveShadow = true;
    group.add(bay);

    // Stone stoop & front door
    const stoop = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(2.1, 0.5, 1.4)),
      ctx.materials.concreteMid,
    );
    stoop.position.set(ux - 1.1, 0.25, unitD * 0.5 + 0.7);
    group.add(stoop);

    const door = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(1.1, 2.25, 0.16)),
      ctx.materials.darkSteel,
    );
    door.position.set(ux - 1.1, 1.55, unitD * 0.5 + 0.04);
    group.add(door);

    // Roof cornice + membrane cap
    const cornice = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(unitW + 0.12, 0.42, unitD + 0.28)),
      ctx.materials.concreteLight,
    );
    cornice.position.set(ux, hVar + 0.18, 0);
    group.add(cornice);

    // Ground + upper floor framed windows
    addFramedWindow(group, ctx, ux + 1.25, 2.2, unitD * 0.5 + 0.02, 0, 1.5, 1.75, u % 2 === 0);
    addFramedWindow(group, ctx, ux - 1.25, 5.6, unitD * 0.5 + 0.02, 0, 1.4, 1.75, false);
    addFramedWindow(group, ctx, ux + 1.25, 5.6, unitD * 0.5 + 0.02, 0, 1.4, 1.75, u % 2 === 1);
    addFramedWindow(group, ctx, ux, 5.6, -unitD * 0.5 - 0.02, Math.PI, 1.6, 1.7, false);
  }

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    totalW * cos + unitD * sin,
    unitH + 0.4,
    totalW * sin + unitD * cos,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Industrial logistics warehouse with corrugated steel bays, loading dock apron, roll-up doors, and roof vents.
 */
export function createIndustrialWarehouse(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  d: number,
  wallHex: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const wallMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: wallHex,
      roughness: 0.56,
      metalness: 0.44,
    }),
  );

  const plinth = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.6, 0.7, d + 2.2)),
    ctx.materials.concreteDark,
  );
  plinth.position.set(0, 0.35, 0.7);
  plinth.receiveShadow = true;
  group.add(plinth);

  const hall = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w, h, d)),
    wallMat,
  );
  hall.position.y = 0.7 + h * 0.5;
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  // Exterior structural ribs, plasma-orange trim & loading bay roll-up doors
  const ribGeo = ctx.trackGeo(new THREE.BoxGeometry(0.35, h + 0.1, d + 0.35));
  for (let rx = -w * 0.4; rx <= w * 0.41; rx += w * 0.4) {
    const rib = new THREE.Mesh(ribGeo, ctx.materials.scifiNavyPanel);
    rib.position.set(rx, 0.7 + h * 0.5, 0);
    group.add(rib);
  }
  const roofTrim = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(w + 0.28, 0.22, d + 0.28)),
    ctx.materials.neonOrange,
  );
  roofTrim.position.y = 0.7 + h - 0.18;
  group.add(roofTrim);

  const doorGeo = ctx.trackGeo(new THREE.BoxGeometry(3.2, 3.4, 0.16));
  const hoodGeo = ctx.trackGeo(new THREE.BoxGeometry(3.6, 0.25, 1.4));
  for (const bx of [-w * 0.25, w * 0.25]) {
    const bayDoor = new THREE.Mesh(doorGeo, ctx.materials.brushedAluminum);
    bayDoor.position.set(bx, 2.4, d * 0.5 + 0.06);
    const hood = new THREE.Mesh(hoodGeo, ctx.materials.scifiCharcoal);
    hood.position.set(bx, 4.35, d * 0.5 + 0.65);
    group.add(bayDoor, hood);
  }

  addRooftopHvac(group, ctx, -w * 0.2, 0.7 + h, 0, 1.1);
  addRooftopHvac(group, ctx, w * 0.2, 0.7 + h, 0, 1.1);

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    w * cos + d * sin,
    h + 0.7,
    w * sin + d * cos,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Alpine timber chalet with stone plinth, steep pitched roof, porch deck, hearth chimney, and warm windows.
 */
export function createAlpineChalet(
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
    ctx.trackGeo(new THREE.BoxGeometry(9.4, 0.75, 8.2)),
    ctx.materials.concreteMid,
  );
  base.position.y = 0.375;
  base.receiveShadow = true;
  group.add(base);

  const cabin = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(8.6, 4.4, 7.2)),
    ctx.materials.woodBench,
  );
  cabin.position.y = 0.75 + 2.2;
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.ConeGeometry(6.8, 3.6, 4)),
    ctx.materials.concreteDark,
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.75 + 4.4 + 1.65;
  roof.castShadow = true;
  group.add(roof);

  const chimney = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.9, 3.4, 0.9)),
    ctx.materials.concreteMid,
  );
  chimney.position.set(-2.6, 6.4, -1.5);
  chimney.castShadow = true;
  group.add(chimney);

  const deck = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(7.2, 0.35, 2.2)),
    ctx.materials.woodBench,
  );
  deck.position.set(0, 0.55, 4.6);
  deck.receiveShadow = true;
  group.add(deck);

  addFramedWindow(group, ctx, -2.2, 2.6, 3.64, 0, 1.5, 1.4, true);
  addFramedWindow(group, ctx, 2.2, 2.6, 3.64, 0, 1.5, 1.4, true);
  addFramedWindow(group, ctx, 0, 2.8, -3.64, Math.PI, 1.8, 1.4, false);

  const door = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.15, 2.2, 0.16)),
    ctx.materials.darkSteel,
  );
  door.position.set(0, 1.85, 3.64);
  group.add(door);

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    8.8 * cos + 7.4 * sin,
    6.4,
    8.8 * sin + 7.4 * cos,
    { blockCamera: true, tag: 'building' },
  );
  ctx.collision.addCenteredBox(
    `${idPrefix}-ridge`,
    x,
    y + 6.4,
    z,
    4.6 * cos + 4.0 * sin,
    2.1,
    4.6 * sin + 4.0 * cos,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Desert adobe stucco dwelling with flat parapets, exposed timber vigas, shade pergola, and rooftop water tank.
 */
export function createDesertAdobeHouse(
  ctx: PropBuilderContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  wallHex: number,
  idPrefix: string,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const stuccoMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: wallHex,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  const main = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(9.6, 3.8, 7.6)),
    stuccoMat,
  );
  main.position.y = 1.9;
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  const upper = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(5.2, 1.8, 4.8)),
    stuccoMat,
  );
  upper.position.set(-1.6, 4.7, -0.6);
  upper.castShadow = true;
  group.add(upper);

  // Exposed wooden roof vigas + front shade pergola
  const vigaGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 8.3, 6));
  for (const vx of [-3.4, -1.7, 0, 1.7, 3.4]) {
    const viga = new THREE.Mesh(vigaGeo, ctx.materials.woodBench);
    viga.rotation.x = Math.PI / 2;
    viga.position.set(vx, 3.45, 0);
    group.add(viga);
  }

  const pergola = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(6.8, 0.18, 2.2)),
    ctx.materials.woodBench,
  );
  pergola.position.set(0.6, 2.95, 4.8);
  pergola.castShadow = true;
  group.add(pergola);

  const postGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 2.95, 8));
  for (const px of [-2.4, 3.6]) {
    const post = new THREE.Mesh(postGeo, ctx.materials.woodBench);
    post.position.set(px, 1.475, 5.65);
    group.add(post);
  }

  addFramedWindow(group, ctx, -2.4, 1.95, 3.82, 0, 1.4, 1.15, true);
  addFramedWindow(group, ctx, 2.4, 1.95, 3.82, 0, 1.4, 1.15, false);

  const door = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.15, 2.2, 0.16)),
    ctx.materials.woodBench,
  );
  door.position.set(0, 1.1, 3.82);
  group.add(door);

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  ctx.collision.addCenteredBox(
    idPrefix,
    x,
    y,
    z,
    9.6 * cos + 7.8 * sin,
    5.4,
    9.6 * sin + 7.8 * cos,
    { blockCamera: true, tag: 'building' },
  );

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Roadside gas station & convenience market with illuminated forecourt canopy and twin pump islands.
 */
export function createRoadsideStation(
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

  const accentMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );

  const pad = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(18, 0.14, 16)),
    ctx.materials.concreteMid,
  );
  pad.position.y = 0.07;
  pad.receiveShadow = true;
  group.add(pad);

  // Market shop at back (-Z)
  const shop = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(14, 4.4, 6.8)),
    ctx.materials.concreteLight,
  );
  shop.position.set(0, 2.34, -4.2);
  shop.castShadow = true;
  shop.receiveShadow = true;
  group.add(shop);

  const shopGlass = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(9.6, 2.5, 0.16)),
    ctx.materials.interiorWarmGlow,
  );
  shopGlass.position.set(0, 1.75, -0.75);
  group.add(shopGlass);

  // Forecourt fuel canopy (+Z)
  const canopy = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(13.5, 0.6, 6.8)),
    ctx.materials.concreteLight,
  );
  canopy.position.set(0, 4.9, 4.0);
  canopy.castShadow = true;
  group.add(canopy);

  const canopyBand = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(13.6, 0.35, 6.9)),
    accentMat,
  );
  canopyBand.position.set(0, 5.15, 4.0);
  group.add(canopyBand);

  const colGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 4.6, 10));
  const yAxis = new THREE.Vector3(0, 1, 0);
  const pumpOffsets = [-4.4, 4.4];
  for (let i = 0; i < pumpOffsets.length; i++) {
    const cx = pumpOffsets[i];
    const col = new THREE.Mesh(colGeo, ctx.materials.brushedAluminum);
    col.position.set(cx, 2.4, 4.0);
    col.castShadow = true;
    group.add(col);

    // Fuel pump dispenser
    const pump = new THREE.Mesh(
      ctx.trackGeo(new THREE.BoxGeometry(0.95, 1.65, 0.62)),
      accentMat,
    );
    pump.position.set(cx * 0.55, 0.96, 4.0);
    pump.castShadow = true;
    group.add(pump);

    if (ctx.dynamicObjects) {
      const worldOffset = new THREE.Vector3(cx * 0.55, 0.96, 4.0).applyAxisAngle(
        yAxis,
        rotY,
      );
      ctx.dynamicObjects.registerHazard({
        id: `${idPrefix}-pump-${i}`,
        name: 'Gas Station Fuel Pump',
        position: new THREE.Vector3(
          x + worldOffset.x,
          y + worldOffset.y,
          z + worldOffset.z,
        ),
        radius: 1.5,
        explosionSize: 'large',
        flammability: 'explosive',
        health: 26,
        maxHealth: 26,
        detonated: false,
      });
    }
  }

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const sRot = Math.sin(rotY);
  const cRot = Math.cos(rotY);
  // Three.js Y rotation maps local (0, 0, zL) -> (zL * sin(rotY), 0, zL * cos(rotY))
  ctx.collision.addCenteredBox(
    `${idPrefix}-shop`,
    x + -4.2 * sRot,
    y,
    z + -4.2 * cRot,
    14 * cos + 6.8 * sin,
    4.6,
    14 * sin + 6.8 * cos,
    { blockCamera: true, tag: 'building' },
  );
  ctx.collision.addCenteredBox(
    `${idPrefix}-canopy`,
    x + 4.0 * sRot,
    y + 4.6,
    z + 4.0 * cRot,
    13.6 * cos + 6.9 * sin,
    0.75,
    13.6 * sin + 6.9 * cos,
    { blockCamera: true, tag: 'building' },
  );
  for (let i = 0; i < pumpOffsets.length; i++) {
    const colX = pumpOffsets[i];
    ctx.collision.addCenteredBox(
      `${idPrefix}-col-${i}`,
      x + colX * cRot + 4.0 * sRot,
      y,
      z - colX * sRot + 4.0 * cRot,
      0.55,
      4.6,
      0.55,
      { blockCamera: false, tag: 'pillar' },
    );
  }

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

/**
 * Elevated sci-fi enclosed Sky Bridge connecting two towers high above road traffic.
 */
export function createSkyBridge(
  ctx: PropBuilderContext,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  width = 4.2,
  accentMat?: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1) return group;

  group.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
  group.lookAt(x2, y2, z2);

  const deck = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(width, 0.45, len)),
    ctx.materials.scifiNavyPanel,
  );
  deck.position.y = -1.6;
  deck.castShadow = true;
  group.add(deck);

  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(width + 0.2, 0.35, len)),
    ctx.materials.scifiWhitePanel,
  );
  roof.position.y = 1.6;
  group.add(roof);

  const glassTube = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(width - 0.3, 2.8, len - 0.2)),
    ctx.materials.glassCurtain,
  );
  glassTube.position.y = 0;
  group.add(glassTube);

  const ribGeo = ctx.trackGeo(new THREE.BoxGeometry(width + 0.28, 3.5, 0.32));
  const ribSteps = Math.max(2, Math.floor(len / 7.5));
  for (let i = 0; i <= ribSteps; i++) {
    const rz = -len * 0.45 + (i / ribSteps) * (len * 0.9);
    const rib = new THREE.Mesh(ribGeo, ctx.materials.scifiCharcoal);
    rib.position.set(0, 0, rz);
    group.add(rib);
  }

  const underNeon = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.32, 0.14, len - 0.5)),
    accentMat ?? ctx.materials.neonCyan,
  );
  underNeon.position.y = -1.86;
  group.add(underNeon);

  // Register segmented colliders along the span so players can land/walk cleanly on top or collide with sides
  const yaw = Math.atan2(dx, dz);
  const cos = Math.abs(Math.cos(yaw));
  const sin = Math.abs(Math.sin(yaw));
  const segCount = Math.max(3, Math.ceil(len / 4.2));
  const segLen = len / segCount + 0.35;
  const colW = (width + 0.2) * cos + segLen * sin;
  const colD = (width + 0.2) * sin + segLen * cos;
  const idBase = `skybridge-${Math.round(x1)}-${Math.round(y1)}-${Math.round(z1)}-${Math.round(x2)}-${Math.round(z2)}`;
  for (let i = 0; i < segCount; i++) {
    const t = (i + 0.5) / segCount;
    ctx.collision.addCenteredBox(
      `${idBase}-${i}`,
      x1 + dx * t,
      y1 + dy * t - 1.85,
      z1 + dz * t,
      colW,
      3.65,
      colD,
      { blockCamera: true, tag: 'bridge' },
    );
  }

  mergeStaticGroupMeshes(group, { trackGeo: ctx.trackGeo });
  return group;
}

