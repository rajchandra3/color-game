import * as THREE from 'three';
import {
  fbm2D,
  heightFieldToNormalMap,
  scalarFieldToDataTexture,
} from './worldCricketGraphics.js';

/**
 * Procedural Human Face, Hair/Beard, and Tailored Cricket Jersey Texture Studio
 * for World Cricket League 3D (512x512 high-craft canvas resolution).
 *
 * UV Convention:
 * - Face textures are painted centered at u = 0.5 (logical x = 128, physical x = 256 on 512x512 canvas) so
 *   `new THREE.SphereGeometry(r, 20, 16, -Math.PI / 2)` maps the face directly
 *   onto local +Z forward.
 * - Jersey textures place the front chest at u = 0.5 (logical x = 128) and the back squad
 *   number across the u = 0.0 / 1.0 wrap seam (logical x = 0 and x = 256).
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
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function drawFacialHair(ctx, { beardStyle, hairRgb, hairDarkRgb }) {
  const style = String(beardStyle || 'none').toLowerCase();
  if (style === 'none') return;

  if (style === 'stubble') {
    // Soft jawline & chin shadow wash
    const stubGrad = ctx.createLinearGradient(128, 144, 128, 218);
    stubGrad.addColorStop(0, rgbaStr(hairRgb, 0.14));
    stubGrad.addColorStop(0.55, rgbaStr(hairRgb, 0.28));
    stubGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.34));
    ctx.fillStyle = stubGrad;
    ctx.beginPath();
    ctx.moveTo(78, 142);
    ctx.quadraticCurveTo(96, 172, 128, 196);
    ctx.quadraticCurveTo(160, 172, 178, 142);
    ctx.quadraticCurveTo(176, 188, 152, 208);
    ctx.quadraticCurveTo(128, 220, 104, 208);
    ctx.quadraticCurveTo(80, 188, 78, 142);
    ctx.closePath();
    ctx.fill();

    // Subtle upper-lip stubble
    ctx.fillStyle = rgbaStr(hairRgb, 0.24);
    ctx.beginPath();
    ctx.ellipse(128, 163.5, 16.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // High-res 512px fine deterministic stubble micro-follicles across jaw, chin & upper lip
    ctx.fillStyle = rgbaStr(hairDarkRgb, 0.36);
    for (let i = 0; i < 156; i += 1) {
      const t = ((i % 52) / 51) * 2 - 1;
      const band = Math.floor(i / 52);
      const sx = 128 + t * (44 - band * 4) + ((i * 7) % 3 - 1) * 0.8;
      const sy = 166 + band * 11 + (1 - t * t) * 20 + ((i * 11) % 5 - 2) * 1.4;
      ctx.fillRect(sx, sy, 0.9, 1.1);
    }
    // Fine upper-lip stubble dots
    for (let i = 0; i < 24; i += 1) {
      const t = (i / 23) * 2 - 1;
      const sx = 128 + t * 14.5;
      const sy = 162.5 + ((i % 3) - 1) * 1.3;
      ctx.fillRect(sx, sy, 0.8, 0.9);
    }
    return;
  }

  if (style === 'mustache') {
    const stacheGrad = ctx.createLinearGradient(128, 157, 128, 170);
    stacheGrad.addColorStop(0, rgbaStr(hairRgb, 0.95));
    stacheGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.98));
    ctx.fillStyle = stacheGrad;
    ctx.beginPath();
    ctx.moveTo(128, 159.5);
    ctx.quadraticCurveTo(114, 156.5, 101, 166.5);
    ctx.quadraticCurveTo(112, 169.5, 128, 165);
    ctx.quadraticCurveTo(144, 169.5, 155, 166.5);
    ctx.quadraticCurveTo(142, 156.5, 128, 159.5);
    ctx.closePath();
    ctx.fill();

    // Directional fine hair strokes
    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.58);
    ctx.lineWidth = 0.75;
    for (let i = -7; i <= 7; i += 1) {
      const bx = 128 + i * 3.1;
      ctx.beginPath();
      ctx.moveTo(bx, 160.5);
      ctx.lineTo(bx + (i < 0 ? -1.4 : 1.4), 166.5);
      ctx.stroke();
    }
    return;
  }

  if (style === 'goatee') {
    // Mustache arch
    ctx.fillStyle = rgbaStr(hairRgb, 0.94);
    ctx.beginPath();
    ctx.moveTo(128, 159.5);
    ctx.quadraticCurveTo(113, 157.5, 105, 167);
    ctx.quadraticCurveTo(116, 168.5, 128, 165);
    ctx.quadraticCurveTo(140, 168.5, 151, 167);
    ctx.quadraticCurveTo(143, 157.5, 128, 159.5);
    ctx.closePath();
    ctx.fill();

    // Sculpted chin patch with soul patch taper
    const chinGrad = ctx.createLinearGradient(128, 173, 128, 209);
    chinGrad.addColorStop(0, rgbaStr(hairRgb, 0.92));
    chinGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.98));
    ctx.fillStyle = chinGrad;
    ctx.beginPath();
    ctx.moveTo(108, 173);
    ctx.quadraticCurveTo(128, 183, 148, 173);
    ctx.quadraticCurveTo(149, 201, 128, 209);
    ctx.quadraticCurveTo(107, 201, 108, 173);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.45);
    ctx.lineWidth = 0.8;
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(128 + i * 4, 178);
      ctx.lineTo(128 + i * 3.4, 204);
      ctx.stroke();
    }
    return;
  }

  // 'full' sculpted international cricketer beard with faded cheek line & directional hair strands
  ctx.fillStyle = rgbaStr(hairRgb, 0.22);
  ctx.beginPath();
  ctx.moveTo(73, 130);
  ctx.quadraticCurveTo(90, 153, 110, 160);
  ctx.quadraticCurveTo(128, 155, 146, 160);
  ctx.quadraticCurveTo(166, 153, 183, 130);
  ctx.lineTo(181, 142);
  ctx.quadraticCurveTo(164, 162, 128, 166);
  ctx.quadraticCurveTo(92, 162, 75, 142);
  ctx.closePath();
  ctx.fill();

  const beardGrad = ctx.createLinearGradient(128, 144, 128, 224);
  beardGrad.addColorStop(0, rgbaStr(hairRgb, 0.93));
  beardGrad.addColorStop(0.65, rgbaStr(hairDarkRgb, 0.97));
  beardGrad.addColorStop(1, rgbaStr(hairDarkRgb, 1));
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(74, 134);
  ctx.quadraticCurveTo(88, 156, 108, 164);
  ctx.quadraticCurveTo(128, 158, 148, 164);
  ctx.quadraticCurveTo(168, 156, 182, 134);
  ctx.quadraticCurveTo(184, 186, 162, 211);
  ctx.quadraticCurveTo(128, 227, 94, 211);
  ctx.quadraticCurveTo(72, 186, 74, 134);
  ctx.closePath();
  ctx.fill();

  // Layered high-res directional beard hair strokes
  ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.48);
  ctx.lineWidth = 0.85;
  for (let i = -9; i <= 9; i += 1) {
    const bx = 128 + i * 4.4;
    const topY = 172 + Math.abs(i) * 1.4;
    const botY = 212 - Math.abs(i) * 1.1;
    ctx.beginPath();
    ctx.moveTo(bx, topY);
    ctx.lineTo(bx + i * 0.18, botY);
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
 * Creates (and caches) a 512x512 high-craft procedural human face texture centered at u = 0.5.
 * When `has3DSunglasses` is true, 2D painted sunglasses are skipped so 3D wrap-around frames
 * never double-render over painted lenses.
 */
