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
  aus: Object.freeze(['#DAA17E', '#CF9470', '#DFAA88', '#C48A65', '#D69B78']),
  eng: Object.freeze(['#DBA382', '#CE9572', '#C28759', '#8D5524', '#DFAC8B']),
  rsa: Object.freeze(['#7A4A2A', '#D49C7B', '#9E663D', '#5F3822', '#C48858']),
  nzl: Object.freeze(['#D9A180', '#C68E64', '#D19974', '#B57D54', '#DFAA88']),
  pak: Object.freeze(['#C98E5B', '#B87B49', '#D49C6C', '#A66A3C', '#C28652']),
  win: Object.freeze(['#6B3E26', '#7F4D30', '#58311D', '#925B3A', '#734429']),
  srl: Object.freeze(['#9E6338', '#8C542D', '#B07446', '#7A4726', '#A56A3E']),
});

const TEAM_HAIR_PALETTES = Object.freeze({
  ind: Object.freeze(['#241D19', '#2C231E', '#1E1815', '#342922']),
  aus: Object.freeze(['#6A4D31', '#4E3824', '#8E6E46', '#3A2A1D']),
  eng: Object.freeze(['#583F29', '#34261C', '#7F603D', '#28201B']),
  rsa: Object.freeze(['#221C18', '#563F2A', '#2D241E', '#745638']),
  nzl: Object.freeze(['#4A3524', '#684C32', '#2E231B', '#7C5D3E']),
  pak: Object.freeze(['#221B17', '#2E251F', '#261E1A', '#382B22']),
  win: Object.freeze(['#1F1A17', '#28211C', '#1A1614', '#302720']),
  srl: Object.freeze(['#221C18', '#2C241F', '#1E1916', '#342921']),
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

function drawFacialHair(ctx, { beardStyle, hairRgb, hairDarkRgb, hairHighlightRgb = hairRgb }) {
  const style = String(beardStyle || 'none').toLowerCase();
  if (style === 'none') return;

  if (style === 'stubble') {
    // Soft organic jawline, lower cheek & chin stubble wash (calibrated to human face UV proportions)
    const stubGrad = ctx.createLinearGradient(128, 152, 128, 214);
    stubGrad.addColorStop(0, rgbaStr(hairRgb, 0.08));
    stubGrad.addColorStop(0.45, rgbaStr(hairRgb, 0.24));
    stubGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.34));
    ctx.fillStyle = stubGrad;
    ctx.beginPath();
    ctx.moveTo(84, 148);
    ctx.quadraticCurveTo(100, 174, 128, 194);
    ctx.quadraticCurveTo(156, 174, 172, 148);
    ctx.quadraticCurveTo(170, 190, 148, 206);
    ctx.quadraticCurveTo(128, 217, 108, 206);
    ctx.quadraticCurveTo(86, 190, 84, 148);
    ctx.closePath();
    ctx.fill();

    // Subtle upper-lip stubble contour
    ctx.fillStyle = rgbaStr(hairRgb, 0.22);
    ctx.beginPath();
    ctx.ellipse(128, 163.5, 13.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // High-res 512px fine deterministic stubble micro-follicles across jaw, chin & upper lip
    ctx.fillStyle = rgbaStr(hairDarkRgb, 0.34);
    for (let i = 0; i < 168; i += 1) {
      const t = ((i % 56) / 55) * 2 - 1;
      const band = Math.floor(i / 56);
      const sx = 128 + t * (39 - band * 3.5) + ((i * 7) % 3 - 1) * 0.7;
      const sy = 166 + band * 10.5 + (1 - t * t) * 19 + ((i * 11) % 5 - 2) * 1.25;
      ctx.fillRect(sx, sy, 0.85, 1.05);
    }
    for (let i = 0; i < 24; i += 1) {
      const t = (i / 23) * 2 - 1;
      const sx = 128 + t * 12.2;
      const sy = 162.8 + ((i % 3) - 1) * 1.1;
      ctx.fillRect(sx, sy, 0.75, 0.85);
    }
    return;
  }

  if (style === 'mustache') {
    const stacheGrad = ctx.createLinearGradient(128, 158, 128, 169);
    stacheGrad.addColorStop(0, rgbaStr(hairRgb, 0.92));
    stacheGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.96));
    ctx.fillStyle = stacheGrad;
    ctx.beginPath();
    ctx.moveTo(128, 160.2);
    ctx.quadraticCurveTo(117, 157.8, 108, 166.2);
    ctx.quadraticCurveTo(116, 168.4, 128, 164.8);
    ctx.quadraticCurveTo(140, 168.4, 148, 166.2);
    ctx.quadraticCurveTo(139, 157.8, 128, 160.2);
    ctx.closePath();
    ctx.fill();

    // Directional fine hair strokes
    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.56);
    ctx.lineWidth = 0.7;
    for (let i = -6; i <= 6; i += 1) {
      const bx = 128 + i * 2.6;
      ctx.beginPath();
      ctx.moveTo(bx, 161);
      ctx.lineTo(bx + (i < 0 ? -1.2 : 1.2), 166.4);
      ctx.stroke();
    }
    return;
  }

  if (style === 'goatee') {
    // Mustache arch
    ctx.fillStyle = rgbaStr(hairRgb, 0.9);
    ctx.beginPath();
    ctx.moveTo(128, 160.2);
    ctx.quadraticCurveTo(117, 158.4, 111, 166.5);
    ctx.quadraticCurveTo(118, 168.2, 128, 164.8);
    ctx.quadraticCurveTo(138, 168.2, 145, 166.5);
    ctx.quadraticCurveTo(139, 158.4, 128, 160.2);
    ctx.closePath();
    ctx.fill();

    // Sculpted chin patch with natural tapered soul patch
    const chinGrad = ctx.createLinearGradient(128, 174, 128, 206);
    chinGrad.addColorStop(0, rgbaStr(hairRgb, 0.88));
    chinGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.96));
    ctx.fillStyle = chinGrad;
    ctx.beginPath();
    ctx.moveTo(113, 175);
    ctx.quadraticCurveTo(128, 183, 143, 175);
    ctx.quadraticCurveTo(144, 198, 128, 206);
    ctx.quadraticCurveTo(112, 198, 113, 175);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.25);
    ctx.lineWidth = 0.7;
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(128 + i * 3.1, 179);
      ctx.lineTo(128 + i * 2.6, 202);
      ctx.stroke();
    }
    return;
  }

  // 'full' sculpted international cricketer beard with soft faded cheek line & layered hair texture
  ctx.fillStyle = rgbaStr(hairRgb, 0.2);
  ctx.beginPath();
  ctx.moveTo(79, 138);
  ctx.quadraticCurveTo(95, 156, 113, 162);
  ctx.quadraticCurveTo(128, 157.5, 143, 162);
  ctx.quadraticCurveTo(161, 156, 177, 138);
  ctx.lineTo(175, 148);
  ctx.quadraticCurveTo(160, 164, 128, 167);
  ctx.quadraticCurveTo(96, 164, 81, 148);
  ctx.closePath();
  ctx.fill();

  const beardGrad = ctx.createLinearGradient(128, 148, 128, 218);
  beardGrad.addColorStop(0, rgbaStr(hairRgb, 0.88));
  beardGrad.addColorStop(0.55, rgbaStr(hairDarkRgb, 0.94));
  beardGrad.addColorStop(1, rgbaStr(hairDarkRgb, 0.98));
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(81, 142);
  ctx.quadraticCurveTo(94, 159, 112, 165);
  ctx.quadraticCurveTo(128, 160, 144, 165);
  ctx.quadraticCurveTo(162, 159, 175, 142);
  ctx.quadraticCurveTo(176, 187, 156, 207);
  ctx.quadraticCurveTo(128, 220, 100, 207);
  ctx.quadraticCurveTo(80, 187, 81, 142);
  ctx.closePath();
  ctx.fill();

  // Layered directional beard hair strands + subtle rim sheen (breaks flat dark blob look)
  ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.45);
  ctx.lineWidth = 0.8;
  for (let i = -9; i <= 9; i += 1) {
    const bx = 128 + i * 3.8;
    const topY = 171 + Math.abs(i) * 1.25;
    const botY = 208 - Math.abs(i) * 1.05;
    ctx.beginPath();
    ctx.moveTo(bx, topY);
    ctx.lineTo(bx + i * 0.16, botY);
    ctx.stroke();
  }
  ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.18);
  ctx.lineWidth = 0.65;
  for (let i = -6; i <= 6; i += 2) {
    const bx = 128 + i * 4.2;
    ctx.beginPath();
    ctx.moveTo(bx, 176 + Math.abs(i));
    ctx.lineTo(bx + i * 0.14, 203 - Math.abs(i));
    ctx.stroke();
  }
}

