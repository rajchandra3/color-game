import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOARD_HALF_SIZE,
  HOLE_RADIUS,
  MARBLE_LEVELS,
  MARBLE_RADIUS,
  createMarbleState,
  getMarbleLevel,
  stepMarblePhysics,
} from '../services/games/marbleTilt3DEngine.js';
import {
  MarbleTilt3DScene,
  clampTiltAngle,
  computeMarbleCameraFraming,
  computeShadowMapSize,
  getBoardThemePalette,
} from '../scene/MarbleTilt3DScene.js';
import { GameMarbleTilt3DPage } from '../pages/GameMarbleTilt3DPage.jsx';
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
  trackUsageAction,
} from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { readStudyBreakProfile } from '../services/studyBreakProfile.js';

function isWalkable(level, x, z) {
  const limit = (level.halfSize || BOARD_HALF_SIZE) - MARBLE_RADIUS;
  if (x < -limit || x > limit || z < -limit || z > limit) return false;
  for (const w of level.walls) {
    const minX = w.x - w.w / 2 - MARBLE_RADIUS * 0.85;
    const maxX = w.x + w.w / 2 + MARBLE_RADIUS * 0.85;
    const minZ = w.z - w.h / 2 - MARBLE_RADIUS * 0.85;
    const maxZ = w.z + w.h / 2 + MARBLE_RADIUS * 0.85;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return false;
  }
  for (const h of level.holes) {
    if (Math.hypot(x - h.x, z - h.z) <= (h.r || HOLE_RADIUS) + 0.05) return false;
  }
  return true;
}

