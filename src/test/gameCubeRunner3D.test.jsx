import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DESPAWN_Z,
  JUMP_AIR_TIME_SEC,
  LANE_WIDTH,
  LOW_HURDLE_HEIGHT,
  PILLAR_HEIGHT,
  PRISM_RUSH_STATES,
  RUNNER_MODES,
  VALID_RUNNER_TRANSITIONS,
  applyRunnerPerk,
  bankRunnerPot,
  canTransitionRunnerStatus,
  computeDifficultyLevel,
  computeSpeedMultiplier,
  computeWaveSpacing,
  createRunnerState,
  generateObstacleWave,
  getRunnerMode,
  normalizeRunnerStatus,
  reviveRunnerState,
  spendRunnerEnergy,
  stepRunnerSimulation,
  switchRunnerLane,
  transitionRunnerStatus,
  triggerRunnerJump,
} from '../services/games/cubeRunner3DEngine.js';
import * as cubeScene from '../scene/CubeRunner3DScene.js';
import {
  PRISM_RUSH_PALETTE,
  computeCameraTilt,
  computePortraitCameraSpec,
  getRunnerThemeSpec,
  isWebGLAvailable,
} from '../scene/CubeRunner3DScene.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import {
  COUNTDOWN_GO_MS,
  COUNTDOWN_NUMBER_MS,
  GameCubeRunner3DPage,
  buildCubeRunnerShareMoment,
  projectRunner2D,
} from '../pages/GameCubeRunner3DPage.jsx';

