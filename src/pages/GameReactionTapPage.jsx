import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Play, RotateCcw, Timer, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  REFLEX_ROUNDS,
  evaluatePulseRing,
  getPulseRingSpeed,
  getRandomDelayMs,
  summarizeReflexTimes,
} from '../services/games/reactionTapEngine.js';
import { playClickSound, playLossSound, playPulseHitSound, playWinSound } from '../services/sound.js';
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
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);
  const [gameMode, setGameMode] = useState(initialMode === 'pulse' ? 'pulse' : 'reflex');
  const [leaderboardMode, setLeaderboardMode] = useState(initialMode === 'pulse' ? 'pulse' : 'reflex');
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;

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

  const reflexTimerRef = useRef(null);
  const goAtRef = useRef(0);
  const reflexStartedAtRef = useRef(0);
  const reflexPhaseRef = useRef(reflexPhase);
  reflexPhaseRef.current = reflexPhase;
  const roundTimesRef = useRef(roundTimes);
  roundTimesRef.current = roundTimes;
  const reflexPadRef = useRef(null);

  // Mode B: Pulse Ring state
  const [pulsePhase, setPulsePhase] = useState('idle'); // 'idle' | 'playing' | 'gameover'
  const [pulseScore, setPulseScore] = useState(0);
  const [pulseStreak, setPulseStreak] = useState(0);
  const [pulseBestStreak, setPulseBestStreak] = useState(0);
  const [pulseRadius, setPulseRadius] = useState(1.0);
  const [pulseFeedback, setPulseFeedback] = useState('');
  const [pulseNewBest, setPulseNewBest] = useState(false);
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
    setRoundTimes([]);
    roundTimesRef.current = [];
    setLastMs(0);
    setReflexSummary(null);
    setReflexNewBest(false);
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
      startReflexRun(false);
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
      const nextTimes = [...roundTimesRef.current, elapsed];
      roundTimesRef.current = nextTimes;
      setRoundTimes(nextTimes);
      setLastMs(elapsed);

      if (nextTimes.length >= REFLEX_ROUNDS) {
        const summary = summarizeReflexTimes(nextTimes);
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
  }, [clearReflexTimer, requestAutoFullscreen, restartReflex, scheduleWaitingRound]);

  // --- Mode B: Pulse Ring Handlers ---
  const finishPulseRun = useCallback((finalScoreVal, finalBestStreakVal, reasonText = 'Missed the ring') => {
    stopPulseLoop();
    playPulseHitSound('miss', 0);
    playLossSound();
    setPulsePhase('gameover');
    pulsePhaseRef.current = 'gameover';
    setPulseFeedback(reasonText);

    const rec = recordGameResult({
      gameId: 'reaction-tap-pulse',
      score: finalScoreVal,
      label: `${finalScoreVal} pts`,
      xpEarned: finalScoreVal > 0 ? 12 : 5,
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

    unlockActionAds({ trigger: 'reaction_tap_over' });
    requestInterRunBreak();
    trackGameCompleted({
      gameId: 'reaction-tap',
      mode: 'pulse',
      score: finalScoreVal,
      durationSec,
      won: finalScoreVal > 0,
      isNewBest: newBest,
      extra: {
        max_streak: finalBestStreakVal,
      },
    });
  }, [stopPulseLoop]);

  const startPulseTickLoop = useCallback(() => {
    stopPulseLoop();
    pulseLastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const tick = (ts) => {
      if (pulsePhaseRef.current !== 'playing' || isPausedRef.current || !isFullscreenRef.current) {
        return;
      }
      const now = typeof ts === 'number' ? ts : Date.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - pulseLastTsRef.current) / 1000));
      pulseLastTsRef.current = now;

      const speed = getPulseRingSpeed(pulseStreakRef.current);
      const nextRadius = pulseRadiusRef.current - speed * dt;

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

  const startPulseRun = useCallback((isRestart = false) => {
    stopPulseLoop();
    if (hitPopupTimerRef.current) {
      clearTimeout(hitPopupTimerRef.current);
      hitPopupTimerRef.current = null;
    }
    playClickSound();
    setIsPaused(false);
    isPausedRef.current = false;
    pulseRadiusRef.current = 1.0;
    pulseScoreRef.current = 0;
    pulseStreakRef.current = 0;
    pulseBestStreakRef.current = 0;
    pulseStartedAtRef.current = Date.now();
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
  }, [enterFullscreen, resetExitPreference, startPulseTickLoop, stopPulseLoop]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    clearReflexTimer();
    stopPulseLoop();
    if (hitPopupTimerRef.current) {
      clearTimeout(hitPopupTimerRef.current);
      hitPopupTimerRef.current = null;
    }
    setIsPaused(false);
    isPausedRef.current = false;
    setHitPopup(null);
    if (gameMode === 'reflex') {
      setRoundTimes([]);
      roundTimesRef.current = [];
      setLastMs(0);
      setReflexSummary(null);
      setReflexNewBest(false);
      setReflexPhase('idle');
      reflexPhaseRef.current = 'idle';
    } else {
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
    }
    exitFullscreen();
  }, [clearReflexTimer, exitFullscreen, gameMode, stopPulseLoop]);

  const handleExitFullscreen = useCallback(() => {
    if (gameMode === 'reflex') {
      const rp = reflexPhaseRef.current;
      if (rp === 'summary') {
        handleEndGame();
        return;
      }
      if (rp !== 'idle') {
        clearReflexTimer();
        setIsPaused(true);
        isPausedRef.current = true;
      }
    } else {
      if (pulsePhaseRef.current === 'gameover') {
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
  }, [clearReflexTimer, exitFullscreen, gameMode, handleEndGame, stopPulseLoop]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    if (gameMode === 'reflex') {
      const rp = reflexPhaseRef.current;
      if (rp === 'idle' || rp === 'summary') {
        startReflexRun(rp === 'summary');
        return;
      }
      setIsPaused(false);
      isPausedRef.current = false;
      enterFullscreen();
      isFullscreenRef.current = true;
      if (rp === 'waiting') {
        scheduleWaitingRound();
      }
      return;
    }
    if (pulsePhaseRef.current === 'idle' || pulsePhaseRef.current === 'gameover') {
      startPulseRun(pulsePhaseRef.current === 'gameover');
      return;
    }
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    isFullscreenRef.current = true;
    startPulseTickLoop();
  }, [enterFullscreen, gameMode, scheduleWaitingRound, startPulseRun, startPulseTickLoop, startReflexRun]);

  const handlePulseTap = useCallback(() => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    const phase = pulsePhaseRef.current;
    if (phase === 'idle' || phase === 'gameover') {
      startPulseRun(phase === 'gameover');
      return;
    }

    if (phase === 'playing') {
      const evalRes = evaluatePulseRing(pulseRadiusRef.current, 0.42, 0.58);
      if (evalRes.hit) {
        const nextStreak = pulseStreakRef.current + 1;
        const nextBest = Math.max(pulseBestStreakRef.current, nextStreak);
        const comboBonus = Math.min(nextStreak - 1, 8) * 10;
        const awardedPoints = evalRes.points + comboBonus;
        const nextScore = pulseScoreRef.current + awardedPoints;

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
  }, [finishPulseRun, startPulseRun]);

  // Spacebar shortcut across both modes
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
      if (e.code !== 'Space' && e.key !== ' ') return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      // Avoid double trigger if the pad button itself is focused and fires click
      if (e.target === reflexPadRef.current || e.target === pulsePadRef.current) return;
      if ((tag === 'BUTTON' || tag === 'A') && !e.target?.disabled) return;

      e.preventDefault();
      if (gameMode === 'reflex') {
        handleReflexAction();
      } else {
        handlePulseTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameMode, handlePulseTap, handleReflexAction]);

  const switchGameMode = (nextMode) => {
    if (nextMode === gameMode) return;
    playClickSound();
    clearReflexTimer();
    stopPulseLoop();
    if (hitPopupTimerRef.current) {
      clearTimeout(hitPopupTimerRef.current);
      hitPopupTimerRef.current = null;
    }
    setHitPopup(null);
    setIsPaused(false);
    setReflexPhase('idle');
    setPulsePhase('idle');
    resetExitPreference();
    setGameMode(nextMode);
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

          {gameMode === 'reflex' ? (
            <div className="space-y-4">
              <GamePlayArena
                gameId="reaction-tap"
                active={isFullscreen}
                requireFullscreen={true}
                paused={isPaused && reflexPhase !== 'idle' && reflexPhase !== 'summary'}
                ended={reflexPhase === 'summary'}
                title="Green Light Reflex"
                musicMood="chill"
                musicPlaying={isFullscreen && !isPaused && reflexPhase !== 'summary'}
                metrics={[
                  { label: 'Round', value: `${Math.min(REFLEX_ROUNDS, roundTimes.length)} / ${REFLEX_ROUNDS}` },
                  { label: 'Best', value: bestReflexMs > 0 ? `${bestReflexMs} ms` : '—', accent: true },
                ]}
                headerActions={
                  isFullscreen ? (
                    <div
                      className="inline-flex items-center gap-0.5 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none p-0.5"
                      role="tablist"
                      aria-label="Reaction Tap modes"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={gameMode === 'reflex'}
                        data-testid="mode-tab-reflex"
                        onClick={() => switchGameMode('reflex')}
                        className="h-7 rounded-full md:rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg"
                      >
                        Reflex
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={gameMode === 'pulse'}
                        data-testid="mode-tab-pulse"
                        onClick={() => switchGameMode('pulse')}
                        className="h-7 rounded-full md:rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
                      >
                        Pulse
                      </button>
                    </div>
                  ) : null
                }
                controls={null}
                onStartFullscreen={handleResumeFullscreen}
                onResume={handleResumeFullscreen}
                onEndGame={handleEndGame}
                onExit={handleExitFullscreen}
                isAuthenticated={auth?.isAuthenticated}
                onSignIn={auth?.signIn}
                stageClassName={isFullscreen ? 'w-full h-full' : ''}
              >
                <div className={`relative w-full flex flex-col items-center justify-center ${isFullscreen ? 'h-full' : ''}`}>
                  <CelebrationBurst trigger={burstTick} variant={burstVariant} />

                  {/* 1-Tap Reflex Pad */}
                  {reflexPhase !== 'summary' && (
                    <button
                      ref={reflexPadRef}
                      type="button"
                      data-testid="reflex-pad"
                      data-phase={reflexPhase}
                      onClick={handleReflexAction}
                      className={`sb-play-surface touch-none overscroll-none w-full p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors select-none ${
                        isFullscreen
                          ? 'flex-1 min-h-0 h-full rounded-none border-0 md:rounded-2xl md:border-2 md:max-w-[960px]'
                          : 'min-h-[240px] sm:min-h-[280px] rounded-2xl border-2'
                      } ${
                        reflexPhase === 'ready'
                          ? 'sb-tile-pop border-emerald-600 bg-emerald-600 text-white'
                          : reflexPhase === 'waiting'
                            ? 'sb-pad-pulse border-slate-600 bg-slate-700 text-white'
                            : reflexPhase === 'false_start'
                              ? 'ct-loss-shake border-pigment-red bg-pigment-red/15 text-pigment-red'
                              : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                      }`}
                    >
                      {reflexPhase === 'idle' && (
                        <>
                          <Play className="h-9 w-9 text-[#2D6A4F] dark:text-[#52B788]" aria-hidden="true" />
                          <span className="font-display text-xl font-medium">Tap or press Space to start</span>
                          <span className="text-xs opacity-75">
                            5 rounds · Tap as soon as the slate pad turns emerald green
                          </span>
                        </>
                      )}
                      {reflexPhase === 'waiting' && (
                        <>
                          <Timer className="h-9 w-9 opacity-85" aria-hidden="true" />
                          <span className="font-display text-2xl font-medium">Wait for green…</span>
                          <span className="text-xs opacity-80">Hold steady — do not tap early</span>
                        </>
                      )}
                      {reflexPhase === 'ready' && (
                        <>
                          <Zap className="h-11 w-11" aria-hidden="true" />
                          <span className="font-display text-3xl font-medium tracking-tight">Tap now</span>
                          <span className="text-xs opacity-90">Click or hit Space</span>
                        </>
                      )}
                      {reflexPhase === 'false_start' && (
                        <>
                          <span className="font-display text-2xl font-medium">Too early</span>
                          <span className="text-xs font-medium">
                            Wait for emerald green before tapping. Tap or Space to retry this round.
                          </span>
                        </>
                      )}
                      {reflexPhase === 'round_result' && (
                        <>
                          <span className="font-mono text-4xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                            {lastMs} ms
                          </span>
                          <span className="text-xs font-semibold">
                            Running avg: {runningAvg} ms · Tap or Space for Round {roundTimes.length + 1} / {REFLEX_ROUNDS}
                          </span>
                        </>
                      )}
                    </button>
                  )}

                  {/* 5-Round Summary Card */}
                  {reflexPhase === 'summary' && reflexSummary && (
                    <div
                      data-testid="reflex-summary"
                      role="status"
                      className="sb-tile-pop w-full max-w-[680px] rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              data-testid="reflex-rank-badge"
                              className="inline-flex items-center gap-1 rounded-full bg-[#2D6A4F] px-3 py-1 text-xs font-medium text-white"
                            >
                              <Award className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{reflexSummary.rankLabel}</span>
                            </span>
                            {reflexNewBest && (
                              <span
                                data-testid="reflex-new-best"
                                className="rounded-full bg-amber-500 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white"
                              >
                                New best
                              </span>
                            )}
                          </div>
                          <h2 className="mt-2 font-display text-xl font-medium">5-Round Reflex Complete</h2>
                        </div>

                        <div className="flex items-center gap-4 font-mono tabular-nums">
                          <div>
                            <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Best</div>
                            <div data-testid="reflex-best-ms" className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                              {reflexSummary.bestMs} ms
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Average</div>
                            <div data-testid="reflex-avg-ms" className="text-lg font-semibold">
                              {reflexSummary.avgMs} ms
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Reaction-speed comparison bar */}
                      <div
                        data-testid="reflex-speed-bar"
                        className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-paper-muted dark:text-graphite-muted">
                          <span className="font-semibold text-[#2D6A4F] dark:text-[#52B788]">&lt;200ms Lightning</span>
                          <span>250ms Avg</span>
                          <span>320ms+ Chill</span>
                        </div>
                        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-paper-border/70 dark:bg-graphite-border/70 flex">
                          <span className="h-full w-1/3 bg-[#2D6A4F]/45" aria-hidden="true" />
                          <span className="h-full w-1/3 bg-[#E09F3E]/45" aria-hidden="true" />
                          <span className="h-full w-1/3 bg-[#E5484D]/40" aria-hidden="true" />
                          <span
                            aria-hidden="true"
                            style={{ left: `${speedMarkerPct}%` }}
                            className="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-paper-ink dark:bg-graphite-ink"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {roundTimes.map((ms, idx) => (
                          <span
                            key={idx}
                            className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 py-1 font-mono text-xs font-semibold tabular-nums"
                          >
                            R{idx + 1}: {ms} ms
                          </span>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid="reflex-restart-btn"
                          onClick={restartReflex}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2D6A4F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245740] transition-colors"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play Again</span>
                        </button>
                        {reflexShareMoment && (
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
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </GamePlayArena>
            </div>
          ) : (
            /* Mode B: Pulse Ring (Endless Chill Tempo) */
            <div className="space-y-4">
              <GamePlayArena
                gameId="reaction-tap"
                active={isFullscreen}
                requireFullscreen={true}
                paused={isPaused && pulsePhase === 'playing'}
                ended={pulsePhase === 'gameover'}
                title="Pulse Ring"
                musicMood="chill"
                musicPlaying={isFullscreen && !isPaused && pulsePhase !== 'gameover'}
                metrics={[
                  { label: 'Score', value: pulseScore },
                  { label: 'Streak', value: `${pulseStreak}x`, accent: true },
                ]}
                headerActions={
                  isFullscreen ? (
                    <div
                      className="inline-flex items-center gap-0.5 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none p-0.5"
                      role="tablist"
                      aria-label="Reaction Tap modes"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={gameMode === 'reflex'}
                        data-testid="mode-tab-reflex"
                        onClick={() => switchGameMode('reflex')}
                        className="h-7 rounded-full md:rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
                      >
                        Reflex
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={gameMode === 'pulse'}
                        data-testid="mode-tab-pulse"
                        onClick={() => switchGameMode('pulse')}
                        className="h-7 rounded-full md:rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg"
                      >
                        Pulse
                      </button>
                    </div>
                  ) : null
                }
                onStartFullscreen={handleResumeFullscreen}
                onResume={handleResumeFullscreen}
                onEndGame={handleEndGame}
                onExit={handleExitFullscreen}
                isAuthenticated={auth?.isAuthenticated}
                onSignIn={auth?.signIn}
                stageClassName={isFullscreen ? 'w-full h-full' : ''}
                controls={
                  pulsePhase === 'gameover' ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        data-testid="pulse-restart-btn"
                        onClick={() => startPulseRun(true)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2D6A4F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245740] transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Instant Restart</span>
                      </button>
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
                    </div>
                  ) : null
                }
              >
                <div className={`relative w-full flex flex-col items-center justify-center ${isFullscreen ? 'h-full' : ''}`}>
                  <CelebrationBurst trigger={burstTick} variant={burstVariant} />

                  {/* Pulse Ring Stage */}
                  <button
                    ref={pulsePadRef}
                    type="button"
                    data-testid="pulse-tap-pad"
                    data-phase={pulsePhase}
                    onClick={handlePulseTap}
                    className={`sb-play-surface touch-none overscroll-none relative w-full bg-paper-surface dark:bg-graphite-surface p-5 flex flex-col items-center justify-center gap-3 text-center hover:border-paper-ink/40 transition-colors select-none ${
                      isFullscreen
                        ? 'flex-1 min-h-0 h-full rounded-none border-0 md:rounded-2xl md:border-2 md:border-paper-border md:dark:border-graphite-border md:max-w-[960px]'
                        : 'rounded-2xl border-2 border-paper-border dark:border-graphite-border'
                    }`}
                  >
                    <div className="relative flex items-center justify-center">
                      {hitPopup && (
                        <span
                          key={hitPopup.id}
                          data-testid="pulse-float-delta"
                          className={`sb-float-delta pointer-events-none absolute -top-1 z-20 rounded-full px-2.5 py-0.5 font-mono text-xs font-medium text-white shadow-sm ${
                            hitPopup.grade === 'perfect' ? 'bg-emerald-600' : 'bg-[#2D6A4F]'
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
                        {/* Outer boundary */}
                        <circle
                          cx="110"
                          cy="110"
                          r="100"
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity="0.14"
                          strokeWidth="2"
                        />
                        {/* Target sweet-spot ring band (0.42..0.58 => r=50, width=16) */}
                        <circle
                          cx="110"
                          cy="110"
                          r="50"
                          fill="none"
                          stroke={isPulseInZone && pulsePhase === 'playing' ? '#2F9E66' : '#2D6A4F'}
                          strokeOpacity={isPulseInZone && pulsePhase === 'playing' ? '0.32' : '0.2'}
                          strokeWidth="16"
                        />
                        {/* Perfect center ring */}
                        <circle
                          cx="110"
                          cy="110"
                          r="50"
                          fill="none"
                          stroke="#2F9E66"
                          strokeOpacity="0.55"
                          strokeDasharray="4 4"
                          strokeWidth="1.5"
                        />
                        {/* Expanding hit shockwave SVG ring */}
                        {hitPopup && (
                          <circle
                            key={`shock-${hitPopup.id}`}
                            cx="110"
                            cy="110"
                            r="50"
                            fill="none"
                            stroke={hitPopup.grade === 'perfect' ? '#2F9E66' : '#2D6A4F'}
                            strokeWidth="4"
                            className="sb-ripple-ring"
                            data-testid="pulse-shockwave-ring"
                          />
                        )}
                        {/* Shrinking active ring */}
                        <circle
                          cx="110"
                          cy="110"
                          r={activeSvgRadius}
                          fill="none"
                          stroke={
                            pulsePhase === 'gameover'
                              ? '#E5484D'
                              : isPulseInZone
                                ? '#2F9E66'
                                : '#2563EB'
                          }
                          strokeWidth="5"
                        />
                      </svg>

                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        {pulsePhase === 'idle' && (
                          <span className="font-display text-sm font-medium">Tap to start</span>
                        )}
                        {pulsePhase === 'playing' && (
                          <span className="font-mono text-xs font-medium text-paper-muted dark:text-graphite-muted">
                            {isPulseInZone ? 'Tap' : 'Sync'}
                          </span>
                        )}
                        {pulsePhase === 'gameover' && (
                          <span className="font-mono text-lg font-semibold text-pigment-red">
                            {pulseScore} pts
                          </span>
                        )}
                      </div>
                    </div>

                    {pulseFeedback && (
                      <div
                        data-testid="pulse-feedback"
                        role="status"
                        className={`font-mono text-xs font-semibold ${
                          pulsePhase === 'gameover'
                            ? 'text-pigment-red'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {pulseFeedback}
                      </div>
                    )}

                    <div className="text-xs text-paper-muted dark:text-graphite-muted">
                      {pulsePhase === 'idle'
                        ? 'Tap or press Space when the shrinking ring enters the target band'
                        : pulsePhase === 'playing'
                          ? `Tempo scales with your streak (${pulseBestStreak}x best)`
                          : `Run ended (${pulseBestStreak}x best streak)${pulseNewBest ? ' · New best' : ''} — Tap or Space to restart`}
                    </div>
                  </button>
                </div>
              </GamePlayArena>
            </div>
          )}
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
    </AppShell>
  );
}
