import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  ColorStudioScene,
  ORB_LAYOUT,
  SKIN_PRESETS,
  createRoundedPlaneGeometry,
  getChannelOrbColor,
  getSkinMaterialSpec,
  isWebGLAvailable,
} from '../scene/ColorStudioScene.js';

const ROOT = resolve(__dirname, '../..');
const SRC_DIR = resolve(ROOT, 'src');

function collectSourceFiles(dir) {
  const entries = readdirSync(dir);
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(js|jsx|css)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

function isPureAchromaticHex(hex) {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  return r === g && g === b;
}

describe('ColorStudioScene neutral lighting, pure RGB orbs & zero-<dialog> codebase invariants', () => {
  it('enforces pure achromatic colors for classic skin, lighting, floor, backgrounds, and unrevealed crystal', () => {
    expect(isPureAchromaticHex(SKIN_PRESETS.classic.colorLight)).toBe(true);
    expect(isPureAchromaticHex(SKIN_PRESETS.classic.colorDark)).toBe(true);
    expect(getSkinMaterialSpec('classic', false).color).toBe(0xe6e6e6);
    expect(getSkinMaterialSpec('classic', true).color).toBe(0x2e2e2e);
    expect(getSkinMaterialSpec('nonexistent', false).skinId).toBe('classic');

    const sceneSrc = readFileSync(resolve(SRC_DIR, 'scene/ColorStudioScene.js'), 'utf8');
    // Color-accuracy invariants preserved
    expect(sceneSrc).toContain('THREE.NoToneMapping');
    expect(sceneSrc).toContain('THREE.SRGBColorSpace');
    expect(sceneSrc).toContain('new THREE.MeshBasicMaterial');
    expect(sceneSrc).toContain('toneMapped: false');
    expect(sceneSrc).toContain('new THREE.ShadowMaterial');

    // Pure achromatic scene colors (no warm/blue/pink color cast)
    for (const hex of [0xf7f7f7, 0x161616, 0xc8c8c8, 0xd8d8d8, 0x666666, 0xe5e5e5, 0xe6e6e6, 0x2e2e2e]) {
      expect(isPureAchromaticHex(hex)).toBe(true);
    }
    expect(sceneSrc).toContain('this.rimLight = new THREE.DirectionalLight(0xffffff, 0.45);');
    expect(sceneSrc).toContain('const bgHex = isDark ? 0x161616 : 0xf7f7f7;');
    expect(sceneSrc).toContain('this.floorMat.opacity = isDark ? 0.42 : 0.13;');

    // Pure R/G/B orb channels with zero cross-channel tint + perceptual luminance floor
    expect(getChannelOrbColor('red', 0)).toEqual({ r: 175 / 255, g: 0, b: 0 });
    expect(getChannelOrbColor('red', 1)).toEqual({ r: 1, g: 0, b: 0 });
    expect(getChannelOrbColor('green', 0)).toEqual({ r: 0, g: 155 / 255, b: 0 });
    expect(getChannelOrbColor('green', 1)).toEqual({ r: 0, g: 1, b: 0 });
    expect(getChannelOrbColor('blue', 0)).toEqual({ r: 0, g: 0, b: 185 / 255 });
    expect(getChannelOrbColor('blue', 1)).toEqual({ r: 0, g: 0, b: 1 });
    expect(getChannelOrbColor('unknown', 0.5)).toEqual({ r: 0, g: 0, b: 0 });

    // Light vs Dark blending switch with needsUpdate
    expect(sceneSrc).toContain('THREE.NormalBlending');
    expect(sceneSrc).toContain('THREE.AdditiveBlending');
    expect(sceneSrc).toContain('orb.haloMat.needsUpdate = true;');
    expect(sceneSrc).toContain('beam.mat.needsUpdate = true;');

    // Runtime _applyTheme check toggles blending, floor opacity, and emissive intensity
    const themeStub = Object.create(ColorStudioScene.prototype);
    themeStub.scene = {};
    themeStub.skinId = 'classic';
    themeStub.outcome = 'idle';
    themeStub.tiles = [];
    themeStub.floorMat = { opacity: 0.13 };
    themeStub.crystal = {
      revealed: false,
      coreMat: { color: new THREE.Color() },
      targetColor: new THREE.Color(),
      shellMat: { color: new THREE.Color() },
    };
    themeStub.orbs = [{ coreMat: { emissiveIntensity: 0 }, haloMat: { blending: null, opacity: 0, needsUpdate: false } }];
    themeStub.beams = [{ mat: { blending: null, needsUpdate: false } }];

    themeStub._applyTheme(false);
    expect(themeStub.scene.background.getHex()).toBe(0xf7f7f7);
    expect(themeStub.floorMat.opacity).toBe(0.13);
    expect(themeStub.orbs[0].haloMat.blending).toBe(THREE.NormalBlending);
    expect(themeStub.beams[0].mat.blending).toBe(THREE.NormalBlending);
    expect(themeStub.orbs[0].haloMat.needsUpdate).toBe(true);
    expect(themeStub.beams[0].mat.needsUpdate).toBe(true);

    themeStub._applyTheme(true);
    expect(themeStub.scene.background.getHex()).toBe(0x161616);
    expect(themeStub.floorMat.opacity).toBe(0.42);
    expect(themeStub.orbs[0].haloMat.blending).toBe(THREE.AdditiveBlending);
    expect(themeStub.beams[0].mat.blending).toBe(THREE.AdditiveBlending);

    const canvasSrc = readFileSync(resolve(SRC_DIR, 'components/StudioCanvas3D.jsx'), 'utf8');
    expect(canvasSrc).toContain('bg-[#f7f7f7] dark:bg-[#161616]');
    expect(canvasSrc).toContain('${meta.dotClass}');
    expect(canvasSrc).toContain('min-w-0 overflow-hidden');
    expect(canvasSrc).toContain('clue-segments-');

    const board2dSrc = readFileSync(resolve(SRC_DIR, 'components/Board2DLite.jsx'), 'utf8');
    expect(board2dSrc).toContain('bg-[#f7f7f7] dark:bg-[#161616]');
    expect(board2dSrc).toContain('rgba(128, 128, 128, 0.25)');

    const focusSrc = readFileSync(resolve(SRC_DIR, 'components/FocusArenaOverlay.jsx'), 'utf8');
    expect(focusSrc).toContain('whitespace-nowrap');
    expect(focusSrc).toContain('order-2 sm:order-3');
    expect(focusSrc).toContain('createPortal');
    expect(focusSrc).toContain('z-[60]');
    expect(focusSrc).toContain('focus-hud-row-2');

    const labSrc = readFileSync(resolve(SRC_DIR, 'pages/HowToPlayPage.jsx'), 'utf8');
    expect(labSrc).toContain('isDark ? 0x161616 : 0xf7f7f7');
    expect(labSrc).toContain('toneMapped: false');

    // ORB_LAYOUT, rounded plane geometry, hitTargets, direct touch raycast, 512px mobile shadow & IntersectionObserver
    expect(ORB_LAYOUT).toEqual({
      xSpacing: 2.35,
      y: 1.72,
      z: -2.45,
      crystalY: 1.12,
      crystalZ: -1.1,
      minScale: 0.22,
      maxScaleDelta: 0.26,
      haloMultiplier: 1.22,
      ringMultiplier: 1.48,
    });
    const planeGeo = createRoundedPlaneGeometry(1.5, 1.0, 0.12);
    expect(planeGeo).toBeInstanceOf(THREE.ShapeGeometry);
    planeGeo.dispose();

    expect(sceneSrc).toContain('this.hitTargets');
    expect(sceneSrc).toContain('_raycastTile(');
    expect(sceneSrc).toContain('IntersectionObserver');
    expect(sceneSrc).toContain('window.innerWidth < 768 ? 512 : 1024');
    expect(sceneSrc).toContain('this.tileCount');
  });

  it('checks WebGL availability safely in jsdom and ensures zero <dialog elements remain in src/', () => {
    expect(typeof isWebGLAvailable()).toBe('boolean');

    const files = collectSourceFiles(SRC_DIR);
    const offenders = [];
    for (const file of files) {
      if (file.includes('/test/')) continue;
      const content = readFileSync(file, 'utf8');
      if (/<dialog\b/.test(content)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('supports pressTile() 3D depression and automatic 0.16s release inside _update()', () => {
    const stubScene = Object.create(ColorStudioScene.prototype);
    stubScene.keyPressedTileId = null;
    stubScene.keyPressTimer = 0;
    stubScene.outcomeTime = 0;
    stubScene.shakeDuration = 0;
    stubScene.shakeTime = 0;
    stubScene.shakeAmplitude = 0;
    stubScene.cameraPop = 0;
    stubScene.cameraBasePos = { x: 0, y: 6.2, z: 7.6 };
    stubScene.camera = { position: { set() {} } };
    stubScene.orbs = [];
    stubScene.beams = [];
    stubScene.crystal = null;
    stubScene.winActive = false;
    stubScene.outcome = 'idle';
    stubScene.shockwave = null;
    stubScene.hoveredTileId = null;
    stubScene.pressedTileId = null;
    stubScene.confetti = [];
    stubScene.droplets = [];
    stubScene.tiles = [
      {
        id: 'tile-1',
        baseX: -1,
        baseY: 0.02,
        eliminated: false,
        entranceElapsed: 1,
        entranceScale: 1,
        lossShake: 0,
        targetWinSpin: 0,
        winSpin: 0,
        currentFlip: 0,
        targetFlip: 0,
        droopTilt: 0,
        tiltX: 0,
        tiltZ: 0,
        group: { position: { x: -1, y: 0.02 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, setScalar() {} } },
      },
    ];

    stubScene.pressTile('tile-1');
    expect(stubScene.keyPressedTileId).toBe('tile-1');
    expect(stubScene.keyPressTimer).toBe(0.16);

    // Mid-press frame: depresses below baseY toward baseY - 0.16
    stubScene._update(0.05);
    expect(stubScene.keyPressTimer).toBeCloseTo(0.11, 5);
    expect(stubScene.tiles[0].group.position.y).toBeLessThan(0.02);

    // Elapsed >= 0.16s: clears keyPressedTileId and begins returning to baseY
    stubScene._update(0.12);
    expect(stubScene.keyPressTimer).toBe(0);
    expect(stubScene.keyPressedTileId).toBeNull();
  });

  it('expands ColorStudioScene FOV and camera distance on tall full-bleed portrait viewports', () => {
    const stubScene = Object.create(ColorStudioScene.prototype);
    let camPos = { x: 0, y: 0, z: 0 };
    let lookTarget = null;
    stubScene.tileCount = 6;
    stubScene.cameraBasePos = {
      x: 0,
      y: 0,
      z: 0,
      set(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
        camPos = { x, y, z };
      },
    };
    stubScene.camera = {
      fov: 38,
      aspect: 1,
      position: {
        copy(v) {
          camPos = { ...v };
        },
      },
      lookAt(x, y, z) {
        lookTarget = { x, y, z };
      },
      updateProjectionMatrix() {},
    };

    stubScene._applyCameraForAspect(0.65);
    const stdPortraitFov = stubScene.camera.fov;
    const stdPortraitZ = camPos.z;

    stubScene._applyCameraForAspect(390 / 844);
    expect(stubScene.camera.fov).toBeGreaterThan(stdPortraitFov);
    expect(camPos.z).toBeGreaterThan(stdPortraitZ);
    expect(lookTarget).toEqual({ x: 0, y: 0.28, z: 0.2 });
  });
});
