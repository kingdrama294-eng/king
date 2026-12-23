import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { generateNpcAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { GATE_WORLD_Z } from './AirportTerminalBuilder';

type AirportPersonKind = 'departing' | 'arriving' | 'sitter' | 'staff';

interface AirportPerson {
  id: string;
  kind: AirportPersonKind;
  rig: HumanoidRig;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  pose: HumanoidPose;
  gateIdx: 0 | 1 | 2;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  waitTimer: number;
  active: boolean;
  suitcase?: THREE.Group;
  marshelWands?: [THREE.Mesh, THREE.Mesh];
}

interface BaggageTrainVehicle {
  group: THREE.Group;
  carts: THREE.Group[];
  path: THREE.Vector3[];
  wpIdx: number;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
}

const PASSENGER_VISIBLE_DIST_SQ = 155 * 155;

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class AirportPassengerSystem {
  public readonly root = new THREE.Group();
  private readonly charPool = new CharacterAssetPool();
  private readonly people: AirportPerson[] = [];
  private readonly activeActorPositions: THREE.Vector3[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private baggageTug!: BaggageTrainVehicle;
  private elapsed = 0;

  constructor(
    parent: THREE.Group,
    private readonly materialLib: MaterialLibrary,
  ) {
    this.root.name = 'PhonixAirportPassengers';
    parent.add(this.root);
    this.populateTerminalAndCrew();
    this.buildBaggageTugConvoy();
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private attachRollingSuitcase(rig: HumanoidRig, colorHex: number): THREE.Group {
    const bag = new THREE.Group();
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.18 }),
    );
    const shell = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.52, 0.38)),
      mat,
    );
    shell.position.set(0.32, 0.28, -0.1);
    const handle = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.05, 0.34, 0.14)),
      this.materialLib.darkSteel,
    );
    handle.position.set(0.32, 0.65, -0.1);
    bag.add(shell, handle);
    rig.root.add(bag);
    return bag;
  }

  private buildDepartingWaypoints(gateIdx: 0 | 1 | 2, startStep = 0): THREE.Vector3[] {
    const gz = GATE_WORLD_Z[gateIdx];
    const checkZ = 594 + gateIdx * 9;
    const secZ = 640 + gateIdx * 8;
    const useSouthStair = gateIdx === 2;
    const stairBotZ = useSouthStair ? 677 : 623;
    const stairTopZ = useSouthStair ? 692 : 608;

    const all = [
      new THREE.Vector3(141.4, 0.16, 612 + (gateIdx % 2) * 38), // Curbside outside sliding door
      new THREE.Vector3(135.0, 0.18, 612), // Inside departures lobby
      new THREE.Vector3(133.2, 0.18, checkZ), // Check-in queue
      new THREE.Vector3(128.5, 0.18, secZ), // Approach TSA arches
      new THREE.Vector3(124.2, 0.18, secZ), // Through TSA security
      new THREE.Vector3(123.5, 0.18, stairBotZ), // Bottom of escalator/stair
      new THREE.Vector3(123.5, 5.4, stairTopZ), // Top of escalator/stair (Floor 2)
      new THREE.Vector3(114.2, 5.4, gz), // Gate waiting zone
      new THREE.Vector3(110.2, 5.4, gz), // Jetbridge entrance
      new THREE.Vector3(96.8, 4.58, gz), // Aircraft L1 cabin door!
    ];
    return all.slice(startStep);
  }

  private buildArrivingWaypoints(gateIdx: 0 | 1 | 2): THREE.Vector3[] {
    const gz = GATE_WORLD_Z[gateIdx];
    const bagZ = gateIdx === 0 ? 694 : 716;
    return [
      new THREE.Vector3(96.8, 4.58, gz), // Step off jet at L1 door
      new THREE.Vector3(110.2, 5.4, gz), // Exit jetbridge to Gate lounge
      new THREE.Vector3(119.5, 5.4, 690), // Walk toward South Stairwell
      new THREE.Vector3(123.5, 5.4, 692), // Top of South Stairwell
      new THREE.Vector3(123.5, 0.18, 677), // Bottom of South Stairwell
      new THREE.Vector3(134.8, 0.18, bagZ), // Baggage Claim Carousel
      new THREE.Vector3(136.5, 0.18, 688), // Inside Arrivals sliding door
      new THREE.Vector3(141.6, 0.16, 688), // Curbside Taxi/Bus Pickup!
    ];
  }

  private populateTerminalAndCrew(): void {
    const bagColors = [0xdc2626, 0x0284c7, 0xd97706, 0x334155, 0x0d9488, 0x7c3aed];

    // 1. 9 Departing Travelers distributed across check-in, security, stairs & gate lounges
    for (let i = 0; i < 9; i++) {
      const gateIdx = (i % 3) as 0 | 1 | 2;
      const startStep = i % 5; // Spread cleanly from curbside up to Gate Lounge
      const wps = this.buildDepartingWaypoints(gateIdx, startStep);
      const startPos = wps[0].clone();
      const app = generateNpcAppearance(`airport-dep-${i}`, {
        role: 'commuter',
        regionId: 'central',
      });
      const rig = new HumanoidRig(this.charPool, app, false);
      rig.setShadowCasting(false);
      rig.root.position.copy(startPos);
      this.root.add(rig.root);

      const suitcase = this.attachRollingSuitcase(rig, bagColors[i % bagColors.length]);

      this.people.push({
        id: `pax-dep-${i}`,
        kind: 'departing',
        rig,
        position: startPos,
        yaw: -Math.PI / 2,
        speed: 1.45 + (i % 3) * 0.18,
        pose: 'walk',
        gateIdx,
        waypoints: wps,
        wpIdx: Math.min(1, wps.length - 1),
        waitTimer: (i % 4) * 0.9,
        active: true,
        suitcase,
      });
    }

    // 2. 6 Arriving Travelers Pool (triggered on jet arrival, plus 2 initially at baggage claim)
    for (let i = 0; i < 6; i++) {
      const gateIdx = (i % 3) as 0 | 1 | 2;
      const wps = this.buildArrivingWaypoints(gateIdx);
      const initiallyActive = i < 2;
      const startIdx = initiallyActive ? 5 : 0;
      const startPos = wps[startIdx].clone();

      const app = generateNpcAppearance(`airport-arr-${i}`, {
        role: 'walker',
        regionId: 'coastal',
      });
      const rig = new HumanoidRig(this.charPool, app, false);
      rig.setShadowCasting(false);
      rig.root.position.copy(startPos);
      rig.root.visible = initiallyActive;
      this.root.add(rig.root);

      const suitcase = this.attachRollingSuitcase(rig, bagColors[(i + 2) % bagColors.length]);

      this.people.push({
        id: `pax-arr-${i}`,
        kind: 'arriving',
        rig,
        position: startPos,
        yaw: Math.PI / 2,
        speed: 1.55 + (i % 2) * 0.15,
        pose: 'walk',
        gateIdx,
        waypoints: wps,
        wpIdx: Math.min(startIdx + 1, wps.length - 1),
        waitTimer: initiallyActive ? 2.5 : 0,
        active: initiallyActive,
        suitcase,
      });
    }

    // 3. 3 Seated Waiting Passengers in Gate A1, B2, C3 Departure Lounges (Floor 2)
    const seatSpecs: [number, number, 0 | 1 | 2][] = [
      [115.2, GATE_WORLD_Z[0] - 5.5, 0],
      [117.6, GATE_WORLD_Z[1] + 5.5, 1],
      [115.2, GATE_WORLD_Z[2] - 5.5, 2],
    ];
    seatSpecs.forEach(([sx, sz, gIdx], i) => {
      const app = generateNpcAppearance(`airport-sit-${i}`, {
        role: 'sitter',
        regionId: 'suburbs',
      });
      const rig = new HumanoidRig(this.charPool, app, false);
      rig.setShadowCasting(false);
      const pos = new THREE.Vector3(sx, 5.4, sz);
      rig.root.position.copy(pos);
      rig.root.rotation.y = -Math.PI / 2;
      this.root.add(rig.root);

      this.people.push({
        id: `pax-sit-${i}`,
        kind: 'sitter',
        rig,
        position: pos,
        yaw: -Math.PI / 2,
        speed: 0,
        pose: 'sit',
        gateIdx: gIdx,
        waypoints: [],
        wpIdx: 0,
        waitTimer: 0,
        active: true,
      });
    });

    // 4. Airport Staff & Crew (Check-In Agents, Security Officers, Airside Ground Marshals)
    const staffSpots: {
      id: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      jacketHex: number;
      pose: HumanoidPose;
      isMarshal?: boolean;
      gateIdx?: 0 | 1 | 2;
    }[] = [
      { id: 'staff-checkin-1', x: 130.1, y: 0.18, z: 594, yaw: Math.PI / 2, jacketHex: 0x0f172a, pose: 'idle' },
      { id: 'staff-checkin-2', x: 130.1, y: 0.18, z: 606, yaw: Math.PI / 2, jacketHex: 0x0f172a, pose: 'talk' },
      { id: 'staff-tsa-1', x: 125.0, y: 0.18, z: 644, yaw: Math.PI / 2, jacketHex: 0x1d4ed8, pose: 'idle' },
      { id: 'staff-gatehouse', x: 81.6, y: 0.0, z: 441.5, yaw: 0, jacketHex: 0x1e3a8a, pose: 'idle' },
      { id: 'staff-marshal-1', x: 105.0, y: 0.04, z: 598, yaw: -Math.PI / 2, jacketHex: 0xfacc15, pose: 'idle', isMarshal: true, gateIdx: 0 },
      { id: 'staff-marshal-2', x: 105.0, y: 0.04, z: 658, yaw: -Math.PI / 2, jacketHex: 0xfacc15, pose: 'idle', isMarshal: true, gateIdx: 1 },
    ];

    for (const st of staffSpots) {
      const app = generateNpcAppearance(st.id, { role: 'talker', regionId: 'central' });
      app.jacketColor = st.jacketHex;
      app.shirtColor = st.isMarshal ? 0xfef08a : 0xe2e8f0;
      const rig = new HumanoidRig(this.charPool, app, false);
      rig.setShadowCasting(false);
      const pos = new THREE.Vector3(st.x, st.y, st.z);
      rig.root.position.copy(pos);
      rig.root.rotation.y = st.yaw;
      this.root.add(rig.root);

      let wands: [THREE.Mesh, THREE.Mesh] | undefined;
      if (st.isMarshal) {
        const wandGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6));
        const wandMat = this.materialLib.neonOrange;
        const wL = new THREE.Mesh(wandGeo, wandMat);
        wL.position.set(0, -0.25, 0.14);
        wL.rotation.x = Math.PI / 2;
        const wR = new THREE.Mesh(wandGeo, wandMat);
        wR.position.set(0, -0.25, 0.14);
        wR.rotation.x = Math.PI / 2;
        rig.leftForearmPivot.add(wL);
        rig.rightForearmPivot.add(wR);
        wands = [wL, wR];
      }

      this.people.push({
        id: st.id,
        kind: 'staff',
        rig,
        position: pos,
        yaw: st.yaw,
        speed: 0,
        pose: st.pose,
        gateIdx: st.gateIdx ?? 0,
        waypoints: [],
        wpIdx: 0,
        waitTimer: 0,
        active: true,
        marshelWands: wands,
      });
    }
  }

  private buildBaggageTugConvoy(): void {
    const tugMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.25 }),
    );
    const bagMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 }),
    );
    const bagMat2 = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
    );

    const group = new THREE.Group();
    const chassis = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.7, 0.85, 3.1)),
      tugMat,
    );
    chassis.position.set(0, 0.65, 0);
    chassis.castShadow = true;
    const cab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 0.95, 1.4)),
      this.materialLib.glassStorefront,
    );
    cab.position.set(0, 1.48, 0.25);
    const beacon = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.14, 8, 6)),
      this.materialLib.neonOrange,
    );
    beacon.position.set(0, 2.05, 0.25);
    group.add(chassis, cab, beacon);
    this.root.add(group);

    // 2 Towed Luggage Carts trailing cleanly behind tug
    const carts: THREE.Group[] = [];
    for (let c = 0; c < 2; c++) {
      const cart = new THREE.Group();
      const bed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.6, 0.22, 2.4)),
        this.materialLib.darkSteel,
      );
      bed.position.y = 0.42;
      const top = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.6, 0.1, 2.4)),
        this.materialLib.brushedAluminum,
      );
      top.position.y = 1.65;
      const b1 = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.95, 0.52, 0.68)),
        c === 0 ? bagMat : bagMat2,
      );
      b1.position.set(-0.2, 0.8, 0.45);
      const b2 = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.88, 0.48, 0.72)),
        c === 0 ? bagMat2 : bagMat,
      );
      b2.position.set(0.22, 0.78, -0.45);
      cart.add(bed, top, b1, b2);
      this.root.add(cart);
      carts.push(cart);
    }

    // Closed Airside Apron service loop between Hangar, Gates A1/B2/C3 & Baggage Sort Bay
    const path = [
      new THREE.Vector3(106.5, 0.04, 780),
      new THREE.Vector3(106.5, 0.04, 575),
      new THREE.Vector3(98.5, 0.04, 560),
      new THREE.Vector3(98.5, 0.04, 780),
    ];
    this.baggageTug = {
      group,
      carts,
      path,
      wpIdx: 1,
      position: path[0].clone(),
      yaw: Math.PI,
      speed: 5.2,
    };
  }

  /**
   * Called by AirportSystem when a jet docks at a gate (0=A1, 1=B2, 2=C3)
   * so arriving passengers walk off the aircraft into Baggage Claim & Arrivals!
   */
  public notifyJetArrivedAtGate(gateIdx: 0 | 1 | 2): void {
    let triggered = 0;
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      if (p.kind !== 'arriving' || p.active) continue;
      p.gateIdx = gateIdx;
      p.waypoints = this.buildArrivingWaypoints(gateIdx);
      p.position.copy(p.waypoints[0]);
      p.position.x -= triggered * 1.4; // Stagger deplaning spacing
      p.wpIdx = 1;
      p.waitTimer = triggered * 0.85;
      p.active = true;
      p.rig.root.position.copy(p.position);
      triggered++;
      if (triggered >= 4) break;
    }
  }

  public getActorPositions(): readonly THREE.Vector3[] {
    return this.activeActorPositions;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    gateParkedFlags: readonly boolean[],
    gateTaxiInFlags: readonly boolean[],
  ): void {
    this.elapsed += dt;
    this.activeActorPositions.length = 0;

    // 1. Update Passengers & Crew (distance culled for strict 60 FPS)
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      if (!p.active) {
        p.rig.root.visible = false;
        continue;
      }

      // Advance waypoints even when player is further away inside the airport
      if (p.kind === 'departing' || p.kind === 'arriving') {
        if (p.waitTimer > 0) {
          p.waitTimer = Math.max(0, p.waitTimer - dt);
          p.pose = 'idle';
        } else {
          // Departing travelers hold at Gate Waiting Lounge (step before jetbridge) until their jet is docked!
          const isEnteringJetbridge =
            p.kind === 'departing' && p.wpIdx >= p.waypoints.length - 2;
          if (isEnteringJetbridge && !gateParkedFlags[p.gateIdx]) {
            p.pose = 'idle';
          } else {
            const target = p.waypoints[p.wpIdx];
            const dx = target.x - p.position.x;
            const dy = target.y - p.position.y;
            const dz = target.z - p.position.z;
            const horizDist = Math.hypot(dx, dz);

            if (horizDist < 0.45 && Math.abs(dy) < 0.5) {
              p.wpIdx++;
              // Brief realistic pause at check-in & baggage claim
              if (p.kind === 'departing' && p.wpIdx === 3) {
                p.waitTimer = 2.4;
              } else if (p.kind === 'arriving' && p.wpIdx === 6) {
                p.waitTimer = 4.2;
              }

              if (p.wpIdx >= p.waypoints.length) {
                if (p.kind === 'departing') {
                  // Boarded the plane! Recycle next departing curbside traveler
                  p.waypoints = this.buildDepartingWaypoints(p.gateIdx, 0);
                  p.position.copy(p.waypoints[0]);
                  p.wpIdx = 1;
                  p.waitTimer = 1.5;
                } else {
                  // Exited Arrivals Curbside -> return to deplaning pool until next jet arrives
                  p.active = false;
                  p.rig.root.visible = false;
                  continue;
                }
              }
            } else {
              const dist3 = Math.hypot(dx, dy, dz);
              const step = Math.min(dist3, p.speed * dt);
              if (dist3 > 0.001) {
                p.position.x += (dx / dist3) * step;
                p.position.y += (dy / dist3) * step;
                p.position.z += (dz / dist3) * step;
                const desiredYaw = Math.atan2(dx, dz);
                p.yaw += shortestAngleDiff(p.yaw, desiredYaw) * (1 - Math.exp(-8 * dt));
              }
              p.pose = 'walk';
            }
          }
        }
      }

      this.activeActorPositions.push(p.position);

      const dSq =
        (p.position.x - playerPos.x) ** 2 + (p.position.z - playerPos.z) ** 2;
      if (dSq > PASSENGER_VISIBLE_DIST_SQ) {
        p.rig.root.visible = false;
        continue;
      }

      p.rig.root.visible = true;
      p.rig.root.position.copy(p.position);
      p.rig.root.rotation.y = p.yaw;

      const lod: DetailLevel = dSq < 34 * 34 ? 0 : dSq < 76 * 76 ? 1 : 2;
      p.rig.setDetailLevel(lod);
      p.rig.updatePose(dt, p.pose, p.pose === 'walk' ? p.speed : 0, 0, 0);

      // Animate airside ground marshal arms waving aircraft in!
      if (p.marshelWands && lod < 2) {
        const waving = gateTaxiInFlags[p.gateIdx] || gateParkedFlags[p.gateIdx];
        if (waving) {
          const wave = Math.sin(this.elapsed * 5.2 + p.gateIdx) * 0.45;
          p.rig.leftArmPivot.rotation.set(-1.35 + wave, 0, -0.35);
          p.rig.rightArmPivot.rotation.set(-1.35 - wave, 0, 0.35);
        }
      }
    }

    // 2. Animate Apron Baggage Tug + Luggage Cart Convoy
    const tug = this.baggageTug;
    const tugDistSq =
      (tug.position.x - playerPos.x) ** 2 + (tug.position.z - playerPos.z) ** 2;
    const target = tug.path[tug.wpIdx];
    const tdx = target.x - tug.position.x;
    const tdz = target.z - tug.position.z;
    const tDist = Math.hypot(tdx, tdz);
    if (tDist < 1.2) {
      tug.wpIdx = (tug.wpIdx + 1) % tug.path.length;
    } else {
      const desiredYaw = Math.atan2(tdx, tdz);
      tug.yaw += shortestAngleDiff(tug.yaw, desiredYaw) * (1 - Math.exp(-5 * dt));
      tug.position.x += Math.sin(tug.yaw) * tug.speed * dt;
      tug.position.z += Math.cos(tug.yaw) * tug.speed * dt;
    }

    const tugVisible = tugDistSq <= 220 * 220;
    tug.group.visible = tugVisible;
    for (let c = 0; c < tug.carts.length; c++) {
      tug.carts[c].visible = tugVisible;
    }
    if (tugVisible) {
      tug.group.position.copy(tug.position);
      tug.group.rotation.y = tug.yaw;
      const bx = -Math.sin(tug.yaw);
      const bz = -Math.cos(tug.yaw);
      for (let c = 0; c < tug.carts.length; c++) {
        const offset = 3.2 + c * 2.85;
        tug.carts[c].position.set(
          tug.position.x + bx * offset,
          tug.position.y,
          tug.position.z + bz * offset,
        );
        tug.carts[c].rotation.y = tug.yaw;
      }
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.people.length; i++) {
      this.people[i].rig.dispose();
    }
    this.charPool.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
