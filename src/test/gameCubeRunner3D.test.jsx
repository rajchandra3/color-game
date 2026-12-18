import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DESPAWN_Z,
  JUMP_AIR_TIME_SEC,
  LANE_WIDTH,
  LOW_HURDLE_HEIGHT,
  PILLAR_HEIGHT,
  RUNNER_MODES,
  computeDifficultyLevel,
  computeSpeedMultiplier,
  computeWaveSpacing,
  createRunnerState,
  generateObstacleWave,
  getRunnerMode,
  stepRunnerSimulation,
  switchRunnerLane,
  triggerRunnerJump,
} from '../services/games/cubeRunner3DEngine.js';
import * as cubeScene from '../scene/CubeRunner3DScene.js';
import {
  computeCameraTilt,
  computePortraitCameraSpec,
  getRunnerThemeSpec,
  isWebGLAvailable,
} from '../scene/CubeRunner3DScene.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import {
  GameCubeRunner3DPage,
  buildCubeRunnerShareMoment,
  projectRunner2D,
} from '../pages/GameCubeRunner3DPage.jsx';

describe('cubeRunner3DEngine', () => {
  it('defines Zen and Sprint modes and initializes state cleanly', () => {
    expect(RUNNER_MODES.zen.scoreMultiplier).toBe(1);
    expect(RUNNER_MODES.sprint.scoreMultiplier).toBe(1.5);
    expect(getRunnerMode('unknown').key).toBe('zen');
    expect(getRunnerMode('sprint').key).toBe('sprint');

    const zen = createRunnerState('zen', () => 0.2);
    expect(zen.mode).toBe('zen');
    expect(zen.status).toBe('ready');
    expect(zen.lane).toBe(0);
    expect(zen.isGrounded).toBe(true);
    expect(zen.obstacles.length).toBeGreaterThanOrEqual(0);
  });

  it('fair wave generator strictly guarantees >= 1 passable lane, +-1 lane reachability, gradual density, and 10th-wave breather ribbons', () => {
    const rolls = [0.0, 0.15, 0.35, 0.5, 0.72, 0.88, 0.99];
    let prevSafeLane = 0;
    let earlyObstacles = 0;
    let lateObstacles = 0;
    for (let waveIdx = 0; waveIdx < 40; waveIdx += 1) {
      let ptr = waveIdx;
      const rng = () => rolls[ptr++ % rolls.length];
      const diff = waveIdx < 10 ? 0.05 : 0.9;
      const wave = generateObstacleWave(waveIdx, -74, rng, prevSafeLane, diff);
      expect(wave.passableCount).toBeGreaterThanOrEqual(1);
      expect(Math.abs(wave.safeLane - prevSafeLane)).toBeLessThanOrEqual(1);
      const pillarLanes = wave.obstacles.filter((o) => o.kind === 'pillar').map((o) => o.lane);
      expect(pillarLanes.length).toBeLessThan(3);
      if (waveIdx > 0 && waveIdx % 10 === 0) {
        expect(wave.isBreather).toBe(true);
        expect(wave.collectibles.length).toBe(3);
      } else if (waveIdx < 10) {
        earlyObstacles += wave.obstacles.length;
      } else if (waveIdx < 20) {
        lateObstacles += wave.obstacles.length;
      }
      prevSafeLane = wave.safeLane;
    }
    expect(lateObstacles).toBeGreaterThanOrEqual(earlyObstacles);
  });

  it('ramps difficulty smoothly, scales jump-aware spacing, and continues multiplier past 2.5x on long runs', () => {
    for (const mode of ['zen', 'sprint']) {
      const cfg = RUNNER_MODES[mode];
      expect(computeDifficultyLevel(0, mode)).toBe(0);
      expect(computeDifficultyLevel(600, mode)).toBeGreaterThan(0.2);
      expect(computeDifficultyLevel(600, mode)).toBeLessThan(0.6);
      expect(computeDifficultyLevel(5000, mode)).toBe(1);

      expect(computeSpeedMultiplier(cfg.baseSpeed, mode, 0)).toBe(1);
      expect(computeSpeedMultiplier(cfg.baseSpeed - 5, mode, 0)).toBe(1);
      expect(computeSpeedMultiplier(cfg.maxSpeed, mode, 0)).toBe(2.5);
      // Long survival past difficultyDistance climbs beyond 2.5x without getting stuck
      expect(computeSpeedMultiplier(cfg.maxSpeed, mode, 4000)).toBeGreaterThan(2.8);
      expect(computeSpeedMultiplier(cfg.maxSpeed, mode, 30000)).toBe(6);

      const midSpeed = (cfg.baseSpeed + cfg.maxSpeed) / 2;
      const midMult = computeSpeedMultiplier(midSpeed, mode, 0);
      expect(midMult).toBeGreaterThan(1.5);
      expect(midMult).toBeLessThan(2.0);

      for (let speed = cfg.baseSpeed; speed <= cfg.maxSpeed; speed += 2) {
        const jumpAirDist = speed * JUMP_AIR_TIME_SEC;
        const diff = (speed - cfg.baseSpeed) / (cfg.maxSpeed - cfg.baseSpeed);
        const jumpGap = computeWaveSpacing(speed, mode, { requiresJump: true, difficulty: diff });
        const weaveGap = computeWaveSpacing(speed, mode, { requiresJump: false, difficulty: diff });
        const breatherGap = computeWaveSpacing(speed, mode, { isBreather: true, requiresJump: false, difficulty: diff });
        // Jump waves ALWAYS leave >= 5.5m and >= 0.20s of clean landing runway beyond full jump arc
        expect(jumpGap - jumpAirDist).toBeGreaterThanOrEqual(5.5);
        expect((jumpGap - jumpAirDist) / speed).toBeGreaterThanOrEqual(0.195);
        // Pure weave waves stay snappier than jump waves across the progression curve
        expect(weaveGap).toBeLessThan(jumpGap);
        expect(breatherGap).toBeGreaterThan(weaveGap + 2.5);
      }
    }

    // High-speed long-survival simulation awards higher distance & prism points past 2.5x (zero near-miss)
    const baseRun = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: 'playing',
        obstacles: [],
        collectibles: [{ id: 'p-base', lane: 0, y: 0.72, z: -0.2, collected: false }],
        nextWaveIn: 50,
      },
      0.05
    );
    const maxRun = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: 'playing',
        distance: 4000,
        distanceScore: 4000,
        speed: RUNNER_MODES.zen.maxSpeed,
        speedMultiplier: 2.9,
        obstacles: [],
        collectibles: [{ id: 'p-max', lane: 0, y: 0.72, z: -1.4, collected: false }],
        nextWaveIn: 50,
      },
      0.05
    );
    expect(maxRun.state.speedMultiplier).toBeGreaterThan(2.5);
    expect(maxRun.state.bonusScore).toBeGreaterThan(baseRun.state.bonusScore * 2.5);
    expect(maxRun.state.distanceScore - 4000).toBeGreaterThan(baseRun.state.distanceScore * 4);
    expect(maxRun.events.some((e) => e.type === 'near_miss')).toBe(false);
  });

  it('switchRunnerLane and triggerRunnerJump validate bounds and state', () => {
    let state = createRunnerState('zen');
    state = switchRunnerLane(state, -1);
    expect(state.lane).toBe(-1);
    // Clamped at -1
    expect(switchRunnerLane(state, -1).lane).toBe(-1);
    // Invalid delta ignored
    expect(switchRunnerLane(state, 0)).toBe(state);
    // Cannot jump while ready
    expect(triggerRunnerJump(state).isGrounded).toBe(true);

    // Playing state allows lane switch and jump
    state = { ...state, status: 'playing' };
    state = switchRunnerLane(state, 1);
    expect(state.lane).toBe(0);
    state = switchRunnerLane(state, 1);
    expect(state.lane).toBe(1);
    expect(switchRunnerLane(state, 1).lane).toBe(1);

    const jumped = triggerRunnerJump(state);
    expect(jumped.isGrounded).toBe(false);
    expect(jumped.vy).toBeGreaterThan(0);
    // Double jump blocked while airborne
    expect(triggerRunnerJump(jumped)).toBe(jumped);

    // Paused / gameover ignore lane switch
    expect(switchRunnerLane({ ...state, status: 'paused' }, -1).lane).toBe(1);
    expect(switchRunnerLane({ ...state, status: 'gameover' }, -1).lane).toBe(1);
  });

  it('steps physics, clears hurdles by jumping, collects prisms without near-miss bonus, and detects collisions', () => {
    const readyState = createRunnerState('zen');
    expect(stepRunnerSimulation(readyState, 0.016).state).toBe(readyState);
    expect(stepRunnerSimulation({ ...readyState, status: 'playing' }, 0).state.distance).toBe(0);

    // Jump arc clears low hurdle + collects overhead prism (no near-miss points or events)
    let airState = {
      ...createRunnerState('sprint'),
      status: 'playing',
      lane: 1,
      playerX: 0,
      obstacles: [{ id: 'h-1', lane: 1, kind: 'hurdle', height: LOW_HURDLE_HEIGHT, z: -3.5 }],
      collectibles: [{ id: 'p-1', lane: 1, y: 1.55, z: -3.5, collected: false }],
    };
    airState = triggerRunnerJump(airState);

    let collectedPrism = false;
    let sawNearMiss = false;
    for (let i = 0; i < 45; i += 1) {
      const res = stepRunnerSimulation(airState, 0.02, () => 0.1);
      airState = res.state;
      if (res.events.some((e) => e.type === 'prism')) collectedPrism = true;
      if (res.events.some((e) => e.type === 'near_miss')) sawNearMiss = true;
    }
    expect(airState.status).toBe('playing');
    expect(airState.isGrounded).toBe(true);
    expect(airState.playerY).toBe(0);
    expect(Math.abs(airState.playerX - LANE_WIDTH)).toBeLessThan(0.1);
    expect(collectedPrism).toBe(true);
    expect(sawNearMiss).toBe(false);
    expect(airState.prisms).toBe(1);
    // Bonus score comes strictly from prisms (25 * 1.5 = 38 rounded), zero near-miss points
    expect(airState.bonusScore).toBe(38);

    // Grounded collision with pillar triggers gameover
    const pillarHit = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: 'playing',
        obstacles: [{ id: 'pil-1', lane: 0, kind: 'pillar', height: PILLAR_HEIGHT, z: -0.2, scored: false }],
        collectibles: [],
      },
      0.016
    );
    expect(pillarHit.state.status).toBe('gameover');
    expect(pillarHit.state.reason).toBe('pillar');

    // Grounded collision with low hurdle triggers gameover
    const hurdleHit = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: 'playing',
        obstacles: [{ id: 'h-2', lane: 0, kind: 'hurdle', height: LOW_HURDLE_HEIGHT, z: -0.2, scored: false }],
        collectibles: [],
      },
      0.016
    );
    expect(hurdleHit.state.status).toBe('gameover');
    expect(hurdleHit.state.reason).toBe('hurdle');

    // Wave spawn & despawn past DESPAWN_Z
    const waveSpawn = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: 'playing',
        nextWaveIn: 0.05,
        obstacles: [{ id: 'old', lane: -1, kind: 'pillar', height: PILLAR_HEIGHT, z: DESPAWN_Z + 1, scored: true }],
        collectibles: [{ id: 'old-p', lane: -1, y: 0.7, z: DESPAWN_Z + 1, collected: false }],
      },
      0.02,
      () => 0.1
    );
    expect(waveSpawn.state.waveCounter).toBe(2);
    expect(waveSpawn.state.obstacles.some((o) => o.id === 'old')).toBe(false);
    expect(waveSpawn.state.collectibles.some((c) => c.id === 'old-p')).toBe(false);
  });
});

