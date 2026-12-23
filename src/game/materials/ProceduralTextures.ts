import * as THREE from 'three';

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = wrap;
  texture.wrapT = wrap;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createDataTexture(
  data: Uint8Array,
  width: number,
  height: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalTexture(
  heights: Float32Array,
  w: number,
  h: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;

      const hL = heights[y * w + xm];
      const hR = heights[y * w + xp];
      const hU = heights[ym * w + x];
      const hD = heights[yp * w + x];

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  return createDataTexture(data, w, h, repeatX, repeatY, maxAnisotropy);
}

function buildGrayDataTexture(
  values: Float32Array,
  w: number,
  h: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  return createDataTexture(data, w, h, repeatX, repeatY, maxAnisotropy);
}

export interface TextureBundle {
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.DataTexture;
  asphaltRoughness: THREE.DataTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkNormal: THREE.DataTexture;
  plazaTile: THREE.CanvasTexture;
  plazaNormal: THREE.DataTexture;
  glassCurtain: THREE.CanvasTexture;
  glassRoughness: THREE.DataTexture;
  glassMetalness: THREE.DataTexture;
  brickFacade: THREE.CanvasTexture;
  brickNormal: THREE.DataTexture;
  concretePanel: THREE.CanvasTexture;
  concreteNormal: THREE.DataTexture;
  grass: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkNormal: THREE.DataTexture;
  stopSign: THREE.CanvasTexture;
  speedSign: THREE.CanvasTexture;
  speed55Sign: THREE.CanvasTexture;
  speed80Sign: THREE.CanvasTexture;
  speed100Sign: THREE.CanvasTexture;
  oneWaySign: THREE.CanvasTexture;
  deadEndSign: THREE.CanvasTexture;
  pedSign: THREE.CanvasTexture;
  streetSign: THREE.CanvasTexture;
  busMapBoard: THREE.CanvasTexture;
  manholeCover: THREE.CanvasTexture;
  drainGrate: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  windowGrid: THREE.CanvasTexture;
  holoBillboardAtlas: THREE.CanvasTexture;
  digitalWayfinder: THREE.CanvasTexture;
  vendingFront: THREE.CanvasTexture;
  lowellGraffiti: THREE.CanvasTexture;
  dispose: () => void;
}

export function createHighwayGantryTexture(
  routeShield: string,
  shieldColor: string,
  primaryDest: string,
  secondaryDest: string,
  exitTag: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1d36';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);

  // Route shield badge
  ctx.fillStyle = shieldColor;
  ctx.fillRect(34, 42, 168, 118);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 42, 168, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(routeShield, 118, 102);

  // Exit tag bar
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(34, 174, 168, 46);
  ctx.fillStyle = '#0b1526';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(exitTag, 118, 198);

  // Primary & secondary destination text
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText(primaryDest, 234, 96);

  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 32px sans-serif';
  ctx.fillText(secondaryDest, 234, 158);

  // Downward lane arrows
  ctx.fillStyle = '#e0f2fe';
  for (const ax of [340, 620, 880]) {
    ctx.beginPath();
    ctx.moveTo(ax - 12, 186);
    ctx.lineTo(ax + 12, 186);
    ctx.lineTo(ax + 12, 212);
    ctx.lineTo(ax + 24, 212);
    ctx.lineTo(ax, 236);
    ctx.lineTo(ax - 24, 212);
    ctx.lineTo(ax - 12, 212);
    ctx.closePath();
    ctx.fill();
  }

  return configureColorTexture(canvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);
}

export function createDistrictWelcomeTexture(
  title: string,
  subtitle: string,
  routeCode: string,
  accentHex: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 240, 512, 16);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 26, 484, 204);
  ctx.globalAlpha = 1;

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`MERIDIAN 2030 · ${routeCode}`, 34, 62);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(title, 34, 126);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '500 22px sans-serif';
  ctx.fillText(subtitle, 34, 182);

  return configureColorTexture(canvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);
}

export function createStreetBladeTexture(
  streetName: string,
  districtTag: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f223d';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#00f0ff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(districtTag, 256, 36);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText(streetName.toUpperCase(), 256, 92);

  return configureColorTexture(canvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);
}

export function createBillboardGraphicTexture(
  headline: string,
  subline: string,
  badge: string,
  bgColor: string,
  accentColor: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 1024, 512);

  // Diagonal dynamic stripe graphic
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(1024, 0);
  ctx.lineTo(1024, 512);
  ctx.lineTo(420, 512);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 26, 512);

  // Badge box
  ctx.fillStyle = accentColor;
  ctx.fillRect(68, 62, 190, 62);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, 163, 94);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText(headline, 68, 240);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 32px sans-serif';
  ctx.fillText(subline, 68, 336);

  // Subtle multilingual 2030 Meridian ticker footer
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.85;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('MERIDIAN 2030  ·  メリディアン市  ·  메리디안 시티  ·  SECTOR BIOTECH', 68, 412);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 984, 472);

  return configureColorTexture(canvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);
}

