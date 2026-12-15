import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Compass,
  RotateCcw,
  Star,
  Timer,
  Trophy,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useTheme } from '../hooks/useTheme.js';
import { isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { MarbleTilt3DScene } from '../scene/MarbleTilt3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
import {
  BOARD_HALF_SIZE,
  MARBLE_FEATURED_LEVEL_COUNT,
  MARBLE_LEVELS,
  MARBLE_RADIUS,
  createMarbleState,
  getMarbleLevel,
  stepMarblePhysics,
} from '../services/games/marbleTilt3DEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playClickSound,
  playLossSound,
  playTilePressSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const CANVAS_SIZE = 384;
const BEST_SCORE_STORAGE_KEY = 'sb_marble_tilt_3d_best';

export function buildMarbleTiltShareMoment({
  level,
  simSnapshot,
  totalStars = 3,
  isNewBest = false,
} = {}) {
  const stageId = Math.max(1, Number(level?.id || 1));
  const starsCollected = Math.max(0, Number(simSnapshot?.collectedStarIds?.length || 0));
  const maxStars = Math.max(starsCollected, Number(totalStars || 0));
  const elapsedSec = Math.max(0, Number(simSnapshot?.elapsedSec || 0));
  const falls = Math.max(0, Number(simSnapshot?.falls || 0));
  const isEndless = stageId > MARBLE_FEATURED_LEVEL_COUNT;

  let headline = `Stage ${stageId} cleared`;
  if (isNewBest) {
    headline = `New record on stage ${stageId}`;
  } else if (isEndless) {
    headline = `Endless stage ${stageId} cleared`;
  } else if (maxStars > 0 && starsCollected === maxStars && falls === 0) {
    headline = `Flawless stage ${stageId}`;
  } else if (maxStars > 0 && starsCollected === maxStars) {
    headline = `All stars on stage ${stageId}`;
  }

  let highlight;
  if (falls === 0 && maxStars > 0 && starsCollected === maxStars) {
    highlight = `Zero falls and all ${maxStars} stars on stage ${stageId} in ${elapsedSec.toFixed(1)}s`;
  } else if (elapsedSec <= 10) {
    highlight = `Speed-cleared stage ${stageId} in ${elapsedSec.toFixed(1)}s (${starsCollected}/${maxStars} stars)`;
  } else if (isEndless) {
    highlight = `Cleared endless stage ${stageId} in ${elapsedSec.toFixed(1)}s`;
  } else {
    highlight = `Cleared stage ${stageId}/${MARBLE_FEATURED_LEVEL_COUNT} in ${elapsedSec.toFixed(1)}s`;
  }

  return {
    headline,
    highlight,
    stats: [
      {
        label: 'Stage',
        value: isEndless ? `${stageId} (Endless)` : `${stageId}/${MARBLE_FEATURED_LEVEL_COUNT}`,
      },
      { label: 'Stars', value: `${starsCollected}/${maxStars}` },
      { label: 'Time', value: `${elapsedSec.toFixed(1)}s` },
    ],
  };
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
    const raw = readStudyBreakProfile()?.bestScores?.['marble-tilt-3d'];
    profileBest = typeof raw === 'number' ? raw : Number(raw?.score || 0) || 0;
  } catch {
    profileBest = 0;
  }
  return Math.max(localBest, profileBest);
}

function persistBestScore(val) {
  try {
    window.localStorage?.setItem(BEST_SCORE_STORAGE_KEY, String(val));
  } catch {
    // Ignore storage issues
  }
}

