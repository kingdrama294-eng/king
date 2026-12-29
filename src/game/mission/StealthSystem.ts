import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { LowellBlockDef, LowellBlockId } from '../world/LowellDistrictBuilder';

export type StealthNpcState =
  | 'entranced'
  | 'suspicious'
  | 'alerted'
  | 'grabbing'
  | 'collapsing'
  | 'freed';

export interface StealthCoverZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface StealthNpcAgent {
  id: string;
  blockId: LowellBlockId;
  group: THREE.Group;
  headGroup: THREE.Group;
  bodyGroup: THREE.Group;
  eyeLeftMat: THREE.MeshBasicMaterial;
  eyeRightMat: THREE.MeshBasicMaterial;
  broomMesh: THREE.Mesh | null;
  coneMesh: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  meterGroup: THREE.Group;
  meterFill: THREE.Mesh;
  meterFillMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  patrolDelta: THREE.Vector3 | null;
  yaw: number;
  baseYaw: number;
  looksUpward: boolean;
  task: 'sweep' | 'walk' | 'stand' | 'watch';
  state: StealthNpcState;
  detection: number; // 0..1
  visionRange: number;
  visionHalfAngle: number;
  collapseTimer: number;
  confusedLine: string;
  confusedActive: boolean;
  speechCooldown: number;
}

export interface DistractionProp {
  id: string;
  kind: 'can' | 'bottle' | 'rock';
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  held: boolean;
  inFlight: boolean;
  homePos: THREE.Vector3;
}

interface SoundRingVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  elapsed: number;
  duration: number;
  maxRadius: number;
}

export interface StealthTickResult {
  alertLevel: number;
  spottedCount: number;
  isGrabbed: boolean;
  grabProgress: number;
  overwhelmed: boolean;
  nearDistractionLabel: string | null;
  holdingDistractionLabel: string | null;
  freedSpeechBubble: string | null;
  passedEntrancedCount: number;
}

const CONFUSED_LINES: readonly string[] = [
  '"Where am I?"',
  '"Why am I holding a broom?"',
  '"My head..."',
  '"Wait—how did I get down here?"',
  '"Did the power go out?"',
  '"I was just making tea..."',
];

const _tmpDir = new THREE.Vector3();
const _tmpOrigin = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();

/**
 * Reusable stealth system for hostage districts & future infiltration missions.
 * Features synchronized entranced crowds, ground & upward balcony vision cones,
 * raycast line-of-sight cover, throwable distraction props, alert meter,
 * non-lethal grab/break-free, and hostage-harm checks.
 */
export class StealthSystem {
  public readonly root = new THREE.Group();
  public readonly npcs: StealthNpcAgent[] = [];
  public readonly props: DistractionProp[] = [];

  public alertLevel = 0; // 0..100
  public isGrabbed = false;
  public grabProgress = 0; // 0..1 (mash E to pull free)
  public holdingProp: DistractionProp | null = null;

  private masterClock = 0;
  private distractionPos: THREE.Vector3 | null = null;
  private distractionTimer = 0;
  private forceLookTarget: THREE.Vector3 | null = null;
  private grabGraceTimer = 0;
  private grabbingNpc: StealthNpcAgent | null = null;
  private soundRings: SoundRingVfx[] = [];
  private activeSpeechText: string | null = null;
  private activeSpeechTimer = 0;
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly clothesPalette: THREE.MeshStandardMaterial[];
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly broomWoodMat: THREE.MeshStandardMaterial;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly coneFanGeo: THREE.BufferGeometry;

