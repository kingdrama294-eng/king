import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { SoundEffects } from '../audio/SoundEffects';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { SungazeActiveForm, SungazeTelemetry } from '../types';
import { moveUnlocks } from './CombatEvents';

export type SungazeTargetKind =
  | 'keypad_lock'
  | 'cable'
  | 'fuse'
  | 'thin_cover'
  | 'metal_surface';

export interface SungazeTarget {
  id: string;
  kind: SungazeTargetKind;
  position: THREE.Vector3;
  radius: number;
  triggered: boolean;
  /** Optional health for thin cover / sustained melt targets */
  health?: number;
  maxHealth?: number;
  onTrigger?: (form: 'pinpoint' | 'sunbeam' | 'daybreak') => void;
  onHeat?: (heatDt: number, form: 'pinpoint' | 'sunbeam' | 'daybreak') => void;
}

export interface SungazeCivilianCheck {
  position: THREE.Vector3;
  radius?: number;
}

export interface SungazeWeakPointHint {
  id: string;
  position: THREE.Vector3;
}

export interface SungazeHitContext {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  endPoint: THREE.Vector3;
  distance: number;
  form: 'pinpoint' | 'sunbeam' | 'daybreak';
  dt: number;
  snappedWeakPointId: string | null;
}

export interface SungazeCallbacks {
  getEyeOrigins: (outLeft: THREE.Vector3, outRight: THREE.Vector3) => void;
  getAimRay: (outOrigin: THREE.Vector3, outDir: THREE.Vector3) => void;
  isFlying: () => boolean;
  isOutdoorsForDaybreak: () => boolean;
  getDaybreakBlockedReason: () => string | null;
  isBurnoutActive: () => boolean;
  isFlareTimeActive: () => boolean;
  isHeatSightActive: () => boolean;
  getGroundYAt: (x: number, z: number) => number;
  getWeakPointHints: (out: SungazeWeakPointHint[]) => void;
  isCivilianBlockingLine: (
    start: THREE.Vector3,
    end: THREE.Vector3,
    safetyRadius: number,
  ) => boolean;
  onBeamHitEnemies: (ctx: SungazeHitContext) => boolean;
  onSparkTargetHit?: (point: THREE.Vector3, radius: number) => boolean;
  onTriggerDaybreakCinematics?: (
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    slowMoSec: number,
    slowMoScale: number,
  ) => void;
  onShakeCamera?: (amount: number) => void;
}

interface PooledBeamSlot {
  active: boolean;
  timer: number;
  maxDuration: number;
  isFlareLinger: boolean;
  coreMesh: THREE.Mesh;
  glowMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
}

interface PooledScorchSlot {
  active: boolean;
  timer: number;
  maxDuration: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  glowMesh: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
}

interface PooledSteamSlot {
  active: boolean;
  timer: number;
  maxDuration: number;
  vel: THREE.Vector3;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
}

