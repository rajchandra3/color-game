import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BONUS_FRUIT_INTERVAL,
  SNAKE_GRID_SIZE,
  SNAKE_MODES,
  applySnakePerk,
  bankSnakePot,
  computeSnakeBoardLayout,
  createSnakeState,
  getSnakeMode,
  getTickIntervalMs,
  isOppositeDirection,
  normalizeGridDimensions,
  queueDirection,
  reviveSnakeState,
  spawnFoodCell,
  spawnRiskAppleNearDanger,
  spendSnakeEnergy,
  stepSnake,
} from '../services/games/snakeZenEngine.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import {
  GameSnakeZenPage,
  buildInterpolatedSnakeGeometry,
  buildSnakeShareMoment,
} from '../pages/GameSnakeZenPage.jsx';

describe('snakeZenEngine', () => {
  it('initializes 16x16 board with food strictly outside snake body', () => {
    expect(SNAKE_GRID_SIZE).toBe(16);
    expect(SNAKE_MODES.classic.scoreMultiplier).toBe(1.5);
    expect(getSnakeMode('unknown').key).toBe('zen');
    expect(isOppositeDirection('left', 'right')).toBe(true);
    expect(isOppositeDirection('left', 'up')).toBe(false);

    const state = createSnakeState('zen', () => 0);
    expect(state.snake).toHaveLength(3);
    expect(state.direction).toBe('right');
    const occupied = new Set(state.snake.map((s) => `${s.x},${s.y}`));
    expect(occupied.has(`${state.food.x},${state.food.y}`)).toBe(false);

    // Full board returns null for spawnFoodCell
    const fullSnake = [];
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        fullSnake.push({ x, y });
      }
    }
    expect(spawnFoodCell(fullSnake, [], Math.random, 4)).toBeNull();
  });

  it('2-turn input buffer prevents 180-degree self-reversal within a single tick', () => {
    let state = createSnakeState('zen');
    // Direct opposite ignored
    expect(queueDirection(state, 'left').turnQueue).toEqual([]);
    // Same direction ignored
    expect(queueDirection(state, 'right').turnQueue).toEqual([]);

    // Rapid Up then Left (180 from original Right!) is valid because turn 1 goes Up, turn 2 goes Left!
    state = queueDirection(state, 'up');
    state = queueDirection(state, 'left');
    expect(state.turnQueue).toEqual(['up', 'left']);

    // 3rd turn capped at 2
    state = queueDirection(state, 'down');
    expect(state.turnQueue).toEqual(['up', 'left']);

    const step1 = stepSnake({ ...state, status: 'playing' });
    expect(step1.state.direction).toBe('up');
    expect(step1.state.turnQueue).toEqual(['left']);

    const step2 = stepSnake(step1.state);
    expect(step2.state.direction).toBe('left');
    expect(step2.state.turnQueue).toEqual([]);
  });

  it('handles Zen wall-wrap vs Classic solid wall collision and self-collision', () => {
    const edgeZen = {
      ...createSnakeState('zen'),
      status: 'playing',
      snake: [
        { x: 15, y: 8 },
        { x: 14, y: 8 },
        { x: 13, y: 8 },
      ],
      direction: 'right',
    };
    const wrapped = stepSnake(edgeZen);
    expect(wrapped.gameOver).toBe(false);
    expect(wrapped.state.snake[0]).toEqual({ x: 0, y: 8 });

    const edgeClassic = { ...edgeZen, mode: 'classic' };
    const hitWall = stepSnake(edgeClassic);
    expect(hitWall.gameOver).toBe(true);
    expect(hitWall.state.status).toBe('gameover');
    expect(hitWall.state.reason).toBe('wall');

    // Self collision
    const selfLoop = {
      ...createSnakeState('zen'),
      status: 'playing',
      snake: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 6, y: 6 },
        { x: 5, y: 6 },
        { x: 4, y: 6 },
        { x: 4, y: 5 },
      ],
      direction: 'down',
    };
    const hitSelf = stepSnake(selfLoop);
    expect(hitSelf.gameOver).toBe(true);
    expect(hitSelf.state.reason).toBe('self');

    // Chasing own tail tip when NOT growing is safe
    const tailChase = {
      ...createSnakeState('zen'),
      status: 'playing',
      snake: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 6, y: 6 },
        { x: 5, y: 6 },
      ],
      direction: 'down',
      food: { x: 0, y: 0 },
    };
    const safeChase = stepSnake(tailChase);
    expect(safeChase.gameOver).toBe(false);
    expect(safeChase.state.snake[0]).toEqual({ x: 5, y: 6 });
  });

  it('spawns golden bonus fruit every 5 apples, counts TTL, scores eat, and revives cleanly', () => {
    let state = {
      ...createSnakeState('classic'),
      status: 'playing',
      applesEaten: BONUS_FRUIT_INTERVAL - 1,
      snake: [
        { x: 7, y: 8 },
        { x: 6, y: 8 },
        { x: 5, y: 8 },
        { x: 4, y: 8 },
        { x: 3, y: 8 },
      ],
      direction: 'right',
      food: { x: 8, y: 8 },
      bonusFood: null,
    };

    const ateApple = stepSnake(state, () => 0.1);
    expect(ateApple.ate).toEqual({ type: 'apple', points: 15, cell: { x: 8, y: 8 } });
    expect(ateApple.state.applesEaten).toBe(BONUS_FRUIT_INTERVAL);
    expect(ateApple.state.bonusFood).not.toBeNull();
    expect(ateApple.state.snake).toHaveLength(6);
    expect(getTickIntervalMs(ateApple.state)).toBeLessThan(SNAKE_MODES.classic.speedMs);

    // Eating bonus fruit grants bonus points and clears bonusFood
    const beforeBonus = {
      ...ateApple.state,
      bonusFood: { x: 9, y: 8, ttl: 5 },
      food: { x: 0, y: 0 },
    };
    const ateBonus = stepSnake(beforeBonus);
    expect(ateBonus.ate).toEqual({ type: 'bonus', points: 50, cell: { x: 9, y: 8 } });
    expect(ateBonus.state.bonusFood).toBeNull();
    expect(ateBonus.state.score).toBe(beforeBonus.score + 50);

    // Bonus fruit expires when ttl hits 0
    const expiring = {
      ...ateApple.state,
      bonusFood: { x: 0, y: 0, ttl: 1 },
      food: { x: 15, y: 15 },
    };
    const expired = stepSnake(expiring);
    expect(expired.state.bonusFood).toBeNull();

    // Revive trims tail by 3 and picks a safe direction off wall
    const wallDied = {
      ...ateApple.state,
      snake: [
        { x: 15, y: 8 },
        { x: 14, y: 8 },
        { x: 13, y: 8 },
        { x: 12, y: 8 },
        { x: 11, y: 8 },
        { x: 10, y: 8 },
      ],
      direction: 'right',
      status: 'gameover',
      reason: 'wall',
    };
    const revived = reviveSnakeState(wallDied);
    expect(revived.status).toBe('playing');
    expect(revived.revivedUsed).toBe(true);
    expect(revived.snake).toHaveLength(3);
    expect(revived.direction).toBe('up');
    expect(reviveSnakeState(revived)).toBe(revived);
    // Calling stepSnake on gameover/won is a no-op
    expect(stepSnake({ ...createSnakeState('zen'), status: 'gameover' }).gameOver).toBe(false);
    expect(stepSnake({ ...createSnakeState('zen'), status: 'won' }).won).toBe(false);

    // Revive in zen wrap mode (exercises wrapWalls branch)
    const zenSelfDied = {
      ...ateApple.state,
      mode: 'zen',
      snake: [
        { x: 15, y: 8 },
        { x: 14, y: 8 },
        { x: 13, y: 8 },
        { x: 12, y: 8 },
      ],
      direction: 'right',
      status: 'gameover',
      reason: 'self',
    };
    const revivedZen = reviveSnakeState(zenSelfDied);
    expect(revivedZen.status).toBe('playing');
    expect(revivedZen.snake).toHaveLength(3);

    // Second death on an already-revived snake ALSO revives cleanly (unlimited revives + boxed-in uncoil safety)
    const boxedInSecondDeath = {
      ...revived,
      mode: 'classic',
      status: 'gameover',
      reason: 'self',
      direction: 'up',
      snake: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 2, y: 0 },
      ],
    };
    const revivedAgain = reviveSnakeState(boxedInSecondDeath);
    expect(revivedAgain.status).toBe('playing');
    expect(revivedAgain.reviveCount).toBe(2);
    expect(revivedAgain.snake.length).toBeGreaterThanOrEqual(3);
  });

  it('computes full-screen adaptive grids across mobile, tablet, and desktop viewports with HUD food exclusions', () => {
    expect(normalizeGridDimensions(null)).toEqual({ cols: 16, rows: 16, hudExcludeCells: [] });
    expect(normalizeGridDimensions({ cols: 15, rows: 32 })).toEqual({
      cols: 15,
      rows: 32,
      hudExcludeCells: [],
    });

    const fallback = computeSnakeBoardLayout(0, 0);
    expect(fallback.cols).toBe(16);
    expect(fallback.rows).toBe(16);
    expect(fallback.boardW).toBe(384);

    const fixed = computeSnakeBoardLayout(390, 844, { cols: 16, rows: 16 });
    expect(fixed.cols).toBe(16);
    expect(fixed.rows).toBe(16);

    const viewports = [
      { w: 360, h: 800, orientation: 'portrait' },
      { w: 390, h: 844, orientation: 'portrait' },
      { w: 430, h: 932, orientation: 'portrait' },
      { w: 768, h: 1024, orientation: 'portrait' },
      { w: 1024, h: 768, orientation: 'landscape' },
      { w: 1440, h: 900, orientation: 'landscape' },
    ];

    for (const vp of viewports) {
      const layout = computeSnakeBoardLayout(vp.w, vp.h);
      const fillRatio = (layout.boardW * layout.boardH) / (vp.w * vp.h);
      expect(fillRatio).toBeGreaterThanOrEqual(0.98);
      if (vp.orientation === 'portrait') {
        expect(layout.rows).toBeGreaterThan(layout.cols);
      } else {
        expect(layout.cols).toBeGreaterThan(layout.rows);
      }
      expect(layout.hudExcludeCells.length).toBeGreaterThan(0);

      // Food never spawns inside HUD/Pause zones when non-HUD cells exist
      const rectState = createSnakeState('zen', () => 0, {
        cols: layout.cols,
        rows: layout.rows,
        hudExcludeCells: layout.hudExcludeCells,
      });
      const hudKeys = new Set(layout.hudExcludeCells.map((c) => `${c.x},${c.y}`));
      expect(hudKeys.has(`${rectState.food.x},${rectState.food.y}`)).toBe(false);
    }

    // Fallback when every non-HUD cell is occupied still finds remaining HUD cell for board-full completion
    const tinySnake = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
    const hudOnlyCell = spawnFoodCell(tinySnake, [], () => 0, {
      cols: 2,
      rows: 2,
      hudExcludeCells: [{ x: 1, y: 1 }],
    });
    expect(hudOnlyCell).toEqual({ x: 1, y: 1 });
  });

  it('builds continuous curved & torus-wrapped snake geometry without corner lumps or edge gaps', () => {
    expect(buildInterpolatedSnakeGeometry([], [], 'right', 0.5, 16, 16).samples).toEqual([]);
    expect(buildInterpolatedSnakeGeometry([{ x: 4, y: 4 }], [{ x: 4, y: 4 }], 'right', 1, 16, 16).samples).toHaveLength(1);

    // 90-degree corner turn stays strictly inside the two orthogonal grid lanes (never cuts diagonally into (3, 4))
    const prevCorner = [
      { x: 4, y: 5 },
      { x: 3, y: 5 },
      { x: 2, y: 5 },
    ];
    const currCorner = [
      { x: 4, y: 4 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
    ];
    const cornerGeo = buildInterpolatedSnakeGeometry(currCorner, prevCorner, 'up', 0.25, 16, 16);
    expect(cornerGeo.samples.length).toBeGreaterThan(6);
    for (const pt of cornerGeo.samples) {
      // Every spine point stays inside x in [2.25, 4.5] and y in [4.5, 5.5] without bulging outside
      expect(pt.x).toBeGreaterThanOrEqual(2.25);
      expect(pt.x).toBeLessThanOrEqual(4.51);
      expect(pt.y).toBeGreaterThanOrEqual(4.5);
      expect(pt.y).toBeLessThanOrEqual(5.51);
    }

    // Horizontal & vertical Zen edge wraps emit dual torus tile shifts for seamless dual-edge glide
    const wrappedX = buildInterpolatedSnakeGeometry(
      [{ x: 0, y: 8 }, { x: 15, y: 8 }, { x: 14, y: 8 }],
      [{ x: 15, y: 8 }, { x: 14, y: 8 }, { x: 13, y: 8 }],
      'right',
      0.5,
      16,
      32
    );
    expect(wrappedX.shifts.length).toBeGreaterThanOrEqual(2);

    const wrappedY = buildInterpolatedSnakeGeometry(
      [{ x: 5, y: 31 }, { x: 5, y: 0 }, { x: 5, y: 1 }],
      [{ x: 5, y: 0 }, { x: 5, y: 1 }, { x: 5, y: 2 }],
      'up',
      0.4,
      16,
      32
    );
    expect(wrappedY.shifts.length).toBeGreaterThanOrEqual(2);

    // Covers angle-wrap turns (+/-2*PI), 2-segment snake, growing snake, and disjoint fallback
    const turnWrap = buildInterpolatedSnakeGeometry(
      [{ x: 3, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }],
      [{ x: 4, y: 5 }, { x: 4, y: 6 }, { x: 4, y: 7 }],
      'left',
      0.2,
      16,
      16
    );
    expect(turnWrap.samples.length).toBeGreaterThan(4);

    const twoSeg = buildInterpolatedSnakeGeometry(
      [{ x: 5, y: 5 }, { x: 4, y: 5 }],
      [{ x: 4, y: 5 }, { x: 3, y: 5 }],
      'right',
      0.5,
      16,
      16
    );
    expect(twoSeg.samples.length).toBeGreaterThan(2);

    const disjoint = buildInterpolatedSnakeGeometry(
      [{ x: 8, y: 8 }, { x: 1, y: 1 }],
      [{ x: 1, y: 1 }],
      'right',
      0.5,
      16,
      16
    );
    expect(disjoint.samples.length).toBeGreaterThan(2);
  });
});

