import * as THREE from 'three';
import {
  domainWarpFbm2D,
  fbm2D,
  heightFieldToNormalMap,
  ridgedNoise2D,
  scalarFieldToDataTexture,
  worleyNoise2D,
} from './worldCricketGraphics.js';

export {
  domainWarpFbm2D,
  fbm2D,
  heightFieldToNormalMap,
  ridgedNoise2D,
  scalarFieldToDataTexture,
  worleyNoise2D,
};

/**
 * Deterministic Mulberry32 PRNG for reproducible procedural PBR textures.
 */
export function createSeededNoise(seed = 1337) {
  let state = (Number(seed) || 1) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Safely creates an offscreen 2D canvas. Returns null in headless / non-canvas environments.
 */
export function createCanvas2D(width, height) {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    return { canvas, ctx };
  } catch {
    return null;
  }
}

function toTexture(canvas, {
  srgb = true,
  repeatX = 1,
  repeatY = 1,
  wrapS = THREE.ClampToEdgeWrapping,
  wrapT = THREE.ClampToEdgeWrapping,
  anisotropy = 16,
} = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = wrapS;
  texture.wrapT = wrapT;
  if (repeatX !== 1 || repeatY !== 1) {
    texture.repeat.set(repeatX, repeatY);
  }
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Rolled clay turf cricket pitch PBR maps (albedo, roughness, bump).
 * Pitch mesh spans width ~3.3m (U: 0..1) and length ~23.2m (V: 0..1, centered at z = 0).
 * Stumps sit at z = ±10.06m -> normalized offset 10.06 / 23.2 = 0.4336 from center (0.5).
 * Popping creases sit at z = ±8.84m -> normalized offset 8.84 / 23.2 = 0.3810 from center.
 */
export function createPitchTextures() {
  const albedoPair = createCanvas2D(1024, 2048);
  if (!albedoPair) {
    return { map: null, roughnessMap: null, bumpMap: null, normalMap: null, aoMap: null };
  }
  const roughPair = createCanvas2D(512, 1024);
  const bumpPair = createCanvas2D(512, 1024);

  const { canvas: aCanvas, ctx: aCtx } = albedoPair;
  const W = aCanvas.width;
  const H = aCanvas.height;
  const rand = createSeededNoise(202601);

  // Base rolled clay gradient (natural, luminous English/ICC sandstone-straw loam with crisp feathered turf verge)
  const baseGrad = aCtx.createLinearGradient(0, 0, W, 0);
  baseGrad.addColorStop(0, '#367530');
  baseGrad.addColorStop(0.045, '#598844');
  baseGrad.addColorStop(0.085, '#b8ab7e');
  baseGrad.addColorStop(0.14, '#e0d1ae');
  baseGrad.addColorStop(0.5, '#ede0c2');
  baseGrad.addColorStop(0.86, '#e2d2b0');
  baseGrad.addColorStop(0.915, '#b6a97c');
  baseGrad.addColorStop(0.955, '#578642');
  baseGrad.addColorStop(1, '#367530');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, W, H);

  // Subtle sun-baked batting-crease dust highlight strictly along the popping crease corridor
  const batPopY = H * (0.5 + (10.06 - 1.22) / 23.2);
  const dustGrad = aCtx.createRadialGradient(W * 0.5, batPopY, 12, W * 0.5, batPopY, W * 0.34);
  dustGrad.addColorStop(0, 'rgba(248, 238, 214, 0.14)');
  dustGrad.addColorStop(1, 'rgba(248, 238, 214, 0)');
  aCtx.fillStyle = dustGrad;
  aCtx.fillRect(W * 0.14, batPopY - H * 0.035, W * 0.72, H * 0.07);

  // Lengthwise heavy-roller sheen bands
  for (let i = 0; i < 18; i += 1) {
    const x = W * (0.1 + (i / 18) * 0.8);
    const bandW = W * (0.024 + rand() * 0.032);
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(252, 242, 218, 0.065)' : 'rgba(136, 110, 72, 0.05)';
    aCtx.fillRect(x, 0, bandW, H);
  }

  // Smooth organic multi-scale clay loam washes (zero blocky low-res grid artifacts!)
  for (let i = 0; i < 84; i += 1) {
    const u = 0.13 + rand() * 0.74;
    const v = 0.05 + rand() * 0.9;
    const clayFbm = domainWarpFbm2D(u * 4.5, v * 14.0, { octaves: 3, warpStrength: 0.35, seed: 20261 });
    const delta = clayFbm - 0.5;
    const cx = u * W;
    const cy = v * H;
    const rad = W * (0.045 + rand() * 0.08);
    const alpha = (Math.abs(delta) * 0.14).toFixed(3);
    const wash = aCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    wash.addColorStop(0, delta > 0 ? `rgba(248, 236, 206, ${alpha})` : `rgba(142, 114, 78, ${alpha})`);
    wash.addColorStop(1, 'rgba(0, 0, 0, 0)');
    aCtx.fillStyle = wash;
    aCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Fine high-frequency rolled-clay mineral micro-grain and crisp feathered grass-blade verge along edges
  for (let i = 0; i < 1200; i += 1) {
    const x = rand() * W;
    const y = rand() * H;
    const edgeFactor = Math.min(x / W, 1 - x / W);
    const endFactor = Math.min(y / H, 1 - y / H);
    if (edgeFactor < 0.125 || endFactor < 0.045) {
      aCtx.fillStyle = rand() > 0.45 ? 'rgba(60, 120, 48, 0.28)' : 'rgba(138, 154, 82, 0.22)';
      aCtx.fillRect(x, y, 1.8 + rand() * 2.6, 3 + rand() * 8);
    } else {
      aCtx.fillStyle = rand() > 0.5 ? 'rgba(154, 128, 90, 0.11)' : 'rgba(238, 224, 194, 0.11)';
      aCtx.fillRect(x, y, 1.5 + rand() * 2.5, 2 + rand() * 4.5);
    }
  }

  // Subtle realistic bowler landing scuffs strictly near the bowler popping crease & ultra-faint batter crease wear
  const drawSubtleCreaseWear = (centerY, dir, count, spanFrac, maxOpacity, sizeScale) => {
    for (let i = 0; i < count; i += 1) {
      const fx = W * (0.36 + rand() * 0.28);
      const fy = centerY + dir * (rand() * H * spanFrac);
      const rx = (3.5 + rand() * 5.2) * sizeScale;
      const ry = (5.5 + rand() * 8.0) * sizeScale;
      aCtx.fillStyle = `rgba(116, 90, 56, ${(maxOpacity * (0.55 + rand() * 0.45)).toFixed(3)})`;
      aCtx.beginPath();
      aCtx.ellipse(fx, fy, rx, ry, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
      aCtx.fill();
    }
  };
  drawSubtleCreaseWear(H * 0.122, 1, 16, 0.042, 0.068, 1.0);
  drawSubtleCreaseWear(H * 0.878, -1, 8, 0.018, 0.052, 0.82);

  // Delicate sun-baked hairline cracks on the good-length corridor
  const crackSeeds = [];
  for (let i = 0; i < 54; i += 1) {
    const cx = W * (0.2 + rand() * 0.6);
    const cy = H * (0.18 + rand() * 0.64);
    const segments = [];
    let px = cx;
    let py = cy;
    segments.push([px, py]);
    for (let s = 0; s < 5; s += 1) {
      px += (rand() - 0.5) * 34;
      py += (rand() - 0.5) * 44;
      segments.push([px, py]);
    }
    crackSeeds.push(segments);
    aCtx.strokeStyle = 'rgba(102, 76, 46, 0.24)';
    aCtx.lineWidth = 1.2 + rand() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(segments[0][0], segments[0][1]);
    for (let s = 1; s < segments.length; s += 1) {
      aCtx.lineTo(segments[s][0], segments[s][1]);
    }
    aCtx.stroke();
  }

  // Razor-sharp painted white chalk creases (real cricket markings scaled to 3.3m x 23.2m pitch)
  const drawEndCreases = (stumpNormY, towardsCenterSign) => {
    const stumpY = H * stumpNormY;
    const popY = H * (stumpNormY + towardsCenterSign * (1.22 / 23.2));
    const backY = H * (stumpNormY - towardsCenterSign * (1.22 / 23.2));
    const returnHalfW = W * (1.32 / 3.3);
    const popHalfW = W * (1.52 / 3.3);
    const wideHalfW = W * (0.89 / 3.3);
    const cx = W * 0.5;

    aCtx.strokeStyle = 'rgba(252, 250, 244, 0.96)';
    aCtx.lineWidth = 8.4;
    aCtx.lineCap = 'butt';

    // Bowling crease (through stumps)
    aCtx.beginPath();
    aCtx.moveTo(cx - returnHalfW, stumpY);
    aCtx.lineTo(cx + returnHalfW, stumpY);
    aCtx.stroke();

    // Popping crease (extended white line in front of stumps)
    aCtx.lineWidth = 9.2;
    aCtx.beginPath();
    aCtx.moveTo(cx - popHalfW, popY);
    aCtx.lineTo(cx + popHalfW, popY);
    aCtx.stroke();

    // Left & right return creases
    aCtx.lineWidth = 7.6;
    aCtx.beginPath();
    aCtx.moveTo(cx - returnHalfW, popY);
    aCtx.lineTo(cx - returnHalfW, backY);
    aCtx.moveTo(cx + returnHalfW, popY);
    aCtx.lineTo(cx + returnHalfW, backY);
    aCtx.stroke();

    // Crisp wide guidelines between bowling and popping crease
    aCtx.strokeStyle = 'rgba(250, 248, 242, 0.72)';
    aCtx.lineWidth = 5.0;
    aCtx.beginPath();
    aCtx.moveTo(cx - wideHalfW, stumpY);
    aCtx.lineTo(cx - wideHalfW, popY);
    aCtx.moveTo(cx + wideHalfW, stumpY);
    aCtx.lineTo(cx + wideHalfW, popY);
    aCtx.stroke();
  };

  // Top end (bowler, z = -10.06 -> v ≈ 0.0664) & bottom end (batter, z = +10.06 -> v ≈ 0.9336)
  drawEndCreases(0.5 - 10.06 / 23.2, 1);
  drawEndCreases(0.5 + 10.06 / 23.2, -1);

  // Roughness map: smoother rolled central strip, rougher grass borders & footmarks
  let roughnessMap = null;
  if (roughPair) {
    const rCtx = roughPair.ctx;
    const rW = roughPair.canvas.width;
    const rH = roughPair.canvas.height;
    const rGrad = rCtx.createLinearGradient(0, 0, rW, 0);
    rGrad.addColorStop(0, '#ededed');
    rGrad.addColorStop(0.14, '#c4c4c4');
    rGrad.addColorStop(0.5, '#b2b2b2');
    rGrad.addColorStop(0.86, '#c4c4c4');
    rGrad.addColorStop(1, '#ededed');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(0, 0, rW, rH);
    for (let i = 0; i < 650; i += 1) {
      const gx = rand() * rW;
      const gy = rand() * rH;
      const shade = Math.round(160 + rand() * 75);
      rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      rCtx.fillRect(gx, gy, 3 + rand() * 6, 3 + rand() * 9);
    }
    roughnessMap = toTexture(roughPair.canvas, { srgb: false, anisotropy: 16 });
  }

  // Bump map: subtle clay stipple + recessed cracks
  let bumpMap = null;
  if (bumpPair) {
    const bCtx = bumpPair.ctx;
    const bW = bumpPair.canvas.width;
    const bH = bumpPair.canvas.height;
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, bW, bH);
    for (let i = 0; i < 1200; i += 1) {
      const bx = rand() * bW;
      const by = rand() * bH;
      const v = Math.round(112 + rand() * 34);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(bx, by, 2 + rand() * 4, 2 + rand() * 5);
    }
    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 1.4;
    const sx = bW / W;
    const sy = bH / H;
    for (const segs of crackSeeds) {
      bCtx.beginPath();
      bCtx.moveTo(segs[0][0] * sx, segs[0][1] * sy);
      for (let s = 1; s < segs.length; s += 1) {
        bCtx.lineTo(segs[s][0] * sx, segs[s][1] * sy);
      }
      bCtx.stroke();
    }
    bumpMap = toTexture(bumpPair.canvas, { srgb: false, anisotropy: 16 });
  }

  // High-craft procedural normalMap (Sobel tangent-space) + cavity aoMap from coherent fBm + subtle hairline Worley cracks
  const nW = 128;
  const nH = 256;
  const pitchHeights = new Float32Array(nW * nH);
  const pitchAo = new Float32Array(nW * nH);
  for (let y = 0; y < nH; y += 1) {
    const v = y / (nH - 1);
    const inCorridorV = v > 0.14 && v < 0.86 ? 1 : 0.25;
    for (let x = 0; x < nW; x += 1) {
      const u = x / (nW - 1);
      const edgeDist = Math.min(u, 1 - u);
      const clayFade = edgeDist < 0.16 ? edgeDist / 0.16 : 1;
      const baseFbm = fbm2D(u * 14, v * 42, { octaves: 4, seed: 20263 });
      const fineRidge = ridgedNoise2D(u * 28, v * 68, { octaves: 3, seed: 20267 });
      const crackCell = worleyNoise2D(u * 12.0, v * 36.0, 20269);
      const crackDip =
        crackCell.edge < 0.036 ? (1 - crackCell.edge / 0.036) * 0.16 * inCorridorV * clayFade : 0;
      const idx = y * nW + x;
      pitchHeights[idx] = Math.max(
        0,
        Math.min(1, 0.54 + (baseFbm - 0.5) * 0.14 + (fineRidge - 0.5) * 0.08 - crackDip)
      );
      const crackAo = 1 - crackDip * 0.48;
      pitchAo[idx] = Math.max(0.82, Math.min(1, crackAo * (0.95 + baseFbm * 0.05)));
    }
  }
  const normalMap = heightFieldToNormalMap(pitchHeights, nW, nH, { strength: 1.25, anisotropy: 16 });
  const aoMap = scalarFieldToDataTexture(pitchAo, nW, nH, { anisotropy: 16 });

  const map = toTexture(aCanvas, { srgb: true, anisotropy: 16 });
  return { map, roughnessMap, bumpMap, normalMap, aoMap };
}

/**
 * Mowed lush stadium outfield textures (2048x2048 hyper-crisp albedo + anisotropic mowing-stripe roughness
 * + high-frequency tiled grass-blade normalMap + aoMap).
 * Mapped onto a 152m × 152m ground disc (radius 76m: playing field 0..68m, visible mowed turf apron 68..75.5m).
 */
export function createOutfieldTextures(isDark = false) {
  const albedoPair = createCanvas2D(2048, 2048);
  if (!albedoPair) {
    return { map: null, roughnessMap: null, normalMap: null, aoMap: null };
  }
  const roughPair = createCanvas2D(1024, 1024);
  const { canvas: aCanvas, ctx: aCtx } = albedoPair;
  const W = aCanvas.width;
  const H = aCanvas.height;
  const rand = createSeededNoise(isDark ? 8842 : 4412);
  const cx = W * 0.5;
  const cy = H * 0.5;
  const metersToPx = W / 152;

  // 1. Broadcast-grade high-contrast two-tone N-S mowed turf stripes centered symmetrically on middle stump
  const lightStripe = isDark ? '#257d47' : '#4aa13e';
  const darkStripe = isDark ? '#16522e' : '#2f7b2e';
  const stripeCount = 23;
  const stripeW = W / stripeCount;

  for (let i = 0; i < stripeCount; i += 1) {
    aCtx.fillStyle = i % 2 === 0 ? lightStripe : darkStripe;
    aCtx.fillRect(i * stripeW, 0, stripeW + 1, H);
  }

  // 2. Crisp international cross-cut E-W mowed bands creating a broadcast checkerboard pattern
  const crossBandCount = 23;
  const crossBandH = H / crossBandCount;
  for (let j = 0; j < crossBandCount; j += 1) {
    aCtx.fillStyle = j % 2 === 0
      ? (isDark ? 'rgba(66, 174, 102, 0.16)' : 'rgba(164, 226, 100, 0.17)')
      : (isDark ? 'rgba(8, 34, 20, 0.18)' : 'rgba(20, 66, 24, 0.15)');
    aCtx.fillRect(0, j * crossBandH, W, crossBandH + 1);
  }

  // 3. Crisp concentric circular mowing rings radiating from center square (classic Lord's / ICC broadcast pattern)
  const ringStep = 68;
  for (let r = 112; r < 67.5 * metersToPx; r += ringStep) {
    const isLightRing = Math.round(r / ringStep) % 2 === 0;
    aCtx.strokeStyle = isLightRing
      ? (isDark ? 'rgba(86, 192, 122, 0.14)' : 'rgba(182, 234, 118, 0.16)')
      : (isDark ? 'rgba(6, 30, 16, 0.14)' : 'rgba(18, 56, 22, 0.12)');
    aCtx.lineWidth = ringStep * 0.5;
    aCtx.beginPath();
    aCtx.arc(cx, cy, r, 0, Math.PI * 2);
    aCtx.stroke();
  }

  // 4. Smooth organic turf moisture washes + 7,500 razor-sharp fine grass-blade micro-tufts (zero blocky grid cells!)
  for (let i = 0; i < 96; i += 1) {
    const u = rand();
    const v = rand();
    const fbmVal = domainWarpFbm2D(u * 9, v * 9, {
      octaves: 3,
      warpStrength: 0.35,
      seed: isDark ? 8849 : 4421,
    });
    const delta = fbmVal - 0.5;
    const gx = u * W;
    const gy = v * H;
    const rad = W * (0.03 + rand() * 0.055);
    const alpha = (Math.abs(delta) * 0.15).toFixed(3);
    const grad = aCtx.createRadialGradient(gx, gy, 2, gx, gy, rad);
    grad.addColorStop(
      0,
      delta > 0
        ? (isDark ? `rgba(76, 180, 110, ${alpha})` : `rgba(176, 230, 108, ${alpha})`)
        : `rgba(8, 36, 16, ${alpha})`
    );
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 2400; i += 1) {
    const gx = rand() * W;
    const gy = rand() * H;
    aCtx.fillStyle = rand() > 0.5
      ? (isDark ? 'rgba(78, 174, 108, 0.17)' : 'rgba(154, 212, 102, 0.18)')
      : 'rgba(10, 38, 16, 0.18)';
    aCtx.fillRect(gx, gy, 2.2, 3.0 + rand() * 5.0);
  }

  // 5. Gentle radial lighting focus (keeps outer mowing patterns and perimeter apron crisp & clearly visible!)
  const vig = aCtx.createRadialGradient(cx, cy, W * 0.12, cx, cy, W * 0.52);
  if (isDark) {
    vig.addColorStop(0, 'rgba(84, 190, 120, 0.12)');
    vig.addColorStop(0.68, 'rgba(10, 32, 20, 0.05)');
    vig.addColorStop(1, 'rgba(6, 20, 14, 0.2)');
  } else {
    vig.addColorStop(0, 'rgba(255, 248, 214, 0.08)');
    vig.addColorStop(0.7, 'rgba(22, 54, 28, 0.03)');
    vig.addColorStop(1, 'rgba(18, 46, 24, 0.12)');
  }
  aCtx.fillStyle = vig;
  aCtx.fillRect(0, 0, W, H);

  // 6. Authentic multi-strip center pitch square (closely mown table with flanking unused/practice strips)
  const sqW = 16.5 * metersToPx;
  const sqH = 25.4 * metersToPx;
  aCtx.fillStyle = isDark ? 'rgba(98, 148, 84, 0.22)' : 'rgba(164, 198, 106, 0.24)';
  aCtx.fillRect(cx - sqW / 2, cy - sqH / 2, sqW, sqH);
  const sideStripOffsetsM = [-5.4, -2.7, 2.7, 5.4];
  const sideStripW = 2.1 * metersToPx;
  const sideStripH = 22.8 * metersToPx;
  for (const offM of sideStripOffsetsM) {
    aCtx.fillStyle = isDark ? 'rgba(148, 146, 102, 0.16)' : 'rgba(196, 186, 134, 0.22)';
    aCtx.fillRect(cx + offM * metersToPx - sideStripW * 0.5, cy - sideStripH * 0.5, sideStripW, sideStripH);
  }

  // 7. Distinct, clearly VISIBLE closely-mown perimeter turf apron outside the 68m boundary rope (68.0m -> 75.6m)
  const rBoundaryPx = 68 * metersToPx;
  const apronWidthPx = (76 - 68) * metersToPx;
  aCtx.save();
  aCtx.strokeStyle = isDark ? '#1d683e' : '#50a645';
  aCtx.lineWidth = apronWidthPx;
  aCtx.beginPath();
  aCtx.arc(cx, cy, rBoundaryPx + apronWidthPx * 0.5, 0, Math.PI * 2);
  aCtx.stroke();

  // Subtle concentric perimeter mower pass & service track stripe inside the 68..75.5m grass apron
  aCtx.strokeStyle = isDark ? 'rgba(84, 186, 122, 0.24)' : 'rgba(198, 238, 134, 0.28)';
  aCtx.lineWidth = 2.4 * metersToPx;
  aCtx.beginPath();
  aCtx.arc(cx, cy, 71.8 * metersToPx, 0, Math.PI * 2);
  aCtx.stroke();

  // Crisp subtle seam line right inside the 75.5m LED board base
  aCtx.strokeStyle = isDark ? 'rgba(10, 28, 20, 0.45)' : 'rgba(28, 54, 28, 0.34)';
  aCtx.lineWidth = 1.0 * metersToPx;
  aCtx.beginPath();
  aCtx.arc(cx, cy, 75.2 * metersToPx, 0, Math.PI * 2);
  aCtx.stroke();
  aCtx.restore();

  // 8. Razor-sharp 30-yard dashed white fielding circle (27.43m semicircles around z = ±10.06m)
  const r30 = 27.43 * metersToPx;
  const stumpOffsetPx = 10.06 * metersToPx;
  aCtx.save();
  aCtx.strokeStyle = isDark ? 'rgba(244, 250, 246, 0.88)' : 'rgba(255, 255, 250, 0.94)';
  aCtx.lineWidth = 6.6;
  aCtx.setLineDash([24, 20]);
  aCtx.beginPath();
  aCtx.arc(cx, cy - stumpOffsetPx, r30, Math.PI, 0, false);
  aCtx.lineTo(cx + r30, cy + stumpOffsetPx);
  aCtx.arc(cx, cy + stumpOffsetPx, r30, 0, Math.PI, false);
  aCtx.closePath();
  aCtx.stroke();
  aCtx.restore();

  // 9. Crisp boundary chalk line at 67.55m (just inside the 68m white padded rope cushions)
  aCtx.strokeStyle = isDark ? 'rgba(244, 250, 246, 0.86)' : 'rgba(255, 254, 250, 0.94)';
  aCtx.lineWidth = 7.2;
  aCtx.beginPath();
  aCtx.arc(cx, cy, 67.55 * metersToPx, 0, Math.PI * 2);
  aCtx.stroke();

  // Roughness map encoding sharp cross-cut checkerboard anisotropic mowing sheen + dew micro-variation
  let roughnessMap = null;
  if (roughPair) {
    const rCtx = roughPair.ctx;
    const rW = roughPair.canvas.width;
    const rH = roughPair.canvas.height;
    const rStripeW = rW / stripeCount;
    const rBandH = rH / crossBandCount;
    for (let i = 0; i < stripeCount; i += 1) {
      for (let j = 0; j < crossBandCount; j += 1) {
        const isBright = (i + j) % 2 === 0;
        const nVal = fbm2D(i * 0.45, j * 0.45, { octaves: 3, seed: isDark ? 8891 : 4451 });
        const baseShade = isDark
          ? (isBright ? 138 : 210)
          : (isBright ? 156 : 230);
        const shade = Math.max(100, Math.min(248, Math.round(baseShade + (nVal - 0.5) * 30)));
        rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
        rCtx.fillRect(i * rStripeW, j * rBandH, rStripeW + 1, rBandH + 1);
      }
    }
    roughnessMap = toTexture(roughPair.canvas, { srgb: false, anisotropy: 16 });
  }

  // Seamlessly tiled high-frequency grass-blade micro-normalMap (128x128 tiled 48x48 = effective 6144x6144 grass relief!)
  const nSize = 128;
  const turfHeights = new Float32Array(nSize * nSize);
  for (let y = 0; y < nSize; y += 1) {
    const v = y / nSize;
    for (let x = 0; x < nSize; x += 1) {
      const u = x / nSize;
      const bladeFbm = fbm2D(u * 16, v * 16, {
        octaves: 3,
        seed: isDark ? 8863 : 4441,
        periodX: 16,
        periodY: 16,
      });
      const fineNoise = ridgedNoise2D(u * 32, v * 32, {
        octaves: 2,
        seed: 4447,
        periodX: 32,
        periodY: 32,
      });
      turfHeights[y * nSize + x] = Math.max(
        0,
        Math.min(1, 0.5 + (bladeFbm - 0.5) * 0.28 + (fineNoise - 0.5) * 0.2)
      );
    }
  }
  const normalMap = heightFieldToNormalMap(turfHeights, nSize, nSize, {
    strength: 1.35,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 48,
    repeatY: 48,
    anisotropy: 16,
    tileX: true,
    tileY: true,
  });

  // Smooth architectural boundary-rope & perimeter-wall cavity aoMap (1x1 radial mapping)
  const aoSize = 128;
  const turfAo = new Float32Array(aoSize * aoSize);
  for (let y = 0; y < aoSize; y += 1) {
    const v = y / (aoSize - 1);
    const dyM = (v - 0.5) * 152;
    for (let x = 0; x < aoSize; x += 1) {
      const u = x / (aoSize - 1);
      const dxM = (u - 0.5) * 152;
      const distM = Math.hypot(dxM, dyM);
      let ao = 0.96 + fbm2D(u * 14, v * 14, { octaves: 2, seed: 4481 }) * 0.04;
      const ropeDelta = Math.abs(distM - 68.0);
      if (ropeDelta < 1.5) {
        ao *= 1 - (1 - ropeDelta / 1.5) * 0.2;
      }
      if (distM > 72.0) {
        const rimT = Math.min(1, (distM - 72.0) / 4.0);
        ao *= 1 - rimT * rimT * 0.26;
      }
      turfAo[y * aoSize + x] = Math.max(0.68, Math.min(1, ao));
    }
  }
  const aoMap = scalarFieldToDataTexture(turfAo, aoSize, aoSize, { anisotropy: 16 });

  const map = toTexture(aCanvas, { srgb: true, anisotropy: 16 });
  return { map, roughnessMap, normalMap, aoMap };
}

/**
 * Hand-grained English Willow cricket bat textures (blade albedo + bump + normalMap + roughnessMap + aoMap,
 * chevron rubber grip albedo + bump + normalMap + roughnessMap).
 */
export function createWillowBatTextures() {
  const bladePair = createCanvas2D(512, 1024);
  if (!bladePair) {
    return {
      map: null,
      bumpMap: null,
      normalMap: null,
      roughnessMap: null,
      aoMap: null,
      gripMap: null,
      gripBumpMap: null,
      gripNormalMap: null,
      gripRoughnessMap: null,
    };
  }
  const bumpPair = createCanvas2D(512, 1024);
  const gripPair = createCanvas2D(256, 512);
  const gripBumpPair = createCanvas2D(256, 512);

  const { canvas: bCanvas, ctx: bCtx } = bladePair;
  const W = bCanvas.width;
  const H = bCanvas.height;
  const rand = createSeededNoise(90125);

  // Warm natural pressed Grade-1 English willow base with subtle sweet-spot sheen & crisp edge bevel shading
  const willowGrad = bCtx.createLinearGradient(0, 0, W, 0);
  willowGrad.addColorStop(0, '#c29252');
  willowGrad.addColorStop(0.08, '#edd5a4');
  willowGrad.addColorStop(0.42, '#f6e4bc');
  willowGrad.addColorStop(0.5, '#faf0d4');
  willowGrad.addColorStop(0.58, '#f4e0b6');
  willowGrad.addColorStop(0.92, '#e2c084');
  willowGrad.addColorStop(1, '#b48347');
  bCtx.fillStyle = willowGrad;
  bCtx.fillRect(0, 0, W, H);

  // Subtle pressed sweet-spot driving zone glow (y = 0.56..0.82)
  const sweetGlow = bCtx.createRadialGradient(W * 0.5, H * 0.68, 12, W * 0.5, H * 0.68, W * 0.44);
  sweetGlow.addColorStop(0, 'rgba(255, 250, 236, 0.24)');
  sweetGlow.addColorStop(1, 'rgba(255, 250, 236, 0)');
  bCtx.fillStyle = sweetGlow;
  bCtx.fillRect(0, H * 0.44, W, H * 0.46);

  // 10 straight narrow Grade-1 English willow sapwood/heartwood growth grains
  const grainPositions = [];
  for (let i = 0; i < 10; i += 1) {
    const gx = W * (0.095 + (i / 9) * 0.81) + (rand() - 0.5) * 4;
    grainPositions.push(gx);
    bCtx.strokeStyle = i >= 7 ? 'rgba(132, 90, 44, 0.23)' : 'rgba(150, 108, 56, 0.17)';
    bCtx.lineWidth = 1.1 + rand() * 0.65;
    bCtx.beginPath();
    bCtx.moveTo(gx, 0);
    for (let y = 64; y <= H; y += 64) {
      bCtx.lineTo(gx + Math.sin(y * 0.008 + i) * 2.1, y);
    }
    bCtx.stroke();
  }

  // Fine longitudinal wood micro-fibers
  for (let i = 0; i < 420; i += 1) {
    const fx = rand() * W;
    const fy = rand() * H;
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(255, 248, 232, 0.14)' : 'rgba(148, 108, 58, 0.1)';
    bCtx.fillRect(fx, fy, 1.4, 24 + rand() * 90);
  }

  // Authentic V-splice wood grain wedge at top shoulder where cane handle joins willow blade
  bCtx.fillStyle = '#7e4f24';
  bCtx.beginPath();
  bCtx.moveTo(W * 0.32, 0);
  bCtx.lineTo(W * 0.68, 0);
  bCtx.lineTo(W * 0.5, H * 0.14);
  bCtx.closePath();
  bCtx.fill();
  bCtx.strokeStyle = 'rgba(246, 232, 198, 0.55)';
  bCtx.lineWidth = 3;
  bCtx.stroke();

  // Tasteful minimal heritage shoulder/waist crest graphics (upper-mid region)
  const bandTop = H * 0.24;
  const bandH = H * 0.16;
  bCtx.fillStyle = '#14492c';
  bCtx.beginPath();
  bCtx.moveTo(W * 0.1, bandTop);
  bCtx.lineTo(W * 0.9, bandTop);
  bCtx.lineTo(W * 0.9, bandTop + bandH * 0.68);
  bCtx.lineTo(W * 0.5, bandTop + bandH);
  bCtx.lineTo(W * 0.1, bandTop + bandH * 0.68);
  bCtx.closePath();
  bCtx.fill();

  bCtx.strokeStyle = '#c8a24c';
  bCtx.lineWidth = 5;
  bCtx.stroke();

  bCtx.fillStyle = '#f6eed9';
  bCtx.font = '600 42px "Plus Jakarta Sans", system-ui, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('WCL', W * 0.5, bandTop + bandH * 0.42);

  bCtx.fillStyle = '#d7b76a';
  bCtx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  bCtx.fillText('TMB GRADE ONE WILLOW', W * 0.5, bandTop + bandH * 0.68);

  // Subtle seasoned leather ball impact scuff marks near sweet spot
  for (let i = 0; i < 14; i += 1) {
    const sx = W * (0.32 + rand() * 0.36);
    const sy = H * (0.56 + rand() * 0.24);
    const sr = 9 + rand() * 14;
    bCtx.fillStyle = i % 3 === 0 ? 'rgba(240, 236, 224, 0.16)' : 'rgba(145, 36, 36, 0.11)';
    bCtx.beginPath();
    bCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Dark rubber toe guard strip along bottom edge
  bCtx.fillStyle = '#1e2220';
  bCtx.fillRect(0, H * 0.955, W, H * 0.045);

  let bumpMap = null;
  if (bumpPair) {
    const bmCtx = bumpPair.ctx;
    const spineGrad = bmCtx.createLinearGradient(0, 0, W, 0);
    spineGrad.addColorStop(0, '#727272');
    spineGrad.addColorStop(0.45, '#8c8c8c');
    spineGrad.addColorStop(0.5, '#9e9e9e');
    spineGrad.addColorStop(0.55, '#8c8c8c');
    spineGrad.addColorStop(1, '#727272');
    bmCtx.fillStyle = spineGrad;
    bmCtx.fillRect(0, 0, W, H);
    bmCtx.strokeStyle = '#606060';
    bmCtx.lineWidth = 2;
    for (const gx of grainPositions) {
      bmCtx.beginPath();
      bmCtx.moveTo(gx, 0);
      bmCtx.lineTo(gx, H);
      bmCtx.stroke();
    }
    bumpMap = toTexture(bumpPair.canvas, { srgb: false, anisotropy: 16 });
  }

  // Ribbed chevron + octopus-cone rubber grip for handle
  let gripMap = null;
  let gripBumpMap = null;
  if (gripPair) {
    const gCtx = gripPair.ctx;
    const gW = gripPair.canvas.width;
    const gH = gripPair.canvas.height;
    gCtx.fillStyle = '#181e1c';
    gCtx.fillRect(0, 0, gW, gH);

    // Subtle team-emerald top/bottom collar bands + tapered rubber grip cone ring
    gCtx.fillStyle = '#1c5e3a';
    gCtx.fillRect(0, 0, gW, 24);
    gCtx.fillRect(0, gH - 32, gW, 32);
    gCtx.fillStyle = '#d4af37';
    gCtx.fillRect(0, 24, gW, 4);
    gCtx.fillRect(0, gH - 36, gW, 4);

    // Repeating dual-chevron rubber traction ridges
    gCtx.strokeStyle = '#303b36';
    gCtx.lineWidth = 5;
    for (let y = 36; y < gH - 40; y += 18) {
      gCtx.beginPath();
      gCtx.moveTo(0, y + 10);
      gCtx.lineTo(gW * 0.5, y);
      gCtx.lineTo(gW, y + 10);
      gCtx.stroke();
    }
    gripMap = toTexture(gripPair.canvas, {
      srgb: true,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    });
  }

  if (gripBumpPair) {
    const gbCtx = gripBumpPair.ctx;
    const gW = gripBumpPair.canvas.width;
    const gH = gripBumpPair.canvas.height;
    gbCtx.fillStyle = '#585858';
    gbCtx.fillRect(0, 0, gW, gH);
    gbCtx.strokeStyle = '#e0e0e0';
    gbCtx.lineWidth = 6;
    for (let y = 32; y < gH - 32; y += 20) {
      gbCtx.beginPath();
      gbCtx.moveTo(0, y + 10);
      gbCtx.lineTo(gW * 0.5, y);
      gbCtx.lineTo(gW, y + 10);
      gbCtx.stroke();
    }
    gripBumpMap = toTexture(gripBumpPair.canvas, {
      srgb: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    });
  }

  // Procedural normalMap, roughnessMap (oiled sweet-spot vs matte edge/toe), and spine/splice aoMap for English willow
  const wW = 96;
  const wH = 192;
  const willowH = new Float32Array(wW * wH);
  const willowR = new Float32Array(wW * wH);
  const willowAo = new Float32Array(wW * wH);
  for (let y = 0; y < wH; y += 1) {
    const v = y / (wH - 1);
    const isToe = v > 0.945;
    for (let x = 0; x < wW; x += 1) {
      const u = x / (wW - 1);
      const centerDist = Math.abs(u - 0.5) * 2;
      const warp = domainWarpFbm2D(u * 6, v * 2.5, { octaves: 3, warpStrength: 0.28, seed: 90131 });
      const grain = Math.sin((u * 10 + warp * 1.35) * Math.PI * 2) * 0.5 + 0.5;
      const spine = Math.max(0, 1 - centerDist * 1.15);
      const idx = y * wW + x;
      willowH[idx] = isToe ? 0.35 + warp * 0.15 : 0.42 + spine * 0.25 + grain * 0.2 + (warp - 0.5) * 0.12;
      const sweetFactor = Math.exp(-Math.pow((v - 0.68) / 0.18, 2)) * (1 - centerDist * 0.65);
      willowR[idx] = isToe ? 0.86 : Math.max(0.24, Math.min(0.76, 0.48 - sweetFactor * 0.18 + (1 - grain) * 0.08 + centerDist * 0.12));
      willowAo[idx] = Math.max(0.68, Math.min(1, 0.96 - centerDist * centerDist * 0.18 - (v < 0.12 ? (0.12 - v) * 0.8 : 0)));
    }
  }
  const normalMap = heightFieldToNormalMap(willowH, wW, wH, { strength: 1.8, anisotropy: 16 });
  const roughnessMap = scalarFieldToDataTexture(willowR, wW, wH, { anisotropy: 16 });
  const aoMap = scalarFieldToDataTexture(willowAo, wW, wH, { anisotropy: 16 });

  // Procedural tangent-space normalMap & roughnessMap for ribbed chevron rubber grip
  const gN = 64;
  const gM = 128;
  const gripH = new Float32Array(gN * gM);
  const gripR = new Float32Array(gN * gM);
  for (let y = 0; y < gM; y += 1) {
    const v = y / (gM - 1);
    for (let x = 0; x < gN; x += 1) {
      const u = x / (gN - 1);
      const chevron = Math.sin((v * 22 + Math.abs(u - 0.5) * 4.5) * Math.PI * 2) * 0.5 + 0.5;
      const micro = fbm2D(u * 16, v * 32, { octaves: 2, seed: 90155, periodX: 16 });
      const idx = y * gN + x;
      gripH[idx] = 0.25 + chevron * 0.65 + micro * 0.1;
      gripR[idx] = 0.72 + (1 - chevron) * 0.2;
    }
  }
  const gripNormalMap = heightFieldToNormalMap(gripH, gN, gM, {
    strength: 3.0,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    tileX: true,
  });
  const gripRoughnessMap = scalarFieldToDataTexture(gripR, gN, gM, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });

  const map = toTexture(bCanvas, { srgb: true, anisotropy: 16 });
  return {
    map,
    bumpMap,
    normalMap,
    roughnessMap,
    aoMap,
    gripMap,
    gripBumpMap,
    gripNormalMap,
    gripRoughnessMap,
  };
}

/**
 * Hand-stitched glossy leather cricket ball textures (albedo, bump, normalMap, roughnessMap, aoMap).
 * Light = Cherry Red Test Ball with white linen seam.
 * Dark = Kookaburra White Night T20 Ball with dark-emerald & gold primary seam.
 */
export function createCricketBallTextures(isDark = false) {
  const albedoPair = createCanvas2D(512, 256);
  if (!albedoPair) {
    return { map: null, bumpMap: null, normalMap: null, roughnessMap: null, aoMap: null };
  }
  const bumpPair = createCanvas2D(512, 256);
  const roughPair = createCanvas2D(512, 256);

  const { canvas: aCanvas, ctx: aCtx } = albedoPair;
  const W = aCanvas.width;
  const H = aCanvas.height;
  const eqY = H * 0.5;
  const rand = createSeededNoise(isDark ? 7711 : 3309);

  // Two-hemisphere leather shading (slightly shinier top half, subtly scuffed bottom half)
  const leatherGrad = aCtx.createLinearGradient(0, 0, 0, H);
  if (isDark) {
    leatherGrad.addColorStop(0, '#f7f5ee');
    leatherGrad.addColorStop(0.48, '#f3f1ea');
    leatherGrad.addColorStop(0.52, '#ede9de');
    leatherGrad.addColorStop(1, '#e4dfd2');
  } else {
    leatherGrad.addColorStop(0, '#99181e');
    leatherGrad.addColorStop(0.48, '#8b1419');
    leatherGrad.addColorStop(0.52, '#7d1116');
    leatherGrad.addColorStop(1, '#6f0f13');
  }
  aCtx.fillStyle = leatherGrad;
  aCtx.fillRect(0, 0, W, H);

  // Fine organic leather micro-grain pores
  for (let i = 0; i < 1400; i += 1) {
    const lx = rand() * W;
    const ly = rand() * H;
    aCtx.fillStyle = isDark
      ? (rand() > 0.5 ? 'rgba(205, 198, 182, 0.16)' : 'rgba(255, 255, 255, 0.18)')
      : (rand() > 0.5 ? 'rgba(60, 4, 8, 0.14)' : 'rgba(190, 48, 52, 0.12)');
    aCtx.fillRect(lx, ly, 2, 2);
  }

  // Subtle recessed equatorial seam channel
  aCtx.fillStyle = isDark ? 'rgba(42, 68, 52, 0.35)' : 'rgba(48, 5, 8, 0.48)';
  aCtx.fillRect(0, eqY - 7, W, 14);

  // Quarter-seam subtle meridian lines at U = 0.25 and U = 0.75
  aCtx.strokeStyle = isDark ? 'rgba(128, 122, 108, 0.22)' : 'rgba(54, 7, 10, 0.32)';
  aCtx.lineWidth = 2;
  aCtx.beginPath();
  aCtx.moveTo(W * 0.25, 0);
  aCtx.lineTo(W * 0.25, H);
  aCtx.moveTo(W * 0.75, 0);
  aCtx.lineTo(W * 0.75, H);
  aCtx.stroke();

  // Primary double-row angled linen stitches along equator
  const stitchPrimary = isDark ? '#1e5335' : '#f7f3e6';
  const stitchSecondary = isDark ? '#b5923d' : '#ded6c0';
  const stitchCount = 56;
  const stepX = W / stitchCount;

  for (let i = 0; i < stitchCount; i += 1) {
    const sx = i * stepX + stepX * 0.2;
    for (const rowOffset of [-4.2, 4.2]) {
      aCtx.strokeStyle = i % 2 === 0 ? stitchPrimary : stitchSecondary;
      aCtx.lineWidth = 2.4;
      aCtx.beginPath();
      aCtx.moveTo(sx, eqY + rowOffset - 1.5);
      aCtx.lineTo(sx + stepX * 0.56, eqY + rowOffset + 1.5);
      aCtx.stroke();
    }
    // Inner fine center lock-stitch
    aCtx.strokeStyle = stitchPrimary;
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.moveTo(sx + stepX * 0.15, eqY);
    aCtx.lineTo(sx + stepX * 0.52, eqY);
    aCtx.stroke();
  }

  // Bump map: pronounced raised stitched seam + fine leather pores
  let bumpMap = null;
  if (bumpPair) {
    const bCtx = bumpPair.ctx;
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i += 1) {
      const px = rand() * W;
      const py = rand() * H;
      const v = Math.round(118 + rand() * 20);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(px, py, 2, 2);
    }
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, eqY - 2, W, 4);
    bCtx.strokeStyle = '#ffffff';
    bCtx.lineWidth = 3;
    for (let i = 0; i < stitchCount; i += 1) {
      const sx = i * stepX + stepX * 0.2;
      for (const rowOffset of [-4.2, 4.2]) {
        bCtx.beginPath();
        bCtx.moveTo(sx, eqY + rowOffset - 1.5);
        bCtx.lineTo(sx + stepX * 0.56, eqY + rowOffset + 1.5);
        bCtx.stroke();
      }
    }
    bumpMap = toTexture(bumpPair.canvas, {
      srgb: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    });
  }

  // Roughness map: polished leather (0.24) vs rougher matte linen thread (0.85)
  let roughnessMap = null;
  if (roughPair) {
    const rCtx = roughPair.ctx;
    rCtx.fillStyle = '#3d3d3d';
    rCtx.fillRect(0, 0, W, H);
    // Slightly scuffed lower hemisphere
    rCtx.fillStyle = '#585858';
    rCtx.fillRect(0, eqY + 8, W, H - eqY - 8);
    // Matte seam stitching band
    rCtx.fillStyle = '#d8d8d8';
    rCtx.fillRect(0, eqY - 7, W, 14);
    roughnessMap = toTexture(roughPair.canvas, {
      srgb: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    });
  }

  // Procedural tangent-space normalMap (cellular pebble leather + raised angled stitched seam) & seam cavity aoMap
  const bW = 192;
  const bH = 96;
  const ballH = new Float32Array(bW * bH);
  const ballAo = new Float32Array(bW * bH);
  for (let y = 0; y < bH; y += 1) {
    const v = y / (bH - 1);
    const dyEq = Math.abs(v - 0.5);
    for (let x = 0; x < bW; x += 1) {
      const u = x / (bW - 1);
      const pore = worleyNoise2D(u * 26, v * 14, isDark ? 7723 : 3319, 26, 0);
      const leatherRelief = 0.48 + (1 - Math.min(1, pore.f1 * 1.4)) * 0.14;
      let hVal = leatherRelief;
      let aoVal = 0.95 - (1 - Math.min(1, pore.edge * 4.5)) * 0.06;
      if (dyEq < 0.045) {
        const stitchPhase = Math.sin((u * stitchCount + (v > 0.5 ? 0.25 : -0.25)) * Math.PI * 2);
        const onRow = Math.abs(dyEq - 0.022) < 0.011;
        if (onRow && stitchPhase > -0.15) {
          hVal = 0.92;
          aoVal = 0.98;
        } else {
          hVal = 0.16;
          aoVal = 0.58;
        }
      }
      const idx = y * bW + x;
      ballH[idx] = hVal;
      ballAo[idx] = aoVal;
    }
  }
  const normalMap = heightFieldToNormalMap(ballH, bW, bH, {
    strength: 3.1,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    tileX: true,
    anisotropy: 16,
  });
  const aoMap = scalarFieldToDataTexture(ballAo, bW, bH, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 16,
  });

  const map = toTexture(aCanvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 16,
  });
  return { map, bumpMap, normalMap, roughnessMap, aoMap };
}

