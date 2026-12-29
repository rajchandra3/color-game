import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Box,
  Crown,
  Film,
  Home,
  Pause,
  Play,
  RotateCcw,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { DirectPlayShareButton, GamePauseOverlay } from '../components/GameArcadeLifecycle.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { StudyBreakLogo } from '../components/StudyBreakLogo.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { useTheme } from '../hooks/useTheme.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
  SoCloseProgressBar,
  SurpriseRewardReveal,
} from '../components/GameMechanicsOverlays.jsx';
import {
  LANE_WIDTH,
  PRISM_RUSH_STATES,
  SPAWN_Z,
  applyRunnerPerk,
  bankRunnerPot,
  createRunnerState,
  normalizeRunnerStatus,
  reviveRunnerState,
  spendRunnerEnergy,
  stepRunnerSimulation,
  switchRunnerLane,
  transitionRunnerStatus,
  triggerRunnerJump,
} from '../services/games/cubeRunner3DEngine.js';
import {
  bindInstantRetryKey,
  computeSoCloseProgress,
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  rollSurpriseReward,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import { CubeRunner3DScene, isWebGLAvailable } from '../scene/CubeRunner3DScene.js';
import {
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playEatFruitSound,
  playLossSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playTelegraphWarningSound,
  playTilePressSound,
  playWinSound,
} from '../services/sound.js';
import {
  getLevelProgress,
  readStudyBreakProfile,
  recordGameResult,
} from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_cube_runner_3d_best';
const FALLBACK_WIDTH = 520;
const FALLBACK_HEIGHT = 340;
export const COUNTDOWN_NUMBER_MS = 780;
export const COUNTDOWN_GO_MS = 420;
const COUNTDOWN_SEQUENCE = Object.freeze(['3', '2', '1', 'GO!']);
const HUD_REACT_SYNC_INTERVAL_MS = 140;

export function buildCubeRunnerShareMoment(state, { isNewBest = false } = {}) {
  const score = Math.max(0, Number(state?.score || 0));
  const distance = Math.max(0, Math.round(Number(state?.distance || 0)));
  const prisms = Math.max(0, Number(state?.prisms || 0));

  let headline = 'Great Run!';
  if (isNewBest) {
    headline = 'New Prism Rush Record!';
  } else if (distance >= 400) {
    headline = 'Neon Velocity Mastered';
  } else if (distance >= 200) {
    headline = 'High-Speed Neon Run';
  } else if (prisms >= 10) {
    headline = 'Golden Prism Hunter';
  }

  let highlight;
  if (distance >= 300) {
    highlight = `Blazed ${distance}m through Prism Rush collecting ${prisms} prisms`;
  } else if (prisms >= 5) {
    highlight = `Collected ${prisms} golden prisms across ${distance}m in Prism Rush`;
  } else {
    highlight = `Ran ${distance}m in Prism Rush — think you can beat ${score} pts?`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Distance', value: `${distance}m` },
      { label: 'Prisms', value: prisms },
      { label: 'Score', value: `${score} pts` },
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

function hydrateInitialRunnerState(initialState, initialMode) {
  const modeKey = initialMode === 'sprint' ? 'sprint' : 'zen';
  if (!initialState) {
    return createRunnerState(modeKey);
  }
  return {
    ...initialState,
    status: normalizeRunnerStatus(initialState.status),
  };
}

export function projectRunner2D(
  worldX,
  worldY,
  worldZ,
  width = FALLBACK_WIDTH,
  height = FALLBACK_HEIGHT
) {
  const depth = Math.max(2.5, 6 - worldZ);
  const scale = 6 / depth;
  const horizonY = height * 0.3;
  const floorSpan = height * 0.62;
  const screenX = width / 2 + worldX * 42 * scale;
  const baseScreenY = horizonY + floorSpan * scale;
  const screenY = baseScreenY - worldY * 44 * scale;
  return { x: screenX, y: screenY, baseY: baseScreenY, scale };
}

function draw2DFallbackFrame(ctx, state, _isDark, particles) {
  const w = FALLBACK_WIDTH;
  const h = FALLBACK_HEIGHT;
  const horizonY = h * 0.3;

  // Futuristic neon twilight sky gradient
  if (typeof ctx.createLinearGradient === 'function') {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 24);
    sky.addColorStop(0, '#080F27');
    sky.addColorStop(0.52, '#341C68');
    sky.addColorStop(0.84, '#A8427D');
    sky.addColorStop(1, '#FFB44C');
    ctx.fillStyle = sky;
  } else {
    ctx.fillStyle = '#080F27';
  }
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Sunset horizon disc
  if (typeof ctx.arc === 'function') {
    ctx.fillStyle = '#FFE47A';
    ctx.beginPath();
    ctx.arc(w / 2, horizonY - 4, 22, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Deep midnight valley ground below horizon
  ctx.fillStyle = '#080F27';
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Perspective 3-lane neon runway trapezoid
  const farLeft = projectRunner2D(-LANE_WIDTH * 1.62, 0, SPAWN_Z, w, h);
  const farRight = projectRunner2D(LANE_WIDTH * 1.62, 0, SPAWN_Z, w, h);
  const nearLeft = projectRunner2D(-LANE_WIDTH * 1.62, 0, 2, w, h);
  const nearRight = projectRunner2D(LANE_WIDTH * 1.62, 0, 2, w, h);

  ctx.fillStyle = '#0D1738';
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.closePath();
  ctx.fill();

  // Glowing cyan outer rails
  ctx.strokeStyle = '#00E5FF';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.moveTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.stroke();

  // Cyan lane divider lines
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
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
      ctx.fillStyle = 'rgba(4, 8, 22, 0.48)';
      ctx.fillRect(p.x - boxW * 0.48, p.y - 2, boxW * 0.96, Math.max(3, 6 * p.scale));
      ctx.fillStyle = item.kind === 'hurdle' ? '#FF6B1A' : '#FF8A24';
      ctx.fillRect(p.x - boxW / 2, p.y - boxH, boxW, boxH);
      ctx.strokeStyle = '#FFD28E';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(p.x - boxW / 2, p.y - boxH, boxW, boxH);
    } else {
      const p = projectRunner2D(x, item.y, item.z, w, h);
      const r = Math.max(4, 16 * p.scale);
      ctx.fillStyle = 'rgba(4, 8, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.baseY, r * 0.72, Math.max(2, r * 0.24), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFC928';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r * 0.78, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r * 0.78, p.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Player directional ground shadow & electric cyan cube (matching obstacle/prism shadow language)
  const pPlayer = projectRunner2D(state.playerX, state.playerY, 0, w, h);
  const cubeSize = 34 * pPlayer.scale;
  const shadowScale = Math.max(0.48, 1 - state.playerY * 0.22);
  const shadowW = cubeSize * 0.96 * shadowScale;
  const shadowH = Math.max(4, 8 * pPlayer.scale * shadowScale);
  ctx.fillStyle = 'rgba(4, 8, 22, 0.52)';
  ctx.fillRect(pPlayer.x - shadowW / 2, pPlayer.baseY - shadowH * 0.35, shadowW, shadowH);
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(pPlayer.x - cubeSize / 2, pPlayer.y - cubeSize, cubeSize, cubeSize);
  ctx.strokeStyle = '#B8FCFF';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(pPlayer.x - cubeSize / 2, pPlayer.y - cubeSize, cubeSize, cubeSize);

  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = '#FFC928';
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    ctx.restore();
  }
}

function PrismDiamondEmblem({ size = 44, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="prismTopLeft" x1="12" y1="6" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF5B8" />
          <stop offset="1" stopColor="#FFD23F" />
        </linearGradient>
        <linearGradient id="prismTopRight" x1="24" y1="6" x2="38" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE066" />
          <stop offset="1" stopColor="#FF9E1B" />
        </linearGradient>
        <linearGradient id="prismBottomLeft" x1="12" y1="24" x2="24" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFC928" />
          <stop offset="1" stopColor="#E67E00" />
        </linearGradient>
        <linearGradient id="prismBottomRight" x1="24" y1="24" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFA726" />
          <stop offset="1" stopColor="#C75B00" />
        </linearGradient>
      </defs>
      <polygon points="24,4 9,24 24,24" fill="url(#prismTopLeft)" />
      <polygon points="24,4 39,24 24,24" fill="url(#prismTopRight)" />
      <polygon points="9,24 24,44 24,24" fill="url(#prismBottomLeft)" />
      <polygon points="39,24 24,44 24,24" fill="url(#prismBottomRight)" />
      <polygon
        points="24,4 39,24 24,44 9,24"
        stroke="#FFF3B0"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function GameCubeRunner3DPage({ initialMode = 'zen', initialState = null }) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const { isDark } = useTheme();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false, {
    onPopExit: () => {
      if (countdownTimerRef.current !== null) {
        clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      countdownTokenRef.current += 1;
      const currStatus = normalizeRunnerStatus(stateRef.current.status);
      if (
        currStatus === PRISM_RUSH_STATES.PLAYING ||
        currStatus === PRISM_RUSH_STATES.RESUMING_COUNTDOWN
      ) {
        const paused = transitionRunnerStatus(stateRef.current, PRISM_RUSH_STATES.PAUSED);
        stateRef.current = paused;
        setGameState(paused);
      }
    },
  });

  const [webglSupported, setWebglSupported] = useState(() => isWebGLAvailable());
  const [gameState, setGameState] = useState(() =>
    hydrateInitialRunnerState(initialState, initialMode)
  );
  const [countdownStep, setCountdownStep] = useState('3');
  const [countdownStepIdx, setCountdownStepIdx] = useState(0);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [endedManually, setEndedManually] = useState(false);
  const [lastXpEarned, setLastXpEarned] = useState(0);
  const [profileSnapshot, setProfileSnapshot] = useState(() => readStudyBreakProfile());
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [ghostSplit, setGhostSplit] = useState(null);
  const [surpriseReward, setSurpriseReward] = useState(null);

  const ghostRecorderRef = useRef(createGhostRecorder('cube-runner-3d'));
  const bestGhostRef = useRef(loadBestGhost('cube-runner-3d'));

  const stageDomRef = useRef(null);
  const distTextRef = useRef(null);
  const scoreTextRef = useRef(null);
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
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
  const rafRef = useRef(null);
  const lastFrameTsRef = useRef(0);
  const lastHudCommitTsRef = useRef(0);
  const countdownTimerRef = useRef(null);
  const countdownTokenRef = useRef(0);
  const touchStartRef = useRef(null);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;

  const status = normalizeRunnerStatus(gameState.status);

  const clearCountdownTimer = useCallback(() => {
    countdownTokenRef.current += 1;
    if (countdownTimerRef.current !== null) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const syncDomHudFast = useCallback((nextState) => {
    const roundedDistance = Math.floor(nextState.distance || 0);
    if (distTextRef.current) {
      distTextRef.current.textContent = `${roundedDistance} m`;
    }
    if (scoreTextRef.current) {
      scoreTextRef.current.textContent = String(nextState.score || 0);
    }
    if (stageDomRef.current) {
      stageDomRef.current.setAttribute('data-status', nextState.status);
      stageDomRef.current.setAttribute('data-lane', String(nextState.lane));
      stageDomRef.current.setAttribute('data-score', String(nextState.score || 0));
      stageDomRef.current.setAttribute('data-prisms', String(nextState.prisms || 0));
    }
  }, []);

  // Mount Three.js scene when WebGL is available
  useEffect(() => {
    if (!webglSupported || !webglContainerRef.current) return undefined;
    try {
      const scene = new CubeRunner3DScene(webglContainerRef.current, { isDark });
      sceneRef.current = scene;
      scene.syncState(stateRef.current);
      scene.setPaused(normalizeRunnerStatus(stateRef.current.status) !== PRISM_RUSH_STATES.PLAYING);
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

  // Freeze / unfreeze passive 3D scene animations to match active gameplay state
  useEffect(() => {
    const shouldFreezeScene =
      status === PRISM_RUSH_STATES.PAUSED ||
      status === PRISM_RUSH_STATES.RESUMING_COUNTDOWN ||
      status === PRISM_RUSH_STATES.GAME_OVER;
    sceneRef.current?.setPaused?.(shouldFreezeScene);
  }, [status]);

  // Sync 3D / 2D fallback canvas whenever React state updates
  useEffect(() => {
    sceneRef.current?.syncState(gameState);
    syncDomHudFast(gameState);
    if (webglSupported) return;
    const canvas = canvas2DRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (ctx) {
      draw2DFallbackFrame(ctx, gameState, isDark, particles2DRef.current);
    }
  }, [gameState, isDark, syncDomHudFast, webglSupported]);

  const finishRun = useCallback((endedState, { manual = false } = {}) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    sceneRef.current?.setPaused?.(true);
    if (!manual) {
      playLossSound();
    }

    if (gameOverRecordedRef.current) return;
    gameOverRecordedRef.current = true;

    const priorBest = bestScoreRef.current;
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const firstDeathInRun = !xpAwardedRef.current;
    xpAwardedRef.current = true;
    const earnedXp = firstDeathInRun ? (endedState.score > 0 ? 15 : 5) : 0;
    const rec = recordGameResult({
      gameId: 'cube-runner-3d',
      score: endedState.score,
      label: `${endedState.score} pts`,
      xpEarned: earnedXp,
      incrementSession: firstDeathInRun,
    });
    if (firstDeathInRun) {
      setLastXpEarned(earnedXp);
    }
    setProfileSnapshot(rec?.profile || readStudyBreakProfile());

    const beatPersonalBest = endedState.score > 0 && endedState.score > priorBest;
    saveGhostIfBest(ghostRecorderRef.current, endedState.score);
    bestGhostRef.current = loadBestGhost('cube-runner-3d');
    setSurpriseReward(
      rollSurpriseReward('cube-runner-3d', {
        score: endedState.score,
        won: endedState.score >= 100,
      })
    );
    if (beatPersonalBest) {
      const nextBest = Math.max(priorBest, endedState.score);
      bestScoreRef.current = nextBest;
      setBestScore(nextBest);
      persistBestScore(nextBest);
      setIsNewBest(true);
      setBurstVariant('milestone');
      setBurstTick((t) => t + 1);
      playWinSound(3);
    } else if (firstDeathInRun) {
      setIsNewBest(false);
    }

    unlockActionAds({ trigger: 'cube_runner_3d_over' });
    if (!completionTrackedRef.current) {
      completionTrackedRef.current = true;
      trackGameCompleted({
        gameId: 'cube-runner-3d',
        mode: endedState.mode,
        score: endedState.score,
        durationSec,
        moves: endedState.prisms,
        won: endedState.score >= 100,
        isNewBest: beatPersonalBest,
        extra: {
          distance_m: Math.round(endedState.distance),
          prisms: endedState.prisms,
          reason: endedState.reason || '',
        },
      });
    }
  }, []);

  // Main 60fps simulation loop strictly during PLAYING in fullscreen
  useEffect(() => {
    if (status !== PRISM_RUSH_STATES.PLAYING || !isFullscreen) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return undefined;
    }

    const nowInit = typeof performance !== 'undefined' ? performance.now() : Date.now();
    lastFrameTsRef.current = nowInit;
    lastHudCommitTsRef.current = nowInit;

    const loop = (ts) => {
      const now = typeof ts === 'number' ? ts : Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      const curr = stateRef.current;
      if (normalizeRunnerStatus(curr.status) !== PRISM_RUSH_STATES.PLAYING) return;
      if (curr.pendingPerkChoices) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const { state: nextState, events } = stepRunnerSimulation(curr, dt);
      stateRef.current = nextState;
      sceneRef.current?.syncState(nextState);
      syncDomHudFast(nextState);

      recordGhostSample(ghostRecorderRef.current, nextState.elapsedSec || 0, nextState.score || 0);

      let sawImportantEvent = false;
      for (const ev of events) {
        if (ev.type === 'prism') {
          sawImportantEvent = true;
          playEatFruitSound(false, nextState.prisms);
          if ((ev.comboStep || 0) >= 2) {
            playComboStepSound(ev.comboStep);
          }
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
        } else if (ev.type === 'shortcut') {
          sawImportantEvent = true;
          playPerfectTimingSound();
        } else if (ev.type === 'telegraph') {
          sawImportantEvent = true;
          playTelegraphWarningSound();
        } else if (ev.type === 'perk_offer' || ev.type === 'shield_save' || ev.type === 'smash') {
          sawImportantEvent = true;
        } else if (ev.type === 'landed') {
          sceneRef.current?.triggerLandingSquash?.();
        }
      }

      if (!webglSupported) {
        if (particles2DRef.current.length > 0) {
          particles2DRef.current = particles2DRef.current
            .map((pt) => ({ ...pt, x: pt.x + pt.vx, y: pt.y + pt.vy, alpha: pt.alpha - 0.06 }))
            .filter((pt) => pt.alpha > 0.05);
        }
        const ctx = canvas2DRef.current?.getContext?.('2d');
        if (ctx) {
          draw2DFallbackFrame(ctx, nextState, isDark, particles2DRef.current);
        }
      }

      if (normalizeRunnerStatus(nextState.status) === PRISM_RUSH_STATES.GAME_OVER) {
        // Stop simulation loop first, record score/XP, then commit GAME_OVER screen
        rafRef.current = null;
        finishRun(nextState);
        setGameState(nextState);
        return;
      }

      // Throttle React state commits during active 60fps gameplay to avoid React re-render overhead
      if (sawImportantEvent || now - lastHudCommitTsRef.current >= HUD_REACT_SYNC_INTERVAL_MS) {
        lastHudCommitTsRef.current = now;
        if (bestGhostRef.current) {
          const split = sampleGhostDelta(
            bestGhostRef.current,
            nextState.elapsedSec || 0,
            nextState.score || 0,
            { unit: 'pts' }
          );
          if (split?.hasGhost) {
            setGhostSplit(split);
          }
        }
        setGameState(nextState);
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
  }, [finishRun, isDark, isFullscreen, status, syncDomHudFast, webglSupported]);

  // Dedicated RESUMING_COUNTDOWN state machine: 3 -> 2 -> 1 -> GO! -> PLAYING (strictly once)
  useEffect(() => {
    if (status !== PRISM_RUSH_STATES.RESUMING_COUNTDOWN || !isFullscreen) {
      return undefined;
    }

    clearCountdownTimer();
    const activeToken = countdownTokenRef.current;
    setCountdownStepIdx(0);
    setCountdownStep(COUNTDOWN_SEQUENCE[0]);

    const scheduleStep = (index) => {
      const delay = index < 3 ? COUNTDOWN_NUMBER_MS : COUNTDOWN_GO_MS;
      countdownTimerRef.current = setTimeout(() => {
        if (countdownTokenRef.current !== activeToken) return;
        const currStatus = normalizeRunnerStatus(stateRef.current.status);
        if (currStatus !== PRISM_RUSH_STATES.RESUMING_COUNTDOWN) return;

        const nextIdx = index + 1;
        if (nextIdx < COUNTDOWN_SEQUENCE.length) {
          setCountdownStepIdx(nextIdx);
          setCountdownStep(COUNTDOWN_SEQUENCE[nextIdx]);
          playTilePressSound(nextIdx === 3 ? 4 : 1);
          scheduleStep(nextIdx);
        } else {
          countdownTimerRef.current = null;
          lastFrameTsRef.current =
            typeof performance !== 'undefined' ? performance.now() : Date.now();
          const resumed = transitionRunnerStatus(stateRef.current, PRISM_RUSH_STATES.PLAYING);
          stateRef.current = resumed;
          setGameState(resumed);
        }
      }, delay);
    };

    scheduleStep(0);

    return () => {
      clearCountdownTimer();
    };
  }, [clearCountdownTimer, isFullscreen, status]);

  // Clean up countdown timer on unmount
  useEffect(() => () => clearCountdownTimer(), [clearCountdownTimer]);

  // Auto-pause on tab visibility loss during PLAYING or RESUMING_COUNTDOWN
  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      const currStatus = normalizeRunnerStatus(stateRef.current.status);
      if (
        currStatus === PRISM_RUSH_STATES.PLAYING ||
        currStatus === PRISM_RUSH_STATES.RESUMING_COUNTDOWN
      ) {
        clearCountdownTimer();
        const paused = transitionRunnerStatus(stateRef.current, PRISM_RUSH_STATES.PAUSED);
        stateRef.current = paused;
        setGameState(paused);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [clearCountdownTimer]);

  const startFreshRun = useCallback(
    ({ isRestart = false } = {}) => {
      clearCountdownTimer();
      playClickSound();
      const base = createRunnerState(stateRef.current.mode);
      const playingState = transitionRunnerStatus(base, PRISM_RUSH_STATES.PLAYING);
      particles2DRef.current = [];
      startedAtRef.current = Date.now();
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      xpAwardedRef.current = false;
      setIsNewBest(false);
      setEndedManually(false);
      setLastXpEarned(0);
      setGhostSplit(null);
      setSurpriseReward(null);
      ghostRecorderRef.current = createGhostRecorder('cube-runner-3d');
      bestGhostRef.current = loadBestGhost('cube-runner-3d');
      stateRef.current = playingState;
      setGameState(playingState);
      syncDomHudFast(playingState);
      resetExitPreference();
      enterFullscreen();
      trackGameStarted({
        gameId: 'cube-runner-3d',
        mode: playingState.mode,
        restart: isRestart,
      });
    },
    [clearCountdownTimer, enterFullscreen, resetExitPreference, syncDomHudFast]
  );

  const handleStartFromIntro = useCallback(() => {
    startFreshRun({ isRestart: false });
  }, [startFreshRun]);

  const handleReviveRun = useCallback(async () => {
    const curr = stateRef.current;
    if (normalizeRunnerStatus(curr.status) !== PRISM_RUSH_STATES.GAME_OVER) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'prism_revive',
      streak: curr.prisms,
    });
    if (!res?.granted) return;

    clearCountdownTimer();
    const revivedRaw = reviveRunnerState(stateRef.current);
    const revived = {
      ...revivedRaw,
      status: PRISM_RUSH_STATES.RESUMING_COUNTDOWN,
    };
    setEndedManually(false);
    gameOverRecordedRef.current = false;
    stateRef.current = revived;
    setGameState(revived);
    syncDomHudFast(revived);
    enterFullscreen();
    trackUsageAction('prism_rush_revived', {
      score: revived.score,
      distance_m: Math.round(revived.distance),
      revive_count: revived.reviveCount || 1,
    });
  }, [clearCountdownTimer, enterFullscreen, rewarded, syncDomHudFast]);

  const handlePauseGame = useCallback(() => {
    const currStatus = normalizeRunnerStatus(stateRef.current.status);
    if (currStatus !== PRISM_RUSH_STATES.PLAYING) return;
    clearCountdownTimer();
    playClickSound();
    const paused = transitionRunnerStatus(stateRef.current, PRISM_RUSH_STATES.PAUSED);
    stateRef.current = paused;
    setGameState(paused);
  }, [clearCountdownTimer]);

  const handleBeginResumeCountdown = useCallback(() => {
    const currStatus = normalizeRunnerStatus(stateRef.current.status);
    if (currStatus !== PRISM_RUSH_STATES.PAUSED) return;
    playClickSound();
    const countingDown = transitionRunnerStatus(
      stateRef.current,
      PRISM_RUSH_STATES.RESUMING_COUNTDOWN
    );
    stateRef.current = countingDown;
    setGameState(countingDown);
    enterFullscreen();
  }, [enterFullscreen]);

  const handleOpenArenaFullscreen = useCallback(() => {
    playClickSound();
    resetExitPreference();
    const currStatus = normalizeRunnerStatus(stateRef.current.status);
    if (currStatus === PRISM_RUSH_STATES.PAUSED) {
      const countingDown = transitionRunnerStatus(
        stateRef.current,
        PRISM_RUSH_STATES.RESUMING_COUNTDOWN
      );
      stateRef.current = countingDown;
      setGameState(countingDown);
    }
    enterFullscreen();
  }, [enterFullscreen, resetExitPreference]);

  const handleEndGame = useCallback(() => {
    clearCountdownTimer();
    playClickSound();
    const fresh = createRunnerState(stateRef.current.mode);
    particles2DRef.current = [];
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    setIsNewBest(false);
    setEndedManually(false);
    stateRef.current = fresh;
    setGameState(fresh);
    exitFullscreen();
  }, [clearCountdownTimer, exitFullscreen]);

  const handlePauseEndGame = useCallback(() => {
    const curr = stateRef.current;
    clearCountdownTimer();
    if ((curr.score || 0) > 0 || (curr.distance || 0) > 0) {
      const endedState = {
        ...curr,
        status: PRISM_RUSH_STATES.GAME_OVER,
        reason: 'ended',
      };
      setEndedManually(true);
      stateRef.current = endedState;
      finishRun(endedState, { manual: true });
      setGameState(endedState);
      syncDomHudFast(endedState);
      return;
    }
    handleEndGame();
  }, [clearCountdownTimer, finishRun, handleEndGame, syncDomHudFast]);

  const handleExitFullscreen = useCallback(() => {
    clearCountdownTimer();
    const currStatus = normalizeRunnerStatus(stateRef.current.status);
    if (currStatus === PRISM_RUSH_STATES.GAME_OVER || currStatus === PRISM_RUSH_STATES.INTRO) {
      handleEndGame();
      return;
    }
    if (
      currStatus === PRISM_RUSH_STATES.PLAYING ||
      currStatus === PRISM_RUSH_STATES.RESUMING_COUNTDOWN
    ) {
      const paused = transitionRunnerStatus(stateRef.current, PRISM_RUSH_STATES.PAUSED);
      stateRef.current = paused;
      setGameState(paused);
    }
    exitFullscreen();
  }, [clearCountdownTimer, exitFullscreen, handleEndGame]);

  const handlePauseShortcut = useCallback(() => {
    if (!isFullscreenRef.current) return;
    const currStatus = normalizeRunnerStatus(stateRef.current.status);
    if (currStatus === PRISM_RUSH_STATES.PLAYING) {
      handlePauseGame();
    } else if (currStatus === PRISM_RUSH_STATES.PAUSED) {
      handleBeginResumeCountdown();
    }
  }, [handleBeginResumeCountdown, handlePauseGame]);

  const handleLaneInput = useCallback(
    (delta) => {
      if (!isFullscreenRef.current) return;
      const curr = stateRef.current;
      if (normalizeRunnerStatus(curr.status) !== PRISM_RUSH_STATES.PLAYING) return;
      const moved = switchRunnerLane(curr, delta);
      if (moved === curr) return;
      playTilePressSound(delta > 0 ? 2 : 0);
      stateRef.current = moved;
      sceneRef.current?.syncState(moved);
      syncDomHudFast(moved);
      setGameState(moved);
    },
    [syncDomHudFast]
  );

  const handleJumpInput = useCallback(() => {
    if (!isFullscreenRef.current) return;
    const curr = stateRef.current;
    if (normalizeRunnerStatus(curr.status) !== PRISM_RUSH_STATES.PLAYING || !curr.isGrounded) {
      return;
    }
    const jumped = triggerRunnerJump(curr);
    if (jumped === curr) return;
    playTilePressSound(4);
    sceneRef.current?.triggerJumpStretch?.();
    stateRef.current = jumped;
    sceneRef.current?.syncState(jumped);
    syncDomHudFast(jumped);
    setGameState(jumped);
  }, [syncDomHudFast]);

  const laneInputRef = useRef(null);
  const jumpInputRef = useRef(null);
  const pauseShortcutRef = useRef(null);
  const restartRef = useRef(null);
  laneInputRef.current = handleLaneInput;
  jumpInputRef.current = handleJumpInput;
  pauseShortcutRef.current = handlePauseShortcut;
  restartRef.current = () => {
    const currStatus = normalizeRunnerStatus(stateRef.current.status);
    if (
      currStatus === PRISM_RUSH_STATES.PAUSED ||
      currStatus === PRISM_RUSH_STATES.GAME_OVER
    ) {
      startFreshRun({ isRestart: true });
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        document.querySelector(
          '[role="dialog"]:not([data-testid="cube-paused-overlay"]), dialog[open]'
        )
      ) {
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        laneInputRef.current?.(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        laneInputRef.current?.(1);
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W' ||
        e.key === ' ' ||
        e.code === 'Space'
      ) {
        if ((tag === 'BUTTON' || tag === 'A') && (e.key === ' ' || e.code === 'Space')) return;
        e.preventDefault();
        jumpInputRef.current?.();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        pauseShortcutRef.current?.();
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
    if (normalizeRunnerStatus(stateRef.current.status) !== PRISM_RUSH_STATES.PLAYING) return;
    const touch = e.changedTouches?.[0] || e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    if (!isFullscreenRef.current) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    if (normalizeRunnerStatus(stateRef.current.status) !== PRISM_RUSH_STATES.PLAYING) return;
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

  const handleBankPot = useCallback(() => {
    const curr = stateRef.current;
    const banked = bankRunnerPot(curr);
    if (banked === curr) return;
    playBankPotSound();
    stateRef.current = banked;
    syncDomHudFast(banked);
    setGameState(banked);
  }, [syncDomHudFast]);

  const handleSpendEnergy = useCallback(
    (mode) => {
      const curr = stateRef.current;
      const res = spendRunnerEnergy(curr, mode);
      if (!res.spent) return;
      if (mode === 'overdrive') {
        playPowerSpikeSound();
      } else {
        playClickSound();
      }
      stateRef.current = res.state;
      setGameState(res.state);
    },
    []
  );

  const handleSelectPerk = useCallback((perk) => {
    const updated = applyRunnerPerk(stateRef.current, perk);
    playPerfectTimingSound();
    stateRef.current = updated;
    setGameState(updated);
  }, []);

  useEffect(() => {
    if (status !== PRISM_RUSH_STATES.GAME_OVER) return undefined;
    return bindInstantRetryKey(() => startFreshRun({ isRestart: true }), {
      enabled: true,
      keys: ['Enter'],
    });
  }, [startFreshRun, status]);

  const roundedDist = Math.floor(gameState.distance || 0);
  const displayBest = Math.max(Number(bestScore) || 0, Number(gameState.score) || 0);
  const levelProgress = getLevelProgress(profileSnapshot?.xp || 0);
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringProgressFraction = (countdownStepIdx + 1) / COUNTDOWN_SEQUENCE.length;
  const ringDashOffset = ringCircumference * (1 - ringProgressFraction);
  const showHud =
    isFullscreen &&
    (status === PRISM_RUSH_STATES.PLAYING ||
      status === PRISM_RUSH_STATES.PAUSED ||
      status === PRISM_RUSH_STATES.RESUMING_COUNTDOWN);

  return (
    <AppShell
      routeKey="game-cube-runner-3d"
      contentGroup="gaming_hub_cube_runner_3d"
      gameId="cube-runner-3d"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: gameState.score || bestScore, streak: gameState.prisms }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          <GamePageHeader
            gameId="cube-runner-3d"
            icon={Box}
            iconClassName="bg-[#00E5FF]/15 text-[#0891B2] dark:text-[#00E5FF]"
            title="Prism Rush"
            description="Dodge. Collect. Survive. Weave across three neon lanes, leap glowing obstacles, and collect radiant prisms."
          />

          <GamePlayArena
            gameId="cube-runner-3d"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            hideGuestSaveNudge={true}
            paused={status === PRISM_RUSH_STATES.PAUSED}
            ended={status === PRISM_RUSH_STATES.GAME_OVER}
            title="Prism Rush"
            musicMood="arcade"
            musicPlaying={isFullscreen && status === PRISM_RUSH_STATES.PLAYING}
            onStartFullscreen={handleOpenArenaFullscreen}
            onPause={status === PRISM_RUSH_STATES.PLAYING ? handlePauseGame : null}
            onResume={handleBeginResumeCountdown}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'w-full h-full bg-[#080F27]' : ''}
          >
            <div
              ref={stageDomRef}
              data-testid="cube-runner-stage"
              data-status={status}
              data-mode={gameState.mode}
              data-lane={gameState.lane}
              data-score={gameState.score}
              data-prisms={gameState.prisms}
              data-renderer={webglSupported ? 'webgl' : 'canvas2d'}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              style={{
                touchAction: status === PRISM_RUSH_STATES.GAME_OVER ? 'pan-y' : 'none',
              }}
              className={`sb-play-surface overscroll-none relative mx-auto overflow-hidden bg-[#080F27] text-[#F7F9FF] select-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0'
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
                  aria-label="Prism Rush neon runway board"
                  className="block w-full h-full"
                />
              )}

              {/* SCREEN 2 HUD: Left Distance Pill + Genuinely Horizontally Centred Score Pill */}
              {showHud && (
                <div
                  data-testid="prism-playing-hud"
                  aria-hidden={status !== PRISM_RUSH_STATES.PLAYING ? 'true' : undefined}
                  className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-20 transition-opacity duration-200 ${
                    status === PRISM_RUSH_STATES.PLAYING ? 'opacity-100' : 'opacity-45 blur-[1.5px]'
                  }`}
                >
                  {/* Distance — positioned independently on the top-left */}
                  <div
                    data-testid="prism-hud-distance"
                    className="absolute left-[max(0.875rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/45 bg-[#091330]/85 px-3.5 py-1.5 backdrop-blur-md shadow-[0_0_18px_rgba(0,229,255,0.2)]"
                  >
                    <span className="flex flex-col leading-tight">
                      <span className="text-[10px] font-semibold tracking-wide text-[#A8B3CE]">
                        Dist
                      </span>
                      <span
                        ref={distTextRef}
                        data-testid="prism-hud-distance-value"
                        className="min-w-[46px] font-sans text-xs sm:text-sm font-bold tabular-nums text-[#F7F9FF]"
                      >
                        {roundedDist} m
                      </span>
                    </span>
                  </div>

                  {/* Score — genuinely centre-aligned relative to the gameplay viewport */}
                  <div
                    data-testid="prism-hud-score"
                    className="absolute left-1/2 -translate-x-1/2 top-[max(0.75rem,env(safe-area-inset-top))] inline-flex min-w-[128px] sm:min-w-[144px] items-center justify-center gap-2.5 rounded-full border border-[#00E5FF]/70 bg-[#091330]/90 px-4 sm:px-5 py-1.5 sm:py-2 backdrop-blur-md shadow-[0_0_26px_rgba(0,229,255,0.3)]"
                  >
                    <Trophy
                      className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#FFC928] drop-shadow-[0_0_6px_rgba(255,201,40,0.55)]"
                      aria-hidden="true"
                    />
                    <span className="flex flex-col items-start leading-none">
                      <span className="text-[10px] font-semibold tracking-wide text-[#A8B3CE]">
                        Score
                      </span>
                      <span
                        ref={scoreTextRef}
                        data-testid="prism-hud-score-value"
                        className="font-display text-xl sm:text-2xl font-bold leading-tight tabular-nums text-[#00F0FF] drop-shadow-[0_0_10px_rgba(0,240,255,0.45)]"
                      >
                        {gameState.score}
                      </span>
                    </span>
                  </div>

                  {/* Compact Game-Feel Mechanics Strip below top pills */}
                  {status === PRISM_RUSH_STATES.PLAYING && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      className="absolute inset-x-2 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] flex justify-center"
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
                </div>
              )}

              {/* Pick One of Three Perk Modal (#5 + #6 Synergy) */}
              <PickOneOfThreeModal
                open={Boolean(isFullscreen && status === PRISM_RUSH_STATES.PLAYING && gameState.pendingPerkChoices)}
                options={gameState.pendingPerkChoices || []}
                ownedPerks={gameState.ownedPerks || []}
                onSelect={handleSelectPerk}
                title="Prism Upgrade"
                subtitle="Pick one run perk — the other two vanish"
                variant="dark"
              />

              {/* SCREEN 2 Floating Bottom-Right Thumb-Zone Pause Button */}
              {isFullscreen && status === PRISM_RUSH_STATES.PLAYING && (
                <button
                  type="button"
                  data-testid="cube-bottom-pause-btn"
                  aria-label="Pause game"
                  onClick={handlePauseGame}
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="absolute right-[max(1.125rem,env(safe-area-inset-right))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#FFF1A8]/85 bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-[0_4px_0_#C48200,0_0_24px_rgba(255,201,40,0.52)] transition-transform duration-150 hover:brightness-105 active:translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5FF]"
                >
                  <Pause className="h-6 w-6 fill-current stroke-[2.4]" aria-hidden="true" />
                </button>
              )}

              {/* SCREEN 1: Game Introduction */}
              {isFullscreen && status === PRISM_RUSH_STATES.INTRO && (
                <div
                  data-testid="prism-intro-screen"
                  className="absolute inset-0 z-20 flex flex-col overflow-y-auto bg-gradient-to-b from-[#080F27]/75 via-[#080F27]/55 to-[#080F27]/90 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                >
                  {/* Top Safe-Area Navigation + Brand + Direct Share Bar */}
                  <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="prism-intro-back-btn"
                      aria-label="Back to game page"
                      onClick={handleEndGame}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0D1738]/75 text-[#F7F9FF] backdrop-blur-md transition-colors hover:bg-[#162454]"
                    >
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    </button>

                    <div
                      data-testid="prism-intro-brand"
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0D1738]/75 px-3.5 py-1.5 backdrop-blur-md"
                    >
                      <StudyBreakLogo size={22} showWordmark={false} />
                      <span className="font-display text-sm font-bold tracking-tight text-[#F7F9FF]">
                        Two Minute Break
                      </span>
                    </div>

                    <DirectPlayShareButton
                      gameId="cube-runner-3d"
                      gameTitle="Prism Rush"
                      testId="prism-intro-share-btn"
                      pillClass="border-white/15 bg-[#0D1738]/75 text-[#F7F9FF]"
                    />
                  </div>

                  {/* Centered Prism Rush Identity + Primary Start Run CTA UP + How to Play Details BELOW */}
                  <div className="my-auto mx-auto flex w-full max-w-[380px] flex-col items-center gap-4 py-4 text-center">
                    <div className="flex flex-col items-center text-center">
                      <PrismDiamondEmblem
                        size={44}
                        className="mb-1 drop-shadow-[0_0_18px_rgba(255,201,40,0.8)]"
                      />
                      <h2 className="font-display select-none leading-[0.88] tracking-tight">
                        <span
                          className="block text-[44px] sm:text-[56px] font-extrabold italic bg-gradient-to-b from-[#8AF9FF] via-[#00E5FF] to-[#0099FF] bg-clip-text text-transparent"
                          style={{
                            filter:
                              'drop-shadow(0 4px 0 #09204F) drop-shadow(0 0 22px rgba(0,229,255,0.45))',
                          }}
                        >
                          PRISM
                        </span>
                        <span
                          className="block text-[46px] sm:text-[58px] font-extrabold italic bg-gradient-to-b from-[#FFF099] via-[#FFC928] to-[#FF7B1C] bg-clip-text text-transparent"
                          style={{
                            filter:
                              'drop-shadow(0 4px 0 #3B1806) drop-shadow(0 0 22px rgba(255,168,36,0.42))',
                          }}
                        >
                          RUSH
                        </span>
                      </h2>
                      <p
                        data-testid="prism-intro-tagline"
                        className="mt-2 rounded-full bg-[#080F27]/65 px-3.5 py-0.5 text-sm sm:text-base font-semibold tracking-wide text-[#F7F9FF] backdrop-blur-sm"
                      >
                        Dodge. Collect. Survive.
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid="cube-start-btn"
                      onClick={handleStartFromIntro}
                      className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full border-2 border-[#FFF1A8]/85 bg-gradient-to-b from-[#FFE259] to-[#FFB81C] px-8 py-3 font-display text-lg font-bold text-[#080F27] shadow-[0_4px_0_#C48200,0_10px_28px_rgba(255,201,40,0.42)] transition-transform duration-150 hover:brightness-105 active:translate-y-0.5 active:scale-[0.99]"
                    >
                      <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                      <span>Start Run</span>
                    </button>

                    <div
                      data-testid="prism-intro-howto"
                      className="w-full rounded-[20px] border border-[#986BFF]/40 bg-[#0D1638]/90 px-4 py-3.5 text-center backdrop-blur-md shadow-[0_14px_34px_rgba(4,8,22,0.68)]"
                    >
                      <div className="text-xs font-bold tracking-wide text-[#F7F9FF] mb-2.5">
                        How to Play
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="flex flex-col items-center gap-1.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#986BFF]/50 bg-[#182352] text-[#00E5FF]">
                              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#986BFF]/50 bg-[#182352] text-[#00E5FF]">
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          </div>
                          <span className="text-[11px] leading-snug text-[#D7E0F8]">
                            Swipe left / right
                            <br />
                            to switch lanes
                          </span>
                        </div>

                        <div className="flex flex-col items-center gap-1.5">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#986BFF]/50 bg-[#182352] text-[#00E5FF]">
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="text-[11px] leading-snug text-[#D7E0F8]">
                            Swipe up
                            <br />
                            to jump
                          </span>
                        </div>
                      </div>
                      <p className="mt-2.5 border-t border-white/10 pt-2 text-[11px] text-[#A8B3CE]">
                        Desktop: Arrow keys or A / D · Space or Up to jump
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* SCREEN 3: Pause Menu Overlay */}
              {isFullscreen && status === PRISM_RUSH_STATES.PAUSED && (
                <GamePauseOverlay
                  gameId="cube-runner-3d"
                  testId="cube-paused-overlay"
                  resumeTestId="cube-resume-btn"
                  restartTestId="prism-pause-restart-btn"
                  endGameTestId="prism-pause-end-btn"
                  exitTestId="prism-pause-exit-btn"
                  surface="dark"
                  onResume={handleBeginResumeCountdown}
                  onRestart={() => startFreshRun({ isRestart: true })}
                  onEndGame={handlePauseEndGame}
                />
              )}

              {/* SCREEN 4: Dedicated Resume Countdown (3 -> 2 -> 1 -> GO!) */}
              {isFullscreen && status === PRISM_RUSH_STATES.RESUMING_COUNTDOWN && (
                <div
                  data-testid="prism-countdown-overlay"
                  role="status"
                  aria-live="assertive"
                  className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#060C22]/55 px-5 backdrop-blur-[4px]"
                >
                  <div className="mb-4 font-display text-2xl sm:text-3xl font-bold italic tracking-tight text-[#F7F9FF] drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
                    Get Ready!
                  </div>

                  <div className="relative flex h-36 w-36 items-center justify-center">
                    <svg
                      width="144"
                      height="144"
                      viewBox="0 0 144 144"
                      aria-hidden="true"
                      className="-rotate-90 drop-shadow-[0_0_20px_rgba(255,201,40,0.65)]"
                    >
                      <circle
                        cx="72"
                        cy="72"
                        r={ringRadius}
                        fill="rgba(8, 15, 39, 0.72)"
                        stroke="rgba(255, 201, 40, 0.22)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="72"
                        cy="72"
                        r={ringRadius}
                        fill="none"
                        stroke="#FFC928"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="transition-[stroke-dashoffset] duration-300 ease-out"
                      />
                    </svg>
                    <span
                      key={countdownStep}
                      data-testid="prism-countdown-value"
                      className={`absolute font-display font-extrabold text-[#F7F9FF] drop-shadow-[0_0_16px_rgba(255,224,102,0.6)] ${
                        countdownStep === 'GO!' ? 'text-4xl text-[#FFE055]' : 'text-5xl'
                      }`}
                    >
                      {countdownStep}
                    </span>
                  </div>
                </div>
              )}

              {/* SCREEN 5: Game End / Results */}
              {status === PRISM_RUSH_STATES.GAME_OVER && (
                <div
                  data-testid="cube-gameover-overlay"
                  className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-gradient-to-b from-[#080F27]/95 via-[#0C1435]/95 to-[#080F27]/95 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md"
                >
                  {(() => {
                    const shareMomentData = buildCubeRunnerShareMoment(gameState, { isNewBest });
                    return (
                      <div className="my-auto w-full max-w-[368px] space-y-3 text-center">
                        {/* A. Celebration Header */}
                        <div className="flex flex-col items-center">
                          <div className="mb-1.5 inline-flex h-14 w-14 items-center justify-center rounded-full border border-[#FFC928]/45 bg-gradient-to-b from-[#FFC928]/25 to-[#FF8A24]/10 text-[#FFC928] shadow-[0_0_28px_rgba(255,201,40,0.38)]">
                            <Trophy className="h-7 w-7" aria-hidden="true" />
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F7F9FF]">
                            {endedManually ? 'Session Complete' : 'Great Run!'}
                          </h2>
                          <p className="text-xs sm:text-sm text-[#A8B3CE]">
                            You played <span className="font-semibold text-[#F7F9FF]">Prism Rush</span>
                          </p>
                        </div>

                        {/* B. Hero Score Card */}
                        <div
                          data-testid="prism-score-card"
                          className="rounded-[22px] border border-[#986BFF]/55 bg-gradient-to-b from-[#2C1E66]/90 to-[#191544]/95 px-5 py-4 shadow-[0_0_32px_rgba(152,107,255,0.25)]"
                        >
                          <div className="text-xs font-bold tracking-wide text-[#FFC928]">
                            Your Score
                          </div>
                          <div
                            data-testid="prism-final-score"
                            className="mt-0.5 font-display text-4xl font-extrabold tabular-nums text-[#F7F9FF]"
                          >
                            {Number(gameState.score || 0).toLocaleString()}{' '}
                            <span className="text-xl font-bold text-[#D9E2FF]">pts</span>
                          </div>
                          {isNewBest && (
                            <div className="mt-2 flex justify-center">
                              <span
                                data-testid="cube-new-best"
                                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] px-3 py-0.5 text-xs font-bold text-[#042419] shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                              >
                                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>New Best!</span>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* C. Performance Statistics */}
                        <div className="grid grid-cols-2 gap-2.5 text-left">
                          <div
                            data-testid="prism-stat-best"
                            className="flex items-center gap-2.5 rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3.5 py-2.5"
                          >
                            <Crown className="h-5 w-5 shrink-0 text-[#FFC928]" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-[11px] text-[#A8B3CE]">Personal Best</div>
                              <div className="truncate font-display text-sm sm:text-base font-bold tabular-nums text-[#F7F9FF]">
                                {displayBest.toLocaleString()} pts
                              </div>
                            </div>
                          </div>

                          <div
                            data-testid="prism-stat-distance"
                            className="flex items-center gap-2.5 rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3.5 py-2.5"
                          >
                            <BarChart3
                              className="h-5 w-5 shrink-0 text-[#FF9F2E]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] text-[#A8B3CE]">Distance</div>
                              <div className="truncate font-display text-sm sm:text-base font-bold tabular-nums text-[#F7F9FF]">
                                {roundedDist} m
                              </div>
                            </div>
                          </div>

                          <div
                            data-testid="prism-stat-prisms"
                            className="col-span-2 flex items-center gap-3 rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3.5 py-2.5"
                          >
                            <PrismDiamondEmblem size={22} className="shrink-0" />
                            <div className="flex flex-1 items-center justify-between gap-2">
                              <span className="text-xs text-[#A8B3CE]">Prisms Collected</span>
                              <span className="font-display text-base font-bold tabular-nums text-[#F7F9FF]">
                                {gameState.prisms}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* D. Real XP Progression */}
                        <div
                          data-testid="prism-xp-card"
                          className="rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-4 py-3 text-left"
                        >
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-bold text-[#F7F9FF]">
                              Level {levelProgress.level}
                            </span>
                            <span className="tabular-nums text-[#A8B3CE]">
                              {lastXpEarned > 0 ? `+${lastXpEarned} XP · ` : ''}
                              {levelProgress.currentLevelXp} / {levelProgress.nextLevelXp} XP
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#091029]">
                            <div
                              data-testid="prism-xp-bar"
                              style={{ width: `${Math.max(6, levelProgress.pct)}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-[#FFAE19] via-[#FFD03B] to-[#FFE97D] shadow-[0_0_12px_rgba(255,201,40,0.55)] transition-[width] duration-300"
                            />
                          </div>
                        </div>

                        {/* #13 So Close Progress Bar & #15 Surprise Reward */}
                        <SoCloseProgressBar
                          variant="dark"
                          progress={computeSoCloseProgress({
                            score: gameState.score,
                            personalBest: displayBest,
                            unit: 'pts',
                          })}
                        />
                        {surpriseReward && (
                          <SurpriseRewardReveal
                            variant="dark"
                            reward={surpriseReward}
                          />
                        )}

                        {auth?.isAuthenticated === false && typeof auth?.signIn === 'function' && (
                          <p
                            data-testid="prism-guest-save-hint"
                            className="text-[11px] text-[#A8B3CE]"
                          >
                            Playing as guest ·{' '}
                            <button
                              type="button"
                              onClick={auth.signIn}
                              className="font-semibold text-[#00E5FF] underline underline-offset-2 hover:text-[#7AF4FF]"
                            >
                              Sign in to sync leaderboard
                            </button>
                          </p>
                        )}

                        {/* E. Primary & Secondary Actions */}
                        <div className="space-y-2.5 pt-0.5">
                          {!endedManually && (
                            <button
                              type="button"
                              data-testid="cube-revive-btn"
                              onClick={handleReviveRun}
                              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#7AF4FF]/80 bg-gradient-to-b from-[#00E5FF] to-[#00B8D4] px-6 py-2.5 font-display text-sm sm:text-base font-bold text-[#080F27] shadow-[0_3px_0_#007C91,0_8px_22px_rgba(0,229,255,0.34)] transition-transform duration-150 hover:brightness-105 active:translate-y-0.5"
                            >
                              <Film className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
                              <span>Revive &amp; Continue</span>
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid="cube-play-again-btn"
                            onClick={() => startFreshRun({ isRestart: true })}
                            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#FFF1A8]/85 bg-gradient-to-b from-[#FFE259] to-[#FFB81C] px-7 py-3 font-display text-base sm:text-lg font-bold text-[#080F27] shadow-[0_4px_0_#C48200,0_10px_26px_rgba(255,201,40,0.4)] transition-transform duration-150 hover:brightness-105 active:translate-y-0.5"
                          >
                            <RotateCcw className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                            <span>Play Again</span>
                          </button>

                          <div className="grid grid-cols-2 gap-2.5">
                            <ShareScoreButton
                              gameId="cube-runner-3d"
                              score={gameState.score}
                              isNewBest={isNewBest}
                              emphasize={false}
                              label="Share Score"
                              headline={shareMomentData.headline}
                              highlight={shareMomentData.highlight}
                              stats={shareMomentData.stats}
                              playerName={auth?.user?.displayName || auth?.user?.name || ''}
                              testId="cube-share-btn"
                              className="!min-h-[44px] !w-full !justify-center !rounded-full !border-[#986BFF]/40 !bg-[#121A3D]/90 !text-[#F7F9FF] hover:!border-[#00E5FF]/55 hover:!bg-[#1A2554]"
                            />

                            <a
                              href="/"
                              data-testid="prism-gameover-back-btn"
                              onClick={() => playClickSound()}
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#121A3D]/90 px-3.5 py-2 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/55 hover:bg-[#1A2554]"
                            >
                              <Home className="h-3.5 w-3.5 text-[#A8B3CE]" aria-hidden="true" />
                              <span>Back to Games</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard
            gameId="cube-runner-3d"
            gameName="Prism Rush"
            auth={auth}
            localBest={bestScore}
          />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="cube-runner-3d"
            defaultOpen={true}
            goal="Dodge. Collect. Survive. Guide the glowing cyan cube across three futuristic neon lanes, leap over illuminated hurdles, and collect golden prisms."
            controls={[
              {
                label: 'Switch lanes',
                value: 'Swipe left / right, ArrowLeft / ArrowRight, or A / D',
              },
              {
                label: 'Jump',
                value: 'Swipe up, Space, ArrowUp, or W',
              },
              {
                label: 'Pause / Resume',
                value: 'Tap the bottom-right Pause button or press P (resumes with 3-2-1-GO!)',
              },
            ]}
            tips={[
              'Every wave guarantees a fair landing runway and at least one open lane or jumpable barrier.',
              'Speed and score multipliers climb smoothly — use Revive & Continue anytime you crash to push your run further.',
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
