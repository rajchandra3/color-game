import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  STACK_MODES,
  STACK_PALETTE,
  applyStackPerk,
  bankStackPot,
  computeOverlapSlice,
  createInitialStackState,
  dropCurrentSlab,
  getSlabColorForFloor,
  getStackMode,
  isPerfectDrop,
  reviveStackTowerState,
  spendStackEnergy,
  stepStackOscillation,
} from '../services/games/stackTower3DEngine.js';
import {
  STACK_SCENE_PALETTE,
  StackTower3DScene,
  computeTowerCameraFraming,
  computeTowerCameraTarget,
  getShadowMapSize,
  getStackSceneThemeColors,
} from '../scene/StackTower3DScene.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import { GameStackTower3DPage, buildStackTowerShareMoment } from '../pages/GameStackTower3DPage.jsx';

describe('stackTower3DEngine', () => {
  it('initializes Zen and Precision states with alternating axes and warm ceramic palette', () => {
    expect(STACK_PALETTE.length).toBeGreaterThanOrEqual(6);
    expect(getStackMode('unknown').key).toBe('zen');
    expect(STACK_MODES.precision.scoreMultiplier).toBe(1.5);
    expect(getSlabColorForFloor(0)).toBe(STACK_PALETTE[0]);
    expect(getSlabColorForFloor(STACK_PALETTE.length)).toBe(STACK_PALETTE[0]);

    const zen = createInitialStackState('zen', 120);
    expect(zen.mode).toBe('zen');
    expect(zen.status).toBe('ready');
    expect(zen.stack).toHaveLength(1);
    expect(zen.current.axis).toBe('x');
    expect(zen.bestScore).toBe(120);

    const prec = createInitialStackState('precision');
    expect(prec.mode).toBe('precision');
    expect(prec.current.width).toBe(STACK_MODES.precision.baseSize);
  });

  it('stepStackOscillation advances along X and Z and bounces cleanly at swingRange', () => {
    const ready = createInitialStackState('zen');
    expect(stepStackOscillation(ready, 0.016)).toBe(ready);

    let playing = { ...ready, status: 'playing' };
    playing = stepStackOscillation(playing, 0);
    expect(playing.current.x).toBe(-STACK_MODES.zen.swingRange);

    // Bounce off +swingRange
    playing = {
      ...playing,
      current: { ...playing.current, x: STACK_MODES.zen.swingRange - 0.02, dir: 1, speed: 4 },
    };
    const bouncedPos = stepStackOscillation(playing, 0.05);
    expect(bouncedPos.current.x).toBe(STACK_MODES.zen.swingRange);
    expect(bouncedPos.current.dir).toBe(-1);

    // Bounce off -swingRange on Z axis
    const zPlaying = {
      ...playing,
      current: {
        ...playing.current,
        axis: 'z',
        z: -STACK_MODES.zen.swingRange + 0.01,
        dir: -1,
        speed: 4,
      },
    };
    const bouncedNeg = stepStackOscillation(zPlaying, 0.05);
    expect(bouncedNeg.current.z).toBe(-STACK_MODES.zen.swingRange);
    expect(bouncedNeg.current.dir).toBe(1);
  });

  it('isPerfectDrop and computeOverlapSlice handle exact, partial X/Z overhang, and total miss', () => {
    expect(isPerfectDrop(0.05, 0.14)).toBe(true);
    expect(isPerfectDrop(-0.14, 0.14)).toBe(true);
    expect(isPerfectDrop(0.2, 0.14)).toBe(false);

    const prev = { x: 0, z: 0, width: 2.0, depth: 2.0 };
    // Exact alignment -> no debris
    const exact = computeOverlapSlice(prev, { x: 0, z: 0, width: 2.0, depth: 2.0 }, 'x');
    expect(exact.hit).toBe(true);
    expect(exact.debris).toBeNull();

    // Positive X overhang
    const rightCut = computeOverlapSlice(prev, { x: 0.5, z: 0, width: 2.0, depth: 2.0 }, 'x');
    expect(rightCut.hit).toBe(true);
    expect(rightCut.overlapWidth).toBeCloseTo(1.5, 5);
    expect(rightCut.placedX).toBeCloseTo(0.25, 5);
    expect(rightCut.debris.width).toBeCloseTo(0.5, 5);
    expect(rightCut.debris.x).toBeCloseTo(1.25, 5);
    expect(rightCut.debris.vx).toBeGreaterThan(0);

    // Negative Z overhang
    const backCut = computeOverlapSlice(prev, { x: 0, z: -0.4, width: 2.0, depth: 2.0 }, 'z');
    expect(backCut.hit).toBe(true);
    expect(backCut.overlapDepth).toBeCloseTo(1.6, 5);
    expect(backCut.placedZ).toBeCloseTo(-0.2, 5);
    expect(backCut.debris.vz).toBeLessThan(0);

    // Complete miss on X and Z
    const missX = computeOverlapSlice(prev, { x: 2.5, z: 0, width: 2.0, depth: 2.0 }, 'x');
    expect(missX.hit).toBe(false);
    expect(missX.debris.vx).toBeGreaterThan(0);

    const missZ = computeOverlapSlice(prev, { x: 0, z: -2.5, width: 2.0, depth: 2.0 }, 'z');
    expect(missZ.hit).toBe(false);
    expect(missZ.debris.vz).toBeLessThan(0);

    // Negative X overhang & positive Z overhang & null input
    const leftCut = computeOverlapSlice(prev, { x: -0.5, z: 0, width: 2.0, depth: 2.0 }, 'x');
    expect(leftCut.hit).toBe(true);
    expect(leftCut.debris.vx).toBeLessThan(0);

    const frontCut = computeOverlapSlice(prev, { x: 0, z: 0.4, width: 2.0, depth: 2.0 }, 'z');
    expect(frontCut.hit).toBe(true);
    expect(frontCut.debris.vz).toBeGreaterThan(0);

    expect(dropCurrentSlab(null).placed).toBeNull();
  });

  it('dropCurrentSlab handles perfect streak widening, partial trim, alternating axes, and game over', () => {
    let state = { ...createInitialStackState('zen'), status: 'playing' };

    // Narrow slab slightly on floor 1 so 5-streak widening can visibly widen it later
    state = {
      ...state,
      current: { ...state.current, x: 0.4, width: 2.6, depth: 2.6 },
    };
    const trimDrop = dropCurrentSlab(state);
    expect(trimDrop.perfect).toBe(false);
    expect(trimDrop.gameOver).toBe(false);
    expect(trimDrop.debris).not.toBeNull();
    expect(trimDrop.state.floor).toBe(1);
    expect(trimDrop.state.current.axis).toBe('z');
    expect(trimDrop.placed.width).toBeCloseTo(2.2, 5);

    // Chain 5 consecutive perfect drops -> widens on 5th!
    state = trimDrop.state;
    let widenedObserved = false;
    for (let i = 0; i < 5; i += 1) {
      const prevSlab = state.stack[state.stack.length - 1];
      state = {
        ...state,
        current: {
          ...state.current,
          x: prevSlab.x,
          z: prevSlab.z,
        },
      };
      const res = dropCurrentSlab(state);
      expect(res.perfect).toBe(true);
      if (res.widened) widenedObserved = true;
      state = res.state;
    }
    expect(widenedObserved).toBe(true);
    expect(state.perfectStreak).toBe(5);

    // Precision mode 1.5x score multiplier
    const prec = {
      ...createInitialStackState('precision'),
      status: 'playing',
    };
    const precAligned = { ...prec, current: { ...prec.current, x: 0 } };
    const precRes = dropCurrentSlab(precAligned);
    expect(precRes.points).toBe(Math.round(20 * 1.5));

    // Complete miss triggers gameOver and subsequent drops are no-ops
    const missReady = {
      ...state,
      current: { ...state.current, x: 5, z: 5 },
    };
    const missRes = dropCurrentSlab(missReady);
    expect(missRes.gameOver).toBe(true);
    expect(missRes.state.status).toBe('gameover');
    expect(dropCurrentSlab(missRes.state).gameOver).toBe(true);
  });
});

