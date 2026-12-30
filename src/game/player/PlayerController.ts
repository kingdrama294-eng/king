import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { BALANCE } from '../config/BalanceConfig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ActiveRideProvider } from '../transit/TransitTypes';
import { InputState, MovementState } from '../types';
import { getRegionAtPosition, WORLD_COUNTRY_BOUNDS } from '../world/WorldRegions';
import { AbilityAnimationState, PlayerCharacter } from './PlayerCharacter';

const WALK_SPEED = 4.8;
const SPRINT_SPEED = 9.4;
const GROUND_ACCEL = 38.0;
const GROUND_DECEL = 28.0;
const AIR_ACCEL = 14.0;
const GRAVITY = 24.0;
const JUMP_SPEED = 9.2;
const PLAYER_RADIUS = 0.34;
const PLAYER_HEIGHT = 1.78;
const STEP_HEIGHT = 0.28;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.12;

const FLIGHT_CRUISE_SPEED = 11.5;
const FLIGHT_FAST_SPEED = 23.0;
const FLIGHT_VERTICAL_SPEED = 9.0;
const FLIGHT_ACCEL = 9.5;
const FLIGHT_DECEL = 5.2;
const FLIGHT_MAX_ALTITUDE = 425.0;

const GROUND_DASH_SPEED = 19.5;
const GROUND_DASH_DURATION = 0.24;
const GROUND_DASH_COOLDOWN = 0.72;
const GROUND_DASH_STAMINA_COST = 14;

