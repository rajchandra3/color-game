import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOARD_HALF_SIZE,
  GOAL_RADIUS,
  HOLE_RADIUS,
  MARBLE_FEATURED_LEVEL_COUNT,
  MARBLE_LEVELS,
  MARBLE_RADIUS,
  applyMarblePerk,
  bankMarblePot,
  createMarbleState,
  generateMarbleLevel,
  getMarbleLevel,
  spendMarbleEnergy,
  stepMarblePhysics,
  triggerMarbleShortcutBoost,
} from '../services/games/marbleTilt3DEngine.js';
import {
  MarbleTilt3DScene,
  clampTiltAngle,
  computeMarbleCameraFraming,
  computeShadowMapSize,
  getBoardThemePalette,
} from '../scene/MarbleTilt3DScene.js';
import { GameMarbleTilt3DPage, buildMarbleTiltShareMoment } from '../pages/GameMarbleTilt3DPage.jsx';
import { markOnboardingSeen } from '../services/onboarding.js';

vi.mock('../services/adsManager.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAds: vi.fn(),
    unlockActionAds: vi.fn(),
  };
});

vi.mock('../services/h5Ads.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initH5AdsPlacement: vi.fn(),
    requestInterRunBreak: vi.fn().mockResolvedValue({ supported: false, shown: false }),
  };
});

vi.mock('../services/analytics.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAnalytics: vi.fn(),
    startSessionMilestones: vi.fn(() => () => {}),
    startGameUsageTracker: vi.fn(() => () => {}),
    trackEvent: vi.fn(),
    trackGameStarted: vi.fn(),
    trackGameCompleted: vi.fn(),
    trackUsageAction: vi.fn(),
  };
});

import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { readStudyBreakProfile } from '../services/studyBreakProfile.js';

function isWalkable(level, x, z, clearanceRadius = MARBLE_RADIUS * 1.05) {
  const limit = (level.halfSize || BOARD_HALF_SIZE) - clearanceRadius;
  if (x < -limit || x > limit || z < -limit || z > limit) return false;
  for (const w of level.walls) {
    const dx = Math.max(w.x - w.w / 2 - x, 0, x - (w.x + w.w / 2));
    const dz = Math.max(w.z - w.h / 2 - z, 0, z - (w.z + w.h / 2));
    if (dx * dx + dz * dz < clearanceRadius * clearanceRadius) return false;
  }
  for (const h of level.holes) {
    if (Math.hypot(x - h.x, z - h.z) < (h.r || HOLE_RADIUS) + clearanceRadius) return false;
  }
  return true;
}

function getReachableSet(level, clearanceRadius = MARBLE_RADIUS * 1.05) {
  const step = 0.25;
  const toKey = (ix, iz) => `${ix}:${iz}`;
  const toIdx = (val) => Math.round(val / step);
  const startIx = toIdx(level.start.x);
  const startIz = toIdx(level.start.z);

  const queue = [[startIx, startIz]];
  const visited = new Set([toKey(startIx, startIz)]);

  while (queue.length > 0) {
    const [cx, cz] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const nz = cz + dz;
      const key = toKey(nx, nz);
      if (visited.has(key)) continue;
      if (isWalkable(level, nx * step, nz * step, clearanceRadius)) {
        visited.add(key);
        queue.push([nx, nz]);
      }
    }
  }
  return { visited, toKey, toIdx, step };
}

function hasPathToGoal(level, clearanceRadius = MARBLE_RADIUS * 1.05) {
  const { visited, step } = getReachableSet(level, clearanceRadius);
  for (const key of visited) {
    const [ix, iz] = key.split(':').map(Number);
    if (Math.hypot(ix * step - level.goal.x, iz * step - level.goal.z) <= 0.35) {
      return true;
    }
  }
  return false;
}