export function createHumanFaceTexture({
  skinHex = '#C68642',
  hairHex = '#1A1614',
  beardStyle = 'stubble',
  eyeColor = '#2B1E16',
  hasSunglasses = false,
  has3DSunglasses = false,
  expression = 'focused',
} = {}) {
  const draw2DShades = Boolean(hasSunglasses) && !Boolean(has3DSunglasses);
  const key = `${skinHex}|${hairHex}|${beardStyle}|${eyeColor}|${draw2DShades}|${expression}`;
  if (faceTextureCache.has(key)) {
    return faceTextureCache.get(key);
  }

  const pair = createCanvas2D(512, 512);
  if (!pair) {
    const fallback = createFallbackDataTexture(skinHex, hairHex);
    faceTextureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = pair;
  // Scale 2x so 512x512 physical pixels rasterize crisp sub-pixel facial detail in 256x256 logical UV space
  if (typeof ctx.scale === 'function') {
    ctx.scale(2, 2);
  }
  const W = 256;
  const H = 256;

  const skinRgb = parseHexColor(skinHex, [198, 134, 66]);
  const skinLightRgb = shadeRgb(skinRgb, 1.14);
  const skinMidShadowRgb = shadeRgb(skinRgb, 0.85);
  const skinDeepShadowRgb = shadeRgb(skinRgb, 0.69);
  const cheekWarmRgb = [
    clampByte(skinRgb[0] * 1.07 + 18),
    clampByte(skinRgb[1] * 0.86),
    clampByte(skinRgb[2] * 0.83),
  ];
  const hairRgb = parseHexColor(hairHex, [26, 22, 20]);
  const hairDarkRgb = shadeRgb(hairRgb, 0.68);
  const hairHighlightRgb = shadeRgb(hairRgb, 1.34);
  const eyeRgb = parseHexColor(eyeColor, [43, 30, 22]);
  const eyeLightRgb = shadeRgb(eyeRgb, 1.42);
  const eyeDarkRgb = shadeRgb(eyeRgb, 0.52);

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

  // 2. Anatomical cheek warmth, cheekbone highlight, brow/jaw contour & subtle skin micro-pores
  const drawCheek = (cx) => {
    const cg = ctx.createRadialGradient(cx, 145, 3, cx, 145, 24);
    cg.addColorStop(0, rgbaStr(cheekWarmRgb, 0.36));
    cg.addColorStop(1, rgbaStr(cheekWarmRgb, 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 145, 24, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sunlit malar cheekbone highlight
    const hl = ctx.createRadialGradient(cx + (cx < 128 ? -4 : 4), 135, 1, cx + (cx < 128 ? -4 : 4), 135, 12);
    hl.addColorStop(0, rgbaStr(skinLightRgb, 0.32));
    hl.addColorStop(1, rgbaStr(skinLightRgb, 0));
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.arc(cx + (cx < 128 ? -4 : 4), 135, 12, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(96);
  drawCheek(160);

  // Subtle forehead highlight & temple/jaw contour shading
  const browHighlight = ctx.createRadialGradient(128, 86, 4, 128, 86, 36);
  browHighlight.addColorStop(0, rgbaStr(skinLightRgb, 0.38));
  browHighlight.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = browHighlight;
  ctx.fillRect(86, 58, 84, 46);

  // Subtle nasolabial contour creases & chin highlight
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.18);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(116, 151);
  ctx.quadraticCurveTo(108, 164, 107, 177);
  ctx.moveTo(140, 151);
  ctx.quadraticCurveTo(148, 164, 149, 177);
  ctx.stroke();

  const chinGlow = ctx.createRadialGradient(128, 193, 2, 128, 193, 14);
  chinGlow.addColorStop(0, rgbaStr(skinLightRgb, 0.28));
  chinGlow.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = chinGlow;
  ctx.beginPath();
  ctx.arc(128, 193, 14, 0, Math.PI * 2);
  ctx.fill();

  // Subtle deterministic skin micro-grain pores (breaks flat CGI look at 512px)
  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.09);
  for (let i = 0; i < 64; i += 1) {
    const px = 84 + ((i * 29) % 88);
    const py = 82 + ((i * 19) % 94);
    ctx.fillRect(px, py, 0.75, 0.75);
  }

  const neckShadow = ctx.createLinearGradient(0, 204, 0, H);
  neckShadow.addColorStop(0, rgbaStr(skinDeepShadowRgb, 0));
  neckShadow.addColorStop(1, rgbaStr(skinDeepShadowRgb, 0.58));
  ctx.fillStyle = neckShadow;
  ctx.fillRect(0, 204, W, H - 204);

  // Athletic jawline & sternocleidomastoid neck contour lines for crisp helmet/collar posture
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.24);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(86, 192);
  ctx.quadraticCurveTo(106, 212, 128, 216);
  ctx.quadraticCurveTo(150, 212, 170, 192);
  ctx.moveTo(106, 214);
  ctx.lineTo(114, 248);
  ctx.moveTo(150, 214);
  ctx.lineTo(142, 248);
  ctx.stroke();

  // Sculpted ear accents at sides of head
  ctx.fillStyle = rgbaStr(skinMidShadowRgb, 0.78);
  ctx.beginPath();
  ctx.ellipse(68, 132, 6, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(188, 132, 6, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.4);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(68.5, 133, 3, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(187.5, 133, 3, 8, 0, 0, Math.PI * 2);
  ctx.stroke();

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

  // Crisp multi-strand hair sheen strokes
  ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.3);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i += 1) {
    const hx = 10 + i * 11.5;
    ctx.beginPath();
    ctx.moveTo(hx, 6);
    ctx.quadraticCurveTo(hx + 3.5, 26, hx - 2, 50);
    ctx.stroke();
  }

  // 4. Sculpted expressive eyebrows with tapered shape & layered hair strokes
  const expr = String(expression || 'focused').toLowerCase();
  const browTilt = expr === 'intense' ? 4 : expr === 'smile' ? -1.5 : 2;
  const drawBrow = (isRight) => {
    const dir = isRight ? -1 : 1;
    const outerX = isRight ? 168 : 88;
    const midX = isRight ? 151 : 105;
    const innerX = isRight ? 137 : 119;
    const outerY = 104 - browTilt * 0.4;
    const midY = 97.5;
    const innerY = 102.5 + browTilt;

    // Soft brow bone shadow underneath
    ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.25);
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(outerX, outerY + 1.5);
    ctx.quadraticCurveTo(midX, midY + 1.8, innerX, innerY + 1.5);
    ctx.stroke();

    // Sculpted filled tapered brow body
    ctx.fillStyle = rgbaStr(hairDarkRgb, 0.92);
    ctx.beginPath();
    ctx.moveTo(outerX, outerY);
    ctx.quadraticCurveTo(midX, midY - 2.3, innerX, innerY - 2.2);
    ctx.lineTo(innerX, innerY + 2.2);
    ctx.quadraticCurveTo(midX, midY + 1.9, outerX, outerY + 0.9);
    ctx.closePath();
    ctx.fill();

    // Crisp individual brow hair strokes
    ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.38);
    ctx.lineWidth = 0.7;
    for (let s = 0; s < 8; s += 1) {
      const f = s / 7;
      const sx = outerX + (innerX - outerX) * f;
      const sy = outerY + (innerY - outerY) * f - Math.sin(f * Math.PI) * 3.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 1.4);
      ctx.lineTo(sx - dir * 2.2, sy - 1.5);
      ctx.stroke();
    }
  };
  drawBrow(false);
  drawBrow(true);

  // 5. Crisp 512px almond eyes (eyelid crease, shaded sclera, limbal-ring iris, pupil, dual catchlights)
  const drawEye = (cx, isRight) => {
    // Upper eye socket depth shadow
    ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.34);
    ctx.beginPath();
    ctx.ellipse(cx, 116, 14, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper eyelid crease (palpebral fold)
    ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.48);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(cx - 11.5, 114.5);
    ctx.quadraticCurveTo(cx, 108.5, cx + 11.5, 114.5);
    ctx.stroke();

    // White sclera almond with subtle top-lid shadow
    const scleraGrad = ctx.createLinearGradient(cx, 112, cx, 125);
    scleraGrad.addColorStop(0, '#D8D4CC');
    scleraGrad.addColorStop(0.35, '#F8F6F2');
    scleraGrad.addColorStop(1, '#EFECE5');
    ctx.fillStyle = scleraGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 12, 119);
    ctx.quadraticCurveTo(cx, 111, cx + 12, 119);
    ctx.quadraticCurveTo(cx, 126, cx - 12, 119);
    ctx.closePath();
    ctx.fill();

    // Subtle warm inner eye corner (caruncle)
    const innerCornerX = isRight ? cx - 10.2 : cx + 10.2;
    ctx.fillStyle = rgbaStr(cheekWarmRgb, 0.55);
    ctx.beginPath();
    ctx.arc(innerCornerX, 119, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Dark limbal ring + radial colored iris
    ctx.fillStyle = rgbaStr(eyeDarkRgb, 1);
    ctx.beginPath();
    ctx.arc(cx, 119, 5.4, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(cx, 119.8, 1.2, cx, 119, 4.7);
    irisGrad.addColorStop(0, rgbaStr(eyeLightRgb, 1));
    irisGrad.addColorStop(0.7, rgbaStr(eyeRgb, 1));
    irisGrad.addColorStop(1, rgbaStr(eyeDarkRgb, 1));
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, 119, 4.7, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#0A0908';
    ctx.beginPath();
    ctx.arc(cx, 119, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Primary & secondary bright specular catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 1.7, 117.3, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(cx + 1.6, 120.8, 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Crisp upper lash line + delicate lower lash rim
    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.96);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - 12.2, 119);
    ctx.quadraticCurveTo(cx, 110.8, cx + 12.2, 119);
    ctx.stroke();

    ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.52);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - 10.5, 119.8);
    ctx.quadraticCurveTo(cx, 125.6, cx + 10.5, 119.8);
    ctx.stroke();
  };

  drawEye(103, false);
  drawEye(153, true);

  // 6. Shaded nose bridge, sculpted tip highlight, nostrils & subtle philtrum
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.44);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(123, 116);
  ctx.lineTo(121, 148);
  ctx.moveTo(133, 116);
  ctx.lineTo(135, 148);
  ctx.stroke();

  ctx.strokeStyle = rgbaStr(skinLightRgb, 0.58);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(128, 117);
  ctx.lineTo(128, 146.5);
  ctx.stroke();

  // Nose tip specular highlight & nostrils
  const noseTipGrad = ctx.createRadialGradient(128, 147, 1, 128, 147, 5.5);
  noseTipGrad.addColorStop(0, rgbaStr(skinLightRgb, 0.5));
  noseTipGrad.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = noseTipGrad;
  ctx.beginPath();
  ctx.arc(128, 147, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.62);
  ctx.beginPath();
  ctx.ellipse(122.4, 151, 3.1, 1.7, 0.22, 0, Math.PI * 2);
  ctx.ellipse(133.6, 151, 3.1, 1.7, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Subtle philtrum depression between nose & upper lip
  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.2);
  ctx.beginPath();
  ctx.ellipse(128, 161, 2.4, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Beard / facial hair (drawn under lips for clean mouth contrast)
  drawFacialHair(ctx, { beardStyle, hairRgb, hairDarkRgb });

  // 8. Natural sculpted lips & determined athletic expression
  const lipBaseRgb = [
    clampByte(skinRgb[0] * 0.78 + 26),
    clampByte(skinRgb[1] * 0.58 + 10),
    clampByte(skinRgb[2] * 0.58 + 10),
  ];
  const lipUpperRgb = shadeRgb(lipBaseRgb, 0.88);
  const lipHighlightRgb = shadeRgb(lipBaseRgb, 1.24);
  const mouthLift = expr === 'smile' ? -3 : expr === 'intense' ? 1.5 : 0;

  // Lower lip fuller volume
  ctx.fillStyle = rgbaStr(lipBaseRgb, 0.94);
  ctx.beginPath();
  ctx.moveTo(111, 174 + mouthLift);
  ctx.quadraticCurveTo(128, 175.5 - mouthLift * 0.4, 145, 174 + mouthLift);
  ctx.quadraticCurveTo(128, 182.5 - mouthLift * 0.5, 111, 174 + mouthLift);
  ctx.closePath();
  ctx.fill();

  // Upper lip cupid's bow
  ctx.fillStyle = rgbaStr(lipUpperRgb, 0.94);
  ctx.beginPath();
  ctx.moveTo(111, 174 + mouthLift);
  ctx.quadraticCurveTo(120, 168.8, 128, 171.2);
  ctx.quadraticCurveTo(136, 168.8, 145, 174 + mouthLift);
  ctx.quadraticCurveTo(128, 175.5 - mouthLift * 0.4, 111, 174 + mouthLift);
  ctx.closePath();
  ctx.fill();

  // Subtle lower-lip center sheen
  ctx.fillStyle = rgbaStr(lipHighlightRgb, 0.4);
  ctx.beginPath();
  ctx.ellipse(128, 177.2 - mouthLift * 0.2, 6.5, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp mouth crease & under-lip shadow
  ctx.strokeStyle = rgbaStr(shadeRgb(lipBaseRgb, 0.58), 0.92);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(110.5, 174 + mouthLift);
  ctx.quadraticCurveTo(128, 175.5 - mouthLift * 0.4, 145.5, 174 + mouthLift);
  ctx.stroke();

  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.34);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(119, 183.5);
  ctx.quadraticCurveTo(128, 185.5, 137, 183.5);
  ctx.stroke();

  // 9. Optional wrap-around sporty cricket sunglasses (skipped when 3D frames render)
  if (draw2DShades) {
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
 * Creates (and caches) a 512x512 high-craft tailored international cricket jersey texture.
 * Front chest sits at u = 0.5 (logical x = 128); back squad number sits at u = 0.0 / 1.0.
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

  const pair = createCanvas2D(512, 512);
  if (!pair) {
    const fallback = createFallbackDataTexture(
      safeRole === 'umpire' ? '#F4F6F8' : primaryHex,
      safeRole === 'umpire' ? '#1E2633' : accentHex,
    );
    jerseyTextureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = pair;
  if (typeof ctx.scale === 'function') {
    ctx.scale(2, 2);
  }
  const W = 256;
  const H = 256;

  if (safeRole === 'umpire') {
    drawUmpireCoat(ctx, W, H);
    const texture = finalizeCanvasTexture(canvas);
    jerseyTextureCache.set(key, texture);
    return texture;
  }

  const primaryRgb = parseHexColor(primaryHex, [27, 95, 209]);
  const primaryDarkRgb = shadeRgb(primaryRgb, 0.7);
  const primaryLightRgb = shadeRgb(primaryRgb, 1.16);
  const accentRgb = parseHexColor(accentHex, [245, 130, 32]);
  const accentDarkRgb = shadeRgb(accentRgb, 0.72);
  const accentLightRgb = shadeRgb(accentRgb, 1.2);

  // 1. Base jersey fabric gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, rgbaStr(primaryLightRgb, 1));
  baseGrad.addColorStop(0.45, rgbaStr(primaryRgb, 1));
  baseGrad.addColorStop(1, rgbaStr(primaryDarkRgb, 1));
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Fine 512px breathable athletic micro-mesh knit weave
  ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
  for (let y = 0; y < H; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 3); x < W; x += 6) {
      ctx.fillRect(x, y, 1.4, 1.4);
    }
  }

  // 2. Athletic diagonal shoulder & side accent panels + stitched seam piping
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

  // Tailored double-stitched raglan shoulder & side-panel seams
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.55);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(83, 0);
  ctx.lineTo(75, H);
  ctx.moveTo(173, 0);
  ctx.lineTo(181, H);
  // Curved shoulder yoke seams
  ctx.moveTo(76, 16);
  ctx.quadraticCurveTo(100, 26, 106, 2);
  ctx.moveTo(180, 16);
  ctx.quadraticCurveTo(156, 26, 150, 2);
  ctx.stroke();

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

  // 3. Stitched Front V-neck collar ribbing & buttoned placket at u = 0.5 (x = 128)
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.beginPath();
  ctx.moveTo(99, 0);
  ctx.lineTo(157, 0);
  ctx.lineTo(128, 49);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rgbaStr(primaryDarkRgb, 1);
  ctx.beginPath();
  ctx.moveTo(108, 0);
  ctx.lineTo(148, 0);
  ctx.lineTo(128, 36);
  ctx.closePath();
  ctx.fill();

  // Fine collar rib top-stitch line
  ctx.strokeStyle = rgbaStr(accentLightRgb, 0.72);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(102, 1);
  ctx.lineTo(128, 45);
  ctx.lineTo(154, 1);
  ctx.stroke();

  // Placket strip, stitched border & 3 crisp buttons
  ctx.fillStyle = rgbaStr(accentDarkRgb, 0.96);
  ctx.fillRect(123, 38, 10, 42);
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.65);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(123, 38, 10, 42);
  [48, 60, 72].forEach((by) => {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(128, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
    ctx.beginPath();
    ctx.arc(128, by, 0.7, 0, Math.PI * 2);
    ctx.fill();
  });

  // 4. Crisp embroidered left-chest team crest shield (u ≈ 0.58)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(145, 62);
  ctx.lineTo(161, 62);
  ctx.lineTo(161, 74);
  ctx.quadraticCurveTo(153, 83, 145, 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.beginPath();
  ctx.arc(153, 70, 4.0, 0, Math.PI * 2);
  ctx.fill();

  // 4b. Refined right-chest Two Minute Break (TMB) heritage kit emblem (u ≈ 0.41)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(92, 63, 20, 12);
  ctx.strokeStyle = rgbaStr(accentLightRgb, 0.9);
  ctx.lineWidth = 1.0;
  ctx.strokeRect(92, 63, 20, 12);
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.fillRect(95, 66, 14, 2.2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(95, 70, 10, 2.2);

  // Subtle under-arm breathable mesh ventilation & V-taper athletic lat shading
  ctx.fillStyle = rgbaStr(primaryDarkRgb, 0.24);
  ctx.fillRect(58, 76, 14, 96);
  ctx.fillRect(184, 76, 14, 96);
  const chestGlow = ctx.createRadialGradient(128, 92, 8, 128, 96, 68);
  chestGlow.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  chestGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = chestGlow;
  ctx.fillRect(72, 42, 112, 116);

  // 5. Front chest bold team code banner (u = 0.5, x = 128)
  ctx.save();
  ctx.font = 'bold 26px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.94);
  ctx.strokeText(safeCode, 128, 114);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(safeCode, 128, 114);
  ctx.restore();

  // Accent underline bar beneath chest code
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.fillRect(96, 130, 64, 4);

  // 6. Crisp back squad number centered cleanly on the u = 0.0 / 1.0 wrap seam
  const numText = String(safeNum);
  ctx.save();
  ctx.font = 'bold 74px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.96);

  // Draw at both x = 0 and x = W so RepeatWrapping forms one seamless centered back number
  ctx.strokeText(numText, 0, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(numText, 0, 128);

  ctx.strokeText(numText, W, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(numText, W, 128);

  // Upper back collar accent bar & stitched yoke stripe on seam
  ctx.fillStyle = rgbaStr(accentRgb, 1);
  ctx.fillRect(0, 0, 28, 14);
  ctx.fillRect(W - 28, 0, 28, 14);
  ctx.fillStyle = rgbaStr(accentLightRgb, 0.65);
  ctx.fillRect(0, 14, 28, 2);
  ctx.fillRect(W - 28, 14, 28, 2);
  ctx.restore();

  // Double-stitched waist hem accent stripe
  ctx.fillStyle = rgbaStr(accentRgb, 0.92);
  ctx.fillRect(0, H - 8, W, 8);
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, H - 9.5);
  ctx.lineTo(W, H - 9.5);
  ctx.stroke();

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
  if (cachedHumanFacePbr) {
    cachedHumanFacePbr.normalMap?.dispose?.();
    cachedHumanFacePbr.roughnessMap?.dispose?.();
    cachedHumanFacePbr.aoMap?.dispose?.();
    cachedHumanFacePbr = null;
  }
}

let cachedHumanFacePbr = null;

/**
 * Shared procedural PBR maps for human cricketer heads (u = 0.5 front face):
 * - Subtle dermal micro-pore & hair-strand tangent-space normalMap
 * - T-zone athletic skin sheen (0.42) vs matte hair/beard (0.86) roughnessMap
 * - Eye-socket, nose-wing, under-lip & neck-under-chin cavity aoMap
 */
export function createHumanFacePbrMaps() {
  if (cachedHumanFacePbr) return cachedHumanFacePbr;
  const S = 128;
  const heights = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const ao = new Float32Array(S * S);

  for (let y = 0; y < S; y += 1) {
    const v = y / (S - 1);
    for (let x = 0; x < S; x += 1) {
      const u = x / (S - 1);
      const pore = fbm2D(u * 26, v * 26, { octaves: 3, seed: 7741, periodX: 26 });
      const isHairRegion = u < 0.25 || u > 0.75 || v < 0.25;
      const inTZone = Math.abs(u - 0.5) < 0.14 && v > 0.28 && v < 0.68;
      const leftEyeD = Math.hypot((u - 0.402) * 1.4, (v - 0.46) * 2.2);
      const rightEyeD = Math.hypot((u - 0.598) * 1.4, (v - 0.46) * 2.2);
      const eyeSocket = Math.min(leftEyeD, rightEyeD) < 0.085 ? 1 - Math.min(leftEyeD, rightEyeD) / 0.085 : 0;
      const noseWingD = Math.hypot((u - 0.5) * 2.2, (v - 0.58) * 2.2);
      const noseBridge = Math.abs(u - 0.5) < 0.032 && v > 0.45 && v < 0.58 ? 0.22 : 0;
      const neckShadow = v > 0.8 ? (v - 0.8) / 0.2 : 0;

      const idx = y * S + x;
      heights[idx] = isHairRegion
        ? 0.45 + pore * 0.42
        : Math.max(0.15, Math.min(1, 0.52 + (pore - 0.5) * 0.14 + noseBridge - eyeSocket * 0.26));
      rough[idx] = isHairRegion
        ? 0.86
        : inTZone
          ? 0.44 + (pore - 0.5) * 0.08
          : 0.58 + (pore - 0.5) * 0.1;
      ao[idx] = Math.max(
        0.54,
        Math.min(1, (1 - eyeSocket * 0.3) * (1 - neckShadow * 0.28) * (noseWingD < 0.09 ? 0.88 : 0.97))
      );
    }
  }

  const opts = {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    tileX: true,
    anisotropy: 4,
  };
  cachedHumanFacePbr = {
    normalMap: heightFieldToNormalMap(heights, S, S, { ...opts, strength: 1.45 }),
    roughnessMap: scalarFieldToDataTexture(rough, S, S, opts),
    aoMap: scalarFieldToDataTexture(ao, S, S, opts),
  };
  return cachedHumanFacePbr;
}
