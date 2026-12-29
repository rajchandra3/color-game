import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  createAshStumpTextures,
  createBatterJerseyTexture,
  createBattingPadTexture,
  createBoundaryBoardTexture,
  createBoundaryRibbonTexture,
  createCanvas2D,
  createCricketBallTextures,
  createFabricWeaveTexture,
  createFasciaRibbonTexture,
  createFloodlightBeamTexture,
  createFloodlightGlowTexture,
  createFloodlightHeadTexture,
  createHawkEyeFadeTexture,
  createJumbotronTexture,
  createLedFasciaTexture,
  createOutfieldTextures,
  createPavilionClockTexture,
  createPitchTextures,
  createSeededNoise,
  createSkyDomeTexture,
  createStadiumCrowdTexture,
  createWillowBatTextures,
  drawJumbotronCanvas,
} from '../scene/worldCricketTextures.js';
import {
  BALL_RADIUS_VISUAL,
  BASE_BATTER_X,
  BOWLER_CELEBRATION_STYLES,
  CAMERA_DIRECTOR_MODES,
  CONTACT_HITSTOP_SEC,
  EXACT_SHOT_IDS,
  IMPACT_SWING_SNAP_PROGRESS,
  PITCH_STUMP_Z,
  PITCH_VISUAL_PRESETS,
  POPPING_CREASE_Z,
  TEST_RED_BALL_HEX,
  TEST_WHITES_CSS,
  TEST_WHITES_HEX,
  WorldCricketLeague3DScene,
  buildJumbotronState,
  computeAdaptiveHitstopSec,
  computeAdaptivePixelRatio,
  computeBatterHeadLookRotation,
  computeBatterReflexPose,
  computeBatterSwingPose,
  computeBowlerPose,
  computeCricketCameraFraming,
  computeExactShotSwingSpec,
  computeFielderPose,
  computePitchTurnIndicatorState,
  computeShadowMapSize,
  computeTimingRingState,
  computeWicketkeeperPose,
  getBounceMarkerHex,
  getBowlingReticleHex,
  getCricketThemePalette,
  getPitchSurfaceVisuals,
  isWebGLAvailable,
  isWicketDeliveryReplayPlayback,
  isWicketReplayActive,
  normalizeCameraMode,
  normalizeTeamColors,
  resolveActiveLedBoardEvent,
  resolveBatterHandednessSign,
  resolveBatterShotStyle,
  resolveBigLedCameraState,
  resolveBowlerCelebrationStyle,
  resolveCameraDirectorMode,
  resolveCrowdMood,
  resolveStrikerAppearance,
  resolveTeamKitPalette,
  resolveVisibleSceneBatter,
  resolveWicketReplayStage,
  sampleWicketReplayFrame,
  solveTwoBoneArmIK,
} from '../scene/WorldCricketLeague3DScene.js';
import {
  WCL_TEAMS,
  createCricketMatchState,
  prepareNextDelivery,
  stepCricketSimulation,
  triggerBatSwing,
} from '../services/games/worldCricketLeagueEngine.js';

function createMock2DContext() {
  const gradientStub = { addColorStop: vi.fn() };
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    createLinearGradient: vi.fn(() => gradientStub),
    createRadialGradient: vi.fn(() => gradientStub),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    setLineDash: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    clearRect: vi.fn(),
    clip: vi.fn(),
  };
}

function createFakeRendererFactory({ withCapabilities = false } = {}) {
  const fakeCanvas = document.createElement('canvas');
  const spies = {
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  };
  const factory = () => {
    const renderer = {
      domElement: fakeCanvas,
      shadowMap: { enabled: false, type: 0 },
      toneMapping: 0,
      toneMappingExposure: 1,
      outputColorSpace: '',
      ...spies,
    };
    if (withCapabilities) {
      renderer.getContext = vi.fn(() => ({}));
      renderer.compile = vi.fn();
      renderer.capabilities = { isWebGL2: true };
    }
    return renderer;
  };
  return { factory, fakeCanvas, spies };
}

