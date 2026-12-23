import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';

export interface BlinkScarCallbacks {
  onFirstScarTutorial?: () => void;
  onEmilyEmerge?: (pos: THREE.Vector3, isFirstEver: boolean) => void;
  onEmilyStrikePlayer?: (damage: number, knockbackVel: THREE.Vector3, dodged: boolean) => void;
  onPerfectCounter?: (emilyPos: THREE.Vector3, isFirstCounter: boolean) => void;
  onEmilyBlinkAway?: (pos: THREE.Vector3) => void;
  onSpawnParticles?: (pos: THREE.Vector3, colorHex: number, count: number) => void;
}

interface ActiveScar {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  crackMesh: THREE.Mesh;
  isReal: boolean;
  localOffset: THREE.Vector3;
  worldPos: THREE.Vector3;
  age: number;
  duration: number;
  flashPlayed: boolean;
}

export type BlinkScarPhase =
  | 'idle'
  | 'warning'
  | 'emerged'
  | 'countered'
  | 'fading';

export const BLINK_SCAR_WARNING_SEC = 0.6;
export const BLINK_SCAR_COUNTER_WINDOW_SEC = 0.5;
export const BLINK_SCAR_EMERGED_ATTACK_SEC = 0.58;
export const BLINK_SCAR_COUNTER_RADIUS = 4.6;

/**
 * Reusable Blink Scar ambush system shared by Mission 4 Part A ("BLINKSTORM")
 * and Mission 4 Part B. Spawns glowing teal dimensional tears (real + decoys),
 * plays a rising Web Audio cue during the 0.6s warning window, checks ground dash
 * or flight boost dodges, and handles the 0.5s Perfect Counter slow-mo window.
 */
export class BlinkScarSystem {
  public readonly root = new THREE.Group();