function assertHolesValid(level) {
  for (let i = 0; i < level.holes.length; i += 1) {
    const hole = level.holes[i];
    const hr = hole.r || HOLE_RADIUS;
    expect(Math.hypot(hole.x - level.start.x, hole.z - level.start.z)).toBeGreaterThanOrEqual(
      hr + MARBLE_RADIUS + 0.5
    );
    expect(Math.hypot(hole.x - level.goal.x, hole.z - level.goal.z)).toBeGreaterThanOrEqual(
      hr + (level.goal.r || GOAL_RADIUS) + 0.45
    );
    for (const w of level.walls) {
      const dx = Math.max(w.x - w.w / 2 - hole.x, 0, hole.x - (w.x + w.w / 2));
      const dz = Math.max(w.z - w.h / 2 - hole.z, 0, hole.z - (w.z + w.h / 2));
      expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(hr + 0.2);
    }
    for (let j = i + 1; j < level.holes.length; j += 1) {
      const other = level.holes[j];
      expect(Math.hypot(hole.x - other.x, hole.z - other.z)).toBeGreaterThanOrEqual(hr * 2 + 0.4);
    }
  }
}

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('marbleTilt3DEngine', () => {
  it('defines 50 frozen featured levels (1..6 handcrafted + 7..50 procedural) with valid geometry', () => {
    expect(MARBLE_FEATURED_LEVEL_COUNT).toBe(50);
    expect(MARBLE_LEVELS).toHaveLength(50);
    expect(Object.isFrozen(MARBLE_LEVELS)).toBe(true);
    expect(MARBLE_LEVELS[0].name).toBe('Sunlit Study');
    expect(MARBLE_LEVELS[5].name).toBe('Walnut Vault');
    expect(getMarbleLevel(-5).id).toBe(1);
    expect(generateMarbleLevel(3).id).toBe(3);

    for (const level of MARBLE_LEVELS) {
      expect(Object.isFrozen(level)).toBe(true);
      expect(level.stars).toHaveLength(3);
      expect(isWalkable(level, level.start.x, level.start.z, MARBLE_RADIUS * 0.85)).toBe(true);
      expect(isWalkable(level, level.goal.x, level.goal.z, MARBLE_RADIUS * 0.85)).toBe(true);
      expect(hasPathToGoal(level, MARBLE_RADIUS * 0.85)).toBe(true);
    }
  });

  it('guarantees BFS reachability (>= 2.1x radius clearance), hole non-overlap, and 3 reachable stars for stages 7..60', () => {
    const minHalfWidth = MARBLE_RADIUS * 1.05; // passage width >= MARBLE_RADIUS * 2.1
    for (let stage = 7; stage <= 60; stage += 1) {
      const level = generateMarbleLevel(stage);
      expect(level.id).toBe(stage);
      expect(level.name).not.toContain('!');
      expect(level.holes.length).toBeGreaterThanOrEqual(2);
      expect(level.stars).toHaveLength(3);
      expect(isWalkable(level, level.start.x, level.start.z, minHalfWidth)).toBe(true);
      expect(isWalkable(level, level.goal.x, level.goal.z, minHalfWidth)).toBe(true);
      expect(hasPathToGoal(level, minHalfWidth)).toBe(true);
      assertHolesValid(level);

      const { visited, toKey, toIdx } = getReachableSet(level, minHalfWidth);
      for (const star of level.stars) {
        expect(isWalkable(level, star.x, star.z, minHalfWidth)).toBe(true);
        expect(visited.has(toKey(toIdx(star.x), toIdx(star.z)))).toBe(true);
      }

      // Deterministic generation on repeated calls
      const again = generateMarbleLevel(stage);
      expect(again).toBe(level);
    }
  });

  it('supports unbounded Endless stages for index 50, 65, 100 and beyond', () => {
    const stage51 = getMarbleLevel(50);
    const stage66 = getMarbleLevel(65);
    const stage101 = getMarbleLevel(100);
    expect(stage51.id).toBe(51);
    expect(stage66.id).toBe(66);
    expect(stage101.id).toBe(101);
    expect(hasPathToGoal(stage101, MARBLE_RADIUS * 1.05)).toBe(true);

    const state51 = createMarbleState(50, { carryScore: 420 });
    expect(state51.levelIndex).toBe(50);
    expect(state51.levelId).toBe(51);
    expect(state51.score).toBe(420);
    expect(state51.x).toBe(stage51.start.x);
    expect(state51.z).toBe(stage51.start.z);

    const state100 = createMarbleState(99, { carryScore: 990 });
    expect(state100.levelIndex).toBe(99);
    expect(state100.levelId).toBe(100);
    expect(state100.score).toBe(990);

    // Bounded cache eviction (> 64 generated stages) keeps working cleanly
    for (let s = 102; s <= 170; s += 1) {
      expect(generateMarbleLevel(s).id).toBe(s);
    }
  });

  it('creates state, integrates tilt physics, and handles outer wall containment', () => {
    const init = createMarbleState(0, { carryScore: 150 });
    expect(init.levelId).toBe(1);
    expect(init.score).toBe(150);
    expect(init.status).toBe('playing');

    // No-op when not playing
    const stopped = stepMarblePhysics({ ...init, status: 'cleared' }, { tiltX: 1, dt: 0.016 });
    expect(stopped.events).toEqual([]);

    // Accelerate right and check velocity/position
    let state = { ...init, x: 4.5, z: -4.5, vx: 8, vz: -8 };
    const rightHit = stepMarblePhysics(state, { tiltX: 1, tiltZ: -1, dt: 0.05 });
    expect(rightHit.state.x).toBeLessThanOrEqual(BOARD_HALF_SIZE - MARBLE_RADIUS);
    expect(rightHit.state.z).toBeGreaterThanOrEqual(-(BOARD_HALF_SIZE - MARBLE_RADIUS));
    expect(rightHit.events.some((e) => e.type === 'wall')).toBe(true);

    // Left and bottom outer boundary containment
    const leftHit = stepMarblePhysics({ ...init, x: -4.6, z: 4.6, vx: -8, vz: 8 }, { tiltX: -1, tiltZ: 1, dt: 0.05 });
    expect(leftHit.state.x).toBeGreaterThanOrEqual(-(BOARD_HALF_SIZE - MARBLE_RADIUS));
    expect(leftHit.state.z).toBeLessThanOrEqual(BOARD_HALF_SIZE - MARBLE_RADIUS);
    expect(leftHit.events.some((e) => e.type === 'wall')).toBe(true);
  });

  it('handles interior AABB wall collisions including deep penetration push-out', () => {
    const init = createMarbleState(0); // Level 1 wall at x: -1.4, z: 1.5, w: 5.2, h: 0.45
    // Approach wall from below
    const edgeHit = stepMarblePhysics({ ...init, x: -1.4, z: 1.9, vz: -5 }, { tiltZ: -1, dt: 0.04 });
    expect(edgeHit.events.some((e) => e.type === 'wall')).toBe(true);
    expect(edgeHit.state.z).toBeGreaterThanOrEqual(1.5 + 0.45 / 2 + MARBLE_RADIUS - 0.001);

    // Center placed inside wall (all 4 shallowest-axis branches)
    const insideTop = stepMarblePhysics({ ...init, x: -1.4, z: 1.35, vz: 2 }, { dt: 0.01 });
    expect(insideTop.state.z).toBeLessThan(1.35);

    const insideBottom = stepMarblePhysics({ ...init, x: -1.4, z: 1.65, vz: -2 }, { dt: 0.01 });
    expect(insideBottom.state.z).toBeGreaterThan(1.65);

    // Level 2 vertical wall at x: -1.6, z: -1.6, w: 0.45, h: 4.8
    const l2 = createMarbleState(1);
    const insideLeft = stepMarblePhysics({ ...l2, x: -1.72, z: -1.6, vx: 2 }, { dt: 0.01 });
    expect(insideLeft.state.x).toBeLessThan(-1.72);

    const insideRight = stepMarblePhysics({ ...l2, x: -1.48, z: -1.6, vx: -2 }, { dt: 0.01 });
    expect(insideRight.state.x).toBeGreaterThan(-1.48);
  });

  it('handles star pickups, hole fall reset preserving elapsed time, and goal capture', () => {
    const l2 = createMarbleState(1); // Level 2 has hole at (0, 0.6), stars at (-3.5, 3.2), (0, -3.0), (3.5, -3.2)
    const starRes = stepMarblePhysics({ ...l2, x: -3.5, z: 3.15 }, { dt: 0.016 });
    expect(starRes.events.some((e) => e.type === 'star')).toBe(true);
    expect(starRes.state.collectedStarIds).toEqual(['l2-s1']);
    expect(starRes.state.score).toBe(100);

    // Same star is not collected twice
    const starAgain = stepMarblePhysics(starRes.state, { dt: 0.016 });
    expect(starAgain.state.score).toBe(100);

    // Hole fall resets to start, increments falls, keeps elapsedSec & stars
    const holeRes = stepMarblePhysics({ ...starAgain.state, x: 0, z: 0.6, vx: 2, vz: 2 }, { dt: 0.02 });
    expect(holeRes.events.some((e) => e.type === 'hole')).toBe(true);
    expect(holeRes.state.falls).toBe(1);
    expect(holeRes.state.x).toBe(MARBLE_LEVELS[1].start.x);
    expect(holeRes.state.z).toBe(MARBLE_LEVELS[1].start.z);
    expect(holeRes.state.collectedStarIds).toEqual(['l2-s1']);
    expect(holeRes.state.elapsedSec).toBeGreaterThan(0);

    // Goal capture clears level with clearBonus
    const goalRes = stepMarblePhysics(
      { ...holeRes.state, x: MARBLE_LEVELS[1].goal.x, z: MARBLE_LEVELS[1].goal.z },
      { dt: 0.016 }
    );
    expect(goalRes.events.some((e) => e.type === 'goal')).toBe(true);
    expect(goalRes.state.status).toBe('cleared');
    expect(goalRes.state.clearBonus).toBeGreaterThanOrEqual(250);
    expect(goalRes.state.score).toBeGreaterThan(100);
  });
});

