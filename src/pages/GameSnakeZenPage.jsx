import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Leaf, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameCountdownOverlay,
  GameIntroOverlay,
  GamePauseOverlay,
  useGameResumeCountdown,
} from '../components/GameArcadeLifecycle.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
} from '../components/GameMechanicsOverlays.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  BONUS_FRUIT_TTL_TICKS,
  SNAKE_GRID_SIZE,
  SNAKE_MODES,
  applySnakePerk,
  bankSnakePot,
  computeSnakeBoardLayout,
  createSnakeState,
  getTickIntervalMs,
  queueDirection,
  reviveSnakeState,
  spendSnakeEnergy,
  stepSnake,
} from '../services/games/snakeZenEngine.js';
import {
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playEatFruitSound,
  playLossSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playTelegraphWarningSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const CANVAS_SIZE = 384;
const CELL_PX = CANVAS_SIZE / SNAKE_GRID_SIZE;
const BEST_SCORE_STORAGE_KEY = 'sb_snake_zen_best';

const DIRECTION_ANGLES = Object.freeze({
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
});

function nowMs() {
  return performance.now();
}

function readInitialBestScore() {
  let localBest = 0;
  try {
    localBest = Number(window.localStorage?.getItem(BEST_SCORE_STORAGE_KEY) || 0) || 0;
  } catch {
    localBest = 0;
  }
  let profileBest = 0;
  try {
    const profile = readStudyBreakProfile?.();
    const raw = profile?.bestScores?.['snake-zen'];
    profileBest = typeof raw === 'number' ? raw : Number(raw?.score || 0) || 0;
  } catch {
    profileBest = 0;
  }
  return Math.max(localBest, profileBest);
}

function persistBestScore(score) {
  try {
    window.localStorage?.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage failures
  }
}

function isDarkThemeActive() {
  try {
    if (document.documentElement?.dataset?.theme === 'dark') return true;
    if (document.documentElement?.classList?.contains('dark')) return true;
    return Boolean(document.body?.classList?.contains('dark'));
  } catch {
    return false;
  }
}

function lerpRgb(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * k);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * k);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
  return `rgb(${r}, ${g}, ${b})`;
}

function sampleBodyColor(u) {
  // Smooth emerald-jade gradient from neck (#34D399) -> mid (#10B981) -> tail (#047857)
  const NECK = [52, 211, 153];
  const MID = [16, 185, 129];
  const TAIL = [5, 135, 98];
  if (u <= 0.45) {
    return lerpRgb(NECK, MID, u / 0.45);
  }
  return lerpRgb(MID, TAIL, (u - 0.45) / 0.55);
}

function sampleBodyRadiusRatio(u, distFromTailCells) {
  // Subtle neck waist behind head, consistent sleek athletic body, graceful tapered tail tip
  if (u < 0.06) {
    return 0.345 + (u / 0.06) * 0.015;
  }
  const taperZoneCells = 2.2;
  if (distFromTailCells < taperZoneCells) {
    const tailT = 1 - Math.max(0, distFromTailCells / taperZoneCells);
    return 0.36 * (1 - 0.54 * Math.pow(tailT, 1.3));
  }
  return 0.36;
}

function shortestTorusStep(fromCell, toCell, cols, rows) {
  const rawDx = toCell.x - fromCell.x;
  const rawDy = toCell.y - fromCell.y;
  if (Math.abs(rawDx) + Math.abs(rawDy) === 1) {
    return { dx: rawDx, dy: rawDy };
  }
  if (rawDy === 0 && Math.abs(rawDx) === cols - 1) {
    return { dx: rawDx > 0 ? -1 : 1, dy: 0 };
  }
  if (rawDx === 0 && Math.abs(rawDy) === rows - 1) {
    return { dx: 0, dy: rawDy > 0 ? -1 : 1 };
  }
  return null;
}

/**
 * Unwraps the snake on the 2D board torus into a single continuous polyline (Head -> Tail)
 * with smooth rounded 90-degree corners, exact sub-tick head/tail motion, and periodic
 * tile shifts so Zen edge-wraps glide seamlessly without gaps or 2x2 corner bulges.
 */
