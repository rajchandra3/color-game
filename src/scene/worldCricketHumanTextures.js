import * as THREE from 'three';

/**
 * Procedural Human Face, Hair/Beard, and Tailored Cricket Jersey Texture Studio
 * for World Cricket League 3D.
 *
 * UV Convention:
 * - Face textures are painted centered at u = 0.5 (x = 128 on 256x256 canvas) so
 *   `new THREE.SphereGeometry(r, 20, 16, -Math.PI / 2)` maps the face directly
 *   onto local +Z forward.
 * - Jersey textures place the front chest at u = 0.5 (x = 128) and the back squad
 *   number across the u = 0.0 / 1.0 wrap seam (x = 0 and x = 256).
 */

export const WCL_TEAM_SKIN_TONES = Object.freeze({
  ind: Object.freeze(['#C68642', '#B5733A', '#D49A6A', '#9E6234', '#BA7B47']),
  aus: Object.freeze(['#E6B89C', '#DDA888', '#ECC2A5', '#C8926E', '#E0AE8E']),
  eng: Object.freeze(['#E5B89B', '#D9A584', '#C48A5A', '#8D5524', '#ECC4A8']),
  rsa: Object.freeze(['#7A4A2A', '#D9A889', '#9E663D', '#5F3822', '#C68B59']),
  nzl: Object.freeze(['#E4B79A', '#C99268', '#D7A37E', '#B57D54', '#EBC1A5']),
  pak: Object.freeze(['#C98E5B', '#B87B49', '#D6A172', '#A66A3C', '#C28652']),
  win: Object.freeze(['#6B3E26', '#7F4D30', '#58311D', '#925B3A', '#734429']),
  srl: Object.freeze(['#9E6338', '#8C542D', '#B07446', '#7A4726', '#A56A3E']),
});

const TEAM_HAIR_PALETTES = Object.freeze({
  ind: Object.freeze(['#181412', '#1F1A17', '#141110', '#261E19']),
  aus: Object.freeze(['#5A4028', '#3B2A1A', '#8B6B43', '#2B1E14']),
  eng: Object.freeze(['#4B3522', '#261B14', '#7B5B38', '#1C1613']),
  rsa: Object.freeze(['#171311', '#4A3623', '#211A16', '#6D5033']),
  nzl: Object.freeze(['#3D2B1D', '#5C422A', '#221A14', '#755739']),
  pak: Object.freeze(['#161210', '#231C18', '#1C1613', '#2C221B']),
  win: Object.freeze(['#141110', '#1C1714', '#100E0D', '#241D18']),
  srl: Object.freeze(['#171311', '#211A16', '#13100F', '#29201A']),
});

const TEAM_EYE_PALETTES = Object.freeze({
  ind: Object.freeze(['#2B1E16', '#3A2618', '#231710']),
  aus: Object.freeze(['#3A637D', '#4A5D3B', '#5E4229']),
  eng: Object.freeze(['#3B607A', '#4B5B40', '#3C2A1E']),
  rsa: Object.freeze(['#291C14', '#3D6178', '#4F3926']),
  nzl: Object.freeze(['#3E6278', '#4E3B28', '#3E5742']),
  pak: Object.freeze(['#2C1F16', '#463222', '#241811']),
  win: Object.freeze(['#241710', '#312016', '#1E130D']),
  srl: Object.freeze(['#281B13', '#362317', '#20150E']),
});