describe('MarbleTilt3DScene helpers', () => {
  it('computes light/dark palettes, responsive shadow size, and clamped tilt angles', () => {
    const light = getBoardThemePalette(false);
    const dark = getBoardThemePalette(true);
    expect(light.background).toBe(0xf3efe6);
    expect(dark.background).toBe(0x1e211e);

    expect(computeShadowMapSize(375)).toBe(512);
    expect(computeShadowMapSize(1280)).toBe(1024);

    expect(clampTiltAngle(2)).toBeCloseTo(0.14, 4);
    expect(clampTiltAngle(-2)).toBeCloseTo(-0.14, 4);
    expect(clampTiltAngle(0)).toBe(0);

    const landscape = computeMarbleCameraFraming(1.4);
    expect(landscape.fov).toBe(38);
    expect(landscape.position).toEqual([0, 11.8, 8.4]);

    const portrait667 = computeMarbleCameraFraming(357 / 495);
    expect(portrait667.fov).toBeGreaterThan(55);
    expect(portrait667.position).toEqual([0, 15.6, 10.4]);

    const portrait844 = computeMarbleCameraFraming(372 / 672);
    expect(portrait844.fov).toBeGreaterThan(70);
    expect(portrait844.fov).toBeLessThanOrEqual(74);

    const ultraTall = computeMarbleCameraFraming(0.4);
    expect(ultraTall.fov).toBe(74);
  });

  it('constructs, updates theme/level/state, and disposes cleanly with mocked rendererFactory', () => {
    const fakeCanvas = document.createElement('canvas');
    const disposeRenderer = vi.fn();
    const setPixelRatio = vi.fn();
    const setSize = vi.fn();
    const renderMock = vi.fn();

    const rendererFactory = () => ({
      domElement: fakeCanvas,
      shadowMap: { enabled: false, type: 0 },
      toneMapping: 0,
      outputColorSpace: '',
      setPixelRatio,
      setSize,
      render: renderMock,
      dispose: disposeRenderer,
    });

    const container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { value: 500, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 380, configurable: true });

    const scene = new MarbleTilt3DScene(container, { isDark: false, levelIndex: 0, rendererFactory });
    expect(setPixelRatio).toHaveBeenCalledWith(Math.min(window.devicePixelRatio || 1, 2));
    expect(container.querySelector('[data-testid="marble-webgl-canvas"]')).toBe(fakeCanvas);
    expect(scene.camera.fov).toBe(38);

    Object.defineProperty(container, 'clientWidth', { value: 372, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 672, configurable: true });
    scene._onResize();
    expect(scene.camera.fov).toBeGreaterThan(70);

    scene.setTheme(true);
    scene.setLevel(getMarbleLevel(2));
    scene.syncState({ x: 1, z: -1, vx: 2, vz: -1, tiltX: 0.5, tiltZ: -0.4, collectedStarIds: ['l3-s1'] });
    scene._update(0.016);
    expect(scene.boardGroup.rotation.z).not.toBe(0);

    scene.dispose();
    scene.dispose(); // idempotent guard
    expect(disposeRenderer).toHaveBeenCalledTimes(1);
  });
});