export function buildInterpolatedSnakeGeometry(currSnake, prevSnake, direction, alpha, cols, rows) {
  if (!Array.isArray(currSnake) || currSnake.length === 0) {
    return { samples: [], shifts: [{ sx: 0, sy: 0 }], headAngle: 0 };
  }

  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  const unwrapped = [{ x: currSnake[0].x, y: currSnake[0].y }];

  for (let i = 1; i < currSnake.length; i += 1) {
    const step = shortestTorusStep(currSnake[i - 1], currSnake[i], cols, rows);
    const prevPt = unwrapped[unwrapped.length - 1];
    if (step) {
      unwrapped.push({ x: prevPt.x + step.dx, y: prevPt.y + step.dy });
    } else {
      unwrapped.push({ x: currSnake[i].x, y: currSnake[i].y });
    }
  }

  let headAngle = DIRECTION_ANGLES[direction] ?? 0;

  if (clampedAlpha < 1 && unwrapped.length >= 2 && Array.isArray(prevSnake) && prevSnake.length > 0) {
    const headMatchesNeck =
      prevSnake[0].x === currSnake[1].x && prevSnake[0].y === currSnake[1].y;
    if (headMatchesNeck) {
      const neck = unwrapped[1];
      const targetHead = unwrapped[0];
      const currHeadingAngle = Math.atan2(neck.y - targetHead.y, neck.x - targetHead.x) + Math.PI;
      // Smoothly blend head orientation across 90-degree corner turns during early sub-tick
      if (unwrapped.length >= 3) {
        const afterNeck = unwrapped[2];
        const prevHeadingAngle = Math.atan2(neck.y - afterNeck.y, neck.x - afterNeck.x);
        let deltaAngle = currHeadingAngle - prevHeadingAngle;
        while (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
        while (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;
        const turnBlend = Math.min(1, clampedAlpha / 0.42);
        headAngle = prevHeadingAngle + deltaAngle * turnBlend;
      } else {
        headAngle = DIRECTION_ANGLES[direction] ?? 0;
      }

      unwrapped[0] = {
        x: neck.x + (targetHead.x - neck.x) * clampedAlpha,
        y: neck.y + (targetHead.y - neck.y) * clampedAlpha,
      };
    }

    // Interpolate vacating tail smoothly when not growing on this tick
    if (prevSnake.length === currSnake.length) {
      const currTail = currSnake[currSnake.length - 1];
      const prevTail = prevSnake[prevSnake.length - 1];
      const tailStep = shortestTorusStep(currTail, prevTail, cols, rows);
      if (tailStep && (1 - clampedAlpha) > 0.001) {
        const lastUnwrapped = unwrapped[unwrapped.length - 1];
        unwrapped.push({
          x: lastUnwrapped.x + tailStep.dx * (1 - clampedAlpha),
          y: lastUnwrapped.y + tailStep.dy * (1 - clampedAlpha),
        });
      }
    }
  }

  // Filter near-zero duplicate vertices (e.g. alpha === 0 where head === neck)
  const cleanVertices = [unwrapped[0]];
  for (let i = 1; i < unwrapped.length; i += 1) {
    const prev = cleanVertices[cleanVertices.length - 1];
    const pt = unwrapped[i];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.002) {
      cleanVertices.push(pt);
    }
  }

  // Sample smooth polyline with rounded 90-degree quadratic Bezier bends
  const densePts = [];
  if (cleanVertices.length === 1) {
    densePts.push({ x: cleanVertices[0].x + 0.5, y: cleanVertices[0].y + 0.5 });
  } else {
    const pushUnique = (x, y) => {
      const last = densePts[densePts.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 0.002) {
        densePts.push({ x, y });
      }
    };

    pushUnique(cleanVertices[0].x + 0.5, cleanVertices[0].y + 0.5);

    for (let i = 1; i < cleanVertices.length - 1; i += 1) {
      const pPrev = cleanVertices[i - 1];
      const pCurr = cleanVertices[i];
      const pNext = cleanVertices[i + 1];

      const v1x = pCurr.x - pPrev.x;
      const v1y = pCurr.y - pPrev.y;
      const len1 = Math.hypot(v1x, v1y);
      const v2x = pNext.x - pCurr.x;
      const v2y = pNext.y - pCurr.y;
      const len2 = Math.hypot(v2x, v2y);

      const u1x = v1x / (len1 || 1);
      const u1y = v1y / (len1 || 1);
      const u2x = v2x / (len2 || 1);
      const u2y = v2y / (len2 || 1);
      const isTurn = Math.abs(u1x * u2y - u1y * u2x) > 0.15;

      if (isTurn && len1 > 0.02 && len2 > 0.02) {
        const r = Math.min(0.42, len1 * 0.48, len2 * 0.48);
        const entryX = pCurr.x - u1x * r + 0.5;
        const entryY = pCurr.y - u1y * r + 0.5;
        const ctrlX = pCurr.x + 0.5;
        const ctrlY = pCurr.y + 0.5;
        const exitX = pCurr.x + u2x * r + 0.5;
        const exitY = pCurr.y + u2y * r + 0.5;

        // Subdivide straight segment leading into the corner
        const last = densePts[densePts.length - 1];
        const straightDist = Math.hypot(entryX - last.x, entryY - last.y);
        const straightSteps = Math.max(1, Math.ceil(straightDist / 0.25));
        for (let s = 1; s <= straightSteps; s += 1) {
          const t = s / straightSteps;
          pushUnique(last.x + (entryX - last.x) * t, last.y + (entryY - last.y) * t);
        }

        // Sample smooth quadratic curve around the 90-degree bend
        const curveSteps = 5;
        for (let s = 1; s <= curveSteps; s += 1) {
          const t = s / curveSteps;
          const mt = 1 - t;
          const qx = mt * mt * entryX + 2 * mt * t * ctrlX + t * t * exitX;
          const qy = mt * mt * entryY + 2 * mt * t * ctrlY + t * t * exitY;
          pushUnique(qx, qy);
        }
      } else {
        const targetX = pCurr.x + 0.5;
        const targetY = pCurr.y + 0.5;
        const last = densePts[densePts.length - 1];
        const dist = Math.hypot(targetX - last.x, targetY - last.y);
        const steps = Math.max(1, Math.ceil(dist / 0.25));
        for (let s = 1; s <= steps; s += 1) {
          const t = s / steps;
          pushUnique(last.x + (targetX - last.x) * t, last.y + (targetY - last.y) * t);
        }
      }
    }

    const endPt = cleanVertices[cleanVertices.length - 1];
    const prevEndPt = cleanVertices[Math.max(0, cleanVertices.length - 2)];
    const tailDirX = endPt.x - prevEndPt.x;
    const tailDirY = endPt.y - prevEndPt.y;
    const tailDirLen = Math.hypot(tailDirX, tailDirY);
    const tailExt = tailDirLen > 0.001 ? 0.24 : 0;
    const endX = endPt.x + 0.5 + (tailDirLen > 0.001 ? (tailDirX / tailDirLen) * tailExt : 0);
    const endY = endPt.y + 0.5 + (tailDirLen > 0.001 ? (tailDirY / tailDirLen) * tailExt : 0);
    const last = densePts[densePts.length - 1];
    const endDist = Math.hypot(endX - last.x, endY - last.y);
    const endSteps = Math.max(1, Math.ceil(endDist / 0.22));
    for (let s = 1; s <= endSteps; s += 1) {
      const t = s / endSteps;
      pushUnique(last.x + (endX - last.x) * t, last.y + (endY - last.y) * t);
    }
  }

  // Arc-length parameterize samples from Head (u = 0) to Tail (u = 1)
  const cumLen = [0];
  let totalLen = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < densePts.length; i += 1) {
    const p = densePts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      totalLen += Math.hypot(p.x - densePts[i - 1].x, p.y - densePts[i - 1].y);
      cumLen.push(totalLen);
    }
  }

  const samples = densePts.map((p, idx) => {
    const u = totalLen > 0.0001 ? cumLen[idx] / totalLen : 0;
    const prev = densePts[Math.max(0, idx - 1)];
    const next = densePts[Math.min(densePts.length - 1, idx + 1)];
    const angle =
      next.x !== prev.x || next.y !== prev.y
        ? Math.atan2(next.y - prev.y, next.x - prev.x)
        : headAngle + Math.PI;
    return {
      x: p.x,
      y: p.y,
      u,
      arcCells: cumLen[idx],
      distFromTail: Math.max(0, totalLen - cumLen[idx]),
      angle,
    };
  });

  // Compute torus tile shifts whose bounding box overlaps [0, cols] x [0, rows]
  const pad = 0.75;
  const sxMin = Math.ceil((-pad - maxX) / cols);
  const sxMax = Math.floor((cols + pad - minX) / cols);
  const syMin = Math.ceil((-pad - maxY) / rows);
  const syMax = Math.floor((rows + pad - minY) / rows);
  const shifts = [];
  for (let sy = syMin; sy <= syMax; sy += 1) {
    for (let sx = sxMin; sx <= sxMax; sx += 1) {
      shifts.push({ sx: sx * cols, sy: sy * rows });
    }
  }
  if (shifts.length === 0) {
    shifts.push({ sx: 0, sy: 0 });
  }

  return { samples, shifts, headAngle };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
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

function traceSerpentHeadPath(ctx, s, ox, oy, scale = 1) {
  const lenF = s * 0.46 * scale;
  const lenB = s * 0.34 * scale;
  const cheekW = s * 0.385 * scale;
  const neckW = s * 0.345 * scale;
  const snoutW = s * 0.18 * scale;
  ctx.beginPath();
  ctx.moveTo(ox + lenF, oy);
  ctx.bezierCurveTo(
    ox + lenF,
    oy + snoutW,
    ox + s * 0.12 * scale,
    oy + cheekW,
    ox - s * 0.1 * scale,
    oy + cheekW * 0.96
  );
  ctx.bezierCurveTo(
    ox - lenB,
    oy + neckW,
    ox - lenB,
    oy - neckW,
    ox - s * 0.1 * scale,
    oy - cheekW * 0.96
  );
  ctx.bezierCurveTo(
    ox + s * 0.12 * scale,
    oy - cheekW,
    ox + lenF,
    oy - snoutW,
    ox + lenF,
    oy
  );
  ctx.closePath();
}

function drawSculptedHeadBase(ctx, hx, hy, angle, cellPx, mode, shadowOffsetY, contourPad) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  if (mode === 'shadow') {
    // Rotate shadow offset back into world +Y direction
    const sx = Math.sin(angle) * shadowOffsetY;
    const sy = Math.cos(angle) * shadowOffsetY;
    traceSerpentHeadPath(ctx, cellPx, sx, sy, 1 + contourPad / cellPx);
    ctx.fill();
  } else {
    ctx.fillStyle = '#053B2C';
    traceSerpentHeadPath(ctx, cellPx, 0, 0, 1 + (contourPad * 1.15) / cellPx);
    ctx.fill();
  }
  ctx.restore();
}