function drawSportySunglasses(ctx) {
  // Temple arms wrapping naturally toward ears
  ctx.strokeStyle = '#181C22';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(68, 121);
  ctx.lineTo(95, 122);
  ctx.moveTo(161, 122);
  ctx.lineTo(188, 121);
  ctx.stroke();

  // Curved wrap-around frame calibrated to anatomical eye spacing (113.5 & 142.5)
  ctx.fillStyle = '#14181F';
  ctx.beginPath();
  ctx.moveTo(93, 115);
  ctx.quadraticCurveTo(128, 111, 163, 115);
  ctx.quadraticCurveTo(165, 130, 150, 134);
  ctx.quadraticCurveTo(136, 135, 131, 125);
  ctx.lineTo(125, 125);
  ctx.quadraticCurveTo(120, 135, 106, 134);
  ctx.quadraticCurveTo(91, 130, 93, 115);
  ctx.closePath();
  ctx.fill();

  // Left & right tinted lenses with emerald/amber athletic mirror sheen
  const drawLens = (cx, isRight) => {
    const grad = ctx.createLinearGradient(cx - 14, 115, cx + 14, 133);
    grad.addColorStop(0, '#0D2A2E');
    grad.addColorStop(0.45, '#196B62');
    grad.addColorStop(0.75, '#C8862B');
    grad.addColorStop(1, '#1A2430');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, 124, 13.2, 7.6, isRight ? -0.05 : 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 250, 232, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 8.5, 120);
    ctx.lineTo(cx - 2.5, 127.5);
    ctx.stroke();
  };

  drawLens(112.5, false);
  drawLens(143.5, true);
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
  // Restrained sunlit highlight (1.07x) + warm dermal mid-shadow prevents bleached porcelain blow-out under Day sunlight
  const skinLightRgb = shadeRgb(skinRgb, 1.07);
  const skinMidShadowRgb = [
    clampByte(skinRgb[0] * 0.87),
    clampByte(skinRgb[1] * 0.82),
    clampByte(skinRgb[2] * 0.78),
  ];
  const skinDeepShadowRgb = [
    clampByte(skinRgb[0] * 0.71),
    clampByte(skinRgb[1] * 0.65),
    clampByte(skinRgb[2] * 0.61),
  ];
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

  // 2. Anatomical cheek warmth, cheekbone highlight, temple/jaw planes & subtle skin micro-pores
  const drawCheek = (cx) => {
    const cg = ctx.createRadialGradient(cx, 146, 2.5, cx, 146, 19);
    cg.addColorStop(0, rgbaStr(cheekWarmRgb, 0.34));
    cg.addColorStop(1, rgbaStr(cheekWarmRgb, 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 146, 19, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit malar cheekbone highlight sitting naturally beneath outer eye corner
    const hlX = cx + (cx < 128 ? -2 : 2);
    const hl = ctx.createRadialGradient(hlX, 136, 1, hlX, 136, 10.5);
    hl.addColorStop(0, rgbaStr(skinLightRgb, 0.34));
    hl.addColorStop(1, rgbaStr(skinLightRgb, 0));
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.arc(hlX, 136, 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle hollow under cheekbone giving athletic masculine facial structure
    const hollowX = cx + (cx < 128 ? -8 : 8);
    const hollow = ctx.createRadialGradient(hollowX, 160, 1, hollowX, 160, 13);
    hollow.addColorStop(0, rgbaStr(skinDeepShadowRgb, 0.18));
    hollow.addColorStop(1, rgbaStr(skinDeepShadowRgb, 0));
    ctx.fillStyle = hollow;
    ctx.beginPath();
    ctx.arc(hollowX, 160, 13, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(104);
  drawCheek(152);

  // Subtle forehead warmth & brow-plane highlight
  const browHighlight = ctx.createRadialGradient(128, 92, 4, 128, 92, 32);
  browHighlight.addColorStop(0, rgbaStr(skinLightRgb, 0.36));
  browHighlight.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = browHighlight;
  ctx.fillRect(90, 66, 76, 42);

  // Subtle nasolabial contour creases & natural chin highlight
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.17);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(119, 152);
  ctx.quadraticCurveTo(113, 163, 112.5, 174);
  ctx.moveTo(137, 152);
  ctx.quadraticCurveTo(143, 163, 143.5, 174);
  ctx.stroke();

  const chinGlow = ctx.createRadialGradient(128, 191, 2, 128, 191, 12);
  chinGlow.addColorStop(0, rgbaStr(skinLightRgb, 0.28));
  chinGlow.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = chinGlow;
  ctx.beginPath();
  ctx.arc(128, 191, 12, 0, Math.PI * 2);
  ctx.fill();

  // Subtle deterministic skin micro-grain pores & natural warmth freckles (eliminates plastic doll skin)
  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.085);
  for (let i = 0; i < 84; i += 1) {
    const px = 88 + ((i * 29) % 80);
    const py = 86 + ((i * 19) % 92);
    ctx.fillRect(px, py, 0.7, 0.7);
  }

  const neckShadow = ctx.createLinearGradient(0, 200, 0, H);
  neckShadow.addColorStop(0, rgbaStr(skinDeepShadowRgb, 0));
  neckShadow.addColorStop(0.55, rgbaStr(skinDeepShadowRgb, 0.34));
  neckShadow.addColorStop(1, rgbaStr(skinDeepShadowRgb, 0.62));
  ctx.fillStyle = neckShadow;
  ctx.fillRect(0, 200, W, H - 200);

  // Athletic jawline & sternocleidomastoid neck contour lines for realistic jaw-to-neck transition
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.24);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(88, 188);
  ctx.quadraticCurveTo(106, 208, 128, 213);
  ctx.quadraticCurveTo(150, 208, 168, 188);
  ctx.moveTo(108, 211);
  ctx.lineTo(115, 248);
  ctx.moveTo(148, 211);
  ctx.lineTo(141, 248);
  ctx.stroke();

  // Sculpted ear accents at sides of head (~±87 deg)
  ctx.fillStyle = rgbaStr(skinMidShadowRgb, 0.78);
  ctx.beginPath();
  ctx.ellipse(66, 132, 5.8, 13.5, 0, 0, Math.PI * 2);
  ctx.ellipse(190, 132, 5.8, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.42);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(66.5, 133, 2.8, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(189.5, 133, 2.8, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Hair: back-of-head (u < 0.25 and u > 0.75), feathered top hairline, and tapered sideburns
  ctx.fillStyle = rgbaStr(hairRgb, 1);
  ctx.fillRect(0, 0, 62, 186);
  ctx.fillRect(194, 0, 62, 186);

  // Soft tapered fade along temples & nape
  const napeGrad = ctx.createLinearGradient(0, 176, 0, 214);
  napeGrad.addColorStop(0, rgbaStr(hairRgb, 0.96));
  napeGrad.addColorStop(1, rgbaStr(hairRgb, 0));
  ctx.fillStyle = napeGrad;
  ctx.fillRect(0, 176, 64, 38);
  ctx.fillRect(192, 176, 64, 38);

  // Top scalp + soft feathered hairline across forehead (natural athletic fade, not painted helmet edge)
  ctx.fillStyle = rgbaStr(hairRgb, 1);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 76);
  ctx.quadraticCurveTo(192, 66, 178, 80);
  ctx.quadraticCurveTo(160, 60, 128, 63);
  ctx.quadraticCurveTo(96, 60, 78, 80);
  ctx.quadraticCurveTo(64, 66, 0, 76);
  ctx.closePath();
  ctx.fill();

  // Soft hairline feather strokes so forehead transition reads like real hair roots
  ctx.strokeStyle = rgbaStr(hairRgb, 0.42);
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 24; i += 1) {
    const fx = 82 + (i / 23) * 92;
    const arch = Math.cos(((fx - 128) / 48) * Math.PI * 0.5);
    const baseY = 74 - arch * 12;
    ctx.beginPath();
    ctx.moveTo(fx, baseY - 2);
    ctx.lineTo(fx + ((i % 3) - 1) * 0.8, baseY + 3.2);
    ctx.stroke();
  }

  // Natural tapered sideburns
  ctx.fillStyle = rgbaStr(hairRgb, 0.86);
  ctx.beginPath();
  ctx.moveTo(64, 70);
  ctx.lineTo(79, 76);
  ctx.lineTo(77, 138);
  ctx.lineTo(66, 134);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(192, 70);
  ctx.lineTo(177, 76);
  ctx.lineTo(179, 138);
  ctx.lineTo(190, 134);
  ctx.closePath();
  ctx.fill();

  // Crisp multi-strand hair sheen strokes
  ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.3);
  ctx.lineWidth = 1.25;
  for (let i = 0; i < 26; i += 1) {
    const hx = 8 + i * 9.6;
    ctx.beginPath();
    ctx.moveTo(hx, 6);
    ctx.quadraticCurveTo(hx + 3.2, 26, hx - 1.8, 52);
    ctx.stroke();
  }

  // 4. Anatomically proportioned expressive eyebrows (calibrated over eyes at 113.5 / 142.5)
  const expr = String(expression || 'focused').toLowerCase();
  const browTilt = expr === 'intense' ? 3.2 : expr === 'smile' ? -1.4 : 1.6;
  const drawBrow = (isRight) => {
    const dir = isRight ? -1 : 1;
    const outerX = isRight ? 155.5 : 100.5;
    const midX = isRight ? 143.5 : 112.5;
    const innerX = isRight ? 133.5 : 122.5;
    const outerY = 113.5 - browTilt * 0.35;
    const midY = 109.2;
    const innerY = 112.5 + browTilt;

    // Soft brow bone shadow underneath
    ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.24);
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(outerX, outerY + 1.4);
    ctx.quadraticCurveTo(midX, midY + 1.6, innerX, innerY + 1.4);
    ctx.stroke();

    // Sculpted filled tapered brow body
    ctx.fillStyle = rgbaStr(hairDarkRgb, 0.88);
    ctx.beginPath();
    ctx.moveTo(outerX, outerY);
    ctx.quadraticCurveTo(midX, midY - 1.9, innerX, innerY - 1.8);
    ctx.lineTo(innerX, innerY + 1.8);
    ctx.quadraticCurveTo(midX, midY + 1.5, outerX, outerY + 0.8);
    ctx.closePath();
    ctx.fill();

    // Fine individual brow hair strokes
    ctx.strokeStyle = rgbaStr(hairHighlightRgb, 0.34);
    ctx.lineWidth = 0.65;
    for (let s = 0; s < 7; s += 1) {
      const f = s / 6;
      const sx = outerX + (innerX - outerX) * f;
      const sy = outerY + (innerY - outerY) * f - Math.sin(f * Math.PI) * 2.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 1.1);
      ctx.lineTo(sx - dir * 1.8, sy - 1.2);
      ctx.stroke();
    }
  };
  drawBrow(false);
  drawBrow(true);

  // 5. Realistic anatomically spaced human eyes (IPD ~±20 deg at cx=113.5 & 142.5, equator y=124)
  const drawEye = (cx, isRight) => {
    // Natural recessed eye socket shadow
    ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.3);
    ctx.beginPath();
    ctx.ellipse(cx, 122.5, 10.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid palpebral crease
    ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.46);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - 7.8, 121.2);
    ctx.quadraticCurveTo(cx, 117.2, cx + 7.8, 121.2);
    ctx.stroke();

    // Realistic warm shaded sclera (soft upper-lid cast shadow — never glowing chalk white)
    const scleraGrad = ctx.createLinearGradient(cx, 119.5, cx, 128.5);
    scleraGrad.addColorStop(0, '#C9C2B8');
    scleraGrad.addColorStop(0.38, '#F1EDE5');
    scleraGrad.addColorStop(1, '#E7E2D8');
    ctx.fillStyle = scleraGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 7.4, 124.2);
    ctx.quadraticCurveTo(cx, 119.2, cx + 7.4, 124.2);
    ctx.quadraticCurveTo(cx, 128.6, cx - 7.4, 124.2);
    ctx.closePath();
    ctx.fill();

    // Subtle warm inner eye corner (caruncle)
    const innerCornerX = isRight ? cx - 6.3 : cx + 6.3;
    ctx.fillStyle = rgbaStr(cheekWarmRgb, 0.58);
    ctx.beginPath();
    ctx.arc(innerCornerX, 124.2, 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Natural dark limbal ring + detailed colored iris
    ctx.fillStyle = rgbaStr(eyeDarkRgb, 0.96);
    ctx.beginPath();
    ctx.arc(cx, 124.0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(cx, 124.6, 0.8, cx, 124.0, 3.15);
    irisGrad.addColorStop(0, rgbaStr(eyeLightRgb, 1));
    irisGrad.addColorStop(0.7, rgbaStr(eyeRgb, 1));
    irisGrad.addColorStop(1, rgbaStr(eyeDarkRgb, 1));
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, 124.0, 3.15, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#0A0908';
    ctx.beginPath();
    ctx.arc(cx, 124.0, 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Crisp stadium sky specular catchlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(cx - 1.15, 122.9, 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(cx + 1.0, 125.1, 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line & subtle lower lid rim
    ctx.strokeStyle = rgbaStr(hairDarkRgb, 0.92);
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(cx - 7.6, 124.2);
    ctx.quadraticCurveTo(cx, 119.0, cx + 7.6, 124.2);
    ctx.stroke();

    ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.44);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(cx - 6.6, 124.8);
    ctx.quadraticCurveTo(cx, 128.4, cx + 6.6, 124.8);
    ctx.stroke();
  };

  drawEye(113.5, false);
  drawEye(142.5, true);

  // 6. Sculpted nose bridge, subtle alar shadow, sunlit tip & nostrils
  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.36);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(124.5, 122);
  ctx.lineTo(123, 148.5);
  ctx.moveTo(131.5, 122);
  ctx.lineTo(133, 148.5);
  ctx.stroke();

  ctx.strokeStyle = rgbaStr(skinLightRgb, 0.52);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(128, 123);
  ctx.lineTo(128, 147.5);
  ctx.stroke();

  const noseTipGrad = ctx.createRadialGradient(128, 148, 0.8, 128, 148, 4.6);
  noseTipGrad.addColorStop(0, rgbaStr(skinLightRgb, 0.48));
  noseTipGrad.addColorStop(1, rgbaStr(skinLightRgb, 0));
  ctx.fillStyle = noseTipGrad;
  ctx.beginPath();
  ctx.arc(128, 148, 4.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.56);
  ctx.beginPath();
  ctx.ellipse(123.6, 151.6, 2.5, 1.35, 0.22, 0, Math.PI * 2);
  ctx.ellipse(132.4, 151.6, 2.5, 1.35, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Subtle philtrum depression between nose & upper lip
  ctx.fillStyle = rgbaStr(skinDeepShadowRgb, 0.16);
  ctx.beginPath();
  ctx.ellipse(128, 160.5, 2.0, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Beard / facial hair (drawn under lips for natural mouth contrast)
  drawFacialHair(ctx, { beardStyle, hairRgb, hairDarkRgb, hairHighlightRgb });

  // 8. Natural athletic lips (proportioned width ±11.5px, subtle warm dermal tone)
  const lipBaseRgb = [
    clampByte(skinRgb[0] * 0.84 + 22),
    clampByte(skinRgb[1] * 0.66 + 10),
    clampByte(skinRgb[2] * 0.64 + 10),
  ];
  const lipUpperRgb = shadeRgb(lipBaseRgb, 0.89);
  const lipHighlightRgb = shadeRgb(lipBaseRgb, 1.2);
  const mouthLift = expr === 'smile' ? -2.4 : expr === 'intense' ? 1.2 : 0;

  ctx.fillStyle = rgbaStr(lipBaseRgb, 0.9);
  ctx.beginPath();
  ctx.moveTo(116.5, 171 + mouthLift);
  ctx.quadraticCurveTo(128, 172.2 - mouthLift * 0.35, 139.5, 171 + mouthLift);
  ctx.quadraticCurveTo(128, 177.5 - mouthLift * 0.4, 116.5, 171 + mouthLift);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rgbaStr(lipUpperRgb, 0.9);
  ctx.beginPath();
  ctx.moveTo(116.5, 171 + mouthLift);
  ctx.quadraticCurveTo(122.5, 167.2, 128, 169.1);
  ctx.quadraticCurveTo(133.5, 167.2, 139.5, 171 + mouthLift);
  ctx.quadraticCurveTo(128, 172.2 - mouthLift * 0.35, 116.5, 171 + mouthLift);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rgbaStr(lipHighlightRgb, 0.35);
  ctx.beginPath();
  ctx.ellipse(128, 173.8 - mouthLift * 0.15, 4.8, 1.25, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rgbaStr(shadeRgb(lipBaseRgb, 0.6), 0.88);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(116, 171 + mouthLift);
  ctx.quadraticCurveTo(128, 172.2 - mouthLift * 0.35, 140, 171 + mouthLift);
  ctx.stroke();

  ctx.strokeStyle = rgbaStr(skinDeepShadowRgb, 0.3);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(121, 179.2);
  ctx.quadraticCurveTo(128, 181, 135, 179.2);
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
  // Clean tailored ICC international white/ivory linen-wool umpire coat (subtle tonal tailoring, zero harsh black inkblots!)
  const coatGrad = ctx.createLinearGradient(0, 0, 0, H);
  coatGrad.addColorStop(0, '#F5F7FA');
  coatGrad.addColorStop(0.55, '#ECEFF4');
  coatGrad.addColorStop(1, '#DFE5EE');
  ctx.fillStyle = coatGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical tailored coat panel seams
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  [54, 96, 160, 202].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, H);
    ctx.stroke();
  });

  // Clean back center vent seam at u = 0 / 1
  ctx.strokeStyle = 'rgba(130, 144, 166, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(1, H);
  ctx.moveTo(W - 1, 0);
  ctx.lineTo(W - 1, H);
  ctx.stroke();

  // Crisp inner white shirt V-opening & restrained slim slate-navy collar tie strictly at upper chest
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(114, 0);
  ctx.lineTo(142, 0);
  ctx.lineTo(128, 56);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(125.5, 4);
  ctx.lineTo(130.5, 4);
  ctx.lineTo(131.5, 44);
  ctx.lineTo(128, 52);
  ctx.lineTo(124.5, 44);
  ctx.closePath();
  ctx.fill();

  // Self-colored crisp ivory tailored lapels outlined in refined silver-grey piping (authentic ICC coat!)
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.62)';
  ctx.lineWidth = 1.2;
  // Left tonal lapel
  ctx.beginPath();
  ctx.moveTo(113, 0);
  ctx.lineTo(103, 14);
  ctx.lineTo(110, 38);
  ctx.lineTo(128, 60);
  ctx.lineTo(116, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right tonal lapel
  ctx.beginPath();
  ctx.moveTo(143, 0);
  ctx.lineTo(153, 14);
  ctx.lineTo(146, 38);
  ctx.lineTo(128, 60);
  ctx.lineTo(140, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Refined center front placket & small pearl-slate buttons
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(128, 60);
  ctx.lineTo(128, H);
  ctx.stroke();

  [86, 122, 158].forEach((by) => {
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(128, by, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(127.3, by - 0.7, 0.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle tonal ivory chest & hip pockets with delicate silver-grey stitched trim (zero dark blocks!)
  const drawPocket = (x, y, pw, ph) => {
    ctx.fillStyle = '#E8EDF4';
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = 'rgba(130, 144, 166, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + pw, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(x, y, pw, ph);
  };
  drawPocket(145, 58, 20, 16);
  drawPocket(88, 142, 26, 22);
  drawPocket(142, 142, 26, 22);

  // Subtle tailored wool-blend drape folds across lower waist hem
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(76, 92);
  ctx.quadraticCurveTo(92, 108, 108, 114);
  ctx.moveTo(180, 92);
  ctx.quadraticCurveTo(164, 108, 148, 114);
  ctx.moveTo(116, 194);
  ctx.quadraticCurveTo(120, 222, 118, 250);
  ctx.moveTo(140, 194);
  ctx.quadraticCurveTo(136, 222, 138, 250);
  ctx.stroke();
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

  // Subtle under-arm breathable mesh ventilation, anatomical pec/back shading & realistic cloth drape creases
  ctx.fillStyle = rgbaStr(primaryDarkRgb, 0.24);
  ctx.fillRect(58, 76, 14, 96);
  ctx.fillRect(184, 76, 14, 96);

  // Subtle sunlit pectoral / chest fullness highlight & sternum valley contour
  const chestGlow = ctx.createRadialGradient(128, 92, 8, 128, 96, 68);
  chestGlow.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  chestGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = chestGlow;
  ctx.fillRect(72, 42, 112, 116);

  // Soft anatomical cloth tension creases radiating from underarm & tucked waist hem pleats
  ctx.strokeStyle = rgbaStr(primaryDarkRgb, 0.22);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  // Underarm chest tension folds
  ctx.moveTo(74, 86);
  ctx.quadraticCurveTo(92, 98, 108, 102);
  ctx.moveTo(182, 86);
  ctx.quadraticCurveTo(164, 98, 148, 102);
  // Subtle lower-rib / oblique fabric drape lines
  ctx.moveTo(80, 152);
  ctx.quadraticCurveTo(98, 166, 116, 172);
  ctx.moveTo(176, 152);
  ctx.quadraticCurveTo(158, 166, 140, 172);
  // Tucked jersey waist pleats around torso hem (front & back)
  for (let p = 0; p < 8; p += 1) {
    const px = 22 + p * 30;
    ctx.moveTo(px, 212);
    ctx.quadraticCurveTo(px + (p % 2 === 0 ? 3 : -3), 230, px, 246);
  }
  ctx.stroke();

  // Subtle sunlit cloth ridge counter-highlights beside primary folds
  ctx.strokeStyle = rgbaStr(primaryLightRgb, 0.16);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(76, 84);
  ctx.quadraticCurveTo(94, 96, 110, 100);
  ctx.moveTo(180, 84);
  ctx.quadraticCurveTo(162, 96, 146, 100);
  ctx.stroke();

  // Subtle upper-back shoulder-blade & spine contour shading near wrap seam (u = 0 / 1)
  const backSpineShadow = ctx.createLinearGradient(0, 32, 20, 32);
  backSpineShadow.addColorStop(0, rgbaStr(primaryDarkRgb, 0.24));
  backSpineShadow.addColorStop(1, rgbaStr(primaryDarkRgb, 0));
  ctx.fillStyle = backSpineShadow;
  ctx.fillRect(0, 34, 20, 160);
  const backSpineShadowR = ctx.createLinearGradient(W, 32, W - 20, 32);
  backSpineShadowR.addColorStop(0, rgbaStr(primaryDarkRgb, 0.24));
  backSpineShadowR.addColorStop(1, rgbaStr(primaryDarkRgb, 0));
  ctx.fillStyle = backSpineShadowR;
  ctx.fillRect(W - 20, 34, 20, 160);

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
      const isHairRegion = u < 0.245 || u > 0.755 || v < 0.25;
      const inTZone = Math.abs(u - 0.5) < 0.12 && v > 0.3 && v < 0.68;
      // Matched strictly to anatomically spaced human eyes (cx=113.5 & 142.5, y=124 -> u=0.443/0.557, v=0.484)
      const leftEyeD = Math.hypot((u - 0.443) * 1.8, (v - 0.484) * 2.5);
      const rightEyeD = Math.hypot((u - 0.557) * 1.8, (v - 0.484) * 2.5);
      const eyeSocket = Math.min(leftEyeD, rightEyeD) < 0.072 ? 1 - Math.min(leftEyeD, rightEyeD) / 0.072 : 0;
      const browRidge = Math.abs(u - 0.5) < 0.11 && v > 0.42 && v < 0.455 ? 0.14 : 0;
      const noseWingD = Math.hypot((u - 0.5) * 2.6, (v - 0.59) * 2.4);
      const noseBridge = Math.abs(u - 0.5) < 0.024 && v > 0.47 && v < 0.59 ? 0.24 : 0;
      const mouthCrease = Math.abs(u - 0.5) < 0.052 && Math.abs(v - 0.67) < 0.014 ? 0.14 : 0;
      const neckShadow = v > 0.79 ? (v - 0.79) / 0.21 : 0;

      const idx = y * S + x;
      heights[idx] = isHairRegion
        ? 0.45 + pore * 0.42
        : Math.max(
            0.15,
            Math.min(1, 0.52 + (pore - 0.5) * 0.13 + noseBridge + browRidge - eyeSocket * 0.26 - mouthCrease)
          );
      rough[idx] = isHairRegion
        ? 0.88
        : inTZone
          ? 0.42 + (pore - 0.5) * 0.07
          : 0.58 + (pore - 0.5) * 0.09;
      ao[idx] = Math.max(
        0.52,
        Math.min(
          1,
          (1 - eyeSocket * 0.32) * (1 - neckShadow * 0.3) * (1 - mouthCrease * 0.4) * (noseWingD < 0.08 ? 0.88 : 0.97)
        )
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
