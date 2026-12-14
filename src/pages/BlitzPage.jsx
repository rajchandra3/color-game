import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Maximize2, Play, RotateCcw, Timer, Trophy, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useSwipeNextRound } from '../hooks/useSwipeNextRound.js';
import { useTilePress } from '../hooks/useTilePress.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackCgpaFunnelEngaged,
  trackCgpaFunnelFirstRound,
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
import { isForbiddenRoundError, startColorTileRound, submitColorTileGuess, claimColorTileReward } from '../services/api.js';
import { claimLocalReward, generateLocalRound, submitLocalGuess } from '../services/colorEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { readLocalVault, recordLocalBestStreak, spendVaultPowerUp } from '../services/rewardsVault.js';
import { isSoundMuted, playClickSound, playLossSound, playMissSound, playWinSound, setSoundMuted } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BLITZ_DURATION_SEC = 60;

export function BlitzPage() {
  const auth = useAuth();
  const [phase, setPhase] = useState('idle'); // 'idle' | 'playing' | 'summary'
  const [focusMode, setFocusMode] = useState(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('focus') === '1' : false
  );
  const [isPaused, setIsPaused] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [timeLeft, setTimeLeft] = useState(BLITZ_DURATION_SEC);
  const [round, setRound] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [roundsWon, setRoundsWon] = useState(0);
  const [bonusFlash, setBonusFlash] = useState('');
  const [bonusFlashVariant, setBonusFlashVariant] = useState('win');
  const [starting, setStarting] = useState(false);
  const [outcome, setOutcome] = useState('idle');
  const [selectedTileId, setSelectedTileId] = useState(null);
  const [doublePointsActive, setDoublePointsActive] = useState(false);
  const [vault, setVault] = useState(() => readLocalVault());
  const [busy, setBusy] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['color-tile']?.score || 0
  );
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const summaryRecordedRef = useRef(false);
  const userExitedFocusRef = useRef(false);

  const { pressedTileId, triggerTilePress } = useTilePress();

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const roundRef = useRef(round);
  roundRef.current = round;
  const handleSelectTileRef = useRef(null);
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const prefetchedRef = useRef(null);
  const outcomeTimerRef = useRef(null);

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    return () => {
      window.removeEventListener('ct-vault-change', onVaultChange);
      if (outcomeTimerRef.current) clearTimeout(outcomeTimerRef.current);
    };
  }, []);

  const queueNextBlitzPrefetch = useCallback((nextStreak) => {
    const difficulty = nextStreak >= 6 ? 'hard' : nextStreak >= 2 ? 'medium' : 'easy';
    prefetchedRef.current = {
      difficulty,
      promise: startColorTileRound({ mode: 'blitz', difficulty }).catch(() =>
        generateLocalRound({ mode: 'blitz', difficulty })
      ),
    };
  }, []);

  const dealNextRound = useCallback(
    async (currentStreak) => {
      const difficulty = currentStreak >= 6 ? 'hard' : currentStreak >= 2 ? 'medium' : 'easy';
      const cached = prefetchedRef.current;
      if (cached && cached.difficulty === difficulty) {
        prefetchedRef.current = null;
        const prefetched = await cached.promise;
        if (phaseRef.current === 'playing') {
          setRound(prefetched);
          queueNextBlitzPrefetch(currentStreak);
        }
        return;
      }
      try {
        const apiRound = await startColorTileRound({ mode: 'blitz', difficulty });
        if (phaseRef.current === 'playing') {
          setRound(apiRound);
          queueNextBlitzPrefetch(currentStreak);
        }
      } catch {
        const local = generateLocalRound({ mode: 'blitz', difficulty });
        if (phaseRef.current === 'playing') {
          setRound(local);
          queueNextBlitzPrefetch(currentStreak);
        }
      }
    },
    [queueNextBlitzPrefetch]
  );

  const startBlitz = async () => {
    if (starting) return;
    playClickSound();
    prefetchedRef.current = null;
    summaryRecordedRef.current = false;
    userExitedFocusRef.current = false;
    setStarting(true);
    setRound(null);
    setIsNewBest(false);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRoundsPlayed(0);
    setRoundsWon(0);
    setBonusFlash('');
    setBonusFlashVariant('win');
    setTimeLeft(BLITZ_DURATION_SEC);
    setIsPaused(false);
    setPhase('playing');
    phaseRef.current = 'playing';
    setFocusMode(true);
    trackEvent('blitz_started', { duration_sec: BLITZ_DURATION_SEC });
    trackGameStarted({ gameId: 'color-tile', mode: 'blitz', restart: roundsPlayed > 0 });
    try {
      await dealNextRound(0);
    } finally {
      setStarting(false);
    }
  };

  const swipeNextHandlers = useSwipeNextRound({
    enabled: phase === 'summary',
    onNextRound: startBlitz,
    mode: 'blitz',
  });

  useEffect(() => {
    prefetchedRef.current = null;
  }, [auth.isAuthenticated]);

  const hasRound = Boolean(round);

  useEffect(() => {
    if (phase !== 'playing' || !hasRound || isPaused || !focusMode) return undefined;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setPhase('summary');
          phaseRef.current = 'summary';
          unlockActionAds({ trigger: 'blitz_completed' });
          requestInterRunBreak();
          window.dispatchEvent(new CustomEvent('ct-round-completed', { detail: { mode: 'blitz' } }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusMode, hasRound, isPaused, phase]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (phaseRef.current === 'playing' && e.key >= '1' && e.key <= '6') {
        if (!focusModeRef.current || isPausedRef.current) return;
        if (e.repeat) return;
        const idx = Number(e.key) - 1;
        const tile = roundRef.current?.tiles?.[idx];
        if (tile) {
          e.preventDefault();
          handleSelectTileRef.current?.(tile.id);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFocusMode((p) => {
          const next = !p;
          userExitedFocusRef.current = !next;
          if (phaseRef.current === 'playing') {
            setIsPaused(!next);
          }
          return next;
        });
      } else if (phaseRef.current !== 'playing' && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        startBlitz();
      } else if (phaseRef.current !== 'playing' && (e.key === 'Enter' || e.key === ' ')) {
        const isEnabledInteractive = (tag === 'BUTTON' && !e.target?.disabled) || tag === 'A';
        if (isEnabledInteractive) return;
        e.preventDefault();
        startBlitz();
      }
    };
    const onToggleFocus = () =>
      setFocusMode((p) => {
        const next = !p;
        userExitedFocusRef.current = !next;
        if (phaseRef.current === 'playing') {
          setIsPaused(!next);
        }
        return next;
      });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('ct-toggle-focus', onToggleFocus);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('ct-toggle-focus', onToggleFocus);
    };
  }, []);

  useEffect(() => {
    if (phase === 'summary') {
      if (!summaryRecordedRef.current) {
        summaryRecordedRef.current = true;
        const res = recordGameResult({
          gameId: 'color-tile',
          leaderboardGameId: 'color-tile-blitz',
          score,
          label: `${score} pts`,
          xpEarned: 18,
        });
        const nextBest = res?.profile?.bestScores?.['color-tile']?.score;
        if (typeof nextBest === 'number') {
          setBestScore(nextBest);
        }
        if (res?.isNewBest && score > 0) {
          setIsNewBest(true);
          setBurstVariant('win');
          setBurstTick((t) => t + 1);
        }
        trackGameCompleted({
          gameId: 'color-tile',
          mode: 'blitz',
          score,
          durationSec: BLITZ_DURATION_SEC,
          moves: roundsPlayed,
          won: roundsWon > 0,
          isNewBest: Boolean(res?.isNewBest && score > 0),
          extra: { rounds_won: roundsWon, best_streak: bestStreak },
        });
      }
      trackEvent('blitz_completed', {
        score,
        rounds_played: roundsPlayed,
        rounds_won: roundsWon,
        best_streak: bestStreak,
      });
    }
  }, [phase, score, roundsPlayed, roundsWon, bestStreak]);

  const handleExitFocus = () => {
    userExitedFocusRef.current = true;
    if (phaseRef.current === 'playing') {
      setIsPaused(true);
    }
    setFocusMode(false);
  };

  const handleResumeFocus = () => {
    userExitedFocusRef.current = false;
    setIsPaused(false);
    setFocusMode(true);
  };

  const handleEndGame = () => {
    playClickSound();
    prefetchedRef.current = null;
    setPhase('idle');
    phaseRef.current = 'idle';
    setRound(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRoundsPlayed(0);
    setRoundsWon(0);
    setBonusFlash('');
    setTimeLeft(BLITZ_DURATION_SEC);
    setIsPaused(false);
    setFocusMode(false);
  };

  const handleSelectTile = async (tileId) => {
    if (!focusModeRef.current || isPausedRef.current) return;
    if (phase !== 'playing' || !round || busy) return;
    const tileIdx = (round.tiles || []).findIndex((t) => t.id === tileId);
    triggerTilePress(tileId, Math.max(0, tileIdx));
    setBusy(true);
    try {
      const res = round.isLocal
        ? submitLocalGuess(round.roundId, tileId, { streak })
        : await submitColorTileGuess(round.roundId, { tileId });

      const nextCount = roundsPlayed + 1;
      setRoundsPlayed(nextCount);
      if (nextCount === 1) trackCgpaFunnelFirstRound({ mode: 'blitz' });
      if (nextCount >= 2) trackCgpaFunnelEngaged({ trigger: 'blitz_rounds' });

      if (!res.gameOver) {
        playMissSound();
        setStreak(0);
        setBonusFlashVariant('loss');
        setBonusFlash('Miss — next round…');
        await dealNextRound(0);
        return;
      }

      if (res.correct) {
        const nextStreak = streak + 1;
        playWinSound(nextStreak);
        recordLocalBestStreak(nextStreak);
        if (nextStreak === 3 || nextStreak === 5 || nextStreak === 10) {
          setBurstVariant('combo');
          setBurstTick((t) => t + 1);
        }
        setDoublePointsActive(false);
        if (outcomeTimerRef.current) clearTimeout(outcomeTimerRef.current);
        setSelectedTileId(tileId);
        setOutcome('win');
        outcomeTimerRef.current = setTimeout(() => {
          setOutcome('idle');
          setSelectedTileId(null);
        }, 450);
        setScore((p) => p + (res.pointsAwarded || 0));
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setRoundsWon((w) => w + 1);
        setBonusFlashVariant('win');
        if (nextStreak >= 2) {
          setTimeLeft((t) => t + 2);
          setBonusFlash(`+${res.pointsAwarded || 0} pts · +2s streak bonus`);
        } else {
          setBonusFlash(`+${res.pointsAwarded || 0} pts`);
        }
        await dealNextRound(nextStreak);
      } else {
        playLossSound();
        setDoublePointsActive(false);
        const shieldSaved = streak > 0 && (vault.shields || 0) > 0 && spendVaultPowerUp('shield');
        if (outcomeTimerRef.current) clearTimeout(outcomeTimerRef.current);
        setSelectedTileId(tileId);
        setOutcome('loss');
        outcomeTimerRef.current = setTimeout(() => {
          setOutcome('idle');
          setSelectedTileId(null);
        }, 450);
        const nextStreak = shieldSaved ? streak : 0;
        setStreak(nextStreak);
        if (shieldSaved) {
          trackEvent('powerup_used', { type: 'shield', mode: 'blitz', preserved_streak: streak });
          setBonusFlashVariant('win');
          setBonusFlash('Shield saved streak — keep moving…');
        } else {
          setBonusFlashVariant('loss');
          setBonusFlash('Missed — keep moving…');
        }
        await dealNextRound(nextStreak);
      }
    } catch (err) {
      if (isForbiddenRoundError(err)) {
        prefetchedRef.current = null;
        setBonusFlashVariant('loss');
        setBonusFlash('Session refreshed — starting a fresh round.');
        await dealNextRound(streak);
      } else if (err?.code === 'TOO_FAST' || err?.status === 422) {
        setBonusFlashVariant('loss');
        setBonusFlash('Hold on — too fast. Try again.');
      } else {
        setBonusFlashVariant('loss');
        setBonusFlash(err?.message || 'Unable to submit guess.');
      }
    } finally {
      setBusy(false);
    }
  };
  handleSelectTileRef.current = handleSelectTile;

  const accuracy = roundsPlayed > 0 ? Math.round((roundsWon / roundsPlayed) * 100) : 0;
  const multiplier = Math.min(2.0, 1 + Math.max(0, streak) * 0.1).toFixed(1);

  return (
    <AppShell
      routeKey="blitz"
      contentGroup="color_tile_blitz"
      gameId="color-tile"
      auth={auth}
      suppressShellRailAds={focusMode}
      localSessionStats={{ score, streak: bestStreak }}
    >
      <section className="relative space-y-3 sm:space-y-4">
        <CelebrationBurst trigger={burstTick} variant={burstVariant} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="hidden sm:block">
            <h1 className="font-display text-xl sm:text-2xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
              60s Blitz Time Attack
            </h1>
            <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
              Instant transitions. Build a streak of 2+ for <strong className="font-semibold text-paper-ink dark:text-graphite-ink">+2s</strong> time bonuses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Timer className="h-3 w-3" aria-hidden="true" /> Clock
              </div>
              <div
                data-testid="blitz-timer"
                className={`font-mono text-base font-semibold tabular-nums ${
                  timeLeft <= 10 && phase === 'playing' ? 'text-pigment-red' : ''
                }`}
              >
                {timeLeft}s
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Score
              </div>
              <div className="font-mono text-base font-semibold tabular-nums" data-testid="blitz-score">
                {score}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Flame className="h-3 w-3 text-pigment-red" aria-hidden="true" /> Streak
              </div>
              <div className="font-mono text-base font-semibold tabular-nums">{streak}</div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Trophy className="h-3 w-3 text-amber-500" aria-hidden="true" /> Best
              </div>
              <div className="font-mono text-base font-semibold tabular-nums" data-testid="blitz-best-score">
                {bestScore}
              </div>
            </div>

            {phase === 'playing' && (
              <button
                type="button"
                onClick={handleResumeFocus}
                data-testid="focus-mode-btn"
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Focus</span>
              </button>
            )}
          </div>
        </div>

        {(phase === 'idle' || (phase === 'playing' && !round)) && (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-6 sm:p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-surface dark:bg-graphite-surface border border-paper-border dark:border-graphite-border">
              <Zap className="h-6 w-6 text-amber-500" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-medium">Ready for 60 seconds of pure RGB speed?</h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
              Difficulty scales automatically from Easy (2 tiles) to Hard (6 tiles) as your streak grows. Every consecutive match adds +2s.
            </p>
            <button
              type="button"
              disabled={starting}
              onClick={startBlitz}
              data-testid="start-blitz-btn"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-paper-ink dark:bg-graphite-ink px-6 py-3 text-sm font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 disabled:opacity-60"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{starting ? 'Starting 60s Blitz…' : 'Start 60s Blitz'}</span>
              <kbd className="hidden sm:inline-block rounded border border-current/25 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                N
              </kbd>
            </button>
          </div>
        )}

        {phase === 'playing' && round && !focusMode && (
          <div className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-paper-border dark:border-graphite-border">
              <div className="flex items-center gap-2">
                <span className="font-semibold capitalize">{round.difficulty} · {round.tiles.length} tiles</span>
              </div>
              {bonusFlash && (
                <span
                  data-testid="blitz-bonus-flash"
                  className={`font-mono font-semibold ${
                    bonusFlashVariant === 'loss' ? 'ct-drop-down text-pigment-red' : 'text-pigment-green'
                  }`}
                  role="status"
                >
                  {bonusFlash}
                </span>
              )}
            </div>
            <div aria-hidden="true" className="pointer-events-none select-none opacity-45 sb-play-surface touch-none overscroll-none">
              <Board2DLite
                round={round}
                outcome={outcome}
                selectedTileId={selectedTileId}
                pressedTileId={pressedTileId}
                streak={streak}
                disabled={true}
                onSelectTile={handleSelectTile}
              />
            </div>
            <FocusInlineGate
              paused={isPaused}
              title="60s Blitz"
              onStart={handleResumeFocus}
              onResume={handleResumeFocus}
              onEndGame={handleEndGame}
            />
          </div>
        )}

        {phase === 'summary' && (
          <div
            {...swipeNextHandlers}
            data-testid="blitz-summary-card"
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-6 space-y-5"
          >
            <div className="text-center space-y-1.5">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <h2 className="font-display text-2xl font-medium">Time&apos;s Up — Blitz Summary</h2>
                {isNewBest && (
                  <span
                    data-testid="blitz-new-best-pill"
                    className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    New best
                  </span>
                )}
              </div>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                Instant-transition speed run results · Personal Best: {bestScore} pts
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Final Score</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{score}</div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Rounds Won</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                  {roundsWon}/{roundsPlayed}
                </div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Accuracy</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{accuracy}%</div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Best Streak</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{bestStreak}</div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={startBlitz}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-paper-ink dark:bg-graphite-ink px-5 py-2.5 text-xs font-semibold text-paper-card dark:text-graphite-bg"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Play Blitz Again</span>
                <kbd className="hidden sm:inline-block rounded border border-current/25 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                  N
                </kbd>
              </button>
              <span
                data-testid="mobile-swipe-next-hint"
                className="sm:hidden text-center text-[11px] font-medium text-paper-muted dark:text-graphite-muted"
              >
                Swipe ← or ↑ to play again
              </span>
            </div>

            <div className="pt-4 border-t border-paper-border dark:border-graphite-border text-center space-y-2">
              <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                More Gaming Hub games
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  { href: '/color-tile/', id: 'color_tile', label: 'Color Tile 3D' },
                  { href: '/games/2048/', id: '2048', label: '2048 Chill' },
                  { href: '/games/block-fit/', id: 'block_fit', label: 'Block Fit' },
                  { href: '/games/word-sprint/', id: 'word_sprint', label: 'Word Sprint' },
                  { href: '/games/memory-pulse/', id: 'memory_pulse', label: 'Memory Pulse' },
                  { href: '/games/tile-match/', id: 'tile_match', label: 'Tile Match' },
                  { href: '/games/reaction-tap/', id: 'reaction_tap', label: 'Reaction Tap' },
                  { href: '/games/snake-zen/', id: 'snake_zen', label: 'Snake Zen' },
                ].map((g) => (
                  <a
                    key={g.href}
                    href={g.href}
                    onClick={() =>
                      trackUsageAction('cross_game_clicked', {
                        from_game: 'color_tile_blitz',
                        to_game: g.id,
                      })
                    }
                    className="inline-flex min-h-[34px] items-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                  >
                    {g.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
        {!focusMode && (
          <GameLeaderboard
            gameId="color-tile-blitz"
            gameName="Color Tile Blitz 60s"
            auth={auth}
            localBest={bestScore}
          />
        )}
        {!focusMode && (
          <HowToPlayCard
            storageKey="blitz"
            goal="Match as many colors as you can in 60 seconds; streaks of 2 or more add +2 seconds to the clock."
            controls={[
              { label: 'Pick a tile', value: 'Click, tap, or press keys 1–6' },
              { label: 'Start or restart', value: 'Tap Start or press N, Space, or Enter' },
              { label: 'Focus view', value: 'Press F to toggle Focus view' },
            ]}
            tips={[
              'Accuracy builds your streak multiplier and adds +2s per consecutive match.',
              'Difficulty scales from 2 tiles up to 6 tiles as your streak grows.',
            ]}
          />
        )}
      </section>

      <FocusArenaOverlay
        open={focusMode && phase === 'playing' && Boolean(round)}
        activeMode="blitz"
        score={score}
        streak={streak}
        multiplier={multiplier}
        timeLeft={timeLeft}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setSoundMuted(next);
          setMuted(next);
        }}
        canHint={false}
        onEndGame={handleEndGame}
        onExit={handleExitFocus}
        bottomBar={
          bonusFlash ? (
            <div
              data-testid="blitz-bonus-flash"
              className={`text-center font-mono text-xs font-semibold ${
                bonusFlashVariant === 'loss' ? 'ct-drop-down text-pigment-red' : 'text-pigment-green'
              }`}
              role="status"
            >
              {bonusFlash}
            </div>
          ) : null
        }
      >
        {round && (
          <div className="sb-play-surface touch-none overscroll-none w-full flex-1 flex flex-col">
            <Board2DLite
              round={round}
              outcome={outcome}
              selectedTileId={selectedTileId}
              pressedTileId={pressedTileId}
              streak={streak}
              disabled={busy}
              focusMode={true}
              onSelectTile={handleSelectTile}
            />
          </div>
        )}
      </FocusArenaOverlay>
    </AppShell>
  );
}
