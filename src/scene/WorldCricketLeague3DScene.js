import * as THREE from 'three';
import { isWebGLAvailable } from './ColorStudioScene.js';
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
  createPhysicalSkyShaderMaterial,
  disposeHdriSkyScene,
  normalizeBroadcastLedMode,
  resolveColorGradeParams,
  updateBatBlurRibbonGeometry,
  updateBroadcastLedUniforms,
  updatePhysicalSkyUniforms,
} from './worldCricketGraphics.js';
import {
  JUMBOTRON_LED_MODES,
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
  normalizeJumbotronLedMode,
} from './worldCricketTextures.js';
import {
  createCricketerJerseyTexture,
  createHumanFacePbrMaps,
  createHumanFaceTexture,
  disposeHumanTextureCache,
  getTeamPlayerAppearance,
} from './worldCricketHumanTextures.js';
import {
  BOWLER_FIELDING_ACTIONS,
  BOWLER_RUNNING_CELEBRATION_STYLES,
  PRO_BATTING_STANCE_MODES,
  computeBatsmanWalkInPose,
  computeBatsmanWalkOffPose,
  computeBowler8PhasePose,
  computeBowlerCelebrationArc,
  computeBowlerFieldingPose,
  computeBowlerRunningCelebrationPose,
  computeProBattingStancePose,
  computeSlipFielder5PhasePose,
  computeTeamFielderCelebrationPose,
  computeWicketkeeper5PhasePose,
  createBattingGloveGeometry,
  createProCricketShoeGeometry,
  createReusableBatterPose,
  createReusableHumanPose,
  createSculptedBattingHelmetGeometry,
  createSculptedBattingPadGeometry,
  createSculptedHairGeometry,
  createSculptedHeadGeometry,
  createSculptedHumanCalfGeometry,
  createSculptedHumanForearmGeometry,
  createSculptedHumanHandGeometry,
  createSculptedHumanThighGeometry,
  createSculptedHumanUpperArmGeometry,
  createSculptedKeeperGauntletGeometry,
  createSculptedNeckGeometry,
  createSculptedPelvisGeometry,
  createSculptedSportSunglassesGeometry,
  createSculptedWillowBatGeometry,
  createSeamlessSkinnedLimbGeometry,
  createSeamlessSkinnedTorsoGeometry,
  createSeatedFanGeometry,
  createUmpireCoatSkirtGeometry,
  createWavingFlagGeometry,
  disposeSkinnedRigGeometries,
  orientSkinnedArmToIK,
  orientWristToForearm,
} from './worldCricketSkinnedRig.js';

export {
  BOWLER_FIELDING_ACTIONS,
  BOWLER_RUNNING_CELEBRATION_STYLES,
  COLOR_GRADE_PRESETS,
  JUMBOTRON_LED_MODES,
  LED_EVENT_MODES,
  LED_EVENT_RIBBON_KINDS,
  PRO_BATTING_STANCE_MODES,
  SSS_PRESETS,
  computeBatsmanWalkInPose,
  computeBatsmanWalkOffPose,
  computeBowlerCelebrationArc,
  computeBowlerFieldingPose,
  computeBowlerRunningCelebrationPose,
  computeProBattingStancePose,
  computeTeamFielderCelebrationPose,
  createLedEventBannerSet,
  createLedEventRibbonTexture,
  normalizeBroadcastLedMode,
  normalizeJumbotronLedMode,
  resolveColorGradeParams,
};

function hexNumberToCss(hexNum, fallback = '#1b5fd1') {
  if (!Number.isFinite(Number(hexNum))) return fallback;
  return `#${Math.max(0, Math.min(0xffffff, Math.round(Number(hexNum)))).toString(16).padStart(6, '0')}`;
}

export { isWebGLAvailable };

export const PITCH_STUMP_Z = 10.06;
export const POPPING_CREASE_Z = 8.84;
export const STUMP_HEIGHT_VISUAL = 0.73;
export const STUMP_HALF_WIDTH_VISUAL = 0.1143;
export const BALL_RADIUS_VISUAL = 0.068; // Scaled for crisp readability across clay pitch & sightscreens
export const CONTACT_HITSTOP_SEC = 0.018;
export const IMPACT_SWING_SNAP_PROGRESS = 0.36;
export const BASE_BATTER_X = -0.46;
export const BATTER_CREASE_MIN_X = -0.55;
export const BATTER_CREASE_MAX_X = 0.55;

export function computeAdaptiveHitstopSec(frameDtSec = 1 / 60, isHeavyImpact = false) {
  const safeDt = Number.isFinite(Number(frameDtSec)) && Number(frameDtSec) > 0
    ? Number(frameDtSec)
    : 1 / 60;
  const base = safeDt * 0.9 + (isHeavyImpact ? 0.004 : 0);
  return Math.min(0.024, Math.max(0.008, Math.round(base * 1000) / 1000));
}

const DEFAULT_FIELDER_SPOTS = Object.freeze([
  { id: 'f1', x: 7.5, z: 16.5 },
  { id: 'f2', x: 24.5, z: 5.5 },
  { id: 'f3', x: 23.0, z: -11.5 },
  { id: 'f4', x: 12.5, z: -24.5 },
  { id: 'f5', x: -12.5, z: -24.5 },
  { id: 'f6', x: -23.5, z: -10.5 },
  { id: 'f7', x: -24.5, z: 6.5 },
  { id: 'f8', x: 45.0, z: -34.0 },
  { id: 'f9', x: -45.0, z: -32.0 },
]);

export function computeShadowMapSize(viewportWidth = 1024) {
  return Number(viewportWidth) < 768 ? 512 : 1024;
}

export function computeAdaptivePixelRatio(
  dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth || 1024 : 1024,
  isCoarsePointer = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? Boolean(window.matchMedia('(pointer: coarse)').matches)
    : false
) {
  const safeDpr = Number.isFinite(Number(dpr)) && Number(dpr) > 0 ? Number(dpr) : 1;
  const safeWidth = Number.isFinite(Number(viewportWidth)) && Number(viewportWidth) > 0 ? Number(viewportWidth) : 1024;
  const isCoarseOrMobile = Boolean(isCoarsePointer) || safeWidth < 768;
  return Math.min(safeDpr, isCoarseOrMobile ? 1.5 : 2.0);
}

const VALID_CROWD_MOODS = new Set(['celebrate', 'cheer', 'sad', 'tense', 'calm']);

export function resolveCrowdMood(state) {
  const explicit =
    typeof state?.drama?.crowdMood === 'string' ? state.drama.crowdMood.trim().toLowerCase() : '';
  if (VALID_CROWD_MOODS.has(explicit)) {
    return explicit;
  }
  const phase = state?.phase || 'ready';
  const lastShot = state?.lastShot || null;
  const drama = state?.drama || null;
  const isUserBowling = Boolean(state?.isUserBowling);

  if (phase === 'victory' || state?.matchOutcome === 'won') return 'celebrate';
  if (state?.matchOutcome === 'lost') return 'sad';

  const isWicket =
    phase === 'bowled' ||
    phase === 'lbw' ||
    phase === 'caught' ||
    (phase === 'ball_result' && Boolean(lastShot?.isWicket));
  if (isWicket) {
    return isUserBowling ? 'celebrate' : 'sad';
  }
  if (Boolean(drama?.milestoneActive) || Boolean(drama?.onFire)) return 'celebrate';
  if (phase === 'ball_result' && (lastShot?.isSix || lastShot?.runs === 6)) return 'celebrate';
  if (
    phase === 'ball_result' &&
    (lastShot?.isBoundary4 || lastShot?.runs === 4 || (Number(lastShot?.runs) || 0) >= 2)
  ) {
    return 'cheer';
  }
  if (drama?.closeChase || drama?.hatTrickBall) return 'tense';
  return 'calm';
}

const _SCRATCH_COLOR = new THREE.Color();
const _SCRATCH_SWEET_OFFSET = new THREE.Vector3();
const _SCRATCH_SWEET_EULER = new THREE.Euler();

export function getBounceMarkerHex(length = 'good') {
  switch (length) {
    case 'yorker':
      return 0xd4a024;
    case 'full':
      return 0x2e8b57;
    case 'short':
      return 0xc85a32;
    case 'good':
    default:
      return 0xc98a2e;
  }
}

export function resolveVisibleSceneBatter(simState, fallbackDismissedBatter = null) {
  if (!simState || typeof simState !== 'object') return null;
  const seq = simState.wicketSequence || null;
  const replay = simState.wicketReplay || null;

  if (seq) {
    if (seq.showDismissedBatter === true) {
      return (
        seq.dismissedBatter ||
        replay?.dismissedBatter ||
        seq.visibleBatter ||
        fallbackDismissedBatter ||
        simState.activeBatter ||
        null
      );
    }
    if (seq.showDismissedBatter === false) {
      return (
        seq.incomingBatter ||
        simState.batterWalkIn?.incomingBatter ||
        simState.batterWalkIn?.batter ||
        seq.visibleBatter ||
        simState.activeBatter ||
        null
      );
    }
    if (seq.visibleBatter) {
      return seq.visibleBatter;
    }
  }

  if (
    replay &&
    replay.active !== false &&
    Array.isArray(replay.frames) &&
    replay.frames.length > 0 &&
    replay.showDismissedBatter !== false &&
    (replay.dismissedBatter || fallbackDismissedBatter)
  ) {
    return replay.dismissedBatter || fallbackDismissedBatter;
  }

  if (simState.batterWalkIn?.active) {
    return (
      simState.batterWalkIn.incomingBatter ||
      simState.batterWalkIn.batter ||
      simState.activeBatter ||
      null
    );
  }

  return simState.activeBatter || null;
}

export function resolveBatterHandednessSign(state) {
  if (typeof state === 'string') {
    return state.trim().toUpperCase() === 'LHB' ? -1 : 1;
  }
  const hasWicketOrWalkInLock = Boolean(
    state &&
      typeof state === 'object' &&
      (state.wicketSequence || state.wicketReplay?.dismissedBatter || state.batterWalkIn?.active)
  );
  if (hasWicketOrWalkInLock) {
    const visibleBatter = resolveVisibleSceneBatter(state);
    const lockedRaw =
      visibleBatter?.handedness ??
      (state.batterWalkIn?.active ? state.batterWalkIn.handedness : null);
    if (lockedRaw) {
      return String(lockedRaw).trim().toUpperCase() === 'LHB' ? -1 : 1;
    }
  }
  const raw =
    state?.activeBatterHandedness ?? state?.activeBatter?.handedness ?? state?.handedness;
  return String(raw || '').trim().toUpperCase() === 'LHB' ? -1 : 1;
}

export function getBowlingReticleHex(aimZ = 5.2) {
  const z = Number.isFinite(Number(aimZ)) ? Number(aimZ) : 5.2;
  if (z >= 6.2) return 0x10b981; // Green = yorker / full
  if (z >= 3.4) return 0x38bdf8; // Sky = good length
  return 0xf97316; // Orange = short / bouncer
}

export function normalizeTeamColors(team, fallbackPrimary = 0x1d4ed8, fallbackAccent = 0xf59e0b) {
  const parseColor = (val, fallback) => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim().length > 0) {
      const cleaned = val.trim().replace(/^#/, '');
      const parsed = Number.parseInt(cleaned, 16);
      if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
  };
  return {
    primary: parseColor(team?.primaryHex ?? team?.primary, fallbackPrimary),
    accent: parseColor(team?.accentHex ?? team?.accent, fallbackAccent),
  };
}

export function getCricketThemePalette(isDark = false) {
  if (isDark) {
    return {
      isDark: true,
      background: 0x050a18,
      fogColor: 0x070e1f,
      fogDensity: 0.00085,
      exposure: 1.0,
      envIntensity: 0.5,
      keyLightColor: 0xedf4ff,
      keyLightIntensity: 2.65,
      keyLightPos: [20, 31, 11],
      rimLightColor: 0xdbeafe,
      rimLightIntensity: 0.85,
      rimLightPos: [-24, 28, -22],
      hemiSky: 0x1d345c,
      hemiGround: 0x0b1c12,
      hemiIntensity: 0.24,
      ballColor: 0xf3f1ea,
      ballEmissive: 0x14181e,
      ballEmissiveIntensity: 0.05,
      ballClearcoat: 0.72,
      ballClearcoatRoughness: 0.2,
      sightscreenHex: 0x38465a,
      sightscreenEmissive: 0x1e2c3f,
      sightscreenEmissiveIntensity: 0.65,
      roofHex: 0x1e2838,
      pylonMetalHex: 0x2a3545,
      lampEmissive: 0xf2f8ff,
      lampEmissiveIntensity: 2.6,
      showFloodlightCones: true,
      bailIdleColor: 0xffd7a0,
      bailIdleEmissive: 0xff6a1a,
      bailIdleEmissiveIntensity: 1.5,
      stumpLedEmissive: 0xff4d1a,
      stumpLedIntensity: 0.55,
      stumpBaseColor: 0xe7d6b8,
      pitchTint: 0xe4d9c4,
      pitchRoughness: 0.84,
      jumboEmissiveIntensity: 1.12,
      fasciaEmissiveIntensity: 0.68,
    };
  }
  return {
    isDark: false,
    background: 0x5d9ee0,
    fogColor: 0xd9cfb9,
    fogDensity: 0.00042,
    exposure: 0.96,
    envIntensity: 0.54,
    keyLightColor: 0xffdca8,
    keyLightIntensity: 2.85,
    keyLightPos: [38, 18.5, 13],
    rimLightColor: 0xfff0d4,
    rimLightIntensity: 0.5,
    rimLightPos: [-22, 14, -24],
    hemiSky: 0x7cb4eb,
    hemiGround: 0x24401c,
    hemiIntensity: 0.34,
    ballColor: 0x8b1419,
    ballEmissive: 0x0a0102,
    ballEmissiveIntensity: 0.02,
    ballClearcoat: 0.72,
    ballClearcoatRoughness: 0.2,
    sightscreenHex: 0xf4f2ea,
    sightscreenEmissive: 0x000000,
    sightscreenEmissiveIntensity: 0,
    roofHex: 0xdce2e8,
    pylonMetalHex: 0x566270,
    lampEmissive: 0x8c96a4,
    lampEmissiveIntensity: 0.08,
    showFloodlightCones: false,
    bailIdleColor: 0xf6ebd2,
    bailIdleEmissive: 0x000000,
    bailIdleEmissiveIntensity: 0,
    stumpLedEmissive: 0x000000,
    stumpLedIntensity: 0,
    stumpBaseColor: 0xf2e4ca,
    pitchTint: 0xe8dcc2,
    pitchRoughness: 0.9,
    jumboEmissiveIntensity: 0.86,
    fasciaEmissiveIntensity: 0.42,
  };
}

export const TEST_WHITES_HEX = 0xf5f3ec;
export const TEST_WHITES_CSS = '#F5F3EC';
export const TEST_RED_BALL_HEX = 0x7e1116;

export const PITCH_VISUAL_PRESETS = Object.freeze({
  flat: Object.freeze({
    id: 'flat',
    lightColor: 0xf0e4ca,
    darkColor: 0xebe0ca,
    lightRoughness: 0.86,
    darkRoughness: 0.78,
  }),
  green: Object.freeze({
    id: 'green',
    lightColor: 0xc2d4a6,
    darkColor: 0xbad0a2,
    lightRoughness: 0.88,
    darkRoughness: 0.8,
  }),
  dusty: Object.freeze({
    id: 'dusty',
    lightColor: 0xdcc296,
    darkColor: 0xd8c09a,
    lightRoughness: 0.94,
    darkRoughness: 0.86,
  }),
  bouncy: Object.freeze({
    id: 'bouncy',
    lightColor: 0xd8b694,
    darkColor: 0xd4b698,
    lightRoughness: 0.86,
    darkRoughness: 0.78,
  }),
  balanced: Object.freeze({
    id: 'balanced',
    lightColor: 0xe8dcc2,
    darkColor: 0xe4d9c4,
    lightRoughness: 0.9,
    darkRoughness: 0.82,
  }),
});

export function getPitchSurfaceVisuals(pitchId = 'balanced', isDark = false, pitchConfig = null) {
  const key = String(pitchId || pitchConfig?.id || 'balanced').trim().toLowerCase();
  const preset = PITCH_VISUAL_PRESETS[key] || PITCH_VISUAL_PRESETS.balanced;
  return {
    id: preset.id,
    colorHex: isDark ? preset.darkColor : preset.lightColor,
    roughness: isDark ? preset.darkRoughness : preset.lightRoughness,
  };
}

export function resolveTeamKitPalette(teamColors, isTestWhites = false, trouserShade = 0.6) {
  const primary = Number.isFinite(Number(teamColors?.primary)) ? Number(teamColors.primary) : 0x1b5fd1;
  const accent = Number.isFinite(Number(teamColors?.accent)) ? Number(teamColors.accent) : 0xf58220;
  if (isTestWhites) {
    return {
      isTestWhites: true,
      jerseyPrimary: TEST_WHITES_HEX,
      jerseyAccent: primary,
      trouserColor: TEST_WHITES_HEX,
      helmetColor: primary,
      padAccent: primary,
      batCollarColor: accent,
      jerseyPrimaryCss: TEST_WHITES_CSS,
      jerseyAccentCss: hexNumberToCss(primary, '#1b5fd1'),
    };
  }
  return {
    isTestWhites: false,
    jerseyPrimary: primary,
    jerseyAccent: accent,
    trouserColor: _SCRATCH_COLOR.setHex(primary).multiplyScalar(trouserShade).getHex(),
    helmetColor: primary,
    padAccent: accent,
    batCollarColor: accent,
    jerseyPrimaryCss: hexNumberToCss(primary, '#1b5fd1'),
    jerseyAccentCss: hexNumberToCss(accent, '#f58220'),
  };
}

export function resolveStrikerAppearance(activeBatter, fallbackAppearance = null) {
  const base = fallbackAppearance || getTeamPlayerAppearance('ind', 'batter', 0);
  const src = activeBatter?.appearance || null;
  const skinHex = src?.skinHex || activeBatter?.skinHex || base.skinHex;
  const hairHex = src?.hairHex || activeBatter?.hairHex || base.hairHex;
  const beardStyle = src?.beardStyle || activeBatter?.beardStyle || base.beardStyle;
  const hairStyle = src?.hairStyle || activeBatter?.hairStyle || base.hairStyle;
  const eyeColor = src?.eyeColor || activeBatter?.eyeColor || base.eyeColor;
  const rawJersey = activeBatter?.jerseyNumber;
  const hasExplicitJersey = rawJersey !== undefined && rawJersey !== null && rawJersey !== '' && Number.isFinite(Number(rawJersey));
  const jerseyNumber = hasExplicitJersey ? Math.max(0, Math.floor(Number(rawJersey))) : null;
  return {
    skinHex,
    hairHex,
    beardStyle,
    hairStyle,
    eyeColor,
    jerseyNumber: jerseyNumber ?? base.jerseyNumber ?? 10,
    jerseyNumberStr: jerseyNumber !== null ? String(jerseyNumber) : '10',
  };
}

export function normalizeCameraMode(mode = 'behind') {
  return mode === 'front' || mode === 'tv_front' ? 'front' : 'behind';
}

export function computeCricketCameraFraming(aspect = 1, cameraMode = 'behind') {
  const safeAspect = Math.max(0.38, Math.min(2.6, Number(aspect) || 1));
  const mode = normalizeCameraMode(cameraMode);

  if (mode === 'behind') {
    if (safeAspect < 1.0) {
      const t = Math.min(1, Math.max(0, (1.0 - safeAspect) / 0.56));
      const fov = Math.round((41.5 + t * 4.5) * 10) / 10;
      return {
        mode: 'behind',
        fov,
        position: [0.16, Number((5.85 + t * 0.45).toFixed(2)), Number((29.8 + t * 1.4).toFixed(2))],
        lookAt: [0, 0.82, -1.0],
      };
    }
    return {
      mode: 'behind',
      fov: 35,
      position: [0.22, 5.85, 29.8],
      lookAt: [0, 0.82, -1.0],
    };
  }

  // Front camera from behind the umpire & bowler runup: elevated International TV broadcast angle
  // looking cleanly over the umpire's shoulder down the full 22-yard pitch!
  if (safeAspect < 1.0) {
    const t = Math.min(1, Math.max(0, (1.0 - safeAspect) / 0.56));
    const fov = Math.round((26.5 + t * 3.0) * 10) / 10;
    return {
      mode: 'front',
      fov,
      position: [
        Number((0.76 - t * 0.06).toFixed(2)),
        Number((4.35 + t * 0.13).toFixed(2)),
        -21.8,
      ],
      lookAt: [-0.06, 1.25, 5.8],
    };
  }
  return {
    mode: 'front',
    fov: 24.0,
    position: [0.82, 4.3, -21.8],
    lookAt: [-0.08, 1.3, 6.0],
  };
}

export const CAMERA_DIRECTOR_MODES = Object.freeze([
  'main',
  'bowler_delivery',
  'batting_action',
  'ball_tracking',
  'boundary',
  'wicket',
  'catching',
  'replay',
]);

/**
 * Pure event-driven Camera Director resolver mapping live match state to one of
 * the 8 broadcast camera modes without disorienting rapid cuts.
 */
export function resolveCameraDirectorMode({
  phase = 'ready',
  wicketReplayActive = false,
  highlightReplayActive = false,
  drsVisible = false,
  fieldingPhase = 'none',
  ballInPlayTime = 0,
  isBigHit = false,
  isBoundaryResult = false,
} = {}) {
  if (wicketReplayActive || highlightReplayActive) {
    return 'replay';
  }
  if (phase === 'bowled' || phase === 'lbw') {
    return 'wicket';
  }
  if (
    phase === 'caught' ||
    (phase === 'ball_in_play' &&
      (fieldingPhase === 'catching' || fieldingPhase === 'pickup' || fieldingPhase === 'throw_windup'))
  ) {
    return 'catching';
  }
  if (phase === 'ball_in_play' && isBigHit && ballInPlayTime <= 0.36) {
    return 'batting_action';
  }
  if (phase === 'ball_result' && isBoundaryResult) {
    return 'boundary';
  }
  if (phase === 'ball_in_play' || phase === 'ball_result' || (phase === 'drs_review' && drsVisible)) {
    return 'ball_tracking';
  }
  if (phase === 'runup' || phase === 'bowling_aim' || phase === 'bowling_meter') {
    return 'bowler_delivery';
  }
  return 'main';
}

const VALID_SHOT_STYLES = new Set([
  'drive',
  'pull',
  'cut',
  'loft',
  'helicopter',
  'flick',
  'defend',
  'leave',
  'sweep',
  'unorthodox',
]);

export function resolveBatterShotStyle(state) {
  const explicit = state?.bat?.shotStyle || state?.activeShotContext?.shotStyle;
  if (typeof explicit === 'string' && VALID_SHOT_STYLES.has(explicit)) {
    return explicit;
  }
  const shotName = String(state?.activeShotContext?.shotName || state?.lastShot?.shotName || '').toLowerCase();
  if (shotName.includes('helicopter')) return 'helicopter';
  if (shotName === 'leave' || shotName.includes('left alone')) return 'leave';
  if (shotName.includes('switch') || shotName.includes('dilscoop')) return 'unorthodox';
  if (shotName.includes('sweep')) return 'sweep';
  if (shotName.includes('pull') || shotName.includes('hook')) return 'pull';
  if (shotName.includes('cut')) return 'cut';
  if (shotName.includes('flick') || shotName.includes('glance')) return 'flick';
  if (shotName.includes('defen') || shotName.includes('push')) return 'defend';
  if (shotName.includes('slog') || shotName.includes('loft')) return 'loft';

  const intent = state?.bat?.shotIntent ?? state?.shotIntent;
  if (intent === 'defend') return 'defend';
  if (intent === 'unorthodox') return 'unorthodox';
  const loft = Boolean(state?.bat?.swingLoft ?? state?.bat?.loft ?? state?.shotLoft);
  const dir = Number(state?.bat?.swingDirectionDeg ?? state?.aimDirectionDeg) || 0;
  const length = state?.delivery?.pitchSpot?.length || 'good';
  if (loft && length === 'yorker') return 'helicopter';
  if (loft) return 'loft';
  if (length === 'short' && dir < -18) return 'pull';
  if (length === 'short' && dir > 24) return 'cut';
  if (dir < -24) return 'flick';
  return 'drive';
}

export function computeTimingRingState(delivery) {
  if (!delivery) {
    return { flightProgress: 0, outerScale: 3.1, inSweetSpot: false };
  }
  let fp;
  if (Number.isFinite(Number(delivery.flightProgress))) {
    fp = Number(delivery.flightProgress);
  } else {
    const opt = Math.max(0.1, Number(delivery.optimalContactTimeSec) || 1);
    fp = (Number(delivery.flightElapsedSec) || 0) / opt;
  }
  const clampedFp = Math.max(0, Math.min(1, fp));
  const outerScale = THREE.MathUtils.lerp(3.1, 1.0, clampedFp);
  const inSweetSpot = Boolean(delivery.inSweetSpotWindow) || (fp >= 0.85 && fp <= 1.08);
  return { flightProgress: clampedFp, outerScale, inSweetSpot };
}

export function computePitchTurnIndicatorState(delivery) {
  if (!delivery || !delivery.showTrajectoryHint) {
    return { visible: false, turnDir: 0, turnMagnitudeM: 0, scaleX: 1 };
  }
  const spot = delivery.pitchSpot || null;
  const rawMag = Number(spot?.turnMagnitudeM) || 0;
  const absMag = Math.abs(rawMag);
  const rawDir = Number(spot?.turnDir) || 0;
  const turnDir = rawDir > 0 ? 1 : rawDir < 0 ? -1 : 0;
  if (absMag < 0.06 || turnDir === 0) {
    return { visible: false, turnDir: 0, turnMagnitudeM: absMag, scaleX: 1 };
  }
  const stretch = 0.82 + Math.min(0.65, absMag * 1.9);
  return {
    visible: true,
    turnDir,
    turnMagnitudeM: absMag,
    scaleX: turnDir * stretch,
  };
}

export const BOWLER_CELEBRATION_STYLES = BOWLER_RUNNING_CELEBRATION_STYLES;

const BOWLER_CELEBRATION_SET = new Set(BOWLER_CELEBRATION_STYLES);

export function isWicketReplayActive(wicketReplay) {
  return Boolean(
    wicketReplay &&
    wicketReplay.active !== false &&
    Array.isArray(wicketReplay.frames) &&
    wicketReplay.frames.length > 0
  );
}

const WICKET_SEQUENCE_STAGE_SET = new Set([
  'live_celebration',
  'replay_wipe_in',
  'delivery_replay',
  'live_wipe_out',
  'batter_walk_in',
]);

export function resolveWicketReplayStage(wicketReplay, fallbackProgress = 0, wicketSequence = null) {
  const seqStage =
    typeof wicketSequence?.stage === 'string' ? wicketSequence.stage.trim().toLowerCase() : '';
  if (WICKET_SEQUENCE_STAGE_SET.has(seqStage)) {
    if (!isWicketReplayActive(wicketReplay) && seqStage !== 'batter_walk_in') {
      return wicketSequence?.active === false ? null : seqStage;
    }
    return seqStage;
  }
  if (!isWicketReplayActive(wicketReplay)) {
    return null;
  }
  const explicit = typeof wicketReplay.stage === 'string' ? wicketReplay.stage.trim().toLowerCase() : '';
  if (WICKET_SEQUENCE_STAGE_SET.has(explicit)) {
    return explicit;
  }
  if (explicit === 'bowler_celebration' || explicit === 'celebration') {
    return 'bowler_celebration';
  }
  if (explicit === 'impact_replay' || explicit === 'impact' || explicit === 'replay') {
    return 'impact_replay';
  }
  const progress = Number.isFinite(Number(wicketReplay.replayProgress))
    ? Number(wicketReplay.replayProgress)
    : Number.isFinite(Number(wicketReplay.progress))
      ? Number(wicketReplay.progress)
      : Number.isFinite(Number(wicketReplay.elapsedSec)) && Number(wicketReplay.durationSec) > 0
        ? Number(wicketReplay.elapsedSec) / Number(wicketReplay.durationSec)
        : Number(fallbackProgress) || 0;
  return progress >= 0.62 ? 'bowler_celebration' : 'impact_replay';
}

export function isWicketDeliveryReplayPlayback(wicketReplay, wicketSequence = null, resolvedStage = null) {
  if (!isWicketReplayActive(wicketReplay)) {
    return false;
  }
  const stage = resolvedStage || resolveWicketReplayStage(wicketReplay, 0, wicketSequence);
  if (stage === 'live_celebration' || stage === 'bowler_celebration' || stage === 'batter_walk_in') {
    return false;
  }
  if (stage === 'replay_wipe_in') {
    const wipeProg = Number(wicketSequence?.wipeProgress ?? wicketReplay?.wipeProgress ?? 0) || 0;
    return wipeProg >= 0.45;
  }
  if (stage === 'live_wipe_out') {
    const wipeProg = Number(wicketSequence?.wipeProgress ?? wicketReplay?.wipeProgress ?? 1);
    return Number.isFinite(wipeProg) ? wipeProg < 0.5 : false;
  }
  return stage === 'delivery_replay' || stage === 'impact_replay';
}

export function resolveBowlerCelebrationStyle(state) {
  const candidates = [
    state?.bowlerCelebration,
    state?.bowler?.celebrationStyle,
    state?.teamCelebration?.leaderStyle,
    state?.wicketSequence?.bowlerCelebration,
    state?.wicketReplay?.bowlerCelebration,
    state?.lastShot?.bowlerCelebration,
    state?.drama?.bowlerCelebration,
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string') {
      const normalized = raw.trim().toLowerCase();
      if (BOWLER_CELEBRATION_SET.has(normalized)) {
        return normalized;
      }
    }
  }
  return null;
}

/**
 * Pure resolver returning the active stadium perimeter & fascia LED event banner mode:
 * `'four' | 'six' | 'out' | null` (null = default `games.rajchandra.me` LED ribbon).
 */
export function resolveActiveLedBoardEvent(state, stadiumFlash = null) {
  const phase = state?.phase || 'ready';
  const seq = state?.wicketSequence || null;
  const seqStage = typeof seq?.stage === 'string' ? seq.stage.trim().toLowerCase() : '';
  const walkInActive = seqStage === 'batter_walk_in' || Boolean(state?.batterWalkIn?.active);
  if (walkInActive) {
    return null;
  }

  const bl = state?.broadcastLed || null;
  if (bl && bl.active) {
    const blEvent = String(bl.event || '').trim().toLowerCase();
    if (blEvent === 'out') return 'out';
    if (blEvent === 'six') return 'six';
    if (blEvent === 'four') return 'four';
  }

  const replayActive = isWicketReplayActive(state?.wicketReplay);
  const seqActive = Boolean(
    seq &&
      seq.active !== false &&
      (seqStage === 'live_celebration' ||
        seqStage === 'replay_wipe_in' ||
        seqStage === 'delivery_replay' ||
        seqStage === 'live_wipe_out')
  );

  if (
    phase === 'bowled' ||
    phase === 'lbw' ||
    phase === 'caught' ||
    seqActive ||
    replayActive ||
    (phase === 'ball_result' && Boolean(state?.lastShot?.isWicket))
  ) {
    return 'out';
  }

  const isLivePreContactPhase =
    phase === 'ready' ||
    phase === 'runup' ||
    phase === 'flight' ||
    phase === 'bowling_aim' ||
    phase === 'bowling_meter';
  if (isLivePreContactPhase) {
    return null;
  }

  const lastShot = state?.lastShot || null;
  if (phase === 'ball_result') {
    if (Boolean(lastShot?.isSix) || Number(lastShot?.runs) === 6) {
      return 'six';
    }
    if (!lastShot?.isSix && (Boolean(lastShot?.isBoundary4) || Number(lastShot?.runs) === 4)) {
      return 'four';
    }
  }

  if (stadiumFlash?.active) {
    if (stadiumFlash.type === 'wicket') return 'out';
    if (stadiumFlash.type === 'six') return 'six';
    if (stadiumFlash.type === 'four') return 'four';
  }
  return null;
}

/**
 * Pure Broadcast Big-Screen LED Camera Zoom-In / Hold / Zoom-Out state resolver.
 * Maps `simState.broadcastLed` phases into a smooth normalized zoom factor `zoomT` (0..1)
 * so the broadcast director zooms cleanly into the giant stadium Jumbotron for
 * DECISION PENDING -> OUT / NOT OUT and giant FOUR / SIX displays, then zooms smoothly back out.
 */
export function resolveBigLedCameraState(broadcastLed, { isSkipped = false } = {}) {
  if (!broadcastLed || !broadcastLed.active || isSkipped) {
    return { active: false, phase: null, event: null, zoomT: 0 };
  }
  const phase = String(broadcastLed.phase || '').trim().toLowerCase();
  const event = String(broadcastLed.event || '').trim().toLowerCase() || null;
  const prog = Math.max(0, Math.min(1, Number(broadcastLed.progress) || 0));

  if (phase === 'big_led_zoom_in') {
    return { active: true, phase, event, zoomT: smoothstep01(0, 1, prog) };
  }
  if (phase === 'big_led_pending' || phase === 'big_led_verdict') {
    return { active: true, phase, event, zoomT: 1 };
  }
  if (phase === 'big_led_zoom_out') {
    return { active: true, phase, event, zoomT: 1 - smoothstep01(0, 1, prog) };
  }
  return { active: false, phase: phase || null, event, zoomT: 0 };
}

function createReplaySampleContainer() {
  return {
    progress: 0,
    x: 0,
    y: BALL_RADIUS_VISUAL,
    z: PITCH_STUMP_Z,
    dismissalType: '',
    impacted: false,
    framePhase: 'flight',
    ball: {
      x: 0,
      y: BALL_RADIUS_VISUAL,
      z: PITCH_STUMP_Z,
      visible: true,
      inHand: false,
      hasBounced: false,
    },
    hasBowler: false,
    bowler: {
      x: 0.34,
      y: 0,
      z: -16.2,
      runupProgress: 0,
      stridePhase: 0,
      armAngleRad: null,
      motionPhase: 'runup',
      fieldingAction: null,
      actionProgress: 0,
      diveDir: 0,
      facingRad: 0,
      speedMps: 5.2,
      style: 'fast',
    },
    hasBatter: false,
    batter: {
      creaseOffsetX: 0,
      handedness: null,
      footworkStrideM: 0,
      weightTransfer: 0,
      swingProgress: 0,
      backliftFactor: 0,
      shotStyle: 'drive',
      exactShotId: null,
      swingDirectionDeg: 0,
      swingLoft: false,
      isFrontFoot: null,
      isSwinging: false,
      isLeaving: false,
      reflexPose: 'guard',
      contactType: null,
    },
    hasKeeper: false,
    keeper: {
      x: 0,
      z: 13.1,
      gloveY: 0.72,
      action: 'crouch',
      actionProgress: 0,
      facingRad: Math.PI,
    },
    hasCatcher: false,
    catcher: {
      id: null,
      role: null,
      x: 0,
      z: 0,
      facingRad: 0,
      action: 'catch',
      actionProgress: 0,
      isDivingCatch: false,
    },
    hasStumps: false,
    stumps: {
      hit: false,
      zingLit: false,
      stumps: [
        { x: -STUMP_HALF_WIDTH_VISUAL, y: STUMP_HEIGHT_VISUAL * 0.5, z: PITCH_STUMP_Z, rx: 0, rz: 0, hit: false },
        { x: 0, y: STUMP_HEIGHT_VISUAL * 0.5, z: PITCH_STUMP_Z, rx: 0, rz: 0, hit: false },
        { x: STUMP_HALF_WIDTH_VISUAL, y: STUMP_HEIGHT_VISUAL * 0.5, z: PITCH_STUMP_Z, rx: 0, rz: 0, hit: false },
      ],
      bails: [
        { x: -STUMP_HALF_WIDTH_VISUAL * 0.5, y: STUMP_HEIGHT_VISUAL + 0.014, z: PITCH_STUMP_Z },
        { x: STUMP_HALF_WIDTH_VISUAL * 0.5, y: STUMP_HEIGHT_VISUAL + 0.014, z: PITCH_STUMP_Z },
      ],
    },
  };
}

export function sampleWicketReplayFrame(wicketReplay, fallbackProgress = 0, out = null) {
  if (!isWicketReplayActive(wicketReplay)) {
    return null;
  }
  const frames = wicketReplay.frames;
  const hasOverrideProg = Number.isFinite(Number(fallbackProgress)) && out !== null && wicketReplay._useFallbackOverride;
  let progress = hasOverrideProg
    ? Number(fallbackProgress)
    : Number.isFinite(Number(wicketReplay.replayProgress))
      ? Number(wicketReplay.replayProgress)
      : Number.isFinite(Number(wicketReplay.progress))
        ? Number(wicketReplay.progress)
        : Number.isFinite(Number(wicketReplay.elapsedSec)) && Number(wicketReplay.durationSec) > 0
          ? Number(wicketReplay.elapsedSec) / Number(wicketReplay.durationSec)
          : Number(fallbackProgress) || 0;
  progress = Math.max(0, Math.min(1, progress));

  const target = out || createReplaySampleContainer();
  const scaled = frames.length <= 1 ? 0 : progress * (frames.length - 1);
  const idx0 = Math.min(frames.length - 1, Math.floor(scaled));
  const idx1 = Math.min(frames.length - 1, idx0 + 1);
  const t = frames.length <= 1 ? 0 : scaled - idx0;
  const f0 = frames[idx0] || {};
  const f1 = frames[idx1] || f0;
  const fPick = t < 0.5 ? f0 : f1;

  const b0 = f0.ball || f0;
  const b1 = f1.ball || f1;
  const x0 = Number(b0.x ?? b0.bx ?? 0) || 0;
  const y0 = Number(b0.y ?? b0.by ?? BALL_RADIUS_VISUAL) || BALL_RADIUS_VISUAL;
  const z0 = Number(b0.z ?? b0.bz ?? PITCH_STUMP_Z) || 0;
  const x1 = Number(b1.x ?? b1.bx ?? x0) || 0;
  const y1 = Number(b1.y ?? b1.by ?? y0) || BALL_RADIUS_VISUAL;
  const z1 = Number(b1.z ?? b1.bz ?? z0) || 0;

  const bx = THREE.MathUtils.lerp(x0, x1, t);
  const by = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(y0, y1, t));
  const bz = THREE.MathUtils.lerp(z0, z1, t);

  const hasExplicitPhase = typeof f0.phase === 'string' || typeof f1.phase === 'string';
  const framePhase = String(fPick.phase || f0.phase || 'flight').toLowerCase();
  const explicitStumpHit = Boolean(
    (t < 0.25 ? f0.stumps?.hit : (f1.stumps?.hit ?? f0.stumps?.hit))
  );
  const impacted = hasExplicitPhase
    ? Boolean(
        explicitStumpHit ||
          framePhase === 'bowled' ||
          framePhase === 'lbw' ||
          framePhase === 'caught' ||
          framePhase === 'ball_result'
      )
    : progress >= 0.72;

  target.progress = progress;
  target.x = bx;
  target.y = by;
  target.z = bz;
  target.dismissalType = String(wicketReplay.dismissalType || '').toLowerCase();
  target.impacted = impacted;
  target.framePhase = framePhase;

  const bPick = t < 0.5 ? b0 : b1;
  target.ball.x = bx;
  target.ball.y = by;
  target.ball.z = bz;
  target.ball.visible = bPick.visible !== false;
  target.ball.inHand = Boolean(bPick.inHand ?? (framePhase === 'runup'));
  target.ball.hasBounced = Boolean(bPick.hasBounced);

  // Bowler full-delivery run-up -> release -> follow-through interpolation
  const bw0 = f0.bowler || null;
  const bw1 = f1.bowler || bw0;
  if (bw0 || bw1) {
    const a = bw0 || bw1;
    const b = bw1 || bw0;
    const pick = t < 0.5 ? a : b;
    target.hasBowler = true;
    target.bowler.x = THREE.MathUtils.lerp(Number(a.x ?? 0.34), Number(b.x ?? a.x ?? 0.34), t);
    target.bowler.y = THREE.MathUtils.lerp(Number(a.y ?? 0), Number(b.y ?? a.y ?? 0), t);
    target.bowler.z = THREE.MathUtils.lerp(Number(a.z ?? -16.2), Number(b.z ?? a.z ?? -16.2), t);
    target.bowler.runupProgress = THREE.MathUtils.lerp(
      Number(a.runupProgress ?? 0),
      Number(b.runupProgress ?? a.runupProgress ?? 0),
      t
    );
    target.bowler.stridePhase = THREE.MathUtils.lerp(
      Number(a.stridePhase ?? 0),
      Number(b.stridePhase ?? a.stridePhase ?? 0),
      t
    );
    const arm0 = Number(a.armAngleRad);
    const arm1 = Number(b.armAngleRad);
    target.bowler.armAngleRad =
      Number.isFinite(arm0) && Number.isFinite(arm1)
        ? THREE.MathUtils.lerp(arm0, arm1, t)
        : Number.isFinite(arm0)
          ? arm0
          : Number.isFinite(arm1)
            ? arm1
            : null;
    target.bowler.speedMps = THREE.MathUtils.lerp(
      Number(a.speedMps ?? 5.2),
      Number(b.speedMps ?? a.speedMps ?? 5.2),
      t
    );
    target.bowler.motionPhase = String(pick.motionPhase || 'runup');
    target.bowler.fieldingAction = pick.fieldingAction || a.fieldingAction || null;
    target.bowler.actionProgress = THREE.MathUtils.lerp(
      Number(a.actionProgress ?? a.fieldingProgress ?? 0),
      Number(b.actionProgress ?? b.fieldingProgress ?? a.actionProgress ?? a.fieldingProgress ?? 0),
      t
    );
    target.bowler.diveDir = Number(pick.diveDir ?? pick.diveSide ?? a.diveDir ?? a.diveSide ?? 0) || 0;
    const faceA = Number(a.facingRad ?? a.facingAngle);
    const faceB = Number(b.facingRad ?? b.facingAngle);
    target.bowler.facingRad = shortestAngleLerp(
      Number.isFinite(faceA) ? faceA : 0,
      Number.isFinite(faceB) ? faceB : (Number.isFinite(faceA) ? faceA : 0),
      t
    );
    target.bowler.style = String(pick.style || 'fast');
  } else {
    target.hasBowler = false;
  }

  // Dismissed batsman trigger -> stride -> swing / block / leave / beaten interpolation
  const bt0 = f0.batter || null;
  const bt1 = f1.batter || bt0;
  if (bt0 || bt1) {
    const a = bt0 || bt1;
    const b = bt1 || bt0;
    const pick = t < 0.5 ? a : b;
    target.hasBatter = true;
    target.batter.creaseOffsetX = THREE.MathUtils.lerp(
      Number(a.creaseOffsetX ?? a.x ?? 0),
      Number(b.creaseOffsetX ?? b.x ?? a.creaseOffsetX ?? a.x ?? 0),
      t
    );
    target.batter.handedness = pick.handedness || a.handedness || null;
    target.batter.footworkStrideM = THREE.MathUtils.lerp(
      Number(a.footworkStrideM ?? 0),
      Number(b.footworkStrideM ?? a.footworkStrideM ?? 0),
      t
    );
    target.batter.weightTransfer = THREE.MathUtils.lerp(
      Number(a.weightTransfer ?? 0),
      Number(b.weightTransfer ?? a.weightTransfer ?? 0),
      t
    );
    target.batter.swingProgress = THREE.MathUtils.lerp(
      Number(a.swingProgress ?? 0),
      Number(b.swingProgress ?? a.swingProgress ?? 0),
      t
    );
    target.batter.backliftFactor = THREE.MathUtils.lerp(
      Number(a.backliftFactor ?? (framePhase === 'flight' ? 1 : 0)),
      Number(b.backliftFactor ?? a.backliftFactor ?? (framePhase === 'flight' ? 1 : 0)),
      t
    );
    target.batter.swingDirectionDeg = THREE.MathUtils.lerp(
      Number(a.swingDirectionDeg ?? 0),
      Number(b.swingDirectionDeg ?? a.swingDirectionDeg ?? 0),
      t
    );
    target.batter.shotStyle = pick.shotStyle || a.shotStyle || 'drive';
    target.batter.exactShotId = pick.exactShotId || a.exactShotId || null;
    target.batter.swingLoft = Boolean(pick.swingLoft ?? a.swingLoft);
    target.batter.isFrontFoot =
      typeof pick.isFrontFoot === 'boolean'
        ? pick.isFrontFoot
        : typeof a.isFrontFoot === 'boolean'
          ? a.isFrontFoot
          : null;
    target.batter.isSwinging = Boolean(pick.isSwinging || target.batter.swingProgress > 0.02);
    target.batter.isLeaving = Boolean(pick.isLeaving);
    target.batter.reflexPose = String(pick.reflexPose || 'guard');
    target.batter.contactType = pick.contactType || null;
  } else {
    target.hasBatter = false;
  }

  // Wicketkeeper interpolation
  const kp0 = f0.keeper || null;
  const kp1 = f1.keeper || kp0;
  if (kp0 || kp1) {
    const a = kp0 || kp1;
    const b = kp1 || kp0;
    const pick = t < 0.5 ? a : b;
    target.hasKeeper = true;
    target.keeper.x = THREE.MathUtils.lerp(Number(a.x ?? 0), Number(b.x ?? a.x ?? 0), t);
    target.keeper.z = THREE.MathUtils.lerp(Number(a.z ?? 13.1), Number(b.z ?? a.z ?? 13.1), t);
    target.keeper.gloveY = THREE.MathUtils.lerp(
      Number(a.gloveY ?? 0.72),
      Number(b.gloveY ?? a.gloveY ?? 0.72),
      t
    );
    target.keeper.actionProgress = THREE.MathUtils.lerp(
      Number(a.actionProgress ?? 0),
      Number(b.actionProgress ?? a.actionProgress ?? 0),
      t
    );
    target.keeper.facingRad = shortestAngleLerp(
      Number.isFinite(Number(a.facingRad)) ? Number(a.facingRad) : Math.PI,
      Number.isFinite(Number(b.facingRad)) ? Number(b.facingRad) : Math.PI,
      t
    );
    target.keeper.action = String(pick.action || 'crouch');
  } else {
    target.hasKeeper = false;
  }

  // Catching slip / outfielder interpolation
  const ct0 = f0.catcher || null;
  const ct1 = f1.catcher || ct0;
  if (ct0 || ct1) {
    const a = ct0 || ct1;
    const b = ct1 || ct0;
    const pick = t < 0.5 ? a : b;
    target.hasCatcher = true;
    target.catcher.id = pick.id || a.id || b.id || null;
    target.catcher.role = pick.role || a.role || b.role || null;
    target.catcher.x = THREE.MathUtils.lerp(Number(a.x ?? 0), Number(b.x ?? a.x ?? 0), t);
    target.catcher.z = THREE.MathUtils.lerp(Number(a.z ?? 0), Number(b.z ?? a.z ?? 0), t);
    target.catcher.facingRad = shortestAngleLerp(
      Number.isFinite(Number(a.facingRad)) ? Number(a.facingRad) : 0,
      Number.isFinite(Number(b.facingRad)) ? Number(b.facingRad) : 0,
      t
    );
    target.catcher.action = String(pick.action || (pick.isDivingCatch ? 'dive_catch' : 'catch'));
    target.catcher.actionProgress = THREE.MathUtils.lerp(
      Number(a.actionProgress ?? 0),
      Number(b.actionProgress ?? a.actionProgress ?? 0),
      t
    );
    target.catcher.isDivingCatch = Boolean(pick.isDivingCatch ?? a.isDivingCatch);
  } else {
    target.hasCatcher = false;
  }

  // Shattered stumps & Zing bails interpolation
  const st0 = f0.stumps || null;
  const st1 = f1.stumps || st0;
  if (st0 || st1) {
    const a = st0 || st1;
    const b = st1 || st0;
    target.hasStumps = true;
    target.stumps.hit = explicitStumpHit;
    target.stumps.zingLit = Boolean(t < 0.25 ? a.zingLit : (b.zingLit ?? a.zingLit));
    const sArr0 = Array.isArray(a.stumps) ? a.stumps : null;
    const sArr1 = Array.isArray(b.stumps) ? b.stumps : sArr0;
    for (let i = 0; i < 3; i += 1) {
      const dst = target.stumps.stumps[i];
      const s0 = sArr0?.[i];
      const s1 = sArr1?.[i] || s0;
      const baseX = (i - 1) * STUMP_HALF_WIDTH_VISUAL;
      if (s0 || s1) {
        const p0 = s0 || s1;
        const p1 = s1 || s0;
        dst.x = THREE.MathUtils.lerp(Number(p0.x ?? baseX), Number(p1.x ?? baseX), t);
        dst.y = THREE.MathUtils.lerp(
          Number(p0.y ?? STUMP_HEIGHT_VISUAL * 0.5),
          Number(p1.y ?? STUMP_HEIGHT_VISUAL * 0.5),
          t
        );
        dst.z = THREE.MathUtils.lerp(Number(p0.z ?? PITCH_STUMP_Z), Number(p1.z ?? PITCH_STUMP_Z), t);
        dst.rx = THREE.MathUtils.lerp(Number(p0.rx ?? 0), Number(p1.rx ?? 0), t);
        dst.rz = THREE.MathUtils.lerp(Number(p0.rz ?? 0), Number(p1.rz ?? 0), t);
        dst.hit = Boolean(t < 0.25 ? p0.hit : (p1.hit ?? p0.hit));
      } else {
        dst.x = baseX;
        dst.y = STUMP_HEIGHT_VISUAL * 0.5;
        dst.z = PITCH_STUMP_Z;
        dst.rx = 0;
        dst.rz = 0;
        dst.hit = false;
      }
    }
    const bArr0 = Array.isArray(a.bails) ? a.bails : null;
    const bArr1 = Array.isArray(b.bails) ? b.bails : bArr0;
    for (let i = 0; i < 2; i += 1) {
      const dst = target.stumps.bails[i];
      const bl0 = bArr0?.[i];
      const bl1 = bArr1?.[i] || bl0;
      const baseX = (i === 0 ? -0.5 : 0.5) * STUMP_HALF_WIDTH_VISUAL;
      if (bl0 || bl1) {
        const p0 = bl0 || bl1;
        const p1 = bl1 || bl0;
        dst.x = THREE.MathUtils.lerp(Number(p0.x ?? baseX), Number(p1.x ?? baseX), t);
        dst.y = THREE.MathUtils.lerp(
          Number(p0.y ?? STUMP_HEIGHT_VISUAL + 0.014),
          Number(p1.y ?? STUMP_HEIGHT_VISUAL + 0.014),
          t
        );
        dst.z = THREE.MathUtils.lerp(Number(p0.z ?? PITCH_STUMP_Z), Number(p1.z ?? PITCH_STUMP_Z), t);
      } else {
        dst.x = baseX;
        dst.y = STUMP_HEIGHT_VISUAL + 0.014;
        dst.z = PITCH_STUMP_Z;
      }
    }
  } else {
    target.hasStumps = false;
    target.stumps.hit = false;
    target.stumps.zingLit = false;
  }

  return target;
}

export function buildJumbotronState(simState, { elapsedTime = 0 } = {}) {
  if (!simState) {
    return { hasLiveScore: false, bannerType: null, ledScreenMode: 'live', key: 'preview' };
  }
  const phase = simState.phase || 'ready';
  const teamCode = String(simState.playerTeam?.code || 'IND').toUpperCase();
  const oppCode = String(simState.opponentTeam?.code || 'AUS').toUpperCase();
  const runs = Math.max(0, Number(simState.runs) || 0);
  const wickets = Math.max(0, Number(simState.wickets) || 0);
  const oversText = String(simState.oversText || '0.0');
  const targetRuns = Number.isFinite(Number(simState.targetRuns)) ? Number(simState.targetRuns) : null;
  const rawMode = String(simState.mode || '').toLowerCase();
  const modeLabel =
    rawMode === 'blitz'
      ? 'BLITZ'
      : rawMode === 'world_cup'
        ? 'WORLD CUP'
        : rawMode === 'test_series'
          ? 'TEST SERIES'
          : rawMode === 'league'
            ? 'LEAGUE'
            : rawMode === 'endless'
              ? 'ENDLESS'
              : '';
  const lastShot = simState.lastShot || null;
  const drama = simState.drama || null;
  const events = Array.isArray(simState.events) ? simState.events : [];
  const hasEv = (name) => events.some((ev) => ev === name || ev?.type === name);
  const seq = simState.wicketSequence || null;
  const isReplay = seq
    ? Boolean(seq.isReplay)
    : isWicketReplayActive(simState.wicketReplay) && simState.wicketReplay?.stage !== 'live_celebration';

  let bannerType = null;
  let bannerHeadline = '';
  let bannerSubline = '';
  let distanceM = 0;
  let shotName = '';
  let dismissalLabel = '';
  const rawMilestone = Number(drama?.milestoneActive) || 0;
  const milestoneActive = rawMilestone > 0
    ? rawMilestone
    : hasEv('milestone_100') || hasEv('century')
      ? 100
      : hasEv('milestone_50') || hasEv('fifty')
        ? 50
        : 0;

  const isWicketPhase = phase === 'bowled' || phase === 'lbw' || phase === 'caught';
  if (isReplay || isWicketPhase || (phase === 'ball_result' && lastShot?.isWicket)) {
    bannerType = 'wicket';
    dismissalLabel = String(
      lastShot?.isCaughtAndBowled
        ? 'CAUGHT & BOWLED'
        : simState.wicketReplay?.dismissalType ||
          lastShot?.dismissalType ||
          (phase === 'bowled' ? 'BOWLED' : phase === 'lbw' ? 'LBW' : 'CAUGHT')
    ).toUpperCase();
    if (isReplay) {
      bannerHeadline = `REPLAY · ${dismissalLabel}`;
      bannerSubline = seq?.stage === 'delivery_replay' ? 'FULL DELIVERY PLAYBACK' : 'STUMP CAM PLAYBACK';
    }
  } else if (milestoneActive >= 100) {
    bannerType = 'century';
    bannerHeadline = milestoneActive > 100 ? `MILESTONE · ${milestoneActive}` : 'CENTURY · 100';
    bannerSubline = 'STANDING OVATION';
  } else if (milestoneActive >= 50) {
    bannerType = 'fifty';
    bannerHeadline = 'FIFTY · 50 RUNS';
    bannerSubline = 'RAISE THE BAT';
  } else if (phase === 'ball_result' && (lastShot?.isSix || lastShot?.runs === 6)) {
    bannerType = 'six';
    distanceM = Math.round(Number(lastShot?.distanceM) || 0);
    shotName = String(lastShot?.shotName || 'MAXIMUM SIX');
  } else if (phase === 'ball_result' && (lastShot?.isBoundary4 || lastShot?.runs === 4)) {
    bannerType = 'four';
    distanceM = Math.round(Number(lastShot?.distanceM) || 0);
    shotName = String(lastShot?.shotName || 'BOUNDARY FOUR');
  } else if (drama?.hatTrickBall) {
    bannerType = 'hat_trick';
    bannerHeadline = 'HAT-TRICK BALL';
    bannerSubline = 'HIGH VOLTAGE';
  } else if (drama?.onFire) {
    bannerType = 'on_fire';
    bannerHeadline = 'ON FIRE';
    bannerSubline = `${Math.max(3, Number(drama.boundaryStreak) || 3)} BOUNDARIES IN A ROW`;
  } else if (drama?.closeChase) {
    bannerType = 'close_chase';
    bannerHeadline = 'CLOSE CHASE';
    const needR = Number(drama.runsNeeded) || 0;
    const remB = Number(drama.ballsRemaining) || 0;
    bannerSubline = needR > 0 && remB > 0 ? `NEED ${needR} OFF ${remB}` : 'FINAL OVER THRILLER';
  }

  // Dedicated Big Stadium LED Wall Decision & Event screen mode (driven by simState.broadcastLed)
  let ledScreenMode = 'live';
  let verdictLabel = '';
  let subLabel = '';
  let decisionProgress = 0;
  let zoomPulse = 0;
  const bl = simState.broadcastLed || null;
  if (bl && bl.active) {
    const blPhase = String(bl.phase || '').trim().toLowerCase();
    const blEvent = String(bl.event || '').trim().toLowerCase();
    const isBigLedPhase =
      blPhase === 'big_led_zoom_in' ||
      blPhase === 'big_led_pending' ||
      blPhase === 'big_led_verdict' ||
      blPhase === 'big_led_zoom_out';
    if (isBigLedPhase) {
      decisionProgress = Math.max(0, Math.min(1, Number(bl.progress) || 0));
      zoomPulse = 0.5 + 0.5 * Math.sin((Number(elapsedTime) || 0) * 5.2);
      if (
        blPhase === 'big_led_pending' ||
        (blPhase === 'big_led_zoom_in' && (blEvent === 'out' || blEvent === 'not_out'))
      ) {
        ledScreenMode = 'decision_pending';
        verdictLabel = String(bl.verdictLabel || 'DECISION PENDING').replace(/!+/g, '').trim();
        subLabel = String(bl.subLabel || 'THIRD UMPIRE REVIEW').replace(/!+/g, '').trim();
      } else if (blEvent === 'out') {
        ledScreenMode = 'decision_out';
        verdictLabel = String(bl.verdictLabel || 'OUT').replace(/!+/g, '').trim();
        subLabel = String(bl.subLabel || dismissalLabel || 'WICKET').replace(/!+/g, '').trim();
      } else if (blEvent === 'not_out') {
        ledScreenMode = 'decision_not_out';
        verdictLabel = String(bl.verdictLabel || 'NOT OUT').replace(/!+/g, '').trim();
        subLabel = String(bl.subLabel || 'DECISION OVERTURNED').replace(/!+/g, '').trim();
      } else if (blEvent === 'six') {
        ledScreenMode = 'event_six';
        verdictLabel = String(bl.verdictLabel || 'SIX').replace(/!+/g, '').trim();
        subLabel = String(
          bl.subLabel || (distanceM > 0 ? `${distanceM}M · ${shotName}` : shotName || 'MAXIMUM SIX')
        )
          .replace(/!+/g, '')
          .trim();
      } else if (blEvent === 'four') {
        ledScreenMode = 'event_four';
        verdictLabel = String(bl.verdictLabel || 'FOUR').replace(/!+/g, '').trim();
        subLabel = String(
          bl.subLabel || (distanceM > 0 ? `${distanceM}M · ${shotName}` : shotName || 'BOUNDARY FOUR')
        )
          .replace(/!+/g, '')
          .trim();
      }
    }
  }

  const animStep = ledScreenMode !== 'live' ? Math.round(zoomPulse * 12) : 0;
  const decStep = ledScreenMode === 'decision_pending' ? Math.round(decisionProgress * 16) : 0;
  const key = `${teamCode}|${oppCode}|${runs}|${wickets}|${oversText}|${targetRuns ?? ''}|${modeLabel}|${bannerType ?? 'live'}|${isReplay ? 'R' : ''}|${distanceM}|${dismissalLabel}|${bannerHeadline}|${bannerSubline}|${ledScreenMode}|${verdictLabel}|${subLabel}|${animStep}|${decStep}`;
  return {
    hasLiveScore: true,
    teamCode,
    oppCode,
    runs,
    wickets,
    oversText,
    targetRuns,
    modeLabel,
    bannerType,
    bannerHeadline,
    bannerSubline,
    milestoneActive: milestoneActive || null,
    distanceM,
    shotName,
    dismissalLabel,
    isReplay,
    ledScreenMode,
    verdictLabel,
    subLabel,
    decisionProgress,
    zoomPulse,
    key,
  };
}

function smoothstep01(edge0, edge1, x) {
  const span = edge1 - edge0;
  if (span <= 0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

function lerp3(a, b, t) {
  return [
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t),
  ];
}

function quadBezier3(p0, p1, p2, t) {
  const u = 1 - t;
  const uu = u * u;
  const twoUT = 2 * u * t;
  const tt = t * t;
  return [
    uu * p0[0] + twoUT * p1[0] + tt * p2[0],
    uu * p0[1] + twoUT * p1[1] + tt * p2[1],
    uu * p0[2] + twoUT * p1[2] + tt * p2[2],
  ];
}

function shortestAngleLerp(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Analytical 2-bone Law-of-Cosines IK solver with pole vector.
 * Computes anatomically accurate elbow position that bends strictly along `poleDir`
 * so arms never flip backward or clip through the chest.
 */
export function solveTwoBoneArmIK(
  shoulder,
  target,
  upperLen,
  lowerLen,
  poleDir,
  outElbow = new THREE.Vector3()
) {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const dz = target.z - shoulder.z;
  const rawDist = Math.hypot(dx, dy, dz);
  const safeDist = Math.max(1e-4, rawDist);
  const ux = dx / safeDist;
  const uy = dy / safeDist;
  const uz = dz / safeDist;

  const minD = Math.abs(upperLen - lowerLen) + 0.025;
  const maxD = upperLen + lowerLen - 0.008;
  const d = Math.max(minD, Math.min(maxD, rawDist));

  // Project poleDir perpendicular to shoulder->target axis
  const dotP = poleDir.x * ux + poleDir.y * uy + poleDir.z * uz;
  let bx = poleDir.x - ux * dotP;
  let by = poleDir.y - uy * dotP;
  let bz = poleDir.z - uz * dotP;
  let bLen = Math.hypot(bx, by, bz);

  if (bLen < 1e-4) {
    // Deterministic orthogonal fallback when target aligns with poleDir
    const fx = Math.abs(ux) < 0.8 ? 1 : 0;
    const fy = Math.abs(ux) < 0.8 ? 0 : 1;
    const fDot = fx * ux + fy * uy;
    bx = fx - ux * fDot;
    by = fy - uy * fDot;
    bz = -uz * fDot;
    bLen = Math.max(1e-4, Math.hypot(bx, by, bz));
  }
  bx /= bLen;
  by /= bLen;
  bz /= bLen;

  const a = (upperLen * upperLen - lowerLen * lowerLen + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, upperLen * upperLen - a * a));

  // Scale projection proportionally if target is slightly beyond natural reach so elbow stays smooth
  const reachScale = rawDist > maxD ? rawDist / maxD : 1;
  outElbow.set(
    shoulder.x + ux * a * reachScale + bx * h,
    shoulder.y + uy * a * reachScale + by * h,
    shoulder.z + uz * a * reachScale + bz * h
  );
  return outElbow;
}

export const EXACT_SHOT_IDS = Object.freeze([
  'forward_defense',
  'backward_defense',
  'leave',
  'straight_drive',
  'off_drive',
  'cover_drive',
  'square_drive',
  'on_drive',
  'lofted_drive',
  'square_cut',
  'late_cut',
  'pull_shot',
  'hook_shot',
  'slog',
  'flick',
  'sweep',
  'paddle_sweep',
  'slog_sweep',
  'reverse_sweep',
  'switch_hit',
  'dilscoop',
  'upper_cut',
  'helicopter_shot',
  'edged',
]);

const EXACT_SHOT_ID_SET = new Set(EXACT_SHOT_IDS);

const LEGACY_EXACT_SHOT_ID_MAP = Object.freeze({
  defensive_push: 'forward_defense',
  lofted_straight_drive: 'lofted_drive',
  inside_out_loft: 'lofted_drive',
});

function normalizeExactShotId(shotId) {
  if (typeof shotId !== 'string') return null;
  if (EXACT_SHOT_ID_SET.has(shotId)) return shotId;
  return LEGACY_EXACT_SHOT_ID_MAP[shotId] || null;
}

function resolveExactShotIdFromOptions({ exactShotId = null, shotStyle = 'drive', directionDeg = 0, loft = false, pitchLength = 'good' } = {}) {
  const normalizedExplicit = normalizeExactShotId(exactShotId);
  if (normalizedExplicit) {
    return normalizedExplicit;
  }
  const style = VALID_SHOT_STYLES.has(shotStyle) ? shotStyle : 'drive';
  const dir = Number(directionDeg) || 0;
  if (style === 'helicopter') return 'helicopter_shot';
  if (style === 'leave') return 'leave';
  if (style === 'unorthodox') {
    if (dir > 54) return 'switch_hit';
    if (dir >= 18) return 'reverse_sweep';
    if (Math.abs(dir) < 18) return 'dilscoop';
    return 'reverse_sweep';
  }
  if (style === 'sweep') {
    if (loft) return 'slog_sweep';
    return dir < -54 ? 'paddle_sweep' : 'sweep';
  }
  if (style === 'pull') return 'pull_shot';
  if (style === 'cut') return pitchLength === 'short' && loft ? 'upper_cut' : 'square_cut';
  if (style === 'flick') return 'flick';
  if (style === 'defend') return pitchLength === 'short' ? 'backward_defense' : 'forward_defense';
  if (style === 'loft' || loft) {
    if (pitchLength === 'yorker') return 'helicopter_shot';
    if (dir < -20) return 'slog';
    return 'lofted_drive';
  }
  if (dir >= 52 && (pitchLength === 'full' || pitchLength === 'yorker')) return 'square_drive';
  if (dir >= 26) return 'cover_drive';
  if (dir > 12) return 'off_drive';
  if (dir < -12) return 'on_drive';
  return 'straight_drive';
}

/**
 * Pure biomechanics specification for all 14 signature cricket shots (side-on batsman frame around BASE_BATTER_X = -0.46):
 * - Chest faces +X (off-side), back faces -X (leg-side), front/left side at -Z (bowler), back/right at +Z (keeper).
 * - Hip/knee flexion rotates around +Z (`hipRot[2] > 0` pushes knee forward toward +X, `kneeRot[2] < 0` bends shin back).
 * - Stance width/stride splays along Z via `hipRot[0]` (`+` strides toward -Z bowler, `-` braces toward +Z keeper).
 * - Poised Sachin/Kohli athletic torso hinges cleanly forward toward +X via `torsoRot[2] < 0` (-0.20 to -0.34 rad).
 * - Bat X-angle convention (negated when applied to batPivot): positive = classic backlift toward WK/slips (+Z),
 *   near-zero/slightly negative = full-face vertical impact, strongly negative (-1.9..-2.25) = high over-the-shoulder finish!
 */
export function computeExactShotSwingSpec(exactShotId = 'straight_drive', { directionDeg = 0, loft = false } = {}) {
  const id = normalizeExactShotId(exactShotId) || 'straight_drive';
  const sRad = THREE.MathUtils.degToRad(Math.max(-75, Math.min(75, Number(directionDeg) || 0)));
  const loftBoost = loft ? 1 : 0;

  switch (id) {
    case 'forward_defense':
      return {
        exactShotId: 'forward_defense',
        isBackFoot: false,
        strideZ: -0.24,
        strideX: 0.04,
        pelvisDipTarget: -0.068,
        pelvisYawImpact: 0.14,
        pelvisYawFinish: 0.16,
        impactFrontHip: [0.32, -0.04, 0.42],
        impactFrontKnee: [0, 0, -0.68],
        impactFrontFoot: [-0.32, 0, 0.28],
        impactBackHip: [-0.28, 0.08, 0.24],
        impactBackKnee: [0, 0, -0.44],
        impactBackFoot: [0.34, 0, 0.2],
        impactTorso: [-0.12, 0.14, -0.38],
        finishTorso: [-0.1, 0.16, -0.34],
        downSlotBatPos: [-0.14, 1.04, POPPING_CREASE_Z - 0.06],
        impactBatPos: [-0.06, 1.02, POPPING_CREASE_Z - 0.24],
        extArcBatPos: [-0.06, 1.03, POPPING_CREASE_Z - 0.22],
        finishBatPos: [-0.07, 1.05, POPPING_CREASE_Z - 0.18],
        downSlotBatRot: [0.16, -sRad * 0.14, 0.04],
        impactBatRot: [-0.14, -0.14 - sRad * 0.12, 0.04],
        extArcBatRot: [-0.16, -0.16 - sRad * 0.12, 0.04],
        finishBatRot: [-0.18, -0.18 - sRad * 0.12, 0.04],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'backward_defense':
      return {
        exactShotId: 'backward_defense',
        isBackFoot: true,
        strideZ: 0.14,
        strideX: -0.04,
        pelvisDipTarget: -0.046,
        pelvisYawImpact: 0.08,
        pelvisYawFinish: 0.1,
        impactFrontHip: [0.16, 0.12, 0.26],
        impactFrontKnee: [0, 0, -0.44],
        impactFrontFoot: [-0.16, 0, 0.18],
        impactBackHip: [-0.22, -0.12, 0.34],
        impactBackKnee: [0, 0, -0.58],
        impactBackFoot: [0.22, 0, 0.24],
        impactTorso: [-0.06, 0.08, -0.26],
        finishTorso: [-0.04, 0.1, -0.22],
        downSlotBatPos: [-0.12, 1.12, POPPING_CREASE_Z + 0.08],
        impactBatPos: [-0.06, 1.1, POPPING_CREASE_Z + 0.02],
        extArcBatPos: [-0.06, 1.12, POPPING_CREASE_Z + 0.04],
        finishBatPos: [-0.08, 1.14, POPPING_CREASE_Z + 0.06],
        downSlotBatRot: [0.14, -0.1, 0.04],
        impactBatRot: [-0.08, -0.12, 0.04],
        extArcBatRot: [-0.1, -0.12, 0.04],
        finishBatRot: [-0.12, -0.12, 0.04],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'leave':
      return {
        exactShotId: 'leave',
        isBackFoot: false,
        strideZ: -0.18,
        strideX: 0.04,
        pelvisDipTarget: -0.045,
        pelvisYawImpact: 0.08,
        pelvisYawFinish: 0.1,
        impactFrontHip: [0.24, 0.04, 0.34],
        impactFrontKnee: [0, 0, -0.58],
        impactFrontFoot: [-0.24, 0, 0.24],
        impactBackHip: [-0.22, -0.04, 0.22],
        impactBackKnee: [0, 0, -0.38],
        impactBackFoot: [0.22, 0, 0.18],
        impactTorso: [-0.08, 0.1, -0.26],
        finishTorso: [-0.06, 0.12, -0.24],
        downSlotBatPos: [-0.14, 1.24, POPPING_CREASE_Z + 0.08],
        impactBatPos: [-0.34, 1.44, POPPING_CREASE_Z + 0.06],
        extArcBatPos: [-0.34, 1.46, POPPING_CREASE_Z + 0.08],
        finishBatPos: [-0.32, 1.42, POPPING_CREASE_Z + 0.08],
        downSlotBatRot: [1.18, -0.34, 0.42],
        impactBatRot: [1.58, -0.44, 0.52],
        extArcBatRot: [1.62, -0.46, 0.54],
        finishBatRot: [1.54, -0.42, 0.5],
        headYawExtra: 0.22,
        helicopterTwirl: false,
      };
    case 'off_drive':
      return {
        exactShotId: 'off_drive',
        isBackFoot: false,
        strideZ: -0.29,
        strideX: 0.09,
        pelvisDipTarget: -0.074,
        pelvisYawImpact: 0.18,
        pelvisYawFinish: 0.28,
        impactFrontHip: [0.34, -0.08, 0.44],
        impactFrontKnee: [0, 0, -0.72],
        impactFrontFoot: [-0.34, 0, 0.28],
        impactBackHip: [-0.3, 0.14, 0.22],
        impactBackKnee: [0, 0, -0.38],
        impactBackFoot: [0.42, 0, 0.16],
        impactTorso: [-0.1, 0.28, -0.33],
        finishTorso: [-0.02, 0.38, -0.14],
        downSlotBatPos: [-0.1, 1.04, POPPING_CREASE_Z - 0.03],
        impactBatPos: [0.04, 1.06, POPPING_CREASE_Z - 0.29],
        extArcBatPos: [0.08, 1.24, POPPING_CREASE_Z - 0.31],
        finishBatPos: [-0.02, 1.42, POPPING_CREASE_Z - 0.15],
        downSlotBatRot: [0.22, -0.2, 0.02],
        impactBatRot: [-0.24, -0.28, -0.08],
        extArcBatRot: [-1.18, -0.24, -0.18],
        finishBatRot: [-2.06, -0.16, -0.28],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'square_drive':
      return {
        exactShotId: 'square_drive',
        isBackFoot: false,
        strideZ: -0.24,
        strideX: 0.16,
        pelvisDipTarget: -0.082,
        pelvisYawImpact: -0.04,
        pelvisYawFinish: 0.08,
        impactFrontHip: [0.32, -0.18, 0.46],
        impactFrontKnee: [0, 0, -0.74],
        impactFrontFoot: [-0.32, 0, 0.28],
        impactBackHip: [-0.3, 0.1, 0.24],
        impactBackKnee: [0, 0, -0.4],
        impactBackFoot: [0.42, 0, 0.16],
        impactTorso: [-0.08, -0.08, -0.36],
        finishTorso: [0.0, 0.12, -0.18],
        downSlotBatPos: [-0.06, 1.02, POPPING_CREASE_Z - 0.02],
        impactBatPos: [0.14, 1.04, POPPING_CREASE_Z - 0.2],
        extArcBatPos: [0.22, 1.22, POPPING_CREASE_Z - 0.16],
        finishBatPos: [0.12, 1.4, POPPING_CREASE_Z - 0.04],
        downSlotBatRot: [0.24, -0.46, 0.12],
        impactBatRot: [-0.3, -0.76, -0.22],
        extArcBatRot: [-1.1, -0.78, -0.32],
        finishBatRot: [-1.86, -0.68, -0.38],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'cover_drive':
      return {
        exactShotId: 'cover_drive',
        isBackFoot: false,
        strideZ: -0.3,
        strideX: 0.14,
        pelvisDipTarget: -0.075,
        pelvisYawImpact: 0.12 - sRad * 0.14,
        pelvisYawFinish: 0.22 - sRad * 0.18,
        impactFrontHip: [0.34, -0.1, 0.44],
        impactFrontKnee: [0, 0, -0.72],
        impactFrontFoot: [-0.34, 0, 0.28],
        impactBackHip: [-0.32, 0.14, 0.22],
        impactBackKnee: [0, 0, -0.36],
        impactBackFoot: [0.44, 0, 0.14],
        impactTorso: [-0.1, 0.24, -0.34],
        finishTorso: [-0.02, 0.36, -0.14],
        downSlotBatPos: [-0.08, 1.04, POPPING_CREASE_Z - 0.04],
        impactBatPos: [0.08, 1.06, POPPING_CREASE_Z - 0.3],
        extArcBatPos: [0.14, 1.24, POPPING_CREASE_Z - 0.32],
        finishBatPos: [0.04, 1.42, POPPING_CREASE_Z - 0.16],
        downSlotBatRot: [0.24, -0.26, 0.04],
        impactBatRot: [-0.24, -0.4, -0.12],
        extArcBatRot: [-1.18, -0.38, -0.22],
        finishBatRot: [-2.04, -0.28, -0.32],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'on_drive':
      return {
        exactShotId: 'on_drive',
        isBackFoot: false,
        strideZ: -0.27,
        strideX: -0.08,
        pelvisDipTarget: -0.07,
        pelvisYawImpact: 0.38,
        pelvisYawFinish: 0.54,
        impactFrontHip: [0.32, 0.16, 0.42],
        impactFrontKnee: [0, 0, -0.68],
        impactFrontFoot: [-0.32, 0, 0.26],
        impactBackHip: [-0.3, 0.16, 0.22],
        impactBackKnee: [0, 0, -0.38],
        impactBackFoot: [0.42, 0, 0.16],
        impactTorso: [-0.08, 0.54, -0.3],
        finishTorso: [0.0, 0.72, -0.14],
        downSlotBatPos: [-0.14, 1.04, POPPING_CREASE_Z - 0.02],
        impactBatPos: [-0.06, 1.06, POPPING_CREASE_Z - 0.26],
        extArcBatPos: [-0.12, 1.24, POPPING_CREASE_Z - 0.24],
        finishBatPos: [-0.22, 1.38, POPPING_CREASE_Z - 0.08],
        downSlotBatRot: [0.24, 0.12, 0.1],
        impactBatRot: [-0.22, 0.32, 0.14],
        extArcBatRot: [-1.14, 0.42, 0.18],
        finishBatRot: [-1.96, 0.48, -0.16],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'flick':
      return {
        exactShotId: 'flick',
        isBackFoot: false,
        strideZ: -0.18,
        strideX: 0.04,
        pelvisDipTarget: -0.064,
        pelvisYawImpact: 0.48,
        pelvisYawFinish: 0.72,
        impactFrontHip: [0.28, 0.2, 0.38],
        impactFrontKnee: [0, 0, -0.64],
        impactFrontFoot: [-0.28, 0, 0.26],
        impactBackHip: [-0.26, 0.18, 0.24],
        impactBackKnee: [0, 0, -0.44],
        impactBackFoot: [0.36, 0, 0.2],
        impactTorso: [-0.06, 0.64, -0.28],
        finishTorso: [0.02, 0.96, -0.14],
        downSlotBatPos: [-0.12, 1.04, POPPING_CREASE_Z],
        impactBatPos: [-0.08, 1.04, POPPING_CREASE_Z - 0.18],
        extArcBatPos: [-0.2, 1.2, POPPING_CREASE_Z - 0.12],
        finishBatPos: [-0.28, 1.34, POPPING_CREASE_Z + 0.04],
        downSlotBatRot: [0.2, 0.28, 0.22],
        impactBatRot: [-0.36, 0.68, 0.56],
        extArcBatRot: [-0.94, 0.96, 0.78],
        finishBatRot: [-1.36, 1.14, 0.92],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'pull_shot':
      return {
        exactShotId: 'pull_shot',
        isBackFoot: true,
        strideZ: 0.16,
        strideX: -0.04,
        pelvisDipTarget: -0.056,
        pelvisYawImpact: 0.52,
        pelvisYawFinish: 0.76,
        impactFrontHip: [0.18, 0.36, 0.24],
        impactFrontKnee: [0, 0, -0.42],
        impactFrontFoot: [-0.18, 0, 0.18],
        impactBackHip: [-0.22, -0.28, 0.42],
        impactBackKnee: [0, 0, -0.72],
        impactBackFoot: [0.22, 0, 0.3],
        impactTorso: [0.06, 0.86, -0.22],
        finishTorso: [0.1, 1.24, -0.12],
        downSlotBatPos: [-0.12, 1.16, POPPING_CREASE_Z + 0.08],
        impactBatPos: [-0.14, 1.14, POPPING_CREASE_Z - 0.04],
        extArcBatPos: [-0.26, 1.2, POPPING_CREASE_Z + 0.04],
        finishBatPos: [-0.34, 1.28, POPPING_CREASE_Z + 0.18],
        downSlotBatRot: [0.24, 0.24, 0.82],
        impactBatRot: [-0.32, 0.76, 1.28],
        extArcBatRot: [-0.42, 1.22, 1.42],
        finishBatRot: [-0.48, 1.52, 1.48],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'hook_shot':
      return {
        exactShotId: 'hook_shot',
        isBackFoot: true,
        strideZ: 0.22,
        strideX: -0.12,
        pelvisDipTarget: -0.05,
        pelvisYawImpact: 0.58,
        pelvisYawFinish: 0.84,
        impactFrontHip: [0.16, 0.42, 0.2],
        impactFrontKnee: [0, 0, -0.36],
        impactFrontFoot: [-0.16, 0, 0.16],
        impactBackHip: [-0.24, -0.32, 0.46],
        impactBackKnee: [0, 0, -0.78],
        impactBackFoot: [0.24, 0, 0.32],
        impactTorso: [0.16, 0.92, -0.18],
        finishTorso: [0.2, 1.32, -0.08],
        downSlotBatPos: [-0.16, 1.34, POPPING_CREASE_Z + 0.12],
        impactBatPos: [-0.18, 1.38, POPPING_CREASE_Z + 0.02],
        extArcBatPos: [-0.3, 1.44, POPPING_CREASE_Z + 0.1],
        finishBatPos: [-0.38, 1.48, POPPING_CREASE_Z + 0.24],
        downSlotBatRot: [0.26, 0.32, 0.96],
        impactBatRot: [-0.18, 0.84, 1.42],
        extArcBatRot: [-0.24, 1.32, 1.52],
        finishBatRot: [-0.3, 1.62, 1.56],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'square_cut':
      return {
        exactShotId: 'square_cut',
        isBackFoot: true,
        strideZ: 0.15,
        strideX: -0.08,
        pelvisDipTarget: -0.06,
        pelvisYawImpact: -0.28,
        pelvisYawFinish: -0.44,
        impactFrontHip: [0.2, 0.28, 0.26],
        impactFrontKnee: [0, 0, -0.44],
        impactFrontFoot: [-0.2, 0, 0.18],
        impactBackHip: [-0.22, -0.28, 0.44],
        impactBackKnee: [0, 0, -0.74],
        impactBackFoot: [0.22, 0, 0.3],
        impactTorso: [0.06, -0.42, -0.28],
        finishTorso: [0.04, -0.64, -0.18],
        downSlotBatPos: [-0.04, 1.14, POPPING_CREASE_Z + 0.08],
        impactBatPos: [0.12, 1.08, POPPING_CREASE_Z - 0.02],
        extArcBatPos: [0.18, 1.06, POPPING_CREASE_Z + 0.06],
        finishBatPos: [0.2, 1.04, POPPING_CREASE_Z + 0.14],
        downSlotBatRot: [0.22, -0.44, 0.68],
        impactBatRot: [-0.36, -0.68, 1.16],
        extArcBatRot: [-0.46, -0.84, 1.24],
        finishBatRot: [-0.54, -0.96, 1.28],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'late_cut':
      return {
        exactShotId: 'late_cut',
        isBackFoot: true,
        strideZ: 0.18,
        strideX: -0.06,
        pelvisDipTarget: -0.066,
        pelvisYawImpact: -0.34,
        pelvisYawFinish: -0.52,
        impactFrontHip: [0.2, 0.24, 0.28],
        impactFrontKnee: [0, 0, -0.48],
        impactFrontFoot: [-0.2, 0, 0.2],
        impactBackHip: [-0.22, -0.26, 0.46],
        impactBackKnee: [0, 0, -0.78],
        impactBackFoot: [0.22, 0, 0.32],
        impactTorso: [0.08, -0.5, -0.32],
        finishTorso: [0.08, -0.7, -0.24],
        downSlotBatPos: [-0.06, 1.06, POPPING_CREASE_Z + 0.14],
        impactBatPos: [0.06, 1.02, POPPING_CREASE_Z + 0.16],
        extArcBatPos: [0.1, 1.0, POPPING_CREASE_Z + 0.22],
        finishBatPos: [0.14, 0.98, POPPING_CREASE_Z + 0.26],
        downSlotBatRot: [0.18, -0.64, 0.54],
        impactBatRot: [-0.28, -0.84, 0.92],
        extArcBatRot: [-0.34, -0.94, 0.98],
        finishBatRot: [-0.38, -1.02, 1.02],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'lofted_drive':
      return {
        exactShotId: 'lofted_drive',
        isBackFoot: false,
        strideZ: -0.27,
        strideX: sRad * 0.08,
        pelvisDipTarget: -0.086,
        pelvisYawImpact: 0.2 - sRad * 0.22,
        pelvisYawFinish: 0.34 - sRad * 0.28,
        impactFrontHip: [0.34, -0.06 - sRad * 0.08, 0.48],
        impactFrontKnee: [0, 0, -0.78],
        impactFrontFoot: [-0.34, 0, 0.3],
        impactBackHip: [-0.32, 0.12, 0.24],
        impactBackKnee: [0, 0, -0.42],
        impactBackFoot: [0.44, 0, 0.16],
        impactTorso: [-0.06, 0.34 - sRad * 0.3, -0.32],
        finishTorso: [0.1, 0.5 - sRad * 0.36, -0.1],
        downSlotBatPos: [-0.11 + sRad * 0.06, 0.98, POPPING_CREASE_Z - 0.04],
        impactBatPos: [0.02 + sRad * 0.12, 1.02, POPPING_CREASE_Z - 0.26],
        extArcBatPos: [0.0 + sRad * 0.18, 1.29, POPPING_CREASE_Z - 0.27],
        finishBatPos: [-0.08 + sRad * 0.2, 1.47, POPPING_CREASE_Z - 0.11],
        downSlotBatRot: [0.16, -0.14 - sRad * 0.24, -0.08],
        impactBatRot: [-0.46, -0.16 - sRad * 0.42, -0.14 - sRad * 0.2],
        extArcBatRot: [-1.36, -0.04 - sRad * 0.52, -0.22 - sRad * 0.24],
        finishBatRot: [-2.2, 0.04 - sRad * 0.56, -0.28 - sRad * 0.26],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'slog':
      return {
        exactShotId: 'slog',
        isBackFoot: false,
        strideZ: -0.2,
        strideX: -0.08,
        pelvisDipTarget: -0.105,
        pelvisYawImpact: 0.64,
        pelvisYawFinish: 0.96,
        impactFrontHip: [0.32, 0.22, 0.54],
        impactFrontKnee: [0, 0, -0.84],
        impactFrontFoot: [-0.32, 0, 0.32],
        impactBackHip: [-0.3, 0.18, 0.34],
        impactBackKnee: [0, 0, -0.58],
        impactBackFoot: [0.42, 0, 0.22],
        impactTorso: [0.04, 0.92, -0.34],
        finishTorso: [0.14, 1.38, -0.1],
        downSlotBatPos: [-0.14, 0.94, POPPING_CREASE_Z - 0.02],
        impactBatPos: [-0.12, 1.0, POPPING_CREASE_Z - 0.14],
        extArcBatPos: [-0.28, 1.32, POPPING_CREASE_Z],
        finishBatPos: [-0.34, 1.48, POPPING_CREASE_Z + 0.16],
        downSlotBatRot: [0.08, 0.3, 0.66],
        impactBatRot: [-0.62, 0.88, 1.18],
        extArcBatRot: [-1.24, 1.34, 1.42],
        finishBatRot: [-1.52, 1.62, 1.5],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'sweep':
      return {
        exactShotId: 'sweep',
        isBackFoot: false,
        strideZ: -0.24,
        strideX: 0.04,
        pelvisDipTarget: -0.262,
        pelvisYawImpact: 0.5,
        pelvisYawFinish: 0.78,
        impactFrontHip: [0.34, 0.14, 0.98],
        impactFrontKnee: [0, 0, -1.56],
        impactFrontFoot: [-0.34, 0, 0.56],
        impactBackHip: [-0.14, 0.16, 0.18],
        impactBackKnee: [0, 0, -1.52],
        impactBackFoot: [0.22, 0, 0.68],
        impactTorso: [-0.08, 0.66, -0.44],
        finishTorso: [0.02, 1.08, -0.24],
        downSlotBatPos: [0.0, 0.72, POPPING_CREASE_Z - 0.16],
        impactBatPos: [-0.06, 0.74, POPPING_CREASE_Z - 0.22],
        extArcBatPos: [-0.22, 0.88, POPPING_CREASE_Z - 0.08],
        finishBatPos: [-0.3, 1.04, POPPING_CREASE_Z + 0.12],
        downSlotBatRot: [-0.08, 0.3, 0.78],
        impactBatRot: [-0.32, 0.82, 1.24],
        extArcBatRot: [-0.52, 1.2, 1.36],
        finishBatRot: [-0.66, 1.42, 1.42],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'paddle_sweep':
      return {
        exactShotId: 'paddle_sweep',
        isBackFoot: false,
        strideZ: -0.22,
        strideX: 0.02,
        pelvisDipTarget: -0.254,
        pelvisYawImpact: 0.44,
        pelvisYawFinish: 0.68,
        impactFrontHip: [0.32, 0.12, 0.94],
        impactFrontKnee: [0, 0, -1.5],
        impactFrontFoot: [-0.32, 0, 0.54],
        impactBackHip: [-0.14, 0.14, 0.18],
        impactBackKnee: [0, 0, -1.48],
        impactBackFoot: [0.22, 0, 0.66],
        impactTorso: [-0.08, 0.58, -0.42],
        finishTorso: [0.0, 0.94, -0.26],
        downSlotBatPos: [0.0, 0.74, POPPING_CREASE_Z - 0.12],
        impactBatPos: [-0.08, 0.76, POPPING_CREASE_Z - 0.14],
        extArcBatPos: [-0.22, 0.88, POPPING_CREASE_Z + 0.04],
        finishBatPos: [-0.28, 0.98, POPPING_CREASE_Z + 0.2],
        downSlotBatRot: [0.0, 0.42, 0.66],
        impactBatRot: [-0.22, 0.96, 1.04],
        extArcBatRot: [-0.36, 1.32, 1.18],
        finishBatRot: [-0.46, 1.54, 1.24],
        headYawExtra: 0.18,
        helicopterTwirl: false,
      };
    case 'reverse_sweep':
      return {
        exactShotId: 'reverse_sweep',
        isBackFoot: false,
        strideZ: -0.22,
        strideX: 0.06,
        pelvisDipTarget: -0.246,
        pelvisYawImpact: -0.34,
        pelvisYawFinish: -0.64,
        impactFrontHip: [0.32, -0.14, 0.94],
        impactFrontKnee: [0, 0, -1.52],
        impactFrontFoot: [-0.32, 0, 0.54],
        impactBackHip: [-0.14, -0.14, 0.18],
        impactBackKnee: [0, 0, -1.48],
        impactBackFoot: [0.22, 0, 0.66],
        impactTorso: [-0.06, -0.48, -0.4],
        finishTorso: [0.04, -0.88, -0.22],
        downSlotBatPos: [-0.06, 0.74, POPPING_CREASE_Z - 0.12],
        impactBatPos: [0.1, 0.76, POPPING_CREASE_Z - 0.18],
        extArcBatPos: [0.22, 0.94, POPPING_CREASE_Z - 0.04],
        finishBatPos: [0.26, 1.1, POPPING_CREASE_Z + 0.12],
        downSlotBatRot: [-0.08, -0.42, -0.78],
        impactBatRot: [-0.38, -0.92, -1.24],
        extArcBatRot: [-0.62, -1.24, -1.36],
        finishBatRot: [-0.82, -1.42, -1.42],
        headYawExtra: -0.18,
        helicopterTwirl: false,
      };
    case 'switch_hit':
      return {
        exactShotId: 'switch_hit',
        isBackFoot: false,
        switchHitFlip: true,
        strideZ: -0.2,
        strideX: 0.1,
        pelvisDipTarget: -0.095,
        pelvisYawImpact: -0.18,
        pelvisYawFinish: -0.42,
        impactFrontHip: [0.3, -0.12, 0.48],
        impactFrontKnee: [0, 0, -0.76],
        impactFrontFoot: [-0.3, 0, 0.28],
        impactBackHip: [-0.28, 0.1, 0.3],
        impactBackKnee: [0, 0, -0.48],
        impactBackFoot: [0.36, 0, 0.18],
        impactTorso: [-0.04, -0.32, -0.3],
        finishTorso: [0.08, -0.68, -0.12],
        downSlotBatPos: [0.0, 0.96, POPPING_CREASE_Z - 0.04],
        impactBatPos: [0.16, 1.04, POPPING_CREASE_Z - 0.22],
        extArcBatPos: [0.26, 1.32, POPPING_CREASE_Z - 0.14],
        finishBatPos: [0.28, 1.44, POPPING_CREASE_Z + 0.08],
        downSlotBatRot: [0.14, -0.4, -0.42],
        impactBatRot: [-0.48, -0.82, -0.86],
        extArcBatRot: [-1.24, -1.16, -1.12],
        finishBatRot: [-1.72, -1.34, -1.24],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'dilscoop':
      return {
        exactShotId: 'dilscoop',
        isBackFoot: false,
        strideZ: -0.22,
        strideX: 0.02,
        pelvisDipTarget: -0.258,
        pelvisYawImpact: 0.16,
        pelvisYawFinish: 0.24,
        impactFrontHip: [0.32, 0.04, 0.96],
        impactFrontKnee: [0, 0, -1.52],
        impactFrontFoot: [-0.32, 0, 0.56],
        impactBackHip: [-0.14, 0.08, 0.2],
        impactBackKnee: [0, 0, -1.48],
        impactBackFoot: [0.22, 0, 0.68],
        impactTorso: [0.08, 0.18, -0.32],
        finishTorso: [0.22, 0.24, -0.16],
        downSlotBatPos: [-0.04, 0.82, POPPING_CREASE_Z - 0.1],
        impactBatPos: [-0.02, 0.96, POPPING_CREASE_Z - 0.08],
        extArcBatPos: [-0.08, 1.34, POPPING_CREASE_Z + 0.14],
        finishBatPos: [-0.12, 1.46, POPPING_CREASE_Z + 0.3],
        downSlotBatRot: [0.58, -0.14, 0.12],
        impactBatRot: [1.34, -0.06, 0.18],
        extArcBatRot: [1.72, 0.02, 0.22],
        finishBatRot: [1.88, 0.06, 0.22],
        headYawExtra: 0.35,
        helicopterTwirl: false,
      };
    case 'upper_cut':
      return {
        exactShotId: 'upper_cut',
        isBackFoot: true,
        strideZ: 0.18,
        strideX: -0.1,
        pelvisDipTarget: -0.082,
        pelvisYawImpact: -0.22,
        pelvisYawFinish: -0.38,
        impactFrontHip: [0.18, 0.24, 0.3],
        impactFrontKnee: [0, 0, -0.52],
        impactFrontFoot: [-0.18, 0, 0.2],
        impactBackHip: [-0.22, -0.24, 0.5],
        impactBackKnee: [0, 0, -0.82],
        impactBackFoot: [0.22, 0, 0.34],
        impactTorso: [0.18, -0.34, -0.26],
        finishTorso: [0.24, -0.52, -0.18],
        downSlotBatPos: [-0.04, 1.18, POPPING_CREASE_Z + 0.06],
        impactBatPos: [0.12, 1.3, POPPING_CREASE_Z + 0.04],
        extArcBatPos: [0.16, 1.46, POPPING_CREASE_Z + 0.22],
        finishBatPos: [0.14, 1.5, POPPING_CREASE_Z + 0.34],
        downSlotBatRot: [0.44, -0.44, 0.42],
        impactBatRot: [1.14, -0.78, 0.62],
        extArcBatRot: [1.56, -0.96, 0.72],
        finishBatRot: [1.74, -1.04, 0.76],
        headYawExtra: 0.42,
        helicopterTwirl: false,
      };
    case 'slog_sweep':
      // Classic knee-down sweep: back knee drops right down to the turf while bat sweeps low-to-high across leg-side!
      return {
        exactShotId: 'slog_sweep',
        isBackFoot: false,
        strideZ: -0.26,
        strideX: 0.04,
        pelvisDipTarget: -0.268,
        pelvisYawImpact: 0.56,
        pelvisYawFinish: 0.84,
        impactFrontHip: [0.36, 0.16, 1.02],
        impactFrontKnee: [0, 0, -1.6],
        impactFrontFoot: [-0.36, 0, 0.58],
        impactBackHip: [-0.14, 0.18, 0.18],
        impactBackKnee: [0, 0, -1.56],
        impactBackFoot: [0.22, 0, 0.72],
        impactTorso: [-0.08, 0.72, -0.46],
        finishTorso: [0.06, 1.18, -0.24],
        downSlotBatPos: [0.02, 0.68, POPPING_CREASE_Z - 0.18],
        impactBatPos: [-0.06, 0.76, POPPING_CREASE_Z - 0.24],
        extArcBatPos: [-0.24, 1.08, POPPING_CREASE_Z - 0.1],
        finishBatPos: [-0.32, 1.3, POPPING_CREASE_Z + 0.14],
        downSlotBatRot: [-0.14, 0.34, 0.72],
        impactBatRot: [-0.62, 0.86, 1.18],
        extArcBatRot: [-0.94, 1.24, 1.32],
        finishBatRot: [-1.12, 1.44, 1.38],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'helicopter_shot':
      // Iconic Dhoni helicopter finish: deep crouch digging out full/yorker ball -> explosive overhead 360° bat twirl!
      return {
        exactShotId: 'helicopter_shot',
        isBackFoot: false,
        strideZ: -0.22,
        strideX: -0.04,
        pelvisDipTarget: -0.142,
        pelvisYawImpact: 0.44,
        pelvisYawFinish: 0.78,
        impactFrontHip: [0.34, 0.12, 0.72],
        impactFrontKnee: [0, 0, -1.16],
        impactFrontFoot: [-0.34, 0, 0.44],
        impactBackHip: [-0.26, 0.18, 0.56],
        impactBackKnee: [0, 0, -1.04],
        impactBackFoot: [0.38, 0, 0.48],
        impactTorso: [-0.08, 0.72, -0.44],
        finishTorso: [0.12, 1.16, -0.16],
        downSlotBatPos: [-0.1, 0.9, POPPING_CREASE_Z - 0.08],
        impactBatPos: [-0.06, 0.94, POPPING_CREASE_Z - 0.22],
        extArcBatPos: [-0.14, 1.32, POPPING_CREASE_Z - 0.16],
        finishBatPos: [-0.24, 1.46, POPPING_CREASE_Z + 0.04],
        downSlotBatRot: [0.12, 0.14, 0.24],
        impactBatRot: [-0.56, 0.42, 0.58],
        extArcBatRot: [-1.42, 0.88, 1.18],
        finishBatRot: [-1.96, 1.24, 1.54],
        headYawExtra: 0,
        helicopterTwirl: true,
      };
    case 'defensive_push':
      return {
        exactShotId: 'defensive_push',
        isBackFoot: false,
        strideZ: -0.15,
        strideX: 0.02,
        pelvisDipTarget: -0.054,
        pelvisYawImpact: 0.14,
        pelvisYawFinish: 0.18,
        impactFrontHip: [0.28, -0.04, 0.36],
        impactFrontKnee: [0, 0, -0.62],
        impactFrontFoot: [-0.28, 0, 0.26],
        impactBackHip: [-0.24, 0.08, 0.26],
        impactBackKnee: [0, 0, -0.46],
        impactBackFoot: [0.3, 0, 0.2],
        impactTorso: [-0.1, 0.14, -0.34],
        finishTorso: [-0.08, 0.18, -0.3],
        downSlotBatPos: [-0.14, 1.06, POPPING_CREASE_Z - 0.04],
        impactBatPos: [-0.1, 1.08, POPPING_CREASE_Z - 0.16],
        extArcBatPos: [-0.1, 1.09, POPPING_CREASE_Z - 0.16],
        finishBatPos: [-0.1, 1.1, POPPING_CREASE_Z - 0.14],
        downSlotBatRot: [0.22, -sRad * 0.15, 0.04],
        impactBatRot: [-0.12, -0.16 - sRad * 0.14, 0.04],
        extArcBatRot: [-0.14, -0.18 - sRad * 0.14, 0.04],
        finishBatRot: [-0.16, -0.2 - sRad * 0.14, 0.04],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
    case 'edged':
      return {
        exactShotId: 'edged',
        isBackFoot: false,
        strideZ: -0.12,
        strideX: 0.05,
        pelvisDipTarget: -0.052,
        pelvisYawImpact: -0.08,
        pelvisYawFinish: -0.18,
        impactFrontHip: [0.26, -0.08, 0.34],
        impactFrontKnee: [0, 0, -0.58],
        impactFrontFoot: [-0.26, 0, 0.24],
        impactBackHip: [-0.24, 0.04, 0.28],
        impactBackKnee: [0, 0, -0.5],
        impactBackFoot: [0.26, 0, 0.22],
        impactTorso: [-0.06, -0.22, -0.3],
        finishTorso: [-0.04, -0.38, -0.24],
        downSlotBatPos: [-0.08, 1.06, POPPING_CREASE_Z - 0.04],
        impactBatPos: [0.04, 1.06, POPPING_CREASE_Z - 0.16],
        extArcBatPos: [0.0, 1.08, POPPING_CREASE_Z - 0.08],
        finishBatPos: [-0.04, 1.08, POPPING_CREASE_Z - 0.02],
        downSlotBatRot: [0.16, -0.34, -0.1],
        impactBatRot: [-0.26, -0.58, -0.22],
        extArcBatRot: [-0.22, -0.52, -0.18],
        finishBatRot: [-0.18, -0.48, -0.14],
        headYawExtra: 0.54,
        helicopterTwirl: false,
      };
    case 'straight_drive':
    default:
      return {
        exactShotId: 'straight_drive',
        isBackFoot: false,
        strideZ: -0.28,
        strideX: 0.02 + sRad * 0.08,
        pelvisDipTarget: -0.072 - loftBoost * 0.016,
        pelvisYawImpact: 0.24 - sRad * 0.22,
        pelvisYawFinish: 0.34 - sRad * 0.26,
        impactFrontHip: [0.34, -sRad * 0.14, 0.44],
        impactFrontKnee: [0, 0, -0.72],
        impactFrontFoot: [-0.34, 0, 0.28],
        impactBackHip: [-0.3, 0.14, 0.22],
        impactBackKnee: [0, 0, -0.38],
        impactBackFoot: [0.42, 0, 0.16],
        impactTorso: [-0.1 + loftBoost * 0.06, 0.36 - sRad * 0.35, -0.32],
        finishTorso: [-0.02 + loftBoost * 0.08, 0.46 - sRad * 0.42, -0.14 + loftBoost * 0.06],
        downSlotBatPos: [-0.12 + sRad * 0.08, 1.04, POPPING_CREASE_Z - 0.02],
        impactBatPos: [-0.02 + sRad * 0.16, 1.06 - loftBoost * 0.04, POPPING_CREASE_Z - 0.28],
        extArcBatPos: [-0.04 + sRad * 0.2, 1.24 + loftBoost * 0.08, POPPING_CREASE_Z - 0.3],
        finishBatPos: [-0.12 + sRad * 0.2, 1.4 + loftBoost * 0.08, POPPING_CREASE_Z - 0.14],
        downSlotBatRot: [0.22, -sRad * 0.28, 0.02 - sRad * 0.1],
        impactBatRot: [-0.22 - loftBoost * 0.22, -0.04 - sRad * 0.55, -0.04 - sRad * 0.22],
        extArcBatRot: [-1.14 - loftBoost * 0.22, 0.04 - sRad * 0.58, -0.14 - sRad * 0.26],
        finishBatRot: [-2.02 - loftBoost * 0.2, 0.14 - sRad * 0.58, -0.26 - sRad * 0.28],
        headYawExtra: 0,
        helicopterTwirl: false,
      };
  }
}

export function computeBatterSwingPose(
  progress,
  {
    directionDeg = 0,
    loft = false,
    shotStyle = 'drive',
    exactShotId = null,
    pitchLength = 'good',
    isFrontFoot = null,
    isCheckSwing = false,
    creaseOffsetX = 0,
    contactPoint = null,
    contactQuality = null,
  } = {}
) {
  const rawP = Math.max(0, Math.min(1, Number(progress) || 0));
  // Check-swing runs a compact aborted half-swing out to ~0.34 then pulls cleanly back
  const p = isCheckSwing
    ? rawP < 0.5
      ? (rawP / 0.5) * 0.34
      : (1 - (rawP - 0.5) / 0.5) * 0.34
    : rawP;

  const sRad = THREE.MathUtils.degToRad(Math.max(-75, Math.min(75, Number(directionDeg) || 0)));
  const loftBoost = loft ? 1 : 0;
  const creaseX = Math.max(BATTER_CREASE_MIN_X, Math.min(BATTER_CREASE_MAX_X, Number(creaseOffsetX) || 0));
  const resolvedExactId = resolveExactShotIdFromOptions({ exactShotId, shotStyle, directionDeg, loft, pitchLength });
  const spec = computeExactShotSwingSpec(resolvedExactId, { directionDeg, loft });
  const isBackFoot = typeof isFrontFoot === 'boolean' ? !isFrontFoot : spec.isBackFoot;

  const impactT = IMPACT_SWING_SNAP_PROGRESS;
  const isDownswing = p < impactT;
  const downT = isDownswing ? p / impactT : 1;
  const followT = isDownswing ? 0 : Math.min(1, (p - impactT) / (0.86 - impactT));
  const settleT = p > 0.86 ? (p - 0.86) / 0.14 : 0;

  // Kinetic chain envelopes: footwork & pelvis lead first -> spine/chest whip -> hands/bat accelerate through impact
  const legBlend = isDownswing ? 1 - Math.pow(1 - Math.min(1, downT * 1.18), 3) : 1;
  const hipWhip = isDownswing ? smoothstep01(0.0, 0.31, p) : 1;
  const torsoWhip = isDownswing ? smoothstep01(0.05, 0.36, p) : 1;
  const batDownEase = isDownswing ? 1 - Math.pow(1 - downT, 3) : 1;
  const batFollowEase = isDownswing ? 0 : 1 - Math.pow(1 - followT, 2);

  // Footwork & articulated multi-joint leg angles transitioning smoothly from Sachin/Kohli poised trigger!
  const strideZ = spec.strideZ;
  const strideX = spec.strideX;

  const guardFrontHip = [0.18, 0.04, 0.2];
  const guardFrontKnee = [0, 0, -0.34];
  const guardFrontFoot = [-0.18, 0, 0.14];
  const guardBackHip = [-0.18, -0.04, 0.18];
  const guardBackKnee = [0, 0, -0.32];
  const guardBackFoot = [0.18, 0, 0.14];

  // Legacy-compatible leg position/rotation summaries alongside true hierarchical joint angles
  const frontLegImpactPos = isBackFoot
    ? [0.06, 0.02, -0.22]
    : [0.07 + sRad * 0.05, 0, -0.42];
  const frontLegImpactRot = isBackFoot
    ? [0.14, 0.36, 0.24]
    : [0.34, -sRad * 0.18, 0.44];
  const backLegImpactPos = isBackFoot
    ? [-0.05, -0.02, 0.28]
    : [-0.05, 0, 0.26];
  const backLegImpactRot = isBackFoot
    ? [-0.22, -0.28, 0.42]
    : [-0.3, 0.14, 0.22];

  const frontLegPos = lerp3([0.04, 0, -0.23], frontLegImpactPos, legBlend);
  const frontLegRot = lerp3([0.18, 0.04, 0.2], frontLegImpactRot, legBlend);
  const backLegPos = lerp3([-0.03, 0, 0.23], backLegImpactPos, legBlend);
  const backLegRot = lerp3([-0.18, -0.04, 0.18], backLegImpactRot, legBlend);

  const frontHipRot = lerp3(guardFrontHip, spec.impactFrontHip, legBlend);
  const frontKneeRot = lerp3(guardFrontKnee, spec.impactFrontKnee, legBlend);
  const frontFootRot = lerp3(guardFrontFoot, spec.impactFrontFoot, legBlend);
  const backHipRot = lerp3(guardBackHip, spec.impactBackHip, legBlend);
  const backKneeRot = lerp3(guardBackKnee, spec.impactBackKnee, legBlend);
  const backFootRot = lerp3(guardBackFoot, spec.impactBackFoot, legBlend);

  const followRise = !isDownswing && spec.exactShotId !== 'slog_sweep' && spec.exactShotId !== 'sweep' && spec.exactShotId !== 'paddle_sweep' && spec.exactShotId !== 'reverse_sweep' && spec.exactShotId !== 'dilscoop'
    ? batFollowEase * 0.026
    : 0;
  const switchFlipYaw = spec.switchHitFlip ? smoothstep01(0.06, 0.44, p) * Math.PI * 0.82 : 0;
  const pelvisDipY = THREE.MathUtils.lerp(-0.02, spec.pelvisDipTarget, legBlend) + followRise;
  const pelvisRot = [
    0,
    switchFlipYaw + (
      isDownswing
        ? THREE.MathUtils.lerp(-0.06, spec.pelvisYawImpact, hipWhip)
        : THREE.MathUtils.lerp(spec.pelvisYawImpact, spec.pelvisYawFinish, batFollowEase)
    ),
    THREE.MathUtils.lerp(-0.03, -0.02, batFollowEase),
  ];

  const impactBodyX = BASE_BATTER_X + creaseX + 0.08 + strideX;
  const groupPos = [
    THREE.MathUtils.lerp(BASE_BATTER_X + creaseX, impactBodyX, legBlend),
    0,
    THREE.MathUtils.lerp(POPPING_CREASE_Z + 0.04, POPPING_CREASE_Z + 0.04 + strideZ, legBlend),
  ];

  const startTorso = [-0.03, -0.14, -0.24];
  const startBatPos = [BASE_BATTER_X + 0.16 + creaseX, 1.16, POPPING_CREASE_Z + 0.14];
  const startBatRot = [1.08, -0.26, 0.3];

  let downSlotBatPos = [spec.downSlotBatPos[0] + creaseX, spec.downSlotBatPos[1], spec.downSlotBatPos[2]];
  let impactBatPos = [spec.impactBatPos[0] + creaseX, spec.impactBatPos[1], spec.impactBatPos[2]];
  let extArcBatPos = [spec.extArcBatPos[0] + creaseX, spec.extArcBatPos[1], spec.extArcBatPos[2]];
  let finishBatPos = [spec.finishBatPos[0] + creaseX, spec.finishBatPos[1], spec.finishBatPos[2]];

  // Dynamic physical bat-to-ball reach IK aiming toward contactPoint (clamped to human arm+bat reach around batterGroup.x; skipped for Leave!)
  if (spec.exactShotId !== 'leave' && contactPoint && Number.isFinite(Number(contactPoint.x))) {
    _SCRATCH_SWEET_EULER.set(-spec.impactBatRot[0], spec.impactBatRot[1], spec.impactBatRot[2]);
    const sweetOffset = _SCRATCH_SWEET_OFFSET.set(0, -0.68, 0).applyEuler(_SCRATCH_SWEET_EULER);
    const targetHandX = Number(contactPoint.x) - sweetOffset.x;
    const targetHandY = (Number.isFinite(Number(contactPoint.y)) ? Number(contactPoint.y) : 0.72) - sweetOffset.y;
    const targetHandZ = (Number.isFinite(Number(contactPoint.z)) ? Number(contactPoint.z) : POPPING_CREASE_Z - 0.18) - sweetOffset.z;

    const isOutOfReach = contactQuality === 'out_of_reach';
    const minHandX = impactBodyX + (isOutOfReach ? 0.12 : 0.06);
    const maxHandX = impactBodyX + (isOutOfReach ? 0.5 : 0.64);
    const clampedX = Math.max(minHandX, Math.min(maxHandX, targetHandX));
    const clampedY = Math.max(0.76, Math.min(1.48, targetHandY));
    const clampedZ = Math.max(POPPING_CREASE_Z - 0.56, Math.min(POPPING_CREASE_Z + 0.3, targetHandZ));

    const reachBlend = isOutOfReach ? 0.58 : contactQuality === 'edged' ? 0.78 : 0.86;
    const dx = (clampedX - impactBatPos[0]) * reachBlend;
    const dy = (clampedY - impactBatPos[1]) * reachBlend;
    const dz = (clampedZ - impactBatPos[2]) * reachBlend;

    downSlotBatPos = [downSlotBatPos[0] + dx * 0.35, downSlotBatPos[1] + dy * 0.35, downSlotBatPos[2] + dz * 0.35];
    impactBatPos = [impactBatPos[0] + dx, impactBatPos[1] + dy, impactBatPos[2] + dz];
    extArcBatPos = [extArcBatPos[0] + dx * 0.45, extArcBatPos[1] + dy * 0.45, extArcBatPos[2] + dz * 0.45];
  }

  const torsoRot = isDownswing
    ? lerp3(startTorso, spec.impactTorso, torsoWhip)
    : lerp3(spec.impactTorso, spec.finishTorso, batFollowEase);

  const rawBatPos = isDownswing
    ? quadBezier3(startBatPos, downSlotBatPos, impactBatPos, batDownEase)
    : quadBezier3(impactBatPos, extArcBatPos, finishBatPos, batFollowEase);
  const rawBatRot = isDownswing
    ? quadBezier3(startBatRot, spec.downSlotBatRot, spec.impactBatRot, batDownEase)
    : quadBezier3(spec.impactBatRot, spec.extArcBatRot, spec.finishBatRot, batFollowEase);

  // Iconic Dhoni Helicopter Shot: explosive overhead 360° bat twirl in follow-through!
  let finalBatPos = rawBatPos;
  let finalBatRot = rawBatRot;
  if (spec.helicopterTwirl && !isDownswing && followT > 0.12) {
    const twirlT = smoothstep01(0.12, 1.0, followT);
    const twirlAngle = twirlT * Math.PI * 2;
    finalBatPos = [
      rawBatPos[0] + Math.sin(twirlAngle) * 0.06,
      rawBatPos[1] + (1 - Math.cos(twirlAngle)) * 0.03,
      rawBatPos[2] + Math.sin(twirlAngle) * 0.04,
    ];
    finalBatRot = [
      rawBatRot[0],
      rawBatRot[1] + Math.sin(twirlAngle) * 0.35,
      rawBatRot[2] + twirlAngle,
    ];
  }

  // Subtle natural relaxation settle at tail of follow-through (preserves finish silhouette)
  const settleBlend = settleT * 0.06;
  const batPos =
    settleBlend > 0
      ? lerp3(finalBatPos, [finalBatPos[0], finalBatPos[1] - 0.04, finalBatPos[2]], settleBlend)
      : finalBatPos;
  const batRot = finalBatRot;

  // Head stays level (counter-rolling torso Z-crouch!) looking down at impact, then lifts naturally (or turns toward edge!)
  const headRot = [
    isDownswing
      ? THREE.MathUtils.lerp(-0.06, 0.12, batDownEase)
      : THREE.MathUtils.lerp(0.12, -0.22 - loftBoost * 0.18, batFollowEase),
    -torsoRot[1] * 0.58 - pelvisRot[1] * 0.48 + (spec.headYawExtra ? spec.headYawExtra * batFollowEase : 0),
    -(torsoRot[2] + pelvisRot[2]) * 0.88,
  ];

  return {
    exactShotId: spec.exactShotId,
    groupPos,
    pelvisDipY,
    pelvisRot,
    torsoRot,
    headRot,
    batPos,
    batRot,
    frontLegPos,
    frontLegRot,
    backLegPos,
    backLegRot,
    frontHipRot,
    frontKneeRot,
    frontFootRot,
    backHipRot,
    backKneeRot,
    backFootRot,
  };
}

/**
 * Pure human biomechanical pose solver for all 9 articulated fielders.
 * Local forward = +Z: +spineX leans forward, -hipX lifts thigh forward,
 * +kneeX bends shin back, -shoulderX raises arm forward, -elbowX bends forearm up.
 */
export function computeFielderPose(
  action = 'ready',
  {
    stridePhase = 0,
    speedMps = 0,
    actionProgress = 0,
    elapsedTime = 0,
    fielderIndex = 0,
    turnBank = 0,
    diveDir = 0,
    celebrationStyle = null,
  } = {}
) {
  const p = Math.max(0, Math.min(1, Number(actionProgress) || 0));
  const breathe = Math.sin(elapsedTime * 2.5 + fielderIndex * 1.1) * 0.012;
  const bank = THREE.MathUtils.clamp(Number(turnBank) || 0, -0.24, 0.24);

  if (action === 'celebrate_run') {
    return computeTeamFielderCelebrationPose(celebrationStyle || 'fist_pump', p, {
      isRunningIn: true,
      roleIndex: fielderIndex,
      isKeeper: false,
      stridePhase,
      speedMps: speedMps > 0.2 ? speedMps : 5.2,
      turnBank: bank,
      elapsedTime,
    });
  }

  if (action === 'sprint') {
    const sf = Math.max(0.4, Math.min(1.18, (Number(speedMps) || 6.5) / 7.2));
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    return {
      pelvisY: 0.86 + Math.abs(c) * 0.085 * sf,
      pelvisRot: [0, s * 0.16 * sf, -s * 0.05 * sf + bank],
      spineRot: [0.32 * sf, -s * 0.24 * sf, -bank * 0.35],
      chestRot: [0.06, -s * 0.1 * sf, -s * 0.05],
      headRot: [-0.28 * sf, s * 0.14 * sf, -bank * 0.45],
      leftHip: [-0.14 - s * 0.8 * sf, 0, 0.03],
      leftKnee: [Math.max(0.14, (0.54 - c * 0.62 + Math.max(0, -s) * 0.44) * sf), 0, 0],
      leftFoot: [s * 0.28 * sf, 0, 0],
      rightHip: [-0.14 + s * 0.8 * sf, 0, -0.03],
      rightKnee: [Math.max(0.14, (0.54 + c * 0.62 + Math.max(0, s) * 0.44) * sf), 0, 0],
      rightFoot: [-s * 0.28 * sf, 0, 0],
      // Opposite-arm / opposite-leg athletic pumping (~85 deg elbows)
      leftShoulder: [s * 0.86 * sf, 0, 0.1],
      leftElbow: [-1.46 - Math.max(0, -s) * 0.24, 0, 0],
      rightShoulder: [-s * 0.86 * sf, 0, -0.1],
      rightElbow: [-1.46 - Math.max(0, s) * 0.24, 0, 0],
    };
  }

  if (action === 'jog') {
    // Relaxed upright athletic jog-back stride between deliveries (distinct from full-tilt sprint)
    const jf = Math.max(0.45, Math.min(1.0, (Number(speedMps) || 3.8) / 4.2));
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    return {
      pelvisY: 0.87 + Math.abs(c) * 0.045 * jf,
      pelvisRot: [0, s * 0.09 * jf, -s * 0.03 * jf + bank * 0.7],
      spineRot: [0.14 * jf, -s * 0.12 * jf, -bank * 0.25],
      chestRot: [0.04, -s * 0.05 * jf, 0],
      headRot: [-0.12 * jf, s * 0.08 * jf, -bank * 0.3],
      leftHip: [-0.08 - s * 0.44 * jf, 0, 0.03],
      leftKnee: [Math.max(0.12, (0.34 - c * 0.34 + Math.max(0, -s) * 0.22) * jf), 0, 0],
      leftFoot: [s * 0.16 * jf, 0, 0],
      rightHip: [-0.08 + s * 0.44 * jf, 0, -0.03],
      rightKnee: [Math.max(0.12, (0.34 + c * 0.34 + Math.max(0, s) * 0.22) * jf), 0, 0],
      rightFoot: [-s * 0.16 * jf, 0, 0],
      leftShoulder: [s * 0.46 * jf, 0, 0.09],
      leftElbow: [-1.14 - Math.max(0, -s) * 0.12, 0, 0],
      rightShoulder: [-s * 0.46 * jf, 0, -0.09],
      rightElbow: [-1.14 - Math.max(0, s) * 0.12, 0, 0],
    };
  }

  if (action === 'dive_catch') {
    // 3-phase lateral directional diving catch: airborne stretch (0..0.38) -> shoulder cushion & turf roll (0.38..0.72) -> athletic roll-up recovery (0.72..1.0)
    const dir = Number.isFinite(Number(diveDir)) && Math.abs(Number(diveDir)) > 0.05
      ? Math.sign(Number(diveDir))
      : Math.abs(bank) > 0.03
        ? Math.sign(bank)
        : 0;
    const launchT = smoothstep01(0, 0.38, p);
    const slideT = smoothstep01(0.38, 0.72, p);
    const recoverT = smoothstep01(0.72, 1.0, p);
    const rollAngle = dir !== 0
      ? THREE.MathUtils.lerp(dir * 0.92 * launchT, dir * 1.38, slideT) * (1 - recoverT * 0.76)
      : bank * 0.6 * (1 - recoverT);
    const pitchForward = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.96, 1.18, launchT) + slideT * 0.08,
      0.34,
      recoverT
    );
    const pelvisY = recoverT > 0
      ? THREE.MathUtils.lerp(0.24, 0.58, recoverT)
      : THREE.MathUtils.lerp(0.46, 0.24, slideT);
    const reachLeftZ = dir > 0 ? 0.28 : 0.12;
    const reachRightZ = dir < 0 ? -0.28 : -0.12;
    return {
      pelvisY,
      pelvisRot: [pitchForward, dir * 0.32 * (1 - recoverT * 0.6), rollAngle],
      spineRot: [THREE.MathUtils.lerp(0.18, 0.34, recoverT), -dir * 0.22 * (1 - recoverT), -dir * 0.14 * slideT * (1 - recoverT)],
      chestRot: [THREE.MathUtils.lerp(-0.12, 0.06, recoverT), -dir * 0.12 * (1 - recoverT), 0],
      headRot: [THREE.MathUtils.lerp(-0.82, -0.28, recoverT), dir * 0.28 * (1 - recoverT), -rollAngle * 0.32],
      // Trailing legs tuck cleanly under body during roll-up recovery onto one knee
      leftHip: [
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.24, 0.12, slideT), -0.78, recoverT),
        0,
        0.08 + Math.max(0, dir) * 0.14 * (1 - recoverT),
      ],
      leftKnee: [THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.24, 0.48, slideT), 1.18, recoverT), 0, 0],
      leftFoot: [THREE.MathUtils.lerp(0.32, -0.18, recoverT), 0, 0],
      rightHip: [
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.32, 0.18, slideT), -0.36, recoverT),
        0,
        -0.08 + Math.min(0, dir) * 0.14 * (1 - recoverT),
      ],
      rightKnee: [THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.22, 0.42, slideT), 1.05, recoverT), 0, 0],
      rightFoot: [THREE.MathUtils.lerp(0.34, 0.22, recoverT), 0, 0],
      // Both arms outstretched toward ball laterally, cushioning into chest on roll, then cradling on recovery
      leftShoulder: [
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(-2.62, -1.95, slideT), -0.92, recoverT),
        0,
        THREE.MathUtils.lerp(reachLeftZ, -0.14, Math.max(slideT * 0.7, recoverT)),
      ],
      leftElbow: [THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.14, -0.82, slideT), -1.42, recoverT), 0, 0],
      rightShoulder: [
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(-2.62, -1.95, slideT), -0.92, recoverT),
        0,
        THREE.MathUtils.lerp(reachRightZ, 0.14, Math.max(slideT * 0.7, recoverT)),
      ],
      rightElbow: [THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.14, -0.82, slideT), -1.42, recoverT), 0, 0],
    };
  }

  if (action === 'catch') {
    const reachT = smoothstep01(0, 0.45, p);
    const cushionT = smoothstep01(0.45, 1.0, p);
    return {
      pelvisY: THREE.MathUtils.lerp(0.84, 0.75, cushionT),
      pelvisRot: [0, 0, 0],
      spineRot: [THREE.MathUtils.lerp(-0.14 * reachT, 0.16, cushionT), 0, 0],
      chestRot: [THREE.MathUtils.lerp(-0.08 * reachT, 0.08, cushionT), 0, 0],
      headRot: [THREE.MathUtils.lerp(-0.46 * reachT, 0.08, cushionT), 0, 0],
      leftHip: [-THREE.MathUtils.lerp(0.28, 0.46, cushionT), 0, 0.14],
      leftKnee: [THREE.MathUtils.lerp(0.42, 0.72, cushionT), 0, 0],
      leftFoot: [-0.18, 0, 0],
      rightHip: [-THREE.MathUtils.lerp(0.28, 0.46, cushionT), 0, -0.14],
      rightKnee: [THREE.MathUtils.lerp(0.42, 0.72, cushionT), 0, 0],
      rightFoot: [-0.18, 0, 0],
      // Reach BOTH arms high to meet descending ball, then softly cushion into chest
      leftShoulder: [THREE.MathUtils.lerp(-0.5 - 1.85 * reachT, -0.95, cushionT), 0, THREE.MathUtils.lerp(0.22, -0.12, cushionT)],
      leftElbow: [THREE.MathUtils.lerp(-0.52, -1.56, cushionT), 0, 0],
      rightShoulder: [THREE.MathUtils.lerp(-0.5 - 1.85 * reachT, -0.95, cushionT), 0, THREE.MathUtils.lerp(-0.22, 0.12, cushionT)],
      rightElbow: [THREE.MathUtils.lerp(-0.52, -1.56, cushionT), 0, 0],
    };
  }

  if (action === 'celebrate') {
    return computeTeamFielderCelebrationPose(celebrationStyle || 'fist_pump', p, {
      isRunningIn: false,
      roleIndex: fielderIndex,
      isKeeper: false,
      stridePhase,
      speedMps,
      turnBank: bank,
      elapsedTime,
    });
  }

  if (action === 'pickup') {
    // Classic cricket low one-knee lunge / long-barrier scoop peaking at p = 0.55
    const dip = p < 0.55 ? smoothstep01(0, 0.55, p) : 1 - smoothstep01(0.55, 1.0, p) * 0.42;
    return {
      pelvisY: THREE.MathUtils.lerp(0.84, 0.5, dip),
      pelvisRot: [0, -0.18 * dip, 0],
      spineRot: [THREE.MathUtils.lerp(0.24, 0.86, dip), -0.22 * dip, 0.08 * dip],
      chestRot: [0.1 * dip, -0.1 * dip, 0],
      headRot: [-0.42 * dip, 0.2 * dip, 0],
      leftHip: [-0.26 - 0.88 * dip, 0, 0.1],
      leftKnee: [0.4 + 1.15 * dip, 0, 0],
      leftFoot: [-0.22 * dip, 0, 0],
      rightHip: [-0.16 + 0.32 * dip, 0, -0.14],
      rightKnee: [0.36 + 1.24 * dip, 0, 0],
      rightFoot: [0.3 * dip, 0, 0],
      // Right arm reaches cleanly down to turf (y ≈ 0.12m) to scoop; left arm balances out
      rightShoulder: [-0.35 - 1.12 * dip, 0, 0.08 * dip],
      rightElbow: [-0.35 - 0.15 * dip, 0, 0],
      leftShoulder: [-0.25 + 0.65 * dip, 0, 0.18 + 0.52 * dip],
      leftElbow: [-0.55, 0, 0],
    };
  }

  if (action === 'throw') {
    // 0..0.45 crow-hop & side-on coil -> 0.45..0.74 explosive overarm whip release -> 0.74..1.0 follow-through
    if (p < 0.45) {
      const w = smoothstep01(0, 0.45, p);
      const crowHop = Math.sin(w * Math.PI) * 0.11;
      return {
        pelvisY: 0.84 + crowHop - 0.04 * w,
        pelvisRot: [0, -0.66 * w, 0],
        spineRot: [0.12 - 0.18 * w, -0.56 * w, 0.12 * w],
        chestRot: [-0.06 * w, -0.22 * w, 0],
        headRot: [0.06, 0.72 * w, 0],
        leftHip: [-0.46 * w - 0.18, 0, 0.1],
        leftKnee: [0.46 * w + 0.24, 0, 0],
        leftFoot: [-0.12, 0, 0],
        rightHip: [0.34 * w - 0.12, 0, -0.12],
        rightKnee: [0.52 * w + 0.24, 0, 0],
        rightFoot: [0.22 * w, 0, 0],
        // Non-throwing left arm sights toward stumps; right throwing arm cocks back behind shoulder/ear
        leftShoulder: [-0.35 - 1.28 * w, 0, 0.18],
        leftElbow: [-0.32, 0, 0],
        rightShoulder: [0.95 * w, 0, -0.62 * w],
        rightElbow: [-0.35 - 1.38 * w, 0, 0],
      };
    }
    if (p < 0.74) {
      const r = smoothstep01(0.45, 0.74, p);
      // Right arm whips high over the top (-PI) through release
      const throwArcX = THREE.MathUtils.lerp(0.95, -2.55, Math.min(1, r * 1.15)) + Math.max(0, r - 0.72) * 3.8;
      return {
        pelvisY: THREE.MathUtils.lerp(0.8, 0.85, r),
        pelvisRot: [0, THREE.MathUtils.lerp(-0.66, 0.42, r), 0],
        spineRot: [THREE.MathUtils.lerp(-0.06, 0.44, r), THREE.MathUtils.lerp(-0.56, 0.58, r), THREE.MathUtils.lerp(0.12, -0.18, r)],
        chestRot: [THREE.MathUtils.lerp(-0.06, 0.14, r), THREE.MathUtils.lerp(-0.22, 0.26, r), 0],
        headRot: [THREE.MathUtils.lerp(0.06, -0.26, r), THREE.MathUtils.lerp(0.72, -0.45, r), 0],
        leftHip: [-0.56, 0, 0.08],
        leftKnee: [THREE.MathUtils.lerp(0.7, 0.34, r), 0, 0],
        leftFoot: [-0.14, 0, 0],
        rightHip: [THREE.MathUtils.lerp(0.22, -0.32, r), 0, -0.1],
        rightKnee: [THREE.MathUtils.lerp(0.76, 0.52, r), 0, 0],
        rightFoot: [0.24, 0, 0],
        leftShoulder: [THREE.MathUtils.lerp(-1.63, 0.48, r), 0, 0.18],
        leftElbow: [THREE.MathUtils.lerp(-0.32, -1.35, r), 0, 0],
        rightShoulder: [throwArcX, 0, THREE.MathUtils.lerp(-0.62, -0.18, r)],
        rightElbow: [THREE.MathUtils.lerp(-1.73, -0.2, Math.sin(r * Math.PI * 0.85)), 0, 0],
      };
    }
    const f = smoothstep01(0.74, 1.0, p);
    return {
      pelvisY: THREE.MathUtils.lerp(0.85, 0.82, f),
      pelvisRot: [0, THREE.MathUtils.lerp(0.42, 0.14, f), 0],
      spineRot: [THREE.MathUtils.lerp(0.44, 0.28, f), THREE.MathUtils.lerp(0.58, 0.18, f), THREE.MathUtils.lerp(-0.18, 0, f)],
      chestRot: [0.08, THREE.MathUtils.lerp(0.26, 0.08, f), 0],
      headRot: [-0.22, THREE.MathUtils.lerp(-0.45, -0.12, f), 0],
      leftHip: [THREE.MathUtils.lerp(-0.56, -0.32, f), 0, 0.08],
      leftKnee: [THREE.MathUtils.lerp(0.34, 0.52, f), 0, 0],
      leftFoot: [-0.14, 0, 0],
      rightHip: [THREE.MathUtils.lerp(-0.32, -0.44, f), 0, -0.08],
      rightKnee: [THREE.MathUtils.lerp(0.52, 0.58, f), 0, 0],
      rightFoot: [0.08, 0, 0],
      leftShoulder: [THREE.MathUtils.lerp(0.48, -0.25, f), 0, 0.18],
      leftElbow: [THREE.MathUtils.lerp(-1.35, -0.82, f), 0, 0],
      rightShoulder: [THREE.MathUtils.lerp(-1.05, -0.32, f), 0, THREE.MathUtils.lerp(-0.18, 0.42, f)],
      rightElbow: [THREE.MathUtils.lerp(-0.28, -0.86, f), 0, 0],
    };
  }

  if (action === 'split_step') {
    const hop = Math.sin(p * Math.PI);
    const landAbsorb = p > 0.55 ? smoothstep01(0.55, 1.0, p) : 0;
    return {
      pelvisY: 0.79 + hop * 0.11 - landAbsorb * 0.04,
      pelvisRot: [0, 0, 0],
      spineRot: [0.28 + landAbsorb * 0.08, 0, 0],
      chestRot: [0.08, 0, 0],
      headRot: [-0.32, 0, 0],
      leftHip: [-0.36 - landAbsorb * 0.14 + hop * 0.12, 0, 0.14],
      leftKnee: [0.58 + landAbsorb * 0.2 - hop * 0.22, 0, 0],
      leftFoot: [-0.2 + hop * 0.28, 0, 0],
      rightHip: [-0.36 - landAbsorb * 0.14 + hop * 0.12, 0, -0.14],
      rightKnee: [0.58 + landAbsorb * 0.2 - hop * 0.22, 0, 0],
      rightFoot: [-0.2 + hop * 0.28, 0, 0],
      leftShoulder: [-0.42, 0, 0.22 + hop * 0.12],
      leftElbow: [-0.94, 0, 0],
      rightShoulder: [-0.42, 0, -0.22 - hop * 0.12],
      rightElbow: [-0.94, 0, 0],
    };
  }

  if (action === 'slip_ready') {
    const slot = (fielderIndex % 3) + 1;
    return computeSlipFielder5PhasePose('ready', {
      progress: p,
      lateralDir: diveDir,
      slipPosition: slot,
      elapsedTime,
    });
  }

  if (action === 'slip_catch') {
    const slot = (fielderIndex % 3) + 1;
    const slipPhase = p >= 0.68 ? 'secure' : p >= 0.25 ? 'catch' : 'react';
    return computeSlipFielder5PhasePose(slipPhase, {
      progress: p,
      lateralDir: diveDir,
      slipPosition: slot,
      elapsedTime,
    });
  }

  // Default: 'ready' — crisp athletic forward-leaning cricket crouch with wide ready base, bent knees, live weight-shift sway & open ready hands
  const sway = Math.sin(elapsedTime * 1.45 + fielderIndex * 1.7) * 0.032;
  return {
    pelvisY: 0.76 + breathe,
    pelvisRot: [0, sway * 0.45, sway * 0.38],
    spineRot: [0.38 + breathe * 1.6, sway * 0.5, -sway * 0.25],
    chestRot: [0.1, 0, 0],
    headRot: [-0.4, -sway * 0.65, 0],
    leftHip: [-0.52, 0, 0.16 + sway * 0.2],
    leftKnee: [0.82, 0, 0],
    leftFoot: [-0.3, 0, 0],
    rightHip: [-0.52, 0, -0.16 + sway * 0.2],
    rightKnee: [0.82, 0, 0],
    rightFoot: [-0.3, 0, 0],
    leftShoulder: [-0.54 + breathe * 1.2, 0, 0.22],
    leftElbow: [-1.06, 0, 0],
    rightShoulder: [-0.54 - breathe * 1.2, 0, -0.22],
    rightElbow: [-1.06, 0, 0],
  };
}

const BOWLER_FIELDING_PHASE_SET = new Set([
  ...BOWLER_FIELDING_ACTIONS,
  'field_ready',
  'field_chase',
  'field_dive_stop',
  'field_pickup',
  'field_throw',
  'jog_to_mark',
]);

/**
 * Organic multi-joint human bowler pose solver for ready stance, accelerating runup,
 * gather leap & high overarm bowling-arm wheel, follow-through deceleration,
 * active bowler-as-fielder poses (c&b, dive stop, pickup, throw, stump backup, jog back),
 * and 6 expressive aggressive wicket celebration poses.
 * Local +X arm is the bowling arm (matches engine releasePos.x = bowler.x + 0.28).
 */
export function computeBowlerPose(
  phase = 'ready',
  {
    runup = 0,
    stridePhase = null,
    armAngleRad = null,
    elapsedTime = 0,
    speedMps = null,
    celebrationStyle = null,
    celebrationRunPhase = null,
    celebrationProgress = null,
    bankAngleRad = null,
    bowlingStyle = 'fast',
    fieldingAction = null,
    actionProgress = 0,
    diveDir = 0,
    ballHeight = 0.85,
    out = null,
  } = {}
) {
  const styleRaw = String(bowlingStyle || 'fast').trim().toLowerCase();
  const isSpinStyle =
    styleRaw.includes('spin') || styleRaw.includes('off') || styleRaw.includes('leg') || styleRaw.includes('wrist');
  const isMediumStyle = !isSpinStyle && (styleRaw.includes('med') || styleRaw.includes('swing'));
  const styleJumpMult = isSpinStyle ? 0.45 : isMediumStyle ? 0.72 : 1.0;
  const styleCoilMult = isSpinStyle ? 0.68 : isMediumStyle ? 0.85 : 1.0;

  const activeCelebration =
    BOWLER_CELEBRATION_SET.has(phase)
      ? phase
      : (phase === 'celebrate' || phase === 'celebration') && BOWLER_CELEBRATION_SET.has(celebrationStyle)
        ? celebrationStyle
        : null;

  if (activeCelebration) {
    const celebStride =
      celebrationRunPhase !== null && celebrationRunPhase !== undefined && Number.isFinite(Number(celebrationRunPhase))
        ? Number(celebrationRunPhase)
        : stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase)) && Number(stridePhase) !== 0
          ? Number(stridePhase)
          : null;
    return computeBowlerRunningCelebrationPose(activeCelebration, {
      stridePhase: celebStride,
      speedMps,
      bankAngleRad,
      progress: celebrationProgress,
      elapsedTime,
    });
  }

  const resolvedFieldAction =
    typeof fieldingAction === 'string' && BOWLER_FIELDING_PHASE_SET.has(fieldingAction)
      ? fieldingAction
      : BOWLER_FIELDING_PHASE_SET.has(phase)
        ? phase
        : null;
  if (resolvedFieldAction) {
    return computeBowlerFieldingPose(resolvedFieldAction, {
      progress: actionProgress,
      stridePhase,
      speedMps: Number(speedMps) || 0,
      diveDir,
      ballHeight,
      bankAngleRad: Number(bankAngleRad) || 0,
      elapsedTime,
      bowlingStyle: isSpinStyle ? 'spin' : isMediumStyle ? 'medium' : 'fast',
      throwHand: 'left',
      out,
    });
  }

  const safeStride = Number(stridePhase) || 0;
  const safeSpeed = Number(speedMps) || 0;

  if (phase === 'ready') {
    const breathe = Math.sin(elapsedTime * 2.4) * 0.012;
    const sway = Math.sin(elapsedTime * 1.6) * 0.025;
    return {
      pelvisY: 0.87 + breathe,
      pelvisRot: [0, 0.08 + sway * 0.5, sway * 0.3],
      spineRot: [0.16, -0.06, -sway * 0.25],
      chestRot: [0.05, 0, 0],
      headRot: [-0.15, -sway * 0.4, 0],
      leftHip: [-0.2, 0, 0.06],
      leftKnee: [0.32, 0, 0],
      leftFoot: [-0.12, 0, 0],
      rightHip: [0.12, 0, -0.06],
      rightKnee: [0.22, 0, 0],
      rightFoot: [0.06, 0, 0],
      // Left (+X) bowling hand cradles ball near chest/chin while walking in
      leftShoulder: [-0.44 + breathe, 0, 0.14],
      leftElbow: [-1.18, 0, 0],
      rightShoulder: [-0.36 - breathe, 0, -0.14],
      rightElbow: [-0.92, 0, 0],
    };
  }

  if (phase === 'walk_in') {
    const s = Math.sin(safeStride);
    const c = Math.cos(safeStride);
    return {
      pelvisY: 0.875 + Math.abs(c) * 0.036,
      pelvisRot: [0, s * 0.08, -s * 0.02],
      spineRot: [0.14, -s * 0.1, 0],
      chestRot: [0.04, -s * 0.04, 0],
      headRot: [-0.12, s * 0.06, 0],
      leftHip: [-0.08 - s * 0.38, 0, 0.04],
      leftKnee: [Math.max(0.12, 0.28 - c * 0.26 + Math.max(0, -s) * 0.18), 0, 0],
      leftFoot: [s * 0.14, 0, 0],
      rightHip: [-0.08 + s * 0.38, 0, -0.04],
      rightKnee: [Math.max(0.12, 0.28 + c * 0.26 + Math.max(0, s) * 0.18), 0, 0],
      rightFoot: [-s * 0.14, 0, 0],
      // Bowling hand keeps ball tucked rhythmically near chest/waist as bowler builds momentum
      leftShoulder: [-0.34 + s * 0.26, 0, 0.12],
      leftElbow: [-1.22, 0, 0],
      rightShoulder: [-s * 0.38, 0, -0.1],
      rightElbow: [-1.04, 0, 0],
    };
  }

  if (phase === 'bound' || phase === 'gather' || phase === 'load') {
    // Athletic pre-delivery gather/load leap: chest coiled side-on, front arm high pointing at batter!
    const r = Math.max(0, Math.min(1, Number(runup) || 0.83));
    const boundT = Math.max(0, Math.min(1, (r - 0.74) / 0.18));
    const coil = Math.sin(boundT * Math.PI) * styleCoilMult;
    const jumpY = Math.sin(boundT * Math.PI) * 0.28 * styleJumpMult;
    const armPreWheel = Number.isFinite(Number(armAngleRad))
      ? -Number(armAngleRad) * 0.65
      : 0.42 - boundT * 0.95;
    return {
      pelvisY: 0.9 + jumpY,
      pelvisRot: [0, 0.52 * (0.4 + 0.6 * coil), -0.05 * coil],
      spineRot: [0.14 + boundT * 0.08, 0.48 * coil, -0.18 * coil],
      chestRot: [0.05, 0.24 * coil, -0.06 * coil],
      headRot: [-0.14, -0.52 * coil, 0.12 * coil],
      leftHip: [THREE.MathUtils.lerp(-0.48, 0.36, boundT), 0, 0.07],
      leftKnee: [THREE.MathUtils.lerp(0.88, 0.44, boundT), 0, 0],
      leftFoot: [0.18, 0, 0],
      rightHip: [THREE.MathUtils.lerp(0.42, -0.66, boundT), 0, -0.06],
      rightKnee: [THREE.MathUtils.lerp(0.72, 0.38, boundT), 0, 0],
      rightFoot: [-0.14, 0, 0],
      // Back bowling arm coils back behind hip ready to whip over the top
      leftShoulder: [armPreWheel, 0, 0.16],
      leftElbow: [-0.72 * (1 - boundT * 0.65), 0, 0],
      // Front non-bowling arm reaches high pointing squarely toward batter/target!
      rightShoulder: [-Math.PI * (0.64 + 0.18 * coil), 0, -0.16],
      rightElbow: [-0.22, 0, 0],
    };
  }

  if (phase === 'delivery' || phase === 'delivery_stride' || phase === 'release') {
    // Explosive high over-arm whippy wheel (fast/medium) or looped flighted wrist-rip release (spin)!
    const r = Math.max(0, Math.min(1, Number(runup) || 0.96));
    const delivT = Math.max(0, Math.min(1, (r - 0.88) / 0.12));
    const wheelAngle = Number.isFinite(Number(armAngleRad))
      ? -Number(armAngleRad) * 1.28 - 0.35
      : isSpinStyle
        ? -0.85 - delivT * Math.PI * 1.15
        : -1.1 - delivT * Math.PI * 1.35;
    return {
      pelvisY: THREE.MathUtils.lerp(0.92, isSpinStyle ? 0.89 : 0.86, delivT),
      pelvisRot: [0, THREE.MathUtils.lerp(0.32 * styleCoilMult, -0.26 * styleCoilMult, delivT), 0.05 * delivT],
      spineRot: [
        (isSpinStyle ? 0.16 : 0.24) + delivT * (isSpinStyle ? 0.14 : 0.24),
        THREE.MathUtils.lerp(0.28 * styleCoilMult, -0.44 * styleCoilMult, delivT),
        THREE.MathUtils.lerp(-0.14, 0.12, delivT),
      ],
      chestRot: [0.08, THREE.MathUtils.lerp(0.16 * styleCoilMult, -0.22 * styleCoilMult, delivT), 0],
      headRot: [isSpinStyle ? -0.16 : -0.24, THREE.MathUtils.lerp(-0.28 * styleCoilMult, 0.34 * styleCoilMult, delivT), 0],
      // Back leg drives powerfully forward after release
      leftHip: [THREE.MathUtils.lerp(0.46, -0.28, delivT), 0, 0.06],
      leftKnee: [THREE.MathUtils.lerp(0.58, 0.72, delivT), 0, 0],
      leftFoot: [0.22, 0, 0],
      // Braced front leg absorbs impact at popping crease
      rightHip: [isSpinStyle ? -0.46 : -0.62, 0, -0.05],
      rightKnee: [THREE.MathUtils.lerp(0.14, 0.24, delivT), 0, 0],
      rightFoot: [-0.12, 0, 0],
      // High straight legal bowling arm brushing the ear at +X!
      leftShoulder: [wheelAngle, 0, isSpinStyle ? 0.14 : 0.06],
      leftElbow: [isSpinStyle ? -0.18 : -0.08, 0, 0],
      // Front non-bowling arm pulls explosively down into the ribs
      rightShoulder: [THREE.MathUtils.lerp(-0.85, 0.58, delivT), 0, -0.14],
      rightElbow: [THREE.MathUtils.lerp(-0.45, -1.28, delivT), 0, 0],
    };
  }

  if (phase === 'recovery') {
    return computeBowler8PhasePose(0.95, {
      style: isSpinStyle ? 'spin' : isMediumStyle ? 'medium' : 'fast',
      stridePhase: safeStride,
      elapsedTime,
    });
  }

  if (phase === 'runup') {
    const r = Math.max(0, Math.min(1, Number(runup) || 0));
    const gatherT = r > 0.68 ? (r - 0.68) / 0.32 : 0;
    const s = Math.sin(safeStride);
    const c = Math.cos(safeStride);
    const accel = 0.55 + Math.min(1, r / 0.68) * 0.55;

    if (gatherT > 0) {
      const jumpY = Math.sin(gatherT * Math.PI) * 0.26;
      const wheelAngle = Number.isFinite(Number(armAngleRad))
        ? -Number(armAngleRad) * 1.28 - 0.35
        : -0.4 - gatherT * Math.PI * 1.65;
      const coil = Math.sin(gatherT * Math.PI);
      return {
        pelvisY: 0.89 + jumpY,
        pelvisRot: [0, 0.42 * coil, 0],
        spineRot: [0.16 + gatherT * 0.26, 0.38 * coil - gatherT * 0.52, -0.14 * coil],
        chestRot: [0.06, 0.18 * coil - gatherT * 0.24, 0],
        headRot: [-0.2, -0.42 * coil + gatherT * 0.38, 0],
        leftHip: [THREE.MathUtils.lerp(-0.52, 0.38, gatherT), 0, 0.06],
        leftKnee: [THREE.MathUtils.lerp(0.86, 0.26, gatherT), 0, 0],
        leftFoot: [0.15, 0, 0],
        rightHip: [THREE.MathUtils.lerp(0.48, -0.62, gatherT), 0, -0.06],
        rightKnee: [THREE.MathUtils.lerp(0.68, 0.32, gatherT), 0, 0],
        rightFoot: [-0.12, 0, 0],
        // High straight legal bowling arm wheeling cleanly over the top at +X!
        leftShoulder: [wheelAngle, 0, 0.12],
        leftElbow: [-0.08, 0, 0],
        // Front non-bowling arm reaches high toward target then pulls powerfully down into ribs
        rightShoulder: [-Math.PI * 0.78 * Math.sin(gatherT * Math.PI * 0.88) + gatherT * 0.45, 0, -0.14],
        rightElbow: [-0.32 - gatherT * 0.85, 0, 0],
      };
    }

    return {
      pelvisY: 0.87 + Math.abs(c) * 0.08 * accel,
      pelvisRot: [0, s * 0.14 * accel, 0],
      spineRot: [0.26 * accel, -s * 0.22 * accel, 0],
      chestRot: [0.06, -s * 0.08 * accel, 0],
      headRot: [-0.22 * accel, s * 0.12 * accel, 0],
      leftHip: [-0.14 - s * 0.76 * accel, 0, 0.04],
      leftKnee: [Math.max(0.14, (0.52 - c * 0.58 + Math.max(0, -s) * 0.4) * accel), 0, 0],
      leftFoot: [s * 0.24 * accel, 0, 0],
      rightHip: [-0.14 + s * 0.76 * accel, 0, -0.04],
      rightKnee: [Math.max(0.14, (0.52 + c * 0.58 + Math.max(0, s) * 0.4) * accel), 0, 0],
      rightFoot: [-s * 0.24 * accel, 0, 0],
      // Natural opposite-arm sprint pump during runup
      leftShoulder: [s * 0.72 * accel - 0.12, 0, 0.1],
      leftElbow: [-1.25, 0, 0],
      rightShoulder: [-s * 0.72 * accel, 0, -0.1],
      rightElbow: [-1.32, 0, 0],
    };
  }

  // Decelerating athletic follow-through strides down the pitch
  const decelFactor = Math.max(0, Math.min(1, safeSpeed / 5.0));
  const s = Math.sin(safeStride) * decelFactor;
  const c = Math.cos(safeStride) * decelFactor;
  return {
    pelvisY: 0.85 + Math.abs(c) * 0.045,
    pelvisRot: [0, -0.18 + s * 0.12, 0],
    spineRot: [0.24 + decelFactor * 0.06, -0.24 - s * 0.16, 0],
    chestRot: [0.06, -0.08 - s * 0.06, 0],
    headRot: [-0.22, 0.24 + s * 0.08, 0],
    leftHip: [-0.28 - s * 0.48, 0, 0.06],
    leftKnee: [Math.max(0.18, 0.42 - c * 0.34), 0, 0],
    leftFoot: [-0.14 + s * 0.16, 0, 0],
    rightHip: [0.16 + s * 0.48, 0, -0.06],
    rightKnee: [Math.max(0.18, 0.28 + c * 0.34), 0, 0],
    rightFoot: [0.1 - s * 0.16, 0, 0],
    leftShoulder: [-0.55 + s * 0.48, 0, -0.22 * (1 - decelFactor * 0.5)],
    leftElbow: [-0.52 - decelFactor * 0.45, 0, 0],
    rightShoulder: [0.28 - s * 0.48, 0, -0.14],
    rightElbow: [-0.96, 0, 0],
  };
}

/**
 * Computes clamped local head/helmet Euler rotation [pitch, yaw, roll] so the batsman's
 * front-facing eyes (-Z) smoothly lock onto `target` (bowler hand -> incoming ball -> shot -> keeper).
 */
export function computeBatterHeadLookRotation(
  headWorldPos,
  target,
  parentYaw = 0,
  parentPitch = 0,
  parentRoll = 0
) {
  if (!target || !Number.isFinite(Number(target.x)) || !Number.isFinite(Number(target.z))) {
    return [-parentPitch * 0.55, -parentYaw * 0.72, -parentRoll * 0.5];
  }
  const hx = Number(headWorldPos?.x) || BASE_BATTER_X;
  const hy = Number(headWorldPos?.y) || 1.62;
  const hz = Number(headWorldPos?.z) || POPPING_CREASE_Z;
  const dx = Number(target.x) - hx;
  const dy = (Number(target.y) || 1.0) - hy;
  const dz = Number(target.z) - hz;
  const horiz = Math.max(0.25, Math.hypot(dx, dz));
  // Local -Z is forward on batterHead: rotating around +Y by -atan2(dx, -dz) aims -Z at (dx, dz)
  const worldYaw = -Math.atan2(dx, -dz);
  const worldPitch = Math.atan2(dy, horiz);
  return [
    THREE.MathUtils.clamp(worldPitch - parentPitch, -0.44, 0.38),
    THREE.MathUtils.clamp(worldYaw - parentYaw, -1.12, 1.12),
    THREE.MathUtils.clamp(-parentRoll * 0.92, -0.54, 0.54),
  ];
}

/**
 * Real-time international batsman stance, trigger press & flight reflex pose solver.
 * Side-on biomechanical frame: chest faces +X, front leg/shoulder at -Z, back leg/shoulder at +Z.
 * Covers all 10 reflex states: guard, trigger, forward_press, back_foot_set,
 * yorker_dig, bouncer_duck, beaten_flinch, edge_check, stroke_play, follow_hold.
 */
export function computeBatterReflexPose(
  reflexPose = 'guard',
  {
    triggerProgress = 0,
    backliftFactor = 0,
    weightTransfer = 0,
    footworkStrideM = 0,
    stanceTapPhase = 0,
    aimDirectionDeg = 0,
    loft = false,
    shotIntent = null,
    elapsedTime = 0,
    lastSwingOpts = null,
    creaseOffsetX = 0,
    lastMoveDir = 0,
    shuffleTimerSec = 0,
    out = null,
  } = {}
) {
  const creaseX = Math.max(BATTER_CREASE_MIN_X, Math.min(BATTER_CREASE_MAX_X, Number(creaseOffsetX) || 0));
  const resolvedIntent = typeof shotIntent === 'string' ? shotIntent : loft ? 'loft' : 'ground';
  const isLoftIntent = Boolean(loft || resolvedIntent === 'loft');

  if (reflexPose === 'follow_hold') {
    const swingFinish = computeBatterSwingPose(
      0.94,
      lastSwingOpts
        ? { creaseOffsetX: creaseX, ...lastSwingOpts }
        : { shotStyle: 'drive', directionDeg: aimDirectionDeg, loft: isLoftIntent, creaseOffsetX: creaseX }
    );
    return {
      ...swingFinish,
      pelvisY: 0.862 + swingFinish.pelvisDipY,
    };
  }

  return computeProBattingStancePose(reflexPose, {
    triggerProgress,
    backliftFactor,
    weightTransfer,
    footworkStrideM,
    stanceTapPhase,
    aimDirectionDeg,
    loft: isLoftIntent,
    shotIntent: resolvedIntent,
    elapsedTime,
    creaseOffsetX: creaseX,
    lastMoveDir,
    shuffleTimerSec,
    baseBatterX: BASE_BATTER_X,
    poppingCreaseZ: POPPING_CREASE_Z,
    out,
  });
}

/**
 * Pure human biomechanical pose solver for the articulated Wicketkeeper behind the stumps.
 * Local forward = +Z (rig rotated Math.PI around Y so local +Z faces world -Z down pitch!).
 * Local +X = left side (maps to world -X leg side), Local -X = right side (maps to world +X off side).
 */
export function computeWicketkeeperPose(
  action = 'crouch',
  {
    actionProgress = 0,
    gloveY = 0.72,
    elapsedTime = 0,
    lateralDir = 0,
    celebrationStyle = null,
    stridePhase = null,
    speedMps = null,
  } = {}
) {
  const p = Math.max(0, Math.min(1, Number(actionProgress) || 0));
  const gy = Math.max(0.45, Math.min(1.85, Number(gloveY) || 0.72));
  const heightNorm = Math.max(0, Math.min(1, (gy - 0.55) / 1.1));
  const breathe = Math.sin(elapsedTime * 2.8) * 0.01;
  const lat = Number.isFinite(Number(lateralDir)) ? Math.max(-1, Math.min(1, Number(lateralDir))) : 0;

  if (action === 'celebrate_run') {
    return computeTeamFielderCelebrationPose(celebrationStyle || 'fist_pump', p, {
      isRunningIn: true,
      roleIndex: 0,
      isKeeper: true,
      stridePhase,
      speedMps: speedMps > 0.2 ? speedMps : 5.0,
      elapsedTime,
    });
  }

  if (action === 'celebrate' && celebrationStyle) {
    return computeTeamFielderCelebrationPose(celebrationStyle, p, {
      isRunningIn: false,
      roleIndex: 0,
      isKeeper: true,
      stridePhase,
      speedMps,
      elapsedTime,
    });
  }

  if (action === 'celebrate' || action === 'react' || action === 'catch' || action === 'secure') {
    return computeWicketkeeper5PhasePose(action, {
      progress: p,
      lateralDir: lat,
      ballHeight: gy,
      elapsedTime,
    });
  }

  if (action === 'appeal') {
    const hop = Math.abs(Math.sin(p * Math.PI * 2)) * 0.14;
    return {
      pelvisY: 0.88 + hop,
      pelvisRot: [0, 0, 0],
      spineRot: [-0.08, 0, 0],
      chestRot: [-0.06, 0, 0],
      headRot: [-0.24, 0, 0],
      leftHip: [-0.14 - hop * 0.7, 0, 0.12],
      leftKnee: [0.24 + hop * 1.1, 0, 0],
      leftFoot: [0.06, 0, 0],
      rightHip: [-0.14 - hop * 0.7, 0, -0.12],
      rightKnee: [0.24 + hop * 1.1, 0, 0],
      rightFoot: [0.06, 0, 0],
      leftShoulder: [-2.68, 0, 0.34],
      leftElbow: [-0.34, 0, 0],
      rightShoulder: [-2.68, 0, -0.34],
      rightElbow: [-0.34, 0, 0],
    };
  }

  if (action === 'dive_left' || action === 'dive_right') {
    // dive_left = world -X = local +X; dive_right = world +X = local -X
    const dir = action === 'dive_left' ? 1 : -1;
    const ext = p < 0.65 ? smoothstep01(0, 0.65, p) : 1 - smoothstep01(0.65, 1, p) * 0.25;
    return {
      pelvisY: THREE.MathUtils.lerp(0.66, 0.42, ext),
      pelvisRot: [0, -dir * 0.18 * ext, -dir * 0.74 * ext],
      spineRot: [0.26, -dir * 0.14 * ext, -dir * 0.24 * ext],
      chestRot: [0.08, 0, 0],
      headRot: [-0.24, dir * 0.28 * ext, dir * 0.42 * ext],
      leftHip: [-0.36 - (dir > 0 ? 0.35 * ext : 0), 0, 0.24 + 0.18 * ext],
      leftKnee: [0.68, 0, 0],
      leftFoot: [-0.2, 0, 0],
      rightHip: [-0.36 - (dir < 0 ? 0.35 * ext : 0), 0, -0.24 - 0.18 * ext],
      rightKnee: [0.68, 0, 0],
      rightFoot: [-0.2, 0, 0],
      leftShoulder: [-1.45 - 0.55 * ext, 0, dir * 0.42 * ext],
      leftElbow: [-0.38, 0, 0],
      rightShoulder: [-1.45 - 0.55 * ext, 0, dir * 0.42 * ext],
      rightElbow: [-0.38, 0, 0],
    };
  }

  if (action === 'gather') {
    const meetT = smoothstep01(0, 0.42, p);
    const cushionT = smoothstep01(0.42, 1.0, p);
    const baseY = THREE.MathUtils.lerp(0.62, 0.84, heightNorm);
    const armReachX = THREE.MathUtils.lerp(-0.92, -1.78, heightNorm);
    return {
      pelvisY: THREE.MathUtils.lerp(baseY, baseY - 0.07, cushionT),
      pelvisRot: [0, 0, 0],
      spineRot: [THREE.MathUtils.lerp(0.36 - heightNorm * 0.26, 0.24, cushionT), 0, 0],
      chestRot: [0.08, 0, 0],
      headRot: [THREE.MathUtils.lerp(-0.34, -0.14, cushionT), 0, 0],
      leftHip: [THREE.MathUtils.lerp(-0.72, -0.44, heightNorm), 0, 0.22],
      leftKnee: [THREE.MathUtils.lerp(1.06, 0.62, heightNorm), 0, 0],
      leftFoot: [-0.26, 0, 0],
      rightHip: [THREE.MathUtils.lerp(-0.72, -0.44, heightNorm), 0, -0.22],
      rightKnee: [THREE.MathUtils.lerp(1.06, 0.62, heightNorm), 0, 0],
      rightFoot: [-0.26, 0, 0],
      // Cup both oversized keeping gloves together at arrival height then cushion softly toward chest
      leftShoulder: [THREE.MathUtils.lerp(armReachX * meetT - 0.45 * (1 - meetT), -0.82, cushionT), 0, -0.24],
      leftElbow: [THREE.MathUtils.lerp(-0.62, -1.52, cushionT), 0, 0],
      rightShoulder: [THREE.MathUtils.lerp(armReachX * meetT - 0.45 * (1 - meetT), -0.82, cushionT), 0, 0.24],
      rightElbow: [THREE.MathUtils.lerp(-0.62, -1.52, cushionT), 0, 0],
    };
  }

  if (action === 'rise') {
    const riseBlend = Math.max(0.25, Math.min(1, p * 0.65 + heightNorm * 0.65));
    return {
      pelvisY: THREE.MathUtils.lerp(0.56, 0.84, riseBlend),
      pelvisRot: [0, 0, 0],
      spineRot: [THREE.MathUtils.lerp(0.58, 0.22, riseBlend), 0, 0],
      chestRot: [THREE.MathUtils.lerp(0.14, 0.06, riseBlend), 0, 0],
      headRot: [THREE.MathUtils.lerp(-0.54, -0.22, riseBlend), 0, 0],
      leftHip: [THREE.MathUtils.lerp(-0.92, -0.42, riseBlend), 0, 0.24],
      leftKnee: [THREE.MathUtils.lerp(1.28, 0.62, riseBlend), 0, 0],
      leftFoot: [THREE.MathUtils.lerp(-0.34, -0.18, riseBlend), 0, 0],
      rightHip: [THREE.MathUtils.lerp(-0.92, -0.42, riseBlend), 0, -0.24],
      rightKnee: [THREE.MathUtils.lerp(1.28, 0.62, riseBlend), 0, 0],
      rightFoot: [THREE.MathUtils.lerp(-0.34, -0.18, riseBlend), 0, 0],
      leftShoulder: [THREE.MathUtils.lerp(-0.76, -1.42, riseBlend), 0, -0.18],
      leftElbow: [THREE.MathUtils.lerp(-0.88, -0.72, riseBlend), 0, 0],
      rightShoulder: [THREE.MathUtils.lerp(-0.76, -1.42, riseBlend), 0, 0.18],
      rightElbow: [THREE.MathUtils.lerp(-0.88, -0.72, riseBlend), 0, 0],
    };
  }

  // Default: 'crouch' — iconic deep athletic wicketkeeper crouch with live breathing, subtle sway & cupped gloves
  const sway = Math.sin(elapsedTime * 1.8) * 0.025;
  return {
    pelvisY: 0.54 + breathe,
    pelvisRot: [0, sway * 0.3, sway * 0.45],
    spineRot: [0.62 + breathe * 1.3, 0, -sway * 0.25],
    chestRot: [0.14, 0, 0],
    headRot: [-0.58, -sway * 0.35, 0],
    leftHip: [-0.96, 0, 0.28],
    leftKnee: [1.34, 0, 0],
    leftFoot: [-0.36, 0, 0],
    rightHip: [-0.96, 0, -0.28],
    rightKnee: [1.34, 0, 0],
    rightFoot: [-0.36, 0, 0],
    leftShoulder: [-0.8 + breathe * 1.4, 0, -0.18],
    leftElbow: [-0.96, 0, 0],
    rightShoulder: [-0.8 + breathe * 1.4, 0, 0.18],
    rightElbow: [-0.96, 0, 0],
  };
}

function createSoftContactShadowTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  let ctx = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return null;
  // Multi-stop Gaussian penumbra + tight contact-AO umbra for soft grounded ambient occlusion
  const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 60);
  grad.addColorStop(0, 'rgba(5, 9, 8, 0.92)');
  grad.addColorStop(0.24, 'rgba(6, 11, 9, 0.68)');
  grad.addColorStop(0.52, 'rgba(8, 12, 10, 0.32)');
  grad.addColorStop(0.78, 'rgba(8, 12, 10, 0.08)');
  grad.addColorStop(1, 'rgba(8, 12, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSculptedBatBladeGeometry() {
  // Single clean authentic English willow cricket bat blade (~11.8cm wide, crisp flat hitting face,
  // smooth low-profile central spine ridge — zero stacked bevel bands or slab look!)
  const halfW = 0.059;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0.016);
  shape.lineTo(halfW, 0.016);
  shape.quadraticCurveTo(halfW + 0.003, 0.016, halfW + 0.003, 0.008);
  shape.lineTo(halfW, -0.011);
  shape.quadraticCurveTo(0.026, -0.032, 0.006, -0.039);
  shape.quadraticCurveTo(0, -0.041, -0.006, -0.039);
  shape.quadraticCurveTo(-0.026, -0.032, -halfW, -0.011);
  shape.lineTo(-(halfW + 0.003), 0.008);
  shape.quadraticCurveTo(-(halfW + 0.003), 0.016, -halfW, 0.016);

  const bladeHeight = 0.73;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bladeHeight,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0025,
    bevelSegments: 1,
    steps: 2,
  });

  // Rotate so extrusion axis +Z becomes vertical +Y (0 at toe, bladeHeight at shoulder)
  geo.rotateX(-Math.PI / 2);

  // Smooth continuous shoulder taper into cane handle splice & subtle sweet-spot swell
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const normY = Math.max(0, Math.min(1, y / bladeHeight));

    if (normY > 0.78) {
      const shoulderT = (normY - 0.78) / 0.22;
      x *= 1 - shoulderT * shoulderT * 0.56;
      if (z > 0) z *= 1 - shoulderT * 0.34;
    }
    if (z > 0) {
      const belly = Math.exp(-Math.pow((normY - 0.33) / 0.32, 2));
      z *= 0.88 + belly * 0.22;
    }

    pos.setXYZ(i, x, y, z);
    uvs[i * 2] = Math.max(0, Math.min(1, (x + halfW + 0.004) / ((halfW + 0.004) * 2)));
    uvs[i * 2 + 1] = normY;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export class WorldCricketLeague3DScene {
  constructor(
    container,
    {
      isDark = false,
      playerTeam = null,
      opponentTeam = null,
      cameraMode = 'behind',
      pitchId = 'balanced',
      mode = 'blitz',
      rendererFactory = null,
    } = {}
  ) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.cameraMode = normalizeCameraMode(cameraMode);
    this.disposed = false;
    this._isOffscreen = false;
    this._isPaused = false;
    this.rafId = null;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.elapsedTime = 0;

    this.playerColors = normalizeTeamColors(playerTeam, 0x1b5fd1, 0xf58220);
    this.opponentColors = normalizeTeamColors(opponentTeam, 0xd4a017, 0x146b3a);
    this._playerTeamKey = playerTeam?.id || 'ind';
    this._opponentTeamKey = opponentTeam?.id || 'aus';
    this._playerTeamName = playerTeam?.name || 'India';
    this._playerTeamCode = playerTeam?.code || 'IND';
    this._opponentTeamCode = opponentTeam?.code || 'AUS';
    this._pitchId = getPitchSurfaceVisuals(pitchId, this.isDark).id;
    this._pitchConfig = null;
    this._matchMode = String(mode || 'blitz').trim().toLowerCase();
    this.isTestWhitesMode = this._matchMode === 'test_series';
    this._activeBatter = null;
    this._activeBatterSig = '';
    this._lastLiveFacingBatter = null;
    this._batterHandednessSign = 1;
    this._wasBatterWalkInActive = false;
    this.activeBatterJerseyNumber = '10';
    this._batterJerseyCache = new Map();
    const initPitchVisuals = getPitchSurfaceVisuals(this._pitchId, this.isDark);
    this._pitchTargetColor = new THREE.Color(initPitchVisuals.colorHex);
    this._pitchTargetRoughness = initPitchVisuals.roughness;
    this._bowlerInitialized = false;
    this._wasUserBowling = false;
    this._preBowlingCameraMode = null;

    this.simState = null;
    this.particles = [];
    this.hawkEyeMesh = null;
    this.hawkEyePointCount = 0;
    this.drsTubeMesh = null;
    this._lastDrsReviewSig = '';
    this.envRenderTarget = null;
    this._envTargets = { light: null, dark: null };
    this.planarReflectionRig = null;
    this.postProcess = null;
    this.floodlightBeams = null;
    this.daySunShafts = null;
    this.ambientMotesPoints = null;
    this.ambientMotesMat = null;
    this.confettiInstanced = null;
    this._confettiData = [];
    this._confettiActive = false;
    this._dustSpritePool = [];
    this._sparkSpritePool = [];
    this._dustSpriteCursor = 0;
    this._sparkSpriteCursor = 0;
    this._fireworkTrailAccum = 0;
    this._batBlurSlices = Array.from({ length: 7 }, () => ({
      toe: new THREE.Vector3(),
      shoulder: new THREE.Vector3(),
    }));
    this._batBlurSliceCount = 0;
    this._prevBallPos = new THREE.Vector3();
    this._hasPrevBallPos = false;
    this._tmpBallVel = new THREE.Vector3();
    this._tmpBallQuat = new THREE.Quaternion();
    this._tmpBatToeWorld = new THREE.Vector3();
    this._tmpBatShoulderWorld = new THREE.Vector3();
    this._yAxis = new THREE.Vector3(0, 1, 0);
    this._lastBounceBallKey = '';
    this._lastImpactKey = '';
    this._lastSwingKey = '';
    this._lastBowledKey = '';
    this._lastFireworksKey = '';
    this._lastDramaFireworksId = 0;
    this._lastCrowdWaveId = 0;
    this._lastCrowdWaveKey = '';
    this._lastFlashKey = '';
    this._lastJumboKey = '';
    this._lastKeeperTakeKey = '';
    this._followDollySign = 1;
    this._flightTrailPoints = [];
    this._crowdExcitement = 0.12;
    this._crowdMood = 'calm';
    this._crowdSlump = 0;
    this._crowdWaveTimer = 0;
    this._crowdWaveDuration = 2.6;
    this._crowdUpdateAccumSec = 0;
    this._crowdMatricesDirty = true;
    this._tmpCrowdDummy = new THREE.Object3D();
    this._crowdDummy = this._tmpCrowdDummy;
    this._tmpCamTargetPos = new THREE.Vector3();
    this._tmpCamTargetLook = new THREE.Vector3();
    this._tmpMatrix = new THREE.Matrix4();
    this._tmpSweetOffset = new THREE.Vector3();
    this._tmpSweetEuler = new THREE.Euler();
    this._tmpColor = new THREE.Color();
    this._tmpRibbonVec = new THREE.Vector3();
    this._tmpCanonicalContact = { x: 0, y: 0, z: 0 };
    this._tmpHeadOrigin = { x: 0, y: 0, z: 0 };
    this._themePalette = getCricketThemePalette(this.isDark);
    this.boundaryRibbonTex = null;
    this.ledFasciaTex = null;
    this._activeLedEventKind = null;
    this._wasBatterWalkOffActive = false;
    this._prevEngineSwinging = false;
    this._prevSwingProgress = 0;
    this._needsDeliverySnap = false;
    this._lastFrameDt = 1 / 60;
    this._skinnedRigGeos = null;
    this._reusableBowlerPose = createReusableHumanPose();
    this._reusableBatterPose = createReusableBatterPose();
    this._bigLedSkippedBallKey = '';
    this._bigLedState = { active: false, phase: null, event: null, zoomT: 0 };
    this._prevCamZoneTag = 'main';
    this._ledZoomScale = 1.0;
    this._ledZoomPulse = 0.0;
    this._lastJumboAnimSec = 0;
    this._bowlerDiveDustKey = '';

    // Animation transient state
    this.swingAnim = {
      active: false,
      timer: 0,
      duration: 0.58,
      directionDeg: 0,
      loft: false,
      shotStyle: 'drive',
      exactShotId: null,
      pitchLength: 'good',
      isFrontFoot: null,
      isShadowSwing: false,
      isCheckSwing: false,
      creaseOffsetX: 0,
      contactPoint: null,
      contactQuality: null,
      contactSnapped: false,
      hitstopTimer: 0,
      visualProgress: 0,
      blendElapsed: 0,
    };
    this._cameraDirectorMode = 'main';
    this._replaySkippedBallKey = '';
    this._highlightBuffer = Array.from({ length: 48 }, () => ({ x: 0, y: 0.72, z: POPPING_CREASE_Z }));
    this._highlightHead = 0;
    this._highlightCount = 0;
    this._highlightReplayState = {
      active: false,
      kind: null,
      elapsedSec: 0,
      durationSec: 2.2,
      progress: 0,
      skippable: true,
      frame: { x: 0, y: 0.72, z: POPPING_CREASE_Z },
    };
    this.impactPunchTimer = 0;
    this.impactZoomTimer = 0;
    this.cameraShakeTimer = 0;
    this.cameraShakeDuration = 0.22;
    this.cameraShakeIntensity = 0;
    this.wicketFlashTimer = 0;
    this.ballInPlayTime = 0;
    this.stadiumFlash = {
      active: false,
      timer: 0,
      duration: 1.65,
      hex: 0xf5b841,
      type: null,
    };
    this._wicketReplayState = {
      active: false,
      isDeliveryReplay: false,
      wasDeliveryReplay: false,
      stage: null,
      progress: 0,
      elapsedSec: 0,
      frame: null,
      prevBallKey: '',
    };
    this._replaySampleScratch = createReplaySampleContainer();
    this._tmpReplayHeadTarget = { x: 0, y: 0.9, z: 0 };
    this._replayPlantEmitted = false;
    this._replayBounceEmitted = false;
    this._replayEdgeSparkEmitted = false;
    this._bowlerCelebElapsed = 0;
    this._bowlerCelebStartX = 0.34;
    this._bowlerCelebStartZ = -7.6;
    this._bowlerCelebDustAccum = 0;
    this.bowledAnim = {
      active: false,
      timer: 0,
      pieces: [],
    };
    this.currentCamPos = new THREE.Vector3();
    this.currentCamLook = new THREE.Vector3();

    this.scene = new THREE.Scene();

    const width = Math.max(container?.clientWidth || 640, 260);
    const height = Math.max(container?.clientHeight || 420, 240);
    this._camFraming = computeCricketCameraFraming(width / height, this.cameraMode);
    this._targetFov = this._camFraming.fov;

    this.camera = new THREE.PerspectiveCamera(this._camFraming.fov, width / height, 0.1, 420);
    this.currentCamPos.set(...this._camFraming.position);
    this.currentCamLook.set(...this._camFraming.lookAt);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);

    const rendererOpts = {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    };
    this.renderer =
      typeof rendererFactory === 'function'
        ? rendererFactory(rendererOpts)
        : new THREE.WebGLRenderer(rendererOpts);

    this.renderer.setPixelRatio(
      computeAdaptivePixelRatio(
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        width
      )
    );
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = getCricketThemePalette(this.isDark).exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = this.renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.setAttribute('data-testid', 'world-cricket-webgl-canvas');
    container.appendChild(dom);

    const initDpr = computeAdaptivePixelRatio(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      width
    );
    this.postProcess = new CricketBroadcastPostProcess(
      this.renderer,
      width,
      height,
      { isDark: this.isDark, pixelRatio: initDpr }
    );

    this._initTextures();
    this._setupEnvironmentIBL();
    this._setupLighting();
    this._buildSkyAndStadium();
    this._buildPitchAndCrease();
    this._buildWickets();
    this._buildHeroBat();
    this._buildCricketBall();
    this._buildBowler();
    this._buildUmpire();
    this._buildWicketkeeper();
    this._buildFielders();
    this._buildVfxHelpers();

    this._applyTheme(this.isDark);
    this._applyTeamColors();
    this._update(0.001);
    this._renderFrame();
    this._bindObservers();
    this._startLoop();
  }

  getCameraMode() {
    return this.cameraMode;
  }

  getCameraDirectorState() {
    const wicketActive = Boolean(
      this._wicketReplayState?.active && this._wicketReplayState?.stage !== 'live_celebration'
    );
    const highlightActive = Boolean(this._highlightReplayState?.active);
    const replayActive = wicketActive || highlightActive;
    const replayKind = wicketActive
      ? String(this.simState?.wicketReplay?.dismissalType || 'wicket').toLowerCase()
      : highlightActive
        ? this._highlightReplayState.kind || 'six'
        : null;
    const replayProgress = wicketActive
      ? Number(this._wicketReplayState.progress) || 0
      : highlightActive
        ? Number(this._highlightReplayState.progress) || 0
        : 0;
    const bigLed = this._bigLedState || { active: false, phase: null, event: null, zoomT: 0 };
    return {
      mode: this._cameraDirectorMode || 'main',
      cameraMode: this.cameraMode,
      replayActive,
      replayKind,
      replaySkippable: replayActive || Boolean(bigLed.active),
      replayProgress,
      bigLedActive: Boolean(bigLed.active),
      bigLedPhase: bigLed.phase || null,
      bigLedEvent: bigLed.event || null,
      bigLedZoomT: Number(bigLed.zoomT) || 0,
    };
  }

  triggerHighlightReplay(kind = 'six', durationSec = 2.2) {
    if (this.disposed) return false;
    const safeKind = String(kind || 'six').trim().toLowerCase();
    const safeDur = Math.max(0.8, Math.min(4.0, Number(durationSec) || 2.2));
    this._highlightReplayState.active = true;
    this._highlightReplayState.kind = safeKind;
    this._highlightReplayState.elapsedSec = 0;
    this._highlightReplayState.durationSec = safeDur;
    this._highlightReplayState.progress = 0;
    this._cameraDirectorMode = 'replay';
    return true;
  }

  skipReplay() {
    const ballKey = `${this.simState?.ballsBowled ?? 0}:${this.simState?.delivery?.ballNumber ?? 0}`;
    this._replaySkippedBallKey = ballKey;
    this._bigLedSkippedBallKey = ballKey;
    const wasActive = Boolean(
      this._highlightReplayState?.active ||
        this._wicketReplayState?.active ||
        this._bigLedState?.active
    );
    if (this._bigLedState) {
      this._bigLedState.active = false;
      this._bigLedState.phase = null;
      this._bigLedState.event = null;
      this._bigLedState.zoomT = 0;
    }
    if (this._highlightReplayState) {
      this._highlightReplayState.active = false;
      this._highlightReplayState.kind = null;
      this._highlightReplayState.elapsedSec = 0;
      this._highlightReplayState.progress = 0;
    }
    if (this._wicketReplayState) {
      this._wicketReplayState.active = false;
      this._wicketReplayState.isDeliveryReplay = false;
      this._wicketReplayState.wasDeliveryReplay = false;
      this._wicketReplayState.frame = null;
      this._wicketReplayState.progress = 0;
      this._wicketReplayState.elapsedSec = 0;
      this._wicketReplayState.stage = null;
    }
    if (this._cameraDirectorMode === 'replay') {
      this._cameraDirectorMode = 'main';
    }
    this.postProcess?.resetCameraHistory?.();
    return wasActive;
  }

  setCameraMode(mode) {
    const next = normalizeCameraMode(mode);
    this.cameraMode = next;
    const aspect = this.camera?.aspect || 1;
    this._camFraming = computeCricketCameraFraming(aspect, this.cameraMode);
    this._targetFov = this._camFraming.fov;
    this._needsDeliverySnap = false;
    this.currentCamPos.set(...this._camFraming.position);
    this.currentCamLook.set(...this._camFraming.lookAt);
    if (this.camera) {
      this.camera.fov = this._camFraming.fov;
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentCamLook);
      this.camera.updateProjectionMatrix();
    }
    if (this.batterSightscreenGroup) {
      this.batterSightscreenGroup.visible = this.cameraMode === 'behind';
    }
    this.postProcess?.resetCameraHistory?.();
    this._renderFrame();
  }

  _renderFrame() {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return;
    if (this.planarReflectionRig) {
      this.planarReflectionRig.update(this.renderer, this.scene, this.camera);
    }
    if (this.postProcess?.isEnabled()) {
      this.postProcess.render(this.scene, this.camera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _initTextures() {
    const boundaryRepX = computeLedRibbonRepeatX(75.5, 1.28, 1024, 128);
    const fasciaRepX = computeLedRibbonRepeatX(95.2, 1.75, 1024, 128);
    this._textures = {
      pitch: createPitchTextures(),
      outfieldLight: createOutfieldTextures(false),
      outfieldDark: createOutfieldTextures(true),
      willow: createWillowBatTextures(),
      ballLight: createCricketBallTextures(false),
      ballDark: createCricketBallTextures(true),
      stump: createAshStumpTextures(),
      boundaryLight: createBoundaryRibbonTexture(false, boundaryRepX),
      boundaryDark: createBoundaryRibbonTexture(true, boundaryRepX),
      crowdLight: createStadiumCrowdTexture(false),
      crowdDark: createStadiumCrowdTexture(true),
      fasciaLight: createLedFasciaTexture(false, fasciaRepX),
      fasciaDark: createLedFasciaTexture(true, fasciaRepX),
      ledEventsLight: createLedEventBannerSet({
        isDark: false,
        boundaryRepeatX: boundaryRepX,
        fasciaRepeatX: fasciaRepX,
      }),
      ledEventsDark: createLedEventBannerSet({
        isDark: true,
        boundaryRepeatX: boundaryRepX,
        fasciaRepeatX: fasciaRepX,
      }),
      floodHeadLight: createFloodlightHeadTexture(false),
      floodHeadDark: createFloodlightHeadTexture(true),
      skyLight: createSkyDomeTexture(false),
      skyDark: createSkyDomeTexture(true),
      glow: createFloodlightGlowTexture(),
      hawkEyeFade: createHawkEyeFadeTexture(),
      jumboLive: createJumbotronTexture(this.isDark, null),
      batterJersey: this._getCachedBatterJerseyTexture(
        this.playerColors.primary,
        this.playerColors.accent,
        '10',
        this._playerTeamName,
        this._playerTeamCode
      ),
      batterPad: createBattingPadTexture(this.playerColors.accent),
      batterGlove: createBattingGloveTexture(this.playerColors.accent),
      batterHelmet: createHelmetTexture(this.playerColors.primary, this.playerColors.accent),
      contactShadow: createSoftContactShadowTexture(),
      fabricWeave: createFabricWeaveTexture(),
      fabricPbr: createFabricPbrMaps(),
      concrete: createConcreteConcourseTextures(),
      pavilionPbr: createLordsPavilionPbrMaps(),
      helmetPbr: createHelmetPbrMaps(),
      crowdPbr: createStadiumCrowdPbrMaps(),
      facePbr: createHumanFacePbrMaps(),
      particleSmoke: createSoftParticleTexture('smoke'),
      particleSpark: createSoftParticleTexture('spark'),
      particleGrass: createSoftParticleTexture('grass'),
      pavilionClockLight: createPavilionClockTexture(false),
      pavilionClockDark: createPavilionClockTexture(true),
      pavilionLight: createLordsPavilionTexture(false),
      pavilionDark: createLordsPavilionTexture(true),
    };
  }

  _setupEnvironmentIBL(isDark = this.isDark) {
    if (
      typeof this.renderer?.getContext !== 'function' ||
      typeof this.renderer?.compile !== 'function' ||
      !this.renderer.capabilities
    ) {
      return;
    }
    const key = isDark ? 'dark' : 'light';
    if (this._envTargets?.[key]) {
      this.envRenderTarget = this._envTargets[key];
      this.scene.environment = this.envRenderTarget.texture;
      return;
    }
    let hdriSkyScene = null;
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      hdriSkyScene = buildProceduralHdriSkyScene(Boolean(isDark));
      const target = pmrem.fromScene(hdriSkyScene, 0.02);
      if (this._envTargets) {
        this._envTargets[key] = target;
      }
      this.envRenderTarget = target;
      this.scene.environment = target.texture;
      disposeHdriSkyScene(hdriSkyScene);
      pmrem.dispose();
    } catch {
      if (hdriSkyScene) disposeHdriSkyScene(hdriSkyScene);
      this.envRenderTarget = null;
    }
  }

  _setupLighting() {
    const pal = getCricketThemePalette(this.isDark);
    this.hemiLight = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(pal.keyLightColor, pal.keyLightIntensity);
    this.keyLight.position.set(...pal.keyLightPos);
    this.keyLight.target.position.set(0, 0, 2.0);
    this.scene.add(this.keyLight.target);
    this.keyLight.castShadow = true;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const shadowSize = computeShadowMapSize(vw);
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 96;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 21;
    this.keyLight.shadow.camera.bottom = -21;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.024;
    this.keyLight.shadow.radius = 3.2;
    this.keyLight.shadow.blurSamples = 12;
    this.scene.add(this.keyLight);

    // Secondary stadium rim/floodlight fill (casts subtle opposing cross-tower soft shadows in Night T20!)
    this.rimLight = new THREE.DirectionalLight(pal.rimLightColor, pal.rimLightIntensity);
    this.rimLight.position.set(...pal.rimLightPos);
    this.rimLight.target.position.set(0, 0, 2.0);
    this.scene.add(this.rimLight.target);
    this.rimLight.castShadow = Boolean(this.isDark);
    this.rimLight.shadow.mapSize.width = 512;
    this.rimLight.shadow.mapSize.height = 512;
    this.rimLight.shadow.camera.near = 4;
    this.rimLight.shadow.camera.far = 88;
    this.rimLight.shadow.camera.left = -14;
    this.rimLight.shadow.camera.right = 14;
    this.rimLight.shadow.camera.top = 18;
    this.rimLight.shadow.camera.bottom = -18;
    this.rimLight.shadow.bias = -0.0005;
    this.rimLight.shadow.normalBias = 0.028;
    this.rimLight.shadow.radius = 4.0;
    this.scene.add(this.rimLight);
  }

  _buildSkyAndStadium() {
    const pal = getCricketThemePalette(this.isDark);

    // Physical Rayleigh + Mie HDRI Atmospheric Sky Dome with drifting procedural fBm clouds
    const skyGeo = new THREE.SphereGeometry(220, 32, 20);
    this.skyMat = createPhysicalSkyShaderMaterial(this.isDark);
    this.skyMat.map = this.isDark ? this._textures.skyDark : this._textures.skyLight;
    updatePhysicalSkyUniforms(this.skyMat, {
      isDark: this.isDark,
      sunPos: pal.keyLightPos,
      elapsedTime: 0,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    // Crisp THREE.Points night starfield (Dark mode only, zero equirectangular UV smearing on upward pans!)
    const starCount = 340;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starRand = createSeededNoise(4040);
    for (let i = 0; i < starCount; i += 1) {
      const theta = starRand() * Math.PI * 2;
      // Distribute across upper sky dome (elevation 3.4° to 85° so stars shine cleanly in tight telephoto tv_front & behind!)
      const elev = 0.06 + starRand() * 1.4;
      const radius = 202;
      const cosE = Math.cos(elev);
      starPositions[i * 3] = Math.cos(theta) * cosE * radius;
      starPositions[i * 3 + 1] = Math.sin(elev) * radius;
      starPositions[i * 3 + 2] = Math.sin(theta) * cosE * radius;

      const tint = starRand();
      const brightness = 0.65 + starRand() * 0.35;
      starColors[i * 3] = brightness * (tint > 0.8 ? 1.0 : 0.88);
      starColors[i * 3 + 1] = brightness * (tint > 0.8 ? 0.94 : 0.93);
      starColors[i * 3 + 2] = brightness;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    this.nightStarMat = new THREE.PointsMaterial({
      size: 1.9,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    this.nightStarfield = new THREE.Points(starGeo, this.nightStarMat);
    this.nightStarfield.visible = this.isDark;
    this.scene.add(this.nightStarfield);

    // Mowed circular outfield ground (radius 76m: 0..68m broadcast patterned turf + 68..75.5m clearly visible mowed turf apron!)
    const outfieldGeo = new THREE.CircleGeometry(76, 72);
    this.outfieldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalScale: new THREE.Vector2(0.28, 0.28),
      aoMapIntensity: 0.36,
      roughness: 0.88,
      metalness: 0.01,
    });
    applySubsurfaceScattering(this.outfieldMat, 'turf');
    this.outfieldMesh = new THREE.Mesh(outfieldGeo, this.outfieldMat);
    this.outfieldMesh.rotation.x = -Math.PI / 2;
    this.outfieldMesh.position.y = 0;
    this.outfieldMesh.receiveShadow = true;
    this.scene.add(this.outfieldMesh);

    // Clearly visible architectural concrete concourse ring separating perimeter LED board (75.5m) from audience stands (82.5m)
    const concrete = this._textures.concrete || {};
    const apronGeo = new THREE.RingGeometry(75.4, 83.2, 72);
    this.stadiumApronMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x364152 : 0xc8c2b6,
      map: concrete.map || null,
      normalMap: concrete.normalMap || null,
      normalScale: new THREE.Vector2(0.52, 0.52),
      roughnessMap: concrete.roughnessMap || null,
      aoMap: concrete.aoMap || null,
      aoMapIntensity: 0.78,
      roughness: 0.9,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });
    const apronMesh = new THREE.Mesh(apronGeo, this.stadiumApronMat);
    apronMesh.rotation.x = -Math.PI / 2;
    apronMesh.position.y = 0.025;
    apronMesh.receiveShadow = true;
    this.scene.add(apronMesh);

    // Real-time Planar Reflection Rig (concourse LED/stadium mirror bounce + Fresnel evening dew sheen on turf)
    const reflVw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    this.planarReflectionRig = new CricketPlanarReflectionRig(this.scene, {
      isDark: this.isDark,
      textureSize: reflVw < 768 ? 256 : 512,
      useHalfFloat: Boolean(this.renderer?.capabilities?.isWebGL2),
    });

    // Subtle concourse inner walkway curb highlight right behind the 75.5m LED ring
    const curbGeo = new THREE.RingGeometry(75.55, 76.25, 72);
    this.concourseCurbMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x4b5a70 : 0xdad4c8,
      normalMap: concrete.normalMap || null,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: concrete.roughnessMap || null,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const curbMesh = new THREE.Mesh(curbGeo, this.concourseCurbMat);
    curbMesh.rotation.x = -Math.PI / 2;
    curbMesh.position.y = 0.035;
    curbMesh.receiveShadow = true;
    this.scene.add(curbMesh);

    // Raised stadium front retaining wall + handrail (r = 82.4m, height = 1.45m) lifting lower audience stands above the concourse
    const standWallGeo = new THREE.CylinderGeometry(82.4, 82.4, 1.45, 72, 1, true);
    standWallGeo.scale(-1, 1, 1);
    standWallGeo.computeVertexNormals();
    this.standWallMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x222c3c : 0xd6d0c4,
      normalMap: concrete.normalMap || null,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: concrete.roughnessMap || null,
      aoMap: concrete.aoMap || null,
      aoMapIntensity: 0.65,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.FrontSide,
    });
    const standWallMesh = new THREE.Mesh(standWallGeo, this.standWallMat);
    standWallMesh.position.y = 0.725;
    standWallMesh.receiveShadow = true;
    this.scene.add(standWallMesh);

    const standRailGeo = new THREE.TorusGeometry(82.25, 0.08, 6, 72);
    this.standRailMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x94a3b8 : 0xf4f1ea,
      roughness: 0.45,
      metalness: 0.35,
    });
    const standRailMesh = new THREE.Mesh(standRailGeo, this.standRailMat);
    standRailMesh.rotation.x = Math.PI / 2;
    standRailMesh.position.y = 1.5;
    this.scene.add(standRailMesh);

    // Rotating perimeter LED advertising board (radius 75.5m, sleek broadcast height 1.28m — 7.5m visible turf gap outside 68m rope!).
    // Negative X-scale flips triangle winding inward AND reverses horizontal UVs so LED text reads left-to-right!
    const boundaryGeo = new THREE.CylinderGeometry(75.5, 75.5, 1.28, 72, 1, true);
    boundaryGeo.scale(-1, 1, 1);
    boundaryGeo.computeVertexNormals();
    this.boundaryMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.12,
      side: THREE.FrontSide,
    });
    applyBroadcastLedShader(this.boundaryMat, {
      isJumbotron: false,
      pitchX: 136,
      pitchY: 24,
      zoomFreq: 5.2,
      glowBoost: 1.48,
      isDark: this.isDark,
    });
    this.boundaryMesh = new THREE.Mesh(boundaryGeo, this.boundaryMat);
    this.boundaryMesh.position.y = 0.64;
    this.scene.add(this.boundaryMesh);

    // Sleek dark metallic top & bottom bezel trim framing the perimeter LED board
    const ledTrimMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.45,
      metalness: 0.4,
    });
    for (const trimY of [0.04, 1.29]) {
      const trimRing = new THREE.Mesh(new THREE.TorusGeometry(75.46, 0.055, 6, 72), ledTrimMat);
      trimRing.rotation.x = Math.PI / 2;
      trimRing.position.y = trimY;
      this.scene.add(trimRing);
    }

    // White padded boundary rope firmly on the 68.0m turf line (crisp visibility separated from 75.5m rotating LED board!)
    const ropeGeo = new THREE.TorusGeometry(68.0, 0.28, 10, 72);
    this.ropeMat = new THREE.MeshStandardMaterial({
      color: 0xfaf8f2,
      roughness: 0.58,
      metalness: 0.04,
    });
    const ropeMesh = new THREE.Mesh(ropeGeo, this.ropeMat);
    ropeMesh.rotation.x = Math.PI / 2;
    ropeMesh.position.y = 0.24;
    this.scene.add(ropeMesh);

    // 24 broadcast padded boundary cushion markers (Toblerone wedges) evenly spaced along the 68.0m rope (1 draw call!)
    const cushionGeo = new THREE.BoxGeometry(1.65, 0.34, 0.48);
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0x142642,
      roughness: 0.52,
      metalness: 0.12,
    });
    const cushionCount = 24;
    this.boundaryCushionsInstanced = new THREE.InstancedMesh(cushionGeo, cushionMat, cushionCount);
    const cDummy = new THREE.Object3D();
    for (let i = 0; i < cushionCount; i += 1) {
      const ang = (i / cushionCount) * Math.PI * 2 + Math.PI / cushionCount;
      cDummy.position.set(Math.sin(ang) * 68.02, 0.21, Math.cos(ang) * 68.02);
      cDummy.rotation.set(0, ang, 0);
      cDummy.updateMatrix();
      this.boundaryCushionsInstanced.setMatrixAt(i, cDummy.matrix);
    }
    this.boundaryCushionsInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.boundaryCushionsInstanced);

    // Multi-tier Lord's-style stadium seating bowl (starts at r=82.5m, y=1.45m — clear 7m concourse beyond 75.5m LED board!)
    const crowdPbr = this._textures.crowdPbr || {};
    this.crowdMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap: crowdPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.48, 0.48),
      aoMap: crowdPbr.aoMap || null,
      aoMapIntensity: 0.84,
      roughness: 0.92,
      metalness: 0.03,
      side: THREE.BackSide,
    });
    const lowerBowlGeo = new THREE.CylinderGeometry(95, 82.5, 9.8, 64, 1, true);
    this.lowerBowl = new THREE.Mesh(lowerBowlGeo, this.crowdMat);
    this.lowerBowl.position.y = 6.35;
    this.scene.add(this.lowerBowl);

    // Upper seating deck with wide open-sky Lord's Pavilion arch behind Batter-End & Bowler-End horizons
    const upperBowlGeo = new THREE.CylinderGeometry(107, 96, 9.8, 64, 1, true, 0.46, Math.PI * 2 - 0.92);
    this.upperBowl = new THREE.Mesh(upperBowlGeo, this.crowdMat);
    this.upperBowl.position.y = 17.5;
    this.scene.add(this.upperBowl);

    // Mid-concourse 360-degree rotating LED stadium fascia ribbon (radius 95.2m, height 1.75m, flipped inward)
    const fasciaGeo = new THREE.CylinderGeometry(95.2, 95.2, 1.75, 64, 1, true);
    fasciaGeo.scale(-1, 1, 1);
    fasciaGeo.computeVertexNormals();
    this.fasciaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: pal.fasciaEmissiveIntensity,
      roughness: 0.32,
      metalness: 0.12,
      side: THREE.FrontSide,
    });
    applyBroadcastLedShader(this.fasciaMat, {
      isJumbotron: false,
      pitchX: 128,
      pitchY: 24,
      zoomFreq: 4.8,
      glowBoost: 1.52,
      isDark: this.isDark,
    });
    const fascia = new THREE.Mesh(fasciaGeo, this.fasciaMat);
    fascia.position.y = 11.75;
    this.scene.add(fascia);

    // Cantilevered Lord's-style stadium roof canopy ring (inner 85m, outer 109.5m)
    const canopyGeo = new THREE.RingGeometry(85, 109.5, 64, 1, Math.PI * 0.5 + 0.46, Math.PI * 2 - 0.92);
    this.roofMat = new THREE.MeshStandardMaterial({
      color: pal.roofHex,
      roughness: 0.48,
      metalness: 0.32,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(canopyGeo, this.roofMat);
    canopy.rotation.x = Math.PI / 2;
    canopy.position.y = 22.7;
    this.scene.add(canopy);

    // 12 architectural cantilevered roof support columns grounding the upper canopy rim (1 draw call!)
    const colGeo = new THREE.CylinderGeometry(0.42, 0.56, 11.2, 8);
    const colMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x334155 : 0xcbd5e1,
      roughness: 0.5,
      metalness: 0.35,
    });
    const colCount = 12;
    const roofColumns = new THREE.InstancedMesh(colGeo, colMat, colCount);
    const colDummy = new THREE.Object3D();
    for (let i = 0; i < colCount; i += 1) {
      const frac = (i + 0.5) / colCount;
      const theta = 0.54 + frac * (Math.PI * 2 - 1.08);
      colDummy.position.set(Math.sin(theta) * 107.2, 17.1, Math.cos(theta) * 107.2);
      colDummy.rotation.set(0, theta, 0);
      colDummy.updateMatrix();
      roofColumns.setMatrixAt(i, colDummy.matrix);
    }
    roofColumns.instanceMatrix.needsUpdate = true;
    this.scene.add(roofColumns);

    // Heritage Lord's Pavilion architectural facade (Victorian brick/arches + dark green balconies + pitched slate roofs + twin turrets + Father Time!)
    this.lordsPavilionGroup = new THREE.Group();
    const pavCreamMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0xc8c0ae : 0xf0eadb,
      roughness: 0.85,
      metalness: 0.04,
    });
    const pavTex = this.isDark ? this._textures.pavilionDark : this._textures.pavilionLight;
    const pavPbr = this._textures.pavilionPbr || {};
    this.pavilionWingMat = new THREE.MeshStandardMaterial({
      color: pavTex ? 0xffffff : (this.isDark ? 0xc8c0ae : 0xf0eadb),
      map: pavTex || null,
      normalMap: pavPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: pavPbr.roughnessMap || null,
      aoMap: pavPbr.aoMap || null,
      aoMapIntensity: 0.8,
      roughness: 1.0,
      metalness: 0.08,
      envMapIntensity: 1.35,
    });
    const pavGreenMat = new THREE.MeshStandardMaterial({
      color: 0x164428,
      roughness: 0.62,
      metalness: 0.12,
    });
    applySubsurfaceScattering(pavGreenMat, 'awning');
    const pavSlateMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x263140 : 0x3b4856,
      roughness: 0.55,
      metalness: 0.25,
    });
    const pavGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b14e,
      roughness: 0.34,
      metalness: 0.68,
    });
    const pavTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf7f2e4,
      roughness: 0.72,
      metalness: 0.06,
    });
    const clockTex = this.isDark ? this._textures.pavilionClockDark : this._textures.pavilionClockLight;
    this.pavilionClockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clockTex || null,
      emissive: this.isDark ? 0xfde68a : 0x000000,
      emissiveMap: this.isDark ? clockTex || null : null,
      emissiveIntensity: this.isDark ? 0.55 : 0,
      roughness: 0.42,
      metalness: 0.1,
    });
    // Main pavilion wings flanking the prominent northern live Jumbotron (cleanly above mid-tier LED fascia y=12.6!)
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(19.5, 9.8, 6.2), this.pavilionWingMat);
      wing.position.set(side * 24.5, 17.75, -96.8);
      this.lordsPavilionGroup.add(wing);

      const lowerBalcony = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.95, 7.0), pavGreenMat);
      lowerBalcony.position.set(side * 24.5, 13.3, -96.2);
      this.lordsPavilionGroup.add(lowerBalcony);

      const upperBalcony = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.95, 7.0), pavGreenMat);
      upperBalcony.position.set(side * 24.5, 17.7, -96.2);
      this.lordsPavilionGroup.add(upperBalcony);

      // Heritage dark-green canvas eaves / angled awning overhangs & crisp ivory balustrades on both tiers
      for (const tierY of [13.8, 18.2]) {
        const eave = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.22, 1.8), pavGreenMat);
        eave.position.set(side * 24.5, tierY + 1.95, -92.75);
        eave.rotation.x = 0.28;
        this.lordsPavilionGroup.add(eave);

        const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(20.9, 0.18, 0.16), pavTrimMat);
        eaveTrim.position.set(side * 24.5, tierY + 1.66, -91.92);
        this.lordsPavilionGroup.add(eaveTrim);

        // Victorian balcony balustrade top rail + posts
        const rail = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.16, 0.18), pavTrimMat);
        rail.position.set(side * 24.5, tierY + 0.62, -92.78);
        this.lordsPavilionGroup.add(rail);
        for (let bx = -9.2; bx <= 9.2; bx += 2.3) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.18), pavTrimMat);
          post.position.set(side * 24.5 + bx, tierY + 0.28, -92.78);
          this.lordsPavilionGroup.add(post);
        }
      }

      // Pitched Victorian slate hipped roof + cream ridge cresting over each Pavilion wing
      const pitchedRoofGeo = new THREE.CylinderGeometry(3.2, 5.4, 21.8, 4, 1);
      pitchedRoofGeo.rotateY(Math.PI / 4);
      pitchedRoofGeo.rotateZ(Math.PI / 2);
      const roofCap = new THREE.Mesh(pitchedRoofGeo, pavSlateMat);
      roofCap.scale.set(1.0, 0.48, 0.82);
      roofCap.position.set(side * 24.5, 23.55, -96.8);
      this.lordsPavilionGroup.add(roofCap);

      const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.34, 0.34), pavTrimMat);
      roofRidge.position.set(side * 24.5, 25.35, -96.8);
      this.lordsPavilionGroup.add(roofRidge);

      // Twin Lord's turret cupola spires flanking the pavilion + detailed clock dial & Father Time brass weathervane finial
      const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 4.4, 8), pavCreamMat);
      turretBase.position.set(side * 33.2, 24.3, -96.1);
      this.lordsPavilionGroup.add(turretBase);

      // Prominent ivory & brass clock face mounted facing +Z across the ground
      const clockBezel = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.12, 8, 20), pavGoldMat);
      clockBezel.position.set(side * 33.2, 24.6, -93.8);
      this.lordsPavilionGroup.add(clockBezel);

      const clockDial = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), this.pavilionClockMat);
      clockDial.position.set(side * 33.2, 24.6, -93.78);
      this.lordsPavilionGroup.add(clockDial);

      const turretSpire = new THREE.Mesh(new THREE.ConeGeometry(2.45, 5.2, 8), pavSlateMat);
      turretSpire.position.set(side * 33.2, 29.1, -96.1);
      this.lordsPavilionGroup.add(turretSpire);

      // Brass cupola orb & iconic Lord's Father Time weathervane finial (mast + crossbeam + curved scythe + bails silhouette!)
      const spireOrb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), pavGoldMat);
      spireOrb.position.set(side * 33.2, 31.75, -96.1);
      this.lordsPavilionGroup.add(spireOrb);

      const vaneGroup = new THREE.Group();
      vaneGroup.position.set(side * 33.2, 31.9, -96.1);
      const vaneMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 1.9, 6), pavGoldMat);
      vaneMast.position.y = 0.9;
      vaneGroup.add(vaneMast);

      const vaneBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.08), pavGoldMat);
      vaneBar.position.y = 1.45;
      vaneGroup.add(vaneBar);

      // Father Time stooped figure & iconic curved scythe blade over miniature stumps/bails
      const fatherFigure = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.56, 4, 8), pavGoldMat);
      fatherFigure.position.set(-0.18 * side, 1.85, 0);
      fatherFigure.rotation.z = side * -0.45;
      vaneGroup.add(fatherFigure);

      const scytheArc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 6, 12, Math.PI * 0.72), pavGoldMat);
      scytheArc.position.set(0.24 * side, 1.88, 0);
      scytheArc.rotation.z = side > 0 ? 0.25 : Math.PI - 0.25;
      vaneGroup.add(scytheArc);

      this.lordsPavilionGroup.add(vaneGroup);

      // Dark green arched colonnade bays across pavilion face
      for (const bx of [-6.0, 0, 6.0]) {
        const bay = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.8, 0.5), pavGreenMat);
        bay.position.set(side * 24.5 + bx, 15.6, -93.55);
        this.lordsPavilionGroup.add(bay);
      }
    }
    this.scene.add(this.lordsPavilionGroup);

    // Iconic Lord's-inspired futuristic white Media Centre pod on southern horizon (+Z),
    // cleanly perched ABOVE and BEHIND the r = 95.2m mid-tier fascia LED ribbon so it NEVER clips LED text!
    const mediaPodMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0xcad4e0 : 0xf4f6f8,
      roughness: 0.34,
      metalness: 0.22,
    });
    const mediaPod = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 17.5, 16), mediaPodMat);
    mediaPod.rotation.z = Math.PI / 2;
    mediaPod.position.set(22.0, 18.8, 102.2);
    this.lordsPavilionGroup.add(mediaPod);
    const mediaGlass = new THREE.Mesh(
      new THREE.BoxGeometry(15.0, 2.1, 0.8),
      new THREE.MeshPhysicalMaterial({
        color: 0x16293d,
        roughness: 0.08,
        metalness: 0.76,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.85,
      })
    );
    mediaGlass.position.set(22.0, 18.9, 99.15);
    this.lordsPavilionGroup.add(mediaGlass);
    for (const mx of [17.0, 27.0]) {
      const mLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.9, 14.5, 10), pavSlateMat);
      mLeg.position.set(mx, 9.6, 102.2);
      this.lordsPavilionGroup.add(mLeg);
    }

    // Giant broadcast sightscreen cleanly centered in the 68m..75.5m turf apron (z = ±72.0) in front of 75.5m LED board
    this.sightscreenMat = new THREE.MeshStandardMaterial({
      color: pal.sightscreenHex,
      emissive: pal.sightscreenEmissive,
      emissiveIntensity: pal.sightscreenEmissiveIntensity,
      roughness: 0.85,
      metalness: 0.04,
    });
    const sightGeo = new THREE.BoxGeometry(15.5, 6.2, 0.45);
    this.sightscreenMesh = new THREE.Mesh(sightGeo, this.sightscreenMat);
    this.sightscreenMesh.position.set(0, 3.15, -72.0);
    this.scene.add(this.sightscreenMesh);

    const sightFrameMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x131d2b,
      emissiveIntensity: 0.32,
      roughness: 0.5,
      metalness: 0.5,
    });
    const sightFrameGeo = new THREE.BoxGeometry(16.1, 6.6, 0.3);
    const sightFrame = new THREE.Mesh(sightFrameGeo, sightFrameMat);
    sightFrame.position.set(0, 3.15, -72.3);
    this.scene.add(sightFrame);

    // Batter-End sightscreen hidden in tv_front telephoto so packed crowd bowl, boundary LEDs & fascia frame batsman cleanly!
    this.batterSightscreenGroup = new THREE.Group();
    const batterSightGeo = new THREE.BoxGeometry(15.5, 5.4, 0.45);
    this.batterSightscreenMesh = new THREE.Mesh(batterSightGeo, this.sightscreenMat);
    this.batterSightscreenMesh.position.set(0, 2.75, 72.0);
    this.batterSightscreenGroup.add(this.batterSightscreenMesh);

    const batterSightFrame = new THREE.Mesh(new THREE.BoxGeometry(16.1, 5.8, 0.3), sightFrameMat);
    batterSightFrame.position.set(0, 2.75, 72.3);
    this.batterSightscreenGroup.add(batterSightFrame);
    this.batterSightscreenGroup.visible = this.cameraMode === 'behind';
    this.scene.add(this.batterSightscreenGroup);

    // Prominent enlarged stadium live LED Jumbotron framed cleanly unclipped above Northern sightscreen (facing +Z for 'behind' cam)
    const jumboFrame = new THREE.Mesh(new THREE.BoxGeometry(25.6, 9.6, 0.9), sightFrameMat);
    jumboFrame.position.set(0, 13.8, -89.8);
    this.scene.add(jumboFrame);

    this.jumboScreenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: pal.jumboEmissiveIntensity,
      roughness: 0.24,
      metalness: 0.04,
    });
    applyBroadcastLedShader(this.jumboScreenMat, {
      isJumbotron: true,
      pitchX: 224,
      pitchY: 84,
      zoomFreq: 4.4,
      glowBoost: 1.42,
      isDark: this.isDark,
    });
    this.northJumboScreen = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 8.6), this.jumboScreenMat);
    this.northJumboScreen.position.set(0, 13.8, -89.3);
    this.scene.add(this.northJumboScreen);

    // Enlarged Live Batter-End LED Jumbotron mounted cleanly ABOVE lowerBowl/fascia (y=13.1, unclipped in Front cam!)
    const batterJumboFrame = new THREE.Mesh(new THREE.BoxGeometry(19.6, 5.4, 0.85), sightFrameMat);
    batterJumboFrame.position.set(0, 13.1, 90.0);
    this.scene.add(batterJumboFrame);

    // Twin steel stanchion supports anchoring the Jumbotron onto the mid-tier concourse deck
    for (const px of [-6.4, 6.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), sightFrameMat);
      post.position.set(px, 10.4, 90.15);
      this.scene.add(post);
    }

    this.batterJumboScreen = new THREE.Mesh(new THREE.PlaneGeometry(18.6, 4.8), this.jumboScreenMat);
    this.batterJumboScreen.position.set(0, 13.1, 89.52);
    this.batterJumboScreen.rotation.y = Math.PI;
    this.scene.add(this.batterJumboScreen);

    // 4 Towering lattice steel stadium floodlight pylons OUTSIDE the expanded stadium rim (radius ~106m > 103m canopy)
    this._buildFloodlightTowers();

    // Golden-Hour volumetric daylight sun shafts slanting over eastern stadium roof rim
    this.daySunShafts = buildDaylightSunShafts(this.scene, pal.keyLightPos, this.isDark);

    // Living animated stadium crowd stands (12 radial sectors, 480 seated 2-part human fans in only 2 draw calls!)
    this._buildAnimatedCrowd();
  }

  _buildAnimatedCrowd() {
    this.crowdGroup = new THREE.Group();
    const sectorCount = 12;
    const spectatorsPerSector = 90; // 54 lower bowl + 36 upper bowl = 1,080 seated human fans!
    const totalInstances = sectorCount * spectatorsPerSector;

    // Lively sculpted seated human fans (resting/clapping + raised cheering V-arms) in ONLY 2 InstancedMesh draw calls (+1 for flags = 3 total!)
    const restingFanGeo = createSeatedFanGeometry({ cheering: false });
    const cheeringFanGeo = createSeatedFanGeometry({ cheering: true });
    this.crowdTorsoMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x98a8be : 0xf4f2ec,
      roughness: 0.84,
      metalness: 0.02,
    });
    this.crowdInstancedMat = this.crowdTorsoMat; // Backward-compat alias
    this.crowdTorsoInstanced = new THREE.InstancedMesh(restingFanGeo, this.crowdTorsoMat, totalInstances);
    this.crowdInstancedMesh = this.crowdTorsoInstanced; // Backward-compat alias

    this.crowdHeadMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0xa0b0c6 : 0xf6f3ee,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.crowdCheerInstanced = new THREE.InstancedMesh(cheeringFanGeo, this.crowdHeadMat, totalInstances);
    this.crowdHeadInstanced = this.crowdCheerInstanced; // Backward-compat alias

    this.crowdSectors = [];
    this._crowdBaseData = [];
    const rand = createSeededNoise(772026);
    const jerseyPaletteHex = [
      this.playerColors.primary,
      this.playerColors.accent,
      0xebe6dc,
      0x2860a8,
      0x227246,
      0xcf9832,
      0xb03c3c,
      0x63768c,
      0xdfd0b4,
      0x263a54,
    ];
    const tmpColor = this._tmpColor;

    let idx = 0;
    for (let s = 0; s < sectorCount; s += 1) {
      const sectorAngle = (s / sectorCount) * Math.PI * 2;
      this.crowdSectors.push({ index: s, angle: sectorAngle, liftY: 0 });
      for (let k = 0; k < spectatorsPerSector; k += 1) {
        const tier = k < 54 ? 0 : 1;
        const sub = tier === 0 ? k : k - 54;
        const rowCount = tier === 0 ? 6 : 4;
        const colsPerRow = 9;
        const rowIdx = Math.floor(sub / colsPerRow);
        const colIdx = sub % colsPerRow;
        const rowFrac = (rowIdx + 0.5 + (rand() - 0.5) * 0.2) / rowCount;
        const colFrac = (colIdx + 0.5 + (rand() - 0.5) * 0.3) / colsPerRow - 0.5;
        const theta = sectorAngle + colFrac * ((Math.PI * 2) / sectorCount) * 0.96;

        // Skip open-sky southern pavilion notch on upper tier AND keep clearance around sightscreens & northern Jumbotron
        const normTheta = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const inSouthernNotch = tier === 1 && (normTheta < 0.48 || normTheta > Math.PI * 2 - 0.48);
        const nearSightscreenEdge =
          tier === 0 &&
          (Math.abs(normTheta - Math.PI) < 0.22 ||
            normTheta < 0.21 ||
            normTheta > Math.PI * 2 - 0.21);
        const isHidden = inSouthernNotch || nearSightscreenEdge;

        // Nestle seated human silhouettes cleanly onto sloped lowerBowl (r: 82.5->95, y: 1.45->11.25) & upperBowl (r: 96->107, y: 12.6->22.4)
        const radius = tier === 0 ? 82.5 + rowFrac * 11.9 - 0.3 : 96.0 + rowFrac * 10.2 - 0.3;
        const baseY = isHidden ? -20 : tier === 0 ? 2.0 + rowFrac * 8.1 : 13.15 + rowFrac * 8.1;
        const sinRot = Math.sin(theta);
        const cosRot = Math.cos(theta);
        const x = sinRot * radius;
        const z = cosRot * radius;
        const scaleX = isHidden ? 0.001 : 0.94 + rand() * 0.16;
        const scaleY = isHidden ? 0.001 : 0.92 + rand() * 0.18;
        const scaleZ = isHidden ? 0.001 : 0.94;
        const phaseOffset = rand() * Math.PI * 2;
        const cheerRank = rand(); // Determines which fans raise cheering arms at each excitement level

        this._crowdBaseData.push({
          sectorIndex: s,
          sectorAngle,
          x,
          baseY,
          z,
          rotY: theta + Math.PI,
          sinRot,
          cosRot,
          scaleX,
          scaleY,
          scaleZ,
          phaseOffset,
          cheerRank,
          hidden: isHidden,
        });

        const fanColorHex = jerseyPaletteHex[(idx + Math.floor(rand() * 4)) % jerseyPaletteHex.length];
        tmpColor.setHex(fanColorHex);

        this._tmpCrowdDummy.position.set(x, baseY, z);
        this._tmpCrowdDummy.rotation.set(0, theta + Math.PI, 0);
        this._tmpCrowdDummy.scale.set(scaleX, scaleY, scaleZ);
        this._tmpCrowdDummy.updateMatrix();
        this.crowdTorsoInstanced.setMatrixAt(idx, this._tmpCrowdDummy.matrix);
        this.crowdTorsoInstanced.setColorAt(idx, tmpColor);

        // Cheering raised-arm variant starts hidden (zero-scaled) in calm mode
        this._tmpCrowdDummy.position.set(x, -25, z);
        this._tmpCrowdDummy.scale.set(0.0001, 0.0001, 0.0001);
        this._tmpCrowdDummy.updateMatrix();
        this.crowdCheerInstanced.setMatrixAt(idx, this._tmpCrowdDummy.matrix);
        this.crowdCheerInstanced.setColorAt(idx, tmpColor);
        idx += 1;
      }
    }
    this.crowdTorsoInstanced.instanceMatrix.needsUpdate = true;
    if (this.crowdTorsoInstanced.instanceColor) {
      this.crowdTorsoInstanced.instanceColor.needsUpdate = true;
    }
    this.crowdCheerInstanced.instanceMatrix.needsUpdate = true;
    if (this.crowdCheerInstanced.instanceColor) {
      this.crowdCheerInstanced.instanceColor.needsUpdate = true;
    }
    this.crowdGroup.add(this.crowdTorsoInstanced);
    this.crowdGroup.add(this.crowdCheerInstanced);
    this.crowdMeshes = [this.crowdTorsoInstanced, this.crowdCheerInstanced];

    // Real tapered flagpoles + curved rippled team/national pennants along crowd tiers & Lord's Pavilion balconies (strictly 1 draw call!)
    const tierFlagCount = 48;
    const pavilionFlagCount = 12;
    const flagCount = tierFlagCount + pavilionFlagCount;
    const flagGeo = createWavingFlagGeometry({
      poleHeight: 2.6,
      flagWidth: 1.25,
      flagHeight: 0.72,
      rippleAmp: 0.085,
      swallowtail: false,
    });
    this.crowdFlagMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    applySubsurfaceScattering(this.crowdFlagMat, 'flag');
    this.crowdFlagsInstanced = new THREE.InstancedMesh(flagGeo, this.crowdFlagMat, flagCount);
    this._crowdFlagData = [];
    for (let f = 0; f < flagCount; f += 1) {
      let sectorIdx;
      let x;
      let baseY;
      let z;
      let rotY;
      let scale;
      let hidden = false;
      let isPavilion = false;

      if (f < tierFlagCount) {
        sectorIdx = f % sectorCount;
        const tier = f % 3 === 0 ? 1 : 0;
        const theta = ((f / tierFlagCount) * Math.PI * 2) + (rand() - 0.5) * 0.06;
        const normTheta = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const inSouthernNotch = tier === 1 && (normTheta < 0.52 || normTheta > Math.PI * 2 - 0.52);
        const nearSightscreenEdge =
          tier === 0 &&
          (Math.abs(normTheta - Math.PI) < 0.24 ||
            normTheta < 0.24 ||
            normTheta > Math.PI * 2 - 0.24);
        hidden = inSouthernNotch || nearSightscreenEdge;
        // Mount flagpoles cleanly along the front concourse & mid-tier railings (grounded, never floating!)
        const rowFrac = tier === 0 ? 0.14 + (f % 4) * 0.22 : 0.18 + (f % 3) * 0.28;
        const radius = tier === 0 ? 82.6 + rowFrac * 11.7 : 96.1 + rowFrac * 9.9;
        baseY = hidden ? -20 : (tier === 0 ? 2.35 + rowFrac * 8.0 : 13.5 + rowFrac * 8.0);
        x = Math.sin(theta) * radius;
        z = Math.cos(theta) * radius;
        rotY = theta + Math.PI * 0.5;
        scale = hidden ? 0.001 : 0.92 + rand() * 0.24;
      } else {
        // 12 ceremonial flagpoles mounted symmetrically along Lord's Pavilion lower & upper balcony balustrades
        isPavilion = true;
        const pIdx = f - tierFlagCount;
        const side = pIdx < 6 ? -1 : 1;
        const localIdx = pIdx % 6;
        const isUpper = localIdx >= 3;
        const slotX = ((localIdx % 3) - 1) * 7.2;
        sectorIdx = side < 0 ? 5 : 6;
        x = side * 24.5 + slotX;
        baseY = isUpper ? 18.45 : 14.05;
        z = -92.75;
        rotY = side * 0.25;
        scale = 1.08;
      }

      const phaseOffset = rand() * Math.PI * 2;
      const colorSlot = f % 4;

      this._crowdFlagData.push({
        sectorIndex: sectorIdx,
        x,
        baseY,
        z,
        rotY,
        scale,
        phaseOffset,
        colorSlot,
        hidden,
        isPavilion,
      });

      this._tmpCrowdDummy.position.set(x, baseY, z);
      this._tmpCrowdDummy.rotation.set(0, rotY, 0);
      this._tmpCrowdDummy.scale.setScalar(scale);
      this._tmpCrowdDummy.updateMatrix();
      this.crowdFlagsInstanced.setMatrixAt(f, this._tmpCrowdDummy.matrix);
      const flagHex =
        colorSlot === 0
          ? this.playerColors.primary
          : colorSlot === 1
            ? this.playerColors.accent
            : colorSlot === 2
              ? this.opponentColors.primary
              : this.opponentColors.accent;
      tmpColor.setHex(flagHex);
      this.crowdFlagsInstanced.setColorAt(f, tmpColor);
    }
    this.crowdFlagsInstanced.instanceMatrix.needsUpdate = true;
    if (this.crowdFlagsInstanced.instanceColor) {
      this.crowdFlagsInstanced.instanceColor.needsUpdate = true;
    }
    this.crowdGroup.add(this.crowdFlagsInstanced);
    this.scene.add(this.crowdGroup);
  }

  _buildFloodlightTowers() {
    const pal = getCricketThemePalette(this.isDark);
    this.pylonMetalMat = new THREE.MeshStandardMaterial({
      color: pal.pylonMetalHex,
      roughness: 0.42,
      metalness: 0.72,
    });
    this.lampBankMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pal.lampEmissive,
      emissiveIntensity: pal.lampEmissiveIntensity,
      roughness: 0.22,
    });
    this.floodlightHaloMat = new THREE.SpriteMaterial({
      map: this._textures.glow || null,
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    // Soft atmospheric night sky-haze scatter around each floodlight bank (zero hard cone edges!)
    this.floodlightScatterMat = new THREE.SpriteMaterial({
      map: this._textures.glow || null,
      color: 0x9ecaff,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // All 4 towers sit strictly OUTSIDE the 109.5m stadium roof canopy (radius ~112m).
    const towerCoords = [
      { x: -25.5, z: -110.5, h: 30.2, isNorthern: true },
      { x: 25.5, z: -110.5, h: 30.2, isNorthern: true },
      { x: -16.5, z: 110.5, h: 25.5, isNorthern: false },
      { x: 16.5, z: 110.5, h: 25.5, isNorthern: false },
    ];

    this.floodlightTowers = [];
    const legGeo = new THREE.CylinderGeometry(0.24, 0.48, 1, 8);
    const strutGeo = new THREE.BoxGeometry(2.6, 0.22, 0.22);
    const bankFrameGeo = new THREE.BoxGeometry(8.6, 4.2, 0.78);
    const bankFaceGeo = new THREE.PlaneGeometry(8.0, 3.6);

    for (const cfg of towerCoords) {
      const tower = new THREE.Group();
      tower.position.set(cfg.x, 0, cfg.z);

      // Twin tapered steel lattice pylon legs + horizontal cross-braces rising behind canopy
      for (const legOffset of [-1.1, 1.1]) {
        const leg = new THREE.Mesh(legGeo, this.pylonMetalMat);
        leg.scale.set(1, cfg.h, 1);
        leg.position.set(legOffset, cfg.h * 0.5, 0);
        tower.add(leg);
      }
      for (const frac of [0.76, 0.85, 0.94]) {
        const brace = new THREE.Mesh(strutGeo, this.pylonMetalMat);
        brace.position.set(0, cfg.h * frac, 0);
        tower.add(brace);
      }

      // Angled wide LED floodlight head bank tilted inward over the stadium roof toward pitch center
      const head = new THREE.Group();
      head.position.set(0, cfg.h + 1.2, 0);

      const frame = new THREE.Mesh(bankFrameGeo, this.pylonMetalMat);
      head.add(frame);

      const ledPanel = new THREE.Mesh(bankFaceGeo, this.lampBankMat);
      ledPanel.position.z = 0.42;
      head.add(ledPanel);

      const halo = new THREE.Sprite(this.floodlightHaloMat);
      halo.scale.set(16.5, 10.5, 1);
      halo.position.z = 0.9;
      halo.visible = pal.showFloodlightCones;
      head.add(halo);

      const scatter = new THREE.Sprite(this.floodlightScatterMat);
      scatter.scale.set(34, 19, 1);
      scatter.position.z = 1.4;
      scatter.visible = pal.showFloodlightCones;
      head.add(scatter);

      tower.add(head);
      this.scene.add(tower);
      tower.updateMatrixWorld(true);
      head.lookAt(0, 1, 0);
      this.floodlightTowers.push({ tower, head, halo, scatter, isNorthern: cfg.isNorthern });
    }

    // Twin-layer soft-Fresnel volumetric floodlight shafts aiming down onto the pitch (Night T20)
    this.floodlightBeams = buildFloodlightVolumetricBeams(this.floodlightTowers, this.isDark);
  }

  _buildPitchAndCrease() {
    const pitchGeo = new THREE.BoxGeometry(3.3, 0.014, 23.2);
    this.pitchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this._textures.pitch.map || null,
      roughnessMap: this._textures.pitch.roughnessMap || null,
      normalMap: this._textures.pitch.normalMap || null,
      normalScale: new THREE.Vector2(0.36, 0.36),
      aoMap: this._textures.pitch.aoMap || null,
      aoMapIntensity: 0.42,
      bumpMap: this._textures.pitch.normalMap ? null : this._textures.pitch.bumpMap || null,
      bumpScale: 0.005,
      roughness: 0.84,
      metalness: 0.02,
    });
    this.pitchMesh = new THREE.Mesh(pitchGeo, this.pitchMat);
    this.pitchMesh.position.set(0, 0.005, 0);
    this.pitchMesh.receiveShadow = true;
    this.scene.add(this.pitchMesh);
  }

  _buildWickets() {
    this.stumpMat = new THREE.MeshStandardMaterial({
      color: 0xf2e4ca,
      map: this._textures.stump.map || null,
      normalMap: this._textures.stump.normalMap || null,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: this._textures.stump.roughnessMap || null,
      aoMap: this._textures.stump.aoMap || null,
      aoMapIntensity: 0.62,
      bumpMap: this._textures.stump.bumpMap || null,
      bumpScale: 0.004,
      roughness: 0.56,
      metalness: 0.04,
    });
    this.bailMat = new THREE.MeshStandardMaterial({
      color: 0xf6ebd2,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.3,
      metalness: 0.12,
    });
    this.batterStumpMats = [this.stumpMat.clone(), this.stumpMat.clone(), this.stumpMat.clone()];
    this.batterBailMats = [this.bailMat.clone(), this.bailMat.clone()];
    this.stumpLedCollarMat = new THREE.MeshStandardMaterial({
      color: 0xffd7a8,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.2,
    });

    const stumpGeo = new THREE.CylinderGeometry(0.022, 0.024, STUMP_HEIGHT_VISUAL, 14);
    const collarGeo = new THREE.CylinderGeometry(0.0235, 0.0235, 0.028, 14);
    // Sculpted Zing bail barrel (tapered central LED barrel + end spigots)
    const bailBarrelGeo = new THREE.CylinderGeometry(0.0155, 0.0155, STUMP_HALF_WIDTH_VISUAL * 0.62, 10);
    bailBarrelGeo.rotateZ(Math.PI / 2);
    const bailSpigotGeo = new THREE.CylinderGeometry(0.0095, 0.0095, STUMP_HALF_WIDTH_VISUAL * 0.98, 8);
    bailSpigotGeo.rotateZ(Math.PI / 2);

    const buildSet = (zPos, isBatterEnd) => {
      const stumps = [];
      const bails = [];
      const xs = [-STUMP_HALF_WIDTH_VISUAL, 0, STUMP_HALF_WIDTH_VISUAL];
      for (let i = 0; i < xs.length; i += 1) {
        const x = xs[i];
        const mat = isBatterEnd ? this.batterStumpMats[i] : this.stumpMat;
        const mesh = new THREE.Mesh(stumpGeo, mat);
        mesh.position.set(x, STUMP_HEIGHT_VISUAL * 0.5, zPos);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.basePos = new THREE.Vector3(x, STUMP_HEIGHT_VISUAL * 0.5, zPos);
        const ledRing = new THREE.Mesh(collarGeo, this.stumpLedCollarMat);
        ledRing.position.y = STUMP_HEIGHT_VISUAL * 0.5 - 0.024;
        mesh.add(ledRing);
        this.scene.add(mesh);
        stumps.push(mesh);
      }
      const bailXs = [-STUMP_HALF_WIDTH_VISUAL * 0.5, STUMP_HALF_WIDTH_VISUAL * 0.5];
      for (let i = 0; i < bailXs.length; i += 1) {
        const bx = bailXs[i];
        const mat = isBatterEnd ? this.batterBailMats[i] : this.bailMat;
        const bail = new THREE.Group();
        const barrel = new THREE.Mesh(bailBarrelGeo, mat);
        barrel.castShadow = true;
        const spigot = new THREE.Mesh(bailSpigotGeo, mat);
        spigot.castShadow = true;
        bail.add(barrel);
        bail.add(spigot);
        bail.position.set(bx, STUMP_HEIGHT_VISUAL + 0.016, zPos);
        bail.userData.basePos = new THREE.Vector3(bx, STUMP_HEIGHT_VISUAL + 0.016, zPos);
        this.scene.add(bail);
        bails.push(bail);
      }
      // Subtle grounded ambient-occlusion contact shadow strip beneath stump bases
      const stumpAoTex = this._textures.contactShadow || null;
      const stumpAoMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.22),
        new THREE.MeshBasicMaterial({
          color: stumpAoTex ? 0xffffff : 0x050807,
          map: stumpAoTex,
          transparent: true,
          opacity: stumpAoTex ? 0.34 : 0.16,
          depthWrite: false,
        })
      );
      stumpAoMesh.rotation.x = -Math.PI / 2;
      stumpAoMesh.position.set(0, 0.016, zPos);
      this.scene.add(stumpAoMesh);
      return { stumps, bails };
    };

    const batterSet = buildSet(PITCH_STUMP_Z, true);
    const bowlerSet = buildSet(-PITCH_STUMP_Z, false);
    this.batterStumps = batterSet.stumps;
    this.batterBails = batterSet.bails;
    this._allBatterWicketPieces = [...this.batterStumps, ...this.batterBails];
    this.bowlerStumps = bowlerSet.stumps;
    this.bowlerBails = bowlerSet.bails;

    // Brief crimson Zing shatter point-light burst on bowled dismissal
    this.wicketFlashLight = new THREE.PointLight(0xff1433, 0, 7.5, 1.8);
    this.wicketFlashLight.position.set(0, 0.72, PITCH_STUMP_Z);
    this.scene.add(this.wicketFlashLight);
  }

  _buildHeroBat() {
    // 100% opaque batter materials with woven athletic knit normal/roughness/AO + subsurface scattering
    const weaveBump = this._textures.fabricWeave || null;
    const fabricPbr = this._textures.fabricPbr || {};
    const helmetPbr = this._textures.helmetPbr || {};
    const facePbr = this._textures.facePbr || {};
    this.playerJerseyMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.primary,
      normalMap: fabricPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: fabricPbr.roughnessMap || null,
      aoMap: fabricPbr.aoMap || null,
      aoMapIntensity: 0.48,
      bumpMap: weaveBump,
      bumpScale: 0.003,
      roughness: 0.72,
      metalness: 0.04,
    });
    applySubsurfaceScattering(this.playerJerseyMat, 'fabric');
    this.playerTorsoMat = new THREE.MeshStandardMaterial({
      color: this._textures.batterJersey ? 0xffffff : this.playerColors.primary,
      map: this._textures.batterJersey || null,
      normalMap: fabricPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: fabricPbr.roughnessMap || null,
      aoMap: fabricPbr.aoMap || null,
      aoMapIntensity: 0.48,
      bumpMap: weaveBump,
      bumpScale: 0.003,
      roughness: 0.72,
      metalness: 0.04,
    });
    applySubsurfaceScattering(this.playerTorsoMat, 'fabric');
    this.playerAccentMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.accent,
      roughness: 0.48,
      metalness: 0.08,
    });
    this.playerTrouserMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.primary,
      normalMap: fabricPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: fabricPbr.roughnessMap || null,
      aoMap: fabricPbr.aoMap || null,
      aoMapIntensity: 0.5,
      bumpMap: weaveBump,
      bumpScale: 0.003,
      roughness: 0.76,
      metalness: 0.03,
    });
    this.playerHelmetMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.primary,
      normalMap: helmetPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: helmetPbr.roughnessMap || null,
      aoMap: helmetPbr.aoMap || null,
      aoMapIntensity: 0.55,
      roughness: 0.58,
      metalness: 0.2,
    });
    this.padMat = new THREE.MeshStandardMaterial({
      color: 0xf4f3ee,
      normalMap: this._textures.batterGlove?.normalMap || null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this._textures.batterGlove?.roughnessMap || null,
      aoMap: this._textures.batterGlove?.aoMap || null,
      aoMapIntensity: 0.58,
      roughness: 0.62,
      metalness: 0.04,
    });
    applySubsurfaceScattering(this.padMat, 'leatherPad');
    this.batterPadMat = new THREE.MeshStandardMaterial({
      color: this._textures.batterPad?.map ? 0xffffff : 0xf4f3ee,
      map: this._textures.batterPad?.map || null,
      normalMap: this._textures.batterPad?.normalMap || null,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughnessMap: this._textures.batterPad?.roughnessMap || null,
      aoMap: this._textures.batterPad?.aoMap || null,
      aoMapIntensity: 0.72,
      bumpMap: this._textures.batterPad?.bumpMap || null,
      bumpScale: 0.006,
      roughness: 0.68,
      metalness: 0.03,
    });
    applySubsurfaceScattering(this.batterPadMat, 'leatherPad');
    this.grilleMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      emissive: 0x334155,
      emissiveIntensity: 0.24,
      roughness: 0.22,
      metalness: 0.78,
    });
    this.batterAppearance = getTeamPlayerAppearance(this._playerTeamKey || 'ind', 'batter', 0);
    const batterFaceTex = createHumanFaceTexture({
      skinHex: this.batterAppearance.skinHex,
      hairHex: this.batterAppearance.hairHex,
      beardStyle: this.batterAppearance.beardStyle,
      eyeColor: this.batterAppearance.eyeColor,
      hasSunglasses: false,
      expression: 'focused',
    });
    this.batterSkinMat = new THREE.MeshStandardMaterial({
      color: this.batterAppearance.skinHex || 0xdca67e,
      normalMap: facePbr.normalMap || null,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.56,
      metalness: 0.02,
    });
    applySubsurfaceScattering(this.batterSkinMat, 'skin');
    this.batterFaceMat = new THREE.MeshStandardMaterial({
      color: batterFaceTex ? 0xffffff : this.batterAppearance.skinHex || 0xdca67e,
      map: batterFaceTex || null,
      normalMap: facePbr.normalMap || null,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: facePbr.roughnessMap || null,
      aoMap: facePbr.aoMap || null,
      aoMapIntensity: 0.55,
      roughness: 0.78,
      metalness: 0.02,
    });
    applySubsurfaceScattering(this.batterFaceMat, 'skin');
    this.batterBeardMat = new THREE.MeshStandardMaterial({
      color: this.batterAppearance.hairHex || 0x362820,
      roughness: 0.85,
      metalness: 0.02,
    });
    this.batterEyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x404040,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.02,
    });
    this.batterIrisMat = new THREE.MeshStandardMaterial({
      color: 0x1b120c,
      roughness: 0.14,
      metalness: 0.08,
    });
    this.stemGuardMat = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.72,
      metalness: 0.12,
    });
    this.helmetCrestMat = new THREE.MeshStandardMaterial({
      color: 0xe6c15c,
      roughness: 0.32,
      metalness: 0.62,
    });

    // Grounded pro batter standing side-on in classic Sachin/Kohli middle-leg guard (x = BASE_BATTER_X = -0.46!)
    // Seamless GPU SkinnedMesh hierarchical skeleton:
    // batterGroup -> batterPelvisGroup -> [batterSpinePivot -> batterTorsoPivot -> (batterNeck -> batterHead, shoulder/elbow bones),
    //                                      batterFrontHip -> thigh -> batterFrontKnee -> contoured pad -> batterFrontFoot,
    //                                      batterBackHip  -> thigh -> batterBackKnee  -> contoured pad -> batterBackFoot]
    const sg = this._getSharedSkinnedRigGeometries();
    this.batterGroup = new THREE.Group();
    this.batterGroup.position.set(BASE_BATTER_X, 0, POPPING_CREASE_Z + 0.04);
    this.scene.add(this.batterGroup);

    this.batterPelvisGroup = new THREE.Bone();
    this.batterPelvisGroup.position.set(0, 0.885, 0);
    this.batterGroup.add(this.batterPelvisGroup);

    // Sculpted anatomical hips & tailored waist belt bridging both thighs seamlessly into the torso (zero robot seams!)
    const pelvisBlock = new THREE.Mesh(sg.batterPelvis, this.playerTrouserMat);
    pelvisBlock.position.set(0, 0.008, 0);
    pelvisBlock.castShadow = true;
    this.batterPelvisGroup.add(pelvisBlock);

    const waistBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.138, 0.036, 18),
      new THREE.MeshStandardMaterial({ color: 0x1a222d, roughness: 0.65 })
    );
    waistBelt.scale.set(0.82, 1, 1.08);
    waistBelt.position.set(0, 0.052, 0);
    this.batterPelvisGroup.add(waistBelt);

    const beltBuckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.024, 0.036),
      this.helmetCrestMat
    );
    beltBuckle.position.set(0.114, 0.052, 0);
    this.batterPelvisGroup.add(beltBuckle);

    // Articulated multi-joint batter legs (sculpted anatomical thigh -> molded 3-roll pro batting pad -> athletic spikes)
    const hipSocketGeo = new THREE.SphereGeometry(0.072, 12, 10);
    const thighGeo = sg.batterThigh;
    this.batterThighGeo = thighGeo;
    const kneeJointGeo = new THREE.SphereGeometry(0.064, 12, 10);
    const padShinGeo = sg.batterPad;
    const padKneeRollGeo = new THREE.TorusGeometry(0.082, 0.016, 8, 16, Math.PI * 1.12);
    const padThighArchGeo = new THREE.CylinderGeometry(0.08, 0.088, 0.09, 14, 1, false, 0.02, Math.PI * 1.04);
    const padTopCapGeo = new THREE.SphereGeometry(0.082, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    // Flush, recessed dark calf pad straps hugging cleanly behind the shin (zero neon-orange bricks poking out!)
    const padStrapGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.015, 14, 1, false, Math.PI * 1.08, Math.PI * 0.84);
    const padStrapMat = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.78, metalness: 0.05 });
    const thighGuardGeo = new THREE.CapsuleGeometry(0.036, 0.135, 4, 8);
    const ankleGeo = new THREE.SphereGeometry(0.04, 10, 8);
    const shoeGeo = sg.batterShoe;
    const shoeSoleGeo = new THREE.BoxGeometry(0.088, 0.016, 0.215);
    const shoeLaceVampGeo = new THREE.BoxGeometry(0.046, 0.012, 0.078);
    const shoeHeelCapGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.044, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9);
    const shoeStripeGeo = new THREE.BoxGeometry(0.092, 0.018, 0.068);

    const buildArticulatedBatterLeg = (localX, localZ, isFront) => {
      const hip = new THREE.Group();
      hip.position.set(localX, -0.02, localZ);

      const hipSocket = new THREE.Mesh(hipSocketGeo, this.playerTrouserMat);
      hip.add(hipSocket);

      const thigh = new THREE.Mesh(thighGeo, this.playerTrouserMat);
      thigh.position.y = 0;
      thigh.castShadow = true;
      hip.add(thigh);

      if (isFront) {
        const thighGuard = new THREE.Mesh(thighGuardGeo, this.padMat);
        thighGuard.scale.set(0.62, 1.0, 1.12);
        thighGuard.position.set(0.048, -0.175, -0.028);
        hip.add(thighGuard);
      }

      const knee = new THREE.Group();
      knee.position.set(0, -0.39, 0);

      const kneeCap = new THREE.Mesh(kneeJointGeo, this.batterPadMat);
      knee.add(kneeCap);

      // Molded contoured international batting leg pad with sculpted vertical cane flutes, 3 knee rolls & top thigh arch
      const padGroup = new THREE.Group();
      padGroup.position.set(0.016, -0.205, 0);
      padGroup.scale.set(1.04, 1, 1.08);

      const padShin = new THREE.Mesh(padShinGeo, this.batterPadMat);
      padShin.castShadow = true;
      padShin.receiveShadow = true;
      padGroup.add(padShin);

      // 3 sculpted 3D horizontal knee-roll cushions across the front (+X) of the knee
      for (const rollY of [0.115, 0.165, 0.215]) {
        const roll = new THREE.Mesh(padKneeRollGeo, this.padMat);
        roll.rotation.x = Math.PI / 2;
        roll.rotation.z = -Math.PI * 0.56;
        roll.position.set(0.01, rollY, 0);
        padGroup.add(roll);
      }

      // Contoured top thigh-arch wing rising cleanly above the knee rolls on +X
      const padThighArch = new THREE.Mesh(padThighArchGeo, this.batterPadMat);
      padThighArch.position.y = 0.258;
      padGroup.add(padThighArch);

      const padTopCap = new THREE.Mesh(padTopCapGeo, this.padMat);
      padTopCap.scale.set(0.94, 0.44, 0.94);
      padTopCap.position.y = 0.302;
      padGroup.add(padTopCap);

      for (const strapY of [-0.12, 0.01, 0.115]) {
        const strap = new THREE.Mesh(padStrapGeo, padStrapMat);
        strap.position.set(-0.016, strapY, 0);
        padGroup.add(strap);
      }
      knee.add(padGroup);

      const foot = new THREE.Group();
      foot.rotation.order = 'ZYX';
      foot.position.set(0, -0.395, 0);
      const ankle = new THREE.Mesh(ankleGeo, this.padMat);
      foot.add(ankle);

      // Tapered athletic cricket spike boots pointed naturally toward +X off-side
      const shoeYaw = isFront ? Math.PI * 0.56 : Math.PI * 0.48;
      const shoeOffsetX = 0.042;
      const shoeOffsetZ = isFront ? -0.008 : 0.004;

      const shoe = new THREE.Mesh(shoeGeo, this.padMat);
      shoe.position.set(shoeOffsetX, -0.022, shoeOffsetZ);
      shoe.rotation.y = shoeYaw;
      shoe.castShadow = true;
      foot.add(shoe);

      const sole = new THREE.Mesh(shoeSoleGeo, this.stemGuardMat);
      sole.position.set(shoeOffsetX, -0.052, shoeOffsetZ);
      sole.rotation.y = shoeYaw;
      foot.add(sole);

      const laceVamp = new THREE.Mesh(shoeLaceVampGeo, this.playerAccentMat);
      laceVamp.position.set(shoeOffsetX + 0.022, 0.006, shoeOffsetZ);
      laceVamp.rotation.y = shoeYaw;
      foot.add(laceVamp);

      const heelCap = new THREE.Mesh(shoeHeelCapGeo, this.playerAccentMat);
      heelCap.position.set(shoeOffsetX - 0.068, -0.02, shoeOffsetZ);
      heelCap.rotation.y = shoeYaw;
      foot.add(heelCap);

      const stripe = new THREE.Mesh(shoeStripeGeo, this.playerAccentMat);
      stripe.position.set(shoeOffsetX, -0.024, shoeOffsetZ);
      stripe.rotation.y = shoeYaw;
      foot.add(stripe);

      knee.add(foot);
      hip.add(knee);
      this.batterPelvisGroup.add(hip);
      return { hip, knee, foot };
    };

    // Anatomical hip sockets tucked inside pelvis (±0.115m Z -> balanced shoulder-width pro stance)
    const frontLegRig = buildArticulatedBatterLeg(0.02, -0.115, true);
    const backLegRig = buildArticulatedBatterLeg(-0.02, 0.115, false);
    this.batterFrontHip = frontLegRig.hip;
    this.batterFrontKnee = frontLegRig.knee;
    this.batterFrontFoot = frontLegRig.foot;
    this.batterBackHip = backLegRig.hip;
    this.batterBackKnee = backLegRig.knee;
    this.batterBackFoot = backLegRig.foot;
    // Backward-compatible leg aliases
    this.batterFrontLeg = this.batterFrontHip;
    this.batterBackLeg = this.batterBackHip;

    // Articulated spine -> chest torso bones (hinges forward over +X ball, coils & uncoils explosively into shot!)
    this.batterSpinePivot = new THREE.Bone();
    this.batterSpinePivot.position.set(0, 0.05, 0);
    this.batterPelvisGroup.add(this.batterSpinePivot);

    this.batterTorsoPivot = new THREE.Bone();
    this.batterTorsoPivot.position.set(0, 0.02, 0);
    this.batterSpinePivot.add(this.batterTorsoPivot);

    // Seamless GPU SkinnedMesh athletic V-tapered jersey torso bridging pelvis -> spine -> shoulders with zero gaps!
    // Front chest crest/team name (u=0.69) faces +X; back #10 & "WCL PRO" (u=0.25) faces -X.
    this.batterTorsoGeo = sg.batterTorso;
    this.batterTorsoMesh = new THREE.SkinnedMesh(this.batterTorsoGeo, this.playerTorsoMat);
    this.batterTorsoMesh.castShadow = true;
    this.batterTorsoMesh.frustumCulled = false;
    this.batterPelvisGroup.add(this.batterTorsoMesh);

    // Shoulder bone origins for 2-bone skinned IK arms (smoothly tucked inside deltoid contour — ZERO robot torus rings!)
    const shoulderCapGeo = new THREE.SphereGeometry(0.048, 14, 12);
    this.batterFrontShoulderBone = new THREE.Bone();
    this.batterFrontShoulderBone.position.set(0.024, 0.455, -0.172);
    this.batterTorsoPivot.add(this.batterFrontShoulderBone);
    this.batterFrontElbowBone = new THREE.Bone();
    this.batterFrontElbowBone.position.set(0, -0.33, 0);
    this.batterFrontShoulderBone.add(this.batterFrontElbowBone);

    this.batterFrontShoulder = new THREE.Mesh(shoulderCapGeo, this.playerJerseyMat);
    this.batterFrontShoulder.scale.set(0.86, 0.84, 0.86);
    this.batterFrontShoulder.position.set(0.024, 0.455, -0.168);
    this.batterTorsoPivot.add(this.batterFrontShoulder);

    this.batterBackShoulderBone = new THREE.Bone();
    this.batterBackShoulderBone.position.set(0.014, 0.455, 0.172);
    this.batterTorsoPivot.add(this.batterBackShoulderBone);
    this.batterBackElbowBone = new THREE.Bone();
    this.batterBackElbowBone.position.set(0, -0.33, 0);
    this.batterBackShoulderBone.add(this.batterBackElbowBone);

    this.batterBackShoulder = new THREE.Mesh(shoulderCapGeo, this.playerJerseyMat);
    this.batterBackShoulder.scale.set(0.86, 0.84, 0.86);
    this.batterBackShoulder.position.set(0.014, 0.455, 0.168);
    this.batterTorsoPivot.add(this.batterBackShoulder);

    // Bind torso SkinnedMesh cleanly at rest pose
    this.batterGroup.updateMatrixWorld(true);
    this.batterTorsoMesh.bind(
      new THREE.Skeleton([this.batterPelvisGroup, this.batterSpinePivot, this.batterTorsoPivot])
    );
    this.batterTorsoMesh.normalizeSkinWeights();

    // Snug tailored cricket neckline collar + flush V-placket seated cleanly at base of neck (zero floating ring!)
    const jerseyCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.008, 8, 16),
      this.playerAccentMat
    );
    jerseyCollar.rotation.x = Math.PI / 2;
    jerseyCollar.position.set(0.012, 0.515, -0.02);
    this.batterTorsoPivot.add(jerseyCollar);

    const collarPlacket = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.062, 0.024),
      this.playerAccentMat
    );
    collarPlacket.position.set(0.082, 0.482, -0.014);
    collarPlacket.rotation.z = 0.22;
    this.batterTorsoPivot.add(collarPlacket);

    // Articulated sculpted anatomical neck -> sculpted human head + Contoured Matte Pro Cricket Helmet
    this.batterNeck = new THREE.Group();
    this.batterNeck.position.set(0.012, 0.545, -0.02);
    const batterNeckMesh = new THREE.Mesh(sg.neck, this.batterSkinMat);
    batterNeckMesh.position.y = -0.01;
    this.batterNeck.add(batterNeckMesh);
    this.batterTorsoPivot.add(this.batterNeck);

    this.batterHead = new THREE.Group();
    this.batterHead.position.set(0.008, 0.135, -0.01);

    // Sculpted front-facing international batsman head (u = 0.5 aligned to -Z straight toward bowler & TV Front Cam!)
    // Integrated brow ridge, recessed orbital sockets, nose bridge & jawline sculpted directly into mesh!
    const batterHeadGeo = sg.batterHead;
    this.batterHeadGeo = batterHeadGeo;
    const face = new THREE.Mesh(batterHeadGeo, this.batterFaceMat);
    face.castShadow = true;
    this.batterHead.add(face);
    this.batterFaceMesh = face;

    // 3D sculpted ears on both sides of the cranium
    const batterEarGeo = new THREE.SphereGeometry(0.016, 8, 8);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(batterEarGeo, this.batterSkinMat);
      ear.scale.set(0.45, 1.12, 0.7);
      ear.position.set(side * 0.09, -0.004, -0.002);
      this.batterHead.add(ear);
    }

    // Glossy Pro Cricket Helmet shell (curved temple/cheek guards sculpted directly into helmet shell — zero box ear-flaps!)
    const helmetShell = new THREE.Mesh(
      sg.batterHelmetShell,
      this.playerHelmetMat
    );
    helmetShell.castShadow = true;
    this.batterHead.add(helmetShell);

    const helmetPeak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.144, 0.016, 16, 1, false, Math.PI - 0.76, 1.52),
      this.playerAccentMat
    );
    helmetPeak.position.set(0, 0.044, -0.046);
    helmetPeak.rotation.x = 0.04;
    this.batterHead.add(helmetPeak);

    // Metallic team front badge crest centered above the visor peak
    const helmetCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.007, 6), this.helmetCrestMat);
    helmetCrest.rotation.x = Math.PI / 2;
    helmetCrest.position.set(0, 0.074, -0.118);
    this.batterHead.add(helmetCrest);

    const chinStrap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.0055, 6, 14, Math.PI * 0.85), this.stemGuardMat);
    chinStrap.rotation.x = Math.PI * 0.65;
    chinStrap.rotation.z = Math.PI * 0.08;
    chinStrap.position.set(0, -0.068, -0.022);
    this.batterHead.add(chinStrap);

    // Authentic ICC-mandated rear honeycomb stem neck-guard + subtle back hair taper
    const hairBackTuft = new THREE.Mesh(
      new THREE.SphereGeometry(0.086, 12, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.35),
      this.batterBeardMat
    );
    hairBackTuft.position.set(0, -0.01, 0.032);
    hairBackTuft.rotation.x = 0.28;
    this.batterHead.add(hairBackTuft);

    const stemGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.096, 0.074, 12, 1, false, -0.68, 1.36),
      this.stemGuardMat
    );
    stemGuard.position.set(0, -0.056, 0.042);
    this.batterHead.add(stemGuard);

    // Multi-bar brushed silver-titanium face grille: 3 horizontal curved bars + 2 vertical struts (wide open eye slot!)
    this.batterHelmetGrilleBars = [];
    for (const gy of [-0.022, -0.05, -0.076]) {
      const bar = new THREE.Mesh(
        new THREE.TorusGeometry(0.123, 0.0056, 6, 16, Math.PI * 0.78),
        this.grilleMat
      );
      bar.rotation.x = Math.PI / 2;
      bar.rotation.z = Math.PI + Math.PI * 0.11;
      bar.position.set(0, gy, -0.015);
      this.batterHead.add(bar);
      this.batterHelmetGrilleBars.push(bar);
    }
    const vertStrutGeo = new THREE.CylinderGeometry(0.0048, 0.0048, 0.078, 8);
    for (const sx of [-0.058, 0.058]) {
      const strut = new THREE.Mesh(vertStrutGeo, this.grilleMat);
      strut.position.set(sx, -0.046, -0.126);
      strut.rotation.x = 0.16;
      this.batterHead.add(strut);
      this.batterHelmetGrilleBars.push(strut);
    }
    this.batterNeck.add(this.batterHead);

    // Seamless 2-bone SkinnedMesh IK arms: continuous jersey short sleeves + bare athletic arms
    // bending organically at shoulder & elbow bones directly into batting gloves!
    const forearmGuardGeo = new THREE.CylinderGeometry(0.036, 0.039, 0.198, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.45);
    const forearmStrapGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.02, 14);
    const sweatbandGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.045, 14);
    // Sleek tapered wrist cuff (replaces detached floating sphere ball) tucked flush into glove cuff
    const wristCapGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.034, 12);
    this.forearmGuardMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.36,
      metalness: 0.04,
    });

    const batterArmMaterials = [this.playerJerseyMat, this.batterSkinMat];

    this.batterFrontArm = new THREE.SkinnedMesh(sg.batterArm, batterArmMaterials);
    this.batterFrontArm.position.copy(this.batterFrontShoulderBone.position);
    this.batterFrontArm.castShadow = true;
    this.batterFrontArm.frustumCulled = false;
    this.batterTorsoPivot.add(this.batterFrontArm);

    this.batterBackArm = new THREE.SkinnedMesh(sg.batterArm, batterArmMaterials);
    this.batterBackArm.position.copy(this.batterBackShoulderBone.position);
    this.batterBackArm.castShadow = true;
    this.batterBackArm.frustumCulled = false;
    this.batterTorsoPivot.add(this.batterBackArm);

    this.batterGroup.updateMatrixWorld(true);
    this.batterFrontArm.bind(
      new THREE.Skeleton([this.batterFrontShoulderBone, this.batterFrontElbowBone])
    );
    this.batterFrontArm.normalizeSkinWeights();
    this.batterBackArm.bind(
      new THREE.Skeleton([this.batterBackShoulderBone, this.batterBackElbowBone])
    );
    this.batterBackArm.normalizeSkinWeights();

    // Backward-compatible elbow & forearm attachment groups mounted onto elbow bones
    this.batterFrontElbow = this.batterFrontElbowBone;
    this.batterBackElbow = this.batterBackElbowBone;

    // Leading (left) forearm carries crisp white padded cricket forearm guard + team-accent straps & wrist sweatband
    this.batterFrontForearm = new THREE.Group();
    this.batterForearmGuard = new THREE.Mesh(forearmGuardGeo, this.forearmGuardMat);
    this.batterForearmGuard.position.set(0.005, -0.155, 0);
    this.batterFrontForearm.add(this.batterForearmGuard);
    for (const strapY of [-0.204, -0.108]) {
      const guardStrap = new THREE.Mesh(forearmStrapGeo, this.playerAccentMat);
      guardStrap.position.y = strapY;
      this.batterFrontForearm.add(guardStrap);
    }
    const frontSweatband = new THREE.Mesh(sweatbandGeo, this.playerAccentMat);
    frontSweatband.position.y = -0.264;
    this.batterFrontForearm.add(frontSweatband);
    this.batterFrontElbowBone.add(this.batterFrontForearm);

    // Trailing (right) forearm wrist sweatband
    this.batterBackForearm = new THREE.Group();
    const backSweatband = new THREE.Mesh(sweatbandGeo, this.playerAccentMat);
    backSweatband.position.y = -0.264;
    this.batterBackForearm.add(backSweatband);
    this.batterBackElbowBone.add(this.batterBackForearm);

    // Continuous wrist joint caps bridging forearms seamlessly into batting glove cuffs
    this.batterFrontWrist = new THREE.Mesh(wristCapGeo, this.playerAccentMat);
    this.scene.add(this.batterFrontWrist);
    this.batterBackWrist = new THREE.Mesh(wristCapGeo, this.playerAccentMat);
    this.scene.add(this.batterBackWrist);

    // Bat Root & Pivot (gripped cleanly together in V-grip near back hip/thigh crease!)
    this.batRoot = new THREE.Group();
    this.batRoot.position.set(BASE_BATTER_X + 0.14, 0.94, POPPING_CREASE_Z + 0.08);
    this.scene.add(this.batRoot);

    this.batPivot = new THREE.Group();
    this.batRoot.add(this.batPivot);

    // Rubber chevron grip handle hanging from y = 0 down to y = -0.34
    const handleGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.34, 16);
    this.batGripMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this._textures.willow.gripMap || null,
      normalMap: this._textures.willow.gripNormalMap || null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this._textures.willow.gripRoughnessMap || null,
      bumpMap: this._textures.willow.gripBumpMap || null,
      bumpScale: 0.006,
      roughness: 0.88,
      metalness: 0.04,
    });
    const handleMesh = new THREE.Mesh(handleGeo, this.batGripMat);
    handleMesh.position.set(0, -0.165, 0);
    handleMesh.castShadow = true;
    this.batPivot.add(handleMesh);

    // Sculpted international padded batting gloves (rounded bolsters + curved split fingers — zero boxy dorsal slabs!)
    const cuffGeo = new THREE.CylinderGeometry(0.044, 0.041, 0.05, 14);

    const buildProBattingGlove = (yOffset, isTopHand) => {
      const gloveGroup = new THREE.Group();
      gloveGroup.position.set(0, yOffset, 0);

      const sculptedGlove = new THREE.Mesh(
        isTopHand ? sg.batterGloveTop : sg.batterGloveBottom,
        this.padMat
      );
      sculptedGlove.castShadow = true;
      gloveGroup.add(sculptedGlove);

      // Angled terry-cloth wrist cuff + dedicated IK wristTarget where forearm terminates cleanly
      const cuffZ = isTopHand ? -0.016 : 0.018;
      const cuff = new THREE.Mesh(cuffGeo, this.playerAccentMat);
      cuff.position.set(-0.046, 0, cuffZ);
      cuff.rotation.z = Math.PI / 2;
      cuff.rotation.y = isTopHand ? -0.25 : 0.25;
      gloveGroup.add(cuff);

      const wristAnchor = new THREE.Object3D();
      wristAnchor.position.set(-0.056, 0, cuffZ);
      gloveGroup.add(wristAnchor);
      gloveGroup.userData.cuff = cuff;
      gloveGroup.userData.wristAnchor = wristAnchor;
      return gloveGroup;
    };

    // Both gloved hands sit snug together in an authentic V-grip on the willow handle
    this.batTopGlove = buildProBattingGlove(-0.078, true);
    this.batPivot.add(this.batTopGlove);

    this.batBottomGlove = buildProBattingGlove(-0.165, false);
    this.batPivot.add(this.batBottomGlove);

    // Team-accent top grip collar ring
    this.batCollarMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.accent,
      roughness: 0.42,
      metalness: 0.16,
    });
    const collarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023, 0.023, 0.03, 16),
      this.batCollarMat
    );
    collarMesh.position.set(0, -0.015, 0);
    this.batPivot.add(collarMesh);

    // Sculpted single English willow blade (y = -1.05 at toe up to y = -0.32 at shoulder + molded grip cone)
    const bladeGeo = sg.willowBatBlade || createSculptedBatBladeGeometry();
    this.batWillowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this._textures.willow.map || null,
      normalMap: this._textures.willow.normalMap || null,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: this._textures.willow.roughnessMap || null,
      aoMap: this._textures.willow.aoMap || null,
      aoMapIntensity: 0.58,
      bumpMap: this._textures.willow.bumpMap || null,
      bumpScale: 0.003,
      roughness: 0.72,
      metalness: 0.03,
    });
    this.batBladeMesh = new THREE.Mesh(bladeGeo, this.batWillowMat);
    this.batBladeMesh.position.set(0, -1.05, 0);
    this.batBladeMesh.castShadow = true;
    this.batBladeMesh.receiveShadow = true;
    this.batPivot.add(this.batBladeMesh);

    // Multi-frame swept willow bat swing motion-blur ribbon (tracks real 3D blade toe & shoulder across swing frames!)
    this.batBlurFanGeo = createBatBlurRibbonGeometry(this._batBlurSlices.length);
    this.batBlurFanMat = createBatBlurRibbonMaterial();
    this.batBlurFanMesh = new THREE.Mesh(this.batBlurFanGeo, this.batBlurFanMat);
    this.batBlurFanMesh.frustumCulled = false;
    this.batBlurFanMesh.visible = false;
    this.batBlurFanMesh.renderOrder = 3;
    this.scene.add(this.batBlurFanMesh);

    // Subtle flush dark-rubber toe guard tucked cleanly beneath the willow toe
    const toeMat = new THREE.MeshStandardMaterial({
      color: 0x1e2220,
      roughness: 0.78,
      metalness: 0.04,
    });
    const toeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.016, 0.032), toeMat);
    toeMesh.position.set(0, -1.054, -0.002);
    this.batPivot.add(toeMesh);

    // Ultra-subtle willow-tip impact glint arc (strictly on confirmed bat-ball contact — ZERO cartoon white crescent!)
    const strokeArcGeo = new THREE.RingGeometry(0.86, 1.04, 20, 1, -Math.PI * 0.32, Math.PI * 0.64);
    strokeArcGeo.rotateY(Math.PI / 2);
    this.strokeArcMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.strokeArcMesh = new THREE.Mesh(strokeArcGeo, this.strokeArcMat);
    this.strokeArcMesh.position.set(0, -0.08, 0);
    this.strokeArcMesh.visible = false;
    this.batPivot.add(this.strokeArcMesh);
    this._strokeGlowTimer = 0;
    this._strokeGlowColorHex = 0xfde68a;

    // Subtle, feather-edged grounded contact shadow under batter's poised planted stance (zero harsh smudges!)
    const softShadowTex = this._textures.contactShadow || null;
    const batterShadowGeo = new THREE.PlaneGeometry(0.56, 0.86);
    this.batterShadowMat = new THREE.MeshBasicMaterial({
      color: softShadowTex ? 0xffffff : 0x060908,
      map: softShadowTex,
      transparent: true,
      opacity: softShadowTex ? 0.28 : 0.14,
      depthWrite: false,
    });
    this.batterShadowMesh = new THREE.Mesh(batterShadowGeo, this.batterShadowMat);
    this.batterShadowMesh.rotation.x = -Math.PI / 2;
    this.batterShadowMesh.position.set(BASE_BATTER_X + 0.04, 0.022, POPPING_CREASE_Z + 0.04);
    this.scene.add(this.batterShadowMesh);

    // Subtle grounded bat-toe contact shadow (visible near turf, fades smoothly to 0 as bat lifts!)
    const batShadowGeo = new THREE.PlaneGeometry(0.24, 0.22);
    this.batShadowMat = new THREE.MeshBasicMaterial({
      color: softShadowTex ? 0xffffff : 0x060908,
      map: softShadowTex,
      transparent: true,
      opacity: softShadowTex ? 0.16 : 0.08,
      depthWrite: false,
    });
    this.batShadowMesh = new THREE.Mesh(batShadowGeo, this.batShadowMat);
    this.batShadowMesh.rotation.x = -Math.PI / 2;
    this.batShadowMesh.position.set(BASE_BATTER_X + 0.14, 0.023, POPPING_CREASE_Z + 0.14);
    this.scene.add(this.batShadowMesh);

    // Reusable vectors for 2-bone analytical arm IK, hand-to-ball tracking & world bat shadow
    this._tmpShoulderA = new THREE.Vector3();
    this._tmpShoulderB = new THREE.Vector3();
    this._tmpGloveA = new THREE.Vector3();
    this._tmpGloveB = new THREE.Vector3();
    this._tmpElbow = new THREE.Vector3();
    this._tmpBladePos = new THREE.Vector3();
    this._tmpArmMid = new THREE.Vector3();
    this._tmpArmDir = new THREE.Vector3();
    this._tmpPoleA = new THREE.Vector3();
    this._tmpPoleB = new THREE.Vector3();
    this._tmpHandPos = new THREE.Vector3();
    this._tmpHandPosB = new THREE.Vector3();
    this._upAxis = new THREE.Vector3(0, 1, 0);
  }

  _buildCricketBall() {
    const pal = getCricketThemePalette(this.isDark);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS_VISUAL, 28, 24);
    this.ballMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.04,
      clearcoat: pal.ballClearcoat,
      clearcoatRoughness: pal.ballClearcoatRoughness,
      normalScale: new THREE.Vector2(1.05, 1.05),
      aoMapIntensity: 0.65,
      envMapIntensity: 1.45,
      bumpScale: 0.006,
      emissive: pal.ballEmissive,
      emissiveIntensity: pal.ballEmissiveIntensity,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, this.ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(-0.35, 1.9, -9.2);
    this.scene.add(this.ballMesh);

    // Velocity-stretched 3D object-space motion-blur streak shell trailing fast deliveries & smashed shots!
    const blurConeGeo = new THREE.CylinderGeometry(BALL_RADIUS_VISUAL * 0.92, BALL_RADIUS_VISUAL * 0.24, 1.0, 12, 1, true);
    blurConeGeo.translate(0, -0.5, 0);
    this.ballMotionBlurMat = createBallMotionBlurMaterial(this.isDark);
    this.ballMotionBlurMesh = new THREE.Mesh(blurConeGeo, this.ballMotionBlurMat);
    this.ballMotionBlurMesh.visible = false;
    this.ballMotionBlurMesh.renderOrder = 3;
    this.scene.add(this.ballMotionBlurMesh);

    // Subtle crisp seam-tracking micro-halo (no blinding glowing orb; visual punch stays strictly on batsman's stroke!)
    this.ballHaloMat = new THREE.SpriteMaterial({
      map: this._textures.glow || null,
      color: this.isDark ? 0xf8fafc : 0xffe8e4,
      transparent: true,
      opacity: this.isDark ? 0.16 : 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ballHaloSprite = new THREE.Sprite(this.ballHaloMat);
    this.ballHaloSprite.scale.set(this.isDark ? 0.2 : 0.16, this.isDark ? 0.2 : 0.16, 1);
    this.ballMesh.add(this.ballHaloSprite);

    // Pooled subtle pace streak beads (crisp, faint on spin, reads faster on 135+ km/h express pace!)
    const trailGeo = new THREE.SphereGeometry(BALL_RADIUS_VISUAL * 0.62, 8, 8);
    this.deliveryTrailNodes = [];
    for (let i = 0; i < 8; i += 1) {
      const frac = 1 - i / 8;
      const mat = new THREE.MeshBasicMaterial({
        color: this.isDark ? 0xe2e8f0 : 0xdc2626,
        transparent: true,
        opacity: 0.18 * frac * frac,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(trailGeo, mat);
      mesh.scale.setScalar(0.28 + 0.48 * frac);
      mesh.visible = false;
      this.scene.add(mesh);
      this.deliveryTrailNodes.push({ mesh, mat, baseOpacity: 0.18 * frac * frac });
    }

    // Zero-allocation subtle flight-tracking pace ribbon (express speed reads cleanly without neon glare)
    const maxRibbonPts = 12;
    this._flightRibbonPositions = new Float32Array(maxRibbonPts * 3);
    const flightRibbonGeo = new THREE.BufferGeometry();
    flightRibbonGeo.setAttribute('position', new THREE.BufferAttribute(this._flightRibbonPositions, 3));
    flightRibbonGeo.setDrawRange(0, 0);
    this.flightTrailRibbonMat = new THREE.LineBasicMaterial({
      color: this.isDark ? 0xe2e8f0 : 0xfca5a5,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    this.flightTrailRibbon = new THREE.Line(flightRibbonGeo, this.flightTrailRibbonMat);
    this.flightTrailRibbon.frustumCulled = false;
    this.flightTrailRibbon.visible = false;
    this.scene.add(this.flightTrailRibbon);

    // Ground contact shadow directly beneath the ball (soft radial feather, scales smoothly with height)
    const softShadowTex = this._textures.contactShadow || null;
    const shadowGeo = new THREE.PlaneGeometry(0.32, 0.32);
    this.ballShadowMat = new THREE.MeshBasicMaterial({
      color: softShadowTex ? 0xffffff : 0x060908,
      map: softShadowTex,
      transparent: true,
      opacity: softShadowTex ? 0.36 : 0.24,
      depthWrite: false,
    });
    this.ballShadowMesh = new THREE.Mesh(shadowGeo, this.ballShadowMat);
    this.ballShadowMesh.rotation.x = -Math.PI / 2;
    this.ballShadowMesh.position.set(-0.35, 0.022, -9.2);
    this.scene.add(this.ballShadowMesh);
  }

  _getSharedSkinnedRigGeometries() {
    if (this._skinnedRigGeos) return this._skinnedRigGeos;
    this._skinnedRigGeos = {
      batterTorso: createSeamlessSkinnedTorsoGeometry({ isBatter: true }),
      batterArm: createSeamlessSkinnedLimbGeometry({
        upperLen: 0.33,
        lowerLen: 0.3,
        upperRadiusTop: 0.056,
        upperRadiusMid: 0.05,
        jointRadius: 0.042,
        lowerRadiusMid: 0.04,
        lowerRadiusEnd: 0.03,
        sleeveSplitFrac: 0.36,
      }),
      batterPelvis: createSculptedPelvisGeometry({ isBatter: true }),
      batterThigh: createSculptedHumanThighGeometry({ length: 0.39, isBatter: true }),
      neck: createSculptedNeckGeometry({ length: 0.115 }),
      batterHead: createSculptedHeadGeometry(0.104, Math.PI / 2),
      batterHelmetShell: createSculptedBattingHelmetGeometry(),
      batterGloveTop: createBattingGloveGeometry({ isTopHand: true }),
      batterGloveBottom: createBattingGloveGeometry({ isTopHand: false }),
      willowBatBlade: createSculptedWillowBatGeometry(),
      batterPad: createSculptedBattingPadGeometry(),
      batterShoe: createProCricketShoeGeometry(),
      keeperGauntletLeft: createSculptedKeeperGauntletGeometry({ isLeft: true }),
      keeperGauntletRight: createSculptedKeeperGauntletGeometry({ isLeft: false }),
      umpireCoatSkirt: createUmpireCoatSkirtGeometry(),
      torso: createSeamlessSkinnedTorsoGeometry({ isUmpire: false, isBatter: false }),
      umpireTorso: createSeamlessSkinnedTorsoGeometry({ isUmpire: true, isBatter: false }),
      head: createSculptedHeadGeometry(0.102, -Math.PI / 2),
    };
    return this._skinnedRigGeos;
  }

  _getSharedHumanRigGeometries() {
    if (this._humanRigGeos) return this._humanRigGeos;
    const sg = this._getSharedSkinnedRigGeometries();
    // Reuse sculpted pro cricket boot shell geometry for sharp athletic toe box & heel counter across all players
    const shoeGeo = sg.batterShoe;
    const soleGeo = new THREE.BoxGeometry(0.078, 0.016, 0.2);

    // Realistic curved-brim ICC umpire sunhat (sloped wide brim with soft downward edge droop + contoured crown)
    const sunhatBrimLathe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.104, 0.012),
        new THREE.Vector2(0.138, 0.008),
        new THREE.Vector2(0.174, -0.002),
        new THREE.Vector2(0.208, -0.016),
        new THREE.Vector2(0.205, -0.022),
        new THREE.Vector2(0.168, -0.009),
        new THREE.Vector2(0.104, 0.003),
      ],
      22
    );
    const sunhatCrownLathe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.114, 0.0),
        new THREE.Vector2(0.112, 0.042),
        new THREE.Vector2(0.102, 0.082),
        new THREE.Vector2(0.082, 0.098),
        new THREE.Vector2(0.0, 0.094),
      ],
      18
    );

    this._humanRigGeos = {
      pelvis: createSculptedPelvisGeometry({ isBatter: false }),
      belt: new THREE.CylinderGeometry(0.128, 0.132, 0.036, 16),
      collar: new THREE.TorusGeometry(0.058, 0.012, 8, 16),
      neck: sg.neck,
      // Sculpted anatomical head preserving u = 0.5 aligned directly with local +Z forward
      head: sg.head,
      ear: new THREE.SphereGeometry(0.016, 8, 8),
      hairAthletic: createSculptedHairGeometry({ style: 'athletic' }),
      hairFade: createSculptedHairGeometry({ style: 'fade' }),
      hairShort: createSculptedHairGeometry({ style: 'short' }),
      hairWavy: createSculptedHairGeometry({ style: 'wavy' }),
      hairCropped: createSculptedHairGeometry({ style: 'cropped' }),
      capCrown: new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capBrim: new THREE.CylinderGeometry(0.122, 0.126, 0.013, 14, 1, false, -0.78, 1.56),
      helmetShell: new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmetPeak: new THREE.CylinderGeometry(0.128, 0.138, 0.015, 14, 1, false, -0.78, 1.56),
      helmetGrilleBar: new THREE.TorusGeometry(0.115, 0.0046, 6, 14, Math.PI * 0.78),
      helmetGrilleStrut: new THREE.CylinderGeometry(0.0042, 0.0042, 0.082, 8),
      helmetCrest: new THREE.CylinderGeometry(0.019, 0.014, 0.007, 6),
      helmetChinStrap: new THREE.TorusGeometry(0.088, 0.0052, 6, 14, Math.PI * 0.85),
      helmetStemGuard: new THREE.CylinderGeometry(0.084, 0.092, 0.068, 12, 1, false, Math.PI - 0.68, 1.36),
      sunhatBrim: sunhatBrimLathe,
      sunhatCrown: sunhatCrownLathe,
      sunhatBand: new THREE.CylinderGeometry(0.114, 0.115, 0.022, 18),
      sunglasses: createSculptedSportSunglassesGeometry(),
      shoulder: new THREE.SphereGeometry(0.044, 12, 10),
      upperArm: createSculptedHumanUpperArmGeometry({ length: 0.275, sleeveFrac: 0.52 }),
      umpireUpperArm: createSculptedHumanUpperArmGeometry({ length: 0.275, sleeveFrac: 0 }),
      elbow: new THREE.SphereGeometry(0.036, 10, 8),
      forearm: createSculptedHumanForearmGeometry({ length: 0.245 }),
      handLeft: createSculptedHumanHandGeometry({ isLeft: true }),
      handRight: createSculptedHumanHandGeometry({ isLeft: false }),
      hip: new THREE.SphereGeometry(0.066, 12, 10),
      thigh: createSculptedHumanThighGeometry({ length: 0.42, isBatter: false }),
      knee: new THREE.SphereGeometry(0.049, 10, 8),
      shin: createSculptedHumanCalfGeometry({ length: 0.4 }),
      ankle: new THREE.SphereGeometry(0.033, 8, 6),
      shoe: shoeGeo,
      sole: soleGeo,
      shoeStripe: new THREE.BoxGeometry(0.086, 0.015, 0.06),
      capButton: new THREE.SphereGeometry(0.014, 8, 6),
      shadow: new THREE.PlaneGeometry(0.84, 0.84),
    };
    this._beltMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.72, metalness: 0.08 });
    this._shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.8 });
    this._sunglassesFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.55 });
    this._sunglassesLensMat = new THREE.MeshStandardMaterial({
      color: 0x0b2239,
      emissive: 0x0f3b32,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.78,
    });
    this._hatBandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    return this._humanRigGeos;
  }

  _createPlayerAppearanceMaterials({
    teamId = 'aus',
    primaryHex = '#d4a017',
    accentHex = '#146b3a',
    teamCode = 'AUS',
    role = 'fielder',
    index = 0,
    expression = 'focused',
  } = {}) {
    const appearance = getTeamPlayerAppearance(teamId, role, index);
    const faceTex = createHumanFaceTexture({
      skinHex: appearance.skinHex,
      hairHex: appearance.hairHex,
      beardStyle: appearance.beardStyle,
      eyeColor: appearance.eyeColor,
      // 3D curved wrap-around sunglassesGroup renders on-head — skip duplicate 2D painted lenses!
      hasSunglasses: false,
      has3DSunglasses: Boolean(appearance.hasSunglasses),
      expression,
    });
    const jerseyTex = createCricketerJerseyTexture({
      primaryHex,
      accentHex,
      number: appearance.jerseyNumber,
      teamCode,
      role,
    });
    const fabricPbr = this._textures?.fabricPbr || {};
    const facePbr = this._textures?.facePbr || {};
    const skinMat = new THREE.MeshStandardMaterial({
      color: appearance.skinHex || '#c99672',
      normalMap: facePbr.normalMap || null,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.62,
      metalness: 0.02,
    });
    applySubsurfaceScattering(skinMat, 'skin');
    const faceMat = new THREE.MeshStandardMaterial({
      color: faceTex ? 0xffffff : appearance.skinHex || '#c99672',
      map: faceTex || null,
      normalMap: facePbr.normalMap || null,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: facePbr.roughnessMap || null,
      aoMap: facePbr.aoMap || null,
      aoMapIntensity: 0.55,
      roughness: 0.78,
      metalness: 0.02,
    });
    applySubsurfaceScattering(faceMat, 'skin');
    const hairMat = new THREE.MeshStandardMaterial({
      color: appearance.hairHex || '#1a1614',
      roughness: 0.86,
      metalness: 0.04,
    });
    const torsoMat = new THREE.MeshStandardMaterial({
      color: jerseyTex ? 0xffffff : primaryHex,
      map: jerseyTex || null,
      normalMap: fabricPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: fabricPbr.roughnessMap || null,
      aoMap: fabricPbr.aoMap || null,
      aoMapIntensity: 0.48,
      bumpMap: this._textures?.fabricWeave || null,
      bumpScale: 0.003,
      roughness: 0.72,
      metalness: 0.04,
    });
    applySubsurfaceScattering(torsoMat, 'fabric');
    return { appearance, skinMat, faceMat, hairMat, torsoMat };
  }

  _refreshHumanRigAppearance(rig, { teamId, primaryHex, accentHex, teamCode, role, index = 0, expression = 'focused' }) {
    if (!rig) return;
    const appearance = getTeamPlayerAppearance(teamId, role, index);
    rig.appearance = appearance;
    const faceTex = createHumanFaceTexture({
      skinHex: appearance.skinHex,
      hairHex: appearance.hairHex,
      beardStyle: appearance.beardStyle,
      eyeColor: appearance.eyeColor,
      // 3D curved wrap-around sunglassesGroup renders on-head — skip duplicate 2D painted lenses!
      hasSunglasses: false,
      has3DSunglasses: Boolean(appearance.hasSunglasses),
      expression,
    });
    const jerseyTex = createCricketerJerseyTexture({
      primaryHex,
      accentHex,
      number: appearance.jerseyNumber,
      teamCode,
      role,
    });
    if (rig.skinMat) {
      rig.skinMat.color.set(appearance.skinHex || '#c99672');
      rig.skinMat.needsUpdate = true;
    }
    if (rig.faceMat) {
      rig.faceMat.map = faceTex || null;
      rig.faceMat.color.set(faceTex ? '#ffffff' : appearance.skinHex || '#c99672');
      rig.faceMat.needsUpdate = true;
    }
    if (rig.hairMat) {
      rig.hairMat.color.set(appearance.hairHex || '#1a1614');
      rig.hairMat.needsUpdate = true;
    }
    if (rig.torsoMat) {
      rig.torsoMat.map = jerseyTex || null;
      rig.torsoMat.color.set(jerseyTex ? '#ffffff' : primaryHex);
      rig.torsoMat.needsUpdate = true;
    }
    if (rig.sunglassesGroup) {
      rig.sunglassesGroup.visible = Boolean(appearance.hasSunglasses);
    }
    const capStyle = appearance.capStyle || 'cap';
    if (rig.capGroup) rig.capGroup.visible = capStyle === 'cap';
    if (rig.helmetGroup) rig.helmetGroup.visible = capStyle === 'helmet';
    if (rig.sunhatGroup) rig.sunhatGroup.visible = capStyle === 'sunhat';
    if (rig.hairGroup) rig.hairGroup.visible = capStyle === 'none' || capStyle === 'cap';
  }

  /**
   * Builds a sculpted, anatomical, multi-joint articulated human cricketer skeleton:
   * root -> pelvis -> [spine -> chest -> (neck -> head, leftShoulder -> leftElbow -> leftHand,
   *                                       rightShoulder -> rightElbow -> rightHand),
   *                    leftHip -> leftKnee -> leftFoot, rightHip -> rightKnee -> rightFoot].
   * Uses sculpted LatheGeometry torso/limbs, expressive human face texture (u = 0.5 -> +Z),
   * 3D nose/ears/hair/sunglasses/headwear, and sculpted human hands!
   */
  _createOrganicHumanRig({
    jerseyMat,
    torsoMat = null,
    accentMat,
    trouserMat,
    skinMat,
    faceMat = null,
    hairMat = null,
    shoeMat,
    capPrimaryMat,
    capBrimMat,
    appearance = null,
    role = 'fielder',
    playerIndex = 0,
    castShadow = true,
  }) {
    const g = this._getSharedHumanRigGeometries();
    const sg = this._getSharedSkinnedRigGeometries();
    const resolvedTorsoMat = torsoMat || jerseyMat;
    const resolvedFaceMat = faceMat || skinMat;
    const resolvedHairMat = hairMat || this._beltMat;
    const capStyle = appearance?.capStyle || (role === 'umpire' ? 'sunhat' : role === 'keeper' ? 'helmet' : role === 'bowler' ? 'none' : 'cap');
    const isUmpire = role === 'umpire';

    const root = new THREE.Group();
    const shadow = new THREE.Mesh(g.shadow, this.playerShadowDiscMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.024;
    root.add(shadow);

    const pelvis = new THREE.Bone();
    pelvis.position.y = 0.88;
    root.add(pelvis);

    const pelvisMesh = new THREE.Mesh(g.pelvis, trouserMat);
    pelvisMesh.scale.set(0.9, 0.94, 0.9);
    pelvisMesh.position.set(0, -0.024, 0);
    pelvisMesh.castShadow = castShadow;
    pelvis.add(pelvisMesh);

    const belt = new THREE.Mesh(g.belt, this._beltMat);
    belt.scale.set(0.98, 0.78, 0.76);
    belt.position.y = 0.008;
    pelvis.add(belt);

    let coatSkirtMesh = null;
    if (isUmpire && sg.umpireCoatSkirt) {
      // Use clean solid coat fabric on lower skirt so chest lapels & tie never duplicate onto hips
      coatSkirtMesh = new THREE.Mesh(sg.umpireCoatSkirt, jerseyMat);
      coatSkirtMesh.position.set(0, 0.015, 0);
      coatSkirtMesh.castShadow = castShadow;
      pelvis.add(coatSkirtMesh);
    }

    // Articulated spine -> chest hierarchy; hero close-ups (bowler/keeper) get GPU SkinnedMesh torsos,
    // while distant fielders & umpire reuse the exact sculpted torso geometry cleanly with zero bone-texture overhead!
    const useSkinnedTorso = role === 'bowler' || role === 'keeper';
    const spine = new THREE.Bone();
    spine.position.y = 0.05;
    pelvis.add(spine);

    const chest = new THREE.Bone();
    chest.position.y = 0.16;
    spine.add(chest);

    const torsoGeo = isUmpire ? sg.umpireTorso : sg.torso;
    const torsoMesh = useSkinnedTorso
      ? new THREE.SkinnedMesh(torsoGeo, resolvedTorsoMat)
      : new THREE.Mesh(torsoGeo, resolvedTorsoMat);
    torsoMesh.castShadow = castShadow;
    torsoMesh.frustumCulled = false;
    if (useSkinnedTorso) {
      pelvis.add(torsoMesh);
    } else {
      torsoMesh.position.y = -0.05;
      spine.add(torsoMesh);
    }

    const collar = new THREE.Mesh(g.collar, isUmpire ? resolvedTorsoMat : accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.36;
    chest.add(collar);

    // Sculpted neck -> expressive sculpted human head (u = 0.5 aligned to +Z forward!)
    const neck = new THREE.Group();
    neck.position.y = 0.345;
    const neckMesh = new THREE.Mesh(g.neck, skinMat);
    neck.add(neckMesh);
    chest.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.145, 0.01);
    const headMesh = new THREE.Mesh(g.head, resolvedFaceMat);
    headMesh.castShadow = castShadow;
    head.add(headMesh);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(g.ear, skinMat);
      ear.scale.set(0.45, 1.12, 0.7);
      ear.position.set(side * 0.088, -0.004, 0.002);
      head.add(ear);
    }

    // Single contoured sculpted athletic hairstyle shell (replaces stacked overlapping robot spheres!)
    const hairGroup = new THREE.Group();
    const hairStyleRaw = String(appearance?.hairStyle || 'short').toLowerCase();
    const hairGeo =
      hairStyleRaw === 'fade'
        ? g.hairFade
        : hairStyleRaw === 'curly' || hairStyleRaw === 'textured' || hairStyleRaw === 'wavy'
          ? g.hairWavy
          : hairStyleRaw === 'buzz' || hairStyleRaw === 'cropped'
            ? g.hairCropped
            : hairStyleRaw === 'short'
              ? g.hairShort
              : g.hairAthletic;
    const hairMesh = new THREE.Mesh(hairGeo, resolvedHairMat);
    hairGroup.add(hairMesh);
    hairGroup.visible = capStyle === 'none' || capStyle === 'cap';
    head.add(hairGroup);

    // Cricket Cap headwear group
    const capGroup = new THREE.Group();
    const capCrown = new THREE.Mesh(g.capCrown, capPrimaryMat);
    capCrown.position.y = 0.02;
    capGroup.add(capCrown);
    const capButton = new THREE.Mesh(g.capButton, capBrimMat);
    capButton.position.set(0, 0.13, 0);
    capGroup.add(capButton);
    const capBrim = new THREE.Mesh(g.capBrim, capBrimMat);
    capBrim.position.set(0, 0.03, 0.056);
    capBrim.rotation.x = 0.12;
    capGroup.add(capBrim);
    capGroup.visible = capStyle === 'cap';
    head.add(capGroup);

    // Keeper / Batter style protective Helmet headwear group (4-bar + 2 vertical strut titanium grille + crest + chin strap + stem guard!)
    const helmetGroup = new THREE.Group();
    const helmetShell = new THREE.Mesh(g.helmetShell, capPrimaryMat);
    helmetShell.position.y = 0.018;
    helmetGroup.add(helmetShell);
    const helmetPeak = new THREE.Mesh(g.helmetPeak, capBrimMat);
    helmetPeak.position.set(0, 0.042, 0.046);
    helmetPeak.rotation.x = -0.04;
    helmetGroup.add(helmetPeak);
    const helmetCrest = new THREE.Mesh(g.helmetCrest, this.helmetCrestMat || capBrimMat);
    helmetCrest.rotation.x = Math.PI / 2;
    helmetCrest.position.set(0, 0.074, 0.114);
    helmetGroup.add(helmetCrest);
    const helmetGrilleBars = [];
    const grilleMaterial = this.grilleMat || this._sunglassesFrameMat;
    for (const gy of [-0.014, -0.036, -0.058, -0.078]) {
      const bar = new THREE.Mesh(g.helmetGrilleBar, grilleMaterial);
      bar.rotation.x = Math.PI / 2;
      bar.rotation.z = Math.PI * 0.11;
      bar.position.set(0, gy, 0.014);
      helmetGroup.add(bar);
      helmetGrilleBars.push(bar);
    }
    for (const sx of [-0.054, 0.054]) {
      const strut = new THREE.Mesh(g.helmetGrilleStrut, grilleMaterial);
      strut.position.set(sx, -0.046, 0.116);
      strut.rotation.x = -0.16;
      helmetGroup.add(strut);
      helmetGrilleBars.push(strut);
    }
    const helmetChinStrap = new THREE.Mesh(g.helmetChinStrap, this.stemGuardMat || this._beltMat);
    helmetChinStrap.rotation.x = -Math.PI * 0.65;
    helmetChinStrap.rotation.z = Math.PI * 0.08;
    helmetChinStrap.position.set(0, -0.066, 0.02);
    helmetGroup.add(helmetChinStrap);
    const helmetStemGuard = new THREE.Mesh(g.helmetStemGuard, this.stemGuardMat || this._beltMat);
    helmetStemGuard.position.set(0, -0.054, -0.042);
    helmetGroup.add(helmetStemGuard);
    helmetGroup.visible = capStyle === 'helmet';
    head.add(helmetGroup);

    // Umpire Realistic Wide-Brim Sunhat headwear group
    const sunhatGroup = new THREE.Group();
    const sunhatBrim = new THREE.Mesh(g.sunhatBrim, capPrimaryMat);
    sunhatBrim.position.y = 0.064;
    sunhatGroup.add(sunhatBrim);
    const sunhatCrown = new THREE.Mesh(g.sunhatCrown, capPrimaryMat);
    sunhatCrown.position.y = 0.072;
    sunhatGroup.add(sunhatCrown);
    const sunhatBand = new THREE.Mesh(g.sunhatBand, this._hatBandMat);
    sunhatBand.position.y = 0.084;
    sunhatGroup.add(sunhatBand);
    sunhatGroup.visible = capStyle === 'sunhat';
    head.add(sunhatGroup);

    // Sleek sculpted wrap-around athletic cricket sunglasses shield when appearance.hasSunglasses is true
    const sunglassesGroup = new THREE.Group();
    const sunglassesMesh = new THREE.Mesh(g.sunglasses, this._sunglassesLensMat);
    sunglassesGroup.add(sunglassesMesh);
    sunglassesGroup.visible = Boolean(appearance?.hasSunglasses);
    head.add(sunglassesGroup);

    neck.add(head);

    // Articulated 2-bone organic human arms: seamless contoured sleeve-to-bicep, tapered forearm & sculpted hand (zero robot cylinders/boxes!)
    const upperArmMat = isUmpire ? resolvedTorsoMat : [jerseyMat, skinMat];
    const upperArmGeo = isUmpire ? g.umpireUpperArm : g.upperArm;
    const buildArm = (xOffset, isLeft) => {
      const shoulder = new THREE.Group();
      // Seat shoulder joint directly into sculpted torso deltoid shelf (y_chest=0.284 -> y_pelvis=0.494)
      shoulder.position.set(xOffset, 0.284, 0);

      const deltoid = new THREE.Mesh(g.shoulder, isUmpire ? resolvedTorsoMat : jerseyMat);
      deltoid.scale.set(0.8, 0.82, 0.78);
      deltoid.position.set(isLeft ? -0.01 : 0.01, -0.004, 0);
      shoulder.add(deltoid);

      const upperArm = new THREE.Mesh(upperArmGeo, upperArmMat);
      upperArm.castShadow = castShadow;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.275;
      const elbowCap = new THREE.Mesh(g.elbow, isUmpire ? resolvedTorsoMat : skinMat);
      elbow.add(elbowCap);

      const forearm = new THREE.Mesh(g.forearm, isUmpire ? resolvedTorsoMat : skinMat);
      forearm.castShadow = castShadow;
      elbow.add(forearm);

      const hand = new THREE.Group();
      hand.position.y = -0.245;
      const handMesh = new THREE.Mesh(isLeft ? g.handLeft : g.handRight, skinMat);
      hand.add(handMesh);

      elbow.add(hand);
      shoulder.add(elbow);
      chest.add(shoulder);
      return { shoulder, elbow, hand, upperArm, forearm };
    };

    const shoulderHalfSpan = isUmpire ? 0.178 : 0.186;
    const leftArmRig = buildArm(shoulderHalfSpan, true);
    const rightArmRig = buildArm(-shoulderHalfSpan, false);

    // Articulated 2-bone organic human legs with sculpted thighs, athletic calves & pro cricket spikes
    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset * 0.94, -0.032, 0);

      const hipSocket = new THREE.Mesh(g.hip, trouserMat);
      hipSocket.scale.set(0.86, 0.92, 0.86);
      hip.add(hipSocket);

      const thigh = new THREE.Mesh(g.thigh, trouserMat);
      thigh.castShadow = castShadow;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;

      const kneeCap = new THREE.Mesh(g.knee, trouserMat);
      knee.add(kneeCap);

      const shin = new THREE.Mesh(g.shin, trouserMat);
      shin.castShadow = castShadow;
      knee.add(shin);

      const foot = new THREE.Group();
      foot.position.y = -0.4;

      const ankle = new THREE.Mesh(g.ankle, shoeMat);
      foot.add(ankle);

      const shoe = new THREE.Mesh(g.shoe, shoeMat);
      shoe.position.set(0, -0.032, 0.042);
      foot.add(shoe);

      if (!isUmpire) {
        const shoeStripe = new THREE.Mesh(g.shoeStripe, accentMat);
        shoeStripe.position.set(0, -0.026, 0.042);
        foot.add(shoeStripe);
      }

      const sole = new THREE.Mesh(g.sole, this._shoeSoleMat);
      sole.position.set(0, -0.058, 0.042);
      foot.add(sole);

      knee.add(foot);
      hip.add(knee);
      pelvis.add(hip);
      return { hip, knee, foot, thigh, shin };
    };

    const leftLegRig = buildLeg(0.102);
    const rightLegRig = buildLeg(-0.102);

    if (useSkinnedTorso) {
      root.updateMatrixWorld(true);
      torsoMesh.bind(new THREE.Skeleton([pelvis, spine, chest]));
      torsoMesh.normalizeSkinWeights();
    }

    const shadowCasters = [
      pelvisMesh,
      torsoMesh,
      headMesh,
      leftArmRig.upperArm,
      leftArmRig.forearm,
      rightArmRig.upperArm,
      rightArmRig.forearm,
      leftLegRig.thigh,
      leftLegRig.shin,
      rightLegRig.thigh,
      rightLegRig.shin,
    ];

    return {
      root,
      shadow,
      shadowCasters,
      pelvis,
      spine,
      chest,
      neck,
      head,
      headMesh,
      torsoMesh,
      coatSkirtMesh,
      appearance,
      role,
      playerIndex,
      skinMat,
      faceMat: resolvedFaceMat,
      hairMat: resolvedHairMat,
      torsoMat: resolvedTorsoMat,
      hairGroup,
      capGroup,
      helmetGroup,
      helmetGrilleBars,
      sunhatGroup,
      sunglassesGroup,
      leftShoulder: leftArmRig.shoulder,
      leftElbow: leftArmRig.elbow,
      leftHand: leftArmRig.hand,
      rightShoulder: rightArmRig.shoulder,
      rightElbow: rightArmRig.elbow,
      rightHand: rightArmRig.hand,
      leftHip: leftLegRig.hip,
      leftKnee: leftLegRig.knee,
      leftFoot: leftLegRig.foot,
      rightHip: rightLegRig.hip,
      rightKnee: rightLegRig.knee,
      rightFoot: rightLegRig.foot,
    };
  }

  _setHumanRigCastShadow(rig, enabled) {
    if (!rig || !Array.isArray(rig.shadowCasters)) return;
    const flag = Boolean(enabled);
    if (rig._castShadowEnabled === flag) return;
    rig._castShadowEnabled = flag;
    for (let i = 0; i < rig.shadowCasters.length; i += 1) {
      const m = rig.shadowCasters[i];
      if (m) m.castShadow = flag;
    }
  }

  _applyHumanPose(rig, pose, alpha = 1) {
    const lerpVec3Rot = (obj, arr) => {
      if (alpha >= 0.999) {
        obj.rotation.set(arr[0], arr[1], arr[2]);
      } else {
        obj.rotation.x += (arr[0] - obj.rotation.x) * alpha;
        obj.rotation.y += (arr[1] - obj.rotation.y) * alpha;
        obj.rotation.z += (arr[2] - obj.rotation.z) * alpha;
      }
    };
    if (alpha >= 0.999) {
      rig.pelvis.position.y = pose.pelvisY;
    } else {
      rig.pelvis.position.y += (pose.pelvisY - rig.pelvis.position.y) * alpha;
    }
    lerpVec3Rot(rig.pelvis, pose.pelvisRot);
    lerpVec3Rot(rig.spine, pose.spineRot);
    lerpVec3Rot(rig.chest, pose.chestRot);
    lerpVec3Rot(rig.head, pose.headRot);
    lerpVec3Rot(rig.leftHip, pose.leftHip);
    lerpVec3Rot(rig.leftKnee, pose.leftKnee);
    lerpVec3Rot(rig.leftFoot, pose.leftFoot);
    lerpVec3Rot(rig.rightHip, pose.rightHip);
    lerpVec3Rot(rig.rightKnee, pose.rightKnee);
    lerpVec3Rot(rig.rightFoot, pose.rightFoot);
    lerpVec3Rot(rig.leftShoulder, pose.leftShoulder);
    lerpVec3Rot(rig.leftElbow, pose.leftElbow);
    lerpVec3Rot(rig.rightShoulder, pose.rightShoulder);
    lerpVec3Rot(rig.rightElbow, pose.rightElbow);
  }

  _buildBowler() {
    const weaveBump = this._textures?.fabricWeave || null;
    const fabricPbr = this._textures?.fabricPbr || {};
    this.opponentJerseyMat = new THREE.MeshStandardMaterial({
      color: this.opponentColors.primary,
      normalMap: fabricPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: fabricPbr.roughnessMap || null,
      aoMap: fabricPbr.aoMap || null,
      aoMapIntensity: 0.48,
      bumpMap: weaveBump,
      bumpScale: 0.003,
      roughness: 0.72,
      metalness: 0.05,
    });
    applySubsurfaceScattering(this.opponentJerseyMat, 'fabric');
    this.opponentAccentMat = new THREE.MeshStandardMaterial({
      color: this.opponentColors.accent,
      roughness: 0.55,
      metalness: 0.08,
    });
    this.opponentTrouserMat = new THREE.MeshStandardMaterial({
      color: this.opponentColors.primary,
      normalMap: fabricPbr.normalMap || null,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: fabricPbr.roughnessMap || null,
      aoMap: fabricPbr.aoMap || null,
      aoMapIntensity: 0.48,
      bumpMap: weaveBump,
      bumpScale: 0.003,
      roughness: 0.76,
      metalness: 0.03,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: 0xc99672,
      roughness: 0.64,
      metalness: 0.02,
    });
    applySubsurfaceScattering(this.skinMat, 'skin');
    this.shoeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f0,
      roughness: 0.45,
      metalness: 0.05,
    });
    const softShadowTex = this._textures.contactShadow || null;
    this.playerShadowDiscMat = new THREE.MeshBasicMaterial({
      color: softShadowTex ? 0xffffff : 0x050807,
      map: softShadowTex,
      transparent: true,
      opacity: softShadowTex ? 0.34 : 0.18,
      depthWrite: false,
    });

    const oppPrimaryCss = hexNumberToCss(this.opponentColors.primary, '#d4a017');
    const oppAccentCss = hexNumberToCss(this.opponentColors.accent, '#146b3a');
    const bowlerMats = this._createPlayerAppearanceMaterials({
      teamId: this._opponentTeamKey || 'aus',
      primaryHex: oppPrimaryCss,
      accentHex: oppAccentCss,
      teamCode: this._opponentTeamCode || 'AUS',
      role: 'bowler',
      index: 0,
      expression: 'intense',
    });

    this.bowlerRig = this._createOrganicHumanRig({
      jerseyMat: this.opponentJerseyMat,
      torsoMat: bowlerMats.torsoMat,
      accentMat: this.opponentAccentMat,
      trouserMat: this.opponentTrouserMat,
      skinMat: bowlerMats.skinMat,
      faceMat: bowlerMats.faceMat,
      hairMat: bowlerMats.hairMat,
      shoeMat: this.shoeMat,
      capPrimaryMat: this.opponentJerseyMat,
      capBrimMat: this.opponentAccentMat,
      appearance: bowlerMats.appearance,
      role: 'bowler',
      playerIndex: 0,
      castShadow: true,
    });
    this.bowlerGroup = this.bowlerRig.root;
    this.bowlerGroup.position.set(0.34, 0, -16.2);
    this.scene.add(this.bowlerGroup);

    // Expose convenient & backward-compatible joint references
    this.bowlerPelvis = this.bowlerRig.pelvis;
    this.bowlerTorso = this.bowlerRig.spine;
    this.bowlerLeftArm = this.bowlerRig.leftShoulder;
    this.bowlerLeftElbow = this.bowlerRig.leftElbow;
    this.bowlerLeftHand = this.bowlerRig.leftHand;
    this.bowlerRightArm = this.bowlerRig.rightShoulder;
    this.bowlerRightElbow = this.bowlerRig.rightElbow;
    this.bowlerRightHand = this.bowlerRig.rightHand;
    this.bowlerLeftLeg = this.bowlerRig.leftHip;
    this.bowlerLeftKnee = this.bowlerRig.leftKnee;
    this.bowlerRightLeg = this.bowlerRig.rightHip;
    this.bowlerRightKnee = this.bowlerRig.rightKnee;
    this.bowlerShadowMesh = this.bowlerRig.shadow;
  }

  _buildUmpire() {
    // Sculpted human bowler-end Umpire behind non-striker stumps (tailored white coat, veteran mustached face, wide-brim sunhat!)
    const coatBaseMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.72, metalness: 0.03 });
    const trouserMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.04 });
    const umpireShoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.52, metalness: 0.08 });
    const umpireMats = this._createPlayerAppearanceMaterials({
      teamId: 'umpire',
      primaryHex: '#f4f5f7',
      accentHex: '#0f172a',
      teamCode: 'UMP',
      role: 'umpire',
      index: 0,
      expression: 'focused',
    });

    this.umpireRig = this._createOrganicHumanRig({
      jerseyMat: coatBaseMat,
      torsoMat: umpireMats.torsoMat,
      accentMat: coatBaseMat,
      trouserMat,
      skinMat: umpireMats.skinMat,
      faceMat: umpireMats.faceMat,
      hairMat: umpireMats.hairMat,
      shoeMat: umpireShoeMat,
      capPrimaryMat: coatBaseMat,
      capBrimMat: coatBaseMat,
      appearance: umpireMats.appearance,
      role: 'umpire',
      playerIndex: 0,
      castShadow: true,
    });
    this.umpireGroup = this.umpireRig.root;
    // Authentic bowler-end standing position behind non-striker stumps, visible in Front TV broadcast frame without blocking pitch sightline
    this.umpireGroup.position.set(-0.35, 0, -10.85);
    this.umpireLeftArm = this.umpireRig.leftShoulder;
    this.umpireRightArm = this.umpireRig.rightShoulder;
    this.umpireRig.leftElbow.rotation.x = -0.22;
    this.umpireRig.rightElbow.rotation.x = -0.22;
    this.scene.add(this.umpireGroup);

    // Static non-skinned Square-Leg Umpire (strictly preserves 5-SkinnedMesh cap!) positioned on leg-side popping crease line
    const sqUmpireMats = this._createPlayerAppearanceMaterials({
      teamId: 'umpire',
      primaryHex: '#f4f5f7',
      accentHex: '#0f172a',
      teamCode: 'UMP',
      role: 'umpire',
      index: 1,
      expression: 'focused',
    });
    this.squareLegUmpireRig = this._createOrganicHumanRig({
      jerseyMat: coatBaseMat,
      torsoMat: sqUmpireMats.torsoMat,
      accentMat: coatBaseMat,
      trouserMat,
      skinMat: sqUmpireMats.skinMat,
      faceMat: sqUmpireMats.faceMat,
      hairMat: sqUmpireMats.hairMat,
      shoeMat: umpireShoeMat,
      capPrimaryMat: coatBaseMat,
      capBrimMat: coatBaseMat,
      appearance: sqUmpireMats.appearance,
      role: 'umpire',
      playerIndex: 1,
      castShadow: true,
    });
    this.squareLegUmpireGroup = this.squareLegUmpireRig.root;
    this.squareLegUmpireGroup.position.set(-14.5, 0, POPPING_CREASE_Z);
    this.squareLegUmpireGroup.rotation.y = Math.PI / 2; // Faces +X directly toward striker popping crease
    this.squareLegUmpireRig.leftElbow.rotation.x = -0.24;
    this.squareLegUmpireRig.rightElbow.rotation.x = -0.24;
    this.scene.add(this.squareLegUmpireGroup);
  }

  _buildWicketkeeper() {
    // Dedicated sculpted human Wicketkeeper behind batter stumps (opponent kit + expressive face + helmet + oversized white leather gauntlets!)
    const oppPrimaryCss = hexNumberToCss(this.opponentColors.primary, '#d4a017');
    const oppAccentCss = hexNumberToCss(this.opponentColors.accent, '#146b3a');
    const keeperMats = this._createPlayerAppearanceMaterials({
      teamId: this._opponentTeamKey || 'aus',
      primaryHex: oppPrimaryCss,
      accentHex: oppAccentCss,
      teamCode: this._opponentTeamCode || 'AUS',
      role: 'keeper',
      index: 0,
      expression: 'focused',
    });
    this.keeperRig = this._createOrganicHumanRig({
      jerseyMat: this.opponentJerseyMat,
      torsoMat: keeperMats.torsoMat,
      accentMat: this.opponentAccentMat,
      trouserMat: this.opponentTrouserMat,
      skinMat: keeperMats.skinMat,
      faceMat: keeperMats.faceMat,
      hairMat: keeperMats.hairMat,
      shoeMat: this.shoeMat,
      capPrimaryMat: this.opponentJerseyMat,
      capBrimMat: this.opponentAccentMat,
      appearance: keeperMats.appearance,
      role: 'keeper',
      playerIndex: 0,
      castShadow: true,
    });
    this.keeperGroup = this.keeperRig.root;
    this.keeperGroup.position.set(0, 0, 17.6);
    this.keeperGroup.rotation.y = Math.PI; // Faces -Z directly down pitch toward batter & bowler

    // Sculpted cupped leather wicketkeeping mitts with opposable thumb & catching webbing (replaces box paddles!)
    const sgKeeper = this._getSharedSkinnedRigGeometries();
    const keeperCuffTrimGeo = new THREE.CylinderGeometry(0.052, 0.048, 0.022, 12);
    const attachKeeperGlove = (handGroup, isLeft) => {
      const mittGeo = isLeft ? sgKeeper.keeperGauntletLeft : sgKeeper.keeperGauntletRight;
      const mitt = new THREE.Mesh(mittGeo, this.padMat);
      mitt.position.set(0, -0.015, 0.008);
      mitt.castShadow = true;
      handGroup.add(mitt);

      const cuffTrim = new THREE.Mesh(keeperCuffTrimGeo, this.opponentAccentMat);
      cuffTrim.position.set(0, 0.028, 0);
      handGroup.add(cuffTrim);
    };
    attachKeeperGlove(this.keeperRig.leftHand, true);
    attachKeeperGlove(this.keeperRig.rightHand, false);

    // Reuse contoured sculpted cane-flute pro batting pad geometry on wicketkeeper shins (facing +Z toward batter)
    const keeperPadGeo = sgKeeper.batterPad;
    const keeperPadKneeGeo = new THREE.SphereGeometry(0.072, 10, 8);
    const keeperPadStrapGeo = new THREE.CylinderGeometry(0.074, 0.074, 0.02, 12);
    for (const kneeGroup of [this.keeperRig.leftKnee, this.keeperRig.rightKnee]) {
      const shinPad = new THREE.Mesh(keeperPadGeo, this.batterPadMat || this.padMat);
      shinPad.position.set(0, -0.205, 0.014);
      shinPad.rotation.y = -Math.PI / 2;
      shinPad.scale.set(0.92, 0.94, 0.9);
      kneeGroup.add(shinPad);

      const kneeBolster = new THREE.Mesh(keeperPadKneeGeo, this.padMat);
      kneeBolster.position.set(0, 0.012, 0.018);
      kneeGroup.add(kneeBolster);

      const strap = new THREE.Mesh(keeperPadStrapGeo, this.opponentAccentMat);
      strap.position.set(0, -0.18, 0.016);
      kneeGroup.add(strap);
    }

    this._applyHumanPose(this.keeperRig, computeWicketkeeperPose('crouch'), 1);
    this.scene.add(this.keeperGroup);
  }

  _buildFielders() {
    this.fielderNodes = [];
    const oppPrimaryCss = hexNumberToCss(this.opponentColors.primary, '#d4a017');
    const oppAccentCss = hexNumberToCss(this.opponentColors.accent, '#146b3a');

    for (let i = 0; i < DEFAULT_FIELDER_SPOTS.length; i += 1) {
      const spot = DEFAULT_FIELDER_SPOTS[i];
      const fMats = this._createPlayerAppearanceMaterials({
        teamId: this._opponentTeamKey || 'aus',
        primaryHex: oppPrimaryCss,
        accentHex: oppAccentCss,
        teamCode: this._opponentTeamCode || 'AUS',
        role: 'fielder',
        index: i,
        expression: 'focused',
      });
      const inShadowFrustum = Math.abs(spot.x) <= 16.5 && Math.abs(spot.z) <= 21.5;
      const rig = this._createOrganicHumanRig({
        jerseyMat: this.opponentJerseyMat,
        torsoMat: fMats.torsoMat,
        accentMat: this.opponentAccentMat,
        trouserMat: this.opponentTrouserMat,
        skinMat: fMats.skinMat,
        faceMat: fMats.faceMat,
        hairMat: fMats.hairMat,
        shoeMat: this.shoeMat,
        capPrimaryMat: this.opponentAccentMat,
        capBrimMat: this.opponentJerseyMat,
        appearance: fMats.appearance,
        role: 'fielder',
        playerIndex: i,
        castShadow: inShadowFrustum,
      });
      rig._castShadowEnabled = inShadowFrustum;

      rig.root.position.set(spot.x, 0, spot.z);
      // Set explicit Y-axis yaw only (NEVER call Object3D.lookAt on z > 8.84 slips, which decomposes into Euler X=PI, Z=PI and flips 1st Slip toward the +Z boundary!)
      rig.root.rotation.set(0, Math.atan2(0 - spot.x, 8.4 - spot.z), 0);
      this._applyHumanPose(rig, computeFielderPose('ready', { fielderIndex: i }), 1);
      this.scene.add(rig.root);

      this.fielderNodes.push({
        id: spot.id,
        rig,
        group: rig.root,
        body: rig.pelvis,
        torsoPivot: rig.spine,
        leftLeg: rig.leftHip,
        leftKnee: rig.leftKnee,
        rightLeg: rig.rightHip,
        rightKnee: rig.rightKnee,
        leftHand: rig.leftHand,
        rightHand: rig.rightHand,
        prevX: spot.x,
        prevZ: spot.z,
        stridePhase: 0,
        lastAction: 'ready',
        diveSlideDustEmitted: false,
        initialized: false,
        yawInitialized: false,
      });
    }
  }

  _buildVfxHelpers() {
    // Contracting concentric timing ring + fixed inner pitch bounce marker on turf
    this.bounceMarkerGroup = new THREE.Group();
    this.bounceMarkerGroup.position.set(0, 0.028, 3.2);
    this.bounceMarkerGroup.visible = false;

    const ringGeo = new THREE.RingGeometry(0.16, 0.23, 32);
    this.bounceRingMat = new THREE.MeshBasicMaterial({
      color: getBounceMarkerHex('good'),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, this.bounceRingMat);
    ring.rotation.x = -Math.PI / 2;
    this.bounceMarkerGroup.add(ring);

    const innerGeo = new THREE.CircleGeometry(0.15, 24);
    this.bounceInnerMat = new THREE.MeshBasicMaterial({
      color: getBounceMarkerHex('good'),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, this.bounceInnerMat);
    inner.rotation.x = -Math.PI / 2;
    this.bounceMarkerGroup.add(inner);

    // High-contrast dark slate backing halo + contracting outer concentric timing ring + gold-zone sweet-spot bloom
    const contrastRingGeo = new THREE.RingGeometry(0.17, 0.27, 32);
    this.timingContrastRingMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.timingContrastRing = new THREE.Mesh(contrastRingGeo, this.timingContrastRingMat);
    this.timingContrastRing.rotation.x = -Math.PI / 2;
    this.timingContrastRing.position.y = 0.002;
    this.timingContrastRing.visible = false;
    this.bounceMarkerGroup.add(this.timingContrastRing);

    const outerRingGeo = new THREE.RingGeometry(0.19, 0.25, 32);
    this.timingOuterRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.timingOuterRing = new THREE.Mesh(outerRingGeo, this.timingOuterRingMat);
    this.timingOuterRing.rotation.x = -Math.PI / 2;
    this.timingOuterRing.position.y = 0.004;
    this.timingOuterRing.visible = false;
    this.bounceMarkerGroup.add(this.timingOuterRing);

    const sweetHaloGeo = new THREE.RingGeometry(0.16, 0.3, 32);
    this.timingSweetHaloRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.timingSweetHaloRing = new THREE.Mesh(sweetHaloGeo, this.timingSweetHaloRingMat);
    this.timingSweetHaloRing.rotation.x = -Math.PI / 2;
    this.timingSweetHaloRing.position.y = 0.006;
    this.timingSweetHaloRing.visible = false;
    this.bounceMarkerGroup.add(this.timingSweetHaloRing);

    // Directional swing/turn curve chevron indicator attached to pitch bounce ring (curves left/right by turnDir)
    this.pitchTurnArrowGroup = new THREE.Group();
    this.pitchTurnArrowGroup.position.set(0, 0.008, 0.14);
    this.pitchTurnArrowGroup.visible = false;
    this.pitchTurnArrowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const curveShape = new THREE.Shape();
    curveShape.moveTo(-0.025, 0);
    curveShape.quadraticCurveTo(0.03, 0.24, 0.2, 0.44);
    curveShape.lineTo(0.26, 0.41);
    curveShape.quadraticCurveTo(0.09, 0.2, 0.025, 0);
    curveShape.closePath();
    const curveGeo = new THREE.ShapeGeometry(curveShape);
    curveGeo.rotateX(Math.PI / 2);
    const curveShaft = new THREE.Mesh(curveGeo, this.pitchTurnArrowMat);
    this.pitchTurnArrowGroup.add(curveShaft);

    const headShape = new THREE.Shape();
    headShape.moveTo(0.14, 0.46);
    headShape.lineTo(0.34, 0.52);
    headShape.lineTo(0.26, 0.32);
    headShape.closePath();
    const headGeo = new THREE.ShapeGeometry(headShape);
    headGeo.rotateX(Math.PI / 2);
    const headMesh = new THREE.Mesh(headGeo, this.pitchTurnArrowMat);
    this.pitchTurnArrowGroup.add(headMesh);

    this.bounceMarkerGroup.add(this.pitchTurnArrowGroup);

    this.scene.add(this.bounceMarkerGroup);

    // Zero-GC 3D diegetic mechanics cues (#9 Telegraphed Danger, #17 Ramp Gap Shortcut Glint, #12 Closing Space Death Ring)
    const telegraphRingGeo = new THREE.RingGeometry(0.42, 0.58, 28);
    this.telegraphRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.telegraphRingMesh = new THREE.Mesh(telegraphRingGeo, this.telegraphRingMat);
    this.telegraphRingMesh.rotation.x = -Math.PI / 2;
    this.telegraphRingMesh.position.set(0, 0.022, -POPPING_CREASE_Z);
    this.telegraphRingMesh.visible = false;
    this.scene.add(this.telegraphRingMesh);

    const shortcutGlintGeo = new THREE.RingGeometry(0.45, 0.68, 24);
    this.shortcutGlintMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shortcutGlintMesh = new THREE.Mesh(shortcutGlintGeo, this.shortcutGlintMat);
    this.shortcutGlintMesh.rotation.x = -Math.PI / 2;
    this.shortcutGlintMesh.position.set(2.4, 0.026, 13.6);
    this.shortcutGlintMesh.visible = false;
    this.scene.add(this.shortcutGlintMesh);

    const closingSpaceRingGeo = new THREE.RingGeometry(28.5, 29.2, 64);
    this.closingSpaceRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.closingSpaceRingMesh = new THREE.Mesh(closingSpaceRingGeo, this.closingSpaceRingMat);
    this.closingSpaceRingMesh.rotation.x = -Math.PI / 2;
    this.closingSpaceRingMesh.position.set(0, 0.028, 0);
    this.closingSpaceRingMesh.visible = false;
    this.scene.add(this.closingSpaceRingMesh);

    // Shared particle geometries
    this.dustGeo = new THREE.SphereGeometry(0.036, 6, 6);
    this.sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.08);
    this.fireworkGeo = new THREE.SphereGeometry(0.24, 6, 6);
    this.fireworkRocketGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.85, 6);

    // Zero-allocation pooled 3D stadium fireworks system (6 rising rockets + 96 multi-color starburst sparks!)
    this.fireworksGroup = new THREE.Group();
    this.fireworkRockets = [];
    for (let r = 0; r < 6; r += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.fireworkRocketGeo, mat);
      mesh.visible = false;
      this.fireworksGroup.add(mesh);
      this.fireworkRockets.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        burstY: 32,
        age: 0,
        maxAge: 0.72,
        hex: 0xf6d365,
      });
    }
    this.fireworkPool = [];
    for (let i = 0; i < 96; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf6d365,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.fireworkGeo, mat);
      mesh.visible = false;
      this.fireworksGroup.add(mesh);
      this.fireworkPool.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 2.6,
        age: 0,
        maxAge: 1.55,
        growRate: -0.32,
      });
    }
    this._fireworkPoolCursor = 0;
    this.scene.add(this.fireworksGroup);

    // Pooled Sweet-Spot Impact Shockwave Ring (zero per-frame allocations, warm golden-white glow fading over 0.26s)
    const impactShockGeo = new THREE.RingGeometry(0.14, 0.24, 32);
    this.impactShockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.impactShockwaveRing = new THREE.Mesh(impactShockGeo, this.impactShockwaveMat);
    this.impactShockwaveRing.visible = false;
    this.scene.add(this.impactShockwaveRing);
    this.impactShockwave = {
      active: false,
      age: 0,
      duration: 0.26,
    };

    // Pooled translucent soft particle billboards (24 pooled particles) for pitch bounce clay dust & diving grass/turf spray
    this.dustPuffGeo = new THREE.SphereGeometry(0.062, 8, 8);
    this.dustPuffGroup = new THREE.Group();
    this.dustPuffPool = [];
    const smokeTex = this._textures.particleSmoke || null;
    const sparkTex = this._textures.particleSpark || null;
    const grassTex = this._textures.particleGrass || null;
    for (let i = 0; i < 24; i += 1) {
      const mat = smokeTex
        ? new THREE.SpriteMaterial({
            map: smokeTex,
            color: 0xd8c39e,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        : new THREE.MeshBasicMaterial({
            color: 0xd8c39e,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
      const mesh = smokeTex ? new THREE.Sprite(mat) : new THREE.Mesh(this.dustPuffGeo, mat);
      mesh.visible = false;
      this.dustPuffGroup.add(mesh);
      this.dustPuffPool.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 2.2,
        age: 0,
        maxAge: 0.52,
        startScale: smokeTex ? 0.22 : 0.65,
        growRate: smokeTex ? 0.85 : 2.3,
        baseOpacity: 0.64,
        isSprite: Boolean(smokeTex),
      });
    }
    this._dustPuffCursor = 0;
    this.scene.add(this.dustPuffGroup);

    // Zero-allocation pre-allocated soft sprite pools backing `_spawnTurfDust` (40) & `_spawnWillowSparks` / Zing shatter (48)
    this._dustSpritePool = [];
    for (let i = 0; i < 40; i += 1) {
      const mat = smokeTex
        ? new THREE.SpriteMaterial({
            map: smokeTex,
            color: 0xd5c19c,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        : new THREE.MeshBasicMaterial({
            color: 0xd5c19c,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
      const mesh = smokeTex ? new THREE.Sprite(mat) : new THREE.Mesh(this.dustGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this._dustSpritePool.push({
        mesh,
        mat,
        pooled: true,
        isSprite: Boolean(smokeTex),
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 3.4,
        age: 0,
        maxAge: 0.52,
        baseScale: smokeTex ? 0.22 : 1.0,
        growRate: smokeTex ? 0.65 : 2.2,
        smokeTex,
        grassTex,
      });
    }
    this._sparkSpritePool = [];
    for (let i = 0; i < 48; i += 1) {
      const mat = sparkTex
        ? new THREE.SpriteMaterial({
            map: sparkTex,
            color: 0xfef08a,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          })
        : new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
      const mesh = sparkTex ? new THREE.Sprite(mat) : new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this._sparkSpritePool.push({
        mesh,
        mat,
        pooled: true,
        isSprite: Boolean(sparkTex),
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 7.5,
        age: 0,
        maxAge: 0.42,
        baseScale: sparkTex ? 0.16 : 1.0,
        growRate: -0.55,
      });
    }

    // Ambient Stadium Atmospheric Motes (260 GPU THREE.Points drifting through Day sunbeams & Night floodlight haze!)
    const moteCount = 260;
    const motePos = new Float32Array(moteCount * 3);
    const motePhase = new Float32Array(moteCount);
    const moteSize = new Float32Array(moteCount);
    const moteRand = createSeededNoise(992026);
    for (let i = 0; i < moteCount; i += 1) {
      const angle = moteRand() * Math.PI * 2;
      const rad = 4 + Math.sqrt(moteRand()) * 72;
      motePos[i * 3] = Math.cos(angle) * rad;
      motePos[i * 3 + 1] = 1.2 + moteRand() * 24.0;
      motePos[i * 3 + 2] = Math.sin(angle) * rad;
      motePhase[i] = moteRand() * Math.PI * 2;
      moteSize[i] = 1.4 + moteRand() * 2.2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
    moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSize, 1));
    this.ambientMotesMat = createAmbientMotesMaterial(this.isDark);
    this.ambientMotesMat.uniforms.uPixelRatio.value = computeAdaptivePixelRatio();
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.ambientMotesMat.uniforms.uDriftScale.value = 0.15;
    }
    this.ambientMotesPoints = new THREE.Points(moteGeo, this.ambientMotesMat);
    this.ambientMotesPoints.frustumCulled = false;
    this.scene.add(this.ambientMotesPoints);

    // Pooled Celebratory Stadium Confetti (140 tumbling metallic team-color ribbons in 1 draw call!)
    const confettiCount = 140;
    const confettiGeo = new THREE.PlaneGeometry(0.18, 0.08);
    this.confettiMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    this.confettiInstanced = new THREE.InstancedMesh(confettiGeo, this.confettiMat, confettiCount);
    this.confettiInstanced.visible = false;
    this.confettiInstanced.frustumCulled = false;
    this._confettiData = [];
    for (let i = 0; i < confettiCount; i += 1) {
      this._confettiData.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        age: 0,
        maxAge: 3.2,
      });
      this._tmpCrowdDummy.position.set(0, -30, 0);
      this._tmpCrowdDummy.scale.setScalar(0.0001);
      this._tmpCrowdDummy.updateMatrix();
      this.confettiInstanced.setMatrixAt(i, this._tmpCrowdDummy.matrix);
      this._tmpColor.setHex(0xf6d365);
      this.confettiInstanced.setColorAt(i, this._tmpColor);
    }
    this.confettiInstanced.instanceMatrix.needsUpdate = true;
    if (this.confettiInstanced.instanceColor) this.confettiInstanced.instanceColor.needsUpdate = true;
    this.scene.add(this.confettiInstanced);

    // 3D Hawk-Eye DRS Ball-Tracking Projection Group (glowing tube + Pitching cyan / Impact amber / Wickets red|emerald markers!)
    this.drsTrackingGroup = new THREE.Group();
    this.drsTrackingGroup.visible = false;
    const drsMarkerGeo = new THREE.SphereGeometry(0.1, 16, 12);
    this.drsPitchingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    this.drsPitchingMarker = new THREE.Mesh(drsMarkerGeo, this.drsPitchingMat);
    this.drsTrackingGroup.add(this.drsPitchingMarker);

    const drsPitchRingGeo = new THREE.RingGeometry(0.14, 0.22, 24);
    this.drsPitchingRing = new THREE.Mesh(
      drsPitchRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.drsPitchingRing.rotation.x = -Math.PI / 2;
    this.drsTrackingGroup.add(this.drsPitchingRing);

    this.drsImpactMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    this.drsImpactMarker = new THREE.Mesh(drsMarkerGeo, this.drsImpactMat);
    this.drsImpactMarker.scale.setScalar(1.08);
    this.drsTrackingGroup.add(this.drsImpactMarker);

    this.drsWicketsMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    this.drsWicketsMarker = new THREE.Mesh(drsMarkerGeo, this.drsWicketsMat);
    this.drsWicketsMarker.scale.setScalar(1.16);
    this.drsTrackingGroup.add(this.drsWicketsMarker);
    this.scene.add(this.drsTrackingGroup);

    // Interactive Playable Bowling Mode Pitch Target Reticle (color-coded green=yorker/full, sky=good, orange=short/bouncer)
    this.bowlingAimReticleGroup = new THREE.Group();
    this.bowlingAimReticleGroup.position.set(0, 0.03, 5.2);
    this.bowlingAimReticleGroup.visible = false;
    this.bowlingAimOuterMat = new THREE.MeshBasicMaterial({
      color: getBowlingReticleHex(5.2),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bowlOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 32), this.bowlingAimOuterMat);
    bowlOuterRing.rotation.x = -Math.PI / 2;
    this.bowlingAimReticleGroup.add(bowlOuterRing);

    this.bowlingAimInnerMat = new THREE.MeshBasicMaterial({
      color: getBowlingReticleHex(5.2),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const bowlInnerDisc = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), this.bowlingAimInnerMat);
    bowlInnerDisc.rotation.x = -Math.PI / 2;
    this.bowlingAimReticleGroup.add(bowlInnerDisc);

    const tickGeo = new THREE.PlaneGeometry(0.035, 0.14);
    for (let t = 0; t < 4; t += 1) {
      const tick = new THREE.Mesh(tickGeo, this.bowlingAimOuterMat);
      tick.rotation.x = -Math.PI / 2;
      const angle = (t * Math.PI) / 2;
      tick.rotation.z = angle;
      tick.position.set(Math.sin(angle) * 0.36, 0.002, Math.cos(angle) * 0.36);
      this.bowlingAimReticleGroup.add(tick);
    }
    this.scene.add(this.bowlingAimReticleGroup);
  }

  _triggerImpactShockwave(x, y, z) {
    if (!this.impactShockwaveRing || !this.impactShockwaveMat) return;
    this.impactShockwave.active = true;
    this.impactShockwave.age = 0;
    this.impactShockwaveRing.position.set(x, y, z);
    this.impactShockwaveRing.scale.setScalar(0.35);
    if (this.camera) {
      this.impactShockwaveRing.lookAt(this.camera.position);
    }
    this.impactShockwaveMat.opacity = 0.92;
    this.impactShockwaveRing.visible = true;
  }

  _emitDustPuff(x, z, style = 'clay', count = 8) {
    if (!Array.isArray(this.dustPuffPool) || this.dustPuffPool.length === 0) return;
    const isGrass = style === 'grass';
    const grassPalette = [0x2f8540, 0x4ade80, 0x65a30d, 0x7c6646];
    const clayPalette = this.isDark ? [0xa39782, 0x8f826c] : [0xd8c39e, 0xc7ad82];
    const poolLen = this.dustPuffPool.length;
    for (let i = 0; i < count; i += 1) {
      const slot = this.dustPuffPool[this._dustPuffCursor % poolLen];
      this._dustPuffCursor = (this._dustPuffCursor + 1) % poolLen;
      const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.22;
      const speed = (isGrass ? 1.45 : 0.72) + (i % 4) * (isGrass ? 0.45 : 0.26);
      slot.active = true;
      slot.age = 0;
      slot.maxAge = isGrass ? 0.62 : 0.48;
      slot.gravity = isGrass ? 3.8 : 2.1;
      slot.startScale = slot.isSprite ? (isGrass ? 0.2 : 0.26) : (isGrass ? 0.58 : 0.68);
      slot.growRate = slot.isSprite ? (isGrass ? 0.45 : 0.95) : (isGrass ? 1.75 : 2.4);
      slot.baseOpacity = isGrass ? 0.78 : 0.58;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = (isGrass ? 1.05 : 0.62) + (i % 3) * 0.28;
      slot.vz = Math.sin(angle) * speed;
      if (slot.isSprite && slot.mat) {
        slot.mat.map = (isGrass && this._textures?.particleGrass) ? this._textures.particleGrass : (this._textures?.particleSmoke || null);
      }
      slot.mat.color.setHex(
        isGrass ? grassPalette[i % grassPalette.length] : clayPalette[i % clayPalette.length]
      );
      slot.mat.opacity = slot.baseOpacity;
      slot.mesh.position.set(x, 0.05, z);
      slot.mesh.scale.setScalar(slot.startScale);
      slot.mesh.visible = true;
    }
  }

  _clearDrsTracking() {
    if (this.drsTubeMesh) {
      this.drsTrackingGroup?.remove(this.drsTubeMesh);
      this.drsTubeMesh.geometry.dispose();
      this.drsTubeMesh.material.dispose();
      this.drsTubeMesh = null;
    }
    if (this.drsTrackingGroup) {
      this.drsTrackingGroup.visible = false;
    }
    this._lastDrsReviewSig = '';
  }

  _updateDrsTracking(simState) {
    const phase = simState?.phase || 'ready';
    const review = simState?.drs?.activeReview || null;
    const rawPts = Array.isArray(review?.trajectoryPoints) ? review.trajectoryPoints : null;
    if (phase !== 'drs_review' || !rawPts || rawPts.length < 2) {
      if (this.drsTrackingGroup?.visible || this.drsTubeMesh) {
        this._clearDrsTracking();
      }
      return;
    }

    const wicketsVerdict = String(review.wickets || 'HITTING').toUpperCase();
    const sig = `${wicketsVerdict}|${rawPts.length}|${rawPts.map((pt) => `${Number(pt?.x || 0).toFixed(2)},${Number(pt?.y || 0).toFixed(2)},${Number(pt?.z || 0).toFixed(2)}`).join(';')}`;
    if (sig === this._lastDrsReviewSig && this.drsTrackingGroup?.visible) {
      return;
    }
    this._clearDrsTracking();

    const vecs = [];
    for (const pt of rawPts) {
      const v = new THREE.Vector3(
        Number(pt?.x) || 0,
        Math.max(0.04, Number(pt?.y) || 0.04),
        Number(pt?.z) || 0
      );
      if (vecs.length === 0 || vecs[vecs.length - 1].distanceToSquared(v) > 0.0004) {
        vecs.push(v);
      }
    }
    if (vecs.length < 2) return;

    const wicketsHex =
      wicketsVerdict === 'MISSING'
        ? 0x10b981
        : wicketsVerdict === 'UMPIRES CALL'
          ? 0xf59e0b
          : 0xef4444;

    const curve = new THREE.CatmullRomCurve3(vecs);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.052, 10, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: wicketsHex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    this.drsTubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.drsTrackingGroup.add(this.drsTubeMesh);

    // Identify Pitching (lowest bounce point), Impact (pad contact), and Wickets (stump arrival)
    let pitchVec = vecs[Math.min(1, vecs.length - 1)];
    for (let i = 1; i < vecs.length - 1; i += 1) {
      if (vecs[i].y < pitchVec.y) pitchVec = vecs[i];
    }
    const wicketSrc = review.stumpImpactPos;
    const wicketVec = wicketSrc
      ? new THREE.Vector3(
          Number(wicketSrc.x) || 0,
          Math.max(0.04, Number(wicketSrc.y) || 0.45),
          Number(wicketSrc.z) || PITCH_STUMP_Z
        )
      : vecs[vecs.length - 1];
    const impactVec = vecs.length >= 4 ? vecs[vecs.length - 2] : vecs[Math.floor(vecs.length / 2)];

    this.drsPitchingMarker.position.copy(pitchVec);
    this.drsPitchingRing.position.set(pitchVec.x, 0.032, pitchVec.z);
    this.drsImpactMarker.position.copy(impactVec);
    this.drsWicketsMarker.position.copy(wicketVec);
    this.drsWicketsMat.color.setHex(wicketsHex);

    this.drsTrackingGroup.visible = true;
    this._lastDrsReviewSig = sig;
  }

  _spawnTurfDust(x, z, style = 'clay') {
    this._emitDustPuff(x, z, style, style === 'grass' ? 10 : 8);
    const pool = this._dustSpritePool;
    const poolLen = Array.isArray(pool) ? pool.length : 0;
    const isGrass = style === 'grass';
    for (let i = 0; i < 12; i += 1) {
      const angle = (Math.PI * 2 * i) / 12 + (i % 2) * 0.25;
      const speed = 0.8 + (i % 4) * 0.38;
      const hex = isGrass ? (i % 2 === 0 ? 0x4ade80 : 0x2f8540) : this.isDark ? 0xa39782 : 0xd5c19c;
      if (poolLen > 0) {
        const slot = pool[this._dustSpriteCursor % poolLen];
        this._dustSpriteCursor = (this._dustSpriteCursor + 1) % poolLen;
        const alreadyTracked = slot.active;
        slot.active = true;
        slot.age = 0;
        slot.maxAge = 0.52;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = 0.85 + (i % 3) * 0.35;
        slot.vz = Math.sin(angle) * speed;
        slot.gravity = isGrass ? 4.2 : 3.1;
        slot.baseScale = slot.isSprite ? (isGrass ? 0.16 : 0.22) : 1.0;
        slot.growRate = slot.isSprite ? (isGrass ? 0.35 : 0.72) : 2.2;
        if (slot.isSprite && slot.mat) {
          slot.mat.map = isGrass && slot.grassTex ? slot.grassTex : slot.smokeTex;
        }
        slot.mat.color.setHex(hex);
        slot.mat.opacity = 0.72;
        slot.mesh.position.set(x, 0.04, z);
        slot.mesh.scale.setScalar(slot.baseScale);
        slot.mesh.visible = true;
        if (!alreadyTracked) {
          this.particles.push(slot);
        }
      }
    }
  }

  _spawnWillowSparks(x, y, z, isSweet = true, isPerfect = false, customHex = null) {
    const count = isPerfect ? 20 : isSweet ? 14 : 7;
    const baseColor = customHex ?? (isPerfect ? 0xfff7cc : isSweet ? 0xf6d365 : 0xf4f0e4);
    const pool = this._sparkSpritePool;
    const poolLen = Array.isArray(pool) ? pool.length : 0;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = (isPerfect ? 3.1 : isSweet ? 2.4 : 1.3) + (i % 3) * 0.8;
      const hex = customHex ?? (isPerfect && i % 3 === 0 ? 0xfbbf24 : baseColor);
      if (poolLen > 0) {
        const slot = pool[this._sparkSpriteCursor % poolLen];
        this._sparkSpriteCursor = (this._sparkSpriteCursor + 1) % poolLen;
        const alreadyTracked = slot.active;
        slot.active = true;
        slot.age = 0;
        slot.maxAge = isPerfect ? 0.46 : isSweet ? 0.42 : 0.28;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = 1.2 + (i % 4) * 0.55;
        slot.vz = -Math.abs(Math.sin(angle)) * speed - 0.8;
        slot.gravity = 7.5;
        slot.baseScale = slot.isSprite ? (isPerfect ? 0.22 : isSweet ? 0.17 : 0.12) : 1.0;
        slot.growRate = slot.isSprite ? -0.25 : -0.6;
        slot.mat.color.setHex(hex);
        slot.mat.opacity = 0.95;
        slot.mesh.position.set(x, y, z);
        slot.mesh.scale.setScalar(slot.baseScale);
        slot.mesh.visible = true;
        if (!alreadyTracked) {
          this.particles.push(slot);
        }
      }
    }
  }

  _spawnConfettiBurst(intensity = 1) {
    if (!this.confettiInstanced || !Array.isArray(this._confettiData) || this._confettiData.length === 0) return;
    const palette = [
      this.playerColors.primary,
      this.playerColors.accent,
      0xf6d365,
      0xf8fafc,
      0x34d399,
    ];
    const count = Math.min(this._confettiData.length, intensity >= 2 ? 140 : 90);
    for (let i = 0; i < count; i += 1) {
      const c = this._confettiData[i];
      const ang = (i / count) * Math.PI * 2 + (i % 5) * 0.21;
      const spread = 6 + (i % 9) * 3.8;
      c.active = true;
      c.age = 0;
      c.maxAge = 2.6 + (i % 5) * 0.35;
      c.x = Math.cos(ang) * (spread * 0.45);
      c.y = 14 + (i % 7) * 2.2;
      c.z = (i % 2 === 0 ? -1 : 1) * (4 + (i % 6) * 3.5);
      c.vx = Math.cos(ang) * (2.2 + (i % 4) * 1.1);
      c.vy = 2.4 + (i % 5) * 1.3;
      c.vz = Math.sin(ang) * (2.2 + (i % 4) * 1.1);
      c.rx = (i % 7) * 0.8;
      c.ry = (i % 5) * 1.1;
      c.rz = (i % 3) * 0.9;
      c.vrx = 4.5 + (i % 4) * 2.1;
      c.vry = 3.2 + (i % 5) * 1.8;
      c.vrz = 5.0 + (i % 3) * 2.4;
      this._tmpColor.setHex(palette[i % palette.length]);
      this.confettiInstanced.setColorAt(i, this._tmpColor);
    }
    if (this.confettiInstanced.instanceColor) {
      this.confettiInstanced.instanceColor.needsUpdate = true;
    }
    this._confettiActive = true;
    this.confettiInstanced.visible = true;
  }

  _emitFireworkBurst(x, y, z, primaryHex, count = 16, phaseSeed = 0) {
    if (!Array.isArray(this.fireworkPool) || this.fireworkPool.length === 0) return;
    const poolLen = this.fireworkPool.length;
    for (let i = 0; i < count; i += 1) {
      const slot = this.fireworkPool[this._fireworkPoolCursor % poolLen];
      this._fireworkPoolCursor = (this._fireworkPoolCursor + 1) % poolLen;
      const theta = (Math.PI * 2 * i) / count + phaseSeed * 0.35;
      const elev = ((i % 4) - 1.5) * 0.42;
      const speed = 7.8 + (i % 3) * 3.4;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 1.55;
      slot.gravity = 2.6;
      slot.growRate = -0.3;
      slot.vx = Math.cos(theta) * Math.cos(elev) * speed;
      slot.vy = Math.sin(elev) * speed + 3.2;
      slot.vz = Math.sin(theta) * Math.cos(elev) * speed * 0.45;
      slot.mat.color.setHex(i % 3 === 0 ? 0xfef08a : primaryHex);
      slot.mat.opacity = 0.96;
      slot.mesh.position.set(x, y, z);
      slot.mesh.scale.setScalar(1);
      slot.mesh.visible = true;
    }
  }

  _spawnStadiumFireworks(intensity = 1) {
    const burstOrigins = [
      { x: -26, y: 28.5, z: -88, hex: 0xf6d365 },
      { x: 0, y: 33.5, z: -91, hex: this.playerColors.accent },
      { x: 26, y: 28.5, z: -88, hex: this.playerColors.primary },
      { x: -16, y: 22.5, z: 88, hex: 0xf6d365 },
      { x: 0, y: 25.5, z: 91, hex: this.playerColors.accent },
      { x: 16, y: 22.5, z: 88, hex: this.playerColors.primary },
    ];
    // Immediate opening bursts (3 behind northern scoreboard; +3 behind southern scoreboard on milestones/high intensity)
    const immediateCount = intensity >= 2 ? 6 : 3;
    for (let b = 0; b < immediateCount; b += 1) {
      const origin = burstOrigins[b];
      this._emitFireworkBurst(origin.x, origin.y, origin.z, origin.hex, 16, b);
    }
    // Launch pooled rising rockets behind scoreboards & floodlights for staggered secondary starbursts
    if (Array.isArray(this.fireworkRockets)) {
      const rocketCount = Math.min(this.fireworkRockets.length, intensity >= 2 ? 6 : 3);
      for (let r = 0; r < rocketCount; r += 1) {
        const rocket = this.fireworkRockets[r];
        const origin = burstOrigins[r % burstOrigins.length];
        rocket.active = true;
        rocket.age = 0;
        rocket.maxAge = 0.55 + (r % 3) * 0.14;
        rocket.burstY = origin.y + 3.5;
        rocket.hex = origin.hex;
        rocket.vx = (r % 2 === 0 ? 1 : -1) * 1.4;
        rocket.vy = 24 + (r % 3) * 3.5;
        rocket.vz = 0;
        rocket.mat.color.setHex(origin.hex);
        rocket.mat.opacity = 0.96;
        rocket.mesh.position.set(origin.x, 16.5, origin.z);
        rocket.mesh.visible = true;
      }
    }
    this._spawnConfettiBurst(intensity);
  }

  _triggerCrowdWave() {
    this._crowdWaveTimer = this._crowdWaveDuration;
    this._crowdExcitement = Math.max(this._crowdExcitement, 0.85);
  }

  _triggerStadiumFlash(type) {
    const hex =
      type === 'six'
        ? 0xf5b841
        : type === 'milestone'
          ? this.playerColors.accent
          : type === 'four'
            ? 0x10b981
            : 0xff1e42;
    this.stadiumFlash.active = true;
    this.stadiumFlash.type = type;
    this.stadiumFlash.timer = type === 'milestone' ? 2.2 : this.stadiumFlash.duration;
    this.stadiumFlash.hex = hex;
  }

  _updateJumbotron(simState = this.simState, force = false) {
    const tex = this._textures?.jumboLive;
    const jumboState = buildJumbotronState(simState, { elapsedTime: this.elapsedTime });
    const key = `${this.isDark ? 'D' : 'L'}|${jumboState.key}`;
    if (!force && key === this._lastJumboKey) return;
    this._lastJumboKey = key;
    if (!tex?.image || typeof tex.image.getContext !== 'function') return;
    const ctx = tex.image.getContext('2d');
    if (!ctx) return;
    const scaleX = tex.image.width / 512;
    const scaleY = tex.image.height / 192;
    ctx.save();
    ctx.scale(scaleX, scaleY);
    drawJumbotronCanvas(ctx, 512, 192, this.isDark, jumboState);
    ctx.restore();
    tex.needsUpdate = true;
  }

  _clearHawkEyeRibbon() {
    if (this.hawkEyeMesh) {
      this.scene.remove(this.hawkEyeMesh);
      this.hawkEyeMesh.geometry.dispose();
      this.hawkEyeMesh.material.dispose();
      this.hawkEyeMesh = null;
    }
    this.hawkEyePointCount = 0;
  }

  _updateHawkEyeRibbon(points, { isSix = false, isFour = false } = {}) {
    if (!Array.isArray(points) || points.length < 2) {
      this._clearHawkEyeRibbon();
      return;
    }
    const ribbonHex = isSix ? 0xf5b841 : isFour ? 0x34d399 : 0xe2eef8;
    const ribbonOpacity = isSix ? 0.82 : 0.66;
    if (points.length === this.hawkEyePointCount && this.hawkEyeMesh) {
      this.hawkEyeMesh.material.color.setHex(ribbonHex);
      this.hawkEyeMesh.material.opacity = ribbonOpacity;
      return;
    }

    this._clearHawkEyeRibbon();
    const vecs = [];
    for (const pt of points) {
      const x = Number(pt?.x) || 0;
      const y = Math.max(0.06, Number(pt?.y) || 0.06);
      const z = Number(pt?.z) || 0;
      this._tmpRibbonVec.set(x, y, z);
      if (vecs.length === 0 || vecs[vecs.length - 1].distanceToSquared(this._tmpRibbonVec) > 0.02) {
        vecs.push(new THREE.Vector3(x, y, z));
      }
    }
    if (vecs.length < 2) return;

    const curve = new THREE.CatmullRomCurve3(vecs);
    const segments = Math.min(84, Math.max(12, vecs.length * 3));
    const radialSegments = 8;
    const tubeGeo = new THREE.TubeGeometry(curve, segments, isSix ? 0.095 : 0.072, radialSegments, false);

    // Taper tube radius smoothly from thin tail near bat (0.28x) to full width at live ball tip (1.0x)
    const posAttr = tubeGeo.attributes.position;
    const ringSize = radialSegments + 1;
    const center = this._tmpRibbonVec;
    for (let s = 0; s <= segments; s += 1) {
      const t = s / segments;
      const scale = 0.28 + 0.72 * Math.pow(t, 0.65);
      curve.getPointAt(t, center);
      const baseIdx = s * ringSize;
      for (let r = 0; r < ringSize; r += 1) {
        const idx = baseIdx + r;
        posAttr.setXYZ(
          idx,
          center.x + (posAttr.getX(idx) - center.x) * scale,
          center.y + (posAttr.getY(idx) - center.y) * scale,
          center.z + (posAttr.getZ(idx) - center.z) * scale
        );
      }
    }
    posAttr.needsUpdate = true;

    const tubeMat = new THREE.MeshBasicMaterial({
      color: ribbonHex,
      alphaMap: this._textures.hawkEyeFade || null,
      transparent: true,
      opacity: ribbonOpacity,
      depthWrite: false,
    });
    this.hawkEyeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.scene.add(this.hawkEyeMesh);
    this.hawkEyePointCount = points.length;
  }

  _resetBatterWickets() {
    const pal = getCricketThemePalette(this.isDark);
    const stumpHex = this._textures.stump.map ? 0xffffff : pal.stumpBaseColor;
    for (let i = 0; i < this.batterStumps.length; i += 1) {
      const stump = this.batterStumps[i];
      stump.position.copy(stump.userData.basePos);
      stump.rotation.set(0, 0, 0);
      this.batterStumpMats[i].color.setHex(stumpHex);
      this.batterStumpMats[i].emissive.setHex(0x000000);
      this.batterStumpMats[i].emissiveIntensity = 0;
      if (!this.batterStumpMats[i].toneMapped) {
        this.batterStumpMats[i].toneMapped = true;
        this.batterStumpMats[i].needsUpdate = true;
      }
    }
    for (let i = 0; i < this.batterBails.length; i += 1) {
      const bail = this.batterBails[i];
      bail.position.copy(bail.userData.basePos);
      bail.rotation.set(0, 0, 0);
      this.batterBailMats[i].color.setHex(pal.bailIdleColor);
      this.batterBailMats[i].emissive.setHex(pal.bailIdleEmissive);
      this.batterBailMats[i].emissiveIntensity = pal.bailIdleEmissiveIntensity;
      if (!this.batterBailMats[i].toneMapped) {
        this.batterBailMats[i].toneMapped = true;
        this.batterBailMats[i].needsUpdate = true;
      }
    }
    this.wicketFlashTimer = 0;
    if (this.wicketFlashLight) {
      this.wicketFlashLight.intensity = 0;
    }
    this.bowledAnim.active = false;
    this.bowledAnim.timer = 0;
    this.bowledAnim.pieces = [];
  }

  _triggerBowledShatter(stumpDebris = null) {
    // Brief vivid red point-light burst + impactful camera shake on timber shatter
    this.wicketFlashTimer = 0.65;
    this.cameraShakeTimer = this.cameraShakeDuration;
    this.cameraShakeIntensity = 0.085;
    if (this.wicketFlashLight) {
      this.wicketFlashLight.intensity = 6.0;
    }
    // Zing LED crimson-gold spark & clay dust shatter burst from stumps
    this._spawnWillowSparks(0, 0.58, PITCH_STUMP_Z, true, false, 0xff2a4b);
    this._emitDustPuff(0, PITCH_STUMP_Z, 'clay', 6);

    const applyCrimsonZing = (mat) => {
      mat.color.setHex(0xdc0a28);
      mat.emissive.setHex(0xe6001f);
      mat.emissiveIntensity = 1.35;
      mat.toneMapped = false;
      mat.needsUpdate = true;
    };

    const hasEngineHits = Array.isArray(stumpDebris) && stumpDebris.some((p) => p?.hit);
    if (hasEngineHits) {
      this.bowledAnim.active = true;
      this.bowledAnim.pieces = [];
      for (let i = 0; i < this.batterStumps.length; i += 1) {
        const d = stumpDebris[i];
        if (d?.zingLit) {
          applyCrimsonZing(this.batterStumpMats[i]);
        }
      }
      for (let i = 0; i < this.batterBails.length; i += 1) {
        const d = stumpDebris[3 + i];
        if (d?.zingLit) {
          applyCrimsonZing(this.batterBailMats[i]);
        }
      }
      return;
    }

    for (const mat of this.batterBailMats) {
      applyCrimsonZing(mat);
    }
    applyCrimsonZing(this.batterStumpMats[1]);

    this.bowledAnim.active = true;
    this.bowledAnim.timer = 0;
    this.bowledAnim.pieces = [
      {
        mesh: this.batterStumps[1],
        vx: 0.28,
        vy: 1.9,
        vz: 3.1,
        rx: 7.5,
        ry: 1.9,
        rz: 3.1,
      },
      {
        mesh: this.batterStumps[2],
        vx: 0.85,
        vy: 1.25,
        vz: 2.1,
        rx: 5.0,
        ry: -1.4,
        rz: -3.8,
      },
      {
        mesh: this.batterBails[0],
        vx: -1.05,
        vy: 2.7,
        vz: 2.2,
        rx: 12,
        ry: 10,
        rz: 8,
      },
      {
        mesh: this.batterBails[1],
        vx: 1.2,
        vy: 2.95,
        vz: 2.5,
        rx: -11,
        ry: 13,
        rz: -9,
      },
    ];
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    this._applyTheme(this.isDark);
    this._renderFrame();
  }

  _applyTheme(isDark) {
    const pal = getCricketThemePalette(isDark);
    this._themePalette = pal;
    if (this.scene.background && this.scene.background.isColor) {
      this.scene.background.setHex(pal.background);
    } else {
      this.scene.background = new THREE.Color(pal.background);
    }
    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = pal.envIntensity;
    }
    this.renderer.toneMappingExposure = pal.exposure;

    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;

    this.keyLight.color.setHex(pal.keyLightColor);
    this.keyLight.intensity = pal.keyLightIntensity;
    this.keyLight.position.set(...pal.keyLightPos);

    this.rimLight.color.setHex(pal.rimLightColor);
    this.rimLight.intensity = pal.rimLightIntensity;
    this.rimLight.position.set(...pal.rimLightPos);
    this.rimLight.castShadow = Boolean(isDark);

    // Swap or lazily bake matching Day/Night Procedural Physical HDRI Stadium Sky IBL
    this._setupEnvironmentIBL(isDark);

    // Update Physical HDRI Sky shader uniforms (Rayleigh/Mie + fBm clouds) + sync fallback map
    const skyTex = isDark ? this._textures.skyDark : this._textures.skyLight;
    if (this.skyMat?.uniforms) {
      updatePhysicalSkyUniforms(this.skyMat, {
        isDark,
        sunPos: pal.keyLightPos,
        elapsedTime: this.elapsedTime,
      });
    }
    this.skyMat.map = skyTex || null;
    if (this.skyMat.color?.setHex) {
      this.skyMat.color.setHex(skyTex ? 0xffffff : pal.background);
    }
    this.skyMat.needsUpdate = true;
    if (this.nightStarfield) {
      this.nightStarfield.visible = isDark;
    }

    const outfieldSet = isDark ? this._textures.outfieldDark : this._textures.outfieldLight;
    this.outfieldMat.map = outfieldSet.map || null;
    this.outfieldMat.roughnessMap = outfieldSet.roughnessMap || null;
    this.outfieldMat.normalMap = outfieldSet.normalMap || null;
    this.outfieldMat.aoMap = outfieldSet.aoMap || null;
    this.outfieldMat.color.setHex(outfieldSet.map ? 0xffffff : (isDark ? 0x1e5225 : 0x347534));
    this.outfieldMat.needsUpdate = true;

    if (this.planarReflectionRig) {
      this.planarReflectionRig.setTheme(isDark);
    }
    if (this.daySunShafts?.group) {
      this.daySunShafts.group.visible = !isDark;
    }
    if (this.ambientMotesMat?.uniforms) {
      this.ambientMotesMat.uniforms.uColor.value.setHex(isDark ? 0xd0e8ff : 0xfff0c8);
      this.ambientMotesMat.uniforms.uOpacity.value = isDark ? 0.42 : 0.32;
    }

    if (this.stadiumApronMat) {
      this.stadiumApronMat.color.setHex(isDark ? 0x364152 : 0xc8c2b6);
      this.stadiumApronMat.needsUpdate = true;
    }
    if (this.concourseCurbMat) {
      this.concourseCurbMat.color.setHex(isDark ? 0x4b5a70 : 0xdad4c8);
      this.concourseCurbMat.needsUpdate = true;
    }
    if (this.standWallMat) {
      this.standWallMat.color.setHex(isDark ? 0x222c3c : 0xd6d0c4);
      this.standWallMat.needsUpdate = true;
    }
    if (this.standRailMat) {
      this.standRailMat.color.setHex(isDark ? 0x94a3b8 : 0xf4f1ea);
      this.standRailMat.needsUpdate = true;
    }

    this._applyLedBoardEventMode(this._activeLedEventKind, true);

    if (this.pavilionClockMat) {
      const clockTex = isDark ? this._textures.pavilionClockDark : this._textures.pavilionClockLight;
      this.pavilionClockMat.map = clockTex || null;
      this.pavilionClockMat.emissiveMap = isDark ? clockTex || null : null;
      this.pavilionClockMat.emissive.setHex(isDark ? 0xfde68a : 0x000000);
      this.pavilionClockMat.emissiveIntensity = isDark ? 0.55 : 0;
      this.pavilionClockMat.needsUpdate = true;
    }
    if (this.pavilionWingMat) {
      const pavTex = isDark ? this._textures.pavilionDark : this._textures.pavilionLight;
      this.pavilionWingMat.map = pavTex || null;
      this.pavilionWingMat.color.setHex(pavTex ? 0xffffff : (isDark ? 0xc8c0ae : 0xf0eadb));
      this.pavilionWingMat.needsUpdate = true;
    }

    const crowdTex = isDark ? this._textures.crowdDark : this._textures.crowdLight;
    this.crowdMat.map = crowdTex || null;
    this.crowdMat.color.setHex(crowdTex ? 0xffffff : (isDark ? 0x18202c : 0x3b4858));
    this.crowdMat.needsUpdate = true;
    if (this.crowdTorsoMat) {
      this.crowdTorsoMat.color.setHex(isDark ? 0x96a6bc : 0xf4f2ec);
    }
    if (this.crowdHeadMat) {
      this.crowdHeadMat.color.setHex(isDark ? 0x9aa8bc : 0xf6f2ea);
    }

    this._applyBallVisuals();

    const pitchVisuals = getPitchSurfaceVisuals(this._pitchId, isDark, this._pitchConfig);
    this._pitchTargetColor.setHex(pitchVisuals.colorHex);
    this._pitchTargetRoughness = pitchVisuals.roughness;
    this.pitchMat.color.copy(this._pitchTargetColor);
    this.pitchMat.roughness = this._pitchTargetRoughness;

    const jumboTex = this._textures.jumboLive;
    this.jumboScreenMat.map = jumboTex || null;
    this.jumboScreenMat.emissiveMap = jumboTex || null;
    this.jumboScreenMat.color.setHex(jumboTex ? 0xffffff : 0x0f2036);
    this.jumboScreenMat.emissive.setHex(jumboTex ? 0xffffff : 0x163858);
    this.jumboScreenMat.emissiveIntensity = pal.jumboEmissiveIntensity;
    this.jumboScreenMat.needsUpdate = true;
    this._updateJumbotron(this.simState, true);

    const floodHeadTex = isDark ? this._textures.floodHeadDark : this._textures.floodHeadLight;
    this.lampBankMat.map = floodHeadTex || null;
    this.lampBankMat.emissiveMap = floodHeadTex || null;
    this.lampBankMat.emissive.setHex(pal.lampEmissive);
    this.lampBankMat.emissiveIntensity = pal.lampEmissiveIntensity;
    this.lampBankMat.needsUpdate = true;

    const stumpHex = this._textures.stump.map ? 0xffffff : pal.stumpBaseColor;
    this.stumpMat.color.setHex(stumpHex);
    if (!this.bowledAnim.active) {
      for (const mat of this.batterStumpMats) {
        mat.color.setHex(stumpHex);
      }
    }
    this.stumpLedCollarMat.emissive.setHex(pal.stumpLedEmissive);
    this.stumpLedCollarMat.emissiveIntensity = pal.stumpLedIntensity;

    this.sightscreenMat.color.setHex(pal.sightscreenHex);
    this.sightscreenMat.emissive.setHex(pal.sightscreenEmissive);
    this.sightscreenMat.emissiveIntensity = pal.sightscreenEmissiveIntensity;
    this.roofMat.color.setHex(pal.roofHex);
    this.pylonMetalMat.color.setHex(pal.pylonMetalHex);

    for (const t of this.floodlightTowers) {
      t.halo.visible = pal.showFloodlightCones;
      t.scatter.visible = pal.showFloodlightCones;
      if (t.volumetricOuter) t.volumetricOuter.visible = pal.showFloodlightCones;
      if (t.volumetricInner) t.volumetricInner.visible = pal.showFloodlightCones;
    }

    this.bailMat.color.setHex(pal.bailIdleColor);
    this.bailMat.emissive.setHex(pal.bailIdleEmissive);
    this.bailMat.emissiveIntensity = pal.bailIdleEmissiveIntensity;
    if (!this.bowledAnim.active) {
      for (const mat of this.batterBailMats) {
        mat.color.setHex(pal.bailIdleColor);
        mat.emissive.setHex(pal.bailIdleEmissive);
        mat.emissiveIntensity = pal.bailIdleEmissiveIntensity;
      }
    }
  }

  _applyBallVisuals() {
    const isDark = this.isDark;
    const pal = getCricketThemePalette(isDark);
    const useRedTestBall = this.isTestWhitesMode;
    const ballSet = useRedTestBall
      ? this._textures.ballLight
      : isDark
        ? this._textures.ballDark
        : this._textures.ballLight;
    const fallbackBallHex = useRedTestBall ? TEST_RED_BALL_HEX : pal.ballColor;
    const ballEmissive = useRedTestBall ? (isDark ? 0x260608 : 0x120203) : pal.ballEmissive;
    const ballEmissiveIntensity = useRedTestBall ? (isDark ? 0.22 : 0.05) : pal.ballEmissiveIntensity;

    this.ballMat.map = ballSet.map || null;
    this.ballMat.bumpMap = ballSet.bumpMap || null;
    this.ballMat.normalMap = ballSet.normalMap || null;
    this.ballMat.roughnessMap = ballSet.roughnessMap || null;
    this.ballMat.aoMap = ballSet.aoMap || null;
    this.ballMat.color.setHex(ballSet.map ? 0xffffff : fallbackBallHex);
    this.ballMat.emissive.setHex(ballEmissive);
    this.ballMat.emissiveIntensity = ballEmissiveIntensity;
    this.ballMat.clearcoat = pal.ballClearcoat;
    this.ballMat.clearcoatRoughness = pal.ballClearcoatRoughness;
    this.ballMat.needsUpdate = true;

    const useLightTrail = isDark && !useRedTestBall;
    if (this.ballMotionBlurMat?.uniforms?.uColor) {
      this.ballMotionBlurMat.uniforms.uColor.value.setHex(useLightTrail ? 0xf8fafc : 0xb91c1c);
    }
    if (this.ballHaloMat) {
      this.ballHaloMat.color.setHex(useLightTrail ? 0xf8fafc : 0xffe8e4);
      this.ballHaloMat.opacity = isDark ? 0.16 : 0.08;
      this.ballHaloSprite?.scale.set(isDark ? 0.2 : 0.16, isDark ? 0.2 : 0.16, 1);
    }
    if (Array.isArray(this.deliveryTrailNodes)) {
      const trailHex = useLightTrail ? 0xe2e8f0 : 0xdc2626;
      for (const node of this.deliveryTrailNodes) {
        node.mat.color.setHex(trailHex);
      }
    }
    if (this.flightTrailRibbonMat) {
      this.flightTrailRibbonMat.color.setHex(useLightTrail ? 0xe2e8f0 : 0xfca5a5);
    }
  }

  setPitch(pitchId = 'balanced', pitchConfig = null, { immediate = false } = {}) {
    const visuals = getPitchSurfaceVisuals(pitchId, this.isDark, pitchConfig);
    this._pitchId = visuals.id;
    this._pitchConfig = pitchConfig || null;
    this._pitchTargetColor.setHex(visuals.colorHex);
    this._pitchTargetRoughness = visuals.roughness;
    if (immediate || this._isPaused || this._isOffscreen || this.rafId === null) {
      this.pitchMat.color.copy(this._pitchTargetColor);
      this.pitchMat.roughness = this._pitchTargetRoughness;
    }
  }

  _updatePitchVisuals(dt) {
    const alpha = Math.min(1, dt * 6.5);
    const dr = Math.abs(this.pitchMat.color.r - this._pitchTargetColor.r);
    const dg = Math.abs(this.pitchMat.color.g - this._pitchTargetColor.g);
    const db = Math.abs(this.pitchMat.color.b - this._pitchTargetColor.b);
    if (dr + dg + db > 0.002) {
      this.pitchMat.color.lerp(this._pitchTargetColor, alpha);
    } else {
      this.pitchMat.color.copy(this._pitchTargetColor);
    }
    if (Math.abs(this.pitchMat.roughness - this._pitchTargetRoughness) > 0.002) {
      this.pitchMat.roughness = THREE.MathUtils.lerp(
        this.pitchMat.roughness,
        this._pitchTargetRoughness,
        alpha
      );
    } else {
      this.pitchMat.roughness = this._pitchTargetRoughness;
    }
  }

  setMatchMode(mode = 'blitz') {
    const nextMode = String(mode || 'blitz').trim().toLowerCase();
    this._matchMode = nextMode;
    this.isTestWhitesMode = nextMode === 'test_series';
    this._applyTeamColors();
    this._applyBallVisuals();
    this._renderFrame();
  }

  _getCachedBatterJerseyTexture(primaryHex, accentHex, numberStr, teamName, teamCode) {
    const cacheKey = `${primaryHex}|${accentHex}|${numberStr}|${teamName}|${teamCode}`;
    if (this._batterJerseyCache.has(cacheKey)) {
      return this._batterJerseyCache.get(cacheKey);
    }
    const nextTex = createBatterJerseyTexture(
      primaryHex,
      accentHex,
      numberStr,
      teamName,
      teamCode
    );
    if (nextTex) {
      this._batterJerseyCache.set(cacheKey, nextTex);
    }
    return nextTex;
  }

  _applyBatterAppearanceAndKit() {
    const playerKit = resolveTeamKitPalette(this.playerColors, this.isTestWhitesMode, 0.62);
    const baseAppearance = getTeamPlayerAppearance(this._playerTeamKey || 'ind', 'batter', 0);
    const resolved = resolveStrikerAppearance(this._activeBatter, baseAppearance);
    this.batterAppearance = {
      ...baseAppearance,
      skinHex: resolved.skinHex,
      hairHex: resolved.hairHex,
      beardStyle: resolved.beardStyle,
      hairStyle: resolved.hairStyle,
      eyeColor: resolved.eyeColor,
      jerseyNumber: resolved.jerseyNumber,
    };
    this.activeBatterJerseyNumber = resolved.jerseyNumberStr;

    if (this.playerTorsoMat && this._textures) {
      const nextTex = this._getCachedBatterJerseyTexture(
        playerKit.jerseyPrimary,
        playerKit.jerseyAccent,
        resolved.jerseyNumberStr,
        this._playerTeamName,
        this._playerTeamCode
      );
      this._textures.batterJersey = nextTex;
      this.playerTorsoMat.map = nextTex || null;
      this.playerTorsoMat.color.setHex(nextTex ? 0xffffff : playerKit.jerseyPrimary);
      this.playerTorsoMat.needsUpdate = true;
    }

    if (this.batterSkinMat) {
      this.batterSkinMat.color.set(resolved.skinHex || '#dca67e');
      this.batterSkinMat.needsUpdate = true;
    }
    if (this.batterBeardMat) {
      this.batterBeardMat.color.set(resolved.hairHex || '#362820');
      this.batterBeardMat.needsUpdate = true;
    }
    if (this.batterFaceMat) {
      const nextFaceTex = createHumanFaceTexture({
        skinHex: resolved.skinHex,
        hairHex: resolved.hairHex,
        beardStyle: resolved.beardStyle,
        eyeColor: resolved.eyeColor,
        hasSunglasses: false,
        expression: 'focused',
      });
      this.batterFaceMat.map = nextFaceTex || null;
      this.batterFaceMat.color.set(nextFaceTex ? '#ffffff' : resolved.skinHex || '#dca67e');
      this.batterFaceMat.needsUpdate = true;
    }
  }

  _applyBatterHandedness(nextSign) {
    const sign = nextSign === -1 ? -1 : 1;
    const changed = sign !== this._batterHandednessSign;
    this._batterHandednessSign = sign;
    if (this.batterGroup) {
      this.batterGroup.scale.x = sign;
      if (changed) {
        this.batterGroup.position.x = BASE_BATTER_X * sign;
      }
    }
    if (this.batRoot && changed) {
      this.batRoot.position.x = (BASE_BATTER_X + 0.14) * sign;
    }
    for (const [glove, isTop] of [
      [this.batTopGlove, true],
      [this.batBottomGlove, false],
    ]) {
      if (glove?.userData?.cuff) {
        glove.userData.cuff.position.x = -0.046 * sign;
        glove.userData.cuff.rotation.y = (isTop ? -0.25 : 0.25) * sign;
      }
      if (glove?.userData?.wristAnchor) {
        glove.userData.wristAnchor.position.x = -0.056 * sign;
      }
    }
  }

  setActiveBatter(activeBatter = null) {
    this._activeBatter = activeBatter || null;
    const ab = this._activeBatter;
    const app = ab?.appearance || null;
    this._activeBatterSig = ab
      ? `${ab.id || ab.shortName || ab.name || ''}|${ab.jerseyNumber ?? ''}|${app?.skinHex || ab.skinHex || ''}|${app?.hairHex || ab.hairHex || ''}|${app?.beardStyle || ab.beardStyle || ''}|${ab.handedness || ''}|${this._playerTeamKey}|${this.isTestWhitesMode ? 'test' : 'lo'}`
      : '';
    this._applyBatterHandedness(resolveBatterHandednessSign(ab));
    this._applyBatterAppearanceAndKit();
  }

  setTeams({ playerTeam = null, opponentTeam = null } = {}) {
    const prevPlayerKey = this._playerTeamKey;
    if (playerTeam) {
      this.playerColors = normalizeTeamColors(
        playerTeam,
        this.playerColors.primary,
        this.playerColors.accent
      );
      if (playerTeam.id) this._playerTeamKey = playerTeam.id;
      if (playerTeam.name) this._playerTeamName = playerTeam.name;
      if (playerTeam.code) this._playerTeamCode = playerTeam.code;
      if (this._playerTeamKey !== prevPlayerKey) {
        this._activeBatter = null;
        this._activeBatterSig = '';
      }
    }
    if (opponentTeam) {
      this.opponentColors = normalizeTeamColors(
        opponentTeam,
        this.opponentColors.primary,
        this.opponentColors.accent
      );
      if (opponentTeam.id) this._opponentTeamKey = opponentTeam.id;
      if (opponentTeam.code) this._opponentTeamCode = opponentTeam.code;
    }
    this._applyTeamColors();
    this._renderFrame();
  }

  _applyTeamColors() {
    const oppKit = resolveTeamKitPalette(this.opponentColors, this.isTestWhitesMode, 0.56);
    const playerKit = resolveTeamKitPalette(this.playerColors, this.isTestWhitesMode, 0.62);

    this.opponentJerseyMat?.color.setHex(oppKit.jerseyPrimary);
    this.opponentAccentMat?.color.setHex(oppKit.jerseyAccent);
    this.opponentTrouserMat?.color.setHex(oppKit.trouserColor);

    // Sync grounded pro batter kit (Test Match Cream Whites in test_series, or full colored limited-overs kit)
    this.playerJerseyMat?.color.setHex(playerKit.jerseyPrimary);
    this.playerAccentMat?.color.setHex(playerKit.jerseyAccent);
    this.playerHelmetMat?.color.setHex(playerKit.helmetColor);
    this.playerTrouserMat?.color.setHex(playerKit.trouserColor);
    this.batCollarMat?.color.setHex(playerKit.batCollarColor);

    if (this.batterPadMat && this._textures) {
      const prevPad = this._textures.batterPad;
      const nextPad = createBattingPadTexture(playerKit.padAccent);
      this._textures.batterPad = nextPad;
      this.batterPadMat.map = nextPad?.map || null;
      this.batterPadMat.bumpMap = nextPad?.bumpMap || null;
      this.batterPadMat.normalMap = nextPad?.normalMap || null;
      this.batterPadMat.roughnessMap = nextPad?.roughnessMap || null;
      this.batterPadMat.aoMap = nextPad?.aoMap || null;
      this.batterPadMat.color.setHex(nextPad?.map ? 0xffffff : 0xf4f3ee);
      this.batterPadMat.needsUpdate = true;
      for (const prop of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'aoMap']) {
        if (prevPad?.[prop] && prevPad[prop] !== nextPad?.[prop] && typeof prevPad[prop].dispose === 'function') {
          prevPad[prop].dispose();
        }
      }
    }

    // Refresh hero striker appearance & cached jersey texture (respects activeBatter + Test Whites)
    this._applyBatterAppearanceAndKit();

    const oppPrimaryCss = oppKit.jerseyPrimaryCss;
    const oppAccentCss = oppKit.jerseyAccentCss;
    const oppTeamId = this._opponentTeamKey || 'aus';
    const oppTeamCode = this._opponentTeamCode || 'AUS';

    if (this.bowlerRig) {
      this._refreshHumanRigAppearance(this.bowlerRig, {
        teamId: oppTeamId,
        primaryHex: oppPrimaryCss,
        accentHex: oppAccentCss,
        teamCode: oppTeamCode,
        role: 'bowler',
        index: 0,
        expression: 'intense',
      });
    }
    if (this.keeperRig) {
      this._refreshHumanRigAppearance(this.keeperRig, {
        teamId: oppTeamId,
        primaryHex: oppPrimaryCss,
        accentHex: oppAccentCss,
        teamCode: oppTeamCode,
        role: 'keeper',
        index: 0,
        expression: 'focused',
      });
    }
    if (Array.isArray(this.fielderNodes)) {
      for (let i = 0; i < this.fielderNodes.length; i += 1) {
        this._refreshHumanRigAppearance(this.fielderNodes[i].rig, {
          teamId: oppTeamId,
          primaryHex: oppPrimaryCss,
          accentHex: oppAccentCss,
          teamCode: oppTeamCode,
          role: 'fielder',
          index: i,
          expression: 'focused',
        });
      }
    }
    if (this.crowdFlagsInstanced && Array.isArray(this._crowdFlagData)) {
      for (let f = 0; f < this._crowdFlagData.length; f += 1) {
        const slot = this._crowdFlagData[f].colorSlot;
        const flagHex =
          slot === 0
            ? this.playerColors.primary
            : slot === 1
              ? this.playerColors.accent
              : slot === 2
                ? this.opponentColors.primary
                : this.opponentColors.accent;
        this._tmpColor.setHex(flagHex);
        this.crowdFlagsInstanced.setColorAt(f, this._tmpColor);
      }
      if (this.crowdFlagsInstanced.instanceColor) {
        this.crowdFlagsInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  getLedBoardEventKind() {
    return this._activeLedEventKind;
  }

  _applyLedBoardEventMode(eventKind = null, force = false) {
    const normalized =
      eventKind === 'four' || eventKind === 'six' || eventKind === 'out' ? eventKind : null;
    if (!force && normalized === this._activeLedEventKind) {
      return;
    }
    const isDark = Boolean(this.isDark);
    const pal = this._themePalette || getCricketThemePalette(isDark);
    const eventSet = isDark ? this._textures?.ledEventsDark : this._textures?.ledEventsLight;
    const defaultBoundaryTex = isDark ? this._textures?.boundaryDark : this._textures?.boundaryLight;
    const defaultFasciaTex = isDark ? this._textures?.fasciaDark : this._textures?.fasciaLight;

    const nextBoundaryTex =
      normalized && eventSet?.boundary?.[normalized]
        ? eventSet.boundary[normalized]
        : defaultBoundaryTex || null;
    const nextFasciaTex =
      normalized && eventSet?.fascia?.[normalized]
        ? eventSet.fascia[normalized]
        : defaultFasciaTex || null;

    if (nextBoundaryTex?.offset && this.boundaryRibbonTex?.offset && nextBoundaryTex !== this.boundaryRibbonTex) {
      nextBoundaryTex.offset.x = this.boundaryRibbonTex.offset.x;
    }
    if (nextFasciaTex?.offset && this.ledFasciaTex?.offset && nextFasciaTex !== this.ledFasciaTex) {
      nextFasciaTex.offset.x = this.ledFasciaTex.offset.x;
    }

    this._activeLedEventKind = normalized;
    this.boundaryRibbonTex = nextBoundaryTex;
    this.ledFasciaTex = nextFasciaTex;

    if (this.boundaryMat) {
      const mapChanged = this.boundaryMat.map !== nextBoundaryTex || force;
      this.boundaryMat.map = nextBoundaryTex;
      this.boundaryMat.emissiveMap = nextBoundaryTex;
      this.boundaryMat.color.setHex(nextBoundaryTex ? 0xffffff : (isDark ? 0x112a22 : 0x14492d));
      if (!normalized && !this.stadiumFlash?.active) {
        this.boundaryMat.emissive.setHex(nextBoundaryTex ? 0xffffff : 0x000000);
        this.boundaryMat.emissiveIntensity = nextBoundaryTex ? (isDark ? 0.32 : 0.14) : 0;
      }
      if (mapChanged) {
        this.boundaryMat.needsUpdate = true;
      }
    }

    if (this.fasciaMat) {
      const mapChanged = this.fasciaMat.map !== nextFasciaTex || force;
      this.fasciaMat.map = nextFasciaTex;
      this.fasciaMat.emissiveMap = nextFasciaTex;
      this.fasciaMat.color.setHex(nextFasciaTex ? 0xffffff : pal.roofHex);
      if (!normalized && !this.stadiumFlash?.active) {
        this.fasciaMat.emissive.setHex(nextFasciaTex ? 0xffffff : (isDark ? 0x10b981 : 0x000000));
        this.fasciaMat.emissiveIntensity = pal.fasciaEmissiveIntensity;
      }
      if (mapChanged) {
        this.fasciaMat.needsUpdate = true;
      }
    }
  }

  syncState(simState, stepEvents = null) {
    if (!simState || this.disposed) return;
    const prevPhase = this.simState?.phase;
    this.simState = simState;

    // Auto-sync match mode (Test Series Classic Whites + red ball vs limited-overs colored kits)
    const rawMode = typeof simState.mode === 'string' && simState.mode.trim().length > 0
      ? simState.mode.trim().toLowerCase()
      : null;
    const modeChanged = Boolean(rawMode && rawMode !== this._matchMode);
    if (modeChanged) {
      this._matchMode = rawMode;
      this.isTestWhitesMode = rawMode === 'test_series';
    }

    // Auto-sync team jersey kits whenever playerTeam, opponentTeam, or Test Series kit mode changes
    const nextPlayerKey = simState.playerTeam?.id || '';
    const nextOppKey = simState.opponentTeam?.id || '';
    const teamsChanged =
      Boolean(nextPlayerKey && nextPlayerKey !== this._playerTeamKey) ||
      Boolean(nextOppKey && nextOppKey !== this._opponentTeamKey);
    if (teamsChanged || modeChanged) {
      if (modeChanged) {
        this._applyBallVisuals();
      }
      this.setTeams({
        playerTeam: simState.playerTeam || null,
        opponentTeam: simState.opponentTeam || null,
      });
    }

    // Auto-sync 3D pitch strip surface tint & roughness whenever pitchId / pitchConfig changes
    const incomingPitchId = simState.pitchId || simState.pitchConfig?.id || null;
    if (incomingPitchId) {
      const normalizedPitch = getPitchSurfaceVisuals(incomingPitchId, this.isDark, simState.pitchConfig).id;
      if (normalizedPitch !== this._pitchId) {
        this.setPitch(normalizedPitch, simState.pitchConfig || null, {
          immediate: this._isPaused || this._isOffscreen || this.rafId === null,
        });
      }
    }

    // Auto-sync live hero batsman face appearance, jersey back number & LHB/RHB handedness.
    // During wicket celebration & full-delivery replay, preserve the dismissed batsman until LIVE return / walk-in!
    const syncPhase = simState.phase || 'ready';
    if (
      (syncPhase === 'ready' || syncPhase === 'runup' || syncPhase === 'flight') &&
      !simState.batterWalkIn?.active &&
      !simState.wicketSequence?.showDismissedBatter &&
      simState.activeBatter
    ) {
      this._lastLiveFacingBatter = simState.activeBatter;
    }
    const visibleBatter = resolveVisibleSceneBatter(simState, this._lastLiveFacingBatter);
    if (visibleBatter) {
      const ab = visibleBatter;
      const app = ab.appearance || null;
      const nextSig = `${ab.id || ab.shortName || ab.name || ''}|${ab.jerseyNumber ?? ''}|${app?.skinHex || ab.skinHex || ''}|${app?.hairHex || ab.hairHex || ''}|${app?.beardStyle || ab.beardStyle || ''}|${ab.handedness || ''}|${this._playerTeamKey}|${this.isTestWhitesMode ? 'test' : 'lo'}`;
      if (nextSig !== this._activeBatterSig) {
        this.setActiveBatter(ab);
      }
    }
    if (
      visibleBatter?.handedness ||
      simState.activeBatterHandedness !== undefined ||
      simState.activeBatter !== undefined ||
      simState.wicketSequence ||
      simState.batterWalkIn
    ) {
      const nextHandSign =
        visibleBatter && visibleBatter !== simState.activeBatter && visibleBatter.handedness
          ? resolveBatterHandednessSign(visibleBatter.handedness)
          : resolveBatterHandednessSign(simState);
      this._applyBatterHandedness(nextHandSign);
    }

    // Playable Bowling Mode: auto-switch to behind-umpire/bowler Front broadcast camera & restore when leaving bowling mode
    const isUserBowling = Boolean(simState.isUserBowling);
    if (isUserBowling) {
      if (!this._wasUserBowling && this.cameraMode !== 'front') {
        this._preBowlingCameraMode = this.cameraMode;
      }
      this._wasUserBowling = true;
      if (this.cameraMode !== 'front') {
        this.setCameraMode('front');
      }
    } else if (this._wasUserBowling) {
      this._wasUserBowling = false;
      if (this._preBowlingCameraMode && this._preBowlingCameraMode !== this.cameraMode) {
        this.setCameraMode(this._preBowlingCameraMode);
      }
      this._preBowlingCameraMode = null;
    }

    const phase = simState.phase || 'ready';
    const ballKey = `${simState.ballsBowled ?? 0}:${simState.delivery?.ballNumber ?? 0}`;

    // Reset wickets & transient trails/camera cuts on new delivery
    if ((phase === 'ready' || phase === 'runup' || phase === 'bowling_aim') && prevPhase !== 'ready' && prevPhase !== 'runup' && prevPhase !== 'bowling_aim') {
      this._resetBatterWickets();
      this._clearHawkEyeRibbon();
      this._clearDeliveryTrail();
      this.ballInPlayTime = 0;
      this.swingAnim.contactSnapped = false;
      this.swingAnim.hitstopTimer = 0;
      this._bigLedSkippedBallKey = '';
      this._bowlerDiveDustKey = '';
      this._highlightHead = 0;
      this._highlightCount = 0;
      if (this._highlightReplayState) {
        this._highlightReplayState.active = false;
        this._highlightReplayState.kind = null;
        this._highlightReplayState.elapsedSec = 0;
        this._highlightReplayState.progress = 0;
      }
      if (this.cameraMode !== 'front') {
        this._needsDeliverySnap = true;
      }
    }

    // Detect bat swing trigger (supports pre-release shadow swings, check-swings, and delivery swings!)
    const bat = simState.bat || null;
    const engineSwinging = Boolean(bat?.isSwinging);
    const engineSwingProg = Number(bat?.swingProgress) || 0;
    const swingTriggered = Boolean(bat?.isSwinging || bat?.hasSwungThisBall);
    const swingId = swingTriggered ? `${ballKey}:swing` : '';
    const resolvedStyle = resolveBatterShotStyle(simState);
    const resolvedExactShotId = bat?.exactShotId || simState.activeShotContext?.exactShotId || simState.lastShot?.exactShotId || null;
    const batCreaseOffsetX = Number(bat?.creaseOffsetX) || 0;
    const batContactPoint = bat?.contactPoint || null;
    const batContactQuality = bat?.contactQuality || null;
    const pitchLength = simState.delivery?.pitchSpot?.length || 'good';
    const isFreshEngineSwing =
      engineSwinging && (!this._prevEngineSwinging || engineSwingProg + 0.15 < this._prevSwingProgress);

    if (isFreshEngineSwing || (swingId && swingId !== this._lastSwingKey)) {
      if (!bat?.isShadowSwing && !bat?.isCheckSwing && swingId) {
        this._lastSwingKey = swingId;
      }
      this.swingAnim.active = true;
      this.swingAnim.timer = 0;
      this.swingAnim.blendElapsed = 0;
      this.swingAnim.duration = Math.max(0.18, Number(bat?.swingDurationSec) || 0.58);
      this.swingAnim.contactSnapped = false;
      this.swingAnim.hitstopTimer = 0;
      this.swingAnim.visualProgress = engineSwinging ? Math.max(0, Math.min(1, engineSwingProg)) : 0;
      this.swingAnim.directionDeg = Number(bat?.swingDirectionDeg ?? simState.aimDirectionDeg ?? 0);
      this.swingAnim.loft = Boolean(bat?.swingLoft ?? simState.shotLoft);
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.exactShotId = resolvedExactShotId;
      this.swingAnim.pitchLength = pitchLength;
      this.swingAnim.isFrontFoot = typeof bat?.isFrontFoot === 'boolean' ? bat.isFrontFoot : null;
      this.swingAnim.isShadowSwing = Boolean(bat?.isShadowSwing);
      this.swingAnim.isCheckSwing = Boolean(bat?.isCheckSwing);
      this.swingAnim.creaseOffsetX = batCreaseOffsetX;
      this.swingAnim.contactPoint = batContactPoint;
      this.swingAnim.contactQuality = batContactQuality;
    } else if (phase === 'ball_in_play' && prevPhase !== 'ball_in_play' && !this.swingAnim.active) {
      this.swingAnim.active = true;
      this.swingAnim.timer = 0;
      this.swingAnim.blendElapsed = 0;
      this.swingAnim.duration = Math.max(0.18, Number(bat?.swingDurationSec) || 0.58);
      this.swingAnim.directionDeg = Number(simState.aimDirectionDeg ?? 0);
      this.swingAnim.loft = Boolean(simState.shotLoft);
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.exactShotId = resolvedExactShotId;
      this.swingAnim.pitchLength = pitchLength;
      this.swingAnim.isFrontFoot = typeof bat?.isFrontFoot === 'boolean' ? bat.isFrontFoot : null;
      this.swingAnim.isShadowSwing = false;
      this.swingAnim.isCheckSwing = false;
      this.swingAnim.creaseOffsetX = batCreaseOffsetX;
      this.swingAnim.contactPoint = batContactPoint;
      this.swingAnim.contactQuality = batContactQuality;
    } else if (this.swingAnim.active) {
      this.swingAnim.shotStyle = resolvedStyle;
      if (resolvedExactShotId) this.swingAnim.exactShotId = resolvedExactShotId;
      this.swingAnim.creaseOffsetX = batCreaseOffsetX;
      if (batContactPoint) this.swingAnim.contactPoint = batContactPoint;
      if (batContactQuality) this.swingAnim.contactQuality = batContactQuality;
      if (typeof bat?.isFrontFoot === 'boolean') {
        this.swingAnim.isFrontFoot = bat.isFrontFoot;
      }
    }
    this._prevEngineSwinging = engineSwinging;
    this._prevSwingProgress = engineSwingProg;

    // Detect pitch bounce for turf dust burst (accepts stepEvents array or embedded simState.events or delivery.hasBounced)
    const events = Array.isArray(stepEvents)
      ? stepEvents
      : Array.isArray(simState.events)
        ? simState.events
        : [];
    const hasEvent = (name) => events.some((ev) => ev === name || ev?.type === name);

    const bounced = Boolean(simState.delivery?.hasBounced) || hasEvent('pitch_bounce');
    if (bounced && this._lastBounceBallKey !== ballKey && (phase === 'flight' || phase === 'bowled' || phase === 'lbw')) {
      this._lastBounceBallKey = ballKey;
      const spot = simState.delivery?.pitchSpot || simState.ball;
      this._spawnTurfDust(Number(spot?.x) || 0, Number(spot?.z) || 2.5);
    }

    // Subtle turf dust scoop burst when a fielder bends to pick up the ball off the outfield grass
    if (hasEvent('fielder_pickup') && simState.ball) {
      this._spawnTurfDust(Number(simState.ball.x) || 0, Number(simState.ball.z) || 0, 'grass');
    }

    // Subtle leather glove-gather spark when wicketkeeper cleanly takes a missed/dot delivery behind stumps
    if (hasEvent('keeper_take') && this._lastKeeperTakeKey !== ballKey) {
      this._lastKeeperTakeKey = ballKey;
      const kx = Number(simState.keeper?.x ?? simState.ball?.x) || 0;
      const ky = Math.max(0.5, Number(simState.keeper?.gloveY ?? simState.ball?.y) || 0.9);
      const kz = Number(simState.keeper?.z ?? 12.6);
      this._spawnWillowSparks(kx, ky, kz - 0.35, false);
    }

    // Detect willow bat impact: snap bat cleanly into 0.36 impact zone + 1-frame adaptive FeelKit micro-hitstop!
    const isSweet = hasEvent('bat_sweet');
    const isEdge = hasEvent('bat_edge');
    if ((isSweet || isEdge || (phase === 'ball_in_play' && prevPhase !== 'ball_in_play')) && this._lastImpactKey !== ballKey) {
      this._lastImpactKey = ballKey;
      this.swingAnim.active = true;
      this.swingAnim.contactSnapped = true;
      this.swingAnim.isShadowSwing = false;
      this.swingAnim.isCheckSwing = false;
      this.swingAnim.duration = Math.max(0.42, Number(bat?.swingDurationSec) || 0.58);
      this.swingAnim.visualProgress = Math.max(IMPACT_SWING_SNAP_PROGRESS, this.swingAnim.visualProgress);
      this.swingAnim.timer = this.swingAnim.visualProgress * this.swingAnim.duration;
      this.swingAnim.hitstopTimer = computeAdaptiveHitstopSec(
        this._lastFrameDt,
        Boolean(isSweet && !isEdge)
      );
      this.swingAnim.shotStyle = resolvedStyle;
      if (resolvedExactShotId) this.swingAnim.exactShotId = resolvedExactShotId;
      this.swingAnim.creaseOffsetX = batCreaseOffsetX;
      if (batContactPoint) this.swingAnim.contactPoint = batContactPoint;
      if (batContactQuality) this.swingAnim.contactQuality = batContactQuality;
      this.swingAnim.pitchLength = pitchLength;
      this.swingAnim.isFrontFoot = typeof bat?.isFrontFoot === 'boolean' ? bat.isFrontFoot : null;

      // Lock lateral broadcast follow-camera dolly side cleanly on contact (prevents mid-flight side flips)
      const dirHint = Number(simState.ball?.vx ?? simState.activeShotContext?.vx ?? simState.aimDirectionDeg ?? 0);
      this._followDollySign = dirHint < -0.25 ? -1 : 1;

      const bx = Number(simState.ball?.x) || 0;
      const by = Math.max(0.25, Number(simState.ball?.y) || 0.72);
      const bz = Number(simState.ball?.z) || POPPING_CREASE_Z;
      const cx = Number.isFinite(Number(batContactPoint?.x)) ? Number(batContactPoint.x) : bx;
      const cy = Number.isFinite(Number(batContactPoint?.y)) ? Math.max(0.25, Number(batContactPoint.y)) : by;
      const cz = Number.isFinite(Number(batContactPoint?.z)) ? Number(batContactPoint.z) : bz;
      const activeGrade = simState.activeShotContext?.timingGrade ?? simState.bat?.timingGrade ?? simState.lastTimingFeedback?.grade;
      const isPerfectHit =
        !isEdge &&
        !simState.activeShotContext?.isEdge &&
        (activeGrade === 'perfect' || isSweet);
      const sweetHit =
        isPerfectHit ||
        (!isEdge && !simState.activeShotContext?.isEdge && activeGrade === 'good');
      this._spawnWillowSparks(cx, cy, cz, sweetHit, isPerfectHit);
      this._strokeGlowTimer = 0.28;
      this._strokeGlowColorHex = isPerfectHit ? 0xfef08a : sweetHit ? 0x6ee7b7 : 0xf8fafc;
      if (this.strokeArcMat) {
        this.strokeArcMat.color.setHex(this._strokeGlowColorHex);
      }
      if (isPerfectHit) {
        this._triggerImpactShockwave(cx, cy, cz);
      }
      if (sweetHit) {
        this.impactPunchTimer = 0.14;
        const isBigSixHit = Boolean(
          this.swingAnim.loft ||
            (simState.activeShotContext &&
              (Number(simState.activeShotContext.launchAngleDeg) >= 22 ||
                Number(simState.activeShotContext.exitSpeedKmh) >= 112))
        );
        if (isBigSixHit) {
          this.impactZoomTimer = 0.18;
          this.cameraShakeTimer = this.cameraShakeDuration;
          this.cameraShakeIntensity = 0.065;
        }
      }
    }

    // Detect bowled shatter & vivid crimson Zing LED flare
    const isBowled = phase === 'bowled' || hasEvent('wicket_bowled');
    if (isBowled && this._lastBowledKey !== ballKey) {
      this._lastBowledKey = ballKey;
      this._triggerBowledShatter(simState.stumpDebris);
    }

    // Detect boundary 4/6, milestones & cricket drama pulses (LED boards, mid-tier fascia, crowd waves, pooled fireworks)
    const lastShot = simState.lastShot || null;
    const drama = simState.drama || null;
    const isSixResult =
      (phase === 'ball_result' && (lastShot?.isSix || lastShot?.runs === 6)) ||
      hasEvent('boundary_6') ||
      hasEvent('six');
    const isFourResult =
      (phase === 'ball_result' && (lastShot?.isBoundary4 || lastShot?.runs === 4)) ||
      hasEvent('boundary_4') ||
      hasEvent('four');
    const isMilestoneResult =
      Boolean(drama?.milestoneActive) ||
      hasEvent('milestone_50') ||
      hasEvent('milestone_100') ||
      hasEvent('fifty') ||
      hasEvent('century');
    const isWicketFlash =
      isBowled ||
      phase === 'lbw' ||
      phase === 'caught' ||
      (phase === 'ball_result' && Boolean(lastShot?.isWicket)) ||
      hasEvent('wicket') ||
      hasEvent('wicket_lbw') ||
      hasEvent('wicket_caught');

    // Sync Wicket Replay playback buffer state (supports 5-stage wicketSequence + legacy 2-stage buffers)
    const incomingReplay = simState.wicketReplay || null;
    const incomingSeq = simState.wicketSequence || null;
    const replayActive = isWicketReplayActive(incomingReplay) && this._replaySkippedBallKey !== ballKey;
    if (replayActive) {
      if (!this._wicketReplayState.active || this._wicketReplayState.prevBallKey !== ballKey) {
        this._wicketReplayState.elapsedSec = 0;
        this._wicketReplayState.prevBallKey = ballKey;
        this._wicketReplayState.wasDeliveryReplay = false;
        this._replayPlantEmitted = false;
        this._replayBounceEmitted = false;
        this._replayEdgeSparkEmitted = false;
      }
      this._wicketReplayState.active = true;
      const dur = Number(incomingReplay.durationSec) > 0 ? Number(incomingReplay.durationSec) : 2.6;
      const seqProg = Number(incomingSeq?.replayProgress);
      const fallbackProg = Number.isFinite(seqProg) ? seqProg : this._wicketReplayState.elapsedSec / dur;
      const stage = resolveWicketReplayStage(incomingReplay, fallbackProg, incomingSeq);
      const isDeliveryReplay = isWicketDeliveryReplayPlayback(incomingReplay, incomingSeq, stage);
      if (
        isDeliveryReplay &&
        !this._wicketReplayState.wasDeliveryReplay &&
        (stage === 'delivery_replay' || stage === 'replay_wipe_in')
      ) {
        this._resetBatterWickets();
        this._clearDeliveryTrail();
        this.swingAnim.active = false;
      }
      const sample = sampleWicketReplayFrame(incomingReplay, fallbackProg, this._replaySampleScratch);
      if (
        sample &&
        Number.isFinite(seqProg) &&
        !Number.isFinite(Number(incomingReplay.replayProgress)) &&
        !Number.isFinite(Number(incomingReplay.progress))
      ) {
        incomingReplay._useFallbackOverride = true;
        sampleWicketReplayFrame(incomingReplay, seqProg, this._replaySampleScratch);
        delete incomingReplay._useFallbackOverride;
      }
      this._wicketReplayState.frame = sample;
      this._wicketReplayState.progress = sample ? sample.progress : 0;
      this._wicketReplayState.stage = stage;
      this._wicketReplayState.isDeliveryReplay = isDeliveryReplay;
      this._wicketReplayState.wasDeliveryReplay = isDeliveryReplay;
    } else if (this._wicketReplayState.active) {
      if (this._wicketReplayState.wasDeliveryReplay) {
        this._resetBatterWickets();
        this._clearDeliveryTrail();
      }
      this._wicketReplayState.active = false;
      this._wicketReplayState.isDeliveryReplay = false;
      this._wicketReplayState.wasDeliveryReplay = false;
      this._wicketReplayState.frame = null;
      this._wicketReplayState.progress = 0;
      this._wicketReplayState.elapsedSec = 0;
      this._wicketReplayState.stage = null;
    }

    const dramaFireworksId = Number(drama?.fireworksId) || 0;
    if (dramaFireworksId > this._lastDramaFireworksId) {
      this._lastDramaFireworksId = dramaFireworksId;
      this._lastFireworksKey = ballKey;
      this._spawnStadiumFireworks(isMilestoneResult ? 2 : 1);
    } else if (isSixResult && this._lastFireworksKey !== ballKey) {
      this._lastFireworksKey = ballKey;
      this._spawnStadiumFireworks(1);
    }

    const nextCrowdMood = resolveCrowdMood(simState);
    const dramaCrowdWaveId = Number(drama?.crowdWaveId) || 0;
    const isJoyfulWicket = isWicketFlash && isUserBowling;
    const fallbackWaveKey =
      isSixResult || isFourResult || isJoyfulWicket || isMilestoneResult || nextCrowdMood === 'celebrate'
        ? `${ballKey}:wave`
        : '';
    if (nextCrowdMood === 'sad') {
      this._crowdWaveTimer = 0;
      this._crowdMatricesDirty = true;
    } else if (dramaCrowdWaveId > this._lastCrowdWaveId) {
      this._lastCrowdWaveId = dramaCrowdWaveId;
      this._lastCrowdWaveKey = fallbackWaveKey || this._lastCrowdWaveKey;
      this._triggerCrowdWave();
    } else if (fallbackWaveKey && fallbackWaveKey !== this._lastCrowdWaveKey) {
      this._lastCrowdWaveKey = fallbackWaveKey;
      this._triggerCrowdWave();
    }

    const flashType = isMilestoneResult
      ? 'milestone'
      : isSixResult
        ? 'six'
        : isFourResult
          ? 'four'
          : isWicketFlash
            ? 'wicket'
            : null;
    const flashKey = flashType ? `${ballKey}:${flashType}` : '';
    if (flashKey && flashKey !== this._lastFlashKey) {
      this._lastFlashKey = flashKey;
      this._triggerStadiumFlash(flashType);
      const blDur = Number(simState.broadcastLed?.durationSec);
      if (Number.isFinite(blDur) && blDur > this.stadiumFlash.duration) {
        this.stadiumFlash.timer = blDur;
      }
    } else if (
      (phase === 'ready' ||
        phase === 'runup' ||
        phase === 'flight' ||
        phase === 'bowling_aim' ||
        phase === 'bowling_meter' ||
        Boolean(simState.batterWalkIn?.active) ||
        simState.wicketSequence?.stage === 'batter_walk_in') &&
      this.stadiumFlash.active
    ) {
      this.stadiumFlash.active = false;
      this.stadiumFlash.type = null;
    }
    this._applyLedBoardEventMode(resolveActiveLedBoardEvent(simState, this.stadiumFlash));

    // Update contracting concentric pitch timing ring (batting mode only; bowling mode uses bowlingAimReticleGroup)
    const pitchSpot = simState.delivery?.pitchSpot;
    if (pitchSpot && !isUserBowling && (phase === 'ready' || phase === 'runup' || phase === 'flight')) {
      const hex = getBounceMarkerHex(pitchSpot.length);
      this.bounceRingMat.color.setHex(hex);
      this.bounceInnerMat.color.setHex(hex);
      this.bounceMarkerGroup.position.set(Number(pitchSpot.x) || 0, 0.028, Number(pitchSpot.z) || 2.5);
      this.bounceMarkerGroup.visible = true;
    } else {
      this.bounceMarkerGroup.visible = false;
      this.timingOuterRing.visible = false;
      if (this.timingContrastRing) this.timingContrastRing.visible = false;
      if (this.timingSweetHaloRing) this.timingSweetHaloRing.visible = false;
    }

    // Dynamically redraw stadium Jumbotron whenever live score / overs / milestone / phase changes
    this._updateJumbotron(simState, false);

    // Update Hawk-Eye trajectory ribbon during live ball_in_play & non-wicket ball_result; clear cleanly on catch/wicket/celebration
    const fPhaseHawk = simState.fielding?.phase || 'none';
    const isCatchOrCelebration = Boolean(
      simState.liveCelebration?.active ||
        fPhaseHawk === 'catching' ||
        fPhaseHawk === 'return_to_keeper' ||
        fPhaseHawk === 'keeper_received'
    );
    const showHawkEye =
      !isCatchOrCelebration &&
      (phase === 'ball_in_play' || (phase === 'ball_result' && !simState.lastShot?.isWicket));
    if (showHawkEye) {
      const activeCtx = simState.activeShotContext;
      const shot = phase === 'ball_result' ? simState.lastShot || {} : {};
      const likelySix = Boolean(
        shot.isSix ||
          shot.runs === 6 ||
          (phase === 'ball_in_play' && activeCtx && activeCtx.launchAngleDeg >= 24 && activeCtx.exitSpeedKmh >= 112)
      );
      const likelyFour = Boolean(
        shot.isBoundary4 ||
          shot.runs === 4 ||
          (phase === 'ball_in_play' && activeCtx && !likelySix && activeCtx.exitSpeedKmh >= 96)
      );
      this._updateHawkEyeRibbon(simState.hawkEyeShot, {
        isSix: likelySix,
        isFour: likelyFour,
      });
    } else {
      this._clearHawkEyeRibbon();
    }

    // Update 3D Hawk-Eye DRS Ball-Tracking projection when in drs_review (hide cleanly otherwise)
    this._updateDrsTracking(simState);

    // Sync interactive Playable Bowling Mode pitch target reticle
    this._updateBowlingAimReticle(simState, phase);

    // Ensure dimmed inline preview / paused state reflects latest match state immediately
    if (this._isPaused || this._isOffscreen || this.rafId === null) {
      this._update(0.001);
      this._renderFrame();
    }
  }

  resize() {
    if (this.disposed || !this.container) return;
    const w = Math.max(this.container.clientWidth || 640, 260);
    const h = Math.max(this.container.clientHeight || 420, 240);
    const aspect = w / h;
    this._camFraming = computeCricketCameraFraming(aspect, this.cameraMode);
    this._targetFov = this._camFraming.fov;
    this.camera.aspect = aspect;
    this.camera.fov = this._camFraming.fov;
    this.camera.updateProjectionMatrix();
    const nextDpr = computeAdaptivePixelRatio(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      w
    );
    this.renderer.setPixelRatio(nextDpr);
    this.renderer.setSize(w, h);
    if (this.postProcess) {
      this.postProcess.resize(w, h, nextDpr);
    }
    if (this.ambientMotesMat?.uniforms?.uPixelRatio) {
      this.ambientMotesMat.uniforms.uPixelRatio.value = nextDpr;
    }
    this._renderFrame();
  }

  _isDocumentHidden() {
    return typeof document !== 'undefined' && (document.hidden === true || document.visibilityState === 'hidden');
  }

  setPaused(paused) {
    this._isPaused = Boolean(paused);
    if (this._isPaused) {
      this._stopLoop();
    } else if (!this._isOffscreen && !this._isDocumentHidden() && !this.disposed) {
      this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._startLoop();
    }
  }

  _bindObservers() {
    this._onResize = () => this.resize();
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.container);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onResize);
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._onVisibilityChange = () => {
        if (this.disposed) return;
        if (this._isDocumentHidden()) {
          this._stopLoop();
        } else if (!this._isPaused && !this._isOffscreen) {
          this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
          this._startLoop();
        }
      };
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }

    if (typeof IntersectionObserver === 'function') {
      this._intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          if (!entry.isIntersecting) {
            this._isOffscreen = true;
            this._stopLoop();
          } else {
            this._isOffscreen = false;
            if (!this._isPaused && !this._isDocumentHidden() && !this.disposed) {
              this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
              this._startLoop();
            }
          }
        },
        { threshold: 0.05 }
      );
      this._intersectionObserver.observe(this.container);
    }
  }

  _startLoop() {
    if (this.rafId !== null || this.disposed || this._isPaused || this._isOffscreen || this._isDocumentHidden()) {
      return;
    }
    const tick = (now) => {
      if (this.disposed || this._isPaused || this._isOffscreen || this._isDocumentHidden()) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._update(dt);
      this._renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _updateStadiumLedScroll(dt) {
    if (this._isPaused) return;
    const ledActive = Boolean(this._activeLedEventKind || this.simState?.broadcastLed?.active);
    // Crisp readable broadcast marquee scroll (slower & punchier when FOUR / SIX / OUT zooms in & out!)
    const speedMult = this.stadiumFlash?.active
      ? ledActive
        ? 2.5
        : this.stadiumFlash.type === 'six' || this.stadiumFlash.type === 'milestone'
          ? 3.6
          : 2.8
      : 1.0;
    const boundaryTex = this.boundaryRibbonTex || this.boundaryMat?.map;
    if (boundaryTex?.offset) {
      boundaryTex.offset.x += dt * 0.38 * speedMult;
      if (boundaryTex.offset.x >= 1000) boundaryTex.offset.x -= 1000;
    }
    const fasciaTex = this.ledFasciaTex || this.fasciaMat?.map;
    if (fasciaTex?.offset) {
      fasciaTex.offset.x -= dt * 0.32 * speedMult;
      if (fasciaTex.offset.x <= -1000) fasciaTex.offset.x += 1000;
    }
  }

  _advanceWicketReplaySample(state, dt) {
    const replay = state?.wicketReplay || null;
    const seq = state?.wicketSequence || null;
    const ballKey = `${state?.ballsBowled ?? 0}:${state?.delivery?.ballNumber ?? 0}`;
    if (!this._wicketReplayState?.active || !isWicketReplayActive(replay) || this._replaySkippedBallKey === ballKey) {
      if (this._wicketReplayState?.wasDeliveryReplay) {
        this._wicketReplayState.wasDeliveryReplay = false;
        this._wicketReplayState.isDeliveryReplay = false;
      }
      return;
    }

    const dur = Number(replay.durationSec) > 0 ? Number(replay.durationSec) : 2.6;
    const hasEngineProg =
      Number.isFinite(Number(seq?.replayProgress)) ||
      Number.isFinite(Number(replay.replayProgress)) ||
      Number.isFinite(Number(replay.progress));
    let fallbackProg;
    if (hasEngineProg) {
      fallbackProg = Number.isFinite(Number(seq?.replayProgress))
        ? Number(seq.replayProgress)
        : Number.isFinite(Number(replay.replayProgress))
          ? Number(replay.replayProgress)
          : Number(replay.progress);
    } else {
      this._wicketReplayState.elapsedSec =
        (this._wicketReplayState.elapsedSec + dt * (Number(replay.playbackSpeed) || 0.55)) % dur;
      fallbackProg = this._wicketReplayState.elapsedSec / dur;
    }

    const stage = resolveWicketReplayStage(replay, fallbackProg, seq);
    const isDeliveryReplay = isWicketDeliveryReplayPlayback(replay, seq, stage);
    if (isDeliveryReplay && !this._wicketReplayState.wasDeliveryReplay) {
      if (stage === 'delivery_replay' || stage === 'replay_wipe_in') {
        this._resetBatterWickets();
        this.swingAnim.active = false;
      }
      this._clearDeliveryTrail();
      this._replayPlantEmitted = false;
      this._replayBounceEmitted = false;
      this._replayEdgeSparkEmitted = false;
    } else if (!isDeliveryReplay && this._wicketReplayState.wasDeliveryReplay) {
      this._clearDeliveryTrail();
      if (stage === 'live_wipe_out' || stage === 'batter_walk_in') {
        this._resetBatterWickets();
      }
    }

    let frame;
    if (
      Number.isFinite(Number(seq?.replayProgress)) &&
      !Number.isFinite(Number(replay.replayProgress)) &&
      !Number.isFinite(Number(replay.progress))
    ) {
      replay._useFallbackOverride = true;
      frame = sampleWicketReplayFrame(replay, Number(seq.replayProgress), this._replaySampleScratch);
      delete replay._useFallbackOverride;
    } else {
      frame = sampleWicketReplayFrame(replay, fallbackProg, this._replaySampleScratch);
    }

    this._wicketReplayState.stage = stage;
    this._wicketReplayState.isDeliveryReplay = isDeliveryReplay;
    this._wicketReplayState.wasDeliveryReplay = isDeliveryReplay;
    if (frame) {
      this._wicketReplayState.frame = frame;
      this._wicketReplayState.progress = frame.progress;
    }
  }

  _isLiveWicketCelebration(state, phase) {
    if (this._wicketReplayState?.isDeliveryReplay) return false;
    const seqStage = state?.wicketSequence?.stage;
    if (seqStage === 'live_celebration') return true;
    if (
      this._wicketReplayState?.active &&
      (this._wicketReplayState.stage === 'live_celebration' ||
        this._wicketReplayState.stage === 'bowler_celebration')
    ) {
      return true;
    }
    return (
      !this._wicketReplayState?.active &&
      (phase === 'bowled' ||
        phase === 'lbw' ||
        phase === 'caught' ||
        (phase === 'ball_result' && Boolean(state?.lastShot?.isWicket)))
    );
  }

  _update(dt) {
    this._lastFrameDt = dt;
    this.elapsedTime += dt;
    const state = this.simState;
    const phase = state?.phase || 'ready';

    // Advance unified wicket replay sample first so bowler, keeper, fielders, ball, batter, stumps & camera share 100% synced replay state!
    this._advanceWicketReplaySample(state, dt);

    // Update bowler, wicketkeeper & fielders BEFORE ball so world hand positions are 100% synced for release, keep, catch, pickup & throw!
    this._updateBowler(state, phase, dt);
    this._updateUmpire(state, phase, dt);
    this._updateWicketkeeper(state, phase, dt);
    this._updateFielders(state, phase, dt);
    this._updateBall(state, phase, dt);
    this._updateHeroBat(state, phase, dt);
    this._updateStrokeArc(dt);
    this._updateWicketDebris(state, dt);
    this._updateParticles(dt);
    this._updateImpactShockwave(dt);
    this._updateDustPuffs(dt);
    this._updateFireworks(dt);
    this._updateCrowd(state, dt);
    this._updateStadiumLedScroll(dt);
    this._updateStadiumFlash(state, dt);
    this._updatePitchVisuals(dt);
    this._updateBounceMarker(state, phase);
    this._updateMechanicsVisuals(state, phase);
    this._updateBowlingAimReticle(state, phase);
    this._updateCamera(state, phase, dt);
    this._updateAtmosphericAndPostFx(state, phase, dt);
  }

  _updateAtmosphericAndPostFx(state, phase, dt) {
    // 1. Animate Physical HDRI Sky drifting clouds
    if (this.skyMat?.uniforms?.uTime) {
      this.skyMat.uniforms.uTime.value = this.elapsedTime;
    }

    // 2. Animate Volumetric Floodlight Beams & Daylight God-Ray Dust Drift + Flash Pulse
    const flashBoost = this.stadiumFlash?.active
      ? 1.0 + 0.35 * (0.5 + 0.5 * Math.sin(this.elapsedTime * 16))
      : 1.0;
    if (this.floodlightBeams) {
      if (this.floodlightBeams.outerMat?.uniforms) {
        this.floodlightBeams.outerMat.uniforms.uTime.value = this.elapsedTime;
        this.floodlightBeams.outerMat.uniforms.uPulse.value = flashBoost;
      }
      if (this.floodlightBeams.innerMat?.uniforms) {
        this.floodlightBeams.innerMat.uniforms.uTime.value = this.elapsedTime;
        this.floodlightBeams.innerMat.uniforms.uPulse.value = flashBoost;
      }
    }
    if (this.daySunShafts?.material?.uniforms) {
      this.daySunShafts.material.uniforms.uTime.value = this.elapsedTime;
    }

    // 3. Animate Ambient Stadium Atmospheric Motes
    if (this.ambientMotesMat?.uniforms?.uTime) {
      this.ambientMotesMat.uniforms.uTime.value = this.elapsedTime;
    }

    // 4. Update Object-Space Velocity-Stretched Ball Motion-Blur Streak Shell
    this._updateBallMotionBlur(dt);

    // 5. Update Multi-Frame Swept Willow Bat Motion-Blur Fan Ribbon
    this._updateBatMotionBlurFan();

    // 6. Update Celebratory Stadium Confetti Physics
    this._updateConfetti(dt);

    // 7. Update Unified Broadcast Post-Processing (Camera/Impact Motion Blur + Bloom + Filmic Color Grade)
    if (this.postProcess) {
      const isReplay = Boolean(
        (this._wicketReplayState?.active && this._wicketReplayState?.stage !== 'live_celebration') ||
          this._highlightReplayState?.active
      );
      const isBigLedZoomed = Boolean(this._bigLedState?.active);
      const flashEnv = this.stadiumFlash?.active
        ? Math.max(0, Math.min(1, this.stadiumFlash.timer / Math.max(0.2, this.stadiumFlash.duration || 1.65)))
        : 0;
      const impactRadial =
        isReplay || isBigLedZoomed
          ? 0
          : (this.impactPunchTimer > 0 ? (this.impactPunchTimer / 0.14) * 0.012 : 0) +
            (this.impactZoomTimer > 0 ? (this.impactZoomTimer / 0.18) * 0.008 : 0);
      this.postProcess.updateFrameUniforms({
        camera: this.camera,
        dt,
        isDark: this.isDark,
        isReplay: isReplay || isBigLedZoomed,
        flashType: this.stadiumFlash?.active ? this.stadiumFlash.type : null,
        flashEnv,
        impactRadialBoost: impactRadial,
        exposureOverride: this.renderer?.toneMappingExposure,
      });
    }
  }

  _updateBallMotionBlur(dt) {
    if (!this.ballMotionBlurMesh || !this.ballMotionBlurMat || !this.ballMesh) return;
    if (!this.ballMesh.visible) {
      this.ballMotionBlurMesh.visible = false;
      this._hasPrevBallPos = false;
      return;
    }
    const curr = this.ballMesh.position;
    if (this._hasPrevBallPos && dt > 0.0005) {
      this._tmpBallVel.subVectors(curr, this._prevBallPos);
      const dist = this._tmpBallVel.length();
      const speedMps = dist / dt;
      // Show photorealistic directional shutter streak on fast deliveries, smashed drives/sixes & throws (> 15 m/s)
      if (speedMps > 15 && dist < 4.5) {
        const dir = this._tmpBallVel.multiplyScalar(1 / Math.max(1e-5, dist));
        const streakLen = Math.min(0.95, Math.max(0.14, speedMps * 0.017));
        this.ballMotionBlurMesh.position.copy(curr);
        this._tmpBallQuat.setFromUnitVectors(this._yAxis, dir);
        this.ballMotionBlurMesh.quaternion.copy(this._tmpBallQuat);
        this.ballMotionBlurMesh.scale.set(1, streakLen, 1);
        const speedAlpha = Math.min(1, (speedMps - 15) / 28);
        this.ballMotionBlurMat.uniforms.uOpacity.value = 0.22 + speedAlpha * 0.34;
        this.ballMotionBlurMesh.visible = true;
      } else {
        this.ballMotionBlurMesh.visible = false;
        this.ballMotionBlurMat.uniforms.uOpacity.value = 0;
      }
    } else {
      this.ballMotionBlurMesh.visible = false;
    }
    this._prevBallPos.copy(curr);
    this._hasPrevBallPos = true;
  }

  _updateBatMotionBlurFan() {
    if (!this.batBlurFanMesh || !this.batBlurFanGeo || !this.batBlurFanMat || !this.batPivot) return;
    const isSwingingNow = Boolean(
      (this.swingAnim?.active &&
        !this.swingAnim.isCheckSwing &&
        this.swingAnim.visualProgress >= 0.14 &&
        this.swingAnim.visualProgress <= 0.78) ||
        (this._wicketReplayState?.isDeliveryReplay &&
          this._wicketReplayState.frame?.hasBatter &&
          this._wicketReplayState.frame.batter.swingProgress >= 0.14 &&
          this._wicketReplayState.frame.batter.swingProgress <= 0.76)
    );
    if (!isSwingingNow) {
      this._batBlurSliceCount = 0;
      this.batBlurFanMesh.visible = false;
      this.batBlurFanMat.uniforms.uOpacity.value = 0;
      return;
    }

    this.batPivot.updateMatrixWorld(true);
    this._tmpBatToeWorld.set(0, -1.03, 0).applyMatrix4(this.batPivot.matrixWorld);
    this._tmpBatShoulderWorld.set(0, -0.34, 0).applyMatrix4(this.batPivot.matrixWorld);

    const maxSlices = this._batBlurSlices.length;
    if (this._batBlurSliceCount === 0) {
      for (let i = 0; i < maxSlices; i += 1) {
        this._batBlurSlices[i].toe.copy(this._tmpBatToeWorld);
        this._batBlurSlices[i].shoulder.copy(this._tmpBatShoulderWorld);
      }
      this._batBlurSliceCount = 1;
      this.batBlurFanMesh.visible = false;
      return;
    }

    // Shift history left by 1 (zero heap allocation!) and append latest blade edge at maxSlices - 1
    for (let i = 0; i < maxSlices - 1; i += 1) {
      this._batBlurSlices[i].toe.copy(this._batBlurSlices[i + 1].toe);
      this._batBlurSlices[i].shoulder.copy(this._batBlurSlices[i + 1].shoulder);
    }
    this._batBlurSlices[maxSlices - 1].toe.copy(this._tmpBatToeWorld);
    this._batBlurSlices[maxSlices - 1].shoulder.copy(this._tmpBatShoulderWorld);
    this._batBlurSliceCount = Math.min(maxSlices, this._batBlurSliceCount + 1);

    const swingSpan = this._batBlurSlices[0].toe.distanceTo(this._batBlurSlices[maxSlices - 1].toe);
    if (swingSpan > 0.08) {
      updateBatBlurRibbonGeometry(this.batBlurFanGeo, this._batBlurSlices);
      const speedAlpha = Math.min(1, swingSpan / 0.85);
      this.batBlurFanMat.uniforms.uOpacity.value = 0.14 + speedAlpha * 0.28;
      this.batBlurFanMesh.visible = true;
    } else {
      this.batBlurFanMesh.visible = false;
    }
  }

  _updateConfetti(dt) {
    if (!this._confettiActive || !this.confettiInstanced || !Array.isArray(this._confettiData)) return;
    let anyActive = false;
    const dummy = this._tmpCrowdDummy;
    for (let i = 0; i < this._confettiData.length; i += 1) {
      const c = this._confettiData[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.maxAge || c.y <= 0.05) {
        c.active = false;
        dummy.position.set(0, -30, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        this.confettiInstanced.setMatrixAt(i, dummy.matrix);
        continue;
      }
      anyActive = true;
      // Realistic buoyant air-drag flutter descent
      c.vy = Math.max(-3.6, c.vy - 4.2 * dt);
      c.vx *= 1 - Math.min(0.4, dt * 1.4);
      c.vz *= 1 - Math.min(0.4, dt * 1.4);
      const flutter = Math.sin(this.elapsedTime * 6.5 + i * 0.7) * 0.9;
      c.x += (c.vx + flutter) * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      c.rz += c.vrz * dt;
      const lifeFade = Math.min(1, (c.maxAge - c.age) * 1.8);
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.rx, c.ry, c.rz);
      dummy.scale.setScalar(0.85 * lifeFade);
      dummy.updateMatrix();
      this.confettiInstanced.setMatrixAt(i, dummy.matrix);
    }
    this.confettiInstanced.instanceMatrix.needsUpdate = true;
    if (!anyActive) {
      this._confettiActive = false;
      this.confettiInstanced.visible = false;
    }
  }

  _updateWicketkeeper(state, phase, dt) {
    if (!this.keeperRig || !this.keeperGroup) return;

    // Full-delivery wicket replay reconstruction for wicketkeeper
    if (this._wicketReplayState?.isDeliveryReplay && this._wicketReplayState.frame?.hasKeeper) {
      const rk = this._wicketReplayState.frame.keeper;
      const lateralDelta = rk.x - this.keeperGroup.position.x;
      const lateralDir = Math.abs(lateralDelta) > 0.04 ? Math.sign(lateralDelta) : 0;
      const kPos = Math.min(1, dt * 18);
      this.keeperGroup.position.x += lateralDelta * kPos;
      this.keeperGroup.position.z += (rk.z - this.keeperGroup.position.z) * kPos;
      this.keeperGroup.rotation.y = shortestAngleLerp(this.keeperGroup.rotation.y, rk.facingRad, kPos);
      const pose = computeWicketkeeperPose(rk.action, {
        actionProgress: rk.actionProgress,
        gloveY: rk.gloveY,
        elapsedTime: this.elapsedTime,
        lateralDir,
      });
      this._applyHumanPose(this.keeperRig, pose, Math.min(1, dt * 18));
      return;
    }

    const keeper = state?.keeper || null;
    const kx = Number.isFinite(Number(keeper?.x)) ? Number(keeper.x) : 0;
    const kz = Number.isFinite(Number(keeper?.z))
      ? Number(keeper.z)
      : Number.isFinite(Number(keeper?.homeZ))
        ? Number(keeper.homeZ)
        : 13.1;
    const isLiveCeleb = this._isLiveWicketCelebration(state, phase);
    const fPhase = state?.fielding?.phase || 'none';
    const isReceivingReturnThrow =
      !isLiveCeleb &&
      (fPhase === 'return_to_keeper' ||
        fPhase === 'keeper_received' ||
        state?.fielding?.returnThrow?.phase === 'return_to_keeper' ||
        state?.fielding?.returnThrow?.phase === 'keeper_received');
    const huddleX = state?.teamCelebration?.active
      ? Number(state.teamCelebration.centerX) || (this.bowlerGroup ? this.bowlerGroup.position.x : 0.34)
      : this.bowlerGroup
        ? this.bowlerGroup.position.x
        : 0.34;
    const huddleZ = state?.teamCelebration?.active
      ? Number(state.teamCelebration.centerZ) || (this.bowlerGroup ? this.bowlerGroup.position.z : -7.6)
      : this.bowlerGroup
        ? this.bowlerGroup.position.z
        : -7.6;

    let facingRad = Number.isFinite(Number(keeper?.facingRad)) ? Number(keeper.facingRad) : Math.PI;
    if (isLiveCeleb) {
      if (!Number.isFinite(Number(keeper?.facingRad)) || keeper?.action === 'crouch') {
        facingRad = Math.atan2(
          huddleX - this.keeperGroup.position.x,
          huddleZ - this.keeperGroup.position.z
        );
      }
    } else if (isReceivingReturnThrow && state?.ball) {
      const bdx = (Number(state.ball.x) || 0) - this.keeperGroup.position.x;
      const bdz = (Number(state.ball.z) || 0) - this.keeperGroup.position.z;
      if (Math.hypot(bdx, bdz) > 0.25) {
        facingRad = Math.atan2(bdx, bdz);
      }
    }
    const isCaughtBehind =
      (phase === 'caught' || (isLiveCeleb && Boolean(state?.lastShot?.isWicket))) &&
      (state?.fielding?.activeFielderId === 'keeper' ||
        state?.fielding?.activeFielderId === 'wk' ||
        Boolean(state?.lastShot?.isCaughtBehind) ||
        String(state?.lastShot?.catchZone || '').toLowerCase() === 'keeper' ||
        String(state?.lastShot?.dismissalType || '').toLowerCase() === 'caught_behind');
    const action = typeof keeper?.action === 'string' && keeper.action.length > 0 && !(isLiveCeleb && keeper.action === 'crouch')
      ? keeper.action
      : isCaughtBehind || isLiveCeleb
        ? 'celebrate'
        : isReceivingReturnThrow
          ? 'gather'
          : phase === 'bowled' || phase === 'lbw'
            ? 'appeal'
            : phase === 'flight' && state?.delivery?.hasBounced
              ? 'rise'
              : 'crouch';
    const actionProgress = isLiveCeleb && !(Number(keeper?.actionProgress) > 0)
      ? (this.elapsedTime * 0.95) % 1
      : isReceivingReturnThrow && !(Number(keeper?.actionProgress) > 0)
        ? Number(state?.fielding?.returnThrow?.progress ?? 0.6) || 0.6
        : Number(keeper?.actionProgress) || 0;
    const gloveY = Number.isFinite(Number(keeper?.gloveY))
      ? Number(keeper.gloveY)
      : Number.isFinite(Number(state?.ball?.y))
        ? Number(state.ball.y)
        : 0.72;
    const keeperCelebStyle = isLiveCeleb
      ? keeper?.celebrationStyle ||
        state?.teamCelebration?.leaderStyle ||
        resolveBowlerCelebrationStyle(state) ||
        null
      : null;

    const lateralDelta = kx - this.keeperGroup.position.x;
    const lateralDir = Math.abs(lateralDelta) > 0.04 ? Math.sign(lateralDelta) : 0;
    const kPos = Math.min(1, dt * (action === 'celebrate_run' ? 16 : 14));
    this.keeperGroup.position.x += lateralDelta * kPos;
    this.keeperGroup.position.z += (kz - this.keeperGroup.position.z) * kPos;
    this.keeperGroup.rotation.x = 0;
    this.keeperGroup.rotation.z = 0;
    this.keeperGroup.rotation.y = shortestAngleLerp(this.keeperGroup.rotation.y, facingRad, kPos);

    const pose = computeWicketkeeperPose(action, {
      actionProgress,
      gloveY,
      elapsedTime: this.elapsedTime,
      lateralDir,
      celebrationStyle: keeperCelebStyle,
      stridePhase: keeper?.stridePhase,
      speedMps: keeper?.speedMps,
    });
    const poseAlpha =
      action === 'dive_left' || action === 'dive_right' || action === 'gather' || action === 'celebrate_run'
        ? Math.min(1, dt * 18)
        : Math.min(1, dt * 12);
    this._applyHumanPose(this.keeperRig, pose, poseAlpha);
  }

  _updateBowler(state, phase, dt) {
    // Full-delivery wicket replay reconstruction: animate bowler running in from z=-16.2 -> gather -> release -> follow-through!
    if (
      this._wicketReplayState?.isDeliveryReplay &&
      (this._wicketReplayState.frame?.hasBowler || this._wicketReplayState.stage === 'delivery_replay')
    ) {
      const rSample = this._wicketReplayState.frame;
      this._bowlerCelebElapsed = 0;
      let rbx = 0.34;
      let rbz = -8.95;
      let rRunup = 1;
      let rStride = 0;
      let rArm = null;
      let rSpeed = 4.2;
      let rPhase = 'followthrough';
      let rStyle =
        state?.bowler?.style ||
        state?.delivery?.bowlerStyle ||
        (state?.delivery?.isSpin ? 'spin' : 'fast');

      let rFace = 0;
      let rFieldAction = null;
      let rFieldProg = 0;
      let rDiveDir = 0;
      if (rSample?.hasBowler) {
        const rb = rSample.bowler;
        rbx = rb.x;
        rbz = rb.z;
        rRunup = Math.max(0, Math.min(1, rb.runupProgress));
        rStride = rb.stridePhase * 1.35;
        rArm = rb.armAngleRad;
        rSpeed = rb.speedMps;
        rStyle = rb.style || rStyle;
        rFace = Number.isFinite(Number(rb.facingRad)) ? Number(rb.facingRad) : 0;
        rFieldAction = rb.fieldingAction || null;
        rFieldProg = Number(rb.actionProgress) || 0;
        rDiveDir = Number(rb.diveDir) || 0;
        const rawMp = rb.motionPhase;
        if (rSample.hasCatcher && rSample.catcher?.id === 'bowler') {
          rPhase = 'c_and_b';
          rFieldAction = 'c_and_b';
          rFieldProg = Number(rSample.catcher.actionProgress) || rFieldProg;
          rFace = Number.isFinite(Number(rSample.catcher.facingRad)) ? Number(rSample.catcher.facingRad) : rFace;
        } else if (rawMp && rawMp !== 'celebrate' && rawMp !== 'celebration' && !BOWLER_CELEBRATION_SET.has(rawMp)) {
          rPhase = rawMp;
        } else if (rSample.framePhase === 'runup') {
          rPhase = rRunup >= 0.9 ? 'delivery' : rRunup >= 0.76 ? 'bound' : rRunup < 0.14 ? 'walk_in' : 'runup';
        } else {
          rPhase = 'followthrough';
        }
      } else {
        // Fallback delivery-replay bowler kinematics when minimal test frames omit `frame.bowler`
        const prog = rSample ? rSample.progress : 0;
        if (prog < 0.38) {
          rRunup = prog / 0.38;
          rbz = THREE.MathUtils.lerp(-16.2, -8.95, rRunup);
          rStride = rRunup * Math.PI * 10;
          rSpeed = 5.8;
          rPhase = rRunup >= 0.9 ? 'delivery' : rRunup >= 0.76 ? 'bound' : rRunup < 0.14 ? 'walk_in' : 'runup';
        } else {
          const ft = Math.min(1, (prog - 0.38) / 0.45);
          rbz = THREE.MathUtils.lerp(-8.95, -6.4, ft);
          rStride = Math.PI * 10 + ft * 4.5;
          rSpeed = Math.max(0, 4.5 * (1 - ft));
          rPhase = prog < 0.43 ? 'delivery' : 'followthrough';
        }
      }

      this.bowlerGroup.position.set(rbx, 0, rbz);
      this.bowlerGroup.rotation.y = shortestAngleLerp(this.bowlerGroup.rotation.y, rFace, Math.min(1, dt * 18));
      this._bowlerInitialized = true;

      if (rPhase === 'delivery' && !this._replayPlantEmitted) {
        this._replayPlantEmitted = true;
        this._spawnTurfDust(rbx, Math.max(-9.8, Math.min(-8.2, rbz)), 'clay');
      }

      const replayPose = computeBowlerPose(rPhase, {
        runup: rRunup,
        stridePhase: rStride,
        armAngleRad: rArm,
        elapsedTime: this.elapsedTime,
        speedMps: rSpeed,
        bowlingStyle: rStyle,
        fieldingAction: rFieldAction,
        actionProgress: rFieldProg,
        diveDir: rDiveDir,
        out: this._reusableBowlerPose,
      });
      this._applyHumanPose(this.bowlerRig, replayPose, Math.min(1, dt * 22));
      return;
    }

    const bowler = state?.bowler;
    const bx = Number(bowler?.x ?? 0.34);
    const runup = Math.max(0, Math.min(1, Number(bowler?.runupProgress ?? state?.runupProgress) || 0));
    const speedMps = Number(bowler?.speedMps ?? bowler?.speed) || 0;
    const stridePhase = Number.isFinite(Number(bowler?.stridePhase))
      ? Number(bowler.stridePhase) * 1.35
      : runup * Math.PI * 10;

    // Resolve authentic human bowler motion phase:
    // ready -> walk_in -> runup -> bound -> delivery -> followthrough -> active bowler-as-fielder (ready_field, chase, dive_stop, pickup, c_and_b, throw_return, backup_stumps, jog_back) -> dynamic running wicket celebrations!
    const celebStyle = resolveBowlerCelebrationStyle(state);
    const isWicketCelebPhase =
      phase === 'bowled' ||
      phase === 'lbw' ||
      phase === 'caught' ||
      (phase === 'ball_result' && Boolean(state?.lastShot?.isWicket));
    const isReplayBowlerCeleb =
      this._wicketReplayState?.active &&
      (this._wicketReplayState?.stage === 'bowler_celebration' ||
        this._wicketReplayState?.stage === 'live_celebration');
    const hasCelebTimer = Number(bowler?.celebrationTimerSec) > 0 || Boolean(bowler?.celebrationActive);
    const rawFieldAction =
      typeof bowler?.fieldingAction === 'string' &&
      bowler.fieldingAction.length > 0 &&
      bowler.fieldingAction !== 'none' &&
      bowler.fieldingAction !== 'followthrough'
        ? bowler.fieldingAction
        : null;
    const explicitPhase = typeof bowler?.motionPhase === 'string' && bowler.motionPhase.length > 0 ? bowler.motionPhase : null;
    const isBowlerCaughtAndBowled =
      (rawFieldAction === 'c_and_b' || explicitPhase === 'c_and_b') &&
      (phase === 'ball_in_play' || phase === 'caught');
    let bowlerPhase = explicitPhase;
    if (isBowlerCaughtAndBowled) {
      bowlerPhase = 'c_and_b';
    } else if (isReplayBowlerCeleb) {
      bowlerPhase = celebStyle || 'fist_pump';
    } else if (!bowlerPhase) {
      if (rawFieldAction && BOWLER_FIELDING_PHASE_SET.has(rawFieldAction)) {
        bowlerPhase = rawFieldAction;
      } else if (hasCelebTimer || (isWicketCelebPhase && celebStyle)) {
        bowlerPhase = celebStyle || 'fist_pump';
      } else if (phase === 'ready' || phase === 'bowling_aim' || phase === 'bowling_meter') {
        bowlerPhase = 'ready';
      } else if (phase === 'runup') {
        bowlerPhase = runup >= 0.9 ? 'delivery' : runup >= 0.76 ? 'bound' : runup < 0.14 ? 'walk_in' : 'runup';
      } else {
        bowlerPhase = 'followthrough';
      }
    } else if (bowlerPhase === 'celebrate' || bowlerPhase === 'celebration') {
      bowlerPhase = celebStyle || 'fist_pump';
    }

    const isCelebrating = BOWLER_CELEBRATION_SET.has(bowlerPhase);
    const isFieldingActive =
      !isCelebrating &&
      (BOWLER_FIELDING_PHASE_SET.has(bowlerPhase) ||
        Boolean(rawFieldAction && BOWLER_FIELDING_PHASE_SET.has(rawFieldAction)));
    const fieldProgress = Number(bowler?.actionProgress ?? bowler?.fieldingProgress) || 0;
    const fieldDiveDir = Number(bowler?.diveDir ?? bowler?.diveSide) || 0;
    const fieldBallHeight = Number.isFinite(Number(bowler?.ballHeight))
      ? Number(bowler.ballHeight)
      : Number.isFinite(Number(state?.ball?.y))
        ? Number(state.ball.y)
        : 0.85;
    let targetX = bx;
    let targetZ;
    let targetBowlerYaw = 0;
    let celebRunPhase = null;
    let celebProgress = null;
    let celebSpeedMps = speedMps;
    let celebBankRad = null;

    if (isCelebrating) {
      const wasCelebrating = this._bowlerCelebElapsed > 0;
      if (!wasCelebrating) {
        this._bowlerCelebStartX = Number.isFinite(Number(bowler?.x)) ? Number(bowler.x) : this.bowlerGroup.position.x || 0.34;
        this._bowlerCelebStartZ = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : -7.6;
        this._bowlerCelebDustAccum = 0;
      }
      this._bowlerCelebElapsed += dt;

      const bvx = Number(bowler?.vx) || 0;
      const bvz = Number(bowler?.vz) || 0;
      const engineVelMag = Math.hypot(bvx, bvz);
      const engineDrivesArc =
        Boolean(bowler?.celebrationActive) ||
        engineVelMag > 0.2 ||
        (wasCelebrating &&
          Number.isFinite(Number(bowler?.x)) &&
          Math.hypot(Number(bowler.x) - this._bowlerCelebStartX, (Number(bowler?.z) || -7.6) - this._bowlerCelebStartZ) > 0.22);

      if (engineDrivesArc) {
        targetX = bx;
        targetZ = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : -7.6;
        celebSpeedMps = speedMps > 0.1 ? speedMps : engineVelMag > 0.1 ? engineVelMag : 5.6;
        celebRunPhase = Number.isFinite(Number(bowler?.celebrationRunPhase))
          ? Number(bowler.celebrationRunPhase)
          : Number.isFinite(Number(bowler?.stridePhase))
            ? Number(bowler.stridePhase)
            : this._bowlerCelebElapsed * 9.2;
        celebProgress = Number.isFinite(Number(bowler?.celebrationProgress))
          ? Number(bowler.celebrationProgress)
          : Math.min(1, this._bowlerCelebElapsed / 2.0);
        celebBankRad = Number.isFinite(Number(bowler?.bankAngleRad)) ? Number(bowler.bankAngleRad) : null;
        if (Number.isFinite(Number(bowler?.facingRad ?? bowler?.facingAngle))) {
          targetBowlerYaw = Number(bowler.facingRad ?? bowler.facingAngle);
        } else if (engineVelMag > 0.12) {
          targetBowlerYaw = Math.atan2(bvx, bvz);
        } else {
          const dxMove = targetX - this.bowlerGroup.position.x;
          const dzMove = targetZ - this.bowlerGroup.position.z;
          targetBowlerYaw =
            Math.hypot(dxMove, dzMove) > 0.01 ? Math.atan2(dxMove, dzMove) : this.bowlerGroup.rotation.y;
        }
      } else {
        // Fallback dynamic turf celebration sprint arc when standalone state has static bowler x/z
        celebProgress = Math.min(1, this._bowlerCelebElapsed / 2.1);
        const arc = computeBowlerCelebrationArc(bowlerPhase, celebProgress, {
          startX: this._bowlerCelebStartX,
          startZ: this._bowlerCelebStartZ,
        });
        targetX = arc.x;
        targetZ = arc.z;
        targetBowlerYaw = arc.facingRad;
        celebSpeedMps = arc.speedMps;
        celebRunPhase = arc.stridePhase;
        celebBankRad = arc.bankAngleRad;
      }

      // Subtle green turf sprint footstep dust puffs once bowler bursts off the clay strip onto the grass
      if (celebSpeedMps > 2.6 && Math.abs(this.bowlerGroup.position.x) > 1.65) {
        this._bowlerCelebDustAccum += dt;
        if (this._bowlerCelebDustAccum >= 0.36) {
          this._bowlerCelebDustAccum = 0;
          this._emitDustPuff(this.bowlerGroup.position.x, this.bowlerGroup.position.z, 'grass', 4);
        }
      }
    } else if (isFieldingActive) {
      this._bowlerCelebElapsed = 0;
      this._bowlerCelebDustAccum = 0;
      targetX = bx;
      targetZ = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : -6.2;
      const bvx = Number(bowler?.vx) || 0;
      const bvz = Number(bowler?.vz) || 0;
      const velMag = Math.hypot(bvx, bvz);
      const isMovingFieldAction =
        bowlerPhase === 'field_chase' ||
        bowlerPhase === 'sprint_chase' ||
        bowlerPhase === 'jog_to_mark' ||
        bowlerPhase === 'jog_back';
      const explicitYaw = Number(bowler?.facingRad ?? bowler?.facingAngle);
      if (isMovingFieldAction && velMag > 0.25) {
        targetBowlerYaw = Math.atan2(bvx, bvz);
      } else if (Number.isFinite(explicitYaw)) {
        targetBowlerYaw = explicitYaw;
      } else if (state?.ball && (bowlerPhase === 'field_ready' || bowlerPhase === 'ready_field' || bowlerPhase === 'c_and_b' || bowlerPhase === 'backup_stumps')) {
        const bdx = (Number(state.ball.x) || 0) - targetX;
        const bdz = (Number(state.ball.z) || 0) - targetZ;
        targetBowlerYaw = Math.hypot(bdx, bdz) > 0.2 ? Math.atan2(bdx, bdz) : 0;
      } else {
        targetBowlerYaw = 0;
      }

      // Emit green turf slide dust when bowler dives to stop a straight drive or take a diving c&b!
      const ballKeyForDive = `${state?.ballsBowled ?? 0}:${state?.delivery?.ballNumber ?? 0}:${bowlerPhase}`;
      if (
        (bowlerPhase === 'field_dive_stop' || bowlerPhase === 'dive_stop' || (bowlerPhase === 'c_and_b' && Math.abs(fieldDiveDir) > 0.2)) &&
        this._bowlerDiveDustKey !== ballKeyForDive
      ) {
        this._bowlerDiveDustKey = ballKeyForDive;
        this._emitDustPuff(targetX, targetZ, Math.abs(targetX) > 1.65 ? 'grass' : 'clay', 7);
      }
    } else {
      this._bowlerCelebElapsed = 0;
      this._bowlerCelebDustAccum = 0;
      const defaultZ =
        bowlerPhase === 'ready'
          ? -16.2
          : bowlerPhase === 'followthrough'
            ? -6.4
            : THREE.MathUtils.lerp(-16.2, -8.95, runup);
      targetZ = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : defaultZ;
      if (Number.isFinite(Number(bowler?.facingRad ?? bowler?.facingAngle)) && bowlerPhase === 'followthrough') {
        targetBowlerYaw = Number(bowler.facingRad ?? bowler.facingAngle);
      }
    }

    if (!this._bowlerInitialized) {
      this.bowlerGroup.position.set(targetX, 0, targetZ);
      if (bowler) this._bowlerInitialized = true;
    } else {
      const kPos = Math.min(1, dt * (isCelebrating || isFieldingActive ? 16 : bowlerPhase === 'followthrough' ? 11 : 16));
      this.bowlerGroup.position.x += (targetX - this.bowlerGroup.position.x) * kPos;
      this.bowlerGroup.position.z += (targetZ - this.bowlerGroup.position.z) * kPos;
    }

    // Trigger subtle popping-crease clay dust puff on bowler delivery foot plant
    const ballKeyForPlant = `${state?.ballsBowled ?? 0}:${state?.delivery?.ballNumber ?? 0}`;
    if (bowlerPhase === 'delivery' && this._lastBowlerPlantKey !== ballKeyForPlant) {
      this._lastBowlerPlantKey = ballKeyForPlant;
      this._spawnTurfDust(this.bowlerGroup.position.x, Math.max(-9.8, Math.min(-8.2, this.bowlerGroup.position.z)), 'clay');
    }

    // Velocity-aligned yaw during running wicket celebration & active bowler fielding (zero backwards running!)
    const yawRate = isCelebrating || isFieldingActive ? 15 : 8;
    this.bowlerGroup.rotation.y = shortestAngleLerp(
      this.bowlerGroup.rotation.y,
      targetBowlerYaw,
      Math.min(1, dt * yawRate)
    );

    const bowlingStyle =
      bowler?.style ||
      state?.delivery?.bowlerStyle ||
      (state?.delivery?.isSpin ? 'spin' : 'fast');
    const pose = computeBowlerPose(bowlerPhase, {
      runup,
      stridePhase,
      armAngleRad: bowler?.armAngleRad,
      elapsedTime: this.elapsedTime,
      speedMps: isCelebrating ? celebSpeedMps : speedMps,
      celebrationStyle: celebStyle,
      celebrationRunPhase: celebRunPhase,
      celebrationProgress: celebProgress,
      bankAngleRad: celebBankRad,
      bowlingStyle,
      fieldingAction: isFieldingActive ? (rawFieldAction || bowlerPhase) : null,
      actionProgress: fieldProgress,
      diveDir: fieldDiveDir,
      ballHeight: fieldBallHeight,
      out: this._reusableBowlerPose,
    });
    // Smooth pose transitions across all bowler phases (never snap robotically!)
    const poseAlpha = Math.min(1, dt * (bowlerPhase === 'delivery' || bowlerPhase === 'bound' || isCelebrating || isFieldingActive ? 18 : 14));
    this._applyHumanPose(this.bowlerRig, pose, poseAlpha);

    // Subtle live ball head-tracking when bowler is in athletic fielding ready crouch or backing up stumps
    if (
      isFieldingActive &&
      state?.ball &&
      this.bowlerRig?.head &&
      (bowlerPhase === 'field_ready' ||
        bowlerPhase === 'ready_field' ||
        bowlerPhase === 'backup_stumps' ||
        bowlerPhase === 'field_chase' ||
        bowlerPhase === 'sprint_chase')
    ) {
      const bdx = (Number(state.ball.x) || 0) - this.bowlerGroup.position.x;
      const bdz = (Number(state.ball.z) || 0) - this.bowlerGroup.position.z;
      const bdy = (Number(state.ball.y) || 0.6) - 1.45;
      const worldAngle = Math.atan2(bdx, bdz);
      let relYaw = ((worldAngle - this.bowlerGroup.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (relYaw < -Math.PI) relYaw += Math.PI * 2;
      const hk = Math.min(1, dt * 10);
      this.bowlerRig.head.rotation.y += (THREE.MathUtils.clamp(relYaw, -0.72, 0.72) - this.bowlerRig.head.rotation.y) * hk;
      const distXZ = Math.max(1.2, Math.hypot(bdx, bdz));
      this.bowlerRig.head.rotation.x += (THREE.MathUtils.clamp(-Math.atan2(bdy, distXZ) * 0.6, -0.4, 0.35) - this.bowlerRig.head.rotation.x) * hk;
    }
  }

  _updateUmpire(state, phase, dt) {
    if (!this.umpireLeftArm || !this.umpireRightArm) return;
    const lastShot = state?.lastShot;
    const isSix = phase === 'ball_result' && Boolean(lastShot?.isSix || lastShot?.runs === 6);
    const isFour =
      phase === 'ball_result' &&
      !isSix &&
      Boolean(lastShot?.isBoundary4 || lastShot?.runs === 4);
    const isWide =
      Boolean(state?.delivery?.isWide) ||
      Boolean(lastShot?.isWide) ||
      String(state?.lastExtra || lastShot?.extraType || '').toLowerCase() === 'wide';
    const isReplayActive = Boolean(this._wicketReplayState?.isDeliveryReplay);
    const rSample = isReplayActive ? this._wicketReplayState.frame : null;
    const isWicket = isReplayActive
      ? Boolean(rSample?.impacted)
      : phase === 'bowled' ||
        phase === 'lbw' ||
        phase === 'caught' ||
        (phase === 'ball_result' && Boolean(lastShot?.isWicket));

    // Classic ICC cricket umpire signals:
    // 6 = BOTH arms overhead | OUT = right arm straight up | 4 = horizontal arm wave across chest | wide = BOTH arms horizontal!
    const fourWave = isFour ? Math.sin(this.elapsedTime * 7.8) * 0.44 : 0;
    const targetLeftZ = isSix ? 2.75 : isWide ? 1.52 : 0.08;
    const targetRightZ = isSix
      ? -2.75
      : isWicket
        ? -2.85
        : isWide
          ? -1.52
          : isFour
            ? -1.28 + fourWave
            : -0.08;
    const targetRightX = isFour ? -0.68 : 0;
    const k = Math.min(1, dt * 8.5);
    this.umpireLeftArm.rotation.z += (targetLeftZ - this.umpireLeftArm.rotation.z) * k;
    this.umpireRightArm.rotation.z += (targetRightZ - this.umpireRightArm.rotation.z) * k;
    this.umpireRightArm.rotation.x += (targetRightX - this.umpireRightArm.rotation.x) * k;

    // Subtle human breathing, weight shift & natural elbow extension during signals
    if (this.umpireRig) {
      const breathe = Math.sin(this.elapsedTime * 1.9) * 0.008;
      const sway = Math.sin(this.elapsedTime * 1.1) * 0.018;
      this.umpireRig.pelvis.position.y = 0.88 + breathe;
      this.umpireRig.pelvis.rotation.z = sway;
      this.umpireRig.spine.rotation.x = 0.05 + breathe * 1.2;
      this.umpireRig.head.rotation.y = -sway * 1.4;
      const targetLeftElbow = isSix || isWide ? -0.06 : -0.22;
      const targetRightElbow = isSix || isWicket || isWide ? -0.06 : isFour ? -0.78 + fourWave * 0.45 : -0.22;
      this.umpireRig.leftElbow.rotation.x += (targetLeftElbow - this.umpireRig.leftElbow.rotation.x) * k;
      this.umpireRig.rightElbow.rotation.x += (targetRightElbow - this.umpireRig.rightElbow.rotation.x) * k;
    }

    // Subtle grounded idle breathing on static square-leg umpire
    if (this.squareLegUmpireRig) {
      const sqBreathe = Math.sin(this.elapsedTime * 1.7 + 1.2) * 0.006;
      const sqSway = Math.sin(this.elapsedTime * 0.95 + 0.8) * 0.014;
      this.squareLegUmpireRig.pelvis.position.y = 0.88 + sqBreathe;
      this.squareLegUmpireRig.pelvis.rotation.z = sqSway;
      this.squareLegUmpireRig.head.rotation.y = -sqSway * 1.2;
    }
  }

  _clearDeliveryTrail() {
    this._flightTrailPoints.length = 0;
    if (Array.isArray(this.deliveryTrailNodes)) {
      for (const node of this.deliveryTrailNodes) {
        node.mesh.visible = false;
      }
    }
    if (this.flightTrailRibbon) {
      this.flightTrailRibbon.visible = false;
      this.flightTrailRibbon.geometry.setDrawRange(0, 0);
    }
  }

  _findFielderNodeById(id) {
    if (!id) return null;
    for (const node of this.fielderNodes) {
      if (node.id === id) return node;
    }
    return null;
  }

  _updateBall(state, phase, dt) {
    // Full-Delivery Wicket Replay playback: bowler hand hold -> release -> pitch bounce -> flight trail -> dismissal/catch!
    if (this._wicketReplayState?.isDeliveryReplay && this._wicketReplayState.frame) {
      const rSample = this._wicketReplayState.frame;
      let rx = rSample.x;
      let ry = rSample.y;
      let rz = rSample.z;
      let heldInHand = false;

      if (rSample.ball?.inHand || rSample.framePhase === 'runup') {
        this._clearDeliveryTrail();
        this.bowlerGroup.updateMatrixWorld(true);
        this.bowlerLeftHand.getWorldPosition(this._tmpHandPos);
        const rRunup = rSample.hasBowler ? rSample.bowler.runupProgress : 0;
        if (rRunup > 0.84) {
          const blend = smoothstep01(0.84, 1.0, rRunup);
          rx = THREE.MathUtils.lerp(this._tmpHandPos.x, rx, blend);
          ry = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(this._tmpHandPos.y, ry, blend));
          rz = THREE.MathUtils.lerp(this._tmpHandPos.z, rz, blend);
        } else {
          rx = this._tmpHandPos.x;
          ry = Math.max(BALL_RADIUS_VISUAL, this._tmpHandPos.y);
          rz = this._tmpHandPos.z;
        }
        heldInHand = true;
      } else {
        // Trigger replay pitch-bounce clay dust puff once when ball bounces in replay
        if (rSample.ball?.hasBounced && !this._replayBounceEmitted) {
          this._replayBounceEmitted = true;
          this._spawnTurfDust(rx, rz, 'clay');
        }
        // Trigger subtle edge spark once on caught dismissal contact during replay
        if (
          !this._replayEdgeSparkEmitted &&
          rSample.dismissalType.includes('caught') &&
          (rSample.framePhase === 'ball_in_play' || rSample.framePhase === 'caught')
        ) {
          this._replayEdgeSparkEmitted = true;
          this._spawnWillowSparks(rx, Math.max(0.45, ry), rz, false, false);
        }

        // Anchor ball smoothly into catcher's hands (bowler c&b, wicketkeeper, or outfield/slip catcher) on replay catch
        if (rSample.hasCatcher && rSample.catcher.id) {
          const isBowlerCatch = rSample.catcher.id === 'bowler';
          const isKeeperCatch =
            rSample.catcher.id === 'keeper' ||
            rSample.catcher.id === 'wk' ||
            rSample.catcher.id === 'B0';
          if (isBowlerCatch && this.bowlerRig) {
            this.bowlerGroup.updateMatrixWorld(true);
            this.bowlerRig.leftHand.getWorldPosition(this._tmpHandPos);
            this.bowlerRig.rightHand.getWorldPosition(this._tmpHandPosB);
            this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
            const catchBlend = smoothstep01(0.18, 0.54, rSample.catcher.actionProgress || 0.6);
            rx = THREE.MathUtils.lerp(rx, this._tmpHandPos.x, catchBlend);
            ry = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(ry, this._tmpHandPos.y, catchBlend));
            rz = THREE.MathUtils.lerp(rz, this._tmpHandPos.z, catchBlend);
            heldInHand = catchBlend > 0.5;
          } else if (isKeeperCatch && this.keeperRig) {
            this.keeperGroup.updateMatrixWorld(true);
            this.keeperRig.leftHand.getWorldPosition(this._tmpHandPos);
            this.keeperRig.rightHand.getWorldPosition(this._tmpHandPosB);
            this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
            const catchBlend = smoothstep01(0.22, 0.58, rSample.catcher.actionProgress);
            rx = THREE.MathUtils.lerp(rx, this._tmpHandPos.x, catchBlend);
            ry = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(ry, this._tmpHandPos.y, catchBlend));
            rz = THREE.MathUtils.lerp(rz, this._tmpHandPos.z, catchBlend);
            heldInHand = catchBlend > 0.5;
          } else {
            const catcherNode = this._findFielderNodeById(rSample.catcher.id);
            if (catcherNode) {
              catcherNode.group.updateMatrixWorld(true);
              catcherNode.leftHand.getWorldPosition(this._tmpHandPos);
              catcherNode.rightHand.getWorldPosition(this._tmpHandPosB);
              this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
              const catchBlend = smoothstep01(0.22, 0.58, rSample.catcher.actionProgress);
              rx = THREE.MathUtils.lerp(rx, this._tmpHandPos.x, catchBlend);
              ry = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(ry, this._tmpHandPos.y, catchBlend));
              rz = THREE.MathUtils.lerp(rz, this._tmpHandPos.z, catchBlend);
              heldInHand = catchBlend > 0.5;
            }
          }
        } else if (
          rSample.hasKeeper &&
          this.keeperRig &&
          (rSample.keeper.action === 'gather' ||
            rSample.keeper.action === 'catch' ||
            rSample.keeper.action === 'secure' ||
            rSample.keeper.action === 'dive_left' ||
            rSample.keeper.action === 'dive_right') &&
          rz >= rSample.keeper.z - 1.15 &&
          rSample.dismissalType !== 'bowled'
        ) {
          this.keeperGroup.updateMatrixWorld(true);
          this.keeperRig.leftHand.getWorldPosition(this._tmpHandPos);
          this.keeperRig.rightHand.getWorldPosition(this._tmpHandPosB);
          this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
          const keepBlend = smoothstep01(0.18, 0.56, rSample.keeper.actionProgress || 0.55);
          rx = THREE.MathUtils.lerp(rx, this._tmpHandPos.x, keepBlend);
          ry = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(ry, this._tmpHandPos.y, keepBlend));
          rz = THREE.MathUtils.lerp(rz, this._tmpHandPos.z, keepBlend);
          heldInHand = keepBlend > 0.5;
        }
      }

      this.ballMesh.position.set(rx, ry, rz);
      this.ballMesh.visible = rSample.ball ? rSample.ball.visible !== false : true;
      if (!heldInHand) {
        this.ballMesh.rotation.x += dt * 14;
        this.ballMesh.rotation.y += dt * 3.5;
      }

      // Render crisp delivery comet trail during replay flight
      if (!heldInHand && (rSample.framePhase === 'flight' || rSample.framePhase === 'delivery') && this.ballMesh.visible) {
        const trailHex = this.isDark ? 0xe2e8f0 : 0xdc2626;
        const last = this._flightTrailPoints[0];
        if (!last || Math.hypot(rx - last.x, ry - last.y, rz - last.z) > 0.08) {
          this._flightTrailPoints.unshift({ x: rx, y: ry, z: rz });
          if (this._flightTrailPoints.length > this.deliveryTrailNodes.length) {
            this._flightTrailPoints.pop();
          }
        }
        for (let i = 0; i < this.deliveryTrailNodes.length; i += 1) {
          const pt = this._flightTrailPoints[i + 1];
          const node = this.deliveryTrailNodes[i];
          node.mat.color.setHex(trailHex);
          node.mat.opacity = node.baseOpacity * 0.85;
          if (pt) {
            node.mesh.position.set(pt.x, pt.y, pt.z);
            node.mesh.visible = true;
          } else {
            node.mesh.visible = false;
          }
        }
        if (this.flightTrailRibbon && this._flightRibbonPositions) {
          const ribbonCount = Math.min(12, this._flightTrailPoints.length + 1);
          this._flightRibbonPositions[0] = rx;
          this._flightRibbonPositions[1] = ry;
          this._flightRibbonPositions[2] = rz;
          for (let i = 0; i < ribbonCount - 1; i += 1) {
            const pt = this._flightTrailPoints[i];
            this._flightRibbonPositions[(i + 1) * 3] = pt.x;
            this._flightRibbonPositions[(i + 1) * 3 + 1] = pt.y;
            this._flightRibbonPositions[(i + 1) * 3 + 2] = pt.z;
          }
          this.flightTrailRibbonMat.color.setHex(trailHex);
          this.flightTrailRibbonMat.opacity = 0.28;
          this.flightTrailRibbon.geometry.attributes.position.needsUpdate = true;
          this.flightTrailRibbon.geometry.setDrawRange(0, ribbonCount);
          this.flightTrailRibbon.visible = ribbonCount >= 2;
        }
      } else if (this._flightTrailPoints.length > 0 && heldInHand) {
        this._clearDeliveryTrail();
      }

      const hFactor = Math.max(0.25, 1 / (1 + ry * 0.28));
      this.ballShadowMesh.visible = this.ballMesh.visible;
      this.ballShadowMesh.position.set(rx, 0.024, rz);
      this.ballShadowMesh.scale.setScalar(0.65 + hFactor * 0.55);
      this.ballShadowMat.opacity = (this.isDark ? 0.42 : 0.34) * hFactor;
      return;
    }

    if (!state || phase === 'ready' || phase === 'runup' || phase === 'bowling_aim' || phase === 'bowling_meter') {
      this._clearDeliveryTrail();
      // Hold ball directly inside bowler's bowling hand (+X arm) during ready/runup, blending cleanly into releasePos!
      this.bowlerGroup.updateMatrixWorld(true);
      this.bowlerLeftHand.getWorldPosition(this._tmpHandPos);
      const runup = Math.max(0, Math.min(1, Number(state?.bowler?.runupProgress ?? state?.runupProgress) || 0));
      const rel = state?.delivery?.releasePos;
      if (phase === 'runup' && runup > 0.84 && rel) {
        const blend = smoothstep01(0.84, 1.0, runup);
        this._tmpHandPos.set(
          THREE.MathUtils.lerp(this._tmpHandPos.x, Number(rel.x) || this._tmpHandPos.x, blend),
          THREE.MathUtils.lerp(this._tmpHandPos.y, Number(rel.y) || this._tmpHandPos.y, blend),
          THREE.MathUtils.lerp(this._tmpHandPos.z, Number(rel.z) || this._tmpHandPos.z, blend)
        );
      }
      this.ballMesh.position.set(
        this._tmpHandPos.x,
        Math.max(BALL_RADIUS_VISUAL, this._tmpHandPos.y),
        this._tmpHandPos.z
      );
      this.ballMesh.visible = true;
      this.ballShadowMesh.visible = true;
      this.ballShadowMesh.position.set(this.ballMesh.position.x, 0.024, this.ballMesh.position.z);
      this.ballShadowMesh.scale.setScalar(0.55);
      this.ballShadowMat.opacity = 0.2;
      return;
    }

    const ball = state.ball;
    if (!ball) return;

    let x = Number(ball.x) || 0;
    let y = Math.max(BALL_RADIUS_VISUAL, Number(ball.y) || BALL_RADIUS_VISUAL);
    let z = Number(ball.z) || 0;

    // Anchor ball physically into active fielder's hands, return-throw arc, OR wicketkeeper's webbed gloves!
    const fielding = state.fielding || null;
    const fPhase = fielding?.phase || 'none';
    const retThrow = fielding?.returnThrow || null;
    const isReturnToKeeper =
      fPhase === 'return_to_keeper' || retThrow?.phase === 'return_to_keeper';
    const isKeeperReceived =
      fPhase === 'keeper_received' || retThrow?.phase === 'keeper_received';
    const activeFielderNode =
      !isReturnToKeeper &&
      !isKeeperReceived &&
      (phase === 'ball_in_play' ||
        (phase === 'caught' && fPhase === 'catching') ||
        fPhase === 'pickup' ||
        fPhase === 'throw_windup')
        ? this._findFielderNodeById(fielding?.activeFielderId)
        : null;
    let heldByFielder = false;

    const isBowlerHoldingBall = Boolean(
      !isReturnToKeeper &&
        !isKeeperReceived &&
        this.bowlerRig &&
        (fielding?.activeFielderId === 'bowler' ||
          Boolean(state.bowler?.ballInHand) ||
          Boolean(state.bowler?.hasBall)) &&
        (phase === 'ball_in_play' ||
          phase === 'caught' ||
          fPhase === 'catching' ||
          fPhase === 'pickup' ||
          fPhase === 'throw_windup')
    );

    if (isKeeperReceived && this.keeperRig) {
      this.keeperGroup.updateMatrixWorld(true);
      this.keeperRig.leftHand.getWorldPosition(this._tmpHandPos);
      this.keeperRig.rightHand.getWorldPosition(this._tmpHandPosB);
      this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
      x = this._tmpHandPos.x;
      y = Math.max(BALL_RADIUS_VISUAL, this._tmpHandPos.y);
      z = this._tmpHandPos.z;
      heldByFielder = true;
    } else if (isBowlerHoldingBall) {
      this.bowlerGroup.updateMatrixWorld(true);
      const bAct = state.bowler?.fieldingAction || state.bowler?.motionPhase || '';
      const bProg = Number(state.bowler?.actionProgress ?? state.bowler?.fieldingProgress) || 0.6;
      if (bAct === 'throw_return' || bAct === 'field_throw' || fPhase === 'throw_windup') {
        this.bowlerRig.leftHand.getWorldPosition(this._tmpHandPos);
        x = this._tmpHandPos.x;
        y = Math.max(BALL_RADIUS_VISUAL, this._tmpHandPos.y);
        z = this._tmpHandPos.z;
        heldByFielder = true;
      } else {
        this.bowlerRig.leftHand.getWorldPosition(this._tmpHandPos);
        this.bowlerRig.rightHand.getWorldPosition(this._tmpHandPosB);
        this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
        const catchBlend = smoothstep01(0.16, 0.5, bProg);
        x = THREE.MathUtils.lerp(x, this._tmpHandPos.x, catchBlend);
        y = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(y, this._tmpHandPos.y, catchBlend));
        z = THREE.MathUtils.lerp(z, this._tmpHandPos.z, catchBlend);
        heldByFielder = catchBlend > 0.45;
      }
    } else if (isReturnToKeeper) {
      const rtProg = Math.max(0, Math.min(1, Number(retThrow?.progress) || 0));
      if (
        retThrow?.from &&
        retThrow?.to &&
        !Number.isFinite(Number(ball.vx)) &&
        Math.hypot(x - (Number(retThrow.from.x) || 0), z - (Number(retThrow.from.z) || 0)) < 0.05 &&
        rtProg > 0.05
      ) {
        const fx0 = Number(retThrow.from.x) || 0;
        const fy0 = Number(retThrow.from.y) || 1.45;
        const fz0 = Number(retThrow.from.z) || 0;
        const tx1 = Number(retThrow.to.x) || 0;
        const ty1 = Number(retThrow.to.y) || 1.05;
        const tz1 = Number(retThrow.to.z) || 17.6;
        const arcHeight = Math.min(4.2, Math.hypot(tx1 - fx0, tz1 - fz0) * 0.085);
        x = THREE.MathUtils.lerp(fx0, tx1, rtProg);
        y = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(fy0, ty1, rtProg) + Math.sin(rtProg * Math.PI) * arcHeight);
        z = THREE.MathUtils.lerp(fz0, tz1, rtProg);
      }
      if (this.keeperRig && rtProg > 0.8) {
        this.keeperGroup.updateMatrixWorld(true);
        this.keeperRig.leftHand.getWorldPosition(this._tmpHandPos);
        this.keeperRig.rightHand.getWorldPosition(this._tmpHandPosB);
        this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
        const gloveBlend = smoothstep01(0.8, 1.0, rtProg);
        x = THREE.MathUtils.lerp(x, this._tmpHandPos.x, gloveBlend);
        y = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(y, this._tmpHandPos.y, gloveBlend));
        z = THREE.MathUtils.lerp(z, this._tmpHandPos.z, gloveBlend);
        heldByFielder = gloveBlend > 0.9;
      }
    } else if (activeFielderNode) {
      const activeFState = Array.isArray(state.fielders)
        ? state.fielders.find((f) => f?.id === fielding.activeFielderId)
        : null;
      const fProg = Number(activeFState?.actionProgress) || 0;
      if (fPhase === 'catching' || activeFState?.action === 'dive_catch' || activeFState?.action === 'slip_catch') {
        activeFielderNode.group.updateMatrixWorld(true);
        activeFielderNode.leftHand.getWorldPosition(this._tmpHandPos);
        activeFielderNode.rightHand.getWorldPosition(this._tmpHandPosB);
        this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
        const catchBlend = smoothstep01(0.18, 0.52, fProg || 0.6);
        x = THREE.MathUtils.lerp(x, this._tmpHandPos.x, catchBlend);
        y = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(y, this._tmpHandPos.y, catchBlend));
        z = THREE.MathUtils.lerp(z, this._tmpHandPos.z, catchBlend);
        heldByFielder = catchBlend > 0.5;
      } else if ((fPhase === 'pickup' && fProg >= 0.52) || fPhase === 'throw_windup') {
        activeFielderNode.group.updateMatrixWorld(true);
        activeFielderNode.rightHand.getWorldPosition(this._tmpHandPos);
        x = this._tmpHandPos.x;
        y = Math.max(BALL_RADIUS_VISUAL, this._tmpHandPos.y);
        z = this._tmpHandPos.z;
        heldByFielder = true;
      }
    } else if (
      this.keeperRig &&
      state.keeper &&
      (state.keeper.action === 'gather' ||
        state.keeper.action === 'catch' ||
        state.keeper.action === 'secure' ||
        state.keeper.action === 'dive_left' ||
        state.keeper.action === 'dive_right') &&
      z >= (Number(state.keeper.z) || 17.6) - 1.15 &&
      phase !== 'bowled'
    ) {
      this.keeperGroup.updateMatrixWorld(true);
      this.keeperRig.leftHand.getWorldPosition(this._tmpHandPos);
      this.keeperRig.rightHand.getWorldPosition(this._tmpHandPosB);
      this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
      const keepBlend = smoothstep01(0.15, 0.55, Number(state.keeper.actionProgress) || 0.55);
      x = THREE.MathUtils.lerp(x, this._tmpHandPos.x, keepBlend);
      y = Math.max(BALL_RADIUS_VISUAL, THREE.MathUtils.lerp(y, this._tmpHandPos.y, keepBlend));
      z = THREE.MathUtils.lerp(z, this._tmpHandPos.z, keepBlend);
      heldByFielder = keepBlend > 0.5;
    }

    this.ballMesh.position.set(x, y, z);
    this.ballMesh.visible = ball.visible !== false;

    // Record zero-allocation highlight replay ring buffer during flight & ball_in_play
    if ((phase === 'flight' || phase === 'ball_in_play') && this._highlightBuffer) {
      const slot = this._highlightBuffer[this._highlightHead];
      slot.x = x;
      slot.y = y;
      slot.z = z;
      this._highlightHead = (this._highlightHead + 1) % this._highlightBuffer.length;
      if (this._highlightCount < this._highlightBuffer.length) {
        this._highlightCount += 1;
      }
    }

    // Incoming delivery comet trail + luminous seam-tracking ribbon (flight) OR crisp white/silver return-throw trail (throw_flight / return_to_keeper)
    const isThrowFlight =
      !heldByFielder &&
      ((phase === 'ball_in_play' && fPhase === 'throw_flight') || isReturnToKeeper);
    const showCometTrail = (phase === 'flight' || isThrowFlight) && this.ballMesh.visible;
    if (showCometTrail) {
      const trailHex = isThrowFlight ? 0xe2e8f0 : this.isDark ? 0xe2e8f0 : 0xdc2626;
      const last = this._flightTrailPoints[0];
      if (!last || Math.hypot(x - last.x, y - last.y, z - last.z) > 0.08) {
        this._flightTrailPoints.unshift({ x, y, z });
        if (this._flightTrailPoints.length > this.deliveryTrailNodes.length) {
          this._flightTrailPoints.pop();
        }
      }
      const paceKmh = Number(state?.delivery?.speedKmh) || 120;
      const paceStreakFactor = Math.max(0.28, Math.min(1.0, (paceKmh - 70) / 80));
      for (let i = 0; i < this.deliveryTrailNodes.length; i += 1) {
        const pt = this._flightTrailPoints[i + 1];
        const node = this.deliveryTrailNodes[i];
        node.mat.color.setHex(trailHex);
        node.mat.opacity = node.baseOpacity * (isThrowFlight ? 0.9 : paceStreakFactor);
        if (pt) {
          node.mesh.position.set(pt.x, pt.y, pt.z);
          node.mesh.visible = true;
        } else {
          node.mesh.visible = false;
        }
      }
      if (this.flightTrailRibbon && this._flightRibbonPositions) {
        const ribbonCount = Math.min(12, this._flightTrailPoints.length + 1);
        this._flightRibbonPositions[0] = x;
        this._flightRibbonPositions[1] = y;
        this._flightRibbonPositions[2] = z;
        for (let i = 0; i < ribbonCount - 1; i += 1) {
          const pt = this._flightTrailPoints[i];
          this._flightRibbonPositions[(i + 1) * 3] = pt.x;
          this._flightRibbonPositions[(i + 1) * 3 + 1] = pt.y;
          this._flightRibbonPositions[(i + 1) * 3 + 2] = pt.z;
        }
        this.flightTrailRibbonMat.color.setHex(trailHex);
        this.flightTrailRibbonMat.opacity = isThrowFlight ? 0.34 : 0.08 + paceStreakFactor * 0.28;
        this.flightTrailRibbon.geometry.attributes.position.needsUpdate = true;
        this.flightTrailRibbon.geometry.setDrawRange(0, ribbonCount);
        this.flightTrailRibbon.visible = ribbonCount >= 2;
      }
      if (this.ballHaloSprite) {
        const baseScale = this.isDark ? 0.2 : 0.16;
        const approachBoost = phase === 'flight' ? baseScale + (Number(state?.delivery?.flightProgress) || 0) * 0.04 : baseScale;
        this.ballHaloSprite.scale.set(approachBoost, approachBoost, 1);
      }
    } else if (this._flightTrailPoints.length > 0) {
      this._clearDeliveryTrail();
    }

    // Continuous 3D seam-axis spin rotation (paused cleanly while gripped in fielder's hand)
    if (!heldByFielder) {
      if (ball.rotation) {
        this.ballMesh.rotation.set(
          Number(ball.rotation.x) || 0,
          Number(ball.rotation.y) || 0,
          Number(ball.rotation.z) || 0
        );
      } else {
        const spinRate = isThrowFlight ? 26 : Number(ball.spinRpm || 1200) * 0.015;
        this.ballMesh.rotation.x += dt * (18 + spinRate);
        this.ballMesh.rotation.y += dt * ((state.delivery?.spinDir || 0) * 9 + 2.2);
        this.ballMesh.rotation.z += dt * ((state.delivery?.swingDir || 0) * 4);
      }
    }

    // Ground shadow scales down and softens as ball climbs into the air
    const heightFactor = Math.max(0.25, 1 / (1 + y * 0.28));
    this.ballShadowMesh.visible = this.ballMesh.visible;
    this.ballShadowMesh.position.set(x, 0.024, z);
    this.ballShadowMesh.scale.setScalar(0.65 + heightFactor * 0.55);
    this.ballShadowMat.opacity = (this.isDark ? 0.42 : 0.34) * heightFactor;
  }

  _updateHeroBat(state, phase, dt) {
    const handSign = this._batterHandednessSign || 1;
    this.batterGroup.scale.x = handSign;
    const aimDeg = Math.max(-75, Math.min(75, Number(state?.bat?.aimDirectionDeg ?? state?.aimDirectionDeg) || 0));
    const isLoft = Boolean(state?.bat?.loft ?? state?.shotLoft);
    const headTrackTarget = state?.bat?.headTrackTarget || null;

    // 1. Full-Delivery Wicket Replay: reconstruct dismissed batsman's stance, stride, swing/block/leave & dismissal reaction!
    if (this._wicketReplayState?.isDeliveryReplay && this._wicketReplayState.frame?.hasBatter) {
      this._wasBatterWalkInActive = false;
      this._wasBatterWalkOffActive = false;
      const rSample = this._wicketReplayState.frame;
      const rb = rSample.batter;
      this._tmpReplayHeadTarget.x = this.ballMesh.position.x;
      this._tmpReplayHeadTarget.y = this.ballMesh.position.y;
      this._tmpReplayHeadTarget.z = this.ballMesh.position.z;

      let pose;
      let pelvisY;
      if (rb.isSwinging || rb.swingProgress > 0.02) {
        pose = computeBatterSwingPose(rb.swingProgress, {
          directionDeg: rb.swingDirectionDeg,
          loft: rb.swingLoft,
          shotStyle: rb.shotStyle || 'drive',
          exactShotId: rb.exactShotId,
          pitchLength: state?.delivery?.pitchSpot?.length || 'good',
          isFrontFoot: rb.isFrontFoot,
          creaseOffsetX: rb.creaseOffsetX * handSign,
        });
        pelvisY = 0.885 + pose.pelvisDipY;
      } else {
        const rPoseName = rb.isLeaving ? 'leave' : rb.reflexPose || 'guard';
        pose = computeBatterReflexPose(rPoseName, {
          triggerProgress: rb.backliftFactor,
          backliftFactor: rb.backliftFactor,
          weightTransfer: rb.weightTransfer,
          footworkStrideM: rb.footworkStrideM,
          aimDirectionDeg: rb.swingDirectionDeg,
          loft: rb.swingLoft,
          elapsedTime: this.elapsedTime,
          creaseOffsetX: rb.creaseOffsetX * handSign,
        });
        pelvisY = pose.pelvisY;
      }

      const rAlpha = Math.min(1, dt * 22);
      const groupX = pose.groupPos[0] * handSign;
      this.batterGroup.position.x += (groupX - this.batterGroup.position.x) * rAlpha;
      this.batterGroup.position.y += ((pose.groupPos[1] || 0) - this.batterGroup.position.y) * rAlpha;
      this.batterGroup.position.z += (pose.groupPos[2] - this.batterGroup.position.z) * rAlpha;
      this.batterPelvisGroup.position.y += (pelvisY - this.batterPelvisGroup.position.y) * rAlpha;
      this.batterPelvisGroup.rotation.x += (pose.pelvisRot[0] - this.batterPelvisGroup.rotation.x) * rAlpha;
      this.batterPelvisGroup.rotation.y += (pose.pelvisRot[1] - this.batterPelvisGroup.rotation.y) * rAlpha;
      this.batterPelvisGroup.rotation.z += (pose.pelvisRot[2] - this.batterPelvisGroup.rotation.z) * rAlpha;
      this.batterSpinePivot.rotation.x += (pose.torsoRot[0] * 0.35 - this.batterSpinePivot.rotation.x) * rAlpha;
      this.batterSpinePivot.rotation.y += (pose.torsoRot[1] * 0.35 - this.batterSpinePivot.rotation.y) * rAlpha;
      this.batterSpinePivot.rotation.z += (pose.torsoRot[2] * 0.35 - this.batterSpinePivot.rotation.z) * rAlpha;
      this.batterTorsoPivot.rotation.x += (pose.torsoRot[0] * 0.65 - this.batterTorsoPivot.rotation.x) * rAlpha;
      this.batterTorsoPivot.rotation.y += (pose.torsoRot[1] * 0.65 - this.batterTorsoPivot.rotation.y) * rAlpha;
      this.batterTorsoPivot.rotation.z += (pose.torsoRot[2] * 0.65 - this.batterTorsoPivot.rotation.z) * rAlpha;

      this._tmpHeadOrigin.x = groupX + 0.16 * handSign;
      this._tmpHeadOrigin.y = pelvisY + 0.68;
      this._tmpHeadOrigin.z = pose.groupPos[2];
      const trackedHead = computeBatterHeadLookRotation(
        this._tmpHeadOrigin,
        this._tmpReplayHeadTarget,
        (pose.pelvisRot[1] + pose.torsoRot[1]) * handSign,
        pose.torsoRot[0],
        (pose.pelvisRot[2] + pose.torsoRot[2]) * handSign
      );
      this.batterHead.rotation.set(
        THREE.MathUtils.lerp(pose.headRot[0], trackedHead[0], 0.68),
        THREE.MathUtils.lerp(pose.headRot[1], trackedHead[1] * handSign, 0.72),
        trackedHead[2] * handSign
      );

      this.batRoot.position.x += (pose.batPos[0] * handSign - this.batRoot.position.x) * rAlpha;
      this.batRoot.position.y += (pose.batPos[1] - this.batRoot.position.y) * rAlpha;
      this.batRoot.position.z += (pose.batPos[2] - this.batRoot.position.z) * rAlpha;
      this.batPivot.rotation.x += (-pose.batRot[0] - this.batPivot.rotation.x) * rAlpha;
      this.batPivot.rotation.y += (pose.batRot[1] * handSign - this.batPivot.rotation.y) * rAlpha;
      this.batPivot.rotation.z += (pose.batRot[2] * handSign - this.batPivot.rotation.z) * rAlpha;

      this.batterFrontHip.rotation.set(...pose.frontHipRot);
      this.batterFrontKnee.rotation.set(...pose.frontKneeRot);
      this.batterFrontFoot.rotation.set(...pose.frontFootRot);
      this.batterBackHip.rotation.set(...pose.backHipRot);
      this.batterBackKnee.rotation.set(...pose.backKneeRot);
      this.batterBackFoot.rotation.set(...pose.backFootRot);

      this._syncBatterArmsAndShadows();
      if (this.strokeArcMesh && this.strokeArcMat) {
        this.strokeArcMesh.visible = false;
        this.strokeArcMat.opacity = 0;
      }
      return;
    }

    // 2. Incoming New Batsman Walk-In & Crease Guard Pause (after LIVE wipe completes)
    const walkIn = state?.batterWalkIn || null;
    const isWalkInActive =
      Boolean(walkIn?.active) || state?.wicketSequence?.stage === 'batter_walk_in';
    if (isWalkInActive) {
      const enteringWalkIn = !this._wasBatterWalkInActive;
      this._wasBatterWalkInActive = true;
      this.swingAnim.active = false;
      if (this.strokeArcMesh) this.strokeArcMesh.visible = false;

      const walkProg = Number.isFinite(Number(walkIn?.walkInProgress ?? walkIn?.progress))
        ? Number(walkIn.walkInProgress ?? walkIn.progress)
        : Number.isFinite(Number(state?.wicketSequence?.walkInProgress))
          ? Number(state.wicketSequence.walkInProgress)
          : 0;
      const canCreaseX = (Number(state?.bat?.creaseOffsetX) || 0) * handSign;
      const canStartX = Number.isFinite(Number(walkIn?.startX)) ? Number(walkIn.startX) * handSign : null;
      const canStartZ = Number.isFinite(Number(walkIn?.startZ)) ? Number(walkIn.startZ) : null;
      const canCurX = Number.isFinite(Number(walkIn?.x)) ? Number(walkIn.x) * handSign : null;
      const canCurZ = Number.isFinite(Number(walkIn?.z)) ? Number(walkIn.z) : null;

      const pose = computeBatsmanWalkInPose(walkProg, {
        elapsedTime: this.elapsedTime,
        creaseOffsetX: canCreaseX,
        baseBatterX: BASE_BATTER_X,
        poppingCreaseZ: POPPING_CREASE_Z,
        startX: canStartX,
        startZ: canStartZ,
        currentX: canCurX,
        currentZ: canCurZ,
        stridePhase: walkIn?.stridePhase,
      });

      const wAlpha = enteringWalkIn || walkProg <= 0.04 ? 1 : Math.min(1, dt * 18);
      const targetGroupX = pose.groupPos[0] * handSign;
      if (wAlpha >= 0.999) {
        this.batterGroup.position.set(targetGroupX, 0, pose.groupPos[2]);
        this.batterPelvisGroup.position.y = pose.pelvisY;
        this.batterPelvisGroup.rotation.set(...pose.pelvisRot);
        this.batterSpinePivot.rotation.set(pose.torsoRot[0] * 0.35, pose.torsoRot[1] * 0.35, pose.torsoRot[2] * 0.35);
        this.batterTorsoPivot.rotation.set(pose.torsoRot[0] * 0.65, pose.torsoRot[1] * 0.65, pose.torsoRot[2] * 0.65);
        this.batterHead.rotation.set(...pose.headRot);
        this.batRoot.position.set(pose.batPos[0] * handSign, pose.batPos[1], pose.batPos[2]);
        this.batPivot.rotation.set(-pose.batRot[0], pose.batRot[1] * handSign, pose.batRot[2] * handSign);
        this.batterFrontHip.rotation.set(...pose.frontHipRot);
        this.batterFrontKnee.rotation.set(...pose.frontKneeRot);
        this.batterFrontFoot.rotation.set(...pose.frontFootRot);
        this.batterBackHip.rotation.set(...pose.backHipRot);
        this.batterBackKnee.rotation.set(...pose.backKneeRot);
        this.batterBackFoot.rotation.set(...pose.backFootRot);
      } else {
        this.batterGroup.position.x += (targetGroupX - this.batterGroup.position.x) * wAlpha;
        this.batterGroup.position.y += (0 - this.batterGroup.position.y) * wAlpha;
        this.batterGroup.position.z += (pose.groupPos[2] - this.batterGroup.position.z) * wAlpha;
        this.batterPelvisGroup.position.y += (pose.pelvisY - this.batterPelvisGroup.position.y) * wAlpha;
        this.batterPelvisGroup.rotation.x += (pose.pelvisRot[0] - this.batterPelvisGroup.rotation.x) * wAlpha;
        this.batterPelvisGroup.rotation.y = shortestAngleLerp(this.batterPelvisGroup.rotation.y, pose.pelvisRot[1], wAlpha);
        this.batterPelvisGroup.rotation.z += (pose.pelvisRot[2] - this.batterPelvisGroup.rotation.z) * wAlpha;
        this.batterSpinePivot.rotation.x += (pose.torsoRot[0] * 0.35 - this.batterSpinePivot.rotation.x) * wAlpha;
        this.batterSpinePivot.rotation.y += (pose.torsoRot[1] * 0.35 - this.batterSpinePivot.rotation.y) * wAlpha;
        this.batterSpinePivot.rotation.z += (pose.torsoRot[2] * 0.35 - this.batterSpinePivot.rotation.z) * wAlpha;
        this.batterTorsoPivot.rotation.x += (pose.torsoRot[0] * 0.65 - this.batterTorsoPivot.rotation.x) * wAlpha;
        this.batterTorsoPivot.rotation.y += (pose.torsoRot[1] * 0.65 - this.batterTorsoPivot.rotation.y) * wAlpha;
        this.batterTorsoPivot.rotation.z += (pose.torsoRot[2] * 0.65 - this.batterTorsoPivot.rotation.z) * wAlpha;
        this.batterHead.rotation.x += (pose.headRot[0] - this.batterHead.rotation.x) * wAlpha;
        this.batterHead.rotation.y += (pose.headRot[1] - this.batterHead.rotation.y) * wAlpha;
        this.batterHead.rotation.z += (pose.headRot[2] - this.batterHead.rotation.z) * wAlpha;
        this.batRoot.position.x += (pose.batPos[0] * handSign - this.batRoot.position.x) * wAlpha;
        this.batRoot.position.y += (pose.batPos[1] - this.batRoot.position.y) * wAlpha;
        this.batRoot.position.z += (pose.batPos[2] - this.batRoot.position.z) * wAlpha;
        this.batPivot.rotation.x += (-pose.batRot[0] - this.batPivot.rotation.x) * wAlpha;
        this.batPivot.rotation.y += (pose.batRot[1] * handSign - this.batPivot.rotation.y) * wAlpha;
        this.batPivot.rotation.z += (pose.batRot[2] * handSign - this.batPivot.rotation.z) * wAlpha;
        this.batterFrontHip.rotation.x += (pose.frontHipRot[0] - this.batterFrontHip.rotation.x) * wAlpha;
        this.batterFrontHip.rotation.y += (pose.frontHipRot[1] - this.batterFrontHip.rotation.y) * wAlpha;
        this.batterFrontHip.rotation.z += (pose.frontHipRot[2] - this.batterFrontHip.rotation.z) * wAlpha;
        this.batterFrontKnee.rotation.z += (pose.frontKneeRot[2] - this.batterFrontKnee.rotation.z) * wAlpha;
        this.batterFrontFoot.rotation.x += (pose.frontFootRot[0] - this.batterFrontFoot.rotation.x) * wAlpha;
        this.batterFrontFoot.rotation.z += (pose.frontFootRot[2] - this.batterFrontFoot.rotation.z) * wAlpha;
        this.batterBackHip.rotation.x += (pose.backHipRot[0] - this.batterBackHip.rotation.x) * wAlpha;
        this.batterBackHip.rotation.y += (pose.backHipRot[1] - this.batterBackHip.rotation.y) * wAlpha;
        this.batterBackHip.rotation.z += (pose.backHipRot[2] - this.batterBackHip.rotation.z) * wAlpha;
        this.batterBackKnee.rotation.z += (pose.backKneeRot[2] - this.batterBackKnee.rotation.z) * wAlpha;
        this.batterBackFoot.rotation.x += (pose.backFootRot[0] - this.batterBackFoot.rotation.x) * wAlpha;
        this.batterBackFoot.rotation.z += (pose.backFootRot[2] - this.batterBackFoot.rotation.z) * wAlpha;
      }

      this._syncBatterArmsAndShadows(true);
      return;
    }
    this._wasBatterWalkInActive = false;

    // 2b. Dismissed Batsman Walk-Off Toward Pavilion (during live_celebration while team huddles!)
    const walkOff =
      state?.dismissedBatterWalkOff ||
      state?.wicketSequence?.dismissedBatterWalkOff ||
      state?.wicketReplay?.dismissedBatterWalkOff ||
      null;
    const isWalkOffActive =
      !this._wicketReplayState?.isDeliveryReplay &&
      (Boolean(walkOff?.active) ||
        (this._isLiveWicketCelebration(state, phase) &&
          state?.wicketSequence?.stage === 'live_celebration' &&
          state?.wicketSequence?.showDismissedBatter !== false));
    if (isWalkOffActive) {
      this._wasBatterWalkOffActive = true;
      this.swingAnim.active = false;
      if (this.strokeArcMesh) this.strokeArcMesh.visible = false;

      const walkOffProg = Number.isFinite(Number(walkOff?.progress ?? walkOff?.walkOffProgress))
        ? Number(walkOff.progress ?? walkOff.walkOffProgress)
        : Number.isFinite(Number(state?.teamCelebration?.progress))
          ? Number(state.teamCelebration.progress)
          : Math.min(1, this._bowlerCelebElapsed / 3.8);
      const canCreaseX = (Number(state?.bat?.creaseOffsetX) || 0) * handSign;
      const canStartX = Number.isFinite(Number(walkOff?.startX)) ? Number(walkOff.startX) * handSign : null;
      const canStartZ = Number.isFinite(Number(walkOff?.startZ)) ? Number(walkOff.startZ) : null;
      const canTargetX = Number.isFinite(Number(walkOff?.targetX)) ? Number(walkOff.targetX) * handSign : null;
      const canTargetZ = Number.isFinite(Number(walkOff?.targetZ)) ? Number(walkOff.targetZ) : null;
      const canCurX = Number.isFinite(Number(walkOff?.x)) ? Number(walkOff.x) * handSign : null;
      const canCurZ = Number.isFinite(Number(walkOff?.z)) ? Number(walkOff.z) : null;
      const canFacing = Number.isFinite(Number(walkOff?.facingRad))
        ? Number(walkOff.facingRad) * handSign
        : null;

      const pose = computeBatsmanWalkOffPose(walkOffProg, {
        elapsedTime: this.elapsedTime,
        creaseOffsetX: canCreaseX,
        baseBatterX: BASE_BATTER_X,
        poppingCreaseZ: POPPING_CREASE_Z,
        startX: canStartX,
        startZ: canStartZ,
        targetX: canTargetX,
        targetZ: canTargetZ,
        currentX: canCurX,
        currentZ: canCurZ,
        facingRad: canFacing,
        stridePhase: walkOff?.stridePhase,
      });

      const oAlpha = Math.min(1, dt * 14);
      const targetGroupX = pose.groupPos[0] * handSign;
      this.batterGroup.position.x += (targetGroupX - this.batterGroup.position.x) * oAlpha;
      this.batterGroup.position.y += ((pose.groupPos[1] || 0) - this.batterGroup.position.y) * oAlpha;
      this.batterGroup.position.z += (pose.groupPos[2] - this.batterGroup.position.z) * oAlpha;
      this.batterPelvisGroup.position.y += (pose.pelvisY - this.batterPelvisGroup.position.y) * oAlpha;
      this.batterPelvisGroup.rotation.x += (pose.pelvisRot[0] - this.batterPelvisGroup.rotation.x) * oAlpha;
      this.batterPelvisGroup.rotation.y = shortestAngleLerp(
        this.batterPelvisGroup.rotation.y,
        pose.pelvisRot[1],
        oAlpha
      );
      this.batterPelvisGroup.rotation.z += (pose.pelvisRot[2] - this.batterPelvisGroup.rotation.z) * oAlpha;
      this.batterSpinePivot.rotation.x += (pose.torsoRot[0] * 0.35 - this.batterSpinePivot.rotation.x) * oAlpha;
      this.batterSpinePivot.rotation.y += (pose.torsoRot[1] * 0.35 - this.batterSpinePivot.rotation.y) * oAlpha;
      this.batterSpinePivot.rotation.z += (pose.torsoRot[2] * 0.35 - this.batterSpinePivot.rotation.z) * oAlpha;
      this.batterTorsoPivot.rotation.x += (pose.torsoRot[0] * 0.65 - this.batterTorsoPivot.rotation.x) * oAlpha;
      this.batterTorsoPivot.rotation.y += (pose.torsoRot[1] * 0.65 - this.batterTorsoPivot.rotation.y) * oAlpha;
      this.batterTorsoPivot.rotation.z += (pose.torsoRot[2] * 0.65 - this.batterTorsoPivot.rotation.z) * oAlpha;
      this.batterHead.rotation.x += (pose.headRot[0] - this.batterHead.rotation.x) * oAlpha;
      this.batterHead.rotation.y += (pose.headRot[1] - this.batterHead.rotation.y) * oAlpha;
      this.batterHead.rotation.z += (pose.headRot[2] - this.batterHead.rotation.z) * oAlpha;
      this.batRoot.position.x += (pose.batPos[0] * handSign - this.batRoot.position.x) * oAlpha;
      this.batRoot.position.y += (pose.batPos[1] - this.batRoot.position.y) * oAlpha;
      this.batRoot.position.z += (pose.batPos[2] - this.batRoot.position.z) * oAlpha;
      this.batPivot.rotation.x += (-pose.batRot[0] - this.batPivot.rotation.x) * oAlpha;
      this.batPivot.rotation.y += (pose.batRot[1] * handSign - this.batPivot.rotation.y) * oAlpha;
      this.batPivot.rotation.z += (pose.batRot[2] * handSign - this.batPivot.rotation.z) * oAlpha;
      this.batterFrontHip.rotation.x += (pose.frontHipRot[0] - this.batterFrontHip.rotation.x) * oAlpha;
      this.batterFrontHip.rotation.y += (pose.frontHipRot[1] - this.batterFrontHip.rotation.y) * oAlpha;
      this.batterFrontHip.rotation.z += (pose.frontHipRot[2] - this.batterFrontHip.rotation.z) * oAlpha;
      this.batterFrontKnee.rotation.z += (pose.frontKneeRot[2] - this.batterFrontKnee.rotation.z) * oAlpha;
      this.batterFrontFoot.rotation.x += (pose.frontFootRot[0] - this.batterFrontFoot.rotation.x) * oAlpha;
      this.batterFrontFoot.rotation.z += (pose.frontFootRot[2] - this.batterFrontFoot.rotation.z) * oAlpha;
      this.batterBackHip.rotation.x += (pose.backHipRot[0] - this.batterBackHip.rotation.x) * oAlpha;
      this.batterBackHip.rotation.y += (pose.backHipRot[1] - this.batterBackHip.rotation.y) * oAlpha;
      this.batterBackHip.rotation.z += (pose.backHipRot[2] - this.batterBackHip.rotation.z) * oAlpha;
      this.batterBackKnee.rotation.z += (pose.backKneeRot[2] - this.batterBackKnee.rotation.z) * oAlpha;
      this.batterBackFoot.rotation.x += (pose.backFootRot[0] - this.batterBackFoot.rotation.x) * oAlpha;
      this.batterBackFoot.rotation.z += (pose.backFootRot[2] - this.batterBackFoot.rotation.z) * oAlpha;

      this._syncBatterArmsAndShadows(true);
      return;
    }
    this._wasBatterWalkOffActive = false;

    const engineSwinging = Boolean(state?.bat?.isSwinging);
    if (engineSwinging || this.swingAnim.active) {
      let p;
      let swingDir = this.swingAnim.directionDeg;
      let swingLoft = this.swingAnim.loft;

      if (this.swingAnim.contactSnapped) {
        // Hold crisp 55ms impact freeze-frame at 0.36 contact zone, then flow smoothly through follow-through (never snap backwards!)
        if (this.swingAnim.hitstopTimer > 0) {
          this.swingAnim.hitstopTimer = Math.max(0, this.swingAnim.hitstopTimer - dt);
          p = this.swingAnim.visualProgress;
        } else {
          this.swingAnim.timer += dt;
          p = Math.min(1, this.swingAnim.timer / this.swingAnim.duration);
          this.swingAnim.visualProgress = p;
        }
      } else if (engineSwinging && Number.isFinite(Number(state.bat.swingProgress))) {
        p = Math.max(0, Math.min(1, Number(state.bat.swingProgress)));
        swingDir = Number(state.bat.swingDirectionDeg ?? aimDeg);
        swingLoft = Boolean(state.bat.swingLoft ?? isLoft);
        this.swingAnim.timer = p * this.swingAnim.duration;
        this.swingAnim.directionDeg = swingDir;
        this.swingAnim.loft = swingLoft;
        this.swingAnim.visualProgress = p;
      } else {
        this.swingAnim.timer += dt;
        p = Math.min(1, this.swingAnim.timer / this.swingAnim.duration);
        this.swingAnim.visualProgress = p;
      }

      const rawCreaseX = Number(state?.bat?.creaseOffsetX ?? this.swingAnim.creaseOffsetX) || 0;
      const rawContact = state?.bat?.contactPoint || this.swingAnim.contactPoint;
      let canonicalContact = rawContact;
      if (rawContact && Number.isFinite(Number(rawContact.x))) {
        this._tmpCanonicalContact.x = Number(rawContact.x) * handSign;
        this._tmpCanonicalContact.y = rawContact.y;
        this._tmpCanonicalContact.z = rawContact.z;
        canonicalContact = this._tmpCanonicalContact;
      }

      const pose = computeBatterSwingPose(p, {
        directionDeg: swingDir,
        loft: swingLoft,
        shotStyle: this.swingAnim.shotStyle,
        exactShotId: this.swingAnim.exactShotId,
        pitchLength: this.swingAnim.pitchLength,
        isFrontFoot: this.swingAnim.isFrontFoot,
        isCheckSwing: this.swingAnim.isCheckSwing,
        creaseOffsetX: rawCreaseX * handSign,
        contactPoint: canonicalContact,
        contactQuality: state?.bat?.contactQuality || this.swingAnim.contactQuality,
      });

      const groupX = pose.groupPos[0] * handSign;
      this.swingAnim.blendElapsed = (this.swingAnim.blendElapsed || 0) + dt;
      // Smooth entry blend over the first ~80ms of swing to eliminate 1-frame snapping; lock crisp at contact!
      const entryAlpha =
        this.swingAnim.contactSnapped || p >= 0.24
          ? 1
          : Math.min(1, Math.max(0.32, smoothstep01(0, 0.08, this.swingAnim.blendElapsed) + dt * 14));

      if (entryAlpha >= 0.999) {
        this.batterGroup.position.set(groupX, pose.groupPos[1], pose.groupPos[2]);
        this.batterPelvisGroup.position.y = 0.885 + pose.pelvisDipY;
        this.batterPelvisGroup.rotation.set(...pose.pelvisRot);
        this.batterSpinePivot.rotation.set(pose.torsoRot[0] * 0.35, pose.torsoRot[1] * 0.35, pose.torsoRot[2] * 0.35);
        this.batterTorsoPivot.rotation.set(pose.torsoRot[0] * 0.65, pose.torsoRot[1] * 0.65, pose.torsoRot[2] * 0.65);
      } else {
        this.batterGroup.position.x += (groupX - this.batterGroup.position.x) * entryAlpha;
        this.batterGroup.position.y += (pose.groupPos[1] - this.batterGroup.position.y) * entryAlpha;
        this.batterGroup.position.z += (pose.groupPos[2] - this.batterGroup.position.z) * entryAlpha;
        this.batterPelvisGroup.position.y += (0.885 + pose.pelvisDipY - this.batterPelvisGroup.position.y) * entryAlpha;
        this.batterPelvisGroup.rotation.x += (pose.pelvisRot[0] - this.batterPelvisGroup.rotation.x) * entryAlpha;
        this.batterPelvisGroup.rotation.y += (pose.pelvisRot[1] - this.batterPelvisGroup.rotation.y) * entryAlpha;
        this.batterPelvisGroup.rotation.z += (pose.pelvisRot[2] - this.batterPelvisGroup.rotation.z) * entryAlpha;
        this.batterSpinePivot.rotation.x += (pose.torsoRot[0] * 0.35 - this.batterSpinePivot.rotation.x) * entryAlpha;
        this.batterSpinePivot.rotation.y += (pose.torsoRot[1] * 0.35 - this.batterSpinePivot.rotation.y) * entryAlpha;
        this.batterSpinePivot.rotation.z += (pose.torsoRot[2] * 0.35 - this.batterSpinePivot.rotation.z) * entryAlpha;
        this.batterTorsoPivot.rotation.x += (pose.torsoRot[0] * 0.65 - this.batterTorsoPivot.rotation.x) * entryAlpha;
        this.batterTorsoPivot.rotation.y += (pose.torsoRot[1] * 0.65 - this.batterTorsoPivot.rotation.y) * entryAlpha;
        this.batterTorsoPivot.rotation.z += (pose.torsoRot[2] * 0.65 - this.batterTorsoPivot.rotation.z) * entryAlpha;
      }

      if (headTrackTarget) {
        this._tmpHeadOrigin.x = groupX + 0.16 * handSign;
        this._tmpHeadOrigin.y = 1.56 + pose.pelvisDipY;
        this._tmpHeadOrigin.z = pose.groupPos[2];
        const trackedHead = computeBatterHeadLookRotation(
          this._tmpHeadOrigin,
          headTrackTarget,
          (pose.pelvisRot[1] + pose.torsoRot[1]) * handSign,
          pose.torsoRot[0],
          (pose.pelvisRot[2] + pose.torsoRot[2]) * handSign
        );
        this.batterHead.rotation.set(
          THREE.MathUtils.lerp(pose.headRot[0], trackedHead[0], 0.65),
          THREE.MathUtils.lerp(pose.headRot[1], trackedHead[1] * handSign, 0.72),
          trackedHead[2] * handSign
        );
      } else {
        this.batterHead.rotation.set(...pose.headRot);
      }

      if (entryAlpha >= 0.999) {
        this.batRoot.position.set(pose.batPos[0] * handSign, pose.batPos[1], pose.batPos[2]);
        // Negate X-angle so positive batRot[0] angles bat backlift cleanly toward WK/1st slip (+Z) and negative sweeps forward over shoulder (-Z)!
        this.batPivot.rotation.set(-pose.batRot[0], pose.batRot[1] * handSign, pose.batRot[2] * handSign);
        this.batterFrontHip.rotation.set(...pose.frontHipRot);
        this.batterFrontKnee.rotation.set(...pose.frontKneeRot);
        this.batterFrontFoot.rotation.set(...pose.frontFootRot);
        this.batterBackHip.rotation.set(...pose.backHipRot);
        this.batterBackKnee.rotation.set(...pose.backKneeRot);
        this.batterBackFoot.rotation.set(...pose.backFootRot);
      } else {
        this.batRoot.position.x += (pose.batPos[0] * handSign - this.batRoot.position.x) * entryAlpha;
        this.batRoot.position.y += (pose.batPos[1] - this.batRoot.position.y) * entryAlpha;
        this.batRoot.position.z += (pose.batPos[2] - this.batRoot.position.z) * entryAlpha;
        this.batPivot.rotation.x += (-pose.batRot[0] - this.batPivot.rotation.x) * entryAlpha;
        this.batPivot.rotation.y += (pose.batRot[1] * handSign - this.batPivot.rotation.y) * entryAlpha;
        this.batPivot.rotation.z += (pose.batRot[2] * handSign - this.batPivot.rotation.z) * entryAlpha;
        this.batterFrontHip.rotation.x += (pose.frontHipRot[0] - this.batterFrontHip.rotation.x) * entryAlpha;
        this.batterFrontHip.rotation.y += (pose.frontHipRot[1] - this.batterFrontHip.rotation.y) * entryAlpha;
        this.batterFrontHip.rotation.z += (pose.frontHipRot[2] - this.batterFrontHip.rotation.z) * entryAlpha;
        this.batterFrontKnee.rotation.x += (pose.frontKneeRot[0] - this.batterFrontKnee.rotation.x) * entryAlpha;
        this.batterFrontKnee.rotation.y += (pose.frontKneeRot[1] - this.batterFrontKnee.rotation.y) * entryAlpha;
        this.batterFrontKnee.rotation.z += (pose.frontKneeRot[2] - this.batterFrontKnee.rotation.z) * entryAlpha;
        this.batterFrontFoot.rotation.x += (pose.frontFootRot[0] - this.batterFrontFoot.rotation.x) * entryAlpha;
        this.batterFrontFoot.rotation.y += (pose.frontFootRot[1] - this.batterFrontFoot.rotation.y) * entryAlpha;
        this.batterFrontFoot.rotation.z += (pose.frontFootRot[2] - this.batterFrontFoot.rotation.z) * entryAlpha;
        this.batterBackHip.rotation.x += (pose.backHipRot[0] - this.batterBackHip.rotation.x) * entryAlpha;
        this.batterBackHip.rotation.y += (pose.backHipRot[1] - this.batterBackHip.rotation.y) * entryAlpha;
        this.batterBackHip.rotation.z += (pose.backHipRot[2] - this.batterBackHip.rotation.z) * entryAlpha;
        this.batterBackKnee.rotation.x += (pose.backKneeRot[0] - this.batterBackKnee.rotation.x) * entryAlpha;
        this.batterBackKnee.rotation.y += (pose.backKneeRot[1] - this.batterBackKnee.rotation.y) * entryAlpha;
        this.batterBackKnee.rotation.z += (pose.backKneeRot[2] - this.batterBackKnee.rotation.z) * entryAlpha;
        this.batterBackFoot.rotation.x += (pose.backFootRot[0] - this.batterBackFoot.rotation.x) * entryAlpha;
        this.batterBackFoot.rotation.y += (pose.backFootRot[1] - this.batterBackFoot.rotation.y) * entryAlpha;
        this.batterBackFoot.rotation.z += (pose.backFootRot[2] - this.batterBackFoot.rotation.z) * entryAlpha;
      }

      this._syncBatterArmsAndShadows();

      if (p >= 1 && (!engineSwinging || this.swingAnim.contactSnapped)) {
        this.swingAnim.active = false;
        this.swingAnim.contactSnapped = false;
        this.swingAnim.isShadowSwing = false;
        this.swingAnim.isCheckSwing = false;
      }
      if (this.strokeArcMesh && this.strokeArcMat && this._strokeGlowTimer <= 0) {
        this.strokeArcMesh.visible = false;
        this.strokeArcMat.opacity = 0;
      }
      return;
    }

    // Real-time international batsman stance, trigger press & flight reflex pose solver!
    const backlift = Number.isFinite(Number(state?.bat?.backliftFactor))
      ? Math.max(0, Math.min(1, Number(state.bat.backliftFactor)))
      : phase === 'flight'
        ? 1
        : phase === 'runup'
          ? Math.max(0, Math.min(1, Number(state?.bowler?.runupProgress ?? state?.runupProgress) || 0))
          : 0;
    const triggerProgress = Number.isFinite(Number(state?.bat?.triggerProgress))
      ? Math.max(0, Math.min(1, Number(state.bat.triggerProgress)))
      : backlift;
    const isMilestoneCelebration =
      state?.bat?.celebrationPose === 'bat_raise' ||
      (phase === 'ball_result' && Boolean(state?.drama?.milestoneActive));
    const reflexPose = isMilestoneCelebration
      ? 'bat_raise'
      : typeof state?.bat?.reflexPose === 'string' && state.bat.reflexPose.length > 0
        ? state.bat.reflexPose
        : triggerProgress > 0.15
          ? 'trigger'
          : 'guard';

    const rawCreaseOffsetX = Number(state?.bat?.creaseOffsetX) || 0;
    const canonicalCreaseX = rawCreaseOffsetX * handSign;
    const rawLastContact = this.swingAnim.contactPoint;
    let canonicalLastContact = rawLastContact;
    if (rawLastContact && Number.isFinite(Number(rawLastContact.x))) {
      this._tmpCanonicalContact.x = Number(rawLastContact.x) * handSign;
      this._tmpCanonicalContact.y = rawLastContact.y;
      this._tmpCanonicalContact.z = rawLastContact.z;
      canonicalLastContact = this._tmpCanonicalContact;
    }
    const resolvedShotIntent = state?.bat?.shotIntent ?? state?.shotIntent ?? (isLoft ? 'loft' : 'ground');
    const pose = computeBatterReflexPose(reflexPose, {
      triggerProgress,
      backliftFactor: backlift,
      weightTransfer: state?.bat?.weightTransfer ?? 0,
      footworkStrideM: state?.bat?.footworkStrideM ?? 0,
      stanceTapPhase: state?.bat?.stanceTapPhase ?? 0,
      aimDirectionDeg: aimDeg,
      loft: isLoft,
      shotIntent: resolvedShotIntent,
      elapsedTime: this.elapsedTime,
      creaseOffsetX: canonicalCreaseX,
      lastMoveDir: (Number(state?.bat?.lastMoveDir) || 0) * handSign,
      shuffleTimerSec: Number(state?.bat?.shuffleTimerSec) || 0,
      lastSwingOpts: {
        directionDeg: this.swingAnim.directionDeg,
        loft: this.swingAnim.loft,
        shotStyle: this.swingAnim.shotStyle,
        exactShotId: this.swingAnim.exactShotId,
        pitchLength: this.swingAnim.pitchLength,
        isFrontFoot: this.swingAnim.isFrontFoot,
        creaseOffsetX: canonicalCreaseX,
        contactPoint: canonicalLastContact,
        contactQuality: this.swingAnim.contactQuality,
      },
      out: this._reusableBatterPose,
    });

    const lerpRate = reflexPose === 'bouncer_duck' || reflexPose === 'yorker_dig' || reflexPose === 'beaten_flinch' ? 16 : 11;
    const lerpK = Math.min(1, dt * lerpRate);
    const lerpRot = (obj, tx, ty, tz) => {
      obj.rotation.x += (tx - obj.rotation.x) * lerpK;
      obj.rotation.y += (ty - obj.rotation.y) * lerpK;
      obj.rotation.z += (tz - obj.rotation.z) * lerpK;
    };

    const targetGroupX = pose.groupPos[0] * handSign;
    this.batterGroup.position.x += (targetGroupX - this.batterGroup.position.x) * lerpK;
    this.batterGroup.position.z += (pose.groupPos[2] - this.batterGroup.position.z) * lerpK;

    this.batterPelvisGroup.position.y += (pose.pelvisY - this.batterPelvisGroup.position.y) * lerpK;
    lerpRot(this.batterPelvisGroup, ...pose.pelvisRot);

    lerpRot(this.batterFrontHip, ...pose.frontHipRot);
    lerpRot(this.batterFrontKnee, ...pose.frontKneeRot);
    lerpRot(this.batterFrontFoot, ...pose.frontFootRot);

    lerpRot(this.batterBackHip, ...pose.backHipRot);
    lerpRot(this.batterBackKnee, ...pose.backKneeRot);
    lerpRot(this.batterBackFoot, ...pose.backFootRot);

    lerpRot(this.batterSpinePivot, pose.torsoRot[0] * 0.35, pose.torsoRot[1] * 0.35, pose.torsoRot[2] * 0.35);
    lerpRot(this.batterTorsoPivot, pose.torsoRot[0] * 0.65, pose.torsoRot[1] * 0.65, pose.torsoRot[2] * 0.65);

    // Eyes & helmet smoothly track headTrackTarget (bowler hand -> incoming ball -> keeper/stumps!)
    let targetHeadRot = pose.headRot;
    if (headTrackTarget && reflexPose !== 'bat_raise') {
      this._tmpHeadOrigin.x = targetGroupX + 0.16 * handSign;
      this._tmpHeadOrigin.y = pose.pelvisY + 0.68;
      this._tmpHeadOrigin.z = pose.groupPos[2];
      const tracked = computeBatterHeadLookRotation(
        this._tmpHeadOrigin,
        headTrackTarget,
        (pose.pelvisRot[1] + pose.torsoRot[1]) * handSign,
        pose.torsoRot[0],
        (pose.pelvisRot[2] + pose.torsoRot[2]) * handSign
      );
      targetHeadRot = [tracked[0], tracked[1] * handSign, tracked[2] * handSign];
    }
    lerpRot(this.batterHead, targetHeadRot[0], targetHeadRot[1], targetHeadRot[2]);

    this.batRoot.position.x += (pose.batPos[0] * handSign - this.batRoot.position.x) * lerpK;
    this.batRoot.position.y += (pose.batPos[1] - this.batRoot.position.y) * lerpK;
    this.batRoot.position.z += (pose.batPos[2] - this.batRoot.position.z) * lerpK;
    // Negate X-angle so positive batRot[0] angles bat backlift cleanly toward WK/1st slip (+Z) and negative sweeps forward (-Z)!
    lerpRot(this.batPivot, -pose.batRot[0], pose.batRot[1] * handSign, pose.batRot[2] * handSign);

    this._syncBatterArmsAndShadows();
  }

  _syncBatterArmsAndShadows(fullYawPole = false) {
    const handSign = this._batterHandednessSign || 1;
    this.batterGroup.updateMatrixWorld(true);
    this.batRoot.updateMatrixWorld(true);

    // Connect batter shoulders through true analytical 2-bone elbow IK directly into each glove's angled wrist cuff!
    this.batterFrontShoulder.getWorldPosition(this._tmpShoulderA);
    this.batterBackShoulder.getWorldPosition(this._tmpShoulderB);
    const topTarget = this.batTopGlove.userData.wristAnchor || this.batTopGlove;
    const bottomTarget = this.batBottomGlove.userData.wristAnchor || this.batBottomGlove;
    topTarget.getWorldPosition(this._tmpGloveA);
    bottomTarget.getWorldPosition(this._tmpGloveB);

    // Dynamic torso-aware pole vectors so elbows always bend naturally outward (high cocked lead elbow, tucked back elbow!)
    const totalYaw = this.batterPelvisGroup.rotation.y + this.batterSpinePivot.rotation.y + this.batterTorsoPivot.rotation.y;
    if (fullYawPole) {
      const cosFull = Math.cos(totalYaw);
      const sinFull = Math.sin(totalYaw);
      this._tmpPoleA.set((0.68 * cosFull - 0.78 * sinFull) * handSign, 0.42, -0.68 * sinFull - 0.78 * cosFull);
      this._tmpPoleB.set((0.52 * cosFull + 0.82 * sinFull) * handSign, -0.64, -0.52 * sinFull + 0.82 * cosFull);
    } else {
      const cosY = Math.cos(totalYaw * 0.45);
      const sinY = Math.sin(totalYaw * 0.45);
      this._tmpPoleA.set((0.76 * cosY + 0.28 * sinY) * handSign, 0.64, -0.84 * cosY + 0.22 * sinY);
      this._tmpPoleB.set((0.55 * cosY - 0.25 * sinY) * handSign, -0.68, 0.85 * cosY + 0.22 * sinY);
    }

    // Front (lead) arm forms classic high cocked pro lead elbow pointing toward the bowler (-Z)
    solveTwoBoneArmIK(
      this._tmpShoulderA,
      this._tmpGloveA,
      0.33,
      0.3,
      this._tmpPoleA,
      this._tmpElbow
    );
    orientSkinnedArmToIK(
      this.batterTorsoPivot,
      this.batterFrontShoulderBone,
      this.batterFrontElbowBone,
      this._tmpElbow,
      this._tmpGloveA,
      0.33
    );
    orientWristToForearm(this.batterFrontElbowBone, this.batterFrontWrist, 0.3, this._tmpGloveA);

    // Back (bottom) arm stays tucked comfortably low outside the back ribcage/hip
    solveTwoBoneArmIK(
      this._tmpShoulderB,
      this._tmpGloveB,
      0.33,
      0.3,
      this._tmpPoleB,
      this._tmpElbow
    );
    orientSkinnedArmToIK(
      this.batterTorsoPivot,
      this.batterBackShoulderBone,
      this.batterBackElbowBone,
      this._tmpElbow,
      this._tmpGloveB,
      0.33
    );
    orientWristToForearm(this.batterBackElbowBone, this.batterBackWrist, 0.3, this._tmpGloveB);

    // Keep subtle grounded contact shadow centered neatly under batter's poised planted stance
    this.batterShadowMesh.position.set(this.batterGroup.position.x + 0.04 * handSign, 0.022, this.batterGroup.position.z);

    // Anchor subtle bat-toe shadow directly beneath blade when near turf; fade cleanly to 0 when elevated (zero pitch smudges!)
    this.batBladeMesh.getWorldPosition(this._tmpBladePos);
    const bladeElevation = Math.max(0, this._tmpBladePos.y - 0.14);
    this.batShadowMesh.position.set(this._tmpBladePos.x, 0.023, this._tmpBladePos.z);
    const elevScale = Math.max(0.55, 1 / (1 + bladeElevation * 0.9));
    this.batShadowMesh.scale.set(elevScale, elevScale, 1);
    const baseBatOpacity = this._textures.contactShadow ? 0.16 : 0.08;
    this.batShadowMat.opacity = bladeElevation > 0.55 ? 0 : Math.max(0, baseBatOpacity * (1 - bladeElevation / 0.55));
  }

  _updateFielders(state, phase, dt) {
    const fielders = Array.isArray(state?.fielders) ? state.fielders : null;
    const isDeliveryReplay = Boolean(this._wicketReplayState?.isDeliveryReplay);
    const replayCatcher = isDeliveryReplay && this._wicketReplayState.frame?.hasCatcher
      ? this._wicketReplayState.frame.catcher
      : null;
    const isLiveCeleb = this._isLiveWicketCelebration(state, phase);
    const bowlerX = this.bowlerGroup ? this.bowlerGroup.position.x : 0.34;
    const bowlerZ = this.bowlerGroup ? this.bowlerGroup.position.z : -7.6;
    const huddleX = state?.teamCelebration?.active
      ? Number(state.teamCelebration.centerX) || bowlerX
      : bowlerX;
    const huddleZ = state?.teamCelebration?.active
      ? Number(state.teamCelebration.centerZ) || bowlerZ
      : bowlerZ;
    const leaderCelebStyle =
      state?.teamCelebration?.leaderStyle || resolveBowlerCelebrationStyle(state) || 'fist_pump';
    const batterContactX = Number.isFinite(Number(state?.bat?.creaseOffsetX))
      ? Number(state.bat.creaseOffsetX)
      : 0;
    const BAT_FACE_Z = 8.4;

    for (let i = 0; i < this.fielderNodes.length; i += 1) {
      const node = this.fielderNodes[i];
      const fState = fielders?.[i];

      // Always keep X and Z Euler rotations strictly 0 so +Z local forward maps 1:1 to rotation.y = facingRad!
      node.group.rotation.x = 0;
      node.group.rotation.z = 0;

      // Full-delivery replay catcher override so slip/outfield catch replays cleanly in sync!
      if (isDeliveryReplay && replayCatcher && replayCatcher.id && (node.id === replayCatcher.id || fState?.id === replayCatcher.id)) {
        node.id = replayCatcher.id;
        const rPos = Math.min(1, dt * 18);
        node.group.position.x += (replayCatcher.x - node.group.position.x) * rPos;
        node.group.position.z += (replayCatcher.z - node.group.position.z) * rPos;
        node.group.rotation.y = shortestAngleLerp(node.group.rotation.y, replayCatcher.facingRad, rPos);
        const rPose = computeFielderPose(replayCatcher.action || 'catch', {
          actionProgress: replayCatcher.actionProgress,
          elapsedTime: this.elapsedTime,
          fielderIndex: i,
          diveDir: replayCatcher.isDivingCatch ? (replayCatcher.x >= 0 ? 1 : -1) : 0,
        });
        this._applyHumanPose(node.rig, rPose, Math.min(1, dt * 20));
        node.prevX = replayCatcher.x;
        node.prevZ = replayCatcher.z;
        continue;
      }

      if (fState) {
        if (fState.id) node.id = fState.id;
        const fx = Number(fState.x) || 0;
        const fz = Number(fState.z) || 0;
        const dx = fx - node.prevX;
        const dz = fz - node.prevZ;
        const vx = Number(fState.vx) || 0;
        const vz = Number(fState.vz) || 0;
        const velMag = Math.hypot(vx, vz);
        const speedMps = Number.isFinite(Number(fState.speedMps))
          ? Number(fState.speedMps)
          : velMag;
        const distMoved = Math.hypot(dx, dz);
        const fallbackSprint = phase === 'ball_in_play' && Boolean(fState.isChasing) && (speedMps > 0.25 || distMoved > 0.015);
        let action = typeof fState.action === 'string' && fState.action.length > 0
          ? fState.action
          : fallbackSprint
            ? 'sprint'
            : 'ready';
        if (isDeliveryReplay && (action === 'celebrate' || action === 'celebrate_run')) {
          action = 'ready';
        }
        let actionProgress = Number(fState.actionProgress) || 0;
        const fielderCelebStyle = fState.celebrationStyle || leaderCelebStyle;

        // Smoothly interpolate fielder position (ONLY snap on brand-new match init, NEVER teleport mid-play!)
        const isNewMatchInit = !node.initialized && phase === 'ready' && (Number(state?.ballsBowled) || 0) === 0;
        if (isNewMatchInit) {
          node.group.position.set(fx, 0, fz);
        } else {
          const kPos = Math.min(1, dt * 16);
          node.group.position.x += (fx - node.group.position.x) * kPos;
          node.group.position.z += (fz - node.group.position.z) * kPos;
        }
        node.initialized = true;

        const isSlipFielder = /slip/i.test(String(fState.role || fState.name || fState.id || ''));
        const reactsToCelebratingTeam =
          isLiveCeleb &&
          action !== 'dive_catch' &&
          action !== 'catch' &&
          action !== 'slip_catch';

        // ZERO backwards running: when sprinting, jogging, or running into huddle, ALWAYS align yaw with true movement/velocity direction!
        // When stationary / in ready or slip_ready, ALWAYS face the batsman (z = 8.40) and NEVER flip toward +Z boundary!
        const isRunning = action === 'sprint' || action === 'jog' || action === 'celebrate_run';
        const yawToBatter = Math.atan2(batterContactX - fx, BAT_FACE_Z - fz);
        let targetYaw;
        if (isRunning || velMag > 0.35 || (phase === 'ball_in_play' && distMoved > 0.03)) {
          if (velMag > 0.2) {
            targetYaw = Math.atan2(vx, vz);
          } else if (distMoved > 0.005) {
            targetYaw = Math.atan2(dx, dz);
          } else if (Number.isFinite(Number(fState.facingRad))) {
            targetYaw = Number(fState.facingRad);
          } else {
            targetYaw = yawToBatter;
          }
        } else if (reactsToCelebratingTeam) {
          if (action === 'celebrate' && Number.isFinite(Number(fState.facingRad))) {
            targetYaw = Number(fState.facingRad);
          } else {
            targetYaw = Math.atan2(huddleX - node.group.position.x, huddleZ - node.group.position.z);
          }
        } else if (Number.isFinite(Number(fState.facingRad))) {
          const candidateYaw = Number(fState.facingRad);
          const isReadyOrSlipPhase =
            phase === 'ready' ||
            phase === 'runup' ||
            phase === 'flight' ||
            action === 'ready' ||
            action === 'slip_ready';
          // Guard behind-the-wicket slips (z > 9.2) against stale +Z jog-back yaw so EVERY slip looks straight at the batsman!
          if ((isSlipFielder || fz > 9.2) && isReadyOrSlipPhase && Math.cos(candidateYaw) > -0.1) {
            targetYaw = yawToBatter;
          } else {
            targetYaw = candidateYaw;
          }
        } else {
          targetYaw = yawToBatter;
        }
        const prevYaw = node.group.rotation.y;
        if (!node.yawInitialized && (phase === 'ready' || phase === 'runup' || phase === 'flight')) {
          node.group.rotation.y = targetYaw;
          node.yawInitialized = true;
        } else {
          node.group.rotation.y = shortestAngleLerp(prevYaw, targetYaw, Math.min(1, dt * 16));
          node.yawInitialized = true;
        }

        // Subtle athletic turn banking (pelvisRot[2]) when cutting sharply at speed
        let yawDelta = ((targetYaw - prevYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        const absYawDelta = Math.abs(yawDelta);
        const turnBank = isRunning ? THREE.MathUtils.clamp(-yawDelta * 0.28, -0.22, 0.22) : 0;

        // Drive running stridePhase from engine or velocity fallback for sprint, jog, and celebrate_run
        let stridePhase = node.stridePhase;
        if (isRunning && absYawDelta <= 1.15) {
          if (Number.isFinite(Number(fState.stridePhase))) {
            stridePhase = Number(fState.stridePhase);
          } else {
            const rate =
              action === 'jog'
                ? Math.max(6.2, speedMps * 1.65)
                : action === 'celebrate_run'
                  ? Math.max(7.8, speedMps * 1.9)
                  : Math.max(9, speedMps * 2.1);
            stridePhase += dt * rate;
          }
          node.stridePhase = stridePhase;
        }

        // Crisp dynamic shadows on nearby fielders inside directional shadow frustum (±16.5m x ±21.5m)
        const inShadowFrustum =
          Math.abs(node.group.position.x) <= 16.5 && Math.abs(node.group.position.z) <= 21.5;
        this._setHumanRigCastShadow(node.rig, inShadowFrustum);

        // Compute lateral dive direction (-1 left / 0 forward / +1 right) relative to fielder facing for realistic diving catches
        let diveDir = 0;
        if (action === 'dive_catch') {
          if (Number.isFinite(Number(fState.diveDir)) && Number(fState.diveDir) !== 0) {
            diveDir = Math.sign(Number(fState.diveDir));
          } else if (state?.ball) {
            const bdx = (Number(state.ball.x) || 0) - node.group.position.x;
            const bdz = (Number(state.ball.z) || 0) - node.group.position.z;
            const fwdX = Math.sin(node.group.rotation.y);
            const fwdZ = Math.cos(node.group.rotation.y);
            const crossY = fwdZ * bdx - fwdX * bdz;
            if (Math.abs(crossY) > 0.12) {
              diveDir = Math.sign(crossY);
            }
          }
        }

        // Forward-only gait guard: if pivoting sharply (> ~65 deg), damp stride to avoid moonwalking / backward-run look
        let visualAction = isRunning && absYawDelta > 1.15 ? 'ready' : action;
        if (reactsToCelebratingTeam && !isRunning && visualAction === 'ready') {
          visualAction = 'celebrate';
          actionProgress = (this.elapsedTime * 0.88 + i * 0.19) % 1;
        } else if (
          visualAction === 'ready' &&
          isSlipFielder &&
          (phase === 'ready' || phase === 'runup' || phase === 'flight' || isDeliveryReplay)
        ) {
          visualAction = 'slip_ready';
        }
        const pose = computeFielderPose(visualAction, {
          stridePhase,
          speedMps:
            speedMps > 0.2
              ? speedMps
              : action === 'jog'
                ? 3.8
                : action === 'celebrate_run'
                  ? 5.2
                  : 6.5,
          actionProgress,
          elapsedTime: this.elapsedTime,
          fielderIndex: i,
          turnBank,
          diveDir,
          celebrationStyle: fielderCelebStyle,
        });
        const blendAlpha =
          action === 'dive_catch'
            ? Math.min(1, dt * 22)
            : isRunning || action === 'throw' || action === 'pickup' || action === 'catch'
              ? Math.min(1, dt * 18)
              : Math.min(1, dt * 10);
        this._applyHumanPose(node.rig, pose, blendAlpha);

        // Subtle live ball head-tracking when fielder is upright/tracking (skip during full-stretch dive or team celebration)
        if (
          state?.ball &&
          action !== 'dive_catch' &&
          action !== 'celebrate' &&
          action !== 'celebrate_run' &&
          visualAction !== 'celebrate' &&
          node.rig?.head
        ) {
          const bdx = (Number(state.ball.x) || 0) - node.group.position.x;
          const bdz = (Number(state.ball.z) || 0) - node.group.position.z;
          const bdy = (Number(state.ball.y) || 0.5) - 1.45;
          const worldAngle = Math.atan2(bdx, bdz);
          let relYaw = ((worldAngle - node.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (relYaw < -Math.PI) relYaw += Math.PI * 2;
          const targetHeadYaw = THREE.MathUtils.clamp(relYaw, -0.78, 0.78);
          const distXZ = Math.max(1.2, Math.hypot(bdx, bdz));
          const targetHeadPitch = THREE.MathUtils.clamp(-Math.atan2(bdy, distXZ) * 0.65, -0.45, 0.38);
          const hk = Math.min(1, dt * 10);
          node.rig.head.rotation.y += (targetHeadYaw - node.rig.head.rotation.y) * hk;
          node.rig.head.rotation.x += (targetHeadPitch - node.rig.head.rotation.x) * hk;
        }

        // Dynamic grounded contact shadow sized to fielder pelvis height / diving stretch
        if (node.rig?.shadow) {
          const py = Math.max(0.2, node.rig.pelvis.position.y);
          const shScale = action === 'dive_catch' ? 1.48 : THREE.MathUtils.clamp(1.06 - (py - 0.76) * 0.45, 0.72, 1.25);
          node.rig.shadow.scale.set(shScale, action === 'dive_catch' ? shScale * 0.85 : shScale, 1);
        }

        // Emit lush green grass/turf slide puff spray on full-stretch diving catch launch & turf slide!
        if (action === 'dive_catch') {
          if (node.lastAction !== 'dive_catch') {
            this._emitDustPuff(node.group.position.x, node.group.position.z, 'grass', 10);
            node.diveSlideDustEmitted = false;
          } else if (actionProgress >= 0.34 && !node.diveSlideDustEmitted) {
            node.diveSlideDustEmitted = true;
            this._emitDustPuff(node.group.position.x, node.group.position.z, 'grass', 10);
          }
        } else {
          node.diveSlideDustEmitted = false;
        }
        node.lastAction = action;
        node.prevX = fx;
        node.prevZ = fz;
      } else if (isLiveCeleb && !isDeliveryReplay) {
        const fx = node.group.position.x;
        const fz = node.group.position.z;
        const targetYaw = Math.atan2(huddleX - fx, huddleZ - fz);
        node.group.rotation.y = shortestAngleLerp(node.group.rotation.y, targetYaw, Math.min(1, dt * 14));
        const celebPose = computeFielderPose('celebrate', {
          actionProgress: (this.elapsedTime * 0.88 + i * 0.19) % 1,
          elapsedTime: this.elapsedTime,
          fielderIndex: i,
          celebrationStyle: leaderCelebStyle,
        });
        this._applyHumanPose(node.rig, celebPose, Math.min(1, dt * 12));
      } else {
        const idlePose = computeFielderPose('ready', {
          elapsedTime: this.elapsedTime,
          fielderIndex: i,
        });
        this._applyHumanPose(node.rig, idlePose, Math.min(1, dt * 10));
      }
    }
  }

  _updateWicketDebris(state, dt) {
    if (this.wicketFlashTimer > 0 && this.wicketFlashLight) {
      this.wicketFlashTimer = Math.max(0, this.wicketFlashTimer - dt);
      const decay = this.wicketFlashTimer / 0.65;
      const strobe = 0.82 + 0.18 * Math.sin(this.elapsedTime * 38);
      this.wicketFlashLight.intensity = decay * 6.0 * strobe;
    }

    // Full-delivery replay stump & Zing bail timeline: upright before impact -> explosive shatter at impact!
    if (this._wicketReplayState?.isDeliveryReplay && this._wicketReplayState.frame) {
      const rSample = this._wicketReplayState.frame;
      if (rSample.hasStumps) {
        if (!rSample.stumps.hit) {
          if (this.bowledAnim.active) {
            this._resetBatterWickets();
          }
          return;
        }
        if (!this.bowledAnim.active) {
          this._triggerBowledShatter(null);
          this.bowledAnim.pieces = [];
        }
        for (let i = 0; i < 3 && i < this.batterStumps.length; i += 1) {
          const s = rSample.stumps.stumps[i];
          const mesh = this.batterStumps[i];
          if (!s || !mesh) continue;
          if (s.hit) {
            mesh.position.set(s.x, Math.max(0.03, s.y), s.z);
            mesh.rotation.set(s.rx, 0, s.rz);
          } else {
            mesh.position.copy(mesh.userData.basePos);
            mesh.rotation.set(0, 0, 0);
          }
        }
        for (let i = 0; i < 2 && i < this.batterBails.length; i += 1) {
          const b = rSample.stumps.bails[i];
          const mesh = this.batterBails[i];
          if (!b || !mesh) continue;
          mesh.position.set(b.x, Math.max(0.03, b.y), b.z);
          mesh.rotation.x += dt * 11;
          mesh.rotation.z += dt * 9;
        }
        return;
      }
      if (
        this._wicketReplayState.stage === 'delivery_replay' &&
        rSample.dismissalType === 'bowled'
      ) {
        if (!rSample.impacted) {
          if (this.bowledAnim.active) {
            this._resetBatterWickets();
          }
          return;
        }
        if (!this.bowledAnim.active) {
          this._triggerBowledShatter(null);
        }
      }
    }

    if (!this.bowledAnim.active) return;

    // If engine supplies shattered stumpDebris kinematics (5 items: 3 stumps + 2 bails), apply directly
    const debris = state?.stumpDebris;
    if (Array.isArray(debris) && debris.some((p) => p?.hit)) {
      const allPieces = this._allBatterWicketPieces;
      for (let i = 0; i < debris.length && i < allPieces.length; i += 1) {
        const d = debris[i];
        const mesh = allPieces[i];
        if (!d || !mesh || !d.hit) continue;
        mesh.position.set(
          Number(d.x) || mesh.userData.basePos.x,
          Math.max(0.03, Number(d.y) || mesh.userData.basePos.y),
          Number(d.z) || mesh.userData.basePos.z
        );
        mesh.rotation.set(Number(d.rx) || 0, Number(d.ry) || 0, Number(d.rz) || 0);
      }
      return;
    }

    // Fallback physics shatter animation for stumps & flashing Zing bails
    this.bowledAnim.timer += dt;
    for (const p of this.bowledAnim.pieces) {
      p.vy -= 9.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.vy *= -0.32;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.age += dt;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.02, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const life = Math.max(0, 1 - p.age / p.maxAge);
      p.mat.opacity = life * 0.85;
      const baseScale = p.baseScale ?? 1;
      const scale = Math.max(baseScale * 0.2, baseScale + p.age * p.growRate);
      p.mesh.scale.setScalar(scale);

      if (p.age >= p.maxAge) {
        if (p.pooled) {
          p.active = false;
          p.mesh.visible = false;
          p.mat.opacity = 0;
        } else {
          this.scene.remove(p.mesh);
          p.mat.dispose();
        }
        this.particles.splice(i, 1);
      }
    }
  }

  _updateStrokeArc(dt) {
    if (!this.strokeArcMesh || !this.strokeArcMat) return;
    if (this._strokeGlowTimer > 0) {
      this._strokeGlowTimer = Math.max(0, this._strokeGlowTimer - dt);
      const frac = this._strokeGlowTimer / 0.28;
      this.strokeArcMesh.visible = frac > 0.02;
      this.strokeArcMat.color.setHex(this._strokeGlowColorHex || 0xfde68a);
      this.strokeArcMat.opacity = frac * frac * 0.16;
    } else {
      this.strokeArcMesh.visible = false;
      this.strokeArcMat.opacity = 0;
    }
  }

  _updateImpactShockwave(dt) {
    if (!this.impactShockwave?.active || !this.impactShockwaveRing || !this.impactShockwaveMat) return;
    this.impactShockwave.age += dt;
    const t = Math.min(1, this.impactShockwave.age / this.impactShockwave.duration);
    const easeOut = 1 - Math.pow(1 - t, 3);
    this.impactShockwaveRing.scale.setScalar(0.35 + easeOut * 4.4);
    this.impactShockwaveMat.opacity = (1 - t) * 0.92;
    if (this.camera) {
      this.impactShockwaveRing.lookAt(this.camera.position);
    }
    if (this.impactShockwave.age >= this.impactShockwave.duration) {
      this.impactShockwave.active = false;
      this.impactShockwaveRing.visible = false;
      this.impactShockwaveMat.opacity = 0;
    }
  }

  _updateDustPuffs(dt) {
    if (!Array.isArray(this.dustPuffPool)) return;
    for (let i = 0; i < this.dustPuffPool.length; i += 1) {
      const p = this.dustPuffPool[i];
      if (!p.active) continue;
      p.age += dt;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.03, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const life = Math.max(0, 1 - p.age / p.maxAge);
      p.mat.opacity = life * p.baseOpacity;
      p.mesh.scale.setScalar(p.startScale + p.age * p.growRate);
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        p.mat.opacity = 0;
      }
    }
  }

  _updateBowlingAimReticle(state, phase) {
    if (!this.bowlingAimReticleGroup) return;
    const ctrl = state?.bowlingControl || null;
    const showReticle =
      Boolean(state?.isUserBowling) &&
      Boolean(ctrl) &&
      (phase === 'bowling_aim' || phase === 'bowling_meter' || phase === 'runup' || phase === 'ready');
    this.bowlingAimReticleGroup.visible = showReticle;
    if (!showReticle) return;

    const aimX = Number.isFinite(Number(ctrl.aimX)) ? Number(ctrl.aimX) : 0;
    const aimZ = Number.isFinite(Number(ctrl.aimZ)) ? Number(ctrl.aimZ) : 5.2;
    const hex = getBowlingReticleHex(aimZ);
    this.bowlingAimReticleGroup.position.set(aimX, 0.03, aimZ);
    this.bowlingAimOuterMat.color.setHex(hex);
    this.bowlingAimInnerMat.color.setHex(hex);
    const pulseRate = phase === 'bowling_meter' ? 9.5 : 5.5;
    const pulse = 1 + Math.sin(this.elapsedTime * pulseRate) * 0.08;
    this.bowlingAimReticleGroup.scale.setScalar(pulse);
    this.bowlingAimOuterMat.opacity = 0.78 + Math.sin(this.elapsedTime * pulseRate) * 0.14;
  }

  _updateFireworks(dt) {
    this._fireworkTrailAccum += dt;
    const emitRocketTail = this._fireworkTrailAccum >= 0.06;
    if (emitRocketTail) this._fireworkTrailAccum = 0;

    if (Array.isArray(this.fireworkRockets)) {
      for (let r = 0; r < this.fireworkRockets.length; r += 1) {
        const rocket = this.fireworkRockets[r];
        if (!rocket.active) continue;
        rocket.age += dt;
        rocket.vy -= 4.5 * dt;
        rocket.mesh.position.x += rocket.vx * dt;
        rocket.mesh.position.y += rocket.vy * dt;
        rocket.mesh.position.z += rocket.vz * dt;
        if (emitRocketTail && Array.isArray(this.fireworkPool) && this.fireworkPool.length > 0) {
          const tailSlot = this.fireworkPool[this._fireworkPoolCursor % this.fireworkPool.length];
          this._fireworkPoolCursor = (this._fireworkPoolCursor + 1) % this.fireworkPool.length;
          tailSlot.active = true;
          tailSlot.age = 0;
          tailSlot.maxAge = 0.34;
          tailSlot.gravity = 1.6;
          tailSlot.growRate = -0.7;
          tailSlot.vx = (r % 2 === 0 ? -0.6 : 0.6);
          tailSlot.vy = -1.2;
          tailSlot.vz = 0;
          tailSlot.mat.color.setHex(0xfef08a);
          tailSlot.mat.opacity = 0.82;
          tailSlot.mesh.position.copy(rocket.mesh.position);
          tailSlot.mesh.scale.setScalar(0.55);
          tailSlot.mesh.visible = true;
        }
        if (rocket.age >= rocket.maxAge || rocket.mesh.position.y >= rocket.burstY) {
          rocket.active = false;
          rocket.mesh.visible = false;
          this._emitFireworkBurst(
            rocket.mesh.position.x,
            rocket.mesh.position.y,
            rocket.mesh.position.z,
            rocket.hex,
            16,
            r + 2
          );
        }
      }
    }
    if (Array.isArray(this.fireworkPool)) {
      for (let i = 0; i < this.fireworkPool.length; i += 1) {
        const p = this.fireworkPool[i];
        if (!p.active) continue;
        p.age += dt;
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.2, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        const life = Math.max(0, 1 - p.age / p.maxAge);
        p.mat.opacity = life * 0.94;
        const scale = Math.max(0.22, 1 + p.age * p.growRate);
        p.mesh.scale.setScalar(scale);
        if (p.age >= p.maxAge) {
          p.active = false;
          p.mesh.visible = false;
        }
      }
    }
  }

  _updateCrowd(state, dt) {
    if (!this.crowdTorsoInstanced || !this.crowdHeadInstanced || !Array.isArray(this._crowdBaseData)) return;
    const mood = resolveCrowdMood(state);
    const moodChanged = mood !== this._crowdMood;
    this._crowdMood = mood;

    const rawExcitement = Number(state?.drama?.crowdExcitement);
    let targetExcitement;
    let targetSlump = 0;
    if (mood === 'sad') {
      targetExcitement = 0.04;
      targetSlump = 1;
      this._crowdWaveTimer = 0;
    } else if (mood === 'celebrate') {
      targetExcitement = Number.isFinite(rawExcitement) ? Math.max(0.92, Math.min(1, rawExcitement)) : 0.96;
      if (this._crowdWaveTimer <= 0) {
        this._crowdWaveTimer = this._crowdWaveDuration;
      }
    } else if (mood === 'cheer') {
      targetExcitement = Number.isFinite(rawExcitement) ? Math.max(0.7, Math.min(1, rawExcitement)) : 0.78;
    } else if (mood === 'tense') {
      targetExcitement = Number.isFinite(rawExcitement) ? Math.max(0.36, Math.min(1, rawExcitement)) : 0.44;
    } else {
      targetExcitement = Number.isFinite(rawExcitement)
        ? Math.max(0.08, Math.min(1, rawExcitement))
        : this._crowdWaveTimer > 0
          ? 0.85
          : 0.12;
    }

    const blend = Math.min(1, dt * 6.5);
    this._crowdExcitement += (targetExcitement - this._crowdExcitement) * blend;
    this._crowdSlump += (targetSlump - this._crowdSlump) * blend;

    let waveProgress = -1;
    if (this._crowdWaveTimer > 0) {
      this._crowdWaveTimer = Math.max(0, this._crowdWaveTimer - dt);
      waveProgress = 1 - this._crowdWaveTimer / this._crowdWaveDuration;
    }

    // Subdued dim crowd tone when visibly sad/slumped on a fallen wicket
    const baseTorsoHex = this.isDark ? 0x96a6bc : 0xf4f2ec;
    const baseHeadHex = this.isDark ? 0x9aa8bc : 0xf6f2ea;
    const slumpDim = 1 - this._crowdSlump * 0.24;
    this.crowdTorsoMat.color.setHex(baseTorsoHex).multiplyScalar(slumpDim);
    this.crowdHeadMat.color.setHex(baseHeadHex).multiplyScalar(slumpDim);

    // Throttle calm idle crowd GPU matrix uploads to ~18 Hz (>= 55ms)
    const isCalmIdle =
      mood === 'calm' &&
      !moodChanged &&
      !this._crowdMatricesDirty &&
      this._crowdWaveTimer <= 0 &&
      this._crowdSlump < 0.01 &&
      this._crowdExcitement <= 0.18;
    if (isCalmIdle) {
      this._crowdUpdateAccumSec += dt;
      if (this._crowdUpdateAccumSec < 0.055) {
        return;
      }
      this._crowdUpdateAccumSec = 0;
    } else {
      this._crowdUpdateAccumSec = 0;
    }
    this._crowdMatricesDirty = false;

    const excite = this._crowdExcitement;
    const slump = this._crowdSlump;
    const slumpY = -0.22 * slump;
    const isTense = mood === 'tense';
    const isJoyful = mood === 'celebrate' || mood === 'cheer' || waveProgress >= 0;
    const bounceAmp = slump > 0.5 ? 0 : isJoyful ? 0.06 + excite * 0.44 : 0.02 + excite * 0.24;
    const bounceFreq = 3.2 + excite * 7.8;

    for (let s = 0; s < this.crowdSectors.length; s += 1) {
      const sector = this.crowdSectors[s];
      let waveLift = 0;
      if (waveProgress >= 0 && slump < 0.5) {
        const waveHeadAngle = waveProgress * Math.PI * 2;
        let angleDiff = Math.abs(sector.angle - waveHeadAngle);
        if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
        waveLift = Math.exp(-Math.pow(angleDiff / 0.52, 2)) * 0.85;
      }
      sector.liftY = waveLift + slumpY;
    }

    const dummy = this._tmpCrowdDummy;
    const torsoTiltX = slump * 0.24;
    // Fraction of fans raising cheering V-arms in crowdCheerInstanced (celebrate: ~92%, cheer: ~68%, tense: ~14%, calm/sad: 0%)
    const cheerThreshold =
      slump > 0.5
        ? 0
        : mood === 'celebrate' || waveProgress >= 0
          ? 0.92
          : mood === 'cheer'
            ? 0.68
            : isTense
              ? 0.14
              : 0;

    for (let i = 0; i < this._crowdBaseData.length; i += 1) {
      const item = this._crowdBaseData[i];
      if (item.hidden) continue;
      const sectorLift = this.crowdSectors[item.sectorIndex]?.liftY || 0;
      const hop = slump > 0.5 ? 0 : Math.abs(Math.sin(this.elapsedTime * bounceFreq + item.phaseOffset)) * bounceAmp;
      const tenseSway = isTense ? Math.sin(this.elapsedTime * 4.4 + item.phaseOffset) * 0.12 : 0;
      const cheerSway = isJoyful ? Math.sin(this.elapsedTime * (bounceFreq * 0.8) + item.phaseOffset) * 0.08 : 0;
      const totalLift = hop + sectorLift;
      const scaleY = item.scaleY * (1 + Math.max(0, totalLift) * 0.12 - slump * 0.14);

      const waveBoost = sectorLift > 0.18 ? 0.35 : 0;
      const isCheeringFan = item.cheerRank < Math.min(1, cheerThreshold + waveBoost);

      if (isCheeringFan) {
        // Hide resting instance & show animated raised-arm cheering human silhouette!
        dummy.position.set(item.x, -25, item.z);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
        dummy.updateMatrix();
        this.crowdTorsoInstanced.setMatrixAt(i, dummy.matrix);

        dummy.position.set(item.x, item.baseY + totalLift, item.z);
        dummy.rotation.set(-0.06, item.rotY, cheerSway + tenseSway);
        dummy.scale.set(item.scaleX, scaleY * 1.04, item.scaleZ);
        dummy.updateMatrix();
        this.crowdCheerInstanced.setMatrixAt(i, dummy.matrix);
      } else {
        // Show seated human silhouette & hide cheering instance
        dummy.position.set(item.x, item.baseY + totalLift, item.z);
        dummy.rotation.set(torsoTiltX, item.rotY, tenseSway);
        dummy.scale.set(item.scaleX, scaleY, item.scaleZ);
        dummy.updateMatrix();
        this.crowdTorsoInstanced.setMatrixAt(i, dummy.matrix);

        dummy.position.set(item.x, -25, item.z);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
        dummy.updateMatrix();
        this.crowdCheerInstanced.setMatrixAt(i, dummy.matrix);
      }
    }
    this.crowdTorsoInstanced.instanceMatrix.needsUpdate = true;
    this.crowdCheerInstanced.instanceMatrix.needsUpdate = true;

    // Animate real flagpoles + curved waving pennants along crowd tiers & Pavilion balcony (grounded at base!)
    if (this.crowdFlagsInstanced && Array.isArray(this._crowdFlagData)) {
      const flagFreq =
        mood === 'celebrate' ? 9.5 : mood === 'cheer' ? 7.2 : mood === 'tense' ? 4.2 : mood === 'sad' ? 1.5 : 2.8;
      const flagAmp =
        mood === 'celebrate' ? 0.42 : mood === 'cheer' ? 0.3 : mood === 'tense' ? 0.18 : mood === 'sad' ? 0.06 : 0.14;
      const flagTilt = mood === 'celebrate' ? 0.16 : mood === 'cheer' ? 0.1 : mood === 'sad' ? 0.04 : 0.05;

      for (let f = 0; f < this._crowdFlagData.length; f += 1) {
        const fd = this._crowdFlagData[f];
        if (fd.hidden) continue;
        const sectorLift = fd.isPavilion ? 0 : (this.crowdSectors[fd.sectorIndex]?.liftY || 0) * 0.25;
        const w = Math.sin(this.elapsedTime * flagFreq + fd.phaseOffset);
        const w2 = Math.cos(this.elapsedTime * (flagFreq * 0.72) + fd.phaseOffset * 1.3);
        dummy.position.set(fd.x, fd.baseY + sectorLift, fd.z);
        dummy.rotation.set(w2 * flagTilt * 0.45, fd.rotY + w * flagAmp, w * flagTilt);
        dummy.scale.set(fd.scale, fd.scale * (1 + Math.abs(w) * 0.03), fd.scale);
        dummy.updateMatrix();
        this.crowdFlagsInstanced.setMatrixAt(f, dummy.matrix);
      }
      this.crowdFlagsInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  _updateStadiumFlash(state, dt) {
    const pal = this._themePalette || getCricketThemePalette(this.isDark);
    const drama = state?.drama || null;
    const bl = state?.broadcastLed || null;
    if (this.stadiumFlash.active) {
      this.stadiumFlash.timer = Math.max(0, this.stadiumFlash.timer - dt);
      if (this.stadiumFlash.timer <= 0) {
        this.stadiumFlash.active = false;
        this.stadiumFlash.type = null;
      }
    }

    const ledEventKind = resolveActiveLedBoardEvent(state, this.stadiumFlash);
    this._applyLedBoardEventMode(ledEventKind);

    // Sync GPU Broadcast SMD LED Matrix Shader + animated zoom-in / zoom-out text pulse on perimeter, fascia & Big LED Jumbotron!
    const isBlActive = Boolean(bl && bl.active);
    const blEvent = isBlActive ? String(bl.event || '').trim().toLowerCase() : null;
    const blPhase = isBlActive ? String(bl.phase || '').trim().toLowerCase() : null;
    const isBigLedEvent =
      isBlActive &&
      (blPhase === 'big_led_zoom_in' ||
        blPhase === 'big_led_pending' ||
        blPhase === 'big_led_verdict' ||
        blPhase === 'big_led_zoom_out');
    const isPendingDecision =
      isBigLedEvent &&
      (blPhase === 'big_led_pending' ||
        (blPhase === 'big_led_zoom_in' && (blEvent === 'out' || blEvent === 'not_out')));
    const ribbonLedMode = isPendingDecision
      ? 'decision_pending'
      : ledEventKind || (blEvent === 'not_out' ? 'not_out' : null);
    const jumboLedMode = isPendingDecision
      ? 'decision_pending'
      : isBigLedEvent
        ? blEvent === 'out'
          ? 'out'
          : blEvent === 'not_out'
            ? 'not_out'
            : blEvent === 'six'
              ? 'six'
              : blEvent === 'four'
                ? 'four'
                : null
        : ledEventKind;
    const zoomActive = Boolean(ribbonLedMode);
    const zoomWave = Math.sin(this.elapsedTime * 5.2);
    this._ledZoomScale = 1.0;
    this._ledZoomPulse = zoomActive ? 0.55 + 0.45 * Math.abs(zoomWave) : 0.0;

    if (this.boundaryMat) {
      updateBroadcastLedUniforms(this.boundaryMat, {
        time: this.elapsedTime,
        zoomScale: 1.0,
        zoomPulse: zoomActive ? 1.0 : 0.0,
        eventMode: ribbonLedMode,
        glowBoost: zoomActive ? (this.isDark ? 1.68 : 1.52) : (this.isDark ? 1.24 : 1.12),
        isDark: this.isDark,
      });
    }
    if (this.fasciaMat) {
      updateBroadcastLedUniforms(this.fasciaMat, {
        time: this.elapsedTime,
        zoomScale: 1.0,
        zoomPulse: zoomActive ? 1.0 : 0.0,
        eventMode: ribbonLedMode,
        glowBoost: zoomActive ? (this.isDark ? 1.72 : 1.56) : (this.isDark ? 1.28 : 1.16),
        isDark: this.isDark,
      });
    }
    if (this.jumboScreenMat) {
      updateBroadcastLedUniforms(this.jumboScreenMat, {
        time: this.elapsedTime,
        zoomScale: 1.0,
        zoomPulse: isBigLedEvent ? 0.85 : 0.0,
        eventMode: jumboLedMode,
        glowBoost: isBigLedEvent ? (this.isDark ? 1.62 : 1.48) : (this.isDark ? 1.26 : 1.16),
        isDark: this.isDark,
      });
    }

    // Smoothly redraw Big LED Jumbotron canvas (~12Hz) while animated decision scan / giant zoomed FOUR / SIX / OUT is active!
    if (isBigLedEvent && this.elapsedTime - this._lastJumboAnimSec >= 0.08) {
      this._lastJumboAnimSec = this.elapsedTime;
      this._updateJumbotron(state, false);
    }

    if (this.stadiumFlash.active) {
      const flashKind = ledEventKind === 'out' ? 'wicket' : ledEventKind || this.stadiumFlash.type;
      const env = Math.max(0.68, Math.min(1, this.stadiumFlash.timer / Math.max(0.4, this.stadiumFlash.duration)));
      // Crisp pulsing LED luminance across BOTH boundary (75.5m) & fascia (95.2m) LED rings in BOTH Day & Night!
      const waveA = 0.5 + 0.5 * Math.sin(this.elapsedTime * 10.4);
      const waveB = 0.5 + 0.5 * Math.cos(this.elapsedTime * 8.2);
      const pulse = 0.65 + 0.35 * waveA;
      const dayBoost = this.isDark ? 1.0 : 1.28;
      let ringHex = this.stadiumFlash.hex || 0xf5b841;
      let fasciaHex = this.stadiumFlash.hex || 0xf5b841;
      if (flashKind === 'four') {
        ringHex = waveA > 0.5 ? 0x10b981 : 0x34d399;
        fasciaHex = waveB > 0.5 ? 0x34d399 : 0x059669;
      } else if (flashKind === 'six') {
        ringHex = waveA > 0.5 ? 0xf5b841 : 0xfef08a;
        fasciaHex = waveB > 0.5 ? 0xf59e0b : 0xfde68a;
      } else if (flashKind === 'milestone') {
        ringHex = waveA > 0.45 ? 0xf5b841 : this.playerColors.accent;
        fasciaHex = waveB > 0.45 ? this.playerColors.accent : 0xfef08a;
      } else if (flashKind === 'wicket') {
        ringHex = waveA > 0.5 ? 0xff1e42 : 0xbe123c;
        fasciaHex = waveB > 0.5 ? 0xfb7185 : 0xe11d48;
      }
      // When FOUR / SIX / OUT CanvasTexture is bound, preserve 0xffffff base multiplier so LED diode text contrast stays razor-sharp!
      const hasEventBoundaryTex = Boolean(ledEventKind && this.boundaryRibbonTex);
      const hasEventFasciaTex = Boolean(ledEventKind && this.ledFasciaTex);
      this.boundaryMat.color.setHex(hasEventBoundaryTex ? 0xffffff : ringHex);
      this.boundaryMat.emissive.setHex(hasEventBoundaryTex ? 0xffffff : ringHex);
      this.boundaryMat.emissiveIntensity = (1.15 + 0.95 * pulse) * dayBoost * env;
      this.fasciaMat.color.setHex(hasEventFasciaTex ? 0xffffff : fasciaHex);
      this.fasciaMat.emissive.setHex(hasEventFasciaTex ? 0xffffff : fasciaHex);
      this.fasciaMat.emissiveIntensity =
        pal.fasciaEmissiveIntensity + (0.95 + 1.05 * (0.65 + 0.35 * waveB)) * dayBoost * env;
      if (this.lampBankMat) {
        this.lampBankMat.emissiveIntensity =
          pal.lampEmissiveIntensity + (this.isDark ? 1.15 : 0.4) * pulse * env;
      }
      return;
    }

    // Restore base LED brightness after initial flash burst (keep crisp self-lit event banner glow while active!)
    const activeEventTexGlow = Boolean(ledEventKind && this.boundaryRibbonTex);
    this.boundaryMat.color.setHex(this.boundaryRibbonTex ? 0xffffff : (this.isDark ? 0x112a22 : 0x14492d));
    this.boundaryMat.emissive.setHex(this.boundaryRibbonTex ? 0xffffff : 0x000000);
    this.boundaryMat.emissiveIntensity = this.boundaryRibbonTex
      ? activeEventTexGlow
        ? (this.isDark ? 1.15 : 0.92)
        : (this.isDark ? 0.32 : 0.14)
      : 0;
    this.fasciaMat.color.setHex(this.ledFasciaTex ? 0xffffff : pal.roofHex);
    this.fasciaMat.emissive.setHex(this.ledFasciaTex ? 0xffffff : (this.isDark ? 0x10b981 : 0x000000));
    this.fasciaMat.emissiveIntensity =
      pal.fasciaEmissiveIntensity + (ledEventKind && this.ledFasciaTex ? (this.isDark ? 0.72 : 0.62) : 0);
    if (this.lampBankMat) {
      this.lampBankMat.emissiveIntensity = pal.lampEmissiveIntensity;
    }

    // Subdued dim stadium rim tone when batting crowd is visibly sad/slumped after active flash & Big LED sequence finish
    if (this._crowdMood === 'sad' && !isBlActive) {
      this.boundaryMat.emissive.setHex(0x1e293b);
      this.boundaryMat.emissiveIntensity = 0.12;
      this.fasciaMat.emissive.setHex(0x334155);
      this.fasciaMat.emissiveIntensity = pal.fasciaEmissiveIntensity * 0.55;
      return;
    }

    // Subtle team-color / drama pulsing rim glow during high-drama moments (On Fire, Hat-Trick Ball, Close Chase)
    if (drama && (drama.hatTrickBall || drama.onFire || drama.closeChase)) {
      const dramaHex = drama.hatTrickBall
        ? 0xf43f5e
        : drama.onFire
          ? this.playerColors.accent
          : this.playerColors.primary;
      const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.elapsedTime * 6.5));
      this.boundaryMat.emissive.setHex(dramaHex);
      this.boundaryMat.emissiveIntensity = 0.34 * pulse;
      this.fasciaMat.emissive.setHex(dramaHex);
      this.fasciaMat.emissiveIntensity = pal.fasciaEmissiveIntensity + 0.55 * pulse;
      if (this.lampBankMat && this.isDark) {
        this.lampBankMat.emissiveIntensity = pal.lampEmissiveIntensity + 0.35 * pulse;
      }
    }
  }

  _updateBounceMarker(state, phase) {
    if (!this.bounceMarkerGroup.visible) return;
    // Update directional swing/turn curve chevron indicator
    if (this.pitchTurnArrowGroup) {
      const turnInfo = computePitchTurnIndicatorState(state?.delivery);
      this.pitchTurnArrowGroup.visible = turnInfo.visible;
      if (turnInfo.visible) {
        this.pitchTurnArrowGroup.scale.set(turnInfo.scaleX, 1, 1);
        const turnPulse = 0.72 + 0.24 * Math.sin(this.elapsedTime * 8.5);
        this.pitchTurnArrowMat.opacity = turnPulse;
        this.pitchTurnArrowMat.color.setHex(turnInfo.turnDir > 0 ? 0x38bdf8 : 0xf59e0b);
      }
    }

    if (phase === 'flight' && state?.delivery) {
      const { flightProgress, outerScale, inSweetSpot } = computeTimingRingState(state.delivery);
      this.timingOuterRing.visible = true;
      this.timingOuterRing.scale.setScalar(outerScale);
      if (this.timingContrastRing) {
        this.timingContrastRing.visible = true;
        this.timingContrastRing.scale.setScalar(outerScale * 1.04);
      }
      if (inSweetSpot) {
        this.timingOuterRingMat.color.setHex(0xf59e0b);
        this.timingOuterRingMat.opacity = 0.96;
        this.bounceRingMat.color.setHex(0xf59e0b);
        this.bounceRingMat.opacity = 0.94;
        this.bounceInnerMat.color.setHex(0xf59e0b);
        this.bounceInnerMat.opacity = 0.36;
        this.bounceMarkerGroup.scale.setScalar(1.06);
        if (this.timingSweetHaloRing) {
          const spike = state?.mechanics?.powerSpike;
          this.timingSweetHaloRing.visible = true;
          const haloPulse = (spike?.active ? 1.22 : 1.12) + 0.08 * Math.sin(this.elapsedTime * 22);
          this.timingSweetHaloRing.scale.setScalar(haloPulse);
          this.timingSweetHaloRingMat.color.setHex(
            spike?.active ? (spike.isEndingSoon ? 0xf97316 : 0xffe066) : 0xffe066
          );
          this.timingSweetHaloRingMat.opacity = spike?.active ? 0.94 : 0.84;
        }
      } else {
        const lengthHex = getBounceMarkerHex(state.delivery?.pitchSpot?.length);
        this.timingOuterRingMat.color.setHex(0xf8fafc);
        this.timingOuterRingMat.opacity = THREE.MathUtils.lerp(0.34, 0.84, flightProgress);
        this.bounceRingMat.color.setHex(lengthHex);
        this.bounceRingMat.opacity = 0.78;
        this.bounceInnerMat.color.setHex(lengthHex);
        this.bounceInnerMat.opacity = 0.24;
        this.bounceMarkerGroup.scale.setScalar(1);
        if (this.timingSweetHaloRing) {
          this.timingSweetHaloRing.visible = false;
        }
      }
      return;
    }
    this.timingOuterRing.visible = false;
    if (this.timingContrastRing) this.timingContrastRing.visible = false;
    if (this.timingSweetHaloRing) this.timingSweetHaloRing.visible = false;
    const pulse = 1 + Math.sin(this.elapsedTime * 5.2) * 0.08;
    this.bounceMarkerGroup.scale.setScalar(pulse);
    this.bounceRingMat.opacity = 0.62 + Math.sin(this.elapsedTime * 5.2) * 0.16;
  }

  _updateMechanicsVisuals(state, phase) {
    const mech = state?.mechanics || null;
    if (this.telegraphRingMesh && this.telegraphRingMat) {
      const tel = mech?.telegraph || null;
      const showTelegraph = Boolean(
        tel && tel.phase === 'windup' && tel.cue && (phase === 'runup' || phase === 'ready')
      );
      this.telegraphRingMesh.visible = showTelegraph;
      if (showTelegraph) {
        const cueHex =
          tel.cue === 'bouncer'
            ? 0xf43f5e
            : tel.cue === 'googly'
              ? 0xa855f7
              : tel.cue === 'slower'
                ? 0x38bdf8
                : 0xf59e0b;
        const p = 0.5 + 0.5 * Math.sin(this.elapsedTime * 14);
        this.telegraphRingMat.color.setHex(cueHex);
        this.telegraphRingMat.opacity = 0.45 + 0.42 * p;
        this.telegraphRingMesh.scale.setScalar(0.92 + 0.22 * p);
        const bx = Number(this.bowlerGroup?.position?.x) || 0;
        const bz = Number(this.bowlerGroup?.position?.z) || -POPPING_CREASE_Z;
        this.telegraphRingMesh.position.set(bx, 0.022, bz);
      }
    }

    if (this.shortcutGlintMesh && this.shortcutGlintMat) {
      const sc = mech?.hiddenShortcut || null;
      const showShortcut = Boolean(
        sc?.glintActive && (phase === 'ready' || phase === 'runup' || phase === 'flight')
      );
      this.shortcutGlintMesh.visible = showShortcut;
      if (showShortcut) {
        const isLhb =
          this.batterHandSign < 0 ||
          String(
            state?.activeBatterHandedness ||
              state?.activeBatter?.handedness ||
              state?.striker?.handedness ||
              ''
          ).toUpperCase() === 'LHB';
        const glint = 0.5 + 0.5 * Math.sin(this.elapsedTime * 6.5);
        this.shortcutGlintMesh.position.set(isLhb ? -2.4 : 2.4, 0.026, 13.6);
        this.shortcutGlintMesh.scale.setScalar(0.9 + 0.2 * glint);
        this.shortcutGlintMat.opacity = (sc.enhancedByLens ? 0.5 : 0.28) + 0.35 * glint;
      }
    }

    if (this.closingSpaceRingMesh && this.closingSpaceRingMat) {
      const cs = mech?.closingSpace || null;
      const showClosing = Boolean(cs?.warningActive && (phase === 'ready' || phase === 'runup'));
      this.closingSpaceRingMesh.visible = showClosing;
      if (showClosing) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 5.0);
        this.closingSpaceRingMat.opacity = 0.16 + 0.22 * pulse;
      }
    }
  }

  _updateCamera(state, phase, dt) {
    const framing = this._camFraming;
    const isFrontCam = this.cameraMode === 'front';
    const isPortrait = (this.camera?.aspect || 1) < 1.0;
    const targetPos = this._tmpCamTargetPos.set(framing.position[0], framing.position[1], framing.position[2]);
    const targetLook = this._tmpCamTargetLook.set(framing.lookAt[0], framing.lookAt[1], framing.lookAt[2]);
    let targetFov = framing.fov;
    let instantCut = false;

    if (!isFrontCam && this._needsDeliverySnap && (phase === 'ready' || phase === 'runup')) {
      this._needsDeliverySnap = false;
      instantCut = true;
    }

    if (this.impactPunchTimer > 0) {
      this.impactPunchTimer = Math.max(0, this.impactPunchTimer - dt);
      const punch = (this.impactPunchTimer / 0.14) * 0.22;
      targetPos.z += isFrontCam ? punch : -punch;
      targetPos.y -= punch * 0.25;
    }

    if (this.impactZoomTimer > 0) {
      this.impactZoomTimer = Math.max(0, this.impactZoomTimer - dt);
      targetFov = Math.max(15, targetFov - (this.impactZoomTimer / 0.18) * 2.2);
    }

    const activeCtx = state?.activeShotContext || null;
    const isBigHit = Boolean(
      this.swingAnim.loft ||
        (activeCtx && (Number(activeCtx.launchAngleDeg) >= 20 || Number(activeCtx.exitSpeedKmh) >= 105))
    );
    const isBoundaryResult = Boolean(
      state?.lastShot && (state.lastShot.isSix || state.lastShot.isBoundary4 || state.lastShot.runs >= 4)
    );
    const fPhaseForDirector = state?.fielding?.phase || 'none';

    // Advance skippable highlight replay ring buffer (Sixes, Wickets, Key Catches)
    if (this._highlightReplayState?.active) {
      this._highlightReplayState.elapsedSec += dt;
      const dur = Math.max(0.8, this._highlightReplayState.durationSec || 2.2);
      const prog = Math.min(1, this._highlightReplayState.elapsedSec / dur);
      this._highlightReplayState.progress = prog;
      if (this._highlightCount > 0 && this._highlightBuffer) {
        const len = this._highlightBuffer.length;
        const startIdx = this._highlightCount < len ? 0 : this._highlightHead;
        const scaled = prog * (this._highlightCount - 1);
        const i0 = Math.floor(scaled);
        const i1 = Math.min(this._highlightCount - 1, i0 + 1);
        const frac = scaled - i0;
        const p0 = this._highlightBuffer[(startIdx + i0) % len];
        const p1 = this._highlightBuffer[(startIdx + i1) % len];
        this._highlightReplayState.frame.x = THREE.MathUtils.lerp(p0.x, p1.x, frac);
        this._highlightReplayState.frame.y = THREE.MathUtils.lerp(p0.y, p1.y, frac);
        this._highlightReplayState.frame.z = THREE.MathUtils.lerp(p0.z, p1.z, frac);
      }
      if (prog >= 1) {
        this._highlightReplayState.active = false;
        this._highlightReplayState.kind = null;
      }
    }

    const replayStage = this._wicketReplayState?.active
      ? this._wicketReplayState.stage ||
        resolveWicketReplayStage(state?.wicketReplay, this._wicketReplayState.progress, state?.wicketSequence)
      : state?.wicketSequence?.stage || null;
    const isDirectorReplayMode = Boolean(
      this._wicketReplayState?.active && replayStage !== 'live_celebration'
    );
    const isLiveCelebrationStage =
      replayStage === 'live_celebration' ||
      (!this._wicketReplayState?.active &&
        Boolean(state?.bowler?.celebrationActive) &&
        (phase === 'bowled' ||
          phase === 'lbw' ||
          phase === 'caught' ||
          (phase === 'ball_result' && Boolean(state?.lastShot?.isWicket))));
    const isBatterWalkInStage =
      Boolean(state?.batterWalkIn?.active) || replayStage === 'batter_walk_in';

    this._cameraDirectorMode = resolveCameraDirectorMode({
      phase,
      wicketReplayActive: isDirectorReplayMode,
      highlightReplayActive: Boolean(this._highlightReplayState?.active),
      drsVisible: Boolean(this.drsTrackingGroup?.visible),
      fieldingPhase: fPhaseForDirector,
      ballInPlayTime: this.ballInPlayTime,
      isBigHit,
      isBoundaryResult,
    });

    if (isLiveCelebrationStage && this.bowlerGroup) {
      // Dynamic LIVE Team Wicket Celebration camera:
      // 1. Brief dramatic impact zoom-in (~0.8s on shattered stumps / catcher)
      // 2. Wide broadcast crane zoom-out framing the ENTIRE fielding team (bowler + keeper + fielders) converging & celebrating together while the dismissed batsman walks off toward the pavilion!
      const celebProg = Number.isFinite(Number(state?.teamCelebration?.progress))
        ? Number(state.teamCelebration.progress)
        : Number.isFinite(Number(state?.wicketSequence?.stageProgress))
          ? Number(state.wicketSequence.stageProgress)
          : Number.isFinite(Number(state?.bowler?.celebrationProgress))
            ? Number(state.bowler.celebrationProgress)
            : Math.min(1, this._bowlerCelebElapsed / 3.8);
      const bx = this.bowlerGroup.position.x;
      const bz = this.bowlerGroup.position.z;
      const huddleX = state?.teamCelebration?.active
        ? Number(state.teamCelebration.centerX) || bx
        : bx;
      const huddleZ = state?.teamCelebration?.active
        ? Number(state.teamCelebration.centerZ) || bz
        : bz;
      const outX = this.batterGroup ? this.batterGroup.position.x : BASE_BATTER_X;
      const outZ = this.batterGroup ? this.batterGroup.position.z : POPPING_CREASE_Z;
      const dismissalKind = String(
        state?.lastShot?.dismissalType || state?.wicketReplay?.dismissalType || phase || ''
      ).toLowerCase();
      const isCatchDismissal = phase === 'caught' || dismissalKind.includes('caught') || dismissalKind.includes('slip');

      if (isFrontCam) {
        // Front camera invariant: strictly stay anchored at z < -18 while smoothly widening to frame the team celebration huddle!
        const frontZoomOut = smoothstep01(0.18, 0.55, celebProg);
        targetPos.set(
          framing.position[0] + huddleX * 0.22,
          framing.position[1] + 0.95 * frontZoomOut,
          Math.min(-19.8, framing.position[2] - 1.2 * frontZoomOut)
        );
        targetLook.set(
          THREE.MathUtils.lerp(huddleX * 0.9, THREE.MathUtils.lerp(huddleX, outX, 0.2), frontZoomOut),
          1.2,
          THREE.MathUtils.lerp(huddleZ, THREE.MathUtils.lerp(huddleZ, outZ, 0.22), frontZoomOut)
        );
        targetFov = THREE.MathUtils.lerp(isPortrait ? 28.5 : 24.0, isPortrait ? 35.0 : 29.5, frontZoomOut);
      } else if (celebProg < 0.21) {
        // First ~0.8s: crisp broadcast telephoto framing full batsman + shattered Zing stumps OR catching fielder/bowler (ZERO chopped head!)
        if (isCatchDismissal) {
          const isBowlerCatch =
            state?.fielding?.activeFielderId === 'bowler' ||
            Boolean(state?.lastShot?.isCaughtAndBowled) ||
            state?.teamCelebration?.anchorFielderId === 'bowler';
          const catchNode = isBowlerCatch
            ? null
            : this._findFielderNodeById(
                state?.teamCelebration?.anchorFielderId || state?.fielding?.activeFielderId
              );
          const cx = isBowlerCatch
            ? bx
            : catchNode
              ? catchNode.group.position.x
              : this.keeperGroup
                ? this.keeperGroup.position.x
                : huddleX;
          const cz = isBowlerCatch
            ? bz
            : catchNode
              ? catchNode.group.position.z
              : this.keeperGroup
                ? this.keeperGroup.position.z
                : huddleZ;
          const sideSign = cx >= 0 ? -1 : 1;
          targetPos.set(cx + sideSign * 5.6, 2.85, THREE.MathUtils.clamp(cz + 7.6, -32, 34));
          targetLook.set(cx, 1.16, cz);
          targetFov = isPortrait ? 35.0 : 29.5;
        } else {
          targetPos.set(2.55, 1.72, 15.6);
          targetLook.set(-0.22, 0.94, PITCH_STUMP_Z - 0.25);
          targetFov = isPortrait ? 36.0 : 30.0;
        }
      } else {
        // Smooth broadcast crane pull-back & wide zoom-out showing bowler + keeper + all converging fielders + outgoing batter walk-off!
        const zoomOutT = smoothstep01(0.21, 0.62, celebProg);
        const sideOffset = huddleX >= 0 ? 7.6 : -7.6;
        const closeX = huddleX * 0.62 + (huddleX >= 0 ? 3.2 : -3.2);
        const wideX = huddleX * 0.45 + sideOffset;
        const closeZ = THREE.MathUtils.clamp(huddleZ + 7.4, -22, 30);
        const wideZ = THREE.MathUtils.clamp(huddleZ + 24.5, -14, 42);
        targetPos.set(
          THREE.MathUtils.lerp(closeX, wideX, zoomOutT),
          THREE.MathUtils.lerp(2.45, 12.8, zoomOutT),
          THREE.MathUtils.lerp(closeZ, wideZ, zoomOutT)
        );
        targetLook.set(
          THREE.MathUtils.lerp(huddleX * 0.92, THREE.MathUtils.lerp(huddleX, outX, 0.24), zoomOutT),
          THREE.MathUtils.lerp(1.22, 1.05, zoomOutT),
          THREE.MathUtils.lerp(huddleZ, THREE.MathUtils.lerp(huddleZ, outZ, 0.24), zoomOutT)
        );
        targetFov = THREE.MathUtils.lerp(isPortrait ? 34.5 : 29.0, isPortrait ? 49.0 : 42.5, zoomOutT);
      }
    } else if (isDirectorReplayMode) {
      // Wicket Replay Camera Director:
      // - 'delivery_replay' / 'replay_wipe_in': Slower ~5.6s full-delivery playback zooming from bowler run-up & release -> tracking ball down pitch -> telephoto zoom-in on dismissal impact/catch!
      // - 'bowler_celebration': Legacy 2-stage hero celebration showcase
      // - 'impact_replay': Legacy 2-stage impact close-up
      if (replayStage === 'bowler_celebration' && this.bowlerGroup) {
        const bx = this.bowlerGroup.position.x;
        const bz = this.bowlerGroup.position.z;
        if (isFrontCam) {
          targetPos.set(
            framing.position[0] + bx * 0.22,
            framing.position[1] - 0.4,
            Math.min(-19.8, framing.position[2])
          );
          targetLook.set(bx * 0.9, 1.26, bz);
          targetFov = isPortrait ? 27.5 : 24.5;
        } else {
          targetPos.set(bx + 1.85, 1.56, bz + 4.35);
          targetLook.set(bx, 1.26, bz);
          targetFov = isPortrait ? 34 : 28;
        }
      } else if (
        replayStage === 'delivery_replay' ||
        replayStage === 'replay_wipe_in' ||
        replayStage === 'live_wipe_out'
      ) {
        const rf = this._wicketReplayState.frame;
        const prog = rf ? rf.progress : 0;
        const bowlerX = this.bowlerGroup ? this.bowlerGroup.position.x : 0.34;
        const bowlerZ = this.bowlerGroup ? this.bowlerGroup.position.z : -12.0;
        const isCaughtReplay =
          (rf?.dismissalType || '').includes('caught') &&
          (rf?.framePhase === 'ball_in_play' || rf?.framePhase === 'caught' || prog >= 0.68);

        if (isFrontCam) {
          // Front camera invariant: strictly z < -18 throughout full-delivery replay, zooming smoothly from bowler release to dismissal!
          const impactZoom = smoothstep01(0.32, 0.85, prog);
          const fx = rf ? THREE.MathUtils.clamp(rf.x * 0.45, -6.0, 6.0) : 0;
          const fy = rf ? THREE.MathUtils.clamp(rf.y * 0.6 + 0.45, 0.62, 2.2) : 0.95;
          const fz = isCaughtReplay && rf ? THREE.MathUtils.clamp(rf.z, -24, 22) : PITCH_STUMP_Z - 0.2;
          targetPos.set(
            framing.position[0] + fx * 0.12,
            framing.position[1] - 0.25 * impactZoom,
            Math.min(-19.8, framing.position[2] + 0.8 * impactZoom)
          );
          targetLook.set(
            THREE.MathUtils.lerp(bowlerX * 0.4, fx, impactZoom),
            THREE.MathUtils.lerp(1.32, fy, impactZoom),
            THREE.MathUtils.lerp(Math.max(-13.5, bowlerZ + 2.2), fz, impactZoom)
          );
          targetFov = THREE.MathUtils.lerp(isPortrait ? 27.5 : 24.5, isPortrait ? 25.0 : 21.2, impactZoom);
        } else if (isCaughtReplay && rf) {
          const catchZoom = smoothstep01(0.66, 0.94, prog);
          const isBowlerCatch = rf.hasCatcher && rf.catcher.id === 'bowler';
          const cx = isBowlerCatch
            ? bowlerX
            : rf.hasCatcher
              ? rf.catcher.x
              : rf.hasKeeper
                ? rf.keeper.x
                : rf.x;
          const cz = isBowlerCatch
            ? bowlerZ
            : rf.hasCatcher
              ? rf.catcher.z
              : rf.hasKeeper
                ? rf.keeper.z
                : rf.z;
          const sideSign = cx >= 0 ? -1 : 1;
          targetPos.set(
            cx + sideSign * THREE.MathUtils.lerp(6.0, 4.8, catchZoom),
            THREE.MathUtils.lerp(3.15, 2.35, catchZoom),
            Math.min(28, cz + THREE.MathUtils.lerp(8.2, 6.6, catchZoom))
          );
          targetLook.set(
            THREE.MathUtils.lerp(rf.x, cx, 0.68),
            Math.max(1.02, rf.y * 0.78),
            THREE.MathUtils.lerp(rf.z, cz, 0.68)
          );
          targetFov = THREE.MathUtils.lerp(isPortrait ? 35.0 : 30.5, isPortrait ? 30.5 : 25.5, catchZoom);
        } else {
          // Unobstructed 3-act broadcast replay director:
          // Act 1 (0..0.34): Mid-off side-angle on bowler run-up & delivery release (ZERO keeper/batter obstruction!)
          // Act 2 (0.34..0.72): Side-off tracking dolly showing pitch bounce, seam & batter stride
          // Act 3 (0.72..1.0): Crisp off-side stump/batsman climax framing full batsman + ball + shattering Zing stumps!
          const act1To2 = smoothstep01(0.24, 0.66, prog);
          const climaxZoom = smoothstep01(0.68, 0.94, prog);
          const fx = rf ? THREE.MathUtils.clamp(rf.x * 0.45, -1.2, 1.2) : 0;
          const fy = rf ? THREE.MathUtils.clamp(rf.y * 0.52 + 0.52, 0.74, 1.42) : 0.92;
          const midX = THREE.MathUtils.lerp(5.2, fx + 3.2, act1To2);
          const midY = THREE.MathUtils.lerp(2.45, 1.92, act1To2);
          const midZ = THREE.MathUtils.lerp(-0.8, 12.6, act1To2);
          targetPos.set(
            THREE.MathUtils.lerp(midX, fx + 2.35, climaxZoom),
            THREE.MathUtils.lerp(midY, 1.62, climaxZoom),
            THREE.MathUtils.lerp(midZ, 14.85, climaxZoom)
          );
          targetLook.set(
            THREE.MathUtils.lerp(bowlerX * 0.65, fx - 0.14, act1To2),
            THREE.MathUtils.lerp(1.36, fy, act1To2),
            THREE.MathUtils.lerp(Math.max(-13.2, bowlerZ + 1.6), PITCH_STUMP_Z - 0.22, act1To2)
          );
          const midFov = THREE.MathUtils.lerp(isPortrait ? 34.0 : 29.5, isPortrait ? 34.5 : 29.0, act1To2);
          targetFov = THREE.MathUtils.lerp(midFov, isPortrait ? 33.5 : 28.0, climaxZoom);
        }
      } else {
        const rf = this._wicketReplayState.frame;
        const fx = rf ? THREE.MathUtils.clamp(rf.x * 0.45, -1.2, 1.2) : 0;
        const fy = rf ? THREE.MathUtils.clamp(rf.y * 0.6 + 0.35, 0.52, 1.35) : 0.68;
        if (isFrontCam) {
          targetPos.set(
            framing.position[0] + fx * 0.22,
            framing.position[1] - 0.35,
            Math.min(-19.8, framing.position[2] + 1.0)
          );
          targetLook.set(fx, fy, PITCH_STUMP_Z - 0.15);
          targetFov = isPortrait ? 27.0 : 22.5;
        } else {
          targetPos.set(fx + 1.85, 1.52, 14.35);
          targetLook.set(fx, fy, PITCH_STUMP_Z - 0.2);
          targetFov = isPortrait ? 35 : 31;
        }
      }
    } else if (isBatterWalkInStage && this.batterGroup) {
      // Incoming New Batsman Walk-In framing: tracks new batter striding onto crease & tapping guard, then settles seamlessly into canonical gameplay framing!
      const walkProg = Number.isFinite(Number(state?.batterWalkIn?.walkInProgress ?? state?.batterWalkIn?.progress))
        ? Number(state.batterWalkIn.walkInProgress ?? state.batterWalkIn.progress)
        : Number.isFinite(Number(state?.wicketSequence?.walkInProgress))
          ? Number(state.wicketSequence.walkInProgress)
          : 0;
      const settleToMain = smoothstep01(0.68, 0.98, walkProg);
      const wx = this.batterGroup.position.x;
      const wz = this.batterGroup.position.z;
      if (isFrontCam) {
        targetPos.set(framing.position[0], framing.position[1], framing.position[2]);
        targetLook.set(
          THREE.MathUtils.lerp(wx * 0.55, framing.lookAt[0], settleToMain),
          THREE.MathUtils.lerp(1.18, framing.lookAt[1], settleToMain),
          THREE.MathUtils.lerp(wz, framing.lookAt[2], settleToMain)
        );
        targetFov = THREE.MathUtils.lerp(isPortrait ? 27.0 : 23.2, framing.fov, settleToMain);
      } else {
        targetPos.set(
          THREE.MathUtils.lerp(wx * 0.42 + 1.75, framing.position[0], settleToMain),
          THREE.MathUtils.lerp(3.15, framing.position[1], settleToMain),
          THREE.MathUtils.lerp(18.4, framing.position[2], settleToMain)
        );
        targetLook.set(
          THREE.MathUtils.lerp(wx * 0.72, framing.lookAt[0], settleToMain),
          THREE.MathUtils.lerp(1.04, framing.lookAt[1], settleToMain),
          THREE.MathUtils.lerp(wz - 0.8, framing.lookAt[2], settleToMain)
        );
        targetFov = THREE.MathUtils.lerp(isPortrait ? 38.5 : 32.0, framing.fov, settleToMain);
      }
    } else if (this._highlightReplayState?.active) {
      // Short skippable Highlight Replay camera (Sixes, Key Catches, Wickets)
      const hf = this._highlightReplayState.frame;
      const hx = THREE.MathUtils.clamp(hf.x, -48, 48);
      const hy = Math.max(0.45, hf.y);
      const hz = THREE.MathUtils.clamp(hf.z, -48, 32);
      const orbitAngle = this._highlightReplayState.progress * 0.65;
      if (isFrontCam) {
        // Keep Front camera strictly anchored on z < -18 even during highlight replays
        targetPos.set(
          framing.position[0] + hx * 0.12 + Math.sin(orbitAngle) * 1.4,
          framing.position[1] + Math.min(2.4, hy * 0.22),
          framing.position[2] - 0.6
        );
        targetLook.set(hx * 0.75, Math.max(0.85, hy * 0.75), hz * 0.75);
        targetFov = isPortrait ? 32 : 27;
      } else {
        const side = this._followDollySign || 1;
        targetPos.set(
          hx * 0.35 + side * (5.2 + Math.sin(orbitAngle) * 2.2),
          2.6 + Math.min(3.4, hy * 0.35),
          Math.max(-36, Math.min(24, hz + 9.4))
        );
        targetLook.set(hx * 0.82, Math.max(0.85, hy * 0.78), hz * 0.82);
        targetFov = isPortrait ? 36 : 31;
      }
    } else if (phase === 'drs_review' && this.drsTrackingGroup?.visible) {
      // TV Hawk-Eye DRS Ball-Tracking dramatic stump/pad-line framing!
      const stumpPos = this.drsWicketsMarker?.position;
      const sx = stumpPos ? stumpPos.x * 0.5 : 0;
      const sy = stumpPos ? Math.max(0.45, Math.min(0.85, stumpPos.y)) : 0.56;
      if (isFrontCam) {
        targetPos.set(sx + 0.35, 1.85, -1.8);
        targetLook.set(sx, sy, PITCH_STUMP_Z);
        targetFov = 32;
      } else {
        targetPos.set(sx + 1.45, 1.65, 14.2);
        targetLook.set(sx, sy, 7.6);
        targetFov = 36;
      }
    } else if (phase === 'flight' && state?.ball) {
      // Subtle lateral tracking during delivery flight
      const bx = Number(state.ball.x) || 0;
      targetPos.x += bx * (isFrontCam ? 0.08 : 0.12);
      targetLook.x += bx * (isFrontCam ? 0.14 : 0.18);
    } else if (phase === 'bowled' || (isFrontCam && phase === 'lbw')) {
      if (isFrontCam) {
        // Stay anchored on the Front broadcast perch (z < -18, NO instantCut teleport); smoothly tighten FOV on shattered stumps
        targetLook.set(0, 0.72, 9.8);
        targetFov = Math.max(17, framing.fov - 5);
      } else {
        // Classic 'behind' angled rear stump-cam framing FULL batsman + shattered glowing crimson Zing stumps & flying bails (ZERO chopped head!)
        targetPos.set(2.55, 1.72, 15.6);
        targetLook.set(-0.22, 0.94, PITCH_STUMP_Z - 0.22);
        targetFov = isPortrait ? 36.0 : 30.0;
      }
    } else if (phase === 'caught' && !isFrontCam) {
      // Frame the catching fielder, bowler (c & b), or wicketkeeper cleanly on caught dismissals
      const isBowlerCatch =
        state?.fielding?.activeFielderId === 'bowler' || Boolean(state?.lastShot?.isCaughtAndBowled);
      const catchNode = isBowlerCatch ? null : this._findFielderNodeById(state?.fielding?.activeFielderId);
      if (isBowlerCatch && this.bowlerGroup) {
        const bx = this.bowlerGroup.position.x;
        const bz = this.bowlerGroup.position.z;
        const sideSign = bx >= 0 ? -1 : 1;
        targetPos.set(bx + sideSign * 5.6, 2.95, bz + 7.4);
        targetLook.set(bx, 1.16, bz);
        targetFov = isPortrait ? 37 : 31;
      } else if (catchNode) {
        const fx = catchNode.group.position.x;
        const fz = catchNode.group.position.z;
        const sideSign = fx >= 0 ? -1 : 1;
        targetPos.set(fx + sideSign * 5.8, 3.1, fz + 7.6);
        targetLook.set(fx, 1.15, fz);
        targetFov = isPortrait ? 38 : 32;
      } else if (this.keeperGroup) {
        const kx = this.keeperGroup.position.x;
        const kz = this.keeperGroup.position.z;
        targetPos.set(kx + 2.4, 2.85, kz + 5.6);
        targetLook.set(kx, 1.05, kz);
        targetFov = isPortrait ? 38 : 32;
      }
    } else if ((phase === 'ball_in_play' || phase === 'ball_result') && state?.ball) {
      const fPhase = state.fielding?.phase || 'none';
      const retThrow = state.fielding?.returnThrow || null;
      const isReturnToKeeper =
        fPhase === 'return_to_keeper' || retThrow?.phase === 'return_to_keeper' || fPhase === 'throw_flight';
      const isKeeperReceived =
        fPhase === 'keeper_received' || retThrow?.phase === 'keeper_received';
      const isBowlerFielder = state.fielding?.activeFielderId === 'bowler' && Boolean(this.bowlerGroup);
      const activeFielderNode = isBowlerFielder
        ? { group: this.bowlerGroup }
        : this._findFielderNodeById(state.fielding?.activeFielderId);
      const bx = Number(state.ball.x) || 0;
      const by = Math.max(0.18, Number(state.ball.y) || 0.18);
      const bz = Number(state.ball.z) || 0;
      const distFromCrease = Math.hypot(bx, bz - POPPING_CREASE_Z);
      const radialDist = Math.hypot(bx, bz);

      if (phase === 'ball_in_play') {
        this.ballInPlayTime += dt;
      }

      if (isFrontCam) {
        // Front camera stays anchored on Front broadcast perch (z < -18) and smoothly pans/widens FOV to track ball or fielder — ZERO back-end cut or flicker!
        targetPos.set(
          framing.position[0] + bx * 0.14,
          framing.position[1] + Math.min(3.8, distFromCrease * 0.045 + by * 0.22),
          framing.position[2] - Math.min(3.5, distFromCrease * 0.04)
        );
        if (
          phase === 'ball_in_play' &&
          activeFielderNode &&
          (fPhase === 'catching' || fPhase === 'pickup' || fPhase === 'throw_windup')
        ) {
          const fx = activeFielderNode.group.position.x;
          const fz = activeFielderNode.group.position.z;
          targetLook.set(fx, 1.1, fz);
        } else {
          targetLook.set(bx * 0.82, Math.max(0.85, by * 0.72), bz * 0.82);
        }
        const maxFov = isPortrait ? 40 : 35;
        const fovLerp = Math.min(1, distFromCrease / 55);
        targetFov = framing.fov + (maxFov - framing.fov) * fovLerp;
      } else if (
        phase === 'ball_in_play' &&
        activeFielderNode &&
        (fPhase === 'catching' || fPhase === 'pickup' || fPhase === 'throw_windup')
      ) {
        // Broadcast telephoto medium shot zooming in on the fielder catching, stooping to scoop, or coiling to throw!
        const fx = activeFielderNode.group.position.x;
        const fz = activeFielderNode.group.position.z;
        const sideSign = fx >= 0 ? -1 : 1;
        targetPos.set(fx + sideSign * 6.4, 3.6, fz + 8.6);
        targetLook.set(
          THREE.MathUtils.lerp(fx, bx, 0.28),
          Math.max(1.05, by * 0.45 + 0.55),
          THREE.MathUtils.lerp(fz, bz, 0.28)
        );
        targetFov = isPortrait ? 34.5 : 27.5;
      } else if (isReturnToKeeper) {
        // Follow the fielder's live return throw arcing across the turf back into the Wicketkeeper's gloves!
        const kx = this.keeperGroup ? this.keeperGroup.position.x : 0;
        const kz = this.keeperGroup ? this.keeperGroup.position.z : 17.6;
        const sideSign = bx >= 0 ? -1 : 1;
        targetPos.set(
          bx * 0.5 + sideSign * 7.4,
          4.6 + Math.min(2.4, by * 0.3),
          Math.max(-44, Math.min(35, Math.max(bz, kz * 0.65) + 12.6))
        );
        targetLook.set(
          THREE.MathUtils.lerp(bx, kx, 0.26),
          Math.max(0.95, by * 0.76),
          THREE.MathUtils.lerp(bz, kz, 0.26)
        );
        targetFov = isPortrait ? 42.0 : 34.0;
      } else if (isKeeperReceived && !isBoundaryResult) {
        // Settle smoothly behind the Wicketkeeper gathering the ball at the stumps before the next delivery!
        const kx = this.keeperGroup ? this.keeperGroup.position.x : 0;
        const kz = this.keeperGroup ? this.keeperGroup.position.z : 17.6;
        targetPos.set(framing.position[0] + kx * 0.35, framing.position[1], framing.position[2]);
        targetLook.set(kx * 0.45, 0.96, THREE.MathUtils.lerp(kz, 1.5, 0.6));
        targetFov = framing.fov;
      } else {
        // Broadcast Behind-View Live Ball-Follow + Dynamic Zoom In / Zoom Out across gaps, chasing fielders, boundary rope & stands!
        let lookX = bx;
        let lookZ = bz;
        if (phase === 'ball_in_play') {
          // Include nearby chasing fielder (within 18m) in broadcast framing so viewer sees the race to the boundary!
          let chaseNode = activeFielderNode;
          if (!chaseNode && Array.isArray(state.fielders)) {
            let bestD = 18.0;
            for (let fi = 0; fi < this.fielderNodes.length; fi += 1) {
              const fn = this.fielderNodes[fi];
              const fs = state.fielders[fi];
              if (!fn || !fs || (!fs.isChasing && fs.action !== 'sprint')) continue;
              const d = Math.hypot(fn.group.position.x - bx, fn.group.position.z - bz);
              if (d < bestD) {
                bestD = d;
                chaseNode = fn;
              }
            }
          }
          if (chaseNode) {
            lookX = THREE.MathUtils.lerp(bx, chaseNode.group.position.x, 0.18);
            lookZ = THREE.MathUtils.lerp(bz, chaseNode.group.position.z, 0.18);
          }
        }

        // Lateral broadcast dolly offset (±8.2m when |ball.x| < 10) showcases sweeping 3D parabolic arcs on straight hits!
        const straightFactor = Math.max(0, 1 - Math.abs(bx) / 10);
        const dollyRamp = smoothstep01(0.04, 0.42, this.ballInPlayTime > 0 ? this.ballInPlayTime : 0.45);
        const lateralDolly = this._followDollySign * 8.2 * straightFactor * dollyRamp;
        const craneLift = Math.min(6.8, distFromCrease * 0.062 + by * 0.34);

        if (bz > POPPING_CREASE_Z + 3.5) {
          // Behind-the-wicket strokes (Late Cut, Upper Cut, Fine Glance, Dilscoop): arc laterally & pan cleanly toward third man / fine leg!
          const behindSide = bx >= 0 ? -7.2 : 7.2;
          targetPos.set(
            THREE.MathUtils.clamp(bx * 0.42 + behindSide, -36, 36),
            framing.position[1] + 2.2 + craneLift * 0.75,
            THREE.MathUtils.clamp(framing.position[2] - Math.min(10.5, (bz - POPPING_CREASE_Z) * 0.22), 16.8, 34.0)
          );
        } else {
          targetPos.set(
            THREE.MathUtils.clamp(framing.position[0] + bx * 0.32 + lateralDolly, -36, 36),
            framing.position[1] + 1.8 + craneLift,
            THREE.MathUtils.clamp(framing.position[2] + bz * 0.16, 18.5, 36.0)
          );
        }
        targetLook.set(lookX * 0.92, Math.max(0.75, by * 0.74), lookZ * 0.92);

        // Dynamic Broadcast Zoom Curve:
        // - High lofted climb: zoom out wider (~41-43° desktop) so soaring trajectory + stadium bowl & chasing rider stay in frame
        // - Deep boundary rope / FOUR / SIX arrival: telephoto zoom-in (~27.5-28.5° desktop) onto the ball, rope & glowing FOUR/SIX LED boards!
        // - Mid-outfield gap chase: crisp broadcast pursuit framing (~37-38° desktop)
        const isLoftedClimb = (isBigHit || by > 2.6) && by > 2.8 && radialDist < 58 && phase === 'ball_in_play';
        const ropeProximity = smoothstep01(48, 66, radialDist);
        if (isLoftedClimb) {
          const loftWide = Math.min(1, (by - 2.4) / 8.5);
          targetFov = framing.fov + (isPortrait ? 5.5 : 7.5) * loftWide;
        } else if (ropeProximity > 0.05 || (phase === 'ball_result' && isBoundaryResult)) {
          const zoomT = phase === 'ball_result' && isBoundaryResult ? 1 : ropeProximity;
          const widePursuitFov = framing.fov + (isPortrait ? 2.2 : 3.0);
          const boundaryTeleFov = isPortrait ? 34.0 : 27.5;
          targetFov = THREE.MathUtils.lerp(widePursuitFov, boundaryTeleFov, zoomT);
        } else {
          const gapSpread = smoothstep01(6, 34, distFromCrease);
          targetFov = framing.fov + (isPortrait ? 2.4 : 3.2) * gapSpread;
        }
      }
    }

    // Broadcast Big-Screen LED Camera Director Overlay:
    // Smoothly zooms IN onto the Big Stadium LED Jumbotron for DECISION PENDING -> OUT / NOT OUT
    // and giant glowing FOUR / SIX displays, holds cleanly for a genuine TV beat, then zooms back OUT!
    const ballKeyForLed = `${state?.ballsBowled ?? 0}:${state?.delivery?.ballNumber ?? 0}`;
    const bigLed = resolveBigLedCameraState(state?.broadcastLed, {
      isSkipped: this._bigLedSkippedBallKey === ballKeyForLed,
    });
    if (this._bigLedState) {
      this._bigLedState.active = bigLed.active;
      this._bigLedState.phase = bigLed.phase;
      this._bigLedState.event = bigLed.event;
      this._bigLedState.zoomT = bigLed.zoomT;
    }
    if (bigLed.active && bigLed.zoomT > 0.001 && !isDirectorReplayMode && !isBatterWalkInStage) {
      const zt = bigLed.zoomT;
      const breathFov =
        bigLed.phase === 'big_led_pending' || bigLed.phase === 'big_led_verdict'
          ? Math.sin(this.elapsedTime * 3.8) * 0.45
          : 0;
      if (isFrontCam) {
        // Front camera invariant: strictly stay anchored at z < -18 while telephoto-zooming onto the Batter-End Big LED Jumbotron (0, 13.1, 89.52)!
        const jumboPosX = 0;
        const jumboPosY = 5.4;
        const jumboPosZ = Math.min(-19.8, framing.position[2]);
        const jumboLookX = 0;
        const jumboLookY = 13.1;
        const jumboLookZ = 89.52;
        const jumboFov = (isPortrait ? 12.2 : 8.8) + breathFov;
        targetPos.set(
          THREE.MathUtils.lerp(targetPos.x, jumboPosX, zt),
          THREE.MathUtils.lerp(targetPos.y, jumboPosY, zt),
          THREE.MathUtils.lerp(targetPos.z, jumboPosZ, zt)
        );
        targetLook.set(
          THREE.MathUtils.lerp(targetLook.x, jumboLookX, zt),
          THREE.MathUtils.lerp(targetLook.y, jumboLookY, zt),
          THREE.MathUtils.lerp(targetLook.z, jumboLookZ, zt)
        );
        targetFov = THREE.MathUtils.lerp(targetFov, jumboFov, zt);
      } else {
        // Behind camera: smooth crane zoom straight onto the Northern Big LED Jumbotron (0, 13.8, -89.3) cleanly framed by Lord's Pavilion & floodlights!
        const jumboPosX = 0;
        const jumboPosY = 13.6;
        const jumboPosZ = -51.5;
        const jumboLookX = 0;
        const jumboLookY = 13.8;
        const jumboLookZ = -89.3;
        const jumboFov = (isPortrait ? 27.5 : 19.8) + breathFov;
        targetPos.set(
          THREE.MathUtils.lerp(targetPos.x, jumboPosX, zt),
          THREE.MathUtils.lerp(targetPos.y, jumboPosY, zt),
          THREE.MathUtils.lerp(targetPos.z, jumboPosZ, zt)
        );
        targetLook.set(
          THREE.MathUtils.lerp(targetLook.x, jumboLookX, zt),
          THREE.MathUtils.lerp(targetLook.y, jumboLookY, zt),
          THREE.MathUtils.lerp(targetLook.z, jumboLookZ, zt)
        );
        targetFov = THREE.MathUtils.lerp(targetFov, jumboFov, zt);
      }
    }

    // Reset post-process camera velocity history across major broadcast angle cuts (live <-> replay <-> Big LED) so zero stale motion blur ever smears a cut!
    const nextCamZoneTag = bigLed.active
      ? 'big_led'
      : isDirectorReplayMode
        ? `replay:${replayStage || 'active'}`
        : isLiveCelebrationStage
          ? 'live_celeb'
          : this._cameraDirectorMode || 'main';
    if (nextCamZoneTag !== this._prevCamZoneTag) {
      this._prevCamZoneTag = nextCamZoneTag;
      this.postProcess?.resetCameraHistory?.();
    }

    this._targetFov = targetFov;
    if (instantCut) {
      this.currentCamPos.copy(targetPos);
      this.currentCamLook.copy(targetLook);
      if (Math.abs(this.camera.fov - targetFov) > 0.01) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
      this.postProcess?.resetCameraHistory?.();
    } else {
      const posSmooth = Math.min(1, dt * (bigLed.active ? 7.8 : phase === 'ball_in_play' ? 5.4 : 6.5));
      const lookSmooth = Math.min(1, dt * (bigLed.active ? 8.8 : phase === 'ball_in_play' ? 7.2 : 6.8));
      this.currentCamPos.lerp(targetPos, posSmooth);
      this.currentCamLook.lerp(targetLook, lookSmooth);
      if (Math.abs(this.camera.fov - targetFov) > 0.01) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, posSmooth);
        this.camera.updateProjectionMatrix();
      }
    }
    this.camera.position.copy(this.currentCamPos);
    let shakeRollRad = 0;
    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - dt);
      const decay = this.cameraShakeTimer / this.cameraShakeDuration;
      const quad = decay * decay;
      const amp = this.cameraShakeIntensity * quad;
      this.camera.position.x += Math.sin(this.elapsedTime * 72) * amp;
      this.camera.position.y += Math.cos(this.elapsedTime * 88) * amp * 0.75;
      shakeRollRad = Math.sin(this.elapsedTime * 54) * amp * 0.14;
    }
    this.camera.lookAt(this.currentCamLook);
    if (shakeRollRad !== 0) {
      this.camera.rotateZ(shakeRollRad);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._stopLoop();

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    } else if (this._onResize && typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
    }
    if (
      this._onVisibilityChange &&
      typeof document !== 'undefined' &&
      typeof document.removeEventListener === 'function'
    ) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      this._onVisibilityChange = null;
    }
    this._intersectionObserver?.disconnect();

    this._clearHawkEyeRibbon();
    this._clearDrsTracking();
    if (this.impactShockwave) {
      this.impactShockwave.active = false;
      this.impactShockwave.age = 0;
    }
    if (this.impactShockwaveRing) {
      this.impactShockwaveRing.visible = false;
    }
    if (this.telegraphRingMesh) {
      this.scene.remove(this.telegraphRingMesh);
      this.telegraphRingMesh.geometry?.dispose?.();
      this.telegraphRingMat?.dispose?.();
      this.telegraphRingMesh = null;
    }
    if (this.shortcutGlintMesh) {
      this.scene.remove(this.shortcutGlintMesh);
      this.shortcutGlintMesh.geometry?.dispose?.();
      this.shortcutGlintMat?.dispose?.();
      this.shortcutGlintMesh = null;
    }
    if (this.closingSpaceRingMesh) {
      this.scene.remove(this.closingSpaceRingMesh);
      this.closingSpaceRingMesh.geometry?.dispose?.();
      this.closingSpaceRingMat?.dispose?.();
      this.closingSpaceRingMesh = null;
    }
    if (Array.isArray(this.dustPuffPool)) {
      for (const p of this.dustPuffPool) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
    if (this.bowlingAimReticleGroup) {
      this.bowlingAimReticleGroup.visible = false;
    }
    for (const p of this.particles) {
      if (p.pooled) {
        p.active = false;
        p.mesh.visible = false;
      } else {
        this.scene.remove(p.mesh);
        p.mat.dispose();
      }
    }
    this.particles = [];
    this._dustSpritePool = [];
    this._sparkSpritePool = [];
    if (this.planarReflectionRig) {
      this.planarReflectionRig.dispose();
      this.planarReflectionRig = null;
    }
    if (this.postProcess) {
      this.postProcess.dispose();
      this.postProcess = null;
    }
    if (this.floodlightBeams) {
      this.floodlightBeams.outerMat?.dispose?.();
      this.floodlightBeams.innerMat?.dispose?.();
      for (const g of this.floodlightBeams.geometries || []) g?.dispose?.();
      this.floodlightBeams = null;
    }
    if (this.daySunShafts) {
      this.daySunShafts.material?.dispose?.();
      this.daySunShafts.geometry?.dispose?.();
      this.daySunShafts = null;
    }
    this._confettiActive = false;
    this._confettiData = [];
    if (Array.isArray(this.fireworkRockets)) {
      for (const r of this.fireworkRockets) {
        r.active = false;
        r.mesh.visible = false;
      }
    }
    if (Array.isArray(this.fireworkPool)) {
      for (const p of this.fireworkPool) {
        p.active = false;
        p.mesh.visible = false;
      }
    }

    const geometries = new Set();
    const materials = new Set();
    this.scene.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => materials.add(m));
        } else {
          materials.add(obj.material);
        }
      }
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    if (this._humanRigGeos) {
      for (const geo of Object.values(this._humanRigGeos)) {
        if (geo && !geometries.has(geo) && typeof geo.dispose === 'function') {
          geo.dispose();
        }
      }
      this._humanRigGeos = null;
    }
    if (this._skinnedRigGeos) {
      disposeSkinnedRigGeometries(this._skinnedRigGeos);
      this._skinnedRigGeos = null;
    }
    disposeHumanTextureCache();

    const disposeTex = (t) => {
      if (t && typeof t.dispose === 'function') t.dispose();
    };
    const tex = this._textures;
    if (tex) {
      disposeTex(tex.pitch?.map);
      disposeTex(tex.pitch?.roughnessMap);
      disposeTex(tex.pitch?.bumpMap);
      disposeTex(tex.pitch?.normalMap);
      disposeTex(tex.pitch?.aoMap);
      disposeTex(tex.outfieldLight?.map);
      disposeTex(tex.outfieldLight?.roughnessMap);
      disposeTex(tex.outfieldLight?.normalMap);
      disposeTex(tex.outfieldLight?.aoMap);
      disposeTex(tex.outfieldDark?.map);
      disposeTex(tex.outfieldDark?.roughnessMap);
      disposeTex(tex.outfieldDark?.normalMap);
      disposeTex(tex.outfieldDark?.aoMap);
      disposeTex(tex.willow?.map);
      disposeTex(tex.willow?.bumpMap);
      disposeTex(tex.willow?.normalMap);
      disposeTex(tex.willow?.roughnessMap);
      disposeTex(tex.willow?.aoMap);
      disposeTex(tex.willow?.gripMap);
      disposeTex(tex.willow?.gripBumpMap);
      disposeTex(tex.willow?.gripNormalMap);
      disposeTex(tex.willow?.gripRoughnessMap);
      disposeTex(tex.ballLight?.map);
      disposeTex(tex.ballLight?.bumpMap);
      disposeTex(tex.ballLight?.normalMap);
      disposeTex(tex.ballLight?.roughnessMap);
      disposeTex(tex.ballLight?.aoMap);
      disposeTex(tex.ballDark?.map);
      disposeTex(tex.ballDark?.bumpMap);
      disposeTex(tex.ballDark?.normalMap);
      disposeTex(tex.ballDark?.roughnessMap);
      disposeTex(tex.ballDark?.aoMap);
      disposeTex(tex.stump?.map);
      disposeTex(tex.stump?.bumpMap);
      disposeTex(tex.stump?.normalMap);
      disposeTex(tex.stump?.roughnessMap);
      disposeTex(tex.stump?.aoMap);
      disposeTex(tex.boundaryLight);
      disposeTex(tex.boundaryDark);
      disposeTex(tex.crowdLight);
      disposeTex(tex.crowdDark);
      disposeTex(tex.fasciaLight);
      disposeTex(tex.fasciaDark);
      for (const eventSet of [tex.ledEventsLight, tex.ledEventsDark]) {
        if (eventSet?.boundary) {
          disposeTex(eventSet.boundary.four);
          disposeTex(eventSet.boundary.six);
          disposeTex(eventSet.boundary.out);
        }
        if (eventSet?.fascia) {
          disposeTex(eventSet.fascia.four);
          disposeTex(eventSet.fascia.six);
          disposeTex(eventSet.fascia.out);
        }
      }
      disposeTex(tex.floodHeadLight);
      disposeTex(tex.floodHeadDark);
      disposeTex(tex.skyLight);
      disposeTex(tex.skyDark);
      disposeTex(tex.glow);
      disposeTex(tex.hawkEyeFade);
      disposeTex(tex.jumboLive);
      if (this._batterJerseyCache) {
        for (const cachedJersey of this._batterJerseyCache.values()) {
          disposeTex(cachedJersey);
        }
        this._batterJerseyCache.clear();
      }
      disposeTex(tex.batterPad?.map);
      disposeTex(tex.batterPad?.bumpMap);
      disposeTex(tex.batterPad?.normalMap);
      disposeTex(tex.batterPad?.roughnessMap);
      disposeTex(tex.batterPad?.aoMap);
      disposeTex(tex.batterGlove?.map);
      disposeTex(tex.batterGlove?.bumpMap);
      disposeTex(tex.batterGlove?.normalMap);
      disposeTex(tex.batterGlove?.roughnessMap);
      disposeTex(tex.batterGlove?.aoMap);
      disposeTex(tex.batterHelmet);
      disposeTex(tex.contactShadow);
      disposeTex(tex.fabricWeave);
      disposeTex(tex.fabricPbr?.normalMap);
      disposeTex(tex.fabricPbr?.roughnessMap);
      disposeTex(tex.fabricPbr?.aoMap);
      disposeTex(tex.concrete?.map);
      disposeTex(tex.concrete?.normalMap);
      disposeTex(tex.concrete?.roughnessMap);
      disposeTex(tex.concrete?.aoMap);
      disposeTex(tex.pavilionPbr?.normalMap);
      disposeTex(tex.pavilionPbr?.roughnessMap);
      disposeTex(tex.pavilionPbr?.aoMap);
      disposeTex(tex.helmetPbr?.normalMap);
      disposeTex(tex.helmetPbr?.roughnessMap);
      disposeTex(tex.helmetPbr?.aoMap);
      disposeTex(tex.crowdPbr?.normalMap);
      disposeTex(tex.crowdPbr?.aoMap);
      disposeTex(tex.particleSmoke);
      disposeTex(tex.particleSpark);
      disposeTex(tex.particleGrass);
      disposeTex(tex.pavilionClockLight);
      disposeTex(tex.pavilionClockDark);
      disposeTex(tex.pavilionLight);
      disposeTex(tex.pavilionDark);
    }

    const disposedEnvTargets = new Set();
    if (this._envTargets) {
      for (const rt of [this._envTargets.light, this._envTargets.dark]) {
        if (rt && !disposedEnvTargets.has(rt)) {
          rt.dispose();
          disposedEnvTargets.add(rt);
        }
      }
      this._envTargets = { light: null, dark: null };
    }
    if (this.envRenderTarget && !disposedEnvTargets.has(this.envRenderTarget)) {
      this.envRenderTarget.dispose();
    }
    this.envRenderTarget = null;

    this.renderer.dispose();
    const dom = this.renderer.domElement;
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