/**
 * Broadcast-grade natural blonde ash-wood stump vertical grain texture (albedo + bump + normalMap + roughnessMap + aoMap).
 * Features authentic fine timber grain and a razor-slim refined mid-height WCL collar pinstripe.
 */
export function createAshStumpTextures() {
  const albedoPair = createCanvas2D(128, 512);
  if (!albedoPair) {
    return { map: null, bumpMap: null, normalMap: null, roughnessMap: null, aoMap: null };
  }
  const bumpPair = createCanvas2D(128, 512);
  const { canvas, ctx } = albedoPair;
  const W = canvas.width;
  const H = canvas.height;
  const rand = createSeededNoise(5541);

  const woodGrad = ctx.createLinearGradient(0, 0, W, 0);
  woodGrad.addColorStop(0, '#e5d1ad');
  woodGrad.addColorStop(0.5, '#f2e4c7');
  woodGrad.addColorStop(1, '#e1cba4');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 28; i += 1) {
    const gx = (i / 28) * W + (rand() - 0.5) * 3;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(162, 130, 82, 0.3)' : 'rgba(196, 166, 118, 0.2)';
    ctx.lineWidth = 1.0 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + (rand() - 0.5) * 2.5, H);
    ctx.stroke();
  }

  // Slim refined mid-height WCL collar mark (clean broadcast detail, never thick blocky bands)
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.fillRect(0, H * 0.565, W, H * 0.032);
  ctx.fillStyle = '#c9a349';
  ctx.fillRect(0, H * 0.565, W, 2.5);
  ctx.fillRect(0, H * 0.597 - 2.5, W, 2.5);

  let bumpMap = null;
  if (bumpPair) {
    const bCtx = bumpPair.ctx;
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, W, H);
    for (let i = 0; i < 20; i += 1) {
      bCtx.fillStyle = i % 2 === 0 ? '#969696' : '#6c6c6c';
      bCtx.fillRect(i * (W / 20), 0, 2, H);
    }
    bumpMap = toTexture(bumpPair.canvas, { srgb: false });
  }

  const sW = 64;
  const sH = 128;
  const stumpH = new Float32Array(sW * sH);
  const stumpR = new Float32Array(sW * sH);
  const stumpAo = new Float32Array(sW * sH);
  for (let y = 0; y < sH; y += 1) {
    const v = y / (sH - 1);
    const inCollar = v >= 0.565 && v <= 0.597;
    const baseAo = v > 0.85 ? 1 - ((v - 0.85) / 0.15) * 0.28 : 1;
    for (let x = 0; x < sW; x += 1) {
      const u = x / (sW - 1);
      const grain = domainWarpFbm2D(u * 12, v * 2.2, { octaves: 3, warpStrength: 0.22, seed: 5563, periodX: 12 });
      const idx = y * sW + x;
      stumpH[idx] = inCollar ? 0.62 : 0.38 + grain * 0.38;
      stumpR[idx] = inCollar ? 0.72 : 0.36 + (1 - grain) * 0.22;
      stumpAo[idx] = Math.max(0.65, baseAo * (0.94 + grain * 0.06));
    }
  }
  const normalMap = heightFieldToNormalMap(stumpH, sW, sH, {
    strength: 1.9,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    tileX: true,
  });
  const roughnessMap = scalarFieldToDataTexture(stumpR, sW, sH, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
  const aoMap = scalarFieldToDataTexture(stumpAo, sW, sH, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });

  const map = toTexture(canvas, { srgb: true });
  return { map, bumpMap, normalMap, roughnessMap, aoMap };
}

