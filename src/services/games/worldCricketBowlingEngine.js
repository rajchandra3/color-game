/**
 * Interactive Playable Bowling Mode Engine for World Cricket League 3D.
 * Pure, deterministic, 3D-scene-compatible state reducers and physics simulation.
 */

import {
  getCricketPitch,
  getDefaultPlayingXI,
  resolvePlayingXI,
  getWicketsForOvers,
} from './worldCricketSquads.js';

const BATTER_STUMPS_Z = 10.06;
const BAT_CONTACT_Z = 8.4;
const BOWLER_RELEASE_Z = -8.95;
const BOWLER_RELEASE_Y = 2.08;
const BOWLER_RUNUP_START_Z = -16.2;
const BOUNDARY_RADIUS_M = 68;
const BALL_RADIUS_M = 0.036;
const STUMP_HEIGHT_M = 0.711;
const STUMP_HALF_WIDTH_M = 0.1143;
const GRAVITY_MPS2 = 9.81;

const KEEPER_PACE_HOME_Z = 13.1;
const KEEPER_SPIN_HOME_Z = 11.55;
const RUNUP_DURATION_SEC = 0.72;
const BALL_RESULT_DURATION_SEC = 1.35;
const FLIGHT_PLAYABILITY_SCALE = 0.62;
const SWEET_SPOT_CENTER = 0.5;
const AIM_MIN_X = -0.65;
const AIM_MAX_X = 0.65;
const AIM_MIN_Z = 1.2;
const AIM_MAX_Z = 8.2;

const METER_SPEED_BY_DIFFICULTY = Object.freeze({
  easy: 1.32,
  medium: 1.55,
  hard: 1.92,
});

const DIFFICULTY_BATTER_BONUS = Object.freeze({
  easy: -8,
  medium: 0,
  hard: 8,
});

const DEFAULT_TEAMS = Object.freeze({
  ind: Object.freeze({ id: 'ind', code: 'IND', name: 'India', primaryHex: '#1b5fd1', accentHex: '#f58220' }),
  aus: Object.freeze({ id: 'aus', code: 'AUS', name: 'Australia', primaryHex: '#d4a017', accentHex: '#146b3a' }),
  eng: Object.freeze({ id: 'eng', code: 'ENG', name: 'England', primaryHex: '#1c3b7a', accentHex: '#c82333' }),
  rsa: Object.freeze({ id: 'rsa', code: 'RSA', name: 'South Africa', primaryHex: '#126b3f', accentHex: '#e5b82e' }),
  nzl: Object.freeze({ id: 'nzl', code: 'NZL', name: 'New Zealand', primaryHex: '#1d2229', accentHex: '#c0c7d1' }),
  pak: Object.freeze({ id: 'pak', code: 'PAK', name: 'Pakistan', primaryHex: '#0f5d32', accentHex: '#94d14f' }),
  win: Object.freeze({ id: 'win', code: 'WIN', name: 'West Indies', primaryHex: '#6c162b', accentHex: '#e3b341' }),
  srl: Object.freeze({ id: 'srl', code: 'SRL', name: 'Sri Lanka', primaryHex: '#14388a', accentHex: '#eab308' }),
});

const FIELD_SPOTS = Object.freeze([
  Object.freeze({ id: 'f1', role: 'First Slip', x: 2.15, z: 16.0 }),
  Object.freeze({ id: 'f2', role: 'Second Slip', x: 3.45, z: 15.4 }),
  Object.freeze({ id: 'f3', role: 'Cover', x: 22.5, z: -11.5 }),
  Object.freeze({ id: 'f4', role: 'Mid-Off', x: 12.5, z: -24.0 }),
  Object.freeze({ id: 'f5', role: 'Mid-On', x: -12.5, z: -24.0 }),
  Object.freeze({ id: 'f6', role: 'Mid-Wicket', x: -23.0, z: -10.5 }),
  Object.freeze({ id: 'f7', role: 'Square Leg', x: -23.5, z: 6.0 }),
  Object.freeze({ id: 'f8', role: 'Deep Cover', x: 45.0, z: -32.0 }),
  Object.freeze({ id: 'f9', role: 'Deep Mid-Wicket', x: -45.0, z: -30.0 }),
]);

export const WCL_BOWLING_DELIVERIES = Object.freeze({
  pace: Object.freeze([
    Object.freeze({ id: 'yorker', label: 'Yorker', defaultZ: 7.9, speedMult: 1.04, swingDir: 0, flipTurn: false }),
    Object.freeze({ id: 'bouncer', label: 'Bouncer', defaultZ: 1.6, speedMult: 1.02, swingDir: 0, flipTurn: false }),
    Object.freeze({ id: 'outswinger', label: 'Outswing', defaultZ: 4.8, speedMult: 1.0, swingDir: 1, flipTurn: false }),
    Object.freeze({ id: 'inswinger', label: 'Inswing', defaultZ: 4.8, speedMult: 1.0, swingDir: -1, flipTurn: false }),
    Object.freeze({ id: 'slower_ball', label: 'Slower Ball', defaultZ: 4.2, speedMult: 0.78, swingDir: 0, flipTurn: false }),
  ]),
  spin: Object.freeze([
    Object.freeze({ id: 'stock_spin', label: 'Stock Spin', defaultZ: 5.4, speedMult: 1.0, swingDir: 0, flipTurn: false }),
    Object.freeze({ id: 'googly', label: 'Googly', defaultZ: 5.2, speedMult: 0.98, swingDir: 0, flipTurn: true }),
    Object.freeze({ id: 'arm_ball', label: 'Arm Ball', defaultZ: 5.6, speedMult: 1.08, swingDir: 0, flipTurn: false }),
    Object.freeze({ id: 'flighted', label: 'Flighted', defaultZ: 6.2, speedMult: 0.90, swingDir: 0, flipTurn: false }),
    Object.freeze({ id: 'yorker', label: 'Flat Yorker', defaultZ: 7.8, speedMult: 1.05, swingDir: 0, flipTurn: false }),
  ]),
});

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function round2(val) {
  return Math.round(val * 100) / 100;
}

function round3(val) {
  return Math.round(val * 1000) / 1000;
}

function isSpinStyle(style) {
  const s = String(style || 'express').trim().toLowerCase();
  return s === 'off_spin' || s === 'leg_spin';
}

export function getDeliveriesForBowlerStyle(style = 'express') {
  return isSpinStyle(style) ? WCL_BOWLING_DELIVERIES.spin : WCL_BOWLING_DELIVERIES.pace;
}

function defaultDeliveryIdForStyle(style) {
  return isSpinStyle(style) ? 'stock_spin' : 'outswinger';
}

