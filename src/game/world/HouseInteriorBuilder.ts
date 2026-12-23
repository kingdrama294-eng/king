import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';

export type HouseArchitectureStyle = 'suburban' | 'modern' | 'coastal' | 'country';

export interface InteriorHouseBuildOptions {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  style: HouseArchitectureStyle;
  wallColor: number;
  roofColor: number;
  accentColor: number;
  materials: MaterialLibrary;
  collision: CollisionWorld;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
}

export interface BuiltInteriorHouse {
  id: string;
  root: THREE.Group;
  interiorGroup: THREE.Group;
  lightWorldPos: THREE.Vector3;
  doorHinge: THREE.Group;
  doorColliderId: string;
  doorWorldPos: THREE.Vector3;
  signWorldPos: THREE.Vector3;
  signStatusMat: THREE.MeshStandardMaterial;
  boundsCenterX: number;
  boundsCenterZ: number;
  halfWidthWorld: number;
  halfDepthWorld: number;
  floorY: number;
  ceilingY: number;
  spawnEntryPos: THREE.Vector3;
  spawnEntryYaw: number;
  colliderIds: string[];
}

const HOUSE_W = 14.0;
const HOUSE_D = 11.0;
const FLOOR_Y = 0.22;
const WALL_H = 3.65;
const CEILING_Y = FLOOR_Y + WALL_H; // 3.87m

function localToWorld(
  originX: number,
  originZ: number,
  rotY: number,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    x: originX + lx * c + lz * s,
    z: originZ - lx * s + lz * c,
  };
}

