import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Film,
  Maximize2,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent, trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  GRID_SIZE,
  cloneTileState,
  createTileState,
  getBoardFromTiles,
  getHighestTile,
  getTileClassName,
  getTileTier,
  hasMovesRemaining,
  moveTileState,
} from '../services/games/game2048Engine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { isSoundMuted, playClickSound, playLossSound, playSlideSound, playWinSound } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_2048_best';
const MILESTONE_TILES = [256, 512, 1024, 2048];

const CROSS_GAMES = [
  { id: 'hub', label: 'All Games', href: '/' },
  { id: 'snake-zen', label: 'Snake Zen', href: '/games/snake-zen/' },
  { id: 'word-sprint', label: 'Word Sprint', href: '/games/word-sprint/' },
  { id: 'color-tile', label: 'Color Tile', href: '/color-tile/' },
  { id: 'block-fit', label: 'Block Fit', href: '/games/block-fit/' },
  { id: 'tile-match', label: 'Tile Match', href: '/games/tile-match/' },
  { id: 'memory-pulse', label: 'Memory Pulse', href: '/games/memory-pulse/' },
  { id: 'reaction-tap', label: 'Reaction Tap', href: '/games/reaction-tap/' },
];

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
    const raw = profile?.bestScores?.['2048'];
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