interface PooledShockwaveSlot {
  active: boolean;
  timer: number;
  maxDuration: number;
  maxRadius: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

const _UP = new THREE.Vector3(0, 1, 0);
const _leftEye = new THREE.Vector3();
const _rightEye = new THREE.Vector3();
const _midEye = new THREE.Vector3();
const _aimOrigin = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _endPt = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _segVec = new THREE.Vector3();
const _segMid = new THREE.Vector3();
const _segQuat = new THREE.Quaternion();
const _tmpPt = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,250,225,1)');
  g.addColorStop(0.28, 'rgba(255,170,60,0.92)');
  g.addColorStop(0.65, 'rgba(255,95,20,0.38)');
  g.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSteamTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(241,245,249,0.75)');
  g.addColorStop(0.55, 'rgba(203,213,225,0.38)');
  g.addColorStop(1, 'rgba(148,163,184,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createScorchTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(8,6,6,0.95)');
  g.addColorStop(0.55, 'rgba(24,14,10,0.72)');
  g.addColorStop(1, 'rgba(24,14,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * PHONIX Starting-Kit Power: SUNGAZE (eye beams).
 * - Zero new real-time lights (additive sprites & glowing materials only).
 * - Fully pooled beam segments, Flare Time hanging beams, scorch marks, smoke/steam,
 *   and Daybreak shockwave rings.
 * - Zero per-frame heap allocations in update().
 */
export class SungazeSystem {
  public readonly root = new THREE.Group();

  // Heat & cooldown state (independent from Ember gauge)
  private heat = 0;
  private coolDelayTimer = 0;
  private overheated = false;
  private overheatTimer = 0;
  private daybreakCooldownTimer = 0;
  private pinpointCooldownTimer = 0;
  private beamCutOffTimer = 0;
  private daybreakBlockedMsgTimer = 0;
  private daybreakBlockedReason: string | null = null;

  // Input / charge state
  private keyHeld = false;
  private holdSec = 0;
  private activeForm: SungazeActiveForm = 'none';
  private daybreakFlashTimer = 0;
  private sunbeamScorchTimer = 0;
  private steamSpawnTimer = 0;
  private daybreakSlowMoTimer = 0;
  private sunbeamLoopPlaying = false;
  private chargeHumPlaying = false;

  // Upgrade multipliers (synced from StorySave)
  private heatCapacityMult = 1.0;
  private thinAirHeatCapMult = 1.0;
  private daybreakLocked = false;
  private heatRecoveryMult = 1.0;
  private daybreakCooldownMult = 1.0;

  // Dev menu toggles
  public infiniteHeat = false;
  public showDebugValues = false;

  // Interactive world targets (keypads, cables, fuses, thin cover, metal surfaces)
  private readonly targets = new Map<string, SungazeTarget>();
  private readonly weakPointScratch: SungazeWeakPointHint[] = [];

  // Pooled GPU resources
  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly scorchGeo: THREE.PlaneGeometry;
  private readonly shockwaveGeo: THREE.RingGeometry;
  private readonly glowTex: THREE.CanvasTexture;
  private readonly steamTex: THREE.CanvasTexture;
  private readonly scorchTex: THREE.CanvasTexture;

  private readonly activeBeams: PooledBeamSlot[] = []; // [0]=left eye, [1]=right eye (live Sunbeam)
  private readonly beamPool: PooledBeamSlot[] = []; // Pinpoint, Daybreak, Flare Time hanging lines
  private readonly scorchPool: PooledScorchSlot[] = [];
  private readonly steamPool: PooledSteamSlot[] = [];
  private readonly shockwavePool: PooledShockwaveSlot[] = [];
  private readonly impactGlowSprite: THREE.Sprite;
  private readonly impactGlowMat: THREE.SpriteMaterial;
  private readonly shimmerLeftSprite: THREE.Sprite;
  private readonly shimmerRightSprite: THREE.Sprite;
  private readonly shimmerMat: THREE.SpriteMaterial;

  // Eye state snapshot for PlayerCharacter
  public eyeState: 'normal' | 'charging' | 'firing' | 'daybreak_flash' | 'overheat' = 'normal';
  public eyeIntensity = 0;

  // Scratch telemetry object updated in place
  private readonly telemetryCache: SungazeTelemetry = {
    heat: 0,
    maxHeat: BALANCE.sungaze.maxHeat,
    baseMaxHeat: BALANCE.sungaze.maxHeat,
    burnoutShrunk: false,
    overheated: false,
    overheatRemainingSec: 0,
    daybreakCooldownSec: 0,
    daybreakMaxCooldownSec: BALANCE.sungaze.daybreakCooldownSec,
    daybreakChargeProgress: 0,
    sunbeamChargeProgress: 0,
    activeForm: 'none',
    beamCutOffActive: false,
    daybreakBlockedReason: null,
    infiniteHeat: false,
    showDebugValues: false,
    unlockedPinpoint: true,
    unlockedSunbeam: true,
    unlockedDaybreak: true,
  };

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
    private readonly callbacks: SungazeCallbacks,
  ) {
    this.root.name = 'SungazeSystemRoot';
    scene.add(this.root);

    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    this.scorchGeo = new THREE.PlaneGeometry(1, 1);
    this.scorchGeo.rotateX(-Math.PI * 0.5);
    this.shockwaveGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    this.shockwaveGeo.rotateX(-Math.PI * 0.5);

    this.glowTex = createSoftGlowTexture();
    this.steamTex = createSteamTexture();
    this.scorchTex = createScorchTexture();

    // 2 live Sunbeam slots (left eye + right eye)
    for (let i = 0; i < 2; i++) {
      this.activeBeams.push(this.createBeamSlot());
    }
    // 14 pooled beam slots (Pinpoint flashes, Daybreak wide beams, Flare Time hanging beams)
    for (let i = 0; i < 14; i++) {
      this.beamPool.push(this.createBeamSlot());
    }
    // 24 pooled scorch decals with cooling orange emissive glow
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.scorchTex,
        color: 0x0a0706,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.scorchGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.root.add(mesh);

      const glowMat = new THREE.MeshBasicMaterial({
        map: this.glowTex,
        color: 0xff6a1a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(this.scorchGeo, glowMat);
      glowMesh.visible = false;
      glowMesh.renderOrder = 3;
      this.root.add(glowMesh);

      this.scorchPool.push({
        active: false,
        timer: 0,
        maxDuration: 10,
        mesh,
        mat,
        glowMesh,
        glowMat,
      });
    }
    // 20 pooled eye steam / rising smoke sprites
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.steamTex,
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);
      this.steamPool.push({
        active: false,
        timer: 0,
        maxDuration: 1.0,
        vel: new THREE.Vector3(),
        sprite,
        mat,
      });
    }
    // 3 pooled shockwave rings (Daybreak cloud shockwave)
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.shockwavePool.push({
        active: false,
        timer: 0,
        maxDuration: 0.95,
        maxRadius: 34,
        mesh,
        mat,
      });
    }

    // Impact glow hotspot sprite (no real-time light!)
    this.impactGlowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffb347,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.impactGlowSprite = new THREE.Sprite(this.impactGlowMat);
    this.impactGlowSprite.visible = false;
    this.root.add(this.impactGlowSprite);

    // Eye charge shimmer sprites (additive glow, zero lights)
    this.shimmerMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffd27d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shimmerLeftSprite = new THREE.Sprite(this.shimmerMat);
    this.shimmerRightSprite = new THREE.Sprite(this.shimmerMat);
    this.shimmerLeftSprite.visible = false;
    this.shimmerRightSprite.visible = false;
    this.root.add(this.shimmerLeftSprite, this.shimmerRightSprite);
  }

  private createBeamSlot(): PooledBeamSlot {
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xff7b1a,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coreMesh = new THREE.Mesh(this.beamGeo, coreMat);
    const glowMesh = new THREE.Mesh(this.beamGeo, glowMat);
    coreMesh.visible = false;
    glowMesh.visible = false;
    coreMesh.frustumCulled = false;
    glowMesh.frustumCulled = false;
    this.root.add(coreMesh, glowMesh);
    return {
      active: false,
      timer: 0,
      maxDuration: 0.2,
      isFlareLinger: false,
      coreMesh,
      glowMesh,
      coreMat,
      glowMat,
    };
  }

  public applyUpgrades(
    heatCapacityMult: number,
    heatRecoveryMult: number,
    daybreakCooldownMult: number,
  ): void {
    this.heatCapacityMult = heatCapacityMult;
    this.heatRecoveryMult = heatRecoveryMult;
    this.daybreakCooldownMult = daybreakCooldownMult;
    const effMax = this.getEffectiveMaxHeat();
    if (this.heat > effMax) this.heat = effMax;
  }

  public getBaseMaxHeat(): number {
    return BALANCE.sungaze.maxHeat * this.heatCapacityMult;
  }

  public setThinAirHeatCapMult(mult: number): void {
    this.thinAirHeatCapMult = Math.max(0.35, Math.min(1.0, mult));
  }

  public setDaybreakLocked(locked: boolean): void {
    this.daybreakLocked = locked;
    if (locked && this.activeForm === 'daybreak') {
      this.activeForm = 'none';
      this.cancelInput();
    }
  }

  public getEffectiveMaxHeat(): number {
    const base = this.getBaseMaxHeat() * this.thinAirHeatCapMult;
    return this.callbacks.isBurnoutActive()
      ? base * BALANCE.sungaze.burnoutMaxHeatRatio
      : base;
  }

  public getDaybreakMaxCooldown(): number {
    return BALANCE.sungaze.daybreakCooldownSec * this.daybreakCooldownMult;
  }

  public getMoveSpeedMultiplier(): number {
    return this.activeForm === 'sunbeam' ? BALANCE.sungaze.sunbeam.moveSpeedMult : 1.0;
  }

  public isFiringSunbeam(): boolean {
    return this.activeForm === 'sunbeam';
  }

  public isDaybreakSlowMoActive(): boolean {
    return this.daybreakSlowMoTimer > 0;
  }

  public getWorldTimeScale(): number {
    return this.daybreakSlowMoTimer > 0 ? BALANCE.sungaze.daybreak.slowMoScale : 1.0;
  }

  public registerTarget(target: SungazeTarget): void {
    this.targets.set(target.id, target);
  }

  public unregisterTarget(id: string): void {
    this.targets.delete(id);
  }

  public clearTargetsByPrefix(prefix: string): void {
    for (const key of this.targets.keys()) {
      if (key.startsWith(prefix)) this.targets.delete(key);
    }
  }

  public press(): void {
    if (this.overheated) {
      this.sound.playUiClick();
      return;
    }
    if (
      !moveUnlocks.isEnabled('sungaze_pinpoint') &&
      !moveUnlocks.isEnabled('sungaze_sunbeam') &&
      !moveUnlocks.isEnabled('sungaze_daybreak')
    ) {
      return;
    }
    if (!this.keyHeld) {
      this.keyHeld = true;
      this.holdSec = 0;
    }
  }

  public release(): void {
    if (!this.keyHeld) return;
    const held = this.holdSec;
    this.keyHeld = false;
    this.holdSec = 0;
    this.stopAudioLoops();

    if (this.overheated) {
      this.activeForm = 'none';
      return;
    }

    // Check Daybreak release (3s hold while flying outdoors)
    if (this.activeForm === 'charging_daybreak' && held >= BALANCE.sungaze.daybreakChargeSec) {
      this.fireDaybreak();
      return;
    }

    // Quick tap fires Pinpoint
    if (held < BALANCE.sungaze.tapThresholdSec && moveUnlocks.isEnabled('sungaze_pinpoint')) {
      this.firePinpoint();
    }

    this.activeForm = 'none';
  }

  public cancelInput(): void {
    this.keyHeld = false;
    this.holdSec = 0;
    if (this.activeForm === 'sunbeam' || this.activeForm === 'charging_sunbeam' || this.activeForm === 'charging_daybreak') {
      this.activeForm = 'none';
    }
    this.hideActiveBeams();
    this.stopAudioLoops();
  }

  public reset(): void {
    this.cancelInput();
    this.heat = 0;
    this.overheated = false;
    this.overheatTimer = 0;
    this.daybreakCooldownTimer = 0;
    this.pinpointCooldownTimer = 0;
    this.beamCutOffTimer = 0;
    this.daybreakBlockedMsgTimer = 0;
    this.daybreakBlockedReason = null;
    this.daybreakFlashTimer = 0;
    this.daybreakSlowMoTimer = 0;
    this.eyeState = 'normal';
    this.eyeIntensity = 0;
    for (let i = 0; i < this.beamPool.length; i++) {
      const b = this.beamPool[i];
      b.active = false;
      b.coreMesh.visible = false;
      b.glowMesh.visible = false;
    }
    for (let i = 0; i < this.scorchPool.length; i++) {
      const s = this.scorchPool[i];
      s.active = false;
      s.mesh.visible = false;
      s.glowMesh.visible = false;
    }
    for (let i = 0; i < this.steamPool.length; i++) {
      const st = this.steamPool[i];
      st.active = false;
      st.sprite.visible = false;
    }
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const sw = this.shockwavePool[i];
      sw.active = false;
      sw.mesh.visible = false;
    }
    this.impactGlowSprite.visible = false;
    this.shimmerLeftSprite.visible = false;
    this.shimmerRightSprite.visible = false;
  }

  // Dev Menu helpers
  public instantOverheat(): void {
    this.heat = this.getEffectiveMaxHeat();
    this.triggerOverheat();
  }

  public triggerDaybreakNow(): boolean {
    if (!moveUnlocks.isEnabled('sungaze_daybreak')) {
      moveUnlocks.setEnabled('sungaze_daybreak', true);
    }
    this.daybreakCooldownTimer = 0;
    this.overheated = false;
    this.overheatTimer = 0;
    this.fireDaybreak(true);
    return true;
  }

  private stopAudioLoops(): void {
    if (this.chargeHumPlaying) {
      this.sound.stopSungazeChargeHum();
      this.chargeHumPlaying = false;
    }
    if (this.sunbeamLoopPlaying) {
      this.sound.stopSungazeBeamLoop();
      this.sunbeamLoopPlaying = false;
    }
  }

  private hideActiveBeams(): void {
    for (let i = 0; i < 2; i++) {
      this.activeBeams[i].coreMesh.visible = false;
      this.activeBeams[i].glowMesh.visible = false;
    }
    this.impactGlowSprite.visible = false;
  }

  private addHeat(amount: number): boolean {
    if (this.infiniteHeat) return false;
    const effMax = this.getEffectiveMaxHeat();
    this.heat = Math.min(effMax, this.heat + amount);
    this.coolDelayTimer = BALANCE.sungaze.coolDelaySec;
    if (this.heat >= effMax) {
      this.triggerOverheat();
      return true;
    }
    return false;
  }

  private triggerOverheat(): void {
    if (this.overheated) return;
    this.overheated = true;
    this.overheatTimer = BALANCE.sungaze.overheatLockSec;
    this.activeForm = 'none';
    this.keyHeld = false;
    this.holdSec = 0;
    this.hideActiveBeams();
    this.stopAudioLoops();
    this.sound.playSungazeOverheatHiss();
    this.steamSpawnTimer = 0;
  }

  private computeAimWithOptionalSnap(
    maxRange: number,
    allowHeatSightSnap: boolean,
  ): { distance: number; snappedId: string | null } {
    this.callbacks.getAimRay(_aimOrigin, _aimDir);
    let snappedId: string | null = null;

    if (allowHeatSightSnap && this.callbacks.isHeatSightActive()) {
      this.weakPointScratch.length = 0;
      this.callbacks.getWeakPointHints(this.weakPointScratch);
      let bestScore = Infinity;
      let bestHint: SungazeWeakPointHint | null = null;
      for (let i = 0; i < this.weakPointScratch.length; i++) {
        const hint = this.weakPointScratch[i];
        _tmpPt.copy(hint.position).sub(_aimOrigin);
        const dist = _tmpPt.length();
        if (dist < 1.5 || dist > maxRange) continue;
        _tmpPt.multiplyScalar(1 / dist);
        const dot = _tmpPt.dot(_aimDir);
        if (dot < 0.86) continue;
        const score = (1 - dot) * 60 + dist * 0.12;
        if (score < bestScore) {
          bestScore = score;
          bestHint = hint;
        }
      }
      if (bestHint) {
        _aimDir.copy(bestHint.position).sub(_aimOrigin).normalize();
        snappedId = bestHint.id;
      }
    }

    const hit = this.collision.raycastWorld(_aimOrigin, _aimDir, maxRange);
    const distance = hit ? Math.min(maxRange, hit.distance) : maxRange;
    _endPt.copy(_aimOrigin).addScaledVector(_aimDir, distance);
    return { distance, snappedId };
  }

  private firePinpoint(): void {
    if (this.pinpointCooldownTimer > 0) return;
    this.pinpointCooldownTimer = BALANCE.sungaze.pinpoint.cooldownSec;

    this.callbacks.getEyeOrigins(_leftEye, _rightEye);
    _midEye.copy(_leftEye).add(_rightEye).multiplyScalar(0.5);

    const cfg = BALANCE.sungaze.pinpoint;
    const { distance, snappedId } = this.computeAimWithOptionalSnap(cfg.range, true);

    // Civilian safety cutoff
    if (this.callbacks.isCivilianBlockingLine(_midEye, _endPt, BALANCE.sungaze.civilianSafetyRadius)) {
      this.beamCutOffTimer = BALANCE.sungaze.civilianCutoffSec;
      this.sound.playUiClick();
      return;
    }

    const flare = this.callbacks.isFlareTimeActive();
    const beamDur = flare ? cfg.lingerFlareSec : cfg.beamDurationSec;
    this.spawnPooledBeam(_leftEye, _endPt, cfg.coreRadius, cfg.glowRadius, 0xfffbeb, 0xff8c1a, beamDur, flare);
    this.spawnPooledBeam(_rightEye, _endPt, cfg.coreRadius, cfg.glowRadius, 0xfffbeb, 0xff8c1a, beamDur, flare);

    this.sound.playSungazePinpoint();
    this.addHeat(cfg.heatCost);
    this.callbacks.onShakeCamera?.(0.08);
    this.activeForm = 'pinpoint';

    // Impact sparks, glow & scorch
    this.particles.emitBurst(_endPt, 12, 0xffa500, 5.5, 0.28, 0.45, 0.55);
    this.spawnScorch(_endPt, 0.42, cfg.scorchDurationSec);
    this.spawnSmokePuff(_endPt, 0.55, 0.9);

    // Interactive targets (cables, keypads, fuses, thin cover)
    this.evaluateTargetsAlongRay(_midEye, _endPt, 'pinpoint', 0);

    // Existing Spark Targets (beacons & switches)
    this.callbacks.onSparkTargetHit?.(_endPt, 2.2);

    // Enemy damage
    this.callbacks.onBeamHitEnemies({
      origin: _midEye,
      direction: _aimDir,
      endPoint: _endPt,
      distance,
      form: 'pinpoint',
      dt: 0,
      snappedWeakPointId: snappedId,
    });
  }

  private fireDaybreak(bypassAirborneCheck = false): void {
    const cfg = BALANCE.sungaze.daybreak;
    if (this.daybreakLocked) {
      this.daybreakBlockedReason = 'Daybreak disabled in the Stratosphere';
      this.daybreakBlockedMsgTimer = 1.8;
      this.activeForm = 'none';
      this.sound.playUiClick();
      return;
    }
    const blockedReason = this.callbacks.getDaybreakBlockedReason();
    if (!bypassAirborneCheck && (blockedReason || !this.callbacks.isOutdoorsForDaybreak())) {
      this.daybreakBlockedReason = blockedReason ?? 'Daybreak requires open sky while flying';
      this.daybreakBlockedMsgTimer = 1.8;
      this.activeForm = 'none';
      this.sound.playUiClick();
      return;
    }
    if (!bypassAirborneCheck && this.daybreakCooldownTimer > 0) {
      this.daybreakBlockedReason = `Daybreak recharging (${Math.ceil(this.daybreakCooldownTimer)}s)`;
      this.daybreakBlockedMsgTimer = 1.4;
      this.activeForm = 'none';
      return;
    }

    this.callbacks.getEyeOrigins(_leftEye, _rightEye);
    _midEye.copy(_leftEye).add(_rightEye).multiplyScalar(0.5);
    const { distance } = this.computeAimWithOptionalSnap(cfg.range, false);

    // Eyes flash white, massive wide-band beam fires
    this.daybreakFlashTimer = 0.45;
    this.daybreakSlowMoTimer = cfg.slowMoDurationSec;
    this.daybreakCooldownTimer = this.getDaybreakMaxCooldown();
    this.activeForm = 'daybreak';

    const flare = this.callbacks.isFlareTimeActive();
    const beamDur = flare ? cfg.lingerFlareSec : cfg.beamVisualDurationSec;
    this.spawnPooledBeam(_midEye, _endPt, cfg.coreRadius, cfg.glowRadius, 0xffffff, 0xff9f1c, beamDur, flare);
    this.spawnPooledBeam(_leftEye, _endPt, cfg.coreRadius * 0.45, cfg.glowRadius * 0.5, 0xfffbeb, 0xff6b00, beamDur, flare);
    this.spawnPooledBeam(_rightEye, _endPt, cfg.coreRadius * 0.45, cfg.glowRadius * 0.5, 0xfffbeb, 0xff6b00, beamDur, flare);

    // Cloud shockwave around PHONIX
    this.spawnShockwave(_midEye, cfg.shockwaveMaxRadius, cfg.shockwaveDurationSec);
    this.spawnShockwave(_endPt, cfg.shockwaveMaxRadius * 0.65, cfg.shockwaveDurationSec * 0.85);

    // Long scorch line on ground/rooftops below beam
    this.spawnDaybreakScorchLine(_midEye, _aimDir, Math.min(distance, cfg.scorchLineLength));

    // Massive burst + boom audio
    this.particles.emitBurst(_endPt, 32, 0xffb703, 14, 0.75, 2.2, 1.8);
    this.sound.playSungazeDaybreak();
    this.callbacks.onShakeCamera?.(0.85);
    this.callbacks.onTriggerDaybreakCinematics?.(
      _midEye.clone(),
      _aimDir.clone(),
      cfg.slowMoDurationSec,
      cfg.slowMoScale,
    );

    // Hit targets & all enemies in the wide band (civilians unaffected!)
    this.evaluateTargetsAlongRay(_midEye, _endPt, 'daybreak', 0, cfg.bandRadius);
    this.callbacks.onSparkTargetHit?.(_endPt, cfg.bandRadius);
    this.callbacks.onBeamHitEnemies({
      origin: _midEye,
      direction: _aimDir,
      endPoint: _endPt,
      distance,
      form: 'daybreak',
      dt: 0,
      snappedWeakPointId: null,
    });

    // Uses all Heat and overheats immediately (unless infiniteHeat dev toggle)
    if (!this.infiniteHeat) {
      this.heat = this.getEffectiveMaxHeat();
      this.triggerOverheat();
    } else {
      this.activeForm = 'none';
    }
  }

  private evaluateTargetsAlongRay(
    start: THREE.Vector3,
    end: THREE.Vector3,
    form: 'pinpoint' | 'sunbeam' | 'daybreak',
    dt: number,
    extraRadius = 0,
  ): void {
    _segVec.copy(end).sub(start);
    const segLenSq = Math.max(0.0001, _segVec.lengthSq());

    for (const target of this.targets.values()) {
      if (target.triggered && target.kind !== 'metal_surface') continue;
      const t = THREE.MathUtils.clamp(
        _tmpPt.copy(target.position).sub(start).dot(_segVec) / segLenSq,
        0,
        1,
      );
      _tmpPt.copy(start).addScaledVector(_segVec, t);
      const dist = _tmpPt.distanceTo(target.position);
      const hitRad = target.radius + extraRadius;
      if (dist > hitRad) continue;

      if (target.kind === 'metal_surface') {
        target.onHeat?.(dt > 0 ? dt : 0.25, form);
        continue;
      }

      if (form === 'pinpoint' || form === 'daybreak') {
        if (target.kind === 'thin_cover' && target.health !== undefined && form === 'pinpoint') {
          target.health -= 55;
          target.onHeat?.(0.35, form);
          if (target.health <= 0 && !target.triggered) {
            target.triggered = true;
            target.onTrigger?.(form);
          }
        } else if (!target.triggered) {
          target.triggered = true;
          target.onTrigger?.(form);
        }
      } else if (form === 'sunbeam') {
        if (target.health !== undefined) {
          target.health -= dt * 65;
          target.onHeat?.(dt, form);
          if (target.health <= 0 && !target.triggered) {
            target.triggered = true;
            target.onTrigger?.(form);
          }
        } else if (!target.triggered) {
          target.triggered = true;
          target.onTrigger?.(form);
        }
      }
    }
  }

  private spawnPooledBeam(
    start: THREE.Vector3,
    end: THREE.Vector3,
    coreRad: number,
    glowRad: number,
    coreColor: number,
    glowColor: number,
    duration: number,
    isFlareLinger: boolean,
  ): void {
    let slot: PooledBeamSlot | null = null;
    for (let i = 0; i < this.beamPool.length; i++) {
      if (!this.beamPool[i].active) {
        slot = this.beamPool[i];
        break;
      }
    }
    if (!slot) slot = this.beamPool[0];
    slot.active = true;
    slot.timer = duration;
    slot.maxDuration = Math.max(0.05, duration);
    slot.isFlareLinger = isFlareLinger;
    slot.coreMat.color.setHex(coreColor);
    slot.glowMat.color.setHex(glowColor);
    this.orientBeamMeshes(slot, start, end, coreRad, glowRad, 1);
  }

  private orientBeamMeshes(
    slot: PooledBeamSlot,
    start: THREE.Vector3,
    end: THREE.Vector3,
    coreRad: number,
    glowRad: number,
    opacityScale: number,
  ): void {
    _segVec.copy(end).sub(start);
    const len = Math.max(0.1, _segVec.length());
    _segMid.copy(start).addScaledVector(_segVec, 0.5);
    _segVec.multiplyScalar(1 / len);
    _segQuat.setFromUnitVectors(_UP, _segVec);

    slot.coreMesh.position.copy(_segMid);
    slot.coreMesh.quaternion.copy(_segQuat);
    slot.coreMesh.scale.set(coreRad, len, coreRad);
    slot.coreMat.opacity = 0.96 * opacityScale;
    slot.coreMesh.visible = true;

    slot.glowMesh.position.copy(_segMid);
    slot.glowMesh.quaternion.copy(_segQuat);
    slot.glowMesh.scale.set(glowRad, len, glowRad);
    slot.glowMat.opacity = 0.58 * opacityScale;
    slot.glowMesh.visible = true;
  }

  private spawnScorch(pos: THREE.Vector3, scale: number, duration: number): void {
    let slot: PooledScorchSlot | null = null;
    for (let i = 0; i < this.scorchPool.length; i++) {
      if (!this.scorchPool[i].active) {
        slot = this.scorchPool[i];
        break;
      }
    }
    if (!slot) slot = this.scorchPool[Math.floor(Math.random() * this.scorchPool.length)];
    slot.active = true;
    slot.timer = duration;
    slot.maxDuration = duration;
    slot.mesh.position.set(pos.x, pos.y + 0.04, pos.z);
    slot.mesh.scale.set(scale, 1, scale);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.mat.opacity = 0.85;
    slot.mesh.visible = true;

    slot.glowMesh.position.set(pos.x, pos.y + 0.055, pos.z);
    slot.glowMesh.scale.set(scale * 0.85, 1, scale * 0.85);
    slot.glowMat.opacity = 0.85;
    slot.glowMesh.visible = true;
  }

  private spawnDaybreakScorchLine(origin: THREE.Vector3, dir: THREE.Vector3, length: number): void {
    const cfg = BALANCE.sungaze.daybreak;
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const dist = (i / steps) * length;
      const sx = origin.x + dir.x * dist;
      const sz = origin.z + dir.z * dist;
      const groundY = this.callbacks.getGroundYAt(sx, sz);
      _tmpPt.set(sx, groundY, sz);
      this.spawnScorch(_tmpPt, cfg.scorchLineWidth, cfg.scorchDurationSec);
    }
  }

  private spawnSmokePuff(pos: THREE.Vector3, scale: number, duration: number, isSteam = false): void {
    let slot: PooledSteamSlot | null = null;
    for (let i = 0; i < this.steamPool.length; i++) {
      if (!this.steamPool[i].active) {
        slot = this.steamPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.active = true;
    slot.timer = duration;
    slot.maxDuration = duration;
    slot.sprite.position.copy(pos);
    slot.sprite.scale.setScalar(scale);
    slot.vel.set(
      (Math.random() - 0.5) * (isSteam ? 0.9 : 0.4),
      isSteam ? 1.5 + Math.random() * 0.9 : 2.2 + Math.random() * 1.1,
      (Math.random() - 0.5) * (isSteam ? 0.9 : 0.4),
    );
    slot.mat.color.setHex(isSteam ? 0xe2e8f0 : 0x64748b);
    slot.mat.opacity = isSteam ? 0.72 : 0.48;
    slot.sprite.visible = true;
  }

  private spawnShockwave(pos: THREE.Vector3, maxRadius: number, duration: number): void {
    let slot: PooledShockwaveSlot | null = null;
    for (let i = 0; i < this.shockwavePool.length; i++) {
      if (!this.shockwavePool[i].active) {
        slot = this.shockwavePool[i];
        break;
      }
    }
    if (!slot) slot = this.shockwavePool[0];
    slot.active = true;
    slot.timer = duration;
    slot.maxDuration = duration;
    slot.maxRadius = maxRadius;
    slot.mesh.position.copy(pos);
    slot.mesh.scale.setScalar(0.5);
    slot.mat.opacity = 0.85;
    slot.mesh.visible = true;
  }

  public update(dt: number, realDt = dt): void {
    // Cooldowns & indicators
    if (this.pinpointCooldownTimer > 0) this.pinpointCooldownTimer = Math.max(0, this.pinpointCooldownTimer - realDt);
    if (this.daybreakCooldownTimer > 0) this.daybreakCooldownTimer = Math.max(0, this.daybreakCooldownTimer - realDt);
    if (this.beamCutOffTimer > 0) this.beamCutOffTimer = Math.max(0, this.beamCutOffTimer - realDt);
    if (this.daybreakBlockedMsgTimer > 0) {
      this.daybreakBlockedMsgTimer = Math.max(0, this.daybreakBlockedMsgTimer - realDt);
      if (this.daybreakBlockedMsgTimer <= 0) this.daybreakBlockedReason = null;
    }
    if (this.daybreakFlashTimer > 0) this.daybreakFlashTimer = Math.max(0, this.daybreakFlashTimer - realDt);
    if (this.daybreakSlowMoTimer > 0) this.daybreakSlowMoTimer = Math.max(0, this.daybreakSlowMoTimer - realDt);

    // Clamp Heat if Burnout just shrank max capacity
    const effMax = this.getEffectiveMaxHeat();
    if (!this.overheated && this.heat > effMax) {
      this.heat = effMax;
    }

    // Overheat lock ticking & eye steam
    if (this.overheated) {
      this.overheatTimer -= realDt;
      this.eyeState = 'overheat';
      this.eyeIntensity = 0;
      this.steamSpawnTimer -= realDt;
      if (this.steamSpawnTimer <= 0) {
        this.steamSpawnTimer = 0.11;
        this.callbacks.getEyeOrigins(_leftEye, _rightEye);
        this.spawnSmokePuff(_leftEye, 0.42, 0.72, true);
        this.spawnSmokePuff(_rightEye, 0.42, 0.72, true);
      }
      if (this.overheatTimer <= 0) {
        this.overheated = false;
        this.overheatTimer = 0;
        this.heat = effMax * BALANCE.sungaze.overheatRecoverRatio;
      }
    } else if (this.keyHeld) {
      this.holdSec += realDt;
      this.callbacks.getEyeOrigins(_leftEye, _rightEye);

      const canSunbeam = moveUnlocks.isEnabled('sungaze_sunbeam');
      const canDaybreak =
        moveUnlocks.isEnabled('sungaze_daybreak') &&
        this.callbacks.isFlying() &&
        this.callbacks.isOutdoorsForDaybreak() &&
        !this.callbacks.getDaybreakBlockedReason() &&
        this.daybreakCooldownTimer <= 0;

      if (canDaybreak && this.holdSec >= BALANCE.sungaze.sunbeamChargeSec + 0.35) {
        // Charging Daybreak while flying outdoors!
        this.activeForm = 'charging_daybreak';
        const p = THREE.MathUtils.clamp(this.holdSec / BALANCE.sungaze.daybreakChargeSec, 0, 1);
        this.eyeState = 'charging';
        this.eyeIntensity = 0.55 + p * 0.45;
        this.hideActiveBeams();
        this.updateShimmerSprites(_leftEye, _rightEye, 0.5 + p * 1.1, 0.5 + p * 0.45);
        this.sound.updateSungazeChargeHum(p);
        this.chargeHumPlaying = true;
        if (this.sunbeamLoopPlaying) {
          this.sound.stopSungazeBeamLoop();
          this.sunbeamLoopPlaying = false;
        }
      } else if (canSunbeam && this.holdSec >= BALANCE.sungaze.tapThresholdSec) {
        if (this.holdSec < BALANCE.sungaze.sunbeamChargeSec) {
          // 0.5s eye glow charge before Sunbeam fires
          this.activeForm = 'charging_sunbeam';
          const p = THREE.MathUtils.clamp(
            (this.holdSec - BALANCE.sungaze.tapThresholdSec) /
              Math.max(0.05, BALANCE.sungaze.sunbeamChargeSec - BALANCE.sungaze.tapThresholdSec),
            0,
            1,
          );
          this.eyeState = 'charging';
          this.eyeIntensity = p * 0.85;
          this.hideActiveBeams();
          this.updateShimmerSprites(_leftEye, _rightEye, 0.35 + p * 0.55, 0.3 + p * 0.5);
          this.sound.updateSungazeChargeHum(p * 0.45);
          this.chargeHumPlaying = true;
        } else {
          // Active continuous Sunbeam
          if (this.chargeHumPlaying) {
            this.sound.stopSungazeChargeHum();
            this.chargeHumPlaying = false;
          }
          this.activeForm = 'sunbeam';
          this.eyeState = 'firing';
          this.eyeIntensity = 1;
          this.tickSunbeam(realDt);
        }
      } else {
        this.shimmerLeftSprite.visible = false;
        this.shimmerRightSprite.visible = false;
      }
    } else {
      // Not holding Z — cool Heat down & clean active beams
      this.hideActiveBeams();
      this.stopAudioLoops();
      this.shimmerLeftSprite.visible = false;
      this.shimmerRightSprite.visible = false;

      if (this.activeForm === 'pinpoint' && this.pinpointCooldownTimer <= 0.08) {
        this.activeForm = 'none';
      } else if (this.activeForm === 'daybreak' && this.daybreakFlashTimer <= 0.05) {
        this.activeForm = 'none';
      } else if (
        this.activeForm === 'charging_sunbeam' ||
        this.activeForm === 'sunbeam' ||
        this.activeForm === 'charging_daybreak'
      ) {
        this.activeForm = 'none';
      }

      if (this.coolDelayTimer > 0) {
        this.coolDelayTimer -= realDt;
      } else if (this.heat > 0) {
        this.heat = Math.max(
          0,
          this.heat - BALANCE.sungaze.coolRatePerSec * this.heatRecoveryMult * realDt,
        );
      }

      if (this.daybreakFlashTimer > 0) {
        this.eyeState = 'daybreak_flash';
        this.eyeIntensity = 1;
      } else {
        this.eyeState = 'normal';
        this.eyeIntensity = this.heat / Math.max(1, effMax);
      }
    }

    // Update pooled beams (Flare Time lingering beams fade smoothly over slow-mo)
    const flare = this.callbacks.isFlareTimeActive();
    for (let i = 0; i < this.beamPool.length; i++) {
      const b = this.beamPool[i];
      if (!b.active) continue;
      const stepDt = b.isFlareLinger && flare ? realDt * 0.25 : realDt;
      b.timer -= stepDt;
      if (b.timer <= 0) {
        b.active = false;
        b.coreMesh.visible = false;
        b.glowMesh.visible = false;
        continue;
      }
      const alpha = THREE.MathUtils.clamp(b.timer / b.maxDuration, 0, 1);
      b.coreMat.opacity = 0.95 * alpha;
      b.glowMat.opacity = 0.58 * alpha;
    }

    // Update pooled scorch decals (cooling orange center -> dark soot)
    for (let i = 0; i < this.scorchPool.length; i++) {
      const s = this.scorchPool[i];
      if (!s.active) continue;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.active = false;
        s.mesh.visible = false;
        s.glowMesh.visible = false;
        continue;
      }
      const life = s.timer / s.maxDuration;
      s.mat.opacity = Math.min(0.85, life * 1.4);
      // Glow cools off quickly over first 30% of lifetime
      const glowLife = Math.max(0, (life - 0.62) / 0.38);
      s.glowMat.opacity = glowLife * 0.85;
      s.glowMesh.visible = glowLife > 0.02;
    }

    // Update pooled smoke / eye steam sprites
    for (let i = 0; i < this.steamPool.length; i++) {
      const st = this.steamPool[i];
      if (!st.active) continue;
      st.timer -= realDt;
      if (st.timer <= 0) {
        st.active = false;
        st.sprite.visible = false;
        continue;
      }
      const life = st.timer / st.maxDuration;
      st.sprite.position.addScaledVector(st.vel, realDt);
      st.sprite.scale.setScalar(st.sprite.scale.x + realDt * 0.55);
      st.mat.opacity = life * 0.65;
    }

    // Update pooled Daybreak shockwaves
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const sw = this.shockwavePool[i];
      if (!sw.active) continue;
      sw.timer -= realDt;
      if (sw.timer <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const p = 1 - sw.timer / sw.maxDuration;
      sw.mesh.scale.setScalar(Math.max(0.5, p * sw.maxRadius));
      sw.mat.opacity = (1 - p) * 0.82;
    }
  }

  private updateShimmerSprites(
    left: THREE.Vector3,
    right: THREE.Vector3,
    scale: number,
    opacity: number,
  ): void {
    this.shimmerLeftSprite.position.copy(left);
    this.shimmerRightSprite.position.copy(right);
    this.shimmerLeftSprite.scale.setScalar(scale);
    this.shimmerRightSprite.scale.setScalar(scale);
    this.shimmerMat.opacity = opacity;
    this.shimmerLeftSprite.visible = true;
    this.shimmerRightSprite.visible = true;
  }

  private tickSunbeam(dt: number): void {
    const cfg = BALANCE.sungaze.sunbeam;
    this.callbacks.getEyeOrigins(_leftEye, _rightEye);
    _midEye.copy(_leftEye).add(_rightEye).multiplyScalar(0.5);
    const { distance } = this.computeAimWithOptionalSnap(cfg.range, false);

    // Civilian safety cutoff — cut beam off immediately for this instant
    if (this.callbacks.isCivilianBlockingLine(_midEye, _endPt, BALANCE.sungaze.civilianSafetyRadius)) {
      this.beamCutOffTimer = BALANCE.sungaze.civilianCutoffSec;
      this.hideActiveBeams();
      this.shimmerLeftSprite.visible = false;
      this.shimmerRightSprite.visible = false;
      if (this.sunbeamLoopPlaying) {
        this.sound.stopSungazeBeamLoop();
        this.sunbeamLoopPlaying = false;
      }
      return;
    }

    // Build Heat steadily
    if (this.addHeat(cfg.heatPerSec * dt)) return;

    this.sound.updateSungazeBeamLoop(true, this.heat / Math.max(1, this.getEffectiveMaxHeat()));
    this.sunbeamLoopPlaying = true;

    const flare = this.callbacks.isFlareTimeActive();
    const flicker = 0.9 + Math.sin(performance.now() * 0.065) * 0.12;
    this.orientBeamMeshes(this.activeBeams[0], _leftEye, _endPt, cfg.coreRadius * flicker, cfg.glowRadius * flicker, 1);
    this.orientBeamMeshes(this.activeBeams[1], _rightEye, _endPt, cfg.coreRadius * flicker, cfg.glowRadius * flicker, 1);

    // During Flare Time, leave visible hanging lines in air as PHONIX sweeps the beam
    if (flare) {
      this.spawnPooledBeam(
        _midEye,
        _endPt,
        cfg.coreRadius * 0.85,
        cfg.glowRadius * 0.9,
        0xfffbeb,
        0xff8c1a,
        cfg.lingerFlareSec,
        true,
      );
    }

    this.updateShimmerSprites(_leftEye, _rightEye, 0.55 * flicker, 0.85);
    this.impactGlowSprite.position.copy(_endPt);
    this.impactGlowSprite.scale.setScalar(1.45 * flicker);
    this.impactGlowMat.opacity = 0.9;
    this.impactGlowSprite.visible = true;

    // Periodic scorch mark + rising smoke + sparks
    this.sunbeamScorchTimer -= dt;
    if (this.sunbeamScorchTimer <= 0) {
      this.sunbeamScorchTimer = cfg.scorchIntervalSec;
      this.spawnScorch(_endPt, 0.65, cfg.scorchDurationSec);
      this.spawnSmokePuff(_endPt, 0.58, 1.0);
      this.particles.emitBurst(_endPt, 4, 0xffaa33, 4.2, 0.22, 0.35, 0.45);
    }

    this.evaluateTargetsAlongRay(_midEye, _endPt, 'sunbeam', dt, 0.35);
    this.callbacks.onSparkTargetHit?.(_endPt, 1.8);
    this.callbacks.onBeamHitEnemies({
      origin: _midEye,
      direction: _aimDir,
      endPoint: _endPt,
      distance,
      form: 'sunbeam',
      dt,
      snappedWeakPointId: null,
    });
  }

  public getTelemetry(): SungazeTelemetry {
    const effMax = this.getEffectiveMaxHeat();
    const t = this.telemetryCache;
    t.heat = Math.round(this.heat * 10) / 10;
    t.maxHeat = Math.round(effMax * 10) / 10;
    t.baseMaxHeat = Math.round(this.getBaseMaxHeat() * 10) / 10;
    t.burnoutShrunk = this.callbacks.isBurnoutActive();
    t.overheated = this.overheated;
    t.overheatRemainingSec = Math.max(0, Math.round(this.overheatTimer * 10) / 10);
    t.daybreakCooldownSec = Math.max(0, Math.round(this.daybreakCooldownTimer * 10) / 10);
    t.daybreakMaxCooldownSec = Math.round(this.getDaybreakMaxCooldown() * 10) / 10;
    t.daybreakChargeProgress =
      this.activeForm === 'charging_daybreak'
        ? THREE.MathUtils.clamp(this.holdSec / BALANCE.sungaze.daybreakChargeSec, 0, 1)
        : 0;
    t.sunbeamChargeProgress =
      this.activeForm === 'charging_sunbeam'
        ? THREE.MathUtils.clamp(
            (this.holdSec - BALANCE.sungaze.tapThresholdSec) /
              Math.max(0.05, BALANCE.sungaze.sunbeamChargeSec - BALANCE.sungaze.tapThresholdSec),
            0,
            1,
          )
        : 0;
    t.activeForm = this.activeForm;
    t.beamCutOffActive = this.beamCutOffTimer > 0;
    t.daybreakBlockedReason = this.daybreakBlockedMsgTimer > 0 ? this.daybreakBlockedReason : null;
    t.infiniteHeat = this.infiniteHeat;
    t.showDebugValues = this.showDebugValues;
    t.unlockedPinpoint = moveUnlocks.isEnabled('sungaze_pinpoint');
    t.unlockedSunbeam = moveUnlocks.isEnabled('sungaze_sunbeam');
    t.unlockedDaybreak = moveUnlocks.isEnabled('sungaze_daybreak');
    return t;
  }

  public dispose(): void {
    this.stopAudioLoops();
    if (this.root.parent) this.root.parent.remove(this.root);
    this.beamGeo.dispose();
    this.scorchGeo.dispose();
    this.shockwaveGeo.dispose();
    this.glowTex.dispose();
    this.steamTex.dispose();
    this.scorchTex.dispose();
    for (const s of [...this.activeBeams, ...this.beamPool]) {
      s.coreMat.dispose();
      s.glowMat.dispose();
    }
    for (const sc of this.scorchPool) {
      sc.mat.dispose();
      sc.glowMat.dispose();
    }
    for (const st of this.steamPool) {
      st.mat.dispose();
    }
    for (const sw of this.shockwavePool) {
      sw.mat.dispose();
    }
    this.impactGlowMat.dispose();
    this.shimmerMat.dispose();
    this.targets.clear();
  }
}