  constructor(
    scene: THREE.Scene,
    private readonly collisionWorld: CollisionWorld,
    private readonly coverZones: StealthCoverZone[],
  ) {
    this.root.name = 'ReusableStealthSystem';
    scene.add(this.root);

    this.skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a787, roughness: 0.78 }));
    this.pantsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
    this.broomWoodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
    this.clothesPalette = [0x475569, 0x1e40af, 0x0f766e, 0x9a3412, 0x6d28d9, 0x3f6212].map((c) =>
      this.trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 })),
    );

    this.ringGeo = this.trackGeo(new THREE.RingGeometry(0.8, 1.0, 28));
    this.ringGeo.rotateX(-Math.PI * 0.5);

    // Pre-built sector wedge lying along +Z on XZ plane
    const coneShape = new THREE.Shape();
    coneShape.moveTo(0, 0);
    const halfA = 0.44;
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const a = -halfA + (i / segs) * (halfA * 2);
      coneShape.lineTo(Math.sin(a), Math.cos(a));
    }
    coneShape.closePath();
    this.coneFanGeo = this.trackGeo(new THREE.ShapeGeometry(coneShape));
    // Shape sits on XY with fan toward +Y; rotateX(PI/2) puts it on XZ pointing +Z
    this.coneFanGeo.rotateX(Math.PI * 0.5);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  public populateFromBlocks(blocks: readonly LowellBlockDef[]): void {
    this.clear();

    const torsoGeo = this.trackGeo(new THREE.BoxGeometry(0.56, 0.72, 0.34));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8));
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 6, 6));
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.76, 0.2));
    const broomGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5));
    const meterBgGeo = this.trackGeo(new THREE.PlaneGeometry(0.92, 0.14));
    const meterFillGeo = this.trackGeo(new THREE.PlaneGeometry(0.86, 0.09));
    meterFillGeo.translate(0.43, 0, 0);
    const meterBgMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }));

    const propGeos = {
      can: this.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.28, 8)),
      bottle: this.trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.36, 8)),
      rock: this.trackGeo(new THREE.DodecahedronGeometry(0.18, 0)),
    };
    const propMats = {
      can: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 })),
      bottle: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.2 })),
      rock: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 })),
    };

    let npcIdx = 0;
    let propIdx = 0;
    for (const block of blocks) {
      for (const spot of block.civilianSpots) {
        const group = new THREE.Group();
        group.position.copy(spot.pos);
        group.rotation.y = spot.yaw;

        const bodyGroup = new THREE.Group();
        group.add(bodyGroup);

        const clothMat = this.clothesPalette[npcIdx % this.clothesPalette.length];
        const torso = new THREE.Mesh(torsoGeo, clothMat);
        torso.position.y = 1.12;
        torso.castShadow = true;
        bodyGroup.add(torso);

        const legL = new THREE.Mesh(legGeo, this.pantsMat);
        legL.position.set(-0.14, 0.38, 0);
        bodyGroup.add(legL);
        const legR = new THREE.Mesh(legGeo, this.pantsMat);
        legR.position.set(0.14, 0.38, 0);
        bodyGroup.add(legR);

        const headGroup = new THREE.Group();
        headGroup.position.set(0, 1.66, 0);
        bodyGroup.add(headGroup);

        const head = new THREE.Mesh(headGeo, this.skinMat);
        headGroup.add(head);

        const eyeLeftMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc }));
        const eyeRightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc }));
        const eyeL = new THREE.Mesh(eyeGeo, eyeLeftMat);
        eyeL.position.set(-0.075, 0.03, 0.195);
        const eyeR = new THREE.Mesh(eyeGeo, eyeRightMat);
        eyeR.position.set(0.075, 0.03, 0.195);
        headGroup.add(eyeL, eyeR);

        let broomMesh: THREE.Mesh | null = null;
        if (spot.task === 'sweep') {
          broomMesh = new THREE.Mesh(broomGeo, this.broomWoodMat);
          broomMesh.position.set(0.32, 0.9, 0.28);
          broomMesh.rotation.x = 0.28;
          bodyGroup.add(broomMesh);
        }

        const visionRange = spot.looksUpward ? 22 : 13.5;
        const coneMat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xa855f7,
            transparent: true,
            opacity: spot.looksUpward ? 0.2 : 0.26,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        const coneMesh = new THREE.Mesh(this.coneFanGeo, coneMat);
        coneMesh.scale.set(visionRange, 1, visionRange);
        coneMesh.position.set(0, spot.looksUpward ? 1.4 : 0.19, 0);
        if (spot.looksUpward) {
          coneMesh.rotation.x = -0.34; // slanted upward toward flying players!
        }
        group.add(coneMesh);

        // Floating detection meter bar (hidden until detection > 0)
        const meterGroup = new THREE.Group();
        meterGroup.position.set(0, 2.35, 0);
        meterGroup.visible = false;
        const bg = new THREE.Mesh(meterBgGeo, meterBgMat);
        const meterFillMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide }));
        const meterFill = new THREE.Mesh(meterFillGeo, meterFillMat);
        meterFill.position.set(-0.43, 0, 0.01);
        meterGroup.add(bg, meterFill);
        group.add(meterGroup);

        this.root.add(group);
        this.npcs.push({
          id: `lowell-civ-${npcIdx}`,
          blockId: block.id,
          group,
          headGroup,
          bodyGroup,
          eyeLeftMat,
          eyeRightMat,
          broomMesh,
          coneMesh,
          coneMat,
          meterGroup,
          meterFill,
          meterFillMat,
          pos: spot.pos.clone(),
          homePos: spot.pos.clone(),
          patrolDelta: spot.patrolDelta ? spot.patrolDelta.clone() : null,
          yaw: spot.yaw,
          baseYaw: spot.yaw,
          looksUpward: Boolean(spot.looksUpward),
          task: spot.task,
          state: 'entranced',
          detection: 0,
          visionRange,
          visionHalfAngle: 0.44,
          collapseTimer: 0,
          confusedLine: CONFUSED_LINES[npcIdx % CONFUSED_LINES.length],
          confusedActive: false,
          speechCooldown: 4 + (npcIdx % 5) * 1.4,
        });
        npcIdx++;
      }

      const kinds: ('can' | 'bottle' | 'rock')[] = ['can', 'bottle', 'rock'];
      for (const pSpot of block.distractionSpots) {
        const kind = kinds[propIdx % kinds.length];
        const mesh = new THREE.Mesh(propGeos[kind], propMats[kind]);
        mesh.position.copy(pSpot);
        mesh.castShadow = true;
        this.root.add(mesh);
        this.props.push({
          id: `lowell-dist-${propIdx}`,
          kind,
          mesh,
          pos: pSpot.clone(),
          vel: new THREE.Vector3(),
          held: false,
          inFlight: false,
          homePos: pSpot.clone(),
        });
        propIdx++;
      }
    }
  }

  public setForceLookTarget(target: THREE.Vector3 | null): void {
    this.forceLookTarget = target ? target.clone() : null;
  }

  public freeBlock(blockId: LowellBlockId): void {
    for (const npc of this.npcs) {
      if (npc.blockId !== blockId || npc.state === 'freed' || npc.state === 'collapsing') continue;
      npc.state = 'collapsing';
      npc.collapseTimer = 1.05;
      npc.detection = 0;
      npc.coneMesh.visible = false;
      npc.meterGroup.visible = false;
      npc.eyeLeftMat.color.setHex(0x1f2937);
      npc.eyeRightMat.color.setHex(0x1f2937);
      if (this.grabbingNpc === npc) {
        this.isGrabbed = false;
        this.grabProgress = 0;
        this.grabbingNpc = null;
      }
    }
    this.alertLevel = Math.max(0, this.alertLevel - 32);
  }

  public tryInteractOrBreakFree(playerPos: THREE.Vector3, aimDir: THREE.Vector3): 'break_free' | 'pickup' | 'throw' | 'none' {
    if (this.isGrabbed) {
      this.grabProgress = Math.min(1, this.grabProgress + 0.24);
      if (this.grabProgress >= 1) {
        this.isGrabbed = false;
        this.grabProgress = 0;
        this.grabGraceTimer = 2.4;
        if (this.grabbingNpc) {
          // Gently push back without hurting
          const away = this.grabbingNpc.pos.clone().sub(playerPos);
          away.y = 0;
          if (away.lengthSq() < 0.01) away.set(0, 0, 1);
          away.normalize();
          this.grabbingNpc.pos.addScaledVector(away, 2.8);
          this.grabbingNpc.state = 'suspicious';
          this.grabbingNpc.detection = 0.35;
          this.grabbingNpc = null;
        }
      }
      return 'break_free';
    }

    if (this.holdingProp) {
      this.throwHeldProp(playerPos, aimDir);
      return 'throw';
    }

    let closest: DistractionProp | null = null;
    let bestD = 3.2;
    for (const p of this.props) {
      if (p.inFlight || p.held) continue;
      const d = p.pos.distanceTo(playerPos);
      if (d < bestD) {
        bestD = d;
        closest = p;
      }
    }
    if (closest) {
      closest.held = true;
      closest.inFlight = false;
      this.holdingProp = closest;
      return 'pickup';
    }
    return 'none';
  }

  public throwHeldProp(playerPos: THREE.Vector3, aimDir: THREE.Vector3): boolean {
    if (!this.holdingProp) return false;
    const p = this.holdingProp;
    p.held = false;
    p.inFlight = true;
    p.pos.copy(playerPos).add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(aimDir, 0.9);
    p.vel.copy(aimDir).normalize().multiplyScalar(15.5);
    p.vel.y = Math.max(4.5, p.vel.y + 3.5);
    this.holdingProp = null;
    return true;
  }

  public checkPlayerAttackHitsCivilian(point: THREE.Vector3, radius: number): StealthNpcAgent | null {
    for (const npc of this.npcs) {
      const center = npc.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
      if (center.distanceTo(point) <= radius + 0.65) {
        return npc;
      }
    }
    return null;
  }

  public isCivilianBlockingLine(
    start: THREE.Vector3,
    end: THREE.Vector3,
    safetyRadius: number,
  ): boolean {
    const abx = end.x - start.x;
    const aby = end.y - start.y;
    const abz = end.z - start.z;
    const lenSq = abx * abx + aby * aby + abz * abz;
    if (lenSq < 1e-4) return false;
    const maxDistSq = (safetyRadius + 0.55) * (safetyRadius + 0.55);
    for (let i = 0; i < this.npcs.length; i++) {
      const p = this.npcs[i].pos;
      const cy = p.y + 1.0;
      const t = Math.max(
        0,
        Math.min(1, ((p.x - start.x) * abx + (cy - start.y) * aby + (p.z - start.z) * abz) / lenSq),
      );
      const dx = p.x - (start.x + abx * t);
      const dy = cy - (start.y + aby * t);
      const dz = p.z - (start.z + abz * t);
      if (dx * dx + dy * dy + dz * dz <= maxDistSq) return true;
    }
    return false;
  }

  public spawnSoundRipple(pos: THREE.Vector3, colorHex = 0xc084fc, maxRadius = 18): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(pos.x, Math.max(0.24, pos.y + 0.14), pos.z);
    this.root.add(mesh);
    this.soundRings.push({
      mesh,
      mat,
      elapsed: 0,
      duration: 0.85,
      maxRadius,
    });
  }

  private isUnderCover(pos: THREE.Vector3): boolean {
    for (const z of this.coverZones) {
      if (pos.x >= z.minX && pos.x <= z.maxX && pos.z >= z.minZ && pos.z <= z.maxZ && pos.y <= z.maxY) {
        return true;
      }
    }
    return false;
  }

  private hasLineOfSight(npc: StealthNpcAgent, playerPos: THREE.Vector3): boolean {
    // Upward rooftop/balcony watchers can't see through covered market canopy or bandstand roof
    if (npc.looksUpward && this.isUnderCover(playerPos)) return false;

    _tmpOrigin.set(npc.pos.x, npc.pos.y + 1.62, npc.pos.z);
    _tmpTarget.set(playerPos.x, playerPos.y + 1.15, playerPos.z);
    _tmpDir.copy(_tmpTarget).sub(_tmpOrigin);
    const dist = _tmpDir.length();
    if (dist < 0.4) return true;
    _tmpDir.divideScalar(dist);
    const hit = this.collisionWorld.raycastWorld(_tmpOrigin, _tmpDir, dist - 0.35);
    return !hit;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isCrouching: boolean,
    isCutscene: boolean,
    cameraPos: THREE.Vector3,
  ): StealthTickResult {
    this.masterClock += dt;
    if (this.grabGraceTimer > 0) this.grabGraceTimer = Math.max(0, this.grabGraceTimer - dt);
    if (this.distractionTimer > 0) {
      this.distractionTimer = Math.max(0, this.distractionTimer - dt);
      if (this.distractionTimer === 0) this.distractionPos = null;
    }
    if (this.activeSpeechTimer > 0) {
      this.activeSpeechTimer = Math.max(0, this.activeSpeechTimer - dt);
      if (this.activeSpeechTimer === 0) this.activeSpeechText = null;
    }

    // Update sound rings
    for (let i = this.soundRings.length - 1; i >= 0; i--) {
      const r = this.soundRings[i];
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      r.mesh.scale.setScalar(1 + t * r.maxRadius);
      r.mat.opacity = Math.max(0, 0.78 * (1 - t));
      if (t >= 1) {
        this.root.remove(r.mesh);
        r.mat.dispose();
        this.soundRings.splice(i, 1);
      }
    }

    // Update distraction props
    let nearDistractionLabel: string | null = null;
    for (const p of this.props) {
      if (p.held) {
        p.pos.set(playerPos.x + 0.5, playerPos.y + 1.25, playerPos.z + 0.25);
        p.mesh.position.copy(p.pos);
        continue;
      }
      if (p.inFlight) {
        p.vel.y -= 20 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 7;
        p.mesh.rotation.z += dt * 5;
        if (p.pos.y <= 0.22) {
          p.pos.y = 0.22;
          p.inFlight = false;
          p.vel.set(0, 0, 0);
          // Emit loud noise distraction!
          this.distractionPos = p.pos.clone();
          this.distractionTimer = 4.6;
          this.spawnSoundRipple(p.pos, 0xfbbf24, 22);
        }
        p.mesh.position.copy(p.pos);
      } else if (!this.holdingProp && p.pos.distanceTo(playerPos) < 3.0) {
        nearDistractionLabel = `Press E · Pick up ${p.kind}`;
      }
    }

    // Shared synchronized rhythm (sweep, head-bob, blink!)
    const syncSweep = Math.sin(this.masterClock * 2.8);
    const syncBlink = (this.masterClock % 3.6) > 3.44;
    const syncWalkT = (Math.sin(this.masterClock * 0.45) + 1) * 0.5;

    let spottedCount = 0;
    let passedEntrancedCount = 0;
    let anySpottedThisTick = false;

    for (const npc of this.npcs) {
      // Freed / collapsing civilians
      if (npc.state === 'collapsing') {
        npc.collapseTimer = Math.max(0, npc.collapseTimer - dt);
        npc.bodyGroup.rotation.x = THREE.MathUtils.lerp(npc.bodyGroup.rotation.x, 1.35, dt * 6);
        npc.bodyGroup.position.y = THREE.MathUtils.lerp(npc.bodyGroup.position.y, -0.35, dt * 6);
        if (npc.collapseTimer === 0) {
          npc.state = 'freed';
          npc.confusedActive = true;
        }
        continue;
      }
      if (npc.state === 'freed') {
        // Sit up confused & normal
        npc.bodyGroup.rotation.x = THREE.MathUtils.lerp(npc.bodyGroup.rotation.x, 0.22, dt * 3);
        npc.bodyGroup.position.y = THREE.MathUtils.lerp(npc.bodyGroup.position.y, -0.45, dt * 3);
        npc.headGroup.rotation.y = Math.sin(this.masterClock * 1.1 + npc.homePos.x) * 0.48;
        npc.speechCooldown -= dt;
        if (npc.speechCooldown <= 0 && npc.pos.distanceTo(playerPos) < 11.5) {
          this.activeSpeechText = npc.confusedLine;
          this.activeSpeechTimer = 3.2;
          npc.speechCooldown = 9.0;
        }
        continue;
      }

      // Synchronized blink on purple glowing eyes
      npc.eyeLeftMat.color.setHex(syncBlink ? 0x1e1b4b : 0xc084fc);
      npc.eyeRightMat.color.setHex(syncBlink ? 0x1e1b4b : 0xc084fc);

      if (npc.pos.distanceTo(playerPos) < 10.5) {
        passedEntrancedCount++;
      }

      // Force synchronized stare during cutscene moments
      if (this.forceLookTarget) {
        const lookYaw = Math.atan2(
          this.forceLookTarget.x - npc.pos.x,
          this.forceLookTarget.z - npc.pos.z,
        );
        npc.yaw = lookYaw;
        npc.group.rotation.y = lookYaw;
        npc.headGroup.rotation.set(0, 0, 0);
        if (npc.broomMesh) npc.broomMesh.rotation.z = 0;
        continue;
      }

      // Distraction override: everyone nearby turns together toward noise
      if (this.distractionPos && npc.pos.distanceTo(this.distractionPos) < 26 && npc.state !== 'grabbing') {
        const targetYaw = Math.atan2(
          this.distractionPos.x - npc.pos.x,
          this.distractionPos.z - npc.pos.z,
        );
        npc.yaw = THREE.MathUtils.lerp(npc.yaw, targetYaw, dt * 7);
        npc.detection = Math.max(0, npc.detection - dt * 0.4);
      } else {
        // Vision check against player (skip in cutscenes)
        let seesPlayer = false;
        if (!isCutscene) {
          _tmpDir.copy(playerPos).sub(npc.pos);
          const dist = _tmpDir.length();
          const effectiveRange = isCrouching ? npc.visionRange * 0.72 : npc.visionRange;
          if (dist < effectiveRange) {
            const horizDist = Math.hypot(_tmpDir.x, _tmpDir.z);
            const angleToPlayer = Math.atan2(_tmpDir.x, _tmpDir.z);
            let angleDiff = angleToPlayer - npc.yaw;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

            const dyCheck = npc.looksUpward ? playerPos.y >= npc.pos.y - 4.0 : Math.abs(playerPos.y - npc.pos.y) < 4.8;
            if (Math.abs(angleDiff) <= npc.visionHalfAngle && horizDist <= effectiveRange && dyCheck) {
              seesPlayer = this.hasLineOfSight(npc, playerPos);
            }
          }
        }

        if (seesPlayer) {
          const fillRate = isCrouching ? 0.65 : 1.05;
          npc.detection = Math.min(1, npc.detection + dt * fillRate);
          npc.state = npc.detection >= 1 ? 'alerted' : 'suspicious';
          if (npc.detection >= 1) {
            anySpottedThisTick = true;
            spottedCount++;
            this.alertLevel = Math.min(100, this.alertLevel + dt * 16.5);
            // Nearby entranced civilians turn and converge in unison!
            for (const other of this.npcs) {
              if (
                other.id !== npc.id &&
                other.blockId === npc.blockId &&
                (other.state === 'entranced' || other.state === 'suspicious') &&
                other.pos.distanceTo(npc.pos) < 24
              ) {
                other.state = 'alerted';
                other.detection = Math.max(other.detection, 0.85);
              }
            }
          }
        } else {
          npc.detection = Math.max(0, npc.detection - dt * 0.35);
          if (npc.detection <= 0.05 && npc.state !== 'alerted' && npc.state !== 'grabbing') {
            npc.state = 'entranced';
          }
        }
      }

      // Movement & task animation
      if (npc.state === 'alerted' && !npc.looksUpward && !isCutscene) {
        const toPlayer = _tmpDir.copy(playerPos).sub(npc.pos);
        toPlayer.y = 0;
        const d = toPlayer.length();
        npc.yaw = Math.atan2(toPlayer.x, toPlayer.z);
        if (d > 1.45 && d < 28) {
          toPlayer.divideScalar(d);
          npc.pos.addScaledVector(toPlayer, 3.8 * dt);
        } else if (d <= 1.65 && !this.isGrabbed && this.grabGraceTimer <= 0) {
          this.isGrabbed = true;
          this.grabProgress = 0;
          this.grabbingNpc = npc;
          npc.state = 'grabbing';
          this.alertLevel = Math.min(100, this.alertLevel + 14);
        } else if (d >= 28) {
          npc.state = 'entranced';
          npc.detection = 0;
        }
        spottedCount++;
      } else if (npc.state === 'entranced') {
        if (npc.task === 'walk' && npc.patrolDelta) {
          const targetX = npc.homePos.x + npc.patrolDelta.x * syncWalkT;
          const targetZ = npc.homePos.z + npc.patrolDelta.z * syncWalkT;
          const dx = targetX - npc.pos.x;
          const dz = targetZ - npc.pos.z;
          if (Math.hypot(dx, dz) > 0.05) {
            npc.yaw = Math.atan2(dx, dz);
          }
          npc.pos.x = targetX;
          npc.pos.z = targetZ;
        } else {
          npc.yaw = npc.baseYaw + Math.sin(this.masterClock * 0.65) * 0.36;
        }
      }

      if (npc.broomMesh) {
        npc.broomMesh.rotation.z = syncSweep * 0.38;
      }

      npc.group.position.copy(npc.pos);
      npc.group.rotation.y = npc.yaw;

      // Update vision cone color/intensity
      if (npc.state === 'alerted' || npc.state === 'grabbing') {
        npc.coneMat.color.setHex(0xef4444);
        npc.coneMat.opacity = 0.38;
      } else if (npc.detection > 0.08) {
        npc.coneMat.color.setHex(0xf472b6);
        npc.coneMat.opacity = 0.3;
      } else {
        npc.coneMat.color.setHex(0xa855f7);
        npc.coneMat.opacity = npc.looksUpward ? 0.18 : 0.24;
      }

      // Billboard detection meter above head
      if (npc.detection > 0.03) {
        npc.meterGroup.visible = true;
        npc.meterGroup.lookAt(cameraPos);
        npc.meterFill.scale.x = Math.max(0.02, npc.detection);
        npc.meterFillMat.color.setHex(npc.detection > 0.72 ? 0xef4444 : 0xc084fc);
      } else {
        npc.meterGroup.visible = false;
      }
    }

    if (!anySpottedThisTick && !this.isGrabbed) {
      this.alertLevel = Math.max(0, this.alertLevel - 2.6 * dt);
    }

    return {
      alertLevel: Math.round(this.alertLevel),
      spottedCount,
      isGrabbed: this.isGrabbed,
      grabProgress: this.grabProgress,
      overwhelmed: this.alertLevel >= 100,
      nearDistractionLabel,
      holdingDistractionLabel: this.holdingProp ? `Click / E · Throw ${this.holdingProp.kind}` : null,
      freedSpeechBubble: this.activeSpeechText,
      passedEntrancedCount,
    };
  }

  public clear(): void {
    for (const n of this.npcs) {
      this.root.remove(n.group);
      n.eyeLeftMat.dispose();
      n.eyeRightMat.dispose();
      n.coneMat.dispose();
      n.meterFillMat.dispose();
    }
    this.npcs.length = 0;
    for (const p of this.props) this.root.remove(p.mesh);
    this.props.length = 0;
    for (const r of this.soundRings) {
      this.root.remove(r.mesh);
      r.mat.dispose();
    }
    this.soundRings.length = 0;
    this.holdingProp = null;
    this.isGrabbed = false;
    this.grabProgress = 0;
    this.grabbingNpc = null;
    this.alertLevel = 0;
    this.distractionPos = null;
    this.distractionTimer = 0;
  }

  public dispose(): void {
    this.clear();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.root.parent?.remove(this.root);
  }
}