  private readonly sound: SoundEffects;
  private readonly callbacks: BlinkScarCallbacks;
  private readonly scars: ActiveScar[] = [];
  private readonly burstRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; age: number; maxAge: number }[] = [];

  private phase: BlinkScarPhase = 'idle';
  private phaseTimer = 0;
  private emergedAge = 0;
  private strikeDelivered = false;
  private tutorialShown = false;
  private tutorialPauseTimer = 0;
  private firstCounterDone = false;
  private slowMoTimer = 0;
  private dodgedDuringWarning = false;
  private ambushAnchor = new THREE.Vector3();
  private realScarPos = new THREE.Vector3();
  private counterKnockDir = new THREE.Vector3(0, 0, -1);

  private readonly riftGeo: THREE.BufferGeometry;
  private readonly auraGeo: THREE.BufferGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly sparkGeo: THREE.OctahedronGeometry;
  private audioCtx: AudioContext | null = null;

  constructor(sound: SoundEffects, callbacks: BlinkScarCallbacks = {}) {
    this.sound = sound;
    this.callbacks = callbacks;

    // Jagged vertical rift silhouette for the real/decoy blink scars
    const crackShape = new THREE.Shape();
    crackShape.moveTo(0, 1.35);
    crackShape.lineTo(0.14, 0.72);
    crackShape.lineTo(0.05, 0.34);
    crackShape.lineTo(0.22, -0.04);
    crackShape.lineTo(0.06, -0.45);
    crackShape.lineTo(0.16, -0.92);
    crackShape.lineTo(0, -1.32);
    crackShape.lineTo(-0.15, -0.82);
    crackShape.lineTo(-0.06, -0.32);
    crackShape.lineTo(-0.24, 0.08);
    crackShape.lineTo(-0.07, 0.48);
    crackShape.lineTo(-0.14, 0.88);
    crackShape.closePath();

    this.riftGeo = new THREE.ShapeGeometry(crackShape);
    this.auraGeo = new THREE.ShapeGeometry(crackShape);
    this.auraGeo.scale(2.15, 1.24, 1);
    this.ringGeo = new THREE.RingGeometry(0.62, 0.78, 28);
    this.sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  }

  public isActive(): boolean {
    return this.phase !== 'idle';
  }

  public getPhase(): BlinkScarPhase {
    return this.phase;
  }

  public isSlowMoActive(): boolean {
    return this.slowMoTimer > 0;
  }

  public getTimeScale(): number {
    return this.slowMoTimer > 0 ? 0.28 : 1.0;
  }

  public isTutorialPaused(): boolean {
    return this.tutorialPauseTimer > 0;
  }

  public hasTutorialBeenShown(): boolean {
    return this.tutorialShown;
  }

  public dismissTutorial(): void {
    this.tutorialPauseTimer = 0;
  }

  public getRealScarPosition(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.realScarPos);
  }

  public canCounterNow(): boolean {
    return (
      (this.phase === 'emerged' && this.emergedAge <= BLINK_SCAR_COUNTER_WINDOW_SEC) ||
      (this.phase === 'warning' && this.phaseTimer >= BLINK_SCAR_WARNING_SEC - 0.1)
    );
  }

  private playRisingTearCue(): void {
    if (this.sound.isMuted()) return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtor();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      const now = this.audioCtx.currentTime;
      const master = this.audioCtx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.11, now + 0.35);
      master.gain.exponentialRampToValueAtTime(0.001, now + BLINK_SCAR_WARNING_SEC + 0.08);
      master.connect(this.audioCtx.destination);

      const osc1 = this.audioCtx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(210, now);
      osc1.frequency.exponentialRampToValueAtTime(1180, now + BLINK_SCAR_WARNING_SEC);

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + BLINK_SCAR_WARNING_SEC);
      filter.Q.value = 3.2;

      const osc2 = this.audioCtx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(420, now);
      osc2.frequency.exponentialRampToValueAtTime(1680, now + BLINK_SCAR_WARNING_SEC);

      const gain2 = this.audioCtx.createGain();
      gain2.gain.value = 0.45;

      osc1.connect(filter);
      filter.connect(master);
      osc2.connect(gain2);
      gain2.connect(master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + BLINK_SCAR_WARNING_SEC + 0.1);
      osc2.stop(now + BLINK_SCAR_WARNING_SEC + 0.1);
    } catch {
      this.sound.playEmilyTeleport();
    }
  }

  private spawnFlashBurst(pos: THREE.Vector3, colorHex = 0x5eead4, scale = 1.0): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(0.55 * scale);
    this.root.add(mesh);
    this.burstRings.push({ mesh, mat, age: 0, maxAge: 0.34 });
  }

  /**
   * Spawns a Blink Scar ambush around `playerPos`. If `decoyCount > 0`, also
   * opens 1-2 dimmer decoy tears simultaneously; only the brightest scar is real.
   */
  public spawnAmbush(
    playerPos: THREE.Vector3,
    playerForward: THREE.Vector3,
    decoyCount = 0,
    anchorTrainOffsetZ = 0,
    trainCenterZ?: number,
    roofY?: number,
  ): boolean {
    if (this.phase !== 'idle') return false;
    this.clearScars();

    this.phase = 'warning';
    this.phaseTimer = 0;
    this.emergedAge = 0;
    this.strikeDelivered = false;
    this.dodgedDuringWarning = false;

    const baseAngle = Math.atan2(playerForward.x, playerForward.z);
    const total = 1 + Math.max(0, Math.min(2, decoyCount));
    const realIndex = Math.floor(Math.random() * total);

    const candidateAngles = [
      baseAngle + 0.15,
      baseAngle + Math.PI * 0.65,
      baseAngle - Math.PI * 0.65,
    ];
    for (let i = 0; i < candidateAngles.length; i++) {
      candidateAngles[i] += (Math.random() - 0.5) * 0.32;
    }

    for (let i = 0; i < total; i++) {
      const isReal = i === realIndex;
      const dist = isReal ? 2.55 : 2.95 + Math.random() * 0.85;
      const ang = candidateAngles[i % candidateAngles.length];
      const offsetX = Math.sin(ang) * dist;
      const offsetZ = Math.cos(ang) * dist;
      const yBase = roofY !== undefined ? roofY + 1.15 : playerPos.y + 1.15;

      const worldPos = new THREE.Vector3(
        playerPos.x + offsetX,
        yBase,
        playerPos.z + offsetZ,
      );
      if (trainCenterZ !== undefined) {
        worldPos.x = THREE.MathUtils.clamp(worldPos.x, -1.9, 1.9);
      }

      const group = new THREE.Group();
      group.position.copy(worldPos);

      const coreMat = new THREE.MeshBasicMaterial({
        color: isReal ? 0xdffef9 : 0x2dd4bf,
        transparent: true,
        opacity: isReal ? 0.96 : 0.44,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const auraMat = new THREE.MeshBasicMaterial({
        color: isReal ? 0x14b8a6 : 0x0f766e,
        transparent: true,
        opacity: isReal ? 0.68 : 0.25,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: isReal ? 0x5eead4 : 0x0d9488,
        transparent: true,
        opacity: isReal ? 0.88 : 0.32,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const crackMesh = new THREE.Mesh(this.riftGeo, coreMat);
      const auraMesh = new THREE.Mesh(this.auraGeo, auraMat);
      auraMesh.position.z = -0.02;
      const ringMesh = new THREE.Mesh(this.ringGeo, ringMat);
      ringMesh.scale.setScalar(isReal ? 1.75 : 1.3);

      group.add(auraMesh, crackMesh, ringMesh);

      if (isReal) {
        const sparkMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        for (let s = 0; s < 4; s++) {
          const sp = new THREE.Mesh(this.sparkGeo, sparkMat);
          sp.position.set(
            (s % 2 === 0 ? 1 : -1) * 0.48,
            -0.65 + s * 0.42,
            0.04,
          );
          group.add(sp);
        }
        this.realScarPos.copy(worldPos);
        this.ambushAnchor.copy(worldPos).add(new THREE.Vector3(0, 0, anchorTrainOffsetZ));
      }

      this.root.add(group);
      this.scars.push({
        group,
        coreMat,
        auraMat,
        ringMat,
        ringMesh,
        crackMesh,
        isReal,
        localOffset: new THREE.Vector3(offsetX, 0, offsetZ),
        worldPos,
        age: 0,
        duration: BLINK_SCAR_WARNING_SEC,
        flashPlayed: false,
      });
    }

    this.playRisingTearCue();

    if (!this.tutorialShown) {
      this.tutorialShown = true;
      this.tutorialPauseTimer = 3.6;
      this.callbacks.onFirstScarTutorial?.();
    }

    return true;
  }

  /**
   * Attempts a Perfect Counter melee hit when the player punches near Emily's
   * real blink scar right as she arrives (0.5s window).
   */
  public checkPlayerMeleeHit(hitPos: THREE.Vector3, radius = 3.5): boolean {
    if (!this.canCounterNow()) return false;
    const dist = hitPos.distanceTo(this.realScarPos);
    if (dist > Math.max(radius, BLINK_SCAR_COUNTER_RADIUS)) return false;

    this.phase = 'countered';
    this.phaseTimer = 0;
    this.strikeDelivered = true;
    this.slowMoTimer = 0.24;

    const isFirst = !this.firstCounterDone;
    this.firstCounterDone = true;

    this.counterKnockDir
      .copy(this.realScarPos)
      .sub(hitPos)
      .setY(0);
    if (this.counterKnockDir.lengthSq() < 0.001) {
      this.counterKnockDir.set(0, 0, -1);
    } else {
      this.counterKnockDir.normalize();
    }

    this.sound.playTimeFreezeSnap();
    this.sound.playMeleeHit();
    this.spawnFlashBurst(this.realScarPos, 0xffffff, 2.2);
    this.callbacks.onSpawnParticles?.(this.realScarPos, 0x5eead4, 22);
    this.callbacks.onPerfectCounter?.(this.realScarPos.clone(), isFirst);
    return true;
  }

  public update(
    rawDt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    isPlayerDodging: boolean,
    trainDeltaZ = 0,
    emilyGroup?: THREE.Group,
  ): void {
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    }

    // Update expanding teal blink burst rings even when idle
    for (let i = this.burstRings.length - 1; i >= 0; i--) {
      const b = this.burstRings[i];
      b.age += rawDt;
      const t = b.age / b.maxAge;
      if (t >= 1) {
        this.root.remove(b.mesh);
        b.mat.dispose();
        this.burstRings.splice(i, 1);
      } else {
        b.mesh.lookAt(cameraPos);
        b.mesh.scale.setScalar(0.55 + t * 3.8);
        b.mat.opacity = (1 - t) * 0.92;
      }
    }

    if (this.tutorialPauseTimer > 0) {
      this.tutorialPauseTimer = Math.max(0, this.tutorialPauseTimer - rawDt);
      for (const scar of this.scars) {
        scar.group.lookAt(cameraPos);
        scar.group.position.z += trainDeltaZ;
        scar.worldPos.copy(scar.group.position);
        if (scar.isReal) this.realScarPos.copy(scar.worldPos);
      }
      return;
    }

    const dt = rawDt * this.getTimeScale();
    if (this.phase === 'idle') return;

    // Carry scars along with the speeding train
    for (const scar of this.scars) {
      scar.age += dt;
      scar.group.position.z += trainDeltaZ;
      scar.worldPos.copy(scar.group.position);
      scar.group.lookAt(cameraPos);
      if (scar.isReal) {
        this.realScarPos.copy(scar.worldPos);
      }
    }

    this.phaseTimer += dt;

    if (this.phase === 'warning') {
      if (isPlayerDodging) {
        this.dodgedDuringWarning = true;
      }
      const p = Math.min(1, this.phaseTimer / BLINK_SCAR_WARNING_SEC);
      for (const scar of this.scars) {
        const stretch = 0.25 + p * (scar.isReal ? 1.15 : 0.95);
        scar.crackMesh.scale.set(0.55 + p * 0.65, stretch, 1);
        const shrink = THREE.MathUtils.lerp(scar.isReal ? 1.9 : 1.45, 0.35, p);
        scar.ringMesh.scale.setScalar(shrink);
        scar.ringMat.opacity = (scar.isReal ? 0.92 : 0.34) * (0.4 + p * 0.6);
        scar.coreMat.opacity = (scar.isReal ? 0.98 : 0.42) * (0.55 + p * 0.45);
        scar.auraMat.opacity = (scar.isReal ? 0.72 : 0.22) * (0.4 + p * 0.6);
      }

      if (this.phaseTimer >= BLINK_SCAR_WARNING_SEC) {
        this.phase = 'emerged';
        this.phaseTimer = 0;
        this.emergedAge = 0;
        this.sound.playEmilyTeleport();
        this.spawnFlashBurst(this.realScarPos, 0x5eead4, 1.45);
        this.callbacks.onSpawnParticles?.(this.realScarPos, 0x14b8a6, 16);
        this.callbacks.onEmilyEmerge?.(this.realScarPos.clone(), !this.firstCounterDone);

        if (emilyGroup) {
          emilyGroup.visible = true;
          emilyGroup.position.set(
            this.realScarPos.x,
            this.realScarPos.y - 1.08,
            this.realScarPos.z,
          );
          emilyGroup.lookAt(playerPos.x, emilyGroup.position.y, playerPos.z);
        }

        // Hide decoys right as Emily arrives through the real tear
        for (const scar of this.scars) {
          if (!scar.isReal) {
            scar.group.visible = false;
          }
        }
      }
      return;
    }

    if (this.phase === 'emerged') {
      this.emergedAge += rawDt; // real-time window for fair Perfect Counter timing
      if (isPlayerDodging) {
        this.dodgedDuringWarning = true;
      }

      if (emilyGroup) {
        emilyGroup.visible = true;
        emilyGroup.position.z += trainDeltaZ;
        // Quick kick/punch lunge toward the player
        const lungeT = Math.min(1, this.phaseTimer / 0.28);
        emilyGroup.position.x = THREE.MathUtils.lerp(
          this.realScarPos.x,
          playerPos.x,
          lungeT * 0.52,
        );
        emilyGroup.position.z = THREE.MathUtils.lerp(
          emilyGroup.position.z,
          playerPos.z,
          lungeT * 0.35,
        );
        emilyGroup.lookAt(playerPos.x, emilyGroup.position.y, playerPos.z);
      }

      if (!this.strikeDelivered && this.phaseTimer >= 0.28) {
        this.strikeDelivered = true;
        const dist = playerPos.distanceTo(
          new THREE.Vector3(this.realScarPos.x, playerPos.y, this.realScarPos.z),
        );
        if (dist <= 4.4) {
          const kb = new THREE.Vector3()
            .subVectors(playerPos, this.realScarPos)
            .setY(0.35)
            .normalize()
            .multiplyScalar(this.dodgedDuringWarning ? 0 : 12.5);
          this.callbacks.onEmilyStrikePlayer?.(
            this.dodgedDuringWarning ? 0 : 14,
            kb,
            this.dodgedDuringWarning,
          );
          if (this.dodgedDuringWarning) {
            this.spawnFlashBurst(playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x38bdf8, 1.1);
          }
        }
      }

      if (this.phaseTimer >= BLINK_SCAR_EMERGED_ATTACK_SEC) {
        this.phase = 'fading';
        this.phaseTimer = 0;
        this.sound.playEmilyTeleport();
        this.spawnFlashBurst(this.realScarPos, 0x14b8a6, 1.25);
        this.callbacks.onEmilyBlinkAway?.(this.realScarPos.clone());
      }
      return;
    }

    if (this.phase === 'countered') {
      if (emilyGroup) {
        emilyGroup.visible = true;
        emilyGroup.position.z += trainDeltaZ;
        emilyGroup.position.addScaledVector(this.counterKnockDir, 10.5 * rawDt);
        emilyGroup.position.y += 1.6 * rawDt * (1 - this.phaseTimer * 2.2);
      }
      if (this.phaseTimer >= 0.42) {
        this.phase = 'fading';
        this.phaseTimer = 0;
        this.sound.playEmilyTeleport();
        if (emilyGroup) {
          this.spawnFlashBurst(emilyGroup.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x5eead4, 1.35);
        }
        this.callbacks.onEmilyBlinkAway?.(this.realScarPos.clone());
      }
      return;
    }

    if (this.phase === 'fading') {
      const fade = Math.max(0, 1 - this.phaseTimer / 0.22);
      for (const scar of this.scars) {
        scar.coreMat.opacity = fade * 0.9;
        scar.auraMat.opacity = fade * 0.6;
        scar.ringMat.opacity = fade * 0.7;
      }
      if (this.phaseTimer >= 0.22) {
        this.clearScars();
        this.phase = 'idle';
        this.phaseTimer = 0;
      }
    }
  }

  public clear(): void {
    this.clearScars();
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.emergedAge = 0;
    this.tutorialPauseTimer = 0;
    this.slowMoTimer = 0;
  }

  private clearScars(): void {
    for (const scar of this.scars) {
      this.root.remove(scar.group);
      scar.coreMat.dispose();
      scar.auraMat.dispose();
      scar.ringMat.dispose();
    }
    this.scars.length = 0;
  }

  public dispose(): void {
    this.clear();
    for (const b of this.burstRings) {
      this.root.remove(b.mesh);
      b.mat.dispose();
    }
    this.burstRings.length = 0;
    this.riftGeo.dispose();
    this.auraGeo.dispose();
    this.ringGeo.dispose();
    this.sparkGeo.dispose();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.root.parent?.remove(this.root);
  }
}
