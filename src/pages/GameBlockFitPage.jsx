import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, Grid3x3, Sparkles, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameIntroOverlay,
  GamePauseOverlay,
} from '../components/GameArcadeLifecycle.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { MechanicsHudStrip, PickOneOfThreeModal } from '../components/GameMechanicsOverlays.jsx';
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
import { trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  BOARD_SIZE,
  bankBlockFitPot,
  canPlacePiece,
  canPlacePieceAnywhere,
  createBlockFitMechanicsState,
  createEmptyGrid,
  generateRescueTray,
  generateRiskyPiece,
  generateTray,
  getPreviewClearLines,
  hasAnyValidPlacement,
  placePiece,
  selectBlockFitPerk,
  spendBlockFitEnergy,
  stepBlockFitMechanics,
  tickBlockFitMechanics,
} from '../services/games/blockFitEngine.js';
import {
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playLineClearSound,
  playLossSound,
  playMissSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playTelegraphWarningSound,
  playTilePressSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_block_fit_best';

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
    const raw = profile?.bestScores?.['block-fit'];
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

export function resolveDraggedGridAnchor({
  clientX,
  clientY,
  gridRect,
  piece,
  pointerType = 'touch',
}) {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !gridRect ||
    !piece ||
    gridRect.width <= 0 ||
    gridRect.height <= 0
  ) {
    return null;
  }
  const yOffset = pointerType === 'touch' ? 56 : 0;
  const targetY = clientY - yOffset;
  if (
    clientX < gridRect.left ||
    clientX > gridRect.right ||
    targetY < gridRect.top ||
    targetY > gridRect.bottom
  ) {
    return null;
  }
  const cellW = gridRect.width / BOARD_SIZE;
  const cellH = gridRect.height / BOARD_SIZE;
  const pointerCol = (clientX - gridRect.left) / cellW - 0.5;
  const pointerRow = (targetY - gridRect.top) / cellH - 0.5;
  const row = Math.max(
    0,
    Math.min(BOARD_SIZE - piece.rows, Math.round(pointerRow - (piece.rows - 1) / 2))
  );
  const col = Math.max(
    0,
    Math.min(BOARD_SIZE - piece.cols, Math.round(pointerCol - (piece.cols - 1) / 2))
  );
  return { row, col };
}

export function buildBlockFitShareMoment({
  linesCleared = 0,
  bestCombo = 0,
  maxClearAtOnce = 0,
  moves = 0,
  isNewBest = false,
} = {}) {
  let headline;
  if (maxClearAtOnce >= 3) {
    headline = `${maxClearAtOnce}-line mega clear`;
  } else if (bestCombo >= 3) {
    headline = `${bestCombo}x combo streak`;
  } else if (linesCleared >= 10) {
    headline = `${linesCleared} lines cleared`;
  } else if (isNewBest) {
    headline = 'New Block Fit best';
  } else {
    headline = `${linesCleared} ${linesCleared === 1 ? 'line' : 'lines'} cleared`;
  }

  let highlight;
  if (bestCombo >= 2 && maxClearAtOnce >= 2) {
    highlight = `Hit a ${bestCombo}x combo and ${maxClearAtOnce}-line clear across ${linesCleared} lines`;
  } else if (bestCombo >= 2) {
    highlight = `Chained a ${bestCombo}x combo across ${linesCleared} cleared ${linesCleared === 1 ? 'line' : 'lines'}`;
  } else if (maxClearAtOnce >= 2) {
    highlight = `Cleared ${maxClearAtOnce} lines at once on the 8x8 grid`;
  } else if (linesCleared > 0) {
    highlight = `Cleared ${linesCleared} ${linesCleared === 1 ? 'line' : 'lines'} on the 8x8 grid`;
  } else {
    highlight = 'Placed blocks on the 8x8 Block Fit grid';
  }

  const stats = [
    { label: 'Lines', value: linesCleared },
    { label: 'Best combo', value: `${bestCombo}x` },
    maxClearAtOnce >= 2
      ? { label: 'Multi-clear', value: `${maxClearAtOnce}L` }
      : { label: 'Moves', value: moves },
  ];

  return { headline, highlight, stats };
}

