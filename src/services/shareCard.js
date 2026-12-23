import { trackEvent } from './analytics.js';

export const SHARE_ORIGIN = 'https://games.rajchandra.me';
export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;
export const CHALLENGE_STORAGE_PREFIX = 'gh_challenge_';
export const MAX_PLAYER_NAME_LEN = 18;

const FONT_DISPLAY = '"Baloo 2", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_SANS = '"Nunito Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const INK = '#182B49';
const MUTED = '#64748B';
const PAPER = '#FFF9EC';
const PAPER_DEEP = '#F0EAD9';
const BORDER = '#E6E0D2';
const CONFETTI = ['#FFC943', '#72C9EC', '#A9DCC4', '#FF6B4A', '#A78BFA', '#34D399'];

/**
 * Share registry for every playable surface. `unit` is the short label rendered
 * under the big number; `lowerIsBetter` flips challenge comparisons (Reaction Tap).
 */
export const SHARE_GAMES = Object.freeze({
  'snake-zen': Object.freeze({ name: 'Snake Zen', path: '/games/snake-zen/', accent: '#16A34A', unit: 'points', motif: 'snake', lowerIsBetter: false }),
  2048: Object.freeze({ name: '2048 Chill', path: '/games/2048/', accent: '#D97706', unit: 'points', motif: 'tiles2048', lowerIsBetter: false }),
  'stack-tower-3d': Object.freeze({ name: 'Stack Tower 3D', path: '/games/stack-tower-3d/', accent: '#EA580C', unit: 'floors', motif: 'stack', lowerIsBetter: false }),
  'word-sprint': Object.freeze({ name: 'Word Sprint', path: '/games/word-sprint/', accent: '#2D6A4F', unit: 'points', motif: 'word', lowerIsBetter: false }),
  'color-tile': Object.freeze({ name: 'Color Tile', path: '/color-tile/', accent: '#E5484D', unit: 'points', motif: 'orbs', lowerIsBetter: false }),
  'color-tile-daily': Object.freeze({ name: 'Color Tile Daily 5', path: '/daily/', accent: '#2D6A4F', unit: 'points', motif: 'orbs', lowerIsBetter: false }),
  'color-tile-blitz': Object.freeze({ name: 'Color Tile Blitz 60s', path: '/blitz/', accent: '#B45309', unit: 'points', motif: 'orbs', lowerIsBetter: false }),
  'marble-tilt-3d': Object.freeze({ name: 'Marble Tilt 3D', path: '/games/marble-tilt-3d/', accent: '#B45309', unit: 'points', motif: 'marble', lowerIsBetter: false }),
  'cube-runner-3d': Object.freeze({ name: 'Prism Rush', path: '/games/cube-runner-3d/', accent: '#00E5FF', unit: 'points', motif: 'runner', lowerIsBetter: false }),
  'world-cricket-league': Object.freeze({ name: 'World Cricket League', path: '/games/world-cricket-league/', accent: '#15803D', unit: 'runs', motif: 'cricket', lowerIsBetter: false }),
  'block-fit': Object.freeze({ name: 'Block Fit', path: '/games/block-fit/', accent: '#4F46E5', unit: 'points', motif: 'blocks', lowerIsBetter: false }),
  'tile-match': Object.freeze({ name: 'Tile Match', path: '/games/tile-match/', accent: '#0284C7', unit: 'points', motif: 'cards', lowerIsBetter: false }),
  'memory-pulse': Object.freeze({ name: 'Memory Pulse', path: '/games/memory-pulse/', accent: '#7C3AED', unit: 'levels', motif: 'pads', lowerIsBetter: false }),
  'reaction-tap': Object.freeze({ name: 'Reaction Tap', path: '/games/reaction-tap/', accent: '#059669', unit: 'ms', motif: 'reflex', lowerIsBetter: true }),
});

export function getShareGame(gameId) {
  return SHARE_GAMES[gameId] || SHARE_GAMES['snake-zen'];
}

