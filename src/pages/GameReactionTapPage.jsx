import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, CircleDot, Timer, Zap } from 'lucide-react';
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
import { GameIdentityMark } from '../components/GameIdentityMark.jsx';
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
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  REFLEX_ROUNDS,
  applyReactionHitMechanics,
  applyReactionPerk,
  bankReactionPot,
  bustReactionPot,
  createReactionMechanicsState,
  evaluateDoubleTapShortcut,
  evaluateEliteReflex,
  evaluatePulseRing,
  getClosingPulseBand,
  getPulseRingSpeed,
  getRandomDelayMs,
  spendReactionEnergy,
  summarizeReflexTimes,
  tickReactionMechanics,
} from '../services/games/reactionTapEngine.js';
import {
  HARD_COUNTER_META,
  HARD_COUNTER_TYPES,
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import {
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playLossSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playPulseHitSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

export const AVERAGE_HUMAN_VISUAL_MS = 250;

/**
 * Builds the share-card headline, AHA highlight, and 3 stats for a 5-round Reflex run.
 */
export function buildReactionReflexShareMoment(summary, { isNewBest = false } = {}) {
  const bestMs = Math.max(1, Math.round(Number(summary?.bestMs) || 0));
  const avgMs = Math.max(1, Math.round(Number(summary?.avgMs) || bestMs));
  const rankLabel = String(summary?.rankLabel || 'Quick').trim() || 'Quick';
  const diff = AVERAGE_HUMAN_VISUAL_MS - bestMs;

  let headline = '';
  if (bestMs < 100) {
    headline = `Unreal ${bestMs} ms reflex`;
  } else if (bestMs < 200) {
    headline = 'Lightning reflexes';
  } else if (bestMs < AVERAGE_HUMAN_VISUAL_MS) {
    headline = isNewBest ? 'New best · Sharp reflexes' : 'Sharp reflexes';
  } else if (bestMs < 320) {
    headline = isNewBest ? 'New personal best' : 'Steady reflexes';
  } else {
    headline = 'Chill reflexes';
  }

  let highlight = '';
  if (diff > 0) {
    highlight = `${diff} ms faster than the typical 250 ms human reaction`;
  } else if (diff === 0) {
    highlight = 'Right on the typical 250 ms human visual reaction mark';
  } else {
    highlight = `${Math.abs(diff)} ms slower than 250 ms avg · ${avgMs} ms 5-round mean`;
  }

  const stats = [
    { label: 'Best', value: `${bestMs} ms` },
    { label: 'Average', value: `${avgMs} ms` },
    { label: 'Rank', value: rankLabel },
  ];

  return {
    headline: headline.slice(0, 32),
    highlight: highlight.slice(0, 70),
    stats,
  };
}

/**
 * Builds the share-card headline, AHA highlight, and 3 stats for a Pulse Ring run.
 */
export function buildReactionPulseShareMoment({
  score = 0,
  bestStreak = 0,
  isNewBest = false,
} = {}) {
  const s = Math.max(0, Math.round(Number(score) || 0));
  const streak = Math.max(0, Math.round(Number(bestStreak) || 0));

  let headline = '';
  if (streak >= 10) {
    headline = 'Unstoppable pulse rhythm';
  } else if (streak >= 5) {
    headline = 'Locked-in pulse flow';
  } else if (s > 0 && isNewBest) {
    headline = 'New Pulse Ring best';
  } else if (s > 0) {
    headline = 'Pulse Ring run';
  } else {
    headline = 'Missed the ring';
  }

  let highlight = '';
  if (streak >= 10) {
    highlight = `Hit ${streak}x streak as the ring tempo ramped up (${s} pts)`;
  } else if (streak >= 3) {
    highlight = `Chained a ${streak}x streak for ${s} points in Pulse Ring`;
  } else if (s > 0) {
    highlight = `Scored ${s} points with a ${streak}x best streak in Pulse Ring`;
  } else {
    highlight = 'Chasing the sweet spot in Pulse Ring — try to beat the tempo';
  }

  const stats = [
    { label: 'Score', value: `${s} pts` },
    { label: 'Best Streak', value: `${streak}x` },
    { label: 'Mode', value: 'Pulse Ring' },
  ];

  return {
    headline: headline.slice(0, 32),
    highlight: highlight.slice(0, 70),
    stats,
  };
}

export function GameReactionTapPage({ initialMode = 'reflex' }) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);
  const [gameMode, setGameMode] = useState(initialMode === 'pulse' ? 'pulse' : 'reflex');
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const [leaderboardMode, setLeaderboardMode] = useState(initialMode === 'pulse' ? 'pulse' : 'reflex');
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isCountingDownRef = useRef(false);

  // Shared best from Study Break profile
  const [bestReflexMs, setBestReflexMs] = useState(
    () => readStudyBreakProfile()?.bestScores?.['reaction-tap']?.score || 0
  );
  const [bestPulseScore, setBestPulseScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['reaction-tap-pulse']?.score || 0
  );

  // Celebration Burst state
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');

  // Mode A: Green Light Reflex state
  const [reflexPhase, setReflexPhase] = useState('idle'); // 'idle' | 'waiting' | 'ready' | 'round_result' | 'false_start' | 'summary'
  const [roundTimes, setRoundTimes] = useState([]);
  const [lastMs, setLastMs] = useState(0);
  const [reflexSummary, setReflexSummary] = useState(null);
  const [reflexNewBest, setReflexNewBest] = useState(false);
  const [reflexEndedManually, setReflexEndedManually] = useState(false);

  const reflexTimerRef = useRef(null);
  const goAtRef = useRef(0);
  const reflexStartedAtRef = useRef(0);
  const reflexPhaseRef = useRef(reflexPhase);
  reflexPhaseRef.current = reflexPhase;
  const pausedReflexPhaseRef = useRef('idle');
  const roundTimesRef = useRef(roundTimes);
  roundTimesRef.current = roundTimes;
  const reflexPadRef = useRef(null);
  const reflexCompletionTrackedRef = useRef(false);

  // Mode B: Pulse Ring state
  const [pulsePhase, setPulsePhase] = useState('idle'); // 'idle' | 'playing' | 'gameover'
  const [pulseScore, setPulseScore] = useState(0);
  const [pulseStreak, setPulseStreak] = useState(0);
  const [pulseBestStreak, setPulseBestStreak] = useState(0);
  const [pulseRadius, setPulseRadius] = useState(1.0);
  const [pulseFeedback, setPulseFeedback] = useState('');
  const [pulseNewBest, setPulseNewBest] = useState(false);
  const [pulseEndedManually, setPulseEndedManually] = useState(false);
  const [hitPopup, setHitPopup] = useState(null); // { id, grade, points }

  const pulsePhaseRef = useRef(pulsePhase);
  pulsePhaseRef.current = pulsePhase;
  const pulseRadiusRef = useRef(1.0);
  const pulseScoreRef = useRef(0);
  const pulseStreakRef = useRef(0);
  const pulseBestStreakRef = useRef(0);
  const pulseStartedAtRef = useRef(0);
  const pulseRafRef = useRef(null);
  const pulseLastTsRef = useRef(0);
  const pulsePadRef = useRef(null);
  const hitPopupTimerRef = useRef(null);
  const hitCounterRef = useRef(0);
  const pulseCompletionTrackedRef = useRef(false);
  const pulseXpAwardedRef = useRef(false);

  // 20 Game-Feel Mechanics State
  const [mechanics, setMechanics] = useState(() => createReactionMechanicsState());
  const mechanicsRef = useRef(mechanics);
  mechanicsRef.current = mechanics;
  const [eliteReflexBadge, setEliteReflexBadge] = useState('');
  const [ghostSplit, setGhostSplit] = useState(null);
  const ghostRecorderRef = useRef(createGhostRecorder('reaction-tap-pulse'));
  const bestGhostRef = useRef(loadBestGhost('reaction-tap-pulse'));
  const lastPulseTapAtRef = useRef(0);

  const clearReflexTimer = useCallback(() => {
    if (reflexTimerRef.current !== null) {
      clearTimeout(reflexTimerRef.current);
      reflexTimerRef.current = null;
    }
  }, []);

  const stopPulseLoop = useCallback(() => {
    if (pulseRafRef.current !== null) {
      cancelAnimationFrame(pulseRafRef.current);
      pulseRafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearReflexTimer();
      stopPulseLoop();
      if (hitPopupTimerRef.current) clearTimeout(hitPopupTimerRef.current);
    };
  }, [clearReflexTimer, stopPulseLoop]);

  // --- Mode A: Green Light Reflex Handlers ---
  const scheduleWaitingRound = useCallback(() => {
    clearReflexTimer();
    setReflexPhase('waiting');
    reflexPhaseRef.current = 'waiting';
    const delayMs = getRandomDelayMs();
    reflexTimerRef.current = window.setTimeout(() => {
      reflexTimerRef.current = null;
      goAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setReflexPhase('ready');
      reflexPhaseRef.current = 'ready';
    }, delayMs);
  }, [clearReflexTimer]);

  const startReflexRun = useCallback((isRestart = false) => {
    playClickSound();
    clearReflexTimer();
    setIsPaused(false);
    isPausedRef.current = false;
    setReflexEndedManually(false);
    setRoundTimes([]);
    roundTimesRef.current = [];
    setLastMs(0);
    setEliteReflexBadge('');
    setReflexSummary(null);
    setReflexNewBest(false);
    reflexCompletionTrackedRef.current = false;
    reflexStartedAtRef.current = Date.now();
    if (isRestart) resetExitPreference();
    enterFullscreen();
    isFullscreenRef.current = true;
    trackGameStarted({ gameId: 'reaction-tap', mode: 'reflex', restart: Boolean(isRestart) });
    scheduleWaitingRound();
  }, [clearReflexTimer, enterFullscreen, resetExitPreference, scheduleWaitingRound]);

  const restartReflex = useCallback(() => {
    startReflexRun(true);
  }, [startReflexRun]);

  const handleReflexAction = useCallback(() => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    const phase = reflexPhaseRef.current;

    if (phase === 'idle') {
      return;
    }

    if (phase === 'waiting') {
      clearReflexTimer();
      playLossSound();
      setReflexPhase('false_start');
      reflexPhaseRef.current = 'false_start';
      return;
    }

    if (phase === 'false_start' || phase === 'round_result') {
      playClickSound();
      scheduleWaitingRound();
      return;
    }

    if (phase === 'ready') {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsed = Math.max(1, Math.round(now - goAtRef.current));
      const eliteEval = evaluateEliteReflex(elapsed);
      setEliteReflexBadge(eliteEval.isElite ? eliteEval.badgeLabel : '');
      if (eliteEval.isElite) {
        playPerfectTimingSound();
      }
      const nextTimes = [...roundTimesRef.current, elapsed];
      roundTimesRef.current = nextTimes;
      setRoundTimes(nextTimes);
      setLastMs(elapsed);

      if (nextTimes.length >= REFLEX_ROUNDS) {
        const summary = summarizeReflexTimes(nextTimes);
        setReflexEndedManually(false);
        setReflexSummary(summary);
        setReflexPhase('summary');
        reflexPhaseRef.current = 'summary';
        playWinSound(3);

        const rec = recordGameResult({
          gameId: 'reaction-tap',
          score: summary.bestMs,
          label: `${summary.bestMs} ms`,
          xpEarned: 15,
          lowerIsBetter: true,
        });
        const newBest = Boolean(rec?.isNewBest);
        setReflexNewBest(newBest);
        setBestReflexMs(rec?.profile?.bestScores?.['reaction-tap']?.score || summary.bestMs);
        setBurstVariant(newBest ? 'milestone' : 'win');
        setBurstTick((t) => t + 1);

        const durationSec = reflexStartedAtRef.current
          ? Math.max(1, Math.round((Date.now() - reflexStartedAtRef.current) / 1000))
          : 0;

        unlockActionAds({ trigger: 'reaction_tap_over' });
        requestInterRunBreak();
        if (!reflexCompletionTrackedRef.current) {
          reflexCompletionTrackedRef.current = true;
          trackGameCompleted({
            gameId: 'reaction-tap',
            mode: 'reflex',
            score: summary.bestMs,
            durationSec,
            bestMs: summary.bestMs,
            won: true,
            isNewBest: newBest,
            extra: {
              avg_ms: summary.avgMs,
              rank: summary.rankLabel,
            },
          });
        }
      } else {
        playPulseHitSound(elapsed < 220 ? 'perfect' : 'good', nextTimes.length);
        setReflexPhase('round_result');
        reflexPhaseRef.current = 'round_result';
      }
      return;
    }

    if (phase === 'summary') {
      restartReflex();
    }
  }, [clearReflexTimer, restartReflex, scheduleWaitingRound]);

  // --- Mode B: Pulse Ring Handlers ---
  const finishPulseRun = useCallback((
    finalScoreVal,
    finalBestStreakVal,
    reasonText = 'Missed the ring',
    { manual = false } = {}
  ) => {
    stopPulseLoop();
    if (!manual) {
      playPulseHitSound('miss', 0);
      playLossSound();
    }
    setPulseEndedManually(manual);
    setPulsePhase('gameover');
    pulsePhaseRef.current = 'gameover';
    setPulseFeedback(reasonText);
    if (!manual) {
      const busted = bustReactionPot(mechanicsRef.current);
      mechanicsRef.current = busted;
      setMechanics(busted);
    }
    const elapsedTotal = pulseStartedAtRef.current
      ? Math.max(0.5, (Date.now() - pulseStartedAtRef.current) / 1000)
      : 1;
    recordGhostSample(ghostRecorderRef.current, elapsedTotal, finalScoreVal);
    saveGhostIfBest(ghostRecorderRef.current, finalScoreVal);
    bestGhostRef.current = loadBestGhost('reaction-tap-pulse');

    const firstCompletion = !pulseCompletionTrackedRef.current;
    const shouldAwardXp = !pulseXpAwardedRef.current;
    pulseXpAwardedRef.current = true;
    const rec = recordGameResult({
      gameId: 'reaction-tap-pulse',
      score: finalScoreVal,
      label: `${finalScoreVal} pts`,
      xpEarned: shouldAwardXp ? (finalScoreVal > 0 ? 12 : 5) : 0,
      incrementSession: shouldAwardXp,
    });
    const newBest = Boolean(rec?.isNewBest);
    setPulseNewBest(newBest);
    setBestPulseScore(rec?.profile?.bestScores?.['reaction-tap-pulse']?.score || finalScoreVal);

    if (newBest && finalScoreVal > 0) {
      setBurstVariant('milestone');
      setBurstTick((t) => t + 1);
    }

    const durationSec = pulseStartedAtRef.current
      ? Math.max(1, Math.round((Date.now() - pulseStartedAtRef.current) / 1000))
      : 0;

    if (!manual) {
      unlockActionAds({ trigger: 'reaction_tap_over' });
      requestInterRunBreak();
    }
    if (firstCompletion) {
      pulseCompletionTrackedRef.current = true;
      trackGameCompleted({
        gameId: 'reaction-tap',
        mode: 'pulse',
        score: finalScoreVal,
        durationSec,
        won: finalScoreVal > 0,
        isNewBest: newBest,
        extra: {
          max_streak: finalBestStreakVal,
          ...(manual ? { ended_manually: true } : {}),
        },
      });
    }
  }, [stopPulseLoop]);

  const startPulseTickLoop = useCallback(() => {
    stopPulseLoop();
    pulseLastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const tick = (ts) => {
      if (
        pulsePhaseRef.current !== 'playing' ||
        isPausedRef.current ||
        isCountingDownRef.current ||
        !isFullscreenRef.current ||
        Boolean(mechanicsRef.current?.pendingPerks?.length)
      ) {
        return;
      }
      const now = typeof ts === 'number' ? ts : Date.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - pulseLastTsRef.current) / 1000));
      pulseLastTsRef.current = now;

      const elapsedSec = pulseStartedAtRef.current
        ? Math.max(0, (Date.now() - pulseStartedAtRef.current) / 1000)
        : 0;
      const slowFactor = (mechanicsRef.current?.slowMoCharges || 0) > 0 ? 0.78 : 1;
      const speed = getPulseRingSpeed(pulseStreakRef.current) * slowFactor;
      const nextRadius = pulseRadiusRef.current - speed * dt;

      const tickedMech = tickReactionMechanics(mechanicsRef.current, dt, elapsedSec);
      mechanicsRef.current = tickedMech;

      if (nextRadius < 0.30) {
        pulseRadiusRef.current = 0.30;
        setPulseRadius(0.30);
        finishPulseRun(pulseScoreRef.current, pulseBestStreakRef.current, 'Too late — missed the beat');
        return;
      }

      pulseRadiusRef.current = nextRadius;
      setPulseRadius(nextRadius);
      pulseRafRef.current = requestAnimationFrame(tick);
    };

    pulseRafRef.current = requestAnimationFrame(tick);
  }, [finishPulseRun, stopPulseLoop]);

  const {
    isCountingDown,
    countdownStep,
    countdownProgress,
    startCountdown,
    cancelCountdown,
  } = useGameResumeCountdown({
    onComplete: () => {
      isCountingDownRef.current = false;
      if (
        gameModeRef.current === 'pulse' &&
        pulsePhaseRef.current === 'playing' &&
        isFullscreenRef.current &&
        !isPausedRef.current
      ) {
        startPulseTickLoop();
      }
    },
    onTabHidden: () => {
      isCountingDownRef.current = false;
      if (gameModeRef.current === 'pulse' && pulsePhaseRef.current === 'playing') {
        stopPulseLoop();
        setIsPaused(true);
        isPausedRef.current = true;
      }
    },
  });
  isCountingDownRef.current = isCountingDown;

  const handlePauseActiveMode = useCallback(() => {
    if (gameModeRef.current === 'reflex') {
      const rp = reflexPhaseRef.current;
      if (rp === 'idle' || rp === 'summary') return;
      pausedReflexPhaseRef.current = rp;
      clearReflexTimer();
      setIsPaused(true);
      isPausedRef.current = true;
      return;
    }
    if (pulsePhaseRef.current !== 'playing') return;
    cancelCountdown();
    isCountingDownRef.current = false;
    stopPulseLoop();
    setIsPaused(true);
    isPausedRef.current = true;
  }, [cancelCountdown, clearReflexTimer, stopPulseLoop]);

  const startPulseRun = useCallback((isRestart = false) => {
    cancelCountdown();
    isCountingDownRef.current = false;
    stopPulseLoop();
    if (hitPopupTimerRef.current) {
      clearTimeout(hitPopupTimerRef.current);
      hitPopupTimerRef.current = null;
    }
    playClickSound();
    setIsPaused(false);
    isPausedRef.current = false;
    setPulseEndedManually(false);
    pulseRadiusRef.current = 1.0;
    pulseScoreRef.current = 0;
    pulseStreakRef.current = 0;
    pulseBestStreakRef.current = 0;
    pulseStartedAtRef.current = Date.now();
    pulseCompletionTrackedRef.current = false;
    pulseXpAwardedRef.current = false;
    const freshMech = createReactionMechanicsState();
    mechanicsRef.current = freshMech;
    setMechanics(freshMech);
    ghostRecorderRef.current = createGhostRecorder('reaction-tap-pulse');
    bestGhostRef.current = loadBestGhost('reaction-tap-pulse');
    setGhostSplit(null);
    lastPulseTapAtRef.current = 0;
    setPulseRadius(1.0);
    setPulseScore(0);
    setPulseStreak(0);
    setPulseBestStreak(0);
    setPulseFeedback('');
    setPulseNewBest(false);
    setHitPopup(null);
    setPulsePhase('playing');
    pulsePhaseRef.current = 'playing';
    if (isRestart) resetExitPreference();
    enterFullscreen();
    isFullscreenRef.current = true;
    trackGameStarted({ gameId: 'reaction-tap', mode: 'pulse', restart: Boolean(isRestart) });
    startPulseTickLoop();
  }, [cancelCountdown, enterFullscreen, resetExitPreference, startPulseTickLoop, stopPulseLoop]);

  const handleStartFullscreen = useCallback(() => {
    playClickSound();
    cancelCountdown();
    isCountingDownRef.current = false;
    clearReflexTimer();
    stopPulseLoop();
    setIsPaused(false);
    isPausedRef.current = false;
    setReflexEndedManually(false);
    setPulseEndedManually(false);
    setRoundTimes([]);
    roundTimesRef.current = [];
    setLastMs(0);
    setEliteReflexBadge('');
    setReflexSummary(null);
    setReflexNewBest(false);
    setReflexPhase('idle');
    reflexPhaseRef.current = 'idle';
    pulseRadiusRef.current = 1.0;
    pulseScoreRef.current = 0;
    pulseStreakRef.current = 0;
    pulseBestStreakRef.current = 0;
    setPulseRadius(1.0);
    setPulseScore(0);
    setPulseStreak(0);
    setPulseBestStreak(0);
    setPulseFeedback('');
    setPulseNewBest(false);
    setPulsePhase('idle');
    pulsePhaseRef.current = 'idle';
    enterFullscreen();
    isFullscreenRef.current = true;
  }, [cancelCountdown, clearReflexTimer, enterFullscreen, stopPulseLoop]);

  const handleBeginFromIntro = useCallback(() => {
    if (gameModeRef.current === 'reflex') {
      startReflexRun(false);
    } else {
      startPulseRun(false);
    }
  }, [startPulseRun, startReflexRun]);

  const handleReturnToModePicker = useCallback(() => {
    cancelCountdown();
    isCountingDownRef.current = false;
    clearReflexTimer();
    stopPulseLoop();
    if (hitPopupTimerRef.current) {
      clearTimeout(hitPopupTimerRef.current);
      hitPopupTimerRef.current = null;
    }
    setHitPopup(null);
    setIsPaused(false);
    isPausedRef.current = false;
    setReflexEndedManually(false);
    setPulseEndedManually(false);
    setRoundTimes([]);
    roundTimesRef.current = [];
    setLastMs(0);
    setEliteReflexBadge('');
    setReflexSummary(null);
    setReflexNewBest(false);
    setReflexPhase('idle');
    reflexPhaseRef.current = 'idle';
    reflexCompletionTrackedRef.current = false;
    pulseRadiusRef.current = 1.0;
    pulseScoreRef.current = 0;
    pulseStreakRef.current = 0;
    pulseBestStreakRef.current = 0;
    setPulseRadius(1.0);
    setPulseScore(0);
    setPulseStreak(0);
    setPulseBestStreak(0);
    setPulseFeedback('');
    setPulseNewBest(false);
    setPulsePhase('idle');
    pulsePhaseRef.current = 'idle';
    pulseCompletionTrackedRef.current = false;
    pulseXpAwardedRef.current = false;
  }, [cancelCountdown, clearReflexTimer, stopPulseLoop]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    handleReturnToModePicker();
    exitFullscreen();
    isFullscreenRef.current = false;
  }, [exitFullscreen, handleReturnToModePicker]);

  const handlePauseEndGame = useCallback(() => {
    if (gameModeRef.current === 'reflex') {
      const times = roundTimesRef.current;
      if (times.length === 0) {
        handleEndGame();
        return;
      }
      clearReflexTimer();
      setIsPaused(false);
      isPausedRef.current = false;
      setReflexEndedManually(true);
      const summary = summarizeReflexTimes(times);
      setReflexSummary(summary);
      setReflexPhase('summary');
      reflexPhaseRef.current = 'summary';

      let newBest = false;
      if (times.length >= REFLEX_ROUNDS) {
        const rec = recordGameResult({
          gameId: 'reaction-tap',
          score: summary.bestMs,
          label: `${summary.bestMs} ms`,
          xpEarned: 15,
          lowerIsBetter: true,
        });
        newBest = Boolean(rec?.isNewBest);
        setReflexNewBest(newBest);
        setBestReflexMs(rec?.profile?.bestScores?.['reaction-tap']?.score || summary.bestMs);
      }

      if (!reflexCompletionTrackedRef.current) {
        reflexCompletionTrackedRef.current = true;
        const durationSec = reflexStartedAtRef.current
          ? Math.max(1, Math.round((Date.now() - reflexStartedAtRef.current) / 1000))
          : 0;
        trackGameCompleted({
          gameId: 'reaction-tap',
          mode: 'reflex',
          score: summary.bestMs,
          durationSec,
          bestMs: summary.bestMs,
          won: times.length >= REFLEX_ROUNDS,
          isNewBest: newBest,
          extra: {
            avg_ms: summary.avgMs,
            rank: summary.rankLabel,
            rounds_completed: times.length,
            ended_manually: true,
          },
        });
      }
      return;
    }

    if (pulseScoreRef.current > 0) {
      setIsPaused(false);
      isPausedRef.current = false;
      finishPulseRun(
        pulseScoreRef.current,
        pulseBestStreakRef.current,
        'Session ended early',
        { manual: true }
      );
      return;
    }
    handleEndGame();
  }, [clearReflexTimer, finishPulseRun, handleEndGame]);

  const handleRevivePulseRun = useCallback(async () => {
    if (pulsePhaseRef.current !== 'gameover') return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'pulse_ring_revive',
      streak: pulseBestStreakRef.current,
    });
    if (!res?.granted) return;

    cancelCountdown();
    stopPulseLoop();
    pulseRadiusRef.current = 1.0;
    setPulseRadius(1.0);
    setPulseEndedManually(false);
    setPulseFeedback('Streak revived — get ready');
    setIsPaused(false);
    isPausedRef.current = false;
    setPulsePhase('playing');
    pulsePhaseRef.current = 'playing';
    enterFullscreen();
    isFullscreenRef.current = true;
    isCountingDownRef.current = true;
    startCountdown();
    trackUsageAction('pulse_ring_revived', {
      score: pulseScoreRef.current,
      streak: pulseStreakRef.current,
    });
  }, [cancelCountdown, enterFullscreen, rewarded, startCountdown, stopPulseLoop]);

  const handleExitFullscreen = useCallback(() => {
    cancelCountdown();
    isCountingDownRef.current = false;
    if (gameModeRef.current === 'reflex') {
      const rp = reflexPhaseRef.current;
      if (rp === 'summary' || rp === 'idle') {
        handleEndGame();
        return;
      }
      pausedReflexPhaseRef.current = rp;
      clearReflexTimer();
      setIsPaused(true);
      isPausedRef.current = true;
    } else {
      if (pulsePhaseRef.current === 'gameover' || pulsePhaseRef.current === 'idle') {
        handleEndGame();
        return;
      }
      if (pulsePhaseRef.current === 'playing') {
        stopPulseLoop();
        setIsPaused(true);
        isPausedRef.current = true;
      }
    }
    exitFullscreen();
    isFullscreenRef.current = false;
  }, [cancelCountdown, clearReflexTimer, exitFullscreen, handleEndGame, stopPulseLoop]);

  const handleResumeActiveMode = useCallback(() => {
    playClickSound();
    if (gameModeRef.current === 'reflex') {
      const rp = reflexPhaseRef.current;
      if (rp === 'idle' || rp === 'summary') {
        enterFullscreen();
        isFullscreenRef.current = true;
        return;
      }
      setIsPaused(false);
      isPausedRef.current = false;
      enterFullscreen();
      isFullscreenRef.current = true;
      if (rp === 'waiting' || rp === 'ready' || pausedReflexPhaseRef.current === 'waiting' || pausedReflexPhaseRef.current === 'ready') {
        scheduleWaitingRound();
      }
      return;
    }
    if (pulsePhaseRef.current === 'idle' || pulsePhaseRef.current === 'gameover') {
      enterFullscreen();
      isFullscreenRef.current = true;
      return;
    }
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    isFullscreenRef.current = true;
    isCountingDownRef.current = true;
    startCountdown();
  }, [enterFullscreen, scheduleWaitingRound, startCountdown]);

  const handlePulseTap = useCallback(() => {
    if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
    const phase = pulsePhaseRef.current;
    if (phase === 'idle') return;
    if (phase === 'gameover') {
      startPulseRun(true);
      return;
    }

    if (phase === 'playing') {
      if (mechanicsRef.current?.pendingPerks?.length) return;
      const elapsedSec = pulseStartedAtRef.current
        ? Math.max(0, (Date.now() - pulseStartedAtRef.current) / 1000)
        : 0;
      const band = getClosingPulseBand(elapsedSec, pulseStreakRef.current);
      const evalRes = evaluatePulseRing(pulseRadiusRef.current, band.targetMin, band.targetMax);
      if (evalRes.hit) {
        const nowTap = Date.now();
        const shortcutEval =
          mechanicsRef.current?.glintActive && lastPulseTapAtRef.current > 0
            ? evaluateDoubleTapShortcut(nowTap - lastPulseTapAtRef.current, true)
            : null;
        lastPulseTapAtRef.current = nowTap;

        const nextStreak = pulseStreakRef.current + 1;
        const nextBest = Math.max(pulseBestStreakRef.current, nextStreak);
        const comboBonus = Math.min(nextStreak - 1, 8) * 10;
        const spikeMult = mechanicsRef.current?.powerSpike?.active ? 2 : 1;
        const shortcutBonus = shortcutEval?.triggered ? Math.round(evalRes.points * 0.15) : 0;
        const awardedPoints = Math.round((evalRes.points + comboBonus) * spikeMult) + shortcutBonus;
        const nextScore = pulseScoreRef.current + awardedPoints;

        const mechRes = applyReactionHitMechanics(mechanicsRef.current, {
          grade: evalRes.grade,
          basePoints: evalRes.points,
          streak: nextStreak,
          elapsedSec,
          bestScore: Math.max(bestPulseScore, nextScore),
        });
        mechanicsRef.current = mechRes.mechanics;
        setMechanics(mechRes.mechanics);

        recordGhostSample(ghostRecorderRef.current, elapsedSec, nextScore);
        if (bestGhostRef.current) {
          setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSec, nextScore, { unit: ' pts' }));
        }

        if (mechRes.mechanics.combo?.count > 1) {
          playComboStepSound(mechRes.mechanics.combo.pitchStep);
        }
        if (evalRes.grade === 'perfect' && nextStreak >= 3) {
          playPerfectTimingSound();
        }

        pulseStreakRef.current = nextStreak;
        pulseBestStreakRef.current = nextBest;
        pulseScoreRef.current = nextScore;
        pulseRadiusRef.current = 1.0;

        setPulseStreak(nextStreak);
        setPulseBestStreak(nextBest);
        setPulseScore(nextScore);
        setPulseRadius(1.0);
        setPulseFeedback(
          evalRes.grade === 'perfect'
            ? `Perfect +${awardedPoints}`
            : `Good +${awardedPoints}`
        );

        hitCounterRef.current += 1;
        setHitPopup({
          id: hitCounterRef.current,
          grade: evalRes.grade,
          points: awardedPoints,
        });
        if (hitPopupTimerRef.current) clearTimeout(hitPopupTimerRef.current);
        hitPopupTimerRef.current = window.setTimeout(() => {
          setHitPopup(null);
          hitPopupTimerRef.current = null;
        }, 780);

        if (nextStreak > 0 && nextStreak % 5 === 0) {
          setBurstVariant('combo');
          setBurstTick((t) => t + 1);
        }

        playPulseHitSound(evalRes.grade, nextStreak);
      } else {
        finishPulseRun(pulseScoreRef.current, pulseBestStreakRef.current, 'Missed the target ring');
      }
    }
  }, [bestPulseScore, finishPulseRun, startPulseRun]);

  const handleBankPulsePot = useCallback(() => {
    const res = bankReactionPot(mechanicsRef.current);
    if (res.bankedDelta > 0) {
      playBankPotSound();
      mechanicsRef.current = res.mechanics;
      setMechanics(res.mechanics);
      const nextScore = pulseScoreRef.current + res.bankedDelta;
      pulseScoreRef.current = nextScore;
      setPulseScore(nextScore);
    }
  }, []);

  const handleSpendPulseEnergy = useCallback((mode) => {
    const res = spendReactionEnergy(mechanicsRef.current, mode);
    if (res.spent) {
      if (mode === 'overdrive') {
        playPowerSpikeSound();
      } else {
        playClickSound();
      }
      mechanicsRef.current = res.mechanics;
      setMechanics(res.mechanics);
    }
  }, []);

  const handleSelectPulsePerk = useCallback(
    (perk) => {
      playClickSound();
      const next = applyReactionPerk(mechanicsRef.current, perk);
      mechanicsRef.current = next;
      setMechanics(next);
      if (pulsePhaseRef.current === 'playing' && !isPausedRef.current) {
        startPulseTickLoop();
      }
    },
    [startPulseTickLoop]
  );

  const handleCycleStance = useCallback((stance) => {
    playClickSound();
    const next = { ...mechanicsRef.current, playerStance: stance };
    mechanicsRef.current = next;
    setMechanics(next);
  }, []);

  // Spacebar shortcut across both modes (active run & post-game restart, blocked on Intro Screen)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current || isCountingDownRef.current) return;
      if (e.code !== 'Space' && e.key !== ' ') return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.target === reflexPadRef.current || e.target === pulsePadRef.current) return;
      if ((tag === 'BUTTON' || tag === 'A') && !e.target?.disabled) return;

      if (gameModeRef.current === 'reflex') {
        if (reflexPhaseRef.current === 'idle') return;
        e.preventDefault();
        handleReflexAction();
      } else {
        if (pulsePhaseRef.current === 'idle') return;
        e.preventDefault();
        handlePulseTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePulseTap, handleReflexAction]);

  const switchGameMode = (nextMode) => {
    if (nextMode === gameMode) return;
    playClickSound();
    handleReturnToModePicker();
    resetExitPreference();
    setGameMode(nextMode);
    gameModeRef.current = nextMode;
    setLeaderboardMode(nextMode);
  };

  const runningAvg = roundTimes.length > 0 ? summarizeReflexTimes(roundTimes).avgMs : 0;
  const activeSvgRadius = Math.max(10, Math.round(pulseRadius * 100));
  const isPulseInZone = pulseRadius >= 0.42 && pulseRadius <= 0.58;
  const speedMarkerPct = reflexSummary
    ? Math.min(96, Math.max(6, Math.round(((reflexSummary.avgMs - 120) / 300) * 100)))
    : 50;
  const reflexShareMoment = reflexSummary
    ? buildReactionReflexShareMoment(reflexSummary, { isNewBest: reflexNewBest })
    : null;
  const pulseShareMoment = buildReactionPulseShareMoment({
    score: pulseScore,
    bestStreak: pulseBestStreak,
    isNewBest: pulseNewBest,
  });
  const playerName = auth?.user?.name || auth?.user?.displayName || '';

  const isIntroScreen = gameMode === 'reflex' ? reflexPhase === 'idle' : pulsePhase === 'idle';
  const isReflexActive = reflexPhase !== 'idle' && reflexPhase !== 'summary';
  const isPulseActive = pulsePhase === 'playing';
  const isActiveGameplay = gameMode === 'reflex' ? isReflexActive : isPulseActive;
  const canShowPauseButton =
    isFullscreen && !isPaused && (gameMode === 'reflex' ? isReflexActive : isPulseActive && !isCountingDown);
  const isEnded = gameMode === 'reflex' ? reflexPhase === 'summary' : pulsePhase === 'gameover';

  return (
    <AppShell
      routeKey="game-reaction-tap"
      contentGroup="gaming_hub_reaction_tap"
      gameId="reaction-tap"
      auth={auth}
      localSessionStats={{
        score: gameMode === 'reflex' ? bestReflexMs : Math.max(pulseScore, bestPulseScore),
        streak: gameMode === 'reflex' ? roundTimes.length : pulseStreak,
      }}
      showVaultRail={false}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <GamePageHeader
            gameId="reaction-tap"
            icon={Zap}
            iconClassName="bg-[#2D6A4F]/15 text-[#2D6A4F] dark:text-[#52B788]"
            title="Reaction Tap"
            description="Test crisp reflexes on Green Light or lock into the shrinking Pulse Ring rhythm."
          />

          <GamePlayArena
            gameId="reaction-tap"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={isPaused && isActiveGameplay}
            ended={isEnded}
            title={gameMode === 'reflex' ? 'Green Light Reflex' : 'Pulse Ring'}
            musicMood="chill"
            musicPlaying={isFullscreen && !isPaused && !isCountingDown && isActiveGameplay}
            controls={null}
            onStartFullscreen={handleStartFullscreen}
            onPause={canShowPauseButton ? handlePauseActiveMode : null}
            onResume={handleResumeActiveMode}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={
              isFullscreen
                ? 'w-full h-full bg-gradient-to-b from-[#091128] via-[#0E1838] to-[#060B1D]'
                : ''
            }
          >
            <div className={`relative w-full flex flex-col items-center justify-center ${isFullscreen ? 'h-full' : ''}`}>
              <CelebrationBurst trigger={burstTick} variant={burstVariant} />

              {/* Screen 2: Chromeless Gameplay HUD + Bottom-Right Circular Yellow Pause */}
              {isFullscreen && isActiveGameplay && (
                <>
                  <ArcadeGameplayHud
                    testId="reaction-playing-hud"
                    dimmed={isPaused || isCountingDown}
                    surface="dark"
                    leftMetric={
                      gameMode === 'reflex'
                        ? {
                            label: 'Best',
                            value: bestReflexMs > 0 ? `${bestReflexMs} ms` : '—',
                            testId: 'reflex-hud-best',
                          }
                        : {
                            label: 'Streak',
                            value: `${pulseStreak}x`,
                            testId: 'pulse-hud-streak',
                          }
                    }
                    centerMetric={
                      gameMode === 'reflex'
                        ? {
                            label: 'Round',
                            value: `${Math.min(REFLEX_ROUNDS, roundTimes.length)} / ${REFLEX_ROUNDS}`,
                            testId: 'reflex-hud-round',
                          }
                        : {
                            label: 'Score',
                            value: pulseScore,
                            testId: 'pulse-hud-score',
                          }
                    }
                  />
                  {gameMode === 'pulse' && (
                    <div className="pointer-events-none absolute inset-x-3 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.9rem))] z-10 flex flex-col items-center gap-1.5">
                      <MechanicsHudStrip
                        variant="dark"
                        combo={mechanics.combo}
                        pot={mechanics.pot}
                        onBankPot={handleBankPulsePot}
                        energy={mechanics.energy}
                        onSpendEnergy={handleSpendPulseEnergy}
                        ghostSplit={ghostSplit}
                        powerSpike={mechanics.powerSpike}
                        pacing={mechanics.pacing}
                      />
                      <div
                        data-testid="pulse-counter-bar"
                        className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#986BFF]/35 bg-[#10193B]/90 px-2 py-1 text-[10px]"
                      >
                        <span className="font-mono text-[#A8B3CE] px-1">
                          Target: {mechanics.targetCounter?.meta?.label || 'Swift'}
                        </span>
                        {Object.values(HARD_COUNTER_TYPES).map((typeKey) => {
                          const meta = HARD_COUNTER_META[typeKey];
                          const active = mechanics.playerStance === typeKey;
                          return (
                            <button
                              key={typeKey}
                              type="button"
                              data-testid={`pulse-stance-${typeKey}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCycleStance(typeKey);
                              }}
                              className={`rounded-full px-2 py-0.5 font-bold transition-colors ${
                                active
                                  ? 'bg-[#FFC943] text-[#182B49]'
                                  : 'bg-white/10 text-[#CBD5E1] hover:bg-white/20'
                              }`}
                            >
                              {meta.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              <PickOneOfThreeModal
                open={Boolean(isFullscreen && gameMode === 'pulse' && pulsePhase === 'playing' && mechanics.pendingPerks?.length)}
                options={mechanics.pendingPerks || []}
                ownedPerks={mechanics.ownedPerks || []}
                onSelect={handleSelectPulsePerk}
                title="Choose One Pulse Upgrade"
                subtitle="The other two vanish for this run"
                variant="dark"
              />

              {canShowPauseButton && (
                <ArcadePauseButton
                  testId="reaction-pause-btn"
                  onClick={handlePauseActiveMode}
                />
              )}

              {gameMode === 'reflex' ? (
                <>
                  {/* Mode A: True 100dvw x 100dvh 1-Tap Reflex Pad */}
                  {reflexPhase !== 'summary' && (
                    <button
                      ref={reflexPadRef}
                      type="button"
                      data-testid="reflex-pad"
                      data-phase={reflexPhase}
                      onClick={handleReflexAction}
                      className={`sb-play-surface touch-none overscroll-none w-full p-6 flex flex-col items-center justify-center gap-3 text-center transition-all select-none ${
                        isFullscreen
                          ? 'flex-1 min-h-0 w-full h-full rounded-none border-0'
                          : 'min-h-[240px] sm:min-h-[280px] rounded-2xl border-2'
                      } ${
                        reflexPhase === 'ready'
                          ? 'sb-tile-pop border-[#6EE7B7] bg-gradient-to-b from-[#10B981] via-[#059669] to-[#047857] text-white shadow-[0_0_64px_rgba(16,185,129,0.5)]'
                          : reflexPhase === 'waiting'
                            ? 'sb-pad-pulse border-amber-500/60 bg-gradient-to-b from-[#3B121E] via-[#280D18] to-[#170710] text-[#FFF1F2] shadow-[inset_0_0_80px_rgba(245,158,11,0.2)]'
                            : reflexPhase === 'false_start'
                              ? 'ct-loss-shake border-rose-500/75 bg-gradient-to-b from-[#3F111C] to-[#220911] text-rose-200'
                              : reflexPhase === 'round_result'
                                ? 'border-[#34D399]/45 bg-gradient-to-b from-[#112A3E] via-[#0C1E30] to-[#071322] text-[#F7F9FF]'
                                : 'border-[#986BFF]/40 bg-gradient-to-b from-[#131F46] via-[#0D1736] to-[#080F27] text-[#F7F9FF]'
                      }`}
                    >
                      {reflexPhase === 'idle' && (
                        <>
                          <GameIdentityMark gameId="reaction-tap" variant="mark" size={44} />
                          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                            Green Light Reflex
                          </span>
                        </>
                      )}
                      {reflexPhase === 'waiting' && (
                        <>
                          <span className="inline-flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400/55 bg-amber-500/15 text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.3)]">
                            <Timer className="h-8 w-8" aria-hidden="true" />
                          </span>
                          <span className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                            Wait for green…
                          </span>
                          <span className="text-xs font-medium text-amber-200/80">
                            Hold steady — do not tap early
                          </span>
                        </>
                      )}
                      {reflexPhase === 'ready' && (
                        <>
                          <span className="inline-flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/75 bg-white/20 shadow-[0_0_32px_rgba(255,255,255,0.45)]">
                            <Zap className="h-10 w-10 fill-current" aria-hidden="true" />
                          </span>
                          <span className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)]">
                            Tap now
                          </span>
                          <span className="text-xs font-semibold text-white/90">Click or hit Space</span>
                        </>
                      )}
                      {reflexPhase === 'false_start' && (
                        <>
                          <span className="rounded-full border border-rose-400/50 bg-rose-500/20 px-3 py-1 font-mono text-[11px] font-bold text-rose-200">
                            False Start
                          </span>
                          <span className="font-display text-2xl sm:text-3xl font-bold text-white">
                            Too early
                          </span>
                          <span className="max-w-xs text-xs font-medium text-rose-200/85">
                            Wait for emerald green before tapping. Tap or Space to retry this round.
                          </span>
                        </>
                      )}
                      {reflexPhase === 'round_result' && (
                        <>
                          <div className="flex items-center gap-1.5">
                            {Array.from({ length: REFLEX_ROUNDS }, (_, idx) => {
                              const done = idx < roundTimes.length;
                              return (
                                <span
                                  key={idx}
                                  className={`h-2 w-6 rounded-full ${
                                    done ? 'bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.65)]' : 'bg-white/20'
                                  }`}
                                />
                              );
                            })}
                          </div>
                          <span className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums text-[#34D399] drop-shadow-[0_0_18px_rgba(52,211,153,0.35)]">
                            {lastMs} ms
                          </span>
                          {eliteReflexBadge && (
                            <span
                              data-testid="reflex-elite-badge"
                              className="rounded-full border border-[#FFC943]/60 bg-[#FFC943]/20 px-3 py-0.5 font-mono text-xs font-bold text-[#FFE066]"
                            >
                              {eliteReflexBadge}
                            </span>
                          )}
                          <span className="rounded-full border border-white/15 bg-[#081222]/75 px-3.5 py-1 text-xs font-semibold text-[#D6E0FA]">
                            Running avg: {runningAvg} ms · Tap or Space for Round {roundTimes.length + 1} / {REFLEX_ROUNDS}
                          </span>
                        </>
                      )}
                    </button>
                  )}

                  {/* Screen 4: 5-Round / Partial Reflex Summary Card */}
                  {isFullscreen && reflexPhase === 'summary' && reflexSummary && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/75 px-3.5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm">
                      <PostGameResultCard
                        testId="reflex-summary"
                        role="status"
                        variant="dark"
                        gameId="reaction-tap"
                        gameTitle="Green Light Reflex"
                        headline={reflexEndedManually ? 'Session Complete' : '5-Round Reflex Complete'}
                        scoreLabel="Median Reflex"
                        score={reflexSummary.avgMs}
                        scoreUnit="ms"
                        personalBest={bestReflexMs > 0 ? bestReflexMs : null}
                        lowerIsBetter={true}
                        isNewBest={reflexNewBest}
                        newBestTestId="reflex-new-best"
                        newBestLabel="New best"
                        xpEarned={reflexEndedManually && roundTimes.length < REFLEX_ROUNDS ? 0 : 15}
                        playAgainTestId="reflex-restart-btn"
                        playAgainLabel="Play Again"
                        onPlayAgain={restartReflex}
                        onExitFullscreen={handleEndGame}
                        extraActions={
                          reflexShareMoment ? (
                            <ShareScoreButton
                              gameId="reaction-tap"
                              score={reflexSummary.bestMs}
                              unit="ms"
                              isNewBest={reflexNewBest}
                              headline={reflexShareMoment.headline}
                              highlight={reflexShareMoment.highlight}
                              stats={reflexShareMoment.stats}
                              playerName={playerName}
                              testId="reflex-share-btn"
                              label="Share time"
                            />
                          ) : null
                        }
                      >
                        <div className="space-y-2.5 text-left">
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3 py-2">
                            <span
                              data-testid="reflex-rank-badge"
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/50 bg-[#065F46] px-3 py-1 text-xs font-bold text-[#A7F3D0]"
                            >
                              <Award className="h-3.5 w-3.5 text-[#FFC943]" aria-hidden="true" />
                              <span>{reflexSummary.rankLabel}</span>
                            </span>
                            <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                              <div>
                                <span className="text-[#A8B3CE]">Best </span>
                                <span data-testid="reflex-best-ms" className="font-bold text-[#34D399]">
                                  {reflexSummary.bestMs} ms
                                </span>
                              </div>
                              <div>
                                <span className="text-[#A8B3CE]">Avg </span>
                                <span data-testid="reflex-avg-ms" className="font-bold text-[#F7F9FF]">
                                  {reflexSummary.avgMs} ms
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Reaction-speed comparison bar */}
                          <div
                            data-testid="reflex-speed-bar"
                            className="rounded-xl border border-[#986BFF]/30 bg-[#111B3D]/90 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono text-[#A8B3CE]">
                              <span className="font-bold text-[#34D399]">&lt;200ms Lightning</span>
                              <span>250ms Avg</span>
                              <span>320ms+ Chill</span>
                            </div>
                            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#090F26] flex">
                              <span className="h-full w-1/3 bg-[#34D399]/55" aria-hidden="true" />
                              <span className="h-full w-1/3 bg-[#FFC943]/55" aria-hidden="true" />
                              <span className="h-full w-1/3 bg-[#FF4D5E]/50" aria-hidden="true" />
                              <span
                                aria-hidden="true"
                                style={{ left: `${speedMarkerPct}%` }}
                                className="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#080F27] bg-white shadow-[0_0_8px_#FFFFFF]"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {roundTimes.map((ms, idx) => (
                              <span
                                key={idx}
                                className="rounded-lg border border-[#986BFF]/30 bg-[#0E1636] px-2 py-1 font-mono text-[11px] font-semibold text-[#D6E0FA] tabular-nums"
                              >
                                R{idx + 1}: {ms} ms
                              </span>
                            ))}
                          </div>
                        </div>
                      </PostGameResultCard>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Mode B: True 100dvw x 100dvh Pulse Ring Stage */}
                  <button
                    ref={pulsePadRef}
                    type="button"
                    data-testid="pulse-tap-pad"
                    data-phase={pulsePhase}
                    onClick={handlePulseTap}
                    className={`sb-play-surface touch-none overscroll-none relative w-full bg-gradient-to-b from-[#111C3E] via-[#0C1530] to-[#070D20] text-[#F7F9FF] p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors select-none ${
                      isFullscreen
                        ? 'flex-1 min-h-0 w-full h-full rounded-none border-0'
                        : 'rounded-2xl border-2 border-[#986BFF]/35'
                    }`}
                  >
                    <div className="relative flex items-center justify-center">
                      {hitPopup && (
                        <span
                          key={hitPopup.id}
                          data-testid="pulse-float-delta"
                          className={`sb-float-delta pointer-events-none absolute -top-1 z-20 rounded-full px-3 py-0.5 font-mono text-xs font-extrabold shadow-md ${
                            hitPopup.grade === 'perfect'
                              ? 'border border-[#FFF099] bg-[#FFC928] text-[#182B49]'
                              : 'border border-[#A5F3FC] bg-[#00E5FF] text-[#081226]'
                          }`}
                        >
                          +{hitPopup.points}
                        </span>
                      )}

                      <svg
                        data-testid="pulse-ring-svg"
                        viewBox="0 0 220 220"
                        className={isFullscreen ? 'w-[min(84vw,50dvh)] h-[min(84vw,50dvh)] sm:h-72 sm:w-72' : 'h-52 w-52 sm:h-56 sm:w-56'}
                        aria-hidden="true"
                      >
                        <defs>
                          <radialGradient id="pulse-zone-halo" cx="50%" cy="50%" r="50%">
                            <stop offset="55%" stopColor="#00E5FF" stopOpacity="0" />
                            <stop offset="100%" stopColor="#00E5FF" stopOpacity="0.16" />
                          </radialGradient>
                        </defs>
                        <circle cx="110" cy="110" r="100" fill="url(#pulse-zone-halo)" />
                        <circle
                          cx="110"
                          cy="110"
                          r="100"
                          fill="none"
                          stroke="#986BFF"
                          strokeOpacity="0.3"
                          strokeWidth="2"
                        />
                        <circle
                          cx="110"
                          cy="110"
                          r="50"
                          fill="none"
                          stroke={isPulseInZone && pulsePhase === 'playing' ? '#FFC928' : '#00E5FF'}
                          strokeOpacity={isPulseInZone && pulsePhase === 'playing' ? '0.35' : '0.2'}
                          strokeWidth="16"
                        />
                        <circle
                          cx="110"
                          cy="110"
                          r="50"
                          fill="none"
                          stroke={isPulseInZone && pulsePhase === 'playing' ? '#FFE066' : '#00E5FF'}
                          strokeOpacity="0.8"
                          strokeDasharray="5 4"
                          strokeWidth="1.8"
                        />
                        {hitPopup && (
                          <circle
                            key={`shock-${hitPopup.id}`}
                            cx="110"
                            cy="110"
                            r="50"
                            fill="none"
                            stroke={hitPopup.grade === 'perfect' ? '#FFC928' : '#00E5FF'}
                            strokeWidth="4.5"
                            className="sb-ripple-ring"
                            data-testid="pulse-shockwave-ring"
                          />
                        )}
                        <circle
                          cx="110"
                          cy="110"
                          r={activeSvgRadius}
                          fill="none"
                          stroke={
                            pulsePhase === 'gameover'
                              ? '#FF4D5E'
                              : isPulseInZone
                                ? '#FFC928'
                                : '#00E5FF'
                          }
                          strokeWidth="5.5"
                        />
                      </svg>

                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        {pulsePhase === 'idle' && (
                          <span className="font-display text-sm font-bold text-[#F7F9FF]">Pulse Ring</span>
                        )}
                        {pulsePhase === 'playing' && (
                          <span
                            className={`font-mono text-xs font-extrabold tracking-wide ${
                              isPulseInZone ? 'text-[#FFE066]' : 'text-[#7AF7FF]'
                            }`}
                          >
                            {isPulseInZone ? 'STRIKE' : 'SYNC'}
                          </span>
                        )}
                        {pulsePhase === 'gameover' && (
                          <span className="font-display text-xl font-extrabold text-[#FF6B7A]">
                            {pulseScore} pts
                          </span>
                        )}
                      </div>
                    </div>

                    {pulseFeedback && pulsePhase !== 'gameover' && (
                      <div
                        data-testid="pulse-feedback"
                        role="status"
                        className="rounded-full border border-[#34D399]/45 bg-[#34D399]/15 px-3 py-0.5 font-mono text-xs font-bold text-[#6EE7B7]"
                      >
                        {pulseFeedback}
                      </div>
                    )}

                    {pulsePhase === 'playing' && (
                      <div className="text-xs text-[#A8B3CE]">
                        Tempo scales with your streak ({pulseBestStreak}x best)
                      </div>
                    )}
                  </button>

                  {isFullscreen && isCountingDown && pulsePhase === 'playing' && (
                    <GameCountdownOverlay
                      step={countdownStep}
                      progressFraction={countdownProgress}
                      testId="pulse-countdown-overlay"
                      valueTestId="pulse-countdown-value"
                    />
                  )}

                  {/* Screen 4: Pulse Ring Result Card */}
                  {isFullscreen && pulsePhase === 'gameover' && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/80 px-3.5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm">
                      <PostGameResultCard
                        testId="pulse-ring-gameover-card"
                        role="status"
                        variant="dark"
                        gameId="reaction-tap"
                        gameTitle="Pulse Ring"
                        headline={pulseEndedManually ? 'Session Complete' : 'Pulse Ring Complete'}
                        subheadline={
                          <span data-testid="pulse-feedback">
                            {pulseFeedback || 'Missed the target ring'}
                          </span>
                        }
                        score={pulseScore}
                        scoreUnit="pts"
                        personalBest={Math.max(bestPulseScore, pulseScore)}
                        targetGoal={Math.max(200, bestPulseScore)}
                        isNewBest={pulseNewBest}
                        xpEarned={pulseScore > 0 ? 15 : 5}
                        highlights={[
                          { label: 'Best Streak', value: `${pulseBestStreak}x` },
                          { label: 'Mode', value: 'Pulse Ring' },
                        ]}
                        onRevive={pulseEndedManually ? null : handleRevivePulseRun}
                        reviveTestId="pulse-ring-revive-btn"
                        reviveLabel="Revive Streak"
                        playAgainTestId="pulse-restart-btn"
                        playAgainLabel="Play Again"
                        onPlayAgain={() => startPulseRun(true)}
                        onExitFullscreen={handleEndGame}
                        extraActions={
                          <ShareScoreButton
                            gameId="reaction-tap"
                            score={pulseScore}
                            unit="points"
                            isNewBest={pulseNewBest}
                            headline={pulseShareMoment.headline}
                            highlight={pulseShareMoment.highlight}
                            stats={pulseShareMoment.stats}
                            playerName={playerName}
                            testId="pulse-share-btn"
                            label="Share score"
                          />
                        }
                      />
                    </div>
                  )}
                </>
              )}

              {/* Screen 1: Full-Screen Start / Mode Selection Overlay */}
              {isFullscreen && isIntroScreen && (
                <GameIntroOverlay
                  gameId="reaction-tap"
                  testId="reaction-intro-overlay"
                  startTestId="reaction-start-btn"
                  startLabel={gameMode === 'reflex' ? 'Start 5-Round Reflex' : 'Start Pulse Ring'}
                  objective={
                    gameMode === 'reflex'
                      ? 'Tap the instant the screen flashes electric emerald across 5 rounds.'
                      : 'Tap right when the shrinking cyan ring enters the golden target band.'
                  }
                  controlsHint="Tap anywhere on screen (or press Space on desktop)"
                  surface="dark"
                  onBack={handleEndGame}
                  onStart={handleBeginFromIntro}
                  modeSelector={
                    <div
                      role="tablist"
                      aria-label="Reaction Tap modes"
                      className="mx-auto grid w-full max-w-[348px] grid-cols-2 gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#0D1638]/90 p-1 shadow-sm"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={gameMode === 'reflex'}
                        data-testid="mode-tab-reflex"
                        onClick={() => switchGameMode('reflex')}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                          gameMode === 'reflex'
                            ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                            : 'text-[#C8D0EA] hover:text-white'
                        }`}
                      >
                        <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Green Light Reflex</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={gameMode === 'pulse'}
                        data-testid="mode-tab-pulse"
                        onClick={() => switchGameMode('pulse')}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                          gameMode === 'pulse'
                            ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                            : 'text-[#C8D0EA] hover:text-white'
                        }`}
                      >
                        <CircleDot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Pulse Ring</span>
                      </button>
                    </div>
                  }
                />
              )}

              {/* Screen 3: Unified In-Fullscreen Pause Overlay across BOTH Reflex & Pulse Ring */}
              {isFullscreen && isPaused && isActiveGameplay && (
                <GamePauseOverlay
                  gameId="reaction-tap"
                  testId={gameMode === 'reflex' ? 'reflex-paused-overlay' : 'pulse-paused-overlay'}
                  resumeTestId={gameMode === 'reflex' ? 'reflex-resume-btn' : 'pulse-resume-btn'}
                  restartTestId="reaction-pause-restart-btn"
                  changeModeTestId="reaction-pause-mode-btn"
                  endGameTestId="reaction-pause-end-btn"
                  surface="dark"
                  onResume={handleResumeActiveMode}
                  onRestart={gameMode === 'reflex' ? restartReflex : () => startPulseRun(true)}
                  onChangeMode={handleReturnToModePicker}
                  onEndGame={handlePauseEndGame}
                />
              )}
            </div>
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div
            data-testid="reaction-leaderboard-tabs"
            role="tablist"
            aria-label="Reaction Tap leaderboard modes"
            className="gh-card grid grid-cols-2 gap-1.5 p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={leaderboardMode === 'reflex'}
              data-testid="reaction-lb-tab-reflex"
              onClick={() => {
                playClickSound();
                setLeaderboardMode('reflex');
              }}
              className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                leaderboardMode === 'reflex'
                  ? 'bg-[var(--gh-pill-active-bg)] text-[var(--gh-pill-active-ink)] shadow-sm'
                  : 'text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink'
              }`}
            >
              Green Light Reflex
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leaderboardMode === 'pulse'}
              data-testid="reaction-lb-tab-pulse"
              onClick={() => {
                playClickSound();
                setLeaderboardMode('pulse');
              }}
              className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                leaderboardMode === 'pulse'
                  ? 'bg-[var(--gh-pill-active-bg)] text-[var(--gh-pill-active-ink)] shadow-sm'
                  : 'text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink'
              }`}
            >
              Pulse Ring
            </button>
          </div>

          <GameLeaderboard
            gameId={leaderboardMode === 'pulse' ? 'reaction-tap-pulse' : 'reaction-tap'}
            gameName={leaderboardMode === 'pulse' ? 'Pulse Ring' : 'Reaction Tap'}
            auth={auth}
            localBest={leaderboardMode === 'pulse' ? bestPulseScore : bestReflexMs}
          />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="reaction"
            goal="Wait for the cue and tap as fast as you can across 5 rounds to get your median reaction time, or time taps inside the shrinking Pulse Ring."
            controls={[
              { label: 'Click or tap', value: 'Hit the stage pad when green or inside the target band' },
              { label: 'Keyboard', value: 'Press Space to start, tap, or advance between rounds' },
              { label: 'Mode tabs', value: 'Switch between Green Light Reflex and Pulse Ring inside the game' },
            ]}
            tips={[
              'Tapping while the Reflex pad is slate triggers a false start and retries the round.',
              'In Pulse Ring, hitting near the dashed center line scores 100 base points plus streak bonus.',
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
