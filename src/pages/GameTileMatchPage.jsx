import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Compass,
  Droplets,
  Eye,
  Feather,
  Flame,
  Gem,
  Grid2x2,
  Leaf,
  Moon,
  Music,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  TILE_MATCH_MODES,
  computeMatchScore,
  computeStarRating,
  createMatchDeck,
  evaluateMatchPair,
  getTileMatchMode,
} from '../services/games/tileMatchEngine.js';
import { playCardFlipSound, playClickSound, playWinSound } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const ICON_COMPONENTS = {
  Sun,
  Moon,
  Flame,
  Leaf,
  Droplets,
  Zap,
  Compass,
  Feather,
  Gem,
  Anchor,
  Music,
  Sparkles,
};

function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`;
}

export function GameTileMatchPage({ initialMode = 'standard', initialDeck = null }) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();

  const [mode, setMode] = useState(() => getTileMatchMode(initialMode).key);
  const [cards, setCards] = useState(() =>
    Array.isArray(initialDeck) ? initialDeck : createMatchDeck(getTileMatchMode(initialMode).key)
  );
  const [selectedIds, setSelectedIds] = useState([]);
  const [isResolving, setIsResolving] = useState(false);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboMax, setComboMax] = useState(1);
  const [hasStarted, setHasStarted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [won, setWon] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [stars, setStars] = useState(3);
  const [isNewBest, setIsNewBest] = useState(false);
  const [peekActive, setPeekActive] = useState(false);
  const [peekUsed, setPeekUsed] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['tile-match']?.score || 0
  );

  const resolveTimerRef = useRef(null);
  const peekTimerRef = useRef(null);

  const modeConfig = useMemo(() => getTileMatchMode(mode), [mode]);
  const matchedPairs = useMemo(() => Math.floor(cards.filter((c) => c.matched).length / 2), [cards]);

  useEffect(() => {
    return () => {
      if (resolveTimerRef.current) clearTimeout(resolveTimerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasStarted || won) return undefined;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasStarted, won]);

  const startNewBoard = useCallback((nextMode = mode, customDeck = null) => {
    if (resolveTimerRef.current) {
      clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    const resolved = getTileMatchMode(nextMode);
    setMode(resolved.key);
    setCards(Array.isArray(customDeck) ? customDeck : createMatchDeck(resolved.key));
    setSelectedIds([]);
    setIsResolving(false);
    setMoves(0);
    setCombo(0);
    setComboMax(1);
    setHasStarted(false);
    setElapsedSec(0);
    setWon(false);
    setFinalScore(0);
    setStars(3);
    setIsNewBest(false);
    setPeekActive(false);
    setPeekUsed(false);
  }, [mode]);

  const handleModeChange = (nextMode) => {
    if (nextMode === mode && !won) return;
    playClickSound();
    startNewBoard(nextMode);
  };

  const handleRestart = () => {
    playClickSound();
    startNewBoard(mode);
  };

  const handleCardClick = (cardId) => {
    if (won || isResolving || peekActive) return;
    if (selectedIds.includes(cardId)) return;

    const targetCard = cards.find((c) => c.id === cardId);
    if (!targetCard || targetCard.matched) return;

    if (!hasStarted) {
      setHasStarted(true);
      trackEvent('game_started', { game_id: 'tile-match', mode });
    }

    if (selectedIds.length === 0) {
      playCardFlipSound(false, 1);
      setSelectedIds([cardId]);
      return;
    }

    if (selectedIds.length === 1) {
      const firstId = selectedIds[0];
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setSelectedIds([firstId, cardId]);

      const evalRes = evaluateMatchPair(cards, firstId, cardId);
      if (evalRes.matched) {
        const nextCombo = combo + 1;
        const nextComboMax = Math.max(comboMax, nextCombo);
        setCombo(nextCombo);
        setComboMax(nextComboMax);
        setCards(evalRes.cards);
        setSelectedIds([]);
        playCardFlipSound(true, nextCombo);

        if (evalRes.isWin) {
          const score = computeMatchScore({
            pairs: modeConfig.pairs,
            moves: nextMoves,
            comboMax: nextComboMax,
            elapsedSec,
            mode,
          });
          const earnedStars = computeStarRating(nextMoves, modeConfig.pairs);
          setWon(true);
          setFinalScore(score);
          setStars(earnedStars);
          playWinSound(nextComboMax);

          const res = recordGameResult({
            gameId: 'tile-match',
            score,
            label: `${score} pts`,
            xpEarned: 15,
          });
          setIsNewBest(Boolean(res?.isNewBest));
          setBestScore(res?.profile?.bestScores?.['tile-match']?.score || score);

          unlockActionAds({ trigger: 'tile_match_won' });
          requestInterRunBreak();
          trackEvent('game_completed', {
            game_id: 'tile-match',
            mode,
            score,
            moves: nextMoves,
            stars: earnedStars,
            elapsed_sec: elapsedSec,
            combo_max: nextComboMax,
          });
        }
      } else {
        playCardFlipSound(false, 1);
        setIsResolving(true);
        setCombo(0);
        resolveTimerRef.current = window.setTimeout(() => {
          setSelectedIds([]);
          setIsResolving(false);
          resolveTimerRef.current = null;
        }, 650);
      }
    }
  };

  const handlePeek = async () => {
    if (won || peekActive || peekUsed) return;
    playClickSound();
    const adRes = await rewarded.runRewardedVideo({
      placement: 'tile_peek',
      streak: combo,
    });
    if (!adRes?.granted) return;

    setPeekUsed(true);
    setPeekActive(true);
    trackEvent('tile_match_peek_used', { mode });
    if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    peekTimerRef.current = window.setTimeout(() => {
      setPeekActive(false);
      peekTimerRef.current = null;
    }, 2000);
  };

  return (
    <AppShell
      routeKey="game-tile-match"
      contentGroup="study_break_tile_match"
      auth={auth}
      localSessionStats={{ score: won ? finalScore : bestScore, streak: combo }}
      showVaultRail={false}
    >
      <div className="space-y-4">
        <section className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-5 space-y-4">
          {/* Compact Header + Mode Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <Grid2x2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight">Tile Match</h1>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Flip matching geometric pairs and chain combos
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Board size modes">
              {Object.values(TILE_MATCH_MODES).map((m) => {
                const active = m.key === mode;
                return (
                  <button
                    key={m.key}
                    type="button"
                    data-testid={`tile-match-mode-${m.key}`}
                    onClick={() => handleModeChange(m.key)}
                    aria-pressed={active}
                    className={`min-h-[34px] rounded-xl px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                        : 'border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* HUD Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Pairs</div>
              <div data-testid="tile-match-pairs" className="font-mono text-sm font-bold tabular-nums">
                {matchedPairs} / {modeConfig.pairs}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Moves</div>
              <div data-testid="tile-match-moves" className="font-mono text-sm font-bold tabular-nums">
                {moves}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Combo</div>
              <div
                data-testid="tile-match-combo"
                className={`font-mono text-sm font-bold tabular-nums ${
                  combo >= 2 ? 'text-amber-600 dark:text-amber-400' : ''
                }`}
              >
                {combo > 1 ? `${combo}x Streak` : `${combo}x`}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Timer className="h-3 w-3" aria-hidden="true" />
                <span>Time</span>
              </div>
              <div data-testid="tile-match-timer" className="font-mono text-sm font-bold tabular-nums">
                {formatDuration(elapsedSec)}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Trophy className="h-3 w-3 text-amber-500" aria-hidden="true" />
                <span>Best</span>
              </div>
              <div data-testid="tile-match-best" className="font-mono text-sm font-bold tabular-nums">
                {bestScore > 0 ? `${bestScore} pts` : '—'}
              </div>
            </div>
          </div>

          {/* Card Grid */}
          <div
            data-testid="tile-match-grid"
            className={`grid ${modeConfig.gridClass} gap-2 sm:gap-3`}
          >
            {cards.map((card, idx) => {
              const isSelected = selectedIds.includes(card.id);
              const isRevealed = card.matched || isSelected || peekActive;
              const IconComp = ICON_COMPONENTS[card.icon] || Sparkles;

              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`tile-match-card-${idx}`}
                  data-pair-key={card.pairKey}
                  data-revealed={isRevealed ? 'true' : 'false'}
                  disabled={card.matched}
                  onClick={() => handleCardClick(card.id)}
                  aria-label={
                    isRevealed
                      ? `${card.label} tile${card.matched ? ', matched' : ''}`
                      : `Tile ${idx + 1}, face down`
                  }
                  aria-pressed={isRevealed}
                  style={
                    isRevealed
                      ? {
                          backgroundColor: card.bgTint,
                          borderColor: card.matched ? card.color : undefined,
                        }
                      : undefined
                  }
                  className={`group relative flex min-h-[76px] sm:min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-2 py-2.5 text-center transition-all duration-200 select-none ${
                    isRevealed
                      ? `sb-flip-card ${
                          card.matched
                            ? 'opacity-90 shadow-sm'
                            : 'border-paper-ink/40 dark:border-graphite-ink/40 shadow-md scale-[1.01]'
                        }`
                      : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 hover:-translate-y-0.5 active:translate-y-0'
                  }`}
                >
                  {isRevealed ? (
                    <>
                      <IconComp
                        className="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
                        style={{ color: card.color }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-paper-ink dark:text-graphite-ink">
                        {card.label}
                      </span>
                    </>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid grid-cols-2 gap-1.5 opacity-45 group-hover:opacity-75 transition-opacity"
                    >
                      <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                      <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                      <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                      <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Win Celebration Card */}
          {won && (
            <div
              data-testid="tile-match-win-card"
              role="status"
              className="sb-tile-pop rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300">
                      Board Cleared!
                    </span>
                    {isNewBest && (
                      <span
                        data-testid="tile-match-new-best"
                        className="rounded-full bg-amber-500 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                      >
                        NEW BEST!
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-paper-muted dark:text-graphite-muted">
                    {finalScore} pts · {moves} moves · {formatDuration(elapsedSec)} · {comboMax}x max combo · +15 XP
                  </p>
                </div>

                <div
                  data-testid="tile-match-stars"
                  aria-label={`${stars} out of 3 stars`}
                  className="flex items-center gap-1"
                >
                  {[1, 2, 3].map((idx) => (
                    <Star
                      key={idx}
                      className={`h-5 w-5 ${
                        idx <= stars
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-paper-border dark:text-graphite-border'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tile-match-play-again-btn"
                  onClick={handleRestart}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-paper-border dark:border-graphite-border">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="tile-match-peek-btn"
                onClick={handlePeek}
                disabled={won || peekActive || peekUsed}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 disabled:opacity-45 disabled:cursor-not-allowed hover:bg-amber-500/15 transition-colors"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{peekActive ? 'Peeking…' : peekUsed ? 'Peek Used' : '2s Peek (Reward)'}</span>
              </button>

              <button
                type="button"
                data-testid="tile-match-restart-btn"
                onClick={handleRestart}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Board</span>
              </button>
            </div>

            <span className="text-xs text-paper-muted dark:text-graphite-muted">
              Match pairs back-to-back to stack your combo multiplier
            </span>
          </div>
        </section>

        {/* Cross-game chill strip */}
        <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-paper-muted dark:text-graphite-muted">
            Switch Study Break game:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <a href="/" className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40">
              All Games
            </a>
            <a href="/color-tile/" className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40">
              Color Tile 3D
            </a>
            <a href="/games/2048/" className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40">
              2048 Chill
            </a>
            <a href="/games/memory-pulse/" className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40">
              Memory Pulse
            </a>
            <a href="/games/reaction-tap/" className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-semibold hover:border-paper-ink/40">
              Reaction Tap
            </a>
          </div>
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