function formatOvers(ballsBowled = 0) {
  const safe = Math.max(0, Math.floor(Number(ballsBowled) || 0));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

function computeStrikeRate(runs = 0, balls = 0) {
  if (balls <= 0) return 0;
  return Math.round((runs / balls) * 1000) / 10;
}

function computeEconomy(runs = 0, balls = 0) {
  if (balls <= 0) return 0;
  return round2((runs * 6) / balls);
}

function nextSeededInt(seedInt) {
  return (seedInt + 0x6d2b79f5) >>> 0;
}

function floatFromSeedInt(seedInt) {
  let t = Math.imul(seedInt ^ (seedInt >>> 15), 1 | seedInt);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function drawRand(rngCtx, customRng) {
  if (typeof customRng === 'function') {
    const val = Number(customRng());
    return Number.isFinite(val) ? clamp(val, 0, 0.999999999) : 0.5;
  }
  rngCtx.seed = nextSeededInt(rngCtx.seed);
  return floatFromSeedInt(rngCtx.seed);
}

function resolveTeamObject(teamInput, fallbackId) {
  if (teamInput && typeof teamInput === 'object' && teamInput.id) {
    const base = DEFAULT_TEAMS[String(teamInput.id).toLowerCase()] || DEFAULT_TEAMS[fallbackId];
    return { ...base, ...teamInput };
  }
  const key = typeof teamInput === 'string' ? teamInput.trim().toLowerCase() : fallbackId;
  return DEFAULT_TEAMS[key] || DEFAULT_TEAMS[fallbackId];
}

function computeSweetSpotHalfWidth(bowler) {
  const ctrl = clamp(Number(bowler?.bowling?.control ?? 50), 18, 98);
  const t = (ctrl - 18) / (98 - 18);
  return round3(clamp(0.08 + t * (0.19 - 0.08), 0.08, 0.19));
}

function classifyLength(pitchZ) {
  if (pitchZ >= 6.9) return 'yorker';
  if (pitchZ >= 4.7) return 'full';
  if (pitchZ >= 2.2) return 'good';
  return 'short';
}

function classifyLine(pitchX) {
  if (pitchX > 0.1) return 'off';
  if (pitchX < -0.1) return 'leg';
  return 'middle';
}

function createIntactStumpDebris() {
  const stumpXs = [-STUMP_HALF_WIDTH_M, 0, STUMP_HALF_WIDTH_M];
  const stumpIds = ['leg_stump', 'middle_stump', 'off_stump'];
  const stumps = stumpIds.map((id, index) => ({
    id,
    kind: 'stump',
    index,
    hit: false,
    x: stumpXs[index],
    y: STUMP_HEIGHT_M / 2,
    z: BATTER_STUMPS_Z,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    zingLit: false,
  }));
  const bails = [
    {
      id: 'leg_bail',
      kind: 'bail',
      index: 0,
      hit: false,
      x: -STUMP_HALF_WIDTH_M / 2,
      y: STUMP_HEIGHT_M + 0.014,
      z: BATTER_STUMPS_Z,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      zingLit: false,
    },
    {
      id: 'off_bail',
      kind: 'bail',
      index: 1,
      hit: false,
      x: STUMP_HALF_WIDTH_M / 2,
      y: STUMP_HEIGHT_M + 0.014,
      z: BATTER_STUMPS_Z,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      zingLit: false,
    },
  ];
  return [...stumps, ...bails];
}

function createShatteredStumps(ball) {
  const intact = createIntactStumpDebris();
  const speedScale = clamp(Math.abs(ball?.vz || 24) / 16, 0.8, 1.5);
  const hitX = clamp(Number(ball?.x) || 0, -STUMP_HALF_WIDTH_M, STUMP_HALF_WIDTH_M);
  return intact.map((piece) => {
    if (piece.kind === 'bail') {
      const side = piece.index === 0 ? -1 : 1;
      return {
        ...piece,
        hit: true,
        zingLit: true,
        vx: round2(side * (1.3 + 0.6 * speedScale)),
        vy: round2(3.5 + 0.9 * speedScale),
        vz: round2(3.4 * speedScale),
        vrx: round2(11 * speedScale),
        vry: round2(side * 8),
        vrz: round2(side * 14),
      };
    }
    const dist = Math.abs(piece.x - hitX);
    if (dist <= 0.14) {
      const lateral = (piece.x - hitX) * 8.5;
      return {
        ...piece,
        hit: true,
        zingLit: true,
        vx: round2(lateral),
        vy: round2(2.2 * speedScale),
        vz: round2(5.4 * speedScale),
        vrx: round2(9.5 * speedScale),
        vry: round2(lateral * 3),
        vrz: round2(-lateral * 4),
      };
    }
    return piece;
  });
}

function stepStumpDebris(stumpDebris, dt) {
  if (!Array.isArray(stumpDebris)) return stumpDebris;
  let anyHit = false;
  const next = stumpDebris.map((p) => {
    if (!p.hit) return p;
    anyHit = true;
    const ny = p.y + p.vy * dt - 0.5 * GRAVITY_MPS2 * dt * dt;
    const floorY = p.kind === 'bail' ? 0.025 : 0.045;
    if (ny <= floorY) {
      return {
        ...p,
        x: round3(p.x + p.vx * dt * 0.45),
        y: floorY,
        z: round3(p.z + p.vz * dt * 0.45),
        vx: round3(p.vx * 0.55),
        vy: Math.abs(p.vy) > 0.8 ? round3(Math.abs(p.vy) * 0.32) : 0,
        vz: round3(p.vz * 0.55),
        rx: round3(p.rx + p.vrx * dt * 0.4),
        ry: round3(p.ry + p.vry * dt * 0.4),
        rz: round3(p.rz + p.vrz * dt * 0.4),
        vrx: round3(p.vrx * 0.65),
        vry: round3(p.vry * 0.65),
        vrz: round3(p.vrz * 0.65),
      };
    }
    return {
      ...p,
      x: round3(p.x + p.vx * dt),
      y: round3(ny),
      z: round3(p.z + p.vz * dt),
      vy: round3(p.vy - GRAVITY_MPS2 * dt),
      rx: round3(p.rx + p.vrx * dt),
      ry: round3(p.ry + p.vry * dt),
      rz: round3(p.rz + p.vrz * dt),
    };
  });
  return anyHit ? next : stumpDebris;
}

function createFielders(handedness = 'RHB') {
  const isLhb = handedness === 'LHB';
  return FIELD_SPOTS.map((f) => {
    const mirrorSlip = isLhb && /slip/i.test(f.role);
    const fx = mirrorSlip ? -f.x : f.x;
    return {
      id: f.id,
      role: f.role,
      homeX: fx,
      homeZ: f.z,
      x: fx,
      z: f.z,
      vx: 0,
      vz: 0,
      speedMps: 0,
      stridePhase: 0,
      facingRad: round3(Math.atan2(-fx, BAT_CONTACT_Z - f.z)),
      isChasing: false,
      action: 'ready',
      actionProgress: 0,
    };
  });
}

function createInitialKeeper(style) {
  const spin = isSpinStyle(style);
  const homeZ = spin ? KEEPER_SPIN_HOME_Z : KEEPER_PACE_HOME_Z;
  return {
    x: spin ? 0.14 : 0.18,
    y: 0,
    z: homeZ,
    homeZ,
    gloveY: 0.82,
    action: 'crouch',
    actionProgress: 0,
    facingRad: Math.PI,
  };
}

function createInitialBowler(style) {
  const x = isSpinStyle(style) ? 0.28 : 0.34;
  return {
    x,
    y: 0,
    z: BOWLER_RUNUP_START_Z,
    runupProgress: 0,
    stridePhase: 0,
    armAngleRad: 0,
    motionPhase: 'ready',
    speedMps: 0,
  };
}

function createHandBall(bowler) {
  const bx = Number.isFinite(bowler?.x) ? bowler.x : 0.34;
  const bz = Number.isFinite(bowler?.z) ? bowler.z : BOWLER_RUNUP_START_Z;
  return {
    x: round3(bx + 0.22),
    y: 1.48,
    z: round3(bz),
    vx: 0,
    vy: 0,
    vz: 0,
    visible: true,
    hasBouncedInPlay: false,
    bounceCountInPlay: 0,
    shotDistanceM: 0,
  };
}

function createFreshBat(bowler) {
  return {
    aimDirectionDeg: 0,
    loft: false,
    isSwinging: false,
    hasSwungThisBall: false,
    isShadowSwing: false,
    isCheckSwing: false,
    swingPhase: 'idle',
    swingProgress: 0,
    swingElapsedSec: 0,
    swingDurationSec: 0.56,
    backliftFactor: 0,
    isFrontFoot: true,
    swingDirectionDeg: 0,
    swingLoft: false,
    shotStyle: 'drive',
    exactShotId: null,
    creaseOffsetX: 0,
    contactPoint: null,
    contactQuality: null,
    triggerProgress: 0,
    reflexPose: 'guard',
    weightTransfer: 0,
    headTrackTarget: {
      x: round2((bowler?.x ?? 0.34) + 0.26),
      y: 1.65,
      z: round2(bowler?.z ?? BOWLER_RUNUP_START_Z),
    },
    footworkStrideM: 0,
  };
}

function createInitialFielding() {
  return {
    phase: 'none',
    activeFielderId: null,
    isDivingCatch: false,
    catchPoint: null,
    interceptTimeSec: 0,
    timerSec: 0,
  };
}

function createBowlingCardEntries(userXI) {
  return [...userXI]
    .sort((a, b) => (b.bowling?.overall || 0) - (a.bowling?.overall || 0))
    .map((p) => ({
      playerId: p.id,
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      role: p.role,
      jerseyNumber: p.jerseyNumber,
      handedness: p.handedness || 'RHB',
      style: p.bowling?.style || 'swing',
      rating: p.bowling?.overall || 30,
      bowling: p.bowling,
      appearance: p.appearance,
      balls: 0,
      runs: 0,
      wickets: 0,
      oversText: '0.0',
      economy: 0,
    }));
}

function createAiScorecardEntries(opponentXI) {
  return opponentXI.map((p, index) => ({
    playerId: p.id,
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    role: p.role,
    jerseyNumber: p.jerseyNumber,
    handedness: p.handedness || 'RHB',
    batting: p.batting,
    appearance: p.appearance,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
    status: index === 0 ? 'striker' : index === 1 ? 'non_striker' : 'dnb',
    dismissalText: '',
  }));
}

function buildDramaState({
  targetRuns,
  runs,
  wickets,
  maxWickets,
  ballsRemaining,
  wicketStreak = 0,
  boundaryStreak = 0,
  fireworksId = 0,
  crowdWaveId = 0,
  crowdExcitement = 0.28,
}) {
  const runsNeeded = targetRuns !== null ? Math.max(0, targetRuns - runs) : null;
  const closeChase = Boolean(
    targetRuns !== null
    && runsNeeded > 0
    && runsNeeded <= 18
    && ballsRemaining > 0
    && ballsRemaining <= 6,
  );
  const hatTrickBall = wicketStreak >= 2;
  const onFire = boundaryStreak >= 3;
  let tensionLevel = 0.14;
  if (ballsRemaining <= 6 && ballsRemaining > 0) {
    tensionLevel = Math.max(tensionLevel, 0.45 + ((6 - ballsRemaining) / 6) * 0.25);
  }
  if (closeChase) tensionLevel = Math.max(tensionLevel, 0.78);
  if (hatTrickBall) tensionLevel = Math.max(tensionLevel, 0.9);
  if (maxWickets > 0 && wickets >= maxWickets - 1) tensionLevel = Math.max(tensionLevel, 0.6);

  let bannerLabel = null;
  if (hatTrickBall) bannerLabel = 'Hat-Trick Ball';
  else if (closeChase) bannerLabel = `Defend ${runsNeeded} off ${ballsRemaining}`;
  else if (onFire) bannerLabel = `Pressure · ${boundaryStreak} Boundaries`;

  return {
    boundaryStreak,
    onFire,
    wicketStreak,
    hatTrickBall,
    closeChase,
    runsNeeded,
    ballsRemaining,
    tensionLevel: round2(clamp(tensionLevel, 0, 1)),
    crowdExcitement: round2(clamp(crowdExcitement, 0.2, 1)),
    milestoneActive: null,
    fireworksId,
    crowdWaveId,
    bannerLabel,
  };
}

function buildBowlingCommentary({
  bowlerName,
  deliveryLabel,
  speedKmh,
  releaseQuality,
  batterName,
  runs,
  isWicket,
  dismissalType,
  catcherName,
  isDivingCatch,
  shotName,
}) {
  const speedTag = `${Math.round(speedKmh)} km/h`;
  if (isWicket) {
    if (dismissalType === 'bowled') {
      return `${bowlerName} castles ${batterName} with a ${speedTag} ${deliveryLabel} and shatters the stumps.`;
    }
    if (dismissalType === 'lbw') {
      return `${bowlerName} traps ${batterName} plumb in front with a ${speedTag} ${deliveryLabel}.`;
    }
    if (isDivingCatch) {
      return `${catcherName} flies full-stretch to pull off a stunner off ${bowlerName} and remove ${batterName}.`;
    }
    return `${batterName} edges ${bowlerName}'s ${deliveryLabel} straight to ${catcherName}.`;
  }
  if (runs === 6) {
    return `${batterName} launches ${bowlerName}'s ${releaseQuality} ${deliveryLabel} into the stands with a ${shotName}.`;
  }
  if (runs === 4) {
    return `${batterName} threads the gap with a crisp ${shotName} off ${bowlerName} for four.`;
  }
  if (runs === 0) {
    return `${bowlerName} beats the bat with a ${speedTag} ${deliveryLabel} for a tight dot ball.`;
  }
  const runWord = runs === 1 ? 'single' : runs === 2 ? 'brace' : 'three';
  return `${batterName} works ${bowlerName}'s ${deliveryLabel} into the outfield for a ${runWord}.`;
}

export function createBowlingInningsState({
  userXI,
  opponentXI,
  playerTeam,
  opponentTeam,
  overs = 2,
  pitchId = 'balanced',
  mode = 'blitz',
  difficulty = 'medium',
  targetToDefend = null,
  seed = 2026,
  rng,
} = {}) {
  const resolvedPlayerTeam = resolveTeamObject(playerTeam, 'ind');
  const fallbackOppId = resolvedPlayerTeam.id === 'aus' ? 'ind' : 'aus';
  const resolvedOpponentTeam = resolveTeamObject(opponentTeam, fallbackOppId);

  const resolvedUserXI = Array.isArray(userXI) && userXI.length > 0
    ? userXI
    : resolvePlayingXI(resolvedPlayerTeam.id);
  const resolvedOpponentXI = Array.isArray(opponentXI) && opponentXI.length > 0
    ? opponentXI
    : getDefaultPlayingXI(resolvedOpponentTeam.id);

  const safeOvers = Math.max(1, Math.round(Number(overs) || 2));
  const maxBalls = safeOvers * 6;
  const maxWickets = Math.min(getWicketsForOvers(safeOvers), Math.max(1, resolvedOpponentXI.length - 1));
  const pitchConfig = getCricketPitch(pitchId);
  const normalizedMode = String(mode || 'blitz').trim().toLowerCase();
  const rawDiff = String(difficulty || 'medium').trim().toLowerCase();
  const normalizedDifficulty = Object.prototype.hasOwnProperty.call(METER_SPEED_BY_DIFFICULTY, rawDiff)
    ? rawDiff
    : 'medium';

  const parsedTarget = Number(targetToDefend);
  const targetRuns = targetToDefend !== null && Number.isFinite(parsedTarget) && parsedTarget > 0
    ? Math.floor(parsedTarget)
    : null;

  const initSeed = (Math.imul((Math.floor(Number(seed) || 2026) ^ 0x9e3779b9), 0x85ebca6b) >>> 0);
  const rngCtx = { seed: initSeed };
  // Consume one optional draw if caller passed a seeded rng without mutating determinism
  if (typeof rng === 'function') {
    rngCtx.seed = (initSeed ^ Math.floor(clamp(Number(rng()), 0, 0.999999) * 0x7fffffff)) >>> 0;
  }

  const bowlingCard = createBowlingCardEntries(resolvedUserXI);
  const activeBowler = bowlingCard[0];
  const aiScorecard = createAiScorecardEntries(resolvedOpponentXI);
  const activeBatter = resolvedOpponentXI[0];
  const nonStriker = resolvedOpponentXI[1] || resolvedOpponentXI[0];
  const bowler = createInitialBowler(activeBowler.style);
  const defaultDeliveryId = defaultDeliveryIdForStyle(activeBowler.style);

  const drama = buildDramaState({
    targetRuns,
    runs: 0,
    wickets: 0,
    maxWickets,
    ballsRemaining: maxBalls,
  });

  const openingLine = targetRuns !== null
    ? `${activeBowler.name} takes the new ball as ${resolvedPlayerTeam.name} defend ${targetRuns} on ${pitchConfig.label}.`
    : `${activeBowler.name} opens the attack against ${activeBatter.name} on ${pitchConfig.label}.`;

  return {
    isUserBowling: true,
    status: 'playing',
    phase: 'bowling_aim',
    matchOutcome: null,
    inningsComplete: false,
    targetSet: null,
    inningsOverReason: null,
    resultSummary: null,
    oversLimit: safeOvers,
    maxBalls,
    maxWickets,
    runs: 0,
    wickets: 0,
    ballsBowled: 0,
    ballsRemaining: maxBalls,
    oversText: '0.0',
    targetRuns,
    targetToDefend: targetRuns,
    runsNeeded: targetRuns,
    pitchId: pitchConfig.id,
    pitchConfig,
    mode: normalizedMode,
    difficulty: normalizedDifficulty,
    playerTeam: resolvedPlayerTeam,
    opponentTeam: resolvedOpponentTeam,
    userXI: resolvedUserXI,
    opponentXI: resolvedOpponentXI,
    rngState: rngCtx.seed,
    bowlingCard,
    availableBowlers: bowlingCard,
    activeBowler,
    activeBowlerId: activeBowler.playerId,
    canSwitchBowler: true,
    aiScorecard,
    scorecard: aiScorecard,
    strikerIndex: 0,
    nonStrikerIndex: resolvedOpponentXI.length > 1 ? 1 : 0,
    nextBatterIndex: resolvedOpponentXI.length > 2 ? 2 : resolvedOpponentXI.length,
    activeBatter,
    activeBatterHandedness: activeBatter?.handedness === 'LHB' ? 'LHB' : 'RHB',
    nonStriker,
    partnership: { runs: 0, balls: 0 },
    fallOfWickets: [],
    thisOverBalls: [],
    currentOver: [],
    overHistory: [],
    lastShot: null,
    events: [],
    drama,
    delivery: null,
    bowler,
    ball: createHandBall(bowler),
    fielders: createFielders(activeBatter?.handedness === 'LHB' ? 'LHB' : 'RHB'),
    fielding: createInitialFielding(),
    keeper: createInitialKeeper(activeBowler.style),
    bat: createFreshBat(bowler),
    stumpDebris: createIntactStumpDebris(),
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    commentary: openingLine,
    phaseTimerSec: 0,
    ballInPlayElapsedSec: 0,
    pendingOutcome: null,
    bowlingControl: {
      aimX: 0.14,
      aimZ: 5.2,
      deliveryTypeId: defaultDeliveryId,
      meterActive: false,
      meterPos: 0,
      meterDir: 1,
      sweetSpotCenter: SWEET_SPOT_CENTER,
      sweetSpotHalfWidth: computeSweetSpotHalfWidth(activeBowler),
      releaseQuality: null,
    },
  };
}

export function selectUserBowler(state, playerId) {
  if (!state || !state.isUserBowling || state.status !== 'playing') return state;
  if (state.phase !== 'bowling_aim') return state;
  const atOverBoundary = state.ballsBowled === 0 || state.ballsBowled % 6 === 0;
  if (!atOverBoundary) return state;

  const targetId = String(playerId || '').trim();
  const nextBowler = state.bowlingCard.find((b) => b.playerId === targetId || b.id === targetId);
  if (!nextBowler || nextBowler.playerId === state.activeBowler?.playerId) return state;

  const validDeliveries = getDeliveriesForBowlerStyle(nextBowler.style);
  const currentDelivery = validDeliveries.find((d) => d.id === state.bowlingControl.deliveryTypeId);
  const nextDelivery = currentDelivery
    || validDeliveries.find((d) => d.id === defaultDeliveryIdForStyle(nextBowler.style))
    || validDeliveries[0];

  const nextAimZ = currentDelivery
    ? state.bowlingControl.aimZ
    : clamp(nextDelivery.defaultZ, AIM_MIN_Z, AIM_MAX_Z);

  const bowler = createInitialBowler(nextBowler.style);
  return {
    ...state,
    activeBowler: nextBowler,
    activeBowlerId: nextBowler.playerId,
    bowler,
    ball: createHandBall(bowler),
    keeper: createInitialKeeper(nextBowler.style),
    bat: createFreshBat(bowler),
    commentary: `${nextBowler.name} comes into the attack for ${state.playerTeam.name}.`,
    bowlingControl: {
      ...state.bowlingControl,
      deliveryTypeId: nextDelivery.id,
      aimZ: round3(nextAimZ),
      sweetSpotHalfWidth: computeSweetSpotHalfWidth(nextBowler),
      releaseQuality: null,
    },
  };
}

export function setBowlingAim(state, aimX, aimZ) {
  if (!state || !state.isUserBowling || state.status !== 'playing') return state;
  if (state.phase !== 'bowling_aim') return state;

  const nextX = Number.isFinite(Number(aimX))
    ? round3(clamp(Number(aimX), AIM_MIN_X, AIM_MAX_X))
    : state.bowlingControl.aimX;
  const nextZ = Number.isFinite(Number(aimZ))
    ? round3(clamp(Number(aimZ), AIM_MIN_Z, AIM_MAX_Z))
    : state.bowlingControl.aimZ;

  return {
    ...state,
    bowlingControl: {
      ...state.bowlingControl,
      aimX: nextX,
      aimZ: nextZ,
    },
  };
}

export function setBowlingDeliveryType(state, deliveryTypeId) {
  if (!state || !state.isUserBowling || state.status !== 'playing') return state;
  if (state.phase !== 'bowling_aim') return state;

  const list = getDeliveriesForBowlerStyle(state.activeBowler?.style);
  const match = list.find((d) => d.id === deliveryTypeId);
  if (!match) return state;

  return {
    ...state,
    bowlingControl: {
      ...state.bowlingControl,
      deliveryTypeId: match.id,
      aimZ: round3(clamp(match.defaultZ, AIM_MIN_Z, AIM_MAX_Z)),
    },
  };
}

export function startBowlingMeter(state) {
  if (!state || !state.isUserBowling || state.status !== 'playing') return state;
  if (state.phase !== 'bowling_aim') return state;

  return {
    ...state,
    phase: 'bowling_meter',
    phaseTimerSec: 0,
    events: [],
    bowlingControl: {
      ...state.bowlingControl,
      meterActive: true,
      meterPos: 0,
      meterDir: 1,
      releaseQuality: null,
    },
  };
}

function buildDeliveryPhysics(state, deliverySpec, releaseQuality, rngCtx, customRng) {
  const bowler = state.activeBowler;
  const attrs = bowler.bowling || {};
  const pitch = state.pitchConfig || getCricketPitch(state.pitchId);
  const spin = isSpinStyle(bowler.style);

  const paceStat = clamp(Number(attrs.pace) || 40, 18, 99);
  const ctrlStat = clamp(Number(attrs.control) || 40, 18, 99);
  const varStat = clamp(Number(attrs.variation) || 40, 18, 99);
  const spinStat = clamp(Number(attrs.spinSkill) || 40, 18, 99);

  const qualitySpeedMult = releaseQuality === 'perfect' ? 1.03 : releaseQuality === 'good' ? 1.0 : 0.94;
  const rawBaseKmh = spin
    ? 74 + ((paceStat - 20) / 30) * 14
    : 98 + ((paceStat - 20) / 79) * 51;
  const speedKmh = round2(
    clamp(
      rawBaseKmh * (deliverySpec.speedMult || 1) * (spin ? 1 : pitch.paceMult) * qualitySpeedMult,
      68,
      158,
    ),
  );

  // Control & release quality govern pitch dispersion
  const ctrlFactor = 1 - ((ctrlStat - 18) / 80) * 0.55; // 1.0 for low ctrl, 0.45 for elite ctrl
  const spreadX = releaseQuality === 'perfect'
    ? 0.025 * ctrlFactor
    : releaseQuality === 'good'
      ? 0.095 * ctrlFactor
      : 0.28 * ctrlFactor;
  const spreadZ = releaseQuality === 'perfect'
    ? 0.14 * ctrlFactor
    : releaseQuality === 'good'
      ? 0.42 * ctrlFactor
      : 0.95 * ctrlFactor;

  const jitterX = (drawRand(rngCtx, customRng) * 2 - 1) * spreadX;
  const jitterZ = (drawRand(rngCtx, customRng) * 2 - 1) * spreadZ;
  const pitchX = round3(clamp(state.bowlingControl.aimX + jitterX, -0.78, 0.78));
  const pitchZ = round3(clamp(state.bowlingControl.aimZ + jitterZ, 0.85, 8.32));

  const length = classifyLength(pitchZ);
  const line = classifyLine(pitchX);

  const bowlerX = spin ? 0.28 : 0.34;
  const releasePos = { x: bowlerX, y: BOWLER_RELEASE_Y, z: BOWLER_RELEASE_Z };

  const speedMps = (speedKmh / 3.6) * FLIGHT_PLAYABILITY_SCALE;
  const dz1 = Math.max(2.5, pitchZ - releasePos.z);
  const bounceTimeSec = round3(clamp(dz1 / speedMps, 0.26, 1.35));

  const qualityMoveMult = releaseQuality === 'perfect' ? 1.15 : releaseQuality === 'good' ? 0.92 : 0.55;
  const varFactor = 0.55 + (varStat / 100) * 0.7;

  let swingDir = deliverySpec.swingDir || 0;
  let axSwing = 0;
  let spinDir = 0;
  let turnVelX = 0;

  if (spin) {
    const baseSpinDir = bowler.style === 'leg_spin' ? 1 : -1;
    spinDir = deliverySpec.flipTurn ? -baseSpinDir : baseSpinDir;
    const armBallScale = deliverySpec.id === 'arm_ball' ? 0.22 : deliverySpec.id === 'flighted' ? 1.18 : 1.0;
    const spinPower = (0.35 + (spinStat / 100) * 0.95) * pitch.spinMult * qualityMoveMult * armBallScale;
    turnVelX = round3(spinDir * spinPower * 0.95);
    axSwing = round3(spinDir * 0.12 * pitch.spinMult);
  } else {
    if (swingDir === 0 && bowler.style === 'swing') {
      swingDir = pitchX >= 0 ? 1 : -1;
    }
    const swingMag = (bowler.style === 'swing' ? 1.35 : 0.55) * pitch.seamMult * varFactor * qualityMoveMult;
    axSwing = round3(swingDir * swingMag);
    turnVelX = round3(swingDir * 0.22 * pitch.seamMult * qualityMoveMult);
  }

  const vz1 = round3(dz1 / bounceTimeSec);
  const vx1 = round3((pitchX - releasePos.x - 0.5 * axSwing * bounceTimeSec * bounceTimeSec) / bounceTimeSec);
  const vy1 = round3((BALL_RADIUS_M - releasePos.y + 0.5 * GRAVITY_MPS2 * bounceTimeSec * bounceTimeSec) / bounceTimeSec);

  const vyImpact = vy1 - GRAVITY_MPS2 * bounceTimeSec;
  const bouncerBoost = deliverySpec.id === 'bouncer' ? 1.16 : 1.0;
  const restitution = clamp((spin ? 0.56 : 0.6) * pitch.bounceMult * bouncerBoost, 0.42, 0.84);

  const vx2 = round3(vx1 + axSwing * bounceTimeSec + turnVelX);
  const vy2 = round3(Math.max(1.35, Math.abs(vyImpact) * restitution));
  const vz2 = round3(vz1 * (spin ? 0.86 : 0.92));

  const postToContactSec = Math.max(0.05, (BAT_CONTACT_Z - pitchZ) / vz2);
  const postToStumpsSec = Math.max(0.08, (BATTER_STUMPS_Z - pitchZ) / vz2);
  const optimalContactTimeSec = round3(bounceTimeSec + postToContactSec);

  const projectedStumpX = round3(pitchX + vx2 * postToStumpsSec);
  const projectedStumpY = round3(
    Math.max(BALL_RADIUS_M, BALL_RADIUS_M + vy2 * postToStumpsSec - 0.5 * GRAVITY_MPS2 * postToStumpsSec * postToStumpsSec),
  );
  const turnMagnitudeM = round3(Math.abs(turnVelX * postToStumpsSec));

  return {
    ballNumber: state.ballsBowled + 1,
    deliveryTypeId: deliverySpec.id,
    deliveryLabel: deliverySpec.label,
    bowlerStyle: bowler.style === 'express' ? 'express_pace' : bowler.style,
    bowlerLabel: deliverySpec.label,
    bowlerId: bowler.playerId,
    bowlerName: bowler.name,
    bowlerShortName: bowler.shortName,
    pitchId: pitch.id,
    bowlerX,
    speedKmh,
    isSpin: spin,
    isGoogly: Boolean(deliverySpec.flipTurn),
    releaseQuality,
    swingDir,
    spinDir,
    showTrajectoryHint: false,
    pitchSpot: {
      x: pitchX,
      z: pitchZ,
      length,
      line,
      turnDir: spin ? spinDir : swingDir,
      turnMagnitudeM,
    },
    releasePos,
    preBounceVel: { x: vx1, y: vy1, z: vz1 },
    postBounceVel: { x: vx2, y: vy2, z: vz2 },
    axSwing,
    flightElapsedSec: 0,
    flightProgress: 0,
    bounceTimeSec,
    optimalContactTimeSec,
    hasBounced: false,
    projectedAtStumps: {
      x: projectedStumpX,
      y: projectedStumpY,
    },
  };
}

export function releaseBowlingDelivery(state, rng) {
  if (!state || !state.isUserBowling || state.status !== 'playing') return state;
  if (state.phase !== 'bowling_meter') return state;

  const ctrl = state.bowlingControl;
  const dist = Math.abs(ctrl.meterPos - ctrl.sweetSpotCenter);
  const releaseQuality = dist <= ctrl.sweetSpotHalfWidth
    ? 'perfect'
    : dist <= ctrl.sweetSpotHalfWidth * 2
      ? 'good'
      : 'loose';

  const deliveries = getDeliveriesForBowlerStyle(state.activeBowler.style);
  const deliverySpec = deliveries.find((d) => d.id === ctrl.deliveryTypeId) || deliveries[0];
  const rngCtx = { seed: state.rngState >>> 0 };
  const delivery = buildDeliveryPhysics(state, deliverySpec, releaseQuality, rngCtx, rng);

  const bowler = {
    ...createInitialBowler(state.activeBowler.style),
    motionPhase: 'walk_in',
    speedMps: delivery.isSpin ? 3.8 : 6.4,
  };

  return {
    ...state,
    phase: 'runup',
    phaseTimerSec: 0,
    ballInPlayElapsedSec: 0,
    rngState: rngCtx.seed,
    delivery,
    bowler,
    ball: createHandBall(bowler),
    bat: createFreshBat(bowler),
    stumpDebris: createIntactStumpDebris(),
    fielding: createInitialFielding(),
    fielders: createFielders(state.activeBatterHandedness || 'RHB'),
    keeper: createInitialKeeper(state.activeBowler.style),
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    pendingOutcome: null,
    events: [],
    bowlingControl: {
      ...ctrl,
      meterActive: false,
      releaseQuality,
    },
  };
}

function pickCatcherName(state, fielderId) {
  const nonBowlers = state.userXI.filter((p) => p.id !== state.activeBowler?.playerId);
  const pool = nonBowlers.length > 0 ? nonBowlers : state.userXI;
  const num = Number(String(fielderId || '').replace(/\D+/g, '')) || 1;
  const picked = pool[(num + state.ballsBowled) % pool.length];
  return picked?.shortName || 'Fielder';
}

function resolveAiBatterContact(state, ballPos, rngCtx, customRng) {
  const bowler = state.activeBowler;
  const batter = state.activeBatter;
  const delivery = state.delivery;
  const pitch = state.pitchConfig || getCricketPitch(state.pitchId);
  const bAttrs = bowler.bowling || {};
  const batAttrs = batter.batting || {};

  const spin = delivery.isSpin;
  const bowlerCore = spin
    ? (0.38 * (bAttrs.overall || 35) + 0.28 * (bAttrs.control || 35) + 0.14 * (bAttrs.variation || 35) + 0.20 * (bAttrs.spinSkill || 35))
    : (0.38 * (bAttrs.overall || 35) + 0.28 * (bAttrs.control || 35) + 0.18 * (bAttrs.pace || 35) + 0.16 * (bAttrs.variation || 35));

  const pitchHelp = spin ? pitch.spinMult : (0.6 * pitch.seamMult + 0.4 * pitch.bounceMult);
  const releaseBonus = delivery.releaseQuality === 'perfect' ? 16 : delivery.releaseQuality === 'good' ? 4 : -20;

  let tacticBonus = 0;
  const absPitchX = Math.abs(delivery.pitchSpot.x);
  if (delivery.pitchSpot.length === 'yorker' && absPitchX <= 0.24) tacticBonus += 7;
  else if (delivery.pitchSpot.length === 'good' && absPitchX <= 0.28) tacticBonus += 5;
  else if (delivery.deliveryTypeId === 'bouncer' && pitch.bounceMult >= 1.05) tacticBonus += 5;
  if (delivery.isGoogly || delivery.deliveryTypeId === 'slower_ball' || delivery.deliveryTypeId === 'arm_ball') {
    tacticBonus += clamp(((bAttrs.variation || 50) - 50) / 10, -2, 5);
  }
  if (absPitchX > 0.44) tacticBonus -= 6;

  const bowlerEffective = bowlerCore * (0.78 + 0.22 * pitchHelp) + releaseBonus + tacticBonus;

  const diffBonus = DIFFICULTY_BATTER_BONUS[state.difficulty] ?? 0;
  const batterCore = spin
    ? (0.36 * (batAttrs.overall || 75) + 0.24 * (batAttrs.timing || 75) + 0.12 * (batAttrs.placement || 75) + 0.28 * (batAttrs.spinSkill || 75))
    : (0.36 * (batAttrs.overall || 75) + 0.22 * (batAttrs.timing || 75) + 0.14 * (batAttrs.power || 75) + 0.28 * (batAttrs.paceSkill || 75));
  const batterEffective = batterCore * (0.86 + 0.14 * pitch.parRunRateMult) + diffBonus;

  const bowlerAdv = clamp((bowlerEffective - batterEffective) / 52, -1.2, 1.2);

  let pWicket = clamp(0.115 + bowlerAdv * 0.15, 0.025, 0.34);
  if (delivery.releaseQuality === 'loose') pWicket = Math.min(pWicket, 0.05);

  const u = drawRand(rngCtx, customRng);

  if (u < pWicket) {
    const proj = delivery.projectedAtStumps;
    const onStumps = Math.abs(proj.x) <= STUMP_HALF_WIDTH_M + 0.085 && proj.y <= STUMP_HEIGHT_M + 0.14;
    const wRoll = drawRand(rngCtx, customRng);
    let dismissalType = 'caught';
    if (onStumps) {
      if (delivery.pitchSpot.length === 'yorker' || wRoll < 0.48) dismissalType = 'bowled';
      else if (wRoll < 0.78) dismissalType = 'lbw';
      else dismissalType = 'caught';
    } else if (wRoll < 0.14 && Math.abs(proj.x) <= STUMP_HALF_WIDTH_M + 0.16 && proj.y <= STUMP_HEIGHT_M + 0.2) {
      dismissalType = 'bowled';
    }

    if (dismissalType === 'bowled') {
      return {
        isWicket: true,
        dismissalType: 'bowled',
        runs: 0,
        shotName: 'Beaten',
        shotStyle: 'defend',
        directionDeg: 0,
        loft: false,
        exitSpeedKmh: 0,
        distanceM: 0,
        isDivingCatch: false,
        catcherFielderId: null,
        catcherName: null,
        durationSec: 0.82,
        ballVel: { x: delivery.postBounceVel.x * 0.65, y: 0.4, z: Math.max(10, delivery.postBounceVel.z * 0.85) },
      };
    }

    if (dismissalType === 'lbw') {
      return {
        isWicket: true,
        dismissalType: 'lbw',
        runs: 0,
        shotName: 'Trapped LBW',
        shotStyle: 'defend',
        directionDeg: -8,
        loft: false,
        exitSpeedKmh: 0,
        distanceM: 0,
        isDivingCatch: false,
        catcherFielderId: null,
        catcherName: null,
        durationSec: 0.68,
        ballVel: { x: delivery.postBounceVel.x * 0.4, y: 1.4, z: 2.2 },
      };
    }

    // Caught (outfield or slip/circle, with diving catch chance)
    const catchRoll = drawRand(rngCtx, customRng);
    const fielderIdx = Math.floor(drawRand(rngCtx, customRng) * state.fielders.length);
    const targetFielder = state.fielders[clamp(fielderIdx, 0, state.fielders.length - 1)];
    const isDivingCatch = catchRoll < 0.36;
    const catcherName = pickCatcherName(state, targetFielder.id);
    const dx = targetFielder.homeX - ballPos.x;
    const dz = targetFielder.homeZ - ballPos.z;
    const dist = Math.hypot(dx, dz);
    const flightT = round2(clamp(0.55 + dist / 34, 0.62, 1.55));
    const vx = round3(dx / flightT);
    const vz = round3(dz / flightT);
    const catchHeight = isDivingCatch ? 0.52 : 1.25;
    const vy = round3((catchHeight - ballPos.y + 0.5 * GRAVITY_MPS2 * flightT * flightT) / flightT);
    const dirDeg = round2(clamp((Math.atan2(dx, -dz) * 180) / Math.PI, -75, 75));

    return {
      isWicket: true,
      dismissalType: 'caught',
      runs: 0,
      shotName: isDivingCatch ? 'Screamer Catch' : 'Caught Out',
      shotStyle: dist > 18 ? 'loft' : 'drive',
      directionDeg: dirDeg,
      loft: dist > 18,
      exitSpeedKmh: Math.round(clamp(Math.hypot(vx, vy, vz) * 3.6, 52, 118)),
      distanceM: Math.round(dist),
      isDivingCatch,
      catcherFielderId: targetFielder.id,
      catcherName,
      catchPoint: { x: targetFielder.homeX, y: catchHeight, z: targetFielder.homeZ },
      durationSec: flightT,
      ballVel: { x: vx, y: vy, z: vz },
    };
  }

  // Non-wicket outcome distribution (0, 1, 2, 3, 4, 6)
  const batAdv = -bowlerAdv;
  const powerBoost = ((batAttrs.power || 78) - 70) / 140;
  const loosePenalty = delivery.releaseQuality === 'loose' ? 0.24 : 0;

  const pDot = clamp(0.35 - batAdv * 0.16 - loosePenalty * 0.7, 0.08, 0.62);
  const pOne = clamp(0.32 - loosePenalty * 0.2, 0.14, 0.42);
  const pTwo = 0.11;
  const pThree = 0.02;
  const pSix = clamp(0.065 + batAdv * 0.065 + powerBoost * 0.06 + loosePenalty * 0.55, 0.015, 0.32);

  const rem = clamp((u - pWicket) / Math.max(0.001, 1 - pWicket), 0, 0.999999);
  let runs = 4;
  if (rem < pDot) runs = 0;
  else if (rem < pDot + pOne) runs = 1;
  else if (rem < pDot + pOne + pTwo) runs = 2;
  else if (rem < pDot + pOne + pTwo + pThree) runs = 3;
  else if (rem >= 1 - pSix) runs = 6;

  const shotRoll = drawRand(rngCtx, customRng);
  const dirDeg = round2((shotRoll * 2 - 1) * 64);
  const dirRad = (dirDeg * Math.PI) / 180;
  const isLoft = runs === 6;

  if (runs === 0) {
    const beaten = drawRand(rngCtx, customRng) < 0.52;
    if (beaten) {
      return {
        isWicket: false,
        dismissalType: null,
        runs: 0,
        beaten: true,
        shotName: 'Play and Miss',
        shotStyle: 'defend',
        directionDeg: dirDeg,
        loft: false,
        exitSpeedKmh: 0,
        distanceM: 0,
        isDivingCatch: false,
        catcherFielderId: null,
        catcherName: null,
        durationSec: 0.45,
        ballVel: { x: delivery.postBounceVel.x, y: 0.5, z: Math.max(8, delivery.postBounceVel.z * 0.85) },
      };
    }
    return {
      isWicket: false,
      dismissalType: null,
      runs: 0,
      beaten: false,
      shotName: 'Forward Defense',
      shotStyle: 'defend',
      directionDeg: dirDeg * 0.5,
      loft: false,
      exitSpeedKmh: 42,
      distanceM: 9,
      isDivingCatch: false,
      catcherFielderId: 'f3',
      catcherName: null,
      durationSec: 0.65,
      ballVel: { x: round3(Math.sin(dirRad) * 9), y: 1.2, z: round3(-Math.cos(dirRad) * 9) },
    };
  }

  const shotName = runs === 6
    ? (dirDeg < -18 ? 'Lofted Pull' : dirDeg > 18 ? 'Inside-Out Loft' : 'Straight Six')
    : runs === 4
      ? (dirDeg > 20 ? 'Cover Drive' : dirDeg < -20 ? 'Whipped Flick' : 'Straight Drive')
      : (dirDeg > 15 ? 'Off-Side Push' : dirDeg < -15 ? 'Leg-Side Clip' : 'Crisp Drive');

  const shotStyle = runs === 6
    ? 'loft'
    : delivery.pitchSpot.length === 'short' && dirDeg < -15
      ? 'pull'
      : delivery.pitchSpot.length === 'short' && dirDeg > 20
        ? 'cut'
        : dirDeg < -22
          ? 'flick'
          : 'drive';

  const targetDist = runs === 6
    ? round2(76 + drawRand(rngCtx, customRng) * 26)
    : runs === 4
      ? round2(BOUNDARY_RADIUS_M + 3)
      : round2(18 + runs * 11 + drawRand(rngCtx, customRng) * 8);

  const durationSec = runs === 6 ? 1.45 : runs === 4 ? 1.15 : 0.95;
  const horizSpeed = targetDist / durationSec;
  const vx = round3(Math.sin(dirRad) * horizSpeed);
  const vz = round3(-Math.cos(dirRad) * horizSpeed);
  const vy = runs === 6 ? round3(0.5 * GRAVITY_MPS2 * durationSec + 2.8) : runs === 4 ? 2.6 : 1.9;

  // Pick nearest outfielder for ground shots
  let nearestId = state.fielders[0].id;
  let bestD = Infinity;
  const endX = ballPos.x + vx * durationSec;
  const endZ = ballPos.z + vz * durationSec;
  for (const f of state.fielders) {
    const d = Math.hypot(f.homeX - endX, f.homeZ - endZ);
    if (d < bestD) {
      bestD = d;
      nearestId = f.id;
    }
  }

  return {
    isWicket: false,
    dismissalType: null,
    runs,
    beaten: false,
    shotName,
    shotStyle,
    directionDeg: dirDeg,
    loft: isLoft,
    exitSpeedKmh: Math.round(clamp(Math.hypot(vx, vy, vz) * 2.4, 68, 146)),
    distanceM: Math.round(targetDist),
    isDivingCatch: false,
    catcherFielderId: nearestId,
    catcherName: null,
    durationSec,
    ballVel: { x: vx, y: vy, z: vz },
  };
}

function finalizeBallOutcome(state, outcome, events) {
  const nextBallsBowled = state.ballsBowled + 1;
  const nextBallsRemaining = Math.max(0, state.maxBalls - nextBallsBowled);
  const nextOversText = formatOvers(nextBallsBowled);
  const nextRuns = state.runs + outcome.runs;
  const nextWickets = state.wickets + (outcome.isWicket ? 1 : 0);
  const overCompleted = nextBallsBowled % 6 === 0;

  // Update active bowler figures in bowlingCard & availableBowlers
  const nextBowlingCard = state.bowlingCard.map((b) => {
    if (b.playerId !== state.activeBowler.playerId) return b;
    const bBalls = b.balls + 1;
    const bRuns = b.runs + outcome.runs;
    const bWickets = b.wickets + (outcome.isWicket ? 1 : 0);
    return {
      ...b,
      balls: bBalls,
      runs: bRuns,
      wickets: bWickets,
      oversText: formatOvers(bBalls),
      economy: computeEconomy(bRuns, bBalls),
    };
  });
  const nextActiveBowler = nextBowlingCard.find((b) => b.playerId === state.activeBowler.playerId);

  // Update AI scorecard & strike rotation
  let strikerIdx = state.strikerIndex;
  let nonStrikerIdx = state.nonStrikerIndex;
  let nextBatterIdx = state.nextBatterIndex;
  const fallOfWickets = [...state.fallOfWickets];
  let partnership = { ...state.partnership };

  const dismissedBatter = state.aiScorecard[strikerIdx];
  const nextAiScorecard = state.aiScorecard.map((entry, idx) => {
    if (idx !== strikerIdx) return entry;
    const eBalls = entry.balls + 1;
    const eRuns = entry.runs + outcome.runs;
    const eFours = entry.fours + (outcome.runs === 4 ? 1 : 0);
    const eSixes = entry.sixes + (outcome.runs === 6 ? 1 : 0);
    const dismissalText = outcome.isWicket
      ? outcome.dismissalType === 'bowled'
        ? `b ${state.activeBowler.shortName}`
        : outcome.dismissalType === 'lbw'
          ? `lbw b ${state.activeBowler.shortName}`
          : `c ${outcome.catcherName} b ${state.activeBowler.shortName}`
      : '';
    return {
      ...entry,
      runs: eRuns,
      balls: eBalls,
      fours: eFours,
      sixes: eSixes,
      strikeRate: computeStrikeRate(eRuns, eBalls),
      status: outcome.isWicket ? 'out' : entry.status,
      dismissalText,
    };
  });

  if (outcome.isWicket) {
    fallOfWickets.push({
      wicketNumber: nextWickets,
      runs: nextRuns,
      overs: nextOversText,
      batterName: dismissedBatter.name,
    });
    partnership = { runs: 0, balls: 0 };
    if (nextWickets < state.maxWickets && nextBatterIdx < nextAiScorecard.length) {
      strikerIdx = nextBatterIdx;
      nextBatterIdx += 1;
      nextAiScorecard[strikerIdx] = { ...nextAiScorecard[strikerIdx], status: 'striker' };
    }
  } else {
    partnership = {
      runs: partnership.runs + outcome.runs,
      balls: partnership.balls + 1,
    };
    if (outcome.runs % 2 === 1 && strikerIdx !== nonStrikerIdx) {
      const prev = strikerIdx;
      strikerIdx = nonStrikerIdx;
      nonStrikerIdx = prev;
    }
  }

  const badge = outcome.isWicket ? 'W' : String(outcome.runs);
  const nextThisOver = [...state.thisOverBalls, badge];
  const nextOverHistory = overCompleted ? [...state.overHistory, nextThisOver] : state.overHistory;

  if (overCompleted) {
    events.push({ type: 'over_complete', overNumber: nextBallsBowled / 6 });
    if (nextWickets < state.maxWickets && strikerIdx !== nonStrikerIdx) {
      const prev = strikerIdx;
      strikerIdx = nonStrikerIdx;
      nonStrikerIdx = prev;
    }
  }

  // Sync striker/non_striker statuses cleanly
  const syncedAiScorecard = nextAiScorecard.map((entry, idx) => {
    if (entry.status === 'out') return entry;
    if (idx === strikerIdx) return { ...entry, status: 'striker' };
    if (idx === nonStrikerIdx) return { ...entry, status: 'non_striker' };
    return entry;
  });

  const nextActiveBatter = state.opponentXI[strikerIdx] || state.activeBatter;
  const nextNonStriker = state.opponentXI[nonStrikerIdx] || state.nonStriker;

  // Emit scoring/wicket audio & visual events
  if (outcome.isWicket) {
    if (outcome.dismissalType === 'bowled') {
      events.push({ type: 'wicket_bowled', bowlerName: state.activeBowler.name });
    } else if (outcome.dismissalType === 'lbw') {
      events.push({ type: 'wicket_lbw', bowlerName: state.activeBowler.name });
    } else {
      events.push({
        type: 'wicket_caught',
        bowlerName: state.activeBowler.name,
        catcherName: outcome.catcherName,
        isDivingCatch: outcome.isDivingCatch,
      });
    }
  } else if (outcome.runs === 6) {
    events.push({ type: 'boundary_6', runs: 6, distanceM: outcome.distanceM });
  } else if (outcome.runs === 4) {
    events.push({ type: 'boundary_4', runs: 4, distanceM: outcome.distanceM });
  } else if (outcome.runs === 0) {
    events.push({ type: outcome.beaten ? 'keeper_take' : 'dot_ball', runs: 0 });
  } else {
    events.push({ type: 'runs_scored', runs: outcome.runs });
  }

  const prevDrama = state.drama;
  const nextWicketStreak = outcome.isWicket ? (prevDrama.wicketStreak || 0) + 1 : 0;
  const nextBoundaryStreak = outcome.runs >= 4 ? (prevDrama.boundaryStreak || 0) + 1 : 0;
  const nextFireworksId = (outcome.isWicket || outcome.runs === 6)
    ? (prevDrama.fireworksId || 0) + 1
    : (prevDrama.fireworksId || 0);
  const nextCrowdWaveId = outcome.isWicket || outcome.runs >= 4
    ? (prevDrama.crowdWaveId || 0) + 1
    : (prevDrama.crowdWaveId || 0);
  const nextExcitement = outcome.isWicket
    ? 0.96
    : outcome.runs === 6
      ? 0.88
      : outcome.runs === 4
        ? 0.72
        : 0.35;

  const nextDrama = buildDramaState({
    targetRuns: state.targetRuns,
    runs: nextRuns,
    wickets: nextWickets,
    maxWickets: state.maxWickets,
    ballsRemaining: nextBallsRemaining,
    wicketStreak: nextWicketStreak,
    boundaryStreak: nextBoundaryStreak,
    fireworksId: nextFireworksId,
    crowdWaveId: nextCrowdWaveId,
    crowdExcitement: nextExcitement,
  });

  const lastShot = {
    runs: outcome.runs,
    isWicket: outcome.isWicket,
    dismissalType: outcome.dismissalType,
    isSix: outcome.runs === 6,
    isBoundary4: outcome.runs === 4,
    isDivingCatch: outcome.isDivingCatch,
    shotName: outcome.shotName,
    shotStyle: outcome.shotStyle,
    distanceM: outcome.distanceM,
    exitSpeedKmh: outcome.exitSpeedKmh,
    catcherName: outcome.catcherName,
    releaseQuality: state.delivery.releaseQuality,
    deliveryLabel: state.delivery.deliveryLabel,
    speedKmh: state.delivery.speedKmh,
  };

  let commentary = buildBowlingCommentary({
    bowlerName: state.activeBowler.shortName,
    deliveryLabel: state.delivery.deliveryLabel,
    speedKmh: state.delivery.speedKmh,
    releaseQuality: state.delivery.releaseQuality,
    batterName: dismissedBatter.shortName,
    runs: outcome.runs,
    isWicket: outcome.isWicket,
    dismissalType: outcome.dismissalType,
    catcherName: outcome.catcherName,
    isDivingCatch: outcome.isDivingCatch,
    shotName: outcome.shotName,
  });

  // Check innings completion
  const targetChased = state.targetRuns !== null && nextRuns >= state.targetRuns;
  const allOut = nextWickets >= state.maxWickets;
  const oversDone = nextBallsBowled >= state.maxBalls;

  let status = 'playing';
  let phase = 'ball_result';
  let matchOutcome = null;
  let inningsComplete = false;
  let targetSet = null;
  let inningsOverReason = null;
  let resultSummary = null;

  if (targetChased) {
    status = 'innings_over';
    phase = 'innings_over';
    matchOutcome = 'lost';
    inningsComplete = true;
    targetSet = nextRuns + 1;
    inningsOverReason = 'target_chased';
    const wktsLeft = Math.max(1, state.maxWickets - nextWickets);
    resultSummary = `${state.opponentTeam.name} chased ${state.targetRuns} with ${wktsLeft} ${wktsLeft === 1 ? 'wicket' : 'wickets'} to spare.`;
    commentary = `${state.opponentTeam.name} cross the line to chase down ${state.targetRuns}.`;
  } else if (allOut || oversDone) {
    inningsComplete = true;
    targetSet = nextRuns + 1;
    inningsOverReason = allOut ? 'all_out' : 'overs_complete';

    if (state.targetRuns !== null) {
      status = 'victory';
      phase = 'victory';
      matchOutcome = 'won';
      const margin = state.targetRuns - 1 - nextRuns;
      resultSummary = margin > 0
        ? `${state.playerTeam.name} defended ${state.targetRuns} by ${margin} ${margin === 1 ? 'run' : 'runs'}.`
        : `${state.playerTeam.name} held ${state.opponentTeam.name} to a tie defending ${state.targetRuns}.`;
      commentary = `${state.playerTeam.name} seal a clinical bowling victory with ${nextActiveBowler.shortName} leading the charge.`;
      events.push({ type: 'stage_won' });
    } else {
      status = 'innings_over';
      phase = 'innings_over';
      matchOutcome = null;
      resultSummary = `Innings complete · ${state.opponentTeam.code} ${nextRuns}/${nextWickets} (${nextOversText} ov) · Target ${targetSet}`;
      commentary = `End of the innings: ${state.opponentTeam.name} finish on ${nextRuns}/${nextWickets}, setting ${targetSet} to chase.`;
    }
  }

  return {
    ...state,
    status,
    phase,
    phaseTimerSec: 0,
    matchOutcome,
    inningsComplete,
    targetSet,
    inningsOverReason,
    resultSummary,
    runs: nextRuns,
    wickets: nextWickets,
    ballsBowled: nextBallsBowled,
    ballsRemaining: nextBallsRemaining,
    oversText: nextOversText,
    runsNeeded: state.targetRuns !== null ? Math.max(0, state.targetRuns - nextRuns) : null,
    bowlingCard: nextBowlingCard,
    availableBowlers: nextBowlingCard,
    activeBowler: nextActiveBowler,
    aiScorecard: syncedAiScorecard,
    scorecard: syncedAiScorecard,
    strikerIndex: strikerIdx,
    nonStrikerIndex: nonStrikerIdx,
    nextBatterIndex: nextBatterIdx,
    activeBatter: nextActiveBatter,
    activeBatterHandedness: nextActiveBatter?.handedness === 'LHB' ? 'LHB' : 'RHB',
    nonStriker: nextNonStriker,
    partnership,
    fallOfWickets,
    thisOverBalls: nextThisOver,
    currentOver: nextThisOver,
    overHistory: nextOverHistory,
    lastShot,
    drama: nextDrama,
    commentary,
    pendingOutcome: null,
    events,
  };
}

function prepareNextBowlingAim(state) {
  const overJustEnded = state.ballsBowled > 0 && state.ballsBowled % 6 === 0;
  let nextBowler = state.activeBowler;
  if (overJustEnded && state.bowlingCard.length > 1) {
    const topPool = state.bowlingCard.slice(0, Math.min(5, state.bowlingCard.length));
    const currentIdx = topPool.findIndex((b) => b.playerId === state.activeBowler.playerId);
    nextBowler = topPool[(currentIdx + 1 + topPool.length) % topPool.length];
  }

  const validDeliveries = getDeliveriesForBowlerStyle(nextBowler.style);
  const keepDelivery = validDeliveries.find((d) => d.id === state.bowlingControl.deliveryTypeId);
  const nextDelivery = keepDelivery
    || validDeliveries.find((d) => d.id === defaultDeliveryIdForStyle(nextBowler.style))
    || validDeliveries[0];

  const bowler = createInitialBowler(nextBowler.style);

  return {
    ...state,
    phase: 'bowling_aim',
    phaseTimerSec: 0,
    ballInPlayElapsedSec: 0,
    activeBowler: nextBowler,
    activeBowlerId: nextBowler.playerId,
    canSwitchBowler: overJustEnded,
    thisOverBalls: overJustEnded ? [] : state.thisOverBalls,
    currentOver: overJustEnded ? [] : state.thisOverBalls,
    bowler,
    ball: createHandBall(bowler),
    bat: createFreshBat(bowler),
    keeper: createInitialKeeper(nextBowler.style),
    stumpDebris: createIntactStumpDebris(),
    fielders: createFielders(),
    fielding: createInitialFielding(),
    delivery: null,
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    events: [],
    bowlingControl: {
      ...state.bowlingControl,
      deliveryTypeId: nextDelivery.id,
      aimZ: keepDelivery ? state.bowlingControl.aimZ : round3(clamp(nextDelivery.defaultZ, AIM_MIN_Z, AIM_MAX_Z)),
      sweetSpotHalfWidth: computeSweetSpotHalfWidth(nextBowler),
      meterActive: false,
      meterPos: 0,
      meterDir: 1,
      releaseQuality: null,
    },
  };
}

export function stepBowlingSimulation(state, dtSec, rng) {
  if (!state || !state.isUserBowling || state.status !== 'playing') {
    return { state, events: [] };
  }
  const dt = clamp(Number(dtSec) || 0, 0, 0.1);
  if (dt <= 0) {
    return { state, events: [] };
  }

  const events = [];

  // Phase 1: bowling_aim (idle waiting for user to aim/start meter)
  if (state.phase === 'bowling_aim') {
    const nextState = {
      ...state,
      phaseTimerSec: round3(state.phaseTimerSec + dt),
      events,
    };
    return { state: nextState, events };
  }

  // Phase 2: bowling_meter (oscillating timing bar 0 <-> 1)
  if (state.phase === 'bowling_meter') {
    const speed = METER_SPEED_BY_DIFFICULTY[state.difficulty] || METER_SPEED_BY_DIFFICULTY.medium;
    let pos = state.bowlingControl.meterPos + state.bowlingControl.meterDir * speed * dt;
    let dir = state.bowlingControl.meterDir;
    if (pos >= 1) {
      pos = 2 - pos;
      dir = -1;
    } else if (pos <= 0) {
      pos = -pos;
      dir = 1;
    }
    pos = round3(clamp(pos, 0, 1));

    const nextState = {
      ...state,
      phaseTimerSec: round3(state.phaseTimerSec + dt),
      events,
      bowlingControl: {
        ...state.bowlingControl,
        meterActive: true,
        meterPos: pos,
        meterDir: dir,
      },
    };
    return { state: nextState, events };
  }

  // Phase 3: runup (bowler runs in from -16.2m to release crease -8.95m)
  if (state.phase === 'runup') {
    const nextTimer = round3(state.phaseTimerSec + dt);
    const runupProgress = clamp(nextTimer / RUNUP_DURATION_SEC, 0, 1);
    const nextZ = round3(BOWLER_RUNUP_START_Z + (BOWLER_RELEASE_Z - BOWLER_RUNUP_START_Z) * runupProgress);
    const motionPhase = runupProgress >= 0.9
      ? 'delivery'
      : runupProgress >= 0.76
        ? 'bound'
        : runupProgress < 0.14
          ? 'walk_in'
          : 'runup';

    const nextBowler = {
      ...state.bowler,
      z: nextZ,
      runupProgress: round3(runupProgress),
      stridePhase: round3(state.bowler.stridePhase + dt * 11),
      armAngleRad: round3(runupProgress * Math.PI * 2),
      motionPhase,
    };

    if (runupProgress >= 1) {
      const del = state.delivery;
      events.push({
        type: 'bowler_release',
        speedKmh: del.speedKmh,
        deliveryLabel: del.deliveryLabel,
        releaseQuality: del.releaseQuality,
      });
      const releasedBall = {
        x: del.releasePos.x,
        y: del.releasePos.y,
        z: del.releasePos.z,
        vx: del.preBounceVel.x,
        vy: del.preBounceVel.y,
        vz: del.preBounceVel.z,
        visible: true,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        shotDistanceM: 0,
      };
      const nextState = {
        ...state,
        phase: 'flight',
        phaseTimerSec: 0,
        bowler: { ...nextBowler, motionPhase: 'followthrough' },
        ball: releasedBall,
        hawkEyeDelivery: [{ x: del.releasePos.x, y: del.releasePos.y, z: del.releasePos.z }],
        events,
      };
      return { state: nextState, events };
    }

    const nextState = {
      ...state,
      phaseTimerSec: nextTimer,
      bowler: nextBowler,
      ball: createHandBall(nextBowler),
      events,
    };
    return { state: nextState, events };
  }

  // Phase 4: flight (ball travels down the pitch, bounces, and reaches AI batter)
  if (state.phase === 'flight') {
    const del = state.delivery;
    const nextElapsed = round3(del.flightElapsedSec + dt);
    const prevBounced = del.hasBounced;
    const hasBounced = prevBounced || nextElapsed >= del.bounceTimeSec;

    if (hasBounced && !prevBounced) {
      events.push({ type: 'pitch_bounce', x: del.pitchSpot.x, z: del.pitchSpot.z });
    }

    let bx;
    let by;
    let bz;
    let bvx;
    let bvy;
    let bvz;

    if (!hasBounced) {
      const t = nextElapsed;
      bx = del.releasePos.x + del.preBounceVel.x * t + 0.5 * del.axSwing * t * t;
      by = Math.max(BALL_RADIUS_M, del.releasePos.y + del.preBounceVel.y * t - 0.5 * GRAVITY_MPS2 * t * t);
      bz = del.releasePos.z + del.preBounceVel.z * t;
      bvx = del.preBounceVel.x + del.axSwing * t;
      bvy = del.preBounceVel.y - GRAVITY_MPS2 * t;
      bvz = del.preBounceVel.z;
    } else {
      const tPost = Math.max(0, nextElapsed - del.bounceTimeSec);
      bx = del.pitchSpot.x + del.postBounceVel.x * tPost;
      by = Math.max(BALL_RADIUS_M, BALL_RADIUS_M + del.postBounceVel.y * tPost - 0.5 * GRAVITY_MPS2 * tPost * tPost);
      bz = del.pitchSpot.z + del.postBounceVel.z * tPost;
      bvx = del.postBounceVel.x;
      bvy = del.postBounceVel.y - GRAVITY_MPS2 * tPost;
      bvz = del.postBounceVel.z;
    }

    const flightProgress = round3(clamp(nextElapsed / Math.max(0.1, del.optimalContactTimeSec), 0, 1));
    const nextBall = {
      ...state.ball,
      x: round3(bx),
      y: round3(by),
      z: round3(bz),
      vx: round3(bvx),
      vy: round3(bvy),
      vz: round3(bvz),
      visible: true,
    };

    const nextDelivery = {
      ...del,
      flightElapsedSec: nextElapsed,
      flightProgress,
      hasBounced,
    };

    const nextBowler = {
      ...state.bowler,
      z: round3(Math.min(-7.5, state.bowler.z + dt * 2.1)),
      motionPhase: 'followthrough',
    };

    const nextKeeper = {
      ...state.keeper,
      action: hasBounced ? 'rise' : 'crouch',
      gloveY: round2(clamp(by, 0.55, 1.35)),
    };

    // Contact reached at BAT_CONTACT_Z
    if (bz >= BAT_CONTACT_Z || nextElapsed >= del.optimalContactTimeSec) {
      const rngCtx = { seed: state.rngState >>> 0 };
      const outcome = resolveAiBatterContact(
        { ...state, delivery: nextDelivery },
        nextBall,
        rngCtx,
        rng,
      );

      if (!outcome.isWicket && !outcome.beaten && outcome.runs >= 1) {
        events.push({
          type: 'bat_sweet',
          shotName: outcome.shotName,
          exitSpeedKmh: outcome.exitSpeedKmh,
          timingGrade: outcome.runs >= 4 ? 'perfect' : 'good',
        });
      } else if (outcome.isWicket && outcome.dismissalType === 'caught') {
        events.push({ type: 'bat_edge', shotName: outcome.shotName, timingGrade: 'miss' });
      } else {
        events.push({ type: 'bat_miss', missReason: 'beaten' });
      }

      const nextStumpDebris = outcome.dismissalType === 'bowled'
        ? createShatteredStumps(nextBall)
        : state.stumpDebris;

      const nextBat = {
        ...state.bat,
        isSwinging: true,
        hasSwungThisBall: true,
        swingPhase: 'swing',
        swingProgress: 0.36,
        swingDirectionDeg: outcome.directionDeg,
        swingLoft: outcome.loft,
        shotStyle: outcome.shotStyle,
        contactPoint: { x: nextBall.x, y: nextBall.y, z: BAT_CONTACT_Z },
        contactQuality: outcome.isWicket || outcome.beaten ? 'miss' : outcome.runs >= 4 ? 'sweet' : 'good',
      };

      const nextFielding = outcome.catcherFielderId
        ? {
            phase: outcome.dismissalType === 'caught' ? 'catching' : 'chasing',
            activeFielderId: outcome.catcherFielderId,
            isDivingCatch: outcome.isDivingCatch,
            catchPoint: outcome.catchPoint || null,
            interceptTimeSec: outcome.durationSec,
            timerSec: 0,
          }
        : createInitialFielding();

      const nextFielders = state.fielders.map((f) => {
        if (f.id !== outcome.catcherFielderId) return f;
        return {
          ...f,
          isChasing: true,
          action: outcome.isDivingCatch ? 'dive_catch' : 'sprint',
          actionProgress: 0,
        };
      });

      const launchedBall = {
        ...nextBall,
        z: BAT_CONTACT_Z,
        vx: outcome.ballVel.x,
        vy: outcome.ballVel.y,
        vz: outcome.ballVel.z,
      };

      const nextState = {
        ...state,
        phase: 'ball_in_play',
        phaseTimerSec: 0,
        ballInPlayElapsedSec: 0,
        rngState: rngCtx.seed,
        delivery: nextDelivery,
        bowler: nextBowler,
        ball: launchedBall,
        bat: nextBat,
        keeper: nextKeeper,
        stumpDebris: nextStumpDebris,
        fielders: nextFielders,
        fielding: nextFielding,
        hawkEyeShot: [{ x: launchedBall.x, y: launchedBall.y, z: launchedBall.z }],
        pendingOutcome: outcome,
        events,
      };
      return { state: nextState, events };
    }

    const nextState = {
      ...state,
      phaseTimerSec: round3(state.phaseTimerSec + dt),
      delivery: nextDelivery,
      bowler: nextBowler,
      ball: nextBall,
      keeper: nextKeeper,
      bat: {
        ...state.bat,
        backliftFactor: round3(clamp(flightProgress * 1.15, 0, 1)),
        triggerProgress: flightProgress,
      },
      hawkEyeDelivery: [...state.hawkEyeDelivery, { x: nextBall.x, y: nextBall.y, z: nextBall.z }],
      events,
    };
    return { state: nextState, events };
  }

  // Phase 5: ball_in_play (shot travels / stumps shatter / fielder catches or collects)
  if (state.phase === 'ball_in_play') {
    const outcome = state.pendingOutcome;
    const nextElapsed = round3(state.ballInPlayElapsedSec + dt);
    const progress = clamp(nextElapsed / Math.max(0.25, outcome.durationSec), 0, 1);

    let bx = state.ball.x + state.ball.vx * dt;
    let by = state.ball.y + state.ball.vy * dt - 0.5 * GRAVITY_MPS2 * dt * dt;
    let bz = state.ball.z + state.ball.vz * dt;
    let bvy = state.ball.vy - GRAVITY_MPS2 * dt;
    let bouncedInPlay = state.ball.hasBouncedInPlay;
    let bounceCount = state.ball.bounceCountInPlay;

    if (by <= BALL_RADIUS_M) {
      by = BALL_RADIUS_M;
      bvy = Math.abs(bvy) > 1.2 ? Math.abs(bvy) * 0.45 : 0;
      bouncedInPlay = true;
      bounceCount += 1;
    }

    const nextBall = {
      ...state.ball,
      x: round3(bx),
      y: round3(by),
      z: round3(bz),
      vy: round3(bvy),
      hasBouncedInPlay: bouncedInPlay,
      bounceCountInPlay: bounceCount,
      shotDistanceM: Math.round(Math.hypot(bx, bz - BAT_CONTACT_Z)),
    };

    const nextBat = {
      ...state.bat,
      swingProgress: round3(clamp(state.bat.swingProgress + dt / state.bat.swingDurationSec, 0, 1)),
      isSwinging: state.bat.swingProgress < 0.98,
    };

    const nextFielders = state.fielders.map((f) => {
      if (f.id !== state.fielding.activeFielderId) return f;
      const moveAlpha = clamp(dt * 4.5, 0, 1);
      const nx = round3(f.x + (bx - f.x) * moveAlpha * 0.35);
      const nz = round3(f.z + (bz - f.z) * moveAlpha * 0.35);
      return {
        ...f,
        x: nx,
        z: nz,
        actionProgress: round3(progress),
        stridePhase: round3(f.stridePhase + dt * 10),
        facingRad: round3(Math.atan2(bx - f.x, bz - f.z)),
      };
    });

    const nextStumpDebris = stepStumpDebris(state.stumpDebris, dt);
    const nextHawkEyeShot = [...state.hawkEyeShot, { x: nextBall.x, y: nextBall.y, z: nextBall.z }];

    const updatedMid = {
      ...state,
      phaseTimerSec: round3(state.phaseTimerSec + dt),
      ballInPlayElapsedSec: nextElapsed,
      ball: nextBall,
      bat: nextBat,
      fielders: nextFielders,
      fielding: {
        ...state.fielding,
        timerSec: nextElapsed,
      },
      stumpDebris: nextStumpDebris,
      hawkEyeShot: nextHawkEyeShot,
      events,
    };

    if (nextElapsed >= outcome.durationSec) {
      if (!outcome.isWicket && outcome.runs >= 1 && outcome.runs <= 3) {
        events.push({ type: 'fielder_pickup', x: nextBall.x, z: nextBall.z });
      }
      const finalized = finalizeBallOutcome(updatedMid, outcome, events);
      return { state: finalized, events };
    }

    return { state: updatedMid, events };
  }

  // Phase 6: ball_result (brief celebration/summary beat before next bowling_aim)
  if (state.phase === 'ball_result') {
    const nextTimer = round3(state.phaseTimerSec + dt);
    const holdDur = state.lastShot?.isWicket || state.lastShot?.isSix ? 1.55 : BALL_RESULT_DURATION_SEC;
    if (nextTimer >= holdDur) {
      const readyState = prepareNextBowlingAim(state);
      return { state: readyState, events: [] };
    }
    const nextState = {
      ...state,
      phaseTimerSec: nextTimer,
      stumpDebris: stepStumpDebris(state.stumpDebris, dt),
      events,
    };
    return { state: nextState, events };
  }

  return { state, events };
}

export function skipBowlingBallResult(state, rng, options = {}) {
  if (!state || !state.isUserBowling || state.status !== 'playing') {
    return { state, events: [] };
  }
  const forceReplaySkip = Boolean(options && options.forceReplaySkip);
  if (forceReplaySkip && state.phase === 'ball_in_play' && state.pendingOutcome) {
    const events = [];
    const finalized = finalizeBallOutcome(
      { ...state, wicketReplay: null, shotReplay: null },
      state.pendingOutcome,
      events,
    );
    if (finalized.status !== 'playing' || finalized.phase !== 'ball_result') {
      return { state: { ...finalized, wicketReplay: null, shotReplay: null }, events };
    }
    const nextAim = prepareNextBowlingAim({ ...finalized, wicketReplay: null, shotReplay: null });
    return { state: nextAim, events };
  }
  if (state.phase !== 'ball_result') {
    if (forceReplaySkip && (state.wicketReplay || state.shotReplay || state.replay)) {
      return {
        state: { ...state, wicketReplay: null, shotReplay: null, replay: null },
        events: [],
      };
    }
    return { state, events: [] };
  }
  const nextState = prepareNextBowlingAim({ ...state, wicketReplay: null, shotReplay: null });
  if (typeof rng === 'function') {
    const draw = clamp(Number(rng()), 0, 0.999999);
    nextState.rngState = ((nextState.rngState ^ Math.floor(draw * 0x7fffffff)) >>> 0);
  }
  return { state: nextState, events: [] };
}
