import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowRight,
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
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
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

export function buildTileMatchShareMoment({
  pairs,
  moves,
  elapsedSec = 0,
  comboMax = 1,
  stars = 1,
  roundNumber = 1,
  isNewBest = false,
}) {
  const safePairs = Math.max(1, Number(pairs) || 1);
  const safeMoves = Math.max(1, Number(moves) || 1);
  const perfect = safeMoves <= safePairs;
  const efficiency = Math.min(100, Math.round((safePairs / safeMoves) * 100));
  const timeText = formatDuration(elapsedSec);
  const totalCards = safePairs * 2;

  let headline;
  if (perfect) {
    headline = 'Flawless memory sweep';
  } else if (isNewBest) {
    headline = 'New personal best';
  } else if (stars >= 3) {
    headline = 'Three-star board clear';
  } else {
    headline = `Round ${roundNumber} cleared`;
  }

  let highlight;
  if (perfect) {
    highlight = `Zero misses on ${totalCards} cards in ${timeText}`;
  } else if (comboMax >= 4) {
    highlight = `${comboMax}x match streak across ${safePairs} pairs in ${safeMoves} moves`;
  } else if (efficiency >= 75) {
    highlight = `Cleared ${safePairs} pairs in ${safeMoves} moves (${efficiency}% accuracy)`;
  } else {
    highlight = `Matched all ${safePairs} pairs in ${safeMoves} moves (${timeText})`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Moves', value: `${safeMoves} (${efficiency}%)` },
      { label: 'Time', value: timeText },
      { label: 'Board', value: `${totalCards} cards` },
    ],
  };
}

