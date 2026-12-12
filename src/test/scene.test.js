import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SKIN_PRESETS, getSkinMaterialSpec, isWebGLAvailable } from '../scene/ColorStudioScene.js';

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
});