export function GameBlockFitPage() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [grid, setGrid] = useState(() => createEmptyGrid());
  const [tray, setTray] = useState(() => generateTray(createEmptyGrid()));
  const [selectedTrayIndex, setSelectedTrayIndex] = useState(0);
  const [previewAnchor, setPreviewAnchor] = useState(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [maxClearAtOnce, setMaxClearAtOnce] = useState(0);
  const [linesCleared, setLinesCleared] = useState(0);
  const [moves, setMoves] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [endedManually, setEndedManually] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [placedKeys, setPlacedKeys] = useState(() => new Set());
  const [clearingKeys, setClearingKeys] = useState(() => new Set());
  const [clearPopup, setClearPopup] = useState(null);
  const [shakeBoard, setShakeBoard] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [dragGhost, setDragGhost] = useState(null);
  const [mech, setMech] = useState(() => createBlockFitMechanicsState());
  const [ghostSplit, setGhostSplit] = useState(null);

  const startedAtRef = useRef(Date.now());
  const gameOverRecordedRef = useRef(false);
  const completionTrackedRef = useRef(false);
  const newBestInSegmentRef = useRef(false);
  const timersRef = useRef([]);
  const gridRef = useRef(null);
  const lastPointerTypeRef = useRef('mouse');
  const dragSessionRef = useRef(null);
  const suppressNextTrayClickRef = useRef(false);
  const ghostRecRef = useRef(createGhostRecorder('block-fit'));
  const bestGhostRef = useRef(loadBestGhost('block-fit'));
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

  const scheduleTimer = useCallback((fn, ms) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen || !hasStarted || isPaused || gameOver || mech.pendingPerks) return undefined;
    const id = window.setInterval(() => {
      const elapsedSec = Math.max(0, (Date.now() - startedAtRef.current) / 1000);
      setMech((prev) => tickBlockFitMechanics(prev, 0.25, elapsedSec));
      recordGhostSample(ghostRecRef.current, elapsedSec, scoreRef.current);
      if (bestGhostRef.current) {
        setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSec, scoreRef.current, { unit: '' }));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [gameOver, hasStarted, isFullscreen, isPaused, mech.pendingPerks]);

  const handleNewGame = useCallback(() => {
    playClickSound();
    resetExitPreference();
    setHasStarted(true);
    setIsPaused(false);
    setEndedManually(false);
    enterFullscreen();
    const freshGrid = createEmptyGrid();
    const freshTray = generateTray(freshGrid);
    setGrid(freshGrid);
    setTray(freshTray);
    setSelectedTrayIndex(0);
    setPreviewAnchor(null);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setMaxClearAtOnce(0);
    setLinesCleared(0);
    setMoves(0);
    setIsNewBest(false);
    setGameOver(false);
    setStatusNotice('');
    setPlacedKeys(new Set());
    setClearingKeys(new Set());
    setClearPopup(null);
    setShakeBoard(false);
    setMech(createBlockFitMechanicsState());
    setGhostSplit(null);
    ghostRecRef.current = createGhostRecorder('block-fit');
    bestGhostRef.current = loadBestGhost('block-fit');
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    newBestInSegmentRef.current = false;
    trackGameStarted({ gameId: 'block-fit', mode: 'standard', restart: true });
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
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    newBestInSegmentRef.current = false;
    trackGameStarted({ gameId: 'block-fit', mode: 'standard', restart: false });
  }, []);

  const handleEndGame = useCallback(() => {
    playClickSound();
    dragSessionRef.current = null;
    setDragGhost(null);
    setPreviewAnchor(null);
    const freshGrid = createEmptyGrid();
    const freshTray = generateTray(freshGrid);
    setGrid(freshGrid);
    setTray(freshTray);
    setSelectedTrayIndex(0);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setMaxClearAtOnce(0);
    setLinesCleared(0);
    setMoves(0);
    setIsNewBest(false);
    setGameOver(false);
    setEndedManually(false);
    setHasStarted(false);
    setIsPaused(false);
    setStatusNotice('');
    setPlacedKeys(new Set());
    setClearingKeys(new Set());
    setClearPopup(null);
    setShakeBoard(false);
    setMech(createBlockFitMechanicsState());
    setGhostSplit(null);
    ghostRecRef.current = createGhostRecorder('block-fit');
    bestGhostRef.current = loadBestGhost('block-fit');
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    completionTrackedRef.current = false;
    newBestInSegmentRef.current = false;
    exitFullscreen();
  }, [exitFullscreen]);

  const handlePauseGame = useCallback(() => {
    if (isFullscreenRef.current && hasStartedRef.current && !isPausedRef.current && !gameOver) {
      dragSessionRef.current = null;
      setDragGhost(null);
      setPreviewAnchor(null);
      setIsPaused(true);
    }
  }, [gameOver]);

  const handlePauseEndGame = useCallback(() => {
    dragSessionRef.current = null;
    setDragGhost(null);
    setPreviewAnchor(null);
    if (score === 0 && moves === 0) {
      handleEndGame();
      return;
    }
    if (!gameOverRecordedRef.current) {
      gameOverRecordedRef.current = true;
      const firstCompletion = !completionTrackedRef.current;
      let beatBest = newBestInSegmentRef.current || isNewBest;
      const rec = recordGameResult({
        gameId: 'block-fit',
        score,
        label: `${score} pts`,
        xpEarned: firstCompletion ? 15 : 0,
        incrementSession: firstCompletion,
      });
      if (rec?.isNewBest) {
        beatBest = true;
        newBestInSegmentRef.current = true;
        setIsNewBest(true);
      }
      if (firstCompletion) {
        completionTrackedRef.current = true;
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        trackGameCompleted({
          gameId: 'block-fit',
          mode: 'standard',
          score,
          durationSec,
          moves,
          won: beatBest,
          isNewBest: beatBest,
          extra: { lines_cleared: linesCleared },
        });
      }
    }
    setEndedManually(true);
    setIsPaused(false);
    setGameOver(true);
  }, [handleEndGame, isNewBest, linesCleared, moves, score]);

  const handleExitFullscreen = useCallback(() => {
    dragSessionRef.current = null;
    setDragGhost(null);
    setPreviewAnchor(null);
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

  const selectedPiece = selectedTrayIndex !== null ? tray[selectedTrayIndex] || null : null;

  const previewMeta = useMemo(() => {
    if (!selectedPiece || !previewAnchor || gameOver) {
      return { valid: false, cellKeys: new Set(), clearRows: new Set(), clearCols: new Set() };
    }
    const valid = canPlacePiece(grid, selectedPiece, previewAnchor.row, previewAnchor.col);
    const cellKeys = new Set();
    for (const [dr, dc] of selectedPiece.cells) {
      const r = previewAnchor.row + dr;
      const c = previewAnchor.col + dc;
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        cellKeys.add(`${r}:${c}`);
      }
    }
    const clearLines = valid
      ? getPreviewClearLines(grid, selectedPiece, previewAnchor.row, previewAnchor.col)
      : { rows: [], cols: [] };
    return {
      valid,
      cellKeys,
      clearRows: new Set(clearLines.rows),
      clearCols: new Set(clearLines.cols),
    };
  }, [gameOver, grid, previewAnchor, selectedPiece]);

  const handleSelectTray = useCallback(
    (idx) => {
      if (suppressNextTrayClickRef.current) {
        suppressNextTrayClickRef.current = false;
        return;
      }
      if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
      if (gameOver || !tray[idx]) return;
      playClickSound();
      setSelectedTrayIndex(idx);
      setStatusNotice('');
    },
    [gameOver, tray]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const idx = Number(e.key) - 1;
        if (tray[idx] && !gameOver) {
          e.preventDefault();
          handleSelectTray(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameOver, handleSelectTray, tray]);

  const placePieceAt = useCallback(
    (row, col, piece = selectedPiece, trayIdx = selectedTrayIndex) => {
      if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current || pendingPerksRef.current) return;
      if (gameOver || !piece) return;

      const res = placePiece(grid, piece, row, col, combo + 1);
      if (!res.valid) {
        playMissSound();
        setShakeBoard(true);
        setPreviewAnchor(null);
        setStatusNotice("Doesn't fit there — pick another spot.");
        scheduleTimer(() => setShakeBoard(false), 420);
        return;
      }

      playTilePressSound(trayIdx ?? 0);

      const nowMs = Date.now();
      const elapsedSec = Math.max(0, (nowMs - startedAtRef.current) / 1000);
      const nextCombo = res.linesCleared > 0 ? combo + 1 : 0;
      const nextLines = linesCleared + res.linesCleared;
      const nextMoves = moves + 1;
      const mechRes = stepBlockFitMechanics(mech, {
        piece,
        row,
        col,
        clearedRows: res.clearedRows,
        clearedCols: res.clearedCols,
        linesCleared: res.linesCleared,
        totalLinesCleared: nextLines,
        scoreDelta: res.scoreDelta,
        nowMs,
        elapsedSec,
        grid: res.grid,
        score,
        bestScore,
      });
      const nextScore = score + res.scoreDelta + mechRes.bonusScore;

      setGrid(res.grid);
      setScore(nextScore);
      setMech(mechRes.mech);
      setCombo(nextCombo);
      setBestCombo((prev) => Math.max(prev, nextCombo));
      if (res.linesCleared > 0) {
        setMaxClearAtOnce((prev) => Math.max(prev, res.linesCleared));
      }
      setLinesCleared(nextLines);
      setMoves(nextMoves);
      setStatusNotice(mechRes.bustedPot ? 'Streak cooled — unbanked pot lost.' : '');
      setPreviewAnchor(null);
      recordGhostSample(ghostRecRef.current, elapsedSec, nextScore);
      if (bestGhostRef.current) {
        setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSec, nextScore, { unit: '' }));
      }

      const nextPlaced = new Set(res.placedCells.map((p) => `${p.row}:${p.col}`));
      setPlacedKeys(nextPlaced);
      scheduleTimer(() => setPlacedKeys(new Set()), 320);

      if (res.linesCleared > 0) {
        playLineClearSound(res.linesCleared, nextCombo);
        if (mechRes.perfectTiming) playPerfectTimingSound();
        else if (mechRes.mech.combo.count >= 2) playComboStepSound(mechRes.mech.combo.pitchStep);
        if (mechRes.mech.powerSpike.active && !mech.powerSpike.active) playPowerSpikeSound();
        const clearedSet = new Set();
        for (const r of res.clearedRows) {
          for (let c = 0; c < BOARD_SIZE; c += 1) clearedSet.add(`${r}:${c}`);
        }
        for (const c of res.clearedCols) {
          for (let r = 0; r < BOARD_SIZE; r += 1) clearedSet.add(`${r}:${c}`);
        }
        setClearingKeys(clearedSet);
        scheduleTimer(() => setClearingKeys(new Set()), 420);

        const bannerLabel =
          res.linesCleared >= 3
            ? `Mega clear +${res.scoreDelta}`
            : res.linesCleared === 2
              ? `Double clear +${res.scoreDelta}`
              : nextCombo >= 2
                ? `Combo x${nextCombo} +${res.scoreDelta}`
                : `Line clear +${res.scoreDelta}`;

        setClearPopup({ id: Date.now(), text: bannerLabel });
        scheduleTimer(() => setClearPopup(null), 950);

        if (res.linesCleared >= 2 || nextCombo >= 2) {
          setBurstVariant('combo');
          setBurstTick((t) => t + 1);
        }
      }
      if (mechRes.mech.closingSpace?.warningActive && !mech.closingSpace?.warningActive) {
        playTelegraphWarningSound();
      }

      let beatBest = newBestInSegmentRef.current;
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        persistBestScore(nextScore);
        beatBest = true;
        newBestInSegmentRef.current = true;
        setIsNewBest(true);
        recordGameResult({
          gameId: 'block-fit',
          score: nextScore,
          label: `${nextScore} pts`,
          xpEarned: 0,
          incrementSession: false,
        });
      }

      const remainingTray = tray.map((p, idx) => (idx === trayIdx ? null : p));
      const trayEmpty = remainingTray.every((p) => p === null);
      let nextTray = trayEmpty ? generateTray(res.grid) : remainingTray;
      if (trayEmpty && mechRes.spawnHazardNow) {
        const riskyPiece = generateRiskyPiece();
        if (canPlacePieceAnywhere(res.grid, riskyPiece)) {
          nextTray = [nextTray[0], nextTray[1], riskyPiece];
        }
      }
      setTray(nextTray);
      const nextSelected = nextTray.findIndex((p) => Boolean(p));
      setSelectedTrayIndex(nextSelected >= 0 ? nextSelected : 0);

      if (!hasAnyValidPlacement(res.grid, nextTray)) {
        setGameOver(true);
        playLossSound();
        saveGhostIfBest(ghostRecRef.current, nextScore);
        unlockActionAds({ trigger: 'block_fit_over' });
        requestInterRunBreak();

        if (!gameOverRecordedRef.current) {
          gameOverRecordedRef.current = true;
          const firstCompletion = !completionTrackedRef.current;
          const rec = recordGameResult({
            gameId: 'block-fit',
            score: nextScore,
            label: `${nextScore} pts`,
            xpEarned: firstCompletion ? 15 : 0,
            incrementSession: firstCompletion,
          });
          if (rec?.isNewBest) {
            beatBest = true;
            newBestInSegmentRef.current = true;
            setIsNewBest(true);
            setBurstVariant('win');
            setBurstTick((t) => t + 1);
          }
          if (firstCompletion) {
            completionTrackedRef.current = true;
            const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
            trackGameCompleted({
              gameId: 'block-fit',
              mode: 'standard',
              score: nextScore,
              durationSec,
              moves: nextMoves,
              won: beatBest,
              isNewBest: beatBest,
              extra: { lines_cleared: nextLines },
            });
          }
        }
      }
    },
    [
      bestScore,
      combo,
      gameOver,
      grid,
      isNewBest,
      linesCleared,
      mech,
      moves,
      requestAutoFullscreen,
      scheduleTimer,
      score,
      selectedPiece,
      selectedTrayIndex,
      tray,
    ]
  );

  const handleBankPot = useCallback(() => {
    const res = bankBlockFitPot(mech);
    if (res.bankedDelta <= 0) return;
    playBankPotSound();
    const nextScore = score + res.bankedDelta;
    setMech(res.mech);
    setScore(nextScore);
    setStatusNotice(`Banked +${res.bankedDelta} pts.`);
    if (nextScore > bestScore) {
      setBestScore(nextScore);
      persistBestScore(nextScore);
      setIsNewBest(true);
    }
  }, [bestScore, mech, score]);

  const handleSpendEnergy = useCallback(
    (mode) => {
      const res = spendBlockFitEnergy(mech, mode, grid);
      if (!res.spent) return;
      if (mode === 'overdrive') {
        playPowerSpikeSound();
      } else {
        playLineClearSound(1, 1);
        setGrid(res.grid);
      }
      setMech(res.mech);
      if (res.notice) setStatusNotice(res.notice);
    },
    [grid, mech]
  );

  const handleSelectPerk = useCallback((perk) => {
    playClickSound();
    setMech((prev) => selectBlockFitPerk(prev, perk));
    if (perk?.name) setStatusNotice(`Equipped ${perk.name}.`);
  }, []);

  const handleCellClick = useCallback(
    (row, col) => {
      placePieceAt(row, col, selectedPiece, selectedTrayIndex);
    },
    [placePieceAt, selectedPiece, selectedTrayIndex]
  );

  const handleTrayPointerDown = useCallback(
    (e, idx) => {
      if (!isFullscreenRef.current || !hasStartedRef.current || isPausedRef.current) return;
      const piece = tray[idx];
      if (!piece || gameOver) return;
      const pointerType = e.pointerType || (lastPointerTypeRef.current === 'touch' ? 'touch' : 'mouse');
      if (e.pointerType) {
        lastPointerTypeRef.current = e.pointerType;
      }
      dragSessionRef.current = {
        idx,
        piece,
        pointerType,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
      };
    },
    [gameOver, tray]
  );

  useEffect(() => {
    const onPointerMove = (e) => {
      const sess = dragSessionRef.current;
      if (!sess || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
      const dist = Math.hypot(e.clientX - sess.startX, e.clientY - sess.startY);
      if (!sess.active) {
        if (dist <= 10) return;
        sess.active = true;
        setSelectedTrayIndex(sess.idx);
        setStatusNotice('');
        requestAutoFullscreen();
      }
      const yOffset = sess.pointerType === 'touch' ? 56 : 0;
      setDragGhost({ piece: sess.piece, x: e.clientX, y: e.clientY - yOffset });
      const rect = gridRef.current?.getBoundingClientRect();
      const anchor = resolveDraggedGridAnchor({
        clientX: e.clientX,
        clientY: e.clientY,
        gridRect: rect,
        piece: sess.piece,
        pointerType: sess.pointerType,
      });
      setPreviewAnchor(anchor);
    };

    const finishDrag = (e, shouldPlace) => {
      const sess = dragSessionRef.current;
      if (!sess) return;
      dragSessionRef.current = null;
      setDragGhost(null);
      if (!sess.active) return;
      suppressNextTrayClickRef.current = true;
      window.setTimeout(() => {
        suppressNextTrayClickRef.current = false;
      }, 60);
      const rect = gridRef.current?.getBoundingClientRect();
      const anchor = shouldPlace
        ? resolveDraggedGridAnchor({
            clientX: e.clientX,
            clientY: e.clientY,
            gridRect: rect,
            piece: sess.piece,
            pointerType: sess.pointerType,
          })
        : null;
      setPreviewAnchor(null);
      if (anchor) {
        placePieceAt(anchor.row, anchor.col, sess.piece, sess.idx);
      }
    };

    const onPointerUp = (e) => finishDrag(e, true);
    const onPointerCancel = (e) => finishDrag(e, false);

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [placePieceAt, requestAutoFullscreen]);

  const handleRefreshTray = useCallback(async () => {
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'refresh_tray',
      streak: combo,
    });
    if (res?.granted) {
      let nextGrid = grid;
      let nextTray = generateTray(grid);
      if (!hasAnyValidPlacement(nextGrid, nextTray)) {
        const rescue = generateRescueTray(grid);
        nextGrid = rescue.grid;
        nextTray = rescue.tray;
      }
      if (nextGrid !== grid) {
        setGrid(nextGrid);
      }
      setTray(nextTray);
      setSelectedTrayIndex(0);
      setGameOver(false);
      setEndedManually(false);
      gameOverRecordedRef.current = false;
      newBestInSegmentRef.current = false;
      setStatusNotice('Fresh 3-piece tray dealt.');
      trackUsageAction('block_fit_refresh_tray', { score });
    }
  }, [combo, grid, rewarded, score]);

  return (
    <AppShell
      routeKey="game-block-fit"
      contentGroup="gaming_hub_block_fit"
      gameId="block-fit"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: combo }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          <GamePageHeader
            gameId="block-fit"
            icon={Grid3x3}
            iconClassName="bg-teal-500/15 text-teal-700 dark:text-teal-300"
            title="Block Fit"
            description="Place polyomino pieces onto the 8×8 grid to clear full rows and columns."
          />

          {/* 8x8 Interactive Board + 3-Piece Tray inside GamePlayArena */}
        <GamePlayArena
          gameId="block-fit"
          active={isFullscreen}
          requireFullscreen={true}
          edgeToEdge={true}
          hideFullscreenHeader={true}
          paused={isPaused && !gameOver}
          ended={gameOver}
          musicMood="chill"
          musicPlaying={isFullscreen && hasStarted && !isPaused && !gameOver}
          title="Block Fit"
          controls={null}
          onStartFullscreen={handleStartFullscreen}
          onPause={hasStarted && !isPaused && !gameOver ? handlePauseGame : null}
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          isAuthenticated={auth?.isAuthenticated}
          onSignIn={auth?.signIn}
        >
          <div
            className={
              isFullscreen
                ? 'relative w-full h-full flex flex-col items-center justify-center gap-3 px-3 pt-[calc(max(0.75rem,env(safe-area-inset-top))+4.25rem)] pb-[max(1rem,env(safe-area-inset-bottom))]'
                : 'relative w-full'
            }
          >
            {/* Screen 1: Full-Screen Start Overlay */}
            {isFullscreen && !hasStarted && (
              <GameIntroOverlay
                gameId="block-fit"
                testId="block-fit-intro-overlay"
                startTestId="block-fit-start-btn"
                startLabel="Start Game"
                objective="Drag or tap polyomino shapes onto the 8×8 grid to clear full rows and columns."
                controlsHint="Drag pieces onto the grid, or tap a piece then tap a cell"
                surface="adaptive"
                onBack={handleEndGame}
                onStart={handleBeginFromIntro}
              />
            )}

            {/* Screen 2: Chromeless Gameplay HUD with Inline Top-Right Pause Button */}
            {isFullscreen && hasStarted && !gameOver && (
              <ArcadeGameplayHud
                testId="block-fit-hud"
                dimmed={isPaused}
                surface="adaptive"
                leftMetric={{ label: 'Best', value: bestScore, testId: 'block-fit-hud-best' }}
                centerMetric={{ label: 'Score', value: score, testId: 'block-fit-hud-score' }}
                rightSlot={
                  !isPaused && !gameOver ? (
                    <ArcadePauseButton
                      testId="block-fit-pause-btn"
                      placement="inline"
                      onClick={handlePauseGame}
                    />
                  ) : null
                }
              />
            )}

            {isFullscreen && hasStarted && !gameOver && (
              <div className="w-full max-w-[468px] space-y-1">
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
                {(mech.telegraphedHazard || mech.closingSpace?.warningActive || mech.lastEventLabel) && (
                  <div
                    data-testid="block-fit-mech-banner"
                    className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200"
                  >
                    {mech.telegraphedHazard && (
                      <span className="rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5">
                        Next 3x piece: {mech.telegraphedHazard.label} in {mech.telegraphedHazard.turnsUntilSpawn}
                      </span>
                    )}
                    {mech.closingSpace?.warningActive && (
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5">
                        Border pressure in {Math.ceil(mech.closingSpace.secondsToShrink || 0)}s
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

            <div
              className={`relative mx-auto ${
                isFullscreen
                  ? 'w-[min(92vw,46dvh)] sm:w-[min(92vw,50dvh)] max-w-[468px]'
                  : 'w-full max-w-[400px]'
              }`}
            >
              {clearPopup && (
                <div
                  key={clearPopup.id}
                  data-testid="block-fit-clear-popup"
                  className="sb-float-delta pointer-events-none absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-full border border-[#E5A91A] bg-gradient-to-b from-[#FFE680] to-[#FFC943] px-3.5 py-1 font-display text-xs font-extrabold tracking-wide text-[#182B49] shadow-[0_4px_14px_rgba(245,174,15,0.40)]"
                >
                  {clearPopup.text}
                </div>
              )}

              <div
                ref={gridRef}
                data-testid="block-fit-grid"
                role="grid"
                aria-label="Block Fit 8 by 8 puzzle grid"
                onMouseLeave={() => setPreviewAnchor(null)}
                onPointerLeave={() => setPreviewAnchor(null)}
                className={`sb-play-surface touch-none overscroll-none grid grid-cols-8 gap-1 sm:gap-1.5 rounded-[22px] border-2 border-[#D2C7B2] dark:border-[#2A3558] bg-[#EDE6D7] dark:bg-[#0E1428] p-2 sm:p-2.5 shadow-[inset_0_2px_6px_rgba(24,43,73,0.08),0_12px_28px_rgba(24,43,73,0.10)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.48),0_14px_32px_rgba(0,0,0,0.45)] select-none ${
                  shakeBoard ? 'ct-loss-shake' : ''
                }`}
              >
                {grid.map((rowArr, r) =>
                  rowArr.map((cellColor, c) => {
                    const key = `${r}:${c}`;
                    const isPreview = previewMeta.cellKeys.has(key);
                    const isLinePreview = previewMeta.clearRows.has(r) || previewMeta.clearCols.has(c);
                    const isPlaced = placedKeys.has(key);
                    const isClearing = clearingKeys.has(key);
                    const isShortcutCross =
                      isFullscreen &&
                      hasStarted &&
                      mech.shortcutCrossCell &&
                      mech.shortcutCrossCell.row === r &&
                      mech.shortcutCrossCell.col === c;

                    let style = undefined;
                    if (cellColor) {
                      style = {
                        backgroundColor: cellColor,
                        backgroundImage:
                          'linear-gradient(180deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.04) 44%, rgba(0,0,0,0.20) 100%)',
                        boxShadow:
                          'inset 0 1.5px 0 rgba(255,255,255,0.55), inset 0 -2px 0 rgba(0,0,0,0.26), 0 1px 2px rgba(15,23,42,0.20)',
                      };
                    } else if (isPreview && selectedPiece) {
                      style = previewMeta.valid
                        ? {
                            backgroundColor: 'rgba(16, 185, 129, 0.34)',
                            boxShadow:
                              'inset 0 0 0 1.5px rgba(16, 185, 129, 0.90), 0 0 10px rgba(16, 185, 129, 0.24)',
                          }
                        : {
                            backgroundColor: 'rgba(244, 63, 94, 0.32)',
                            boxShadow: 'inset 0 0 0 1.5px rgba(244, 63, 94, 0.85)',
                          };
                    }

                    return (
                      <button
                        key={key}
                        type="button"
                        role="gridcell"
                        data-testid={`block-fit-cell-${r}-${c}`}
                        data-filled={cellColor ? 'true' : 'false'}
                        data-preview={isPreview ? (previewMeta.valid ? 'valid' : 'invalid') : 'none'}
                        aria-label={`Row ${r + 1} Column ${c + 1}${cellColor ? ' filled' : ' empty'}`}
                        onTouchStart={() => {
                          lastPointerTypeRef.current = 'touch';
                        }}
                        onPointerDown={(e) => {
                          if (e.pointerType) {
                            lastPointerTypeRef.current = e.pointerType;
                          }
                        }}
                        onMouseEnter={() => {
                          if (lastPointerTypeRef.current !== 'touch') {
                            setPreviewAnchor({ row: r, col: c });
                          }
                        }}
                        onFocus={() => {
                          if (lastPointerTypeRef.current !== 'touch') {
                            setPreviewAnchor({ row: r, col: c });
                          }
                        }}
                        onClick={() => handleCellClick(r, c)}
                        style={style}
                        className={`aspect-square rounded-[7px] border transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          cellColor
                            ? isLinePreview
                              ? 'border-amber-300 ring-2 ring-amber-400/80 brightness-110'
                              : 'border-black/20 dark:border-white/15'
                            : isPreview
                              ? previewMeta.valid
                                ? isLinePreview
                                  ? 'border-emerald-500 dark:border-emerald-400 ring-2 ring-amber-400/80'
                                  : 'border-emerald-500 dark:border-emerald-400 ring-1 ring-emerald-400/65'
                                : 'border-rose-500 dark:border-rose-400 ring-1 ring-rose-400/60'
                              : isLinePreview
                                ? 'border-amber-400 bg-amber-400/25 ring-1 ring-amber-400/65'
                                : isShortcutCross
                                  ? 'border-amber-400/80 bg-[#FFF8DC] dark:bg-[#23203A] ring-1 ring-amber-400/50'
                                  : 'border-[#D4CBB9]/85 dark:border-[#253050]/90 bg-[#FAF7F0] dark:bg-[#141C34] shadow-[inset_0_1.5px_3px_rgba(24,43,73,0.07)] dark:shadow-[inset_0_1.5px_4px_rgba(0,0,0,0.45)] hover:border-teal-500/50 dark:hover:border-teal-400/50'
                        } ${isPlaced ? 'sb-tile-pop' : ''} ${isClearing ? 'sb-row-clear-sweep' : ''}`}
                      />
                    );
                  })
                )}
              </div>

              {dragGhost && (
                <div
                  data-testid="block-fit-drag-ghost"
                  aria-hidden="true"
                  className="pointer-events-none fixed z-[80] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-emerald-500/55 bg-paper-card/90 dark:bg-[#111830]/90 p-2 shadow-lg backdrop-blur-sm"
                  style={{ left: dragGhost.x, top: dragGhost.y }}
                >
                  <div
                    className="grid gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${dragGhost.piece.cols}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: dragGhost.piece.rows }).map((_, pr) =>
                      Array.from({ length: dragGhost.piece.cols }).map((__, pc) => {
                        const hasCell = dragGhost.piece.cells.some(([cr, cc]) => cr === pr && cc === pc);
                        return (
                          <span
                            key={`${pr}-${pc}`}
                            className="h-4 w-4 rounded-[4px]"
                            style={
                              hasCell
                                ? {
                                    backgroundColor: dragGhost.piece.color,
                                    backgroundImage:
                                      'linear-gradient(180deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.04) 45%, rgba(0,0,0,0.22) 100%)',
                                    boxShadow:
                                      'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -1.5px 0 rgba(0,0,0,0.26)',
                                  }
                                : { backgroundColor: 'transparent' }
                            }
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Essential 3-Piece Tray stacked cleanly below block-fit-grid */}
            {isFullscreen && hasStarted && !isPaused && !gameOver && (
              <div className="mx-auto w-full max-w-[468px] shrink-0 rounded-2xl border border-paper-border/85 dark:border-[#2A3558] bg-paper-card/90 dark:bg-[#111830]/90 px-3 py-2.5 shadow-sm backdrop-blur-md space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold text-paper-ink dark:text-graphite-ink">
                    <Zap className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                    <span>Piece Tray</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="truncate max-w-[150px] sm:max-w-none">
                      {selectedPiece ? `Selected: ${selectedPiece.label}` : 'Place pieces to deal'}
                    </span>
                    <button
                      type="button"
                      onClick={handleRefreshTray}
                      data-testid="block-fit-arena-refresh-btn"
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[#E5A91A]/60 bg-[#FFC943]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#8A5200] dark:text-[#FFE066] hover:bg-[#FFC943]/30 transition-colors"
                    >
                      <Film className="h-3 w-3" aria-hidden="true" />
                      <span>Refresh Tray</span>
                    </button>
                  </div>
                </div>

                <div
                  data-testid="block-fit-tray"
                  className="sb-play-surface touch-none overscroll-none grid grid-cols-3 gap-2 sm:gap-2.5"
                  role="group"
                  aria-label="Block Fit piece tray"
                >
                  {tray.map((piece, idx) => {
                    const active = selectedTrayIndex === idx && Boolean(piece);
                    const cellSet = piece ? new Set(piece.cells.map(([r, c]) => `${r}:${c}`)) : new Set();
                    return (
                      <button
                        key={piece ? piece.uid : `empty-${idx}`}
                        type="button"
                        disabled={!piece || gameOver}
                        onTouchStart={() => {
                          lastPointerTypeRef.current = 'touch';
                        }}
                        onPointerDown={(e) => handleTrayPointerDown(e, idx)}
                        onClick={() => handleSelectTray(idx)}
                        data-testid={`tray-piece-${idx}`}
                        aria-pressed={active}
                        aria-label={piece ? piece.label : `Placed piece slot ${idx + 1}`}
                        className={`relative flex min-h-[72px] sm:min-h-[84px] flex-col items-center justify-center rounded-2xl border-2 p-2 sm:p-2.5 transition-all select-none touch-none ${
                          !piece
                            ? 'border-dashed border-paper-border/60 dark:border-[#2A3558]/70 bg-paper-surface/40 dark:bg-[#0D1326]/50 opacity-45 cursor-not-allowed'
                            : active
                              ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-500/10 ring-2 ring-emerald-500/30 shadow-[0_4px_12px_rgba(16,185,129,0.18)] -translate-y-0.5'
                              : 'border-paper-border dark:border-[#2D3960] bg-paper-surface dark:bg-[#17203D] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-teal-500/50 dark:hover:border-teal-400/50'
                        }`}
                      >
                        {piece ? (
                          <div
                            className="grid gap-1"
                            style={{
                              gridTemplateColumns: `repeat(${piece.cols}, minmax(0, 1fr))`,
                            }}
                            aria-hidden="true"
                          >
                            {Array.from({ length: piece.rows }).map((_, pr) =>
                              Array.from({ length: piece.cols }).map((__, pc) => {
                                const filled = cellSet.has(`${pr}:${pc}`);
                                return (
                                  <span
                                    key={`${pr}-${pc}`}
                                    className="h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-[4px]"
                                    style={
                                      filled
                                        ? {
                                            backgroundColor: piece.color,
                                            backgroundImage:
                                              'linear-gradient(180deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.04) 45%, rgba(0,0,0,0.22) 100%)',
                                            boxShadow:
                                              'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -1.5px 0 rgba(0,0,0,0.26)',
                                            border: '1px solid rgba(0,0,0,0.18)',
                                          }
                                        : {
                                            backgroundColor: 'transparent',
                                            border: '1px solid transparent',
                                          }
                                    }
                                  />
                                );
                              })
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Placed
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {statusNotice && (
                  <p
                    data-testid="block-fit-status-notice"
                    role="status"
                    className="text-center text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    {statusNotice}
                  </p>
                )}
              </div>
            )}

            {/* Screen 3: In-Fullscreen Pause Overlay */}
            {isFullscreen && hasStarted && isPaused && !gameOver && (
              <GamePauseOverlay
                gameId="block-fit"
                testId="block-fit-paused-overlay"
                resumeTestId="block-fit-resume-btn"
                restartTestId="game-pause-restart-btn"
                endGameTestId="block-fit-pause-end-btn"
                surface="adaptive"
                onResume={() => setIsPaused(false)}
                onRestart={handleNewGame}
                onEndGame={handlePauseEndGame}
              />
            )}

            {/* Screen 4: Post-Game Result Card */}
            {isFullscreen && gameOver && (() => {
              const blockFitShare = buildBlockFitShareMoment({
                linesCleared,
                bestCombo,
                maxClearAtOnce,
                moves,
                isNewBest,
              });
              return (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-paper-bg/85 dark:bg-[#080F27]/85 backdrop-blur-sm px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
                  <PostGameResultCard
                    testId="game-block-fit-over"
                    variant="adaptive"
                    gameId="block-fit"
                    gameTitle="Block Fit"
                    headline={endedManually ? 'Session Complete' : 'No valid placements left'}
                    subheadline={`${linesCleared} ${linesCleared === 1 ? 'line' : 'lines'} cleared`}
                    score={score}
                    scoreUnit="pts"
                    personalBest={Math.max(bestScore, score)}
                    targetGoal={Math.max(bestScore, 1000)}
                    isNewBest={isNewBest}
                    xpEarned={15}
                    highlights={[
                      { label: 'Lines Cleared', value: String(linesCleared) },
                      { label: 'Moves', value: String(moves) },
                      { label: 'Best Combo', value: `${bestCombo}x` },
                    ]}
                    onRevive={endedManually ? null : handleRefreshTray}
                    reviveTestId="gameover-refresh-tray-btn"
                    reviveLabel="Refresh Tray"
                    playAgainTestId="play-again-block-fit-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={handleNewGame}
                    onExitFullscreen={handleEndGame}
                    extraActions={
                      <ShareScoreButton
                        gameId="block-fit"
                        score={score}
                        isNewBest={isNewBest}
                        headline={blockFitShare.headline}
                        highlight={blockFitShare.highlight}
                        stats={blockFitShare.stats}
                        playerName={auth?.user?.displayName || auth?.user?.name || ''}
                        testId="blockfit-share-btn"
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
              title="Line Milestone Upgrade"
              subtitle="Pick one perk to stack synergies for this run"
              variant="adaptive"
            />
          </div>
        </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="block-fit" gameName="Block Fit" auth={auth} localBest={bestScore} />
        </div>

        {/* How to play */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="block-fit"
            goal="Place polyomino pieces onto the 8×8 grid to complete full rows or columns. Completed lines clear to make space for the next tray."
            controls={[
              { label: 'Select piece', value: 'Click or tap a piece in the tray, or press keys 1, 2, or 3' },
              { label: 'Place piece', value: 'Hover or focus a cell to preview the footprint, then click or tap to place' },
              { label: 'Refresh tray', value: 'Use Refresh Tray if you want a fresh set of three pieces' },
            ]}
            tips={[
              'Rows or columns highlighted in amber will clear as soon as you place the selected piece.',
              'Clearing lines on consecutive placements increases your combo multiplier.',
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
