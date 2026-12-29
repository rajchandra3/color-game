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
import {
  BOWLER_FIELDING_ACTIONS,
  PRO_BATTING_STANCE_MODES,
  computeBowlerFieldingPose,
  computeProBattingStancePose,
  createReusableBatterPose,
  createReusableHumanPose,
  createSculptedHairGeometry,
  createSculptedHumanCalfGeometry,
  createSculptedHumanForearmGeometry,
  createSculptedHumanHandGeometry,
  createSculptedHumanThighGeometry,
  createSculptedHumanUpperArmGeometry,
  createSculptedNeckGeometry,
  createSculptedPelvisGeometry,
  createSculptedSportSunglassesGeometry,
  createSeamlessSkinnedTorsoGeometry,
  createUmpireCoatSkirtGeometry,
  orientWristToForearm,
} from '../scene/worldCricketSkinnedRig.js';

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

  describe('sculpted non-skinned human anatomy drop-ins & wrist alignment', () => {
    it('generates finite, indexed sculpted human pelvis, thigh, calf, arm, hand, neck, hair, and sunglasses geometries', () => {
      const pelvisStd = createSculptedPelvisGeometry({ isBatter: false });
      const pelvisBat = createSculptedPelvisGeometry({ isBatter: true });
      const thighStd = createSculptedHumanThighGeometry({ length: 0.42, isBatter: false });
      const thighBat = createSculptedHumanThighGeometry({ length: 0.39, isBatter: true });
      const calf = createSculptedHumanCalfGeometry({ length: 0.4 });
      const upperArmSleeved = createSculptedHumanUpperArmGeometry({ length: 0.275, sleeveFrac: 0.52 });
      const upperArmBare = createSculptedHumanUpperArmGeometry({ length: 0.275, sleeveFrac: 0 });
      const forearm = createSculptedHumanForearmGeometry({ length: 0.245 });
      const handLeft = createSculptedHumanHandGeometry({ isLeft: true });
      const handRight = createSculptedHumanHandGeometry({ isLeft: false });
      const neck = createSculptedNeckGeometry({ length: 0.115 });
      const sunglasses = createSculptedSportSunglassesGeometry();
      const hairs = ['athletic', 'fade', 'wavy', 'cropped', 'buzz', ''].map((style) =>
        createSculptedHairGeometry({ style })
      );

      const allGeos = [
        pelvisStd,
        pelvisBat,
        thighStd,
        thighBat,
        calf,
        upperArmSleeved,
        upperArmBare,
        forearm,
        handLeft,
        handRight,
        neck,
        sunglasses,
        ...hairs,
      ];

      for (const geo of allGeos) {
        const pos = geo.getAttribute('position');
        const norm = geo.getAttribute('normal');
        const uv = geo.getAttribute('uv');
        expect(pos.count).toBeGreaterThan(40);
        expect(norm.count).toBe(pos.count);
        expect(uv.count).toBe(pos.count);
        expect(geo.getIndex().count).toBeGreaterThan(60);
        for (let i = 0; i < pos.count; i += 1) {
          expect(Number.isFinite(pos.getX(i))).toBe(true);
          expect(Number.isFinite(pos.getY(i))).toBe(true);
          expect(Number.isFinite(pos.getZ(i))).toBe(true);
        }
      }

      // Sleeved upper arm emits 2 material groups (jersey sleeve + bare skin); bare arm emits 0 groups
      expect(upperArmSleeved.groups).toHaveLength(2);
      expect(upperArmSleeved.groups[0].materialIndex).toBe(0);
      expect(upperArmSleeved.groups[1].materialIndex).toBe(1);
      expect(upperArmBare.groups).toHaveLength(0);

      // Gastrocnemius calf belly extends deeper posteriorly (-Z) than anterior shin (+Z) around upper calf
      const calfPos = calf.getAttribute('position');
      let maxBackZ = 0;
      let maxFrontZ = 0;
      for (let i = 0; i < calfPos.count; i += 1) {
        const y = calfPos.getY(i);
        const z = calfPos.getZ(i);
        if (y <= -0.1 && y >= -0.18) {
          if (z < 0) maxBackZ = Math.max(maxBackZ, -z);
          if (z > 0) maxFrontZ = Math.max(maxFrontZ, z);
        }
      }
      expect(maxBackZ).toBeGreaterThan(maxFrontZ * 1.15);

      for (const geo of allGeos) geo.dispose();

      // Verify full [0..1] vertical UV coverage on skinned torsos (so chest codes & back numbers never clip)
      // while umpire coat skirt maps strictly to spotless lower hem band [0.02..0.24]
      for (const opts of [{ isBatter: false, isUmpire: false }, { isBatter: true }, { isUmpire: true }]) {
        const torsoGeo = createSeamlessSkinnedTorsoGeometry(opts);
        const uvAttr = torsoGeo.getAttribute('uv');
        let minV = Infinity;
        let maxV = -Infinity;
        for (let i = 0; i < uvAttr.count; i += 1) {
          const v = uvAttr.getY(i);
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
        expect(minV).toBeCloseTo(0, 5);
        expect(maxV).toBeCloseTo(1, 5);
        torsoGeo.dispose();
      }
      const skirtGeo = createUmpireCoatSkirtGeometry();
      const skirtUv = skirtGeo.getAttribute('uv');
      let sMinV = Infinity;
      let sMaxV = -Infinity;
      for (let i = 0; i < skirtUv.count; i += 1) {
        const v = skirtUv.getY(i);
        if (v < sMinV) sMinV = v;
        if (v > sMaxV) sMaxV = v;
      }
      expect(sMinV).toBeCloseTo(0.02, 5);
      expect(sMaxV).toBeCloseTo(0.24, 5);
      skirtGeo.dispose();
    });

    it('aligns wrist mesh cleanly along forearm bone axis and guards null/degenerate inputs', () => {
      const elbow = new THREE.Bone();
      elbow.position.set(0.2, 1.1, 8.8);
      elbow.rotation.set(0.4, 0.2, -0.35);
      elbow.updateMatrixWorld(true);
      const wrist = new THREE.Mesh();

      expect(() => orientWristToForearm(null, wrist)).not.toThrow();
      expect(() => orientWristToForearm(elbow, null)).not.toThrow();

      // Default wrist tip computed from elbow matrixWorld
      orientWristToForearm(elbow, wrist, 0.3);
      expect(Number.isFinite(wrist.position.x)).toBe(true);
      expect(wrist.position.distanceTo(elbow.position)).toBeCloseTo(0.3, 3);

      // Explicit target world position
      const target = new THREE.Vector3(0.36, 0.92, 8.95);
      orientWristToForearm(elbow, wrist, 0.3, target);
      expect(wrist.position.distanceTo(target)).toBeLessThan(1e-5);
      expect(Number.isFinite(wrist.quaternion.w)).toBe(true);

      // Degenerate zero-length vector leaves quaternion finite
      orientWristToForearm(elbow, wrist, 0.3, elbow.position.clone());
      expect(Number.isFinite(wrist.quaternion.x)).toBe(true);
    });
  });

  describe('computeProBattingStancePose', () => {
    it('covers all 10 pro stance modes with grounded feet, relaxed guard elbows, clean backlift, and zero-GC out buffer', () => {
      expect(PRO_BATTING_STANCE_MODES).toEqual([
        'guard',
        'trigger',
        'forward_press',
        'back_foot_set',
        'leave',
        'yorker_dig',
        'bouncer_duck',
        'beaten_flinch',
        'edge_check',
        'bat_raise',
      ]);

      for (const mode of PRO_BATTING_STANCE_MODES) {
        const pose = computeProBattingStancePose(mode, {
          triggerProgress: mode === 'trigger' ? 0.85 : 0,
          aimDirectionDeg: 18,
          loft: mode === 'forward_press',
          elapsedTime: 0.45,
          creaseOffsetX: 0.08,
          lastMoveDir: 1,
          shuffleTimerSec: 0.11,
        });
        expect(pose.mode).toBe(mode);
        expect(Number.isFinite(pose.pelvisY)).toBe(true);
        expect(pose.groupPos.every(Number.isFinite)).toBe(true);
        expect(pose.batPos.every(Number.isFinite)).toBe(true);
        expect(pose.batRot.every(Number.isFinite)).toBe(true);
        expect(pose.frontHipRot.every(Number.isFinite)).toBe(true);
        expect(pose.backHipRot.every(Number.isFinite)).toBe(true);
      }

      // Guard ergonomics: hands forward of hips, bat poised cleanly behind back toe (~32 deg toward 1st slip), toe above turf
      const guard = computeProBattingStancePose('guard', { elapsedTime: 0.1 });
      const guardTap = computeProBattingStancePose('guard', { stanceTapPhase: 0.37, elapsedTime: 0.37 });
      const trigger = computeProBattingStancePose('trigger', { triggerProgress: 1.0, shotIntent: 'loft', elapsedTime: 0.5 });
      const defendGuard = computeProBattingStancePose('guard', { shotIntent: 'defend', triggerProgress: 0.6 });
      const unorthodoxGuard = computeProBattingStancePose('guard', { shotIntent: 'unorthodox', triggerProgress: 0.6 });
      const defaultFallback = computeProBattingStancePose();

      expect(guard.batPos[0]).toBeGreaterThan(-0.46 + 0.25);
      expect(guard.batRot[0]).toBeGreaterThan(0.45);
      expect(guard.batRot[0]).toBeLessThan(0.65);
      const guardToeY = guard.batPos[1] - 1.05 * Math.cos(guard.batRot[0]) * Math.cos(guard.batRot[2]);
      expect(guardToeY).toBeGreaterThanOrEqual(0.05);
      expect(guardTap.tapPulse).toBeGreaterThan(0.8);
      expect(guardTap.batPos[1]).toBeGreaterThan(guard.batPos[1]);

      // Trigger smoothly lifts willow toward 1st/2nd slip
      expect(trigger.batRot[0]).toBeGreaterThan(guard.batRot[0] + 0.38);
      expect(trigger.batPos[1]).toBeGreaterThan(guard.batPos[1] + 0.1);
      expect(defendGuard.batRot[0]).toBeLessThan(unorthodoxGuard.batRot[0]);
      expect(defaultFallback.mode).toBe('guard');

      // Zero-GC reusable buffer writes strictly in place
      const buf = createReusableBatterPose();
      const outRef = computeProBattingStancePose('guard', { elapsedTime: 0.9, out: buf });
      expect(outRef).toBe(buf);
      expect(buf.pelvisY).toBeGreaterThan(0.8);
    });
  });

  describe('computeBowlerFieldingPose', () => {
    it('computes all 8 bowler-as-fielder actions, engine motionPhase aliases, throw styles, and zero-GC out buffer', () => {
      expect(BOWLER_FIELDING_ACTIONS).toEqual([
        'ready_field',
        'sprint_chase',
        'dive_stop',
        'pickup',
        'c_and_b',
        'throw_return',
        'backup_stumps',
        'jog_back',
      ]);

      // Canonical actions & engine motionPhase aliases resolve cleanly
      const aliasChecks = [
        ['field_ready', 'ready_field'],
        ['field_chase', 'sprint_chase'],
        ['field_dive_stop', 'dive_stop'],
        ['field_pickup', 'pickup'],
        ['caught_and_bowled', 'c_and_b'],
        ['field_throw', 'throw_return'],
        ['backing_up', 'backup_stumps'],
        ['jog_to_mark', 'jog_back'],
        ['unknown_action', 'ready_field'],
      ];
      for (const [alias, expected] of aliasChecks) {
        const pose = computeBowlerFieldingPose(alias, { progress: 0.5, elapsedTime: 0.8 });
        expect(pose.action).toBe(expected);
        expect(Number.isFinite(pose.pelvisY)).toBe(true);
        expect(pose.leftShoulder.every(Number.isFinite)).toBe(true);
        expect(pose.rightShoulder.every(Number.isFinite)).toBe(true);
      }

      // Ready field crouch adapts smoothly for spin vs pace
      const readyFast = computeBowlerFieldingPose('ready_field', { bowlingStyle: 'fast', elapsedTime: 0.2 });
      const readySpin = computeBowlerFieldingPose('ready_field', { bowlingStyle: 'spin', elapsedTime: 0.2 });
      expect(readySpin.pelvisY).toBeLessThan(readyFast.pelvisY);

      // Sprint chase & jog back have alternating legs & counter-swinging arms
      const sprintA = computeBowlerFieldingPose('sprint_chase', { stridePhase: 1.0, speedMps: 6.2, bankAngleRad: 0.16 });
      const sprintB = computeBowlerFieldingPose('sprint_chase', { stridePhase: 1.0 + Math.PI, speedMps: 6.2, bankAngleRad: -0.16 });
      expect(sprintA.leftHip[0]).toBeLessThan(sprintA.rightHip[0]);
      expect(sprintB.leftHip[0]).toBeGreaterThan(sprintB.rightHip[0]);
      expect(sprintA.leftShoulder[0]).toBeGreaterThan(sprintA.rightShoulder[0]);

      const jogA = computeBowlerFieldingPose('jog_back', { stridePhase: 0.8, speedMps: 3.1 });
      const jogB = computeBowlerFieldingPose('jog_back', { stridePhase: 0.8 + Math.PI, speedMps: 3.1 });
      expect(jogA.leftHip[0]).toBeLessThan(jogA.rightHip[0]);
      expect(jogB.leftHip[0]).toBeGreaterThan(jogB.rightHip[0]);

      // Dive stop drops low to turf on stretch (both directions) and recovers cleanly
      const diveLaunch = computeBowlerFieldingPose('dive_stop', { progress: 0.15, diveDir: 1 });
      const diveStretch = computeBowlerFieldingPose('dive_stop', { progress: 0.5, diveDir: 1 });
      const diveRecover = computeBowlerFieldingPose('dive_stop', { progress: 0.9, diveDir: -1 });
      expect(diveStretch.pelvisY).toBeLessThan(0.42);
      expect(diveLaunch.pelvisY).toBeGreaterThan(diveStretch.pelvisY);
      expect(diveRecover.pelvisY).toBeGreaterThan(diveStretch.pelvisY);

      // Pickup bends low to scoop then rises smoothly for both left and right hands
      const pickupLow = computeBowlerFieldingPose('pickup', { progress: 0.25, throwHand: 'left' });
      const pickupRise = computeBowlerFieldingPose('pickup', { progress: 0.95, throwHand: 'right' });
      expect(pickupLow.pelvisY).toBeLessThan(0.68);
      expect(pickupLow.spineRot[0]).toBeGreaterThan(0.65);
      expect(pickupRise.pelvisY).toBeGreaterThan(0.78);

      // Caught-and-bowled adapts across low shoelace grab, high leaping grab, and chest secure
      const cbLow = computeBowlerFieldingPose('c_and_b', { progress: 0.35, diveDir: -1, ballHeight: 0.35 });
      const cbHigh = computeBowlerFieldingPose('c_and_b', { progress: 0.35, diveDir: 1, ballHeight: 1.8 });
      const cbSecure = computeBowlerFieldingPose('c_and_b', { progress: 0.95, diveDir: 0, ballHeight: 1.0 });
      expect(cbHigh.pelvisY).toBeGreaterThan(cbLow.pelvisY + 0.25);
      expect(cbHigh.leftShoulder[0]).toBeLessThan(cbLow.leftShoulder[0] - 0.6);
      expect(cbSecure.leftElbow[0]).toBeLessThan(-1.2);

      // Throw return covers overarm & underarm styles across windup -> release for left & right hands
      const overWindup = computeBowlerFieldingPose('throw_return', { progress: 0.1, throwStyle: 'overarm', throwHand: 'left' });
      const overFollow = computeBowlerFieldingPose('throw_return', { progress: 0.85, throwStyle: 'overarm', throwHand: 'left' });
      const underWindup = computeBowlerFieldingPose('throw_return', { progress: 0.1, throwStyle: 'underarm', throwHand: 'right' });
      const underFollow = computeBowlerFieldingPose('throw_return', { progress: 0.85, throwStyle: 'underarm', throwHand: 'right' });
      expect(overWindup.leftShoulder[0]).toBeLessThan(-1.4);
      expect(overFollow.leftShoulder[0]).toBeGreaterThan(0.2);
      expect(underWindup.rightShoulder[0]).toBeGreaterThan(0.4);
      expect(underFollow.rightShoulder[0]).toBeLessThan(-0.7);

      // Zero-GC reusable pose buffer mutates strictly in place
      const buf = createReusableHumanPose();
      const outRef = computeBowlerFieldingPose('backup_stumps', { elapsedTime: 1.4, out: buf });
      expect(outRef).toBe(buf);
      expect(buf.action).toBe('backup_stumps');
    });
  });
});
