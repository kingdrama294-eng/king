import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import type {
  CameraComfortSettings,
  CameraControllerMode,
  CameraDebugTelemetry,
  CameraForceMode,
  CameraViewMode,
} from '../types';
import {
  CAMERA_BALANCE,
  CameraVehicleClassKey,
  DEFAULT_CAMERA_COMFORT,
  FOLLOW_STRENGTH_MULT,
  getVehicleCameraConfig,
  SHAKE_LEVEL_MULT,
} from './CameraBalanceConfig';

// Module-level pre-allocated scratch objects (zero per-frame GC allocations)
const _pivotTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _offsetDir = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _finalPos = new THREE.Vector3();
const _ceilingOrigin = new THREE.Vector3();
const _ceilingTarget = new THREE.Vector3();
const _headingDir = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _forwardAxis = new THREE.Vector3(0, 0, -1);
const _blendFromPos = new THREE.Vector3();
const _blendFromQuat = new THREE.Quaternion();
const _flashDest = new THREE.Vector3();

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function wrapAngleRad(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export interface RideCameraOverride {
  mode: 'chase' | 'window';
  seatPos: THREE.Vector3;
  lookDir: THREE.Vector3;
  chaseDistance: number;
  /** Optional rich metadata supplied by the unified gameplay engine. */
  vehicleClass?: CameraVehicleClassKey;
  headingYaw?: number;
  velocity?: THREE.Vector3;
  speedMs?: number;
  steerNorm?: number;
  isBoosting?: boolean;
  isReversing?: boolean;
  isHandbrake?: boolean;
  bankRoll?: number;
  pitchSlope?: number;
  upDotWorldUp?: number;
  isTransit?: boolean;
  vehicleLength?: number;
  vehicleHeight?: number;
  isUnderground?: boolean;
}

export interface GameplayCameraContext {
  playerYaw?: number;
  playerVelocity?: THREE.Vector3;
  playerSpeedMs?: number;
  isFlying?: boolean;
  isFastFlight?: boolean;
  isHoverBraking?: boolean;
  flightBankRoll?: number;
  flightPitchSlope?: number;
  isStealth?: boolean;
  isInsideLowCeiling?: boolean;
  overWater?: boolean;
  hasForwardMoveInput?: boolean;
}

export interface CustomizeViewOverride {
  enabled: boolean;
  distance: number;
}

export interface CutsceneCameraOverride {
  enabled: boolean;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov?: number;
}

export interface CameraDebugOptions {
  showVectors?: boolean;
  showCollisionRays?: boolean;
  autoFollowEnabled?: boolean;
  forceMode?: CameraForceMode;
  stiffnessOverride?: number | null;
}

export class ThirdPersonCamera {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0; // 0 looks toward -Z
  public pitch: number = CAMERA_BALANCE.foot.defaultPitch;
  public targetDistance: number = CAMERA_BALANCE.foot.defaultDistance;
  public mouseSensitivity = 1.0;
  public invertY = false;

  private currentDistance: number = CAMERA_BALANCE.foot.defaultDistance;
  private readonly smoothedPivot = new THREE.Vector3(0, 1.8, 14);
  private isDragging = false;
  private downX = 0;
  private downY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private shakeIntensity = 0;
  private flashFovTimer = 0;
  private currentRoll = 0;
  private divePitchBias = 0;
  private speedDropBias = 0;
  private speedLagMeters = 0;

  private timeSinceManualLook = 99;
  private isRecentreActive = false;
  private recentreTargetYaw = 0;
  private recentreTargetPitch: number = CAMERA_BALANCE.foot.defaultPitch;
  private lastTargetHeadingYaw = Math.PI;
  private lastTargetSpeedMs = 0;
  private lastYawErrorDeg = 0;
  private lastEffectiveStiffness = 0;
  private lastCollisionPulledIn = false;

  private activeMode: CameraControllerMode = 'foot';
  private activeVehicleClass: CameraVehicleClassKey | null = null;
  private rideViewMode: CameraViewMode = 'follow';
  private lastWasRiding = false;
  private lastWasCutscene = false;
  private lastWasCockpit = false;
  private lastCutsceneFov: number = CAMERA_BALANCE.fov.base;

  private blendTimer = 0;
  private blendDuration = 0;
  private blendFromFov: number = CAMERA_BALANCE.fov.base;

  private comfort: CameraComfortSettings = { ...DEFAULT_CAMERA_COMFORT };

  // Developer debug state
  private debugAutoFollowEnabled = true;
  private debugForceMode: CameraForceMode = 'auto';
  private debugStiffnessOverride: number | null = null;
  private debugShowVectors = false;
  private debugShowCollisionRays = false;
  private debugGroup: THREE.Group | null = null;
  private debugHeadingLine: THREE.Line | null = null;
  private debugVelocityLine: THREE.Line | null = null;
  private debugRayLine: THREE.Line | null = null;
  private debugTargetCross: THREE.LineSegments | null = null;
  private debugHeadingAttr: THREE.BufferAttribute | null = null;
  private debugVelocityAttr: THREE.BufferAttribute | null = null;
  private debugRayAttr: THREE.BufferAttribute | null = null;
  private debugCrossAttr: THREE.BufferAttribute | null = null;
  private debugRayMat: THREE.LineBasicMaterial | null = null;
  private readonly debugTelemetryOut: CameraDebugTelemetry = {
    activeMode: 'foot',
    vehicleClass: null,
    viewMode: 'follow',
    yawErrorDeg: 0,
    effectiveStiffness: 0,
    fov: CAMERA_BALANCE.fov.base,
    distance: CAMERA_BALANCE.foot.defaultDistance,
    collisionPulledIn: false,
    timeSinceManualLook: 99,
    autoFollowEnabled: true,
    showVectors: false,
    showCollisionRays: false,
    forceMode: 'auto',
    stiffnessOverride: null,
  };

  constructor(
    aspect: number,
    private readonly collisionWorld: CollisionWorld,
  ) {
    this.camera = new THREE.PerspectiveCamera(
      CAMERA_BALANCE.fov.base,
      aspect,
      0.15,
      780,
    );
  }

  public setComfortSettings(next: CameraComfortSettings): void {
    this.comfort.followStrength = next.followStrength;
    this.comfort.fovEffects = next.fovEffects;
    this.comfort.shakeLevel = next.shakeLevel;
    this.comfort.rollWithBank = next.rollWithBank;
    this.comfort.autoFollowOnFoot = next.autoFollowOnFoot;
    this.comfort.recentreDelaySec = THREE.MathUtils.clamp(
      next.recentreDelaySec,
      CAMERA_BALANCE.override.minRecentreDelaySec,
      CAMERA_BALANCE.override.maxRecentreDelaySec,
    );
    this.comfort.lookAhead = next.lookAhead;
    this.comfort.reducedMotion = next.reducedMotion;
    if (!next.rollWithBank) {
      this.currentRoll = 0;
    }
    if (next.shakeLevel === 'off') {
      this.shakeIntensity = 0;
    }
  }

  public getComfortSettings(): Readonly<CameraComfortSettings> {
    return this.comfort;
  }

  public setRideViewMode(mode: CameraViewMode): void {
    if (this.rideViewMode === mode) return;
    if (this.rideViewMode === 'cockpit' || mode === 'cockpit') {
      this.beginPoseBlend(CAMERA_BALANCE.blend.enterExitDurationSec * 0.85);
    }
    this.rideViewMode = mode;
  }

  public getRideViewMode(): CameraViewMode {
    return this.rideViewMode;
  }

  /**
   * Cycles Follow -> Wide -> Cockpit -> Follow for the active ride/vehicle.
   * Returns whether the underlying ride provider's cockpit ('window') state should be toggled.
   */
  public cycleRideViewMode(): { mode: CameraViewMode; toggleProviderWindow: boolean } {
    if (this.rideViewMode === 'follow') {
      this.rideViewMode = 'wide';
      return { mode: 'wide', toggleProviderWindow: false };
    }
    if (this.rideViewMode === 'wide') {
      this.beginPoseBlend(CAMERA_BALANCE.blend.enterExitDurationSec * 0.75);
      this.rideViewMode = 'cockpit';
      return { mode: 'cockpit', toggleProviderWindow: true };
    }
    this.beginPoseBlend(CAMERA_BALANCE.blend.enterExitDurationSec * 0.75);
    this.rideViewMode = 'follow';
    return { mode: 'follow', toggleProviderWindow: true };
  }

  public setDebugOptions(scene: THREE.Scene | null, opts: CameraDebugOptions): void {
    if (opts.showVectors !== undefined) this.debugShowVectors = opts.showVectors;
    if (opts.showCollisionRays !== undefined) {
      this.debugShowCollisionRays = opts.showCollisionRays;
    }
    if (opts.autoFollowEnabled !== undefined) {
      this.debugAutoFollowEnabled = opts.autoFollowEnabled;
    }
    if (opts.forceMode !== undefined) this.debugForceMode = opts.forceMode;
    if (opts.stiffnessOverride !== undefined) {
      this.debugStiffnessOverride = opts.stiffnessOverride;
    }

    if ((this.debugShowVectors || this.debugShowCollisionRays) && scene) {
      this.ensureDebugHelpers(scene);
    }
    if (this.debugGroup) {
      this.debugGroup.visible = this.debugShowVectors || this.debugShowCollisionRays;
    }
    if (this.debugHeadingLine) this.debugHeadingLine.visible = this.debugShowVectors;
    if (this.debugVelocityLine) this.debugVelocityLine.visible = this.debugShowVectors;
    if (this.debugTargetCross) this.debugTargetCross.visible = this.debugShowVectors;
    if (this.debugRayLine) this.debugRayLine.visible = this.debugShowCollisionRays;
  }

  public getDebugTelemetry(): CameraDebugTelemetry {
    this.debugTelemetryOut.activeMode = this.activeMode;
    this.debugTelemetryOut.vehicleClass = this.activeVehicleClass;
    this.debugTelemetryOut.viewMode = this.rideViewMode;
    this.debugTelemetryOut.yawErrorDeg = this.lastYawErrorDeg;
    this.debugTelemetryOut.effectiveStiffness = this.lastEffectiveStiffness;
    this.debugTelemetryOut.fov = this.camera.fov;
    this.debugTelemetryOut.distance = this.currentDistance;
    this.debugTelemetryOut.collisionPulledIn = this.lastCollisionPulledIn;
    this.debugTelemetryOut.timeSinceManualLook = this.timeSinceManualLook;
    this.debugTelemetryOut.autoFollowEnabled = this.debugAutoFollowEnabled;
    this.debugTelemetryOut.showVectors = this.debugShowVectors;
    this.debugTelemetryOut.showCollisionRays = this.debugShowCollisionRays;
    this.debugTelemetryOut.forceMode = this.debugForceMode;
    this.debugTelemetryOut.stiffnessOverride = this.debugStiffnessOverride;
    return this.debugTelemetryOut;
  }

  private ensureDebugHelpers(scene: THREE.Scene): void {
    if (this.debugGroup) return;
    const g = new THREE.Group();
    g.name = 'PhonixCameraDebug';
    g.frustumCulled = false;

    const makeLine = (hex: number, count: number) => {
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
      geo.setAttribute('position', attr);
      const mat = new THREE.LineBasicMaterial({
        color: hex,
        depthTest: false,
        transparent: true,
        opacity: CAMERA_BALANCE.debug.rayCheckOpacity,
      });
      return { geo, attr, mat };
    };

    const h = makeLine(0x22d3ee, 2); // Cyan = heading
    this.debugHeadingAttr = h.attr;
    this.debugHeadingLine = new THREE.Line(h.geo, h.mat);
    this.debugHeadingLine.renderOrder = 999;

    const v = makeLine(0x4ade80, 2); // Green = velocity
    this.debugVelocityAttr = v.attr;
    this.debugVelocityLine = new THREE.Line(v.geo, v.mat);
    this.debugVelocityLine.renderOrder = 999;

    const r = makeLine(0xfacc15, 2); // Yellow/Red = collision ray
    this.debugRayAttr = r.attr;
    this.debugRayMat = r.mat;
    this.debugRayLine = new THREE.Line(r.geo, r.mat);
    this.debugRayLine.renderOrder = 999;

    const c = makeLine(0xf97316, 6); // Orange cross = pivot target
    this.debugCrossAttr = c.attr;
    this.debugTargetCross = new THREE.LineSegments(c.geo, c.mat);
    this.debugTargetCross.renderOrder = 999;

    g.add(
      this.debugHeadingLine,
      this.debugVelocityLine,
      this.debugRayLine,
      this.debugTargetCross,
    );
    scene.add(g);
    this.debugGroup = g;
  }

  public disposeDebugHelpers(): void {
    if (!this.debugGroup) return;
    this.debugGroup.traverse((obj) => {
      if (obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.debugGroup.parent?.remove(this.debugGroup);
    this.debugGroup = null;
    this.debugHeadingLine = null;
    this.debugVelocityLine = null;
    this.debugRayLine = null;
    this.debugTargetCross = null;
    this.debugHeadingAttr = null;
    this.debugVelocityAttr = null;
    this.debugRayAttr = null;
    this.debugCrossAttr = null;
    this.debugRayMat = null;
  }

  private beginPoseBlend(durationSec: number): void {
    if (durationSec <= 0.01) return;
    _blendFromPos.copy(this.camera.position);
    _blendFromQuat.copy(this.camera.quaternion);
    this.blendFromFov = this.camera.fov;
    this.blendDuration = durationSec;
    this.blendTimer = durationSec;
  }

  public resetBehind(playerYaw: number, playerPos: THREE.Vector3): void {
    // Player faces +Z in local space; facingYaw=PI means facing -Z => camera yaw=0
    this.yaw = wrapAngleRad(playerYaw - Math.PI);
    this.pitch = CAMERA_BALANCE.foot.defaultPitch;
    this.targetDistance = CAMERA_BALANCE.foot.defaultDistance;
    this.currentDistance = CAMERA_BALANCE.foot.defaultDistance;
    this.currentRoll = 0;
    this.divePitchBias = 0;
    this.speedDropBias = 0;
    this.speedLagMeters = 0;
    this.blendTimer = 0;
    this.isRecentreActive = false;
    this.timeSinceManualLook = 99;
    this.lastTargetHeadingYaw = playerYaw;
    this.lastWasCutscene = false;
    this.smoothedPivot.set(
      playerPos.x,
      playerPos.y + CAMERA_BALANCE.framing.outdoorVerticalOffset,
      playerPos.z,
    );
  }

  public triggerRecentre(): void {
    if (this.activeMode === 'cutscene' || this.activeMode === 'customize') return;
    if (this.rideViewMode === 'cockpit' && (this.activeMode === 'ground_vehicle' || this.activeMode === 'transit')) {
      return;
    }
    this.recentreTargetYaw = wrapAngleRad(this.lastTargetHeadingYaw - Math.PI);
    this.recentreTargetPitch =
      this.activeMode === 'ground_vehicle' || this.activeMode === 'transit'
        ? 0.24
        : CAMERA_BALANCE.foot.defaultPitch;
    this.isRecentreActive = true;
    this.timeSinceManualLook = this.comfort.recentreDelaySec + 0.1;
  }

  public onPointerDown(e: PointerEvent): void {
    if (e.button === 1) {
      e.preventDefault();
      this.triggerRecentre();
      return;
    }
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  public onPointerUp(e?: PointerEvent): {
    leftClick: boolean;
    rightClick: boolean;
    middleClick: boolean;
  } {
    const movedSmall =
      e !== undefined &&
      Math.hypot(e.clientX - this.downX, e.clientY - this.downY) <=
        CAMERA_BALANCE.input.clickMoveThresholdPx;
    const leftClick = this.isDragging && movedSmall && e?.button === 0;
    const rightClick = this.isDragging && movedSmall && e?.button === 2;
    const middleClick = e?.button === 1;
    this.isDragging = false;
    return { leftClick, rightClick, middleClick };
  }

  public addShake(amount: number): void {
    const mult = SHAKE_LEVEL_MULT[this.comfort.shakeLevel];
    if (mult <= 0) return;
    const scaled = amount * mult;
    this.shakeIntensity = Math.min(
      CAMERA_BALANCE.shake.maxIntensity,
      Math.max(this.shakeIntensity, scaled),
    );
  }

  public triggerFlashWarp(newPlayerPos: THREE.Vector3): void {
    _flashDest.set(
      newPlayerPos.x,
      newPlayerPos.y + CAMERA_BALANCE.framing.outdoorVerticalOffset,
      newPlayerPos.z,
    );
    this.smoothedPivot.lerp(_flashDest, 0.75);
    this.flashFovTimer = 0.28;
    this.addShake(CAMERA_BALANCE.shake.flashWarpShake);
  }

  public onMouseMove(e: MouseEvent, isPointerLocked: boolean): void {
    let dx = 0;
    let dy = 0;

    if (isPointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.isDragging) {
      dx = e.clientX - this.lastPointerX;
      dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      return;
    }

    if (
      Math.abs(dx) > CAMERA_BALANCE.input.minActivityDelta ||
      Math.abs(dy) > CAMERA_BALANCE.input.minActivityDelta
    ) {
      this.timeSinceManualLook = 0;
      this.isRecentreActive = false;
    }

    const sensitivity = CAMERA_BALANCE.input.mouseSensBase * this.mouseSensitivity;
    const ySign = this.invertY ? -1 : 1;
    this.yaw = wrapAngleRad(this.yaw - dx * sensitivity);
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + dy * sensitivity * ySign,
      CAMERA_BALANCE.limits.minPitch,
      CAMERA_BALANCE.limits.maxPitch,
    );
  }

  public applyTouchLook(
    deltaX: number,
    deltaY: number,
    sensitivity = 1.0,
    invertY = false,
  ): void {
    if (
      Math.abs(deltaX) > CAMERA_BALANCE.input.minActivityDelta ||
      Math.abs(deltaY) > CAMERA_BALANCE.input.minActivityDelta
    ) {
      this.timeSinceManualLook = 0;
      this.isRecentreActive = false;
    }
    const sens = CAMERA_BALANCE.input.touchSensBase * sensitivity;
    this.yaw = wrapAngleRad(this.yaw - deltaX * sens);
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + deltaY * sens * (invertY ? -1 : 1),
      CAMERA_BALANCE.limits.minPitch,
      CAMERA_BALANCE.limits.maxPitch,
    );
  }

  public onWheel(deltaY: number, minDistance = CAMERA_BALANCE.limits.minDistance): void {
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance + deltaY * CAMERA_BALANCE.input.wheelStep,
      minDistance,
      CAMERA_BALANCE.limits.maxDistance,
    );
  }

  public clearInputs(): void {
    this.isDragging = false;
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public setFarPlane(far: number): void {
    if (Math.abs(this.camera.far - far) > 1) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
  }

  public update(
    delta: number,
    playerPos: THREE.Vector3,
    isSprinting: boolean,
    isFastFlight = false,
    rideOverride?: RideCameraOverride,
    isIndoors = false,
    customizeOverride?: CustomizeViewOverride,
    cutsceneOverride?: CutsceneCameraOverride,
    context?: GameplayCameraContext,
  ): void {
    const dt = Math.min(delta, 0.05);
    this.timeSinceManualLook = Math.min(99, this.timeSinceManualLook + dt);

    // 1. Scripted / Cutscene / Choice-moment camera takes over completely
    if (cutsceneOverride && cutsceneOverride.enabled) {
      this.activeMode = 'cutscene';
      this.activeVehicleClass = null;
      this.lastWasCutscene = true;
      this.blendTimer = 0;
      this.isRecentreActive = false;

      if (dt > 0) {
        this.camera.position.lerp(
          cutsceneOverride.position,
          1 - Math.exp(-CAMERA_BALANCE.blend.cutsceneInDamp * dt),
        );
      } else {
        this.camera.position.copy(cutsceneOverride.position);
      }
      this.applyShakeOffset(dt, CAMERA_BALANCE.shake.cutsceneDampRate);
      this.camera.up.copy(_worldUp);
      this.camera.lookAt(cutsceneOverride.lookAt);

      const targetFov =
        cutsceneOverride.fov ?? CAMERA_BALANCE.fov.cutsceneDefault;
      this.lastCutsceneFov = targetFov;
      this.dampFov(targetFov, CAMERA_BALANCE.fov.dampRate, dt);
      return;
    }

    // Returning from scripted camera -> blend smoothly from exact scripted pose (never snap!)
    if (this.lastWasCutscene) {
      this.lastWasCutscene = false;
      this.blendFromFov = this.lastCutsceneFov;
      this.beginPoseBlend(CAMERA_BALANCE.blend.cutsceneOutDurationSec);
    }

    // Detect vehicle/transit enter & exit transitions for smooth blending
    const isRidingNow = Boolean(rideOverride);
    if (isRidingNow !== this.lastWasRiding) {
      this.lastWasRiding = isRidingNow;
      if (!isRidingNow) {
        this.rideViewMode = 'follow';
      }
      this.beginPoseBlend(CAMERA_BALANCE.blend.enterExitDurationSec);
      this.timeSinceManualLook = this.comfort.recentreDelaySec;
    }

    // 2. Determine unified camera mode (honoring optional dev force mode)
    const isCustomize = Boolean(customizeOverride?.enabled && !rideOverride);
    let resolvedMode: CameraControllerMode;
    if (isCustomize) {
      resolvedMode = 'customize';
    } else if (this.debugForceMode !== 'auto') {
      resolvedMode = this.debugForceMode;
    } else if (rideOverride) {
      resolvedMode = rideOverride.isTransit ? 'transit' : 'ground_vehicle';
    } else if (context?.isFlying || isFastFlight) {
      resolvedMode = 'flight';
    } else {
      resolvedMode = 'foot';
    }
    this.activeMode = resolvedMode;

    // 3. Cockpit / First-person fixed seat mode (no auto-follow)
    const isCockpit = Boolean(
      rideOverride && (rideOverride.mode === 'window' || this.rideViewMode === 'cockpit'),
    );
    if (isCockpit !== this.lastWasCockpit) {
      this.lastWasCockpit = isCockpit;
      if (!isCockpit) {
        this.beginPoseBlend(CAMERA_BALANCE.blend.enterExitDurationSec * 0.75);
      }
    }
    if (isCockpit && rideOverride) {
      this.activeVehicleClass = rideOverride.vehicleClass ?? null;
      this.smoothedPivot.copy(rideOverride.seatPos);
      _finalPos.copy(rideOverride.seatPos);
      _lookTarget
        .copy(rideOverride.seatPos)
        .addScaledVector(rideOverride.lookDir, 30);

      _lookMat.lookAt(_finalPos, _lookTarget, _worldUp);
      _targetQuat.setFromRotationMatrix(_lookMat);

      const isFlipped =
        rideOverride.upDotWorldUp !== undefined &&
        rideOverride.upDotWorldUp < CAMERA_BALANCE.limits.flippedUpDotThreshold;
      const desiredRoll =
        !isFlipped && this.comfort.rollWithBank && rideOverride.bankRoll !== undefined
          ? THREE.MathUtils.clamp(
              rideOverride.bankRoll * 0.5,
              -CAMERA_BALANCE.limits.horizonRollMaxRad,
              CAMERA_BALANCE.limits.horizonRollMaxRad,
            )
          : 0;
      this.currentRoll = THREE.MathUtils.damp(this.currentRoll, desiredRoll, 10, dt);
      if (Math.abs(this.currentRoll) > 0.0005) {
        _rollQuat.setFromAxisAngle(_forwardAxis, this.currentRoll);
        _targetQuat.multiply(_rollQuat);
      }

      this.applyBlendAndPose(_finalPos, _targetQuat, dt);
      this.applyShakeOffset(dt, CAMERA_BALANCE.shake.dampRate);
      this.lastYawErrorDeg = 0;
      this.lastEffectiveStiffness = 0;
      this.lastCollisionPulledIn = false;

      const cockFov = this.computeTargetFov(
        false,
        false,
        false,
        rideOverride,
        context,
      );
      this.dampFov(cockFov, CAMERA_BALANCE.fov.dampRate, dt);
      return;
    }

    // 4. Unified Yaw/Pitch/Distance orbit logic across foot, flight, vehicle & transit
    const strengthMult = FOLLOW_STRENGTH_MULT[this.comfort.followStrength];
    const autoFollowMaster = this.debugAutoFollowEnabled && strengthMult > 0;
    let effectiveStiffness = 0;
    let desiredYawErrorRad = 0;
    let targetRoll = 0;
    let targetDiveBias = 0;
    let targetSpeedDrop = 0;
    let targetSpeedLag = 0;
    let desiredDist = this.targetDistance;
    let shoulderOffset: number = isIndoors
      ? CAMERA_BALANCE.framing.indoorShoulderOffset
      : CAMERA_BALANCE.framing.outdoorShoulderOffset;
    let verticalOffset: number = isIndoors
      ? CAMERA_BALANCE.framing.indoorVerticalOffset
      : CAMERA_BALANCE.framing.outdoorVerticalOffset;

    if (rideOverride && (resolvedMode === 'ground_vehicle' || resolvedMode === 'transit')) {
      const classKey: CameraVehicleClassKey =
        rideOverride.vehicleClass ?? (rideOverride.isTransit ? 'transit_bus' : 'sedan');
      this.activeVehicleClass = classKey;
      const cfg = getVehicleCameraConfig(classKey);

      const headingYaw =
        rideOverride.headingYaw ??
        Math.atan2(rideOverride.lookDir.x, rideOverride.lookDir.z);
      const speedMs = rideOverride.speedMs ?? 0;
      const absSpeed = Math.abs(speedMs);
      const speedNorm = THREE.MathUtils.clamp(
        absSpeed / Math.max(1, cfg.refMaxSpeed),
        0,
        1.25,
      );
      const isReversing =
        rideOverride.isReversing ?? speedMs < CAMERA_BALANCE.reverse.speedThresholdMs;
      const isFlipped =
        rideOverride.upDotWorldUp !== undefined &&
        rideOverride.upDotWorldUp < CAMERA_BALANCE.limits.flippedUpDotThreshold;

      this.lastTargetHeadingYaw = headingYaw;
      this.lastTargetSpeedMs = absSpeed;

      // Drift / slide blend between heading and velocity direction (capped)
      let blendedHeading = headingYaw;
      if (rideOverride.velocity && absSpeed > 2.5 && !isReversing) {
        const velYaw = Math.atan2(rideOverride.velocity.x, rideOverride.velocity.z);
        const slip = shortestAngleDiff(headingYaw, velYaw);
        const driftFactor = rideOverride.isHandbrake
          ? Math.min(0.85, cfg.driftBlendFactor * 1.4)
          : cfg.driftBlendFactor;
        blendedHeading += THREE.MathUtils.clamp(
          slip * driftFactor,
          -cfg.maxDriftAngleRad,
          cfg.maxDriftAngleRad,
        );
      }

      // Corner look-ahead (steering + lateral velocity) when enabled
      if (this.comfort.lookAhead && !isReversing && !isFlipped) {
        const steer = rideOverride.steerNorm ?? 0;
        let latVelNorm = 0;
        if (rideOverride.velocity && absSpeed > 1.5) {
          const rightX = Math.cos(headingYaw);
          const rightZ = -Math.sin(headingYaw);
          const lat = rideOverride.velocity.x * rightX + rideOverride.velocity.z * rightZ;
          latVelNorm = THREE.MathUtils.clamp(lat / Math.max(6, cfg.refMaxSpeed * 0.45), -1, 1);
        }
        const ahead = THREE.MathUtils.clamp(
          (steer * cfg.lookAheadSteerGain + latVelNorm * cfg.lookAheadVelGain) *
            Math.min(1, absSpeed / 6),
          -cfg.maxLookAheadRad,
          cfg.maxLookAheadRad,
        );
        blendedHeading += ahead;
      }

      const desiredCamYaw = wrapAngleRad(blendedHeading - Math.PI);
      desiredYawErrorRad = shortestAngleDiff(this.yaw, desiredCamYaw);

      const speedBoostMult =
        absSpeed > CAMERA_BALANCE.override.highSpeedThresholdMs
          ? CAMERA_BALANCE.override.highSpeedFollowBoost
          : 1.0;

      if (this.isRecentreActive) {
        this.stepManualRecentre(dt);
      } else if (
        autoFollowMaster &&
        this.timeSinceManualLook >= this.comfort.recentreDelaySec &&
        !isReversing
      ) {
        const baseStiff = this.debugStiffnessOverride ?? cfg.yawStiffness;
        effectiveStiffness = baseStiff * strengthMult * speedBoostMult;
        const rawTurn = desiredYawErrorRad * (1 - Math.exp(-effectiveStiffness * dt));
        const maxTurn = CAMERA_BALANCE.override.maxAutoTurnRateRadSec * dt * Math.max(1, strengthMult * 0.85);
        this.yaw = wrapAngleRad(
          this.yaw + THREE.MathUtils.clamp(rawTurn, -maxTurn, maxTurn),
        );
      } else if (isReversing) {
        // Keep clean view when reversing without spinning behind rear
        effectiveStiffness =
          (this.debugStiffnessOverride ?? cfg.yawStiffness) *
          CAMERA_BALANCE.reverse.yawFollowMult;
      }

      // Speed drop, lag, and wide/large vehicle pull-back
      const viewMult = this.rideViewMode === 'wide' ? cfg.wideDistanceMult : 1.0;
      const baseDist = Math.max(cfg.baseDistance, rideOverride.chaseDistance);
      const revExtra = isReversing ? CAMERA_BALANCE.reverse.pullBackExtra : 0;
      const boostPull = rideOverride.isBoosting ? 0.55 : 0;
      desiredDist = THREE.MathUtils.clamp(
        baseDist * viewMult + cfg.speedPullBackMax * Math.min(1, speedNorm) + revExtra + boostPull,
        CAMERA_BALANCE.limits.vehicleMinDistance,
        CAMERA_BALANCE.limits.vehicleMaxDistance + 4,
      );

      shoulderOffset = 0;
      verticalOffset = rideOverride.vehicleHeight
        ? Math.max(cfg.verticalOffset * 0.72, rideOverride.vehicleHeight * 0.62)
        : cfg.verticalOffset;
      targetSpeedDrop = -cfg.speedDropMax * Math.min(1, speedNorm);
      targetSpeedLag = Math.min(1.6, absSpeed * cfg.lagGain);

      if (!isFlipped && this.comfort.rollWithBank && rideOverride.bankRoll !== undefined) {
        targetRoll = THREE.MathUtils.clamp(
          -rideOverride.bankRoll * cfg.bankRollGain * 3.0,
          -Math.min(cfg.maxBankRollRad, CAMERA_BALANCE.limits.horizonRollMaxRad),
          Math.min(cfg.maxBankRollRad, CAMERA_BALANCE.limits.horizonRollMaxRad),
        );
      }
      if (rideOverride.isBoosting && absSpeed > 6 && this.comfort.shakeLevel !== 'off') {
        this.addShake(CAMERA_BALANCE.shake.flightBoostShake * 0.65);
      }
    } else if (resolvedMode === 'flight') {
      this.activeVehicleClass = null;
      const pVel = context?.playerVelocity;
      const speedMs = context?.playerSpeedMs ?? (pVel ? pVel.length() : 0);
      const horizSpeed = pVel ? Math.hypot(pVel.x, pVel.z) : speedMs;
      const headingYaw =
        pVel && horizSpeed > 1.2
          ? Math.atan2(pVel.x, pVel.z)
          : (context?.playerYaw ?? this.lastTargetHeadingYaw);
      this.lastTargetHeadingYaw = headingYaw;
      this.lastTargetSpeedMs = speedMs;

      const desiredCamYaw = wrapAngleRad(headingYaw - Math.PI);
      desiredYawErrorRad = shortestAngleDiff(this.yaw, desiredCamYaw);

      const hoverBrake =
        Boolean(context?.isHoverBraking) ||
        speedMs < CAMERA_BALANCE.flight.hoverBrakeSpeedMs;
      const hoverFactor = hoverBrake ? CAMERA_BALANCE.flight.hoverBrakeRelaxMult : 1.0;
      const boostFactor = isFastFlight ? CAMERA_BALANCE.flight.boostFollowMult : 1.0;

      if (this.isRecentreActive) {
        this.stepManualRecentre(dt);
      } else if (
        autoFollowMaster &&
        this.timeSinceManualLook >= this.comfort.recentreDelaySec &&
        horizSpeed > 0.8
      ) {
        const baseStiff = this.debugStiffnessOverride ?? CAMERA_BALANCE.flight.yawStiffness;
        effectiveStiffness = baseStiff * strengthMult * hoverFactor * boostFactor;
        const rawTurn = desiredYawErrorRad * (1 - Math.exp(-effectiveStiffness * dt));
        const maxTurn = CAMERA_BALANCE.override.maxAutoTurnRateRadSec * dt;
        this.yaw = wrapAngleRad(
          this.yaw + THREE.MathUtils.clamp(rawTurn, -maxTurn, maxTurn),
        );
      }

      // Dive tilt looks slightly along dive path and returns smoothly
      if (pVel && pVel.y < CAMERA_BALANCE.flight.diveVelYThreshold && speedMs > 3.5) {
        const diveRatio = THREE.MathUtils.clamp(-pVel.y / Math.max(4, speedMs), 0, 1);
        targetDiveBias = Math.min(
          CAMERA_BALANCE.flight.maxDivePitchRad,
          diveRatio * CAMERA_BALANCE.flight.divePitchGain,
        );
      }

      if (this.comfort.rollWithBank && context?.flightBankRoll !== undefined) {
        targetRoll = THREE.MathUtils.clamp(
          context.flightBankRoll * CAMERA_BALANCE.flight.bankRollGain,
          -Math.min(
            CAMERA_BALANCE.flight.maxBankRollRad,
            CAMERA_BALANCE.limits.horizonRollMaxRad,
          ),
          Math.min(
            CAMERA_BALANCE.flight.maxBankRollRad,
            CAMERA_BALANCE.limits.horizonRollMaxRad,
          ),
        );
      }

      desiredDist = isIndoors
        ? Math.min(this.targetDistance, CAMERA_BALANCE.limits.indoorMaxDistance)
        : this.targetDistance + (isFastFlight ? CAMERA_BALANCE.flight.boostPullBackMax * 0.5 : 0);

      if (isFastFlight && this.comfort.shakeLevel !== 'off') {
        this.addShake(CAMERA_BALANCE.shake.flightBoostShake);
      }
    } else if (isCustomize && customizeOverride) {
      this.activeVehicleClass = null;
      const zoomNorm = THREE.MathUtils.clamp(
        (customizeOverride.distance - CAMERA_BALANCE.framing.customizeZoomMin) /
          CAMERA_BALANCE.framing.customizeZoomSpan,
        0,
        1,
      );
      shoulderOffset = THREE.MathUtils.lerp(
        CAMERA_BALANCE.framing.customizeShoulderMin,
        CAMERA_BALANCE.framing.customizeShoulderMax,
        zoomNorm,
      );
      verticalOffset = THREE.MathUtils.lerp(
        CAMERA_BALANCE.framing.customizeVerticalMin,
        CAMERA_BALANCE.framing.customizeVerticalMax,
        zoomNorm,
      );
      desiredDist = customizeOverride.distance;
    } else {
      // On foot: default unchanged (mouse controls camera).
      // Optional auto-follow only when enabled and not in interior/stealth.
      this.activeVehicleClass = null;
      const pVel = context?.playerVelocity;
      const horizSpeed = pVel ? Math.hypot(pVel.x, pVel.z) : 0;
      const headingYaw =
        context?.playerYaw ??
        (pVel && horizSpeed > 0.5 ? Math.atan2(pVel.x, pVel.z) : this.lastTargetHeadingYaw);
      this.lastTargetHeadingYaw = headingYaw;
      this.lastTargetSpeedMs = horizSpeed;

      const desiredCamYaw = wrapAngleRad(headingYaw - Math.PI);
      desiredYawErrorRad = shortestAngleDiff(this.yaw, desiredCamYaw);

      const blockOnFootFollow = isIndoors || Boolean(context?.isStealth);
      if (this.isRecentreActive) {
        this.stepManualRecentre(dt);
      } else if (
        autoFollowMaster &&
        this.comfort.autoFollowOnFoot &&
        !blockOnFootFollow &&
        this.timeSinceManualLook >= this.comfort.recentreDelaySec &&
        horizSpeed >= CAMERA_BALANCE.foot.minMoveSpeedMs &&
        (context?.hasForwardMoveInput ?? false)
      ) {
        // Check movement is generally forward relative to camera
        const camFwdX = -Math.sin(this.yaw);
        const camFwdZ = -Math.cos(this.yaw);
        const dot = pVel
          ? (pVel.x * camFwdX + pVel.z * camFwdZ) / Math.max(0.01, horizSpeed)
          : 1;
        if (dot >= CAMERA_BALANCE.foot.forwardDotMin) {
          const baseStiff =
            this.debugStiffnessOverride ?? CAMERA_BALANCE.foot.autoFollowYawStiffness;
          effectiveStiffness = baseStiff * strengthMult;
          const rawTurn = desiredYawErrorRad * (1 - Math.exp(-effectiveStiffness * dt));
          const maxTurn = CAMERA_BALANCE.foot.maxTurnRateRadSec * dt;
          this.yaw = wrapAngleRad(
            this.yaw + THREE.MathUtils.clamp(rawTurn, -maxTurn, maxTurn),
          );
        }
      }

      desiredDist = isIndoors
        ? Math.min(this.targetDistance, CAMERA_BALANCE.limits.indoorMaxDistance)
        : this.targetDistance;
    }

    this.lastYawErrorDeg = THREE.MathUtils.radToDeg(desiredYawErrorRad);
    this.lastEffectiveStiffness = effectiveStiffness;

    this.divePitchBias = THREE.MathUtils.damp(
      this.divePitchBias,
      targetDiveBias,
      CAMERA_BALANCE.flight.divePitchDamp,
      dt,
    );
    this.speedDropBias = THREE.MathUtils.damp(this.speedDropBias, targetSpeedDrop, 6.5, dt);
    this.speedLagMeters = THREE.MathUtils.damp(this.speedLagMeters, targetSpeedLag, 7.0, dt);
    this.currentRoll = THREE.MathUtils.damp(
      this.currentRoll,
      targetRoll,
      CAMERA_BALANCE.flight.bankDamp,
      dt,
    );

    // 5. Pivot target with subtle speed lag behind target direction
    const focusPos = rideOverride ? rideOverride.seatPos : playerPos;
    const isUndergroundRide = Boolean(
      rideOverride && (rideOverride.isUnderground || rideOverride.seatPos.y < -0.5),
    );
    _rightVec.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _pivotTarget.set(
      focusPos.x + _rightVec.x * shoulderOffset,
      focusPos.y + verticalOffset,
      focusPos.z + _rightVec.z * shoulderOffset,
    );
    if (this.speedLagMeters > 0.005) {
      const lagYaw = this.lastTargetHeadingYaw;
      _pivotTarget.x -= Math.sin(lagYaw) * this.speedLagMeters;
      _pivotTarget.z -= Math.cos(lagYaw) * this.speedLagMeters;
    }

    const dampXZ = rideOverride
      ? CAMERA_BALANCE.framing.vehiclePivotDampXZ
      : CAMERA_BALANCE.framing.pivotDampXZ;
    const dampY = rideOverride
      ? CAMERA_BALANCE.framing.vehiclePivotDampY
      : CAMERA_BALANCE.framing.pivotDampY;

    this.smoothedPivot.x = THREE.MathUtils.damp(this.smoothedPivot.x, _pivotTarget.x, dampXZ, dt);
    this.smoothedPivot.y = THREE.MathUtils.damp(this.smoothedPivot.y, _pivotTarget.y, dampY, dt);
    this.smoothedPivot.z = THREE.MathUtils.damp(this.smoothedPivot.z, _pivotTarget.z, dampXZ, dt);

    // 6. Desired orbit position with speed drop & dive pitch bias (horizon-safe clamp)
    const effectivePitch = THREE.MathUtils.clamp(
      this.pitch + this.divePitchBias + this.speedDropBias,
      CAMERA_BALANCE.limits.minPitch,
      CAMERA_BALANCE.limits.maxPitch,
    );
    const cosPitch = Math.cos(effectivePitch);
    _offsetDir.set(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(effectivePitch),
      Math.cos(this.yaw) * cosPitch,
    );

    _desiredPos
      .copy(this.smoothedPivot)
      .addScaledVector(_offsetDir, desiredDist);

    // 7. Collision safety (buildings, ground, ceilings/tunnels, water)
    const skipRaycast = Boolean(
      rideOverride &&
        (rideOverride.chaseDistance > CAMERA_BALANCE.collision.skipRaycastRideDistance ||
          isUndergroundRide),
    );
    let safeDistance = desiredDist;
    if (!skipRaycast) {
      safeDistance = Math.max(
        CAMERA_BALANCE.collision.minSafeDistance,
        this.collisionWorld.raycastCamera(
          this.smoothedPivot,
          _desiredPos,
          CAMERA_BALANCE.collision.padding,
        ),
      );
    }
    this.lastCollisionPulledIn = safeDistance < desiredDist - 0.15;

    const distLambda =
      safeDistance < this.currentDistance
        ? CAMERA_BALANCE.collision.pullInDamp
        : CAMERA_BALANCE.collision.easeOutDamp;
    this.currentDistance = THREE.MathUtils.damp(
      this.currentDistance,
      safeDistance,
      distLambda,
      dt,
    );

    _finalPos
      .copy(this.smoothedPivot)
      .addScaledVector(_offsetDir, this.currentDistance);

    // Ground & water safety clamp (skipped deep underground in metro tunnels)
    if (!isUndergroundRide) {
      const groundY = this.collisionWorld.findGroundHeight(
        _finalPos.x,
        _finalPos.z,
        0.25,
        _finalPos.y + 0.1,
      );
      const minGroundY = groundY + CAMERA_BALANCE.collision.groundClearance;
      if (_finalPos.y < minGroundY) {
        _finalPos.y = minGroundY;
      }
      if (context?.overWater) {
        const minWaterY =
          CAMERA_BALANCE.collision.waterLevelY + CAMERA_BALANCE.collision.waterClearance;
        if (_finalPos.y < minWaterY) {
          _finalPos.y = minWaterY;
        }
      }
    }

    // Low ceiling / tunnel probe directly above camera
    if (!skipRaycast && (isIndoors || context?.isInsideLowCeiling)) {
      _ceilingOrigin.copy(_finalPos);
      _ceilingTarget.set(
        _finalPos.x,
        _finalPos.y + CAMERA_BALANCE.collision.ceilingProbeHeight,
        _finalPos.z,
      );
      const ceilHit = this.collisionWorld.raycastCamera(
        _ceilingOrigin,
        _ceilingTarget,
        CAMERA_BALANCE.collision.ceilingMinClearance,
      );
      if (ceilHit < CAMERA_BALANCE.collision.ceilingProbeHeight - 0.1) {
        _finalPos.y = Math.min(_finalPos.y, _ceilingOrigin.y - (CAMERA_BALANCE.collision.ceilingMinClearance * 0.5));
      }
    }

    // 8. Compose upright look quaternion (+ optional clamped bank roll)
    _lookTarget.set(
      this.smoothedPivot.x,
      this.smoothedPivot.y + (isCustomize ? 0.0 : CAMERA_BALANCE.framing.lookAtOffsetY),
      this.smoothedPivot.z,
    );
    _lookMat.lookAt(_finalPos, _lookTarget, _worldUp);
    _targetQuat.setFromRotationMatrix(_lookMat);

    if (Math.abs(this.currentRoll) > 0.0005 && !isCustomize) {
      _rollQuat.setFromAxisAngle(_forwardAxis, this.currentRoll);
      _targetQuat.multiply(_rollQuat);
    }

    this.applyBlendAndPose(_finalPos, _targetQuat, dt);
    this.applyShakeOffset(dt, CAMERA_BALANCE.shake.dampRate);

    // 9. Dynamic FOV (respects fovEffects & flash warp)
    if (this.flashFovTimer > 0) {
      this.flashFovTimer = Math.max(0, this.flashFovTimer - dt);
    }
    const targetFov = isCustomize
      ? CAMERA_BALANCE.fov.customize
      : this.computeTargetFov(isSprinting, isFastFlight, false, rideOverride, context);
    this.dampFov(
      targetFov,
      this.flashFovTimer > 0
        ? CAMERA_BALANCE.fov.flashDampRate
        : CAMERA_BALANCE.fov.dampRate,
      dt,
    );

    // 10. Update debug visualization if enabled (zero allocs)
    if (this.debugGroup && this.debugGroup.visible) {
      this.updateDebugHelpers(focusPos, rideOverride, context, safeDistance, desiredDist);
    }
  }

  private stepManualRecentre(dt: number): void {
    const yawDiff = shortestAngleDiff(this.yaw, this.recentreTargetYaw);
    const step = CAMERA_BALANCE.override.manualRecentreSpeedRadSec * dt;
    if (Math.abs(yawDiff) <= step) {
      this.yaw = this.recentreTargetYaw;
    } else {
      this.yaw = wrapAngleRad(this.yaw + Math.sign(yawDiff) * step);
    }
    this.pitch = THREE.MathUtils.damp(
      this.pitch,
      this.recentreTargetPitch,
      CAMERA_BALANCE.override.manualRecentrePitchDamp,
      dt,
    );
    if (
      Math.abs(yawDiff) < CAMERA_BALANCE.override.manualRecentreDoneRad &&
      Math.abs(this.pitch - this.recentreTargetPitch) < 0.02
    ) {
      this.isRecentreActive = false;
    }
  }

  private applyBlendAndPose(
    targetPos: THREE.Vector3,
    targetQuat: THREE.Quaternion,
    dt: number,
  ): void {
    if (this.blendTimer > 0 && this.blendDuration > 0.01) {
      this.blendTimer = Math.max(0, this.blendTimer - dt);
      const rawT = 1 - this.blendTimer / this.blendDuration;
      // Cubic smoothstep for natural acceleration/deceleration
      const s = rawT * rawT * (3 - 2 * rawT);
      this.camera.position.lerpVectors(_blendFromPos, targetPos, s);
      this.camera.quaternion.slerpQuaternions(_blendFromQuat, targetQuat, s);
    } else {
      this.camera.position.copy(targetPos);
      this.camera.quaternion.copy(targetQuat);
    }
  }

  private applyShakeOffset(dt: number, dampRate: number): void {
    if (this.shakeIntensity > 0.002 && this.comfort.shakeLevel !== 'off') {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y +=
        (Math.random() - 0.5) *
        this.shakeIntensity *
        CAMERA_BALANCE.shake.verticalScale;
      this.shakeIntensity = THREE.MathUtils.damp(
        this.shakeIntensity,
        0,
        dampRate,
        dt,
      );
    } else if (this.comfort.shakeLevel === 'off') {
      this.shakeIntensity = 0;
    }
  }

  private computeTargetFov(
    isSprinting: boolean,
    isFastFlight: boolean,
    _isCockpit: boolean,
    rideOverride?: RideCameraOverride,
    context?: GameplayCameraContext,
  ): number {
    if (this.flashFovTimer > 0) {
      return this.comfort.fovEffects
        ? CAMERA_BALANCE.fov.flashWarp
        : CAMERA_BALANCE.fov.base;
    }
    if (!this.comfort.fovEffects) {
      return CAMERA_BALANCE.fov.base;
    }
    if (rideOverride) {
      const cfg = getVehicleCameraConfig(
        rideOverride.vehicleClass ?? (rideOverride.isTransit ? 'transit_bus' : 'sedan'),
      );
      const speedNorm = THREE.MathUtils.clamp(
        Math.abs(rideOverride.speedMs ?? 0) / Math.max(1, cfg.refMaxSpeed),
        0,
        1.1,
      );
      const boostAdd = rideOverride.isBoosting ? cfg.boostFovExtra : 0;
      return Math.min(
        CAMERA_BALANCE.fov.maxTotalFov,
        CAMERA_BALANCE.fov.base + cfg.maxFovBoost * speedNorm + boostAdd,
      );
    }
    if (isFastFlight) {
      const boostAdd = context?.isFlying ? CAMERA_BALANCE.fov.flightBoostExtra * 0.4 : 0;
      return Math.min(
        CAMERA_BALANCE.fov.maxTotalFov,
        CAMERA_BALANCE.fov.fastFlight + boostAdd,
      );
    }
    if (isSprinting) {
      return CAMERA_BALANCE.fov.sprint;
    }
    return CAMERA_BALANCE.fov.base;
  }

  private dampFov(targetFov: number, rate: number, dt: number): void {
    const nextTarget =
      this.blendTimer > 0 && this.blendDuration > 0.01
        ? THREE.MathUtils.lerp(
            this.blendFromFov,
            targetFov,
            1 - this.blendTimer / this.blendDuration,
          )
        : targetFov;
    if (Math.abs(this.camera.fov - nextTarget) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, nextTarget, rate, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateDebugHelpers(
    focusPos: THREE.Vector3,
    rideOverride: RideCameraOverride | undefined,
    context: GameplayCameraContext | undefined,
    safeDist: number,
    desiredDist: number,
  ): void {
    const len = CAMERA_BALANCE.debug.vectorLength;
    if (this.debugShowVectors && this.debugHeadingAttr && this.debugVelocityAttr && this.debugCrossAttr) {
      const hYaw = this.lastTargetHeadingYaw;
      _headingDir.set(Math.sin(hYaw), 0, Math.cos(hYaw));
      this.debugHeadingAttr.setXYZ(0, focusPos.x, focusPos.y + 1.2, focusPos.z);
      this.debugHeadingAttr.setXYZ(
        1,
        focusPos.x + _headingDir.x * len,
        focusPos.y + 1.2,
        focusPos.z + _headingDir.z * len,
      );
      this.debugHeadingAttr.needsUpdate = true;

      const vel = rideOverride?.velocity ?? context?.playerVelocity;
      if (vel) {
        _velDir.copy(vel);
      } else {
        _velDir.set(0, 0, 0);
      }
      this.debugVelocityAttr.setXYZ(0, focusPos.x, focusPos.y + 1.35, focusPos.z);
      this.debugVelocityAttr.setXYZ(
        1,
        focusPos.x + _velDir.x * 0.25,
        focusPos.y + 1.35 + _velDir.y * 0.25,
        focusPos.z + _velDir.z * 0.25,
      );
      this.debugVelocityAttr.needsUpdate = true;

      const px = this.smoothedPivot.x;
      const py = this.smoothedPivot.y;
      const pz = this.smoothedPivot.z;
      const s = 0.35;
      this.debugCrossAttr.setXYZ(0, px - s, py, pz);
      this.debugCrossAttr.setXYZ(1, px + s, py, pz);
      this.debugCrossAttr.setXYZ(2, px, py - s, pz);
      this.debugCrossAttr.setXYZ(3, px, py + s, pz);
      this.debugCrossAttr.setXYZ(4, px, py, pz - s);
      this.debugCrossAttr.setXYZ(5, px, py, pz + s);
      this.debugCrossAttr.needsUpdate = true;
    }

    if (this.debugShowCollisionRays && this.debugRayAttr && this.debugRayMat) {
      this.debugRayAttr.setXYZ(
        0,
        this.smoothedPivot.x,
        this.smoothedPivot.y,
        this.smoothedPivot.z,
      );
      this.debugRayAttr.setXYZ(1, _desiredPos.x, _desiredPos.y, _desiredPos.z);
      this.debugRayAttr.needsUpdate = true;
      this.debugRayMat.color.setHex(safeDist < desiredDist - 0.15 ? 0xef4444 : 0xfacc15);
    }
  }

  public getCurrentDistance(): number {
    return this.currentDistance;
  }
}
