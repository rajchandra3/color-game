import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cloneBoard,
  cloneTileState,
  createInitialBoard,
  createTileState,
  createTileStateFromBoard,
  getBoardFromTiles,
  getEmptyCells,
  getHighestTile,
  getTileClassName,
  getTileTier,
  hasMovesRemaining,
  moveBoard,
  moveTileState,
  spawnTile,
} from '../services/games/game2048Engine.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import * as game2048Engine from '../services/games/game2048Engine.js';
import { Game2048Page, build2048ShareMoment } from '../pages/Game2048Page.jsx';

describe('game2048Engine', () => {
  it('cloneBoard deep copies valid boards and normalizes invalid ones', () => {
    const board = [
      [2, 0, 0, 0],
      [0, 4, 0, 0],
      [0, 0, 8, 0],
      [0, 0, 0, 16],
    ];
    const cloned = cloneBoard(board);
    expect(cloned).toEqual(board);
    cloned[0][0] = 999;
    expect(board[0][0]).toBe(2);

    expect(cloneBoard(null)).toEqual([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(cloneBoard([[1], [2], [3], ['bad']])).toEqual([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
  });

  it('createInitialBoard and spawnTile deterministically spawn 2 or 4', () => {
    const calls = [0.0, 0.2, 0.5, 0.95];
    let idx = 0;
    const rng = () => calls[idx++ % calls.length];
    const board = createInitialBoard(rng);
    const nonZero = board.flat().filter((v) => v > 0);
    expect(nonZero).toHaveLength(2);
    expect(nonZero).toContain(2);
    expect(nonZero).toContain(4);

    const fullBoard = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    expect(getEmptyCells(fullBoard)).toHaveLength(0);
    expect(spawnTile(fullBoard, () => 0)).toEqual(fullBoard);
  });

  it('moveBoard handles left, right, up, down, single-merge rules, and no-op moves', () => {
    const b1 = [
      [2, 2, 2, 0],
      [2, 2, 4, 0],
      [2, 2, 2, 2],
      [0, 0, 0, 0],
    ];
    const leftRes = moveBoard(b1, 'left');
    expect(leftRes.moved).toBe(true);
    expect(leftRes.board).toEqual([
      [4, 2, 0, 0],
      [4, 4, 0, 0],
      [4, 4, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(leftRes.scoreDelta).toBe(4 + 4 + 8);
    expect(leftRes.mergedCells).toEqual([
      { row: 0, col: 0, value: 4 },
      { row: 1, col: 0, value: 4 },
      { row: 2, col: 0, value: 4 },
      { row: 2, col: 1, value: 4 },
    ]);

    const rightRes = moveBoard(
      [
        [0, 2, 2, 2],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      'right'
    );
    expect(rightRes.board[0]).toEqual([0, 0, 2, 4]);
    expect(rightRes.mergedCells).toEqual([{ row: 0, col: 3, value: 4 }]);

    const upRes = moveBoard(
      [
        [4, 0, 0, 0],
        [4, 0, 0, 0],
        [8, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      'up'
    );
    expect(upRes.board.map((r) => r[0])).toEqual([8, 8, 0, 0]);
    expect(upRes.mergedCells).toEqual([{ row: 0, col: 0, value: 8 }]);

    const downRes = moveBoard(
      [
        [0, 0, 0, 0],
        [0, 0, 0, 4],
        [0, 0, 0, 4],
        [0, 0, 0, 2],
      ],
      'down'
    );
    expect(downRes.board.map((r) => r[3])).toEqual([0, 0, 8, 2]);
    expect(downRes.mergedCells).toEqual([{ row: 2, col: 3, value: 8 }]);

    const staticBoard = [
      [2, 4, 8, 16],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(moveBoard(staticBoard, 'up').moved).toBe(false);
    expect(moveBoard(staticBoard, 'invalid').moved).toBe(false);
  });

  it('entity tile state helpers track persistent IDs, merges, spawns, and no-op moves', () => {
    const initial = createTileState(() => 0);
    expect(initial.tiles).toHaveLength(2);
    expect(initial.tiles[0]).toMatchObject({ id: 1, value: 2, isNew: true, mergedFrom: null });
    expect(initial.tiles[1]).toMatchObject({ id: 2, value: 2, isNew: true, mergedFrom: null });

    const fromBoard = createTileStateFromBoard([
      [2, 0, 2, 8],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(fromBoard.tiles).toHaveLength(3);
    expect(getBoardFromTiles(fromBoard.tiles)[0]).toEqual([2, 0, 2, 8]);
    expect(getBoardFromTiles(fromBoard)[0]).toEqual([2, 0, 2, 8]);

    const res = moveTileState(fromBoard, 'left', () => 0.95);
    expect(res.moved).toBe(true);
    expect(res.scoreDelta).toBe(4);
    expect(res.mergedCells).toEqual([{ row: 0, col: 0, value: 4 }]);

    // Unmerged 8 keeps its original persistent id (3) and slides from col 3 -> col 1
    const slidEight = res.state.tiles.find((t) => t.value === 8);
    expect(slidEight).toMatchObject({ id: 3, row: 0, col: 1, mergedFrom: null, isNew: false });

    // Merged 4 has mergedFrom: [1, 2]
    const mergedFour = res.state.tiles.find((t) => t.value === 4 && t.row === 0 && t.col === 0);
    expect(mergedFour.mergedFrom).toEqual([1, 2]);

    // Newly spawned tile has isNew: true
    const spawned = res.state.tiles.find((t) => t.isNew);
    expect(spawned).toBeTruthy();

    // Blocked up move & invalid direction do not mutate or spawn
    const blocked = moveTileState(fromBoard, 'up', () => 0);
    expect(blocked.moved).toBe(false);
    expect(blocked.state.tiles).toHaveLength(3);
    expect(moveTileState(fromBoard, 'diagonal', () => 0).moved).toBe(false);

    const cloned = cloneTileState(res.state);
    expect(cloned).toEqual(res.state);
    expect(cloneTileState(null)).toEqual({ tiles: [], nextId: 1 });
  });

  it('hasMovesRemaining, getHighestTile, getTileTier, and getTileClassName handle all edge cases', () => {
    expect(
      hasMovesRemaining([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
      ])
    ).toBe(false);

    expect(
      hasMovesRemaining([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 4],
      ])
    ).toBe(true);

    expect(
      hasMovesRemaining([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 0],
      ])
    ).toBe(true);

    expect(
      hasMovesRemaining([
        [2, 4, 2, 4],
        [4, 2, 4, 4],
        [2, 8, 16, 4],
        [4, 16, 32, 8],
      ])
    ).toBe(true);

    expect(getHighestTile([[2, 64], [128, 2048]])).toBe(2048);
    expect(getHighestTile(null)).toBe(0);
    expect(getTileTier(0)).toBe(0);
    expect(getTileTier(2048)).toBe(11);
    expect(getTileClassName(2048)).toContain('ring-amber-400');
    expect(getTileClassName(4096)).toContain('bg-[#6D28D9]');
  });
});

describe('Game2048Page interactive flows', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders GPU-translated 4x4 board, syncs mid-run personal best, nudges on blocked move, and tracks Free Undo + New Run', async () => {
    vi.spyOn(game2048Engine, 'createTileState').mockReturnValue(
      createTileStateFromBoard([
        [2, 2, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ])
    );

    const slideSpy = vi.spyOn(sound, 'playSlideSound').mockReturnValue(true);
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const trackStartSpy = vi.spyOn(analytics, 'trackGameStarted');

    await act(async () => {
      render(<Game2048Page />);
    });

    expect(trackStartSpy).not.toHaveBeenCalled();

    expect(screen.queryByTestId('2048-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('new-run-2048-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('undo-2048-btn')).not.toBeInTheDocument();
    expect(screen.queryByText('More quiet games:')).not.toBeInTheDocument();

    const grid = screen.getByTestId('board-2048-grid');
    expect(grid.style.touchAction).toBe('none');
    const tile00 = screen.getByTestId('tile-2048-0-0');
    expect(tile00).toHaveTextContent('2');
    expect(tile00.parentElement.style.transform).toContain('translate3d(0%, 0%, 0)');

    // Gameplay locked inline until opening full screen via Play button
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('tile-2048-0-0')).toHaveTextContent('2');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(trackStartSpy).toHaveBeenCalledWith({
      gameId: '2048',
      mode: 'standard',
      restart: false,
    });
    expect(screen.getByTestId('arena-undo-2048-btn')).toBeDisabled();

    // Blocked move up nudges board
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(grid.className).toContain('sb-nudge-up');

    // Move left via ArrowLeft -> merges 2+2=4, syncs mid-run personal best (incrementSession: false)
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score4');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('4');
    expect(screen.getByTestId('score-delta-2048')).toHaveTextContent('+4');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Max4');
    expect(slideSpy).toHaveBeenCalledWith(true, 2);
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: '2048',
        score: 4,
        xpEarned: 0,
        incrementSession: false,
      })
    );
    expect(screen.getByTestId('arena-undo-2048-btn')).toBeEnabled();

    // Free Undo restores board & score, then switches to Undo+
    fireEvent.click(screen.getByTestId('arena-undo-2048-btn'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score0');
    expect(screen.getByTestId('arena-rewarded-undo-2048-btn')).toBeInTheDocument();
    expect(screen.getByTestId('status-2048-notice')).toHaveTextContent(/Free undo used/i);

    // Move via D-pad buttons, WASD, and Touch Swipe
    fireEvent.click(screen.getByTestId('dpad-right'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score4');
    fireEvent.click(screen.getByTestId('dpad-up'));
    fireEvent.click(screen.getByTestId('dpad-down'));
    fireEvent.click(screen.getByTestId('dpad-left'));

    fireEvent.keyDown(window, { key: 's' });
    fireEvent.keyDown(window, { key: 'w' });
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 'd' });

    // Ignore keydown on input
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    document.body.removeChild(input);

    // Touch swipe (short swipe ignored, long swipe triggers move)
    fireEvent.touchStart(grid, { changedTouches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 105, clientY: 105 }] });

    fireEvent.touchStart(grid, { changedTouches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 100, clientY: 105 }] });

    fireEvent.touchStart(grid, { changedTouches: [{ clientX: 100, clientY: 200 }] });
    fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 102, clientY: 100 }] });

    // HowToPlayCard renders goal/controls/tips and toggles persistence
    const htpToggle = screen.getByTestId('how-to-play-toggle-2048');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Slide the 4x4 grid to combine matching numbered tiles/i)).toBeInTheDocument();
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_2048')).toBe('0');

    // End HUD exits & resets score
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
  });

  it('shows CelebrationBurst & Keep Playing on reaching 2048 and triggers Game Over + Rewarded Extra Undo', async () => {
    vi.useFakeTimers();

    const initialState = createTileStateFromBoard([
      [1024, 1024, 0, 0],
      [4, 8, 16, 32],
      [64, 128, 256, 512],
      [2, 4, 8, 16],
    ]);
    vi.spyOn(game2048Engine, 'createTileState').mockReturnValue(initialState);

    let step = 0;
    const realMoveTileState = moveTileState;
    vi.spyOn(game2048Engine, 'moveTileState').mockImplementation((state, dir) => {
      step += 1;
      if (step === 1) {
        return realMoveTileState(state, dir, () => 0);
      }
      const lockedState = createTileStateFromBoard([
        [2, 4, 8, 16],
        [32, 64, 128, 256],
        [512, 1024, 2, 4],
        [8, 16, 32, 64],
      ]);
      return {
        state: lockedState,
        board: getBoardFromTiles(lockedState.tiles),
        moved: true,
        scoreDelta: 8,
        mergedCells: [{ row: 0, col: 0, value: 8 }],
      };
    });

    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const winSoundSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);
    const lossSoundSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const trackCompleteSpy = vi.spyOn(analytics, 'trackGameCompleted');

    await act(async () => {
      render(<Game2048Page />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // First move: 1024 + 1024 -> 2048
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    const winOverlay = screen.getByTestId('win-2048-overlay');
    expect(winOverlay).toBeInTheDocument();
    expect(winOverlay).toHaveTextContent('2048 tile reached');
    expect(winOverlay).toHaveTextContent('Studio milestone');
    expect(winOverlay).toHaveTextContent('New Run');
    expect(screen.getAllByTestId('game-identity-mark-2048').length).toBeGreaterThan(0);
    expect(screen.getByTestId('win-2048-share-btn')).toBeInTheDocument();
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(winSoundSpy).toHaveBeenCalled();

    // Keep Playing dismisses milestone overlay
    fireEvent.click(screen.getByTestId('keep-playing-btn'));
    expect(screen.queryByTestId('win-2048-overlay')).not.toBeInTheDocument();

    // Use Free Undo inside fullscreen so next undo is Rewarded Extra Undo
    fireEvent.click(screen.getByTestId('arena-undo-2048-btn'));
    expect(screen.getByTestId('arena-rewarded-undo-2048-btn')).toBeInTheDocument();

    // Move right to force locked board -> Game Over
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    const gameOverCard = screen.getByTestId('game-2048-over');
    expect(gameOverCard).toBeInTheDocument();
    expect(gameOverCard).toHaveTextContent('No moves left');
    expect(gameOverCard).toHaveTextContent('High tile');
    expect(gameOverCard).toHaveTextContent('Moves');
    expect(gameOverCard).toHaveTextContent('Personal Best');
    expect(lossSoundSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'game_2048_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: '2048',
        score: expect.any(Number),
        label: expect.stringContaining('pts'),
        xpEarned: 15,
        incrementSession: true,
      })
    );
    expect(trackCompleteSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: '2048',
        isNewBest: true,
      })
    );

    // Click Extra Undo on Game Over -> opens RewardedVideoModal
    await act(async () => {
      fireEvent.click(screen.getByTestId('gameover-undo-2048-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    for (let i = 0; i < 10; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }

    const claimBtn = screen.getByTestId('rewarded-video-claim-btn');
    expect(claimBtn).toBeEnabled();
    await act(async () => {
      fireEvent.click(claimBtn);
    });

    expect(screen.queryByTestId('game-2048-over')).not.toBeInTheDocument();
    expect(screen.getByTestId('status-2048-notice')).toHaveTextContent(/Extra undo granted/i);

    // Move right again to trigger Game Over and test Share + in-arena Play Again
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('game-2048-over')).toBeInTheDocument();
    const shareBtn = screen.getByTestId('game2048-share-btn');
    expect(shareBtn).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('play-again-2048-btn'));
    expect(screen.queryByTestId('game-2048-over')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score0');
  });

  it('builds 2048 share moments across tile milestones and move counts', () => {
    const t4096 = build2048ShareMoment({ maxTile: 4096, moves: 420, isNewBest: true });
    expect(t4096.headline).toBe('Hit 4096 tile');
    expect(t4096.highlight).toBe('Unlocked 4096 in 420 moves');
    expect(t4096.stats[2]).toEqual({ label: 'Status', value: '2048+' });

    const t2048 = build2048ShareMoment({ maxTile: 2048, moves: 1 });
    expect(t2048.headline).toBe('Hit 2048');
    expect(t2048.highlight).toBe('Unlocked 2048 in 1 move');

    const t1024 = build2048ShareMoment({ maxTile: 1024, moves: 180 });
    expect(t1024.headline).toBe('Reached the 1024 tile');
    expect(t1024.highlight).toBe('Merged up to 1024 across 180 moves');
    expect(t1024.stats[2]).toEqual({ label: 'Status', value: 'Run' });

    const t512One = build2048ShareMoment({ maxTile: 512, moves: 1 });
    expect(t512One.headline).toBe('Reached the 512 tile');
    expect(t512One.highlight).toBe('Merged up to 512 across 1 move');

    const bestLow = build2048ShareMoment({ maxTile: 256, moves: 60, isNewBest: true });
    expect(bestLow.headline).toBe('New 2048 personal best');
    expect(bestLow.highlight).toBe('Stacked to 256 in 60 moves');
    expect(bestLow.stats[2]).toEqual({ label: 'Status', value: 'Best' });

    const oneMove = build2048ShareMoment({ maxTile: 4, moves: 1 });
    expect(oneMove.headline).toBe('Peaked at 4');
    expect(oneMove.highlight).toBe('Stacked to 4 in 1 move');

    const fresh = build2048ShareMoment();
    expect(fresh.headline).toBe('Peaked at 2');
    expect(fresh.highlight).toBe('Fresh run on the 4x4 Warm Paper board');
  });

  it('locks inline play behind Full Screen gate, auto-pauses on exit, and supports Resume & End Game', async () => {
    await act(async () => {
      render(<Game2048Page />);
    });

    const arena = screen.getByTestId('game-play-arena');
    const grid = screen.getByTestId('board-2048-grid');
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(grid).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');

    // Keys outside full screen do not move or enter fullscreen
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
      fireEvent.keyDown(window, { key });
    }
    expect(arena).toHaveAttribute('data-fullscreen', 'false');

    // Entering full screen unlocks play
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
      fireEvent.keyDown(window, { key });
      if (!screen.getByTestId('arena-fullscreen-header').textContent.includes('Score0')) break;
    }

    // Arena Undo + Music toggle + End HUD button
    expect(screen.getByTestId('arena-undo-2048-btn')).toBeInTheDocument();
    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('arena-new-run-2048-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('2048-dpad-controls')).toHaveClass('md:hidden');
    expect(screen.getByTestId('2048-dpad-controls')).toHaveTextContent('Swipe or tap arrows');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Max');

    // Spending Free Undo switches fullscreen button to compact Undo+
    fireEvent.click(screen.getByTestId('arena-undo-2048-btn'));
    expect(screen.getByTestId('arena-rewarded-undo-2048-btn')).toHaveTextContent('Undo+');

    const musicBtn = screen.getByTestId('arena-music-btn');
    expect(musicBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', 'false');

    // Exit fullscreen auto-pauses inline & shows Resume Full Screen + End Game
    const activeHeaderText = screen.getByTestId('arena-fullscreen-header').textContent;
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    const pausedTileText = screen.getByTestId('tile-2048-0-0').textContent;
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('tile-2048-0-0')).toHaveTextContent(pausedTileText);

    // Resume Full Screen restores fullscreen play; Escape pauses again; End Game exits cleanly
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('arena-fullscreen-header').textContent).toBe(activeHeaderText);
    expect(screen.queryByTestId('arena-paused-overlay')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('arena-end-game-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Play button on inline gate re-enters cleanly
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');

    // In-fullscreen Pause button opens GamePauseOverlay, blocks moves, resumes, and supports Restart
    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(screen.getByTestId('game-2048-paused-overlay')).toBeInTheDocument();
    const scoreWhilePaused = screen.getByTestId('arena-fullscreen-header').textContent;
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('arena-fullscreen-header').textContent).toBe(scoreWhilePaused);

    fireEvent.click(screen.getByTestId('game-2048-resume-btn'));
    expect(screen.queryByTestId('game-2048-paused-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    fireEvent.click(screen.getByTestId('game-pause-restart-btn'));
    expect(screen.queryByTestId('game-2048-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score0');

    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
  });
});
