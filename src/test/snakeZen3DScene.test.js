import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COBRA_MAX_SPINE_RINGS,
  COBRA_NECK_TOP_Y,
  buildCobra3DSpineFrames,
  createCobraHeadRig,
  createCobraSkinTextures,
  shortestAngleDelta,
} from '../scene/snakeCobraCharacter.js';
import {
  SnakeZen3DScene,
  computeSnake3DCameraFraming,
  isWebGLAvailable,
} from '../scene/SnakeZen3DScene.js';
import { buildInterpolatedSnakeGeometry } from '../pages/GameSnakeZenPage.jsx';
import { createSnakeState } from '../services/games/snakeZenEngine.js';

function createMock2DContext({ withRoundRect = true } = {}) {
  const grad = { addColorStop: vi.fn() };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
  };
  if (withRoundRect) {
    ctx.roundRect = vi.fn();
  }
  return ctx;
}

function createMockRenderer() {
  const domElement = document.createElement('canvas');
  return {
    domElement,
    shadowMap: { enabled: false, type: null },
    outputColorSpace: null,
    toneMapping: null,
    toneMappingExposure: 1,
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  };
}

describe('snakeCobraCharacter & SnakeZen3DScene', () => {
  let getContextSpy;

  beforeEach(() => {
    getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation((type) => (type === '2d' ? createMock2DContext() : null));
  });

  afterEach(() => {
    getContextSpy?.mockRestore();
  });

  it('normalizes shortestAngleDelta across +/-PI wrap boundaries', () => {
    expect(shortestAngleDelta(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2, 5);
    expect(shortestAngleDelta(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2, 5);
    expect(shortestAngleDelta(-Math.PI * 0.9, Math.PI * 0.9)).toBeCloseTo(-Math.PI * 0.2, 5);
  });

  it('generates repeatable procedural cobra skin albedo + bump textures and handles fallbacks', () => {
    const tex = createCobraSkinTextures();
    expect(tex.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(tex.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(tex.map.wrapS).toBe(THREE.RepeatWrapping);
    tex.map.dispose();
    tex.bumpMap.dispose();

    // Fallback when roundRect is absent on older 2D canvas implementations
    getContextSpy.mockImplementation((type) =>
      type === '2d' ? createMock2DContext({ withRoundRect: false }) : null
    );
    const fallbackRectTex = createCobraSkinTextures();
    expect(fallbackRectTex.map).toBeInstanceOf(THREE.CanvasTexture);
    fallbackRectTex.map.dispose();
    fallbackRectTex.bumpMap.dispose();

    // Fallback when 2D canvas context is unavailable
    getContextSpy.mockReturnValue(null);
    expect(createCobraSkinTextures()).toEqual({ map: null, bumpMap: null });
  });

  it('builds twist-free 3D cobra spine frames with closed tail tip, upright S-neck, bolus, and ring cap', () => {
    expect(buildCobra3DSpineFrames(null).frames).toEqual([]);
    expect(buildCobra3DSpineFrames([{ x: 1, y: 1, arcCells: 0 }]).frames).toEqual([]);

    const snake = [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
      { x: 6, y: 9 },
      { x: 6, y: 10 },
      { x: 6, y: 11 },
    ];
    const geo = buildInterpolatedSnakeGeometry(snake, snake, 'right', 1, 16, 16);
    const built = buildCobra3DSpineFrames(geo.samples, {
      headAngle: geo.headAngle,
      timeSec: 1.25,
      isMoving: true,
      eatPulse: 0.75,
      deathShake: 0.6,
    });

    expect(built.frames.length).toBeGreaterThan(12);
    // Ring 0 is closed tapered tail point
    expect(built.frames[0].rx).toBeLessThan(0.01);
    // Top ring reaches proud upright cobra throat elevation
    expect(built.headAnchor.y).toBeGreaterThan(COBRA_NECK_TOP_Y - 0.15);

    // Huge snake (>240 raw samples) resamples cleanly to COBRA_MAX_SPINE_RINGS
    const hugeSamples = Array.from({ length: 280 }, (_, idx) => ({
      x: idx * 0.5,
      y: 4,
      u: idx / 279,
      arcCells: idx * 0.5,
      distFromTail: (279 - idx) * 0.5,
      angle: Math.PI,
    }));
    const capped = buildCobra3DSpineFrames(hugeSamples, { headAngle: 0, isMoving: false });
    expect(capped.frames).toHaveLength(COBRA_MAX_SPINE_RINGS);
  });

  it('animates CobraHeadRig across Happy, Focused, Blink, Eat Chomp, and Surprised expressions', () => {
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x15b453 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf4ea8a });
    const rig = createCobraHeadRig({ emeraldMat, bellyMat });

    expect(rig.root).toBeInstanceOf(THREE.Group);

    // Happy default + active blink window (timeSec % 3.4 < 0.15)
    rig.updateExpression({ timeSec: 0.075, nearFood: false, eatPulse: 0, isDead: false, turnRate: 0.4 });
    // Focused near apple
    rig.updateExpression({ timeSec: 1.2, nearFood: true, eatPulse: 0, isDead: false, turnRate: -2.0 });
    // Wide chomp on apple eat
    rig.updateExpression({ timeSec: 1.5, nearFood: false, eatPulse: 0.6, isDead: false, turnRate: 2.0 });
    // Surprised on collision
    rig.updateExpression({ timeSec: 0.05, nearFood: false, eatPulse: 0, isDead: true, turnRate: 0 });

    rig.dispose();
    emeraldMat.dispose();
    bellyMat.dispose();
  });

  it('computes full-screen 3D camera framing across mobile portrait, mobile landscape, and desktop', () => {
    const portrait = computeSnake3DCameraFraming(16, 32, 390 / 844);
    const landscape = computeSnake3DCameraFraming(32, 16, 844 / 390);
    const fallback = computeSnake3DCameraFraming(0, 0, 0);

    expect(portrait.dist).toBeGreaterThan(landscape.dist);
    expect(portrait.position[1]).toBeGreaterThan(15);
    expect(portrait.position[2]).toBeGreaterThan(8);
    expect(fallback.fov).toBe(28);
    expect(isWebGLAvailable()).toBe(false);
  });

  it('renders SnakeZen3DScene across modes, wrap clones, bonus TTL rings, particles, themes, and disposal', () => {
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { value: 640, configurable: true });
    Object.defineProperty(host, 'clientHeight', { value: 480, configurable: true });

    const mockRenderer = createMockRenderer();
    const scene3d = new SnakeZen3DScene(host, {
      isDark: true,
      rendererFactory: () => mockRenderer,
    });

    expect(host.querySelector('[data-testid="snake-webgl-canvas"]')).toBe(mockRenderer.domElement);

    // 1. Ready -> Playing state in Zen mode with edge-wrapping snake (2 torus shifts) & golden bonus fruit
    const baseState = {
      ...createSnakeState('zen'),
      status: 'playing',
      gridCols: 18,
      gridRows: 16,
      direction: 'right',
      snake: [
        { x: 0, y: 8 },
        { x: 17, y: 8 },
        { x: 16, y: 8 },
        { x: 15, y: 8 },
      ],
      food: { x: 2, y: 8 },
      bonusFood: { x: 4, y: 8, ttl: 24 },
    };
    const geoWrap = buildInterpolatedSnakeGeometry(
      baseState.snake,
      baseState.snake,
      'right',
      0.5,
      18,
      16
    );
    expect(geoWrap.shifts.length).toBeGreaterThanOrEqual(2);

    scene3d.renderState({
      gameState: baseState,
      geometryData: geoWrap,
      nowTs: 1000,
      isDark: true,
    });
    expect(mockRenderer.render).toHaveBeenCalledTimes(1);

    // 2. Trigger regular & golden eat burst particles + turn heading + step bonus TTL ring + light theme + Classic Walls
    scene3d.triggerEatEffect(null);
    scene3d.triggerEatEffect({ x: 2, y: 8 }, false);
    scene3d.triggerEatEffect({ x: 4, y: 8 }, true);

    const classicTurned = {
      ...baseState,
      mode: 'classic',
      direction: 'down',
      food: null,
      bonusFood: { x: 4, y: 8, ttl: 10 },
    };
    const geoDown = buildInterpolatedSnakeGeometry(
      classicTurned.snake,
      baseState.snake,
      'down',
      0.4,
      18,
      16
    );

    // Step multiple frames so particles decay completely to <= 0 and hide
    for (let step = 1; step <= 25; step += 1) {
      scene3d.renderState({
        gameState: step > 10 ? { ...classicTurned, bonusFood: null } : classicTurned,
        geometryData: geoDown,
        nowTs: 1000 + step * 45,
        isDark: false,
      });
    }

    // 3. Collision recoil & empty samples guard
    scene3d.triggerCollisionEffect();
    scene3d.renderState({
      gameState: { ...classicTurned, status: 'gameover', reason: 'wall' },
      geometryData: { samples: [], shifts: [{ sx: 0, sy: 0 }], headAngle: 0 },
      nowTs: 2300,
      isDark: false,
    });

    // 4. Desktop resize & clean idempotent disposal
    scene3d.resize(1440, 900);
    scene3d.setTheme(false);
    scene3d.dispose();
    scene3d.dispose();
    scene3d.resize(800, 600);
    scene3d.renderState({ gameState: baseState, geometryData: geoWrap, nowTs: 2500 });
    expect(host.querySelector('[data-testid="snake-webgl-canvas"]')).toBeNull();
  });
});