function drawSculptedHead(ctx, hx, hy, angle, cellPx, nowTs, nearFood) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);

  const s = cellPx;
  const flickWave = Math.sin((nowTs || 0) * 0.0085);
  const showTongue = nearFood ? flickWave > 0.1 : flickWave > 0.78;

  // Crisp forked coral tongue flicking forward when sensing fruit or periodically
  if (showTongue) {
    const ext = s * (nearFood ? 0.2 : 0.15);
    const tipX = s * 0.44 + ext;
    const forkX = tipX + s * 0.085;
    const forkY = s * 0.055;
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = Math.max(1.2, s * 0.055);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.36, 0);
    ctx.lineTo(tipX, 0);
    ctx.moveTo(tipX, 0);
    ctx.lineTo(forkX, -forkY);
    ctx.moveTo(tipX, 0);
    ctx.lineTo(forkX, forkY);
    ctx.stroke();
  }

  // Seamless emerald head fill (neck base matches sampleBodyColor(0) = #34D399 so zero collar seam!)
  const headGrad = ctx.createLinearGradient(s * 0.46, 0, -s * 0.34, 0);
  headGrad.addColorStop(0, '#4ADE80');
  headGrad.addColorStop(0.45, '#34D399');
  headGrad.addColorStop(1, '#34D399');
  ctx.fillStyle = headGrad;
  traceSerpentHeadPath(ctx, s, 0, 0, 1);
  ctx.fill();

  // Subtle crown specular sheen
  ctx.fillStyle = 'rgba(236, 253, 245, 0.22)';
  ctx.beginPath();
  ctx.ellipse(s * 0.1, -s * 0.04, s * 0.2, s * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sleek directional obsidian eyes with subtle mint iris & crisp catchlight
  for (const sign of [-1, 1]) {
    const ex = s * 0.11;
    const ey = sign * s * 0.215;

    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.ellipse(ex, ey, s * 0.088, s * 0.068, sign * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#051510';
    ctx.beginPath();
    ctx.ellipse(ex + s * 0.012, ey, s * 0.07, s * 0.054, sign * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + s * 0.032, ey - s * 0.015, Math.max(0.9, s * 0.022), 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny snout nostrils
  ctx.fillStyle = 'rgba(5, 59, 44, 0.55)';
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 0.34, sign * s * 0.068, Math.max(0.75, s * 0.018), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function buildSnakeShareMoment(gameState, { isNewBest = false } = {}) {
  const length = gameState?.snake?.length || 0;
  const apples = gameState?.applesEaten || 0;
  const bonus = gameState?.bonusEaten || 0;
  const modeLabel = gameState?.mode === 'classic' ? 'Classic' : 'Zen';
  const won = gameState?.status === 'won';
  const cols = gameState?.gridCols || gameState?.gridSize || SNAKE_GRID_SIZE;
  const rows = gameState?.gridRows || gameState?.gridSize || SNAKE_GRID_SIZE;
  const gridLabel = `${cols}x${rows}`;
  const totalCells = cols * rows;

  let headline;
  if (won) {
    headline = `Cleared the ${gridLabel} board`;
  } else if (length >= 40) {
    headline = `Length ${length} serpent`;
  } else if (length >= 20) {
    headline = `Length ${length} snake`;
  } else if (isNewBest) {
    headline = 'New Snake Zen best';
  } else {
    headline = `Length ${length} run`;
  }

  let highlight;
  if (won) {
    highlight = `Filled all ${totalCells} cells in ${modeLabel} mode`;
  } else if (bonus >= 3) {
    highlight = `Snagged ${bonus} golden fruit across ${apples} apples`;
  } else if (bonus >= 1) {
    highlight = `Grew to length ${length} with ${bonus} golden ${bonus === 1 ? 'apple' : 'apples'}`;
  } else if (apples > 0) {
    highlight = `Ate ${apples} ${apples === 1 ? 'apple' : 'apples'} in ${modeLabel} mode`;
  } else {
    highlight = `Quick ${modeLabel} warm-up on the ${gridLabel} grid`;
  }

  const stats = [
    { label: 'Length', value: length },
    { label: 'Apples', value: apples },
    bonus > 0 ? { label: 'Golden', value: bonus } : { label: 'Mode', value: modeLabel },
  ];

  return { headline, highlight, stats };
}

export function GameSnakeZenPage({ initialMode = 'zen', initialState = null }) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const { isFullscreen, enterFullscreen, exitFullscreen } = useGameFullscreen(false);

  const hasCustomInitialStateRef = useRef(Boolean(initialState));
  const [gameState, setGameState] = useState(() =>
    initialState || createSnakeState(initialMode === 'classic' ? 'classic' : 'zen')
  );
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');

  const canvasRef = useRef(null);
  const stageContainerRef = useRef(null);
  const canvasMetricsRef = useRef({
    cssW: CANVAS_SIZE,
    cssH: CANVAS_SIZE,
    boardX: 0,
    boardY: 0,
    boardW: CANVAS_SIZE,
    boardH: CANVAS_SIZE,
    cols: SNAKE_GRID_SIZE,
    rows: SNAKE_GRID_SIZE,
    cellPx: CELL_PX,
    hudExcludeCells: [],
  });
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const prevSnakeRef = useRef(gameState.snake);
  const lastStepAtRef = useRef(0);
  const rafRef = useRef(null);
  const particlesRef = useRef([]);
  const startedAtRef = useRef(Date.now());
  const gameOverRecordedRef = useRef(false);
  const completionTrackedRef = useRef(false);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const {
    isCountingDown,
    countdownStep,
    countdownProgress,
    startCountdown,
    cancelCountdown,
  } = useGameResumeCountdown({
    onComplete: () => {
      lastStepAtRef.current = nowMs();
    },
    onTabHidden: () => {
      if (isFullscreenRef.current && stateRef.current.status === 'playing') {
        setGameState((prev) => ({ ...prev, status: 'paused' }));
      }
    },
  });
  const isCountingDownRef = useRef(isCountingDown);
  isCountingDownRef.current = isCountingDown;
  const touchStartRef = useRef(null);
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const ghostRecorderRef = useRef(createGhostRecorder('snake-zen'));
  const bestGhostRef = useRef(loadBestGhost('snake-zen'));
  const [ghostSplit, setGhostSplit] = useState(null);

  const getActiveFullscreenGridSpec = useCallback(() => {
    const host = stageContainerRef.current;
    const w = host?.clientWidth || 0;
    const h = host?.clientHeight || 0;
    if (w > 0 && h > 0) {
      const layout = computeSnakeBoardLayout(w, h);
      return {
        cols: layout.cols,
        rows: layout.rows,
        hudExcludeCells: layout.hudExcludeCells,
      };
    }
    return SNAKE_GRID_SIZE;
  }, []);

  const spawnEatParticles = useCallback((cell, isBonus) => {
    if (!cell) return;
    const gx = cell.x + 0.5;
    const gy = cell.y + 0.5;
    const count = isBonus ? 16 : 10;
    const colors = isBonus
      ? ['#FACC15', '#FDE047', '#F59E0B', '#34D399']
      : ['#F43F5E', '#FB7185', '#34D399', '#FBBF24'];
    const spawned = Array.from({ length: count }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / count + (idx % 2) * 0.15;
      const speed = (isBonus ? 1.7 : 1.25) + (idx % 3) * 0.55;
      return {
        gx,
        gy,
        gvx: (Math.cos(angle) * speed) / CELL_PX,
        gvy: (Math.sin(angle) * speed) / CELL_PX,
        alpha: 1,
        radiusRatio: (isBonus ? 3.2 : 2.5) / CELL_PX,
        color: colors[idx % colors.length],
      };
    });
    particlesRef.current = [...particlesRef.current.slice(-32), ...spawned];
  }, []);

  const handleFinishRun = useCallback((endedState, won, { manual = false } = {}) => {
    if (won) {
      playWinSound(4);
      setBurstVariant('win');
      setBurstTick((t) => t + 1);
    } else if (!manual) {
      playLossSound();
    }

    if (gameOverRecordedRef.current) return;
    gameOverRecordedRef.current = true;
    const firstCompletion = !completionTrackedRef.current;

    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    recordGhostSample(ghostRecorderRef.current, durationSec, endedState.score);
    saveGhostIfBest(ghostRecorderRef.current, endedState.score);
    bestGhostRef.current = loadBestGhost('snake-zen');
    const rec = recordGameResult({
      gameId: 'snake-zen',
      score: endedState.score,
      label: `${endedState.score} pts`,
      xpEarned: firstCompletion ? (endedState.score > 0 ? 15 : 5) : 0,
      incrementSession: firstCompletion,
    });
    const wonNewBest =
      Boolean(rec?.isNewBest) || (endedState.score > 0 && endedState.score > bestScoreRef.current);
    if (wonNewBest) {
      const nextBest = Math.max(bestScoreRef.current, endedState.score);
      setBestScore(nextBest);
      persistBestScore(nextBest);
      setIsNewBest(true);
      setBurstVariant('milestone');
      setBurstTick((t) => t + 1);
    }

    unlockActionAds({ trigger: 'snake_zen_over' });
    requestInterRunBreak();
    if (firstCompletion) {
      completionTrackedRef.current = true;
      trackGameCompleted({
        gameId: 'snake-zen',
        mode: endedState.mode,
        score: endedState.score,
        durationSec,
        moves: endedState.applesEaten,
        won,
        isNewBest: wonNewBest,
        extra: {
          bonus_eaten: endedState.bonusEaten || 0,
          reason: endedState.reason || '',
        },
      });
    }
  }, []);

  const drawFrame = useCallback((nowTs, alphaOverride = null) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!canvas || !ctx) return;

    const curr = stateRef.current;
    const prevSnake = prevSnakeRef.current || curr.snake;
    const tickMs = getTickIntervalMs(curr);
    const alpha =
      alphaOverride !== null
        ? alphaOverride
        : curr.status === 'playing' && lastStepAtRef.current > 0
          ? Math.max(0, Math.min(1, (nowTs - lastStepAtRef.current) / tickMs))
          : 1;

    const m = canvasMetricsRef.current;
    const cols = curr.gridCols || SNAKE_GRID_SIZE;
    const rows = curr.gridRows || SNAKE_GRID_SIZE;
    const { cellPx, boardX, boardY, boardW, boardH } = m;
    const cellScale = cellPx / CELL_PX;
    const dpr = canvas.width && m.cssW ? canvas.width / m.cssW : 1;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const themeDark = isDarkThemeActive();
    const dark = isFullscreenRef.current || themeDark;

    // Quiet deep obsidian-slate playfield so the emerald snake & crimson/gold fruit pop cleanly
    const bgBase = dark ? '#0B1118' : '#F2F5F3';
    const cellEven = dark ? '#0D151F' : '#F4F7F5';
    const cellOdd = dark ? '#101A26' : '#ECF1EE';
    ctx.fillStyle = bgBase;
    ctx.fillRect(0, 0, m.cssW, m.cssH);

    // Extend subtle tile rhythm edge-to-edge in Zen mode so sub-pixel viewport remainders stay seamless
    const minTileX = curr.mode === 'zen' ? -1 : 0;
    const maxTileX = curr.mode === 'zen' ? cols + 1 : cols;
    const minTileY = curr.mode === 'zen' ? -1 : 0;
    const maxTileY = curr.mode === 'zen' ? rows + 1 : rows;
    for (let gy = minTileY; gy < maxTileY; gy += 1) {
      for (let gx = minTileX; gx < maxTileX; gx += 1) {
        const parity = ((gx % 2) + 2 + ((gy % 2) + 2)) % 2;
        ctx.fillStyle = parity === 0 ? cellEven : cellOdd;
        ctx.fillRect(boardX + gx * cellPx, boardY + gy * cellPx, cellPx + 0.35, cellPx + 0.35);
      }
    }

    // Clip gameplay entities cleanly to the playable board rectangle
    ctx.save();
    ctx.beginPath();
    ctx.rect(boardX, boardY, boardW, boardH);
    ctx.clip();

    const pulsePhase = (nowTs || 0) * 0.005;

    // Crisp sculpted crimson apple with ground shadow, stem, mint leaf & clean catchlight
    if (curr.food) {
      const fx = boardX + (curr.food.x + 0.5) * cellPx;
      const fy = boardY + (curr.food.y + 0.5) * cellPx;
      const appleR = cellPx * 0.33 * (1 + Math.sin(pulsePhase) * 0.035);

      // Ground contact shadow (no blurry neon glow ring)
      ctx.fillStyle = dark ? 'rgba(2, 6, 12, 0.45)' : 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(fx, fy + appleR * 0.78, appleR * 0.85, appleR * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Apple body
      const appleGrad = ctx.createRadialGradient(
        fx - appleR * 0.32,
        fy - appleR * 0.32,
        appleR * 0.1,
        fx,
        fy,
        appleR
      );
      appleGrad.addColorStop(0, '#FB7185');
      appleGrad.addColorStop(0.45, '#E11D48');
      appleGrad.addColorStop(1, '#9F1239');
      ctx.fillStyle = appleGrad;
      ctx.beginPath();
      ctx.arc(fx, fy + cellPx * 0.02, appleR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = dark ? '#4C0519' : '#881337';
      ctx.lineWidth = Math.max(1, 1.1 * cellScale);
      ctx.stroke();

      // Tiny curved stem
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(1.2, 1.5 * cellScale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - 0.4 * cellScale, fy - appleR * 0.72);
      ctx.quadraticCurveTo(
        fx - 0.8 * cellScale,
        fy - appleR - 2.6 * cellScale,
        fx + 1.2 * cellScale,
        fy - appleR - 3.2 * cellScale
      );
      ctx.stroke();

      // Mint leaf
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.ellipse(
        fx + appleR * 0.34,
        fy - appleR * 0.88,
        appleR * 0.4,
        appleR * 0.2,
        -0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Clean specular catchlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
      ctx.beginPath();
      ctx.ellipse(
        fx - appleR * 0.34,
        fy - appleR * 0.28,
        appleR * 0.19,
        appleR * 0.11,
        -0.6,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Golden bonus fruit with crisp functional TTL countdown ring instead of blurry glow halos
    if (curr.bonusFood) {
      const bx = boardX + (curr.bonusFood.x + 0.5) * cellPx;
      const by = boardY + (curr.bonusFood.y + 0.5) * cellPx;
      const bonusR = cellPx * 0.34 * (1 + Math.sin(pulsePhase * 1.4) * 0.04);
      const ttlFrac = Math.max(
        0.05,
        Math.min(1, (Number(curr.bonusFood.ttl) || BONUS_FRUIT_TTL_TICKS) / BONUS_FRUIT_TTL_TICKS)
      );

      // Ground contact shadow
      ctx.fillStyle = dark ? 'rgba(2, 6, 12, 0.48)' : 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(bx, by + bonusR * 0.82, bonusR * 0.86, bonusR * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Thin TTL ring track + remaining arc
      const ringR = bonusR + Math.max(2.2, 2.8 * cellScale);
      ctx.strokeStyle = dark ? 'rgba(250, 204, 21, 0.2)' : 'rgba(217, 119, 6, 0.22)';
      ctx.lineWidth = Math.max(1.4, 1.8 * cellScale);
      ctx.beginPath();
      ctx.arc(bx, by, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FACC15';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(bx, by, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ttlFrac);
      ctx.stroke();

      const bonusGrad = ctx.createRadialGradient(
        bx - bonusR * 0.3,
        by - bonusR * 0.3,
        bonusR * 0.1,
        bx,
        by,
        bonusR
      );
      bonusGrad.addColorStop(0, '#FEF9C3');
      bonusGrad.addColorStop(0.5, '#FACC15');
      bonusGrad.addColorStop(1, '#CA8A04');
      ctx.fillStyle = bonusGrad;
      ctx.beginPath();
      ctx.arc(bx, by, bonusR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(bx - bonusR * 0.32, by - bonusR * 0.32, bonusR * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // #1 Risk & Reward: Danger-adjacent golden 3x apple
    if (curr.riskApple) {
      const rx = boardX + (curr.riskApple.x + 0.5) * cellPx;
      const ry = boardY + (curr.riskApple.y + 0.5) * cellPx;
      const rr = cellPx * 0.34;
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = Math.max(1.5, 2 * cellScale);
      ctx.beginPath();
      ctx.arc(rx, ry, rr + 2.5 * cellScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    // #9 Telegraphed Danger: 0.6s wind-up -> crimson active strike -> cyan recover
    if (curr.hazard) {
      const hx = boardX + curr.hazard.x * cellPx;
      const hy = boardY + curr.hazard.y * cellPx;
      const phase = curr.hazard.threat?.phase || 'windup';
      ctx.save();
      if (phase === 'windup') {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = Math.max(1.5, 2 * cellScale);
        ctx.strokeRect(hx + 2, hy + 2, cellPx - 4, cellPx - 4);
      } else if (phase === 'strike') {
        ctx.fillStyle = curr.powerSpike?.active ? 'rgba(56, 189, 248, 0.45)' : 'rgba(244, 63, 94, 0.42)';
        ctx.fillRect(hx + 1.5, hy + 1.5, cellPx - 3, cellPx - 3);
        ctx.strokeStyle = curr.powerSpike?.active ? '#38BDF8' : '#FB7185';
        ctx.lineWidth = Math.max(1.5, 2 * cellScale);
        ctx.strokeRect(hx + 2, hy + 2, cellPx - 4, cellPx - 4);
      } else {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = Math.max(1.2, 1.6 * cellScale);
        ctx.strokeRect(hx + 3, hy + 3, cellPx - 6, cellPx - 6);
      }
      ctx.restore();
    }

    // #17 Hidden Shortcut: glinting edge warp portals
    if (curr.warpPortal) {
      for (const pt of [curr.warpPortal.entry, curr.warpPortal.exit]) {
        if (!pt) continue;
        const px = boardX + (pt.x + 0.5) * cellPx;
        const py = boardY + (pt.y + 0.5) * cellPx;
        ctx.save();
        ctx.strokeStyle = curr.warpPortal.cooldownTicks > 0 ? 'rgba(56, 189, 248, 0.25)' : '#00E5FF';
        ctx.lineWidth = Math.max(1.4, 1.8 * cellScale);
        ctx.beginPath();
        ctx.arc(px, py, cellPx * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // #12 Closing Space: announced shrinking safe ring preview
    if (curr.closingSpace && (curr.closingSpace.warningActive || curr.closingSpace.currentRadius < 0.99)) {
      const insetFrac = (1 - curr.closingSpace.currentRadius) / 2;
      ctx.save();
      ctx.strokeStyle = curr.closingSpace.warningActive ? 'rgba(249, 115, 22, 0.6)' : 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(
        boardX + boardW * insetFrac,
        boardY + boardH * insetFrac,
        boardW * curr.closingSpace.currentRadius,
        boardH * curr.closingSpace.currentRadius
      );
      ctx.restore();
    }

    // Continuous torus-unwrapped, curved, tapered emerald serpent
    const { samples, shifts, headAngle } = buildInterpolatedSnakeGeometry(
      curr.snake,
      prevSnake,
      curr.direction,
      alpha,
      cols,
      rows
    );

    const headCell = curr.snake[0];
    const nearTarget = [curr.food, curr.bonusFood].some(
      (f) => f && headCell && Math.hypot(f.x - headCell.x, f.y - headCell.y) <= 3.5
    );

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const shadowOffsetY = Math.max(1.4, 2.2 * cellScale);
    const contourPad = Math.max(1.1, 1.5 * cellScale);

    // Pass 1: Unified ground contact shadow (single continuous path -> zero alpha overlap dots)
    if (samples.length >= 2) {
      const shadowColor = dark ? 'rgba(2, 6, 12, 0.42)' : 'rgba(15, 23, 42, 0.14)';
      ctx.strokeStyle = shadowColor;
      ctx.fillStyle = shadowColor;
      for (const { sx, sy } of shifts) {
        const ox = boardX + sx * cellPx;
        const oy = boardY + sy * cellPx;
        ctx.lineWidth = (0.34 * cellPx + contourPad) * 2;
        ctx.beginPath();
        ctx.moveTo(ox + samples[0].x * cellPx, oy + samples[0].y * cellPx + shadowOffsetY);
        for (let i = 1; i < samples.length; i += 1) {
          ctx.lineTo(ox + samples[i].x * cellPx, oy + samples[i].y * cellPx + shadowOffsetY);
        }
        ctx.stroke();
        drawSculptedHeadBase(
          ctx,
          ox + samples[0].x * cellPx,
          oy + samples[0].y * cellPx,
          headAngle,
          cellPx,
          'shadow',
          shadowOffsetY,
          contourPad
        );
      }
    }

    // Pass 2: Crisp deep forest-jade outer contour (body + head unified underneath emerald fills -> zero neck seam!)
    if (samples.length >= 2) {
      ctx.strokeStyle = '#053B2C';
      for (const { sx, sy } of shifts) {
        const ox = boardX + sx * cellPx;
        const oy = boardY + sy * cellPx;
        for (let i = samples.length - 1; i >= 1; i -= 1) {
          const a = samples[i];
          const b = samples[i - 1];
          const rMid =
            sampleBodyRadiusRatio((a.u + b.u) * 0.5, (a.distFromTail + b.distFromTail) * 0.5) *
            cellPx;
          ctx.lineWidth = (rMid + contourPad) * 2;
          ctx.beginPath();
          ctx.moveTo(ox + a.x * cellPx, oy + a.y * cellPx);
          ctx.lineTo(ox + b.x * cellPx, oy + b.y * cellPx);
          ctx.stroke();
        }
        drawSculptedHeadBase(
          ctx,
          ox + samples[0].x * cellPx,
          oy + samples[0].y * cellPx,
          headAngle,
          cellPx,
          'contour',
          shadowOffsetY,
          contourPad
        );
      }
    }

    // Pass 3: Seamless tapered emerald-jade body + subtle scale chevrons & single-stroke dorsal sheen
    for (const { sx, sy } of shifts) {
      const ox = boardX + sx * cellPx;
      const oy = boardY + sy * cellPx;

      for (let i = samples.length - 1; i >= 1; i -= 1) {
        const a = samples[i];
        const b = samples[i - 1];
        const uMid = (a.u + b.u) * 0.5;
        const rMid =
          sampleBodyRadiusRatio(uMid, (a.distFromTail + b.distFromTail) * 0.5) * cellPx;
        ctx.strokeStyle = sampleBodyColor(uMid);
        ctx.lineWidth = rMid * 2;
        ctx.beginPath();
        ctx.moveTo(ox + a.x * cellPx, oy + a.y * cellPx);
        ctx.lineTo(ox + b.x * cellPx, oy + b.y * cellPx);
        ctx.stroke();
      }

      // Subtle rhythmic diamond dorsal scale markings spaced evenly along spine arc-length
      let nextMarkCells = 0.78;
      for (let i = 1; i < samples.length - 1; i += 1) {
        const sp = samples[i];
        if (sp.arcCells >= nextMarkCells && sp.distFromTail > 0.65) {
          nextMarkCells += 0.85;
          const r = sampleBodyRadiusRatio(sp.u, sp.distFromTail) * cellPx;
          ctx.save();
          ctx.translate(ox + sp.x * cellPx, oy + sp.y * cellPx);
          ctx.rotate(sp.angle);
          ctx.fillStyle = 'rgba(5, 59, 44, 0.24)';
          const mw = r * 0.36;
          const mh = r * 0.42;
          ctx.beginPath();
          ctx.moveTo(-mw, 0);
          ctx.lineTo(0, -mh);
          ctx.lineTo(mw, 0);
          ctx.lineTo(0, mh);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Single continuous dorsal highlight ribbon (zero per-vertex overlap beads!)
      const highlightEndIdx = samples.findIndex((sp) => sp.distFromTail < 0.55);
      const maxHighlightIdx =
        highlightEndIdx === -1 ? samples.length - 1 : Math.max(1, highlightEndIdx);
      if (maxHighlightIdx >= 2) {
        ctx.strokeStyle = 'rgba(220, 252, 231, 0.22)';
        ctx.lineWidth = Math.max(1.1, cellPx * 0.1);
        const lightOffset = -cellPx * 0.055;
        ctx.beginPath();
        ctx.moveTo(
          ox + samples[0].x * cellPx + lightOffset * 0.5,
          oy + samples[0].y * cellPx + lightOffset
        );
        for (let i = 1; i <= maxHighlightIdx; i += 1) {
          ctx.lineTo(
            ox + samples[i].x * cellPx + lightOffset * 0.5,
            oy + samples[i].y * cellPx + lightOffset
          );
        }
        ctx.stroke();
      }

      // Sculpted directional head merging seamlessly into the neck
      if (samples.length > 0) {
        const headPt = samples[0];
        drawSculptedHead(
          ctx,
          ox + headPt.x * cellPx,
          oy + headPt.y * cellPx,
          headAngle,
          cellPx,
          nowTs,
          nearTarget
        );
      }
    }

    // Eat particle burst
    if (particlesRef.current.length > 0) {
      const nextParticles = [];
      for (const p of particlesRef.current) {
        p.gx += p.gvx;
        p.gy += p.gvy;
        p.alpha -= 0.048;
        if (p.alpha > 0.05) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(boardX + p.gx * cellPx, boardY + p.gy * cellPx, p.radiusRatio * cellPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles;
    }

    ctx.restore(); // Release board clip

    // Crisp wall boundary treatment: unmistakable inner border in Classic Walls, whisper-quiet edge in Zen
    if (curr.mode === 'classic') {
      const inset = 1.5;
      ctx.strokeStyle = dark ? '#34D399' : '#059669';
      ctx.lineWidth = 2.6;
      drawRoundedRect(ctx, boardX + inset, boardY + inset, boardW - inset * 2, boardH - inset * 2, isFullscreenRef.current ? 4 : 10);
      ctx.stroke();
    } else if (!isFullscreenRef.current) {
      ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.1)';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, boardX + 0.6, boardY + 0.6, boardW - 1.2, boardH - 1.2, 10);
      ctx.stroke();
    }

    ctx.restore();
  }, []);

  // Size canvas & adaptive grid to 100% of full-screen viewport across all devices (preserving 384x384 inline/jsdom)
  useEffect(() => {
    const syncCanvasMetrics = () => {
      const canvas = canvasRef.current;
      const host = stageContainerRef.current;
      if (!canvas) return;

      const w = host?.clientWidth || 0;
      const h = host?.clientHeight || 0;
      if (!isFullscreen || w <= 0 || h <= 0) {
        canvasMetricsRef.current = {
          cssW: CANVAS_SIZE,
          cssH: CANVAS_SIZE,
          boardX: 0,
          boardY: 0,
          boardW: CANVAS_SIZE,
          boardH: CANVAS_SIZE,
          cols: SNAKE_GRID_SIZE,
          rows: SNAKE_GRID_SIZE,
          cellPx: CELL_PX,
          hudExcludeCells: [],
        };
        if (canvas.width !== CANVAS_SIZE) canvas.width = CANVAS_SIZE;
        if (canvas.height !== CANVAS_SIZE) canvas.height = CANVAS_SIZE;
        drawFrame(nowMs(), 1);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const curr = stateRef.current;
      const lockExistingGrid =
        hasCustomInitialStateRef.current || curr.status !== 'ready';
      const layout = lockExistingGrid
        ? computeSnakeBoardLayout(w, h, {
            cols: curr.gridCols || SNAKE_GRID_SIZE,
            rows: curr.gridRows || SNAKE_GRID_SIZE,
          })
        : computeSnakeBoardLayout(w, h);

      canvasMetricsRef.current = layout;

      if (
        !lockExistingGrid &&
        (curr.gridCols !== layout.cols || curr.gridRows !== layout.rows)
      ) {
        const adaptedReady = createSnakeState(curr.mode, Math.random, {
          cols: layout.cols,
          rows: layout.rows,
          hudExcludeCells: layout.hudExcludeCells,
        });
        prevSnakeRef.current = adaptedReady.snake;
        stateRef.current = adaptedReady;
        setGameState(adaptedReady);
      }

      const targetW = Math.max(1, Math.round(w * dpr));
      const targetH = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== targetW) canvas.width = targetW;
      if (canvas.height !== targetH) canvas.height = targetH;
      drawFrame(nowMs(), 1);
    };

    syncCanvasMetrics();
    if (!isFullscreen || !stageContainerRef.current) return undefined;

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(syncCanvasMetrics);
      ro.observe(stageContainerRef.current);
    }
    window.addEventListener('resize', syncCanvasMetrics);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncCanvasMetrics);
    };
  }, [drawFrame, isFullscreen]);

  // 60fps interpolated simulation & render loop
  useEffect(() => {
    drawFrame(nowMs(), 1);
  }, [drawFrame, gameState]);

  useEffect(() => {
    if (gameState.status !== 'playing' || isCountingDown || !isFullscreen || (gameState.pendingPerks && gameState.pendingPerks.length > 0)) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return undefined;
    }

    lastStepAtRef.current = nowMs();

    const loop = (ts) => {
      const now = typeof ts === 'number' ? ts : Date.now();
      const curr = stateRef.current;
      if (
        curr.status !== 'playing' ||
        isCountingDownRef.current ||
        !isFullscreenRef.current ||
        (curr.pendingPerks && curr.pendingPerks.length > 0)
      ) {
        return;
      }

      const tickMs = getTickIntervalMs(curr);
      if (now - lastStepAtRef.current >= tickMs) {
        lastStepAtRef.current = now;
        prevSnakeRef.current = curr.snake;
        const hadHazard = Boolean(curr.hazard);
        const res = stepSnake(curr);
        stateRef.current = res.state;
        setGameState(res.state);

        recordGhostSample(ghostRecorderRef.current, res.state.elapsedSec || 0, res.state.score);
        if (bestGhostRef.current) {
          setGhostSplit(
            sampleGhostDelta(bestGhostRef.current, res.state.elapsedSec || 0, res.state.score, {
              unit: ' pts',
            })
          );
        }

        if (!hadHazard && res.state.hazard) {
          playTelegraphWarningSound();
        }

        if (res.ate) {
          const isBonus = res.ate.type === 'bonus' || res.ate.type === 'risk' || res.ate.type === 'hazard_eaten';
          playEatFruitSound(isBonus, res.state.applesEaten);
          if (res.state.combo?.count > 1) {
            playComboStepSound(res.state.combo.pitchStep);
          }
          if (res.state.lastPerfectTiming?.tier === 'perfect') {
            playPerfectTimingSound();
          }
          spawnEatParticles(res.ate.cell, isBonus);
          if (isBonus) {
            setBurstVariant('combo');
            setBurstTick((t) => t + 1);
          }
          if (res.state.score > bestScoreRef.current) {
            setBestScore(res.state.score);
            persistBestScore(res.state.score);
          }
        }

        if (res.gameOver || res.won) {
          handleFinishRun(res.state, res.won);
          drawFrame(now, 1);
          return;
        }
      }

      drawFrame(now);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [drawFrame, gameState.pendingPerks, gameState.status, handleFinishRun, isCountingDown, isFullscreen, spawnEatParticles]);

  const beginFromReady = useCallback(() => {
    const curr = stateRef.current;
    playClickSound();
    cancelCountdown();
    let baseState = curr;
    if (!hasCustomInitialStateRef.current) {
      const gridSpec = getActiveFullscreenGridSpec();
      if (
        typeof gridSpec === 'object' &&
        (curr.gridCols !== gridSpec.cols || curr.gridRows !== gridSpec.rows)
      ) {
        baseState = createSnakeState(curr.mode, Math.random, gridSpec);
      }
    }
    const started = { ...baseState, status: 'playing' };
    prevSnakeRef.current = started.snake;
    stateRef.current = started;
    particlesRef.current = [];
    startedAtRef.current = Date.now();
    ghostRecorderRef.current = createGhostRecorder('snake-zen');
    bestGhostRef.current = loadBestGhost('snake-zen');
    setGhostSplit(null);
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    setIsNewBest(false);
    setGameState(started);
    enterFullscreen();
    trackGameStarted({ gameId: 'snake-zen', mode: started.mode, restart: false });
  }, [cancelCountdown, enterFullscreen, getActiveFullscreenGridSpec]);

  const startRun = useCallback(
    (targetMode = stateRef.current.mode) => {
      playClickSound();
      cancelCountdown();
      hasCustomInitialStateRef.current = false;
      const gridSpec = getActiveFullscreenGridSpec();
      const fresh = {
        ...createSnakeState(targetMode, Math.random, gridSpec),
        status: 'playing',
      };
      prevSnakeRef.current = fresh.snake;
      stateRef.current = fresh;
      particlesRef.current = [];
      startedAtRef.current = Date.now();
      ghostRecorderRef.current = createGhostRecorder('snake-zen');
      bestGhostRef.current = loadBestGhost('snake-zen');
      setGhostSplit(null);
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      setIsNewBest(false);
      setGameState(fresh);
      enterFullscreen();
      trackGameStarted({ gameId: 'snake-zen', mode: targetMode, restart: true });
    },
    [cancelCountdown, enterFullscreen, getActiveFullscreenGridSpec]
  );

  const handleEndGame = useCallback(() => {
    playClickSound();
    cancelCountdown();
    hasCustomInitialStateRef.current = false;
    const fresh = createSnakeState(stateRef.current.mode);
    prevSnakeRef.current = fresh.snake;
    stateRef.current = fresh;
    particlesRef.current = [];
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    setIsNewBest(false);
    setGameState(fresh);
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen]);

  const handleExitFullscreen = useCallback(() => {
    cancelCountdown();
    const st = stateRef.current.status;
    if (st === 'gameover' || st === 'won' || st === 'ready') {
      handleEndGame();
      return;
    }
    if (st === 'playing') {
      setGameState((prev) => ({ ...prev, status: 'paused' }));
    }
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen, handleEndGame]);

  const handleOpenFullscreen = useCallback(() => {
    playClickSound();
    cancelCountdown();
    const curr = stateRef.current;
    if (curr.status === 'paused') {
      lastStepAtRef.current = nowMs();
      const resumed = { ...curr, status: 'playing' };
      stateRef.current = resumed;
      setGameState(resumed);
      enterFullscreen();
      startCountdown();
      return;
    }
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen, startCountdown]);

  const handlePauseEndGame = useCallback(() => {
    const curr = stateRef.current;
    cancelCountdown();
    if ((curr.score || 0) > 0 || (curr.applesEaten || 0) > 0) {
      const endedState = {
        ...curr,
        status: 'gameover',
        reason: 'ended',
      };
      stateRef.current = endedState;
      setGameState(endedState);
      handleFinishRun(endedState, false, { manual: true });
      return;
    }
    handleEndGame();
  }, [cancelCountdown, handleEndGame, handleFinishRun]);

  const handleModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode === stateRef.current.mode && stateRef.current.status === 'ready') return;
      playClickSound();
      cancelCountdown();
      const curr = stateRef.current;
      const gridSpec = hasCustomInitialStateRef.current
        ? {
            cols: curr.gridCols || SNAKE_GRID_SIZE,
            rows: curr.gridRows || SNAKE_GRID_SIZE,
            hudExcludeCells: curr.hudExcludeCells || [],
          }
        : getActiveFullscreenGridSpec();
      const fresh = createSnakeState(nextMode, Math.random, gridSpec);
      prevSnakeRef.current = fresh.snake;
      particlesRef.current = [];
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      setIsNewBest(false);
      stateRef.current = fresh;
      setGameState(fresh);
    },
    [cancelCountdown, getActiveFullscreenGridSpec]
  );

  const handleResumeFromPauseOverlay = useCallback(() => {
    lastStepAtRef.current = nowMs();
    setGameState((prev) => (prev.status === 'paused' ? { ...prev, status: 'playing' } : prev));
    startCountdown();
  }, [startCountdown]);

  const togglePause = useCallback(() => {
    const curr = stateRef.current;
    if (!isFullscreenRef.current) return;
    if (curr.status === 'playing' && !isCountingDownRef.current) {
      playClickSound();
      cancelCountdown();
      setGameState((prev) => ({ ...prev, status: 'paused' }));
    } else if (curr.status === 'paused') {
      playClickSound();
      lastStepAtRef.current = nowMs();
      setGameState((prev) => ({ ...prev, status: 'playing' }));
      startCountdown();
    }
  }, [cancelCountdown, startCountdown]);

  const handleDirectionInput = useCallback((dir) => {
    if (!isFullscreenRef.current || isCountingDownRef.current) return;
    const curr = stateRef.current;
    if (curr.status !== 'playing') return;
    setGameState((prev) => {
      const next = queueDirection(prev, dir);
      stateRef.current = next;
      return next;
    });
  }, []);

  const directionInputRef = useRef(null);
  const pauseToggleRef = useRef(null);
  directionInputRef.current = handleDirectionInput;
  pauseToggleRef.current = togglePause;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      let dir = '';
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = 'up';
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = 'down';
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = 'left';
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = 'right';

      if (dir) {
        e.preventDefault();
        directionInputRef.current?.(dir);
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === ' ' || e.code === 'Space') {
        if ((tag === 'BUTTON' || tag === 'A') && (e.key === ' ' || e.code === 'Space')) return;
        e.preventDefault();
        pauseToggleRef.current?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTouchStart = (e) => {
    if (!isFullscreenRef.current) return;
    const touch = e.changedTouches?.[0] || e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (e) => {
    if (!isFullscreenRef.current) return;
    const start = touchStartRef.current;
    if (!start) return;
    if (stateRef.current.status !== 'playing' || isCountingDownRef.current) return;
    const touch = e.changedTouches?.[0] || e.touches?.[0];
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const glideThreshold = Math.max(20, Math.min(28, (canvasMetricsRef.current.cellPx || 24) * 0.9));
    if (Math.max(absX, absY) < glideThreshold) return;

    if (absX > absY) {
      handleDirectionInput(dx > 0 ? 'right' : 'left');
    } else {
      handleDirectionInput(dy > 0 ? 'down' : 'up');
    }
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    if (!isFullscreenRef.current) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 18) return;

    if (absX > absY) {
      handleDirectionInput(dx > 0 ? 'right' : 'left');
    } else {
      handleDirectionInput(dy > 0 ? 'down' : 'up');
    }
  };

  const handleReviveRun = useCallback(async () => {
    const curr = stateRef.current;
    if (curr.status !== 'gameover') return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'snake_revive',
      streak: curr.applesEaten,
    });
    if (!res?.granted) return;

    const revived = reviveSnakeState(stateRef.current);
    cancelCountdown();
    prevSnakeRef.current = revived.snake;
    stateRef.current = revived;
    gameOverRecordedRef.current = false;
    lastStepAtRef.current = nowMs();
    setGameState(revived);
    startCountdown();
    trackUsageAction('snake_zen_revived', {
      mode: revived.mode,
      score: revived.score,
      revive_count: revived.reviveCount || 1,
    });
  }, [cancelCountdown, rewarded, startCountdown]);

  const handleBankPot = useCallback(() => {
    const res = bankSnakePot(stateRef.current);
    if (res.bankedDelta > 0) {
      playBankPotSound();
      stateRef.current = res.state;
      setGameState(res.state);
      if (res.state.score > bestScoreRef.current) {
        setBestScore(res.state.score);
        persistBestScore(res.state.score);
      }
    }
  }, []);

  const handleSpendEnergy = useCallback((energyMode) => {
    const res = spendSnakeEnergy(stateRef.current, energyMode);
    if (res.spent) {
      if (energyMode === 'overdrive') {
        playPowerSpikeSound();
      } else {
        playClickSound();
      }
      stateRef.current = res.state;
      setGameState(res.state);
    }
  }, []);

  const handleSelectPerk = useCallback((perk) => {
    playClickSound();
    const next = applySnakePerk(stateRef.current, perk);
    stateRef.current = next;
    lastStepAtRef.current = nowMs();
    setGameState(next);
  }, []);

  const activeCols = gameState.gridCols || gameState.gridSize || SNAKE_GRID_SIZE;
  const activeRows = gameState.gridRows || gameState.gridSize || SNAKE_GRID_SIZE;

  return (
    <AppShell
      routeKey="game-snake-zen"
      contentGroup="gaming_hub_snake_zen"
      gameId="snake-zen"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: gameState.score || bestScore, streak: gameState.applesEaten }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          <GamePageHeader
            gameId="snake-zen"
            icon={Leaf}
            iconClassName="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            title="Snake Zen"
            description="Glide across a full-screen board, eat red apples and golden bonus fruit, and build your streak."
          />

          {/* Full-Screen Smooth Canvas Stage inside GamePlayArena */}
          <GamePlayArena
            gameId="snake-zen"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={gameState.status === 'paused'}
            ended={gameState.status === 'gameover' || gameState.status === 'won'}
            title="Snake Zen"
            musicMood="arcade"
            musicPlaying={isFullscreen && gameState.status === 'playing'}
            onStartFullscreen={handleOpenFullscreen}
            onPause={gameState.status === 'playing' && !isCountingDown ? togglePause : null}
            onResume={handleOpenFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'relative w-full h-full bg-[#0B1118]' : ''}
          >
            <div
              ref={stageContainerRef}
              data-testid="snake-stage"
              data-status={gameState.status}
              data-mode={gameState.mode}
              data-score={gameState.score}
              data-apples={gameState.applesEaten}
              data-length={gameState.snake.length}
              data-direction={gameState.direction}
              data-cols={activeCols}
              data-rows={activeRows}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              style={{ touchAction: 'none' }}
              className={`relative mx-auto overflow-hidden sb-play-surface touch-none overscroll-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0 bg-[#0B1118]'
                  : 'w-full max-w-[384px] aspect-square rounded-2xl border-2 border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
              }`}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                data-testid="snake-canvas"
                aria-label={`Snake Zen ${activeCols} by ${activeRows} game board`}
                className="block w-full h-full"
              />

              {/* Chromeless Floating Gameplay HUD */}
              {isFullscreen && (gameState.status === 'playing' || gameState.status === 'paused') && (
                <>
                  <ArcadeGameplayHud
                    testId="snake-playing-hud"
                    dimmed={gameState.status !== 'playing'}
                    surface="dark"
                    leftMetric={{
                      label: 'Apples',
                      value: gameState.applesEaten,
                      testId: 'snake-hud-apples',
                    }}
                    centerMetric={{
                      label: 'Score',
                      value: gameState.score,
                      testId: 'snake-hud-score',
                    }}
                  />
                  <div className="pointer-events-none absolute inset-x-3 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.9rem))] z-10 flex justify-center">
                    <MechanicsHudStrip
                      variant="dark"
                      combo={gameState.combo}
                      pot={gameState.pot}
                      onBankPot={handleBankPot}
                      energy={gameState.energy}
                      onSpendEnergy={handleSpendEnergy}
                      ghostSplit={ghostSplit}
                      powerSpike={gameState.powerSpike}
                      pacing={gameState.pacing}
                    />
                  </div>
                </>
              )}

              <PickOneOfThreeModal
                open={Boolean(isFullscreen && gameState.status === 'playing' && gameState.pendingPerks?.length)}
                options={gameState.pendingPerks || []}
                ownedPerks={gameState.ownedPerks || []}
                onSelect={handleSelectPerk}
                title="Choose One Run Upgrade"
                subtitle="The other two vanish for this run"
                variant="dark"
              />

              {/* Bottom-Right Circular Yellow Pause Button */}
              {isFullscreen && gameState.status === 'playing' && !isCountingDown && (
                <ArcadePauseButton testId="snake-arena-pause-btn" onClick={togglePause} />
              )}

              {/* Screen 1: Ready Intro Overlay */}
              {gameState.status === 'ready' && (
                <GameIntroOverlay
                  gameId="snake-zen"
                  testId="snake-ready-overlay"
                  startTestId="snake-start-btn"
                  startLabel="Start Run"
                  heading="Ready to glide"
                  objective="Guide the emerald snake across the full-screen board to collect apples and golden fruit."
                  controlsHint="Swipe anywhere to steer · Arrow keys or WASD on desktop · P to pause"
                  surface="dark"
                  onBack={handleEndGame}
                  onStart={beginFromReady}
                  modeSelector={
                    <div
                      className="mx-auto inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#986BFF]/35 bg-[#0D1638]/90 p-1.5"
                      role="tablist"
                      aria-label="Snake Zen modes"
                    >
                      {Object.values(SNAKE_MODES).map((m) => {
                        const active = gameState.mode === m.key;
                        const pillLabel = m.key === 'classic' ? 'Classic Walls · 1.5×' : 'Zen Wrap';
                        return (
                          <button
                            key={m.key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            data-testid={`snake-mode-${m.key}`}
                            onClick={() => handleModeSwitch(m.key)}
                            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-sm'
                                : 'text-[#D7E0F8] hover:bg-white/10'
                            }`}
                          >
                            {m.key === 'classic' ? (
                              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Leaf className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{pillLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  }
                />
              )}

              {/* Screen 3: Paused Overlay */}
              {isFullscreen && gameState.status === 'paused' && (
                <GamePauseOverlay
                  gameId="snake-zen"
                  testId="snake-paused-overlay"
                  resumeTestId="snake-resume-btn"
                  restartTestId="snake-pause-restart-btn"
                  changeModeTestId="snake-pause-mode-btn"
                  endGameTestId="snake-pause-end-btn"
                  surface="dark"
                  onResume={handleResumeFromPauseOverlay}
                  onRestart={() => {
                    cancelCountdown();
                    startRun(gameState.mode);
                  }}
                  onChangeMode={() => {
                    cancelCountdown();
                    hasCustomInitialStateRef.current = false;
                    const fresh = createSnakeState(
                      gameState.mode,
                      Math.random,
                      getActiveFullscreenGridSpec()
                    );
                    prevSnakeRef.current = fresh.snake;
                    particlesRef.current = [];
                    gameOverRecordedRef.current = false;
                    completionTrackedRef.current = false;
                    setIsNewBest(false);
                    stateRef.current = fresh;
                    setGameState(fresh);
                  }}
                  onEndGame={handlePauseEndGame}
                />
              )}

              {/* Screen 4: 3 -> 2 -> 1 -> GO! Resume Countdown Overlay */}
              {isFullscreen && isCountingDown && gameState.status === 'playing' && (
                <GameCountdownOverlay
                  step={countdownStep}
                  progressFraction={countdownProgress}
                  testId="snake-countdown-overlay"
                  valueTestId="snake-countdown-value"
                />
              )}
            </div>

            {/* Screen 5: Game Over / Board Full Win Overlay */}
            {isFullscreen && (gameState.status === 'gameover' || gameState.status === 'won') && (() => {
              const snakeShare = buildSnakeShareMoment(gameState, { isNewBest });
              const headline =
                gameState.status === 'won'
                  ? 'Board cleared'
                  : gameState.reason === 'ended'
                    ? 'Session Complete'
                    : gameState.reason === 'wall'
                      ? 'Wall impact'
                      : 'Tangled tail';
              return (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/80 px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm">
                  <PostGameResultCard
                    variant="dark"
                    testId="snake-gameover-overlay"
                    gameId="snake-zen"
                    gameTitle="Snake Zen"
                    headline={headline}
                    score={gameState.score}
                    scoreUnit="pts"
                    personalBest={Math.max(bestScore, gameState.score)}
                    targetGoal={Math.max(100, bestScore)}
                    isNewBest={isNewBest}
                    newBestTestId="snake-new-best"
                    xpEarned={gameState.score > 0 ? 15 : 5}
                    highlights={[
                      { label: 'Apples', value: `${gameState.applesEaten} apples` },
                      { label: 'Length', value: `Length ${gameState.snake.length}` },
                      { label: 'Mode', value: gameState.mode === 'classic' ? 'Walls' : 'Zen Wrap' },
                    ]}
                    onRevive={
                      gameState.status === 'gameover' && gameState.reason !== 'ended'
                        ? handleReviveRun
                        : null
                    }
                    reviveTestId="snake-revive-btn"
                    reviveLabel="Revive Run"
                    playAgainTestId="snake-play-again-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={() => {
                      cancelCountdown();
                      startRun(gameState.mode);
                    }}
                    onExitFullscreen={handleEndGame}
                    extraActions={
                      <ShareScoreButton
                        gameId="snake-zen"
                        score={gameState.score}
                        isNewBest={isNewBest}
                        headline={snakeShare.headline}
                        highlight={snakeShare.highlight}
                        stats={snakeShare.stats}
                        playerName={auth?.user?.displayName || auth?.user?.name || ''}
                        testId="snake-share-btn"
                      />
                    }
                  />
                </div>
              );
            })()}
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="snake-zen" gameName="Snake Zen" auth={auth} localBest={bestScore} />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="snake"
            title="How to play"
            goal="Guide the snake around the full-screen board to eat red apples and golden bonus fruit without running into your own tail or the walls in Classic mode."
            controls={[
              { label: 'Steer', value: 'Swipe anywhere on the screen, or press Arrow keys / WASD' },
              { label: 'Pause or resume', value: 'Space, P, or the Pause button' },
              { label: 'Modes', value: 'Zen Wrap edges loop around; Classic Walls add solid borders and 1.5x points' },
            ]}
            tips={[
              'Every 5 apples spawns a timed golden fruit worth extra points.',
              'Quick two-key turns are buffered safely so you will not reverse into yourself.',
            ]}
          />
        </div>
      </div>

      <RewardedVideoModal
        open={rewarded.modalState.open}
        placement={rewarded.modalState.placement}
        videoUrl={rewarded.modalState.videoUrl}
        mode={rewarded.modalState.mode}
        onComplete={rewarded.handleComplete}
        onDismiss={rewarded.handleDismiss}
      />
    </AppShell>
  );
}