describe('GameMarbleTilt3DPage', () => {
  const mock2DCanvasContext = () => {
    const fakeCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? fakeCtx : null
    );
    return fakeCtx;
  };

  it('enters fullscreen onto GameIntroOverlay stage selector without auto-starting, omits tilt pad & fullscreen header, and supports pointer capture drag + deviceorientation + HowToPlayCard', async () => {
    const ctx = mock2DCanvasContext();
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const engine = await import('../services/games/marbleTilt3DEngine.js');
    const physicsSpy = vi.spyOn(engine, 'stepMarblePhysics');

    render(<GameMarbleTilt3DPage />);

    expect(screen.getByTestId('marble-2d-canvas')).toBeInTheDocument();
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(screen.queryByTestId('marble-level-hud')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-stars-hud')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-score-hud')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-up')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-down')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-left')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-right')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cross-game-bar')).not.toBeInTheDocument();
    expect(trackGameStarted).not.toHaveBeenCalled();

    // Inline mode locks gameplay
    const arena = screen.getByTestId('game-play-arena');
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(arena).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(screen.getByTestId('marble-3d-stage')).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');

    // Play Now enters fullscreen onto Screen 1 (marble-intro-overlay) WITHOUT auto-starting physics!
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-up')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-right')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-arena-restart-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-intro-overlay')).toBeInTheDocument();
    expect(trackGameStarted).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(physicsSpy).not.toHaveBeenCalled();

    // Stage stepper & selector inside GameIntroOverlay: prev disabled at Stage 1, select Stage 3, step to 50 -> 51 Endless, then back to Stage 1
    expect(screen.getByTestId('marble-prev-level-btn')).toBeDisabled();
    const levelSelect = screen.getByTestId('marble-level-select');
    expect(levelSelect.querySelectorAll('option')).toHaveLength(50);

    fireEvent.change(levelSelect, { target: { value: '2' } });
    expect(screen.getByTestId('marble-start-btn')).toHaveTextContent('Start Stage 3');

    fireEvent.change(levelSelect, { target: { value: '49' } });
    expect(screen.getByTestId('marble-start-btn')).toHaveTextContent('Start Stage 50');

    fireEvent.click(screen.getByTestId('marble-next-level-btn'));
    expect(screen.getByTestId('marble-start-btn')).toHaveTextContent('Start Stage 51');
    expect(levelSelect.querySelectorAll('option')).toHaveLength(51);

    fireEvent.click(screen.getByTestId('marble-prev-level-btn'));
    expect(screen.getByTestId('marble-start-btn')).toHaveTextContent('Start Stage 50');

    fireEvent.change(levelSelect, { target: { value: '0' } });
    expect(screen.getByTestId('marble-start-btn')).toHaveTextContent('Start Stage 1');

    // Click Start Stage 1 -> launches Screen 2 chromeless gameplay + Stage 1 drag hint
    fireEvent.click(screen.getByTestId('marble-start-btn'));
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'marble-tilt-3d',
      mode: 'level_1',
      restart: false,
    });
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.queryByTestId('marble-intro-overlay')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-tilt-up')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-playing-hud')).toBeInTheDocument();
    expect(screen.getByTestId('marble-hud-stage')).toHaveTextContent('Stage1/50');
    expect(screen.getByTestId('marble-hud-stars')).toHaveTextContent('Stars0/3');
    expect(screen.getByTestId('marble-pause-btn')).toHaveAttribute('aria-label', 'Pause game');
    expect(screen.getByTestId('marble-drag-hint')).toHaveTextContent('Drag anywhere to tilt');

    // Pointer drag on stage invokes setPointerCapture / releasePointerCapture and fades drag hint
    const stage = screen.getByTestId('marble-3d-stage');
    const setCaptureSpy = vi.fn();
    const releaseCaptureSpy = vi.fn();
    stage.setPointerCapture = setCaptureSpy;
    stage.releasePointerCapture = releaseCaptureSpy;

    const downEv = new MouseEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 });
    Object.defineProperty(downEv, 'pointerId', { value: 7 });
    fireEvent(stage, downEv);
    expect(setCaptureSpy).toHaveBeenCalledWith(7);
    const moveEv = new MouseEvent('pointermove', { bubbles: true, clientX: 160, clientY: 140 });
    Object.defineProperty(moveEv, 'pointerId', { value: 7 });
    fireEvent(stage, moveEv);
    expect(screen.queryByTestId('marble-drag-hint')).not.toBeInTheDocument();
    const upEv = new MouseEvent('pointerup', { bubbles: true, clientX: 160, clientY: 140 });
    Object.defineProperty(upEv, 'pointerId', { value: 7 });
    fireEvent(stage, upEv);
    expect(releaseCaptureSpy).toHaveBeenCalledWith(7);

    // Passive deviceorientation events gently tilt board alongside touch/keyboard
    physicsSpy.mockClear();
    act(() => {
      const orientEv = new Event('deviceorientation');
      Object.defineProperty(orientEv, 'gamma', { value: 14 });
      Object.defineProperty(orientEv, 'beta', { value: -14 });
      window.dispatchEvent(orientEv);
    });
    await act(async () => {
      vi.advanceTimersByTime(25);
    });
    expect(physicsSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tiltX: expect.closeTo(0.5, 2),
        tiltZ: expect.closeTo(-0.5, 2),
      })
    );

    // Keyboard controls & R restart
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd']) {
      fireEvent.keyDown(window, { key });
      fireEvent.keyUp(window, { key });
    }
    fireEvent(window, new Event('blur'));
    fireEvent.keyDown(window, { key: 'r' });
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'marble-tilt-3d',
      mode: 'level_1',
      restart: true,
    });

    // Escape during active play pauses in-place; second Escape exits fullscreen to inline paused gate
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('marble-paused-overlay')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(document.documentElement.style.overflow).toBe('');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('marble-countdown-overlay')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });

    // Pause -> End Game at 0 score / 0 stars exits fullscreen cleanly back to inline gate
    fireEvent.click(screen.getByTestId('marble-pause-btn'));
    fireEvent.click(screen.getByTestId('marble-pause-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // HowToPlayCard toggle & persistence (no tilt-pad copy)
    const htpToggle = screen.getByTestId('how-to-play-toggle-marble-tilt-3d');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/moss goal pocket/i)).toBeInTheDocument();
    expect(screen.getByTestId('how-to-play-body-marble-tilt-3d')).not.toHaveTextContent(/tilt pad/i);
    expect(screen.getByTestId('how-to-play-body-marble-tilt-3d')).toHaveTextContent(/Drag anywhere on the board/i);
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_marble-tilt-3d')).toBe('0');
  });

  it('handles hole fall notice and level clear celebration + next level flow', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    // Spy stepMarblePhysics to emit hole event first, then goal event cleanly
    const engine = await import('../services/games/marbleTilt3DEngine.js');
    let callCount = 0;
    vi.spyOn(engine, 'stepMarblePhysics').mockImplementation((curr) => {
      callCount += 1;
      if (callCount === 1) {
        return {
          state: { ...curr, falls: curr.falls + 1, elapsedSec: 1.5 },
          events: [{ type: 'hole' }],
        };
      }
      if (callCount === 2) {
        return {
          state: { ...curr, collectedStarIds: ['l1-s1'], score: curr.score + 100, elapsedSec: 2.0 },
          events: [{ type: 'star', starId: 'l1-s1', points: 100 }],
        };
      }
      if (callCount === 3) {
        return {
          state: {
            ...curr,
            status: 'cleared',
            score: curr.score + 400,
            clearBonus: 400,
            elapsedSec: 3.0,
          },
          events: [{ type: 'goal', clearBonus: 400 }],
        };
      }
      return { state: curr, events: [] };
    });

    render(<GameMarbleTilt3DPage />);

    // Physics stays paused inline and on Intro overlay until Start Stage is clicked
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('marble-status-notice')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('marble-status-notice')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('marble-start-btn'));

    // Frame 1: hole fall
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('marble-status-notice')).toHaveTextContent(/returned to start/i);

    // Frame 2: star pickup
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('marble-hud-stars')).toHaveTextContent('Stars1/3');

    // Frame 3: goal capture -> clear card, CelebrationBurst, ads, GA4, profile
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('marble-clear-card')).toBeInTheDocument();
    expect(screen.getByTestId('marble-new-best')).toBeInTheDocument();
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'marble_tilt_clear' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'marble-tilt-3d',
        mode: 'level_1',
        won: true,
        isNewBest: true,
      })
    );
    expect(readStudyBreakProfile().bestScores['marble-tilt-3d'].score).toBe(500);

    // Advance to Stage 2 carrying score
    expect(screen.getByTestId('marble-clear-card')).toHaveTextContent('500 pts');
    expect(screen.getByTestId('marble-clear-card')).toHaveTextContent('1/3 stars');
    expect(screen.getByTestId('marble-clear-card')).toHaveTextContent('Personal Best');
    expect(screen.getByTestId('marble-replay-stage-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('marble-clear-next-btn'));
    expect(screen.getByTestId('marble-hud-stage')).toHaveTextContent('Stage2/50');
  });

  it('advances infinitely past Stage 50 into Endless mode (50 -> 51 -> 52)', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const engine = await import('../services/games/marbleTilt3DEngine.js');
    let frame = 0;
    vi.spyOn(engine, 'stepMarblePhysics').mockImplementation((curr) => {
      frame += 1;
      if (frame === 1 || frame === 2) {
        return {
          state: { ...curr, status: 'cleared', score: curr.score + 300, clearBonus: 300, elapsedSec: 4 },
          events: [{ type: 'goal', clearBonus: 300 }],
        };
      }
      return { state: curr, events: [] };
    });

    render(<GameMarbleTilt3DPage initialLevelIndex={49} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('marble-start-btn'));
    expect(screen.getByTestId('marble-hud-stage')).toHaveTextContent('Stage50/50');

    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('marble-clear-next-btn')).toHaveTextContent(/Next stage/i);
    fireEvent.click(screen.getByTestId('marble-clear-next-btn'));

    expect(screen.getByTestId('marble-hud-stage')).toHaveTextContent('Stage51');

    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('marble-clear-card')).toHaveTextContent('600 pts');
    fireEvent.click(screen.getByTestId('marble-clear-next-btn'));
    expect(screen.getByTestId('marble-hud-stage')).toHaveTextContent('Stage52');
  });

  it('builds tiered share moments and opens share-score-sheet from the stage-cleared overlay', async () => {
    expect(
      buildMarbleTiltShareMoment({
        level: { id: 3 },
        simSnapshot: { collectedStarIds: ['s1', 's2', 's3'], elapsedSec: 12.4, falls: 0 },
        totalStars: 3,
      })
    ).toEqual({
      headline: 'Flawless stage 3',
      highlight: 'Zero falls and all 3 stars on stage 3 in 12.4s',
      stats: [
        { label: 'Stage', value: '3/50' },
        { label: 'Stars', value: '3/3' },
        { label: 'Time', value: '12.4s' },
      ],
    });
    expect(
      buildMarbleTiltShareMoment({
        level: { id: 4 },
        simSnapshot: { collectedStarIds: ['s1', 's2', 's3'], elapsedSec: 8.5, falls: 1 },
        totalStars: 3,
      })
    ).toMatchObject({
      headline: 'All stars on stage 4',
      highlight: 'Speed-cleared stage 4 in 8.5s (3/3 stars)',
    });
    expect(
      buildMarbleTiltShareMoment({
        level: { id: 52 },
        simSnapshot: { collectedStarIds: ['s1'], elapsedSec: 19.2, falls: 2 },
        totalStars: 3,
      })
    ).toEqual({
      headline: 'Endless stage 52 cleared',
      highlight: 'Cleared endless stage 52 in 19.2s',
      stats: [
        { label: 'Stage', value: '52 (Endless)' },
        { label: 'Stars', value: '1/3' },
        { label: 'Time', value: '19.2s' },
      ],
    });
    expect(
      buildMarbleTiltShareMoment({
        level: { id: 7 },
        simSnapshot: { collectedStarIds: ['s1'], elapsedSec: 15.0, falls: 1 },
        totalStars: 3,
        isNewBest: true,
      })
    ).toMatchObject({
      headline: 'New record on stage 7',
      highlight: 'Cleared stage 7/50 in 15.0s',
    });
    expect(
      buildMarbleTiltShareMoment({
        level: { id: 2 },
        simSnapshot: { collectedStarIds: [], elapsedSec: 14.0, falls: 0 },
        totalStars: 3,
      }).headline
    ).toBe('Stage 2 cleared');

    mock2DCanvasContext();
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const engine = await import('../services/games/marbleTilt3DEngine.js');
    vi.spyOn(engine, 'stepMarblePhysics').mockImplementationOnce((curr) => ({
      state: {
        ...curr,
        status: 'cleared',
        score: curr.score + 420,
        clearBonus: 420,
        elapsedSec: 7.5,
        collectedStarIds: ['s1', 's2', 's3'],
      },
      events: [{ type: 'goal', clearBonus: 420 }],
    }));

    render(<GameMarbleTilt3DPage initialLevelIndex={0} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('marble-start-btn'));

    await act(async () => {
      vi.advanceTimersByTime(20);
    });

    const shareBtn = screen.getByTestId('marble-share-btn');
    expect(shareBtn).toBeInTheDocument();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
  });

  it('supports circular Pause button, Change Stage, 3-2-1-GO countdown, Star Magnet dismiss WITHOUT stranding on Pause overlay, Star Magnet claim, and Pause -> End Game with score > 0', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const engine = await import('../services/games/marbleTilt3DEngine.js');
    const physicsSpy = vi.spyOn(engine, 'stepMarblePhysics');

    render(<GameMarbleTilt3DPage />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('marble-start-btn'));
    expect(screen.getByTestId('marble-pause-btn')).toBeInTheDocument();

    // Pause -> Change Stage returns to Screen 1 GameIntroOverlay
    fireEvent.click(screen.getByTestId('marble-pause-btn'));
    expect(screen.getByTestId('marble-paused-overlay')).toBeInTheDocument();
    expect(
      screen.getByTestId('marble-paused-overlay').querySelector('[data-testid="game-identity-mark-marble-tilt-3d"]')
    ).not.toBeNull();
    fireEvent.click(screen.getByTestId('marble-pause-stage-btn'));
    expect(screen.queryByTestId('marble-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-intro-overlay')).toBeInTheDocument();

    // Re-start Stage 1, pause, and resume through 3 -> 2 -> 1 -> GO! freezing physics
    fireEvent.click(screen.getByTestId('marble-start-btn'));
    fireEvent.click(screen.getByTestId('marble-pause-btn'));
    fireEvent.click(screen.getByTestId('marble-resume-btn'));
    expect(screen.queryByTestId('marble-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('marble-countdown-value')).toHaveTextContent('3');

    physicsSpy.mockClear();
    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('marble-countdown-value')).toHaveTextContent('2');
    expect(physicsSpy).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('marble-countdown-value')).toHaveTextContent('1');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('marble-countdown-value')).toHaveTextContent('GO!');

    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(screen.queryByTestId('marble-countdown-overlay')).not.toBeInTheDocument();

    // Pause again and restart stage from GamePauseOverlay
    fireEvent.click(screen.getByTestId('marble-pause-btn'));
    expect(screen.getByTestId('marble-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('marble-pause-restart-btn'));
    expect(screen.queryByTestId('marble-paused-overlay')).not.toBeInTheDocument();

    // Dismissing Star Magnet ad MUST NOT strand user on GamePauseOverlay — instead launches 3-2-1-GO countdown!
    expect(screen.getByTestId('marble-star-magnet-btn')).toHaveTextContent('Star Magnet');
    await act(async () => {
      fireEvent.click(screen.getByTestId('marble-star-magnet-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    expect(screen.queryByTestId('marble-paused-overlay')).not.toBeInTheDocument();

    // Physics is paused while modal is open
    physicsSpy.mockClear();
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(physicsSpy).not.toHaveBeenCalled();

    // Dismiss the ad modal -> transitions directly into 3-2-1-GO countdown (NOT stranded on GamePauseOverlay!)
    const dismissBtn =
      screen.queryByTestId('rewarded-video-dismiss-btn') ||
      screen.queryByTestId('rewarded-video-close-btn') ||
      screen.getByRole('button', { name: /close|skip|not now|cancel|dismiss/i });
    await act(async () => {
      fireEvent.click(dismissBtn);
    });
    expect(screen.queryByTestId('marble-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('marble-hud-stars')).toHaveTextContent('Stars0/3');

    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });
    expect(screen.queryByTestId('marble-countdown-overlay')).not.toBeInTheDocument();

    // Opt-in Star Magnet completed -> collects all stage stars (300 pts) and resumes via 3-2-1-GO countdown
    await act(async () => {
      fireEvent.click(screen.getByTestId('marble-star-magnet-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });
    expect(screen.getByTestId('marble-hud-stars')).toHaveTextContent('Stars3/3');
    expect(screen.queryByTestId('marble-star-magnet-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-countdown-overlay')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });

    // Pause -> End Game with score > 0 (300 pts, 3/3 stars) -> renders Session Complete PostGameResultCard and records once
    fireEvent.click(screen.getByTestId('marble-pause-btn'));
    fireEvent.click(screen.getByTestId('marble-pause-end-btn'));
    const summaryCard = screen.getByTestId('marble-clear-card');
    expect(summaryCard).toHaveTextContent('Session Complete');
    expect(summaryCard).toHaveTextContent('300');
    expect(screen.queryByTestId('marble-clear-next-btn')).not.toBeInTheDocument();
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'marble-tilt-3d',
        score: 300,
        won: false,
      })
    );
  });

  it('wires 20 game-feel mechanics: bankable pot, brake shield vs turbo surge, hidden jump-pad shortcut, and perks', () => {
    const level2 = getMarbleLevel(1);
    const star = level2.stars[0];
    let s = { ...createMarbleState(1), x: star.x, z: star.z };
    const picked = stepMarblePhysics(s, { tiltX: 0, tiltZ: 0, dt: 0.016 });
    expect(picked.state.collectedStarIds).toContain(star.id);
    expect(picked.state.pot.unbanked).toBeGreaterThan(0);
    expect(picked.state.energy.current).toBeGreaterThan(0);

    // Bank pot manually
    const preScore = picked.state.score;
    const unbanked = picked.state.pot.unbanked;
    const banked = bankMarblePot(picked.state);
    expect(banked.pot.unbanked).toBe(0);
    expect(banked.score).toBe(preScore + unbanked);

    // Brake shield deflects hole fall
    const shielded = spendMarbleEnergy({ ...banked, energy: { ...banked.energy, current: 100 } }, 'survive');
    expect(shielded.spent).toBe(true);
    expect(shielded.state.brakeShieldActive).toBe(true);
    const hole = level2.holes[0];
    const saved = stepMarblePhysics({ ...shielded.state, x: hole.x, z: hole.z }, { tiltX: 0, tiltZ: 0, dt: 0.016 });
    expect(saved.state.falls).toBe(0);
    expect(saved.state.brakeShieldActive).toBe(false);
    expect(saved.events.some((e) => e.type === 'shield_save')).toBe(true);

    // Hidden jump-pad shortcut boost + turbo surge + synergistic perks
    const boosted = triggerMarbleShortcutBoost(saved.state);
    expect(boosted.shortcutUsed).toBe(true);
    expect(boosted.score).toBeGreaterThan(saved.state.score);
    const surged = spendMarbleEnergy({ ...boosted, energy: { ...boosted.energy, current: 100 } }, 'overdrive');
    expect(surged.state.powerSpike.active).toBe(true);
    const withPerks = applyMarblePerk(
      applyMarblePerk(surged.state, { id: 'p1', name: 'Flame', tags: ['flame'] }),
      { id: 'p2', name: 'Oil', tags: ['oil'] }
    );
    expect(withPerks.synergy.multiplier).toBeGreaterThan(1);
  });
});
