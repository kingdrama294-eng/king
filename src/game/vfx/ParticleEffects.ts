import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface LightningBoltSlot {
  group: THREE.Group;
  lines: THREE.Line[];
  materials: THREE.LineBasicMaterial[];
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 420;
const MAX_SHOCKWAVES = 10;

const _tmpVecB = new THREE.Vector3();

function createSoftGlowSprite(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.2)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ParticleEffects {
  private readonly root = new THREE.Group();

  // Pooled particle buffer
  private readonly particles: ParticleSlot[] = [];
  private readonly particlePositions = new Float32Array(MAX_PARTICLES * 3);
  private readonly particleColors = new Float32Array(MAX_PARTICLES * 3);
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particleMat: THREE.PointsMaterial;
  private readonly particlePoints: THREE.Points;
  private readonly spriteTex: THREE.CanvasTexture;
  private particleCursor = 0;

  // Pooled shockwaves
  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly shockwaveGeo: THREE.RingGeometry;

  // Active lightning arcs
  private readonly bolts: LightningBoltSlot[] = [];
  private readonly flashLight: THREE.PointLight;
  private flashTimer = 0;

  // Telekinesis persistent visuals
  private readonly tkTetherGeo: THREE.BufferGeometry;
  private readonly tkTetherPositions = new Float32Array(18 * 3);
  private readonly tkTetherMat: THREE.LineBasicMaterial;
  private readonly tkTetherLine: THREE.Line;

  private readonly tkOrbitGroup = new THREE.Group();
  private readonly tkOrbitRing1: THREE.Mesh;
  private readonly tkOrbitRing2: THREE.Mesh;
  private readonly tkOrbitGeo: THREE.TorusGeometry;
  private readonly tkOrbitMat: THREE.MeshBasicMaterial;

  // Telekinesis targeting reticle
  private readonly tkReticleMesh: THREE.Mesh;
  private readonly tkReticleGeo: THREE.RingGeometry;
  private readonly tkReticleMat: THREE.MeshBasicMaterial;

  private elapsed = 0;

  constructor(private readonly scene: THREE.Scene) {
    this.root.name = 'PhonixVFX';
    scene.add(this.root);

    // 1. Pooled Points
    this.spriteTex = createSoftGlowSprite();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        px: 0,
        py: -999,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r: 1,
        g: 1,
        b: 1,
        life: 0,
        maxLife: 1,
        gravity: 0,
      });
      this.particlePositions[i * 3 + 1] = -999;
    }

    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3),
    );
    this.particleGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(this.particleColors, 3),
    );
    this.particleMat = new THREE.PointsMaterial({
      size: 0.34,
      map: this.spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.root.add(this.particlePoints);

    // 2. Pooled Shockwave Rings
    this.shockwaveGeo = new THREE.RingGeometry(0.65, 1.0, 32);
    this.shockwaveGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.shockwaves.push({
        mesh,
        material: mat,
        active: false,
        life: 0,
        maxLife: 0.5,
        startScale: 0.5,
        endScale: 4,
      });
    }

    // 3. Transient Lightning Flash Light
    this.flashLight = new THREE.PointLight(0x7dd3fc, 0, 26, 2);
    this.root.add(this.flashLight);

    // 4. Telekinesis Tether Line
    this.tkTetherGeo = new THREE.BufferGeometry();
    this.tkTetherGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.tkTetherPositions, 3),
    );
    this.tkTetherMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    this.tkTetherLine = new THREE.Line(this.tkTetherGeo, this.tkTetherMat);
    this.tkTetherLine.visible = false;
    this.tkTetherLine.frustumCulled = false;
    this.root.add(this.tkTetherLine);

    // 5. Telekinesis Containment Rings
    this.tkOrbitGeo = new THREE.TorusGeometry(1.0, 0.032, 8, 36);
    this.tkOrbitMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tkOrbitRing1 = new THREE.Mesh(this.tkOrbitGeo, this.tkOrbitMat);
    this.tkOrbitRing2 = new THREE.Mesh(this.tkOrbitGeo, this.tkOrbitMat);
    this.tkOrbitRing2.rotation.x = Math.PI / 2;
    this.tkOrbitGroup.add(this.tkOrbitRing1, this.tkOrbitRing2);
    this.tkOrbitGroup.visible = false;
    this.root.add(this.tkOrbitGroup);

    // 6. Telekinesis Targeting Indicator Ring
    this.tkReticleGeo = new THREE.RingGeometry(0.75, 0.92, 32);
    this.tkReticleMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.tkReticleMesh = new THREE.Mesh(this.tkReticleGeo, this.tkReticleMat);
    this.tkReticleMesh.visible = false;
    this.root.add(this.tkReticleMesh);
  }

  public spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    life = 0.6,
    gravity = 0,
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

    slot.active = true;
    slot.px = x;
    slot.py = y;
    slot.pz = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.r = ((colorHex >> 16) & 255) / 255;
    slot.g = ((colorHex >> 8) & 255) / 255;
    slot.b = (colorHex & 255) / 255;
    slot.life = life;
    slot.maxLife = life;
    slot.gravity = gravity;
  }

  public emitBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speed: number,
    life = 0.55,
    gravity = 6.0,
    upwardBias = 1.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.4 + Math.random() * 0.75);
      const vx = Math.sin(phi) * Math.cos(theta) * s;
      const vy = Math.cos(phi) * s + upwardBias;
      const vz = Math.sin(phi) * Math.sin(theta) * s;
      this.spawnParticle(
        origin.x,
        origin.y,
        origin.z,
        vx,
        vy,
        vz,
        colorHex,
        life * (0.7 + Math.random() * 0.5),
        gravity,
      );
    }
  }

  public spawnShockwave(
    origin: THREE.Vector3,
    colorHex: number,
    startScale = 0.5,
    endScale = 5.5,
    duration = 0.42,
    tiltX = 0,
    tiltZ = 0,
  ): void {
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) {
        sw.active = true;
        sw.life = duration;
        sw.maxLife = duration;
        sw.startScale = startScale;
        sw.endScale = endScale;
        sw.material.color.setHex(colorHex);
        sw.material.opacity = 0.85;
        sw.mesh.position.copy(origin);
        sw.mesh.rotation.set(tiltX, 0, tiltZ);
        sw.mesh.scale.setScalar(startScale);
        sw.mesh.visible = true;
        return;
      }
    }
  }

  public spawnLightningArc(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex = 0x7dd3fc,
    duration = 0.16,
    withBranches = true,
    flashIntensity = 4.5,
  ): void {
    const group = new THREE.Group();
    const lines: THREE.Line[] = [];
    const materials: THREE.LineBasicMaterial[] = [];

    const addBoltLine = (
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      segments: number,
      jitter: number,
      hex: number,
      opacity: number,
      allowBranches: boolean,
    ) => {
      const pts: THREE.Vector3[] = [];
      const dir = new THREE.Vector3().subVectors(p1, p0);
      const len = dir.length();
      if (len < 0.05) return;
      dir.normalize();
      const up = new THREE.Vector3(0, 1, 0);
      if (Math.abs(dir.y) > 0.9) up.set(1, 0, 0);
      const side = new THREE.Vector3().crossVectors(dir, up).normalize();
      up.crossVectors(side, dir).normalize();

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const p = new THREE.Vector3().lerpVectors(p0, p1, t);
        if (i > 0 && i < segments) {
          const envelope = Math.sin(t * Math.PI);
          const off1 = (Math.random() - 0.5) * 2 * jitter * envelope;
          const off2 = (Math.random() - 0.5) * 2 * jitter * envelope;
          p.addScaledVector(side, off1).addScaledVector(up, off2);
        }
        pts.push(p);
      }

      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: hex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      group.add(line);
      lines.push(line);
      materials.push(mat);

      if (allowBranches && pts.length > 4) {
        const branchCount = 2;
        const span = Math.max(1, pts.length - 3);
        for (let b = 0; b < branchCount; b++) {
          const idx = 1 + Math.floor(Math.random() * span);
          const origin = pts[idx];
          const branchEnd = origin
            .clone()
            .addScaledVector(dir, len * 0.16)
            .addScaledVector(side, (Math.random() - 0.5) * 2.4)
            .addScaledVector(up, (Math.random() - 0.5) * 2.4);
          addBoltLine(origin, branchEnd, 5, 0.35, 0x38bdf8, 0.72, false);
        }
      }
    };

    const distance = start.distanceTo(end);
    const segs = Math.max(8, Math.min(20, Math.round(distance * 0.7)));
    const jitter = Math.min(1.15, 0.3 + distance * 0.03);

    // Bright core bolt + outer electric blue arc
    addBoltLine(start, end, segs, jitter, 0xffffff, 0.98, withBranches);
    addBoltLine(start, end, segs, jitter * 1.35, colorHex, 0.85, false);

    this.root.add(group);
    this.bolts.push({
      group,
      lines,
      materials,
      life: duration,
      maxLife: duration,
    });

    if (flashIntensity > 0) {
      this.flashLight.position.lerpVectors(start, end, 0.5);
      this.flashLight.color.setHex(colorHex);
      this.flashLight.intensity = flashIntensity;
      this.flashTimer = Math.max(this.flashTimer, 0.11);
    }
  }

  public spawnFlashStreak(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex = 0xfbbf24,
    accentHex = 0x38bdf8,
  ): void {
    const dir = new THREE.Vector3().subVectors(end, start);
    const dist = dir.length();
    if (dist < 0.5) return;
    dir.normalize();

    const up = new THREE.Vector3(0, 1, 0);
    if (Math.abs(dir.y) > 0.9) up.set(1, 0, 0);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    up.crossVectors(side, dir).normalize();

    // 1. Sleek hyper-velocity slipstream beams between departure and arrival
    const group = new THREE.Group();
    const lines: THREE.Line[] = [];
    const materials: THREE.LineBasicMaterial[] = [];
    const offsets: [number, number, number, number][] = [
      [0, 0, 0xffffff, 0.96],
      [0.35, 0.18, colorHex, 0.85],
      [-0.35, -0.18, accentHex, 0.85],
    ];
    for (const [sx, sy, hex, opacity] of offsets) {
      const p0 = start.clone().addScaledVector(side, sx).addScaledVector(up, sy);
      const p1 = end.clone().addScaledVector(side, sx * 0.4).addScaledVector(up, sy * 0.4);
      const geo = new THREE.BufferGeometry().setFromPoints([p0, p1]);
      const mat = new THREE.LineBasicMaterial({
        color: hex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      group.add(line);
      lines.push(line);
      materials.push(mat);
    }
    this.root.add(group);
    this.bolts.push({
      group,
      lines,
      materials,
      life: 0.34,
      maxLife: 0.34,
    });

    // 2. Sonic particle ribbon sampled along the travel vector
    const sampleCount = Math.min(28, Math.max(8, Math.round(dist / 3.5)));
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const px = THREE.MathUtils.lerp(start.x, end.x, t) + (Math.random() - 0.5) * 0.7;
      const py = THREE.MathUtils.lerp(start.y, end.y, t) + (Math.random() - 0.5) * 0.7;
      const pz = THREE.MathUtils.lerp(start.z, end.z, t) + (Math.random() - 0.5) * 0.7;
      this.spawnParticle(
        px,
        py,
        pz,
        dir.x * 3.5 + (Math.random() - 0.5) * 2.0,
        dir.y * 3.5 + (Math.random() - 0.5) * 2.0,
        dir.z * 3.5 + (Math.random() - 0.5) * 2.0,
        i % 2 === 0 ? colorHex : accentHex,
        0.38 + Math.random() * 0.16,
        0,
      );
    }

    // 3. Departure & Arrival shockwave bursts
    this.spawnShockwave(start, accentHex, 0.45, 5.2, 0.32, Math.PI / 2);
    this.spawnShockwave(end, colorHex, 0.6, 6.8, 0.38, Math.PI / 2);
    this.emitBurst(start, 16, accentHex, 7.0, 0.42, 0, 0);
    this.emitBurst(end, 22, colorHex, 8.5, 0.48, 0, 0);

    this.flashLight.position.copy(end);
    this.flashLight.color.setHex(colorHex);
    this.flashLight.intensity = 6.0;
    this.flashTimer = Math.max(this.flashTimer, 0.18);
  }

  public spawnPlayerElectricForceArcs(
    playerPos: THREE.Vector3,
    forceLevel: number,
  ): void {
    const centerY = playerPos.y + 0.95;
    const radius = 0.55 + forceLevel * 0.35;
    const arcCount = forceLevel > 0.7 ? 2 : 1;

    for (let i = 0; i < arcCount; i++) {
      const a1 = Math.random() * Math.PI * 2;
      const a2 = a1 + (Math.random() > 0.5 ? 1 : -1) * (0.8 + Math.random() * 1.4);
      const y1 = centerY + (Math.random() - 0.5) * 1.15;
      const y2 = centerY + (Math.random() - 0.5) * 1.15;
      const p1 = new THREE.Vector3(
        playerPos.x + Math.cos(a1) * radius,
        Math.max(playerPos.y + 0.1, y1),
        playerPos.z + Math.sin(a1) * radius,
      );
      const p2 = new THREE.Vector3(
        playerPos.x + Math.cos(a2) * radius,
        Math.max(playerPos.y + 0.1, y2),
        playerPos.z + Math.sin(a2) * radius,
      );
      this.spawnLightningArc(
        p1,
        p2,
        i === 0 ? 0x7dd3fc : 0x38bdf8,
        0.11,
        false,
        0,
      );
    }

    // Rising ionized sparks around character perimeter
    const sparks = forceLevel > 0.7 ? 3 : 1;
    for (let s = 0; s < sparks; s++) {
      const angle = Math.random() * Math.PI * 2;
      const r = radius * (0.75 + Math.random() * 0.4);
      this.spawnParticle(
        playerPos.x + Math.cos(angle) * r,
        playerPos.y + 0.25 + Math.random() * 1.45,
        playerPos.z + Math.sin(angle) * r,
        (Math.random() - 0.5) * 1.2,
        1.1 + Math.random() * 1.4,
        (Math.random() - 0.5) * 1.2,
        Math.random() > 0.35 ? 0x7dd3fc : 0xffffff,
        0.28,
        0,
      );
    }
  }

  public updateTelekinesisVisuals(
    holding: boolean,
    handPos: THREE.Vector3,
    heldPos: THREE.Vector3 | null,
    heldRadius: number,
    targetPos: THREE.Vector3 | null,
    targetRadius: number,
    canAffordTarget: boolean,
    cameraPos: THREE.Vector3,
  ): void {
    if (holding && heldPos) {
      this.tkTetherLine.visible = true;
      const count = 18;
      _tmpVecB.subVectors(heldPos, handPos);
      const dist = _tmpVecB.length();
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const env = Math.sin(t * Math.PI);
        const wave = Math.sin(this.elapsed * 16 + t * 8) * 0.14 * env;
        const wave2 = Math.cos(this.elapsed * 13 + t * 6) * 0.12 * env;
        const px = THREE.MathUtils.lerp(handPos.x, heldPos.x, t) + wave;
        const py =
          THREE.MathUtils.lerp(handPos.y, heldPos.y, t) +
          env * Math.min(0.7, dist * 0.08) +
          wave2;
        const pz = THREE.MathUtils.lerp(handPos.z, heldPos.z, t) - wave;
        this.tkTetherPositions[i * 3] = px;
        this.tkTetherPositions[i * 3 + 1] = py;
        this.tkTetherPositions[i * 3 + 2] = pz;
      }
      this.tkTetherGeo.attributes.position.needsUpdate = true;

      this.tkOrbitGroup.visible = true;
      this.tkOrbitGroup.position.copy(heldPos);
      this.tkOrbitGroup.scale.setScalar(Math.max(0.75, heldRadius * 1.15));
      this.tkOrbitGroup.rotation.y = this.elapsed * 2.4;
      this.tkOrbitGroup.rotation.z = Math.sin(this.elapsed * 1.6) * 0.35;

      // Occasional subtle motes around held object
      if (Math.random() < 0.35) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticle(
          heldPos.x + Math.cos(a) * heldRadius,
          heldPos.y + (Math.random() - 0.5) * 0.6,
          heldPos.z + Math.sin(a) * heldRadius,
          0,
          0.9 + Math.random() * 0.6,
          0,
          0x38bdf8,
          0.45,
          0,
        );
      }
    } else {
      this.tkTetherLine.visible = false;
      this.tkOrbitGroup.visible = false;
    }

    // World-space targeting reticle on targetable object
    if (!holding && targetPos) {
      this.tkReticleMesh.visible = true;
      this.tkReticleMesh.position.copy(targetPos);
      this.tkReticleMesh.lookAt(cameraPos);
      const pulse = 1 + Math.sin(this.elapsed * 7) * 0.08;
      this.tkReticleMesh.scale.setScalar(Math.max(0.7, targetRadius * 0.9) * pulse);
      this.tkReticleMat.color.setHex(canAffordTarget ? 0x38bdf8 : 0xf59e0b);
    } else {
      this.tkReticleMesh.visible = false;
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;

    // Update particles
    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -999;
        this.particleColors[i * 3] = 0;
        this.particleColors[i * 3 + 1] = 0;
        this.particleColors[i * 3 + 2] = 0;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;

      const fade = p.life / p.maxLife;
      this.particlePositions[i * 3] = p.px;
      this.particlePositions[i * 3 + 1] = p.py;
      this.particlePositions[i * 3 + 2] = p.pz;
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    if (anyActive) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }

    // Update shockwaves
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      const eased = 1 - Math.pow(1 - progress, 3);
      const scale = THREE.MathUtils.lerp(sw.startScale, sw.endScale, eased);
      sw.mesh.scale.setScalar(scale);
      sw.material.opacity = (1 - progress) * 0.78;
    }

    // Update lightning bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      bolt.life -= dt;
      if (bolt.life <= 0) {
        this.root.remove(bolt.group);
        bolt.lines.forEach((l) => l.geometry.dispose());
        bolt.materials.forEach((m) => m.dispose());
        this.bolts.splice(i, 1);
      } else {
        const fade = bolt.life / bolt.maxLife;
        bolt.materials.forEach((m) => {
          m.opacity = fade;
        });
      }
    }

    // Update transient flash light
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer <= 0) {
        this.flashLight.intensity = 0;
      } else {
        this.flashLight.intensity *= 0.86;
      }
    }
  }

  public dispose(): void {
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.spriteTex.dispose();
    this.shockwaveGeo.dispose();
    this.shockwaves.forEach((sw) => sw.material.dispose());
    this.tkTetherGeo.dispose();
    this.tkTetherMat.dispose();
    this.tkOrbitGeo.dispose();
    this.tkOrbitMat.dispose();
    this.tkReticleGeo.dispose();
    this.tkReticleMat.dispose();
    this.bolts.forEach((b) => {
      b.lines.forEach((l) => l.geometry.dispose());
      b.materials.forEach((m) => m.dispose());
    });
    this.scene.remove(this.root);
  }
}