describe('CubeRunner3DScene helpers', () => {
  it('provides Sunlit Desk and brighter Midnight Study fog/palette specs and camera banking', () => {
    const light = getRunnerThemeSpec(false);
    const dark = getRunnerThemeSpec(true);
    expect(light.fogHex).toBe(0xf3efe6);
    expect(dark.fogHex).toBe(0x1e211e);
    expect(dark.ambientIntensity).toBeGreaterThan(light.ambientIntensity);
    expect(dark.hemiIntensity).toBeGreaterThan(0.4);
    expect(dark.keyIntensity).toBeGreaterThan(1.3);
    expect(dark.obstacleEmissiveIntensity).toBeGreaterThan(0.1);
    expect(dark.prismEmissiveIntensity).toBeGreaterThan(0.2);
    expect(dark.fogFar).toBeGreaterThanOrEqual(86);

    const tilt = computeCameraTilt(1.0, 1);
    expect(tilt.cameraX).toBeCloseTo(0.42, 2);
    expect(tilt.rollZ).toBeLessThan(0);
    expect(isWebGLAvailable()).toBe(false);

    const desktopCam = computePortraitCameraSpec(1.6);
    expect(desktopCam).toEqual({
      fov: 48,
      cameraY: 4.4,
      cameraZ: 7.2,
      lookAtY: 0.9,
      lookAtZ: -12,
    });
    const portraitCam = computePortraitCameraSpec(0.52);
    expect(portraitCam.fov).toBeGreaterThan(58);
    expect(portraitCam.cameraY).toBeGreaterThan(4.8);
    expect(portraitCam.cameraZ).toBeGreaterThan(8.2);
    expect(portraitCam.lookAtY).toBeLessThan(0.6);
    expect(computePortraitCameraSpec(0)).toEqual(desktopCam);
  });
});