describe('cubeRunner3DEngine & 5-state lifecycle', () => {
  it('defines deterministic 5-state transitions and normalizes legacy statuses', () => {
    expect(PRISM_RUSH_STATES).toEqual({
      INTRO: 'INTRO',
      PLAYING: 'PLAYING',
      PAUSED: 'PAUSED',
      RESUMING_COUNTDOWN: 'RESUMING_COUNTDOWN',
      GAME_OVER: 'GAME_OVER',
    });

    expect(normalizeRunnerStatus('ready')).toBe('INTRO');
    expect(normalizeRunnerStatus('playing')).toBe('PLAYING');
    expect(normalizeRunnerStatus('paused')).toBe('PAUSED');
    expect(normalizeRunnerStatus('countdown')).toBe('RESUMING_COUNTDOWN');
    expect(normalizeRunnerStatus('gameover')).toBe('GAME_OVER');
    expect(normalizeRunnerStatus('UNKNOWN')).toBe('INTRO');

    expect(VALID_RUNNER_TRANSITIONS.INTRO).toEqual(['PLAYING']);
    expect(canTransitionRunnerStatus('INTRO', 'PLAYING')).toBe(true);
    expect(canTransitionRunnerStatus('INTRO', 'PAUSED')).toBe(false);
    expect(canTransitionRunnerStatus('PLAYING', 'PAUSED')).toBe(true);
    expect(canTransitionRunnerStatus('PLAYING', 'GAME_OVER')).toBe(true);
    expect(canTransitionRunnerStatus('PAUSED', 'RESUMING_COUNTDOWN')).toBe(true);
    expect(canTransitionRunnerStatus('PAUSED', 'PLAYING')).toBe(true);
    expect(canTransitionRunnerStatus('PAUSED', 'GAME_OVER')).toBe(false);
    expect(canTransitionRunnerStatus('RESUMING_COUNTDOWN', 'PLAYING')).toBe(true);
    expect(canTransitionRunnerStatus('RESUMING_COUNTDOWN', 'PAUSED')).toBe(true);
    expect(canTransitionRunnerStatus('GAME_OVER', 'PLAYING')).toBe(true);

    expect(transitionRunnerStatus(null, 'PLAYING')).toBeNull();
    const intro = createRunnerState('zen', () => 0.2);
    expect(intro.status).toBe('INTRO');
    // Same status returns same reference
    expect(transitionRunnerStatus(intro, 'INTRO')).toBe(intro);
    // Legacy status normalizes cleanly on same-state transition
    expect(transitionRunnerStatus({ ...intro, status: 'ready' }, 'INTRO').status).toBe('INTRO');
    // Invalid transition is rejected cleanly
    expect(transitionRunnerStatus(intro, 'GAME_OVER')).toBe(intro);
    // Valid chain: INTRO -> PLAYING -> PAUSED -> RESUMING_COUNTDOWN -> PLAYING -> GAME_OVER
    const playing = transitionRunnerStatus(intro, 'PLAYING');
    expect(playing.status).toBe('PLAYING');
    const paused = transitionRunnerStatus(playing, 'PAUSED');
    expect(paused.status).toBe('PAUSED');
    const counting = transitionRunnerStatus(paused, 'RESUMING_COUNTDOWN');
    expect(counting.status).toBe('RESUMING_COUNTDOWN');
    const resumed = transitionRunnerStatus(counting, 'PLAYING');
    expect(resumed.status).toBe('PLAYING');
    const over = transitionRunnerStatus(resumed, 'GAME_OVER');
    expect(over.status).toBe('GAME_OVER');
  });

  it('defines runner modes and initializes INTRO state cleanly', () => {
    expect(RUNNER_MODES.zen.scoreMultiplier).toBe(1);
    expect(RUNNER_MODES.sprint.scoreMultiplier).toBe(1.5);
    expect(getRunnerMode('unknown').key).toBe('zen');
    expect(getRunnerMode('sprint').key).toBe('sprint');

    const zen = createRunnerState('zen', () => 0.2);
    expect(zen.mode).toBe('zen');
    expect(zen.status).toBe(PRISM_RUSH_STATES.INTRO);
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
        const breatherGap = computeWaveSpacing(speed, mode, {
          isBreather: true,
          requiresJump: false,
          difficulty: diff,
        });
        expect(jumpGap - jumpAirDist).toBeGreaterThanOrEqual(5.5);
        expect((jumpGap - jumpAirDist) / speed).toBeGreaterThanOrEqual(0.195);
        expect(weaveGap).toBeLessThan(jumpGap);
        expect(breatherGap).toBeGreaterThan(weaveGap + 2.5);
      }
    }

    const baseRun = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: PRISM_RUSH_STATES.PLAYING,
        obstacles: [],
        collectibles: [{ id: 'p-base', lane: 0, y: 0.72, z: -0.2, collected: false }],
        nextWaveIn: 50,
      },
      0.05
    );
    const maxRun = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: PRISM_RUSH_STATES.PLAYING,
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
  });

  it('switchRunnerLane and triggerRunnerJump only execute during PLAYING and block INTRO, PAUSED, RESUMING_COUNTDOWN, and GAME_OVER', () => {
    expect(switchRunnerLane(null, 1)).toBeNull();
    expect(triggerRunnerJump(null)).toBeNull();

    const introState = createRunnerState('zen');
    // Blocked while in INTRO
    expect(switchRunnerLane(introState, -1)).toBe(introState);
    expect(triggerRunnerJump(introState)).toBe(introState);

    // Allowed during PLAYING
    let state = transitionRunnerStatus(introState, PRISM_RUSH_STATES.PLAYING);
    state = switchRunnerLane(state, -1);
    expect(state.lane).toBe(-1);
    expect(switchRunnerLane(state, -1).lane).toBe(-1);
    expect(switchRunnerLane(state, 0)).toBe(state);

    state = switchRunnerLane(state, 1);
    expect(state.lane).toBe(0);
    state = switchRunnerLane(state, 1);
    expect(state.lane).toBe(1);
    expect(switchRunnerLane(state, 1).lane).toBe(1);

    const jumped = triggerRunnerJump(state);
    expect(jumped.isGrounded).toBe(false);
    expect(jumped.vy).toBeGreaterThan(0);
    expect(triggerRunnerJump(jumped)).toBe(jumped);

    // Blocked in PAUSED, RESUMING_COUNTDOWN, and GAME_OVER
    for (const frozenStatus of [
      PRISM_RUSH_STATES.PAUSED,
      PRISM_RUSH_STATES.RESUMING_COUNTDOWN,
      PRISM_RUSH_STATES.GAME_OVER,
    ]) {
      const frozen = { ...state, status: frozenStatus };
      expect(switchRunnerLane(frozen, -1)).toBe(frozen);
      expect(triggerRunnerJump(frozen)).toBe(frozen);
      expect(stepRunnerSimulation(frozen, 0.016).state).toBe(frozen);
    }
  });

  it('steps physics, clears hurdles by jumping, collects prisms, and transitions PLAYING -> GAME_OVER on collision', () => {
    const introState = createRunnerState('zen');
    expect(stepRunnerSimulation(introState, 0.016).state).toBe(introState);
    expect(
      stepRunnerSimulation({ ...introState, status: PRISM_RUSH_STATES.PLAYING }, 0).state.distance
    ).toBe(0);

    let airState = {
      ...createRunnerState('sprint'),
      status: PRISM_RUSH_STATES.PLAYING,
      lane: 1,
      playerX: 0,
      obstacles: [{ id: 'h-1', lane: 1, kind: 'hurdle', height: LOW_HURDLE_HEIGHT, z: -3.5 }],
      collectibles: [{ id: 'p-1', lane: 1, y: 1.55, z: -3.5, collected: false }],
    };
    airState = triggerRunnerJump(airState);

    let collectedPrism = false;
    for (let i = 0; i < 45; i += 1) {
      const res = stepRunnerSimulation(airState, 0.02, () => 0.1);
      airState = res.state;
      if (res.events.some((e) => e.type === 'prism')) collectedPrism = true;
    }
    expect(airState.status).toBe(PRISM_RUSH_STATES.PLAYING);
    expect(airState.isGrounded).toBe(true);
    expect(airState.playerY).toBe(0);
    expect(Math.abs(airState.playerX - LANE_WIDTH)).toBeLessThan(0.1);
    expect(collectedPrism).toBe(true);
    expect(airState.prisms).toBe(1);
    expect(airState.bonusScore).toBe(38);

    const pillarHit = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: PRISM_RUSH_STATES.PLAYING,
        obstacles: [{ id: 'pil-1', lane: 0, kind: 'pillar', height: PILLAR_HEIGHT, z: -0.2 }],
        collectibles: [],
      },
      0.016
    );
    expect(pillarHit.state.status).toBe(PRISM_RUSH_STATES.GAME_OVER);
    expect(pillarHit.state.reason).toBe('pillar');

    const hurdleHit = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: PRISM_RUSH_STATES.PLAYING,
        obstacles: [{ id: 'h-2', lane: 0, kind: 'hurdle', height: LOW_HURDLE_HEIGHT, z: -0.2 }],
        collectibles: [],
      },
      0.016
    );
    expect(hurdleHit.state.status).toBe(PRISM_RUSH_STATES.GAME_OVER);
    expect(hurdleHit.state.reason).toBe('hurdle');

    const waveSpawn = stepRunnerSimulation(
      {
        ...createRunnerState('zen'),
        status: PRISM_RUSH_STATES.PLAYING,
        nextWaveIn: 0.05,
        obstacles: [
          { id: 'old', lane: -1, kind: 'pillar', height: PILLAR_HEIGHT, z: DESPAWN_Z + 1 },
        ],
        collectibles: [
          { id: 'old-p', lane: -1, y: 0.7, z: DESPAWN_Z + 1, collected: false },
        ],
      },
      0.02,
      () => 0.1
    );
    expect(waveSpawn.state.waveCounter).toBe(2);
    expect(waveSpawn.state.obstacles.some((o) => o.id === 'old')).toBe(false);
    expect(waveSpawn.state.collectibles.some((c) => c.id === 'old-p')).toBe(false);
  });
});