function hasPathToGoal(level) {
  const step = 0.25;
  const toKey = (ix, iz) => `${ix}:${iz}`;
  const toIdx = (val) => Math.round(val / step);
  const startIx = toIdx(level.start.x);
  const startIz = toIdx(level.start.z);
  const goalIx = toIdx(level.goal.x);
  const goalIz = toIdx(level.goal.z);

  const queue = [[startIx, startIz]];
  const visited = new Set([toKey(startIx, startIz)]);

  while (queue.length > 0) {
    const [cx, cz] = queue.shift();
    if (Math.hypot((cx - goalIx) * step, (cz - goalIz) * step) <= 0.5) {
      return true;
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const nz = cz + dz;
      const key = toKey(nx, nz);
      if (visited.has(key)) continue;
      if (isWalkable(level, nx * step, nz * step)) {
        visited.add(key);
        queue.push([nx, nz]);
      }
    }
  }
  return false;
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
  it('defines 6 handcrafted solvable levels with valid geometry and clear paths', () => {
    expect(MARBLE_LEVELS).toHaveLength(6);
    expect(getMarbleLevel(-5).id).toBe(1);
    expect(getMarbleLevel(99).id).toBe(6);

    for (const level of MARBLE_LEVELS) {
      expect(level.stars).toHaveLength(3);
      expect(isWalkable(level, level.start.x, level.start.z)).toBe(true);
      expect(isWalkable(level, level.goal.x, level.goal.z)).toBe(true);
      expect(hasPathToGoal(level)).toBe(true);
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

  it('renders 2D fallback canvas, level selector, tilt controls, and HowToPlayCard', () => {
    const ctx = mock2DCanvasContext();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameMarbleTilt3DPage />);

    expect(screen.getByTestId('marble-2d-canvas')).toBeInTheDocument();
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(screen.getByTestId('marble-level-hud')).toHaveTextContent('1 / 6');
    expect(screen.getByTestId('marble-stars-hud')).toHaveTextContent('0 / 3');
    expect(screen.getByTestId('marble-score-hud')).toHaveTextContent('0');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'marble-tilt-3d',
      mode: 'level_1',
      restart: false,
    });

    // Switch to level 3 (which has holes + walls + stars) and back via button
    fireEvent.click(screen.getByTestId('marble-level-btn-3'));
    expect(screen.getByTestId('marble-level-hud')).toHaveTextContent('3 / 6');

    // Inline mode locks gameplay: tapping/keys outside fullscreen do not start or enter fullscreen
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(screen.getByTestId('marble-3d-stage')).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');
    fireEvent.pointerDown(screen.getByTestId('marble-tilt-right'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');

    // Start Full Screen unlocks directional pad, keyboard controls & arena HUD
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Board');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Stars');
    expect(screen.getByTestId('arena-music-btn')).toBeInTheDocument();
    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('arena-native-fs-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marble-restart-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('marble-arena-restart-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('marble-arena-restart-btn'));
    expect(screen.getByTestId('marble-level-hud')).toHaveTextContent('3 / 6');
    fireEvent.click(screen.getByTestId('arena-music-btn'));

    // Interactive tilt, keyboard & drag while active in fullscreen
    for (const id of ['marble-tilt-up', 'marble-tilt-down', 'marble-tilt-left', 'marble-tilt-right']) {
      const btn = screen.getByTestId(id);
      fireEvent.pointerDown(btn);
      fireEvent.click(btn);
      fireEvent.pointerUp(btn);
    }
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd']) {
      fireEvent.keyDown(window, { key });
      fireEvent.keyUp(window, { key });
    }
    fireEvent(window, new Event('blur'));
    fireEvent.keyDown(window, { key: 'r' });
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'marble-tilt-3d',
      mode: 'level_3',
      restart: true,
    });

    // Pointer drag on stage
    const stage = screen.getByTestId('marble-3d-stage');
    fireEvent.pointerDown(stage, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { clientX: 160, clientY: 140 });
    fireEvent.pointerUp(stage);

    // Exit via Escape -> pauses inline & shows Resume/End, Resume re-enters, End resets to inline gate
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(document.documentElement.style.overflow).toBe('');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    fireEvent.click(screen.getByTestId('arena-end-game-btn'));
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('marble-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    fireEvent.click(screen.getByTestId('marble-restart-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');

    // HowToPlayCard toggle & persistence
    const htpToggle = screen.getByTestId('how-to-play-toggle-marble-tilt-3d');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/moss goal pocket/i)).toBeInTheDocument();
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_marble-tilt-3d')).toBe('0');

    // Cross-game link tracking
    const stackLink = screen.getByTestId('cross-game-bar').querySelector('a[href="/games/stack-tower-3d/"]');
    expect(stackLink).toBeInTheDocument();
    fireEvent.click(stackLink);
    expect(trackUsageAction).toHaveBeenCalledWith('cross_game_clicked', {
      from_game: 'marble_tilt_3d',
      to_game: 'stack-tower-3d',
    });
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

    // Physics stays paused inline until entering full screen
    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.queryByTestId('marble-status-notice')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Frame 1: hole fall
    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('marble-status-notice')).toHaveTextContent(/returned to start/i);

    // Frame 2: star pickup
    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('marble-stars-hud')).toHaveTextContent('1 / 3');

    // Frame 3: goal capture -> clear card, CelebrationBurst, ads, GA4, profile
    await act(async () => {
      vi.advanceTimersByTime(20);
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

    // Advance to Level 2 carrying score
    fireEvent.click(screen.getByTestId('marble-next-level-btn'));
    expect(screen.getByTestId('marble-level-hud')).toHaveTextContent('2 / 6');
    expect(screen.getByTestId('marble-score-hud')).toHaveTextContent('500');
  });

  it('wraps from Board 6 clear back to Board 1', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const engine = await import('../services/games/marbleTilt3DEngine.js');
    vi.spyOn(engine, 'stepMarblePhysics').mockImplementationOnce((curr) => ({
      state: { ...curr, status: 'cleared', score: 300, clearBonus: 300, elapsedSec: 4 },
      events: [{ type: 'goal', clearBonus: 300 }],
    }));

    render(<GameMarbleTilt3DPage initialLevelIndex={5} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('marble-next-level-btn')).toHaveTextContent(/Play from board 1/i);
    fireEvent.click(screen.getByTestId('marble-next-level-btn'));
    expect(screen.getByTestId('marble-level-hud')).toHaveTextContent('1 / 6');
  });
});
