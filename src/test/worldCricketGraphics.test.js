import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  COLOR_GRADE_PRESETS,
  CricketBroadcastPostProcess,
  CricketPlanarReflectionRig,
  LED_EVENT_MODES,
  SSS_PRESETS,
  applyBroadcastLedShader,
  applySubsurfaceScattering,
  buildDaylightSunShafts,
  buildFloodlightVolumetricBeams,
  buildProceduralHdriSkyScene,
  createAmbientMotesMaterial,
  createBallMotionBlurMaterial,
  createBatBlurRibbonGeometry,
  createBatBlurRibbonMaterial,
  createBroadcastLedShaderMaterial,
  createPhysicalSkyShaderMaterial,
  createVolumetricBeamMaterial,
  disposeHdriSkyScene,
  domainWarpFbm2D,
  fbm2D,
  hash2D,
  heightFieldToNormalMap,
  normalizeBroadcastLedMode,
  resolveColorGradeParams,
  ridgedNoise2D,
  scalarFieldToDataTexture,
  updateBatBlurRibbonGeometry,
  updateBroadcastLedUniforms,
  updatePhysicalSkyUniforms,
  valueNoise2D,
  worleyNoise2D,
} from '../scene/worldCricketGraphics.js';

function createMockWebGLRenderer({
  isWebGL2 = true,
  hasFloatBuffer = true,
  maxSamples = 4,
  withDepthMask = true,
  withExtensions = true,
} = {}) {
  let currentRt = null;
  const renderer = {
    capabilities: { isWebGL2, maxSamples },
    shadowMap: { enabled: true, autoUpdate: true },
    xr: { enabled: false },
    state: withDepthMask ? { buffers: { depth: { setMask: vi.fn() } } } : {},
    getRenderTarget: vi.fn(() => currentRt),
    setRenderTarget: vi.fn((rt) => {
      currentRt = rt;
    }),
    render: vi.fn(),
  };
  if (withExtensions) {
    renderer.extensions = {
      has: vi.fn((name) => {
        if (name === 'EXT_color_buffer_float' || name === 'EXT_color_buffer_half_float') {
          return hasFloatBuffer;
        }
        return false;
      }),
    };
  }
  return renderer;
}

