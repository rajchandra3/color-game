import {
  WCL_PITCH_TYPES,
  WCL_PITCH_LIST,
  getCricketPitch,
  WCL_2021_SQUADS,
  getTeamSquad,
  getDefaultPlayingXI,
  resolvePlayingXI,
  computeTeamRatings,
  getWicketsForOvers,
  getAllowedOversForMode,
  simulateFirstInningsTarget,
} from './worldCricketSquads.js';
import {
  evaluateDrsReview,
  generateCricketCommentary,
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
  rollPickOneOfThree,
  computeSynergyMultiplier,
  evaluateToolUnlocks,
  HARD_COUNTER_TYPES,
  HARD_COUNTER_META,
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

export {
  WCL_PITCH_TYPES,
  WCL_PITCH_LIST,
  getCricketPitch,
  WCL_2021_SQUADS,
  getTeamSquad,
  getDefaultPlayingXI,
  resolvePlayingXI,
  computeTeamRatings,
  getWicketsForOvers,
  getAllowedOversForMode,
  simulateFirstInningsTarget,
};

export const PITCH_LENGTH_M = 20.12;
export const BATTER_STUMPS_Z = 10.06;
export const BOWLER_STUMPS_Z = -10.06;
export const BATTER_CREASE_Z = 8.84;
export const BOWLER_CREASE_Z = -8.84;
export const BAT_CONTACT_Z = 8.4;
export const BOWLER_RELEASE_Z = -8.95;
export const BOWLER_RELEASE_Y = 2.08;
export const BOWLER_RUNUP_START_Z = -16.2;
export const BOUNDARY_RADIUS_M = 68;
export const INNER_CIRCLE_RADIUS_M = 27.43;
export const BALL_RADIUS_M = 0.036;
export const STUMP_HEIGHT_M = 0.711;
export const STUMP_HALF_WIDTH_M = 0.1143;
export const GRAVITY_MPS2 = 9.81;

export const READY_BEAT_SEC = 1.85;
export const OVER_BREAK_DURATION_SEC = 4.2;
export const BATTER_WALK_IN_DURATION_SEC = 3.6;
export const RUNUP_DURATION_SEC = 1.05;
export const WICKET_DRAMATIC_BEAT_SEC = 1.15;
export const BOWLER_CELEBRATION_DURATION_SEC = 6.2;
export const WICKET_LIVE_CELEBRATION_DURATION_SEC = 5.4;
export const WICKET_REPLAY_WIPE_DURATION_SEC = 1.05;
export const WICKET_DELIVERY_REPLAY_DURATION_SEC = 5.6;
export const WICKET_LIVE_WIPE_DURATION_SEC = 1.05;
export const WICKET_BALL_RESULT_DURATION_SEC = 13.1;
export const WICKET_IMPACT_REPLAY_DURATION_SEC = 1.8;
export const WICKET_CELEBRATION_SHOWCASE_DURATION_SEC = 5.4;
export const WICKET_REPLAY_WINDOW_SEC = 8.5;
export const WICKET_REPLAY_SAMPLE_INTERVAL_SEC = 0.025;
export const WICKET_REPLAY_MAX_FRAMES = 320;
export const WICKET_REPLAY_IMPACT_SLOWMO_FACTOR = 0.45;
export const WICKET_SEQUENCE_STAGES = Object.freeze([
  'live_celebration',
  'replay_wipe_in',
  'delivery_replay',
  'live_wipe_out',
  'batter_walk_in',
]);
export const DRS_PROMPT_DURATION_SEC = 4.5;
export const DRS_REVIEW_DURATION_SEC = 4.8;
export const BALL_RESULT_DURATION_SEC = 3.8;
export const BALL_RESULT_FOUR_DURATION_SEC = 5.4;
export const BALL_RESULT_SIX_DURATION_SEC = 6.2;
export const BALL_RESULT_CELEBRATION_DURATION_SEC = 5.8;
export const BALL_RESULT_SNAPPY_DURATION_SEC = 3.2;
export const BOWLER_BACKUP_STUMPS_Z = -10.65;
export const BOWLER_FIELD_SPRINT_MPS = 6.8;
export const BOWLER_JOG_MARK_MPS = 4.6;
export const BOWLER_CATCH_REACH_M = 1.85;
export const BOWLER_GROUND_STOP_REACH_M = 1.85;
export const BAT_SWING_DURATION_SEC = 0.58;
export const SHADOW_SWING_DURATION_SEC = 0.46;
export const CHECK_SWING_DURATION_SEC = 0.24;
export const CATCHING_DURATION_SEC = 0.38;
export const CATCH_CELEBRATE_DURATION_SEC = 0.45;
export const PICKUP_DURATION_SEC = 0.38;
export const THROW_WINDUP_DURATION_SEC = 0.26;
export const THROW_FLIGHT_DURATION_SEC = 0.52;
export const RETURN_TO_KEEPER_DURATION_SEC = 0.68;
export const MAX_BALL_IN_PLAY_SEC = 9.0;
export const PRE_BOWL_FIELD_READY_MAX_WAIT_SEC = 6.0;
export const PRE_BOWL_FIELDER_HOME_TOLERANCE_M = 0.3;
export const MAX_AIRBORNE_CATCH_HEIGHT_M = 2.35;
export const MAX_FIELDER_PURSUIT_MPS = 7.5;
export const KEEPER_PACE_HOME_Z = 17.6;
export const KEEPER_SPIN_HOME_Z = 11.85;
export const CONTACT_SHOWCASE_DURATION_SEC = 0.55;
export const BOUNDARY_SHOWCASE_DURATION_SEC = 0.65;
export const FOLLOW_HOLD_DURATION_SEC = 0.35;
export const BOUNCER_DUCK_MIN_Y = 0.85;
export const BATTER_CREASE_MIN_X = -0.55;
export const BATTER_CREASE_MAX_X = 0.55;
export const BATTER_CREASE_STEP_X = 0.18;
export const BATTER_SHUFFLE_DURATION_SEC = 0.22;
export const BAT_REACH_MIDDLED_M = 0.24;
export const BAT_REACH_EDGED_M = 0.40;
export const BAT_DIRECTION_REACH_BIAS_M = 0.08;
export const BAT_AUTO_FOOTWORK_MAX_M = 0.12;

const FLIGHT_PLAYABILITY_SCALE = 0.63;
const AIR_DRAG_COEFF = 0.14;
const GRASS_ROLL_DRAG = 0.475;
const FIELDER_SPRINT_MPS = 7.3;
const FIELDER_JOG_BACK_MPS = 5.2;
const FIELDER_ACCEL_MPS2 = 13.5;
const FIELDER_DECEL_MPS2 = 16.0;
const FIELDER_MAX_TURN_RATE_RAD_S = 11.5;
const FIELDER_IDLE_TURN_RATE_RAD_S = 15.0;
const FIELDER_MOVE_FACING_THRESHOLD_MPS = 0.35;
const LATE_GOOD_GRACE_SEC = 0.108;
const SWEET_SPOT_WINDOW_SEC = 0.048;
const CONTACT_WINDOW_SEC = 0.165;
const EARLY_CHECK_SWING_THRESHOLD_SEC = 0.3;
const SKIP_BALL_RESULT_MIN_SEC = 0.35;
const SKIP_THROW_FLIGHT_MIN_SEC = 0.35;

export const WCL_MILESTONES = Object.freeze([25, 50, 100, 150, 200]);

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

export const WCL_DIFFICULTIES = Object.freeze({
  easy: Object.freeze({
    id: 'easy',
    label: 'Easy',
    subtitle: 'Club',
    timingScale: 1.24,
    paceOffsetKmh: -16,
    showTrajectoryHint: true,
    autoFootworkMaxM: 0.2,
    fielderSpeedScale: 0.86,
    bowlingAccuracy: 0.56,
    variationFrequency: 0.38,
    aiAdaptationStrength: 0.35,
    fielderReactionSec: 0.22,
    catchProbabilityScale: 0.72,
    shotVarianceDeg: 4.5,
    edgeRiskScale: 0.65,
    loftSixPowerScale: 1.0,
    goodLengthLoftPenalty: 0.96,
  }),
  medium: Object.freeze({
    id: 'medium',
    label: 'Medium',
    subtitle: 'International',
    timingScale: 0.94,
    paceOffsetKmh: 0,
    showTrajectoryHint: true,
    autoFootworkMaxM: 0.12,
    fielderSpeedScale: 1.0,
    bowlingAccuracy: 0.78,
    variationFrequency: 0.72,
    aiAdaptationStrength: 0.75,
    fielderReactionSec: 0.11,
    catchProbabilityScale: 0.9,
    shotVarianceDeg: 8.5,
    edgeRiskScale: 1.0,
    loftSixPowerScale: 0.89,
    goodLengthLoftPenalty: 0.8,
  }),
  hard: Object.freeze({
    id: 'hard',
    label: 'Hard',
    subtitle: 'Legend',
    timingScale: 0.68,
    paceOffsetKmh: 8,
    showTrajectoryHint: false,
    autoFootworkMaxM: 0.07,
    fielderSpeedScale: 1.15,
    bowlingAccuracy: 0.93,
    variationFrequency: 0.92,
    aiAdaptationStrength: 1.0,
    fielderReactionSec: 0.04,
    catchProbabilityScale: 0.98,
    shotVarianceDeg: 13.0,
    edgeRiskScale: 1.28,
    loftSixPowerScale: 0.84,
    goodLengthLoftPenalty: 0.78,
  }),
});

export const WCL_GUIDED_PRACTICE_BALLS = Object.freeze([
  Object.freeze({
    index: 0,
    id: 'straight_drive',
    label: 'Straight Drive',
    targetDirectionDeg: 0,
    loft: false,
    swipeHint: 'up',
    desktopKey: 'W / ↑',
    lineX: 0.0,
    pitchLength: 'full',
  }),
  Object.freeze({
    index: 1,
    id: 'cover_drive',
    label: 'Cover Drive',
    targetDirectionDeg: 42,
    loft: false,
    swipeHint: 'right',
    desktopKey: 'D / →',
    lineX: 0.34,
    pitchLength: 'full',
  }),
  Object.freeze({
    index: 2,
    id: 'lofted_six',
    label: 'Lofted Six',
    targetDirectionDeg: -36,
    loft: true,
    swipeHint: 'left',
    desktopKey: 'Space + A / ←',
    lineX: -0.14,
    pitchLength: 'full',
  }),
]);

const GUIDED_PRACTICE_SLOW_MO_FACTOR = 0.52;
const GUIDED_PRACTICE_CUE_START = 0.56;
const GUIDED_PRACTICE_CUE_END = 1.05;
const GUIDED_PRACTICE_PACE_KMH = 112;

/**
 * Computes a smoothstep time-dilation factor for non-interactive glory moments
 * (e.g., towering six launches and clean-bowled stump shatters).
 */
export function computeGlorySlowMoFactor(
  elapsedSec = 0,
  durationSec = 0.52,
  minScale = 0.24,
  endScale = 1.0
) {
  const dur = Number(durationSec);
  if (!Number.isFinite(dur) || dur <= 0) return Number(endScale) || 1.0;
  const elapsed = Math.max(0, Number(elapsedSec) || 0);
  const u = Math.min(1, elapsed / dur);
  const s = u * u * (3 - 2 * u);
  return minScale + (endScale - minScale) * s;
}

export const WCL_MODES = Object.freeze({
  blitz: Object.freeze({
    id: 'blitz',
    key: 'blitz',
    label: 'Target Blitz',
    shortLabel: 'Blitz',
    description: 'Quick target chase — configure overs, pitch & Playing XI',
    defaultOvers: 2,
    allowedOvers: Object.freeze([2, 3, 5, 10]),
    hasTarget: true,
    stageCount: 1,
  }),
  world_cup: Object.freeze({
    id: 'world_cup',
    key: 'world_cup',
    label: '2021 World Cup',
    shortLabel: 'World Cup',
    description: '5-match knockout World Cup chase with 2021 squads',
    defaultOvers: 5,
    allowedOvers: Object.freeze([2, 5, 10, 20]),
    hasTarget: true,
    stageCount: 5,
  }),
  test_series: Object.freeze({
    id: 'test_series',
    key: 'test_series',
    label: 'Test Series',
    shortLabel: 'Test',
    description: '3-match Test Series chase — patient red-ball swing & spin',
    defaultOvers: 5,
    allowedOvers: Object.freeze([5, 10, 15, 20]),
    hasTarget: true,
    stageCount: 3,
  }),
});

export const WCL_TEAMS = Object.freeze([
  Object.freeze({
    id: 'ind',
    code: 'IND',
    name: 'India',
    primaryHex: '#1b5fd1',
    accentHex: '#f58220',
    specialty: 'Balanced Strokeplay',
  }),
  Object.freeze({
    id: 'aus',
    code: 'AUS',
    name: 'Australia',
    primaryHex: '#d4a017',
    accentHex: '#146b3a',
    specialty: 'Express Pace',
  }),
  Object.freeze({
    id: 'eng',
    code: 'ENG',
    name: 'England',
    primaryHex: '#1c3b7a',
    accentHex: '#c82333',
    specialty: 'Late Swing',
  }),
  Object.freeze({
    id: 'rsa',
    code: 'RSA',
    name: 'South Africa',
    primaryHex: '#126b3f',
    accentHex: '#e5b82e',
    specialty: 'Steep Bounce',
  }),
  Object.freeze({
    id: 'nzl',
    code: 'NZL',
    name: 'New Zealand',
    primaryHex: '#1d2229',
    accentHex: '#c0c7d1',
    specialty: 'Seam Movement',
  }),
  Object.freeze({
    id: 'pak',
    code: 'PAK',
    name: 'Pakistan',
    primaryHex: '#0f5d32',
    accentHex: '#94d14f',
    specialty: 'Reverse Swing',
  }),
  Object.freeze({
    id: 'win',
    code: 'WIN',
    name: 'West Indies',
    primaryHex: '#6c162b',
    accentHex: '#e3b341',
    specialty: 'Power Pace',
  }),
  Object.freeze({
    id: 'srl',
    code: 'SRL',
    name: 'Sri Lanka',
    primaryHex: '#14388a',
    accentHex: '#eab308',
    specialty: 'Mystery Spin',
  }),
]);

export const WCL_LEAGUE_STAGES = Object.freeze([
  Object.freeze({
    index: 0,
    id: 'qualifier',
    name: 'Qualifier',
    shortName: 'Qualifier',
    targetRuns: 18,
    maxBalls: 12,
    maxWickets: 3,
    difficulty: 1,
    opponentOffset: 1,
    attackMix: Object.freeze(['swing', 'off_spin', 'express_pace']),
  }),
  Object.freeze({
    index: 1,
    id: 'quarter_final',
    name: 'Quarter-Final',
    shortName: 'QF',
    targetRuns: 24,
    maxBalls: 12,
    maxWickets: 3,
    difficulty: 2,
    opponentOffset: 2,
    attackMix: Object.freeze(['express_pace', 'swing', 'off_spin']),
  }),
  Object.freeze({
    index: 2,
    id: 'semi_final',
    name: 'Semi-Final',
    shortName: 'SF',
    targetRuns: 30,
    maxBalls: 12,
    maxWickets: 3,
    difficulty: 3,
    opponentOffset: 3,
    attackMix: Object.freeze(['express_pace', 'leg_spin', 'swing']),
  }),
  Object.freeze({
    index: 3,
    id: 'final',
    name: 'Final',
    shortName: 'Final',
    targetRuns: 36,
    maxBalls: 12,
    maxWickets: 3,
    difficulty: 4,
    opponentOffset: 4,
    attackMix: Object.freeze(['express_pace', 'swing', 'leg_spin', 'off_spin']),
  }),
  Object.freeze({
    index: 4,
    id: 'champions_cup',
    name: 'Champions Cup',
    shortName: 'Cup',
    targetRuns: 42,
    maxBalls: 12,
    maxWickets: 3,
    difficulty: 5,
    opponentOffset: 5,
    attackMix: Object.freeze(['express_pace', 'leg_spin', 'swing', 'off_spin']),
  }),
]);

export const WCL_TEST_STAGES = Object.freeze([
  Object.freeze({
    index: 0,
    id: 'test_1',
    name: '1st Test',
    shortName: '1st Test',
    difficulty: 2,
    opponentOffset: 1,
    attackMix: Object.freeze(['swing', 'express_pace', 'off_spin']),
  }),
  Object.freeze({
    index: 1,
    id: 'test_2',
    name: '2nd Test',
    shortName: '2nd Test',
    difficulty: 3,
    opponentOffset: 1,
    attackMix: Object.freeze(['swing', 'off_spin', 'express_pace', 'leg_spin']),
  }),
  Object.freeze({
    index: 2,
    id: 'test_3',
    name: '3rd Test',
    shortName: '3rd Test',
    difficulty: 4,
    opponentOffset: 1,
    attackMix: Object.freeze(['express_pace', 'swing', 'leg_spin', 'off_spin']),
  }),
]);

export const BOWLER_STYLES = Object.freeze({
  express_pace: Object.freeze({
    id: 'express_pace',
    label: 'Express Pace',
    shortLabel: 'Pace',
    minKmh: 138,
    maxKmh: 152,
    releaseHeight: 2.12,
    releaseX: 0.34,
    swingStrength: 0.32,
    spinStrength: 0.22,
    restitution: 0.62,
    bounceLift: 1.05,
    isSpin: false,
    lengths: Object.freeze(['yorker', 'good', 'short', 'full']),
  }),
  swing: Object.freeze({
    id: 'swing',
    label: 'Swing',
    shortLabel: 'Swing',
    minKmh: 126,
    maxKmh: 138,
    releaseHeight: BOWLER_RELEASE_Y,
    releaseX: 0.38,
    swingStrength: 1.65,
    spinStrength: 0.32,
    restitution: 0.56,
    bounceLift: 0.96,
    isSpin: false,
    lengths: Object.freeze(['full', 'good', 'yorker']),
  }),
  off_spin: Object.freeze({
    id: 'off_spin',
    label: 'Off Spin',
    shortLabel: 'Off Spin',
    minKmh: 82,
    maxKmh: 94,
    releaseHeight: 2.16,
    releaseX: 0.28,
    swingStrength: 0.18,
    spinStrength: 1.55,
    restitution: 0.58,
    bounceLift: 1.08,
    isSpin: true,
    lengths: Object.freeze(['good', 'full', 'short']),
  }),
  leg_spin: Object.freeze({
    id: 'leg_spin',
    label: 'Leg Spin',
    shortLabel: 'Leg Spin',
    minKmh: 78,
    maxKmh: 90,
    releaseHeight: 2.18,
    releaseX: 0.26,
    swingStrength: 0.22,
    spinStrength: 1.75,
    restitution: 0.6,
    bounceLift: 1.12,
    isSpin: true,
    lengths: Object.freeze(['good', 'full', 'short']),
  }),
});

const BOWLER_STYLE_KEYS = Object.freeze(Object.keys(BOWLER_STYLES));

export const WCL_FIELD_PRESETS = Object.freeze({
  attacking: Object.freeze({
    id: 'attacking',
    label: 'Attacking Ring',
    shortLabel: 'Attacking',
    fielders: Object.freeze([
      Object.freeze({ id: 'f1', role: 'First Slip', x: 2.15, z: 16.2 }),
      Object.freeze({ id: 'f2', role: 'Second Slip', x: 3.45, z: 15.6 }),
      Object.freeze({ id: 'f3', role: 'Cover', x: 22.0, z: -10.5 }),
      Object.freeze({ id: 'f4', role: 'Mid-Off', x: 11.5, z: -22.5 }),
      Object.freeze({ id: 'f5', role: 'Mid-On', x: -11.5, z: -22.5 }),
      Object.freeze({ id: 'f6', role: 'Mid-Wicket', x: -22.5, z: -9.5 }),
      Object.freeze({ id: 'f7', role: 'Square Leg', x: -23.0, z: 6.5 }),
      Object.freeze({ id: 'f8', role: 'Point', x: 23.0, z: 6.0 }),
      Object.freeze({ id: 'f9', role: 'Deep Mid-Wicket', x: -46.0, z: -30.0 }),
    ]),
  }),
  balanced: Object.freeze({
    id: 'balanced',
    label: 'Balanced',
    shortLabel: 'Balanced',
    fielders: Object.freeze([
      Object.freeze({ id: 'f1', role: 'First Slip', x: 2.25, z: 16.0 }),
      Object.freeze({ id: 'f2', role: 'Point', x: 24.5, z: 5.5 }),
      Object.freeze({ id: 'f3', role: 'Extra Cover', x: 25.0, z: -15.0 }),
      Object.freeze({ id: 'f4', role: 'Long-Off', x: 20.0, z: -55.0 }),
      Object.freeze({ id: 'f5', role: 'Mid-On', x: -13.0, z: -24.0 }),
      Object.freeze({ id: 'f6', role: 'Long-On', x: -20.0, z: -55.0 }),
      Object.freeze({ id: 'f7', role: 'Square Leg', x: -24.5, z: 6.5 }),
      Object.freeze({ id: 'f8', role: 'Deep Fine Leg', x: -34.0, z: 42.0 }),
      Object.freeze({ id: 'f9', role: 'Deep Mid-Wicket', x: -46.0, z: -32.0 }),
    ]),
  }),
  spread: Object.freeze({
    id: 'spread',
    label: 'Boundary Spread',
    shortLabel: 'Spread',
    fielders: Object.freeze([
      Object.freeze({ id: 'f1', role: 'Third Man', x: 36.0, z: 44.0 }),
      Object.freeze({ id: 'f2', role: 'Deep Point', x: 54.0, z: 8.0 }),
      Object.freeze({ id: 'f3', role: 'Deep Cover', x: 47.0, z: -34.0 }),
      Object.freeze({ id: 'f4', role: 'Long-Off', x: 21.0, z: -56.0 }),
      Object.freeze({ id: 'f5', role: 'Long-On', x: -21.0, z: -56.0 }),
      Object.freeze({ id: 'f6', role: 'Deep Mid-Wicket', x: -46.0, z: -33.0 }),
      Object.freeze({ id: 'f7', role: 'Deep Square Leg', x: -53.0, z: 10.0 }),
      Object.freeze({ id: 'f8', role: 'Fine Leg', x: -36.0, z: 43.0 }),
      Object.freeze({ id: 'f9', role: 'Mid-Off', x: 13.0, z: -23.5 }),
    ]),
  }),
  spin_ring: Object.freeze({
    id: 'spin_ring',
    label: 'Spin Catching',
    shortLabel: 'Spin Ring',
    fielders: Object.freeze([
      Object.freeze({ id: 'f1', role: 'First Slip', x: 1.85, z: 12.2 }),
      Object.freeze({ id: 'f2', role: 'Short Cover', x: 16.5, z: -4.0 }),
      Object.freeze({ id: 'f3', role: 'Extra Cover', x: 25.0, z: -15.5 }),
      Object.freeze({ id: 'f4', role: 'Long-Off', x: 19.0, z: -54.0 }),
      Object.freeze({ id: 'f5', role: 'Long-On', x: -19.0, z: -54.0 }),
      Object.freeze({ id: 'f6', role: 'Short Leg', x: -11.0, z: 8.5 }),
      Object.freeze({ id: 'f7', role: 'Square Leg', x: -24.0, z: 5.5 }),
      Object.freeze({ id: 'f8', role: 'Deep Cover', x: 46.0, z: -32.0 }),
      Object.freeze({ id: 'f9', role: 'Deep Mid-Wicket', x: -45.0, z: -32.0 }),
    ]),
  }),
  off_side_pack: Object.freeze({
    id: 'off_side_pack',
    label: 'Off-Side Pack',
    shortLabel: 'Off Pack',
    fielders: Object.freeze([
      Object.freeze({ id: 'f1', role: 'Third Man', x: 38.0, z: 42.0 }),
      Object.freeze({ id: 'f2', role: 'Point', x: 22.0, z: 6.5 }),
      Object.freeze({ id: 'f3', role: 'Deep Point', x: 55.0, z: 4.0 }),
      Object.freeze({ id: 'f4', role: 'Cover', x: 21.5, z: -11.5 }),
      Object.freeze({ id: 'f5', role: 'Deep Cover', x: 48.0, z: -30.0 }),
      Object.freeze({ id: 'f6', role: 'Long-Off', x: 22.0, z: -56.0 }),
      Object.freeze({ id: 'f7', role: 'Mid-Off', x: 12.0, z: -24.0 }),
      Object.freeze({ id: 'f8', role: 'Mid-On', x: -13.0, z: -25.0 }),
      Object.freeze({ id: 'f9', role: 'Deep Mid-Wicket', x: -46.0, z: -30.0 }),
    ]),
  }),
  death_protect: Object.freeze({
    id: 'death_protect',
    label: 'Death Protection',
    shortLabel: 'Death Field',
    fielders: Object.freeze([
      Object.freeze({ id: 'f1', role: 'Third Man', x: 34.0, z: 45.0 }),
      Object.freeze({ id: 'f2', role: 'Deep Point', x: 56.0, z: 5.0 }),
      Object.freeze({ id: 'f3', role: 'Deep Cover', x: 48.0, z: -34.0 }),
      Object.freeze({ id: 'f4', role: 'Long-Off', x: 20.0, z: -58.0 }),
      Object.freeze({ id: 'f5', role: 'Long-On', x: -20.0, z: -58.0 }),
      Object.freeze({ id: 'f6', role: 'Deep Mid-Wicket', x: -48.0, z: -34.0 }),
      Object.freeze({ id: 'f7', role: 'Deep Square Leg', x: -55.0, z: 8.0 }),
      Object.freeze({ id: 'f8', role: 'Fine Leg', x: -34.0, z: 45.0 }),
      Object.freeze({ id: 'f9', role: 'Short Cover', x: 17.5, z: -14.0 }),
    ]),
  }),
});

const LENGTH_Z_RANGES = Object.freeze({
  yorker: Object.freeze([6.95, 7.65]),
  full: Object.freeze([5.05, 6.6]),
  half_volley: Object.freeze([4.1, 5.0]),
  good: Object.freeze([2.1, 4.05]),
  back_of_length: Object.freeze([0.45, 2.05]),
  short: Object.freeze([-1.3, 0.4]),
});

const SUB_LENGTH_TO_CANONICAL = Object.freeze({
  yorker: 'yorker',
  full: 'full',
  half_volley: 'full',
  good: 'good',
  back_of_length: 'good',
  short: 'short',
});

export const WCL_DELIVERY_VARIATIONS = Object.freeze({
  express_pace: Object.freeze([
    Object.freeze({ id: 'yorker', label: 'Yorker', subLength: 'yorker', line: 'middle', speedDelta: 0, deathWeight: 4, closeWeight: 4 }),
    Object.freeze({ id: 'wide_yorker', label: 'Wide Yorker', subLength: 'yorker', line: 'off', speedDelta: -2, wideTesting: true, deathWeight: 4, closeWeight: 3 }),
    Object.freeze({ id: 'good_seam', label: 'Good Length Seam', subLength: 'good', line: 'off', speedDelta: 0, newBatterWeight: 4, deathWeight: 2, closeWeight: 3 }),
    Object.freeze({ id: 'hard_length', label: 'Hard Length', subLength: 'back_of_length', line: 'off', speedDelta: 2, deathWeight: 2, closeWeight: 3 }),
    Object.freeze({ id: 'outswinger', label: 'Outswinger', subLength: 'full', line: 'off', speedDelta: -2, swingDir: 1, newBatterWeight: 4 }),
    Object.freeze({ id: 'inswinger', label: 'Inswinger', subLength: 'full', line: 'middle', speedDelta: -1, swingDir: -1, newBatterWeight: 3, deathWeight: 2 }),
    Object.freeze({ id: 'off_cutter', label: 'Off-Cutter', subLength: 'good', line: 'off', speedDelta: -18, spinDir: -1, deathWeight: 4, closeWeight: 3 }),
    Object.freeze({ id: 'slower_ball', label: 'Slower Ball', subLength: 'back_of_length', line: 'off', speedDelta: -26, deathWeight: 4, closeWeight: 3 }),
    Object.freeze({ id: 'bouncer', label: 'Bouncer', subLength: 'short', line: 'middle', speedDelta: 3, isShort: true, newBatterWeight: 0.5 }),
  ]),
  swing: Object.freeze([
    Object.freeze({ id: 'outswinger', label: 'Outswinger', subLength: 'full', line: 'off', speedDelta: 0, swingDir: 1, newBatterWeight: 5 }),
    Object.freeze({ id: 'inswinger', label: 'Inswinger', subLength: 'full', line: 'middle', speedDelta: 0, swingDir: -1, newBatterWeight: 4, deathWeight: 2 }),
    Object.freeze({ id: 'half_volley_swing', label: 'Half-Volley Swing', subLength: 'half_volley', line: 'off', speedDelta: -1, swingDir: 1 }),
    Object.freeze({ id: 'wobble_seam', label: 'Wobble Seam', subLength: 'good', line: 'off', speedDelta: 1, newBatterWeight: 4, closeWeight: 3 }),
    Object.freeze({ id: 'yorker', label: 'Toe-Crusher Yorker', subLength: 'yorker', line: 'middle', speedDelta: 2, deathWeight: 4, closeWeight: 4 }),
    Object.freeze({ id: 'hard_length', label: 'Back-of-a-Length', subLength: 'back_of_length', line: 'off', speedDelta: -1, closeWeight: 3 }),
    Object.freeze({ id: 'knuckle_slower', label: 'Knuckle Slower Ball', subLength: 'good', line: 'off', speedDelta: -24, deathWeight: 4, closeWeight: 3 }),
    Object.freeze({ id: 'leg_cutter', label: 'Leg-Cutter', subLength: 'back_of_length', line: 'leg', speedDelta: -16, spinDir: 1, deathWeight: 3 }),
    Object.freeze({ id: 'short_surprise', label: 'Short Ball', subLength: 'short', line: 'off', speedDelta: -2, isShort: true, newBatterWeight: 0.5 }),
  ]),
  off_spin: Object.freeze([
    Object.freeze({ id: 'off_break', label: 'Off Break', subLength: 'good', line: 'off', speedDelta: 0, spinDir: -1, newBatterWeight: 3, closeWeight: 3 }),
    Object.freeze({ id: 'arm_ball', label: 'Arm Ball', subLength: 'good', line: 'middle', speedDelta: 5, spinDir: 0, newBatterWeight: 4, deathWeight: 2 }),
    Object.freeze({ id: 'top_spinner', label: 'Top Spinner', subLength: 'full', line: 'middle', speedDelta: 2, spinDir: 0, closeWeight: 2 }),
    Object.freeze({ id: 'slider', label: 'Slider', subLength: 'back_of_length', line: 'off', speedDelta: 6, spinDir: -1, deathWeight: 3, closeWeight: 3 }),
    Object.freeze({ id: 'doosra', label: 'Doosra', subLength: 'good', line: 'middle', speedDelta: -3, spinDir: 1, closeWeight: 3 }),
    Object.freeze({ id: 'flighted_loop', label: 'Flighted Loop', subLength: 'full', line: 'off', speedDelta: -8, spinDir: -1 }),
    Object.freeze({ id: 'yorker_flat', label: 'Flat Yorker', subLength: 'yorker', line: 'middle', speedDelta: 8, spinDir: 0, deathWeight: 4 }),
  ]),
  leg_spin: Object.freeze([
    Object.freeze({ id: 'leg_break', label: 'Leg Break', subLength: 'good', line: 'middle', speedDelta: 0, spinDir: 1, newBatterWeight: 3, closeWeight: 3 }),
    Object.freeze({ id: 'googly', label: 'Googly', subLength: 'good', line: 'off', speedDelta: -2, spinDir: -1, isGoogly: true, newBatterWeight: 4, deathWeight: 3, closeWeight: 4 }),
    Object.freeze({ id: 'flipper', label: 'Flipper', subLength: 'full', line: 'middle', speedDelta: 8, spinDir: 0, deathWeight: 4, closeWeight: 3 }),
    Object.freeze({ id: 'top_spinner', label: 'Top Spinner', subLength: 'good', line: 'middle', speedDelta: 3, spinDir: 0, closeWeight: 2 }),
    Object.freeze({ id: 'slider', label: 'Slider', subLength: 'back_of_length', line: 'leg', speedDelta: 7, spinDir: 1, deathWeight: 2 }),
    Object.freeze({ id: 'flighted_loop', label: 'Flighted Loop', subLength: 'half_volley', line: 'off', speedDelta: -8, spinDir: 1 }),
  ]),
});

const LINE_X_RANGES = Object.freeze({
  off: Object.freeze([0.1, 0.2]),
  middle: Object.freeze([-0.1, 0.1]),
  leg: Object.freeze([-0.2, -0.1]),
});

const STYLE_SPEED_COMPRESSION = Object.freeze({
  express_pace: Object.freeze({ minKmh: 104, kneeKmh: 152, slope: 0.38, maxKmh: 160 }),
  swing: Object.freeze({ minKmh: 96, kneeKmh: 139, slope: 0.38, maxKmh: 146 }),
  off_spin: Object.freeze({ minKmh: 66, kneeKmh: 97, slope: 0.4, maxKmh: 105 }),
  leg_spin: Object.freeze({ minKmh: 64, kneeKmh: 94, slope: 0.4, maxKmh: 102 }),
});

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function pointToSegmentDist2D(ax, az, bx, bz, px, pz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq <= 1e-8) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function round2(val) {
  return Math.round(val * 100) / 100;
}

function round3(val) {
  return Math.round(val * 1000) / 1000;
}

function stepToward(current, target, rate, dt) {
  const alpha = clamp(rate * dt, 0, 1);
  return current + (target - current) * alpha;
}

function decTimer(val, dt) {
  const next = (Number(val) || 0) - dt;
  return next <= 0 ? 0 : Math.round(next * 10000) / 10000;
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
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
    if (Number.isFinite(val)) {
      return clamp(val, 0, 0.999999999);
    }
    return 0.5;
  }
  rngCtx.seed = nextSeededInt(rngCtx.seed);
  return floatFromSeedInt(rngCtx.seed);
}

function randRange(min, max, rngCtx, customRng) {
  return min + (max - min) * drawRand(rngCtx, customRng);
}

function pickFrom(list, rngCtx, customRng) {
  const idx = Math.floor(drawRand(rngCtx, customRng) * list.length);
  return list[clamp(idx, 0, list.length - 1)];
}

export function getCricketMode(mode = 'blitz') {
  if (mode === 'league') return WCL_MODES.world_cup;
  return WCL_MODES[mode] || WCL_MODES.blitz;
}

export function getCricketDifficulty(id = 'medium') {
  return WCL_DIFFICULTIES[id] || WCL_DIFFICULTIES.medium;
}

export function getCricketTeam(teamId = 'ind') {
  return WCL_TEAMS.find((t) => t.id === teamId) || WCL_TEAMS[0];
}

export function getOpponentTeam(playerTeamId = 'ind', offset = 1) {
  const playerIdx = Math.max(0, WCL_TEAMS.findIndex((t) => t.id === playerTeamId));
  const safeOffset = Math.max(1, Math.floor(Number(offset) || 1));
  const step = ((safeOffset - 1) % (WCL_TEAMS.length - 1)) + 1;
  return WCL_TEAMS[(playerIdx + step) % WCL_TEAMS.length];
}

export function formatOvers(ballsBowled = 0) {
  const safeBalls = Math.max(0, Math.floor(Number(ballsBowled) || 0));
  const overs = Math.floor(safeBalls / 6);
  const rem = safeBalls % 6;
  return `${overs}.${rem}`;
}

export function computeStrikeRate(runs = 0, ballsBowled = 0) {
  const safeBalls = Math.max(0, Math.floor(Number(ballsBowled) || 0));
  if (safeBalls === 0) return 0;
  return Math.round((Math.max(0, Number(runs) || 0) / safeBalls) * 1000) / 10;
}

export function createIntactStumpDebris() {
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

function computeMatchEscalation(state) {
  const oversFactor = clamp((state?.ballsBowled || 0) / 18, 0, 1);
  const runsFactor = clamp((state?.runs || 0) / 48, 0, 1);
  const stageFactor = (state?.mode === 'world_cup' || state?.mode === 'test_series')
    ? clamp(((state?.leagueStage?.difficulty || 1) - 1) / 4, 0, 1)
    : 0;
  const escalationFactor = round2(clamp(oversFactor * 0.45 + runsFactor * 0.35 + stageFactor * 0.45, 0, 1));
  return {
    escalationFactor,
    speedBoostKmh: round2(escalationFactor * 9),
    movementScale: round2(1 + escalationFactor * 0.32),
  };
}

function computeTensionLevel({ closeChase, hatTrickBall, ballsRemaining, runsNeeded, wickets, maxWickets }) {
  let tension = 0.08;
  if (ballsRemaining !== null && ballsRemaining > 0 && ballsRemaining <= 6) {
    tension = Math.max(tension, 0.45 + ((6 - ballsRemaining) / 6) * 0.25);
  }
  if (closeChase) {
    const urgency = clamp(1 - Math.max(0, ballsRemaining - 1) / 6, 0, 1);
    const reqRatePressure = clamp((runsNeeded / Math.max(1, ballsRemaining)) / 6, 0.2, 1);
    tension = Math.max(tension, clamp(0.62 + urgency * 0.22 + reqRatePressure * 0.16, 0.65, 1));
  }
  if (hatTrickBall) {
    tension = Math.max(tension, 0.88);
  }
  if (maxWickets > 0 && wickets === maxWickets - 1) {
    tension = Math.max(tension, 0.55);
  }
  return round2(clamp(tension, 0, 1));
}

function computeDramaBannerLabel({
  milestoneActive,
  hatTrickBall,
  closeChase,
  runsNeeded,
  ballsRemaining,
  onFire,
  boundaryStreak,
}) {
  if (milestoneActive === 150) return 'One Fifty — 150 Runs';
  if (milestoneActive === 100) return 'Century — 100 Runs';
  if (milestoneActive === 50) return 'Fifty — 50 Runs';
  if (hatTrickBall) return 'Hat-Trick Ball';
  if (closeChase) return `Need ${runsNeeded} off ${ballsRemaining}`;
  if (onFire) return `On Fire · ${boundaryStreak} Boundaries`;
  return null;
}

function computeCrowdMood({
  isVictory,
  isLoss,
  isWicket,
  isSix,
  milestoneActive,
  onFire,
  isBoundary4,
  runsScored,
  closeChase,
  hatTrickBall,
}) {
  if (isVictory) return 'celebrate';
  if (isLoss || isWicket) return 'sad';
  if (isSix || milestoneActive != null || onFire) return 'celebrate';
  if (isBoundary4 || (runsScored >= 2 && runsScored <= 3)) return 'cheer';
  if (closeChase || hatTrickBall) return 'tense';
  return 'calm';
}

function createInitialDramaState({ targetRuns = null, maxBalls = null, wickets = 0, maxWickets = 3 } = {}) {
  const closeChase = Boolean(
    targetRuns != null
    && targetRuns > 0
    && targetRuns <= 18
    && maxBalls != null
    && maxBalls > 0
    && maxBalls <= 6
  );
  const tensionLevel = computeTensionLevel({
    closeChase,
    hatTrickBall: false,
    ballsRemaining: maxBalls,
    runsNeeded: targetRuns,
    wickets,
    maxWickets,
  });
  return {
    boundaryStreak: 0,
    onFire: false,
    wicketStreak: 0,
    hatTrickBall: false,
    closeChase,
    runsNeeded: targetRuns,
    ballsRemaining: maxBalls,
    tensionLevel,
    crowdExcitement: 0.25,
    crowdMood: computeCrowdMood({ closeChase }),
    milestoneActive: null,
    fireworksId: 0,
    crowdWaveId: 0,
    bannerLabel: computeDramaBannerLabel({
      milestoneActive: null,
      hatTrickBall: false,
      closeChase,
      runsNeeded: targetRuns,
      ballsRemaining: maxBalls,
      onFire: false,
      boundaryStreak: 0,
    }),
  };
}

function ensureDramaState(state) {
  if (state.drama) return state.drama;
  return createInitialDramaState({
    targetRuns: state.targetRuns,
    maxBalls: state.maxBalls,
    wickets: state.wickets,
    maxWickets: state.maxWickets,
  });
}

function refreshDramaForNextDelivery(state) {
  const prev = ensureDramaState(state);
  const boundaryStreak = state.streakBoundaries || 0;
  const onFire = boundaryStreak >= 3;
  const wicketStreak = prev.wicketStreak || 0;
  const hatTrickBall = wicketStreak >= 2;
  const runsNeeded = state.targetRuns !== null ? Math.max(0, state.targetRuns - state.runs) : null;
  const ballsRemaining = state.maxBalls !== null ? Math.max(0, state.maxBalls - state.ballsBowled) : null;
  const closeChase = Boolean(
    state.targetRuns != null
    && runsNeeded > 0
    && runsNeeded <= 18
    && ballsRemaining > 0
    && ballsRemaining <= 6
  );
  const tensionLevel = computeTensionLevel({
    closeChase,
    hatTrickBall,
    ballsRemaining,
    runsNeeded,
    wickets: state.wickets,
    maxWickets: state.maxWickets,
  });
  const crowdExcitement = round2(clamp(Math.max(0.22, (prev.crowdExcitement ?? 0.25) * 0.78), 0.22, 1));
  return {
    ...prev,
    boundaryStreak,
    onFire,
    wicketStreak,
    hatTrickBall,
    closeChase,
    runsNeeded,
    ballsRemaining,
    tensionLevel,
    crowdExcitement,
    crowdMood: computeCrowdMood({ onFire, closeChase, hatTrickBall }),
    milestoneActive: null,
    bannerLabel: computeDramaBannerLabel({
      milestoneActive: null,
      hatTrickBall,
      closeChase,
      runsNeeded,
      ballsRemaining,
      onFire,
      boundaryStreak,
    }),
  };
}

const LOFT_SHOT_NAME_RE = /loft|slog|hook|helicopter|switch hit|upper cut|dilscoop/i;

export function computeMatchSituation(state) {
  const targetRuns = state?.targetRuns !== null && state?.targetRuns !== undefined
    ? Number(state.targetRuns)
    : null;
  const maxBalls = state?.maxBalls !== null && state?.maxBalls !== undefined
    ? Number(state.maxBalls)
    : null;
  const runs = Math.max(0, Number(state?.runs) || 0);
  const ballsBowled = Math.max(0, Number(state?.ballsBowled) || 0);
  const runsNeeded = targetRuns !== null && Number.isFinite(targetRuns)
    ? Math.max(0, targetRuns - runs)
    : null;
  const ballsRemaining = maxBalls !== null && Number.isFinite(maxBalls)
    ? Math.max(0, maxBalls - ballsBowled)
    : null;
  const requiredRunRate = runsNeeded !== null && ballsRemaining !== null && ballsRemaining > 0
    ? round2((runsNeeded / ballsRemaining) * 6)
    : 0;

  let matchSituation = 'middle_overs';
  if (state?.isSuperOver) {
    matchSituation = 'super_over';
  } else if (state?.drama?.hatTrickBall) {
    matchSituation = 'hat_trick_ball';
  } else if (runsNeeded !== null && runsNeeded === 0) {
    matchSituation = 'chase_complete';
  } else if (ballsRemaining !== null && ballsRemaining > 0 && ballsRemaining <= 6) {
    matchSituation = 'final_over';
  } else if (runsNeeded !== null && ballsRemaining !== null && ballsRemaining > 0 && requiredRunRate >= 10) {
    matchSituation = 'death_chase';
  } else if (ballsRemaining !== null && ballsRemaining <= 12) {
    matchSituation = 'death_overs';
  } else if (runsNeeded !== null && ballsRemaining !== null && ballsRemaining > 0 && requiredRunRate >= 7.5) {
    matchSituation = 'close_chase';
  } else if (ballsBowled < 6) {
    matchSituation = 'powerplay';
  }

  return {
    matchSituation,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
  };
}

export function analyzeBatterTendencies(state) {
  const handedness = state?.activeBatterHandedness || resolveBatterHandedness(state?.activeBatter);
  const history = Array.isArray(state?.shotHistory) ? state.shotHistory : [];
  const recent = history.slice(-6);
  const last4 = history.slice(-4);
  const lastBall = history.length > 0 ? history[history.length - 1] : null;
  const lastWasBoundary = Boolean(lastBall && lastBall.runs >= 4);

  let offSideRuns = 0;
  let legSideRuns = 0;
  let straightRuns = 0;
  let offHits = 0;
  let legHits = 0;
  let straightHits = 0;
  let loftCount = 0;
  let recentBoundaryCount = 0;

  for (const shot of recent) {
    const dir = Number(shot?.dirDeg) || 0;
    const runs = Number(shot?.runs) || 0;
    if (dir >= 18) {
      offSideRuns += runs;
      offHits += 1;
    } else if (dir <= -18) {
      legSideRuns += runs;
      legHits += 1;
    } else {
      straightRuns += runs;
      straightHits += 1;
    }
    if (shot?.isSix || LOFT_SHOT_NAME_RE.test(String(shot?.shotName || ''))) {
      loftCount += 1;
    }
    if (runs >= 4) {
      recentBoundaryCount += 1;
    }
  }

  let dominantZone = 'balanced';
  if (offHits >= 2 && offSideRuns >= legSideRuns + 2 && offSideRuns >= straightRuns) {
    dominantZone = 'off';
  } else if (legHits >= 2 && legSideRuns >= offSideRuns + 2 && legSideRuns >= straightRuns) {
    dominantZone = 'leg';
  } else if (straightHits >= 2 && straightRuns >= offSideRuns + 2 && straightRuns >= legSideRuns + 2) {
    dominantZone = 'straight';
  }

  let lastZoneHits = 0;
  for (const shot of last4) {
    const dir = Number(shot?.dirDeg) || 0;
    if (
      (dominantZone === 'off' && dir >= 18)
      || (dominantZone === 'leg' && dir <= -18)
      || (dominantZone === 'straight' && Math.abs(dir) < 18)
    ) {
      lastZoneHits += 1;
    }
  }
  const repeatedShotName = last4.length >= 2
    && last4[last4.length - 1]?.shotName
    && last4[last4.length - 1].shotName === last4[last4.length - 2]?.shotName
    && !/defense|leave|play and miss/i.test(String(last4[last4.length - 1].shotName));
  const predictableShot = Boolean(lastZoneHits >= 2 || repeatedShotName);
  const loftBias = loftCount >= 2;

  const overHist = Array.isArray(state?.overHistory) ? state.overHistory : [];
  let consecutiveDots = 0;
  for (let i = overHist.length - 1; i >= 0; i -= 1) {
    if (overHist[i] === '•') {
      consecutiveDots += 1;
    } else {
      break;
    }
  }

  const strikerRow = Array.isArray(state?.scorecard) ? state.scorecard[state.strikerIndex ?? 0] : null;
  const batterBallsFaced = Number(strikerRow?.balls ?? state?.activeBatter?.balls ?? 0);
  const isNewBatter = batterBallsFaced <= 2;

  const battingAttrs = state?.activeBatter?.batting || null;
  const paceSkill = Number(battingAttrs?.paceSkill ?? battingAttrs?.overall ?? 78);
  const spinSkill = Number(battingAttrs?.spinSkill ?? battingAttrs?.overall ?? 78);
  const lastDeliveryWasShort = state?.delivery?.pitchSpot?.length === 'short';
  const lastTimingBad = state?.lastTimingFeedback?.grade === 'early'
    || state?.lastTimingFeedback?.grade === 'late'
    || state?.lastTimingFeedback?.grade === 'miss';
  const weakAgainstShort = Boolean((lastDeliveryWasShort && lastTimingBad) || paceSkill < 70);
  const weakAgainstSpin = spinSkill + 6 < paceSkill;
  const weakAgainstPace = paceSkill + 6 < spinSkill;

  const situation = computeMatchSituation(state);

  return {
    handedness,
    offSideRuns,
    legSideRuns,
    straightRuns,
    dominantZone,
    loftCount,
    loftBias,
    recentBoundaryCount,
    consecutiveDots,
    lastWasBoundary,
    predictableShot,
    isNewBatter,
    batterBallsFaced,
    weakAgainstShort,
    weakAgainstSpin,
    weakAgainstPace,
    ...situation,
  };
}

export function selectBowlerCelebration({
  dismissalType = 'bowled',
  bowlerStyle = 'express_pace',
  wicketStreak = 1,
  ballsBowled = 0,
  isDivingCatch = false,
  isCloseChase = false,
  variationIndex = null,
} = {}) {
  if (variationIndex !== null && variationIndex !== undefined && Number.isFinite(Number(variationIndex))) {
    const idx = Math.abs(Math.floor(Number(variationIndex))) % WCL_BOWLER_CELEBRATIONS.length;
    return WCL_BOWLER_CELEBRATIONS[idx];
  }
  const streak = Math.max(0, Math.floor(Number(wicketStreak) || 0));
  const ballIdx = Math.abs(Math.floor(Number(ballsBowled) || 0));

  if (streak >= 3) {
    if (ballIdx >= 6) {
      const hatTrickPool = ['chainsaw', 'knee_slide', 'star_jump', 'huddle_sky', 'roar', 'shush'];
      return hatTrickPool[ballIdx % hatTrickPool.length];
    }
    return bowlerStyle === 'express_pace' ? 'roar' : 'shush';
  }
  if (ballIdx >= 6) {
    if (dismissalType === 'bowled') {
      const bowledPool = bowlerStyle === 'express_pace'
        ? ['chainsaw', 'knee_slide', 'roar', 'airplane', 'star_jump', 'thigh_slap']
        : bowlerStyle === 'swing'
          ? ['fist_pump', 'sky_arms', 'knee_slide', 'salute', 'bow_crowd', 'chainsaw']
          : ['heart_hands', 'bow_crowd', 'airplane', 'salute', 'sky_arms', 'huddle_sky'];
      return bowledPool[(ballIdx + streak) % bowledPool.length];
    }
    if (dismissalType === 'lbw') {
      const lbwPool = isCloseChase
        ? ['roar', 'chainsaw', 'thigh_slap', 'star_jump', 'huddle_sky']
        : ['finger_point', 'sky_arms', 'thigh_slap', 'bow_crowd', 'huddle_sky'];
      return lbwPool[(ballIdx + streak) % lbwPool.length];
    }
    if (dismissalType === 'caught') {
      const caughtPool = isDivingCatch
        ? ['salute', 'star_jump', 'knee_slide', 'sky_arms', 'heart_hands', 'huddle_sky']
        : ['huddle_sky', 'sky_arms', 'heart_hands', 'fist_pump', 'airplane', 'shush', 'bow_crowd', 'thigh_slap'];
      return caughtPool[(ballIdx + streak) % caughtPool.length];
    }
  }
  if (dismissalType === 'bowled') {
    if (bowlerStyle === 'express_pace') {
      return streak >= 2 ? 'airplane' : 'roar';
    }
    if (bowlerStyle === 'swing') {
      return streak >= 2 ? 'salute' : 'fist_pump';
    }
    if (bowlerStyle === 'leg_spin') {
      return 'airplane';
    }
    if (bowlerStyle === 'off_spin') {
      return 'salute';
    }
  }
  if (dismissalType === 'lbw') {
    if (bowlerStyle === 'express_pace' || bowlerStyle === 'swing') {
      return isCloseChase ? 'roar' : 'finger_point';
    }
    return 'finger_point';
  }
  if (dismissalType === 'caught') {
    if (isDivingCatch) {
      return 'salute';
    }
    if (bowlerStyle === 'express_pace') {
      return 'fist_pump';
    }
    if (bowlerStyle === 'swing') {
      return ballIdx % 2 === 0 ? 'fist_pump' : 'airplane';
    }
    if (bowlerStyle === 'off_spin' || bowlerStyle === 'leg_spin') {
      return 'shush';
    }
  }
  return WCL_BOWLER_CELEBRATIONS[ballIdx % WCL_BOWLER_CELEBRATIONS.length];
}

function buildBatterReplayMeta(player, cardRow = null, index = 0, extra = {}) {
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

function resolveCelebrationPeakSpeed(style) {
  switch (style) {
    case 'airplane':
      return 6.5;
    case 'knee_slide':
      return 6.3;
    case 'chainsaw':
    case 'star_jump':
      return 6.2;
    case 'fist_pump':
    case 'roar':
    case 'sky_arms':
      return 6.1;
    case 'thigh_slap':
    case 'finger_point':
      return 5.7;
    case 'huddle_sky':
    case 'heart_hands':
      return 5.5;
    case 'bow_crowd':
    case 'salute':
    case 'shush':
    default:
      return 5.3;
  }
}

function startBowlerCelebrationRun(bowler, celebrationStyle, context = {}) {
  const base = bowler || { x: 0.34, y: 0, z: BOWLER_RELEASE_Z };
  const style = WCL_BOWLER_CELEBRATIONS.includes(celebrationStyle) ? celebrationStyle : 'fist_pump';
  const catcherX = context.catcherX !== null && context.catcherX !== undefined ? Number(context.catcherX) : NaN;
  const catcherZ = context.catcherZ !== null && context.catcherZ !== undefined ? Number(context.catcherZ) : NaN;
  const arcSign = Number.isFinite(catcherX) && Math.abs(catcherX) > 2.0
    ? (catcherX >= 0 ? 1 : -1)
    : (context.handedness === 'LHB' ? -1 : 1);
  const peakSpeed = resolveCelebrationPeakSpeed(style);
  const initSpeed = round2(clamp(Math.max(2.8, Number(base.speedMps ?? base.speed) || 3.0), 2.6, peakSpeed));
  const initFacing = round3(0.24 * arcSign);
  const vx = round3(Math.sin(initFacing) * initSpeed);
  const vz = round3(Math.cos(initFacing) * initSpeed);
  const baseRunPhase = Number.isFinite(Number(base.celebrationRunPhase))
    ? Number(base.celebrationRunPhase)
    : (Number(base.stridePhase) || 0);
  return {
    ...base,
    y: 0,
    vx,
    vz,
    facingRad: initFacing,
    speed: initSpeed,
    speedMps: initSpeed,
    celebrationRunPhase: round3(baseRunPhase),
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
    celebrationTimerSec: BOWLER_CELEBRATION_DURATION_SEC,
  };
}

function stepBowlerCelebrationRun(bowler, dt, nextCelebTimer) {
  const style = bowler.celebrationStyle || 'fist_pump';
  const arcSign = bowler.celebrationArcSign === -1 ? -1 : 1;
  const peakSpeed = Number(bowler.celebrationPeakSpeedMps) || resolveCelebrationPeakSpeed(style);
  const prevElapsed = Number(bowler.celebrationElapsedSec) || 0;
  const nextElapsed = round3(prevElapsed + dt);
  const curveProgress = clamp(nextElapsed / 1.9, 0, 1);
  const hasCatcherAnchor = bowler.celebrationTargetX !== null
    && bowler.celebrationTargetX !== undefined
    && bowler.celebrationTargetZ !== null
    && bowler.celebrationTargetZ !== undefined
    && Number.isFinite(Number(bowler.celebrationTargetX))
    && Number.isFinite(Number(bowler.celebrationTargetZ));
  const distToCatcher = hasCatcherAnchor
    ? Math.hypot(Number(bowler.celebrationTargetX) - (Number(bowler.x) || 0), Number(bowler.celebrationTargetZ) - (Number(bowler.z) || 0))
    : Infinity;
  const targetAngle = hasCatcherAnchor && distToCatcher > 2.4
    ? Math.atan2(
      Number(bowler.celebrationTargetX) - (Number(bowler.x) || 0),
      Number(bowler.celebrationTargetZ) - (Number(bowler.z) || 0)
    )
    : (0.32 + 1.14 * Math.pow(curveProgress, 0.8)) * arcSign;
  const prevFacing = Number.isFinite(Number(bowler.facingRad))
    ? Number(bowler.facingRad)
    : round3(0.24 * arcSign);
  const facingRad = rotateAngleToward(prevFacing, targetAngle, 7.2 * dt);
  const turnDelta = normalizeAngleRad(targetAngle - prevFacing);
  const bankAngleRad = round3(clamp(turnDelta * 0.45, -0.24, 0.24));

  const rawPrevSpeed = Number(bowler.speedMps ?? bowler.speed);
  const prevSpeed = Number.isFinite(rawPrevSpeed) && rawPrevSpeed > 0 ? rawPrevSpeed : 2.8;
  let desiredSpeed;
  if (hasCatcherAnchor && distToCatcher <= 2.4) {
    desiredSpeed = 0.4;
  } else if (style === 'knee_slide' && nextElapsed >= 1.85) {
    desiredSpeed = Math.max(0.5, peakSpeed * (1 - clamp((nextElapsed - 1.85) / 1.35, 0, 1) * 0.88));
  } else if (nextElapsed < 2.85) {
    desiredSpeed = peakSpeed;
  } else if (nextElapsed < 4.4) {
    desiredSpeed = Math.max(1.0, peakSpeed * (1 - ((nextElapsed - 2.85) / 1.55) * 0.8));
  } else {
    desiredSpeed = 0.65;
  }
  const nextSpeed = prevSpeed < desiredSpeed
    ? Math.min(desiredSpeed, prevSpeed + 15.5 * dt)
    : Math.max(desiredSpeed, prevSpeed - 6.5 * dt);

  let leapY = 0;
  if ((style === 'roar' || style === 'chainsaw') && nextElapsed >= 0.28 && nextElapsed <= 0.72) {
    leapY = Math.sin(((nextElapsed - 0.28) / 0.44) * Math.PI) * 0.28;
  } else if ((style === 'fist_pump' || style === 'thigh_slap') && nextElapsed >= 0.22 && nextElapsed <= 0.58) {
    leapY = Math.sin(((nextElapsed - 0.22) / 0.36) * Math.PI) * 0.22;
  } else if (style === 'star_jump' && nextElapsed >= 0.34 && nextElapsed <= 0.86) {
    leapY = Math.sin(((nextElapsed - 0.34) / 0.52) * Math.PI) * 0.36;
  } else if ((style === 'sky_arms' || style === 'huddle_sky') && nextElapsed >= 0.4 && nextElapsed <= 0.82) {
    leapY = Math.sin(((nextElapsed - 0.4) / 0.42) * Math.PI) * 0.2;
  }

  const vx = Math.sin(facingRad) * nextSpeed;
  const vz = Math.cos(facingRad) * nextSpeed;
  let nx = (Number(bowler.x) || 0) + vx * dt;
  let nz = (Number(bowler.z) || BOWLER_RELEASE_Z) + vz * dt;
  const radial = Math.hypot(nx, nz);
  const maxCelebRadius = hasCatcherAnchor ? BOUNDARY_RADIUS_M - 3.0 : INNER_CIRCLE_RADIUS_M - 1.5;
  if (radial > maxCelebRadius) {
    nx = (nx / radial) * maxCelebRadius;
    nz = (nz / radial) * maxCelebRadius;
  }
  const phaseStep = nextSpeed * dt * 2.18;
  const nextRunPhase = round3((Number(bowler.celebrationRunPhase) || 0) + phaseStep);
  const nextStride = round3((Number(bowler.stridePhase) || 0) + phaseStep);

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
    celebrationRunPhase: nextRunPhase,
    stridePhase: nextStride,
    bankAngleRad,
    motionPhase: 'celebrate',
    celebrationActive: true,
    celebrationStyle: style,
    celebrationArcSign: arcSign,
    celebrationPeakSpeedMps: peakSpeed,
    celebrationElapsedSec: nextElapsed,
    celebrationProgress: round3(curveProgress),
    celebrationTimerSec: nextCelebTimer,
  };
}

function createWicketReplayFrame(state, simTimeSec = 0, phaseOverride = null, prevFrame = null) {
  const rawPhase = phaseOverride
    || (state?.fielding?.phase === 'catching' ? 'catching' : (state?.phase || 'flight'));
  const delivery = state?.delivery || null;
  const rawBowler = state?.bowler || null;
  const bat = state?.bat || {};
  const keeper = state?.keeper || null;
  const debris = Array.isArray(state?.stumpDebris) ? state.stumpDebris : [];

  const isRunupFrame = rawPhase === 'runup';
  const handBall = isRunupFrame ? getBowlerHandTarget(rawBowler, delivery) : null;
  const ballSrc = handBall || state?.ball || { x: 0, y: 0, z: 0 };

  const activeFielderId = state?.fielding?.activeFielderId || null;
  const isCaughtAndBowledFrame = activeFielderId === 'bowler'
    || Boolean(state?.fielding?.isCaughtAndBowled)
    || Boolean(state?.pendingFieldingOutcome?.isCaughtAndBowled);
  const isBowlerCelebrating = rawBowler?.motionPhase === 'celebrate';
  const prevBowler = prevFrame?.bowler || null;
  const prevNonCelebZ = prevBowler && Number.isFinite(Number(prevBowler.z))
    ? Number(prevBowler.z)
    : clamp(BOWLER_RELEASE_Z + 1.55, BOWLER_RELEASE_Z, -6.2);
  const prevNonCelebX = prevBowler && Number.isFinite(Number(prevBowler.x))
    ? Number(prevBowler.x)
    : (delivery?.bowlerX ?? 0.34);
  const prevNonCelebSpeed = prevBowler && Number.isFinite(Number(prevBowler.speedMps))
    ? Math.max(0, Number(prevBowler.speedMps) * 0.92)
    : 0.4;

  const replayBowlerZ = isBowlerCelebrating && !isCaughtAndBowledFrame
    ? round3(clamp(prevNonCelebZ + prevNonCelebSpeed * 0.025, BOWLER_RELEASE_Z, -4.85))
    : round3(rawBowler?.z ?? (isRunupFrame ? BOWLER_RUNUP_START_Z : BOWLER_RELEASE_Z));
  const replayBowlerX = isBowlerCelebrating && !isCaughtAndBowledFrame
    ? round3(prevNonCelebX)
    : round3(rawBowler?.x ?? delivery?.bowlerX ?? 0.34);
  const replayBowlerFacing = isBowlerCelebrating && !isCaughtAndBowledFrame
    ? round3(prevBowler?.facingRad ?? 0)
    : round3(rawBowler?.facingRad ?? 0);
  const replayBowlerMotionPhase = isCaughtAndBowledFrame && rawPhase === 'catching'
    ? 'c_and_b'
    : isBowlerCelebrating
      ? (prevBowler?.motionPhase && prevBowler.motionPhase !== 'celebrate' ? prevBowler.motionPhase : 'followthrough')
      : (rawBowler?.motionPhase || (isRunupFrame ? 'runup' : 'followthrough'));
  const replayBowlerFieldingAction = isCaughtAndBowledFrame && rawPhase === 'catching'
    ? 'c_and_b'
    : isBowlerCelebrating
      ? (prevBowler?.fieldingAction ?? 'ready_field')
      : (rawBowler?.fieldingAction ?? null);

  let catcher = null;
  if (activeFielderId === 'bowler') {
    catcher = {
      id: 'bowler',
      role: 'Bowler',
      x: replayBowlerX,
      z: replayBowlerZ,
      facingRad: replayBowlerFacing,
      action: 'c_and_b',
      actionProgress: round3(rawBowler?.fieldingProgress ?? 0),
      isDivingCatch: Boolean(state?.fielding?.isDivingCatch),
      isCaughtAndBowled: true,
    };
  } else if (activeFielderId === 'keeper' && keeper) {
    catcher = {
      id: 'keeper',
      role: 'Wicketkeeper',
      x: round3(keeper.x || 0),
      z: round3(keeper.z || KEEPER_PACE_HOME_Z),
      gloveY: round3(keeper.gloveY || 0.82),
      facingRad: round3(keeper.facingRad ?? Math.PI),
      action: keeper.action || 'catch',
      actionProgress: round3(keeper.actionProgress || 0),
      isDivingCatch: Boolean(state?.fielding?.isDivingCatch),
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
      x: round3(ballSrc.x || 0),
      y: round3(ballSrc.y || 0),
      z: round3(ballSrc.z || 0),
      vx: round3(isRunupFrame ? 0 : (state?.ball?.vx || 0)),
      vy: round3(isRunupFrame ? 0 : (state?.ball?.vy || 0)),
      vz: round3(isRunupFrame ? 0 : (state?.ball?.vz || 0)),
      visible: !isRunupFrame && state?.ball?.visible !== false,
      inHand: isRunupFrame,
      hasBounced: Boolean(delivery?.hasBounced || state?.ball?.hasBouncedInPlay),
    },
    bowler: {
      x: replayBowlerX,
      y: isBowlerCelebrating && !isCaughtAndBowledFrame ? 0 : round3(rawBowler?.y || 0),
      z: replayBowlerZ,
      facingRad: replayBowlerFacing,
      runupProgress: isBowlerCelebrating ? 1 : round3(rawBowler?.runupProgress ?? 1),
      stridePhase: round3(rawBowler?.stridePhase || 0),
      armAngleRad: isBowlerCelebrating ? 0 : round3(rawBowler?.armAngleRad || 0),
      motionPhase: replayBowlerMotionPhase,
      fieldingAction: replayBowlerFieldingAction,
      fieldingProgress: round3(rawBowler?.fieldingProgress || 0),
      diveDir: rawBowler?.diveDir || 0,
      hasBall: Boolean(isCaughtAndBowledFrame && rawPhase === 'catching' ? true : rawBowler?.hasBall),
      speedMps: isBowlerCelebrating && !isCaughtAndBowledFrame ? round2(prevNonCelebSpeed) : round2(rawBowler?.speedMps || 0),
      style: delivery?.bowlerStyle || state?.activeBowler?.style || 'swing',
    },
    batter: {
      x: round3(bat.creaseOffsetX || 0),
      creaseOffsetX: round3(bat.creaseOffsetX || 0),
      handedness: state?.activeBatterHandedness || (state?.activeBatter?.handedness === 'LHB' ? 'LHB' : 'RHB'),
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
      isLeaving: Boolean(bat.isLeaving),
      reflexPose: bat.reflexPose || 'guard',
      contactType: bat.contactType || state?.activeShotContext?.contactType || null,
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
      bails: debris
        .filter((p) => p.kind === 'bail')
        .map((p) => ({ id: p.id, x: round3(p.x), y: round3(p.y), z: round3(p.z) })),
      stumps: debris
        .filter((p) => p.kind === 'stump')
        .map((p) => ({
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

function computeReplayFramesMeta(frames) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return { durationSec: 0.04, impactFrameIndex: 0, impactNormalizedProgress: 0.62 };
  }
  const firstT = Number(frames[0].t) || 0;
  const lastT = Number(frames[frames.length - 1].t) || firstT;
  const durationSec = round2(Math.max(0.04, lastT - firstT));
  let impactIdx = frames.findIndex(
    (f) => Boolean(f.stumps?.hit) || f.phase === 'bowled' || f.phase === 'lbw' || f.phase === 'catching'
  );
  if (impactIdx < 0) {
    impactIdx = Math.max(0, frames.length - 1);
  }
  const impactNormalizedProgress = frames.length > 1
    ? round3(clamp(impactIdx / (frames.length - 1), 0.25, 0.92))
    : 0.62;
  return { durationSec, impactFrameIndex: impactIdx, impactNormalizedProgress };
}

function trimReplayFrames(frames) {
  if (!Array.isArray(frames) || frames.length === 0) return [];
  const latestT = frames[frames.length - 1].t;
  const minT = latestT - WICKET_REPLAY_WINDOW_SEC;
  const windowed = frames.filter((f) => f.t >= minT);
  if (windowed.length > WICKET_REPLAY_MAX_FRAMES) {
    return windowed.slice(windowed.length - WICKET_REPLAY_MAX_FRAMES);
  }
  return windowed;
}

function appendWicketReplayFrame(buffer, state, simTimeSec, phaseOverride = null) {
  const prev = Array.isArray(buffer) ? buffer : [];
  const prevFrame = prev.length > 0 ? prev[prev.length - 1] : null;
  const safeT = prevFrame
    ? Math.max(round3(simTimeSec), round3(prevFrame.t + 0.004))
    : round3(Math.max(0, simTimeSec));
  const frame = createWicketReplayFrame(state, safeT, phaseOverride, prevFrame);
  return trimReplayFrames([...prev, frame]);
}

/**
 * Maps linear delivery_replay stageProgress (0..1 across ~5.6s) onto monotonic
 * recorded-frame replayProgress (0..1) so run-up & flight play at true natural
 * broadcast pace (~1.0x) and smoothly decelerate to ~0.45x slow-motion across
 * the contact / edge / stump-shatter / catch dismissal window.
 */
export function computeWicketReplayPlayback(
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

function createDismissedBatterWalkOff(dismissedBatter, creaseOffsetX = 0) {
  if (!dismissedBatter) return null;
  const handedness = dismissedBatter.handedness === 'LHB' ? 'LHB' : 'RHB';
  const startX = round3(Number(creaseOffsetX) || 0);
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

function stepDismissedBatterWalkOff(walkOff, dt, totalDurationSec = WICKET_LIVE_CELEBRATION_DURATION_SEC) {
  if (!walkOff || !walkOff.active) return null;
  const totalDur = Math.max(1.0, Number(totalDurationSec) || WICKET_LIVE_CELEBRATION_DURATION_SEC);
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
  const walkU = clamp((nextElapsed - pauseSec) / walkDur, 0, 1);
  const smooth = walkU * walkU * (3 - 2 * walkU);
  const x = round3(walkOff.startX + (walkOff.targetX - walkOff.startX) * smooth);
  const z = round3(walkOff.startZ + (walkOff.targetZ - walkOff.startZ) * smooth);
  const dx = walkOff.targetX - x;
  const dz = walkOff.targetZ - z;
  const rem = Math.hypot(dx, dz);
  const speedMps = walkU >= 1 ? 0 : round2(clamp((Math.hypot(walkOff.targetX - walkOff.startX, walkOff.targetZ - walkOff.startZ) / walkDur) * 1.15, 1.4, 2.8));
  const facingRad = rem > 0.05
    ? round3(Math.atan2(dx, dz))
    : walkOff.facingRad;
  return {
    ...walkOff,
    phase: 'walking_off',
    x,
    z,
    facingRad,
    speedMps,
    stridePhase: round3((Number(walkOff.stridePhase) || 0) + speedMps * dt * 1.85),
    elapsedSec: nextElapsed,
    progress,
  };
}

function buildWicketSequenceFromReplay(wicketReplay, overrides = {}) {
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
    walkInProgress: wicketReplay.walkInProgress || 0,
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
    isCaughtBehind: Boolean(wicketReplay.isCaughtBehind),
    isCaughtAndBowled: Boolean(wicketReplay.isCaughtAndBowled),
    isSlipCatch: Boolean(wicketReplay.isSlipCatch),
    isDivingCatch: Boolean(wicketReplay.isDivingCatch),
    focusPoint: wicketReplay.focusPoint || null,
    ...overrides,
  };
}

function buildWicketReplay({
  dismissalType,
  bowlerCelebration,
  buffer,
  state,
  simTimeSec = 0,
  focusPoint = null,
  caughtBy = null,
  catcherRole = null,
  catcherFielderId = null,
  isCaughtBehind = false,
  isCaughtAndBowled = false,
  isSlipCatch = false,
  isDivingCatch = false,
}) {
  const frames = appendWicketReplayFrame(buffer, state, simTimeSec, dismissalType === 'caught' ? 'catching' : dismissalType);
  const meta = computeReplayFramesMeta(frames);
  const resolvedFocus = focusPoint || (
    dismissalType === 'caught'
      ? {
        x: round3(state?.ball?.x || 0),
        y: round3(clamp(state?.ball?.y || 1.2, 0.4, 2.2)),
        z: round3(state?.ball?.z || BAT_CONTACT_Z),
      }
      : {
        x: round3(state?.ball?.x || 0),
        y: round3(STUMP_HEIGHT_M * 0.65),
        z: BATTER_STUMPS_Z,
      }
  );
  const bowlerName = state?.delivery?.bowlerShortName
    || state?.activeBowler?.shortName
    || state?.activeBowler?.name
    || 'Bowler';

  const strikerIdx = state?.strikerIndex ?? 0;
  const strikerRow = Array.isArray(state?.scorecard) ? state.scorecard[strikerIdx] : null;
  const rawDismissed = state?.activeBatter || (Array.isArray(state?.userXI) ? state.userXI[strikerIdx] : null) || strikerRow;
  const dismissedBatter = buildBatterReplayMeta(rawDismissed, strikerRow, strikerIdx, {
    balls: (strikerRow?.balls ?? 0) + 1,
    dismissalType,
  });
  const dismissedBatterWalkOff = createDismissedBatterWalkOff(dismissedBatter, state?.bat?.creaseOffsetX || 0);

  const nextWickets = (state?.wickets || 0) + 1;
  const nextBatterIdx = state?.nextBatterIndex ?? (strikerIdx + 1);
  const hasIncoming = !state?.guidedPractice?.active
    && nextWickets < (state?.maxWickets ?? 10)
    && Array.isArray(state?.userXI)
    && nextBatterIdx < state.userXI.length;
  const incomingRow = hasIncoming && Array.isArray(state?.scorecard) ? state.scorecard[nextBatterIdx] : null;
  const incomingBatter = hasIncoming
    ? buildBatterReplayMeta(state.userXI[nextBatterIdx], incomingRow, nextBatterIdx, { runs: 0, balls: 0 })
    : null;

  return {
    active: true,
    stage: 'live_celebration',
    stageElapsedSec: 0,
    stageDurationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
    stageProgress: 0,
    elapsedSec: 0,
    totalDurationSec: WICKET_BALL_RESULT_DURATION_SEC,
    liveCelebrationDurationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
    replayWipeDurationSec: WICKET_REPLAY_WIPE_DURATION_SEC,
    deliveryReplayDurationSec: WICKET_DELIVERY_REPLAY_DURATION_SEC,
    liveWipeDurationSec: WICKET_LIVE_WIPE_DURATION_SEC,
    impactReplayDurationSec: WICKET_DELIVERY_REPLAY_DURATION_SEC,
    celebrationDurationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
    broadcastMode: 'live',
    isReplay: false,
    uiTransition: null,
    wipeProgress: 0,
    replayProgress: 0,
    replaySlowMoFactor: 1,
    walkInProgress: 0,
    progress: 0,
    showDismissedBatter: true,
    dismissedBatter,
    dismissedBatterWalkOff,
    incomingBatter,
    visibleBatter: dismissedBatter,
    dismissalType,
    bowlerCelebration,
    bowlerName,
    caughtBy,
    catcherRole: catcherRole || caughtBy || null,
    catcherFielderId: catcherFielderId || state?.fielding?.activeFielderId || null,
    isCaughtBehind: Boolean(isCaughtBehind),
    isCaughtAndBowled: Boolean(isCaughtAndBowled),
    isSlipCatch: Boolean(isSlipCatch),
    isDivingCatch: Boolean(isDivingCatch),
    durationSec: meta.durationSec,
    impactFrameIndex: meta.impactFrameIndex,
    impactNormalizedProgress: meta.impactNormalizedProgress,
    impactTimeSec: round3(simTimeSec),
    focusPoint: resolvedFocus,
    frames,
  };
}

function advanceWicketReplayStage(wicketReplay, elapsedSec) {
  if (!wicketReplay) return wicketReplay;
  const celebDur = Math.max(0.4, Number(wicketReplay.liveCelebrationDurationSec) || WICKET_LIVE_CELEBRATION_DURATION_SEC);
  const wipeInDur = Math.max(0.15, Number(wicketReplay.replayWipeDurationSec) || WICKET_REPLAY_WIPE_DURATION_SEC);
  const replayDur = Math.max(0.6, Number(wicketReplay.deliveryReplayDurationSec) || WICKET_DELIVERY_REPLAY_DURATION_SEC);
  const wipeOutDur = Math.max(0.15, Number(wicketReplay.liveWipeDurationSec) || WICKET_LIVE_WIPE_DURATION_SEC);
  const totalDur = round2(celebDur + wipeInDur + replayDur + wipeOutDur);
  const safeElapsed = round3(clamp(Number(elapsedSec) || 0, 0, totalDur));
  const dismissed = wicketReplay.dismissedBatter || null;
  const incoming = wicketReplay.incomingBatter || null;

  const tWipeInStart = celebDur;
  const tReplayStart = celebDur + wipeInDur;
  const tWipeOutStart = tReplayStart + replayDur;

  if (safeElapsed < tWipeInStart) {
    const stageProgress = round3(clamp(safeElapsed / celebDur, 0, 1));
    return {
      ...wicketReplay,
      active: true,
      stage: 'live_celebration',
      stageElapsedSec: safeElapsed,
      stageDurationSec: celebDur,
      stageProgress,
      elapsedSec: safeElapsed,
      totalDurationSec: totalDur,
      broadcastMode: 'live',
      isReplay: false,
      uiTransition: null,
      wipeProgress: 0,
      replayProgress: 0,
      progress: 0,
      showDismissedBatter: true,
      visibleBatter: dismissed,
    };
  }

  if (safeElapsed < tReplayStart) {
    const stElapsed = round3(clamp(safeElapsed - tWipeInStart, 0, wipeInDur));
    const stageProgress = round3(clamp(stElapsed / wipeInDur, 0, 1));
    return {
      ...wicketReplay,
      active: true,
      stage: 'replay_wipe_in',
      stageElapsedSec: stElapsed,
      stageDurationSec: wipeInDur,
      stageProgress,
      elapsedSec: safeElapsed,
      totalDurationSec: totalDur,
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

  if (safeElapsed < tWipeOutStart) {
    const stElapsed = round3(clamp(safeElapsed - tReplayStart, 0, replayDur));
    const stageProgress = round3(clamp(stElapsed / replayDur, 0, 1));
    const { replayProgress, replaySlowMoFactor } = computeWicketReplayPlayback(
      stageProgress,
      WICKET_REPLAY_IMPACT_SLOWMO_FACTOR,
      wicketReplay.impactNormalizedProgress
    );
    return {
      ...wicketReplay,
      active: true,
      stage: 'delivery_replay',
      stageElapsedSec: stElapsed,
      stageDurationSec: replayDur,
      stageProgress,
      elapsedSec: safeElapsed,
      totalDurationSec: totalDur,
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

  const stElapsed = round3(clamp(safeElapsed - tWipeOutStart, 0, wipeOutDur));
  const stageProgress = round3(clamp(stElapsed / wipeOutDur, 0, 1));
  const showDismissedBatter = stageProgress < 0.5;
  return {
    ...wicketReplay,
    active: true,
    stage: 'live_wipe_out',
    stageElapsedSec: stElapsed,
    stageDurationSec: wipeOutDur,
    stageProgress,
    elapsedSec: safeElapsed,
    totalDurationSec: totalDur,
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

function createBatterWalkInState({ incomingBatter, dismissedBatter = null, durationSec = BATTER_WALK_IN_DURATION_SEC }) {
  if (!incomingBatter) return null;
  const handedness = incomingBatter.handedness === 'LHB' ? 'LHB' : 'RHB';
  const startX = handedness === 'LHB' ? 6.8 : -6.8;
  const startZ = 9.6;
  const targetX = 0;
  const targetZ = BATTER_CREASE_Z;
  const facingRad = round3(Math.atan2(targetX - startX, targetZ - startZ));
  return {
    active: true,
    batter: incomingBatter,
    incomingBatter,
    dismissedBatter,
    handedness,
    elapsedSec: 0,
    durationSec,
    remainingSec: durationSec,
    walkInProgress: 0,
    progress: 0,
    phase: 'walking',
    startX,
    startZ,
    targetX,
    targetZ,
    x: startX,
    z: startZ,
    facingRad,
    speedMps: 3.4,
    stridePhase: 0,
  };
}

function stepBatterWalkInState(walkIn, elapsedSec, dt) {
  if (!walkIn || !walkIn.active) return null;
  const dur = Math.max(0.4, Number(walkIn.durationSec) || BATTER_WALK_IN_DURATION_SEC);
  const clampedElapsed = round3(clamp(elapsedSec, 0, dur));
  if (clampedElapsed >= dur) {
    return null;
  }
  const progress = round3(clamp(clampedElapsed / dur, 0, 1));
  const walkPortion = 0.72;
  if (progress < walkPortion) {
    const u = clamp(progress / walkPortion, 0, 1);
    const smooth = 1 - Math.pow(1 - u, 1.65);
    const x = round3(walkIn.startX + (walkIn.targetX - walkIn.startX) * smooth);
    const z = round3(walkIn.startZ + (walkIn.targetZ - walkIn.startZ) * smooth);
    const remDist = Math.hypot(walkIn.targetX - x, walkIn.targetZ - z);
    const speedMps = round2(clamp(remDist * 1.4, 0.8, 3.8));
    const facingRad = remDist > 0.08
      ? round3(Math.atan2(walkIn.targetX - x, walkIn.targetZ - z))
      : Math.PI;
    return {
      ...walkIn,
      elapsedSec: clampedElapsed,
      remainingSec: round3(Math.max(0, dur - clampedElapsed)),
      walkInProgress: progress,
      progress,
      phase: 'walking',
      x,
      z,
      facingRad,
      speedMps,
      stridePhase: round3((walkIn.stridePhase || 0) + speedMps * dt * 2.1),
    };
  }
  return {
    ...walkIn,
    elapsedSec: clampedElapsed,
    remainingSec: round3(Math.max(0, dur - clampedElapsed)),
    walkInProgress: progress,
    progress,
    phase: 'taking_guard',
    x: walkIn.targetX,
    z: walkIn.targetZ,
    facingRad: Math.PI,
    speedMps: 0,
    stridePhase: walkIn.stridePhase || 0,
  };
}

function createOverBreakState(state, nextActiveBowler = null) {
  if (
    !state
    || state.guidedPractice?.active
    || !(state.ballsBowled > 0 && state.ballsBowled % 6 === 0)
    || (state.maxBalls !== null && state.ballsBowled >= state.maxBalls)
  ) {
    return null;
  }
  const completedOver = Math.floor(state.ballsBowled / 6);
  const history = Array.isArray(state.overHistory) ? state.overHistory : [];
  const overStartIdx = Math.max(0, (completedOver - 1) * 6);
  const thisOverSummary = history.length >= completedOver * 6
    ? history.slice(overStartIdx, overStartIdx + 6)
    : (Array.isArray(state.currentOver) ? [...state.currentOver] : []);
  let overRuns = 0;
  let overWickets = 0;
  for (const tok of thisOverSummary) {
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
    thisOverSummary,
    overRuns,
    overWickets,
    nextBowlerName: nextActiveBowler?.shortName || nextActiveBowler?.name || 'Bowler',
    elapsedSec: 0,
    durationSec: OVER_BREAK_DURATION_SEC,
    remainingSec: OVER_BREAK_DURATION_SEC,
    progress: 0,
  };
}

function stepOverBreakState(overBreak, elapsedSec) {
  if (!overBreak || !overBreak.active) return null;
  const dur = Math.max(0.5, Number(overBreak.durationSec) || OVER_BREAK_DURATION_SEC);
  const clampedElapsed = round3(clamp(elapsedSec, 0, dur));
  if (clampedElapsed >= dur) {
    return null;
  }
  return {
    ...overBreak,
    elapsedSec: clampedElapsed,
    remainingSec: round3(Math.max(0, dur - clampedElapsed)),
    progress: round3(clamp(clampedElapsed / dur, 0, 1)),
  };
}

function getReplaySimTime(state) {
  if (state?.phase === 'runup') {
    return state.phaseTimerSec || 0;
  }
  if (state?.phase === 'ball_in_play') {
    return RUNUP_DURATION_SEC + (state.delivery?.flightElapsedSec || 0) + (state.ballInPlayElapsedSec || 0);
  }
  if (state?.phase === 'bowled' || state?.phase === 'lbw') {
    return RUNUP_DURATION_SEC + (state.delivery?.flightElapsedSec || 0) + (state.phaseTimerSec || 0);
  }
  return RUNUP_DURATION_SEC + (state?.delivery?.flightElapsedSec || 0);
}

function enrichEventPayload(evt, state) {
  if (!evt || typeof evt !== 'object') return evt;
  const situation = computeMatchSituation(state);
  const base = {
    matchSituation: evt.matchSituation ?? state?.matchSituation ?? situation.matchSituation,
    runsNeeded: evt.runsNeeded !== undefined ? evt.runsNeeded : (state?.runsNeeded ?? situation.runsNeeded),
    ballsRemaining: evt.ballsRemaining !== undefined ? evt.ballsRemaining : (state?.ballsRemaining ?? situation.ballsRemaining),
    requiredRunRate: evt.requiredRunRate !== undefined ? evt.requiredRunRate : (state?.requiredRunRate ?? situation.requiredRunRate),
    variationLabel: evt.variationLabel ?? state?.delivery?.variationLabel ?? null,
  };
  if (
    evt.type === 'wicket_bowled'
    || evt.type === 'wicket_lbw'
    || evt.type === 'wicket_caught'
  ) {
    return {
      ...base,
      bowlerCelebration: evt.bowlerCelebration ?? state?.bowlerCelebration ?? null,
      wicketReplay: evt.wicketReplay ?? state?.wicketReplay ?? null,
      ...evt,
    };
  }
  return {
    ...base,
    ...evt,
  };
}

function enrichEvents(events, state) {
  if (!Array.isArray(events) || events.length === 0) return events;
  return events.map((evt) => enrichEventPayload(evt, state));
}

const SLIP_CORDON_ROLE_RE = /\b(slip|gully)\b/i;

function isSlipRole(role = '') {
  return SLIP_CORDON_ROLE_RE.test(String(role || ''));
}

function resolveDynamicFielderPos(rawTarget, presetKey, handedness = 'RHB', delivery = null) {
  const isLhb = handedness === 'LHB';
  const shouldMirror = isLhb && (presetKey === 'off_side_pack' || isSlipRole(rawTarget.role));
  let fx = rawTarget.x * (shouldMirror ? -1 : 1);
  let fz = rawTarget.z;

  if (isSlipRole(rawTarget.role) && delivery) {
    const isSpin = Boolean(BOWLER_STYLES[delivery.bowlerStyle]?.isSpin);
    if (isSpin && fz > 13.5) {
      // Bring slips closer to the bat for spinners
      fz = round2(12.2 - Math.max(0, Math.abs(fx) - 2.0) * 0.25);
    } else if (!isSpin && fz < 14.0 && /slip/i.test(rawTarget.role)) {
      fz = round2(16.0 - Math.max(0, Math.abs(fx) - 2.0) * 0.35);
    }
    // Shift slip cordon subtly wider when delivery targets wide outside off
    const lineX = Number(delivery.pitchSpot?.x) || 0;
    const wideChannelShift = isLhb
      ? clamp(-lineX * 0.65, -0.15, 0.35)
      : clamp(lineX * 0.65, -0.15, 0.35);
    fx = round2(fx + (shouldMirror ? -wideChannelShift : wideChannelShift));
  }

  return { x: fx, z: fz };
}

function selectFieldPresetId(state, delivery, tendencies = null) {
  if (state.guidedPractice?.active) {
    return 'attacking';
  }
  const t = tendencies || analyzeBatterTendencies(state);
  const diffCfg = state.difficultyConfig || getCricketDifficulty(state.difficulty);
  const adaptStrength = Number.isFinite(Number(diffCfg.aiAdaptationStrength))
    ? Number(diffCfg.aiAdaptationStrength)
    : 0.75;
  const isSpin = Boolean(BOWLER_STYLES[delivery?.bowlerStyle]?.isSpin);
  const isDeathOver = state.maxBalls !== null
    && state.ballsRemaining !== null
    && state.ballsRemaining <= 4;
  if (state.drama?.hatTrickBall && !isDeathOver && state.streakBoundaries < 2) {
    return isSpin ? 'spin_ring' : 'attacking';
  }
  // Test series or seam-friendly pitch against a new/struggling batter packs the attacking slip cordon
  if (
    !isSpin
    && !isDeathOver
    && (
      (state.mode === 'test_series' && (t.isNewBatter || t.consecutiveDots >= 2))
      || (t.isNewBatter && state.pitchId === 'green' && adaptStrength >= 0.6)
      || (t.consecutiveDots >= 3 && adaptStrength >= 0.7)
    )
  ) {
    return 'attacking';
  }
  // Tactical ALWAYS-TRY-TO-WIN presets when opponent reads batter tendencies or defends tight death overs
  if (
    adaptStrength >= 0.5
    && (
      (!t.isNewBatter && delivery?.variation === 'wide_yorker')
      || (!t.isNewBatter && t.dominantZone === 'off' && (t.predictableShot || t.offSideRuns >= 6))
    )
  ) {
    return 'off_side_pack';
  }
  if (
    (t.loftBias && (
      isDeathOver
      || t.matchSituation === 'close_chase'
      || t.matchSituation === 'death_overs'
      || t.matchSituation === 'death_chase'
      || t.matchSituation === 'final_over'
      || t.recentBoundaryCount >= 1
    ))
    || (isDeathOver && (
      state.streakBoundaries >= 1
      || t.recentBoundaryCount >= 2
      || (t.runsNeeded !== null && t.runsNeeded > 0 && t.runsNeeded <= 12)
    ))
  ) {
    return 'death_protect';
  }
  if (
    state.streakBoundaries >= 2
    || isDeathOver
    || (state.leagueStage?.difficulty || 0) >= 4
    || ((delivery?.escalationLevel || 0) >= 0.65 && (state.runs || 0) >= 28)
  ) {
    return 'spread';
  }
  if (isSpin) {
    return 'spin_ring';
  }
  if (state.ballsBowled < 4 && (state.leagueStage?.difficulty || 0) < 3) {
    return 'attacking';
  }
  return 'balanced';
}

function computeFielderBatterFacingRad(f, batterX = 0) {
  const bx = Number.isFinite(Number(batterX)) ? Number(batterX) : 0;
  return round3(Math.atan2(bx - (Number(f?.x) || 0), BAT_CONTACT_Z - (Number(f?.z) || 0)));
}

export function evaluateFieldReadiness(fielders, batterX = 0, bowler = null) {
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
      const facingErr = Math.abs(normalizeAngleRad(targetFacing - curFacing));
      if (facingErr > 0.14) {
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

function createFielders(presetKey = 'attacking', handedness = 'RHB', delivery = null, batterX = 0) {
  const preset = WCL_FIELD_PRESETS[presetKey] || WCL_FIELD_PRESETS.attacking;
  return preset.fielders.map((f) => {
    const pos = resolveDynamicFielderPos(f, presetKey, handedness, delivery);
    return {
      id: f.id,
      role: f.role,
      homeX: pos.x,
      homeZ: pos.z,
      x: pos.x,
      z: pos.z,
      vx: 0,
      vz: 0,
      speedMps: 0,
      stridePhase: 0,
      facingRad: computeFielderBatterFacingRad(pos, batterX),
      isChasing: false,
      celebrationStyle: null,
      huddleTarget: null,
      action: 'ready',
      actionProgress: 0,
    };
  });
}

function buildFieldersForNextDelivery(state, presetKey, delivery = null, options = {}) {
  const preset = WCL_FIELD_PRESETS[presetKey] || WCL_FIELD_PRESETS.attacking;
  const handedness = state?.activeBatterHandedness || resolveBatterHandedness(state?.activeBatter);
  const batterX = Number(state?.bat?.creaseOffsetX) || 0;
  const prevFielders = state?.fielders;
  const samePreset = state?.fieldPreset?.id === preset.id;
  if (
    options.snapToHome
    || !samePreset
    || (state?.phase !== 'ball_result' && state?.phase !== 'ready')
    || !Array.isArray(prevFielders)
    || prevFielders.length !== preset.fielders.length
  ) {
    return createFielders(presetKey, handedness, delivery, batterX);
  }
  const targets = preset.fielders.map((rawTarget) => {
    const pos = resolveDynamicFielderPos(rawTarget, presetKey, handedness, delivery);
    return { ...rawTarget, x: pos.x, z: pos.z };
  });

  // Preserve each live fielder's physical (x, z) across ball_result -> ready so displaced
  // fielders jog back continuously on foot with ZERO mid-screen teleporting!
  return targets.map((target, idx) => {
    const prev = prevFielders[idx];
    return {
      ...prev,
      id: target.id,
      role: target.role,
      homeX: target.x,
      homeZ: target.z,
      isChasing: false,
      celebrationStyle: null,
      huddleTarget: null,
    };
  });
}

function createInitialFieldingState() {
  return {
    phase: 'none',
    activeFielderId: null,
    phaseElapsedSec: 0,
    isDivingCatch: false,
    interceptPos: null,
    throwFrom: null,
    throwTo: null,
    throwDurationSec: 0,
    throwProgress: 0,
    returnThrow: null,
  };
}

function resolveBatterHandedness(batter) {
  return batter?.handedness === 'LHB' ? 'LHB' : 'RHB';
}

function createInitialDrsState(reviewsLeft = 1) {
  return {
    reviewsLeft: Math.max(0, Math.floor(Number(reviewsLeft) || 0)),
    pending: false,
    countdownSec: 0,
    activeReview: null,
  };
}

function buildTimingFeedback({
  deltaMs = 0,
  timingScale = 1,
  grade = 'miss',
  timingCategory = null,
  label = 'Miss',
  shotName = 'Play and Miss',
  ballKey = 'b-1',
} = {}) {
  const safeScale = Number.isFinite(Number(timingScale)) && Number(timingScale) > 0
    ? Number(timingScale)
    : 1;
  const safeDeltaMs = Number.isFinite(Number(deltaMs)) ? Math.round(Number(deltaMs)) : 0;
  const maxWindowMs = Math.max(120, CONTACT_WINDOW_SEC * 1000 * safeScale);
  const resolvedCategory = timingCategory || getDetailedTimingCategory(safeDeltaMs, safeScale).category;
  const perfectTiming = evaluatePerfectTiming(safeDeltaMs, {
    perfectWindowMs: 100 * safeScale,
    goodWindowMs: 260 * safeScale,
  });
  return {
    deltaMs: safeDeltaMs,
    normalizedPos: round3(clamp(safeDeltaMs / maxWindowMs, -1, 1)),
    grade,
    timingCategory: resolvedCategory,
    perfectTiming,
    label,
    shotName,
    ballKey,
  };
}

export function getDetailedTimingCategory(deltaMs, timingScale = 1) {
  if (deltaMs === null || deltaMs === undefined || !Number.isFinite(Number(deltaMs))) {
    return { category: 'miss', label: 'Miss', severity: 4, deltaMs: null };
  }
  const safeScale = Number.isFinite(Number(timingScale)) && Number(timingScale) > 0
    ? Number(timingScale)
    : 1;
  const perfectWin = 65 * safeScale;
  const goodWin = 115 * safeScale;
  const slightWin = 175 * safeScale;
  const contactWin = 240 * safeScale;
  const signed = Number(deltaMs);
  const absDelta = Math.abs(signed);
  if (absDelta <= perfectWin) {
    return { category: 'perfect', label: 'Perfect', severity: 0, deltaMs: Math.round(signed) };
  }
  if (absDelta <= goodWin) {
    return { category: 'good', label: 'Good', severity: 1, deltaMs: Math.round(signed) };
  }
  if (absDelta <= slightWin) {
    const isEarly = signed < 0;
    return {
      category: isEarly ? 'slightly_early' : 'slightly_late',
      label: isEarly ? 'Slightly Early' : 'Slightly Late',
      severity: 2,
      deltaMs: Math.round(signed),
    };
  }
  if (absDelta <= contactWin) {
    const isEarly = signed < 0;
    return {
      category: isEarly ? 'very_early' : 'very_late',
      label: isEarly ? 'Very Early' : 'Very Late',
      severity: 3,
      deltaMs: Math.round(signed),
    };
  }
  return { category: 'miss', label: 'Miss', severity: 4, deltaMs: Math.round(signed) };
}

export function getTimingEvaluation(deltaMs, timingScale = 1) {
  if (deltaMs === null || deltaMs === undefined || !Number.isFinite(Number(deltaMs))) {
    return { grade: 'miss', label: 'Miss', deltaMs: null, quality: 0 };
  }
  const safeScale = Number.isFinite(Number(timingScale)) && Number(timingScale) > 0
    ? Number(timingScale)
    : 1;
  const perfectWin = 65 * safeScale;
  const goodWin = 140 * safeScale;
  const contactWin = 240 * safeScale;
  const signed = Number(deltaMs);
  const absDelta = Math.abs(signed);
  if (absDelta <= perfectWin) {
    return {
      grade: 'perfect',
      label: 'Perfect',
      deltaMs: Math.round(signed),
      quality: round2(1 - (absDelta / perfectWin) * 0.15),
    };
  }
  if (absDelta <= goodWin) {
    return {
      grade: 'good',
      label: 'Good',
      deltaMs: Math.round(signed),
      quality: round2(0.85 - ((absDelta - perfectWin) / (goodWin - perfectWin)) * 0.25),
    };
  }
  if (absDelta <= contactWin) {
    const isEarly = signed < 0;
    return {
      grade: isEarly ? 'early' : 'late',
      label: isEarly ? 'Early' : 'Late',
      deltaMs: Math.round(signed),
      quality: round2(0.45 - ((absDelta - goodWin) / (contactWin - goodWin)) * 0.25),
    };
  }
  return {
    grade: 'miss',
    label: 'Miss',
    deltaMs: Math.round(signed),
    quality: 0,
  };
}

export const WCL_SHOT_INTENTS = Object.freeze(['ground', 'loft', 'defend', 'unorthodox']);
const VALID_SHOT_INTENT_SET = new Set([...WCL_SHOT_INTENTS, 'leave']);

export const WCL_SHOT_CATALOG = Object.freeze([
  Object.freeze({
    category: 'Defensive Shots',
    description: 'Straight bat and soft hands to protect the wicket.',
    shots: Object.freeze([
      Object.freeze({ id: 'forward_defense', name: 'Forward Defense', intent: 'defend', hint: 'Down swipe / S on good or full balls' }),
      Object.freeze({ id: 'backward_defense', name: 'Backward Defense', intent: 'defend', hint: 'Down swipe / S on short deliveries' }),
      Object.freeze({ id: 'leave', name: 'Leave', intent: 'leave', hint: 'Tap Leave or press X to shoulder arms' }),
    ]),
  }),
  Object.freeze({
    category: 'Straight-Bat Attacking Shots',
    description: 'Front-foot drives with a crisp vertical blade.',
    shots: Object.freeze([
      Object.freeze({ id: 'straight_drive', name: 'Straight Drive', intent: 'ground', hint: 'Straight swipe / W' }),
      Object.freeze({ id: 'cover_drive', name: 'Cover Drive', intent: 'ground', hint: 'Off-side diagonal swipe / D' }),
      Object.freeze({ id: 'on_drive', name: 'On Drive', intent: 'ground', hint: 'Leg-side mid-on swipe' }),
      Object.freeze({ id: 'off_drive', name: 'Off Drive', intent: 'ground', hint: 'Slight off-straight swipe' }),
      Object.freeze({ id: 'square_drive', name: 'Square Drive', intent: 'ground', hint: 'Wide square off swipe on full balls' }),
      Object.freeze({ id: 'lofted_drive', name: 'Lofted Drive', intent: 'loft', hint: 'Toggle Loft / Space + drive' }),
    ]),
  }),
  Object.freeze({
    category: 'Cross-Bat Shots',
    description: 'Horizontal bat power against shorter or wider deliveries.',
    shots: Object.freeze([
      Object.freeze({ id: 'square_cut', name: 'Square Cut', intent: 'ground', hint: 'Wide off swipe on short balls' }),
      Object.freeze({ id: 'late_cut', name: 'Late Cut', intent: 'ground', hint: 'Fine third-man swipe or late cut' }),
      Object.freeze({ id: 'pull_shot', name: 'Pull Shot', intent: 'ground', hint: 'Leg-side swipe on short deliveries' }),
      Object.freeze({ id: 'hook_shot', name: 'Hook Shot', intent: 'loft', hint: 'Lofted leg-side swipe on short bouncers' }),
      Object.freeze({ id: 'slog', name: 'Slog', intent: 'loft', hint: 'Lofted cow-corner swing vs pace' }),
    ]),
  }),
  Object.freeze({
    category: 'Flicks, Glances & Sweeps',
    description: 'Using pace and wrists or kneeling across the line.',
    shots: Object.freeze([
      Object.freeze({ id: 'flick', name: 'Flick', intent: 'ground', hint: 'Wide leg-side swipe off the pads' }),
      Object.freeze({ id: 'sweep', name: 'Sweep', intent: 'ground', hint: 'Leg-side swipe vs spin (or 360° mode)' }),
      Object.freeze({ id: 'paddle_sweep', name: 'Paddle Sweep', intent: 'ground', hint: 'Fine leg swipe vs spin (or 360° mode)' }),
      Object.freeze({ id: 'slog_sweep', name: 'Slog Sweep', intent: 'loft', hint: 'Lofted leg-side swipe vs spin' }),
    ]),
  }),
  Object.freeze({
    category: 'Unorthodox & Modern Shots',
    description: '360-degree limited-overs innovations to break the field.',
    shots: Object.freeze([
      Object.freeze({ id: 'reverse_sweep', name: 'Reverse Sweep', intent: 'unorthodox', hint: '360° mode + off-side swipe / D' }),
      Object.freeze({ id: 'switch_hit', name: 'Switch Hit', intent: 'unorthodox', hint: '360° mode + wide off-side swipe' }),
      Object.freeze({ id: 'dilscoop', name: 'Dilscoop', intent: 'unorthodox', hint: '360° mode + straight or down swipe' }),
      Object.freeze({ id: 'upper_cut', name: 'Upper Cut', intent: 'unorthodox', hint: '360° or Loft off-side on short balls' }),
      Object.freeze({ id: 'helicopter_shot', name: 'Helicopter Shot', intent: 'loft', hint: 'Loft / 360° straight on full or yorker balls' }),
    ]),
  }),
]);

export function classifyCricketShot({
  directionDeg = 0,
  loft = false,
  shotIntent = null,
  pitchLength = 'good',
  timingGrade = 'good',
  bowlerStyle = 'swing',
} = {}) {
  const dir = clamp(Number(directionDeg) || 0, -90, 90);
  if (timingGrade === 'miss') {
    return 'Play and Miss';
  }
  if (timingGrade === 'edge') {
    return 'Edged';
  }

  const intent = VALID_SHOT_INTENT_SET.has(shotIntent) ? shotIntent : loft ? 'loft' : 'ground';
  const isSpin = bowlerStyle === 'off_spin' || bowlerStyle === 'leg_spin';

  if (intent === 'leave') {
    return 'Leave';
  }

  if (intent === 'defend') {
    return pitchLength === 'short' ? 'Backward Defense' : 'Forward Defense';
  }

  if (intent === 'unorthodox') {
    if (pitchLength === 'yorker' && dir >= -36 && dir <= 18) {
      return 'Helicopter Shot';
    }
    if (pitchLength === 'short' && dir >= 18) {
      return 'Upper Cut';
    }
    if (pitchLength === 'short' && dir <= -18) {
      return 'Hook Shot';
    }
    if (Math.abs(dir) < 18) {
      return 'Dilscoop';
    }
    if (dir > 54) {
      return 'Switch Hit';
    }
    if (dir >= 18) {
      return 'Reverse Sweep';
    }
    if (dir < -54) {
      return 'Paddle Sweep';
    }
    return loft ? 'Slog Sweep' : 'Sweep';
  }

  if (intent === 'loft' || loft) {
    if (pitchLength === 'yorker' && dir >= -50 && dir <= 15) {
      return 'Helicopter Shot';
    }
    if (pitchLength === 'short' && dir < -18) {
      return 'Hook Shot';
    }
    if (pitchLength === 'short' && dir >= 48) {
      return 'Upper Cut';
    }
    if (dir < -20) {
      return isSpin ? 'Slog Sweep' : 'Slog';
    }
    return 'Lofted Drive';
  }

  // Ground / textbook strokes
  if (timingGrade === 'late' && dir >= 52) {
    return 'Late Cut';
  }
  if (timingGrade === 'early' || timingGrade === 'late') {
    if (Math.abs(dir) <= 16) {
      return pitchLength === 'short' ? 'Backward Defense' : 'Forward Defense';
    }
    if (dir > 16) {
      return 'Edged';
    }
    return 'Flick';
  }

  if (pitchLength === 'short') {
    if (dir <= -18) return 'Pull Shot';
    if (dir >= 52) return 'Late Cut';
    if (dir >= 18) return 'Square Cut';
    return 'Backward Defense';
  }

  if (dir >= 52) {
    return pitchLength === 'full' || pitchLength === 'yorker' ? 'Square Drive' : 'Late Cut';
  }
  if (dir >= 22) return 'Cover Drive';
  if (dir > 10) return 'Off Drive';
  if (dir >= -12) return 'Straight Drive';
  if (dir >= -38) return 'On Drive';
  if (isSpin) {
    return dir < -56 ? 'Paddle Sweep' : 'Sweep';
  }
  return 'Flick';
}

export const WCL_EXACT_SHOT_IDS = Object.freeze({
  'Forward Defense': 'forward_defense',
  'Backward Defense': 'backward_defense',
  Leave: 'leave',
  'Straight Drive': 'straight_drive',
  'Cover Drive': 'cover_drive',
  'On Drive': 'on_drive',
  'Off Drive': 'off_drive',
  'Square Drive': 'square_drive',
  'Lofted Drive': 'lofted_drive',
  'Square Cut': 'square_cut',
  'Late Cut': 'late_cut',
  'Pull Shot': 'pull_shot',
  'Hook Shot': 'hook_shot',
  Slog: 'slog',
  Flick: 'flick',
  Sweep: 'sweep',
  'Paddle Sweep': 'paddle_sweep',
  'Slog Sweep': 'slog_sweep',
  'Reverse Sweep': 'reverse_sweep',
  'Switch Hit': 'switch_hit',
  Dilscoop: 'dilscoop',
  'Upper Cut': 'upper_cut',
  'Helicopter Shot': 'helicopter_shot',
  Edged: 'edged',
});

const LEGACY_EXACT_SHOT_ALIASES = Object.freeze({
  'Defensive Push': 'forward_defense',
  'Lofted Straight Drive': 'lofted_drive',
  'Inside-Out Loft': 'lofted_drive',
  'Left Alone': 'leave',
});

export function getExactShotId(shotName = '') {
  return WCL_EXACT_SHOT_IDS[shotName] || LEGACY_EXACT_SHOT_ALIASES[shotName] || null;
}

export function evaluateShotSelectionMatchup({
  pitchLength = 'good',
  lineX = 0,
  directionDeg = 0,
  loft = false,
  shotIntent = null,
  shotName = '',
  bowlerType = 'swing',
} = {}) {
  const safeLineX = Number.isFinite(Number(lineX)) ? Number(lineX) : 0;
  const dir = clamp(Number(directionDeg) || 0, -90, 90);
  const isLoft = Boolean(loft);
  const intent = VALID_SHOT_INTENT_SET.has(shotIntent) ? shotIntent : isLoft ? 'loft' : 'ground';
  const isSpin = bowlerType === 'off_spin' || bowlerType === 'leg_spin';

  if (intent === 'defend') {
    const lengthOk = (shotName === 'Backward Defense' && pitchLength === 'short')
      || (shotName !== 'Backward Defense' && pitchLength !== 'short');
    return {
      multiplier: 0.72,
      edgeRiskDelta: lengthOk ? -0.18 : -0.1,
      shotQualityTag: lengthOk ? 'textbook' : 'neutral',
    };
  }

  if (shotName === 'Dilscoop' || shotName === 'Helicopter Shot') {
    if (pitchLength === 'yorker' || pitchLength === 'full') {
      return { multiplier: 1.1, edgeRiskDelta: -0.02, shotQualityTag: 'textbook' };
    }
    if (pitchLength === 'short') {
      return { multiplier: 0.84, edgeRiskDelta: 0.16, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0.04, shotQualityTag: 'neutral' };
  }

  if (shotName === 'Upper Cut') {
    if (pitchLength === 'short') {
      return { multiplier: 1.12, edgeRiskDelta: -0.04, shotQualityTag: 'textbook' };
    }
    if (pitchLength === 'yorker') {
      return { multiplier: 0.8, edgeRiskDelta: 0.18, shotQualityTag: 'risky' };
    }
    return { multiplier: 0.96, edgeRiskDelta: 0.06, shotQualityTag: 'neutral' };
  }

  if (
    shotName === 'Sweep'
    || shotName === 'Paddle Sweep'
    || shotName === 'Slog Sweep'
    || shotName === 'Reverse Sweep'
    || shotName === 'Switch Hit'
  ) {
    if (isSpin && pitchLength !== 'short') {
      return { multiplier: 1.1, edgeRiskDelta: -0.04, shotQualityTag: 'textbook' };
    }
    if (!isSpin && pitchLength === 'short') {
      return { multiplier: 0.84, edgeRiskDelta: 0.16, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0.04, shotQualityTag: 'neutral' };
  }

  if (pitchLength === 'yorker') {
    if (Math.abs(dir) <= 24) {
      return { multiplier: 1.08, edgeRiskDelta: -0.05, shotQualityTag: 'textbook' };
    }
    if (isLoft) {
      return { multiplier: 0.84, edgeRiskDelta: 0.16, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
  }

  if (pitchLength === 'short') {
    if (dir <= -18 || dir >= 24) {
      return { multiplier: 1.12, edgeRiskDelta: -0.08, shotQualityTag: 'textbook' };
    }
    if (Math.abs(dir) < 15 && !isLoft) {
      return { multiplier: 0.85, edgeRiskDelta: 0.12, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
  }

  if (pitchLength === 'full') {
    if (safeLineX > 0.12) {
      if (dir >= 12) {
        return { multiplier: 1.12, edgeRiskDelta: -0.08, shotQualityTag: 'textbook' };
      }
      if (dir < -25) {
        return { multiplier: 0.86, edgeRiskDelta: 0.14, shotQualityTag: 'risky' };
      }
      return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
    }
    if (dir <= 18) {
      return { multiplier: 1.10, edgeRiskDelta: -0.06, shotQualityTag: 'textbook' };
    }
    if (dir > 32) {
      return { multiplier: 0.88, edgeRiskDelta: 0.12, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
  }

  // Good length: authentic line matching vs cross-line heaving (extra turn risk against spin)
  if (safeLineX > 0.12) {
    if (dir >= 12) {
      return { multiplier: 1.06, edgeRiskDelta: -0.04, shotQualityTag: 'textbook' };
    }
    if (dir < -25) {
      return { multiplier: 0.88, edgeRiskDelta: isSpin ? 0.14 : 0.12, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
  }
  if (safeLineX < -0.12) {
    if (dir <= 12) {
      return { multiplier: 1.06, edgeRiskDelta: -0.04, shotQualityTag: 'textbook' };
    }
    if (dir > 28) {
      return { multiplier: 0.88, edgeRiskDelta: isSpin ? 0.14 : 0.12, shotQualityTag: 'risky' };
    }
    return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
  }
  if (Math.abs(dir) <= 22) {
    return { multiplier: 1.04, edgeRiskDelta: -0.02, shotQualityTag: 'textbook' };
  }
  return { multiplier: 1.0, edgeRiskDelta: 0, shotQualityTag: 'neutral' };
}

export function evaluateBatBallReach(
  ballX,
  creaseOffsetX = 0,
  aimDirectionDeg = 0,
  autoFootworkMaxM = BAT_AUTO_FOOTWORK_MAX_M
) {
  const safeBallX = Number.isFinite(Number(ballX)) ? Number(ballX) : 0;
  const safeCreaseX = clamp(Number(creaseOffsetX) || 0, BATTER_CREASE_MIN_X, BATTER_CREASE_MAX_X);
  const safeAutoMax = Number.isFinite(Number(autoFootworkMaxM)) && Number(autoFootworkMaxM) >= 0
    ? Number(autoFootworkMaxM)
    : BAT_AUTO_FOOTWORK_MAX_M;
  const directionReachBias = clamp((Number(aimDirectionDeg) || 0) / 75, -1, 1) * BAT_DIRECTION_REACH_BIAS_M;
  const baseReachCenterX = safeCreaseX + directionReachBias;

  // Manual crease stepping directly behind the ball's line earns a clean sweet-spot alignment bonus
  const manualCreaseGap = Math.abs(safeBallX - safeCreaseX);
  const movedTowardBall = Math.abs(safeCreaseX) >= 0.05 && manualCreaseGap < Math.abs(safeBallX);
  const alignmentBonus = movedTowardBall && manualCreaseGap <= 0.22
    ? round2(clamp(1 - manualCreaseGap / 0.22, 0, 1))
    : 0;

  // Natural reactive auto-footwork stride toward the ball's line (capped at safeAutoMax)
  const rawGap = safeBallX - baseReachCenterX;
  const footworkGain = 0.75 + alignmentBonus * 0.25;
  const autoFootworkX = clamp(rawGap * footworkGain, -safeAutoMax, safeAutoMax);

  const batterReachCenterX = baseReachCenterX + autoFootworkX;
  const reachError = safeBallX - batterReachCenterX;
  const absReach = Math.abs(reachError);
  const contactQuality = absReach <= BAT_REACH_MIDDLED_M
    ? 'middled'
    : absReach <= BAT_REACH_EDGED_M
      ? 'edged'
      : 'out_of_reach';

  return {
    batterReachCenterX: round3(batterReachCenterX),
    directionReachBias: round3(directionReachBias),
    autoFootworkX: round3(autoFootworkX),
    alignmentBonus,
    reachErrorM: round3(reachError),
    absReachM: round3(absReach),
    contactQuality,
  };
}

export function getShotStyle(shotName = '') {
  switch (shotName) {
    case 'Helicopter Shot':
      return 'helicopter';
    case 'Pull Shot':
    case 'Hook Shot':
      return 'pull';
    case 'Square Cut':
    case 'Late Cut':
    case 'Upper Cut':
      return 'cut';
    case 'Lofted Drive':
    case 'Lofted Straight Drive':
    case 'Inside-Out Loft':
    case 'Slog':
      return 'loft';
    case 'Sweep':
    case 'Paddle Sweep':
    case 'Slog Sweep':
    case 'Reverse Sweep':
      return 'sweep';
    case 'Switch Hit':
    case 'Dilscoop':
      return 'unorthodox';
    case 'Flick':
      return 'flick';
    case 'Leave':
    case 'Left Alone':
      return 'leave';
    case 'Forward Defense':
    case 'Backward Defense':
    case 'Defensive Push':
    case 'Play and Miss':
    case 'Edged':
      return 'defend';
    case 'Cover Drive':
    case 'Straight Drive':
    case 'On Drive':
    case 'Off Drive':
    case 'Square Drive':
    default:
      return 'drive';
  }
}

function mapSquadStyleToEngineStyle(style) {
  if (style === 'express' || style === 'express_pace') return 'express_pace';
  if (style === 'swing' || style === 'off_spin' || style === 'leg_spin') return style;
  return 'swing';
}

function createInitialScorecard(userXI = []) {
  return userXI.map((player, index) => ({
    playerId: player.id,
    name: player.name,
    shortName: player.shortName,
    role: player.role,
    jerseyNumber: player.jerseyNumber,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
    status: index === 0 ? 'striker' : index === 1 ? 'non_striker' : 'dnb',
    dismissalText: '',
  }));
}

function createOpponentBowlingCard(opponentXI = []) {
  const top5 = [...opponentXI]
    .sort((a, b) => (b.bowling?.overall || 0) - (a.bowling?.overall || 0))
    .slice(0, 5);

  const pacers = [];
  const spinners = [];
  for (const player of top5) {
    const engineStyle = mapSquadStyleToEngineStyle(player.bowling?.style);
    if (BOWLER_STYLES[engineStyle]?.isSpin) {
      spinners.push(player);
    } else {
      pacers.push(player);
    }
  }
  // Spearhead express pacers with elite pace (>= 90) take the new ball in Over 1
  pacers.sort((a, b) => {
    const aScore = (a.bowling?.overall || 0) + ((a.bowling?.style === 'express' && (a.bowling?.pace || 0) >= 90) ? 2.5 : 0);
    const bScore = (b.bowling?.overall || 0) + ((b.bowling?.style === 'express' && (b.bowling?.pace || 0) >= 90) ? 2.5 : 0);
    return bScore - aScore;
  });

  // Interleave pace/swing & spin starting with spearhead pacer so even 2-over matches offer pace + spin
  const ordered = [];
  const maxLen = Math.max(pacers.length, spinners.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (pacers[i]) ordered.push(pacers[i]);
    if (spinners[i]) ordered.push(spinners[i]);
  }

  return ordered.map((player) => {
    const engineStyle = mapSquadStyleToEngineStyle(player.bowling?.style);
    return {
      playerId: player.id,
      name: player.name,
      shortName: player.shortName,
      style: engineStyle,
      balls: 0,
      runs: 0,
      wickets: 0,
      oversText: '0.0',
      rating: player.bowling?.overall || 75,
      bowling: player.bowling,
    };
  });
}

function pickCatcherShortName(state, outcome) {
  if (outcome?.catcherShortName) return outcome.catcherShortName;
  const oppXI = Array.isArray(state?.opponentXI) ? state.opponentXI : [];
  if (oppXI.length === 0) return outcome?.caughtBy || 'Fielder';
  const bowlerId = state?.activeBowler?.playerId;
  const eligible = oppXI.filter((p) => p.id !== bowlerId);
  const pool = eligible.length > 0 ? eligible : oppXI;
  const fielderNumMatch = String(state?.fielding?.activeFielderId || '').match(/(\d+)/);
  const idx = fielderNumMatch
    ? (Number(fielderNumMatch[1]) + (state?.ballsBowled || 0)) % pool.length
    : (state?.ballsBowled || 0) % pool.length;
  return pool[idx]?.shortName || outcome?.caughtBy || 'Fielder';
}

function computeBatterPhysicsModifiers(activeBatter, isSpin = false) {
  const b = activeBatter?.batting;
  if (!b) {
    return { timingMult: 1, powerMult: 1, edgeRiskDelta: 0 };
  }
  const overall = clamp(Number(b.overall) || 75, 15, 99);
  const timingStat = clamp(Number(b.timing) || overall, 15, 99);
  const powerStat = clamp(Number(b.power) || overall, 15, 99);
  const vsSkill = clamp(Number(isSpin ? b.spinSkill : b.paceSkill) || overall, 15, 99);
  const effTiming = timingStat * 0.65 + vsSkill * 0.35;
  const effPower = powerStat * 0.7 + overall * 0.3;
  // Specialist batters (~90-95) sit cleanly at ~0.98-1.01x; tail-enders (~30) drop to ~0.76x timing & ~0.77x power
  const timingMult = round3(clamp(0.76 + ((effTiming - 30) / 60) * 0.24, 0.72, 1.04));
  const powerMult = round3(clamp(0.76 + ((effPower - 30) / 65) * 0.24, 0.74, 1.01));
  const edgeRiskDelta = round3(clamp(((78 - effTiming) / 48) * 0.16, -0.05, 0.2));
  return { timingMult, powerMult, edgeRiskDelta };
}

function getEffectiveTimingScale(state) {
  const diffScale = state?.difficultyConfig?.timingScale || 1;
  if (state?.guidedPractice?.active) return diffScale;
  const isSpin = Boolean(BOWLER_STYLES[state?.delivery?.bowlerStyle]?.isSpin);
  const { timingMult } = computeBatterPhysicsModifiers(state?.activeBatter, isSpin);
  const mech = state?.mechanics;
  let mechanicsBoost = 1;
  if (mech) {
    if ((mech.surviveBallsLeft || 0) > 0) mechanicsBoost *= 1.18;
    if (mech.powerSpike?.active) mechanicsBoost *= 1.16;
    if (Array.isArray(mech.ownedPerks) && mech.ownedPerks.some((p) => p.id === 'sweet-spot-metronome')) {
      mechanicsBoost *= 1.14;
    }
  }
  return round3(diffScale * timingMult * mechanicsBoost);
}

function chooseBowlerStyle(state, rngCtx, customRng) {
  if (state.activeBowler) {
    return mapSquadStyleToEngineStyle(state.activeBowler.bowling?.style || state.activeBowler.style);
  }
  if ((state.mode === 'world_cup' || state.mode === 'test_series') && state.leagueStage) {
    const overIdx = Math.floor(state.ballsBowled / 6);
    const mix = state.leagueStage.attackMix;
    const baseStyle = mix[overIdx % mix.length];
    if (drawRand(rngCtx, customRng) < 0.72) {
      return baseStyle;
    }
    return pickFrom(mix, rngCtx, customRng);
  }
  const overIdx = Math.floor(state.ballsBowled / 6);
  const pool = overIdx % 2 === 0
    ? ['express_pace', 'swing', 'swing']
    : ['off_spin', 'leg_spin', 'express_pace'];
  return pickFrom(pool, rngCtx, customRng);
}

function buildGuidedPracticeDelivery(state, spec) {
  const style = BOWLER_STYLES.swing;
  const pitchLength = spec?.pitchLength || 'full';
  const pitchX = round2(Number.isFinite(Number(spec?.lineX)) ? Number(spec.lineX) : 0);
  const pitchZ = 5.4;
  const line = pitchX > 0.12 ? 'off' : pitchX < -0.1 ? 'leg' : 'middle';
  const speedKmh = GUIDED_PRACTICE_PACE_KMH;

  const bowlerX = round2(style.releaseX - 0.12);
  const releasePos = {
    x: round2(bowlerX + 0.28),
    y: BOWLER_RELEASE_Y,
    z: BOWLER_RELEASE_Z,
  };

  const vz1 = (speedKmh / 3.6) * FLIGHT_PLAYABILITY_SCALE;
  const bounceTimeSec = Math.max(0.18, (pitchZ - releasePos.z) / vz1);
  const vx1 = (pitchX - releasePos.x) / bounceTimeSec;
  const vy1 = (BALL_RADIUS_M - releasePos.y + 0.5 * GRAVITY_MPS2 * bounceTimeSec * bounceTimeSec) / bounceTimeSec;

  const vyAtBounce = vy1 - GRAVITY_MPS2 * bounceTimeSec;
  const vz2 = vz1 * 0.84;
  const vy2 = clamp(Math.abs(vyAtBounce) * style.restitution * style.bounceLift, 1.15, 6.4);
  const vx2 = 0;

  const postToBatSec = Math.max(0.03, (BAT_CONTACT_Z - pitchZ) / vz2);
  const optimalContactTimeSec = bounceTimeSec + postToBatSec;
  const postToStumpsSec = Math.max(0.05, (BATTER_STUMPS_Z - pitchZ) / vz2);
  const projectedStumpX = pitchX;
  const projectedStumpY = Math.max(
    BALL_RADIUS_M,
    BALL_RADIUS_M + vy2 * postToStumpsSec - 0.5 * GRAVITY_MPS2 * postToStumpsSec * postToStumpsSec
  );

  return {
    ballNumber: state.ballsBowled + 1,
    bowlerStyle: style.id,
    bowlerLabel: style.label,
    variation: 'guided_full',
    variationLabel: 'Full Length Practice',
    tacticReason: 'guided_practice',
    targetZone: line,
    ...computeMatchSituation(state),
    bowlerX,
    speedKmh,
    swingDir: 0,
    spinDir: 0,
    isGoogly: false,
    showTrajectoryHint: true,
    escalationLevel: 0,
    nearMissEmitted: false,
    pitchSpot: {
      x: pitchX,
      z: pitchZ,
      length: pitchLength,
      line,
      turnDir: 0,
      turnMagnitudeM: 0,
    },
    releasePos,
    preBounceVel: { x: vx1, y: vy1, z: vz1 },
    postBounceVel: { x: vx2, y: vy2, z: vz2 },
    axSwing: 0,
    flightElapsedSec: 0,
    flightProgress: 0,
    inSweetSpotWindow: false,
    lbwPending: false,
    lbwImpact: null,
    bouncerDucked: false,
    stumpImpact: null,
    bounceTimeSec,
    optimalContactTimeSec,
    hasBounced: false,
    projectedAtStumps: {
      x: round2(projectedStumpX),
      y: round2(projectedStumpY),
    },
  };
}

function buildDeliveryPlan(state, rngCtx, customRng) {
  if (state.guidedPractice?.active && state.guidedPractice.currentSpec) {
    return buildGuidedPracticeDelivery(state, state.guidedPractice.currentSpec);
  }

  const diffCfg = state.difficultyConfig || getCricketDifficulty(state.difficulty);
  const pitchCfg = state.pitchConfig || getCricketPitch(state.pitchId);
  const { escalationFactor, speedBoostKmh, movementScale } = computeMatchEscalation(state);

  const styleId = chooseBowlerStyle(state, rngCtx, customRng);
  const style = BOWLER_STYLES[styleId] || BOWLER_STYLES.swing;
  const bowlerAttrs = state.activeBowler?.bowling || null;

  const testSeamBoost = state.mode === 'test_series' ? 1.12 : 1.0;
  const testSpinBoost = state.mode === 'test_series' ? 1.1 : 1.0;
  const variationMult = bowlerAttrs
    ? round3(0.88 + (clamp(Number(bowlerAttrs.variation) || 70, 20, 99) / 100) * 0.24)
    : 1.0;
  const bowlerPaceAdj = bowlerAttrs
    ? style.isSpin
      ? ((clamp(Number(bowlerAttrs.pace) || 55, 20, 99) - 55) / 35) * 3.5
      : ((clamp(Number(bowlerAttrs.pace) || 80, 40, 99) - 78) / 22) * 5.5
    : 0;
  const pitchPaceMult = pitchCfg.paceMult || 1;
  const pitchSeamMult = (pitchCfg.seamMult || 1) * testSeamBoost;
  const pitchSpinMult = (pitchCfg.spinMult || 1) * testSpinBoost;
  const pitchBounceMult = pitchCfg.bounceMult || 1;

  const lastDelivery = state.delivery || null;
  const lastWasShort = lastDelivery?.pitchSpot?.length === 'short' || lastDelivery?.variation === 'bouncer';
  const lastVariation = lastDelivery?.variation || null;
  const tendencies = analyzeBatterTendencies(state);
  const {
    handedness,
    dominantZone,
    loftBias,
    lastWasBoundary,
    predictableShot,
    isNewBatter,
    weakAgainstShort,
    weakAgainstSpin,
    weakAgainstPace,
    matchSituation,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
  } = tendencies;
  const isLhb = handedness === 'LHB';
  const effectiveBallsRemaining = ballsRemaining === null ? 99 : ballsRemaining;
  const effectiveRunsNeeded = runsNeeded === null ? 0 : runsNeeded;
  const deathThreshold = state.maxBalls >= 30 ? 12 : 6;
  const isDeathOvers = state.maxBalls > 0 && effectiveBallsRemaining <= deathThreshold;
  const isCloseChase = effectiveRunsNeeded > 0
    && effectiveBallsRemaining > 0
    && (effectiveRunsNeeded / effectiveBallsRemaining) >= 1.2;
  const isHatTrickHunt = Boolean(state.drama?.hatTrickBall);

  // Determine the computer's ALWAYS-TRY-TO-WIN tactical plan for this ball
  let tacticReason = 'discipline_channel';
  if (isHatTrickHunt) {
    tacticReason = 'hat_trick_hunt';
  } else if (isDeathOvers) {
    tacticReason = 'death_lockdown';
  } else if (isCloseChase) {
    tacticReason = 'close_chase_squeeze';
  } else if (loftBias) {
    tacticReason = 'counter_loft';
  } else if (predictableShot && dominantZone === 'off') {
    tacticReason = 'punish_off_bias';
  } else if (predictableShot && dominantZone === 'leg') {
    tacticReason = 'punish_leg_bias';
  } else if (isNewBatter) {
    tacticReason = 'attack_new_batter';
  } else if (weakAgainstShort || (style.isSpin && weakAgainstSpin) || (!style.isSpin && weakAgainstPace)) {
    tacticReason = 'exploit_weakness';
  } else if (isLhb) {
    tacticReason = 'probe_lhb_channel';
  }

  const variations = WCL_DELIVERY_VARIATIONS[style.id] || WCL_DELIVERY_VARIATIONS.swing;
  const lastSubLength = lastDelivery?.pitchSpot?.subLength || lastDelivery?.pitchSpot?.length || null;
  const aiAdapt = clamp(Number(diffCfg.aiAdaptationStrength ?? 0.75), 0.15, 1.15);
  const variationFreq = clamp(Number(diffCfg.variationFrequency ?? 0.72), 0.2, 1.0);
  const bowlingAccuracy = clamp(Number(diffCfg.bowlingAccuracy ?? 0.78), 0.35, 0.98);
  const bowlerControl = clamp(Number(bowlerAttrs?.control ?? 76), 20, 99);
  const effectiveAccuracy = clamp(bowlingAccuracy * (0.86 + (bowlerControl / 100) * 0.18), 0.35, 0.98);

  const weighted = [];
  for (const v of variations) {
    // Hard anti-repeat rule: never bowl back-to-back short balls or identical variation twice in a row
    if (lastWasShort && v.isShort) continue;
    if (v.id === lastVariation && variations.length > 1) continue;
    // Never gift back-to-back full slot / half-volley balls after conceding a boundary
    if (
      lastWasBoundary
      && (lastSubLength === 'half_volley' || lastSubLength === 'full')
      && v.subLength === 'half_volley'
    ) {
      continue;
    }
    const isDeceptiveVariation = v.speedDelta <= -10
      || Boolean(v.wideTesting)
      || Boolean(v.isGoogly)
      || v.id === 'doosra'
      || v.id === 'flipper'
      || v.id === 'slider'
      || v.id === 'arm_ball'
      || v.subLength === 'yorker';
    let w = v.isShort ? 0.78 : 1.0;
    if (isDeceptiveVariation) {
      w *= 0.45 + variationFreq * 0.85;
    } else if (v.subLength === 'half_volley' || v.subLength === 'full') {
      // Easier difficulties offer more hittable full/half-volley deliveries
      w *= 0.75 + (1 - effectiveAccuracy) * 1.4;
    }
    const isEasySlot = v.subLength === 'half_volley' || v.id === 'flighted_loop';
    if (isEasySlot && (isDeathOvers || isCloseChase || lastWasBoundary)) {
      w *= clamp(0.45 - effectiveAccuracy * 0.36, 0.08, 0.45);
    }
    if (isDeathOvers) {
      w += (v.deathWeight || 0) * (0.55 + aiAdapt * 0.7);
    }
    if (isCloseChase || lastWasBoundary) {
      w += (v.closeWeight || 0) * (0.45 + aiAdapt * 0.55);
    }
    if (lastWasBoundary && (v.subLength === 'yorker' || v.speedDelta <= -12 || v.isGoogly || v.id === 'flipper' || v.id === 'hard_length')) {
      w += 1.6 * aiAdapt;
    }
    if (isNewBatter || isHatTrickHunt) {
      w += (v.newBatterWeight || 0) * (0.45 + aiAdapt * 0.4);
    }
    // Counter lofted slogging with pace-off cutters, slower balls, wide yorkers, googlies, flippers/sliders
    if (loftBias) {
      if (v.speedDelta <= -8 || v.wideTesting || v.subLength === 'yorker' || v.isGoogly || v.id === 'flipper' || v.id === 'slider') {
        w += 2.6 * aiAdapt;
      } else if (v.subLength === 'half_volley' || v.subLength === 'full') {
        w *= clamp(1 - 0.75 * aiAdapt, 0.22, 0.85);
      }
    }
    // Punish predictable or dominant off-side / leg-side / straight scoring zones
    if ((predictableShot || tendencies.offSideRuns >= 4) && dominantZone === 'off') {
      if (v.wideTesting || v.id === 'inswinger' || v.id === 'off_cutter' || v.isGoogly || v.id === 'arm_ball') {
        w += 1.9 * aiAdapt;
      }
    }
    if ((predictableShot || tendencies.legSideRuns >= 4) && dominantZone === 'leg') {
      if (v.wideTesting || v.id === 'outswinger' || v.id === 'off_break' || v.id === 'slider' || v.id === 'good_seam') {
        w += 1.9 * aiAdapt;
      }
    }
    if ((predictableShot || tendencies.straightRuns >= 4) && dominantZone === 'straight') {
      if (v.speedDelta <= -12 || v.subLength === 'back_of_length' || v.isGoogly || v.id === 'flipper') {
        w += 1.7 * aiAdapt;
      }
    }
    // Exploit batter skill weaknesses
    if (weakAgainstShort && v.isShort && !lastWasShort) {
      w += 1.5 * aiAdapt;
    }
    if ((style.isSpin && weakAgainstSpin) || (!style.isSpin && weakAgainstPace)) {
      if (v.isGoogly || v.id === 'doosra' || v.id === 'arm_ball' || v.id === 'outswinger' || v.id === 'inswinger') {
        w += 1.5 * aiAdapt;
      }
    }
    weighted.push({ v, w: Math.max(0.05, w) });
  }
  const poolToPick = weighted.length > 0 ? weighted : variations.map((v) => ({ v, w: 1 }));
  const totalWeight = poolToPick.reduce((sum, item) => sum + item.w, 0);
  let pickRoll = drawRand(rngCtx, customRng) * totalWeight;
  let chosen = poolToPick[0].v;
  for (const item of poolToPick) {
    pickRoll -= item.w;
    if (pickRoll <= 0) {
      chosen = item.v;
      break;
    }
  }

  const subLength = chosen.subLength || 'good';
  const length = SUB_LENGTH_TO_CANONICAL[subLength] || 'good';
  const lineRoll = drawRand(rngCtx, customRng);
  // Tighten tactical execution under pressure scaled by difficulty bowling accuracy
  const baseLineChance = (isDeathOvers || isCloseChase || isHatTrickHunt || lastWasBoundary) ? 0.92 : 0.78;
  const plannedLineChance = clamp(baseLineChance * (0.68 + effectiveAccuracy * 0.36), 0.48, 0.96);
  let plannedLine = chosen.line || 'off';
  if ((predictableShot || tendencies.legSideRuns >= 4) && dominantZone === 'leg' && aiAdapt >= 0.45) {
    // Starve leg-side hitters by pushing outside their off stump
    plannedLine = isLhb ? 'leg' : 'off';
  } else if ((predictableShot || tendencies.offSideRuns >= 4) && dominantZone === 'off' && !chosen.wideTesting && aiAdapt >= 0.45) {
    // Cramp off-side hitters onto middle/stumps
    plannedLine = 'middle';
  } else if (isLhb && chosen.line === 'off') {
    // Mirror off-stump channel for left-hand batters (-X side in engine coordinates)
    plannedLine = 'leg';
  }
  const line = lineRoll < plannedLineChance
    ? plannedLine
    : (lineRoll < 0.84 ? 'off' : lineRoll < 0.94 ? 'middle' : 'leg');

  const [minZ, maxZ] = LENGTH_Z_RANGES[subLength] || LENGTH_Z_RANGES[length];
  const canBowlWideTesting = Boolean(chosen.wideTesting) || style.isSpin || style.id === 'swing' || length === 'yorker';
  const isWideTesting = Boolean(chosen.wideTesting) || (canBowlWideTesting && (
    (line === 'off' && lineRoll < (isDeathOvers ? 0.12 : 0.04))
    || (line === 'leg' && (isLhb ? lineRoll < 0.12 : lineRoll > 0.96))
  ));
  const [minX, maxX] = isWideTesting
    ? (isLhb && chosen.wideTesting
      ? [-0.47, -0.32]
      : line === 'off' ? [0.32, 0.47] : [-0.47, -0.32])
    : LINE_X_RANGES[line];
  const targetZone = isWideTesting
    ? (maxX < 0 ? 'wide_leg' : 'wide_off')
    : line;
  // Lower bowling accuracy (e.g. Easy) introduces slight length drift toward hittable slots
  const accuracyDriftZ = (1 - effectiveAccuracy) * 0.65 * (length === 'good' || length === 'short' ? 1 : 0.35);
  const pitchZ = round2(clamp(randRange(minZ, maxZ, rngCtx, customRng) + accuracyDriftZ, -1.3, 7.65));
  const pitchX = round2(randRange(minX, maxX, rngCtx, customRng));

  const paceOffset = diffCfg.paceOffsetKmh || 0;
  const variationSpeedDelta = Number(chosen.speedDelta) || 0;
  const effectivePitchMult = style.isSpin
    ? 1 + (pitchPaceMult - 1) * 0.5
    : pitchPaceMult;
  const uncompressedSpeed = (
    randRange(style.minKmh, style.maxKmh, rngCtx, customRng)
    + variationSpeedDelta
    + bowlerPaceAdj
    + paceOffset
    + speedBoostKmh
  ) * effectivePitchMult;
  const speedBounds = STYLE_SPEED_COMPRESSION[style.id] || STYLE_SPEED_COMPRESSION.swing;
  const compressedSpeed = uncompressedSpeed > speedBounds.kneeKmh
    ? speedBounds.kneeKmh + (uncompressedSpeed - speedBounds.kneeKmh) * speedBounds.slope
    : uncompressedSpeed;
  const minAllowedSpeed = Math.max(
    speedBounds.minKmh,
    Math.round((style.minKmh + Math.min(0, variationSpeedDelta) + paceOffset) * effectivePitchMult)
  );
  const maxAllowedSpeed = Math.min(
    speedBounds.maxKmh,
    Math.round((style.maxKmh + Math.max(0, variationSpeedDelta) + paceOffset + 10) * effectivePitchMult)
  );
  const speedKmh = Math.round(clamp(compressedSpeed, Math.min(minAllowedSpeed, speedBounds.maxKmh), maxAllowedSpeed));

  let swingDir = 0;
  let spinDir = 0;
  let isGoogly = Boolean(chosen.isGoogly);

  if (Number.isFinite(chosen.swingDir)) {
    swingDir = chosen.swingDir;
    spinDir = Number.isFinite(chosen.spinDir) ? chosen.spinDir : swingDir;
  } else if (Number.isFinite(chosen.spinDir)) {
    spinDir = chosen.spinDir;
    swingDir = style.isSpin ? spinDir : (drawRand(rngCtx, customRng) < 0.5 ? -1 : 1);
  } else if (style.id === 'swing') {
    swingDir = drawRand(rngCtx, customRng) < 0.5 ? -1 : 1;
    spinDir = swingDir;
  } else if (style.id === 'express_pace') {
    const r = drawRand(rngCtx, customRng);
    swingDir = r < 0.35 ? -1 : r < 0.7 ? 1 : 0;
    spinDir = swingDir;
  } else if (style.id === 'off_spin') {
    swingDir = drawRand(rngCtx, customRng) < 0.5 ? -1 : 0;
    spinDir = drawRand(rngCtx, customRng) < 0.82 ? -1 : 0;
  } else {
    const googlyChance = clamp(0.28 + escalationFactor * 0.14 + (variationMult - 1) * 0.35, 0.2, 0.55);
    isGoogly = isGoogly || drawRand(rngCtx, customRng) < googlyChance;
    spinDir = isGoogly ? -1 : 1;
    swingDir = isGoogly ? -1 : 1;
  }

  const bowlerX = round2(style.releaseX - 0.12);
  const releasePos = {
    x: round2(bowlerX + 0.28),
    y: BOWLER_RELEASE_Y,
    z: BOWLER_RELEASE_Z,
  };

  const vz1 = (speedKmh / 3.6) * FLIGHT_PLAYABILITY_SCALE;
  const bounceTimeSec = Math.max(0.18, (pitchZ - releasePos.z) / vz1);
  const axSwing = swingDir * style.swingStrength * 1.4 * movementScale * pitchSeamMult * variationMult;
  const vx1 = (pitchX - releasePos.x - 0.5 * axSwing * bounceTimeSec * bounceTimeSec) / bounceTimeSec;
  const vy1 = (BALL_RADIUS_M - releasePos.y + 0.5 * GRAVITY_MPS2 * bounceTimeSec * bounceTimeSec) / bounceTimeSec;

  const vyAtBounce = vy1 - GRAVITY_MPS2 * bounceTimeSec;
  const vxAtBounce = vx1 + axSwing * bounceTimeSec;
  const rawVz2 = vz1 * (length === 'yorker' ? 0.66 : 0.84);
  const vz2 = length === 'yorker'
    ? Math.min(rawVz2, Math.max(6.5, (BAT_CONTACT_Z - pitchZ) / 0.115))
    : rawVz2;
  const lengthBounceFactor = length === 'yorker' ? 0.55 : length === 'short' ? 1.18 : 1.0;
  const vy2 = clamp(
    Math.abs(vyAtBounce) * style.restitution * style.bounceLift * lengthBounceFactor * pitchBounceMult,
    1.05,
    7.2
  );
  const postBouncePitchMult = style.isSpin ? pitchSpinMult : pitchSeamMult;
  const spinBreakVel = spinDir * style.spinStrength * (style.isSpin ? 1.35 : 0.38) * movementScale * postBouncePitchMult * variationMult;
  const rawVx2 = vxAtBounce * 0.65 + spinBreakVel;

  const postToBatSec = Math.max(0.03, (BAT_CONTACT_Z - pitchZ) / vz2);
  const rawBatX = pitchX + rawVx2 * postToBatSec;
  const maxContactX = isWideTesting ? 0.48 : (postBouncePitchMult > 1.2 ? 0.26 : 0.2);
  const clampedBatX = clamp(rawBatX, -maxContactX, maxContactX);
  const vx2 = Math.abs(rawBatX) > maxContactX
    ? (clampedBatX - pitchX) / postToBatSec
    : rawVx2;

  const rawTurnDir = style.isSpin
    ? Math.sign(spinDir)
    : Math.sign(spinDir || swingDir);
  const turnDir = rawTurnDir === 0 ? 0 : (rawTurnDir > 0 ? 1 : -1);
  const postBounceTurnM = Math.abs(clampedBatX - pitchX);
  const airSwingM = Math.abs(0.5 * axSwing * bounceTimeSec * bounceTimeSec);
  const turnMagnitudeM = turnDir === 0
    ? 0
    : round2(clamp(
      style.isSpin
        ? Math.max(postBounceTurnM * 0.55, Math.abs(spinBreakVel * postToBatSec) * 0.2)
        : Math.max(postBounceTurnM, airSwingM),
      0,
      0.38
    ));

  const optimalContactTimeSec = bounceTimeSec + postToBatSec;
  const postToStumpsSec = Math.max(0.05, (BATTER_STUMPS_Z - pitchZ) / vz2);
  const projectedStumpX = pitchX + vx2 * postToStumpsSec;
  const projectedStumpY = Math.max(
    BALL_RADIUS_M,
    BALL_RADIUS_M + vy2 * postToStumpsSec - 0.5 * GRAVITY_MPS2 * postToStumpsSec * postToStumpsSec
  );

  return {
    ballNumber: state.ballsBowled + 1,
    bowlerStyle: style.id,
    bowlerLabel: isGoogly ? 'Leg Spin (Googly)' : (chosen.label || style.label),
    variation: chosen.id,
    variationLabel: chosen.label,
    tacticReason,
    targetZone,
    matchSituation,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
    bowlerId: state.activeBowler?.playerId || null,
    bowlerName: state.activeBowler?.name || null,
    bowlerShortName: state.activeBowler?.shortName || null,
    bowlerAttributes: {
      accuracy: round2(effectiveAccuracy),
      pace: clamp(Number(bowlerAttrs?.pace ?? (style.isSpin ? 52 : 82)), 20, 99),
      swing: round2(style.swingStrength * pitchSeamMult),
      spin: round2(style.spinStrength * pitchSpinMult),
      control: bowlerControl,
      consistency: round2(clamp(effectiveAccuracy * 100, 35, 99)),
      variation: clamp(Number(bowlerAttrs?.variation ?? 72), 20, 99),
    },
    pitchId: pitchCfg.id,
    bowlerX,
    speedKmh,
    swingDir,
    spinDir,
    isGoogly,
    showTrajectoryHint: Boolean(diffCfg.showTrajectoryHint),
    escalationLevel: escalationFactor,
    nearMissEmitted: false,
    pitchSpot: {
      x: pitchX,
      z: pitchZ,
      length,
      subLength,
      line,
      turnDir,
      turnMagnitudeM,
    },
    releasePos,
    preBounceVel: { x: vx1, y: vy1, z: vz1 },
    postBounceVel: { x: vx2, y: vy2, z: vz2 },
    axSwing,
    flightElapsedSec: 0,
    flightProgress: 0,
    inSweetSpotWindow: false,
    lbwPending: false,
    lbwImpact: null,
    bouncerDucked: false,
    stumpImpact: null,
    bounceTimeSec,
    optimalContactTimeSec,
    hasBounced: false,
    projectedAtStumps: {
      x: round2(projectedStumpX),
      y: round2(projectedStumpY),
    },
  };
}

function createInitialBallAtBowler(delivery) {
  return {
    x: delivery.releasePos.x,
    y: delivery.releasePos.y,
    z: BOWLER_RUNUP_START_Z,
    vx: 0,
    vy: 0,
    vz: 0,
    visible: false,
    rotation: { x: 0, y: 0, z: 0 },
    spinRate: { x: 0, y: 0, z: 0 },
    hasBouncedInPlay: false,
    bounceCountInPlay: 0,
    carryDistanceM: 0,
    radialDistM: Math.abs(BOWLER_RUNUP_START_Z),
    shotDistanceM: 0,
  };
}

function createInitialKeeperState(delivery) {
  const isSpin = Boolean(BOWLER_STYLES[delivery?.bowlerStyle]?.isSpin);
  const homeZ = isSpin ? KEEPER_SPIN_HOME_Z : KEEPER_PACE_HOME_Z;
  const stanceX = isSpin ? 0.14 : 0.18;
  return {
    x: stanceX,
    y: 0,
    z: homeZ,
    homeZ,
    gloveY: 0.82,
    action: 'crouch',
    actionProgress: 0,
    facingRad: Math.PI,
  };
}

function getBowlerHandTarget(bowler, delivery) {
  const runupP = clamp(bowler?.runupProgress || 0, 0, 1);
  const bx = Number.isFinite(bowler?.x) ? bowler.x : (delivery?.bowlerX ?? 0.34);
  const bz = Number.isFinite(bowler?.z) ? bowler.z : BOWLER_RUNUP_START_Z;
  return {
    x: round2(bx + 0.28),
    y: round2(1.45 + 0.63 * runupP),
    z: round2(bz),
  };
}

function getStrokeFootworkTargets(shotStyle, isFrontFoot) {
  switch (shotStyle) {
    case 'pull':
    case 'cut':
      return { weight: -1, stride: -0.3 };
    case 'drive':
      return { weight: 1, stride: 0.72 };
    case 'loft':
      return { weight: 0.92, stride: 0.66 };
    case 'sweep':
      return { weight: 0.84, stride: 0.6 };
    case 'unorthodox':
      return { weight: 0.75, stride: 0.48 };
    case 'helicopter':
      return { weight: 0.65, stride: 0.42 };
    case 'flick':
      return { weight: 0.78, stride: 0.54 };
    case 'leave':
      return { weight: 0.42, stride: 0.3 };
    case 'defend':
    default:
      return isFrontFoot ? { weight: 0.55, stride: 0.38 } : { weight: -0.5, stride: -0.2 };
  }
}

function createFreshBatState(
  aimDirectionDeg = 0,
  loft = false,
  pitchLength = 'good',
  bowler = null,
  delivery = null,
  shotIntent = null
) {
  const clampedDir = clamp(Number(aimDirectionDeg) || 0, -75, 75);
  const resolvedIntent = WCL_SHOT_INTENTS.includes(shotIntent)
    ? shotIntent
    : loft
      ? 'loft'
      : 'ground';
  return {
    aimDirectionDeg: clampedDir,
    loft: resolvedIntent === 'loft',
    shotIntent: resolvedIntent,
    isLeaving: false,
    isSwinging: false,
    hasSwungThisBall: false,
    isShadowSwing: false,
    isCheckSwing: false,
    swingPhase: 'idle',
    swingProgress: 0,
    swingElapsedSec: 0,
    swingDurationSec: BAT_SWING_DURATION_SEC,
    backliftFactor: 0,
    isFrontFoot: pitchLength !== 'short',
    swingDirectionDeg: clampedDir,
    swingLoft: resolvedIntent === 'loft',
    shotStyle: resolvedIntent === 'loft' ? 'loft' : resolvedIntent === 'defend' ? 'defend' : resolvedIntent === 'unorthodox' ? 'unorthodox' : 'drive',
    exactShotId: null,
    exactShotName: null,
    creaseOffsetX: 0,
    lastMoveDir: 0,
    shuffleTimerSec: 0,
    contactPoint: null,
    reachErrorM: null,
    contactQuality: null,
    missReason: null,
    timingGrade: null,
    timingDeltaMs: null,
    pendingContact: false,
    missEventPending: false,
    lastSwingTimestamp: null,
    triggerProgress: 0,
    reflexPose: 'guard',
    weightTransfer: 0,
    headTrackTarget: getBowlerHandTarget(bowler, delivery),
    footworkStrideM: 0,
    stanceTapPhase: 0,
    contactShowcaseTimerSec: 0,
    followHoldTimerSec: 0,
    celebrationPose: null,
  };
}

/* ============================================================================
 * 20 Addictive Game-Feel Mechanics — World Cricket League Native Integration
 * ============================================================================ */
export const CRICKET_TACTICAL_PERKS = Object.freeze([
  Object.freeze({
    id: 'powerplay-blaze',
    name: 'Powerplay Blaze',
    type: 'risk',
    description: 'Lofted and 360 shots ignite 50% faster Powerplay Pot escalation.',
    tags: Object.freeze(['flame', 'risk']),
    reactsTo: Object.freeze(['tempo', 'oil', 'wind']),
  }),
  Object.freeze({
    id: 'sweet-spot-metronome',
    name: 'Sweet-Spot Metronome',
    type: 'tempo',
    description: 'Widens Sweet Spot timing by 14% and slows Combo Meter decay.',
    tags: Object.freeze(['tempo', 'precision']),
    reactsTo: Object.freeze(['flame', 'risk']),
  }),
  Object.freeze({
    id: 'boundary-magnet',
    name: 'Boundary Magnet',
    type: 'economy',
    description: 'Boosts manual Powerplay Pot bank payouts by 35% every time you cash out.',
    tags: Object.freeze(['magnet', 'economy']),
    reactsTo: Object.freeze(['surge', 'power']),
  }),
  Object.freeze({
    id: 'aegis-guard',
    name: 'Aegis Crease Guard',
    type: 'survival',
    description: 'Shields one dot-ball pot bust each over and trims outer-edge risk.',
    tags: Object.freeze(['shield', 'survival']),
    reactsTo: Object.freeze(['frost', 'economy']),
  }),
  Object.freeze({
    id: 'momentum-core',
    name: 'Momentum Core',
    type: 'power',
    description: 'Middled hits charge Momentum Energy 40% faster and add 1 ball to Super Surge.',
    tags: Object.freeze(['surge', 'power']),
    reactsTo: Object.freeze(['magnet', 'risk']),
  }),
  Object.freeze({
    id: 'scoop-360-tool',
    name: '360 Ramp Master',
    type: 'tool',
    description: 'Opens the glinting Ramp and Upper-Cut shortcut behind the keeper for extra pace.',
    tags: Object.freeze(['tool', 'shortcut']),
    reactsTo: Object.freeze(['wind', 'tempo']),
  }),
  Object.freeze({
    id: 'pitch-catalyst',
    name: 'Pitch Catalyst',
    type: 'catalyst',
    description: 'Ignites pitch-surface reactions into explosive double-score bursts.',
    tags: Object.freeze(['oil', 'risk']),
    reactsTo: Object.freeze(['flame', 'surge']),
  }),
  Object.freeze({
    id: 'hawk-eye-lens',
    name: 'Hawk-Eye Read Lens',
    type: 'control',
    description: 'Extends special-delivery telegraph wind-ups by 0.2s for cleaner counters.',
    tags: Object.freeze(['frost', 'precision']),
    reactsTo: Object.freeze(['shock', 'shield']),
  }),
  Object.freeze({
    id: 'slipstream-drive',
    name: 'Slipstream Drive',
    type: 'mobility',
    description: 'Adds 5% bat exit velocity on drives and carries combo heat across overs.',
    tags: Object.freeze(['wind', 'tempo']),
    reactsTo: Object.freeze(['flame', 'tool']),
  }),
]);

export const CRICKET_TOOL_UNLOCKS = Object.freeze([
  Object.freeze({
    id: 'shortcut-lens',
    name: 'Ramp Gap Lens',
    unlockAtScore: 150,
    previewHint: 'Reach 150 match points to spotlight the glinting Ramp Gap behind the keeper',
    description: 'Highlights the hidden Ramp and Upper-Cut corridor on every short or full ball.',
    tags: Object.freeze(['tool', 'shortcut']),
  }),
  Object.freeze({
    id: 'phase-dash',
    name: '360 Unorthodox Boost',
    unlockAtScore: 400,
    previewHint: 'Reach 400 match points to unlock 360 Unorthodox Boost across all shots',
    description: 'Empowers Dilscoop, Reverse Sweep, and Upper Cut with sharper shortcut scaling.',
    tags: Object.freeze(['tool', 'tempo']),
  }),
  Object.freeze({
    id: 'surge-anchor',
    name: 'Momentum Surge Anchor',
    unlockAtScore: 800,
    previewHint: 'Reach 800 match points to unlock Momentum Surge Anchor for safer pot banking',
    description: 'Protects half of an unbanked Powerplay Pot once per match and boosts energy gain.',
    tags: Object.freeze(['tool', 'surge']),
  }),
]);

function nextMechanicsRand(seedHolder) {
  const next = (Math.imul(seedHolder.seed ^ 0x9e3779b9, 0x85ebca6b) + 0x7f4a7c15) >>> 0;
  seedHolder.seed = next;
  return (next % 1000000) / 1000000;
}

function mapBowlerStyleToCounterType(bowlerStyle = 'swing') {
  if (bowlerStyle === 'express_pace' || bowlerStyle === 'express') return HARD_COUNTER_TYPES.HEAVY;
  if (bowlerStyle === 'off_spin' || bowlerStyle === 'leg_spin' || bowlerStyle === 'spin') return HARD_COUNTER_TYPES.SWIFT;
  return HARD_COUNTER_TYPES.RANGED;
}

function mapShotToCounterType(shotContext = {}) {
  const style = String(shotContext.shotStyle || '').toLowerCase();
  const name = String(shotContext.shotName || '').toLowerCase();
  const intent = String(shotContext.shotIntent || '').toLowerCase();
  if (
    intent === 'unorthodox'
    || intent === 'loft'
    || shotContext.loft
    || /sweep|slog|loft|scoop|helicopter|switch/.test(name)
    || /sweep|loft/.test(style)
  ) {
    return HARD_COUNTER_TYPES.HEAVY;
  }
  if (/cut|pull|hook|flick|glance/.test(name) || /cut|pull/.test(style)) {
    return HARD_COUNTER_TYPES.RANGED;
  }
  return HARD_COUNTER_TYPES.SWIFT;
}

export function evaluateCricketHardCounter(bowlerStyle = 'swing', shotContext = null) {
  const threatType = mapBowlerStyleToCounterType(bowlerStyle);
  const threatMeta = HARD_COUNTER_META[threatType] || HARD_COUNTER_META.ranged;
  const recommendedCounterType = threatMeta.weakTo;
  const recommendedShotLabel = recommendedCounterType === HARD_COUNTER_TYPES.SWIFT
    ? 'Drive'
    : recommendedCounterType === HARD_COUNTER_TYPES.RANGED
      ? 'Cut or Pull'
      : 'Sweep or Loft';
  const threatLabel = threatType === HARD_COUNTER_TYPES.HEAVY
    ? 'Express Pace'
    : threatType === HARD_COUNTER_TYPES.SWIFT
      ? 'Spin'
      : 'Swing';

  if (!shotContext) {
    return {
      bowlerStyle,
      threatType,
      threatLabel,
      threatMeta,
      recommendedCounterType,
      recommendedShotLabel,
      playerType: null,
      outcome: 'neutral',
      multiplier: 1,
      label: `Counter ${threatLabel} with ${recommendedShotLabel}`,
    };
  }

  const playerType = mapShotToCounterType(shotContext);
  const result = evaluateHardCounter(playerType, threatType);
  return {
    bowlerStyle,
    threatType,
    threatLabel,
    threatMeta,
    recommendedCounterType,
    recommendedShotLabel,
    playerType,
    outcome: result.outcome,
    multiplier: result.multiplier,
    label: result.label,
  };
}

export function evaluateCricketTelegraph(delivery, ownedPerks = []) {
  if (!delivery) return null;
  const variation = String(delivery.variation || '').toLowerCase();
  const length = String(delivery.pitchSpot?.length || '').toLowerCase();
  let cue = null;
  let label = '';
  if (variation === 'yorker' || variation === 'wide_yorker' || length === 'yorker') {
    cue = 'yorker';
    label = 'Yorker Wind-Up';
  } else if (variation === 'bouncer' || variation === 'slower_bouncer') {
    cue = 'bouncer';
    label = 'Bouncer Tell';
  } else if (variation === 'googly' || variation === 'doosra' || variation === 'flipper' || variation === 'slider') {
    cue = 'googly';
    label = 'Mystery Wrist Flick';
  } else if (variation === 'slower_ball' || variation === 'off_cutter' || variation === 'leg_cutter') {
    cue = 'slower';
    label = 'Slower Back-of-Hand';
  }
  if (!cue) return null;

  const hasFrostLens = Array.isArray(ownedPerks) && ownedPerks.some((p) => p.id === 'hawk-eye-lens');
  const threat = createTelegraphedThreat({
    id: `${cue}-${delivery.variation || 'var'}`,
    kind: cue,
    windupSec: hasFrostLens ? 0.8 : 0.6,
    strikeSec: 0.14,
    recoverSec: 0.8,
  });
  return {
    ...threat,
    cue,
    label,
    variation,
  };
}

export function evaluateCricketHiddenShortcut({
  delivery = null,
  shotName = '',
  shotIntent = 'ground',
  directionDeg = 0,
  timingGrade = 'miss',
  timingQuality = 0,
  unlockedToolIds = [],
  ownedPerkIds = [],
} = {}) {
  const length = String(delivery?.pitchSpot?.length || 'good').toLowerCase();
  const isSpin = Boolean(BOWLER_STYLES[delivery?.bowlerStyle]?.isSpin);
  const glintActive = !isSpin && (length === 'short' || length === 'full' || length === 'yorker');
  const enhancedByLens = unlockedToolIds.includes('shortcut-lens') || ownedPerkIds.includes('scoop-360-tool');
  const aimHintDeg = length === 'short' ? 64 : -62;
  const basePreview = {
    glintActive,
    enhancedByLens,
    zoneLabel: 'Ramp Gap Behind Keeper',
    aimHintDeg,
    triggered: false,
    bonusPct: 0,
    label: glintActive ? 'Glint Behind Keeper' : '',
  };

  if (!glintActive || !shotName) {
    return basePreview;
  }

  const isRampOrUpper = shotIntent === 'unorthodox'
    || /dilscoop|upper cut|reverse sweep|paddle sweep|late cut/i.test(String(shotName))
    || Math.abs(Number(directionDeg) || 0) >= 56;
  const baseSkill = timingGrade === 'perfect'
    ? Math.max(0.88, Number(timingQuality) || 0.9)
    : timingGrade === 'good'
      ? Math.max(0.68, Number(timingQuality) || 0.7)
      : 0.3;
  const minSkill = ownedPerkIds.includes('scoop-360-tool') || unlockedToolIds.includes('phase-dash') ? 0.58 : 0.65;
  const evalRes = evaluateHiddenShortcut({
    spotted: isRampOrUpper,
    skillScore: baseSkill,
    minSkill,
    baseBonusPct: enhancedByLens ? 13 : 12,
  });

  return {
    ...basePreview,
    triggered: evalRes.triggered,
    bonusPct: evalRes.bonusPct,
    label: evalRes.triggered ? `Ramp Gap Shortcut +${evalRes.bonusPct}%` : basePreview.label,
  };
}

export function evaluateCricketClosingSpace({ ballsBowled = 0, maxBalls = 12, elapsedSec = 0 } = {}) {
  const safeMax = Number(maxBalls) > 0 ? Number(maxBalls) : 12;
  const ballsRemaining = Math.max(0, safeMax - Math.max(0, Number(ballsBowled) || 0));
  const closingCfg = createClosingSpace({
    steps: [
      { atSec: 25, radius: 0.85, penalty: 1 },
      { atSec: 55, radius: 0.72, penalty: 2 },
      { atSec: 85, radius: 0.58, penalty: 3 },
    ],
    initialRadius: 1,
    announceLeadSec: 10,
  });
  const timed = tickClosingSpace(closingCfg, elapsedSec);

  const inFinalOver = safeMax >= 6 && ballsRemaining <= 6;
  const announcingDeath = safeMax >= 12 && ballsRemaining > 6 && ballsRemaining <= 12;
  const inFinalThree = safeMax >= 6 && ballsRemaining <= 3;

  let currentRadius = timed.currentRadius;
  let nextRadius = timed.nextRadius;
  let warningActive = timed.warningActive;
  let outsidePenalty = timed.outsidePenalty;
  let stageLabel = 'Powerplay Open';

  if (inFinalThree) {
    currentRadius = 0.58;
    nextRadius = 0.58;
    warningActive = false;
    outsidePenalty = 3;
    stageLabel = 'Death Lockdown Ring';
  } else if (inFinalOver) {
    currentRadius = 0.72;
    nextRadius = 0.58;
    warningActive = ballsRemaining <= 4;
    outsidePenalty = 2;
    stageLabel = 'Death Field Tightened';
  } else if (announcingDeath) {
    currentRadius = Math.min(currentRadius, 0.88);
    nextRadius = 0.72;
    warningActive = true;
    outsidePenalty = Math.max(1, outsidePenalty);
    stageLabel = 'Death Ring Closing Next Over';
  }

  return {
    ...timed,
    currentRadius,
    nextRadius,
    warningActive,
    outsidePenalty,
    ballsRemaining,
    stageLabel,
  };
}

export function evaluateCricketSystemCollision({
  pitchId = 'balanced',
  bowlerStyle = 'swing',
  shotIntent = 'ground',
  loft = false,
  powerSpikeActive = false,
  overdriveActive = false,
  timingGrade = 'good',
  comboCount = 0,
  ownedPerks = [],
} = {}) {
  const tags = new Set();
  if (pitchId === 'dusty' || pitchId === 'dry') tags.add('dry');
  else if (pitchId === 'green') tags.add('green');
  else if (pitchId === 'flat') tags.add('wind');
  else tags.add('grass');

  const isSpin = bowlerStyle === 'off_spin' || bowlerStyle === 'leg_spin' || bowlerStyle === 'spin';
  if (isSpin) tags.add('spin');
  else if (bowlerStyle === 'express_pace' || bowlerStyle === 'express') tags.add('pace');
  else tags.add('wind');

  if (loft || shotIntent === 'loft' || shotIntent === 'unorthodox') tags.add('risk');
  if (powerSpikeActive || overdriveActive) tags.add('surge');
  if (timingGrade === 'perfect') tags.add('precision');
  if (comboCount >= 2) tags.add('tempo');

  if (Array.isArray(ownedPerks)) {
    for (const perk of ownedPerks) {
      for (const rawTag of perk?.tags || []) {
        const t = String(rawTag).toLowerCase();
        tags.add(t === 'flame' ? 'fire' : t);
      }
    }
  }

  const tagList = [...tags];
  let best = { collided: false, reactionId: null, label: '', multiplier: 1, effect: null, tags: [] };
  for (let i = 0; i < tagList.length; i += 1) {
    for (let j = i + 1; j < tagList.length; j += 1) {
      const res = resolveSystemCollision(tagList[i], tagList[j]);
      if (res.collided && res.multiplier > best.multiplier) {
        best = res;
      }
    }
  }
  return best;
}

function evaluateCricketToolUnlocks(arcadePoints = 0, previouslyUnlockedIds = []) {
  const base = evaluateToolUnlocks(arcadePoints, previouslyUnlockedIds);
  const byId = new Map(CRICKET_TOOL_UNLOCKS.map((t) => [t.id, t]));
  const mapTool = (t) => ({ ...(byId.get(t.id) || t), remainingScore: t.remainingScore });
  return {
    unlocked: base.unlocked.map(mapTool),
    lockedPreview: base.lockedPreview.map(mapTool),
    newlyUnlocked: base.newlyUnlocked.map(mapTool),
  };
}

export function createInitialCricketMechanics({
  personalBest = 0,
  targetRuns = null,
  maxWickets = 5,
  maxBalls = 12,
  pbGhost = null,
  storage = null,
  seed = 2026,
} = {}) {
  const safePb = Math.max(0, Math.floor(Number(personalBest) || 0));
  const resolvedGhost = pbGhost || loadBestGhost('world-cricket-league', { storage });
  const ghostRecorder = createGhostRecorder('world-cricket-league', { sampleIntervalSec: 1 });
  recordGhostSample(ghostRecorder, 0, 0);
  const ghostSplit = sampleGhostDelta(resolvedGhost, 0, 0, { unit: ' runs' });
  const baseSpike = createPowerSpike({ durationSec: 18, warningSec: 5 });

  return {
    pot: createPressYourLuckPot({ baseStep: 10, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 18, maxMultiplier: 5, maxRepeatSameMove: 3 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    powerSpike: {
      ...baseSpike,
      ballsRemaining: 0,
      totalBalls: 3,
      warningBalls: 1,
      cooldownBalls: 0,
    },
    surviveBallsLeft: 0,
    overdriveBallsLeft: 0,
    aegisAbsorbsLeft: 0,
    surgeAnchorUsed: false,
    ownedPerks: [],
    synergy: computeSynergyMultiplier([]),
    tacticalDraft: {
      open: false,
      overNumber: 0,
      options: [],
      title: 'End-of-Over Tactical Draft',
      subtitle: 'Pick one upgrade for the rest of this innings',
    },
    tools: evaluateCricketToolUnlocks(0, []),
    hardCounter: evaluateCricketHardCounter('swing', null),
    telegraph: null,
    hiddenShortcut: {
      glintActive: false,
      enhancedByLens: false,
      zoneLabel: 'Ramp Gap Behind Keeper',
      aimHintDeg: 62,
      triggered: false,
      bonusPct: 0,
      label: '',
    },
    comeback: computeComebackAssist({
      currentScore: 0,
      targetOrBest: targetRuns || safePb || 36,
      livesRemaining: maxWickets,
      maxLives: maxWickets,
    }),
    freeHitActive: false,
    freeHitGrantedThisMatch: false,
    closingSpace: evaluateCricketClosingSpace({ ballsBowled: 0, maxBalls, elapsedSec: 0 }),
    pacing: evaluateSessionPacing(0, { peakSec: 24, restSec: 8, climaxWave: 3 }),
    lastRiskReward: null,
    lastPerfectTiming: null,
    lastCollision: null,
    matchElapsedSec: 0,
    bonusPoints: 0,
    personalBest: safePb,
    ghostRecorder,
    pbGhost: resolvedGhost,
    ghostSplit,
    soClose: null,
    surpriseReward: null,
    rngSeed: ((Math.floor(Number(seed) || 2026)) ^ 0x517cc1b7) >>> 0,
  };
}

function prepareMechanicsForDelivery(state, delivery, overBreak) {
  const prev = state.mechanics || createInitialCricketMechanics({
    targetRuns: state.targetRuns,
    maxWickets: state.maxWickets,
    maxBalls: state.maxBalls,
    seed: state.seed,
  });
  const ownedPerks = Array.isArray(prev.ownedPerks) ? prev.ownedPerks : [];
  const ownedPerkIds = ownedPerks.map((p) => p.id);
  const unlockedToolIds = (prev.tools?.unlocked || []).map((t) => t.id);
  const seedHolder = { seed: prev.rngSeed >>> 0 };

  let tacticalDraft = {
    ...(prev.tacticalDraft || {}),
    open: false,
    options: [],
  };
  let aegisAbsorbsLeft = prev.aegisAbsorbsLeft || 0;
  if (overBreak?.active && !state.guidedPractice?.active) {
    const options = rollPickOneOfThree(ownedPerkIds, () => nextMechanicsRand(seedHolder), CRICKET_TACTICAL_PERKS);
    tacticalDraft = {
      open: true,
      overNumber: overBreak.completedOver || Math.floor((state.ballsBowled || 0) / 6),
      options,
      title: `Over ${overBreak.completedOver || 1} Tactical Draft`,
      subtitle: 'Pick one upgrade for the rest of this innings',
    };
    if (ownedPerkIds.includes('aegis-guard')) {
      aegisAbsorbsLeft = 1;
    }
  }

  const hardCounter = evaluateCricketHardCounter(delivery?.bowlerStyle || 'swing', null);
  const telegraph = state.guidedPractice?.active ? null : evaluateCricketTelegraph(delivery, ownedPerks);
  const hiddenShortcut = evaluateCricketHiddenShortcut({
    delivery,
    unlockedToolIds,
    ownedPerkIds,
  });
  const closingSpace = evaluateCricketClosingSpace({
    ballsBowled: state.ballsBowled || 0,
    maxBalls: state.maxBalls || 12,
    elapsedSec: prev.matchElapsedSec || 0,
  });
  const pacing = overBreak?.active
    ? {
      ...evaluateSessionPacing(prev.matchElapsedSec || 0, { peakSec: 24, restSec: 8, climaxWave: 3 }),
      phase: 'breathe',
      intensity: 0.2,
      isClimax: false,
      label: 'Over Break Breather',
    }
    : evaluateSessionPacing(prev.matchElapsedSec || 0, { peakSec: 24, restSec: 8, climaxWave: 3 });

  return {
    ...prev,
    hardCounter,
    telegraph,
    hiddenShortcut,
    closingSpace,
    pacing,
    tacticalDraft,
    aegisAbsorbsLeft,
    rngSeed: seedHolder.seed,
  };
}

function updateMechanicsOnBallFinalized(state, outcome, { baseRuns, runsScored, nextRuns, nextBallsBowled, nextWickets, nextStreak, isPractice }, events) {
  const prev = state.mechanics || createInitialCricketMechanics({
    targetRuns: state.targetRuns,
    maxWickets: state.maxWickets,
    maxBalls: state.maxBalls,
    seed: state.seed,
  });
  const ownedPerks = Array.isArray(prev.ownedPerks) ? prev.ownedPerks : [];
  const ownedPerkIds = ownedPerks.map((p) => p.id);
  const unlockedToolIds = (prev.tools?.unlocked || []).map((t) => t.id);
  const synergy = computeSynergyMultiplier(ownedPerks);

  const shotIntent = state.bat?.shotIntent || state.shotIntent || 'ground';
  const isLoft = Boolean(state.bat?.swingLoft || state.shotLoft || shotIntent === 'loft');
  const isRisky = isLoft || shotIntent === 'unorthodox' || Boolean(outcome.isSix);
  const riskReward = evaluateRiskReward({
    risky: isRisky,
    basePoints: Math.max(5, runsScored * 5),
    riskMultiplier: 3,
    safeMultiplier: 1,
  });

  const timingScale = getEffectiveTimingScale(state);
  const perfectTiming = outcome.timingDeltaMs !== null && outcome.timingDeltaMs !== undefined
    ? evaluatePerfectTiming(outcome.timingDeltaMs, {
      perfectWindowMs: 100 * timingScale,
      goodWindowMs: 260 * timingScale,
    })
    : { tier: 'miss', multiplier: 0, offsetMs: 999, label: 'Miss' };
  if (!outcome.isWicket && perfectTiming.tier === 'perfect' && runsScored > 0) {
    events.push({
      type: 'perfect_timing',
      multiplier: perfectTiming.multiplier,
      deltaMs: outcome.timingDeltaMs,
      label: perfectTiming.label,
    });
  }

  const hardCounter = evaluateCricketHardCounter(state.delivery?.bowlerStyle || 'swing', {
    shotStyle: state.bat?.shotStyle,
    shotName: outcome.shotName,
    shotIntent,
    loft: isLoft,
  });

  // #3 Combo Meter
  let combo = prev.combo || createComboMeter({ decaySec: 18, maxMultiplier: 5, maxRepeatSameMove: 3 });
  if (outcome.isWicket || (runsScored === 0 && (outcome.missReason || outcome.contactQuality === 'out_of_reach'))) {
    combo = createComboMeter({ decaySec: 18, maxMultiplier: 5, maxRepeatSameMove: 3 });
  } else if (runsScored > 0 && !outcome.isEdge) {
    const moveTag = outcome.exactShotId || outcome.shotName || shotIntent;
    combo = registerComboHit(combo, moveTag);
    events.push({
      type: 'combo_step',
      count: combo.count,
      multiplier: combo.multiplier,
      pitchStep: combo.pitchStep,
      heatLevel: combo.heatLevel,
      spamCapped: combo.spamCapped,
    });
  }

  // #2 Press Your Luck (manual bank ONLY; dot or wicket busts unbanked pot unless shielded!)
  let pot = prev.pot || createPressYourLuckPot({ baseStep: 10, maxStepMultiplier: 16 });
  let aegisAbsorbsLeft = prev.aegisAbsorbsLeft || 0;
  let surgeAnchorUsed = Boolean(prev.surgeAnchorUsed);
  const hadSurviveShield = (prev.surviveBallsLeft || 0) > 0;
  if (outcome.isWicket || runsScored === 0) {
    if (pot.unbanked > 0) {
      if (!outcome.isWicket && aegisAbsorbsLeft > 0) {
        aegisAbsorbsLeft -= 1;
      } else if (!outcome.isWicket && hadSurviveShield) {
        // Focus Slow-Mo survival shield protects unbanked pot on a dot ball
      } else if (unlockedToolIds.includes('surge-anchor') && !surgeAnchorUsed) {
        surgeAnchorUsed = true;
        const protectedHalf = Math.floor(pot.unbanked / 2);
        pot = {
          ...bustPressYourLuck(pot),
          unbanked: protectedHalf,
          step: protectedHalf > 0 ? 1 : 0,
        };
      } else {
        const busted = bustPressYourLuck(pot);
        pot = busted;
        if (busted.lostAmount > 0) {
          events.push({ type: 'pot_busted', lostAmount: busted.lostAmount });
        }
      }
    }
  } else if (isRisky || outcome.isBoundary4 || outcome.isSix) {
    const baseStep = ownedPerkIds.includes('powerplay-blaze') ? 15 : 10;
    pot = stepPressYourLuck(pot, baseStep);
    if (prev.powerSpike?.active && ownedPerkIds.includes('powerplay-blaze')) {
      pot = stepPressYourLuck(pot, baseStep);
    }
  }

  // #17 Hidden Shortcut (Ramp / Upper-Cut gap behind keeper)
  const timingQuality = outcome.timingGrade === 'perfect' ? 0.92 : outcome.timingGrade === 'good' ? 0.72 : 0.3;
  const hiddenShortcut = !outcome.isWicket && runsScored > 0
    ? evaluateCricketHiddenShortcut({
      delivery: state.delivery,
      shotName: outcome.shotName,
      shotIntent,
      directionDeg: outcome.shotDirDeg,
      timingGrade: outcome.timingGrade,
      timingQuality,
      unlockedToolIds,
      ownedPerkIds,
    })
    : prev.hiddenShortcut;
  if (hiddenShortcut?.triggered) {
    events.push({
      type: 'hidden_shortcut',
      bonusPct: hiddenShortcut.bonusPct,
      label: hiddenShortcut.label,
    });
  }

  // #20 Systems That Collide
  const lastCollision = evaluateCricketSystemCollision({
    pitchId: state.pitchId,
    bowlerStyle: state.delivery?.bowlerStyle || 'swing',
    shotIntent,
    loft: isLoft,
    powerSpikeActive: Boolean(prev.powerSpike?.active),
    overdriveActive: (prev.overdriveBallsLeft || 0) > 0,
    timingGrade: outcome.timingGrade,
    comboCount: combo.count,
    ownedPerks,
  });

  // #9 Telegraph Counter bonus
  const punishedTelegraph = Boolean(
    prev.telegraph
    && !outcome.isWicket
    && runsScored >= 4
  );
  if (punishedTelegraph) {
    events.push({
      type: 'telegraph_counter',
      cue: prev.telegraph.cue,
      label: prev.telegraph.label,
    });
  }

  // #8 One Resource, Two Uses — active skilled play ONLY, zero passive regen
  let energy = prev.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  if (!outcome.isWicket && runsScored > 0 && !outcome.isEdge) {
    let rawEnergyGain = 16;
    if (perfectTiming.tier === 'perfect') rawEnergyGain += 14;
    if (outcome.isBoundary4 || outcome.isSix) rawEnergyGain += 10;
    if (hiddenShortcut?.triggered) rawEnergyGain += 10;
    if (punishedTelegraph) rawEnergyGain += 8;
    if (ownedPerkIds.includes('momentum-core')) rawEnergyGain = Math.round(rawEnergyGain * 1.4);
    if (unlockedToolIds.includes('surge-anchor')) rawEnergyGain = Math.round(rawEnergyGain * 1.15);
    energy = earnEnergy(energy, rawEnergyGain);
  }

  // #10 Power Spike (Super Surge — 3 balls / 18s with 1-ball / 5s warning, rare cooldown)
  let powerSpike = prev.powerSpike || {
    ...createPowerSpike({ durationSec: 18, warningSec: 5 }),
    ballsRemaining: 0,
    totalBalls: 3,
    warningBalls: 1,
    cooldownBalls: 0,
  };
  if (powerSpike.active) {
    const nextBallsLeft = Math.max(0, (powerSpike.ballsRemaining || 1) - 1);
    if (nextBallsLeft <= 0) {
      powerSpike = {
        ...powerSpike,
        active: false,
        ballsRemaining: 0,
        remainingSec: 0,
        isEndingSoon: false,
        ratio: 0,
        cooldownBalls: 6,
      };
    } else {
      powerSpike = {
        ...powerSpike,
        ballsRemaining: nextBallsLeft,
        isEndingSoon: nextBallsLeft <= (powerSpike.warningBalls || 1) || powerSpike.remainingSec <= powerSpike.warningSec,
        ratio: round3(nextBallsLeft / Math.max(1, powerSpike.totalBalls || 3)),
      };
    }
  } else {
    const nextCooldown = Math.max(0, (powerSpike.cooldownBalls || 0) - 1);
    powerSpike = { ...powerSpike, cooldownBalls: nextCooldown };
    if (!isPractice && !outcome.isWicket && nextCooldown === 0 && (nextStreak >= 3 || combo.count >= 4)) {
      const spikeBalls = ownedPerkIds.includes('momentum-core') ? 4 : 3;
      const triggered = triggerPowerSpike(powerSpike, { durationSec: spikeBalls * 6, warningSec: 5 });
      powerSpike = {
        ...triggered,
        ballsRemaining: spikeBalls,
        totalBalls: spikeBalls,
        warningBalls: 1,
        isEndingSoon: false,
        cooldownBalls: 0,
      };
      events.push({
        type: 'power_spike_start',
        ballsRemaining: spikeBalls,
        durationSec: powerSpike.durationSec,
      });
    }
  }

  // Compute match arcade bonus points (scaled by synergy, combo, hard counter, collision, shortcut)
  let bonusPointsDelta = 0;
  if (!outcome.isWicket && runsScored > 0) {
    const baseActionPts = riskReward.points + (perfectTiming.tier === 'perfect' ? 15 : 0);
    const shortcutMult = hiddenShortcut?.triggered ? (1 + hiddenShortcut.bonusPct / 100) : 1;
    const collisionMult = lastCollision?.collided ? lastCollision.multiplier : 1;
    const spikeMult = powerSpike.active ? 1.5 : 1;
    const telegraphBonus = punishedTelegraph ? 25 : 0;
    bonusPointsDelta = Math.round(
      baseActionPts * combo.multiplier * hardCounter.multiplier * synergy.multiplier * shortcutMult * collisionMult * spikeMult,
    ) + telegraphBonus;
  }
  const nextBonusPoints = (prev.bonusPoints || 0) + bonusPointsDelta;

  // #19 Tools That Open the World
  const arcadeTotal = nextRuns * 10 + nextBonusPoints;
  const tools = evaluateCricketToolUnlocks(arcadeTotal, unlockedToolIds);
  for (const newTool of tools.newlyUnlocked) {
    events.push({
      type: 'tool_unlocked',
      toolId: newTool.id,
      toolName: newTool.name,
    });
  }

  // #11 Comeback Assist (fades to 0 as player catches up; fair deficit-scaled chance, never auto-win)
  const comebackBase = computeComebackAssist({
    currentScore: nextRuns,
    targetOrBest: state.targetRuns || prev.personalBest || 36,
    livesRemaining: Math.max(0, (state.maxWickets || 5) - nextWickets),
    maxLives: state.maxWickets || 5,
  });
  const freeHitGrantedThisMatch = Boolean(prev.freeHitGrantedThisMatch);
  const nextBallsRem = state.maxBalls !== null ? Math.max(0, state.maxBalls - nextBallsBowled) : 99;
  const freeHitReady = Boolean(
    !isPractice
    && !freeHitGrantedThisMatch
    && comebackBase.active
    && comebackBase.deficitRatio >= 0.55
    && nextBallsBowled >= 3
    && nextBallsRem >= 2
  );
  const comeback = {
    ...comebackBase,
    freeHitReady,
  };
  if (comeback.active && !outcome.isWicket && runsScored > 0) {
    energy = earnEnergy(energy, Math.round(comeback.boostChance * 25));
  }
  const freeHitActive = false;

  // #12 Closing Space
  const closingSpace = evaluateCricketClosingSpace({
    ballsBowled: nextBallsBowled,
    maxBalls: state.maxBalls || 12,
    elapsedSec: prev.matchElapsedSec || 0,
  });

  // #16 Race Your Ghost
  const ghostRecorder = prev.ghostRecorder
    ? { ...prev.ghostRecorder, samples: [...prev.ghostRecorder.samples] }
    : createGhostRecorder('world-cricket-league', { sampleIntervalSec: 1 });
  recordGhostSample(ghostRecorder, nextBallsBowled, nextRuns);
  const ghostSplit = sampleGhostDelta(prev.pbGhost, nextBallsBowled, nextRuns, { unit: ' runs' });

  const nextMechanics = {
    ...prev,
    pot,
    combo,
    energy,
    powerSpike,
    surviveBallsLeft: Math.max(0, (prev.surviveBallsLeft || 0) - 1),
    overdriveBallsLeft: Math.max(0, (prev.overdriveBallsLeft || 0) - 1),
    aegisAbsorbsLeft,
    surgeAnchorUsed,
    synergy,
    tools,
    hardCounter,
    hiddenShortcut,
    comeback,
    freeHitActive,
    freeHitGrantedThisMatch,
    closingSpace,
    lastRiskReward: riskReward,
    lastPerfectTiming: perfectTiming,
    lastCollision,
    bonusPoints: nextBonusPoints,
    ghostRecorder,
    ghostSplit,
  };

  return {
    mechanics: nextMechanics,
    summary: {
      baseRuns,
      surgeMultiplier: runsScored > baseRuns && baseRuns > 0 ? Math.round(runsScored / baseRuns) : 1,
      bonusPointsDelta,
      riskReward,
      perfectTiming,
      hardCounter,
      hiddenShortcut,
      systemCollision: lastCollision,
      punishedTelegraph,
    },
  };
}

function finalizeMechanicsOnMatchEnd(state, { won = false, storage = null } = {}) {
  const prev = state.mechanics || createInitialCricketMechanics({
    targetRuns: state.targetRuns,
    maxWickets: state.maxWickets,
    maxBalls: state.maxBalls,
    seed: state.seed,
  });
  const seedHolder = { seed: prev.rngSeed >>> 0 };
  const soClose = computeSoCloseProgress({
    score: state.runs || 0,
    personalBest: prev.personalBest || 0,
    targetGoal: state.targetRuns || prev.personalBest || 0,
    unit: 'runs',
  });
  const surpriseReward = rollSurpriseReward('world-cricket-league', {
    score: (state.runs || 0) * 10 + (prev.bonusPoints || 0),
    won,
    rng: () => nextMechanicsRand(seedHolder),
    storage,
  });
  const ghostRecorder = prev.ghostRecorder
    ? { ...prev.ghostRecorder, samples: [...prev.ghostRecorder.samples] }
    : createGhostRecorder('world-cricket-league', { sampleIntervalSec: 1 });
  recordGhostSample(ghostRecorder, state.ballsBowled || 0, state.runs || 0);
  const ghostSave = saveGhostIfBest(ghostRecorder, state.runs || 0, { storage });
  return {
    ...prev,
    tacticalDraft: { ...(prev.tacticalDraft || {}), open: false, options: [] },
    soClose,
    surpriseReward,
    ghostRecorder,
    ghostSaved: ghostSave.saved,
    rngSeed: seedHolder.seed,
  };
}

export function bankCricketPot(state) {
  if (!state) return { state, events: [], bankedDelta: 0 };
  const prev = state.mechanics || createInitialCricketMechanics({ seed: state.seed });
  const bankedPot = bankPressYourLuck(prev.pot);
  const rawDelta = bankedPot.bankedDelta || 0;
  if (rawDelta <= 0) {
    return { state, events: [], bankedDelta: 0 };
  }
  const hasMagnet = Array.isArray(prev.ownedPerks) && prev.ownedPerks.some((p) => p.id === 'boundary-magnet');
  const synergyMult = prev.synergy?.multiplier || 1;
  const bankedDelta = Math.round(rawDelta * (hasMagnet ? 1.35 : 1) * synergyMult);
  const nextBonusPoints = (prev.bonusPoints || 0) + bankedDelta;
  const unlockedToolIds = (prev.tools?.unlocked || []).map((t) => t.id);
  const tools = evaluateCricketToolUnlocks((state.runs || 0) * 10 + nextBonusPoints, unlockedToolIds);
  const events = [{
    type: 'pot_banked',
    bankedDelta,
    rawDelta,
    totalBanked: bankedPot.banked,
  }];
  const commentary = generateCricketCommentary({
    type: 'mechanics_cue',
    cue: 'pot_banked',
    batterName: state.activeBatter?.shortName || state.activeBatter?.name || 'Batter',
    bankedDelta,
  });
  return {
    state: {
      ...state,
      commentary,
      mechanics: {
        ...prev,
        pot: bankedPot,
        bonusPoints: nextBonusPoints,
        tools,
      },
    },
    events,
    bankedDelta,
  };
}

export function spendCricketEnergy(state, mode = 'survive') {
  if (!state || (mode !== 'survive' && mode !== 'overdrive')) {
    return { state, events: [], spent: false, mode: null };
  }
  const prev = state.mechanics || createInitialCricketMechanics({ seed: state.seed });
  const res = spendEnergy(prev.energy, mode);
  if (!res.spent) {
    return { state, events: [], spent: false, mode: null };
  }
  const nextEnergy = {
    current: res.current,
    max: res.max,
    surviveCost: res.surviveCost,
    overdriveCost: res.overdriveCost,
    uses: res.uses,
  };
  const label = mode === 'survive' ? 'Focus Slow-Mo Active' : 'Power Surge 2x Active';
  const events = [{
    type: 'energy_spend',
    mode,
    cost: res.cost,
    label,
  }];
  const commentary = generateCricketCommentary({
    type: 'mechanics_cue',
    cue: mode === 'survive' ? 'energy_survive' : 'energy_overdrive',
    batterName: state.activeBatter?.shortName || state.activeBatter?.name || 'Batter',
  });
  return {
    state: {
      ...state,
      commentary,
      mechanics: {
        ...prev,
        energy: nextEnergy,
        surviveBallsLeft: mode === 'survive' ? Math.max(1, (prev.surviveBallsLeft || 0) + 1) : (prev.surviveBallsLeft || 0),
        overdriveBallsLeft: mode === 'overdrive' ? Math.max(1, (prev.overdriveBallsLeft || 0) + 1) : (prev.overdriveBallsLeft || 0),
      },
    },
    events,
    spent: true,
    mode,
  };
}

export function selectCricketTacticalPerk(state, perkOrId) {
  if (!state) return { state, events: [], perk: null, synergy: computeSynergyMultiplier([]) };
  const prev = state.mechanics || createInitialCricketMechanics({ seed: state.seed });
  const perkId = typeof perkOrId === 'string' ? perkOrId : perkOrId?.id;
  const options = Array.isArray(prev.tacticalDraft?.options) && prev.tacticalDraft.options.length > 0
    ? prev.tacticalDraft.options
    : CRICKET_TACTICAL_PERKS;
  const perk = options.find((p) => p.id === perkId) || CRICKET_TACTICAL_PERKS.find((p) => p.id === perkId) || null;
  if (!perk) {
    return { state, events: [], perk: null, synergy: prev.synergy || computeSynergyMultiplier(prev.ownedPerks) };
  }
  const alreadyOwned = Array.isArray(prev.ownedPerks) && prev.ownedPerks.some((p) => p.id === perk.id);
  const ownedPerks = alreadyOwned ? [...prev.ownedPerks] : [...(prev.ownedPerks || []), perk];
  const synergy = computeSynergyMultiplier(ownedPerks);
  const aegisAbsorbsLeft = perk.id === 'aegis-guard' ? Math.max(1, prev.aegisAbsorbsLeft || 0) : (prev.aegisAbsorbsLeft || 0);
  const events = [{
    type: 'tactical_perk_selected',
    perk,
    synergy,
  }];
  const commentary = generateCricketCommentary({
    type: 'mechanics_cue',
    cue: 'tactical_perk',
    perkName: perk.name,
  });
  return {
    state: {
      ...state,
      commentary,
      mechanics: {
        ...prev,
        ownedPerks,
        synergy,
        aegisAbsorbsLeft,
        tacticalDraft: {
          ...(prev.tacticalDraft || {}),
          open: false,
          options: [],
        },
      },
    },
    events,
    perk,
    synergy,
  };
}

export function dismissCricketTacticalDraft(state) {
  if (!state || !state.mechanics?.tacticalDraft?.open) {
    return { state, events: [] };
  }
  return {
    state: {
      ...state,
      mechanics: {
        ...state.mechanics,
        tacticalDraft: {
          ...state.mechanics.tacticalDraft,
          open: false,
          options: [],
        },
      },
    },
    events: [],
  };
}

export function triggerCricketPowerSpike(state, overrides = {}) {
  if (!state) return { state, events: [] };
  const prev = state.mechanics || createInitialCricketMechanics({ seed: state.seed });
  const balls = Math.max(1, Math.round(Number(overrides.balls) || 3));
  const triggered = triggerPowerSpike(prev.powerSpike, {
    durationSec: overrides.durationSec ?? balls * 6,
    warningSec: overrides.warningSec ?? 5,
  });
  const powerSpike = {
    ...triggered,
    ballsRemaining: balls,
    totalBalls: balls,
    warningBalls: 1,
    isEndingSoon: balls <= 1,
    cooldownBalls: 0,
  };
  const commentary = generateCricketCommentary({
    type: 'mechanics_cue',
    cue: 'power_spike',
    batterName: state.activeBatter?.shortName || state.activeBatter?.name || 'Batter',
  });
  return {
    state: {
      ...state,
      commentary,
      mechanics: {
        ...prev,
        powerSpike,
      },
    },
    events: [{ type: 'power_spike_start', ballsRemaining: balls, durationSec: powerSpike.durationSec }],
  };
}

export function activateCricketComebackFreeHit(state) {
  if (!state?.mechanics?.comeback?.freeHitReady || state.mechanics.freeHitGrantedThisMatch) {
    return { state, events: [], activated: false };
  }
  const commentary = generateCricketCommentary({
    type: 'mechanics_cue',
    cue: 'comeback_free_hit',
  });
  return {
    state: {
      ...state,
      commentary,
      mechanics: {
        ...state.mechanics,
        freeHitActive: true,
        freeHitGrantedThisMatch: true,
        comeback: {
          ...state.mechanics.comeback,
          freeHitReady: false,
        },
      },
    },
    events: [{ type: 'comeback_free_hit', deficitRatio: state.mechanics.comeback.deficitRatio }],
    activated: true,
  };
}

export function createInstantRematchState(prevState, rng) {
  if (!prevState) return createCricketMatchState({ rng });
  const bestRuns = Math.max(
    Number(prevState.mechanics?.personalBest) || 0,
    Number(prevState.runs) || 0,
  );
  return createCricketMatchState({
    mode: prevState.mode,
    overs: prevState.oversLimit,
    pitchId: prevState.pitchId,
    userXIIds: prevState.userXIIds,
    playerTeamId: prevState.playerTeam?.id,
    opponentTeamId: prevState.opponentTeam?.id,
    stageIndex: prevState.stageIndex,
    seriesWins: prevState.seriesWins,
    seriesLosses: prevState.seriesLosses,
    difficulty: prevState.difficulty,
    seed: ((Number(prevState.seed) || 2026) + 17) >>> 0,
    carryScore: prevState.carryScore || 0,
    fixedTargetRuns: prevState.fixedTargetRuns,
    challengeMeta: prevState.challengeMeta,
    personalBest: bestRuns,
    pbGhost: prevState.mechanics?.pbGhost || null,
    rng,
  });
}

export function createCricketMatchState({
  mode = 'blitz',
  overs = null,
  pitchId = 'balanced',
  userXIIds = null,
  teamId,
  playerTeamId,
  opponentTeamId = null,
  stageIndex,
  leagueStageIndex,
  seriesWins = 0,
  seriesLosses = 0,
  difficulty = 'medium',
  seed = 2026,
  carryScore = 0,
  fixedTargetRuns = null,
  challengeMeta = null,
  personalBest = 0,
  pbGhost = null,
  storage = null,
  rng,
} = {}) {
  const modeCfg = getCricketMode(mode);
  const difficultyConfig = getCricketDifficulty(difficulty);
  const playerTeam = getCricketTeam(playerTeamId || teamId || 'ind');
  const rawStageIdx = leagueStageIndex !== undefined ? leagueStageIndex : stageIndex;

  let leagueStage = null;
  if (modeCfg.id === 'world_cup') {
    const safeStageIdx = clamp(Math.floor(Number(rawStageIdx) || 0), 0, WCL_LEAGUE_STAGES.length - 1);
    leagueStage = WCL_LEAGUE_STAGES[safeStageIdx];
  } else if (modeCfg.id === 'test_series') {
    const safeStageIdx = clamp(Math.floor(Number(rawStageIdx) || 0), 0, WCL_TEST_STAGES.length - 1);
    leagueStage = WCL_TEST_STAGES[safeStageIdx];
  }

  const opponentTeam = opponentTeamId && opponentTeamId !== playerTeam.id
    ? getCricketTeam(opponentTeamId)
    : getOpponentTeam(
      playerTeam.id,
      leagueStage ? leagueStage.opponentOffset : 1
    );

  const allowedOvers = getAllowedOversForMode(modeCfg.id);
  const requestedOvers = Number(overs);
  const selectedOvers = allowedOvers.includes(requestedOvers) ? requestedOvers : modeCfg.defaultOvers;
  const maxBalls = selectedOvers * 6;
  const maxWickets = getWicketsForOvers(selectedOvers);

  const userXI = resolvePlayingXI(playerTeam.id, userXIIds);
  const opponentXI = getDefaultPlayingXI(opponentTeam.id);
  const pitchConfig = getCricketPitch(pitchId);

  const safeSeed = Math.floor(Number(seed) || 2026);
  const initSeed = (Math.imul((safeSeed ^ 0x9e3779b9), 0x85ebca6b) >>> 0);
  const rngCtx = { seed: initSeed };
  const firstInningsRngCtx = { seed: (initSeed ^ 0x27d4eb2d) >>> 0 };
  const rawFirstInnings = simulateFirstInningsTarget({
    userXI,
    opponentXI,
    overs: selectedOvers,
    pitchId: pitchConfig.id,
    mode: modeCfg.id,
    difficulty: difficultyConfig.id,
    rng: () => drawRand(firstInningsRngCtx, rng),
  });
  const normalizedChallengeMeta = challengeMeta && typeof challengeMeta === 'object'
    ? { ...challengeMeta }
    : null;
  const parsedFixedTarget = fixedTargetRuns !== null && fixedTargetRuns !== undefined
    ? Number(fixedTargetRuns)
    : Number.NaN;
  const parsedChallengeTarget = normalizedChallengeMeta?.targetRuns !== null
    && normalizedChallengeMeta?.targetRuns !== undefined
    ? Number(normalizedChallengeMeta.targetRuns)
    : Number.NaN;
  const hasFixedTarget = Number.isFinite(parsedFixedTarget) && parsedFixedTarget >= 1;
  const hasChallengeTarget = !hasFixedTarget
    && Number.isFinite(parsedChallengeTarget)
    && parsedChallengeTarget >= 1;
  const hasLockedTarget = hasFixedTarget || hasChallengeTarget;
  const targetRuns = hasFixedTarget
    ? Math.round(parsedFixedTarget)
    : hasChallengeTarget
      ? Math.round(parsedChallengeTarget)
      : rawFirstInnings.targetRuns;
  const lockedOpponentRuns = Math.max(0, targetRuns - 1);
  const firstInningsSummary = hasLockedTarget
    ? {
      ...rawFirstInnings,
      runs: lockedOpponentRuns,
      opponentRuns: lockedOpponentRuns,
      targetRuns,
      summaryText: normalizedChallengeMeta
        ? Number(normalizedChallengeMeta.challengerRuns) > 0
          ? `Challenge from ${normalizedChallengeMeta.challengerName || 'Player'}: Beat ${Number(normalizedChallengeMeta.challengerRuns)} runs — Target ${targetRuns}`
          : `Challenge from ${normalizedChallengeMeta.challengerName || 'Player'} — Target ${targetRuns} (${selectedOvers} ov · ${pitchConfig.label})`
        : `1st Inns: ${lockedOpponentRuns} (${selectedOvers} ov) on ${pitchConfig.label} — Target ${targetRuns}`,
    }
    : rawFirstInnings;
  const safeCarry = Math.max(0, Math.floor(Number(carryScore) || 0));
  const scorecard = createInitialScorecard(userXI);
  const bowlingCard = createOpponentBowlingCard(opponentXI);
  const opponentBowlingOrder = bowlingCard.map((b) => b.playerId);
  const activeBatter = userXI[0] || null;

  const baseState = {
    mode: modeCfg.id,
    difficulty: difficultyConfig.id,
    difficultyConfig,
    seed: safeSeed,
    fixedTargetRuns: hasLockedTarget ? targetRuns : null,
    challengeMeta: normalizedChallengeMeta,
    oversLimit: selectedOvers,
    pitchId: pitchConfig.id,
    pitchConfig,
    userXI,
    userXIIds: userXI.map((p) => p.id),
    opponentXI,
    firstInningsSummary,
    phase: 'ready',
    status: 'playing',
    isTied: false,
    isSuperOver: false,
    matchOutcome: null,
    resultSummary: null,
    playerTeam,
    opponentTeam,
    stageIndex: leagueStage ? leagueStage.index : 0,
    leagueStage,
    seriesWins: Math.max(0, Math.floor(Number(seriesWins) || 0)),
    seriesLosses: Math.max(0, Math.floor(Number(seriesLosses) || 0)),
    runs: 0,
    carryScore: safeCarry,
    score: safeCarry,
    wickets: 0,
    maxWickets,
    ballsBowled: 0,
    maxBalls,
    oversText: '0.0',
    ballsRemaining: maxBalls,
    targetRuns,
    runsNeeded: targetRuns,
    requiredRunRate: maxBalls > 0 ? round2((targetRuns / maxBalls) * 6) : 0,
    matchSituation: 'powerplay',
    bowlerCelebration: null,
    wicketReplay: null,
    wicketSequence: null,
    dismissedBatterWalkOff: null,
    teamCelebration: null,
    batterWalkIn: null,
    overBreak: null,
    replayBuffer: [],
    replaySampleTimerSec: 0,
    aiPlan: null,
    overHistory: [],
    currentOver: [],
    scorecard,
    strikerIndex: 0,
    nonStrikerIndex: 1,
    nextBatterIndex: 2,
    activeBatter,
    activeBatterHandedness: resolveBatterHandedness(activeBatter),
    nonStriker: userXI[1] || null,
    partnership: { runs: 0, balls: 0 },
    fallOfWickets: [],
    bowlingCard,
    opponentBowlingOrder,
    activeBowlerIndex: 0,
    activeBowler: bowlingCard[0] || null,
    streakBoundaries: 0,
    bestBoundaryStreak: 0,
    sixes: 0,
    fours: 0,
    highestShotM: 0,
    longestSixM: 0,
    shotHistory: [],
    strikeRate: 0,
    milestonesReached: [],
    endlessTier: 1,
    aimDirectionDeg: 0,
    shotLoft: false,
    shotIntent: 'ground',
    phaseTimerSec: 0,
    ballInPlayElapsedSec: 0,
    hawkEyeSampleTimerSec: 0,
    rngState: rngCtx.seed,
    delivery: null,
    bowler: {
      x: 0.34,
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
      style: 'swing',
      homeMarkX: 0.34,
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
    },
    broadcastLed: createInactiveBroadcastLed(),
    ball: null,
    bat: createFreshBatState(0, false, 'good'),
    keeper: createInitialKeeperState(null),
    stumpDebris: createIntactStumpDebris(),
    fieldPreset: {
      id: WCL_FIELD_PRESETS.attacking.id,
      label: WCL_FIELD_PRESETS.attacking.label,
      shortLabel: WCL_FIELD_PRESETS.attacking.shortLabel,
    },
    fielding: createInitialFieldingState(),
    pendingFieldingOutcome: null,
    fielders: createFielders('attacking'),
    fieldReadiness: {
      ready: true,
      waitingForFielders: false,
      displacedCount: 0,
      misalignedCount: 0,
      maxDisplacedDistM: 0,
    },
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    lastShot: null,
    lastTimingFeedback: null,
    ballBanner: null,
    activeShotContext: null,
    inningsOverReason: null,
    guidedPractice: null,
    drs: createInitialDrsState(1),
    pendingLbwContext: null,
    commentary: `${playerTeam.name} chase ${targetRuns} from ${selectedOvers} overs on the ${pitchConfig.label} surface.`,
    drama: createInitialDramaState({ targetRuns, maxBalls, wickets: 0, maxWickets }),
    mechanics: createInitialCricketMechanics({
      personalBest,
      targetRuns,
      maxWickets,
      maxBalls,
      pbGhost,
      storage,
      seed: safeSeed,
    }),
  };

  return prepareNextDelivery(baseState, rng);
}

export function createGuidedPracticeState({
  playerTeamId = 'ind',
  opponentTeamId = 'aus',
  difficulty = 'medium',
  seed = 2026,
  rng,
} = {}) {
  const base = createCricketMatchState({
    mode: 'blitz',
    overs: 2,
    pitchId: 'balanced',
    playerTeamId,
    opponentTeamId,
    difficulty,
    seed,
    rng,
  });
  const practiceBase = {
    ...base,
    aimDirectionDeg: 0,
    shotLoft: false,
    guidedPractice: {
      active: true,
      completed: false,
      ballIndex: 0,
      totalBalls: WCL_GUIDED_PRACTICE_BALLS.length,
      completedBalls: 0,
      attemptsOnBall: 0,
      currentSpec: WCL_GUIDED_PRACTICE_BALLS[0],
      lastAttemptResult: null,
      feedbackText: null,
      slowMoFactor: 1,
      inCueWindow: false,
      cueEmittedThisBall: false,
    },
  };
  return prepareNextDelivery(practiceBase, rng);
}

export function prepareNextDelivery(state, rng, options = {}) {
  if (!state) return state;
  if (
    state.phase === 'innings_over'
    || state.phase === 'stage_won'
    || state.phase === 'victory'
    || state.phase === 'super_over_ready'
    || state.status === 'super_over_ready'
    || state.guidedPractice?.completed
  ) {
    return state;
  }

  const rngCtx = { seed: state.rngState >>> 0 };
  const nextDrama = refreshDramaForNextDelivery(state);

  let nextBowlerIndex = state.activeBowlerIndex || 0;
  let nextActiveBowler = state.activeBowler || null;
  if (
    !state.guidedPractice?.active
    && Array.isArray(state.bowlingCard)
    && state.bowlingCard.length > 0
  ) {
    const overIdx = Math.floor((state.ballsBowled || 0) / 6);
    nextBowlerIndex = overIdx % state.bowlingCard.length;
    nextActiveBowler = state.bowlingCard[nextBowlerIndex];
  }

  const prepCtx = {
    ...state,
    activeBowlerIndex: nextBowlerIndex,
    activeBowler: nextActiveBowler,
    drama: nextDrama,
  };
  const delivery = buildDeliveryPlan(prepCtx, rngCtx, rng);
  const tendencies = analyzeBatterTendencies(prepCtx);
  const presetKey = selectFieldPresetId(prepCtx, delivery, tendencies);
  const preset = WCL_FIELD_PRESETS[presetKey] || WCL_FIELD_PRESETS.attacking;
  const situation = computeMatchSituation(prepCtx);

  const preserveBowlerReturn = !options.snapToHome
    && !options.enableWalkIn
    && state.phase === 'ball_result'
    && !(state.ballsBowled > 0 && state.ballsBowled % 6 === 0)
    && state.bowler
    && Number.isFinite(Number(state.bowler.z))
    && Math.hypot(
      delivery.bowlerX - (Number(state.bowler.x) || 0),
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
      style: delivery.bowlerStyle || nextActiveBowler?.style || 'swing',
      homeMarkX: delivery.bowlerX,
      homeMarkZ: BOWLER_RUNUP_START_Z,
      fieldingAction: 'jog_back',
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
    }
    : {
      x: delivery.bowlerX,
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
      style: delivery.bowlerStyle || nextActiveBowler?.style || 'swing',
      homeMarkX: delivery.bowlerX,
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

  const enableWalkIn = Boolean(options && options.enableWalkIn && !state.guidedPractice?.active);
  const prevSeq = state.wicketSequence || state.wicketReplay || null;
  const walkInIncoming = enableWalkIn
    ? (prevSeq?.incomingBatter || null)
    : null;
  const walkInDismissed = enableWalkIn
    ? (prevSeq?.dismissedBatter || null)
    : null;
  const batterWalkIn = walkInIncoming
    ? createBatterWalkInState({
      incomingBatter: walkInIncoming,
      dismissedBatter: walkInDismissed,
    })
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
      dismissedBatter: walkInDismissed,
      incomingBatter: walkInIncoming,
      visibleBatter: walkInIncoming,
      dismissalType: prevSeq?.dismissalType || state.lastShot?.dismissalType || null,
      bowlerCelebration: null,
      bowlerName: nextActiveBowler?.shortName || nextActiveBowler?.name || 'Bowler',
    }
    : null;
  const overBreak = Boolean(options && options.skipOverBreak)
    ? null
    : createOverBreakState(state, nextActiveBowler);

  const aiPlan = {
    tacticReason: delivery.tacticReason || 'discipline_channel',
    targetZone: delivery.targetZone || delivery.pitchSpot?.line || 'off',
    dominantZone: tendencies.dominantZone,
    loftBias: tendencies.loftBias,
    predictableShot: tendencies.predictableShot,
    isNewBatter: tendencies.isNewBatter,
    handedness: tendencies.handedness,
    requiredRunRate: situation.requiredRunRate,
    matchSituation: situation.matchSituation,
  };

  const nextGuidedPractice = state.guidedPractice
    ? {
      ...state.guidedPractice,
      slowMoFactor: 1,
      inCueWindow: false,
      cueEmittedThisBall: false,
    }
    : null;

  const nextBat = createFreshBatState(
    state.aimDirectionDeg,
    state.shotLoft,
    delivery.pitchSpot.length,
    bowler,
    delivery,
    state.shotIntent
  );
  const nextFielders = buildFieldersForNextDelivery(state, presetKey, delivery, {
    snapToHome: Boolean(options && options.snapToHome),
  });
  const fieldReadiness = evaluateFieldReadiness(nextFielders, nextBat.creaseOffsetX || 0, bowler);
  const nextMechanics = prepareMechanicsForDelivery(state, delivery, overBreak);

  return {
    ...state,
    phase: 'ready',
    status: 'playing',
    activeBatterHandedness: resolveBatterHandedness(state.activeBatter),
    activeBowlerIndex: nextBowlerIndex,
    activeBowler: nextActiveBowler,
    endlessTier: 1 + Math.floor(state.ballsBowled / 6),
    phaseTimerSec: 0,
    ballInPlayElapsedSec: 0,
    hawkEyeSampleTimerSec: 0,
    replaySampleTimerSec: 0,
    replayBuffer: [],
    wicketReplay: null,
    wicketSequence,
    dismissedBatterWalkOff: null,
    teamCelebration: null,
    batterWalkIn,
    overBreak,
    bowlerCelebration: null,
    broadcastLed: createInactiveBroadcastLed(),
    matchSituation: situation.matchSituation,
    requiredRunRate: situation.requiredRunRate,
    aiPlan,
    rngState: rngCtx.seed,
    delivery,
    bowler,
    ball: createInitialBallAtBowler(delivery),
    bat: nextBat,
    keeper: createInitialKeeperState(delivery),
    stumpDebris: createIntactStumpDebris(),
    fieldPreset: {
      id: preset.id,
      label: preset.label,
      shortLabel: preset.shortLabel,
    },
    fielding: createInitialFieldingState(),
    pendingFieldingOutcome: null,
    fielders: nextFielders,
    fieldReadiness,
    hawkEyeDelivery: [],
    hawkEyeShot: [],
    ballBanner: null,
    activeShotContext: null,
    drs: createInitialDrsState(state.drs?.reviewsLeft ?? 1),
    pendingLbwContext: null,
    guidedPractice: nextGuidedPractice,
    drama: nextDrama,
    mechanics: nextMechanics,
  };
}

export function createSuperOverState(prevState, rng) {
  if (!prevState) return null;
  const rngCtx = { seed: ((prevState.rngState || prevState.seed || 2026) ^ 0x50e400e7) >>> 0 };
  const superTarget = clamp(Math.floor(randRange(8, 19, rngCtx, rng)), 8, 18);
  const base = createCricketMatchState({
    mode: prevState.mode || 'blitz',
    overs: prevState.oversLimit || 2,
    pitchId: prevState.pitchId || 'balanced',
    userXIIds: prevState.userXIIds || null,
    playerTeamId: prevState.playerTeam?.id || 'ind',
    opponentTeamId: prevState.opponentTeam?.id || null,
    stageIndex: prevState.stageIndex || 0,
    seriesWins: prevState.seriesWins || 0,
    seriesLosses: prevState.seriesLosses || 0,
    difficulty: prevState.difficulty || 'medium',
    seed: rngCtx.seed,
    carryScore: prevState.score || 0,
    fixedTargetRuns: superTarget,
    challengeMeta: prevState.challengeMeta || null,
    rng,
  });
  const commentary = generateCricketCommentary({
    type: 'super_over',
    targetRuns: superTarget,
    playerTeamCode: base.playerTeam?.code || 'IND',
  });
  return {
    ...base,
    isSuperOver: true,
    isTied: false,
    oversLimit: 1,
    maxBalls: 6,
    ballsRemaining: 6,
    maxWickets: 2,
    targetRuns: superTarget,
    runsNeeded: superTarget,
    firstInningsSummary: {
      ...base.firstInningsSummary,
      runs: superTarget - 1,
      opponentRuns: superTarget - 1,
      targetRuns: superTarget,
      overs: 1,
      summaryText: `Super Over: ${superTarget - 1} (1 ov) — Target ${superTarget}`,
    },
    drs: createInitialDrsState(1),
    commentary,
    drama: {
      ...base.drama,
      closeChase: true,
      runsNeeded: superTarget,
      ballsRemaining: 6,
      tensionLevel: 1.0,
      crowdExcitement: 1.0,
      crowdMood: 'tense',
      bannerLabel: `Super Over · Need ${superTarget} off 6`,
    },
  };
}

export function advanceLeagueStage(state, rng) {
  if (!state || (state.mode !== 'world_cup' && state.mode !== 'test_series')) {
    return state;
  }
  const stages = state.mode === 'test_series' ? WCL_TEST_STAGES : WCL_LEAGUE_STAGES;
  const nextStageIdx = state.stageIndex + 1;
  if (nextStageIdx >= stages.length) {
    return state;
  }
  return createCricketMatchState({
    mode: state.mode,
    overs: state.oversLimit,
    pitchId: state.pitchId,
    userXIIds: state.userXIIds,
    playerTeamId: state.playerTeam.id,
    opponentTeamId: state.mode === 'test_series' ? state.opponentTeam.id : null,
    leagueStageIndex: nextStageIdx,
    seriesWins: state.seriesWins || 0,
    seriesLosses: state.seriesLosses || 0,
    difficulty: state.difficulty,
    seed: (state.rngState ^ 0x51f15e) >>> 0,
    carryScore: state.score,
    rng,
  });
}

export function setShotIntent(state, intent = 'ground') {
  if (!state) return state;
  const nextIntent = WCL_SHOT_INTENTS.includes(intent) ? intent : 'ground';
  const nextLoft = nextIntent === 'loft';
  return {
    ...state,
    shotIntent: nextIntent,
    shotLoft: nextLoft,
    bat: {
      ...state.bat,
      shotIntent: nextIntent,
      loft: nextLoft,
    },
  };
}

export function setShotMode(state, loft) {
  if (!state) return state;
  const nextLoft = Boolean(loft);
  const nextIntent = nextLoft ? 'loft' : 'ground';
  return {
    ...state,
    shotLoft: nextLoft,
    shotIntent: nextIntent,
    bat: {
      ...state.bat,
      loft: nextLoft,
      shotIntent: nextIntent,
    },
  };
}

export function setAimDirection(state, directionDeg) {
  if (!state) return state;
  const clamped = clamp(Number(directionDeg) || 0, -75, 75);
  return {
    ...state,
    aimDirectionDeg: clamped,
    bat: {
      ...state.bat,
      aimDirectionDeg: clamped,
    },
  };
}

export function setBatterPosition(state, offsetX) {
  if (!state) return state;
  const isFlightPreSwing = state.phase === 'flight'
    && !(state.bat?.hasSwungThisBall && !state.bat?.isCheckSwing);
  if (state.phase !== 'ready' && state.phase !== 'runup' && !isFlightPreSwing) {
    return state;
  }
  const prevX = Number(state.bat?.creaseOffsetX) || 0;
  const clampedX = round2(clamp(Number(offsetX) || 0, BATTER_CREASE_MIN_X, BATTER_CREASE_MAX_X));
  const delta = clampedX - prevX;
  if (Math.abs(delta) < 0.001) {
    return state;
  }
  return {
    ...state,
    bat: {
      ...state.bat,
      creaseOffsetX: clampedX,
      lastMoveDir: delta > 0 ? 1 : -1,
      shuffleTimerSec: BATTER_SHUFFLE_DURATION_SEC,
    },
  };
}

export function moveBatterPosition(state, deltaX) {
  if (!state) return state;
  const currentX = Number(state.bat?.creaseOffsetX) || 0;
  const step = Number(deltaX) || 0;
  return setBatterPosition(state, currentX + step);
}

export function triggerLeaveBall(state, { timestamp } = {}) {
  if (!state) return state;
  const safeTimestamp = Number.isFinite(Number(timestamp)) ? Number(timestamp) : null;

  if (state.phase === 'ready' || state.phase === 'runup') {
    return {
      ...state,
      bat: {
        ...state.bat,
        isLeaving: true,
        isSwinging: true,
        isShadowSwing: true,
        isCheckSwing: false,
        hasSwungThisBall: false,
        swingPhase: 'downswing',
        swingProgress: 0,
        swingElapsedSec: 0,
        swingDurationSec: SHADOW_SWING_DURATION_SEC,
        isFrontFoot: true,
        shotStyle: 'leave',
        exactShotId: 'leave',
        exactShotName: 'Leave',
        reflexPose: 'leave',
        pendingContact: false,
        missEventPending: false,
        lastSwingTimestamp: safeTimestamp,
      },
    };
  }

  if (state.phase !== 'flight') {
    return state;
  }

  if (state.bat?.hasSwungThisBall && !state.bat?.isCheckSwing) {
    return state;
  }

  return {
    ...state,
    bat: {
      ...state.bat,
      isLeaving: true,
      isSwinging: true,
      isShadowSwing: false,
      isCheckSwing: false,
      hasSwungThisBall: true,
      swingPhase: 'followthrough',
      swingProgress: 0.45,
      swingElapsedSec: BAT_SWING_DURATION_SEC * 0.45,
      swingDurationSec: BAT_SWING_DURATION_SEC,
      isFrontFoot: true,
      shotStyle: 'leave',
      exactShotId: 'leave',
      exactShotName: 'Leave',
      reflexPose: 'leave',
      timingGrade: 'good',
      timingDeltaMs: 0,
      missReason: null,
      pendingContact: false,
      missEventPending: false,
      lastSwingTimestamp: safeTimestamp,
    },
  };
}

export function triggerBatSwing(state, { directionDeg, loft, shotIntent, timestamp } = {}) {
  if (!state) return state;
  const nextDir = directionDeg !== undefined
    ? clamp(Number(directionDeg) || 0, -75, 75)
    : state.aimDirectionDeg;
  const hasExplicitIntent = WCL_SHOT_INTENTS.includes(shotIntent);
  const resolvedIntent = hasExplicitIntent
    ? shotIntent
    : loft !== undefined
      ? (loft ? 'loft' : 'ground')
      : (WCL_SHOT_INTENTS.includes(state.shotIntent) ? state.shotIntent : (state.shotLoft ? 'loft' : 'ground'));
  const nextLoft = resolvedIntent === 'loft';
  const nextStateShotLoft = !hasExplicitIntent && loft !== undefined ? Boolean(loft) : state.shotLoft;
  const nextStateShotIntent = !hasExplicitIntent && loft !== undefined ? (loft ? 'loft' : 'ground') : (state.shotIntent || 'ground');
  const pitchLength = state.delivery?.pitchSpot?.length || 'good';
  const bowlerStyle = state.delivery?.bowlerStyle || 'swing';
  const isFrontFoot = pitchLength !== 'short';
  const safeTimestamp = Number.isFinite(Number(timestamp)) ? Number(timestamp) : null;

  // Pre-release shadow / practice swing during 'ready' or 'runup' without locking out the ball
  if (state.phase === 'ready' || state.phase === 'runup') {
    const previewShotName = classifyCricketShot({
      directionDeg: nextDir,
      loft: nextLoft,
      shotIntent: resolvedIntent,
      pitchLength,
      timingGrade: 'perfect',
      bowlerStyle,
    });
    return {
      ...state,
      aimDirectionDeg: nextDir,
      shotLoft: nextStateShotLoft,
      shotIntent: nextStateShotIntent,
      bat: {
        ...state.bat,
        aimDirectionDeg: nextDir,
        loft: nextStateShotLoft,
        isLeaving: false,
        isSwinging: true,
        isShadowSwing: true,
        isCheckSwing: false,
        hasSwungThisBall: false,
        swingPhase: 'downswing',
        swingProgress: 0,
        swingElapsedSec: 0,
        swingDurationSec: SHADOW_SWING_DURATION_SEC,
        isFrontFoot,
        swingDirectionDeg: nextDir,
        swingLoft: nextLoft,
        shotStyle: getShotStyle(previewShotName),
        exactShotId: getExactShotId(previewShotName),
        exactShotName: previewShotName,
        reflexPose: 'stroke_play',
        pendingContact: false,
        missEventPending: false,
        lastSwingTimestamp: safeTimestamp,
      },
    };
  }

  if (state.phase !== 'flight') {
    return {
      ...state,
      aimDirectionDeg: nextDir,
      shotLoft: nextStateShotLoft,
      shotIntent: nextStateShotIntent,
      bat: {
        ...state.bat,
        aimDirectionDeg: nextDir,
        loft: nextStateShotLoft,
      },
    };
  }

  const timingScale = getEffectiveTimingScale(state);
  const contactWindowSec = CONTACT_WINDOW_SEC * timingScale;
  const earlyCheckThresholdSec = Math.max(EARLY_CHECK_SWING_THRESHOLD_SEC, contactWindowSec + 0.06);
  const deltaSec = state.delivery.flightElapsedSec - state.delivery.optimalContactTimeSec;
  const canInterruptCheck = Boolean(state.bat.isCheckSwing) && deltaSec >= -contactWindowSec;

  if (state.bat.hasSwungThisBall && !canInterruptCheck) {
    return {
      ...state,
      aimDirectionDeg: nextDir,
      shotLoft: nextStateShotLoft,
      shotIntent: nextStateShotIntent,
      bat: {
        ...state.bat,
        aimDirectionDeg: nextDir,
        loft: nextStateShotLoft,
      },
    };
  }

  // Early-flight check-swing recovery: quick 0.24s check-swing that automatically re-enables swinging
  if (deltaSec < -earlyCheckThresholdSec) {
    const checkShotName = classifyCricketShot({
      directionDeg: nextDir,
      loft: nextLoft,
      shotIntent: resolvedIntent,
      pitchLength,
      timingGrade: 'perfect',
      bowlerStyle,
    });
    return {
      ...state,
      aimDirectionDeg: nextDir,
      shotLoft: nextStateShotLoft,
      shotIntent: nextStateShotIntent,
      bat: {
        ...state.bat,
        aimDirectionDeg: nextDir,
        loft: nextStateShotLoft,
        isLeaving: false,
        isSwinging: true,
        isShadowSwing: false,
        isCheckSwing: true,
        hasSwungThisBall: true,
        swingPhase: 'downswing',
        swingProgress: 0,
        swingElapsedSec: 0,
        swingDurationSec: CHECK_SWING_DURATION_SEC,
        isFrontFoot,
        swingDirectionDeg: nextDir,
        swingLoft: nextLoft,
        shotStyle: getShotStyle(checkShotName),
        exactShotId: getExactShotId(checkShotName),
        exactShotName: checkShotName,
        reflexPose: 'stroke_play',
        timingGrade: null,
        timingDeltaMs: Math.round(deltaSec * 1000),
        pendingContact: false,
        missEventPending: false,
        lastSwingTimestamp: safeTimestamp,
      },
    };
  }

  const deltaMs = deltaSec * 1000;
  const evaluation = getTimingEvaluation(deltaMs, timingScale);
  const detailedTiming = getDetailedTimingCategory(deltaMs, timingScale);
  const predictedShotName = classifyCricketShot({
    directionDeg: nextDir,
    loft: nextLoft,
    shotIntent: resolvedIntent,
    pitchLength,
    timingGrade: evaluation.grade,
    bowlerStyle,
  });
  const swingShotName = evaluation.grade === 'miss'
    ? classifyCricketShot({
      directionDeg: nextDir,
      loft: nextLoft,
      shotIntent: resolvedIntent,
      pitchLength,
      timingGrade: 'perfect',
      bowlerStyle,
    })
    : predictedShotName;

  const nextGuidedPractice = state.guidedPractice?.active
    ? { ...state.guidedPractice, slowMoFactor: 1, inCueWindow: false }
    : state.guidedPractice;

  const ballKey = `${state.isSuperOver ? 'so' : 'm'}-${state.ballsBowled + 1}-${Math.round((state.delivery?.flightElapsedSec || 0) * 1000)}-${safeTimestamp ?? 0}`;
  const lastTimingFeedback = buildTimingFeedback({
    deltaMs: evaluation.deltaMs,
    timingScale,
    grade: evaluation.grade,
    timingCategory: detailedTiming.category,
    label: detailedTiming.label,
    shotName: predictedShotName,
    ballKey,
  });

  return {
    ...state,
    aimDirectionDeg: nextDir,
    shotLoft: nextStateShotLoft,
    shotIntent: nextStateShotIntent,
    guidedPractice: nextGuidedPractice,
    lastTimingFeedback,
    bat: {
      ...state.bat,
      aimDirectionDeg: nextDir,
      shotIntent: resolvedIntent,
      loft: nextLoft,
      isLeaving: false,
      isSwinging: true,
      isShadowSwing: false,
      isCheckSwing: false,
      hasSwungThisBall: true,
      swingPhase: 'downswing',
      swingProgress: 0,
      swingElapsedSec: 0,
      swingDurationSec: BAT_SWING_DURATION_SEC,
      isFrontFoot,
      swingDirectionDeg: nextDir,
      swingLoft: nextLoft,
      shotStyle: getShotStyle(predictedShotName),
      exactShotId: getExactShotId(swingShotName),
      exactShotName: swingShotName,
      reflexPose: evaluation.grade === 'miss' ? 'beaten_flinch' : 'stroke_play',
      timingGrade: evaluation.grade,
      timingCategory: detailedTiming.category,
      timingDeltaMs: evaluation.deltaMs,
      missReason: evaluation.grade === 'miss' ? 'timing_miss' : null,
      pendingContact: evaluation.grade !== 'miss',
      missEventPending: evaluation.grade === 'miss',
      lastSwingTimestamp: safeTimestamp,
    },
  };
}

function finalizeDeclinedDrs(state, events) {
  const ctx = state.pendingLbwContext || {};
  const clearedState = {
    ...state,
    drs: createInitialDrsState(state.drs?.reviewsLeft ?? 0),
    pendingLbwContext: null,
  };
  return finalizeBallOutcome(
    clearedState,
    {
      shotName: ctx.shotName || 'Trapped LBW',
      timingGrade: ctx.timingGrade || state.bat?.timingGrade || 'miss',
      timingDeltaMs: ctx.timingDeltaMs ?? state.bat?.timingDeltaMs ?? null,
      distanceM: 0,
      runs: 0,
      isWicket: true,
      dismissalType: 'lbw',
      enterPhase: 'ball_result',
    },
    events
  );
}

function resolveDrsReviewOutcome(state, events, rng) {
  const review = state.drs?.activeReview || null;
  const ctx = state.pendingLbwContext || {};
  const preservedCommentary = state.commentary;
  const clearedState = {
    ...state,
    drs: createInitialDrsState(state.drs?.reviewsLeft ?? 0),
    pendingLbwContext: null,
  };

  if (review?.overturned) {
    const overturnedState = {
      ...clearedState,
      wicketReplay: null,
      wicketSequence: null,
      batterWalkIn: null,
      bowlerCelebration: null,
      bowler: state.bowler
        ? {
          ...state.bowler,
          celebrationActive: false,
          celebrationStyle: null,
          celebrationElapsedSec: 0,
          celebrationProgress: 0,
          celebrationTimerSec: 0,
        }
        : state.bowler,
    };
    const dotFinalized = finalizeBallOutcome(
      overturnedState,
      {
        shotName: 'DRS Not Out',
        timingGrade: ctx.timingGrade || state.bat?.timingGrade || 'miss',
        timingDeltaMs: ctx.timingDeltaMs ?? state.bat?.timingDeltaMs ?? null,
        distanceM: 0,
        runs: 0,
        isWicket: false,
        enterPhase: 'ball_result',
        preserveCommentary: preservedCommentary,
      },
      events
    );
    const resolved = checkPostBallMatchResolution(dotFinalized, events);
    if (resolved) {
      return resolved;
    }
    return prepareNextDelivery(dotFinalized, rng);
  }

  return finalizeBallOutcome(
    clearedState,
    {
      shotName: ctx.shotName || 'Trapped LBW',
      timingGrade: ctx.timingGrade || state.bat?.timingGrade || 'miss',
      timingDeltaMs: ctx.timingDeltaMs ?? state.bat?.timingDeltaMs ?? null,
      distanceM: 0,
      runs: 0,
      isWicket: true,
      dismissalType: 'lbw',
      enterPhase: 'ball_result',
      preserveCommentary: preservedCommentary,
    },
    events
  );
}

export function requestDrsReview(state, rng) {
  if (
    !state
    || state.phase !== 'drs_prompt'
    || !state.drs?.pending
    || (state.drs?.reviewsLeft || 0) <= 0
  ) {
    return { state, events: [] };
  }
  const d = state.delivery || {};
  const ctx = state.pendingLbwContext || {};
  const pitchX = d.pitchSpot?.x ?? 0;
  const impactX = ctx.impactX ?? state.ball?.x ?? 0;
  const impactY = ctx.impactY ?? state.ball?.y ?? 0.42;
  const impactZ = ctx.impactZ ?? state.ball?.z ?? BAT_CONTACT_Z;
  const projectedStumpX = d.projectedAtStumps?.x ?? 0;
  const projectedStumpY = d.projectedAtStumps?.y ?? 0.52;
  const batterHandedness = state.activeBatterHandedness || resolveBatterHandedness(state.activeBatter);

  const review = evaluateDrsReview({
    pitchX,
    impactX,
    impactY,
    impactZ,
    projectedStumpX,
    projectedStumpY,
    batterHandedness,
    onFieldOut: true,
  });
  const nextReviewsLeft = review.retainsReview
    ? state.drs.reviewsLeft
    : Math.max(0, state.drs.reviewsLeft - 1);
  const commentary = generateCricketCommentary({
    type: 'drs',
    verdict: review.verdict,
    overturned: review.overturned,
    wickets: review.wickets,
    batterName: state.activeBatter?.shortName || state.activeBatter?.name || 'Batter',
  });
  const events = [
    {
      type: 'drs_review',
      verdict: review.verdict,
      overturned: review.overturned,
      retainsReview: review.retainsReview,
    },
  ];
  const drsEvent = review.overturned || review.verdict === 'NOT OUT' ? 'not_out' : 'out';
  const drsLed = evaluateBroadcastLedState({
    event: drsEvent,
    elapsedSec: 0,
    durationSec: DRS_REVIEW_DURATION_SEC,
    verdictLabel: drsEvent === 'not_out' ? 'NOT OUT' : 'OUT',
    subLabel: review.summaryText,
    pendingSubLabel: `PITCHING ${review.pitching} · IMPACT ${review.impact}`,
    mode: 'drs',
  });
  return {
    state: {
      ...state,
      phase: 'drs_review',
      phaseTimerSec: 0,
      drs: {
        reviewsLeft: nextReviewsLeft,
        pending: false,
        countdownSec: 0,
        activeReview: review,
      },
      broadcastLed: drsLed,
      commentary,
    },
    events,
  };
}

export function declineDrsReview(state) {
  if (!state || state.phase !== 'drs_prompt') {
    return { state, events: [] };
  }
  const events = [];
  return { state: finalizeDeclinedDrs(state, events), events };
}

export function skipBallResult(state, rng, options = {}) {
  if (!state) {
    return { state, events: [] };
  }

  const forceReplaySkip = Boolean(options && options.forceReplaySkip);

  if (state.phase === 'drs_review') {
    const events = [];
    return { state: resolveDrsReviewOutcome(state, events, rng), events };
  }

  if (forceReplaySkip && state.phase === 'drs_prompt') {
    const events = [];
    const declined = finalizeDeclinedDrs(state, events);
    const cleared = {
      ...declined,
      wicketReplay: null,
      wicketSequence: null,
      dismissedBatterWalkOff: null,
      teamCelebration: null,
      batterWalkIn: null,
      shotReplay: null,
    };
    const resolved = checkPostBallMatchResolution(cleared, events);
    if (resolved) {
      return {
        state: {
          ...resolved,
          wicketReplay: null,
          wicketSequence: null,
          dismissedBatterWalkOff: null,
          teamCelebration: null,
          batterWalkIn: null,
          shotReplay: null,
        },
        events,
      };
    }
    return { state: prepareNextDelivery(cleared, rng, { snapToHome: true }), events };
  }

  if (
    forceReplaySkip
    && state.phase === 'ball_in_play'
    && state.fielding?.phase === 'catching'
    && state.pendingFieldingOutcome
  ) {
    const events = [];
    const finalizedCatch = finalizeBallOutcome(
      {
        ...state,
        wicketReplay: null,
        wicketSequence: null,
        dismissedBatterWalkOff: null,
        teamCelebration: null,
        shotReplay: null,
        fielding: { ...state.fielding, phase: 'returned', phaseElapsedSec: 0 },
        pendingFieldingOutcome: null,
      },
      { ...state.pendingFieldingOutcome, wicketReplay: null },
      events
    );
    const clearedCatch = {
      ...finalizedCatch,
      wicketReplay: null,
      wicketSequence: null,
      dismissedBatterWalkOff: null,
      teamCelebration: null,
      batterWalkIn: null,
      shotReplay: null,
    };
    if (clearedCatch.guidedPractice?.active) {
      return { state: resolveGuidedPracticeBall(clearedCatch, events, rng), events };
    }
    const resolved = checkPostBallMatchResolution(clearedCatch, events);
    if (resolved) {
      return {
        state: {
          ...resolved,
          wicketReplay: null,
          wicketSequence: null,
          dismissedBatterWalkOff: null,
          teamCelebration: null,
          batterWalkIn: null,
          shotReplay: null,
        },
        events,
      };
    }
    return { state: prepareNextDelivery(clearedCatch, rng, { snapToHome: true }), events };
  }

  // Fast-finish return throw flight after 0.35s for brisk pace
  if (
    state.phase === 'ball_in_play'
    && state.fielding?.phase === 'throw_flight'
    && (state.fielding.phaseElapsedSec || 0) >= SKIP_THROW_FLIGHT_MIN_SEC
    && state.pendingFieldingOutcome
  ) {
    const events = [];
    const outcome = state.pendingFieldingOutcome;
    const throwTo = state.fielding.throwTo || { x: 0, y: 1.05, z: BATTER_STUMPS_Z };
    const activeFielder = state.fielders.find((f) => f.id === state.fielding.activeFielderId);
    events.push({
      type: 'throw_caught',
      fielderId: state.fielding.activeFielderId,
      fielderRole: activeFielder?.role || outcome.fielderRole || 'Fielder',
      targetEnd: throwTo.z > 0 ? 'batter' : 'bowler',
      x: throwTo.x,
      y: throwTo.y,
      z: throwTo.z,
    });
    const resetFielders = state.fielders.map((f) => (
      f.id === state.fielding.activeFielderId
        ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'ready', actionProgress: 0 }
        : f
    ));
    const nextKeeper = throwTo.z > 0
      ? {
        ...state.keeper,
        x: throwTo.x,
        y: 0,
        z: round2(throwTo.z + 0.45),
        gloveY: throwTo.y,
        action: 'gather',
        actionProgress: 1,
        facingRad: Math.PI,
      }
      : state.keeper;
    const finished = finalizeBallOutcome(
      {
        ...state,
        ball: {
          ...state.ball,
          x: throwTo.x,
          y: throwTo.y,
          z: throwTo.z,
          vx: 0,
          vy: 0,
          vz: 0,
          radialDistM: Math.hypot(throwTo.x, throwTo.z),
        },
        keeper: nextKeeper,
        fielders: resetFielders,
        fielding: {
          ...state.fielding,
          phase: 'returned',
          phaseElapsedSec: 0,
          throwProgress: 1,
        },
        pendingFieldingOutcome: null,
      },
      outcome,
      events
    );
    return { state: finished, events };
  }

  if (
    forceReplaySkip
    && (
      state.phase === 'bowled'
      || state.phase === 'lbw'
      || state.phase === 'caught'
      || state.phase === 'wicket_caught'
      || state.phase === 'ball_result'
    )
  ) {
    const events = [];
    const cleared = {
      ...state,
      wicketReplay: null,
      wicketSequence: null,
      dismissedBatterWalkOff: null,
      teamCelebration: null,
      batterWalkIn: null,
      shotReplay: null,
      broadcastLed: createInactiveBroadcastLed(),
    };
    if (cleared.guidedPractice?.active) {
      return { state: resolveGuidedPracticeBall(cleared, events, rng), events };
    }
    const resolved = checkPostBallMatchResolution(cleared, events);
    if (resolved) {
      return {
        state: {
          ...resolved,
          wicketReplay: null,
          wicketSequence: null,
          dismissedBatterWalkOff: null,
          teamCelebration: null,
          batterWalkIn: null,
          shotReplay: null,
          broadcastLed: createInactiveBroadcastLed(),
        },
        events,
      };
    }
    return { state: prepareNextDelivery(cleared, rng, { snapToHome: true }), events };
  }

  if (forceReplaySkip && state.phase === 'ready' && (state.batterWalkIn?.active || state.overBreak?.active)) {
    return {
      state: {
        ...state,
        wicketReplay: null,
        wicketSequence: null,
        dismissedBatterWalkOff: null,
        teamCelebration: null,
        batterWalkIn: null,
        overBreak: null,
        broadcastLed: createInactiveBroadcastLed(),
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
        dismissedBatterWalkOff: null,
        teamCelebration: null,
        batterWalkIn: null,
        shotReplay: null,
        replay: null,
        broadcastLed: createInactiveBroadcastLed(),
      },
      events: [],
    };
  }

  if (state.phase !== 'ball_result' || (state.phaseTimerSec || 0) < SKIP_BALL_RESULT_MIN_SEC) {
    return { state, events: [] };
  }
  const events = [];
  if (state.guidedPractice?.active) {
    return { state: resolveGuidedPracticeBall(state, events, rng), events };
  }
  const resolved = checkPostBallMatchResolution(state, events);
  if (resolved) {
    return { state: resolved, events };
  }
  return { state: prepareNextDelivery(state, rng, { snapToHome: true }), events };
}

function createShatteredStumps(ball) {
  const intact = createIntactStumpDebris();
  const speedScale = clamp(Math.abs(ball.vz) / 16, 0.75, 1.45);
  return intact.map((piece) => {
    if (piece.kind === 'bail') {
      const side = piece.index === 0 ? -1 : 1;
      return {
        ...piece,
        hit: true,
        zingLit: true,
        vx: side * (1.2 + 0.6 * speedScale),
        vy: 3.4 + 0.9 * speedScale,
        vz: 3.2 * speedScale,
        vrx: 11 * speedScale,
        vry: side * 8,
        vrz: side * 14,
      };
    }
    const dist = Math.abs(piece.x - ball.x);
    if (dist <= 0.13) {
      const lateral = (piece.x - ball.x) * 8.5;
      return {
        ...piece,
        hit: true,
        zingLit: true,
        vx: lateral,
        vy: 2.1 * speedScale,
        vz: 5.2 * speedScale,
        vrx: 9.5 * speedScale,
        vry: lateral * 3,
        vrz: -lateral * 4,
      };
    }
    return piece;
  });
}

function stepStumpDebris(debris, dt) {
  return debris.map((piece) => {
    if (!piece.hit) return piece;
    let vy = piece.vy - GRAVITY_MPS2 * dt;
    let x = piece.x + piece.vx * dt;
    let y = piece.y + vy * dt;
    let z = piece.z + piece.vz * dt;
    let vx = piece.vx;
    let vz = piece.vz;
    let vrx = piece.vrx;
    let vry = piece.vry;
    let vrz = piece.vrz;
    const minY = piece.kind === 'bail' ? 0.025 : 0.045;
    if (y <= minY) {
      y = minY;
      vy = Math.abs(vy) > 0.6 ? Math.abs(vy) * 0.38 : 0;
      vx *= 0.72;
      vz *= 0.72;
      vrx *= 0.65;
      vry *= 0.65;
      vrz *= 0.65;
    }
    return {
      ...piece,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      rx: piece.rx + vrx * dt,
      ry: piece.ry + vry * dt,
      rz: piece.rz + vrz * dt,
      vrx,
      vry,
      vrz,
    };
  });
}

function computeSwingProgress(raw) {
  const r = clamp(raw, 0, 1);
  if (r < 0.28) {
    const t = r / 0.28;
    return 0.28 * (0.25 * t + 0.75 * t * t);
  }
  if (r < 0.38) {
    return r;
  }
  if (r < 0.78) {
    const t = (r - 0.38) / 0.4;
    return 0.38 + 0.4 * (1 - (1 - t) * (1 - t));
  }
  const t = (r - 0.78) / 0.22;
  return 0.78 + 0.22 * (t * t * (3 - 2 * t));
}

function getSwingPhaseForProgress(progress) {
  if (progress < 0.28) return 'downswing';
  if (progress < 0.38) return 'impact';
  if (progress < 0.78) return 'followthrough';
  return 'recovery';
}

function stepBatAnimation(bat, dt, matchPhase, runupProgress = 0, flightProgress = 0) {
  const nextShowcase = decTimer(bat.contactShowcaseTimerSec, dt);
  const nextFollowHold = decTimer(bat.followHoldTimerSec, dt);
  const nextShuffleTimer = decTimer(bat.shuffleTimerSec, dt);
  const nextMoveDir = nextShuffleTimer > 0 ? (bat.lastMoveDir || 0) : 0;

  if (!bat.isSwinging) {
    let nextBacklift = bat.backliftFactor || 0;
    if (matchPhase === 'runup') {
      nextBacklift = round2(clamp(runupProgress * 0.78, 0, 0.78));
    } else if (matchPhase === 'flight' && !bat.hasSwungThisBall) {
      nextBacklift = round2(clamp(0.78 + flightProgress * 0.34, 0, 1));
    } else {
      nextBacklift = round2(Math.max(0, nextBacklift - dt * 2.8));
    }
    const swingPhase = nextBacklift > 0.08 ? 'backlift' : 'idle';
    return {
      ...bat,
      backliftFactor: nextBacklift,
      swingPhase,
      contactShowcaseTimerSec: nextShowcase,
      followHoldTimerSec: nextFollowHold,
      shuffleTimerSec: nextShuffleTimer,
      lastMoveDir: nextMoveDir,
    };
  }

  const duration = bat.swingDurationSec || BAT_SWING_DURATION_SEC;
  const elapsed = bat.swingElapsedSec + dt;
  const raw = clamp(elapsed / duration, 0, 1);
  const decayedBacklift = round2(Math.max(0, (bat.backliftFactor || 0) - dt * 5));

  if (bat.isCheckSwing) {
    if (raw >= 1) {
      const recoveredBacklift = matchPhase === 'flight'
        ? round2(clamp(0.78 + flightProgress * 0.34, 0, 1))
        : 0;
      return {
        ...bat,
        isSwinging: false,
        isCheckSwing: false,
        hasSwungThisBall: false,
        swingElapsedSec: 0,
        swingProgress: 0,
        swingDurationSec: BAT_SWING_DURATION_SEC,
        backliftFactor: recoveredBacklift,
        swingPhase: recoveredBacklift > 0.08 ? 'backlift' : 'idle',
        timingGrade: null,
        timingDeltaMs: null,
        contactShowcaseTimerSec: nextShowcase,
        followHoldTimerSec: nextFollowHold,
        shuffleTimerSec: nextShuffleTimer,
        lastMoveDir: nextMoveDir,
      };
    }
    const isDown = raw < 0.5;
    const progress = isDown
      ? round2((raw / 0.5) * 0.28)
      : round2(0.78 + ((raw - 0.5) / 0.5) * 0.22);
    return {
      ...bat,
      swingElapsedSec: elapsed,
      swingProgress: progress,
      swingPhase: isDown ? 'downswing' : 'recovery',
      backliftFactor: decayedBacklift,
      contactShowcaseTimerSec: nextShowcase,
      followHoldTimerSec: nextFollowHold,
      shuffleTimerSec: nextShuffleTimer,
      lastMoveDir: nextMoveDir,
    };
  }

  const progress = raw >= 1 ? 1 : round2(computeSwingProgress(raw));
  if (raw >= 1) {
    const postBacklift = bat.isShadowSwing && matchPhase === 'runup'
      ? round2(clamp(runupProgress * 0.78, 0, 0.78))
      : 0;
    return {
      ...bat,
      swingElapsedSec: elapsed,
      swingProgress: 1,
      isSwinging: false,
      isShadowSwing: false,
      backliftFactor: postBacklift,
      swingPhase: postBacklift > 0.08 ? 'backlift' : 'idle',
      contactShowcaseTimerSec: nextShowcase,
      followHoldTimerSec: nextFollowHold,
      shuffleTimerSec: nextShuffleTimer,
      lastMoveDir: nextMoveDir,
    };
  }

  return {
    ...bat,
    swingElapsedSec: elapsed,
    swingProgress: progress,
    swingPhase: getSwingPhaseForProgress(progress),
    backliftFactor: decayedBacklift,
    contactShowcaseTimerSec: nextShowcase,
    followHoldTimerSec: nextFollowHold,
    shuffleTimerSec: nextShuffleTimer,
    lastMoveDir: nextMoveDir,
  };
}

function computeHeadTrackTarget(state) {
  const { phase, ball, keeper, lastShot, bat } = state;
  if (phase === 'ready' || phase === 'runup') {
    return getBowlerHandTarget(state.bowler, state.delivery);
  }
  if (phase === 'flight' || phase === 'ball_in_play') {
    return {
      x: round2(ball.x),
      y: round2(ball.y),
      z: round2(ball.z),
    };
  }
  if (phase === 'bowled' || phase === 'lbw' || phase === 'drs_prompt' || phase === 'drs_review') {
    return {
      x: phase === 'bowled' ? 0 : round2(ball.x),
      y: phase === 'bowled' ? round2(STUMP_HEIGHT_M * 0.65) : round2(clamp(ball.y, 0.3, 1.2)),
      z: BATTER_STUMPS_Z,
    };
  }
  if (lastShot?.dismissalType === 'bowled' || lastShot?.dismissalType === 'lbw') {
    return { x: 0, y: round2(STUMP_HEIGHT_M * 0.65), z: BATTER_STUMPS_Z };
  }
  if (
    bat.reflexPose === 'beaten_flinch'
    || bat.reflexPose === 'bouncer_duck'
    || bat.reflexPose === 'leave'
    || lastShot?.shotName === 'Left Alone'
    || lastShot?.shotName === 'Leave'
    || lastShot?.shotName === 'Play and Miss'
  ) {
    return {
      x: round2(keeper.x),
      y: round2(keeper.gloveY),
      z: round2(keeper.z),
    };
  }
  return {
    x: round2(ball.x),
    y: round2(ball.y),
    z: round2(ball.z),
  };
}

function syncBatReflexTelemetry(state, dt, prevBat) {
  const { phase, bat, bowler, delivery, activeShotContext, lastShot } = state;
  const runupP = clamp(bowler?.runupProgress || 0, 0, 1);
  const flightP = clamp(delivery?.flightProgress || 0, 0, 1);
  const pitchLength = delivery?.pitchSpot?.length || 'good';

  let followHoldTimerSec = bat.followHoldTimerSec || 0;
  if (
    prevBat?.swingPhase === 'followthrough'
    && bat.swingPhase !== 'followthrough'
    && phase === 'ball_in_play'
    && !activeShotContext?.isEdge
    && bat.timingGrade !== 'miss'
  ) {
    followHoldTimerSec = Math.max(followHoldTimerSec, FOLLOW_HOLD_DURATION_SEC);
  }

  let triggerProgress = bat.triggerProgress || 0;
  if (phase === 'ready') {
    triggerProgress = 0;
  } else if (phase === 'runup') {
    if (runupP < 0.55) {
      triggerProgress = 0;
    } else {
      const t = clamp((runupP - 0.55) / 0.45, 0, 1);
      triggerProgress = round2(t * t * (3 - 2 * t));
    }
  } else if (phase === 'flight' && !bat.isSwinging && !bat.hasSwungThisBall) {
    triggerProgress = flightP < 0.35
      ? 1
      : round2(clamp(1 - ((flightP - 0.35) / 0.65) * 0.35, 0.65, 1));
  } else {
    triggerProgress = round2(Math.max(0, triggerProgress - dt * 4.5));
  }

  const stanceTapPhase = (phase === 'ready' || (phase === 'runup' && runupP < 0.55)) && !bat.isSwinging
    ? round3((bat.stanceTapPhase || 0) + dt * 2.2)
    : (bat.stanceTapPhase || 0);

  let reflexPose;
  if (delivery?.bouncerDucked) {
    reflexPose = 'bouncer_duck';
  } else if (
    phase === 'bowled'
    || phase === 'lbw'
    || phase === 'drs_prompt'
    || phase === 'drs_review'
    || lastShot?.dismissalType === 'bowled'
    || lastShot?.dismissalType === 'lbw'
    || (bat.timingGrade === 'miss' && bat.hasSwungThisBall && !bat.isCheckSwing && !bat.isShadowSwing)
  ) {
    reflexPose = 'beaten_flinch';
  } else if (bat.isLeaving && (phase === 'flight' || phase === 'ball_result' || bat.isSwinging)) {
    reflexPose = 'leave';
  } else if (
    (bat.isCheckSwing && bat.swingPhase === 'recovery')
    || ((activeShotContext?.isEdge || lastShot?.shotName === 'Edged') && (!bat.isSwinging || bat.swingProgress >= 0.45))
  ) {
    reflexPose = 'edge_check';
  } else if (
    bat.isSwinging
    && (bat.swingPhase === 'downswing' || bat.swingPhase === 'impact' || bat.swingPhase === 'followthrough')
  ) {
    reflexPose = 'stroke_play';
  } else if (followHoldTimerSec > 0) {
    reflexPose = 'follow_hold';
  } else if (phase === 'flight' && !bat.hasSwungThisBall) {
    if (flightP < 0.25) {
      reflexPose = 'trigger';
    } else if (pitchLength === 'short') {
      reflexPose = 'back_foot_set';
    } else if (pitchLength === 'yorker') {
      reflexPose = 'yorker_dig';
    } else {
      reflexPose = 'forward_press';
    }
  } else if (phase === 'runup' && runupP >= 0.55) {
    reflexPose = 'trigger';
  } else {
    reflexPose = 'guard';
  }

  let targetWeight = 0;
  let targetStride = 0;
  if (reflexPose === 'stroke_play') {
    const t = getStrokeFootworkTargets(bat.shotStyle, bat.isFrontFoot);
    targetWeight = t.weight;
    targetStride = t.stride;
  } else if (reflexPose === 'follow_hold') {
    const t = getStrokeFootworkTargets(bat.shotStyle, bat.isFrontFoot);
    targetWeight = t.weight * 0.85;
    targetStride = t.stride * 0.85;
  } else if (reflexPose === 'bouncer_duck') {
    targetWeight = -0.72;
    targetStride = -0.26;
  } else if (reflexPose === 'beaten_flinch') {
    targetWeight = bat.isFrontFoot ? 0.35 : -0.45;
    targetStride = bat.isFrontFoot ? 0.26 : -0.18;
  } else if (reflexPose === 'edge_check') {
    targetWeight = bat.isFrontFoot ? 0.28 : -0.32;
    targetStride = bat.isFrontFoot ? 0.18 : -0.14;
  } else if (reflexPose === 'back_foot_set') {
    targetWeight = -0.78;
    targetStride = -0.24;
  } else if (reflexPose === 'yorker_dig') {
    targetWeight = 0.52;
    targetStride = 0.34;
  } else if (reflexPose === 'forward_press') {
    targetWeight = pitchLength === 'full' ? 0.72 : 0.46;
    targetStride = pitchLength === 'full' ? 0.52 : 0.32;
  } else if (reflexPose === 'leave') {
    targetWeight = 0.42;
    targetStride = 0.3;
  } else if (reflexPose === 'trigger') {
    targetWeight = -0.18 * triggerProgress;
    targetStride = -0.06 * triggerProgress;
  }

  const blendRate = (reflexPose === 'stroke_play' || reflexPose === 'bouncer_duck' || reflexPose === 'beaten_flinch')
    ? 16
    : reflexPose === 'guard'
      ? 5
      : 9;
  const weightTransfer = round2(clamp(stepToward(bat.weightTransfer || 0, targetWeight, blendRate, dt), -1, 1));
  const footworkStrideM = round2(clamp(stepToward(bat.footworkStrideM || 0, targetStride, blendRate, dt), -0.3, 0.72));

  const nextBat = {
    ...bat,
    triggerProgress,
    reflexPose,
    weightTransfer,
    footworkStrideM,
    stanceTapPhase,
    followHoldTimerSec,
  };
  nextBat.headTrackTarget = computeHeadTrackTarget({ ...state, bat: nextBat });

  return {
    ...state,
    bat: nextBat,
  };
}

function stepKeeperInPlay(keeper, ball, fielding, dt) {
  const isBatterThrow = fielding?.phase === 'throw_flight' && (fielding.throwTo?.z || 0) > 0;
  const isAirborneBehindCrease = !isBatterThrow
    && !ball.hasBouncedInPlay
    && (ball.vz || 0) > 1.5
    && ball.z >= BAT_CONTACT_Z - 0.25
    && ball.z <= keeper.z + 1.45;
  if (isAirborneBehindCrease) {
    const remDt = clamp(((keeper.z - 0.35) - ball.z) / Math.max(4, ball.vz), 0, 0.45);
    const trackX = clamp(ball.x + (ball.vx || 0) * remDt, -1.05, 1.05);
    const latStep = clamp(trackX - keeper.x, -3.4 * dt, 3.4 * dt);
    const edgeNextX = round2(keeper.x + latStep);
    return {
      ...keeper,
      x: edgeNextX,
      y: 0,
      z: keeper.z,
      gloveY: round2(clamp(ball.y, 0.42, 1.78)),
      action: 'rise',
      actionProgress: 0.75,
      facingRad: round2(Math.atan2(ball.x - edgeNextX, ball.z - keeper.z)),
    };
  }
  const targetX = isBatterThrow ? fielding.throwTo.x : 0;
  const targetZ = isBatterThrow ? fielding.throwTo.z + 0.45 : BATTER_STUMPS_Z + 0.65;
  const dx = targetX - keeper.x;
  const dz = targetZ - keeper.z;
  const dist = Math.hypot(dx, dz);
  const stepDist = Math.min(dist, 4.8 * dt);
  const nextX = dist > 0.02 ? round2(keeper.x + (dx / dist) * stepDist) : round2(targetX);
  const nextZ = dist > 0.02 ? round2(keeper.z + (dz / dist) * stepDist) : round2(targetZ);
  const facingRad = round2(Math.atan2(ball.x - nextX, ball.z - nextZ));

  if (isBatterThrow) {
    const p = round2(clamp(fielding.throwProgress || 0, 0, 1));
    return {
      ...keeper,
      x: nextX,
      y: 0,
      z: nextZ,
      gloveY: round2(clamp(ball.y, 0.85, 1.55)),
      action: p >= 0.82 ? 'gather' : 'rise',
      actionProgress: p,
      facingRad,
    };
  }

  return {
    ...keeper,
    x: nextX,
    y: 0,
    z: nextZ,
    gloveY: 1.05,
    action: 'rise',
    actionProgress: 0.5,
    facingRad,
  };
}

function computeShotLaunch(
  delivery,
  bat,
  fielders,
  rngCtx,
  customRng,
  reach = null,
  timingScale = 1,
  batterMods = { timingMult: 1, powerMult: 1, edgeRiskDelta: 0 },
  diffCfg = WCL_DIFFICULTIES.medium,
  handedness = 'RHB'
) {
  const alignmentBonus = reach?.contactQuality === 'middled' ? (reach.alignmentBonus || 0) : 0;
  let effectiveTimingDeltaMs = bat.timingDeltaMs;
  if (alignmentBonus > 0 && Number.isFinite(Number(bat.timingDeltaMs))) {
    const rawDeltaMs = Number(bat.timingDeltaMs);
    const assistMs = Math.round(alignmentBonus * 20);
    effectiveTimingDeltaMs = Math.abs(rawDeltaMs) <= assistMs
      ? 0
      : rawDeltaMs - Math.sign(rawDeltaMs) * assistMs;
  }
  const evalObj = getTimingEvaluation(effectiveTimingDeltaMs, timingScale);
  const detailedTiming = getDetailedTimingCategory(effectiveTimingDeltaMs, timingScale);
  const timingCategory = detailedTiming.category;
  const isVeryMistimed = timingCategory === 'very_early' || timingCategory === 'very_late';
  const isSlightlyMistimed = timingCategory === 'slightly_early' || timingCategory === 'slightly_late';
  const isLhb = handedness === 'LHB';
  const offSign = isLhb ? -1 : 1;

  const length = delivery.pitchSpot.length;
  const subLength = delivery.pitchSpot.subLength || length;
  const line = delivery.pitchSpot.line || 'middle';
  const loft = bat.swingLoft;
  const batIntent = VALID_SHOT_INTENT_SET.has(bat.shotIntent) ? bat.shotIntent : loft ? 'loft' : 'ground';
  let dirDeg = bat.swingDirectionDeg;
  const isReachEdged = reach?.contactQuality === 'edged';

  const edgeRiskScale = clamp(Number(diffCfg?.edgeRiskScale ?? 1.0), 0.4, 1.6);
  const shotVarianceDeg = clamp(Number(diffCfg?.shotVarianceDeg ?? 8.5), 2, 18);
  const loftSixPowerScale = clamp(Number(diffCfg?.loftSixPowerScale ?? 0.86), 0.65, 1.05);
  const goodLengthLoftPenalty = clamp(Number(diffCfg?.goodLengthLoftPenalty ?? 0.83), 0.68, 1.0);

  const isLineMatched = (line === 'off' && dirDeg >= -12) || (line === 'leg' && dirDeg <= 12);
  const isHardCrossLine = (line === 'off' && dirDeg < -28) || (line === 'leg' && dirDeg > 28);
  const isDisciplinedGoodLength = (length === 'good' || subLength === 'back_of_length')
    && Math.abs(Number(delivery.pitchSpot?.x) || 0) <= 0.24;

  const predictedForMatchup = classifyCricketShot({
    directionDeg: dirDeg,
    loft,
    shotIntent: batIntent,
    pitchLength: length,
    timingGrade: evalObj.grade,
    bowlerStyle: delivery.bowlerStyle,
  });

  const matchup = evaluateShotSelectionMatchup({
    pitchLength: length,
    lineX: delivery.pitchSpot.x,
    directionDeg: dirDeg,
    loft,
    shotIntent: batIntent,
    shotName: predictedForMatchup,
    bowlerType: delivery.bowlerStyle,
  });

  const nearDeepFielder = Array.isArray(fielders) && fielders.some((f) => {
    if (Math.hypot(f.homeX, f.homeZ) < 42) return false;
    const fAngleDeg = (Math.atan2(f.homeX, BAT_CONTACT_Z - f.homeZ) * 180) / Math.PI;
    return Math.abs(dirDeg - fAngleDeg) <= 16;
  });

  const isDefensiveStroke = predictedForMatchup === 'Forward Defense' || predictedForMatchup === 'Backward Defense';
  let isEdge = isReachEdged || (
    !isDefensiveStroke
    && (evalObj.grade === 'early' || evalObj.grade === 'late')
    && !loft
    && (
      (dirDeg > 16 && !(evalObj.grade === 'late' && dirDeg >= 52))
      || isHardCrossLine
    )
  );

  // Cross-line, disciplined good-length slogs, or risky matchup swings carry genuine edge risk
  if (!isEdge && !isDefensiveStroke && (evalObj.grade === 'good' || isSlightlyMistimed || isVeryMistimed)) {
    let baseEdgeChance = 0;
    if (isVeryMistimed && loft && (isHardCrossLine || isDisciplinedGoodLength)) {
      baseEdgeChance = 0.42;
    } else if (isSlightlyMistimed && loft && (isDisciplinedGoodLength || length === 'yorker' || isHardCrossLine)) {
      baseEdgeChance = 0.28;
    } else if (!loft && evalObj.grade === 'good' && (isHardCrossLine || matchup.shotQualityTag === 'risky')) {
      baseEdgeChance = (length === 'yorker' || length === 'short') ? 0.34 : 0.22;
    } else if (loft && evalObj.grade === 'good' && isHardCrossLine && isDisciplinedGoodLength) {
      baseEdgeChance = 0.24;
    } else if (evalObj.grade === 'good' && (batterMods?.edgeRiskDelta || 0) >= 0.08) {
      baseEdgeChance = batterMods.edgeRiskDelta;
    }
    if (baseEdgeChance > 0) {
      const edgeThreshold = clamp(
        (baseEdgeChance + matchup.edgeRiskDelta + (batterMods?.edgeRiskDelta || 0)) * edgeRiskScale,
        0.04,
        0.78
      );
      if (drawRand(rngCtx, customRng) < edgeThreshold) {
        isEdge = true;
      }
    }
  }

  // Classify concrete contactType: middle, outside_edge, inside_edge, top_edge, leading_edge
  let contactType = 'middle';
  if (isEdge) {
    const reachErr = Number(reach?.reachErrorM) || 0;
    const isShortOrPull = length === 'short' || predictedForMatchup === 'Pull Shot' || predictedForMatchup === 'Hook Shot' || predictedForMatchup === 'Sweep';
    if ((loft || isShortOrPull) && (length === 'short' || isSlightlyMistimed || isVeryMistimed) && timingCategory !== 'very_late' && !isReachEdged) {
      contactType = (timingCategory === 'very_early' || timingCategory === 'slightly_early') && !isShortOrPull
        ? 'leading_edge'
        : 'top_edge';
    } else if (timingCategory === 'very_early' || (timingCategory === 'slightly_early' && (dirDeg * offSign < 8 || isHardCrossLine))) {
      contactType = 'leading_edge';
    } else if (isReachEdged && reachErr * offSign < -0.05) {
      contactType = 'inside_edge';
    } else if (line === 'leg' && !isLhb && dirDeg < -18 && !isReachEdged) {
      contactType = 'inside_edge';
    } else {
      contactType = 'outside_edge';
    }
  }

  // Hard cross-line, disciplined good-length lofts, or risky length/line mistimed lofts carry high catch risk
  const isRiskyLoftLength = length === 'yorker' || length === 'short' || length === 'full';
  const isUnorthodoxLoftShot = predictedForMatchup === 'Dilscoop'
    || predictedForMatchup === 'Upper Cut'
    || predictedForMatchup === 'Switch Hit'
    || predictedForMatchup === 'Slog';
  const isHighCatchRisk = Boolean(
    isReachEdged
    || isEdge
    || (
      (loft || isUnorthodoxLoftShot)
      && (
        (evalObj.grade === 'good' && (nearDeepFielder || ((isHardCrossLine || matchup.shotQualityTag === 'risky') && isRiskyLoftLength)))
        || ((isHardCrossLine || matchup.shotQualityTag === 'risky') && (evalObj.grade === 'early' || evalObj.grade === 'late'))
      )
    )
  );

  const effectiveTimingGrade = isEdge ? 'edge' : evalObj.grade;
  const shotName = classifyCricketShot({
    directionDeg: dirDeg,
    loft,
    shotIntent: batIntent,
    pitchLength: length,
    timingGrade: effectiveTimingGrade,
    bowlerStyle: delivery.bowlerStyle,
  });

  // Authentic line & length shot-selection matchup physics
  let synergy = 1.0;
  if (evalObj.grade === 'perfect' || evalObj.grade === 'good') {
    synergy *= matchup.multiplier;
    if (matchup.shotQualityTag === 'neutral' && isLineMatched) {
      synergy *= 1.04;
    } else if (matchup.shotQualityTag === 'neutral' && isHardCrossLine) {
      synergy *= evalObj.grade === 'perfect' ? 0.92 : 0.85;
    }
  } else if (matchup.shotQualityTag === 'risky') {
    synergy *= matchup.multiplier;
  }

  // Disciplined good-length / back-of-a-length balls resist blind lofted slogging
  if ((loft || shotName === 'Slog') && isDisciplinedGoodLength) {
    const lengthPenalty = evalObj.grade === 'perfect' && isLineMatched
      ? 0.96
      : evalObj.grade === 'perfect' && !isHardCrossLine
        ? (1 + goodLengthLoftPenalty) * 0.5
        : goodLengthLoftPenalty;
    synergy *= lengthPenalty;
  }
  if ((loft || shotName === 'Slog') && length === 'yorker' && shotName !== 'Helicopter Shot') {
    synergy *= Math.min(0.86, goodLengthLoftPenalty);
  }
  if (isSlightlyMistimed && evalObj.grade !== 'good') {
    synergy *= 0.88;
  } else if (isVeryMistimed) {
    synergy *= 0.72;
  }

  // Manual crease alignment behind the ball's line adds up to +6% clean sweet-spot power
  if (alignmentBonus > 0 && (evalObj.grade === 'perfect' || evalObj.grade === 'good')) {
    synergy *= 1 + alignmentBonus * 0.06;
  }

  // Directional variance scaled by timing accuracy and difficulty (perfect timing keeps exact aim)
  if (!isEdge && !isDefensiveStroke && timingCategory !== 'perfect' && shotName !== 'Dilscoop' && shotName !== 'Upper Cut' && shotName !== 'Paddle Sweep') {
    const varMult = timingCategory === 'good'
      ? (loft ? 0.55 : 0.22)
      : isSlightlyMistimed
        ? (loft ? 1.15 : 0.75)
        : 1.45;
    const scatter = (drawRand(rngCtx, customRng) * 2 - 1) * shotVarianceDeg * varMult;
    const timingPullBias = (timingCategory === 'slightly_early' || timingCategory === 'very_early')
      ? -offSign * 7
      : (timingCategory === 'slightly_late' || timingCategory === 'very_late')
        ? offSign * 7
        : 0;
    dirDeg = clamp(dirDeg + scatter + timingPullBias, -88, 88);
  }

  const paceTransfer = clamp((delivery.speedKmh - 80) / 72, 0, 1) * 9;
  let exitSpeedKmh;
  let launchAngleDeg;

  if (shotName === 'Forward Defense' || shotName === 'Backward Defense' || shotName === 'Defensive Push') {
    exitSpeedKmh = randRange(18, 36, rngCtx, customRng);
    launchAngleDeg = randRange(1, 5, rngCtx, customRng);
  } else if (shotName === 'Edged' || isEdge) {
    if (contactType === 'outside_edge') {
      // Outside edge travels behind the bat toward Wicketkeeper (168°-178°) and 1st/2nd Slip (148°-167°)
      const reachScale = isReachEdged ? 0.92 : 1.0;
      const paceCarry = clamp((delivery.speedKmh - 75) / 75, 0, 1) * 22;
      exitSpeedKmh = (randRange(46, 68, rngCtx, customRng) + paceCarry) * reachScale;
      launchAngleDeg = isReachEdged && loft
        ? randRange(34, 48, rngCtx, customRng)
        : randRange(6.5, 13.5, rngCtx, customRng);
      dirDeg = offSign * randRange(148, 178, rngCtx, customRng);
    } else if (contactType === 'inside_edge') {
      exitSpeedKmh = randRange(44, 68, rngCtx, customRng);
      launchAngleDeg = isReachEdged && loft
        ? randRange(34, 48, rngCtx, customRng)
        : randRange(5.5, 13, rngCtx, customRng);
      dirDeg = -offSign * randRange(142, 176, rngCtx, customRng);
    } else if (contactType === 'top_edge') {
      exitSpeedKmh = randRange(44, 68, rngCtx, customRng);
      launchAngleDeg = randRange(54, 70, rngCtx, customRng);
      dirDeg = clamp(dirDeg + (drawRand(rngCtx, customRng) * 2 - 1) * 35, -145, 145);
    } else {
      // leading_edge pops off the closed bat face into the off-side ring
      exitSpeedKmh = randRange(46, 70, rngCtx, customRng);
      launchAngleDeg = randRange(36, 54, rngCtx, customRng);
      dirDeg = offSign * randRange(14, 64, rngCtx, customRng);
    }
  } else if (shotName === 'Dilscoop') {
    const signSide = dirDeg >= 0 ? 1 : -1;
    dirDeg = signSide * randRange(166, 178, rngCtx, customRng);
    exitSpeedKmh = (evalObj.grade === 'perfect' ? randRange(100, 118, rngCtx, customRng) : randRange(78, 98, rngCtx, customRng)) + paceTransfer * 0.65;
    launchAngleDeg = randRange(31, 41, rngCtx, customRng);
  } else if (shotName === 'Upper Cut') {
    dirDeg = offSign * randRange(118, 146, rngCtx, customRng);
    exitSpeedKmh = (evalObj.grade === 'perfect' ? randRange(102, 122, rngCtx, customRng) : randRange(82, 102, rngCtx, customRng)) + paceTransfer * 0.7;
    launchAngleDeg = randRange(29, 39, rngCtx, customRng);
  } else if (shotName === 'Paddle Sweep') {
    dirDeg = -offSign * randRange(122, 146, rngCtx, customRng);
    exitSpeedKmh = (evalObj.grade === 'perfect' ? randRange(82, 102, rngCtx, customRng) : randRange(64, 84, rngCtx, customRng)) * synergy;
    launchAngleDeg = randRange(6, 14, rngCtx, customRng);
  } else if (shotName === 'Late Cut' && (evalObj.grade === 'perfect' || evalObj.grade === 'good')) {
    dirDeg = offSign * randRange(78, 112, rngCtx, customRng);
    exitSpeedKmh = (evalObj.grade === 'perfect' ? randRange(100, 118, rngCtx, customRng) : randRange(84, 102, rngCtx, customRng)) * synergy;
    launchAngleDeg = randRange(4, 10, rngCtx, customRng);
  } else if (shotName === 'Reverse Sweep') {
    dirDeg = offSign * clamp(Math.max(46, Math.abs(dirDeg)), 46, 92);
    exitSpeedKmh = (evalObj.grade === 'perfect' ? randRange(104, 122, rngCtx, customRng) : randRange(84, 102, rngCtx, customRng)) * synergy;
    launchAngleDeg = loft ? randRange(24, 34, rngCtx, customRng) : randRange(6, 14, rngCtx, customRng);
  } else if (shotName === 'Switch Hit') {
    dirDeg = offSign * clamp(Math.max(32, Math.abs(dirDeg)), 32, 74);
    exitSpeedKmh = (evalObj.grade === 'perfect' ? randRange(116, 132, rngCtx, customRng) : randRange(90, 110, rngCtx, customRng)) * synergy * loftSixPowerScale;
    launchAngleDeg = evalObj.grade === 'perfect' ? randRange(26, 35, rngCtx, customRng) : randRange(32, 44, rngCtx, customRng);
  } else if (loft || shotName === 'Slog') {
    const slogMult = shotName === 'Slog' && evalObj.grade === 'perfect' ? 1.04 : 1.0;
    const isHittableLength = length === 'full' || subLength === 'half_volley' || (length === 'short' && isLineMatched);
    const hittableBonus = isHittableLength ? 1.08 : 1.0;
    if (evalObj.grade === 'perfect') {
      const perfCap = diffCfg?.id === 'hard' ? 0.86 : 0.99;
      const perfLoftScale = !isHardCrossLine
        ? Math.max(loftSixPowerScale, perfCap)
        : loftSixPowerScale;
      exitSpeedKmh = (randRange(120, 138, rngCtx, customRng) + paceTransfer * 0.55) * synergy * slogMult * perfLoftScale * hittableBonus;
      launchAngleDeg = isDisciplinedGoodLength && isHardCrossLine
        ? randRange(35, 44, rngCtx, customRng)
        : randRange(27, 36, rngCtx, customRng);
    } else if (evalObj.grade === 'good') {
      if (isHighCatchRisk) {
        exitSpeedKmh = (randRange(84, 100, rngCtx, customRng) + paceTransfer * 0.22) * clamp(synergy, 0.78, 1.0) * loftSixPowerScale;
        launchAngleDeg = randRange(38, 48, rngCtx, customRng);
      } else {
        exitSpeedKmh = (randRange(90, 108, rngCtx, customRng) + paceTransfer * 0.3) * synergy * loftSixPowerScale * hittableBonus;
        launchAngleDeg = randRange(32, 42, rngCtx, customRng) + (isHardCrossLine ? 6 : 0);
      }
    } else {
      // Mistimed loft → steeper skier with high catch risk
      exitSpeedKmh = randRange(52, 72, rngCtx, customRng);
      launchAngleDeg = randRange(50, 65, rngCtx, customRng);
    }
  } else if (evalObj.grade === 'perfect') {
    exitSpeedKmh = (randRange(114, 132, rngCtx, customRng) + paceTransfer * 0.5) * synergy;
    launchAngleDeg = randRange(3.5, 8.5, rngCtx, customRng);
  } else if (evalObj.grade === 'good') {
    exitSpeedKmh = (randRange(95, 115, rngCtx, customRng) + paceTransfer * 0.35) * synergy;
    launchAngleDeg = randRange(4.5, 10.5, rngCtx, customRng);
  } else {
    exitSpeedKmh = randRange(48, 70, rngCtx, customRng);
    launchAngleDeg = randRange(8, 18, rngCtx, customRng);
  }

  const powerMult = Number.isFinite(Number(batterMods?.powerMult)) ? Number(batterMods.powerMult) : 1;
  if (!isDefensiveStroke && shotName !== 'Defensive Push' && shotName !== 'Edged' && !isEdge) {
    exitSpeedKmh *= powerMult;
  }

  const exitSpeedMps = exitSpeedKmh / 3.6;
  const launchRad = degToRad(launchAngleDeg);
  const dirRad = degToRad(dirDeg);
  const horiz = exitSpeedMps * Math.cos(launchRad);

  return {
    shotName,
    exactShotId: getExactShotId(shotName),
    shotStyle: getShotStyle(shotName),
    loft,
    isEdge,
    contactType,
    isHighCatchRisk,
    lineMatched: isLineMatched,
    crossLine: isHardCrossLine,
    shotMatchup: matchup,
    shotQualityTag: matchup.shotQualityTag,
    contactQuality: reach?.contactQuality || 'middled',
    reachErrorM: reach ? reach.reachErrorM : 0,
    alignmentBonus,
    batterPowerMult: powerMult,
    batterTimingMult: Number.isFinite(Number(batterMods?.timingMult)) ? Number(batterMods.timingMult) : 1,
    timingGrade: evalObj.grade,
    timingCategory,
    timingDeltaMs: bat.timingDeltaMs ?? evalObj.deltaMs,
    exitSpeedKmh: Math.round(exitSpeedKmh),
    launchAngleDeg: Math.round(launchAngleDeg * 10) / 10,
    shotDirDeg: dirDeg,
    vx: horiz * Math.sin(dirRad),
    vy: exitSpeedMps * Math.sin(launchRad),
    vz: -horiz * Math.cos(dirRad),
  };
}

function estimateFullSixDistanceM(ball) {
  // Analytically extend remaining airborne arc to ground level for broadcast distance
  const hSpeed = Math.hypot(ball.vx, ball.vz);
  const disc = Math.max(0, ball.vy * ball.vy + 2 * GRAVITY_MPS2 * Math.max(0, ball.y));
  const tRem = (ball.vy + Math.sqrt(disc)) / GRAVITY_MPS2;
  const extraDist = hSpeed * tRem * 0.85;
  return Math.max(70, Math.round(ball.shotDistanceM + extraDist));
}

function buildBallBanner(state, outcome, runsScored, token, roundedDistM, exactShotId) {
  const exitSpeedKmh = outcome.exitSpeedKmh || 0;
  const timingGrade = outcome.timingGrade || null;
  const contactQuality = outcome.contactQuality ?? state.bat?.contactQuality ?? null;
  const dismissalType = outcome.dismissalType || null;
  const missReason = outcome.missReason ?? state.bat?.missReason ?? null;
  const shotName = outcome.shotName || '';

  let kind;
  let headline;
  let subline;

  if (outcome.isWicket) {
    kind = 'wicket';
    if (dismissalType === 'bowled') {
      headline = 'CLEAN BOWLED!';
      subline = `Timber! ${state.delivery?.speedKmh || 0} km/h`;
    } else if (dismissalType === 'lbw') {
      headline = 'OUT! LBW';
      subline = `Plumb in front • ${state.delivery?.speedKmh || 0} km/h`;
    } else if (dismissalType === 'caught') {
      headline = outcome.isCaughtAndBowled
        ? 'CAUGHT & BOWLED'
        : outcome.isCaughtBehind
          ? 'CAUGHT BEHIND'
          : outcome.isSlipCatch
            ? 'SLIP CATCH'
            : outcome.isDivingCatch
              ? 'DIVING CATCH'
              : 'OUT! CAUGHT';
      subline = outcome.isCaughtAndBowled
        ? `Caught and bowled • ${shotName}`
        : outcome.caughtBy
          ? `${outcome.isDivingCatch ? 'Diving catch' : 'Caught'} by ${outcome.caughtBy} • ${shotName}`
          : shotName;
    } else {
      headline = 'WICKET!';
      subline = shotName;
    }
  } else if (outcome.isSix) {
    kind = 'six';
    headline = 'MAXIMUM SIX!';
    subline = `${shotName} • ${roundedDistM}m • ${exitSpeedKmh} km/h`;
  } else if (outcome.isBoundary4) {
    kind = 'four';
    headline = 'CRACKING FOUR!';
    subline = `${shotName} • ${exitSpeedKmh} km/h`;
  } else if (runsScored > 0) {
    kind = 'runs';
    headline = runsScored === 1 ? '1 RUN' : `${runsScored} RUNS`;
    subline = `${shotName} • ${roundedDistM}m`;
  } else {
    kind = 'dot';
    if (missReason === 'out_of_reach') {
      headline = 'OUT OF REACH';
      subline = 'Step across the crease to reach wide lines';
    } else if (shotName === 'Left Alone') {
      headline = 'DOT BALL';
      subline = 'Cleanly taken by the keeper';
    } else if (shotName === 'Leave') {
      headline = 'LEAVE';
      subline = 'Left well alone through to the keeper';
    } else if (shotName === 'Play and Miss') {
      headline = 'BEATEN!';
      subline = 'Swing and a miss';
    } else {
      headline = 'DOT BALL';
      subline = `${shotName} • Fielded cleanly`;
    }
  }

  return {
    kind,
    token,
    runs: runsScored,
    headline,
    subline,
    shotName,
    exactShotId,
    distanceM: roundedDistM,
    exitSpeedKmh,
    timingGrade,
    contactQuality,
    dismissalType,
    missReason,
    variationLabel: state.delivery?.variationLabel || null,
    bowlerCelebration: outcome.bowlerCelebration ?? null,
  };
}

function finalizeBallOutcome(state, outcome, events) {
  // Single-registration guard: prevent duplicate scoring or double dismissal on an already-resolved ball
  if (
    state?.phase === 'ball_result'
    || state?.phase === 'innings_over'
    || state?.phase === 'victory'
    || state?.phase === 'stage_won'
    || state?.phase === 'super_over_ready'
  ) {
    return state;
  }
  const isPractice = Boolean(state.guidedPractice?.active);
  const effectiveOutcome = (outcome.isWicket && state.mechanics?.freeHitActive && !isPractice)
    ? {
      ...outcome,
      isWicket: false,
      dismissalType: null,
      preserveCommentary: 'Free Hit survival: the batter stays at the crease and keeps the chase alive.',
    }
    : outcome;
  const nextBallsBowled = state.ballsBowled + 1;
  const baseRuns = effectiveOutcome.isWicket ? 0 : effectiveOutcome.runs;
  const overdriveActive = !effectiveOutcome.isWicket && baseRuns > 0 && (state.mechanics?.overdriveBallsLeft || 0) > 0;
  const runsScored = overdriveActive ? baseRuns * 2 : baseRuns;
  const nextRuns = state.runs + runsScored;
  const nextWickets = isPractice ? 0 : state.wickets + (effectiveOutcome.isWicket ? 1 : 0);
  const nextFours = state.fours + (effectiveOutcome.isBoundary4 ? 1 : 0);
  const nextSixes = state.sixes + (effectiveOutcome.isSix ? 1 : 0);
  const nextStreak = (effectiveOutcome.isBoundary4 || effectiveOutcome.isSix) ? state.streakBoundaries + 1 : 0;
  outcome = effectiveOutcome;
  const nextBestStreak = Math.max(state.bestBoundaryStreak, nextStreak);
  const roundedDistM = Math.round(outcome.distanceM || 0);
  const nextHighestShotM = Math.max(state.highestShotM, roundedDistM);
  const nextLongestSixM = outcome.isSix
    ? Math.max(state.longestSixM || 0, roundedDistM)
    : (state.longestSixM || 0);
  const nextScore = state.carryScore + nextRuns;

  const token = outcome.isWicket
    ? 'W'
    : runsScored === 0
      ? '•'
      : String(runsScored);

  const nextOverHistory = [...state.overHistory, token];
  const overStartIdx = Math.floor((nextBallsBowled - 1) / 6) * 6;
  const nextCurrentOver = nextOverHistory.slice(overStartIdx);

  const nextMilestones = [...state.milestonesReached];
  let milestoneActive = null;
  for (const m of WCL_MILESTONES) {
    if (nextRuns >= m && !nextMilestones.includes(m)) {
      nextMilestones.push(m);
      events.push({ type: 'milestone', milestone: m, runs: nextRuns });
      if (m === 50) {
        events.push({ type: 'milestone_50', milestone: 50, runs: nextRuns });
        milestoneActive = 50;
      } else if (m === 100) {
        events.push({ type: 'milestone_100', milestone: 100, runs: nextRuns });
        milestoneActive = 100;
      } else if (m === 150) {
        events.push({ type: 'milestone_100', milestone: 150, runs: nextRuns });
        milestoneActive = 150;
      }
    }
  }

  if (outcome.isSix) {
    events.push({
      type: 'boundary_6',
      runs: 6,
      distanceM: outcome.distanceM,
      shotName: outcome.shotName,
      streakBoundaries: nextStreak,
    });
  } else if (outcome.isBoundary4) {
    events.push({
      type: 'boundary_4',
      runs: 4,
      distanceM: outcome.distanceM,
      shotName: outcome.shotName,
      streakBoundaries: nextStreak,
    });
  } else if (!outcome.isWicket && runsScored > 0) {
    events.push({
      type: 'runs_scored',
      runs: runsScored,
      distanceM: outcome.distanceM,
      shotName: outcome.shotName,
    });
  } else if (!outcome.isWicket && runsScored === 0) {
    events.push({
      type: 'dot_ball',
      runs: 0,
      shotName: outcome.shotName,
      missReason: outcome.missReason ?? state.bat?.missReason ?? null,
      contactQuality: outcome.contactQuality ?? state.bat?.contactQuality ?? null,
    });
  }

  if (
    !isPractice
    && nextBallsBowled > 0
    && nextBallsBowled % 6 === 0
    && nextWickets < state.maxWickets
    && (state.targetRuns === null || nextRuns < state.targetRuns)
  ) {
    events.push({
      type: 'over_complete',
      overNumber: nextBallsBowled / 6,
      runs: nextRuns,
      wickets: nextWickets,
    });
  }

  const nextBallsRemaining = state.maxBalls !== null ? Math.max(0, state.maxBalls - nextBallsBowled) : null;
  const nextRunsNeeded = state.targetRuns !== null ? Math.max(0, state.targetRuns - nextRuns) : null;
  const nextSituation = computeMatchSituation({
    ...state,
    runs: nextRuns,
    ballsBowled: nextBallsBowled,
    runsNeeded: nextRunsNeeded,
    ballsRemaining: nextBallsRemaining,
  });
  const variationLabel = state.delivery?.variationLabel || null;
  const prevDramaForCeleb = ensureDramaState(state);
  const nextWicketStreak = outcome.isWicket ? (prevDramaForCeleb.wicketStreak || 0) + 1 : 0;
  const bowlerCelebration = outcome.isWicket && !isPractice
    ? (
      outcome.bowlerCelebration
      || state.bowlerCelebration
      || selectBowlerCelebration({
        dismissalType: outcome.dismissalType || 'bowled',
        bowlerStyle: state.delivery?.bowlerStyle || 'swing',
        wicketStreak: nextWicketStreak,
        ballsBowled: nextBallsBowled,
        isDivingCatch: Boolean(outcome.isDivingCatch),
        isCloseChase: Boolean(prevDramaForCeleb.closeChase || nextSituation.requiredRunRate >= 9),
      })
    )
    : null;
  let wicketReplay = outcome.isWicket && !isPractice
    ? (
      outcome.wicketReplay
      || state.wicketReplay
      || buildWicketReplay({
        dismissalType: outcome.dismissalType || 'bowled',
        bowlerCelebration,
        buffer: state.replayBuffer,
        state,
        simTimeSec: getReplaySimTime(state),
        caughtBy: outcome.caughtBy || null,
        catcherRole: outcome.catcherRole || outcome.caughtBy || null,
        isCaughtBehind: Boolean(outcome.isCaughtBehind),
        isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled),
        isSlipCatch: Boolean(outcome.isSlipCatch),
        isDivingCatch: Boolean(outcome.isDivingCatch),
      })
    )
    : null;
  const enrichedOutcome = bowlerCelebration
    ? { ...outcome, bowlerCelebration, wicketReplay }
    : outcome;

  const dirDeg = Math.round(enrichedOutcome.shotDirDeg || 0);
  const exactShotId = enrichedOutcome.exactShotId ?? getExactShotId(enrichedOutcome.shotName);
  const contactQuality = enrichedOutcome.contactQuality ?? state.bat?.contactQuality ?? null;
  const missReason = enrichedOutcome.missReason ?? state.bat?.missReason ?? null;
  const lastShot = {
    shotName: enrichedOutcome.shotName,
    exactShotId,
    shotQualityTag: enrichedOutcome.shotQualityTag || null,
    timingGrade: enrichedOutcome.timingGrade,
    timingCategory: enrichedOutcome.timingCategory ?? state.bat?.timingCategory ?? null,
    timingDeltaMs: enrichedOutcome.timingDeltaMs,
    contactQuality,
    contactType: enrichedOutcome.contactType ?? state.bat?.contactType ?? (contactQuality === 'out_of_reach' ? 'miss' : 'middle'),
    missReason,
    exitSpeedKmh: enrichedOutcome.exitSpeedKmh || 0,
    launchAngleDeg: enrichedOutcome.launchAngleDeg || 0,
    dirDeg,
    distanceM: roundedDistM,
    runs: runsScored,
    isBoundary4: Boolean(enrichedOutcome.isBoundary4),
    isSix: Boolean(enrichedOutcome.isSix),
    isWicket: Boolean(enrichedOutcome.isWicket),
    dismissalType: enrichedOutcome.dismissalType || null,
    caughtBy: enrichedOutcome.caughtBy || null,
    catcherRole: enrichedOutcome.catcherRole || enrichedOutcome.caughtBy || null,
    isCaughtBehind: Boolean(enrichedOutcome.isCaughtBehind),
    isCaughtAndBowled: Boolean(enrichedOutcome.isCaughtAndBowled),
    isSlipCatch: Boolean(enrichedOutcome.isSlipCatch),
    catchZone: enrichedOutcome.catchZone || null,
    isDivingCatch: Boolean(enrichedOutcome.isDivingCatch),
    fieldedByBowler: Boolean(enrichedOutcome.fieldedByBowler || enrichedOutcome.fielderId === 'bowler'),
    variationLabel,
    bowlerCelebration,
    matchSituation: nextSituation.matchSituation,
    runsNeeded: nextRunsNeeded,
    ballsRemaining: nextBallsRemaining,
    requiredRunRate: nextSituation.requiredRunRate,
    token,
  };

  const ballBanner = buildBallBanner(state, enrichedOutcome, runsScored, token, roundedDistM, exactShotId);

  const nextShotHistory = [
    ...(state.shotHistory || []),
    {
      dirDeg,
      distanceM: roundedDistM,
      runs: runsScored,
      isSix: Boolean(enrichedOutcome.isSix),
      isBoundary4: Boolean(enrichedOutcome.isBoundary4),
      isWicket: Boolean(enrichedOutcome.isWicket),
      shotName: enrichedOutcome.shotName,
    },
  ];

  // Update full 11-player batting scorecard, strike rotation, partnership, FOW & opponent bowling spell
  let nextScorecard = Array.isArray(state.scorecard) ? state.scorecard.map((row) => ({ ...row })) : [];
  let strikerIdx = state.strikerIndex ?? 0;
  let nonStrikerIdx = state.nonStrikerIndex ?? 1;
  let nextBatterIdx = state.nextBatterIndex ?? 2;
  let nextPartnership = {
    runs: (state.partnership?.runs || 0) + runsScored,
    balls: (state.partnership?.balls || 0) + 1,
  };
  const nextFallOfWickets = Array.isArray(state.fallOfWickets) ? [...state.fallOfWickets] : [];
  let nextBowlingCard = Array.isArray(state.bowlingCard) ? state.bowlingCard.map((row) => ({ ...row })) : [];
  let nextBowlerIdx = state.activeBowlerIndex ?? 0;
  const currentBowlerRow = nextBowlingCard[nextBowlerIdx] || null;

  if (currentBowlerRow) {
    const bowlerBalls = currentBowlerRow.balls + 1;
    const bowlerRuns = currentBowlerRow.runs + runsScored;
    const bowlerWickets = currentBowlerRow.wickets + (outcome.isWicket && !isPractice ? 1 : 0);
    nextBowlingCard[nextBowlerIdx] = {
      ...currentBowlerRow,
      balls: bowlerBalls,
      runs: bowlerRuns,
      wickets: bowlerWickets,
      oversText: formatOvers(bowlerBalls),
    };
  }

  if (nextScorecard.length > 0 && nextScorecard[strikerIdx]) {
    const strikerRow = nextScorecard[strikerIdx];
    const batterBalls = strikerRow.balls + 1;
    const batterRuns = strikerRow.runs + runsScored;
    const batterFours = strikerRow.fours + (runsScored === 4 ? 1 : 0);
    const batterSixes = strikerRow.sixes + (runsScored === 6 ? 1 : 0);
    nextScorecard[strikerIdx] = {
      ...strikerRow,
      runs: batterRuns,
      balls: batterBalls,
      fours: batterFours,
      sixes: batterSixes,
      strikeRate: computeStrikeRate(batterRuns, batterBalls),
    };

    if (outcome.isWicket && !isPractice) {
      const bowlerShort = nextBowlingCard[nextBowlerIdx]?.shortName
        || state.activeBowler?.shortName
        || 'Bowler';
      let dismissalText;
      if (outcome.dismissalType === 'bowled') {
        dismissalText = `b ${bowlerShort}`;
      } else if (outcome.dismissalType === 'lbw') {
        dismissalText = `lbw b ${bowlerShort}`;
      } else if (outcome.dismissalType === 'caught') {
        if (outcome.isCaughtAndBowled) {
          dismissalText = `c & b ${bowlerShort}`;
        } else {
          const catcherShort = pickCatcherShortName(state, outcome);
          dismissalText = `c ${catcherShort} b ${bowlerShort}`;
        }
      } else {
        dismissalText = `out b ${bowlerShort}`;
      }
      nextScorecard[strikerIdx] = {
        ...nextScorecard[strikerIdx],
        status: 'out',
        dismissalText,
      };
      nextFallOfWickets.push({
        wicket: nextWickets,
        runs: nextRuns,
        oversText: formatOvers(nextBallsBowled),
        batterName: nextScorecard[strikerIdx].shortName || nextScorecard[strikerIdx].name,
      });
      nextPartnership = { runs: 0, balls: 0 };
      if (nextWickets < state.maxWickets && nextBatterIdx < nextScorecard.length) {
        strikerIdx = nextBatterIdx;
        nextBatterIdx += 1;
        nextScorecard[strikerIdx] = {
          ...nextScorecard[strikerIdx],
          status: 'striker',
        };
      }
    } else if (!outcome.isWicket && (runsScored === 1 || runsScored === 3)) {
      const prevStriker = strikerIdx;
      strikerIdx = nonStrikerIdx;
      nonStrikerIdx = prevStriker;
    }

    if (!isPractice && nextBallsBowled > 0 && nextBallsBowled % 6 === 0) {
      if (
        nextScorecard[strikerIdx]?.status !== 'out'
        && nextScorecard[nonStrikerIdx]?.status !== 'out'
      ) {
        const prevStriker = strikerIdx;
        strikerIdx = nonStrikerIdx;
        nonStrikerIdx = prevStriker;
      }
      if (nextBowlingCard.length > 0) {
        nextBowlerIdx = (nextBowlerIdx + 1) % nextBowlingCard.length;
      }
    }

    if (nextScorecard[strikerIdx] && nextScorecard[strikerIdx].status !== 'out') {
      nextScorecard[strikerIdx] = { ...nextScorecard[strikerIdx], status: 'striker' };
    }
    if (nextScorecard[nonStrikerIdx] && nextScorecard[nonStrikerIdx].status !== 'out') {
      nextScorecard[nonStrikerIdx] = { ...nextScorecard[nonStrikerIdx], status: 'non_striker' };
    }
  } else if (!isPractice && nextBallsBowled > 0 && nextBallsBowled % 6 === 0 && nextBowlingCard.length > 0) {
    nextBowlerIdx = (nextBowlerIdx + 1) % nextBowlingCard.length;
  }

  const nextActiveBatter = Array.isArray(state.userXI) && state.userXI[strikerIdx]
    ? state.userXI[strikerIdx]
    : state.activeBatter;
  const nextNonStriker = Array.isArray(state.userXI) && state.userXI[nonStrikerIdx]
    ? state.userXI[nonStrikerIdx]
    : state.nonStriker;
  const nextActiveBowler = nextBowlingCard[nextBowlerIdx] || state.activeBowler || null;

  const prevDrama = ensureDramaState(state);
  const onFire = nextStreak >= 3;
  const wicketStreak = outcome.isWicket ? (prevDrama.wicketStreak || 0) + 1 : 0;
  const hatTrickBall = wicketStreak >= 2;
  const closeChase = Boolean(
    state.targetRuns != null
    && nextRunsNeeded > 0
    && nextRunsNeeded <= 18
    && nextBallsRemaining > 0
    && nextBallsRemaining <= 6
  );
  const tensionLevel = computeTensionLevel({
    closeChase,
    hatTrickBall,
    ballsRemaining: nextBallsRemaining,
    runsNeeded: nextRunsNeeded,
    wickets: nextWickets,
    maxWickets: state.maxWickets,
  });

  let crowdExcitement;
  if (outcome.isSix || milestoneActive !== null || onFire) {
    crowdExcitement = 1.0;
  } else if (outcome.isBoundary4) {
    crowdExcitement = 0.82;
  } else if (outcome.isWicket) {
    crowdExcitement = 0.75;
  } else if (runsScored >= 2) {
    crowdExcitement = round2(Math.max(0.45, (prevDrama.crowdExcitement || 0.25) * 0.9));
  } else {
    crowdExcitement = round2(Math.max(0.22, (prevDrama.crowdExcitement || 0.25) * 0.85));
  }

  const triggerFireworks = Boolean(
    outcome.isSix || milestoneActive === 50 || milestoneActive === 100 || milestoneActive === 150
  );
  const triggerWave = Boolean(
    outcome.isBoundary4 || outcome.isSix || milestoneActive === 50 || milestoneActive === 100 || milestoneActive === 150
  );
  const nextDrama = {
    boundaryStreak: nextStreak,
    onFire,
    wicketStreak,
    hatTrickBall,
    closeChase,
    runsNeeded: nextRunsNeeded,
    ballsRemaining: nextBallsRemaining,
    tensionLevel,
    crowdExcitement,
    crowdMood: computeCrowdMood({
      isWicket: Boolean(outcome.isWicket),
      isSix: Boolean(outcome.isSix),
      milestoneActive,
      onFire,
      isBoundary4: Boolean(outcome.isBoundary4),
      runsScored,
      closeChase,
      hatTrickBall,
    }),
    milestoneActive,
    fireworksId: (prevDrama.fireworksId || 0) + (triggerFireworks ? 1 : 0),
    crowdWaveId: (prevDrama.crowdWaveId || 0) + (triggerWave ? 1 : 0),
    bannerLabel: computeDramaBannerLabel({
      milestoneActive,
      hatTrickBall,
      closeChase,
      runsNeeded: nextRunsNeeded,
      ballsRemaining: nextBallsRemaining,
      onFire,
      boundaryStreak: nextStreak,
    }),
  };

  let nextBat = (outcome.isBoundary4 || outcome.isSix)
    ? {
      ...state.bat,
      followHoldTimerSec: FOLLOW_HOLD_DURATION_SEC,
      reflexPose: 'follow_hold',
    }
    : state.bat;
  if (milestoneActive !== null) {
    nextBat = {
      ...nextBat,
      celebrationPose: 'bat_raise',
    };
  }

  const facingBatterName = state.activeBatter?.shortName || state.activeBatter?.name || 'Batter';
  const deliveryBowlerName = currentBowlerRow?.shortName || state.activeBowler?.shortName || 'Bowler';
  const tacticalCtx = {
    variation: state.delivery?.variation || '',
    variationLabel: variationLabel || '',
    tacticReason: state.delivery?.tacticReason || '',
    fieldPreset: state.fieldPreset?.id || '',
    runsNeeded: nextRunsNeeded,
    ballsRemaining: nextBallsRemaining,
    isHatTrickBall: Boolean(hatTrickBall),
    ballNumber: nextBallsBowled,
  };
  let commentary;
  if (outcome.preserveCommentary) {
    commentary = outcome.preserveCommentary;
  } else if (milestoneActive !== null) {
    commentary = generateCricketCommentary({
      type: 'milestone',
      runs: milestoneActive,
      batterName: facingBatterName,
      ballNumber: nextBallsBowled,
    });
  } else if (outcome.isWicket) {
    const isKeeperDismissal = Boolean(
      outcome.isCaughtBehind
      || outcome.catchZone === 'keeper'
      || /^wicketkeeper$|^keeper$/i.test(String(outcome.caughtBy || ''))
    );
    const isSlipDismissal = Boolean(
      outcome.isSlipCatch
      || outcome.catchZone === 'slip'
    );
    const isCaughtAndBowledDismissal = Boolean(
      outcome.isCaughtAndBowled
      || outcome.catchZone === 'bowler'
      || /^bowler$/i.test(String(outcome.catcherRole || outcome.caughtBy || ''))
    );
    commentary = generateCricketCommentary({
      type: 'wicket',
      dismissalType: outcome.dismissalType || 'bowled',
      batterName: facingBatterName,
      bowlerName: deliveryBowlerName,
      fielderName: outcome.caughtBy || null,
      catcherRole: outcome.catcherRole || outcome.caughtBy || null,
      isDivingCatch: Boolean(outcome.isDivingCatch),
      isCaughtBehind: isKeeperDismissal,
      isCaughtAndBowled: isCaughtAndBowledDismissal,
      isSlipCatch: isSlipDismissal,
      catchZone: outcome.catchZone || (isCaughtAndBowledDismissal ? 'bowler' : isKeeperDismissal ? 'keeper' : isSlipDismissal ? 'slip' : ''),
      contactType: outcome.contactType || '',
      shotName: outcome.shotName || '',
      bowlerCelebration,
      ...tacticalCtx,
    });
  } else {
    commentary = generateCricketCommentary({
      type: 'shot',
      runs: runsScored,
      shotName: outcome.shotName,
      strikerName: facingBatterName,
      bowlerName: deliveryBowlerName,
      distanceM: roundedDistM,
      exitSpeedKmh: outcome.exitSpeedKmh || 0,
      timingGrade: outcome.timingGrade || 'good',
      timingCategory: outcome.timingCategory || '',
      contactType: outcome.contactType || '',
      contactQuality: outcome.contactQuality || '',
      pitchLabel: state.pitchConfig?.label || 'Sporting Track',
      isSix: Boolean(outcome.isSix),
      isBoundary4: Boolean(outcome.isBoundary4),
      isEdged: Boolean(outcome.isEdge || outcome.shotName === 'Edged'),
      fieldedByBowler: Boolean(outcome.fieldedByBowler || outcome.fielderId === 'bowler'),
      fielderRole: outcome.fielderRole || '',
      ...tacticalCtx,
    });
  }

  const prevStrikerIdx = state.strikerIndex ?? 0;
  let incomingBatterIdx = null;
  if (outcome.isWicket && !isPractice && nextWickets < state.maxWickets && (state.nextBatterIndex ?? 2) < nextScorecard.length) {
    incomingBatterIdx = state.nextBatterIndex ?? 2;
  }
  if (wicketReplay && outcome.isWicket && !isPractice) {
    const dismissedRow = nextScorecard[prevStrikerIdx] || null;
    const rawDismissedPlayer = (Array.isArray(state.userXI) && state.userXI[prevStrikerIdx]) || state.activeBatter || dismissedRow;
    const updatedDismissed = buildBatterReplayMeta(rawDismissedPlayer, dismissedRow, prevStrikerIdx, {
      dismissalType: outcome.dismissalType || wicketReplay.dismissalType,
      dismissalText: dismissedRow?.dismissalText || wicketReplay.dismissedBatter?.dismissalText || '',
    });
    const updatedIncoming = incomingBatterIdx !== null && Array.isArray(state.userXI) && state.userXI[incomingBatterIdx]
      ? buildBatterReplayMeta(state.userXI[incomingBatterIdx], nextScorecard[incomingBatterIdx], incomingBatterIdx, {
        runs: 0,
        balls: 0,
      })
      : null;
    wicketReplay = {
      ...wicketReplay,
      caughtBy: outcome.caughtBy || wicketReplay.caughtBy || null,
      catcherRole: outcome.catcherRole || outcome.caughtBy || wicketReplay.catcherRole || null,
      catcherFielderId: state.fielding?.activeFielderId || wicketReplay.catcherFielderId || null,
      isCaughtBehind: Boolean(outcome.isCaughtBehind || wicketReplay.isCaughtBehind),
      isCaughtAndBowled: Boolean(outcome.isCaughtAndBowled || wicketReplay.isCaughtAndBowled),
      isSlipCatch: Boolean(outcome.isSlipCatch || wicketReplay.isSlipCatch),
      isDivingCatch: Boolean(outcome.isDivingCatch || wicketReplay.isDivingCatch),
      dismissedBatter: updatedDismissed,
      dismissedBatterWalkOff: wicketReplay.dismissedBatterWalkOff
        || createDismissedBatterWalkOff(updatedDismissed, state.bat?.creaseOffsetX || 0),
      incomingBatter: updatedIncoming,
      visibleBatter: wicketReplay.showDismissedBatter !== false ? updatedDismissed : (updatedIncoming || updatedDismissed),
    };
  }
  const wicketSequence = wicketReplay ? buildWicketSequenceFromReplay(wicketReplay) : null;
  const dismissedBatterWalkOff = wicketReplay?.dismissedBatterWalkOff || null;

  const catcherFielderId = outcome.isWicket && outcome.dismissalType === 'caught'
    ? (state.fielding?.activeFielderId || wicketReplay?.catcherFielderId || null)
    : null;
  const catcherFielder = catcherFielderId && catcherFielderId !== 'keeper' && catcherFielderId !== 'bowler' && Array.isArray(state.fielders)
    ? state.fielders.find((f) => f.id === catcherFielderId) || null
    : null;

  const nextBowler = state.bowler
    ? (outcome.isWicket && bowlerCelebration
      ? (state.bowler.celebrationActive && state.bowler.celebrationTimerSec > 0
        ? state.bowler
        : startBowlerCelebrationRun(state.bowler, bowlerCelebration, {
          handedness: state.activeBatterHandedness || 'RHB',
          catcherX: catcherFielder?.x,
          catcherZ: catcherFielder?.z,
        }))
      : state.bowler)
    : state.bowler;

  const teamCelebration = outcome.isWicket && !isPractice && bowlerCelebration
    ? {
      active: true,
      leaderStyle: bowlerCelebration,
      anchorType: catcherFielder ? 'catcher' : 'bowler',
      anchorFielderId: catcherFielder ? catcherFielder.id : null,
      centerX: round2(catcherFielder ? catcherFielder.x : (nextBowler?.x ?? 0.34)),
      centerZ: round2(catcherFielder ? catcherFielder.z : (nextBowler?.z ?? BOWLER_RELEASE_Z)),
      progress: 0,
    }
    : null;

  const nextFielding = buildPostBallReturnToKeeperFielding(state, outcome);
  const nextPhase = outcome.enterPhase || 'ball_result';
  let broadcastLed = createInactiveBroadcastLed();
  if (outcome.isWicket && !isPractice) {
    const dismissalLabel = outcome.isCaughtAndBowled
      ? 'CAUGHT AND BOWLED'
      : outcome.isCaughtBehind
        ? 'CAUGHT BEHIND'
        : String(outcome.dismissalType || 'OUT').toUpperCase();
    const dismissalSub = `${dismissalLabel} · ${facingBatterName.toUpperCase()}`;
    broadcastLed = evaluateBroadcastLedState({
      event: 'out',
      elapsedSec: 0,
      durationSec: nextPhase === 'ball_result' ? WICKET_LIVE_CELEBRATION_DURATION_SEC : WICKET_DRAMATIC_BEAT_SEC,
      verdictLabel: 'OUT',
      subLabel: dismissalSub,
      pendingSubLabel: `${dismissalLabel} · THIRD UMPIRE`,
      mode: nextPhase === 'ball_result' ? 'decision' : 'perimeter_only',
    });
  } else if (outcome.isSix) {
    const sixSub = `${String(outcome.shotName || 'MAXIMUM').toUpperCase()} · ${roundedDistM}M`;
    broadcastLed = evaluateBroadcastLedState({
      event: 'six',
      elapsedSec: 0,
      durationSec: BALL_RESULT_SIX_DURATION_SEC,
      verdictLabel: 'SIX',
      subLabel: sixSub,
      mode: 'standard',
    });
  } else if (outcome.isBoundary4) {
    const fourSub = `${String(outcome.shotName || 'BOUNDARY').toUpperCase()} · ${roundedDistM}M`;
    broadcastLed = evaluateBroadcastLedState({
      event: 'four',
      elapsedSec: 0,
      durationSec: BALL_RESULT_FOUR_DURATION_SEC,
      verdictLabel: 'FOUR',
      subLabel: fourSub,
      mode: 'standard',
    });
  }

  const mechanicsUpdate = updateMechanicsOnBallFinalized(
    state,
    enrichedOutcome,
    { baseRuns, runsScored, nextRuns, nextBallsBowled, nextWickets, nextStreak, isPractice },
    events,
  );
  const nextMechanics = mechanicsUpdate.mechanics;
  const lastShotWithMechanics = {
    ...lastShot,
    baseRuns,
    surgeMultiplier: mechanicsUpdate.summary.surgeMultiplier,
    mechanicsSummary: mechanicsUpdate.summary,
  };

  return {
    ...state,
    phase: nextPhase,
    phaseTimerSec: 0,
    runs: nextRuns,
    score: nextScore,
    wickets: nextWickets,
    ballsBowled: nextBallsBowled,
    oversText: formatOvers(nextBallsBowled),
    ballsRemaining: nextBallsRemaining,
    runsNeeded: nextRunsNeeded,
    requiredRunRate: nextSituation.requiredRunRate,
    matchSituation: nextSituation.matchSituation,
    bowlerCelebration,
    broadcastLed,
    wicketReplay,
    wicketSequence,
    dismissedBatterWalkOff,
    teamCelebration,
    batterWalkIn: null,
    overBreak: null,
    bowler: nextBowler,
    fielding: nextFielding,
    overHistory: nextOverHistory,
    currentOver: nextCurrentOver,
    scorecard: nextScorecard,
    strikerIndex: strikerIdx,
    nonStrikerIndex: nonStrikerIdx,
    nextBatterIndex: nextBatterIdx,
    activeBatter: nextActiveBatter,
    activeBatterHandedness: resolveBatterHandedness(nextActiveBatter),
    nonStriker: nextNonStriker,
    partnership: nextPartnership,
    fallOfWickets: nextFallOfWickets,
    bowlingCard: nextBowlingCard,
    activeBowlerIndex: nextBowlerIdx,
    activeBowler: nextActiveBowler,
    streakBoundaries: nextStreak,
    bestBoundaryStreak: nextBestStreak,
    sixes: nextSixes,
    fours: nextFours,
    highestShotM: nextHighestShotM,
    longestSixM: nextLongestSixM,
    shotHistory: nextShotHistory,
    strikeRate: computeStrikeRate(nextRuns, nextBallsBowled),
    milestonesReached: nextMilestones,
    bat: nextBat,
    lastShot: lastShotWithMechanics,
    ballBanner,
    activeShotContext: null,
    pendingFieldingOutcome: null,
    commentary,
    drama: nextDrama,
    mechanics: nextMechanics,
  };
}

function resolveGuidedPracticeBall(state, events, rng) {
  const gp = state.guidedPractice;
  const ls = state.lastShot;
  const succeeded = Boolean(
    ls
    && !ls.isWicket
    && ls.contactQuality !== 'out_of_reach'
    && (ls.runs >= 1 || ls.timingGrade === 'perfect' || ls.timingGrade === 'good')
  );

  if (succeeded) {
    const nextCompletedBalls = gp.completedBalls + 1;
    events.push({
      type: 'practice_success',
      ballIndex: gp.ballIndex,
      label: gp.currentSpec?.label || '',
    });

    if (nextCompletedBalls >= gp.totalBalls) {
      const prevDrama = state.drama || createInitialDramaState();
      return {
        ...state,
        wickets: 0,
        phase: 'ball_result',
        status: 'practice_complete',
        drama: {
          ...prevDrama,
          crowdExcitement: 1.0,
          crowdMood: 'celebrate',
          fireworksId: (prevDrama.fireworksId || 0) + 1,
          crowdWaveId: (prevDrama.crowdWaveId || 0) + 1,
        },
        guidedPractice: {
          ...gp,
          active: false,
          completed: true,
          completedBalls: nextCompletedBalls,
          lastAttemptResult: 'success',
          feedbackText: 'Practice complete — match ready',
          slowMoFactor: 1,
          inCueWindow: false,
          cueEmittedThisBall: false,
        },
      };
    }

    const nextIndex = Math.min(gp.ballIndex + 1, WCL_GUIDED_PRACTICE_BALLS.length - 1);
    const nextSpec = WCL_GUIDED_PRACTICE_BALLS[nextIndex];
    const advancedState = {
      ...state,
      wickets: 0,
      aimDirectionDeg: 0,
      shotLoft: false,
      guidedPractice: {
        ...gp,
        active: true,
        completed: false,
        ballIndex: nextIndex,
        completedBalls: nextCompletedBalls,
        attemptsOnBall: 0,
        currentSpec: nextSpec,
        lastAttemptResult: 'success',
        feedbackText: null,
        slowMoFactor: 1,
        inCueWindow: false,
        cueEmittedThisBall: false,
      },
    };
    return prepareNextDelivery(advancedState, rng);
  }

  const feedbackText = ls?.isWicket
    ? 'Keep your eye on the pitch and swing as the ring turns gold'
    : ls?.missReason === 'out_of_reach'
      ? 'Aim toward the ball line as the ring turns gold'
      : 'Swing right as the ring turns gold';

  const retryState = {
    ...state,
    wickets: 0,
    guidedPractice: {
      ...gp,
      active: true,
      completed: false,
      attemptsOnBall: gp.attemptsOnBall + 1,
      lastAttemptResult: 'retry',
      feedbackText,
      slowMoFactor: 1,
      inCueWindow: false,
      cueEmittedThisBall: false,
    },
  };
  return prepareNextDelivery(retryState, rng);
}

function checkPostBallMatchResolution(state, events) {
  if (state.targetRuns !== null && state.runs >= state.targetRuns) {
    const wicketsLeft = Math.max(1, state.maxWickets - state.wickets);
    const resultSummary = `Won by ${wicketsLeft} ${wicketsLeft === 1 ? 'wicket' : 'wickets'}`;
    const stageCount = state.mode === 'world_cup'
      ? WCL_LEAGUE_STAGES.length
      : state.mode === 'test_series'
        ? WCL_TEST_STAGES.length
        : 1;
    const isChampionshipWon = state.stageIndex >= stageCount - 1;
    const nextSeriesWins = state.mode === 'test_series'
      ? (state.seriesWins || 0) + 1
      : (state.seriesWins || 0);
    events.push({
      type: 'stage_won',
      stageIndex: state.stageIndex,
      stageName: state.leagueStage?.name || 'Target Chase',
      runs: state.runs,
      targetRuns: state.targetRuns,
      isChampionshipWon,
      matchOutcome: 'won',
      resultSummary,
    });
    const prevDrama = state.drama || createInitialDramaState();
    const commentary = generateCricketCommentary({
      type: 'match_end',
      won: true,
      resultSummary,
      playerTeamName: state.playerTeam?.name || 'Team',
    });
    return {
      ...state,
      phase: 'stage_won',
      status: 'victory',
      matchOutcome: 'won',
      resultSummary,
      seriesWins: nextSeriesWins,
      phaseTimerSec: 0,
      wicketReplay: null,
      wicketSequence: null,
      batterWalkIn: null,
      overBreak: null,
      commentary,
      mechanics: finalizeMechanicsOnMatchEnd(state, { won: true }),
      drama: {
        ...prevDrama,
        crowdExcitement: 1.0,
        crowdMood: computeCrowdMood({ isVictory: true }),
        fireworksId: (prevDrama.fireworksId || 0) + 1,
        crowdWaveId: (prevDrama.crowdWaveId || 0) + 1,
      },
    };
  }

  const allOut = state.wickets >= state.maxWickets;
  const ballsDone = state.maxBalls !== null && state.ballsBowled >= state.maxBalls;
  if (allOut || ballsDone) {
    const reason = allOut ? 'all_out' : 'overs_complete';
    const isExactTie = !state.isSuperOver
      && state.targetRuns !== null
      && state.runs === state.targetRuns - 1;
    if (isExactTie) {
      const resultSummary = 'Match Tied — Super Over';
      const commentary = generateCricketCommentary({
        type: 'super_over',
        targetRuns: state.targetRuns,
        playerTeamCode: state.playerTeam?.code || 'IND',
      });
      events.push({
        type: 'match_tied',
        reason,
        runs: state.runs,
        wickets: state.wickets,
        ballsBowled: state.ballsBowled,
        score: state.score,
        targetRuns: state.targetRuns,
        matchOutcome: 'tied',
        resultSummary,
      });
      const prevDrama = state.drama || createInitialDramaState();
      return {
        ...state,
        phase: 'super_over_ready',
        status: 'super_over_ready',
        isTied: true,
        matchOutcome: 'tied',
        resultSummary,
        inningsOverReason: reason,
        phaseTimerSec: 0,
        wicketReplay: null,
        wicketSequence: null,
        batterWalkIn: null,
        overBreak: null,
        commentary,
        mechanics: finalizeMechanicsOnMatchEnd(state, { won: false }),
        drama: {
          ...prevDrama,
          tensionLevel: 1.0,
          crowdExcitement: 1.0,
          crowdMood: computeCrowdMood({ closeChase: true }),
        },
      };
    }

    const runsShort = state.targetRuns !== null ? Math.max(1, state.targetRuns - state.runs) : 0;
    const resultSummary = state.targetRuns !== null
      ? `Lost by ${runsShort} ${runsShort === 1 ? 'run' : 'runs'}`
      : 'Innings Complete';
    const nextSeriesLosses = state.mode === 'test_series'
      ? (state.seriesLosses || 0) + 1
      : (state.seriesLosses || 0);
    const commentary = generateCricketCommentary({
      type: 'match_end',
      won: false,
      resultSummary,
      playerTeamName: state.playerTeam?.name || 'Team',
    });
    events.push({
      type: 'innings_over',
      reason,
      runs: state.runs,
      wickets: state.wickets,
      ballsBowled: state.ballsBowled,
      score: state.score,
      targetRuns: state.targetRuns,
      matchOutcome: 'lost',
      resultSummary,
    });
    const prevDrama = state.drama || createInitialDramaState();
    return {
      ...state,
      phase: 'innings_over',
      status: 'innings_over',
      matchOutcome: 'lost',
      resultSummary,
      seriesLosses: nextSeriesLosses,
      inningsOverReason: reason,
      phaseTimerSec: 0,
      wicketReplay: null,
      wicketSequence: null,
      batterWalkIn: null,
      overBreak: null,
      commentary,
      mechanics: finalizeMechanicsOnMatchEnd(state, { won: false }),
      drama: {
        ...prevDrama,
        crowdExcitement: 0.2,
        crowdMood: computeCrowdMood({ isLoss: true }),
      },
    };
  }

  return null;
}

function computeBowlerRunupKinematics(progress) {
  const p = clamp(progress, 0, 1);
  if (p < 0.16) {
    const t = p / 0.16;
    return {
      motionPhase: 'walk_in',
      speedMps: round2(2.4 * t),
      y: 0,
    };
  }
  if (p < 0.76) {
    const t = (p - 0.16) / 0.6;
    return {
      motionPhase: 'runup',
      speedMps: round2(2.4 + (6.8 - 2.4) * t),
      y: 0,
    };
  }
  if (p < 0.9) {
    const t = (p - 0.76) / 0.14;
    return {
      motionPhase: 'bound',
      speedMps: round2(6.8 - 0.4 * t),
      y: round3(Math.sin(t * Math.PI) * 0.24),
    };
  }
  const t = (p - 0.9) / 0.1;
  return {
    motionPhase: 'delivery',
    speedMps: round2(6.4 - 0.8 * t),
    y: 0,
  };
}

function stepBowlerFollowthrough(bowler, dt, options = {}) {
  const prevCelebTimer = Number(bowler.celebrationTimerSec) || 0;
  const nextCelebTimer = decTimer(prevCelebTimer, dt);
  if (nextCelebTimer > 0) {
    return stepBowlerCelebrationRun(bowler, dt, nextCelebTimer);
  }
  if (prevCelebTimer > 0) {
    return {
      ...bowler,
      y: 0,
      vx: 0,
      vz: 0,
      motionPhase: 'followthrough',
      fieldingAction: 'ready_field',
      fieldingProgress: 1,
      diveDir: 0,
      hasBall: false,
      speed: 0,
      speedMps: 0,
      bankAngleRad: 0,
      celebrationActive: false,
      celebrationTimerSec: 0,
      celebrationStyle: null,
    };
  }
  const styleKey = options.style || bowler.style || 'swing';
  const isSpin = Boolean(BOWLER_STYLES[styleKey]?.isSpin);
  const maxFollowZ = isSpin ? -6.1 : -4.85;
  const homeX = Number.isFinite(Number(bowler.homeMarkX)) ? Number(bowler.homeMarkX) : (Number(bowler.x) || 0.34);
  const dangerExitX = (homeX < 0 ? -1 : 1) * (isSpin ? 0.88 : 1.08);
  const prevSpeed = Number.isFinite(bowler.speedMps) ? bowler.speedMps : (isSpin ? 3.4 : 5.6);
  const decelRate = isSpin ? 5.0 : 3.8;
  const nextSpeed = Math.max(0, prevSpeed - decelRate * dt);
  const nextZ = round3(Math.min(maxFollowZ, (Number(bowler.z) || BOWLER_RELEASE_Z) + nextSpeed * dt));
  const atLimit = nextZ >= maxFollowZ - 0.01;
  const actualSpeed = atLimit ? 0 : nextSpeed;
  const lateralRate = actualSpeed > 0.25 ? 2.6 : 1.4;
  const nextX = round3(stepToward(Number(bowler.x) || homeX, dangerExitX, lateralRate, dt));
  const batterX = Number.isFinite(Number(options.batterX)) ? Number(options.batterX) : 0;
  const lookBatter = round3(Math.atan2(batterX - nextX, BAT_CONTACT_Z - nextZ));
  const moveFacing = actualSpeed > 0.45
    ? round3(Math.atan2((nextX - (Number(bowler.x) || nextX)) / Math.max(0.001, dt), Math.max(0.2, actualSpeed)))
    : lookBatter;
  const nextFacing = rotateAngleToward(Number(bowler.facingRad) || 0, moveFacing, 8.5 * dt);
  const nextFollowElapsed = round3((Number(bowler.followThroughElapsedSec) || 0) + dt);
  const readyBlend = round2(clamp(1 - actualSpeed / 1.35, 0, 1));
  const allowFieldReady = Boolean(options.allowFieldReadyPhase) && actualSpeed <= 0.25;
  return {
    ...bowler,
    x: nextX,
    y: 0,
    z: nextZ,
    vx: round3((nextX - (Number(bowler.x) || nextX)) / Math.max(0.001, dt)),
    vz: round3(actualSpeed),
    facingRad: round3(nextFacing),
    motionPhase: allowFieldReady ? 'field_ready' : 'followthrough',
    fieldingAction: readyBlend >= 0.2 ? 'ready_field' : null,
    fieldingProgress: readyBlend,
    diveDir: 0,
    hasBall: false,
    speed: round2(actualSpeed),
    speedMps: round2(actualSpeed),
    stridePhase: round3((Number(bowler.stridePhase) || 0) + actualSpeed * dt * 2.2),
    bankAngleRad: 0,
    followThroughElapsedSec: nextFollowElapsed,
    celebrationActive: false,
    celebrationTimerSec: 0,
    celebrationStyle: bowler.celebrationStyle || null,
  };
}

function stepBowlerBackupStumps(bowler, lookX, lookZ, dt) {
  if (!bowler) return bowler;
  const targetX = round2(clamp(-(Number(lookX) || 0) * 0.04, -0.62, 0.62));
  const targetZ = BOWLER_BACKUP_STUMPS_Z;
  const bx = Number(bowler.x) || 0.34;
  const bz = Number(bowler.z) || -6.4;
  const dx = targetX - bx;
  const dz = targetZ - bz;
  const dist = Math.hypot(dx, dz);
  const lookAngle = round3(Math.atan2((Number(lookX) || 0) - bx, (Number(lookZ) || 0) - bz));
  if (dist > 0.32) {
    const speed = Math.min(BOWLER_JOG_MARK_MPS + 0.6, Math.max(2.4, dist * 1.6));
    const step = Math.min(dist, speed * dt);
    const nx = round3(bx + (dx / dist) * step);
    const nz = round3(bz + (dz / dist) * step);
    const vx = round3((dx / dist) * speed);
    const vz = round3((dz / dist) * speed);
    const moveAngle = Math.atan2(dx, dz);
    const facingRad = rotateAngleToward(Number(bowler.facingRad) || moveAngle, moveAngle, 12 * dt);
    const nextStride = round3((Number(bowler.stridePhase) || 0) + speed * dt * 1.85);
    return {
      ...bowler,
      x: nx,
      y: 0,
      z: nz,
      vx,
      vz,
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
  const facingRad = rotateAngleToward(Number(bowler.facingRad) || lookAngle, lookAngle, 14 * dt);
  return {
    ...bowler,
    x: targetX,
    y: 0,
    z: targetZ,
    vx: 0,
    vz: 0,
    facingRad: round3(facingRad),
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

function stepBowlerJogToMark(bowler, dt, batterX = 0, targetMarkX = null) {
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
    const vx = round3((dx / dist) * speed);
    const vz = round3((dz / dist) * speed);
    const moveAngle = Math.atan2(dx, dz);
    const facingRad = rotateAngleToward(Number(bowler.facingRad) || moveAngle, moveAngle, 11 * dt);
    const nextStride = round3((Number(bowler.stridePhase) || 0) + speed * dt * 1.65);
    return {
      ...bowler,
      x: nx,
      y: 0,
      z: nz,
      vx,
      vz,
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
  const targetLook = round3(Math.atan2((Number(batterX) || 0) - markX, BAT_CONTACT_Z - markZ));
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
    lookTargetRad: targetLook,
  };
}

function stepBowlerActiveFielding(bowler, ball, fielders, dt, batterX = 0) {
  if (!bowler) return bowler;
  if ((Number(bowler.celebrationTimerSec) || 0) > 0 || bowler.celebrationActive) {
    return stepBowlerFollowthrough(bowler, dt, { batterX });
  }
  const bx = Number(bowler.x) || 0.34;
  const bz = Number(bowler.z) || -6.2;
  const ballX = Number(ball?.x) || 0;
  const ballZ = Number(ball?.z) || 0;
  const ballVx = Number(ball?.vx) || 0;
  const ballVz = Number(ball?.vz) || 0;
  const distToBall = Math.hypot(ballX - bx, ballZ - bz);

  let closestOutfielderDist = Infinity;
  if (Array.isArray(fielders)) {
    for (const f of fielders) {
      const fd = Math.hypot((Number(f.x) || 0) - ballX, (Number(f.z) || 0) - ballZ);
      if (fd < closestOutfielderDist) closestOutfielderDist = fd;
    }
  }

  const ballApproachingCorridor = ballVz < -0.6
    && Math.abs(ballX) <= 10.5
    && ballZ >= -18.5
    && ballZ <= BAT_CONTACT_Z + 0.5;
  const ballInMidPitchPocket = distToBall <= 13.5
    && Math.abs(ballX) <= 12.5
    && ballZ >= -18.5
    && ballZ <= 7.5;
  const bowlerIsNearest = distToBall <= closestOutfielderDist + 2.5
    && Math.abs(ballX) <= 14.5
    && ballZ >= -20.0
    && ballZ <= 7.5;

  if (ballApproachingCorridor || ballInMidPitchPocket || bowlerIsNearest) {
    let targetX = ballX;
    let targetZ = ballZ;
    if (ballVz < -1.0 && ballZ > bz) {
      const tIntercept = clamp((bz - ballZ) / ballVz, 0.05, 0.65);
      targetX = clamp(ballX + ballVx * tIntercept, -12.0, 12.0);
      targetZ = clamp(ballZ + ballVz * tIntercept, -17.5, 6.5);
    }
    const dx = targetX - bx;
    const dz = targetZ - bz;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.3) {
      const prevSpeed = Number.isFinite(Number(bowler.speedMps)) ? Number(bowler.speedMps) : 0;
      const desiredSpeed = Math.min(BOWLER_FIELD_SPRINT_MPS, Math.max(2.6, dist * 3.2));
      const nextSpeed = prevSpeed < desiredSpeed
        ? Math.min(desiredSpeed, prevSpeed + 14.0 * dt)
        : Math.max(desiredSpeed, prevSpeed - 12.0 * dt);
      const step = Math.min(dist, nextSpeed * dt);
      const nx = round3(bx + (dx / dist) * step);
      const nz = round3(bz + (dz / dist) * step);
      const vx = round3((dx / dist) * nextSpeed);
      const vz = round3((dz / dist) * nextSpeed);
      const moveAngle = Math.atan2(dx, dz);
      const facingRad = rotateAngleToward(Number(bowler.facingRad) || moveAngle, moveAngle, 13.5 * dt);
      const nextStride = round3((Number(bowler.stridePhase) || 0) + nextSpeed * dt * 2.0);
      return {
        ...bowler,
        x: nx,
        y: 0,
        z: nz,
        vx,
        vz,
        facingRad: round3(facingRad),
        speed: round2(nextSpeed),
        speedMps: round2(nextSpeed),
        stridePhase: nextStride,
        motionPhase: 'field_chase',
        fieldingAction: 'sprint_chase',
        fieldingProgress: round2((nextStride % (Math.PI * 2)) / (Math.PI * 2)),
        diveDir: 0,
        hasBall: false,
        bankAngleRad: round3(clamp(normalizeAngleRad(moveAngle - (Number(bowler.facingRad) || moveAngle)) * 0.3, -0.2, 0.2)),
      };
    }
    const lookBall = round3(Math.atan2(ballX - bx, ballZ - bz));
    return {
      ...bowler,
      vx: 0,
      vz: 0,
      speed: 0,
      speedMps: 0,
      facingRad: round3(rotateAngleToward(Number(bowler.facingRad) || lookBall, lookBall, 15 * dt)),
      motionPhase: 'field_ready',
      fieldingAction: 'ready_field',
      fieldingProgress: 1,
      diveDir: 0,
      hasBall: false,
      bankAngleRad: 0,
    };
  }

  // Ball is hit into the outfield away from bowler -> bowler jogs to back up the non-striker stumps!
  return stepBowlerBackupStumps(bowler, ballX, ballZ, dt);
}

function buildPostBallReturnToKeeperFielding(state, outcome) {
  const prevFielding = state?.fielding || createInitialFieldingState();
  if (!outcome || outcome.isBoundary4 || outcome.isSix) {
    return {
      ...prevFielding,
      returnThrow: null,
    };
  }
  const keeper = state?.keeper || { x: 0.18, z: KEEPER_PACE_HOME_Z };
  const keeperTarget = {
    x: round2(Number(keeper.x) || 0),
    y: 1.05,
    z: round2(Number(keeper.z) || KEEPER_PACE_HOME_Z),
  };
  const activeFielderId = prevFielding.activeFielderId || outcome.fielderId || null;
  const isKeeperHandled = activeFielderId === 'keeper'
    || Boolean(outcome.isCaughtBehind)
    || (!activeFielderId && !outcome.isWicket && (outcome.runs || 0) === 0);

  if (isKeeperHandled) {
    return {
      ...prevFielding,
      returnThrow: {
        active: false,
        pending: false,
        phase: 'keeper_received',
        fielderId: 'keeper',
        from: keeperTarget,
        to: keeperTarget,
        elapsedSec: 0,
        durationSec: 0,
        progress: 1,
      },
    };
  }

  // Non-boundary fielded ball or catch (or stump-end gather): throw/relay back to Wicketkeeper!
  const fielderObj = activeFielderId === 'bowler'
    ? (state?.bowler ? { x: state.bowler.x, z: state.bowler.z } : null)
    : activeFielderId && Array.isArray(state?.fielders)
      ? state.fielders.find((f) => f.id === activeFielderId) || null
      : null;
  const ballX = Number(state?.ball?.x);
  const ballZ = Number(state?.ball?.z);
  const useCatcherOrigin = Boolean(outcome.isWicket && outcome.dismissalType === 'caught' && fielderObj);
  const fromX = useCatcherOrigin
    ? round2(fielderObj.x)
    : Number.isFinite(ballX)
      ? round2(ballX)
      : round2(fielderObj?.x || 0);
  const fromZ = useCatcherOrigin
    ? round2(fielderObj.z)
    : Number.isFinite(ballZ)
      ? round2(ballZ)
      : round2(fielderObj?.z || 0);
  const distToKeeper = Math.hypot(keeperTarget.x - fromX, keeperTarget.z - fromZ);
  if (distToKeeper <= 0.45) {
    return {
      ...prevFielding,
      returnThrow: {
        active: false,
        pending: false,
        phase: 'keeper_received',
        fielderId: activeFielderId,
        from: { x: fromX, y: 1.45, z: fromZ },
        to: keeperTarget,
        elapsedSec: 0,
        durationSec: 0,
        progress: 1,
      },
    };
  }
  const durationSec = round2(clamp(0.42 + distToKeeper * 0.012, 0.46, 0.92));
  return {
    ...prevFielding,
    returnThrow: {
      active: true,
      pending: true,
      phase: 'return_to_keeper',
      fielderId: activeFielderId,
      from: { x: fromX, y: 1.45, z: fromZ },
      to: keeperTarget,
      elapsedSec: 0,
      durationSec,
      progress: 0,
    },
  };
}

function stepBallReturnToKeeper(state, dt, events) {
  const fielding = state?.fielding;
  const rt = fielding?.returnThrow;
  if (!fielding || !rt) {
    return { ball: state.ball, keeper: state.keeper, fielding };
  }
  const liveKeeper = state.keeper || { x: 0.18, z: KEEPER_PACE_HOME_Z };
  const targetTo = {
    x: round2(Number(liveKeeper.x) || 0),
    y: 1.05,
    z: round2(Number(liveKeeper.z) || KEEPER_PACE_HOME_Z),
  };

  if (!rt.active || rt.phase === 'keeper_received') {
    if (fielding.phase === 'keeper_received') {
      return {
        ball: {
          ...state.ball,
          x: targetTo.x,
          y: 1.05,
          z: targetTo.z,
          vx: 0,
          vy: 0,
          vz: 0,
          visible: true,
        },
        keeper: liveKeeper,
        fielding: {
          ...fielding,
          returnThrow: { ...rt, to: targetTo },
        },
      };
    }
    if (rt.phase === 'keeper_received') {
      return {
        ball: {
          ...state.ball,
          x: targetTo.x,
          y: 1.05,
          z: targetTo.z,
          vx: 0,
          vy: 0,
          vz: 0,
          visible: true,
        },
        keeper: liveKeeper,
        fielding: {
          ...fielding,
          phase: 'keeper_received',
          returnThrow: { ...rt, to: targetTo, progress: 1 },
        },
      };
    }
    return { ball: state.ball, keeper: liveKeeper, fielding };
  }

  const dur = Math.max(0.25, Number(rt.durationSec) || RETURN_TO_KEEPER_DURATION_SEC);
  const nextElapsed = round3((Number(rt.elapsedSec) || 0) + dt);
  const t = clamp(nextElapsed / dur, 0, 1);
  const from = rt.from || { x: Number(state.ball?.x) || 0, y: 1.45, z: Number(state.ball?.z) || 0 };
  const throwDist = Math.hypot(targetTo.x - from.x, targetTo.z - from.z);
  const peakY = clamp(1.85 + throwDist * 0.035, 1.95, 3.85);
  const midY = 0.5 * (from.y + targetTo.y);

  if (t >= 1) {
    if (Array.isArray(events)) {
      events.push({
        type: 'ball_returned_to_keeper',
        fielderId: rt.fielderId || null,
        x: targetTo.x,
        y: targetTo.y,
        z: targetTo.z,
      });
    }
    const nextKeeper = liveKeeper.action === 'celebrate' || liveKeeper.action === 'celebrate_run'
      ? { ...liveKeeper, gloveY: 1.05 }
      : {
        ...liveKeeper,
        gloveY: 1.05,
        action: 'gather',
        actionProgress: 1,
      };
    return {
      ball: {
        ...state.ball,
        x: targetTo.x,
        y: targetTo.y,
        z: targetTo.z,
        vx: 0,
        vy: 0,
        vz: 0,
        visible: true,
        radialDistM: Math.hypot(targetTo.x, targetTo.z),
      },
      keeper: nextKeeper,
      fielding: {
        ...fielding,
        phase: 'keeper_received',
        phaseElapsedSec: nextElapsed,
        throwProgress: 1,
        returnThrow: {
          ...rt,
          active: false,
          pending: false,
          phase: 'keeper_received',
          to: targetTo,
          elapsedSec: dur,
          progress: 1,
        },
      },
    };
  }

  const bx = round3(from.x + (targetTo.x - from.x) * t);
  const bz = round3(from.z + (targetTo.z - from.z) * t);
  const by = round3((1 - t) * from.y + t * targetTo.y + 4 * t * (1 - t) * (peakY - midY));
  const bvx = round2((targetTo.x - from.x) / dur);
  const bvz = round2((targetTo.z - from.z) / dur);
  const bvy = round2((targetTo.y - from.y + 4 * (1 - 2 * t) * (peakY - midY)) / dur);

  const nextKeeper = liveKeeper.action === 'celebrate' || liveKeeper.action === 'celebrate_run'
    ? { ...liveKeeper, gloveY: round2(clamp(by, 0.95, 1.45)) }
    : {
      ...liveKeeper,
      gloveY: round2(clamp(by, 0.95, 1.45)),
      action: t >= 0.78 ? 'gather' : 'rise',
      actionProgress: round2(t),
      facingRad: round3(Math.atan2(bx - liveKeeper.x, bz - liveKeeper.z)),
    };

  return {
    ball: {
      ...state.ball,
      x: bx,
      y: by,
      z: bz,
      vx: bvx,
      vy: bvy,
      vz: bvz,
      visible: true,
      radialDistM: Math.hypot(bx, bz),
    },
    keeper: nextKeeper,
    fielding: {
      ...fielding,
      phase: 'return_to_keeper',
      phaseElapsedSec: nextElapsed,
      throwProgress: round2(t),
      returnThrow: {
        ...rt,
        active: true,
        pending: false,
        phase: 'return_to_keeper',
        to: targetTo,
        elapsedSec: nextElapsed,
        progress: round3(t),
      },
    },
  };
}

function stepKeeperReturnHome(keeper, delivery, dt, crouchProgress = 0) {
  if (!keeper) return keeper;
  const isSpin = Boolean(BOWLER_STYLES[delivery?.bowlerStyle]?.isSpin);
  const homeZ = Number.isFinite(Number(keeper.homeZ))
    ? Number(keeper.homeZ)
    : (isSpin ? KEEPER_SPIN_HOME_Z : KEEPER_PACE_HOME_Z);
  const homeX = isSpin ? 0.14 : 0.18;
  const dx = homeX - (Number(keeper.x) || 0);
  const dz = homeZ - (Number(keeper.z) || homeZ);
  const dist = Math.hypot(dx, dz);
  if (dist > 0.25) {
    const speed = dist > 12 ? 6.2 : FIELDER_JOG_BACK_MPS;
    const step = Math.min(dist, speed * dt);
    const nx = round2((Number(keeper.x) || 0) + (dx / dist) * step);
    const nz = round2((Number(keeper.z) || homeZ) + (dz / dist) * step);
    return {
      ...keeper,
      x: nx,
      y: 0,
      z: nz,
      homeZ,
      gloveY: 0.96,
      action: 'jog',
      celebrationStyle: null,
      speedMps: round2(speed),
      stridePhase: round3((Number(keeper.stridePhase) || 0) + speed * dt * 1.85),
      actionProgress: round2(((Number(keeper.stridePhase) || 0) % (Math.PI * 2)) / (Math.PI * 2)),
      facingRad: dist > 0.65 ? round3(Math.atan2(dx, dz)) : Math.PI,
    };
  }
  return {
    ...keeper,
    x: homeX,
    y: 0,
    z: homeZ,
    homeZ,
    gloveY: round2(0.82 - crouchProgress * 0.24),
    action: 'crouch',
    celebrationStyle: null,
    speedMps: 0,
    actionProgress: crouchProgress,
    facingRad: Math.PI,
  };
}

function stepTeamCelebrationConvergence(state, dt, celebProgress = 0) {
  const leaderStyle = state.bowlerCelebration
    || state.wicketReplay?.bowlerCelebration
    || state.bowler?.celebrationStyle
    || 'fist_pump';
  const leaderIdx = Math.max(0, WCL_BOWLER_CELEBRATIONS.indexOf(leaderStyle));
  const catcherId = (state.lastShot?.dismissalType === 'caught' || state.wicketReplay?.dismissalType === 'caught' || state.pendingFieldingOutcome?.dismissalType === 'caught')
    ? (state.wicketReplay?.catcherFielderId || state.fielding?.activeFielderId || null)
    : null;
  const catcherFielder = catcherId && catcherId !== 'keeper' && Array.isArray(state.fielders)
    ? state.fielders.find((f) => f.id === catcherId) || null
    : null;

  const anchorX = catcherFielder ? Number(catcherFielder.x) || 0 : (Number(state.bowler?.x) || 0.34);
  const anchorZ = catcherFielder ? Number(catcherFielder.z) || 0 : (Number(state.bowler?.z) || -6.5);
  const totalFielders = Array.isArray(state.fielders) ? state.fielders.length : 9;
  const maxFieldCoord = BOUNDARY_RADIUS_M - 2.0;

  const nextFielders = (state.fielders || []).map((f, i) => {
    const celebrationStyle = f.id === catcherId
      ? leaderStyle
      : WCL_BOWLER_CELEBRATIONS[(leaderIdx + i + 1) % WCL_BOWLER_CELEBRATIONS.length];

    if (f.id === catcherId) {
      const lookX = Number(state.bowler?.x) || 0;
      const lookZ = Number(state.bowler?.z) || 0;
      const faceBowler = Math.hypot(lookX - f.x, lookZ - f.z) > 0.1
        ? round3(Math.atan2(lookX - f.x, lookZ - f.z))
        : f.facingRad;
      return {
        ...f,
        vx: 0,
        vz: 0,
        speedMps: 0,
        isChasing: false,
        celebrationStyle,
        huddleTarget: { x: round2(f.x), z: round2(f.z) },
        facingRad: rotateAngleToward(f.facingRad ?? faceBowler, faceBowler, FIELDER_IDLE_TURN_RATE_RAD_S * dt),
        action: 'celebrate',
        actionProgress: round2(clamp(celebProgress, 0, 1)),
      };
    }

    // Spaced cleanly on a 1.6..3.4m huddle ring around the bowler (or catching fielder)!
    const ringAngle = (i / Math.max(1, totalFielders)) * Math.PI * 2 + 0.38;
    const ringRadius = 1.65 + (i % 3) * 0.82; // 1.65m, 2.47m, 3.29m (all inside 1.6..3.4m!)
    const slotX = clamp(anchorX + Math.cos(ringAngle) * ringRadius, -maxFieldCoord, maxFieldCoord);
    const slotZ = clamp(anchorZ + Math.sin(ringAngle) * ringRadius, -maxFieldCoord, maxFieldCoord);
    const dx = slotX - f.x;
    const dz = slotZ - f.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.42) {
      const runSpeed = dist > 22 ? 6.6 : 5.8;
      const moved = stepFielderLocomotion(f, {
        targetX: slotX,
        targetZ: slotZ,
        desiredSpeedMps: runSpeed,
        idleLookX: anchorX,
        idleLookZ: anchorZ,
        dt,
        actionWhenMoving: 'celebrate_run',
        isChasing: false,
        arriveRadius: 0.38,
      });
      return {
        ...moved,
        celebrationStyle,
        huddleTarget: { x: round2(slotX), z: round2(slotZ) },
        action: moved.speedMps > 0.25 ? 'celebrate_run' : 'celebrate',
      };
    }

    const faceCenter = Math.hypot(anchorX - f.x, anchorZ - f.z) > 0.05
      ? round3(Math.atan2(anchorX - f.x, anchorZ - f.z))
      : f.facingRad;
    return {
      ...f,
      vx: 0,
      vz: 0,
      speedMps: 0,
      isChasing: false,
      celebrationStyle,
      huddleTarget: { x: round2(slotX), z: round2(slotZ) },
      facingRad: rotateAngleToward(f.facingRad ?? faceCenter, faceCenter, FIELDER_IDLE_TURN_RATE_RAD_S * dt),
      action: 'celebrate',
      actionProgress: round2(((celebProgress * 1.4) + i * 0.13) % 1),
    };
  });

  // Wicketkeeper also runs inward to join the team celebration huddle!
  let nextKeeper = state.keeper;
  if (nextKeeper) {
    const keeperStyle = WCL_BOWLER_CELEBRATIONS[(leaderIdx + 3) % WCL_BOWLER_CELEBRATIONS.length];
    const kSlotX = clamp(anchorX - 0.95, -maxFieldCoord, maxFieldCoord);
    const kSlotZ = clamp(anchorZ + 1.85, -maxFieldCoord, maxFieldCoord);
    const kdx = kSlotX - (Number(nextKeeper.x) || 0);
    const kdz = kSlotZ - (Number(nextKeeper.z) || KEEPER_PACE_HOME_Z);
    const kDist = Math.hypot(kdx, kdz);
    if (kDist > 0.45) {
      const kSpeed = 5.8;
      const kStep = Math.min(kDist, kSpeed * dt);
      const kx = round2((Number(nextKeeper.x) || 0) + (kdx / kDist) * kStep);
      const kz = round2((Number(nextKeeper.z) || KEEPER_PACE_HOME_Z) + (kdz / kDist) * kStep);
      nextKeeper = {
        ...nextKeeper,
        x: kx,
        y: 0,
        z: kz,
        gloveY: 1.32,
        action: 'celebrate_run',
        celebrationStyle: keeperStyle,
        speedMps: kSpeed,
        stridePhase: round3((Number(nextKeeper.stridePhase) || 0) + kSpeed * dt * 1.95),
        actionProgress: round2(clamp(celebProgress, 0, 1)),
        facingRad: round3(Math.atan2(kdx, kdz)),
      };
    } else {
      nextKeeper = {
        ...nextKeeper,
        y: 0,
        gloveY: 1.55,
        action: 'celebrate',
        celebrationStyle: keeperStyle,
        speedMps: 0,
        actionProgress: round2(clamp(celebProgress, 0, 1)),
        facingRad: Math.hypot(anchorX - nextKeeper.x, anchorZ - nextKeeper.z) > 0.05
          ? round3(Math.atan2(anchorX - nextKeeper.x, anchorZ - nextKeeper.z))
          : Math.PI,
      };
    }
  }

  const prevWalkOff = state.dismissedBatterWalkOff
    || state.wicketReplay?.dismissedBatterWalkOff
    || (state.wicketReplay?.dismissedBatter
      ? createDismissedBatterWalkOff(state.wicketReplay.dismissedBatter, state.bat?.creaseOffsetX || 0)
      : null);
  const nextWalkOff = stepDismissedBatterWalkOff(prevWalkOff, dt, WICKET_LIVE_CELEBRATION_DURATION_SEC);

  const teamCelebration = {
    active: true,
    leaderStyle,
    anchorType: catcherFielder ? 'catcher' : 'bowler',
    anchorFielderId: catcherFielder ? catcherFielder.id : null,
    centerX: round2(anchorX),
    centerZ: round2(anchorZ),
    progress: round3(clamp(celebProgress, 0, 1)),
  };

  return {
    fielders: nextFielders,
    keeper: nextKeeper,
    dismissedBatterWalkOff: nextWalkOff,
    teamCelebration,
  };
}

function stepFielderLocomotion(
  f,
  {
    targetX,
    targetZ,
    desiredSpeedMps,
    idleLookX,
    idleLookZ,
    dt,
    actionWhenMoving = 'sprint',
    isChasing = false,
    arriveRadius = 0.28,
  }
) {
  const curVx = f.vx || 0;
  const curVz = f.vz || 0;
  const curSpeed = Math.hypot(curVx, curVz);
  const curFacing = Number.isFinite(f.facingRad)
    ? f.facingRad
    : Math.atan2((Number(idleLookX) || 0) - f.x, BAT_CONTACT_Z - f.z);
  const maxTurn = FIELDER_MAX_TURN_RATE_RAD_S * dt;
  const idleMaxTurn = FIELDER_IDLE_TURN_RATE_RAD_S * dt;

  const dx = targetX - f.x;
  const dz = targetZ - f.z;
  const dist = Math.hypot(dx, dz);
  const cappedDesiredSpeed = Math.min(MAX_FIELDER_PURSUIT_MPS, Math.max(0, Number(desiredSpeedMps) || 0));
  const shouldMove = cappedDesiredSpeed > 0 && dist > arriveRadius;

  const lookDx = idleLookX - f.x;
  const lookDz = idleLookZ - f.z;
  const lookAngle = Math.hypot(lookDx, lookDz) > 0.01 ? Math.atan2(lookDx, lookDz) : curFacing;

  // Slip & Gully cordon side-step/back-pedal: when making small cordon adjustments (<= 2.4m) outside an active chase,
  // slips move onto their mark while keeping their eyes & body facing the batsman (NEVER turning toward +Z boundary!).
  if (shouldMove && !isChasing && actionWhenMoving === 'jog' && isSlipRole(f.role) && dist <= 2.4) {
    const step = Math.min(dist, Math.min(3.6, cappedDesiredSpeed) * dt);
    const nx = dist <= 0.04 ? targetX : f.x + (dx / dist) * step;
    const nz = dist <= 0.04 ? targetZ : f.z + (dz / dist) * step;
    const nextLookAngle = Math.atan2(idleLookX - nx, idleLookZ - nz);
    const alignedFacing = rotateAngleToward(curFacing, nextLookAngle, idleMaxTurn);
    const rem = Math.hypot(targetX - nx, targetZ - nz);
    return {
      ...f,
      x: nx,
      z: nz,
      vx: 0,
      vz: 0,
      speedMps: 0,
      stridePhase: f.stridePhase || 0,
      facingRad: rem <= 0.35 ? nextLookAngle : alignedFacing,
      isChasing: false,
      action: 'ready',
      actionProgress: 0,
    };
  }

  let nextFacing = curFacing;
  let nextSpeed = curSpeed;

  if (shouldMove) {
    const targetAngle = Math.atan2(dx, dz);
    nextFacing = rotateAngleToward(curFacing, targetAngle, maxTurn);
    const angleErr = Math.abs(normalizeAngleRad(targetAngle - nextFacing));
    const speedRatio = clamp(cappedDesiredSpeed / FIELDER_SPRINT_MPS, 0.75, 1.35);
    const effectiveAccel = FIELDER_ACCEL_MPS2 * speedRatio;
    const isSprinting = actionWhenMoving === 'sprint';
    const brakeCap = isSprinting
      ? cappedDesiredSpeed
      : Math.sqrt(2 * FIELDER_DECEL_MPS2 * Math.max(0, dist - 0.08));
    const targetSpeed = angleErr > 1.15
      ? 0
      : Math.min(cappedDesiredSpeed, Math.max(0.45, brakeCap))
        * clamp(Math.cos(angleErr * 0.45), 0.5, 1);

    if (curSpeed < targetSpeed) {
      nextSpeed = Math.min(targetSpeed, curSpeed + effectiveAccel * dt);
    } else {
      nextSpeed = Math.max(targetSpeed, curSpeed - FIELDER_DECEL_MPS2 * dt);
    }
    nextSpeed = Math.min(MAX_FIELDER_PURSUIT_MPS, nextSpeed);
  } else if (curSpeed > FIELDER_MOVE_FACING_THRESHOLD_MPS) {
    // Decelerating at destination: immediately begin turning toward idleLook (the batsman/ball)
    // instead of locking onto a stale +Z jog-back velocity angle!
    nextSpeed = Math.max(0, curSpeed - FIELDER_DECEL_MPS2 * 1.35 * dt);
    nextFacing = rotateAngleToward(curFacing, lookAngle, idleMaxTurn);
    if (nextSpeed <= FIELDER_MOVE_FACING_THRESHOLD_MPS) {
      const snappedX = dist <= 0.35 ? targetX : f.x;
      const snappedZ = dist <= 0.35 ? targetZ : f.z;
      const finalLook = Math.atan2(idleLookX - snappedX, idleLookZ - snappedZ);
      return {
        ...f,
        x: snappedX,
        z: snappedZ,
        vx: 0,
        vz: 0,
        speedMps: 0,
        facingRad: rotateAngleToward(nextFacing, finalLook, idleMaxTurn),
        isChasing,
        action: 'ready',
        actionProgress: 0,
      };
    }
  } else {
    const snappedX = !isChasing && dist > 0 && dist <= 0.14 ? targetX : f.x;
    const snappedZ = !isChasing && dist > 0 && dist <= 0.14 ? targetZ : f.z;
    const finalLookDx = idleLookX - snappedX;
    const finalLookDz = idleLookZ - snappedZ;
    const finalLook = Math.hypot(finalLookDx, finalLookDz) > 0.01
      ? Math.atan2(finalLookDx, finalLookDz)
      : curFacing;
    const rotated = rotateAngleToward(curFacing, finalLook, idleMaxTurn);
    const lockedFacing = Math.abs(normalizeAngleRad(finalLook - rotated)) <= 0.05 ? finalLook : rotated;
    return {
      ...f,
      x: snappedX,
      z: snappedZ,
      vx: 0,
      vz: 0,
      speedMps: 0,
      facingRad: lockedFacing,
      isChasing,
      action: 'ready',
      actionProgress: 0,
    };
  }

  const vx = Math.sin(nextFacing) * nextSpeed;
  const vz = Math.cos(nextFacing) * nextSpeed;
  const nx = f.x + vx * dt;
  const nz = f.z + vz * dt;
  const rad = Math.hypot(nx, nz);
  const limit = BOUNDARY_RADIUS_M - 0.8;
  let clampedX = nx;
  let clampedZ = nz;
  let actualVx = vx;
  let actualVz = vz;
  let actualSpeed = nextSpeed;
  if (rad > limit) {
    clampedX = (nx / rad) * limit;
    clampedZ = (nz / rad) * limit;
    actualVx = (clampedX - f.x) / dt;
    actualVz = (clampedZ - f.z) / dt;
    actualSpeed = Math.hypot(actualVx, actualVz);
    if (actualSpeed > FIELDER_MOVE_FACING_THRESHOLD_MPS) {
      const moveDot = (Math.sin(nextFacing) * actualVx + Math.cos(nextFacing) * actualVz) / actualSpeed;
      if (moveDot < 0.6) {
        clampedX = f.x;
        clampedZ = f.z;
        actualVx = 0;
        actualVz = 0;
        actualSpeed = 0;
      }
    }
  }

  const nextStride = f.stridePhase + actualSpeed * dt * 1.45;
  const strideProgress = round2((nextStride % (Math.PI * 2)) / (Math.PI * 2));
  const movingAction = actualSpeed > FIELDER_MOVE_FACING_THRESHOLD_MPS
    ? actionWhenMoving
    : shouldMove && isChasing
      ? actionWhenMoving
      : 'ready';
  return {
    ...f,
    x: clampedX,
    z: clampedZ,
    vx: actualVx,
    vz: actualVz,
    speedMps: round2(actualSpeed),
    stridePhase: nextStride,
    facingRad: nextFacing,
    isChasing,
    action: movingAction,
    actionProgress: movingAction === 'ready' ? 0 : strideProgress,
  };
}

function stepFieldersJogBack(fielders, dt, batterX = 0) {
  const safeBatterX = Number.isFinite(Number(batterX)) ? Number(batterX) : 0;
  return fielders.map((f) => {
    const distHome = Math.hypot(f.homeX - f.x, f.homeZ - f.z);
    const desiredSpeedMps = distHome > PRE_BOWL_FIELDER_HOME_TOLERANCE_M
      ? (distHome > 14 ? clamp(distHome / 2.8, FIELDER_JOG_BACK_MPS, 7.2) : FIELDER_JOG_BACK_MPS)
      : 0;
    const updated = stepFielderLocomotion(f, {
      targetX: f.homeX,
      targetZ: f.homeZ,
      desiredSpeedMps,
      idleLookX: safeBatterX,
      idleLookZ: BAT_CONTACT_Z,
      dt,
      actionWhenMoving: 'jog',
      isChasing: false,
      arriveRadius: 0.24,
    });
    return {
      ...updated,
      celebrationStyle: null,
      huddleTarget: null,
    };
  });
}

function stepNonActiveFielder(f, lookX, lookZ, dt) {
  return stepFielderLocomotion(f, {
    targetX: f.x,
    targetZ: f.z,
    desiredSpeedMps: 0,
    idleLookX: lookX,
    idleLookZ: lookZ,
    dt,
    actionWhenMoving: 'jog',
    isChasing: false,
  });
}

function updateFieldersSplitStep(fielders, action, actionProgress, batterX = 0) {
  const safeProgress = round2(clamp(actionProgress, 0, 1));
  return fielders.map((f) => ({
    ...f,
    vx: 0,
    vz: 0,
    speedMps: 0,
    isChasing: false,
    celebrationStyle: null,
    huddleTarget: null,
    facingRad: computeFielderBatterFacingRad(f, batterX),
    action,
    actionProgress: safeProgress,
  }));
}

function updateFieldersChase(fielders, ball, dt, sprintSpeed = FIELDER_SPRINT_MPS) {
  let chaseTargetX = ball.x;
  let chaseTargetZ = ball.z;
  const maxPred = BOUNDARY_RADIUS_M - 1.2;
  if (!ball.hasBouncedInPlay && ball.y > 1.8) {
    const vy = ball.vy || 0;
    const disc = Math.max(0, vy * vy + 2 * GRAVITY_MPS2 * Math.max(0, ball.y - 1.2));
    const tFall = clamp((vy + Math.sqrt(disc)) / GRAVITY_MPS2, 0, 0.95);
    const predX = ball.x + (ball.vx || 0) * tFall * 0.65;
    const predZ = ball.z + (ball.vz || 0) * tFall * 0.65;
    const predRad = Math.hypot(predX, predZ);
    chaseTargetX = predRad > maxPred ? (predX / predRad) * maxPred : predX;
    chaseTargetZ = predRad > maxPred ? (predZ / predRad) * maxPred : predZ;
  } else if (ball.hasBouncedInPlay) {
    const ballHorizSpeed = Math.hypot(ball.vx || 0, ball.vz || 0);
    if (ballHorizSpeed > 5.0) {
      const leadT = 0.24;
      const predX = ball.x + (ball.vx || 0) * leadT;
      const predZ = ball.z + (ball.vz || 0) * leadT;
      const predRad = Math.hypot(predX, predZ);
      chaseTargetX = predRad > maxPred ? (predX / predRad) * maxPred : predX;
      chaseTargetZ = predRad > maxPred ? (predZ / predRad) * maxPred : predZ;
    }
  }

  const ranked = fielders
    .map((f, idx) => ({ idx, d: Math.hypot(f.x - chaseTargetX, f.z - chaseTargetZ) }))
    .sort((a, b) => a.d - b.d);
  const chaserSet = new Set([ranked[0].idx, ranked[1].idx]);

  const updated = fielders.map((f, idx) => {
    const holdSlipCordon = isSlipRole(f.role)
      && !ball.hasBouncedInPlay
      && (ball.vz || 0) > 1.0
      && ball.z <= f.z + 0.8;
    const isChasing = !holdSlipCordon && chaserSet.has(idx);
    return stepFielderLocomotion(f, {
      targetX: chaseTargetX,
      targetZ: chaseTargetZ,
      desiredSpeedMps: isChasing ? sprintSpeed : 0,
      idleLookX: ball.x,
      idleLookZ: ball.z,
      dt,
      actionWhenMoving: 'sprint',
      isChasing,
      arriveRadius: 0.35,
    });
  });

  return {
    fielders: updated,
    leadFielder: updated[ranked[0].idx],
  };
}

function chooseReturnStumpsTarget(x, z) {
  const distBatter = Math.hypot(x, BATTER_STUMPS_Z - z);
  const distBowler = Math.hypot(x, BOWLER_STUMPS_Z - z);
  return {
    x: 0,
    y: 1.05,
    z: distBatter <= distBowler ? BATTER_STUMPS_Z : BOWLER_STUMPS_Z,
  };
}

function startGroundPickup(cur, nextBall, nextFielders, activeFielder, shotCtx, elapsed, hawkEyeShot) {
  const isBowlerPickup = activeFielder.id === 'bowler';
  const dist = Math.round(nextBall.shotDistanceM);
  const runs = dist < 13 ? 0 : dist < 29 ? 1 : dist < 48 ? 2 : 3;
  const throwTo = isBowlerPickup
    ? { x: 0, y: 1.05, z: BATTER_STUMPS_Z }
    : chooseReturnStumpsTarget(nextBall.x, nextBall.z);
  const dx = nextBall.x - activeFielder.x;
  const dz = nextBall.z - activeFielder.z;
  const gap = Math.hypot(dx, dz);
  const approachFacing = gap > 0.01 ? Math.atan2(dx, dz) : (activeFielder.facingRad || 0);

  const updatedFielders = nextFielders.map((f) => {
    if (isBowlerPickup || f.id !== activeFielder.id) {
      return {
        ...f,
        isChasing: false,
      };
    }
    const curSpeed = Math.hypot(f.vx || 0, f.vz || 0);
    const keepSpeed = Math.min(curSpeed, 2.2);
    const facing = curSpeed > FIELDER_MOVE_FACING_THRESHOLD_MPS ? f.facingRad : approachFacing;
    return {
      ...f,
      vx: Math.sin(facing) * keepSpeed,
      vz: Math.cos(facing) * keepSpeed,
      speedMps: round2(keepSpeed),
      isChasing: true,
      facingRad: facing,
      action: 'pickup',
      actionProgress: 0,
    };
  });

  const isDiveStop = Boolean(activeFielder.isDiveStop);
  const diveDir = activeFielder.diveDir || 0;
  const updatedBowler = isBowlerPickup && cur.bowler
    ? {
      ...cur.bowler,
      vx: 0,
      vz: 0,
      speed: 0,
      speedMps: 0,
      facingRad: round3(approachFacing),
      motionPhase: isDiveStop ? 'field_dive_stop' : 'field_pickup',
      fieldingAction: isDiveStop ? 'dive_stop' : 'pickup',
      fieldingProgress: 0,
      diveDir,
      hasBall: false,
      ballHeight: round2(Math.max(BALL_RADIUS_M, nextBall.y || BALL_RADIUS_M)),
    }
    : cur.bowler;

  return {
    ...cur,
    ballInPlayElapsedSec: elapsed,
    bowler: updatedBowler,
    ball: { ...nextBall, y: BALL_RADIUS_M, vx: 0, vy: 0, vz: 0 },
    fielders: updatedFielders,
    hawkEyeShot,
    fielding: {
      phase: 'pickup',
      activeFielderId: activeFielder.id,
      isDiveStop,
      diveDir,
      phaseElapsedSec: 0,
      interceptPos: { x: round2(nextBall.x), z: round2(nextBall.z) },
      throwFrom: null,
      throwTo,
      throwDurationSec: THROW_FLIGHT_DURATION_SEC,
      throwProgress: 0,
    },
    pendingFieldingOutcome: {
      ...shotCtx,
      distanceM: dist,
      runs,
      isWicket: false,
      fielderId: activeFielder.id,
      fielderRole: activeFielder.role,
      fieldedByBowler: isBowlerPickup,
    },
  };
}

function stepFieldingLifecycle(cur, dt, events) {
  const fielding = cur.fielding;
  const elapsed = cur.ballInPlayElapsedSec + dt;
  const prevPhaseElapsed = fielding.phaseElapsedSec;
  const nextPhaseElapsed = prevPhaseElapsed + dt;
  const isBowlerActive = fielding.activeFielderId === 'bowler';
  const activeFielder = isBowlerActive
    ? {
      id: 'bowler',
      role: 'Bowler',
      x: Number(cur.bowler?.x) || 0.34,
      z: Number(cur.bowler?.z) || -6.0,
      facingRad: Number(cur.bowler?.facingRad) || 0,
    }
    : (cur.fielders.find((f) => f.id === fielding.activeFielderId) || cur.fielders[0]);

  if (fielding.phase === 'catching') {
    const totalCatchSec = CATCHING_DURATION_SEC + CATCH_CELEBRATE_DURATION_SEC;
    const isKeeperCatch = fielding.activeFielderId === 'keeper';
    const isBowlerCatch = isBowlerActive;
    const nextReplaySample = (cur.replaySampleTimerSec || 0) + dt;
    const nextBowler = isBowlerCatch
      ? cur.bowler
      : stepBowlerFollowthrough(cur.bowler, dt, { batterX: Number(cur.bat?.creaseOffsetX) || 0 });
    const shouldSampleReplay = Boolean(cur.wicketReplay)
      && cur.wicketReplay.stage === 'live_celebration'
      && nextReplaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC;
    const appendedFrames = shouldSampleReplay
      ? appendWicketReplayFrame(cur.wicketReplay.frames, cur, getReplaySimTime(cur) + dt, 'catching')
      : null;
    const appendedMeta = appendedFrames ? computeReplayFramesMeta(appendedFrames) : null;
    const updatedWicketReplay = appendedFrames
      ? {
        ...cur.wicketReplay,
        frames: appendedFrames,
        durationSec: appendedMeta.durationSec,
        impactFrameIndex: appendedMeta.impactFrameIndex,
        impactNormalizedProgress: appendedMeta.impactNormalizedProgress,
      }
      : cur.wicketReplay;
    const updatedWicketSequence = updatedWicketReplay
      ? buildWicketSequenceFromReplay(updatedWicketReplay)
      : cur.wicketSequence;
    const updatedReplayTimer = shouldSampleReplay ? 0 : nextReplaySample;
    const catchLed = evaluateBroadcastLedState({
      event: 'out',
      elapsedSec: nextPhaseElapsed,
      durationSec: totalCatchSec,
      verdictLabel: 'OUT',
      subLabel: isBowlerCatch
        ? 'CAUGHT AND BOWLED'
        : isKeeperCatch
          ? 'CAUGHT BEHIND'
          : 'CAUGHT OUT',
      mode: 'perimeter_only',
    });
    if (nextPhaseElapsed < CATCHING_DURATION_SEC) {
      const p = clamp(nextPhaseElapsed / CATCHING_DURATION_SEC, 0, 1);
      const isDive = Boolean(fielding.isDivingCatch);
      if (isBowlerCatch) {
        const bwFacing = Number(cur.bowler?.facingRad) || 0;
        const ballX = round2((Number(cur.bowler?.x) || 0) + Math.sin(bwFacing) * (isDive ? 0.52 : 0.28));
        const ballZ = round2((Number(cur.bowler?.z) || -6) + Math.cos(bwFacing) * (isDive ? 0.52 : 0.28));
        const ballY = isDive ? round2(0.75 - 0.34 * p) : round2(1.38 - 0.22 * p);
        const catchBowler = {
          ...cur.bowler,
          vx: 0,
          vz: 0,
          speed: 0,
          speedMps: 0,
          motionPhase: 'c_and_b',
          fieldingAction: 'c_and_b',
          fieldingProgress: round2(p),
          hasBall: true,
          ballHeight: ballY,
        };
        const fielders = cur.fielders.map((f) => stepNonActiveFielder(f, ballX, ballZ, dt));
        return {
          state: {
            ...cur,
            ballInPlayElapsedSec: elapsed,
            bowler: catchBowler,
            broadcastLed: catchLed,
            wicketReplay: updatedWicketReplay,
            wicketSequence: updatedWicketSequence,
            replaySampleTimerSec: updatedReplayTimer,
            ball: { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 },
            keeper: stepKeeperInPlay(cur.keeper, cur.ball, fielding, dt),
            fielders,
            fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
          },
          events,
        };
      }
      if (isKeeperCatch) {
        const ballX = round2(cur.keeper.x);
        const ballZ = round2(cur.keeper.z - 0.35);
        const ballY = isDive ? round2(0.72 - 0.32 * p) : round2(1.18 - 0.16 * p);
        const catchKeeper = {
          ...cur.keeper,
          gloveY: ballY,
          actionProgress: round2(p),
        };
        const fielders = cur.fielders.map((f) => stepNonActiveFielder(f, ballX, ballZ, dt));
        return {
          state: {
            ...cur,
            ballInPlayElapsedSec: elapsed,
            bowler: nextBowler,
            broadcastLed: catchLed,
            wicketReplay: updatedWicketReplay,
            wicketSequence: updatedWicketSequence,
            replaySampleTimerSec: updatedReplayTimer,
            ball: { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 },
            keeper: catchKeeper,
            fielders,
            fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
          },
          events,
        };
      }
      const ballX = activeFielder.x + Math.sin(activeFielder.facingRad) * (isDive ? 0.52 : 0.22);
      const ballZ = activeFielder.z + Math.cos(activeFielder.facingRad) * (isDive ? 0.52 : 0.22);
      const ballY = isDive ? round2(0.75 - 0.42 * p) : round2(1.6 - 0.28 * p);
      const fielders = cur.fielders.map((f) => (
        f.id === activeFielder.id
          ? {
            ...f,
            vx: 0,
            vz: 0,
            speedMps: 0,
            isChasing: false,
            action: isDive ? 'dive_catch' : 'catch',
            actionProgress: round2(p),
          }
          : stepNonActiveFielder(f, ballX, ballZ, dt)
      ));
      return {
        state: {
          ...cur,
          ballInPlayElapsedSec: elapsed,
          bowler: nextBowler,
          broadcastLed: catchLed,
          wicketReplay: updatedWicketReplay,
          wicketSequence: updatedWicketSequence,
          replaySampleTimerSec: updatedReplayTimer,
          ball: { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 },
          keeper: stepKeeperInPlay(cur.keeper, cur.ball, fielding, dt),
          fielders,
          fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
        },
        events,
      };
    }

    if (nextPhaseElapsed < totalCatchSec) {
      const celebP = clamp((nextPhaseElapsed - CATCHING_DURATION_SEC) / CATCH_CELEBRATE_DURATION_SEC, 0, 1);
      if (isBowlerCatch) {
        const celebBowler = cur.bowler?.celebrationActive
          ? stepBowlerFollowthrough(cur.bowler, dt)
          : startBowlerCelebrationRun(
            { ...cur.bowler, hasBall: true },
            cur.bowlerCelebration || cur.pendingFieldingOutcome?.bowlerCelebration || 'roar',
            { handedness: cur.activeBatterHandedness || 'RHB' }
          );
        const ballX = round2(celebBowler.x);
        const ballZ = round2(celebBowler.z);
        const ballY = round2(1.48 + Math.sin(celebP * Math.PI) * 0.52);
        return {
          state: {
            ...cur,
            ballInPlayElapsedSec: elapsed,
            bowler: { ...celebBowler, hasBall: true },
            broadcastLed: catchLed,
            wicketReplay: updatedWicketReplay,
            wicketSequence: updatedWicketSequence,
            replaySampleTimerSec: updatedReplayTimer,
            ball: { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 },
            keeper: stepKeeperInPlay(cur.keeper, cur.ball, fielding, dt),
            fielders: cur.fielders.map((f) => stepNonActiveFielder(f, ballX, ballZ, dt)),
            fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
          },
          events,
        };
      }
      if (isKeeperCatch) {
        const ballX = round2(cur.keeper.x);
        const ballZ = round2(cur.keeper.z - 0.25);
        const ballY = round2(1.42 + Math.sin(celebP * Math.PI) * 0.48);
        const appealKeeper = {
          ...cur.keeper,
          gloveY: ballY,
          action: 'appeal',
          actionProgress: round2(celebP),
          facingRad: Math.PI,
        };
        return {
          state: {
            ...cur,
            ballInPlayElapsedSec: elapsed,
            bowler: nextBowler,
            broadcastLed: catchLed,
            wicketReplay: updatedWicketReplay,
            wicketSequence: updatedWicketSequence,
            replaySampleTimerSec: updatedReplayTimer,
            ball: { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 },
            keeper: appealKeeper,
            fielders: cur.fielders,
            fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
          },
          events,
        };
      }
      const ballX = activeFielder.x + Math.sin(activeFielder.facingRad) * 0.2;
      const ballZ = activeFielder.z + Math.cos(activeFielder.facingRad) * 0.2;
      const ballY = round2(1.42 + Math.sin(celebP * Math.PI) * 0.42);
      const fielders = cur.fielders.map((f) => (
        f.id === activeFielder.id
          ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'celebrate', actionProgress: round2(celebP) }
          : f
      ));
      return {
        state: {
          ...cur,
          ballInPlayElapsedSec: elapsed,
          bowler: nextBowler,
          broadcastLed: catchLed,
          wicketReplay: updatedWicketReplay,
          wicketSequence: updatedWicketSequence,
          replaySampleTimerSec: updatedReplayTimer,
          ball: { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 },
          keeper: stepKeeperInPlay(cur.keeper, cur.ball, fielding, dt),
          fielders,
          fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
        },
        events,
      };
    }

    const fielders = isKeeperCatch || isBowlerCatch
      ? cur.fielders
      : cur.fielders.map((f) => (
        f.id === activeFielder.id
          ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'celebrate', actionProgress: 1 }
          : f
      ));
    const finishedBowler = isBowlerCatch && !cur.bowler?.celebrationActive
      ? startBowlerCelebrationRun(
        cur.bowler,
        cur.bowlerCelebration || cur.pendingFieldingOutcome?.bowlerCelebration || 'roar',
        { handedness: cur.activeBatterHandedness || 'RHB' }
      )
      : nextBowler;
    const finished = finalizeBallOutcome(
      {
        ...cur,
        ballInPlayElapsedSec: elapsed,
        bowler: finishedBowler,
        wicketReplay: updatedWicketReplay,
        wicketSequence: updatedWicketSequence,
        replaySampleTimerSec: updatedReplayTimer,
        keeper: isKeeperCatch
          ? { ...cur.keeper, action: 'appeal', actionProgress: 1, facingRad: Math.PI }
          : stepKeeperInPlay(cur.keeper, cur.ball, fielding, dt),
        fielders,
        fielding: { ...fielding, phase: 'returned', phaseElapsedSec: 0 },
      },
      cur.pendingFieldingOutcome,
      events
    );
    return { state: finished, events };
  }

  if (fielding.phase === 'pickup') {
    const prevP = clamp(prevPhaseElapsed / PICKUP_DURATION_SEC, 0, 1);
    const p = clamp(nextPhaseElapsed / PICKUP_DURATION_SEC, 0, 1);
    const targetPos = fielding.interceptPos || { x: cur.ball.x, z: cur.ball.z };
    const dx = targetPos.x - activeFielder.x;
    const dz = targetPos.z - activeFielder.z;
    const dist = Math.hypot(dx, dz);
    const targetFacing = dist > 0.05 ? Math.atan2(dx, dz) : activeFielder.facingRad;
    const facingRad = rotateAngleToward(activeFielder.facingRad, targetFacing, FIELDER_MAX_TURN_RATE_RAD_S * dt);
    const decelSpeed = p < 0.55 ? Math.max(0, (1 - p / 0.55) * 2.2) : 0;
    const stepDist = p < 0.55 && dist > 0.28 ? Math.min(dist - 0.28, decelSpeed * dt) : 0;
    const actualSpeed = stepDist / dt;
    const moveVx = stepDist > 0 ? Math.sin(facingRad) * actualSpeed : 0;
    const moveVz = stepDist > 0 ? Math.cos(facingRad) * actualSpeed : 0;
    const nextFx = activeFielder.x + moveVx * dt;
    const nextFz = activeFielder.z + moveVz * dt;

    if (prevP < 0.55 && p >= 0.55) {
      events.push({
        type: 'fielder_pickup',
        fielderId: activeFielder.id,
        fielderRole: activeFielder.role,
        x: round2(nextFx),
        z: round2(nextFz),
      });
    }

    const snappedBall = p >= 0.55
      ? {
        ...cur.ball,
        x: nextFx + Math.sin(facingRad) * 0.32,
        y: round2(0.14 + ((p - 0.55) / 0.45) * 0.72),
        z: nextFz + Math.cos(facingRad) * 0.32,
        vx: 0,
        vy: 0,
        vz: 0,
      }
      : cur.ball;

    if (nextPhaseElapsed >= PICKUP_DURATION_SEC) {
      const throwTo = fielding.throwTo || (isBowlerActive ? { x: 0, y: 1.05, z: BATTER_STUMPS_Z } : chooseReturnStumpsTarget(nextFx, nextFz));
      const throwFacing = Math.atan2(throwTo.x - nextFx, throwTo.z - nextFz);
      const throwFrom = {
        x: round2(nextFx + Math.sin(throwFacing) * 0.28 + Math.cos(throwFacing) * 0.22),
        y: 1.88,
        z: round2(nextFz + Math.cos(throwFacing) * 0.28 - Math.sin(throwFacing) * 0.22),
      };
      const fielders = isBowlerActive
        ? cur.fielders.map((f) => stepNonActiveFielder(f, nextFx, nextFz, dt))
        : cur.fielders.map((f) => (
          f.id === activeFielder.id
            ? {
              ...f,
              x: nextFx,
              z: nextFz,
              vx: 0,
              vz: 0,
              speedMps: 0,
              facingRad: throwFacing,
              isChasing: false,
              action: 'throw',
              actionProgress: 0,
            }
            : f
        ));
      const nextBowler = isBowlerActive
        ? {
          ...cur.bowler,
          x: round3(nextFx),
          z: round3(nextFz),
          vx: 0,
          vz: 0,
          speed: 0,
          speedMps: 0,
          facingRad: round3(throwFacing),
          motionPhase: 'field_throw',
          fieldingAction: 'throw_return',
          fieldingProgress: 0,
          diveDir: 0,
          hasBall: true,
        }
        : stepBowlerBackupStumps(cur.bowler, nextFx, nextFz, dt);
      return {
        state: {
          ...cur,
          ballInPlayElapsedSec: elapsed,
          bowler: nextBowler,
          ball: snappedBall,
          keeper: stepKeeperInPlay(cur.keeper, snappedBall, fielding, dt),
          fielders,
          fielding: {
            ...fielding,
            phase: 'throw_windup',
            phaseElapsedSec: 0,
            throwFrom,
            throwTo,
            throwDurationSec: THROW_FLIGHT_DURATION_SEC,
            throwProgress: 0,
          },
        },
        events,
      };
    }

    const fielders = isBowlerActive
      ? cur.fielders.map((f) => stepNonActiveFielder(f, targetPos.x, targetPos.z, dt))
      : cur.fielders.map((f) => (
        f.id === activeFielder.id
          ? {
            ...f,
            x: nextFx,
            z: nextFz,
            vx: moveVx,
            vz: moveVz,
            speedMps: round2(actualSpeed),
            facingRad,
            isChasing: true,
            action: 'pickup',
            actionProgress: round2(p),
          }
          : stepNonActiveFielder(f, targetPos.x, targetPos.z, dt)
      ));
    const isDiveStop = Boolean(fielding.isDiveStop);
    const nextBowler = isBowlerActive
      ? {
        ...cur.bowler,
        x: round3(nextFx),
        z: round3(nextFz),
        vx: round3(moveVx),
        vz: round3(moveVz),
        speed: round2(actualSpeed),
        speedMps: round2(actualSpeed),
        facingRad: round3(facingRad),
        motionPhase: isDiveStop ? 'field_dive_stop' : 'field_pickup',
        fieldingAction: isDiveStop ? 'dive_stop' : 'pickup',
        fieldingProgress: round2(p),
        diveDir: fielding.diveDir || 0,
        hasBall: p >= 0.55,
      }
      : stepBowlerBackupStumps(cur.bowler, targetPos.x, targetPos.z, dt);
    return {
      state: {
        ...cur,
        ballInPlayElapsedSec: elapsed,
        bowler: nextBowler,
        ball: snappedBall,
        keeper: stepKeeperInPlay(cur.keeper, snappedBall, fielding, dt),
        fielders,
        fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
      },
      events,
    };
  }

  if (fielding.phase === 'throw_windup') {
    const w = clamp(nextPhaseElapsed / THROW_WINDUP_DURATION_SEC, 0, 1);
    const throwFrom = fielding.throwFrom;
    const throwTo = fielding.throwTo;
    const ballX = activeFielder.x + (throwFrom.x - activeFielder.x) * w;
    const ballZ = activeFielder.z + (throwFrom.z - activeFielder.z) * w;
    const ballY = round2(0.86 + w * (throwFrom.y - 0.86));

    if (nextPhaseElapsed >= THROW_WINDUP_DURATION_SEC) {
      events.push({
        type: 'fielder_throw',
        fielderId: activeFielder.id,
        fielderRole: activeFielder.role,
        from: throwFrom,
        to: throwTo,
      });
      const fielders = isBowlerActive
        ? cur.fielders
        : cur.fielders.map((f) => (
          f.id === activeFielder.id
            ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'throw', actionProgress: 0.45 }
            : f
        ));
      const nextBowler = isBowlerActive
        ? {
          ...cur.bowler,
          vx: 0,
          vz: 0,
          speed: 0,
          speedMps: 0,
          motionPhase: 'field_throw',
          fieldingAction: 'throw_return',
          fieldingProgress: 0.45,
          hasBall: false,
        }
        : stepBowlerBackupStumps(cur.bowler, throwFrom.x, throwFrom.z, dt);
      const releaseBall = {
        ...cur.ball,
        x: throwFrom.x,
        y: throwFrom.y,
        z: throwFrom.z,
        vx: 0,
        vy: 0,
        vz: 0,
      };
      const nextFielding = {
        ...fielding,
        phase: 'throw_flight',
        phaseElapsedSec: 0,
        throwProgress: 0,
      };
      return {
        state: {
          ...cur,
          ballInPlayElapsedSec: elapsed,
          bowler: nextBowler,
          ball: releaseBall,
          keeper: stepKeeperInPlay(cur.keeper, releaseBall, nextFielding, dt),
          fielders,
          fielding: nextFielding,
        },
        events,
      };
    }

    const fielders = isBowlerActive
      ? cur.fielders.map((f) => stepNonActiveFielder(f, ballX, ballZ, dt))
      : cur.fielders.map((f) => (
        f.id === activeFielder.id
          ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'throw', actionProgress: round2(w * 0.45) }
          : stepNonActiveFielder(f, ballX, ballZ, dt)
      ));
    const nextBowler = isBowlerActive
      ? {
        ...cur.bowler,
        vx: 0,
        vz: 0,
        speed: 0,
        speedMps: 0,
        motionPhase: 'field_throw',
        fieldingAction: 'throw_return',
        fieldingProgress: round2(w * 0.45),
        hasBall: true,
      }
      : stepBowlerBackupStumps(cur.bowler, ballX, ballZ, dt);
    const windupBall = { ...cur.ball, x: ballX, y: ballY, z: ballZ, vx: 0, vy: 0, vz: 0 };
    return {
      state: {
        ...cur,
        ballInPlayElapsedSec: elapsed,
        bowler: nextBowler,
        ball: windupBall,
        keeper: stepKeeperInPlay(cur.keeper, windupBall, fielding, dt),
        fielders,
        fielding: { ...fielding, phaseElapsedSec: nextPhaseElapsed },
      },
      events,
    };
  }

  // throw_flight: smooth flat parabolic return arc back to stumps/keeper
  const duration = fielding.throwDurationSec || THROW_FLIGHT_DURATION_SEC;
  const t = clamp(nextPhaseElapsed / duration, 0, 1);
  const throwFrom = fielding.throwFrom;
  const throwTo = fielding.throwTo;
  const throwDist = Math.hypot(throwTo.x - throwFrom.x, throwTo.z - throwFrom.z);
  const peakY = clamp(2.4 + throwDist * 0.032, 2.6, 4.2);
  const midY = 0.5 * (throwFrom.y + throwTo.y);

  const bx = throwFrom.x + (throwTo.x - throwFrom.x) * t;
  const bz = throwFrom.z + (throwTo.z - throwFrom.z) * t;
  const by = (1 - t) * throwFrom.y + t * throwTo.y + 4 * t * (1 - t) * (peakY - midY);
  const bvx = (throwTo.x - throwFrom.x) / duration;
  const bvz = (throwTo.z - throwFrom.z) / duration;
  const bvy = (throwTo.y - throwFrom.y + 4 * (1 - 2 * t) * (peakY - midY)) / duration;

  if (nextPhaseElapsed >= duration) {
    events.push({
      type: 'throw_caught',
      fielderId: activeFielder.id,
      fielderRole: activeFielder.role,
      targetEnd: throwTo.z > 0 ? 'batter' : 'bowler',
      x: throwTo.x,
      y: throwTo.y,
      z: throwTo.z,
    });
    const fielders = isBowlerActive
      ? cur.fielders
      : cur.fielders.map((f) => (
        f.id === activeFielder.id
          ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'ready', actionProgress: 0 }
          : f
      ));
    const nextBowler = isBowlerActive
      ? {
        ...cur.bowler,
        vx: 0,
        vz: 0,
        speed: 0,
        speedMps: 0,
        motionPhase: 'field_ready',
        fieldingAction: 'ready_field',
        fieldingProgress: 1,
        hasBall: false,
      }
      : stepBowlerBackupStumps(cur.bowler, throwTo.x, throwTo.z, dt);
    const caughtKeeper = throwTo.z > 0
      ? {
        ...cur.keeper,
        x: throwTo.x,
        y: 0,
        z: round2(throwTo.z + 0.45),
        gloveY: throwTo.y,
        action: 'gather',
        actionProgress: 1,
        facingRad: Math.PI,
      }
      : stepKeeperInPlay(cur.keeper, cur.ball, fielding, dt);
    const finished = finalizeBallOutcome(
      {
        ...cur,
        ballInPlayElapsedSec: elapsed,
        bowler: nextBowler,
        ball: {
          ...cur.ball,
          x: throwTo.x,
          y: throwTo.y,
          z: throwTo.z,
          vx: 0,
          vy: 0,
          vz: 0,
          radialDistM: Math.hypot(throwTo.x, throwTo.z),
        },
        keeper: caughtKeeper,
        fielders,
        fielding: {
          ...fielding,
          phase: 'returned',
          phaseElapsedSec: 0,
          throwProgress: 1,
        },
      },
      cur.pendingFieldingOutcome,
      events
    );
    return { state: finished, events };
  }

  const fielders = isBowlerActive
    ? cur.fielders.map((f) => stepNonActiveFielder(f, bx, bz, dt))
    : cur.fielders.map((f) => (
      f.id === activeFielder.id
        ? { ...f, vx: 0, vz: 0, speedMps: 0, isChasing: false, action: 'throw', actionProgress: round2(0.45 + t * 0.55) }
        : stepNonActiveFielder(f, bx, bz, dt)
    ));
  const nextBowler = isBowlerActive
    ? {
      ...cur.bowler,
      vx: 0,
      vz: 0,
      speed: 0,
      speedMps: 0,
      motionPhase: 'field_throw',
      fieldingAction: 'throw_return',
      fieldingProgress: round2(0.45 + t * 0.55),
      hasBall: false,
    }
    : stepBowlerBackupStumps(cur.bowler, bx, bz, dt);
  const flightBall = {
    ...cur.ball,
    x: bx,
    y: by,
    z: bz,
    vx: bvx,
    vy: bvy,
    vz: bvz,
    radialDistM: Math.hypot(bx, bz),
    rotation: {
      x: cur.ball.rotation.x + 22 * dt,
      y: cur.ball.rotation.y,
      z: cur.ball.rotation.z,
    },
  };
  const nextFielding = {
    ...fielding,
    phaseElapsedSec: nextPhaseElapsed,
    throwProgress: round2(t),
  };
  return {
    state: {
      ...cur,
      ballInPlayElapsedSec: elapsed,
      bowler: nextBowler,
      ball: flightBall,
      keeper: stepKeeperInPlay(cur.keeper, flightBall, nextFielding, dt),
      fielders,
      fielding: nextFielding,
    },
    events,
  };
}

function decayDramaExcitement(drama, dt, phase) {
  if (!drama) return drama;
  const ambient = round2(0.22 + (drama.tensionLevel || 0) * 0.24);
  const rate = phase === 'ball_result' ? 0.14 : 0.45;
  const nextExcitement = round2(clamp(stepToward(drama.crowdExcitement ?? 0.25, ambient, rate, dt), 0.2, 1));
  if (nextExcitement === drama.crowdExcitement) return drama;
  return { ...drama, crowdExcitement: nextExcitement };
}

export function stepCricketSimulation(state, dtSeconds, rng) {
  if (
    !state
    || state.phase === 'innings_over'
    || state.phase === 'stage_won'
    || state.phase === 'victory'
    || state.phase === 'super_over_ready'
    || state.status === 'super_over_ready'
    || state.guidedPractice?.completed
  ) {
    return { state, events: [] };
  }

  const rawDt = clamp(Number(dtSeconds) || 0, 0, 0.05);
  if (rawDt <= 0) {
    return { state, events: [] };
  }

  const events = [];
  const rngCtx = { seed: state.rngState >>> 0 };
  const prevBat = state.bat;
  const timingScale = getEffectiveTimingScale(state);

  // Guided practice slow-mo cue window during flight when approaching sweet spot
  const guidedPractice = state.guidedPractice || null;
  const preRawProgress = guidedPractice?.active && state.phase === 'flight' && !state.bat.hasSwungThisBall && state.delivery
    ? (state.delivery.flightElapsedSec || 0) / Math.max(0.05, state.delivery.optimalContactTimeSec || 1)
    : -1;
  const inPrePracticeCue = preRawProgress >= GUIDED_PRACTICE_CUE_START
    && preRawProgress <= GUIDED_PRACTICE_CUE_END;
  const focusSlowMoFactor = state.phase === 'flight' && (state.mechanics?.surviveBallsLeft || 0) > 0 && !state.bat.hasSwungThisBall
    ? 0.78
    : 1;
  const dt = (inPrePracticeCue ? rawDt * GUIDED_PRACTICE_SLOW_MO_FACTOR : rawDt) * focusSlowMoFactor;

  const prevMech = state.mechanics || null;
  let steppedMechanics = prevMech;
  if (prevMech) {
    const nextElapsedSec = round3((prevMech.matchElapsedSec || 0) + rawDt);
    const hasMetronome = Array.isArray(prevMech.ownedPerks) && prevMech.ownedPerks.some((p) => p.id === 'sweet-spot-metronome');
    const comboDt = state.phase === 'flight' || state.phase === 'runup' || state.phase === 'ready'
      ? rawDt * (hasMetronome ? 0.72 : 1)
      : 0;
    const nextCombo = tickComboMeter(prevMech.combo, comboDt);
    const nextPowerSpike = prevMech.powerSpike?.active
      ? {
        ...prevMech.powerSpike,
        ...tickPowerSpike(prevMech.powerSpike, rawDt),
      }
      : prevMech.powerSpike;
    const basePacing = evaluateSessionPacing(nextElapsedSec, { peakSec: 24, restSec: 8, climaxWave: 3 });
    const nextPacing = state.overBreak?.active || state.batterWalkIn?.active
      ? { ...basePacing, phase: 'breathe', intensity: 0.2, isClimax: false }
      : (state.drama?.closeChase || (state.ballsRemaining !== null && state.ballsRemaining <= 6))
        ? { ...basePacing, phase: 'climax', intensity: Math.max(0.88, basePacing.intensity), isClimax: true }
        : basePacing;
    const nextTelegraph = (state.phase === 'runup' || state.phase === 'flight') && prevMech.telegraph
      ? {
        ...prevMech.telegraph,
        ...stepTelegraphedThreat(prevMech.telegraph, dt),
      }
      : prevMech.telegraph;
    steppedMechanics = {
      ...prevMech,
      matchElapsedSec: nextElapsedSec,
      combo: nextCombo,
      powerSpike: nextPowerSpike,
      pacing: nextPacing,
      telegraph: nextTelegraph,
    };
  }

  const debrisDt = state.phase === 'bowled'
    ? dt * computeGlorySlowMoFactor(state.phaseTimerSec, 0.55, 0.24, 0.65)
    : dt;
  const withReflex = (nextState) => {
    const synced = syncBatReflexTelemetry(nextState, dt, prevBat);
    return {
      state: synced,
      events: enrichEvents(events, synced),
    };
  };
  let cur = {
    ...state,
    guidedPractice,
    mechanics: steppedMechanics,
    drama: decayDramaExcitement(state.drama, rawDt, state.phase),
    bat: stepBatAnimation(
      state.bat,
      dt,
      state.phase,
      state.bowler?.runupProgress || 0,
      state.delivery?.flightProgress || 0
    ),
    stumpDebris: stepStumpDebris(state.stumpDebris, debrisDt),
  };

  if (cur.bat.missEventPending) {
    events.push({
      type: 'bat_miss',
      timingGrade: 'miss',
      timingDeltaMs: cur.bat.timingDeltaMs,
      missReason: cur.bat.missReason || 'timing_miss',
    });
    cur = {
      ...cur,
      bat: { ...cur.bat, missEventPending: false, reflexPose: 'beaten_flinch' },
    };
  }

  // 1. READY BEAT (WITH BETWEEN-OVERS GAP, NEW-BATSMAN WALK-IN PAUSE & PRE-BOWL FIELD READINESS GATE)
  if (cur.phase === 'ready') {
    const timer = cur.phaseTimerSec + dt;
    const batterX = Number(cur.bat?.creaseOffsetX) || 0;
    const overBreakDur = cur.overBreak?.active
      ? (Number(cur.overBreak.durationSec) || OVER_BREAK_DURATION_SEC)
      : 0;
    const walkInDur = cur.batterWalkIn?.active
      ? (Number(cur.batterWalkIn.durationSec) || BATTER_WALK_IN_DURATION_SEC)
      : 0;
    const readyHoldSec = Math.max(READY_BEAT_SEC, overBreakDur, walkInDur);
    const crouchP = round2(clamp(timer / readyHoldSec, 0, 1) * 0.35);
    const keeper = stepKeeperReturnHome(cur.keeper, cur.delivery, dt, crouchP);
    let nextBowler = stepBowlerJogToMark(cur.bowler, dt, batterX, cur.delivery?.bowlerX ?? cur.bowler?.homeMarkX ?? 0.34);
    let nextFielders = stepFieldersJogBack(cur.fielders, dt, batterX);
    let fieldReadiness = evaluateFieldReadiness(nextFielders, batterX, nextBowler);
    const safetyCapSec = Math.max(readyHoldSec, PRE_BOWL_FIELD_READY_MAX_WAIT_SEC);
    if (!fieldReadiness.ready && timer >= safetyCapSec) {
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
        facingRad: computeFielderBatterFacingRad({ x: f.homeX, z: f.homeZ }, batterX),
        action: 'ready',
        actionProgress: 0,
      }));
      nextBowler = {
        ...nextBowler,
        x: round3(cur.delivery?.bowlerX ?? nextBowler.homeMarkX ?? 0.34),
        y: 0,
        z: BOWLER_RUNUP_START_Z,
        vx: 0,
        vz: 0,
        speed: 0,
        speedMps: 0,
        facingRad: 0,
        motionPhase: 'ready',
        fieldingAction: null,
        fieldingProgress: 0,
        diveDir: 0,
        hasBall: false,
      };
      fieldReadiness = evaluateFieldReadiness(nextFielders, batterX, nextBowler);
    }

    const nextOverBreak = cur.overBreak?.active ? stepOverBreakState(cur.overBreak, timer) : null;
    const nextBatterWalkIn = cur.batterWalkIn?.active ? stepBatterWalkInState(cur.batterWalkIn, timer, dt) : null;
    const nextWicketSequence = nextBatterWalkIn
      ? {
        ...(cur.wicketSequence || {}),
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

    if (timer >= readyHoldSec && fieldReadiness.ready) {
      if (!cur.guidedPractice?.active) {
        if (cur.drama?.hatTrickBall) {
          events.push({
            type: 'hat_trick_tension',
            wicketStreak: cur.drama.wicketStreak,
            ballsBowled: cur.ballsBowled,
          });
        }
        if (cur.drama?.closeChase) {
          events.push({
            type: 'close_chase_tension',
            runsNeeded: cur.drama.runsNeeded,
            ballsRemaining: cur.drama.ballsRemaining,
          });
        }
      }
      const handTarget = getBowlerHandTarget(nextBowler, cur.delivery);
      const runupStartBall = cur.ball
        ? { ...cur.ball, x: handTarget.x, y: handTarget.y, z: handTarget.z, visible: false }
        : cur.ball;
      const runupOpeningState = {
        ...cur,
        phase: 'runup',
        phaseTimerSec: 0,
        bowler: nextBowler,
        ball: runupStartBall,
        keeper,
      };
      const openingReplayBuffer = appendWicketReplayFrame([], runupOpeningState, 0, 'runup');
      if (cur.mechanics?.telegraph && !cur.guidedPractice?.active) {
        events.push({
          type: 'telegraph_warning',
          cue: cur.mechanics.telegraph.cue,
          label: cur.mechanics.telegraph.label,
          windupSec: cur.mechanics.telegraph.windupSec,
        });
      }
      const runupMechanics = cur.mechanics
        ? {
          ...cur.mechanics,
          tacticalDraft: {
            ...(cur.mechanics.tacticalDraft || {}),
            open: false,
            options: [],
          },
        }
        : cur.mechanics;
      cur = {
        ...runupOpeningState,
        overBreak: null,
        batterWalkIn: null,
        wicketSequence: null,
        dismissedBatterWalkOff: null,
        teamCelebration: null,
        broadcastLed: createInactiveBroadcastLed(),
        mechanics: runupMechanics,
        replayBuffer: openingReplayBuffer,
        replaySampleTimerSec: 0,
        fielders: nextFielders,
        fieldReadiness,
      };
    } else {
      cur = {
        ...cur,
        phaseTimerSec: timer,
        overBreak: nextOverBreak,
        batterWalkIn: nextBatterWalkIn,
        wicketSequence: nextWicketSequence,
        bowler: nextBowler,
        keeper,
        fielders: nextFielders,
        fieldReadiness,
      };
    }
    return withReflex(cur);
  }

  // 2. BOWLER RUNUP
  if (cur.phase === 'runup') {
    const timer = cur.phaseTimerSec + dt;
    const progress = clamp(timer / RUNUP_DURATION_SEC, 0, 1);
    const bowlerZ = BOWLER_RUNUP_START_Z + (BOWLER_RELEASE_Z - BOWLER_RUNUP_START_Z) * progress;
    const armAngleRad = progress > 0.7 ? ((progress - 0.7) / 0.3) * Math.PI * 1.4 : progress * 0.45;
    const bowlerKinematics = computeBowlerRunupKinematics(progress);
    const bowler = {
      ...cur.bowler,
      y: bowlerKinematics.y,
      z: bowlerZ,
      vx: 0,
      vz: bowlerKinematics.speedMps,
      facingRad: 0,
      runupProgress: progress,
      stridePhase: progress * Math.PI * 6,
      armAngleRad,
      motionPhase: bowlerKinematics.motionPhase,
      style: cur.delivery?.bowlerStyle || cur.bowler?.style || 'swing',
      fieldingAction: null,
      fieldingProgress: 0,
      diveDir: 0,
      hasBall: false,
      followThroughElapsedSec: 0,
      speed: bowlerKinematics.speedMps,
      speedMps: bowlerKinematics.speedMps,
    };
    const handPos = getBowlerHandTarget(bowler, cur.delivery);
    const runupBall = cur.ball
      ? { ...cur.ball, x: handPos.x, y: handPos.y, z: handPos.z, visible: false }
      : cur.ball;
    const batterX = Number(cur.bat?.creaseOffsetX) || 0;
    const fielders = progress >= 0.78
      ? updateFieldersSplitStep(cur.fielders, 'split_step', ((progress - 0.78) / 0.22) * 0.5, batterX)
      : stepFieldersJogBack(cur.fielders, dt, batterX);
    const crouchP = round2(clamp(0.35 + progress * 0.65, 0, 1));
    const isSpinRunup = Boolean(BOWLER_STYLES[cur.delivery?.bowlerStyle]?.isSpin);
    const baseKeeperX = isSpinRunup ? 0.14 : 0.18;
    const targetKeeperX = clamp(baseKeeperX * 0.75 + (cur.delivery?.pitchSpot?.x || 0) * 0.25, -0.5, 0.5);
    const keeper = {
      ...cur.keeper,
      x: round2(stepToward(cur.keeper.x, targetKeeperX, 4, dt)),
      y: 0,
      z: cur.keeper.homeZ,
      gloveY: round2(0.82 - crouchP * 0.24),
      action: 'crouch',
      actionProgress: crouchP,
      facingRad: Math.PI,
    };

    if (progress >= 1) {
      const d = cur.delivery;
      const spinScale = BOWLER_STYLES[d.bowlerStyle]?.isSpin ? 38 : 26;
      const ball = {
        ...cur.ball,
        x: d.releasePos.x,
        y: d.releasePos.y,
        z: d.releasePos.z,
        vx: d.preBounceVel.x,
        vy: d.preBounceVel.y,
        vz: d.preBounceVel.z,
        visible: true,
        spinRate: {
          x: spinScale,
          y: d.spinDir * (BOWLER_STYLES[d.bowlerStyle]?.isSpin ? 44 : 10),
          z: d.swingDir * 8,
        },
        radialDistM: Math.hypot(d.releasePos.x, d.releasePos.z),
      };
      const releaseReplayBuffer = appendWicketReplayFrame(
        cur.replayBuffer,
        { ...cur, bowler, ball, keeper },
        RUNUP_DURATION_SEC,
        'delivery'
      );
      events.push({
        type: 'bowler_release',
        bowlerStyle: d.bowlerStyle,
        speedKmh: d.speedKmh,
        pitchSpot: d.pitchSpot,
      });
      cur = {
        ...cur,
        phase: 'flight',
        phaseTimerSec: 0,
        hawkEyeSampleTimerSec: 0,
        replaySampleTimerSec: 0,
        replayBuffer: releaseReplayBuffer,
        bowler,
        ball,
        keeper,
        fielders: updateFieldersSplitStep(fielders, 'split_step', 0.5, batterX),
        hawkEyeDelivery: [{ x: ball.x, y: ball.y, z: ball.z, t: 0 }],
      };
    } else {
      const nextReplaySample = (cur.replaySampleTimerSec || 0) + dt;
      const shouldSampleRunup = nextReplaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC || !cur.replayBuffer?.length;
      const replayBuffer = shouldSampleRunup
        ? appendWicketReplayFrame(
          cur.replayBuffer,
          { ...cur, phaseTimerSec: timer, bowler, ball: runupBall, keeper },
          timer,
          'runup'
        )
        : (cur.replayBuffer || []);
      cur = {
        ...cur,
        phaseTimerSec: timer,
        bowler,
        ball: runupBall,
        keeper,
        fielders,
        replayBuffer,
        replaySampleTimerSec: shouldSampleRunup ? 0 : nextReplaySample,
      };
    }
    return withReflex(cur);
  }

  // 3. BALL FLIGHT TOWARD BATTER
  if (cur.phase === 'flight') {
    const d = cur.delivery;
    const nextElapsed = d.flightElapsedSec + dt;
    let hasBounced = d.hasBounced;
    let { x, y, z, vx, vy, vz } = cur.ball;

    // Follow-through bowler glide past crease off danger area -> ready_field crouch & fielder split-step landing -> ready
    const flightBatterX = Number(cur.bat?.creaseOffsetX) || 0;
    const bowler = stepBowlerFollowthrough(cur.bowler, dt, {
      batterX: flightBatterX,
      style: d.bowlerStyle,
    });
    const flightFielders = nextElapsed < 0.24
      ? updateFieldersSplitStep(cur.fielders, 'split_step', 0.5 + (nextElapsed / 0.24) * 0.5, flightBatterX)
      : updateFieldersSplitStep(cur.fielders, 'ready', 0, flightBatterX);

    if (!hasBounced && nextElapsed >= d.bounceTimeSec) {
      hasBounced = true;
      const postDt = nextElapsed - d.bounceTimeSec;
      const intensity = clamp((d.speedKmh - 75) / 80, 0.35, 1);
      events.push({
        type: 'pitch_bounce',
        x: d.pitchSpot.x,
        y: BALL_RADIUS_M,
        z: d.pitchSpot.z,
        intensity: round2(intensity),
        length: d.pitchSpot.length,
        line: d.pitchSpot.line,
      });
      vx = d.postBounceVel.x;
      vy = d.postBounceVel.y - GRAVITY_MPS2 * postDt;
      vz = d.postBounceVel.z;
      x = d.pitchSpot.x + vx * postDt;
      y = Math.max(
        BALL_RADIUS_M,
        BALL_RADIUS_M + d.postBounceVel.y * postDt - 0.5 * GRAVITY_MPS2 * postDt * postDt
      );
      z = d.pitchSpot.z + vz * postDt;
    } else if (!hasBounced) {
      const midVx = vx + 0.5 * d.axSwing * dt;
      vx += d.axSwing * dt;
      x += midVx * dt;
      const midVy = vy - 0.5 * GRAVITY_MPS2 * dt;
      vy -= GRAVITY_MPS2 * dt;
      y = Math.max(BALL_RADIUS_M, y + midVy * dt);
      z += vz * dt;
    } else {
      const midVy = vy - 0.5 * GRAVITY_MPS2 * dt;
      vy -= GRAVITY_MPS2 * dt;
      y = Math.max(BALL_RADIUS_M, y + midVy * dt);
      x += vx * dt;
      z += vz * dt;
    }

    const rotation = {
      x: cur.ball.rotation.x + cur.ball.spinRate.x * dt,
      y: cur.ball.rotation.y + cur.ball.spinRate.y * dt,
      z: cur.ball.rotation.z + cur.ball.spinRate.z * dt,
    };

    const nextSampleTimer = cur.hawkEyeSampleTimerSec + dt;
    const hawkEyeDelivery = nextSampleTimer >= 0.03
      ? [...cur.hawkEyeDelivery, { x: round2(x), y: round2(y), z: round2(z), t: round2(nextElapsed) }]
      : cur.hawkEyeDelivery;

    const nextReplaySample = (cur.replaySampleTimerSec || 0) + dt;
    const justBounced = hasBounced && !d.hasBounced;
    const shouldSampleFlight = nextReplaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC || justBounced;
    let replayBuffer = cur.replayBuffer || [];
    if (justBounced) {
      // Exact pitch-bounce keyframe so replay shows ball kissing the clay at pitchSpot!
      replayBuffer = appendWicketReplayFrame(
        replayBuffer,
        {
          ...cur,
          bowler,
          ball: {
            ...cur.ball,
            x: d.pitchSpot.x,
            y: BALL_RADIUS_M,
            z: d.pitchSpot.z,
            vx: d.postBounceVel.x,
            vy: d.postBounceVel.y,
            vz: d.postBounceVel.z,
          },
          delivery: { ...d, flightElapsedSec: d.bounceTimeSec, hasBounced: true },
        },
        RUNUP_DURATION_SEC + d.bounceTimeSec,
        'flight'
      );
    }
    if (shouldSampleFlight) {
      replayBuffer = appendWicketReplayFrame(
        replayBuffer,
        { ...cur, bowler, ball: { ...cur.ball, x, y, z, vx, vy, vz }, delivery: { ...d, flightElapsedSec: nextElapsed, hasBounced } },
        RUNUP_DURATION_SEC + nextElapsed,
        'flight'
      );
    }
    const replaySampleTimerSec = shouldSampleFlight ? 0 : nextReplaySample;

    let ball = {
      ...cur.ball,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      rotation,
      radialDistM: Math.hypot(x, z),
    };
    const rawFlightProgress = nextElapsed / Math.max(0.05, d.optimalContactTimeSec);
    const flightProgress = round2(clamp(rawFlightProgress, 0, 1));
    const inSweetSpotWindow = Math.abs(nextElapsed - d.optimalContactTimeSec) <= SWEET_SPOT_WINDOW_SEC * timingScale;

    if (cur.guidedPractice?.active) {
      const shouldCue = !cur.bat.hasSwungThisBall
        && rawFlightProgress >= GUIDED_PRACTICE_CUE_START
        && rawFlightProgress <= GUIDED_PRACTICE_CUE_END;
      if (shouldCue) {
        if (!cur.guidedPractice.cueEmittedThisBall) {
          events.push({ type: 'practice_cue', ballIndex: cur.guidedPractice.ballIndex });
        }
        cur = {
          ...cur,
          guidedPractice: {
            ...cur.guidedPractice,
            slowMoFactor: GUIDED_PRACTICE_SLOW_MO_FACTOR,
            inCueWindow: true,
            cueEmittedThisBall: true,
          },
        };
      } else if (cur.guidedPractice.inCueWindow || cur.guidedPractice.slowMoFactor !== 1) {
        cur = {
          ...cur,
          guidedPractice: {
            ...cur.guidedPractice,
            slowMoFactor: 1,
            inCueWindow: false,
          },
        };
      }
    }

    // Wicketkeeper tracks lateral line & rises smoothly with bounce
    const keeperHomeZ = cur.keeper.homeZ;
    const trackTargetX = clamp(
      hasBounced ? d.projectedAtStumps.x * 0.35 + x * 0.65 : x * 0.55,
      -1.5,
      1.5
    );
    const maxKeeperLat = 5.5 * dt;
    const nextKeeperX = round2(cur.keeper.x + clamp(trackTargetX - cur.keeper.x, -maxKeeperLat, maxKeeperLat));
    const keeperFacingRad = round2(Math.atan2(x - nextKeeperX, z - keeperHomeZ));
    const flightKeeper = hasBounced
      ? {
        ...cur.keeper,
        x: nextKeeperX,
        y: 0,
        z: keeperHomeZ,
        gloveY: round2(clamp(0.58 + (clamp(y, 0.28, 1.85) - 0.28) * 0.78, 0.55, 1.75)),
        action: 'rise',
        actionProgress: round2(clamp((z - d.pitchSpot.z) / Math.max(1, keeperHomeZ - d.pitchSpot.z), 0, 1)),
        facingRad: keeperFacingRad,
      }
      : {
        ...cur.keeper,
        x: nextKeeperX,
        y: 0,
        z: keeperHomeZ,
        gloveY: 0.58,
        action: 'crouch',
        actionProgress: 1,
        facingRad: keeperFacingRad,
      };

    const lbwPadZ = BATTER_CREASE_Z + 0.25;
    let lbwPending = Boolean(d.lbwPending);
    let lbwImpact = d.lbwImpact || null;
    const isLhbBatter = cur.activeBatterHandedness === 'LHB';
    const pitchedNotFarOutsideLeg = isLhbBatter ? d.pitchSpot.x <= 0.15 : d.pitchSpot.x >= -0.15;
    if (!lbwPending && cur.ball.z < lbwPadZ && z >= lbwPadZ) {
      const padDz = Math.max(0.0001, z - cur.ball.z);
      const padFrac = clamp((lbwPadZ - cur.ball.z) / padDz, 0, 1);
      const padX = cur.ball.x + (x - cur.ball.x) * padFrac;
      const padY = cur.ball.y + (y - cur.ball.y) * padFrac;
      const batterCreaseX = clamp(
        Number(cur.bat?.creaseOffsetX) || 0,
        BATTER_CREASE_MIN_X,
        BATTER_CREASE_MAX_X
      );
      const relPadX = padX - batterCreaseX;
      const inPadCorridor = isLhbBatter
        ? (relPadX >= -0.055 && relPadX <= 0.135)
        : (relPadX >= -0.135 && relPadX <= 0.055);
      const maxImpactLineX = cur.bat?.isLeaving
        ? 0.24
        : STUMP_HALF_WIDTH_M + 0.036;
      const impactLineLegal = isLhbBatter
        ? padX >= -maxImpactLineX
        : padX <= maxImpactLineX;
      if (
        pitchedNotFarOutsideLeg
        && inPadCorridor
        && impactLineLegal
        && padY >= 0.13
        && padY <= 0.65
        && Math.abs(d.projectedAtStumps.x) <= STUMP_HALF_WIDTH_M
        && d.projectedAtStumps.y <= STUMP_HEIGHT_M
      ) {
        lbwPending = true;
        lbwImpact = { x: round3(padX), y: round3(padY), z: round3(lbwPadZ) };
      }
    }

    let stumpImpact = d.stumpImpact || null;
    if (!stumpImpact && cur.ball.z < BATTER_STUMPS_Z && z >= BATTER_STUMPS_Z) {
      const dz = Math.max(0.0001, z - cur.ball.z);
      const frac = clamp((BATTER_STUMPS_Z - cur.ball.z) / dz, 0, 1);
      stumpImpact = {
        x: cur.ball.x + (x - cur.ball.x) * frac,
        y: cur.ball.y + (y - cur.ball.y) * frac,
      };
    }

    let bouncerDucked = Boolean(d.bouncerDucked);
    let nextDelivery = {
      ...d,
      flightElapsedSec: nextElapsed,
      flightProgress,
      inSweetSpotWindow,
      hasBounced,
      lbwPending,
      lbwImpact,
      bouncerDucked,
      stumpImpact,
    };

    // Check bat contact FIRST if swing was timed inside window
    if (cur.bat.pendingContact && (z >= BAT_CONTACT_Z - 0.55 || nextElapsed >= nextDelivery.optimalContactTimeSec)) {
      const contactZ = clamp(z, BAT_CONTACT_Z - 0.5, BAT_CONTACT_Z + 0.35);
      const contactY = clamp(y, 0.22, 1.55);
      const contactX = z > contactZ && vz > 0.5
        ? x - vx * ((z - contactZ) / vz)
        : x;
      const reach = evaluateBatBallReach(
        contactX,
        cur.bat.creaseOffsetX,
        cur.bat.swingDirectionDeg,
        cur.difficultyConfig?.autoFootworkMaxM ?? BAT_AUTO_FOOTWORK_MAX_M
      );

      if (reach.contactQuality === 'out_of_reach') {
        events.push({
          type: 'bat_miss',
          timingGrade: 'miss',
          timingDeltaMs: cur.bat.timingDeltaMs,
          missReason: 'out_of_reach',
          reachErrorM: reach.reachErrorM,
          contactQuality: 'out_of_reach',
        });
        cur = {
          ...cur,
          lastTimingFeedback: buildTimingFeedback({
            deltaMs: cur.bat.timingDeltaMs ?? cur.lastTimingFeedback?.deltaMs ?? 0,
            timingScale,
            grade: 'miss',
            label: 'Out of Reach',
            shotName: 'Play and Miss',
            ballKey: cur.lastTimingFeedback?.ballKey || `m-${cur.ballsBowled + 1}`,
          }),
          bat: {
            ...cur.bat,
            pendingContact: false,
            timingGrade: 'miss',
            missReason: 'out_of_reach',
            contactQuality: 'out_of_reach',
            reachErrorM: reach.reachErrorM,
            contactPoint: null,
            reflexPose: 'beaten_flinch',
          },
        };
      } else {
        const contactPoint = {
          x: round3(contactX),
          y: round3(contactY),
          z: round3(contactZ),
        };
        const batterMods = cur.guidedPractice?.active
          ? { timingMult: 1, powerMult: 1, edgeRiskDelta: 0 }
          : computeBatterPhysicsModifiers(
            cur.activeBatter,
            Boolean(BOWLER_STYLES[nextDelivery.bowlerStyle]?.isSpin)
          );
        const ownedPerks = cur.mechanics?.ownedPerks || [];
        const hasAegis = ownedPerks.some((p) => p.id === 'aegis-guard');
        const hasSlipstream = ownedPerks.some((p) => p.id === 'slipstream-drive');
        const effectiveBatterMods = {
          ...batterMods,
          powerMult: round3(batterMods.powerMult * (hasSlipstream ? 1.05 : 1)),
          edgeRiskDelta: round3(batterMods.edgeRiskDelta - (hasAegis ? 0.04 : 0)),
        };
        const launch = computeShotLaunch(
          nextDelivery,
          cur.bat,
          cur.fielders,
          rngCtx,
          rng,
          reach,
          timingScale,
          effectiveBatterMods,
          cur.difficultyConfig || getCricketDifficulty(cur.difficulty),
          cur.activeBatterHandedness || 'RHB'
        );
        const shortcutEval = evaluateCricketHiddenShortcut({
          delivery: nextDelivery,
          shotName: launch.shotName,
          shotIntent: cur.bat?.shotIntent || cur.shotIntent || 'ground',
          directionDeg: launch.shotDirDeg,
          timingGrade: launch.timingGrade,
          timingQuality: launch.timingGrade === 'perfect' ? 0.92 : launch.timingGrade === 'good' ? 0.72 : 0.3,
          unlockedToolIds: (cur.mechanics?.tools?.unlocked || []).map((t) => t.id),
          ownedPerkIds: ownedPerks.map((p) => p.id),
        });
        const shortcutSpeedMult = shortcutEval.triggered ? (1 + shortcutEval.bonusPct / 100) : 1;
        ball = {
          ...ball,
          x: contactX,
          y: contactY,
          z: contactZ,
          vx: launch.vx * shortcutSpeedMult,
          vy: launch.vy * (shortcutEval.triggered ? 1.06 : 1),
          vz: launch.vz * shortcutSpeedMult,
          hasBouncedInPlay: false,
          bounceCountInPlay: 0,
          carryDistanceM: 0,
          shotDistanceM: 0,
          spinRate: {
            x: -24,
            y: launch.shotDirDeg * 0.25,
            z: 6,
          },
        };

        const isSweet = launch.timingGrade === 'perfect' || launch.timingGrade === 'good';
        events.push({
          type: launch.isEdge || !isSweet ? 'bat_edge' : 'bat_sweet',
          timingGrade: launch.timingGrade,
          timingCategory: launch.timingCategory,
          loft: cur.bat.swingLoft,
          shotName: launch.shotName,
          exactShotId: launch.exactShotId,
          contactQuality: launch.contactQuality,
          contactType: launch.contactType,
          reachErrorM: launch.reachErrorM,
          exitSpeedKmh: launch.exitSpeedKmh,
          x: ball.x,
          y: ball.y,
          z: ball.z,
        });

        const impactMinElapsed = 0.28 * (cur.bat.swingDurationSec || BAT_SWING_DURATION_SEC);
        const nextSwingElapsed = Math.max(cur.bat.swingElapsedSec, impactMinElapsed);
        const nextSwingProgress = Math.max(cur.bat.swingProgress, 0.28);
        const isBoundaryLikely = !launch.isEdge
          && launch.shotName !== 'Forward Defense'
          && launch.shotName !== 'Backward Defense'
          && launch.shotName !== 'Defensive Push'
          && (launch.timingGrade === 'perfect' || launch.exitSpeedKmh >= 112);
        const showcaseDuration = isBoundaryLikely
          ? BOUNDARY_SHOWCASE_DURATION_SEC
          : CONTACT_SHOWCASE_DURATION_SEC;
        const strokeFootwork = getStrokeFootworkTargets(launch.shotStyle, cur.bat.isFrontFoot);
        const impactWeight = round2(
          clamp((cur.bat.weightTransfer || 0) * 0.25 + strokeFootwork.weight * 0.75, -1, 1)
        );
        const impactStride = round2(
          clamp((cur.bat.footworkStrideM || 0) * 0.25 + strokeFootwork.stride * 0.75, -0.3, 0.72)
        );

        const feedbackEval = getTimingEvaluation(launch.timingDeltaMs, timingScale);
        const updatedTimingFeedback = buildTimingFeedback({
          deltaMs: launch.timingDeltaMs ?? cur.lastTimingFeedback?.deltaMs ?? 0,
          timingScale,
          grade: launch.timingGrade,
          timingCategory: launch.timingCategory,
          label: launch.isEdge ? 'Edged' : feedbackEval.label,
          shotName: launch.shotName,
          ballKey: cur.lastTimingFeedback?.ballKey || `m-${cur.ballsBowled + 1}`,
        });

        const contactBatState = {
          ...cur.bat,
          pendingContact: false,
          isSwinging: true,
          swingPhase: 'impact',
          swingElapsedSec: nextSwingElapsed,
          swingProgress: nextSwingProgress,
          shotStyle: launch.shotStyle,
          exactShotId: launch.exactShotId,
          exactShotName: launch.shotName,
          timingGrade: launch.timingGrade,
          timingCategory: launch.timingCategory,
          contactPoint,
          reachErrorM: reach.reachErrorM,
          contactQuality: reach.contactQuality,
          contactType: launch.contactType,
          missReason: null,
          reflexPose: 'stroke_play',
          weightTransfer: impactWeight,
          footworkStrideM: impactStride,
          contactShowcaseTimerSec: showcaseDuration,
        };
        const contactReplayBuffer = appendWicketReplayFrame(
          replayBuffer,
          { ...cur, bowler, ball, keeper: flightKeeper, bat: contactBatState, delivery: nextDelivery, activeShotContext: launch },
          RUNUP_DURATION_SEC + nextElapsed,
          'ball_in_play'
        );

        cur = {
          ...cur,
          phase: 'ball_in_play',
          phaseTimerSec: 0,
          ballInPlayElapsedSec: 0,
          hawkEyeSampleTimerSec: 0,
          replaySampleTimerSec: 0,
          replayBuffer: contactReplayBuffer,
          rngState: rngCtx.seed,
          bowler,
          delivery: nextDelivery,
          ball,
          keeper: flightKeeper,
          fielders: flightFielders,
          fielding: {
            ...createInitialFieldingState(),
            phase: 'chase',
          },
          pendingFieldingOutcome: null,
          lastTimingFeedback: updatedTimingFeedback,
          bat: contactBatState,
          hawkEyeDelivery,
          hawkEyeShot: [{ x: round2(ball.x), y: round2(ball.y), z: round2(ball.z), t: 0 }],
          activeShotContext: launch,
        };
        return withReflex(cur);
      }
    }

    // Do NOT trigger LBW or Bowled while batter hasn't swung and is still in the valid late-Good window
    const noContact = !cur.bat.pendingContact;
    const inLateGoodWindow = !cur.bat.hasSwungThisBall
      && nextElapsed <= nextDelivery.optimalContactTimeSec + LATE_GOOD_GRACE_SEC * timingScale;

    // Check LBW right at batter pad plane if batter did not connect
    if (noContact && !inLateGoodWindow && lbwPending) {
      const canOfferDrs = !cur.guidedPractice?.active && (cur.drs?.reviewsLeft || 0) > 0;
      const lbwDrama = ensureDramaState(cur);
      const lbwCelebration = selectBowlerCelebration({
        dismissalType: 'lbw',
        bowlerStyle: nextDelivery.bowlerStyle,
        wicketStreak: (lbwDrama.wicketStreak || 0) + 1,
        ballsBowled: cur.ballsBowled + 1,
        isCloseChase: Boolean(lbwDrama.closeChase || (cur.requiredRunRate || 0) >= 9),
      });
      const impactCoords = nextDelivery.lbwImpact || { x: round3(x), y: round3(y), z: round3(z) };
      const lbwBall = {
        ...ball,
        x: impactCoords.x,
        y: impactCoords.y,
        z: impactCoords.z,
        vx: ball.vx * 0.2,
        vy: 0.4,
        vz: 0.5,
      };
      const lbwReplay = cur.guidedPractice?.active
        ? null
        : buildWicketReplay({
          dismissalType: 'lbw',
          bowlerCelebration: lbwCelebration,
          buffer: replayBuffer,
          state: { ...cur, bowler, ball: lbwBall, keeper: flightKeeper, delivery: nextDelivery },
          simTimeSec: RUNUP_DURATION_SEC + nextElapsed,
          focusPoint: {
            x: round3(impactCoords.x),
            y: round3(clamp(impactCoords.y, 0.25, 0.9)),
            z: round3(impactCoords.z),
          },
        });
      events.push({
        type: 'wicket_lbw',
        speedKmh: nextDelivery.speedKmh,
        length: nextDelivery.pitchSpot.length,
        wickets: cur.wickets + 1,
        maxWickets: cur.maxWickets,
        drsPending: canOfferDrs,
        bowlerCelebration: lbwCelebration,
        wicketReplay: lbwReplay,
      });
      const appealKeeper = {
        ...flightKeeper,
        action: 'appeal',
        actionProgress: 0.15,
        gloveY: 1.5,
        facingRad: Math.PI,
      };
      const celebratingBowler = cur.guidedPractice?.active
        ? bowler
        : startBowlerCelebrationRun(bowler, lbwCelebration, {
          handedness: cur.activeBatterHandedness || 'RHB',
        });
      const lbwShotName = cur.bat.isLeaving
        ? 'Leave'
        : cur.bat.hasSwungThisBall
          ? 'Play and Miss'
          : 'Trapped LBW';

      if (canOfferDrs) {
        events.push({
          type: 'drs_prompt',
          countdownSec: DRS_PROMPT_DURATION_SEC,
          reviewsLeft: cur.drs.reviewsLeft,
        });
        const commentary = generateCricketCommentary({
          type: 'wicket',
          dismissalType: 'lbw',
          batterName: cur.activeBatter?.shortName || cur.activeBatter?.name || 'Batter',
          bowlerName: cur.activeBowler?.shortName || cur.activeBowler?.name || 'Bowler',
        });
        return withReflex({
          ...cur,
          phase: 'drs_prompt',
          phaseTimerSec: 0,
          rngState: rngCtx.seed,
          bowler: celebratingBowler,
          bowlerCelebration: lbwCelebration,
          wicketReplay: lbwReplay,
          wicketSequence: lbwReplay ? buildWicketSequenceFromReplay(lbwReplay) : null,
          broadcastLed: evaluateBroadcastLedState({
            event: 'out',
            elapsedSec: 0,
            durationSec: DRS_PROMPT_DURATION_SEC,
            verdictLabel: 'OUT',
            subLabel: 'LBW · REVIEW AVAILABLE',
            mode: 'perimeter_only',
          }),
          replayBuffer,
          replaySampleTimerSec,
          delivery: nextDelivery,
          ball: lbwBall,
          keeper: appealKeeper,
          hawkEyeDelivery,
          drs: {
            reviewsLeft: cur.drs.reviewsLeft,
            pending: true,
            countdownSec: DRS_PROMPT_DURATION_SEC,
            activeReview: null,
          },
          pendingLbwContext: {
            impactX: impactCoords.x,
            impactY: impactCoords.y,
            impactZ: impactCoords.z,
            shotName: lbwShotName,
            timingGrade: cur.bat.timingGrade || 'miss',
            timingDeltaMs: cur.bat.timingDeltaMs,
          },
          commentary,
          drama: {
            ...lbwDrama,
            crowdMood: 'tense',
          },
        });
      }

      const updated = finalizeBallOutcome(
        {
          ...cur,
          rngState: rngCtx.seed,
          bowler: celebratingBowler,
          bowlerCelebration: lbwCelebration,
          wicketReplay: lbwReplay,
          wicketSequence: lbwReplay ? buildWicketSequenceFromReplay(lbwReplay) : null,
          broadcastLed: evaluateBroadcastLedState({
            event: 'out',
            elapsedSec: 0,
            durationSec: DRS_PROMPT_DURATION_SEC,
            verdictLabel: 'OUT',
            subLabel: 'LBW · REVIEW AVAILABLE',
            mode: 'perimeter_only',
          }),
          replayBuffer,
          replaySampleTimerSec,
          delivery: nextDelivery,
          ball: lbwBall,
          keeper: appealKeeper,
          hawkEyeDelivery,
        },
        {
          shotName: lbwShotName,
          timingGrade: cur.bat.timingGrade || 'miss',
          timingDeltaMs: cur.bat.timingDeltaMs,
          distanceM: 0,
          runs: 0,
          isWicket: true,
          dismissalType: 'lbw',
          bowlerCelebration: lbwCelebration,
          wicketReplay: lbwReplay,
          enterPhase: 'lbw',
        },
        events
      );
      return withReflex(updated);
    }

    // Check BOWLED at batter stumps plane
    if (noContact && !inLateGoodWindow && z >= BATTER_STUMPS_Z) {
      const impactX = stumpImpact ? stumpImpact.x : x;
      const impactY = stumpImpact ? stumpImpact.y : y;
      const hitsStumpWidth = Math.abs(impactX) <= STUMP_HALF_WIDTH_M + BALL_RADIUS_M + 0.02;
      const hitsStumpHeight = impactY <= STUMP_HEIGHT_M + BALL_RADIUS_M + 0.03;
      if (hitsStumpWidth && hitsStumpHeight) {
        const bowledDrama = ensureDramaState(cur);
        const bowledCelebration = selectBowlerCelebration({
          dismissalType: 'bowled',
          bowlerStyle: nextDelivery.bowlerStyle,
          wicketStreak: (bowledDrama.wicketStreak || 0) + 1,
          ballsBowled: cur.ballsBowled + 1,
          isCloseChase: Boolean(bowledDrama.closeChase || (cur.requiredRunRate || 0) >= 9),
        });
        const shattered = createShatteredStumps({ ...ball, x: impactX, y: impactY });
        const bowledBall = { ...ball, z: BATTER_STUMPS_Z, vx: ball.vx * 0.4, vy: 1.4, vz: ball.vz * 0.35 };
        const bowledReplay = cur.guidedPractice?.active
          ? null
          : buildWicketReplay({
            dismissalType: 'bowled',
            bowlerCelebration: bowledCelebration,
            buffer: replayBuffer,
            state: { ...cur, bowler, ball: bowledBall, keeper: flightKeeper, stumpDebris: shattered, delivery: nextDelivery },
            simTimeSec: RUNUP_DURATION_SEC + nextElapsed,
            focusPoint: { x: round3(impactX), y: round3(Math.max(0.25, impactY)), z: BATTER_STUMPS_Z },
          });
        events.push({
          type: 'wicket_bowled',
          speedKmh: nextDelivery.speedKmh,
          length: nextDelivery.pitchSpot.length,
          wickets: cur.wickets + 1,
          maxWickets: cur.maxWickets,
          bowlerCelebration: bowledCelebration,
          wicketReplay: bowledReplay,
        });
        const appealKeeper = {
          ...flightKeeper,
          action: 'appeal',
          actionProgress: 0.15,
          gloveY: 1.5,
          facingRad: Math.PI,
        };
        const celebratingBowler = cur.guidedPractice?.active
          ? bowler
          : startBowlerCelebrationRun(bowler, bowledCelebration, {
            handedness: cur.activeBatterHandedness || 'RHB',
          });
        const updated = finalizeBallOutcome(
          {
            ...cur,
            rngState: rngCtx.seed,
            bowler: celebratingBowler,
            bowlerCelebration: bowledCelebration,
            wicketReplay: bowledReplay,
            replayBuffer,
            replaySampleTimerSec,
            delivery: nextDelivery,
            ball: bowledBall,
            keeper: appealKeeper,
            stumpDebris: shattered,
            hawkEyeDelivery,
          },
          {
            shotName: cur.bat.isLeaving ? 'Leave' : cur.bat.hasSwungThisBall ? 'Play and Miss' : 'Clean Bowled',
            timingGrade: cur.bat.timingGrade || 'miss',
            timingDeltaMs: cur.bat.timingDeltaMs,
            distanceM: 0,
            runs: 0,
            isWicket: true,
            dismissalType: 'bowled',
            bowlerCelebration: bowledCelebration,
            wicketReplay: bowledReplay,
            enterPhase: 'bowled',
          },
          events
        );
        return withReflex(updated);
      } else if (
        !nextDelivery.nearMissEmitted
        && Math.abs(impactX) <= STUMP_HALF_WIDTH_M + 0.24
        && impactY <= STUMP_HEIGHT_M + 0.22
      ) {
        nextDelivery = { ...nextDelivery, nearMissEmitted: true };
        events.push({
          type: 'near_miss_gasp',
          reason: 'shaved_stumps',
          speedKmh: nextDelivery.speedKmh,
          x: round2(impactX),
        });
      }
    }

    // Reflexive bouncer duck if batter does NOT swing at a short bouncer passing high over stumps
    if (
      noContact
      && !inLateGoodWindow
      && !cur.bat.hasSwungThisBall
      && !bouncerDucked
      && nextDelivery.pitchSpot.length === 'short'
      && z >= BATTER_STUMPS_Z - 0.35
      && (y >= BOUNCER_DUCK_MIN_Y || nextDelivery.projectedAtStumps.y >= BOUNCER_DUCK_MIN_Y)
    ) {
      bouncerDucked = true;
      nextDelivery = { ...nextDelivery, bouncerDucked: true };
      events.push({
        type: 'bouncer_duck',
        speedKmh: nextDelivery.speedKmh,
        ballY: round2(y),
        length: 'short',
      });
    }

    // Missed / untouched ball cleanly gathered in wicketkeeper's gloves
    const isSpinDelivery = Boolean(BOWLER_STYLES[nextDelivery.bowlerStyle]?.isSpin);
    const keeperGatherZ = isSpinDelivery ? KEEPER_SPIN_HOME_Z - 0.45 : KEEPER_PACE_HOME_Z - 0.5;
    if (noContact && !inLateGoodWindow && z >= keeperGatherZ) {
      const lateralDiff = x - flightKeeper.x;
      const takeAction = lateralDiff <= -0.45
        ? 'dive_left'
        : lateralDiff >= 0.45
          ? 'dive_right'
          : 'gather';
      const gatheredX = round2(clamp(x, -1.65, 1.65));
      const gatheredY = round2(clamp(y, 0.28, 1.85));
      const gatheredZ = round2(keeperGatherZ);
      const gatheredBall = {
        ...ball,
        x: gatheredX,
        y: gatheredY,
        z: gatheredZ,
        vx: 0,
        vy: 0,
        vz: 0,
        radialDistM: Math.hypot(gatheredX, gatheredZ),
      };
      const gatheredKeeper = {
        ...flightKeeper,
        x: gatheredX,
        y: 0,
        z: flightKeeper.homeZ,
        gloveY: gatheredY,
        action: takeAction,
        actionProgress: 1,
        facingRad: Math.PI,
      };
      if (cur.bat.hasSwungThisBall && !cur.bat.isLeaving && !nextDelivery.nearMissEmitted) {
        nextDelivery = { ...nextDelivery, nearMissEmitted: true };
        events.push({
          type: 'near_miss_gasp',
          reason: 'beaten_outside_edge',
          speedKmh: nextDelivery.speedKmh,
          x: gatheredX,
        });
      }
      events.push({
        type: 'keeper_take',
        x: gatheredX,
        y: gatheredY,
        z: gatheredZ,
        action: takeAction,
        isDive: takeAction === 'dive_left' || takeAction === 'dive_right',
        standingUp: isSpinDelivery,
      });
      const updated = finalizeBallOutcome(
        {
          ...cur,
          rngState: rngCtx.seed,
          bowler,
          delivery: nextDelivery,
          ball: gatheredBall,
          keeper: gatheredKeeper,
          hawkEyeDelivery,
        },
        {
          shotName: cur.bat.isLeaving ? 'Leave' : cur.bat.hasSwungThisBall ? 'Play and Miss' : 'Left Alone',
          timingGrade: cur.bat.timingGrade || 'miss',
          timingDeltaMs: cur.bat.timingDeltaMs,
          distanceM: 0,
          runs: 0,
          isWicket: false,
          enterPhase: 'ball_result',
        },
        events
      );
      return withReflex(updated);
    }

    cur = {
      ...cur,
      rngState: rngCtx.seed,
      bowler,
      delivery: nextDelivery,
      ball,
      keeper: flightKeeper,
      fielders: flightFielders,
      hawkEyeDelivery,
      hawkEyeSampleTimerSec: nextSampleTimer >= 0.03 ? 0 : nextSampleTimer,
      replayBuffer,
      replaySampleTimerSec,
    };
    return withReflex(cur);
  }

  // 4. BALL IN PLAY (POST-CONTACT 3D OUTFIELD, FIELDER INTERCEPT, PICKUP & RETURN THROW)
  if (cur.phase === 'ball_in_play') {
    const fieldingPhase = cur.fielding?.phase || 'chase';
    if (
      fieldingPhase === 'catching'
      || fieldingPhase === 'pickup'
      || fieldingPhase === 'throw_windup'
      || fieldingPhase === 'throw_flight'
    ) {
      const res = stepFieldingLifecycle(cur, dt, events);
      const synced = syncBatReflexTelemetry(res.state, dt, prevBat);
      return { state: synced, events: enrichEvents(res.events, synced) };
    }

    const shotCtx = cur.activeShotContext;
    const isToweringSixLaunch =
      Boolean(shotCtx) &&
      Number(shotCtx.launchAngleDeg) >= 24 &&
      Number(shotCtx.exitSpeedKmh) >= 112 &&
      cur.ballInPlayElapsedSec < 0.3;
    const playDt = isToweringSixLaunch
      ? dt * computeGlorySlowMoFactor(cur.ballInPlayElapsedSec, 0.3, 0.42, 1.0)
      : dt;
    const elapsed = cur.ballInPlayElapsedSec + playDt;
    let { x, y, z, vx, vy, vz, hasBouncedInPlay, bounceCountInPlay, carryDistanceM } = cur.ball;

    const isRolling = hasBouncedInPlay && y <= BALL_RADIUS_M + 0.005 && Math.abs(vy) < 0.05;
    if (isRolling) {
      const rollDamp = Math.exp(-GRASS_ROLL_DRAG * playDt);
      vx *= rollDamp;
      vz *= rollDamp;
      if (Math.hypot(vx, vz) < 1.35) {
        vx = 0;
        vz = 0;
      }
      vy = 0;
      y = BALL_RADIUS_M;
      x += vx * playDt;
      z += vz * playDt;
    } else {
      const airDamp = Math.exp(-AIR_DRAG_COEFF * playDt);
      vx *= airDamp;
      vz *= airDamp;
      vy = (vy - GRAVITY_MPS2 * playDt) * airDamp;
      x += vx * playDt;
      y += vy * playDt;
      z += vz * playDt;
      if (y <= BALL_RADIUS_M) {
        y = BALL_RADIUS_M;
        if (!hasBouncedInPlay) {
          hasBouncedInPlay = true;
          carryDistanceM = Math.hypot(x, z - BAT_CONTACT_Z);
        }
        bounceCountInPlay += 1;
        if (Math.abs(vy) > 1.2) {
          vy = Math.abs(vy) * 0.46;
          vx *= 0.9;
          vz *= 0.9;
        } else {
          vy = 0;
          vx *= 0.92;
          vz *= 0.92;
        }
      }
    }

    const radialDistM = Math.hypot(x, z);
    const shotDistanceM = Math.hypot(x, z - BAT_CONTACT_Z);
    const nextBall = {
      ...cur.ball,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      hasBouncedInPlay,
      bounceCountInPlay,
      carryDistanceM,
      radialDistM,
      shotDistanceM,
      rotation: {
        x: cur.ball.rotation.x + cur.ball.spinRate.x * playDt,
        y: cur.ball.rotation.y + cur.ball.spinRate.y * playDt,
        z: cur.ball.rotation.z + cur.ball.spinRate.z * playDt,
      },
    };

    const horizSpeed = Math.hypot(vx, vz);
    const ballStoppedOnGrass = hasBouncedInPlay && horizSpeed < 1.35;
    const diffCfg = cur.difficultyConfig || getCricketDifficulty(cur.difficulty);
    const fielderSpeedScale = diffCfg.fielderSpeedScale || 1;
    const fielderReactionSec = Number.isFinite(Number(diffCfg.fielderReactionSec))
      ? Number(diffCfg.fielderReactionSec)
      : 0.11;
    const catchProbScale = clamp(Number(diffCfg.catchProbabilityScale ?? 0.9), 0.55, 1.0);
    const effectiveSprintSpeed = elapsed < fielderReactionSec
      ? 0
      : Math.min(MAX_FIELDER_PURSUIT_MPS, (ballStoppedOnGrass ? MAX_FIELDER_PURSUIT_MPS : FIELDER_SPRINT_MPS) * fielderSpeedScale);
    const chaseResult = updateFieldersChase(
      cur.fielders,
      nextBall,
      playDt,
      effectiveSprintSpeed
    );
    const nextFielders = chaseResult.fielders;
    const leadFielder = chaseResult.leadFielder;
    const nextBowler = elapsed < fielderReactionSec
      ? stepBowlerFollowthrough(cur.bowler, playDt, {
        batterX: Number(cur.bat?.creaseOffsetX) || 0,
        style: cur.delivery?.bowlerStyle,
        allowFieldReadyPhase: true,
      })
      : stepBowlerActiveFielding(
        cur.bowler,
        nextBall,
        nextFielders,
        playDt,
        Number(cur.bat?.creaseOffsetX) || 0
      );
    const nextKeeper = stepKeeperInPlay(cur.keeper, nextBall, cur.fielding, playDt);
    const nextSampleTimer = cur.hawkEyeSampleTimerSec + playDt;
    const hawkEyeShot = nextSampleTimer >= 0.04
      ? [...cur.hawkEyeShot, { x: round2(x), y: round2(y), z: round2(z), t: round2(elapsed) }]
      : cur.hawkEyeShot;
    const nextReplaySample = (cur.replaySampleTimerSec || 0) + playDt;
    const replayBuffer = nextReplaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC
      ? appendWicketReplayFrame(
        cur.replayBuffer,
        { ...cur, bowler: nextBowler, keeper: nextKeeper, fielders: nextFielders, ball: nextBall, ballInPlayElapsedSec: elapsed },
        RUNUP_DURATION_SEC + (cur.delivery?.flightElapsedSec || 0) + elapsed,
        'ball_in_play'
      )
      : (cur.replayBuffer || []);
    const replaySampleTimerSec = nextReplaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC ? 0 : nextReplaySample;

    // A. Check Boundary (4 or 6) — no pickup/throw for boundaries
    if (radialDistM >= BOUNDARY_RADIUS_M) {
      const isSix = !hasBouncedInPlay;
      const finalDistM = isSix ? estimateFullSixDistanceM(nextBall) : Math.max(68, Math.round(shotDistanceM));
      const updated = finalizeBallOutcome(
        {
          ...cur,
          ballInPlayElapsedSec: elapsed,
          bowler: nextBowler,
          ball: nextBall,
          keeper: nextKeeper,
          fielders: nextFielders,
          fielding: createInitialFieldingState(),
          hawkEyeShot: [...hawkEyeShot, { x: round2(x), y: round2(y), z: round2(z), t: round2(elapsed) }],
        },
        {
          ...shotCtx,
          distanceM: finalDistM,
          runs: isSix ? 6 : 4,
          isBoundary4: !isSix,
          isSix,
          isWicket: false,
        },
        events
      );
      return withReflex(updated);
    }

    // B0. Check Caught Behind (Wicketkeeper) on edges traveling behind the crease
    const keeperGloveZ = nextKeeper.z - 0.35;
    const prevBallX = Number.isFinite(cur.ball?.x) ? cur.ball.x : x;
    const prevBallY = Number.isFinite(cur.ball?.y) ? cur.ball.y : y;
    const prevBallZ = Number.isFinite(cur.ball?.z) ? cur.ball.z : z;
    const crossesKeeperPlane = prevBallZ <= keeperGloveZ && z >= keeperGloveZ;
    const nearKeeperPlane = Math.abs(z - nextKeeper.z) <= 1.45 || crossesKeeperPlane;
    if (
      !hasBouncedInPlay
      && !cur.fielding?.catchDroppedThisBall
      && shotCtx.isEdge
      && vz > 0.5
      && elapsed >= 0.05
      && nearKeeperPlane
    ) {
      const segDz = Math.max(0.0001, z - prevBallZ);
      const planeFrac = crossesKeeperPlane ? clamp((keeperGloveZ - prevBallZ) / segDz, 0, 1) : 1;
      const evalX = crossesKeeperPlane ? prevBallX + (x - prevBallX) * planeFrac : x;
      const evalY = crossesKeeperPlane ? prevBallY + (y - prevBallY) * planeFrac : y;
      const keeperLatDist = Math.abs(evalX - nextKeeper.x);
      const keeperReachM = 1.65 * (0.85 + catchProbScale * 0.22);
      if (evalY >= 0.2 && evalY <= 2.22 && keeperLatDist <= keeperReachM) {
        const isDivingCatch = keeperLatDist >= 0.72;
        const baseCatchProb = isDivingCatch ? 0.8 : 0.95;
        const catchProb = clamp(baseCatchProb * catchProbScale, 0.45, 0.99);
        if (drawRand(rngCtx, rng) < catchProb) {
          const caughtDrama = ensureDramaState(cur);
          const caughtCelebration = selectBowlerCelebration({
            dismissalType: 'caught',
            bowlerStyle: cur.delivery?.bowlerStyle || 'swing',
            wicketStreak: (caughtDrama.wicketStreak || 0) + 1,
            ballsBowled: cur.ballsBowled + 1,
            isDivingCatch,
            isCloseChase: Boolean(caughtDrama.closeChase || (cur.requiredRunRate || 0) >= 9),
          });
          const lateralDiff = evalX - nextKeeper.x;
          const keeperAction = isDivingCatch
            ? (lateralDiff < 0 ? 'dive_left' : 'dive_right')
            : 'catch';
          const caughtKeeperX = round2(clamp(evalX, -2.2, 2.2));
          const caughtBall = {
            ...nextBall,
            x: caughtKeeperX,
            y: round2(clamp(evalY, 0.4, 1.85)),
            z: round2(nextKeeper.z - 0.35),
            vx: 0,
            vy: 0,
            vz: 0,
          };
          const caughtKeeperSnapshot = {
            ...nextKeeper,
            x: caughtKeeperX,
            gloveY: caughtBall.y,
            action: keeperAction,
            actionProgress: 0,
            facingRad: Math.PI,
          };
          const caughtReplay = cur.guidedPractice?.active
            ? null
            : buildWicketReplay({
              dismissalType: 'caught',
              bowlerCelebration: caughtCelebration,
              buffer: replayBuffer,
              state: {
                ...cur,
                bowler: nextBowler,
                keeper: caughtKeeperSnapshot,
                fielders: nextFielders,
                fielding: { ...cur.fielding, phase: 'catching', activeFielderId: 'keeper', isDivingCatch },
                ball: caughtBall,
                ballInPlayElapsedSec: elapsed,
              },
              simTimeSec: RUNUP_DURATION_SEC + (cur.delivery?.flightElapsedSec || 0) + elapsed,
              focusPoint: { x: round3(caughtBall.x), y: round3(caughtBall.y), z: round3(caughtBall.z) },
              caughtBy: 'Wicketkeeper',
              isCaughtBehind: true,
              isSlipCatch: false,
              isDivingCatch,
            });
          events.push({
            type: 'wicket_caught',
            fielderRole: 'Wicketkeeper',
            shotName: shotCtx.shotName,
            contactType: shotCtx.contactType || 'outside_edge',
            distanceM: Math.round(shotDistanceM),
            wickets: cur.wickets + 1,
            maxWickets: cur.maxWickets,
            isDivingCatch,
            isCaughtBehind: true,
            isSlipCatch: false,
            catchZone: 'keeper',
            bowlerCelebration: caughtCelebration,
            wicketReplay: caughtReplay,
          });
          const celebratingBowler = cur.guidedPractice?.active
            ? nextBowler
            : startBowlerCelebrationRun(nextBowler, caughtCelebration, {
              handedness: cur.activeBatterHandedness || 'RHB',
              catcherX: caughtKeeperX,
            });
          return withReflex({
            ...cur,
            rngState: rngCtx.seed,
            ballInPlayElapsedSec: elapsed,
            bowler: celebratingBowler,
            bowlerCelebration: caughtCelebration,
            wicketReplay: caughtReplay,
            wicketSequence: caughtReplay ? buildWicketSequenceFromReplay(caughtReplay) : null,
            replayBuffer,
            replaySampleTimerSec,
            ball: caughtBall,
            keeper: caughtKeeperSnapshot,
            fielders: nextFielders,
            hawkEyeShot,
            fielding: {
              phase: 'catching',
              activeFielderId: 'keeper',
              phaseElapsedSec: 0,
              isDivingCatch,
              interceptPos: { x: caughtKeeperX, z: round2(nextKeeper.z) },
              throwFrom: null,
              throwTo: null,
              throwDurationSec: 0,
              throwProgress: 0,
            },
            pendingFieldingOutcome: {
              ...shotCtx,
              distanceM: Math.round(shotDistanceM),
              runs: 0,
              isWicket: true,
              dismissalType: 'caught',
              caughtBy: 'Wicketkeeper',
              isCaughtBehind: true,
              isSlipCatch: false,
              catchZone: 'keeper',
              isDivingCatch,
              bowlerCelebration: caughtCelebration,
              wicketReplay: caughtReplay,
            },
            drama: {
              ...caughtDrama,
              crowdMood: 'sad',
            },
          });
        }
        // Dropped sharp chance behind the stumps — ball deflects off gloves
        events.push({
          type: 'catch_dropped',
          fielderRole: 'Wicketkeeper',
          catchZone: 'keeper',
          x: round2(x),
          y: round2(y),
          z: round2(z),
        });
        cur = {
          ...cur,
          rngState: rngCtx.seed,
          fielding: { ...cur.fielding, catchDroppedThisBall: true },
        };
        nextBall.vx *= 0.45;
        nextBall.vz *= 0.45;
        nextBall.vy = 1.1;
      }
    }

    // B1. Check Caught & Bowled (c & b) on straight chipped / driven returns near the bowler
    const bowlerSegDist = pointToSegmentDist2D(prevBallX, prevBallZ, x, z, nextBowler.x, nextBowler.z);
    const bowlerDirectDist = Math.hypot(nextBowler.x - x, nextBowler.z - z);
    const effectiveBowlerDist = Math.min(bowlerSegDist, bowlerDirectDist);
    const isBlisteringPerfectDrive = shotCtx.timingGrade === 'perfect' && !shotCtx.isEdge && (shotCtx.exitSpeedKmh || 0) >= 98;
    const isPerfectCarpetDrive = isBlisteringPerfectDrive && !shotCtx.loft && (Number(shotCtx.launchAngleDeg) || 0) < 12;
    const isChippedReturn = Boolean(shotCtx.isEdge)
      || shotCtx.timingGrade !== 'perfect'
      || (shotCtx.exitSpeedKmh || 0) < 92
      || Boolean(shotCtx.shotName && /defense|push/i.test(shotCtx.shotName));
    const cAndBReach = isPerfectCarpetDrive ? 0 : (isChippedReturn ? BOWLER_CATCH_REACH_M : 1.05);
    const highSixOverBowler = Boolean(shotCtx.loft)
      && (Number(shotCtx.launchAngleDeg) || 0) >= 22
      && y > 2.05
      && vy > 2.2;
    if (
      !hasBouncedInPlay
      && !cur.fielding?.catchDroppedThisBall
      && !highSixOverBowler
      && elapsed >= 0.08
      && vz < -0.8
      && y >= 0.22
      && y <= MAX_AIRBORNE_CATCH_HEIGHT_M
      && effectiveBowlerDist <= cAndBReach
    ) {
      const isDivingCatch = effectiveBowlerDist >= 0.85
        || ((shotCtx.exitSpeedKmh || 0) >= 95 && effectiveBowlerDist >= 0.55);
      const diveDir = x > nextBowler.x + 0.05 ? 1 : x < nextBowler.x - 0.05 ? -1 : 0;
      const baseCatchProb = isChippedReturn
        ? (isDivingCatch ? 0.78 : 0.92)
        : (isDivingCatch ? 0.24 : 0.36);
      const catchProb = clamp(baseCatchProb * catchProbScale, 0.16, 0.98);
      if (drawRand(rngCtx, rng) < catchProb) {
        const caughtDrama = ensureDramaState(cur);
        const caughtCelebration = selectBowlerCelebration({
          dismissalType: 'caught',
          bowlerStyle: cur.delivery?.bowlerStyle || 'swing',
          wicketStreak: (caughtDrama.wicketStreak || 0) + 1,
          ballsBowled: cur.ballsBowled + 1,
          isDivingCatch,
          isCloseChase: Boolean(caughtDrama.closeChase || (cur.requiredRunRate || 0) >= 9),
        });
        const catchFacing = effectiveBowlerDist > 0.08
          ? round3(Math.atan2(x - nextBowler.x, z - nextBowler.z))
          : round3(Math.atan2(-nextBowler.x, BAT_CONTACT_Z - nextBowler.z));
        const caughtBall = {
          ...nextBall,
          x: round2(nextBowler.x + Math.sin(catchFacing) * (isDivingCatch ? 0.52 : 0.28)),
          y: round2(clamp(y, 0.38, 1.85)),
          z: round2(nextBowler.z + Math.cos(catchFacing) * (isDivingCatch ? 0.52 : 0.28)),
          vx: 0,
          vy: 0,
          vz: 0,
        };
        const caughtBowlerSnapshot = {
          ...nextBowler,
          vx: 0,
          vz: 0,
          speed: 0,
          speedMps: 0,
          facingRad: catchFacing,
          motionPhase: 'c_and_b',
          fieldingAction: 'c_and_b',
          fieldingProgress: 0,
          diveDir,
          hasBall: true,
          ballHeight: caughtBall.y,
        };
        const caughtReplay = cur.guidedPractice?.active
          ? null
          : buildWicketReplay({
            dismissalType: 'caught',
            bowlerCelebration: caughtCelebration,
            buffer: replayBuffer,
            state: {
              ...cur,
              bowler: caughtBowlerSnapshot,
              keeper: nextKeeper,
              fielders: nextFielders,
              fielding: {
                ...cur.fielding,
                phase: 'catching',
                activeFielderId: 'bowler',
                isDivingCatch,
                isCaughtAndBowled: true,
              },
              ball: caughtBall,
              ballInPlayElapsedSec: elapsed,
            },
            simTimeSec: RUNUP_DURATION_SEC + (cur.delivery?.flightElapsedSec || 0) + elapsed,
            focusPoint: { x: round3(caughtBall.x), y: round3(caughtBall.y), z: round3(caughtBall.z) },
            caughtBy: 'Bowler',
            catcherRole: 'Bowler',
            catcherFielderId: 'bowler',
            isCaughtBehind: false,
            isCaughtAndBowled: true,
            isSlipCatch: false,
            isDivingCatch,
          });
        events.push({
          type: 'wicket_caught',
          fielderRole: 'Bowler',
          catcherRole: 'Bowler',
          shotName: shotCtx.shotName,
          contactType: shotCtx.contactType || 'leading_edge',
          distanceM: Math.round(shotDistanceM),
          wickets: cur.wickets + 1,
          maxWickets: cur.maxWickets,
          isDivingCatch,
          isCaughtBehind: false,
          isCaughtAndBowled: true,
          isSlipCatch: false,
          catchZone: 'bowler',
          bowlerCelebration: caughtCelebration,
          wicketReplay: caughtReplay,
        });
        return withReflex({
          ...cur,
          rngState: rngCtx.seed,
          ballInPlayElapsedSec: elapsed,
          bowler: caughtBowlerSnapshot,
          bowlerCelebration: caughtCelebration,
          wicketReplay: caughtReplay,
          wicketSequence: caughtReplay ? buildWicketSequenceFromReplay(caughtReplay) : null,
          broadcastLed: evaluateBroadcastLedState({
            event: 'out',
            elapsedSec: 0,
            durationSec: CATCHING_DURATION_SEC + CATCH_CELEBRATE_DURATION_SEC,
            verdictLabel: 'OUT',
            subLabel: 'CAUGHT AND BOWLED',
            mode: 'perimeter_only',
          }),
          replayBuffer,
          replaySampleTimerSec,
          ball: caughtBall,
          keeper: nextKeeper,
          fielders: nextFielders.map((f) => stepNonActiveFielder(f, caughtBowlerSnapshot.x, caughtBowlerSnapshot.z, playDt)),
          hawkEyeShot,
          fielding: {
            phase: 'catching',
            activeFielderId: 'bowler',
            phaseElapsedSec: 0,
            isDivingCatch,
            isCaughtAndBowled: true,
            interceptPos: { x: round2(caughtBowlerSnapshot.x), z: round2(caughtBowlerSnapshot.z) },
            throwFrom: null,
            throwTo: null,
            throwDurationSec: 0,
            throwProgress: 0,
          },
          pendingFieldingOutcome: {
            ...shotCtx,
            distanceM: Math.round(shotDistanceM),
            runs: 0,
            isWicket: true,
            dismissalType: 'caught',
            caughtBy: 'Bowler',
            catcherRole: 'Bowler',
            isCaughtBehind: false,
            isCaughtAndBowled: true,
            isSlipCatch: false,
            catchZone: 'bowler',
            isDivingCatch,
            bowlerCelebration: caughtCelebration,
            wicketReplay: caughtReplay,
          },
          drama: {
            ...caughtDrama,
            crowdMood: 'sad',
          },
        });
      }
      // Sharp reflex c & b chance spilled — ball deflects off bowler's fingertips
      events.push({
        type: 'catch_dropped',
        fielderRole: 'Bowler',
        catchZone: 'bowler',
        x: round2(x),
        y: round2(y),
        z: round2(z),
      });
      cur = {
        ...cur,
        rngState: rngCtx.seed,
        fielding: { ...cur.fielding, catchDroppedThisBall: true },
      };
      nextBall.vx *= 0.48;
      nextBall.vz *= 0.48;
      nextBall.vy = 1.15;
    }

    // B. Check Catch on the full (Slips, Inner Ring, Outfield, Boundary) -> catching (0.38s) -> celebrate (0.45s) -> ball_result
    // Honest airborne catch physics:
    // - Ball height MUST be within realistic human jump/dive reach (<= MAX_AIRBORNE_CATCH_HEIGHT_M = 2.35m).
    // - On lofted / deep shots carrying toward the boundary, an inner-circle fielder (~24-32m) CANNOT pluck a rising/high
    //   ball flying 50-66m deep; only a fielder whose continuous running (x, z) reaches the ball's landing zone while
    //   y <= 2.35m and descending can catch it!
    const minCatchElapsed = shotCtx.isEdge ? 0.06 : 0.22;
    const remLandingDisc = Math.max(0, vy * vy + 2 * GRAVITY_MPS2 * Math.max(0, y - BALL_RADIUS_M));
    const tToGround = (vy + Math.sqrt(remLandingDisc)) / GRAVITY_MPS2;
    const dragCarryScale = clamp(Math.exp(-0.5 * AIR_DRAG_COEFF * tToGround), 0.72, 1.0);
    const projLandX = x + vx * tToGround * dragCarryScale;
    const projLandZ = z + vz * tToGround * dragCarryScale;
    const projCarryFromBatM = Math.hypot(projLandX, projLandZ - BAT_CONTACT_Z);
    const isLoftedOrDeepTrajectory = !shotCtx.isEdge
      && (Boolean(shotCtx.loft) || (Number(shotCtx.launchAngleDeg) || 0) >= 15 || projCarryFromBatM >= 46);

    if (
      !hasBouncedInPlay
      && !cur.fielding?.catchDroppedThisBall
      && elapsed >= minCatchElapsed
      && y >= 0.25
      && y <= MAX_AIRBORNE_CATCH_HEIGHT_M
      && (isLoftedOrDeepTrajectory ? vy <= 0.35 : vy < 2.2)
    ) {
      const catchRadius = (shotCtx.isEdge || shotCtx.timingGrade === 'early' || shotCtx.timingGrade === 'late')
        ? 2.25
        : shotCtx.timingGrade === 'good' && shotCtx.loft
          ? (shotCtx.isHighCatchRisk ? 2.45 : 2.2)
          : shotCtx.timingGrade === 'good'
            ? 1.7
            : 0.95;
      const catcher = nextFielders.find((f) => {
        const fielderIsSlip = isSlipRole(f.role);
        const effectiveRadius = fielderIsSlip && shotCtx.isEdge
          ? 1.28
          : catchRadius;
        const distToSegment = fielderIsSlip && shotCtx.isEdge
          ? pointToSegmentDist2D(prevBallX, prevBallZ, x, z, f.x, f.z)
          : Math.hypot(f.x - x, f.z - z);
        if (distToSegment > effectiveRadius) return false;
        // Prevent inner-circle / mid-flight catches on shots carrying well beyond the fielder toward the boundary
        if (!fielderIsSlip && !shotCtx.isEdge) {
          const distToLandingZone = Math.hypot(f.x - projLandX, f.z - projLandZ);
          const fielderDistFromBat = Math.hypot(f.x, f.z - BAT_CONTACT_Z);
          if (isLoftedOrDeepTrajectory && distToLandingZone > 6.5) {
            return false;
          }
          if (projCarryFromBatM >= 46 && fielderDistFromBat <= 36 && distToLandingZone > 7.5) {
            return false;
          }
        }
        // Fine edges projected into the wicketkeeper's primary glove corridor carry to the keeper
        if (
          fielderIsSlip
          && shotCtx.isEdge
          && vz > 1.0
          && z < nextKeeper.z
        ) {
          const tToKeeper = clamp((nextKeeper.z - 0.35 - z) / vz, 0, 0.45);
          const projKeeperX = x + vx * tToKeeper;
          if (
            Math.abs(projKeeperX) <= 1.52
            && Math.abs(projKeeperX - nextKeeper.x) <= Math.abs(projKeeperX - f.x) + 0.15
          ) {
            return false;
          }
        }
        return true;
      });
      if (catcher) {
        const catchDist = isSlipRole(catcher.role) && shotCtx.isEdge
          ? pointToSegmentDist2D(prevBallX, prevBallZ, x, z, catcher.x, catcher.z)
          : Math.hypot(catcher.x - x, catcher.z - z);
        const effectiveCatchRadius = isSlipRole(catcher.role) && shotCtx.isEdge
          ? 1.28
          : catchRadius;
        const isDivingCatch = catchDist >= effectiveCatchRadius * 0.55
          || ((shotCtx.exitSpeedKmh || 0) >= 92 && catchDist >= effectiveCatchRadius * 0.35);
        const isSlipCatch = isSlipRole(catcher.role);
        const catcherRadial = Math.hypot(catcher.homeX, catcher.homeZ);
        const catchZone = isSlipCatch
          ? 'slip'
          : catcherRadial >= 48
            ? 'boundary'
            : catcherRadial >= INNER_CIRCLE_RADIUS_M
              ? 'outfield'
              : 'inner_ring';
        const baseCatchProb = isDivingCatch
          ? 0.78
          : isSlipCatch
            ? 0.9
            : 0.96;
        const catchProb = clamp(baseCatchProb * catchProbScale, 0.48, 0.995);
        if (isDivingCatch && catchProbScale < 0.95 && drawRand(rngCtx, rng) >= catchProb) {
          events.push({
            type: 'catch_dropped',
            fielderRole: catcher.role,
            catchZone,
            x: round2(x),
            y: round2(y),
            z: round2(z),
          });
          cur = {
            ...cur,
            rngState: rngCtx.seed,
            fielding: { ...cur.fielding, catchDroppedThisBall: true },
          };
          nextBall.vx *= 0.48;
          nextBall.vz *= 0.48;
          nextBall.vy = 1.25;
        } else {
          const caughtDrama = ensureDramaState(cur);
          const caughtCelebration = selectBowlerCelebration({
            dismissalType: 'caught',
            bowlerStyle: cur.delivery?.bowlerStyle || 'swing',
            wicketStreak: (caughtDrama.wicketStreak || 0) + 1,
            ballsBowled: cur.ballsBowled + 1,
            isDivingCatch,
            isCloseChase: Boolean(caughtDrama.closeChase || (cur.requiredRunRate || 0) >= 9),
          });
          const catchFacing = isDivingCatch && catchDist > 0.1
            ? Math.atan2(x - catcher.x, z - catcher.z)
            : Math.atan2(-catcher.x, BAT_CONTACT_Z - catcher.z);
          const caughtBall = {
            ...nextBall,
            x: catcher.x + Math.sin(catchFacing) * (isDivingCatch ? 0.52 : 0.22),
            y: isDivingCatch ? 0.75 : 1.6,
            z: catcher.z + Math.cos(catchFacing) * (isDivingCatch ? 0.52 : 0.22),
            vx: 0,
            vy: 0,
            vz: 0,
          };
          const catchFielders = nextFielders.map((f) => (
            f.id === catcher.id
              ? {
                ...f,
                vx: 0,
                vz: 0,
                speedMps: 0,
                isChasing: false,
                facingRad: catchFacing,
                action: isDivingCatch ? 'dive_catch' : 'catch',
                actionProgress: 0,
              }
              : stepNonActiveFielder(f, catcher.x, catcher.z, dt)
          ));
          const caughtReplay = cur.guidedPractice?.active
            ? null
            : buildWicketReplay({
              dismissalType: 'caught',
              bowlerCelebration: caughtCelebration,
              buffer: replayBuffer,
              state: {
                ...cur,
                bowler: nextBowler,
                keeper: nextKeeper,
                fielders: catchFielders,
                fielding: { ...cur.fielding, phase: 'catching', activeFielderId: catcher.id, isDivingCatch },
                ball: caughtBall,
                ballInPlayElapsedSec: elapsed,
              },
              simTimeSec: RUNUP_DURATION_SEC + (cur.delivery?.flightElapsedSec || 0) + elapsed,
              focusPoint: { x: round3(caughtBall.x), y: round3(caughtBall.y), z: round3(caughtBall.z) },
              caughtBy: catcher.role,
              catcherFielderId: catcher.id,
              isCaughtBehind: false,
              isSlipCatch,
              isDivingCatch,
            });
          events.push({
            type: 'wicket_caught',
            fielderRole: catcher.role,
            shotName: shotCtx.shotName,
            contactType: shotCtx.contactType || 'middle',
            distanceM: Math.round(shotDistanceM),
            wickets: cur.wickets + 1,
            maxWickets: cur.maxWickets,
            isDivingCatch,
            isCaughtBehind: false,
            isSlipCatch,
            catchZone,
            bowlerCelebration: caughtCelebration,
            wicketReplay: caughtReplay,
          });
          const celebratingBowler = cur.guidedPractice?.active
            ? nextBowler
            : startBowlerCelebrationRun(nextBowler, caughtCelebration, {
              handedness: cur.activeBatterHandedness || 'RHB',
              catcherX: catcher.x,
              catcherZ: catcher.z,
            });
          return withReflex({
            ...cur,
            rngState: rngCtx.seed,
            ballInPlayElapsedSec: elapsed,
            bowler: celebratingBowler,
            bowlerCelebration: caughtCelebration,
            wicketReplay: caughtReplay,
            wicketSequence: caughtReplay ? buildWicketSequenceFromReplay(caughtReplay) : null,
            replayBuffer,
            replaySampleTimerSec,
            ball: caughtBall,
            keeper: nextKeeper,
            fielders: catchFielders,
            hawkEyeShot,
            fielding: {
              phase: 'catching',
              activeFielderId: catcher.id,
              phaseElapsedSec: 0,
              isDivingCatch,
              interceptPos: { x: round2(catcher.x), z: round2(catcher.z) },
              throwFrom: null,
              throwTo: null,
              throwDurationSec: 0,
              throwProgress: 0,
            },
            pendingFieldingOutcome: {
              ...shotCtx,
              distanceM: Math.round(shotDistanceM),
              runs: 0,
              isWicket: true,
              dismissalType: 'caught',
              caughtBy: catcher.role,
              isCaughtBehind: false,
              isSlipCatch,
              catchZone,
              isDivingCatch,
              bowlerCelebration: caughtCelebration,
              wicketReplay: caughtReplay,
            },
            drama: {
              ...caughtDrama,
              crowdMood: 'sad',
            },
          });
        }
      }
    }

    // C. Check Ground Fielding Intercept (Bowler + 9 Fielders) or Ball Stopping -> pickup -> throw_windup -> throw_flight -> returned
    // Honest continuous pursuit: a fielder (or the bowler off his own bowling!) can ONLY pick up the ball when their
    // continuous physical running path brings their actual (x, z) within reach of the ball — NEVER phantom-snapping into a gap!
    // On blistering 110+ km/h perfect straight drives, the bowler only stops shots dead at his body (<= 0.42m);
    // on soft/medium drives, mistimed straight hits & defensive pushes, the bowler actively intercepts within 1.85m!
    const bowlerGroundDist = Math.min(bowlerSegDist, bowlerDirectDist);
    const bowlerGroundReach = isBlisteringPerfectDrive && horizSpeed > 16
      ? 0
      : horizSpeed > 18
        ? 0.85
        : BOWLER_GROUND_STOP_REACH_M;
    const bowlerCanGroundStop = hasBouncedInPlay
      && y <= 1.25
      && elapsed >= Math.max(0.12, fielderReactionSec)
      && bowlerGroundDist <= bowlerGroundReach;
    const bowlerGroundDescriptor = bowlerCanGroundStop
      ? {
        id: 'bowler',
        role: 'Bowler',
        x: nextBowler.x,
        z: nextBowler.z,
        vx: nextBowler.vx,
        vz: nextBowler.vz,
        facingRad: nextBowler.facingRad,
        isDiveStop: horizSpeed >= 9.0 && bowlerGroundDist >= 0.65,
        diveDir: x > nextBowler.x + 0.05 ? 1 : x < nextBowler.x - 0.05 ? -1 : 0,
      }
      : null;

    const groundFielder = bowlerGroundDescriptor
      || (hasBouncedInPlay && y <= 1.2
        ? nextFielders.find((f) => Math.hypot(f.x - x, f.z - z) <= 1.85)
        : null);

    const bowlerClosestStopped = ballStoppedOnGrass
      && bowlerDirectDist <= 2.2
      && bowlerDirectDist <= Math.hypot(leadFielder.x - x, leadFielder.z - z);

    if (
      groundFielder
      || bowlerClosestStopped
      || (ballStoppedOnGrass && Math.hypot(leadFielder.x - x, leadFielder.z - z) <= 2.2)
      || (ballStoppedOnGrass && elapsed >= MAX_BALL_IN_PLAY_SEC)
    ) {
      const activeFielder = groundFielder || (
        bowlerClosestStopped
          ? {
            id: 'bowler',
            role: 'Bowler',
            x: nextBowler.x,
            z: nextBowler.z,
            vx: nextBowler.vx,
            vz: nextBowler.vz,
            facingRad: nextBowler.facingRad,
            isDiveStop: false,
            diveDir: 0,
          }
          : leadFielder
      );
      const pickupState = startGroundPickup(
        { ...cur, bowler: nextBowler, keeper: nextKeeper },
        nextBall,
        nextFielders,
        activeFielder,
        shotCtx,
        elapsed,
        hawkEyeShot
      );
      return withReflex(pickupState);
    }

    cur = {
      ...cur,
      ballInPlayElapsedSec: elapsed,
      hawkEyeSampleTimerSec: nextSampleTimer >= 0.04 ? 0 : nextSampleTimer,
      bowler: nextBowler,
      ball: nextBall,
      keeper: nextKeeper,
      fielders: nextFielders,
      fielding: {
        ...createInitialFieldingState(),
        phase: 'chase',
        activeFielderId: leadFielder.id,
        phaseElapsedSec: elapsed,
        interceptPos: { x: round2(x), z: round2(z) },
        catchDroppedThisBall: Boolean(cur.fielding?.catchDroppedThisBall),
      },
      hawkEyeShot,
      replayBuffer,
      replaySampleTimerSec,
    };
    return withReflex(cur);
  }

  // 5A. DRS PROMPT COUNTDOWN → AUTO-DECLINE ON TIMEOUT
  if (cur.phase === 'drs_prompt') {
    const nextCountdown = decTimer(cur.drs?.countdownSec ?? DRS_PROMPT_DURATION_SEC, rawDt);
    if (nextCountdown <= 0) {
      return withReflex(finalizeDeclinedDrs(cur, events));
    }
    const promptTimer = cur.phaseTimerSec + dt;
    return withReflex({
      ...cur,
      phaseTimerSec: promptTimer,
      broadcastLed: evaluateBroadcastLedState({
        event: 'out',
        elapsedSec: promptTimer,
        durationSec: DRS_PROMPT_DURATION_SEC,
        verdictLabel: 'OUT',
        subLabel: 'LBW · REVIEW AVAILABLE',
        mode: 'perimeter_only',
      }),
      drs: {
        ...cur.drs,
        pending: true,
        countdownSec: nextCountdown,
      },
    });
  }

  // 5B. DRS REVIEW HAWK-EYE VERDICT → RESTORE BATTER OR FINALIZE LBW
  if (cur.phase === 'drs_review') {
    const timer = cur.phaseTimerSec + dt;
    if (timer >= DRS_REVIEW_DURATION_SEC) {
      return { state: resolveDrsReviewOutcome(cur, events, rng), events };
    }
    const review = cur.drs?.activeReview || null;
    const drsEvent = review?.overturned || review?.verdict === 'NOT OUT' ? 'not_out' : 'out';
    return withReflex({
      ...cur,
      phaseTimerSec: timer,
      broadcastLed: evaluateBroadcastLedState({
        event: drsEvent,
        elapsedSec: timer,
        durationSec: DRS_REVIEW_DURATION_SEC,
        verdictLabel: drsEvent === 'not_out' ? 'NOT OUT' : 'OUT',
        subLabel: review?.summaryText || 'HAWK-EYE REVIEW',
        pendingSubLabel: review ? `PITCHING ${review.pitching} · IMPACT ${review.impact}` : 'HAWK-EYE BALL TRACKING',
        mode: 'drs',
      }),
    });
  }

  // 5. BOWLED / LBW DRAMATIC SHATTER BEAT → BALL RESULT
  if (cur.phase === 'bowled' || cur.phase === 'lbw') {
    const timer = cur.phaseTimerSec + dt;
    const ballDt = cur.phase === 'bowled'
      ? dt * computeGlorySlowMoFactor(cur.phaseTimerSec, 0.55, 0.24, 0.65)
      : dt;
    // Let ball trickle slightly behind stumps (in slow-mo during bowled shatter)
    const ball = {
      ...cur.ball,
      x: cur.ball.x + cur.ball.vx * ballDt,
      y: Math.max(BALL_RADIUS_M, cur.ball.y + cur.ball.vy * ballDt),
      z: cur.ball.z + cur.ball.vz * ballDt,
      vy: cur.ball.y > BALL_RADIUS_M ? cur.ball.vy - GRAVITY_MPS2 * ballDt : 0,
    };
    const appealP = round2(clamp(timer / WICKET_DRAMATIC_BEAT_SEC, 0, 1));
    const keeper = {
      ...cur.keeper,
      y: 0,
      z: round2(Math.max(BATTER_STUMPS_Z + 0.85, cur.keeper.homeZ - 0.55 * appealP)),
      gloveY: round2(1.45 + 0.35 * appealP),
      action: 'appeal',
      actionProgress: appealP,
      facingRad: Math.PI,
    };
    const nextBowler = stepBowlerFollowthrough(cur.bowler, dt);
    const celebStep = !cur.guidedPractice?.active
      ? stepTeamCelebrationConvergence(
        { ...cur, bowler: nextBowler, keeper },
        dt,
        clamp(timer / (WICKET_DRAMATIC_BEAT_SEC + WICKET_LIVE_CELEBRATION_DURATION_SEC), 0, 0.35)
      )
      : null;
    const convergedFielders = celebStep ? celebStep.fielders : cur.fielders;
    // Keep keeper in authentic 'appeal' pose during the 1.15s bowled/lbw dramatic beat;
    // once ball_result (live_celebration) begins, keeper sprints in to join the team huddle!
    const convergedKeeper = keeper;
    const nextWalkOff = celebStep ? celebStep.dismissedBatterWalkOff : (cur.dismissedBatterWalkOff || null);
    const nextTeamCeleb = celebStep ? celebStep.teamCelebration : (cur.teamCelebration || null);
    const nextReplaySample = (cur.replaySampleTimerSec || 0) + dt;
    const shouldSampleReplay = Boolean(cur.wicketReplay)
      && cur.wicketReplay.stage === 'live_celebration'
      && nextReplaySample >= WICKET_REPLAY_SAMPLE_INTERVAL_SEC;
    const baseWicketReplay = cur.wicketReplay
      ? { ...cur.wicketReplay, dismissedBatterWalkOff: nextWalkOff }
      : null;
    const appendedShatterFrames = shouldSampleReplay && baseWicketReplay
      ? appendWicketReplayFrame(
        baseWicketReplay.frames,
        { ...cur, ball, keeper, phaseTimerSec: timer },
        RUNUP_DURATION_SEC + (cur.delivery?.flightElapsedSec || 0) + timer,
        cur.phase
      )
      : null;
    const shatterMeta = appendedShatterFrames ? computeReplayFramesMeta(appendedShatterFrames) : null;
    const nextWicketReplay = appendedShatterFrames && baseWicketReplay
      ? {
        ...baseWicketReplay,
        frames: appendedShatterFrames,
        durationSec: shatterMeta.durationSec,
        impactFrameIndex: shatterMeta.impactFrameIndex,
        impactNormalizedProgress: shatterMeta.impactNormalizedProgress,
      }
      : baseWicketReplay;
    const nextWicketSequence = nextWicketReplay ? buildWicketSequenceFromReplay(nextWicketReplay) : cur.wicketSequence;
    const nextReplayTimer = shouldSampleReplay ? 0 : nextReplaySample;
    const dismissalTag = cur.phase === 'bowled' ? 'BOWLED' : 'LBW';
    if (timer >= WICKET_DRAMATIC_BEAT_SEC) {
      cur = {
        ...cur,
        phase: 'ball_result',
        phaseTimerSec: 0,
        ball,
        keeper: convergedKeeper,
        fielders: convergedFielders,
        bowler: nextBowler,
        wicketReplay: nextWicketReplay,
        wicketSequence: nextWicketSequence,
        broadcastLed: cur.guidedPractice?.active
          ? createInactiveBroadcastLed()
          : evaluateBroadcastLedState({
            event: 'out',
            elapsedSec: 0,
            durationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
            verdictLabel: 'OUT',
            subLabel: `${dismissalTag} · ${(nextWicketReplay?.dismissedBatter?.shortName || 'BATTER').toUpperCase()}`,
            pendingSubLabel: `${dismissalTag} · THIRD UMPIRE`,
            mode: 'decision',
          }),
        dismissedBatterWalkOff: nextWalkOff,
        teamCelebration: nextTeamCeleb,
        replaySampleTimerSec: nextReplayTimer,
      };
    } else {
      cur = {
        ...cur,
        phaseTimerSec: timer,
        ball,
        keeper: convergedKeeper,
        fielders: convergedFielders,
        bowler: nextBowler,
        wicketReplay: nextWicketReplay,
        wicketSequence: nextWicketSequence,
        broadcastLed: cur.guidedPractice?.active
          ? createInactiveBroadcastLed()
          : evaluateBroadcastLedState({
            event: 'out',
            elapsedSec: timer,
            durationSec: WICKET_DRAMATIC_BEAT_SEC,
            verdictLabel: 'OUT',
            subLabel: dismissalTag,
            mode: 'perimeter_only',
          }),
        dismissedBatterWalkOff: nextWalkOff,
        teamCelebration: nextTeamCeleb,
        replaySampleTimerSec: nextReplayTimer,
      };
    }
    return withReflex(cur);
  }

  // 6. BALL RESULT REPLAY BEAT → MATCH END OR NEXT DELIVERY
  if (cur.phase === 'ball_result') {
    const timer = cur.phaseTimerSec + dt;
    const bannerKind = cur.ballBanner?.kind;
    const hasWicketSequence = !cur.guidedPractice?.active && Boolean(cur.wicketReplay && cur.lastShot?.isWicket);
    const isSixResult = bannerKind === 'six' || Boolean(cur.lastShot?.isSix);
    const isFourResult = !isSixResult && (bannerKind === 'four' || Boolean(cur.lastShot?.isBoundary4));
    const isCelebration = isSixResult
      || isFourResult
      || bannerKind === 'wicket'
      || Boolean(
        cur.lastShot?.isWicket
        || cur.drama?.milestoneActive
      );
    const isSnappy = bannerKind === 'runs'
      || bannerKind === 'dot'
      || Boolean(cur.lastShot && !isCelebration);
    const resultDuration = hasWicketSequence
      ? (Number(cur.wicketReplay?.totalDurationSec) || WICKET_BALL_RESULT_DURATION_SEC)
      : isSixResult
        ? BALL_RESULT_SIX_DURATION_SEC
        : isFourResult
          ? BALL_RESULT_FOUR_DURATION_SEC
          : isCelebration
            ? BALL_RESULT_CELEBRATION_DURATION_SEC
            : isSnappy
              ? BALL_RESULT_SNAPPY_DURATION_SEC
              : BALL_RESULT_DURATION_SEC;

    if (timer >= resultDuration) {
      if (cur.guidedPractice?.active) {
        return { state: resolveGuidedPracticeBall(cur, events, rng), events };
      }
      const resolved = checkPostBallMatchResolution(cur, events);
      if (resolved) {
        return { state: resolved, events };
      }
      const nextReady = prepareNextDelivery(cur, rng, { enableWalkIn: hasWicketSequence });
      if (nextReady.batterWalkIn?.active) {
        events.push({
          type: 'batter_walk_in',
          incomingBatter: nextReady.batterWalkIn.incomingBatter,
          dismissedBatter: nextReady.batterWalkIn.dismissedBatter,
          durationSec: nextReady.batterWalkIn.durationSec,
        });
      }
      return { state: nextReady, events: enrichEvents(events, nextReady) };
    }
    const prevReplayStage = cur.wicketReplay?.stage || null;
    const nextWicketReplay = cur.wicketReplay
      ? advanceWicketReplayStage(cur.wicketReplay, timer)
      : null;
    const nextWicketSequence = nextWicketReplay
      ? buildWicketSequenceFromReplay(nextWicketReplay)
      : null;
    if (nextWicketReplay && nextWicketReplay.stage !== prevReplayStage) {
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
      } else if (nextWicketReplay.stage === 'live_celebration' || nextWicketReplay.stage === 'bowler_celebration') {
        events.push({
          type: 'bowler_celebration',
          celebration: nextWicketReplay.bowlerCelebration || cur.bowlerCelebration || 'fist_pump',
          bowlerCelebration: nextWicketReplay.bowlerCelebration || cur.bowlerCelebration || 'fist_pump',
          bowlerName: nextWicketReplay.bowlerName || cur.delivery?.bowlerShortName || cur.activeBowler?.shortName || 'Bowler',
        });
      }
    } else if (
      nextWicketReplay
      && cur.phaseTimerSec === 0
      && nextWicketReplay.stage === 'live_celebration'
    ) {
      events.push({
        type: 'bowler_celebration',
        celebration: nextWicketReplay.bowlerCelebration || cur.bowlerCelebration || 'fist_pump',
        bowlerCelebration: nextWicketReplay.bowlerCelebration || cur.bowlerCelebration || 'fist_pump',
        bowlerName: nextWicketReplay.bowlerName || cur.delivery?.bowlerShortName || cur.activeBowler?.shortName || 'Bowler',
      });
    }
    const isLiveTeamCeleb = Boolean(nextWicketReplay && nextWicketReplay.stage === 'live_celebration');
    const batterX = Number(cur.bat?.creaseOffsetX) || 0;
    const prevBowlerCelebTimer = Number(cur.bowler?.celebrationTimerSec) || 0;
    const isReturnThrowFromOutfielder = Boolean(
      cur.fielding?.returnThrow?.active
      && cur.fielding.returnThrow.fielderId !== 'bowler'
      && cur.fielding.returnThrow.fielderId !== 'keeper'
    );
    const nextBowler = prevBowlerCelebTimer > 0
      ? stepBowlerFollowthrough(cur.bowler, dt, { batterX })
      : isReturnThrowFromOutfielder
        ? stepBowlerBackupStumps(
          cur.bowler,
          cur.ball?.x ?? cur.fielding.returnThrow.from?.x ?? 0,
          cur.ball?.z ?? cur.fielding.returnThrow.from?.z ?? 0,
          dt
        )
        : stepBowlerJogToMark(cur.bowler, dt, batterX, cur.delivery?.bowlerX ?? cur.bowler?.homeMarkX ?? 0.34);
    let nextFielders;
    let nextKeeper = cur.keeper;
    let nextWalkOff = null;
    let nextTeamCeleb = null;
    if (isLiveTeamCeleb) {
      const celebStep = stepTeamCelebrationConvergence(
        {
          ...cur,
          bowler: nextBowler,
          wicketReplay: nextWicketReplay,
        },
        dt,
        nextWicketReplay.stageProgress || 0
      );
      nextFielders = celebStep.fielders;
      nextKeeper = celebStep.keeper;
      nextWalkOff = celebStep.dismissedBatterWalkOff;
      nextTeamCeleb = celebStep.teamCelebration;
    } else {
      nextFielders = stepFieldersJogBack(cur.fielders, dt, batterX);
      nextKeeper = stepKeeperReturnHome(cur.keeper, cur.delivery, dt, 0);
    }

    const returnStep = stepBallReturnToKeeper(
      { ...cur, keeper: nextKeeper },
      dt,
      events
    );
    const finalReplay = nextWicketReplay
      ? { ...nextWicketReplay, dismissedBatterWalkOff: nextWalkOff }
      : null;
    const finalSequence = finalReplay
      ? buildWicketSequenceFromReplay(finalReplay)
      : null;

    let nextBroadcastLed = createInactiveBroadcastLed();
    if (hasWicketSequence && finalReplay) {
      const dismissalTitle = finalReplay.isCaughtAndBowled
        ? 'CAUGHT AND BOWLED'
        : finalReplay.isCaughtBehind
          ? 'CAUGHT BEHIND'
          : String(finalReplay.dismissalType || 'OUT').toUpperCase();
      const dismissedName = String(finalReplay.dismissedBatter?.shortName || finalReplay.dismissedBatter?.name || 'BATTER').toUpperCase();
      if (finalReplay.stage === 'live_celebration') {
        nextBroadcastLed = evaluateBroadcastLedState({
          event: 'out',
          elapsedSec: finalReplay.stageElapsedSec,
          durationSec: finalReplay.stageDurationSec || WICKET_LIVE_CELEBRATION_DURATION_SEC,
          verdictLabel: 'OUT',
          subLabel: `${dismissalTitle} · ${dismissedName}`,
          pendingSubLabel: `${dismissalTitle} · THIRD UMPIRE`,
          mode: 'decision',
        });
      } else {
        nextBroadcastLed = evaluateBroadcastLedState({
          event: 'out',
          elapsedSec: finalReplay.stageElapsedSec,
          durationSec: finalReplay.stageDurationSec || WICKET_DELIVERY_REPLAY_DURATION_SEC,
          verdictLabel: 'OUT',
          subLabel: `REPLAY · ${dismissalTitle}`,
          mode: 'perimeter_only',
        });
      }
    } else if (isSixResult) {
      const shotLabel = String(cur.lastShot?.shotName || 'MAXIMUM').toUpperCase();
      const distLabel = Math.round(Number(cur.lastShot?.distanceM) || 0);
      nextBroadcastLed = evaluateBroadcastLedState({
        event: 'six',
        elapsedSec: timer,
        durationSec: BALL_RESULT_SIX_DURATION_SEC,
        verdictLabel: 'SIX',
        subLabel: distLabel > 0 ? `${shotLabel} · ${distLabel}M` : shotLabel,
        mode: 'standard',
      });
    } else if (isFourResult) {
      const shotLabel = String(cur.lastShot?.shotName || 'BOUNDARY').toUpperCase();
      const distLabel = Math.round(Number(cur.lastShot?.distanceM) || 0);
      nextBroadcastLed = evaluateBroadcastLedState({
        event: 'four',
        elapsedSec: timer,
        durationSec: BALL_RESULT_FOUR_DURATION_SEC,
        verdictLabel: 'FOUR',
        subLabel: distLabel > 0 ? `${shotLabel} · ${distLabel}M` : shotLabel,
        mode: 'standard',
      });
    }

    cur = {
      ...cur,
      phaseTimerSec: timer,
      ball: returnStep.ball,
      keeper: returnStep.keeper,
      fielding: returnStep.fielding,
      wicketReplay: finalReplay,
      wicketSequence: finalSequence,
      broadcastLed: nextBroadcastLed,
      dismissedBatterWalkOff: nextWalkOff,
      teamCelebration: nextTeamCeleb,
      bowler: nextBowler,
      fielders: nextFielders,
      fieldReadiness: evaluateFieldReadiness(nextFielders, batterX, nextBowler),
    };
    return withReflex(cur);
  }

  return { state: cur, events };
}
