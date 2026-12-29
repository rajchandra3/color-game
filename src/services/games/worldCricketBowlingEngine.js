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
import {
  createInactiveBroadcastLed,
  evaluateBroadcastLedState,
} from './worldCricketBroadcast.js';
import {
  evaluateRiskReward,
  createPressYourLuckPot,
  stepPressYourLuck,
  bankPressYourLuck,
  bustPressYourLuck,
  createComboMeter,
  registerComboHit,
  tickComboMeter,
  evaluatePerfectTiming,
  MECHANICS_PERK_POOL,
  rollPickOneOfThree,
  computeSynergyMultiplier,
  evaluateToolUnlocks,
  HARD_COUNTER_TYPES,
  evaluateHardCounter,
  createDualUseEnergy,
  earnEnergy,
  spendEnergy,
  createTelegraphedThreat,
  stepTelegraphedThreat,
  createPowerSpike,
  triggerPowerSpike,
  tickPowerSpike,
  computeComebackAssist,
  createClosingSpace,
  tickClosingSpace,
  computeSoCloseProgress,
  rollSurpriseReward,
  createGhostRecorder,
  recordGhostSample,
  loadBestGhost,
  saveGhostIfBest,
  sampleGhostDelta,
  evaluateHiddenShortcut,
  evaluateSessionPacing,
  resolveSystemCollision,
} from '../gameFeelMechanics.js';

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
const BATTER_CREASE_Z = 8.84;
const INNER_CIRCLE_RADIUS_M = 27.43;
const RUNUP_DURATION_SEC = 0.95;
export const BALL_RESULT_DURATION_SEC = 3.4;
export const BALL_RESULT_FOUR_DURATION_SEC = 5.4;
export const BALL_RESULT_SIX_DURATION_SEC = 6.2;
export const BALL_RESULT_CELEBRATION_DURATION_SEC = 5.8;
export const OVER_BREAK_DURATION_SEC = 4.2;
export const BATTER_WALK_IN_DURATION_SEC = 3.6;
export const WICKET_LIVE_CELEBRATION_DURATION_SEC = 5.4;
export const WICKET_REPLAY_WIPE_DURATION_SEC = 1.05;
export const WICKET_DELIVERY_REPLAY_DURATION_SEC = 5.6;
export const WICKET_LIVE_WIPE_DURATION_SEC = 1.05;
export const WICKET_BALL_RESULT_DURATION_SEC = 13.1;
export const WICKET_REPLAY_IMPACT_SLOWMO_FACTOR = 0.45;
export const PRE_BOWL_FIELD_READY_MAX_WAIT_SEC = 6.0;
export const PRE_BOWL_FIELDER_HOME_TOLERANCE_M = 0.3;
export const MAX_FIELDER_PURSUIT_MPS = 7.5;
export const MAX_AIRBORNE_CATCH_HEIGHT_M = 2.35;
const FIELDER_JOG_BACK_MPS = 5.2;
const BOWLER_BACKUP_STUMPS_Z = -10.65;
const BOWLER_FIELD_SPRINT_MPS = 6.8;
const BOWLER_JOG_MARK_MPS = 4.6;
const RETURN_TO_KEEPER_DURATION_SEC = 0.68;
const WICKET_REPLAY_SAMPLE_INTERVAL_SEC = 0.025;
const WICKET_REPLAY_MAX_FRAMES = 320;
const WICKET_REPLAY_WINDOW_SEC = 8.5;
export const WCL_BOWLER_CELEBRATIONS = Object.freeze([
  'fist_pump',
  'airplane',
  'roar',
  'shush',
  'salute',
  'finger_point',
  'chainsaw',
  'knee_slide',
  'sky_arms',
  'thigh_slap',
  'heart_hands',
  'bow_crowd',
  'star_jump',
  'huddle_sky',
]);
const BOWLER_CELEBRATION_STYLES = WCL_BOWLER_CELEBRATIONS;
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

function computeFielderBatterFacingRad(f, batterX = 0) {
  const bx = Number.isFinite(Number(batterX)) ? Number(batterX) : 0;
  return round3(Math.atan2(bx - (Number(f?.x) || 0), BAT_CONTACT_Z - (Number(f?.z) || 0)));
}

export function evaluateBowlingFieldReadiness(fielders, batterX = 0, bowler = null) {
  let displacedCount = 0;
  let misalignedCount = 0;
  let maxDisplacedDistM = 0;
  if (Array.isArray(fielders)) {
    for (const f of fielders) {
      const dist = Math.hypot((Number(f.homeX) || 0) - (Number(f.x) || 0), (Number(f.homeZ) || 0) - (Number(f.z) || 0));
      if (dist > maxDisplacedDistM) maxDisplacedDistM = dist;
      if (dist > PRE_BOWL_FIELDER_HOME_TOLERANCE_M) {
        displacedCount += 1;
      }
      const targetFacing = computeFielderBatterFacingRad(f, batterX);
      const curFacing = Number.isFinite(Number(f.facingRad)) ? Number(f.facingRad) : targetFacing;
      if (Math.abs(normalizeAngleRad(targetFacing - curFacing)) > 0.14) {
        misalignedCount += 1;
      }
    }
  }
  let bowlerReady = true;
  if (bowler && typeof bowler === 'object') {
    const markX = Number.isFinite(Number(bowler.homeMarkX)) ? Number(bowler.homeMarkX) : (Number(bowler.x) || 0.34);
    const markZ = Number.isFinite(Number(bowler.homeMarkZ)) ? Number(bowler.homeMarkZ) : BOWLER_RUNUP_START_Z;
    const bDist = Math.hypot(markX - (Number(bowler.x) || 0), markZ - (Number(bowler.z) || BOWLER_RUNUP_START_Z));
    if (bDist > maxDisplacedDistM) maxDisplacedDistM = bDist;
    if (bDist > PRE_BOWL_FIELDER_HOME_TOLERANCE_M) {
      bowlerReady = false;
      displacedCount += 1;
    }
    const curBowlerFacing = Number.isFinite(Number(bowler.facingRad)) ? Number(bowler.facingRad) : 0;
    if (Math.abs(normalizeAngleRad(0 - curBowlerFacing)) > 0.2) {
      bowlerReady = false;
      misalignedCount += 1;
    }
  }
  const ready = displacedCount === 0 && misalignedCount === 0 && bowlerReady;
  return {
    ready,
    bowlerReady,
    waitingForFielders: !ready,
    displacedCount,
    misalignedCount,
    maxDisplacedDistM: round2(maxDisplacedDistM),
  };
}

function createFielders(handedness = 'RHB', batterX = 0) {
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
      facingRad: computeFielderBatterFacingRad({ x: fx, z: f.z }, batterX),
      isChasing: false,
      celebrationStyle: null,
      huddleTarget: null,
      action: 'ready',
      actionProgress: 0,
    };
  });
}

function buildBowlingFieldersForNextBall(prevFielders, handedness = 'RHB', snapToHome = false, batterX = 0) {
  if (snapToHome || !Array.isArray(prevFielders) || prevFielders.length !== FIELD_SPOTS.length) {
    return createFielders(handedness, batterX);
  }
  const isLhb = handedness === 'LHB';
  return FIELD_SPOTS.map((spot, idx) => {
    const mirrorSlip = isLhb && /slip/i.test(spot.role);
    const hx = mirrorSlip ? -spot.x : spot.x;
    const hz = spot.z;
    const prev = prevFielders[idx];
    return {
      ...prev,
      id: spot.id,
      role: spot.role,
      homeX: hx,
      homeZ: hz,
      isChasing: false,
      celebrationStyle: null,
      huddleTarget: null,
    };
  });
}

