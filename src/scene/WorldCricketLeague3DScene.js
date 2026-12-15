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

export function computeBatterSwingPose(
  progress,
  {
    directionDeg = 0,
    loft = false,
    shotStyle = 'drive',
    pitchLength = 'good',
    isFrontFoot = null,
    isCheckSwing = false,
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
  const style = VALID_SHOT_STYLES.has(shotStyle) ? shotStyle : 'drive';
  const inferredBackFoot = style === 'pull' || style === 'cut' || (pitchLength === 'short' && style !== 'helicopter');
  const isBackFoot = typeof isFrontFoot === 'boolean' ? !isFrontFoot : inferredBackFoot;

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

  // Footwork & articulated multi-joint leg angles (hip -> knee -> ankle)
  const strideZ = isBackFoot ? 0.14 : style === 'defend' ? -0.15 : -0.25;
  const strideX = style === 'cut' ? -0.08 : sRad * 0.12;

  const guardFrontHip = [0.22, 0.04, 0.04];
  const guardFrontKnee = [-0.36, 0, 0];
  const guardFrontFoot = [0.14, 0, 0];
  const guardBackHip = [-0.18, -0.04, -0.04];
  const guardBackKnee = [-0.3, 0, 0];
  const guardBackFoot = [0.18, 0, 0];

  const impactFrontHip = isBackFoot
    ? [0.18, 0.38, 0.06]
    : [0.54, -sRad * 0.18, -0.05];
  const impactFrontKnee = isBackFoot ? [-0.28, 0, 0] : [-0.68, 0, 0];
  const impactFrontFoot = isBackFoot ? [0.1, 0, 0] : [0.16, 0, 0];

  const impactBackHip = isBackFoot
    ? [-0.26, -0.34, 0.06]
    : [-0.36, 0.14, 0.04];
  const impactBackKnee = isBackFoot ? [-0.48, 0, 0] : [-0.24, 0, 0];
  const impactBackFoot = isBackFoot ? [0.22, 0, 0] : [0.48, 0, 0]; // trailing heel lifts cleanly on front-foot drive

  // Legacy-compatible leg position/rotation summaries alongside true hierarchical joint angles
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

  const frontLegPos = lerp3([0.06, 0, -0.18], frontLegImpactPos, legBlend);
  const frontLegRot = lerp3([0, 0, 0], frontLegImpactRot, legBlend);
  const backLegPos = lerp3([-0.06, 0, 0.18], backLegImpactPos, legBlend);
  const backLegRot = lerp3([0, 0, 0], backLegImpactRot, legBlend);

  const frontHipRot = lerp3(guardFrontHip, impactFrontHip, legBlend);
  const frontKneeRot = lerp3(guardFrontKnee, impactFrontKnee, legBlend);
  const frontFootRot = lerp3(guardFrontFoot, impactFrontFoot, legBlend);
  const backHipRot = lerp3(guardBackHip, impactBackHip, legBlend);
  const backKneeRot = lerp3(guardBackKnee, impactBackKnee, legBlend);
  const backFootRot = lerp3(guardBackFoot, impactBackFoot, legBlend);

  // Pelvis dips naturally with knee flexion (deeper knee dip for loft/helicopter drives)
  const pelvisDipTarget = isBackFoot ? -0.038 : style === 'loft' || style === 'helicopter' ? -0.072 : -0.056;
  const pelvisDipY = THREE.MathUtils.lerp(0, pelvisDipTarget, legBlend);
  const pelvisYawImpact = isBackFoot ? (style === 'cut' ? -0.26 : 0.44) : 0.24 - sRad * 0.28;
  const pelvisYawFinish = isBackFoot ? (style === 'cut' ? -0.38 : 0.62) : 0.34 - sRad * 0.34;
  const pelvisRot = [
    0,
    isDownswing
      ? THREE.MathUtils.lerp(-0.14, pelvisYawImpact, hipWhip)
      : THREE.MathUtils.lerp(pelvisYawImpact, pelvisYawFinish, batFollowEase),
    0,
  ];

  // Shot-specific torso & curved 3D Bezier bat arcs (backlift -> downswing slot -> impact -> extension -> finish)
  let impactTorso = [0.24 - loftBoost * 0.16, 0.42 - sRad * 0.5, -0.04];
  let finishTorso = [0.06 - loftBoost * 0.12, 0.56 - sRad * 0.62, -0.06];
  let downSlotBatPos = [-0.36 + sRad * 0.1, 0.94, POPPING_CREASE_Z - 0.02];
  let impactBatPos = [-0.2 + sRad * 0.26, 0.93 - loftBoost * 0.04, POPPING_CREASE_Z - 0.28];
  let extArcBatPos = [-0.15 + sRad * 0.34, 1.12 + loftBoost * 0.12, POPPING_CREASE_Z - 0.32];
  let finishBatPos = [-0.24 + sRad * 0.34, 1.28 + loftBoost * 0.14, POPPING_CREASE_Z - 0.1];

  let downSlotBatRot = [-0.14, -sRad * 0.42, -0.06 - sRad * 0.18];
  let impactBatRot = [-0.84 - loftBoost * 0.28, -sRad * 0.85, -sRad * 0.42];
  let extArcBatRot = [-1.18 - loftBoost * 0.34, -sRad * 0.96 - 0.1, -sRad * 0.45 - 0.12];
  let finishBatRot = [-1.34 - loftBoost * 0.34, -sRad * 1.02 - 0.18, -sRad * 0.48 - 0.22];

  if (style === 'pull') {
    // Horizontal cross-bat hook/pull whip to leg side
    impactTorso = [0.06, 0.82, -0.14];
    finishTorso = [-0.04, 1.18, -0.18];
    downSlotBatPos = [-0.34, 1.16, POPPING_CREASE_Z + 0.08];
    impactBatPos = [-0.34, 1.12, POPPING_CREASE_Z - 0.04];
    extArcBatPos = [-0.46, 1.18, POPPING_CREASE_Z + 0.04];
    finishBatPos = [-0.54, 1.26, POPPING_CREASE_Z + 0.18];
    downSlotBatRot = [0.18, 0.24, 0.78];
    impactBatRot = [-0.32, 0.72, 1.24];
    extArcBatRot = [-0.42, 1.18, 1.38];
    finishBatRot = [-0.48, 1.48, 1.44];
  } else if (style === 'cut') {
    // Late open-face square cut slashing wide outside off-stump
    impactTorso = [0.1, -0.36, 0.12];
    finishTorso = [0.04, -0.58, 0.16];
    downSlotBatPos = [-0.24, 1.12, POPPING_CREASE_Z + 0.08];
    impactBatPos = [0.02, 1.06, POPPING_CREASE_Z - 0.02];
    extArcBatPos = [0.1, 1.04, POPPING_CREASE_Z + 0.05];
    finishBatPos = [0.15, 1.02, POPPING_CREASE_Z + 0.14];
    downSlotBatRot = [0.14, -0.52, -0.55];
    impactBatRot = [-0.46, -0.96, -1.04];
    extArcBatRot = [-0.62, -1.18, -1.12];
    finishBatRot = [-0.74, -1.32, -1.18];
  } else if (style === 'helicopter') {
    // Deep knee-dip whip upward into high overhead helicopter wrist finish
    impactTorso = [-0.02, 0.68, -0.12];
    finishTorso = [-0.14, 1.06, -0.22];
    downSlotBatPos = [-0.36, 0.88, POPPING_CREASE_Z - 0.04];
    impactBatPos = [-0.26, 0.92, POPPING_CREASE_Z - 0.22];
    extArcBatPos = [-0.32, 1.24, POPPING_CREASE_Z - 0.18];
    finishBatPos = [-0.46, 1.42, POPPING_CREASE_Z + 0.04];
    downSlotBatRot = [-0.28, 0.12, 0.22];
    impactBatRot = [-1.08, 0.38, 0.56];
    extArcBatRot = [-1.54, 0.86, 1.16];
    finishBatRot = [-1.84, 1.24, 1.54];
  } else if (style === 'loft') {
    // High-power upward swing through the V clearing the boundary
    impactTorso = [0.02, 0.46 - sRad * 0.52, -0.06];
    finishTorso = [-0.12, 0.68 - sRad * 0.64, -0.1];
    downSlotBatPos = [-0.35 + sRad * 0.12, 0.88, POPPING_CREASE_Z - 0.04];
    impactBatPos = [-0.2 + sRad * 0.26, 0.9, POPPING_CREASE_Z - 0.26];
    extArcBatPos = [-0.16 + sRad * 0.34, 1.18, POPPING_CREASE_Z - 0.28];
    finishBatPos = [-0.24 + sRad * 0.34, 1.38, POPPING_CREASE_Z - 0.08];
    downSlotBatRot = [-0.22, -sRad * 0.44, -0.14];
    impactBatRot = [-1.04, -sRad * 0.88, -sRad * 0.44];
    extArcBatRot = [-1.42, -sRad * 0.98 - 0.14, -sRad * 0.48 - 0.18];
    finishBatRot = [-1.64, -sRad * 1.08 - 0.22, -sRad * 0.5 - 0.26];
  } else if (style === 'flick') {
    // Wristy leg-side whip with closed bat face
    impactTorso = [0.16, 0.62, -0.06];
    finishTorso = [0.06, 0.92, -0.08];
    downSlotBatPos = [-0.36, 0.96, POPPING_CREASE_Z];
    impactBatPos = [-0.32, 0.94, POPPING_CREASE_Z - 0.18];
    extArcBatPos = [-0.42, 1.12, POPPING_CREASE_Z - 0.12];
    finishBatPos = [-0.48, 1.26, POPPING_CREASE_Z + 0.06];
    downSlotBatRot = [-0.18, 0.28, 0.22];
    impactBatRot = [-0.76, 0.64, 0.52];
    extArcBatRot = [-0.98, 0.9, 0.72];
    finishBatRot = [-1.14, 1.08, 0.86];
  } else if (style === 'defend') {
    // Compact dead-hand forward defensive push
    impactTorso = [0.3, 0.14, 0];
    finishTorso = [0.28, 0.18, 0];
    downSlotBatPos = [-0.38, 0.96, POPPING_CREASE_Z - 0.04];
    impactBatPos = [-0.34, 0.92, POPPING_CREASE_Z - 0.16];
    extArcBatPos = [-0.34, 0.93, POPPING_CREASE_Z - 0.16];
    finishBatPos = [-0.34, 0.94, POPPING_CREASE_Z - 0.14];
    downSlotBatRot = [0.08, -sRad * 0.15, 0.04];
    impactBatRot = [-0.24, -sRad * 0.28, 0.04];
    extArcBatRot = [-0.28, -sRad * 0.3, 0.04];
    finishBatRot = [-0.32, -sRad * 0.32, 0.04];
  }

  const groupPos = [
    THREE.MathUtils.lerp(-0.66, -0.58 + strideX, legBlend),
    0,
    THREE.MathUtils.lerp(POPPING_CREASE_Z + 0.04, POPPING_CREASE_Z + 0.04 + strideZ, legBlend),
  ];

  const startTorso = [0.12, -0.28, 0.04];
  const startBatPos = [-0.48, 1.18, POPPING_CREASE_Z + 0.16];
  const startBatRot = [0.68, -0.32, 0.2];

  const torsoRot = isDownswing
    ? lerp3(startTorso, impactTorso, torsoWhip)
    : lerp3(impactTorso, finishTorso, batFollowEase);

  const rawBatPos = isDownswing
    ? quadBezier3(startBatPos, downSlotBatPos, impactBatPos, batDownEase)
    : quadBezier3(impactBatPos, extArcBatPos, finishBatPos, batFollowEase);
  const rawBatRot = isDownswing
    ? quadBezier3(startBatRot, downSlotBatRot, impactBatRot, batDownEase)
    : quadBezier3(impactBatRot, extArcBatRot, finishBatRot, batFollowEase);

  // Subtle natural relaxation settle at tail of follow-through (preserves finish silhouette)
  const settleBlend = settleT * 0.06;
  const batPos = settleBlend > 0 ? lerp3(rawBatPos, [rawBatPos[0], rawBatPos[1] - 0.04, rawBatPos[2]], settleBlend) : rawBatPos;
  const batRot = rawBatRot;

  // Head stays level looking down at impact, then lifts naturally to watch shot in follow-through
  const headRot = [
    isDownswing
      ? THREE.MathUtils.lerp(-0.08, 0.14, batDownEase)
      : THREE.MathUtils.lerp(0.14, -0.22 - loftBoost * 0.18, batFollowEase),
    -torsoRot[1] * 0.55 - pelvisRot[1] * 0.45,
    -torsoRot[2] * 0.4,
  ];

  return {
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
  { stridePhase = 0, speedMps = 0, actionProgress = 0, elapsedTime = 0, fielderIndex = 0 } = {}
) {
  const p = Math.max(0, Math.min(1, Number(actionProgress) || 0));
  const breathe = Math.sin(elapsedTime * 2.5 + fielderIndex * 1.1) * 0.012;

  if (action === 'sprint') {
    const sf = Math.max(0.4, Math.min(1.18, (Number(speedMps) || 6.5) / 7.2));
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    return {
      pelvisY: 0.86 + Math.abs(c) * 0.085 * sf,
      pelvisRot: [0, s * 0.16 * sf, -s * 0.05 * sf],
      spineRot: [0.32 * sf, -s * 0.24 * sf, 0],
      chestRot: [0.06, -s * 0.1 * sf, -s * 0.05],
      headRot: [-0.28 * sf, s * 0.14 * sf, 0],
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
    const hop = Math.abs(Math.sin(p * Math.PI * 2)) * 0.22;
    const pump = Math.sin(p * Math.PI * 4) * 0.14;
    return {
      pelvisY: 0.88 + hop,
      pelvisRot: [0, Math.sin(p * Math.PI * 2) * 0.18, 0],
      spineRot: [-0.1, 0, 0],
      chestRot: [-0.06, 0, 0],
      headRot: [-0.22, 0, 0],
      leftHip: [-0.14 - hop * 0.8, 0, 0.1],
      leftKnee: [0.22 + hop * 1.4, 0, 0],
      leftFoot: [0.1, 0, 0],
      rightHip: [-0.14 - hop * 0.8, 0, -0.1],
      rightKnee: [0.22 + hop * 1.4, 0, 0],
      rightFoot: [0.1, 0, 0],
      leftShoulder: [-2.75 + pump, 0, 0.36],
      leftElbow: [-0.36 - Math.abs(pump), 0, 0],
      rightShoulder: [-2.85 - pump, 0, -0.34],
      rightElbow: [-0.36 - Math.abs(pump), 0, 0],
    };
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

  // Default: 'ready' — athletic forward-leaning cricket crouch with bent knees & open ready hands
  return {
    pelvisY: 0.8 + breathe,
    pelvisRot: [0, 0, 0],
    spineRot: [0.28 + breathe * 1.4, 0, 0],
    chestRot: [0.08, 0, 0],
    headRot: [-0.32, 0, 0],
    leftHip: [-0.4, 0, 0.1],
    leftKnee: [0.64, 0, 0],
    leftFoot: [-0.22, 0, 0],
    rightHip: [-0.4, 0, -0.1],
    rightKnee: [0.64, 0, 0],
    rightFoot: [-0.22, 0, 0],
    leftShoulder: [-0.44, 0, 0.16],
    leftElbow: [-0.96, 0, 0],
    rightShoulder: [-0.44, 0, -0.16],
    rightElbow: [-0.96, 0, 0],
  };
}

/**
 * Organic multi-joint human bowler pose solver for ready stance, accelerating runup,
 * gather leap & high overarm bowling-arm wheel, and follow-through deceleration.
 * Local +X arm is the bowling arm (matches engine releasePos.x = bowler.x + 0.28).
 */
export function computeBowlerPose(
  phase = 'ready',
  { runup = 0, stridePhase = 0, armAngleRad = null, elapsedTime = 0 } = {}
) {
  if (phase === 'ready') {
    const breathe = Math.sin(elapsedTime * 2.4) * 0.012;
    return {
      pelvisY: 0.88 + breathe,
      pelvisRot: [0, 0.08, 0],
      spineRot: [0.14, -0.06, 0],
      chestRot: [0.05, 0, 0],
      headRot: [-0.14, 0, 0],
      leftHip: [-0.18, 0, 0.05],
      leftKnee: [0.28, 0, 0],
      leftFoot: [-0.1, 0, 0],
      rightHip: [0.12, 0, -0.05],
      rightKnee: [0.18, 0, 0],
      rightFoot: [0.06, 0, 0],
      // Left (+X) bowling hand cradles ball near chest/chin while walking in
      leftShoulder: [-0.42, 0, 0.14],
      leftElbow: [-1.18, 0, 0],
      rightShoulder: [-0.36, 0, -0.14],
      rightElbow: [-0.92, 0, 0],
    };
  }

  if (phase === 'runup') {
    const r = Math.max(0, Math.min(1, Number(runup) || 0));
    const gatherT = r > 0.68 ? (r - 0.68) / 0.32 : 0;
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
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

  // Decelerating follow-through stance
  return {
    pelvisY: 0.85,
    pelvisRot: [0, -0.18, 0],
    spineRot: [0.24, -0.24, 0],
    chestRot: [0.06, -0.08, 0],
    headRot: [-0.22, 0.24, 0],
    leftHip: [-0.28, 0, 0.06],
    leftKnee: [0.42, 0, 0],
    leftFoot: [-0.14, 0, 0],
    rightHip: [0.16, 0, -0.06],
    rightKnee: [0.28, 0, 0],
    rightFoot: [0.1, 0, 0],
    leftShoulder: [-0.55, 0, -0.22],
    leftElbow: [-0.52, 0, 0],
    rightShoulder: [0.28, 0, -0.14],
    rightElbow: [-0.96, 0, 0],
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
    this._prevEngineSwinging = false;
    this._prevSwingProgress = 0;

    // Animation transient state
    this.swingAnim = {
      active: false,
      timer: 0,
      duration: 0.58,
      directionDeg: 0,
      loft: false,
      shotStyle: 'drive',
      pitchLength: 'good',
      isFrontFoot: null,
      isShadowSwing: false,
      isCheckSwing: false,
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
    // Full hierarchical articulated human skeleton:
    // batterGroup -> batterPelvisGroup -> [batterSpinePivot -> batterTorsoPivot -> (batterNeck -> batterHead, shoulders),
    //                                      batterFrontHip -> thigh -> batterFrontKnee -> contoured pad -> batterFrontFoot,
    //                                      batterBackHip  -> thigh -> batterBackKnee  -> contoured pad -> batterBackFoot]
    this.batterGroup = new THREE.Group();
    this.batterGroup.position.set(-0.66, 0, POPPING_CREASE_Z + 0.04);
    this.scene.add(this.batterGroup);

    this.batterPelvisGroup = new THREE.Group();
    this.batterPelvisGroup.position.set(0, 0.86, 0);
    this.batterGroup.add(this.batterPelvisGroup);

    // Sculpted athletic hips & tailored waist belt bridging both thighs tightly into the torso (zero gap!)
    const pelvisBlock = new THREE.Mesh(
      new THREE.SphereGeometry(0.154, 18, 14),
      this.playerTrouserMat
    );
    pelvisBlock.scale.set(0.92, 0.76, 1.24);
    pelvisBlock.position.set(0, 0.01, 0);
    pelvisBlock.castShadow = true;
    this.batterPelvisGroup.add(pelvisBlock);

    const waistBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.142, 0.15, 0.052, 18),
      new THREE.MeshStandardMaterial({ color: 0x1a222d, roughness: 0.65 })
    );
    waistBelt.scale.set(0.9, 1, 1.08);
    waistBelt.position.set(0, 0.055, 0);
    this.batterPelvisGroup.add(waistBelt);

    // Articulated multi-joint batter legs (hip -> tapered thigh -> knee -> contoured batting pad -> ankle -> spike shoe)
    const hipSocketGeo = new THREE.SphereGeometry(0.082, 14, 10);
    const thighGeo = new THREE.CylinderGeometry(0.082, 0.068, 0.39, 14);
    const kneeJointGeo = new THREE.SphereGeometry(0.072, 12, 10);
    const padShinGeo = new THREE.CylinderGeometry(0.085, 0.07, 0.42, 14);
    const padBolsterGeo = new THREE.CylinderGeometry(0.082, 0.086, 0.1, 14);
    const padTopCapGeo = new THREE.SphereGeometry(0.082, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const padStrapGeo = new THREE.CylinderGeometry(0.0875, 0.0875, 0.022, 14);
    const ankleGeo = new THREE.SphereGeometry(0.044, 10, 8);
    const shoeGeo = new THREE.CapsuleGeometry(0.048, 0.14, 4, 8);
    shoeGeo.rotateX(Math.PI / 2);

    const buildArticulatedBatterLeg = (localX, localZ) => {
      const hip = new THREE.Group();
      hip.position.set(localX, -0.02, localZ);

      const hipSocket = new THREE.Mesh(hipSocketGeo, this.playerTrouserMat);
      hip.add(hipSocket);

      const thigh = new THREE.Mesh(thighGeo, this.playerTrouserMat);
      thigh.position.y = -0.195;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.39, 0);

      const kneeCap = new THREE.Mesh(kneeJointGeo, this.padMat);
      knee.add(kneeCap);

      // Contoured batting leg pad wrapped cleanly around shin, flexing naturally with the knee joint!
      const padGroup = new THREE.Group();
      padGroup.position.set(0.014, -0.205, 0);
      padGroup.scale.set(1.04, 1, 1.12);

      const padShin = new THREE.Mesh(padShinGeo, this.padMat);
      padShin.castShadow = true;
      padShin.receiveShadow = true;
      padGroup.add(padShin);

      const padBolster = new THREE.Mesh(padBolsterGeo, this.padMat);
      padBolster.position.y = 0.245;
      padBolster.castShadow = true;
      padGroup.add(padBolster);

      const padTopCap = new THREE.Mesh(padTopCapGeo, this.padMat);
      padTopCap.scale.set(1, 0.52, 1);
      padTopCap.position.y = 0.295;
      padGroup.add(padTopCap);

      for (const strapY of [-0.09, 0.11]) {
        const strap = new THREE.Mesh(padStrapGeo, this.playerAccentMat);
        strap.position.y = strapY;
        padGroup.add(strap);
      }
      knee.add(padGroup);

      const foot = new THREE.Group();
      foot.position.set(0, -0.395, 0);
      const ankle = new THREE.Mesh(ankleGeo, this.padMat);
      foot.add(ankle);

      const shoe = new THREE.Mesh(shoeGeo, this.padMat);
      shoe.position.set(0.02, -0.02, -0.02);
      shoe.rotation.y = Math.PI * 0.35;
      shoe.castShadow = true;
      foot.add(shoe);

      knee.add(foot);
      hip.add(knee);
      this.batterPelvisGroup.add(hip);
      return { hip, knee, foot };
    };

    const frontLegRig = buildArticulatedBatterLeg(0.04, -0.14);
    const backLegRig = buildArticulatedBatterLeg(-0.04, 0.14);
    this.batterFrontHip = frontLegRig.hip;
    this.batterFrontKnee = frontLegRig.knee;
    this.batterFrontFoot = frontLegRig.foot;
    this.batterBackHip = backLegRig.hip;
    this.batterBackKnee = backLegRig.knee;
    this.batterBackFoot = backLegRig.foot;
    // Backward-compatible leg aliases
    this.batterFrontLeg = this.batterFrontHip;
    this.batterBackLeg = this.batterBackHip;

    // Articulated spine -> chest torso chain (coils during backlift, uncoils explosively into shot!)
    this.batterSpinePivot = new THREE.Group();
    this.batterSpinePivot.position.set(0, 0.05, 0);
    this.batterPelvisGroup.add(this.batterSpinePivot);

    const waistOverlap = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 14, 10),
      this.playerJerseyMat
    );
    waistOverlap.scale.set(0.9, 0.55, 1.06);
    waistOverlap.position.y = 0.02;
    this.batterSpinePivot.add(waistOverlap);

    this.batterTorsoPivot = new THREE.Group();
    this.batterTorsoPivot.position.set(0, 0.02, 0);
    this.batterSpinePivot.add(this.batterTorsoPivot);

    // Open-ended athletic V-tapered jersey torso (openEnded: true) capped seamlessly by opaque shoulderYoke so "10" NEVER prints on top!
    const torsoGeo = new THREE.CylinderGeometry(0.184, 0.142, 0.51, 20, 1, true);
    torsoGeo.rotateY(Math.PI);
    this.batterTorsoGeo = torsoGeo;
    const torso = new THREE.Mesh(torsoGeo, this.playerTorsoMat);
    torso.scale.set(0.88, 1, 1.12);
    torso.position.y = 0.255;
    torso.castShadow = true;
    this.batterTorsoPivot.add(torso);

    // Opaque rounded trapezius/shoulder yoke dome capping the open-ended torso cleanly
    const shoulderYoke = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.playerJerseyMat
    );
    shoulderYoke.scale.set(0.89, 0.45, 1.125);
    shoulderYoke.position.y = 0.5;
    this.batterTorsoPivot.add(shoulderYoke);

    // Rounded deltoid shoulder sockets tucked cleanly into the shoulder yoke (zero boxy nubs!)
    const shoulderCapGeo = new THREE.SphereGeometry(0.064, 12, 10);
    this.batterFrontShoulder = new THREE.Mesh(shoulderCapGeo, this.playerJerseyMat);
    this.batterFrontShoulder.position.set(0.085, 0.46, -0.155);
    this.batterTorsoPivot.add(this.batterFrontShoulder);

    this.batterBackShoulder = new THREE.Mesh(shoulderCapGeo, this.playerJerseyMat);
    this.batterBackShoulder.position.set(0.035, 0.46, 0.155);
    this.batterTorsoPivot.add(this.batterBackShoulder);

    // Articulated neck -> head + Matte Team Cricket Helmet with curved peak & metallic face grille
    this.batterNeck = new THREE.Group();
    this.batterNeck.position.set(0.012, 0.56, -0.02);
    const batterNeckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.064, 0.11, 12),
      this.batterSkinMat
    );
    batterNeckMesh.position.y = 0.04;
    this.batterNeck.add(batterNeckMesh);
    this.batterTorsoPivot.add(this.batterNeck);

    this.batterHead = new THREE.Group();
    this.batterHead.position.set(0.008, 0.145, -0.01);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.106, 16, 14), this.batterSkinMat);
    face.scale.set(0.94, 1.07, 0.98);
    this.batterHead.add(face);

    const helmetShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      this.playerHelmetMat
    );
    helmetShell.position.y = 0.014;
    helmetShell.castShadow = true;
    this.batterHead.add(helmetShell);

    const helmetPeak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.142, 0.016, 12, 1, false, Math.PI - 0.72, 1.44),
      this.playerAccentMat
    );
    helmetPeak.position.set(0, 0.026, -0.045);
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
    this.batterNeck.add(this.batterHead);

    // Organic 2-bone IK arms (jersey short sleeve + accent cuff + skin bicep -> rounded elbow -> tapered forearm -> glove)
    const sleeveSegGeo = new THREE.CylinderGeometry(0.051, 0.056, 0.56, 12);
    const sleeveCuffGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.06, 12);
    const bicepSegGeo = new THREE.CylinderGeometry(0.042, 0.047, 0.48, 12);
    const elbowGeo = new THREE.SphereGeometry(0.045, 12, 10);
    const forearmGeo = new THREE.CylinderGeometry(0.035, 0.043, 1, 12);

    const buildOrganicUpperArm = () => {
      const grp = new THREE.Group();
      const sleeve = new THREE.Mesh(sleeveSegGeo, this.playerJerseyMat);
      sleeve.position.y = -0.22;
      sleeve.castShadow = true;
      grp.add(sleeve);

      const cuff = new THREE.Mesh(sleeveCuffGeo, this.playerAccentMat);
      cuff.position.y = 0.05;
      grp.add(cuff);

      const bicep = new THREE.Mesh(bicepSegGeo, this.batterSkinMat);
      bicep.position.y = 0.26;
      bicep.castShadow = true;
      grp.add(bicep);
      return grp;
    };

    this.batterFrontArm = buildOrganicUpperArm();
    this.scene.add(this.batterFrontArm);
    this.batterFrontElbow = new THREE.Mesh(elbowGeo, this.batterSkinMat);
    this.scene.add(this.batterFrontElbow);
    this.batterFrontForearm = new THREE.Mesh(forearmGeo, this.batterSkinMat);
    this.batterFrontForearm.castShadow = true;
    this.scene.add(this.batterFrontForearm);

    this.batterBackArm = buildOrganicUpperArm();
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

  _getSharedHumanRigGeometries() {
    if (this._humanRigGeos) return this._humanRigGeos;
    const shoeGeo = new THREE.CapsuleGeometry(0.041, 0.125, 4, 8);
    shoeGeo.rotateX(Math.PI / 2);
    const soleGeo = new THREE.BoxGeometry(0.074, 0.016, 0.19);
    this._humanRigGeos = {
      pelvis: new THREE.SphereGeometry(0.142, 14, 10),
      belt: new THREE.CylinderGeometry(0.132, 0.136, 0.044, 14),
      waist: new THREE.CylinderGeometry(0.142, 0.126, 0.18, 14),
      ribcage: new THREE.CylinderGeometry(0.18, 0.138, 0.32, 16),
      chestSash: new THREE.CylinderGeometry(0.182, 0.164, 0.1, 16),
      yoke: new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      collar: new THREE.TorusGeometry(0.062, 0.015, 8, 14),
      neck: new THREE.CylinderGeometry(0.048, 0.058, 0.1, 10),
      head: new THREE.SphereGeometry(0.105, 14, 12),
      capCrown: new THREE.SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capBrim: new THREE.CylinderGeometry(0.124, 0.128, 0.013, 12, 1, false, -0.78, 1.56),
      shoulder: new THREE.SphereGeometry(0.06, 12, 10),
      sleeve: new THREE.CylinderGeometry(0.055, 0.047, 0.16, 12),
      sleeveCuff: new THREE.CylinderGeometry(0.048, 0.048, 0.022, 12),
      upperArm: new THREE.CylinderGeometry(0.044, 0.038, 0.16, 10),
      elbow: new THREE.SphereGeometry(0.039, 10, 8),
      forearm: new THREE.CylinderGeometry(0.038, 0.03, 0.24, 10),
      hand: new THREE.SphereGeometry(0.034, 10, 8),
      hip: new THREE.SphereGeometry(0.072, 12, 10),
      thigh: new THREE.CylinderGeometry(0.072, 0.055, 0.42, 12),
      knee: new THREE.SphereGeometry(0.054, 10, 8),
      shin: new THREE.CylinderGeometry(0.053, 0.039, 0.4, 12),
      ankle: new THREE.SphereGeometry(0.038, 8, 6),
      shoe: shoeGeo,
      sole: soleGeo,
      shadow: new THREE.CircleGeometry(0.42, 16),
    };
    this._beltMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.72, metalness: 0.08 });
    this._shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.8 });
    return this._humanRigGeos;
  }

  /**
   * Builds a smooth, organic, multi-joint articulated human cricketer skeleton:
   * root -> pelvis -> [spine -> chest -> (neck -> head, leftShoulder -> leftElbow -> leftHand,
   *                                       rightShoulder -> rightElbow -> rightHand),
   *                    leftHip -> leftKnee -> leftFoot, rightHip -> rightKnee -> rightFoot].
   * Uses overlapping spherical joints & athletic tapered limbs (zero detached robot gaps!).
   */
  _createOrganicHumanRig({
    jerseyMat,
    accentMat,
    trouserMat,
    skinMat,
    shoeMat,
    capPrimaryMat,
    capBrimMat,
    castShadow = true,
  }) {
    const g = this._getSharedHumanRigGeometries();

    const root = new THREE.Group();
    const shadow = new THREE.Mesh(g.shadow, this.playerShadowDiscMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.024;
    root.add(shadow);

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.88;
    root.add(pelvis);

    const pelvisMesh = new THREE.Mesh(g.pelvis, trouserMat);
    pelvisMesh.scale.set(1.08, 0.72, 0.82);
    pelvisMesh.castShadow = castShadow;
    pelvis.add(pelvisMesh);

    const belt = new THREE.Mesh(g.belt, this._beltMat);
    belt.scale.set(1.04, 1, 0.8);
    belt.position.y = 0.05;
    pelvis.add(belt);

    // Articulated spine -> chest hierarchy for realistic counter-rotation & breathing
    const spine = new THREE.Group();
    spine.position.y = 0.05;
    pelvis.add(spine);

    const waist = new THREE.Mesh(g.waist, jerseyMat);
    waist.scale.set(1.04, 1, 0.78);
    waist.position.y = 0.09;
    waist.castShadow = castShadow;
    spine.add(waist);

    const chest = new THREE.Group();
    chest.position.y = 0.16;
    spine.add(chest);

    const ribcage = new THREE.Mesh(g.ribcage, jerseyMat);
    ribcage.scale.set(1.12, 1, 0.76);
    ribcage.position.y = 0.16;
    ribcage.castShadow = castShadow;
    chest.add(ribcage);

    const chestSash = new THREE.Mesh(g.chestSash, accentMat);
    chestSash.scale.set(1.13, 1, 0.77);
    chestSash.position.y = 0.21;
    chest.add(chestSash);

    const yoke = new THREE.Mesh(g.yoke, jerseyMat);
    yoke.scale.set(1.12, 0.44, 0.76);
    yoke.position.y = 0.31;
    chest.add(yoke);

    const collar = new THREE.Mesh(g.collar, accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.36;
    chest.add(collar);

    // Neck -> Ovoid head + curved cricket cap
    const neck = new THREE.Group();
    neck.position.y = 0.36;
    const neckMesh = new THREE.Mesh(g.neck, skinMat);
    neckMesh.position.y = 0.045;
    neck.add(neckMesh);
    chest.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.14, 0.01);
    const headMesh = new THREE.Mesh(g.head, skinMat);
    headMesh.scale.set(0.92, 1.08, 0.98);
    headMesh.castShadow = castShadow;
    head.add(headMesh);

    const capCrown = new THREE.Mesh(g.capCrown, capPrimaryMat);
    capCrown.position.y = 0.018;
    head.add(capCrown);

    const capBrim = new THREE.Mesh(g.capBrim, capBrimMat);
    capBrim.position.set(0, 0.028, 0.052);
    capBrim.rotation.x = 0.1;
    head.add(capBrim);
    neck.add(head);

    // Articulated 2-bone arms with overlapping deltoid, elbow & wrist/hand pivots
    const buildArm = (xOffset) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 0.3, 0);

      const deltoid = new THREE.Mesh(g.shoulder, jerseyMat);
      deltoid.scale.set(1.04, 0.96, 0.9);
      shoulder.add(deltoid);

      const sleeve = new THREE.Mesh(g.sleeve, jerseyMat);
      sleeve.position.y = -0.075;
      sleeve.castShadow = castShadow;
      shoulder.add(sleeve);

      const cuff = new THREE.Mesh(g.sleeveCuff, accentMat);
      cuff.position.y = -0.155;
      shoulder.add(cuff);

      const upperArm = new THREE.Mesh(g.upperArm, skinMat);
      upperArm.position.y = -0.2;
      upperArm.castShadow = castShadow;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.275;
      const elbowCap = new THREE.Mesh(g.elbow, skinMat);
      elbow.add(elbowCap);

      const forearm = new THREE.Mesh(g.forearm, skinMat);
      forearm.position.y = -0.12;
      forearm.castShadow = castShadow;
      elbow.add(forearm);

      const hand = new THREE.Group();
      hand.position.y = -0.245;
      const handMesh = new THREE.Mesh(g.hand, skinMat);
      handMesh.scale.set(0.84, 1.24, 0.68);
      handMesh.position.y = -0.02;
      hand.add(handMesh);

      elbow.add(hand);
      shoulder.add(elbow);
      chest.add(shoulder);
      return { shoulder, elbow, hand };
    };

    const leftArmRig = buildArm(0.205);
    const rightArmRig = buildArm(-0.205);

    // Articulated 2-bone legs with overlapping hip, knee, ankle & cricket spike shoes
    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset, -0.02, 0);

      const hipSocket = new THREE.Mesh(g.hip, trouserMat);
      hip.add(hipSocket);

      const thigh = new THREE.Mesh(g.thigh, trouserMat);
      thigh.position.y = -0.21;
      thigh.castShadow = castShadow;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;

      const kneeCap = new THREE.Mesh(g.knee, trouserMat);
      knee.add(kneeCap);

      const shin = new THREE.Mesh(g.shin, trouserMat);
      shin.position.y = -0.2;
      shin.castShadow = castShadow;
      knee.add(shin);

      const foot = new THREE.Group();
      foot.position.y = -0.4;

      const ankle = new THREE.Mesh(g.ankle, shoeMat);
      foot.add(ankle);

      const shoe = new THREE.Mesh(g.shoe, shoeMat);
      shoe.position.set(0, -0.032, 0.042);
      shoe.castShadow = castShadow;
      foot.add(shoe);

      const sole = new THREE.Mesh(g.sole, this._shoeSoleMat);
      sole.position.set(0, -0.058, 0.042);
      foot.add(sole);

      knee.add(foot);
      hip.add(knee);
      pelvis.add(hip);
      return { hip, knee, foot };
    };

    const leftLegRig = buildLeg(0.102);
    const rightLegRig = buildLeg(-0.102);

    return {
      root,
      shadow,
      pelvis,
      spine,
      chest,
      neck,
      head,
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
    this.playerShadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x050807,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });

    this.bowlerRig = this._createOrganicHumanRig({
      jerseyMat: this.opponentJerseyMat,
      accentMat: this.opponentAccentMat,
      trouserMat: this.opponentTrouserMat,
      skinMat: this.skinMat,
      shoeMat: this.shoeMat,
      capPrimaryMat: this.opponentJerseyMat,
      capBrimMat: this.opponentAccentMat,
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

    for (let i = 0; i < DEFAULT_FIELDER_SPOTS.length; i += 1) {
      const spot = DEFAULT_FIELDER_SPOTS[i];
      const rig = this._createOrganicHumanRig({
        jerseyMat: this.opponentJerseyMat,
        accentMat: this.opponentAccentMat,
        trouserMat: this.opponentTrouserMat,
        skinMat: this.skinMat,
        shoeMat: this.shoeMat,
        capPrimaryMat: this.opponentAccentMat,
        capBrimMat: this.opponentJerseyMat,
        castShadow: true,
      });

      rig.root.position.set(spot.x, 0, spot.z);
      rig.root.lookAt(0, 0, POPPING_CREASE_Z);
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

    // Detect bat swing trigger (supports pre-release shadow swings, check-swings, and delivery swings!)
    const bat = simState.bat || null;
    const engineSwinging = Boolean(bat?.isSwinging);
    const engineSwingProg = Number(bat?.swingProgress) || 0;
    const swingTriggered = Boolean(bat?.isSwinging || bat?.hasSwungThisBall);
    const swingId = swingTriggered ? `${ballKey}:swing` : '';
    const resolvedStyle = resolveBatterShotStyle(simState);
    const pitchLength = simState.delivery?.pitchSpot?.length || 'good';
    const isFreshEngineSwing =
      engineSwinging && (!this._prevEngineSwinging || engineSwingProg + 0.15 < this._prevSwingProgress);

    if (isFreshEngineSwing || (swingId && swingId !== this._lastSwingKey)) {
      if (!bat?.isShadowSwing && !bat?.isCheckSwing && swingId) {
        this._lastSwingKey = swingId;
      }
      this.swingAnim.active = true;
      this.swingAnim.timer = 0;
      this.swingAnim.duration = Math.max(0.18, Number(bat?.swingDurationSec) || 0.58);
      this.swingAnim.contactSnapped = false;
      this.swingAnim.hitstopTimer = 0;
      this.swingAnim.visualProgress = engineSwinging ? Math.max(0, Math.min(1, engineSwingProg)) : 0;
      this.swingAnim.directionDeg = Number(bat?.swingDirectionDeg ?? simState.aimDirectionDeg ?? 0);
      this.swingAnim.loft = Boolean(bat?.swingLoft ?? simState.shotLoft);
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.pitchLength = pitchLength;
      this.swingAnim.isFrontFoot = typeof bat?.isFrontFoot === 'boolean' ? bat.isFrontFoot : null;
      this.swingAnim.isShadowSwing = Boolean(bat?.isShadowSwing);
      this.swingAnim.isCheckSwing = Boolean(bat?.isCheckSwing);
    } else if (phase === 'ball_in_play' && prevPhase !== 'ball_in_play' && !this.swingAnim.active) {
      this.swingAnim.active = true;
      this.swingAnim.timer = 0;
      this.swingAnim.duration = Math.max(0.18, Number(bat?.swingDurationSec) || 0.58);
      this.swingAnim.directionDeg = Number(simState.aimDirectionDeg ?? 0);
      this.swingAnim.loft = Boolean(simState.shotLoft);
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.pitchLength = pitchLength;
      this.swingAnim.isFrontFoot = typeof bat?.isFrontFoot === 'boolean' ? bat.isFrontFoot : null;
      this.swingAnim.isShadowSwing = false;
      this.swingAnim.isCheckSwing = false;
    } else if (this.swingAnim.active) {
      this.swingAnim.shotStyle = resolvedStyle;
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
      this._spawnTurfDust(Number(simState.ball.x) || 0, Number(simState.ball.z) || 0);
    }

    // Detect willow bat impact: snap bat cleanly into 0.36 impact zone + 55ms crisp micro-hitstop freeze-frame!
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
      this.swingAnim.hitstopTimer = CONTACT_HITSTOP_SEC;
      this.swingAnim.shotStyle = resolvedStyle;
      this.swingAnim.pitchLength = pitchLength;
      this.swingAnim.isFrontFoot = typeof bat?.isFrontFoot === 'boolean' ? bat.isFrontFoot : null;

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

    // Update bowler & fielders BEFORE ball so world hand positions are 100% synced for release, catch, pickup & throw!
    this._updateBowler(state, phase, dt);
    this._updateUmpire(state, phase, dt);
    this._updateFielders(state, phase, dt);
    this._updateBall(state, phase, dt);
    this._updateHeroBat(state, phase, dt);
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

  _solveTwoBoneArm(upperMesh, elbowMesh, forearmMesh, shoulderPos, glovePos, upperLen, lowerLen, poleDir) {
    solveTwoBoneArmIK(shoulderPos, glovePos, upperLen, lowerLen, poleDir, this._tmpElbow);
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
      const pose = computeBowlerPose('ready', { elapsedTime: this.elapsedTime });
      this._applyHumanPose(this.bowlerRig, pose, 1);
      return;
    }

    if (phase === 'runup') {
      const z = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : THREE.MathUtils.lerp(-16.2, -8.95, runup);
      const stridePhase = Number.isFinite(Number(bowler?.stridePhase))
        ? Number(bowler.stridePhase) * 1.35
        : runup * Math.PI * 10;
      this.bowlerGroup.position.set(bx, 0, z);
      const pose = computeBowlerPose('runup', {
        runup,
        stridePhase,
        armAngleRad: bowler?.armAngleRad,
        elapsedTime: this.elapsedTime,
      });
      this._applyHumanPose(this.bowlerRig, pose, 1);
      return;
    }

    // Athletic bent-knee follow-through deceleration
    const targetZ = Number.isFinite(Number(bowler?.z)) ? Number(bowler.z) : -7.6;
    this.bowlerGroup.position.x = bx;
    this.bowlerGroup.position.z += (targetZ - this.bowlerGroup.position.z) * Math.min(1, dt * 6.5);
    const pose = computeBowlerPose('followthrough', { elapsedTime: this.elapsedTime });
    this._applyHumanPose(this.bowlerRig, pose, Math.min(1, dt * 7.5));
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

  _findFielderNodeById(id) {
    if (!id) return null;
    for (const node of this.fielderNodes) {
      if (node.id === id) return node;
    }
    return null;
  }

  _updateBall(state, phase, dt) {
    if (!state || phase === 'ready' || phase === 'runup') {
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

    // Anchor ball physically into active fielder's hands during catch cushion, pickup scoop & throw windup!
    const fielding = state.fielding || null;
    const fPhase = fielding?.phase || 'none';
    const activeFielderNode = phase === 'ball_in_play' ? this._findFielderNodeById(fielding?.activeFielderId) : null;
    let heldByFielder = false;

    if (activeFielderNode) {
      const activeFState = Array.isArray(state.fielders)
        ? state.fielders.find((f) => f?.id === fielding.activeFielderId)
        : null;
      const fProg = Number(activeFState?.actionProgress) || 0;
      if (fPhase === 'catching') {
        activeFielderNode.group.updateMatrixWorld(true);
        activeFielderNode.leftHand.getWorldPosition(this._tmpHandPos);
        activeFielderNode.rightHand.getWorldPosition(this._tmpHandPosB);
        this._tmpHandPos.add(this._tmpHandPosB).multiplyScalar(0.5);
        const catchBlend = smoothstep01(0.18, 0.52, fProg);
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
    }

    this.ballMesh.position.set(x, y, z);
    this.ballMesh.visible = ball.visible !== false;

    // Incoming delivery comet trail (flight) OR crisp white/silver return-throw trail (throw_flight)
    const isThrowFlight = phase === 'ball_in_play' && fPhase === 'throw_flight';
    const showCometTrail = (phase === 'flight' || isThrowFlight) && this.ballMesh.visible;
    if (showCometTrail) {
      const trailHex = isThrowFlight ? 0xe2e8f0 : this.isDark ? 0xf8fafc : 0xfca5a5;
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
        node.mat.color.setHex(trailHex);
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
        isFrontFoot: this.swingAnim.isFrontFoot,
        isCheckSwing: this.swingAnim.isCheckSwing,
      });

      this.batterGroup.position.set(...pose.groupPos);
      this.batterPelvisGroup.position.y = 0.86 + pose.pelvisDipY;
      this.batterPelvisGroup.rotation.set(...pose.pelvisRot);
      this.batterSpinePivot.rotation.set(pose.torsoRot[0] * 0.35, pose.torsoRot[1] * 0.35, pose.torsoRot[2] * 0.35);
      this.batterTorsoPivot.rotation.set(pose.torsoRot[0] * 0.65, pose.torsoRot[1] * 0.65, pose.torsoRot[2] * 0.65);
      this.batterHead.rotation.set(...pose.headRot);
      this.batRoot.position.set(...pose.batPos);
      this.batPivot.rotation.set(...pose.batRot);

      this.batterFrontHip.rotation.set(...pose.frontHipRot);
      this.batterFrontKnee.rotation.set(...pose.frontKneeRot);
      this.batterFrontFoot.rotation.set(...pose.frontFootRot);
      this.batterBackHip.rotation.set(...pose.backHipRot);
      this.batterBackKnee.rotation.set(...pose.backKneeRot);
      this.batterBackFoot.rotation.set(...pose.backFootRot);

      this._syncBatterArmsAndShadows();

      if (p >= 1 && (!engineSwinging || this.swingAnim.contactSnapped)) {
        this.swingAnim.active = false;
        this.swingAnim.contactSnapped = false;
        this.swingAnim.isShadowSwing = false;
        this.swingAnim.isCheckSwing = false;
      }
      return;
    }

    // Grounded leg-side batting guard stance (relaxed knees, breathing heave, rhythmic crease bat-tap) -> coiled backlift!
    const backlift = Number.isFinite(Number(state?.bat?.backliftFactor))
      ? Math.max(0, Math.min(1, Number(state.bat.backliftFactor)))
      : phase === 'flight'
        ? 1
        : phase === 'runup'
          ? Math.max(0, Math.min(1, Number(state?.bowler?.runupProgress ?? state?.runupProgress) || 0))
          : 0;
    const breath = Math.sin(this.elapsedTime * 3.0) * 0.02;
    // Rhythmic soft bat-tap on popping crease while waiting in idle guard (fades smoothly out as backlift begins)
    const tapPulse = Math.pow(Math.max(0, Math.sin(this.elapsedTime * 4.2)), 4) * (1 - backlift);

    const lerpK = Math.min(1, dt * 11);
    const lerpRot = (obj, tx, ty, tz) => {
      obj.rotation.x += (tx - obj.rotation.x) * lerpK;
      obj.rotation.y += (ty - obj.rotation.y) * lerpK;
      obj.rotation.z += (tz - obj.rotation.z) * lerpK;
    };

    this.batterGroup.position.x += (-0.66 - this.batterGroup.position.x) * lerpK;
    this.batterGroup.position.z += (POPPING_CREASE_Z + 0.04 - this.batterGroup.position.z) * lerpK;

    const targetPelvisY = THREE.MathUtils.lerp(0.86 + breath * 0.25, 0.825, backlift);
    this.batterPelvisGroup.position.y += (targetPelvisY - this.batterPelvisGroup.position.y) * lerpK;
    lerpRot(this.batterPelvisGroup, 0, THREE.MathUtils.lerp(-0.04, -0.16, backlift), 0);

    // Knees flex smoothly deeper as batter coils into backlift
    lerpRot(this.batterFrontHip, THREE.MathUtils.lerp(0.22, 0.34, backlift), 0.04, 0.04);
    lerpRot(this.batterFrontKnee, THREE.MathUtils.lerp(-0.36, -0.54, backlift), 0, 0);
    lerpRot(this.batterFrontFoot, THREE.MathUtils.lerp(0.14, 0.2, backlift), 0, 0);

    lerpRot(this.batterBackHip, THREE.MathUtils.lerp(-0.18, -0.26, backlift), -0.04, -0.04);
    lerpRot(this.batterBackKnee, THREE.MathUtils.lerp(-0.3, -0.44, backlift), 0, 0);
    lerpRot(this.batterBackFoot, THREE.MathUtils.lerp(0.18, 0.24, backlift), 0, 0);

    // Front shoulder dips gently toward the bowler while hips & spine coil side-on
    const targetTorsoPitch = THREE.MathUtils.lerp(0.18 + breath * 0.5, 0.13, backlift);
    const targetTorsoYaw = THREE.MathUtils.lerp(-0.08, -0.28, backlift) - aimRad * 0.14;
    const targetTorsoRoll = THREE.MathUtils.lerp(0.02, 0.06, backlift);
    lerpRot(this.batterSpinePivot, targetTorsoPitch * 0.35, targetTorsoYaw * 0.35, targetTorsoRoll * 0.35);
    lerpRot(this.batterTorsoPivot, targetTorsoPitch * 0.65, targetTorsoYaw * 0.65, targetTorsoRoll * 0.65);

    // Head stays steady and level tracking the bowler down the pitch
    lerpRot(this.batterHead, -targetTorsoPitch * 0.55, -targetTorsoYaw * 0.72, -targetTorsoRoll * 0.5);

    const targetPosX = THREE.MathUtils.lerp(-0.44, -0.48, backlift) + aimRad * 0.06;
    const targetPosY = THREE.MathUtils.lerp(1.06 + breath * 0.3 - tapPulse * 0.036, 1.18 + (isLoft ? 0.05 : 0), backlift);
    const targetPosZ = THREE.MathUtils.lerp(POPPING_CREASE_Z + 0.02, POPPING_CREASE_Z + 0.16, backlift);

    const targetRotX = THREE.MathUtils.lerp(0.06 + breath - tapPulse * 0.08, 0.66 + (isLoft ? 0.12 : 0), backlift);
    const targetRotY = THREE.MathUtils.lerp(-0.24, -0.32, backlift) - aimRad * 0.18;
    const targetRotZ = THREE.MathUtils.lerp(0.1, 0.2, backlift) - aimRad * 0.1;

    this.batRoot.position.x += (targetPosX - this.batRoot.position.x) * lerpK;
    this.batRoot.position.y += (targetPosY - this.batRoot.position.y) * lerpK;
    this.batRoot.position.z += (targetPosZ - this.batRoot.position.z) * lerpK;

    lerpRot(this.batPivot, targetRotX, targetRotY, targetRotZ);

    this._syncBatterArmsAndShadows();
  }

  _syncBatterArmsAndShadows() {
    this.batterGroup.updateMatrixWorld(true);
    this.batRoot.updateMatrixWorld(true);

    // Connect batter shoulders through true analytical 2-bone elbow IK to the padded batting gloves on the willow handle
    this.batterFrontShoulder.getWorldPosition(this._tmpShoulderA);
    this.batterBackShoulder.getWorldPosition(this._tmpShoulderB);
    this.batTopGlove.getWorldPosition(this._tmpGloveA);
    this.batBottomGlove.getWorldPosition(this._tmpGloveB);

    // Dynamic torso-aware pole vectors so elbows always bend naturally outward (NEVER backward or clipping chest!)
    const totalYaw = this.batterPelvisGroup.rotation.y + this.batterSpinePivot.rotation.y + this.batterTorsoPivot.rotation.y;
    const cosY = Math.cos(totalYaw * 0.45);
    const sinY = Math.sin(totalYaw * 0.45);

    // Front (left) arm forms classic high outward front batting elbow
    this._tmpPoleA.set(0.88 * cosY + 0.32 * sinY, 0.26, -0.58 * cosY + 0.35 * sinY);
    this._solveTwoBoneArm(
      this.batterFrontArm,
      this.batterFrontElbow,
      this.batterFrontForearm,
      this._tmpShoulderA,
      this._tmpGloveA,
      0.31,
      0.29,
      this._tmpPoleA
    );

    // Back (right) arm wraps comfortably outside the right ribcage/hip
    this._tmpPoleB.set(0.86 * cosY - 0.24 * sinY, -0.22, 0.68 * cosY + 0.24 * sinY);
    this._solveTwoBoneArm(
      this.batterBackArm,
      this.batterBackElbow,
      this.batterBackForearm,
      this._tmpShoulderB,
      this._tmpGloveB,
      0.31,
      0.29,
      this._tmpPoleB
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
        if (fState.id) node.id = fState.id;
        const fx = Number(fState.x) || 0;
        const fz = Number(fState.z) || 0;
        const dx = fx - node.prevX;
        const dz = fz - node.prevZ;
        const speedMps = Number.isFinite(Number(fState.speedMps))
          ? Number(fState.speedMps)
          : Math.hypot(Number(fState.vx) || 0, Number(fState.vz) || 0);
        const distMoved = Math.hypot(dx, dz);
        const fallbackSprint = phase === 'ball_in_play' && Boolean(fState.isChasing) && (speedMps > 0.25 || distMoved > 0.015);
        const action = typeof fState.action === 'string' && fState.action.length > 0
          ? fState.action
          : fallbackSprint
            ? 'sprint'
            : 'ready';
        const actionProgress = Number(fState.actionProgress) || 0;

        node.group.position.set(fx, 0, fz);

        // Smooth shortest-angle facing yaw toward movement vector / target stumps / batter
        let targetYaw;
        if (Number.isFinite(Number(fState.facingRad))) {
          targetYaw = Number(fState.facingRad);
        } else if (action === 'sprint' && distMoved > 0.005) {
          targetYaw = Math.atan2(dx, dz);
        } else {
          targetYaw = Math.atan2(0 - fx, POPPING_CREASE_Z - fz);
        }
        node.group.rotation.y = shortestAngleLerp(node.group.rotation.y, targetYaw, Math.min(1, dt * 14));

        // Drive running stridePhase from engine or velocity fallback
        let stridePhase = node.stridePhase;
        if (action === 'sprint') {
          if (Number.isFinite(Number(fState.stridePhase))) {
            stridePhase = Number(fState.stridePhase);
          } else {
            stridePhase += dt * Math.max(9, speedMps * 2.1);
          }
          node.stridePhase = stridePhase;
        }

        const pose = computeFielderPose(action, {
          stridePhase,
          speedMps: speedMps > 0.2 ? speedMps : 6.5,
          actionProgress,
          elapsedTime: this.elapsedTime,
          fielderIndex: i,
        });
        const blendAlpha = action === 'sprint' || action === 'throw' || action === 'pickup' || action === 'catch'
          ? Math.min(1, dt * 18)
          : Math.min(1, dt * 10);
        this._applyHumanPose(node.rig, pose, node.lastAction === action && (action === 'sprint' || action === 'throw') ? 1 : blendAlpha);
        node.lastAction = action;
        node.prevX = fx;
        node.prevZ = fz;
      } else {
        const idlePose = computeFielderPose('ready', {
          elapsedTime: this.elapsedTime,
          fielderIndex: i,
        });
        this._applyHumanPose(node.rig, idlePose, 1);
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
    } else if ((phase === 'ball_in_play' || phase === 'ball_result') && state?.ball) {
      const fPhase = state.fielding?.phase || 'none';
      const activeFielderNode = phase === 'ball_in_play' ? this._findFielderNodeById(state.fielding?.activeFielderId) : null;

      if (
        phase === 'ball_in_play' &&
        activeFielderNode &&
        (fPhase === 'catching' || fPhase === 'pickup' || fPhase === 'throw_windup')
      ) {
        // Broadcast medium shot framing the human fielder catching, stooping to scoop, or coiling to throw!
        const fx = activeFielderNode.group.position.x;
        const fz = activeFielderNode.group.position.z;
        const sideSign = fx >= 0 ? -1 : 1;
        targetPos.set(fx + sideSign * 6.4, 3.6, fz + 8.6);
        targetLook.set(fx, 1.1, fz);
      } else if (phase === 'ball_in_play' && fPhase === 'throw_flight') {
        // Track crisp white-trailed return throw arc flying back toward the stumps/keeper!
        const bx = Number(state.ball.x) || 0;
        const by = Math.max(0.4, Number(state.ball.y) || 0.4);
        const bz = Number(state.ball.z) || 0;
        const sideSign = bx >= 0 ? -1 : 1;
        targetPos.set(
          bx * 0.55 + sideSign * 7.8,
          4.2 + Math.min(2.4, by * 0.28),
          Math.max(-52, Math.min(34, bz + 12.2))
        );
        targetLook.set(bx * 0.78, Math.max(0.95, by * 0.72), bz * 0.78);
      } else if (this.hawkEyePointCount >= 2) {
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
