import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Play, RotateCcw, Timer, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import { startColorTileRound, submitColorTileGuess } from '../services/api.js';
import { generateLocalRound, submitLocalGuess } from '../services/colorEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { playClickSound, playMissSound, playWinSound } from '../services/sound.js';

const BLITZ_DURATION_SEC = 60;

export function BlitzPage() {
  const auth = useAuth();
  const [phase, setPhase] = useState('idle'); // 'idle' | 'playing' | 'summary'
  const [timeLeft, setTimeLeft] = useState(BLITZ_DURATION_SEC);
  const [round, setRound] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [roundsWon, setRoundsWon] = useState(0);
  const [bonusFlash, setBonusFlash] = useState('');
  const [busy, setBusy] = useState(false);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const dealNextRound = useCallback(async (currentStreak) => {
    const difficulty = currentStreak >= 6 ? 'hard' : currentStreak >= 2 ? 'medium' : 'easy';
    try {
      const apiRound = await startColorTileRound({ mode: 'blitz', difficulty });
      if (phaseRef.current === 'playing') setRound(apiRound);
    } catch {
      const local = generateLocalRound({ mode: 'blitz', difficulty });
      if (phaseRef.current === 'playing') setRound(local);
    }
  }, []);

  const startBlitz = async () => {
    playClickSound();
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRoundsPlayed(0);
    setRoundsWon(0);
    setBonusFlash('');
    setTimeLeft(BLITZ_DURATION_SEC);
    setPhase('playing');
    phaseRef.current = 'playing';
    trackEvent('blitz_started', { duration_sec: BLITZ_DURATION_SEC });
    await dealNextRound(0);
  };

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setPhase('summary');
          phaseRef.current = 'summary';
          unlockActionAds({ trigger: 'blitz_completed' });
          requestInterRunBreak();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'summary') {
      trackEvent('blitz_completed', {
        score,
        rounds_played: roundsPlayed,
        rounds_won: roundsWon,
        best_streak: bestStreak,
      });
    }
  }, [phase, score, roundsPlayed, roundsWon, bestStreak]);

  const handleSelectTile = async (tileId) => {
    if (phase !== 'playing' || !round || busy) return;
    setBusy(true);
    try {
      const res = round.isLocal
        ? submitLocalGuess(round.roundId, tileId, { streak })
        : await submitColorTileGuess(round.roundId, { tileId });

      if (!res.gameOver) {
        playMissSound();
        setRoundsPlayed((p) => p + 1);
        setStreak(0);
        setBonusFlash('Miss! Next round…');
        await dealNextRound(0);
        return;
      }

      setRoundsPlayed((p) => p + 1);
      if (res.correct) {
        const nextStreak = streak + 1;
        playWinSound(nextStreak);
        setScore((p) => p + (res.pointsAwarded || 0));
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setRoundsWon((w) => w + 1);
        if (nextStreak >= 2) {
          setTimeLeft((t) => t + 2);
          setBonusFlash(`+${res.pointsAwarded || 0} pts · +2s streak bonus!`);
        } else {
          setBonusFlash(`+${res.pointsAwarded || 0} pts!`);
        }
        await dealNextRound(nextStreak);
      } else {
        playMissSound();
        setStreak(0);
        setBonusFlash('Missed! Keep moving…');
        await dealNextRound(0);
      }
    } catch (err) {
      if (err?.code === 'TOO_FAST' || err?.status === 422) {
        setBonusFlash('Hold on — too fast! Try again.');
      } else {
        setBonusFlash(err?.message || 'Unable to submit guess.');
      }
    } finally {
      setBusy(false);
    }
  };

  const accuracy = roundsPlayed > 0 ? Math.round((roundsWon / roundsPlayed) * 100) : 0;

  return (
    <AppShell
      routeKey="blitz"
      contentGroup="color_tile_blitz"
      auth={auth}
      localSessionStats={{ score, streak: bestStreak }}
    >
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
              60s Blitz Time Attack
            </h1>
            <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
              Instant transitions. Build a streak of 2+ for <strong className="text-paper-ink dark:text-graphite-ink">+2s</strong> time bonuses.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                <Timer className="h-3 w-3" aria-hidden="true" /> Clock
              </div>
              <div
                data-testid="blitz-timer"
                className={`font-mono text-base font-bold tabular-nums ${
                  timeLeft <= 10 && phase === 'playing' ? 'text-pigment-red' : ''
                }`}
              >
                {timeLeft}s
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Score
              </div>
              <div className="font-mono text-base font-bold tabular-nums" data-testid="blitz-score">
                {score}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                <Flame className="h-3 w-3 text-pigment-red" aria-hidden="true" /> Streak
              </div>
              <div className="font-mono text-base font-bold tabular-nums">{streak}</div>
            </div>
          </div>
        </div>

        {phase === 'idle' && (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-surface dark:bg-graphite-surface border border-paper-border dark:border-graphite-border">
              <Zap className="h-6 w-6 text-amber-500" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold">Ready for 60 seconds of pure RGB speed?</h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
              Difficulty scales automatically from Easy (2 tiles) to Hard (6 tiles) as your streak grows. Every consecutive match adds +2s.
            </p>
            <button
              type="button"
              onClick={startBlitz}
              data-testid="start-blitz-btn"
              className="inline-flex items-center gap-2 rounded-xl bg-paper-ink dark:bg-graphite-ink px-6 py-3 text-sm font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start 60s Blitz</span>
            </button>
          </div>
        )}

        {phase === 'playing' && round && (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-paper-border dark:border-graphite-border">
              <span className="font-semibold capitalize">{round.difficulty} · {round.tiles.length} tiles</span>
              {bonusFlash && (
                <span className="font-mono font-semibold text-pigment-green" role="status">
                  {bonusFlash}
                </span>
              )}
            </div>
            <Board2DLite
              round={round}
              disabled={busy}
              onSelectTile={handleSelectTile}
            />
          </div>
        )}

        {phase === 'summary' && (
          <div
            data-testid="blitz-summary-card"
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-6 space-y-5"
          >
            <div className="text-center space-y-1">
              <h2 className="font-display text-2xl font-bold">Time&apos;s Up — Blitz Summary</h2>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                Instant-transition speed run results
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Final Score</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{score}</div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Rounds Won</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {roundsWon}/{roundsPlayed}
                </div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Accuracy</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{accuracy}%</div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
                <div className="text-xs text-paper-muted dark:text-graphite-muted">Best Streak</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{bestStreak}</div>
              </div>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={startBlitz}
                className="inline-flex items-center gap-2 rounded-xl bg-paper-ink dark:bg-graphite-ink px-5 py-2.5 text-xs font-semibold text-paper-card dark:text-graphite-bg"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Play Blitz Again</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
