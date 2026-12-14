import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Leaf, Maximize2, Play, RotateCcw, Target, Trophy } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useTheme } from '../hooks/useTheme.js';
import { StackTower3DScene, isWebGLAvailable } from '../scene/StackTower3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  STACK_MODES,
  createInitialStackState,
  dropCurrentSlab,
  getStackMode,
  stepStackOscillation,
} from '../services/games/stackTower3DEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { playClickSound, playLossSound, playTilePressSound, playWinSound } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_stack_tower_3d_best';
const CANVAS_W = 560;
const CANVAS_H = 380;

const CROSS_GAMES = [
  { id: 'hub', label: 'All Games', href: '/' },
  { id: 'snake-zen', label: 'Snake Zen', href: '/games/snake-zen/' },
  { id: '2048', label: '2048 Chill', href: '/games/2048/' },
  { id: 'word-sprint', label: 'Word Sprint', href: '/games/word-sprint/' },
  { id: 'color-tile', label: 'Color Tile', href: '/color-tile/' },
  { id: 'marble-tilt-3d', label: 'Marble Tilt 3D', href: '/games/marble-tilt-3d/' },
  { id: 'cube-runner-3d', label: 'Cube Runner 3D', href: '/games/cube-runner-3d/' },
  { id: 'block-fit', label: 'Block Fit', href: '/games/block-fit/' },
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
    const raw = profile?.bestScores?.['stack-tower-3d'];
    profileBest = Number(raw?.score ?? raw ?? 0) || 0;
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

function shadeHex(hex, factor) {
  const clean = String(hex || '#C96D4B').replace('#', '');
  const num = parseInt(clean, 16);
  if (!Number.isFinite(num)) return '#C96D4B';
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 0xff) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function projectIso(x, y, z, centerX, baseY, scale) {
  return {
    sx: centerX + (x - z) * scale * 0.86,
    sy: baseY + (x + z) * scale * 0.42 - y * scale,
  };
}

function drawIsoBox(ctx, box, camY, isDark) {
  const scale = 36;
  const centerX = CANVAS_W / 2;
  const baseY = CANVAS_H * 0.72 + camY * scale;
  const hw = box.width / 2;
  const hd = box.depth / 2;
  const hh = box.height / 2;
  const yTop = box.y + hh;
  const yBot = box.y - hh;

  const t0 = projectIso(box.x - hw, yTop, box.z - hd, centerX, baseY, scale);
  const t1 = projectIso(box.x + hw, yTop, box.z - hd, centerX, baseY, scale);
  const t2 = projectIso(box.x + hw, yTop, box.z + hd, centerX, baseY, scale);
  const t3 = projectIso(box.x - hw, yTop, box.z + hd, centerX, baseY, scale);

  const b1 = projectIso(box.x + hw, yBot, box.z - hd, centerX, baseY, scale);
  const b2 = projectIso(box.x + hw, yBot, box.z + hd, centerX, baseY, scale);
  const b3 = projectIso(box.x - hw, yBot, box.z + hd, centerX, baseY, scale);

  // Right face (+x)
  ctx.fillStyle = shadeHex(box.colorHex, isDark ? 0.72 : 0.82);
  ctx.beginPath();
  ctx.moveTo(t1.sx, t1.sy);
  ctx.lineTo(t2.sx, t2.sy);
  ctx.lineTo(b2.sx, b2.sy);
  ctx.lineTo(b1.sx, b1.sy);
  ctx.closePath();
  ctx.fill();

  // Left/front face (+z)
  ctx.fillStyle = shadeHex(box.colorHex, isDark ? 0.58 : 0.7);
  ctx.beginPath();
  ctx.moveTo(t3.sx, t3.sy);
  ctx.lineTo(t2.sx, t2.sy);
  ctx.lineTo(b2.sx, b2.sy);
  ctx.lineTo(b3.sx, b3.sy);
  ctx.closePath();
  ctx.fill();

  // Top face
  ctx.fillStyle = box.colorHex;
  ctx.beginPath();
  ctx.moveTo(t0.sx, t0.sy);
  ctx.lineTo(t1.sx, t1.sy);
  ctx.lineTo(t2.sx, t2.sy);
  ctx.lineTo(t3.sx, t3.sy);
  ctx.closePath();
  ctx.fill();
}

export function GameStackTower3DPage({
  initialMode = 'zen',
  initialState = null,
  force2DFallback = false,
  forceWebGL = false,
  sceneFactory = null,
}) {
  const auth = useAuth();
  const { isDark } = useTheme();
  const { isFullscreen, enterFullscreen, exitFullscreen } = useGameFullscreen(false);
  const webglSupported = useMemo(
    () => (force2DFallback ? false : forceWebGL ? true : isWebGLAvailable()),
    [force2DFallback, forceWebGL]
  );

  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [gameState, setGameState] = useState(
    () => initialState || createInitialStackState(initialMode, readInitialBestScore())
  );
  const [isPaused, setIsPaused] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [statusNotice, setStatusNotice] = useState('Press Space or Drop to place the first block.');
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('milestone');

  const stageHostRef = useRef(null);
  const canvas2dRef = useRef(null);
  const sceneRef = useRef(null);
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const startedAtRef = useRef(Date.now());
  const gameOverRecordedRef = useRef(false);
  const rafRef = useRef(null);
  const lastFrameTimeRef = useRef(0);
  const actionHandlerRef = useRef(null);
  const restartHandlerRef = useRef(null);

  const draw2DFallback = useCallback(
    (currState) => {
      const canvas = canvas2dRef.current;
      const ctx = canvas?.getContext?.('2d');
      if (!canvas || !ctx || !currState) return;

      ctx.fillStyle = isDark ? '#1E211E' : '#F3EFE6';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const slabH = currState.stack?.[0]?.height || 0.42;
      const camY = Math.max(0, currState.floor * slabH - 0.6);
      const visibleStack = (currState.stack || []).slice(-14);

      for (const slab of visibleStack) {
        drawIsoBox(
          ctx,
          { ...slab, y: slab.floor * slab.height },
          camY,
          isDark
        );
      }

      if (currState.current && !currState.gameOver) {
        const c = currState.current;
        drawIsoBox(ctx, { ...c, y: c.floor * c.height }, camY, isDark);
      }
    },
    [isDark]
  );

  // Mount Three.js scene when WebGL is supported
  useEffect(() => {
    if (!webglSupported) return undefined;
    const host = stageHostRef.current;
    if (!host) return undefined;

    const scene = sceneFactory
      ? sceneFactory(host, { isDark })
      : new StackTower3DScene(host, { isDark });
    sceneRef.current = scene;
    scene.syncState(stateRef.current);

    return () => {
      scene.dispose();
      if (sceneRef.current === scene) {
        sceneRef.current = null;
      }
    };
  }, [sceneFactory, webglSupported]);

  useEffect(() => {
    sceneRef.current?.setTheme(isDark);
    if (!webglSupported) {
      draw2DFallback(stateRef.current);
    }
  }, [draw2DFallback, isDark, webglSupported]);

  useEffect(() => {
    sceneRef.current?.syncState(gameState);
    if (!webglSupported) {
      draw2DFallback(gameState);
    }
  }, [draw2DFallback, gameState, webglSupported]);

  // 60fps block oscillation loop while playing in full screen and unpaused
  useEffect(() => {
    if (gameState.status !== 'playing' || isPaused || !isFullscreen) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return undefined;
    }

    lastFrameTimeRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const loop = (now) => {
      const ts = typeof now === 'number' ? now : Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = ts;

      const next = stepStackOscillation(stateRef.current, dt);
      stateRef.current = next;

      if (sceneRef.current && next.current) {
        sceneRef.current.updateActiveSlab(next.current.x, next.current.z);
      } else if (!webglSupported) {
        draw2DFallback(next);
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
  }, [draw2DFallback, gameState.status, isFullscreen, isPaused, webglSupported]);

  const startRun = useCallback(
    (targetMode = stateRef.current.mode, isRestart = false) => {
      playClickSound();
      const fresh = {
        ...createInitialStackState(targetMode, bestScoreRef.current),
        status: 'playing',
      };
      stateRef.current = fresh;
      setGameState(fresh);
      setIsPaused(false);
      setIsNewBest(false);
      setStatusNotice('Tap the stage or press Space to drop each block.');
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      enterFullscreen();
      trackGameStarted({ gameId: 'stack-tower-3d', mode: targetMode, restart: isRestart });
    },
    [enterFullscreen]
  );

  const handleExitFullscreen = useCallback(() => {
    if (stateRef.current.status === 'playing') {
      setIsPaused(true);
    }
    exitFullscreen();
  }, [exitFullscreen]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    if (stateRef.current.status === 'ready' || stateRef.current.gameOver) {
      startRun(stateRef.current.mode, stateRef.current.gameOver);
      return;
    }
    setIsPaused(false);
    enterFullscreen();
  }, [enterFullscreen, startRun]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    const fresh = createInitialStackState(stateRef.current.mode, bestScoreRef.current);
    stateRef.current = fresh;
    setGameState(fresh);
    setIsPaused(false);
    setIsNewBest(false);
    setStatusNotice('Press Space or Drop to place the first block.');
    gameOverRecordedRef.current = false;
    exitFullscreen();
  }, [exitFullscreen]);

  const handleModeSwitch = useCallback((nextMode) => {
    if (nextMode === stateRef.current.mode && stateRef.current.status === 'ready') return;
    playClickSound();
    const fresh = createInitialStackState(nextMode, bestScoreRef.current);
    stateRef.current = fresh;
    setGameState(fresh);
    setIsPaused(false);
    setIsNewBest(false);
    setStatusNotice(`${getStackMode(nextMode).description}. Press Space or Start to build.`);
    gameOverRecordedRef.current = false;
  }, []);

  const handleDropAction = useCallback(() => {
    const curr = stateRef.current;
    if (curr.status === 'ready') {
      startRun(curr.mode, false);
      return;
    }
    if (curr.status !== 'playing' || curr.gameOver) return;

    const dropRes = dropCurrentSlab(curr);
    stateRef.current = dropRes.state;
    setGameState(dropRes.state);

    if (dropRes.gameOver) {
      playLossSound();
      setStatusNotice(`Tower settled at floor ${dropRes.state.floor}.`);
      unlockActionAds({ trigger: 'stack_tower_3d_over' });
      requestInterRunBreak();

      if (!gameOverRecordedRef.current) {
        gameOverRecordedRef.current = true;
        const finalScore = dropRes.state.score;
        const finalFloor = dropRes.state.floor;
        const rec = recordGameResult({
          gameId: 'stack-tower-3d',
          score: finalScore,
          label: `${finalScore} pts (Fl ${finalFloor})`,
          xpEarned: finalFloor > 0 ? 15 : 5,
          incrementSession: true,
        });
        const wonBest = Boolean(rec?.isNewBest) || (finalScore > 0 && finalScore > bestScoreRef.current);
        if (wonBest) {
          const nextBest = Math.max(bestScoreRef.current, finalScore);
          setBestScore(nextBest);
          persistBestScore(nextBest);
          setIsNewBest(true);
          setBurstVariant('milestone');
          setBurstTick((t) => t + 1);
        }
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        trackGameCompleted({
          gameId: 'stack-tower-3d',
          mode: dropRes.state.mode,
          score: finalScore,
          durationSec,
          level: finalFloor,
          won: finalFloor >= 10,
          isNewBest: wonBest,
          extra: { max_perfect_streak: dropRes.state.maxPerfectStreak },
        });
      }
      return;
    }

    if (dropRes.perfect) {
      playWinSound(Math.min(dropRes.state.perfectStreak, 6));
      if (dropRes.widened) {
        setStatusNotice(`Perfect x${dropRes.state.perfectStreak} — slab widened (+${dropRes.points} pts)`);
        setBurstVariant('win');
        setBurstTick((t) => t + 1);
      } else {
        setStatusNotice(`Perfect snap x${dropRes.state.perfectStreak} (+${dropRes.points} pts)`);
        if (dropRes.state.perfectStreak >= 3 && dropRes.state.perfectStreak % 3 === 0) {
          setBurstVariant('combo');
          setBurstTick((t) => t + 1);
        }
      }
    } else {
      playTilePressSound(dropRes.state.floor % 6);
      setStatusNotice(`Placed on floor ${dropRes.state.floor} (+${dropRes.points} pts)`);
    }

    if (dropRes.state.score > bestScoreRef.current) {
      const nextBest = dropRes.state.score;
      setBestScore(nextBest);
      persistBestScore(nextBest);
      setIsNewBest(true);
      recordGameResult({
        gameId: 'stack-tower-3d',
        score: nextBest,
        label: `${nextBest} pts (Fl ${dropRes.state.floor})`,
        xpEarned: 0,
        incrementSession: false,
      });
    }
  }, [startRun]);

  actionHandlerRef.current = handleDropAction;
  restartHandlerRef.current = () => startRun(stateRef.current.mode, true);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        actionHandlerRef.current?.();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        restartHandlerRef.current?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const modeCfg = getStackMode(gameState.mode);

  return (
    <AppShell
      routeKey="game-stack-tower-3d"
      contentGroup="study_break_stack_tower_3d"
      gameId="stack-tower-3d"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: gameState.score || bestScore, streak: gameState.maxPerfectStreak }}
    >
      <div className="space-y-4">
        <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          {/* Header & HUD */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
                  Stack Tower 3D
                </h1>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  {modeCfg.description} · Every 5 perfect drops widens the block.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                data-testid="stack-floor-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Floor
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{gameState.floor}</div>
              </div>

              <div
                data-testid="stack-score-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Score
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{gameState.score}</div>
              </div>

              <div
                data-testid="stack-streak-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Streak
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{gameState.perfectStreak}</div>
              </div>

              <div
                data-testid="stack-best-badge"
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

          {/* Mode Toggle & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-1"
              role="tablist"
              aria-label="Stack Tower 3D modes"
            >
              {Object.values(STACK_MODES).map((m) => {
                const active = gameState.mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`stack-mode-${m.key}`}
                    onClick={() => handleModeSwitch(m.key)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                        : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                    }`}
                  >
                    {m.key === 'precision' ? (
                      <Target className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Leaf className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="stack-drop-btn"
                disabled={gameState.gameOver}
                onClick={handleDropAction}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{gameState.status === 'ready' ? 'Start Tower' : 'Drop Block'}</span>
              </button>

              <button
                type="button"
                data-testid="stack-restart-btn"
                onClick={() => startRun(gameState.mode, true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                data-testid="stack-fullscreen-btn"
                onClick={handleResumeFullscreen}
                aria-label="Enter Full Screen"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Full Screen</span>
              </button>
            </div>
          </div>

          {/* Interactive 3D / 2D Stage wrapped in non-remounting GamePlayArena */}
          <GamePlayArena
            active={isFullscreen}
            requireFullscreen={true}
            paused={isPaused && gameState.status === 'playing'}
            ended={gameState.gameOver}
            title="Stack Tower 3D"
            musicMood="arcade"
            musicPlaying={isFullscreen && !isPaused && gameState.status === 'playing'}
            metrics={[
              { label: 'Floor', value: gameState.floor },
              { label: 'Score', value: gameState.score },
            ]}
            headerActions={null}
            controls={null}
            onStartFullscreen={handleResumeFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
          >
            <div
              data-testid="stack-stage"
              data-status={gameState.status}
              data-mode={gameState.mode}
              data-floor={gameState.floor}
              onClick={() => {
                if (isFullscreen && !isPaused && gameState.status === 'playing') {
                  handleDropAction();
                }
              }}
              style={{ touchAction: 'none' }}
              className={`relative mx-auto overflow-hidden bg-paper-surface dark:bg-graphite-surface cursor-pointer sb-play-surface touch-none overscroll-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0 md:rounded-2xl md:border md:border-paper-border md:dark:border-graphite-border md:max-w-[1200px]'
                  : 'w-full max-w-[560px] h-[340px] sm:h-[380px] rounded-2xl border border-paper-border dark:border-graphite-border'
              }`}
            >
            {webglSupported ? (
              <div
                ref={stageHostRef}
                data-testid="stack-3d-stage"
                className="w-full h-full"
              />
            ) : (
              <canvas
                ref={canvas2dRef}
                width={CANVAS_W}
                height={CANVAS_H}
                data-testid="stack-2d-canvas"
                aria-label="Stack Tower 2D fallback canvas"
                className="block w-full h-full"
              />
            )}

            {/* Subtle tap hint on floor 0 */}
            {gameState.status === 'playing' && gameState.floor === 0 && (
              <div
                data-testid="stack-tap-hint"
                className="pointer-events-none absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] flex justify-center"
              >
                <span className="rounded-full bg-paper-card/85 dark:bg-graphite-card/85 px-3 py-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted shadow-sm">
                  Tap anywhere to drop
                </span>
              </div>
            )}

            {/* Ready Overlay */}
            {gameState.status === 'ready' && (
              <div
                data-testid="stack-ready-overlay"
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper-card/75 dark:bg-graphite-card/80 backdrop-blur-[2px] p-5 text-center cursor-default"
              >
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  {modeCfg.label} mode · 3D
                </span>
                <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                  Stack with calm precision
                </h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted max-w-[260px]">
                  Blocks glide across alternating axes. Align cleanly to snap and build a streak.
                </p>
                <button
                  type="button"
                  data-testid="stack-start-btn"
                  onClick={() => startRun(gameState.mode, false)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Start Tower</span>
                </button>
              </div>
            )}

            {/* Game Over Overlay */}
            {gameState.gameOver && (
              <div
                data-testid="stack-gameover-overlay"
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-paper-card/90 dark:bg-graphite-card/92 backdrop-blur-sm p-5 text-center cursor-default"
              >
                {isNewBest && (
                  <span
                    data-testid="stack-new-best"
                    className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                  >
                    New personal best
                  </span>
                )}
                <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                  Tower complete
                </h2>
                <div className="font-mono text-sm font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                  Floor {gameState.floor} · {gameState.score} pts · Best streak {gameState.maxPerfectStreak}
                </div>
                <button
                  type="button"
                  data-testid="stack-play-again-btn"
                  onClick={() => startRun(gameState.mode, true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-5 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Again</span>
                </button>
              </div>
            )}
            </div>
          </GamePlayArena>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-paper-muted dark:text-graphite-muted">
            <span data-testid="stack-status-text" role="status" className="font-medium text-paper-ink dark:text-graphite-ink">
              {statusNotice}
            </span>
            <span>
              Press <kbd className="font-mono">Space</kbd> / <kbd className="font-mono">Enter</kbd> to drop · <kbd className="font-mono">R</kbd> to restart
            </span>
          </div>
        </section>

        <GameLeaderboard gameId="stack-tower-3d" gameName="Stack Tower 3D" auth={auth} localBest={bestScore} />

        <HowToPlayCard
          storageKey="stack-tower-3d"
          title="How to play"
          goal="Time each moving block drop directly above the slab below to build as tall a tower as possible."
          controls={[
            { label: 'Drop block', value: 'Click or tap the stage, or press Space / Enter' },
            { label: 'Modes', value: 'Zen (forgiving snap) or Precision (faster glide, 1.5x score)' },
            { label: 'Restart', value: 'Press R or tap Restart anytime' },
          ]}
          tips={[
            'Overhanging edges shear off and shrink your landing area for the next floor.',
            'Chain 5 consecutive perfect snaps to slightly widen your current slab.',
          ]}
        />

        {/* Cross-Game Quick Switch */}
        <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-paper-muted dark:text-graphite-muted">
            More quiet games:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CROSS_GAMES.map((g) => (
              <a
                key={g.id}
                href={g.href}
                onClick={() =>
                  trackUsageAction('cross_game_clicked', {
                    from_game: 'stack_tower_3d',
                    to_game: g.id,
                  })
                }
                className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
              >
                {g.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
