import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  LED_EVENT_RIBBON_KINDS,
  computeLedRibbonRepeatX,
  createAshStumpTextures,
  createBatterJerseyTexture,
  createBattingGloveTexture,
  createBattingPadTexture,
  createBoundaryRibbonTexture,
  createConcreteConcourseTextures,
  createCricketBallTextures,
  createFabricPbrMaps,
  createFabricWeaveTexture,
  createFloodlightBeamTexture,
  createFloodlightGlowTexture,
  createFloodlightHeadTexture,
  createHawkEyeFadeTexture,
  createHelmetPbrMaps,
  createHelmetTexture,
  createJumbotronTexture,
  createLedEventBannerSet,
  createLedEventRibbonTexture,
  createLedFasciaTexture,
  createLordsPavilionPbrMaps,
  createLordsPavilionTexture,
  createOutfieldTextures,
  createPavilionClockTexture,
  createPitchTextures,
  createSeededNoise,
  createSkyDomeTexture,
  createSoftParticleTexture,
  createStadiumCrowdPbrMaps,
  createStadiumCrowdTexture,
  createWillowBatTextures,
  drawJumbotronCanvas,
  normalizeLedEventKind,
} from '../scene/worldCricketTextures.js';

function createMockCanvas2DContext() {
  const gradientStub = () => ({ addColorStop: vi.fn() });
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    createLinearGradient: vi.fn(gradientStub),
    createRadialGradient: vi.fn(gradientStub),
  };
}

function stubCanvas2D(ctx) {
  const originalCreateElement = document.createElement.bind(document);
  return vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
    if (String(tagName).toLowerCase() === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ctx),
      };
    }
    return originalCreateElement(tagName);
  });
}

