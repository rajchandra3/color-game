import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isWebGLAvailable } from './ColorStudioScene.js';
import {
  createAshStumpTextures,
  createBatterJerseyTexture,
  createBoundaryBoardTexture,
  createCricketBallTextures,
  createFasciaRibbonTexture,
  createFloodlightGlowTexture,
  createFloodlightHeadTexture,
  createHawkEyeFadeTexture,
  createJumbotronTexture,
  createOutfieldTextures,
  createPitchTextures,
  createSeededNoise,
  createSkyDomeTexture,
  createStadiumCrowdTexture,
  createWillowBatTextures,
  drawJumbotronCanvas,
} from './worldCricketTextures.js';

export { isWebGLAvailable };

export const PITCH_STUMP_Z = 10.06;
export const POPPING_CREASE_Z = 8.84;
export const STUMP_HEIGHT_VISUAL = 0.73;
export const STUMP_HALF_WIDTH_VISUAL = 0.1143;
export const BALL_RADIUS_VISUAL = 0.068; // Scaled for crisp readability across clay pitch & sightscreens
export const CONTACT_HITSTOP_SEC = 0.055;
export const IMPACT_SWING_SNAP_PROGRESS = 0.36;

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
      background: 0x060d1c,
      fogColor: 0x081122,
      fogDensity: 0.0024,
      exposure: 1.04,
      envIntensity: 0.36,
      keyLightColor: 0xeaf2ff,
      keyLightIntensity: 2.15,
      keyLightPos: [18, 36, 12],
      rimLightColor: 0x9bc4ff,
      rimLightIntensity: 0.88,
      rimLightPos: [-24, 28, -22],
      hemiSky: 0x1d345c,
      hemiGround: 0x0b1c12,
      hemiIntensity: 0.36,
      ballColor: 0xf3f1ea,
      ballEmissive: 0x202730,
      ballEmissiveIntensity: 0.18,
      ballClearcoat: 0.9,
      ballClearcoatRoughness: 0.14,
      sightscreenHex: 0x171f2c,
      roofHex: 0x1e2838,
      pylonMetalHex: 0x2a3545,
      lampEmissive: 0xf2f8ff,
      lampEmissiveIntensity: 2.9,
      showFloodlightCones: true,
      bailIdleColor: 0xffd7a0,
      bailIdleEmissive: 0xff6a1a,
      bailIdleEmissiveIntensity: 2.2,
      stumpLedEmissive: 0xff4d1a,
      stumpLedIntensity: 0.85,
      stumpBaseColor: 0xe7d6b8,
      pitchTint: 0xc2b094,
      pitchRoughness: 0.68,
      jumboEmissiveIntensity: 0.95,
      fasciaEmissiveIntensity: 1.35,
    };
  }
  return {
    isDark: false,
    background: 0x5d9ee0,
    fogColor: 0xe8ddc6,
    fogDensity: 0.0014,
    exposure: 1.04,
    envIntensity: 0.64,
    keyLightColor: 0xffdfaa,
    keyLightIntensity: 2.85,
    keyLightPos: [34, 19, 14],
    rimLightColor: 0xffe4bc,
    rimLightIntensity: 0.45,
    rimLightPos: [-20, 14, -22],
    hemiSky: 0x89bef0,
    hemiGround: 0x3b5c2c,
    hemiIntensity: 0.66,
    ballColor: 0x8b1419,
    ballEmissive: 0x120203,
    ballEmissiveIntensity: 0.05,
    ballClearcoat: 0.92,
    ballClearcoatRoughness: 0.14,
    sightscreenHex: 0xf4f2ea,
    roofHex: 0xdce2e8,
    pylonMetalHex: 0x566270,
    lampEmissive: 0x8c96a4,
    lampEmissiveIntensity: 0.1,
    showFloodlightCones: false,
    bailIdleColor: 0xf6ebd2,
    bailIdleEmissive: 0x000000,
    bailIdleEmissiveIntensity: 0,
    stumpLedEmissive: 0x000000,
    stumpLedIntensity: 0,
    stumpBaseColor: 0xf2e4ca,
    pitchTint: 0xffffff,
    pitchRoughness: 0.84,
    jumboEmissiveIntensity: 0.42,
    fasciaEmissiveIntensity: 0.12,
  };
}

export function computeCricketCameraFraming(aspect = 1) {
  const safeAspect = Math.max(0.38, Math.min(2.6, Number(aspect) || 1));
  if (safeAspect < 1.0) {
    const t = Math.min(1, Math.max(0, (1.0 - safeAspect) / 0.56));
    const fov = Math.round((49 + t * 9.5) * 10) / 10;
    return {
      fov,
      position: [0.1, Number((2.68 + t * 0.18).toFixed(2)), Number((16.8 + t * 0.85).toFixed(2))],
      lookAt: [0, 0.72, -3.5],
    };
  }
  return {
    fov: 45,
    position: [0.16, 2.65, 16.4],
    lookAt: [0, 0.72, -3.5],
  };
}

const VALID_SHOT_STYLES = new Set(['drive', 'pull', 'cut', 'loft', 'helicopter', 'flick', 'defend']);

export function resolveBatterShotStyle(state) {
  const explicit = state?.bat?.shotStyle || state?.activeShotContext?.shotStyle;
  if (typeof explicit === 'string' && VALID_SHOT_STYLES.has(explicit)) {
    return explicit;
  }
  const shotName = String(state?.activeShotContext?.shotName || state?.lastShot?.shotName || '').toLowerCase();
  if (shotName.includes('helicopter')) return 'helicopter';
  if (shotName.includes('pull') || shotName.includes('hook')) return 'pull';
  if (shotName.includes('cut')) return 'cut';
  if (shotName.includes('flick') || shotName.includes('glance')) return 'flick';
  if (shotName.includes('defen') || shotName.includes('push')) return 'defend';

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

export function buildJumbotronState(simState) {
  if (!simState) {
    return { hasLiveScore: false, bannerType: null, key: 'preview' };
  }
  const phase = simState.phase || 'ready';
  const teamCode = String(simState.playerTeam?.code || 'IND').toUpperCase();
  const oppCode = String(simState.opponentTeam?.code || 'AUS').toUpperCase();
  const runs = Math.max(0, Number(simState.runs) || 0);
  const wickets = Math.max(0, Number(simState.wickets) || 0);
  const oversText = String(simState.oversText || '0.0');
  const targetRuns = Number.isFinite(Number(simState.targetRuns)) ? Number(simState.targetRuns) : null;
  const lastShot = simState.lastShot || null;

  let bannerType = null;
  let distanceM = 0;
  let shotName = '';
  let dismissalLabel = '';

  const isWicketPhase = phase === 'bowled' || phase === 'lbw' || phase === 'caught';
  if (isWicketPhase || (phase === 'ball_result' && lastShot?.isWicket)) {
    bannerType = 'wicket';
    dismissalLabel = String(
      lastShot?.dismissalType || (phase === 'bowled' ? 'BOWLED' : phase === 'lbw' ? 'LBW' : 'CAUGHT')
    ).toUpperCase();
  } else if (phase === 'ball_result' && (lastShot?.isSix || lastShot?.runs === 6)) {
    bannerType = 'six';
    distanceM = Math.round(Number(lastShot?.distanceM) || 0);
    shotName = String(lastShot?.shotName || 'MAXIMUM SIX');
  } else if (phase === 'ball_result' && (lastShot?.isBoundary4 || lastShot?.runs === 4)) {
    bannerType = 'four';
    distanceM = Math.round(Number(lastShot?.distanceM) || 0);
    shotName = String(lastShot?.shotName || 'BOUNDARY FOUR');
  }

  const key = `${teamCode}|${oppCode}|${runs}|${wickets}|${oversText}|${targetRuns ?? ''}|${bannerType ?? 'live'}|${distanceM}|${dismissalLabel}`;
  return {
    hasLiveScore: true,
    teamCode,
    oppCode,
    runs,
    wickets,
    oversText,
    targetRuns,
    bannerType,
    distanceM,
    shotName,
    dismissalLabel,
    key,
  };
}

export function computeBatterSwingPose(
  progress,
  { directionDeg = 0, loft = false, shotStyle = 'drive', pitchLength = 'good' } = {}
) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const sRad = THREE.MathUtils.degToRad(Math.max(-75, Math.min(75, Number(directionDeg) || 0)));
  const loftBoost = loft ? 1 : 0;
  const style = VALID_SHOT_STYLES.has(shotStyle) ? shotStyle : 'drive';
  const isBackFoot = style === 'pull' || style === 'cut' || (pitchLength === 'short' && style !== 'helicopter');

  const impactT = 0.36;
  const isDownswing = p < impactT;
  const phaseT = isDownswing ? p / impactT : (p - impactT) / (1 - impactT);
  const ease = isDownswing ? 1 - Math.pow(1 - phaseT, 3) : 1 - Math.pow(1 - phaseT, 2);

  // Footwork & group translation (front-foot stride on full/good drives; back-foot weight transfer & pivot on pulls/cuts)
  const strideZ = isBackFoot ? 0.13 : (style === 'defend' ? -0.14 : -0.22);
  const strideX = style === 'cut' ? -0.08 : sRad * 0.12;

  const frontLegImpactPos = isBackFoot
    ? [0.09, 0.02, -0.24]
    : [0.08 + sRad * 0.05, 0, -0.37];
  const frontLegImpactRot = isBackFoot
    ? [0.14, 0.42, 0.04]
    : [-0.22, -sRad * 0.18, -0.04];
  const backLegImpactPos = isBackFoot
    ? [-0.08, -0.03, 0.22]
    : [-0.07, 0, 0.23];
  const backLegImpactRot = isBackFoot
    ? [-0.14, -0.36, 0.05]
    : [0.24, 0.12, 0.03];

  const legBlend = isDownswing ? ease : 1;
  const frontLegPos = [
    THREE.MathUtils.lerp(0.06, frontLegImpactPos[0], legBlend),
    THREE.MathUtils.lerp(0, frontLegImpactPos[1], legBlend),
    THREE.MathUtils.lerp(-0.18, frontLegImpactPos[2], legBlend),
  ];
  const frontLegRot = [
    THREE.MathUtils.lerp(0, frontLegImpactRot[0], legBlend),
    THREE.MathUtils.lerp(0, frontLegImpactRot[1], legBlend),
    THREE.MathUtils.lerp(0, frontLegImpactRot[2], legBlend),
  ];
  const backLegPos = [
    THREE.MathUtils.lerp(-0.06, backLegImpactPos[0], legBlend),
    THREE.MathUtils.lerp(0, backLegImpactPos[1], legBlend),
    THREE.MathUtils.lerp(0.18, backLegImpactPos[2], legBlend),
  ];
  const backLegRot = [
    THREE.MathUtils.lerp(0, backLegImpactRot[0], legBlend),
    THREE.MathUtils.lerp(0, backLegImpactRot[1], legBlend),
    THREE.MathUtils.lerp(0, backLegImpactRot[2], legBlend),
  ];

  const pelvisDipY = THREE.MathUtils.lerp(0, isBackFoot ? -0.035 : -0.048, legBlend);

  // Shot-specific torso & bat arcs (backlift -> impact -> follow-through)
  let impactTorso = [0.24 - loftBoost * 0.16, 0.42 - sRad * 0.5, 0];
  let finishTorso = [0.06 - loftBoost * 0.12, 0.56 - sRad * 0.62, 0];
  let impactBatPos = [-0.22 + sRad * 0.28, 0.94 - loftBoost * 0.04, POPPING_CREASE_Z - 0.26];
  let finishBatPos = [-0.24 + sRad * 0.34, 1.24 + loftBoost * 0.14, POPPING_CREASE_Z - 0.12];
  let impactBatRot = [-0.82 - loftBoost * 0.3, -sRad * 0.85, -sRad * 0.42];
  let finishBatRot = [-1.28 - loftBoost * 0.34, -sRad * 1.02 - 0.18, -sRad * 0.48 - 0.2];

  if (style === 'pull') {
    // Horizontal cross-bat hook/pull whip to leg side
    impactTorso = [0.06, 0.82, -0.14];
    finishTorso = [-0.04, 1.18, -0.18];
    impactBatPos = [-0.34, 1.12, POPPING_CREASE_Z - 0.04];
    finishBatPos = [-0.56, 1.24, POPPING_CREASE_Z + 0.18];
    impactBatRot = [-0.32, 0.72, 1.24];
    finishBatRot = [-0.48, 1.48, 1.42];
  } else if (style === 'cut') {
    // Late square cut slashing wide outside off-stump
    impactTorso = [0.1, -0.36, 0.12];
    finishTorso = [0.04, -0.58, 0.16];
    impactBatPos = [0.04, 1.06, POPPING_CREASE_Z - 0.02];
    finishBatPos = [0.16, 1.02, POPPING_CREASE_Z + 0.14];
    impactBatRot = [-0.46, -0.96, -1.04];
    finishBatRot = [-0.74, -1.32, -1.18];
  } else if (style === 'helicopter') {
    // Full whip upward into high overhead helicopter wrist finish
    impactTorso = [-0.02, 0.68, -0.12];
    finishTorso = [-0.14, 1.06, -0.22];
    impactBatPos = [-0.26, 0.92, POPPING_CREASE_Z - 0.22];
    finishBatPos = [-0.48, 1.42, POPPING_CREASE_Z + 0.04];
    impactBatRot = [-1.08, 0.38, 0.56];
    finishBatRot = [-1.82, 1.24, 1.52];
  } else if (style === 'loft') {
    // High-power lofted arc clearing the boundary
    impactTorso = [0.02, 0.46 - sRad * 0.52, -0.06];
    finishTorso = [-0.12, 0.68 - sRad * 0.64, -0.1];
    impactBatPos = [-0.2 + sRad * 0.28, 0.9, POPPING_CREASE_Z - 0.26];
    finishBatPos = [-0.24 + sRad * 0.36, 1.38, POPPING_CREASE_Z - 0.08];
    impactBatRot = [-1.04, -sRad * 0.88, -sRad * 0.44];
    finishBatRot = [-1.62, -sRad * 1.08 - 0.22, -sRad * 0.5 - 0.26];
  } else if (style === 'flick') {
    // Wristy leg-side whip with closed bat face
    impactTorso = [0.16, 0.62, -0.06];
    finishTorso = [0.06, 0.92, -0.08];
    impactBatPos = [-0.32, 0.94, POPPING_CREASE_Z - 0.18];
    finishBatPos = [-0.48, 1.26, POPPING_CREASE_Z + 0.06];
    impactBatRot = [-0.76, 0.64, 0.52];
    finishBatRot = [-1.14, 1.08, 0.86];
  } else if (style === 'defend') {
    // Compact dead-hand forward defensive push
    impactTorso = [0.3, 0.14, 0];
    finishTorso = [0.28, 0.18, 0];
    impactBatPos = [-0.34, 0.92, POPPING_CREASE_Z - 0.16];
    finishBatPos = [-0.34, 0.94, POPPING_CREASE_Z - 0.14];
    impactBatRot = [-0.24, -sRad * 0.28, 0.04];
    finishBatRot = [-0.32, -sRad * 0.32, 0.04];
  }

  const groupPos = [
    THREE.MathUtils.lerp(-0.66, -0.58 + strideX, legBlend),
    0,
    THREE.MathUtils.lerp(POPPING_CREASE_Z + 0.04, POPPING_CREASE_Z + 0.04 + strideZ, legBlend),
  ];

  const startTorso = [0.12, -0.28, 0];
  const startBatPos = [-0.48, 1.14, POPPING_CREASE_Z + 0.14];
  const startBatRot = [0.62, -0.28, 0.18];

  const lerp3 = (a, b, t) => [
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t),
  ];

  return {
    groupPos,
    pelvisDipY,
    torsoRot: isDownswing ? lerp3(startTorso, impactTorso, ease) : lerp3(impactTorso, finishTorso, ease),
    batPos: isDownswing ? lerp3(startBatPos, impactBatPos, ease) : lerp3(impactBatPos, finishBatPos, ease),
    batRot: isDownswing ? lerp3(startBatRot, impactBatRot, ease) : lerp3(impactBatRot, finishBatRot, ease),
    frontLegPos,
    frontLegRot,
    backLegPos,
    backLegRot,
  };
}

