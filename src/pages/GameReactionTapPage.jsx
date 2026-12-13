import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Award, Flame, Play, RotateCcw, Timer, Trophy, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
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

const CROSS_GAMES = [
  { id: 'hub', label: 'All Games', href: '/' },
  { id: 'color-tile', label: 'Color Tile 3D', href: '/color-tile/' },
  { id: '2048', label: '2048 Chill', href: '/games/2048/' },
  { id: 'block-fit', label: 'Block Fit', href: '/games/block-fit/' },
  { id: 'word-sprint', label: 'Word Sprint', href: '/games/word-sprint/' },
  { id: 'memory-pulse', label: 'Memory Pulse', href: '/games/memory-pulse/' },
  { id: 'tile-match', label: 'Tile Match', href: '/games/tile-match/' },
  { id: 'snake-zen', label: 'Snake Zen', href: '/games/snake-zen/' },
];

export function GameReactionTapPage({ initialMode = 'reflex' }) {
  const auth = useAuth();
  const [gameMode, setGameMode] = useState(initialMode === 'pulse' ? 'pulse' : 'reflex');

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

  const restartReflex = useCallback(() => {
    playClickSound();
    clearReflexTimer();
    setRoundTimes([]);
    roundTimesRef.current = [];
    setLastMs(0);
    setReflexSummary(null);
    setReflexNewBest(false);
    reflexStartedAtRef.current = Date.now();
    trackGameStarted({ gameId: 'reaction-tap', mode: 'reflex', restart: true });
    scheduleWaitingRound();
  }, [clearReflexTimer, scheduleWaitingRound]);

  const handleReflexAction = useCallback(() => {
    const phase = reflexPhaseRef.current;

    if (phase === 'idle') {
      playClickSound();
      setRoundTimes([]);
      roundTimesRef.current = [];
      setLastMs(0);
      setReflexSummary(null);
      setReflexNewBest(false);
      reflexStartedAtRef.current = Date.now();
      trackGameStarted({ gameId: 'reaction-tap', mode: 'reflex', restart: false });
      scheduleWaitingRound();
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
  }, [clearReflexTimer, restartReflex, scheduleWaitingRound]);

  // --- Mode B: Pulse Ring Handlers ---
  const finishPulseRun = useCallback((finalScoreVal, finalBestStreakVal, reasonText = 'Missed the ring!') => {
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

  const startPulseRun = useCallback((isRestart = false) => {
    stopPulseLoop();
    if (hitPopupTimerRef.current) {
      clearTimeout(hitPopupTimerRef.current);
      hitPopupTimerRef.current = null;
    }
    playClickSound();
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
    pulseLastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    trackGameStarted({ gameId: 'reaction-tap', mode: 'pulse', restart: Boolean(isRestart) });

    const tick = (ts) => {
      if (pulsePhaseRef.current !== 'playing') return;
      const now = typeof ts === 'number' ? ts : Date.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - pulseLastTsRef.current) / 1000));
      pulseLastTsRef.current = now;

      const speed = getPulseRingSpeed(pulseStreakRef.current);
      const nextRadius = pulseRadiusRef.current - speed * dt;

      if (nextRadius < 0.30) {
        pulseRadiusRef.current = 0.30;
        setPulseRadius(0.30);
        finishPulseRun(pulseScoreRef.current, pulseBestStreakRef.current, 'Too late! Missed the beat');
        return;
      }

      pulseRadiusRef.current = nextRadius;
      setPulseRadius(nextRadius);
      pulseRafRef.current = requestAnimationFrame(tick);
    };

    pulseRafRef.current = requestAnimationFrame(tick);
  }, [finishPulseRun, stopPulseLoop]);

  const handlePulseTap = useCallback(() => {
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
            ? `PERFECT! +${awardedPoints}`
            : `GOOD! +${awardedPoints}`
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
        finishPulseRun(pulseScoreRef.current, pulseBestStreakRef.current, 'Missed the target ring!');
      }
    }
  }, [finishPulseRun, startPulseRun]);

  // Spacebar shortcut across both modes
  useEffect(() => {
    const onKeyDown = (e) => {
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
    setReflexPhase('idle');
    setPulsePhase('idle');
    setGameMode(nextMode);
  };

  const runningAvg = roundTimes.length > 0 ? summarizeReflexTimes(roundTimes).avgMs : 0;
  const activeSvgRadius = Math.max(10, Math.round(pulseRadius * 100));
  const isPulseInZone = pulseRadius >= 0.42 && pulseRadius <= 0.58;
  const speedMarkerPct = reflexSummary
    ? Math.min(96, Math.max(6, Math.round(((reflexSummary.avgMs - 120) / 300) * 100)))
    : 50;

  return (
    <AppShell
      routeKey="game-reaction-tap"
      contentGroup="study_break_reaction_tap"
      gameId="reaction-tap"
      auth={auth}
      localSessionStats={{
        score: gameMode === 'reflex' ? bestReflexMs : Math.max(pulseScore, bestPulseScore),
        streak: gameMode === 'reflex' ? roundTimes.length : pulseStreak,
      }}
      showVaultRail={false}
    >
      <div className="space-y-4">
        <section className="relative overflow-hidden rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-5 space-y-4">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          {/* Header + Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
                <Zap className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight">Reaction Tap</h1>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Tap or press Space — crisp reflexes or chill pulse rhythm
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Reaction Tap modes">
              <button
                type="button"
                role="tab"
                aria-selected={gameMode === 'reflex'}
                data-testid="mode-tab-reflex"
                onClick={() => switchGameMode('reflex')}
                className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  gameMode === 'reflex'
                    ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                    : 'border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                }`}
              >
                Green Light Reflex
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={gameMode === 'pulse'}
                data-testid="mode-tab-pulse"
                onClick={() => switchGameMode('pulse')}
                className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  gameMode === 'pulse'
                    ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                    : 'border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                }`}
              >
                Pulse Ring
              </button>
            </div>
          </div>

          {gameMode === 'reflex' ? (
            <div className="space-y-4">
              {/* Reflex HUD */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
                  <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Round</div>
                  <div data-testid="reflex-round-hud" className="font-mono text-sm font-bold tabular-nums">
                    {Math.min(REFLEX_ROUNDS, roundTimes.length)} / {REFLEX_ROUNDS}
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                    <Timer className="h-3 w-3" aria-hidden="true" />
                    <span>Avg</span>
                  </div>
                  <div data-testid="reflex-avg-hud" className="font-mono text-sm font-bold tabular-nums">
                    {runningAvg > 0 ? `${runningAvg} ms` : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                    <Trophy className="h-3 w-3 text-amber-500" aria-hidden="true" />
                    <span>Best</span>
                  </div>
                  <div data-testid="reflex-best-hud" className="font-mono text-sm font-bold tabular-nums">
                    {bestReflexMs > 0 ? `${bestReflexMs} ms` : '—'}
                  </div>
                </div>
              </div>

              {/* 1-Tap Reflex Pad */}
              {reflexPhase !== 'summary' && (
                <button
                  ref={reflexPadRef}
                  type="button"
                  data-testid="reflex-pad"
                  data-phase={reflexPhase}
                  onClick={handleReflexAction}
                  className={`w-full min-h-[240px] sm:min-h-[280px] rounded-2xl border-2 p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors select-none ${
                    reflexPhase === 'ready'
                      ? 'sb-tile-pop border-emerald-400 bg-emerald-500 text-white shadow-[0_0_32px_rgba(16,185,129,0.45)]'
                      : reflexPhase === 'waiting'
                        ? 'sb-pad-pulse border-slate-600 bg-slate-700 text-white shadow-[0_0_24px_rgba(100,116,139,0.35)]'
                        : reflexPhase === 'false_start'
                          ? 'ct-loss-shake border-pigment-red bg-pigment-red/15 text-pigment-red'
                          : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                  }`}
                >
                  {reflexPhase === 'idle' && (
                    <>
                      <Play className="h-9 w-9 text-violet-500" aria-hidden="true" />
                      <span className="font-display text-xl font-bold">Tap or Press Space to Start</span>
                      <span className="text-xs opacity-75">
                        5 rounds · Tap as soon as the slate pad turns Emerald green
                      </span>
                    </>
                  )}
                  {reflexPhase === 'waiting' && (
                    <>
                      <Timer className="h-9 w-9 opacity-85" aria-hidden="true" />
                      <span className="font-display text-2xl font-bold">Wait for green…</span>
                      <span className="text-xs opacity-80">Hold steady — do not tap early</span>
                    </>
                  )}
                  {reflexPhase === 'ready' && (
                    <>
                      <Zap className="h-11 w-11" aria-hidden="true" />
                      <span className="font-display text-3xl font-bold tracking-tight">TAP NOW!</span>
                      <span className="text-xs opacity-90">Click or hit Space</span>
                    </>
                  )}
                  {reflexPhase === 'false_start' && (
                    <>
                      <span className="font-display text-2xl font-bold">Too early!</span>
                      <span className="text-xs font-medium">
                        Wait for Emerald green before tapping. Tap or Space to retry this round.
                      </span>
                    </>
                  )}
                  {reflexPhase === 'round_result' && (
                    <>
                      <span className="font-mono text-4xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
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
                  className="sb-tile-pop rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          data-testid="reflex-rank-badge"
                          className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{reflexSummary.rankLabel}</span>
                        </span>
                        {reflexNewBest && (
                          <span
                            data-testid="reflex-new-best"
                            className="rounded-full bg-amber-500 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                          >
                            NEW BEST!
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 font-display text-xl font-bold">5-Round Reflex Complete</h2>
                    </div>

                    <div className="flex items-center gap-4 font-mono tabular-nums">
                      <div>
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Best</div>
                        <div data-testid="reflex-best-ms" className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                          {reflexSummary.bestMs} ms
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Average</div>
                        <div data-testid="reflex-avg-ms" className="text-lg font-bold">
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
                      <span className="font-semibold text-violet-600 dark:text-violet-400">&lt;200ms Lightning</span>
                      <span>250ms Avg</span>
                      <span>320ms+ Chill</span>
                    </div>
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500/80">
                      <span
                        aria-hidden="true"
                        style={{ left: `${speedMarkerPct}%` }}
                        className="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-paper-ink shadow"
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

                  <button
                    type="button"
                    data-testid="reflex-restart-btn"
                    onClick={restartReflex}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play Again</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Mode B: Pulse Ring (Endless Chill Tempo) */
            <div className="space-y-4">
              {/* Pulse HUD */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
                  <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Score</div>
                  <div data-testid="pulse-score-hud" className="font-mono text-sm font-bold tabular-nums">
                    {pulseScore}
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                    <Flame className="h-3 w-3 text-amber-500" aria-hidden="true" />
                    <span>Streak</span>
                  </div>
                  <div data-testid="pulse-streak-hud" className="font-mono text-sm font-bold tabular-nums">
                    {pulseStreak}x
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                    <Trophy className="h-3 w-3 text-amber-500" aria-hidden="true" />
                    <span>Best</span>
                  </div>
                  <div data-testid="pulse-best-hud" className="font-mono text-sm font-bold tabular-nums">
                    {bestPulseScore > 0 ? `${bestPulseScore} pts` : '—'}
                  </div>
                </div>
              </div>

              {/* Pulse Ring Stage */}
              <button
                ref={pulsePadRef}
                type="button"
                data-testid="pulse-tap-pad"
                data-phase={pulsePhase}
                onClick={handlePulseTap}
                className="relative w-full rounded-2xl border-2 border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-5 flex flex-col items-center justify-center gap-3 text-center hover:border-paper-ink/40 transition-colors select-none"
              >
                <div className="relative flex items-center justify-center">
                  {hitPopup && (
                    <span
                      key={hitPopup.id}
                      data-testid="pulse-float-delta"
                      className={`sb-float-delta pointer-events-none absolute -top-1 z-20 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold text-white shadow ${
                        hitPopup.grade === 'perfect' ? 'bg-emerald-500' : 'bg-violet-600'
                      }`}
                    >
                      +{hitPopup.points}
                    </span>
                  )}

                  <svg
                    data-testid="pulse-ring-svg"
                    viewBox="0 0 220 220"
                    className="h-52 w-52 sm:h-56 sm:w-56"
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
                      stroke={isPulseInZone && pulsePhase === 'playing' ? '#10B981' : '#8B5CF6'}
                      strokeOpacity={isPulseInZone && pulsePhase === 'playing' ? '0.32' : '0.2'}
                      strokeWidth="16"
                    />
                    {/* Perfect center ring */}
                    <circle
                      cx="110"
                      cy="110"
                      r="50"
                      fill="none"
                      stroke="#10B981"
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
                        stroke={hitPopup.grade === 'perfect' ? '#10B981' : '#8B5CF6'}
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
                            ? '#10B981'
                            : '#2563EB'
                      }
                      strokeWidth="5"
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    {pulsePhase === 'idle' && (
                      <span className="font-display text-sm font-bold">Tap to Start</span>
                    )}
                    {pulsePhase === 'playing' && (
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                        {isPulseInZone ? 'TAP!' : 'Sync'}
                      </span>
                    )}
                    {pulsePhase === 'gameover' && (
                      <span className="font-mono text-lg font-bold text-pigment-red">
                        {pulseScore} pts
                      </span>
                    )}
                  </div>
                </div>

                {pulseFeedback && (
                  <div
                    data-testid="pulse-feedback"
                    role="status"
                    className={`font-mono text-xs font-bold ${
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
                    ? 'Tap or press Space when the shrinking ring enters the purple sweet-spot band'
                    : pulsePhase === 'playing'
                      ? `Tempo scales with your streak (${pulseBestStreak}x best)`
                      : `Run ended (${pulseBestStreak}x best streak)${pulseNewBest ? ' · NEW BEST!' : ''} — Tap or Space to restart`}
                </div>
              </button>

              {pulsePhase === 'gameover' && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="pulse-restart-btn"
                    onClick={() => startPulseRun(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Instant Restart</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Cross-game chill strip */}
        <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-paper-muted dark:text-graphite-muted">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Switch Study Break game:</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {CROSS_GAMES.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() =>
                  trackUsageAction('cross_game_clicked', {
                    from_game: 'reaction_tap',
                    to_game: item.id,
                  })
                }
                className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