describe('StackTower3DScene helpers and invariants', () => {
  it('computes Sunlit Desk / Midnight Study theme colors, shadow size, and rising camera targets', () => {
    expect(getStackSceneThemeColors(false)).toEqual({
      bgHex: STACK_SCENE_PALETTE.lightBg,
      pedestalHex: STACK_SCENE_PALETTE.pedestalLight,
      rippleHex: STACK_SCENE_PALETTE.rippleLight,
      floorOpacity: 0.14,
    });
    expect(getStackSceneThemeColors(true)).toEqual({
      bgHex: STACK_SCENE_PALETTE.darkBg,
      pedestalHex: STACK_SCENE_PALETTE.pedestalDark,
      rippleHex: STACK_SCENE_PALETTE.rippleDark,
      floorOpacity: 0.36,
    });

    expect(getShadowMapSize(375)).toBe(512);
    expect(getShadowMapSize(1280)).toBe(1024);

    const lowCam = computeTowerCameraTarget(0, 0.42);
    const highCam = computeTowerCameraTarget(10, 0.42);
    expect(highCam.targetY).toBeGreaterThan(lowCam.targetY);
    expect(highCam.cameraPos.y).toBeGreaterThan(lowCam.cameraPos.y);

    const desktopFraming = computeTowerCameraFraming(1.6, 34);
    expect(desktopFraming.fov).toBe(34);
    expect(desktopFraming.distanceScale).toBe(1);

    const portraitFraming = computeTowerCameraFraming(374 / 784, 34);
    expect(portraitFraming.fov).toBeGreaterThan(48);
    expect(portraitFraming.distanceScale).toBeGreaterThan(1.4);
    expect(portraitFraming.halfWidthAtTarget).toBeGreaterThanOrEqual(4.4);

    const compactFraming = computeTowerCameraFraming(359 / 570, 34);
    expect(compactFraming.halfWidthAtTarget).toBeGreaterThanOrEqual(4.4);
  });

  it('verifies scene lifecycle invariants and prototype state sync without WebGL context', () => {
    const src = readFileSync(
      resolve(__dirname, '../scene/StackTower3DScene.js'),
      'utf8'
    );
    expect(src).toContain('Math.min(window.devicePixelRatio || 1, 2)');
    expect(src).toContain('IntersectionObserver');
    expect(src).toContain('getShadowMapSize');
    expect(src).toContain('dispose()');

    const stub = Object.create(StackTower3DScene.prototype);
    stub.disposed = false;
    stub.isDark = false;
    stub.scene = new THREE.Scene();
    stub.towerGroup = new THREE.Group();
    stub.scene.add(stub.towerGroup);
    stub.placedMeshes = [];
    stub.fallingDebris = [];
    stub.seenDebrisIds = new Set();
    stub.ripples = [];
    stub.activeMesh = null;
    stub.lastFloor = -1;
    stub.targetCameraY = 0.6;
    stub.currentCameraTargetY = 0.6;
    stub.camera = new THREE.PerspectiveCamera(34, 1.4, 0.1, 100);
    stub.floorMat = { opacity: 0.14 };
    stub.pedestalMat = { color: new THREE.Color() };
    stub.keyLight = { position: new THREE.Vector3(), target: new THREE.Object3D() };
    stub.renderer = { dispose: vi.fn(), domElement: document.createElement('canvas') };
    stub.container = document.createElement('div');

    stub.setTheme(true);
    expect(stub.scene.background.getHex()).toBe(STACK_SCENE_PALETTE.darkBg);

    let state = { ...createInitialStackState('zen'), status: 'playing' };
    state = { ...state, current: { ...state.current, x: 0.3 } };
    const dropRes = dropCurrentSlab(state);
    stub.syncState(dropRes.state);
    expect(stub.placedMeshes.length).toBe(2);
    expect(stub.activeMesh).not.toBeNull();
    expect(stub.fallingDebris.length).toBe(1);

    // Perfect drop spawns ripple ring
    const perfectDrop = dropCurrentSlab({
      ...dropRes.state,
      current: {
        ...dropRes.state.current,
        x: dropRes.state.stack[1].x,
        z: dropRes.state.stack[1].z,
      },
    });
    stub.syncState(perfectDrop.state);
    expect(stub.ripples.length).toBe(1);

    stub.updateActiveSlab(0.5, -0.5);
    expect(stub.activeMesh.position.x).toBe(0.5);

    stub._stepEffects(0.05);
    stub._stepEffects(3.0); // expires debris and ripple
    expect(stub.fallingDebris.length).toBe(0);
    expect(stub.ripples.length).toBe(0);

    stub.dispose();
    expect(stub.disposed).toBe(true);
    expect(stub.renderer.dispose).toHaveBeenCalled();
  });

  it('constructs full StackTower3DScene with mocked renderer, handles observers, and disposes cleanly', () => {
    const mockRenderer = {
      setPixelRatio: vi.fn(),
      setSize: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
      shadowMap: { enabled: false, type: null },
      outputColorSpace: '',
      domElement: document.createElement('canvas'),
    };

    let ioCallback = null;
    const origIO = window.IntersectionObserver;
    window.IntersectionObserver = class MockIO {
      constructor(cb) {
        ioCallback = cb;
      }
      observe() {}
      disconnect() {}
    };

    const host = document.createElement('div');
    document.body.appendChild(host);
    const scene = new StackTower3DScene(host, { isDark: false, renderer: mockRenderer });
    expect(host.querySelector('[data-testid="stack-webgl-canvas"]')).toBeInTheDocument();

    scene.syncState(createInitialStackState('zen'));
    scene.updateActiveSlab(0.25, 0);
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 374 });
    Object.defineProperty(host, 'clientHeight', { configurable: true, value: 784 });
    scene._onResize?.();
    expect(scene.distanceScale).toBeGreaterThan(1.4);
    expect(scene.camera.fov).toBeGreaterThan(48);
    expect(scene.scene.fog.far).toBeGreaterThan(45);
    ioCallback?.([{ isIntersecting: false }]);
    expect(scene._isOffscreen).toBe(true);
    ioCallback?.([{ isIntersecting: true }]);
    expect(scene._isOffscreen).toBe(false);
    document.dispatchEvent(new Event('visibilitychange'));

    // Run one tick inside _startLoop via fake RAF
    vi.useFakeTimers();
    scene._startLoop();
    vi.advanceTimersByTime(25);
    vi.useRealTimers();

    scene.dispose();
    expect(scene.disposed).toBe(true);
    document.body.removeChild(host);
    window.IntersectionObserver = origIO;

    // Also test ResizeObserver-absent window resize listener fallback
    const origRO = window.ResizeObserver;
    window.ResizeObserver = undefined;
    const host2 = document.createElement('div');
    document.body.appendChild(host2);
    const scene2 = new StackTower3DScene(host2, { isDark: true, renderer: mockRenderer });
    window.dispatchEvent(new Event('resize'));
    scene2.dispose();
    scene2.dispose(); // idempotent dispose
    document.body.removeChild(host2);
    window.ResizeObserver = origRO;
  });
});