/**
 * Computes exact horizontal repeat count for a cylindrical 360-degree LED ribbon
 * so typography renders at 1:1 natural font aspect ratio (zero horizontal stretching or compression).
 */
export function computeLedRibbonRepeatX(radius, height, canvasW = 1024, canvasH = 128) {
  const r = Number(radius) || 75.5;
  const h = Math.max(0.25, Number(height) || 1.28);
  const aspect = Math.max(1, (Number(canvasW) || 1024) / Math.max(1, Number(canvasH) || 128));
  return Math.max(12, Math.round((2 * Math.PI * r) / (h * aspect)));
}

/**
 * Stadium perimeter LED boundary advertising cushions texture.
 * High-res wide 2048x256 (8:1 aspect) SMD LED tile with razor-sharp uncompressed `games.rajchandra.me` typography.
 */
export function createBoundaryRibbonTexture(
  isDark = false,
  repeatX = computeLedRibbonRepeatX(75.5, 1.28, 1024, 128)
) {
  const pair = createCanvas2D(2048, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  // Deep obsidian SMD LED cabinet background (ultra-high contrast in both bright daylight and night T20)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, isDark ? '#030710' : '#050b16');
  bg.addColorStop(0.5, isDark ? '#081224' : '#0b162a');
  bg.addColorStop(1, isDark ? '#030710' : '#050b16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle emerald stadium center glow behind brand text
  const glow = ctx.createRadialGradient(W * 0.52, H * 0.5, 24, W * 0.52, H * 0.5, W * 0.38);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Crisp luminous emerald top & bottom LED border rails with modular segment accents
  ctx.fillStyle = isDark ? '#34d399' : '#10b981';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillRect(0, H - 16, W, 16);
  ctx.fillStyle = '#a7f3d0';
  for (let sx = 24; sx < W; sx += 128) {
    ctx.fillRect(sx, 4, 48, 6);
    ctx.fillRect((sx + 64) % W, H - 10, 48, 6);
  }

  // Glowing emerald beacon chevron & dot separator between repeated brand marks
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(92, H * 0.5, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6ee7b7';
  ctx.fillRect(140, 48, 12, H - 96);

  // Razor-sharp luminous LED `games.rajchandra.me` filling inner LED height (1:1 aspect ratio)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 138px "Plus Jakarta Sans", system-ui, sans-serif';
  if (typeof ctx.strokeText === 'function') {
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(2, 8, 18, 0.92)';
    ctx.strokeText('games.rajchandra.me', W * 0.53, H * 0.52);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
    ctx.strokeText('games.rajchandra.me', W * 0.53, H * 0.52);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('games.rajchandra.me', W * 0.53, H * 0.52);

  // Subtle SMD LED pixel-pitch dot-matrix grid
  ctx.fillStyle = 'rgba(2, 6, 14, 0.24)';
  for (let y = 18; y < H - 18; y += 8) {
    ctx.fillRect(0, y, W, 2);
  }

  return toTexture(canvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX,
    repeatY: 1,
    anisotropy: 16,
  });
}

export const createBoundaryBoardTexture = createBoundaryRibbonTexture;

/**
 * High-resolution 1024x512 procedural multi-tier stadium seating & crowd texture (zero blurry smears).
 */
export function createStadiumCrowdTexture(isDark = false) {
  const pair = createCanvas2D(1024, 512);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const rand = createSeededNoise(isDark ? 9921 : 6143);

  // Concrete tier base (deep heritage green-slate in Day stands so sunlit turf & pitch pop)
  ctx.fillStyle = isDark ? '#0b121e' : '#24312d';
  ctx.fillRect(0, 0, W, H);

  // 24 crisp horizontal stepped seating rows
  const rows = 24;
  const rowH = H / rows;
  const crowdPalette = isDark
    ? ['#7a90ac', '#295694', '#1f6c47', '#ab8234', '#8e363c', '#43556d', '#98968e', '#1a2d44']
    : ['#eeeae0', '#255ea8', '#1f7446', '#d69c2e', '#b83c3c', '#5e738c', '#e4d5b8', '#243a56'];

  for (let r = 0; r < rows; r += 1) {
    const y = r * rowH;
    // Concrete riser shadow + crisp step edge highlight
    ctx.fillStyle = isDark ? 'rgba(4, 8, 16, 0.78)' : 'rgba(18, 24, 32, 0.42)';
    ctx.fillRect(0, y, W, rowH * 0.36);
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(220, 226, 232, 0.24)';
    ctx.fillRect(0, y + rowH * 0.34, W, 1.5);

    // Individual crisp seated spectators (shoulders + heads + occasional caps)
    const seats = 96;
    const seatW = W / seats;
    for (let s = 0; s < seats; s += 1) {
      if (s % 24 === 0) continue;
      if (rand() < 0.07) continue;
      const sx = s * seatW + 1;
      const color = crowdPalette[Math.floor(rand() * crowdPalette.length)];
      // Torso/jersey
      ctx.fillStyle = color;
      ctx.fillRect(sx, y + rowH * 0.36, seatW * 0.74, rowH * 0.56);
      // Subtle shoulder shade
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(sx, y + rowH * 0.72, seatW * 0.74, rowH * 0.2);
      // Crisp head
      ctx.fillStyle = isDark ? 'rgba(176, 152, 130, 0.56)' : 'rgba(224, 192, 158, 0.85)';
      ctx.beginPath();
      ctx.arc(sx + seatW * 0.37, y + rowH * 0.24, seatW * 0.21, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Concrete vertical stair aisles with crisp step markings
  ctx.fillStyle = isDark ? '#141e2d' : '#6c7987';
  for (let a = 0; a < 4; a += 1) {
    const ax = a * (W / 4);
    ctx.fillRect(ax, 0, 14, H);
    ctx.fillStyle = isDark ? 'rgba(245, 184, 65, 0.35)' : 'rgba(248, 250, 252, 0.55)';
    for (let r = 0; r < rows; r += 1) {
      ctx.fillRect(ax + 2, r * rowH + rowH * 0.4, 10, 2);
    }
    ctx.fillStyle = isDark ? '#141e2d' : '#6c7987';
  }

  // Subtle upper-tier depth gradient + night camera flash glints
  if (isDark) {
    const shadeGrad = ctx.createLinearGradient(0, 0, 0, H);
    shadeGrad.addColorStop(0, 'rgba(3, 8, 18, 0.56)');
    shadeGrad.addColorStop(0.55, 'rgba(4, 10, 20, 0.22)');
    shadeGrad.addColorStop(1, 'rgba(4, 10, 20, 0.34)');
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(0, 0, W, H);

    for (let f = 0; f < 24; f += 1) {
      const fx = rand() * W;
      const fy = H * (0.12 + rand() * 0.76);
      ctx.fillStyle = 'rgba(240, 248, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 + rand() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const canopyGrad = ctx.createLinearGradient(0, 0, 0, H);
    canopyGrad.addColorStop(0, 'rgba(10, 20, 16, 0.44)');
    canopyGrad.addColorStop(0.55, 'rgba(10, 20, 16, 0.2)');
    canopyGrad.addColorStop(1, 'rgba(10, 20, 16, 0.04)');
    ctx.fillStyle = canopyGrad;
    ctx.fillRect(0, 0, W, H);
  }

  // Upper tier concrete fascia divider line
  ctx.fillStyle = isDark ? '#1c2a3e' : '#bcc4cc';
  ctx.fillRect(0, H * 0.48, W, 10);

  return toTexture(canvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX: 12,
    repeatY: 1,
    anisotropy: 16,
  });
}

/**
 * Mid-tier 360-degree stadium LED fascia ribbon texture (2048x256, 8:1 aspect preserved).
 */
export function createLedFasciaTexture(
  isDark = false,
  repeatX = computeLedRibbonRepeatX(95.2, 1.75, 1024, 128)
) {
  const pair = createCanvas2D(2048, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  // Deep matte-black SMD LED fascia cabinet background for crisp broadcast readability
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, isDark ? '#030710' : '#050b16');
  bg.addColorStop(0.5, isDark ? '#081224' : '#0c182c');
  bg.addColorStop(1, isDark ? '#030710' : '#050b16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Luminous emerald top & gold bottom LED accent rails
  ctx.fillStyle = '#34d399';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = isDark ? '#f5b841' : '#10b981';
  ctx.fillRect(0, H - 16, W, 16);

  // Emerald dot separator between repeated brand marks
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(92, H * 0.5, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isDark ? '#fbbf24' : '#6ee7b7';
  ctx.fillRect(140, 48, 12, H - 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 138px "Plus Jakarta Sans", system-ui, sans-serif';
  if (typeof ctx.strokeText === 'function') {
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(2, 8, 18, 0.92)';
    ctx.strokeText('games.rajchandra.me', W * 0.53, H * 0.52);
    ctx.lineWidth = 4;
    ctx.strokeStyle = isDark ? 'rgba(245, 184, 65, 0.72)' : 'rgba(52, 211, 153, 0.72)';
    ctx.strokeText('games.rajchandra.me', W * 0.53, H * 0.52);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('games.rajchandra.me', W * 0.53, H * 0.52);

  ctx.fillStyle = 'rgba(2, 6, 14, 0.24)';
  for (let y = 18; y < H - 18; y += 8) {
    ctx.fillRect(0, y, W, 2);
  }

  return toTexture(canvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX,
    repeatY: 1,
    anisotropy: 16,
  });
}

export const createFasciaRibbonTexture = createLedFasciaTexture;

export const LED_EVENT_RIBBON_KINDS = Object.freeze(['four', 'six', 'out']);

const LED_EVENT_PALETTES = Object.freeze({
  four: Object.freeze({
    kind: 'four',
    headline: 'FOUR',
    badge: '4',
    bgTop: '#020b09',
    bgBottom: '#041c15',
    bgDarkTop: '#010806',
    bgDarkBottom: '#031510',
    bloomCore: 'rgba(16, 185, 129, 0.58)',
    bloomMid: 'rgba(34, 211, 238, 0.24)',
    railPrimary: '#10b981',
    railSecondary: '#34d399',
    chevronColor: '#22d3ee',
    accentDot: '#2dd4bf',
    textGlow: '#10b981',
    textFill: '#ecfdf5',
    strokeColor: 'rgba(1, 10, 8, 0.96)',
  }),
  six: Object.freeze({
    kind: 'six',
    headline: 'SIX',
    badge: '6',
    bgTop: '#120801',
    bgBottom: '#261202',
    bgDarkTop: '#0d0601',
    bgDarkBottom: '#1e0e02',
    bloomCore: 'rgba(245, 158, 11, 0.62)',
    bloomMid: 'rgba(253, 224, 71, 0.26)',
    railPrimary: '#f59e0b',
    railSecondary: '#fde047',
    chevronColor: '#fbbf24',
    accentDot: '#fde047',
    textGlow: '#f59e0b',
    textFill: '#fefce8',
    strokeColor: 'rgba(14, 7, 1, 0.96)',
  }),
  out: Object.freeze({
    kind: 'out',
    headline: 'OUT',
    badge: 'WICKET',
    bgTop: '#140206',
    bgBottom: '#2a040e',
    bgDarkTop: '#0f0105',
    bgDarkBottom: '#22030b',
    bloomCore: 'rgba(255, 30, 66, 0.62)',
    bloomMid: 'rgba(251, 113, 133, 0.26)',
    railPrimary: '#ff1e42',
    railSecondary: '#fda4af',
    chevronColor: '#fb7185',
    accentDot: '#ff1e42',
    textGlow: '#e11d48',
    textFill: '#fff1f2',
    strokeColor: 'rgba(16, 2, 6, 0.96)',
  }),
});

/**
 * Normalizes any boundary/wicket event token into `'four' | 'six' | 'out'`.
 */
export function normalizeLedEventKind(eventKind = 'four') {
  const raw = String(eventKind || 'four').trim().toLowerCase();
  if (raw === 'six' || raw === '6' || raw === 'maximum' || raw === 'sixer') {
    return 'six';
  }
  if (
    raw === 'out' ||
    raw === 'wicket' ||
    raw === 'w' ||
    raw === 'bowled' ||
    raw === 'lbw' ||
    raw === 'caught'
  ) {
    return 'out';
  }
  return 'four';
}

/**
 * Pre-bakeable, zero-per-frame-allocation 2048x256 (8:1 aspect) broadcast stadium SMD LED event ribbon texture
 * for perimeter boundary LED boards (`r = 75.5m`) and mid-tier LED fascia rings (`r = 95.2m`).
 * Centered hero typography (`FOUR`, `SIX`, `OUT`) with flanking illuminated medallions & stadium speed-chevrons
 * engineered to zoom IN and zoom OUT cleanly around each tile center via `applyBroadcastLedShader`.
 */
export function createLedEventRibbonTexture(
  eventKind = 'four',
  optionsOrRepeatX = {},
  maybeRepeatX = undefined
) {
  const defaultRepeatX = computeLedRibbonRepeatX(75.5, 1.28, 1024, 128);
  let isDark = false;
  let repeatX = defaultRepeatX;

  if (typeof optionsOrRepeatX === 'number' && Number.isFinite(optionsOrRepeatX)) {
    repeatX = Math.max(1, Math.round(optionsOrRepeatX));
  } else if (typeof optionsOrRepeatX === 'boolean') {
    isDark = optionsOrRepeatX;
    if (typeof maybeRepeatX === 'number' && Number.isFinite(maybeRepeatX)) {
      repeatX = Math.max(1, Math.round(maybeRepeatX));
    }
  } else if (optionsOrRepeatX && typeof optionsOrRepeatX === 'object') {
    isDark = Boolean(optionsOrRepeatX.isDark);
    if (Number.isFinite(Number(optionsOrRepeatX.repeatX)) && Number(optionsOrRepeatX.repeatX) > 0) {
      repeatX = Math.max(1, Math.round(Number(optionsOrRepeatX.repeatX)));
    }
  }

  const pair = createCanvas2D(2048, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const kind = normalizeLedEventKind(eventKind);
  const pal = LED_EVENT_PALETTES[kind];

  // 1. Deep obsidian SMD LED cabinet background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, isDark ? pal.bgDarkTop : pal.bgTop);
  bgGrad.addColorStop(0.5, isDark ? pal.bgDarkBottom : pal.bgBottom);
  bgGrad.addColorStop(1, isDark ? pal.bgDarkTop : pal.bgTop);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. High-energy radial LED burst behind centered hero headline
  const bloom = ctx.createRadialGradient(W * 0.5, H * 0.5, 24, W * 0.5, H * 0.5, W * 0.44);
  bloom.addColorStop(0, pal.bloomCore);
  bloom.addColorStop(0.5, pal.bloomMid);
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, H);

  // 3. High-voltage chasing stadium LED border rails along top & bottom edges (kept anchored by LED shader)
  ctx.fillStyle = pal.railPrimary;
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);
  ctx.fillStyle = pal.railSecondary;
  for (let sx = 24; sx < W; sx += 112) {
    ctx.fillRect(sx, 4, 52, 9);
    ctx.fillRect((sx + 56) % W, H - 13, 52, 9);
  }

  // 4. Broadcast stadium speed chevrons (>>> <<<) & compact badges kept strictly inside safe zoom zone u ∈ [0.18, 0.82]
  // so peak 1.30x zoom-in & 0.78x zoom-out NEVER clip or double text across tile boundaries!
  const drawChevron = (tipX, dir) => {
    ctx.beginPath();
    ctx.moveTo(tipX - dir * 48, 50);
    ctx.lineTo(tipX - dir * 20, 50);
    ctx.lineTo(tipX, H * 0.5);
    ctx.lineTo(tipX - dir * 20, H - 50);
    ctx.lineTo(tipX - dir * 48, H - 50);
    ctx.lineTo(tipX - dir * 26, H * 0.5);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = pal.chevronColor;
  drawChevron(630, 1);
  drawChevron(W - 630, -1);
  ctx.fillStyle = pal.railPrimary;
  drawChevron(562, 1);
  drawChevron(W - 562, -1);

  // 5. Compact illuminated stadium LED badge medallions strictly inside safe inner margin (`u = 0.18..0.245` & `0.755..0.82`)
  const badgeW = 122;
  const badgeH = 122;
  const badgeY = (H - badgeH) * 0.5;
  const badgeText = kind === 'out' ? 'W' : pal.badge;
  for (const bx of [372, W - 372 - badgeW]) {
    ctx.fillStyle = 'rgba(2, 6, 14, 0.9)';
    ctx.fillRect(bx, badgeY, badgeW, badgeH);
    ctx.strokeStyle = pal.railSecondary;
    ctx.lineWidth = 7;
    ctx.strokeRect(bx, badgeY, badgeW, badgeH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.railSecondary;
    ctx.font = '900 84px "IBM Plex Mono", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(badgeText, bx + badgeW * 0.5, H * 0.52);
  }

  // 6. Ultra-bold centered broadcast stadium LED hero typography (`FOUR`, `SIX`, `OUT` — zero exclamation marks!)
  const headline = pal.headline;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 164px "IBM Plex Mono", "Plus Jakarta Sans", system-ui, sans-serif';

  if (typeof ctx.strokeText === 'function') {
    ctx.lineWidth = 20;
    ctx.strokeStyle = pal.strokeColor;
    ctx.strokeText(headline, W * 0.5, H * 0.53, 720);
    ctx.lineWidth = 8;
    ctx.strokeStyle = pal.textGlow;
    ctx.strokeText(headline, W * 0.5, H * 0.53, 720);
  }
  ctx.fillStyle = pal.textFill;
  ctx.fillText(headline, W * 0.5, H * 0.53, 720);

  // 7. Authentic stadium SMD dot-matrix diode pitch scanlines (paired with GPU discrete RGB diode shader)
  ctx.fillStyle = 'rgba(2, 6, 14, 0.24)';
  for (let y = 20; y < H - 20; y += 8) {
    ctx.fillRect(0, y, W, 2);
  }
  ctx.fillStyle = 'rgba(2, 6, 14, 0.16)';
  for (let x = 0; x < W; x += 12) {
    ctx.fillRect(x, 18, 2, H - 36);
  }

  return toTexture(canvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX,
    repeatY: 1,
    anisotropy: 16,
  });
}

/**
 * Pre-bakes a complete set of `FOUR`, `SIX`, and `OUT` LED event ribbon textures with
 * independent `CanvasTexture` instances for the perimeter boundary board (`r = 75.5m`)
 * and mid-tier fascia ring (`r = 95.2m`) so counter-scrolling `offset.x` never collides.
 */
export function createLedEventBannerSet({
  isDark = false,
  boundaryRepeatX = computeLedRibbonRepeatX(75.5, 1.28, 1024, 128),
  fasciaRepeatX = computeLedRibbonRepeatX(95.2, 1.75, 1024, 128),
} = {}) {
  const boundary = {
    four: createLedEventRibbonTexture('four', { isDark, repeatX: boundaryRepeatX }),
    six: createLedEventRibbonTexture('six', { isDark, repeatX: boundaryRepeatX }),
    out: createLedEventRibbonTexture('out', { isDark, repeatX: boundaryRepeatX }),
  };
  const fascia = {
    four: createLedEventRibbonTexture('four', { isDark, repeatX: fasciaRepeatX }),
    six: createLedEventRibbonTexture('six', { isDark, repeatX: fasciaRepeatX }),
    out: createLedEventRibbonTexture('out', { isDark, repeatX: fasciaRepeatX }),
  };
  return {
    boundary,
    fascia,
    four: boundary.four,
    six: boundary.six,
    out: boundary.out,
  };
}

/**
 * Multi-bulb stadium floodlight head matrix texture (realistic LED stanchion face).
 */
export function createFloodlightHeadTexture(isDark = false) {
  const pair = createCanvas2D(256, 128);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = isDark ? '#1a2434' : '#3c4654';
  ctx.fillRect(0, 0, W, H);

  const cols = 10;
  const rows = 5;
  const cellW = (W - 20) / cols;
  const cellH = (H - 16) / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cx = 10 + (c + 0.5) * cellW;
      const cy = 8 + (r + 0.5) * cellH;
      const rad = Math.min(cellW, cellH) * 0.34;
      ctx.fillStyle = isDark ? '#f8fcff' : '#cfd6de';
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      if (isDark) {
        ctx.strokeStyle = 'rgba(180, 220, 255, 0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  return toTexture(canvas, { srgb: true });
}

/**
 * Sky dome gradient texture (Golden Hour Test Match vs Floodlit Night T20).
 */
export function createSkyDomeTexture(isDark = false) {
  const pair = createCanvas2D(512, 512);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const rand = createSeededNoise(isDark ? 4040 : 1010);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (isDark) {
    grad.addColorStop(0.0, '#030712');
    grad.addColorStop(0.28, '#071022');
    grad.addColorStop(0.42, '#0e1d3b');
    grad.addColorStop(0.51, '#192d52');
    grad.addColorStop(0.64, '#0b1322');
    grad.addColorStop(1.0, '#050912');
  } else {
    // Rich sunlit azure zenith fading into warm golden-amber late-afternoon horizon right above stadium rim
    grad.addColorStop(0.0, '#1452a6');
    grad.addColorStop(0.26, '#2b77d2');
    grad.addColorStop(0.39, '#5aa2e4');
    grad.addColorStop(0.455, '#ecc88d');
    grad.addColorStop(0.50, '#f5b35c');
    grad.addColorStop(0.56, '#e7bc7d');
    grad.addColorStop(0.68, '#8fa67c');
    grad.addColorStop(1.0, '#3e5e3a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (!isDark) {
    // Coherent multi-octave domain-warped fBm golden-hour cumulus/cirrus cloud deck (replaces flat ellipses!)
    const cCols = 64;
    const cRows = 28;
    const cellW = W / cCols;
    const cellH = (H * 0.30) / cRows;
    const topY = H * 0.18;
    for (let cy = 0; cy < cRows; cy += 1) {
      const v = cy / (cRows - 1);
      const bandFade = Math.sin(v * Math.PI);
      for (let cx = 0; cx < cCols; cx += 1) {
        const u = cx / cCols;
        const density = domainWarpFbm2D(u * 5.0, v * 3.0, {
          octaves: 4,
          warpStrength: 0.45,
          seed: 1091,
          periodX: 5,
        });
        if (density > 0.5) {
          const alpha = Math.min(0.42, (density - 0.5) * 1.15 * bandFade);
          const warmG = Math.round(234 + (1 - v) * 18);
          const warmB = Math.round(196 + (1 - v) * 32);
          ctx.fillStyle = `rgba(255, ${warmG}, ${warmB}, ${alpha.toFixed(3)})`;
          ctx.fillRect(cx * cellW, topY + cy * cellH, cellW + 1, cellH + 1);
        }
      }
    }
  }

  return toTexture(canvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Soft radial luminous halo texture for floodlight lamp arrays.
 */
export function createFloodlightGlowTexture() {
  const pair = createCanvas2D(256, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const cx = 128;
  const cy = 128;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 124);
  grad.addColorStop(0, 'rgba(255, 252, 240, 0.96)');
  grad.addColorStop(0.24, 'rgba(226, 240, 255, 0.5)');
  grad.addColorStop(0.58, 'rgba(180, 215, 255, 0.14)');
  grad.addColorStop(1, 'rgba(160, 200, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  return toTexture(canvas, { srgb: true });
}

/**
 * Soft vertical-fade volumetric floodlight beam gradient texture (zero hard polygon edges).
 */
export function createFloodlightBeamTexture() {
  const pair = createCanvas2D(128, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  // ConeGeometry apex is at v = 1 (canvas top y = 0); base is at v = 0 (canvas bottom y = H).
  const vGrad = ctx.createLinearGradient(0, 0, 0, H);
  vGrad.addColorStop(0.0, 'rgba(240, 248, 255, 0.58)');
  vGrad.addColorStop(0.22, 'rgba(216, 236, 255, 0.28)');
  vGrad.addColorStop(0.58, 'rgba(184, 218, 255, 0.08)');
  vGrad.addColorStop(0.88, 'rgba(160, 200, 255, 0.015)');
  vGrad.addColorStop(1.0, 'rgba(160, 200, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, H);

  return toTexture(canvas, { srgb: true });
}

/**
 * Longitudinal alpha fade map for Hawk-Eye shot ribbons (soft faded tail -> crisp bright head).
 */
export function createHawkEyeFadeTexture() {
  const pair = createCanvas2D(128, 16);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  grad.addColorStop(0.0, '#2e2e2e');
  grad.addColorStop(0.28, '#8a8a8a');
  grad.addColorStop(0.68, '#e6e6e6');
  grad.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return toTexture(canvas, { srgb: false });
}

export const JUMBOTRON_LED_MODES = Object.freeze([
  'live',
  'decision_pending',
  'decision_out',
  'decision_not_out',
  'event_four',
  'event_six',
]);

export function normalizeJumbotronLedMode(mode = null) {
  const raw = String(mode || '').trim().toLowerCase();
  if (
    raw === 'decision_pending' ||
    raw === 'decision_out' ||
    raw === 'decision_not_out' ||
    raw === 'event_four' ||
    raw === 'event_six'
  ) {
    return raw;
  }
  return 'live';
}

function drawBigLedScreenMode(ctx, W, H, ledMode, jumboState, scoreLine) {
  const cleanCopy = (val, fallback = '') =>
    String(val || fallback)
      .replace(/!+/g, '')
      .trim()
      .toUpperCase();

  const zoomPulse = Math.max(0, Math.min(1, Number(jumboState?.zoomPulse) || 0));
  const decisionProgress = Math.max(0, Math.min(1, Number(jumboState?.decisionProgress) || 0));
  const dist = Math.round(Number(jumboState?.distanceM) || 0);
  const dismissal = cleanCopy(jumboState?.dismissalLabel, 'BOWLED');

  const configs = {
    decision_pending: {
      bgTop: '#0b0904',
      bgBot: '#1c1404',
      headerBg: '#b45309',
      accent: '#fbbf24',
      accentSoft: 'rgba(251, 191, 36, 0.34)',
      headerLeft: 'THIRD UMPIRE  ·  REVIEW',
      badge: 'REVIEW',
      badgeDot: '#fde047',
      hero: cleanCopy(jumboState?.verdictLabel, 'DECISION PENDING'),
      heroSize: 33,
      heroFill: '#fef08a',
      heroGlow: '#f59e0b',
      sub: cleanCopy(jumboState?.subLabel, 'CHECKING BALL TRACKING'),
      isPending: true,
    },
    decision_out: {
      bgTop: '#160206',
      bgBot: '#300510',
      headerBg: '#be123c',
      accent: '#ff1e42',
      accentSoft: 'rgba(255, 30, 66, 0.44)',
      headerLeft: 'THIRD UMPIRE  ·  DECISION',
      badge: 'DECISION',
      badgeDot: '#ff1e42',
      hero: cleanCopy(jumboState?.verdictLabel, 'OUT'),
      heroSize: 60,
      heroFill: '#fff1f2',
      heroGlow: '#ff1e42',
      sub: cleanCopy(jumboState?.subLabel, dismissal),
      isPending: false,
    },
    decision_not_out: {
      bgTop: '#02140d',
      bgBot: '#052b1c',
      headerBg: '#047857',
      accent: '#10b981',
      accentSoft: 'rgba(16, 185, 129, 0.42)',
      headerLeft: 'THIRD UMPIRE  ·  DECISION',
      badge: 'DECISION',
      badgeDot: '#34d399',
      hero: cleanCopy(jumboState?.verdictLabel, 'NOT OUT'),
      heroSize: 48,
      heroFill: '#ecfdf5',
      heroGlow: '#10b981',
      sub: cleanCopy(jumboState?.subLabel, 'BATTER SAFE'),
      isPending: false,
    },
    event_four: {
      bgTop: '#02130e',
      bgBot: '#052b1f',
      headerBg: '#047857',
      accent: '#10b981',
      accentSoft: 'rgba(16, 185, 129, 0.45)',
      headerLeft: 'BOUNDARY  ·  4 RUNS',
      badge: 'FOUR',
      badgeDot: '#34d399',
      hero: cleanCopy(jumboState?.verdictLabel, 'FOUR'),
      heroSize: 62,
      heroFill: '#ecfdf5',
      heroGlow: '#10b981',
      sub: cleanCopy(
        jumboState?.subLabel,
        dist > 0 ? `${dist}M · ${cleanCopy(jumboState?.shotName, 'BOUNDARY FOUR')}` : cleanCopy(jumboState?.shotName, 'BOUNDARY FOUR')
      ),
      isPending: false,
    },
    event_six: {
      bgTop: '#150a01',
      bgBot: '#2e1603',
      headerBg: '#b45309',
      accent: '#f59e0b',
      accentSoft: 'rgba(245, 158, 11, 0.46)',
      headerLeft: 'MAXIMUM  ·  6 RUNS',
      badge: 'SIX',
      badgeDot: '#fde047',
      hero: cleanCopy(jumboState?.verdictLabel, 'SIX'),
      heroSize: 64,
      heroFill: '#fefce8',
      heroGlow: '#f59e0b',
      sub: cleanCopy(
        jumboState?.subLabel,
        dist > 0 ? `${dist}M · ${cleanCopy(jumboState?.shotName, 'MAXIMUM SIX')}` : cleanCopy(jumboState?.shotName, 'MAXIMUM SIX')
      ),
      isPending: false,
    },
  };

  const cfg = configs[ledMode];

  // 1. Deep obsidian SMD LED wall backdrop + vibrant radial glow
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, cfg.bgTop);
  bg.addColorStop(0.55, cfg.bgBot);
  bg.addColorStop(1, '#04070e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowRad = W * (0.42 + zoomPulse * 0.1);
  const burst = ctx.createRadialGradient(W * 0.5, 102, 10, W * 0.5, 102, glowRad);
  burst.addColorStop(0, cfg.accentSoft);
  burst.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = burst;
  ctx.fillRect(0, 44, W, H - 80);

  // 2. Top broadcast header bar
  ctx.fillStyle = cfg.headerBg;
  ctx.fillRect(0, 0, W, 42);
  ctx.fillStyle = cfg.accent;
  ctx.fillRect(0, 42, W, 4);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 18px "IBM Plex Mono", "Plus Jakarta Sans", monospace';
  ctx.fillText(cfg.headerLeft, 18, 22, W - 150);

  ctx.fillStyle = cfg.badgeDot;
  ctx.beginPath();
  ctx.arc(W - 146, 22, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 15px "IBM Plex Mono", monospace';
  ctx.fillText(cfg.badge, W - 134, 22);

  // 3. Illuminated LED perimeter frame + stadium speed chevrons / corner reticles (strictly outside hero zoom window!)
  ctx.strokeStyle = cfg.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 48, W - 16, H - 88);

  ctx.fillStyle = cfg.accent;
  // Precision corner brackets
  const bLen = 18;
  ctx.fillRect(14, 56, bLen, 3.5);
  ctx.fillRect(14, 56, 3.5, bLen);
  ctx.fillRect(W - 14 - bLen, 56, bLen, 3.5);
  ctx.fillRect(W - 17.5, 56, 3.5, bLen);
  ctx.fillRect(14, H - 48, bLen, 3.5);
  ctx.fillRect(14, H - 44.5 - bLen, 3.5, bLen);
  ctx.fillRect(W - 14 - bLen, H - 48, bLen, 3.5);
  ctx.fillRect(W - 17.5, H - 44.5 - bLen, 3.5, bLen);

  // Flanking luminous vertical LED energy equalizer bars (kept outside central hero zoom box x ∈ [0.115, 0.885])
  for (let b = 0; b < 3; b += 1) {
    const lx = 18 + b * 10;
    const rx = W - 23 - b * 10;
    const barPad = b * 6;
    ctx.fillStyle = b === 0 ? cfg.accent : cfg.heroGlow;
    ctx.fillRect(lx, 66 + barPad, 4.5, H - 122 - barPad * 2);
    ctx.fillRect(rx, 66 + barPad, 4.5, H - 122 - barPad * 2);
  }

  // 4. Hero Big-Screen LED Typography centered at y = 84 (exact vertical center of shader hero zoom window v ∈ [0.375, 0.750]!)
  const safeMaxW = Math.round(W * 0.68);
  const pulseBoost = 1 + zoomPulse * 0.04;
  const computedSize = Math.round(
    (cfg.hero.length >= 12 ? Math.min(cfg.heroSize, 32) : cfg.hero.length >= 7 ? Math.min(cfg.heroSize, 46) : cfg.heroSize) *
      pulseBoost
  );

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${computedSize}px "IBM Plex Mono", "Plus Jakarta Sans", monospace`;
  const heroY = 84;
  if (typeof ctx.strokeText === 'function') {
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(2, 6, 14, 0.94)';
    ctx.strokeText(cfg.hero, W * 0.5, heroY, safeMaxW);
    ctx.lineWidth = 3;
    ctx.strokeStyle = cfg.heroGlow;
    ctx.strokeText(cfg.hero, W * 0.5, heroY, safeMaxW);
  }
  ctx.fillStyle = cfg.heroFill;
  ctx.fillText(cfg.hero, W * 0.5, heroY, safeMaxW);

  // 5. Anchored unzoomed lower sub-band (y = 122..150, v ∈ [0.219, 0.365] — NEVER clipped by hero zoom!)
  if (cfg.isPending) {
    const barW = W * 0.56;
    const barX = (W - barW) * 0.5;
    const barY = 122;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(barX, barY, barW, 7);
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, 7);
    const fillFrac = decisionProgress > 0.02 ? decisionProgress : 0.35 + zoomPulse * 0.45;
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(barX + 1, barY + 1, Math.max(14, (barW - 2) * Math.min(1, fillFrac)), 5);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 13.5px "IBM Plex Mono", monospace';
    ctx.fillText(cfg.sub, W * 0.5, 141, safeMaxW);
  } else {
    ctx.fillStyle = 'rgba(4, 9, 18, 0.9)';
    ctx.fillRect(W * 0.5 - 134, 125, 268, 22);
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(W * 0.5 - 134, 125, 268, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 14px "IBM Plex Mono", monospace';
    ctx.fillText(cfg.sub, W * 0.5, 136, 252);
  }

  // 6. Subtle SMD LED pixel-pitch matrix lines across the full display
  ctx.fillStyle = 'rgba(2, 6, 14, 0.18)';
  for (let sy = 48; sy < H - 36; sy += 4) {
    ctx.fillRect(0, sy, W, 1);
  }
  ctx.fillStyle = 'rgba(2, 6, 14, 0.12)';
  for (let sx = 0; sx < W; sx += 6) {
    ctx.fillRect(sx, 46, 1, H - 82);
  }

  // 7. Bottom live broadcast score ticker
  ctx.fillStyle = 'rgba(5, 10, 20, 0.92)';
  ctx.fillRect(0, H - 36, W, 36);
  ctx.fillStyle = cfg.accent;
  ctx.fillRect(0, H - 36, W, 2.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText(
    jumboState?.hasLiveScore ? scoreLine : 'games.rajchandra.me  ·  HAWK-EYE TRACKING  ·  ZING LED WICKETS',
    W * 0.5,
    H - 17,
    W - 32
  );
}

/**
 * Draws the live, milestone, or broadcast Big-LED Decision/Event stadium Jumbotron canvas frame.
 */
export function drawJumbotronCanvas(ctx, W, H, isDark = false, jumboState = null) {
  const bannerType = jumboState?.bannerType || null;
  const teamCode = String(jumboState?.teamCode || 'IND').toUpperCase();
  const oppCode = String(jumboState?.oppCode || 'AUS').toUpperCase();
  const runs = Number(jumboState?.runs) || 0;
  const wickets = Number(jumboState?.wickets) || 0;
  const oversText = String(jumboState?.oversText || '0.0');
  const scoreLine = `${teamCode} ${runs}/${wickets} · ${oversText} OV`;

  // Dedicated full-screen broadcast Big LED Wall modes (Decision Pending / OUT / NOT OUT / Giant FOUR / SIX)
  const ledScreenMode = normalizeJumbotronLedMode(jumboState?.ledScreenMode);
  if (ledScreenMode !== 'live') {
    drawBigLedScreenMode(ctx, W, H, ledScreenMode, jumboState, scoreLine);
    return;
  }

  // Deep stadium LED screen backing
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (bannerType === 'six' || bannerType === 'fifty' || bannerType === 'century') {
    bg.addColorStop(0, bannerType === 'century' ? '#4c2604' : '#3a2204');
    bg.addColorStop(1, '#121a2d');
  } else if (bannerType === 'four') {
    bg.addColorStop(0, '#073524');
    bg.addColorStop(1, '#0e1d30');
  } else if (bannerType === 'wicket' || bannerType === 'hat_trick') {
    bg.addColorStop(0, '#4a0918');
    bg.addColorStop(1, '#140c1e');
  } else if (bannerType === 'on_fire') {
    bg.addColorStop(0, '#4d1b06');
    bg.addColorStop(1, '#191326');
  } else if (bannerType === 'close_chase') {
    bg.addColorStop(0, '#13274a');
    bg.addColorStop(1, '#0c1528');
  } else {
    bg.addColorStop(0, isDark ? '#091526' : '#0f2036');
    bg.addColorStop(1, isDark ? '#0e2238' : '#16314f');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top header bar
  const headerColor =
    bannerType === 'six' || bannerType === 'fifty' || bannerType === 'century'
      ? '#b45309'
      : bannerType === 'four'
        ? '#047857'
        : bannerType === 'wicket' || bannerType === 'hat_trick'
          ? '#be123c'
          : bannerType === 'on_fire'
            ? '#c2410c'
            : bannerType === 'close_chase'
              ? '#1d4ed8'
              : '#156038';
  ctx.fillStyle = headerColor;
  ctx.fillRect(0, 0, W, 44);
  ctx.fillStyle = bannerType === 'wicket' || bannerType === 'hat_trick' ? '#fb7185' : '#d9b14e';
  ctx.fillRect(0, 44, W, 4);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6f2e8';
  ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('games.rajchandra.me', 22, 23);

  // Live indicator dot + label (or REPLAY badge during wicket replay window)
  const isReplay = Boolean(jumboState?.isReplay);
  ctx.fillStyle = isReplay ? '#fb7185' : bannerType === 'wicket' || bannerType === 'hat_trick' ? '#fda4af' : '#22c55e';
  ctx.beginPath();
  ctx.arc(isReplay ? W - 110 : W - 86, 23, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isReplay ? '#ffe4e6' : '#dcfce7';
  ctx.font = '600 17px "IBM Plex Mono", monospace';
  ctx.fillText(isReplay ? 'REPLAY' : 'LIVE', isReplay ? W - 96 : W - 72, 23);

  const isDramaBanner =
    bannerType === 'six' ||
    bannerType === 'four' ||
    bannerType === 'wicket' ||
    bannerType === 'fifty' ||
    bannerType === 'century' ||
    bannerType === 'on_fire' ||
    bannerType === 'hat_trick' ||
    bannerType === 'close_chase';

  if (isDramaBanner) {
    const dist = Math.round(Number(jumboState?.distanceM) || 0);
    const dismissal = String(jumboState?.dismissalLabel || 'BOWLED').toUpperCase();
    const rawHeadline =
      jumboState?.bannerHeadline ||
      (bannerType === 'six'
        ? dist > 0
          ? `SIX · ${dist}M`
          : 'MAXIMUM SIX'
        : bannerType === 'four'
          ? dist > 0
            ? `FOUR · ${dist}M`
            : 'FOUR'
          : bannerType === 'wicket'
            ? isReplay
              ? `REPLAY · ${dismissal}`
              : `OUT · ${dismissal}`
            : bannerType === 'century'
              ? 'CENTURY'
              : bannerType === 'fifty'
                ? 'FIFTY'
                : bannerType === 'hat_trick'
                  ? 'HAT-TRICK BALL'
                  : bannerType === 'on_fire'
                    ? 'ON FIRE'
                    : 'CLOSE CHASE');
    // Enforce zero exclamation marks per repo copy standards
    const headline = String(rawHeadline).replace(/!+/g, '').trim();

    const rawSubline =
      jumboState?.bannerSubline ||
      (bannerType === 'six'
        ? String(jumboState?.shotName || 'MAXIMUM SIX').toUpperCase()
        : bannerType === 'four'
          ? String(jumboState?.shotName || 'BOUNDARY FOUR').toUpperCase()
          : bannerType === 'wicket'
            ? isReplay
              ? 'STUMP CAM PLAYBACK'
              : 'WICKET'
            : bannerType === 'century'
              ? 'STANDING OVATION'
              : bannerType === 'fifty'
                ? 'RAISE THE BAT'
                : bannerType === 'hat_trick'
                  ? 'HIGH VOLTAGE'
                  : bannerType === 'on_fire'
                    ? 'BOUNDARY STREAK'
                    : 'FINAL OVER THRILLER');
    const subline = String(rawSubline).replace(/!+/g, '').trim();

    const isReplayBanner = isReplay || headline.startsWith('REPLAY');

    // High-impact LED excitement backdrop burst + subtle dot-matrix scanlines
    const accentGlow =
      bannerType === 'six' || bannerType === 'fifty' || bannerType === 'century'
        ? '#f5b841'
        : bannerType === 'four'
          ? '#10b981'
          : bannerType === 'on_fire'
            ? '#f97316'
            : bannerType === 'close_chase'
              ? '#38bdf8'
              : '#ff1e42';

    const burstGrad = ctx.createRadialGradient(W * 0.5, 104, 14, W * 0.5, 104, W * 0.44);
    if (bannerType === 'six' || bannerType === 'fifty' || bannerType === 'century') {
      burstGrad.addColorStop(0, 'rgba(245, 184, 65, 0.34)');
      burstGrad.addColorStop(1, 'rgba(245, 184, 65, 0)');
    } else if (bannerType === 'four') {
      burstGrad.addColorStop(0, 'rgba(16, 185, 129, 0.32)');
      burstGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    } else if (bannerType === 'wicket' || bannerType === 'hat_trick') {
      burstGrad.addColorStop(0, 'rgba(255, 30, 66, 0.34)');
      burstGrad.addColorStop(1, 'rgba(255, 30, 66, 0)');
    } else {
      burstGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      burstGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = burstGrad;
    ctx.fillRect(0, 48, W, H - 84);

    // Subtle stadium LED scanline texture inside the center frame
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let sy = 54; sy < H - 40; sy += 6) {
      ctx.fillRect(10, sy, W - 20, 2);
    }

    // Crisp outer LED strobe frame
    ctx.strokeStyle = accentGlow;
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 52, W - 16, H - 94);

    // Compact outer-edge LED accents (strictly confined to outer 44px margins so center safe zone stays generous!)
    ctx.fillStyle = accentGlow;
    if (isReplayBanner) {
      // Broadcast corner brackets framing the replay safe zone
      const bLen = 18;
      ctx.fillRect(16, 58, bLen, 4);
      ctx.fillRect(16, 58, 4, bLen);
      ctx.fillRect(W - 16 - bLen, 58, bLen, 4);
      ctx.fillRect(W - 20, 58, 4, bLen);
      ctx.fillRect(16, H - 52, bLen, 4);
      ctx.fillRect(16, H - 48 - bLen, 4, bLen);
      ctx.fillRect(W - 16 - bLen, H - 52, bLen, 4);
      ctx.fillRect(W - 20, H - 48 - bLen, 4, bLen);
    } else {
      for (let s = 0; s < 2; s += 1) {
        const lx = 18 + s * 14;
        const rx = W - 18 - s * 14;
        ctx.fillRect(lx, 62 + s * 6, 7, H - 114 - s * 12);
        ctx.fillRect(rx - 7, 62 + s * 6, 7, H - 114 - s * 12);
      }
    }

    // Adaptive font sizing + generous horizontal safe padding (center 64-68% width) so
    // `REPLAY · BOWLED` / `CAUGHT` / `LBW` and `MAXIMUM SIX` NEVER clip on narrow portrait zoom!
    const safeMaxW = isReplayBanner ? Math.round(W * 0.62) : Math.round(W * 0.68);
    const headlineSize = isReplayBanner
      ? headline.length >= 14
        ? 29
        : headline.length >= 11
          ? 33
          : 36
      : headline.length >= 15
        ? 32
        : headline.length >= 11
          ? 38
          : 46;

    ctx.textAlign = 'center';
    ctx.font = `700 ${headlineSize}px "IBM Plex Mono", monospace`;
    // Crisp dark LED contrast stroke behind bold headline
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8, 12, 24, 0.85)';
    if (typeof ctx.strokeText === 'function') {
      ctx.strokeText(headline, W * 0.5, 96, safeMaxW);
    }
    ctx.fillStyle =
      bannerType === 'six' || bannerType === 'fifty' || bannerType === 'century'
        ? '#fde68a'
        : bannerType === 'four'
          ? '#6ee7b7'
          : bannerType === 'on_fire'
            ? '#fed7aa'
            : bannerType === 'close_chase'
              ? '#bae6fd'
              : '#fecdd3';
    ctx.fillText(headline, W * 0.5, 96, safeMaxW);

    // Subtle accent divider bar between headline & subline
    ctx.fillStyle = accentGlow;
    ctx.fillRect(W * 0.5 - 52, 117, 104, 2.5);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subline, W * 0.5, 134, safeMaxW);
  } else if (jumboState?.hasLiveScore) {
    // High-contrast prominent live match scoreboard cards (bold, easily legible from behind the bowler!)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(14, 56, 240, 92);
    ctx.fillRect(262, 56, 118, 92);
    ctx.fillRect(388, 56, 110, 92);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText(`${teamCode} VS ${oppCode}`, 26, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 38px "IBM Plex Mono", monospace';
    ctx.fillText(`${teamCode} ${runs}/${wickets}`, 24, 118, 222);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.fillText('OVERS', 321, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 30px "IBM Plex Mono", monospace';
    ctx.fillText(`${oversText}`, 321, 118, 106);

    const hasTarget = Number.isFinite(Number(jumboState.targetRuns)) && Number(jumboState.targetRuns) > 0;
    const modeLabel = jumboState.modeLabel ? String(jumboState.modeLabel).toUpperCase() : '';
    ctx.fillStyle = '#86efac';
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.fillText(hasTarget ? 'TARGET' : (modeLabel ? (isDark ? 'NIGHT' : 'MODE') : (isDark ? 'NIGHT' : 'TEST')), 443, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 30px "IBM Plex Mono", monospace';
    ctx.fillText(hasTarget ? String(jumboState.targetRuns) : (modeLabel || (isDark ? 'T20' : 'DAY')), 443, 118, 98);
  } else {
    // Default stadium preview state before live match sync
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(20, 66, 168, 72);
    ctx.fillRect(200, 66, 136, 72);
    ctx.fillRect(348, 66, 144, 72);

    ctx.fillStyle = '#f3d27a';
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('CHAMPIONSHIP', 32, 92);
    ctx.fillStyle = '#e2edf8';
    ctx.font = '500 20px "IBM Plex Mono", monospace';
    ctx.fillText('WCL STADIUM', 32, 120);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = '500 15px "IBM Plex Mono", monospace';
    ctx.fillText('TURF PITCH', 268, 90);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 24px "IBM Plex Mono", monospace';
    ctx.fillText('20.12 M', 268, 120);

    ctx.fillStyle = '#86efac';
    ctx.font = '500 15px "IBM Plex Mono", monospace';
    ctx.fillText(isDark ? 'NIGHT T20' : 'TEST MATCH', 420, 90);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(isDark ? 'FLOODLIT' : 'GOLDEN HR', 420, 120);
  }

  // Bottom LED broadcast ticker bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(0, H - 36, W, 36);
  ctx.fillStyle = bannerType === 'wicket' ? '#fb7185' : '#d9b14e';
  ctx.fillRect(0, H - 36, W, 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  ctx.fillText(
    jumboState?.hasLiveScore ? scoreLine : 'games.rajchandra.me  ·  HAWK-EYE TRACKING  ·  ZING LED WICKETS',
    W * 0.5,
    H - 17,
    W - 32
  );
}

/**
 * High-resolution 1536x576 (exact 3x of 512x192) procedural LED stadium jumbotron scoreboard texture.
 * Razor-sharp even when broadcast camera zooms full-screen onto the Big LED decision screen!
 */
export function createJumbotronTexture(isDark = false, jumboState = null) {
  const pair = createCanvas2D(1536, 576);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.save();
  ctx.scale(1536 / 512, 576 / 192);
  drawJumbotronCanvas(ctx, 512, 192, isDark, jumboState);
  ctx.restore();
  return toTexture(canvas, { srgb: true, anisotropy: 16 });
}

/**
 * Procedural broadcast international cricket jersey texture (front + back) for the hero batsman.
 * Mapped onto open-ended batter torso cylinder rotated -PI/2 around Y (seam strictly on hidden -X hip):
 *  - u = 0.69 -> front chest facing -Z/+X (dead-on to front camera in semi-open guard & Front-3/4 Contact Cam!)
 *  - u = 0.25 -> back face (+Z) facing 'behind' camera with "WCL PRO" and crisp jersey number ('10')
 */
export function createBatterJerseyTexture(
  primaryHex = 0x1b5fd1,
  accentHex = 0xf58220,
  numberStr = '10',
  teamName = 'INDIA',
  teamCode = 'IND'
) {
  const pair = createCanvas2D(1024, 512);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const rand = createSeededNoise(71042);

  const toCss = (hex, fallback) => {
    const n = Number(hex);
    if (!Number.isFinite(n)) return fallback;
    return `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
  };
  const primaryCss = toCss(primaryHex, '#1b5fd1');
  const accentCss = toCss(accentHex, '#f58220');
  const cleanName = String(teamName || 'INDIA').trim().toUpperCase();
  const cleanCode = String(teamCode || cleanName.slice(0, 3) || 'IND').trim().toUpperCase().slice(0, 3);

  // Base jersey fabric fill
  ctx.fillStyle = primaryCss;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical torso shading, athletic V-taper lat contour & breathable jacquard micro-mesh weave
  const shadeGrad = ctx.createLinearGradient(0, 0, 0, H);
  shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
  shadeGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.04)');
  shadeGrad.addColorStop(0.68, 'rgba(0, 0, 0, 0.06)');
  shadeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle shoulder yoke & oblique V-taper athletic contour shading visible from both Behind & Front cameras
  for (const centerU of [0.25, 0.69]) {
    const cx = W * centerU;
    const vGlow = ctx.createRadialGradient(cx, H * 0.24, 16, cx, H * 0.3, 190);
    vGlow.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
    vGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = vGlow;
    ctx.fillRect(cx - 190, 24, 380, H * 0.56);
  }

  for (let i = 0; i < 640; i += 1) {
    const mx = rand() * W;
    const my = 32 + rand() * (H - 72);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(8, 15, 28, 0.06)';
    ctx.fillRect(mx, my, 3, 2);
  }

  // Crisp collar neckband along top & tailored hem trim along bottom
  ctx.fillStyle = accentCss;
  ctx.fillRect(0, 0, W, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, 24, W, 5);
  ctx.fillStyle = accentCss;
  ctx.fillRect(0, H - 30, W, 16);
  ctx.fillStyle = 'rgba(12, 18, 28, 0.4)';
  ctx.fillRect(0, H - 14, W, 14);

  // Athletic side-seam contour stripes on hidden -X hip (u = 0.015) and +X rib (u = 0.475)
  ctx.fillStyle = accentCss;
  ctx.fillRect(W * 0.008, 28, W * 0.024, H - 60);
  ctx.fillRect(W * 0.468, 28, W * 0.024, H - 60);
  ctx.fillStyle = 'rgba(12, 18, 28, 0.22)';
  ctx.fillRect(W * 0.032, 28, W * 0.01, H - 60);
  ctx.fillRect(W * 0.458, 28, W * 0.01, H - 60);

  // --- FRONT CHEST (centered at u = 0.69 facing -Z / front camera & Front-3/4 Contact Cam!) ---
  const frontX = W * 0.69;

  // Dynamic subtle chevron athletic front chest panel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(frontX - 155, H * 0.29);
  ctx.lineTo(frontX + 155, H * 0.29);
  ctx.lineTo(frontX + 132, H * 0.58);
  ctx.lineTo(frontX, H * 0.64);
  ctx.lineTo(frontX - 132, H * 0.58);
  ctx.closePath();
  ctx.fill();

  // Accent angled piping framing chest panel
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(frontX - 142, H * 0.59);
  ctx.lineTo(frontX, H * 0.655);
  ctx.lineTo(frontX + 142, H * 0.59);
  ctx.stroke();

  // Crisp international V-neck collar placket at top center of chest
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(frontX - 42, 0);
  ctx.lineTo(frontX + 42, 0);
  ctx.lineTo(frontX, 92);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(frontX - 44, 2);
  ctx.lineTo(frontX, 96);
  ctx.lineTo(frontX + 44, 2);
  ctx.stroke();

  // Placket vertical button bar
  ctx.fillStyle = accentCss;
  ctx.fillRect(frontX - 6, 92, 12, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(frontX, 108, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Embroidered left-chest national shield crest
  const crestX = frontX + 86;
  const crestY = H * 0.25;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(crestX - 24, crestY - 22);
  ctx.lineTo(crestX + 24, crestY - 22);
  ctx.lineTo(crestX + 22, crestY + 8);
  ctx.lineTo(crestX, crestY + 26);
  ctx.lineTo(crestX - 22, crestY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f3d27a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 16px "IBM Plex Mono", monospace';
  ctx.fillText(cleanCode, crestX, crestY + 1);

  // Subtle right-chest WCL kit emblem + TMB heritage mark beneath collar
  const logoX = frontX - 86;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('WCL', logoX, crestY);
  ctx.fillStyle = accentCss;
  ctx.fillRect(logoX - 22, crestY + 13, 44, 4);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText('TMB', frontX, H * 0.285);

  // Bold country name across the center chest (clearly legible in TV Front & Front-3/4 Contact Cam!)
  const nameFontSize = cleanName.length > 9 ? 40 : cleanName.length > 7 ? 46 : 56;
  ctx.font = `600 ${nameFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(10, 16, 28, 0.55)';
  if (typeof ctx.strokeText === 'function') {
    ctx.strokeText(cleanName, frontX, H * 0.45, 290);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cleanName, frontX, H * 0.45, 290);

  // Crisp front accent underline
  ctx.fillStyle = accentCss;
  ctx.fillRect(frontX - 68, H * 0.535, 136, 7);

  // --- BACK OF JERSEY (centered at u = 0.25 facing +Z / 'behind' camera!) ---
  const backX = W * 0.25;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('WCL PRO', backX, H * 0.27);

  ctx.font = '600 156px "IBM Plex Mono", monospace';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(12, 18, 28, 0.35)';
  if (typeof ctx.strokeText === 'function') {
    ctx.strokeText(String(numberStr), backX, H * 0.54);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(String(numberStr), backX, H * 0.54);

  ctx.fillStyle = accentCss;
  ctx.fillRect(backX - 56, H * 0.74, 112, 8);

  return toTexture(canvas, { srgb: true, anisotropy: 16 });
}

/**
 * Molded international cricket batting leg pad textures (albedo + bump).
 * Features 7 vertical cane-rib shin bolsters, 3 sculpted horizontal knee rolls,
 * contoured top thigh arch, team-accent piping, and subtle turf scuff shading at instep.
 */
export function createBattingPadTexture(accentHex = 0xf58220) {
  const albedoPair = createCanvas2D(256, 512);
  if (!albedoPair) {
    return { map: null, bumpMap: null, normalMap: null, roughnessMap: null, aoMap: null };
  }
  const bumpPair = createCanvas2D(256, 512);
  const { canvas: aCanvas, ctx: aCtx } = albedoPair;
  const W = aCanvas.width;
  const H = aCanvas.height;

  const n = Number(accentHex);
  const accentCss = Number.isFinite(n)
    ? `#${(n & 0xffffff).toString(16).padStart(6, '0')}`
    : '#f58220';

  // Crisp off-white pro leatherette pad base
  const baseGrad = aCtx.createLinearGradient(0, 0, W, 0);
  baseGrad.addColorStop(0, '#e3e2db');
  baseGrad.addColorStop(0.2, '#f6f5f0');
  baseGrad.addColorStop(0.5, '#fbfaf6');
  baseGrad.addColorStop(0.8, '#f4f3ee');
  baseGrad.addColorStop(1, '#dfded7');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, W, H);

  // 7 vertical cane-rib shin bolsters (lower half below knee rolls)
  const ribs = 7;
  const ribW = W / ribs;
  for (let i = 0; i < ribs; i += 1) {
    const rx = i * ribW;
    aCtx.fillStyle = 'rgba(130, 134, 140, 0.24)';
    aCtx.fillRect(rx, H * 0.42, 3, H * 0.58);
    aCtx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    aCtx.fillRect(rx + 4, H * 0.42, ribW * 0.35, H * 0.56);
  }

  // 3 sculpted horizontal knee-roll cushions (y = 0.20..0.44) with stitched side darts & micro-vents
  const rollHeight = H * 0.075;
  for (let r = 0; r < 3; r += 1) {
    const ry = H * 0.2 + r * rollHeight;
    const rollGrad = aCtx.createLinearGradient(0, ry, 0, ry + rollHeight);
    rollGrad.addColorStop(0, 'rgba(98, 106, 118, 0.42)');
    rollGrad.addColorStop(0.26, 'rgba(255, 255, 255, 0.64)');
    rollGrad.addColorStop(0.72, 'rgba(244, 243, 238, 0.18)');
    rollGrad.addColorStop(1, 'rgba(82, 88, 100, 0.46)');
    aCtx.fillStyle = rollGrad;
    aCtx.fillRect(0, ry, W, rollHeight);
    aCtx.fillStyle = 'rgba(76, 82, 94, 0.38)';
    aCtx.fillRect(0, ry + rollHeight - 2, W, 2);
    // Stitched side wrap-wing crease darts on outer & inner pad wings
    aCtx.strokeStyle = 'rgba(116, 124, 136, 0.38)';
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.moveTo(W * 0.14, ry + 4);
    aCtx.lineTo(W * 0.18, ry + rollHeight - 4);
    aCtx.moveTo(W * 0.86, ry + 4);
    aCtx.lineTo(W * 0.82, ry + rollHeight - 4);
    aCtx.stroke();
  }

  // Team-accent piping along top arch & knee trim + crisp TMB heritage knee-tab
  aCtx.fillStyle = accentCss;
  aCtx.fillRect(0, 0, W, 14);
  aCtx.fillRect(0, H * 0.19, W, 5);
  aCtx.fillRect(0, H * 0.43, W, 5);
  aCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  aCtx.fillRect(W * 0.34, H * 0.055, W * 0.32, 22);
  aCtx.fillStyle = '#f8fafc';
  aCtx.font = '600 13px "IBM Plex Mono", monospace';
  aCtx.textAlign = 'center';
  aCtx.textBaseline = 'middle';
  aCtx.fillText('TMB', W * 0.5, H * 0.055 + 11);

  // Subtle rolled-clay instep scuff wear along bottom ankle cuff
  const scuffGrad = aCtx.createLinearGradient(0, H * 0.84, 0, H);
  scuffGrad.addColorStop(0, 'rgba(166, 132, 88, 0)');
  scuffGrad.addColorStop(1, 'rgba(154, 120, 78, 0.28)');
  aCtx.fillStyle = scuffGrad;
  aCtx.fillRect(0, H * 0.84, W, H * 0.16);

  let bumpMap = null;
  if (bumpPair) {
    const bCtx = bumpPair.ctx;
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, W, H);
    for (let i = 0; i < ribs; i += 1) {
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(i * ribW, H * 0.42, 4, H * 0.58);
      bCtx.fillStyle = '#dcdcdc';
      bCtx.fillRect(i * ribW + ribW * 0.25, H * 0.42, ribW * 0.5, H * 0.58);
    }
    for (let r = 0; r < 3; r += 1) {
      const ry = H * 0.2 + r * rollHeight;
      bCtx.fillStyle = '#f0f0f0';
      bCtx.fillRect(0, ry + 4, W, rollHeight - 8);
      bCtx.fillStyle = '#323232';
      bCtx.fillRect(0, ry + rollHeight - 4, W, 4);
    }
    bumpMap = toTexture(bumpPair.canvas, { srgb: false, anisotropy: 16 });
  }

  // Procedural tangent-space normalMap, leatherette roughnessMap & cane-rib/knee-roll cavity aoMap
  const pW = 96;
  const pH = 192;
  const padH = new Float32Array(pW * pH);
  const padR = new Float32Array(pW * pH);
  const padAo = new Float32Array(pW * pH);
  for (let y = 0; y < pH; y += 1) {
    const v = y / (pH - 1);
    const scuff = v > 0.84 ? (v - 0.84) / 0.16 : 0;
    for (let x = 0; x < pW; x += 1) {
      const u = x / (pW - 1);
      const grain = fbm2D(u * 14, v * 24, { octaves: 2, seed: 6113 });
      let hVal = 0.56 + (grain - 0.5) * 0.08;
      let rVal = 0.36 + scuff * 0.44 + (grain - 0.5) * 0.06;
      let aoVal = 0.96 - scuff * 0.12;
      if (v >= 0.42) {
        const ribPos = (u * ribs) % 1;
        const arch = Math.sin(ribPos * Math.PI);
        hVal = 0.25 + arch * 0.7;
        aoVal = 0.62 + arch * 0.38;
        rVal = 0.34 + (1 - arch) * 0.36 + scuff * 0.35;
      } else if (v >= 0.2 && v < 0.425) {
        const rollPos = (((v - 0.2) / 0.225) * 3) % 1;
        const rollArch = Math.sin(rollPos * Math.PI);
        hVal = 0.2 + rollArch * 0.78;
        aoVal = 0.56 + rollArch * 0.44;
        rVal = 0.32 + (1 - rollArch) * 0.38;
      }
      const idx = y * pW + x;
      padH[idx] = hVal;
      padR[idx] = Math.min(0.95, rVal);
      padAo[idx] = Math.max(0.5, Math.min(1, aoVal));
    }
  }
  const normalMap = heightFieldToNormalMap(padH, pW, pH, { strength: 2.6, anisotropy: 16 });
  const roughnessMap = scalarFieldToDataTexture(padR, pW, pH, { anisotropy: 16 });
  const aoMap = scalarFieldToDataTexture(padAo, pW, pH, { anisotropy: 16 });

  const map = toTexture(aCanvas, { srgb: true, anisotropy: 16 });
  return { map, bumpMap, normalMap, roughnessMap, aoMap };
}

/**
 * Lightweight 128x128 procedural athletic micro-mesh knit weave & vertical stitch bump map.
 */
export function createFabricWeaveTexture() {
  const pair = createCanvas2D(128, 128);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const rand = createSeededNoise(31337);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(218, 218, 218, 0.26)' : 'rgba(54, 54, 54, 0.24)';
    ctx.fillRect(0, y, W, 2);
  }
  for (let x = 0; x < W; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(205, 205, 205, 0.22)' : 'rgba(58, 58, 58, 0.22)';
    ctx.fillRect(x, 0, 2, H);
  }
  for (let i = 0; i < 420; i += 1) {
    const px = rand() * W;
    const py = rand() * H;
    const v = Math.round(108 + rand() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(px, py, 2, 2);
  }

  return toTexture(canvas, {
    srgb: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 6,
    repeatY: 6,
    anisotropy: 4,
  });
}

/**
 * Heritage Lord's Pavilion turret clock face texture (ivory dial, dark Roman ticks, brass ring & hands).
 */
export function createPavilionClockTexture(isDark = false) {
  const pair = createCanvas2D(256, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const cx = W * 0.5;
  const cy = H * 0.5;
  const r = W * 0.44;

  ctx.fillStyle = isDark ? '#1e293b' : '#164428';
  ctx.fillRect(0, 0, W, H);

  // Outer brass bezel ring
  ctx.fillStyle = '#c8a24c';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fill();

  // Warm backlit ivory clock face
  const dialGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
  dialGrad.addColorStop(0, isDark ? '#fef3c7' : '#fffdf5');
  dialGrad.addColorStop(0.85, isDark ? '#fde68a' : '#f3ecd8');
  dialGrad.addColorStop(1, isDark ? '#d9a441' : '#dfd4b6');
  ctx.fillStyle = dialGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // 12 crisp hour chapter ticks
  ctx.strokeStyle = '#1e293b';
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = i % 3 === 0;
    const inner = r * (isCardinal ? 0.68 : 0.78);
    const outer = r * 0.9;
    ctx.lineWidth = isCardinal ? 8 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
    ctx.stroke();
  }

  // Classic cricket match clock hands (~14:35 afternoon Test session)
  ctx.strokeStyle = '#0f172a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.44, cy + r * 0.16);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - r * 0.24, cy + r * 0.62);
  ctx.stroke();

  // Center brass pin
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  return toTexture(canvas, { srgb: true, anisotropy: 4 });
}

/**
 * Heritage Lord's Cricket Ground Victorian Pavilion facade texture (1024x512).
 * Renders authentic terracotta-red Victorian brick masonry, Portland cream stone arches & quoins,
 * Long Room dark-glazed arched sash windows (warmly backlit at night), and crisp white timber
 * balustrades so Lord's Pavilion reads unmistakably like Lord's instead of flat gray boxes.
 */
export function createLordsPavilionTexture(isDark = false) {
  const pair = createCanvas2D(1024, 512);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;
  const rand = createSeededNoise(isDark ? 188902 : 188901);

  // 1. Rich Victorian terracotta-red brick masonry base
  const brickBaseGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (isDark) {
    brickBaseGrad.addColorStop(0, '#4d221b');
    brickBaseGrad.addColorStop(0.5, '#5b2820');
    brickBaseGrad.addColorStop(1, '#3b1914');
  } else {
    brickBaseGrad.addColorStop(0, '#963b2a');
    brickBaseGrad.addColorStop(0.5, '#8a3525');
    brickBaseGrad.addColorStop(1, '#732b1d');
  }
  ctx.fillStyle = brickBaseGrad;
  ctx.fillRect(0, 0, W, H);

  // Running-bond brick courses with deterministic terracotta variation & cream lime mortar
  const brickH = 12;
  const brickW = 32;
  const mortarColor = isDark ? 'rgba(175, 164, 146, 0.24)' : 'rgba(238, 228, 210, 0.38)';
  for (let row = 0; row * brickH < H; row += 1) {
    const y = row * brickH;
    const offset = (row % 2) * (brickW * 0.5);
    for (let x = -brickW; x < W + brickW; x += brickW) {
      const v = rand();
      if (v > 0.62) {
        ctx.fillStyle = isDark ? 'rgba(116, 52, 38, 0.24)' : 'rgba(182, 82, 56, 0.24)';
      } else if (v < 0.3) {
        ctx.fillStyle = isDark ? 'rgba(34, 12, 10, 0.28)' : 'rgba(92, 28, 18, 0.24)';
      } else {
        continue;
      }
      ctx.fillRect(x + offset + 1, y + 1, brickW - 2, brickH - 2);
    }
    ctx.fillStyle = mortarColor;
    ctx.fillRect(0, y, W, 1.2);
  }
  ctx.fillStyle = mortarColor;
  for (let row = 0; row * brickH < H; row += 1) {
    const y = row * brickH;
    const offset = (row % 2) * (brickW * 0.5);
    for (let x = offset; x < W; x += brickW) {
      ctx.fillRect(x, y, 1.2, brickH);
    }
  }

  // 2. Cream Portland stone horizontal string-courses, roof cornice & vertical bay pilasters
  const stoneMain = isDark ? '#a8a090' : '#f1e9d7';
  const stoneShadow = isDark ? '#6f695e' : '#cfc4ac';
  const stoneHighlight = isDark ? '#c4bca9' : '#fbf7ee';

  const drawStoneBand = (y, h) => {
    ctx.fillStyle = stoneMain;
    ctx.fillRect(0, y, W, h);
    ctx.fillStyle = stoneHighlight;
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = stoneShadow;
    ctx.fillRect(0, y + h - 4, W, 4);
  };

  drawStoneBand(0, 26);         // Top roof cornice
  drawStoneBand(H * 0.46, 22);  // Mid-tier Long Room balcony cornice
  drawStoneBand(H - 22, 22);    // Ground plinth base

  // 6 symmetrical Victorian architectural bays with cream stone arches & Long Room dark-glazed windows
  const bayCount = 6;
  const bayW = W / bayCount;

  // Vertical cream stone pilasters & quoins between bays
  for (let b = 0; b <= bayCount; b += 1) {
    const px = b * bayW;
    const pilW = b === 0 || b === bayCount ? 18 : 20;
    const x0 = b === bayCount ? W - pilW : px - (b === 0 ? 0 : pilW * 0.5);
    ctx.fillStyle = stoneMain;
    ctx.fillRect(x0, 22, pilW, H - 44);
    ctx.fillStyle = stoneShadow;
    ctx.fillRect(x0 + pilW - 3, 22, 3, H - 44);
    // Alternating stone quoin blocks
    for (let qy = 34; qy < H - 34; qy += 28) {
      ctx.fillStyle = stoneHighlight;
      ctx.fillRect(x0 - 3, qy, pilW + 6, 12);
      ctx.fillStyle = stoneShadow;
      ctx.fillRect(x0 - 3, qy + 11, pilW + 6, 2);
    }
  }

  // Helper to paint an iconic cream-stone-arched Long Room glazed window bay
  const drawVictorianBay = (cx, archTopY, sillY, archR, isUpper) => {
    const innerW = archR * 2;
    const rectTop = archTopY + archR;
    const rectH = Math.max(18, sillY - rectTop);

    // Cream Portland stone outer arch surround + keystone
    ctx.fillStyle = stoneMain;
    ctx.beginPath();
    ctx.arc(cx, rectTop, archR + 11, Math.PI, 0, false);
    ctx.lineTo(cx + archR + 11, sillY + 6);
    ctx.lineTo(cx - archR - 11, sillY + 6);
    ctx.closePath();
    ctx.fill();

    // Keystone accent at crown of arch
    ctx.fillStyle = stoneHighlight;
    ctx.fillRect(cx - 8, archTopY - 14, 16, 18);
    ctx.strokeStyle = stoneShadow;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 8, archTopY - 14, 16, 18);

    // Deep recessed dark-glazed Long Room window glass (warm amber interior glow at night)
    const glassGrad = ctx.createLinearGradient(cx - archR, archTopY, cx + archR, sillY);
    if (isDark) {
      glassGrad.addColorStop(0, isUpper ? '#4d391e' : '#855a20');
      glassGrad.addColorStop(0.55, isUpper ? '#7a5828' : '#c98e32');
      glassGrad.addColorStop(1, isUpper ? '#31261a' : '#5e3d16');
    } else {
      glassGrad.addColorStop(0, '#101d2d');
      glassGrad.addColorStop(0.45, '#1d3247');
      glassGrad.addColorStop(0.75, '#2b4760');
      glassGrad.addColorStop(1, '#0e1926');
    }
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(cx, rectTop, archR, Math.PI, 0, false);
    ctx.lineTo(cx + archR, sillY);
    ctx.lineTo(cx - archR, sillY);
    ctx.closePath();
    ctx.fill();

    // Subtle diagonal glass sky reflection sheen (daylight)
    if (!isDark) {
      ctx.fillStyle = 'rgba(195, 225, 248, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx - archR + 6, rectTop + 6);
      ctx.lineTo(cx + 4, rectTop - archR + 10);
      ctx.lineTo(cx + 22, rectTop - archR + 14);
      ctx.lineTo(cx - archR + 24, rectTop + 26);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp Victorian cream-white sash window mullions & transoms
    ctx.strokeStyle = isDark ? '#d8d2c3' : '#f7f3e8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    // Vertical mullions (3 panes across)
    ctx.moveTo(cx - innerW * 0.17, archTopY + 6);
    ctx.lineTo(cx - innerW * 0.17, sillY);
    ctx.moveTo(cx + innerW * 0.17, archTopY + 6);
    ctx.lineTo(cx + innerW * 0.17, sillY);
    // Horizontal transoms
    ctx.moveTo(cx - archR, rectTop);
    ctx.lineTo(cx + archR, rectTop);
    ctx.moveTo(cx - archR, rectTop + rectH * 0.48);
    ctx.lineTo(cx + archR, rectTop + rectH * 0.48);
    ctx.stroke();

    // Cream stone window sill ledge
    ctx.fillStyle = stoneHighlight;
    ctx.fillRect(cx - archR - 14, sillY, innerW + 28, 7);
    ctx.fillStyle = stoneShadow;
    ctx.fillRect(cx - archR - 14, sillY + 7, innerW + 28, 3);
  };

  for (let b = 0; b < bayCount; b += 1) {
    const cx = (b + 0.5) * bayW;
    // Upper Gallery arched windows
    drawVictorianBay(cx, 54, 184, 46, true);
    // Lower Long Room tall arched windows
    drawVictorianBay(cx, 286, 444, 48, false);
  }

  // 3. Crisp white timber balustrades along both upper and lower balcony galleries
  const drawBalustrade = (topY, railH) => {
    const railColor = isDark ? '#d2cdc2' : '#fbfaf5';
    const railShadow = isDark ? 'rgba(10, 14, 22, 0.45)' : 'rgba(22, 18, 16, 0.25)';

    // Subtle backing shadow behind turned balusters
    ctx.fillStyle = railShadow;
    ctx.fillRect(0, topY, W, railH);

    // Turned vertical white timber balusters
    ctx.fillStyle = railColor;
    const spacing = 14;
    for (let x = 6; x < W; x += spacing) {
      ctx.fillRect(x, topY + 5, 5, railH - 10);
      // Center baluster swell
      ctx.fillRect(x - 1, topY + railH * 0.36, 7, railH * 0.28);
    }

    // Top handrail & bottom plinth rail
    ctx.fillStyle = railColor;
    ctx.fillRect(0, topY, W, 6);
    ctx.fillRect(0, topY + railH - 6, W, 6);
    ctx.fillStyle = stoneShadow;
    ctx.fillRect(0, topY + 6, W, 2);
  };

  drawBalustrade(194, 40);
  drawBalustrade(448, 38);

  // Heritage MCC dark-green & gold fascia pinstripe along mid cornice
  ctx.fillStyle = isDark ? '#0f2e1c' : '#164428';
  ctx.fillRect(0, H * 0.46 + 5, W, 11);
  ctx.fillStyle = '#c8a24c';
  ctx.fillRect(0, H * 0.46 + 4, W, 2);
  ctx.fillRect(0, H * 0.46 + 15, W, 2);

  return toTexture(canvas, {
    srgb: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 16,
  });
}

/**
 * Pro cricket batting glove textures (albedo + bump) with white leather palm,
 * segmented sausage-finger impact bolsters, and team-accent TMB wrist cuff tab (Ref 1).
 */
export function createBattingGloveTexture(accentHex = 0xf58220) {
  const albedoPair = createCanvas2D(256, 256);
  if (!albedoPair) {
    return { map: null, bumpMap: null, normalMap: null, roughnessMap: null, aoMap: null };
  }
  const bumpPair = createCanvas2D(256, 256);
  const { canvas: aCanvas, ctx: aCtx } = albedoPair;
  const W = aCanvas.width;
  const H = aCanvas.height;

  const n = Number(accentHex);
  const accentCss = Number.isFinite(n)
    ? `#${(n & 0xffffff).toString(16).padStart(6, '0')}`
    : '#f58220';

  // Crisp off-white sheepskin leather base
  const grad = aCtx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#f9f8f4');
  grad.addColorStop(0.55, '#efede6');
  grad.addColorStop(1, '#dedbd2');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, W, H);

  // 4 vertical segmented split-finger sausage-roll bolsters with dual knuckle flex channels & palm micro-vents
  const fingers = 4;
  const fw = W / fingers;
  for (let i = 0; i < fingers; i += 1) {
    const x = i * fw;
    aCtx.fillStyle = 'rgba(92, 102, 118, 0.32)';
    aCtx.fillRect(x, 0, 3.5, H * 0.68);
    aCtx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    aCtx.fillRect(x + 6, 6, fw * 0.36, H * 0.6);
    // Breathable Pittards palm & finger micro-perforation vents
    aCtx.fillStyle = 'rgba(84, 94, 108, 0.24)';
    for (let vy = 18; vy < H * 0.64; vy += 18) {
      aCtx.fillRect(x + fw * 0.66, vy, 2.2, 2.2);
    }
  }
  for (const ky of [H * 0.22, H * 0.44, H * 0.66]) {
    aCtx.fillStyle = 'rgba(64, 74, 88, 0.38)';
    aCtx.fillRect(0, ky, W, 3.5);
    aCtx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    aCtx.fillRect(0, ky + 3.5, W, 2);
  }
  // Carbon-textured knuckle impact bar across split-finger dorsal zone
  aCtx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  aCtx.fillRect(10, H * 0.45, W - 20, 11);
  aCtx.fillStyle = accentCss;
  aCtx.fillRect(10, H * 0.45 + 11, W - 20, 3);

  // Team-accent elasticated terry-cloth wrist cuff + TMB tab
  aCtx.fillStyle = accentCss;
  aCtx.fillRect(0, H * 0.74, W, H * 0.26);
  aCtx.fillStyle = '#0f172a';
  aCtx.fillRect(W * 0.28, H * 0.8, W * 0.44, H * 0.14);
  aCtx.fillStyle = '#f8fafc';
  aCtx.font = '600 18px "IBM Plex Mono", monospace';
  aCtx.textAlign = 'center';
  aCtx.textBaseline = 'middle';
  aCtx.fillText('TMB', W * 0.5, H * 0.87);

  let bumpMap = null;
  if (bumpPair) {
    const bCtx = bumpPair.ctx;
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, W, H);
    for (let i = 0; i < fingers; i += 1) {
      bCtx.fillStyle = '#3c3c3c';
      bCtx.fillRect(i * fw, 0, 4, H * 0.68);
      bCtx.fillStyle = '#e0e0e0';
      bCtx.fillRect(i * fw + 8, 6, fw - 16, H * 0.6);
    }
    for (const ky of [H * 0.24, H * 0.46, H * 0.68]) {
      bCtx.fillStyle = '#363636';
      bCtx.fillRect(0, ky, W, 4);
    }
    bumpMap = toTexture(bumpPair.canvas, { srgb: false, anisotropy: 16 });
  }

  const gW = 96;
  const gH = 96;
  const glH = new Float32Array(gW * gH);
  const glR = new Float32Array(gW * gH);
  const glAo = new Float32Array(gW * gH);
  for (let y = 0; y < gH; y += 1) {
    const v = y / (gH - 1);
    for (let x = 0; x < gW; x += 1) {
      const u = x / (gW - 1);
      const leather = fbm2D(u * 14, v * 14, { octaves: 2, seed: 6203 });
      let hVal = 0.55 + (leather - 0.5) * 0.1;
      let rVal = v > 0.74 ? 0.84 : 0.4 + leather * 0.12;
      let aoVal = 0.94;
      if (v <= 0.68) {
        const fArch = Math.sin(((u * fingers) % 1) * Math.PI);
        const kCrease = Math.min(Math.abs(v - 0.22), Math.abs(v - 0.44), Math.abs(v - 0.66));
        const creaseMask = kCrease < 0.03 ? 1 - kCrease / 0.03 : 0;
        hVal = Math.max(0.12, 0.24 + fArch * 0.68 - creaseMask * 0.45);
        aoVal = Math.max(0.52, (0.66 + fArch * 0.34) * (1 - creaseMask * 0.36));
        rVal = 0.36 + (1 - fArch) * 0.25 + creaseMask * 0.32;
      }
      const idx = y * gW + x;
      glH[idx] = hVal;
      glR[idx] = Math.min(0.95, rVal);
      glAo[idx] = aoVal;
    }
  }
  const normalMap = heightFieldToNormalMap(glH, gW, gH, { strength: 2.5, anisotropy: 16 });
  const roughnessMap = scalarFieldToDataTexture(glR, gW, gH, { anisotropy: 16 });
  const aoMap = scalarFieldToDataTexture(glAo, gW, gH, { anisotropy: 16 });

  const map = toTexture(aCanvas, { srgb: true, anisotropy: 16 });
  return { map, bumpMap, normalMap, roughnessMap, aoMap };
}

/**
 * Pro matte-shell cricket helmet texture with subtle vent ports, gold-rimmed front crest,
 * and team accent trim (Ref 1 Head Position detail).
 */
export function createHelmetTexture(primaryHex = 0x1b5fd1, accentHex = 0xf58220) {
  const pair = createCanvas2D(512, 512);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  const toCss = (hex, fallback) => {
    const n = Number(hex);
    if (!Number.isFinite(n)) return fallback;
    return `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
  };
  const primaryCss = toCss(primaryHex, '#1b5fd1');
  const accentCss = toCss(accentHex, '#f58220');

  // Matte navy/team cloth-wrapped helmet shell with subtle top crown sheen
  const shellGrad = ctx.createLinearGradient(0, 0, 0, H);
  shellGrad.addColorStop(0, primaryCss);
  shellGrad.addColorStop(0.68, primaryCss);
  shellGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = shellGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle matte cloth micro-weave lines across crown
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 12; y < H * 0.8; y += 8) {
    ctx.fillRect(0, y, W, 2);
  }

  // Aerodynamic twin crown ventilation channels + dark mesh airflow ports
  ctx.fillStyle = 'rgba(8, 12, 22, 0.62)';
  for (const i of [-1, 0, 1]) {
    const vx = W * 0.5 + i * 66 - 16;
    ctx.fillRect(vx, 48, 32, 54);
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(vx, 48, 32, 54);
  }

  // Acoustic ear-guard circular vent clusters at left & right temples (u ~ 0.22 and u ~ 0.78)
  ctx.fillStyle = 'rgba(6, 10, 18, 0.68)';
  for (const ex of [W * 0.22, W * 0.78]) {
    for (const dy of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.arc(ex, H * 0.66 + dy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gold-rimmed embroidered front crest emblem centered at u = 0.5
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.52, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TMB', W * 0.5, H * 0.52);

  // Stitched lower visor brim accent piping
  ctx.fillStyle = accentCss;
  ctx.fillRect(0, H * 0.82, W, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, H * 0.82, W, 3);

  return toTexture(canvas, { srgb: true, anisotropy: 4 });
}

/**
 * Procedural tangent-space normalMap, micro-mesh roughnessMap & fold aoMap for athletic cricket jerseys & trousers.
 */
export function createFabricPbrMaps() {
  const S = 128;
  const heights = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const ao = new Float32Array(S * S);
  for (let y = 0; y < S; y += 1) {
    const v = y / S;
    for (let x = 0; x < S; x += 1) {
      const u = x / S;
      const warp = Math.sin(u * Math.PI * 32) * 0.5 + 0.5;
      const weft = Math.sin(v * Math.PI * 32) * 0.5 + 0.5;
      const weave = (x % 4 < 2) === (y % 4 < 2) ? warp : weft;
      const micro = fbm2D(u * 12, v * 12, { octaves: 3, seed: 31391, periodX: 12, periodY: 12 });
      const idx = y * S + x;
      heights[idx] = 0.32 + weave * 0.48 + (micro - 0.5) * 0.16;
      rough[idx] = Math.max(0.48, Math.min(0.92, 0.62 + (1 - weave) * 0.18 + (micro - 0.5) * 0.14));
      ao[idx] = 0.84 + weave * 0.14 + micro * 0.04;
    }
  }
  const commonOpts = {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 6,
    repeatY: 6,
    anisotropy: 4,
    tileX: true,
    tileY: true,
  };
  return {
    normalMap: heightFieldToNormalMap(heights, S, S, { ...commonOpts, strength: 1.85 }),
    roughnessMap: scalarFieldToDataTexture(rough, S, S, commonOpts),
    aoMap: scalarFieldToDataTexture(ao, S, S, commonOpts),
  };
}

/**
 * Tileable procedural brushed sandstone-concrete concourse PBR maps (neutral bright tintable albedo,
 * tangent-space aggregate normalMap, weathered roughnessMap, and inner/outer wall-base aoMap).
 */
export function createConcreteConcourseTextures() {
  const S = 128;
  const heights = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const ao = new Float32Array(S * S);
  const albedoRgba = new Uint8Array(S * S * 4);

  for (let y = 0; y < S; y += 1) {
    const v = y / S;
    const radialSeam = Math.min(v, 1 - v);
    const wallBaseAo = radialSeam < 0.14 ? 0.68 + (radialSeam / 0.14) * 0.32 : 1.0;
    for (let x = 0; x < S; x += 1) {
      const u = x / S;
      const baseFbm = domainWarpFbm2D(u * 8, v * 8, { octaves: 4, warpStrength: 0.28, seed: 55101, periodX: 8, periodY: 8 });
      const grit = ridgedNoise2D(u * 24, v * 24, { octaves: 2, seed: 55109, periodX: 24, periodY: 24 });
      // Expansion slab joints every 1/4 tile
      const jointU = Math.abs(((u * 4) % 1) - 0.5);
      const jointV = Math.abs(((v * 4) % 1) - 0.5);
      const isJoint = jointU > 0.485 || jointV > 0.485;
      const idx = y * S + x;

      heights[idx] = isJoint ? 0.14 : Math.max(0.2, Math.min(1, 0.52 + (baseFbm - 0.5) * 0.34 + (grit - 0.5) * 0.22));
      rough[idx] = isJoint ? 0.96 : Math.max(0.62, Math.min(0.95, 0.78 + (1 - baseFbm) * 0.14 + (grit - 0.5) * 0.08));
      ao[idx] = Math.max(0.55, Math.min(1, (isJoint ? 0.62 : 0.92 + baseFbm * 0.08) * wallBaseAo));

      // Keep neutral albedo bright (~235..252) so stadiumApronMat.color hex tint preserves exact calibrated Day/Night hues
      const lum = isJoint ? 196 : Math.round(230 + baseFbm * 22);
      const o = idx * 4;
      albedoRgba[o] = lum;
      albedoRgba[o + 1] = lum;
      albedoRgba[o + 2] = Math.max(0, lum - 3);
      albedoRgba[o + 3] = 255;
    }
  }

  const map = new THREE.DataTexture(albedoRgba, S, S, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 16;
  map.needsUpdate = true;

  const opts = {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 14,
    repeatY: 14,
    anisotropy: 16,
    tileX: true,
    tileY: true,
  };
  return {
    map,
    normalMap: heightFieldToNormalMap(heights, S, S, { ...opts, strength: 2.2 }),
    roughnessMap: scalarFieldToDataTexture(rough, S, S, opts),
    aoMap: scalarFieldToDataTexture(ao, S, S, opts),
  };
}

/**
 * Companion PBR maps for Lord's Victorian Pavilion masonry:
 * - Brick mortar & recessed arched windows normalMap
 * - Glossy Long Room window glazing (roughness 0.12) vs matte terracotta brick (0.86) roughnessMap
 * - Balcony cornice, window recess & mortar crevice aoMap
 */
export function createLordsPavilionPbrMaps() {
  const W = 192;
  const H = 96;
  const heights = new Float32Array(W * H);
  const rough = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const bayCount = 6;

  for (let y = 0; y < H; y += 1) {
    const v = y / (H - 1);
    const brickRow = Math.floor(v * 42);
    const inMortarY = (v * 42) % 1 < 0.12;
    const isCornice = v < 0.055 || (v > 0.455 && v < 0.505) || v > 0.955;
    const isBalustrade = (v > 0.38 && v < 0.46) || (v > 0.875 && v < 0.955);

    for (let x = 0; x < W; x += 1) {
      const u = x / (W - 1);
      const bayLocalU = (u * bayCount) % 1;
      const inPilaster = bayLocalU < 0.07 || bayLocalU > 0.93;
      const inWindowX = bayLocalU > 0.22 && bayLocalU < 0.78;
      const inUpperWin = inWindowX && v > 0.12 && v < 0.36;
      const inLowerWin = inWindowX && v > 0.57 && v < 0.86;
      const isGlass = inUpperWin || inLowerWin;
      const brickNoise = fbm2D(u * 20, v * 12, { octaves: 3, seed: 18893, periodX: 20 });
      const inMortarX = ((u * 32 + (brickRow % 2) * 0.5) % 1) < 0.07;

      let hVal = 0.58 + (brickNoise - 0.5) * 0.16;
      let rVal = 0.86 + (brickNoise - 0.5) * 0.08;
      let aoVal = 0.92;

      if (isGlass) {
        hVal = 0.18;
        rVal = 0.12; // Crisp reflective Long Room glazing catching HDRI sky & floodlights!
        aoVal = 0.64;
      } else if (isCornice || inPilaster) {
        hVal = 0.86;
        rVal = 0.72 + (brickNoise - 0.5) * 0.08;
        aoVal = 0.96;
      } else if (isBalustrade) {
        const post = Math.sin(u * Math.PI * 110) * 0.5 + 0.5;
        hVal = 0.4 + post * 0.45;
        rVal = 0.68;
        aoVal = 0.68 + post * 0.28;
      } else if (inMortarY || inMortarX) {
        hVal = 0.34;
        rVal = 0.94;
        aoVal = 0.74;
      }

      const idx = y * W + x;
      heights[idx] = hVal;
      rough[idx] = Math.max(0.08, Math.min(0.98, rVal));
      ao[idx] = Math.max(0.52, Math.min(1, aoVal));
    }
  }

  const opts = {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 4,
    tileX: true,
  };
  return {
    normalMap: heightFieldToNormalMap(heights, W, H, { ...opts, strength: 2.5 }),
    roughnessMap: scalarFieldToDataTexture(rough, W, H, opts),
    aoMap: scalarFieldToDataTexture(ao, W, H, opts),
  };
}

/**
 * Companion PBR maps for pro cricket helmet shell (matte cloth weave + recessed vents vs semi-gloss crest).
 */
export function createHelmetPbrMaps() {
  const S = 96;
  const heights = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const ao = new Float32Array(S * S);
  for (let y = 0; y < S; y += 1) {
    const v = y / (S - 1);
    for (let x = 0; x < S; x += 1) {
      const u = x / (S - 1);
      const weave = fbm2D(u * 22, v * 22, { octaves: 2, seed: 44101 });
      const distCrest = Math.hypot(u - 0.5, v - 0.52);
      const inCrest = distCrest < 0.095;
      const inVent = v > 0.09 && v < 0.21 && (Math.abs(u - 0.37) < 0.035 || Math.abs(u - 0.5) < 0.035 || Math.abs(u - 0.63) < 0.035);
      const idx = y * S + x;
      heights[idx] = inVent ? 0.14 : inCrest ? 0.85 : 0.52 + (weave - 0.5) * 0.16;
      rough[idx] = inCrest ? 0.24 : inVent ? 0.88 : 0.64 + (weave - 0.5) * 0.12;
      ao[idx] = inVent ? 0.45 : inCrest ? 0.96 : 0.92 + weave * 0.06;
    }
  }
  return {
    normalMap: heightFieldToNormalMap(heights, S, S, { strength: 2.0 }),
    roughnessMap: scalarFieldToDataTexture(rough, S, S),
    aoMap: scalarFieldToDataTexture(ao, S, S),
  };
}

/**
 * Companion PBR maps for multi-tier stadium seating bowl (stepped riser normalMap + canopy-overhang aoMap).
 */
export function createStadiumCrowdPbrMaps() {
  const W = 128;
  const H = 96;
  const heights = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rows = 20;
  for (let y = 0; y < H; y += 1) {
    const v = y / (H - 1);
    const rowFrac = (v * rows) % 1;
    const canopyShadow = 0.64 + 0.36 * Math.min(1, v * 1.45);
    for (let x = 0; x < W; x += 1) {
      const u = x / (W - 1);
      const stipple = fbm2D(u * 32, v * 20, { octaves: 2, seed: 6149, periodX: 32 });
      const idx = y * W + x;
      heights[idx] = rowFrac < 0.35 ? 0.28 : 0.62 + (stipple - 0.5) * 0.28;
      ao[idx] = Math.max(0.45, Math.min(1, (rowFrac < 0.35 ? 0.68 : 0.94) * canopyShadow));
    }
  }
  const opts = {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX: 12,
    repeatY: 1,
    tileX: true,
  };
  return {
    normalMap: heightFieldToNormalMap(heights, W, H, { ...opts, strength: 1.8 }),
    aoMap: scalarFieldToDataTexture(ao, W, H, opts),
  };
}

/**
 * Procedural soft radial particle sprite texture (`'smoke' | 'spark' | 'grass'`).
 * Eliminates blocky sphere/box particles for clay bounce dust, willow sparks & turf spray.
 */
export function createSoftParticleTexture(kind = 'smoke') {
  const size = kind === 'spark' ? 64 : 96;
  const pair = createCanvas2D(size, size);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const cx = size * 0.5;
  const cy = size * 0.5;

  if (kind === 'spark') {
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.28, 'rgba(255, 246, 200, 0.85)');
    grad.addColorStop(0.62, 'rgba(255, 214, 120, 0.28)');
    grad.addColorStop(1, 'rgba(255, 190, 80, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (kind === 'grass') {
    // Tapered organic grass blade tuft silhouette
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    for (const [ox, rot, len] of [[-8, -0.22, 34], [0, 0.04, 40], [9, 0.26, 30]]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox - 4, cy + len * 0.45);
      ctx.quadraticCurveTo(cx + ox + rot * 14, cy - len * 0.05, cx + ox + rot * 24, cy - len * 0.5);
      ctx.quadraticCurveTo(cx + ox + 5 + rot * 8, cy, cx + ox + 4, cy + len * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Soft multi-lobe fBm dust/smoke puff cloud
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, cx * 0.92);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    grad.addColorStop(0.45, 'rgba(248, 246, 240, 0.52)');
    grad.addColorStop(0.78, 'rgba(240, 236, 228, 0.16)');
    grad.addColorStop(1, 'rgba(240, 236, 228, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2 + 0.4;
      const dist = cx * 0.26;
      const lx = cx + Math.cos(ang) * dist;
      const ly = cy + Math.sin(ang) * dist;
      const lobe = ctx.createRadialGradient(lx, ly, 2, lx, ly, cx * 0.46);
      lobe.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
      lobe.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = lobe;
      ctx.beginPath();
      ctx.arc(lx, ly, cx * 0.46, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return toTexture(canvas, { srgb: true, anisotropy: 1 });
}
