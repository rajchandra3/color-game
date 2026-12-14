import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Compass,
  Gem,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useTheme } from '../hooks/useTheme.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
import {
  LANE_WIDTH,
  RUNNER_MODES,
  SPAWN_Z,
  createRunnerState,
  getRunnerMode,
  stepRunnerSimulation,
  switchRunnerLane,
  triggerRunnerJump,
} from '../services/games/cubeRunner3DEngine.js';
import { CubeRunner3DScene, isWebGLAvailable } from '../scene/CubeRunner3DScene.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playClickSound,
  playEatFruitSound,
  playLossSound,
  playTilePressSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_cube_runner_3d_best';
const FALLBACK_WIDTH = 520;
const FALLBACK_HEIGHT = 340;

const CROSS_GAMES = [
  { id: 'hub', label: 'All Games', href: '/' },
  { id: 'snake-zen', label: 'Snake Zen', href: '/games/snake-zen/' },
  { id: '2048', label: '2048 Chill', href: '/games/2048/' },
  { id: 'stack-tower-3d', label: 'Stack Tower 3D', href: '/games/stack-tower-3d/' },
  { id: 'marble-tilt-3d', label: 'Marble Tilt 3D', href: '/games/marble-tilt-3d/' },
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
    const raw = profile?.bestScores?.['cube-runner-3d'];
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

export function projectRunner2D(worldX, worldY, worldZ, width = FALLBACK_WIDTH, height = FALLBACK_HEIGHT) {
  const depth = Math.max(2.5, 6 - worldZ);
  const scale = 6 / depth;
  const horizonY = height * 0.28;
  const floorSpan = height * 0.62;
  const screenX = width / 2 + worldX * 42 * scale;
  const baseScreenY = horizonY + floorSpan * scale;
  const screenY = baseScreenY - worldY * 44 * scale;
  return { x: screenX, y: screenY, baseY: baseScreenY, scale };
}

function draw2DFallbackFrame(ctx, state, isDark, particles) {
  const w = FALLBACK_WIDTH;
  const h = FALLBACK_HEIGHT;
  const horizonY = h * 0.28;

  // Sky / backdrop
  ctx.fillStyle = isDark ? '#1E211E' : '#F3EFE6';
  ctx.fillRect(0, 0, w, h);

  // Horizon hairline
  ctx.strokeStyle = isDark ? '#323832' : '#E4DDD0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w, horizonY);
  ctx.stroke();

  // Perspective 3-lane runway trapezoid
  const farLeft = projectRunner2D(-LANE_WIDTH * 1.65, 0, SPAWN_Z, w, h);
  const farRight = projectRunner2D(LANE_WIDTH * 1.65, 0, SPAWN_Z, w, h);
  const nearLeft = projectRunner2D(-LANE_WIDTH * 1.65, 0, 2, w, h);
  const nearRight = projectRunner2D(LANE_WIDTH * 1.65, 0, 2, w, h);

  ctx.fillStyle = isDark ? '#242824' : '#FBF9F5';
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.closePath();
  ctx.fill();

  // Lane divider lines
  ctx.strokeStyle = isDark ? '#3B443B' : '#D4CBB8';
  ctx.lineWidth = 1.5;
  for (const divX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
    const pFar = projectRunner2D(divX, 0, SPAWN_Z, w, h);
    const pNear = projectRunner2D(divX, 0, 2, w, h);
    ctx.beginPath();
    ctx.moveTo(pFar.x, pFar.y);
    ctx.lineTo(pNear.x, pNear.y);
    ctx.stroke();
  }

  // Sort obstacles + collectibles back-to-front
  const drawList = [
    ...(state.obstacles || []).map((o) => ({ kind: 'obs', item: o })),
    ...(state.collectibles || []).map((c) => ({ kind: 'prism', item: c })),
  ].sort((a, b) => a.item.z - b.item.z);

  for (const entry of drawList) {
    const { item } = entry;
    if (item.z < SPAWN_Z || item.z > 4) continue;
    const x = item.lane * LANE_WIDTH;

    if (entry.kind === 'obs') {
      const p = projectRunner2D(x, 0, item.z, w, h);
      const boxW = (item.kind === 'hurdle' ? 1.65 : 1.3) * 42 * p.scale;
      const boxH = item.height * 44 * p.scale;
      ctx.fillStyle = item.kind === 'hurdle'
        ? (isDark ? '#E5484D' : '#C85A32')
        : (isDark ? '#D97706' : '#C28840');
      ctx.fillRect(p.x - boxW / 2, p.y - boxH, boxW, boxH);
    } else {
      const p = projectRunner2D(x, item.y, item.z, w, h);
      const r = Math.max(4, 15 * p.scale);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r * 0.78, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r * 0.78, p.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Player shadow & emerald cube
  const pPlayer = projectRunner2D(state.playerX, state.playerY, 0, w, h);
  const shadowScale = Math.max(0.45, 1 - state.playerY * 0.22);
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(31,36,33,0.18)';
  ctx.beginPath();
  ctx.ellipse(pPlayer.x, pPlayer.baseY, 19 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const cubeSize = 34 * pPlayer.scale;
  ctx.fillStyle = isDark ? '#52B788' : '#2D6A4F';
  ctx.fillRect(pPlayer.x - cubeSize / 2, pPlayer.y - cubeSize, cubeSize, cubeSize);
  ctx.strokeStyle = isDark ? '#A3E635' : '#1F2421';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pPlayer.x - cubeSize / 2, pPlayer.y - cubeSize, cubeSize, cubeSize);

  // 2D fallback pickup particles
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    ctx.restore();
  }
}

export function GameCubeRunner3DPage({ initialMode = 'zen', initialState = null }) {
  const auth = useAuth();
  const { isDark } = useTheme();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [webglSupported, setWebglSupported] = useState(() => isWebGLAvailable());
  const [gameState, setGameState] = useState(() =>
    initialState || createRunnerState(initialMode === 'sprint' ? 'sprint' : 'zen')
  );
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');

  const webglContainerRef = useRef(null);
  const sceneRef = useRef(null);
  const canvas2DRef = useRef(null);
  const particles2DRef = useRef([]);
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const startedAtRef = useRef(Date.now());
  const gameOverRecordedRef = useRef(false);
  const rafRef = useRef(null);
  const lastFrameTsRef = useRef(0);
  const touchStartRef = useRef(null);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;

  // Mount Three.js scene when WebGL is available
  useEffect(() => {
    if (!webglSupported || !webglContainerRef.current) return undefined;
    try {
      const scene = new CubeRunner3DScene(webglContainerRef.current, { isDark });
      sceneRef.current = scene;
      scene.syncState(stateRef.current);
      return () => {
        scene.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglSupported(false);
      return undefined;
    }
  }, [webglSupported]);

  useEffect(() => {
    sceneRef.current?.setTheme(isDark);
  }, [isDark]);

  // Render 2D fallback canvas whenever state or theme changes
  useEffect(() => {
    sceneRef.current?.syncState(gameState);
    if (webglSupported) return;
    const canvas = canvas2DRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (ctx) {
      draw2DFallbackFrame(ctx, gameState, isDark, particles2DRef.current);
    }
  }, [gameState, isDark, webglSupported]);

  const finishRun = useCallback((endedState) => {
    playLossSound();
    if (gameOverRecordedRef.current) return;
    gameOverRecordedRef.current = true;

    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const rec = recordGameResult({
      gameId: 'cube-runner-3d',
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
      playWinSound(3);
    }

    unlockActionAds({ trigger: 'cube_runner_3d_over' });
    requestInterRunBreak();
    trackGameCompleted({
      gameId: 'cube-runner-3d',
      mode: endedState.mode,
      score: endedState.score,
      durationSec,
      moves: endedState.prisms,
      won: endedState.score >= 100,
      isNewBest: wonNewBest,
      extra: {
        distance_m: Math.round(endedState.distance),
        prisms: endedState.prisms,
        near_misses: endedState.nearMisses,
        reason: endedState.reason || '',
      },
    });
  }, []);

  // Main 60fps simulation loop while playing
  useEffect(() => {
    if (gameState.status !== 'playing' || !isFullscreen) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return undefined;
    }

    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const loop = (ts) => {
      const now = typeof ts === 'number' ? ts : Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      const curr = stateRef.current;
      if (curr.status !== 'playing') return;

      const { state: nextState, events } = stepRunnerSimulation(curr, dt);
      stateRef.current = nextState;
      setGameState(nextState);
      sceneRef.current?.syncState(nextState);

      for (const ev of events) {
        if (ev.type === 'prism') {
          playEatFruitSound(false, nextState.prisms);
          sceneRef.current?.triggerPickupBurst(ev.x, ev.y, ev.z);
          if (!webglSupported) {
            const p = projectRunner2D(ev.x, ev.y, ev.z);
            for (let i = 0; i < 8; i += 1) {
              const ang = (Math.PI * 2 * i) / 8;
              particles2DRef.current.push({
                x: p.x,
                y: p.y,
                vx: Math.cos(ang) * 2.5,
                vy: Math.sin(ang) * 2.5 - 1,
                alpha: 1,
              });
            }
          }
          if (nextState.prisms > 0 && nextState.prisms % 5 === 0) {
            setBurstVariant('combo');
            setBurstTick((t) => t + 1);
          }
        }
      }

      if (!webglSupported && particles2DRef.current.length > 0) {
        particles2DRef.current = particles2DRef.current
          .map((pt) => ({ ...pt, x: pt.x + pt.vx, y: pt.y + pt.vy, alpha: pt.alpha - 0.06 }))
          .filter((pt) => pt.alpha > 0.05);
      }

      if (nextState.score > bestScoreRef.current) {
        setBestScore(nextState.score);
        persistBestScore(nextState.score);
      }

      if (nextState.status === 'gameover') {
        finishRun(nextState);
        return;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [finishRun, gameState.status, isFullscreen, webglSupported]);

  const beginFromReady = useCallback(() => {
    const curr = stateRef.current;
    playClickSound();
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    particles2DRef.current = [];
    setIsNewBest(false);
    setGameState((prev) => ({ ...prev, status: 'playing' }));
    enterFullscreen();
    trackGameStarted({ gameId: 'cube-runner-3d', mode: curr.mode, restart: false });
  }, [enterFullscreen]);

  const startNewRun = useCallback((targetMode = stateRef.current.mode) => {
    playClickSound();
    const fresh = {
      ...createRunnerState(targetMode),
      status: 'playing',
    };
    particles2DRef.current = [];
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    setIsNewBest(false);
    setGameState(fresh);
    resetExitPreference();
    enterFullscreen();
    trackGameStarted({ gameId: 'cube-runner-3d', mode: targetMode, restart: true });
  }, [enterFullscreen, resetExitPreference]);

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
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setGameState((prev) => (prev.status === 'paused' ? { ...prev, status: 'playing' } : prev));
    enterFullscreen();
  }, [beginFromReady, enterFullscreen]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    const fresh = createRunnerState(stateRef.current.mode);
    particles2DRef.current = [];
    gameOverRecordedRef.current = false;
    setIsNewBest(false);
    setGameState(fresh);
    exitFullscreen();
  }, [exitFullscreen]);

  const handleModeSwitch = useCallback((nextMode) => {
    if (nextMode === stateRef.current.mode && stateRef.current.status === 'ready') return;
    playClickSound();
    const fresh = createRunnerState(nextMode);
    particles2DRef.current = [];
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
      lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setGameState((prev) => ({ ...prev, status: 'playing' }));
    } else if (curr.status === 'ready') {
      beginFromReady();
    }
  }, [beginFromReady]);

  const handleLaneInput = useCallback((delta) => {
    if (!isFullscreenRef.current) return;
    const curr = stateRef.current;
    if (curr.status === 'gameover' || curr.status === 'paused') return;
    playTilePressSound(delta > 0 ? 2 : 0);
    if (curr.status === 'ready') {
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      const moved = switchRunnerLane(curr, delta);
      setGameState({ ...moved, status: 'playing' });
      requestAutoFullscreen();
      trackGameStarted({ gameId: 'cube-runner-3d', mode: curr.mode, restart: false });
      return;
    }
    setGameState((prev) => switchRunnerLane(prev, delta));
  }, [requestAutoFullscreen]);

  const handleJumpInput = useCallback(() => {
    if (!isFullscreenRef.current) return;
    const curr = stateRef.current;
    if (curr.status === 'gameover' || curr.status === 'paused') return;
    if (curr.status === 'ready') {
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      const started = triggerRunnerJump({ ...curr, status: 'playing' });
      playTilePressSound(4);
      setGameState(started);
      requestAutoFullscreen();
      trackGameStarted({ gameId: 'cube-runner-3d', mode: curr.mode, restart: false });
      return;
    }
    if (curr.isGrounded) {
      playTilePressSound(4);
      setGameState((prev) => triggerRunnerJump(prev));
    }
  }, [requestAutoFullscreen]);

  const laneInputRef = useRef(null);
  const jumpInputRef = useRef(null);
  const pauseRef = useRef(null);
  const restartRef = useRef(null);
  laneInputRef.current = handleLaneInput;
  jumpInputRef.current = handleJumpInput;
  pauseRef.current = togglePause;
  restartRef.current = () => startNewRun(stateRef.current.mode);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        laneInputRef.current?.(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        laneInputRef.current?.(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ' || e.code === 'Space') {
        if ((tag === 'BUTTON' || tag === 'A') && (e.key === ' ' || e.code === 'Space')) return;
        e.preventDefault();
        jumpInputRef.current?.();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        pauseRef.current?.();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        restartRef.current?.();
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
      handleLaneInput(dx > 0 ? 1 : -1);
    } else if (dy < 0) {
      handleJumpInput();
    }
  };

  const modeCfg = getRunnerMode(gameState.mode);
  const roundedDist = Math.floor(gameState.distance || 0);

  return (
    <AppShell
      routeKey="game-cube-runner-3d"
      contentGroup="study_break_cube_runner_3d"
      gameId="cube-runner-3d"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: gameState.score || bestScore, streak: gameState.prisms }}
    >
      <div className="space-y-4">
        <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          {/* Header & HUD */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D9488]/15 text-[#0D9488] dark:text-[#52B788]">
                <Box className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
                  Cube Runner 3D
                </h1>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  {modeCfg.description} · Dodge pillars, jump hurdles, collect amber prisms.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              <div
                data-testid="cube-distance-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Distance
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">{roundedDist}m</div>
              </div>

              <div
                data-testid="cube-prisms-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1.5 text-center"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  <Gem className="h-3 w-3 text-amber-500" aria-hidden="true" />
                  <span>Prisms</span>
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">{gameState.prisms}</div>
              </div>

              <div
                data-testid="cube-score-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Score
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">{gameState.score}</div>
              </div>

              <div
                data-testid="cube-best-badge"
                className="rounded-xl border border-[#2D6A4F]/35 bg-[#2D6A4F]/10 px-2.5 py-1.5 text-center"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#2D6A4F] dark:text-[#52B788]">
                  <Trophy className="h-3 w-3" aria-hidden="true" />
                  <span>Best</span>
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#2D6A4F] dark:text-[#52B788]">
                  {bestScore}
                </div>
              </div>
            </div>
          </div>

          {/* Mode Toggle & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-1"
              role="tablist"
              aria-label="Cube Runner 3D modes"
            >
              {Object.values(RUNNER_MODES).map((m) => {
                const active = gameState.mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`cube-mode-${m.key}`}
                    onClick={() => handleModeSwitch(m.key)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                        : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                    }`}
                  >
                    {m.key === 'sprint' ? (
                      <Zap className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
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
                  data-testid="cube-pause-btn"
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
                data-testid="cube-fullscreen-btn"
                onClick={handleResumeFullscreen}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Full Screen</span>
              </button>

              <button
                type="button"
                data-testid="cube-restart-btn"
                onClick={() =>
                  gameState.status === 'ready' ? beginFromReady() : startNewRun(gameState.mode)
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2D6A4F] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#245740] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{gameState.status === 'ready' ? 'Start Run' : 'Restart'}</span>
              </button>
            </div>
          </div>

          {/* 3D WebGL or 2D Perspective Canvas Stage inside Fullscreen Gameplay Arena */}
          <GamePlayArena
            active={isFullscreen}
            requireFullscreen={true}
            paused={gameState.status === 'paused'}
            ended={gameState.status === 'gameover'}
            overlayControls={true}
            title="Cube Runner 3D"
            musicMood="arcade"
            musicPlaying={isFullscreen && gameState.status === 'playing'}
            metrics={[
              { label: 'Distance', value: `${roundedDist}m` },
              { label: 'Score', value: gameState.score, accent: true },
            ]}
            headerActions={
              gameState.status === 'playing' || gameState.status === 'paused' ? (
                <button
                  type="button"
                  data-testid="cube-arena-pause-btn"
                  onClick={togglePause}
                  className="inline-flex h-9 md:h-8 items-center gap-1 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:bg-paper-card md:dark:bg-graphite-card md:backdrop-blur-none md:shadow-none px-3 md:px-2.5 py-1 text-xs font-medium"
                >
                  {gameState.status === 'paused' ? (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              ) : null
            }
            onStartFullscreen={handleResumeFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            stageClassName={isFullscreen ? 'w-full h-full' : ''}
            controls={
              <div
                className={`flex flex-col items-center gap-2 pt-1 ${
                  isFullscreen ? 'md:hidden w-full' : ''
                }`}
              >
                <div
                  className={
                    isFullscreen
                      ? 'pointer-events-auto w-full max-w-[380px] flex items-center justify-center gap-2.5'
                      : 'flex flex-wrap items-center justify-center gap-2'
                  }
                >
                  <button
                    type="button"
                    data-testid="cube-btn-left"
                    aria-label="Move left lane"
                    onClick={() => handleLaneInput(-1)}
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 px-3 text-xs font-semibold text-paper-ink dark:text-graphite-ink active:scale-95 ${
                      isFullscreen
                        ? 'flex-1 max-w-[116px] h-12 bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm'
                        : 'h-11 min-w-[64px] bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span className={isFullscreen ? 'sr-only' : ''}>Left</span>
                  </button>
                  <button
                    type="button"
                    data-testid="cube-btn-jump"
                    aria-label="Jump over hurdle"
                    onClick={handleJumpInput}
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border border-[#2D6A4F]/50 px-4 text-xs font-semibold active:scale-95 ${
                      isFullscreen
                        ? 'flex-1 max-w-[116px] h-12 bg-[#2D6A4F]/75 text-white backdrop-blur-md shadow-sm'
                        : 'h-11 min-w-[76px] bg-[#2D6A4F]/10 text-[#2D6A4F] dark:text-[#52B788]'
                    }`}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    <span className={isFullscreen ? 'sr-only' : ''}>Jump</span>
                  </button>
                  <button
                    type="button"
                    data-testid="cube-btn-right"
                    aria-label="Move right lane"
                    onClick={() => handleLaneInput(1)}
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 px-3 text-xs font-semibold text-paper-ink dark:text-graphite-ink active:scale-95 ${
                      isFullscreen
                        ? 'flex-1 max-w-[116px] h-12 bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm'
                        : 'h-11 min-w-[64px] bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <span className={isFullscreen ? 'sr-only' : ''}>Right</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {!isFullscreen && (
                  <p className="text-[11px] text-paper-muted dark:text-graphite-muted text-center">
                    Swipe stage, tap buttons, or press <kbd className="font-mono">A</kbd>/<kbd className="font-mono">D</kbd> or Arrows,{' '}
                    <kbd className="font-mono">Space</kbd>/<kbd className="font-mono">W</kbd> to jump, <kbd className="font-mono">P</kbd> to pause
                  </p>
                )}
              </div>
            }
          >
            <div
              data-testid="cube-runner-stage"
              data-status={gameState.status}
              data-mode={gameState.mode}
              data-lane={gameState.lane}
              data-score={gameState.score}
              data-prisms={gameState.prisms}
              data-renderer={webglSupported ? 'webgl' : 'canvas2d'}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              style={{ touchAction: 'none' }}
              className={`sb-play-surface touch-none overscroll-none relative mx-auto overflow-hidden bg-paper-surface dark:bg-graphite-surface select-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0 md:rounded-2xl md:border md:border-paper-border md:dark:border-graphite-border md:max-w-[1200px]'
                  : 'w-full max-w-[540px] h-[300px] sm:h-[340px] rounded-2xl border border-paper-border dark:border-graphite-border'
              }`}
            >
              {webglSupported ? (
                <div
                  ref={webglContainerRef}
                  data-testid="cube-runner-webgl-host"
                  className="w-full h-full"
                />
              ) : (
                <canvas
                  ref={canvas2DRef}
                  width={FALLBACK_WIDTH}
                  height={FALLBACK_HEIGHT}
                  data-testid="cube-runner-2d-canvas"
                  aria-label="Cube Runner 3D runway board"
                  className="block w-full h-full"
                />
              )}

              {/* Ready Overlay */}
              {gameState.status === 'ready' && (
                <div
                  data-testid="cube-ready-overlay"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper-card/75 dark:bg-graphite-card/80 backdrop-blur-[2px] p-5 text-center"
                >
                  <span className="rounded-full bg-[#2D6A4F]/15 px-3 py-1 font-mono text-[11px] font-medium text-[#2D6A4F] dark:text-[#52B788]">
                    {modeCfg.label} · 3 lanes
                  </span>
                  <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                    Ready on the runway
                  </h2>
                  <p className="text-xs text-paper-muted dark:text-graphite-muted max-w-[270px]">
                    Swipe left/right/up or tap arrows below. Keys: A/D, Arrows & Space.
                  </p>
                  <button
                    type="button"
                    data-testid="cube-start-btn"
                    onClick={beginFromReady}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2D6A4F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#245740] transition-colors"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Start Run</span>
                  </button>
                </div>
              )}

              {/* Paused Overlay */}
              {gameState.status === 'paused' && (
                <div
                  data-testid="cube-paused-overlay"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper-card/85 dark:bg-graphite-card/88 backdrop-blur-sm p-5 text-center"
                >
                  <h2 className="font-display text-xl font-medium">Paused</h2>
                  <p className="text-xs text-paper-muted dark:text-graphite-muted">
                    Press P or Resume to continue
                  </p>
                  <button
                    type="button"
                    data-testid="cube-resume-btn"
                    onClick={togglePause}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2D6A4F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#245740] transition-colors"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                </div>
              )}

              {/* Game Over Overlay */}
              {gameState.status === 'gameover' && (
                <div
                  data-testid="cube-gameover-overlay"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-paper-card/92 dark:bg-graphite-card/92 backdrop-blur-sm p-5 text-center"
                >
                  {isNewBest && (
                    <span
                      data-testid="cube-new-best"
                      className="rounded-full bg-[#2D6A4F]/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#2D6A4F] dark:text-[#52B788]"
                    >
                      New personal best
                    </span>
                  )}
                  <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                    {gameState.reason === 'hurdle' ? 'Clipped a hurdle' : 'Hit a pillar'}
                  </h2>
                  <div className="font-mono text-sm font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                    {gameState.score} pts · {roundedDist}m · {gameState.prisms} prisms
                  </div>
                  <button
                    type="button"
                    data-testid="cube-play-again-btn"
                    onClick={() => startNewRun(gameState.mode)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2D6A4F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#245740] transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play Again</span>
                  </button>
                </div>
              )}
            </div>
          </GamePlayArena>
        </section>

        <GameLeaderboard gameId="cube-runner-3d" gameName="Cube Runner 3D" auth={auth} localBest={bestScore} />

        <HowToPlayCard
          storageKey="cube-runner-3d"
          defaultOpen={true}
          goal="Guide the emerald cube across three sunlit lanes, dodge tall sandstone pillars, leap over low hurdles, and collect amber prisms."
          controls={[
            { label: 'Switch lanes', value: 'ArrowLeft / ArrowRight, A / D, or swipe left/right' },
            { label: 'Jump', value: 'Space, ArrowUp, W, swipe up, or tap Jump' },
            { label: 'Pause / Restart', value: 'Press P to pause or R to start a fresh run' },
          ]}
          tips={[
            'Every wave leaves at least one open lane or jumpable low hurdle.',
            'Passing close to obstacles or clearing hurdles adds near-miss bonus points.',
          ]}
        />

        {/* Cross-Game Chill Bar */}
        <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-paper-muted dark:text-graphite-muted">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Switch game:</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CROSS_GAMES.map((game) => (
              <a
                key={game.id}
                href={game.href}
                onClick={() =>
                  trackUsageAction('cross_game_clicked', {
                    from_game: 'cube_runner_3d',
                    to_game: game.id,
                  })
                }
                className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40 dark:hover:border-graphite-ink/40"
              >
                {game.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