export function sanitizePlayerName(raw) {
  let candidate = raw;
  if (candidate && typeof candidate === 'object') {
    candidate =
      candidate.firstName ||
      candidate.givenName ||
      candidate.fullName ||
      candidate.displayName ||
      (typeof candidate.name === 'string'
        ? candidate.name
        : candidate.name?.firstName || candidate.name?.fullName || '');
  }
  if (typeof candidate !== 'string') return '';
  const first = candidate
    .trim()
    .split(/\s+/)[0]
    .replace(/[^\p{L}\p{N}'-]/gu, '');
  if (!first || first.toLowerCase() === 'object') return '';
  return first.slice(0, MAX_PLAYER_NAME_LEN);
}

export function formatShareNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}

/** Is `score` a better result than `target` for this game? */
export function beatsTarget(gameId, score, target, unit) {
  const s = Number(score);
  const t = Number(target);
  if (!Number.isFinite(s) || !Number.isFinite(t) || t <= 0) return false;
  const game = getShareGame(gameId);
  const isLowerBetter = Boolean(game.lowerIsBetter && (!unit || unit === game.unit));
  return isLowerBetter ? s > 0 && s < t : s > t;
}

export function buildChallengeUrl({ gameId, score, playerName = '' }) {
  const game = getShareGame(gameId);
  const params = new URLSearchParams();
  params.set('challenge', String(Math.max(0, Math.round(Number(score) || 0))));
  const name = sanitizePlayerName(playerName);
  if (name) params.set('from', name);
  params.set('ref', 'share_card');
  params.set('utm_source', 'share');
  params.set('utm_medium', 'score_card');
  params.set('utm_campaign', String(gameId).replace(/[^a-z0-9-]/gi, '') || 'game');
  return `${SHARE_ORIGIN}${game.path}?${params.toString()}`;
}

/** Read `?challenge=` / `?from=` and persist it per game for the session. */
export function captureChallengeFromUrl(gameId, win = typeof window !== 'undefined' ? window : null) {
  if (!win || !gameId) return null;
  try {
    const params = new URLSearchParams(win.location?.search || '');
    const raw = params.get('challenge');
    const target = Math.round(Number(raw));
    if (!raw || !Number.isFinite(target) || target <= 0 || target > 10_000_000) return null;
    const challenge = { gameId, target, from: sanitizePlayerName(params.get('from') || '') };
    win.sessionStorage?.setItem?.(`${CHALLENGE_STORAGE_PREFIX}${gameId}`, JSON.stringify(challenge));
    return challenge;
  } catch {
    return null;
  }
}

export function readActiveChallenge(gameId, win = typeof window !== 'undefined' ? window : null) {
  if (!win || !gameId) return null;
  try {
    const raw = win.sessionStorage?.getItem?.(`${CHALLENGE_STORAGE_PREFIX}${gameId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const target = Math.round(Number(parsed?.target));
    if (!Number.isFinite(target) || target <= 0) return null;
    return { gameId, target, from: sanitizePlayerName(parsed?.from || '') };
  } catch {
    return null;
  }
}

export function clearActiveChallenge(gameId, win = typeof window !== 'undefined' ? window : null) {
  try {
    win?.sessionStorage?.removeItem?.(`${CHALLENGE_STORAGE_PREFIX}${gameId}`);
  } catch {
    // ignore storage failures
  }
}

/**
 * Normalize everything the card and share text need. Pages pass their own
 * game-specific `headline` / `highlight` (the "aha" line) and up to 3 stats.
 */
export function buildShareMoment({
  gameId,
  score,
  unit,
  isNewBest = false,
  headline = '',
  highlight = '',
  stats = [],
  playerName = '',
  challenge = undefined,
  win = typeof window !== 'undefined' ? window : null,
} = {}) {
  const game = getShareGame(gameId);
  const unitText = unit || game.unit;
  const isLowerBetter = Boolean(game.lowerIsBetter && unitText === game.unit);
  const activeChallenge = challenge === undefined ? readActiveChallenge(gameId, win) : challenge;
  const beatChallenge = Boolean(activeChallenge && beatsTarget(gameId, score, activeChallenge.target, unitText));
  const scoreText = formatShareNumber(score);
  const name = sanitizePlayerName(playerName);

  let resolvedHeadline = headline;
  if (!resolvedHeadline) {
    if (beatChallenge) resolvedHeadline = activeChallenge.from ? `Beat ${activeChallenge.from}` : 'Challenge beaten';
    else if (isNewBest) resolvedHeadline = 'New personal best';
    else resolvedHeadline = 'Solid run';
  }

  let ribbon = '';
  if (beatChallenge) {
    ribbon = activeChallenge.from
      ? `Beat ${activeChallenge.from}'s ${formatShareNumber(activeChallenge.target)}`
      : `Beat the ${formatShareNumber(activeChallenge.target)} challenge`;
  } else if (isNewBest) {
    ribbon = 'New personal best';
  }

  const cleanStats = (Array.isArray(stats) ? stats : [])
    .filter((s) => s && s.label && s.value !== undefined && s.value !== null && s.value !== '')
    .slice(0, 3)
    .map((s) => ({ label: String(s.label).slice(0, 18), value: String(s.value).slice(0, 14) }));

  const url = buildChallengeUrl({ gameId, score, playerName: name });
  const challengeLine = isLowerBetter
    ? `Can you react faster than ${scoreText} ${unitText}?`
    : `Can you beat ${scoreText}?`;
  const text = `${resolvedHeadline} in ${game.name}: ${scoreText} ${unitText}. ${challengeLine} Play free, no sign-in: ${url}`;

  return {
    gameId,
    gameName: game.name,
    accent: game.accent,
    motif: game.motif,
    lowerIsBetter: isLowerBetter,
    score: Number(score) || 0,
    scoreText,
    unit: unitText,
    isNewBest: Boolean(isNewBest),
    headline: resolvedHeadline,
    highlight: String(highlight || ''),
    ribbon,
    beatChallenge,
    challenge: activeChallenge || null,
    stats: cleanStats,
    playerName: name,
    challengeLine,
    url,
    title: `${game.name} · ${scoreText} ${unitText} | Two Minute Break`,
    text,
  };
}

/* ------------------------------------------------------------------ */
/* Canvas rendering                                                    */
/* ------------------------------------------------------------------ */

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRound(ctx, x, y, w, h, r, color) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function hexToRgba(hex, alpha) {
  const clean = String(hex).replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (!Number.isFinite(n)) return `rgba(45, 106, 79, ${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function fitFont(ctx, text, maxWidth, startPx, minPx, family, weight = 500) {
  let size = startPx;
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

function drawConfetti(ctx, intensity) {
  const count = intensity === 'high' ? 70 : 34;
  for (let i = 0; i < count; i += 1) {
    const x = (i * 157) % SHARE_CARD_WIDTH;
    const y = 40 + ((i * 89) % 520);
    const size = 10 + (i % 4) * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((i * 37) % 180) * (Math.PI / 180));
    ctx.globalAlpha = 0.55 + (i % 3) * 0.15;
    ctx.fillStyle = CONFETTI[i % CONFETTI.length];
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Small per-game emblem drawn with plain shapes (no external assets). */
export function drawMotif(ctx, motif, cx, cy, size, accent) {
  const s = size;
  const x0 = cx - s / 2;
  const y0 = cy - s / 2;
  fillRound(ctx, x0, y0, s, s, s * 0.22, hexToRgba(accent, 0.12));
  ctx.save();
  switch (motif) {
    case 'snake': {
      const cell = s / 6;
      const pts = [[1, 4], [2, 4], [3, 4], [3, 3], [3, 2], [4, 2]];
      pts.forEach(([gx, gy], idx) => {
        ctx.globalAlpha = 0.5 + idx * 0.1;
        fillRound(ctx, x0 + gx * cell, y0 + gy * cell - cell / 2, cell * 0.9, cell * 0.9, cell * 0.25, accent);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#E5484D';
      ctx.beginPath();
      ctx.arc(x0 + s * 0.8, y0 + s * 0.25, cell * 0.38, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tiles2048': {
      const g = s * 0.08;
      const t = (s - g * 3) / 2;
      const colors = ['#FDE68A', '#F59E0B', '#FBBF24', '#EA580C'];
      const labels = ['2', '8', '64', '2048'];
      for (let i = 0; i < 4; i += 1) {
        const tx = x0 + g + (i % 2) * (t + g);
        const ty = y0 + g + Math.floor(i / 2) * (t + g);
        fillRound(ctx, tx, ty, t, t, t * 0.18, colors[i]);
        ctx.fillStyle = i === 3 ? '#FFFFFF' : INK;
        ctx.font = `600 ${i === 3 ? t * 0.3 : t * 0.42}px ${FONT_SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[i], tx + t / 2, ty + t / 2);
      }
      break;
    }
    case 'stack': {
      const colors = ['#2D6A4F', '#D97706', '#EA580C', '#F59E0B'];
      for (let i = 0; i < 4; i += 1) {
        const w = s * (0.72 - i * 0.06);
        fillRound(ctx, cx - w / 2 + (i === 3 ? s * 0.06 : 0), y0 + s * (0.7 - i * 0.15), w, s * 0.12, 6, colors[i]);
      }
      break;
    }
    case 'word': {
      const letters = ['W', 'I', 'N'];
      const t = s * 0.26;
      letters.forEach((l, i) => {
        const tx = x0 + s * 0.1 + i * (t + s * 0.04);
        fillRound(ctx, tx, cy - t / 2, t, t, 8, i === 1 ? '#D97706' : accent);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `600 ${t * 0.55}px ${FONT_SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l, tx + t / 2, cy + 2);
      });
      break;
    }
    case 'orbs': {
      ['#EF4444', '#22C55E', '#3B82F6'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x0 + s * (0.25 + i * 0.25), cy, s * 0.11, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'marble': {
      ctx.strokeStyle = '#8C5E3C';
      ctx.lineWidth = s * 0.06;
      ctx.beginPath();
      ctx.moveTo(x0 + s * 0.18, y0 + s * 0.4);
      ctx.lineTo(x0 + s * 0.62, y0 + s * 0.4);
      ctx.moveTo(x0 + s * 0.38, y0 + s * 0.66);
      ctx.lineTo(x0 + s * 0.82, y0 + s * 0.66);
      ctx.stroke();
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(x0 + s * 0.28, y0 + s * 0.24, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x0 + s * 0.74, y0 + s * 0.82, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'runner': {
      ctx.fillStyle = '#F3EFE6';
      ctx.beginPath();
      ctx.moveTo(x0 + s * 0.38, y0 + s * 0.12);
      ctx.lineTo(x0 + s * 0.62, y0 + s * 0.12);
      ctx.lineTo(x0 + s * 0.9, y0 + s * 0.9);
      ctx.lineTo(x0 + s * 0.1, y0 + s * 0.9);
      ctx.closePath();
      ctx.fill();
      fillRound(ctx, cx - s * 0.11, y0 + s * 0.6, s * 0.22, s * 0.22, 8, accent);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(x0 + s * 0.3, y0 + s * 0.32);
      ctx.lineTo(x0 + s * 0.36, y0 + s * 0.4);
      ctx.lineTo(x0 + s * 0.3, y0 + s * 0.48);
      ctx.lineTo(x0 + s * 0.24, y0 + s * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'cricket': {
      fillRound(ctx, cx - s * 0.12, y0 + s * 0.12, s * 0.24, s * 0.76, 8, '#E7D3B0');
      ctx.save();
      ctx.translate(cx + s * 0.06, cy + s * 0.06);
      ctx.rotate(-0.5);
      fillRound(ctx, -s * 0.05, -s * 0.32, s * 0.1, s * 0.5, 6, '#B45309');
      ctx.restore();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x0 + s * 0.3, y0 + s * 0.3, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'blocks': {
      const c = s / 5;
      const cells = [[1, 1, accent], [2, 1, accent], [1, 2, accent], [3, 2, '#0EA5E9'], [3, 3, '#0EA5E9'], [1, 3, '#10B981'], [2, 3, '#10B981']];
      cells.forEach(([gx, gy, col]) => fillRound(ctx, x0 + gx * c, y0 + gy * c, c * 0.88, c * 0.88, 6, col));
      break;
    }
    case 'cards': {
      const w = s * 0.3;
      const h = s * 0.42;
      fillRound(ctx, x0 + s * 0.14, cy - h / 2, w, h, 10, accent);
      fillRound(ctx, x0 + s * 0.56, cy - h / 2, w, h, 10, '#FFFFFF');
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      roundRectPath(ctx, x0 + s * 0.56, cy - h / 2, w, h, 10);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x0 + s * 0.56 + w / 2, cy, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pads': {
      const g = s * 0.08;
      const t = (s - g * 3) / 2;
      ['#10B981', '#EF4444', '#F59E0B', '#3B82F6'].forEach((col, i) => {
        ctx.globalAlpha = i === 0 || i === 3 ? 1 : 0.45;
        fillRound(ctx, x0 + g + (i % 2) * (t + g), y0 + g + Math.floor(i / 2) * (t + g), t, t, t * 0.24, col);
      });
      ctx.globalAlpha = 1;
      break;
    }
    case 'reflex':
    default: {
      ctx.strokeStyle = accent;
      ctx.lineWidth = s * 0.05;
      [0.36, 0.24].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, s * r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawBrandMark(ctx, x, y, size) {
  // Tactile Arcade Navy offset shadow + Arcade Yellow rounded squircle badge
  fillRound(ctx, x, y + 3, size, size, size * 0.28, INK);
  fillRound(ctx, x, y, size, size, size * 0.28, '#FFC943');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, x, y, size, size, size * 0.28);
  ctx.stroke();

  // Crisp D-pad
  ctx.strokeStyle = INK;
  ctx.lineWidth = size * 0.095;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.26, y + size * 0.52);
  ctx.lineTo(x + size * 0.46, y + size * 0.52);
  ctx.moveTo(x + size * 0.36, y + size * 0.42);
  ctx.lineTo(x + size * 0.36, y + size * 0.62);
  ctx.stroke();

  // Action buttons (White + Sky Blue with Arcade Navy rims)
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + size * 0.62, y + size * 0.45, size * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#72C9EC';
  ctx.beginPath();
  ctx.arc(x + size * 0.74, y + size * 0.57, size * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** Draw the celebratory 1080x1350 (4:5) card. Returns false when 2D canvas is unavailable. */
export function renderShareCard(canvas, moment) {
  if (!canvas || !moment) return false;
  let ctx = null;
  try {
    canvas.width = SHARE_CARD_WIDTH;
    canvas.height = SHARE_CARD_HEIGHT;
    ctx = canvas.getContext?.('2d') || null;
  } catch {
    ctx = null;
  }
  if (!ctx) return false;

  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  const accent = moment.accent || '#2D6A4F';
  const celebrate = moment.isNewBest || moment.beatChallenge;

  // Background
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.createLinearGradient === 'function') {
    const glow = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    glow.addColorStop(0, hexToRgba(accent, 0.22));
    glow.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H * 0.62);
  }
  drawConfetti(ctx, celebrate ? 'high' : 'low');

  // Brand row
  drawBrandMark(ctx, 72, 68, 64);
  ctx.fillStyle = INK;
  ctx.font = `700 34px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Two Minute Break', 156, 100);

  // Motif
  drawMotif(ctx, moment.motif, W - 72 - 80, 100, 160, accent);

  // Main card
  const cardX = 60;
  const cardY = 230;
  const cardW = W - 120;
  const cardH = 760;
  ctx.save();
  ctx.shadowColor = 'rgba(31, 36, 33, 0.12)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  fillRound(ctx, cardX, cardY, cardW, cardH, 44, '#FFFFFF');
  ctx.restore();
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 2;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.stroke();

  ctx.textAlign = 'center';
  let y = cardY + 80;

  // Game pill
  ctx.font = `600 30px ${FONT_SANS}`;
  const pillText = moment.gameName;
  const pillW = ctx.measureText(pillText).width + 64;
  fillRound(ctx, W / 2 - pillW / 2, y - 30, pillW, 60, 30, hexToRgba(accent, 0.12));
  ctx.fillStyle = accent;
  ctx.fillText(pillText, W / 2, y + 1);
  y += 92;

  // Ribbon (new best / beat challenge)
  if (moment.ribbon) {
    ctx.font = `600 28px ${FONT_SANS}`;
    const rw = ctx.measureText(moment.ribbon).width + 56;
    fillRound(ctx, W / 2 - rw / 2, y - 26, rw, 52, 26, accent);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(moment.ribbon, W / 2, y + 1);
    y += 74;
  } else {
    y += 18;
  }

  // Headline
  ctx.fillStyle = INK;
  fitFont(ctx, moment.headline, cardW - 120, 68, 40, FONT_DISPLAY, 500);
  ctx.fillText(moment.headline, W / 2, y + 10);
  y += 150;

  // Big score
  ctx.fillStyle = accent;
  fitFont(ctx, moment.scoreText, cardW - 140, 220, 96, FONT_MONO, 500);
  ctx.fillText(moment.scoreText, W / 2, y + 30);
  y += 140;
  ctx.fillStyle = MUTED;
  ctx.font = `500 34px ${FONT_SANS}`;
  ctx.fillText(moment.unit, W / 2, y);
  y += 62;

  // Aha highlight
  if (moment.highlight) {
    ctx.fillStyle = INK;
    fitFont(ctx, moment.highlight, cardW - 120, 34, 24, FONT_SANS, 500);
    ctx.fillText(moment.highlight, W / 2, y);
  }
  y += 56;

  // Stats chips
  if (moment.stats.length) {
    const gap = 20;
    const chipW = (cardW - 120 - gap * (moment.stats.length - 1)) / moment.stats.length;
    moment.stats.forEach((stat, idx) => {
      const cx = cardX + 60 + idx * (chipW + gap);
      fillRound(ctx, cx, y, chipW, 108, 22, PAPER_DEEP);
      ctx.fillStyle = INK;
      fitFont(ctx, stat.value, chipW - 24, 40, 24, FONT_MONO, 500);
      ctx.fillText(stat.value, cx + chipW / 2, y + 42);
      ctx.fillStyle = MUTED;
      fitFont(ctx, stat.label, chipW - 24, 24, 18, FONT_SANS, 500);
      ctx.fillText(stat.label, cx + chipW / 2, y + 80);
    });
  }

  // Challenge CTA panel
  const ctaY = cardY + cardH + 50;
  fillRound(ctx, 60, ctaY, W - 120, 250, 40, INK);
  ctx.fillStyle = '#FFFFFF';
  fitFont(ctx, moment.challengeLine, W - 200, 54, 34, FONT_DISPLAY, 500);
  ctx.fillText(moment.challengeLine, W / 2, ctaY + 82);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
  ctx.font = `500 30px ${FONT_SANS}`;
  ctx.fillText('Free in your browser · No sign-in · 1 tap', W / 2, ctaY + 140);
  ctx.fillStyle = '#FFC943';
  const shortUrl = `games.rajchandra.me${getShareGame(moment.gameId).path}`;
  fitFont(ctx, shortUrl, W - 200, 32, 22, FONT_MONO, 500);
  ctx.fillText(shortUrl, W / 2, ctaY + 196);

  return true;
}

export function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve) => {
    try {
      if (typeof canvas?.toBlob !== 'function') {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob || null), type, 0.92);
    } catch {
      resolve(null);
    }
  });
}

