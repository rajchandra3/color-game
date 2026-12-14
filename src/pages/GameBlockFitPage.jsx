import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, Grid3x3, Maximize2, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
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
import { trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  BOARD_SIZE,
  canPlacePiece,
  createEmptyGrid,
  generateTray,
  getPreviewClearLines,
  hasAnyValidPlacement,
  placePiece,
} from '../services/games/blockFitEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playClickSound,
  playLineClearSound,
  playLossSound,
  playMissSound,
  playTilePressSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_SCORE_STORAGE_KEY = 'sb_block_fit_best';

const CROSS_GAME_LINKS = [
  { href: '/', id: 'hub', label: 'All Games' },
  { href: '/color-tile/', id: 'color_tile', label: 'Color Tile 3D' },
  { href: '/games/2048/', id: '2048', label: '2048 Chill' },
  { href: '/games/word-sprint/', id: 'word_sprint', label: 'Word Sprint' },
  { href: '/games/memory-pulse/', id: 'memory_pulse', label: 'Memory Pulse' },
  { href: '/games/tile-match/', id: 'tile_match', label: 'Tile Match' },
  { href: '/games/reaction-tap/', id: 'reaction_tap', label: 'Reaction Tap' },
  { href: '/games/snake-zen/', id: 'snake_zen', label: 'Snake Zen' },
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
  const [linesCleared, setLinesCleared] = useState(0);
  const [moves, setMoves] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [placedKeys, setPlacedKeys] = useState(() => new Set());
  const [clearingKeys, setClearingKeys] = useState(() => new Set());
  const [clearPopup, setClearPopup] = useState(null);
  const [shakeBoard, setShakeBoard] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [dragGhost, setDragGhost] = useState(null);

  const startedAtRef = useRef(Date.now());
  const gameOverRecordedRef = useRef(false);
  const timersRef = useRef([]);
  const gridRef = useRef(null);
  const lastPointerTypeRef = useRef('mouse');
  const dragSessionRef = useRef(null);
  const suppressNextTrayClickRef = useRef(false);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;

  const scheduleTimer = useCallback((fn, ms) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    trackGameStarted({ gameId: 'block-fit', mode: 'standard' });
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  const handleNewGame = useCallback(() => {
    playClickSound();
    resetExitPreference();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    const freshGrid = createEmptyGrid();
    const freshTray = generateTray(freshGrid);
    setGrid(freshGrid);
    setTray(freshTray);
    setSelectedTrayIndex(0);
    setPreviewAnchor(null);
    setScore(0);
    setCombo(0);
    setLinesCleared(0);
    setMoves(0);
    setIsNewBest(false);
    setGameOver(false);
    setStatusNotice('');
    setPlacedKeys(new Set());
    setClearingKeys(new Set());
    setClearPopup(null);
    setShakeBoard(false);
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    trackGameStarted({ gameId: 'block-fit', mode: 'standard', restart: true });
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
    dragSessionRef.current = null;
    setDragGhost(null);
    setPreviewAnchor(null);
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
    setLinesCleared(0);
    setMoves(0);
    setIsNewBest(false);
    setGameOver(false);
    setHasStarted(false);
    setIsPaused(false);
    setStatusNotice('');
    setPlacedKeys(new Set());
    setClearingKeys(new Set());
    setClearPopup(null);
    setShakeBoard(false);
    startedAtRef.current = Date.now();
    gameOverRecordedRef.current = false;
    exitFullscreen();
  }, [exitFullscreen]);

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
      if (!isFullscreenRef.current || isPausedRef.current) return;
      if (gameOver || !tray[idx]) return;
      playClickSound();
      setSelectedTrayIndex(idx);
      setStatusNotice('');
    },
    [gameOver, tray]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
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
      if (!isFullscreenRef.current || isPausedRef.current) return;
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

      const nextCombo = res.linesCleared > 0 ? combo + 1 : 0;
      const nextLines = linesCleared + res.linesCleared;
      const nextMoves = moves + 1;
      const nextScore = score + res.scoreDelta;

      setGrid(res.grid);
      setScore(nextScore);
      setCombo(nextCombo);
      setLinesCleared(nextLines);
      setMoves(nextMoves);
      setStatusNotice('');
      setPreviewAnchor(null);

      const nextPlaced = new Set(res.placedCells.map((p) => `${p.row}:${p.col}`));
      setPlacedKeys(nextPlaced);
      scheduleTimer(() => setPlacedKeys(new Set()), 320);

      if (res.linesCleared > 0) {
        playLineClearSound(res.linesCleared, nextCombo);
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

      let beatBest = isNewBest;
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        persistBestScore(nextScore);
        beatBest = true;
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
      const nextTray = trayEmpty ? generateTray(res.grid) : remainingTray;
      setTray(nextTray);
      const nextSelected = nextTray.findIndex((p) => Boolean(p));
      setSelectedTrayIndex(nextSelected >= 0 ? nextSelected : 0);

      if (!hasAnyValidPlacement(res.grid, nextTray)) {
        setGameOver(true);
        playLossSound();
        unlockActionAds({ trigger: 'block_fit_over' });
        requestInterRunBreak();

        if (!gameOverRecordedRef.current) {
          gameOverRecordedRef.current = true;
          const rec = recordGameResult({
            gameId: 'block-fit',
            score: nextScore,
            label: `${nextScore} pts`,
            xpEarned: 15,
            incrementSession: true,
          });
          if (rec?.isNewBest) {
            beatBest = true;
            setIsNewBest(true);
            setBurstVariant('win');
            setBurstTick((t) => t + 1);
          }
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
    },
    [
      bestScore,
      combo,
      gameOver,
      grid,
      isNewBest,
      linesCleared,
      moves,
      requestAutoFullscreen,
      scheduleTimer,
      score,
      selectedPiece,
      selectedTrayIndex,
      tray,
    ]
  );

  const handleCellClick = useCallback(
    (row, col) => {
      placePieceAt(row, col, selectedPiece, selectedTrayIndex);
    },
    [placePieceAt, selectedPiece, selectedTrayIndex]
  );

  const handleTrayPointerDown = useCallback(
    (e, idx) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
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
      const nextTray = generateTray(grid);
      setTray(nextTray);
      setSelectedTrayIndex(0);
      setGameOver(false);
      gameOverRecordedRef.current = false;
      setStatusNotice('Fresh 3-piece tray dealt.');
      trackUsageAction('block_fit_refresh_tray', { score });
    }
  }, [combo, grid, rewarded, score]);

  return (
    <AppShell
      routeKey="game-block-fit"
      contentGroup="study_break_block_fit"
      gameId="block-fit"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: combo }}
    >
      <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2.5 sm:p-6 space-y-3 sm:space-y-4">
        <CelebrationBurst trigger={burstTick} variant={burstVariant} />

        {/* Compact Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 sm:pb-3 border-b border-paper-border dark:border-graphite-border">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">
              <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>8×8 spatial puzzle</span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
              Block Fit
            </h1>
            <p className="text-xs text-paper-muted dark:text-graphite-muted">
              Select a piece, preview its placement, and complete full rows or columns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              data-testid="score-block-fit-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Score
              </div>
              <div className="font-mono text-sm font-medium tabular-nums">{score}</div>
            </div>

            <div
              data-testid="best-block-fit-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Best
              </div>
              <div className="font-mono text-sm font-medium tabular-nums">{bestScore}</div>
            </div>

            <div
              data-testid="lines-block-fit-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Lines
              </div>
              <div className="font-mono text-sm font-medium tabular-nums">{linesCleared}</div>
            </div>

            {combo >= 1 && (
              <div
                data-testid="combo-block-fit-badge"
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-center"
              >
                <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Combo
                </div>
                <div className="font-mono text-sm font-medium tabular-nums text-amber-700 dark:text-amber-300">
                  x{combo}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleRefreshTray}
              data-testid="refresh-tray-btn"
              className="inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Refresh<span className="hidden sm:inline"> Tray</span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleResumeFullscreen}
              data-testid="block-fit-fullscreen-btn"
              className="inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Full screen</span>
            </button>

            <button
              type="button"
              onClick={handleNewGame}
              data-testid="new-run-block-fit-btn"
              className="inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-xl bg-paper-ink dark:bg-graphite-ink px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                New<span className="hidden sm:inline"> Run</span>
              </span>
            </button>
          </div>

          {statusNotice && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300" role="status">
              {statusNotice}
            </span>
          )}
        </div>

        {/* 8x8 Interactive Board + 3-Piece Tray inside GamePlayArena */}
        <GamePlayArena
          active={isFullscreen}
          requireFullscreen={true}
          paused={isPaused && !gameOver}
          ended={gameOver}
          musicMood="chill"
          musicPlaying={isFullscreen && !isPaused && !gameOver}
          title="Block Fit"
          metrics={[
            { label: 'Score', value: score },
            { label: 'Best', value: bestScore },
          ]}
          headerActions={null}
          onStartFullscreen={handleStartFullscreen}
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          stageClassName={isFullscreen ? 'px-2 md:px-4' : ''}
          controls={
            <div className="mx-auto w-full max-w-[460px] space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                <span className="inline-flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span>
                    Piece Tray<span className="hidden md:inline"> (keys 1–3)</span>
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="truncate max-w-[160px] sm:max-w-none">
                    {selectedPiece ? `Selected: ${selectedPiece.label}` : 'Place pieces to deal'}
                  </span>
                  {isFullscreen && (
                    <button
                      type="button"
                      onClick={handleRefreshTray}
                      data-testid="block-fit-arena-refresh-btn"
                      className="md:hidden inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                    >
                      <Film className="h-3 w-3" aria-hidden="true" />
                      <span>Refresh</span>
                    </button>
                  )}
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
                      aria-label={piece ? `${piece.label} (Key ${idx + 1})` : `Placed piece slot ${idx + 1}`}
                      className={`relative flex min-h-[78px] sm:min-h-[88px] flex-col items-center justify-center rounded-2xl border p-2 sm:p-2.5 transition-all select-none touch-none ${
                        !piece
                          ? 'border-dashed border-paper-border/60 dark:border-graphite-border/60 bg-paper-surface/40 dark:bg-graphite-surface/40 opacity-45 cursor-not-allowed'
                          : active
                            ? 'border-teal-600 dark:border-teal-400 bg-teal-500/10 ring-2 ring-teal-500/35 shadow-sm'
                            : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface hover:border-paper-ink/40 dark:hover:border-graphite-ink/40'
                      }`}
                    >
                      <kbd className="hidden md:inline-flex absolute right-2 top-1.5 rounded border border-paper-border dark:border-graphite-border px-1 py-0.5 font-mono text-[10px] leading-none text-paper-muted dark:text-graphite-muted">
                        {idx + 1}
                      </kbd>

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
                                  className="h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-[3px]"
                                  style={{
                                    backgroundColor: filled ? piece.color : 'transparent',
                                    border: filled ? '1px solid rgba(0,0,0,0.15)' : '1px solid transparent',
                                  }}
                                />
                              );
                            })
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-paper-muted dark:text-graphite-muted">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Placed
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        >
          <div
            className={`relative mx-auto ${
              isFullscreen
                ? 'w-[min(96vw,60dvh)] max-w-[520px] pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] md:pt-0'
                : 'w-full max-w-[400px]'
            }`}
          >
            {clearPopup && (
              <div
                key={clearPopup.id}
                data-testid="block-fit-clear-popup"
                className="sb-float-delta pointer-events-none absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-full bg-teal-700 px-3.5 py-1 font-mono text-xs font-medium text-white shadow-sm"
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
              className={`sb-play-surface touch-none overscroll-none grid grid-cols-8 gap-1 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-bg dark:bg-graphite-bg p-2 sm:p-2.5 select-none ${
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

                  let style = undefined;
                  if (cellColor) {
                    style = { backgroundColor: cellColor };
                  } else if (isPreview && selectedPiece) {
                    style = {
                      backgroundColor: previewMeta.valid
                        ? `${selectedPiece.color}88`
                        : 'rgba(229, 72, 77, 0.35)',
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
                      className={`aspect-square rounded-md border transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        cellColor
                          ? 'border-black/15 shadow-sm'
                          : isLinePreview
                            ? 'border-amber-400 bg-amber-400/25 ring-1 ring-amber-400/60'
                            : isPreview
                              ? previewMeta.valid
                                ? 'border-teal-500/60'
                                : 'border-pigment-red/70'
                              : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card hover:border-paper-ink/30 dark:hover:border-graphite-ink/30'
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
                className="pointer-events-none fixed z-[80] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-teal-500/40 bg-paper-card/90 dark:bg-graphite-card/90 p-1.5 shadow-md"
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
                          className="h-4 w-4 rounded-[3px]"
                          style={{
                            backgroundColor: hasCell ? dragGhost.piece.color : 'transparent',
                          }}
                        />
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {gameOver && (
              <div
                data-testid="game-block-fit-over"
                className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/20 dark:bg-black/45 backdrop-blur-sm p-4"
              >
                <div className="w-full max-w-[300px] rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 shadow-md flex flex-col items-center gap-3 text-center">
                  {isNewBest && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <Trophy className="h-3 w-3" aria-hidden="true" />
                      New personal best
                    </span>
                  )}
                  <h2 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
                    No valid placements left
                  </h2>
                  <div className="font-mono text-sm font-semibold tabular-nums text-paper-muted dark:text-graphite-muted">
                    {score} pts · {linesCleared} lines cleared
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleRefreshTray}
                      data-testid="gameover-refresh-tray-btn"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                    >
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Refresh Tray</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNewGame}
                      data-testid="play-again-block-fit-btn"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play Again</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </GamePlayArena>

        <GameLeaderboard gameId="block-fit" gameName="Block Fit" auth={auth} localBest={bestScore} />

        {/* How to play */}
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

        {/* Cross-Game Switch Bar */}
        <div
          data-testid="cross-game-bar"
          className="pt-3 border-t border-paper-border dark:border-graphite-border flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-medium text-paper-muted dark:text-graphite-muted">
            Switch game:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CROSS_GAME_LINKS.map((g) => (
              <a
                key={g.href}
                href={g.href}
                onClick={() =>
                  trackUsageAction('cross_game_clicked', {
                    from_game: 'block_fit',
                    to_game: g.id,
                  })
                }
                className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
              >
                {g.label}
              </a>
            ))}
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
