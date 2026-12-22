import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Film,
  Grid2x2,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePauseOverlay } from '../components/GameArcadeLifecycle.jsx';
import { GameIdentityMark } from '../components/GameIdentityMark.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent, trackGameCompleted, trackGameStarted } from '../services/analytics.js';
import {
  GRID_SIZE,
  cloneTileState,
  createTileState,
  getBoardFromTiles,
  getHighestTile,
  getTileTier,
  hasMovesRemaining,
  moveTileState,
} from '../services/games/game2048Engine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { isSoundMuted, playClickSound, playLossSound, playSlideSound, playWinSound } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_2048_best';
const MILESTONE_TILES = [256, 512, 1024, 2048];

const ARCADE_2048_TILE_CLASSES = Object.freeze({
  0: 'bg-[#E5DEC9]/85 dark:bg-[#151C32]/85 border-[#D2C7B0]/80 dark:border-[#273252]/80 shadow-[inset_0_2px_4px_rgba(24,43,73,0.10)] dark:shadow-[inset_0_2px_5px_rgba(0,0,0,0.45)] text-transparent',
  2: 'bg-gradient-to-b from-[#FFFDF8] to-[#F3ECE0] dark:from-[#2B3350] dark:to-[#212842] border-[#D8CEBC] dark:border-[#3D4970] text-[#182B49] dark:text-[#F7F9FF] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),0_3px_0_#D1C5B0,0_5px_10px_rgba(24,43,73,0.08)] dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.14),0_3px_0_#12172A,0_5px_10px_rgba(0,0,0,0.35)]',
  4: 'bg-gradient-to-b from-[#FFF5DC] to-[#F5E2B8] dark:from-[#363E63] dark:to-[#29304F] border-[#E2C88F] dark:border-[#4D5888] text-[#182B49] dark:text-[#FFFBEB] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_3px_0_#D4B575,0_5px_10px_rgba(24,43,73,0.10)] dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.16),0_3px_0_#161B31,0_5px_10px_rgba(0,0,0,0.38)]',
  8: 'bg-gradient-to-b from-[#FFD29D] to-[#FBB068] border-[#E89242] text-[#182B49] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.65),0_3px_0_#D47B2A,0_6px_12px_rgba(217,119,6,0.18)]',
  16: 'bg-gradient-to-b from-[#FF9E5E] to-[#F97316] border-[#EA580C] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.40),0_3px_0_#C2410C,0_6px_12px_rgba(234,88,12,0.24)]',
  32: 'bg-gradient-to-b from-[#FF755B] to-[#EA4C3B] border-[#D13828] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.38),0_3px_0_#B4281A,0_6px_12px_rgba(225,29,72,0.24)]',
  64: 'bg-gradient-to-b from-[#F43F5E] to-[#DC2626] border-[#B91C1C] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.38),0_3px_0_#991B1B,0_6px_14px_rgba(220,38,38,0.28)]',
  128: 'bg-gradient-to-b from-[#FFE680] to-[#FFC943] border-[#E5A91A] text-[#182B49] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75),0_3px_0_#C48200,0_6px_14px_rgba(245,158,11,0.28)]',
  256: 'bg-gradient-to-b from-[#FFD24C] to-[#F59E0B] border-[#D97706] text-[#182B49] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.65),0_3px_0_#B45309,0_6px_16px_rgba(245,158,11,0.34)] ring-1 ring-[#FFE680]/60',
  512: 'bg-gradient-to-b from-[#34D399] to-[#059669] border-[#047857] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.42),0_3px_0_#065F46,0_6px_16px_rgba(16,185,129,0.32)]',
  1024: 'bg-gradient-to-b from-[#38BDF8] via-[#2563EB] to-[#1D4ED8] border-[#1E40AF] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.45),0_3px_0_#1E3A8A,0_8px_18px_rgba(37,99,235,0.36)] ring-1 ring-[#72C9EC]/50',
  2048: 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] dark:from-[#FFE680] dark:to-[#FFC943] border-[#FFC943] dark:border-[#FFFBEB] text-[#FFE066] dark:text-[#182B49] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.35),0_3px_0_#B45309,0_8px_22px_rgba(255,201,67,0.45)] ring-2 ring-[#FFC943]/85',
});

