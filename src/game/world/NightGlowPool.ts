import * as THREE from 'three';
import { createGlowSpriteTexture } from '../materials/ProceduralTextures';

export interface NightGlowAnchor {
  x: number;
  y: number;
  z: number;
  groundY: number;
  colorHex: number;
  size: number;
  poolSize: number; // >0 draws soft ground pool under lamp
}

export interface HeadlightEmitter {
  x: number;
  y: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfLength: number;
  heightOffset?: number;
  colorHex?: number;
}

const MAX_HALO_INSTANCES = 120;
const MAX_POOL_INSTANCES = 88;
const GLOW_RANGE = 112;
const GLOW_RANGE_SQ = GLOW_RANGE * GLOW_RANGE;
const HEADLIGHT_RANGE_SQ = 92 * 92;

const _dummyPos = new THREE.Vector3();
const _dummyScale = new THREE.Vector3();
const _flatQuat = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  -Math.PI / 2,
);
const _yawQuat = new THREE.Quaternion();
const _streakQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _camQuat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _camFwd = new THREE.Vector3();

/**
 * Pooled instanced glow halos + ground pools/wet streaks for streetlights,
 * neon shop signs, and vehicle headlights at Dusk/Night & Rain
 * (zero extra real PointLights for 40-60 FPS),
 * plus a dedicated soft light pool around the player.
 */
export class NightGlowPool {
  public readonly root = new THREE.Group();

  private readonly glowTex: THREE.CanvasTexture;
  private readonly quadGeo: THREE.PlaneGeometry;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly groundPoolMat: THREE.MeshBasicMaterial;
  private readonly haloInst: THREE.InstancedMesh;
  private readonly groundPoolInst: THREE.InstancedMesh;

  // Soft player visibility light pool at night
  private readonly playerLight: THREE.PointLight;
  private readonly playerGroundMat: THREE.MeshBasicMaterial;
  private readonly playerGroundDisc: THREE.Mesh;

  private readonly candidateAnchors: NightGlowAnchor[] = [];
  private maxHalos = MAX_HALO_INSTANCES;
  private maxPools = MAX_POOL_INSTANCES;
  private haloCount = 0;
  private poolCount = 0;
  private camX = 0;
  private camZ = 0;
  private currentGlowWeight = 0;
  private currentRainWetness = 0;
  private currentBlackoutFactor = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'PhonixNightGlowPool';
    scene.add(this.root);

    this.glowTex = createGlowSpriteTexture();
    this.quadGeo = new THREE.PlaneGeometry(1, 1);

