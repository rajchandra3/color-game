import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  RotateCcw,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  GameCountdownOverlay,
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
import { useTheme } from '../hooks/useTheme.js';
import { isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { MarbleTilt3DScene } from '../scene/MarbleTilt3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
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
  const rewarded = useRewardedShowcase();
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

  const {
    isCountingDown,
    countdownStep,
    countdownProgress,
    startCountdown,
    cancelCountdown,
  } = useGameResumeCountdown({
    onComplete: () => {
      lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    },
    onTabHidden: () => {
      if (isFullscreenRef.current && simRef.current.status === 'playing') {
        setIsPaused(true);
      }
    },
  });
  const isCountingDownRef = useRef(isCountingDown);
  isCountingDownRef.current = isCountingDown;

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

  const loadLevel = useCallback(
    (nextIdx, { carryScore = 0, restart = false, trackStart = true } = {}) => {
      cancelCountdown();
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
    },
    [cancelCountdown]
  );

  const handleSelectLevel = (idx) => {
    playClickSound();
    setIsPaused(false);
    loadLevel(idx, { carryScore: 0, restart: false, trackStart: hasStartedRef.current });
  };

  const handleRestartLevel = useCallback(() => {
    playClickSound();
    cancelCountdown();
    resetExitPreference();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    loadLevel(levelIndex, { carryScore: 0, restart: true });
  }, [cancelCountdown, enterFullscreen, levelIndex, loadLevel, resetExitPreference]);

  const handleStartFullscreen = useCallback(() => {
    const firstStart = !hasStartedRef.current;
    playClickSound();
    cancelCountdown();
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
  }, [cancelCountdown, enterFullscreen, levelIndex]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    cancelCountdown();
    loadLevel(levelIndex, { carryScore: 0, restart: false });
    setHasStarted(false);
    setIsPaused(false);
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen, levelIndex, loadLevel]);

  const handleExitFullscreen = useCallback(() => {
    cancelCountdown();
    keysHeldRef.current.clear();
    padTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    if (simRef.current.status === 'cleared') {
      handleEndGame();
      return;
    }
    if (hasStartedRef.current && simRef.current.status === 'playing') {
      setIsPaused(true);
    }
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen, handleEndGame]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    cancelCountdown();
    setHasStarted(true);
    setIsPaused(false);
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen]);

  const handleNextLevel = () => {
    playClickSound();
    cancelCountdown();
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
      if (
        curr.status === 'playing' &&
        isFullscreenRef.current &&
        !isPausedRef.current &&
        !isCountingDownRef.current
      ) {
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
      if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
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
    if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
    dragAnchorRef.current = { x: e.clientX, y: e.clientY };
    dragTiltRef.current = { x: 0, z: 0 };
  };

  const handleStagePointerMove = (e) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      !dragAnchorRef.current
    )
      return;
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
    if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
    padTiltRef.current = { x, z };
  };

  const clearPadTilt = () => {
    padTiltRef.current = { x: 0, z: 0 };
  };

  const nudgeTilt = (tx, tz) => {
    if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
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

  const handleStarMagnet = useCallback(async () => {
    const curr = simRef.current;
    const activeLevel = getMarbleLevel(curr.levelIndex);
    const allStarIds = (activeLevel.stars || []).map((s) => s.id);
    const missingIds = allStarIds.filter((id) => !curr.collectedStarIds.includes(id));
    if (curr.status !== 'playing' || missingIds.length === 0) return;

    playClickSound();
    keysHeldRef.current.clear();
    padTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    setIsPaused(true);

    const res = await rewarded.runRewardedVideo({
      placement: 'marble_star_magnet',
      streak: activeLevel.id,
    });
    if (!res?.granted) {
      return;
    }

    const latest = simRef.current;
    const mergedStars = Array.from(new Set([...(latest.collectedStarIds || []), ...allStarIds]));
    const addedCount = Math.max(0, mergedStars.length - (latest.collectedStarIds || []).length);
    const updated = {
      ...latest,
      collectedStarIds: mergedStars,
      score: (Number(latest.score) || 0) + addedCount * 100,
    };
    simRef.current = updated;
    setSimSnapshot(updated);
    sceneRef.current?.syncState(updated);
    playTilePressSound(mergedStars.length);
    setStatusNotice(`Star Magnet collected ${mergedStars.length}/${allStarIds.length} golden stars!`);
    setIsPaused(false);
    startCountdown();
    trackUsageAction('marble_star_magnet_used', {
      level_id: activeLevel.id,
      stars_added: addedCount,
    });
  }, [rewarded, startCountdown]);

  return (
    <AppShell
      routeKey="game-marble-tilt-3d"
      contentGroup="gaming_hub_marble_tilt_3d"
      gameId="marble-tilt-3d"
      auth={auth}
      localSessionStats={{ score: bestScore || simSnapshot.score, streak: levelIndex + 1 }}
      showVaultRail={false}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant="win" />

          <GamePageHeader
            gameId="marble-tilt-3d"
            icon={Compass}
            iconClassName="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            title="Marble Tilt 3D"
            description="Tilt the wooden labyrinth to guide the brass marble into the moss goal and collect stars."
          />

          {/* 3D Tabletop Stage + Directional Tilt Pad inside GamePlayArena */}
          <GamePlayArena
            gameId="marble-tilt-3d"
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
            headerActions={
              isFullscreen && simSnapshot.status === 'playing' && starsCollected < totalStars ? (
                <button
                  type="button"
                  data-testid="marble-star-magnet-btn"
                  onClick={handleStarMagnet}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E5A91A]/55 bg-[#FFF6D6]/90 dark:bg-[#2A2416]/90 px-2.5 py-1 text-xs font-bold text-[#975A16] dark:text-[#FFE066] backdrop-blur-md shadow-sm hover:brightness-105 transition-all whitespace-nowrap"
                >
                  <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Star Magnet</span>
                </button>
              ) : null
            }
            onStartFullscreen={handleStartFullscreen}
            onPause={
              simSnapshot.status === 'playing' && !isCountingDown
                ? () => {
                    if (isFullscreen && !isPaused && !isCountingDown && simSnapshot.status === 'playing') {
                      playClickSound();
                      keysHeldRef.current.clear();
                      padTiltRef.current = { x: 0, z: 0 };
                      dragTiltRef.current = { x: 0, z: 0 };
                      dragAnchorRef.current = null;
                      setIsPaused(true);
                    }
                  }
                : null
            }
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'flex-col' : ''}
            controls={
              <div
                className={`flex flex-col items-center gap-2.5 ${
                  isFullscreen ? 'mx-auto w-full max-w-[460px]' : 'pt-1'
                }`}
              >
                <div
                  className={`${
                    isFullscreen ? 'pointer-events-auto md:hidden ' : ''
                  }sb-play-surface touch-none overscroll-none mx-auto grid grid-cols-3 gap-2 w-[186px] rounded-2xl border border-paper-border/70 dark:border-graphite-border/70 bg-paper-card/45 dark:bg-graphite-card/45 p-1.5 backdrop-blur-md`}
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
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-amber-600/35 dark:border-amber-400/35 text-paper-ink dark:text-graphite-ink transition-all hover:border-amber-500/65 active:scale-95 active:bg-amber-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-graphite-card/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowUp className="h-5 w-5" aria-hidden="true" />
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
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-amber-600/35 dark:border-amber-400/35 text-paper-ink dark:text-graphite-ink transition-all hover:border-amber-500/65 active:scale-95 active:bg-amber-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-graphite-card/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="marble-tilt-down"
                    aria-label="Tilt board down"
                    onPointerDown={() => setPadTilt(0, 1)}
                    onPointerUp={clearPadTilt}
                    onPointerLeave={clearPadTilt}
                    onClick={() => nudgeTilt(0, 1)}
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-amber-600/35 dark:border-amber-400/35 text-paper-ink dark:text-graphite-ink transition-all hover:border-amber-500/65 active:scale-95 active:bg-amber-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-graphite-card/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowDown className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="marble-tilt-right"
                    aria-label="Tilt board right"
                    onPointerDown={() => setPadTilt(1, 0)}
                    onPointerUp={clearPadTilt}
                    onPointerLeave={clearPadTilt}
                    onClick={() => nudgeTilt(1, 0)}
                    className={`inline-flex h-12 min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl border border-amber-600/35 dark:border-amber-400/35 text-paper-ink dark:text-graphite-ink transition-all hover:border-amber-500/65 active:scale-95 active:bg-amber-500/20 ${
                      isFullscreen
                        ? 'bg-paper-card/85 dark:bg-graphite-card/85 shadow-md backdrop-blur-md'
                        : 'bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {isFullscreen && (
                  <div
                    className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/85 dark:bg-graphite-card/85 p-1.5 shadow-md backdrop-blur-md"
                    role="group"
                    aria-label="Labyrinth stages"
                  >
                    <button
                      type="button"
                      data-testid="marble-prev-level-btn"
                      aria-label="Previous stage"
                      disabled={levelIndex <= 0}
                      onClick={() => handleSelectLevel(Math.max(0, levelIndex - 1))}
                      className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/90 dark:bg-graphite-surface/90 text-paper-ink dark:text-graphite-ink transition-colors hover:border-amber-500/55 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <select
                      data-testid="marble-level-select"
                      aria-label="Select stage"
                      value={levelIndex}
                      onChange={(e) => handleSelectLevel(Number(e.target.value))}
                      className="h-11 min-h-[44px] min-w-0 max-w-[172px] sm:max-w-[216px] rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/90 dark:bg-graphite-surface/90 px-3 py-1.5 font-mono text-xs font-semibold text-paper-ink dark:text-graphite-ink focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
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
                      className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/90 dark:bg-graphite-surface/90 text-paper-ink dark:text-graphite-ink transition-colors hover:border-amber-500/55 active:scale-95"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-testid="marble-arena-restart-btn"
                      onClick={handleRestartLevel}
                      className="inline-flex h-11 min-h-[44px] items-center gap-1.5 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/90 dark:bg-graphite-surface/90 px-3.5 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink transition-colors hover:border-amber-500/55 active:scale-95"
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

                {isFullscreen && isPaused && simSnapshot.status === 'playing' && (
                  <GamePauseOverlay
                    gameId="marble-tilt-3d"
                    testId="marble-paused-overlay"
                    resumeTestId="marble-resume-btn"
                    restartTestId="marble-pause-restart-btn"
                    onResume={() => {
                      setIsPaused(false);
                      startCountdown();
                    }}
                    onRestart={() => {
                      cancelCountdown();
                      setIsPaused(false);
                      handleRestartLevel();
                    }}
                    surface="dark"
                  />
                )}

                {isFullscreen && isCountingDown && simSnapshot.status === 'playing' && (
                  <GameCountdownOverlay
                    step={countdownStep}
                    progressFraction={countdownProgress}
                    testId="marble-countdown-overlay"
                    valueTestId="marble-countdown-value"
                  />
                )}

                {isFullscreen && simSnapshot.status === 'cleared' && (() => {
                  const shareMomentData = buildMarbleTiltShareMoment({
                    level,
                    simSnapshot,
                    totalStars,
                    isNewBest,
                  });
                  return (
                    <div className="sb-tile-pop absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/70 px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm">
                      <PostGameResultCard
                        testId="marble-clear-card"
                        role="status"
                        variant="adaptive"
                        gameId="marble-tilt-3d"
                        gameTitle="Marble Tilt 3D"
                        headline={`Stage ${level.id} cleared`}
                        subheadline={`${simSnapshot.score} pts · ${starsCollected}/${totalStars} stars · ${simSnapshot.elapsedSec.toFixed(1)}s`}
                        score={simSnapshot.score}
                        scoreUnit="pts"
                        personalBest={Math.max(bestScore, simSnapshot.score)}
                        isNewBest={isNewBest}
                        newBestTestId="marble-new-best"
                        xpEarned={15}
                        highlights={[
                          { label: 'Stars', value: `${starsCollected}/${totalStars} stars` },
                          { label: 'Time', value: `${simSnapshot.elapsedSec.toFixed(1)}s` },
                          { label: 'Falls', value: String(simSnapshot.falls || 0) },
                        ]}
                        primaryAction={
                          <button
                            type="button"
                            data-testid="marble-clear-next-btn"
                            onClick={handleNextLevel}
                            className="gh-btn-primary min-h-[44px] w-full px-5 py-2 text-sm sm:text-base"
                          >
                            <span>Next stage</span>
                          </button>
                        }
                        playAgainLabel="Replay stage"
                        playAgainTestId="marble-replay-stage-btn"
                        onPlayAgain={handleRestartLevel}
                        extraActions={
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
                        }
                      />
                    </div>
                  );
                })()}
              </div>
            </div>
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="marble-tilt-3d" gameName="Marble Tilt 3D" auth={auth} localBest={bestScore} />
        </div>

        {/* How to play */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="marble-tilt-3d"
            defaultOpen={true}
            goal="Tilt the wooden tabletop labyrinth to roll the brass marble into the moss goal pocket while collecting golden stars and avoiding recessed holes."
            controls={[
              { label: 'Keyboard tilt', value: 'Arrow keys or W A S D' },
              { label: 'Pointer or touch', value: 'Drag on the board or hold the tilt pad' },
              { label: 'Switch stage', value: 'Select stages 1 to 50 plus Endless inside the game or press R to restart' },
            ]}
            tips={[
              'Use gentle counter-tilts to slow momentum before steering around recessed holes.',
              'Collecting all three golden stars and finishing under par time raises your clear score.',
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
