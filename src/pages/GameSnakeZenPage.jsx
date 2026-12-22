import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Leaf,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  GameCountdownOverlay,
  GameIntroOverlay,
  GamePauseOverlay,
  useGameResumeCountdown,
} from '../components/GameArcadeLifecycle.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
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
  SNAKE_GRID_SIZE,
  SNAKE_MODES,
  createSnakeState,
  getSnakeMode,
  getTickIntervalMs,
  queueDirection,
  reviveSnakeState,
  stepSnake,
} from '../services/games/snakeZenEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playClickSound,
  playEatFruitSound,
  playLossSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const CANVAS_SIZE = 384;
const CELL_PX = CANVAS_SIZE / SNAKE_GRID_SIZE;
const BEST_SCORE_STORAGE_KEY = 'sb_snake_zen_best';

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

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
  } else {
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
}

export function buildSnakeShareMoment(gameState, { isNewBest = false } = {}) {
  const length = gameState?.snake?.length || 0;
  const apples = gameState?.applesEaten || 0;
  const bonus = gameState?.bonusEaten || 0;
  const modeLabel = gameState?.mode === 'classic' ? 'Classic' : 'Zen';
  const won = gameState?.status === 'won';

  let headline;
  if (won) {
    headline = 'Cleared the 16x16 board';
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
    highlight = `Filled all 256 cells in ${modeLabel} mode`;
  } else if (bonus >= 3) {
    highlight = `Snagged ${bonus} golden fruit across ${apples} apples`;
  } else if (bonus >= 1) {
    highlight = `Grew to length ${length} with ${bonus} golden ${bonus === 1 ? 'apple' : 'apples'}`;
  } else if (apples > 0) {
    highlight = `Ate ${apples} ${apples === 1 ? 'apple' : 'apples'} in ${modeLabel} mode`;
  } else {
    highlight = `Quick ${modeLabel} warm-up on the 16x16 grid`;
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
  const { isFullscreen, enterFullscreen, exitFullscreen, requestAutoFullscreen } =
    useGameFullscreen(false);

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
    boardSize: CANVAS_SIZE,
    cellPx: CELL_PX,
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
      lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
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

  const spawnEatParticles = useCallback((cell, isBonus) => {
    if (!cell) return;
    const gx = cell.x + 0.5;
    const gy = cell.y + 0.5;
    const count = isBonus ? 18 : 12;
    const colors = isBonus
      ? ['#F59E0B', '#FBBF24', '#FEF08A', '#10B981']
      : ['#E5484D', '#F87171', '#10B981', '#F59E0B'];
    const spawned = Array.from({ length: count }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / count + (idx % 2) * 0.15;
      const speed = (isBonus ? 1.8 : 1.3) + (idx % 3) * 0.65;
      return {
        gx,
        gy,
        gvx: (Math.cos(angle) * speed) / CELL_PX,
        gvy: (Math.sin(angle) * speed) / CELL_PX,
        alpha: 1,
        radiusRatio: (isBonus ? 3.5 : 2.8) / CELL_PX,
        color: colors[idx % colors.length],
      };
    });
    particlesRef.current = [...particlesRef.current.slice(-36), ...spawned];
  }, []);

  const handleFinishRun = useCallback((endedState, won) => {
    if (won) {
      playWinSound(4);
      setBurstVariant('win');
      setBurstTick((t) => t + 1);
    } else {
      playLossSound();
    }

    if (gameOverRecordedRef.current) return;
    gameOverRecordedRef.current = true;
    const firstCompletion = !completionTrackedRef.current;

    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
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
    const cellPx = m.cellPx || CELL_PX;
    const cellScale = cellPx / CELL_PX;
    const dpr = canvas.width && m.cssW ? canvas.width / m.cssW : 1;

    ctx.save();
    ctx.setTransform?.(dpr, 0, 0, dpr, 0, 0);

    const dark = isDarkThemeActive();
    ctx.fillStyle = dark ? '#081514' : '#F2F7F4';
    ctx.fillRect(0, 0, m.cssW, m.cssH);

    // Cohesive modern arcade 16x16 checkerboard playfield
    const cellEven = dark ? '#0D221E' : '#ECF5EF';
    const cellOdd = dark ? '#112A25' : '#E2EFE7';
    for (let gy = 0; gy < SNAKE_GRID_SIZE; gy += 1) {
      for (let gx = 0; gx < SNAKE_GRID_SIZE; gx += 1) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? cellEven : cellOdd;
        ctx.fillRect(m.boardX + gx * cellPx, m.boardY + gy * cellPx, cellPx, cellPx);
      }
    }

    // Crisp arcade board border frame (brighter emerald rim in Classic solid-wall mode)
    ctx.strokeStyle =
      curr.mode === 'classic'
        ? dark
          ? 'rgba(52, 211, 153, 0.55)'
          : 'rgba(16, 185, 129, 0.48)'
        : dark
          ? 'rgba(167, 243, 208, 0.22)'
          : 'rgba(16, 185, 129, 0.24)';
    ctx.lineWidth = curr.mode === 'classic' ? 2.2 : 1.4;
    drawRoundedRect(ctx, m.boardX - 1, m.boardY - 1, m.boardSize + 2, m.boardSize + 2, 12);
    ctx.stroke?.();

    const pulsePhase = (nowTs || 0) * 0.006;

    // Radiant pulsing crimson-coral apple with soft glow & leaf
    if (curr.food) {
      const fx = m.boardX + (curr.food.x + 0.5) * cellPx;
      const fy = m.boardY + (curr.food.y + 0.5) * cellPx;
      const pulseR = cellPx * 0.35 + Math.sin(pulsePhase) * 1.3 * cellScale;

      ctx.fillStyle = dark ? 'rgba(255, 77, 94, 0.26)' : 'rgba(229, 72, 77, 0.2)';
      ctx.beginPath();
      ctx.arc(fx, fy, pulseR + 4.2 * cellScale, 0, Math.PI * 2);
      ctx.fill();

      if (typeof ctx.createRadialGradient === 'function') {
        const appleGrad = ctx.createRadialGradient(
          fx - pulseR * 0.3,
          fy - pulseR * 0.3,
          pulseR * 0.12,
          fx,
          fy,
          pulseR
        );
        appleGrad.addColorStop(0, '#FF8FA3');
        appleGrad.addColorStop(0.55, '#FF4D5E');
        appleGrad.addColorStop(1, '#DC2626');
        ctx.fillStyle = appleGrad;
      } else {
        ctx.fillStyle = '#FF4D5E';
      }
      ctx.beginPath();
      ctx.arc(fx, fy, pulseR, 0, Math.PI * 2);
      ctx.fill();

      // Specular shine + emerald leaf
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(fx - pulseR * 0.32, fy - pulseR * 0.32, 1.7 * cellScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.ellipse(
        fx + 2.2 * cellScale,
        fy - pulseR + 0.8 * cellScale,
        3.4 * cellScale,
        1.9 * cellScale,
        -0.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Golden bonus orb every 5 apples with dual aura halo
    if (curr.bonusFood) {
      const bx = m.boardX + (curr.bonusFood.x + 0.5) * cellPx;
      const by = m.boardY + (curr.bonusFood.y + 0.5) * cellPx;
      const bonusR = cellPx * 0.39 + Math.sin(pulsePhase * 1.6) * 1.8 * cellScale;

      ctx.fillStyle = 'rgba(255, 201, 40, 0.16)';
      ctx.beginPath();
      ctx.arc(bx, by, bonusR + 7 * cellScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.beginPath();
      ctx.arc(bx, by, bonusR + 3.8 * cellScale, 0, Math.PI * 2);
      ctx.fill();

      if (typeof ctx.createRadialGradient === 'function') {
        const bonusGrad = ctx.createRadialGradient(
          bx - bonusR * 0.28,
          by - bonusR * 0.28,
          bonusR * 0.1,
          bx,
          by,
          bonusR
        );
        bonusGrad.addColorStop(0, '#FFF6B3');
        bonusGrad.addColorStop(0.5, '#FFC928');
        bonusGrad.addColorStop(1, '#D97706');
        ctx.fillStyle = bonusGrad;
      } else {
        ctx.fillStyle = '#FFC928';
      }
      ctx.beginPath();
      ctx.arc(bx, by, bonusR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(bx - 2.3 * cellScale, by - 2.3 * cellScale, 2.2 * cellScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compute interpolated segment coordinates once per frame
    const segCoords = curr.snake.map((seg, idx) => {
      const prevSeg = prevSnake[idx] || seg;
      const wrapped = Math.abs(seg.x - prevSeg.x) > 1 || Math.abs(seg.y - prevSeg.y) > 1;
      return {
        ix: wrapped ? seg.x : prevSeg.x + (seg.x - prevSeg.x) * alpha,
        iy: wrapped ? seg.y : prevSeg.y + (seg.y - prevSeg.y) * alpha,
      };
    });

    // Smooth emerald body bridges between adjacent non-wrapped segments
    for (let i = segCoords.length - 1; i >= 1; i -= 1) {
      const a = segCoords[i];
      const b = segCoords[i - 1];
      if (Math.abs(a.ix - b.ix) <= 1.2 && Math.abs(a.iy - b.iy) <= 1.2) {
        const t = segCoords.length > 1 ? i / (segCoords.length - 1) : 0;
        const pad = 3.1 * cellScale;
        const minX = m.boardX + Math.min(a.ix, b.ix) * cellPx + pad;
        const minY = m.boardY + Math.min(a.iy, b.iy) * cellPx + pad;
        const spanW = Math.abs(a.ix - b.ix) * cellPx + (cellPx - pad * 2);
        const spanH = Math.abs(a.iy - b.iy) * cellPx + (cellPx - pad * 2);
        ctx.fillStyle = t < 0.45 ? '#10B981' : '#059669';
        drawRoundedRect(ctx, minX, minY, spanW, spanH, 6 * cellScale);
        ctx.fill();
      }
    }

    // Glowing emerald serpent segments (tail -> head so head renders on top)
    for (let i = segCoords.length - 1; i >= 0; i -= 1) {
      const { ix, iy } = segCoords[i];
      const isHead = i === 0;
      const pad = (isHead ? 1.4 : 2.4) * cellScale;
      const size = cellPx - pad * 2;
      const px = m.boardX + ix * cellPx + pad;
      const py = m.boardY + iy * cellPx + pad;

      if (isHead) {
        ctx.fillStyle = dark ? 'rgba(52, 211, 153, 0.24)' : 'rgba(16, 185, 129, 0.2)';
        ctx.beginPath();
        ctx.arc(
          m.boardX + (ix + 0.5) * cellPx,
          m.boardY + (iy + 0.5) * cellPx,
          cellPx * 0.58,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      const t = segCoords.length > 1 ? i / (segCoords.length - 1) : 0;
      ctx.fillStyle = isHead
        ? '#34D399'
        : t < 0.4
          ? '#10B981'
          : t < 0.75
            ? '#059669'
            : '#047857';
      drawRoundedRect(ctx, px, py, size, size, (isHead ? 8 : 6.5) * cellScale);
      ctx.fill();

      // Subtle mint dorsal sheen on head & upper segments
      if (i < Math.min(8, segCoords.length)) {
        ctx.fillStyle = isHead ? 'rgba(209, 250, 229, 0.34)' : 'rgba(167, 243, 208, 0.18)';
        const sheenInset = 3.2 * cellScale;
        drawRoundedRect(
          ctx,
          px + sheenInset,
          py + sheenInset * 0.75,
          Math.max(2, size - sheenInset * 2),
          Math.max(2, size * 0.34),
          3 * cellScale
        );
        ctx.fill();
      }

      if (isHead) {
        const cx = m.boardX + ix * cellPx + cellPx / 2;
        const cy = m.boardY + iy * cellPx + cellPx / 2;
        const eyeOffset = 4.3 * cellScale;
        const eyeSide = 3.2 * cellScale;
        let e1x = cx + eyeSide;
        let e1y = cy - eyeOffset;
        let e2x = cx + eyeSide;
        let e2y = cy + eyeOffset;
        if (curr.direction === 'left') {
          e1x = cx - eyeSide;
          e2x = cx - eyeSide;
        } else if (curr.direction === 'up') {
          e1x = cx - eyeOffset;
          e1y = cy - eyeSide;
          e2x = cx + eyeOffset;
          e2y = cy - eyeSide;
        } else if (curr.direction === 'down') {
          e1x = cx - eyeOffset;
          e1y = cy + eyeSide;
          e2x = cx + eyeOffset;
          e2y = cy + eyeSide;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(e1x, e1y, 2.6 * cellScale, 0, Math.PI * 2);
        ctx.arc(e2x, e2y, 2.6 * cellScale, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#071A14';
        ctx.beginPath();
        ctx.arc(e1x, e1y, 1.3 * cellScale, 0, Math.PI * 2);
        ctx.arc(e2x, e2y, 1.3 * cellScale, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ECFDF5';
        ctx.beginPath();
        ctx.arc(e1x - 0.5 * cellScale, e1y - 0.5 * cellScale, 0.55 * cellScale, 0, Math.PI * 2);
        ctx.arc(e2x - 0.5 * cellScale, e2y - 0.5 * cellScale, 0.55 * cellScale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eat particle burst
    if (particlesRef.current.length > 0) {
      const nextParticles = [];
      for (const p of particlesRef.current) {
        p.gx += p.gvx;
        p.gy += p.gvy;
        p.alpha -= 0.045;
        if (p.alpha > 0.05) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(m.boardX + p.gx * cellPx, m.boardY + p.gy * cellPx, p.radiusRatio * cellPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles;
    }

    ctx.restore();
  }, []);

  // Size canvas cleanly to full stage viewport in fullscreen mode (preserving 384x384 in inline/jsdom)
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
          boardSize: CANVAS_SIZE,
          cellPx: CELL_PX,
        };
        if (canvas.width !== CANVAS_SIZE) canvas.width = CANVAS_SIZE;
        if (canvas.height !== CANVAS_SIZE) canvas.height = CANVAS_SIZE;
        drawFrame(typeof performance !== 'undefined' ? performance.now() : Date.now(), 1);
        return;
      }

      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
      const isPortraitMobile = h > w * 1.15 && w < 768;
      const reservedTop = isPortraitMobile ? 88 : 16;
      const reservedBottom = isPortraitMobile ? 166 : 16;
      const availH = Math.max(220, h - reservedTop - reservedBottom);
      const availW = Math.max(220, w - (w < 768 ? 16 : 24));
      const boardSize = Math.floor(Math.min(availW, availH));
      const boardX = Math.floor((w - boardSize) / 2);
      const boardY = isPortraitMobile
        ? Math.max(reservedTop, Math.floor(reservedTop + (availH - boardSize) / 2))
        : Math.floor((h - boardSize) / 2);

      canvasMetricsRef.current = {
        cssW: w,
        cssH: h,
        boardX,
        boardY,
        boardSize,
        cellPx: boardSize / SNAKE_GRID_SIZE,
      };
      const targetW = Math.max(1, Math.round(w * dpr));
      const targetH = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== targetW) canvas.width = targetW;
      if (canvas.height !== targetH) canvas.height = targetH;
      drawFrame(typeof performance !== 'undefined' ? performance.now() : Date.now(), 1);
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
    drawFrame(typeof performance !== 'undefined' ? performance.now() : Date.now(), 1);
  }, [drawFrame, gameState]);

  useEffect(() => {
    if (gameState.status !== 'playing' || isCountingDown || !isFullscreen) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return undefined;
    }

    lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const loop = (ts) => {
      const now = typeof ts === 'number' ? ts : Date.now();
      const curr = stateRef.current;
      if (curr.status !== 'playing' || isCountingDownRef.current || !isFullscreenRef.current) return;

      const tickMs = getTickIntervalMs(curr);
      if (now - lastStepAtRef.current >= tickMs) {
        lastStepAtRef.current = now;
        prevSnakeRef.current = curr.snake;
        const res = stepSnake(curr);
        stateRef.current = res.state;
        setGameState(res.state);

        if (res.ate) {
          const isBonus = res.ate.type === 'bonus';
          playEatFruitSound(isBonus, res.state.applesEaten);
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
  }, [drawFrame, gameState.status, handleFinishRun, isCountingDown, isFullscreen, spawnEatParticles]);

  const beginFromReady = useCallback(() => {
    const curr = stateRef.current;
    playClickSound();
    cancelCountdown();
    prevSnakeRef.current = curr.snake;
    particlesRef.current = [];
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    setIsNewBest(false);
    setGameState((prev) => ({ ...prev, status: 'playing' }));
    enterFullscreen();
    trackGameStarted({ gameId: 'snake-zen', mode: curr.mode, restart: false });
  }, [cancelCountdown, enterFullscreen]);

  const startRun = useCallback(
    (targetMode = stateRef.current.mode) => {
      playClickSound();
      cancelCountdown();
      const fresh = {
        ...createSnakeState(targetMode),
        status: 'playing',
      };
      prevSnakeRef.current = fresh.snake;
      particlesRef.current = [];
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      setIsNewBest(false);
      setGameState(fresh);
      enterFullscreen();
      trackGameStarted({ gameId: 'snake-zen', mode: targetMode, restart: true });
    },
    [cancelCountdown, enterFullscreen]
  );

  const handleEndGame = useCallback(() => {
    playClickSound();
    cancelCountdown();
    const fresh = createSnakeState(stateRef.current.mode);
    prevSnakeRef.current = fresh.snake;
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
    if (st === 'gameover' || st === 'won') {
      handleEndGame();
      return;
    }
    if (st === 'playing') {
      setGameState((prev) => ({ ...prev, status: 'paused' }));
    }
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen, handleEndGame]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    cancelCountdown();
    const curr = stateRef.current;
    if (curr.status === 'ready') {
      beginFromReady();
      return;
    }
    lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setGameState((prev) => (prev.status === 'paused' ? { ...prev, status: 'playing' } : prev));
    enterFullscreen();
  }, [beginFromReady, cancelCountdown, enterFullscreen]);

  const handleModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode === stateRef.current.mode && stateRef.current.status === 'ready') return;
      playClickSound();
      cancelCountdown();
      const fresh = createSnakeState(nextMode);
      prevSnakeRef.current = fresh.snake;
      particlesRef.current = [];
      gameOverRecordedRef.current = false;
      setIsNewBest(false);
      setGameState(fresh);
    },
    [cancelCountdown]
  );

  const handleResumeFromPauseOverlay = useCallback(() => {
    lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setGameState((prev) => (prev.status === 'paused' ? { ...prev, status: 'playing' } : prev));
    startCountdown();
  }, [startCountdown]);

  const togglePause = useCallback(() => {
    const curr = stateRef.current;
    if (!isFullscreenRef.current && curr.status !== 'playing') return;
    if (curr.status === 'playing') {
      playClickSound();
      cancelCountdown();
      setGameState((prev) => ({ ...prev, status: 'paused' }));
    } else if (curr.status === 'paused') {
      playClickSound();
      lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setGameState((prev) => ({ ...prev, status: 'playing' }));
      startCountdown();
    } else if (curr.status === 'ready') {
      beginFromReady();
    }
  }, [beginFromReady, cancelCountdown, startCountdown]);

  const handleDirectionInput = useCallback(
    (dir) => {
      if (!isFullscreenRef.current) return;
      const curr = stateRef.current;
      if (curr.status === 'gameover' || curr.status === 'won' || curr.status === 'paused') return;

      if (curr.status === 'ready') {
        startedAtRef.current = Date.now();
        gameOverRecordedRef.current = false;
        completionTrackedRef.current = false;
        const queued = queueDirection(curr, dir);
        setGameState({ ...queued, status: 'playing' });
        requestAutoFullscreen();
        trackGameStarted({ gameId: 'snake-zen', mode: curr.mode, restart: false });
        return;
      }

      setGameState((prev) => queueDirection(prev, dir));
    },
    [requestAutoFullscreen]
  );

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
    if (Math.max(absX, absY) < 20) return;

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
    lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setGameState(revived);
    startCountdown();
    trackUsageAction('snake_zen_revived', {
      mode: revived.mode,
      score: revived.score,
      revive_count: revived.reviveCount || 1,
    });
  }, [cancelCountdown, rewarded, startCountdown]);

  const modeCfg = getSnakeMode(gameState.mode);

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
            description="Glide across a 16×16 board, eat red apples and golden bonus fruit, and build your streak."
          />

          {/* 16x16 Smooth Canvas Stage inside GamePlayArena */}
          <GamePlayArena
            gameId="snake-zen"
            active={isFullscreen}
            requireFullscreen={true}
            paused={gameState.status === 'paused'}
            ended={gameState.status === 'gameover' || gameState.status === 'won'}
            overlayControls={true}
            title="Snake Zen"
            musicMood="arcade"
            musicPlaying={isFullscreen && gameState.status === 'playing'}
            metrics={[
              { label: 'Score', value: gameState.score },
              { label: 'Apples', value: gameState.applesEaten },
            ]}
            onStartFullscreen={handleResumeFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            headerActions={
              isFullscreen ? (
                <div className="flex items-center gap-1.5">
                  <div
                    className="inline-flex items-center gap-0.5 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none p-0.5"
                    role="tablist"
                    aria-label="Snake Zen modes"
                  >
                    {Object.values(SNAKE_MODES).map((m) => {
                      const active = gameState.mode === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-testid={`snake-mode-${m.key}`}
                          onClick={() => handleModeSwitch(m.key)}
                          className={`inline-flex h-7 items-center gap-1 rounded-full md:rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                              : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                          }`}
                        >
                          {m.key === 'classic' ? (
                            <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <Leaf className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span className="hidden sm:inline">{m.label}</span>
                          <span className="sm:hidden">{m.key === 'classic' ? 'Walls' : 'Zen'}</span>
                        </button>
                      );
                    })}
                  </div>
                  {(gameState.status === 'playing' || gameState.status === 'paused') && (
                    <button
                      type="button"
                      data-testid="snake-arena-pause-btn"
                      onClick={togglePause}
                      className="inline-flex h-8 items-center gap-1 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:bg-paper-card md:dark:bg-graphite-card md:backdrop-blur-none md:shadow-none px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                    >
                      {gameState.status === 'paused' ? 'Resume' : 'Pause'}
                    </button>
                  )}
                </div>
              ) : null
            }
            controls={
              gameState.status === 'playing' ? (
              <div
                data-testid="snake-dpad-controls"
                className={`flex flex-col items-center gap-2 pt-1 ${
                  isFullscreen ? 'pointer-events-auto md:hidden' : ''
                }`}
              >
                <div className="grid grid-cols-3 gap-2 w-[186px] rounded-2xl border border-emerald-500/25 dark:border-emerald-400/25 bg-paper-card/45 dark:bg-[#0B1E1B]/55 p-1.5 backdrop-blur-md">
                  <div />
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('up')}
                    data-testid="snake-dpad-up"
                    aria-label="Steer snake up"
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-emerald-600/35 dark:border-emerald-400/35 text-paper-ink dark:text-emerald-100 transition-all hover:border-emerald-500/65 active:scale-95 active:bg-emerald-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-[#102924]/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowUp className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('left')}
                    data-testid="snake-dpad-left"
                    aria-label="Steer snake left"
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-emerald-600/35 dark:border-emerald-400/35 text-paper-ink dark:text-emerald-100 transition-all hover:border-emerald-500/65 active:scale-95 active:bg-emerald-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-[#102924]/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('down')}
                    data-testid="snake-dpad-down"
                    aria-label="Steer snake down"
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-emerald-600/35 dark:border-emerald-400/35 text-paper-ink dark:text-emerald-100 transition-all hover:border-emerald-500/65 active:scale-95 active:bg-emerald-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-[#102924]/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowDown className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('right')}
                    data-testid="snake-dpad-right"
                    aria-label="Steer snake right"
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-emerald-600/35 dark:border-emerald-400/35 text-paper-ink dark:text-emerald-100 transition-all hover:border-emerald-500/65 active:scale-95 active:bg-emerald-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-[#102924]/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                {!isFullscreen && (
                  <p className="text-[11px] text-paper-muted dark:text-graphite-muted text-center">
                    Swipe board, tap arrows, or press <kbd className="font-mono">WASD</kbd> / Arrows ·{' '}
                    <kbd className="font-mono">Space</kbd> / <kbd className="font-mono">P</kbd> to pause
                  </p>
                )}
              </div>
              ) : null
            }
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'relative' : ''}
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
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              style={{ touchAction: 'none' }}
              className={`relative mx-auto overflow-hidden bg-paper-surface dark:bg-graphite-surface sb-play-surface touch-none overscroll-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0 md:w-[min(82vw,66dvh)] md:max-w-[640px] md:h-auto md:aspect-square md:rounded-2xl md:border-2 md:border-paper-border md:dark:border-graphite-border'
                  : 'w-full max-w-[384px] aspect-square rounded-2xl border-2 border-paper-border dark:border-graphite-border'
              }`}
            >
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              data-testid="snake-canvas"
              aria-label="Snake Zen 16 by 16 game board"
              className="block w-full h-full"
            />

            {/* Ready Intro Overlay */}
            {gameState.status === 'ready' && (
              <GameIntroOverlay
                gameId="snake-zen"
                testId="snake-ready-overlay"
                startTestId="snake-start-btn"
                startLabel="Start Run"
                heading="Ready to glide"
                objective="Guide the emerald snake across the 16x16 board to collect apples and bonus orbs."
                controlsHint="Swipe or use D-pad on mobile · Arrow keys or WASD on desktop · P to pause"
                surface="dark"
                onStart={beginFromReady}
              />
            )}

            {/* Paused Overlay */}
            {gameState.status === 'paused' && (
              <GamePauseOverlay
                gameId="snake-zen"
                testId="snake-paused-overlay"
                resumeTestId="snake-resume-btn"
                restartTestId="snake-pause-restart-btn"
                onResume={handleResumeFromPauseOverlay}
                onRestart={() => {
                  cancelCountdown();
                  startRun(gameState.mode);
                }}
                surface="dark"
              />
            )}

            {/* 3 -> 2 -> 1 -> GO! Resume Countdown Overlay */}
            {isFullscreen && isCountingDown && gameState.status === 'playing' && (
              <GameCountdownOverlay
                step={countdownStep}
                progressFraction={countdownProgress}
                testId="snake-countdown-overlay"
                valueTestId="snake-countdown-value"
              />
            )}
            </div>

            {/* Game Over / Board Full Win Overlay */}
            {isFullscreen && (gameState.status === 'gameover' || gameState.status === 'won') && (() => {
              const snakeShare = buildSnakeShareMoment(gameState, { isNewBest });
              const headline =
                gameState.status === 'won'
                  ? 'Board cleared'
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
                    isNewBest={isNewBest}
                    newBestTestId="snake-new-best"
                    xpEarned={gameState.score > 0 ? 15 : 5}
                    highlights={[
                      { label: 'Apples', value: `${gameState.applesEaten} apples` },
                      { label: 'Length', value: `Length ${gameState.snake.length}` },
                      { label: 'Mode', value: gameState.mode === 'classic' ? 'Walls' : 'Zen Wrap' },
                    ]}
                    onRevive={gameState.status === 'gameover' ? handleReviveRun : null}
                    reviveTestId="snake-revive-btn"
                    reviveLabel="Revive Run"
                    playAgainTestId="snake-play-again-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={() => {
                      cancelCountdown();
                      startRun(gameState.mode);
                    }}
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
            goal="Guide the snake around the 16x16 board to eat red apples and golden bonus fruit without running into your own tail or the walls in Classic mode."
            controls={[
              { label: 'Steer', value: 'Arrow keys, WASD, swipe on the board, or tap the D-pad' },
              { label: 'Pause or resume', value: 'Space, P, or the Pause button' },
              { label: 'Modes', value: 'Zen Wrap edges loop around; Classic Walls add solid borders and 1.5x points' },
            ]}
            tips={[
              'Every 5 apples spawns a temporary golden fruit worth extra points.',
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