    this.haloMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false,
    });

    this.groundPoolMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });

    this.haloInst = new THREE.InstancedMesh(
      this.quadGeo,
      this.haloMat,
      MAX_HALO_INSTANCES,
    );
    this.haloInst.name = 'NightGlowHalos';
    this.haloInst.frustumCulled = false;
    this.haloInst.renderOrder = 4;
    this.haloInst.count = 0;
    this.haloInst.visible = false;
    this.root.add(this.haloInst);

    this.groundPoolInst = new THREE.InstancedMesh(
      this.quadGeo,
      this.groundPoolMat,
      MAX_POOL_INSTANCES,
    );
    this.groundPoolInst.name = 'NightGroundLightPools';
    this.groundPoolInst.frustumCulled = false;
    this.groundPoolInst.renderOrder = 2;
    this.groundPoolInst.count = 0;
    this.groundPoolInst.visible = false;
    this.root.add(this.groundPoolInst);

    // Player visibility soft light pool (1 cheap non-shadow-casting PointLight + ground disc)
    this.playerLight = new THREE.PointLight(0xc2ebff, 0, 17, 1.65);
    this.playerLight.castShadow = false;
    this.root.add(this.playerLight);

    this.playerGroundMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: 0xaadfff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.playerGroundDisc = new THREE.Mesh(this.quadGeo, this.playerGroundMat);
    this.playerGroundDisc.rotation.x = -Math.PI / 2;
    this.playerGroundDisc.scale.set(9.2, 9.2, 1);
    this.playerGroundDisc.renderOrder = 2;
    this.playerGroundDisc.visible = false;
    this.root.add(this.playerGroundDisc);
  }

  public setQualityBudget(maxHalos: number, maxPools: number): void {
    this.maxHalos = Math.max(16, Math.min(MAX_HALO_INSTANCES, Math.round(maxHalos)));
    this.maxPools = Math.max(8, Math.min(MAX_POOL_INSTANCES, Math.round(maxPools)));
  }

  public beginFrame(
    nightGlowWeight: number,
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    playerGroundY: number,
    isIndoors: boolean,
    rainWetness = 0,
    districtNeonHex = 0x00f0ff,
    blackoutFactor = 0,
  ): void {
    this.currentGlowWeight = THREE.MathUtils.clamp(nightGlowWeight, 0, 1);
    this.currentRainWetness = THREE.MathUtils.clamp(rainWetness, 0, 1);
    this.currentBlackoutFactor = THREE.MathUtils.clamp(blackoutFactor, 0, 1);
    this.haloCount = 0;
    this.poolCount = 0;
    this.candidateAnchors.length = 0;

    _camQuat.copy(camera.quaternion);
    camera.getWorldDirection(_camFwd);
    this.camX = camera.position.x;
    this.camZ = camera.position.z;

    // Wet roads and blackout darkness amplify streetlight & headlight pavement pools
    this.groundPoolMat.opacity =
      0.24 + this.currentRainWetness * 0.28 + this.currentBlackoutFactor * 0.26;

    // In blackout night keep player fill subtle so unlit areas stay dark until near lights
    const baseOutdoorIntensity = THREE.MathUtils.lerp(1.55, 0.45, this.currentBlackoutFactor);
    const outdoorPoolIntensity = isIndoors
      ? 0.16 * this.currentGlowWeight
      : baseOutdoorIntensity * this.currentGlowWeight;

    this.playerLight.position.set(
      playerPos.x - _camFwd.x * 1.15,
      playerPos.y + 2.35,
      playerPos.z - _camFwd.z * 1.15,
    );
    this.playerLight.distance = THREE.MathUtils.lerp(17, 11.5, this.currentBlackoutFactor);
    this.playerLight.intensity = outdoorPoolIntensity;

    if (!isIndoors && this.currentGlowWeight > 0.04) {
      this.playerGroundDisc.visible = true;
      this.playerGroundDisc.position.set(
        playerPos.x,
        Math.max(playerGroundY, playerPos.y - 0.1) + 0.05,
        playerPos.z,
      );
      this.playerGroundMat.color.setHex(0xcbeeff).lerp(
        _col.setHex(districtNeonHex),
        0.18,
      );
      this.playerGroundMat.opacity =
        (0.15 + this.currentRainWetness * 0.08) *
        this.currentGlowWeight *
        (1 - this.currentBlackoutFactor * 0.65);
    } else {
      this.playerGroundDisc.visible = false;
    }
  }

  public submitAnchor(
    x: number,
    y: number,
    z: number,
    groundY: number,
    colorHex: number,
    size: number,
    poolSize = 0,
  ): void {
    if (this.currentGlowWeight <= 0.03 && this.currentRainWetness <= 0.15) return;
    if (
      this.haloCount >= this.maxHalos &&
      (poolSize <= 0 || this.poolCount >= this.maxPools)
    ) {
      return;
    }

    const dx = x - this.camX;
    const dz = z - this.camZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > GLOW_RANGE_SQ) return;

    const dist = Math.sqrt(dSq);
    const fade = 1 - THREE.MathUtils.smoothstep(dist, GLOW_RANGE * 0.58, GLOW_RANGE);
    const activeGlow = Math.max(this.currentGlowWeight, this.currentRainWetness * 0.25);
    const strength = activeGlow * fade;
    if (strength <= 0.02) return;

    if (this.haloCount < this.maxHalos && this.currentGlowWeight > 0.03) {
      const slot = this.haloCount++;
      _dummyPos.set(x, y, z);
      _dummyScale.set(size, size, 1);
      _mat4.compose(_dummyPos, _camQuat, _dummyScale);
      this.haloInst.setMatrixAt(slot, _mat4);
      _col
        .setHex(colorHex)
        .multiplyScalar(
          this.currentGlowWeight * fade * (1 + this.currentBlackoutFactor * 0.35),
        );
      this.haloInst.setColorAt(slot, _col);
    }

    if (poolSize > 0 && this.poolCount < this.maxPools) {
      const pSlot = this.poolCount++;
      _dummyPos.set(x, groundY + 0.06, z);
      // Stretch ground light pool along camera view ray when roads are wet for cheap puddle streaks
      if (this.currentRainWetness > 0.05) {
        const viewAngle = Math.atan2(dx, dz);
        _yawQuat.setFromAxisAngle(_upAxis, viewAngle);
        _streakQuat.multiplyQuaternions(_yawQuat, _flatQuat);
        const stretch = 1 + this.currentRainWetness * 1.35;
        _dummyScale.set(poolSize * 0.92, poolSize * stretch, 1);
        _mat4.compose(_dummyPos, _streakQuat, _dummyScale);
      } else {
        _dummyScale.set(poolSize, poolSize, 1);
        _mat4.compose(_dummyPos, _flatQuat, _dummyScale);
      }
      this.groundPoolInst.setMatrixAt(pSlot, _mat4);
      _col
        .setHex(colorHex)
        .multiplyScalar(
          strength * (0.9 + this.currentRainWetness * 0.4 + this.currentBlackoutFactor * 0.48),
        );
      this.groundPoolInst.setColorAt(pSlot, _col);
    }
  }

  /**
   * Submits a blurred glow sprite beneath neon signs plus a wet streak pool on the pavement.
   */
  public submitSignGlow(
    x: number,
    y: number,
    z: number,
    groundY: number,
    colorHex: number,
    haloSize: number,
    streakWidth = 4.2,
  ): void {
    this.submitAnchor(
      x,
      y,
      z,
      groundY,
      colorHex,
      haloSize,
      streakWidth * (1 + this.currentRainWetness * 0.45),
    );
  }

  /**
   * Cheap fake vehicle neon underglow drawn into the pooled ground-pool InstancedMesh.
   */
  public submitUnderglow(
    x: number,
    groundY: number,
    z: number,
    colorHex: number,
    size = 3.2,
  ): void {
    const activeGlow = Math.max(this.currentGlowWeight, this.currentRainWetness * 0.25);
    if (activeGlow <= 0.04 || this.poolCount >= this.maxPools) return;

    const dx = x - this.camX;
    const dz = z - this.camZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > HEADLIGHT_RANGE_SQ) return;

    const dist = Math.sqrt(dSq);
    const fade = 1 - THREE.MathUtils.smoothstep(dist, 44, 84);
    const strength = activeGlow * fade * 0.85;
    if (strength <= 0.03) return;

    const pSlot = this.poolCount++;
    _dummyPos.set(x, groundY + 0.045, z);
    _dummyScale.set(size, size * 1.28, 1);
    _mat4.compose(_dummyPos, _flatQuat, _dummyScale);
    this.groundPoolInst.setMatrixAt(pSlot, _mat4);
    _col.setHex(colorHex).multiplyScalar(strength);
    this.groundPoolInst.setColorAt(pSlot, _col);
  }

  public submitHeadlights(emitter: HeadlightEmitter): void {
    if (this.currentGlowWeight <= 0.04) return;
    if (this.haloCount + 2 > this.maxHalos) return;

    const dx = emitter.x - this.camX;
    const dz = emitter.z - this.camZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > HEADLIGHT_RANGE_SQ) return;

    const dist = Math.sqrt(dSq);
    const fade = 1 - THREE.MathUtils.smoothstep(dist, 52, 88);
    const strength = this.currentGlowWeight * fade * 0.92;
    if (strength <= 0.03) return;

    const fwdX = Math.sin(emitter.yaw);
    const fwdZ = Math.cos(emitter.yaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const hy = emitter.y + (emitter.heightOffset ?? 0.64);
    const fx = emitter.x + fwdX * (emitter.halfLength + 0.14);
    const fz = emitter.z + fwdZ * (emitter.halfLength + 0.14);
    const lat = emitter.halfWidth * 0.62;
    const hex = emitter.colorHex ?? 0xe8f9ff;

    for (const side of [-1, 1]) {
      const slot = this.haloCount++;
      _dummyPos.set(fx + rightX * lat * side, hy, fz + rightZ * lat * side);
      _dummyScale.set(1.85, 1.35, 1);
      _mat4.compose(_dummyPos, _camQuat, _dummyScale);
      this.haloInst.setMatrixAt(slot, _mat4);
      _col.setHex(hex).multiplyScalar(strength * (1 + this.currentBlackoutFactor * 0.3));
      this.haloInst.setColorAt(slot, _col);
    }

    // Forward headlight road beam pool illuminating asphalt ahead of cars, buses & trains
    if (this.poolCount < this.maxPools) {
      const pSlot = this.poolCount++;
      const beamAhead = emitter.halfLength + 6.4;
      _dummyPos.set(
        emitter.x + fwdX * beamAhead,
        emitter.y + 0.08,
        emitter.z + fwdZ * beamAhead,
      );
      _yawQuat.setFromAxisAngle(_upAxis, emitter.yaw);
      _streakQuat.multiplyQuaternions(_yawQuat, _flatQuat);
      const beamW = Math.max(4.4, emitter.halfWidth * 3.8);
      const beamLen = Math.max(9.2, emitter.halfLength * 2.2 + 9.5);
      _dummyScale.set(beamW, beamLen, 1);
      _mat4.compose(_dummyPos, _streakQuat, _dummyScale);
      this.groundPoolInst.setMatrixAt(pSlot, _mat4);
      _col
        .setHex(0xfef9c3)
        .multiplyScalar(
          strength *
            (0.72 + this.currentBlackoutFactor * 0.88 + this.currentRainWetness * 0.28),
        );
      this.groundPoolInst.setColorAt(pSlot, _col);
    }
  }

  public flush(): void {
    const activeGlow = Math.max(this.currentGlowWeight, this.currentRainWetness * 0.25);
    if (this.currentGlowWeight <= 0.03 || this.haloCount === 0) {
      this.haloInst.visible = false;
      this.haloInst.count = 0;
    } else {
      this.haloInst.visible = true;
      this.haloInst.count = this.haloCount;
      this.haloInst.instanceMatrix.needsUpdate = true;
      if (this.haloInst.instanceColor) {
        this.haloInst.instanceColor.needsUpdate = true;
      }
    }

    if (activeGlow <= 0.03 || this.poolCount === 0) {
      this.groundPoolInst.visible = false;
      this.groundPoolInst.count = 0;
    } else {
      this.groundPoolInst.visible = true;
      this.groundPoolInst.count = this.poolCount;
      this.groundPoolInst.instanceMatrix.needsUpdate = true;
      if (this.groundPoolInst.instanceColor) {
        this.groundPoolInst.instanceColor.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.quadGeo.dispose();
    this.haloMat.dispose();
    this.groundPoolMat.dispose();
    this.playerGroundMat.dispose();
    this.glowTex.dispose();
  }
}
