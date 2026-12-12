import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ColorStudioScene, SKIN_PRESETS, getSkinMaterialSpec, isWebGLAvailable } from '../scene/ColorStudioScene.js';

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

    // Pure achromatic scene colors (no warm/blue/pink color cast)
    for (const hex of [0xffffff, 0x141414, 0xf4f4f4, 0x1c1c1c, 0xd4d4d4, 0x666666, 0xe5e5e5, 0xe6e6e6, 0x2e2e2e]) {
      expect(isPureAchromaticHex(hex)).toBe(true);
    }
    expect(sceneSrc).toContain('this.rimLight = new THREE.DirectionalLight(0xffffff, 0.45);');
    expect(sceneSrc).toContain('const bgHex = isDark ? 0x141414 : 0xffffff;');
    expect(sceneSrc).toContain('const floorHex = isDark ? 0x1c1c1c : 0xf4f4f4;');

    // Pure R/G/B orb channels with zero cross-channel tint
    expect(sceneSrc).toContain("{ key: 'red', color: 0xff0000, x: -1.95 }");
    expect(sceneSrc).toContain("{ key: 'green', color: 0x00ff00, x: 0 }");
    expect(sceneSrc).toContain("{ key: 'blue', color: 0x0000ff, x: 1.95 }");
    expect(sceneSrc).toContain("const r = ch.channel === 'red' ? rawByte / 255 : 0;");
    expect(sceneSrc).toContain("const g = ch.channel === 'green' ? rawByte / 255 : 0;");
    expect(sceneSrc).toContain("const b = ch.channel === 'blue' ? rawByte / 255 : 0;");

    const canvasSrc = readFileSync(resolve(SRC_DIR, 'components/StudioCanvas3D.jsx'), 'utf8');
    expect(canvasSrc).toContain('bg-white dark:bg-[#141414]');

    const board2dSrc = readFileSync(resolve(SRC_DIR, 'components/Board2DLite.jsx'), 'utf8');
    expect(board2dSrc).toContain('bg-white dark:bg-[#141414]');
    expect(board2dSrc).toContain('rgba(128, 128, 128, 0.25)');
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
});
