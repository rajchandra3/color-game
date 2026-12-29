import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Leaf, Target } from 'lucide-react';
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
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { useTheme } from '../hooks/useTheme.js';
import { StackTower3DScene, isWebGLAvailable } from '../scene/StackTower3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
} from '../components/GameMechanicsOverlays.jsx';
import {
  STACK_MODES,
  applyStackPerk,
  bankStackPot,
  createInitialStackState,
  dropCurrentSlab,
  getStackMode,
  reviveStackTowerState,
  spendStackEnergy,
  stepStackOscillation,
} from '../services/games/stackTower3DEngine.js';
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
  playLossSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playTilePressSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_stack_tower_3d_best';
const CANVAS_W = 560;
const CANVAS_H = 380;

export function buildStackTowerShareMoment(state, { isNewBest = false } = {}) {
  const floor = Math.max(0, Number(state?.floor || 0));
  const streak = Math.max(0, Number(state?.maxPerfectStreak || 0));
  const modeLabel = state?.mode === 'precision' ? 'Precision' : 'Zen';

  let headline = 'Tower settled';
  if (isNewBest) {
    headline = 'New tower record';
  } else if (floor >= 35) {
    headline = 'Skyline legend';
  } else if (floor >= 20) {
    headline = 'Cloud-level stack';
  } else if (floor >= 10) {
    headline = 'Steady architect';
  } else if (floor === 0) {
    headline = 'First block missed';
  }

  let highlight;
  if (streak >= 10) {
    highlight = `${streak} perfect drops in a row across ${floor} floors`;
  } else if (streak >= 3) {
    highlight = `${streak} perfect drops in a row on ${modeLabel} mode`;
  } else if (floor >= 15) {
    highlight = `Stacked ${floor} floors high in ${modeLabel} mode`;
  } else if (floor > 0) {
    highlight = `Built ${floor} ${floor === 1 ? 'floor' : 'floors'} in ${modeLabel} mode`;
  } else {
    highlight = `Missed floor 1 in ${modeLabel} mode — ready for a rematch`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Floors', value: floor },
      { label: 'Best streak', value: streak },
      { label: 'Mode', value: modeLabel },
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
  const rewarded = useRewardedShowcase();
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
  const [endedManually, setEndedManually] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [statusNotice, setStatusNotice] = useState('Press Space or Drop to place the first block.');
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('milestone');
  const [ghostSplit, setGhostSplit] = useState(null);

  const ghostRecorderRef = useRef(createGhostRecorder('stack-tower-3d'));
  const bestGhostRef = useRef(loadBestGhost('stack-tower-3d'));

  const stageHostRef = useRef(null);
  const canvas2dRef = useRef(null);
  const sceneRef = useRef(null);
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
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
    onTabHidden: () => {
      if (isFullscreenRef.current && stateRef.current.status === 'playing') {
        setIsPaused(true);
      }
    },
  });
  const isCountingDownRef = useRef(isCountingDown);
  isCountingDownRef.current = isCountingDown;
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const startedAtRef = useRef(Date.now());
  const gameOverRecordedRef = useRef(false);
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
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
    if (gameState.status !== 'playing' || isPaused || isCountingDown || !isFullscreen) {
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

      if (stateRef.current.pendingPerkChoices) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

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
  }, [draw2DFallback, gameState.status, isCountingDown, isFullscreen, isPaused, webglSupported]);

  const startRun = useCallback(
    (targetMode = stateRef.current.mode, isRestart = false) => {
      playClickSound();
      cancelCountdown();
      const fresh = {
        ...createInitialStackState(targetMode, bestScoreRef.current),
        status: 'playing',
      };
      stateRef.current = fresh;
      setGameState(fresh);
      setIsPaused(false);
      setEndedManually(false);
      setIsNewBest(false);
      setGhostSplit(null);
      ghostRecorderRef.current = createGhostRecorder('stack-tower-3d');
      bestGhostRef.current = loadBestGhost('stack-tower-3d');
      setStatusNotice('Tap the stage or press Space to drop each block.');
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      xpAwardedRef.current = false;
      enterFullscreen();
      trackGameStarted({ gameId: 'stack-tower-3d', mode: targetMode, restart: isRestart });
    },
    [cancelCountdown, enterFullscreen]
  );

  const handleEndGame = useCallback(() => {
    playClickSound();
    cancelCountdown();
    const fresh = createInitialStackState(stateRef.current.mode, bestScoreRef.current);
    stateRef.current = fresh;
    setGameState(fresh);
    setIsPaused(false);
    setEndedManually(false);
    setIsNewBest(false);
    setStatusNotice('Press Space or Drop to place the first block.');
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen]);

  const handleExitFullscreen = useCallback(() => {
    cancelCountdown();
    if (stateRef.current.gameOver || stateRef.current.status === 'ready') {
      handleEndGame();
      return;
    }
    if (stateRef.current.status === 'playing') {
      setIsPaused(true);
    }
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen, handleEndGame]);

  const handleOpenFullscreen = useCallback(() => {
    playClickSound();
    cancelCountdown();
    if (isPausedRef.current && stateRef.current.status === 'playing' && !stateRef.current.gameOver) {
      setIsPaused(false);
      enterFullscreen();
      startCountdown();
      return;
    }
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen, startCountdown]);

  const handlePauseGame = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      stateRef.current.status !== 'playing' ||
      stateRef.current.gameOver
    ) {
      return;
    }
    setIsPaused(true);
  }, []);

  const handlePauseEndGame = useCallback(() => {
    const curr = stateRef.current;
    cancelCountdown();
    if ((curr.score || 0) > 0 || (curr.floor || 0) > 0) {
      const endedState = {
        ...curr,
        status: 'gameover',
        gameOver: true,
      };
      stateRef.current = endedState;
      setGameState(endedState);
      setIsPaused(false);
      setEndedManually(true);
      if (!gameOverRecordedRef.current) {
        gameOverRecordedRef.current = true;
        const firstCompletion = !completionTrackedRef.current;
        const shouldAwardXp = !xpAwardedRef.current;
        xpAwardedRef.current = true;
        const finalScore = endedState.score;
        const finalFloor = endedState.floor;
        const rec = recordGameResult({
          gameId: 'stack-tower-3d',
          score: finalScore,
          label: `${finalScore} pts (Fl ${finalFloor})`,
          xpEarned: shouldAwardXp ? (finalFloor > 0 ? 15 : 5) : 0,
          incrementSession: shouldAwardXp,
        });
        const wonBest =
          Boolean(rec?.isNewBest) || (finalScore > 0 && finalScore > bestScoreRef.current);
        if (wonBest) {
          const nextBest = Math.max(bestScoreRef.current, finalScore);
          setBestScore(nextBest);
          persistBestScore(nextBest);
          setIsNewBest(true);
        }
        if (firstCompletion) {
          completionTrackedRef.current = true;
          const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
          trackGameCompleted({
            gameId: 'stack-tower-3d',
            mode: endedState.mode,
            score: finalScore,
            durationSec,
            level: finalFloor,
            won: finalFloor >= 10,
            isNewBest: wonBest,
            extra: {
              max_perfect_streak: endedState.maxPerfectStreak,
              reason: 'ended',
            },
          });
        }
      }
      return;
    }
    handleEndGame();
  }, [cancelCountdown, handleEndGame]);

  const handleModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode === stateRef.current.mode && stateRef.current.status === 'ready') return;
      playClickSound();
      cancelCountdown();
      const fresh = createInitialStackState(nextMode, bestScoreRef.current);
      stateRef.current = fresh;
      setGameState(fresh);
      setIsPaused(false);
      setEndedManually(false);
      setIsNewBest(false);
      setStatusNotice(`${getStackMode(nextMode).description}. Press Space or Start to build.`);
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      xpAwardedRef.current = false;
    },
    [cancelCountdown]
  );

  const handleDropAction = useCallback(() => {
    const curr = stateRef.current;
    if (curr.status !== 'playing' || curr.gameOver || curr.pendingPerkChoices) return;

    const dropRes = dropCurrentSlab(curr);
    stateRef.current = dropRes.state;
    setGameState(dropRes.state);

    recordGhostSample(
      ghostRecorderRef.current,
      dropRes.state.elapsedSec || 0,
      dropRes.state.score || 0
    );
    if (bestGhostRef.current) {
      const split = sampleGhostDelta(
        bestGhostRef.current,
        dropRes.state.elapsedSec || 0,
        dropRes.state.score || 0,
        { unit: 'pts' }
      );
      if (split?.hasGhost) setGhostSplit(split);
    }

    if (dropRes.gameOver) {
      saveGhostIfBest(ghostRecorderRef.current, dropRes.state.score || 0);
      bestGhostRef.current = loadBestGhost('stack-tower-3d');
      playLossSound();
      setStatusNotice(`Tower settled at floor ${dropRes.state.floor}.`);
      unlockActionAds({ trigger: 'stack_tower_3d_over' });
      requestInterRunBreak();

      if (!gameOverRecordedRef.current) {
        gameOverRecordedRef.current = true;
        const firstCompletion = !completionTrackedRef.current;
        const shouldAwardXp = !xpAwardedRef.current;
        xpAwardedRef.current = true;
        const finalScore = dropRes.state.score;
        const finalFloor = dropRes.state.floor;
        const rec = recordGameResult({
          gameId: 'stack-tower-3d',
          score: finalScore,
          label: `${finalScore} pts (Fl ${finalFloor})`,
          xpEarned: shouldAwardXp ? (finalFloor > 0 ? 15 : 5) : 0,
          incrementSession: shouldAwardXp,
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
        if (firstCompletion) {
          completionTrackedRef.current = true;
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
      }
      return;
    }

    if (dropRes.perfect) {
      playWinSound(Math.min(dropRes.state.perfectStreak, 6));
      playPerfectTimingSound();
      if ((dropRes.state.combo?.pitchStep || 0) >= 2) {
        playComboStepSound(dropRes.state.combo.pitchStep);
      }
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
      const prevAxisSize = curr.current?.axis === 'z' ? curr.current?.depth : curr.current?.width;
      const placedAxisSize = curr.current?.axis === 'z' ? dropRes.placed?.depth : dropRes.placed?.width;
      const offPct =
        prevAxisSize > 0 && placedAxisSize > 0
          ? Math.max(1, Math.round(((prevAxisSize - placedAxisSize) / prevAxisSize) * 100))
          : 0;
      if (offPct > 0 && offPct <= 14) {
        setStatusNotice(`So close — ${offPct}% off perfect (+${dropRes.points} pts)`);
      } else {
        setStatusNotice(`Placed on floor ${dropRes.state.floor} (+${dropRes.points} pts)`);
      }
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

  const handleReviveTower = useCallback(async () => {
    const curr = stateRef.current;
    if (!curr.gameOver) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'stack_revive',
      streak: curr.floor,
    });
    if (!res?.granted) return;

    cancelCountdown();
    const revived = reviveStackTowerState(stateRef.current);
    stateRef.current = revived;
    setGameState(revived);
    setIsPaused(false);
    setEndedManually(false);
    gameOverRecordedRef.current = false;
    setStatusNotice(`Tower revived at floor ${revived.floor}. Get ready!`);
    enterFullscreen();
    startCountdown();
    trackUsageAction('stack_tower_revived', {
      mode: revived.mode,
      floor: revived.floor,
      score: revived.score,
      revive_count: revived.reviveCount || 1,
    });
  }, [cancelCountdown, enterFullscreen, rewarded, startCountdown]);

  actionHandlerRef.current = handleDropAction;
  restartHandlerRef.current = () => startRun(stateRef.current.mode, true);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        if (stateRef.current.status !== 'playing' || stateRef.current.gameOver) return;
        e.preventDefault();
        actionHandlerRef.current?.();
      } else if (e.key === 'r' || e.key === 'R') {
        if (stateRef.current.status !== 'playing') return;
        e.preventDefault();
        restartHandlerRef.current?.();
      } else if (e.key === 'p' || e.key === 'P') {
        if (stateRef.current.status !== 'playing' || stateRef.current.gameOver) return;
        e.preventDefault();
        playClickSound();
        setIsPaused(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleBankPot = useCallback(() => {
    const curr = stateRef.current;
    const updated = bankStackPot(curr);
    if (updated === curr) return;
    playBankPotSound();
    stateRef.current = updated;
    setGameState(updated);
    setStatusNotice(`Banked tower pot (+${curr.pot?.unbanked || 0} pts)`);
  }, []);

  const handleSpendEnergy = useCallback((mode) => {
    const res = spendStackEnergy(stateRef.current, mode);
    if (!res.spent) return;
    if (mode === 'overdrive') {
      playPowerSpikeSound();
      setStatusNotice('Power Surge active — 2x score and magnetic snap');
    } else {
      playClickSound();
      setStatusNotice('Stabilizer armed — next drop will not shrink');
    }
    stateRef.current = res.state;
    setGameState(res.state);
  }, []);

  const handleSelectPerk = useCallback((perk) => {
    const updated = applyStackPerk(stateRef.current, perk);
    playPerfectTimingSound();
    stateRef.current = updated;
    setGameState(updated);
    setStatusNotice(`Upgrade active: ${perk.name}`);
  }, []);

  const modeCfg = getStackMode(gameState.mode);

  return (
    <AppShell
      routeKey="game-stack-tower-3d"
      contentGroup="gaming_hub_stack_tower_3d"
      gameId="stack-tower-3d"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: gameState.score || bestScore, streak: gameState.maxPerfectStreak }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          <GamePageHeader
            gameId="stack-tower-3d"
            icon={Layers}
            iconClassName="bg-amber-500/15 text-amber-800 dark:text-amber-300"
            title="Stack Tower 3D"
            description="Drop sliding slabs squarely above the block below to build a towering stack."
          />

          {/* Interactive 3D / 2D Stage wrapped in True Full-Screen Chromeless GamePlayArena */}
          <GamePlayArena
            gameId="stack-tower-3d"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            controls={null}
            paused={isPaused && gameState.status === 'playing' && !gameState.gameOver}
            ended={gameState.gameOver}
            title="Stack Tower 3D"
            musicMood="arcade"
            musicPlaying={
              isFullscreen && !isPaused && gameState.status === 'playing' && !gameState.gameOver
            }
            onStartFullscreen={handleOpenFullscreen}
            onPause={
              gameState.status === 'playing' && !gameState.gameOver && !isPaused && !isCountingDown
                ? handlePauseGame
                : null
            }
            onResume={handleOpenFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'w-full h-full' : ''}
          >
            <div
              data-testid="stack-stage"
              data-status={gameState.status}
              data-mode={gameState.mode}
              data-floor={gameState.floor}
              onClick={() => {
                if (
                  isFullscreen &&
                  !isPaused &&
                  !isCountingDown &&
                  gameState.status === 'playing' &&
                  !gameState.gameOver
                ) {
                  handleDropAction();
                }
              }}
              style={{ touchAction: 'none' }}
              className={`relative mx-auto overflow-hidden bg-paper-surface dark:bg-graphite-surface cursor-pointer sb-play-surface touch-none overscroll-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0'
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

              {/* Screen 2: Chromeless Floating Gameplay HUD */}
              {isFullscreen && gameState.status === 'playing' && !gameState.gameOver && (
                <>
                  <ArcadeGameplayHud
                    testId="stack-playing-hud"
                    dimmed={isPaused || isCountingDown}
                    surface="dark"
                    leftMetric={{
                      label: 'Floor',
                      value: gameState.floor,
                      testId: 'stack-hud-floor',
                    }}
                    centerMetric={{
                      label: 'Score',
                      value: gameState.score,
                      testId: 'stack-hud-score',
                    }}
                  />
                  {!isPaused && !isCountingDown && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-x-2 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-20 flex justify-center"
                    >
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
                  )}
                </>
              )}

              {/* Pick One of Three Perk Modal (#5 + #6 Synergy) */}
              <PickOneOfThreeModal
                open={Boolean(
                  isFullscreen &&
                    gameState.status === 'playing' &&
                    !gameState.gameOver &&
                    gameState.pendingPerkChoices
                )}
                options={gameState.pendingPerkChoices || []}
                ownedPerks={gameState.ownedPerks || []}
                onSelect={handleSelectPerk}
                title="Tower Upgrade"
                subtitle="Pick one run perk — the other two vanish"
                variant="dark"
              />

              {/* Screen 2: Bottom-Right Circular Yellow Pause Button */}
              {isFullscreen &&
                gameState.status === 'playing' &&
                !gameState.gameOver &&
                !isPaused &&
                !isCountingDown && (
                  <ArcadePauseButton testId="stack-pause-btn" onClick={handlePauseGame} />
                )}

              {/* Non-blocking floating status pill above tap hint */}
              {isFullscreen &&
                gameState.status === 'playing' &&
                !gameState.gameOver &&
                statusNotice && (
                  <div
                    className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center pl-4 pr-20 sm:px-4 ${
                      gameState.floor === 0 && !isPaused && !isCountingDown
                        ? 'bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+2.75rem)]'
                        : 'bottom-[max(1.35rem,env(safe-area-inset-bottom))]'
                    }`}
                  >
                    <span
                      data-testid="stack-status-text"
                      role="status"
                      className="inline-flex items-center rounded-full border border-white/15 bg-[#080F27]/75 px-3.5 py-1 text-xs font-semibold text-[#F7F9FF] shadow-sm backdrop-blur-md"
                    >
                      {statusNotice}
                    </span>
                  </div>
                )}

              {/* Crisp tactile tap hint on floor 0 */}
              {gameState.status === 'playing' &&
                !gameState.gameOver &&
                !isPaused &&
                !isCountingDown &&
                gameState.floor === 0 && (
                  <div
                    data-testid="stack-tap-hint"
                    className="pointer-events-none absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-10 flex justify-center pl-4 pr-20 sm:px-4"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC943]/45 bg-[#080F27]/80 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#FFE680] shadow-md backdrop-blur-md">
                      Tap anywhere to drop
                    </span>
                  </div>
                )}

              {/* Screen 1: Ready Intro Overlay with Mode Selector */}
              {gameState.status === 'ready' && (
                <GameIntroOverlay
                  gameId="stack-tower-3d"
                  testId="stack-ready-overlay"
                  startTestId="stack-start-btn"
                  startLabel="Start Tower"
                  objective="Stack with calm precision — time each slab drop directly over the tower."
                  controlsHint="Tap anywhere or press Space / Enter to drop · R to restart"
                  surface="dark"
                  onBack={handleEndGame}
                  onStart={() => startRun(gameState.mode, false)}
                  modeSelector={
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mx-auto inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#986BFF]/35 bg-[#0D1638]/90 p-1.5"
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
                            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-sm'
                                : 'text-[#D7E0F8] hover:bg-white/10'
                            }`}
                          >
                            {m.key === 'precision' ? (
                              <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Leaf className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{m.key === 'precision' ? `${m.label} · 1.5×` : m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  }
                />
              )}

              {/* Screen 3: In-Fullscreen Pause Overlay */}
              {isFullscreen && isPaused && gameState.status === 'playing' && !gameState.gameOver && (
                <GamePauseOverlay
                  gameId="stack-tower-3d"
                  testId="stack-paused-overlay"
                  resumeTestId="stack-resume-btn"
                  restartTestId="stack-pause-restart-btn"
                  changeModeTestId="stack-pause-mode-btn"
                  endGameTestId="stack-pause-end-btn"
                  onResume={() => {
                    setIsPaused(false);
                    startCountdown();
                  }}
                  onRestart={() => {
                    cancelCountdown();
                    setIsPaused(false);
                    startRun(gameState.mode, true);
                  }}
                  onChangeMode={() => {
                    cancelCountdown();
                    const fresh = createInitialStackState(gameState.mode, bestScoreRef.current);
                    stateRef.current = fresh;
                    setGameState(fresh);
                    setIsPaused(false);
                    setEndedManually(false);
                    setIsNewBest(false);
                  }}
                  onEndGame={handlePauseEndGame}
                  surface="dark"
                />
              )}

              {/* Screen 4: 3 -> 2 -> 1 -> GO! Resume Countdown Overlay */}
              {isFullscreen &&
                isCountingDown &&
                gameState.status === 'playing' &&
                !gameState.gameOver && (
                  <GameCountdownOverlay
                    step={countdownStep}
                    progressFraction={countdownProgress}
                    testId="stack-countdown-overlay"
                    valueTestId="stack-countdown-value"
                  />
                )}

              {/* Screen 5: Game Over / Manual End Results Overlay */}
              {gameState.gameOver && (() => {
                const shareMomentData = buildStackTowerShareMoment(gameState, { isNewBest });
                return (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/80 px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm cursor-default"
                  >
                    <PostGameResultCard
                      variant="dark"
                      testId="stack-gameover-overlay"
                      gameId="stack-tower-3d"
                      gameTitle="Stack Tower 3D"
                      headline={endedManually ? 'Session Complete' : 'Tower complete'}
                      score={gameState.score}
                      scoreUnit="pts"
                      personalBest={Math.max(bestScore, gameState.score)}
                      isNewBest={isNewBest}
                      newBestTestId="stack-new-best"
                      newBestLabel="New personal best"
                      xpEarned={gameState.floor > 0 ? 15 : 5}
                      highlights={[
                        { label: 'Floor', value: `Floor ${gameState.floor}` },
                        { label: 'Best streak', value: `${gameState.maxPerfectStreak}x` },
                        { label: 'Mode', value: modeCfg.label },
                      ]}
                      onRevive={endedManually ? null : handleReviveTower}
                      reviveTestId="stack-revive-btn"
                      reviveLabel="Revive Tower"
                      playAgainLabel="Play Again"
                      playAgainTestId="stack-play-again-btn"
                      onPlayAgain={() => startRun(gameState.mode, true)}
                      onExitFullscreen={handleEndGame}
                      extraActions={
                        <ShareScoreButton
                          gameId="stack-tower-3d"
                          score={gameState.score}
                          isNewBest={isNewBest}
                          headline={shareMomentData.headline}
                          highlight={shareMomentData.highlight}
                          stats={shareMomentData.stats}
                          playerName={auth?.user?.displayName || auth?.user?.name || ''}
                          testId="stack-share-btn"
                        />
                      }
                    />
                  </div>
                );
              })()}
            </div>
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="stack-tower-3d" gameName="Stack Tower 3D" auth={auth} localBest={bestScore} />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="stack-tower-3d"
            title="How to play"
            goal="Time each moving block drop directly above the slab below to build as tall a tower as possible."
            controls={[
              { label: 'Drop block', value: 'Click or tap the stage, or press Space / Enter' },
              { label: 'Modes', value: 'Zen (forgiving snap) or Precision (faster glide, 1.5x score)' },
              { label: 'Restart', value: 'Press R anytime during play' },
            ]}
            tips={[
              'Overhanging edges shear off and shrink your landing area for the next floor.',
              'Chain 5 consecutive perfect snaps to slightly widen your current slab, or use Revive Tower if you miss a drop.',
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