export function Game2048Page() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [tileState, setTileState] = useState(() => createTileState());
  const [score, setScore] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [history, setHistory] = useState(null);
  const [freeUndoUsed, setFreeUndoUsed] = useState(false);
  const [won2048, setWon2048] = useState(false);
  const [keepPlaying, setKeepPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [nudgeDir, setNudgeDir] = useState('');
  const [deltaBurst, setDeltaBurst] = useState({ tick: 0, value: 0 });
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('milestone');
  const [statusNotice, setStatusNotice] = useState('');

  const touchStartRef = useRef(null);
  const gameOverRecordedRef = useRef(false);
  const runStartRef = useRef(Date.now());
  const movesCountRef = useRef(0);
  const celebratedMilestonesRef = useRef(new Set());
  const nudgeTimerRef = useRef(null);
  const moveRef = useRef(null);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;

  const board = getBoardFromTiles(tileState.tiles);
  const maxTile = getHighestTile(board);

  useEffect(() => {
    trackGameStarted({ gameId: '2048', mode: 'standard', restart: false });
    return () => {
      if (nudgeTimerRef.current) window.clearTimeout(nudgeTimerRef.current);
    };
  }, []);

  const triggerBoardNudge = useCallback((dir) => {
    if (nudgeTimerRef.current) window.clearTimeout(nudgeTimerRef.current);
    setNudgeDir(dir);
    nudgeTimerRef.current = window.setTimeout(() => {
      setNudgeDir('');
      nudgeTimerRef.current = null;
    }, 220);
  }, []);

  const handleNewGame = useCallback(() => {
    playClickSound();
    setTileState(createTileState());
    setScore(0);
    setHistory(null);
    setFreeUndoUsed(false);
    setWon2048(false);
    setKeepPlaying(false);
    setGameOver(false);
    setIsNewBest(false);
    setNudgeDir('');
    setDeltaBurst({ tick: 0, value: 0 });
    setStatusNotice('');
    setHasStarted(true);
    setIsPaused(false);
    gameOverRecordedRef.current = false;
    runStartRef.current = Date.now();
    movesCountRef.current = 0;
    celebratedMilestonesRef.current = new Set();
    resetExitPreference();
    enterFullscreen();
    trackGameStarted({ gameId: '2048', mode: 'standard', restart: true });
  }, [enterFullscreen, resetExitPreference]);

  const handleStartFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
  }, [enterFullscreen]);

  const handleExitFullscreen = useCallback(() => {
    if (hasStartedRef.current && !gameOver) {
      setIsPaused(true);
    }
    exitFullscreen();
  }, [exitFullscreen, gameOver]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
  }, [enterFullscreen]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    setTileState(createTileState());
    setScore(0);
    setHistory(null);
    setFreeUndoUsed(false);
    setWon2048(false);
    setKeepPlaying(false);
    setGameOver(false);
    setHasStarted(false);
    setIsPaused(false);
    setIsNewBest(false);
    setNudgeDir('');
    setDeltaBurst({ tick: 0, value: 0 });
    setStatusNotice('');
    gameOverRecordedRef.current = false;
    runStartRef.current = Date.now();
    movesCountRef.current = 0;
    celebratedMilestonesRef.current = new Set();
    exitFullscreen();
  }, [exitFullscreen]);

  const applyMove = useCallback(
    (dir) => {
      if (!isFullscreenRef.current || isPausedRef.current) return false;
      if (gameOver) return false;
      if (won2048 && !keepPlaying) return false;

      const res = moveTileState(tileState, dir);
      if (!res.moved) {
        triggerBoardNudge(dir);
        return false;
      }

      const prevSnapshot = { tileState: cloneTileState(tileState), score };
      const nextScore = score + res.scoreDelta;
      const nextBoard = res.board;
      const highest = getHighestTile(nextBoard);
      const maxMergedVal = res.mergedCells.reduce((acc, cell) => Math.max(acc, cell.value), 0);

      movesCountRef.current += 1;
      requestAutoFullscreen();
      setHistory(prevSnapshot);
      setTileState(res.state);
      setScore(nextScore);
      setStatusNotice('');

      if (res.scoreDelta > 0) {
        setDeltaBurst((prev) => ({ tick: prev.tick + 1, value: res.scoreDelta }));
      }

      let beatBestThisMove = false;
      if (nextScore > bestScore) {
        beatBestThisMove = true;
        setBestScore(nextScore);
        persistBestScore(nextScore);
        setIsNewBest(true);
        recordGameResult({
          gameId: '2048',
          score: nextScore,
          label: `${nextScore} pts (${highest})`,
          xpEarned: 0,
          incrementSession: false,
        });
      }

      if (!isSoundMuted()) {
        playSlideSound(res.mergedCells.length > 0, getTileTier(maxMergedVal));
      }

      for (const m of MILESTONE_TILES) {
        if (highest >= m && !celebratedMilestonesRef.current.has(m)) {
          celebratedMilestonesRef.current.add(m);
          setBurstVariant(m >= 2048 ? 'win' : 'milestone');
          setBurstTick((t) => t + 1);
        }
      }

      if (!won2048 && highest >= 2048) {
        setWon2048(true);
        playWinSound(3);
        trackEvent('game_2048_tile_reached', { score: nextScore, tile: highest });
      }

      if (!hasMovesRemaining(nextBoard)) {
        setGameOver(true);
        playLossSound();
        unlockActionAds({ trigger: 'game_2048_over' });
        requestInterRunBreak();
        if (!gameOverRecordedRef.current) {
          gameOverRecordedRef.current = true;
          const rec = recordGameResult({
            gameId: '2048',
            score: nextScore,
            label: `${nextScore} pts (${highest})`,
            xpEarned: 15,
            incrementSession: true,
          });
          const finalNewBest = Boolean(isNewBest || beatBestThisMove || rec?.isNewBest);
          if (finalNewBest) setIsNewBest(true);
          const durationSec = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
          trackGameCompleted({
            gameId: '2048',
            mode: 'standard',
            score: nextScore,
            durationSec,
            moves: movesCountRef.current,
            maxTile: highest,
            won: highest >= 2048,
            isNewBest: finalNewBest,
          });
        }
      }

      return true;
    },
    [
      bestScore,
      gameOver,
      isNewBest,
      keepPlaying,
      requestAutoFullscreen,
      score,
      tileState,
      triggerBoardNudge,
      won2048,
    ]
  );

  moveRef.current = applyMove;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      let dir = '';
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = 'up';
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = 'down';
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = 'left';
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = 'right';

      if (dir) {
        e.preventDefault();
        moveRef.current?.(dir);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const restoreHistory = useCallback(() => {
    if (!history) return;
    setTileState(cloneTileState(history.tileState));
    setScore(history.score);
    setHistory(null);
    setGameOver(false);
    setNudgeDir('');
  }, [history]);

  const handleFreeUndo = useCallback(() => {
    if (!history || freeUndoUsed) return;
    playClickSound();
    restoreHistory();
    setFreeUndoUsed(true);
    setStatusNotice('Free undo used — take a short break for extra undos.');
    trackEvent('game_2048_undo', { type: 'free' });
  }, [freeUndoUsed, history, restoreHistory]);

  const handleRewardedUndo = useCallback(async () => {
    if (!history) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'extra_undo',
      streak: maxTile,
    });
    if (res?.granted) {
      restoreHistory();
      setStatusNotice('Extra undo granted.');
      trackEvent('game_2048_undo', { type: 'rewarded' });
    }
  }, [history, maxTile, restoreHistory, rewarded]);

  const handleTouchStart = (e) => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    const touch = e.changedTouches?.[0] || e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;

    if (absX > absY) {
      applyMove(dx > 0 ? 'right' : 'left');
    } else {
      applyMove(dy > 0 ? 'down' : 'up');
    }
  };

  const nudgeClass = nudgeDir ? `sb-nudge-${nudgeDir}` : '';

  return (
    <AppShell
      routeKey="game-2048"
      contentGroup="study_break_2048"
      gameId="2048"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: maxTile }}
    >
      <div className="space-y-4">
        <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          {/* Compact Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div>
              <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
                2048 Chill
              </h1>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                Slide ceramic tiles to merge matching numbers toward 2048.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <div
                  key={`score-bump-${deltaBurst.tick}`}
                  data-testid="score-2048-badge"
                  className={`rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center ${
                    deltaBurst.tick > 0 ? 'sb-score-bump' : ''
                  }`}
                >
                  <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                    Score
                  </div>
                  <div className="font-mono text-sm font-medium tabular-nums">{score}</div>
                </div>
                {deltaBurst.tick > 0 && (
                  <span
                    key={`delta-${deltaBurst.tick}`}
                    data-testid="score-delta-2048"
                    className="pointer-events-none absolute -top-3 right-0 rounded-full bg-emerald-700 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white sb-float-delta"
                  >
                    +{deltaBurst.value}
                  </span>
                )}
              </div>

              <div
                data-testid="best-2048-badge"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Best
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{bestScore}</div>
              </div>

              <div
                data-testid="max-tile-2048-badge"
                className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  High tile
                </div>
                <div className="font-mono text-sm font-medium tabular-nums text-amber-800 dark:text-amber-300">
                  {maxTile}
                </div>
              </div>
            </div>
          </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!freeUndoUsed ? (
              <button
                type="button"
                disabled={!history || (won2048 && !keepPlaying)}
                onClick={handleFreeUndo}
                data-testid="undo-2048-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink disabled:opacity-45 disabled:cursor-not-allowed hover:border-paper-ink/40 transition-colors"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Undo (1)</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!history || (won2048 && !keepPlaying)}
                onClick={handleRewardedUndo}
                data-testid="rewarded-undo-2048-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 disabled:opacity-45 disabled:cursor-not-allowed hover:bg-amber-500/15 transition-colors"
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Extra Undo</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNewGame}
              data-testid="new-run-2048-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3.5 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Run</span>
            </button>

            <button
              type="button"
              onClick={handleResumeFullscreen}
              data-testid="2048-fullscreen-btn"
              aria-label="Enter fullscreen"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fullscreen</span>
            </button>
          </div>

          {statusNotice && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300" role="status">
              {statusNotice}
            </span>
          )}
        </div>

        <GamePlayArena
          active={isFullscreen}
          requireFullscreen={true}
          paused={isPaused && !gameOver}
          ended={gameOver}
          overlayControls={true}
          title="2048 Chill"
          musicMood="chill"
          musicPlaying={isFullscreen && !isPaused && !gameOver}
          metrics={[
            { label: 'Score', value: score, accent: true },
            { label: 'Max', value: maxTile },
          ]}
          headerActions={
            isFullscreen ? (
              !freeUndoUsed ? (
                <button
                  type="button"
                  disabled={!history || (won2048 && !keepPlaying)}
                  onClick={handleFreeUndo}
                  data-testid="arena-undo-2048-btn"
                  className="inline-flex h-9 md:h-8 items-center gap-1 rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm md:bg-paper-surface md:dark:bg-graphite-surface md:backdrop-blur-none md:shadow-none px-3 md:px-2.5 py-1 text-xs font-semibold text-paper-ink dark:text-graphite-ink disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!history || (won2048 && !keepPlaying)}
                  onClick={handleRewardedUndo}
                  data-testid="arena-rewarded-undo-2048-btn"
                  className="inline-flex h-9 md:h-8 items-center gap-1 rounded-full md:rounded-lg border border-amber-500/40 bg-amber-500/15 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none px-3 md:px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Film className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undo+</span>
                </button>
              )
            ) : null
          }
          onStartFullscreen={handleStartFullscreen}
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          controls={
            <div
              data-testid="2048-dpad-controls"
              className={`flex flex-col items-center gap-2 pt-1 ${isFullscreen ? 'pointer-events-auto md:hidden' : ''}`}
            >
              <div className="grid grid-cols-3 gap-1.5 w-[156px]">
                <div />
                <button
                  type="button"
                  onClick={() => applyMove('up')}
                  data-testid="dpad-up"
                  aria-label="Move tiles up"
                  className={`inline-flex items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                    isFullscreen ? 'h-10 bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'h-11 bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => applyMove('left')}
                  data-testid="dpad-left"
                  aria-label="Move tiles left"
                  className={`inline-flex items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                    isFullscreen ? 'h-10 bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'h-11 bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMove('down')}
                  data-testid="dpad-down"
                  aria-label="Move tiles down"
                  className={`inline-flex items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                    isFullscreen ? 'h-10 bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'h-11 bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMove('right')}
                  data-testid="dpad-right"
                  aria-label="Move tiles right"
                  className={`inline-flex items-center justify-center rounded-xl border border-paper-border/80 dark:border-graphite-border/80 text-paper-ink dark:text-graphite-ink active:scale-95 ${
                    isFullscreen ? 'h-10 bg-paper-card/55 dark:bg-graphite-card/60 backdrop-blur-md shadow-sm' : 'h-11 bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className={isFullscreen ? 'sr-only' : 'text-[11px] text-paper-muted dark:text-graphite-muted text-center'}>
                {isFullscreen ? (
                  <>
                    <span>Swipe or tap arrows</span>
                    <span className="hidden sm:block">
                      Press <kbd className="font-mono">WASD</kbd> / Arrow keys
                    </span>
                  </>
                ) : (
                  <>
                    <span>Swipe board or tap arrows</span>
                    <span className="hidden sm:block">
                      or press <kbd className="font-mono">WASD</kbd> / Arrow keys
                    </span>
                  </>
                )}
              </p>
            </div>
          }
        >
          {/* 4x4 Animated Ceramic Board inside Full-Bleed Swipe Surface */}
          <div
            onTouchStart={isFullscreen ? handleTouchStart : undefined}
            onTouchEnd={isFullscreen ? handleTouchEnd : undefined}
            style={isFullscreen ? { touchAction: 'none' } : undefined}
            className={
              isFullscreen
                ? 'relative w-full h-full flex items-center justify-center px-2 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.5rem))] pb-28 md:p-0 touch-none overscroll-none'
                : 'relative mx-auto w-full max-w-[380px]'
            }
          >
            <div className={isFullscreen ? 'relative w-[min(95vw,60dvh)] md:w-[min(92vw,58dvh)] max-w-[520px]' : 'relative w-full'}>
              <div
                data-testid="board-2048-grid"
                onTouchStart={!isFullscreen ? handleTouchStart : undefined}
                onTouchEnd={!isFullscreen ? handleTouchEnd : undefined}
                style={{ touchAction: 'none' }}
                role="grid"
                aria-label="2048 4 by 4 tile board"
                className={`sb-play-surface touch-none overscroll-none rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-bg dark:bg-graphite-bg p-1.5 sm:p-2 select-none ${nudgeClass}`}
              >
            <div className="relative aspect-square w-full">
              {/* Background Slot Grid */}
              <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
                {Array.from({ length: GRID_SIZE }).map((_, r) =>
                  Array.from({ length: GRID_SIZE }).map((__, c) => {
                    const isEmpty = board[r][c] === 0;
                    return (
                      <div key={`slot-${r}-${c}`} className="p-1">
                        <div
                          role={isEmpty ? 'gridcell' : undefined}
                          data-testid={isEmpty ? `tile-2048-${r}-${c}` : undefined}
                          data-value={isEmpty ? 0 : undefined}
                          className={`h-full w-full rounded-xl border ${getTileClassName(0)}`}
                        />
                      </div>
                    );
                  })
                )}
              </div>

              {/* GPU-Translated Tile Entities */}
              <div className="absolute inset-0 pointer-events-none">
                {tileState.tiles.map((tile) => {
                  const fontSize =
                    tile.value >= 1024
                      ? 'text-lg sm:text-xl'
                      : tile.value >= 128
                        ? 'text-xl sm:text-2xl'
                        : 'text-2xl sm:text-3xl';
                  const animClass = tile.mergedFrom
                    ? 'sb-merge-spring'
                    : tile.isNew
                      ? 'sb-spawn-in'
                      : '';
                  return (
                    <div
                      key={tile.id}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '25%',
                        height: '25%',
                        padding: '4px',
                        transform: `translate3d(${tile.col * 100}%, ${tile.row * 100}%, 0)`,
                        transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <div
                        role="gridcell"
                        data-testid={`tile-2048-${tile.row}-${tile.col}`}
                        data-value={tile.value}
                        className={`h-full w-full flex items-center justify-center rounded-xl border font-display font-medium tabular-nums ${fontSize} ${getTileClassName(tile.value)} ${animClass}`}
                      >
                        {tile.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2048 Milestone Overlay */}
          {won2048 && !keepPlaying && (
            <div
              data-testid="win-2048-overlay"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-paper-card/90 dark:bg-graphite-card/92 backdrop-blur-sm p-5 text-center"
            >
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                <span>2048 tile reached</span>
              </div>
              <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                Studio milestone
              </h2>
              <p className="text-xs text-paper-muted dark:text-graphite-muted max-w-[240px]">
                Keep merging toward 4096+ or start a fresh Warm Paper run.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setKeepPlaying(true);
                  }}
                  data-testid="keep-playing-btn"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keep Playing</span>
                </button>
                <button
                  type="button"
                  onClick={handleNewGame}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-2 text-xs font-semibold"
                >
                  <span>New Run</span>
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {gameOver && (
            <div
              data-testid="game-2048-over"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-paper-card/92 dark:bg-graphite-card/92 backdrop-blur-sm p-5 text-center"
            >
              {isNewBest && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  New personal best
                </span>
              )}
              <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                No moves left
              </h2>
              <div className="font-mono text-sm font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                {score} pts · High tile {maxTile}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {history && (
                  <button
                    type="button"
                    onClick={freeUndoUsed ? handleRewardedUndo : handleFreeUndo}
                    data-testid="gameover-undo-2048-btn"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    {freeUndoUsed ? (
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{freeUndoUsed ? 'Extra Undo' : 'Free Undo'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNewGame}
                  data-testid="play-again-2048-btn"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          )}
            </div>
          </div>
        </GamePlayArena>

          {/* Cross-Game Quick Switch */}
          <div className="pt-3 border-t border-paper-border dark:border-graphite-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-paper-muted dark:text-graphite-muted">
              More quiet games:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {CROSS_GAMES.map((g) => (
                <a
                  key={g.id}
                  href={g.href}
                  onClick={() =>
                    trackUsageAction('cross_game_clicked', {
                      from_game: '2048',
                      to_game: g.id,
                    })
                  }
                  className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
                >
                  {g.label}
                </a>
              ))}
            </div>
          </div>
        </section>

        <GameLeaderboard gameId="2048" gameName="2048 Chill" auth={auth} localBest={bestScore} />

        <HowToPlayCard
          storageKey="2048"
          title="How to play"
          goal="Slide the 4x4 grid to combine matching numbered tiles toward 2048 and beyond."
          controls={[
            { label: 'Slide tiles', value: 'Arrow keys, WASD, swipe on the grid, or tap the D-pad' },
            { label: 'Undo move', value: 'One free undo per run, plus optional extra undos' },
            { label: 'Restart', value: 'Tap New Run anytime to reset the board' },
          ]}
          tips={[
            'Anchor your highest tile in one corner and build descending values beside it.',
            'Keep the anchor edge filled so a random tile spawn cannot wedge your corner.',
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