const _wishDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _seatPos = new THREE.Vector3();
const _disembarkPos = new THREE.Vector3();

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export interface FlightPhysicsState {
  isFlying: boolean;
  isTakingOff: boolean;
  isFastFlight: boolean;
  speedMultiplier: number;
  onLandedFromDescend?: () => void;
  onTurnBoost?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

export class PlayerController {
  public readonly position = new THREE.Vector3(0, 0.2, 12);
  public readonly velocity = new THREE.Vector3();
  public facingYaw = Math.PI; // Facing -Z into the central city intersection
  public isGrounded = false;
  public stamina = 100;
  public readonly maxStamina = 100;
  public health = 100;
  public maxHealth = 100;

  private readonly character: PlayerCharacter;
  private readonly collisionWorld: CollisionWorld;
  private readonly spawnPoint = new THREE.Vector3(0, 0.35, 14);
  private spawnYaw = Math.PI;
  private readonly input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
    descend: false,
  };
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchStickSprint = false;
  private touchSprintToggle = false;
  private touchJump = false;
  private touchDescend = false;
  private moveInputMagnitude = 0;

  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private staminaLockoutTimer = 0;
  private currentGroundY = 0;
  private aimFaceTimer = 0;
  private aimTargetYaw = Math.PI;
  private flightState: FlightPhysicsState = {
    isFlying: false,
    isTakingOff: false,
    isFastFlight: false,
    speedMultiplier: 1,
  };
  private activeRide: ActiveRideProvider | null = null;
  public readonly rideLookDir = new THREE.Vector3(0, 0, -1);
  private rideChaseDistance = 12.5;
  private sound?: SoundEffects;
  private footstepDistAccum = 0;
  private worldBounds: { minX: number; maxX: number; minZ: number; maxZ: number } =
    WORLD_COUNTRY_BOUNDS;
  private maxFlightAltitude = FLIGHT_MAX_ALTITUDE;
  private softCeilingStartY = 700;
  private softCeilingPull = 18.0;
  private thinAirSpeedMult = 1.0;
  private thinAirBoostMult = 1.0;
  private softCeilingPullActive = 0;
  private externalWindX = 0;
  private externalWindZ = 0;
  public externalMoveSpeedMult = 1.0;

  // Meridian Bay permanent swimming & diving state
  private inWaterContext = false;
  private waterSurfaceY = -0.35;
  private waterSeabedY = -8.0;
  private breathPushUpActive = false;

  public setWaterContext(inWater: boolean, surfaceY: number, seabedY: number): void {
    this.inWaterContext = inWater;
    this.waterSurfaceY = surfaceY;
    this.waterSeabedY = seabedY;
    if (!inWater) {
      this.breathPushUpActive = false;
    }
  }

  public setBreathEmptyPushUp(active: boolean): void {
    this.breathPushUpActive = active;
  }

  public isInWater(): boolean {
    return this.inWaterContext && !this.flightState.isFlying;
  }

  public isSubmerged(): boolean {
    return (
      this.inWaterContext &&
      !this.flightState.isFlying &&
      this.position.y < this.waterSurfaceY + BALANCE.bay.swimming.submergeThresholdY
    );
  }

  public isSwimmingFast(): boolean {
    const sprintHeld = this.input.sprint || this.touchStickSprint || this.touchSprintToggle;
    return this.isInWater() && sprintHeld && this.moveInputMagnitude > 0.1;
  }

  public setExternalWind(windX: number, windZ: number): void {
    this.externalWindX = windX;
    this.externalWindZ = windZ;
  }

  public setSoftCeiling(startY: number, maxY: number, pullStrength: number): void {
    this.softCeilingStartY = startY;
    this.maxFlightAltitude = maxY;
    this.softCeilingPull = pullStrength;
  }

  public setThinAirMultipliers(speedMult: number, boostMult: number): void {
    this.thinAirSpeedMult = speedMult;
    this.thinAirBoostMult = boostMult;
  }

  public getSoftCeilingPullRatio(): number {
    return this.softCeilingPullActive;
  }
  private flightBankRoll = 0;
  private flightPitchSlope = 0;
  private flightTurnBoostTimer = 0;
  private flightTurnBoostCooldown = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashJustTriggered = false;
  private dashDir = new THREE.Vector3(0, 0, -1);
  private cutsceneLock: {
    active: boolean;
    floatingInTank: boolean;
  } = { active: false, floatingInTank: false };

  // Flight tricks state
  private lastTapATime = 0;
  private lastTapDTime = 0;
  private wingRollTimer = 0;
  private wingRollCooldown = 0;
  private wingRollDir = 0; // -1 left, +1 right
  public isDiving = false;
  public isLedgeGrabbing = false;
  private ledgeGrabCooldown = 0;
  private ledgeTopY = 0;
  public onDiveLanded?: () => void;
  public onWingRoll?: () => void;
  /** Optional safety net callback fired when player crosses downward below a Skyway deck. */
  public skywaySafetyNet?: (pos: THREE.Vector3, prevY: number, vel: THREE.Vector3) => boolean;

  constructor(character: PlayerCharacter, collisionWorld: CollisionWorld) {
    this.character = character;
    this.collisionWorld = collisionWorld;
    this.resetToSpawn();
  }

  public setSoundEffects(sound: SoundEffects): void {
    this.sound = sound;
  }

  public setSpawnPoint(x: number, y: number, z: number, yaw = Math.PI): void {
    this.spawnPoint.set(x, y, z);
    this.spawnYaw = yaw;
  }

  public resetToSpawn(): void {
    this.activeRide = null;
    this.character.root.visible = true;
    this.position.copy(this.spawnPoint);
    this.velocity.set(0, 0, 0);
    this.facingYaw = this.spawnYaw;
    this.isGrounded = false;
    this.stamina = this.maxStamina;
    this.health = this.maxHealth;
    this.character.root.position.copy(this.position);
    this.character.root.rotation.y = this.facingYaw;
  }

  public heal(amount: number): void {
    if (amount <= 0 || this.health <= 0) return;
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  public revive(amount?: number): void {
    this.health =
      amount !== undefined
        ? Math.min(this.maxHealth, Math.max(1, Math.round(amount)))
        : this.maxHealth;
  }

  public setMaxHealth(nextMax: number): void {
    const safeMax = Math.max(50, Math.round(nextMax));
    const delta = safeMax - this.maxHealth;
    this.maxHealth = safeMax;
    if (delta > 0 && this.health > 0) {
      this.health = Math.min(this.maxHealth, this.health + delta);
    } else {
      this.health = Math.min(this.maxHealth, this.health);
    }
  }

  public teleportTo(x: number, y: number, z: number, yaw?: number): void {
    this.activeRide = null;
    this.character.root.visible = true;
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    if (yaw !== undefined) {
      this.facingYaw = yaw;
    }
    this.isGrounded = false;
    this.character.root.position.copy(this.position);
    this.character.root.rotation.y = this.facingYaw;
  }

  public setWorldBounds(bounds?: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }): void {
    this.worldBounds = bounds ?? WORLD_COUNTRY_BOUNDS;
  }

  public setMaxFlightAltitude(maxY?: number): void {
    this.maxFlightAltitude = maxY ?? FLIGHT_MAX_ALTITUDE;
  }

  public setCutsceneLock(active: boolean, floatingInTank = false): void {
    this.cutsceneLock.active = active;
    this.cutsceneLock.floatingInTank = floatingInTank;
    if (active) {
      this.clearInputs();
      this.velocity.set(0, 0, 0);
    }
  }

  public getInputState(): Readonly<InputState> {
    return this.input;
  }

  public getCombinedMoveFlags(): {
    hasHorizMove: boolean;
    jump: boolean;
    descend: boolean;
    sprint: boolean;
    moveMagnitude: number;
  } {
    const kbZ = Number(this.input.forward) - Number(this.input.backward);
    const kbX = Number(this.input.right) - Number(this.input.left);
    const moveZ = THREE.MathUtils.clamp(kbZ + this.touchMoveY, -1, 1);
    const moveX = THREE.MathUtils.clamp(kbX + this.touchMoveX, -1, 1);
    const mag = Math.min(1, Math.hypot(moveX, moveZ));
    return {
      hasHorizMove: mag > 0.02,
      jump: this.input.jump || this.touchJump,
      descend: this.input.descend || this.touchDescend,
      sprint: this.input.sprint || this.touchStickSprint || this.touchSprintToggle,
      moveMagnitude: mag,
    };
  }

  public setTouchMove(x: number, y: number, stickEdgeSprint = false): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
    this.touchStickSprint = stickEdgeSprint;
  }

  public setTouchJump(pressed: boolean): void {
    if (pressed && !this.touchJump) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    }
    this.touchJump = pressed;
  }

  public setTouchDescend(pressed: boolean): void {
    this.touchDescend = pressed;
  }

  public setTouchSprint(pressed: boolean): void {
    this.touchSprintToggle = pressed;
  }

  public setFlightState(state: FlightPhysicsState): void {
    this.flightState = state;
  }

  public isFlying(): boolean {
    return this.flightState.isFlying;
  }

  public isRiding(): boolean {
    return this.activeRide !== null;
  }

  public getActiveRide(): ActiveRideProvider | null {
    return this.activeRide;
  }

  public getRideChaseDistance(): number {
    return this.rideChaseDistance;
  }

  public getFlightBankRoll(): number {
    return this.flightBankRoll;
  }

  public getFlightPitchSlope(): number {
    return this.flightPitchSlope;
  }

  public hasForwardMoveInput(): boolean {
    return this.input.forward || this.touchMoveY > 0.25;
  }

  public isCrouching(): boolean {
    return (
      !this.flightState.isFlying &&
      this.isGrounded &&
      (this.input.descend || this.touchDescend)
    );
  }

  public isDashing(): boolean {
    return !this.flightState.isFlying && this.dashTimer > 0;
  }

  public isDodging(): boolean {
    return (
      this.isDashing() ||
      this.wingRollTimer > 0 ||
      (this.flightState.isFlying && this.flightState.isFastFlight)
    );
  }

  public isWingRolling(): boolean {
    return this.wingRollTimer > 0;
  }

  public consumeDashTriggered(): boolean {
    if (!this.dashJustTriggered) return false;
    this.dashJustTriggered = false;
    return true;
  }

  public triggerGroundDash(cameraYaw?: number): boolean {
    if (this.flightState.isFlying || this.cutsceneLock.active || this.activeRide) return false;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    if (this.stamina < 6) return false;

    const kbZ = Number(this.input.forward) - Number(this.input.backward);
    const kbX = Number(this.input.right) - Number(this.input.left);
    const moveZ = THREE.MathUtils.clamp(kbZ + this.touchMoveY, -1, 1);
    const moveX = THREE.MathUtils.clamp(kbX + this.touchMoveX, -1, 1);

    if (Math.hypot(moveX, moveZ) > 0.1 && cameraYaw !== undefined) {
      const fx = -Math.sin(cameraYaw);
      const fz = -Math.cos(cameraYaw);
      const rx = Math.cos(cameraYaw);
      const rz = -Math.sin(cameraYaw);
      this.dashDir.set(fx * moveZ + rx * moveX, 0, fz * moveZ + rz * moveX).normalize();
    } else {
      this.dashDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw)).normalize();
    }

    this.facingYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    this.dashTimer = GROUND_DASH_DURATION;
    this.dashCooldown = GROUND_DASH_COOLDOWN;
    this.dashJustTriggered = true;
    this.stamina = Math.max(0, this.stamina - GROUND_DASH_STAMINA_COST);
    this.velocity.x = this.dashDir.x * GROUND_DASH_SPEED;
    this.velocity.z = this.dashDir.z * GROUND_DASH_SPEED;
    this.sound?.playTurnBoost();
    return true;
  }

  public startRide(ride: ActiveRideProvider): void {
    this.activeRide = ride;
    this.clearInputs();
    this.character.root.visible = false;
    const info = ride.getRideInfo();
    const pose = ride.getSeatPose(info.cameraMode, _seatPos, this.rideLookDir);
    this.rideChaseDistance = pose.chaseDistance;
    this.facingYaw = pose.vehicleYaw;
    this.position.copy(_seatPos);
    this.velocity.set(
      Math.sin(pose.vehicleYaw) * info.speedMs,
      0,
      Math.cos(pose.vehicleYaw) * info.speedMs,
    );
  }

  public disembarkRide(): { inAir: boolean } {
    if (!this.activeRide) return { inAir: false };
    const ride = this.activeRide;
    const isSafe = ride.getSafeDisembarkPosition(_disembarkPos);
    this.activeRide = null;
    this.character.root.visible = true;

    if (isSafe) {
      this.position.copy(_disembarkPos);
      this.velocity.set(0, 0, 0);
      this.isGrounded = true;
    } else {
      this.position.set(this.position.x, this.position.y - 2.2, this.position.z);
      this.velocity.set(0, 0, 0);
      this.isGrounded = false;
    }

    const terrainY = this.collisionWorld.findGroundHeight(
      this.position.x,
      this.position.z,
      0.35,
      this.position.y + 1.5,
    );
    const inAir = !isSafe && this.position.y > terrainY + 4.5;
    this.character.root.position.copy(this.position);
    return { inAir };
  }

  public triggerTakeOffImpulse(impulseY = 6.8): void {
    this.isGrounded = false;
    this.velocity.y = Math.max(this.velocity.y, impulseY);
  }

  public faceCameraAim(cameraYaw: number, duration = 0.25): void {
    // Character local +Z is forward; camera forward is (-sin(cameraYaw), -cos(cameraYaw))
    this.aimTargetYaw = cameraYaw + Math.PI;
    this.aimFaceTimer = Math.max(this.aimFaceTimer, duration);
  }

  public handleKeyDown(code: string): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft': {
        if (!this.input.left && this.flightState.isFlying && this.wingRollCooldown <= 0) {
          const now = performance.now();
          if (now - this.lastTapATime < 280) {
            this.wingRollTimer = 0.34;
            this.wingRollCooldown = 0.85;
            this.wingRollDir = -1;
            this.sound?.playWingRoll();
            this.onWingRoll?.();
          }
          this.lastTapATime = now;
        }
        this.input.left = true;
        break;
      }
      case 'KeyD':
      case 'ArrowRight': {
        if (!this.input.right && this.flightState.isFlying && this.wingRollCooldown <= 0) {
          const now = performance.now();
          if (now - this.lastTapDTime < 280) {
            this.wingRollTimer = 0.34;
            this.wingRollCooldown = 0.85;
            this.wingRollDir = 1;
            this.sound?.playWingRoll();
            this.onWingRoll?.();
          }
          this.lastTapDTime = now;
        }
        this.input.right = true;
        break;
      }
      case 'ShiftLeft':
      case 'ShiftRight':
        if (!this.input.sprint && !this.flightState.isFlying && this.dashCooldown <= 0) {
          this.pendingDashTrigger = true;
        }
        this.input.sprint = true;
        break;
      case 'Space':
        if (!this.input.jump) {
          if (this.isLedgeGrabbing) {
            // Pop up onto the ledge!
            this.isLedgeGrabbing = false;
            this.ledgeGrabCooldown = 0.6;
            this.position.y = this.ledgeTopY + 0.1;
            this.velocity.set(Math.sin(this.facingYaw) * 4.5, 5.2, Math.cos(this.facingYaw) * 4.5);
            this.sound?.playLandThud(4);
          }
          this.jumpBufferTimer = JUMP_BUFFER_TIME;
        }
        this.input.jump = true;
        break;
      case 'ControlLeft':
      case 'ControlRight':
      case 'KeyC':
        if (this.isLedgeGrabbing) {
          this.isLedgeGrabbing = false;
          this.ledgeGrabCooldown = 0.45;
        }
        this.input.descend = true;
        break;
    }
  }

  public handleKeyUp(code: string): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = false;
        break;
      case 'Space':
        this.input.jump = false;
        break;
      case 'ControlLeft':
      case 'ControlRight':
      case 'KeyC':
        this.input.descend = false;
        break;
    }
  }

  public clearInputs(): void {
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.sprint = false;
    this.input.jump = false;
    this.input.descend = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchStickSprint = false;
    this.touchSprintToggle = false;
    this.touchJump = false;
    this.touchDescend = false;
    this.moveInputMagnitude = 0;
    this.dashTimer = 0;
    this.pendingDashTrigger = false;
  }

  private pendingDashTrigger = false;

  public update(
    delta: number,
    cameraYaw: number,
    abilityAnim?: AbilityAnimationState,
    cameraPitch = 0,
  ): void {
    const dt = Math.min(delta, 0.05);

    if (this.activeRide) {
      const info = this.activeRide.getRideInfo();
      const pose = this.activeRide.getSeatPose(
        info.cameraMode,
        _seatPos,
        this.rideLookDir,
      );
      this.rideChaseDistance = pose.chaseDistance;
      this.position.copy(_seatPos);
      this.facingYaw = pose.vehicleYaw;
      this.velocity.set(
        Math.sin(pose.vehicleYaw) * info.speedMs,
        0,
        Math.cos(pose.vehicleYaw) * info.speedMs,
      );
      this.isGrounded = true;
      this.character.root.visible = false;
      this.stamina = Math.min(this.maxStamina, this.stamina + 20 * dt);
      return;
    }
    this.character.root.visible = true;

    if (this.cutsceneLock.active) {
      this.velocity.set(0, 0, 0);
      this.isGrounded = !this.cutsceneLock.floatingInTank;
      this.character.root.position.copy(this.position);
      this.character.root.rotation.y = this.facingYaw;
      this.character.updateAnimation(
        dt,
        0,
        WALK_SPEED,
        this.isGrounded,
        0,
        this.cutsceneLock.floatingInTank ? 1.5 : 0,
        {
          isFlying: this.cutsceneLock.floatingInTank,
          isFastFlight: false,
          isChannelingTelekinesis: false,
          lightningCastTimer: 0,
          isCrouching: false,
        },
      );
      return;
    }

    // 1. Compute camera-relative movement vector on XZ plane
    _forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    _right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));

    const kbZ = Number(this.input.forward) - Number(this.input.backward);
    const kbX = Number(this.input.right) - Number(this.input.left);
    const moveZ = THREE.MathUtils.clamp(kbZ + this.touchMoveY, -1, 1);
    const moveX = THREE.MathUtils.clamp(kbX + this.touchMoveX, -1, 1);

    _wishDir.set(0, 0, 0);
    if (Math.abs(moveZ) > 0.001) _wishDir.addScaledVector(_forward, moveZ);
    if (Math.abs(moveX) > 0.001) _wishDir.addScaledVector(_right, moveX);
    const rawWishLen = _wishDir.length();
    this.moveInputMagnitude = Math.min(1, rawWishLen);
    const hasMoveInput = this.moveInputMagnitude > 0.015;
    if (hasMoveInput) {
      _wishDir.divideScalar(rawWishLen);
    }

    if (this.aimFaceTimer > 0) {
      this.aimFaceTimer = Math.max(0, this.aimFaceTimer - dt);
    }

    const wasGrounded = this.isGrounded;
    const preLandingVy = this.velocity.y;
    const preStepY = this.position.y;

    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    }
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    }
    if (this.pendingDashTrigger) {
      this.pendingDashTrigger = false;
      if (!this.flightState.isFlying) {
        this.triggerGroundDash(cameraYaw);
      }
    }

    if (this.flightState.isFlying) {
      this.dashTimer = 0;
      this.updateFlightPhysics(dt, hasMoveInput, moveZ, moveX, cameraPitch);
    } else if (this.inWaterContext) {
      this.dashTimer = 0;
      this.flightBankRoll = THREE.MathUtils.damp(this.flightBankRoll, 0, 8, dt);
      this.flightPitchSlope = THREE.MathUtils.damp(this.flightPitchSlope, 0, 8, dt);
      this.updateSwimPhysics(dt, hasMoveInput);
    } else {
      this.flightBankRoll = THREE.MathUtils.damp(this.flightBankRoll, 0, 10, dt);
      this.flightPitchSlope = THREE.MathUtils.damp(this.flightPitchSlope, 0, 10, dt);
      this.updateGroundPhysics(dt, hasMoveInput);
    }

    if (this.skywaySafetyNet && this.skywaySafetyNet(this.position, preStepY, this.velocity)) {
      this.isGrounded = true;
      this.currentGroundY = this.position.y;
    }

    if (!wasGrounded && this.isGrounded && !this.flightState.isFlying && preLandingVy < -3.6) {
      this.sound?.playLandThud(Math.abs(preLandingVy));
      this.footstepDistAccum = 0;
    }

    // Smoothly rotate character toward movement or ability aim direction
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isGrounded && !this.flightState.isFlying && horizSpeed > 0.75 && this.sound) {
      const isSprinting = horizSpeed > WALK_SPEED + 1.2;
      const stepStride = isSprinting ? 1.85 : 1.38;
      this.footstepDistAccum += horizSpeed * dt;
      if (this.footstepDistAccum >= stepStride) {
        this.footstepDistAccum -= stepStride;
        const terrainY = this.collisionWorld.getTerrainY(this.position.x, this.position.z);
        const regId = getRegionAtPosition(this.position.x, this.position.z).id;
        const onNaturalGround =
          Math.abs(this.position.y - terrainY) < 0.14 &&
          (regId === 'suburbs' ||
            regId === 'rural' ||
            regId === 'mountain' ||
            regId === 'desert' ||
            regId === 'coastal');
        this.sound.playFootstep(onNaturalGround, isSprinting);
      }
    } else if (!this.isGrounded || horizSpeed <= 0.75) {
      this.footstepDistAccum = 0;
    }
    if (this.aimFaceTimer > 0 && (!hasMoveInput || !this.flightState.isFlying)) {
      const diff = shortestAngleDiff(this.facingYaw, this.aimTargetYaw);
      this.facingYaw += diff * (1 - Math.exp(-18 * dt));
    } else if (hasMoveInput && horizSpeed > 0.25) {
      const targetYaw = Math.atan2(_wishDir.x, _wishDir.z);
      const diff = shortestAngleDiff(this.facingYaw, targetYaw);
      const turnRate = this.flightState.isFlying ? 10 : 14;
      this.facingYaw += diff * (1 - Math.exp(-turnRate * dt));
    }

    const isGroundedCrouch =
      !this.flightState.isFlying &&
      this.isGrounded &&
      (this.input.descend || this.touchDescend);

    // Update visual rig & procedural animation
    this.character.root.position.copy(this.position);
    this.character.root.rotation.y = this.facingYaw;

    const lookYawOffset = shortestAngleDiff(this.facingYaw, cameraYaw + Math.PI);
    const heightAboveGround = Math.max(0, this.position.y - this.currentGroundY);
    if (abilityAnim) {
      abilityAnim.isCrouching = isGroundedCrouch;
      abilityAnim.lookYawOffset = abilityAnim.lookYawOffset ?? lookYawOffset;
      abilityAnim.flightPitchSlope = this.flightPitchSlope;
      abilityAnim.flightBankRoll = this.flightBankRoll;
    }
    this.character.updateAnimation(
      dt,
      horizSpeed,
      this.flightState.isFlying ? FLIGHT_FAST_SPEED : SPRINT_SPEED,
      this.isGrounded,
      this.velocity.y,
      heightAboveGround,
      abilityAnim,
    );
  }

  private updateFlightPhysics(
    dt: number,
    hasMoveInput: boolean,
    moveZ: number,
    moveX: number,
    cameraPitch: number,
  ): void {
    // Stamina gently regenerates during flight
    this.stamina = Math.min(this.maxStamina, this.stamina + 18 * dt);

    if (this.flightTurnBoostTimer > 0) {
      this.flightTurnBoostTimer = Math.max(0, this.flightTurnBoostTimer - dt);
    }
    if (this.flightTurnBoostCooldown > 0) {
      this.flightTurnBoostCooldown = Math.max(0, this.flightTurnBoostCooldown - dt);
    }

    const speedMult =
      this.flightState.speedMultiplier *
      (this.flightTurnBoostTimer > 0 ? 1.24 : 1.0) *
      this.externalMoveSpeedMult;
    const rawSlopeY = -Math.sin(cameraPitch);
    // Deadzone around level horizon so flying straight does not accidentally drift up/down
    const aimSlopeY =
      Math.abs(rawSlopeY) < 0.065
        ? 0
        : (rawSlopeY - Math.sign(rawSlopeY) * 0.065) / 0.935;
    const cosAim = Math.max(0.35, Math.sqrt(Math.max(0.12, 1 - aimSlopeY * aimSlopeY)));

    const maxBaseSpeed =
      (this.flightState.isFastFlight ? FLIGHT_FAST_SPEED : FLIGHT_CRUISE_SPEED) *
      speedMult;
    const horizEnvelope = hasMoveInput
      ? Math.max(0.45, THREE.MathUtils.lerp(1.0, cosAim, Math.abs(moveZ)))
      : 1;
    const maxHorizSpeed = maxBaseSpeed * horizEnvelope;

    // Carve Turn Boost on sharp directional turns while flying at speed
    const preHorizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    let turnDiff = 0;
    if (hasMoveInput) {
      const wishYaw = Math.atan2(_wishDir.x, _wishDir.z);
      turnDiff = shortestAngleDiff(this.facingYaw, wishYaw);
      if (preHorizSpeed > 0.5) {
        const dot =
          (_wishDir.x * this.velocity.x + _wishDir.z * this.velocity.z) / preHorizSpeed;
        if (
          preHorizSpeed >= 9.0 &&
          dot < 0.32 &&
          this.flightTurnBoostCooldown <= 0
        ) {
          this.flightTurnBoostTimer = 0.42;
          this.flightTurnBoostCooldown = 1.25;
          const surge = Math.max(preHorizSpeed * 1.15, maxBaseSpeed * 1.05);
          this.velocity.x = _wishDir.x * surge;
          this.velocity.z = _wishDir.z * surge;
          this.flightState.onTurnBoost?.(this.position, _wishDir);
        }
      }
    }

    if (this.wingRollCooldown > 0) this.wingRollCooldown = Math.max(0, this.wingRollCooldown - dt);
    if (this.wingRollTimer > 0) this.wingRollTimer = Math.max(0, this.wingRollTimer - dt);
    if (this.ledgeGrabCooldown > 0) this.ledgeGrabCooldown = Math.max(0, this.ledgeGrabCooldown - dt);

    // Ledge grab hold while near rooftop edge
    if (this.isLedgeGrabbing) {
      this.velocity.set(0, 0, 0);
      this.flightBankRoll = THREE.MathUtils.damp(this.flightBankRoll, 0, 12, dt);
      this.flightPitchSlope = THREE.MathUtils.damp(this.flightPitchSlope, 0, 12, dt);
      return;
    }

    const analogScale = hasMoveInput ? Math.max(0.25, this.moveInputMagnitude) : 0;
    const accel = hasMoveInput ? FLIGHT_ACCEL : FLIGHT_DECEL;
    const targetVx = _wishDir.x * maxHorizSpeed * analogScale;
    const targetVz = _wishDir.z * maxHorizSpeed * analogScale;
    const hBlend = 1 - Math.exp(-accel * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, hBlend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, hBlend);

    // Wing roll lateral dodge impulse
    if (this.wingRollTimer > 0) {
      this.velocity.x += _right.x * this.wingRollDir * 32 * dt;
      this.velocity.z += _right.z * this.wingRollDir * 32 * dt;
    }

    // 3D Camera-aimed pitch climb/dive (W + look up/down) + Space / C overrides
    const jumpHeld = this.input.jump || this.touchJump;
    const descendHeld = this.input.descend || this.touchDescend;
    const verticalInput = Number(jumpHeld) - Number(descendHeld);
    const vertBoost = this.flightState.isFastFlight ? 1.35 : 1.0;

    // Hover-brake: releasing all movement & vertical keys stops cleanly into a smooth hover
    if (!hasMoveInput && verticalInput === 0 && this.wingRollTimer <= 0) {
      const brake = Math.exp(-9.5 * dt);
      this.velocity.x *= brake;
      this.velocity.y *= brake;
      this.velocity.z *= brake;
      if (this.velocity.lengthSq() < 0.04) this.velocity.set(0, 0, 0);
    }

    // Dive trick: pressing C while flying fast and high begins a high-speed dive!
    const heightAbove = Math.max(0, this.position.y - this.currentGroundY);
    if (descendHeld && (this.flightState.isFastFlight || preHorizSpeed > 10.5) && heightAbove > 7.0) {
      this.isDiving = true;
    } else if (!descendHeld && this.velocity.y > -6) {
      this.isDiving = false;
    }

    let targetVy = this.isDiving
      ? -30
      : verticalInput * FLIGHT_VERTICAL_SPEED * speedMult * vertBoost;
    if (!this.isDiving && Math.abs(moveZ) > 0.05 && Math.abs(aimSlopeY) > 0.01) {
      const directionalVy = moveZ * aimSlopeY * maxBaseSpeed * 0.92;
      targetVy =
        verticalInput !== 0 ? targetVy * 0.65 + directionalVy * 0.55 : directionalVy;
    }

    if (this.flightState.isTakingOff && verticalInput >= 0) {
      targetVy = Math.max(targetVy, 4.8);
    }

    const vBlend = 1 - Math.exp((this.isDiving ? -12 : -8.5) * dt);
    this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, targetVy, vBlend);

    // Thin Air drag & soft Stratosphere flight ceiling (gentle downward pull, heavy controls)
    let softPullRatio = 0;
    if (this.position.y > this.softCeilingStartY) {
      softPullRatio = THREE.MathUtils.clamp(
        (this.position.y - this.softCeilingStartY) /
          Math.max(1, this.maxFlightAltitude - this.softCeilingStartY),
        0,
        1,
      );
      if (this.velocity.y > 0) {
        this.velocity.y *= 1 - softPullRatio * 0.45;
      }
      this.velocity.y -= softPullRatio * this.softCeilingPull * dt * (1.2 + softPullRatio * 1.4);
    }
    this.softCeilingPullActive = softPullRatio;

    const airMult = THREE.MathUtils.clamp(this.thinAirSpeedMult * (this.input.sprint ? this.thinAirBoostMult : 1.0), 0.35, 1.0);
    if (airMult < 0.999) {
      this.velocity.multiplyScalar(1 - (1 - airMult) * Math.min(1, dt * 6));
    }

    // Subtle hurricane crosswind buffeting while airborne
    if (this.externalWindX !== 0 || this.externalWindZ !== 0) {
      this.velocity.x += this.externalWindX * dt;
      this.velocity.z += this.externalWindZ * dt;
    }

    // Cap maximum flight speed cleanly across 3D axes & clamp max downward dive speed
    if (this.velocity.y < -30) this.velocity.y = -30;
    const totalSpeed = this.velocity.length();
    const maxCap = (this.isDiving ? 32 : FLIGHT_FAST_SPEED * speedMult * 1.2) * this.thinAirSpeedMult;
    if (totalSpeed > maxCap) {
      this.velocity.multiplyScalar(maxCap / totalSpeed);
    }

    const rollAnim =
      this.wingRollTimer > 0
        ? this.wingRollDir * Math.sin((this.wingRollTimer / 0.34) * Math.PI * 2) * 1.65
        : THREE.MathUtils.clamp(-turnDiff * 0.34 - moveX * 0.24, -0.52, 0.52);
    this.flightBankRoll = THREE.MathUtils.damp(this.flightBankRoll, rollAnim, this.wingRollTimer > 0 ? 22 : 10, dt);
    this.flightPitchSlope = THREE.MathUtils.damp(
      this.flightPitchSlope,
      this.isDiving
        ? -0.95
        : totalSpeed > 1.5
          ? THREE.MathUtils.clamp(this.velocity.y / totalSpeed, -0.95, 0.95)
          : 0,
      9,
      dt,
    );

    const totalDx = this.velocity.x * dt;
    const totalDy = this.velocity.y * dt;
    const totalDz = this.velocity.z * dt;
    const maxStepComp = Math.max(
      Math.abs(totalDx),
      Math.abs(totalDy),
      Math.abs(totalDz),
    );
    const substeps = Math.min(12, Math.max(1, Math.ceil(maxStepComp / 0.28)));
    const invSteps = 1 / substeps;
    let lastGroundY = this.currentGroundY;
    let anyGrounded = false;

    for (let s = 0; s < substeps; s++) {
      this.position.x = THREE.MathUtils.clamp(
        this.position.x + totalDx * invSteps,
        this.worldBounds.minX + 1.0,
        this.worldBounds.maxX - 1.0,
      );
      this.position.y += totalDy * invSteps;
      this.position.z = THREE.MathUtils.clamp(
        this.position.z + totalDz * invSteps,
        this.worldBounds.minZ + 1.0,
        this.worldBounds.maxZ - 1.0,
      );

      if (this.position.y > this.maxFlightAltitude) {
        this.position.y = this.maxFlightAltitude;
        if (this.velocity.y > 0) this.velocity.y = 0;
      }

      // Solid building & surface collision resolution while flying
      const res = this.collisionWorld.resolveCharacter(
        this.position,
        this.velocity,
        PLAYER_RADIUS,
        PLAYER_HEIGHT,
        0.06,
        false,
        false,
      );
      lastGroundY = res.groundY;
      if (res.isGrounded) {
        anyGrounded = true;
      }
    }

    this.currentGroundY = lastGroundY;
    this.isGrounded = anyGrounded;

    // Land from a dive -> charges next Blaze Fist or Quake!
    if (anyGrounded && this.isDiving) {
      this.isDiving = false;
      this.onDiveLanded?.();
    }

    // Land cleanly when descending onto ground or a building rooftop
    if (anyGrounded && descendHeld && !this.flightState.isTakingOff) {
      this.flightState.onLandedFromDescend?.();
    }

    // Lightweight Ledge Grab check when moving toward a wall edge while airborne
    if (!anyGrounded && this.ledgeGrabCooldown <= 0 && !this.isDiving && hasMoveInput) {
      const probeX = this.position.x + Math.sin(this.facingYaw) * 0.85;
      const probeZ = this.position.z + Math.cos(this.facingYaw) * 0.85;
      const wallTop = this.collisionWorld.findGroundHeight(probeX, probeZ, 0.28, this.position.y + 2.3);
      if (wallTop > this.position.y + 0.5 && wallTop < this.position.y + 2.1) {
        this.isLedgeGrabbing = true;
        this.ledgeTopY = wallTop;
        this.position.y = wallTop - 1.5;
        this.velocity.set(0, 0, 0);
        this.sound?.playLedgeGrab();
      }
    }
  }

  private updateSwimPhysics(dt: number, hasMoveInput: boolean): void {
    const sw = BALANCE.bay.swimming;
    const sprintHeld = this.input.sprint || this.touchStickSprint || this.touchSprintToggle;
    const jumpHeld = this.input.jump || this.touchJump;
    const descendHeld = this.input.descend || this.touchDescend;
    const maxSurfaceY = this.waterSurfaceY + sw.surfaceOffset;

    if (this.ledgeGrabCooldown > 0) this.ledgeGrabCooldown = Math.max(0, this.ledgeGrabCooldown - dt);

    // Ledge grab hold onto docks / pilings / barges while climbing out of water
    if (this.isLedgeGrabbing) {
      this.velocity.set(0, 0, 0);
      if (jumpHeld) {
        this.position.y = this.ledgeTopY + 0.15;
        this.position.x += Math.sin(this.facingYaw) * 0.65;
        this.position.z += Math.cos(this.facingYaw) * 0.65;
        this.isLedgeGrabbing = false;
        this.inWaterContext = false;
        this.ledgeGrabCooldown = 0.65;
      }
      return;
    }

    const speed = (sprintHeld && hasMoveInput ? sw.fastSwimSpeed : sw.swimSpeed) * this.externalMoveSpeedMult;
    const blend = 1 - Math.exp(-(hasMoveInput ? sw.accel : sw.drag) * dt);
    const targetVx = (hasMoveInput ? _wishDir.x * speed : 0) + this.externalWindX * 0.55;
    const targetVz = (hasMoveInput ? _wishDir.z * speed : 0) + this.externalWindZ * 0.55;
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, blend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, blend);

    // Vertical control: Space rises, C dives, empty breath pushes gently to surface (non-fatal)
    const verticalInput = Number(jumpHeld) - Number(descendHeld);
    let targetVy = verticalInput * sw.verticalSpeed;
    if (this.breathPushUpActive) {
      targetVy = sw.surfacePushSpeed;
    } else if (verticalInput === 0) {
      targetVy = this.position.y < maxSurfaceY ? (maxSurfaceY - this.position.y) * 0.45 : -0.6;
    }
    this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, targetVy, 1 - Math.exp(-6.5 * dt));

    this.position.x = THREE.MathUtils.clamp(
      this.position.x + this.velocity.x * dt,
      this.worldBounds.minX + 1.0,
      this.worldBounds.maxX - 1.0,
    );
    this.position.y += this.velocity.y * dt;
    this.position.z = THREE.MathUtils.clamp(
      this.position.z + this.velocity.z * dt,
      this.worldBounds.minZ + 1.0,
      this.worldBounds.maxZ - 1.0,
    );

    const res = this.collisionWorld.resolveCharacter(
      this.position,
      this.velocity,
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
      0.32,
      false,
      false,
    );

    // Clamp cleanly between seabed floor and water surface bob
    const minY = this.waterSeabedY + 0.1;
    if (this.position.y < minY) {
      this.position.y = minY;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }
    if (this.position.y > maxSurfaceY && !jumpHeld) {
      this.position.y = maxSurfaceY;
      if (this.velocity.y > 0) this.velocity.y = 0;
    } else if (this.position.y > this.waterSurfaceY + 0.25) {
      this.position.y = this.waterSurfaceY + 0.25;
      if (this.velocity.y > 0) this.velocity.y = 0;
    }

    this.currentGroundY = res.groundY;
    this.isGrounded = false;
    this.stamina = Math.min(this.maxStamina, this.stamina + 14 * dt);

    // Reuse existing ledge grab to exit water onto docks, piers, barges & rock ledges
    if (this.ledgeGrabCooldown <= 0 && (hasMoveInput || jumpHeld) && this.position.y >= maxSurfaceY - 0.9) {
      const probeX = this.position.x + Math.sin(this.facingYaw) * 0.95;
      const probeZ = this.position.z + Math.cos(this.facingYaw) * 0.95;
      const ledgeY = this.collisionWorld.findGroundHeight(probeX, probeZ, 0.3, this.waterSurfaceY + 2.8);
      if (ledgeY > this.waterSurfaceY + 0.35 && ledgeY < this.waterSurfaceY + 2.8) {
        this.isLedgeGrabbing = true;
        this.ledgeTopY = ledgeY;
        this.position.y = ledgeY - 1.35;
        this.velocity.set(0, 0, 0);
        this.sound?.playLedgeGrab();
      }
    }
  }

  private updateGroundPhysics(dt: number, hasMoveInput: boolean): void {
    if (this.staminaLockoutTimer > 0) {
      this.staminaLockoutTimer = Math.max(0, this.staminaLockoutTimer - dt);
    }

    const descendHeld = this.input.descend || this.touchDescend;
    const sprintHeld =
      this.input.sprint || this.touchStickSprint || this.touchSprintToggle;
    const isCrouching = this.isGrounded && descendHeld;
    const wantsSprint =
      !isCrouching &&
      sprintHeld &&
      hasMoveInput &&
      this.staminaLockoutTimer <= 0;
    const isSprinting = wantsSprint && this.stamina > 0.5;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 18 * dt);
      if (this.stamina <= 0.01) {
        this.staminaLockoutTimer = 0.8;
      }
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 24 * dt);
    }

    const analogSpeedFactor = hasMoveInput
      ? Math.max(0.24, this.moveInputMagnitude)
      : 0;
    const targetSpeed = hasMoveInput
      ? (isCrouching
          ? WALK_SPEED * 0.54 * analogSpeedFactor
          : isSprinting
            ? SPRINT_SPEED
            : WALK_SPEED * analogSpeedFactor) * this.externalMoveSpeedMult
      : 0;

    const accel = this.isGrounded
      ? hasMoveInput
        ? GROUND_ACCEL
        : GROUND_DECEL
      : hasMoveInput
        ? AIR_ACCEL
        : 2.0;

    if (this.dashTimer > 0) {
      const dashBlend = 0.45 + 0.55 * (this.dashTimer / GROUND_DASH_DURATION);
      this.velocity.x = this.dashDir.x * GROUND_DASH_SPEED * dashBlend;
      this.velocity.z = this.dashDir.z * GROUND_DASH_SPEED * dashBlend;
    } else {
      const targetVx = _wishDir.x * targetSpeed;
      const targetVz = _wishDir.z * targetSpeed;
      const blend = 1 - Math.exp(-accel * dt);
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, blend);
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, blend);
    }

    if (
      !hasMoveInput &&
      this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z <
        0.01
    ) {
      this.velocity.x = 0;
      this.velocity.z = 0;
    }

    if (this.isGrounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velocity.y = JUMP_SPEED;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    }

    if (!this.isGrounded) {
      this.velocity.y = Math.max(-30, this.velocity.y - GRAVITY * dt);
    }

    const totalDx = this.velocity.x * dt;
    const totalDy = this.velocity.y * dt;
    const totalDz = this.velocity.z * dt;
    const maxStepComp = Math.max(
      Math.abs(totalDx),
      Math.abs(totalDy),
      Math.abs(totalDz),
    );
    const substeps = Math.min(12, Math.max(1, Math.ceil(maxStepComp / 0.28)));
    const invSteps = 1 / substeps;

    for (let s = 0; s < substeps; s++) {
      this.position.x = THREE.MathUtils.clamp(
        this.position.x + totalDx * invSteps,
        this.worldBounds.minX + 1.0,
        this.worldBounds.maxX - 1.0,
      );
      this.position.y += totalDy * invSteps;
      this.position.z = THREE.MathUtils.clamp(
        this.position.z + totalDz * invSteps,
        this.worldBounds.minZ + 1.0,
        this.worldBounds.maxZ - 1.0,
      );

      const res = this.collisionWorld.resolveCharacter(
        this.position,
        this.velocity,
        PLAYER_RADIUS,
        PLAYER_HEIGHT,
        STEP_HEIGHT,
        this.isGrounded,
        false,
      );
      this.isGrounded = res.isGrounded;
      this.currentGroundY = res.groundY;
    }

    const localTerrain = this.collisionWorld.getTerrainY(
      this.position.x,
      this.position.z,
    );
    if (this.position.y < localTerrain - 14) {
      this.resetToSpawn();
    }
  }

  public getMovementState(): MovementState {
    if (this.activeRide) {
      return this.activeRide.getRideInfo().kind === 'car'
        ? 'Driving'
        : 'Riding Transit';
    }
    if (this.flightState.isFlying) {
      if (this.flightState.isTakingOff) return 'Taking Off';
      if (this.flightState.isFastFlight) return 'Fast Flight';
      const speed = this.velocity.length();
      return speed > 1.2 ? 'Flying' : 'Hovering';
    }
    if (!this.isGrounded) {
      return this.velocity.y >= 0 ? 'Jumping' : 'Falling';
    }
    if (this.input.descend || this.touchDescend) {
      return 'Crouching';
    }
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizSpeed < 0.3) return 'Idle';
    if (horizSpeed > WALK_SPEED + 1.2) return 'Sprinting';
    return 'Walking';
  }
}