export function createInteriorizedResidence(
  opts: InteriorHouseBuildOptions,
): BuiltInteriorHouse {
  const {
    id,
    x,
    y,
    z,
    rotY,
    style,
    wallColor,
    roofColor,
    accentColor,
    materials,
    collision,
    trackGeo,
    trackMat,
  } = opts;

  const root = new THREE.Group();
  root.name = `Residence_${id}`;
  root.position.set(x, y, z);
  root.rotation.y = rotY;

  const interiorGroup = new THREE.Group();
  interiorGroup.name = `ResidenceInterior_${id}`;
  root.add(interiorGroup);

  const colliderIds: string[] = [];
  const absCos = Math.abs(Math.cos(rotY));
  const absSin = Math.abs(Math.sin(rotY));

  const addLocalCollider = (
    cid: string,
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    blockCamera = true,
    tag = 'building',
  ) => {
    const wp = localToWorld(x, z, rotY, lx, lz);
    const fullId = `${id}-${cid}`;
    collision.addCenteredBox(
      fullId,
      wp.x,
      y + ly,
      wp.z,
      w * absCos + d * absSin,
      h,
      w * absSin + d * absCos,
      { blockCamera, tag },
    );
    colliderIds.push(fullId);
    return fullId;
  };

  // Shared style palette materials
  const extWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.55,
      metalness: 0.18,
    }),
  );
  const intWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'modern' ? 0xf1f5f9 : 0xf8f4ec,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const glassPaneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe7ff,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.28,
      clearcoat: 0.9,
      depthWrite: false,
    }),
  );
  const hardwoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'modern' ? 0x9c7a54 : style === 'coastal' ? 0xb8966e : 0x7c5333,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );
  const tileFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'modern' ? 0xdbe4ec : 0xe5e0d8,
      roughness: 0.45,
      metalness: 0.06,
    }),
  );
  const rugLivingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'coastal' ? 0x3b82f6 : style === 'modern' ? 0x475569 : 0x9a3412,
      roughness: 0.94,
    }),
  );
  const rugBedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'coastal' ? 0x0ea5e9 : 0x6b7280,
      roughness: 0.94,
    }),
  );
  const sofaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'coastal' ? 0xe2e8f0 : style === 'modern' ? 0x334155 : 0x1e3a5f,
      roughness: 0.86,
    }),
  );
  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.85,
    }),
  );
  const oakWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6d472b,
      roughness: 0.65,
      metalness: 0.04,
    }),
  );
  const cabinetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'modern' ? 0x1e293b : 0xf1ede4,
      roughness: 0.5,
      metalness: 0.08,
    }),
  );
  const counterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.12,
    }),
  );
  const beddingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'coastal' ? 0x0284c7 : style === 'country' ? 0xb45309 : 0x3b82f6,
      roughness: 0.88,
    }),
  );
  const linenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.85,
    }),
  );
  const leafPlantMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f7d44,
      roughness: 0.78,
    }),
  );
  const screenGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.52,
      roughness: 0.2,
    }),
  );
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.95,
      roughness: 0.45,
    }),
  );
  const artMatA = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.6,
    }),
  );
  const artMatB = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.6,
    }),
  );
  const signStatusMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    }),
  );

  // ---------------------------------------------------------------------------
  // 1. FOUNDATION, PORCH DECK & WALKABLE STEPS
  // ---------------------------------------------------------------------------
  const foundation = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(HOUSE_W + 0.6, FLOOR_Y + 0.4, HOUSE_D + 0.6)),
    materials.concreteDark,
  );
  foundation.position.set(0, FLOOR_Y * 0.5 - 0.2, 0);
  foundation.receiveShadow = true;
  root.add(foundation);
  addLocalCollider('floor-main', 0, 0, 0, HOUSE_W + 0.6, FLOOR_Y, HOUSE_D + 0.6, false, 'floor');

  // Front Porch Deck + Two Low Walkable Steps
  const porchDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, FLOOR_Y + 0.4, 2.3)),
    materials.concreteMid,
  );
  porchDeck.position.set(0, FLOOR_Y * 0.5 - 0.2, HOUSE_D * 0.5 + 1.15);
  porchDeck.receiveShadow = true;
  root.add(porchDeck);
  addLocalCollider('porch-deck', 0, 0, HOUSE_D * 0.5 + 1.15, 5.6, FLOOR_Y, 2.3, false, 'floor');

  const frontStep = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, FLOOR_Y * 0.5 + 0.35, 0.95)),
    materials.concreteLight,
  );
  frontStep.position.set(0, FLOOR_Y * 0.25 - 0.175, HOUSE_D * 0.5 + 2.75);
  frontStep.receiveShadow = true;
  root.add(frontStep);
  addLocalCollider(
    'porch-step',
    0,
    0,
    HOUSE_D * 0.5 + 2.75,
    3.4,
    FLOOR_Y * 0.5,
    0.95,
    false,
    'floor',
  );

  // Porch Canopy & Columns
  const porchAwning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 0.22, 2.4)),
    roofMat,
  );
  porchAwning.position.set(0, FLOOR_Y + 2.95, HOUSE_D * 0.5 + 1.1);
  porchAwning.castShadow = true;
  root.add(porchAwning);

  const postGeo = trackGeo(new THREE.BoxGeometry(0.22, 2.95, 0.22));
  for (const px of [-2.4, 2.4]) {
    const col = new THREE.Mesh(postGeo, materials.concreteLight);
    col.position.set(px, FLOOR_Y + 1.475, HOUSE_D * 0.5 + 2.05);
    col.castShadow = true;
    root.add(col);
  }

  // Welcome doormat + flanking porch lights
  const matMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.75, 0.03, 0.95)),
    accentMat,
  );
  matMesh.position.set(0, FLOOR_Y + 0.015, HOUSE_D * 0.5 + 0.65);
  root.add(matMesh);

  const sconceGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.28, 0.16));
  for (const sx of [-1.25, 1.25]) {
    const sconce = new THREE.Mesh(sconceGeo, materials.warmEmissiveLamp);
    sconce.position.set(sx, FLOOR_Y + 2.15, HOUSE_D * 0.5 + 0.12);
    root.add(sconce);
  }

  // ---------------------------------------------------------------------------
  // 2. EXTERIOR SHELL WITH WINDOW OPENINGS & FRONT DOORWAY (2.0m x 2.6m)
  // ---------------------------------------------------------------------------
  const addWallSeg = (
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = extWallMat,
    castShadow = true,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(lx, ly + h * 0.5, lz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  const addWindowAssembly = (
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    alongZ: boolean,
  ) => {
    const pane = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          alongZ ? 0.05 : w,
          h,
          alongZ ? w : 0.05,
        ),
      ),
      glassPaneMat,
    );
    pane.position.set(lx, ly + h * 0.5, lz);
    root.add(pane);

    // Center mullion & sill
    const mullion = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(alongZ ? 0.1 : 0.08, h, alongZ ? 0.08 : 0.1)),
      materials.darkSteel,
    );
    mullion.position.set(lx, ly + h * 0.5, lz);
    const sill = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          alongZ ? 0.34 : w + 0.16,
          0.1,
          alongZ ? w + 0.16 : 0.34,
        ),
      ),
      materials.concreteLight,
    );
    sill.position.set(lx, ly - 0.02, lz);
    root.add(mullion, sill);
  };

  const tWall = 0.26;
  const fZ = HOUSE_D * 0.5 - tWall * 0.5; // +5.37
  const bZ = -HOUSE_D * 0.5 + tWall * 0.5; // -5.37
  const lX = -HOUSE_W * 0.5 + tWall * 0.5; // -6.87
  const rX = HOUSE_W * 0.5 - tWall * 0.5; // +6.87

  // Front Wall (Doorway open at x in [-1.0 .. +1.0], y in [FLOOR_Y .. FLOOR_Y + 2.60])
  addWallSeg(-4.0, FLOOR_Y, fZ, 6.0, 1.0, tWall); // Left apron below window
  addWallSeg(-4.0, FLOOR_Y + 2.5, fZ, 6.0, 1.15, tWall); // Left upper header
  addWallSeg(-6.2, FLOOR_Y + 1.0, fZ, 1.6, 1.5, tWall); // Left outer pier
  addWallSeg(-1.8, FLOOR_Y + 1.0, fZ, 1.6, 1.5, tWall); // Left door pier
  addWindowAssembly(-4.0, FLOOR_Y + 1.0, fZ, 2.8, 1.5, false);

  addWallSeg(4.0, FLOOR_Y, fZ, 6.0, 1.0, tWall); // Right apron
  addWallSeg(4.0, FLOOR_Y + 2.5, fZ, 6.0, 1.15, tWall); // Right header
  addWallSeg(6.2, FLOOR_Y + 1.0, fZ, 1.6, 1.5, tWall); // Right outer pier
  addWallSeg(1.8, FLOOR_Y + 1.0, fZ, 1.6, 1.5, tWall); // Right door pier
  addWindowAssembly(4.0, FLOOR_Y + 1.0, fZ, 2.8, 1.5, false);

  addWallSeg(0, FLOOR_Y + 2.6, fZ, 2.0, 1.05, tWall); // Doorway lintel wall

  // Front exterior solid colliders (leaving the 2.0m doorway open!)
  addLocalCollider('wall-front-l', -4.0, FLOOR_Y, fZ, 6.0, WALL_H, tWall, true, 'wall');
  addLocalCollider('wall-front-r', 4.0, FLOOR_Y, fZ, 6.0, WALL_H, tWall, true, 'wall');
  addLocalCollider(
    'wall-front-top',
    0,
    FLOOR_Y + 2.6,
    fZ,
    2.0,
    1.05,
    tWall,
    true,
    'wall',
  );

  // Rear Wall with Bedroom & Kitchen/Office Windows
  addWallSeg(0, FLOOR_Y, bZ, HOUSE_W, 1.0, tWall);
  addWallSeg(0, FLOOR_Y + 2.5, bZ, HOUSE_W, 1.15, tWall);
  addWallSeg(-6.1, FLOOR_Y + 1.0, bZ, 1.8, 1.5, tWall);
  addWallSeg(0, FLOOR_Y + 1.0, bZ, 4.4, 1.5, tWall);
  addWallSeg(6.1, FLOOR_Y + 1.0, bZ, 1.8, 1.5, tWall);
  addWindowAssembly(-3.7, FLOOR_Y + 1.0, bZ, 3.0, 1.5, false);
  addWindowAssembly(3.7, FLOOR_Y + 1.0, bZ, 3.0, 1.5, false);
  addLocalCollider('wall-back', 0, FLOOR_Y, bZ, HOUSE_W, WALL_H, tWall, true, 'wall');

  // Left Side Wall (Living + Bedroom panoramic center window)
  addWallSeg(lX, FLOOR_Y, 0, tWall, 1.0, HOUSE_D - tWall * 2);
  addWallSeg(lX, FLOOR_Y + 2.5, 0, tWall, 1.15, HOUSE_D - tWall * 2);
  addWallSeg(lX, FLOOR_Y + 1.0, -3.65, tWall, 1.5, 3.2);
  addWallSeg(lX, FLOOR_Y + 1.0, 3.65, tWall, 1.5, 3.2);
  addWindowAssembly(lX, FLOOR_Y + 1.0, 0, 4.1, 1.5, true);
  addLocalCollider('wall-left', lX, FLOOR_Y, 0, tWall, WALL_H, HOUSE_D, true, 'wall');

  // Right Side Wall (Kitchen + Bath panoramic center window)
  addWallSeg(rX, FLOOR_Y, 0, tWall, 1.0, HOUSE_D - tWall * 2);
  addWallSeg(rX, FLOOR_Y + 2.5, 0, tWall, 1.15, HOUSE_D - tWall * 2);
  addWallSeg(rX, FLOOR_Y + 1.0, -3.65, tWall, 1.5, 3.2);
  addWallSeg(rX, FLOOR_Y + 1.0, 3.65, tWall, 1.5, 3.2);
  addWindowAssembly(rX, FLOOR_Y + 1.0, 0, 4.1, 1.5, true);
  addLocalCollider('wall-right', rX, FLOOR_Y, 0, tWall, WALL_H, HOUSE_D, true, 'wall');

  // Interior Ceiling Slab & Exterior Roof Architecture
  const ceilingSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(HOUSE_W + 0.5, 0.24, HOUSE_D + 0.5)),
    intWallMat,
  );
  ceilingSlab.position.set(0, CEILING_Y + 0.12, 0);
  ceilingSlab.castShadow = true;
  ceilingSlab.receiveShadow = true;
  root.add(ceilingSlab);
  addLocalCollider('roof-slab', 0, CEILING_Y, 0, HOUSE_W + 0.5, 0.35, HOUSE_D + 0.5, true, 'roof');

  if (style === 'modern') {
    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(HOUSE_W + 0.9, 0.55, HOUSE_D + 0.9)),
      roofMat,
    );
    parapet.position.set(0, CEILING_Y + 0.45, 0);
    parapet.castShadow = true;
    root.add(parapet);
    const solarPanelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.2, metalness: 0.65 }),
    );
    for (const sx of [-3.5, 0.5, 4.2]) {
      const sp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.1, 3.6)), solarPanelMat);
      sp.position.set(sx, CEILING_Y + 0.85, -1.2);
      sp.rotation.x = 0.18;
      root.add(sp);
    }
  } else {
    const gableRoof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(10.2, 3.2, 4)),
      roofMat,
    );
    gableRoof.rotation.y = Math.PI / 4;
    gableRoof.scale.set(1.18, 1.0, 0.96);
    gableRoof.position.set(0, CEILING_Y + 1.75, 0);
    gableRoof.castShadow = true;
    root.add(gableRoof);

    const chimney = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 2.8, 1.1)),
      materials.brickFacade,
    );
    chimney.position.set(-4.2, CEILING_Y + 2.1, -2.0);
    chimney.castShadow = true;
    root.add(chimney);
  }

  // ---------------------------------------------------------------------------
  // 3. HINGED WALK-IN FRONT DOOR (1.76m wide, swings inward/outward cleanly)
  // ---------------------------------------------------------------------------
  const doorFrame = new THREE.Group();
  doorFrame.position.set(0, FLOOR_Y, fZ);
  root.add(doorFrame);

  const jambGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.58, 0.3));
  const jambL = new THREE.Mesh(jambGeo, oakWoodMat);
  jambL.position.set(-0.92, 1.29, 0);
  const jambR = new THREE.Mesh(jambGeo, oakWoodMat);
  jambR.position.set(0.92, 1.29, 0);
  const doorHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.98, 0.16, 0.32)),
    oakWoodMat,
  );
  doorHeader.position.set(0, 2.54, 0);
  doorFrame.add(jambL, jambR, doorHeader);

  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.84, 0, 0);
  doorFrame.add(doorHinge);

  const doorLeaf = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.68, 2.46, 0.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.45,
        metalness: 0.18,
      }),
    ),
  );
  doorLeaf.position.set(0.84, 1.23, 0);
  doorLeaf.castShadow = true;
  const doorGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.74, 0.9, 0.12)),
    glassPaneMat,
  );
  doorGlass.position.set(0.84, 1.72, 0);
  const doorHandle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.22)),
    materials.brushedAluminum,
  );
  doorHandle.position.set(1.52, 1.12, 0);
  doorHinge.add(doorLeaf, doorGlass, doorHandle);

  const doorColliderId = addLocalCollider(
    'front-door-leaf',
    0,
    FLOOR_Y,
    fZ,
    1.85,
    2.55,
    0.26,
    false,
    'door',
  );

  // ---------------------------------------------------------------------------
  // 4. EXTERIOR REAL ESTATE SIGNBOARD (FOR SALE / OWNED)
  // ---------------------------------------------------------------------------
  const signLocalX = 3.85;
  const signLocalZ = HOUSE_D * 0.5 + 3.05;
  const yardSign = new THREE.Group();
  yardSign.position.set(signLocalX, 0, signLocalZ);
  const signPost = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 1.65, 0.14)),
    materials.concreteLight,
  );
  signPost.position.set(0, 0.825, 0);
  const signArm = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.25, 0.1, 0.1)),
    materials.concreteLight,
  );
  signArm.position.set(0.45, 1.56, 0);
  const signBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.15, 0.65, 0.12)),
    signStatusMat,
  );
  signBoard.position.set(0.45, 1.18, 0);
  const signBorder = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.25, 0.75, 0.08)),
    materials.darkSteel,
  );
  signBorder.position.set(0.45, 1.18, 0);
  yardSign.add(signPost, signArm, signBorder, signBoard);
  root.add(yardSign);

  // ---------------------------------------------------------------------------
  // 5. RICHLY DECORATED ROOM-BY-ROOM INTERIOR (culled beyond 42m for FPS!)
  // ---------------------------------------------------------------------------
  // Flooring Zones (Living/Bed hardwood + Kitchen/Bath ceramic tile)
  const hardwoodFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.5, 0.04, 10.5)),
    hardwoodMat,
  );
  hardwoodFloor.position.set(0, FLOOR_Y + 0.02, 0);
  hardwoodFloor.receiveShadow = true;
  interiorGroup.add(hardwoodFloor);

  const kitchenTile = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.3, 0.05, 5.1)),
    tileFloorMat,
  );
  kitchenTile.position.set(4.1, FLOOR_Y + 0.025, 2.65);
  kitchenTile.receiveShadow = true;
  interiorGroup.add(kitchenTile);

  const bathTile = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.1, 0.05, 3.0)),
    tileFloorMat,
  );
  bathTile.position.set(4.7, FLOOR_Y + 0.025, -3.7);
  bathTile.receiveShadow = true;
  interiorGroup.add(bathTile);

  // Interior Partition Walls (wide open arches so walking between rooms is effortless!)
  const addPartition = (lx: number, lz: number, w: number, d: number, pid: string) => {
    const wall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, WALL_H - 0.1, d)),
      intWallMat,
    );
    wall.position.set(lx, FLOOR_Y + (WALL_H - 0.1) * 0.5, lz);
    wall.receiveShadow = true;
    interiorGroup.add(wall);
    // blockCamera: false so 3rd-person camera glides naturally through open room arches!
    addLocalCollider(pid, lx, FLOOR_Y, lz, w, WALL_H, d, false, 'interior-wall');
  };

  // Bedroom-to-Living partition stubs (leaving wide 2.7m center-left hallway open)
  addPartition(-5.15, -0.35, 3.15, 0.18, 'part-bed-l');
  addPartition(-0.95, -0.35, 0.8, 0.18, 'part-bed-r');
  // Bathroom privacy partition (open entryway on x in [2.65 .. 3.95])
  addPartition(5.35, -2.2, 2.7, 0.18, 'part-bath-front');
  addPartition(2.65, -3.95, 0.18, 2.5, 'part-bath-side');

  const addFloorMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    ry = 0,
  ) => {
    const m = new THREE.Mesh(trackGeo(geo), mat);
    m.position.set(lx, FLOOR_Y + ly, lz);
    m.rotation.y = ry;
    m.receiveShadow = true;
    interiorGroup.add(m);
    return m;
  };

  // --- ROOM 1: LIVING LOUNGE (Front-Left: x in [-6.4 .. -1.6], z in [0.4 .. 4.8]) ---
  addFloorMesh(new THREE.BoxGeometry(3.6, 0.03, 2.6), rugLivingMat, -4.0, 0.04, 2.5);

  // L-Shaped Plush Sofa facing Left TV Wall (facing -X)
  addFloorMesh(new THREE.BoxGeometry(0.95, 0.42, 2.8), sofaMat, -2.55, 0.28, 2.5); // Main seat
  addFloorMesh(new THREE.BoxGeometry(0.24, 0.85, 2.8), sofaMat, -2.15, 0.5, 2.5); // Backrest
  addFloorMesh(new THREE.BoxGeometry(0.95, 0.62, 0.22), sofaMat, -2.55, 0.38, 1.2); // Arm L
  addFloorMesh(new THREE.BoxGeometry(0.95, 0.62, 0.22), sofaMat, -2.55, 0.38, 3.8); // Arm R
  addFloorMesh(new THREE.BoxGeometry(1.15, 0.42, 0.95), sofaMat, -3.55, 0.28, 3.45); // Chaise extension
  addFloorMesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), cushionMat, -2.4, 0.62, 1.65, 0.25);
  addFloorMesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), cushionMat, -2.4, 0.62, 3.35, -0.2);
  addLocalCollider('furn-sofa', -2.8, FLOOR_Y, 2.5, 1.7, 0.95, 2.9, false, 'furniture');

  // Coffee Table + Books & Mug
  addFloorMesh(new THREE.BoxGeometry(0.85, 0.08, 1.45), oakWoodMat, -4.15, 0.42, 2.35);
  addFloorMesh(new THREE.BoxGeometry(0.72, 0.38, 1.3), materials.darkSteel, -4.15, 0.19, 2.35);
  addFloorMesh(new THREE.BoxGeometry(0.28, 0.07, 0.36), linenMat, -4.15, 0.5, 2.05, 0.18);
  addFloorMesh(new THREE.CylinderGeometry(0.06, 0.055, 0.12, 10), accentMat, -4.15, 0.52, 2.68);
  addLocalCollider('furn-coffee', -4.15, FLOOR_Y, 2.35, 0.9, 0.52, 1.5, false, 'furniture');

  // Media Credenza & 65" Widescreen TV against Left Wall (x = -6.3)
  addFloorMesh(new THREE.BoxGeometry(0.65, 0.58, 2.6), oakWoodMat, -6.32, 0.29, 2.5);
  addFloorMesh(new THREE.BoxGeometry(0.1, 1.08, 1.95), materials.darkSteel, -6.48, 1.42, 2.5);
  addFloorMesh(new THREE.BoxGeometry(0.05, 0.96, 1.82), screenGlowMat, -6.42, 1.42, 2.5);
  addLocalCollider('furn-tv-stand', -6.32, FLOOR_Y, 2.5, 0.72, 1.8, 2.7, false, 'furniture');

  // Living Room Potted Plant & Standing Floor Lamp
  addFloorMesh(new THREE.CylinderGeometry(0.24, 0.18, 0.45, 10), counterMat, -6.2, 0.225, 4.35);
  addFloorMesh(new THREE.DodecahedronGeometry(0.42, 0), leafPlantMat, -6.2, 0.85, 4.35);
  addFloorMesh(new THREE.CylinderGeometry(0.04, 0.18, 1.65, 8), materials.darkSteel, -6.25, 0.825, 0.8);
  addFloorMesh(new THREE.CylinderGeometry(0.24, 0.32, 0.36, 12), lampShadeMat, -6.25, 1.72, 0.8);

  // Framed Living Room Wall Art & Bookcase
  addFloorMesh(new THREE.BoxGeometry(0.05, 0.95, 1.35), oakWoodMat, -6.68, 2.05, 0.2);
  addFloorMesh(new THREE.BoxGeometry(0.06, 0.82, 1.22), artMatA, -6.65, 2.05, 0.2);
  addFloorMesh(new THREE.BoxGeometry(0.55, 1.85, 1.25), oakWoodMat, -3.6, 0.925, -0.05);
  addFloorMesh(new THREE.BoxGeometry(0.45, 0.24, 1.05), cushionMat, -3.58, 0.75, -0.05);
  addFloorMesh(new THREE.BoxGeometry(0.45, 0.24, 1.05), beddingMat, -3.58, 1.25, -0.05);
  addLocalCollider('furn-bookcase', -3.6, FLOOR_Y, -0.05, 0.65, 1.85, 1.3, false, 'furniture');

  // --- ROOM 2: KITCHEN & DINING NOOK (Front-Right: x in [1.6 .. 6.6], z in [-0.2 .. 5.0]) ---
  // Right-Wall Countertop & Upper Cabinets
  addFloorMesh(new THREE.BoxGeometry(0.85, 0.92, 3.6), cabinetMat, 6.22, 0.46, 2.2);
  addFloorMesh(new THREE.BoxGeometry(0.92, 0.08, 3.66), counterMat, 6.22, 0.96, 2.2);
  addFloorMesh(new THREE.BoxGeometry(0.45, 0.75, 2.8), cabinetMat, 6.42, 2.25, 1.9); // Upper cabinets
  addFloorMesh(new THREE.BoxGeometry(0.88, 0.96, 0.92), materials.darkSteel, 6.22, 0.48, 1.35); // Stove range
  addFloorMesh(new THREE.BoxGeometry(0.75, 0.45, 0.92), materials.brushedAluminum, 6.28, 2.15, 1.35); // Hood
  addLocalCollider('furn-kitch-wall', 6.22, FLOOR_Y, 2.2, 0.95, 2.5, 3.7, false, 'furniture');

  // Stainless Double-Door Fridge (x = 6.18, z = 4.55)
  addFloorMesh(new THREE.BoxGeometry(0.95, 2.15, 1.05), materials.brushedAluminum, 6.18, 1.075, 4.55);
  addLocalCollider('furn-fridge', 6.18, FLOOR_Y, 4.55, 1.0, 2.2, 1.1, false, 'furniture');

  // Kitchen Island + 2 Barstools
  addFloorMesh(new THREE.BoxGeometry(1.05, 0.92, 2.25), cabinetMat, 3.9, 0.46, 3.25);
  addFloorMesh(new THREE.BoxGeometry(1.22, 0.08, 2.42), counterMat, 3.9, 0.96, 3.25);
  addFloorMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.68, 10), materials.darkSteel, 3.05, 0.34, 2.75);
  addFloorMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.68, 10), materials.darkSteel, 3.05, 0.34, 3.75);
  addLocalCollider('furn-island', 3.9, FLOOR_Y, 3.25, 1.3, 1.0, 2.45, false, 'furniture');

  // Oak Dining Table + 4 Chairs + Vase
  addFloorMesh(new THREE.BoxGeometry(1.85, 0.08, 1.15), oakWoodMat, 3.6, 0.78, 0.45);
  addFloorMesh(new THREE.BoxGeometry(1.55, 0.74, 0.92), materials.darkSteel, 3.6, 0.37, 0.45);
  addFloorMesh(new THREE.CylinderGeometry(0.12, 0.16, 0.28, 10), accentMat, 3.6, 0.96, 0.45);
  for (const [cx, cz] of [
    [3.15, -0.25],
    [4.05, -0.25],
    [3.15, 1.15],
    [4.05, 1.15],
  ]) {
    addFloorMesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), cushionMat, cx, 0.24, cz);
    addFloorMesh(new THREE.BoxGeometry(0.46, 0.5, 0.1), oakWoodMat, cx, 0.68, cz + (cz < 0.45 ? -0.18 : 0.18));
  }
  addLocalCollider('furn-dining', 3.6, FLOOR_Y, 0.45, 1.9, 0.9, 1.65, false, 'furniture');

  // --- ROOM 3: MASTER BEDROOM SUITE (Rear-Left: x in [-6.5 .. -1.2], z in [-5.0 .. -0.8]) ---
  addFloorMesh(new THREE.BoxGeometry(3.5, 0.03, 2.8), rugBedMat, -3.9, 0.04, -3.3);

  // Queen Bed + Headboard + Duvet + Pillows
  addFloorMesh(new THREE.BoxGeometry(2.05, 1.25, 0.16), oakWoodMat, -3.9, 0.625, -4.92);
  addFloorMesh(new THREE.BoxGeometry(1.95, 0.35, 2.25), oakWoodMat, -3.9, 0.22, -3.8);
  addFloorMesh(new THREE.BoxGeometry(1.86, 0.28, 2.15), linenMat, -3.9, 0.48, -3.8);
  addFloorMesh(new THREE.BoxGeometry(1.9, 0.3, 1.42), beddingMat, -3.9, 0.51, -3.42);
  addFloorMesh(new THREE.BoxGeometry(0.68, 0.16, 0.42), linenMat, -4.35, 0.66, -4.6);
  addFloorMesh(new THREE.BoxGeometry(0.68, 0.16, 0.42), linenMat, -3.45, 0.66, -4.6);
  addLocalCollider('furn-bed', -3.9, FLOOR_Y, -3.85, 2.05, 0.95, 2.35, false, 'furniture');

  // Dual Nightstands + Glowing Bedside Lamps
  for (const nx of [-5.25, -2.55]) {
    addFloorMesh(new THREE.BoxGeometry(0.55, 0.56, 0.55), oakWoodMat, nx, 0.28, -4.75);
    addFloorMesh(new THREE.CylinderGeometry(0.14, 0.2, 0.32, 10), lampShadeMat, nx, 0.72, -4.75);
  }

  // Wardrobe Closet (x = -6.35, z = -2.2) + Wall Mirror
  addFloorMesh(new THREE.BoxGeometry(0.75, 2.35, 2.15), oakWoodMat, -6.32, 1.175, -2.2);
  addFloorMesh(new THREE.BoxGeometry(0.05, 1.4, 0.95), glassPaneMat, -5.93, 1.25, -2.2);
  addLocalCollider('furn-wardrobe', -6.32, FLOOR_Y, -2.2, 0.8, 2.35, 2.2, false, 'furniture');

  // --- ROOM 4: HOME OFFICE & TROPHY ALCOVE (Rear-Center: x in [-0.8 .. 2.2], z in [-5.0 .. -2.5]) ---
  addFloorMesh(new THREE.BoxGeometry(2.1, 0.06, 0.9), oakWoodMat, 0.7, 0.76, -4.55);
  addFloorMesh(new THREE.BoxGeometry(1.95, 0.72, 0.78), materials.darkSteel, 0.7, 0.36, -4.55);
  addFloorMesh(new THREE.BoxGeometry(0.75, 0.45, 0.06), screenGlowMat, 0.32, 1.08, -4.75, 0.18);
  addFloorMesh(new THREE.BoxGeometry(0.75, 0.45, 0.06), screenGlowMat, 1.12, 1.08, -4.75, -0.18);
  addFloorMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), sofaMat, 0.7, 0.45, -3.55);
  addFloorMesh(new THREE.BoxGeometry(0.55, 0.75, 0.12), sofaMat, 0.7, 0.92, -3.3);
  addFloorMesh(new THREE.BoxGeometry(1.25, 0.9, 0.05), artMatB, 0.7, 2.15, -5.2);
  addLocalCollider('furn-desk', 0.7, FLOOR_Y, -4.45, 2.15, 0.9, 1.15, false, 'furniture');

  // --- ROOM 5: BATHROOM SUITE (Rear-Right: x in [2.9 .. 6.5], z in [-5.0 .. -2.4]) ---
  // Porcelain Bathtub
  addFloorMesh(new THREE.BoxGeometry(1.95, 0.58, 0.95), linenMat, 5.4, 0.29, -4.55);
  addFloorMesh(new THREE.BoxGeometry(1.75, 0.12, 0.75), glassPaneMat, 5.4, 0.56, -4.55);
  addLocalCollider('furn-tub', 5.4, FLOOR_Y, -4.55, 2.0, 0.65, 1.0, false, 'furniture');

  // Bathroom Vanity Sink + Mirror
  addFloorMesh(new THREE.BoxGeometry(1.2, 0.85, 0.62), cabinetMat, 3.65, 0.425, -4.72);
  addFloorMesh(new THREE.BoxGeometry(1.25, 0.08, 0.66), counterMat, 3.65, 0.89, -4.72);
  addFloorMesh(new THREE.BoxGeometry(1.05, 0.95, 0.05), glassPaneMat, 3.65, 1.65, -5.18);
  addLocalCollider('furn-vanity', 3.65, FLOOR_Y, -4.72, 1.25, 1.0, 0.7, false, 'furniture');

  // --- CEILING CHANDELIER & SINGLE TOGGLED WARM INTERIOR POINT LIGHT ---
  const fixtureGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 0.12, 14));
  for (const [fx, fz] of [
    [-3.8, 2.3],
    [3.6, 0.6],
    [-3.9, -3.2],
  ]) {
    const fix = new THREE.Mesh(fixtureGeo, materials.warmEmissiveLamp);
    fix.position.set(fx, CEILING_Y - 0.08, fz);
    interiorGroup.add(fix);
  }

  // Precompute world light, entry & interact anchor positions (served via shared InteriorLightPool)
  const lightWorld2d = localToWorld(x, z, rotY, 0, 0.4);
  const doorWorld2d = localToWorld(x, z, rotY, 0, fZ);
  const signWorld2d = localToWorld(x, z, rotY, signLocalX, signLocalZ);
  const spawnEntry2d = localToWorld(x, z, rotY, 0, HOUSE_D * 0.5 + 3.8);

  return {
    id,
    root,
    interiorGroup,
    lightWorldPos: new THREE.Vector3(lightWorld2d.x, y + CEILING_Y - 0.5, lightWorld2d.z),
    doorHinge,
    doorColliderId,
    doorWorldPos: new THREE.Vector3(doorWorld2d.x, y + FLOOR_Y, doorWorld2d.z),
    signWorldPos: new THREE.Vector3(signWorld2d.x, y, signWorld2d.z),
    signStatusMat,
    boundsCenterX: x,
    boundsCenterZ: z,
    halfWidthWorld: (HOUSE_W * absCos + HOUSE_D * absSin) * 0.5,
    halfDepthWorld: (HOUSE_W * absSin + HOUSE_D * absCos) * 0.5,
    floorY: y + FLOOR_Y,
    ceilingY: y + CEILING_Y,
    spawnEntryPos: new THREE.Vector3(spawnEntry2d.x, y + 0.25, spawnEntry2d.z),
    spawnEntryYaw: rotY,
    colliderIds,
  };
}