const TEAM_STAR_PROFILES = Object.freeze({
  ind: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'fade', jerseyNumber: 18 },
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 10 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 1, hairIdx: 0, beardStyle: 'full', hairStyle: 'athletic', jerseyNumber: 93 },
      { skinIdx: 3, hairIdx: 2, beardStyle: 'stubble', hairStyle: 'fade', jerseyNumber: 11 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 17 },
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'cropped', jerseyNumber: 7 },
    ]),
  }),
  aus: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 2, beardStyle: 'stubble', hairStyle: 'wavy', jerseyNumber: 49 },
      { skinIdx: 1, hairIdx: 0, beardStyle: 'none', hairStyle: 'short', jerseyNumber: 31 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'athletic', jerseyNumber: 56 },
      { skinIdx: 0, hairIdx: 0, beardStyle: 'mustache', hairStyle: 'short', jerseyNumber: 30 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 1, hairIdx: 0, beardStyle: 'none', hairStyle: 'cropped', jerseyNumber: 5 },
      { skinIdx: 2, hairIdx: 2, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 48 },
    ]),
  }),
  eng: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'stubble', hairStyle: 'wavy', jerseyNumber: 66 },
      { skinIdx: 1, hairIdx: 2, beardStyle: 'full', hairStyle: 'short', jerseyNumber: 55 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 3, hairIdx: 3, beardStyle: 'goatee', hairStyle: 'fade', jerseyNumber: 22 },
      { skinIdx: 0, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'athletic', jerseyNumber: 33 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 1, hairIdx: 0, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 63 },
      { skinIdx: 4, hairIdx: 2, beardStyle: 'none', hairStyle: 'cropped', jerseyNumber: 51 },
    ]),
  }),
  rsa: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 1, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 17 },
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'fade', jerseyNumber: 4 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'goatee', hairStyle: 'cropped', jerseyNumber: 25 },
      { skinIdx: 3, hairIdx: 2, beardStyle: 'full', hairStyle: 'fade', jerseyNumber: 20 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 1, hairIdx: 3, beardStyle: 'none', hairStyle: 'short', jerseyNumber: 12 },
      { skinIdx: 2, hairIdx: 0, beardStyle: 'stubble', hairStyle: 'buzz', jerseyNumber: 45 },
    ]),
  }),
  nzl: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'short', jerseyNumber: 22 },
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'wavy', jerseyNumber: 88 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 1, hairIdx: 2, beardStyle: 'stubble', hairStyle: 'athletic', jerseyNumber: 18 },
      { skinIdx: 0, hairIdx: 3, beardStyle: 'mustache', hairStyle: 'wavy', jerseyNumber: 69 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 2, hairIdx: 1, beardStyle: 'none', hairStyle: 'cropped', jerseyNumber: 48 },
      { skinIdx: 4, hairIdx: 0, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 23 },
    ]),
  }),
  pak: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'fade', jerseyNumber: 56 },
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 39 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 1, hairIdx: 2, beardStyle: 'full', hairStyle: 'athletic', jerseyNumber: 10 },
      { skinIdx: 3, hairIdx: 0, beardStyle: 'goatee', hairStyle: 'fade', jerseyNumber: 71 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 2, hairIdx: 1, beardStyle: 'full', hairStyle: 'cropped', jerseyNumber: 16 },
      { skinIdx: 0, hairIdx: 3, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 54 },
    ]),
  }),
  win: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'fade', jerseyNumber: 45 },
      { skinIdx: 2, hairIdx: 1, beardStyle: 'goatee', hairStyle: 'cropped', jerseyNumber: 29 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 1, hairIdx: 2, beardStyle: 'stubble', hairStyle: 'athletic', jerseyNumber: 8 },
      { skinIdx: 3, hairIdx: 0, beardStyle: 'full', hairStyle: 'buzz', jerseyNumber: 24 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 4, hairIdx: 1, beardStyle: 'goatee', hairStyle: 'fade', jerseyNumber: 29 },
      { skinIdx: 0, hairIdx: 3, beardStyle: 'stubble', hairStyle: 'cropped', jerseyNumber: 4 },
    ]),
  }),
  srl: Object.freeze({
    batter: Object.freeze([
      { skinIdx: 0, hairIdx: 0, beardStyle: 'full', hairStyle: 'short', jerseyNumber: 18 },
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'fade', jerseyNumber: 11 },
    ]),
    bowler: Object.freeze([
      { skinIdx: 1, hairIdx: 2, beardStyle: 'mustache', hairStyle: 'wavy', jerseyNumber: 99 },
      { skinIdx: 3, hairIdx: 0, beardStyle: 'stubble', hairStyle: 'athletic', jerseyNumber: 49 },
    ]),
    keeper: Object.freeze([
      { skinIdx: 2, hairIdx: 1, beardStyle: 'stubble', hairStyle: 'short', jerseyNumber: 13 },
      { skinIdx: 4, hairIdx: 3, beardStyle: 'none', hairStyle: 'cropped', jerseyNumber: 2 },
    ]),
  }),
});

const FIELDER_SQUAD_TEMPLATES = Object.freeze([
  Object.freeze({ beardStyle: 'full', hairStyle: 'fade', hasSunglasses: false, jerseyNumber: 8 }),
  Object.freeze({ beardStyle: 'stubble', hairStyle: 'short', hasSunglasses: true, jerseyNumber: 23 }),
  Object.freeze({ beardStyle: 'none', hairStyle: 'cropped', hasSunglasses: false, jerseyNumber: 33 }),
  Object.freeze({ beardStyle: 'mustache', hairStyle: 'wavy', hasSunglasses: false, jerseyNumber: 45 }),
  Object.freeze({ beardStyle: 'goatee', hairStyle: 'athletic', hasSunglasses: true, jerseyNumber: 63 }),
  Object.freeze({ beardStyle: 'stubble', hairStyle: 'buzz', hasSunglasses: false, jerseyNumber: 77 }),
  Object.freeze({ beardStyle: 'full', hairStyle: 'short', hasSunglasses: false, jerseyNumber: 14 }),
  Object.freeze({ beardStyle: 'none', hairStyle: 'fade', hasSunglasses: true, jerseyNumber: 27 }),
  Object.freeze({ beardStyle: 'mustache', hairStyle: 'cropped', hasSunglasses: false, jerseyNumber: 54 }),
]);

