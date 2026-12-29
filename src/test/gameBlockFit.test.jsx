import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameBlockFitPage, buildBlockFitShareMoment, resolveDraggedGridAnchor } from '../pages/GameBlockFitPage.jsx';
import * as blockFitEngine from '../services/games/blockFitEngine.js';
import {
  BLOCK_ELEMENTS,
  BOARD_SIZE,
  PIECE_SHAPES,
  RISKY_PIECE_SHAPES,
  bankBlockFitPot,
  canPlacePiece,
  canPlacePieceAnywhere,
  cloneGrid,
  createBlockFitMechanicsState,
  createEmptyGrid,
  generateRescueTray,
  generateRiskyPiece,
  generateTray,
  getPreviewClearLines,
  hasAnyValidPlacement,
  placePiece,
  resolveBlockElementReaction,
  selectBlockFitPerk,
  spendBlockFitEnergy,
  stepBlockFitMechanics,
  tickBlockFitMechanics,
} from '../services/games/blockFitEngine.js';
import * as h5Ads from '../services/h5Ads.js';
import { markOnboardingSeen, resetOnboardingSeen } from '../services/onboarding.js';
import { readStudyBreakProfile, resetStudyBreakProfileForTest } from '../services/studyBreakProfile.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  resetStudyBreakProfileForTest();
  markOnboardingSeen();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage?.clear?.();
  resetStudyBreakProfileForTest();
  resetOnboardingSeen();
});