describe('GameSnakeZenPage interactive flows', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    markOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      globalAlpha: 1,
      setTransform: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      roundRect: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      save: vi.fn(),
      restore: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('enters fullscreen onto GameIntroOverlay without auto-starting, omits D-pad & fullscreen header, supports continuous touch glide + keyboard steering, and eats fruit', async () => {
    vi.useFakeTimers();
    const eatSpy = vi.spyOn(sound, 'playEatFruitSound').mockReturnValue(true);
    const startSpy = vi.spyOn(analytics, 'trackGameStarted');

    const initialState = {
      ...createSnakeState('zen'),
      food: { x: 8, y: 8 },
      bonusFood: null,
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={initialState} />);
    });

    // Obsolete outside buttons, D-pad, and duplicate bottom cross-game bar are completely absent
    expect(screen.queryByTestId('snake-pause-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-controls')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-up')).not.toBeInTheDocument();
    expect(screen.queryByText('More quiet games:')).not.toBeInTheDocument();

    const stage = screen.getByTestId('snake-stage');
    expect(stage.style.touchAction).toBe('none');
    expect(screen.getByTestId('snake-ready-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('game-identity-lockup-snake-zen')).toBeInTheDocument();

    // Clicking Play Now enters fullscreen onto Screen 1 (status === 'ready') WITHOUT auto-starting
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('snake-ready-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('snake-ready-overlay')).not.toHaveTextContent(/D-pad/i);
    expect(screen.getByTestId('snake-mode-zen')).toHaveTextContent('Zen Wrap');
    expect(screen.getByTestId('snake-mode-classic')).toHaveTextContent('Classic Walls · 1.5×');
    expect(startSpy).not.toHaveBeenCalled();

    // Mode switching on Intro screen keeps status === 'ready', then re-seed initialState via Start Run
    fireEvent.click(screen.getByTestId('snake-mode-classic'));
    expect(stage).toHaveAttribute('data-mode', 'classic');
    fireEvent.click(screen.getByTestId('snake-mode-zen'));
    expect(stage).toHaveAttribute('data-mode', 'zen');

    // Click Start Run -> enters Screen 2 chromeless gameplay
    fireEvent.click(screen.getByTestId('snake-start-btn'));
    expect(startSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'snake-zen', mode: 'zen' }));
    expect(stage).toHaveAttribute('data-status', 'playing');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-controls')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-up')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-down')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-left')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-dpad-right')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-playing-hud')).toBeInTheDocument();
    expect(screen.getByTestId('snake-hud-apples')).toHaveTextContent('Apples0');
    expect(screen.getByTestId('snake-hud-score')).toHaveTextContent('Score0');
    expect(screen.getByTestId('snake-arena-pause-btn')).toHaveAttribute('aria-label', 'Pause game');

    // Pause and Resume via P -> 3-2-1-GO countdown -> active play
    fireEvent.keyDown(window, { key: 'p' });
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('snake-resume-btn'));
    expect(screen.queryByTestId('snake-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-countdown-overlay')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });
    expect(screen.queryByTestId('snake-countdown-overlay')).not.toBeInTheDocument();

    // Pause via circular yellow Pause button and resume via Space
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.queryByTestId('snake-paused-overlay')).not.toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });

    // Continuous single-glide touch turning (onTouchMove >= 28px queues multiple turns without lifting!)
    // Currently moving right: glide down 35px -> queues 'down', then glide left 35px -> queues 'left'!
    fireEvent.touchStart(stage, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(stage, { touches: [{ clientX: 102, clientY: 136 }] });
    fireEvent.touchMove(stage, { touches: [{ clientX: 64, clientY: 138 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 64, clientY: 138 }] });

    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(stage).toHaveAttribute('data-direction', 'down');
    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(stage).toHaveAttribute('data-direction', 'left');

    // Direction inputs via Keyboard (Arrows + WASD) and quick flick swipes
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    fireEvent.keyDown(window, { key: 'd' });
    fireEvent.keyDown(window, { key: 's' });
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 'w' });

    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 104, clientY: 104 }] });
    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 100, clientY: 160 }] });
    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 160, clientY: 102 }] });

    // Ignore keydown inside input
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    document.body.removeChild(input);

    // Pause -> End Game at 0 apples / 0 score exits fullscreen cleanly
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    fireEvent.click(screen.getByTestId('snake-pause-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveAttribute('data-score', '0');

    // HowToPlayCard renders goal/controls/tips with zero D-pad mention and toggles persistence
    const htpToggle = screen.getByTestId('how-to-play-toggle-snake');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Guide the snake around the full-screen board/i)).toBeInTheDocument();
    expect(screen.getByTestId('how-to-play-body-snake')).not.toHaveTextContent(/D-pad/i);
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_snake')).toBe('0');
    expect(eatSpy).not.toHaveBeenCalled();
  });

  it('eats red apple and golden bonus fruit with CelebrationBurst in chromeless HUD', async () => {
    vi.useFakeTimers();
    const eatSpy = vi.spyOn(sound, 'playEatFruitSound').mockReturnValue(true);

    const bonusReadyState = {
      ...createSnakeState('zen'),
      food: { x: 8, y: 8 },
      bonusFood: { x: 9, y: 8, ttl: 12 },
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={bonusReadyState} />);
    });

    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');
    fireEvent.click(screen.getByTestId('snake-start-btn'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'playing');

    // Tick 1 eats red apple at (8,8)
    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(eatSpy).toHaveBeenCalledWith(false, 1);
    expect(screen.getByTestId('snake-hud-apples')).toHaveTextContent('Apples1');
    expect(screen.getByTestId('snake-hud-score')).toHaveTextContent('Score10');

    // Tick 2 eats golden bonus fruit at (9,8)
    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(eatSpy).toHaveBeenCalledWith(true, 1);
    expect(screen.getByTestId('snake-hud-score')).toHaveTextContent('Score45');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-score', '45');
    expect(screen.getByTestId('celebration-burst')).toHaveAttribute('data-variant', 'combo');
  });

  it('handles Classic wall collision, Game Over, Revive Run (trims tail by 3), and mode switching', async () => {
    vi.useFakeTimers();
    const lossSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    const nearWallState = {
      ...createSnakeState('classic'),
      status: 'playing',
      score: 45,
      applesEaten: 3,
      snake: [
        { x: 15, y: 8 },
        { x: 14, y: 8 },
        { x: 13, y: 8 },
        { x: 12, y: 8 },
        { x: 11, y: 8 },
        { x: 10, y: 8 },
      ],
      direction: 'right',
      food: { x: 2, y: 2 },
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="classic" initialState={nearWallState} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Advance 1 tick -> hits right wall
    await act(async () => {
      vi.advanceTimersByTime(160);
    });

    expect(screen.getByTestId('snake-gameover-overlay')).toHaveTextContent('Wall impact');
    expect(screen.getByTestId('snake-gameover-overlay')).toHaveTextContent('3 apples');
    expect(screen.getByTestId('snake-gameover-overlay')).toHaveTextContent('Length 6');
    expect(screen.getByTestId('snake-gameover-overlay')).toHaveTextContent('Personal Best');
    expect(lossSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'snake_zen_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'snake-zen', score: 45, label: '45 pts' })
    );
    expect(completeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'snake-zen', mode: 'classic', score: 45, won: false })
    );

    // Click Revive Run -> opens RewardedVideoModal -> claim -> trims tail by 3 & resumes
    await act(async () => {
      fireEvent.click(screen.getByTestId('snake-revive-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    for (let i = 0; i < 10; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });

    expect(screen.queryByTestId('snake-gameover-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-length', '3');
    expect(screen.getByTestId('snake-countdown-overlay')).toBeInTheDocument();

    // Complete countdown, then Pause -> Change Mode returns to GameIntroOverlay where mode can be switched
    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    fireEvent.click(screen.getByTestId('snake-pause-mode-btn'));
    expect(screen.getByTestId('snake-ready-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('snake-mode-zen'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-mode', 'zen');
  });

  it('supports Play Again button from Game Over and renders in dark theme', async () => {
    document.documentElement.dataset.theme = 'dark';
    const endedState = {
      ...createSnakeState('zen'),
      status: 'gameover',
      reason: 'self',
      score: 80,
      applesEaten: 8,
      revivedUsed: true,
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={endedState} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('snake-gameover-overlay')).toHaveTextContent('Tangled tail');
    // Unlimited revives: Revive Run remains available even when revivedUsed is true
    expect(screen.getByTestId('snake-revive-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('snake-play-again-btn'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.getByTestId('snake-hud-score')).toHaveTextContent('Score0');
    delete document.documentElement.dataset.theme;
  });

  it('keeps Intro screen active until Start Run is clicked and renders Board Cleared win overlay', async () => {
    let unmountFn;
    await act(async () => {
      const res = render(<GameSnakeZenPage initialMode="zen" />);
      unmountFn = res.unmount;
    });
    await act(async () => {
      fireEvent.keyDown(window, { key: 'p' });
    });
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');
    fireEvent.click(screen.getByTestId('snake-start-btn'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'playing');
    unmountFn();

    const wonState = {
      ...createSnakeState('zen'),
      status: 'won',
      reason: 'board_full',
      score: 2500,
      applesEaten: 250,
      revivedUsed: true,
    };
    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={wonState} />);
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('snake-gameover-overlay')).toHaveTextContent('Board cleared');
    const shareBtn = screen.getByTestId('snake-share-btn');
    expect(shareBtn).toBeInTheDocument();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
  });

  it('builds Snake Zen share moments across all length, bonus, and win tiers', () => {
    const won = buildSnakeShareMoment(
      { status: 'won', mode: 'classic', score: 3000, applesEaten: 250, bonusEaten: 5, snake: new Array(256) },
      { isNewBest: true }
    );
    expect(won.headline).toBe('Cleared the 16x16 board');
    expect(won.highlight).toBe('Filled all 256 cells in Classic mode');
    expect(won.stats[2]).toEqual({ label: 'Golden', value: 5 });

    const serpent = buildSnakeShareMoment({
      status: 'gameover',
      mode: 'zen',
      applesEaten: 40,
      bonusEaten: 3,
      snake: new Array(43),
    });
    expect(serpent.headline).toBe('Length 43 serpent');
    expect(serpent.highlight).toBe('Snagged 3 golden fruit across 40 apples');

    const snakeOneBonus = buildSnakeShareMoment({
      status: 'gameover',
      mode: 'zen',
      applesEaten: 18,
      bonusEaten: 1,
      snake: new Array(21),
    });
    expect(snakeOneBonus.headline).toBe('Length 21 snake');
    expect(snakeOneBonus.highlight).toBe('Grew to length 21 with 1 golden apple');

    const snakeTwoBonus = buildSnakeShareMoment(
      {
        status: 'gameover',
        mode: 'zen',
        applesEaten: 8,
        bonusEaten: 2,
        snake: new Array(11),
      },
      { isNewBest: true }
    );
    expect(snakeTwoBonus.headline).toBe('New Snake Zen best');
    expect(snakeTwoBonus.highlight).toBe('Grew to length 11 with 2 golden apples');

    const oneApple = buildSnakeShareMoment({
      status: 'gameover',
      mode: 'classic',
      applesEaten: 1,
      bonusEaten: 0,
      snake: new Array(4),
    });
    expect(oneApple.headline).toBe('Length 4 run');
    expect(oneApple.highlight).toBe('Ate 1 apple in Classic mode');
    expect(oneApple.stats[2]).toEqual({ label: 'Mode', value: 'Classic' });

    const manyApples = buildSnakeShareMoment({
      status: 'gameover',
      mode: 'zen',
      applesEaten: 5,
      bonusEaten: 0,
      snake: new Array(8),
    });
    expect(manyApples.highlight).toBe('Ate 5 apples in Zen mode');

    const zeroApples = buildSnakeShareMoment(null);
    expect(zeroApples.headline).toBe('Length 0 run');
    expect(zeroApples.highlight).toBe('Quick Zen warm-up on the 16x16 grid');
  });

  it('preserves canvas node across fullscreen, pauses in-place on Escape, resizes board with reclaimed D-pad space, and handles Pause -> End Game with score > 0', async () => {
    vi.useFakeTimers();
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    const initialState = {
      ...createSnakeState('zen'),
      food: { x: 8, y: 8 },
      bonusFood: null,
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={initialState} />);
    });

    const arena = screen.getByTestId('game-play-arena');
    const stage = screen.getByTestId('snake-stage');
    const canvasBefore = screen.getByTestId('snake-canvas');

    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');
    expect(screen.queryByTestId('snake-dpad-controls')).not.toBeInTheDocument();

    // Outside fullscreen, keyboard does NOT start play
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(stage).toHaveAttribute('data-status', 'ready');
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Enter fullscreen and Start Run -> preserves canvas node & dark zen backdrop
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 390 });
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 844 });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(stage).toHaveAttribute('data-status', 'ready');
    fireEvent.click(screen.getByTestId('snake-start-btn'));
    expect(stage).toHaveAttribute('data-status', 'playing');
    expect(stage.className).toContain('bg-[#0B1118]');
    expect(screen.getByTestId('snake-canvas')).toBe(canvasBefore);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(canvasBefore.width).toBeGreaterThanOrEqual(390);
    expect(canvasBefore.height).toBeGreaterThanOrEqual(844);

    // Advance 1 tick to eat apple at (8, 8) -> score = 10
    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(stage).toHaveAttribute('data-score', '10');

    // First Escape pauses IN-PLACE onto snake-paused-overlay; second Escape exits fullscreen to inline pause gate
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(stage).toHaveAttribute('data-status', 'paused');
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();

    // Toggle music inside GamePauseOverlay
    const musicBtn = screen.getByTestId('pause-music-toggle');
    const wasPressed = musicBtn.getAttribute('aria-pressed');
    fireEvent.click(musicBtn);
    expect(musicBtn.getAttribute('aria-pressed')).not.toBe(wasPressed);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    // Resume from inline pause overlay -> enters fullscreen with 3-2-1-GO countdown
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('snake-countdown-overlay')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });

    // Pause -> End Game with score > 0 -> renders Session Complete summary without Revive Run and records once
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    fireEvent.click(screen.getByTestId('snake-pause-end-btn'));
    expect(stage).toHaveAttribute('data-status', 'gameover');
    const gameOver = screen.getByTestId('snake-gameover-overlay');
    expect(gameOver).toHaveTextContent('Session Complete');
    expect(screen.queryByTestId('snake-revive-btn')).not.toBeInTheDocument();
    expect(recordSpy).toHaveBeenCalledTimes(1);
    expect(completeSpy).toHaveBeenCalledTimes(1);

    // Game Page button on PostGameResultCard exits fullscreen cleanly, and Intro back button also exits fullscreen
    fireEvent.click(screen.getByTestId('postgame-exit-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveAttribute('data-status', 'ready');

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    fireEvent.click(screen.getByTestId('arcade-intro-back-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
  });

  it('runs 3-2-1-GO countdown when resuming from GamePauseOverlay while freezing snake ticks, and supports pause Restart', async () => {
    vi.useFakeTimers();
    const initialState = {
      ...createSnakeState('zen'),
      food: { x: 8, y: 8 },
      bonusFood: null,
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={initialState} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('snake-start-btn'));
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();
    expect(
      screen.getByTestId('snake-paused-overlay').querySelector('[data-testid="game-identity-mark-snake-zen"]')
    ).not.toBeNull();

    // Resume triggers 3 -> 2 -> 1 -> GO! countdown; snake does not eat apple at (8,8) until countdown finishes
    fireEvent.click(screen.getByTestId('snake-resume-btn'));
    expect(screen.queryByTestId('snake-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('snake-countdown-value')).toHaveTextContent('3');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('snake-countdown-value')).toHaveTextContent('2');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-apples', '0');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('snake-countdown-value')).toHaveTextContent('1');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('snake-countdown-value')).toHaveTextContent('GO!');

    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(screen.queryByTestId('snake-countdown-overlay')).not.toBeInTheDocument();

    // Now simulation resumes and eats the apple on the next tick
    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-apples', '1');

    // Pause again and restart from GamePauseOverlay
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('snake-pause-restart-btn'));
    expect(screen.queryByTestId('snake-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-apples', '0');
  });

  it('adapts playable grid cols x rows to fill full-screen mobile portrait and desktop landscape viewports', async () => {
    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" />);
    });

    const stage = screen.getByTestId('snake-stage');
    expect(stage).toHaveAttribute('data-cols', '16');
    expect(stage).toHaveAttribute('data-rows', '16');

    // Mobile portrait 390x844 -> tall rectangular full-screen grid (rows > cols)
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 390 });
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 844 });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    const mobileCols = Number(stage.getAttribute('data-cols'));
    const mobileRows = Number(stage.getAttribute('data-rows'));
    expect(mobileRows).toBeGreaterThan(mobileCols);
    expect(mobileRows).toBeGreaterThanOrEqual(30);

    // Switch to Classic Walls on Intro -> preserves full-screen portrait dimensions
    fireEvent.click(screen.getByTestId('snake-mode-classic'));
    expect(Number(stage.getAttribute('data-rows'))).toBe(mobileRows);

    // Resize to desktop widescreen 1440x900 while on Ready Intro -> adapts to wide landscape grid (cols > rows)
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 1440 });
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 900 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    const desktopCols = Number(stage.getAttribute('data-cols'));
    const desktopRows = Number(stage.getAttribute('data-rows'));
    expect(desktopCols).toBeGreaterThan(desktopRows);
    expect(desktopCols).toBeGreaterThanOrEqual(28);
  });

  it('integrates all 20 game-feel mechanics in Snake Zen engine and UI (pot bank, dual-use energy, Ghost-Phase hunter, risk apple, warp portal, perks)', async () => {
    // Pure engine mechanics verification
    let state = {
      ...createSnakeState('classic', () => 0.2),
      status: 'playing',
      snake: [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 3, y: 5 },
      ],
      direction: 'right',
      food: { x: 6, y: 5 },
      riskApple: { x: 7, y: 5, ttl: 10 },
      hazard: {
        x: 8,
        y: 5,
        threat: { id: 'h1', kind: 'spike', windupSec: 0.6, strikeSec: 2, recoverSec: 0.8, elapsedSec: 0.7, phase: 'strike', cueProgress: 0.5, punishable: false, dangerActive: true },
      },
    };

    // Eating apple grows pot + energy + combo
    const s1 = stepSnake(state, () => 0.3);
    expect(s1.state.pot.unbanked).toBeGreaterThan(0);
    expect(s1.state.combo.count).toBe(1);
    expect(s1.state.energy.current).toBeGreaterThan(0);

    // Manual Bank transfers pot to score
    const banked = bankSnakePot(s1.state);
    expect(banked.bankedDelta).toBeGreaterThan(0);
    expect(banked.state.pot.unbanked).toBe(0);
    expect(banked.state.score).toBe(s1.state.score + banked.bankedDelta);

    // Dual-use Energy: Survive adds shield, Overdrive triggers Ghost-Phase Hunter (#10)
    const charged = { ...banked.state, energy: { ...banked.state.energy, current: 100 } };
    const shielded = spendSnakeEnergy(charged, 'survive');
    expect(shielded.spent).toBe(true);
    expect(shielded.state.shieldCharges).toBe(1);

    const hunter = spendSnakeEnergy({ ...shielded.state, energy: { ...shielded.state.energy, current: 100 } }, 'overdrive');
    expect(hunter.spent).toBe(true);
    expect(hunter.state.powerSpike.active).toBe(true);

    // Eat #1 Risk Apple (3x) during Ghost-Phase Hunter -> #20 Systems Collide
    const s2 = stepSnake(hunter.state, () => 0.2);
    expect(s2.ate?.type).toBe('risk');
    expect(s2.state.riskApplesEaten).toBe(1);
    expect(s2.state.lastReaction?.collided).toBe(true);

    // Eat active #9 Hazard during #10 Ghost-Phase Hunter!
    const s3 = stepSnake(s2.state, () => 0.2);
    expect(s3.ate?.type).toBe('hazard_eaten');
    expect(s3.state.hazardsEaten).toBe(1);

    // #17 Hidden Shortcut warp portal
    const portalState = {
      ...s3.state,
      snake: [
        { x: 1, y: s3.state.warpPortal.entry.y },
        { x: 2, y: s3.state.warpPortal.entry.y },
        { x: 3, y: s3.state.warpPortal.entry.y },
      ],
      direction: 'left',
      food: { x: 10, y: 10 },
    };
    const warped = stepSnake(portalState, () => 0.2);
    expect(warped.state.warpsUsed).toBe(1);
    expect(warped.state.snake[0]).toEqual(portalState.warpPortal.exit);

    // #5 Pick One of Three + #6 Synergy
    const perkApplied = applySnakePerk(warped.state, {
      id: 'aegis-buffer',
      name: 'Aegis Buffer',
      tags: ['shield', 'survival'],
    });
    expect(perkApplied.ownedPerks).toHaveLength(1);
    expect(spawnRiskAppleNearDanger(perkApplied.snake, [], null, () => 0.1, 16)).not.toBeNull();

    // UI integration: MechanicsHudStrip Bank & Energy + PickOneOfThreeModal
    const uiState = {
      ...createSnakeState('zen'),
      status: 'playing',
      pot: { ...createSnakeState('zen').pot, unbanked: 45, step: 2 },
      energy: { ...createSnakeState('zen').energy, current: 80 },
      pendingPerks: [
        { id: 'blaze-gamble', name: 'Blaze Gamble', description: 'Boosts risk pot', tags: ['flame', 'risk'] },
        { id: 'aegis-buffer', name: 'Aegis Buffer', description: 'Absorbs one slip', tags: ['shield', 'survival'] },
        { id: 'overdrive-core', name: 'Overdrive Core', description: 'Extends power spike', tags: ['surge', 'power'] },
      ],
    };
    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={uiState} />);
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('pick-one-of-three-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pick-perk-card-1'));
    expect(screen.queryByTestId('pick-one-of-three-modal')).not.toBeInTheDocument();
    expect(screen.getByTestId('mechanics-hud-strip')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mechanics-bank-pot-btn'));
    expect(screen.getByTestId('snake-hud-score')).toHaveTextContent('Score45');
    fireEvent.click(screen.getByTestId('mechanics-energy-overdrive-btn'));
    expect(screen.getByTestId('mechanics-power-spike')).toBeInTheDocument();
  });
});