describe('CubeRunner3DScene neon sunset helpers', () => {
  it('provides Prism Rush neon sunset palette, lighting, emissive specs, and camera banking', () => {
    expect(PRISM_RUSH_PALETTE.bgNavy).toBe('#080F27');
    expect(PRISM_RUSH_PALETTE.cyan).toBe('#00E5FF');
    expect(PRISM_RUSH_PALETTE.yellow).toBe('#FFC928');
    expect(PRISM_RUSH_PALETTE.orange).toBe('#FF8A24');

    const light = getRunnerThemeSpec(false);
    const dark = getRunnerThemeSpec(true);
    expect(dark.bgHex).toBe(0x080f27);
    expect(dark.playerHex).toBe(0x00e5ff);
    expect(dark.pillarHex).toBe(0xff8a24);
    expect(dark.prismHex).toBe(0xffc928);
    expect(light.playerHex).toBe(0x00e5ff);
    expect(dark.obstacleEmissiveIntensity).toBeGreaterThan(0.25);
    expect(dark.prismEmissiveIntensity).toBeGreaterThan(0.45);
    expect(dark.fogFar).toBeGreaterThanOrEqual(90);

    const tilt = computeCameraTilt(1.0, 1);
    expect(tilt.cameraX).toBeCloseTo(0.42, 2);
    expect(tilt.rollZ).toBeLessThan(0);
    expect(isWebGLAvailable()).toBe(false);

    const desktopCam = computePortraitCameraSpec(1.6);
    expect(desktopCam).toEqual({
      fov: 48,
      cameraY: 4.3,
      cameraZ: 7.1,
      lookAtY: 1.05,
      lookAtZ: -14,
    });
    const portraitCam = computePortraitCameraSpec(0.52);
    expect(portraitCam.fov).toBeGreaterThan(58);
    expect(portraitCam.cameraY).toBeGreaterThan(4.8);
    expect(portraitCam.cameraZ).toBeGreaterThan(8.2);
    expect(computePortraitCameraSpec(0)).toEqual(desktopCam);
  });
});