function createSculptedBatBladeGeometry() {
  // Cross-section in 2D (x = width, y = depth), hero-scaled ~1.22x for crisp foreground presence:
  // Flat hitting face at y = +0.026 (becomes -Z facing bowler after -PI/2 X-rotation)
  // Peaked ridge spine at y = -0.062 (becomes +Z facing camera after -PI/2 X-rotation)
  const shape = new THREE.Shape();
  shape.moveTo(-0.084, 0.026);
  shape.lineTo(0.084, 0.026);
  shape.quadraticCurveTo(0.091, 0.026, 0.091, 0.015);
  shape.lineTo(0.088, -0.015);
  shape.quadraticCurveTo(0.044, -0.046, 0.01, -0.062);
  shape.quadraticCurveTo(0, -0.066, -0.01, -0.062);
  shape.quadraticCurveTo(-0.044, -0.046, -0.088, -0.015);
  shape.lineTo(-0.091, 0.015);
  shape.quadraticCurveTo(-0.091, 0.026, -0.084, 0.026);

  const bladeHeight = 0.75;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bladeHeight,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    steps: 6,
  });

  // Rotate so extrusion axis +Z becomes vertical +Y (0 at toe, bladeHeight at shoulder)
  geo.rotateX(-Math.PI / 2);

  // Subtle realistic willow taper at shoulders (top 18%) and sweet-spot belly swell
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const normY = Math.max(0, Math.min(1, y / bladeHeight));

    // Taper width smoothly into shoulders near handle splice
    if (normY > 0.8) {
      const shoulderT = (normY - 0.8) / 0.2;
      x *= 1 - shoulderT * 0.48;
      if (z > 0) z *= 1 - shoulderT * 0.36;
    }
    // Sweet-spot belly prominence around normY = 0.34
    if (z > 0.006) {
      const belly = Math.exp(-Math.pow((normY - 0.34) / 0.28, 2));
      z *= 0.84 + belly * 0.34;
    }

    pos.setXYZ(i, x, y, z);
    uvs[i * 2] = Math.max(0, Math.min(1, (x + 0.094) / 0.188));
    uvs[i * 2 + 1] = normY;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export class WorldCricketLeague3DScene {
  constructor(
    container,
    { isDark = false, playerTeam = null, opponentTeam = null, rendererFactory = null } = {}
  ) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.disposed = false;
    this._isOffscreen = false;
    this._isPaused = false;
    this.rafId = null;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.elapsedTime = 0;

    this.playerColors = normalizeTeamColors(playerTeam, 0x1b5fd1, 0xf58220);
    this.opponentColors = normalizeTeamColors(opponentTeam, 0xd4a017, 0x146b3a);
    this._playerTeamKey = playerTeam?.id || '';
    this._opponentTeamKey = opponentTeam?.id || '';

    this.simState = null;
    this.particles = [];
    this.hawkEyeMesh = null;
    this.hawkEyePointCount = 0;
    this.envRenderTarget = null;
    this._lastBounceBallKey = '';
    this._lastImpactKey = '';
    this._lastSwingKey = '';
    this._lastBowledKey = '';
    this._lastFireworksKey = '';
    this._lastFlashKey = '';
    this._lastJumboKey = '';
    this._followDollySign = 1;
    this._flightTrailPoints = [];

    // Animation transient state
    this.swingAnim = {
      active: false,
      timer: 0,
      duration: 0.42,
      directionDeg: 0,
      loft: false,
      shotStyle: 'drive',
      pitchLength: 'good',
      contactSnapped: false,
      hitstopTimer: 0,
      visualProgress: 0,
    };
    this.impactPunchTimer = 0;
    this.wicketFlashTimer = 0;
    this.ballInPlayTime = 0;
    this.stadiumFlash = {
      active: false,
      timer: 0,
      duration: 1.65,
      hex: 0xf5b841,
    };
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
    this._camFraming = computeCricketCameraFraming(width / height);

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
      Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)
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
    this._buildFielders();
    this._buildVfxHelpers();

    this._applyTheme(this.isDark);
    this._applyTeamColors();
    this._update(0.001);
    this._renderFrame();
    this._bindObservers();
    this._startLoop();
  }

  _renderFrame() {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return;
    this.renderer.render(this.scene, this.camera);
  }

  _initTextures() {
    this._textures = {
      pitch: createPitchTextures(),
      outfieldLight: createOutfieldTextures(false),
      outfieldDark: createOutfieldTextures(true),
      willow: createWillowBatTextures(),
      ballLight: createCricketBallTextures(false),
      ballDark: createCricketBallTextures(true),
      stump: createAshStumpTextures(),
      boundaryLight: createBoundaryBoardTexture(false),
      boundaryDark: createBoundaryBoardTexture(true),
      crowdLight: createStadiumCrowdTexture(false),
      crowdDark: createStadiumCrowdTexture(true),
      fasciaLight: createFasciaRibbonTexture(false),
      fasciaDark: createFasciaRibbonTexture(true),
      floodHeadLight: createFloodlightHeadTexture(false),
      floodHeadDark: createFloodlightHeadTexture(true),
      skyLight: createSkyDomeTexture(false),
      skyDark: createSkyDomeTexture(true),
      glow: createFloodlightGlowTexture(),
      hawkEyeFade: createHawkEyeFadeTexture(),
      jumboLive: createJumbotronTexture(this.isDark, null),
      batterJersey: createBatterJerseyTexture(this.playerColors.primary, this.playerColors.accent, '10'),
    };
  }

  _setupEnvironmentIBL() {
    if (
      typeof this.renderer?.getContext !== 'function' ||
      typeof this.renderer?.compile !== 'function' ||
      !this.renderer.capabilities
    ) {
      return;
    }
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      this.envRenderTarget = null;
    }
  }

  _setupLighting() {
    const pal = getCricketThemePalette(this.isDark);
    this.hemiLight = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(pal.keyLightColor, pal.keyLightIntensity);
    this.keyLight.position.set(...pal.keyLightPos);
    this.keyLight.castShadow = true;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const shadowSize = computeShadowMapSize(vw);
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 20;
    this.keyLight.shadow.camera.bottom = -20;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(pal.rimLightColor, pal.rimLightIntensity);
    this.rimLight.position.set(...pal.rimLightPos);
    this.scene.add(this.rimLight);
  }

  _buildSkyAndStadium() {
    const pal = getCricketThemePalette(this.isDark);

    // Panoramic sky dome
    const skyGeo = new THREE.SphereGeometry(220, 32, 20);
    this.skyMat = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      color: 0xffffff,
      map: this.isDark ? this._textures.skyDark : this._textures.skyLight,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    // Crisp THREE.Points night starfield (Dark mode only, zero equirectangular UV smearing on upward pans!)
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starRand = createSeededNoise(4040);
    for (let i = 0; i < starCount; i += 1) {
      const theta = starRand() * Math.PI * 2;
      // Distribute across upper sky dome (elevation 10° to 85°)
      const elev = 0.17 + starRand() * 1.3;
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

    // Mowed circular outfield ground (radius 76m; boundary rope at 68m)
    const outfieldGeo = new THREE.CircleGeometry(76, 72);
    this.outfieldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.outfieldMesh = new THREE.Mesh(outfieldGeo, this.outfieldMat);
    this.outfieldMesh.rotation.x = -Math.PI / 2;
    this.outfieldMesh.position.y = 0;
    this.outfieldMesh.receiveShadow = true;
    this.scene.add(this.outfieldMesh);

    // Perimeter LED advertising boundary cushions (radius 68.3m).
    // Negative X-scale flips triangle winding inward AND reverses horizontal UVs so LED text reads left-to-right!
    const boundaryGeo = new THREE.CylinderGeometry(68.3, 68.3, 1.05, 72, 1, true);
    boundaryGeo.scale(-1, 1, 1);
    boundaryGeo.computeVertexNormals();
    this.boundaryMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.12,
      side: THREE.FrontSide,
    });
    this.boundaryMesh = new THREE.Mesh(boundaryGeo, this.boundaryMat);
    this.boundaryMesh.position.y = 0.52;
    this.scene.add(this.boundaryMesh);

    // White padded top rope trim on boundary
    const ropeGeo = new THREE.TorusGeometry(68.0, 0.14, 10, 72);
    this.ropeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2eb,
      roughness: 0.6,
      metalness: 0.05,
    });
    const ropeMesh = new THREE.Mesh(ropeGeo, this.ropeMat);
    ropeMesh.rotation.x = Math.PI / 2;
    ropeMesh.position.y = 0.14;
    this.scene.add(ropeMesh);

    // Multi-tier stadium seating bowl (lower + upper concrete decks with procedural crowd)
    this.crowdMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.BackSide,
    });
    const lowerBowlGeo = new THREE.CylinderGeometry(83, 72, 9.8, 64, 1, true);
    this.lowerBowl = new THREE.Mesh(lowerBowlGeo, this.crowdMat);
    this.lowerBowl.position.y = 4.9;
    this.scene.add(this.lowerBowl);

    const upperBowlGeo = new THREE.CylinderGeometry(94, 84, 9.8, 64, 1, true);
    this.upperBowl = new THREE.Mesh(upperBowlGeo, this.crowdMat);
    this.upperBowl.position.y = 14.9;
    this.scene.add(this.upperBowl);

    // Mid-concourse 360-degree LED stadium fascia ribbon (flipped inward so text reads left-to-right)
    const fasciaGeo = new THREE.CylinderGeometry(83.4, 83.4, 1.45, 64, 1, true);
    fasciaGeo.scale(-1, 1, 1);
    fasciaGeo.computeVertexNormals();
    this.fasciaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: pal.fasciaEmissiveIntensity,
      roughness: 0.35,
      metalness: 0.12,
      side: THREE.FrontSide,
    });
    const fascia = new THREE.Mesh(fasciaGeo, this.fasciaMat);
    fascia.position.y = 9.9;
    this.scene.add(fascia);

    // Cantilevered stadium roof canopy ring (inner 74m, outer 96m)
    const canopyGeo = new THREE.RingGeometry(74, 96, 64);
    this.roofMat = new THREE.MeshStandardMaterial({
      color: pal.roofHex,
      roughness: 0.48,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(canopyGeo, this.roofMat);
    canopy.rotation.x = Math.PI / 2;
    canopy.position.y = 20.2;
    this.scene.add(canopy);

    // Giant broadcast sightscreen behind the bowler's arm (z = -63.5)
    this.sightscreenMat = new THREE.MeshStandardMaterial({
      color: pal.sightscreenHex,
      roughness: 0.85,
      metalness: 0.04,
    });
    const sightGeo = new THREE.BoxGeometry(15.5, 6.8, 0.45);
    this.sightscreenMesh = new THREE.Mesh(sightGeo, this.sightscreenMat);
    this.sightscreenMesh.position.set(0, 3.55, -63.5);
    this.scene.add(this.sightscreenMesh);

    const sightFrameMat = new THREE.MeshStandardMaterial({
      color: 0x262e38,
      roughness: 0.5,
      metalness: 0.5,
    });
    const sightFrameGeo = new THREE.BoxGeometry(16.1, 7.2, 0.3);
    const sightFrame = new THREE.Mesh(sightFrameGeo, sightFrameMat);
    sightFrame.position.set(0, 3.55, -63.8);
    this.scene.add(sightFrame);

    // Giant stadium broadcast LED jumbotron above far pavilion
    const jumboFrame = new THREE.Mesh(new THREE.BoxGeometry(19.6, 7.2, 0.8), sightFrameMat);
    jumboFrame.position.set(0, 15.0, -80.8);
    this.scene.add(jumboFrame);

    this.jumboScreenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: pal.jumboEmissiveIntensity,
      roughness: 0.28,
      metalness: 0.05,
    });
    const jumboScreen = new THREE.Mesh(new THREE.PlaneGeometry(18.6, 6.2), this.jumboScreenMat);
    jumboScreen.position.set(0, 15.0, -80.35);
    this.scene.add(jumboScreen);

    // 4 Towering lattice steel stadium floodlight pylons OUTSIDE the stadium rim (radius ~99m > 96m canopy)
    this._buildFloodlightTowers();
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

    // All 4 towers sit strictly OUTSIDE the 96m stadium roof canopy (radius ~99m) rising proudly above the upper rim.
    // Northern towers at (±21.5, z=-97) frame cleanly inside both 1440x900 Desktop & 390x844 Mobile skies!
    const towerCoords = [
      { x: -21.5, z: -97, h: 27.6, isNorthern: true },
      { x: 21.5, z: -97, h: 27.6, isNorthern: true },
      { x: -76, z: 64, h: 28.0, isNorthern: false },
      { x: 76, z: 64, h: 28.0, isNorthern: false },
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
  }

  _buildPitchAndCrease() {
    const pitchGeo = new THREE.BoxGeometry(3.3, 0.024, 23.2);
    this.pitchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this._textures.pitch.map || null,
      roughnessMap: this._textures.pitch.roughnessMap || null,
      bumpMap: this._textures.pitch.bumpMap || null,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.02,
    });
    this.pitchMesh = new THREE.Mesh(pitchGeo, this.pitchMat);
    this.pitchMesh.position.set(0, 0.008, 0);
    this.pitchMesh.receiveShadow = true;
    this.scene.add(this.pitchMesh);
  }

  _buildWickets() {
    this.stumpMat = new THREE.MeshStandardMaterial({
      color: 0xf2e4ca,
      map: this._textures.stump.map || null,
      bumpMap: this._textures.stump.bumpMap || null,
      bumpScale: 0.006,
      roughness: 0.48,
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
        bail.add(barrel);
        bail.add(spigot);
        bail.position.set(bx, STUMP_HEIGHT_VISUAL + 0.016, zPos);
        bail.userData.basePos = new THREE.Vector3(bx, STUMP_HEIGHT_VISUAL + 0.016, zPos);
        this.scene.add(bail);
        bails.push(bail);
      }
      return { stumps, bails };
    };

    const batterSet = buildSet(PITCH_STUMP_Z, true);
    const bowlerSet = buildSet(-PITCH_STUMP_Z, false);
    this.batterStumps = batterSet.stumps;
    this.batterBails = batterSet.bails;
    this.bowlerStumps = bowlerSet.stumps;
    this.bowlerBails = bowlerSet.bails;

    // Brief crimson Zing shatter point-light burst on bowled dismissal
    this.wicketFlashLight = new THREE.PointLight(0xff1433, 0, 7.5, 1.8);
    this.wicketFlashLight.position.set(0, 0.72, PITCH_STUMP_Z);
    this.scene.add(this.wicketFlashLight);
  }

  _buildHeroBat() {
    // 100% opaque batter materials (batter at x = -0.66 already clears all 3 stumps -> zero ghost depth-sorting seams!)
    this.playerJerseyMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.primary,
      roughness: 0.58,
      metalness: 0.05,
    });
    this.playerTorsoMat = new THREE.MeshStandardMaterial({
      color: this._textures.batterJersey ? 0xffffff : this.playerColors.primary,
      map: this._textures.batterJersey || null,
      roughness: 0.62,
      metalness: 0.04,
    });
    this.playerAccentMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.accent,
      roughness: 0.48,
      metalness: 0.08,
    });
    this.playerTrouserMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.primary,
      roughness: 0.68,
      metalness: 0.04,
    });
    this.playerHelmetMat = new THREE.MeshStandardMaterial({
      color: this.playerColors.primary,
      roughness: 0.42,
      metalness: 0.18,
    });
    this.padMat = new THREE.MeshStandardMaterial({
      color: 0xf4f3ee,
      roughness: 0.42,
      metalness: 0.04,
    });
    this.grilleMat = new THREE.MeshStandardMaterial({
      color: 0x3b4450,
      roughness: 0.3,
      metalness: 0.82,
    });
    this.batterSkinMat = new THREE.MeshStandardMaterial({
      color: 0xc99672,
      roughness: 0.66,
      metalness: 0.02,
    });

    // Grounded pro batter standing side-on in leg-side batting guard (x = -0.66, completely clear of all 3 stumps!)
    this.batterGroup = new THREE.Group();
    this.batterGroup.position.set(-0.66, 0, POPPING_CREASE_Z + 0.04);
    this.scene.add(this.batterGroup);

    // Flush sculpted batting leg pads (shared pad tilt eliminates kneeRoll/strap clipping) + seamless thigh/hip join
    const padShinGeo = new THREE.CylinderGeometry(0.086, 0.072, 0.5, 14);
    const padBolsterGeo = new THREE.CylinderGeometry(0.082, 0.086, 0.11, 14);
    const padTopCapGeo = new THREE.SphereGeometry(0.082, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const padStrapGeo = new THREE.CylinderGeometry(0.0875, 0.0875, 0.024, 14);
    const thighGeo = new THREE.CylinderGeometry(0.088, 0.078, 0.34, 14);
    const hipBallGeo = new THREE.SphereGeometry(0.088, 12, 10);
    const shoeGeo = new THREE.CapsuleGeometry(0.052, 0.14, 4, 8);
    shoeGeo.rotateX(Math.PI / 2);

    const buildBatterLeg = (localX, localZ, leanX) => {
      const leg = new THREE.Group();
      leg.position.set(localX, 0, localZ);

      const shoe = new THREE.Mesh(shoeGeo, this.padMat);
      shoe.position.set(0, 0.05, -0.02);
      shoe.rotation.y = Math.PI * 0.35;
      shoe.castShadow = true;
      leg.add(shoe);

      // Unified sculpted pad sub-group so shin, knee bolster, top dome, and twin straps tilt cleanly together
      const padGroup = new THREE.Group();
      padGroup.position.set(0, 0.07, 0);
      padGroup.rotation.z = leanX;
      padGroup.scale.set(1.02, 1, 1.12);

      const padShin = new THREE.Mesh(padShinGeo, this.padMat);
      padShin.position.y = 0.25;
      padShin.castShadow = true;
      padShin.receiveShadow = true;
      padGroup.add(padShin);

      const padBolster = new THREE.Mesh(padBolsterGeo, this.padMat);
      padBolster.position.y = 0.545;
      padBolster.castShadow = true;
      padGroup.add(padBolster);

      const padTopCap = new THREE.Mesh(padTopCapGeo, this.padMat);
      padTopCap.scale.set(1, 0.52, 1);
      padTopCap.position.y = 0.6;
      padGroup.add(padTopCap);

      for (const strapY of [0.18, 0.42]) {
        const strap = new THREE.Mesh(padStrapGeo, this.playerAccentMat);
        strap.position.y = strapY;
        padGroup.add(strap);
      }
      leg.add(padGroup);

      // Seamless upper thigh tucked cleanly into the pelvis socket
      const thigh = new THREE.Mesh(thighGeo, this.playerTrouserMat);
      thigh.position.set(-leanX * 0.24, 0.74, 0);
      thigh.rotation.z = -leanX * 0.45;
      thigh.castShadow = true;
      leg.add(thigh);

      const hipBall = new THREE.Mesh(hipBallGeo, this.playerTrouserMat);
      hipBall.position.set(-leanX * 0.34, 0.87, 0);
      leg.add(hipBall);

      this.batterGroup.add(leg);
      return leg;
    };

    this.batterFrontLeg = buildBatterLeg(0.06, -0.18, -0.05);
    this.batterBackLeg = buildBatterLeg(-0.06, 0.18, 0.05);

    // Sculpted athletic pelvis/waist unit bridging both thighs tightly into the jersey torso (zero gap!)
    this.batterPelvisGroup = new THREE.Group();
    this.batterPelvisGroup.position.set(0, 0, 0);
    this.batterGroup.add(this.batterPelvisGroup);

    const pelvisBlock = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 18, 14),
      this.playerTrouserMat
    );
    pelvisBlock.scale.set(0.94, 0.78, 1.32);
    pelvisBlock.position.set(0, 0.875, 0);
    pelvisBlock.castShadow = true;
    this.batterPelvisGroup.add(pelvisBlock);

    const waistBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.154, 0.056, 18),
      new THREE.MeshStandardMaterial({ color: 0x1a222d, roughness: 0.65 })
    );
    waistBelt.scale.set(0.92, 1, 1.09);
    waistBelt.position.set(0, 0.915, 0);
    this.batterPelvisGroup.add(waistBelt);

    // Side-on upper torso (coils during backlift, uncoils explosively into shot!)
    this.batterTorsoPivot = new THREE.Group();
    this.batterTorsoPivot.position.set(0, 0.9, 0);
    this.batterPelvisGroup.add(this.batterTorsoPivot);

    // Open-ended jersey torso cylinder (openEnded: true) capped seamlessly by opaque shoulderYoke so "10" NEVER prints on top!
    const torsoGeo = new THREE.CylinderGeometry(0.182, 0.148, 0.52, 20, 1, true);
    torsoGeo.rotateY(Math.PI);
    this.batterTorsoGeo = torsoGeo;
    const torso = new THREE.Mesh(torsoGeo, this.playerTorsoMat);
    torso.scale.set(0.92, 1, 1.08);
    torso.position.y = 0.26;
    torso.castShadow = true;
    this.batterTorsoPivot.add(torso);

    // Opaque rounded trapezius/shoulder yoke dome capping the open-ended torso cleanly
    const shoulderYoke = new THREE.Mesh(
      new THREE.SphereGeometry(0.183, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.playerJerseyMat
    );
    shoulderYoke.scale.set(0.925, 0.46, 1.085);
    shoulderYoke.position.y = 0.505;
    this.batterTorsoPivot.add(shoulderYoke);

    const batterNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.064, 0.1, 10),
      this.batterSkinMat
    );
    batterNeck.position.set(0.01, 0.6, -0.02);
    this.batterTorsoPivot.add(batterNeck);

    // Shoulder anchor sockets tucked cleanly inside the rounded shoulder yoke (zero boxy nubs!)
    const shoulderCapGeo = new THREE.SphereGeometry(0.062, 10, 8);
    this.batterFrontShoulder = new THREE.Mesh(shoulderCapGeo, this.playerJerseyMat);
    this.batterFrontShoulder.position.set(0.09, 0.47, -0.14);
    this.batterTorsoPivot.add(this.batterFrontShoulder);

    this.batterBackShoulder = new THREE.Mesh(shoulderCapGeo, this.playerJerseyMat);
    this.batterBackShoulder.position.set(0.03, 0.47, 0.14);
    this.batterTorsoPivot.add(this.batterBackShoulder);

    // Head + Matte Team Cricket Helmet with curved peak & metallic face grille
    this.batterHead = new THREE.Group();
    this.batterHead.position.set(0.02, 0.71, -0.03);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 12), this.batterSkinMat);
    this.batterHead.add(face);

    const helmetShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      this.playerHelmetMat
    );
    helmetShell.position.y = 0.012;
    helmetShell.castShadow = true;
    this.batterHead.add(helmetShell);

    const helmetPeak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.142, 0.016, 12, 1, false, Math.PI - 0.72, 1.44),
      this.playerAccentMat
    );
    helmetPeak.position.set(0, 0.024, -0.045);
    this.batterHead.add(helmetPeak);

    // Brushed metallic face grille bars wrapping front jaw facing bowler (-Z)
    for (const gy of [-0.015, -0.048, -0.078]) {
      const bar = new THREE.Mesh(
        new THREE.TorusGeometry(0.118, 0.0055, 6, 14, Math.PI * 0.72),
        this.grilleMat
      );
      bar.rotation.x = Math.PI / 2;
      bar.rotation.z = Math.PI + Math.PI * 0.14;
      bar.position.set(0, gy, -0.015);
      this.batterHead.add(bar);
    }
    this.batterTorsoPivot.add(this.batterHead);

    // Proper 2-segment bent arms (jersey short sleeve upper arm -> rounded elbow -> skin forearm -> batting glove)
    const upperArmGeo = new THREE.CylinderGeometry(0.052, 0.044, 1, 10);
    const elbowGeo = new THREE.SphereGeometry(0.045, 10, 8);
    const forearmGeo = new THREE.CylinderGeometry(0.042, 0.036, 1, 10);

    this.batterFrontArm = new THREE.Mesh(upperArmGeo, this.playerJerseyMat);
    this.batterFrontArm.castShadow = true;
    this.scene.add(this.batterFrontArm);
    this.batterFrontElbow = new THREE.Mesh(elbowGeo, this.batterSkinMat);
    this.scene.add(this.batterFrontElbow);
    this.batterFrontForearm = new THREE.Mesh(forearmGeo, this.batterSkinMat);
    this.batterFrontForearm.castShadow = true;
    this.scene.add(this.batterFrontForearm);

    this.batterBackArm = new THREE.Mesh(upperArmGeo, this.playerJerseyMat);
    this.batterBackArm.castShadow = true;
    this.scene.add(this.batterBackArm);
    this.batterBackElbow = new THREE.Mesh(elbowGeo, this.batterSkinMat);
    this.scene.add(this.batterBackElbow);
    this.batterBackForearm = new THREE.Mesh(forearmGeo, this.batterSkinMat);
    this.batterBackForearm.castShadow = true;
    this.scene.add(this.batterBackForearm);

    // Bat Root & Pivot (gripped directly by both padded batting gloves!)
    this.batRoot = new THREE.Group();
    this.batRoot.position.set(-0.46, 0.96, POPPING_CREASE_Z + 0.02);
    this.scene.add(this.batRoot);

    this.batPivot = new THREE.Group();
    this.batRoot.add(this.batPivot);

    // Rubber chevron grip handle hanging from y = 0 down to y = -0.34
    const handleGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.34, 16);
    this.batGripMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this._textures.willow.gripMap || null,
      bumpMap: this._textures.willow.gripBumpMap || null,
      bumpScale: 0.009,
      roughness: 0.82,
      metalness: 0.04,
    });
    const handleMesh = new THREE.Mesh(handleGeo, this.batGripMat);
    handleMesh.position.set(0, -0.165, 0);
    handleMesh.castShadow = true;
    this.batPivot.add(handleMesh);

    // Padded batting gloves mounted directly onto the handle so hands NEVER detach from bat
    const gloveGeo = new THREE.CapsuleGeometry(0.044, 0.06, 6, 10);
    const cuffGeo = new THREE.CylinderGeometry(0.046, 0.044, 0.036, 10);

    this.batTopGlove = new THREE.Group();
    this.batTopGlove.position.set(0, -0.095, 0);
    const topGloveMesh = new THREE.Mesh(gloveGeo, this.padMat);
    topGloveMesh.rotation.z = Math.PI / 2;
    topGloveMesh.castShadow = true;
    const topCuff = new THREE.Mesh(cuffGeo, this.playerAccentMat);
    topCuff.position.set(-0.04, 0, 0);
    topCuff.rotation.z = Math.PI / 2;
    this.batTopGlove.add(topGloveMesh);
    this.batTopGlove.add(topCuff);
    this.batPivot.add(this.batTopGlove);

    this.batBottomGlove = new THREE.Group();
    this.batBottomGlove.position.set(0, -0.215, 0);
    const bottomGloveMesh = new THREE.Mesh(gloveGeo, this.padMat);
    bottomGloveMesh.rotation.z = Math.PI / 2;
    bottomGloveMesh.castShadow = true;
    const bottomCuff = new THREE.Mesh(cuffGeo, this.playerAccentMat);
    bottomCuff.position.set(-0.04, 0, 0);
    bottomCuff.rotation.z = Math.PI / 2;
    this.batBottomGlove.add(bottomGloveMesh);
    this.batBottomGlove.add(bottomCuff);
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

    // Sculpted English willow blade (y = -1.07 at toe up to y = -0.32 at shoulder)
    const bladeGeo = createSculptedBatBladeGeometry();
    this.batWillowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this._textures.willow.map || null,
      bumpMap: this._textures.willow.bumpMap || null,
      bumpScale: 0.007,
      roughness: 0.38,
      metalness: 0.04,
    });
    this.batBladeMesh = new THREE.Mesh(bladeGeo, this.batWillowMat);
    this.batBladeMesh.position.set(0, -1.065, 0);
    this.batBladeMesh.castShadow = true;
    this.batBladeMesh.receiveShadow = true;
    this.batPivot.add(this.batBladeMesh);

    // Protective dark-rubber toe guard
    const toeMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e1c,
      roughness: 0.78,
      metalness: 0.05,
    });
    const toeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.026, 0.054), toeMat);
    toeMesh.position.set(0, -1.075, 0.008);
    this.batPivot.add(toeMesh);

    // Grounded contact shadow under batter's planted shoes
    const batterShadowGeo = new THREE.CircleGeometry(0.36, 20);
    this.batterShadowMat = new THREE.MeshBasicMaterial({
      color: 0x060908,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    this.batterShadowMesh = new THREE.Mesh(batterShadowGeo, this.batterShadowMat);
    this.batterShadowMesh.rotation.x = -Math.PI / 2;
    this.batterShadowMesh.scale.set(0.82, 1.35, 1);
    this.batterShadowMesh.position.set(-0.66, 0.024, POPPING_CREASE_Z + 0.04);
    this.scene.add(this.batterShadowMesh);

    // Dynamic bat contact shadow anchored directly beneath the bat blade's world XZ, fading with elevation
    const batShadowGeo = new THREE.CircleGeometry(0.16, 18);
    this.batShadowMat = new THREE.MeshBasicMaterial({
      color: 0x060908,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.batShadowMesh = new THREE.Mesh(batShadowGeo, this.batShadowMat);
    this.batShadowMesh.rotation.x = -Math.PI / 2;
    this.batShadowMesh.scale.set(1.15, 0.75, 1);
    this.batShadowMesh.position.set(-0.46, 0.025, POPPING_CREASE_Z + 0.02);
    this.scene.add(this.batShadowMesh);

    // Reusable vectors for 2-segment shoulder->elbow->glove arm kinematics & world bat shadow
    this._tmpShoulderA = new THREE.Vector3();
    this._tmpShoulderB = new THREE.Vector3();
    this._tmpGloveA = new THREE.Vector3();
    this._tmpGloveB = new THREE.Vector3();
    this._tmpElbow = new THREE.Vector3();
    this._tmpBladePos = new THREE.Vector3();
    this._tmpArmMid = new THREE.Vector3();
    this._tmpArmDir = new THREE.Vector3();
    this._upAxis = new THREE.Vector3(0, 1, 0);
  }

  _buildCricketBall() {
    const pal = getCricketThemePalette(this.isDark);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS_VISUAL, 28, 24);
    this.ballMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: pal.ballClearcoat,
      clearcoatRoughness: pal.ballClearcoatRoughness,
      bumpScale: 0.009,
      emissive: pal.ballEmissive,
      emissiveIntensity: pal.ballEmissiveIntensity,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, this.ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(-0.35, 1.9, -9.2);
    this.scene.add(this.ballMesh);

    // Glossy rim sheen / halo sprite parented to ball for crisp contrast against pitch & sightscreens
    this.ballHaloMat = new THREE.SpriteMaterial({
      map: this._textures.glow || null,
      color: this.isDark ? 0xfff5dc : 0xffd5cc,
      transparent: true,
      opacity: this.isDark ? 0.5 : 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ballHaloSprite = new THREE.Sprite(this.ballHaloMat);
    this.ballHaloSprite.scale.set(0.28, 0.28, 1);
    this.ballMesh.add(this.ballHaloSprite);

    // Pooled fading comet trail beads trailing incoming ball during delivery flight
    const trailGeo = new THREE.SphereGeometry(BALL_RADIUS_VISUAL * 0.85, 8, 8);
    this.deliveryTrailNodes = [];
    for (let i = 0; i < 8; i += 1) {
      const frac = 1 - i / 8;
      const mat = new THREE.MeshBasicMaterial({
        color: this.isDark ? 0xf8fafc : 0xfca5a5,
        transparent: true,
        opacity: 0.38 * frac * frac,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(trailGeo, mat);
      mesh.scale.setScalar(0.32 + 0.64 * frac);
      mesh.visible = false;
      this.scene.add(mesh);
      this.deliveryTrailNodes.push({ mesh, mat, baseOpacity: 0.38 * frac * frac });
    }

    // Ground contact shadow directly beneath the ball (scales smoothly with height)
    const shadowGeo = new THREE.CircleGeometry(0.16, 20);
    this.ballShadowMat = new THREE.MeshBasicMaterial({
      color: 0x060908,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.ballShadowMesh = new THREE.Mesh(shadowGeo, this.ballShadowMat);
    this.ballShadowMesh.rotation.x = -Math.PI / 2;
    this.ballShadowMesh.position.set(-0.35, 0.024, -9.2);
    this.scene.add(this.ballShadowMesh);
  }

  _buildBowler() {
    this.opponentJerseyMat = new THREE.MeshStandardMaterial({
      color: this.opponentColors.primary,
      roughness: 0.62,
      metalness: 0.05,
    });
    this.opponentAccentMat = new THREE.MeshStandardMaterial({
      color: this.opponentColors.accent,
      roughness: 0.55,
      metalness: 0.08,
    });
    this.opponentTrouserMat = new THREE.MeshStandardMaterial({
      color: this.opponentColors.primary,
      roughness: 0.72,
      metalness: 0.03,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: 0xc99672,
      roughness: 0.68,
      metalness: 0.02,
    });
    this.shoeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f0,
      roughness: 0.45,
      metalness: 0.05,
    });

    this.bowlerGroup = new THREE.Group();
    this.bowlerGroup.position.set(0.34, 0, -16.2);
    this.scene.add(this.bowlerGroup);

    this.bowlerPelvis = new THREE.Group();
    this.bowlerPelvis.position.y = 0.92;
    this.bowlerGroup.add(this.bowlerPelvis);

    // Upper torso pivot with natural athletic forward running lean
    this.bowlerTorso = new THREE.Group();
    this.bowlerPelvis.add(this.bowlerTorso);

    // Athletic V-tapered jersey torso + clear dark belt separation from trousers
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.128, 0.46, 16),
      this.opponentJerseyMat
    );
    torso.position.y = 0.28;
    torso.castShadow = true;
    this.bowlerTorso.add(torso);

    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x1b222c,
      roughness: 0.7,
      metalness: 0.1,
    });
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.05, 14), beltMat);
    belt.position.y = 0.06;
    this.bowlerTorso.add(belt);

    const chestDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.opponentJerseyMat
    );
    chestDome.scale.set(1, 0.45, 0.82);
    chestDome.position.y = 0.49;
    this.bowlerTorso.add(chestDome);

    const pelvisCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 12, 8),
      this.opponentTrouserMat
    );
    pelvisCap.scale.set(1, 0.65, 0.85);
    pelvisCap.position.y = 0.01;
    this.bowlerPelvis.add(pelvisCap);

    // Team accent chest stripe & crisp collar
    const chestBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.162, 0.12, 16),
      this.opponentAccentMat
    );
    chestBand.position.y = 0.36;
    this.bowlerTorso.add(chestBand);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.064, 0.016, 8, 14),
      this.opponentAccentMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.54;
    this.bowlerTorso.add(collar);

    // Athletic neck + head + curved sports cap visor
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.1, 10), this.skinMat);
    neck.position.y = 0.59;
    this.bowlerTorso.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), this.skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.119, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.opponentJerseyMat
    );
    capCrown.position.y = 0.015;
    headGroup.add(capCrown);

    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.135, 0.014, 12, 1, false, -0.78, 1.56),
      this.opponentAccentMat
    );
    capBrim.position.set(0, 0.026, 0.055);
    capBrim.rotation.x = 0.1;
    headGroup.add(capBrim);
    this.bowlerTorso.add(headGroup);

    // 2-segment articulated arms (upper arm + elbow pivot + forearm) with sleeve trim
    const shoulderGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const upperArmGeo = new THREE.CapsuleGeometry(0.044, 0.2, 6, 10);
    const forearmGeo = new THREE.CapsuleGeometry(0.038, 0.22, 6, 10);
    const sleeveGeo = new THREE.CylinderGeometry(0.06, 0.052, 0.2, 10);

    const buildArm = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.49, 0);
      const shoulder = new THREE.Mesh(shoulderGeo, this.opponentJerseyMat);
      pivot.add(shoulder);
      const sleeve = new THREE.Mesh(sleeveGeo, this.opponentJerseyMat);
      sleeve.position.y = -0.1;
      pivot.add(sleeve);
      const upper = new THREE.Mesh(upperArmGeo, this.skinMat);
      upper.position.y = -0.18;
      upper.castShadow = true;
      pivot.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      const forearm = new THREE.Mesh(forearmGeo, this.skinMat);
      forearm.position.y = -0.14;
      forearm.castShadow = true;
      elbow.add(forearm);
      pivot.add(elbow);

      this.bowlerTorso.add(pivot);
      return { pivot, elbow };
    };

    const leftArmRig = buildArm(0.22);
    const rightArmRig = buildArm(-0.22);
    this.bowlerLeftArm = leftArmRig.pivot;
    this.bowlerLeftElbow = leftArmRig.elbow;
    this.bowlerRightArm = rightArmRig.pivot;
    this.bowlerRightElbow = rightArmRig.elbow;

    // 2-segment articulated legs (hip -> thigh -> knee -> shin + sculpted cricket spikes)
    const thighGeo = new THREE.CapsuleGeometry(0.068, 0.3, 6, 10);
    const shinGeo = new THREE.CapsuleGeometry(0.056, 0.32, 6, 10);
    const shoeGeo = new THREE.CapsuleGeometry(0.046, 0.13, 4, 8);
    shoeGeo.rotateX(Math.PI / 2);

    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0, 0);
      const thigh = new THREE.Mesh(thighGeo, this.opponentTrouserMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      const shin = new THREE.Mesh(shinGeo, this.opponentTrouserMat);
      shin.position.y = -0.22;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new THREE.Mesh(shoeGeo, this.shoeMat);
      shoe.position.set(0, -0.44, 0.04);
      knee.add(shoe);

      hip.add(knee);
      this.bowlerPelvis.add(hip);
      return { hip, knee };
    };

    const leftLegRig = buildLeg(0.098);
    const rightLegRig = buildLeg(-0.098);
    this.bowlerLeftLeg = leftLegRig.hip;
    this.bowlerLeftKnee = leftLegRig.knee;
    this.bowlerRightLeg = rightLegRig.hip;
    this.bowlerRightKnee = rightLegRig.knee;

    // Soft grounded shadow disc under bowler's feet
    const bowlerShadowGeo = new THREE.CircleGeometry(0.42, 16);
    this.playerShadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x050807,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    this.bowlerShadowMesh = new THREE.Mesh(bowlerShadowGeo, this.playerShadowDiscMat);
    this.bowlerShadowMesh.rotation.x = -Math.PI / 2;
    this.bowlerShadowMesh.position.y = 0.024;
    this.bowlerGroup.add(this.bowlerShadowMesh);
  }

  _buildUmpire() {
    // Classic standing bowler-end Umpire silhouette behind non-striker stumps (white coat + wide-brim sun hat)
    const coatMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.72, metalness: 0.03 });
    const trouserMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.04 });
    const hatBandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

    this.umpireGroup = new THREE.Group();
    this.umpireGroup.position.set(-0.35, 0, -11.4);
    this.scene.add(this.umpireGroup);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.38, 14), this.playerShadowDiscMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.024;
    this.umpireGroup.add(shadow);

    // Legs in dark umpire trousers
    const legGeo = new THREE.CylinderGeometry(0.064, 0.056, 0.84, 10);
    for (const lx of [-0.095, 0.095]) {
      const leg = new THREE.Mesh(legGeo, trouserMat);
      leg.position.set(lx, 0.42, 0);
      leg.castShadow = true;
      this.umpireGroup.add(leg);
    }

    // White umpire long coat
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.21, 0.76, 14), coatMat);
    coat.position.y = 1.1;
    coat.castShadow = true;
    this.umpireGroup.add(coat);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.09, 10), this.skinMat);
    collar.position.y = 1.52;
    this.umpireGroup.add(collar);

    // Head + iconic wide-brim white cricket umpire sun hat
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.106, 12, 10), this.skinMat);
    head.position.y = 1.64;
    this.umpireGroup.add(head);

    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.016, 18), coatMat);
    hatBrim.position.y = 1.71;
    this.umpireGroup.add(hatBrim);

    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.11, 14), coatMat);
    hatCrown.position.y = 1.77;
    this.umpireGroup.add(hatCrown);

    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.024, 14), hatBandMat);
    hatBand.position.y = 1.73;
    this.umpireGroup.add(hatBand);

    // Articulated arms for live broadcast signals (1 arm up on Wicket, both arms up on Six!)
    const armGeo = new THREE.CapsuleGeometry(0.044, 0.44, 4, 8);
    const buildUmpireArm = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 1.42, 0);
      const sleeve = new THREE.Mesh(armGeo, coatMat);
      sleeve.position.y = -0.24;
      sleeve.castShadow = true;
      pivot.add(sleeve);
      this.umpireGroup.add(pivot);
      return pivot;
    };
    this.umpireLeftArm = buildUmpireArm(0.22);
    this.umpireRightArm = buildUmpireArm(-0.22);
  }

  _buildFielders() {
    this.fielderNodes = [];
    const torsoGeo = new THREE.CylinderGeometry(0.165, 0.122, 0.44, 12);
    const beltGeo = new THREE.CylinderGeometry(0.126, 0.126, 0.048, 12);
    const shoulderGeo = new THREE.SphereGeometry(0.06, 8, 6);
    const headGeo = new THREE.SphereGeometry(0.106, 12, 10);
    const capGeo = new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const brimGeo = new THREE.CylinderGeometry(0.122, 0.126, 0.014, 10, 1, false, -0.75, 1.5);
    const thighGeo = new THREE.CapsuleGeometry(0.062, 0.28, 4, 8);
    const shinGeo = new THREE.CapsuleGeometry(0.052, 0.28, 4, 8);
    const armGeo = new THREE.CapsuleGeometry(0.038, 0.34, 4, 8);
    const shoeGeo = new THREE.CapsuleGeometry(0.042, 0.11, 4, 6);
    shoeGeo.rotateX(Math.PI / 2);
    const shadowGeo = new THREE.CircleGeometry(0.44, 12);
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.72 });

    for (const spot of DEFAULT_FIELDER_SPOTS) {
      const group = new THREE.Group();
      group.position.set(spot.x, 0, spot.z);

      // Grounded soft shadow disc so fielders never look floating on turf
      const shadow = new THREE.Mesh(shadowGeo, this.playerShadowDiscMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      group.add(shadow);

      // Athletic ready-crouch posture (hips slightly dropped, torso leaned forward, bent knees, ready hands)
      const body = new THREE.Group();
      body.position.y = 0.82;
      group.add(body);

      const torsoPivot = new THREE.Group();
      torsoPivot.rotation.x = 0.26; // Alert forward athletic fielding lean
      body.add(torsoPivot);

      const torso = new THREE.Mesh(torsoGeo, this.opponentJerseyMat);
      torso.position.y = 0.24;
      torso.castShadow = true;
      torsoPivot.add(torso);

      const belt = new THREE.Mesh(beltGeo, beltMat);
      belt.position.y = 0.03;
      torsoPivot.add(belt);

      const leftShoulder = new THREE.Mesh(shoulderGeo, this.opponentJerseyMat);
      leftShoulder.position.set(-0.18, 0.43, 0);
      torsoPivot.add(leftShoulder);

      const rightShoulder = new THREE.Mesh(shoulderGeo, this.opponentJerseyMat);
      rightShoulder.position.set(0.18, 0.43, 0);
      torsoPivot.add(rightShoulder);

      const head = new THREE.Mesh(headGeo, this.skinMat);
      head.position.set(0, 0.62, 0.02);
      torsoPivot.add(head);

      const cap = new THREE.Mesh(capGeo, this.opponentAccentMat);
      cap.position.set(0, 0.64, 0.02);
      torsoPivot.add(cap);

      const brim = new THREE.Mesh(brimGeo, this.opponentJerseyMat);
      brim.position.set(0, 0.64, 0.07);
      torsoPivot.add(brim);

      const leftArm = new THREE.Mesh(armGeo, this.skinMat);
      leftArm.position.set(-0.2, 0.22, 0.14);
      leftArm.rotation.set(-0.42, 0, 0.18);
      torsoPivot.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, this.skinMat);
      rightArm.position.set(0.2, 0.22, 0.14);
      rightArm.rotation.set(-0.42, 0, -0.18);
      torsoPivot.add(rightArm);

      // Bent athletic ready-crouch legs (hip + knee)
      const buildFielderLeg = (xOff) => {
        const hip = new THREE.Group();
        hip.position.set(xOff, 0, 0);
        hip.rotation.x = -0.34;
        const thigh = new THREE.Mesh(thighGeo, this.opponentTrouserMat);
        thigh.position.y = -0.2;
        hip.add(thigh);
        const knee = new THREE.Group();
        knee.position.y = -0.4;
        knee.rotation.x = 0.48;
        const shin = new THREE.Mesh(shinGeo, this.opponentTrouserMat);
        shin.position.y = -0.2;
        knee.add(shin);
        const shoe = new THREE.Mesh(shoeGeo, this.shoeMat);
        shoe.position.set(0, -0.4, 0.04);
        knee.add(shoe);
        hip.add(knee);
        body.add(hip);
        return { hip, knee };
      };

      const leftLegRig = buildFielderLeg(-0.11);
      const rightLegRig = buildFielderLeg(0.11);

      group.lookAt(0, 0, POPPING_CREASE_Z);
      this.scene.add(group);
      this.fielderNodes.push({
        id: spot.id,
        group,
        body,
        torsoPivot,
        leftLeg: leftLegRig.hip,
        leftKnee: leftLegRig.knee,
        rightLeg: rightLegRig.hip,
        rightKnee: rightLegRig.knee,
        prevX: spot.x,
        prevZ: spot.z,
        stridePhase: 0,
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

    // Contracting outer concentric timing ring (shrinks 3.1x -> 1.0x as delivery approaches BAT_CONTACT_Z)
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

    this.scene.add(this.bounceMarkerGroup);

    // Shared particle geometries
    this.dustGeo = new THREE.SphereGeometry(0.036, 6, 6);
    this.sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.08);
    this.fireworkGeo = new THREE.SphereGeometry(0.22, 6, 6);
  }

  _spawnTurfDust(x, z) {
    for (let i = 0; i < 12; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: this.isDark ? 0xa39782 : 0xd5c19c,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.dustGeo, mat);
      mesh.position.set(x, 0.04, z);
      const angle = (Math.PI * 2 * i) / 12 + (i % 2) * 0.25;
      const speed = 0.8 + (i % 4) * 0.38;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: 0.85 + (i % 3) * 0.35,
        vz: Math.sin(angle) * speed,
        gravity: 3.4,
        age: 0,
        maxAge: 0.52,
        growRate: 2.2,
      });
    }
  }

  _spawnWillowSparks(x, y, z, isSweet = true) {
    const count = isSweet ? 14 : 7;
    const baseColor = isSweet ? 0xf6d365 : 0xf4f0e4;
    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / count;
      const speed = (isSweet ? 2.4 : 1.3) + (i % 3) * 0.8;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: 1.2 + (i % 4) * 0.55,
        vz: -Math.abs(Math.sin(angle)) * speed - 0.8,
        gravity: 7.5,
        age: 0,
        maxAge: isSweet ? 0.42 : 0.28,
        growRate: -0.6,
      });
    }
  }

  _spawnStadiumFireworks() {
    const burstOrigins = [
      { x: -26, y: 28.5, z: -88, hex: 0xf6d365 },
      { x: 0, y: 33.5, z: -91, hex: this.playerColors.accent },
      { x: 26, y: 28.5, z: -88, hex: this.playerColors.primary },
    ];
    for (let b = 0; b < burstOrigins.length; b += 1) {
      const origin = burstOrigins[b];
      const count = 16;
      for (let i = 0; i < count; i += 1) {
        const theta = (Math.PI * 2 * i) / count + b * 0.35;
        const elev = ((i % 4) - 1.5) * 0.42;
        const speed = 7.5 + (i % 3) * 3.2;
        const mat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xfef08a : origin.hex,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.fireworkGeo, mat);
        mesh.position.set(origin.x, origin.y, origin.z);
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          mat,
          vx: Math.cos(theta) * Math.cos(elev) * speed,
          vy: Math.sin(elev) * speed + 3.2,
          vz: Math.sin(theta) * Math.cos(elev) * speed * 0.45,
          gravity: 2.6,
          age: 0,
          maxAge: 1.55,
          growRate: -0.32,
        });
      }
    }
  }

  _triggerStadiumFlash(type) {
    const hex = type === 'six' ? 0xf5b841 : type === 'four' ? 0x10b981 : 0xff1e42;
    this.stadiumFlash.active = true;
    this.stadiumFlash.timer = this.stadiumFlash.duration;
    this.stadiumFlash.hex = hex;
  }

  _updateJumbotron(simState = this.simState, force = false) {
    const tex = this._textures?.jumboLive;
    const jumboState = buildJumbotronState(simState);
    const key = `${this.isDark ? 'D' : 'L'}|${jumboState.key}`;
    if (!force && key === this._lastJumboKey) return;
    this._lastJumboKey = key;
    if (!tex?.image || typeof tex.image.getContext !== 'function') return;
    const ctx = tex.image.getContext('2d');
    if (!ctx) return;
    drawJumbotronCanvas(ctx, tex.image.width, tex.image.height, this.isDark, jumboState);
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
      if (vecs.length === 0 || vecs[vecs.length - 1].distanceToSquared(new THREE.Vector3(x, y, z)) > 0.02) {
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
    const center = new THREE.Vector3();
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
    // Brief vivid red point-light burst on timber shatter
    this.wicketFlashTimer = 0.65;
    if (this.wicketFlashLight) {
      this.wicketFlashLight.intensity = 6.0;
    }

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
        vx: 0.35,
        vy: 2.3,
        vz: 4.8,
        rx: 8.5,
        ry: 2.1,
        rz: 3.4,
      },
      {
        mesh: this.batterStumps[2],
        vx: 1.1,
        vy: 1.4,
        vz: 2.6,
        rx: 5.5,
        ry: -1.5,
        rz: -4.2,
      },
      {
        mesh: this.batterBails[0],
        vx: -1.4,
        vy: 3.8,
        vz: 3.6,
        rx: 14,
        ry: 11,
        rz: 9,
      },
      {
        mesh: this.batterBails[1],
        vx: 1.7,
        vy: 4.2,
        vz: 4.1,
        rx: -13,
        ry: 15,
        rz: -11,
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
    this.scene.background = new THREE.Color(pal.background);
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

    // Swap procedural day/night texture maps cleanly
    const skyTex = isDark ? this._textures.skyDark : this._textures.skyLight;
    this.skyMat.map = skyTex || null;
    this.skyMat.color.setHex(skyTex ? 0xffffff : pal.background);
    this.skyMat.needsUpdate = true;
    if (this.nightStarfield) {
      this.nightStarfield.visible = isDark;
    }

    const outfieldSet = isDark ? this._textures.outfieldDark : this._textures.outfieldLight;
    this.outfieldMat.map = outfieldSet.map || null;
    this.outfieldMat.roughnessMap = outfieldSet.roughnessMap || null;
    this.outfieldMat.color.setHex(outfieldSet.map ? 0xffffff : (isDark ? 0x1e5225 : 0x347534));
    this.outfieldMat.needsUpdate = true;

    const boundaryTex = isDark ? this._textures.boundaryDark : this._textures.boundaryLight;
    this.boundaryMat.map = boundaryTex || null;
    this.boundaryMat.color.setHex(boundaryTex ? 0xffffff : (isDark ? 0x112a22 : 0x14492d));
    if (!this.stadiumFlash.active) {
      this.boundaryMat.emissive.setHex(0x000000);
      this.boundaryMat.emissiveIntensity = 0;
    }
    this.boundaryMat.needsUpdate = true;

    const crowdTex = isDark ? this._textures.crowdDark : this._textures.crowdLight;
    this.crowdMat.map = crowdTex || null;
    this.crowdMat.color.setHex(crowdTex ? 0xffffff : (isDark ? 0x18202c : 0x3b4858));
    this.crowdMat.needsUpdate = true;

    const ballSet = isDark ? this._textures.ballDark : this._textures.ballLight;
    this.ballMat.map = ballSet.map || null;
    this.ballMat.bumpMap = ballSet.bumpMap || null;
    this.ballMat.roughnessMap = ballSet.roughnessMap || null;
    this.ballMat.color.setHex(ballSet.map ? 0xffffff : pal.ballColor);
    this.ballMat.emissive.setHex(pal.ballEmissive);
    this.ballMat.emissiveIntensity = pal.ballEmissiveIntensity;
    this.ballMat.clearcoat = pal.ballClearcoat;
    this.ballMat.clearcoatRoughness = pal.ballClearcoatRoughness;
    this.ballMat.needsUpdate = true;

    if (this.ballHaloMat) {
      this.ballHaloMat.color.setHex(isDark ? 0xfff5dc : 0xffd5cc);
      this.ballHaloMat.opacity = isDark ? 0.5 : 0.34;
    }
    if (Array.isArray(this.deliveryTrailNodes)) {
      const trailHex = isDark ? 0xf8fafc : 0xfca5a5;
      for (const node of this.deliveryTrailNodes) {
        node.mat.color.setHex(trailHex);
      }
    }

    this.pitchMat.color.setHex(this._textures.pitch.map ? pal.pitchTint : (isDark ? 0x9c8b6f : 0xcab289));
    this.pitchMat.roughness = pal.pitchRoughness;

    const jumboTex = this._textures.jumboLive;
    this.jumboScreenMat.map = jumboTex || null;
    this.jumboScreenMat.emissiveMap = jumboTex || null;
    this.jumboScreenMat.color.setHex(jumboTex ? 0xffffff : 0x0f2036);
    this.jumboScreenMat.emissive.setHex(jumboTex ? 0xffffff : 0x163858);
    this.jumboScreenMat.emissiveIntensity = pal.jumboEmissiveIntensity;
    this.jumboScreenMat.needsUpdate = true;
    this._updateJumbotron(this.simState, true);

    const fasciaTex = isDark ? this._textures.fasciaDark : this._textures.fasciaLight;
    this.fasciaMat.map = fasciaTex || null;
    this.fasciaMat.emissiveMap = fasciaTex || null;
    this.fasciaMat.color.setHex(fasciaTex ? 0xffffff : pal.roofHex);
    if (!this.stadiumFlash.active) {
      this.fasciaMat.emissive.setHex(fasciaTex ? 0xffffff : (isDark ? 0x10b981 : 0x000000));
      this.fasciaMat.emissiveIntensity = pal.fasciaEmissiveIntensity;
    }
    this.fasciaMat.needsUpdate = true;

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
    this.roofMat.color.setHex(pal.roofHex);
    this.pylonMetalMat.color.setHex(pal.pylonMetalHex);

    for (const t of this.floodlightTowers) {
      t.halo.visible = pal.showFloodlightCones;
      t.scatter.visible = pal.showFloodlightCones;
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

  setTeams({ playerTeam = null, opponentTeam = null } = {}) {
    if (playerTeam) {
      this.playerColors = normalizeTeamColors(
        playerTeam,
        this.playerColors.primary,
        this.playerColors.accent
      );
    }
    if (opponentTeam) {
      this.opponentColors = normalizeTeamColors(
        opponentTeam,
        this.opponentColors.primary,
        this.opponentColors.accent
      );
    }
    this._applyTeamColors();
    this._renderFrame();
  }

  _applyTeamColors() {
    this.opponentJerseyMat?.color.setHex(this.opponentColors.primary);
    this.opponentAccentMat?.color.setHex(this.opponentColors.accent);
    // Clear contrast trouser shade derived from primary kit color (avoids monochrome peg-man look)
    const oppTrouser = new THREE.Color(this.opponentColors.primary).multiplyScalar(0.56);
    this.opponentTrouserMat?.color.copy(oppTrouser);

    // Sync grounded pro batter kit (jersey back texture, helmet, trousers, accent & bat collar) to playerTeam
    this.playerJerseyMat?.color.setHex(this.playerColors.primary);
    this.playerAccentMat?.color.setHex(this.playerColors.accent);
    this.playerHelmetMat?.color.setHex(this.playerColors.primary);
    const playerTrouser = new THREE.Color(this.playerColors.primary).multiplyScalar(0.62);
    this.playerTrouserMat?.color.copy(playerTrouser);
    this.batCollarMat?.color.setHex(this.playerColors.accent);

    if (this.playerTorsoMat && this._textures) {
      const prevTex = this._textures.batterJersey;
      const nextTex = createBatterJerseyTexture(this.playerColors.primary, this.playerColors.accent, '10');
      this._textures.batterJersey = nextTex;
      this.playerTorsoMat.map = nextTex || null;
      this.playerTorsoMat.color.setHex(nextTex ? 0xffffff : this.playerColors.primary);
      this.playerTorsoMat.needsUpdate = true;
      if (prevTex && prevTex !== nextTex && typeof prevTex.dispose === 'function') {
        prevTex.dispose();
      }
    }
  }

  syncState(simState, stepEvents = null) {
    if (!simState || this.disposed) return;
    const prevPhase = this.simState?.phase;
    this.simState = simState;

    // Auto-sync team jersey kits whenever playerTeam or opponentTeam changes (e.g. Endless over rotation / League stages)
    const nextPlayerKey = simState.playerTeam?.id || '';
    const nextOppKey = simState.opponentTeam?.id || '';
    if (
      (nextPlayerKey && nextPlayerKey !== this._playerTeamKey) ||
      (nextOppKey && nextOppKey !== this._opponentTeamKey)
    ) {
      this._playerTeamKey = nextPlayerKey || this._playerTeamKey;
      this._opponentTeamKey = nextOppKey || this._opponentTeamKey;
      this.setTeams({
        playerTeam: simState.playerTeam,
        opponentTeam: simState.opponentTeam,
      });
    }

    const phase = simState.phase || 'ready';
    const ballKey = `${simState.ballsBowled ?? 0}:${simState.delivery?.ballNumber ?? 0}`;

    // Reset wickets & transient trails on new delivery
    if ((phase === 'ready' || phase === 'runup') && prevPhase !== 'ready' && prevPhase !== 'runup') {
      this._resetBatterWickets();
      this._clearHawkEyeRibbon();
      this._clearDeliveryTrail();
      this.ballInPlayTime = 0;
      this.swingAnim.contactSnapped = false;
      this.swingAnim.hitstopTimer = 0;
    }

    // Detect bat swing trigger (bound to engine's simState.bat or fallback transition)
    const bat = simState.bat || null;
    const swingTriggered = Boolean(bat?.isSwinging || bat?.hasSwungThisBall);
    const swingId = swingTriggered ? `${ballKey}:swing` : '';
    const resolvedStyle = resolveBatterShotStyle(simState);
    const pitchLength = simState.delivery?.pitchSpot?.length || 'good';

    if (swingId && swingId !== this._lastSwingKey) {
      this._lastSwingKey = swingId;
      this.swingAnim.active = true;
      this.swingAnim.timer = 0;
      this.swingAnim.contactSnapped = false;
      this.swingAnim.hitstopTimer = 0;
      this.swingAnim.visualProgress = 0;
      this.swingAnim.directionDeg = Number(bat.swingDirectionDeg ?? simState.aimDirectionDeg ?? 0);
      this.swingAnim.loft = Boolean(bat.swingLoft ?? simState.shotLoft);
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.pitchLength = pitchLength;
    } else if (phase === 'ball_in_play' && prevPhase !== 'ball_in_play' && !this.swingAnim.active) {
      this.swingAnim.active = true;
      this.swingAnim.timer = 0;
      this.swingAnim.directionDeg = Number(simState.aimDirectionDeg ?? 0);
      this.swingAnim.loft = Boolean(simState.shotLoft);
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.pitchLength = pitchLength;
    } else if (this.swingAnim.active) {
      this.swingAnim.shotStyle = resolvedStyle;
    }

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

    // Detect willow bat impact: snap bat cleanly into 0.36 impact zone + 55ms crisp micro-hitstop freeze-frame!
    const isSweet = hasEvent('bat_sweet');
    const isEdge = hasEvent('bat_edge');
    if ((isSweet || isEdge || (phase === 'ball_in_play' && prevPhase !== 'ball_in_play')) && this._lastImpactKey !== ballKey) {
      this._lastImpactKey = ballKey;
      this.swingAnim.active = true;
      this.swingAnim.contactSnapped = true;
      this.swingAnim.visualProgress = IMPACT_SWING_SNAP_PROGRESS;
      this.swingAnim.timer = IMPACT_SWING_SNAP_PROGRESS * this.swingAnim.duration;
      this.swingAnim.hitstopTimer = CONTACT_HITSTOP_SEC;
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.pitchLength = pitchLength;

      // Lock lateral broadcast follow-camera dolly side cleanly on contact (prevents mid-flight side flips)
      const dirHint = Number(simState.ball?.vx ?? simState.activeShotContext?.vx ?? simState.aimDirectionDeg ?? 0);
      this._followDollySign = dirHint < -0.25 ? -1 : 1;

      const bx = Number(simState.ball?.x) || 0;
      const by = Math.max(0.25, Number(simState.ball?.y) || 0.72);
      const bz = Number(simState.ball?.z) || POPPING_CREASE_Z;
      const activeGrade = simState.activeShotContext?.timingGrade ?? simState.bat?.timingGrade;
      const sweetHit =
        isSweet ||
        (!isEdge && !simState.activeShotContext?.isEdge && (activeGrade === 'perfect' || activeGrade === 'good'));
      this._spawnWillowSparks(bx, by, bz, sweetHit);
      if (sweetHit) {
        this.impactPunchTimer = 0.14;
      }
    }

    // Detect bowled shatter & vivid crimson Zing LED flare
    const isBowled = phase === 'bowled' || hasEvent('wicket_bowled');
    if (isBowled && this._lastBowledKey !== ballKey) {
      this._lastBowledKey = ballKey;
      this._triggerBowledShatter(simState.stumpDebris);
    }

    // Detect boundary 4/6 & wicket celebration pulses (boundary LED boards, mid-tier fascia, fireworks on 6)
    const lastShot = simState.lastShot || null;
    const isSixResult = (phase === 'ball_result' && (lastShot?.isSix || lastShot?.runs === 6)) || hasEvent('boundary_6');
    const isFourResult = (phase === 'ball_result' && (lastShot?.isBoundary4 || lastShot?.runs === 4)) || hasEvent('boundary_4');
    const isWicketFlash =
      isBowled ||
      phase === 'lbw' ||
      phase === 'caught' ||
      (phase === 'ball_result' && Boolean(lastShot?.isWicket)) ||
      hasEvent('wicket_lbw') ||
      hasEvent('wicket_caught');

    if (isSixResult && this._lastFireworksKey !== ballKey) {
      this._lastFireworksKey = ballKey;
      this._spawnStadiumFireworks();
    }
    const flashType = isSixResult ? 'six' : isFourResult ? 'four' : isWicketFlash ? 'wicket' : null;
    const flashKey = flashType ? `${ballKey}:${flashType}` : '';
    if (flashKey && flashKey !== this._lastFlashKey) {
      this._lastFlashKey = flashKey;
      this._triggerStadiumFlash(flashType);
    }

    // Update contracting concentric pitch timing ring (visible through ready, runup & entire flight up to contact!)
    const pitchSpot = simState.delivery?.pitchSpot;
    if (pitchSpot && (phase === 'ready' || phase === 'runup' || phase === 'flight')) {
      const hex = getBounceMarkerHex(pitchSpot.length);
      this.bounceRingMat.color.setHex(hex);
      this.bounceInnerMat.color.setHex(hex);
      this.bounceMarkerGroup.position.set(Number(pitchSpot.x) || 0, 0.028, Number(pitchSpot.z) || 2.5);
      this.bounceMarkerGroup.visible = true;
    } else {
      this.bounceMarkerGroup.visible = false;
      this.timingOuterRing.visible = false;
    }

    // Dynamically redraw stadium Jumbotron whenever live score / overs / milestone / phase changes
    this._updateJumbotron(simState, false);

    // Update Hawk-Eye trajectory ribbon during ball_in_play & ball_result
    if (phase === 'ball_in_play' || phase === 'ball_result') {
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
    } else if (phase === 'ready' || phase === 'runup') {
      this._clearHawkEyeRibbon();
    }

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
    this._camFraming = computeCricketCameraFraming(aspect);
    this.camera.aspect = aspect;
    this.camera.fov = this._camFraming.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this._renderFrame();
  }

  setPaused(paused) {
    this._isPaused = Boolean(paused);
    if (this._isPaused) {
      this._stopLoop();
    } else if (!this._isOffscreen && !this.disposed) {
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
            if (!this._isPaused && document.visibilityState !== 'hidden' && !this.disposed) {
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
    if (this.rafId !== null || this.disposed || this._isPaused) return;
    const tick = (now) => {
      if (this.disposed || this._isPaused) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._update(dt);
      this.renderer.render(this.scene, this.camera);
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

  _update(dt) {
    this.elapsedTime += dt;
    const state = this.simState;
    const phase = state?.phase || 'ready';

    this._updateBowler(state, phase, dt);
    this._updateUmpire(state, phase, dt);
    this._updateBall(state, phase, dt);
    this._updateHeroBat(state, phase, dt);
    this._updateFielders(state, phase, dt);
    this._updateWicketDebris(state, dt);
    this._updateParticles(dt);
    this._updateStadiumFlash(dt);
    this._updateBounceMarker(state, phase);
    this._updateCamera(state, phase, dt);
  }

  _aimArmMesh(armMesh, fromPos, toPos) {
    this._tmpArmMid.addVectors(fromPos, toPos).multiplyScalar(0.5);
    this._tmpArmDir.subVectors(toPos, fromPos);
    const len = Math.max(0.08, this._tmpArmDir.length());
    armMesh.position.copy(this._tmpArmMid);
    armMesh.scale.set(1, len, 1);
    this._tmpArmDir.normalize();
    armMesh.quaternion.setFromUnitVectors(this._upAxis, this._tmpArmDir);
  }

  _aimTwoSegmentArm(upperMesh, elbowMesh, forearmMesh, shoulderPos, glovePos, biasX, biasY, biasZ) {
    this._tmpElbow.addVectors(shoulderPos, glovePos).multiplyScalar(0.5);
    this._tmpElbow.x += biasX;
    this._tmpElbow.y += biasY;
    this._tmpElbow.z += biasZ;
    elbowMesh.position.copy(this._tmpElbow);
    this._aimArmMesh(upperMesh, shoulderPos, this._tmpElbow);
    this._aimArmMesh(forearmMesh, this._tmpElbow, glovePos);
  }

  _updateBowler(state, phase, dt) {
    const bowler = state?.bowler;
    const bx = Number(bowler?.x ?? 0.34);
    const runup = Math.max(0, Math.min(1, Number(bowler?.runupProgress ?? state?.runupProgress) || 0));

    if (phase === 'ready') {
      const bz = Number(bowler?.z ?? -16.2);
      this.bowlerGroup.position.set(bx, 0, bz);
      this.bowlerPelvis.position.y = 0.88 + Math.sin(this.elapsedTime * 2.4) * 0.014;
      this.bowlerTorso.rotation.x = 0.14; // Natural poised athletic stance
      this.bowlerLeftLeg.rotation.x = -0.18;
      this.bowlerLeftKnee.rotation.x = 0.28;
      this.bowlerRightLeg.rotation.x = 0.12;
      this.bowlerRightKnee.rotation.x = 0.18;
      this.bowlerLeftArm.rotation.x = -0.35;
      this.bowlerLeftElbow.rotation.x = -0.55;
      this.bowlerRightArm.rotation.x = -0.4;
      this.bowlerRightElbow.rotation.x = -0.65;
      return;
    }

    if (phase === 'runup') {
      const z = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : THREE.MathUtils.lerp(-16.2, -9.1, runup);
      const stridePhase = Number.isFinite(Number(bowler?.stridePhase))
        ? Number(bowler.stridePhase) * 1.4
        : runup * Math.PI * 10;
      const gatherT = runup > 0.7 ? (runup - 0.7) / 0.3 : 0;
      const jumpY = gatherT > 0 ? Math.sin(gatherT * Math.PI) * 0.28 : Math.abs(Math.sin(stridePhase)) * 0.075;

      this.bowlerGroup.position.set(bx, 0, z);
      this.bowlerPelvis.position.y = 0.88 + jumpY;
      this.bowlerTorso.rotation.x = gatherT > 0 ? 0.12 + gatherT * 0.24 : 0.24;

      const s = Math.sin(stridePhase);
      this.bowlerLeftLeg.rotation.x = s * 0.72 - 0.12;
      this.bowlerLeftKnee.rotation.x = Math.max(0.12, -s * 0.85 + 0.32);
      this.bowlerRightLeg.rotation.x = -s * 0.72 - 0.12;
      this.bowlerRightKnee.rotation.x = Math.max(0.12, s * 0.85 + 0.32);

      if (gatherT > 0) {
        const armAngle = Number.isFinite(Number(bowler?.armAngleRad))
          ? -Number(bowler.armAngleRad) * 1.35
          : -gatherT * Math.PI * 1.95;
        this.bowlerLeftArm.rotation.x = -Math.PI * 0.72 * Math.sin(gatherT * Math.PI * 0.85);
        this.bowlerLeftElbow.rotation.x = -0.35;
        this.bowlerRightArm.rotation.x = armAngle;
        this.bowlerRightElbow.rotation.x = -0.08; // Straight legal bowling arm!
      } else {
        this.bowlerLeftArm.rotation.x = -s * 0.65;
        this.bowlerLeftElbow.rotation.x = -0.95;
        this.bowlerRightArm.rotation.x = s * 0.65;
        this.bowlerRightElbow.rotation.x = -0.95;
      }
      return;
    }

    // Athletic bent-knee follow-through deceleration
    const targetZ = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : -7.6;
    this.bowlerGroup.position.x = bx;
    this.bowlerGroup.position.z += (targetZ - this.bowlerGroup.position.z) * Math.min(1, dt * 6.5);
    this.bowlerPelvis.position.y += (0.87 - this.bowlerPelvis.position.y) * Math.min(1, dt * 8);
    this.bowlerTorso.rotation.x += (0.22 - this.bowlerTorso.rotation.x) * Math.min(1, dt * 6);
    this.bowlerRightArm.rotation.x += (-0.65 - this.bowlerRightArm.rotation.x) * Math.min(1, dt * 6);
    this.bowlerRightElbow.rotation.x += (-0.42 - this.bowlerRightElbow.rotation.x) * Math.min(1, dt * 6);
    this.bowlerLeftArm.rotation.x += (0.2 - this.bowlerLeftArm.rotation.x) * Math.min(1, dt * 6);
    this.bowlerLeftLeg.rotation.x += (-0.22 - this.bowlerLeftLeg.rotation.x) * Math.min(1, dt * 6);
    this.bowlerLeftKnee.rotation.x += (0.34 - this.bowlerLeftKnee.rotation.x) * Math.min(1, dt * 6);
    this.bowlerRightLeg.rotation.x += (0.14 - this.bowlerRightLeg.rotation.x) * Math.min(1, dt * 6);
    this.bowlerRightKnee.rotation.x += (0.2 - this.bowlerRightKnee.rotation.x) * Math.min(1, dt * 6);
  }

  _updateUmpire(state, phase, dt) {
    if (!this.umpireLeftArm || !this.umpireRightArm) return;
    const lastShot = state?.lastShot;
    const isSix = phase === 'ball_result' && Boolean(lastShot?.isSix || lastShot?.runs === 6);
    const isWicket =
      phase === 'bowled' ||
      phase === 'lbw' ||
      phase === 'caught' ||
      (phase === 'ball_result' && Boolean(lastShot?.isWicket));

    // Classic cricket umpire signals: BOTH arms raised overhead on 6; ONE arm straight up on Wicket!
    const targetLeftZ = isSix ? 2.75 : 0.08;
    const targetRightZ = isSix ? -2.75 : isWicket ? -2.85 : -0.08;
    const k = Math.min(1, dt * 8.5);
    this.umpireLeftArm.rotation.z += (targetLeftZ - this.umpireLeftArm.rotation.z) * k;
    this.umpireRightArm.rotation.z += (targetRightZ - this.umpireRightArm.rotation.z) * k;
  }

  _clearDeliveryTrail() {
    this._flightTrailPoints.length = 0;
    if (Array.isArray(this.deliveryTrailNodes)) {
      for (const node of this.deliveryTrailNodes) {
        node.mesh.visible = false;
      }
    }
  }

  _updateBall(state, phase, dt) {
    if (!state || phase === 'ready' || phase === 'runup') {
      this._clearDeliveryTrail();
      // Hold ball near bowler's right bowling hand during runup
      const runup = Math.max(0, Math.min(1, Number(state?.bowler?.runupProgress ?? state?.runupProgress) || 0));
      const bz = this.bowlerGroup.position.z + 0.14;
      const by = this.bowlerPelvis.position.y + 0.35 + (phase === 'runup' ? Math.max(0, runup - 0.7) * 2.1 : 0);
      this.ballMesh.position.set(this.bowlerGroup.position.x - 0.22, by, bz);
      this.ballMesh.visible = true;
      this.ballShadowMesh.position.set(this.ballMesh.position.x, 0.024, bz);
      this.ballShadowMesh.scale.setScalar(0.55);
      this.ballShadowMat.opacity = 0.2;
      return;
    }

    const ball = state.ball;
    if (!ball) return;

    const x = Number(ball.x) || 0;
    const y = Math.max(BALL_RADIUS_VISUAL, Number(ball.y) || BALL_RADIUS_VISUAL);
    const z = Number(ball.z) || 0;
    this.ballMesh.position.set(x, y, z);
    this.ballMesh.visible = ball.visible !== false;

    // Incoming delivery comet / streak trail during flight phase
    if (phase === 'flight' && this.ballMesh.visible) {
      const last = this._flightTrailPoints[0];
      if (!last || Math.hypot(x - last.x, y - last.y, z - last.z) > 0.08) {
        this._flightTrailPoints.unshift({ x, y, z });
        if (this._flightTrailPoints.length > this.deliveryTrailNodes.length) {
          this._flightTrailPoints.pop();
        }
      }
      for (let i = 0; i < this.deliveryTrailNodes.length; i += 1) {
        const pt = this._flightTrailPoints[i + 1];
        const node = this.deliveryTrailNodes[i];
        if (pt) {
          node.mesh.position.set(pt.x, pt.y, pt.z);
          node.mesh.visible = true;
        } else {
          node.mesh.visible = false;
        }
      }
    } else if (this._flightTrailPoints.length > 0) {
      this._clearDeliveryTrail();
    }

    // Spin & seam wobble rotation
    if (ball.rotation) {
      this.ballMesh.rotation.set(
        Number(ball.rotation.x) || 0,
        Number(ball.rotation.y) || 0,
        Number(ball.rotation.z) || 0
      );
    } else {
      const spinRate = Number(ball.spinRpm || 1200) * 0.015;
      this.ballMesh.rotation.x += dt * (18 + spinRate);
      this.ballMesh.rotation.y += dt * ((state.delivery?.spinDir || 0) * 9 + 2.2);
      this.ballMesh.rotation.z += dt * ((state.delivery?.swingDir || 0) * 4);
    }

    // Ground shadow scales down and softens as ball climbs into the air
    const heightFactor = Math.max(0.25, 1 / (1 + y * 0.28));
    this.ballShadowMesh.visible = this.ballMesh.visible;
    this.ballShadowMesh.position.set(x, 0.024, z);
    this.ballShadowMesh.scale.setScalar(0.65 + heightFactor * 0.55);
    this.ballShadowMat.opacity = (this.isDark ? 0.42 : 0.34) * heightFactor;
  }

  _updateHeroBat(state, phase, dt) {
    const aimDeg = Math.max(-75, Math.min(75, Number(state?.bat?.aimDirectionDeg ?? state?.aimDirectionDeg) || 0));
    const aimRad = THREE.MathUtils.degToRad(aimDeg);
    const isLoft = Boolean(state?.bat?.loft ?? state?.shotLoft);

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

      const pose = computeBatterSwingPose(p, {
        directionDeg: swingDir,
        loft: swingLoft,
        shotStyle: this.swingAnim.shotStyle,
        pitchLength: this.swingAnim.pitchLength,
      });

      this.batterGroup.position.set(...pose.groupPos);
      this.batterPelvisGroup.position.y = pose.pelvisDipY;
      this.batterTorsoPivot.rotation.set(...pose.torsoRot);
      this.batRoot.position.set(...pose.batPos);
      this.batPivot.rotation.set(...pose.batRot);
      this.batterFrontLeg.position.set(...pose.frontLegPos);
      this.batterFrontLeg.rotation.set(...pose.frontLegRot);
      this.batterBackLeg.position.set(...pose.backLegPos);
      this.batterBackLeg.rotation.set(...pose.backLegRot);

      this._syncBatterArmsAndShadows();

      if (p >= 1 && (!engineSwinging || this.swingAnim.contactSnapped)) {
        this.swingAnim.active = false;
        this.swingAnim.contactSnapped = false;
      }
      return;
    }

    // Grounded leg-side batting guard stance (clear of all 3 stumps) → coiled high backlift during runup
    const runup =
      phase === 'flight'
        ? 1
        : phase === 'runup'
          ? Math.max(0, Math.min(1, Number(state?.bowler?.runupProgress ?? state?.runupProgress) || 0))
          : 0;
    const breath = Math.sin(this.elapsedTime * 3.1) * 0.024;

    const lerpK = Math.min(1, dt * 10);
    this.batterGroup.position.x += (-0.66 - this.batterGroup.position.x) * lerpK;
    this.batterGroup.position.z += (POPPING_CREASE_Z + 0.04 - this.batterGroup.position.z) * lerpK;
    this.batterPelvisGroup.position.y += (0 - this.batterPelvisGroup.position.y) * lerpK;

    // Smoothly return front & back legs to poised batting guard stance
    this.batterFrontLeg.position.x += (0.06 - this.batterFrontLeg.position.x) * lerpK;
    this.batterFrontLeg.position.y += (0 - this.batterFrontLeg.position.y) * lerpK;
    this.batterFrontLeg.position.z += (-0.18 - this.batterFrontLeg.position.z) * lerpK;
    this.batterFrontLeg.rotation.x += (0 - this.batterFrontLeg.rotation.x) * lerpK;
    this.batterFrontLeg.rotation.y += (0 - this.batterFrontLeg.rotation.y) * lerpK;
    this.batterFrontLeg.rotation.z += (0 - this.batterFrontLeg.rotation.z) * lerpK;

    this.batterBackLeg.position.x += (-0.06 - this.batterBackLeg.position.x) * lerpK;
    this.batterBackLeg.position.y += (0 - this.batterBackLeg.position.y) * lerpK;
    this.batterBackLeg.position.z += (0.18 - this.batterBackLeg.position.z) * lerpK;
    this.batterBackLeg.rotation.x += (0 - this.batterBackLeg.rotation.x) * lerpK;
    this.batterBackLeg.rotation.y += (0 - this.batterBackLeg.rotation.y) * lerpK;
    this.batterBackLeg.rotation.z += (0 - this.batterBackLeg.rotation.z) * lerpK;

    const targetTorsoPitch = THREE.MathUtils.lerp(0.18 + breath * 0.4, 0.12, runup);
    const targetTorsoYaw = THREE.MathUtils.lerp(-0.08, -0.28, runup) - aimRad * 0.14;
    this.batterTorsoPivot.rotation.x += (targetTorsoPitch - this.batterTorsoPivot.rotation.x) * lerpK;
    this.batterTorsoPivot.rotation.y += (targetTorsoYaw - this.batterTorsoPivot.rotation.y) * lerpK;
    this.batterTorsoPivot.rotation.z += (0 - this.batterTorsoPivot.rotation.z) * lerpK;

    const targetPosX = THREE.MathUtils.lerp(-0.44, -0.48, runup) + aimRad * 0.06;
    const targetPosY = THREE.MathUtils.lerp(1.06 + breath * 0.3, 1.16 + (isLoft ? 0.05 : 0), runup);
    const targetPosZ = THREE.MathUtils.lerp(POPPING_CREASE_Z + 0.02, POPPING_CREASE_Z + 0.14, runup);

    const targetRotX = THREE.MathUtils.lerp(0.06 + breath, 0.6 + (isLoft ? 0.12 : 0), runup);
    const targetRotY = THREE.MathUtils.lerp(-0.24, -0.32, runup) - aimRad * 0.18;
    const targetRotZ = THREE.MathUtils.lerp(0.1, 0.18, runup) - aimRad * 0.1;

    this.batRoot.position.x += (targetPosX - this.batRoot.position.x) * lerpK;
    this.batRoot.position.y += (targetPosY - this.batRoot.position.y) * lerpK;
    this.batRoot.position.z += (targetPosZ - this.batRoot.position.z) * lerpK;

    this.batPivot.rotation.x += (targetRotX - this.batPivot.rotation.x) * lerpK;
    this.batPivot.rotation.y += (targetRotY - this.batPivot.rotation.y) * lerpK;
    this.batPivot.rotation.z += (targetRotZ - this.batPivot.rotation.z) * lerpK;

    this._syncBatterArmsAndShadows();
  }

  _syncBatterArmsAndShadows() {
    this.batterGroup.updateMatrixWorld(true);
    this.batRoot.updateMatrixWorld(true);

    // Connect batter shoulders through naturally angled elbows to the padded batting gloves on the willow handle
    this.batterFrontShoulder.getWorldPosition(this._tmpShoulderA);
    this.batterBackShoulder.getWorldPosition(this._tmpShoulderB);
    this.batTopGlove.getWorldPosition(this._tmpGloveA);
    this.batBottomGlove.getWorldPosition(this._tmpGloveB);

    // Front (left) arm forms classic high front batting elbow; back (right) arm wraps cleanly around right hip
    this._aimTwoSegmentArm(
      this.batterFrontArm,
      this.batterFrontElbow,
      this.batterFrontForearm,
      this._tmpShoulderA,
      this._tmpGloveA,
      0.16,
      -0.03,
      -0.08
    );
    this._aimTwoSegmentArm(
      this.batterBackArm,
      this.batterBackElbow,
      this.batterBackForearm,
      this._tmpShoulderB,
      this._tmpGloveB,
      0.15,
      -0.07,
      0.11
    );

    // Keep batter foot shadow planted directly under batter's feet
    this.batterShadowMesh.position.set(this.batterGroup.position.x, 0.024, this.batterGroup.position.z);

    // Anchor bat shadow dynamically under the actual world blade center & fade smoothly with elevation
    this.batBladeMesh.getWorldPosition(this._tmpBladePos);
    const bladeElevation = Math.max(0, this._tmpBladePos.y - 0.12);
    this.batShadowMesh.position.set(this._tmpBladePos.x, 0.025, this._tmpBladePos.z);
    const elevScale = Math.max(0.45, 1 / (1 + bladeElevation * 0.7));
    this.batShadowMesh.scale.set(1.15 * elevScale, 0.75 * elevScale, 1);
    this.batShadowMat.opacity = Math.max(0.03, 0.24 / (1 + bladeElevation * 2.2));
  }

  _updateFielders(state, phase, dt) {
    const fielders = Array.isArray(state?.fielders) ? state.fielders : null;
    for (let i = 0; i < this.fielderNodes.length; i += 1) {
      const node = this.fielderNodes[i];
      const fState = fielders?.[i];
      if (fState) {
        const fx = Number(fState.x) || 0;
        const fz = Number(fState.z) || 0;
        const dx = fx - node.prevX;
        const dz = fz - node.prevZ;
        const speed = Math.hypot(Number(fState.vx) || 0, Number(fState.vz) || 0);
        const distMoved = Math.hypot(dx, dz);
        const isSprinting = Boolean(fState.isChasing) && (speed > 0.25 || distMoved > 0.015);
        node.group.position.set(fx, 0, fz);

        if (phase === 'ball_in_play' && isSprinting) {
          node.group.rotation.y = Number.isFinite(Number(fState.facingRad))
            ? Number(fState.facingRad)
            : Math.atan2(dx, dz);
          node.stridePhase += dt * 15;
          const s = Math.sin(node.stridePhase);
          node.torsoPivot.rotation.x = 0.34;
          node.leftLeg.rotation.x = s * 0.65 - 0.15;
          node.leftKnee.rotation.x = Math.max(0.15, -s * 0.75 + 0.35);
          node.rightLeg.rotation.x = -s * 0.65 - 0.15;
          node.rightKnee.rotation.x = Math.max(0.15, s * 0.75 + 0.35);
          node.body.position.y = 0.84 + Math.abs(s) * 0.07;
        } else {
          if (Number.isFinite(Number(fState.facingRad))) {
            node.group.rotation.y = Number(fState.facingRad);
          } else {
            node.group.lookAt(0, 0, POPPING_CREASE_Z);
          }
          // Return smoothly to athletic ready-crouch posture
          const k = Math.min(1, dt * 8);
          node.torsoPivot.rotation.x += (0.26 - node.torsoPivot.rotation.x) * k;
          node.leftLeg.rotation.x += (-0.34 - node.leftLeg.rotation.x) * k;
          node.leftKnee.rotation.x += (0.48 - node.leftKnee.rotation.x) * k;
          node.rightLeg.rotation.x += (-0.34 - node.rightLeg.rotation.x) * k;
          node.rightKnee.rotation.x += (0.48 - node.rightKnee.rotation.x) * k;
          node.body.position.y = 0.82 + Math.sin(this.elapsedTime * 2.2 + i) * 0.018;
        }
        node.prevX = fx;
        node.prevZ = fz;
      } else {
        node.body.position.y = 0.82 + Math.sin(this.elapsedTime * 2.2 + i) * 0.018;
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

    if (!this.bowledAnim.active) return;

    // If engine supplies shattered stumpDebris kinematics (5 items: 3 stumps + 2 bails), apply directly
    const debris = state?.stumpDebris;
    if (Array.isArray(debris) && debris.some((p) => p?.hit)) {
      const allPieces = [...this.batterStumps, ...this.batterBails];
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
      const scale = Math.max(0.2, 1 + p.age * p.growRate);
      p.mesh.scale.setScalar(scale);

      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  _updateStadiumFlash(dt) {
    if (!this.stadiumFlash.active) return;
    this.stadiumFlash.timer = Math.max(0, this.stadiumFlash.timer - dt);
    const pal = getCricketThemePalette(this.isDark);
    if (this.stadiumFlash.timer <= 0) {
      this.stadiumFlash.active = false;
      this.boundaryMat.emissive.setHex(0x000000);
      this.boundaryMat.emissiveIntensity = 0;
      const fasciaTex = this.isDark ? this._textures.fasciaDark : this._textures.fasciaLight;
      this.fasciaMat.emissive.setHex(fasciaTex ? 0xffffff : (this.isDark ? 0x10b981 : 0x000000));
      this.fasciaMat.emissiveIntensity = pal.fasciaEmissiveIntensity;
      return;
    }
    const env = this.stadiumFlash.timer / this.stadiumFlash.duration;
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 16);
    this.boundaryMat.emissive.setHex(this.stadiumFlash.hex);
    this.boundaryMat.emissiveIntensity = (0.65 + 1.15 * pulse) * env;
    this.fasciaMat.emissive.setHex(this.stadiumFlash.hex);
    this.fasciaMat.emissiveIntensity = pal.fasciaEmissiveIntensity + (1.35 * pulse) * env;
  }

  _updateBounceMarker(state, phase) {
    if (!this.bounceMarkerGroup.visible) return;
    if (phase === 'flight' && state?.delivery) {
      const { flightProgress, outerScale, inSweetSpot } = computeTimingRingState(state.delivery);
      this.timingOuterRing.visible = true;
      this.timingOuterRing.scale.setScalar(outerScale);
      if (inSweetSpot) {
        this.timingOuterRingMat.color.setHex(0xf59e0b);
        this.timingOuterRingMat.opacity = 0.96;
        this.bounceRingMat.color.setHex(0xf59e0b);
        this.bounceRingMat.opacity = 0.94;
        this.bounceInnerMat.color.setHex(0xf59e0b);
        this.bounceInnerMat.opacity = 0.36;
        this.bounceMarkerGroup.scale.setScalar(1.06);
      } else {
        const lengthHex = getBounceMarkerHex(state.delivery?.pitchSpot?.length);
        this.timingOuterRingMat.color.setHex(0xf8fafc);
        this.timingOuterRingMat.opacity = THREE.MathUtils.lerp(0.34, 0.84, flightProgress);
        this.bounceRingMat.color.setHex(lengthHex);
        this.bounceRingMat.opacity = 0.78;
        this.bounceInnerMat.color.setHex(lengthHex);
        this.bounceInnerMat.opacity = 0.24;
        this.bounceMarkerGroup.scale.setScalar(1);
      }
      return;
    }
    this.timingOuterRing.visible = false;
    const pulse = 1 + Math.sin(this.elapsedTime * 5.2) * 0.08;
    this.bounceMarkerGroup.scale.setScalar(pulse);
    this.bounceRingMat.opacity = 0.62 + Math.sin(this.elapsedTime * 5.2) * 0.16;
  }

  _updateCamera(state, phase, dt) {
    const framing = this._camFraming;
    const targetPos = new THREE.Vector3(...framing.position);
    const targetLook = new THREE.Vector3(...framing.lookAt);

    if (this.impactPunchTimer > 0) {
      this.impactPunchTimer = Math.max(0, this.impactPunchTimer - dt);
      const punch = (this.impactPunchTimer / 0.14) * 0.22;
      targetPos.z -= punch;
      targetPos.y -= punch * 0.25;
    }

    if (phase === 'flight' && state?.ball) {
      // Subtle 12% lateral tracking during delivery flight
      targetPos.x += (Number(state.ball.x) || 0) * 0.12;
      targetLook.x += (Number(state.ball.x) || 0) * 0.18;
    } else if (phase === 'bowled') {
      // Dramatic angled stump-cam framing shattered glowing crimson Zing stumps & flying bails
      targetPos.set(1.35, 1.32, 13.35);
      targetLook.set(0, 0.52, 10.1);
    } else if ((phase === 'ball_in_play' || phase === 'ball_result') && state?.ball && this.hawkEyePointCount >= 2) {
      this.ballInPlayTime += dt;
      if (this.ballInPlayTime > 0.1) {
        const bx = Number(state.ball.x) || 0;
        const by = Math.max(0.2, Number(state.ball.y) || 0.2);
        const bz = Number(state.ball.z) || 0;
        // Lateral broadcast dolly offset (±8m when |ball.x| < 10) showcases sweeping 3D parabolic arcs on straight hits!
        const straightFactor = Math.max(0, 1 - Math.abs(bx) / 10);
        const dollyRamp = Math.min(1, Math.max(0, (this.ballInPlayTime - 0.1) / 0.45));
        const lateralDolly = this._followDollySign * 8.0 * straightFactor * dollyRamp;
        targetPos.set(
          framing.position[0] + bx * 0.22 + lateralDolly,
          framing.position[1] + 2.8 + Math.min(4.4, by * 0.3),
          framing.position[2] + 3.6 + Math.min(4.0, Math.abs(bz) * 0.06)
        );
        targetLook.set(bx * 0.78, Math.max(0.85, by * 0.65), bz * 0.78);
      }
    }

    const smooth = Math.min(1, dt * (phase === 'ball_in_play' ? 4.2 : 6.5));
    this.currentCamPos.lerp(targetPos, smooth);
    this.currentCamLook.lerp(targetLook, smooth);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);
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
    this._intersectionObserver?.disconnect();

    this._clearHawkEyeRibbon();
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.particles = [];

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

    const disposeTex = (t) => {
      if (t && typeof t.dispose === 'function') t.dispose();
    };
    const tex = this._textures;
    if (tex) {
      disposeTex(tex.pitch?.map);
      disposeTex(tex.pitch?.roughnessMap);
      disposeTex(tex.pitch?.bumpMap);
      disposeTex(tex.outfieldLight?.map);
      disposeTex(tex.outfieldLight?.roughnessMap);
      disposeTex(tex.outfieldDark?.map);
      disposeTex(tex.outfieldDark?.roughnessMap);
      disposeTex(tex.willow?.map);
      disposeTex(tex.willow?.bumpMap);
      disposeTex(tex.willow?.gripMap);
      disposeTex(tex.willow?.gripBumpMap);
      disposeTex(tex.ballLight?.map);
      disposeTex(tex.ballLight?.bumpMap);
      disposeTex(tex.ballLight?.roughnessMap);
      disposeTex(tex.ballDark?.map);
      disposeTex(tex.ballDark?.bumpMap);
      disposeTex(tex.ballDark?.roughnessMap);
      disposeTex(tex.stump?.map);
      disposeTex(tex.stump?.bumpMap);
      disposeTex(tex.boundaryLight);
      disposeTex(tex.boundaryDark);
      disposeTex(tex.crowdLight);
      disposeTex(tex.crowdDark);
      disposeTex(tex.fasciaLight);
      disposeTex(tex.fasciaDark);
      disposeTex(tex.floodHeadLight);
      disposeTex(tex.floodHeadDark);
      disposeTex(tex.skyLight);
      disposeTex(tex.skyDark);
      disposeTex(tex.glow);
      disposeTex(tex.hawkEyeFade);
      disposeTex(tex.jumboLive);
      disposeTex(tex.batterJersey);
    }

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    this.renderer.dispose();
    const dom = this.renderer.domElement;
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