describe('GameCubeRunner3DPage interactive flows', () => {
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
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders 2D perspective fallback, supports controls, prism pickup, Game Over, and HowToPlayCard', async () => {
    vi.useFakeTimers();
    const eatSpy = vi.spyOn(sound, 'playEatFruitSound').mockReturnValue(true);
    const lossSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const startSpy = vi.spyOn(analytics, 'trackGameStarted');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    const proj = projectRunner2D(0, 0, -10);
    expect(proj.scale).toBeGreaterThan(0);

    const readyState = {
      ...createRunnerState('zen'),
      obstacles: [
        { id: 'h-mid', lane: -1, kind: 'hurdle', height: LOW_HURDLE_HEIGHT, z: -15, scored: false },
        { id: 'pil-hit', lane: 0, kind: 'pillar', height: PILLAR_HEIGHT, z: -1.8, scored: false },
      ],
      collectibles: [
        { id: 'p-0', lane: 0, y: 0.72, z: -0.6, collected: false },
      ],
      nextWaveIn: 50,
    };

    await act(async () => {
      render(<GameCubeRunner3DPage initialMode="zen" initialState={readyState} />);
    });

    expect(screen.queryByTestId('cube-pause-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByText('Switch game:')).not.toBeInTheDocument();
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-renderer', 'canvas2d');
    expect(screen.getByTestId('cube-runner-2d-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('cube-ready-overlay')).toBeInTheDocument();

    // Play on inline gate auto-enters fullscreen arena with scroll-locked stage
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(startSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'cube-runner-3d', mode: 'zen' }));
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('cube-runner-stage')).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');

    // v5.23.0 Bottom Pause pill + zero nav buttons + Music Mood assertions in fullscreen
    const fsHeader = screen.getByTestId('arena-fullscreen-header');
    expect(fsHeader).toHaveTextContent('Dist');
    expect(fsHeader).toHaveTextContent('Score');
    expect(fsHeader).not.toHaveTextContent('Distance');
    expect(fsHeader).not.toHaveTextContent('Speed');
    expect(screen.queryByTestId('arena-native-fs-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-arena-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-controls-pause-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-arena-pause-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-btn-left')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-btn-jump')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-btn-right')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-near-miss-callout')).not.toBeInTheDocument();
    const arenaControls = screen.getByTestId('arena-controls');
    const bottomPauseBtn = screen.getByTestId('cube-bottom-pause-btn');
    expect(arenaControls).toContainElement(bottomPauseBtn);
    expect(bottomPauseBtn).toHaveClass('min-h-[44px]', 'pointer-events-auto');
    expect(bottomPauseBtn).toHaveTextContent('Pause');
    const musicBtn = screen.getByTestId('arena-music-btn');
    const initialPressed = musicBtn.getAttribute('aria-pressed');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', initialPressed === 'true' ? 'false' : 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', initialPressed);

    // Exit fullscreen auto-pauses inline and Resume Full Screen re-enters + unpauses
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'paused');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'playing');

    // Step frames to collect prism at z=-0.6 and hit pillar at z=-1.8
    for (let i = 0; i < 12; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(20);
      });
    }
    expect(eatSpy).toHaveBeenCalled();
    expect(screen.getByTestId('cube-gameover-overlay')).toHaveTextContent('Hit a pillar');
    expect(lossSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'cube_runner_3d_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'cube-runner-3d' }));
    expect(completeSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'cube-runner-3d' }));

    // Play Again starts fresh run
    fireEvent.click(screen.getByTestId('cube-play-again-btn'));
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'playing');

    // Keyboard controls: Left, Right, Jump, Pause/Resume, Restart
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '-1');
    fireEvent.keyDown(window, { key: 'd' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '0');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '1');
    fireEvent.keyDown(window, { key: 'a' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '0');
    fireEvent.keyDown(window, { key: 'w' });

    // Swipe left/right/up should NEVER emit near_miss callout
    expect(screen.queryByTestId('cube-near-miss-callout')).not.toBeInTheDocument();

    // Touch swipe steering + jump
    const stage = screen.getByTestId('cube-runner-stage');
    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 120, clientY: 120 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 60, clientY: 120 }] });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '-1');
    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 120, clientY: 120 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 120, clientY: 60 }] });

    // Pause and Resume
    fireEvent.keyDown(window, { key: 'p' });
    expect(screen.getByTestId('cube-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cube-resume-btn'));
    expect(screen.queryByTestId('cube-paused-overlay')).not.toBeInTheDocument();

    // Switch mode to Sprint 1.5x
    fireEvent.click(screen.getByTestId('cube-mode-sprint'));
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-mode', 'sprint');
    expect(screen.getByTestId('cube-ready-overlay')).toBeInTheDocument();

    // Start from ready by pressing Jump
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'playing');

    // Restart shortcut R
    fireEvent.keyDown(window, { key: 'r' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'playing');

    // HowToPlayCard renders goal, controls, tips and toggles aria-expanded cleanly
    const htpToggle = screen.getByTestId('how-to-play-toggle-cube-runner-3d');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('how-to-play-body-cube-runner-3d')).toHaveTextContent('three sunlit lanes');
    expect(screen.getByTestId('how-to-play-body-cube-runner-3d')).toHaveTextContent('ArrowLeft / ArrowRight');
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('how-to-play-body-cube-runner-3d')).not.toBeInTheDocument();
  });

  it('triggers combo CelebrationBurst at 5th prism, Pause/Restart buttons, and dark theme fallback', async () => {
    vi.useFakeTimers();
    document.documentElement.dataset.theme = 'dark';
    const comboState = {
      ...createRunnerState('sprint'),
      status: 'playing',
      prisms: 4,
      score: 140,
      obstacles: [
        { id: 'h-dark', lane: 1, kind: 'hurdle', height: LOW_HURDLE_HEIGHT, z: -2.6, scored: false },
      ],
      collectibles: [
        { id: 'p-5th', lane: 0, y: 0.72, z: -0.4, collected: false },
      ],
      nextWaveIn: 50,
    };

    await act(async () => {
      render(<GameCubeRunner3DPage initialMode="sprint" initialState={comboState} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // HUD stays clean: Score pill shows plain Score without multiplier or Speed clutter
    const sprintHeader = screen.getByTestId('arena-fullscreen-header');
    expect(sprintHeader).toHaveTextContent('Score');
    expect(sprintHeader).not.toHaveTextContent('Score 1.5×');
    expect(sprintHeader).not.toHaveTextContent('Speed');

    // Advance frames so 5th prism is collected -> combo CelebrationBurst
    for (let i = 0; i < 6; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(20);
      });
    }
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-prisms', '5');
    expect(screen.getByTestId('celebration-burst')).toHaveAttribute('data-variant', 'combo');

    // In-arena bottom Pause/Resume button & R shortcut restart
    const bottomPause = screen.getByTestId('cube-bottom-pause-btn');
    expect(bottomPause).toHaveTextContent('Pause');
    fireEvent.click(bottomPause);
    expect(screen.getByTestId('cube-paused-overlay')).toBeInTheDocument();
    expect(bottomPause).toHaveTextContent('Resume');
    fireEvent.click(bottomPause);
    expect(screen.queryByTestId('cube-paused-overlay')).not.toBeInTheDocument();
    expect(bottomPause).toHaveTextContent('Pause');

    // Ignore keydown on input element
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    document.body.removeChild(input);

    // R key restarts and resets prisms to 0
    fireEvent.keyDown(window, { key: 'r' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-prisms', '0');
    delete document.documentElement.dataset.theme;
  });

  it('starts from ready on ArrowLeft/Start button, handles hurdle collision, and falls back if WebGL throws', async () => {
    vi.spyOn(cubeScene, 'isWebGLAvailable').mockReturnValue(true);
    vi.spyOn(cubeScene, 'CubeRunner3DScene').mockImplementation(() => {
      throw new Error('no webgl');
    });

    const hurdleEnded = {
      ...createRunnerState('zen'),
      status: 'gameover',
      reason: 'hurdle',
      score: 120,
    };

    const { unmount } = await act(async () =>
      render(<GameCubeRunner3DPage initialMode="zen" initialState={hurdleEnded} />)
    );
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-renderer', 'canvas2d');
    expect(screen.getByTestId('cube-gameover-overlay')).toHaveTextContent('Clipped a hurdle');
    unmount();

    await act(async () => {
      render(<GameCubeRunner3DPage initialMode="zen" />);
    });
    // Inline mode blocks keyboard play until opening full screen
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'ready');

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '-1');

    // HUD End button exits & resets cleanly
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'ready');
  });

  it('builds tiered share moments and opens share-score-sheet from the game-over overlay', async () => {
    expect(
      buildCubeRunnerShareMoment({ score: 45, distance: 80, prisms: 2, nearMisses: 1, mode: 'zen' })
    ).toEqual({
      headline: 'Run complete',
      highlight: 'Ran 80m in Zen mode — think you can beat 45?',
      stats: [
        { label: 'Distance', value: '80m' },
        { label: 'Prisms', value: 2 },
        { label: 'Mode', value: 'Zen' },
      ],
    });
    expect(
      buildCubeRunnerShareMoment({ score: 150, distance: 120, prisms: 6, nearMisses: 2, mode: 'sprint' })
    ).toMatchObject({
      headline: 'Run complete',
      highlight: 'Grabbed 6 amber prisms across 120m (Sprint)',
    });
    expect(
      buildCubeRunnerShareMoment({ score: 210, distance: 180, prisms: 10, mode: 'zen' })
    ).toMatchObject({
      headline: 'Prism hunter',
      highlight: 'Grabbed 10 amber prisms across 180m (Zen)',
    });
    expect(
      buildCubeRunnerShareMoment({ score: 320, distance: 240, prisms: 4, nearMisses: 1, mode: 'sprint' }).headline
    ).toBe('Long-haul sprint');
    expect(
      buildCubeRunnerShareMoment({ score: 520, distance: 410, prisms: 9, nearMisses: 3, mode: 'sprint' })
    ).toMatchObject({
      headline: 'Velocity mastered',
      highlight: 'Blazed 410m in Sprint mode with 9 prisms',
    });
    expect(
      buildCubeRunnerShareMoment(
        { score: 600, distance: 350, prisms: 12, nearMisses: 4, mode: 'zen' },
        { isNewBest: true }
      ).headline
    ).toBe('New runner record');

    const endedState = {
      ...createRunnerState('sprint'),
      status: 'gameover',
      reason: 'pillar',
      score: 260,
      distance: 215,
      prisms: 7,
      nearMisses: 3,
    };
    await act(async () => {
      render(<GameCubeRunner3DPage initialMode="sprint" initialState={endedState} />);
    });

    const shareBtn = screen.getByTestId('cube-share-btn');
    expect(shareBtn).toBeInTheDocument();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
  });
});