describe('GameStackTower3DPage interactive flows', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    markOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      fillStyle: '',
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('enters fullscreen onto GameIntroOverlay without auto-starting, switches Zen/Precision inside Intro, omits fullscreen header, drops blocks via Space/Click, and toggles HowToPlayCard', async () => {
    vi.useFakeTimers();
    const winSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);
    const pressSpy = vi.spyOn(sound, 'playTilePressSound').mockReturnValue(true);
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const startSpy = vi.spyOn(analytics, 'trackGameStarted');

    await act(async () => {
      render(<GameStackTower3DPage force2DFallback={true} />);
    });

    expect(screen.queryByTestId('stack-drop-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('stack-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('stack-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByText('More quiet games:')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-2d-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('stack-ready-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('game-identity-lockup-stack-tower-3d')).toBeInTheDocument();

    // Enter outside full screen stays ready
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'Enter' });
    document.body.removeChild(input);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'ready');

    // Play Now enters fullscreen onto Screen 1 (stack-ready-overlay) WITHOUT auto-starting!
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('stack-ready-overlay')).toBeInTheDocument();
    expect(startSpy).not.toHaveBeenCalled();

    // Mode tabs live inside GameIntroOverlay (not in gameplay header)
    fireEvent.click(screen.getByTestId('stack-mode-precision'));
    fireEvent.click(screen.getByTestId('stack-mode-precision'));
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-mode', 'precision');
    fireEvent.click(screen.getByTestId('stack-mode-zen'));
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-mode', 'zen');

    // Click Start Tower -> launches Screen 2 chromeless gameplay
    fireEvent.click(screen.getByTestId('stack-start-btn'));
    expect(startSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'stack-tower-3d', mode: 'zen', restart: false })
    );
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.queryByTestId('stack-mode-precision')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-playing-hud')).toBeInTheDocument();
    expect(screen.getByTestId('stack-hud-floor')).toHaveTextContent('Floor0');
    expect(screen.getByTestId('stack-hud-score')).toHaveTextContent('Score0');

    // Advance RAF frames (~900ms) so slab glides onto the base slab before dropping
    for (let i = 0; i < 30; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(30);
      });
    }
    fireEvent.click(screen.getByTestId('stack-stage'));
    expect(pressSpy).toHaveBeenCalled();
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-floor', '1');
    expect(screen.getByTestId('stack-hud-floor')).toHaveTextContent('Floor1');
    expect(screen.getByTestId('stack-hud-score')).toHaveTextContent('Score10');
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'stack-tower-3d',
        score: 10,
        xpEarned: 0,
        incrementSession: false,
      })
    );

    // R key restarts to floor 0
    fireEvent.keyDown(window, { key: 'r' });
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-floor', '0');

    // HowToPlayCard renders goal/controls/tips and toggles persistence
    const htpToggle = screen.getByTestId('how-to-play-toggle-stack-tower-3d');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Time each moving block drop directly above the slab below/i)).toBeInTheDocument();
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_stack-tower-3d')).toBe('0');

    expect(winSpy).not.toHaveBeenCalled();
  });

  it('triggers CelebrationBurst on 3x/5x perfect streak and handles miss -> Game Over + Play Again', async () => {
    const winSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);
    const lossSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    // Drop aligned slab #1 (streak 2 -> 3 triggers combo CelebrationBurst without widening)
    const comboSeed = {
      ...createInitialStackState('zen'),
      status: 'playing',
      perfectStreak: 2,
      maxPerfectStreak: 2,
      score: 30,
      floor: 2,
      current: {
        id: 3,
        floor: 3,
        axis: 'x',
        x: 0,
        z: 0,
        width: 2.6,
        depth: 2.6,
        height: 0.42,
        dir: 1,
        speed: 2.4,
        colorHex: '#C96D4B',
      },
    };
    let unmountCombo;
    await act(async () => {
      const res = render(<GameStackTower3DPage force2DFallback={true} initialState={comboSeed} />);
      unmountCombo = res.unmount;
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByTestId('stack-status-text')).toHaveTextContent('Perfect snap x3');
    unmountCombo();

    // Drop aligned slab #2 (streak 4 -> 5 widens slab + win CelebrationBurst)
    const alignedSeed = {
      ...createInitialStackState('zen'),
      status: 'playing',
      perfectStreak: 4,
      maxPerfectStreak: 4,
      score: 45,
      floor: 2,
      stack: [
        { id: 0, floor: 0, x: 0, z: 0, width: 2.6, depth: 2.6, height: 0.42, colorHex: '#C96D4B' },
        { id: 1, floor: 1, x: 0, z: 0, width: 2.2, depth: 2.2, height: 0.42, colorHex: '#D99152' },
      ],
      current: {
        id: 3,
        floor: 3,
        axis: 'x',
        x: 0,
        z: 0,
        width: 2.2,
        depth: 2.2,
        height: 0.42,
        dir: 1,
        speed: 2.4,
        colorHex: '#D4AE5E',
      },
    };

    let unmountAligned;
    await act(async () => {
      const res = render(<GameStackTower3DPage force2DFallback={true} initialState={alignedSeed} />);
      unmountAligned = res.unmount;
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    // Drop aligned slab -> 5th consecutive perfect -> slab widens + CelebrationBurst!
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(winSpy).toHaveBeenCalled();
    expect(screen.getByTestId('stack-status-text')).toHaveTextContent('Perfect x5');
    expect(screen.getByTestId('stack-status-text')).toHaveTextContent('slab widened');
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    unmountAligned();

    // Now render a guaranteed miss state with score 120 (> prior 85) to verify Game Over + New personal best + telemetry + Play Again
    const missSeed = {
      ...createInitialStackState('zen'),
      status: 'playing',
      score: 120,
      floor: 3,
      maxPerfectStreak: 2,
      current: {
        id: 4,
        floor: 4,
        axis: 'x',
        x: 3.1,
        z: 0,
        width: 2.0,
        depth: 2.0,
        height: 0.42,
        dir: -1,
        speed: 2.5,
        colorHex: '#D99152',
      },
    };

    await act(async () => {
      render(<GameStackTower3DPage force2DFallback={true} initialState={missSeed} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('stack-stage'));

    expect(screen.getByTestId('stack-gameover-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('stack-gameover-overlay')).toHaveTextContent('Floor 3');
    expect(screen.getByTestId('stack-gameover-overlay')).toHaveTextContent('2x');
    expect(screen.getByTestId('stack-gameover-overlay')).toHaveTextContent('Personal Best');
    expect(screen.getByTestId('stack-new-best')).toBeInTheDocument();
    expect(lossSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'stack_tower_3d_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'stack-tower-3d',
        score: 120,
        label: '120 pts (Fl 3)',
        xpEarned: 15,
        incrementSession: true,
      })
    );
    expect(completeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'stack-tower-3d',
        score: 120,
        level: 3,
      })
    );

    fireEvent.click(screen.getByTestId('stack-play-again-btn'));
    expect(screen.queryByTestId('stack-gameover-overlay')).not.toBeInTheDocument();

    // R key restart & dark theme render branch
    document.documentElement.dataset.theme = 'dark';
    fireEvent.keyDown(window, { key: 'r' });
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-floor', '0');
    delete document.documentElement.dataset.theme;
  });

  it('mounts and disposes WebGL scene lifecycle cleanly when WebGL is available', async () => {
    vi.useFakeTimers();
    const mockScene = {
      setTheme: vi.fn(),
      syncState: vi.fn(),
      updateActiveSlab: vi.fn(),
      dispose: vi.fn(),
    };

    let unmountFn;
    await act(async () => {
      const res = render(
        <GameStackTower3DPage
          forceWebGL={true}
          sceneFactory={() => mockScene}
          initialState={{ ...createInitialStackState('zen'), status: 'playing' }}
        />
      );
      unmountFn = res.unmount;
    });

    expect(screen.getByTestId('stack-3d-stage')).toBeInTheDocument();
    expect(mockScene.syncState).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    await act(async () => {
      vi.advanceTimersByTime(40);
    });
    expect(mockScene.updateActiveSlab).toHaveBeenCalled();

    unmountFn();
    expect(mockScene.dispose).toHaveBeenCalled();

    // Default render (uses isWebGLAvailable() === false in jsdom) with numeric profile bestScore
    window.localStorage.setItem(
      'study_break_profile_v1',
      JSON.stringify({ xp: 20, level: 1, dailyStreak: 1, bestScores: { 'stack-tower-3d': 55 } })
    );
    let unmountDefault;
    await act(async () => {
      const res = render(<GameStackTower3DPage initialMode="precision" />);
      unmountDefault = res.unmount;
    });
    expect(screen.getByTestId('stack-2d-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-mode', 'precision');
    expect(screen.queryByTestId('stack-best-badge')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'ready');
    fireEvent.click(screen.getByTestId('stack-start-btn'));
    expect(screen.getByTestId('stack-hud-floor')).toHaveTextContent('Floor0');
    expect(screen.getByTestId('stack-hud-score')).toHaveTextContent('Score0');
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'playing');
    unmountDefault();
  });

  it('preserves 3D stage mount across fullscreen toggles, shows floor-0 tap hint, pauses in-place on Escape without dropping a slab, and exits at floor 0 End Game', async () => {
    vi.useFakeTimers();
    const mockScene = {
      setTheme: vi.fn(),
      syncState: vi.fn(),
      updateActiveSlab: vi.fn(),
      dispose: vi.fn(),
    };
    const sceneFactory = vi.fn(() => mockScene);

    await act(async () => {
      render(
        <GameStackTower3DPage
          forceWebGL={true}
          sceneFactory={sceneFactory}
          initialState={createInitialStackState('zen')}
        />
      );
    });

    const arena = screen.getByTestId('game-play-arena');
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('stack-stage')).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');

    const stageNodeBefore = screen.getByTestId('stack-3d-stage');
    expect(sceneFactory).toHaveBeenCalledTimes(1);

    // Play Now enters fullscreen onto Intro overlay, then Start Tower enters chromeless HUD
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('stack-ready-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('stack-start-btn'));

    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-hud-floor')).toHaveTextContent('Floor0');
    expect(screen.getByTestId('stack-hud-score')).toHaveTextContent('Score0');
    expect(screen.getByTestId('stack-3d-stage')).toBe(stageNodeBefore);
    expect(sceneFactory).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('stack-arena-drop-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('stack-arena-restart-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-tap-hint')).toHaveTextContent('Tap anywhere to drop');
    expect(screen.getByTestId('stack-status-text')).toBeInTheDocument();

    // Tapping circular yellow Pause button stops propagation and NEVER drops a slab!
    fireEvent.click(screen.getByTestId('stack-pause-btn'));
    expect(screen.getByTestId('stack-paused-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-floor', '0');

    // Toggle music inside GamePauseOverlay
    const musicBtn = screen.getByTestId('pause-music-toggle');
    const wasPressed = musicBtn.getAttribute('aria-pressed');
    fireEvent.click(musicBtn);
    expect(musicBtn.getAttribute('aria-pressed')).not.toBe(wasPressed);

    // Escape while paused exits fullscreen to inline paused gate without unmounting WebGL stage
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('stack-3d-stage')).toBe(stageNodeBefore);
    expect(sceneFactory).toHaveBeenCalledTimes(1);

    // Resume Full Screen re-enters with 3-2-1-GO countdown, then Pause -> End Game at floor 0 exits fullscreen cleanly
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('stack-countdown-overlay')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(680 * 3 + 360);
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('stack-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('stack-pause-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'ready');
  });

  it('builds tiered share moments and opens share-score-sheet from the game-over overlay', async () => {
    expect(buildStackTowerShareMoment({ floor: 0, maxPerfectStreak: 0, mode: 'zen' })).toEqual({
      headline: 'First block missed',
      highlight: 'Missed floor 1 in Zen mode — ready for a rematch',
      stats: [
        { label: 'Floors', value: 0 },
        { label: 'Best streak', value: 0 },
        { label: 'Mode', value: 'Zen' },
      ],
    });
    expect(buildStackTowerShareMoment({ floor: 1, maxPerfectStreak: 1, mode: 'precision' }).highlight).toBe(
      'Built 1 floor in Precision mode'
    );
    expect(buildStackTowerShareMoment({ floor: 12, maxPerfectStreak: 2, mode: 'zen' })).toMatchObject({
      headline: 'Steady architect',
      highlight: 'Built 2 floors in Zen mode'.replace('2', '12'),
    });
    expect(buildStackTowerShareMoment({ floor: 20, maxPerfectStreak: 4, mode: 'precision' })).toMatchObject({
      headline: 'Cloud-level stack',
      highlight: '4 perfect drops in a row on Precision mode',
    });
    expect(buildStackTowerShareMoment({ floor: 36, maxPerfectStreak: 12, mode: 'zen' })).toMatchObject({
      headline: 'Skyline legend',
      highlight: '12 perfect drops in a row across 36 floors',
    });
    expect(buildStackTowerShareMoment({ floor: 16, maxPerfectStreak: 0, mode: 'zen' }).highlight).toBe(
      'Stacked 16 floors high in Zen mode'
    );
    expect(buildStackTowerShareMoment({ floor: 5, maxPerfectStreak: 0, mode: 'zen' }, { isNewBest: true }).headline).toBe(
      'New tower record'
    );

    const endedState = {
      ...createInitialStackState('zen'),
      status: 'gameover',
      gameOver: true,
      floor: 14,
      score: 185,
      maxPerfectStreak: 6,
    };
    await act(async () => {
      render(<GameStackTower3DPage force2DFallback={true} initialState={endedState} />);
    });

    const shareBtn = screen.getByTestId('stack-share-btn');
    expect(shareBtn).toBeInTheDocument();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await act(async () => {
      fireEvent.click(shareBtn);
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
  });

  it('supports circular Pause button, Change Mode, 3-2-1-GO countdown freezing drops, pause Restart, and Pause -> End Game with score > 0 (hiding Revive)', async () => {
    vi.useFakeTimers();
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');

    await act(async () => {
      render(<GameStackTower3DPage force2DFallback={true} />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('stack-start-btn'));
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'playing');
    expect(screen.getByTestId('stack-pause-btn')).toBeInTheDocument();

    // Pause -> Change Mode returns to Screen 1 GameIntroOverlay
    fireEvent.click(screen.getByTestId('stack-pause-btn'));
    expect(screen.getByTestId('stack-paused-overlay')).toBeInTheDocument();
    expect(
      screen.getByTestId('stack-paused-overlay').querySelector('[data-testid="game-identity-mark-stack-tower-3d"]')
    ).not.toBeNull();
    fireEvent.click(screen.getByTestId('stack-pause-mode-btn'));
    expect(screen.queryByTestId('stack-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-ready-overlay')).toBeInTheDocument();

    // Start again, pause, and verify Resume runs 3 -> 2 -> 1 -> GO! countdown freezing stage drops
    fireEvent.click(screen.getByTestId('stack-start-btn'));
    fireEvent.click(screen.getByTestId('stack-pause-btn'));
    fireEvent.click(screen.getByTestId('stack-resume-btn'));
    expect(screen.queryByTestId('stack-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('stack-countdown-value')).toHaveTextContent('3');

    fireEvent.click(screen.getByTestId('stack-stage'));
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-floor', '0');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('stack-countdown-value')).toHaveTextContent('2');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('stack-countdown-value')).toHaveTextContent('1');

    await act(async () => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('stack-countdown-value')).toHaveTextContent('GO!');

    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(screen.queryByTestId('stack-countdown-overlay')).not.toBeInTheDocument();

    // Pause again and trigger Restart from GamePauseOverlay
    fireEvent.click(screen.getByTestId('stack-pause-btn'));
    expect(screen.getByTestId('stack-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('stack-pause-restart-btn'));
    expect(screen.queryByTestId('stack-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-status', 'playing');

    // Place 1 slab so floor === 1 & score > 0, then Pause -> End Game -> shows Session Complete without Revive Tower
    for (let i = 0; i < 30; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(30);
      });
    }
    fireEvent.click(screen.getByTestId('stack-stage'));
    expect(screen.getByTestId('stack-stage')).toHaveAttribute('data-floor', '1');

    recordSpy.mockClear();
    completeSpy.mockClear();
    fireEvent.click(screen.getByTestId('stack-pause-btn'));
    fireEvent.click(screen.getByTestId('stack-pause-end-btn'));

    const summary = screen.getByTestId('stack-gameover-overlay');
    expect(summary).toHaveTextContent('Session Complete');
    expect(screen.queryByTestId('stack-revive-btn')).not.toBeInTheDocument();
    expect(recordSpy).toHaveBeenCalledTimes(1);
    expect(completeSpy).toHaveBeenCalledTimes(1);
  });

  it('supports unlimited Revive Tower on missed drops with razor-thin slab restoration and 3-2-1-GO countdown', async () => {
    vi.useFakeTimers();
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');

    const playingState = createInitialStackState('zen');
    expect(reviveStackTowerState(playingState)).toBe(playingState);

    const razorEnded = {
      ...createInitialStackState('zen'),
      status: 'gameover',
      gameOver: true,
      floor: 6,
      score: 85,
      stack: [
        { id: 0, floor: 0, x: 0, z: 0, width: 2.6, depth: 2.6, height: 0.42, colorHex: '#C96D4B' },
        { id: 6, floor: 6, x: 0.1, z: -0.1, width: 0.15, depth: 0.15, height: 0.42, colorHex: '#7C7297' },
      ],
    };
    const revivedUnit = reviveStackTowerState(razorEnded);
    expect(revivedUnit.gameOver).toBe(false);
    expect(revivedUnit.status).toBe('playing');
    expect(revivedUnit.current.width).toBeGreaterThanOrEqual(0.95);
    expect(revivedUnit.reviveCount).toBe(1);

    await act(async () => {
      render(<GameStackTower3DPage force2DFallback={true} initialState={razorEnded} />);
    });
    expect(screen.getByTestId('stack-gameover-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('stack-revive-btn')).toHaveTextContent('Revive Tower');

    await act(async () => {
      fireEvent.click(screen.getByTestId('stack-revive-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });

    expect(screen.queryByTestId('stack-gameover-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-countdown-overlay')).toBeInTheDocument();
    expect(usageSpy).toHaveBeenCalledWith(
      'stack_tower_revived',
      expect.objectContaining({ floor: 6, score: 85, revive_count: 1 })
    );
  });

  it('wires 20 game-feel mechanics: bankable tower pot, stabilizer shield vs power surge, gold bonus slab, and perks', () => {
    let s = { ...createInitialStackState('zen', 200), status: 'playing' };
    // Drop a perfect gold bonus slab with glint shortcut
    s = {
      ...s,
      current: { ...s.current, x: 0, z: 0, isGoldBonus: true, hasGlintShortcut: true },
    };
    const res = dropCurrentSlab(s);
    expect(res.perfect).toBe(true);
    expect(res.state.pot.unbanked).toBeGreaterThan(0);
    expect(res.state.energy.current).toBeGreaterThan(0);
    expect(res.state.shortcutsTaken).toBe(1);

    // Bank pot manually
    const preScore = res.state.score;
    const unbanked = res.state.pot.unbanked;
    const banked = bankStackPot(res.state);
    expect(banked.pot.unbanked).toBe(0);
    expect(banked.score).toBe(preScore + unbanked);

    // Spend energy for Stabilize shield -> catches overhang without shrinking
    const stabilized = spendStackEnergy({ ...banked, energy: { ...banked.energy, current: 100 } }, 'survive');
    expect(stabilized.spent).toBe(true);
    expect(stabilized.state.stabilizeActive).toBe(true);
    const savedDrop = dropCurrentSlab({
      ...stabilized.state,
      current: { ...stabilized.state.current, z: 1.1 },
    });
    expect(savedDrop.gameOver).toBe(false);
    expect(savedDrop.placed.depth).toBe(stabilized.state.current.depth);

    // Spend energy for Overdrive Power Spike + apply synergistic perks
    const surging = spendStackEnergy({ ...savedDrop.state, energy: { ...savedDrop.state.energy, current: 100 } }, 'overdrive');
    expect(surging.spent).toBe(true);
    expect(surging.state.powerSpike.active).toBe(true);
    const withPerks = applyStackPerk(
      applyStackPerk(surging.state, { id: 'a', name: 'Flame', tags: ['flame'] }),
      { id: 'b', name: 'Oil', tags: ['oil'] }
    );
    expect(withPerks.synergy.multiplier).toBeGreaterThan(1);
  });
});
