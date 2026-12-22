import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BONUS_FRUIT_INTERVAL,
  SNAKE_GRID_SIZE,
  SNAKE_MODES,
  createSnakeState,
  getSnakeMode,
  getTickIntervalMs,
  isOppositeDirection,
  queueDirection,
  reviveSnakeState,
  spawnFoodCell,
  stepSnake,
} from '../services/games/snakeZenEngine.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import { GameSnakeZenPage, buildSnakeShareMoment } from '../pages/GameSnakeZenPage.jsx';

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
      globalAlpha: 1,
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      roundRect: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      save: vi.fn(),
      restore: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders canvas stage, supports Start, Arrow/WASD/D-pad/Swipe, Pause/Resume, and eats fruit', async () => {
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

    // Obsolete outside buttons and duplicate bottom cross-game bar are removed
    expect(screen.queryByTestId('snake-pause-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('snake-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByText('More quiet games:')).not.toBeInTheDocument();

    const stage = screen.getByTestId('snake-stage');
    expect(stage.style.touchAction).toBe('none');
    expect(screen.getByTestId('snake-ready-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('game-identity-lockup-snake-zen')).toBeInTheDocument();

    // Launch via Play button on inline gate
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(startSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'snake-zen', mode: 'zen' }));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Apples');

    // Advance past 1 tick -> eats apple at (8, 8)
    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(eatSpy).toHaveBeenCalledWith(false, 1);
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score10');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Apples1');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-score', '10');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-apples', '1');

    // Pause and Resume via Space / P and Pause button
    fireEvent.keyDown(window, { key: 'p' });
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('snake-resume-btn'));
    expect(screen.queryByTestId('snake-paused-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    expect(screen.getByTestId('snake-paused-overlay')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.queryByTestId('snake-paused-overlay')).not.toBeInTheDocument();

    // Direction inputs via Keyboard (Arrows + WASD), D-pad, and Touch Swipe
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 's' });
    fireEvent.keyDown(window, { key: 'd' });
    fireEvent.keyDown(window, { key: 'w' });
    fireEvent.click(screen.getByTestId('snake-dpad-left'));
    fireEvent.click(screen.getByTestId('snake-dpad-down'));
    fireEvent.click(screen.getByTestId('snake-dpad-right'));
    fireEvent.click(screen.getByTestId('snake-dpad-up'));

    // Short swipe ignored, vertical & horizontal swipes steer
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

    // End Game from HUD resets cleanly
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-score', '0');

    // HowToPlayCard renders goal/controls/tips and toggles persistence
    const htpToggle = screen.getByTestId('how-to-play-toggle-snake');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Guide the snake around the 16x16 board/i)).toBeInTheDocument();
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_snake')).toBe('0');
  });

  it('eats golden bonus fruit with CelebrationBurst and starts from ready via D-pad', async () => {
    vi.useFakeTimers();
    const eatSpy = vi.spyOn(sound, 'playEatFruitSound').mockReturnValue(true);

    const bonusReadyState = {
      ...createSnakeState('zen'),
      food: { x: 1, y: 1 },
      bonusFood: { x: 8, y: 8, ttl: 12 },
    };

    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" initialState={bonusReadyState} />);
    });

    // D-pad is hidden outside full screen; Play Full Screen starts and unlocks D-pad steering
    expect(screen.queryByTestId('snake-dpad-right')).not.toBeInTheDocument();
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'playing');
    fireEvent.click(screen.getByTestId('snake-dpad-right'));

    await act(async () => {
      vi.advanceTimersByTime(170);
    });
    expect(eatSpy).toHaveBeenCalledWith(true, 0);
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score35');
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-score', '35');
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

    // Switch mode back to Zen Wrap and verify Play Again button on a fresh gameover
    fireEvent.click(screen.getByTestId('snake-mode-zen'));
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-mode', 'zen');
    expect(screen.getByTestId('snake-ready-overlay')).toBeInTheDocument();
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
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Score0');
    delete document.documentElement.dataset.theme;
  });

  it('supports starting from ready with P key and rendering Board Cleared win overlay', async () => {
    let unmountFn;
    await act(async () => {
      const res = render(<GameSnakeZenPage initialMode="zen" />);
      unmountFn = res.unmount;
    });
    // P key ignored inline; entering full screen starts & unlocks play
    await act(async () => {
      fireEvent.keyDown(window, { key: 'p' });
    });
    expect(screen.getByTestId('snake-stage')).toHaveAttribute('data-status', 'ready');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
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

  it('auto-enters fullscreen on start and D-pad, preserves canvas node, hides D-pad on desktop fullscreen, toggles music, and exits cleanly', async () => {
    await act(async () => {
      render(<GameSnakeZenPage initialMode="zen" />);
    });

    const arena = screen.getByTestId('game-play-arena');
    const stage = screen.getByTestId('snake-stage');
    const canvasBefore = screen.getByTestId('snake-canvas');

    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');
    expect(screen.queryByTestId('snake-dpad-controls')).not.toBeInTheDocument();

    // Outside fullscreen, D-pad & keyboard do NOT start play
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(stage).toHaveAttribute('data-status', 'ready');
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Launch via Play on inline gate enters fullscreen, preserves canvas node, and renders responsive D-pad
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(stage).toHaveAttribute('data-status', 'playing');
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('snake-canvas')).toBe(canvasBefore);
    expect(screen.getByTestId('snake-dpad-controls')).toHaveClass('md:hidden');
    expect(screen.getByTestId('snake-dpad-up')).toHaveClass('h-12');

    // Pause/Resume + End HUD button + Music toggle render cleanly
    expect(screen.queryByTestId('snake-arena-restart-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();
    const musicBtn = screen.getByTestId('arena-music-btn');
    expect(musicBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    expect(stage).toHaveAttribute('data-status', 'paused');
    fireEvent.click(screen.getByTestId('snake-arena-pause-btn'));
    expect(stage).toHaveAttribute('data-status', 'playing');

    // Escape pauses inline while preserving canvas node; Resume restores fullscreen & play
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveAttribute('data-status', 'paused');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('snake-canvas')).toBe(canvasBefore);

    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(stage).toHaveAttribute('data-status', 'playing');

    // End Game from HUD exits & resets cleanly; inline Play button re-enters
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveAttribute('data-status', 'ready');

    // Full-bleed canvas resizes dynamically to stage dimensions when clientWidth/Height > 0
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 390 });
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 844 });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(canvasBefore.width).toBeGreaterThanOrEqual(390);
    expect(canvasBefore.height).toBeGreaterThanOrEqual(844);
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
});