describe('blockFitEngine', () => {
  it('creates 8x8 empty grids, clones cleanly, and checks placement bounds & overlaps', () => {
    expect(BOARD_SIZE).toBe(8);
    expect(PIECE_SHAPES).toHaveLength(12);

    const grid = createEmptyGrid();
    expect(grid).toHaveLength(8);
    expect(grid[0]).toHaveLength(8);
    expect(grid[0][0]).toBeNull();

    const copy = cloneGrid(grid);
    copy[0][0] = '#E5484D';
    expect(grid[0][0]).toBeNull();

    const line3h = PIECE_SHAPES.find((p) => p.key === 'line-3h');
    expect(canPlacePiece(grid, line3h, 0, 5)).toBe(true);
    expect(canPlacePiece(grid, line3h, 0, 6)).toBe(false);
    expect(canPlacePiece(grid, line3h, -1, 0)).toBe(false);
    expect(canPlacePiece(grid, line3h, 0, -1)).toBe(false);
    expect(canPlacePiece(copy, line3h, 0, 0)).toBe(false);
    expect(canPlacePiece(grid, null, 0, 0)).toBe(false);
    expect(canPlacePiece([], line3h, 0, 0)).toBe(false);
  });

  it('previews and clears full rows and columns simultaneously with combo multipliers', () => {
    const grid = createEmptyGrid();
    for (let c = 0; c < 7; c += 1) {
      grid[2][c] = '#2563EB';
    }
    for (let r = 0; r < 8; r += 1) {
      if (r !== 2) grid[r][7] = '#2F9E66';
    }

    const dot = PIECE_SHAPES.find((p) => p.key === 'dot');
    expect(getPreviewClearLines(grid, dot, 2, 7)).toEqual({ rows: [2], cols: [7] });
    expect(getPreviewClearLines(grid, dot, 0, 7)).toEqual({ rows: [], cols: [] });

    const invalidRes = placePiece(grid, dot, 0, 7, 1);
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.linesCleared).toBe(0);

    const res = placePiece(grid, dot, 2, 7, 2);
    expect(res.valid).toBe(true);
    expect(res.clearedRows).toEqual([2]);
    expect(res.clearedCols).toEqual([7]);
    expect(res.linesCleared).toBe(2);
    expect(res.scoreDelta).toBe(10 + (2 * 100 + 60) * 2);
    expect(res.grid[2][0]).toBeNull();
    expect(res.grid[0][7]).toBeNull();
  });

  it('biases generateTray so at least one piece fits when space exists and detects game over when none fit', () => {
    const grid = createEmptyGrid();
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        grid[r][c] = '#8B5CF6';
      }
    }
    // Leave only a single 1x1 cell open
    grid[4][4] = null;

    const dot = PIECE_SHAPES.find((p) => p.key === 'dot');
    const square2 = PIECE_SHAPES.find((p) => p.key === 'square-2');
    expect(canPlacePieceAnywhere(grid, dot)).toBe(true);
    expect(canPlacePieceAnywhere(grid, square2)).toBe(false);
    expect(hasAnyValidPlacement(grid, [square2])).toBe(false);
    expect(hasAnyValidPlacement(grid, null)).toBe(false);

    // Force rng to pick square-2 (index 6) first so bias fallback replaces tray[0] with dot
    const tray = generateTray(grid, () => 0.55);
    expect(tray).toHaveLength(3);
    expect(hasAnyValidPlacement(grid, tray)).toBe(true);
    expect(tray[0].key).toBe('dot');

    // Completely full grid -> no valid placement anywhere until generateRescueTray clears a 2x2 center pocket
    grid[4][4] = '#8B5CF6';
    expect(canPlacePieceAnywhere(grid, dot)).toBe(false);
    const fullTray = generateTray(grid, () => 0);
    expect(hasAnyValidPlacement(grid, fullTray)).toBe(false);
    const rescued = generateRescueTray(grid, () => 0);
    expect(hasAnyValidPlacement(rescued.grid, rescued.tray)).toBe(true);
  });

  it('integrates 20 game-feel mechanics: risky 3x piece, elemental collisions, cross-clear shortcut, pot bank, energy row-clear/surge, and perks', () => {
    expect(RISKY_PIECE_SHAPES).toHaveLength(3);
    expect(Object.keys(BLOCK_ELEMENTS)).toEqual(['fire', 'frost', 'shock']);
    expect(resolveBlockElementReaction('frost', 'shock').collided).toBe(true);
    expect(resolveBlockElementReaction('fire', 'frost').label).toBe('Thermal Burst');
    expect(resolveBlockElementReaction('fire', 'shock').label).toBe('Arc Surge');
    expect(resolveBlockElementReaction('fire', 'fire').collided).toBe(false);

    const risky = generateRiskyPiece(() => 0);
    expect(risky.risky).toBe(true);

    let mech = createBlockFitMechanicsState(() => 0);
    mech = { ...mech, lastElement: 'frost', shortcutCrossCell: { row: 2, col: 2 } };
    const grid = createEmptyGrid();
    grid[0][0] = '#2563EB';
    grid[0][1] = '#2563EB';

    const res = stepBlockFitMechanics(mech, {
      piece: risky,
      row: 1,
      col: 1,
      clearedRows: [2],
      clearedCols: [2],
      linesCleared: 2,
      totalLinesCleared: 3,
      scoreDelta: 260,
      nowMs: 2000,
      elapsedSec: 40,
      grid,
      score: 300,
      bestScore: 900,
      rng: () => 0.1,
    });
    expect(res.riskResult?.risky).toBe(true);
    expect(res.bonusScore).toBeGreaterThan(0);
    expect(res.reaction?.collided).toBe(true);
    expect(res.shortcutResult?.triggered).toBe(true);
    expect(res.mech.pendingPerks).toHaveLength(3);
    expect(res.mech.pot.unbanked).toBeGreaterThan(0);

    const equipped = selectBlockFitPerk(res.mech, res.mech.pendingPerks[0]);
    expect(equipped.ownedPerks).toHaveLength(1);

    const banked = bankBlockFitPot(equipped);
    expect(banked.bankedDelta).toBeGreaterThan(0);

    const fullEnergy = { ...banked.mech, energy: { ...banked.mech.energy, current: 100 } };
    const surv = spendBlockFitEnergy(fullEnergy, 'survive', grid);
    expect(surv.spent).toBe(true);
    expect(surv.clearedRow).toBe(0);
    expect(surv.grid[0][0]).toBeNull();

    const over = spendBlockFitEnergy({ ...surv.mech, energy: { ...surv.mech.energy, current: 100 } }, 'overdrive', grid);
    expect(over.spent).toBe(true);
    expect(over.mech.powerSpike.active).toBe(true);

    const ticked = tickBlockFitMechanics(over.mech, 1, 50);
    expect(ticked.powerSpike.remainingSec).toBeLessThan(over.mech.powerSpike.remainingSec);
  });
});

