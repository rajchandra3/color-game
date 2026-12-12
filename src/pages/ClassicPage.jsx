import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Layers, Sparkles, ArrowRight, RotateCcw } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { StudioStageSkeleton } from '../components/Skeletons.jsx';
import { StudioCanvas3D } from '../components/StudioCanvas3D.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../hooks/useTheme.js';
import { isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import { requestColorTileHint, startColorTileRound, submitColorTileGuess } from '../services/api.js';
import {
  DIFFICULTIES,
  generateLocalRound,
  requestLocalHint,
  submitLocalGuess,
} from '../services/colorEngine.js';
import { isH5AdsEnabled, requestRewardedHint, requestRewardedRevive } from '../services/h5Ads.js';
import { playClickSound, playHintSound, playMissSound, playWinSound } from '../services/sound.js';

function getInitialViewMode() {
  if (typeof window === 'undefined') return '2d';
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (reducedMotion || !isWebGLAvailable()) return '2d';
  return '3d';
}

export function ClassicPage() {
  const auth = useAuth();
  const { isDark } = useTheme();
  const [difficulty, setDifficulty] = useState('easy');
  const [viewMode, setViewMode] = useState(getInitialViewMode);
  const [round, setRound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [eliminatedIds, setEliminatedIds] = useState([]);
  const [revealedMisses, setRevealedMisses] = useState({});
  const [hintUsed, setHintUsed] = useState(false);
  const [result, setResult] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [reviveUsedForRound, setReviveUsedForRound] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;

  const startRound = useCallback(async (nextDifficulty = difficultyRef.current) => {
    setLoading(true);
    setEliminatedIds([]);
    setRevealedMisses({});
    setHintUsed(false);
    setResult(null);
    setReviveUsedForRound(false);
    setStatusNotice('');

    let nextRound;
    try {
      nextRound = await startColorTileRound({ mode: 'classic', difficulty: nextDifficulty });
    } catch {
      nextRound = generateLocalRound({ mode: 'classic', difficulty: nextDifficulty });
    }
    setRound(nextRound);
    setLoading(false);
    trackEvent('round_started', {
      mode: 'classic',
      difficulty: nextDifficulty,
      source: nextRound.isLocal ? 'local' : 'api',
    });
  }, []);

  useEffect(() => {
    startRound('easy');
  }, [startRound]);

  const handleDifficultyChange = (nextDiff) => {
    if (nextDiff === difficulty) return;
    playClickSound();
    setDifficulty(nextDiff);
    startRound(nextDiff);
  };

  const handleSelectTile = useCallback(
    async (tileId) => {
      if (!round || result || submitting) return;
      if (eliminatedIds.includes(tileId) || revealedMisses[tileId]) return;

      setSubmitting(true);
      playClickSound();
      try {
        const res = round.isLocal
          ? submitLocalGuess(round.roundId, tileId, { streak })
          : await submitColorTileGuess(round.roundId, { tileId });

        if (!res.gameOver) {
          playMissSound();
          setEliminatedIds((prev) => [...prev, tileId]);
          if (res.guessedTile) {
            setRevealedMisses((prev) => ({ ...prev, [tileId]: res.guessedTile }));
          }
          setStatusNotice(`Close! ${res.attemptsRemaining} attempt left.`);
          return;
        }

        setResult(res);
        if (res.correct) {
          playWinSound(res.streak || streak + 1);
          setScore((prev) => prev + (res.pointsAwarded || 0));
          setStreak(res.streak ?? streak + 1);
          trackEvent('round_won', {
            mode: 'classic',
            difficulty: round.difficulty,
            attempts_used: res.attemptsUsed,
            points_awarded: res.pointsAwarded,
          });
        } else {
          playMissSound();
          if (res.guessedTile) {
            setRevealedMisses((prev) => ({ ...prev, [tileId]: res.guessedTile }));
          }
          setStreak(res.streak ?? 0);
          trackEvent('round_lost', {
            mode: 'classic',
            difficulty: round.difficulty,
            attempts_used: res.attemptsUsed,
          });
        }
        unlockActionAds({ trigger: 'round_completed' });
      } catch (err) {
        setStatusNotice(err?.message || 'Unable to submit guess');
      } finally {
        setSubmitting(false);
      }
    },
    [round, result, submitting, eliminatedIds, revealedMisses, streak]
  );

  const handleHint = useCallback(
    async (source = 'free') => {
      if (!round || result || hintUsed || submitting) return;
      setSubmitting(true);
      try {
        if (source === 'rewarded_ad') {
          const adRes = await requestRewardedHint();
          if (!adRes.granted) {
            setSubmitting(false);
            return;
          }
        }
        const hintRes = round.isLocal
          ? requestLocalHint(round.roundId)
          : await requestColorTileHint(round.roundId, { source });

        playHintSound();
        setHintUsed(true);
        if (Array.isArray(hintRes.eliminatedTileIds) && hintRes.eliminatedTileIds.length > 0) {
          setEliminatedIds((prev) => Array.from(new Set([...prev, ...hintRes.eliminatedTileIds])));
        }
        if (hintRes.revealedChannel) {
          setRound((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              clue: {
                ...prev.clue,
                channels: prev.clue.channels.map((c) =>
                  c.channel === hintRes.revealedChannel.channel
                    ? { ...c, showPercentage: true, percentage: hintRes.revealedChannel.percentage }
                    : c
                ),
              },
            };
          });
        }
        trackEvent('hint_used', { mode: 'classic', difficulty: round.difficulty, source });
      } catch (err) {
        setStatusNotice(err?.message || 'Hint unavailable');
      } finally {
        setSubmitting(false);
      }
    },
    [round, result, hintUsed, submitting]
  );

  const handleRewardedRevive = async () => {
    if (!result || result.correct || reviveUsedForRound || streak < 5) return;
    const adRes = await requestRewardedRevive({ streak });
    if (adRes.granted) {
      setReviveUsedForRound(true);
      setStreak((prev) => Math.max(prev, 5));
      setStatusNotice('Streak revived! Play the next round to keep climbing.');
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('dialog[open]')) return;

      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const tile = round?.tiles?.[idx];
        if (tile) handleSelectTile(tile.id);
      } else if (e.key === 'h' || e.key === 'H') {
        handleHint('free');
      } else if ((e.key === 'Enter' || e.key === ' ') && result) {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        startRound(difficulty);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [round, result, difficulty, handleSelectTile, handleHint, startRound]);

  const multiplier = Math.min(2.0, 1 + Math.max(0, streak) * 0.1).toFixed(1);
  const attemptsUsed = Object.keys(revealedMisses).length;
  const attemptsRemaining = round ? Math.max(0, round.maxAttempts - attemptsUsed) : 0;

  return (
    <AppShell
      routeKey="classic"
      contentGroup="color_tile_classic"
      auth={auth}
      localSessionStats={{ score, streak }}
    >
      <section className="space-y-4">
        {/* Arena Header & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
              3D Color Studio
            </h1>
            <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
              Read the Red, Green, and Blue mixture and pick the exact matching tile.
            </p>
          </div>

          {/* Score & Streak HUD */}
          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Score
              </div>
              <div className="font-mono text-sm font-bold tabular-nums" data-testid="classic-score">
                {score}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Streak ({multiplier}x)
              </div>
              <div className="font-mono text-sm font-bold tabular-nums" data-testid="classic-streak">
                {streak}
              </div>
            </div>
          </div>
        </div>

        {/* Difficulty + 3D/2D Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Difficulty level">
            {Object.values(DIFFICULTIES).map((d) => {
              const active = difficulty === d.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => handleDifficultyChange(d.key)}
                  data-testid={`difficulty-${d.key}`}
                  aria-pressed={active}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                      : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                  }`}
                >
                  {d.label} ({d.tileCount})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
              data-testid="view-mode-toggle"
              className="inline-flex items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink"
            >
              {viewMode === '3d' ? (
                <>
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>2D Lite</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D Studio</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Stage */}
        {loading || !round ? (
          <StudioStageSkeleton tileCount={DIFFICULTIES[difficulty]?.tileCount || 4} />
        ) : (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-paper-border dark:border-graphite-border">
              <div className="flex items-center gap-2 text-xs font-medium text-paper-muted dark:text-graphite-muted">
                <span className="capitalize font-semibold text-paper-ink dark:text-graphite-ink">
                  {round.difficulty} Mode
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {result ? 'Round complete' : `${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining`}
                </span>
              </div>
              {statusNotice && (
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400" role="status">
                  {statusNotice}
                </span>
              )}
            </div>

            {viewMode === '3d' ? (
              <StudioCanvas3D
                round={round}
                isDark={isDark}
                eliminatedIds={eliminatedIds}
                revealedMisses={revealedMisses}
                winnerTileId={result?.revealedAnswer?.tileId || null}
                disabled={submitting || Boolean(result)}
                onSelectTile={handleSelectTile}
                onFallback2D={() => setViewMode('2d')}
              />
            ) : (
              <Board2DLite
                round={round}
                eliminatedIds={eliminatedIds}
                revealedMisses={revealedMisses}
                winnerTileId={result?.revealedAnswer?.tileId || null}
                disabled={submitting || Boolean(result)}
                onSelectTile={handleSelectTile}
              />
            )}

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-paper-border dark:border-graphite-border">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(result) || hintUsed || submitting}
                  onClick={() => handleHint('free')}
                  data-testid="hint-btn"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink disabled:opacity-45 disabled:cursor-not-allowed hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{hintUsed ? '50/50 Used' : '50/50 Hint (H)'}</span>
                </button>

                {isH5AdsEnabled() && !result && !hintUsed && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleHint('rewarded_ad')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    Watch Ad for Hint
                  </button>
                )}
              </div>

              {result ? (
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    data-testid="round-result-banner"
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      result.correct
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-pigment-red/15 text-pigment-red'
                    }`}
                  >
                    {result.correct
                      ? `Matched! +${result.pointsAwarded} pts (${result.revealedAnswer?.hex})`
                      : `Missed — target was ${result.revealedAnswer?.hex} (${result.revealedAnswer?.percentage?.r}%/${result.revealedAnswer?.percentage?.g}%/${result.revealedAnswer?.percentage?.b}%)`}
                  </div>

                  {isH5AdsEnabled() && !result.correct && streak >= 5 && !reviveUsedForRound && (
                    <button
                      type="button"
                      onClick={handleRewardedRevive}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Revive Streak
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => startRound(difficulty)}
                    data-testid="next-round-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                  >
                    <span>Next Round</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <span className="text-xs text-paper-muted dark:text-graphite-muted">
                  Keys <kbd className="font-mono">1-{round.tiles.length}</kbd> to pick · <kbd className="font-mono">H</kbd> hint
                </span>
              )}
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
