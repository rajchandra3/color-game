import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Film,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import {
  cloneBoard,
  createInitialBoard,
  getHighestTile,
  getTileClassName,
  getTileTier,
  hasMovesRemaining,
  moveBoard,
  spawnTile,
} from '../services/games/game2048Engine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { isSoundMuted, playClickSound, playLossSound, playSlideSound, playWinSound } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_2048_best';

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

function findSpawnedCell(beforeBoard, afterBoard) {
  for (let r = 0; r < afterBoard.length; r += 1) {
    for (let c = 0; c < afterBoard[r].length; c += 1) {
      if (beforeBoard[r][c] === 0 && afterBoard[r][c] !== 0) {
        return `${r}-${c}`;
      }
    }
  }
  return '';
}

export function Game2048Page() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();

  const [board, setBoard] = useState(() => createInitialBoard());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [history, setHistory] = useState(null);
  const [freeUndoUsed, setFreeUndoUsed] = useState(false);
  const [won2048, setWon2048] = useState(false);
  const [keepPlaying, setKeepPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [mergedKeys, setMergedKeys] = useState(() => new Set());
  const [spawnedKey, setSpawnedKey] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const touchStartRef = useRef(null);
  const gameOverRecordedRef = useRef(false);
  const moveRef = useRef(null);

  const maxTile = getHighestTile(board);

  useEffect(() => {
    trackEvent('game_started', { game: '2048' });
  }, []);

  const handleNewGame = useCallback(() => {
    playClickSound();
    setBoard(createInitialBoard());
    setScore(0);
    setHistory(null);
    setFreeUndoUsed(false);
    setWon2048(false);
    setKeepPlaying(false);
    setGameOver(false);
    setIsNewBest(false);
    setMergedKeys(new Set());
    setSpawnedKey('');
    setStatusNotice('');
    gameOverRecordedRef.current = false;
    trackEvent('game_started', { game: '2048', restart: true });
  }, []);

  const applyMove = useCallback(
    (dir) => {
      if (gameOver) return false;
      if (won2048 && !keepPlaying) return false;

      const res = moveBoard(board, dir);
      if (!res.moved) return false;

      const prevSnapshot = { board: cloneBoard(board), score };
      const nextBoard = spawnTile(res.board);
      const nextScore = score + res.scoreDelta;
      const highest = getHighestTile(nextBoard);

      const nextMerged = new Set(res.mergedCells.map((cell) => `${cell.row}-${cell.col}`));
      const maxMergedVal = res.mergedCells.reduce((acc, cell) => Math.max(acc, cell.value), 0);
      const newSpawnKey = findSpawnedCell(res.board, nextBoard);

      setHistory(prevSnapshot);
      setBoard(nextBoard);
      setScore(nextScore);
      setMergedKeys(nextMerged);
      setSpawnedKey(newSpawnKey);
      setStatusNotice('');

      if (nextScore > bestScore) {
        setBestScore(nextScore);
        persistBestScore(nextScore);
      }

      if (!isSoundMuted()) {
        playSlideSound(res.mergedCells.length > 0, getTileTier(maxMergedVal));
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
          });
          if (rec?.isNewBest) {
            setIsNewBest(true);
          }
          trackEvent('game_completed', {
            game: '2048',
            score: nextScore,
            max_tile: highest,
          });
        }
      }

      return true;
    },
    [bestScore, board, gameOver, keepPlaying, score, won2048]
  );

  moveRef.current = applyMove;

  useEffect(() => {
    const onKeyDown = (e) => {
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
    setBoard(cloneBoard(history.board));
    setScore(history.score);
    setHistory(null);
    setGameOver(false);
    setMergedKeys(new Set());
    setSpawnedKey('');
  }, [history]);

  const handleFreeUndo = useCallback(() => {
    if (!history || freeUndoUsed) return;
    playClickSound();
    restoreHistory();
    setFreeUndoUsed(true);
    setStatusNotice('Free undo used — watch a short showcase for extra undos.');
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
      setStatusNotice('Extra undo granted!');
      trackEvent('game_2048_undo', { type: 'rewarded' });
    }
  }, [history, maxTile, restoreHistory, rewarded]);

  const handleTouchStart = (e) => {
    const touch = e.changedTouches?.[0] || e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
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

  return (
    <AppShell
      routeKey="game-2048"
      contentGroup="study_break_2048"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: maxTile }}
    >
      <section className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
        {/* Compact Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
              2048 Chill
            </h1>
            <p className="text-xs text-paper-muted dark:text-graphite-muted">
              Slide ceramic tiles to merge matching numbers toward 2048.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              data-testid="score-2048-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Score
              </div>
              <div className="font-mono text-sm font-bold tabular-nums">{score}</div>
            </div>

            <div
              data-testid="best-2048-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Best
              </div>
              <div className="font-mono text-sm font-bold tabular-nums">{bestScore}</div>
            </div>

            <div
              data-testid="max-tile-2048-badge"
              className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-center"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                High Tile
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300">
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
                <span>Free Undo (1 left)</span>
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
          </div>

          {statusNotice && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300" role="status">
              {statusNotice}
            </span>
          )}
        </div>

        {/* 4x4 Ceramic Board */}
        <div className="relative mx-auto w-full max-w-[380px]">
          <div
            data-testid="board-2048-grid"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            style={{ touchAction: 'none' }}
            role="grid"
            aria-label="2048 4 by 4 tile board"
            className="grid grid-cols-4 gap-2 sm:gap-2.5 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-bg dark:bg-graphite-bg p-2.5 sm:p-3 select-none"
          >
            {board.map((row, r) =>
              row.map((val, c) => {
                const key = `${r}-${c}`;
                const isPop = mergedKeys.has(key) || spawnedKey === key;
                const fontSize =
                  val >= 1024
                    ? 'text-lg sm:text-xl'
                    : val >= 128
                      ? 'text-xl sm:text-2xl'
                      : 'text-2xl sm:text-3xl';
                return (
                  <div
                    key={key}
                    role="gridcell"
                    data-testid={`tile-2048-${r}-${c}`}
                    data-value={val}
                    className={`aspect-square flex items-center justify-center rounded-xl border font-display font-bold tabular-nums transition-colors duration-150 ${fontSize} ${getTileClassName(val)} ${
                      isPop && val > 0 ? 'sb-tile-pop' : ''
                    }`}
                  >
                    {val > 0 ? val : ''}
                  </div>
                );
              })
            )}
          </div>

          {/* 2048 Milestone Overlay */}
          {won2048 && !keepPlaying && (
            <div
              data-testid="win-2048-overlay"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-paper-card/90 dark:bg-graphite-card/92 backdrop-blur-sm p-5 text-center"
            >
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                <span>2048 Tile Reached!</span>
              </div>
              <h2 className="font-display text-xl font-bold text-paper-ink dark:text-graphite-ink">
                Studio Masterpiece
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
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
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
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  NEW PERSONAL BEST
                </span>
              )}
              <h2 className="font-display text-xl font-bold text-paper-ink dark:text-graphite-ink">
                No Moves Left
              </h2>
              <div className="font-mono text-sm font-semibold tabular-nums text-paper-muted dark:text-graphite-muted">
                {score} pts · High Tile {maxTile}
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

        {/* Directional Mobile Fallback & Keyboard Hint */}
        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="grid grid-cols-3 gap-1.5 w-[156px]">
            <div />
            <button
              type="button"
              onClick={() => applyMove('up')}
              data-testid="dpad-up"
              aria-label="Move tiles up"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink active:scale-95"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <div />
            <button
              type="button"
              onClick={() => applyMove('left')}
              data-testid="dpad-left"
              aria-label="Move tiles left"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => applyMove('down')}
              data-testid="dpad-down"
              aria-label="Move tiles down"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink active:scale-95"
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => applyMove('right')}
              data-testid="dpad-right"
              aria-label="Move tiles right"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink active:scale-95"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-[11px] text-paper-muted dark:text-graphite-muted text-center">
            Swipe board, tap arrows, or press <kbd className="font-mono">WASD</kbd> / Arrow keys
          </p>
        </div>

        {/* Cross-Game Quick Switch */}
        <div className="pt-3 border-t border-paper-border dark:border-graphite-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-paper-muted dark:text-graphite-muted">
            Take another Study Break:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href="/color-tile/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Color Tile 3D
            </a>
            <a
              href="/games/memory-pulse/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Memory Pulse
            </a>
            <a
              href="/games/tile-match/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Tile Match
            </a>
            <a
              href="/games/reaction-tap/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Reaction Tap
            </a>
          </div>
        </div>
      </section>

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
