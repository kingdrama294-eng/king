import * as THREE from 'three';

interface LightRequest {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
  decay: number;
  distSq: number;
}

const POOL_SIZE = 3;
const MAX_ACTIVE_RADIUS_SQ = 76 * 76;

/**
 * Shared pool of 3 non-shadow-casting PointLights for all open-world building interiors
 * (houses, shops, MCPD HQ, MCFD stations, underground garage, subway concourse).
 *
 * Lights remain mounted with visible = true and fade intensity to 0 when unused so Three.js
 * never triggers shader recompiles or compiles 16+ PointLight loops across city meshes.
 */
export class InteriorLightPool {
  private readonly lights: THREE.PointLight[] = [];
  private readonly requests: LightRequest[] = [];
  private requestCount = 0;
  private maxActiveLights = POOL_SIZE;
  private refX = 0;
  private refY = 0;
  private refZ = 0;

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < POOL_SIZE; i++) {
      const pt = new THREE.PointLight(0xffedd5, 0, 26, 1.4);
      pt.castShadow = false;
      pt.visible = true;
      pt.position.set(0, -50, 0);
      this.scene.add(pt);
      this.lights.push(pt);
    }
    for (let i = 0; i < 48; i++) {
      this.requests.push({
        x: 0,
        y: 0,
        z: 0,
        color: 0xffedd5,
        intensity: 0,
        distance: 24,
        decay: 1.4,
        distSq: 0,
      });
    }
  }

  public setMaxActiveLights(count: number): void {
    this.maxActiveLights = Math.max(0, Math.min(POOL_SIZE, Math.round(count)));
    for (let k = this.maxActiveLights; k < this.lights.length; k++) {
      this.lights[k].intensity = 0;
    }
  }

  public beginFrame(refPos: THREE.Vector3): void {
    this.refX = refPos.x;
    this.refY = refPos.y;
    this.refZ = refPos.z;
    this.requestCount = 0;
  }

  public submit(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    distance = 24,
    decay = 1.4,
  ): void {
    if (intensity <= 0.01) return;
    const dx = x - this.refX;
    const dy = y - this.refY;
    const dz = z - this.refZ;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq > MAX_ACTIVE_RADIUS_SQ) return;

    let slot = this.requests[this.requestCount];
    if (!slot) {
      slot = { x, y, z, color, intensity, distance, decay, distSq };
      this.requests.push(slot);
    } else {
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.color = color;
      slot.intensity = intensity;
      slot.distance = distance;
      slot.decay = decay;
      slot.distSq = distSq;
    }
    this.requestCount++;
  }

  public flush(): void {
    // Select closest POOL_SIZE requests without array allocation or sorting
    const usedIndices: [number, number, number] = [-1, -1, -1];
    const limit = this.maxActiveLights;
    for (let k = 0; k < limit; k++) {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.requestCount; i++) {
        if (usedIndices[0] === i || usedIndices[1] === i || usedIndices[2] === i) continue;
        const dSq = this.requests[i].distSq;
        if (dSq < bestDist) {
          bestDist = dSq;
          bestIdx = i;
        }
      }
      usedIndices[k] = bestIdx;
    }

    for (let k = 0; k < POOL_SIZE; k++) {
      const pt = this.lights[k];
      const idx = k < limit ? usedIndices[k] : -1;
      if (idx < 0) {
        pt.intensity = 0;
        continue;
      }
      const req = this.requests[idx];
      const fade =
        req.distSq > 58 * 58
          ? Math.max(0, 1 - (Math.sqrt(req.distSq) - 58) / 18)
          : 1;
      pt.position.set(req.x, req.y, req.z);
      if (pt.color.getHex() !== req.color) {
        pt.color.setHex(req.color);
      }
      pt.distance = req.distance;
      pt.decay = req.decay;
      pt.intensity = req.intensity * fade;
    }
  }

  public silenceAll(): void {
    for (let i = 0; i < this.lights.length; i++) {
      this.lights[i].intensity = 0;
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.lights.length; i++) {
      this.scene.remove(this.lights[i]);
      this.lights[i].dispose();
    }
    this.lights.length = 0;
  }
}
