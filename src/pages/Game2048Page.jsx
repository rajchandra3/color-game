import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Film,
  Grid2x2,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameIntroOverlay,
  GamePauseOverlay,
} from '../components/GameArcadeLifecycle.jsx';
import { GameIdentityMark } from '../components/GameIdentityMark.jsx';
import { MechanicsHudStrip, PickOneOfThreeModal } from '../components/GameMechanicsOverlays.jsx';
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
  TILE_ELEMENTS_2048,
  bank2048Pot,
  cloneTileState,
  create2048MechanicsState,
  createTileState,
  getBoardFromTiles,
  getHighestTile,
  getTileTier,
  hasMovesRemaining,
  moveTileState,
  select2048Perk,
  spend2048Energy,
  step2048MechanicsMove,
  tick2048Mechanics,
} from '../services/games/game2048Engine.js';
import {
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  isSoundMuted,
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playLossSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playSlideSound,
  playTelegraphWarningSound,
  playWinSound,
} from '../services/sound.js';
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
  const [endedManually, setEndedManually] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [nudgeDir, setNudgeDir] = useState('');
  const [deltaBurst, setDeltaBurst] = useState({ tick: 0, value: 0 });
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('milestone');
  const [statusNotice, setStatusNotice] = useState('');
  const [mech, setMech] = useState(() => create2048MechanicsState());
  const [ghostSplit, setGhostSplit] = useState(null);

  const touchStartRef = useRef(null);
  const pointerStartRef = useRef(null);
  const gameOverRecordedRef = useRef(false);
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
  const runStartRef = useRef(Date.now());
  const movesCountRef = useRef(0);
  const celebratedMilestonesRef = useRef(new Set());
  const nudgeTimerRef = useRef(null);
  const moveRef = useRef(null);
  const ghostRecRef = useRef(createGhostRecorder('2048'));
  const bestGhostRef = useRef(loadBestGhost('2048'));
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;
  const pendingPerksRef = useRef(Boolean(mech.pendingPerks));
  pendingPerksRef.current = Boolean(mech.pendingPerks);

  const board = getBoardFromTiles(tileState.tiles);
  const maxTile = getHighestTile(board);

  useEffect(() => {
    return () => {
      if (nudgeTimerRef.current) window.clearTimeout(nudgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen || !hasStarted || isPaused || gameOver || mech.pendingPerks) return undefined;
    const id = window.setInterval(() => {
      const elapsedSec = Math.max(0, (Date.now() - runStartRef.current) / 1000);
      setMech((prev) => tick2048Mechanics(prev, 0.25, elapsedSec));
      recordGhostSample(ghostRecRef.current, elapsedSec, scoreRef.current);
      if (bestGhostRef.current) {
        setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSec, scoreRef.current, { unit: '' }));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [gameOver, hasStarted, isFullscreen, isPaused, mech.pendingPerks]);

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
    setEndedManually(false);
    setIsNewBest(false);
    setNudgeDir('');
    setDeltaBurst({ tick: 0, value: 0 });
    setStatusNotice('');
    setMech(create2048MechanicsState());
    setGhostSplit(null);
    ghostRecRef.current = createGhostRecorder('2048');
    bestGhostRef.current = loadBestGhost('2048');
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
    playClickSound();
    setIsPaused(false);
    enterFullscreen();
  }, [enterFullscreen]);

  const handleBeginFromIntro = useCallback(() => {
    setHasStarted(true);
    setIsPaused(false);
    setEndedManually(false);
    runStartRef.current = Date.now();
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    trackGameStarted({ gameId: '2048', mode: 'standard', restart: false });
  }, []);

  const handleEndGame = useCallback(() => {
    playClickSound();
    touchStartRef.current = null;
    pointerStartRef.current = null;
    setTileState(createTileState());
    setScore(0);
    setHistory(null);
    setFreeUndoUsed(false);
    setWon2048(false);
    setKeepPlaying(false);
    setGameOver(false);
    setEndedManually(false);
    setHasStarted(false);
    setIsPaused(false);
    setIsNewBest(false);
    setNudgeDir('');
    setDeltaBurst({ tick: 0, value: 0 });
    setStatusNotice('');
    setMech(create2048MechanicsState());
    setGhostSplit(null);
    ghostRecRef.current = createGhostRecorder('2048');
    bestGhostRef.current = loadBestGhost('2048');
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    runStartRef.current = Date.now();
    movesCountRef.current = 0;
    celebratedMilestonesRef.current = new Set();
    exitFullscreen();
  }, [exitFullscreen]);

  const handlePauseEndGame = useCallback(() => {
    if (score === 0 && movesCountRef.current === 0) {
      handleEndGame();
      return;
    }
    if (!gameOverRecordedRef.current) {
      gameOverRecordedRef.current = true;
      const firstCompletion = !completionTrackedRef.current;
      const shouldAwardXp = !xpAwardedRef.current;
      xpAwardedRef.current = true;
      const rec = recordGameResult({
        gameId: '2048',
        score,
        label: `${score} pts (${maxTile})`,
        xpEarned: shouldAwardXp ? 15 : 0,
        incrementSession: shouldAwardXp,
      });
      const finalNewBest = Boolean(isNewBest || rec?.isNewBest);
      if (finalNewBest) setIsNewBest(true);
      if (firstCompletion) {
        completionTrackedRef.current = true;
        const durationSec = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
        trackGameCompleted({
          gameId: '2048',
          mode: 'standard',
          score,
          durationSec,
          moves: movesCountRef.current,
          maxTile,
          won: maxTile >= 2048,
          isNewBest: finalNewBest,
        });
      }
    }
    setEndedManually(true);
    setIsPaused(false);
    setGameOver(true);
  }, [handleEndGame, isNewBest, maxTile, score]);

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
      if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current || pendingPerksRef.current) return false;
      if (gameOver) return false;
      if (won2048 && !keepPlaying) return false;

      const res = moveTileState(tileState, dir);
      if (!res.moved) {
        triggerBoardNudge(dir);
        return false;
      }

      const nowMs = Date.now();
      const elapsedSec = Math.max(0, (nowMs - runStartRef.current) / 1000);
      const mechRes = step2048MechanicsMove(mech, {
        prevTiles: tileState.tiles,
        nextTiles: res.state.tiles,
        mergedCells: res.mergedCells,
        scoreDelta: res.scoreDelta,
        dir,
        nowMs,
        elapsedSec,
        board: res.board,
        bestScore,
        score,
      });

      const prevSnapshot = { tileState: cloneTileState(tileState), score };
      const totalDelta = res.scoreDelta + mechRes.bonusScore;
      const nextScore = score + totalDelta;
      const nextBoard = res.board;
      const highest = getHighestTile(nextBoard);
      const maxMergedVal = res.mergedCells.reduce((acc, cell) => Math.max(acc, cell.value), 0);

      movesCountRef.current += 1;
      requestAutoFullscreen();
      setHistory(prevSnapshot);
      setTileState(res.state);
      setScore(nextScore);
      setMech(mechRes.mech);
      setStatusNotice(mechRes.bustedPot ? 'Chain slipped — unbanked pot lost.' : '');
      recordGhostSample(ghostRecRef.current, elapsedSec, nextScore);
      if (bestGhostRef.current) {
        setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSec, nextScore, { unit: '' }));
      }

      if (totalDelta > 0) {
        setDeltaBurst((prev) => ({ tick: prev.tick + 1, value: totalDelta }));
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
        if (mechRes.perfectTiming) playPerfectTimingSound();
        else if (mechRes.mech.combo.count >= 2 && res.mergedCells.length > 0) {
          playComboStepSound(mechRes.mech.combo.pitchStep);
        }
        if (mechRes.mech.powerSpike.active && !mech.powerSpike.active) playPowerSpikeSound();
        if (mechRes.mech.closingSpace?.warningActive && !mech.closingSpace?.warningActive) {
          playTelegraphWarningSound();
        }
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
        saveGhostIfBest(ghostRecRef.current, nextScore);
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
      mech,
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
      if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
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
    setEndedManually(false);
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

  const commitSwipeDelta = (dx, dy) => {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;

    if (absX > absY) {
      applyMove(dx > 0 ? 'right' : 'left');
    } else {
      applyMove(dy > 0 ? 'down' : 'up');
    }
  };

  const handleTouchStart = (e) => {
    if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
    if (e.target?.closest?.('button, a')) return;
    pointerStartRef.current = null;
    const touch = e.changedTouches?.[0] || e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    commitSwipeDelta(touch.clientX - start.x, touch.clientY - start.y);
  };

  const handlePointerDown = (e) => {
    if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
    if (e.pointerType === 'touch') return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    if (e.target?.closest?.('button, a')) return;
    if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e) => {
    if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
    if (e.pointerType === 'touch') return;
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
    commitSwipeDelta(e.clientX - start.x, e.clientY - start.y);
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const handleBankPot = useCallback(() => {
    const res = bank2048Pot(mech);
    if (res.bankedDelta <= 0) return;
    playBankPotSound();
    const nextScore = score + res.bankedDelta;
    setMech(res.mech);
    setScore(nextScore);
    setDeltaBurst((prev) => ({ tick: prev.tick + 1, value: res.bankedDelta }));
    setStatusNotice(`Banked +${res.bankedDelta} pts.`);
    if (nextScore > bestScore) {
      setBestScore(nextScore);
      persistBestScore(nextScore);
      setIsNewBest(true);
    }
  }, [bestScore, mech, score]);

  const handleSpendEnergy = useCallback(
    (mode) => {
      const res = spend2048Energy(mech, mode, tileState);
      if (!res.spent) return;
      if (mode === 'overdrive') {
        playPowerSpikeSound();
      } else {
        playClickSound();
        setTileState(res.tileState);
      }
      setMech(res.mech);
      if (res.notice) setStatusNotice(res.notice);
    },
    [mech, tileState]
  );

  const handleSelectPerk = useCallback((perk) => {
    playClickSound();
    setMech((prev) => select2048Perk(prev, perk));
    if (perk?.name) setStatusNotice(`Equipped ${perk.name}.`);
  }, []);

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
          edgeToEdge={true}
          hideFullscreenHeader={true}
          paused={isPaused && !gameOver}
          ended={gameOver}
          title="2048 Chill"
          musicMood="chill"
          musicPlaying={isFullscreen && hasStarted && !isPaused && !gameOver}
          controls={null}
          onStartFullscreen={handleStartFullscreen}
          onPause={
            hasStarted && !isPaused && !gameOver && !(won2048 && !keepPlaying)
              ? () => setIsPaused(true)
              : null
          }
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          isAuthenticated={auth?.isAuthenticated}
          onSignIn={auth?.signIn}
        >
          {/* 4x4 Animated Ceramic Board inside Full-Bleed Swipe Surface */}
          <div
            data-testid="game-2048-stage"
            onTouchStart={isFullscreen ? handleTouchStart : undefined}
            onTouchEnd={isFullscreen ? handleTouchEnd : undefined}
            onPointerDown={isFullscreen ? handlePointerDown : undefined}
            onPointerUp={isFullscreen ? handlePointerUp : undefined}
            onPointerCancel={isFullscreen ? handlePointerCancel : undefined}
            style={isFullscreen ? { touchAction: 'none' } : undefined}
            className={
              isFullscreen
                ? 'relative w-full h-full flex flex-col items-center justify-center pt-[calc(max(0.75rem,env(safe-area-inset-top))+4.5rem)] pb-[max(1.25rem,env(safe-area-inset-bottom))] px-3 touch-none overscroll-none'
                : 'relative mx-auto w-full max-w-[380px]'
            }
          >
            {/* Screen 1: Full-Screen Start Overlay */}
            {isFullscreen && !hasStarted && (
              <GameIntroOverlay
                gameId="2048"
                testId="game-2048-intro-overlay"
                startTestId="game-2048-start-btn"
                startLabel="Start Game"
                objective="Slide and merge matching numbered tiles to reach 2048 and beyond."
                controlsHint="Swipe anywhere on mobile · Arrow keys or WASD on desktop"
                surface="adaptive"
                onBack={handleEndGame}
                onStart={handleBeginFromIntro}
              />
            )}

            {/* Screen 2: Chromeless Gameplay HUD + Floating Pause Button */}
            {isFullscreen && hasStarted && !gameOver && (
              <ArcadeGameplayHud
                testId="game-2048-hud"
                dimmed={isPaused}
                surface="adaptive"
                leftMetric={{ label: 'Max', value: maxTile, testId: 'hud-2048-max' }}
                centerMetric={{ label: 'Score', value: score, testId: 'hud-2048-score' }}
                rightSlot={
                  !freeUndoUsed ? (
                    <button
                      type="button"
                      data-testid="arena-undo-2048-btn"
                      disabled={!history || (won2048 && !keepPlaying)}
                      onClick={handleFreeUndo}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-paper-border/90 dark:border-[#00E5FF]/40 bg-paper-card/90 dark:bg-[#091330]/85 px-3.5 py-1.5 text-xs font-bold text-paper-ink dark:text-[#F7F9FF] shadow-sm backdrop-blur-md transition-colors hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Undo</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="arena-rewarded-undo-2048-btn"
                      disabled={!history || (won2048 && !keepPlaying)}
                      onClick={handleRewardedUndo}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 dark:bg-[#2A2012]/85 px-3.5 py-1.5 text-xs font-bold text-amber-800 dark:text-[#FFE066] shadow-sm backdrop-blur-md transition-colors hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Undo+</span>
                    </button>
                  )
                }
              />
            )}

            {isFullscreen && hasStarted && !isPaused && !gameOver && !(won2048 && !keepPlaying) && (
              <ArcadePauseButton
                testId="game-2048-pause-btn"
                onClick={() => setIsPaused(true)}
              />
            )}

            {isFullscreen && hasStarted && !gameOver && (
              <div className="mb-2 w-full max-w-[500px] space-y-1">
                <MechanicsHudStrip
                  combo={mech.combo}
                  pot={mech.pot}
                  onBankPot={handleBankPot}
                  energy={mech.energy}
                  onSpendEnergy={handleSpendEnergy}
                  ghostSplit={ghostSplit}
                  powerSpike={mech.powerSpike}
                  pacing={mech.pacing}
                  variant="adaptive"
                />
                {(mech.closingSpace?.warningActive || mech.telegraph || mech.lastEventLabel) && (
                  <div
                    data-testid="game-2048-mech-banner"
                    className="flex items-center justify-center gap-2 text-[10px] font-semibold text-amber-800 dark:text-amber-200"
                  >
                    {mech.closingSpace?.warningActive && (
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5">
                        Corner pressure in {Math.ceil(mech.closingSpace.secondsToShrink || 0)}s
                      </span>
                    )}
                    {mech.lastEventLabel && (
                      <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2 py-0.5">
                        {mech.lastEventLabel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className={isFullscreen ? 'relative w-[min(92vw,62dvh)] max-w-[500px]' : 'relative w-full'}>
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
                        const isShortcutCell =
                          isFullscreen &&
                          hasStarted &&
                          mech.shortcutLane &&
                          ((mech.shortcutLane.axis === 'row' && mech.shortcutLane.index === r) ||
                            (mech.shortcutLane.axis === 'col' && mech.shortcutLane.index === c));
                        return (
                          <div key={`slot-${r}-${c}`} className="p-1 sm:p-1.5">
                            <div
                              role={isEmpty ? 'gridcell' : undefined}
                              data-testid={isEmpty ? `tile-2048-${r}-${c}` : undefined}
                              data-value={isEmpty ? 0 : undefined}
                              className={`h-full w-full rounded-xl border ${getArcade2048TileClasses(0)} ${
                                isShortcutCell ? 'ring-1 ring-[#FFC943]/45' : ''
                              }`}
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
                      const elementId = mech.elementTags?.[tile.id] || null;
                      const elementMeta = elementId ? TILE_ELEMENTS_2048[elementId] : null;
                      const isCharged = mech.chargedTile?.id === tile.id;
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
                            data-element={elementId || undefined}
                            data-charged={isCharged ? 'true' : undefined}
                            className={`relative h-full w-full flex items-center justify-center rounded-xl border font-display font-bold tracking-tight tabular-nums leading-none ${fontSize} ${getArcade2048TileClasses(tile.value)} ${animClass} ${
                              isCharged ? 'ring-2 ring-[#F97316]' : ''
                            }`}
                          >
                            {tile.value}
                            {elementMeta && (
                              <span
                                aria-hidden="true"
                                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full"
                                style={{ backgroundColor: elementMeta.color }}
                              />
                            )}
                            {isCharged && (
                              <span
                                aria-hidden="true"
                                className="absolute bottom-1 right-1 rounded bg-[#F97316] px-1 text-[9px] font-extrabold text-white"
                              >
                                3x·{mech.chargedTile.turnsLeft}
                              </span>
                            )}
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

            {/* Screen 3: In-Fullscreen Pause Overlay */}
            {isFullscreen && hasStarted && isPaused && !gameOver && (
              <GamePauseOverlay
                gameId="2048"
                testId="game-2048-paused-overlay"
                resumeTestId="game-2048-resume-btn"
                restartTestId="game-pause-restart-btn"
                endGameTestId="game-2048-pause-end-btn"
                surface="adaptive"
                onResume={() => setIsPaused(false)}
                onRestart={handleNewGame}
                onEndGame={handlePauseEndGame}
              />
            )}

            {/* Screen 4: Post-Game Result Card */}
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
                    headline={endedManually ? 'Session Complete' : 'No moves left'}
                    score={score}
                    scoreUnit="pts"
                    personalBest={Math.max(bestScore, score)}
                    targetGoal={Math.max(bestScore, 2048)}
                    isNewBest={isNewBest}
                    xpEarned={15}
                    highlights={[
                      { label: 'High tile', value: String(maxTile) },
                      { label: 'Moves', value: String(moves) },
                    ]}
                    onRevive={!endedManually && history ? handleUndo : null}
                    reviveTestId="gameover-undo-2048-btn"
                    reviveLabel={freeUndoUsed ? 'Extra Undo' : 'Free Undo'}
                    playAgainTestId="play-again-2048-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={handleNewGame}
                    onExitFullscreen={handleEndGame}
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
            {/* Screen 5: Pick One of Three Milestone Perks */}
            <PickOneOfThreeModal
              open={Boolean(isFullscreen && hasStarted && !gameOver && mech.pendingPerks)}
              options={mech.pendingPerks || []}
              ownedPerks={mech.ownedPerks}
              onSelect={handleSelectPerk}
              title="Milestone Upgrade"
              subtitle="Pick one perk to stack synergies for this run"
              variant="adaptive"
            />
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
              { label: 'Slide tiles', value: 'Swipe anywhere on mobile or press Arrow keys / WASD on desktop' },
              { label: 'Undo move', value: 'One free undo per run, plus optional extra undos' },
              { label: 'Restart', value: 'Use Pause or Play Again inside the arena to reset the board' },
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