export function GameTileMatchPage({ initialMode = 'standard', initialDeck = null }) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [mode, setMode] = useState(() => getTileMatchMode(initialMode).key);
  const [cards, setCards] = useState(() =>
    Array.isArray(initialDeck) ? initialDeck : createMatchDeck(getTileMatchMode(initialMode).key)
  );
  const [selectedIds, setSelectedIds] = useState([]);
  const [mismatchIds, setMismatchIds] = useState([]);
  const [justMatchedIds, setJustMatchedIds] = useState([]);
  const [isResolving, setIsResolving] = useState(false);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboMax, setComboMax] = useState(1);
  const [comboPopup, setComboPopup] = useState(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [won, setWon] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [cumulativeScore, setCumulativeScore] = useState(0);
  const [stars, setStars] = useState(3);
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [peekActive, setPeekActive] = useState(false);
  const [peekUsed, setPeekUsed] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['tile-match']?.score || 0
  );

  const resolveTimerRef = useRef(null);
  const peekTimerRef = useRef(null);
  const matchAnimTimerRef = useRef(null);
  const comboPopupTimerRef = useRef(null);

  const modeConfig = useMemo(() => getTileMatchMode(mode), [mode]);
  const matchedPairs = useMemo(() => Math.floor(cards.filter((c) => c.matched).length / 2), [cards]);

  useEffect(() => {
    return () => {
      if (resolveTimerRef.current) clearTimeout(resolveTimerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      if (matchAnimTimerRef.current) clearTimeout(matchAnimTimerRef.current);
      if (comboPopupTimerRef.current) clearTimeout(comboPopupTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasStarted || won || isPaused || !isFullscreen) return undefined;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasStarted, isFullscreen, isPaused, won]);

  const startNewBoard = useCallback((nextMode = mode, customDeck = null) => {
    if (resolveTimerRef.current) {
      clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    if (matchAnimTimerRef.current) {
      clearTimeout(matchAnimTimerRef.current);
      matchAnimTimerRef.current = null;
    }
    if (comboPopupTimerRef.current) {
      clearTimeout(comboPopupTimerRef.current);
      comboPopupTimerRef.current = null;
    }
    const resolved = getTileMatchMode(nextMode);
    setMode(resolved.key);
    setCards(Array.isArray(customDeck) ? customDeck : createMatchDeck(resolved.key));
    setSelectedIds([]);
    setMismatchIds([]);
    setJustMatchedIds([]);
    setIsResolving(false);
    setMoves(0);
    setCombo(0);
    setComboMax(1);
    setComboPopup(null);
    setHasStarted(false);
    setIsPaused(false);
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
    resetExitPreference();
    setRoundNumber(1);
    setCumulativeScore(0);
    startNewBoard(nextMode);
  };

  const handleRestart = () => {
    playClickSound();
    const wasActive = hasStarted || won || roundNumber > 1;
    resetExitPreference();
    setRoundNumber(1);
    setCumulativeScore(0);
    startNewBoard(mode);
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    if (wasActive) {
      trackGameStarted({ gameId: 'tile-match', mode, restart: true });
    }
  };

  const handleNextBoard = () => {
    playClickSound();
    resetExitPreference();
    setRoundNumber((prev) => prev + 1);
    startNewBoard(mode);
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    trackGameStarted({ gameId: 'tile-match', mode, restart: false });
  };

  const handleStartFullscreen = () => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    if (!hasStarted) {
      trackGameStarted({ gameId: 'tile-match', mode, restart: false });
    }
  };

  const handleExitFullscreen = () => {
    if (hasStarted && !won) {
      setIsPaused(true);
    }
    exitFullscreen();
  };

  const handleResumeFullscreen = () => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
  };

  const handleEndGame = () => {
    playClickSound();
    resetExitPreference();
    setRoundNumber(1);
    setCumulativeScore(0);
    startNewBoard(mode);
    exitFullscreen();
  };

  const handleCardClick = (cardId) => {
    if (!isFullscreen || isPaused || won || isResolving || peekActive) return;
    if (selectedIds.includes(cardId)) return;

    const targetCard = cards.find((c) => c.id === cardId);
    if (!targetCard || targetCard.matched) return;

    requestAutoFullscreen();

    if (!hasStarted) {
      setHasStarted(true);
      trackGameStarted({ gameId: 'tile-match', mode, restart: false });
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
        setJustMatchedIds([firstId, cardId]);
        if (matchAnimTimerRef.current) clearTimeout(matchAnimTimerRef.current);
        matchAnimTimerRef.current = window.setTimeout(() => {
          setJustMatchedIds([]);
          matchAnimTimerRef.current = null;
        }, 480);

        if (nextCombo >= 2) {
          setComboPopup({ id: `${nextMoves}-${nextCombo}`, text: `${nextCombo}x combo` });
          if (comboPopupTimerRef.current) clearTimeout(comboPopupTimerRef.current);
          comboPopupTimerRef.current = window.setTimeout(() => {
            setComboPopup(null);
            comboPopupTimerRef.current = null;
          }, 950);
        }

        playCardFlipSound(true, nextCombo);

        if (evalRes.isWin) {
          const score = computeMatchScore({
            pairs: modeConfig.pairs,
            moves: nextMoves,
            comboMax: nextComboMax,
            elapsedSec,
            mode,
          });
          const nextCumulative = cumulativeScore + score;
          const earnedStars = computeStarRating(nextMoves, modeConfig.pairs);
          setWon(true);
          setFinalScore(score);
          setCumulativeScore(nextCumulative);
          setStars(earnedStars);
          setBurstTick((t) => t + 1);
          playWinSound(nextComboMax);

          const res = recordGameResult({
            gameId: 'tile-match',
            score: nextCumulative,
            label: `${nextCumulative} pts`,
            xpEarned: 15,
          });
          const newBest = Boolean(res?.isNewBest);
          setIsNewBest(newBest);
          setBestScore(res?.profile?.bestScores?.['tile-match']?.score || nextCumulative);

          unlockActionAds({ trigger: 'tile_match_won' });
          requestInterRunBreak();
          trackGameCompleted({
            gameId: 'tile-match',
            mode,
            score: nextCumulative,
            durationSec: elapsedSec,
            moves: nextMoves,
            won: true,
            isNewBest: newBest,
            extra: {
              stars: earnedStars,
              combo_max: nextComboMax,
              round: roundNumber,
              board_score: score,
            },
          });
        }
      } else {
        playCardFlipSound(false, 1);
        setIsResolving(true);
        setMismatchIds([firstId, cardId]);
        setCombo(0);
        resolveTimerRef.current = window.setTimeout(() => {
          setSelectedIds([]);
          setMismatchIds([]);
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
      gameId="tile-match"
      auth={auth}
      localSessionStats={{ score: cumulativeScore || bestScore, streak: combo }}
      showVaultRail={false}
    >
      <div className="space-y-4">
        <section className="relative overflow-hidden rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-5 space-y-4">
          <CelebrationBurst trigger={burstTick} variant="win" />

          {/* Compact Header + Mode Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <Grid2x2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight">Tile Match</h1>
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

              <div
                data-testid="tile-match-round"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                <span>Round {roundNumber}</span>
              </div>

              <div
                data-testid="tile-match-best"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                <Trophy className="h-3 w-3 text-amber-500" aria-hidden="true" />
                <span>Best {bestScore > 0 ? `${bestScore} pts` : '—'}</span>
              </div>
            </div>
          </div>

          {/* HUD Strip (4 balanced tiles) */}
          <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-2">
            {comboPopup && (
              <div
                key={comboPopup.id}
                data-testid="tile-match-combo-popup"
                className="sb-float-delta pointer-events-none absolute left-1/2 -top-2 z-20 -translate-x-1/2 rounded-full bg-amber-600 px-3 py-0.5 font-mono text-xs font-medium text-white shadow-sm"
              >
                {comboPopup.text}
              </div>
            )}

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Pairs</div>
              <div data-testid="tile-match-pairs" className="font-mono text-sm font-medium tabular-nums">
                {matchedPairs} / {modeConfig.pairs}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Moves</div>
              <div data-testid="tile-match-moves" className="font-mono text-sm font-medium tabular-nums">
                {moves}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">Combo</div>
              <div
                data-testid="tile-match-combo"
                className={`font-mono text-sm font-medium tabular-nums ${
                  combo >= 2 ? 'text-amber-600 dark:text-amber-400' : ''
                }`}
              >
                {combo > 1 ? `${combo}x streak` : `${combo}x`}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Timer className="h-3 w-3" aria-hidden="true" />
                <span>Time</span>
              </div>
              <div data-testid="tile-match-timer" className="font-mono text-sm font-medium tabular-nums">
                {formatDuration(elapsedSec)}
              </div>
            </div>
          </div>

          {/* 3D Perspective Card Grid + Win Celebration inside GamePlayArena */}
          <GamePlayArena
            active={isFullscreen}
            requireFullscreen={true}
            paused={isPaused && !won}
            ended={won}
            overlayControls={isFullscreen}
            musicMood="chill"
            musicPlaying={isFullscreen && !isPaused && !won}
            title={roundNumber > 1 ? `Tile Match · Round ${roundNumber}` : 'Tile Match'}
            metrics={[
              { label: 'Moves', value: moves },
              { label: 'Pairs', value: `${matchedPairs}/${modeConfig.pairs}` },
            ]}
            headerActions={null}
            onStartFullscreen={handleStartFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            controls={
              isFullscreen ? (
                <div className="pointer-events-auto mx-auto flex w-full max-w-[680px] flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="tile-match-peek-btn"
                    onClick={handlePeek}
                    disabled={won || peekActive || peekUsed}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full md:rounded-xl border border-amber-500/40 bg-amber-500/15 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none px-3.5 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 disabled:opacity-45 disabled:cursor-not-allowed hover:bg-amber-500/20 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{peekActive ? 'Peeking…' : peekUsed ? 'Peek Used' : '2s Peek (Reward)'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="tile-match-restart-btn"
                    onClick={handleRestart}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full md:rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:bg-paper-surface md:dark:bg-graphite-surface md:backdrop-blur-none md:shadow-none px-3.5 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restart</span>
                  </button>
                </div>
              ) : null
            }
          >
            <div
              className={
                isFullscreen
                  ? 'w-full h-full md:h-auto md:max-w-[680px] mx-auto flex flex-col justify-center px-2.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-16 md:p-0 space-y-3'
                  : 'w-full space-y-4'
              }
            >
              <div
                data-testid="tile-match-grid"
                className={`sb-play-surface touch-none overscroll-none grid ${modeConfig.gridClass} gap-2 sm:gap-3`}
              >
                {cards.map((card, idx) => {
                  const isSelected = selectedIds.includes(card.id);
                  const isRevealed = card.matched || isSelected || peekActive;
                  const isMismatch = mismatchIds.includes(card.id);
                  const isJustMatched = justMatchedIds.includes(card.id);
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
                      className={`sb-3d-scene group relative block w-full rounded-2xl select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        mode === 'relaxed'
                          ? 'aspect-[5/4] min-h-[76px] sm:aspect-auto sm:min-h-[92px]'
                          : mode === 'flow'
                            ? isFullscreen
                              ? 'min-h-[70px] sm:min-h-[86px]'
                              : 'min-h-[64px] sm:min-h-[86px]'
                            : 'min-h-[76px] sm:min-h-[92px]'
                      } ${
                        isMismatch ? 'ct-loss-shake' : isJustMatched ? 'sb-merge-spring' : ''
                      }`}
                    >
                      <span
                        className={`sb-3d-card block relative h-full w-full ${
                          mode === 'relaxed'
                            ? 'min-h-[76px] sm:min-h-[92px]'
                            : mode === 'flow'
                              ? isFullscreen
                                ? 'min-h-[70px] sm:min-h-[86px]'
                                : 'min-h-[64px] sm:min-h-[86px]'
                              : 'min-h-[76px] sm:min-h-[92px]'
                        } ${isRevealed ? 'is-flipped' : ''}`}
                      >
                        {/* Face-down Front */}
                        <span
                          aria-hidden={isRevealed ? 'true' : undefined}
                          className="sb-3d-face flex flex-col items-center justify-center rounded-2xl border-2 border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface group-hover:border-paper-ink/40 dark:group-hover:border-graphite-ink/40 transition-colors"
                        >
                          <span
                            aria-hidden="true"
                            className="grid grid-cols-2 gap-1.5 opacity-45 group-hover:opacity-75 transition-opacity"
                          >
                            <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                            <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                            <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                            <span className="h-2 w-2 rounded-sm bg-paper-muted dark:bg-graphite-muted" />
                          </span>
                        </span>

                        {/* Revealed Symbol Face */}
                        <span
                          aria-hidden={!isRevealed ? 'true' : undefined}
                          style={{
                            backgroundColor: card.bgTint,
                            borderColor: isMismatch
                              ? '#E5484D'
                              : card.matched
                                ? card.color
                                : undefined,
                          }}
                          className={`sb-3d-face sb-3d-face-back flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-2 py-2.5 text-center ${
                            isMismatch
                              ? 'ring-2 ring-pigment-red/35 shadow-sm'
                              : card.matched
                                ? 'opacity-95 shadow-sm'
                                : 'border-paper-ink/40 dark:border-graphite-ink/40 shadow-md'
                          }`}
                        >
                          <IconComp
                            className="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
                            style={{ color: card.color }}
                            aria-hidden="true"
                          />
                          <span className="font-mono text-[11px] font-medium text-paper-ink dark:text-graphite-ink">
                            {card.label}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Win Celebration Card */}
              {won && (() => {
                const shareMoment = buildTileMatchShareMoment({
                  pairs: modeConfig.pairs,
                  moves,
                  elapsedSec,
                  comboMax,
                  stars,
                  roundNumber,
                  isNewBest,
                });
                return (
                <div
                  data-testid="tile-match-win-card"
                  role="status"
                  className="sb-tile-pop rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base sm:text-lg font-medium text-emerald-700 dark:text-emerald-300">
                          Round {roundNumber} cleared
                        </span>
                        {isNewBest && (
                          <span
                            data-testid="tile-match-new-best"
                            className="rounded-full bg-amber-600 px-2 py-0.5 font-mono text-[11px] font-medium text-white"
                          >
                            New best
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-paper-muted dark:text-graphite-muted">
                        +{finalScore} pts · Total {cumulativeScore} pts · {moves} moves · {formatDuration(elapsedSec)} · {comboMax}x max combo · +15 XP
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
                    <ShareScoreButton
                      gameId="tile-match"
                      score={cumulativeScore}
                      unit="points"
                      isNewBest={isNewBest}
                      headline={shareMoment.headline}
                      highlight={shareMoment.highlight}
                      stats={shareMoment.stats}
                      playerName={auth?.user?.name || auth?.user?.displayName || ''}
                      testId="tile-match-share-btn"
                    />
                    <button
                      type="button"
                      data-testid="tile-match-next-board-btn"
                      onClick={handleNextBoard}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                    >
                      <span>Next Board</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-testid="tile-match-play-again-btn"
                      onClick={handleRestart}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-4 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play Again</span>
                    </button>
                  </div>
                </div>
                );
              })()}
            </div>
          </GamePlayArena>
        </section>

        <GameLeaderboard gameId="tile-match" gameName="Tile Match" auth={auth} localBest={bestScore} />

        {/* How to play */}
        <HowToPlayCard
          storageKey="tile-match"
          goal="Flip cards two at a time to clear all matching symbol pairs from the board in as few moves as possible."
          controls={[
            { label: 'Flip a tile', value: 'Click or tap any face-down card to reveal its symbol' },
            { label: 'Board size', value: 'Switch between 4×3 Chill, 4×4 Classic, and 6×4 Flow at the top' },
            { label: '2s Peek', value: 'Reveal all unmatched cards for two seconds once per board' },
          ]}
          tips={[
            'Matching pairs on consecutive turns builds your streak multiplier.',
            'Solving the board in fewer moves earns up to three stars.',
          ]}
        />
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