describe('worldCricketTextures', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('produces deterministic seeded PRNG values in [0, 1) and computes LED ribbon repeat counts', () => {
    const a = createSeededNoise(12345);
    const b = createSeededNoise(12345);
    for (let i = 0; i < 10; i += 1) {
      const va = a();
      const vb = b();
      expect(va).toBe(vb);
      expect(va).toBeGreaterThanOrEqual(0);
      expect(va).toBeLessThan(1);
    }
    expect(computeLedRibbonRepeatX(75.5, 1.28, 1024, 128)).toBeGreaterThanOrEqual(12);
  });

  it('builds pitch, outfield, bat, ball, stump, pad, glove, helmet, jersey, and stadium textures', () => {
    const ctx = createMockCanvas2DContext();
    stubCanvas2D(ctx);

    const pitch = createPitchTextures();
    expect(pitch.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(pitch.roughnessMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(pitch.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(pitch.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(pitch.aoMap).toBeInstanceOf(THREE.DataTexture);

    for (const isDark of [false, true]) {
      const outfield = createOutfieldTextures(isDark);
      expect(outfield.map).toBeInstanceOf(THREE.CanvasTexture);
      expect(outfield.roughnessMap).toBeInstanceOf(THREE.CanvasTexture);
      expect(outfield.normalMap).toBeInstanceOf(THREE.DataTexture);
      expect(outfield.aoMap).toBeInstanceOf(THREE.DataTexture);

      const ball = createCricketBallTextures(isDark);
      expect(ball.map).toBeInstanceOf(THREE.CanvasTexture);
      expect(ball.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
      expect(ball.normalMap).toBeInstanceOf(THREE.DataTexture);
      expect(ball.roughnessMap).toBeInstanceOf(THREE.CanvasTexture);
      expect(ball.aoMap).toBeInstanceOf(THREE.DataTexture);

      expect(createBoundaryRibbonTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
      expect(createStadiumCrowdTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
      expect(createLedFasciaTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
      expect(createFloodlightHeadTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
      expect(createSkyDomeTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
      expect(createPavilionClockTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
      expect(createLordsPavilionTexture(isDark)).toBeInstanceOf(THREE.CanvasTexture);
    }

    const bat = createWillowBatTextures();
    expect(bat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(bat.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(bat.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(bat.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(bat.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(bat.gripMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(bat.gripBumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(bat.gripNormalMap).toBeInstanceOf(THREE.DataTexture);
    expect(bat.gripRoughnessMap).toBeInstanceOf(THREE.DataTexture);

    const stump = createAshStumpTextures();
    expect(stump.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(stump.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(stump.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(stump.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(stump.aoMap).toBeInstanceOf(THREE.DataTexture);

    const pad = createBattingPadTexture(0xf58220);
    expect(pad.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(pad.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(pad.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(pad.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(pad.aoMap).toBeInstanceOf(THREE.DataTexture);

    const glove = createBattingGloveTexture(0xf58220);
    expect(glove.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(glove.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(glove.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(glove.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(glove.aoMap).toBeInstanceOf(THREE.DataTexture);

    const helmet = createHelmetTexture(0x1b5fd1, 0xf58220);
    expect(helmet).toBeInstanceOf(THREE.CanvasTexture);

    const jersey = createBatterJerseyTexture(0x1b5fd1, 0xf58220, '18', 'INDIA', 'IND');
    expect(jersey).toBeInstanceOf(THREE.CanvasTexture);

    expect(createFabricWeaveTexture()).toBeInstanceOf(THREE.CanvasTexture);
    expect(createFloodlightGlowTexture()).toBeInstanceOf(THREE.CanvasTexture);
    expect(createFloodlightBeamTexture()).toBeInstanceOf(THREE.CanvasTexture);
    expect(createHawkEyeFadeTexture()).toBeInstanceOf(THREE.CanvasTexture);

    // Full PBR normal/roughness/AO map families & soft particle sprite textures
    const fabricPbr = createFabricPbrMaps();
    expect(fabricPbr.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(fabricPbr.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(fabricPbr.aoMap).toBeInstanceOf(THREE.DataTexture);

    const concrete = createConcreteConcourseTextures();
    expect(concrete.map).toBeInstanceOf(THREE.DataTexture);
    expect(concrete.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(concrete.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(concrete.aoMap).toBeInstanceOf(THREE.DataTexture);

    const pavilionPbr = createLordsPavilionPbrMaps();
    expect(pavilionPbr.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(pavilionPbr.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(pavilionPbr.aoMap).toBeInstanceOf(THREE.DataTexture);

    const helmetPbr = createHelmetPbrMaps();
    expect(helmetPbr.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(helmetPbr.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(helmetPbr.aoMap).toBeInstanceOf(THREE.DataTexture);

    const crowdPbr = createStadiumCrowdPbrMaps();
    expect(crowdPbr.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(crowdPbr.aoMap).toBeInstanceOf(THREE.DataTexture);

    for (const kind of ['smoke', 'spark', 'grass']) {
      expect(createSoftParticleTexture(kind)).toBeInstanceOf(THREE.CanvasTexture);
    }
  });

  it('draws jumbotron live and drama banner frames cleanly without exclamation marks', () => {
    const ctx = createMockCanvas2DContext();
    stubCanvas2D(ctx);

    const tex = createJumbotronTexture(false, {
      hasLiveScore: true,
      teamCode: 'IND',
      oppCode: 'AUS',
      runs: 18,
      wickets: 1,
      oversText: '1.4',
      targetRuns: 24,
    });
    expect(tex).toBeInstanceOf(THREE.CanvasTexture);

    for (const bannerType of ['six', 'four', 'wicket', 'fifty', 'century', 'on_fire', 'hat_trick', 'close_chase']) {
      drawJumbotronCanvas(ctx, 512, 192, true, {
        bannerType,
        distanceM: 94,
        dismissalLabel: 'CAUGHT',
        isReplay: bannerType === 'wicket',
      });
    }
    const renderedTexts = ctx.fillText.mock.calls.map((c) => String(c[0]));
    expect(renderedTexts.some((t) => t.includes('!'))).toBe(false);
  });

  it('pre-bakes FOUR, SIX, and OUT stadium LED event ribbon textures and banner sets without exclamation marks', () => {
    expect(LED_EVENT_RIBBON_KINDS).toEqual(['four', 'six', 'out']);
    expect(normalizeLedEventKind('four')).toBe('four');
    expect(normalizeLedEventKind('4')).toBe('four');
    expect(normalizeLedEventKind('SIX')).toBe('six');
    expect(normalizeLedEventKind('6')).toBe('six');
    expect(normalizeLedEventKind('OUT')).toBe('out');
    expect(normalizeLedEventKind('wicket')).toBe('out');
    expect(normalizeLedEventKind('bowled')).toBe('out');
    expect(normalizeLedEventKind('unknown')).toBe('four');

    const ctx = createMockCanvas2DContext();
    stubCanvas2D(ctx);

    const fourTex = createLedEventRibbonTexture('four', { isDark: false, repeatX: 46 });
    const sixTex = createLedEventRibbonTexture('six', 43);
    const outTex = createLedEventRibbonTexture('out', true, 46);

    for (const tex of [fourTex, sixTex, outTex]) {
      expect(tex).toBeInstanceOf(THREE.CanvasTexture);
      expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(tex.wrapS).toBe(THREE.RepeatWrapping);
      expect(tex.wrapT).toBe(THREE.ClampToEdgeWrapping);
    }
    expect(fourTex.repeat.x).toBe(46);
    expect(sixTex.repeat.x).toBe(43);
    expect(outTex.repeat.x).toBe(46);

    const bannerSet = createLedEventBannerSet({ isDark: true, boundaryRepeatX: 46, fasciaRepeatX: 43 });
    expect(bannerSet.boundary.four).toBeInstanceOf(THREE.CanvasTexture);
    expect(bannerSet.boundary.six).toBeInstanceOf(THREE.CanvasTexture);
    expect(bannerSet.boundary.out).toBeInstanceOf(THREE.CanvasTexture);
    expect(bannerSet.fascia.four).toBeInstanceOf(THREE.CanvasTexture);
    expect(bannerSet.fascia.six).toBeInstanceOf(THREE.CanvasTexture);
    expect(bannerSet.fascia.out).toBeInstanceOf(THREE.CanvasTexture);
    // Boundary and fascia rings get independent CanvasTexture instances so counter-scrolling offsets never collide
    expect(bannerSet.boundary.four).not.toBe(bannerSet.fascia.four);
    expect(bannerSet.boundary.four.repeat.x).toBe(46);
    expect(bannerSet.fascia.four.repeat.x).toBe(43);
    expect(bannerSet.four).toBe(bannerSet.boundary.four);

    const renderedTexts = ctx.fillText.mock.calls.map((c) => String(c[0]));
    expect(renderedTexts).toContain('FOUR  ·  4  ·  FOUR');
    expect(renderedTexts).toContain('SIX  ·  6  ·  SIX');
    expect(renderedTexts).toContain('OUT  ·  WICKET  ·  OUT');
    expect(renderedTexts.some((t) => t.includes('!'))).toBe(false);
  });

  it('returns null maps safely when document is unavailable (SSR)', () => {
    vi.stubGlobal('document', undefined);
    expect(createPitchTextures()).toEqual({
      map: null,
      roughnessMap: null,
      bumpMap: null,
      normalMap: null,
      aoMap: null,
    });
    expect(createOutfieldTextures()).toEqual({
      map: null,
      roughnessMap: null,
      normalMap: null,
      aoMap: null,
    });
    expect(createBattingGloveTexture()).toEqual({
      map: null,
      bumpMap: null,
      normalMap: null,
      roughnessMap: null,
      aoMap: null,
    });
    // Pure DataTexture procedural PBR maps remain valid even in SSR without DOM canvas
    const ssrConcrete = createConcreteConcourseTextures();
    expect(ssrConcrete.map).toBeInstanceOf(THREE.DataTexture);
    expect(ssrConcrete.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(ssrConcrete.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(ssrConcrete.aoMap).toBeInstanceOf(THREE.DataTexture);
    expect(createSoftParticleTexture('smoke')).toBeNull();
    expect(createHelmetTexture()).toBeNull();
    expect(createLedEventRibbonTexture('four')).toBeNull();
    expect(createLedEventBannerSet()).toEqual({
      boundary: { four: null, six: null, out: null },
      fascia: { four: null, six: null, out: null },
      four: null,
      six: null,
      out: null,
    });
  });
});