function stepBowlingFieldersJogBack(fielders, dt, batterX = 0) {
  if (!Array.isArray(fielders)) return fielders;
  return fielders.map((f) => {
    const dx = f.homeX - f.x;
    const dz = f.homeZ - f.z;
    const dist = Math.hypot(dx, dz);
    const isSlip = /slip|gully/i.test(String(f.role || ''));
    if (dist > PRE_BOWL_FIELDER_HOME_TOLERANCE_M) {
      const speed = Math.min(MAX_FIELDER_PURSUIT_MPS, dist > 16 ? clamp(dist / 2.8, FIELDER_JOG_BACK_MPS, 7.2) : FIELDER_JOG_BACK_MPS);
      const step = Math.min(dist, speed * dt);
      const nx = round3(f.x + (dx / dist) * step);
      const nz = round3(f.z + (dz / dist) * step);
      const rem = Math.hypot(f.homeX - nx, f.homeZ - nz);
      const lookBatter = computeFielderBatterFacingRad({ x: nx, z: nz }, batterX);
      // Slips making small cordon adjustments (<= 2.4m) keep facing the batsman!
      const moveFacing = isSlip && dist <= 2.4
        ? rotateAngleToward(f.facingRad ?? lookBatter, lookBatter, 14 * dt)
        : rotateAngleToward(f.facingRad ?? Math.atan2(dx, dz), Math.atan2(dx, dz), 11.5 * dt);
      if (rem <= 0.14) {
        const finalLook = computeFielderBatterFacingRad({ x: f.homeX, z: f.homeZ }, batterX);
        return {
          ...f,
          x: f.homeX,
          z: f.homeZ,
          vx: 0,
          vz: 0,
          speedMps: 0,
          isChasing: false,
          celebrationStyle: null,
          huddleTarget: null,
          facingRad: rotateAngleToward(moveFacing, finalLook, 15 * dt),
          action: 'ready',
          actionProgress: 0,
        };
      }
      const vx = isSlip && dist <= 2.4 ? 0 : round3((dx / dist) * speed);
      const vz = isSlip && dist <= 2.4 ? 0 : round3((dz / dist) * speed);
      const nextStride = round3((f.stridePhase || 0) + speed * dt * 1.55);
      return {
        ...f,
        x: nx,
        z: nz,
        vx,
        vz,
        speedMps: isSlip && dist <= 2.4 ? 0 : round2(speed),
        stridePhase: nextStride,
        facingRad: round3(moveFacing),
        isChasing: false,
        celebrationStyle: null,
        huddleTarget: null,
        action: isSlip && dist <= 2.4 ? 'ready' : 'jog',
        actionProgress: isSlip && dist <= 2.4 ? 0 : round2((nextStride % (Math.PI * 2)) / (Math.PI * 2)),
      };
    }
    const snappedX = dist > 0 && dist <= 0.14 ? f.homeX : f.x;
    const snappedZ = dist > 0 && dist <= 0.14 ? f.homeZ : f.z;
    const targetFacing = computeFielderBatterFacingRad({ x: snappedX, z: snappedZ }, batterX);
    const rotated = rotateAngleToward(f.facingRad ?? targetFacing, targetFacing, 15 * dt);
    const lockedFacing = Math.abs(normalizeAngleRad(targetFacing - rotated)) <= 0.05 ? targetFacing : round3(rotated);
    return {
      ...f,
      x: snappedX,
      z: snappedZ,
      vx: 0,
      vz: 0,
      speedMps: 0,
      isChasing: false,
      celebrationStyle: null,
      huddleTarget: null,
      facingRad: lockedFacing,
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

function normalizeAngleRad(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function rotateAngleToward(currentRad, targetRad, maxStepRad) {
  const diff = normalizeAngleRad(targetRad - currentRad);
  if (Math.abs(diff) <= maxStepRad) return normalizeAngleRad(targetRad);
  return normalizeAngleRad(currentRad + Math.sign(diff) * maxStepRad);
}

function createInitialBowler(style) {
  const x = isSpinStyle(style) ? 0.28 : 0.34;
  return {
    x,
    y: 0,
    z: BOWLER_RUNUP_START_Z,
    vx: 0,
    vz: 0,
    facingRad: 0,
    runupProgress: 0,
    stridePhase: 0,
    celebrationRunPhase: 0,
    bankAngleRad: 0,
    armAngleRad: 0,
    motionPhase: 'ready',
    speed: 0,
    speedMps: 0,
    style: style === 'express' ? 'express_pace' : (style || 'swing'),
    homeMarkX: x,
    homeMarkZ: BOWLER_RUNUP_START_Z,
    fieldingAction: null,
    fieldingProgress: 0,
    diveDir: 0,
    hasBall: false,
    ballHeight: 0,
    followThroughElapsedSec: 0,
    celebrationActive: false,
    celebrationStyle: null,
    celebrationElapsedSec: 0,
    celebrationProgress: 0,
    celebrationTimerSec: 0,
  };
}

function stepBowlingBowlerFollowthrough(bowler, style, dt) {
  if (!bowler) return bowler;
  const spin = isSpinStyle(style || bowler.style);
  const maxFollowZ = spin ? -6.1 : -4.85;
  const homeX = Number.isFinite(Number(bowler.homeMarkX)) ? Number(bowler.homeMarkX) : (spin ? 0.28 : 0.34);
  const dangerExitX = (homeX < 0 ? -1 : 1) * (spin ? 0.88 : 1.08);
  const prevSpeed = Number.isFinite(Number(bowler.speedMps)) ? Number(bowler.speedMps) : (spin ? 3.4 : 5.6);
  const nextSpeed = Math.max(0, prevSpeed - (spin ? 5.0 : 3.8) * dt);
  const nextZ = round3(Math.min(maxFollowZ, (Number(bowler.z) || BOWLER_RELEASE_Z) + nextSpeed * dt));
  const actualSpeed = nextZ < maxFollowZ - 0.01 ? nextSpeed : 0;
  const alphaX = clamp((actualSpeed > 0.25 ? 2.6 : 1.4) * dt, 0, 1);
  const nextX = round3((Number(bowler.x) || homeX) + (dangerExitX - (Number(bowler.x) || homeX)) * alphaX);
  const lookBatter = round3(Math.atan2(0 - nextX, BAT_CONTACT_Z - nextZ));
  const nextFacing = rotateAngleToward(Number(bowler.facingRad) || 0, lookBatter, 8.5 * dt);
  const readyBlend = round2(clamp(1 - actualSpeed / 1.35, 0, 1));
  return {
    ...bowler,
    x: nextX,
    y: 0,
    z: nextZ,
    vx: round3((nextX - (Number(bowler.x) || nextX)) / Math.max(0.001, dt)),
    vz: round3(actualSpeed),
    facingRad: round3(nextFacing),
    speed: round2(actualSpeed),
    speedMps: round2(actualSpeed),
    stridePhase: round3((Number(bowler.stridePhase) || 0) + actualSpeed * dt * 2.2),
    motionPhase: 'followthrough',
    fieldingAction: readyBlend >= 0.2 ? 'ready_field' : null,
    fieldingProgress: readyBlend,
    diveDir: 0,
    hasBall: false,
    followThroughElapsedSec: round3((Number(bowler.followThroughElapsedSec) || 0) + dt),
  };
}

function stepBowlingBowlerBackupStumps(bowler, lookX, lookZ, dt) {
  if (!bowler) return bowler;
  const targetX = round2(clamp(-(Number(lookX) || 0) * 0.04, -0.62, 0.62));
  const targetZ = BOWLER_BACKUP_STUMPS_Z;
  const bx = Number(bowler.x) || 0.34;
  const bz = Number(bowler.z) || -6.2;
  const dx = targetX - bx;
  const dz = targetZ - bz;
  const dist = Math.hypot(dx, dz);
  const lookAngle = round3(Math.atan2((Number(lookX) || 0) - bx, (Number(lookZ) || 0) - bz));
  if (dist > 0.32) {
    const speed = Math.min(BOWLER_JOG_MARK_MPS + 0.6, Math.max(2.4, dist * 1.6));
    const step = Math.min(dist, speed * dt);
    const nx = round3(bx + (dx / dist) * step);
    const nz = round3(bz + (dz / dist) * step);
    const moveAngle = Math.atan2(dx, dz);
    const facingRad = rotateAngleToward(Number(bowler.facingRad) || moveAngle, moveAngle, 12 * dt);
    const nextStride = round3((Number(bowler.stridePhase) || 0) + speed * dt * 1.85);
    return {
      ...bowler,
      x: nx,
      y: 0,
      z: nz,
      vx: round3((dx / dist) * speed),
      vz: round3((dz / dist) * speed),
      facingRad: round3(facingRad),
      speed: round2(speed),
      speedMps: round2(speed),
      stridePhase: nextStride,
      motionPhase: 'backup_stumps',
      fieldingAction: 'backup_stumps',
      fieldingProgress: round2(clamp(1 - dist / 6.0, 0, 0.95)),
      diveDir: 0,
      hasBall: false,
      bankAngleRad: 0,
    };
  }
  return {
    ...bowler,
    x: targetX,
    y: 0,
    z: targetZ,
    vx: 0,
    vz: 0,
    facingRad: round3(rotateAngleToward(Number(bowler.facingRad) || lookAngle, lookAngle, 14 * dt)),
    speed: 0,
    speedMps: 0,
    motionPhase: 'backup_stumps',
    fieldingAction: 'backup_stumps',
    fieldingProgress: 1,
    diveDir: 0,
    hasBall: false,
    bankAngleRad: 0,
  };
}

function stepBowlingBowlerJogToMark(bowler, dt, targetMarkX = null) {
  if (!bowler) return bowler;
  const markX = Number.isFinite(Number(targetMarkX))
    ? Number(targetMarkX)
    : Number.isFinite(Number(bowler.homeMarkX))
      ? Number(bowler.homeMarkX)
      : 0.34;
  const markZ = Number.isFinite(Number(bowler.homeMarkZ))
    ? Number(bowler.homeMarkZ)
    : BOWLER_RUNUP_START_Z;
  const bx = Number(bowler.x) || markX;
  const bz = Number(bowler.z) || markZ;
  const dx = markX - bx;
  const dz = markZ - bz;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.25) {
    const speed = dist > 9.0 ? 5.8 : BOWLER_JOG_MARK_MPS;
    const step = Math.min(dist, speed * dt);
    const nx = round3(bx + (dx / dist) * step);
    const nz = round3(bz + (dz / dist) * step);
    const moveAngle = Math.atan2(dx, dz);
    const facingRad = rotateAngleToward(Number(bowler.facingRad) || moveAngle, moveAngle, 11 * dt);
    const nextStride = round3((Number(bowler.stridePhase) || 0) + speed * dt * 1.65);
    return {
      ...bowler,
      x: nx,
      y: 0,
      z: nz,
      vx: round3((dx / dist) * speed),
      vz: round3((dz / dist) * speed),
      facingRad: round3(facingRad),
      speed: round2(speed),
      speedMps: round2(speed),
      stridePhase: nextStride,
      motionPhase: 'jog_to_mark',
      fieldingAction: 'jog_back',
      fieldingProgress: round2((nextStride % (Math.PI * 2)) / (Math.PI * 2)),
      diveDir: 0,
      hasBall: false,
      bankAngleRad: 0,
      homeMarkX: markX,
      homeMarkZ: markZ,
    };
  }
  const facingRad = rotateAngleToward(Number(bowler.facingRad) || 0, 0, 14 * dt);
  const lockedFacing = Math.abs(normalizeAngleRad(0 - facingRad)) <= 0.08 ? 0 : round3(facingRad);
  return {
    ...bowler,
    x: round3(markX),
    y: 0,
    z: round3(markZ),
    vx: 0,
    vz: 0,
    facingRad: lockedFacing,
    speed: 0,
    speedMps: 0,
    motionPhase: 'ready',
    fieldingAction: null,
    fieldingProgress: 0,
    diveDir: 0,
    hasBall: false,
    bankAngleRad: 0,
    homeMarkX: markX,
    homeMarkZ: markZ,
  };
}

function selectBowlingCelebrationStyle(state, outcome) {
  const ballIdx = Math.max(0, Number(state?.ballsBowled) || 0);
  const streak = Math.max(0, Number(state?.drama?.wicketStreak) || 0);
  if (streak >= 2) {
    const streakPool = ['chainsaw', 'knee_slide', 'star_jump', 'airplane', 'huddle_sky'];
    return streakPool[(ballIdx + streak) % streakPool.length];
  }
  if (streak >= 1 && ballIdx < 4) return 'airplane';
  if (ballIdx >= 4) {
    return BOWLER_CELEBRATION_STYLES[(ballIdx + (outcome?.isDivingCatch ? 5 : 0)) % BOWLER_CELEBRATION_STYLES.length];
  }
  if (outcome?.dismissalType === 'bowled') {
    return isSpinStyle(state?.activeBowler?.style) ? 'finger_point' : 'roar';
  }
  if (outcome?.dismissalType === 'lbw') return 'finger_point';
  if (outcome?.isDivingCatch) return 'salute';
  return BOWLER_CELEBRATION_STYLES[ballIdx % BOWLER_CELEBRATION_STYLES.length];
}

function startBowlerCelebrationRun(bowler, celebrationStyle, context = {}) {
  const base = bowler || { x: 0.34, y: 0, z: BOWLER_RELEASE_Z };
  const style = BOWLER_CELEBRATION_STYLES.includes(celebrationStyle) ? celebrationStyle : 'fist_pump';
  const catcherX = context.catcherX !== null && context.catcherX !== undefined ? Number(context.catcherX) : NaN;
  const catcherZ = context.catcherZ !== null && context.catcherZ !== undefined ? Number(context.catcherZ) : NaN;
  const arcSign = Number.isFinite(catcherX) && Math.abs(catcherX) > 2.0
    ? (catcherX >= 0 ? 1 : -1)
    : (context.handedness === 'LHB' ? -1 : 1);
  const peakSpeed = style === 'airplane' || style === 'knee_slide'
    ? 6.3
    : style === 'chainsaw' || style === 'star_jump' || style === 'fist_pump'
      ? 5.9
      : style === 'roar' || style === 'sky_arms'
        ? 5.8
        : style === 'finger_point' || style === 'thigh_slap'
          ? 5.5
          : 5.1;
  const initSpeed = round2(clamp(Math.max(2.8, Number(base.speedMps ?? base.speed) || 3.0), 2.6, peakSpeed));
  const initFacing = round3(0.24 * arcSign);
  return {
    ...base,
    y: 0,
    vx: round3(Math.sin(initFacing) * initSpeed),
    vz: round3(Math.cos(initFacing) * initSpeed),
    facingRad: initFacing,
    speed: initSpeed,
    speedMps: initSpeed,
    celebrationRunPhase: round3(Number(base.celebrationRunPhase ?? base.stridePhase) || 0),
    stridePhase: round3(Number(base.stridePhase) || 0),
    bankAngleRad: round3(0.1 * arcSign),
    motionPhase: 'celebrate',
    celebrationActive: true,
    celebrationStyle: style,
    celebrationArcSign: arcSign,
    celebrationTargetX: Number.isFinite(catcherX) ? round2(catcherX) : null,
    celebrationTargetZ: Number.isFinite(catcherZ) ? round2(catcherZ) : null,
    celebrationPeakSpeedMps: peakSpeed,
    celebrationElapsedSec: 0,
    celebrationProgress: 0,
    celebrationTimerSec: 6.2,
  };
}

function stepBowlerCelebrationRun(bowler, dt) {
  if (!bowler || !bowler.celebrationActive) return bowler;
  const nextTimer = Math.max(0, round3((Number(bowler.celebrationTimerSec) || 0) - dt));
  if (nextTimer <= 0) {
    return {
      ...bowler,
      y: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      speedMps: 0,
      bankAngleRad: 0,
      motionPhase: 'followthrough',
      celebrationActive: false,
      celebrationTimerSec: 0,
    };
  }
  const style = bowler.celebrationStyle || 'fist_pump';
  const arcSign = bowler.celebrationArcSign === -1 ? -1 : 1;
  const peakSpeed = Number(bowler.celebrationPeakSpeedMps) || 5.8;
  const nextElapsed = round3((Number(bowler.celebrationElapsedSec) || 0) + dt);
  const curveProgress = clamp(nextElapsed / 2.6, 0, 1);
  const targetAngle = (0.28 + 1.12 * Math.pow(curveProgress, 0.82)) * arcSign;
  const prevFacing = Number.isFinite(Number(bowler.facingRad)) ? Number(bowler.facingRad) : round3(0.24 * arcSign);
  const facingRad = rotateAngleToward(prevFacing, targetAngle, 7.2 * dt);
  const bankAngleRad = round3(clamp(normalizeAngleRad(targetAngle - prevFacing) * 0.45, -0.24, 0.24));
  const rawPrevSpeed = Number(bowler.speedMps ?? bowler.speed);
  const prevSpeed = Number.isFinite(rawPrevSpeed) && rawPrevSpeed > 0 ? rawPrevSpeed : 2.8;
  const desiredSpeed = nextElapsed < 2.35
    ? peakSpeed
    : Math.max(1.1, peakSpeed * (1 - clamp((nextElapsed - 2.35) / 1.05, 0, 1) * 0.78));
  const nextSpeed = prevSpeed < desiredSpeed
    ? Math.min(desiredSpeed, prevSpeed + 15.5 * dt)
    : Math.max(desiredSpeed, prevSpeed - 6.5 * dt);

  let leapY = 0;
  if (style === 'roar' && nextElapsed >= 0.28 && nextElapsed <= 0.72) {
    leapY = Math.sin(((nextElapsed - 0.28) / 0.44) * Math.PI) * 0.28;
  } else if (style === 'fist_pump' && nextElapsed >= 0.22 && nextElapsed <= 0.58) {
    leapY = Math.sin(((nextElapsed - 0.22) / 0.36) * Math.PI) * 0.22;
  }
  const vx = Math.sin(facingRad) * nextSpeed;
  const vz = Math.cos(facingRad) * nextSpeed;
  let nx = (Number(bowler.x) || 0) + vx * dt;
  let nz = (Number(bowler.z) || BOWLER_RELEASE_Z) + vz * dt;
  const radial = Math.hypot(nx, nz);
  const maxRadius = INNER_CIRCLE_RADIUS_M - 1.5;
  if (radial > maxRadius) {
    nx = (nx / radial) * maxRadius;
    nz = (nz / radial) * maxRadius;
  }
  const phaseStep = nextSpeed * dt * 2.18;
  return {
    ...bowler,
    x: round3(nx),
    y: round3(leapY),
    z: round3(nz),
    vx: round3(vx),
    vz: round3(vz),
    facingRad: round3(facingRad),
    speed: round2(nextSpeed),
    speedMps: round2(nextSpeed),
    celebrationRunPhase: round3((Number(bowler.celebrationRunPhase) || 0) + phaseStep),
    stridePhase: round3((Number(bowler.stridePhase) || 0) + phaseStep),
    bankAngleRad,
    motionPhase: 'celebrate',
    celebrationActive: true,
    celebrationElapsedSec: nextElapsed,
    celebrationProgress: round3(curveProgress),
    celebrationTimerSec: nextTimer,
  };
}

function buildBowlingBatterMeta(player, cardRow = null, index = 0, extra = {}) {
  if (!player && !cardRow) return null;
  const src = player || cardRow;
  const runs = Number(extra.runs !== undefined ? extra.runs : (cardRow?.runs ?? src?.runs ?? 0)) || 0;
  const balls = Number(extra.balls !== undefined ? extra.balls : (cardRow?.balls ?? src?.balls ?? 0)) || 0;
  const fours = Number(extra.fours !== undefined ? extra.fours : (cardRow?.fours ?? src?.fours ?? 0)) || 0;
  const sixes = Number(extra.sixes !== undefined ? extra.sixes : (cardRow?.sixes ?? src?.sixes ?? 0)) || 0;
  const handedness = src?.handedness === 'LHB' || cardRow?.handedness === 'LHB' ? 'LHB' : 'RHB';
  const id = src?.id || src?.playerId || cardRow?.id || cardRow?.playerId || `batter_${index}`;
  return {
    ...(player || {}),
    id,
    playerId: src?.playerId || id,
    name: src?.name || cardRow?.name || 'Batter',
    shortName: src?.shortName || cardRow?.shortName || src?.name || 'Batter',
    handedness,
    index,
    runs,
    balls,
    fours,
    sixes,
    strikeRate: computeStrikeRate(runs, balls),
    dismissalText: extra.dismissalText !== undefined ? extra.dismissalText : (cardRow?.dismissalText || ''),
    appearance: src?.appearance || cardRow?.appearance || null,
    ...extra,
  };
}

function createBowlingReplayFrame(state, simTimeSec = 0, phaseOverride = null, prevFrame = null) {
  const rawPhase = phaseOverride || state?.phase || 'flight';
  const isRunup = rawPhase === 'runup';
  const rawBowler = state?.bowler || {};
  const isCelebrating = rawBowler.motionPhase === 'celebrate';
  const ball = state?.ball || { x: 0, y: 0, z: 0 };
  const bat = state?.bat || {};
  const keeper = state?.keeper || null;
  const debris = Array.isArray(state?.stumpDebris) ? state.stumpDebris : [];
  const activeFielderId = state?.fielding?.activeFielderId || null;
  const isCaughtAndBowled = activeFielderId === 'bowler'
    || Boolean(state?.pendingOutcome?.isCaughtAndBowled)
    || Boolean(state?.fielding?.isCaughtAndBowled);
  const prevBowler = prevFrame?.bowler || null;
  const prevNonCelebZ = prevBowler && Number.isFinite(Number(prevBowler.z))
    ? Number(prevBowler.z)
    : -6.2;
  const prevNonCelebX = prevBowler && Number.isFinite(Number(prevBowler.x))
    ? Number(prevBowler.x)
    : (state?.delivery?.bowlerX ?? 0.34);
  const prevNonCelebSpeed = prevBowler && Number.isFinite(Number(prevBowler.speedMps))
    ? Math.max(0, Number(prevBowler.speedMps) * 0.92)
    : 0.4;

  const replayBowlerX = isCelebrating && !isCaughtAndBowled
    ? round3(prevNonCelebX)
    : round3(rawBowler.x ?? state?.delivery?.bowlerX ?? 0.34);
  const replayBowlerZ = isCelebrating && !isCaughtAndBowled
    ? round3(clamp(prevNonCelebZ + prevNonCelebSpeed * 0.025, BOWLER_RELEASE_Z, -4.85))
    : round3(rawBowler.z ?? BOWLER_RELEASE_Z);
  const replayBowlerFacing = isCelebrating && !isCaughtAndBowled
    ? round3(prevBowler?.facingRad ?? 0)
    : round3(rawBowler.facingRad ?? 0);

  let catcher = null;
  if (activeFielderId === 'bowler') {
    catcher = {
      id: 'bowler',
      role: 'Bowler',
      x: replayBowlerX,
      z: replayBowlerZ,
      facingRad: replayBowlerFacing,
      action: 'c_and_b',
      actionProgress: round3(rawBowler.fieldingProgress || 0),
      isDivingCatch: Boolean(state?.fielding?.isDivingCatch),
      isCaughtAndBowled: true,
    };
  } else if (activeFielderId && Array.isArray(state?.fielders)) {
    const f = state.fielders.find((item) => item.id === activeFielderId);
    if (f) {
      catcher = {
        id: f.id,
        role: f.role,
        x: round3(f.x || 0),
        z: round3(f.z || 0),
        facingRad: round3(f.facingRad || 0),
        action: f.action || 'catch',
        actionProgress: round3(f.actionProgress || 0),
        isDivingCatch: Boolean(state?.fielding?.isDivingCatch),
      };
    }
  }
  return {
    t: round3(simTimeSec),
    phase: rawPhase,
    ball: {
      x: round3(ball.x || 0),
      y: round3(ball.y || 0),
      z: round3(ball.z || 0),
      vx: round3(isRunup ? 0 : (ball.vx || 0)),
      vy: round3(isRunup ? 0 : (ball.vy || 0)),
      vz: round3(isRunup ? 0 : (ball.vz || 0)),
      visible: !isRunup && ball.visible !== false,
      inHand: isRunup,
      hasBounced: Boolean(state?.delivery?.hasBounced || ball.hasBouncedInPlay),
    },
    bowler: {
      x: replayBowlerX,
      y: isCelebrating && !isCaughtAndBowled ? 0 : round3(rawBowler.y || 0),
      z: replayBowlerZ,
      facingRad: replayBowlerFacing,
      runupProgress: isCelebrating ? 1 : round3(rawBowler.runupProgress ?? 1),
      stridePhase: round3(rawBowler.stridePhase || 0),
      armAngleRad: isCelebrating ? 0 : round3(rawBowler.armAngleRad || 0),
      motionPhase: isCaughtAndBowled && rawPhase === 'catching'
        ? 'c_and_b'
        : isCelebrating
          ? (prevBowler?.motionPhase && prevBowler.motionPhase !== 'celebrate' ? prevBowler.motionPhase : 'followthrough')
          : (rawBowler.motionPhase || 'followthrough'),
      fieldingAction: isCaughtAndBowled && rawPhase === 'catching'
        ? 'c_and_b'
        : isCelebrating
          ? (prevBowler?.fieldingAction ?? 'ready_field')
          : (rawBowler.fieldingAction ?? null),
      fieldingProgress: round3(rawBowler.fieldingProgress || 0),
      diveDir: rawBowler.diveDir || 0,
      hasBall: Boolean(isCaughtAndBowled && rawPhase === 'catching' ? true : rawBowler.hasBall),
      speedMps: isCelebrating && !isCaughtAndBowled ? round2(prevNonCelebSpeed) : round2(rawBowler.speedMps || 0),
      style: state?.delivery?.bowlerStyle || state?.activeBowler?.style || 'swing',
    },
    batter: {
      x: round3(bat.creaseOffsetX || 0),
      creaseOffsetX: round3(bat.creaseOffsetX || 0),
      handedness: state?.activeBatterHandedness || 'RHB',
      footworkStrideM: round3(bat.footworkStrideM || 0),
      weightTransfer: round3(bat.weightTransfer || 0),
      swingPhase: bat.swingPhase || 'idle',
      swingProgress: round3(bat.swingProgress || 0),
      backliftFactor: round3(bat.backliftFactor || 0),
      shotStyle: bat.shotStyle || 'drive',
      exactShotId: bat.exactShotId || null,
      swingDirectionDeg: round2(bat.swingDirectionDeg || 0),
      swingLoft: Boolean(bat.swingLoft),
      isFrontFoot: bat.isFrontFoot !== false,
      isSwinging: Boolean(bat.isSwinging),
      isLeaving: false,
      reflexPose: bat.reflexPose || 'guard',
      contactType: null,
    },
    keeper: keeper
      ? {
        x: round3(keeper.x || 0),
        y: round3(keeper.y || 0),
        z: round3(keeper.z || KEEPER_PACE_HOME_Z),
        gloveY: round3(keeper.gloveY || 0.82),
        action: keeper.action || 'crouch',
        actionProgress: round3(keeper.actionProgress || 0),
        facingRad: round3(keeper.facingRad ?? Math.PI),
      }
      : null,
    catcher,
    stumps: {
      hit: debris.some((p) => p.hit),
      zingLit: debris.some((p) => p.zingLit),
      bails: debris.filter((p) => p.kind === 'bail').map((p) => ({ id: p.id, x: round3(p.x), y: round3(p.y), z: round3(p.z) })),
      stumps: debris.filter((p) => p.kind === 'stump').map((p) => ({
        id: p.id,
        x: round3(p.x),
        y: round3(p.y),
        z: round3(p.z),
        rx: round3(p.rx),
        rz: round3(p.rz),
        hit: Boolean(p.hit),
      })),
    },
  };
}

function computeBowlingReplayMeta(frames) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return { durationSec: 0.04, impactFrameIndex: 0, impactNormalizedProgress: 0.62 };
  }
  const firstT = Number(frames[0].t) || 0;
  const lastT = Number(frames[frames.length - 1].t) || firstT;
  const durationSec = round2(Math.max(0.04, lastT - firstT));
  let impactIdx = frames.findIndex(
    (f) => Boolean(f.stumps?.hit) || f.phase === 'bowled' || f.phase === 'lbw' || f.phase === 'catching'
  );
  if (impactIdx < 0) impactIdx = Math.max(0, frames.length - 1);
  const impactNormalizedProgress = frames.length > 1
    ? round3(clamp(impactIdx / (frames.length - 1), 0.25, 0.92))
    : 0.62;
  return { durationSec, impactFrameIndex: impactIdx, impactNormalizedProgress };
}

function appendBowlingReplayFrame(buffer, state, simTimeSec, phaseOverride = null) {
  const prev = Array.isArray(buffer) ? buffer : [];
  const prevFrame = prev.length > 0 ? prev[prev.length - 1] : null;
  const safeT = prevFrame
    ? Math.max(round3(simTimeSec), round3(prevFrame.t + 0.004))
    : round3(Math.max(0, simTimeSec));
  const next = [...prev, createBowlingReplayFrame(state, safeT, phaseOverride, prevFrame)];
  const minT = safeT - WICKET_REPLAY_WINDOW_SEC;
  const filtered = next.filter((f) => f.t >= minT);
  return filtered.length > WICKET_REPLAY_MAX_FRAMES
    ? filtered.slice(filtered.length - WICKET_REPLAY_MAX_FRAMES)
    : filtered;
}

export function computeBowlingWicketReplayPlayback(
  stageProgress = 0,
  minSlowMoFactor = WICKET_REPLAY_IMPACT_SLOWMO_FACTOR,
  impactAnchor = null
) {
  const u = clamp(Number(stageProgress) || 0, 0, 1);
  const r = clamp(Number(minSlowMoFactor) || WICKET_REPLAY_IMPACT_SLOWMO_FACTOR, 0.2, 1.0);
  const slowStart = Number.isFinite(Number(impactAnchor))
    ? clamp(Number(impactAnchor) - 0.18, 0.34, 0.6)
    : 0.44;
  const rampWidth = 0.24;
  const totalIntegral = slowStart + rampWidth * (1 - 0.5 * (1 - r)) + r * (1 - slowStart - rampWidth);

  let integral;
  let slowMoFactor;
  if (u <= slowStart) {
    integral = u;
    slowMoFactor = 1.0;
  } else if (u < slowStart + rampWidth) {
    const t = clamp((u - slowStart) / rampWidth, 0, 1);
    const s = t * t * (3 - 2 * t);
    integral = slowStart + rampWidth * (t - (1 - r) * (t * t * t - 0.5 * t * t * t * t));
    slowMoFactor = 1 - (1 - r) * s;
  } else {
    integral = slowStart + rampWidth * (1 - 0.5 * (1 - r)) + r * (u - slowStart - rampWidth);
    slowMoFactor = r;
  }

  return {
    replayProgress: round3(clamp(totalIntegral > 0 ? integral / totalIntegral : u, 0, 1)),
    replaySlowMoFactor: round3(slowMoFactor),
  };
}

function createBowlingDismissedWalkOff(dismissedBatter) {
  if (!dismissedBatter) return null;
  const handedness = dismissedBatter.handedness === 'LHB' ? 'LHB' : 'RHB';
  const startX = 0;
  const startZ = BATTER_CREASE_Z;
  const targetX = handedness === 'LHB' ? -11.5 : 11.5;
  const targetZ = 11.4;
  return {
    active: true,
    phase: 'dejected_pause',
    batter: dismissedBatter,
    handedness,
    startX,
    startZ,
    targetX,
    targetZ,
    x: startX,
    z: startZ,
    facingRad: round3(Math.atan2(targetX - startX, targetZ - startZ)),
    speedMps: 0,
    stridePhase: 0,
    elapsedSec: 0,
    progress: 0,
  };
}

function stepBowlingDismissedWalkOff(walkOff, dt) {
  if (!walkOff || !walkOff.active) return null;
  const totalDur = WICKET_LIVE_CELEBRATION_DURATION_SEC;
  const nextElapsed = round3((Number(walkOff.elapsedSec) || 0) + dt);
  const progress = round3(clamp(nextElapsed / totalDur, 0, 1));
  const pauseSec = 0.55;
  if (nextElapsed <= pauseSec) {
    return {
      ...walkOff,
      phase: 'dejected_pause',
      x: walkOff.startX,
      z: walkOff.startZ,
      speedMps: 0,
      elapsedSec: nextElapsed,
      progress,
    };
  }
  const walkDur = Math.max(0.5, totalDur - pauseSec);
  const u = clamp((nextElapsed - pauseSec) / walkDur, 0, 1);
  const smooth = u * u * (3 - 2 * u);
  const x = round3(walkOff.startX + (walkOff.targetX - walkOff.startX) * smooth);
  const z = round3(walkOff.startZ + (walkOff.targetZ - walkOff.startZ) * smooth);
  const speedMps = u >= 1 ? 0 : 2.3;
  return {
    ...walkOff,
    phase: 'walking_off',
    x,
    z,
    facingRad: Math.hypot(walkOff.targetX - x, walkOff.targetZ - z) > 0.05
      ? round3(Math.atan2(walkOff.targetX - x, walkOff.targetZ - z))
      : walkOff.facingRad,
    speedMps,
    stridePhase: round3((Number(walkOff.stridePhase) || 0) + speedMps * dt * 1.85),
    elapsedSec: nextElapsed,
    progress,
  };
}

function buildBowlingWicketSequence(wicketReplay) {
  if (!wicketReplay) return null;
  return {
    active: true,
    stage: wicketReplay.stage,
    stageElapsedSec: wicketReplay.stageElapsedSec,
    stageDurationSec: wicketReplay.stageDurationSec,
    stageProgress: wicketReplay.stageProgress,
    elapsedSec: wicketReplay.elapsedSec,
    totalDurationSec: wicketReplay.totalDurationSec,
    broadcastMode: wicketReplay.broadcastMode || 'live',
    isReplay: Boolean(wicketReplay.isReplay),
    uiTransition: wicketReplay.uiTransition || null,
    wipeProgress: wicketReplay.wipeProgress || 0,
    replayProgress: wicketReplay.replayProgress || 0,
    replaySlowMoFactor: wicketReplay.replaySlowMoFactor ?? 1,
    walkInProgress: 0,
    showDismissedBatter: wicketReplay.showDismissedBatter !== false,
    dismissedBatter: wicketReplay.dismissedBatter || null,
    dismissedBatterWalkOff: wicketReplay.dismissedBatterWalkOff || null,
    incomingBatter: wicketReplay.incomingBatter || null,
    visibleBatter: wicketReplay.visibleBatter || wicketReplay.dismissedBatter || null,
    dismissalType: wicketReplay.dismissalType,
    bowlerCelebration: wicketReplay.bowlerCelebration,
    bowlerName: wicketReplay.bowlerName,
    caughtBy: wicketReplay.caughtBy || null,
    catcherRole: wicketReplay.catcherRole || wicketReplay.caughtBy || null,
    catcherFielderId: wicketReplay.catcherFielderId || null,
    isCaughtAndBowled: Boolean(wicketReplay.isCaughtAndBowled),
    isDivingCatch: Boolean(wicketReplay.isDivingCatch),
    focusPoint: wicketReplay.focusPoint || null,
  };
}

function advanceBowlingWicketReplay(wicketReplay, elapsedSec) {
  if (!wicketReplay) return null;
  const celebDur = WICKET_LIVE_CELEBRATION_DURATION_SEC;
  const wipeInDur = WICKET_REPLAY_WIPE_DURATION_SEC;
  const replayDur = WICKET_DELIVERY_REPLAY_DURATION_SEC;
  const wipeOutDur = WICKET_LIVE_WIPE_DURATION_SEC;
  const totalDur = WICKET_BALL_RESULT_DURATION_SEC;
  const safeElapsed = round3(clamp(elapsedSec, 0, totalDur));
  const dismissed = wicketReplay.dismissedBatter || null;
  const incoming = wicketReplay.incomingBatter || null;

  if (safeElapsed < celebDur) {
    const stageProgress = round3(clamp(safeElapsed / celebDur, 0, 1));
    return {
      ...wicketReplay,
      stage: 'live_celebration',
      stageElapsedSec: safeElapsed,
      stageDurationSec: celebDur,
      stageProgress,
      elapsedSec: safeElapsed,
      broadcastMode: 'live',
      isReplay: false,
      uiTransition: null,
      wipeProgress: 0,
      replayProgress: 0,
      replaySlowMoFactor: 1,
      progress: 0,
      showDismissedBatter: true,
      visibleBatter: dismissed,
    };
  }
  if (safeElapsed < celebDur + wipeInDur) {
    const stElapsed = round3(safeElapsed - celebDur);
    const stageProgress = round3(clamp(stElapsed / wipeInDur, 0, 1));
    return {
      ...wicketReplay,
      stage: 'replay_wipe_in',
      stageElapsedSec: stElapsed,
      stageDurationSec: wipeInDur,
      stageProgress,
      elapsedSec: safeElapsed,
      broadcastMode: 'replay',
      isReplay: true,
      uiTransition: 'wipe_to_replay',
      wipeProgress: stageProgress,
      replayProgress: 0,
      replaySlowMoFactor: 1,
      progress: 0,
      showDismissedBatter: true,
      dismissedBatterWalkOff: null,
      visibleBatter: dismissed,
    };
  }
  if (safeElapsed < celebDur + wipeInDur + replayDur) {
    const stElapsed = round3(safeElapsed - celebDur - wipeInDur);
    const stageProgress = round3(clamp(stElapsed / replayDur, 0, 1));
    const { replayProgress, replaySlowMoFactor } = computeBowlingWicketReplayPlayback(
      stageProgress,
      WICKET_REPLAY_IMPACT_SLOWMO_FACTOR,
      wicketReplay.impactNormalizedProgress
    );
    return {
      ...wicketReplay,
      stage: 'delivery_replay',
      stageElapsedSec: stElapsed,
      stageDurationSec: replayDur,
      stageProgress,
      elapsedSec: safeElapsed,
      broadcastMode: 'replay',
      isReplay: true,
      uiTransition: null,
      wipeProgress: 0,
      replayProgress,
      replaySlowMoFactor,
      progress: replayProgress,
      showDismissedBatter: true,
      dismissedBatterWalkOff: null,
      visibleBatter: dismissed,
    };
  }
  const stElapsed = round3(safeElapsed - celebDur - wipeInDur - replayDur);
  const stageProgress = round3(clamp(stElapsed / wipeOutDur, 0, 1));
  const showDismissedBatter = stageProgress < 0.5;
  return {
    ...wicketReplay,
    stage: 'live_wipe_out',
    stageElapsedSec: stElapsed,
    stageDurationSec: wipeOutDur,
    stageProgress,
    elapsedSec: safeElapsed,
    broadcastMode: 'live',
    isReplay: false,
    uiTransition: 'wipe_to_live',
    wipeProgress: stageProgress,
    replayProgress: 1,
    replaySlowMoFactor: 1,
    progress: 1,
    showDismissedBatter,
    dismissedBatterWalkOff: null,
    visibleBatter: showDismissedBatter ? dismissed : (incoming || dismissed),
  };
}

function createBowlingBatterWalkIn(incomingBatter, dismissedBatter) {
  if (!incomingBatter) return null;
  const handedness = incomingBatter.handedness === 'LHB' ? 'LHB' : 'RHB';
  const startX = handedness === 'LHB' ? 6.8 : -6.8;
  const startZ = 9.6;
  const targetX = 0;
  const targetZ = BATTER_CREASE_Z;
  return {
    active: true,
    batter: incomingBatter,
    incomingBatter,
    dismissedBatter,
    handedness,
    elapsedSec: 0,
    durationSec: BATTER_WALK_IN_DURATION_SEC,
    remainingSec: BATTER_WALK_IN_DURATION_SEC,
    walkInProgress: 0,
    progress: 0,
    phase: 'walking',
    startX,
    startZ,
    targetX,
    targetZ,
    x: startX,
    z: startZ,
    facingRad: round3(Math.atan2(targetX - startX, targetZ - startZ)),
    speedMps: 3.4,
    stridePhase: 0,
  };
}

function stepBowlingBatterWalkIn(walkIn, dt) {
  if (!walkIn || !walkIn.active) return null;
  const dur = Number(walkIn.durationSec) || BATTER_WALK_IN_DURATION_SEC;
  const nextElapsed = round3((walkIn.elapsedSec || 0) + dt);
  if (nextElapsed >= dur) return null;
  const progress = round3(clamp(nextElapsed / dur, 0, 1));
  if (progress < 0.72) {
    const u = clamp(progress / 0.72, 0, 1);
    const smooth = 1 - Math.pow(1 - u, 1.65);
    const x = round3(walkIn.startX + (walkIn.targetX - walkIn.startX) * smooth);
    const z = round3(walkIn.startZ + (walkIn.targetZ - walkIn.startZ) * smooth);
    const remDist = Math.hypot(walkIn.targetX - x, walkIn.targetZ - z);
    const speedMps = round2(clamp(remDist * 1.4, 0.8, 3.8));
    return {
      ...walkIn,
      elapsedSec: nextElapsed,
      remainingSec: round3(Math.max(0, dur - nextElapsed)),
      walkInProgress: progress,
      progress,
      phase: 'walking',
      x,
      z,
      facingRad: remDist > 0.08 ? round3(Math.atan2(walkIn.targetX - x, walkIn.targetZ - z)) : Math.PI,
      speedMps,
      stridePhase: round3((walkIn.stridePhase || 0) + speedMps * dt * 2.1),
    };
  }
  return {
    ...walkIn,
    elapsedSec: nextElapsed,
    remainingSec: round3(Math.max(0, dur - nextElapsed)),
    walkInProgress: progress,
    progress,
    phase: 'taking_guard',
    x: walkIn.targetX,
    z: walkIn.targetZ,
    facingRad: Math.PI,
    speedMps: 0,
  };
}

function createBowlingOverBreak(state, nextBowler) {
  if (!(state.ballsBowled > 0 && state.ballsBowled % 6 === 0 && state.ballsBowled < state.maxBalls)) {
    return null;
  }
  const completedOver = Math.floor(state.ballsBowled / 6);
  const lastOverTokens = Array.isArray(state.overHistory) && state.overHistory.length >= completedOver
    ? state.overHistory[completedOver - 1]
    : (Array.isArray(state.thisOverBalls) ? state.thisOverBalls : []);
  let overRuns = 0;
  let overWickets = 0;
  for (const tok of lastOverTokens) {
    if (tok === 'W') overWickets += 1;
    else {
      const n = Number(tok);
      if (Number.isFinite(n) && n > 0) overRuns += n;
    }
  }
  return {
    active: true,
    completedOver,
    nextOver: completedOver + 1,
    totalOvers: state.oversLimit,
    runs: state.runs || 0,
    wickets: state.wickets || 0,
    oversText: state.oversText || formatOvers(state.ballsBowled),
    runsNeeded: state.runsNeeded ?? null,
    ballsRemaining: state.ballsRemaining ?? null,
    thisOverSummary: [...lastOverTokens],
    overRuns,
    overWickets,
    nextBowlerName: nextBowler?.shortName || nextBowler?.name || 'Bowler',
    elapsedSec: 0,
    durationSec: OVER_BREAK_DURATION_SEC,
    remainingSec: OVER_BREAK_DURATION_SEC,
    progress: 0,
  };
}

function stepBowlingOverBreak(overBreak, dt) {
  if (!overBreak || !overBreak.active) return null;
  const dur = Number(overBreak.durationSec) || OVER_BREAK_DURATION_SEC;
  const nextElapsed = round3((overBreak.elapsedSec || 0) + dt);
  if (nextElapsed >= dur) return null;
  return {
    ...overBreak,
    elapsedSec: nextElapsed,
    remainingSec: round3(Math.max(0, dur - nextElapsed)),
    progress: round3(clamp(nextElapsed / dur, 0, 1)),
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
    returnThrow: null,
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
  isCaughtAndBowled,
  fieldedByBowler,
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
    if (isCaughtAndBowled) {
      return isDivingCatch
        ? `Caught and bowled, ${bowlerName} dives full-stretch off his own bowling to hold a reflex return catch and remove ${batterName}.`
        : `Caught and bowled, ${batterName} chips it straight back down the pitch and ${bowlerName} snaps up the return catch off his own bowling.`;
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
    if (fieldedByBowler) {
      return `${batterName} pushes ${bowlerName}'s ${deliveryLabel} back down the pitch, and ${bowlerName} fields cleanly in his follow-through for a dot ball.`;
    }
    return `${bowlerName} beats the bat with a ${speedTag} ${deliveryLabel} for a tight dot ball.`;
  }
  const runWord = runs === 1 ? 'single' : runs === 2 ? 'brace' : 'three';
  return `${batterName} works ${bowlerName}'s ${deliveryLabel} into the outfield for a ${runWord}.`;
}

function buildInitialBowlingMechanics({ targetRuns = null, maxWickets = 5, maxBalls = 12, personalBest = 0, pbGhost = null, storage = null } = {}) {
  const resolvedGhost = pbGhost || loadBestGhost('world-cricket-league-bowling', { storage });
  const ghostRecorder = createGhostRecorder('world-cricket-league-bowling', { sampleIntervalSec: 1 });
  recordGhostSample(ghostRecorder, 0, 0);
  const ghostSplit = sampleGhostDelta(resolvedGhost, 0, 0, { unit: ' pts' });
  const closingCfg = createClosingSpace({
    steps: [
      { atSec: 20, radius: 0.85, penalty: 1 },
      { atSec: 45, radius: 0.72, penalty: 2 },
      { atSec: 70, radius: 0.58, penalty: 3 },
    ],
    initialRadius: 1,
    announceLeadSec: 8,
  });
  return {
    pot: createPressYourLuckPot({ baseStep: 10, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 18, maxMultiplier: 5, maxRepeatSameMove: 3 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    powerSpike: {
      ...createPowerSpike({ durationSec: 18, warningSec: 5 }),
      ballsRemaining: 0,
      totalBalls: 3,
      warningBalls: 1,
      cooldownBalls: 0,
    },
    surviveBallsLeft: 0,
    overdriveBallsLeft: 0,
    ownedPerks: [],
    synergy: computeSynergyMultiplier([]),
    tacticalDraft: {
      open: false,
      overNumber: 0,
      options: [],
      title: 'End-of-Over Bowling Draft',
      subtitle: 'Pick one tactical bowling perk for this innings',
    },
    tools: evaluateToolUnlocks(0, []),
    hardCounter: evaluateHardCounter(HARD_COUNTER_TYPES.RANGED, HARD_COUNTER_TYPES.HEAVY),
    telegraph: null,
    hiddenShortcut: { glintActive: false, triggered: false, bonusPct: 0, label: '' },
    comeback: computeComebackAssist({
      currentScore: 0,
      targetOrBest: targetRuns || 36,
      livesRemaining: maxWickets,
      maxLives: maxWickets,
    }),
    closingSpace: { ...tickClosingSpace(closingCfg, 0), stageLabel: 'Powerplay Open', ballsRemaining: maxBalls },
    pacing: evaluateSessionPacing(0, { peakSec: 24, restSec: 8, climaxWave: 3 }),
    lastRiskReward: null,
    lastPerfectTiming: null,
    lastCollision: null,
    matchElapsedSec: 0,
    bonusPoints: 0,
    personalBest: Math.max(0, Math.floor(Number(personalBest) || 0)),
    ghostRecorder,
    pbGhost: resolvedGhost,
    ghostSplit,
    soClose: null,
    surpriseReward: null,
  };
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
    fieldReadiness: {
      ready: true,
      waitingForFielders: false,
      displacedCount: 0,
      misalignedCount: 0,
      maxDisplacedDistM: 0,
    },
    fielding: createInitialFielding(),
    keeper: createInitialKeeper(activeBowler.style),
    bat: createFreshBat(bowler),
    stumpDebris: createIntactStumpDebris(),
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    replayBuffer: [],
    replaySampleTimerSec: 0,
    bowlerCelebration: null,
    broadcastLed: createInactiveBroadcastLed(),
    wicketReplay: null,
    wicketSequence: null,
    dismissedBatterWalkOff: null,
    teamCelebration: null,
    batterWalkIn: null,
    overBreak: null,
    commentary: openingLine,
    mechanics: buildInitialBowlingMechanics({
      targetRuns: targetToDefend,
      maxWickets,
      maxBalls,
    }),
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
  if (state.overBreak?.active || state.batterWalkIn?.active) return state;
  const readiness = evaluateBowlingFieldReadiness(state.fielders, state.bat?.creaseOffsetX || 0, state.bowler);
  if (!readiness.ready && (Number(state.phaseTimerSec) || 0) < PRE_BOWL_FIELD_READY_MAX_WAIT_SEC) {
    return state;
  }

  return {
    ...state,
    phase: 'bowling_meter',
    phaseTimerSec: 0,
    fieldReadiness: readiness,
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
    speed: delivery.isSpin ? 3.8 : 6.4,
    speedMps: delivery.isSpin ? 3.8 : 6.4,
  };
  const handBall = createHandBall(bowler);
  const initialRunupFrame = appendBowlingReplayFrame(
    [],
    {
      ...state,
      phase: 'runup',
      delivery,
      bowler,
      ball: handBall,
      keeper: createInitialKeeper(state.activeBowler.style),
      bat: createFreshBat(bowler),
      stumpDebris: createIntactStumpDebris(),
    },
    0,
    'runup',
  );

  return {
    ...state,
    phase: 'runup',
    phaseTimerSec: 0,
    ballInPlayElapsedSec: 0,
    rngState: rngCtx.seed,
    delivery,
    bowler,
    ball: handBall,
    bat: createFreshBat(bowler),
    stumpDebris: createIntactStumpDebris(),
    fielding: createInitialFielding(),
    fielders: createFielders(state.activeBatterHandedness || 'RHB'),
    keeper: createInitialKeeper(state.activeBowler.style),
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    replayBuffer: initialRunupFrame,
    replaySampleTimerSec: 0,
    bowlerCelebration: null,
    broadcastLed: createInactiveBroadcastLed(),
    wicketReplay: null,
    wicketSequence: null,
    batterWalkIn: null,
    overBreak: null,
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

    // Caught (bowler c & b, or outfield/slip/circle, with diving catch chance)
    const catchRoll = drawRand(rngCtx, customRng);
    const fielderRoll = drawRand(rngCtx, customRng);
    const isDivingCatch = catchRoll < 0.36;
    const isCaughtAndBowled = fielderRoll < 0.14;
    if (isCaughtAndBowled) {
      const bwX = Number(state.bowler?.x ?? (state.delivery?.bowlerX ?? 0.34));
      const bwZ = clamp(Number(state.bowler?.z ?? -6.2), -7.2, -4.6);
      const dx = bwX - ballPos.x;
      const dz = bwZ - ballPos.z;
      const dist = Math.hypot(dx, dz);
      const flightT = round2(clamp(0.46 + dist / 32, 0.48, 0.92));
      const vx = round3(dx / flightT);
      const vz = round3(dz / flightT);
      const catchHeight = isDivingCatch ? 0.58 : 1.28;
      const vy = round3((catchHeight - ballPos.y + 0.5 * GRAVITY_MPS2 * flightT * flightT) / flightT);
      const dirDeg = round2(clamp((Math.atan2(dx, -dz) * 180) / Math.PI, -22, 22));
      return {
        isWicket: true,
        dismissalType: 'caught',
        runs: 0,
        shotName: isDivingCatch ? 'Reflex Return Catch' : 'Caught and Bowled',
        shotStyle: 'drive',
        directionDeg: dirDeg,
        loft: false,
        exitSpeedKmh: Math.round(clamp(Math.hypot(vx, vy, vz) * 3.6, 48, 98)),
        distanceM: Math.round(dist),
        isDivingCatch,
        isCaughtAndBowled: true,
        catcherRole: 'Bowler',
        catcherFielderId: 'bowler',
        catcherName: state.activeBowler?.shortName || 'Bowler',
        catchPoint: { x: round2(bwX), y: catchHeight, z: round2(bwZ) },
        durationSec: flightT,
        ballVel: { x: vx, y: vy, z: vz },
      };
    }

    const fielderIdx = Math.floor(fielderRoll * state.fielders.length);
    const targetFielder = state.fielders[clamp(fielderIdx, 0, state.fielders.length - 1)];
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
      isCaughtAndBowled: false,
      catcherRole: targetFielder.role,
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
    const isStraightToBowler = Math.abs(dirDeg) <= 24;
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
      distanceM: isStraightToBowler ? 11 : 9,
      isDivingCatch: false,
      isCaughtAndBowled: false,
      fieldedByBowler: isStraightToBowler,
      catcherRole: isStraightToBowler ? 'Bowler' : 'Cover',
      catcherFielderId: isStraightToBowler ? 'bowler' : 'f3',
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
          : outcome.isCaughtAndBowled
            ? `c & b ${state.activeBowler.shortName}`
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
        catcherRole: outcome.catcherRole || (outcome.isCaughtAndBowled ? 'Bowler' : 'Fielder'),
        isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled),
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
    isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled),
    fieldedByBowler: Boolean(outcome.fieldedByBowler || outcome.catcherFielderId === 'bowler'),
    shotName: outcome.shotName,
    shotStyle: outcome.shotStyle,
    distanceM: outcome.distanceM,
    exitSpeedKmh: outcome.exitSpeedKmh,
    catcherName: outcome.catcherName,
    catcherRole: outcome.catcherRole || (outcome.isCaughtAndBowled ? 'Bowler' : null),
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
    isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled),
    fieldedByBowler: Boolean(outcome.fieldedByBowler || outcome.catcherFielderId === 'bowler'),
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

  const prevStrikerIdx = state.strikerIndex;
  const incomingIdx = outcome.isWicket && nextWickets < state.maxWickets && state.nextBatterIndex < nextAiScorecard.length
    ? state.nextBatterIndex
    : null;
  let bowlerCelebration = null;
  let wicketReplay = null;
  let wicketSequence = null;
  let dismissedBatterWalkOff = null;
  let teamCelebration = null;
  let nextBowlerState = state.bowler;

  if (outcome.isWicket && status === 'playing') {
    bowlerCelebration = selectBowlingCelebrationStyle(state, outcome);
    const dismissedMeta = buildBowlingBatterMeta(
      state.opponentXI[prevStrikerIdx] || dismissedBatter,
      syncedAiScorecard[prevStrikerIdx],
      prevStrikerIdx,
      { dismissalType: outcome.dismissalType },
    );
    dismissedBatterWalkOff = createBowlingDismissedWalkOff(dismissedMeta);
    const incomingMeta = incomingIdx !== null
      ? buildBowlingBatterMeta(
        state.opponentXI[incomingIdx],
        syncedAiScorecard[incomingIdx],
        incomingIdx,
        { runs: 0, balls: 0 },
      )
      : null;
    const endSimTime = RUNUP_DURATION_SEC + (state.delivery?.flightElapsedSec || 0) + (state.ballInPlayElapsedSec || 0);
    const ensuredDebris = outcome.dismissalType === 'bowled' && !state.stumpDebris?.some((p) => p.hit)
      ? createShatteredStumps(state.ball)
      : state.stumpDebris;
    const frames = appendBowlingReplayFrame(
      state.replayBuffer,
      { ...state, stumpDebris: ensuredDebris },
      endSimTime,
      outcome.dismissalType === 'caught' ? 'catching' : outcome.dismissalType,
    );
    const replayMeta = computeBowlingReplayMeta(frames);
    const focusPoint = outcome.dismissalType === 'caught'
      ? { x: round3(state.ball?.x || 0), y: round3(clamp(state.ball?.y || 1.1, 0.35, 2.0)), z: round3(state.ball?.z || BAT_CONTACT_Z) }
      : { x: round3(state.ball?.x || 0), y: round3(STUMP_HEIGHT_M * 0.65), z: BATTER_STUMPS_Z };
    wicketReplay = {
      active: true,
      stage: 'live_celebration',
      stageElapsedSec: 0,
      stageDurationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
      stageProgress: 0,
      elapsedSec: 0,
      totalDurationSec: WICKET_BALL_RESULT_DURATION_SEC,
      broadcastMode: 'live',
      isReplay: false,
      uiTransition: null,
      wipeProgress: 0,
      replayProgress: 0,
      replaySlowMoFactor: 1,
      progress: 0,
      showDismissedBatter: true,
      dismissedBatter: dismissedMeta,
      dismissedBatterWalkOff,
      incomingBatter: incomingMeta,
      visibleBatter: dismissedMeta,
      dismissalType: outcome.dismissalType,
      bowlerCelebration,
      bowlerName: state.activeBowler?.shortName || state.activeBowler?.name || 'Bowler',
      caughtBy: outcome.isCaughtAndBowled ? 'Bowler' : (outcome.catcherName || null),
      catcherRole: outcome.catcherRole || (outcome.isCaughtAndBowled ? 'Bowler' : null),
      catcherFielderId: outcome.catcherFielderId || null,
      isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled),
      isDivingCatch: Boolean(outcome.isDivingCatch),
      durationSec: replayMeta.durationSec,
      impactFrameIndex: replayMeta.impactFrameIndex,
      impactNormalizedProgress: replayMeta.impactNormalizedProgress,
      impactTimeSec: round3(endSimTime),
      focusPoint,
      frames,
    };
    wicketSequence = buildBowlingWicketSequence(wicketReplay);
    const catcherFielder = outcome.catcherFielderId && outcome.catcherFielderId !== 'bowler'
      ? state.fielders.find((f) => f.id === outcome.catcherFielderId)
      : null;
    nextBowlerState = startBowlerCelebrationRun(state.bowler, bowlerCelebration, {
      handedness: dismissedMeta?.handedness || 'RHB',
      catcherX: catcherFielder?.x,
      catcherZ: catcherFielder?.z,
    });
    teamCelebration = {
      active: true,
      leaderStyle: bowlerCelebration,
      anchorType: catcherFielder ? 'catcher' : 'bowler',
      anchorFielderId: catcherFielder ? catcherFielder.id : null,
      centerX: round2(catcherFielder ? catcherFielder.x : nextBowlerState.x),
      centerZ: round2(catcherFielder ? catcherFielder.z : nextBowlerState.z),
      progress: 0,
    };
  }

  // Ensure bowled stump debris is shattered even on fast ticks
  const finalStumpDebris = outcome.dismissalType === 'bowled' && !state.stumpDebris?.some((p) => p.hit)
    ? createShatteredStumps(state.ball)
    : state.stumpDebris;

  // Build ball return throw to Wicketkeeper on non-boundary stops or non-keeper catches
  const isBoundaryHit = !outcome.isWicket && (outcome.runs === 4 || outcome.runs === 6);
  const activeFielder = outcome.catcherFielderId === 'bowler'
    ? { id: 'bowler', x: nextBowlerState.x, z: nextBowlerState.z }
    : outcome.catcherFielderId
      ? state.fielders.find((f) => f.id === outcome.catcherFielderId) || null
      : null;
  const keeperTo = {
    x: round2(Number(state.keeper?.x) || 0.18),
    y: 1.05,
    z: round2(Number(state.keeper?.z) || KEEPER_PACE_HOME_Z),
  };
  let nextFielding = state.fielding || createInitialFielding();
  if (!isBoundaryHit && activeFielder) {
    const fromX = round2(activeFielder.x);
    const fromZ = round2(activeFielder.z);
    const throwDist = Math.hypot(keeperTo.x - fromX, keeperTo.z - fromZ);
    const durationSec = round2(clamp(0.42 + throwDist * 0.012, 0.46, 0.92));
    nextFielding = {
      ...nextFielding,
      phase: 'return_to_keeper',
      activeFielderId: activeFielder.id,
      returnThrow: {
        active: true,
        phase: 'return_to_keeper',
        fielderId: activeFielder.id,
        from: { x: fromX, y: 1.45, z: fromZ },
        to: keeperTo,
        elapsedSec: 0,
        durationSec,
        progress: 0,
      },
    };
  } else if (!isBoundaryHit && outcome.beaten) {
    nextFielding = {
      ...nextFielding,
      phase: 'keeper_received',
      returnThrow: {
        active: false,
        phase: 'keeper_received',
        fielderId: 'keeper',
        from: keeperTo,
        to: keeperTo,
        elapsedSec: 0,
        durationSec: 0,
        progress: 1,
      },
    };
  }

  let broadcastLed = createInactiveBroadcastLed();
  if (outcome.isWicket && status === 'playing') {
    const dismissalTitle = outcome.isCaughtAndBowled
      ? 'CAUGHT AND BOWLED'
      : String(outcome.dismissalType || 'OUT').toUpperCase();
    broadcastLed = evaluateBroadcastLedState({
      event: 'out',
      elapsedSec: 0,
      durationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
      verdictLabel: 'OUT',
      subLabel: `${dismissalTitle} · ${String(dismissedBatter?.shortName || 'BATTER').toUpperCase()}`,
      pendingSubLabel: `${dismissalTitle} · THIRD UMPIRE`,
      mode: 'decision',
    });
  } else if (outcome.runs === 6) {
    broadcastLed = evaluateBroadcastLedState({
      event: 'six',
      elapsedSec: 0,
      durationSec: BALL_RESULT_SIX_DURATION_SEC,
      verdictLabel: 'SIX',
      subLabel: `${String(outcome.shotName || 'MAXIMUM').toUpperCase()} · ${Math.round(outcome.distanceM || 0)}M`,
      mode: 'standard',
    });
  } else if (outcome.runs === 4) {
    broadcastLed = evaluateBroadcastLedState({
      event: 'four',
      elapsedSec: 0,
      durationSec: BALL_RESULT_FOUR_DURATION_SEC,
      verdictLabel: 'FOUR',
      subLabel: `${String(outcome.shotName || 'BOUNDARY').toUpperCase()} · ${Math.round(outcome.distanceM || 0)}M`,
      mode: 'standard',
    });
  }

  const prevMech = state.mechanics || buildInitialBowlingMechanics({
    targetRuns: state.targetRuns,
    maxWickets: state.maxWickets,
    maxBalls: state.maxBalls,
  });
  const deliveryId = state.delivery?.deliveryTypeId || state.bowlingControl?.deliveryTypeId || 'good';
  const isRiskyDelivery = deliveryId === 'yorker' || deliveryId === 'bouncer' || deliveryId === 'googly' || deliveryId === 'doosra';
  const bowlingSuccess = outcome.isWicket || outcome.runs === 0;
  const riskReward = evaluateRiskReward({
    risky: isRiskyDelivery,
    basePoints: outcome.isWicket ? 30 : outcome.runs === 0 ? 15 : 5,
    riskMultiplier: 3,
    safeMultiplier: 1,
  });
  const meterOffsetMs = Math.round(Math.abs((state.bowlingControl?.meterPos ?? 0.5) - SWEET_SPOT_CENTER) * 1000);
  const perfectTiming = evaluatePerfectTiming(meterOffsetMs, { perfectWindowMs: 110, goodWindowMs: 260 });
  if (perfectTiming.tier === 'perfect') {
    events.push({ type: 'perfect_timing', multiplier: perfectTiming.multiplier, offsetMs: meterOffsetMs });
  }
  const ownedPerks = Array.isArray(prevMech.ownedPerks) ? prevMech.ownedPerks : [];
  const synergy = computeSynergyMultiplier(ownedPerks);

  let combo = prevMech.combo || createComboMeter({ decaySec: 18, maxMultiplier: 5, maxRepeatSameMove: 3 });
  if (outcome.runs >= 4) {
    combo = createComboMeter({ decaySec: 18, maxMultiplier: 5, maxRepeatSameMove: 3 });
  } else if (bowlingSuccess) {
    combo = registerComboHit(combo, deliveryId);
    events.push({
      type: 'combo_step',
      count: combo.count,
      multiplier: combo.multiplier,
      pitchStep: combo.pitchStep,
      heatLevel: combo.heatLevel,
      spamCapped: combo.spamCapped,
    });
  }

  let pot = prevMech.pot || createPressYourLuckPot({ baseStep: 10, maxStepMultiplier: 16 });
  if (outcome.runs >= 4) {
    const busted = bustPressYourLuck(pot);
    pot = busted;
    if (busted.lostAmount > 0) events.push({ type: 'pot_busted', lostAmount: busted.lostAmount });
  } else if (bowlingSuccess && (isRiskyDelivery || outcome.isWicket)) {
    pot = stepPressYourLuck(pot, outcome.isWicket ? 15 : 10);
  }

  let energy = prevMech.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  if (bowlingSuccess) {
    const gain = (outcome.isWicket ? 35 : 14) + (perfectTiming.tier === 'perfect' ? 14 : 0);
    energy = earnEnergy(energy, gain);
  }

  const bowlerTypeTag = isSpinStyle(state.activeBowler?.style) ? 'spin' : 'pace';
  const pitchTag = state.pitchId === 'dusty' || state.pitchId === 'dry' ? 'dry' : state.pitchId === 'green' ? 'green' : 'grass';
  const lastCollision = resolveSystemCollision(pitchTag, bowlerTypeTag);
  const hardCounter = evaluateHardCounter(
    isSpinStyle(state.activeBowler?.style) ? HARD_COUNTER_TYPES.SWIFT : HARD_COUNTER_TYPES.HEAVY,
    outcome.runs >= 4 ? HARD_COUNTER_TYPES.RANGED : HARD_COUNTER_TYPES.SWIFT,
  );
  const hiddenShortcut = evaluateHiddenShortcut({
    spotted: isRiskyDelivery && perfectTiming.tier === 'perfect' && bowlingSuccess,
    skillScore: outcome.isWicket ? 0.95 : 0.78,
  });

  let powerSpike = prevMech.powerSpike || {
    ...createPowerSpike({ durationSec: 18, warningSec: 5 }),
    ballsRemaining: 0,
    totalBalls: 3,
    warningBalls: 1,
    cooldownBalls: 0,
  };
  if (powerSpike.active) {
    const remBalls = Math.max(0, (powerSpike.ballsRemaining || 1) - 1);
    powerSpike = remBalls <= 0
      ? { ...powerSpike, active: false, ballsRemaining: 0, remainingSec: 0, isEndingSoon: false, ratio: 0, cooldownBalls: 6 }
      : { ...powerSpike, ballsRemaining: remBalls, isEndingSoon: remBalls <= 1, ratio: round3(remBalls / Math.max(1, powerSpike.totalBalls || 3)) };
  } else {
    const cd = Math.max(0, (powerSpike.cooldownBalls || 0) - 1);
    powerSpike = { ...powerSpike, cooldownBalls: cd };
    if (cd === 0 && (nextWicketStreak >= 2 || combo.count >= 4)) {
      const triggered = triggerPowerSpike(powerSpike, { durationSec: 18, warningSec: 5 });
      powerSpike = { ...triggered, ballsRemaining: 3, totalBalls: 3, warningBalls: 1, isEndingSoon: false, cooldownBalls: 0 };
      events.push({ type: 'power_spike_start', ballsRemaining: 3, durationSec: 18 });
    }
  }

  const bonusDelta = bowlingSuccess
    ? Math.round(riskReward.points * combo.multiplier * synergy.multiplier * (lastCollision.collided ? lastCollision.multiplier : 1))
    : 0;
  const nextBonusPoints = (prevMech.bonusPoints || 0) + bonusDelta;
  const tools = evaluateToolUnlocks(nextBonusPoints + nextWickets * 50, (prevMech.tools?.unlocked || []).map((t) => t.id));
  const comeback = computeComebackAssist({
    currentScore: nextWickets * 20,
    targetOrBest: (state.maxWickets || 5) * 20,
    livesRemaining: Math.max(0, nextBallsRemaining),
    maxLives: state.maxBalls || 12,
  });
  const ghostRecorder = prevMech.ghostRecorder
    ? { ...prevMech.ghostRecorder, samples: [...prevMech.ghostRecorder.samples] }
    : createGhostRecorder('world-cricket-league-bowling', { sampleIntervalSec: 1 });
  recordGhostSample(ghostRecorder, nextBallsBowled, nextBonusPoints);
  const ghostSplit = sampleGhostDelta(prevMech.pbGhost, nextBallsBowled, nextBonusPoints, { unit: ' pts' });

  const soClose = inningsComplete
    ? computeSoCloseProgress({
      score: nextWickets,
      personalBest: prevMech.personalBest || state.maxWickets || 5,
      targetGoal: state.maxWickets || 5,
      unit: 'wkts',
    })
    : null;
  const surpriseReward = inningsComplete
    ? rollSurpriseReward('world-cricket-league-bowling', {
      score: nextBonusPoints + nextWickets * 40,
      won: matchOutcome === 'won',
      rng: () => (((state.rngState >>> 0) % 1000) / 1000),
    })
    : null;
  if (inningsComplete) {
    saveGhostIfBest(ghostRecorder, nextBonusPoints);
  }

  const nextMechanics = {
    ...prevMech,
    pot,
    combo,
    energy,
    powerSpike,
    surviveBallsLeft: Math.max(0, (prevMech.surviveBallsLeft || 0) - 1),
    overdriveBallsLeft: Math.max(0, (prevMech.overdriveBallsLeft || 0) - 1),
    synergy,
    tools,
    hardCounter,
    hiddenShortcut,
    comeback,
    lastRiskReward: riskReward,
    lastPerfectTiming: perfectTiming,
    lastCollision,
    bonusPoints: nextBonusPoints,
    ghostRecorder,
    ghostSplit,
    soClose,
    surpriseReward,
  };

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
    bowler: nextBowlerState,
    stumpDebris: finalStumpDebris,
    fielding: nextFielding,
    bowlerCelebration,
    broadcastLed,
    wicketReplay,
    wicketSequence,
    dismissedBatterWalkOff,
    teamCelebration,
    batterWalkIn: null,
    overBreak: null,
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
    mechanics: nextMechanics,
    pendingOutcome: null,
    events,
  };
}

function prepareNextBowlingAim(state, options = {}) {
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

  const baseBowler = createInitialBowler(nextBowler.style);
  const preserveBowlerReturn = !options.snapToHome
    && !overJustEnded
    && !options.enableWalkIn
    && state.phase === 'ball_result'
    && state.bowler
    && Math.hypot(
      baseBowler.homeMarkX - (Number(state.bowler.x) || 0),
      BOWLER_RUNUP_START_Z - (Number(state.bowler.z) || BOWLER_RUNUP_START_Z)
    ) > PRE_BOWL_FIELDER_HOME_TOLERANCE_M;
  const bowler = preserveBowlerReturn
    ? {
      ...state.bowler,
      y: 0,
      vx: 0,
      vz: 0,
      runupProgress: 0,
      celebrationRunPhase: 0,
      bankAngleRad: 0,
      armAngleRad: 0,
      motionPhase: 'jog_to_mark',
      style: baseBowler.style,
      homeMarkX: baseBowler.homeMarkX,
      homeMarkZ: BOWLER_RUNUP_START_Z,
      fieldingAction: 'jog_back',
      fieldingProgress: 0,
      diveDir: 0,
      hasBall: false,
      ballHeight: 0,
      celebrationActive: false,
      celebrationStyle: null,
      celebrationElapsedSec: 0,
      celebrationProgress: 0,
      celebrationTimerSec: 0,
    }
    : baseBowler;
  const enableWalkIn = Boolean(options.enableWalkIn);
  const prevSeq = state.wicketSequence || state.wicketReplay || null;
  const batterWalkIn = enableWalkIn && prevSeq?.incomingBatter
    ? createBowlingBatterWalkIn(prevSeq.incomingBatter, prevSeq.dismissedBatter)
    : null;
  const wicketSequence = batterWalkIn
    ? {
      active: true,
      stage: 'batter_walk_in',
      stageElapsedSec: 0,
      stageDurationSec: BATTER_WALK_IN_DURATION_SEC,
      stageProgress: 0,
      elapsedSec: 0,
      totalDurationSec: BATTER_WALK_IN_DURATION_SEC,
      broadcastMode: 'live',
      isReplay: false,
      uiTransition: null,
      wipeProgress: 0,
      replayProgress: 1,
      walkInProgress: 0,
      showDismissedBatter: false,
      dismissedBatter: prevSeq.dismissedBatter || null,
      incomingBatter: prevSeq.incomingBatter,
      visibleBatter: prevSeq.incomingBatter,
      dismissalType: prevSeq.dismissalType || null,
      bowlerCelebration: null,
      bowlerName: nextBowler.shortName || nextBowler.name || 'Bowler',
    }
    : null;
  const overBreak = options.skipOverBreak ? null : createBowlingOverBreak(state, nextBowler);

  const nextHandedness = state.activeBatterHandedness || 'RHB';
  const nextFielders = buildBowlingFieldersForNextBall(
    state.fielders,
    nextHandedness,
    Boolean(options.snapToHome),
    0,
  );
  const fieldReadiness = evaluateBowlingFieldReadiness(nextFielders, 0, bowler);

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
    bowlerCelebration: null,
    broadcastLed: createInactiveBroadcastLed(),
    mechanics: state.mechanics
      ? {
        ...state.mechanics,
        telegraph: createTelegraphedThreat({ id: `bowl-${nextDelivery.id}`, kind: nextDelivery.id }),
        tacticalDraft: overBreak?.active
          ? {
            open: true,
            overNumber: overBreak.completedOver || Math.floor((state.ballsBowled || 0) / 6),
            options: rollPickOneOfThree(
              (state.mechanics.ownedPerks || []).map((p) => p.id),
              () => (((state.rngState >>> 0) % 1000) / 1000),
              MECHANICS_PERK_POOL,
            ),
            title: `Over ${overBreak.completedOver || 1} Bowling Draft`,
            subtitle: 'Pick one tactical upgrade for the rest of this innings',
          }
          : { ...(state.mechanics.tacticalDraft || {}), open: false, options: [] },
      }
      : state.mechanics,
    wicketReplay: null,
    wicketSequence,
    dismissedBatterWalkOff: null,
    teamCelebration: null,
    batterWalkIn,
    overBreak,
    replayBuffer: [],
    replaySampleTimerSec: 0,
    ball: createHandBall(bowler),
    bat: createFreshBat(bowler),
    keeper: createInitialKeeper(nextBowler.style),
    stumpDebris: createIntactStumpDebris(),
    fielders: nextFielders,
    fieldReadiness,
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
  if (state.mechanics) {
    const nextElapsed = round3((state.mechanics.matchElapsedSec || 0) + dt);
    const nextCombo = tickComboMeter(state.mechanics.combo, state.phase === 'bowling_aim' ? dt : 0);
    const nextSpike = state.mechanics.powerSpike?.active
      ? { ...state.mechanics.powerSpike, ...tickPowerSpike(state.mechanics.powerSpike, dt) }
      : state.mechanics.powerSpike;
    const basePacing = evaluateSessionPacing(nextElapsed, { peakSec: 24, restSec: 8, climaxWave: 3 });
    const nextPacing = state.overBreak?.active || state.batterWalkIn?.active
      ? { ...basePacing, phase: 'breathe', intensity: 0.2, isClimax: false }
      : (state.ballsRemaining <= 6 ? { ...basePacing, phase: 'climax', isClimax: true } : basePacing);
    const nextTelegraph = (state.phase === 'runup' || state.phase === 'flight') && state.mechanics.telegraph
      ? { ...state.mechanics.telegraph, ...stepTelegraphedThreat(state.mechanics.telegraph, dt) }
      : state.mechanics.telegraph;
    state = {
      ...state,
      mechanics: {
        ...state.mechanics,
        matchElapsedSec: nextElapsed,
        combo: nextCombo,
        powerSpike: nextSpike,
        pacing: nextPacing,
        telegraph: nextTelegraph,
      },
    };
  }

  // Phase 1: bowling_aim (idle waiting for user to aim/start meter, plus between-overs gap, batter walk-in & fielders jogging home)
  if (state.phase === 'bowling_aim') {
    const nextTimer = round3(state.phaseTimerSec + dt);
    const nextOverBreak = state.overBreak?.active ? stepBowlingOverBreak(state.overBreak, dt) : null;
    const nextBatterWalkIn = state.batterWalkIn?.active ? stepBowlingBatterWalkIn(state.batterWalkIn, dt) : null;
    let nextBowler = stepBowlingBowlerJogToMark(state.bowler, dt, state.bowler?.homeMarkX ?? (isSpinStyle(state.activeBowler?.style) ? 0.28 : 0.34));
    let nextFielders = stepBowlingFieldersJogBack(state.fielders, dt, state.bat?.creaseOffsetX || 0);
    let fieldReadiness = evaluateBowlingFieldReadiness(nextFielders, state.bat?.creaseOffsetX || 0, nextBowler);
    if (!fieldReadiness.ready && nextTimer >= PRE_BOWL_FIELD_READY_MAX_WAIT_SEC) {
      nextFielders = nextFielders.map((f) => ({
        ...f,
        x: f.homeX,
        z: f.homeZ,
        vx: 0,
        vz: 0,
        speedMps: 0,
        isChasing: false,
        celebrationStyle: null,
        huddleTarget: null,
        facingRad: computeFielderBatterFacingRad({ x: f.homeX, z: f.homeZ }, state.bat?.creaseOffsetX || 0),
        action: 'ready',
        actionProgress: 0,
      }));
      nextBowler = createInitialBowler(state.activeBowler?.style);
      fieldReadiness = evaluateBowlingFieldReadiness(nextFielders, state.bat?.creaseOffsetX || 0, nextBowler);
    }
    const nextWicketSequence = nextBatterWalkIn
      ? {
        ...(state.wicketSequence || {}),
        active: true,
        stage: 'batter_walk_in',
        stageElapsedSec: nextBatterWalkIn.elapsedSec,
        stageDurationSec: nextBatterWalkIn.durationSec,
        stageProgress: nextBatterWalkIn.walkInProgress,
        elapsedSec: nextBatterWalkIn.elapsedSec,
        totalDurationSec: nextBatterWalkIn.durationSec,
        broadcastMode: 'live',
        isReplay: false,
        uiTransition: null,
        wipeProgress: 0,
        replayProgress: 1,
        walkInProgress: nextBatterWalkIn.walkInProgress,
        showDismissedBatter: false,
        visibleBatter: nextBatterWalkIn.incomingBatter,
      }
      : null;
    const nextState = {
      ...state,
      phaseTimerSec: nextTimer,
      bowler: nextBowler,
      fielders: nextFielders,
      fieldReadiness,
      overBreak: nextOverBreak,
      batterWalkIn: nextBatterWalkIn,
      wicketSequence: nextWicketSequence,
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
      const releaseBowler = { ...nextBowler, motionPhase: 'followthrough' };
      const releaseReplayBuffer = appendBowlingReplayFrame(
        state.replayBuffer,
        { ...state, bowler: releaseBowler, ball: releasedBall },
        RUNUP_DURATION_SEC,
        'delivery',
      );
      const nextState = {
        ...state,
        phase: 'flight',
        phaseTimerSec: 0,
        replaySampleTimerSec: 0,
        replayBuffer: releaseReplayBuffer,
        bowler: releaseBowler,
        ball: releasedBall,
        hawkEyeDelivery: [{ x: del.releasePos.x, y: del.releasePos.y, z: del.releasePos.z }],
        events,
      };
      return { state: nextState, events };
    }

    const handBall = createHandBall(nextBowler);
    const nextSample = (state.replaySampleTimerSec || 0) + dt;
    const shouldSample = nextSample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC;
    const replayBuffer = shouldSample
      ? appendBowlingReplayFrame(
        state.replayBuffer,
        { ...state, phaseTimerSec: nextTimer, bowler: nextBowler, ball: handBall },
        nextTimer,
        'runup',
      )
      : (state.replayBuffer || []);
    const nextState = {
      ...state,
      phaseTimerSec: nextTimer,
      bowler: nextBowler,
      ball: handBall,
      replayBuffer,
      replaySampleTimerSec: shouldSample ? 0 : nextSample,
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

    const nextBowler = stepBowlingBowlerFollowthrough(state.bowler, del.bowlerStyle, dt);

    const nextKeeper = {
      ...state.keeper,
      action: hasBounced ? 'rise' : 'crouch',
      gloveY: round2(clamp(by, 0.55, 1.35)),
    };

    const justBounced = hasBounced && !prevBounced;
    let bounceBuffer = state.replayBuffer || [];
    if (justBounced) {
      // Exact pitch-bounce keyframe so replay shows the ball touching clay at pitchSpot!
      bounceBuffer = appendBowlingReplayFrame(
        bounceBuffer,
        {
          ...state,
          delivery: { ...del, flightElapsedSec: del.bounceTimeSec, hasBounced: true },
          bowler: nextBowler,
          ball: {
            ...state.ball,
            x: del.pitchSpot.x,
            y: BALL_RADIUS_M,
            z: del.pitchSpot.z,
            vx: del.postBounceVel.x,
            vy: del.postBounceVel.y,
            vz: del.postBounceVel.z,
            visible: true,
          },
          keeper: nextKeeper,
        },
        RUNUP_DURATION_SEC + del.bounceTimeSec,
        'flight',
      );
    }

    // Contact reached at BAT_CONTACT_Z
    if (bz >= BAT_CONTACT_Z || nextElapsed >= del.optimalContactTimeSec) {
      const rngCtx = { seed: state.rngState >>> 0 };
      const outcome = resolveAiBatterContact(
        { ...state, bowler: nextBowler, delivery: nextDelivery },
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

      // Keep stumps intact at BAT_CONTACT_Z (8.4m) — shatter right when ball crosses BATTER_STUMPS_Z (10.06m)!
      const nextStumpDebris = state.stumpDebris;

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
            isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled),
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

      const contactReplayBuffer = appendBowlingReplayFrame(
        bounceBuffer,
        {
          ...state,
          delivery: nextDelivery,
          bowler: nextBowler,
          ball: launchedBall,
          bat: nextBat,
          keeper: nextKeeper,
          stumpDebris: nextStumpDebris,
          fielders: nextFielders,
          fielding: nextFielding,
          pendingOutcome: outcome,
        },
        RUNUP_DURATION_SEC + nextElapsed,
        'ball_in_play',
      );

      const nextState = {
        ...state,
        phase: 'ball_in_play',
        phaseTimerSec: 0,
        ballInPlayElapsedSec: 0,
        replaySampleTimerSec: 0,
        replayBuffer: contactReplayBuffer,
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

    const nextFlightSample = (state.replaySampleTimerSec || 0) + dt;
    const shouldSampleFlight = nextFlightSample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC || justBounced;
    const flightReplayBuffer = shouldSampleFlight
      ? appendBowlingReplayFrame(
        bounceBuffer,
        {
          ...state,
          delivery: nextDelivery,
          bowler: nextBowler,
          ball: nextBall,
          keeper: nextKeeper,
        },
        RUNUP_DURATION_SEC + nextElapsed,
        'flight',
      )
      : bounceBuffer;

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
      replayBuffer: flightReplayBuffer,
      replaySampleTimerSec: shouldSampleFlight ? 0 : nextFlightSample,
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

    // Continuous physical pursuit capped strictly at <= 7.5 m/s (zero phantom teleport jumps!)
    const nextFielders = state.fielders.map((f) => {
      if (f.id !== state.fielding.activeFielderId) {
        return {
          ...f,
          facingRad: round3(Math.atan2(bx - f.x, bz - f.z)),
        };
      }
      const targetPt = state.fielding.catchPoint || { x: bx, z: bz };
      const dx = targetPt.x - f.x;
      const dz = targetPt.z - f.z;
      const dist = Math.hypot(dx, dz);
      const sprintSpeed = Math.min(MAX_FIELDER_PURSUIT_MPS, 7.2);
      const step = dist > 0.18 ? Math.min(dist, sprintSpeed * dt) : 0;
      const nx = step > 0 ? round3(f.x + (dx / dist) * step) : f.x;
      const nz = step > 0 ? round3(f.z + (dz / dist) * step) : f.z;
      const actualSpeed = dt > 0 ? round2(step / dt) : 0;
      return {
        ...f,
        x: nx,
        z: nz,
        vx: step > 0 ? round3((dx / dist) * actualSpeed) : 0,
        vz: step > 0 ? round3((dz / dist) * actualSpeed) : 0,
        speedMps: actualSpeed,
        actionProgress: round3(progress),
        stridePhase: round3(f.stridePhase + actualSpeed * dt * 1.65),
        facingRad: dist > 0.05 ? round3(Math.atan2(dx, dz)) : round3(Math.atan2(bx - nx, bz - nz)),
      };
    });

    // Active Bowler Fielding in ball_in_play: c & b / ground chase & pickup / backing up non-striker stumps!
    let nextBowler = state.bowler;
    if (state.fielding.activeFielderId === 'bowler') {
      const targetPt = state.fielding.catchPoint || { x: bx, z: bz };
      const bdx = targetPt.x - (Number(state.bowler.x) || 0.34);
      const bdz = targetPt.z - (Number(state.bowler.z) || -6.2);
      const bDist = Math.hypot(bdx, bdz);
      const step = bDist > 0.2 ? Math.min(bDist, BOWLER_FIELD_SPRINT_MPS * dt) : 0;
      const nbx = step > 0 ? round3((Number(state.bowler.x) || 0.34) + (bdx / bDist) * step) : Number(state.bowler.x) || 0.34;
      const nbz = step > 0 ? round3((Number(state.bowler.z) || -6.2) + (bdz / bDist) * step) : Number(state.bowler.z) || -6.2;
      const actualSpeed = dt > 0 ? round2(step / dt) : 0;
      const isCAndB = Boolean(outcome.isCaughtAndBowled || state.fielding.isCaughtAndBowled);
      const isLateIntercept = progress >= 0.65 || bDist <= 0.65;
      const diveDir = bx > nbx + 0.05 ? 1 : bx < nbx - 0.05 ? -1 : 0;
      nextBowler = {
        ...state.bowler,
        x: nbx,
        z: nbz,
        vx: step > 0 ? round3((bdx / bDist) * actualSpeed) : 0,
        vz: step > 0 ? round3((bdz / bDist) * actualSpeed) : 0,
        speed: actualSpeed,
        speedMps: actualSpeed,
        stridePhase: round3((Number(state.bowler.stridePhase) || 0) + actualSpeed * dt * 1.9),
        facingRad: bDist > 0.06 ? round3(Math.atan2(bdx, bdz)) : round3(Math.atan2(bx - nbx, bz - nbz)),
        motionPhase: isCAndB
          ? (isLateIntercept ? 'c_and_b' : 'field_chase')
          : (isLateIntercept ? 'field_pickup' : 'field_chase'),
        fieldingAction: isCAndB
          ? (isLateIntercept ? 'c_and_b' : 'sprint_chase')
          : (isLateIntercept ? 'pickup' : 'sprint_chase'),
        fieldingProgress: round3(progress),
        diveDir: isLateIntercept && outcome.isDivingCatch ? diveDir : 0,
        hasBall: progress >= 0.92,
        ballHeight: round2(clamp(by, 0.25, 2.2)),
      };
    } else if (outcome.dismissalType !== 'bowled' && outcome.dismissalType !== 'lbw' && !outcome.beaten) {
      nextBowler = stepBowlingBowlerBackupStumps(state.bowler, bx, bz, dt);
    } else {
      nextBowler = stepBowlingBowlerFollowthrough(state.bowler, state.delivery?.bowlerStyle, dt);
    }

    // Shatter stumps cleanly right when ball crosses BATTER_STUMPS_Z (not early at 8.4m!)
    const stumpsAlreadyHit = Array.isArray(state.stumpDebris) && state.stumpDebris.some((p) => p.hit);
    const justHitStumps = outcome.dismissalType === 'bowled' && !stumpsAlreadyHit && bz >= BATTER_STUMPS_Z - 0.12;
    const baseDebris = justHitStumps ? createShatteredStumps(nextBall) : state.stumpDebris;
    const nextStumpDebris = stepStumpDebris(baseDebris, dt);
    const nextHawkEyeShot = [...state.hawkEyeShot, { x: nextBall.x, y: nextBall.y, z: nextBall.z }];

    const nextInPlaySample = (state.replaySampleTimerSec || 0) + dt;
    const shouldSampleInPlay = nextInPlaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC || justHitStumps;
    const nextReplayBuffer = shouldSampleInPlay
      ? appendBowlingReplayFrame(
        state.replayBuffer,
        {
          ...state,
          ballInPlayElapsedSec: nextElapsed,
          bowler: nextBowler,
          ball: nextBall,
          bat: nextBat,
          fielders: nextFielders,
          stumpDebris: nextStumpDebris,
        },
        RUNUP_DURATION_SEC + (state.delivery?.flightElapsedSec || 0) + nextElapsed,
        justHitStumps || (outcome.dismissalType === 'bowled' && stumpsAlreadyHit)
          ? 'bowled'
          : outcome.isWicket && outcome.dismissalType === 'caught'
            ? 'catching'
            : 'ball_in_play',
      )
      : (state.replayBuffer || []);

    const updatedMid = {
      ...state,
      phaseTimerSec: round3(state.phaseTimerSec + dt),
      ballInPlayElapsedSec: nextElapsed,
      bowler: nextBowler,
      ball: nextBall,
      bat: nextBat,
      fielders: nextFielders,
      fielding: {
        ...state.fielding,
        timerSec: nextElapsed,
      },
      stumpDebris: nextStumpDebris,
      hawkEyeShot: nextHawkEyeShot,
      replayBuffer: nextReplayBuffer,
      replaySampleTimerSec: shouldSampleInPlay ? 0 : nextInPlaySample,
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

  // Phase 6: ball_result (multi-stage wicket celebration & full-delivery replay, Big LED decision/boundary beats, team convergence, ball return to keeper)
  if (state.phase === 'ball_result') {
    const nextTimer = round3(state.phaseTimerSec + dt);
    const hasWicketReplay = Boolean(state.wicketReplay && state.lastShot?.isWicket);
    const isSixResult = Boolean(state.lastShot?.isSix);
    const isFourResult = !isSixResult && Boolean(state.lastShot?.isBoundary4);
    const holdDur = hasWicketReplay
      ? (Number(state.wicketReplay.totalDurationSec) || WICKET_BALL_RESULT_DURATION_SEC)
      : isSixResult
        ? BALL_RESULT_SIX_DURATION_SEC
        : isFourResult
          ? BALL_RESULT_FOUR_DURATION_SEC
          : BALL_RESULT_DURATION_SEC;
    if (nextTimer >= holdDur) {
      const readyState = prepareNextBowlingAim(state, { enableWalkIn: hasWicketReplay });
      if (readyState.batterWalkIn?.active) {
        events.push({
          type: 'batter_walk_in',
          incomingBatter: readyState.batterWalkIn.incomingBatter,
          dismissedBatter: readyState.batterWalkIn.dismissedBatter,
          durationSec: readyState.batterWalkIn.durationSec,
        });
      }
      return { state: { ...readyState, events }, events };
    }
    const prevStage = state.wicketReplay?.stage || null;
    let nextWicketReplay = hasWicketReplay
      ? advanceBowlingWicketReplay(state.wicketReplay, nextTimer)
      : null;
    if (nextWicketReplay && nextWicketReplay.stage !== prevStage) {
      if (nextWicketReplay.stage === 'replay_wipe_in') {
        events.push({
          type: 'wicket_replay_wipe_in',
          dismissalType: nextWicketReplay.dismissalType,
          bowlerName: nextWicketReplay.bowlerName,
          dismissedBatter: nextWicketReplay.dismissedBatter,
        });
      } else if (nextWicketReplay.stage === 'delivery_replay') {
        events.push({
          type: 'wicket_delivery_replay',
          dismissalType: nextWicketReplay.dismissalType,
          bowlerName: nextWicketReplay.bowlerName,
          dismissedBatter: nextWicketReplay.dismissedBatter,
        });
      } else if (nextWicketReplay.stage === 'live_wipe_out') {
        events.push({
          type: 'wicket_live_wipe_out',
          dismissalType: nextWicketReplay.dismissalType,
          dismissedBatter: nextWicketReplay.dismissedBatter,
          incomingBatter: nextWicketReplay.incomingBatter,
        });
      }
    }
    const isOutfielderReturning = Boolean(
      state.fielding?.returnThrow?.active
      && state.fielding.returnThrow.fielderId !== 'bowler'
      && state.fielding.returnThrow.fielderId !== 'keeper'
    );
    const nextBowler = state.bowler?.celebrationActive
      ? stepBowlerCelebrationRun(state.bowler, dt)
      : isOutfielderReturning
        ? stepBowlingBowlerBackupStumps(
          state.bowler,
          state.ball?.x ?? state.fielding.returnThrow.from?.x ?? 0,
          state.ball?.z ?? state.fielding.returnThrow.from?.z ?? 0,
          dt,
        )
        : stepBowlingBowlerJogToMark(state.bowler, dt);

    // Team celebration convergence during live_celebration, then jog back to marks
    const isLiveCeleb = Boolean(nextWicketReplay && nextWicketReplay.stage === 'live_celebration');
    let nextFielders = state.fielders;
    let nextKeeper = state.keeper;
    let nextWalkOff = null;
    let nextTeamCeleb = null;
    if (isLiveCeleb) {
      const leaderStyle = state.bowlerCelebration || nextWicketReplay.bowlerCelebration || 'fist_pump';
      const leaderIdx = Math.max(0, BOWLER_CELEBRATION_STYLES.indexOf(leaderStyle));
      const catcherId = nextWicketReplay.dismissalType === 'caught' ? nextWicketReplay.catcherFielderId : null;
      const catcherFielder = catcherId ? state.fielders.find((f) => f.id === catcherId) || null : null;
      const anchorX = catcherFielder ? catcherFielder.x : nextBowler.x;
      const anchorZ = catcherFielder ? catcherFielder.z : nextBowler.z;
      const maxField = BOUNDARY_RADIUS_M - 2.0;

      nextFielders = state.fielders.map((f, i) => {
        const celebrationStyle = f.id === catcherId
          ? leaderStyle
          : BOWLER_CELEBRATION_STYLES[(leaderIdx + i + 1) % BOWLER_CELEBRATION_STYLES.length];
        if (f.id === catcherId) {
          return {
            ...f,
            vx: 0,
            vz: 0,
            speedMps: 0,
            celebrationStyle,
            huddleTarget: { x: round2(f.x), z: round2(f.z) },
            facingRad: round3(Math.atan2(nextBowler.x - f.x, nextBowler.z - f.z)),
            action: 'celebrate',
            actionProgress: round2(nextWicketReplay.stageProgress || 0),
          };
        }
        const ringAngle = (i / Math.max(1, state.fielders.length)) * Math.PI * 2 + 0.38;
        const ringRadius = 1.65 + (i % 3) * 0.82;
        const slotX = clamp(anchorX + Math.cos(ringAngle) * ringRadius, -maxField, maxField);
        const slotZ = clamp(anchorZ + Math.sin(ringAngle) * ringRadius, -maxField, maxField);
        const dx = slotX - f.x;
        const dz = slotZ - f.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.42) {
          const speed = dist > 22 ? 6.6 : 5.8;
          const step = Math.min(dist, speed * dt);
          const nx = round3(f.x + (dx / dist) * step);
          const nz = round3(f.z + (dz / dist) * step);
          const stridePhase = round3((f.stridePhase || 0) + speed * dt * 1.65);
          return {
            ...f,
            x: nx,
            z: nz,
            vx: round3((dx / dist) * speed),
            vz: round3((dz / dist) * speed),
            speedMps: round2(speed),
            stridePhase,
            celebrationStyle,
            huddleTarget: { x: round2(slotX), z: round2(slotZ) },
            facingRad: round3(Math.atan2(dx, dz)),
            action: 'celebrate_run',
            actionProgress: round2((stridePhase % (Math.PI * 2)) / (Math.PI * 2)),
          };
        }
        return {
          ...f,
          vx: 0,
          vz: 0,
          speedMps: 0,
          celebrationStyle,
          huddleTarget: { x: round2(slotX), z: round2(slotZ) },
          facingRad: round3(Math.atan2(anchorX - f.x, anchorZ - f.z)),
          action: 'celebrate',
          actionProgress: round2(((nextWicketReplay.stageProgress || 0) * 1.4 + i * 0.13) % 1),
        };
      });

      if (nextKeeper) {
        const keeperStyle = BOWLER_CELEBRATION_STYLES[(leaderIdx + 3) % BOWLER_CELEBRATION_STYLES.length];
        const kxTarget = clamp(anchorX - 0.95, -maxField, maxField);
        const kzTarget = clamp(anchorZ + 1.85, -maxField, maxField);
        const kdx = kxTarget - nextKeeper.x;
        const kdz = kzTarget - nextKeeper.z;
        const kDist = Math.hypot(kdx, kdz);
        if (kDist > 0.45) {
          const kSpeed = 5.8;
          const kStep = Math.min(kDist, kSpeed * dt);
          nextKeeper = {
            ...nextKeeper,
            x: round2(nextKeeper.x + (kdx / kDist) * kStep),
            z: round2(nextKeeper.z + (kdz / kDist) * kStep),
            gloveY: 1.32,
            action: 'celebrate_run',
            celebrationStyle: keeperStyle,
            speedMps: kSpeed,
            stridePhase: round3((nextKeeper.stridePhase || 0) + kSpeed * dt * 1.95),
            facingRad: round3(Math.atan2(kdx, kdz)),
          };
        } else {
          nextKeeper = {
            ...nextKeeper,
            gloveY: 1.55,
            action: 'celebrate',
            celebrationStyle: keeperStyle,
            speedMps: 0,
            facingRad: round3(Math.atan2(anchorX - nextKeeper.x, anchorZ - nextKeeper.z)),
          };
        }
      }

      nextWalkOff = stepBowlingDismissedWalkOff(
        state.dismissedBatterWalkOff || nextWicketReplay.dismissedBatterWalkOff || createBowlingDismissedWalkOff(nextWicketReplay.dismissedBatter),
        dt,
      );
      nextWicketReplay = { ...nextWicketReplay, dismissedBatterWalkOff: nextWalkOff };
      nextTeamCeleb = {
        active: true,
        leaderStyle,
        anchorType: catcherFielder ? 'catcher' : 'bowler',
        anchorFielderId: catcherFielder ? catcherFielder.id : null,
        centerX: round2(anchorX),
        centerZ: round2(anchorZ),
        progress: round3(nextWicketReplay.stageProgress || 0),
      };
    } else {
      nextFielders = stepBowlingFieldersJogBack(state.fielders, dt, 0);
      if (nextKeeper) {
        const homeX = isSpinStyle(state.activeBowler?.style) ? 0.14 : 0.18;
        const homeZ = nextKeeper.homeZ || KEEPER_PACE_HOME_Z;
        const kdx = homeX - nextKeeper.x;
        const kdz = homeZ - nextKeeper.z;
        const kDist = Math.hypot(kdx, kdz);
        if (kDist > 0.25) {
          const kStep = Math.min(kDist, FIELDER_JOG_BACK_MPS * dt);
          nextKeeper = {
            ...nextKeeper,
            x: round2(nextKeeper.x + (kdx / kDist) * kStep),
            z: round2(nextKeeper.z + (kdz / kDist) * kStep),
            action: 'jog',
            celebrationStyle: null,
            facingRad: kDist > 0.65 ? round3(Math.atan2(kdx, kdz)) : Math.PI,
          };
        } else {
          nextKeeper = {
            ...nextKeeper,
            x: homeX,
            z: homeZ,
            action: 'crouch',
            celebrationStyle: null,
            facingRad: Math.PI,
          };
        }
      }
    }

    // Step parabolic ball return throw back to Wicketkeeper
    let nextBall = state.ball;
    let nextFielding = state.fielding;
    const rt = nextFielding?.returnThrow;
    if (rt && rt.active) {
      const dur = Math.max(0.25, Number(rt.durationSec) || RETURN_TO_KEEPER_DURATION_SEC);
      const rtElapsed = round3((Number(rt.elapsedSec) || 0) + dt);
      const t = clamp(rtElapsed / dur, 0, 1);
      const toPt = {
        x: round2(Number(nextKeeper?.x) || 0.18),
        y: 1.05,
        z: round2(Number(nextKeeper?.z) || KEEPER_PACE_HOME_Z),
      };
      const fromPt = rt.from || { x: Number(state.ball?.x) || 0, y: 1.45, z: Number(state.ball?.z) || 0 };
      const throwDist = Math.hypot(toPt.x - fromPt.x, toPt.z - fromPt.z);
      const peakY = clamp(1.85 + throwDist * 0.035, 1.95, 3.85);
      const midY = 0.5 * (fromPt.y + toPt.y);
      if (t >= 1) {
        events.push({
          type: 'ball_returned_to_keeper',
          fielderId: rt.fielderId || null,
          x: toPt.x,
          y: toPt.y,
          z: toPt.z,
        });
        nextBall = { ...state.ball, x: toPt.x, y: toPt.y, z: toPt.z, vx: 0, vy: 0, vz: 0, visible: true };
        nextFielding = {
          ...nextFielding,
          phase: 'keeper_received',
          returnThrow: { ...rt, active: false, phase: 'keeper_received', to: toPt, elapsedSec: dur, progress: 1 },
        };
      } else {
        const bx = round3(fromPt.x + (toPt.x - fromPt.x) * t);
        const bz = round3(fromPt.z + (toPt.z - fromPt.z) * t);
        const by = round3((1 - t) * fromPt.y + t * toPt.y + 4 * t * (1 - t) * (peakY - midY));
        nextBall = {
          ...state.ball,
          x: bx,
          y: by,
          z: bz,
          vx: round2((toPt.x - fromPt.x) / dur),
          vy: round2((toPt.y - fromPt.y + 4 * (1 - 2 * t) * (peakY - midY)) / dur),
          vz: round2((toPt.z - fromPt.z) / dur),
          visible: true,
        };
        nextFielding = {
          ...nextFielding,
          phase: 'return_to_keeper',
          returnThrow: { ...rt, active: true, phase: 'return_to_keeper', to: toPt, elapsedSec: rtElapsed, progress: round3(t) },
        };
      }
    } else if (nextFielding?.phase === 'keeper_received' && nextKeeper) {
      nextBall = {
        ...state.ball,
        x: round2(nextKeeper.x),
        y: 1.05,
        z: round2(nextKeeper.z),
        vx: 0,
        vy: 0,
        vz: 0,
        visible: true,
      };
    }

    const nextWicketSequence = nextWicketReplay ? buildBowlingWicketSequence(nextWicketReplay) : null;
    let nextBroadcastLed = createInactiveBroadcastLed();
    if (hasWicketReplay && nextWicketReplay) {
      const dismissalTitle = nextWicketReplay.isCaughtAndBowled
        ? 'CAUGHT AND BOWLED'
        : String(nextWicketReplay.dismissalType || 'OUT').toUpperCase();
      const dismissedName = String(nextWicketReplay.dismissedBatter?.shortName || 'BATTER').toUpperCase();
      if (nextWicketReplay.stage === 'live_celebration') {
        nextBroadcastLed = evaluateBroadcastLedState({
          event: 'out',
          elapsedSec: nextWicketReplay.stageElapsedSec,
          durationSec: nextWicketReplay.stageDurationSec || WICKET_LIVE_CELEBRATION_DURATION_SEC,
          verdictLabel: 'OUT',
          subLabel: `${dismissalTitle} · ${dismissedName}`,
          pendingSubLabel: `${dismissalTitle} · THIRD UMPIRE`,
          mode: 'decision',
        });
      } else {
        nextBroadcastLed = evaluateBroadcastLedState({
          event: 'out',
          elapsedSec: nextWicketReplay.stageElapsedSec,
          durationSec: nextWicketReplay.stageDurationSec || WICKET_DELIVERY_REPLAY_DURATION_SEC,
          verdictLabel: 'OUT',
          subLabel: `REPLAY · ${dismissalTitle}`,
          mode: 'perimeter_only',
        });
      }
    } else if (isSixResult) {
      nextBroadcastLed = evaluateBroadcastLedState({
        event: 'six',
        elapsedSec: nextTimer,
        durationSec: BALL_RESULT_SIX_DURATION_SEC,
        verdictLabel: 'SIX',
        subLabel: `${String(state.lastShot?.shotName || 'MAXIMUM').toUpperCase()} · ${Math.round(state.lastShot?.distanceM || 0)}M`,
        mode: 'standard',
      });
    } else if (isFourResult) {
      nextBroadcastLed = evaluateBroadcastLedState({
        event: 'four',
        elapsedSec: nextTimer,
        durationSec: BALL_RESULT_FOUR_DURATION_SEC,
        verdictLabel: 'FOUR',
        subLabel: `${String(state.lastShot?.shotName || 'BOUNDARY').toUpperCase()} · ${Math.round(state.lastShot?.distanceM || 0)}M`,
        mode: 'standard',
      });
    }

    const nextState = {
      ...state,
      phaseTimerSec: nextTimer,
      ball: nextBall,
      bowler: nextBowler,
      keeper: nextKeeper,
      fielders: nextFielders,
      fieldReadiness: evaluateBowlingFieldReadiness(nextFielders, 0, nextBowler),
      fielding: nextFielding,
      wicketReplay: nextWicketReplay,
      wicketSequence: nextWicketSequence,
      broadcastLed: nextBroadcastLed,
      dismissedBatterWalkOff: nextWalkOff,
      teamCelebration: nextTeamCeleb,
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
      { ...state, wicketReplay: null, wicketSequence: null, shotReplay: null },
      state.pendingOutcome,
      events,
    );
    if (finalized.status !== 'playing' || finalized.phase !== 'ball_result') {
      return { state: { ...finalized, wicketReplay: null, wicketSequence: null, batterWalkIn: null, shotReplay: null }, events };
    }
    const nextAim = prepareNextBowlingAim(
      { ...finalized, wicketReplay: null, wicketSequence: null, dismissedBatterWalkOff: null, teamCelebration: null, shotReplay: null },
      { enableWalkIn: false, snapToHome: true },
    );
    return { state: nextAim, events };
  }
  if (state.phase !== 'ball_result') {
    if (forceReplaySkip && state.phase === 'bowling_aim' && (state.overBreak?.active || state.batterWalkIn?.active || !state.fieldReadiness?.ready)) {
      const snappedFielders = createFielders(state.activeBatterHandedness || 'RHB', 0);
      const snappedBowler = createInitialBowler(state.activeBowler?.style);
      return {
        state: {
          ...state,
          bowler: snappedBowler,
          fielders: snappedFielders,
          fieldReadiness: evaluateBowlingFieldReadiness(snappedFielders, 0, snappedBowler),
          wicketReplay: null,
          wicketSequence: null,
          broadcastLed: createInactiveBroadcastLed(),
          dismissedBatterWalkOff: null,
          teamCelebration: null,
          batterWalkIn: null,
          overBreak: null,
        },
        events: [],
      };
    }
    if (forceReplaySkip && (state.wicketReplay || state.wicketSequence || state.shotReplay || state.replay || state.broadcastLed?.active)) {
      return {
        state: {
          ...state,
          wicketReplay: null,
          wicketSequence: null,
          broadcastLed: createInactiveBroadcastLed(),
          dismissedBatterWalkOff: null,
          teamCelebration: null,
          batterWalkIn: null,
          shotReplay: null,
          replay: null,
        },
        events: [],
      };
    }
    return { state, events: [] };
  }
  const nextState = prepareNextBowlingAim(
    { ...state, wicketReplay: null, wicketSequence: null, broadcastLed: createInactiveBroadcastLed(), dismissedBatterWalkOff: null, teamCelebration: null, shotReplay: null },
    { enableWalkIn: false, snapToHome: true },
  );
  if (typeof rng === 'function') {
    const draw = clamp(Number(rng()), 0, 0.999999);
    nextState.rngState = ((nextState.rngState ^ Math.floor(draw * 0x7fffffff)) >>> 0);
  }
  return { state: nextState, events: [] };
}

export function bankBowlingPot(state) {
  if (!state) return { state, events: [], bankedDelta: 0 };
  const prev = state.mechanics || buildInitialBowlingMechanics({ targetRuns: state.targetRuns, maxWickets: state.maxWickets, maxBalls: state.maxBalls });
  const bankedPot = bankPressYourLuck(prev.pot);
  const bankedDelta = bankedPot.bankedDelta || 0;
  if (bankedDelta <= 0) return { state, events: [], bankedDelta: 0 };
  return {
    state: {
      ...state,
      mechanics: {
        ...prev,
        pot: bankedPot,
        bonusPoints: (prev.bonusPoints || 0) + bankedDelta,
      },
    },
    events: [{ type: 'pot_banked', bankedDelta, totalBanked: bankedPot.banked }],
    bankedDelta,
  };
}

export function spendBowlingEnergy(state, mode = 'survive') {
  if (!state || (mode !== 'survive' && mode !== 'overdrive')) {
    return { state, events: [], spent: false, mode: null };
  }
  const prev = state.mechanics || buildInitialBowlingMechanics({ targetRuns: state.targetRuns, maxWickets: state.maxWickets, maxBalls: state.maxBalls });
  const res = spendEnergy(prev.energy, mode);
  if (!res.spent) return { state, events: [], spent: false, mode: null };
  const nextControl = mode === 'survive' && state.bowlingControl
    ? {
      ...state.bowlingControl,
      sweetSpotHalfWidth: round3(Math.min(0.22, (state.bowlingControl.sweetSpotHalfWidth || 0.08) * 1.3)),
    }
    : state.bowlingControl;
  return {
    state: {
      ...state,
      bowlingControl: nextControl,
      mechanics: {
        ...prev,
        energy: {
          current: res.current,
          max: res.max,
          surviveCost: res.surviveCost,
          overdriveCost: res.overdriveCost,
          uses: res.uses,
        },
        surviveBallsLeft: mode === 'survive' ? (prev.surviveBallsLeft || 0) + 1 : (prev.surviveBallsLeft || 0),
        overdriveBallsLeft: mode === 'overdrive' ? (prev.overdriveBallsLeft || 0) + 1 : (prev.overdriveBallsLeft || 0),
      },
    },
    events: [{ type: 'energy_spend', mode, cost: res.cost }],
    spent: true,
    mode,
  };
}

export function selectBowlingTacticalPerk(state, perkOrId) {
  if (!state) return { state, events: [], perk: null, synergy: computeSynergyMultiplier([]) };
  const prev = state.mechanics || buildInitialBowlingMechanics({ targetRuns: state.targetRuns, maxWickets: state.maxWickets, maxBalls: state.maxBalls });
  const perkId = typeof perkOrId === 'string' ? perkOrId : perkOrId?.id;
  const perk = (prev.tacticalDraft?.options || []).find((p) => p.id === perkId)
    || MECHANICS_PERK_POOL.find((p) => p.id === perkId)
    || null;
  if (!perk) return { state, events: [], perk: null, synergy: prev.synergy || computeSynergyMultiplier(prev.ownedPerks) };
  const ownedPerks = (prev.ownedPerks || []).some((p) => p.id === perk.id)
    ? [...prev.ownedPerks]
    : [...(prev.ownedPerks || []), perk];
  const synergy = computeSynergyMultiplier(ownedPerks);
  return {
    state: {
      ...state,
      mechanics: {
        ...prev,
        ownedPerks,
        synergy,
        tacticalDraft: { ...(prev.tacticalDraft || {}), open: false, options: [] },
      },
    },
    events: [{ type: 'tactical_perk_selected', perk, synergy }],
    perk,
    synergy,
  };
}

export function createInstantBowlingRematchState(prevState) {
  if (!prevState) return createBowlingInningsState({});
  return createBowlingInningsState({
    overs: prevState.oversLimit,
    targetToDefend: prevState.targetRuns,
    pitchId: prevState.pitchId,
    playerTeamId: prevState.playerTeam?.id,
    opponentTeamId: prevState.opponentTeam?.id,
    userXIIds: prevState.userXIIds,
    difficulty: prevState.difficulty,
    seed: ((Number(prevState.seed) || 2026) + 17) >>> 0,
  });
}