function draw2DTabletopFallback(canvas, sim, level, isDark) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const half = level.halfSize || BOARD_HALF_SIZE;
  const pad = 18;
  const boardPx = w - pad * 2;
  const toPx = (coord) => pad + ((coord + half) / (half * 2)) * boardPx;
  const scaleLen = (len) => (len / (half * 2)) * boardPx;

  // Background
  ctx.fillStyle = isDark ? '#1E211E' : '#F3EFE6';
  ctx.fillRect(0, 0, w, h);

  // Tabletop surface
  ctx.fillStyle = isDark ? '#3B2F24' : '#E6D3B3';
  ctx.strokeStyle = isDark ? '#2A2119' : '#B08968';
  ctx.lineWidth = 8;
  ctx.fillRect(pad, pad, boardPx, boardPx);
  ctx.strokeRect(pad, pad, boardPx, boardPx);

  // Recessed holes
  for (const hole of level.holes || []) {
    const hx = toPx(hole.x);
    const hz = toPx(hole.z);
    const hr = scaleLen(hole.r || 0.44);
    ctx.fillStyle = isDark ? '#241D17' : '#7F5539';
    ctx.beginPath();
    ctx.arc(hx, hz, hr + 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#11100E';
    ctx.beginPath();
    ctx.arc(hx, hz, hr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moss goal pocket
  const gx = toPx(level.goal.x);
  const gz = toPx(level.goal.z);
  const gr = scaleLen(level.goal.r || 0.5);
  ctx.fillStyle = isDark ? '#52B788' : '#2D6A4F';
  ctx.beginPath();
  ctx.arc(gx, gz, gr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isDark ? '#A7F3D0' : '#1B4332';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Interior walls
  ctx.fillStyle = isDark ? '#8B6B4D' : '#9C6644';
  for (const wall of level.walls || []) {
    const wx = toPx(wall.x - wall.w / 2);
    const wz = toPx(wall.z - wall.h / 2);
    ctx.fillRect(wx, wz, scaleLen(wall.w), scaleLen(wall.h));
  }

  // Stars
  const collected = new Set(sim.collectedStarIds || []);
  for (const star of level.stars || []) {
    if (collected.has(star.id)) continue;
    const sx = toPx(star.x);
    const sz = toPx(star.z);
    const sr = 8;
    ctx.fillStyle = isDark ? '#F5B841' : '#D97706';
    ctx.beginPath();
    ctx.moveTo(sx, sz - sr);
    ctx.lineTo(sx + sr, sz);
    ctx.lineTo(sx, sz + sr);
    ctx.lineTo(sx - sr, sz);
    ctx.closePath();
    ctx.fill();
  }

  // Brass marble
  const mx = toPx(sim.x);
  const mz = toPx(sim.z);
  const mr = scaleLen(MARBLE_RADIUS);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.arc(mx + 2, mz + 3, mr, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDark ? '#D9A74A' : '#C9933B';
  ctx.beginPath();
  ctx.arc(mx, mz, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(mx - mr * 0.3, mz - mr * 0.3, mr * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

export function GameMarbleTilt3DPage({ initialLevelIndex = 0 } = {}) {
  const auth = useAuth();
  const { isDark } = useTheme();
  const [webglReady] = useState(() => isWebGLAvailable());
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [levelIndex, setLevelIndex] = useState(() => getMarbleLevel(initialLevelIndex).id - 1);
  const [simSnapshot, setSimSnapshot] = useState(() => createMarbleState(initialLevelIndex));
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [burstTick, setBurstTick] = useState(0);

  const stageContainerRef = useRef(null);
  const canvas2DRef = useRef(null);
  const sceneRef = useRef(null);
  const simRef = useRef(simSnapshot);
  simRef.current = simSnapshot;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;

  const keysHeldRef = useRef(new Set());
  const padTiltRef = useRef({ x: 0, z: 0 });
  const dragAnchorRef = useRef(null);
  const dragTiltRef = useRef({ x: 0, z: 0 });
  const rafRef = useRef(null);
  const lastTsRef = useRef(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;

  const level = getMarbleLevel(levelIndex);

  // Mount Three.js scene when WebGL is available
  useEffect(() => {
    if (!webglReady || !stageContainerRef.current) return undefined;
    const scene = new MarbleTilt3DScene(stageContainerRef.current, {
      isDark,
      levelIndex,
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [webglReady]);

  // Sync theme to 3D scene
  useEffect(() => {
    sceneRef.current?.setTheme(isDark);
  }, [isDark]);

  // Sync level changes to 3D scene
  useEffect(() => {
    sceneRef.current?.setLevel(getMarbleLevel(levelIndex));
  }, [levelIndex]);

  const computeTiltVector = useCallback(() => {
    const keys = keysHeldRef.current;
    let kx = 0;
    let kz = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) kx -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) kx += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) kz -= 1;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) kz += 1;

    const tx = Math.max(-1, Math.min(1, kx + padTiltRef.current.x + dragTiltRef.current.x));
    const tz = Math.max(-1, Math.min(1, kz + padTiltRef.current.z + dragTiltRef.current.z));
    return { tiltX: tx, tiltZ: tz };
  }, []);

  const loadLevel = useCallback((nextIdx, { carryScore = 0, restart = false, trackStart = true } = {}) => {
    const safeIdx = Math.max(0, Math.floor(Number(nextIdx) || 0));
    const nextState = createMarbleState(safeIdx, { carryScore });
    simRef.current = nextState;
    setLevelIndex(safeIdx);
    setSimSnapshot(nextState);
    setStatusNotice('');
    setIsNewBest(false);
    padTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    sceneRef.current?.setLevel(getMarbleLevel(safeIdx));
    sceneRef.current?.syncState(nextState);
    if (trackStart) {
      trackGameStarted({
        gameId: 'marble-tilt-3d',
        mode: `level_${safeIdx + 1}`,
        restart,
      });
    }
  }, []);

  const handleSelectLevel = (idx) => {
    playClickSound();
    loadLevel(idx, { carryScore: 0, restart: false, trackStart: hasStartedRef.current });
  };

  const handleRestartLevel = useCallback(() => {
    playClickSound();
    resetExitPreference();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    loadLevel(levelIndex, { carryScore: 0, restart: true });
  }, [enterFullscreen, levelIndex, loadLevel, resetExitPreference]);

  const handleStartFullscreen = useCallback(() => {
    const firstStart = !hasStartedRef.current;
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (firstStart) {
      trackGameStarted({
        gameId: 'marble-tilt-3d',
        mode: `level_${levelIndex + 1}`,
        restart: false,
      });
    }
    enterFullscreen();
  }, [enterFullscreen, levelIndex]);

  const handleExitFullscreen = useCallback(() => {
    if (hasStartedRef.current && simRef.current.status === 'playing') {
      setIsPaused(true);
    }
    keysHeldRef.current.clear();
    padTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    exitFullscreen();
  }, [exitFullscreen]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    enterFullscreen();
  }, [enterFullscreen]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    loadLevel(levelIndex, { carryScore: 0, restart: false });
    setHasStarted(false);
    setIsPaused(false);
    exitFullscreen();
  }, [exitFullscreen, levelIndex, loadLevel]);

  const handleNextLevel = () => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    loadLevel(levelIndex + 1, { carryScore: simSnapshot.score, restart: false });
  };

  // Physics loop + 2D fallback canvas render
  useEffect(() => {
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let active = true;

    const tick = (nowTs) => {
      if (!active) return;
      const now = typeof nowTs === 'number' ? nowTs : Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTsRef.current) / 1000));
      lastTsRef.current = now;

      const curr = simRef.current;
      if (curr.status === 'playing' && isFullscreenRef.current && !isPausedRef.current) {
        const { tiltX, tiltZ } = computeTiltVector();
        const { state: nextState, events } = stepMarblePhysics(curr, { tiltX, tiltZ, dt });
        simRef.current = nextState;

        for (const ev of events) {
          if (ev.type === 'star') {
            playTilePressSound(nextState.collectedStarIds.length);
          } else if (ev.type === 'hole') {
            playLossSound();
            setStatusNotice('Fell into a hole — returned to start.');
          } else if (ev.type === 'goal') {
            playWinSound(nextState.collectedStarIds.length);
            setBurstTick((t) => t + 1);
            setStatusNotice('');

            const finalScore = nextState.score;
            const beatLocal = finalScore > bestScoreRef.current;
            if (beatLocal) {
              bestScoreRef.current = finalScore;
              setBestScore(finalScore);
              persistBestScore(finalScore);
            }

            const rec = recordGameResult({
              gameId: 'marble-tilt-3d',
              score: finalScore,
              label: `${finalScore} pts`,
              xpEarned: 15,
            });
            const newBest = Boolean(rec?.isNewBest || beatLocal);
            setIsNewBest(newBest);
            if (rec?.profile?.bestScores?.['marble-tilt-3d']?.score > bestScoreRef.current) {
              bestScoreRef.current = rec.profile.bestScores['marble-tilt-3d'].score;
              setBestScore(bestScoreRef.current);
            }

            unlockActionAds({ trigger: 'marble_tilt_clear' });
            requestInterRunBreak();
            trackGameCompleted({
              gameId: 'marble-tilt-3d',
              mode: `level_${nextState.levelId}`,
              score: finalScore,
              durationSec: Math.max(1, Math.round(nextState.elapsedSec)),
              level: nextState.levelId,
              won: true,
              isNewBest: newBest,
              extra: {
                stars_collected: nextState.collectedStarIds.length,
                falls: nextState.falls,
              },
            });
          }
        }

        setSimSnapshot(nextState);
        sceneRef.current?.syncState(nextState);
      }

      if (!webglReady && canvas2DRef.current) {
        draw2DTabletopFallback(
          canvas2DRef.current,
          simRef.current,
          getMarbleLevel(simRef.current.levelIndex),
          isDark
        );
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    if (!webglReady && canvas2DRef.current) {
      draw2DTabletopFallback(canvas2DRef.current, simRef.current, level, isDark);
    }
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [computeTiltVector, isDark, level, webglReady]);

  // Keyboard tilt & restart listeners
  useEffect(() => {
    const TILT_KEYS = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'w',
      'W',
      'a',
      'A',
      's',
      'S',
      'd',
      'D',
    ]);

    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (TILT_KEYS.has(e.key)) {
        e.preventDefault();
        keysHeldRef.current.add(e.key);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestartLevel();
      }
    };

    const onKeyUp = (e) => {
      keysHeldRef.current.delete(e.key);
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
      padTiltRef.current = { x: 0, z: 0 };
      dragTiltRef.current = { x: 0, z: 0 };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleRestartLevel, requestAutoFullscreen]);

  // Stage pointer drag tilt
  const handleStagePointerDown = (e) => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    dragAnchorRef.current = { x: e.clientX, y: e.clientY };
    dragTiltRef.current = { x: 0, z: 0 };
  };

  const handleStagePointerMove = (e) => {
    if (!isFullscreenRef.current || isPausedRef.current || !dragAnchorRef.current) return;
    const dx = e.clientX - dragAnchorRef.current.x;
    const dy = e.clientY - dragAnchorRef.current.y;
    dragTiltRef.current = {
      x: Math.max(-1, Math.min(1, dx / 75)),
      z: Math.max(-1, Math.min(1, dy / 75)),
    };
  };

  const handleStagePointerEnd = () => {
    dragAnchorRef.current = null;
    dragTiltRef.current = { x: 0, z: 0 };
  };

  const setPadTilt = (x, z) => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    padTiltRef.current = { x, z };
  };

  const clearPadTilt = () => {
    padTiltRef.current = { x: 0, z: 0 };
  };

  const nudgeTilt = (tx, tz) => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    const curr = simRef.current;
    if (curr.status !== 'playing') return;
    const { state: nextState } = stepMarblePhysics(curr, { tiltX: tx, tiltZ: tz, dt: 0.04 });
    simRef.current = nextState;
    setSimSnapshot(nextState);
    sceneRef.current?.syncState(nextState);
  };

  const starsCollected = simSnapshot.collectedStarIds.length;
  const totalStars = level.stars.length;
  const isEndlessStage = level.id > MARBLE_FEATURED_LEVEL_COUNT;

  return (
    <AppShell
      routeKey="game-marble-tilt-3d"
      contentGroup="study_break_marble_tilt_3d"
      gameId="marble-tilt-3d"
      auth={auth}
      localSessionStats={{ score: bestScore || simSnapshot.score, streak: levelIndex + 1 }}
      showVaultRail={false}
    >
      <div className="space-y-4">
        <section className="relative overflow-hidden rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-5 space-y-4">
          <CelebrationBurst trigger={burstTick} variant="win" />

          {/* Header & Stage Stepper / Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
                    Marble Tilt 3D
                  </h1>
                  {isEndlessStage && (
                    <span
                      data-testid="marble-endless-badge"
                      className="rounded-full border border-emerald-600/35 bg-emerald-600/15 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800 dark:border-emerald-400/35 dark:text-emerald-300"
                    >
                      Endless
                    </span>
                  )}
                </div>
                <p className="text-xs text-paper-muted dark:text-graphite-muted truncate">
                  Stage {level.id}: {level.name} — guide the brass marble into the moss goal
                </p>
              </div>
            </div>

            <div
              className="flex items-center gap-1.5 w-full sm:w-auto"
              role="group"
              aria-label="Labyrinth stages"
            >
              <button
                type="button"
                data-testid="marble-prev-level-btn"
                aria-label="Previous stage"
                disabled={levelIndex <= 0}
                onClick={() => handleSelectLevel(Math.max(0, levelIndex - 1))}
                className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <select
                data-testid="marble-level-select"
                aria-label="Select stage"
                value={levelIndex}
                onChange={(e) => handleSelectLevel(Number(e.target.value))}
                className="min-h-[38px] min-w-0 flex-1 sm:flex-initial sm:w-[210px] rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
              >
                {MARBLE_LEVELS.map((lvl, idx) => (
                  <option key={lvl.id} value={idx}>
                    Stage {lvl.id} — {lvl.name}
                  </option>
                ))}
                {isEndlessStage && (
                  <option key={level.id} value={levelIndex}>
                    Stage {level.id} — {level.name} (Endless)
                  </option>
                )}
              </select>
              <button
                type="button"
                data-testid="marble-next-level-btn"
                aria-label="Next stage"
                onClick={() => handleSelectLevel(levelIndex + 1)}
                className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* HUD Strip (4 balanced tiles) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Stage</div>
              <div data-testid="marble-level-hud" className="font-mono text-sm font-medium tabular-nums">
                {isEndlessStage ? `${level.id} Endless` : `${level.id} / ${MARBLE_FEATURED_LEVEL_COUNT}`}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Star className="h-3 w-3 text-amber-500" aria-hidden="true" />
                <span>Stars</span>
              </div>
              <div data-testid="marble-stars-hud" className="font-mono text-sm font-medium tabular-nums">
                {starsCollected} / {totalStars}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Timer className="h-3 w-3" aria-hidden="true" />
                <span>Time</span>
              </div>
              <div data-testid="marble-time-hud" className="font-mono text-sm font-medium tabular-nums">
                {simSnapshot.elapsedSec.toFixed(1)}s
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Score</div>
              <div data-testid="marble-score-hud" className="font-mono text-sm font-medium tabular-nums">
                {simSnapshot.score}
              </div>
            </div>
          </div>

          {/* Best Score Pill Above Stage */}
          {!isFullscreen && (
            <div className="flex items-center justify-end">
              <div
                data-testid="marble-best-hud"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>Best {bestScore > 0 ? `${bestScore} pts` : '—'}</span>
              </div>
            </div>
          )}

          {/* 3D Tabletop Stage + Directional Tilt Pad inside GamePlayArena */}
          <GamePlayArena
            active={isFullscreen}
            requireFullscreen={true}
            paused={isPaused && simSnapshot.status === 'playing'}
            ended={simSnapshot.status === 'cleared'}
            overlayControls={true}
            musicMood="chill"
            musicPlaying={isFullscreen && !isPaused && simSnapshot.status === 'playing'}
            title="Marble Tilt 3D"
            metrics={[
              {
                label: 'Stage',
                value: isEndlessStage ? `${level.id}` : `${level.id}/${MARBLE_FEATURED_LEVEL_COUNT}`,
              },
              { label: 'Stars', value: `${starsCollected}/${totalStars}`, accent: starsCollected === totalStars },
            ]}
            headerActions={null}
            onStartFullscreen={handleStartFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            stageClassName={isFullscreen ? 'flex-col' : ''}
            controls={
              <div
                className={`flex flex-col items-center gap-2 ${
                  isFullscreen ? 'mx-auto w-full max-w-[440px] md:hidden' : 'pt-1'
                }`}
              >
                <div
                  className={`${
                    isFullscreen ? 'pointer-events-auto md:hidden ' : ''
                  }sb-play-surface touch-none overscroll-none mx-auto grid grid-cols-3 gap-2 w-[172px]`}
                  role="group"
                  aria-label="Directional board tilt controls"
                >
                  <span />
                  <button
                    type="button"
                    data-testid="marble-tilt-up"
                    aria-label="Tilt board up"
                    onPointerDown={() => setPadTilt(0, -1)}
                    onPointerUp={clearPadTilt}
                    onPointerLeave={clearPadTilt}
                    onClick={() => nudgeTilt(0, -1)}
                    className={`inline-flex h-12 min-w-[52px] items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 hover:border-paper-ink/40 active:bg-paper-border/40 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span />

                  <button
                    type="button"
                    data-testid="marble-tilt-left"
                    aria-label="Tilt board left"
                    onPointerDown={() => setPadTilt(-1, 0)}
                    onPointerUp={clearPadTilt}
                    onPointerLeave={clearPadTilt}
                    onClick={() => nudgeTilt(-1, 0)}
                    className={`inline-flex h-12 min-w-[52px] items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 hover:border-paper-ink/40 active:bg-paper-border/40 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="marble-tilt-down"
                    aria-label="Tilt board down"
                    onPointerDown={() => setPadTilt(0, 1)}
                    onPointerUp={clearPadTilt}
                    onPointerLeave={clearPadTilt}
                    onClick={() => nudgeTilt(0, 1)}
                    className={`inline-flex h-12 min-w-[52px] items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 hover:border-paper-ink/40 active:bg-paper-border/40 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="marble-tilt-right"
                    aria-label="Tilt board right"
                    onPointerDown={() => setPadTilt(1, 0)}
                    onPointerUp={clearPadTilt}
                    onPointerLeave={clearPadTilt}
                    onClick={() => nudgeTilt(1, 0)}
                    className={`inline-flex h-12 min-w-[52px] items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 hover:border-paper-ink/40 active:bg-paper-border/40 ${
                      isFullscreen ? 'bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {isFullscreen && (
                  <div className="pointer-events-auto flex items-center justify-center pt-0.5">
                    <button
                      type="button"
                      data-testid="marble-arena-restart-btn"
                      onClick={handleRestartLevel}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/60 dark:bg-graphite-card/65 backdrop-blur-md shadow-sm px-3 py-1 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restart</span>
                    </button>
                  </div>
                )}
              </div>
            }
          >
            <div
              className={
                isFullscreen
                  ? 'relative w-full h-full md:max-w-[1100px] min-h-0 flex-1 flex flex-col'
                  : 'relative mx-auto w-full max-w-[540px]'
              }
            >
              <div
                ref={stageContainerRef}
                data-testid="marble-3d-stage"
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerEnd}
                onPointerCancel={handleStagePointerEnd}
                onPointerLeave={handleStagePointerEnd}
                style={{ touchAction: 'none' }}
                className={`sb-play-surface touch-none overscroll-none relative w-full overflow-hidden bg-paper-surface dark:bg-graphite-surface flex items-center justify-center select-none ${
                  isFullscreen
                    ? 'h-full flex-1 min-h-0 rounded-none border-0 md:rounded-2xl md:border md:border-paper-border md:dark:border-graphite-border'
                    : 'h-[320px] sm:h-[380px] rounded-2xl border border-paper-border dark:border-graphite-border'
                }`}
              >
                {!webglReady && (
                  <canvas
                    ref={canvas2DRef}
                    data-testid="marble-2d-canvas"
                    width={CANVAS_SIZE}
                    height={CANVAS_SIZE}
                    className={`w-auto aspect-square rounded-xl ${
                      isFullscreen ? 'h-full max-h-full max-w-full' : 'h-full max-h-[360px]'
                    }`}
                  />
                )}

                {statusNotice && simSnapshot.status === 'playing' && (
                  <span
                    data-testid="marble-status-notice"
                    role="status"
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-10 rounded-full border border-paper-border dark:border-graphite-border bg-paper-card/90 dark:bg-graphite-card/90 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 ${
                      isFullscreen ? 'bottom-44 md:bottom-2.5' : 'bottom-2.5'
                    }`}
                  >
                    {statusNotice}
                  </span>
                )}

                {simSnapshot.status === 'cleared' && (
                  <div
                    data-testid="marble-clear-card"
                    role="status"
                    className="sb-tile-pop absolute inset-3 sm:inset-6 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl border border-emerald-600/35 bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-sm p-5 text-center"
                  >
                    {isNewBest && (
                      <span
                        data-testid="marble-new-best"
                        className="rounded-full bg-amber-600 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white"
                      >
                        New personal best
                      </span>
                    )}
                    <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                      Stage {level.id} cleared
                    </h2>
                    <p className="font-mono text-xs font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                      {simSnapshot.score} pts · {starsCollected}/{totalStars} stars · {simSnapshot.elapsedSec.toFixed(1)}s · +15 XP
                    </p>
                    {(() => {
                      const shareMomentData = buildMarbleTiltShareMoment({
                        level,
                        simSnapshot,
                        totalStars,
                        isNewBest,
                      });
                      return (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            data-testid="marble-clear-next-btn"
                            onClick={handleNextLevel}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-600 transition-colors"
                          >
                            <span>Next stage</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleRestartLevel}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-medium"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Replay stage</span>
                          </button>
                          <ShareScoreButton
                            gameId="marble-tilt-3d"
                            score={simSnapshot.score}
                            isNewBest={isNewBest}
                            headline={shareMomentData.headline}
                            highlight={shareMomentData.highlight}
                            stats={shareMomentData.stats}
                            playerName={auth?.user?.displayName || auth?.user?.name || ''}
                            testId="marble-share-btn"
                          />
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          </GamePlayArena>
        </section>

        <GameLeaderboard gameId="marble-tilt-3d" gameName="Marble Tilt 3D" auth={auth} localBest={bestScore} />

        {/* How to play */}
        <HowToPlayCard
          storageKey="marble-tilt-3d"
          defaultOpen={true}
          goal="Tilt the wooden tabletop labyrinth to roll the brass marble into the moss goal pocket while collecting golden stars and avoiding recessed holes."
          controls={[
            { label: 'Keyboard tilt', value: 'Arrow keys or W A S D' },
            { label: 'Pointer or touch', value: 'Drag on the board or hold the tilt pad' },
            { label: 'Switch stage', value: 'Use the stage selector (1 to 50 plus Endless) or press R to restart' },
          ]}
          tips={[
            'Use gentle counter-tilts to slow momentum before steering around recessed holes.',
            'Collecting all three golden stars and finishing under par time raises your clear score.',
          ]}
        />
      </div>
    </AppShell>
  );
}