export async function generateShareCardBlob(moment, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.createElement) return null;
  try {
    if (doc.fonts?.ready) {
      await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
    }
  } catch {
    // fonts are optional
  }
  const canvas = doc.createElement('canvas');
  if (!renderShareCard(canvas, moment)) return null;
  return canvasToBlob(canvas);
}

export function buildShareFileName(moment) {
  const slug = String(moment?.gameId || 'game').replace(/[^a-z0-9-]/gi, '');
  return `two-minute-break-${slug}-${Math.round(Number(moment?.score) || 0)}.png`;
}

export function buildWhatsAppUrl(moment) {
  return `https://wa.me/?text=${encodeURIComponent(moment?.text || '')}`;
}

/**
 * Share waterfall: native file share (image + text) -> native text share ->
 * clipboard copy. Returns the method used or 'failed' / 'cancelled'.
 */
export async function shareMoment(moment, blob, nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!moment) return 'failed';
  const payload = { title: moment.title, text: moment.text, url: moment.url };
  try {
    if (blob && typeof File === 'function' && typeof nav?.share === 'function') {
      const file = new File([blob], buildShareFileName(moment), { type: 'image/png' });
      const filePayload = { files: [file], title: moment.title, text: moment.text };
      if (typeof nav.canShare !== 'function' || nav.canShare(filePayload)) {
        await nav.share(filePayload);
        return 'web_share_image';
      }
    }
    if (typeof nav?.share === 'function') {
      await nav.share(payload);
      return 'web_share_text';
    }
  } catch (err) {
    if (err?.name === 'AbortError') return 'cancelled';
  }
  return (await copyShareText(moment, nav)) ? 'clipboard' : 'failed';
}

export async function copyShareText(moment, nav = typeof navigator !== 'undefined' ? navigator : null) {
  try {
    if (typeof nav?.clipboard?.writeText !== 'function') return false;
    await nav.clipboard.writeText(moment?.text || '');
    return true;
  } catch {
    return false;
  }
}

export function downloadBlob(blob, fileName, doc = typeof document !== 'undefined' ? document : null) {
  if (!blob || !doc?.createElement || typeof URL?.createObjectURL !== 'function') return false;
  try {
    const href = URL.createObjectURL(blob);
    const a = doc.createElement('a');
    a.href = href;
    a.download = fileName;
    a.rel = 'noopener';
    doc.body?.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL?.(href), 4000);
    return true;
  } catch {
    return false;
  }
}

export function trackShareEvent(name, moment, extra = {}) {
  trackEvent(name, {
    game_id: moment?.gameId,
    score: moment?.score,
    is_new_best: Boolean(moment?.isNewBest),
    beat_challenge: Boolean(moment?.beatChallenge),
    ...extra,
  });
}