describe('GameBlockFitPage', () => {
  it('places tray pieces, clears lines with combo popup, deals new tray, and updates best score', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const dot = { ...PIECE_SHAPES.find((p) => p.key === 'dot'), uid: 'd1', rows: 1, cols: 1 };
    const line4h = { ...PIECE_SHAPES.find((p) => p.key === 'line-4h'), uid: 'l4a', rows: 1, cols: 4 };
    const line4h2 = { ...PIECE_SHAPES.find((p) => p.key === 'line-4h'), uid: 'l4b', rows: 1, cols: 4 };

    vi.spyOn(blockFitEngine, 'generateTray').mockImplementation(() => [
      { ...line4h, uid: `l4a-${Math.random()}` },
      { ...line4h2, uid: `l4b-${Math.random()}` },
      { ...dot, uid: `d1-${Math.random()}` },
    ]);

    render(<GameBlockFitPage />);
    expect(screen.queryByTestId('block-fit-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('new-run-block-fit-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('refresh-tray-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cross-game-bar')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-grid')).toBeInTheDocument();
    expect(screen.getByTestId('block-fit-grid')).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('tray-piece-0')).not.toBeInTheDocument();

    // Full screen gate: inline edge click ignored when not fullscreen
    fireEvent.click(screen.getByTestId('block-fit-cell-0-7'));
    expect(screen.queryByTestId('block-fit-status-notice')).not.toBeInTheDocument();

    // Entering full screen opens Screen 1 (GameIntroOverlay) with no fullscreen header and tray hidden
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-intro-overlay')).toBeInTheDocument();
    expect(screen.queryByTestId('block-fit-tray')).not.toBeInTheDocument();

    // Placement & keyboard 1-3 are blocked while intro overlay (!hasStarted) is open
    fireEvent.click(screen.getByTestId('block-fit-cell-0-0'));
    fireEvent.keyDown(window, { key: '2' });
    expect(screen.getByTestId('block-fit-cell-0-0')).toHaveAttribute('data-filled', 'false');

    // Back button on intro overlay exits fullscreen cleanly
    fireEvent.click(screen.getByTestId('arcade-intro-back-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Re-enter fullscreen, start game, and test Pause -> End Game at 0 progress (exits fullscreen without result card)
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('block-fit-start-btn'));
    expect(screen.queryByTestId('block-fit-intro-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-hud')).toBeInTheDocument();
    expect(screen.getByTestId('block-fit-hud-score')).toHaveTextContent('Score0');
    expect(screen.getByTestId('block-fit-hud-best')).toHaveTextContent('Best0');
    expect(screen.getByTestId('block-fit-pause-btn')).toBeInTheDocument();
    expect(screen.getByTestId('tray-piece-0')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('block-fit-arena-refresh-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();

    // Verify <kbd> badges and "(keys 1–3)" label are completely stripped from tray UI
    const trayEl = screen.getByTestId('block-fit-tray');
    expect(trayEl.querySelectorAll('kbd')).toHaveLength(0);
    expect(screen.queryByText(/\(keys 1–3\)/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('block-fit-pause-btn'));
    expect(screen.getByTestId('block-fit-paused-overlay')).toBeInTheDocument();
    expect(screen.queryByTestId('block-fit-tray')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('block-fit-pause-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('game-block-fit-over')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Start run again to test Escape -> inline pause -> Resume + full gameplay
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('block-fit-start-btn'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('block-fit-paused-overlay')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    // Paused inline click is blocked until Resume Full Screen
    fireEvent.click(screen.getByTestId('block-fit-cell-0-0'));
    expect(screen.getByTestId('block-fit-cell-0-0')).toHaveAttribute('data-filled', 'false');
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');

    // Hover out of bounds -> invalid preview, click -> shake + notice
    const edgeCell = screen.getByTestId('block-fit-cell-0-7');
    fireEvent.mouseEnter(edgeCell);
    expect(edgeCell).toHaveAttribute('data-preview', 'invalid');
    fireEvent.click(edgeCell);
    expect(screen.getByTestId('block-fit-status-notice')).toHaveTextContent(/Doesn't fit/i);
    fireEvent.mouseLeave(screen.getByTestId('block-fit-grid'));

    // Focus + click first 4-tile bar at (0, 0)
    const startCell = screen.getByTestId('block-fit-cell-0-0');
    fireEvent.focus(startCell);
    expect(startCell).toHaveAttribute('data-preview', 'valid');
    fireEvent.click(startCell);
    expect(screen.getByTestId('block-fit-cell-0-0')).toHaveAttribute('data-filled', 'true');
    expect(screen.getByTestId('block-fit-hud-score')).toHaveTextContent('Score40');
    expect(readStudyBreakProfile().bestScores['block-fit'].score).toBe(40);

    // Explicitly click tray-piece-1 to select, place at (1, 0) (no clear yet)
    fireEvent.click(screen.getByTestId('tray-piece-1'));
    fireEvent.click(screen.getByTestId('block-fit-cell-1-0'));

    // Desktop keyboard shortcut '3' still selects 3rd piece under the hood -> place at (7, 0) to deal fresh tray
    fireEvent.keyDown(window, { key: '3' });
    fireEvent.click(screen.getByTestId('block-fit-cell-7-0'));
    await waitFor(() => {
      expect(screen.getByTestId('tray-piece-0')).not.toBeDisabled();
    });

    // Consecutive clears: place at (0, 4) -> CLEAR (x1), then immediately place at (1, 4) -> COMBO x2!
    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByTestId('block-fit-cell-0-4'));
    });
    expect(screen.getByTestId('block-fit-hud-score')).toHaveTextContent('Score230');
    expect(screen.getByTestId('block-fit-clear-popup')).toHaveTextContent('Line clear +140');
    expect(screen.getByTestId('block-fit-cell-0-0')).toHaveAttribute('data-filled', 'false');

    await act(async () => {
      fireEvent.click(screen.getByTestId('block-fit-cell-1-4'));
    });
    expect(screen.getByTestId('block-fit-hud-best')).toHaveTextContent('Best');
    expect(screen.getByTestId('block-fit-clear-popup')).toHaveTextContent('Combo x2 +240');

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    vi.useRealTimers();

    expect(screen.getByTestId('block-fit-arena-refresh-btn')).toBeInTheDocument();

    // In-fullscreen Pause button opens GamePauseOverlay, blocks cell placement, resumes, and supports End Game > 0 progress & Restart
    fireEvent.click(screen.getByTestId('block-fit-pause-btn'));
    expect(screen.getByTestId('block-fit-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('block-fit-cell-3-3'));
    expect(screen.getByTestId('block-fit-cell-3-3')).toHaveAttribute('data-filled', 'false');
    fireEvent.click(screen.getByTestId('block-fit-resume-btn'));
    expect(screen.queryByTestId('block-fit-paused-overlay')).not.toBeInTheDocument();

    // Pause -> End Game with progress > 0 shows Session Complete PostGameResultCard without Revive button
    fireEvent.click(screen.getByTestId('block-fit-pause-btn'));
    fireEvent.click(screen.getByTestId('block-fit-pause-end-btn'));
    const sessionCard = screen.getByTestId('game-block-fit-over');
    expect(sessionCard).toBeInTheDocument();
    expect(sessionCard).toHaveTextContent('Session Complete');
    expect(screen.queryByTestId('gameover-refresh-tray-btn')).not.toBeInTheDocument();

    // Play Again starts fresh run, Pause -> Restart resets score to 0, then Pause -> End Game at 0 exits fullscreen
    fireEvent.click(screen.getByTestId('play-again-block-fit-btn'));
    expect(screen.queryByTestId('game-block-fit-over')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-hud-score')).toHaveTextContent('Score0');

    fireEvent.click(screen.getByTestId('block-fit-pause-btn'));
    fireEvent.click(screen.getByTestId('game-pause-restart-btn'));
    expect(screen.queryByTestId('block-fit-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-hud-score')).toHaveTextContent('Score0');

    fireEvent.click(screen.getByTestId('block-fit-pause-btn'));
    fireEvent.click(screen.getByTestId('block-fit-pause-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(screen.queryByTestId('score-block-fit-badge')).not.toBeInTheDocument();
  });

  it('supports touch drag-to-place with upward offset and clears sticky touch previews', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const dot = { ...PIECE_SHAPES.find((p) => p.key === 'dot'), uid: 'drag-dot', rows: 1, cols: 1 };
    const line3hA = { ...PIECE_SHAPES.find((p) => p.key === 'line-3h'), uid: 'drag-l3-a', rows: 1, cols: 3 };
    const line3hB = { ...PIECE_SHAPES.find((p) => p.key === 'line-3h'), uid: 'drag-l3-b', rows: 1, cols: 3 };
    vi.spyOn(blockFitEngine, 'generateTray').mockImplementation(() => [dot, line3hA, line3hB]);

    const gridRect = { left: 10, top: 100, right: 330, bottom: 420, width: 320, height: 320 };
    expect(resolveDraggedGridAnchor({ clientX: 50, clientY: 160, gridRect: null, piece: dot })).toBeNull();
    expect(
      resolveDraggedGridAnchor({ clientX: 5, clientY: 160, gridRect, piece: dot, pointerType: 'touch' })
    ).toBeNull();
    // Touch subtracts 56px upward thumb offset before mapping onto grid rows
    const touchAnchor = resolveDraggedGridAnchor({
      clientX: 30,
      clientY: 176,
      gridRect,
      piece: dot,
      pointerType: 'touch',
    });
    expect(touchAnchor).toEqual({ row: 0, col: 0 });

    render(<GameBlockFitPage />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('block-fit-start-btn'));
    const gridEl = screen.getByTestId('block-fit-grid');
    vi.spyOn(gridEl, 'getBoundingClientRect').mockReturnValue(gridRect);

    const dispatchPointer = (target, type, init = {}) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(ev, init);
      target.dispatchEvent(ev);
    };

    // Touch tap should not leave sticky preview on cell
    const touchCell = screen.getByTestId('block-fit-cell-7-7');
    fireEvent.touchStart(touchCell);
    dispatchPointer(touchCell, 'pointerdown', { pointerType: 'touch', clientX: 310, clientY: 400 });
    fireEvent.mouseEnter(touchCell);
    fireEvent.focus(touchCell);
    expect(touchCell).toHaveAttribute('data-preview', 'none');

    // Drag tray-piece-0 across grid and release to place
    const tray0 = screen.getByTestId('tray-piece-0');
    act(() => {
      dispatchPointer(tray0, 'pointerdown', { pointerType: 'touch', clientX: 50, clientY: 500 });
    });
    act(() => {
      dispatchPointer(window, 'pointermove', { pointerType: 'touch', clientX: 70, clientY: 216 });
    });
    expect(screen.getByTestId('block-fit-drag-ghost')).toBeInTheDocument();
    act(() => {
      dispatchPointer(window, 'pointerup', { pointerType: 'touch', clientX: 70, clientY: 216 });
    });
    expect(screen.queryByTestId('block-fit-drag-ghost')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-cell-1-1')).toHaveAttribute('data-filled', 'true');

    // Drag and cancel restores cleanly without placing
    const tray1 = screen.getByTestId('tray-piece-1');
    act(() => {
      dispatchPointer(tray1, 'pointerdown', { pointerType: 'touch', clientX: 160, clientY: 500 });
    });
    act(() => {
      dispatchPointer(window, 'pointermove', { pointerType: 'touch', clientX: 150, clientY: 240 });
    });
    act(() => {
      dispatchPointer(window, 'pointercancel', { pointerType: 'touch', clientX: 150, clientY: 240 });
    });
    expect(screen.queryByTestId('block-fit-drag-ghost')).not.toBeInTheDocument();
  });

  it('triggers Game Over when tray has no valid placements and supports Rewarded Refresh Tray', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const breakSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });

    const prefilled = createEmptyGrid();
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        prefilled[r][c] = '#2563EB';
      }
      prefilled[r][r] = null;
    }
    prefilled[0][2] = null;
    prefilled[2][0] = null;

    vi.spyOn(blockFitEngine, 'createEmptyGrid').mockReturnValue(prefilled);
    const dot = { ...PIECE_SHAPES.find((p) => p.key === 'dot'), uid: 'd-only', rows: 1, cols: 1 };
    const square2 = { ...PIECE_SHAPES.find((p) => p.key === 'square-2'), uid: 'sq-1', rows: 2, cols: 2 };
    const square2b = { ...PIECE_SHAPES.find((p) => p.key === 'square-2'), uid: 'sq-2', rows: 2, cols: 2 };

    vi.spyOn(blockFitEngine, 'generateTray').mockImplementation(() => [dot, square2, square2b]);

    render(<GameBlockFitPage />);

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('block-fit-start-btn'));
    fireEvent.click(screen.getByTestId('block-fit-cell-0-0'));
    await waitFor(() => {
      expect(screen.getByTestId('game-block-fit-over')).toBeInTheDocument();
    });
    const overCard = screen.getByTestId('game-block-fit-over');
    expect(overCard).toHaveTextContent('No valid placements left');
    expect(overCard).toHaveTextContent('Lines Cleared');
    expect(overCard).toHaveTextContent('Moves');
    expect(overCard).toHaveTextContent('Personal Best');
    expect(breakSpy).toHaveBeenCalledTimes(1);
    expect(readStudyBreakProfile().totalSessions).toBe(1);

    // Trigger Rewarded Refresh Tray from Game Over overlay
    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByTestId('gameover-refresh-tray-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10100);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.queryByTestId('game-block-fit-over')).not.toBeInTheDocument();
    expect(screen.getByTestId('block-fit-status-notice')).toHaveTextContent(/Fresh 3-piece tray dealt/i);

    // Place dot at (0, 2) to trigger Game Over again and test Share + Play Again + Exit Fullscreen inside fullscreen
    vi.useRealTimers();
    fireEvent.click(screen.getByTestId('block-fit-cell-0-2'));
    await waitFor(() => {
      expect(screen.getByTestId('game-block-fit-over')).toBeInTheDocument();
    });
    const shareBtn = screen.getByTestId('blockfit-share-btn');
    expect(shareBtn).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('play-again-block-fit-btn'));
    expect(screen.queryByTestId('game-block-fit-over')).not.toBeInTheDocument();
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('block-fit-hud-score')).toHaveTextContent('Score0');
  });

  it('renders collapsible HowToPlayCard with goal, controls, tips, and persists state', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameBlockFitPage />);

    const toggleBtn = screen.getByRole('button', { name: /how to play/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('how-to-play-body-block-fit')).toHaveTextContent(/Place polyomino pieces onto the 8×8 grid/i);
    expect(screen.getByText(/press keys 1, 2, or 3/i)).toBeInTheDocument();
    expect(screen.getByText(/highlighted in amber/i)).toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_block-fit')).toBe('0');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(window.localStorage.getItem('sb_htp_block-fit')).toBe('1');
  });

  it('builds Block Fit share moments across mega clears, combos, and line counts', () => {
    const mega = buildBlockFitShareMoment({
      linesCleared: 12,
      bestCombo: 4,
      maxClearAtOnce: 3,
      moves: 30,
      isNewBest: true,
    });
    expect(mega.headline).toBe('3-line mega clear');
    expect(mega.highlight).toBe('Hit a 4x combo and 3-line clear across 12 lines');
    expect(mega.stats[2]).toEqual({ label: 'Multi-clear', value: '3L' });

    const comboMany = buildBlockFitShareMoment({
      linesCleared: 5,
      bestCombo: 3,
      maxClearAtOnce: 1,
      moves: 18,
    });
    expect(comboMany.headline).toBe('3x combo streak');
    expect(comboMany.highlight).toBe('Chained a 3x combo across 5 cleared lines');
    expect(comboMany.stats[2]).toEqual({ label: 'Moves', value: 18 });

    const comboOne = buildBlockFitShareMoment({
      linesCleared: 1,
      bestCombo: 2,
      maxClearAtOnce: 1,
      moves: 9,
    });
    expect(comboOne.headline).toBe('1 line cleared');
    expect(comboOne.highlight).toBe('Chained a 2x combo across 1 cleared line');

    const tenLinesMulti = buildBlockFitShareMoment({
      linesCleared: 10,
      bestCombo: 1,
      maxClearAtOnce: 2,
      moves: 22,
    });
    expect(tenLinesMulti.headline).toBe('10 lines cleared');
    expect(tenLinesMulti.highlight).toBe('Cleared 2 lines at once on the 8x8 grid');

    const newBestSingle = buildBlockFitShareMoment({
      linesCleared: 1,
      bestCombo: 1,
      maxClearAtOnce: 1,
      moves: 7,
      isNewBest: true,
    });
    expect(newBestSingle.headline).toBe('New Block Fit best');
    expect(newBestSingle.highlight).toBe('Cleared 1 line on the 8x8 grid');

    const multiLines = buildBlockFitShareMoment({
      linesCleared: 4,
      bestCombo: 1,
      maxClearAtOnce: 1,
      moves: 12,
    });
    expect(multiLines.headline).toBe('4 lines cleared');
    expect(multiLines.highlight).toBe('Cleared 4 lines on the 8x8 grid');

    const zeroLines = buildBlockFitShareMoment();
    expect(zeroLines.headline).toBe('0 lines cleared');
    expect(zeroLines.highlight).toBe('Placed blocks on the 8x8 Block Fit grid');
  });

  it('renders MechanicsHudStrip and supports manual pot banking on Block Fit page', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const line4h = { ...PIECE_SHAPES.find((p) => p.key === 'line-4h'), uid: 'm-l4a', rows: 1, cols: 4 };
    const line4h2 = { ...PIECE_SHAPES.find((p) => p.key === 'line-4h'), uid: 'm-l4b', rows: 1, cols: 4 };
    const dot = { ...PIECE_SHAPES.find((p) => p.key === 'dot'), uid: 'm-dot', rows: 1, cols: 1 };
    vi.spyOn(blockFitEngine, 'generateTray').mockImplementation(() => [
      { ...line4h, uid: `m-l4a-${Math.random()}` },
      { ...line4h2, uid: `m-l4b-${Math.random()}` },
      { ...dot, uid: `m-dot-${Math.random()}` },
    ]);

    render(<GameBlockFitPage />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('block-fit-start-btn'));
    fireEvent.click(screen.getByTestId('block-fit-cell-0-0'));
    fireEvent.click(screen.getByTestId('block-fit-cell-0-4'));

    expect(screen.getByTestId('mechanics-hud-strip')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mechanics-bank-pot-btn'));
    expect(screen.getByTestId('block-fit-status-notice')).toHaveTextContent(/Banked \+/i);
  });
});