describe('worldCricketGraphics', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('1. Coherent Procedural Noise Engine', () => {
    it('evaluates deterministic tileable value, fBm, ridged, Worley, and domain-warped noise in bounded ranges', () => {
      expect(hash2D(3, -5, 42)).toBe(hash2D(3, -5, 42));
      expect(hash2D(3, -5, 42)).toBeGreaterThanOrEqual(0);
      expect(hash2D(3, -5, 42)).toBeLessThan(1);

      // Periodic value noise wraps seamlessly across integer periods and negative coordinates
      const v0 = valueNoise2D(0.25, 1.4, 99, 4, 4);
      const vWrap = valueNoise2D(4.25, -2.6, 99, 4, 4);
      expect(v0).toBeCloseTo(vWrap, 6);
      expect(valueNoise2D(2.7, -1.3, 99)).toBeGreaterThanOrEqual(0);
      expect(valueNoise2D(2.7, -1.3, 99)).toBeLessThanOrEqual(1);

      // Multi-octave fBm & ridged noise (with and without periodicity)
      const fA = fbm2D(1.2, 2.3, { octaves: 4, periodX: 8, periodY: 8, seed: 77 });
      const fB = fbm2D(9.2, 10.3, { octaves: 4, periodX: 8, periodY: 8, seed: 77 });
      expect(fA).toBeCloseTo(fB, 5);
      expect(fA).toBeGreaterThanOrEqual(0);
      expect(fA).toBeLessThanOrEqual(1);
      expect(fbm2D(0.5, 0.5)).toBeGreaterThanOrEqual(0);

      const rA = ridgedNoise2D(1.5, 0.7, { octaves: 3, periodX: 6, periodY: 6, seed: 123 });
      const rB = ridgedNoise2D(7.5, 6.7, { octaves: 3, periodX: 6, periodY: 6, seed: 123 });
      expect(rA).toBeCloseTo(rB, 5);
      expect(rA).toBeGreaterThanOrEqual(0);
      expect(rA).toBeLessThanOrEqual(1);
      expect(ridgedNoise2D(3.1, 4.2)).toBeGreaterThanOrEqual(0);

      // Worley cellular noise for clay cracks & cellular patterns
      const wA = worleyNoise2D(1.3, 2.1, 555, 5, 5);
      const wB = worleyNoise2D(6.3, 7.1, 555, 5, 5);
      expect(wA.f1).toBeCloseTo(wB.f1, 5);
      expect(wA.f2).toBeGreaterThanOrEqual(wA.f1);
      expect(wA.edge).toBeGreaterThanOrEqual(0);
      const wNonPeriodic = worleyNoise2D(-2.4, 3.8);
      expect(wNonPeriodic.f2).toBeGreaterThanOrEqual(wNonPeriodic.f1);

      // Domain-warped fBm
      const dw = domainWarpFbm2D(2.2, 3.3, { octaves: 3, warpStrength: 0.4, periodX: 8, periodY: 8 });
      expect(dw).toBeGreaterThanOrEqual(0);
      expect(dw).toBeLessThanOrEqual(1);
      expect(domainWarpFbm2D(1.1, 1.2)).toBeGreaterThanOrEqual(0);
    });
  });

  describe('2. PBR Tangent-Space Normal & Scalar DataTexture Synthesis', () => {
    it('synthesizes mipmapped tangent-space normal maps via 3x3 Sobel operator and linear scalar maps', () => {
      const W = 8;
      const H = 8;
      const heights = new Float32Array(W * H);
      for (let y = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1) {
          heights[y * W + x] = x / (W - 1);
        }
      }

      const normalTex = heightFieldToNormalMap(heights, W, H, {
        strength: 2.5,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeatX: 2,
        repeatY: 3,
        tileX: true,
        tileY: true,
      });
      expect(normalTex).toBeInstanceOf(THREE.DataTexture);
      expect(normalTex.colorSpace).toBe(THREE.NoColorSpace);
      expect(normalTex.generateMipmaps).toBe(true);
      expect(normalTex.repeat.x).toBe(2);
      expect(normalTex.repeat.y).toBe(3);
      // Normal Z channel always stays positive (>= 128) on valid tangent-space normals
      const nData = normalTex.image.data;
      expect(nData.length).toBe(W * H * 4);
      for (let i = 0; i < W * H; i += 1) {
        expect(nData[i * 4 + 2]).toBeGreaterThanOrEqual(128);
        expect(nData[i * 4 + 3]).toBe(255);
      }

      // Clamped mode & non-finite strength fallback
      const clampedNormal = heightFieldToNormalMap(heights, W, H, { strength: Number.NaN });
      expect(clampedNormal).toBeInstanceOf(THREE.DataTexture);

      // Scalar map (roughness / AO) clamps out-of-range values and configures channel 0
      const scalars = new Float32Array([-0.5, 0, 0.5, 1.5]);
      const scalarTex = scalarFieldToDataTexture(scalars, 2, 2, {
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeatX: 4,
        repeatY: 2,
        channel: 0,
      });
      expect(scalarTex).toBeInstanceOf(THREE.DataTexture);
      expect(scalarTex.colorSpace).toBe(THREE.NoColorSpace);
      expect(scalarTex.channel).toBe(0);
      expect(scalarTex.repeat.x).toBe(4);
      expect(scalarTex.image.data[0]).toBe(0);
      expect(scalarTex.image.data[4]).toBe(0);
      expect(scalarTex.image.data[8]).toBe(128);
      expect(scalarTex.image.data[12]).toBe(255);

      // Default options and undefined entries fallback to 1.0 (255)
      const defaultScalar = scalarFieldToDataTexture([undefined, 0.25, 0.75, 1], 2, 2);
      expect(defaultScalar.image.data[0]).toBe(255);

      normalTex.dispose();
      clampedNormal.dispose();
      scalarTex.dispose();
      defaultScalar.dispose();
    });
  });

  describe('3. Procedural Physical HDRI Sky & IBL Environment', () => {
    it('creates and updates physical sky shaders and builds/disposes HDRI sky scenes for Day & Night', () => {
      const daySky = createPhysicalSkyShaderMaterial(false);
      const nightSky = createPhysicalSkyShaderMaterial(true);
      expect(daySky).toBeInstanceOf(THREE.ShaderMaterial);
      expect(daySky.uniforms.uIsDark.value).toBe(0);
      expect(nightSky.uniforms.uIsDark.value).toBe(1);
      expect(daySky.fragmentShader).toContain('#include <tonemapping_fragment>');
      expect(daySky.fragmentShader).toContain('#include <colorspace_fragment>');

      updatePhysicalSkyUniforms(null, { isDark: true });
      updatePhysicalSkyUniforms(daySky, { isDark: true, sunPos: [10, 20, 5], elapsedTime: 12.5 });
      expect(daySky.uniforms.uIsDark.value).toBe(1);
      expect(daySky.uniforms.uTime.value).toBe(12.5);
      expect(daySky.uniforms.uSunDir.value.length()).toBeCloseTo(1, 5);

      const dayEnv = buildProceduralHdriSkyScene(false);
      const nightEnv = buildProceduralHdriSkyScene(true);
      expect(dayEnv).toBeInstanceOf(THREE.Scene);
      expect(nightEnv).toBeInstanceOf(THREE.Scene);
      expect(dayEnv.children.length).toBeGreaterThanOrEqual(4);
      expect(nightEnv.children.length).toBeGreaterThanOrEqual(7);

      // Include a multi-material mesh to verify array-material disposal branch
      const multiMatA = new THREE.MeshBasicMaterial();
      const multiMatB = new THREE.MeshBasicMaterial();
      const multiMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [multiMatA, multiMatB]);
      dayEnv.add(multiMesh);
      const spyA = vi.spyOn(multiMatA, 'dispose');
      const spyB = vi.spyOn(multiMatB, 'dispose');

      disposeHdriSkyScene(null);
      disposeHdriSkyScene(dayEnv);
      disposeHdriSkyScene(nightEnv);
      expect(spyA).toHaveBeenCalledTimes(1);
      expect(spyB).toHaveBeenCalledTimes(1);

      daySky.dispose();
      nightSky.dispose();
    });
  });

  describe('4. Subsurface Scattering (SSS) Shader Injection', () => {
    it('patches MeshStandardMaterial onBeforeCompile with preset & custom SSS uniforms and shared cache keys', () => {
      expect(applySubsurfaceScattering(null, 'skin')).toBeNull();
      expect(Object.keys(SSS_PRESETS)).toEqual(
        expect.arrayContaining(['skin', 'turf', 'flag', 'leatherPad', 'fabric', 'awning'])
      );

      const prevCompile = vi.fn();
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68642 });
      skinMat.onBeforeCompile = prevCompile;
      applySubsurfaceScattering(skinMat, 'skin');
      expect(skinMat.userData.subsurfaceScattering.enabled).toBe(true);
      expect(skinMat.userData.subsurfaceScattering.preset).toBe('skin');
      expect(skinMat.customProgramCacheKey()).toBe(SSS_PRESETS.skin.cacheKey);

      const mockShader = {
        uniforms: {},
        fragmentShader: '#include <common>\nvoid main() {\n#include <lights_fragment_end>\n}',
      };
      skinMat.onBeforeCompile(mockShader, {});
      expect(prevCompile).toHaveBeenCalledTimes(1);
      expect(mockShader.uniforms.uSssColor.value).toBeInstanceOf(THREE.Color);
      expect(mockShader.uniforms.uSssIntensity.value).toBeCloseTo(SSS_PRESETS.skin.intensity, 4);
      expect(mockShader.fragmentShader).toContain('uniform vec3 uSssColor;');
      expect(mockShader.fragmentShader).toContain('reflectedLight.directDiffuse += sssAccum');

      // Unknown preset falls back cleanly to skin; custom object overrides fields
      const unknownMat = applySubsurfaceScattering(new THREE.MeshStandardMaterial(), 'nonexistent');
      expect(unknownMat.customProgramCacheKey()).toBe(SSS_PRESETS.skin.cacheKey);

      const customMat = applySubsurfaceScattering(new THREE.MeshStandardMaterial(), {
        color: 0x00ff00,
        intensity: 0.5,
        power: 2.5,
        distortion: 0.4,
        wrap: 0.3,
        cacheKey: 'wcl-sss-test-custom',
      });
      expect(customMat.userData.subsurfaceScattering.preset).toBe('custom');
      expect(customMat.customProgramCacheKey()).toBe('wcl-sss-test-custom');

      skinMat.dispose();
      unknownMat.dispose();
      customMat.dispose();
    });
  });

  describe('5. Planar Reflection Rig', () => {
    it('renders oblique-clipped planar reflections for concourse & dewy turf and restores renderer state', () => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 200);
      camera.position.set(0, 3.2, 22);
      camera.lookAt(0, 1.0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const rig = new CricketPlanarReflectionRig(scene, { isDark: false, textureSize: 512, useHalfFloat: true });
      expect(rig.concourseMesh).toBeInstanceOf(THREE.Mesh);
      expect(rig.dewMesh).toBeInstanceOf(THREE.Mesh);
      expect(rig.dewMesh.visible).toBe(true);
      expect(rig.dewMat.blending).toBe(THREE.AdditiveBlending);
      expect(rig.dewMat.uniforms.uSpecThreshold.value).toBeGreaterThan(0.5);
      expect(rig.concourseMat.uniforms.uBlurRadius.value).toBeLessThan(1.0);
      expect(rig.renderTarget.texture.type).toBe(THREE.HalfFloatType);

      // Theme toggle adjusts reflection opacity & tints while keeping Day outfield dew near-zero and Night dew crisp specular-only
      rig.setTheme(true);
      expect(rig.isDark).toBe(true);
      expect(rig.concourseMat.uniforms.uOpacity.value).toBeGreaterThan(0.3);
      expect(rig.dewMat.uniforms.uOpacity.value).toBeGreaterThan(0.05);
      expect(rig.dewMat.uniforms.uOpacity.value).toBeLessThan(0.12);
      expect(rig.dewMat.uniforms.uSpecThreshold.value).toBeGreaterThanOrEqual(1.0);
      rig.setTheme(false);
      expect(rig.concourseMat.uniforms.uOpacity.value).toBeLessThan(0.25);
      expect(rig.dewMat.uniforms.uOpacity.value).toBeLessThan(0.01);

      // Missing capabilities / renderer returns false gracefully
      expect(rig.canRender(null)).toBe(false);
      expect(rig.canRender({ capabilities: {} })).toBe(false);
      expect(rig.update(null, scene, camera)).toBe(false);

      // Valid renderer executes full virtual reflection pass and throttles odd frames after frame 2
      const renderer = createMockWebGLRenderer();
      expect(rig.canRender(renderer)).toBe(true);
      expect(rig.update(renderer, scene, camera)).toBe(true); // frame 1
      expect(rig.update(renderer, scene, camera)).toBe(true); // frame 2
      expect(rig.update(renderer, scene, camera)).toBe(false); // frame 3 throttled
      expect(rig.update(renderer, scene, camera, { force: true })).toBe(true); // frame 4 forced
      expect(renderer.render).toHaveBeenCalledTimes(3);
      expect(renderer.state.buffers.depth.setMask).toHaveBeenCalledWith(true);
      expect(rig.concourseMesh.visible).toBe(true);
      expect(rig.dewMesh.visible).toBe(true);
      expect(renderer.shadowMap.autoUpdate).toBe(true);

      // Software GPU (SwiftShader) skips redundant per-frame planar reflection unless forced
      const swiftReflRenderer = createMockWebGLRenderer();
      swiftReflRenderer.getContext = vi.fn(() => ({
        RENDERER: 0x1f01,
        getParameter: vi.fn(() => 'Google SwiftShader'),
      }));
      expect(rig.update(swiftReflRenderer, scene, camera)).toBe(false);
      expect(rig.update(swiftReflRenderer, scene, camera, { force: true })).toBe(true);

      // getContext throwing during GPU check falls back cleanly to normal rendering
      const errCtxRenderer = createMockWebGLRenderer();
      errCtxRenderer.getContext = vi.fn(() => {
        throw new Error('no gl context');
      });
      expect(rig.update(errCtxRenderer, scene, camera, { force: true })).toBe(true);

      // Camera below reflector plane skips rendering cleanly
      camera.position.set(0, 0.01, 22);
      camera.updateMatrixWorld();
      expect(rig.update(renderer, scene, camera, { force: true })).toBe(false);

      // Renderer without xr/shadowMap/depthMask still restores cleanly even if render throws
      camera.position.set(0, 3.2, 22);
      camera.updateMatrixWorld();
      const minimalRenderer = {
        capabilities: { isWebGL2: true },
        getRenderTarget: vi.fn(() => null),
        setRenderTarget: vi.fn(),
        render: vi.fn(() => {
          throw new Error('forced render error');
        }),
      };
      expect(() => rig.update(minimalRenderer, scene, camera, { force: true })).toThrow('forced render error');
      expect(rig.concourseMesh.visible).toBe(true);
      expect(rig.dewMesh.visible).toBe(true);

      // Dispose is idempotent
      rig.dispose();
      expect(rig.disposed).toBe(true);
      expect(rig.canRender(renderer)).toBe(false);
      rig.dispose();
    });
  });

  describe('6. Volumetric Light, Ambient Motes & Object-Space Motion Blur', () => {
    it('builds twin-layer floodlight cones, daylight sun shafts, ambient motes, and ball/bat motion blur assets', () => {
      const beamMat = createVolumetricBeamMaterial();
      expect(beamMat).toBeInstanceOf(THREE.ShaderMaterial);
      expect(beamMat.blending).toBe(THREE.AdditiveBlending);

      const headA = new THREE.Group();
      const headB = new THREE.Group();
      const flood = buildFloodlightVolumetricBeams([{ head: headA }, { head: headB }, {}], true);
      expect(flood.beams).toHaveLength(4);
      expect(flood.beams.every((m) => m.visible === true)).toBe(true);

      const emptyFlood = buildFloodlightVolumetricBeams(null, false);
      expect(emptyFlood.beams).toHaveLength(0);

      const rootScene = new THREE.Scene();
      const sunShaftsDay = buildDaylightSunShafts(rootScene, [38, 18.5, 13], false);
      expect(sunShaftsDay.meshes).toHaveLength(5);
      expect(sunShaftsDay.group.visible).toBe(true);

      const sunShaftsNight = buildDaylightSunShafts(rootScene, [38, 18.5, 13], true);
      expect(sunShaftsNight.group.visible).toBe(false);

      const motesDay = createAmbientMotesMaterial(false);
      const motesNight = createAmbientMotesMaterial(true);
      expect(motesNight.uniforms.uOpacity.value).toBeGreaterThan(motesDay.uniforms.uOpacity.value);

      const ballBlurDay = createBallMotionBlurMaterial(false);
      const ballBlurNight = createBallMotionBlurMaterial(true);
      expect(ballBlurDay.uniforms.uColor.value.getHex()).toBe(0xb91c1c);
      expect(ballBlurNight.uniforms.uColor.value.getHex()).toBe(0xf8fafc);

      const batGeo = createBatBlurRibbonGeometry(7);
      const batMat = createBatBlurRibbonMaterial();
      expect(batGeo.attributes.position.count).toBe(14);
      updateBatBlurRibbonGeometry(null, []);
      updateBatBlurRibbonGeometry(batGeo, [
        { toe: { x: 0, y: 0.2, z: 1 }, shoulder: { x: 0, y: 0.9, z: 1 } },
        { toe: { x: 0.5, y: 0.3, z: 0.8 }, shoulder: { x: 0.2, y: 0.95, z: 0.9 } },
      ]);
      expect(batGeo.attributes.position.getX(2)).toBeCloseTo(0.5, 5);
      expect(batGeo.attributes.position.getY(3)).toBeCloseTo(0.95, 5);

      beamMat.dispose();
      flood.outerMat.dispose();
      flood.innerMat.dispose();
      flood.geometries.forEach((g) => g.dispose());
      emptyFlood.outerMat.dispose();
      emptyFlood.innerMat.dispose();
      emptyFlood.geometries.forEach((g) => g.dispose());
      sunShaftsDay.material.dispose();
      sunShaftsDay.geometry.dispose();
      sunShaftsNight.material.dispose();
      sunShaftsNight.geometry.dispose();
      motesDay.dispose();
      motesNight.dispose();
      ballBlurDay.dispose();
      ballBlurNight.dispose();
      batGeo.dispose();
      batMat.dispose();
    });
  });

  describe('7. Color Grade Presets & Broadcast Post-Processing Pipeline', () => {
    it('blends Day, Night, Replay, Boundary, and Wicket color grade presets cleanly', () => {
      expect(Object.keys(COLOR_GRADE_PRESETS)).toEqual(
        expect.arrayContaining(['day', 'night', 'replay', 'boundary', 'wicket'])
      );
      const day = resolveColorGradeParams({ isDark: false });
      const night = resolveColorGradeParams({ isDark: true });
      const replay = resolveColorGradeParams({ isDark: true, isReplay: true });
      const six = resolveColorGradeParams({ isDark: false, flashType: 'six', flashEnv: 1.0 });
      const wicket = resolveColorGradeParams({ isDark: true, flashType: 'wicket', flashEnv: 0.9 });

      expect(day.gain[0]).toBeGreaterThan(day.gain[2]); // Warm golden-hour highlights
      expect(night.gain[2]).toBeGreaterThan(night.gain[0]); // Cool floodlit stadium highlights
      expect(day.bloomThreshold).toBeGreaterThanOrEqual(1.15); // Sunlit pitch/pads never milky-bloom
      expect(night.bloomThreshold).toBeGreaterThanOrEqual(1.05); // Only HDR floodlights/LEDs bloom
      expect(replay.saturation).toBeGreaterThan(1.0); // Crisp vibrant replay (NOT desaturated mud)
      expect(replay.saturation).toBeLessThan(night.saturation); // Distinct broadcast replay grade
      expect(replay.sharpness).toBeGreaterThanOrEqual(day.sharpness);
      expect(six.saturation).toBeGreaterThan(day.saturation); // Vibrant golden boundary grade
      expect(wicket.contrast).toBeGreaterThan(night.contrast); // High-drama wicket grade
    });

    it('renders 1:1 HiDPI HDR MSAA offscreen pass with CAS sharpening, zero replay blur, handles fallbacks, and disposes cleanly', () => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 200);
      camera.position.set(0, 3, 20);
      camera.lookAt(0, 1, 0);

      // WebGL2 with float buffer -> HalfFloatType + 4x MSAA + CAS sharpening uniform
      const gl2Renderer = createMockWebGLRenderer({ isWebGL2: true, hasFloatBuffer: true });
      const post = new CricketBroadcastPostProcess(gl2Renderer, 1280, 720, { isDark: false });
      expect(post.isEnabled()).toBe(true);
      expect(post.renderTarget.texture.type).toBe(THREE.HalfFloatType);
      expect(post.renderTarget.samples).toBe(4);
      expect(post.material.uniforms.uSharpness.value).toBeGreaterThan(0.3);
      expect(post.material.fragmentShader).toContain('uSharpness');

      // Explicit pixelRatio option scales RT allocation cleanly
      const postHiDpi = new CricketBroadcastPostProcess(gl2Renderer, 800, 450, {
        isDark: true,
        pixelRatio: 2,
        sharpness: 0.6,
      });
      expect(postHiDpi.width).toBe(1600);
      expect(postHiDpi.height).toBe(900);
      expect(postHiDpi.material.uniforms.uSharpness.value).toBeCloseTo(0.6, 5);
      postHiDpi.dispose();

      // Auto-syncs to native drawing buffer when CSS dims are passed without pixelRatio (eliminates HiDPI blur!)
      let mockBufW = 2560;
      let mockBufH = 1440;
      const retinaRenderer = createMockWebGLRenderer({ isWebGL2: true, hasFloatBuffer: true });
      retinaRenderer.getDrawingBufferSize = vi.fn((out) => out.set(mockBufW, mockBufH));
      const postRetina = new CricketBroadcastPostProcess(retinaRenderer, 1280, 720, { isDark: false });
      expect(postRetina.width).toBe(2560);
      expect(postRetina.height).toBe(1440);
      mockBufW = 1920;
      mockBufH = 1080;
      expect(postRetina.render(scene, camera)).toBe(true);
      expect(postRetina.width).toBe(1920);
      expect(postRetina.height).toBe(1080);
      postRetina.dispose();

      // First frame initializes camera history; stationary camera stays inside deadzone (0 motion blur)
      post.updateFrameUniforms({ camera, dt: 1 / 60, isDark: false });
      post.updateFrameUniforms({ camera, dt: 1 / 60, isDark: false, exposureOverride: 0.96, sharpness: 0.55 });
      expect(post.material.uniforms.uMotionVelocity.value.length()).toBe(0);
      expect(post.material.uniforms.uExposure.value).toBeCloseTo(0.96, 5);
      expect(post.material.uniforms.uSharpness.value).toBeCloseTo(0.55, 5);

      // Fast camera whip pan generates tightly-clamped peripheral-only motion velocity (zero center double-vision!)
      camera.position.set(18, 4.5, 16);
      camera.lookAt(14, 1.5, -5);
      camera.updateMatrixWorld();
      post.updateFrameUniforms({
        camera,
        dt: 1 / 60,
        isDark: true,
        flashType: 'six',
        flashEnv: 0.9,
        impactRadialBoost: 0.02,
      });
      expect(post.material.uniforms.uMotionVelocity.value.length()).toBeGreaterThan(0);
      expect(post.material.uniforms.uMotionVelocity.value.length()).toBeLessThanOrEqual(0.0045);
      expect(post.material.uniforms.uRadialBlur.value).toBeCloseTo(0.005, 5);

      // Replay mode keeps screen 100% razor-sharp with zero camera or radial blur
      post.updateFrameUniforms({
        camera,
        dt: 1 / 60,
        isDark: true,
        isReplay: true,
        impactRadialBoost: 0.02,
      });
      expect(post.material.uniforms.uMotionVelocity.value.length()).toBe(0);
      expect(post.material.uniforms.uRadialBlur.value).toBe(0);

      // Execute offscreen render + fullscreen broadcast composite pass
      expect(post.render(scene, camera)).toBe(true);
      expect(gl2Renderer.setRenderTarget).toHaveBeenCalledWith(post.renderTarget);
      expect(gl2Renderer.setRenderTarget).toHaveBeenLastCalledWith(null);
      expect(gl2Renderer.render).toHaveBeenCalledTimes(2);

      // Resize & resetCameraHistory
      post.resize(800, 600, 2);
      expect(post.width).toBe(1600);
      expect(post.height).toBe(1200);
      post.resetCameraHistory();
      expect(post.material.uniforms.uMotionVelocity.value.length()).toBe(0);
      expect(post.material.uniforms.uRadialBlur.value).toBe(0);

      // Dispose disables and is idempotent
      post.dispose();
      expect(post.isEnabled()).toBe(false);
      expect(post.render(scene, camera)).toBe(false);
      post.dispose();

      // WebGL2 without float buffer extension falls back safely to UnsignedByteType
      const noFloatRenderer = createMockWebGLRenderer({ isWebGL2: true, hasFloatBuffer: false });
      const postNoFloat = new CricketBroadcastPostProcess(noFloatRenderer, 640, 480);
      expect(postNoFloat.renderTarget.texture.type).toBe(THREE.UnsignedByteType);
      postNoFloat.dispose();

      // WebGL1 without extensions object falls back cleanly to 0 samples + UnsignedByteType
      const gl1Renderer = createMockWebGLRenderer({ isWebGL2: false, withExtensions: false });
      const postGl1 = new CricketBroadcastPostProcess(gl1Renderer, 640, 480);
      expect(postGl1.renderTarget.samples).toBe(0);
      expect(postGl1.renderTarget.texture.type).toBe(THREE.UnsignedByteType);
      postGl1.dispose();

      // Software WebGL2 renderer (SwiftShader / llvmpipe) disables MSAA samples while keeping HDR post-processing
      const swiftRenderer = createMockWebGLRenderer({ isWebGL2: true, hasFloatBuffer: true });
      swiftRenderer.getContext = vi.fn(() => ({
        RENDERER: 0x1f01,
        getParameter: vi.fn(() => 'Google SwiftShader'),
      }));
      const postSwift = new CricketBroadcastPostProcess(swiftRenderer, 640, 480);
      expect(postSwift.renderTarget.samples).toBe(0);
      expect(postSwift.renderTarget.texture.type).toBe(THREE.HalfFloatType);
      postSwift.dispose();

      // getContext throwing during GPU probe falls back cleanly to hardware MSAA
      const throwingCtxRenderer = createMockWebGLRenderer({ isWebGL2: true, hasFloatBuffer: true });
      throwingCtxRenderer.getContext = vi.fn(() => {
        throw new Error('context unavailable');
      });
      const postThrowCtx = new CricketBroadcastPostProcess(throwingCtxRenderer, 640, 480);
      expect(postThrowCtx.renderTarget.samples).toBe(4);
      postThrowCtx.dispose();

      // Unsupported mock renderer degrades gracefully without throwing
      const postDisabled = new CricketBroadcastPostProcess({ capabilities: {} }, 640, 480);
      expect(postDisabled.isEnabled()).toBe(false);
      expect(postDisabled.render(scene, camera)).toBe(false);
      postDisabled.resize(320, 240, 1);
      postDisabled.dispose();

      // Reduced-motion preference scales down radial & camera motion blur
      vi.stubGlobal('window', {
        matchMedia: vi.fn(() => ({ matches: true })),
      });
      const postReduced = new CricketBroadcastPostProcess(gl2Renderer, 640, 480);
      postReduced.updateFrameUniforms({ impactRadialBoost: 0.02 });
      expect(postReduced.material.uniforms.uRadialBlur.value).toBeCloseTo(0.00075, 5);
      postReduced.dispose();
    });
  });

  describe('8. Broadcast Stadium SMD LED Matrix Shader & Zoom-In/Out Uniforms', () => {
    it('injects discrete RGB SMD LED diode shader + tile-centered zoom pulse on ribbons & Jumbotron', () => {
      expect(applyBroadcastLedShader(null)).toBeNull();
      expect(updateBroadcastLedUniforms(null, { time: 1 })).toBe(false);
      expect(updateBroadcastLedUniforms(new THREE.MeshStandardMaterial(), { time: 1 })).toBe(false);

      // Mode normalization covers string modes, numbers, clamping, and invalid fallbacks
      expect(LED_EVENT_MODES.four).toBe(1);
      expect(normalizeBroadcastLedMode('four')).toBe(1);
      expect(normalizeBroadcastLedMode('event_six')).toBe(2);
      expect(normalizeBroadcastLedMode('decision_out')).toBe(3);
      expect(normalizeBroadcastLedMode('decision_pending')).toBe(4);
      expect(normalizeBroadcastLedMode('decision_not_out')).toBe(5);
      expect(normalizeBroadcastLedMode('live')).toBe(0);
      expect(normalizeBroadcastLedMode('unknown')).toBe(0);
      expect(normalizeBroadcastLedMode(null)).toBe(0);
      expect(normalizeBroadcastLedMode(3)).toBe(3);
      expect(normalizeBroadcastLedMode(99)).toBe(5);
      expect(normalizeBroadcastLedMode(-4)).toBe(0);

      // Ribbon LED material preserves MeshStandardMaterial API & chains previous onBeforeCompile
      const prevCompile = vi.fn();
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff });
      ribbonMat.onBeforeCompile = prevCompile;
      applyBroadcastLedShader(ribbonMat, { isJumbotron: false, pitchX: 140, pitchY: 28 });
      expect(ribbonMat.userData.broadcastLed.enabled).toBe(true);
      expect(ribbonMat.userData.broadcastLed.isJumbotron).toBe(false);
      expect(ribbonMat.userData.ledUniforms.uLedPitch.value.x).toBe(140);
      expect(ribbonMat.customProgramCacheKey()).toBe('wcl-broadcast-led-ribbon-v1');

      const mockShader = {
        uniforms: {},
        fragmentShader: '#include <common>\nvoid main() {\n#include <map_fragment>\n#include <emissivemap_fragment>\n}',
      };
      ribbonMat.onBeforeCompile(mockShader, {});
      expect(prevCompile).toHaveBeenCalledTimes(1);
      expect(mockShader.uniforms.uLedZoomPulse).toBe(ribbonMat.userData.ledUniforms.uLedZoomPulse);
      expect(mockShader.fragmentShader).toContain('wclSampleBroadcastLed');
      expect(mockShader.fragmentShader).toContain('uLedZoomPulse');
      expect(mockShader.fragmentShader).toContain('uLedPitch');
      expect(mockShader.fragmentShader).toContain('zoneMinY = uLedIsJumbotron > 0.5 ? 0.375');
      expect(mockShader.fragmentShader).toContain('clamp(jumboZoom, 0.82, 1.18)');
      expect(mockShader.fragmentShader).toContain('clamp(ribbonZoom, 0.75, 1.30)');

      // Update uniforms for active FOUR zoom pulse & verify accent auto-sync + explicit overrides
      expect(
        updateBroadcastLedUniforms(ribbonMat, {
          time: 2.5,
          zoomScale: 1.15,
          zoomPulse: 0.9,
          zoomFreq: 6.0,
          eventMode: 'four',
          glowBoost: 1.85,
          scrollOffset: 0.42,
          pitchX: 160,
          pitchY: 32,
          isDark: true,
        })
      ).toBe(true);
      const u = ribbonMat.userData.ledUniforms;
      expect(u.uLedTime.value).toBeCloseTo(2.5, 5);
      expect(u.uLedZoomScale.value).toBeCloseTo(1.15, 5);
      expect(u.uLedZoomPulse.value).toBeCloseTo(0.9, 5);
      expect(u.uLedZoomFreq.value).toBeCloseTo(6.0, 5);
      expect(u.uLedEventMode.value).toBe(1);
      expect(u.uLedGlowBoost.value).toBeCloseTo(1.85, 5);
      expect(u.uLedScrollOffset.value).toBeCloseTo(0.42, 5);
      expect(u.uLedPitch.value.x).toBe(160);
      expect(u.uLedPitch.value.y).toBe(32);
      expect(u.uLedIsDark.value).toBe(1);
      expect(u.uLedAccentColor.value.getHex()).toBe(0x10b981);

      // Explicit accentHex override & factory helper for Big LED Jumbotron
      updateBroadcastLedUniforms(ribbonMat, { eventMode: 'six', accentHex: 0xfde047, isDark: false });
      expect(u.uLedEventMode.value).toBe(2);
      expect(u.uLedAccentColor.value.getHex()).toBe(0xfde047);
      expect(u.uLedIsDark.value).toBe(0);

      const jumboMat = createBroadcastLedShaderMaterial({
        isJumbotron: true,
        emissiveIntensity: 1.35,
        side: THREE.FrontSide,
      });
      expect(jumboMat).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(jumboMat.userData.broadcastLed.isJumbotron).toBe(true);
      expect(jumboMat.userData.ledUniforms.uLedIsJumbotron.value).toBe(1);
      expect(jumboMat.customProgramCacheKey()).toBe('wcl-broadcast-led-jumbo-v1');
      expect(jumboMat.emissiveIntensity).toBeCloseTo(1.35, 5);

      ribbonMat.dispose();
      jumboMat.dispose();
    });
  });
});