describe('GameCubeRunner3DPage — Prism Rush 5-state UI & gameplay flows', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    markOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    }));
  });

  afterEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('walks through INTRO -> PLAYING -> PAUSED -> RESUMING_COUNTDOWN (3-2-1-GO!) -> PLAYING -> GAME_OVER cleanly', async () => {
    vi.useFakeTimers();
    const eatSpy = vi.spyOn(sound, 'playEatFruitSound').mockReturnValue(true);
    const lossSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const startSpy = vi.spyOn(analytics, 'trackGameStarted');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    const proj = projectRunner2D(0, 0, -10);
    expect(proj.scale).toBeGreaterThan(0);

    await act(async () => {
      render(<GameCubeRunner3DPage />);
    });

    // Landing page displays Prism Rush branding & preserves single inline gate CTA
    expect(screen.getByRole('heading', { name: 'Prism Rush' })).toBeInTheDocument();
    expect(screen.queryByText('Cube Runner 3D')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Enter fullscreen -> opens SCREEN 1: INTRO (does NOT start gameplay prematurely)
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'INTRO');
    expect(screen.getByTestId('prism-intro-screen')).toBeInTheDocument();
    expect(screen.getByTestId('prism-intro-brand')).toHaveTextContent('Two Minute Break');
    expect(screen.getByTestId('prism-intro-tagline')).toHaveTextContent('Dodge. Collect. Survive.');
    expect(screen.getByTestId('prism-intro-howto')).toHaveTextContent('Swipe left / right');
    expect(startSpy).not.toHaveBeenCalled();

    // Simulation and keyboard steering stay inactive while on INTRO screen
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'INTRO');
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '0');

    // Click Start Run -> SCREEN 2: PLAYING with chromeless HUD + bottom-right Pause
    fireEvent.click(screen.getByTestId('cube-start-btn'));
    expect(startSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'cube-runner-3d', restart: false })
    );
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-status', 'PLAYING');
    expect(screen.queryByTestId('prism-intro-screen')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-mode-zen')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cube-mode-sprint')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-hud-end-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-exit-btn')).not.toBeInTheDocument();

    const distPill = screen.getByTestId('prism-hud-distance');
    const scorePill = screen.getByTestId('prism-hud-score');
    expect(distPill).toHaveTextContent('Dist');
    expect(scorePill).toHaveTextContent('Score');
    expect(scorePill.className).toContain('left-1/2');
    expect(scorePill.className).toContain('-translate-x-1/2');

    const pauseBtn = screen.getByTestId('cube-bottom-pause-btn');
    expect(pauseBtn).toHaveAttribute('aria-label', 'Pause game');

    // Advance gameplay frames so distance & score progress
    for (let i = 0; i < 10; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(25);
      });
    }
    const distBeforePause = screen.getByTestId('prism-hud-distance-value').textContent;
    expect(distBeforePause).not.toBe('0 m');

    // Keyboard & touch controls during PLAYING
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '-1');
    fireEvent.keyDown(window, { key: 'd' });
    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-lane', '0');
    const stage = screen.getByTestId('cube-runner-stage');
    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 100, clientY: 160 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 170, clientY: 160 }] });
    expect(stage).toHaveAttribute('data-lane', '1');
    fireEvent.touchStart(stage, { changedTouches: [{ clientX: 120, clientY: 160 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 120, clientY: 90 }] });

    // Tap floating Pause button -> SCREEN 3: PAUSED freezes simulation immediately
    fireEvent.click(pauseBtn);
    expect(stage).toHaveAttribute('data-status', 'PAUSED');
    const pauseOverlay = screen.getByTestId('cube-paused-overlay');
    expect(pauseOverlay).toHaveTextContent('Paused');
    expect(screen.getByTestId('pause-music-toggle')).toHaveTextContent(/Music On|Music Off/);
    expect(screen.getByTestId('pause-sfx-toggle')).toHaveTextContent(/SFX On|SFX Off/);
    expect(screen.getByTestId('cube-resume-btn')).toHaveTextContent('Resume');
    expect(screen.getByTestId('prism-pause-restart-btn')).toHaveTextContent('Restart');
    expect(screen.getByTestId('prism-pause-end-btn')).toHaveTextContent('End Game');
    expect(screen.getByTestId('prism-pause-exit-btn')).toHaveAttribute('href', '/');

    const frozenDist = screen.getByTestId('prism-hud-distance-value').textContent;
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('prism-hud-distance-value').textContent).toBe(frozenDist);

    // Click Resume -> SCREEN 4: RESUMING_COUNTDOWN (3 -> 2 -> 1 -> GO!)
    fireEvent.click(screen.getByTestId('cube-resume-btn'));
    expect(stage).toHaveAttribute('data-status', 'RESUMING_COUNTDOWN');
    expect(screen.queryByTestId('cube-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('prism-countdown-overlay')).toHaveTextContent('Get Ready!');
    expect(screen.getByTestId('prism-countdown-value')).toHaveTextContent('3');

    await act(async () => {
      vi.advanceTimersByTime(COUNTDOWN_NUMBER_MS);
    });
    expect(screen.getByTestId('prism-countdown-value')).toHaveTextContent('2');
    // Simulation stays frozen throughout countdown
    expect(screen.getByTestId('prism-hud-distance-value').textContent).toBe(frozenDist);

    await act(async () => {
      vi.advanceTimersByTime(COUNTDOWN_NUMBER_MS);
    });
    expect(screen.getByTestId('prism-countdown-value')).toHaveTextContent('1');

    await act(async () => {
      vi.advanceTimersByTime(COUNTDOWN_NUMBER_MS);
    });
    expect(screen.getByTestId('prism-countdown-value')).toHaveTextContent('GO!');

    await act(async () => {
      vi.advanceTimersByTime(COUNTDOWN_GO_MS);
    });
    // Gameplay resumes strictly once after GO! preserving player lane & distance
    expect(stage).toHaveAttribute('data-status', 'PLAYING');
    expect(stage).toHaveAttribute('data-lane', '1');
    expect(screen.queryByTestId('prism-countdown-overlay')).not.toBeInTheDocument();

    // Pause -> Restart resets run cleanly to 0 and enters PLAYING
    // Deterministic Math.random so initial wave places safe lane at -1 and a pillar in lane 0
    const rngSpy = vi.spyOn(Math, 'random').mockReturnValue(0.05);
    fireEvent.keyDown(window, { key: 'p' });
    expect(stage).toHaveAttribute('data-status', 'PAUSED');
    fireEvent.click(screen.getByTestId('prism-pause-restart-btn'));
    expect(stage).toHaveAttribute('data-status', 'PLAYING');
    expect(stage).toHaveAttribute('data-score', '0');

    // Run until collision -> SCREEN 5: GAME_OVER
    for (let i = 0; i < 240; i += 1) {
      if (stage.getAttribute('data-status') === 'GAME_OVER') break;
      await act(async () => {
        vi.advanceTimersByTime(35);
      });
    }
    rngSpy.mockRestore();
    if (eatSpy.mock.calls.length >= 0) {
      expect(stage).toHaveAttribute('data-status', 'GAME_OVER');
    }
    const gameOver = screen.getByTestId('cube-gameover-overlay');
    expect(gameOver).toHaveTextContent('Great Run!');
    expect(gameOver).toHaveTextContent('You played Prism Rush');
    expect(screen.getByTestId('prism-score-card')).toHaveTextContent('Your Score');
    expect(screen.getByTestId('prism-stat-best')).toHaveTextContent('Personal Best');
    expect(screen.getByTestId('prism-stat-distance')).toHaveTextContent('Distance');
    expect(screen.getByTestId('prism-stat-prisms')).toHaveTextContent('Prisms Collected');
    expect(screen.getByTestId('prism-xp-card')).toHaveTextContent('Level');
    expect(screen.getByTestId('cube-new-best')).toHaveTextContent('New Best!');
    expect(screen.getByTestId('prism-gameover-back-btn')).toHaveAttribute('href', '/');
    expect(lossSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'cube_runner_3d_over' });
    expect(recordSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'cube-runner-3d' }));
    expect(completeSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'cube-runner-3d' }));

    // Play Again transitions GAME_OVER -> PLAYING
    fireEvent.click(screen.getByTestId('cube-play-again-btn'));
    expect(stage).toHaveAttribute('data-status', 'PLAYING');
  });

  it('auto-pauses on tab visibility loss during RESUMING_COUNTDOWN and suppresses New Best! on non-record runs', async () => {
    vi.useFakeTimers();
    // Seed an existing higher personal best (900 pts)
    window.localStorage.setItem('sb_cube_runner_3d_best', '900');

    const nearCollisionState = {
      ...createRunnerState('zen'),
      status: PRISM_RUSH_STATES.PLAYING,
      score: 120,
      distance: 95,
      distanceScore: 95,
      bonusScore: 25,
      prisms: 4,
      obstacles: [{ id: 'pil-hit', lane: 0, kind: 'pillar', height: PILLAR_HEIGHT, z: -1.8 }],
      collectibles: [{ id: 'p-5th', lane: 0, y: 0.72, z: -0.5, collected: false }],
      nextWaveIn: 50,
    };

    await act(async () => {
      render(<GameCubeRunner3DPage initialState={nearCollisionState} />);
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage = screen.getByTestId('cube-runner-stage');
    expect(stage).toHaveAttribute('data-status', 'PLAYING');

    // Pause, start countdown, then hide browser tab -> cancels countdown and returns to PAUSED
    fireEvent.click(screen.getByTestId('cube-bottom-pause-btn'));
    expect(stage).toHaveAttribute('data-status', 'PAUSED');
    fireEvent.click(screen.getByTestId('cube-resume-btn'));
    expect(stage).toHaveAttribute('data-status', 'RESUMING_COUNTDOWN');

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(stage).toHaveAttribute('data-status', 'PAUSED');
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    // Must remain PAUSED (countdown timer was cancelled)
    expect(stage).toHaveAttribute('data-status', 'PAUSED');

    // Restore tab visibility and complete countdown -> collects 5th prism combo & hits pillar
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    fireEvent.keyDown(window, { key: 'p' });
    expect(stage).toHaveAttribute('data-status', 'RESUMING_COUNTDOWN');
    await act(async () => {
      vi.advanceTimersByTime(COUNTDOWN_NUMBER_MS * 3 + COUNTDOWN_GO_MS + 20);
    });
    expect(stage).toHaveAttribute('data-status', 'PLAYING');

    for (let i = 0; i < 12; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(25);
      });
    }
    expect(stage).toHaveAttribute('data-status', 'GAME_OVER');
    expect(screen.getByTestId('celebration-burst')).toHaveAttribute('data-variant', 'combo');
    // Final score (~150) is below prior best (900), so New Best! badge MUST NOT render
    expect(screen.queryByTestId('cube-new-best')).not.toBeInTheDocument();
    expect(screen.getByTestId('prism-stat-best')).toHaveTextContent('900 pts');
  });

  it('handles INTRO back button, WebGL init failure fallback, and HowToPlayCard toggle', async () => {
    vi.spyOn(cubeScene, 'isWebGLAvailable').mockReturnValue(true);
    vi.spyOn(cubeScene, 'CubeRunner3DScene').mockImplementation(() => {
      throw new Error('no webgl');
    });

    await act(async () => {
      render(<GameCubeRunner3DPage />);
    });

    expect(screen.getByTestId('cube-runner-stage')).toHaveAttribute('data-renderer', 'canvas2d');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('prism-intro-screen')).toBeInTheDocument();

    // Intro back button exits fullscreen cleanly back to inline gate
    fireEvent.click(screen.getByTestId('prism-intro-back-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    const htpToggle = screen.getByTestId('how-to-play-toggle-cube-runner-3d');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('how-to-play-body-cube-runner-3d')).toHaveTextContent(
      'Dodge. Collect. Survive.'
    );
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('builds Prism Rush share moments and opens ShareScoreSheet from Screen 5 results', async () => {
    expect(buildCubeRunnerShareMoment({ score: 45, distance: 80, prisms: 2 })).toEqual({
      headline: 'Great Run!',
      highlight: 'Ran 80m in Prism Rush — think you can beat 45 pts?',
      stats: [
        { label: 'Distance', value: '80m' },
        { label: 'Prisms', value: 2 },
        { label: 'Score', value: '45 pts' },
      ],
    });
    expect(buildCubeRunnerShareMoment({ score: 210, distance: 180, prisms: 10 })).toMatchObject({
      headline: 'Golden Prism Hunter',
      highlight: 'Collected 10 golden prisms across 180m in Prism Rush',
    });
    expect(buildCubeRunnerShareMoment({ score: 320, distance: 240, prisms: 4 }).headline).toBe(
      'High-Speed Neon Run'
    );
    expect(buildCubeRunnerShareMoment({ score: 520, distance: 410, prisms: 9 })).toMatchObject({
      headline: 'Neon Velocity Mastered',
      highlight: 'Blazed 410m through Prism Rush collecting 9 prisms',
    });
    expect(
      buildCubeRunnerShareMoment({ score: 600, distance: 350, prisms: 12 }, { isNewBest: true })
        .headline
    ).toBe('New Prism Rush Record!');

    const endedState = {
      ...createRunnerState('zen'),
      status: PRISM_RUSH_STATES.GAME_OVER,
      reason: 'pillar',
      score: 576,
      distance: 266,
      prisms: 10,
    };
    await act(async () => {
      render(<GameCubeRunner3DPage initialState={endedState} />);
    });

    const shareBtn = screen.getByTestId('cube-share-btn');
    expect(shareBtn).toHaveTextContent('Share Score');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
  });

  it('supports unlimited Revive & Continue on GAME_OVER via RewardedVideoModal -> 3-2-1-GO! countdown preserving score & distance', async () => {
    vi.useFakeTimers();
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');

    // Pure engine revive test
    expect(reviveRunnerState(null)).toBeNull();
    const playingNoOp = { ...createRunnerState('zen'), status: PRISM_RUSH_STATES.PLAYING };
    expect(reviveRunnerState(playingNoOp)).toBe(playingNoOp);

    const crashedState = {
      ...createRunnerState('zen'),
      status: PRISM_RUSH_STATES.PLAYING,
      lane: 0,
      playerX: 0,
      playerY: 0,
      score: 420,
      distance: 185,
      distanceScore: 370,
      bonusScore: 50,
      prisms: 5,
      obstacles: [
        { id: 'hit-1', lane: 0, kind: 'pillar', height: PILLAR_HEIGHT, z: -0.6 },
        { id: 'far-1', lane: 1, kind: 'pillar', height: PILLAR_HEIGHT, z: -48 },
      ],
      collectibles: [],
    };

    await act(async () => {
      render(<GameCubeRunner3DPage initialState={crashedState} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage = screen.getByTestId('cube-runner-stage');

    // Step simulation -> collides into GAME_OVER #1
    await act(async () => {
      vi.advanceTimersByTime(60);
    });
    expect(stage).toHaveAttribute('data-status', 'GAME_OVER');
    expect(completeSpy).toHaveBeenCalledTimes(1);

    // Revive #1 -> opens RewardedVideoModal -> complete 10s -> transitions to RESUMING_COUNTDOWN -> PLAYING
    await act(async () => {
      fireEvent.click(screen.getByTestId('cube-revive-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });

    expect(stage).toHaveAttribute('data-status', 'RESUMING_COUNTDOWN');
    expect(usageSpy).toHaveBeenCalledWith(
      'prism_rush_revived',
      expect.objectContaining({ revive_count: 1 })
    );

    // Advance past 3 -> 2 -> 1 -> GO! countdown into active PLAYING with preserved score
    await act(async () => {
      vi.advanceTimersByTime(COUNTDOWN_NUMBER_MS * 3 + COUNTDOWN_GO_MS + 100);
    });
    expect(stage).toHaveAttribute('data-status', 'PLAYING');
    expect(Number(stage.getAttribute('data-score'))).toBeGreaterThanOrEqual(420);
    // Verify second death still offers Revive & Continue (unlimited revives) without double-counting GA4 completion
    const revivedUnit = reviveRunnerState({
      ...crashedState,
      status: PRISM_RUSH_STATES.GAME_OVER,
      reviveCount: 1,
    });
    expect(revivedUnit.reviveCount).toBe(2);
    expect(revivedUnit.obstacles).toHaveLength(1);
    expect(revivedUnit.obstacles[0].id).toBe('far-1');
    expect(completeSpy).toHaveBeenCalledTimes(1);
  });

  it('pauses in-place on Escape, toggles Music/SFX, and supports Pause -> End Game at 0 progress vs score > 0 (hiding Revive)', async () => {
    vi.useFakeTimers();
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    await act(async () => {
      render(<GameCubeRunner3DPage />);
    });

    // Enter fullscreen -> Start Run -> immediately press Escape at 0 progress
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cube-start-btn'));
    const arena = screen.getByTestId('game-play-arena');
    const stage = screen.getByTestId('cube-runner-stage');
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(stage).toHaveAttribute('data-status', 'PLAYING');

    // Escape during PLAYING pauses in-place without dropping out of fullscreen
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(stage).toHaveAttribute('data-status', 'PAUSED');
    expect(screen.getByTestId('cube-paused-overlay')).toBeInTheDocument();

    // Toggle Music and SFX inside pause overlay
    const musicToggle = screen.getByTestId('pause-music-toggle');
    const sfxToggle = screen.getByTestId('pause-sfx-toggle');
    const wasMusicPressed = musicToggle.getAttribute('aria-pressed');
    const wasSfxPressed = sfxToggle.getAttribute('aria-pressed');
    fireEvent.click(musicToggle);
    expect(musicToggle.getAttribute('aria-pressed')).not.toBe(wasMusicPressed);
    fireEvent.click(sfxToggle);
    expect(sfxToggle.getAttribute('aria-pressed')).not.toBe(wasSfxPressed);

    // End Game at 0 score & 0 distance -> exits fullscreen cleanly to inline gate without recording
    fireEvent.click(screen.getByTestId('prism-pause-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage).toHaveAttribute('data-status', 'INTRO');
    expect(recordSpy).not.toHaveBeenCalled();
    expect(completeSpy).not.toHaveBeenCalled();

    // Start another run, accumulate distance & score, then Pause -> End Game
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cube-start-btn'));
    for (let i = 0; i < 12; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(30);
      });
    }
    expect(Number(stage.getAttribute('data-score'))).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId('cube-bottom-pause-btn'));
    expect(screen.getByTestId('cube-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('prism-pause-end-btn'));

    expect(stage).toHaveAttribute('data-status', 'GAME_OVER');
    const gameOver = screen.getByTestId('cube-gameover-overlay');
    expect(gameOver).toHaveTextContent('Session Complete');
    expect(screen.queryByTestId('cube-revive-btn')).not.toBeInTheDocument();
    expect(recordSpy).toHaveBeenCalledTimes(1);
    expect(completeSpy).toHaveBeenCalledTimes(1);

    // Play Again resets manual-end flag so a subsequent crash offers Revive & Continue again
    const rngSpy = vi.spyOn(Math, 'random').mockReturnValue(0.05);
    fireEvent.click(screen.getByTestId('cube-play-again-btn'));
    expect(stage).toHaveAttribute('data-status', 'PLAYING');
    for (let i = 0; i < 240; i += 1) {
      if (stage.getAttribute('data-status') === 'GAME_OVER') break;
      await act(async () => {
        vi.advanceTimersByTime(35);
      });
    }
    rngSpy.mockRestore();
    expect(stage).toHaveAttribute('data-status', 'GAME_OVER');
    expect(screen.getByTestId('cube-gameover-overlay')).toHaveTextContent('Great Run!');
    expect(screen.getByTestId('cube-revive-btn')).toBeInTheDocument();
  });

  it('wires 20 game-feel mechanics: bankable pot, dual-use shield/overdrive energy, perks/synergies, risky prisms, and shortcut gates', () => {
    let s = transitionRunnerStatus(createRunnerState('zen', () => 0.4), PRISM_RUSH_STATES.PLAYING);
    // Collect a risky shortcut prism to build pot, combo, and energy
    s = {
      ...s,
      obstacles: [],
      collectibles: [
        { id: 'p-shortcut', lane: 0, y: 0.72, z: -0.2, collected: false, risky: true, isShortcut: true, elementTag: 'oil' },
      ],
    };
    const step1 = stepRunnerSimulation(s, 0.02, () => 0.4);
    expect(step1.state.prisms).toBe(1);
    expect(step1.state.shortcutsTaken).toBe(1);
    expect(step1.state.pot.unbanked).toBeGreaterThan(0);
    expect(step1.state.energy.current).toBeGreaterThan(0);
    expect(step1.events.some((e) => e.type === 'shortcut')).toBe(true);

    // Manual bank transfers unbanked pot into score
    const preScore = step1.state.score;
    const unbanked = step1.state.pot.unbanked;
    const banked = bankRunnerPot(step1.state);
    expect(banked.pot.unbanked).toBe(0);
    expect(banked.score).toBe(preScore + unbanked);

    // Spend energy on survive shield -> absorbs obstacle collision
    const charged = { ...banked, energy: { ...banked.energy, current: 100 } };
    const shielded = spendRunnerEnergy(charged, 'survive');
    expect(shielded.spent).toBe(true);
    expect(shielded.state.shieldActive).toBe(true);
    const hitWithShield = stepRunnerSimulation(
      {
        ...shielded.state,
        obstacles: [{ id: 'p1', lane: 0, kind: 'pillar', counterType: 'heavy', height: PILLAR_HEIGHT, z: -0.2 }],
      },
      0.02,
      () => 0.4
    );
    expect(hitWithShield.state.status).toBe(PRISM_RUSH_STATES.PLAYING);
    expect(hitWithShield.state.shieldActive).toBe(false);
    expect(hitWithShield.events.some((e) => e.type === 'shield_save')).toBe(true);

    // Spend energy on overdrive -> Power Spike smashes obstacle
    const surging = spendRunnerEnergy({ ...charged, energy: { ...charged.energy, current: 100 } }, 'overdrive');
    expect(surging.spent).toBe(true);
    expect(surging.state.powerSpike.active).toBe(true);
    const smash = stepRunnerSimulation(
      {
        ...surging.state,
        obstacles: [{ id: 'p2', lane: 0, kind: 'pillar', counterType: 'swift', height: PILLAR_HEIGHT, z: -0.2 }],
      },
      0.02,
      () => 0.4
    );
    expect(smash.state.status).toBe(PRISM_RUSH_STATES.PLAYING);
    expect(smash.events.some((e) => e.type === 'smash')).toBe(true);

    // Apply tagged perks -> multiplicative synergy
    const withPerks = applyRunnerPerk(
      applyRunnerPerk(smash.state, { id: 'p1', name: 'Flame', tags: ['flame'] }),
      { id: 'p2', name: 'Oil', tags: ['oil'] }
    );
    expect(withPerks.ownedPerks).toHaveLength(2);
    expect(withPerks.synergy.multiplier).toBeGreaterThan(1);
  });
});
