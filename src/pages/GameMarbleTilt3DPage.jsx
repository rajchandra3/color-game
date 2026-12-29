import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
} from 'lucide-react';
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
import { isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { MarbleTilt3DScene } from '../scene/MarbleTilt3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
} from '../components/GameMechanicsOverlays.jsx';
import {
  BOARD_HALF_SIZE,
  MARBLE_FEATURED_LEVEL_COUNT,
  MARBLE_LEVELS,
  MARBLE_RADIUS,
  applyMarblePerk,
  bankMarblePot,
  createMarbleState,
  getMarbleLevel,
  spendMarbleEnergy,
  stepMarblePhysics,
  triggerMarbleShortcutBoost,
} from '../services/games/marbleTilt3DEngine.js';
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
    resetExitPreference,
  } = useGameFullscreen(false);

  const [levelIndex, setLevelIndex] = useState(() => getMarbleLevel(initialLevelIndex).id - 1);
  const [simSnapshot, setSimSnapshot] = useState(() => createMarbleState(initialLevelIndex));
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [manualEnded, setManualEnded] = useState(false);
  const [hasTiltedYet, setHasTiltedYet] = useState(false);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [burstTick, setBurstTick] = useState(0);
  const [ghostSplit, setGhostSplit] = useState(null);

  const ghostRecorderRef = useRef(createGhostRecorder('marble-tilt-3d'));
  const bestGhostRef = useRef(loadBestGhost('marble-tilt-3d'));

  const stageContainerRef = useRef(null);
  const canvas2DRef = useRef(null);
  const sceneRef = useRef(null);
  const simRef = useRef(simSnapshot);
  simRef.current = simSnapshot;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const manualEndedRef = useRef(manualEnded);
  manualEndedRef.current = manualEnded;
  const manualEndRecordedRef = useRef(false);
  const isAdBreakOpenRef = useRef(false);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;

  useEffect(() => {
    isAdBreakOpenRef.current = Boolean(rewarded.modalState.open);
  }, [rewarded.modalState.open]);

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
      if (
        isFullscreenRef.current &&
        hasStartedRef.current &&
        !manualEndedRef.current &&
        simRef.current.status === 'playing'
      ) {
        setIsPaused(true);
      }
    },
  });
  const isCountingDownRef = useRef(isCountingDown);
  isCountingDownRef.current = isCountingDown;

  const keysHeldRef = useRef(new Set());
  const gyroTiltRef = useRef({ x: 0, z: 0 });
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

    const tx = Math.max(-1, Math.min(1, kx + dragTiltRef.current.x + gyroTiltRef.current.x));
    const tz = Math.max(-1, Math.min(1, kz + dragTiltRef.current.z + gyroTiltRef.current.z));
    return { tiltX: tx, tiltZ: tz };
  }, []);

  // Optional passive deviceorientation tilt support during active fullscreen play
  useEffect(() => {
    if (
      !isFullscreen ||
      !hasStarted ||
      manualEnded ||
      isPaused ||
      isCountingDown ||
      rewarded.modalState.open ||
      simSnapshot.status !== 'playing'
    ) {
      gyroTiltRef.current = { x: 0, z: 0 };
      return undefined;
    }

    const onDeviceOrientation = (e) => {
      const gamma = Number(e?.gamma);
      const beta = Number(e?.beta);
      if (!Number.isFinite(gamma) && !Number.isFinite(beta)) return;
      const gx = Number.isFinite(gamma) ? Math.max(-1, Math.min(1, gamma / 28)) : 0;
      const gz = Number.isFinite(beta) ? Math.max(-1, Math.min(1, beta / 28)) : 0;
      gyroTiltRef.current = { x: gx, z: gz };
      if (Math.abs(gx) > 0.08 || Math.abs(gz) > 0.08) {
        setHasTiltedYet(true);
      }
    };

    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      gyroTiltRef.current = { x: 0, z: 0 };
    };
  }, [
    hasStarted,
    isCountingDown,
    isFullscreen,
    isPaused,
    manualEnded,
    rewarded.modalState.open,
    simSnapshot.status,
  ]);

  // Auto-fade the Stage 1 "Drag anywhere to tilt" hint after a few seconds
  useEffect(() => {
    if (
      !isFullscreen ||
      !hasStarted ||
      manualEnded ||
      isPaused ||
      isCountingDown ||
      simSnapshot.status !== 'playing' ||
      levelIndex !== 0 ||
      hasTiltedYet
    ) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setHasTiltedYet(true);
    }, 4500);
    return () => clearTimeout(timer);
  }, [
    hasStarted,
    hasTiltedYet,
    isCountingDown,
    isFullscreen,
    isPaused,
    levelIndex,
    manualEnded,
    simSnapshot.status,
  ]);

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
      setGhostSplit(null);
      ghostRecorderRef.current = createGhostRecorder(`marble-tilt-3d-l${safeIdx + 1}`);
      bestGhostRef.current = loadBestGhost(`marble-tilt-3d-l${safeIdx + 1}`);
      setManualEnded(false);
      manualEndRecordedRef.current = false;
      gyroTiltRef.current = { x: 0, z: 0 };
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
    setManualEnded(false);
    manualEndRecordedRef.current = false;
    setHasStarted(true);
    setIsPaused(false);
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    enterFullscreen();
    loadLevel(levelIndex, { carryScore: 0, restart: true, trackStart: true });
  }, [cancelCountdown, enterFullscreen, levelIndex, loadLevel, resetExitPreference]);

  const handleOpenFullscreen = useCallback(() => {
    playClickSound();
    cancelCountdown();
    resetExitPreference();
    if (isPausedRef.current && hasStartedRef.current) {
      setIsPaused(false);
      lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      enterFullscreen();
      startCountdown();
      return;
    }
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen, resetExitPreference, startCountdown]);

  const handleBeginStage = useCallback(() => {
    cancelCountdown();
    resetExitPreference();
    setManualEnded(false);
    manualEndRecordedRef.current = false;
    setHasStarted(true);
    setIsPaused(false);
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    trackGameStarted({
      gameId: 'marble-tilt-3d',
      mode: `level_${levelIndex + 1}`,
      restart: false,
    });
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen, levelIndex, resetExitPreference]);

  const handlePauseGame = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      !hasStartedRef.current ||
      manualEndedRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      simRef.current.status !== 'playing'
    ) {
      return;
    }
    keysHeldRef.current.clear();
    gyroTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    setIsPaused(true);
  }, []);

  const handleEndGame = useCallback(() => {
    playClickSound();
    cancelCountdown();
    loadLevel(levelIndex, { carryScore: 0, restart: false, trackStart: false });
    setManualEnded(false);
    manualEndRecordedRef.current = false;
    setHasStarted(false);
    setIsPaused(false);
    exitFullscreen();
  }, [cancelCountdown, exitFullscreen, levelIndex, loadLevel]);

  const handlePauseEndGame = useCallback(() => {
    const curr = simRef.current;
    const collectedCount = curr.collectedStarIds?.length || 0;
    cancelCountdown();
    if ((curr.score || 0) > 0 || collectedCount > 0) {
      setIsPaused(false);
      setManualEnded(true);
      if (!manualEndRecordedRef.current) {
        manualEndRecordedRef.current = true;
        const finalScore = Number(curr.score) || 0;
        const beatLocal = finalScore > 0 && finalScore > bestScoreRef.current;
        if (beatLocal) {
          bestScoreRef.current = finalScore;
          setBestScore(finalScore);
          persistBestScore(finalScore);
        }
        const rec = recordGameResult({
          gameId: 'marble-tilt-3d',
          score: finalScore,
          label: `${finalScore} pts`,
          xpEarned: finalScore > 0 ? 10 : 5,
        });
        const newBest = Boolean(rec?.isNewBest || beatLocal);
        setIsNewBest(newBest);
        trackGameCompleted({
          gameId: 'marble-tilt-3d',
          mode: `level_${curr.levelId}`,
          score: finalScore,
          durationSec: Math.max(1, Math.round(curr.elapsedSec || 1)),
          level: curr.levelId,
          won: false,
          isNewBest: newBest,
          extra: {
            stars_collected: collectedCount,
            falls: curr.falls || 0,
            reason: 'ended',
          },
        });
      }
      return;
    }
    handleEndGame();
  }, [cancelCountdown, handleEndGame]);

  const handleExitFullscreen = useCallback(() => {
    cancelCountdown();
    keysHeldRef.current.clear();
    gyroTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    if (
      !hasStartedRef.current ||
      manualEndedRef.current ||
      simRef.current.status === 'cleared'
    ) {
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
    startCountdown();
  }, [cancelCountdown, enterFullscreen, startCountdown]);

  const handleNextLevel = () => {
    playClickSound();
    cancelCountdown();
    setManualEnded(false);
    manualEndRecordedRef.current = false;
    setHasStarted(true);
    setIsPaused(false);
    lastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    enterFullscreen();
    loadLevel(levelIndex + 1, { carryScore: simSnapshot.score, restart: false, trackStart: true });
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
        hasStartedRef.current &&
        !manualEndedRef.current &&
        !isPausedRef.current &&
        !isCountingDownRef.current &&
        !isAdBreakOpenRef.current
      ) {
        const { tiltX, tiltZ } = computeTiltVector();
        const { state: nextState, events } = stepMarblePhysics(curr, { tiltX, tiltZ, dt });
        simRef.current = nextState;

        recordGhostSample(
          ghostRecorderRef.current,
          nextState.elapsedSec || 0,
          nextState.score || 0
        );
        if (bestGhostRef.current) {
          const split = sampleGhostDelta(
            bestGhostRef.current,
            nextState.elapsedSec || 0,
            nextState.score || 0,
            { unit: 'pts' }
          );
          if (split?.hasGhost) setGhostSplit(split);
        }

        for (const ev of events) {
          if (ev.type === 'star') {
            playTilePressSound(nextState.collectedStarIds.length);
            if ((ev.comboStep || 0) >= 2) {
              playComboStepSound(ev.comboStep);
            }
          } else if (ev.type === 'shield_save') {
            playPerfectTimingSound();
            setStatusNotice('Brake Shield saved marble from the hole');
          } else if (ev.type === 'hole') {
            playLossSound();
            setStatusNotice('Fell into a hole — returned to start.');
          } else if (ev.type === 'goal') {
            saveGhostIfBest(ghostRecorderRef.current, nextState.score || 0);
            bestGhostRef.current = loadBestGhost(`marble-tilt-3d-l${nextState.levelId}`);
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
      if (
        !isFullscreenRef.current ||
        !hasStartedRef.current ||
        manualEndedRef.current ||
        isPausedRef.current ||
        isCountingDownRef.current ||
        isAdBreakOpenRef.current
      ) {
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (TILT_KEYS.has(e.key)) {
        e.preventDefault();
        keysHeldRef.current.add(e.key);
        setHasTiltedYet(true);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestartLevel();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        handlePauseGame();
      }
    };

    const onKeyUp = (e) => {
      keysHeldRef.current.delete(e.key);
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
      gyroTiltRef.current = { x: 0, z: 0 };
      dragTiltRef.current = { x: 0, z: 0 };
      dragAnchorRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePauseGame, handleRestartLevel]);

  // Stage pointer drag virtual joystick with pointer capture
  const handleStagePointerDown = (e) => {
    if (
      !isFullscreenRef.current ||
      !hasStartedRef.current ||
      manualEndedRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      isAdBreakOpenRef.current ||
      simRef.current.status !== 'playing'
    ) {
      return;
    }
    const pid = e.pointerId ?? e.nativeEvent?.pointerId;
    if (typeof e.currentTarget?.setPointerCapture === 'function' && pid !== undefined) {
      try {
        e.currentTarget.setPointerCapture(pid);
      } catch {
        // Ignore jsdom / synthetic pointer capture errors
      }
    }
    const cx = Number(e.clientX);
    const cy = Number(e.clientY);
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
    dragAnchorRef.current = { x: cx, y: cy };
    dragTiltRef.current = { x: 0, z: 0 };
  };

  const handleStagePointerMove = (e) => {
    if (
      !isFullscreenRef.current ||
      !hasStartedRef.current ||
      manualEndedRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      isAdBreakOpenRef.current ||
      !dragAnchorRef.current
    ) {
      return;
    }
    const cx = Number(e.clientX);
    const cy = Number(e.clientY);
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
    const dx = cx - dragAnchorRef.current.x;
    const dy = cy - dragAnchorRef.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      setHasTiltedYet(true);
    }
    dragTiltRef.current = {
      x: Math.max(-1, Math.min(1, dx / 75)),
      z: Math.max(-1, Math.min(1, dy / 75)),
    };
  };

  const handleStagePointerEnd = (e) => {
    const pid = e?.pointerId ?? e?.nativeEvent?.pointerId;
    if (
      typeof e?.currentTarget?.releasePointerCapture === 'function' &&
      pid !== undefined
    ) {
      try {
        e.currentTarget.releasePointerCapture(pid);
      } catch {
        // Ignore release errors when pointer was not captured
      }
    }
    dragAnchorRef.current = null;
    dragTiltRef.current = { x: 0, z: 0 };
  };

  const handleBankPot = useCallback(() => {
    const curr = simRef.current;
    const updated = bankMarblePot(curr);
    if (updated === curr) return;
    playBankPotSound();
    simRef.current = updated;
    setSimSnapshot(updated);
    setStatusNotice(`Banked pot (+${curr.pot?.unbanked || 0} pts)`);
  }, []);

  const handleSpendEnergy = useCallback((mode) => {
    const res = spendMarbleEnergy(simRef.current, mode);
    if (!res.spent) return;
    if (mode === 'overdrive') {
      playPowerSpikeSound();
      setStatusNotice('Turbo Surge active — 2x star and goal points');
    } else {
      playClickSound();
      setStatusNotice('Brake Shield armed — next hole fall deflected');
    }
    simRef.current = res.state;
    setSimSnapshot(res.state);
  }, []);

  const handleSelectPerk = useCallback((perk) => {
    const updated = applyMarblePerk(simRef.current, perk);
    playPerfectTimingSound();
    simRef.current = updated;
    setSimSnapshot(updated);
  }, []);

  const handleTriggerShortcut = useCallback(() => {
    const curr = simRef.current;
    const boosted = triggerMarbleShortcutBoost(curr);
    if (boosted === curr) return;
    playPerfectTimingSound();
    simRef.current = boosted;
    setSimSnapshot(boosted);
    setStatusNotice('Hidden jump-pad shortcut triggered');
  }, []);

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
    gyroTiltRef.current = { x: 0, z: 0 };
    dragTiltRef.current = { x: 0, z: 0 };
    dragAnchorRef.current = null;
    isAdBreakOpenRef.current = true;

    const res = await rewarded.runRewardedVideo({
      placement: 'marble_star_magnet',
      streak: activeLevel.id,
    });
    isAdBreakOpenRef.current = false;

    if (!res?.granted) {
      startCountdown();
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

          {/* 3D Tabletop Stage inside True Full-Screen Chromeless GamePlayArena */}
          <GamePlayArena
            gameId="marble-tilt-3d"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={isPaused && hasStarted && !manualEnded && simSnapshot.status === 'playing'}
            ended={simSnapshot.status === 'cleared' || manualEnded}
            controls={null}
            musicMood="chill"
            musicPlaying={
              isFullscreen &&
              hasStarted &&
              !manualEnded &&
              !isPaused &&
              !rewarded.modalState.open &&
              simSnapshot.status === 'playing'
            }
            title="Marble Tilt 3D"
            onStartFullscreen={handleOpenFullscreen}
            onPause={
              hasStarted &&
              !manualEnded &&
              !isPaused &&
              !isCountingDown &&
              simSnapshot.status === 'playing'
                ? handlePauseGame
                : null
            }
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'w-full h-full flex-col' : ''}
          >
            <div
              className={
                isFullscreen
                  ? 'relative w-full h-full min-h-0 flex-1 flex flex-col'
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
                style={{ touchAction: 'none' }}
                className={`sb-play-surface touch-none overscroll-none relative w-full overflow-hidden bg-paper-surface dark:bg-graphite-surface flex items-center justify-center select-none ${
                  isFullscreen
                    ? 'w-full h-full flex-1 min-h-0 rounded-none border-0'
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

                {/* Screen 1: Start & Stage Selection Intro Overlay */}
                {!hasStarted && (
                  <GameIntroOverlay
                    gameId="marble-tilt-3d"
                    testId="marble-intro-overlay"
                    startTestId="marble-start-btn"
                    startLabel={`Start Stage ${level.id}`}
                    objective="Tilt the wooden labyrinth to roll the brass marble into the moss goal and collect golden stars."
                    controlsHint="Drag anywhere on mobile · Arrow keys or WASD on desktop"
                    surface="dark"
                    onBack={handleEndGame}
                    onStart={handleBeginStage}
                    modeSelector={
                      <div
                        className="mx-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#986BFF]/40 bg-[#0D1638]/90 p-1.5 shadow-md"
                        role="group"
                        aria-label="Labyrinth stages"
                      >
                        <button
                          type="button"
                          data-testid="marble-prev-level-btn"
                          aria-label="Previous stage"
                          disabled={levelIndex <= 0}
                          onClick={() => handleSelectLevel(Math.max(0, levelIndex - 1))}
                          className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#16224F]/90 text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/55 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <select
                          data-testid="marble-level-select"
                          aria-label="Select stage"
                          value={levelIndex}
                          onChange={(e) => handleSelectLevel(Number(e.target.value))}
                          className="h-11 min-h-[44px] min-w-0 max-w-[188px] sm:max-w-[228px] rounded-xl border border-white/15 bg-[#16224F]/90 px-3 py-1.5 font-mono text-xs font-semibold text-[#F7F9FF] focus:outline-none focus:ring-2 focus:ring-[#00E5FF]/50"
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
                          className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#16224F]/90 text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/55 active:scale-95"
                        >
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    }
                  />
                )}

                {/* Screen 2: Chromeless Gameplay HUD */}
                {isFullscreen && hasStarted && !manualEnded && simSnapshot.status === 'playing' && (
                  <>
                    <ArcadeGameplayHud
                      testId="marble-playing-hud"
                      dimmed={isPaused || isCountingDown}
                      surface="dark"
                      leftMetric={{
                        label: 'Stage',
                        value: isEndlessStage
                          ? `${level.id}`
                          : `${level.id}/${MARBLE_FEATURED_LEVEL_COUNT}`,
                        testId: 'marble-hud-stage',
                      }}
                      centerMetric={{
                        label: 'Stars',
                        value: `${starsCollected}/${totalStars}`,
                        testId: 'marble-hud-stars',
                      }}
                      rightSlot={
                        simSnapshot.status === 'playing' && starsCollected < totalStars ? (
                          <button
                            type="button"
                            data-testid="marble-star-magnet-btn"
                            aria-label="Star Magnet"
                            onClick={handleStarMagnet}
                            onPointerDown={(e) => e.stopPropagation()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FFC928]/60 bg-[#091330]/90 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#FFE066] backdrop-blur-md shadow-[0_0_16px_rgba(255,201,40,0.22)] hover:brightness-110 transition-all whitespace-nowrap"
                          >
                            <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              <span className="hidden sm:inline">Star </span>Magnet
                            </span>
                          </button>
                        ) : null
                      }
                    />
                    {!isPaused && !isCountingDown && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute inset-x-2 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-20 flex flex-wrap items-center justify-center gap-1.5"
                      >
                        <MechanicsHudStrip
                          variant="dark"
                          combo={simSnapshot.combo}
                          pot={simSnapshot.pot}
                          onBankPot={handleBankPot}
                          energy={simSnapshot.energy}
                          onSpendEnergy={handleSpendEnergy}
                          ghostSplit={ghostSplit}
                          powerSpike={simSnapshot.powerSpike}
                          pacing={simSnapshot.pacing}
                        />
                        {!simSnapshot.shortcutUsed && starsCollected >= 1 && (
                          <button
                            type="button"
                            data-testid="marble-shortcut-btn"
                            onClick={handleTriggerShortcut}
                            className="pointer-events-auto rounded-full border border-[#00E5FF]/55 bg-[#091330]/90 px-2.5 py-1 text-[10px] font-bold text-[#7AF4FF] shadow-sm hover:bg-[#16224F]"
                          >
                            Glint Boost
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}

                <PickOneOfThreeModal
                  open={Boolean(
                    isFullscreen &&
                      hasStarted &&
                      !manualEnded &&
                      simSnapshot.status === 'playing' &&
                      simSnapshot.pendingPerkChoices
                  )}
                  options={simSnapshot.pendingPerkChoices || []}
                  ownedPerks={simSnapshot.ownedPerks || []}
                  onSelect={handleSelectPerk}
                  title="Labyrinth Upgrade"
                  subtitle="Pick one run perk — the other two vanish"
                  variant="dark"
                />

                {/* Screen 2: Bottom-Right Circular Yellow Pause Button */}
                {isFullscreen &&
                  hasStarted &&
                  !manualEnded &&
                  !isPaused &&
                  !isCountingDown &&
                  simSnapshot.status === 'playing' && (
                    <ArcadePauseButton testId="marble-pause-btn" onClick={handlePauseGame} />
                  )}

                {/* Subtle Stage 1 Floating Drag Hint */}
                {isFullscreen &&
                  hasStarted &&
                  !manualEnded &&
                  !isPaused &&
                  !isCountingDown &&
                  simSnapshot.status === 'playing' &&
                  levelIndex === 0 &&
                  !hasTiltedYet && (
                    <div
                      data-testid="marble-drag-hint"
                      className="pointer-events-none absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-10 inline-flex items-center rounded-full border border-[#FFC943]/45 bg-[#080F27]/80 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#FFE680] shadow-md backdrop-blur-md"
                    >
                      Drag anywhere to tilt
                    </div>
                  )}

                {statusNotice && hasStarted && !manualEnded && simSnapshot.status === 'playing' && (
                  <span
                    data-testid="marble-status-notice"
                    role="status"
                    className="pointer-events-none absolute bottom-[max(4.5rem,calc(env(safe-area-inset-bottom)+3.75rem))] left-1/2 -translate-x-1/2 z-10 rounded-full border border-paper-border dark:border-graphite-border bg-paper-card/90 dark:bg-graphite-card/90 px-3.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 shadow-sm backdrop-blur-md"
                  >
                    {statusNotice}
                  </span>
                )}

                {/* Screen 3: Pause Overlay */}
                {isFullscreen &&
                  hasStarted &&
                  !manualEnded &&
                  isPaused &&
                  simSnapshot.status === 'playing' && (
                    <GamePauseOverlay
                      gameId="marble-tilt-3d"
                      testId="marble-paused-overlay"
                      resumeTestId="marble-resume-btn"
                      restartTestId="marble-pause-restart-btn"
                      changeModeTestId="marble-pause-stage-btn"
                      changeModeLabel="Change Stage"
                      endGameTestId="marble-pause-end-btn"
                      surface="dark"
                      onResume={() => {
                        setIsPaused(false);
                        startCountdown();
                      }}
                      onRestart={handleRestartLevel}
                      onChangeMode={() => {
                        cancelCountdown();
                        setIsPaused(false);
                        setManualEnded(false);
                        setHasStarted(false);
                        loadLevel(levelIndex, { carryScore: 0, restart: false, trackStart: false });
                      }}
                      onEndGame={handlePauseEndGame}
                    />
                  )}

                {/* Screen 4: Resume Countdown Overlay */}
                {isFullscreen &&
                  hasStarted &&
                  !manualEnded &&
                  isCountingDown &&
                  simSnapshot.status === 'playing' && (
                    <GameCountdownOverlay
                      step={countdownStep}
                      progressFraction={countdownProgress}
                      testId="marble-countdown-overlay"
                      valueTestId="marble-countdown-value"
                    />
                  )}

                {/* Screen 5: Stage Cleared or Manual Session Complete Summary */}
                {isFullscreen && (simSnapshot.status === 'cleared' || manualEnded) && (() => {
                  const isCleared = simSnapshot.status === 'cleared' && !manualEnded;
                  const shareMomentData = buildMarbleTiltShareMoment({
                    level,
                    simSnapshot,
                    totalStars,
                    isNewBest,
                  });
                  return (
                    <div className="sb-tile-pop absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/75 px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm">
                      <PostGameResultCard
                        testId="marble-clear-card"
                        role="status"
                        variant="dark"
                        gameId="marble-tilt-3d"
                        gameTitle="Marble Tilt 3D"
                        headline={isCleared ? `Stage ${level.id} cleared` : 'Session Complete'}
                        subheadline={`${simSnapshot.score} pts · ${starsCollected}/${totalStars} stars · ${simSnapshot.elapsedSec.toFixed(1)}s`}
                        score={simSnapshot.score}
                        scoreUnit="pts"
                        personalBest={Math.max(bestScore, simSnapshot.score)}
                        isNewBest={isNewBest}
                        newBestTestId="marble-new-best"
                        xpEarned={isCleared ? 15 : simSnapshot.score > 0 ? 10 : 5}
                        highlights={[
                          { label: 'Stars', value: `${starsCollected}/${totalStars} stars` },
                          { label: 'Time', value: `${simSnapshot.elapsedSec.toFixed(1)}s` },
                          { label: 'Falls', value: String(simSnapshot.falls || 0) },
                        ]}
                        primaryAction={
                          isCleared ? (
                            <button
                              type="button"
                              data-testid="marble-clear-next-btn"
                              onClick={handleNextLevel}
                              className="gh-btn-primary min-h-[44px] w-full px-5 py-2 text-sm sm:text-base"
                            >
                              <span>Next stage</span>
                            </button>
                          ) : null
                        }
                        playAgainLabel="Replay stage"
                        playAgainTestId="marble-replay-stage-btn"
                        onPlayAgain={handleRestartLevel}
                        onExitFullscreen={handleEndGame}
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
              { label: 'Pointer or touch', value: 'Drag anywhere on the board (or tilt your phone)' },
              { label: 'Switch stage', value: 'Select stages 1 to 50 plus Endless on the start screen or press R to restart' },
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
