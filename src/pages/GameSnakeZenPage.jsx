import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Film,
  Flame,
  Gamepad2,
  Leaf,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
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

const CROSS_GAMES = [
  { id: 'hub', label: 'All Games', href: '/' },
  { id: '2048', label: '2048 Chill', href: '/games/2048/' },
  { id: 'word-sprint', label: 'Word Sprint', href: '/games/word-sprint/' },
  { id: 'color-tile', label: 'Color Tile', href: '/color-tile/' },
  { id: 'block-fit', label: 'Block Fit', href: '/games/block-fit/' },
  { id: 'tile-match', label: 'Tile Match', href: '/games/tile-match/' },
  { id: 'memory-pulse', label: 'Memory Pulse', href: '/games/memory-pulse/' },
  { id: 'reaction-tap', label: 'Reaction Tap', href: '/games/reaction-tap/' },
];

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
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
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

    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const rec = recordGameResult({
      gameId: 'snake-zen',
      score: endedState.score,
      label: `${endedState.score} pts`,
      xpEarned: endedState.score > 0 ? 15 : 5,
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
    ctx.fillStyle = dark ? '#191B20' : '#FCFBF8';
    ctx.fillRect(0, 0, m.cssW, m.cssH);

    // Subtle playfield frame when canvas fills edge-to-edge screen
    if (m.cssW !== m.boardSize || m.cssH !== m.boardSize) {
      ctx.strokeStyle =
        curr.mode === 'classic'
          ? dark
            ? 'rgba(82, 183, 136, 0.42)'
            : 'rgba(45, 106, 79, 0.35)'
          : dark
            ? 'rgba(255, 255, 255, 0.14)'
            : 'rgba(31, 36, 33, 0.14)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, m.boardX - 2, m.boardY - 2, m.boardSize + 4, m.boardSize + 4, 14);
      ctx.stroke?.();
    }

    // Subtle studio dot grid
    ctx.fillStyle = dark ? 'rgba(156, 161, 174, 0.14)' : 'rgba(93, 96, 107, 0.14)';
    for (let gy = 0; gy < SNAKE_GRID_SIZE; gy += 1) {
      for (let gx = 0; gx < SNAKE_GRID_SIZE; gx += 1) {
        ctx.beginPath();
        ctx.arc(m.boardX + (gx + 0.5) * cellPx, m.boardY + (gy + 0.5) * cellPx, 1.2 * cellScale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const pulsePhase = (nowTs || 0) * 0.006;

    // Regular pulsing apple
    if (curr.food) {
      const fx = m.boardX + (curr.food.x + 0.5) * cellPx;
      const fy = m.boardY + (curr.food.y + 0.5) * cellPx;
      const pulseR = cellPx * 0.34 + Math.sin(pulsePhase) * 1.3 * cellScale;
      ctx.fillStyle = 'rgba(229, 72, 77, 0.18)';
      ctx.beginPath();
      ctx.arc(fx, fy, pulseR + 3.5 * cellScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E5484D';
      ctx.beginPath();
      ctx.arc(fx, fy, pulseR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2F9E66';
      ctx.beginPath();
      ctx.ellipse(fx + 2 * cellScale, fy - pulseR + 1 * cellScale, 3.2 * cellScale, 1.8 * cellScale, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Golden bonus fruit every 5 apples
    if (curr.bonusFood) {
      const bx = m.boardX + (curr.bonusFood.x + 0.5) * cellPx;
      const by = m.boardY + (curr.bonusFood.y + 0.5) * cellPx;
      const bonusR = cellPx * 0.38 + Math.sin(pulsePhase * 1.6) * 1.8 * cellScale;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.beginPath();
      ctx.arc(bx, by, bonusR + 4.5 * cellScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(bx, by, bonusR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(bx - 2.2 * cellScale, by - 2.2 * cellScale, 2.1 * cellScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interpolated emerald snake segments (tail -> head so head renders on top)
    for (let i = curr.snake.length - 1; i >= 0; i -= 1) {
      const seg = curr.snake[i];
      const prevSeg = prevSnake[i] || seg;
      const wrapped = Math.abs(seg.x - prevSeg.x) > 1 || Math.abs(seg.y - prevSeg.y) > 1;
      const ix = wrapped ? seg.x : prevSeg.x + (seg.x - prevSeg.x) * alpha;
      const iy = wrapped ? seg.y : prevSeg.y + (seg.y - prevSeg.y) * alpha;

      const isHead = i === 0;
      const pad = (isHead ? 1.5 : 2.5) * cellScale;
      const size = cellPx - pad * 2;
      const px = m.boardX + ix * cellPx + pad;
      const py = m.boardY + iy * cellPx + pad;

      const t = curr.snake.length > 1 ? i / (curr.snake.length - 1) : 0;
      ctx.fillStyle = isHead
        ? '#10B981'
        : t < 0.5
          ? '#16A34A'
          : '#15803D';
      drawRoundedRect(ctx, px, py, size, size, (isHead ? 7 : 6) * cellScale);
      ctx.fill();

      if (isHead) {
        const cx = m.boardX + ix * cellPx + cellPx / 2;
        const cy = m.boardY + iy * cellPx + cellPx / 2;
        const eyeOffset = 4.2 * cellScale;
        const eyeSide = 3 * cellScale;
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
        ctx.arc(e1x, e1y, 2.4 * cellScale, 0, Math.PI * 2);
        ctx.arc(e2x, e2y, 2.4 * cellScale, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#18191D';
        ctx.beginPath();
        ctx.arc(e1x, e1y, 1.15 * cellScale, 0, Math.PI * 2);
        ctx.arc(e2x, e2y, 1.15 * cellScale, 0, Math.PI * 2);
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
      const reservedTop = isPortraitMobile ? 54 : 16;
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
    if (gameState.status !== 'playing' || !isFullscreen) {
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
      if (curr.status !== 'playing' || !isFullscreenRef.current) return;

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
  }, [drawFrame, gameState.status, handleFinishRun, isFullscreen, spawnEatParticles]);

  const beginFromReady = useCallback(() => {
    const curr = stateRef.current;
    playClickSound();
    prevSnakeRef.current = curr.snake;
    particlesRef.current = [];
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    setIsNewBest(false);
    setGameState((prev) => ({ ...prev, status: 'playing' }));
    enterFullscreen();
    trackGameStarted({ gameId: 'snake-zen', mode: curr.mode, restart: false });
  }, [enterFullscreen]);

  const startRun = useCallback(
    (targetMode = stateRef.current.mode) => {
      playClickSound();
      const fresh = {
        ...createSnakeState(targetMode),
        status: 'playing',
      };
      prevSnakeRef.current = fresh.snake;
      particlesRef.current = [];
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      setIsNewBest(false);
      setGameState(fresh);
      enterFullscreen();
      trackGameStarted({ gameId: 'snake-zen', mode: targetMode, restart: true });
    },
    [enterFullscreen]
  );

  const handleExitFullscreen = useCallback(() => {
    if (stateRef.current.status === 'playing') {
      setGameState((prev) => ({ ...prev, status: 'paused' }));
    }
    exitFullscreen();
  }, [exitFullscreen]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    const curr = stateRef.current;
    if (curr.status === 'ready') {
      beginFromReady();
      return;
    }
    lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setGameState((prev) => (prev.status === 'paused' ? { ...prev, status: 'playing' } : prev));
    enterFullscreen();
  }, [beginFromReady, enterFullscreen]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    const fresh = createSnakeState(stateRef.current.mode);
    prevSnakeRef.current = fresh.snake;
    particlesRef.current = [];
    gameOverRecordedRef.current = false;
    setIsNewBest(false);
    setGameState(fresh);
    exitFullscreen();
  }, [exitFullscreen]);

  const handleModeSwitch = useCallback((nextMode) => {
    if (nextMode === stateRef.current.mode && stateRef.current.status === 'ready') return;
    playClickSound();
    const fresh = createSnakeState(nextMode);
    prevSnakeRef.current = fresh.snake;
    particlesRef.current = [];
    gameOverRecordedRef.current = false;
    setIsNewBest(false);
    setGameState(fresh);
  }, []);

  const togglePause = useCallback(() => {
    const curr = stateRef.current;
    if (!isFullscreenRef.current && curr.status !== 'playing') return;
    if (curr.status === 'playing') {
      playClickSound();
      setGameState((prev) => ({ ...prev, status: 'paused' }));
    } else if (curr.status === 'paused') {
      playClickSound();
      lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setGameState((prev) => ({ ...prev, status: 'playing' }));
    } else if (curr.status === 'ready') {
      beginFromReady();
    }
  }, [beginFromReady]);

  const handleDirectionInput = useCallback(
    (dir) => {
      if (!isFullscreenRef.current) return;
      const curr = stateRef.current;
      if (curr.status === 'gameover' || curr.status === 'won' || curr.status === 'paused') return;

      if (curr.status === 'ready') {
        startedAtRef.current = Date.now();
        gameOverRecordedRef.current = false;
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
    if (curr.status !== 'gameover' || curr.revivedUsed) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'snake_revive',
      streak: curr.applesEaten,
    });
    if (!res?.granted) return;

    const revived = reviveSnakeState(stateRef.current);
    prevSnakeRef.current = revived.snake;
    gameOverRecordedRef.current = false;
    lastStepAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setGameState(revived);
    trackUsageAction('snake_zen_revived', { mode: revived.mode, score: revived.score });
  }, [rewarded]);

  const modeCfg = getSnakeMode(gameState.mode);

  return (
    <AppShell
      routeKey="game-snake-zen"
      contentGroup="study_break_snake_zen"
      gameId="snake-zen"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: gameState.score || bestScore, streak: gameState.applesEaten }}
    >
      <div className="space-y-4">
        <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          {/* Header & HUD */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div>
              <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
                Snake Zen
              </h1>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                {modeCfg.description} · Golden fruit spawns every 5 apples.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                data-testid="snake-score-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Score
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{gameState.score}</div>
              </div>

              <div
                data-testid="snake-apples-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  <Flame className="h-3 w-3 text-rose-500" aria-hidden="true" />
                  <span>Apples</span>
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{gameState.applesEaten}</div>
              </div>

              <div
                data-testid="snake-best-badge"
                className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-center"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  <Trophy className="h-3 w-3" aria-hidden="true" />
                  <span>Best</span>
                </div>
                <div className="font-mono text-sm font-medium tabular-nums text-emerald-800 dark:text-emerald-300">
                  {bestScore}
                </div>
              </div>
            </div>
          </div>

          {/* Mode Pills & Pause/Restart Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-1"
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
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                        : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                    }`}
                  >
                    {m.key === 'classic' ? (
                      <Zap className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Leaf className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(gameState.status === 'playing' || gameState.status === 'paused') && (
                <button
                  type="button"
                  data-testid="snake-pause-btn"
                  onClick={togglePause}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
                >
                  {gameState.status === 'paused' ? (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                data-testid="snake-restart-btn"
                onClick={() => (gameState.status === 'ready' ? beginFromReady() : startRun(gameState.mode))}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3.5 py-1.5 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{gameState.status === 'ready' ? 'Start Run' : 'Restart'}</span>
              </button>

              <button
                type="button"
                data-testid="snake-fullscreen-btn"
                onClick={handleResumeFullscreen}
                aria-label="Enter Full Screen"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Full Screen</span>
              </button>
            </div>
          </div>

          {/* 16x16 Smooth Canvas Stage inside GamePlayArena */}
          <GamePlayArena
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
              gameState.status === 'playing' || gameState.status === 'paused' ? (
                <button
                  type="button"
                  data-testid="snake-arena-pause-btn"
                  onClick={togglePause}
                  className="inline-flex h-9 md:h-8 items-center gap-1 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:bg-paper-card md:dark:bg-graphite-card md:backdrop-blur-none md:shadow-none px-3 md:px-2.5 py-1 text-xs font-medium"
                >
                  {gameState.status === 'paused' ? 'Resume' : 'Pause'}
                </button>
              ) : null
            }
            controls={
              <div
                data-testid="snake-dpad-controls"
                className={`flex flex-col items-center gap-2 pt-1 ${
                  isFullscreen ? 'pointer-events-auto md:hidden' : ''
                }`}
              >
                <div className="grid grid-cols-3 gap-2 w-full max-w-[180px]">
                  <div />
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('up')}
                    data-testid="snake-dpad-up"
                    aria-label="Steer snake up"
                    className={`inline-flex h-12 items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('left')}
                    data-testid="snake-dpad-left"
                    aria-label="Steer snake left"
                    className={`inline-flex h-12 items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('down')}
                    data-testid="snake-dpad-down"
                    aria-label="Steer snake down"
                    className={`inline-flex h-12 items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectionInput('right')}
                    data-testid="snake-dpad-right"
                    aria-label="Steer snake right"
                    className={`inline-flex h-12 items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {!isFullscreen && (
                  <p className="text-[11px] text-paper-muted dark:text-graphite-muted text-center">
                    Swipe board, tap arrows, or press <kbd className="font-mono">WASD</kbd> / Arrows ·{' '}
                    <kbd className="font-mono">Space</kbd> / <kbd className="font-mono">P</kbd> to pause
                  </p>
                )}
              </div>
            }
            onExit={handleExitFullscreen}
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

            {/* Ready Overlay */}
            {gameState.status === 'ready' && (
              <div
                data-testid="snake-ready-overlay"
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper-card/75 dark:bg-graphite-card/80 backdrop-blur-[2px] p-5 text-center"
              >
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  {modeCfg.label} · 16×16
                </span>
                <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                  Ready to glide
                </h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted max-w-[240px]">
                  Press Arrow keys or WASD, swipe, or tap Start Run. Golden fruit spawns every 5 apples.
                </p>
                <button
                  type="button"
                  data-testid="snake-start-btn"
                  onClick={beginFromReady}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Start Run</span>
                </button>
              </div>
            )}

            {/* Paused Overlay */}
            {gameState.status === 'paused' && (
              <div
                data-testid="snake-paused-overlay"
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper-card/85 dark:bg-graphite-card/88 backdrop-blur-sm p-5 text-center"
              >
                <h2 className="font-display text-xl font-medium">Paused</h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Press Space, P, or Resume to continue
                </p>
                <button
                  type="button"
                  data-testid="snake-resume-btn"
                  onClick={togglePause}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Resume</span>
                </button>
              </div>
            )}

            {/* Game Over / Board Full Win Overlay */}
            {(gameState.status === 'gameover' || gameState.status === 'won') && (
              <div
                data-testid="snake-gameover-overlay"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-paper-card/92 dark:bg-graphite-card/92 backdrop-blur-sm p-5 text-center"
              >
                {isNewBest && (
                  <span
                    data-testid="snake-new-best"
                    className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                  >
                    New personal best
                  </span>
                )}
                <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                  {gameState.status === 'won'
                    ? 'Board cleared'
                    : gameState.reason === 'wall'
                      ? 'Wall impact'
                      : 'Tangled tail'}
                </h2>
                <div className="font-mono text-sm font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                  {gameState.score} pts · {gameState.applesEaten} apples · Length {gameState.snake.length}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {gameState.status === 'gameover' && !gameState.revivedUsed && (
                    <button
                      type="button"
                      data-testid="snake-revive-btn"
                      onClick={handleReviveRun}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
                    >
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revive Run</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="snake-play-again-btn"
                    onClick={() => startRun(gameState.mode)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play Again</span>
                  </button>
                </div>
              </div>
            )}
            </div>
          </GamePlayArena>
        </section>

        <GameLeaderboard gameId="snake-zen" gameName="Snake Zen" auth={auth} localBest={bestScore} />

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

        {/* Cross-Game Quick Switch */}
        <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-paper-muted dark:text-graphite-muted">
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>More quiet games:</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CROSS_GAMES.map((game) => (
              <a
                key={game.id}
                href={game.href}
                onClick={() =>
                  trackUsageAction('cross_game_clicked', {
                    from_game: 'snake_zen',
                    to_game: game.id,
                  })
                }
                className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40 dark:hover:border-graphite-ink/40"
              >
                {game.label}
              </a>
            ))}
          </div>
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