function getArcade2048TileClasses(value) {
  if (ARCADE_2048_TILE_CLASSES[value]) return ARCADE_2048_TILE_CLASSES[value];
  return 'bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] border-[#5B21B6] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.45),0_3px_0_#4C1D95,0_8px_22px_rgba(139,92,246,0.42)] ring-2 ring-[#C4B5FD]/75';
}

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

export function build2048ShareMoment({ maxTile = 2, moves = 0, isNewBest = false } = {}) {
  let headline;
  if (maxTile >= 4096) {
    headline = `Hit ${maxTile} tile`;
  } else if (maxTile >= 2048) {
    headline = 'Hit 2048';
  } else if (maxTile >= 512) {
    headline = `Reached the ${maxTile} tile`;
  } else if (isNewBest) {
    headline = 'New 2048 personal best';
  } else {
    headline = `Peaked at ${maxTile}`;
  }

  let highlight;
  if (maxTile >= 2048) {
    highlight = `Unlocked ${maxTile} in ${moves} ${moves === 1 ? 'move' : 'moves'}`;
  } else if (maxTile >= 512) {
    highlight = `Merged up to ${maxTile} across ${moves} ${moves === 1 ? 'move' : 'moves'}`;
  } else if (moves > 0) {
    highlight = `Stacked to ${maxTile} in ${moves} ${moves === 1 ? 'move' : 'moves'}`;
  } else {
    highlight = 'Fresh run on the 4x4 Warm Paper board';
  }

  const stats = [
    { label: 'High tile', value: maxTile },
    { label: 'Moves', value: moves },
    { label: 'Status', value: maxTile >= 2048 ? '2048+' : isNewBest ? 'Best' : 'Run' },
  ];

  return { headline, highlight, stats };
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
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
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
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    runStartRef.current = Date.now();
    movesCountRef.current = 0;
    celebratedMilestonesRef.current = new Set();
    resetExitPreference();
    enterFullscreen();
    trackGameStarted({ gameId: '2048', mode: 'standard', restart: true });
  }, [enterFullscreen, resetExitPreference]);

  const handleStartFullscreen = useCallback(() => {
    const firstStart = !hasStartedRef.current;
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    if (firstStart) {
      runStartRef.current = Date.now();
      gameOverRecordedRef.current = false;
      completionTrackedRef.current = false;
      xpAwardedRef.current = false;
      trackGameStarted({ gameId: '2048', mode: 'standard', restart: false });
    }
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
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    runStartRef.current = Date.now();
    movesCountRef.current = 0;
    celebratedMilestonesRef.current = new Set();
    exitFullscreen();
  }, [exitFullscreen]);

  const handleExitFullscreen = useCallback(() => {
    if (gameOver) {
      handleEndGame();
      return;
    }
    if (hasStartedRef.current) {
      setIsPaused(true);
    }
    exitFullscreen();
  }, [exitFullscreen, gameOver, handleEndGame]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
  }, [enterFullscreen]);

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
          const firstCompletion = !completionTrackedRef.current;
          const shouldAwardXp = !xpAwardedRef.current;
          xpAwardedRef.current = true;
          const rec = recordGameResult({
            gameId: '2048',
            score: nextScore,
            label: `${nextScore} pts (${highest})`,
            xpEarned: shouldAwardXp ? 15 : 0,
            incrementSession: shouldAwardXp,
          });
          const finalNewBest = Boolean(isNewBest || beatBestThisMove || rec?.isNewBest);
          if (finalNewBest) setIsNewBest(true);
          if (firstCompletion) {
            completionTrackedRef.current = true;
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
    gameOverRecordedRef.current = false;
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
  const moves = movesCountRef.current;
  const handleUndo = freeUndoUsed ? handleRewardedUndo : handleFreeUndo;

  return (
    <AppShell
      routeKey="game-2048"
      contentGroup="gaming_hub_2048"
      gameId="2048"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: maxTile }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          <GamePageHeader
            gameId="2048"
            icon={Grid2x2}
            iconClassName="bg-amber-500/15 text-amber-700 dark:text-amber-300"
            title="2048 Chill"
            description="Slide ceramic tiles to merge matching numbers toward 2048 and beyond."
          />

        <GamePlayArena
          gameId="2048"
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
          onPause={() => {
            if (isFullscreen && !isPaused && !gameOver) setIsPaused(true);
          }}
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          isAuthenticated={auth?.isAuthenticated}
          onSignIn={auth?.signIn}
          controls={
            !gameOver && !(won2048 && !keepPlaying) ? (
              <div
                data-testid="2048-dpad-controls"
                className={`flex flex-col items-center gap-1.5 pt-1 ${isFullscreen ? 'pointer-events-auto md:hidden' : ''}`}
              >
              <div className="grid grid-cols-3 gap-2 w-[164px]">
                <div />
                <button
                  type="button"
                  onClick={() => applyMove('up')}
                  data-testid="dpad-up"
                  aria-label="Move tiles up"
                  className={`inline-flex min-h-[48px] min-w-[48px] h-12 w-12 items-center justify-center rounded-2xl border-2 text-paper-ink dark:text-[#F7F9FF] transition-transform active:translate-y-[2px] active:scale-95 ${
                    isFullscreen
                      ? 'border-paper-border/85 dark:border-[#344069] bg-paper-card/90 dark:bg-[#172042]/90 shadow-[0_3px_0_rgba(24,43,73,0.16)] dark:shadow-[0_3px_0_rgba(4,8,22,0.7)] backdrop-blur-md'
                      : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => applyMove('left')}
                  data-testid="dpad-left"
                  aria-label="Move tiles left"
                  className={`inline-flex min-h-[48px] min-w-[48px] h-12 w-12 items-center justify-center rounded-2xl border-2 text-paper-ink dark:text-[#F7F9FF] transition-transform active:translate-y-[2px] active:scale-95 ${
                    isFullscreen
                      ? 'border-paper-border/85 dark:border-[#344069] bg-paper-card/90 dark:bg-[#172042]/90 shadow-[0_3px_0_rgba(24,43,73,0.16)] dark:shadow-[0_3px_0_rgba(4,8,22,0.7)] backdrop-blur-md'
                      : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMove('down')}
                  data-testid="dpad-down"
                  aria-label="Move tiles down"
                  className={`inline-flex min-h-[48px] min-w-[48px] h-12 w-12 items-center justify-center rounded-2xl border-2 text-paper-ink dark:text-[#F7F9FF] transition-transform active:translate-y-[2px] active:scale-95 ${
                    isFullscreen
                      ? 'border-paper-border/85 dark:border-[#344069] bg-paper-card/90 dark:bg-[#172042]/90 shadow-[0_3px_0_rgba(24,43,73,0.16)] dark:shadow-[0_3px_0_rgba(4,8,22,0.7)] backdrop-blur-md'
                      : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowDown className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMove('right')}
                  data-testid="dpad-right"
                  aria-label="Move tiles right"
                  className={`inline-flex min-h-[48px] min-w-[48px] h-12 w-12 items-center justify-center rounded-2xl border-2 text-paper-ink dark:text-[#F7F9FF] transition-transform active:translate-y-[2px] active:scale-95 ${
                    isFullscreen
                      ? 'border-paper-border/85 dark:border-[#344069] bg-paper-card/90 dark:bg-[#172042]/90 shadow-[0_3px_0_rgba(24,43,73,0.16)] dark:shadow-[0_3px_0_rgba(4,8,22,0.7)] backdrop-blur-md'
                      : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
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
            ) : null
          }
        >
          {/* 4x4 Animated Ceramic Board inside Full-Bleed Swipe Surface */}
          <div
            onTouchStart={isFullscreen ? handleTouchStart : undefined}
            onTouchEnd={isFullscreen ? handleTouchEnd : undefined}
            style={isFullscreen ? { touchAction: 'none' } : undefined}
            className={
              isFullscreen
                ? 'relative w-full h-full flex flex-col items-center justify-center px-2 pt-[max(5.25rem,calc(env(safe-area-inset-top)+4.5rem))] pb-32 md:p-0 touch-none overscroll-none'
                : 'relative mx-auto w-full max-w-[380px]'
            }
          >
            <div className={isFullscreen ? 'relative w-[min(92vw,54dvh)] md:w-[min(92vw,58dvh)] max-w-[500px]' : 'relative w-full'}>
              {isFullscreen && deltaBurst.tick > 0 && (
                <span
                  key={`delta-${deltaBurst.tick}`}
                  data-testid="score-delta-2048"
                  className="pointer-events-none absolute -top-3.5 right-2.5 z-20 inline-flex items-center rounded-full border border-[#E5A91A] bg-gradient-to-b from-[#FFE680] to-[#FFC943] px-2.5 py-0.5 font-display text-xs font-extrabold tabular-nums text-[#182B49] shadow-[0_3px_10px_rgba(245,174,15,0.38)] sb-float-delta"
                >
                  +{deltaBurst.value}
                </span>
              )}
              <div
                data-testid="board-2048-grid"
                onTouchStart={!isFullscreen ? handleTouchStart : undefined}
                onTouchEnd={!isFullscreen ? handleTouchEnd : undefined}
                style={{ touchAction: 'none' }}
                role="grid"
                aria-label="2048 4 by 4 tile board"
                className={`sb-play-surface touch-none overscroll-none rounded-[22px] border-2 border-[#D4C9B4] dark:border-[#2A3558] bg-[#EFE8DA] dark:bg-[#0E1428] p-2 sm:p-2.5 shadow-[inset_0_2px_6px_rgba(24,43,73,0.08),0_12px_28px_rgba(24,43,73,0.10)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.45),0_14px_32px_rgba(0,0,0,0.45)] select-none ${nudgeClass}`}
              >
                <div className="relative aspect-square w-full">
                  {/* Background Slot Grid */}
                  <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
                    {Array.from({ length: GRID_SIZE }).map((_, r) =>
                      Array.from({ length: GRID_SIZE }).map((__, c) => {
                        const isEmpty = board[r][c] === 0;
                        return (
                          <div key={`slot-${r}-${c}`} className="p-1 sm:p-1.5">
                            <div
                              role={isEmpty ? 'gridcell' : undefined}
                              data-testid={isEmpty ? `tile-2048-${r}-${c}` : undefined}
                              data-value={isEmpty ? 0 : undefined}
                              className={`h-full w-full rounded-xl border ${getArcade2048TileClasses(0)}`}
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
                          ? 'text-lg sm:text-2xl'
                          : tile.value >= 128
                            ? 'text-xl sm:text-[26px]'
                            : 'text-2xl sm:text-[32px]';
                      const animClass = tile.mergedFrom
                        ? 'sb-merge-spring'
                        : tile.isNew
                          ? 'sb-spawn-in'
                          : '';
                      return (
                        <div
                          key={tile.id}
                          className="p-1 sm:p-1.5"
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '25%',
                            height: '25%',
                            transform: `translate3d(${tile.col * 100}%, ${tile.row * 100}%, 0)`,
                            transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        >
                          <div
                            role="gridcell"
                            data-testid={`tile-2048-${tile.row}-${tile.col}`}
                            data-value={tile.value}
                            className={`h-full w-full flex items-center justify-center rounded-xl border font-display font-bold tracking-tight tabular-nums leading-none ${fontSize} ${getArcade2048TileClasses(tile.value)} ${animClass}`}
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
              {won2048 && !keepPlaying && (() => {
                const winShare = build2048ShareMoment({
                  maxTile,
                  moves,
                  isNewBest: true,
                });
                return (
                  <div
                    data-testid="win-2048-overlay"
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-[22px] border-2 border-[#E5A91A] bg-paper-card/95 dark:bg-[#111936]/95 backdrop-blur-md p-5 text-center shadow-[0_18px_48px_rgba(24,43,73,0.28)]"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <GameIdentityMark gameId="2048" variant="mark" size={40} />
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E5A91A] bg-gradient-to-b from-[#FFE680] to-[#FFC943] text-[#182B49] shadow-sm">
                        <Trophy className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5A91A] bg-gradient-to-b from-[#FFE680] to-[#FFC943] px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#182B49] shadow-sm">
                      <span>2048 tile reached</span>
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-display text-2xl font-bold text-paper-ink dark:text-graphite-ink">
                        Studio milestone
                      </h2>
                      <p className="text-xs text-paper-muted dark:text-graphite-muted max-w-[250px]">
                        {score.toLocaleString()} pts in {moves} {moves === 1 ? 'move' : 'moves'}. Keep merging toward 4096+ or start a fresh run.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setKeepPlaying(true);
                        }}
                        data-testid="keep-playing-btn"
                        className="gh-btn-primary min-h-[44px] px-5 py-2 text-xs sm:text-sm"
                      >
                        <Compass className="h-4 w-4" aria-hidden="true" />
                        <span>Keep Playing</span>
                      </button>
                      <ShareScoreButton
                        gameId="2048"
                        score={score}
                        isNewBest={isNewBest || maxTile >= 2048}
                        headline={winShare.headline}
                        highlight={winShare.highlight}
                        stats={winShare.stats}
                        playerName={auth?.user?.displayName || auth?.user?.name || ''}
                        testId="win-2048-share-btn"
                      />
                      <button
                        type="button"
                        onClick={handleNewGame}
                        className="gh-btn-secondary min-h-[44px] px-4 py-2 text-xs font-bold"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>New Run</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {statusNotice && (
              <p
                data-testid="status-2048-notice"
                role="status"
                className="mt-2.5 text-center text-xs font-semibold text-amber-700 dark:text-amber-300"
              >
                {statusNotice}
              </p>
            )}

            {/* In-Fullscreen Pause Overlay */}
            {isFullscreen && isPaused && !gameOver && (
              <GamePauseOverlay
                gameId="2048"
                testId="game-2048-paused-overlay"
                resumeTestId="game-2048-resume-btn"
                onResume={() => setIsPaused(false)}
                onRestart={handleNewGame}
                surface="adaptive"
              />
            )}

            {/* Post-Game Result Card */}
            {isFullscreen && gameOver && (() => {
              const gameOverShare = build2048ShareMoment({
                maxTile,
                moves,
                isNewBest,
              });
              return (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-paper-bg/85 dark:bg-[#080F27]/85 backdrop-blur-sm px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
                  <PostGameResultCard
                    testId="game-2048-over"
                    variant="adaptive"
                    gameId="2048"
                    gameTitle="2048 Chill"
                    headline="No moves left"
                    score={score}
                    scoreUnit="pts"
                    personalBest={Math.max(bestScore, score)}
                    isNewBest={isNewBest}
                    xpEarned={15}
                    highlights={[
                      { label: 'High tile', value: String(maxTile) },
                      { label: 'Moves', value: String(moves) },
                    ]}
                    onRevive={history ? handleUndo : null}
                    reviveTestId="gameover-undo-2048-btn"
                    reviveLabel={freeUndoUsed ? 'Extra Undo' : 'Free Undo'}
                    playAgainTestId="play-again-2048-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={handleNewGame}
                    extraActions={
                      <ShareScoreButton
                        gameId="2048"
                        score={score}
                        isNewBest={isNewBest}
                        headline={gameOverShare.headline}
                        highlight={gameOverShare.highlight}
                        stats={gameOverShare.stats}
                        playerName={auth?.user?.displayName || auth?.user?.name || ''}
                        testId="game2048-share-btn"
                      />
                    }
                  />
                </div>
              );
            })()}
          </div>
        </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="2048" gameName="2048 Chill" auth={auth} localBest={bestScore} />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="2048"
            title="How to play"
            goal="Slide the 4x4 grid to combine matching numbered tiles toward 2048 and beyond."
            controls={[
              { label: 'Slide tiles', value: 'Arrow keys, WASD, swipe on the grid, or tap the D-pad' },
              { label: 'Undo move', value: 'One free undo per run, plus optional extra undos' },
              { label: 'Restart', value: 'Use End or Play Again inside the arena to reset the board' },
            ]}
            tips={[
              'Anchor your highest tile in one corner and build descending values beside it.',
              'Keep the anchor edge filled so a random tile spawn cannot wedge your corner.',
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