export function createProceduralTextures(
  maxAnisotropy: number,
): TextureBundle {
  const created: THREE.Texture[] = [];

  const register = <T extends THREE.Texture>(tex: T): T => {
    created.push(tex);
    return tex;
  };

  // 1. High-Detail Meridian City Asphalt Albedo + Normal + Roughness
  const aSize = 512;
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = aSize;
  asphaltCanvas.height = aSize;
  const aCtx = asphaltCanvas.getContext('2d')!;
  aCtx.fillStyle = '#1e2430';
  aCtx.fillRect(0, 0, aSize, aSize);

  const aHeights = new Float32Array(aSize * aSize);
  const aRough = new Float32Array(aSize * aSize);
  const randA = createSeededRandom(101);

  // Subtle composite sealcoat variation (navy-charcoal surface)
  for (let p = 0; p < 24; p++) {
    const px = randA() * aSize;
    const py = randA() * aSize;
    const pr = 36 + randA() * 68;
    const isDark = randA() > 0.45;
    const grad = aCtx.createRadialGradient(px, py, pr * 0.15, px, py, pr);
    grad.addColorStop(
      0,
      isDark ? 'rgba(15, 20, 30, 0.24)' : 'rgba(46, 56, 72, 0.18)',
    );
    grad.addColorStop(1, 'rgba(30, 36, 48, 0)');
    aCtx.fillStyle = grad;
    for (const ox of [-aSize, 0, aSize]) {
      for (const oy of [-aSize, 0, aSize]) {
        aCtx.beginPath();
        aCtx.arc(px + ox, py + oy, pr, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
  }

  for (let y = 0; y < aSize; y++) {
    for (let x = 0; x < aSize; x++) {
      const idx = y * aSize + x;
      const g = randA();
      aHeights[idx] = g * 0.58;
      // Sleek tire wear sheen tracks along u direction
      const trackFactor =
        Math.exp(-((x / aSize - 0.28) ** 2) / 0.018) +
        Math.exp(-((x / aSize - 0.72) ** 2) / 0.018);
      aRough[idx] = 0.82 - trackFactor * 0.22 + (g - 0.5) * 0.12;
    }
  }

  for (let i = 0; i < 28000; i++) {
    const x = Math.floor(randA() * aSize);
    const y = Math.floor(randA() * aSize);
    const sz = randA() > 0.86 ? 2 : 1;
    const shade = 24 + Math.floor(randA() * 34);
    const cool = randA() > 0.3 ? 8 : 3;
    aCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + cool})`;
    aCtx.fillRect(x, y, sz, sz);
  }
  // Fine silica & synthetic basalt specks
  for (let i = 0; i < 2200; i++) {
    const x = Math.floor(randA() * aSize);
    const y = Math.floor(randA() * aSize);
    const v = 64 + Math.floor(randA() * 32);
    aCtx.fillStyle = `rgba(${v}, ${v + 6}, ${v + 14}, 0.42)`;
    aCtx.fillRect(x, y, 1, 1);
  }
  // Faint expansion seam joints instead of weathered tar cracks
  aCtx.strokeStyle = 'rgba(10, 14, 22, 0.36)';
  aCtx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const sx = Math.floor((i + 0.5) * (aSize / 6));
    aCtx.beginPath();
    aCtx.moveTo(sx, 0);
    aCtx.lineTo(sx, aSize);
    aCtx.stroke();
  }

  const asphalt = register(
    configureColorTexture(asphaltCanvas, 20, 20, maxAnisotropy),
  );
  const asphaltNormal = register(
    buildNormalTexture(aHeights, aSize, aSize, 1.75, 20, 20, maxAnisotropy),
  );
  const asphaltRoughness = register(
    buildGrayDataTexture(aRough, aSize, aSize, 20, 20, maxAnisotropy),
  );

  // 2. Meridian City Clean Architectural Sidewalk Pavers + Normal Map
  const sSize = 512;
  const sidewalkCanvas = document.createElement('canvas');
  sidewalkCanvas.width = sSize;
  sidewalkCanvas.height = sSize;
  const sCtx = sidewalkCanvas.getContext('2d')!;
  sCtx.fillStyle = '#aeb9c7';
  sCtx.fillRect(0, 0, sSize, sSize);

  const sHeights = new Float32Array(sSize * sSize);
  const randS = createSeededRandom(202);
  const tileStep = 128;

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const jitter = Math.floor((randS() - 0.5) * 10);
      const base = 176 + jitter;
      sCtx.fillStyle = `rgb(${base - 4}, ${base + 2}, ${base + 12})`;
      sCtx.fillRect(col * tileStep, row * tileStep, tileStep, tileStep);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const x = Math.floor(randS() * sSize);
    const y = Math.floor(randS() * sSize);
    const v = 160 + Math.floor(randS() * 34);
    sCtx.fillStyle = `rgba(${v - 4}, ${v + 2}, ${v + 10}, 0.34)`;
    sCtx.fillRect(x, y, 2, 2);
  }
  // Crisp metallic/composite expansion joints
  sCtx.strokeStyle = 'rgba(46, 58, 74, 0.58)';
  sCtx.lineWidth = 4;
  for (let p = 0; p <= sSize; p += tileStep) {
    sCtx.beginPath();
    sCtx.moveTo(p, 0);
    sCtx.lineTo(p, sSize);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, p);
    sCtx.lineTo(sSize, p);
    sCtx.stroke();
  }
  for (let y = 0; y < sSize; y++) {
    for (let x = 0; x < sSize; x++) {
      const gx = x % tileStep;
      const gy = y % tileStep;
      const seam = gx < 3 || gy < 3 || gx > tileStep - 3 || gy > tileStep - 3;
      sHeights[y * sSize + x] = seam ? 0.1 : 0.74 + (randS() - 0.5) * 0.1;
    }
  }
  const sidewalk = register(
    configureColorTexture(sidewalkCanvas, 10, 10, maxAnisotropy),
  );
  const sidewalkNormal = register(
    buildNormalTexture(sHeights, sSize, sSize, 2.0, 10, 10, maxAnisotropy),
  );

  // 3. Meridian Plaza Architectural Silver-Navy Composite Stone Tiles + Normal
  const pSize = 512;
  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = pSize;
  plazaCanvas.height = pSize;
  const pCtx = plazaCanvas.getContext('2d')!;
  const randP = createSeededRandom(303);
  const blockSize = 128;
  const pHeights = new Float32Array(pSize * pSize);

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const checker = (row + col) % 2 === 0;
      const tone = checker ? 204 : 176;
      const jitter = Math.floor((randP() - 0.5) * 8);
      const val = tone + jitter;
      pCtx.fillStyle = `rgb(${val - 6}, ${val}, ${val + 14})`;
      pCtx.fillRect(col * blockSize, row * blockSize, blockSize, blockSize);
    }
  }
  for (let i = 0; i < 5500; i++) {
    const x = Math.floor(randP() * pSize);
    const y = Math.floor(randP() * pSize);
    const v = 165 + Math.floor(randP() * 42);
    pCtx.fillStyle = `rgba(${v - 4}, ${v}, ${v + 10}, 0.25)`;
    pCtx.fillRect(x, y, 2, 2);
  }
  pCtx.strokeStyle = 'rgba(54, 70, 92, 0.52)';
  pCtx.lineWidth = 4;
  for (let i = 0; i <= pSize; i += blockSize) {
    pCtx.beginPath();
    pCtx.moveTo(i, 0);
    pCtx.lineTo(i, pSize);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(0, i);
    pCtx.lineTo(pSize, i);
    pCtx.stroke();
  }
  for (let y = 0; y < pSize; y++) {
    for (let x = 0; x < pSize; x++) {
      const gx = x % blockSize;
      const gy = y % blockSize;
      const seam = gx < 3 || gy < 3 || gx > blockSize - 3 || gy > blockSize - 3;
      pHeights[y * pSize + x] = seam ? 0.15 : 0.8 + (randP() - 0.5) * 0.06;
    }
  }
  const plazaTile = register(
    configureColorTexture(plazaCanvas, 6, 6, maxAnisotropy),
  );
  const plazaNormal = register(
    buildNormalTexture(pHeights, pSize, pSize, 1.8, 6, 6, maxAnisotropy),
  );

  // 4. High-Resolution Sci-Fi Glossy Curtain Wall + Roughness/Metalness
  const gSize = 512;
  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = gSize;
  glassCanvas.height = gSize;
  const gCtx = glassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#142033';
  gCtx.fillRect(0, 0, gSize, gSize);

  const gRough = new Float32Array(gSize * gSize);
  const gMetal = new Float32Array(gSize * gSize);
  const randG = createSeededRandom(404);
  const cols = 4;
  const rows = 4;
  const wCell = gSize / cols;
  const hCell = gSize / rows;

  // Base fill defaults to brushed dark-navy/silver mullions
  gRough.fill(0.28);
  gMetal.fill(0.86);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * wCell;
      const y = r * hCell;
      const roll = randG();
      const cyanLit = roll > 0.72;
      const skyLit = roll > 0.36 && !cyanLit;

      const grad = gCtx.createLinearGradient(x, y, x, y + hCell);
      if (cyanLit) {
        grad.addColorStop(0, '#96ebff');
        grad.addColorStop(0.45, '#3b8db8');
        grad.addColorStop(1, '#1b496e');
      } else if (skyLit) {
        grad.addColorStop(0, '#7cc6e8');
        grad.addColorStop(0.55, '#346994');
        grad.addColorStop(1, '#183354');
      } else {
        grad.addColorStop(0, '#2a5378');
        grad.addColorStop(0.6, '#172e4a');
        grad.addColorStop(1, '#0e1b30');
      }
      gCtx.fillStyle = grad;
      const gx0 = Math.round(x + 6);
      const gy0 = Math.round(y + 6);
      const gw = Math.round(wCell - 12);
      const gh = Math.round(hCell - 22);
      gCtx.fillRect(gx0, gy0, gw, gh);

      // Clean architectural ceiling light bar
      if (cyanLit || skyLit) {
        gCtx.fillStyle = cyanLit
          ? 'rgba(130, 246, 255, 0.34)'
          : 'rgba(196, 236, 255, 0.18)';
        gCtx.fillRect(gx0, gy0 + 4, gw, Math.round(gh * 0.24));
      }

      for (let py = gy0; py < gy0 + gh; py++) {
        for (let px = gx0; px < gx0 + gw; px++) {
          const idx = py * gSize + px;
          gRough[idx] = 0.06;
          gMetal[idx] = 0.22;
        }
      }

      // Sleek anodized silver-navy spandrel band
      gCtx.fillStyle = '#1b2940';
      gCtx.fillRect(x, y + hCell - 16, wCell, 16);
      gCtx.fillStyle = '#627999';
      gCtx.fillRect(x, y + hCell - 16, wCell, 2);
    }
  }
  gCtx.strokeStyle = '#334663';
  gCtx.lineWidth = 8;
  for (let c = 0; c <= cols; c++) {
    gCtx.beginPath();
    gCtx.moveTo(c * wCell, 0);
    gCtx.lineTo(c * wCell, gSize);
    gCtx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    gCtx.beginPath();
    gCtx.moveTo(0, r * hCell);
    gCtx.lineTo(gSize, r * hCell);
    gCtx.stroke();
  }

  const glassCurtain = register(
    configureColorTexture(glassCanvas, 3, 5, maxAnisotropy),
  );
  const glassRoughness = register(
    buildGrayDataTexture(gRough, gSize, gSize, 3, 5, maxAnisotropy),
  );
  const glassMetalness = register(
    buildGrayDataTexture(gMetal, gSize, gSize, 3, 5, maxAnisotropy),
  );

  // 5. Urban Brick Facade + Recessed Mortar Normal Map
  const bSize = 512;
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = bSize;
  brickCanvas.height = bSize;
  const bCtx = brickCanvas.getContext('2d')!;
  bCtx.fillStyle = '#75706a';
  bCtx.fillRect(0, 0, bSize, bSize);

  const bHeights = new Float32Array(bSize * bSize);
  bHeights.fill(0.15);
  const randB = createSeededRandom(505);
  const brickH = 24;
  const brickW = 60;

  for (let row = 0; row < Math.ceil(bSize / brickH); row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < Math.ceil(bSize / brickW) + 1; col++) {
      const r = 136 + Math.floor((randB() - 0.5) * 34);
      const g = 74 + Math.floor((randB() - 0.5) * 20);
      const b = 58 + Math.floor((randB() - 0.5) * 16);
      const bx0 = Math.round(col * brickW + offset + 2);
      const by0 = Math.round(row * brickH + 2);
      const bw = brickW - 4;
      const bh = brickH - 4;

      bCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      bCtx.fillRect(bx0, by0, bw, bh);

      // Subtle top highlight & clay grain
      bCtx.fillStyle = 'rgba(255, 225, 200, 0.08)';
      bCtx.fillRect(bx0, by0, bw, 3);

      for (let py = Math.max(0, by0); py < Math.min(bSize, by0 + bh); py++) {
        for (let px = Math.max(0, bx0); px < Math.min(bSize, bx0 + bw); px++) {
          bHeights[py * bSize + px] = 0.78 + (randB() - 0.5) * 0.14;
        }
      }
    }
  }
  const brickFacade = register(
    configureColorTexture(brickCanvas, 3, 4, maxAnisotropy),
  );
  const brickNormal = register(
    buildNormalTexture(bHeights, bSize, bSize, 2.5, 3, 4, maxAnisotropy),
  );

  // 6. Clean Architectural Composite Cladding Panel + Normal Map
  const cSize = 512;
  const concreteCanvas = document.createElement('canvas');
  concreteCanvas.width = cSize;
  concreteCanvas.height = cSize;
  const cCtx = concreteCanvas.getContext('2d')!;
  cCtx.fillStyle = '#dae2ec';
  cCtx.fillRect(0, 0, cSize, cSize);
  const cHeights = new Float32Array(cSize * cSize);
  const randC = createSeededRandom(606);

  for (let i = 0; i < 6000; i++) {
    const x = Math.floor(randC() * cSize);
    const y = Math.floor(randC() * cSize);
    const v = 205 + Math.floor(randC() * 30);
    cCtx.fillStyle = `rgba(${v - 4}, ${v}, ${v + 8}, 0.28)`;
    cCtx.fillRect(x, y, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(92, 108, 130, 0.56)';
  cCtx.lineWidth = 4;
  for (let i = 0; i <= cSize; i += 256) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, cSize);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, i);
    cCtx.lineTo(cSize, i);
    cCtx.stroke();
  }
  cCtx.fillStyle = 'rgba(72, 86, 108, 0.45)';
  for (let py = 36; py < cSize; py += 128) {
    for (let px = 36; px < cSize; px += 128) {
      cCtx.beginPath();
      cCtx.arc(px, py, 2.5, 0, Math.PI * 2);
      cCtx.fill();
    }
  }
  for (let y = 0; y < cSize; y++) {
    for (let x = 0; x < cSize; x++) {
      const gx = x % 256;
      const gy = y % 256;
      const seam = gx < 3 || gy < 3 || gx > 253 || gy > 253;
      cHeights[y * cSize + x] = seam ? 0.2 : 0.76 + (randC() - 0.5) * 0.06;
    }
  }
  const concretePanel = register(
    configureColorTexture(concreteCanvas, 2, 3, maxAnisotropy),
  );
  const concreteNormal = register(
    buildNormalTexture(cHeights, cSize, cSize, 1.8, 2, 3, maxAnisotropy),
  );

  // 7. Urban Park Grass
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const grCtx = grassCanvas.getContext('2d')!;
  grCtx.fillStyle = '#3b6a39';
  grCtx.fillRect(0, 0, 512, 512);
  const randGr = createSeededRandom(707);
  for (let i = 0; i < 16000; i++) {
    const x = randGr() * 512;
    const y = randGr() * 512;
    const r = 44 + Math.floor(randGr() * 38);
    const g = 92 + Math.floor(randGr() * 52);
    const b = 40 + Math.floor(randGr() * 28);
    grCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    grCtx.fillRect(x, y, 2, 5);
  }
  const grass = register(
    configureColorTexture(grassCanvas, 12, 12, maxAnisotropy),
  );

  // 8. Tree Bark + Bark Normal Map
  const bkSize = 256;
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = bkSize;
  barkCanvas.height = bkSize;
  const bkCtx = barkCanvas.getContext('2d')!;
  bkCtx.fillStyle = '#4e3c2f';
  bkCtx.fillRect(0, 0, bkSize, bkSize);
  const bkHeights = new Float32Array(bkSize * bkSize);
  bkHeights.fill(0.5);
  const randBk = createSeededRandom(808);
  for (let i = 0; i < 380; i++) {
    const x = Math.floor(randBk() * bkSize);
    const y = Math.floor(randBk() * bkSize);
    const h = Math.floor(16 + randBk() * 54);
    const w = randBk() > 0.5 ? 3 : 4;
    const shade = 44 + Math.floor(randBk() * 44);
    bkCtx.fillStyle = `rgb(${shade + 16}, ${shade}, ${shade - 12})`;
    bkCtx.fillRect(x, y, w, h);

    const hVal = shade > 66 ? 0.85 : 0.25;
    for (let py = y; py < Math.min(bkSize, y + h); py++) {
      for (let px = x; px < Math.min(bkSize, x + w); px++) {
        bkHeights[py * bkSize + px] = hVal;
      }
    }
  }
  const bark = register(
    configureColorTexture(barkCanvas, 1, 2, maxAnisotropy),
  );
  const barkNormal = register(
    buildNormalTexture(bkHeights, bkSize, bkSize, 2.4, 1, 2, maxAnisotropy),
  );

  // 9. Urban Signage & Contact Shadow Textures
  // 9a. STOP Sign
  const stopCanvas = document.createElement('canvas');
  stopCanvas.width = 256;
  stopCanvas.height = 256;
  const stCtx = stopCanvas.getContext('2d')!;
  stCtx.fillStyle = '#b91c1c';
  stCtx.fillRect(0, 0, 256, 256);
  stCtx.strokeStyle = '#f8fafc';
  stCtx.lineWidth = 14;
  stCtx.beginPath();
  for (let k = 0; k < 8; k++) {
    const ang = (k * Math.PI) / 4 + Math.PI / 8;
    const px = 128 + Math.cos(ang) * 112;
    const py = 128 + Math.sin(ang) * 112;
    if (k === 0) stCtx.moveTo(px, py);
    else stCtx.lineTo(px, py);
  }
  stCtx.closePath();
  stCtx.stroke();
  stCtx.fillStyle = '#f8fafc';
  stCtx.font = 'bold 68px sans-serif';
  stCtx.textAlign = 'center';
  stCtx.textBaseline = 'middle';
  stCtx.fillText('STOP', 128, 132);
  const stopSign = register(
    configureColorTexture(stopCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9b. Speed Limit Signs (35 / 55 / 80 / 100)
  const makeSpeedTex = (val: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const sc = c.getContext('2d')!;
    sc.fillStyle = '#f1f5f9';
    sc.fillRect(0, 0, 256, 256);
    sc.strokeStyle = '#0f172a';
    sc.lineWidth = 12;
    sc.strokeRect(12, 12, 232, 232);
    sc.fillStyle = '#0f172a';
    sc.font = 'bold 32px sans-serif';
    sc.textAlign = 'center';
    sc.fillText('SPEED', 128, 58);
    sc.fillText('LIMIT', 128, 94);
    sc.font = val.length >= 3 ? 'bold 88px sans-serif' : 'bold 104px sans-serif';
    sc.fillText(val, 128, 196);
    return register(
      configureColorTexture(c, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
    );
  };
  const speedSign = makeSpeedTex('35');
  const speed55Sign = makeSpeedTex('55');
  const speed80Sign = makeSpeedTex('80');
  const speed100Sign = makeSpeedTex('100');

  // 9b2. One-Way & Cul-de-Sac Dead-End Turnaround Signs
  const owCanvas = document.createElement('canvas');
  owCanvas.width = 512;
  owCanvas.height = 192;
  const owCtx = owCanvas.getContext('2d')!;
  owCtx.fillStyle = '#0f172a';
  owCtx.fillRect(0, 0, 512, 192);
  owCtx.strokeStyle = '#f8fafc';
  owCtx.lineWidth = 8;
  owCtx.strokeRect(8, 8, 496, 176);
  owCtx.fillStyle = '#f8fafc';
  owCtx.beginPath();
  owCtx.moveTo(46, 74);
  owCtx.lineTo(356, 74);
  owCtx.lineTo(356, 40);
  owCtx.lineTo(466, 96);
  owCtx.lineTo(356, 152);
  owCtx.lineTo(356, 118);
  owCtx.lineTo(46, 118);
  owCtx.closePath();
  owCtx.fill();
  owCtx.fillStyle = '#0f172a';
  owCtx.font = 'bold 34px sans-serif';
  owCtx.textAlign = 'center';
  owCtx.textBaseline = 'middle';
  owCtx.fillText('ONE WAY', 228, 97);
  const oneWaySign = register(
    configureColorTexture(owCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  const deCanvas = document.createElement('canvas');
  deCanvas.width = 256;
  deCanvas.height = 256;
  const deCtx = deCanvas.getContext('2d')!;
  deCtx.fillStyle = '#eab308';
  deCtx.fillRect(0, 0, 256, 256);
  deCtx.strokeStyle = '#111827';
  deCtx.lineWidth = 12;
  deCtx.strokeRect(12, 12, 232, 232);
  deCtx.fillStyle = '#111827';
  deCtx.font = 'bold 46px sans-serif';
  deCtx.textAlign = 'center';
  deCtx.fillText('NO', 128, 86);
  deCtx.fillText('OUTLET', 128, 144);
  deCtx.font = 'bold 26px sans-serif';
  deCtx.fillText('TURNAROUND', 128, 198);
  const deadEndSign = register(
    configureColorTexture(deCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9c. Pedestrian Crossing Sign
  const pedCanvas = document.createElement('canvas');
  pedCanvas.width = 256;
  pedCanvas.height = 256;
  const pdCtx = pedCanvas.getContext('2d')!;
  pdCtx.fillStyle = '#eab308';
  pdCtx.fillRect(0, 0, 256, 256);
  pdCtx.strokeStyle = '#111827';
  pdCtx.lineWidth = 12;
  pdCtx.strokeRect(12, 12, 232, 232);
  pdCtx.fillStyle = '#111827';
  pdCtx.beginPath();
  pdCtx.arc(128, 68, 20, 0, Math.PI * 2);
  pdCtx.fill();
  pdCtx.lineWidth = 18;
  pdCtx.beginPath();
  pdCtx.moveTo(128, 90);
  pdCtx.lineTo(128, 152);
  pdCtx.lineTo(94, 214);
  pdCtx.moveTo(128, 152);
  pdCtx.lineTo(166, 214);
  pdCtx.moveTo(88, 122);
  pdCtx.lineTo(168, 128);
  pdCtx.stroke();
  const pedSign = register(
    configureColorTexture(pedCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9d. Street Name Sign
  const strCanvas = document.createElement('canvas');
  strCanvas.width = 512;
  strCanvas.height = 128;
  const snCtx = strCanvas.getContext('2d')!;
  snCtx.fillStyle = '#065f46';
  snCtx.fillRect(0, 0, 512, 128);
  snCtx.strokeStyle = '#ecfdf5';
  snCtx.lineWidth = 6;
  snCtx.strokeRect(6, 6, 500, 116);
  snCtx.fillStyle = '#ffffff';
  snCtx.font = 'bold 48px sans-serif';
  snCtx.textAlign = 'center';
  snCtx.textBaseline = 'middle';
  snCtx.fillText('CENTRAL AVE', 256, 66);
  const streetSign = register(
    configureColorTexture(strCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9e. Bus Shelter Transit Map Board
  const busCanvas = document.createElement('canvas');
  busCanvas.width = 256;
  busCanvas.height = 512;
  const bmCtx = busCanvas.getContext('2d')!;
  bmCtx.fillStyle = '#0f172a';
  bmCtx.fillRect(0, 0, 256, 512);
  bmCtx.fillStyle = '#0284c7';
  bmCtx.fillRect(16, 16, 224, 58);
  bmCtx.fillStyle = '#f8fafc';
  bmCtx.font = 'bold 26px sans-serif';
  bmCtx.fillText('PHONIX TRANSIT', 28, 54);
  bmCtx.strokeStyle = '#38bdf8';
  bmCtx.lineWidth = 6;
  bmCtx.beginPath();
  bmCtx.moveTo(46, 120);
  bmCtx.lineTo(200, 190);
  bmCtx.lineTo(130, 310);
  bmCtx.lineTo(190, 440);
  bmCtx.stroke();
  bmCtx.strokeStyle = '#f59e0b';
  bmCtx.beginPath();
  bmCtx.moveTo(50, 430);
  bmCtx.lineTo(130, 310);
  bmCtx.lineTo(65, 220);
  bmCtx.stroke();
  bmCtx.fillStyle = '#f8fafc';
  for (const [sx, sy] of [
    [46, 120],
    [200, 190],
    [130, 310],
    [190, 440],
    [50, 430],
  ]) {
    bmCtx.beginPath();
    bmCtx.arc(sx, sy, 8, 0, Math.PI * 2);
    bmCtx.fill();
  }
  const busMapBoard = register(
    configureColorTexture(busCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9e2. Cast-Iron Manhole Cover Texture
  const mhCanvas = document.createElement('canvas');
  mhCanvas.width = 128;
  mhCanvas.height = 128;
  const mhCtx = mhCanvas.getContext('2d')!;
  mhCtx.fillStyle = '#2d333b';
  mhCtx.fillRect(0, 0, 128, 128);
  mhCtx.strokeStyle = '#475569';
  mhCtx.lineWidth = 5;
  mhCtx.beginPath();
  mhCtx.arc(64, 64, 56, 0, Math.PI * 2);
  mhCtx.stroke();
  mhCtx.beginPath();
  mhCtx.arc(64, 64, 34, 0, Math.PI * 2);
  mhCtx.stroke();
  mhCtx.lineWidth = 3;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    mhCtx.beginPath();
    mhCtx.moveTo(64 + Math.cos(ang) * 14, 64 + Math.sin(ang) * 14);
    mhCtx.lineTo(64 + Math.cos(ang) * 52, 64 + Math.sin(ang) * 52);
    mhCtx.stroke();
  }
  const manholeCover = register(
    configureColorTexture(mhCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9e3. Cast-Iron Stormwater Curb Drain Grate Texture
  const dgCanvas = document.createElement('canvas');
  dgCanvas.width = 128;
  dgCanvas.height = 128;
  const dgCtx = dgCanvas.getContext('2d')!;
  dgCtx.fillStyle = '#384049';
  dgCtx.fillRect(0, 0, 128, 128);
  dgCtx.strokeStyle = '#64748b';
  dgCtx.lineWidth = 6;
  dgCtx.strokeRect(6, 6, 116, 116);
  // Dark drainage slots
  for (let row = 0; row < 6; row++) {
    const sy = 16 + row * 17;
    dgCtx.fillStyle = '#090d14';
    dgCtx.fillRect(16, sy, 42, 10);
    dgCtx.fillRect(70, sy, 42, 10);
    dgCtx.fillStyle = '#475569';
    dgCtx.fillRect(16, sy + 10, 42, 2);
    dgCtx.fillRect(70, sy + 10, 42, 2);
  }
  const drainGrate = register(
    configureColorTexture(dgCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 9f. Soft Ground Contact Shadow Texture
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(8, 12, 20, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(8, 12, 20, 0.36)');
  shGrad.addColorStop(1, 'rgba(8, 12, 20, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = register(
    configureColorTexture(shCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 10. Architectural Sci-Fi Window Grid Texture (8x12 bays for shader-driven per-instance night glow & flicker)
  const wSize = 512;
  const winCanvas = document.createElement('canvas');
  winCanvas.width = wSize;
  winCanvas.height = wSize;
  const wCtx = winCanvas.getContext('2d')!;
  wCtx.fillStyle = '#070d1a';
  wCtx.fillRect(0, 0, wSize, wSize);
  const wCols = 8;
  const wRows = 12;
  const cellW = wSize / wCols;
  const cellH = wSize / wRows;
  const randW = createSeededRandom(909);

  for (let row = 0; row < wRows; row++) {
    for (let col = 0; col < wCols; col++) {
      const rRoll = randW();
      // Keep ~80% of bays lit-capable in base texture; shader masks per-instance occupancy
      const wx = col * cellW + 5;
      const wy = row * cellH + 5;
      const ww = cellW - 10;
      const wh = cellH - 12;

      const grad = wCtx.createLinearGradient(wx, wy, wx, wy + wh);
      if (rRoll > 0.84) {
        // Warm corporate gold bay
        grad.addColorStop(0, '#fde68a');
        grad.addColorStop(0.55, '#f59e0b');
        grad.addColorStop(1, '#78350f');
      } else if (rRoll > 0.68) {
        // Holographic magenta/violet studio bay
        grad.addColorStop(0, '#f5d0fe');
        grad.addColorStop(0.55, '#d946ef');
        grad.addColorStop(1, '#581c87');
      } else if (rRoll > 0.2) {
        // Crisp ice-cyan architectural office floor
        grad.addColorStop(0, '#cffafe');
        grad.addColorStop(0.55, '#22d3ee');
        grad.addColorStop(1, '#164e63');
      } else {
        // Subtle dim server bay
        grad.addColorStop(0, '#475569');
        grad.addColorStop(1, '#1e293b');
      }
      wCtx.fillStyle = grad;
      wCtx.fillRect(wx, wy, ww, wh);

      // Horizontal blind/spandrel detail inside pane
      wCtx.fillStyle = 'rgba(7, 13, 26, 0.34)';
      wCtx.fillRect(wx, wy + wh * 0.48, ww, 2.5);
    }
  }
  const windowGrid = register(
    configureColorTexture(winCanvas, 1, 1, maxAnisotropy, THREE.RepeatWrapping),
  );

  // 11. 2x2 Multilingual Sci-Fi Holo-Billboard Atlas (1024x1024)
  const hbCanvas = document.createElement('canvas');
  hbCanvas.width = 1024;
  hbCanvas.height = 1024;
  const hbCtx = hbCanvas.getContext('2d')!;
  const drawBillboardPanel = (
    qx: number,
    qy: number,
    bg: string,
    accent: string,
    badge: string,
    title: string,
    multiLine: string,
    sub: string,
  ) => {
    const pw = 512;
    const ph = 512;
    hbCtx.save();
    hbCtx.translate(qx * pw, qy * ph);
    hbCtx.fillStyle = bg;
    hbCtx.fillRect(0, 0, pw, ph);

    // Diagonal cyber stripe
    hbCtx.fillStyle = accent;
    hbCtx.globalAlpha = 0.2;
    hbCtx.beginPath();
    hbCtx.moveTo(310, 0);
    hbCtx.lineTo(pw, 0);
    hbCtx.lineTo(pw, ph);
    hbCtx.lineTo(190, ph);
    hbCtx.closePath();
    hbCtx.fill();
    hbCtx.globalAlpha = 1;

    // Frame border
    hbCtx.strokeStyle = accent;
    hbCtx.lineWidth = 8;
    hbCtx.strokeRect(12, 12, pw - 24, ph - 24);

    // Corporate badge
    hbCtx.fillStyle = accent;
    hbCtx.fillRect(36, 40, 178, 46);
    hbCtx.fillStyle = '#070d1a';
    hbCtx.font = 'bold 24px sans-serif';
    hbCtx.textAlign = 'center';
    hbCtx.textBaseline = 'middle';
    hbCtx.fillText(badge, 125, 64);

    // Headline + Multilingual script + subline
    hbCtx.textAlign = 'left';
    hbCtx.fillStyle = '#ffffff';
    hbCtx.font = 'bold 54px sans-serif';
    hbCtx.fillText(title, 36, 170);

    hbCtx.fillStyle = accent;
    hbCtx.font = 'bold 34px sans-serif';
    hbCtx.fillText(multiLine, 36, 252);

    hbCtx.fillStyle = '#cbd5e1';
    hbCtx.font = '600 24px sans-serif';
    hbCtx.fillText(sub, 36, 336);

    // Animated ticker placeholder bar
    hbCtx.fillStyle = 'rgba(255,255,255,0.12)';
    hbCtx.fillRect(36, 406, pw - 72, 42);
    hbCtx.fillStyle = '#f8fafc';
    hbCtx.font = 'bold 21px sans-serif';
    hbCtx.fillText('MERIDIAN 2030  //  LIVE HOLO FEED  ▶▶', 52, 428);
    hbCtx.restore();
  };

  drawBillboardPanel(
    0,
    0,
    '#140812',
    '#ff2446',
    'KILLA INC',
    'KILLA BIOTECH',
    'キラ製薬  ·  킬라 바이오',
    'LONGEVITY SERUM · TOWER HQ',
  );
  drawBillboardPanel(
    1,
    0,
    '#0b132b',
    '#00f0ff',
    'SYNAPSE-X',
    'NEURAL LINK 9',
    'シナプスX  ·  CONEXIÓN TOTAL',
    'DIRECT CORTEX STREAM 2030',
  );
  drawBillboardPanel(
    0,
    1,
    '#1c0d2e',
    '#ff2ec4',
    'ORBITAL CO',
    'ORBITAL COLA',
    'オービタル  ·  REFRESCO ZERO-G',
    'SYNTHETIC CITRUS FIZZ',
  );
  drawBillboardPanel(
    1,
    1,
    '#0a1f2c',
    '#4ade80',
    'AERO-DYNE',
    'SKYPORT EXPRESS',
    '스카이포트  ·  LIGNES AÉRIENNES',
    'MAGLEV & VTOL SHUTTLE 24/7',
  );

  const holoBillboardAtlas = register(
    configureColorTexture(hbCanvas, 1, 1, maxAnisotropy, THREE.RepeatWrapping),
  );

  // 12. Digital Street Wayfinder & Directional Signboard
  const dwCanvas = document.createElement('canvas');
  dwCanvas.width = 256;
  dwCanvas.height = 512;
  const dwCtx = dwCanvas.getContext('2d')!;
  dwCtx.fillStyle = '#091426';
  dwCtx.fillRect(0, 0, 256, 512);
  dwCtx.strokeStyle = '#00f0ff';
  dwCtx.lineWidth = 6;
  dwCtx.strokeRect(8, 8, 240, 496);
  dwCtx.fillStyle = '#ff2446';
  dwCtx.fillRect(20, 22, 216, 48);
  dwCtx.fillStyle = '#ffffff';
  dwCtx.font = 'bold 24px sans-serif';
  dwCtx.textAlign = 'center';
  dwCtx.fillText('MERIDIAN NAV', 128, 54);

  const navRows: [string, string, string, string, number][] = [
    ['↑', 'KILLA TOWER', 'キラタワー HQ', '#ff2446', 112],
    ['→', 'SKYPORT / BAY', '스카이포트', '#00f0ff', 224],
    ['←', 'GALLERIA', 'ウェスト商業区', '#ff2ec4', 336],
    ['↓', 'VAULT / LOWELL', 'SECTOR SUB-03', '#ffb703', 436],
  ];
  for (const [arrow, label, multi, col, ry] of navRows) {
    dwCtx.fillStyle = 'rgba(255,255,255,0.06)';
    dwCtx.fillRect(20, ry - 26, 216, 86);
    dwCtx.fillStyle = col;
    dwCtx.font = 'bold 42px sans-serif';
    dwCtx.textAlign = 'left';
    dwCtx.fillText(arrow, 32, ry + 14);
    dwCtx.fillStyle = '#f8fafc';
    dwCtx.font = 'bold 21px sans-serif';
    dwCtx.fillText(label, 76, ry + 2);
    dwCtx.fillStyle = col;
    dwCtx.font = '600 17px sans-serif';
    dwCtx.fillText(multi, 76, ry + 32);
  }
  const digitalWayfinder = register(
    configureColorTexture(dwCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 13. Cyber Vending Kiosk Display Texture
  const vkCanvas = document.createElement('canvas');
  vkCanvas.width = 256;
  vkCanvas.height = 512;
  const vkCtx = vkCanvas.getContext('2d')!;
  vkCtx.fillStyle = '#0d1a2e';
  vkCtx.fillRect(0, 0, 256, 512);
  vkCtx.fillStyle = '#00f0ff';
  vkCtx.fillRect(14, 16, 228, 52);
  vkCtx.fillStyle = '#07101f';
  vkCtx.font = 'bold 24px sans-serif';
  vkCtx.textAlign = 'center';
  vkCtx.fillText('KILLA-DRINK 自動', 128, 50);

  const canColors = ['#00f0ff', '#ff2ec4', '#4ade80', '#ff7b00', '#38bdf8', '#e61c38'];
  for (let row = 0; row < 4; row++) {
    vkCtx.fillStyle = '#182b47';
    vkCtx.fillRect(20, 86 + row * 72, 216, 54);
    for (let col = 0; col < 5; col++) {
      vkCtx.fillStyle = canColors[(row + col) % canColors.length];
      vkCtx.fillRect(30 + col * 40, 94 + row * 72, 24, 38);
    }
  }
  vkCtx.fillStyle = '#ff2446';
  vkCtx.fillRect(24, 384, 130, 44);
  vkCtx.fillStyle = '#00f0ff';
  vkCtx.fillRect(166, 384, 66, 44);
  vkCtx.fillStyle = '#020617';
  vkCtx.fillRect(28, 446, 200, 44);
  const vendingFront = register(
    configureColorTexture(vkCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  // 14. Lowell District Hand-Painted Graffiti & Resistance Stencil Atlas (512x512, transparent)
  const grfCanvas = document.createElement('canvas');
  grfCanvas.width = 512;
  grfCanvas.height = 512;
  const gfCtx = grfCanvas.getContext('2d')!;
  gfCtx.clearRect(0, 0, 512, 512);

  // Panel 1 (Top-Left): Rising Phoenix Resistance Stencil
  gfCtx.save();
  gfCtx.translate(128, 120);
  gfCtx.fillStyle = '#ff2446';
  gfCtx.beginPath();
  gfCtx.moveTo(0, -78);
  gfCtx.lineTo(28, -24);
  gfCtx.lineTo(94, -44);
  gfCtx.lineTo(42, 14);
  gfCtx.lineTo(68, 72);
  gfCtx.lineTo(0, 36);
  gfCtx.lineTo(-68, 72);
  gfCtx.lineTo(-42, 14);
  gfCtx.lineTo(-94, -44);
  gfCtx.lineTo(-28, -24);
  gfCtx.closePath();
  gfCtx.fill();
  gfCtx.strokeStyle = '#00f0ff';
  gfCtx.lineWidth = 6;
  gfCtx.stroke();
  gfCtx.fillStyle = '#f8fafc';
  gfCtx.font = 'bold 28px sans-serif';
  gfCtx.textAlign = 'center';
  gfCtx.fillText('PHONIX', 0, 102);
  gfCtx.restore();

  // Panel 2 (Top-Right): Crossed-out "KILLA" + "WAKE UP"
  gfCtx.save();
  gfCtx.translate(384, 128);
  gfCtx.rotate(-0.08);
  gfCtx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  gfCtx.fillRect(-108, -68, 216, 136);
  gfCtx.fillStyle = '#e2e8f0';
  gfCtx.font = 'bold 52px sans-serif';
  gfCtx.textAlign = 'center';
  gfCtx.fillText('KILLA', 0, 6);
  gfCtx.strokeStyle = '#ff2446';
  gfCtx.lineWidth = 10;
  gfCtx.beginPath();
  gfCtx.moveTo(-98, -34);
  gfCtx.lineTo(98, 28);
  gfCtx.moveTo(-98, 28);
  gfCtx.lineTo(98, -34);
  gfCtx.stroke();
  gfCtx.fillStyle = '#00f0ff';
  gfCtx.font = 'bold 30px sans-serif';
  gfCtx.fillText('WAKE UP!', 0, 62);
  gfCtx.restore();

  // Panel 3 (Bottom-Left): "BREAK THE VAULT" + spray paint drips
  gfCtx.save();
  gfCtx.translate(128, 384);
  gfCtx.rotate(0.05);
  gfCtx.fillStyle = '#ff2ec4';
  gfCtx.font = 'bold 34px sans-serif';
  gfCtx.textAlign = 'center';
  gfCtx.fillText('BREAK THE', 0, -24);
  gfCtx.fillStyle = '#facc15';
  gfCtx.font = 'bold 44px sans-serif';
  gfCtx.fillText('VAULT!', 0, 28);
  // Spray drips
  gfCtx.fillStyle = '#ff2ec4';
  for (const dx of [-72, -24, 36, 78]) {
    gfCtx.fillRect(dx, 36, 5, 28 + Math.abs(dx % 19));
  }
  gfCtx.restore();

  // Panel 4 (Bottom-Right): "LOWELL FREE ZONE" + Spray Arrow
  gfCtx.save();
  gfCtx.translate(384, 384);
  gfCtx.fillStyle = '#4ade80';
  gfCtx.font = 'bold 32px sans-serif';
  gfCtx.textAlign = 'center';
  gfCtx.fillText('LOWELL', 0, -34);
  gfCtx.fillStyle = '#ffffff';
  gfCtx.font = 'bold 28px sans-serif';
  gfCtx.fillText('FREE ZONE', 0, 6);
  gfCtx.strokeStyle = '#00f0ff';
  gfCtx.lineWidth = 8;
  gfCtx.beginPath();
  gfCtx.moveTo(-66, 44);
  gfCtx.lineTo(64, 44);
  gfCtx.lineTo(40, 24);
  gfCtx.moveTo(64, 44);
  gfCtx.lineTo(40, 64);
  gfCtx.stroke();
  gfCtx.restore();

  const lowellGraffiti = register(
    configureColorTexture(grfCanvas, 1, 1, maxAnisotropy, THREE.ClampToEdgeWrapping),
  );

  return {
    asphalt,
    asphaltNormal,
    asphaltRoughness,
    sidewalk,
    sidewalkNormal,
    plazaTile,
    plazaNormal,
    glassCurtain,
    glassRoughness,
    glassMetalness,
    brickFacade,
    brickNormal,
    concretePanel,
    concreteNormal,
    grass,
    bark,
    barkNormal,
    stopSign,
    speedSign,
    speed55Sign,
    speed80Sign,
    speed100Sign,
    oneWaySign,
    deadEndSign,
    pedSign,
    streetSign,
    busMapBoard,
    manholeCover,
    drainGrate,
    contactShadow,
    windowGrid,
    holoBillboardAtlas,
    digitalWayfinder,
    vendingFront,
    lowellGraffiti,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.36, 'rgba(255, 255, 255, 0.34)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.09)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