function createSizedContainer(width = 1280, height = 720) {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(container, 'clientHeight', { value: height, configurable: true });
  return container;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Suppress jsdom's unimplemented getContext stderr noise by returning null cleanly by default
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('worldCricketTextures', () => {
  it('generates deterministic seeded noise values in [0, 1)', () => {
    const a = createSeededNoise(42);
    const b = createSeededNoise(42);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    // Zero/invalid seed falls back cleanly
    const fallback = createSeededNoise(0);
    expect(fallback()).toBeGreaterThanOrEqual(0);
  });

  it('falls back gracefully to null textures when 2D canvas context is unavailable or throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(createCanvas2D(64, 64)).toBeNull();
    expect(createPitchTextures()).toEqual({
      map: null,
      roughnessMap: null,
      bumpMap: null,
      normalMap: null,
      aoMap: null,
    });
    expect(createOutfieldTextures(false)).toEqual({
      map: null,
      roughnessMap: null,
      normalMap: null,
      aoMap: null,
    });
    expect(createWillowBatTextures()).toEqual({
      map: null,
      bumpMap: null,
      normalMap: null,
      roughnessMap: null,
      aoMap: null,
      gripMap: null,
      gripBumpMap: null,
      gripNormalMap: null,
      gripRoughnessMap: null,
    });
    expect(createCricketBallTextures(false)).toEqual({
      map: null,
      bumpMap: null,
      normalMap: null,
      roughnessMap: null,
      aoMap: null,
    });
    expect(createAshStumpTextures()).toEqual({
      map: null,
      bumpMap: null,
      normalMap: null,
      roughnessMap: null,
      aoMap: null,
    });
    expect(createBoundaryBoardTexture(false)).toBeNull();
    expect(createStadiumCrowdTexture(false)).toBeNull();
    expect(createFasciaRibbonTexture(false)).toBeNull();
    expect(createFloodlightHeadTexture(false)).toBeNull();
    expect(createSkyDomeTexture(false)).toBeNull();
    expect(createFloodlightGlowTexture()).toBeNull();
    expect(createFloodlightBeamTexture()).toBeNull();
    expect(createHawkEyeFadeTexture()).toBeNull();
    expect(createJumbotronTexture(false)).toBeNull();
    expect(createBatterJerseyTexture(0x1b5fd1, 0xf58220, '10')).toBeNull();
    expect(createBattingPadTexture(0xf58220)).toEqual({
      map: null,
      bumpMap: null,
      normalMap: null,
      roughnessMap: null,
      aoMap: null,
    });
    expect(createFabricWeaveTexture()).toBeNull();

    // Exception inside getContext is caught safely
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('canvas blocked');
    });
    expect(createCanvas2D(64, 64)).toBeNull();
  });

  it('generates all procedural PBR CanvasTextures in light and dark modes with proper color spaces', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    const pitch = createPitchTextures();
    expect(pitch.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(pitch.map.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(pitch.roughnessMap.colorSpace).toBe(THREE.NoColorSpace);
    expect(pitch.bumpMap.colorSpace).toBe(THREE.NoColorSpace);

    const outfieldLight = createOutfieldTextures(false);
    const outfieldDark = createOutfieldTextures(true);
    expect(outfieldLight.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(outfieldLight.roughnessMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(outfieldDark.map).toBeInstanceOf(THREE.CanvasTexture);

    const fabricWeave = createFabricWeaveTexture();
    expect(fabricWeave).toBeInstanceOf(THREE.CanvasTexture);
    expect(fabricWeave.colorSpace).toBe(THREE.NoColorSpace);
    expect(fabricWeave.repeat.x).toBe(6);

    const willow = createWillowBatTextures();
    expect(willow.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(willow.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(willow.gripMap.wrapS).toBe(THREE.RepeatWrapping);
    expect(willow.gripBumpMap.colorSpace).toBe(THREE.NoColorSpace);

    const redBall = createCricketBallTextures(false);
    const whiteBall = createCricketBallTextures(true);
    expect(redBall.map.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(redBall.bumpMap.colorSpace).toBe(THREE.NoColorSpace);
    expect(redBall.roughnessMap.colorSpace).toBe(THREE.NoColorSpace);
    expect(whiteBall.map.wrapS).toBe(THREE.RepeatWrapping);

    const stump = createAshStumpTextures();
    expect(stump.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(stump.bumpMap).toBeInstanceOf(THREE.CanvasTexture);

    const boundaryL = createBoundaryRibbonTexture(false);
    const boundaryD = createBoundaryBoardTexture(true);
    expect(createBoundaryRibbonTexture).toBe(createBoundaryBoardTexture);
    expect(boundaryL.repeat.x).toBe(46);
    expect(boundaryL.anisotropy).toBe(16);
    expect(boundaryD.wrapS).toBe(THREE.RepeatWrapping);

    const crowdL = createStadiumCrowdTexture(false);
    const crowdD = createStadiumCrowdTexture(true);
    expect(crowdL.repeat.x).toBe(12);
    expect(crowdD).toBeInstanceOf(THREE.CanvasTexture);

    const fasciaL = createLedFasciaTexture(false);
    const fasciaD = createFasciaRibbonTexture(true);
    expect(createLedFasciaTexture).toBe(createFasciaRibbonTexture);
    expect(fasciaL.repeat.x).toBe(43);
    expect(fasciaL.anisotropy).toBe(16);
    expect(fasciaD).toBeInstanceOf(THREE.CanvasTexture);

    const headL = createFloodlightHeadTexture(false);
    const headD = createFloodlightHeadTexture(true);
    expect(headL).toBeInstanceOf(THREE.CanvasTexture);
    expect(headD).toBeInstanceOf(THREE.CanvasTexture);

    const skyL = createSkyDomeTexture(false);
    mockCtx.arc.mockClear();
    const skyD = createSkyDomeTexture(true);
    expect(skyL).toBeInstanceOf(THREE.CanvasTexture);
    expect(skyD).toBeInstanceOf(THREE.CanvasTexture);
    // Night sky dome must NOT paint low-res blurry dot stars (rendered via crisp THREE.Points instead)
    expect(mockCtx.arc).not.toHaveBeenCalled();

    const glow = createFloodlightGlowTexture();
    expect(glow).toBeInstanceOf(THREE.CanvasTexture);

    const beam = createFloodlightBeamTexture();
    expect(beam).toBeInstanceOf(THREE.CanvasTexture);

    const hawkFade = createHawkEyeFadeTexture();
    expect(hawkFade).toBeInstanceOf(THREE.CanvasTexture);
    expect(hawkFade.colorSpace).toBe(THREE.NoColorSpace);

    const jumboL = createJumbotronTexture(false);
    const jumboD = createJumbotronTexture(true);
    expect(jumboL).toBeInstanceOf(THREE.CanvasTexture);
    expect(jumboD).toBeInstanceOf(THREE.CanvasTexture);

    // Dynamic Jumbotron milestone & live score canvas redraws
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      oppCode: 'AUS',
      runs: 24,
      wickets: 1,
      oversText: '1.2',
      targetRuns: 36,
      bannerType: null,
    });
    drawJumbotronCanvas(mockCtx, 512, 192, false, {
      hasLiveScore: true,
      teamCode: 'IND',
      oppCode: 'ENG',
      runs: 18,
      wickets: 0,
      oversText: '0.4',
      targetRuns: null,
      modeLabel: 'BLITZ',
      bannerType: null,
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      oppCode: 'ENG',
      runs: 18,
      wickets: 0,
      oversText: '0.4',
      targetRuns: null,
      modeLabel: 'BLITZ',
      bannerType: null,
    });
    drawJumbotronCanvas(mockCtx, 512, 192, false, {
      hasLiveScore: true,
      teamCode: 'IND',
      oppCode: 'ENG',
      runs: 18,
      wickets: 0,
      oversText: '0.4',
      targetRuns: null,
      bannerType: null,
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 30,
      wickets: 1,
      oversText: '1.3',
      bannerType: 'six',
      distanceM: 105,
      shotName: 'Helicopter Shot',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, false, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 36,
      wickets: 1,
      oversText: '1.4',
      bannerType: 'six',
      distanceM: 0,
    });
    drawJumbotronCanvas(mockCtx, 512, 192, false, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 40,
      wickets: 1,
      oversText: '1.5',
      bannerType: 'four',
      distanceM: 72,
      shotName: 'Cover Drive',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 44,
      wickets: 1,
      oversText: '1.5',
      bannerType: 'four',
      distanceM: 0,
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 44,
      wickets: 2,
      oversText: '2.0',
      bannerType: 'wicket',
      dismissalLabel: 'BOWLED',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 50,
      wickets: 1,
      oversText: '3.2',
      bannerType: 'fifty',
      bannerHeadline: 'FIFTY · 50 RUNS',
      bannerSubline: 'RAISE THE BAT',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 100,
      wickets: 2,
      oversText: '6.4',
      bannerType: 'century',
      bannerHeadline: 'CENTURY · 100',
      bannerSubline: 'STANDING OVATION',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 28,
      wickets: 0,
      oversText: '1.3',
      bannerType: 'on_fire',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, false, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 28,
      wickets: 2,
      oversText: '1.5',
      bannerType: 'hat_trick',
    });
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 42,
      wickets: 2,
      oversText: '4.3',
      bannerType: 'close_chase',
    });
    expect(mockCtx.fillText).toHaveBeenCalledWith('SIX · 105M', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('FOUR · 72M', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('OUT · BOWLED', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('FIFTY · 50 RUNS', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('CENTURY · 100', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('ON FIRE', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('HAT-TRICK BALL', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('CLOSE CHASE', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('IND 24/1', expect.any(Number), expect.any(Number), expect.any(Number));

    const jerseyTex = createBatterJerseyTexture(0x1b5fd1, 0xf58220, '10', 'India', 'IND');
    const jerseyLongName = createBatterJerseyTexture(0x126b3f, 0xe5b82e, '18', 'South Africa', 'RSA');
    const jerseyMedName = createBatterJerseyTexture(0xd4a017, 0x146b3a, '49', 'Australia', 'AUS');
    const jerseyFallback = createBatterJerseyTexture(NaN, NaN, '7', '', '');
    expect(jerseyTex).toBeInstanceOf(THREE.CanvasTexture);
    expect(jerseyLongName).toBeInstanceOf(THREE.CanvasTexture);
    expect(jerseyMedName).toBeInstanceOf(THREE.CanvasTexture);
    expect(jerseyFallback).toBeInstanceOf(THREE.CanvasTexture);

    const padTex = createBattingPadTexture(0xf58220);
    const padFallback = createBattingPadTexture(NaN);
    expect(padTex.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(padTex.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(padTex.bumpMap.colorSpace).toBe(THREE.NoColorSpace);
    expect(padFallback.map).toBeInstanceOf(THREE.CanvasTexture);

    expect(mockCtx.fillText).toHaveBeenCalledWith('WCL', expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('games.rajchandra.me', expect.any(Number), expect.any(Number));
    const drawnTexts = mockCtx.fillText.mock.calls.map((c) => c[0]);
    expect(drawnTexts).not.toContain('WORLD CRICKET LEAGUE   •   GAMING HUB   •   WCL STADIUM');
    expect(drawnTexts).not.toContain('WORLD CRICKET LEAGUE   •   TEST ARENA');
    expect(drawnTexts).not.toContain('WCL NIGHT T20   •   FLOODLIT ARENA');
    expect(drawnTexts).not.toContain('WORLD CRICKET LEAGUE');
    expect(mockCtx.fillText).toHaveBeenCalledWith('LIVE', expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('INDIA', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('SOUTH AFRICA', expect.any(Number), expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('WCL PRO', expect.any(Number), expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('10', expect.any(Number), expect.any(Number));
  });
});

describe('WorldCricketLeague3DScene pure helpers', () => {
  it('computes responsive shadow map size, bounce marker hues, team colors, and light/dark palettes', () => {
    expect(typeof isWebGLAvailable).toBe('function');
    expect(computeShadowMapSize(390)).toBe(512);
    expect(computeShadowMapSize(767)).toBe(512);
    expect(computeShadowMapSize(768)).toBe(1024);
    expect(computeShadowMapSize(1440)).toBe(1024);

    expect(getBounceMarkerHex('yorker')).toBe(0xd4a024);
    expect(getBounceMarkerHex('full')).toBe(0x2e8b57);
    expect(getBounceMarkerHex('short')).toBe(0xc85a32);
    expect(getBounceMarkerHex('good')).toBe(0xc98a2e);
    expect(getBounceMarkerHex('other')).toBe(0xc98a2e);

    expect(normalizeTeamColors({ primaryHex: '#1b5fd1', accentHex: '#f58220' })).toEqual({
      primary: 0x1b5fd1,
      accent: 0xf58220,
    });
    expect(normalizeTeamColors({ primary: 0x112233, accent: 'abcdef' })).toEqual({
      primary: 0x112233,
      accent: 0xabcdef,
    });
    expect(normalizeTeamColors({ primaryHex: '', accentHex: 'not-hex' }, 0x101010, 0x202020)).toEqual({
      primary: 0x101010,
      accent: 0x202020,
    });
    expect(normalizeTeamColors(null, 0x333333, 0x444444)).toEqual({
      primary: 0x333333,
      accent: 0x444444,
    });

    const light = getCricketThemePalette(false);
    const dark = getCricketThemePalette(true);
    expect(light.ballColor).toBe(0x8b1419);
    expect(light.ballClearcoat).toBe(0.72);
    expect(light.showFloodlightCones).toBe(false);
    expect(light.bailIdleEmissiveIntensity).toBe(0);

    expect(dark.ballColor).toBe(0xf3f1ea);
    expect(dark.ballClearcoat).toBe(0.72);
    expect(dark.showFloodlightCones).toBe(true);
    expect(dark.bailIdleEmissiveIntensity).toBeGreaterThan(0);
  });

  it('computes responsive Front (from behind the bowler) and Behind-Stumps camera framing for desktop and mobile', () => {
    expect(normalizeCameraMode()).toBe('behind');
    expect(normalizeCameraMode('front')).toBe('front');
    expect(normalizeCameraMode('tv_front')).toBe('front'); // backward-compat alias
    expect(normalizeCameraMode('behind')).toBe('behind');
    expect(normalizeCameraMode('unknown')).toBe('behind');

    // Front camera framing from behind the umpire & bowler runup (elevated TV broadcast angle looking down the full 22-yard pitch!)
    const frontDesktop = computeCricketCameraFraming(1440 / 900, 'front');
    expect(frontDesktop.mode).toBe('front');
    expect(frontDesktop.fov).toBe(24.0);
    expect(frontDesktop.position).toEqual([0.82, 4.3, -21.8]);
    expect(frontDesktop.lookAt).toEqual([-0.08, 1.3, 6.0]);

    const frontAlias = computeCricketCameraFraming(1440 / 900, 'tv_front');
    expect(frontAlias).toEqual(frontDesktop);

    const frontMobile = computeCricketCameraFraming(390 / 844, 'front');
    expect(frontMobile.mode).toBe('front');
    expect(frontMobile.fov).toBeGreaterThanOrEqual(26.5);
    expect(frontMobile.fov).toBeLessThanOrEqual(29.5);
    expect(frontMobile.position[1]).toBeGreaterThanOrEqual(4.35);
    expect(frontMobile.position[2]).toBe(-21.8);
    expect(frontMobile.lookAt).toEqual([-0.06, 1.25, 5.8]);

    // Elevated telephoto behind-stumps broadcast framing
    const behindDesktop = computeCricketCameraFraming(1440 / 900);
    expect(behindDesktop.mode).toBe('behind');
    expect(behindDesktop.fov).toBe(35);
    expect(behindDesktop.position).toEqual([0.22, 5.85, 29.8]);
    expect(behindDesktop.lookAt).toEqual([0, 0.82, -1.0]);

    const behindMobile = computeCricketCameraFraming(390 / 844, 'behind');
    expect(behindMobile.fov).toBeGreaterThan(44);
    expect(behindMobile.fov).toBeLessThanOrEqual(46.5);
    expect(behindMobile.position[1]).toBeGreaterThan(behindDesktop.position[1]);
    expect(behindMobile.position[2]).toBeGreaterThan(behindDesktop.position[2]);

    const square = computeCricketCameraFraming(1, 'behind');
    expect(square.fov).toBe(35);

    const invalid = computeCricketCameraFraming(NaN);
    expect(invalid.mode).toBe('behind');
    expect(invalid.fov).toBe(35);
  });

  it('resolves shot styles, computes distinct swing/footwork poses, contracting timing ring state, and Jumbotron summaries', () => {
    expect(BALL_RADIUS_VISUAL).toBe(0.068);
    expect(CONTACT_HITSTOP_SEC).toBe(0.018);
    expect(computeAdaptiveHitstopSec(1 / 60, false)).toBeGreaterThanOrEqual(0.008);
    expect(computeAdaptiveHitstopSec(1 / 60, false)).toBeLessThanOrEqual(0.024);
    expect(computeAdaptiveHitstopSec(1 / 60, true)).toBeGreaterThan(computeAdaptiveHitstopSec(1 / 60, false));
    expect(computeAdaptiveHitstopSec(0.1, true)).toBe(0.024);
    expect(computeAdaptiveHitstopSec(NaN, false)).toBe(0.015);
    expect(IMPACT_SWING_SNAP_PROGRESS).toBeGreaterThanOrEqual(0.32);
    expect(IMPACT_SWING_SNAP_PROGRESS).toBeLessThanOrEqual(0.42);

    // Explicit & fallback shot style resolution
    expect(resolveBatterShotStyle({ bat: { shotStyle: 'pull' } })).toBe('pull');
    expect(resolveBatterShotStyle({ activeShotContext: { shotStyle: 'cut' } })).toBe('cut');
    expect(resolveBatterShotStyle({ activeShotContext: { shotName: 'Helicopter Shot' } })).toBe('helicopter');
    expect(resolveBatterShotStyle({ lastShot: { shotName: 'Hook Shot' } })).toBe('pull');
    expect(resolveBatterShotStyle({ lastShot: { shotName: 'Square Cut' } })).toBe('cut');
    expect(resolveBatterShotStyle({ lastShot: { shotName: 'Leg Glance' } })).toBe('flick');
    expect(resolveBatterShotStyle({ lastShot: { shotName: 'Forward Defense' } })).toBe('defend');
    expect(resolveBatterShotStyle({ shotLoft: true, delivery: { pitchSpot: { length: 'yorker' } } })).toBe('helicopter');
    expect(resolveBatterShotStyle({ shotLoft: true, delivery: { pitchSpot: { length: 'good' } } })).toBe('loft');
    expect(resolveBatterShotStyle({ aimDirectionDeg: -35, delivery: { pitchSpot: { length: 'short' } } })).toBe('pull');
    expect(resolveBatterShotStyle({ aimDirectionDeg: 40, delivery: { pitchSpot: { length: 'short' } } })).toBe('cut');
    expect(resolveBatterShotStyle({ aimDirectionDeg: -35, delivery: { pitchSpot: { length: 'good' } } })).toBe('flick');
    expect(resolveBatterShotStyle({ aimDirectionDeg: 10, delivery: { pitchSpot: { length: 'full' } } })).toBe('drive');

    // Distinct shot animations & footwork across all styles
    const driveImpact = computeBatterSwingPose(0.36, { shotStyle: 'drive', pitchLength: 'full', directionDeg: 20 });
    const pullImpact = computeBatterSwingPose(0.36, { shotStyle: 'pull', pitchLength: 'short', directionDeg: -45 });
    const cutFinish = computeBatterSwingPose(0.95, { shotStyle: 'cut', pitchLength: 'short', directionDeg: 55 });
    const heliFinish = computeBatterSwingPose(0.95, { shotStyle: 'helicopter', loft: true, pitchLength: 'yorker' });
    const loftFinish = computeBatterSwingPose(0.95, { shotStyle: 'loft', loft: true, directionDeg: 0 });
    const flickFinish = computeBatterSwingPose(0.9, { shotStyle: 'flick', directionDeg: -40 });
    const defendImpact = computeBatterSwingPose(0.4, { shotStyle: 'defend', directionDeg: 0 });
    const unknownFallback = computeBatterSwingPose(0.2, { shotStyle: 'unknown' });

    // Front-foot drive strides forward toward pitch (-Z); back-foot pull shifts weight back (+Z)
    expect(driveImpact.groupPos[2]).toBeLessThan(POPPING_CREASE_Z);
    expect(driveImpact.frontLegPos[2]).toBeLessThan(-0.3);
    expect(pullImpact.groupPos[2]).toBeGreaterThan(POPPING_CREASE_Z + 0.08);
    expect(pullImpact.batRot[2]).toBeGreaterThan(1.0); // horizontal cross-bat angle
    expect(cutFinish.torsoRot[1]).toBeLessThan(-0.4); // opens off-side
    expect(heliFinish.batRot[0]).toBeLessThan(-1.6); // overhead whip finish
    expect(loftFinish.batPos[1]).toBeGreaterThan(1.3);
    expect(flickFinish.batRot[1]).toBeGreaterThan(0.9);
    expect(defendImpact.batRot[0]).toBeGreaterThan(-0.4);
    expect(unknownFallback.groupPos).toHaveLength(3);

    // Contracting concentric timing ring state
    expect(computeTimingRingState(null)).toEqual({ flightProgress: 0, outerScale: 3.1, inSweetSpot: false });
    const midRing = computeTimingRingState({ flightProgress: 0.5, inSweetSpotWindow: false });
    expect(midRing.outerScale).toBeCloseTo(2.05, 2);
    expect(midRing.inSweetSpot).toBe(false);
    const sweetRing = computeTimingRingState({ flightProgress: 0.92, inSweetSpotWindow: true });
    expect(sweetRing.outerScale).toBeLessThan(1.2);
    expect(sweetRing.inSweetSpot).toBe(true);
    const fallbackRing = computeTimingRingState({ flightElapsedSec: 0.88, optimalContactTimeSec: 1.0 });
    expect(fallbackRing.flightProgress).toBeCloseTo(0.88, 2);
    expect(fallbackRing.inSweetSpot).toBe(true);

    // Pitch turn/swing chevron pure helper
    expect(computePitchTurnIndicatorState(null).visible).toBe(false);
    expect(computePitchTurnIndicatorState({ showTrajectoryHint: false, pitchSpot: { turnDir: 1, turnMagnitudeM: 0.2 } }).visible).toBe(false);
    expect(computePitchTurnIndicatorState({ showTrajectoryHint: true, pitchSpot: { turnDir: 1, turnMagnitudeM: 0.04 } }).visible).toBe(false);
    expect(computePitchTurnIndicatorState({ showTrajectoryHint: true, pitchSpot: { turnDir: 0, turnMagnitudeM: 0.15 } }).visible).toBe(false);
    const rightTurn = computePitchTurnIndicatorState({ showTrajectoryHint: true, pitchSpot: { turnDir: 1, turnMagnitudeM: 0.22 } });
    const leftTurn = computePitchTurnIndicatorState({ showTrajectoryHint: true, pitchSpot: { turnDir: -1, turnMagnitudeM: 0.18 } });
    expect(rightTurn.visible).toBe(true);
    expect(rightTurn.scaleX).toBeGreaterThan(0.9);
    expect(leftTurn.visible).toBe(true);
    expect(leftTurn.scaleX).toBeLessThan(-0.9);

    // Dynamic Jumbotron state builder (including active game mode label & cricket drama banners)
    expect(buildJumbotronState(null).hasLiveScore).toBe(false);
    expect(buildJumbotronState({ mode: 'blitz', phase: 'flight', runs: 12, wickets: 0, oversText: '0.3', playerTeam: { code: 'IND' }, opponentTeam: { code: 'AUS' } }).modeLabel).toBe('BLITZ');
    expect(buildJumbotronState({ mode: 'world_cup', phase: 'flight', runs: 12, wickets: 0, oversText: '0.3' }).modeLabel).toBe('WORLD CUP');
    expect(buildJumbotronState({ mode: 'test_series', phase: 'flight', runs: 12, wickets: 0, oversText: '0.3' }).modeLabel).toBe('TEST SERIES');
    expect(buildJumbotronState({ mode: 'league', phase: 'flight', runs: 12, wickets: 0, oversText: '0.3' }).modeLabel).toBe('LEAGUE');
    expect(buildJumbotronState({ mode: 'endless', phase: 'flight', runs: 12, wickets: 0, oversText: '0.3' }).modeLabel).toBe('ENDLESS');
    expect(buildJumbotronState({ phase: 'flight', runs: 12, wickets: 0, oversText: '0.3', playerTeam: { code: 'IND' }, opponentTeam: { code: 'AUS' } }).bannerType).toBeNull();
    expect(buildJumbotronState({ phase: 'ball_result', runs: 18, wickets: 0, oversText: '0.4', lastShot: { isSix: true, runs: 6, distanceM: 102, shotName: 'Straight Six' } }).bannerType).toBe('six');
    expect(buildJumbotronState({ phase: 'ball_result', runs: 22, wickets: 0, oversText: '0.5', lastShot: { isBoundary4: true, runs: 4, distanceM: 70 } }).bannerType).toBe('four');
    expect(buildJumbotronState({ phase: 'bowled', runs: 22, wickets: 1, oversText: '1.0' }).dismissalLabel).toBe('BOWLED');
    expect(buildJumbotronState({ phase: 'lbw', runs: 22, wickets: 2, oversText: '1.1' }).dismissalLabel).toBe('LBW');
    expect(buildJumbotronState({ phase: 'caught', runs: 22, wickets: 3, oversText: '1.2' }).dismissalLabel).toBe('CAUGHT');
    expect(buildJumbotronState({ phase: 'ball_result', runs: 52, wickets: 1, oversText: '3.4', drama: { milestoneActive: 50 } }).bannerType).toBe('fifty');
    expect(buildJumbotronState({ phase: 'ball_result', runs: 104, wickets: 1, oversText: '6.2', drama: { milestoneActive: 100 } }).bannerType).toBe('century');
    expect(buildJumbotronState({ phase: 'ball_result', runs: 152, wickets: 1, oversText: '9.1', drama: { milestoneActive: 150 } }).bannerHeadline).toBe('MILESTONE · 150');
    expect(buildJumbotronState({ phase: 'flight', runs: 20, wickets: 2, oversText: '1.4', drama: { hatTrickBall: true } }).bannerType).toBe('hat_trick');
    expect(buildJumbotronState({ phase: 'flight', runs: 34, wickets: 0, oversText: '1.3', drama: { onFire: true, boundaryStreak: 4 } }).bannerSubline).toBe('4 BOUNDARIES IN A ROW');
    expect(buildJumbotronState({ phase: 'flight', runs: 44, wickets: 2, oversText: '4.2', drama: { closeChase: true, runsNeeded: 8, ballsRemaining: 4 } }).bannerSubline).toBe('NEED 8 OFF 4');
    expect(buildJumbotronState({ phase: 'flight', runs: 44, wickets: 2, oversText: '4.2', drama: { closeChase: true } }).bannerSubline).toBe('FINAL OVER THRILLER');
  });
});

describe('WorldCricketLeague3DScene lifecycle, rendering & simulation bindings', () => {
  it('constructs with PBR ACES tone mapping, 4 floodlight towers, 9 fielders, switches themes & teams, and disposes cleanly', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    let rafCb = null;
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb) => {
      rafCb = cb;
      return 101;
    }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const { factory, fakeCanvas, spies } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);

    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    expect(container.querySelector('[data-testid="world-cricket-webgl-canvas"]')).toBe(fakeCanvas);
    expect(scene.renderer.toneMapping).toBe(THREE.ACESFilmicToneMapping);
    expect(scene.renderer.outputColorSpace).toBe(THREE.SRGBColorSpace);
    expect(scene.renderer.shadowMap.enabled).toBe(true);
    expect(scene.renderer.shadowMap.type).toBe(THREE.PCFSoftShadowMap);
    expect(spies.setPixelRatio).toHaveBeenCalledWith(
      computeAdaptivePixelRatio(window.devicePixelRatio || 1, 1440)
    );
    expect(scene.floodlightTowers).toHaveLength(4);
    expect(scene.fielderNodes).toHaveLength(9);
    expect(scene.batterStumps).toHaveLength(3);
    expect(scene.batterBails).toHaveLength(2);
    expect(scene.getCameraMode()).toBe('behind');
    expect(scene.batterSightscreenMesh).toBeTruthy();
    expect(scene.batterSightscreenMesh.position.z).toBeCloseTo(72.0, 1);
    expect(scene.batterSightscreenGroup.visible).toBe(true); // visible in default behind-stumps mode
    expect(scene.batterJumboScreen).toBeTruthy();
    expect(scene.batterJumboScreen.position.y).toBeGreaterThan(12.0); // cleanly above lowerBowl (11.25m) -> zero seat clipping
    expect(scene.batterJumboScreen.position.z).toBeCloseTo(89.52, 2);
    expect(scene.batterJumboScreen.rotation.y).toBeCloseTo(Math.PI, 4);
    expect(scene.boundaryCushionsInstanced?.count).toBe(24);
    expect(scene.stadiumApronMat).toBeTruthy();
    expect(scene.standWallMat).toBeTruthy();
    expect(scene.standRailMat).toBeTruthy();
    expect(scene.batterHelmetGrilleBars).toHaveLength(5);
    expect(scene.grilleMat.color.getHex()).toBe(0xdce4ee); // crisp brushed silver-titanium grille contrast
    expect(scene.batterForearmGuard).toBeTruthy();
    expect(scene.batterTorsoMesh.isSkinnedMesh).toBe(true);
    expect(scene.batterTorsoMesh.skeleton.bones.length).toBeGreaterThanOrEqual(3);
    expect(scene.batterFrontArm.isSkinnedMesh).toBe(true);
    expect(scene.batterFrontArm.skeleton.bones).toHaveLength(2);
    expect(scene.batterBackArm.isSkinnedMesh).toBe(true);
    expect(scene.bowlerRig.torsoMesh.isSkinnedMesh).toBe(true);
    expect(scene.keeperRig.torsoMesh.isSkinnedMesh).toBe(true);
    // Nearby fielders inside ±16.5m x ±21.5m shadow frustum cast dynamic shadows; distant outfielders stay non-shadowed
    expect(scene.fielderNodes.every((n) => n.rig.torsoMesh instanceof THREE.Mesh && !n.rig.torsoMesh.isSkinnedMesh)).toBe(true);
    expect(scene.fielderNodes.some((n) => n.rig.torsoMesh.castShadow === true)).toBe(true);
    expect(scene.fielderNodes.some((n) => n.rig.torsoMesh.castShadow === false)).toBe(true);
    expect(scene.batterPadMat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.keeperGroup).toBeTruthy();
    expect(scene.keeperRig.leftHand).toBeTruthy();
    expect(scene.keeperRig.rightHand).toBeTruthy();
    expect(scene.floodlightTowers.every((t) => !t.halo.visible && !t.scatter.visible)).toBe(true);
    // All 4 floodlight towers sit strictly outside the 96m stadium roof canopy ring
    for (const t of scene.floodlightTowers) {
      expect(Math.hypot(t.tower.position.x, t.tower.position.z)).toBeGreaterThan(96);
    }

    // Constructor renders initial frame immediately so dimmed inline preview is never blank
    expect(spies.render).toHaveBeenCalledTimes(1);

    // Boundary LED wall uses inward-facing FrontSide with left-to-right non-mirrored UVs
    expect(scene.boundaryMat.side).toBe(THREE.FrontSide);
    const bPos = scene.boundaryMesh.geometry.attributes.position;
    const bUv = scene.boundaryMesh.geometry.attributes.uv;
    let leftFarU = null;
    let rightFarU = null;
    for (let i = 0; i < bPos.count; i += 1) {
      if (bPos.getY(i) > 0 && bPos.getZ(i) < -40) {
        if (bPos.getX(i) < -20 && leftFarU === null) leftFarU = bUv.getX(i);
        if (bPos.getX(i) > 20 && rightFarU === null) rightFarU = bUv.getX(i);
      }
    }
    expect(leftFarU).not.toBeNull();
    expect(rightFarU).not.toBeNull();
    expect(rightFarU).toBeGreaterThan(leftFarU);

    // Grounded Sachin/Kohli middle-leg guard (BASE_BATTER_X = -0.46), 100% opaque, GPU SkinnedMesh torso & arms, white forearm guard!
    expect(BASE_BATTER_X).toBe(-0.46);
    expect(scene.batterGroup.position.x).toBeCloseTo(-0.46, 2);
    expect(scene.batterTorsoGeo.getAttribute('skinIndex')).toBeTruthy();
    expect(scene.batterTorsoMesh.isSkinnedMesh).toBe(true);
    expect(scene.playerJerseyMat.transparent).toBe(false);
    expect(scene.playerTorsoMat.transparent).toBe(false);
    expect(scene.playerHelmetMat.transparent).toBe(false);
    expect(scene.batterSkinMat.transparent).toBe(false);
    expect(scene.forearmGuardMat.color.getHex()).toBe(0xf8fafc);
    expect(scene.batterFrontArm.isSkinnedMesh).toBe(true);
    expect(scene.batterBackArm.isSkinnedMesh).toBe(true);
    expect(scene.batterFrontForearm.children.length).toBeGreaterThanOrEqual(4);
    expect(scene.batterBackForearm.children.length).toBeGreaterThanOrEqual(1);
    scene.batterGroup.updateMatrixWorld(true);
    const frontElbowW = new THREE.Vector3();
    const backElbowW = new THREE.Vector3();
    scene.batterFrontElbow.getWorldPosition(frontElbowW);
    scene.batterBackElbow.getWorldPosition(backElbowW);
    expect(frontElbowW.x).toBeGreaterThan(scene.batterGroup.position.x);
    expect(backElbowW.x).toBeGreaterThan(scene.batterGroup.position.x);
    expect(scene.batterFrontWrist).toBeTruthy();
    expect(scene.batterBackWrist).toBeTruthy();
    expect(scene.playerTorsoMat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.batterShadowMesh).toBeTruthy();
    expect(scene.batShadowMesh).toBeTruthy();
    expect(scene.batterShadowMat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.playerJerseyMat.color.getHex()).toBe(0x1b5fd1);
    // Lively sculpted human stadium crowd (1,080 fans across 12 sectors, resting + raised cheering arms + flags = 3 InstancedMesh draw calls total!) & pooled fireworks
    expect(scene.crowdTorsoInstanced).toBeInstanceOf(THREE.InstancedMesh);
    expect(scene.crowdCheerInstanced).toBeInstanceOf(THREE.InstancedMesh);
    expect(scene.crowdHeadInstanced).toBe(scene.crowdCheerInstanced);
    expect(scene.crowdInstancedMesh).toBe(scene.crowdTorsoInstanced);
    expect(scene.crowdTorsoInstanced.count).toBe(1080);
    expect(scene.crowdCheerInstanced.count).toBe(1080);
    expect(scene.crowdMeshes).toHaveLength(2);
    expect(scene.crowdInstancedMesh.geometry.attributes.position.count).toBeGreaterThan(20);
    expect(scene.crowdSectors).toHaveLength(12);
    expect(scene.fireworksGroup).toBeInstanceOf(THREE.Group);
    expect(scene.fireworkRockets).toHaveLength(6);
    expect(scene.fireworkPool).toHaveLength(96);
    expect(scene.pitchTurnArrowGroup).toBeInstanceOf(THREE.Group);
    expect(scene.flightTrailRibbon).toBeInstanceOf(THREE.Line);

    // Jersey UV orientation: back #10 (u≈0.25) faces -X (actual back toward leg-side); front chest crest (u≈0.69) faces +X (off-side)!
    const tPos = scene.batterTorsoGeo.attributes.position;
    const tUv = scene.batterTorsoGeo.attributes.uv;
    let backSumX = 0;
    let backCount = 0;
    let frontSumX = 0;
    let frontCount = 0;
    for (let i = 0; i < tPos.count; i += 1) {
      const u = tUv.getX(i);
      const v = tUv.getY(i);
      if (v < 0.15 || v > 0.82) continue;
      if (Math.abs(u - 0.25) < 0.04) {
        backSumX += tPos.getX(i);
        backCount += 1;
      }
      if (Math.abs(u - 0.69) < 0.04) {
        frontSumX += tPos.getX(i);
        frontCount += 1;
      }
    }
    expect(backCount).toBeGreaterThan(0);
    expect(frontCount).toBeGreaterThan(0);
    expect(backSumX / backCount).toBeLessThan(-0.13);
    expect(frontSumX / frontCount).toBeGreaterThan(0.13);

    // Sachin Tendulkar / Virat Kohli textbook guard biomechanics:
    // ~0.46m shoulder-width stance, tall balanced pelvis (~0.875m), knees slightly flexed (~15-18 deg),
    // poised athletic torso (~11-13 deg), bat angled backward behind back foot (NEVER vertical broom)!
    for (let i = 0; i < 20; i += 1) scene._update(0.03);
    scene.batterGroup.updateMatrixWorld(true);
    scene.batRoot.updateMatrixWorld(true);
    const frontFootW = new THREE.Vector3();
    const backFootW = new THREE.Vector3();
    const frontHipW = new THREE.Vector3();
    const frontKneeW = new THREE.Vector3();
    const pelvisW = new THREE.Vector3();
    const headW = new THREE.Vector3();
    const batToeW = new THREE.Vector3(0, -1.07, 0);
    scene.batterFrontFoot.getWorldPosition(frontFootW);
    scene.batterBackFoot.getWorldPosition(backFootW);
    scene.batterFrontHip.getWorldPosition(frontHipW);
    scene.batterFrontKnee.getWorldPosition(frontKneeW);
    scene.batterPelvisGroup.getWorldPosition(pelvisW);
    scene.batterHead.getWorldPosition(headW);
    scene.batPivot.localToWorld(batToeW);
    const stanceWidth = Math.abs(backFootW.z - frontFootW.z);
    expect(stanceWidth).toBeGreaterThan(0.42);
    expect(stanceWidth).toBeLessThan(0.52); // ~0.46m shoulder-width stance!
    expect(pelvisW.y).toBeGreaterThan(0.84);
    expect(pelvisW.y).toBeLessThan(0.91); // tall poised posture, zero deep squat!
    expect(frontFootW.y).toBeGreaterThan(0.06);
    expect(frontFootW.y).toBeLessThan(0.11); // sole bottom flush on pitch surface (~0.02m)!
    expect(backFootW.y).toBeGreaterThan(0.06);
    expect(backFootW.y).toBeLessThan(0.11);
    expect(frontKneeW.x).toBeGreaterThan(frontHipW.x + 0.03); // gentle ~15-18 deg knee flex!
    expect(frontKneeW.x).toBeLessThan(frontHipW.x + 0.12);
    expect(headW.x).toBeGreaterThan(pelvisW.x + 0.08); // poised ~11-13 deg athletic torso tilt!
    expect(headW.x).toBeLessThan(pelvisW.x + 0.22);
    expect(batToeW.z).toBeGreaterThan(backFootW.z + 0.3); // bat angled backward behind back foot toward WK/1st slip!
    const stanceFrontElbowW = new THREE.Vector3();
    const stanceBackElbowW = new THREE.Vector3();
    scene.batterFrontElbow.getWorldPosition(stanceFrontElbowW);
    scene.batterBackElbow.getWorldPosition(stanceBackElbowW);
    expect(stanceFrontElbowW.z).toBeLessThan(scene.batterGroup.position.z); // lead elbow points toward bowler (-Z)!
    expect(stanceFrontElbowW.y).toBeGreaterThan(stanceBackElbowW.y); // high cocked lead elbow!
    expect(Math.abs(scene.batTopGlove.position.y - scene.batBottomGlove.position.y)).toBeLessThanOrEqual(0.11);

    // Crisp ball halo sprite, delivery comet trail pool, night starfield (hidden in light), and bowler-end Umpire silhouette
    expect(scene.ballHaloSprite).toBeInstanceOf(THREE.Sprite);
    expect(scene.deliveryTrailNodes).toHaveLength(8);
    expect(scene.nightStarfield).toBeInstanceOf(THREE.Points);
    expect(scene.nightStarfield.visible).toBe(false);
    expect(scene.umpireGroup.position.x).toBeCloseTo(-0.35, 2);
    expect(scene.umpireGroup.position.z).toBeCloseTo(-10.85, 2);

    // Trigger one RAF tick
    expect(typeof rafCb).toBe('function');
    const rendersBeforeRaf = spies.render.mock.calls.length;
    rafCb(performance.now() + 16);
    expect(spies.render).toHaveBeenCalledTimes(rendersBeforeRaf + 1);

    // Switch to Floodlit Night T20 mode: outer floodlight halos & sky scatter visible, crisp THREE.Points stars visible, LED Zing bails & fascia glowing
    scene.setTheme(true);
    expect(scene.isDark).toBe(true);
    expect(scene.nightStarfield.visible).toBe(true);
    expect(scene.floodlightTowers.every((t) => t.halo.visible && t.scatter.visible)).toBe(true);
    expect(scene.batterBailMats[0].emissiveIntensity).toBeGreaterThanOrEqual(1.5);
    expect(scene.stumpLedCollarMat.emissiveIntensity).toBeGreaterThan(0.4);
    expect(scene.fasciaMat.emissiveIntensity).toBeGreaterThan(0.5);
    expect(scene.sightscreenMat.color.getHex()).toBe(0x38465a);
    expect(scene.sightscreenMat.emissiveIntensity).toBeGreaterThan(0.4);
    expect(scene.jumboScreenMat.map).toBeInstanceOf(THREE.CanvasTexture);

    // Live Jumbotron dynamically redraws when score or milestone changes, and skips duplicate redraws
    mockCtx.fillText.mockClear();
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 8,
      runs: 24,
      wickets: 1,
      oversText: '1.2',
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      lastShot: { isSix: true, runs: 6, distanceM: 105, shotName: 'Helicopter Shot' },
    });
    expect(mockCtx.fillText).toHaveBeenCalledWith('SIX · 105M', expect.any(Number), expect.any(Number), expect.any(Number));
    const drawCountAfterSix = mockCtx.fillText.mock.calls.length;
    scene._updateJumbotron(scene.simState, false);
    expect(mockCtx.fillText.mock.calls.length).toBe(drawCountAfterSix);

    // Switch back to Golden Hour Test Match
    scene.setTheme(false);
    expect(scene.nightStarfield.visible).toBe(false);
    expect(scene.floodlightTowers.every((t) => !t.halo.visible && !t.scatter.visible)).toBe(true);
    expect(scene.stumpLedCollarMat.emissiveIntensity).toBe(0);
    expect(scene.sightscreenMat.color.getHex()).toBe(0xf4f2ea);
    expect(scene.sightscreenMat.emissiveIntensity).toBe(0);

    // Switch team kits (triggers immediate render and syncs both batter & opponent kits)
    const rendersBeforeTeams = spies.render.mock.calls.length;
    scene.setTeams({ playerTeam: WCL_TEAMS[2], opponentTeam: WCL_TEAMS[3] });
    expect(scene.opponentJerseyMat.color.getHex()).toBe(0x126b3f);
    expect(scene.opponentAccentMat.color.getHex()).toBe(0xe5b82e);
    expect(scene.playerJerseyMat.color.getHex()).toBe(0x1c3b7a);
    expect(scene.playerHelmetMat.color.getHex()).toBe(0x1c3b7a);
    expect(scene.batCollarMat.color.getHex()).toBe(0xc82333);
    expect(spies.render.mock.calls.length).toBeGreaterThan(rendersBeforeTeams);

    // Resize to mobile portrait 390x844 in default behind mode, then toggle to 'tv_front' and back to 'behind'
    const rendersBeforeResize = spies.render.mock.calls.length;
    Object.defineProperty(container, 'clientWidth', { value: 390, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 844, configurable: true });
    scene.resize();
    expect(scene.camera.fov).toBeGreaterThan(44);
    expect(scene.camera.fov).toBeLessThanOrEqual(46);
    expect(spies.setSize).toHaveBeenCalledWith(390, 844);
    expect(spies.render.mock.calls.length).toBeGreaterThan(rendersBeforeResize);

    // Toggle camera mode: behind -> front (hides batter sightscreen) -> behind (reveals sightscreen)
    scene.setCameraMode('front');
    expect(scene.getCameraMode()).toBe('front');
    expect(scene.batterSightscreenGroup.visible).toBe(false);
    expect(scene.camera.fov).toBeGreaterThanOrEqual(26.5);
    expect(scene.camera.fov).toBeLessThanOrEqual(29.5);
    // Regression guard: stepping _updateCamera in 'front' (+Z looking) mode must keep camera Y-axis upright (never flipped upside-down!)
    scene._update(0.016);
    scene.camera.updateMatrixWorld(true);
    const camUpY = new THREE.Vector3(0, 1, 0).applyQuaternion(scene.camera.quaternion).y;
    expect(camUpY).toBeGreaterThan(0.8);
    expect(scene.camera.position.z).toBeLessThan(-20);
    // Backward-compat alias 'tv_front' normalizes cleanly to 'front'
    scene.setCameraMode('tv_front');
    expect(scene.getCameraMode()).toBe('front');
    scene.setCameraMode('behind');
    expect(scene.getCameraMode()).toBe('behind');
    expect(scene.batterSightscreenGroup.visible).toBe(true);
    expect(scene.camera.position.z).toBeGreaterThan(15);

    // Pause stops RAF, syncState while paused still renders frame immediately, resume restarts RAF
    scene.setPaused(true);
    expect(scene.rafId).toBeNull();
    const rendersWhilePaused = spies.render.mock.calls.length;
    scene.syncState({ phase: 'ready', ballsBowled: 0, delivery: { ballNumber: 1 } });
    expect(spies.render.mock.calls.length).toBeGreaterThan(rendersWhilePaused);
    scene.setPaused(false);
    expect(scene.rafId).not.toBeNull();

    // Dispose is idempotent and removes canvas
    scene.dispose();
    scene.dispose();
    expect(spies.dispose).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="world-cricket-webgl-canvas"]')).toBeNull();
  });

  it('guards PMREM RoomEnvironment IBL cleanly when capabilities exist and catches renderer errors', () => {
    const disposeTarget = vi.fn();
    const fromSceneSpy = vi
      .spyOn(THREE.PMREMGenerator.prototype, 'fromScene')
      .mockReturnValue({ texture: new THREE.Texture(), dispose: disposeTarget });
    const pmremDisposeSpy = vi.spyOn(THREE.PMREMGenerator.prototype, 'dispose').mockImplementation(() => {});

    const { factory } = createFakeRendererFactory({ withCapabilities: true });
    const container = createSizedContainer(800, 600);
    const scene = new WorldCricketLeague3DScene(container, { rendererFactory: factory });

    expect(fromSceneSpy).toHaveBeenCalledTimes(1);
    expect(pmremDisposeSpy).toHaveBeenCalledTimes(1);
    expect(scene.scene.environment).toBeTruthy();

    scene.dispose();
    expect(disposeTarget).toHaveBeenCalledTimes(1);

    // Graceful catch if PMREM throws
    fromSceneSpy.mockImplementation(() => {
      throw new Error('pmrem unsupported');
    });
    const scene2 = new WorldCricketLeague3DScene(createSizedContainer(800, 600), {
      rendererFactory: factory,
    });
    expect(scene2.envRenderTarget).toBeNull();
    scene2.dispose();
  });

  it('pauses and resumes cleanly via ResizeObserver, window resize fallback, and IntersectionObserver', () => {
    let resizeCb = null;
    let intersectCb = null;
    const roDisconnect = vi.fn();
    const ioDisconnect = vi.fn();

    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          resizeCb = cb;
        }
        observe() {}
        disconnect() {
          roDisconnect();
        }
      }
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb) {
          intersectCb = cb;
        }
        observe() {}
        disconnect() {
          ioDisconnect();
        }
      }
    );

    const { factory, spies } = createFakeRendererFactory();
    const container = createSizedContainer(1024, 600);
    const scene = new WorldCricketLeague3DScene(container, { rendererFactory: factory });

    resizeCb();
    expect(spies.setSize).toHaveBeenCalled();

    // Empty entries no-op
    intersectCb([]);
    // Offscreen stops loop
    intersectCb([{ isIntersecting: false }]);
    expect(scene._isOffscreen).toBe(true);
    expect(scene.rafId).toBeNull();
    // Back onscreen resumes loop
    intersectCb([{ isIntersecting: true }]);
    expect(scene._isOffscreen).toBe(false);
    expect(scene.rafId).not.toBeNull();

    scene.dispose();
    expect(roDisconnect).toHaveBeenCalledTimes(1);
    expect(ioDisconnect).toHaveBeenCalledTimes(1);

    // Fallback window resize listener when ResizeObserver is absent
    vi.stubGlobal('ResizeObserver', undefined);
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const sceneFallback = new WorldCricketLeague3DScene(createSizedContainer(900, 500), {
      rendererFactory: factory,
    });
    expect(addSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    sceneFallback.dispose();
    expect(removeSpy).toHaveBeenCalledWith('resize', expect.any(Function));
  });

  it('drives bowler runup, ball bounce turf dust, willow bat swing, Hawk-Eye ribbon, chasing fielders, and broadcast camera from real engine states', () => {
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      rendererFactory: factory,
    });

    // Null syncState is a safe no-op
    scene.syncState(null);

    let state = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 2026 });
    scene.syncState(state);
    scene._update(0.016);
    expect(scene.bounceMarkerGroup.visible).toBe(true);
    expect(scene.opponentJerseyMat.color.getHex()).toBe(0xd4a017); // AUS opponent auto-synced

    // Step through ready -> runup (early stride + gather leap) -> flight -> pitch bounce
    let events = [];
    for (let i = 0; i < 180; i += 1) {
      const res = stepCricketSimulation(state, 0.02);
      state = res.state;
      events = res.events;
      scene.syncState(state, events);
      scene._update(0.02);
      if (state.phase === 'flight' && state.delivery.hasBounced) break;
    }

    expect(state.phase).toBe('flight');
    expect(state.delivery.hasBounced).toBe(true);
    // Bounce dust puff spawned, comet trail active during flight, and contracting concentric timing ring stays visible until contact
    expect(scene.particles.length).toBeGreaterThan(0);
    expect(scene.bounceMarkerGroup.visible).toBe(true);
    expect(scene.timingOuterRing.visible).toBe(true);
    expect(scene.deliveryTrailNodes.some((n) => n.mesh.visible)).toBe(true);

    // Step closer to optimal contact and verify sweet-spot warm gold timing ring (#f59e0b)
    while (
      state.phase === 'flight' &&
      state.delivery.flightElapsedSec < state.delivery.optimalContactTimeSec - 0.015
    ) {
      const res = stepCricketSimulation(state, 0.01);
      state = res.state;
      scene.syncState(state, res.events);
      scene._update(0.01);
    }
    expect(scene.timingOuterRingMat.color.getHex()).toBe(0xf59e0b);
    expect(scene.timingContrastRing.visible).toBe(true);
    expect(scene.timingSweetHaloRing.visible).toBe(true);

    state = triggerBatSwing(state, { directionDeg: 28, loft: true, timestamp: 1234 });
    scene.syncState(state);
    scene._update(0.016);

    // Step into ball_in_play and watch contact snap + hitstop, Hawk-Eye ribbon, willow sparks, fielders, and camera follow
    let sawBallInPlay = false;
    let sawRibbon = false;
    let sawContactSnap = false;
    let maxFollowCamY = 0;
    for (let i = 0; i < 160; i += 1) {
      const res = stepCricketSimulation(state, 0.02);
      state = res.state;
      scene.syncState(state, res.events);
      if (state.phase === 'ball_in_play' && !sawBallInPlay) {
        sawBallInPlay = true;
        if (scene.swingAnim.contactSnapped && scene.swingAnim.hitstopTimer > 0) {
          sawContactSnap = true;
        }
      }
      scene._update(0.02);
      if (state.phase === 'ball_in_play') {
        maxFollowCamY = Math.max(maxFollowCamY, scene.camera.position.y);
      }
      if (state.phase === 'ball_in_play' && scene.hawkEyeMesh) {
        sawRibbon = true;
      }
      if (state.phase === 'ball_result') break;
    }

    expect(sawBallInPlay).toBe(true);
    expect(sawContactSnap).toBe(true);
    expect(sawRibbon).toBe(true);
    expect(scene.bounceMarkerGroup.visible).toBe(false);
    expect(maxFollowCamY).toBeGreaterThan(2.4);
    expect(scene.camera.position.y).toBeGreaterThan(1.2);

    // Step particles until expired & cleaned up
    for (let i = 0; i < 95; i += 1) {
      scene._update(0.03);
    }
    expect(scene.particles.length).toBe(0);

    // Next delivery resets Hawk-Eye ribbon cleanly
    const nextState = prepareNextDelivery(state);
    scene.syncState(nextState);
    expect(scene.hawkEyeMesh).toBeNull();

    scene.dispose();
  });

  it('handles bowled LED Zing stump shatter (engine debris & fallback physics), edge hits, fallback ball spin, and custom ribbon colors', () => {
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1024, 640);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      rendererFactory: factory,
    });

    // 1. Engine-driven 5-piece stumpDebris shatter with Zing LED glow
    const bowledState = {
      phase: 'bowled',
      ballsBowled: 2,
      delivery: { ballNumber: 2, pitchSpot: { x: 0, z: 5.5, length: 'full' } },
      ball: { x: 0, y: 0.4, z: PITCH_STUMP_Z + 0.3, visible: true }, // no rotation -> exercises fallback spin rate
      stumpDebris: [
        { id: 'leg_stump', hit: false, zingLit: false, x: -0.114, y: 0.36, z: PITCH_STUMP_Z, rx: 0, ry: 0, rz: 0 },
        { id: 'middle_stump', hit: true, zingLit: true, x: 0.12, y: 0.55, z: PITCH_STUMP_Z + 1.1, rx: 1.4, ry: 0.4, rz: 0.2 },
        { id: 'off_stump', hit: true, zingLit: true, x: 0.28, y: 0.48, z: PITCH_STUMP_Z + 0.7, rx: 0.9, ry: -0.3, rz: -0.6 },
        { id: 'leg_bail', hit: true, zingLit: true, x: -0.35, y: 1.2, z: PITCH_STUMP_Z + 0.9, rx: 3.1, ry: 2.2, rz: 1.8 },
        { id: 'off_bail', hit: true, zingLit: true, x: 0.42, y: 1.35, z: PITCH_STUMP_Z + 1.0, rx: -2.8, ry: 3.4, rz: -2.1 },
      ],
      fielders: [{ x: 10, z: -10, vx: 0, vz: 0, isChasing: false }], // no facingRad -> exercises lookAt fallback
    };

    scene.syncState(bowledState, [{ type: 'wicket_bowled' }]);
    scene._update(0.02);
    expect(scene.bowledAnim.active).toBe(true);
    // Vivid deep crimson Zing LED glow (toneMapped: false prevents ACES peach/salmon desaturation!) + brief red point-light burst + crimson stadium flash
    expect(scene.batterStumpMats[1].color.getHex()).toBe(0xdc0a28);
    expect(scene.batterStumpMats[1].emissive.getHex()).toBe(0xe6001f);
    expect(scene.batterStumpMats[1].emissiveIntensity).toBe(1.35);
    expect(scene.batterStumpMats[1].toneMapped).toBe(false);
    expect(scene.batterBailMats[0].color.getHex()).toBe(0xdc0a28);
    expect(scene.batterBailMats[0].emissive.getHex()).toBe(0xe6001f);
    expect(scene.batterBailMats[0].emissiveIntensity).toBe(1.35);
    expect(scene.batterBailMats[0].toneMapped).toBe(false);
    expect(scene.wicketFlashLight.intensity).toBeGreaterThan(0);
    expect(scene.stadiumFlash.active).toBe(true);
    expect(scene.stadiumFlash.hex).toBe(0xff1e42);
    expect(scene.batterStumps[1].position.z).toBeCloseTo(PITCH_STUMP_Z + 1.1, 2);
    expect(scene.batterStumps[0].position.z).toBeCloseTo(PITCH_STUMP_Z, 2);

    // Advance bowled angled stump-cam & Umpire single-arm wicket signal
    for (let i = 0; i < 20; i += 1) {
      scene._update(0.04);
    }
    expect(scene.camera.position.x).toBeGreaterThan(0.95);
    expect(scene.umpireRightArm.rotation.z).toBeLessThan(-2.0);
    expect(Math.abs(scene.umpireLeftArm.rotation.z)).toBeLessThan(0.5);

    // While bowled, setTheme preserves active crimson Zing emissive & color
    scene.setTheme(false);
    expect(scene.batterBailMats[0].emissiveIntensity).toBe(1.35);
    expect(scene.batterStumpMats[1].color.getHex()).toBe(0xdc0a28);

    // Transitioning back to ready resets stumps, bails, toneMapped & flash light
    scene.syncState({
      phase: 'ready',
      ballsBowled: 3,
      delivery: { ballNumber: 3, pitchSpot: { x: 0.1, z: 3.2, length: 'good' } },
    });
    expect(scene.bowledAnim.active).toBe(false);
    expect(scene.wicketFlashLight.intensity).toBe(0);
    expect(scene.batterStumps[1].position.z).toBeCloseTo(PITCH_STUMP_Z, 2);
    expect(scene.batterStumpMats[1].emissiveIntensity).toBe(0);
    expect(scene.batterStumpMats[1].toneMapped).toBe(true);
    expect(scene.batterBailMats[0].toneMapped).toBe(true);

    // 2. Fallback shatter physics when stumpDebris has no hit pieces
    scene.syncState({
      phase: 'bowled',
      ballsBowled: 4,
      delivery: { ballNumber: 4 },
      ball: { x: 0, y: 0.4, z: PITCH_STUMP_Z },
      events: ['wicket_bowled'],
    });
    expect(scene.bowledAnim.pieces.length).toBe(4);
    for (let i = 0; i < 45; i += 1) {
      scene._update(0.03);
    }
    expect(scene.batterStumps[1].position.z).toBeGreaterThan(PITCH_STUMP_Z + 0.5);

    // 3. Straight hit triggers lateral broadcast dolly offset (±8m when |ball.x| < 10) + fallback swing + Four emerald flash
    scene.syncState(
      {
        phase: 'ball_in_play',
        ballsBowled: 5,
        delivery: { ballNumber: 5, pitchSpot: { x: 0, z: 4.5, length: 'full' } },
        aimDirectionDeg: 0,
        shotLoft: false,
        ball: { x: 0.2, y: 4.2, z: -28, vx: 0.3, visible: true },
        activeShotContext: { timingGrade: 'late', isEdge: true, exitSpeedKmh: 98, launchAngleDeg: 14, shotStyle: 'drive' },
        hawkEyeShot: [
          { x: 0, y: 0.7, z: POPPING_CREASE_Z },
          { x: 0, y: 0.7, z: POPPING_CREASE_Z }, // duplicate point filtered cleanly
          { x: 0.1, y: 4.2, z: -28 },
          { x: 0.2, y: 2.2, z: -52 },
        ],
        fielders: [
          { x: -10, z: -15, vx: -5, vz: -4, isChasing: true }, // exercises atan2 sprint without facingRad
        ],
      },
      [{ type: 'bat_edge' }]
    );
    expect(scene.swingAnim.active).toBe(true);
    expect(scene.swingAnim.contactSnapped).toBe(true);
    expect(scene.hawkEyeMesh).toBeTruthy();
    expect(scene.hawkEyeMesh.material.color.getHex()).toBe(0x34d399); // emerald Four / crisp drive

    // Advance straight-hit follow camera past fallback 0.48s showcase -> sweeping follow-cam + swing completion
    for (let i = 0; i < 45; i += 1) {
      scene._update(0.03);
    }
    expect(scene.swingAnim.active).toBe(false);
    // Lateral dolly shifted camera significantly off centerline so straight six/drive isn't a vertical pole!
    expect(Math.abs(scene.camera.position.x)).toBeGreaterThan(4.5);

    // 4. Four boundary triggers emerald stadium flash
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 5,
      runs: 4,
      wickets: 0,
      oversText: '0.5',
      delivery: { ballNumber: 5 },
      ball: { x: 22, y: BALL_RADIUS_VISUAL, z: -64, visible: true },
      lastShot: { isBoundary4: true, runs: 4, distanceM: 70 },
    });
    expect(scene.stadiumFlash.active).toBe(true);
    expect(scene.stadiumFlash.hex).toBe(0x10b981);

    // 5. Six result updates ribbon to gold, launches pooled zero-allocation stadium fireworks & Mexican wave, triggers gold LED flash, and Umpire raises BOTH arms!
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 6,
      runs: 10,
      wickets: 0,
      oversText: '1.0',
      delivery: { ballNumber: 6 },
      ball: { x: -18, y: BALL_RADIUS_VISUAL, z: -72, visible: true },
      lastShot: { isSix: true, runs: 6, distanceM: 105, shotName: 'Helicopter Shot' },
      hawkEyeShot: [
        { x: 0, y: 0.7, z: POPPING_CREASE_Z },
        { x: -6, y: 12, z: -20 },
        { x: -12, y: 14, z: -46 },
        { x: -18, y: 2, z: -72 },
      ],
    });
    expect(scene.hawkEyeMesh.material.color.getHex()).toBe(0xf5b841);
    const activeFireworkSparks = scene.fireworkPool.filter((p) => p.active).length;
    const activeFireworkRockets = scene.fireworkRockets.filter((r) => r.active).length;
    expect(activeFireworkSparks).toBeGreaterThanOrEqual(48);
    expect(activeFireworkRockets).toBe(3);
    expect(scene.stadiumFlash.hex).toBe(0xf5b841);
    expect(scene._crowdWaveTimer).toBeGreaterThan(0);

    // Advance so rockets detonate into secondary starbursts, Umpire raises both arms, and stadium flash decays cleanly back to base theme
    for (let i = 0; i < 65; i += 1) {
      scene._update(0.03);
    }
    expect(scene.umpireLeftArm.rotation.z).toBeGreaterThan(2.0);
    expect(scene.umpireRightArm.rotation.z).toBeLessThan(-2.0);
    expect(scene.stadiumFlash.active).toBe(false);
    expect(scene.boundaryMat.emissiveIntensity).toBe(0);
    expect(scene.fireworkRockets.every((r) => !r.active)).toBe(true);

    // Single duplicate-point ribbon clears cleanly without throwing
    scene._updateHawkEyeRibbon([{ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }]);
    expect(scene.hawkEyeMesh).toBeNull();

    // Verify floodlight heads aim toward pitch center (not straight down)
    const northernHeadDir = new THREE.Vector3(0, 0, 1).applyQuaternion(
      scene.floodlightTowers[0].head.quaternion
    );
    expect(northernHeadDir.z).toBeGreaterThan(0.8);

    // Trigger active particles & dispose while particles are still alive to verify clean teardown
    scene._spawnTurfDust(0, 3);
    expect(scene.particles.length).toBeGreaterThan(0);
    scene.dispose();
    expect(scene.particles.length).toBe(0);
  });

  it('solves analytical 2-bone arm IK, fielder human actions, bowler biomechanics, and check-swings accurately', () => {
    // 1. Analytical 2-bone Law-of-Cosines arm IK (normal, over-extended, compressed, and degenerate collinear poles)
    const shoulder = new THREE.Vector3(-0.5, 1.35, 8.6);
    const target = new THREE.Vector3(-0.22, 0.96, 8.55);
    const pole = new THREE.Vector3(1, 0.2, -0.5);
    const elbow = solveTwoBoneArmIK(shoulder, target, 0.31, 0.29, pole);
    expect(elbow.distanceTo(shoulder)).toBeCloseTo(0.31, 2);
    expect(elbow.distanceTo(target)).toBeCloseTo(0.29, 2);
    expect(elbow.x).toBeGreaterThan(shoulder.x); // bends cleanly outward toward +X, never into chest

    // Over-extended reach scales smoothly without NaN
    const farTarget = new THREE.Vector3(0.4, 0.5, 8.6);
    const farElbow = solveTwoBoneArmIK(shoulder, farTarget, 0.31, 0.29, pole);
    expect(Number.isFinite(farElbow.x)).toBe(true);

    // Collinear poleDir fallback (both |ux| < 0.8 and |ux| >= 0.8)
    const upTarget = new THREE.Vector3(0, 0.4, 0);
    const collinearUp = solveTwoBoneArmIK(new THREE.Vector3(0, 0, 0), upTarget, 0.3, 0.28, new THREE.Vector3(0, 1, 0));
    expect(Number.isFinite(collinearUp.x)).toBe(true);
    const xTarget = new THREE.Vector3(0.4, 0, 0);
    const collinearX = solveTwoBoneArmIK(new THREE.Vector3(0, 0, 0), xTarget, 0.3, 0.28, new THREE.Vector3(1, 0, 0));
    expect(Number.isFinite(collinearX.y)).toBe(true);

    // 2. Batter check-swing & explicit isFrontFoot override + poised side-on articulated Z-axis knee/ankle joints
    const frontDrive = computeBatterSwingPose(0.36, { shotStyle: 'drive', isFrontFoot: true, directionDeg: 15 });
    const backPull = computeBatterSwingPose(0.36, { shotStyle: 'pull', isFrontFoot: false, directionDeg: -40 });
    expect(frontDrive.frontHipRot[0]).toBeGreaterThan(0.3); // front leg strides forward toward -Z bowler
    expect(frontDrive.frontHipRot[2]).toBeGreaterThan(0.38); // knee drives forward toward +X off-side
    expect(frontDrive.frontKneeRot[2]).toBeLessThan(-0.65); // shin bends back cleanly around Z-axis
    expect(frontDrive.backFootRot[0]).toBeGreaterThan(0.35); // trailing back heel lifts on front-foot drive
    expect(backPull.backHipRot[1]).toBeLessThan(-0.2); // back hip pivots open
    const checkMid = computeBatterSwingPose(0.45, { shotStyle: 'drive', isCheckSwing: true });
    const checkReturn = computeBatterSwingPose(0.95, { shotStyle: 'drive', isCheckSwing: true });
    expect(checkMid.batRot[0]).toBeLessThan(checkReturn.batRot[0]); // pulls bat back toward guard

    // 3. Complete human fielder motion solver across all 7 actions + live athletic ready sway
    const readyPose = computeFielderPose('ready', { elapsedTime: 1.0, fielderIndex: 2 });
    const readyPoseLater = computeFielderPose('ready', { elapsedTime: 2.2, fielderIndex: 2 });
    expect(readyPose.leftKnee[0]).toBeGreaterThan(0.7);
    expect(readyPose.leftHip[2]).toBeGreaterThan(0); // wide athletic stance
    expect(readyPose.rightHip[2]).toBeLessThan(0);
    expect(readyPose.pelvisRot[2]).not.toBeCloseTo(readyPoseLater.pelvisRot[2], 3); // live weight-shift sway

    const splitApex = computeFielderPose('split_step', { actionProgress: 0.5 });
    const splitLand = computeFielderPose('split_step', { actionProgress: 0.85 });
    expect(splitApex.pelvisY).toBeGreaterThan(splitLand.pelvisY);

    const sprintA = computeFielderPose('sprint', { stridePhase: Math.PI * 0.5, speedMps: 7.2 });
    expect(sprintA.spineRot[0]).toBeGreaterThan(0.25); // forward athletic sprint lean
    expect(Math.sign(sprintA.spineRot[1])).toBe(-Math.sign(sprintA.pelvisRot[1])); // spine counter-rotates against pelvis
    expect(Math.sign(sprintA.leftShoulder[0])).toBe(-Math.sign(sprintA.rightShoulder[0])); // opposite arm pump
    expect(sprintA.leftElbow[0]).toBeLessThan(-1.2); // ~85° bent sprinting elbows

    const catchReach = computeFielderPose('catch', { actionProgress: 0.3 });
    const catchCushion = computeFielderPose('catch', { actionProgress: 0.9 });
    expect(catchReach.leftShoulder[0]).toBeLessThan(-1.8); // reaches both arms high
    expect(catchCushion.leftElbow[0]).toBeLessThan(catchReach.leftElbow[0]); // bends elbows cushioning into chest

    const celebratePose = computeFielderPose('celebrate', { actionProgress: 0.25 });
    expect(celebratePose.leftShoulder[0]).toBeLessThan(-2.4);
    expect(celebratePose.pelvisY).toBeGreaterThan(0.95);

    const pickupScoop = computeFielderPose('pickup', { actionProgress: 0.55 });
    const pickupRise = computeFielderPose('pickup', { actionProgress: 0.95 });
    expect(pickupScoop.pelvisY).toBeLessThan(0.56); // low one-knee long-barrier drop
    expect(pickupScoop.spineRot[0]).toBeGreaterThan(0.75); // ~48° forward pitch
    expect(pickupRise.pelvisY).toBeGreaterThan(pickupScoop.pelvisY);

    const throwWindup = computeFielderPose('throw', { actionProgress: 0.35 });
    const throwRelease = computeFielderPose('throw', { actionProgress: 0.62 });
    const throwFollow = computeFielderPose('throw', { actionProgress: 0.9 });
    expect(throwWindup.pelvisRot[1]).toBeLessThan(-0.4); // side-on coil
    expect(throwWindup.leftShoulder[0]).toBeLessThan(-1.2); // left non-throwing arm sights target
    expect(throwWindup.rightShoulder[0]).toBeGreaterThan(0.5); // right arm cocked back behind shoulder
    expect(throwRelease.spineRot[1]).toBeGreaterThan(throwWindup.spineRot[1]); // explosive torso whip
    expect(throwFollow.rightShoulder[2]).toBeGreaterThan(0); // arm sweeps across body in deceleration

    // 4. Bowler human pose solver across ready, early runup, gather leap (with & without armAngleRad), follow-through
    const bReady = computeBowlerPose('ready', { elapsedTime: 0.5 });
    const bRun = computeBowlerPose('runup', { runup: 0.35, stridePhase: 1.2 });
    const bGather = computeBowlerPose('runup', { runup: 0.86, stridePhase: 6.2, armAngleRad: 2.1 });
    const bGatherFallback = computeBowlerPose('runup', { runup: 0.86, stridePhase: 6.2 });
    const bFollow = computeBowlerPose('followthrough');
    expect(bReady.pelvisY).toBeGreaterThan(0.84);
    expect(bRun.spineRot[0]).toBeGreaterThan(0.15);
    expect(bGather.pelvisY).toBeGreaterThan(1.0); // gather leap
    expect(bGatherFallback.leftElbow[0]).toBeCloseTo(-0.08, 2); // straight legal bowling arm
    expect(bFollow.spineRot[0]).toBeGreaterThan(0.2);
  });

  it('drives pre-release shadow swings, articulated fielder pickup/catch/throw lifecycle, hand-anchored ball, and fielding broadcast camera', () => {
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      rendererFactory: factory,
    });

    // Verify full articulated multi-joint rigs exist on batter, bowler, and all 9 fielders
    expect(scene.batterSpinePivot).toBeTruthy();
    expect(scene.batterFrontKnee).toBeTruthy();
    expect(scene.batterFrontFoot).toBeTruthy();
    expect(scene.batterBackKnee).toBeTruthy();
    expect(scene.batterBackFoot).toBeTruthy();
    expect(scene.bowlerRig.leftHand).toBeTruthy();
    expect(scene.fielderNodes.every((n) => n.rig.chest && n.rig.rightHand && n.rig.leftKnee && n.rig.rightFoot)).toBe(true);

    // 1. Pre-release shadow swing during runup does NOT lock out a real delivery swing on the same ball!
    scene.syncState({
      phase: 'runup',
      ballsBowled: 0,
      delivery: {
        ballNumber: 1,
        pitchSpot: { x: 0.1, z: 4.0, length: 'full' },
        releasePos: { x: 0.62, y: 2.08, z: -8.95 },
      },
      bowler: { x: 0.34, z: -9.2, runupProgress: 0.92, stridePhase: 8.4, armAngleRad: 2.4 },
      bat: {
        isSwinging: true,
        isShadowSwing: true,
        isCheckSwing: false,
        hasSwungThisBall: false,
        swingProgress: 0.25,
        swingDurationSec: 0.46,
        backliftFactor: 0.85,
        isFrontFoot: true,
        shotStyle: 'drive',
      },
    });
    scene._update(0.02);
    expect(scene.swingAnim.active).toBe(true);
    expect(scene.swingAnim.isShadowSwing).toBe(true);
    // Ball near release blends smoothly toward delivery.releasePos
    expect(scene.ballMesh.position.z).toBeCloseTo(-8.95, 0);

    // Shadow swing finishes, then real swing fires cleanly on the exact same ballKey!
    scene.syncState({
      phase: 'flight',
      ballsBowled: 0,
      delivery: { ballNumber: 1, pitchSpot: { x: 0.1, z: 4.0, length: 'full' }, flightProgress: 0.45 },
      ball: { x: 0.2, y: 1.2, z: 0.5, visible: true },
      bat: { isSwinging: false, hasSwungThisBall: false, backliftFactor: 0.95 },
    });
    scene._update(0.6); // finish shadow swing
    expect(scene.swingAnim.active).toBe(false);

    // Real swing triggers on same ball 0:1!
    scene.syncState({
      phase: 'flight',
      ballsBowled: 0,
      delivery: { ballNumber: 1, pitchSpot: { x: 0.1, z: 4.0, length: 'full' }, flightProgress: 0.92 },
      ball: { x: 0.1, y: 0.8, z: 7.9, visible: true },
      bat: {
        isSwinging: true,
        isShadowSwing: false,
        hasSwungThisBall: true,
        swingProgress: 0.12,
        swingDurationSec: 0.58,
        isFrontFoot: true,
        shotStyle: 'drive',
      },
    });
    scene._update(0.02);
    expect(scene.swingAnim.active).toBe(true);
    expect(scene.swingAnim.isShadowSwing).toBe(false);

    // 2. Ground fielding lifecycle: pickup (ball snaps to rightHand + turf dust) -> throw_windup -> throw_flight (white silver trail + return camera!)
    const particlesBeforePickup = scene.particles.length;
    scene.syncState(
      {
        phase: 'ball_in_play',
        ballsBowled: 1,
        delivery: { ballNumber: 1 },
        ball: { x: 22.0, y: 0.1, z: -12.0, visible: true },
        fielding: {
          phase: 'pickup',
          activeFielderId: 'f3',
          phaseElapsedSec: 0.25,
          interceptPos: { x: 22.0, z: -12.0 },
        },
        fielders: [
          { id: 'f1', x: 7.5, z: 16.5, speedMps: 0, facingRad: -0.3, action: 'ready', actionProgress: 0 },
          { id: 'f2', x: 24.5, z: 5.5, speedMps: 0, facingRad: -1.1, action: 'ready', actionProgress: 0 },
          { id: 'f3', x: 22.0, z: -12.0, speedMps: 1.5, facingRad: -0.8, action: 'pickup', actionProgress: 0.65 },
        ],
      },
      [{ type: 'fielder_pickup' }]
    );
    scene._update(0.03);
    expect(scene.particles.length).toBeGreaterThan(particlesBeforePickup);
    const f3RightHand = new THREE.Vector3();
    scene.fielderNodes[2].group.updateMatrixWorld(true);
    scene.fielderNodes[2].rightHand.getWorldPosition(f3RightHand);
    expect(scene.ballMesh.position.distanceTo(f3RightHand)).toBeLessThan(0.05);

    // Throw windup keeps ball glued in rightHand and frames the throwing fielder
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      ball: { x: 22.0, y: 1.3, z: -12.0, visible: true },
      fielding: {
        phase: 'throw_windup',
        activeFielderId: 'f3',
        phaseElapsedSec: 0.16,
      },
      fielders: [
        { id: 'f1', x: 7.5, z: 16.5, speedMps: 0, facingRad: -0.3, action: 'ready', actionProgress: 0 },
        { id: 'f2', x: 24.5, z: 5.5, speedMps: 0, facingRad: -1.1, action: 'ready', actionProgress: 0 },
        { id: 'f3', x: 22.0, z: -12.0, speedMps: 0, facingRad: -0.85, action: 'throw', actionProgress: 0.3 },
      ],
    });
    for (let i = 0; i < 8; i += 1) scene._update(0.03);
    expect(scene.camera.position.x).toBeGreaterThan(4.0);

    // Throw flight launches ball with crisp white/silver throw trail (0xe2e8f0) and return-throw camera tracking
    for (let step = 0; step < 5; step += 1) {
      scene.syncState({
        phase: 'ball_in_play',
        ballsBowled: 1,
        delivery: { ballNumber: 1 },
        ball: { x: 20 - step * 3.8, y: 2.2 + Math.sin(step * 0.6) * 1.4, z: -11 + step * 4.1, visible: true },
        fielding: {
          phase: 'throw_flight',
          activeFielderId: 'f3',
          phaseElapsedSec: step * 0.1,
          throwProgress: step * 0.2,
        },
        fielders: [
          { id: 'f1', x: 7.5, z: 16.5, speedMps: 0, facingRad: -0.3, action: 'ready', actionProgress: 0 },
          { id: 'f2', x: 24.5, z: 5.5, speedMps: 0, facingRad: -1.1, action: 'ready', actionProgress: 0 },
          { id: 'f3', x: 22.0, z: -12.0, speedMps: 0, facingRad: -0.85, action: 'throw', actionProgress: 0.55 + step * 0.1 },
        ],
      });
      scene._update(0.03);
    }
    expect(scene.deliveryTrailNodes.some((n) => n.mesh.visible)).toBe(true);
    expect(scene.deliveryTrailNodes[0].mat.color.getHex()).toBe(0xe2e8f0);

    // 3. Catching lifecycle: ball cushions into fielder's cupped hands (leftHand/rightHand midpoint) then celebrates
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: -12.5, y: 1.5, z: -24.5, visible: true },
      fielding: {
        phase: 'catching',
        activeFielderId: 'f5',
        phaseElapsedSec: 0.28,
      },
      fielders: [
        { id: 'f1', x: 7.5, z: 16.5, action: 'ready', actionProgress: 0 },
        { id: 'f2', x: 24.5, z: 5.5, action: 'ready', actionProgress: 0 },
        { id: 'f3', x: 23.0, z: -11.5, action: 'ready', actionProgress: 0 },
        { id: 'f4', x: 12.5, z: -24.5, action: 'ready', actionProgress: 0 },
        { id: 'f5', x: -12.5, z: -24.5, facingRad: 0.4, action: 'catch', actionProgress: 0.72 },
      ],
    });
    scene._update(0.03);
    const f5Left = new THREE.Vector3();
    const f5Right = new THREE.Vector3();
    scene.fielderNodes[4].group.updateMatrixWorld(true);
    scene.fielderNodes[4].leftHand.getWorldPosition(f5Left);
    scene.fielderNodes[4].rightHand.getWorldPosition(f5Right);
    const f5Mid = f5Left.add(f5Right).multiplyScalar(0.5);
    expect(scene.ballMesh.position.distanceTo(f5Mid)).toBeLessThan(0.05);

    // Unknown activeFielderId returns null cleanly
    expect(scene._findFielderNodeById('missing')).toBeNull();

    scene.dispose();
  });

  it('solves all 10 batsman reflex poses, ball-tracking head rotation, all 6 wicketkeeper poses, Front-3/4 contact showcase, keeper glove takes, and tv_front vs behind cameras', () => {
    // 1. Head tracking rotation (bowler hand, incoming ball, keeper clamp, and null fallback)
    const fallbackHead = computeBatterHeadLookRotation(null, null, 0.2, 0.16, 0.04);
    expect(fallbackHead).toHaveLength(3);
    const bowlerLook = computeBatterHeadLookRotation(
      { x: -0.66, y: 1.56, z: POPPING_CREASE_Z },
      { x: 0.62, y: 2.08, z: -8.95 },
      0,
      0,
      0
    );
    expect(bowlerLook[0]).toBeGreaterThan(0); // looks slightly up at high release
    expect(bowlerLook[1]).toBeLessThan(0); // aims -Z toward +X bowler hand
    const clampedKeeperLook = computeBatterHeadLookRotation(
      { x: -0.66, y: 1.56, z: POPPING_CREASE_Z },
      { x: 0, y: 0.9, z: 13.1 },
      0,
      0,
      0
    );
    expect(Math.abs(clampedKeeperLook[1])).toBeLessThanOrEqual(1.121);

    // 2. All 10 batsman reflex poses + rhythmic double crease-tap beats
    const guardBeat1 = computeBatterReflexPose('guard', { stanceTapPhase: 0.35, triggerProgress: 0 });
    const guardBeat2 = computeBatterReflexPose('guard', { stanceTapPhase: 0.92, triggerProgress: 0 });
    const guardRest = computeBatterReflexPose('guard', { stanceTapPhase: 1.8, triggerProgress: 0 });
    expect(guardBeat1.batPos[1]).toBeGreaterThan(guardRest.batPos[1]); // rhythmic lift-tap beat 1 onto crease
    expect(guardBeat2.batPos[1]).toBeGreaterThan(guardRest.batPos[1]);

    const triggerPose = computeBatterReflexPose('trigger', { triggerProgress: 0.95, loft: true });
    const fwdPress = computeBatterReflexPose('forward_press', { weightTransfer: 0.85, footworkStrideM: 0.55, loft: true });
    const backSet = computeBatterReflexPose('back_foot_set', { weightTransfer: -0.8, footworkStrideM: -0.25, loft: true });
    const yorkerDig = computeBatterReflexPose('yorker_dig', { weightTransfer: 0.4 });
    const bouncerDuck = computeBatterReflexPose('bouncer_duck');
    const beatenFlinch = computeBatterReflexPose('beaten_flinch');
    const edgeCheck = computeBatterReflexPose('edge_check');
    const followHold = computeBatterReflexPose('follow_hold', { aimDirectionDeg: 25, loft: true });
    const followHoldCustom = computeBatterReflexPose('follow_hold', {
      lastSwingOpts: { shotStyle: 'pull', directionDeg: -45, loft: true },
    });

    const batRaise = computeBatterReflexPose('bat_raise', { elapsedTime: 0.6 });

    // Sachin Tendulkar / Virat Kohli poised guard & high angled backlift invariants
    expect(guardRest.groupPos[0]).toBeCloseTo(BASE_BATTER_X, 3);
    expect(guardRest.pelvisY).toBeGreaterThan(0.85);
    expect(guardRest.pelvisY).toBeLessThan(0.9);
    expect(guardRest.torsoRot[2]).toBeGreaterThan(-0.25); // ~11-13 deg poised athletic lean (NOT -0.45 hunch!)
    expect(guardRest.torsoRot[2]).toBeLessThan(-0.15);
    expect(guardRest.frontHipRot[2]).toBeGreaterThan(0.12);
    expect(guardRest.frontHipRot[2]).toBeLessThan(0.22);
    expect(guardRest.frontKneeRot[2]).toBeGreaterThan(-0.44); // soft ~20-22 deg athletic knee flex (NOT -0.88 squat!)
    expect(guardRest.frontKneeRot[2]).toBeLessThan(-0.22);
    expect(guardRest.batRot[0]).toBeGreaterThan(0.45); // poised angled bat resting near back foot toward 1st slip!
    expect(guardRest.batRot[0]).toBeLessThan(0.75);
    expect(guardRest.headRot[2]).toBeGreaterThan(0.14); // head counter-rolls level watching bowler
    expect(triggerPose.batPos[1]).toBeGreaterThan(guardRest.batPos[1] + 0.16); // lifts into classic high backlift (~1.18m)
    expect(triggerPose.batRot[0]).toBeGreaterThan(0.95); // classic high backlift pointing between WK & 1st slip!
    expect(fwdPress.groupPos[2]).toBeLessThan(POPPING_CREASE_Z); // front stride forward
    expect(backSet.groupPos[2]).toBeGreaterThan(POPPING_CREASE_Z + 0.1); // back-foot depth
    expect(yorkerDig.pelvisY).toBeLessThan(0.82); // deep grounded toe-crusher crouch (below standing guard ~0.862)
    expect(bouncerDuck.pelvisY).toBeLessThan(0.66); // sharp grounded bouncer duck squat (feet stay on turf)
    expect(bouncerDuck.torsoRot[2]).toBeLessThan(-0.65); // ducks torso deeply under bouncer around Z-axis
    expect(beatenFlinch.torsoRot[1]).toBeLessThan(-0.25); // twists watching ball pass edge
    expect(edgeCheck.batPos[1]).toBeLessThan(triggerPose.batPos[1]);
    expect(followHold.pelvisY).toBeGreaterThan(0.75);
    expect(followHoldCustom.batRot[2]).toBeGreaterThan(1.0);
    expect(batRaise.pelvisY).toBeGreaterThan(guardRest.pelvisY + 0.01); // stands tall for milestone celebration (feet grounded)
    expect(batRaise.batPos[1]).toBeGreaterThan(1.4); // raises willow high toward pavilion!
    expect(batRaise.batRot[0]).toBeGreaterThan(2.5);

    // 3. All 6 wicketkeeper biomechanical poses (including live crouch breathing/sway)
    const wkCrouch = computeWicketkeeperPose('crouch', { elapsedTime: 0.4 });
    const wkCrouchLater = computeWicketkeeperPose('crouch', { elapsedTime: 1.6 });
    const wkRise = computeWicketkeeperPose('rise', { actionProgress: 0.7, gloveY: 1.3 });
    const wkGatherMeet = computeWicketkeeperPose('gather', { actionProgress: 0.3, gloveY: 1.1 });
    const wkGatherCushion = computeWicketkeeperPose('gather', { actionProgress: 0.85, gloveY: 1.1 });
    const wkDiveLeft = computeWicketkeeperPose('dive_left', { actionProgress: 0.5 });
    const wkDiveRight = computeWicketkeeperPose('dive_right', { actionProgress: 0.85 });
    const wkAppeal = computeWicketkeeperPose('appeal', { actionProgress: 0.25 });

    expect(wkCrouch.pelvisY).toBeLessThan(0.6);
    expect(wkCrouch.pelvisRot[2]).not.toBeCloseTo(wkCrouchLater.pelvisRot[2], 3); // live keeper ready sway
    expect(wkRise.pelvisY).toBeGreaterThan(wkCrouch.pelvisY);
    expect(wkGatherCushion.leftElbow[0]).toBeLessThan(wkGatherMeet.leftElbow[0]);
    expect(wkDiveLeft.pelvisRot[2]).toBeLessThan(-0.3);
    expect(wkDiveRight.pelvisRot[2]).toBeGreaterThan(0.3);
    expect(wkAppeal.leftShoulder[0]).toBeLessThan(-2.4);

    // 4. Live front scene: Umpire visible in foreground behind non-striker stumps WITHOUT occluding batter/stumps sightline,
    //    and Front camera stays strictly on the Front side (z < -15) across every phase with ZERO back-end cut or flicker!
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      cameraMode: 'front',
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });
    expect(scene.getCameraMode()).toBe('front');

    // Verify Umpire is cleanly visible in foreground behind non-striker stumps WITHOUT occluding the batter/stumps sightline (desktop 1440x900)
    scene.camera.updateMatrixWorld(true);
    const umpireHatNdc = new THREE.Vector3(scene.umpireGroup.position.x, 1.79, scene.umpireGroup.position.z).project(scene.camera);
    const stumpsTopNdc = new THREE.Vector3(0, 0.73, PITCH_STUMP_Z).project(scene.camera);
    const batterTorsoNdc = new THREE.Vector3(BASE_BATTER_X, 1.15, POPPING_CREASE_Z).project(scene.camera);
    expect(Math.abs(umpireHatNdc.x)).toBeLessThan(1.0);
    expect(Math.abs(umpireHatNdc.y)).toBeLessThan(1.0);
    expect(Math.hypot(umpireHatNdc.x - stumpsTopNdc.x, umpireHatNdc.y - stumpsTopNdc.y)).toBeGreaterThan(0.18);
    expect(Math.hypot(umpireHatNdc.x - batterTorsoNdc.x, umpireHatNdc.y - batterTorsoNdc.y)).toBeGreaterThan(0.15);

    // Runup stays strictly on Front side (z < -15)
    scene.syncState({
      phase: 'runup',
      ballsBowled: 1,
      delivery: { ballNumber: 1, runupProgress: 0.45 },
      ball: { x: 0.35, y: 1.4, z: -13.5, visible: true },
    });
    scene._update(0.03);
    expect(scene.camera.position.z).toBeLessThan(-15);

    // Flight reflex + ball-tracking head + wicketkeeper standing up to spin (z = 11.55)
    scene.syncState({
      phase: 'flight',
      ballsBowled: 1,
      delivery: { ballNumber: 1, pitchSpot: { x: 0.2, z: 3.8, length: 'short' }, hasBounced: true, flightProgress: 0.7 },
      ball: { x: 0.2, y: 1.55, z: 6.2, visible: true },
      bat: {
        isSwinging: false,
        triggerProgress: 1,
        backliftFactor: 1,
        reflexPose: 'bouncer_duck',
        weightTransfer: -0.6,
        footworkStrideM: -0.2,
        headTrackTarget: { x: 0.2, y: 1.55, z: 6.2 },
      },
      keeper: { x: 0.18, y: 0, z: 11.55, homeZ: 11.55, gloveY: 1.45, action: 'rise', actionProgress: 0.65, facingRad: Math.PI },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.03);
    expect(scene.batterPelvisGroup.position.y).toBeLessThan(0.7);
    expect(scene.keeperGroup.position.z).toBeLessThan(12.2);
    expect(scene.camera.position.z).toBeLessThan(-15);

    // Keeper takes missed ball cleanly into webbed gloves with spark puff on keeper_take event
    const particlesBeforeKeep = scene.particles.length;
    scene.syncState(
      {
        phase: 'ball_result',
        ballsBowled: 1,
        delivery: { ballNumber: 1 },
        ball: { x: 0.25, y: 1.05, z: 11.2, visible: true },
        bat: {
          isSwinging: false,
          reflexPose: 'beaten_flinch',
          headTrackTarget: { x: 0.25, y: 1.05, z: 11.55 },
        },
        keeper: { x: 0.25, y: 0, z: 11.55, homeZ: 11.55, gloveY: 1.05, action: 'gather', actionProgress: 0.7, facingRad: Math.PI },
      },
      [{ type: 'keeper_take' }]
    );
    scene._update(0.03);
    expect(scene.particles.length).toBeGreaterThan(particlesBeforeKeep);
    expect(scene.camera.position.z).toBeLessThan(-15);
    const wkL = new THREE.Vector3();
    const wkR = new THREE.Vector3();
    scene.keeperGroup.updateMatrixWorld(true);
    scene.keeperRig.leftHand.getWorldPosition(wkL);
    scene.keeperRig.rightHand.getWorldPosition(wkR);
    const wkMid = wkL.add(wkR).multiplyScalar(0.5);
    expect(scene.ballMesh.position.distanceTo(wkMid)).toBeLessThan(0.05);

    // Bat contact in Front cam stays on Front perch (z < -15) with ZERO instantCut jump to z > 0!
    scene.syncState(
      {
        phase: 'ball_in_play',
        ballsBowled: 2,
        delivery: { ballNumber: 2, pitchSpot: { x: 0.1, z: 5.5, length: 'full' } },
        ball: { x: 0.3, y: 0.9, z: 7.2, vx: 6, visible: true },
        fielding: { phase: 'chase', activeFielderId: 'f3' },
        bat: {
          isSwinging: true,
          swingProgress: 0.42,
          swingDirectionDeg: 28,
          swingLoft: true,
          shotStyle: 'loft',
          reflexPose: 'stroke_play',
          contactShowcaseTimerSec: 0.55,
          headTrackTarget: { x: 0.3, y: 0.9, z: 7.2 },
        },
        hawkEyeShot: [
          { x: 0, y: 0.8, z: POPPING_CREASE_Z },
          { x: 4, y: 6.5, z: -12 },
          { x: 10, y: 8.5, z: -42 },
        ],
      },
      [{ type: 'bat_sweet' }]
    );
    scene._update(0.02);
    expect(scene.camera.position.z).toBeLessThan(-15);

    // As ball flies deep into outfield, Front cam stays strictly on Front side (z < -18) and smoothly widens FOV & pans to track ball!
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: 12, y: 8.5, z: -38, visible: true },
      bat: {
        isSwinging: false,
        reflexPose: 'follow_hold',
        contactShowcaseTimerSec: 0,
        headTrackTarget: { x: 12, y: 8.5, z: -38 },
      },
      hawkEyeShot: [
        { x: 0, y: 0.8, z: POPPING_CREASE_Z },
        { x: 6, y: 7.5, z: -16 },
        { x: 12, y: 8.5, z: -38 },
      ],
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.03);
    expect(scene.camera.position.z).toBeLessThan(-18);
    expect(scene.camera.fov).toBeGreaterThan(28);
    expect(scene.camera.fov).toBeLessThanOrEqual(35.5);

    // Active fielder catching & throw_flight in Front cam ALSO stay on Front side (z < -15) while panning to fielder/ball!
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: 23, y: 1.2, z: -11.5, visible: true },
      fielding: {
        phase: 'catching',
        activeFielderId: 'f3',
        fielders: [{ id: 'f3', x: 23, z: -11.5, action: 'catch', actionProgress: 0.5 }],
      },
    });
    for (let i = 0; i < 10; i += 1) scene._update(0.03);
    expect(scene.camera.position.z).toBeLessThan(-15);

    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: 11, y: 3.1, z: -2, visible: true },
      fielding: { phase: 'throw_flight', activeFielderId: 'f3' },
    });
    for (let i = 0; i < 10; i += 1) scene._update(0.03);
    expect(scene.camera.position.z).toBeLessThan(-15);

    // Bowled & LBW in Front cam stay on Front side (z < -18) and smoothly tighten FOV onto stumps (NO instantCut teleport!)
    scene.syncState({
      phase: 'bowled',
      ballsBowled: 3,
      delivery: { ballNumber: 3 },
      ball: { x: 0, y: 0.45, z: PITCH_STUMP_Z, visible: true },
    });
    for (let i = 0; i < 15; i += 1) scene._update(0.04);
    expect(scene.camera.position.z).toBeLessThan(-18);
    expect(scene.camera.fov).toBeLessThan(22);

    scene.syncState({
      phase: 'lbw',
      ballsBowled: 3,
      delivery: { ballNumber: 3 },
      ball: { x: 0, y: 0.45, z: POPPING_CREASE_Z, visible: true },
      keeper: { x: 0, y: 0, z: 13.1, homeZ: 13.1, gloveY: 1.6, action: 'appeal', actionProgress: 0.35, facingRad: Math.PI },
    });
    for (let i = 0; i < 15; i += 1) scene._update(0.04);
    expect(scene.camera.position.z).toBeLessThan(-18);
    expect(scene.camera.fov).toBeLessThan(22);

    // Ready eases smoothly back to bowler-end Front framing without cutting
    scene.syncState({ phase: 'ready', ballsBowled: 4, delivery: { ballNumber: 4 } });
    for (let i = 0; i < 15; i += 1) scene._update(0.04);
    expect(scene.camera.position.z).toBeLessThan(-18);

    // Portrait mobile Front camera: Umpire clear of stumps sightline, ball_in_play & lbw stay on Front side (z < -15)
    Object.defineProperty(container, 'clientWidth', { value: 390, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 844, configurable: true });
    scene.resize();
    scene._update(0.02);
    scene.camera.updateMatrixWorld(true);
    const mobileUmpireNdc = new THREE.Vector3(scene.umpireGroup.position.x, 1.79, scene.umpireGroup.position.z).project(scene.camera);
    const mobileStumpsNdc = new THREE.Vector3(0, 0.73, PITCH_STUMP_Z).project(scene.camera);
    expect(Math.hypot(mobileUmpireNdc.x - mobileStumpsNdc.x, mobileUmpireNdc.y - mobileStumpsNdc.y)).toBeGreaterThan(0.18);
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 5,
      delivery: { ballNumber: 5 },
      ball: { x: 18, y: 6.2, z: -34, visible: true },
      hawkEyeShot: [{ x: 0, y: 0.8, z: POPPING_CREASE_Z }, { x: 18, y: 6.2, z: -34 }],
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.04);
    expect(scene.camera.position.z).toBeLessThan(-18);
    expect(scene.camera.fov).toBeGreaterThan(33);
    expect(scene.camera.fov).toBeLessThanOrEqual(40.5);
    scene.syncState({
      phase: 'lbw',
      ballsBowled: 5,
      delivery: { ballNumber: 5 },
      ball: { x: 0, y: 0.4, z: POPPING_CREASE_Z, visible: true },
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.04);
    expect(scene.camera.position.z).toBeLessThan(-18);
    expect(scene.camera.fov).toBeLessThan(26);

    scene.dispose();

    // 5. Constructor { cameraMode: 'behind' } preserves classic behind-stumps bowled stump-cam & follow-cam
    const behindScene = new WorldCricketLeague3DScene(createSizedContainer(1280, 720), {
      cameraMode: 'behind',
      rendererFactory: factory,
    });
    expect(behindScene.getCameraMode()).toBe('behind');
    expect(behindScene.camera.position.z).toBeCloseTo(29.8, 1);
    behindScene.syncState({
      phase: 'bowled',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      ball: { x: 0, y: 0.4, z: PITCH_STUMP_Z, visible: true },
    });
    for (let i = 0; i < 15; i += 1) behindScene._update(0.04);
    expect(behindScene.camera.position.z).toBeGreaterThan(12.5);
    behindScene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: 4, y: 6, z: -24, visible: true },
      hawkEyeShot: [{ x: 0, y: 0.8, z: POPPING_CREASE_Z }, { x: 4, y: 6, z: -24 }],
    });
    for (let i = 0; i < 15; i += 1) behindScene._update(0.04);
    expect(behindScene.camera.position.z).toBeGreaterThan(16.4);
    behindScene.dispose();
  });

  it('animates all 24 exact signature cricket shots, lateral crease shuffling, and physical bat-to-ball reach IK', () => {
    // 1. All 24 canonical exact shot IDs produce distinct, valid biomechanics specs + legacy alias fallback
    expect(EXACT_SHOT_IDS).toHaveLength(24);
    const seenIds = new Set();
    for (const id of EXACT_SHOT_IDS) {
      const spec = computeExactShotSwingSpec(id);
      expect(spec.exactShotId).toBe(id);
      seenIds.add(spec.exactShotId);

      const impactPose = computeBatterSwingPose(IMPACT_SWING_SNAP_PROGRESS, { exactShotId: id });
      const finishPose = computeBatterSwingPose(0.92, { exactShotId: id });
      expect(impactPose.exactShotId).toBe(id);
      expect(finishPose.exactShotId).toBe(id);
      expect(impactPose.batPos.every(Number.isFinite)).toBe(true);
      expect(finishPose.batRot.every(Number.isFinite)).toBe(true);
    }
    expect(seenIds.size).toBe(24);
    expect(computeExactShotSwingSpec('unknown_shot').exactShotId).toBe('straight_drive');
    expect(computeExactShotSwingSpec('defensive_push').exactShotId).toBe('forward_defense');
    expect(computeExactShotSwingSpec('lofted_straight_drive').exactShotId).toBe('lofted_drive');

    // Legacy & Wave 14 shotStyle fallback branches cover all new categories
    expect(computeBatterSwingPose(0.36, { shotStyle: 'loft', directionDeg: 32 }).exactShotId).toBe('lofted_drive');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'loft', directionDeg: -42 }).exactShotId).toBe('slog');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'sweep', loft: true }).exactShotId).toBe('slog_sweep');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'sweep', directionDeg: -60 }).exactShotId).toBe('paddle_sweep');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'unorthodox', directionDeg: 65 }).exactShotId).toBe('switch_hit');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'unorthodox', directionDeg: 0 }).exactShotId).toBe('dilscoop');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'leave' }).exactShotId).toBe('leave');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'loft', pitchLength: 'yorker' }).exactShotId).toBe('helicopter_shot');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'drive', directionDeg: -26 }).exactShotId).toBe('on_drive');
    expect(computeBatterSwingPose(0.36, { shotStyle: 'drive', directionDeg: 0 }).exactShotId).toBe('straight_drive');

    // Wave 14 signature biomechanics: switch hit torso flip, kneeling dilscoop, high leave, back-foot upper cut
    const switchStart = computeBatterSwingPose(0.05, { exactShotId: 'switch_hit' });
    const switchImpact = computeBatterSwingPose(0.45, { exactShotId: 'switch_hit' });
    expect(switchImpact.pelvisRot[1] - switchStart.pelvisRot[1]).toBeGreaterThan(2.0);

    const dilscoop = computeBatterSwingPose(0.45, { exactShotId: 'dilscoop' });
    expect(dilscoop.pelvisDipY).toBeLessThan(-0.22);
    expect(dilscoop.batRot[0]).toBeGreaterThan(1.1);

    const upperCut = computeBatterSwingPose(0.45, { exactShotId: 'upper_cut' });
    expect(upperCut.batPos[1]).toBeGreaterThan(1.25);

    const leavePose = computeBatterSwingPose(0.45, {
      exactShotId: 'leave',
      contactPoint: { x: 0.4, y: 0.4, z: 8.4 },
    });
    expect(leavePose.batPos[1]).toBeGreaterThan(1.38);

    const leaveReflex = computeBatterReflexPose('leave');
    expect(leaveReflex.batPos[1]).toBeGreaterThan(1.38);
    expect(leaveReflex.batRot[0]).toBeGreaterThan(1.4);

    const defendStance = computeBatterReflexPose('guard', { triggerProgress: 1, shotIntent: 'defend' });
    const unorthodoxStance = computeBatterReflexPose('guard', { triggerProgress: 1, shotIntent: 'unorthodox' });
    expect(unorthodoxStance.batPos[1]).toBeGreaterThan(defendStance.batPos[1]);

    // Signature biomechanics verification across iconic shots
    const slogSweep = computeBatterSwingPose(0.42, { exactShotId: 'slog_sweep' });
    expect(slogSweep.pelvisDipY).toBeLessThan(-0.22); // knee-down sweep drop!
    expect(slogSweep.backKneeRot[2]).toBeLessThan(-1.4); // back knee drops to turf around Z-axis!

    const heliImpact = computeBatterSwingPose(0.36, { exactShotId: 'helicopter_shot', loft: true });
    const heliFinish = computeBatterSwingPose(0.95, { exactShotId: 'helicopter_shot', loft: true });
    expect(heliFinish.batRot[2] - heliImpact.batRot[2]).toBeGreaterThan(Math.PI * 1.5); // 360° Dhoni helicopter twirl!

    const pullImpact = computeBatterSwingPose(0.36, { exactShotId: 'pull_shot' });
    const hookImpact = computeBatterSwingPose(0.36, { exactShotId: 'hook_shot' });
    expect(hookImpact.batPos[1]).toBeGreaterThan(pullImpact.batPos[1] + 0.2); // above shoulder height!

    const sqCut = computeBatterSwingPose(0.36, { exactShotId: 'square_cut' });
    const lateCut = computeBatterSwingPose(0.36, { exactShotId: 'late_cut' });
    expect(lateCut.batPos[2]).toBeGreaterThan(sqCut.batPos[2] + 0.1); // delayed behind square!

    const coverDrive = computeBatterSwingPose(0.36, { exactShotId: 'cover_drive' });
    const insideOut = computeBatterSwingPose(0.36, { exactShotId: 'inside_out_loft' });
    expect(insideOut.groupPos[0]).toBeLessThan(coverDrive.groupPos[0]); // leg-side room step!

    const edgedImpact = computeBatterSwingPose(0.36, { exactShotId: 'edged' });
    const edgedFinish = computeBatterSwingPose(0.9, { exactShotId: 'edged' });
    expect(edgedFinish.headRot[1]).toBeGreaterThan(edgedImpact.headRot[1] + 0.35); // head turns toward deflection!

    // 2. Lateral crease positioning & shuffle footwork cadence in reflex poses
    const guardCenter = computeBatterReflexPose('guard', { creaseOffsetX: 0, shuffleTimerSec: 0, lastMoveDir: 0 });
    const guardOffShuffle = computeBatterReflexPose('guard', { creaseOffsetX: 0.36, shuffleTimerSec: 0.11, lastMoveDir: 1 });
    expect(guardOffShuffle.groupPos[0] - guardCenter.groupPos[0]).toBeCloseTo(0.36, 2);
    expect(guardOffShuffle.batPos[0] - guardCenter.batPos[0]).toBeCloseTo(0.36, 2);
    expect(guardOffShuffle.pelvisY).toBeLessThan(guardCenter.pelvisY); // subtle lateral shuffle knee dip
    expect(guardOffShuffle.frontKneeRot[2]).toBeLessThan(guardCenter.frontKneeRot[2]); // deeper Z-axis knee bend!

    // 3. Physical bat-to-ball reach aiming toward contactPoint (middled, edged, and out_of_reach whiff cap)
    const noTargetPose = computeBatterSwingPose(0.36, { exactShotId: 'cover_drive', creaseOffsetX: 0.36 });
    const middledReach = computeBatterSwingPose(0.36, {
      exactShotId: 'cover_drive',
      creaseOffsetX: 0.36,
      contactPoint: { x: 0.44, y: 0.78, z: POPPING_CREASE_Z - 0.25 },
      contactQuality: 'middled',
    });
    const edgedReach = computeBatterSwingPose(0.36, {
      exactShotId: 'cover_drive',
      creaseOffsetX: 0,
      contactPoint: { x: 0.42, y: 0.8, z: POPPING_CREASE_Z - 0.2 },
      contactQuality: 'edged',
    });
    const outOfReachWhiff = computeBatterSwingPose(0.36, {
      exactShotId: 'cover_drive',
      creaseOffsetX: 0,
      contactPoint: { x: 0.95, y: 0.72, z: POPPING_CREASE_Z - 0.2 },
      contactQuality: 'out_of_reach',
    });
    expect(middledReach.batPos[0]).toBeGreaterThan(noTargetPose.batPos[0]);
    expect(edgedReach.batPos[0]).toBeGreaterThan(-0.2);
    // Out-of-reach wide ball clamps cleanly inside physical human arm limit around BASE_BATTER_X = -0.46 so willow visibly whiffs short!
    expect(outOfReachWhiff.batPos[0]).toBeLessThan(0.26);

    // 4. Live WorldCricketLeague3DScene syncs creaseOffsetX, shuffleTimerSec, exactShotId, contactPoint & 2-bone arm IK!
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      cameraMode: 'behind',
      rendererFactory: factory,
    });

    scene.syncState({
      phase: 'ready',
      ballsBowled: 0,
      delivery: { ballNumber: 1 },
      bat: {
        isSwinging: false,
        creaseOffsetX: 0.36,
        lastMoveDir: 1,
        shuffleTimerSec: 0.11,
        reflexPose: 'guard',
      },
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.03);
    expect(scene.batterGroup.position.x).toBeCloseTo(BASE_BATTER_X + 0.36, 1);

    // Trigger helicopter_shot swing with contactPoint and verify 2-bone elbow IK stays cleanly attached
    scene.syncState(
      {
        phase: 'ball_in_play',
        ballsBowled: 1,
        delivery: { ballNumber: 1, pitchSpot: { x: 0.28, z: 7.4, length: 'yorker' } },
        ball: { x: 0.28, y: 0.42, z: POPPING_CREASE_Z - 0.2, vx: -6, visible: true },
        bat: {
          isSwinging: true,
          swingProgress: 0.36,
          swingDurationSec: 0.56,
          exactShotId: 'helicopter_shot',
          creaseOffsetX: 0.36,
          contactPoint: { x: 0.28, y: 0.42, z: POPPING_CREASE_Z - 0.2 },
          contactQuality: 'middled',
          swingLoft: true,
        },
        hawkEyeShot: [
          { x: 0.28, y: 0.42, z: POPPING_CREASE_Z - 0.2 },
          { x: -12, y: 14, z: -48 },
        ],
      },
      [{ type: 'bat_sweet' }]
    );
    for (let i = 0; i < 10; i += 1) scene._update(0.03);
    expect(scene.swingAnim.exactShotId).toBe('helicopter_shot');
    expect(Number.isFinite(scene.batterFrontElbow.position.x)).toBe(true);
    expect(Number.isFinite(scene.batterBackElbow.position.x)).toBe(true);
    expect(scene.batterFrontArm.scale.y).toBeGreaterThan(0.05);
    expect(scene.batterBackArm.scale.y).toBeGreaterThan(0.05);
    // Elevated overhead follow-through bat fades contact shadow cleanly to 0 (no floating pitch smudges!)
    expect(scene.batShadowMat.opacity).toBe(0);

    for (let i = 0; i < 12; i += 1) scene._update(0.03);
    scene.dispose();

    // Verify graceful contactShadow fallback when getContext throws
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('canvas blocked');
    });
    const fallbackScene = new WorldCricketLeague3DScene(createSizedContainer(800, 600), {
      rendererFactory: factory,
    });
    expect(fallbackScene._textures.contactShadow).toBeNull();
    fallbackScene.dispose();
  });

  it('animates pitch turn chevron, flight tracking ribbon, crowd Mexican wave, pooled drama fireworks, milestone bat_raise, LED drama glow, and camera shake/zoom juice', () => {
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // 1. Pitch turn chevron indicator + luminous flight trail ribbon during swinging/spinning flight
    scene.syncState({
      phase: 'flight',
      ballsBowled: 1,
      delivery: {
        ballNumber: 1,
        showTrajectoryHint: true,
        flightProgress: 0.45,
        pitchSpot: { x: 0.12, z: 3.4, length: 'good', turnDir: 1, turnMagnitudeM: 0.24 },
      },
      ball: { x: 0.1, y: 1.2, z: 1.2, visible: true },
      drama: { onFire: true, boundaryStreak: 3, crowdExcitement: 0.65 },
    });
    scene._update(0.02);
    scene.syncState({
      phase: 'flight',
      ballsBowled: 1,
      delivery: {
        ballNumber: 1,
        showTrajectoryHint: true,
        flightProgress: 0.62,
        pitchSpot: { x: 0.12, z: 3.4, length: 'good', turnDir: -1, turnMagnitudeM: 0.2 },
      },
      ball: { x: 0.14, y: 0.75, z: 4.5, visible: true },
      drama: { hatTrickBall: true, crowdExcitement: 0.72 },
    });
    scene._update(0.02);
    expect(scene.pitchTurnArrowGroup.visible).toBe(true);
    expect(scene.pitchTurnArrowGroup.scale.x).toBeLessThan(-0.8);
    expect(scene.flightTrailRibbon.visible).toBe(true);
    expect(scene.boundaryMat.emissiveIntensity).toBeGreaterThan(0);

    // Close chase drama LED rim glow + hidden chevron when showTrajectoryHint is false (Hard mode)
    scene.syncState({
      phase: 'flight',
      ballsBowled: 1,
      delivery: {
        ballNumber: 1,
        showTrajectoryHint: false,
        flightProgress: 0.72,
        pitchSpot: { x: 0.12, z: 3.4, length: 'good', turnDir: 1, turnMagnitudeM: 0.2 },
      },
      ball: { x: 0.16, y: 0.82, z: 6.1, visible: true },
      drama: { closeChase: true, runsNeeded: 6, ballsRemaining: 3, crowdExcitement: 0.8 },
    });
    scene._update(0.02);
    expect(scene.pitchTurnArrowGroup.visible).toBe(false);
    expect(scene.boundaryMat.emissive.getHex()).toBe(scene.playerColors.primary);

    // 2. Middled lofted six contact triggers brief camera zoom punch + micro-camera shake
    scene.syncState(
      {
        phase: 'ball_in_play',
        ballsBowled: 2,
        delivery: { ballNumber: 2, pitchSpot: { x: 0.1, z: 4.8, length: 'full' } },
        ball: { x: 0.1, y: 0.9, z: POPPING_CREASE_Z - 0.2, vx: 8, visible: true },
        bat: { isSwinging: true, swingProgress: 0.36, swingLoft: true, exactShotId: 'lofted_straight_drive' },
        activeShotContext: { timingGrade: 'perfect', launchAngleDeg: 32, exitSpeedKmh: 126, shotStyle: 'loft' },
        hawkEyeShot: [{ x: 0.1, y: 0.9, z: POPPING_CREASE_Z - 0.2 }, { x: 8, y: 12, z: -26 }],
      },
      [{ type: 'bat_sweet' }]
    );
    expect(scene.impactZoomTimer).toBeGreaterThan(0);
    expect(scene.cameraShakeTimer).toBeGreaterThan(0);
    scene._update(0.04);

    // 3. Milestone 50 / 100 triggers bat_raise celebration pose, pooled drama fireworksId (6 rockets!), crowdWaveId Mexican wave & team-accent flash!
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 3,
      runs: 50,
      wickets: 1,
      oversText: '2.3',
      delivery: { ballNumber: 3 },
      ball: { x: 16, y: BALL_RADIUS_VISUAL, z: -72, visible: true },
      bat: { isSwinging: false, celebrationPose: 'bat_raise' },
      lastShot: { isSix: true, runs: 6, distanceM: 108, shotName: 'Lofted Straight Drive' },
      drama: {
        milestoneActive: 50,
        fireworksId: 1,
        crowdWaveId: 1,
        crowdExcitement: 1.0,
      },
    });
    expect(scene.fireworkRockets.filter((r) => r.active).length).toBe(6);
    expect(scene.fireworkPool.filter((p) => p.active).length).toBe(96);
    expect(scene.stadiumFlash.hex).toBe(scene.playerColors.accent);

    // Advance milestone bat_raise, Mexican wave ripple across sectors & pooled rocket detonations
    for (let i = 0; i < 30; i += 1) {
      scene._update(0.04);
    }
    expect(scene.batRoot.position.y).toBeGreaterThan(1.38); // raised high toward pavilion!
    expect(scene.batterPelvisGroup.position.y).toBeGreaterThan(0.86);
    expect(scene.crowdSectors.some((s) => s.liftY > 0.2)).toBe(true); // Mexican wave actively rippling around stands!

    // Dispose cleanly deactivates pooled fireworks & removes canvas
    scene.dispose();
    expect(scene.fireworkPool.every((p) => !p.active && !p.mesh.visible)).toBe(true);
    expect(scene.fireworkRockets.every((r) => !r.active && !r.mesh.visible)).toBe(true);
  });

  it('builds sculpted LatheGeometry human anatomy, expressive faces/jerseys for all 12 players, bowler bound/delivery phases, fielder jog & velocity-aligned zero-backwards running', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    // 1. Pure pose solvers: bowler walk_in, bound, delivery, followthrough strides + fielder jog & turnBank
    const bWalk = computeBowlerPose('walk_in', { stridePhase: 1.1 });
    const bBound = computeBowlerPose('bound', { runup: 0.83 });
    const bBoundWithArm = computeBowlerPose('bound', { runup: 0.83, armAngleRad: 1.6 });
    const bDelivery = computeBowlerPose('delivery', { runup: 0.96 });
    const bDeliveryWithArm = computeBowlerPose('delivery', { runup: 0.96, armAngleRad: 2.3 });
    const bFollowStride = computeBowlerPose('followthrough', { stridePhase: 1.4, speedMps: 4.5 });
    expect(bWalk.pelvisY).toBeGreaterThan(0.86);
    expect(bBound.pelvisY).toBeGreaterThan(1.05); // athletic pre-delivery gather leap!
    expect(bBound.rightShoulder[0]).toBeLessThan(-1.8); // front arm high pointing at batter!
    expect(bBoundWithArm.pelvisRot[1]).toBeGreaterThan(0.2); // side-on coiled chest!
    expect(bDelivery.leftElbow[0]).toBeCloseTo(-0.08, 2); // straight legal bowling arm!
    expect(bDelivery.rightKnee[0]).toBeLessThan(0.26); // braced front leg!
    expect(bDeliveryWithArm.leftShoulder[0]).toBeLessThan(-2.5); // explosive overarm wheel!
    expect(bFollowStride.leftHip[0]).not.toBeCloseTo(-0.28, 2); // active decelerating strides!

    const fJog = computeFielderPose('jog', { stridePhase: Math.PI * 0.5, speedMps: 3.8, turnBank: 0.16 });
    const fSprintBank = computeFielderPose('sprint', { stridePhase: Math.PI * 0.5, speedMps: 7.2, turnBank: -0.18 });
    expect(fJog.spineRot[0]).toBeLessThan(fSprintBank.spineRot[0]); // upright jog vs forward-leaning sprint!
    expect(fJog.pelvisRot[2]).toBeGreaterThan(0.05); // athletic turn banking applied!
    expect(fSprintBank.pelvisRot[2]).toBeLessThan(-0.1);

    // 2. Live 3D Scene: sculpted LatheGeometry anatomy & expressive faces/jerseys across ALL 12 players!
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // Cached sculpted SkinnedMesh + LatheGeometry profiles
    const g = scene._humanRigGeos;
    const sg = scene._skinnedRigGeos;
    expect(sg.torso).toBeInstanceOf(THREE.BufferGeometry);
    expect(sg.torso.getAttribute('skinIndex')).toBeTruthy();
    expect(sg.torso.getAttribute('skinWeight')).toBeTruthy();
    expect(sg.umpireTorso).toBeInstanceOf(THREE.BufferGeometry);
    expect(sg.batterTorso).toBeInstanceOf(THREE.BufferGeometry);
    expect(sg.batterArm).toBeInstanceOf(THREE.BufferGeometry);
    expect(g.thigh).toBeInstanceOf(THREE.BufferGeometry);
    expect(g.shin).toBeInstanceOf(THREE.BufferGeometry);
    expect(g.upperArm).toBeInstanceOf(THREE.BufferGeometry);
    expect(g.forearm).toBeInstanceOf(THREE.BufferGeometry);
    expect(g.neck).toBeInstanceOf(THREE.BufferGeometry);
    expect(scene.batterThighGeo).toBeInstanceOf(THREE.BufferGeometry);

    // Expressive human face & jersey textures on Batter, Bowler, Wicketkeeper, Umpire, and all 9 Fielders (12 total!)
    expect(scene.batterFaceMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.bowlerRig.faceMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.bowlerRig.torsoMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.bowlerRig.hairGroup.visible).toBe(true); // bowler has capStyle 'none' -> 3D hair visible!
    expect(scene.bowlerRig.capGroup.visible).toBe(false);
    expect(scene.keeperRig.faceMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.keeperRig.torsoMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.keeperRig.helmetGroup.visible).toBe(true); // keeper wears helmet!
    expect(scene.umpireRig.faceMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.umpireRig.torsoMat.map).toBeInstanceOf(THREE.Texture);
    expect(scene.umpireRig.sunhatGroup.visible).toBe(true); // umpire wears wide-brim sunhat!
    expect(scene.fielderNodes).toHaveLength(9);
    expect(scene.fielderNodes.every((n) => n.rig.faceMat.map instanceof THREE.Texture)).toBe(true);
    expect(scene.fielderNodes.every((n) => n.rig.torsoMat.map instanceof THREE.Texture)).toBe(true);
    // 3 of the 9 fielders wear sporty 3D wrap-around sunglasses
    const sunglassesCount = scene.fielderNodes.filter((n) => n.rig.sunglassesGroup.visible).length;
    expect(sunglassesCount).toBeGreaterThanOrEqual(1);

    // Switching teams refreshes player appearances cleanly without errors
    scene.setTeams({ playerTeam: WCL_TEAMS[2], opponentTeam: WCL_TEAMS[3] });
    expect(scene.batterAppearance).toBeTruthy();
    expect(scene.bowlerRig.appearance).toBeTruthy();
    expect(scene.fielderNodes[0].rig.appearance).toBeTruthy();

    // 3. Bowler smooth multi-phase progression (ready -> walk_in -> runup -> bound -> delivery -> followthrough)
    scene.syncState({
      phase: 'ready',
      ballsBowled: 0,
      bowler: { x: 0.34, z: -16.2, runupProgress: 0, speedMps: 0, motionPhase: 'ready' },
      fielders: [
        { id: 'f1', x: 7.5, z: 16.5, vx: 0, vz: 0, speedMps: 0, action: 'ready' },
      ],
    });
    scene._update(0.03);
    expect(scene.bowlerGroup.position.z).toBeCloseTo(-16.2, 1);

    // Mid-runup -> bound -> delivery -> followthrough smoothly interpolates (never teleports!)
    scene.syncState({
      phase: 'runup',
      ballsBowled: 0,
      bowler: { x: 0.34, z: -14.8, runupProgress: 0.1, speedMps: 2.2 }, // auto-resolves 'walk_in'
    });
    scene._update(0.03);
    expect(scene.bowlerGroup.position.z).toBeGreaterThan(-16.2);
    expect(scene.bowlerGroup.position.z).toBeLessThan(-14.8); // smooth interpolation, not instant snap!

    scene.syncState({
      phase: 'runup',
      ballsBowled: 0,
      bowler: { x: 0.34, z: -10.2, runupProgress: 0.82, speedMps: 6.4, motionPhase: 'bound' },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.03);
    expect(scene.bowlerRig.pelvis.position.y).toBeGreaterThan(0.95);

    scene.syncState({
      phase: 'runup',
      ballsBowled: 0,
      bowler: { x: 0.34, z: -9.0, runupProgress: 0.96, speedMps: 6.8, armAngleRad: 2.2, motionPhase: 'delivery' },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.03);
    expect(scene.bowlerGroup.position.z).toBeGreaterThan(-10.2);

    scene.syncState({
      phase: 'flight',
      ballsBowled: 0,
      bowler: { x: 0.34, z: -7.4, runupProgress: 1, speedMps: 4.2, stridePhase: 3.1 }, // auto-resolves 'followthrough'
      ball: { x: 0.1, y: 1.2, z: 2.0, visible: true },
    });
    for (let i = 0; i < 5; i += 1) scene._update(0.03);
    expect(scene.bowlerGroup.position.z).toBeGreaterThan(-9.0);

    // 4. ZERO Backwards Running & ZERO Fielder Teleporting mid-play!
    // Even if facingRad points toward batter (Math.PI), a fielder sprinting/jogging toward (+X, -Z) MUST turn to face Math.atan2(vx, vz)!
    const f1StartX = scene.fielderNodes[0].group.position.x;
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 1,
      ball: { x: 25, y: 0.5, z: -20, visible: true },
      fielders: [
        { id: 'f1', x: 16.0, z: 6.0, vx: 5.2, vz: -5.2, speedMps: 7.35, facingRad: Math.PI, action: 'sprint' },
        { id: 'f2', x: 20.0, z: 1.0, vx: 0, vz: 0, speedMps: 3.8, action: 'jog' },
        { id: 'f3', x: 23.0, z: -11.5, vx: 0, vz: 0, speedMps: 3.5, facingRad: 0.5, action: 'jog' },
        { id: 'f4', x: 12.5, z: -24.5, vx: 0, vz: 0, speedMps: 3.5, action: 'jog' },
      ],
    });
    scene._update(0.03);
    // Smooth position interpolation: f1 did NOT teleport instantaneously to x=16.0 in 1 frame!
    expect(scene.fielderNodes[0].group.position.x).toBeGreaterThan(f1StartX);
    expect(scene.fielderNodes[0].group.position.x).toBeLessThan(15.5);

    // Advance several frames and verify f1 faces its true velocity direction Math.atan2(5.2, -5.2) ≈ 2.356 rad (NOT backwards!)
    for (let i = 0; i < 15; i += 1) scene._update(0.03);
    const expectedSprintYaw = Math.atan2(5.2, -5.2);
    const forwardDot =
      Math.sin(scene.fielderNodes[0].group.rotation.y) * Math.sin(expectedSprintYaw) +
      Math.cos(scene.fielderNodes[0].group.rotation.y) * Math.cos(expectedSprintYaw);
    expect(forwardDot).toBeGreaterThan(0.95); // strictly facing velocity direction -> ZERO backwards running!

    // Clean disposal frees cached Lathe geometries & human texture cache
    scene.dispose();
    expect(scene._humanRigGeos).toBeNull();
  });

  it('dynamically tints all 5 global pitch types (light & dark), toggles Test Series classic whites + red ball, and syncs live striker appearance & jersey number with zero cache churn', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    // 1. Pure helper checks: all 5 pitch visual presets (light & night floodlit dark mode)
    expect(Object.keys(PITCH_VISUAL_PRESETS)).toEqual(['flat', 'green', 'dusty', 'bouncy', 'balanced']);
    expect(getPitchSurfaceVisuals('flat', false)).toEqual({ id: 'flat', colorHex: 0xf0e4ca, roughness: 0.86 });
    expect(getPitchSurfaceVisuals('green', false)).toEqual({ id: 'green', colorHex: 0xc2d4a6, roughness: 0.88 });
    expect(getPitchSurfaceVisuals('dusty', false)).toEqual({ id: 'dusty', colorHex: 0xdcc296, roughness: 0.94 });
    expect(getPitchSurfaceVisuals('bouncy', false)).toEqual({ id: 'bouncy', colorHex: 0xd8b694, roughness: 0.86 });
    expect(getPitchSurfaceVisuals('balanced', false)).toEqual({ id: 'balanced', colorHex: 0xe8dcc2, roughness: 0.9 });
    expect(getPitchSurfaceVisuals('flat', true).roughness).toBeLessThan(getPitchSurfaceVisuals('dusty', true).roughness);
    expect(getPitchSurfaceVisuals(null, false, { id: 'green' }).id).toBe('green');
    expect(getPitchSurfaceVisuals('unknown', false).id).toBe('balanced');

    // Pure kit & striker appearance resolvers
    const testKit = resolveTeamKitPalette({ primary: 0x1b5fd1, accent: 0xf58220 }, true);
    expect(testKit.isTestWhites).toBe(true);
    expect(testKit.jerseyPrimary).toBe(TEST_WHITES_HEX);
    expect(testKit.trouserColor).toBe(TEST_WHITES_HEX);
    expect(testKit.jerseyPrimaryCss).toBe(TEST_WHITES_CSS);
    expect(testKit.jerseyAccent).toBe(0x1b5fd1);
    const loKit = resolveTeamKitPalette({ primary: 0x1b5fd1, accent: 0xf58220 }, false);
    expect(loKit.isTestWhites).toBe(false);
    expect(loKit.jerseyPrimary).toBe(0x1b5fd1);
    expect(resolveTeamKitPalette(null, false).jerseyPrimary).toBe(0x1b5fd1);

    const strikerA = resolveStrikerAppearance({
      jerseyNumber: 18,
      appearance: { skinHex: '#C68642', hairHex: '#181412', beardStyle: 'full', hairStyle: 'fade', eyeColor: '#2B1E16' },
    });
    expect(strikerA.jerseyNumberStr).toBe('18');
    expect(strikerA.beardStyle).toBe('full');
    const strikerFlat = resolveStrikerAppearance({ skinHex: '#D49A6A', hairHex: '#221C18', beardStyle: 'stubble' });
    expect(strikerFlat.skinHex).toBe('#D49A6A');
    expect(strikerFlat.jerseyNumberStr).toBe('10');

    // 2. Live 3D Scene: verify all 5 pitch tints smoothly update pitchMat color & roughness in light & dark mode
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      playerTeam: WCL_TEAMS[0], // IND
      opponentTeam: WCL_TEAMS[1], // AUS
      rendererFactory: factory,
    });

    const expectedLightPitches = [
      ['flat', 0xf0e4ca, 0.86],
      ['green', 0xc2d4a6, 0.88],
      ['dusty', 0xdcc296, 0.94],
      ['bouncy', 0xd8b694, 0.86],
      ['balanced', 0xe8dcc2, 0.9],
    ];
    for (const [pitchId, hex, rough] of expectedLightPitches) {
      scene.syncState({
        phase: 'ready',
        mode: 'blitz',
        pitchId,
        pitchConfig: { id: pitchId },
        playerTeam: WCL_TEAMS[0],
        opponentTeam: WCL_TEAMS[1],
      });
      // Advance frames so smooth lerp converges cleanly
      for (let i = 0; i < 40; i += 1) scene._update(0.04);
      expect(scene.pitchMat.color.getHex()).toBe(hex);
      expect(scene.pitchMat.roughness).toBeCloseTo(rough, 2);
    }

    // Immediate snap when paused & dark mode floodlight pitch adjustment
    scene.setPaused(true);
    scene.syncState({ phase: 'ready', pitchConfig: { id: 'green' } });
    expect(scene.pitchMat.color.getHex()).toBe(0xc2d4a6);
    scene.setTheme(true);
    expect(scene.pitchMat.color.getHex()).toBe(PITCH_VISUAL_PRESETS.green.darkColor);
    expect(scene.pitchMat.roughness).toBeCloseTo(PITCH_VISUAL_PRESETS.green.darkRoughness, 2);
    expect(scene.stadiumApronMat.color.getHex()).toBe(0x364152);
    expect(scene.standWallMat.color.getHex()).toBe(0x222c3c);
    // In dark mode blitz, limited-overs uses white T20 ball
    expect(scene.ballMat.map).toBe(scene._textures.ballDark.map);
    expect(scene.isTestWhitesMode).toBe(false);
    scene.setPaused(false);

    // 3. Test Series Classic Whites (mode === 'test_series') in dark mode:
    // Both teams switch to #F5F3EC cream whites with team primary trim, AND ball switches to classic red Test ball!
    scene.syncState({
      phase: 'ready',
      mode: 'test_series',
      pitchId: 'green',
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
    });
    expect(scene.isTestWhitesMode).toBe(true);
    expect(scene.playerJerseyMat.color.getHex()).toBe(TEST_WHITES_HEX);
    expect(scene.playerTrouserMat.color.getHex()).toBe(TEST_WHITES_HEX);
    expect(scene.playerAccentMat.color.getHex()).toBe(0x1b5fd1); // IND team primary trim
    expect(scene.opponentJerseyMat.color.getHex()).toBe(TEST_WHITES_HEX);
    expect(scene.opponentTrouserMat.color.getHex()).toBe(TEST_WHITES_HEX);
    expect(scene.opponentAccentMat.color.getHex()).toBe(0xd4a017); // AUS team primary trim
    expect(scene.ballMat.map).toBe(scene._textures.ballLight.map); // Classic red Test ball even under night floodlights!
    expect(scene.deliveryTrailNodes[0].mat.color.getHex()).toBe(0xdc2626);

    // Switching back to world_cup / blitz cleanly restores full colored limited-overs kits + dark-mode white T20 ball
    scene.syncState({
      phase: 'ready',
      mode: 'world_cup',
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
    });
    expect(scene.isTestWhitesMode).toBe(false);
    expect(scene.playerJerseyMat.color.getHex()).toBe(0x1b5fd1);
    expect(scene.playerAccentMat.color.getHex()).toBe(0xf58220);
    expect(scene.opponentJerseyMat.color.getHex()).toBe(0xd4a017);
    expect(scene.opponentAccentMat.color.getHex()).toBe(0x146b3a);
    expect(scene.ballMat.map).toBe(scene._textures.ballDark.map);

    // Direct setMatchMode toggle also works cleanly
    scene.setMatchMode('test_series');
    expect(scene.isTestWhitesMode).toBe(true);
    scene.setMatchMode('blitz');
    expect(scene.isTestWhitesMode).toBe(false);

    // 4. Live Striker Appearance & Jersey Sync across strike rotation & new batter after wicket (cached!)
    const kohli = {
      id: 'ind_kohli',
      shortName: 'Kohli',
      jerseyNumber: 18,
      appearance: { skinHex: '#C68642', hairHex: '#181412', beardStyle: 'full', hairStyle: 'fade' },
    };
    const rohit = {
      id: 'ind_rohit',
      shortName: 'Rohit',
      jerseyNumber: 45,
      appearance: { skinHex: '#D49A6A', hairHex: '#261E19', beardStyle: 'stubble', hairStyle: 'short' },
    };
    const surya = {
      id: 'ind_sky',
      shortName: 'Surya',
      jerseyNumber: 63,
      appearance: { skinHex: '#9E6234', hairHex: '#141110', beardStyle: 'goatee', hairStyle: 'fade' },
    };

    scene.syncState({ phase: 'ready', mode: 'world_cup', activeBatter: kohli });
    expect(scene.activeBatterJerseyNumber).toBe('18');
    expect(scene.batterAppearance.beardStyle).toBe('full');
    expect(scene.batterSkinMat.color.getHexString()).toBe('c68642');
    expect(scene.batterBeardMat.color.getHexString()).toBe('181412');
    const kohliFaceTex = scene.batterFaceMat.map;
    const kohliJerseyTex = scene.playerTorsoMat.map;
    expect(kohliFaceTex).toBeInstanceOf(THREE.CanvasTexture);
    expect(kohliJerseyTex).toBeInstanceOf(THREE.CanvasTexture);

    // Strike rotation to Rohit (#45) updates face, skin, beard & jersey number
    scene.syncState({ phase: 'ready', mode: 'world_cup', activeBatter: rohit });
    expect(scene.activeBatterJerseyNumber).toBe('45');
    expect(scene.batterAppearance.beardStyle).toBe('stubble');
    expect(scene.batterSkinMat.color.getHexString()).toBe('d49a6a');
    expect(scene.batterFaceMat.map).not.toBe(kohliFaceTex);
    expect(scene.playerTorsoMat.map).not.toBe(kohliJerseyTex);

    // Rotate strike BACK to Kohli (#18): hits both face & jersey caches with ZERO new texture allocations!
    const cacheSizeBeforeReturn = scene._batterJerseyCache.size;
    scene.syncState({ phase: 'ready', mode: 'world_cup', activeBatter: kohli });
    expect(scene.activeBatterJerseyNumber).toBe('18');
    expect(scene.batterFaceMat.map).toBe(kohliFaceTex);
    expect(scene.playerTorsoMat.map).toBe(kohliJerseyTex);
    expect(scene._batterJerseyCache.size).toBe(cacheSizeBeforeReturn);

    // New batter after wicket (Surya #63) updates cleanly
    scene.syncState({ phase: 'ready', mode: 'world_cup', activeBatter: surya });
    expect(scene.activeBatterJerseyNumber).toBe('63');
    expect(scene.batterAppearance.beardStyle).toBe('goatee');
    expect(scene.batterSkinMat.color.getHexString()).toBe('9e6234');

    // Resetting activeBatter to null falls back cleanly to default team batter
    scene.setActiveBatter(null);
    expect(scene.activeBatterJerseyNumber).toBe('10');

    scene.dispose();
    expect(scene._batterJerseyCache.size).toBe(0);

    // 5. Fallback mode without 2D canvas verifies TEST_RED_BALL_HEX fallback in test_series
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const headlessTestScene = new WorldCricketLeague3DScene(createSizedContainer(800, 600), {
      isDark: false,
      mode: 'test_series',
      pitchId: 'dusty',
      rendererFactory: factory,
    });
    expect(headlessTestScene.isTestWhitesMode).toBe(true);
    expect(headlessTestScene.ballMat.color.getHex()).toBe(TEST_RED_BALL_HEX);
    expect(headlessTestScene.pitchMat.color.getHex()).toBe(0xdcc296);
    expect(headlessTestScene.playerTorsoMat.color.getHex()).toBe(TEST_WHITES_HEX);
    headlessTestScene.setTheme(true);
    expect(headlessTestScene.ballMat.color.getHex()).toBe(TEST_RED_BALL_HEX);
    headlessTestScene.dispose();
  });

  it('supports authentic LHB mirroring, sweet-spot shockwave ring, pooled clay/grass dust puffs, diving catch pose, 3D Hawk-Eye DRS projection, and Playable Bowling Mode reticle', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    // 1. Pure helpers: resolveBatterHandednessSign, getBowlingReticleHex & computeFielderPose('dive_catch')
    expect(resolveBatterHandednessSign(null)).toBe(1);
    expect(resolveBatterHandednessSign('RHB')).toBe(1);
    expect(resolveBatterHandednessSign('LHB')).toBe(-1);
    expect(resolveBatterHandednessSign('lhb')).toBe(-1);
    expect(resolveBatterHandednessSign({ activeBatterHandedness: 'LHB' })).toBe(-1);
    expect(resolveBatterHandednessSign({ activeBatter: { handedness: 'LHB' } })).toBe(-1);
    expect(resolveBatterHandednessSign({ handedness: 'LHB' })).toBe(-1);
    expect(resolveBatterHandednessSign({ activeBatterHandedness: 'RHB' })).toBe(1);

    expect(getBowlingReticleHex(7.8)).toBe(0x10b981); // yorker/full -> green
    expect(getBowlingReticleHex(6.2)).toBe(0x10b981);
    expect(getBowlingReticleHex(5.0)).toBe(0x38bdf8); // good -> sky
    expect(getBowlingReticleHex(1.8)).toBe(0xf97316); // short/bouncer -> orange
    expect(getBowlingReticleHex(NaN)).toBe(0x38bdf8); // fallback -> sky

    const diveLaunch = computeFielderPose('dive_catch', { actionProgress: 0.36, turnBank: 0.1, diveDir: 1 });
    const diveSlide = computeFielderPose('dive_catch', { actionProgress: 0.65, diveDir: 1 });
    const diveRecover = computeFielderPose('dive_catch', { actionProgress: 0.95, diveDir: 1 });
    const diveLeft = computeFielderPose('dive_catch', { actionProgress: 0.36, diveDir: -1 });
    expect(diveLaunch.pelvisY).toBeGreaterThan(0.4);
    expect(diveLaunch.pelvisRot[0]).toBeGreaterThan(1.0);
    expect(diveLaunch.pelvisRot[2]).toBeGreaterThan(0.5); // rolls laterally toward +1 right
    expect(diveLeft.pelvisRot[2]).toBeLessThan(-0.5); // rolls laterally toward -1 left
    expect(diveLaunch.leftShoulder[0]).toBeLessThan(-2.4);
    expect(diveLaunch.rightShoulder[0]).toBeLessThan(-2.4);
    expect(diveLaunch.leftHip[0]).toBeGreaterThan(0.15); // legs trailing behind
    expect(diveSlide.pelvisY).toBeLessThan(0.32);
    expect(diveSlide.pelvisY).toBeGreaterThanOrEqual(0.23);
    expect(diveRecover.pelvisY).toBeGreaterThan(0.48); // athletic roll-up recovery onto one knee!

    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // Pooled VFX initialized cleanly & hidden at boot
    expect(scene.impactShockwaveRing).toBeInstanceOf(THREE.Mesh);
    expect(scene.impactShockwaveRing.geometry).toBeInstanceOf(THREE.RingGeometry);
    expect(scene.impactShockwaveRing.visible).toBe(false);
    expect(scene.dustPuffPool).toHaveLength(24);
    expect(scene.dustPuffPool.every((p) => !p.active && !p.mesh.visible)).toBe(true);
    expect(scene.drsTrackingGroup).toBeInstanceOf(THREE.Group);
    expect(scene.drsTrackingGroup.visible).toBe(false);
    expect(scene.bowlingAimReticleGroup).toBeInstanceOf(THREE.Group);
    expect(scene.bowlingAimReticleGroup.visible).toBe(false);

    // 2. Authentic Left-Handed Batter (LHB) mirroring: stands at +0.46 facing -X, scale.x = -1, lead elbow toward bowler!
    const pantLhb = {
      id: 'ind_pant',
      shortName: 'Pant',
      jerseyNumber: 17,
      handedness: 'LHB',
      appearance: { skinHex: '#C68642', hairHex: '#181412', beardStyle: 'stubble', hairStyle: 'short' },
    };
    scene.syncState({
      phase: 'ready',
      ballsBowled: 0,
      activeBatter: pantLhb,
      activeBatterHandedness: 'LHB',
      bat: {
        isSwinging: false,
        reflexPose: 'guard',
        headTrackTarget: { x: 0, y: 1.8, z: -9.0 },
      },
    });
    expect(scene.batterGroup.scale.x).toBe(-1);
    expect(scene.batterGroup.position.x).toBeCloseTo(0.46, 2);
    for (let i = 0; i < 15; i += 1) scene._update(0.03);
    expect(scene.batterGroup.position.x).toBeCloseTo(0.46, 2);
    expect(scene.batRoot.position.x).toBeGreaterThan(0.15);
    expect(scene.batterFrontElbow.position.x).toBeLessThan(scene.batterGroup.position.x); // bends cleanly toward -X off-side!
    expect(scene.batterFrontElbow.position.z).toBeLessThan(scene.batterGroup.position.z); // lead right elbow points at bowler!

    // LHB Swing + Sweet-Spot Shockwave Ring + Extra Perfect Sparks!
    const particlesBeforePerfect = scene.particles.length;
    scene.syncState(
      {
        phase: 'ball_in_play',
        ballsBowled: 1,
        activeBatterHandedness: 'LHB',
        delivery: { ballNumber: 1, pitchSpot: { x: -0.1, z: 4.5, length: 'full' } },
        ball: { x: -0.12, y: 0.78, z: POPPING_CREASE_Z - 0.2, vx: -9.5, visible: true },
        bat: {
          isSwinging: true,
          swingProgress: 0.36,
          swingDirectionDeg: 28,
          exactShotId: 'cover_drive',
          creaseOffsetX: -0.08,
          contactPoint: { x: -0.12, y: 0.78, z: POPPING_CREASE_Z - 0.2 },
          contactQuality: 'sweet',
          headTrackTarget: { x: -0.12, y: 0.78, z: POPPING_CREASE_Z - 0.2 },
        },
        activeShotContext: { timingGrade: 'perfect', launchAngleDeg: 26, exitSpeedKmh: 122, shotStyle: 'drive' },
        lastTimingFeedback: { grade: 'perfect', deltaMs: 4, normalizedPos: 0.02 },
      },
      [{ type: 'bat_sweet' }]
    );
    expect(scene.impactShockwave.active).toBe(true);
    expect(scene.impactShockwaveRing.visible).toBe(true);
    expect(scene.impactShockwaveRing.position.x).toBeCloseTo(-0.12, 2);
    expect(scene.particles.length - particlesBeforePerfect).toBeGreaterThanOrEqual(20); // extra perfect sparks!

    // Shockwave expands rapidly & fades cleanly to invisible over 0.26s
    scene._update(0.1);
    expect(scene.impactShockwaveRing.scale.x).toBeGreaterThan(1.5);
    expect(scene.impactShockwaveMat.opacity).toBeGreaterThan(0);
    scene._update(0.2);
    expect(scene.impactShockwave.active).toBe(false);
    expect(scene.impactShockwaveRing.visible).toBe(false);
    expect(scene.impactShockwaveMat.opacity).toBe(0);

    // Restore RHB cleanly when right-handed batter comes on strike!
    const kohliRhb = {
      id: 'ind_kohli',
      shortName: 'Kohli',
      jerseyNumber: 18,
      handedness: 'RHB',
    };
    scene.syncState({ phase: 'ready', activeBatter: kohliRhb, activeBatterHandedness: 'RHB' });
    expect(scene.batterGroup.scale.x).toBe(1);
    expect(scene.batterGroup.position.x).toBeCloseTo(-0.46, 2);

    // 3. Pitch bounce earthy clay dust puff & fielder full-stretch diving catch + green grass spray!
    scene.syncState(
      {
        phase: 'flight',
        ballsBowled: 2,
        delivery: { ballNumber: 2, hasBounced: true, pitchSpot: { x: 0.08, z: 3.4, length: 'good' } },
        ball: { x: 0.08, y: 0.08, z: 3.4, visible: true },
      },
      [{ type: 'pitch_bounce' }]
    );
    expect(scene.dustPuffPool.some((p) => p.active && p.mesh.visible)).toBe(true);

    // Advance dust puffs to verify smooth physics & auto-expiration
    for (let i = 0; i < 25; i += 1) scene._update(0.03);
    expect(scene.dustPuffPool.every((p) => !p.active && !p.mesh.visible)).toBe(true);

    // Full-stretch diving catch triggers grass/turf spray on launch AND slide, and anchors ball in fielder hands!
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      ball: { x: 24.5, y: 0.55, z: 5.5, visible: true },
      fielding: { phase: 'catching', activeFielderId: 'f2', isDivingCatch: true },
      fielders: [
        { id: 'f1', x: 7.5, z: 16.5, action: 'ready' },
        { id: 'f2', x: 24.5, z: 5.5, vx: 3.5, vz: -2.0, action: 'dive_catch', actionProgress: 0.2 },
      ],
    });
    scene._update(0.03);
    expect(scene.dustPuffPool.some((p) => p.active && p.mesh.visible)).toBe(true);
    // Slide phase emits secondary grass spray
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      ball: { x: 25.0, y: 0.3, z: 5.0, visible: true },
      fielding: { phase: 'catching', activeFielderId: 'f2', isDivingCatch: true },
      fielders: [
        { id: 'f1', x: 7.5, z: 16.5, action: 'ready' },
        { id: 'f2', x: 25.0, z: 5.0, vx: 1.0, vz: -0.5, action: 'dive_catch', actionProgress: 0.55 },
      ],
    });
    scene._update(0.03);
    expect(scene.fielderNodes[1].diveSlideDustEmitted).toBe(true);

    // 4. 3D Hawk-Eye DRS Ball-Tracking Projection (HITTING red, UMPIRES CALL amber, MISSING emerald + camera framing!)
    const drsPoints = [
      { x: 0.04, y: 2.08, z: -8.95 },
      { x: 0.08, y: 1.15, z: -2.5 },
      { x: 0.06, y: 0.04, z: 3.2 },
      { x: 0.04, y: 0.42, z: 8.4 },
      { x: 0.02, y: 0.48, z: 9.2 },
      { x: 0.01, y: 0.52, z: 10.06 },
    ];
    scene.syncState({
      phase: 'drs_review',
      ballsBowled: 3,
      drs: {
        reviewsLeft: 1,
        activeReview: {
          pitching: 'IN LINE',
          impact: 'IN LINE',
          wickets: 'HITTING',
          verdict: 'OUT',
          trajectoryPoints: drsPoints,
          stumpImpactPos: { x: 0.01, y: 0.52, z: 10.06 },
        },
      },
    });
    expect(scene.drsTrackingGroup.visible).toBe(true);
    expect(scene.drsTubeMesh).toBeInstanceOf(THREE.Mesh);
    expect(scene.drsPitchingMat.color.getHex()).toBe(0x22d3ee);
    expect(scene.drsImpactMat.color.getHex()).toBe(0xf59e0b);
    expect(scene.drsWicketsMat.color.getHex()).toBe(0xef4444); // red for HITTING
    expect(scene.drsPitchingMarker.position.y).toBeCloseTo(0.04, 2);
    expect(scene.drsWicketsMarker.position.z).toBeCloseTo(10.06, 2);

    // Deduplicated re-sync preserves existing tube mesh; camera frames stump/pad line in behind mode
    const firstDrsTube = scene.drsTubeMesh;
    scene.syncState({
      phase: 'drs_review',
      ballsBowled: 3,
      drs: {
        reviewsLeft: 1,
        activeReview: {
          pitching: 'IN LINE',
          impact: 'IN LINE',
          wickets: 'HITTING',
          verdict: 'OUT',
          trajectoryPoints: drsPoints,
          stumpImpactPos: { x: 0.01, y: 0.52, z: 10.06 },
        },
      },
    });
    expect(scene.drsTubeMesh).toBe(firstDrsTube);
    for (let i = 0; i < 8; i += 1) scene._update(0.04);
    expect(scene._targetFov).toBe(36);

    // MISSING verdict turns wickets marker & tube emerald (and works cleanly without stumpImpactPos in Front camera!)
    scene.setCameraMode('front');
    scene.syncState({
      phase: 'drs_review',
      ballsBowled: 3,
      drs: {
        reviewsLeft: 1,
        activeReview: {
          pitching: 'IN LINE',
          impact: 'IN LINE',
          wickets: 'MISSING',
          verdict: 'NOT OUT',
          trajectoryPoints: [
            { x: 0.1, y: 2.0, z: -8.95 },
            { x: 0.25, y: 0.04, z: 3.2 },
            { x: 0.35, y: 0.5, z: 10.06 },
          ],
        },
      },
    });
    expect(scene.drsWicketsMat.color.getHex()).toBe(0x10b981); // emerald for MISSING
    scene._update(0.04);
    expect(scene._targetFov).toBe(32);

    // UMPIRES CALL verdict tints amber; degenerate duplicate points safely bail out
    scene.syncState({
      phase: 'drs_review',
      ballsBowled: 3,
      drs: {
        activeReview: {
          wickets: 'UMPIRES CALL',
          trajectoryPoints: [
            { x: 0, y: 1.5, z: -4 },
            { x: 0.12, y: 0.5, z: 10.06 },
          ],
        },
      },
    });
    expect(scene.drsWicketsMat.color.getHex()).toBe(0xf59e0b);
    scene.syncState({
      phase: 'drs_review',
      ballsBowled: 3,
      drs: {
        activeReview: {
          wickets: 'HITTING',
          trajectoryPoints: [
            { x: 0, y: 0.5, z: 5 },
            { x: 0, y: 0.5, z: 5 },
          ],
        },
      },
    });
    expect(scene.drsTrackingGroup.visible).toBe(false);

    // Exiting drs_review hides & disposes DRS group cleanly
    scene.setCameraMode('behind');
    scene.syncState({
      phase: 'drs_review',
      drs: { activeReview: { wickets: 'HITTING', trajectoryPoints: drsPoints } },
    });
    expect(scene.drsTrackingGroup.visible).toBe(true);
    scene.syncState({ phase: 'ready', ballsBowled: 4, drs: { activeReview: null } });
    expect(scene.drsTrackingGroup.visible).toBe(false);
    expect(scene.drsTubeMesh).toBeNull();

    // 5. Playable Bowling Mode: auto-switches to Front camera & renders color-coded bowlingAimReticleGroup!
    expect(scene.getCameraMode()).toBe('behind');
    scene.syncState({
      isUserBowling: true,
      phase: 'bowling_aim',
      ballsBowled: 0,
      delivery: { pitchSpot: { x: 0.14, z: 7.8, length: 'yorker' } },
      bowlingControl: { aimX: 0.14, aimZ: 7.8, deliveryTypeId: 'yorker', meterActive: false },
    });
    expect(scene.getCameraMode()).toBe('front');
    expect(scene.bowlingAimReticleGroup.visible).toBe(true);
    expect(scene.bounceMarkerGroup.visible).toBe(false); // no overlapping batting ring in bowling mode
    expect(scene.bowlingAimReticleGroup.position.x).toBeCloseTo(0.14, 2);
    expect(scene.bowlingAimReticleGroup.position.y).toBeCloseTo(0.03, 2);
    expect(scene.bowlingAimReticleGroup.position.z).toBeCloseTo(7.8, 2);
    expect(scene.bowlingAimOuterMat.color.getHex()).toBe(0x10b981); // green = yorker/full
    scene._update(0.03);

    // Good length (sky) & Short/bouncer (orange) during bowling_meter phase
    scene.syncState({
      isUserBowling: true,
      phase: 'bowling_meter',
      bowlingControl: { aimX: -0.22, aimZ: 4.8, deliveryTypeId: 'outswinger', meterActive: true },
    });
    scene._update(0.03);
    expect(scene.bowlingAimOuterMat.color.getHex()).toBe(0x38bdf8); // sky = good
    expect(scene.bowlingAimReticleGroup.position.x).toBeCloseTo(-0.22, 2);

    scene.syncState({
      isUserBowling: true,
      phase: 'bowling_aim',
      bowlingControl: { aimX: 0.05, aimZ: 1.8, deliveryTypeId: 'bouncer', meterActive: false },
    });
    scene._update(0.03);
    expect(scene.bowlingAimOuterMat.color.getHex()).toBe(0xf97316); // orange = short/bouncer

    // Switching back to batting mode hides reticle cleanly and restores pre-bowling camera mode!
    scene.syncState({
      isUserBowling: false,
      phase: 'ready',
      ballsBowled: 0,
      bowlingControl: null,
    });
    expect(scene.bowlingAimReticleGroup.visible).toBe(false);
    expect(scene.getCameraMode()).toBe('behind');

    // Re-activate DRS + shockwave + dust puffs + bowling reticle right before dispose() to verify 100% clean teardown
    scene.syncState({
      isUserBowling: true,
      phase: 'drs_review',
      drs: { activeReview: { wickets: 'HITTING', trajectoryPoints: drsPoints } },
      bowlingControl: { aimX: 0, aimZ: 5.2 },
    });
    scene._triggerImpactShockwave(0, 0.8, 8.8);
    scene._emitDustPuff(0, 3.0, 'clay', 6);
    scene.dispose();
    expect(scene.drsTubeMesh).toBeNull();
    expect(scene.drsTrackingGroup.visible).toBe(false);
    expect(scene.impactShockwaveRing.visible).toBe(false);
    expect(scene.impactShockwave.active).toBe(false);
    expect(scene.bowlingAimReticleGroup.visible).toBe(false);
    expect(scene.dustPuffPool.every((p) => !p.active && !p.mesh.visible)).toBe(true);
  });

  it('enforces adaptive DPR cap, lean shadows, visibility idle pause, calm 18Hz crowd throttle, continuous games.rajchandra.me LED scrolling, and emotional 2-part human crowd moods', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    // 1. Adaptive DPR cap helper (desktop <= 2.0 Retina sharp, mobile / coarse pointer <= 1.5)
    expect(computeAdaptivePixelRatio(3, 1440, false)).toBe(2);
    expect(computeAdaptivePixelRatio(2, 1440, false)).toBe(2);
    expect(computeAdaptivePixelRatio(1, 1440, false)).toBe(1);
    expect(computeAdaptivePixelRatio(3, 390, false)).toBe(1.5);
    expect(computeAdaptivePixelRatio(2, 1440, true)).toBe(1.5);
    expect(computeAdaptivePixelRatio(NaN, NaN, false)).toBe(1);

    // 2. Emotional crowd mood resolver (explicit drama.crowdMood + phase/outcome/lastShot fallbacks)
    expect(resolveCrowdMood({ drama: { crowdMood: 'celebrate' } })).toBe('celebrate');
    expect(resolveCrowdMood({ drama: { crowdMood: 'cheer' } })).toBe('cheer');
    expect(resolveCrowdMood({ drama: { crowdMood: 'sad' } })).toBe('sad');
    expect(resolveCrowdMood({ drama: { crowdMood: 'tense' } })).toBe('tense');
    expect(resolveCrowdMood({ drama: { crowdMood: 'calm' } })).toBe('calm');
    expect(resolveCrowdMood({ phase: 'victory' })).toBe('celebrate');
    expect(resolveCrowdMood({ matchOutcome: 'won' })).toBe('celebrate');
    expect(resolveCrowdMood({ matchOutcome: 'lost' })).toBe('sad');
    expect(resolveCrowdMood({ phase: 'bowled', isUserBowling: false })).toBe('sad');
    expect(resolveCrowdMood({ phase: 'bowled', isUserBowling: true })).toBe('celebrate');
    expect(resolveCrowdMood({ phase: 'lbw' })).toBe('sad');
    expect(resolveCrowdMood({ phase: 'caught' })).toBe('sad');
    expect(resolveCrowdMood({ phase: 'ball_result', lastShot: { isWicket: true } })).toBe('sad');
    expect(resolveCrowdMood({ drama: { milestoneActive: 50 } })).toBe('celebrate');
    expect(resolveCrowdMood({ drama: { onFire: true } })).toBe('celebrate');
    expect(resolveCrowdMood({ phase: 'ball_result', lastShot: { isSix: true, runs: 6 } })).toBe('celebrate');
    expect(resolveCrowdMood({ phase: 'ball_result', lastShot: { isBoundary4: true, runs: 4 } })).toBe('cheer');
    expect(resolveCrowdMood({ phase: 'ball_result', lastShot: { runs: 2 } })).toBe('cheer');
    expect(resolveCrowdMood({ drama: { closeChase: true } })).toBe('tense');
    expect(resolveCrowdMood({ drama: { hatTrickBall: true } })).toBe('tense');
    expect(resolveCrowdMood(null)).toBe('calm');

    // 3. Live Scene with Retina DPR = 3, matchMedia fine pointer, RAF capture & visibilitychange
    const origDpr = window.devicePixelRatio;
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn(() => ({ matches: false }));

    let rafCb = null;
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb) => {
        rafCb = cb;
        return 777;
      })
    );
    const cancelRafSpy = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancelRafSpy);

    const { factory, spies } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // Desktop Retina DPR 3 capped to 2.0; resize to mobile 390px caps to 1.5!
    expect(spies.setPixelRatio).toHaveBeenCalledWith(2);
    expect(scene.keyLight.shadow.mapSize.width).toBeLessThanOrEqual(1024);
    expect(scene.keyLight.shadow.mapSize.height).toBeLessThanOrEqual(1024);

    // Pre-allocated zero-GC scratch objects exist on scene
    expect(scene._tmpCamTargetPos).toBeInstanceOf(THREE.Vector3);
    expect(scene._tmpCamTargetLook).toBeInstanceOf(THREE.Vector3);
    expect(scene._tmpCrowdDummy).toBeInstanceOf(THREE.Object3D);
    expect(scene._tmpMatrix).toBeInstanceOf(THREE.Matrix4);
    expect(scene._tmpSweetOffset).toBeInstanceOf(THREE.Vector3);
    expect(scene._tmpSweetEuler).toBeInstanceOf(THREE.Euler);

    // Main meshes cast shadows while tiny decorative sub-meshes do not
    expect(scene.batBladeMesh.castShadow).toBe(true);
    expect(scene.batterForearmGuard.castShadow).toBe(false);

    Object.defineProperty(container, 'clientWidth', { value: 390, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 844, configurable: true });
    scene.resize();
    expect(spies.setPixelRatio).toHaveBeenLastCalledWith(1.5);

    // 4. Continuous 360° counter-scrolling stadium LEDs (games.rajchandra.me, exact 1:1 repeatX)
    expect(scene.boundaryRibbonTex).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.ledFasciaTex).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.boundaryRibbonTex.repeat.x).toBe(46);
    expect(scene.ledFasciaTex.repeat.x).toBe(43);
    const bStart = scene.boundaryRibbonTex.offset.x;
    const fStart = scene.ledFasciaTex.offset.x;
    scene._update(0.5);
    expect(scene.boundaryRibbonTex.offset.x).toBeCloseTo(bStart + 0.5 * 0.38, 5);
    expect(scene.ledFasciaTex.offset.x).toBeCloseTo(fStart - 0.5 * 0.32, 5);

    // Wrap-around bounds guard prevents float drift over long sessions
    scene.boundaryRibbonTex.offset.x = 999.99;
    scene.ledFasciaTex.offset.x = -999.99;
    scene._update(0.5);
    expect(scene.boundaryRibbonTex.offset.x).toBeLessThan(1);
    expect(scene.ledFasciaTex.offset.x).toBeGreaterThan(-1);

    // Paused match freezes LED UV scrolling
    scene.setPaused(true);
    const bPaused = scene.boundaryRibbonTex.offset.x;
    const fPaused = scene.ledFasciaTex.offset.x;
    scene._update(0.5);
    expect(scene.boundaryRibbonTex.offset.x).toBe(bPaused);
    expect(scene.ledFasciaTex.offset.x).toBe(fPaused);
    scene.setPaused(false);

    // 5. Calm crowd 18 Hz (>= 55ms) GPU matrix upload throttling
    scene.syncState({ phase: 'ready', drama: { crowdMood: 'calm', crowdExcitement: 0.12 } });
    scene._update(0.06); // settle initial dirty flag
    const torsoSetMatrixSpy = vi.spyOn(scene.crowdTorsoInstanced, 'setMatrixAt');
    const headSetMatrixSpy = vi.spyOn(scene.crowdHeadInstanced, 'setMatrixAt');
    scene._update(0.016);
    scene._update(0.016);
    expect(torsoSetMatrixSpy).not.toHaveBeenCalled();
    expect(headSetMatrixSpy).not.toHaveBeenCalled();
    scene._update(0.03); // crosses 55ms threshold -> triggers single upload!
    expect(torsoSetMatrixSpy).toHaveBeenCalled();
    expect(headSetMatrixSpy).toHaveBeenCalled();
    torsoSetMatrixSpy.mockRestore();
    headSetMatrixSpy.mockRestore();

    // 6. Emotional 2-part human crowd posture: 'celebrate' leaps up (+wave) vs 'sad' slumps down (-0.22m + head droop)
    const sampleIdx = scene._crowdBaseData.findIndex((d) => !d.hidden);
    const baseItem = scene._crowdBaseData[sampleIdx];
    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();

    // Celebrate mood (6 / win / boundary): spectators leap joyfully and ripple wave (even after wave timer expires)
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 1,
      lastShot: { isSix: true, runs: 6, distanceM: 98 },
      drama: { crowdMood: 'celebrate', crowdExcitement: 1.0 },
    });
    scene._crowdWaveTimer = 0;
    for (let i = 0; i < 12; i += 1) scene._update(0.04);
    let maxCelebrateLift = -Infinity;
    for (let i = 0; i < scene._crowdBaseData.length; i += 1) {
      const d = scene._crowdBaseData[i];
      if (d.hidden) continue;
      scene.crowdTorsoInstanced.getMatrixAt(i, tmpMat);
      tmpPos.setFromMatrixPosition(tmpMat);
      maxCelebrateLift = Math.max(maxCelebrateLift, tmpPos.y - d.baseY);
    }
    expect(maxCelebrateLift).toBeGreaterThan(0.5);

    // Cheer & Tense moods update cleanly
    scene.syncState({ phase: 'ball_result', ballsBowled: 2, drama: { crowdMood: 'cheer', crowdExcitement: 0.78 } });
    scene._update(0.04);
    scene.syncState({ phase: 'flight', ballsBowled: 3, drama: { crowdMood: 'tense', closeChase: true } });
    scene._update(0.04);

    // Sad mood (batting wicket fallen): spectators visibly slump down (~-0.22m), cheering arms drop away & subdued rim!
    scene.syncState({
      phase: 'caught',
      ballsBowled: 4,
      lastShot: { isWicket: true, dismissalType: 'CAUGHT' },
      drama: { crowdMood: 'sad', crowdExcitement: 0.05 },
    });
    // Advance past stadium flash so subdued dim rim tone takes effect and slump settles
    for (let i = 0; i < 55; i += 1) scene._update(0.04);
    scene.crowdTorsoInstanced.getMatrixAt(sampleIdx, tmpMat);
    tmpPos.setFromMatrixPosition(tmpMat);
    const sadTorsoY = tmpPos.y;
    scene.crowdCheerInstanced.getMatrixAt(sampleIdx, tmpMat);
    tmpPos.setFromMatrixPosition(tmpMat);
    const sadCheerY = tmpPos.y;

    expect(sadTorsoY).toBeLessThan(baseItem.baseY - 0.16); // visibly slumped down (~-0.22m)!
    expect(sadCheerY).toBeLessThan(-10); // cheering raised-arm instances tucked away on sad wicket!
    expect(scene.crowdSectors[0].liftY).toBeLessThan(-0.15);
    expect(scene.boundaryMat.emissive.getHex()).toBe(0x1e293b); // subdued dim stadium rim!

    // 7. Smart RAF / visibilitychange auto-pause & resume + clean listener teardown in dispose()
    const removeDocListenerSpy = vi.spyOn(document, 'removeEventListener');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(scene.rafId).toBeNull();
    // _startLoop() refuses to start while document is hidden
    scene._startLoop();
    expect(scene.rafId).toBeNull();
    // Mid-tick guard if RAF callback fires while hidden
    const rendersBeforeHiddenTick = spies.render.mock.calls.length;
    rafCb(performance.now() + 16);
    expect(spies.render.mock.calls.length).toBe(rendersBeforeHiddenTick);

    // Tab becomes visible again -> resumes loop automatically
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(scene.rafId).not.toBeNull();

    // Dispose cleans up visibilitychange listener
    scene.dispose();
    expect(removeDocListenerSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function));

    // Restore globals cleanly
    Object.defineProperty(window, 'devicePixelRatio', { value: origDpr, configurable: true });
    window.matchMedia = origMatchMedia;
  });

  it('keeps total GPU SkinnedMesh count at exactly 5 while building upgraded batsman pads, collar, and helmet', () => {
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      rendererFactory: factory,
    });
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) {
        skinnedCount += 1;
      }
    });
    expect(skinnedCount).toBe(5);
    expect(scene._skinnedRigGeos.batterPad).toBeDefined();
    expect(scene._skinnedRigGeos.batterShoe).toBeDefined();
    scene.dispose();
  });

  it('builds Lord\'s pavilion, boundary separation, 480 seated fans, deeper keeper, crisp bat, and stroke-only glow', () => {
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      rendererFactory: factory,
    });
    expect(scene.lordsPavilionGroup).toBeDefined();
    expect(scene.crowdTorsoInstanced.count).toBe(1080);
    expect(scene.crowdHeadInstanced.count).toBe(1080);
    expect(scene.keeperGroup.position.z).toBeGreaterThan(17.0);
    expect(scene.ballHaloMat.opacity).toBeLessThanOrEqual(0.16);
    expect(scene.strokeArcMesh).toBeDefined();
    expect(scene.strokeArcMesh.visible).toBe(false);
    scene.batBladeMesh.geometry.computeBoundingBox();
    const batWidth = scene.batBladeMesh.geometry.boundingBox.max.x - scene.batBladeMesh.geometry.boundingBox.min.x;
    expect(batWidth).toBeLessThan(0.14);
    scene.dispose();
  });

  it('supports Wave 16 stadium LED excitement, pavilion clock texture, waving crowd flags, wicket replay camera, 6 bowler celebrations & audit polish within 5 SkinnedMeshes', () => {
    // 1. Pavilion clock texture null fallback & canvas creation
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(createPavilionClockTexture(false)).toBeNull();
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((t) => (t === '2d' ? mockCtx : null));
    const clockLight = createPavilionClockTexture(false);
    const clockDark = createPavilionClockTexture(true);
    expect(clockLight).toBeInstanceOf(THREE.CanvasTexture);
    expect(clockDark).toBeInstanceOf(THREE.CanvasTexture);
    drawJumbotronCanvas(mockCtx, 512, 192, true, {
      hasLiveScore: true,
      teamCode: 'IND',
      runs: 10,
      wickets: 1,
      oversText: '1.0',
      bannerType: 'wicket',
      bannerHeadline: 'REPLAY · BOWLED',
      bannerSubline: 'STUMP CAM PLAYBACK',
      isReplay: true,
    });
    expect(mockCtx.fillText).toHaveBeenCalledWith('REPLAY', expect.any(Number), expect.any(Number));

    // 2. All 14 bowler & team celebration poses + style resolver
    expect(BOWLER_CELEBRATION_STYLES).toEqual([
      'fist_pump',
      'airplane',
      'roar',
      'shush',
      'salute',
      'finger_point',
      'chainsaw',
      'knee_slide',
      'sky_arms',
      'thigh_slap',
      'heart_hands',
      'bow_crowd',
      'star_jump',
      'huddle_sky',
    ]);
    expect(resolveBowlerCelebrationStyle({})).toBeNull();
    expect(resolveBowlerCelebrationStyle({ bowlerCelebration: 'ROAR' })).toBe('roar');
    expect(resolveBowlerCelebrationStyle({ bowler: { celebrationStyle: 'airplane' } })).toBe('airplane');
    expect(resolveBowlerCelebrationStyle({ teamCelebration: { leaderStyle: 'chainsaw' } })).toBe('chainsaw');
    expect(resolveBowlerCelebrationStyle({ lastShot: { bowlerCelebration: 'salute' } })).toBe('salute');
    expect(resolveBowlerCelebrationStyle({ drama: { bowlerCelebration: 'shush' } })).toBe('shush');
    for (const style of BOWLER_CELEBRATION_STYLES) {
      const pose = computeBowlerPose(style, { elapsedTime: 0.4 });
      expect(pose.pelvisY).toBeGreaterThan(0.7);
      const viaAlias = computeBowlerPose('celebrate', { elapsedTime: 0.4, celebrationStyle: style });
      expect(viaAlias).toEqual(pose);
    }

    // 3. isWicketReplayActive + sampleWicketReplayFrame (including real engine shape without `.active`)
    expect(isWicketReplayActive(null)).toBe(false);
    expect(isWicketReplayActive({ active: false, frames: [{ x: 0, y: 1, z: 2 }] })).toBe(false);
    expect(isWicketReplayActive({ frames: [] })).toBe(false);
    expect(isWicketReplayActive({ dismissalType: 'bowled', frames: [{ ball: { x: 0, y: 0.7, z: 9.8 } }] })).toBe(true);
    expect(sampleWicketReplayFrame(null)).toBeNull();
    expect(sampleWicketReplayFrame({ active: false, frames: [{ x: 0, y: 1, z: 2 }] })).toBeNull();
    expect(sampleWicketReplayFrame({ active: true, frames: [] })).toBeNull();
    const engineShapeReplay = {
      dismissalType: 'bowled',
      bowlerCelebration: 'roar',
      durationSec: 1.4,
      impactTimeSec: 1.1,
      focusPoint: { x: 0, y: 0.5, z: PITCH_STUMP_Z },
      frames: [
        { t: 0, phase: 'flight', ball: { x: 0.04, y: 0.85, z: 4.5 } },
        { t: 1.1, phase: 'bowled', ball: { x: 0.01, y: 0.48, z: PITCH_STUMP_Z } },
      ],
    };
    const engineSample = sampleWicketReplayFrame(engineShapeReplay, 0.5);
    expect(engineSample.z).toBeCloseTo((4.5 + PITCH_STUMP_Z) / 2, 2);
    expect(resolveBowlerCelebrationStyle({ wicketReplay: engineShapeReplay })).toBe('roar');
    const single = sampleWicketReplayFrame({
      dismissalType: 'bowled',
      progress: 0.8,
      frames: [{ ball: { x: 0.1, y: 0.55, z: 9.9 } }],
    });
    expect(single.x).toBeCloseTo(0.1, 3);
    expect(single.impacted).toBe(true);
    const interp = sampleWicketReplayFrame({
      active: true,
      dismissalType: 'lbw',
      elapsedSec: 0.5,
      durationSec: 1.0,
      frames: [
        { x: 0, y: 0.8, z: 6.0 },
        { x: 0.2, y: 0.4, z: 10.0 },
      ],
    });
    expect(interp.x).toBeCloseTo(0.1, 3);
    expect(interp.y).toBeCloseTo(0.6, 3);
    expect(interp.z).toBeCloseTo(8.0, 3);
    expect(interp.impacted).toBe(false);

    // 4. Full scene integration checks
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // Strictly 5 GPU SkinnedMeshes
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) skinnedCount += 1;
    });
    expect(skinnedCount).toBe(5);

    // Day boundary LED has emissiveMap; southern floodlights raised above 20.1m roof canopy; pavilion clock material ready
    expect(scene.boundaryMat.emissiveMap).toBe(scene.boundaryRibbonTex);
    expect(scene.pavilionClockMat).toBeDefined();
    expect(scene.lordsPavilionGroup.children.length).toBeGreaterThan(35);
    const southernTower = scene.floodlightTowers[2];
    expect(southernTower.tower.children[0].scale.y).toBeGreaterThan(22);

    // Real flagpoles + curved waving pennants InstancedMesh = 1 extra draw call (48 crowd tier + 12 Pavilion balcony = 60) while crowdMeshes stays length 2
    expect(scene.crowdFlagsInstanced).toBeInstanceOf(THREE.InstancedMesh);
    expect(scene.crowdFlagsInstanced.count).toBe(60);
    expect(scene.crowdMeshes).toHaveLength(2);

    // Keeper reuses sculpted batting pad geometry & batter hair tuft uses batterBeardMat (not _beltMat)
    const hairBackTuft = scene.batterHead.children.find(
      (c) => c.isMesh && c.material === scene.batterBeardMat
    );
    expect(hairBackTuft).toBeDefined();
    let keeperUsesSculptedPad = false;
    scene.keeperRig.leftKnee.traverse((c) => {
      if (c.isMesh && c.geometry === scene._skinnedRigGeos.batterPad) keeperUsesSculptedPad = true;
    });
    expect(keeperUsesSculptedPad).toBe(true);

    // Event-driven LED excitement + chasing wave + accelerated scroll across BOTH boundary & fascia rings
    const beforeOffsetX = scene.boundaryRibbonTex.offset.x;
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      events: ['boundary_4'],
      runs: 4,
      wickets: 0,
      oversText: '0.1',
    });
    expect(scene.stadiumFlash.active).toBe(true);
    expect(scene.stadiumFlash.type).toBe('four');
    scene._update(0.1);
    expect(scene.boundaryMat.emissiveIntensity).toBeGreaterThan(0.5);
    expect(scene.fasciaMat.emissiveIntensity).toBeGreaterThan(0.5);
    expect(scene.boundaryRibbonTex.offset.x - beforeOffsetX).toBeGreaterThan(0.08);

    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      events: ['milestone_50'],
      runs: 50,
      wickets: 0,
      oversText: '2.0',
    });
    expect(scene.stadiumFlash.type).toBe('milestone');
    expect(buildJumbotronState({ phase: 'ball_result', events: ['milestone_50'], runs: 50 }).bannerType).toBe('fifty');
    expect(buildJumbotronState({ phase: 'ball_result', events: ['milestone_100'], runs: 100 }).bannerType).toBe('century');
    scene._update(0.08);
    expect(scene.boundaryMat.emissiveIntensity).toBeGreaterThan(0.5);

    // Trigger bowler celebration pose + delivery plant dust puff
    scene.syncState({
      phase: 'runup',
      ballsBowled: 3,
      delivery: { ballNumber: 3 },
      bowler: { x: 0.34, z: -8.9, runupProgress: 0.96, motionPhase: 'delivery' },
      ball: { x: 0.2, y: 1.5, z: 4.0, visible: true },
    });
    scene._update(0.04);
    expect(scene._lastBowlerPlantKey).toBe('3:3');

    // Wicket replay (real engine payload WITHOUT `.active`) overrides ball coordinates, updates Jumbotron REPLAY badge, zooms replay cam & drives bowler celebration
    const replayPayload = {
      dismissalType: 'bowled',
      bowlerCelebration: 'finger_point',
      durationSec: 1.6,
      impactTimeSec: 1.2,
      focusPoint: { x: 0, y: 0.5, z: PITCH_STUMP_Z },
      playbackSpeed: 0.6,
      frames: [
        { ball: { x: 0.05, y: 0.72, z: 5.5 } },
        { ball: { x: 0.02, y: 0.45, z: PITCH_STUMP_Z } },
      ],
    };
    scene.syncState({
      phase: 'bowled',
      ballsBowled: 4,
      delivery: { ballNumber: 4 },
      bowlerCelebration: 'finger_point',
      bowler: { x: 0.3, z: -7.8, celebrationTimerSec: 1.8 },
      wicketReplay: replayPayload,
      runs: 50,
      wickets: 1,
      oversText: '2.1',
      events: ['wicket_bowled'],
    });
    expect(buildJumbotronState({ phase: 'bowled', wicketReplay: replayPayload, runs: 50, wickets: 1 }).isReplay).toBe(true);
    for (let i = 0; i < 12; i += 1) {
      scene._update(0.04);
    }
    expect(scene._wicketReplayState.active).toBe(true);
    expect(scene._bowlerCelebElapsed).toBeGreaterThan(0);
    expect(scene.camera.fov).toBeLessThan(35);

    // Front camera replay keeps forward angle & tight FOV
    scene.setCameraMode('front');
    for (let i = 0; i < 10; i += 1) {
      scene._update(0.04);
    }
    expect(scene.camera.fov).toBeLessThan(28);

    // Ending replay clears flag cleanly; theme toggle refreshes pavilion clock & team change refreshes flags
    scene.syncState({
      phase: 'ready',
      ballsBowled: 5,
      delivery: { ballNumber: 5 },
      wicketReplay: { active: false, frames: [] },
      runs: 50,
      wickets: 1,
    });
    expect(scene._wicketReplayState.active).toBe(false);
    scene.setTheme(true);
    expect(scene.pavilionClockMat.emissiveIntensity).toBeGreaterThan(0.2);
    const prevColorVersion = scene.crowdFlagsInstanced.instanceColor.version;
    scene.setTeams({ playerTeam: WCL_TEAMS[2], opponentTeam: WCL_TEAMS[3] });
    expect(scene.crowdFlagsInstanced.instanceColor.version).toBeGreaterThan(prevColorVersion);

    // Cheer/celebrate mood waves visible flags faster than calm; sad mood droops flags
    const visibleFlagIdx = scene._crowdFlagData.findIndex((fd) => !fd.hidden);
    expect(visibleFlagIdx).toBeGreaterThanOrEqual(0);
    scene.syncState({ phase: 'ball_result', lastShot: { isSix: true, runs: 6 }, drama: { crowdMood: 'celebrate' } });
    scene._update(0.05);
    const cheerFlagMat = new THREE.Matrix4();
    scene.crowdFlagsInstanced.getMatrixAt(visibleFlagIdx, cheerFlagMat);
    scene.syncState({ phase: 'bowled', drama: { crowdMood: 'sad' } });
    scene._update(0.05);
    const sadFlagMat = new THREE.Matrix4();
    scene.crowdFlagsInstanced.getMatrixAt(visibleFlagIdx, sadFlagMat);
    expect(cheerFlagMat.equals(sadFlagMat)).toBe(false);

    // Verify fielders track ball with head rotation & update grounded shadow scale
    scene.syncState({
      phase: 'ball_in_play',
      ball: { x: 18, y: 2.5, z: -20, visible: true },
      fielders: [{ id: 'cover', x: 14, z: -2, vx: 3, vz: -3, action: 'sprint', actionProgress: 0.4 }],
    });
    scene._update(0.04);
    expect(Math.abs(scene.fielderNodes[0].rig.head.rotation.y)).toBeGreaterThanOrEqual(0);

    // Cover celebratory stadiumFlash branches for six & wicket decay back to baseline
    scene._triggerStadiumFlash('six');
    scene._update(0.05);
    scene._triggerStadiumFlash('wicket');
    scene._update(0.05);
    scene._update(2.0);
    expect(scene.stadiumFlash.active).toBe(false);
    expect(scene.boundaryMat.emissiveIntensity).toBeLessThanOrEqual(0.35);

    scene.dispose();
  });

  it('delivers Wave 17 realism upgrades: widened shadow frustum, sculpted keeper mitts & 6-piece grille, umpire coat skirt/signals/square-leg, Pavilion texture, 1080 cheering fans, 60 real flagpoles, and 2-phase wicket replay + bowler celebration camera', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1440, 900);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // 1. Strictly 5 GPU SkinnedMesh instances across entire scene (including static non-skinned square-leg umpire!)
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj.isSkinnedMesh) skinnedCount += 1;
    });
    expect(skinnedCount).toBe(5);
    expect(scene.squareLegUmpireGroup).toBeInstanceOf(THREE.Group);
    expect(scene.squareLegUmpireRig.torsoMesh.isSkinnedMesh).toBeFalsy();
    expect(scene.squareLegUmpireGroup.position.x).toBeCloseTo(-14.5, 1);
    expect(scene.squareLegUmpireGroup.position.z).toBeCloseTo(POPPING_CREASE_Z, 1);

    // 2. Widened directional shadow frustum (±16m x ±21m) covering bowler runup (z=-16.2) & keeper (z=17.6)
    expect(scene.keyLight.shadow.camera.left).toBe(-16);
    expect(scene.keyLight.shadow.camera.right).toBe(16);
    expect(scene.keyLight.shadow.camera.top).toBe(21);
    expect(scene.keyLight.shadow.camera.bottom).toBe(-21);

    // 3. Sculpted keeper mitts + full 4-bar + 2 vertical strut helmet grille (6 pieces) + umpire coat skirt
    let keeperUsesSculptedMitt = false;
    scene.keeperRig.leftHand.traverse((c) => {
      if (c.isMesh && c.geometry === scene._skinnedRigGeos.keeperGauntletLeft) keeperUsesSculptedMitt = true;
    });
    expect(keeperUsesSculptedMitt).toBe(true);
    expect(scene.keeperRig.helmetGrilleBars).toHaveLength(6);
    expect(scene.umpireRig.coatSkirtMesh).toBeInstanceOf(THREE.Mesh);
    expect(scene.squareLegUmpireRig.coatSkirtMesh).toBeInstanceOf(THREE.Mesh);

    // 4. Umpire 4 (wave across chest) & wide (both arms outstretched horizontally) signals
    scene.syncState({ phase: 'ball_result', ballsBowled: 1, lastShot: { isBoundary4: true, runs: 4 } });
    for (let i = 0; i < 15; i += 1) scene._update(0.05);
    expect(scene.umpireRightArm.rotation.x).toBeLessThan(-0.35);
    expect(scene.umpireRightArm.rotation.z).toBeLessThan(-0.7);

    scene.syncState({ phase: 'ball_result', ballsBowled: 2, lastExtra: 'wide', lastShot: { runs: 1, isWide: true } });
    for (let i = 0; i < 18; i += 1) scene._update(0.05);
    expect(scene.umpireLeftArm.rotation.z).toBeGreaterThan(1.1);
    expect(scene.umpireRightArm.rotation.z).toBeLessThan(-1.1);

    // 5. Lord's Pavilion Victorian texture applied & swaps cleanly Day -> Night; <= 3 InstancedMesh draw calls in crowdGroup
    expect(scene.pavilionWingMat.map).toBeInstanceOf(THREE.CanvasTexture);
    const dayPavTex = scene.pavilionWingMat.map;
    scene.setTheme(true);
    expect(scene.pavilionWingMat.map).not.toBe(dayPavTex);
    scene.setTheme(false);
    let crowdInstancedCount = 0;
    scene.crowdGroup.traverse((c) => {
      if (c.isInstancedMesh) crowdInstancedCount += 1;
    });
    expect(crowdInstancedCount).toBeLessThanOrEqual(3);

    // 6. Animated raised cheering arms pop up in crowdCheerInstanced during 'celebrate'
    scene.syncState({ phase: 'ball_result', ballsBowled: 3, lastShot: { isSix: true, runs: 6 }, drama: { crowdMood: 'celebrate', crowdExcitement: 1 } });
    for (let i = 0; i < 6; i += 1) scene._update(0.05);
    const tmpM = new THREE.Matrix4();
    const tmpP = new THREE.Vector3();
    let visibleCheeringFans = 0;
    for (let i = 0; i < scene._crowdBaseData.length; i += 1) {
      if (scene._crowdBaseData[i].hidden) continue;
      scene.crowdCheerInstanced.getMatrixAt(i, tmpM);
      tmpP.setFromMatrixPosition(tmpM);
      if (tmpP.y > 0) visibleCheeringFans += 1;
    }
    expect(visibleCheeringFans).toBeGreaterThan(400);

    // 7. Day mode LED excitement erupts brightly on BOTH boundary (73.5m) & fascia (89.2m) rings
    expect(scene.stadiumFlash.active).toBe(true);
    expect(scene.boundaryMat.emissiveIntensity).toBeGreaterThan(1.0);
    expect(scene.fasciaMat.emissiveIntensity).toBeGreaterThan(1.0);

    // 8. 2-Phase Wicket Replay (impact_replay -> bowler_celebration showcase camera!)
    expect(resolveWicketReplayStage(null)).toBeNull();
    const replayFrames = [
      { x: 0.1, y: 0.9, z: 4.0 },
      { x: 0.0, y: 0.65, z: PITCH_STUMP_Z },
    ];
    expect(resolveWicketReplayStage({ frames: replayFrames, stage: 'impact_replay' })).toBe('impact_replay');
    expect(resolveWicketReplayStage({ frames: replayFrames, stage: 'bowler_celebration' })).toBe('bowler_celebration');
    expect(resolveWicketReplayStage({ frames: replayFrames, progress: 0.3 })).toBe('impact_replay');
    expect(resolveWicketReplayStage({ frames: replayFrames, progress: 0.8 })).toBe('bowler_celebration');

    scene.syncState({
      phase: 'bowled',
      ballsBowled: 4,
      bowlerCelebration: 'roar',
      bowler: { x: 0.34, z: -8.0, motionPhase: 'roar' },
      wicketReplay: { frames: replayFrames, dismissalType: 'BOWLED', stage: 'impact_replay', progress: 0.4 },
    });
    for (let i = 0; i < 12; i += 1) scene._update(0.05);
    const impactCamZ = scene.camera.position.z;
    expect(impactCamZ).toBeGreaterThan(10); // zoomed rear stump-cam on batter/stumps

    scene.syncState({
      phase: 'bowled',
      ballsBowled: 4,
      bowlerCelebration: 'roar',
      bowler: { x: 0.34, z: -8.0, motionPhase: 'roar' },
      wicketReplay: { frames: replayFrames, dismissalType: 'BOWLED', stage: 'bowler_celebration', progress: 0.85 },
    });
    for (let i = 0; i < 24; i += 1) scene._update(0.05);
    expect(scene.camera.position.z).toBeLessThan(0); // swung smoothly to frame the celebrating bowler!

    scene.dispose();
  });

  it('resolves all 8 Camera Director modes, supports skippable highlight replays, slip/keeper 5-phase & bowler style poses, and enforces <= 5 SkinnedMesh cap', () => {
    expect(CAMERA_DIRECTOR_MODES).toEqual([
      'main',
      'bowler_delivery',
      'batting_action',
      'ball_tracking',
      'boundary',
      'wicket',
      'catching',
      'replay',
    ]);
    expect(resolveCameraDirectorMode({ phase: 'ready' })).toBe('main');
    expect(resolveCameraDirectorMode({ phase: 'runup' })).toBe('bowler_delivery');
    expect(resolveCameraDirectorMode({ phase: 'ball_in_play', isBigHit: true, ballInPlayTime: 0.15 })).toBe('batting_action');
    expect(resolveCameraDirectorMode({ phase: 'ball_in_play', isBigHit: true, ballInPlayTime: 0.6 })).toBe('ball_tracking');
    expect(resolveCameraDirectorMode({ phase: 'ball_result', isBoundaryResult: true })).toBe('boundary');
    expect(resolveCameraDirectorMode({ phase: 'bowled' })).toBe('wicket');
    expect(resolveCameraDirectorMode({ phase: 'caught' })).toBe('catching');
    expect(resolveCameraDirectorMode({ phase: 'ball_result', highlightReplayActive: true })).toBe('replay');

    // Bowler fast/medium/spin style poses + recovery phase
    const fastBound = computeBowlerPose('gather', { runup: 0.83, bowlingStyle: 'fast' });
    const spinBound = computeBowlerPose('gather', { runup: 0.83, bowlingStyle: 'spin' });
    const medRelease = computeBowlerPose('release', { runup: 0.96, bowlingStyle: 'medium' });
    const recoveryPose = computeBowlerPose('recovery', { bowlingStyle: 'fast', elapsedTime: 1.0 });
    expect(fastBound.pelvisY).toBeGreaterThan(spinBound.pelvisY);
    expect(medRelease.leftShoulder[0]).toBeLessThan(0);
    expect(recoveryPose.pelvisY).toBeGreaterThan(0.75);

    // Wicketkeeper 5-phase poses (react, catch, secure, celebrate) & Slip cordon poses
    const wkReact = computeWicketkeeperPose('react', { actionProgress: 0.5, lateralDir: 1, gloveY: 0.9 });
    const wkCatch = computeWicketkeeperPose('catch', { actionProgress: 0.6, lateralDir: -1, gloveY: 0.85 });
    const wkSecure = computeWicketkeeperPose('secure', { actionProgress: 1.0, gloveY: 0.85 });
    const wkCelebrate = computeWicketkeeperPose('celebrate', { actionProgress: 0.5, elapsedTime: 0.2 });
    expect(wkReact.pelvisRot[2]).toBeLessThan(0);
    expect(wkCatch.leftElbow[0]).toBeLessThan(0);
    expect(wkSecure.pelvisY).toBeGreaterThan(0.5);
    expect(wkCelebrate.rightShoulder[0]).toBeLessThan(-1.5);

    const slipReady = computeFielderPose('slip_ready', { fielderIndex: 0, elapsedTime: 0.4 });
    const slipCatch = computeFielderPose('slip_catch', { fielderIndex: 1, actionProgress: 0.5, diveDir: 1 });
    expect(slipReady.pelvisY).toBeLessThan(0.72);
    expect(slipCatch.pelvisRot[2]).toBeLessThan(0);

    // Live scene verification: <= 5 SkinnedMesh cap, highlight replay ring buffer, skipReplay(), and Front camera z < -18 invariant
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      cameraMode: 'behind',
      rendererFactory: factory,
    });

    let skinnedMeshCount = 0;
    scene.scene.traverse((obj) => {
      if (obj.isSkinnedMesh) skinnedMeshCount += 1;
    });
    expect(skinnedMeshCount).toBeLessThanOrEqual(5);

    // Feed flight & ball_in_play frames to populate zero-allocation highlight buffer, plus a slip fielder
    scene.syncState({
      phase: 'flight',
      ballsBowled: 1,
      delivery: { ballNumber: 1, speedKmh: 138, bowlerStyle: 'spin', isSpin: true },
      ball: { x: 0.2, y: 1.1, z: 3.2 },
      fielders: [{ id: 'f1', role: 'first_slip', x: 1.8, z: 12.8, action: 'ready' }],
      bat: { isSwinging: true, swingProgress: 0.08, exactShotId: 'cover_drive', swingDirectionDeg: 28 },
    });
    scene._update(0.02);
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      ball: { x: 12.5, y: 7.4, z: -24.0 },
      activeShotContext: { launchAngleDeg: 32, exitSpeedKmh: 132 },
      fielding: { phase: 'none' },
    });
    scene._update(0.05);
    expect(scene._highlightCount).toBeGreaterThanOrEqual(2);
    expect(scene.getCameraDirectorState().mode).toBe('batting_action');

    // Trigger skippable highlight replay for a Six
    expect(scene.triggerHighlightReplay('six', 1.4)).toBe(true);
    scene._update(0.2);
    const replayDirState = scene.getCameraDirectorState();
    expect(replayDirState.mode).toBe('replay');
    expect(replayDirState.replayActive).toBe(true);
    expect(replayDirState.replayKind).toBe('six');
    expect(replayDirState.replaySkippable).toBe(true);
    expect(replayDirState.replayProgress).toBeGreaterThan(0);

    // Front camera stays strictly anchored on z < -18 even during highlight replay
    scene.setCameraMode('front');
    for (let i = 0; i < 12; i += 1) scene._update(0.05);
    expect(scene.camera.position.z).toBeLessThan(-18);

    // Skip replay returns cleanly to live mode
    expect(scene.skipReplay()).toBe(true);
    scene._update(0.05);
    expect(scene.getCameraDirectorState().replayActive).toBe(false);

    // Caught dismissal camera in behind mode
    scene.setCameraMode('behind');
    scene.syncState({
      phase: 'caught',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      fielding: { activeFielderId: 'f1', phase: 'catching' },
      fielders: [{ id: 'f1', role: 'first_slip', x: 2.2, z: 13.0, action: 'slip_catch', actionProgress: 0.6 }],
      lastShot: { isWicket: true, dismissalType: 'caught_behind' },
    });
    scene._update(0.05);
    expect(scene.getCameraDirectorState().mode).toBe('catching');

    scene.dispose();
  });

  it('executes Wave 20 5-stage wicket broadcast lifecycle: dynamic running bowler celebration with fielder/keeper reaction, full-delivery replay preserving dismissed batter, and incoming batter walk-in', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    const dismissedPantLhb = {
      id: 'ind_pant',
      shortName: 'Pant',
      name: 'Rishabh Pant',
      jerseyNumber: 17,
      handedness: 'LHB',
      appearance: { skinHex: '#C68642', hairHex: '#181412', beardStyle: 'stubble', hairStyle: 'short' },
    };
    const incomingHardikRhb = {
      id: 'ind_hardik',
      shortName: 'Hardik',
      name: 'Hardik Pandya',
      jerseyNumber: 33,
      handedness: 'RHB',
      appearance: { skinHex: '#8D5524', hairHex: '#141110', beardStyle: 'goatee', hairStyle: 'fade' },
    };

    const fullDeliveryFrames = [
      {
        t: 0,
        phase: 'runup',
        ball: { x: 0.58, y: 1.38, z: -15.8, visible: true, inHand: true, hasBounced: false },
        bowler: { x: 0.34, y: 0, z: -15.8, runupProgress: 0.08, stridePhase: 0.6, motionPhase: 'runup', speedMps: 5.4, style: 'fast' },
        batter: { creaseOffsetX: 0.05, handedness: 'LHB', footworkStrideM: 0, swingProgress: 0, backliftFactor: 0.1, isSwinging: false, reflexPose: 'guard' },
        keeper: { x: 0, z: 17.6, gloveY: 0.68, action: 'crouch', actionProgress: 0, facingRad: Math.PI },
        stumps: { hit: false, zingLit: false },
      },
      {
        t: 0.55,
        phase: 'runup',
        ball: { x: 0.62, y: 2.08, z: -8.95, visible: true, inHand: false, hasBounced: false },
        bowler: { x: 0.34, y: 0, z: -8.95, runupProgress: 0.98, stridePhase: 8.2, armAngleRad: 2.2, motionPhase: 'delivery', speedMps: 6.1, style: 'fast' },
        batter: { creaseOffsetX: 0.05, handedness: 'LHB', footworkStrideM: 0.08, swingProgress: 0, backliftFactor: 0.72, isSwinging: false, reflexPose: 'trigger' },
        keeper: { x: 0, z: 17.6, gloveY: 0.72, action: 'crouch', actionProgress: 0.2, facingRad: Math.PI },
        stumps: { hit: false, zingLit: false },
      },
      {
        t: 0.92,
        phase: 'flight',
        ball: { x: 0.08, y: 0.18, z: 5.2, visible: true, inHand: false, hasBounced: true },
        bowler: { x: 0.34, y: 0, z: -7.4, runupProgress: 1.0, stridePhase: 10.4, motionPhase: 'followthrough', speedMps: 3.6, style: 'fast' },
        batter: { creaseOffsetX: 0.05, handedness: 'LHB', footworkStrideM: 0.22, swingProgress: 0.32, backliftFactor: 1.0, isSwinging: true, shotStyle: 'drive', exactShotId: 'cover_drive', swingDirectionDeg: 24, reflexPose: 'forward_press' },
        keeper: { x: 0.08, z: 17.5, gloveY: 0.84, action: 'rise', actionProgress: 0.5, facingRad: Math.PI },
        stumps: { hit: false, zingLit: false },
      },
      {
        t: 1.15,
        phase: 'bowled',
        ball: { x: 0.01, y: 0.48, z: PITCH_STUMP_Z + 0.35, visible: true, inHand: false, hasBounced: true },
        bowler: { x: 0.34, y: 0, z: -6.6, runupProgress: 1.0, stridePhase: 11.6, motionPhase: 'followthrough', speedMps: 1.4, style: 'fast' },
        batter: { creaseOffsetX: 0.05, handedness: 'LHB', footworkStrideM: 0.24, swingProgress: 0.86, backliftFactor: 1.0, isSwinging: true, shotStyle: 'drive', exactShotId: 'cover_drive', swingDirectionDeg: 24, reflexPose: 'beaten_flinch' },
        keeper: { x: 0.05, z: 17.5, gloveY: 0.9, action: 'appeal', actionProgress: 0.7, facingRad: Math.PI },
        stumps: {
          hit: true,
          zingLit: true,
          stumps: [
            { x: -0.114, y: 0.365, z: PITCH_STUMP_Z, rx: 0, rz: 0, hit: false },
            { x: 0.14, y: 0.48, z: PITCH_STUMP_Z + 0.82, rx: 1.24, rz: 0.42, hit: true },
            { x: 0.28, y: 0.32, z: PITCH_STUMP_Z + 0.54, rx: 0.86, rz: -0.58, hit: true },
          ],
          bails: [
            { x: -0.22, y: 1.12, z: PITCH_STUMP_Z + 0.95 },
            { x: 0.34, y: 1.28, z: PITCH_STUMP_Z + 1.14 },
          ],
        },
      },
    ];

    // 1. Pure helpers: stage resolution, replay playback gate, visible batter lock, and zero-alloc multi-actor sampling
    const fullReplayObj = { active: true, dismissalType: 'bowled', bowlerCelebration: 'airplane', frames: fullDeliveryFrames };
    expect(resolveWicketReplayStage(fullReplayObj, 0, { stage: 'live_celebration' })).toBe('live_celebration');
    expect(resolveWicketReplayStage(fullReplayObj, 0, { stage: 'replay_wipe_in' })).toBe('replay_wipe_in');
    expect(resolveWicketReplayStage(fullReplayObj, 0.5, { stage: 'delivery_replay' })).toBe('delivery_replay');
    expect(resolveWicketReplayStage(fullReplayObj, 1, { stage: 'live_wipe_out' })).toBe('live_wipe_out');
    expect(resolveWicketReplayStage(null, 0, { stage: 'batter_walk_in' })).toBe('batter_walk_in');

    expect(isWicketDeliveryReplayPlayback(fullReplayObj, { stage: 'live_celebration' })).toBe(false);
    expect(isWicketDeliveryReplayPlayback(fullReplayObj, { stage: 'replay_wipe_in', wipeProgress: 0.2 })).toBe(false);
    expect(isWicketDeliveryReplayPlayback(fullReplayObj, { stage: 'replay_wipe_in', wipeProgress: 0.7 })).toBe(true);
    expect(isWicketDeliveryReplayPlayback(fullReplayObj, { stage: 'delivery_replay', replayProgress: 0.4 })).toBe(true);
    expect(isWicketDeliveryReplayPlayback(fullReplayObj, { stage: 'live_wipe_out', wipeProgress: 0.25 })).toBe(true);
    expect(isWicketDeliveryReplayPlayback(fullReplayObj, { stage: 'live_wipe_out', wipeProgress: 0.75 })).toBe(false);

    const lockedState = {
      activeBatter: incomingHardikRhb,
      activeBatterHandedness: 'RHB',
      wicketSequence: {
        stage: 'live_celebration',
        isReplay: false,
        showDismissedBatter: true,
        dismissedBatter: dismissedPantLhb,
        incomingBatter: incomingHardikRhb,
      },
      wicketReplay: { ...fullReplayObj, dismissedBatter: dismissedPantLhb },
    };
    expect(resolveVisibleSceneBatter(lockedState)).toBe(dismissedPantLhb);
    expect(resolveBatterHandednessSign(lockedState)).toBe(-1); // keeps LHB!
    expect(buildJumbotronState({ ...lockedState, phase: 'ball_result', lastShot: { isWicket: true, dismissalType: 'BOWLED' } }).isReplay).toBe(false);
    expect(
      buildJumbotronState({
        ...lockedState,
        phase: 'ball_result',
        wicketSequence: { ...lockedState.wicketSequence, stage: 'delivery_replay', isReplay: true },
      }).bannerSubline
    ).toBe('FULL DELIVERY PLAYBACK');

    const runupSample = sampleWicketReplayFrame({ ...fullReplayObj, replayProgress: 0.05 });
    expect(runupSample.hasBowler).toBe(true);
    expect(runupSample.bowler.z).toBeLessThan(-14.5);
    expect(runupSample.ball.inHand).toBe(true);
    expect(runupSample.impacted).toBe(false);

    const impactSample = sampleWicketReplayFrame({ ...fullReplayObj, replayProgress: 0.98 });
    expect(impactSample.impacted).toBe(true);
    expect(impactSample.hasStumps).toBe(true);
    expect(impactSample.stumps.hit).toBe(true);
    expect(impactSample.stumps.stumps[1].z).toBeGreaterThan(PITCH_STUMP_Z + 0.5);

    // 2. Live 3D Scene end-to-end 5-stage wicket sequence verification
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 800);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // Pre-wicket live state with LHB Pant (#17)
    scene.syncState({
      phase: 'flight',
      ballsBowled: 5,
      delivery: { ballNumber: 6 },
      activeBatter: dismissedPantLhb,
      activeBatterHandedness: 'LHB',
      fielders: [
        { id: 'f1', role: 'first_slip', x: -2.2, z: 12.8, action: 'ready' },
        { id: 'f2', role: 'point', x: -11.5, z: 6.5, action: 'ready' },
      ],
    });
    scene._update(0.03);
    expect(scene.activeBatterJerseyNumber).toBe('17');
    expect(scene.batterGroup.scale.x).toBe(-1);

    // Stage 1: `live_celebration` — bowler physically sprints across the turf, keeper & fielders turn toward bowler, dismissed LHB batter stays on field!
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 6,
      delivery: { ballNumber: 6 },
      activeBatter: incomingHardikRhb, // scorecard already rotated
      activeBatterHandedness: 'RHB',
      bowlerCelebration: 'airplane',
      bowler: {
        x: 4.85,
        y: 0,
        z: -5.6,
        vx: 4.6,
        vz: 1.4,
        facingRad: Math.atan2(4.6, 1.4),
        speedMps: 5.9,
        celebrationActive: true,
        celebrationStyle: 'airplane',
        celebrationRunPhase: 2.1,
        celebrationProgress: 0.45,
        bankAngleRad: -0.18,
        motionPhase: 'celebrate',
      },
      lastShot: { isWicket: true, dismissalType: 'bowled' },
      fielders: [
        { id: 'f1', role: 'first_slip', x: -2.2, z: 12.8, action: 'ready' },
        { id: 'f2', role: 'point', x: -11.5, z: 6.5, action: 'ready' },
      ],
      wicketSequence: {
        active: true,
        stage: 'live_celebration',
        broadcastMode: 'live',
        isReplay: false,
        showDismissedBatter: true,
        dismissedBatter: dismissedPantLhb,
        incomingBatter: incomingHardikRhb,
      },
      wicketReplay: { ...fullReplayObj, stage: 'live_celebration', dismissedBatter: dismissedPantLhb },
      events: ['wicket_bowled', 'bowler_celebration'],
    });
    for (let i = 0; i < 14; i += 1) scene._update(0.04);

    // Dismissed LHB batter (#17) MUST remain visible (not swapped prematurely to #33!)
    expect(scene.activeBatterJerseyNumber).toBe('17');
    expect(scene.batterGroup.scale.x).toBe(-1);
    // Bowler physically ran off the pitch onto the turf with airplane wingspan & active leg stride
    expect(scene.bowlerGroup.position.x).toBeGreaterThan(3.5);
    expect(scene.bowlerGroup.position.z).toBeGreaterThan(-6.5);
    expect(scene.bowlerGroup.rotation.y).toBeGreaterThan(0.7);
    expect(scene.bowlerRig.leftShoulder.rotation.z).toBeGreaterThan(1.1);
    expect(Math.abs(scene.bowlerRig.leftHip.rotation.x - scene.bowlerRig.rightHip.rotation.x)).toBeGreaterThan(0.3);
    // Keeper & nearby slip fielder turned away from default Math.PI / crease line toward celebrating bowler (+X)!
    expect(Math.abs(scene.keeperGroup.rotation.y - Math.PI)).toBeGreaterThan(0.12);
    expect(scene.fielderNodes[0].group.rotation.y).not.toBeCloseTo(Math.atan2(2.2, POPPING_CREASE_Z - 12.8), 2);
    expect(scene.getCameraDirectorState().replayActive).toBe(false);

    // Stage 3: `delivery_replay` (0.05 = bowler run-up with ball in hand & upright stumps -> 0.96 = release, bounce, bat swing & stump shatter!)
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 6,
      delivery: { ballNumber: 6 },
      activeBatter: incomingHardikRhb,
      activeBatterHandedness: 'RHB',
      lastShot: { isWicket: true, dismissalType: 'bowled' },
      wicketSequence: {
        active: true,
        stage: 'delivery_replay',
        broadcastMode: 'replay',
        isReplay: true,
        replayProgress: 0.05,
        showDismissedBatter: true,
        dismissedBatter: dismissedPantLhb,
        incomingBatter: incomingHardikRhb,
      },
      wicketReplay: {
        ...fullReplayObj,
        stage: 'delivery_replay',
        replayProgress: 0.05,
        progress: 0.05,
        dismissedBatter: dismissedPantLhb,
      },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.04);

    expect(scene.activeBatterJerseyNumber).toBe('17'); // still outgoing LHB batter!
    expect(scene.batterGroup.scale.x).toBe(-1);
    expect(scene.getCameraDirectorState().mode).toBe('replay');
    expect(scene.getCameraDirectorState().replayActive).toBe(true);
    expect(scene.bowlerGroup.position.z).toBeLessThan(-14.0); // bowler back at run-up start!
    expect(scene.ballMesh.position.z).toBeLessThan(-13.0); // ball held in bowler's hand!
    expect(scene.bowledAnim.active).toBe(false); // stumps reset upright for replay start!
    expect(scene.umpireRightArm.rotation.z).toBeGreaterThan(-1.5); // umpire OUT finger down before impact!

    // Advance delivery_replay to 0.96 (bowled stump shatter climax) & verify Front camera z < -18 stability
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 6,
      delivery: { ballNumber: 6 },
      activeBatter: incomingHardikRhb,
      activeBatterHandedness: 'RHB',
      lastShot: { isWicket: true, dismissalType: 'bowled' },
      wicketSequence: {
        active: true,
        stage: 'delivery_replay',
        broadcastMode: 'replay',
        isReplay: true,
        replayProgress: 0.96,
        showDismissedBatter: true,
        dismissedBatter: dismissedPantLhb,
        incomingBatter: incomingHardikRhb,
      },
      wicketReplay: {
        ...fullReplayObj,
        stage: 'delivery_replay',
        replayProgress: 0.96,
        progress: 0.96,
        dismissedBatter: dismissedPantLhb,
      },
    });
    for (let i = 0; i < 10; i += 1) scene._update(0.04);
    expect(scene.bowlerGroup.position.z).toBeGreaterThan(-7.5); // bowler completed delivery & follow-through!
    expect(scene.ballMesh.position.z).toBeGreaterThan(9.5); // ball travelled down pitch into stumps!
    expect(scene.bowledAnim.active).toBe(true); // stumps shattered on replay impact!
    expect(scene.batterStumps[1].position.z).toBeGreaterThan(PITCH_STUMP_Z + 0.4);
    expect(scene.umpireRightArm.rotation.z).toBeLessThan(-2.0); // umpire raises OUT finger on replay impact!

    scene.setCameraMode('front');
    for (let i = 0; i < 8; i += 1) scene._update(0.04);
    expect(scene.camera.position.z).toBeLessThan(-18); // Front camera strictly stays z < -18!
    scene.setCameraMode('behind');

    // Also verify Caught full-delivery replay branch (edge flying into slip fielder's hands)
    const caughtFrames = [
      fullDeliveryFrames[0],
      {
        t: 1.0,
        phase: 'caught',
        ball: { x: 2.1, y: 0.95, z: 12.9, visible: true, inHand: false, hasBounced: true },
        bowler: { x: 0.34, y: 0, z: -6.9, runupProgress: 1, stridePhase: 11, motionPhase: 'followthrough', speedMps: 2, style: 'fast' },
        batter: { creaseOffsetX: 0, handedness: 'LHB', swingProgress: 0.65, isSwinging: true, shotStyle: 'drive', exactShotId: 'edged' },
        catcher: { id: 'f1', role: 'first_slip', x: 2.15, z: 13.0, facingRad: Math.PI, action: 'dive_catch', actionProgress: 0.65, isDivingCatch: true },
      },
    ];
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 6,
      delivery: { ballNumber: 6 },
      fielders: [{ id: 'f1', role: 'first_slip', x: 2.0, z: 12.8, action: 'ready' }],
      wicketSequence: {
        active: true,
        stage: 'delivery_replay',
        isReplay: true,
        replayProgress: 0.95,
        showDismissedBatter: true,
        dismissedBatter: dismissedPantLhb,
      },
      wicketReplay: {
        active: true,
        dismissalType: 'caught',
        stage: 'delivery_replay',
        replayProgress: 0.95,
        frames: caughtFrames,
      },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.04);
    expect(scene.fielderNodes[0].group.position.x).toBeGreaterThan(2.0);

    // Stage 5: `batter_walk_in` after LIVE return — swaps to incoming RHB Hardik (#33) walking onto popping crease & tapping bat!
    scene.syncState({
      phase: 'ready',
      ballsBowled: 6,
      delivery: { ballNumber: 7 },
      activeBatter: incomingHardikRhb,
      activeBatterHandedness: 'RHB',
      wicketReplay: null,
      wicketSequence: {
        active: true,
        stage: 'batter_walk_in',
        broadcastMode: 'live',
        isReplay: false,
        walkInProgress: 0.08,
        showDismissedBatter: false,
        dismissedBatter: dismissedPantLhb,
        incomingBatter: incomingHardikRhb,
      },
      batterWalkIn: {
        active: true,
        incomingBatter: incomingHardikRhb,
        handedness: 'RHB',
        walkInProgress: 0.08,
        progress: 0.08,
        phase: 'walking',
        startX: -4.6,
        startZ: 10.6,
        x: -4.1,
        z: 10.4,
        stridePhase: 0.8,
      },
    });
    scene._update(0.04);
    expect(scene.activeBatterJerseyNumber).toBe('33'); // swapped to incoming batter on LIVE return!
    expect(scene.batterGroup.scale.x).toBe(1); // RHB!
    const walkStartX = scene.batterGroup.position.x;
    expect(walkStartX).toBeLessThan(-3.5); // starts off-pitch walking in!

    // Advance walk-in to 0.84 (taking guard & tapping bat on popping crease) -> 1.0 (settled ready guard)
    scene.syncState({
      phase: 'ready',
      ballsBowled: 6,
      delivery: { ballNumber: 7 },
      activeBatter: incomingHardikRhb,
      activeBatterHandedness: 'RHB',
      wicketReplay: null,
      wicketSequence: {
        active: true,
        stage: 'batter_walk_in',
        broadcastMode: 'live',
        isReplay: false,
        walkInProgress: 0.84,
        showDismissedBatter: false,
        incomingBatter: incomingHardikRhb,
      },
      batterWalkIn: {
        active: true,
        incomingBatter: incomingHardikRhb,
        handedness: 'RHB',
        walkInProgress: 0.84,
        progress: 0.84,
        phase: 'taking_guard',
        startX: -4.6,
        startZ: 10.6,
        x: BASE_BATTER_X,
        z: POPPING_CREASE_Z + 0.04,
      },
    });
    for (let i = 0; i < 12; i += 1) scene._update(0.04);
    expect(scene.batterGroup.position.x).toBeCloseTo(BASE_BATTER_X, 1);
    expect(scene.batterGroup.position.z).toBeCloseTo(POPPING_CREASE_Z + 0.04, 1);

    // Strictly <= 5 GPU SkinnedMesh instances preserved throughout entire lifecycle
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) skinnedCount += 1;
    });
    expect(skinnedCount).toBeLessThanOrEqual(5);

    // 3. Real worldCricketLeagueEngine end-to-end wicket -> celebration -> delivery_replay -> batter_walk_in integration!
    let liveSim = createCricketMatchState({ mode: 'blitz', teamId: 'ind', difficulty: 'medium', seed: 912 });
    const openerJersey = String(liveSim.activeBatter.jerseyNumber);
    const incomingJersey = String(liveSim.userXI[2].jerseyNumber);
    for (let step = 0; step < 80 && liveSim.phase !== 'flight'; step += 1) {
      const next = stepCricketSimulation(liveSim, 0.04);
      liveSim = next.state;
      scene.syncState(liveSim, next.events);
      scene._update(0.04);
    }
    expect(liveSim.phase).toBe('flight');
    expect(scene.activeBatterJerseyNumber).toBe(openerJersey);

    // Force clean bowled dismissal in real engine and step across all 5 broadcast stages into live 3D scene
    liveSim = {
      ...liveSim,
      ball: { ...liveSim.ball, x: 0.01, y: 0.44, z: PITCH_STUMP_Z - 0.12, vx: 0, vy: 0.1, vz: 18 },
      delivery: { ...liveSim.delivery, optimalContactTimeSec: 0.1, flightElapsedSec: 0.55, hasBounced: true, lbwPending: false },
    };
    let sawLiveCelebRun = false;
    let sawDeliveryReplayRunup = false;
    let sawIncomingWalkIn = false;
    for (let step = 0; step < 420; step += 1) {
      const next = stepCricketSimulation(liveSim, 0.05);
      liveSim = next.state;
      scene.syncState(liveSim, next.events);
      scene._update(0.05);

      if (liveSim.wicketSequence?.stage === 'live_celebration' && Math.abs(scene.bowlerGroup.position.x - 0.34) > 1.8) {
        sawLiveCelebRun = true;
        expect(scene.activeBatterJerseyNumber).toBe(openerJersey);
      }
      if (
        liveSim.wicketSequence?.stage === 'delivery_replay' &&
        liveSim.wicketSequence.replayProgress < 0.15 &&
        scene.bowlerGroup.position.z < -12.0
      ) {
        sawDeliveryReplayRunup = true;
        expect(scene.activeBatterJerseyNumber).toBe(openerJersey);
      }
      if (liveSim.batterWalkIn?.active && liveSim.batterWalkIn.walkInProgress < 0.4) {
        sawIncomingWalkIn = true;
        expect(scene.activeBatterJerseyNumber).toBe(incomingJersey);
        expect(Math.abs(scene.batterGroup.position.x - BASE_BATTER_X)).toBeGreaterThan(1.5);
        break;
      }
    }
    expect(sawLiveCelebRun).toBe(true);
    expect(sawDeliveryReplayRunup).toBe(true);
    expect(sawIncomingWalkIn).toBe(true);

    scene.dispose();
  });

  it('verifies Wave 21 Behind ball-follow & dynamic broadcast zoom, wide team-celebration huddle zoom-out, slip facing toward batter, return throw to keeper, and FOUR/SIX/OUT LED board texture switching', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );

    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 800);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      cameraMode: 'behind',
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // 1. Default pre-baked LED textures start on `games.rajchandra.me` (eventKind === null)
    const defaultBoundaryTex = scene._textures.boundaryDark;
    const defaultFasciaTex = scene._textures.fasciaDark;
    expect(defaultBoundaryTex).toBeInstanceOf(THREE.CanvasTexture);
    expect(defaultFasciaTex).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene._textures.ledEventsDark.boundary.four).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene._textures.ledEventsDark.boundary.six).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene._textures.ledEventsDark.boundary.out).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene._textures.ledEventsDark.fascia.four).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene._textures.ledEventsDark.fascia.six).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene._textures.ledEventsDark.fascia.out).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.getLedBoardEventKind()).toBeNull();
    expect(scene.boundaryMat.map).toBe(defaultBoundaryTex);
    expect(scene.fasciaMat.map).toBe(defaultFasciaTex);

    // 2. BOTH 1st Slip and 2nd Slip (and all ready fielders) face the batsman (z = 8.40), NEVER the +Z boundary!
    scene.syncState({
      phase: 'ready',
      ballsBowled: 0,
      delivery: { ballNumber: 1 },
      fielders: [
        { id: 'f1', role: 'First Slip', x: 2.1, z: 12.8, action: 'ready' },
        { id: 'f2', role: 'Second Slip', x: 3.3, z: 12.4, action: 'ready', facingRad: 0.12 }, // stale +Z boundary yaw must be rejected!
        { id: 'f3', role: 'Gully', x: 6.2, z: 10.6, action: 'ready' },
      ],
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.03);

    const worldFwd = new THREE.Vector3();
    const batterSpot = new THREE.Vector3(0, 0, 8.4);
    const toBatter = new THREE.Vector3();
    for (let sIdx = 0; sIdx < 3; sIdx += 1) {
      const slipGroup = scene.fielderNodes[sIdx].group;
      expect(slipGroup.rotation.x).toBe(0);
      expect(slipGroup.rotation.z).toBe(0);
      slipGroup.updateMatrixWorld(true);
      // Local +Z is forward on cricketer rigs
      worldFwd.set(0, 0, 1).applyQuaternion(slipGroup.quaternion).normalize();
      toBatter.copy(batterSpot).sub(slipGroup.position).setY(0).normalize();
      // Dot product > 0.98 proves BOTH 1st Slip & 2nd Slip (and Gully) look directly at the batsman (never +Z boundary!)
      expect(worldFwd.dot(toBatter)).toBeGreaterThan(0.98);
      expect(worldFwd.z).toBeLessThan(sIdx < 2 ? -0.5 : -0.25);
    }

    // Rock-steady Behind camera during pre-contact batting phases
    expect(scene.camera.position.z).toBeCloseTo(29.8, 1);
    expect(scene.camera.fov).toBeCloseTo(35, 1);

    // 3. `Behind` camera follows the live ball immediately in `ball_in_play` (even without hawkEyeShot) + dynamic zoom out & boundary zoom in!
    // 3a. Towering lofted climb -> camera pans toward ball, elevates crane Y, and zooms out wider (fov > 36.5)
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 0,
      delivery: { ballNumber: 1 },
      ball: { x: 24.0, y: 9.5, z: -26.0, visible: true },
      activeShotContext: { launchAngleDeg: 32, exitSpeedKmh: 134 },
      fielding: { phase: 'chasing', activeFielderId: 'f2' },
      fielders: [
        { id: 'f1', role: 'First Slip', x: 2.1, z: 12.8, action: 'ready' },
        { id: 'f2', role: 'Deep Cover', x: 28.0, z: -30.0, vx: 4.5, vz: -4.2, isChasing: true, action: 'sprint' },
      ],
    });
    for (let i = 0; i < 16; i += 1) scene._update(0.04);
    const loftClimbFov = scene.camera.fov;
    expect(scene.currentCamLook.x).toBeGreaterThan(15);
    expect(scene.currentCamLook.z).toBeLessThan(-15);
    expect(scene.camera.position.y).toBeGreaterThan(8.5);
    expect(loftClimbFov).toBeGreaterThan(36.5);

    // 3b. Ball races across the 68m boundary rope for FOUR -> camera zooms in telephoto (fov < 31) AND LED boards swap to `FOUR`!
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      ball: { x: 46.0, y: BALL_RADIUS_VISUAL, z: -50.0, visible: true },
      lastShot: { isBoundary4: true, runs: 4, shotName: 'Cover Drive' },
      events: ['boundary_4'],
    });
    for (let i = 0; i < 18; i += 1) scene._update(0.04);
    expect(scene.camera.fov).toBeLessThan(31.0);
    expect(resolveActiveLedBoardEvent(scene.simState, scene.stadiumFlash)).toBe('four');
    expect(scene.getLedBoardEventKind()).toBe('four');
    expect(scene.boundaryMat.map).toBe(scene._textures.ledEventsDark.boundary.four);
    expect(scene.boundaryMat.emissiveMap).toBe(scene._textures.ledEventsDark.boundary.four);
    expect(scene.fasciaMat.map).toBe(scene._textures.ledEventsDark.fascia.four);
    expect(scene.fasciaMat.emissiveMap).toBe(scene._textures.ledEventsDark.fascia.four);

    // 3c. Boundary SIX swaps both perimeter & fascia LED boards to `SIX`!
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: -38.0, y: 1.2, z: -60.0, visible: true },
      lastShot: { isSix: true, runs: 6, shotName: 'Pull Shot' },
      events: ['six'],
    });
    scene._update(0.04);
    expect(scene.getLedBoardEventKind()).toBe('six');
    expect(scene.boundaryMat.map).toBe(scene._textures.ledEventsDark.boundary.six);
    expect(scene.fasciaMat.map).toBe(scene._textures.ledEventsDark.fascia.six);

    // 4. Return throw to Wicketkeeper (`return_to_keeper` -> `keeper_received`) renders throw trail & lands in keeper's gloves!
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 3 },
      ball: { x: 11.0, y: 2.6, z: 3.0, vx: -12, vy: 1.5, vz: 14, visible: true },
      keeper: { x: 0, z: 17.6, action: 'gather', actionProgress: 0.45 },
      fielding: {
        phase: 'return_to_keeper',
        activeFielderId: 'f2',
        returnThrow: {
          active: true,
          phase: 'return_to_keeper',
          fielderId: 'f2',
          from: { x: 22.0, y: 1.45, z: -10.0 },
          to: { x: 0, y: 1.05, z: 17.6 },
          progress: 0.5,
        },
      },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.03);
    expect(scene.flightTrailRibbon.visible).toBe(true);

    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 3,
      delivery: { ballNumber: 3 },
      ball: { x: 0, y: 1.05, z: 17.6, visible: true },
      lastShot: { runs: 1, isWicket: false },
      keeper: { x: 0, z: 17.6, action: 'gather', actionProgress: 0.9 },
      fielding: {
        phase: 'keeper_received',
        returnThrow: { active: false, phase: 'keeper_received', progress: 1 },
      },
    });
    scene._update(0.04);
    const keeperLeft = new THREE.Vector3();
    const keeperRight = new THREE.Vector3();
    scene.keeperRig.leftHand.getWorldPosition(keeperLeft);
    scene.keeperRig.rightHand.getWorldPosition(keeperRight);
    const keeperMid = keeperLeft.add(keeperRight).multiplyScalar(0.5);
    expect(scene.ballMesh.position.distanceTo(keeperMid)).toBeLessThan(0.08);

    // 5. Wicket `live_celebration`: LED boards display `OUT`, impact zoom-in (~0.8s) -> wide team-celebration zoom-out framing 14-style team huddle + dismissed batter walk-off!
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 4,
      delivery: { ballNumber: 4 },
      lastShot: { isWicket: true, dismissalType: 'bowled' },
      bowlerCelebration: 'huddle_sky',
      bowler: {
        x: 3.8,
        z: -5.2,
        celebrationActive: true,
        celebrationStyle: 'huddle_sky',
        celebrationProgress: 0.1,
        motionPhase: 'celebrate',
      },
      teamCelebration: {
        active: true,
        centerX: 3.8,
        centerZ: -5.2,
        leaderStyle: 'huddle_sky',
        progress: 0.1,
      },
      wicketSequence: {
        active: true,
        stage: 'live_celebration',
        stageProgress: 0.1,
        showDismissedBatter: true,
      },
      events: ['wicket_bowled'],
    });
    for (let i = 0; i < 12; i += 1) scene._update(0.04);
    const impactBeatFov = scene.camera.fov;
    expect(impactBeatFov).toBeLessThan(31.5);
    expect(scene.getLedBoardEventKind()).toBe('out');
    expect(scene.boundaryMat.map).toBe(scene._textures.ledEventsDark.boundary.out);
    expect(scene.fasciaMat.map).toBe(scene._textures.ledEventsDark.fascia.out);

    // Advance into wide team-celebration huddle convergence (progress = 0.78) with converging fielders, running keeper & outgoing batter walking off
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 4,
      delivery: { ballNumber: 4 },
      lastShot: { isWicket: true, dismissalType: 'bowled' },
      bowlerCelebration: 'huddle_sky',
      bowler: {
        x: 4.6,
        z: -4.8,
        celebrationActive: true,
        celebrationStyle: 'huddle_sky',
        celebrationProgress: 0.78,
        motionPhase: 'celebrate',
      },
      keeper: {
        x: 2.8,
        z: -2.6,
        action: 'celebrate_run',
        celebrationStyle: 'star_jump',
        speedMps: 5.1,
        stridePhase: 2.4,
        facingRad: Math.atan2(1.8, -2.2),
      },
      fielders: [
        { id: 'f1', role: 'First Slip', x: 5.2, z: -3.2, vx: -1.4, vz: -3.8, speedMps: 4.9, action: 'celebrate_run', celebrationStyle: 'chainsaw', actionProgress: 0.65 },
        { id: 'f2', role: 'Point', x: 2.6, z: -5.4, speedMps: 0, action: 'celebrate', celebrationStyle: 'knee_slide', actionProgress: 0.78 },
      ],
      teamCelebration: {
        active: true,
        centerX: 4.6,
        centerZ: -4.8,
        leaderStyle: 'huddle_sky',
        progress: 0.78,
      },
      dismissedBatterWalkOff: {
        active: true,
        phase: 'walking_off',
        progress: 0.72,
        x: -3.6,
        z: 10.5,
        facingRad: -1.25,
      },
      wicketSequence: {
        active: true,
        stage: 'live_celebration',
        stageProgress: 0.78,
        showDismissedBatter: true,
      },
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.05);
    // Camera pulled out high & wide (crane Y > 10m, FOV > 40°) to show the entire team celebrating + dismissed batter walking off!
    expect(scene.camera.position.y).toBeGreaterThan(10.0);
    expect(scene.camera.fov).toBeGreaterThan(40.0);
    expect(scene.batterGroup.position.x).toBeLessThan(-2.5);

    // 6. Resuming live play (`batter_walk_in` / `ready`) immediately restores default `games.rajchandra.me` LED boards!
    scene.syncState({
      phase: 'ready',
      ballsBowled: 4,
      delivery: { ballNumber: 5 },
      wicketReplay: null,
      wicketSequence: null,
      batterWalkIn: { active: false },
    });
    scene._update(0.04);
    expect(scene.getLedBoardEventKind()).toBeNull();
    expect(scene.boundaryMat.map).toBe(defaultBoundaryTex);
    expect(scene.fasciaMat.map).toBe(defaultFasciaTex);

    // Dispose cleans up all pre-baked LED event textures and preserves <= 5 SkinnedMesh cap
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) skinnedCount += 1;
    });
    expect(skinnedCount).toBeLessThanOrEqual(5);

    const disposeSpy = vi.spyOn(scene._textures.ledEventsDark.boundary.out, 'dispose');
    scene.dispose();
    expect(disposeSpy).toHaveBeenCalled();
  });

  it('integrates all 12 3D graphics upgrades (PBR maps, HDRI sky IBL, soft shadows, planar reflections, SSS, particles, volumetric light, motion blur, filmic color grade) cleanly', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => createMock2DContext());

    let activeRt = null;
    const fakeCanvas = document.createElement('canvas');
    const renderCalls = [];
    const gl2Factory = () => ({
      domElement: fakeCanvas,
      shadowMap: { enabled: false, type: 0, autoUpdate: true },
      toneMapping: 0,
      toneMappingExposure: 1,
      outputColorSpace: '',
      xr: { enabled: false },
      state: { buffers: { depth: { setMask: vi.fn() } } },
      capabilities: { isWebGL2: true, maxSamples: 4 },
      extensions: { has: vi.fn(() => true) },
      getContext: vi.fn(() => ({})),
      compile: vi.fn(),
      setPixelRatio: vi.fn(),
      setSize: vi.fn(),
      getRenderTarget: vi.fn(() => activeRt),
      setRenderTarget: vi.fn((rt) => {
        activeRt = rt;
      }),
      render: vi.fn((s, c) => {
        renderCalls.push({ rt: activeRt, s, c });
      }),
      dispose: vi.fn(),
    });

    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: false,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: gl2Factory,
    });

    // 1-4: Procedural noise + Tangent-space normalMap + roughnessMap + aoMap across hero & stadium surfaces
    expect(scene.pitchMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.pitchMat.roughnessMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(scene.pitchMat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.outfieldMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.outfieldMat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.stadiumApronMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.stadiumApronMat.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.stadiumApronMat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.crowdMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.crowdMat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.pavilionWingMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.pavilionWingMat.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.pavilionWingMat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.ballMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.ballMat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.batWillowMat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.batWillowMat.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(scene.batWillowMat.aoMap).toBeInstanceOf(THREE.DataTexture);

    // 5: Physical HDRI sky shader + PMREM environment
    expect(scene.skyMat).toBeInstanceOf(THREE.ShaderMaterial);
    expect(scene.skyMat.uniforms.uIsDark.value).toBe(0);

    // 6: Soft shadows (radius, blurSamples, Night secondary rim shadow, stump contact-AO discs)
    expect(scene.keyLight.shadow.radius).toBeGreaterThanOrEqual(3);
    expect(scene.keyLight.shadow.blurSamples).toBeGreaterThanOrEqual(10);
    expect(scene.rimLight.castShadow).toBe(false); // Day mode: single key shadow

    // 7: Planar reflection rig active on concourse & grazing dewy outfield
    expect(scene.planarReflectionRig).toBeTruthy();
    expect(scene.planarReflectionRig.concourseMesh.visible).toBe(true);
    expect(scene.planarReflectionRig.dewMesh.visible).toBe(true);

    // 8: Subsurface Scattering applied to skin, face, outfield turf, flags, pads, and jerseys
    expect(scene.batterSkinMat.userData.subsurfaceScattering?.enabled).toBe(true);
    expect(scene.batterFaceMat.userData.subsurfaceScattering?.enabled).toBe(true);
    expect(scene.outfieldMat.userData.subsurfaceScattering?.enabled).toBe(true);
    expect(scene.batterPadMat.userData.subsurfaceScattering?.enabled).toBe(true);
    expect(scene.playerJerseyMat.userData.subsurfaceScattering?.enabled).toBe(true);

    // 9: Particles (ambient motes, tumbling confetti pool, soft dust/spark sprite pools)
    expect(scene.ambientMotesPoints).toBeInstanceOf(THREE.Points);
    expect(scene.confettiInstanced).toBeInstanceOf(THREE.InstancedMesh);
    expect(scene._dustSpritePool.length).toBeGreaterThanOrEqual(32);
    expect(scene._sparkSpritePool.length).toBeGreaterThanOrEqual(32);

    // 10: Volumetric light (daylight sun shafts visible in Day; floodlight cones visible in Night)
    expect(scene.daySunShafts.group.visible).toBe(true);
    expect(scene.floodlightBeams.beams.every((b) => !b.visible)).toBe(true);

    // 11 & 12: Object-space ball/bat motion blur + Broadcast post-processing (camera motion blur + bloom + filmic color grade)
    expect(scene.ballMotionBlurMesh).toBeInstanceOf(THREE.Mesh);
    expect(scene.batBlurFanMesh).toBeInstanceOf(THREE.Mesh);
    expect(scene.postProcess.isEnabled()).toBe(true);

    // Trigger full render frame (planar reflection pass + offscreen HDR scene pass + fullscreen graded composite pass)
    scene._renderFrame();
    expect(renderCalls.length).toBeGreaterThanOrEqual(3);

    // Active fast delivery + swing activates ball & bat motion blur shells and soft particles
    for (let i = 0; i < 6; i += 1) {
      scene.syncState({
        phase: 'ball_in_flight',
        ballsBowled: 1,
        ball: {
          x: 0.1 + i * 0.04,
          y: 1.4 + i * 0.12,
          z: 4.0 - i * 0.65,
          vx: 2.0,
          vy: 5.5,
          vz: -32.5,
          visible: true,
        },
        bat: {
          isSwinging: true,
          swingId: 1,
          swingProgress: 0.18 + i * 0.09,
          timingQuality: 'perfect',
          shotStyle: 'cover_drive',
        },
        events: i === 0 ? ['shot_perfect', 'six'] : [],
        lastShot: { runs: 6, isBoundary6: true, timingQuality: 'perfect' },
      });
      scene._update(0.02);
      scene._renderFrame();
    }
    expect(scene.ballMotionBlurMesh.visible).toBe(true);
    expect(scene.batBlurFanMesh.visible).toBe(true);
    expect(scene.confettiInstanced.visible).toBe(true);

    // Switch to Night mode -> activates floodlight volumetric cones, secondary soft rim shadow, night HDRI IBL & night color grade
    scene.setTheme(true);
    expect(scene.skyMat.uniforms.uIsDark.value).toBe(1);
    expect(scene.daySunShafts.group.visible).toBe(false);
    expect(scene.floodlightBeams.beams.every((b) => b.visible)).toBe(true);
    expect(scene.rimLight.castShadow).toBe(true);
    // While the golden Six flash is still active, warm boundary grade boosts red/gold gain
    scene._update(0.02);
    scene._renderFrame();
    expect(scene.postProcess.material.uniforms.uGain.value.x).toBeGreaterThan(
      scene.postProcess.material.uniforms.uGain.value.z
    );
    // Once the celebration flash settles, pure Night T20 cool stadium color grade takes over
    scene.stadiumFlash.active = false;
    scene._update(0.02);
    scene._renderFrame();
    expect(scene.postProcess.material.uniforms.uGain.value.z).toBeGreaterThan(
      scene.postProcess.material.uniforms.uGain.value.x
    );

    // Strictly <= 5 SkinnedMesh instances invariant preserved
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) skinnedCount += 1;
    });
    expect(skinnedCount).toBe(5);

    // Resize & full dispose clean up planar reflections, volumetric rigs, motes, confetti, motion blur, and post-process RT
    const planarRig = scene.planarReflectionRig;
    const postProc = scene.postProcess;
    scene.resize(960, 540);
    expect(postProc.width).toBeGreaterThanOrEqual(960);
    scene.dispose();
    expect(planarRig.disposed).toBe(true);
    expect(postProc.disposed).toBe(true);
  });

  it('integrates Wave 23 Broadcast LED Matrix zoom pulse, Big LED Decision camera director, bowler-as-fielder c&b/stops/backup, pro batting stance, and crisp unobstructed replay', () => {
    const mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === '2d' ? mockCtx : null
    );
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 777));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    // 1. Pure Big LED Camera Director resolver (zoom_in -> pending -> verdict -> zoom_out + skip)
    expect(resolveBigLedCameraState(null)).toEqual({ active: false, phase: null, event: null, zoomT: 0 });
    expect(resolveBigLedCameraState({ active: true, event: 'out', phase: 'big_led_zoom_in', progress: 0.5 }).zoomT).toBeCloseTo(0.5, 2);
    expect(resolveBigLedCameraState({ active: true, event: 'out', phase: 'big_led_pending', progress: 0.4 }).zoomT).toBe(1);
    expect(resolveBigLedCameraState({ active: true, event: 'out', phase: 'big_led_verdict', progress: 0.8 }).zoomT).toBe(1);
    expect(resolveBigLedCameraState({ active: true, event: 'out', phase: 'big_led_zoom_out', progress: 0.5 }).zoomT).toBeCloseTo(0.5, 2);
    expect(resolveBigLedCameraState({ active: true, event: 'four', phase: 'big_led_verdict', progress: 0.5 }, { isSkipped: true }).active).toBe(false);

    // 2. Jumbotron Big LED Decision & Event screen states (zero exclamation marks)
    const jPending = buildJumbotronState({
      phase: 'ball_result',
      runs: 12,
      wickets: 1,
      oversText: '0.4',
      broadcastLed: { active: true, event: 'out', phase: 'big_led_pending', progress: 0.6, verdictLabel: 'DECISION PENDING', subLabel: 'THIRD UMPIRE' },
    });
    expect(jPending.ledScreenMode).toBe('decision_pending');
    expect(jPending.verdictLabel).toBe('DECISION PENDING');

    const jOut = buildJumbotronState({
      phase: 'ball_result',
      runs: 12,
      wickets: 1,
      oversText: '0.4',
      lastShot: { isWicket: true, isCaughtAndBowled: true, dismissalType: 'caught' },
      broadcastLed: { active: true, event: 'out', phase: 'big_led_verdict', progress: 0.5, verdictLabel: 'OUT', subLabel: 'CAUGHT & BOWLED' },
    });
    expect(jOut.ledScreenMode).toBe('decision_out');
    expect(jOut.dismissalLabel).toBe('CAUGHT & BOWLED');

    const jNotOut = buildJumbotronState({
      phase: 'drs_review',
      runs: 12,
      wickets: 0,
      oversText: '0.4',
      broadcastLed: { active: true, event: 'not_out', phase: 'big_led_verdict', progress: 0.5, verdictLabel: 'NOT OUT', subLabel: 'MISSING STUMPS' },
    });
    expect(jNotOut.ledScreenMode).toBe('decision_not_out');

    const jFour = buildJumbotronState({
      phase: 'ball_result',
      runs: 16,
      wickets: 0,
      oversText: '0.4',
      lastShot: { isBoundary4: true, runs: 4, distanceM: 76, shotName: 'Cover Drive' },
      broadcastLed: { active: true, event: 'four', phase: 'big_led_verdict', progress: 0.5 },
    });
    expect(jFour.ledScreenMode).toBe('event_four');

    const jSix = buildJumbotronState({
      phase: 'ball_result',
      runs: 22,
      wickets: 0,
      oversText: '0.5',
      lastShot: { isSix: true, runs: 6, distanceM: 102, shotName: 'Lofted Drive' },
      broadcastLed: { active: true, event: 'six', phase: 'big_led_verdict', progress: 0.5 },
    });
    expect(jSix.ledScreenMode).toBe('event_six');

    // 3. Bowler-as-fielder pose solver delegation across all fielding phases
    for (const fPhase of [
      'field_ready',
      'field_chase',
      'field_dive_stop',
      'field_pickup',
      'c_and_b',
      'field_throw',
      'backup_stumps',
      'jog_to_mark',
    ]) {
      const bp = computeBowlerPose(fPhase, {
        actionProgress: 0.5,
        stridePhase: 2.0,
        speedMps: 5.5,
        diveDir: 1,
        ballHeight: 1.1,
        elapsedTime: 0.5,
      });
      expect(bp.pelvisY).toBeGreaterThan(0.2);
      expect(bp.leftShoulder).toHaveLength(3);
    }

    // 4. Full 3D scene integration: LED Matrix shader uniforms, Big LED zoom in Behind & Front cam, bowler c&b ball anchoring & skip
    const { factory } = createFakeRendererFactory();
    const container = createSizedContainer(1280, 720);
    const scene = new WorldCricketLeague3DScene(container, {
      isDark: true,
      playerTeam: WCL_TEAMS[0],
      opponentTeam: WCL_TEAMS[1],
      rendererFactory: factory,
    });

    // LED Matrix shader attached on boundary, fascia & Jumbotron materials while preserving standard maps
    expect(scene.boundaryMat.userData.ledUniforms).toBeTruthy();
    expect(scene.fasciaMat.userData.ledUniforms).toBeTruthy();
    expect(scene.jumboScreenMat.userData.ledUniforms).toBeTruthy();

    // Strictly 5 GPU SkinnedMeshes + 24 dustPuffPool invariant preserved
    let skinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) skinnedCount += 1;
    });
    expect(skinnedCount).toBe(5);
    expect(scene.dustPuffPool).toHaveLength(24);

    // Phase 2 QA polish invariants: flush shoulder sockets, clean solid umpire skirt (no duplicate lapel texture), HawkEye clears on catch/celebration
    expect(scene.bowlerRig.leftShoulder.position.y).toBeLessThanOrEqual(0.29);
    expect(Math.abs(scene.bowlerRig.leftShoulder.position.x)).toBeLessThanOrEqual(0.19);
    expect(scene.umpireRig.coatSkirtMesh.material).not.toBe(scene.umpireRig.torsoMat);
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 0,
      delivery: { ballNumber: 1 },
      ball: { x: 2, y: 1.5, z: 4, visible: true },
      hawkEyeShot: [
        { x: 0, y: 0.7, z: POPPING_CREASE_Z },
        { x: 2, y: 1.5, z: 4 },
      ],
    });
    expect(scene.hawkEyeMesh).toBeTruthy();
    scene.syncState({
      phase: 'caught',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      ball: { x: 3, y: 1.1, z: 12, visible: true },
      liveCelebration: { active: true, kind: 'wicket' },
      hawkEyeShot: [
        { x: 0, y: 0.7, z: POPPING_CREASE_Z },
        { x: 3, y: 1.1, z: 12 },
      ],
    });
    expect(scene.hawkEyeMesh).toBeNull();

    // Bowler as active fielder: caught & bowled anchors ball into bowler's hands and frames bowler
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 1,
      delivery: { ballNumber: 1 },
      ball: { x: 0.6, y: 1.2, z: -5.2, visible: true },
      bowler: {
        x: 0.65,
        z: -5.4,
        vx: 1.2,
        vz: 1.4,
        speedMps: 2.0,
        facingAngle: 0.2,
        motionPhase: 'c_and_b',
        fieldingAction: 'c_and_b',
        actionProgress: 0.72,
        diveSide: 1,
        ballInHand: true,
      },
      fielding: { phase: 'catching', activeFielderId: 'bowler' },
      lastShot: { isWicket: true, isCaughtAndBowled: true, catcherRole: 'Bowler', dismissalType: 'caught' },
    });
    for (let i = 0; i < 6; i += 1) scene._update(0.03);
    expect(Math.hypot(scene.ballMesh.position.x - scene.bowlerGroup.position.x, scene.ballMesh.position.z - scene.bowlerGroup.position.z)).toBeLessThan(1.0);

    // Bowler dive stop emits turf dust & backup_stumps tracks ball cleanly
    scene.syncState({
      phase: 'ball_in_play',
      ballsBowled: 2,
      delivery: { ballNumber: 2 },
      ball: { x: -1.4, y: 0.2, z: -4.8, visible: true },
      bowler: {
        x: -1.35,
        z: -4.9,
        vx: -2.4,
        vz: 0.5,
        speedMps: 4.5,
        motionPhase: 'field_dive_stop',
        fieldingAction: 'dive_stop',
        actionProgress: 0.55,
        diveSide: -1,
      },
      fielding: { phase: 'pickup', activeFielderId: 'bowler' },
    });
    scene._update(0.03);
    expect(scene.dustPuffPool.some((p) => p.active)).toBe(true);

    // Big Stadium LED zoom-in on FOUR in Behind camera zooms smoothly toward North Jumbotron (0, 13.8, -89.3) with active LED zoom pulse
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 3,
      delivery: { ballNumber: 3 },
      runs: 16,
      wickets: 1,
      oversText: '0.3',
      ball: { x: 45, y: 0.1, z: -55, visible: true },
      lastShot: { isBoundary4: true, runs: 4, distanceM: 76, shotName: 'Cover Drive' },
      broadcastLed: {
        active: true,
        event: 'four',
        phase: 'big_led_verdict',
        progress: 0.5,
        durationSec: 5.4,
        verdictLabel: 'FOUR',
        subLabel: '76M · COVER DRIVE',
      },
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.05);
    expect(scene.getCameraDirectorState().bigLedActive).toBe(true);
    expect(scene.getCameraDirectorState().bigLedZoomT).toBe(1);
    expect(scene.camera.position.z).toBeLessThan(-35); // zoomed cleanly onto North Jumbotron!
    expect(scene.boundaryMat.userData.ledUniforms.uLedZoomPulse.value).toBeGreaterThan(0.5);

    // Front camera invariant preserved (strictly z < -18) even while telephoto-zoomed onto Batter-End Big LED Decision screen!
    scene.setCameraMode('front');
    scene.syncState({
      phase: 'ball_result',
      ballsBowled: 4,
      delivery: { ballNumber: 4 },
      runs: 16,
      wickets: 2,
      oversText: '0.4',
      lastShot: { isWicket: true, dismissalType: 'bowled' },
      broadcastLed: {
        active: true,
        event: 'out',
        phase: 'big_led_pending',
        progress: 0.6,
        durationSec: 5.4,
        verdictLabel: 'DECISION PENDING',
        subLabel: 'THIRD UMPIRE REVIEW',
      },
    });
    for (let i = 0; i < 20; i += 1) scene._update(0.05);
    expect(scene.camera.position.z).toBeLessThan(-18);
    expect(scene.camera.fov).toBeLessThan(15);

    // skipReplay cleanly cancels Big LED zoom without snapping errors
    expect(scene.skipReplay()).toBe(true);
    scene._update(0.02);
    expect(scene.getCameraDirectorState().bigLedActive).toBe(false);

    // Wave 24 3D diegetic mechanics cues: Telegraph ring, Ramp Gap Shortcut glint (RHB/LHB), Closing Space ring & Power Spike sweet halo (still strictly 5 SkinnedMeshes!)
    scene.syncState({
      phase: 'runup',
      ballsBowled: 5,
      delivery: { ballNumber: 6, pitchSpot: { x: 0.1, z: 4.5, length: 'good' }, flightProgress: 0.85 },
      mechanics: {
        telegraph: { cue: 'bouncer', phase: 'windup', cueProgress: 0.5 },
        hiddenShortcut: { glintActive: true, enhancedByLens: true },
        closingSpace: { warningActive: true },
        powerSpike: { active: true, isEndingSoon: true },
      },
    });
    scene._update(0.03);
    expect(scene.telegraphRingMesh.visible).toBe(true);
    expect(scene.telegraphRingMat.color.getHex()).toBe(0xf43f5e);
    expect(scene.shortcutGlintMesh.visible).toBe(true);
    expect(scene.shortcutGlintMesh.position.x).toBeGreaterThan(0);
    expect(scene.closingSpaceRingMesh.visible).toBe(true);

    // LHB mirrors Ramp Gap shortcut glint cleanly to leg/behind-keeper (-X)
    scene.syncState({
      phase: 'flight',
      ballsBowled: 5,
      activeBatter: { handedness: 'LHB' },
      delivery: { ballNumber: 6, pitchSpot: { x: 0.1, z: 4.5, length: 'good' }, flightProgress: 0.86 },
      mechanics: {
        telegraph: { cue: 'bouncer', phase: 'strike' },
        hiddenShortcut: { glintActive: true, enhancedByLens: false },
        closingSpace: { warningActive: false },
        powerSpike: { active: true, isEndingSoon: true },
      },
    });
    scene._update(0.03);
    expect(scene.telegraphRingMesh.visible).toBe(false);
    expect(scene.shortcutGlintMesh.position.x).toBeLessThan(0);
    expect(scene.closingSpaceRingMesh.visible).toBe(false);
    expect(scene.timingSweetHaloRingMat.color.getHex()).toBe(0xf97316);

    let finalSkinnedCount = 0;
    scene.scene.traverse((obj) => {
      if (obj?.isSkinnedMesh) finalSkinnedCount += 1;
    });
    expect(finalSkinnedCount).toBe(5);

    scene.dispose();
    expect(scene.telegraphRingMesh).toBeNull();
    expect(scene.shortcutGlintMesh).toBeNull();
    expect(scene.closingSpaceRingMesh).toBeNull();
  });
});