const faceTextureCache = new Map();
const jerseyTextureCache = new Map();

function normalizeTeamId(teamId) {
  const key = String(teamId || 'ind').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(WCL_TEAM_SKIN_TONES, key) ? key : 'ind';
}

function normalizeIndex(index) {
  const n = Math.floor(Number(index));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/**
 * Deterministically returns an authentic international cricketer appearance profile.
 */
export function getTeamPlayerAppearance(teamId = 'ind', role = 'fielder', index = 0) {
  const safeTeam = normalizeTeamId(teamId);
  const safeRole = String(role || 'fielder').trim().toLowerCase();
  const safeIndex = normalizeIndex(index);

  const skins = WCL_TEAM_SKIN_TONES[safeTeam];
  const hairs = TEAM_HAIR_PALETTES[safeTeam];
  const eyes = TEAM_EYE_PALETTES[safeTeam];

  if (safeRole === 'umpire') {
    const umpireSkins = ['#D6A27E', '#C48B5E', '#DFB396', '#B37A50'];
    return {
      skinHex: umpireSkins[safeIndex % umpireSkins.length],
      hairHex: '#8C929C',
      beardStyle: 'mustache',
      hairStyle: 'classic',
      eyeColor: '#2E2A26',
      hasSunglasses: false,
      jerseyNumber: 0,
      capStyle: 'sunhat',
    };
  }

  if (safeRole === 'batter' || safeRole === 'bowler' || safeRole === 'keeper') {
    const roleList = TEAM_STAR_PROFILES[safeTeam][safeRole];
    const preset = roleList[safeIndex % roleList.length];
    return {
      skinHex: skins[preset.skinIdx % skins.length],
      hairHex: hairs[preset.hairIdx % hairs.length],
      beardStyle: preset.beardStyle,
      hairStyle: preset.hairStyle,
      eyeColor: eyes[safeIndex % eyes.length],
      hasSunglasses: false,
      jerseyNumber: preset.jerseyNumber,
      capStyle: safeRole === 'bowler' ? 'none' : 'helmet',
    };
  }

  // Default: 'fielder' (9 distinct squad appearances; 3 wear sporty sunglasses)
  const slot = safeIndex % FIELDER_SQUAD_TEMPLATES.length;
  const tpl = FIELDER_SQUAD_TEMPLATES[slot];
  return {
    skinHex: skins[slot % skins.length],
    hairHex: hairs[(slot + 1) % hairs.length],
    beardStyle: tpl.beardStyle,
    hairStyle: tpl.hairStyle,
    eyeColor: eyes[slot % eyes.length],
    hasSunglasses: tpl.hasSunglasses,
    jerseyNumber: tpl.jerseyNumber,
    capStyle: 'cap',
  };
}

function parseHexColor(hex, fallback = [198, 134, 66]) {
  if (typeof hex !== 'string') return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return fallback;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function shadeRgb(rgb, factor) {
  return [
    clampByte(rgb[0] * factor),
    clampByte(rgb[1] * factor),
    clampByte(rgb[2] * factor),
  ];
}

function rgbaStr(rgb, alpha = 1) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function createCanvas2D(width, height) {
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

function createFallbackDataTexture(primaryHex, accentHex) {
  const size = 4;
  const data = new Uint8Array(size * size * 4);
  const c1 = parseHexColor(primaryHex, [198, 134, 66]);
  const c2 = parseHexColor(accentHex, [26, 22, 20]);
  for (let i = 0; i < size * size; i += 1) {
    const rgb = i < size ? c2 : c1;
    const o = i * 4;
    data[o] = rgb[0];
    data[o + 1] = rgb[1];
    data[o + 2] = rgb[2];
    data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function finalizeCanvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function drawFacialHair(ctx, { beardStyle, hairRgb, hairDarkRgb }) {
  const style = String(beardStyle || 'none').toLowerCase();
  if (style === 'none') return;

  if (style === 'stubble') {
    ctx.fillStyle = rgbaStr(hairRgb, 0.24);
    ctx.beginPath();
    ctx.moveTo(80, 146);
    ctx.quadraticCurveTo(96, 174, 128, 198);
    ctx.quadraticCurveTo(160, 174, 176, 146);
    ctx.quadraticCurveTo(174, 188, 152, 206);
    ctx.quadraticCurveTo(128, 218, 104, 206);
    ctx.quadraticCurveTo(82, 188, 80, 146);
    ctx.closePath();
    ctx.fill();

    // Subtle upper-lip stubble
    ctx.fillStyle = rgbaStr(hairRgb, 0.22);
    ctx.beginPath();
    ctx.ellipse(128, 164, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine deterministic stubble stipple dots
    ctx.fillStyle = rgbaStr(hairDarkRgb, 0.32);
    for (let i = 0; i < 48; i += 1) {
      const t = (i / 47) * 2 - 1;
      const sx = 128 + t * 42;
      const sy = 176 + (1 - t * t) * 24 + ((i % 3) - 1) * 4;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    return;
  }

  if (style === 'mustache') {
    ctx.fillStyle = rgbaStr(hairRgb, 0.94);
    ctx.beginPath();
    ctx.moveTo(128, 160);
    ctx.quadraticCurveTo(114, 157, 102, 166);
    ctx.quadraticCurveTo(112, 169, 128, 165);
    ctx.quadraticCurveTo(144, 169, 154, 166);
    ctx.quadraticCurveTo(142, 157, 128, 160);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.55);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    return;
  }

  if (style === 'goatee') {
    // Mustache arch
    ctx.fillStyle = rgbaStr(hairRgb, 0.92);
    ctx.beginPath();
    ctx.moveTo(128, 160);
    ctx.quadraticCurveTo(113, 158, 106, 167);
    ctx.quadraticCurveTo(116, 168, 128, 165);
    ctx.quadraticCurveTo(140, 168, 150, 167);
    ctx.quadraticCurveTo(143, 158, 128, 160);
    ctx.closePath();
    ctx.fill();

    // Sculpted chin patch
    ctx.beginPath();
    ctx.moveTo(109, 174);
    ctx.quadraticCurveTo(128, 184, 147, 174);
    ctx.quadraticCurveTo(148, 200, 128, 207);
    ctx.quadraticCurveTo(108, 200, 109, 174);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // 'full' sculpted international cricketer beard
  const beardGrad = ctx.createLinearGradient(128, 146, 128, 224);
  beardGrad.addColorStop(0, rgbaStr(hairRgb, 0.92));
  beardGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.98));
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(74, 134);
  ctx.quadraticCurveTo(88, 156, 108, 164);
  ctx.quadraticCurveTo(128, 158, 148, 164);
  ctx.quadraticCurveTo(168, 156, 182, 134);
  ctx.quadraticCurveTo(184, 186, 162, 210);
  ctx.quadraticCurveTo(128, 226, 94, 210);
  ctx.quadraticCurveTo(72, 186, 74, 134);
  ctx.closePath();
  ctx.fill();

  // Subtle hair texture strokes
  ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.4);
  ctx.lineWidth = 1.2;
  for (let i = -5; i <= 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(128 + i * 7, 178);
    ctx.lineTo(128 + i * 6, 206);
    ctx.stroke();
  }
}

function drawSportySunglasses(ctx) {
  // Temple arms wrapping toward ears
  ctx.strokeStyle = '#181C22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 114);
  ctx.lineTo(84, 115);
  ctx.moveTo(172, 115);
  ctx.lineTo(192, 114);
  ctx.stroke();

  // Wrap-around frame silhouette
  ctx.fillStyle = '#14181F';
  ctx.beginPath();
  ctx.moveTo(80, 109);
  ctx.quadraticCurveTo(128, 104, 176, 109);
  ctx.quadraticCurveTo(178, 126, 160, 131);
  ctx.quadraticCurveTo(140, 132, 132, 120);
  ctx.lineTo(124, 120);
  ctx.quadraticCurveTo(116, 132, 96, 131);
  ctx.quadraticCurveTo(78, 126, 80, 109);
  ctx.closePath();
  ctx.fill();

  // Left & right tinted lenses with emerald/amber athletic mirror sheen
  const drawLens = (cx, isRight) => {
    const grad = ctx.createLinearGradient(cx - 18, 109, cx + 18, 129);
    grad.addColorStop(0, '#0D2A2E');
    grad.addColorStop(0.45, '#196B62');
    grad.addColorStop(0.75, '#C8862B');
    grad.addColorStop(1, '#1A2430');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, 119, 17, 9.5, isRight ? -0.06 : 0.06, 0, Math.PI * 2);
    ctx.fill();

    // Crisp diagonal specular highlight
    ctx.strokeStyle = 'rgba(255, 250, 232, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 11, 114);
    ctx.lineTo(cx - 3, 123);
    ctx.stroke();
  };

  drawLens(103, false);
  drawLens(153, true);
}

/**
 * Creates (and caches) a 256x256 procedural human face texture centered at u = 0.5.
 */
export function createHumanFaceTexture({
  skinHex = '#C68642',
  hairHex = '#1A1614',
  beardStyle = 'stubble',
  eyeColor = '#2B1E16',
  hasSunglasses = false,
  expression = 'focused',
} = {}) {
  const key = `${skinHex}|${hairHex}|${beardStyle}|${eyeColor}|${Boolean(hasSunglasses)}|${expression}`;
  if (faceTextureCache.has(key)) {
    return faceTextureCache.get(key);
  }

  const pair = createCanvas2D(256, 256);
  if (!pair) {
    const fallback = createFallbackDataTexture(skinHex, hairHex);
    faceTextureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  const skinRgb = parseHexColor(skinHex, [198, 134, 66]);
  const skinLightRgb = shadeRgb(skinRgb, 1.13);
  const skinMidShadowRgb = shadeRgb(skinRgb, 0.86);
  const skinDeepShadowRgb = shadeRgb(skinRgb, 0.72);
  const cheekWarmRgb = [
    clampByte(skinRgb[0] * 1.06 + 16),
    clampByte(skinRgb[1] * 0.88),
    clampByte(skinRgb[2] * 0.85),
  ];
  const hairRgb = parseHexColor(hairHex, [26, 22, 20]);
  const hairDarkRgb = shadeRgb(hairRgb, 0.7);
  const hairHighlightRgb = shadeRgb(hairRgb, 1.32);
  const eyeRgb = parseHexColor(eyeColor, [43, 30, 22]);

  // 1. Base warm radial skin tone centered on the face (u = 0.5, x = 128)
  ctx.fillStyle = rgbaStr(skinMidShadowRgb, 1);
  ctx.fillRect(0, 0, W, H);

  const skinGrad = ctx.createRadialGradient(128, 128, 14, 128, 136, 118);
  skinGrad.addColorStop(0, rgbaStr(skinLightRgb, 1));
  skinGrad.addColorStop(0.55, rgbaStr(skinRgb, 1));
  skinGrad.addColorStop(0.88, rgbaStr(skinMidShadowRgb, 1));
  skinGrad.addColorStop(1, rgbaStr(skinDeepShadowRgb, 1));
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle cheek warmth & brow/jaw contour shading
  const drawCheek = (cx) => {
    const cg = ctx.createRadialGradient(cx, 146, 3, cx, 146, 22);
    cg.addColorStop(0, rgbaStr(cheekWarmRgb, 0.34));
    cg.addColorStop(1, rgbaStr(cheekWarmRgb, 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 146, 22, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(96);
  drawCheek(160);

  // Subtle forehead highlight & jaw contour shadow
  const browHighlight = ctx.createRadialGradient(128, 86, 4, 128, 86, 34);
  browHighlight.addColorStop(0, rgbaStr(skinLightRgb, 0.35));
  browHighlight.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = browHighlight;
  ctx.fillRect(88, 60, 80, 44);

  const neckShadow = ctx.createLinearGradient(0, 204, 0, H);
  neckShadow.addColorStop(0, rgbaStr(skinDeepShadowRgb, 0));
  neckShadow.addColorStop(1, rgbaStr(skinDeepShadowRgb, 0.55));
  ctx.fillStyle = neckShadow;
  ctx.fillRect(0, 204, W, H - 204);

  // Subtle ear accents at sides of head
  ctx.fillStyle = rgbaStr(skinMidShadowRgb, 0.75);
  ctx.beginPath();
  ctx.ellipse(68, 132, 6, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(188, 132, 6, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Hair: back-of-head (u < 0.25 and u > 0.75), top hairline (y = 0..64), and sideburns
  ctx.fillStyle = rgbaStr(hairRgb, 1);
  // Back-of-head left & right panels
  ctx.fillRect(0, 0, 64, 186);
  ctx.fillRect(192, 0, 64, 186);

  // Tapered nape at bottom back of head
  const napeGrad = ctx.createLinearGradient(0, 178, 0, 214);
  napeGrad.addColorStop(0, rgbaStr(hairRgb, 1));
  napeGrad.addColorStop(1, rgbaStr(hairRgb, 0));
  ctx.fillStyle = napeGrad;
  ctx.fillRect(0, 178, 64, 36);
  ctx.fillRect(192, 178, 64, 36);

  // Top scalp + natural hairline across forehead
  ctx.fillStyle = rgbaStr(hairRgb, 1);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 74);
  ctx.quadraticCurveTo(196, 62, 182, 76);
  ctx.quadraticCurveTo(164, 54, 128, 58);
  ctx.quadraticCurveTo(92, 54, 74, 76);
  ctx.quadraticCurveTo(60, 62, 0, 74);
  ctx.closePath();
  ctx.fill();

  // Sideburns
  ctx.fillStyle = rgbaStr(hairRgb, 0.94);
  ctx.beginPath();
  ctx.moveTo(64, 66);
  ctx.lineTo(78, 72);
  ctx.lineTo(76, 138);
  ctx.lineTo(64, 132);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(192, 66);
  ctx.lineTo(178, 72);
  ctx.lineTo(180, 138);
  ctx.lineTo(192, 132);
  ctx.closePath();
  ctx.fill();

  // Hair strand sheen strokes
  ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.28);
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const hx = 14 + i * 18;
    ctx.beginPath();
    ctx.moveTo(hx, 8);
    ctx.quadraticCurveTo(hx + 4, 28, hx - 2, 48);
    ctx.stroke();
  }

  // 4. Expressive eyebrows (adjusted by expression)
  const expr = String(expression || 'focused').toLowerCase();
  const browTilt = expr === 'intense' ? 4 : expr === 'smile' ? -1.5 : 2;
  ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.95);
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';

  // Left brow
  ctx.beginPath();
  ctx.moveTo(89, 104 - browTilt * 0.4);
  ctx.quadraticCurveTo(104, 98, 118, 103 + browTilt);
  ctx.stroke();

  // Right brow
  ctx.beginPath();
  ctx.moveTo(167, 104 - browTilt * 0.4);
  ctx.quadraticCurveTo(152, 98, 138, 103 + browTilt);
  ctx.stroke();

  // 5. Crisp almond eyes (sclera, colored iris, dark pupil, bright specular catchlight)
  const drawEye = (cx) => {
    // Subtle upper eye socket shadow
    ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.3);
    ctx.beginPath();
    ctx.ellipse(cx, 116, 13.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // White sclera almond
    ctx.fillStyle = '#F7F5F0';
    ctx.beginPath();
    ctx.moveTo(cx - 12, 119);
    ctx.quadraticCurveTo(cx, 111, cx + 12, 119);
    ctx.quadraticCurveTo(cx, 126, cx - 12, 119);
    ctx.closePath();
    ctx.fill();

    // Colored iris
    ctx.fillStyle = rgbaStr(eyeRgb, 1);
    ctx.beginPath();
    ctx.arc(cx, 119, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#0D0B0A';
    ctx.beginPath();
    ctx.arc(cx, 119, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Bright specular catchlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 1.8, 117.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line
    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.92);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, 119);
    ctx.quadraticCurveTo(cx, 111, cx + 12, 119);
    ctx.stroke();
  };

  drawEye(103);
  drawEye(153);

  // 6. Shaded nose bridge, ridge highlight & nostrils
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.45);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(123, 116);
  ctx.lineTo(121, 148);
  ctx.moveTo(133, 116);
  ctx.lineTo(135, 148);
  ctx.stroke();

  ctx.strokeStyle = rgbaStr(skinLightRgb, 0.55);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(128, 117);
  ctx.lineTo(128, 147);
  ctx.stroke();

  // Nose tip & nostrils
  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.55);
  ctx.beginPath();
  ctx.ellipse(122.5, 151, 3.2, 1.8, 0.2, 0, Math.PI * 2);
  ctx.ellipse(133.5, 151, 3.2, 1.8, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // 7. Beard / facial hair (drawn under lips for clean mouth contrast)
  drawFacialHair(ctx, { beardStyle, hairRgb, hairDarkRgb });

  // 8. Natural lips & determined athletic expression
  const lipBaseRgb = [
    clampByte(skinRgb[0] * 0.78 + 26),
    clampByte(skinRgb[1] * 0.58 + 10),
    clampByte(skinRgb[2] * 0.58 + 10),
  ];
  const mouthLift = expr === 'smile' ? -3 : expr === 'intense' ? 1.5 : 0;

  ctx.fillStyle = rgbaStr(lipBaseRgb, 0.92);
  ctx.beginPath();
  ctx.moveTo(111, 174 + mouthLift);
  ctx.quadraticCurveTo(120, 169, 128, 171);
  ctx.quadraticCurveTo(136, 169, 145, 174 + mouthLift);
  ctx.quadraticCurveTo(128, 182 - mouthLift * 0.5, 111, 174 + mouthLift);
  ctx.closePath();
  ctx.fill();

  // Crisp mouth crease
  ctx.strokeStyle = rgbaStr(shadeRgb(lipBaseRgb, 0.62), 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(111, 174 + mouthLift);
  ctx.quadraticCurveTo(128, 175.5 - mouthLift * 0.4, 145, 174 + mouthLift);
  ctx.stroke();

  // 9. Optional wrap-around sporty cricket sunglasses
  if (hasSunglasses) {
    drawSportySunglasses(ctx);
  }

  const texture = finalizeCanvasTexture(canvas);
  faceTextureCache.set(key, texture);
  return texture;
}

function drawUmpireCoat(ctx, W, H) {
  // Tailored crisp white/ivory umpire coat base
  const coatGrad = ctx.createLinearGradient(0, 0, 0, H);
  coatGrad.addColorStop(0, '#F7F9FC');
  coatGrad.addColorStop(0.55, '#EEF2F7');
  coatGrad.addColorStop(1, '#DFE5EE');
  ctx.fillStyle = coatGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical tailored panel seams
  ctx.strokeStyle = 'rgba(130, 144, 166, 0.28)';
  ctx.lineWidth = 1.5;
  [54, 96, 160, 202].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, H);
    ctx.stroke();
  });

  // Back center seam at u = 0 / 1
  ctx.strokeStyle = 'rgba(110, 124, 146, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(1, H);
  ctx.moveTo(W - 1, 0);
  ctx.lineTo(W - 1, H);
  ctx.stroke();

  // Inner crisp shirt & dark tie at front V-opening (u = 0.5, x = 128)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(108, 0);
  ctx.lineTo(148, 0);
  ctx.lineTo(128, 88);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1E2A3A';
  ctx.beginPath();
  ctx.moveTo(123, 8);
  ctx.lineTo(133, 8);
  ctx.lineTo(135, 74);
  ctx.lineTo(128, 86);
  ctx.lineTo(121, 74);
  ctx.closePath();
  ctx.fill();

  // Dark tailored lapels framing the chest
  ctx.fillStyle = '#1E2633';
  // Left lapel
  ctx.beginPath();
  ctx.moveTo(106, 0);
  ctx.lineTo(92, 16);
  ctx.lineTo(102, 54);
  ctx.lineTo(128, 94);
  ctx.lineTo(111, 20);
  ctx.closePath();
  ctx.fill();

  // Right lapel
  ctx.beginPath();
  ctx.moveTo(150, 0);
  ctx.lineTo(164, 16);
  ctx.lineTo(154, 54);
  ctx.lineTo(128, 94);
  ctx.lineTo(145, 20);
  ctx.closePath();
  ctx.fill();

  // Center front placket & buttons
  ctx.strokeStyle = 'rgba(120, 132, 150, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(128, 94);
  ctx.lineTo(128, H);
  ctx.stroke();

  [114, 148, 182, 214].forEach((by) => {
    ctx.fillStyle = '#252F3E';
    ctx.beginPath();
    ctx.arc(128, by, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(126.8, by - 1, 1.1, 0, Math.PI * 2);
    ctx.fill();
  });

  // Tailored chest & hip pockets with dark trim
  const drawPocket = (x, y, pw, ph) => {
    ctx.fillStyle = '#E6ECF3';
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = '#263244';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + pw, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 134, 154, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, pw, ph);
  };
  drawPocket(146, 72, 24, 20);
  drawPocket(84, 166, 30, 28);
  drawPocket(142, 166, 30, 28);
}

/**
 * Creates (and caches) a 256x256 tailored international cricket jersey texture.
 * Front chest sits at u = 0.5 (x = 128); back squad number sits at u = 0.0 / 1.0.
 */
export function createCricketerJerseyTexture({
  primaryHex = '#1B5FD1',
  accentHex = '#F58220',
  number = 10,
  teamCode = 'IND',
  role = 'fielder',
} = {}) {
  const safeRole = String(role || 'fielder').trim().toLowerCase();
  const safeCode = String(teamCode || 'IND').trim().toUpperCase().slice(0, 4);
  const safeNum = Number.isFinite(Number(number)) ? Math.max(0, Math.floor(Number(number))) : 10;
  const key = `${primaryHex}|${accentHex}|${safeNum}|${safeCode}|${safeRole}`;

  if (jerseyTextureCache.has(key)) {
    return jerseyTextureCache.get(key);
  }

  const pair = createCanvas2D(256, 256);
  if (!pair) {
    const fallback = createFallbackDataTexture(
      safeRole === 'umpire' ? '#F4F6F8' : primaryHex,
      safeRole === 'umpire' ? '#1E2633' : accentHex,
    );
    jerseyTextureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = pair;
  const W = canvas.width;
  const H = canvas.height;

  if (safeRole === 'umpire') {
    drawUmpireCoat(ctx, W, H);
    const texture = finalizeCanvasTexture(canvas);
    jerseyTextureCache.set(key, texture);
    return texture;
  }

  const primaryRgb = parseHexColor(primaryHex, [27, 95, 209]);
  const primaryDarkRgb = shadeRgb(primaryRgb, 0.72);
  const primaryLightRgb = shadeRgb(primaryRgb, 1.15);
  const accentRgb = parseHexColor(accentHex, [245, 130, 32]);
  const accentDarkRgb = shadeRgb(accentRgb, 0.75);

  // 1. Base jersey fabric gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, rgbaStr(primaryLightRgb, 1));
  baseGrad.addColorStop(0.45, rgbaStr(primaryRgb, 1));
  baseGrad.addColorStop(1, rgbaStr(primaryDarkRgb, 1));
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle breathable athletic mesh diagonal pattern
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 0; y < H; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < W; x += 8) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // 2. Athletic diagonal shoulder & side accent panels
  ctx.fillStyle = rgbaStr(accentRgb, 0.94);
  // Left side panel
  ctx.beginPath();
  ctx.moveTo(56, 0);
  ctx.lineTo(82, 0);
  ctx.lineTo(74, H);
  ctx.lineTo(54, H);
  ctx.closePath();
  ctx.fill();

  // Right side panel
  ctx.beginPath();
  ctx.moveTo(174, 0);
  ctx.lineTo(200, 0);
  ctx.lineTo(202, H);
  ctx.lineTo(182, H);
  ctx.closePath();
  ctx.fill();

  // Diagonal chest speed chevron
  ctx.fillStyle = rgbaStr(accentRgb, 0.24);
  ctx.beginPath();
  ctx.moveTo(78, 138);
  ctx.lineTo(128, 162);
  ctx.lineTo(178, 138);
  ctx.lineTo(178, 158);
  ctx.lineTo(128, 182);
  ctx.lineTo(78, 158);
  ctx.closePath();
  ctx.fill();

  // 3. Front V-neck collar & buttoned placket at u = 0.5 (x = 128)
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.beginPath();
  ctx.moveTo(100, 0);
  ctx.lineTo(156, 0);
  ctx.lineTo(128, 48);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rgbaStr(primaryDarkRgb, 1);
  ctx.beginPath();
  ctx.moveTo(108, 0);
  ctx.lineTo(148, 0);
  ctx.lineTo(128, 36);
  ctx.closePath();
  ctx.fill();

  // Placket strip & buttons
  ctx.fillStyle = rgbaStr(accentDarkRgb, 0.95);
  ctx.fillRect(123, 38, 10, 42);
  [48, 60, 72].forEach((by) => {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(128, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // 4. Crisp left-chest team crest shield (u ≈ 0.58)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(145, 62);
  ctx.lineTo(161, 62);
  ctx.lineTo(161, 74);
  ctx.quadraticCurveTo(153, 83, 145, 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.beginPath();
  ctx.arc(153, 70, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // 5. Front chest bold team code banner (u = 0.5, x = 128)
  ctx.save();
  ctx.font = 'bold 26px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.92);
  ctx.strokeText(safeCode, 128, 114);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(safeCode, 128, 114);
  ctx.restore();

  // Accent underline bar beneath chest code
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.fillRect(96, 130, 64, 4);

  // 6. Back squad number centered cleanly on the u = 0.0 / 1.0 wrap seam
  const numText = String(safeNum);
  ctx.save();
  ctx.font = 'bold 72px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.95);

  // Draw at both x = 0 and x = W so RepeatWrapping forms one seamless centered back number
  ctx.strokeText(numText, 0, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(numText, 0, 128);

  ctx.strokeText(numText, W, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(numText, W, 128);

  // Upper back collar accent bar & small team code on seam
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.fillRect(0, 0, 26, 14);
  ctx.fillRect(W - 26, 0, 26, 14);
  ctx.restore();

  // Waist hem accent stripe
  ctx.fillStyle = rgbaStr(accentRgb, 0.9);
  ctx.fillRect(0, H - 8, W, 8);

  const texture = finalizeCanvasTexture(canvas);
  jerseyTextureCache.set(key, texture);
  return texture;
}

/**
 * Disposes and clears all cached human face and jersey textures.
 */
export function disposeHumanTextureCache() {
  for (const tex of faceTextureCache.values()) {
    if (tex && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
  faceTextureCache.clear();

  for (const tex of jerseyTextureCache.values()) {
    if (tex && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
  jerseyTextureCache.clear();
}
