import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  WCL_TEAM_SKIN_TONES,
  getTeamPlayerAppearance,
  createHumanFaceTexture,
  createHumanFacePbrMaps,
  createCricketerJerseyTexture,
  disposeHumanTextureCache,
} from '../scene/worldCricketHumanTextures.js';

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

describe('worldCricketHumanTextures', () => {
  afterEach(() => {
    disposeHumanTextureCache();
    vi.restoreAllMocks();
  });

  describe('WCL_TEAM_SKIN_TONES', () => {
    const ALL_TEAMS = ['ind', 'aus', 'eng', 'rsa', 'nzl', 'pak', 'win', 'srl'];

    it('exports a frozen map of all 8 international cricket teams with valid hex skin tones', () => {
      expect(Object.isFrozen(WCL_TEAM_SKIN_TONES)).toBe(true);
      expect(Object.keys(WCL_TEAM_SKIN_TONES).sort()).toEqual([...ALL_TEAMS].sort());

      for (const teamId of ALL_TEAMS) {
        const tones = WCL_TEAM_SKIN_TONES[teamId];
        expect(Object.isFrozen(tones)).toBe(true);
        expect(tones.length).toBeGreaterThanOrEqual(4);
        for (const hex of tones) {
          expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        }
      }
    });
  });

  describe('getTeamPlayerAppearance', () => {
    const ALL_TEAMS = ['ind', 'aus', 'eng', 'rsa', 'nzl', 'pak', 'win', 'srl'];
    const REQUIRED_KEYS = [
      'skinHex',
      'hairHex',
      'beardStyle',
      'hairStyle',
      'eyeColor',
      'hasSunglasses',
      'jerseyNumber',
      'capStyle',
    ];

    it('returns deterministic, complete profiles across all 8 teams and all 5 roles', () => {
      const roles = ['batter', 'bowler', 'keeper', 'fielder', 'umpire'];
      for (const teamId of ALL_TEAMS) {
        for (const role of roles) {
          const a = getTeamPlayerAppearance(teamId, role, 0);
          const b = getTeamPlayerAppearance(teamId, role, 0);
          expect(a).toEqual(b);
          for (const key of REQUIRED_KEYS) {
            expect(a).toHaveProperty(key);
          }
          expect(a.skinHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
          expect(a.hairHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
          expect(a.eyeColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
        }
      }
    });

    it('enforces role-specific capStyle, sunglasses, and iconic batter/bowler/keeper/umpire looks', () => {
      const indBatter0 = getTeamPlayerAppearance('ind', 'batter', 0);
      const indBatter1 = getTeamPlayerAppearance('ind', 'batter', 1);
      expect(indBatter0.capStyle).toBe('helmet');
      expect(indBatter0.hasSunglasses).toBe(false);
      expect([18, 10]).toContain(indBatter0.jerseyNumber);
      expect(indBatter1.jerseyNumber).not.toBe(indBatter0.jerseyNumber);

      const indBowler = getTeamPlayerAppearance('ind', 'bowler', 0);
      expect(indBowler.capStyle).toBe('none');
      expect(indBowler.hasSunglasses).toBe(false);
      expect(indBowler.jerseyNumber).toBe(93);

      const indKeeper = getTeamPlayerAppearance('ind', 'keeper', 0);
      expect(indKeeper.capStyle).toBe('helmet');
      expect(indKeeper.hasSunglasses).toBe(false);
      expect([7, 17]).toContain(indKeeper.jerseyNumber);

      const umpire = getTeamPlayerAppearance('aus', 'umpire', 0);
      expect(umpire.beardStyle).toBe('mustache');
      expect(umpire.hasSunglasses).toBe(false);
      expect(umpire.hairHex).toBe('#8C929C');
      expect(umpire.capStyle).toBe('sunhat');
      expect(umpire.jerseyNumber).toBe(0);
    });

    it('provides 9 distinct fielder squad profiles with exactly 3 wearing sporty sunglasses', () => {
      const fielders = Array.from({ length: 9 }, (_, i) => getTeamPlayerAppearance('ind', 'fielder', i));
      const jerseyNumbers = new Set(fielders.map((f) => f.jerseyNumber));
      const beardStyles = new Set(fielders.map((f) => f.beardStyle));
      const sunglassesCount = fielders.filter((f) => f.hasSunglasses).length;

      expect(jerseyNumbers.size).toBe(9);
      expect(beardStyles).toEqual(new Set(['full', 'stubble', 'mustache', 'goatee', 'none']));
      expect(sunglassesCount).toBe(3);
      for (const f of fielders) {
        expect(f.capStyle).toBe('cap');
      }

      // Wraps cleanly at index 9 -> matches index 0
      expect(getTeamPlayerAppearance('ind', 'fielder', 9)).toEqual(fielders[0]);
    });

    it('handles default args, uppercase teamId, unknown teamId, and invalid index safely', () => {
      const defaultProfile = getTeamPlayerAppearance();
      expect(defaultProfile).toEqual(getTeamPlayerAppearance('ind', 'fielder', 0));
      expect(getTeamPlayerAppearance('AUS', 'BOWLER', 0)).toEqual(getTeamPlayerAppearance('aus', 'bowler', 0));
      expect(getTeamPlayerAppearance('unknown-team', 'fielder', -5)).toEqual(getTeamPlayerAppearance('ind', 'fielder', 0));
      expect(getTeamPlayerAppearance('', '', Number.NaN)).toEqual(getTeamPlayerAppearance('ind', 'fielder', 0));
    });
  });

  describe('createHumanFaceTexture', () => {
    it('paints a 256x256 CanvasTexture with SRGBColorSpace and caches by parameter key', () => {
      const ctx = createMockCanvas2DContext();
      const spy = stubCanvas2D(ctx);

      const tex1 = createHumanFaceTexture({
        skinHex: '#C68642',
        hairHex: '#1A1614',
        beardStyle: 'full',
        eyeColor: '#2B1E16',
        hasSunglasses: false,
        expression: 'focused',
      });
      const tex2 = createHumanFaceTexture({
        skinHex: '#C68642',
        hairHex: '#1A1614',
        beardStyle: 'full',
        eyeColor: '#2B1E16',
        hasSunglasses: false,
        expression: 'focused',
      });

      expect(tex1).toBeInstanceOf(THREE.CanvasTexture);
      expect(tex1).toBe(tex2);
      expect(tex1.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(tex1.wrapS).toBe(THREE.RepeatWrapping);
      expect(tex1.wrapT).toBe(THREE.ClampToEdgeWrapping);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(ctx.createRadialGradient).toHaveBeenCalled();
      expect(ctx.arc).toHaveBeenCalled();
    });

    it('renders all beard styles, sunglasses, expressions, and hex formats cleanly', () => {
      const ctx = createMockCanvas2DContext();
      stubCanvas2D(ctx);

      const styles = ['full', 'stubble', 'mustache', 'goatee', 'none', ''];
      const expressions = ['focused', 'intense', 'smile', ''];

      styles.forEach((beardStyle, idx) => {
        const tex = createHumanFaceTexture({
          skinHex: idx === 0 ? '#c84' : idx === 1 ? 'invalid' : idx === 2 ? null : '#D49A6A',
          hairHex: '#181412',
          beardStyle,
          eyeColor: '#3A637D',
          hasSunglasses: idx % 2 === 0,
          expression: expressions[idx % expressions.length],
        });
        expect(tex).toBeInstanceOf(THREE.CanvasTexture);
      });

      // Default invocation with no arguments + 3D sunglasses skip 2D shades flag
      const defaultTex = createHumanFaceTexture();
      const shades3DTex = createHumanFaceTexture({ hasSunglasses: true, has3DSunglasses: true });
      expect(defaultTex).toBeInstanceOf(THREE.CanvasTexture);
      expect(shades3DTex).toBeInstanceOf(THREE.CanvasTexture);
      expect(ctx.scale).toHaveBeenCalledWith(2, 2);
      expect(ctx.quadraticCurveTo).toHaveBeenCalled();
    });

    it('falls back to a valid THREE.DataTexture when canvas 2D context is unavailable or throws', () => {
      const originalCreateElement = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
        if (String(tagName).toLowerCase() === 'canvas') {
          return { width: 0, height: 0, getContext: () => null };
        }
        return originalCreateElement(tagName);
      });

      const texNull = createHumanFaceTexture({ skinHex: '#C68642', beardStyle: 'stubble' });
      expect(texNull).toBeInstanceOf(THREE.DataTexture);
      expect(texNull.colorSpace).toBe(THREE.SRGBColorSpace);

      vi.restoreAllMocks();
      vi.spyOn(document, 'createElement').mockImplementation(() => {
        throw new Error('Canvas unavailable');
      });

      const texThrow = createHumanFaceTexture({ skinHex: '#E6B89C', beardStyle: 'none' });
      expect(texThrow).toBeInstanceOf(THREE.DataTexture);
      expect(texThrow.colorSpace).toBe(THREE.SRGBColorSpace);
    });

    it('falls back cleanly in SSR when global document is undefined', () => {
      vi.stubGlobal('document', undefined);
      try {
        const tex = createHumanFaceTexture({ skinHex: '#7A4A2A', hairHex: '#141110' });
        expect(tex).toBeInstanceOf(THREE.DataTexture);
        expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('createCricketerJerseyTexture', () => {
    it('paints a 256x256 jersey texture with chest code at u=0.5 and back number at u=0/1 seam', () => {
      const ctx = createMockCanvas2DContext();
      const spy = stubCanvas2D(ctx);

      const tex1 = createCricketerJerseyTexture({
        primaryHex: '#1B5FD1',
        accentHex: '#F58220',
        number: 18,
        teamCode: 'ind',
        role: 'batter',
      });
      const tex2 = createCricketerJerseyTexture({
        primaryHex: '#1B5FD1',
        accentHex: '#F58220',
        number: 18,
        teamCode: 'IND',
        role: 'batter',
      });

      expect(tex1).toBeInstanceOf(THREE.CanvasTexture);
      expect(tex1).toBe(tex2);
      expect(tex1.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(spy).toHaveBeenCalledTimes(1);

      // Front chest team code centered at x = 128
      expect(ctx.fillText).toHaveBeenCalledWith('IND', 128, 114);
      // Back squad number drawn seamlessly across u = 0 / 1 wrap seam (x = 0 and x = 256)
      expect(ctx.fillText).toHaveBeenCalledWith('18', 0, 128);
      expect(ctx.fillText).toHaveBeenCalledWith('18', 256, 128);
    });

    it('paints a tailored white umpire coat without squad number when role is umpire', () => {
      const ctx = createMockCanvas2DContext();
      stubCanvas2D(ctx);

      const tex = createCricketerJerseyTexture({
        primaryHex: '#1B5FD1',
        accentHex: '#F58220',
        number: 99,
        teamCode: 'IND',
        role: 'umpire',
      });

      expect(tex).toBeInstanceOf(THREE.CanvasTexture);
      expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(ctx.fillText).not.toHaveBeenCalled();
      expect(ctx.strokeRect).toHaveBeenCalled();
    });

    it('handles default args, non-numeric squad number, and canvas fallback cleanly', () => {
      const ctx = createMockCanvas2DContext();
      stubCanvas2D(ctx);

      const defTex = createCricketerJerseyTexture();
      expect(defTex).toBeInstanceOf(THREE.CanvasTexture);

      const nanNumTex = createCricketerJerseyTexture({ number: 'not-a-number', teamCode: '', role: '' });
      expect(nanNumTex).toBeInstanceOf(THREE.CanvasTexture);
      expect(ctx.fillText).toHaveBeenCalledWith('10', 0, 128);

      vi.restoreAllMocks();
      const originalCreateElement = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
        if (String(tagName).toLowerCase() === 'canvas') {
          return { width: 0, height: 0, getContext: () => null };
        }
        return originalCreateElement(tagName);
      });

      const fallbackFielder = createCricketerJerseyTexture({ primaryHex: '#107D4B', number: 56, teamCode: 'PAK' });
      const fallbackUmpire = createCricketerJerseyTexture({ role: 'umpire' });
      expect(fallbackFielder).toBeInstanceOf(THREE.DataTexture);
      expect(fallbackUmpire).toBeInstanceOf(THREE.DataTexture);
    });
  });

  describe('createHumanFacePbrMaps', () => {
    it('creates cached skin pore normal, T-zone roughness, and eye/nose/jaw AO DataTextures and disposes them cleanly', () => {
      const pbr1 = createHumanFacePbrMaps();
      const pbr2 = createHumanFacePbrMaps();
      expect(pbr1).toBe(pbr2);
      expect(pbr1.normalMap).toBeInstanceOf(THREE.DataTexture);
      expect(pbr1.roughnessMap).toBeInstanceOf(THREE.DataTexture);
      expect(pbr1.aoMap).toBeInstanceOf(THREE.DataTexture);
      expect(pbr1.normalMap.colorSpace).toBe(THREE.NoColorSpace);
      expect(pbr1.roughnessMap.colorSpace).toBe(THREE.NoColorSpace);
      expect(pbr1.aoMap.colorSpace).toBe(THREE.NoColorSpace);

      const nSpy = vi.spyOn(pbr1.normalMap, 'dispose');
      const rSpy = vi.spyOn(pbr1.roughnessMap, 'dispose');
      const aSpy = vi.spyOn(pbr1.aoMap, 'dispose');
      disposeHumanTextureCache();
      expect(nSpy).toHaveBeenCalledTimes(1);
      expect(rSpy).toHaveBeenCalledTimes(1);
      expect(aSpy).toHaveBeenCalledTimes(1);

      const pbrFresh = createHumanFacePbrMaps();
      expect(pbrFresh).not.toBe(pbr1);
    });
  });

  describe('disposeHumanTextureCache', () => {
    it('disposes all cached face and jersey textures and clears cache entries', () => {
      const ctx = createMockCanvas2DContext();
      stubCanvas2D(ctx);

      const faceTex = createHumanFaceTexture({ skinHex: '#C68642', beardStyle: 'full' });
      const jerseyTex = createCricketerJerseyTexture({ primaryHex: '#1B5FD1', number: 18, teamCode: 'IND' });

      const faceDisposeSpy = vi.spyOn(faceTex, 'dispose');
      const jerseyDisposeSpy = vi.spyOn(jerseyTex, 'dispose');

      disposeHumanTextureCache();

      expect(faceDisposeSpy).toHaveBeenCalledTimes(1);
      expect(jerseyDisposeSpy).toHaveBeenCalledTimes(1);

      // Next calls allocate fresh textures instead of returning disposed ones
      const freshFace = createHumanFaceTexture({ skinHex: '#C68642', beardStyle: 'full' });
      const freshJersey = createCricketerJerseyTexture({ primaryHex: '#1B5FD1', number: 18, teamCode: 'IND' });
      expect(freshFace).not.toBe(faceTex);
      expect(freshJersey).not.toBe(jerseyTex);
    });
  });
});
