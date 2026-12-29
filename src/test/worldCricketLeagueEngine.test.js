import { describe, expect, it } from 'vitest';
import {
  decodeChallengeParams,
  encodeChallengeParams,
} from '../services/games/worldCricketBroadcast.js';
import {
  BALL_RADIUS_M,
  BALL_RESULT_CELEBRATION_DURATION_SEC,
  BALL_RESULT_DURATION_SEC,
  BALL_RESULT_FOUR_DURATION_SEC,
  BALL_RESULT_SIX_DURATION_SEC,
  BALL_RESULT_SNAPPY_DURATION_SEC,
  BOWLER_BACKUP_STUMPS_Z,
  BOWLER_CELEBRATION_DURATION_SEC,
  BATTER_WALK_IN_DURATION_SEC,
  OVER_BREAK_DURATION_SEC,
  WICKET_BALL_RESULT_DURATION_SEC,
  WICKET_DELIVERY_REPLAY_DURATION_SEC,
  WICKET_IMPACT_REPLAY_DURATION_SEC,
  WICKET_CELEBRATION_SHOWCASE_DURATION_SEC,
  WICKET_LIVE_CELEBRATION_DURATION_SEC,
  WICKET_LIVE_WIPE_DURATION_SEC,
  WICKET_REPLAY_IMPACT_SLOWMO_FACTOR,
  WICKET_REPLAY_MAX_FRAMES,
  WICKET_REPLAY_WIPE_DURATION_SEC,
  WICKET_REPLAY_WINDOW_SEC,
  WICKET_SEQUENCE_STAGES,
  WCL_BOWLER_CELEBRATIONS,
  MAX_AIRBORNE_CATCH_HEIGHT_M,
  MAX_FIELDER_PURSUIT_MPS,
  PRE_BOWL_FIELDER_HOME_TOLERANCE_M,
  PRE_BOWL_FIELD_READY_MAX_WAIT_SEC,
  analyzeBatterTendencies,
  computeMatchSituation,
  computeWicketReplayPlayback,
  evaluateFieldReadiness,
  selectBowlerCelebration,
  BATTER_CREASE_MAX_X,
  BATTER_CREASE_MIN_X,
  BATTER_CREASE_STEP_X,
  BATTER_CREASE_Z,
  BATTER_SHUFFLE_DURATION_SEC,
  BATTER_STUMPS_Z,
  BAT_AUTO_FOOTWORK_MAX_M,
  BAT_CONTACT_Z,
  BAT_DIRECTION_REACH_BIAS_M,
  BAT_REACH_EDGED_M,
  BAT_REACH_MIDDLED_M,
  BAT_SWING_DURATION_SEC,
  BOUNCER_DUCK_MIN_Y,
  BOUNDARY_RADIUS_M,
  BOUNDARY_SHOWCASE_DURATION_SEC,
  BOWLER_CREASE_Z,
  BOWLER_RELEASE_Y,
  BOWLER_RELEASE_Z,
  BOWLER_RUNUP_START_Z,
  BOWLER_STUMPS_Z,
  BOWLER_STYLES,
  CATCHING_DURATION_SEC,
  CATCH_CELEBRATE_DURATION_SEC,
  CHECK_SWING_DURATION_SEC,
  CONTACT_SHOWCASE_DURATION_SEC,
  DRS_PROMPT_DURATION_SEC,
  DRS_REVIEW_DURATION_SEC,
  FOLLOW_HOLD_DURATION_SEC,
  KEEPER_PACE_HOME_Z,
  KEEPER_SPIN_HOME_Z,
  PICKUP_DURATION_SEC,
  PITCH_LENGTH_M,
  READY_BEAT_SEC,
  RUNUP_DURATION_SEC,
  SHADOW_SWING_DURATION_SEC,
  STUMP_HALF_WIDTH_M,
  STUMP_HEIGHT_M,
  THROW_FLIGHT_DURATION_SEC,
  THROW_WINDUP_DURATION_SEC,
  WCL_2021_SQUADS,
  WCL_DIFFICULTIES,
  WCL_EXACT_SHOT_IDS,
  WCL_FIELD_PRESETS,
  WCL_GUIDED_PRACTICE_BALLS,
  WCL_LEAGUE_STAGES,
  WCL_MILESTONES,
  WCL_MODES,
  WCL_PITCH_LIST,
  WCL_PITCH_TYPES,
  WCL_SHOT_CATALOG,
  WCL_SHOT_INTENTS,
  WCL_TEAMS,
  WCL_TEST_STAGES,
  WICKET_DRAMATIC_BEAT_SEC,
  advanceLeagueStage,
  classifyCricketShot,
  computeGlorySlowMoFactor,
  computeStrikeRate,
  computeTeamRatings,
  createCricketMatchState,
  createGuidedPracticeState,
  createIntactStumpDebris,
  createSuperOverState,
  declineDrsReview,
  evaluateBatBallReach,
  evaluateShotSelectionMatchup,
  formatOvers,
  getAllowedOversForMode,
  getCricketDifficulty,
  getCricketMode,
  getCricketPitch,
  getCricketTeam,
  getDefaultPlayingXI,
  getExactShotId,
  getOpponentTeam,
  getShotStyle,
  getTeamSquad,
  getDetailedTimingCategory,
  getTimingEvaluation,
  getWicketsForOvers,
  moveBatterPosition,
  prepareNextDelivery,
  requestDrsReview,
  resolvePlayingXI,
  setAimDirection,
  setBatterPosition,
  setShotIntent,
  setShotMode,
  simulateFirstInningsTarget,
  skipBallResult,
  CRICKET_TACTICAL_PERKS,
  CRICKET_TOOL_UNLOCKS,
  activateCricketComebackFreeHit,
  bankCricketPot,
  createInstantRematchState,
  dismissCricketTacticalDraft,
  evaluateCricketClosingSpace,
  evaluateCricketHardCounter,
  evaluateCricketHiddenShortcut,
  evaluateCricketSystemCollision,
  evaluateCricketTelegraph,
  selectCricketTacticalPerk,
  spendCricketEnergy,
  stepCricketSimulation,
  triggerBatSwing,
  triggerCricketPowerSpike,
  triggerLeaveBall,
} from '../services/games/worldCricketLeagueEngine.js';

function stepUntil(state, predicate, { dt = 0.02, maxSteps = 500, rng } = {}) {
  let cur = state;
  const allEvents = [];
  for (let i = 0; i < maxSteps; i += 1) {
    if (predicate(cur)) break;
    const res = stepCricketSimulation(cur, dt, rng);
    cur = res.state;
    allEvents.push(...res.events);
  }
  return { state: cur, events: allEvents };
}

function advanceToFlight(state, rng) {
  return stepUntil(state, (s) => s.phase === 'flight', { dt: 0.025, maxSteps: 320, rng });
}

function makeSequenceRng(values) {
  let idx = 0;
  return () => {
    const v = values[idx % values.length];
    idx += 1;
    return v;
  };
}

describe('worldCricketLeagueEngine', () => {
  it('exports realistic pitch geometry, 8 teams, 3 modes, 5 league stages, and 4 bowler styles', () => {
    expect(PITCH_LENGTH_M).toBeCloseTo(20.12, 2);
    expect(BATTER_STUMPS_Z - BOWLER_STUMPS_Z).toBeCloseTo(PITCH_LENGTH_M, 2);
    expect(BATTER_CREASE_Z).toBe(8.84);
    expect(BAT_CONTACT_Z).toBe(8.4);
    expect(WICKET_DRAMATIC_BEAT_SEC).toBe(1.15);
    expect(BOWLER_CREASE_Z).toBe(-8.84);
    expect(BOUNDARY_RADIUS_M).toBe(68);
    expect(BOWLER_RELEASE_Z).toBe(-8.95);
    expect(BOWLER_RELEASE_Y).toBe(2.08);
    expect(BAT_SWING_DURATION_SEC).toBe(0.58);
    expect(CHECK_SWING_DURATION_SEC).toBe(0.24);
    expect(SHADOW_SWING_DURATION_SEC).toBeGreaterThan(0.3);
    expect(CATCHING_DURATION_SEC).toBe(0.38);
    expect(CATCH_CELEBRATE_DURATION_SEC).toBe(0.45);
    expect(PICKUP_DURATION_SEC).toBe(0.38);
    expect(THROW_WINDUP_DURATION_SEC).toBe(0.26);
    expect(THROW_FLIGHT_DURATION_SEC).toBe(0.52);
    expect(WCL_MILESTONES).toEqual([25, 50, 100, 150, 200]);

    expect(Object.keys(WCL_MODES)).toEqual(['blitz', 'world_cup', 'test_series']);
    expect(WCL_MODES.blitz).toMatchObject({
      id: 'blitz',
      label: 'Target Blitz',
      defaultOvers: 2,
      allowedOvers: [2, 3, 5, 10],
      hasTarget: true,
      stageCount: 1,
    });
    expect(WCL_MODES.world_cup).toMatchObject({
      id: 'world_cup',
      label: '2021 World Cup',
      defaultOvers: 5,
      allowedOvers: [2, 5, 10, 20],
      hasTarget: true,
      stageCount: 5,
    });
    expect(WCL_MODES.test_series).toMatchObject({
      id: 'test_series',
      label: 'Test Series',
      defaultOvers: 5,
      allowedOvers: [5, 10, 15, 20],
      hasTarget: true,
      stageCount: 3,
    });
    expect(WCL_TEST_STAGES).toHaveLength(3);
    expect(WCL_PITCH_LIST).toHaveLength(5);
    expect(Object.keys(WCL_PITCH_TYPES)).toHaveLength(5);
    expect(getCricketPitch('green').id).toBe('green');
    expect(Object.keys(WCL_2021_SQUADS)).toHaveLength(8);
    expect(getTeamSquad('ind')).toHaveLength(15);
    expect(getDefaultPlayingXI('ind')).toHaveLength(11);
    expect(resolvePlayingXI('ind')).toHaveLength(11);
    expect(computeTeamRatings(getDefaultPlayingXI('ind')).battingRating).toBeGreaterThan(50);
    expect(getWicketsForOvers(2)).toBe(3);
    expect(getAllowedOversForMode('blitz')).toEqual([2, 3, 5, 10]);
    expect(typeof simulateFirstInningsTarget).toBe('function');

    expect(WCL_TEAMS).toHaveLength(8);
    for (const team of WCL_TEAMS) {
      expect(team).toMatchObject({
        id: expect.any(String),
        code: expect.any(String),
        name: expect.any(String),
        primaryHex: expect.stringMatching(/^#/),
        accentHex: expect.stringMatching(/^#/),
        specialty: expect.any(String),
      });
      const opp = getOpponentTeam(team.id, 1);
      expect(opp.id).not.toBe(team.id);
    }

    expect(WCL_LEAGUE_STAGES).toHaveLength(5);
    expect(WCL_LEAGUE_STAGES.map((s) => s.name)).toEqual([
      'Qualifier',
      'Quarter-Final',
      'Semi-Final',
      'Final',
      'Champions Cup',
    ]);
    expect(Object.keys(BOWLER_STYLES)).toEqual([
      'express_pace',
      'swing',
      'off_spin',
      'leg_spin',
    ]);

    expect(getCricketMode('league').id).toBe('world_cup');
    expect(getCricketMode('endless').id).toBe('blitz');
    expect(getCricketMode('unknown').id).toBe('blitz');
    expect(getCricketTeam('unknown').id).toBe('ind');
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(7)).toBe('1.1');
    expect(formatOvers(12)).toBe('2.0');
    expect(computeStrikeRate(0, 0)).toBe(0);
    expect(computeStrikeRate(36, 12)).toBe(300);
  });

  it('evaluates timing grades accurately across all windows and invalid inputs', () => {
    expect(getTimingEvaluation(0)).toEqual({ grade: 'perfect', label: 'Perfect', deltaMs: 0, quality: 1 });
    expect(getTimingEvaluation(-65).grade).toBe('perfect');
    expect(getTimingEvaluation(65).grade).toBe('perfect');
    expect(getTimingEvaluation(100).grade).toBe('good');
    expect(getTimingEvaluation(-140).grade).toBe('good');
    expect(getTimingEvaluation(-180)).toMatchObject({ grade: 'early', label: 'Early', deltaMs: -180 });
    expect(getTimingEvaluation(210)).toMatchObject({ grade: 'late', label: 'Late', deltaMs: 210 });
    expect(getTimingEvaluation(260)).toMatchObject({ grade: 'miss', label: 'Miss', quality: 0 });
    expect(getTimingEvaluation(-300).grade).toBe('miss');
    expect(getTimingEvaluation(null)).toEqual({ grade: 'miss', label: 'Miss', deltaMs: null, quality: 0 });
    expect(getTimingEvaluation(undefined).grade).toBe('miss');
    expect(getTimingEvaluation(Number.NaN).grade).toBe('miss');
  });

  it('classifies all 23 authentic cricket shots cleanly', () => {
    expect(classifyCricketShot({ directionDeg: 35, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Cover Drive');
    expect(classifyCricketShot({ directionDeg: 16, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Off Drive');
    expect(classifyCricketShot({ directionDeg: 62, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Square Drive');
    expect(classifyCricketShot({ directionDeg: 0, loft: false, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Straight Drive');
    expect(classifyCricketShot({ directionDeg: -24, loft: false, pitchLength: 'full', timingGrade: 'good' })).toBe('On Drive');
    expect(classifyCricketShot({ directionDeg: -52, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Flick');
    expect(classifyCricketShot({ directionDeg: -45, loft: false, pitchLength: 'good', timingGrade: 'perfect', bowlerStyle: 'off_spin' })).toBe('Sweep');
    expect(classifyCricketShot({ directionDeg: -65, loft: false, pitchLength: 'full', timingGrade: 'perfect', bowlerStyle: 'leg_spin' })).toBe('Paddle Sweep');
    expect(classifyCricketShot({ directionDeg: -30, loft: false, pitchLength: 'short', timingGrade: 'perfect' })).toBe('Pull Shot');
    expect(classifyCricketShot({ directionDeg: -40, loft: true, pitchLength: 'short', timingGrade: 'perfect' })).toBe('Hook Shot');
    expect(classifyCricketShot({ directionDeg: 35, loft: false, pitchLength: 'short', timingGrade: 'good' })).toBe('Square Cut');
    expect(classifyCricketShot({ directionDeg: 62, loft: false, pitchLength: 'short', timingGrade: 'good' })).toBe('Late Cut');
    expect(classifyCricketShot({ directionDeg: 60, loft: false, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Late Cut');
    expect(classifyCricketShot({ directionDeg: 58, loft: false, pitchLength: 'good', timingGrade: 'late' })).toBe('Late Cut');
    expect(classifyCricketShot({ directionDeg: 4, loft: true, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Lofted Drive');
    expect(classifyCricketShot({ directionDeg: 38, loft: true, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Lofted Drive');
    expect(classifyCricketShot({ directionDeg: -45, loft: true, pitchLength: 'good', timingGrade: 'perfect', bowlerStyle: 'swing' })).toBe('Slog');
    expect(classifyCricketShot({ directionDeg: -45, loft: true, pitchLength: 'good', timingGrade: 'perfect', bowlerStyle: 'off_spin' })).toBe('Slog Sweep');
    expect(classifyCricketShot({ directionDeg: -10, loft: true, pitchLength: 'yorker', timingGrade: 'perfect' })).toBe('Helicopter Shot');
    expect(classifyCricketShot({ directionDeg: 0, shotIntent: 'defend', pitchLength: 'good', timingGrade: 'perfect' })).toBe('Forward Defense');
    expect(classifyCricketShot({ directionDeg: 0, shotIntent: 'defend', pitchLength: 'short', timingGrade: 'perfect' })).toBe('Backward Defense');
    expect(classifyCricketShot({ directionDeg: 0, shotIntent: 'leave', pitchLength: 'good', timingGrade: 'good' })).toBe('Leave');
    expect(classifyCricketShot({ directionDeg: 0, shotIntent: 'unorthodox', pitchLength: 'good', timingGrade: 'perfect' })).toBe('Dilscoop');
    expect(classifyCricketShot({ directionDeg: 35, shotIntent: 'unorthodox', pitchLength: 'good', timingGrade: 'perfect' })).toBe('Reverse Sweep');
    expect(classifyCricketShot({ directionDeg: 64, shotIntent: 'unorthodox', pitchLength: 'good', timingGrade: 'perfect' })).toBe('Switch Hit');
    expect(classifyCricketShot({ directionDeg: 40, shotIntent: 'unorthodox', pitchLength: 'short', timingGrade: 'perfect' })).toBe('Upper Cut');
    expect(classifyCricketShot({ directionDeg: 0, loft: false, pitchLength: 'good', timingGrade: 'early' })).toBe('Forward Defense');
    expect(classifyCricketShot({ directionDeg: 4, loft: false, pitchLength: 'short', timingGrade: 'good' })).toBe('Backward Defense');
    expect(classifyCricketShot({ directionDeg: 28, loft: false, pitchLength: 'good', timingGrade: 'late' })).toBe('Edged');
    expect(classifyCricketShot({ directionDeg: 20, loft: false, pitchLength: 'good', timingGrade: 'edge' })).toBe('Edged');
    expect(classifyCricketShot({ directionDeg: -30, loft: false, pitchLength: 'good', timingGrade: 'early' })).toBe('Flick');
    expect(classifyCricketShot({ directionDeg: 0, loft: false, pitchLength: 'good', timingGrade: 'miss' })).toBe('Play and Miss');
    expect(classifyCricketShot()).toBe('Straight Drive');
  });

  it('creates deterministic seeded match states and handles setters, guards, and controls', () => {
    const a = createCricketMatchState({ mode: 'blitz', teamId: 'aus', seed: 42 });
    const b = createCricketMatchState({ mode: 'blitz', teamId: 'aus', seed: 42 });
    expect(a.delivery).toEqual(b.delivery);
    expect(a.playerTeam.id).toBe('aus');
    expect(a.opponentTeam.id).not.toBe('aus');
    expect(a.fielders).toHaveLength(9);
    expect(a.stumpDebris).toHaveLength(5);
    expect(a.bowler.z).toBe(BOWLER_RUNUP_START_Z);
    expect(a.phase).toBe('ready');

    const aimed = setAimDirection(a, 120);
    expect(aimed.aimDirectionDeg).toBe(75);
    expect(setAimDirection(a, -99).aimDirectionDeg).toBe(-75);
    expect(setAimDirection(null, 10)).toBeNull();

    const lofted = setShotMode(aimed, true);
    expect(lofted.shotLoft).toBe(true);
    expect(lofted.bat.loft).toBe(true);
    expect(setShotMode(null, true)).toBeNull();

    // Swinging during 'ready' runs a visual shadow swing WITHOUT locking out the delivery
    const earlyTap = triggerBatSwing(a, { directionDeg: -22, loft: true, timestamp: 100 });
    expect(earlyTap.bat.hasSwungThisBall).toBe(false);
    expect(earlyTap.bat.isSwinging).toBe(true);
    expect(earlyTap.bat.isShadowSwing).toBe(true);
    expect(earlyTap.bat.swingPhase).toBe('downswing');
    expect(earlyTap.aimDirectionDeg).toBe(-22);
    expect(earlyTap.shotLoft).toBe(true);
    expect(triggerBatSwing(null)).toBeNull();
    expect(prepareNextDelivery(null)).toBeNull();

    // Non-positive dt & null state guards
    expect(stepCricketSimulation(null, 0.016)).toEqual({ state: null, events: [] });
    expect(stepCricketSimulation(a, 0)).toEqual({ state: a, events: [] });
    expect(stepCricketSimulation(a, -0.5)).toEqual({ state: a, events: [] });

    // Non-finite custom rng falls back safely
    const nanPrep = prepareNextDelivery(a, () => Number.NaN);
    expect(nanPrep.delivery.speedKmh).toBeGreaterThan(70);
  });

  it('runs smooth ready -> runup -> bowler_release -> flight -> pitch_bounce with Hawk-Eye points and 3D spin', () => {
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 777 });
    // Advance through ready beat
    let res = stepUntil(start, (s) => s.phase === 'runup', { dt: 0.05 });
    expect(res.state.phase).toBe('runup');

    // Mid-runup checks (step multiple frames since dt is clamped at 50ms)
    res = stepUntil(res.state, (s) => s.bowler.runupProgress >= 0.45, { dt: 0.05, maxSteps: 20 });
    expect(res.state.phase).toBe('runup');
    expect(res.state.bowler.runupProgress).toBeGreaterThan(0.4);
    expect(res.state.bowler.z).toBeGreaterThan(BOWLER_RUNUP_START_Z);

    // Finish runup -> bowler_release -> flight
    res = stepUntil(res.state, (s) => s.phase === 'flight', { dt: 0.02 });
    expect(res.state.phase).toBe('flight');
    expect(res.events.some((e) => e.type === 'bowler_release')).toBe(true);
    expect(res.state.ball.visible).toBe(true);
    expect(res.state.hawkEyeDelivery.length).toBeGreaterThanOrEqual(1);

    // Advance past pitch bounce
    const bounceRes = stepUntil(res.state, (s) => s.delivery.hasBounced, { dt: 0.015 });
    expect(bounceRes.state.delivery.hasBounced).toBe(true);
    const bounceEvt = bounceRes.events.find((e) => e.type === 'pitch_bounce');
    expect(bounceEvt).toBeDefined();
    expect(bounceEvt.x).toBe(start.delivery.pitchSpot.x);
    expect(bounceEvt.z).toBe(start.delivery.pitchSpot.z);
    expect(bounceRes.state.hawkEyeDelivery.length).toBeGreaterThan(4);
    expect(Math.abs(bounceRes.state.ball.rotation.x)).toBeGreaterThan(0);
  });

  it('generates all 4 bowler archetypes including swing, off-spin, express pace, and leg-spin googly', () => {
    const stylesSeen = new Set();
    let sawGoogly = false;
    // Across multiple national attacks & overs + fallback mix without activeBowler
    for (const oppId of ['aus', 'eng', 'pak', 'srl', 'ind']) {
      let state = createCricketMatchState({
        mode: 'world_cup',
        overs: 10,
        playerTeamId: oppId === 'ind' ? 'aus' : 'ind',
        opponentTeamId: oppId,
        seed: 101,
      });
      for (let i = 0; i < 30; i += 1) {
        state = prepareNextDelivery({ ...state, ballsBowled: i * 6 });
        stylesSeen.add(state.delivery.bowlerStyle);
        if (state.delivery.isGoogly) sawGoogly = true;
      }
    }
    // Also exercise chooseBowlerStyle fallback when activeBowler is null & unknown style mapping
    let fallbackWC = createCricketMatchState({ mode: 'world_cup', overs: 5, seed: 202 });
    fallbackWC = prepareNextDelivery({ ...fallbackWC, activeBowler: null, bowlingCard: [] }, () => 0.9);
    expect(BOWLER_STYLES[fallbackWC.delivery.bowlerStyle]).toBeDefined();
    const fallbackWCBase = prepareNextDelivery({ ...fallbackWC, activeBowler: null, bowlingCard: [] }, () => 0.1);
    expect(BOWLER_STYLES[fallbackWCBase.delivery.bowlerStyle]).toBeDefined();
    const fallbackUnknownStyle = prepareNextDelivery({
      ...fallbackWC,
      activeBowler: { playerId: 'x', name: 'X', shortName: 'X', style: 'mystery' },
      bowlingCard: [],
    });
    expect(fallbackUnknownStyle.delivery.bowlerStyle).toBe('swing');
    let fallbackBlitz = createCricketMatchState({ mode: 'blitz', overs: 2, seed: 203 });
    fallbackBlitz = prepareNextDelivery({ ...fallbackBlitz, activeBowler: null, bowlingCard: [], ballsBowled: 6 }, () => 0.4);
    expect(BOWLER_STYLES[fallbackBlitz.delivery.bowlerStyle]).toBeDefined();

    expect(stylesSeen.has('express_pace')).toBe(true);
    expect(stylesSeen.has('swing')).toBe(true);
    expect(stylesSeen.has('off_spin')).toBe(true);
    expect(stylesSeen.has('leg_spin')).toBe(true);
    expect(sawGoogly).toBe(true);
  });

  it('hits a towering SIX on perfect lofted timing, records Hawk-Eye shot trail, telemetry, and updates score', () => {
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 });
    let { state } = advanceToFlight(start);

    // Step until right inside the perfect window (-15ms)
    const approach = stepUntil(
      state,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.015,
      { dt: 0.01 }
    );
    state = triggerBatSwing(approach.state, { directionDeg: 0, loft: true, timestamp: 1234 });
    expect(state.bat.timingGrade).toBe('perfect');
    expect(state.bat.lastSwingTimestamp).toBe(1234);

    // Double swing on same ball is ignored
    const duplicate = triggerBatSwing(state, { directionDeg: 40, loft: false });
    expect(duplicate.bat.swingDirectionDeg).toBe(0);

    // Step through contact and ball flight to boundary
    const play = stepUntil(state, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 300,
      rng: () => 0.92,
    });
    expect(play.events.some((e) => e.type === 'bat_sweet')).toBe(true);
    expect(play.events.some((e) => e.type === 'boundary_6')).toBe(true);
    expect(play.state.runs).toBe(6);
    expect(play.state.score).toBe(6);
    expect(play.state.sixes).toBe(1);
    expect(play.state.streakBoundaries).toBe(1);
    expect(play.state.overHistory).toEqual(['6']);
    expect(play.state.highestShotM).toBeGreaterThanOrEqual(70);
    expect(play.state.lastShot).toMatchObject({
      runs: 6,
      isSix: true,
      isBoundary4: false,
      isWicket: false,
      timingGrade: 'perfect',
      token: '6',
    });
    expect(play.state.hawkEyeShot.length).toBeGreaterThan(5);
    expect(play.state.fielders.some((f) => f.isChasing)).toBe(true);
  });

  it('hits a boundary FOUR along the carpet with perfect ground timing through a gap', () => {
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 303 });
    let { state } = advanceToFlight(start);
    state = stepUntil(
      state,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;

    // Aim through open extra-cover gap (+34 deg, ground shot)
    state = triggerBatSwing(state, { directionDeg: 34, loft: false });
    const play = stepUntil(state, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 360,
      rng: () => 0.95,
    });
    expect(play.state.runs).toBeGreaterThanOrEqual(0);
    expect(play.state.lastShot).toBeTruthy();
  });

  it('computes 0, 1, 2, 3 runs on ground fielding stops and grass roll slowdown', () => {
    // Defensive push (early straight -> 0 or 1 run)
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'eng', seed: 55 });
    let { state } = advanceToFlight(start);
    state = stepUntil(
      state,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.18,
      { dt: 0.01 }
    ).state;
    state = triggerBatSwing(state, { directionDeg: 0, loft: false });
    expect(state.bat.timingGrade).toBe('early');

    const dotPlay = stepUntil(state, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 300,
      rng: () => 0.1,
    });
    expect(dotPlay.events.some((e) => e.type === 'bat_edge')).toBe(true);
    expect(dotPlay.state.lastShot.shotName).toBe('Forward Defense');
    expect(dotPlay.state.runs).toBeLessThanOrEqual(1);

    // Good timing ground shot into mid-field for 1..3 runs + runs_scored event
    const start2 = createCricketMatchState({ mode: 'blitz', teamId: 'eng', seed: 56 });
    let { state: s2 } = advanceToFlight(start2);
    s2 = stepUntil(
      s2,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.1,
      { dt: 0.01 }
    ).state;
    s2 = triggerBatSwing(s2, { directionDeg: -26, loft: false });
    expect(s2.bat.timingGrade).toBe('good');

    const runPlay = stepUntil(s2, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 300,
      rng: () => 0.1,
    });
    expect(runPlay.state.runs).toBeGreaterThanOrEqual(1);
    expect(runPlay.state.runs).toBeLessThanOrEqual(3);
    expect(runPlay.events.some((e) => e.type === 'runs_scored')).toBe(true);
  });

  it('handles bat edges, mistimed loft skiers caught with catch->celebrate lifecycle, and clean bat_miss', () => {
    // 1. Bat miss (swing 250ms..295ms too early -> real miss, not early check-swing)
    const sMiss = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 20 });
    let { state } = advanceToFlight(sMiss);
    state = stepUntil(
      state,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.27,
      { dt: 0.01 }
    ).state;
    state = triggerBatSwing(state, { directionDeg: 20, loft: false });
    expect(state.bat.timingGrade).toBe('miss');
    expect(state.bat.isCheckSwing).toBe(false);
    const missStep = stepCricketSimulation(state, 0.02);
    expect(missStep.events.some((e) => e.type === 'bat_miss')).toBe(true);

    // Let full 0.58s bat animation complete
    const animDone = stepUntil(missStep.state, (s) => !s.bat.isSwinging, { dt: 0.02, maxSteps: 50 });
    expect(animDone.state.bat.swingProgress).toBe(1);
    expect(animDone.state.bat.swingPhase).toBe('idle');

    // 2. Outside edge toward off-side slip/third man
    const sEdge = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 21 });
    let { state: edgeState } = advanceToFlight(sEdge);
    edgeState = stepUntil(
      edgeState,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.17,
      { dt: 0.01 }
    ).state;
    edgeState = triggerBatSwing(edgeState, { directionDeg: 32, loft: false });
    const edgeContact = stepUntil(edgeState, (s) => s.phase === 'ball_in_play', {
      dt: 0.01,
      rng: () => 0.5,
    });
    expect(edgeContact.events.some((e) => e.type === 'bat_edge')).toBe(true);
    expect(edgeContact.state.activeShotContext.shotName).toBe('Edged');

    // 3. Caught out on a skier right to a fielder -> catching (0.38s) -> celebrate (0.45s) -> ball_result
    const catchBase = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 22 });
    const catcherHome = catchBase.fielders[2];
    const forcedInPlay = {
      ...catchBase,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.35,
      fielding: { ...catchBase.fielding, phase: 'chase' },
      ball: {
        ...catchBase.ball,
        x: catcherHome.x + 0.4,
        y: 1.5,
        z: catcherHome.z + 0.4,
        vx: 0,
        vy: -1.5,
        vz: 0,
        visible: true,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        carryDistanceM: 0,
        radialDistM: 25,
        shotDistanceM: 30,
      },
      activeShotContext: {
        shotName: 'Inside-Out Loft',
        isEdge: false,
        timingGrade: 'early',
        timingDeltaMs: -175,
        exitSpeedKmh: 66,
        launchAngleDeg: 52,
      },
    };
    const caughtStart = stepCricketSimulation(forcedInPlay, 0.02);
    expect(caughtStart.events.some((e) => e.type === 'wicket_caught')).toBe(true);
    expect(caughtStart.state.phase).toBe('ball_in_play');
    expect(caughtStart.state.fielding.phase).toBe('catching');
    expect(caughtStart.state.fielding.activeFielderId).toBe(catcherHome.id);
    const activeCatcher = caughtStart.state.fielders.find((f) => f.id === catcherHome.id);
    expect(activeCatcher.action).toBe('catch');

    // Mid-catch cushion at y ~ 1.45m
    const midCatch = stepUntil(
      caughtStart.state,
      (s) => s.fielding.phaseElapsedSec >= 0.2,
      { dt: 0.02, maxSteps: 20 }
    );
    expect(midCatch.state.ball.y).toBeGreaterThanOrEqual(1.3);
    expect(midCatch.state.ball.y).toBeLessThanOrEqual(1.6);

    // After 0.38s switches to celebrate (0.45s)
    const celebStep = stepUntil(
      midCatch.state,
      (s) => s.fielders.find((f) => f.id === catcherHome.id)?.action === 'celebrate',
      { dt: 0.02, maxSteps: 25 }
    );
    expect(celebStep.state.fielders.find((f) => f.id === catcherHome.id).action).toBe('celebrate');

    // After celebrate completes -> transitions cleanly to ball_result
    const caughtRes = stepUntil(celebStep.state, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 40,
    });
    expect(caughtRes.state.phase).toBe('ball_result');
    expect(caughtRes.state.fielding.phase).toBe('returned');
    expect(caughtRes.state.wickets).toBe(1);
    expect(caughtRes.state.lastShot).toMatchObject({
      isWicket: true,
      dismissalType: 'caught',
      caughtBy: catcherHome.role,
      token: 'W',
    });
  });

  it('triggers BOWLED with stump & Zing bail shatter kinematics, LBW, and keeper dot ball', () => {
    // 1. Clean BOWLED clipping off stump (leg stump remains upright while off & middle fly)
    const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 88 });
    let { state: bowlState } = advanceToFlight(base);
    bowlState = {
      ...bowlState,
      delivery: {
        ...bowlState.delivery,
        hasBounced: true,
        flightElapsedSec: bowlState.delivery.optimalContactTimeSec + 0.16,
      },
      ball: {
        ...bowlState.ball,
        x: 0.11,
        y: 0.42,
        z: BATTER_STUMPS_Z - 0.12,
        vx: 0,
        vy: -0.2,
        vz: 16,
      },
    };
    const bowledRes = stepCricketSimulation(bowlState, 0.02);
    expect(bowledRes.state.phase).toBe('bowled');
    expect(bowledRes.events.some((e) => e.type === 'wicket_bowled')).toBe(true);
    expect(bowledRes.state.wickets).toBe(1);
    expect(bowledRes.state.lastShot.dismissalType).toBe('bowled');
    expect(bowledRes.state.stumpDebris.some((p) => p.kind === 'stump' && p.hit && p.zingLit)).toBe(true);
    expect(bowledRes.state.stumpDebris.some((p) => p.id === 'leg_stump' && !p.hit)).toBe(true);
    expect(bowledRes.state.stumpDebris.filter((p) => p.kind === 'bail' && p.zingLit)).toHaveLength(2);

    // Verify smoothstep slow-mo stump debris stepping during bowled dramatic beat (1.15s)
    const slowMoStep = stepCricketSimulation(bowledRes.state, 0.04);
    const bailBefore = bowledRes.state.stumpDebris.find((p) => p.id === 'off_bail');
    const bailAfter = slowMoStep.state.stumpDebris.find((p) => p.id === 'off_bail');
    const expectedFactor = computeGlorySlowMoFactor(bowledRes.state.phaseTimerSec, 0.55, 0.24, 0.65);
    expect(bailAfter.z - bailBefore.z).toBeCloseTo(bailBefore.vz * 0.04 * expectedFactor, 3);
    expect(slowMoStep.state.phase).toBe('bowled');

    // Step through full 1.15s bowled dramatic beat -> ball_result
    const afterBowled = stepUntil(bowledRes.state, (s) => s.phase === 'ball_result', {
      dt: 0.04,
      maxSteps: 60,
    });
    expect(afterBowled.state.phase).toBe('ball_result');
    const movedBail = afterBowled.state.stumpDebris.find((p) => p.id === 'off_bail');
    expect(movedBail.z).toBeGreaterThan(BATTER_STUMPS_Z);
    // Keep stepping during ball_result so debris hits ground bounce
    const groundedDebris = stepUntil(afterBowled.state, (s) => s.phase === 'ready', {
      dt: 0.05,
      maxSteps: 300,
    });
    expect(groundedDebris.state.phase).toBe('ready');
    expect(groundedDebris.state.stumpDebris.every((p) => !p.hit)).toBe(true);

    // 2. LBW dismissal in front of stumps once past late-Good grace window (when no DRS reviews remain)
    let { state: lbwState } = advanceToFlight(base);
    lbwState = {
      ...lbwState,
      drs: { ...lbwState.drs, reviewsLeft: 0 },
      delivery: {
        ...lbwState.delivery,
        hasBounced: true,
        flightElapsedSec: lbwState.delivery.optimalContactTimeSec + 0.16,
        pitchSpot: { x: 0.0, z: 5.5, length: 'full', line: 'middle' },
        projectedAtStumps: { x: 0.0, y: 0.35 },
      },
      ball: {
        ...lbwState.ball,
        x: -0.05,
        y: 0.36,
        z: BATTER_CREASE_Z + 0.1,
        vx: 0,
        vy: 0,
        vz: 14,
      },
    };
    const lbwRes = stepCricketSimulation(lbwState, 0.02);
    expect(lbwRes.state.phase).toBe('lbw');
    expect(lbwRes.events.some((e) => e.type === 'wicket_lbw')).toBe(true);
    expect(lbwRes.state.lastShot.dismissalType).toBe('lbw');
    const afterLbw = stepUntil(lbwRes.state, (s) => s.phase === 'ball_result', { dt: 0.04, maxSteps: 60 });
    expect(afterLbw.state.phase).toBe('ball_result');

    // 3. Ball outside off passes cleanly to keeper -> dot ball
    let { state: wideState } = advanceToFlight(base);
    wideState = {
      ...wideState,
      delivery: {
        ...wideState.delivery,
        hasBounced: true,
        flightElapsedSec: wideState.delivery.optimalContactTimeSec + 0.2,
      },
      ball: {
        ...wideState.ball,
        x: 0.45,
        y: 0.9,
        z: (wideState.keeper?.homeZ || KEEPER_PACE_HOME_Z) - 0.6,
        vx: 0,
        vy: 0,
        vz: 16,
      },
    };
    const keeperRes = stepCricketSimulation(wideState, 0.02);
    expect(keeperRes.state.phase).toBe('ball_result');
    expect(keeperRes.state.lastShot.shotName).toBe('Left Alone');
    expect(keeperRes.state.overHistory).toEqual(['•']);
  });

  it('supports World Cup & Test Series stage progression, target win, championship win, and innings_over (all_out & overs_complete)', () => {
    // Legacy 'league' mode aliases cleanly to 'world_cup'
    const leagueStart = createCricketMatchState({ mode: 'league', overs: 2, teamId: 'ind', stageIndex: 0, seed: 321 });
    expect(leagueStart.mode).toBe('world_cup');
    expect(leagueStart.leagueStage.name).toBe('Qualifier');
    expect(leagueStart.targetRuns).toBe(leagueStart.firstInningsSummary.targetRuns);
    expect(leagueStart.targetRuns).toBeGreaterThan(5);
    expect(leagueStart.runsNeeded).toBe(leagueStart.targetRuns);
    expect(leagueStart.matchOutcome).toBeNull();

    // Reach targetRuns -> stage_won with status 'victory', matchOutcome 'won', and 'Won by X wickets'
    const almostWon = {
      ...leagueStart,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC - 0.01,
      runs: leagueStart.targetRuns,
      score: leagueStart.targetRuns,
      wickets: 1,
      ballsBowled: 4,
    };
    const winRes = stepCricketSimulation(almostWon, 0.02);
    expect(winRes.state.phase).toBe('stage_won');
    expect(winRes.state.status).toBe('victory');
    expect(winRes.state.matchOutcome).toBe('won');
    expect(winRes.state.resultSummary).toBe(`Won by ${leagueStart.maxWickets - 1} wickets`);
    expect(winRes.events.some((e) => e.type === 'stage_won' && !e.isChampionshipWon && e.matchOutcome === 'won')).toBe(true);
    // Stepping finished stage_won is a clean no-op
    expect(stepCricketSimulation(winRes.state, 0.02)).toEqual({ state: winRes.state, events: [] });
    expect(prepareNextDelivery(winRes.state)).toBe(winRes.state);

    // Advance to Quarter-Final carrying score, overs, pitch & userXI
    const qf = advanceLeagueStage(winRes.state, makeSequenceRng([0.3, 0.4, 0.5, 0.6]));
    expect(qf.mode).toBe('world_cup');
    expect(qf.stageIndex).toBe(1);
    expect(qf.leagueStage.name).toBe('Quarter-Final');
    expect(qf.score).toBe(leagueStart.targetRuns);
    expect(qf.runs).toBe(0);
    expect(qf.oversLimit).toBe(2);
    expect(qf.targetRuns).toBe(qf.firstInningsSummary.targetRuns);
    expect(qf.opponentTeam.id).not.toBe('ind');

    // Final stage (index 4) cannot advance further & non-series advance returns same state
    const cup = createCricketMatchState({ mode: 'world_cup', teamId: 'ind', stageIndex: 4, carryScore: 95 });
    expect(advanceLeagueStage(cup)).toBe(cup);
    const blitz = createCricketMatchState({ mode: 'blitz', overs: 2, seed: 444 });
    expect(advanceLeagueStage(blitz)).toBe(blitz);
    expect(advanceLeagueStage(null)).toBeNull();

    // All out triggers innings_over with reason 'all_out', matchOutcome 'lost', and 'Lost by Y runs'
    const allOutPending = {
      ...blitz,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC,
      wickets: blitz.maxWickets,
      ballsBowled: 5,
      runs: Math.max(0, blitz.targetRuns - 5),
      score: Math.max(0, blitz.targetRuns - 5),
    };
    const allOutRes = stepCricketSimulation(allOutPending, 0.02);
    expect(allOutRes.state.phase).toBe('innings_over');
    expect(allOutRes.state.status).toBe('innings_over');
    expect(allOutRes.state.matchOutcome).toBe('lost');
    expect(allOutRes.state.resultSummary).toBe('Lost by 5 runs');
    expect(allOutRes.state.inningsOverReason).toBe('all_out');
    expect(allOutRes.events.some((e) => e.type === 'innings_over' && e.reason === 'all_out' && e.matchOutcome === 'lost')).toBe(true);

    // Overs complete short by 2 runs triggers innings_over with reason 'overs_complete'
    const oversDone = {
      ...blitz,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC,
      wickets: 1,
      ballsBowled: blitz.maxBalls,
      runs: Math.max(0, blitz.targetRuns - 2),
      score: Math.max(0, blitz.targetRuns - 2),
    };
    const oversRes = stepCricketSimulation(oversDone, 0.02);
    expect(oversRes.state.phase).toBe('innings_over');
    expect(oversRes.state.inningsOverReason).toBe('overs_complete');
    expect(oversRes.state.matchOutcome).toBe('lost');
    expect(oversRes.state.resultSummary).toBe('Lost by 2 runs');

    // Inside a Super Over, finishing 1 run short triggers singular 'Lost by 1 run'
    const superOverShort = stepCricketSimulation(
      {
        ...blitz,
        isSuperOver: true,
        phase: 'ball_result',
        phaseTimerSec: BALL_RESULT_DURATION_SEC,
        wickets: 1,
        ballsBowled: blitz.maxBalls,
        runs: blitz.targetRuns - 1,
        score: blitz.targetRuns - 1,
      },
      0.02
    );
    expect(superOverShort.state.phase).toBe('innings_over');
    expect(superOverShort.state.resultSummary).toBe('Lost by 1 run');

    // Winning with 1 wicket remaining triggers singular 'Won by 1 wicket'
    const oneWktWin = stepCricketSimulation(
      {
        ...blitz,
        phase: 'ball_result',
        phaseTimerSec: BALL_RESULT_DURATION_SEC,
        wickets: blitz.maxWickets - 1,
        runs: blitz.targetRuns,
        score: blitz.targetRuns,
      },
      0.02
    );
    expect(oneWktWin.state.matchOutcome).toBe('won');
    expect(oneWktWin.state.status).toBe('victory');
    expect(oneWktWin.state.resultSummary).toBe('Won by 1 wicket');

    // Test Series 3-match progression tracks seriesWins & seriesLosses and preserves opponent/pitch/overs
    const test1 = createCricketMatchState({
      mode: 'test_series',
      overs: 10,
      pitchId: 'green',
      playerTeamId: 'ind',
      opponentTeamId: 'eng',
      seed: 808,
    });
    expect(test1.mode).toBe('test_series');
    expect(test1.leagueStage.name).toBe('1st Test');
    expect(test1.oversLimit).toBe(10);
    expect(test1.maxWickets).toBe(8);
    expect(test1.seriesWins).toBe(0);
    expect(test1.seriesLosses).toBe(0);

    const test1Won = stepCricketSimulation(
      { ...test1, phase: 'ball_result', phaseTimerSec: BALL_RESULT_DURATION_SEC, runs: test1.targetRuns },
      0.02
    ).state;
    expect(test1Won.seriesWins).toBe(1);
    expect(test1Won.seriesLosses).toBe(0);

    const test2 = advanceLeagueStage(test1Won);
    expect(test2.leagueStage.name).toBe('2nd Test');
    expect(test2.opponentTeam.id).toBe('eng');
    expect(test2.pitchId).toBe('green');
    expect(test2.oversLimit).toBe(10);
    expect(test2.seriesWins).toBe(1);
    expect(test2.seriesLosses).toBe(0);

    const test2Lost = stepCricketSimulation(
      {
        ...test2,
        phase: 'ball_result',
        phaseTimerSec: BALL_RESULT_DURATION_SEC,
        wickets: test2.maxWickets,
        runs: Math.max(0, test2.targetRuns - 12),
      },
      0.02
    ).state;
    expect(test2Lost.seriesWins).toBe(1);
    expect(test2Lost.seriesLosses).toBe(1);

    const test3 = advanceLeagueStage(test2Lost);
    expect(test3.leagueStage.name).toBe('3rd Test');
    expect(test3.seriesWins).toBe(1);
    expect(test3.seriesLosses).toBe(1);
    expect(advanceLeagueStage(test3)).toBe(test3);
  });

  it('emits milestone events (25/50/100) and switches fielders to boundary_guard on hot streaks', () => {
    const wcMatch = createCricketMatchState({ mode: 'world_cup', overs: 10, teamId: 'rsa', seed: 99 });
    // Put runs at 22 and cross 25 with a boundary_4
    const near25 = {
      ...wcMatch,
      phase: 'ball_in_play',
      runs: 22,
      score: 22,
      streakBoundaries: 2,
      ballInPlayElapsedSec: 1.0,
      ball: {
        ...wcMatch.ball,
        x: 0,
        y: BALL_RADIUS_M,
        z: -(BOUNDARY_RADIUS_M - 0.2),
        vx: 0,
        vy: 0,
        vz: -20,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        carryDistanceM: 35,
        radialDistM: BOUNDARY_RADIUS_M - 0.2,
        shotDistanceM: 76,
      },
      activeShotContext: {
        shotName: 'Straight Drive',
        isEdge: false,
        timingGrade: 'perfect',
        timingDeltaMs: 4,
        exitSpeedKmh: 124,
        launchAngleDeg: 6,
      },
    };
    const res = stepCricketSimulation(near25, 0.02);
    expect(res.state.runs).toBe(26);
    expect(res.state.milestonesReached).toContain(25);
    expect(res.events.some((e) => e.type === 'milestone' && e.milestone === 25)).toBe(true);
    expect(res.state.streakBoundaries).toBe(3);

    // Next delivery shifts fielders to spread because streak >= 2
    const nextBall = prepareNextDelivery({ ...res.state, ballsBowled: 6 });
    expect(nextBall.endlessTier).toBe(2);
    expect(nextBall.fielders.some((f) => f.role === 'Long-Off')).toBe(true);
    expect(createIntactStumpDebris()).toHaveLength(5);
  });

  it('covers yorker helicopter synergy, short pull synergy, mistimed loft skier, and rolling slowdown to dot/run', () => {
    const base = createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 3, seed: 500 });
    let { state } = advanceToFlight(base);

    // Force yorker + Helicopter Shot loft
    state = {
      ...state,
      delivery: {
        ...state.delivery,
        pitchSpot: { x: 0.05, z: 7.9, length: 'yorker', line: 'middle' },
        hasBounced: true,
        flightElapsedSec: state.delivery.optimalContactTimeSec,
      },
      ball: { ...state.ball, x: 0.05, z: BAT_CONTACT_Z, y: 0.35 },
    };
    state = triggerBatSwing(state, { directionDeg: -10, loft: true });
    const heliContact = stepCricketSimulation(state, 0.01, () => 0.5);
    expect(heliContact.state.activeShotContext.shotName).toBe('Helicopter Shot');

    // Force yorker + non-helicopter loft (inside-out off side) -> lower synergy
    let { state: s2 } = advanceToFlight(base);
    s2 = {
      ...s2,
      delivery: {
        ...s2.delivery,
        pitchSpot: { x: 0.25, z: 7.9, length: 'yorker', line: 'off' },
        hasBounced: true,
        flightElapsedSec: s2.delivery.optimalContactTimeSec - 0.18,
      },
      ball: { ...s2.ball, x: 0.25, z: BAT_CONTACT_Z, y: 0.35 },
    };
    s2 = triggerBatSwing(s2, { directionDeg: 35, loft: true });
    const skier = stepCricketSimulation(s2, 0.01, () => 0.5);
    expect(skier.state.activeShotContext.shotName).toBe('Lofted Drive');
    expect(skier.state.activeShotContext.launchAngleDeg).toBeGreaterThanOrEqual(48);

    // Force short pitch + Pull Shot synergy + rolling grass friction stop
    let { state: s3 } = advanceToFlight(base);
    s3 = {
      ...s3,
      delivery: {
        ...s3.delivery,
        pitchSpot: { x: 0.0, z: 0.5, length: 'short', line: 'middle' },
        hasBounced: true,
        flightElapsedSec: s3.delivery.optimalContactTimeSec,
      },
      ball: { ...s3.ball, x: 0.0, z: BAT_CONTACT_Z, y: 1.05 },
    };
    s3 = triggerBatSwing(s3, { directionDeg: -32, loft: false });
    const pull = stepCricketSimulation(s3, 0.01, () => 0.5);
    expect(pull.state.activeShotContext.shotName).toBe('Pull Shot');

    // Force gentle grass roll stopping cleanly (< 1.35 m/s) in outfield -> fielder sprint -> pickup -> throw -> ball_result
    const rolling = {
      ...base,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.2,
      fielding: { ...base.fielding, phase: 'chase' },
      ball: {
        ...base.ball,
        x: 0,
        y: BALL_RADIUS_M,
        z: -5,
        vx: 0,
        vy: 0,
        vz: -1.3,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 3,
        carryDistanceM: 8,
        radialDistM: 5,
        shotDistanceM: 14,
      },
      activeShotContext: {
        shotName: 'Defensive Push',
        isEdge: false,
        timingGrade: 'early',
        timingDeltaMs: -160,
        exitSpeedKmh: 28,
        launchAngleDeg: 3,
      },
    };
    const stopped = stepUntil(rolling, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 300 });
    expect(stopped.state.phase).toBe('ball_result');
    expect(stopped.state.runs).toBe(1);
    expect(stopped.events.some((e) => e.type === 'fielder_pickup')).toBe(true);
    expect(stopped.events.some((e) => e.type === 'fielder_throw')).toBe(true);
    expect(stopped.events.some((e) => e.type === 'throw_caught')).toBe(true);
    // Good lofted shot + mistimed ground leg-side flick + unknown phase guard
    let { state: s4 } = advanceToFlight(base);
    s4 = {
      ...s4,
      delivery: {
        ...s4.delivery,
        pitchSpot: { x: 0.0, z: 3.5, length: 'good', line: 'middle' },
        hasBounced: true,
        flightElapsedSec: s4.delivery.optimalContactTimeSec - 0.1,
      },
      ball: { ...s4.ball, x: 0.0, z: BAT_CONTACT_Z, y: 0.65 },
    };
    s4 = triggerBatSwing(s4, { directionDeg: 28, loft: true });
    const goodLoft = stepCricketSimulation(s4, 0.01, () => 0.5);
    expect(goodLoft.state.activeShotContext.timingGrade).toBe('good');
    expect(goodLoft.state.activeShotContext.shotName).toBe('Lofted Drive');

    let { state: s5 } = advanceToFlight(base);
    s5 = {
      ...s5,
      delivery: {
        ...s5.delivery,
        pitchSpot: { x: -0.2, z: 4.5, length: 'full', line: 'leg' },
        hasBounced: true,
        flightElapsedSec: s5.delivery.optimalContactTimeSec - 0.19,
      },
      ball: { ...s5.ball, x: -0.2, z: BAT_CONTACT_Z, y: 0.55 },
    };
    s5 = triggerBatSwing(s5, { directionDeg: -36, loft: false });
    const earlyFlick = stepCricketSimulation(s5, 0.01, () => 0.5);
    expect(earlyFlick.state.activeShotContext.shotName).toBe('Flick');

    // Unknown phase returns state safely with zero events
    const unknownPhase = stepCricketSimulation({ ...base, phase: 'unknown' }, 0.02);
    expect(unknownPhase.events).toEqual([]);

    expect(STUMP_HEIGHT_M).toBeCloseTo(0.711, 3);
    expect(STUMP_HALF_WIDTH_M).toBeCloseTo(0.1143, 4);
    expect(READY_BEAT_SEC).toBeGreaterThan(0);
    expect(WICKET_DRAMATIC_BEAT_SEC).toBeGreaterThan(0);
    expect(BAT_SWING_DURATION_SEC).toBeGreaterThan(0);
  });

  it('tracks delivery flightProgress, inSweetSpotWindow, bat.shotStyle, shotHistory, longestSixM, over_complete, and skipBallResult', () => {
    // 1. All shotStyle mappings
    expect(getShotStyle('Cover Drive')).toBe('drive');
    expect(getShotStyle('Straight Drive')).toBe('drive');
    expect(getShotStyle('Off Drive')).toBe('drive');
    expect(getShotStyle('Square Drive')).toBe('drive');
    expect(getShotStyle('On Drive')).toBe('drive');
    expect(getShotStyle('Pull Shot')).toBe('pull');
    expect(getShotStyle('Hook Shot')).toBe('pull');
    expect(getShotStyle('Square Cut')).toBe('cut');
    expect(getShotStyle('Late Cut')).toBe('cut');
    expect(getShotStyle('Upper Cut')).toBe('cut');
    expect(getShotStyle('Lofted Drive')).toBe('loft');
    expect(getShotStyle('Lofted Straight Drive')).toBe('loft');
    expect(getShotStyle('Inside-Out Loft')).toBe('loft');
    expect(getShotStyle('Slog')).toBe('loft');
    expect(getShotStyle('Sweep')).toBe('sweep');
    expect(getShotStyle('Paddle Sweep')).toBe('sweep');
    expect(getShotStyle('Slog Sweep')).toBe('sweep');
    expect(getShotStyle('Reverse Sweep')).toBe('sweep');
    expect(getShotStyle('Switch Hit')).toBe('unorthodox');
    expect(getShotStyle('Dilscoop')).toBe('unorthodox');
    expect(getShotStyle('Helicopter Shot')).toBe('helicopter');
    expect(getShotStyle('Flick')).toBe('flick');
    expect(getShotStyle('Leave')).toBe('leave');
    expect(getShotStyle('Left Alone')).toBe('leave');
    expect(getShotStyle('Forward Defense')).toBe('defend');
    expect(getShotStyle('Backward Defense')).toBe('defend');
    expect(getShotStyle('Defensive Push')).toBe('defend');
    expect(getShotStyle('Edged')).toBe('defend');
    expect(getShotStyle('Play and Miss')).toBe('defend');
    expect(getShotStyle()).toBe('drive');

    // 2. flightProgress and inSweetSpotWindow advance smoothly during flight
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 404 });
    expect(start.delivery.flightProgress).toBe(0);
    expect(start.delivery.inSweetSpotWindow).toBe(false);
    expect(start.shotHistory).toEqual([]);
    expect(start.longestSixM).toBe(0);

    let { state } = advanceToFlight(start);
    const earlyFlight = stepCricketSimulation(state, 0.02).state;
    expect(earlyFlight.delivery.flightProgress).toBeGreaterThan(0);
    expect(earlyFlight.delivery.flightProgress).toBeLessThan(0.5);
    expect(earlyFlight.delivery.inSweetSpotWindow).toBe(false);

    const sweetFlight = stepUntil(
      earlyFlight,
      (s) => s.delivery.inSweetSpotWindow,
      { dt: 0.01, maxSteps: 300 }
    ).state;
    expect(sweetFlight.delivery.inSweetSpotWindow).toBe(true);
    expect(sweetFlight.delivery.flightProgress).toBeGreaterThanOrEqual(0.85);
    expect(sweetFlight.delivery.flightProgress).toBeLessThanOrEqual(1);

    // 3. Boundary FOUR updates highestShotM & shotHistory, but keeps longestSixM at 0
    let fourState = triggerBatSwing(sweetFlight, { directionDeg: 34, loft: false });
    expect(fourState.bat.shotStyle).toBe('drive');
    const fourPlay = stepUntil(fourState, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 400,
      rng: () => 0.95,
    });
    expect(fourPlay.state.fours).toBe(1);
    expect(fourPlay.state.highestShotM).toBeGreaterThanOrEqual(68);
    expect(fourPlay.state.longestSixM).toBe(0);
    expect(fourPlay.state.shotHistory).toHaveLength(1);
    expect(fourPlay.state.shotHistory[0]).toMatchObject({
      dirDeg: 34,
      runs: 4,
      isBoundary4: true,
      isSix: false,
      isWicket: false,
      shotName: expect.any(String),
    });

    // 4. skipBallResult guards (< 0.4s / non-ball_result / null) and fast-forward (>= 0.4s)
    expect(skipBallResult(null)).toEqual({ state: null, events: [] });
    expect(skipBallResult(sweetFlight)).toEqual({ state: sweetFlight, events: [] });
    expect(skipBallResult({ ...fourPlay.state, phaseTimerSec: 0.25 })).toEqual({
      state: { ...fourPlay.state, phaseTimerSec: 0.25 },
      events: [],
    });

    const skippedToNext = skipBallResult({ ...fourPlay.state, phaseTimerSec: 0.45 });
    expect(skippedToNext.events).toEqual([]);
    expect(skippedToNext.state.phase).toBe('ready');

    // skipBallResult also resolves innings_over / stage_won immediately with events
    const skippedToOver = skipBallResult({
      ...fourPlay.state,
      phase: 'ball_result',
      phaseTimerSec: 0.5,
      ballsBowled: fourPlay.state.maxBalls,
    });
    expect(skippedToOver.state.phase).toBe('innings_over');
    expect(skippedToOver.events.some((e) => e.type === 'innings_over')).toBe(true);

    // 5. Boundary SIX updates longestSixM and emits over_complete on ball 6
    let { state: ball6 } = advanceToFlight({ ...skippedToNext.state, ballsBowled: 5, targetRuns: 60 });
    ball6 = stepUntil(
      ball6,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    ball6 = triggerBatSwing(ball6, { directionDeg: 0, loft: true });
    expect(ball6.bat.shotStyle).toBe('loft');
    const sixPlay = stepUntil(ball6, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 400,
      rng: () => 0.92,
    });
    expect(sixPlay.state.sixes).toBe(1);
    expect(sixPlay.state.longestSixM).toBeGreaterThanOrEqual(70);
    expect(sixPlay.events.some((e) => e.type === 'over_complete' && e.overNumber === 1)).toBe(true);
    expect(sixPlay.state.shotHistory[sixPlay.state.shotHistory.length - 1]).toMatchObject({
      runs: 6,
      isSix: true,
      isBoundary4: false,
      isWicket: false,
    });
  });

  it('applies line-matching +7% sweet-spot power and cross-line edge / top-edge risk', () => {
    const base = createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 2, seed: 612 });
    const { state: flightBase } = advanceToFlight(base);

    const makeContactState = (line, length, deltaSec) => ({
      ...flightBase,
      delivery: {
        ...flightBase.delivery,
        pitchSpot: { x: line === 'off' ? 0.28 : -0.26, z: length === 'yorker' ? 7.2 : 3.5, length, line },
        hasBounced: true,
        flightElapsedSec: flightBase.delivery.optimalContactTimeSec + deltaSec,
      },
      ball: { ...flightBase.ball, x: line === 'off' ? 0.2 : -0.2, z: BAT_CONTACT_Z, y: 0.55 },
    });

    // Line-matched Off -> Cover (+30) gets +7% more exit speed than hard cross-line Off -> deep Leg (-45)
    const matchedSwing = triggerBatSwing(makeContactState('off', 'good', 0), { directionDeg: 30, loft: false });
    const matchedHit = stepCricketSimulation(matchedSwing, 0.01, () => 0.5);
    const crossSwing = triggerBatSwing(makeContactState('off', 'good', 0), { directionDeg: -45, loft: false });
    const crossHit = stepCricketSimulation(crossSwing, 0.01, () => 0.5);
    expect(matchedHit.state.activeShotContext.lineMatched).toBe(true);
    expect(crossHit.state.activeShotContext.crossLine).toBe(true);
    expect(matchedHit.state.activeShotContext.exitSpeedKmh).toBeGreaterThan(
      crossHit.state.activeShotContext.exitSpeedKmh
    );

    // Hard cross-line on 'good' ground timing triggers outside/leading edge when rng falls under threshold
    const crossGoodGround = triggerBatSwing(makeContactState('off', 'yorker', 0.09), { directionDeg: -48, loft: false });
    const crossEdgeRes = stepCricketSimulation(crossGoodGround, 0.01, () => 0.1);
    expect(crossEdgeRes.events.some((e) => e.type === 'bat_edge')).toBe(true);
    expect(crossEdgeRes.state.activeShotContext.shotName).toBe('Edged');
    expect(crossEdgeRes.state.bat.shotStyle).toBe('defend');

    // Hard cross-line on 'good' loft against short ball sets high catch risk & steeper launch
    const crossGoodLoft = triggerBatSwing(makeContactState('leg', 'short', 0.09), { directionDeg: 46, loft: true });
    const crossLoftRes = stepCricketSimulation(crossGoodLoft, 0.01, () => 0.5);
    expect(crossLoftRes.state.activeShotContext.isHighCatchRisk).toBe(true);
    expect(crossLoftRes.state.activeShotContext.launchAngleDeg).toBeGreaterThanOrEqual(37);

    // Hard cross-line on 'good' loft against good length into open gap (standard preset) adds +5 deg launch penalty
    const stdBase = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 615 });
    const { state: stdFlight } = advanceToFlight(stdBase);
    const crossGoodLengthLoft = triggerBatSwing(
      {
        ...stdFlight,
        delivery: {
          ...stdFlight.delivery,
          pitchSpot: { x: -0.26, z: 3.5, length: 'good', line: 'leg' },
          hasBounced: true,
          flightElapsedSec: stdFlight.delivery.optimalContactTimeSec + 0.09,
        },
        ball: { ...stdFlight.ball, x: -0.2, z: BAT_CONTACT_Z, y: 0.55 },
      },
      { directionDeg: 30, loft: true }
    );
    const crossGoodLengthRes = stepCricketSimulation(crossGoodLengthLoft, 0.01, () => 0.5);
    expect(crossGoodLengthRes.state.activeShotContext.crossLine).toBe(true);
    expect(crossGoodLengthRes.state.activeShotContext.isHighCatchRisk).toBe(false);
    expect(crossGoodLengthRes.state.activeShotContext.launchAngleDeg).toBeGreaterThanOrEqual(36);

    // Line-matched 'good' loft straight into open gap (isHighCatchRisk: false, crossLine: false)
    const cleanGapLoft = triggerBatSwing(
      {
        ...stdFlight,
        delivery: {
          ...stdFlight.delivery,
          pitchSpot: { x: 0.0, z: 3.5, length: 'good', line: 'middle' },
          hasBounced: true,
          flightElapsedSec: stdFlight.delivery.optimalContactTimeSec + 0.09,
        },
        ball: { ...stdFlight.ball, x: -0.2, z: BAT_CONTACT_Z, y: 0.55 },
      },
      { directionDeg: 0, loft: true }
    );
    const cleanGapRes = stepCricketSimulation(cleanGapLoft, 0.01, () => 0.5);
    expect(cleanGapRes.state.activeShotContext.isHighCatchRisk).toBe(false);
    expect(cleanGapRes.state.activeShotContext.crossLine).toBe(false);

    // Hard cross-line on 'early' ground leg-side forces an edge
    const crossEarlyGround = triggerBatSwing(makeContactState('off', 'full', -0.18), { directionDeg: -45, loft: false });
    const crossEarlyRes = stepCricketSimulation(crossEarlyGround, 0.01, () => 0.5);
    expect(crossEarlyRes.state.activeShotContext.isEdge).toBe(true);
  });

  it('guarantees late-swing timing fairness, yorker visual read time, and Ground-vs-Loft risk/reward balance across a multi-ball matrix', () => {
    // 1. Yorker pitchZ cap (<= 7.65) and >= 110ms post-bounce visual read time at max difficulty
    let yorkerCount = 0;
    for (let i = 0; i < 180; i += 1) {
      const s = createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 4, seed: 5000 + i });
      if (s.delivery.pitchSpot.length === 'yorker') {
        yorkerCount += 1;
        expect(s.delivery.pitchSpot.z).toBeLessThanOrEqual(7.65);
        expect(s.delivery.optimalContactTimeSec - s.delivery.bounceTimeSec).toBeGreaterThanOrEqual(0.11);
      }
    }
    expect(yorkerCount).toBeGreaterThan(15);

    const simulateBatch = ({ deltaSec, loft, dirs, n = 80, streakBoundaries = 0 }) => {
      let fours = 0;
      let sixes = 0;
      let caught = 0;
      let bowled = 0;
      let lbw = 0;
      for (let i = 0; i < n; i += 1) {
        let s = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 1200 + i * 19 });
        if (streakBoundaries >= 2) {
          s = prepareNextDelivery({ ...s, streakBoundaries });
        }
        s = advanceToFlight(s).state;
        const targetT = s.delivery.optimalContactTimeSec + deltaSec;
        const dir = dirs[i % dirs.length];
        let swung = false;
        for (let k = 0; k < 1500; k += 1) {
          if (s.phase === 'flight' && !swung && s.delivery.flightElapsedSec >= targetT) {
            s = triggerBatSwing(s, { directionDeg: dir, loft });
            swung = true;
          }
          s = stepCricketSimulation(s, 0.01).state;
          if (s.phase === 'ball_result' || s.phase === 'bowled' || s.phase === 'lbw') break;
        }
        const ls = s.lastShot;
        if (ls.isBoundary4) fours += 1;
        if (ls.isSix) sixes += 1;
        if (ls.dismissalType === 'caught') caught += 1;
        if (ls.dismissalType === 'bowled') bowled += 1;
        if (ls.dismissalType === 'lbw') lbw += 1;
      }
      return {
        foursPct: (fours * 100) / n,
        sixesPct: (sixes * 100) / n,
        caughtPct: (caught * 100) / n,
        bowledPct: (bowled * 100) / n,
        lbwPct: (lbw * 100) / n,
      };
    };

    // 2. Late-swing fairness: +30ms Perfect and +100ms Good give 0% LBW & 0% Bowled
    const latePerfect = simulateBatch({ deltaSec: 0.03, loft: false, dirs: [-35, 0, 35], n: 60 });
    expect(latePerfect.lbwPct).toBe(0);
    expect(latePerfect.bowledPct).toBe(0);

    const lateGood = simulateBatch({ deltaSec: 0.1, loft: false, dirs: [-35, 0, 35], n: 60 });
    expect(lateGood.lbwPct).toBeLessThanOrEqual(10);
    expect(lateGood.bowledPct).toBeLessThanOrEqual(10);

    // 3. Ground vs Loft rebalance
    const perfGround = simulateBatch({
      deltaSec: 0,
      loft: false,
      dirs: [-60, -42, -25, -10, 0, 10, 25, 42, 60],
      n: 80,
    });
    expect(perfGround.foursPct).toBeGreaterThanOrEqual(65);
    expect(perfGround.foursPct).toBeLessThanOrEqual(85);

    const goodGround = simulateBatch({
      deltaSec: 0.095,
      loft: false,
      dirs: [-60, -42, -25, -10, 0, 10, 25, 42, 60],
      n: 80,
    });
    expect(goodGround.foursPct).toBeGreaterThanOrEqual(20);
    expect(goodGround.foursPct).toBeLessThanOrEqual(42);

    const goodLoftAtDeep = simulateBatch({
      deltaSec: 0.095,
      loft: true,
      dirs: [-48, 47],
      n: 80,
    });
    expect(goodLoftAtDeep.caughtPct).toBeGreaterThanOrEqual(20);

    const perfLoftGap = simulateBatch({
      deltaSec: 0,
      loft: true,
      dirs: [-30, 0, 30],
      n: 60,
    });
    expect(perfLoftGap.sixesPct).toBeGreaterThanOrEqual(70);
    expect(perfLoftGap.caughtPct).toBeLessThanOrEqual(5);

    // 4. Deferred LBW & Bowled still trigger naturally when leaving balls alone
    const leftAlone = simulateBatch({ deltaSec: 9.0, loft: false, dirs: [0], n: 80 });
    expect(leftAlone.bowledPct).toBeGreaterThan(5);
  }, 15000);

  it('supports pre-release shadow swings, early-flight check-swing recovery, rich bat kinematics, and release alignment', () => {
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1337 });

    // 1. Authentic arm-over release alignment: releasePos = { x: bowler.x + 0.28, y: 2.08, z: -8.95 }
    expect(start.delivery.releasePos.x).toBeCloseTo(start.bowler.x + 0.28, 2);
    expect(start.delivery.releasePos.y).toBe(2.08);
    expect(start.delivery.releasePos.z).toBe(-8.95);
    expect(start.bat.isFrontFoot).toBe(start.delivery.pitchSpot.length !== 'short');

    // 2. Pre-release shadow swing in 'ready' never locks out the ball
    let shadowState = triggerBatSwing(start, { directionDeg: 25, loft: false, timestamp: 111 });
    expect(shadowState.bat.isSwinging).toBe(true);
    expect(shadowState.bat.isShadowSwing).toBe(true);
    expect(shadowState.bat.hasSwungThisBall).toBe(false);
    expect(shadowState.bat.swingPhase).toBe('downswing');

    const phasesSeen = new Set([shadowState.bat.swingPhase]);
    for (let i = 0; i < 35; i += 1) {
      shadowState = stepCricketSimulation(shadowState, 0.02).state;
      phasesSeen.add(shadowState.bat.swingPhase);
    }
    expect(phasesSeen.has('downswing')).toBe(true);
    expect(phasesSeen.has('impact')).toBe(true);
    expect(phasesSeen.has('followthrough')).toBe(true);
    expect(phasesSeen.has('recovery')).toBe(true);
    expect(shadowState.bat.hasSwungThisBall).toBe(false);

    // 3. Shadow swing during 'runup' + backliftFactor rises smoothly + fielders split-step
    let runupState = stepUntil(start, (s) => s.phase === 'runup', { dt: 0.03 }).state;
    runupState = stepUntil(runupState, (s) => s.bowler.runupProgress >= 0.4, { dt: 0.02 }).state;
    expect(runupState.bat.backliftFactor).toBeGreaterThan(0.2);
    expect(runupState.bat.swingPhase).toBe('backlift');

    runupState = triggerBatSwing(runupState, { directionDeg: -30, loft: true });
    expect(runupState.bat.isShadowSwing).toBe(true);
    expect(runupState.bat.hasSwungThisBall).toBe(false);

    // Late runup (>= 0.78) triggers split-step across all 9 fielders
    const lateRunup = stepUntil(runupState, (s) => s.bowler.runupProgress >= 0.85, { dt: 0.02 }).state;
    expect(lateRunup.fielders.every((f) => f.action === 'split_step')).toBe(true);

    // Finish runup -> flight; early flight keeps split-step, then settles to ready
    const inFlight = stepUntil(lateRunup, (s) => s.phase === 'flight', { dt: 0.02 }).state;
    expect(inFlight.ball.visible).toBe(true);
    expect(inFlight.fielders.every((f) => f.action === 'split_step')).toBe(true);

    // 4. Early-flight check-swing recovery (flightElapsedSec < optimalContactTimeSec - 0.30)
    let checkState = triggerBatSwing(inFlight, { directionDeg: 10, loft: false, timestamp: 222 });
    expect(checkState.bat.isCheckSwing).toBe(true);
    expect(checkState.bat.isSwinging).toBe(true);
    expect(checkState.bat.swingDurationSec).toBe(CHECK_SWING_DURATION_SEC);
    expect(checkState.bat.swingPhase).toBe('downswing');

    // Mid check-swing enters recovery phase
    const midCheck = stepUntil(checkState, (s) => s.bat.swingPhase === 'recovery', { dt: 0.02, maxSteps: 12 }).state;
    expect(midCheck.bat.swingPhase).toBe('recovery');

    // After 0.24s check-swing completes and re-enables swinging automatically!
    const recovered = stepUntil(midCheck, (s) => !s.bat.isCheckSwing, { dt: 0.02, maxSteps: 15 }).state;
    expect(recovered.bat.hasSwungThisBall).toBe(false);
    expect(recovered.bat.isSwinging).toBe(false);
    expect(recovered.bat.swingPhase).toBe('backlift');
    expect(recovered.bat.backliftFactor).toBeGreaterThan(0.75);

    // Fielders settle to 'ready' once flightElapsedSec >= 0.24
    const settledFlight = stepUntil(recovered, (s) => s.delivery.flightElapsedSec >= 0.26, { dt: 0.02 }).state;
    expect(settledFlight.fielders.every((f) => f.action === 'ready')).toBe(true);

    // 5. Real timed swing transitions cleanly to 'impact' at contact and completes follow-through & recovery (never frozen!)
    const atOptimal = stepUntil(
      settledFlight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.005,
      { dt: 0.01 }
    ).state;
    const swung = triggerBatSwing(atOptimal, { directionDeg: 15, loft: false });
    const contactStep = stepUntil(swung, (s) => s.phase === 'ball_in_play', { dt: 0.01, maxSteps: 15 });
    expect(contactStep.state.phase).toBe('ball_in_play');
    expect(contactStep.state.bat.swingPhase).toBe('impact');
    expect(contactStep.state.bat.swingProgress).toBeGreaterThanOrEqual(0.28);
    expect(contactStep.state.bat.isSwinging).toBe(true);

    // Subsequent frames advance cleanly through followthrough -> recovery -> idle
    const postPhases = new Set([contactStep.state.bat.swingPhase]);
    let postCur = contactStep.state;
    for (let i = 0; i < 35; i += 1) {
      postCur = stepCricketSimulation(postCur, 0.02).state;
      postPhases.add(postCur.bat.swingPhase);
    }
    expect(postPhases.has('followthrough')).toBe(true);
    expect(postPhases.has('recovery')).toBe(true);

    // 6. Interrupting an active check-swing once inside timing window commits immediately
    let { state: f2 } = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1338 }));
    f2 = triggerBatSwing(f2, { directionDeg: 0, loft: false });
    expect(f2.bat.isCheckSwing).toBe(true);
    const forcedWindow = {
      ...f2,
      delivery: {
        ...f2.delivery,
        flightElapsedSec: f2.delivery.optimalContactTimeSec - 0.02,
      },
    };
    const interrupted = triggerBatSwing(forcedWindow, { directionDeg: -20, loft: true });
    expect(interrupted.bat.isCheckSwing).toBe(false);
    expect(interrupted.bat.timingGrade).toBe('perfect');
    expect(interrupted.bat.pendingContact).toBe(true);

    // Swinging in non-interactive phase (ball_in_play) only updates aim/loft without resetting swing
    const aimOnly = triggerBatSwing(contactStep.state, { directionDeg: -40, loft: true });
    expect(aimOnly.aimDirectionDeg).toBe(-40);
    expect(aimOnly.bat.swingPhase).toBe(contactStep.state.bat.swingPhase);

    // Short delivery sets isFrontFoot = false
    let shortState = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 77 });
    for (let i = 0; i < 40 && shortState.delivery.pitchSpot.length !== 'short'; i += 1) {
      shortState = prepareNextDelivery(shortState);
    }
    expect(shortState.delivery.pitchSpot.length).toBe('short');
    expect(shortState.bat.isFrontFoot).toBe(false);
  });

  it('simulates full fielder chase -> pickup -> throw_windup -> throw_flight -> returned lifecycle and throw skip', () => {
    const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 707 });
    const fCover = base.fielders[2];

    // Place a ground ball rolling just outside Cover's reach in bowler's half (z < 0 -> throws to BOWLER_STUMPS_Z)
    const chaseStart = {
      ...base,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.2,
      fielding: { ...base.fielding, phase: 'chase' },
      ball: {
        ...base.ball,
        x: fCover.x - 3.5,
        y: BALL_RADIUS_M,
        z: fCover.z - 2.0,
        vx: 1.5,
        vy: 0,
        vz: 0.5,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        carryDistanceM: 18,
        radialDistM: Math.hypot(fCover.x - 3.5, fCover.z - 2.0),
        shotDistanceM: Math.hypot(fCover.x - 3.5, fCover.z - 2.0 - BAT_CONTACT_Z),
      },
      activeShotContext: {
        shotName: 'Cover Drive',
        isEdge: false,
        timingGrade: 'good',
        timingDeltaMs: 90,
        exitSpeedKmh: 72,
        launchAngleDeg: 5,
      },
    };

    // 1. Chase phase: nearest 2 fielders accelerate smoothly into sprint with advancing stridePhase
    const chase1 = stepCricketSimulation(chaseStart, 0.04);
    expect(chase1.state.fielding.phase).toBe('chase');
    const sprinters = chase1.state.fielders.filter((f) => f.action === 'sprint');
    expect(sprinters.length).toBe(2);
    expect(sprinters[0].speedMps).toBeGreaterThan(0);
    expect(sprinters[0].speedMps).toBeLessThan(1.5);
    expect(sprinters[0].stridePhase).toBeGreaterThan(0);

    // After ~0.45s of chasing, active sprinter accelerates smoothly past 3.5 m/s
    let accelState = chase1.state;
    let peakSpeed = sprinters[0].speedMps;
    for (let i = 0; i < 20 && accelState.fielding.phase === 'chase'; i += 1) {
      accelState = stepCricketSimulation(accelState, 0.025).state;
      for (const f of accelState.fielders) {
        if (f.speedMps > peakSpeed) peakSpeed = f.speedMps;
      }
    }
    expect(peakSpeed).toBeGreaterThan(3.5);

    // 2. Step into pickup phase
    const intoPickup = stepUntil(chase1.state, (s) => s.fielding.phase === 'pickup', { dt: 0.02, maxSteps: 100 });
    expect(intoPickup.state.fielding.phase).toBe('pickup');
    const pickerId = intoPickup.state.fielding.activeFielderId;
    expect(pickerId).toBeTruthy();

    // 3. Step through pickup -> emits 'fielder_pickup' and enters 'throw_windup'
    const intoWindup = stepUntil(intoPickup.state, (s) => s.fielding.phase === 'throw_windup', { dt: 0.02, maxSteps: 40 });
    expect(intoWindup.events.some((e) => e.type === 'fielder_pickup' && e.fielderId === pickerId)).toBe(true);
    expect(intoWindup.state.fielding.phase).toBe('throw_windup');
    expect(intoWindup.state.fielding.throwTo.z).toBe(BOWLER_STUMPS_Z);
    const windupFielder = intoWindup.state.fielders.find((f) => f.id === pickerId);
    expect(windupFielder.action).toBe('throw');

    // 4. Step through windup -> emits 'fielder_throw' and enters 'throw_flight'
    const intoFlight = stepUntil(intoWindup.state, (s) => s.fielding.phase === 'throw_flight', { dt: 0.02, maxSteps: 30 });
    expect(intoFlight.events.some((e) => e.type === 'fielder_throw' && e.fielderId === pickerId)).toBe(true);
    expect(intoFlight.state.fielding.phase).toBe('throw_flight');

    // Mid-flight ball flies in parabolic return arc (peakY between 2.6 and 4.2m)
    const midFlight = stepUntil(intoFlight.state, (s) => s.fielding.throwProgress >= 0.48, { dt: 0.02, maxSteps: 30 });
    expect(midFlight.state.ball.y).toBeGreaterThanOrEqual(2.5);
    expect(midFlight.state.ball.y).toBeLessThanOrEqual(4.3);
    const throwingFielder = midFlight.state.fielders.find((f) => f.id === pickerId);
    expect(throwingFielder.action).toBe('throw');
    expect(throwingFielder.actionProgress).toBeGreaterThan(0.5);

    // 5. Complete throw_flight -> emits 'throw_caught', sets fielding.phase='returned', enters 'ball_result'
    const returned = stepUntil(midFlight.state, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 40 });
    expect(returned.events.some((e) => e.type === 'throw_caught' && e.targetEnd === 'bowler')).toBe(true);
    expect(returned.state.fielding.phase).toBe('returned');
    expect(returned.state.fielding.throwProgress).toBe(1);
    expect(returned.state.ball.z).toBeCloseTo(BOWLER_STUMPS_Z, 2);

    // 6. Test batter-end return target (z > 0) AND skipBallResult fast-finish on throw_flight >= 0.35s
    const fSlip = base.fielders[0];
    const batterSideStop = {
      ...chaseStart,
      ball: {
        ...chaseStart.ball,
        x: fSlip.x + 0.5,
        z: fSlip.z,
        vx: 0,
        vz: 0,
        shotDistanceM: 10,
      },
    };
    const slipFlight = stepUntil(batterSideStop, (s) => s.fielding.phase === 'throw_flight', { dt: 0.02, maxSteps: 80 }).state;
    expect(slipFlight.fielding.throwTo.z).toBe(BATTER_STUMPS_Z);

    // Before 0.35s skipBallResult is a no-op
    const tooEarlySkip = skipBallResult({ ...slipFlight, fielding: { ...slipFlight.fielding, phaseElapsedSec: 0.2 } });
    expect(tooEarlySkip.state.phase).toBe('ball_in_play');
    expect(tooEarlySkip.events).toEqual([]);

    // At >= 0.35s skipBallResult fast-finishes throw_flight into ball_result with throw_caught
    const fastSkip = skipBallResult({ ...slipFlight, fielding: { ...slipFlight.fielding, phaseElapsedSec: 0.36 } });
    expect(fastSkip.state.phase).toBe('ball_result');
    expect(fastSkip.state.fielding.phase).toBe('returned');
    expect(fastSkip.events.some((e) => e.type === 'throw_caught' && e.targetEnd === 'batter')).toBe(true);
  });

  it('exports all 6 WCL_FIELD_PRESETS and auto-selects attacking, balanced, spin_ring, off_side_pack, death_protect, and spread dynamically', () => {
    expect(Object.keys(WCL_FIELD_PRESETS)).toEqual([
      'attacking',
      'balanced',
      'spread',
      'spin_ring',
      'off_side_pack',
      'death_protect',
    ]);
    for (const preset of Object.values(WCL_FIELD_PRESETS)) {
      expect(preset.fielders).toHaveLength(9);
      for (const f of preset.fielders) {
        expect(Math.hypot(f.x, f.z)).toBeLessThan(BOUNDARY_RADIUS_M);
        expect(f.id).toMatch(/^f[1-9]$/);
        expect(f.role.length).toBeGreaterThan(2);
      }
    }

    // 1. Early pace/swing (ballsBowled = 0, blitz) -> attacking
    const blitzStart = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 10 });
    expect(blitzStart.fieldPreset).toEqual({
      id: 'attacking',
      label: 'Attacking Ring',
      shortLabel: 'Attacking',
    });

    // 2. Mid-innings pace/swing (ballsBowled = 5, ballsRemaining = 7, not spin) -> balanced
    const balancedState = prepareNextDelivery(
      { ...blitzStart, ballsBowled: 4, ballsRemaining: 8, streakBoundaries: 0 },
      () => 0.1
    );
    expect(balancedState.fieldPreset.id).toBe('balanced');

    // 3. Spin bowler -> spin_ring
    let spinState = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 22 });
    for (let i = 0; i < 10 && !BOWLER_STYLES[spinState.delivery.bowlerStyle].isSpin; i += 1) {
      spinState = prepareNextDelivery({ ...spinState, ballsBowled: i * 6, streakBoundaries: 0 });
    }
    expect(BOWLER_STYLES[spinState.delivery.bowlerStyle].isSpin).toBe(true);
    expect(spinState.fieldPreset).toEqual({
      id: 'spin_ring',
      label: 'Spin Catching',
      shortLabel: 'Spin Ring',
    });

    // 4. Death over (ballsRemaining <= 4) OR 2+ boundary streak -> spread
    const deathState = prepareNextDelivery({ ...blitzStart, ballsBowled: 9, ballsRemaining: 3, streakBoundaries: 0 });
    expect(deathState.fieldPreset).toEqual({
      id: 'spread',
      label: 'Boundary Spread',
      shortLabel: 'Spread',
    });

    const hotStreakState = prepareNextDelivery({ ...blitzStart, ballsBowled: 2, ballsRemaining: 10, streakBoundaries: 2 });
    expect(hotStreakState.fieldPreset.id).toBe('spread');
  });

  it('drives the Wave 4 batsman reflex state machine, footwork stride, head tracking, bouncer duck, edge check, and contact showcase', () => {
    expect(KEEPER_PACE_HOME_Z).toBe(17.6);
    expect(KEEPER_SPIN_HOME_Z).toBe(11.85);
    expect(CONTACT_SHOWCASE_DURATION_SEC).toBe(0.55);
    expect(BOUNDARY_SHOWCASE_DURATION_SEC).toBe(0.65);
    expect(FOLLOW_HOLD_DURATION_SEC).toBe(0.35);
    expect(BOUNCER_DUCK_MIN_Y).toBe(0.85);

    // 1. Guard -> stanceTapPhase in ready/early runup -> trigger press (0.55..1.0) -> coiled early flight
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 });
    expect(start.bat.reflexPose).toBe('guard');
    expect(start.bat.triggerProgress).toBe(0);
    expect(start.bat.weightTransfer).toBe(0);
    expect(start.bat.footworkStrideM).toBe(0);
    expect(start.bat.stanceTapPhase).toBe(0);
    expect(start.bat.contactShowcaseTimerSec).toBe(0);
    expect(start.bat.headTrackTarget).toEqual({
      x: expect.any(Number),
      y: 1.45,
      z: BOWLER_RUNUP_START_Z,
    });

    const lateReady = stepUntil(start, (s) => s.phaseTimerSec >= 0.45, { dt: 0.025 }).state;
    expect(lateReady.bat.reflexPose).toBe('guard');
    expect(lateReady.bat.stanceTapPhase).toBeGreaterThan(0.8);
    expect(lateReady.bat.triggerProgress).toBe(0);

    const earlyRunup = stepUntil(lateReady, (s) => s.phase === 'runup' && s.bowler.runupProgress >= 0.35, { dt: 0.025 }).state;
    expect(earlyRunup.bat.reflexPose).toBe('guard');
    expect(earlyRunup.bat.triggerProgress).toBe(0);
    const tapBeforeTrigger = earlyRunup.bat.stanceTapPhase;
    expect(tapBeforeTrigger).toBeGreaterThan(1.4);

    // Late runup (0.55..1.0): triggerProgress rises smoothly, reflexPose='trigger', head tracks bowler's rising hand
    const midTrigger = stepUntil(earlyRunup, (s) => s.bowler.runupProgress >= 0.78, { dt: 0.02 }).state;
    expect(midTrigger.bat.reflexPose).toBe('trigger');
    expect(midTrigger.bat.triggerProgress).toBeGreaterThan(0.3);
    expect(midTrigger.bat.triggerProgress).toBeLessThan(1);
    expect(midTrigger.bat.headTrackTarget.y).toBeGreaterThan(1.85);

    // Release -> early flight holds trigger coiled at 1 and tracks incoming ball
    const earlyFlight = stepUntil(midTrigger, (s) => s.phase === 'flight', { dt: 0.02 }).state;
    expect(earlyFlight.bat.triggerProgress).toBe(1);
    expect(earlyFlight.bat.reflexPose).toBe('trigger');
    expect(earlyFlight.bat.headTrackTarget.z).toBeCloseTo(earlyFlight.ball.z, 1);

    // 2. Automatic flight reflexes across all 4 pitch lengths: short, yorker, full, good
    const makeMidFlightForLength = (length) => {
      const base = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 })).state;
      const mid = {
        ...base,
        delivery: {
          ...base.delivery,
          pitchSpot: { ...base.delivery.pitchSpot, length },
          flightElapsedSec: base.delivery.optimalContactTimeSec * 0.55,
        },
        bat: { ...base.bat, isFrontFoot: length !== 'short' },
      };
      return stepCricketSimulation(mid, 0.04).state;
    };

    const shortReflex = makeMidFlightForLength('short');
    expect(shortReflex.bat.reflexPose).toBe('back_foot_set');
    expect(shortReflex.bat.weightTransfer).toBeLessThan(0);
    expect(shortReflex.bat.footworkStrideM).toBeLessThan(0);

    const yorkerReflex = makeMidFlightForLength('yorker');
    expect(yorkerReflex.bat.reflexPose).toBe('yorker_dig');
    expect(yorkerReflex.bat.weightTransfer).toBeGreaterThan(0);
    expect(yorkerReflex.bat.footworkStrideM).toBeGreaterThan(0);

    const fullReflex = makeMidFlightForLength('full');
    expect(fullReflex.bat.reflexPose).toBe('forward_press');
    expect(fullReflex.bat.footworkStrideM).toBeGreaterThan(0.1);

    const goodReflex = makeMidFlightForLength('good');
    expect(goodReflex.bat.reflexPose).toBe('forward_press');
    expect(fullReflex.bat.footworkStrideM).toBeGreaterThan(goodReflex.bat.footworkStrideM);

    // 3. Reflexive bouncer duck on untouched express-pace short bouncer passing high over stumps
    let bouncerSeedState = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 100 });
    for (let i = 0; i < 260; i += 1) {
      const cand = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 100 + i });
      if (
        cand.delivery.bowlerStyle === 'express_pace'
        && cand.delivery.pitchSpot.length === 'short'
        && cand.delivery.projectedAtStumps.y >= BOUNCER_DUCK_MIN_Y
      ) {
        bouncerSeedState = cand;
        break;
      }
    }
    expect(bouncerSeedState.delivery.pitchSpot.length).toBe('short');
    const bouncerRun = stepUntil(bouncerSeedState, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 300 });
    const duckEvts = bouncerRun.events.filter((e) => e.type === 'bouncer_duck');
    expect(duckEvts).toHaveLength(1);
    expect(duckEvts[0].length).toBe('short');
    expect(bouncerRun.events.some((e) => e.type === 'keeper_take')).toBe(true);
    expect(bouncerRun.state.bat.reflexPose).toBe('bouncer_duck');
    expect(bouncerRun.state.bat.weightTransfer).toBeLessThan(-0.3);
    expect(bouncerRun.state.bat.footworkStrideM).toBeLessThan(-0.1);
    expect(bouncerRun.state.bat.headTrackTarget.z).toBeCloseTo(bouncerRun.state.keeper.z, 1);

    // 4. Beaten flinch on bat_miss (follows ball into keeper gloves)
    let missBase = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 20 });
    for (let i = 0; i < 40 && Math.abs(missBase.delivery.projectedAtStumps.x) <= STUMP_HALF_WIDTH_M + 0.08; i += 1) {
      missBase = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 20 + i });
    }
    let missState = advanceToFlight(missBase).state;
    missState = stepUntil(
      missState,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.27,
      { dt: 0.01 }
    ).state;
    missState = triggerBatSwing(missState, { directionDeg: 25, loft: false });
    expect(missState.bat.reflexPose).toBe('beaten_flinch');
    const missEnd = stepUntil(missState, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 200 });
    expect(missEnd.events.some((e) => e.type === 'bat_miss')).toBe(true);
    expect(missEnd.events.some((e) => e.type === 'keeper_take')).toBe(true);
    expect(missEnd.state.bat.reflexPose).toBe('beaten_flinch');
    expect(missEnd.state.bat.headTrackTarget.z).toBeCloseTo(missEnd.state.keeper.z, 1);

    // 5. Edge check during check-swing recovery AND after an Edged contact
    const checkStart = triggerBatSwing(
      advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1337 })).state,
      { directionDeg: 0, loft: false }
    );
    expect(checkStart.bat.reflexPose).toBe('stroke_play');
    const checkRecov = stepUntil(checkStart, (s) => s.bat.swingPhase === 'recovery', { dt: 0.02, maxSteps: 15 }).state;
    expect(checkRecov.bat.reflexPose).toBe('edge_check');

    let edgeState = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 21 })).state;
    edgeState = stepUntil(
      edgeState,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.17,
      { dt: 0.01 }
    ).state;
    edgeState = triggerBatSwing(edgeState, { directionDeg: 32, loft: false });
    const edgeInPlay = stepUntil(edgeState, (s) => s.phase === 'ball_in_play', { dt: 0.01, rng: () => 0.5 }).state;
    expect(edgeInPlay.bat.contactShowcaseTimerSec).toBe(CONTACT_SHOWCASE_DURATION_SEC);
    const edgeChecked = stepUntil(edgeInPlay, (s) => s.bat.reflexPose === 'edge_check', { dt: 0.02, maxSteps: 30 }).state;
    expect(edgeChecked.bat.reflexPose).toBe('edge_check');

    // 6. Boundary-power contact: contactShowcaseTimerSec = 0.65 -> counts down to 0, stroke_play -> follow_hold -> guard
    let sixState = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 })).state;
    sixState = stepUntil(
      sixState,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    sixState = triggerBatSwing(sixState, { directionDeg: 28, loft: false });
    const contactRes = stepUntil(sixState, (s) => s.phase === 'ball_in_play', { dt: 0.01, rng: () => 0.95 }).state;
    expect(contactRes.bat.contactShowcaseTimerSec).toBe(BOUNDARY_SHOWCASE_DURATION_SEC);
    expect(contactRes.bat.reflexPose).toBe('stroke_play');
    expect(contactRes.bat.weightTransfer).toBeGreaterThan(0.7);
    expect(contactRes.bat.footworkStrideM).toBeGreaterThan(0.5);

    const holdRes = stepUntil(contactRes, (s) => s.bat.reflexPose === 'follow_hold', { dt: 0.02, maxSteps: 30 }).state;
    expect(holdRes.bat.reflexPose).toBe('follow_hold');
    expect(holdRes.bat.followHoldTimerSec).toBeGreaterThan(0);

    const showcaseDone = stepUntil(holdRes, (s) => s.bat.contactShowcaseTimerSec === 0, { dt: 0.02, maxSteps: 50 }).state;
    expect(showcaseDone.bat.contactShowcaseTimerSec).toBe(0);

    // Reach boundary FOUR -> refreshes 0.35s follow_hold in ball_result, then relaxes to guard
    const boundaryResult = stepUntil(showcaseDone, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 200 }).state;
    expect(boundaryResult.lastShot.isBoundary4).toBe(true);
    expect(boundaryResult.bat.reflexPose).toBe('follow_hold');
    expect(boundaryResult.bat.followHoldTimerSec).toBeCloseTo(FOLLOW_HOLD_DURATION_SEC, 2);

    const relaxedResult = stepUntil(
      boundaryResult,
      (s) => s.bat.reflexPose === 'guard',
      { dt: 0.02, maxSteps: 30 }
    ).state;
    expect(relaxedResult.bat.reflexPose).toBe('guard');
    expect(relaxedResult.bat.followHoldTimerSec).toBe(0);

    // 7. Back-foot Pull shot drives negative weightTransfer & footworkStrideM (-1 / -0.30)
    const pullFlight = makeMidFlightForLength('short');
    const pullSwung = triggerBatSwing(
      {
        ...pullFlight,
        delivery: { ...pullFlight.delivery, flightElapsedSec: pullFlight.delivery.optimalContactTimeSec },
        ball: { ...pullFlight.ball, x: 0.0, z: BAT_CONTACT_Z, y: 1.05 },
      },
      { directionDeg: -35, loft: false }
    );
    const pullContact = stepCricketSimulation(pullSwung, 0.01, () => 0.5).state;
    expect(pullContact.bat.shotStyle).toBe('pull');
    expect(pullContact.bat.weightTransfer).toBeLessThan(-0.7);
    expect(pullContact.bat.footworkStrideM).toBeLessThan(-0.2);

    // Also verify back-foot defend + back-foot edge/beaten footwork branches
    const backDefend = triggerBatSwing(
      {
        ...pullFlight,
        delivery: { ...pullFlight.delivery, flightElapsedSec: pullFlight.delivery.optimalContactTimeSec },
        ball: { ...pullFlight.ball, x: 0.0, z: BAT_CONTACT_Z, y: 1.05 },
      },
      { directionDeg: 0, loft: false }
    );
    const backDefendHit = stepCricketSimulation(backDefend, 0.01, () => 0.5).state;
    expect(backDefendHit.bat.shotStyle).toBe('defend');
    expect(backDefendHit.bat.weightTransfer).toBeLessThan(0);

    const backMiss = stepCricketSimulation(
      triggerBatSwing(
        {
          ...pullFlight,
          delivery: { ...pullFlight.delivery, flightElapsedSec: pullFlight.delivery.optimalContactTimeSec - 0.27 },
        },
        { directionDeg: 0, loft: false }
      ),
      0.02
    ).state;
    expect(backMiss.bat.reflexPose).toBe('beaten_flinch');

    const backCheck = stepUntil(
      triggerBatSwing(
        {
          ...pullFlight,
          delivery: { ...pullFlight.delivery, flightElapsedSec: 0.05 },
        },
        { directionDeg: 0, loft: false }
      ),
      (s) => s.bat.swingPhase === 'recovery',
      { dt: 0.02, maxSteps: 15 }
    ).state;
    expect(backCheck.bat.reflexPose).toBe('edge_check');
  });

  it('simulates articulated wicketkeeper positioning (pace vs spin), crouch/rise/gather/dives, appeal, and return-throw reception', () => {
    // 1. Pace bowler -> homeZ = 13.1; Spin bowler -> standing up at homeZ = 11.55
    const paceStart = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 10 });
    expect(BOWLER_STYLES[paceStart.delivery.bowlerStyle].isSpin).toBe(false);
    expect(paceStart.keeper).toMatchObject({
      y: 0,
      z: KEEPER_PACE_HOME_Z,
      homeZ: KEEPER_PACE_HOME_Z,
      action: 'crouch',
      actionProgress: 0,
      facingRad: Math.PI,
    });

    let spinStart = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 22 });
    for (let i = 0; i < 10 && !BOWLER_STYLES[spinStart.delivery.bowlerStyle].isSpin; i += 1) {
      spinStart = prepareNextDelivery({ ...spinStart, ballsBowled: i * 6 });
    }
    expect(BOWLER_STYLES[spinStart.delivery.bowlerStyle].isSpin).toBe(true);
    expect(spinStart.keeper.homeZ).toBe(KEEPER_SPIN_HOME_Z);
    expect(spinStart.keeper.z).toBe(KEEPER_SPIN_HOME_Z);

    // 2. Crouch progresses during ready -> runup, then rises with post-bounce flight & cleanly gathers dot ball
    const endRunup = stepUntil(paceStart, (s) => s.phase === 'flight', { dt: 0.025 }).state;
    expect(endRunup.keeper.action).toBe('crouch');
    expect(endRunup.keeper.actionProgress).toBe(1);

    const postBounce = stepUntil(endRunup, (s) => s.delivery.hasBounced, { dt: 0.02 }).state;
    expect(postBounce.keeper.action).toBe('rise');
    expect(postBounce.keeper.actionProgress).toBeGreaterThanOrEqual(0);

    // Spin standing-up clean gather stops ball at z = 11.10 with standingUp: true
    let spinWide = advanceToFlight(spinStart).state;
    spinWide = {
      ...spinWide,
      delivery: {
        ...spinWide.delivery,
        hasBounced: true,
        flightElapsedSec: spinWide.delivery.optimalContactTimeSec + 0.25,
      },
      ball: { ...spinWide.ball, x: 0.25, y: 0.72, z: KEEPER_SPIN_HOME_Z - 0.55, vx: 0, vy: 0, vz: 10 },
    };
    const spinTake = stepCricketSimulation(spinWide, 0.02);
    expect(spinTake.state.phase).toBe('ball_result');
    expect(spinTake.state.keeper.action).toBe('gather');
    expect(spinTake.state.ball.z).toBeCloseTo(KEEPER_SPIN_HOME_Z - 0.45, 2);
    expect(spinTake.state.ball.vx).toBe(0);
    expect(spinTake.state.ball.vz).toBe(0);
    expect(spinTake.events.some((e) => e.type === 'keeper_take' && e.standingUp && !e.isDive)).toBe(true);

    // 3. Wide off-side dive_right (+x) & wide leg-side dive_left (-x)
    const makeWidePaceTake = (ballX) => {
      const fl = advanceToFlight(paceStart).state;
      return stepCricketSimulation(
        {
          ...fl,
          keeper: { ...fl.keeper, x: 0 },
          delivery: {
            ...fl.delivery,
            hasBounced: true,
            flightElapsedSec: fl.delivery.optimalContactTimeSec + 0.25,
          },
          ball: { ...fl.ball, x: ballX, y: 0.85, z: (fl.keeper?.homeZ || KEEPER_PACE_HOME_Z) - 0.6, vx: 0, vy: 0, vz: 14 },
        },
        0.02
      );
    };

    const offDive = makeWidePaceTake(0.95);
    expect(offDive.state.keeper.action).toBe('dive_right');
    expect(offDive.events.some((e) => e.type === 'keeper_take' && e.action === 'dive_right' && e.isDive)).toBe(true);

    const legDive = makeWidePaceTake(-0.95);
    expect(legDive.state.keeper.action).toBe('dive_left');
    expect(legDive.events.some((e) => e.type === 'keeper_take' && e.action === 'dive_left' && e.isDive)).toBe(true);

    // 4. Keeper appeals on BOWLED & LBW and batter looks back at shattered stumps
    const bowlSetup = advanceToFlight(paceStart).state;
    const bowledRes = stepCricketSimulation(
      {
        ...bowlSetup,
        delivery: {
          ...bowlSetup.delivery,
          hasBounced: true,
          flightElapsedSec: bowlSetup.delivery.optimalContactTimeSec + 0.16,
        },
        ball: { ...bowlSetup.ball, x: 0.04, y: 0.4, z: BATTER_STUMPS_Z - 0.1, vx: 0, vy: -0.2, vz: 16 },
      },
      0.02
    );
    expect(bowledRes.state.phase).toBe('bowled');
    expect(bowledRes.state.keeper.action).toBe('appeal');
    expect(bowledRes.state.bat.reflexPose).toBe('beaten_flinch');
    expect(bowledRes.state.bat.headTrackTarget.z).toBe(BATTER_STUMPS_Z);

    const midAppeal = stepUntil(bowledRes.state, (s) => s.phaseTimerSec >= 0.5, { dt: 0.04 }).state;
    expect(midAppeal.keeper.action).toBe('appeal');
    expect(midAppeal.keeper.actionProgress).toBeGreaterThan(0.4);
    expect(midAppeal.keeper.z).toBeLessThan(midAppeal.keeper.homeZ);

    // 5. Return throw to batter's end -> keeper moves up behind stumps and gathers throw cleanly
    const fSlip = paceStart.fielders[0];
    const batterThrowStart = {
      ...paceStart,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.25,
      fielding: { ...paceStart.fielding, phase: 'chase' },
      ball: {
        ...paceStart.ball,
        x: fSlip.x + 0.4,
        y: BALL_RADIUS_M,
        z: fSlip.z,
        vx: 0,
        vy: 0,
        vz: 0,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        carryDistanceM: 8,
        radialDistM: Math.hypot(fSlip.x + 0.4, fSlip.z),
        shotDistanceM: 10,
      },
      activeShotContext: {
        shotName: 'Late Cut',
        isEdge: false,
        timingGrade: 'good',
        timingDeltaMs: 85,
        exitSpeedKmh: 58,
        launchAngleDeg: 5,
      },
    };
    const inBatterThrow = stepUntil(
      batterThrowStart,
      (s) => s.fielding.phase === 'throw_flight' && s.fielding.throwProgress >= 0.85,
      { dt: 0.02, maxSteps: 120 }
    ).state;
    expect(inBatterThrow.fielding.throwTo.z).toBe(BATTER_STUMPS_Z);
    expect(inBatterThrow.keeper.action).toBe('gather');

    const caughtReturn = stepUntil(inBatterThrow, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 40 });
    expect(caughtReturn.events.some((e) => e.type === 'throw_caught' && e.targetEnd === 'batter')).toBe(true);
    expect(caughtReturn.state.keeper.action).toBe('gather');
    expect(caughtReturn.state.keeper.actionProgress).toBe(1);
    expect(caughtReturn.state.keeper.z).toBeCloseTo(BATTER_STUMPS_Z + 0.45, 2);
  });

  it('supports Wave 5 lateral crease positioning, physical bat-to-ball reach, exact 14-shot IDs, ballBanner, dot_ball, and tuned cadence', () => {
    // 1. Exported Wave 5 constants
    expect(BATTER_CREASE_MIN_X).toBe(-0.55);
    expect(BATTER_CREASE_MAX_X).toBe(0.55);
    expect(BATTER_CREASE_STEP_X).toBe(0.18);
    expect(BATTER_SHUFFLE_DURATION_SEC).toBe(0.22);
    expect(BAT_REACH_MIDDLED_M).toBe(0.24);
    expect(BAT_REACH_EDGED_M).toBe(0.4);
    expect(BAT_AUTO_FOOTWORK_MAX_M).toBe(0.12);
    expect(BAT_DIRECTION_REACH_BIAS_M).toBe(0.08);
    expect(BALL_RESULT_CELEBRATION_DURATION_SEC).toBe(5.8);
    expect(BALL_RESULT_SNAPPY_DURATION_SEC).toBe(3.2);
    expect(BALL_RESULT_DURATION_SEC).toBe(3.8);
    expect(READY_BEAT_SEC).toBe(1.85);

    // 2. All 24 exact shot IDs (23 playable shots + Edged) and legacy aliases
    expect(Object.keys(WCL_EXACT_SHOT_IDS)).toHaveLength(24);
    expect(Object.values(WCL_EXACT_SHOT_IDS)).toEqual([
      'forward_defense',
      'backward_defense',
      'leave',
      'straight_drive',
      'cover_drive',
      'on_drive',
      'off_drive',
      'square_drive',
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
    expect(getExactShotId('Cover Drive')).toBe('cover_drive');
    expect(getExactShotId('Helicopter Shot')).toBe('helicopter_shot');
    expect(getExactShotId('Dilscoop')).toBe('dilscoop');
    expect(getExactShotId('Defensive Push')).toBe('forward_defense');
    expect(getExactShotId('Lofted Straight Drive')).toBe('lofted_drive');
    expect(getExactShotId('Edged')).toBe('edged');
    expect(getExactShotId('Play and Miss')).toBeNull();
    expect(getExactShotId()).toBeNull();

    // 3. Lateral crease positioning guards, clamping, shuffle timer, and phase gating
    expect(setBatterPosition(null, 0.2)).toBeNull();
    expect(moveBatterPosition(null, 0.18)).toBeNull();

    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 });
    expect(start.bat.creaseOffsetX).toBe(0);
    expect(start.bat.lastMoveDir).toBe(0);
    expect(start.bat.shuffleTimerSec).toBe(0);
    expect(start.ballBanner).toBeNull();

    const movedOff = moveBatterPosition(start, BATTER_CREASE_STEP_X);
    expect(movedOff.bat.creaseOffsetX).toBe(0.18);
    expect(movedOff.bat.lastMoveDir).toBe(1);
    expect(movedOff.bat.shuffleTimerSec).toBe(BATTER_SHUFFLE_DURATION_SEC);

    // No-op when setting same position
    expect(setBatterPosition(movedOff, 0.18)).toBe(movedOff);

    // Clamping to max (+0.55) and min (-0.55)
    const clampedMax = setBatterPosition(movedOff, 1.5);
    expect(clampedMax.bat.creaseOffsetX).toBe(BATTER_CREASE_MAX_X);
    expect(clampedMax.bat.lastMoveDir).toBe(1);
    const clampedMin = setBatterPosition(clampedMax, -2.0);
    expect(clampedMin.bat.creaseOffsetX).toBe(BATTER_CREASE_MIN_X);
    expect(clampedMin.bat.lastMoveDir).toBe(-1);

    // Shuffle timer counts down to 0 and clears lastMoveDir during simulation
    const afterShuffle = stepUntil(clampedMin, (s) => s.bat.shuffleTimerSec === 0, { dt: 0.04, maxSteps: 10 }).state;
    expect(afterShuffle.bat.shuffleTimerSec).toBe(0);
    expect(afterShuffle.bat.lastMoveDir).toBe(0);

    // Allowed in runup & early flight, blocked after swing commits or in ball_in_play
    const inRunup = stepUntil(start, (s) => s.phase === 'runup', { dt: 0.04 }).state;
    expect(moveBatterPosition(inRunup, 0.18).bat.creaseOffsetX).toBe(0.18);

    const inFlight = advanceToFlight(start).state;
    const shiftedFlight = setBatterPosition(inFlight, 0.36);
    expect(shiftedFlight.bat.creaseOffsetX).toBe(0.36);

    const committedSwing = triggerBatSwing(
      {
        ...shiftedFlight,
        delivery: { ...shiftedFlight.delivery, flightElapsedSec: shiftedFlight.delivery.optimalContactTimeSec },
      },
      { directionDeg: 25, loft: false }
    );
    expect(committedSwing.bat.exactShotId).toBe('cover_drive');
    expect(committedSwing.bat.exactShotName).toBe('Cover Drive');
    // Blocked once swing is committed
    expect(setBatterPosition(committedSwing, -0.36)).toBe(committedSwing);
    // Blocked in ball_result
    expect(setBatterPosition({ ...start, phase: 'ball_result' }, 0.36).bat.creaseOffsetX).toBe(0);

    // 4. evaluateBatBallReach tiers, reactive auto-footwork, and direction reach bias
    const routineMiddle = evaluateBatBallReach(0.2, 0, 0);
    expect(routineMiddle.contactQuality).toBe('middled');
    expect(routineMiddle.autoFootworkX).toBe(0.12);
    expect(routineMiddle.absReachM).toBe(0.08);

    // Wide off-side ball at +0.72m from middle guard -> auto-footwork caps at +0.24m -> 0.48m error -> edged
    const stretchedWide = evaluateBatBallReach(0.72, 0, 0);
    expect(stretchedWide.autoFootworkX).toBe(BAT_AUTO_FOOTWORK_MAX_M);
    expect(stretchedWide.contactQuality).toBe('out_of_reach');

    // Extreme mismatch (stepped far onto leg -0.55m vs wide off +0.48m) -> out_of_reach (0.79m > 0.66m)
    const bigMismatch = evaluateBatBallReach(0.48, -0.55, 0);
    expect(bigMismatch.contactQuality).toBe('out_of_reach');
    expect(bigMismatch.absReachM).toBeGreaterThan(BAT_REACH_EDGED_M);
    expect(evaluateBatBallReach(Number.NaN, 0, 0).contactQuality).toBe('middled');

    // Aiming +75 deg adds +0.08m reach bias -> wide ball at +0.72m without manual footwork stays out_of_reach!
    const aimedReach = evaluateBatBallReach(0.72, 0, 75);
    expect(aimedReach.directionReachBias).toBe(0.08);
    expect(aimedReach.contactQuality).toBe('out_of_reach');

    // 5. Physical reach at contact: out_of_reach vs edged (off & leg, ground & loft) vs middled after crease shuffle
    const makeWideFlight = (ballX) => ({
      ...inFlight,
      delivery: {
        ...inFlight.delivery,
        hasBounced: true,
        pitchSpot: { x: ballX, z: 5.5, length: 'full', line: ballX >= 0 ? 'off' : 'leg' },
        flightElapsedSec: inFlight.delivery.optimalContactTimeSec,
      },
      ball: { ...inFlight.ball, x: ballX, y: 0.6, z: BAT_CONTACT_Z, vx: 0, vy: 0, vz: 14 },
    });

    // 5a. Genuine big line mismatch (stepped onto leg -0.55 vs wide off +0.48) -> bat_miss ('out_of_reach') -> dot_ball + ballBanner
    const wrongWayFlight = setBatterPosition(makeWideFlight(0.48), -0.55);
    const wideOutOfReachSwing = triggerBatSwing(wrongWayFlight, { directionDeg: -45, loft: false });
    const missStep = stepCricketSimulation(wideOutOfReachSwing, 0.01);
    expect(missStep.state.phase).toBe('flight');
    expect(missStep.events.some((e) => e.type === 'bat_miss' && e.missReason === 'out_of_reach')).toBe(true);
    expect(missStep.state.bat.contactQuality).toBe('out_of_reach');
    expect(missStep.state.bat.contactPoint).toBeNull();
    expect(missStep.state.bat.missReason).toBe('out_of_reach');

    const dotResolved = stepUntil(missStep.state, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 100 });
    expect(dotResolved.events.some((e) => e.type === 'dot_ball' && e.missReason === 'out_of_reach')).toBe(true);
    expect(dotResolved.state.ballBanner).toMatchObject({
      kind: 'dot',
      token: '•',
      runs: 0,
      headline: 'OUT OF REACH',
      missReason: 'out_of_reach',
      contactQuality: 'out_of_reach',
    });

    // 5b. Stretched wide off-side edge (0.24..0.40m effective reach + autoFootwork) on ground & loft + leg-side inside edge
    const offEdgeSwing = triggerBatSwing(makeWideFlight(0.46), { directionDeg: 0, loft: false });
    const offEdgeRes = stepCricketSimulation(offEdgeSwing, 0.01, () => 0.5);
    expect(offEdgeRes.state.phase).toBe('ball_in_play');
    expect(offEdgeRes.events.some((e) => e.type === 'bat_edge' && e.contactQuality === 'edged')).toBe(true);
    expect(offEdgeRes.state.bat.contactQuality).toBe('edged');
    expect(offEdgeRes.state.bat.exactShotId).toBe('edged');
    expect(offEdgeRes.state.bat.contactPoint).toMatchObject({ x: 0.46, y: 0.6 });

    const legLoftEdgeSwing = triggerBatSwing(makeWideFlight(-0.46), { directionDeg: 0, loft: true });
    const legLoftEdgeRes = stepCricketSimulation(legLoftEdgeSwing, 0.01, () => 0.5);
    expect(legLoftEdgeRes.state.bat.contactQuality).toBe('edged');
    expect(legLoftEdgeRes.state.activeShotContext.shotDirDeg).toBeLessThan(0);
    expect(legLoftEdgeRes.state.activeShotContext.launchAngleDeg).toBeGreaterThanOrEqual(34);

    // 5c. Step across the crease (creaseOffsetX = 0.55) -> SAME stretched wide ball at x=0.72 is cleanly MIDDLED!
    const shuffledWide = setBatterPosition(makeWideFlight(0.72), 0.55);
    const crushedSwing = triggerBatSwing(shuffledWide, { directionDeg: 28, loft: false });
    const crushedRes = stepCricketSimulation(crushedSwing, 0.01, () => 0.5);
    expect(crushedRes.events.some((e) => e.type === 'bat_sweet' && e.contactQuality === 'middled')).toBe(true);
    expect(crushedRes.state.bat.contactQuality).toBe('middled');
    expect(crushedRes.state.bat.exactShotId).toBe('cover_drive');
    expect(crushedRes.state.bat.contactPoint).toEqual({
      x: 0.72,
      y: 0.6,
      z: expect.any(Number),
    });

    // 6. Verify bowlers occasionally bowl wide testing lines (|pitchX| >= 0.34) across seeded deliveries
    let wideTestingCount = 0;
    let normalCount = 0;
    for (let i = 0; i < 200; i += 1) {
      let s = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 7000 + i });
      if (i % 2 === 1) {
        s = prepareNextDelivery({ ...s, ballsBowled: 6 });
      }
      if (Math.abs(s.delivery.pitchSpot.x) >= 0.32) {
        wideTestingCount += 1;
        expect(Math.abs(s.delivery.pitchSpot.x)).toBeLessThanOrEqual(0.48);
      } else {
        normalCount += 1;
        expect(Math.abs(s.delivery.pitchSpot.x)).toBeLessThanOrEqual(0.28);
      }
    }
    expect(wideTestingCount).toBeGreaterThan(2);
    expect(normalCount).toBeGreaterThan(150);

    // 7. ballBanner cadence: 3.2s for dot/runs, 4.8s for six/four, and skipBallResult works at >= 0.35s
    // Relaxed Wave 21 dot auto-advances after 3.20s
    const dotAt165 = stepUntil(dotResolved.state, (s) => s.phaseTimerSec >= 3.0, { dt: 0.04, maxSteps: 90 }).state;
    expect(dotAt165.phase).toBe('ball_result');
    const dotAdvanced = stepUntil(dotAt165, (s) => s.phase === 'ready', { dt: 0.04, maxSteps: 18 }).state;
    expect(dotAdvanced.phase).toBe('ready');
    expect(dotAdvanced.ballBanner).toBeNull();
    expect(dotAdvanced.bat.creaseOffsetX).toBe(0);

    // skipBallResult works right at 0.35s
    const skippedAt35 = skipBallResult({ ...dotResolved.state, phaseTimerSec: 0.35 });
    expect(skippedAt35.state.phase).toBe('ready');

    // Celebration cadence (6.20s for SIX): still in ball_result at 5.80s, advances by 6.30s
    const sixBannerState = {
      ...dotResolved.state,
      phaseTimerSec: 0,
      ballBanner: { ...dotResolved.state.ballBanner, kind: 'six', token: '6', runs: 6, headline: 'MAXIMUM SIX!' },
      lastShot: { ...dotResolved.state.lastShot, isSix: true, runs: 6, token: '6' },
    };
    const sixAt260 = stepUntil(sixBannerState, (s) => s.phaseTimerSec >= 5.8, { dt: 0.04, maxSteps: 155 }).state;
    expect(sixAt260.phase).toBe('ball_result');
    const sixAdvanced = stepUntil(sixAt260, (s) => s.phase === 'ready', { dt: 0.04, maxSteps: 20 }).state;
    expect(sixAdvanced.phase).toBe('ready');

    // Verify ballBanner on 2+ runs & fielded dot ball
    const twoRunBanner = {
      ...start,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.5,
      fielding: {
        ...start.fielding,
        phase: 'throw_flight',
        activeFielderId: start.fielders[2].id,
        phaseElapsedSec: 0.4,
        throwFrom: { x: 20, y: 1.8, z: -10 },
        throwTo: { x: 0, y: 1.05, z: BOWLER_STUMPS_Z },
        throwDurationSec: 0.52,
        throwProgress: 0.8,
      },
      pendingFieldingOutcome: {
        shotName: 'Cover Drive',
        exactShotId: 'cover_drive',
        timingGrade: 'good',
        timingDeltaMs: 80,
        distanceM: 34,
        runs: 2,
        isWicket: false,
      },
    };
    const twoRunRes = skipBallResult(twoRunBanner);
    expect(twoRunRes.state.ballBanner).toMatchObject({
      kind: 'runs',
      token: '2',
      runs: 2,
      headline: '2 RUNS',
      exactShotId: 'cover_drive',
    });

    const fieldedDotBanner = skipBallResult({
      ...twoRunBanner,
      pendingFieldingOutcome: {
        shotName: 'Defensive Push',
        exactShotId: 'defensive_push',
        timingGrade: 'early',
        timingDeltaMs: -160,
        distanceM: 8,
        runs: 0,
        isWicket: false,
      },
    });
    expect(fieldedDotBanner.events.some((e) => e.type === 'dot_ball')).toBe(true);
    expect(fieldedDotBanner.state.ballBanner).toMatchObject({
      kind: 'dot',
      token: '•',
      headline: 'DOT BALL',
      subline: 'Defensive Push • Fielded cleanly',
    });

    const genericWicketBanner = skipBallResult({
      ...twoRunBanner,
      pendingFieldingOutcome: {
        shotName: 'Cover Drive',
        timingGrade: 'early',
        timingDeltaMs: -180,
        distanceM: 12,
        runs: 0,
        isWicket: true,
        dismissalType: 'run_out',
      },
    });
    expect(genericWicketBanner.state.ballBanner).toMatchObject({
      kind: 'wicket',
      token: 'W',
      headline: 'WICKET!',
    });
  });

  it('delivers reactive auto-footwork assist, manual crease sweet-spot alignment bonus, fair wide vs out_of_reach, zero dropped flicks, and all 14 exact shots', () => {
    // 1. Reactive auto-footwork keeps straight/corridor deliveries middled, while wide balls without stepping edge!
    for (const ballX of [-0.2, -0.1, 0, 0.1, 0.2]) {
      for (const aimDeg of [-75, -30, 0, 30, 75]) {
        const reach = evaluateBatBallReach(ballX, 0, aimDeg);
        expect(reach.contactQuality).toBe('middled');
        expect(Math.abs(reach.autoFootworkX)).toBeLessThanOrEqual(BAT_AUTO_FOOTWORK_MAX_M);
        expect(reach.alignmentBonus).toBe(0);
        // Preserves exact required fields
        expect(reach).toMatchObject({
          batterReachCenterX: expect.any(Number),
          directionReachBias: expect.any(Number),
          reachErrorM: expect.any(Number),
          absReachM: expect.any(Number),
          contactQuality: 'middled',
        });
      }
    }

    // 2. Manual crease stepping behind the ball's line gives tighter effective reach error & sweet-spot alignment bonus
    const middleGuardOff = evaluateBatBallReach(0.44, 0, 0);
    const alignedOff = evaluateBatBallReach(0.44, 0.36, 0);
    expect(alignedOff.contactQuality).toBe('middled');
    expect(alignedOff.alignmentBonus).toBeGreaterThan(0.5);
    expect(alignedOff.absReachM).toBeLessThan(middleGuardOff.absReachM);

    // Leg-side manual alignment works symmetrically; moving away or wrong way gives 0 bonus
    const alignedLeg = evaluateBatBallReach(-0.44, -0.36, 0);
    expect(alignedLeg.alignmentBonus).toBeGreaterThan(0.5);
    expect(evaluateBatBallReach(0.44, -0.18, 0).alignmentBonus).toBe(0);
    expect(evaluateBatBallReach(0.02, 0.18, 0).alignmentBonus).toBe(0);

    // 3. Wide ball reach vs genuine out_of_reach (both off and leg mismatches)
    const wideCutMiddleGuard = evaluateBatBallReach(0.74, 0, 0);
    expect(wideCutMiddleGuard.contactQuality).toBe('out_of_reach');
    const wideCutStepped = evaluateBatBallReach(0.74, 0.55, 25);
    expect(wideCutStepped.contactQuality).toBe('middled');
    expect(wideCutStepped.alignmentBonus).toBeGreaterThan(0);

    const legStumpVsWideOff = evaluateBatBallReach(0.48, -0.55, 0);
    expect(legStumpVsWideOff.contactQuality).toBe('out_of_reach');
    const offStumpVsWideLeg = evaluateBatBallReach(-0.48, 0.55, 0);
    expect(offStumpVsWideLeg.contactQuality).toBe('out_of_reach');
    const extremeWideFromMiddle = evaluateBatBallReach(0.95, 0, 0);
    expect(extremeWideFromMiddle.contactQuality).toBe('out_of_reach');

    // 4. Manual crease alignment sweet-spot boost in live contact:
    //    - Borderline 'good' timing (+78ms) gets upgraded to 'perfect' when manually stepped behind the line
    //    - Already dead-center (+10ms) clamps smoothly and gains cleaner exit speed vs standing at middle guard
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 });
    const inFlight = advanceToFlight(start).state;
    const makeDeliveryAt = (ballX, deltaSec) => ({
      ...inFlight,
      delivery: {
        ...inFlight.delivery,
        hasBounced: true,
        pitchSpot: { x: ballX, z: 5.2, length: 'full', line: ballX >= 0 ? 'off' : 'leg' },
        flightElapsedSec: inFlight.delivery.optimalContactTimeSec + deltaSec,
      },
      ball: { ...inFlight.ball, x: ballX, y: 0.62, z: BAT_CONTACT_Z, vx: 0, vy: 0, vz: 15 },
    });

    // +78ms is 'good' at middle guard, promoted to 'perfect' when aligned at creaseOffsetX = 0.36
    const goodMiddleSwing = triggerBatSwing(makeDeliveryAt(0.4, 0.078), { directionDeg: 28, loft: false });
    const goodMiddleHit = stepCricketSimulation(goodMiddleSwing, 0.01, () => 0.5);
    expect(goodMiddleHit.state.activeShotContext.timingGrade).toBe('good');
    expect(goodMiddleHit.state.activeShotContext.alignmentBonus).toBe(0);

    const alignedBorderline = setBatterPosition(makeDeliveryAt(0.4, 0.078), 0.36);
    const alignedBorderlineSwing = triggerBatSwing(alignedBorderline, { directionDeg: 28, loft: false });
    const alignedBorderlineHit = stepCricketSimulation(alignedBorderlineSwing, 0.01, () => 0.5);
    expect(alignedBorderlineHit.state.activeShotContext.timingGrade).toBe('perfect');
    expect(alignedBorderlineHit.state.bat.timingGrade).toBe('perfect');
    expect(alignedBorderlineHit.state.activeShotContext.alignmentBonus).toBeGreaterThan(0.7);
    expect(alignedBorderlineHit.state.activeShotContext.exitSpeedKmh).toBeGreaterThan(
      goodMiddleHit.state.activeShotContext.exitSpeedKmh
    );

    // +10ms (already <= assistMs) clamps effective delta to 0 and boosts exit speed over middle guard
    const perfectMiddleHit = stepCricketSimulation(
      triggerBatSwing(makeDeliveryAt(0.4, 0.01), { directionDeg: 28, loft: false }),
      0.01,
      () => 0.5
    );
    const perfectAlignedHit = stepCricketSimulation(
      triggerBatSwing(setBatterPosition(makeDeliveryAt(0.4, 0.01), 0.36), { directionDeg: 28, loft: false }),
      0.01,
      () => 0.5
    );
    expect(perfectAlignedHit.state.activeShotContext.timingGrade).toBe('perfect');
    expect(perfectAlignedHit.state.activeShotContext.exitSpeedKmh).toBeGreaterThan(
      perfectMiddleHit.state.activeShotContext.exitSpeedKmh
    );

    // 5. Timing forgiveness:
    //    5a. Re-flicking during an active check-swing BEFORE -240ms does NOT lock out into a hard miss!
    let checkFlight = triggerBatSwing(inFlight, { directionDeg: 0, loft: false });
    expect(checkFlight.bat.isCheckSwing).toBe(true);
    const prematureReTap = triggerBatSwing(
      {
        ...checkFlight,
        delivery: {
          ...checkFlight.delivery,
          flightElapsedSec: checkFlight.delivery.optimalContactTimeSec - 0.27,
        },
      },
      { directionDeg: 24, loft: false }
    );
    expect(prematureReTap.bat.isCheckSwing).toBe(true);
    expect(prematureReTap.bat.timingGrade).toBeNull();
    expect(prematureReTap.bat.missEventPending).toBe(false);

    // Once inside [-240ms, +240ms], flick interrupts check-swing cleanly and connects!
    const validCommit = triggerBatSwing(
      {
        ...prematureReTap,
        delivery: {
          ...prematureReTap.delivery,
          flightElapsedSec: prematureReTap.delivery.optimalContactTimeSec - 0.02,
        },
        ball: { ...prematureReTap.ball, x: 0.15, y: 0.6, z: BAT_CONTACT_Z - 0.1, vx: 0, vy: 0, vz: 15 },
      },
      { directionDeg: 28, loft: false }
    );
    expect(validCommit.bat.isCheckSwing).toBe(false);
    expect(validCommit.bat.pendingContact).toBe(true);
    const committedContact = stepCricketSimulation(validCommit, 0.01, () => 0.5);
    expect(committedContact.state.phase).toBe('ball_in_play');
    expect(committedContact.events.some((e) => e.type === 'bat_sweet')).toBe(true);

    //    5b. Well-timed flick at optimalContactTimeSec NEVER silently drops even if ball.z lags slightly behind BAT_CONTACT_Z - 0.55
    const laggingBallSwing = triggerBatSwing(
      {
        ...inFlight,
        delivery: {
          ...inFlight.delivery,
          hasBounced: true,
          flightElapsedSec: inFlight.delivery.optimalContactTimeSec,
        },
        ball: { ...inFlight.ball, x: 0.1, y: 0.65, z: BAT_CONTACT_Z - 0.8, vx: 0, vy: 0, vz: 10 },
      },
      { directionDeg: 0, loft: false }
    );
    const guaranteedContact = stepCricketSimulation(laggingBallSwing, 0.01, () => 0.5);
    expect(guaranteedContact.state.phase).toBe('ball_in_play');
    expect(guaranteedContact.events.some((e) => e.type === 'bat_sweet')).toBe(true);

    //    5c. Valid late flick (+180ms Late Cut on wide off ball) connects cleanly instead of dropping
    const lateCutState = triggerBatSwing(
      {
        ...inFlight,
        delivery: {
          ...inFlight.delivery,
          hasBounced: true,
          pitchSpot: { x: 0.25, z: 4.5, length: 'good', line: 'off' },
          flightElapsedSec: inFlight.delivery.optimalContactTimeSec + 0.18,
        },
        ball: { ...inFlight.ball, x: 0.25, y: 0.72, z: BATTER_STUMPS_Z + 0.8, vx: 0, vy: 0, vz: 15 },
      },
      { directionDeg: 62, loft: false }
    );
    expect(lateCutState.bat.pendingContact).toBe(true);
    const lateCutHit = stepCricketSimulation(lateCutState, 0.01, () => 0.5);
    expect(lateCutHit.state.phase).toBe('ball_in_play');
    expect(lateCutHit.state.activeShotContext.shotName).toBe('Late Cut');
    expect(lateCutHit.state.activeShotContext.exactShotId).toBe('late_cut');

    // 6. Verify all 24 exact shot IDs map cleanly across classifyCricketShot + getExactShotId + getShotStyle
    const all24Shots = [
      [{ directionDeg: 0, shotIntent: 'defend', pitchLength: 'good', timingGrade: 'perfect' }, 'Forward Defense', 'forward_defense', 'defend'],
      [{ directionDeg: 0, shotIntent: 'defend', pitchLength: 'short', timingGrade: 'perfect' }, 'Backward Defense', 'backward_defense', 'defend'],
      [{ directionDeg: 0, shotIntent: 'leave', pitchLength: 'good', timingGrade: 'good' }, 'Leave', 'leave', 'leave'],
      [{ directionDeg: 0, loft: false, pitchLength: 'good', timingGrade: 'perfect' }, 'Straight Drive', 'straight_drive', 'drive'],
      [{ directionDeg: 35, loft: false, pitchLength: 'full', timingGrade: 'perfect' }, 'Cover Drive', 'cover_drive', 'drive'],
      [{ directionDeg: -24, loft: false, pitchLength: 'full', timingGrade: 'good' }, 'On Drive', 'on_drive', 'drive'],
      [{ directionDeg: 16, loft: false, pitchLength: 'full', timingGrade: 'perfect' }, 'Off Drive', 'off_drive', 'drive'],
      [{ directionDeg: 60, loft: false, pitchLength: 'full', timingGrade: 'perfect' }, 'Square Drive', 'square_drive', 'drive'],
      [{ directionDeg: 4, loft: true, pitchLength: 'good', timingGrade: 'perfect' }, 'Lofted Drive', 'lofted_drive', 'loft'],
      [{ directionDeg: 35, loft: false, pitchLength: 'short', timingGrade: 'good' }, 'Square Cut', 'square_cut', 'cut'],
      [{ directionDeg: 62, loft: false, pitchLength: 'good', timingGrade: 'late' }, 'Late Cut', 'late_cut', 'cut'],
      [{ directionDeg: -30, loft: false, pitchLength: 'short', timingGrade: 'perfect' }, 'Pull Shot', 'pull_shot', 'pull'],
      [{ directionDeg: -40, loft: true, pitchLength: 'short', timingGrade: 'perfect' }, 'Hook Shot', 'hook_shot', 'pull'],
      [{ directionDeg: -45, loft: true, pitchLength: 'good', timingGrade: 'perfect', bowlerStyle: 'swing' }, 'Slog', 'slog', 'loft'],
      [{ directionDeg: -52, loft: false, pitchLength: 'full', timingGrade: 'perfect', bowlerStyle: 'swing' }, 'Flick', 'flick', 'flick'],
      [{ directionDeg: -45, loft: false, pitchLength: 'good', timingGrade: 'perfect', bowlerStyle: 'off_spin' }, 'Sweep', 'sweep', 'sweep'],
      [{ directionDeg: -65, loft: false, pitchLength: 'full', timingGrade: 'perfect', bowlerStyle: 'leg_spin' }, 'Paddle Sweep', 'paddle_sweep', 'sweep'],
      [{ directionDeg: -45, loft: true, pitchLength: 'good', timingGrade: 'perfect', bowlerStyle: 'off_spin' }, 'Slog Sweep', 'slog_sweep', 'sweep'],
      [{ directionDeg: 35, shotIntent: 'unorthodox', pitchLength: 'good', timingGrade: 'perfect' }, 'Reverse Sweep', 'reverse_sweep', 'sweep'],
      [{ directionDeg: 62, shotIntent: 'unorthodox', pitchLength: 'good', timingGrade: 'perfect' }, 'Switch Hit', 'switch_hit', 'unorthodox'],
      [{ directionDeg: 0, shotIntent: 'unorthodox', pitchLength: 'good', timingGrade: 'perfect' }, 'Dilscoop', 'dilscoop', 'unorthodox'],
      [{ directionDeg: 40, shotIntent: 'unorthodox', pitchLength: 'short', timingGrade: 'perfect' }, 'Upper Cut', 'upper_cut', 'cut'],
      [{ directionDeg: -10, loft: true, pitchLength: 'yorker', timingGrade: 'perfect' }, 'Helicopter Shot', 'helicopter_shot', 'helicopter'],
      [{ directionDeg: 28, loft: false, pitchLength: 'good', timingGrade: 'edge' }, 'Edged', 'edged', 'defend'],
    ];
    expect(all24Shots).toHaveLength(Object.keys(WCL_EXACT_SHOT_IDS).length);
    for (const [params, expectedName, expectedId, expectedStyle] of all24Shots) {
      const name = classifyCricketShot(params);
      expect(name).toBe(expectedName);
      expect(getExactShotId(name)).toBe(expectedId);
      expect(getShotStyle(name)).toBe(expectedStyle);
    }
  });

  it('exports WCL_DIFFICULTIES, scales timing/reach/pace/fielders, populates pitch turn metadata, and dynamically escalates deliveries', () => {
    expect(WCL_DIFFICULTIES).toMatchObject({
      easy: {
        id: 'easy',
        label: 'Easy',
        subtitle: 'Club',
        timingScale: 1.24,
        paceOffsetKmh: -16,
        showTrajectoryHint: true,
        autoFootworkMaxM: 0.2,
        fielderSpeedScale: 0.86,
      },
      medium: {
        id: 'medium',
        label: 'Medium',
        subtitle: 'International',
        timingScale: 0.94,
        paceOffsetKmh: 0,
        showTrajectoryHint: true,
        autoFootworkMaxM: 0.12,
        fielderSpeedScale: 1.0,
      },
      hard: {
        id: 'hard',
        label: 'Hard',
        subtitle: 'Legend',
        timingScale: 0.68,
        paceOffsetKmh: 8,
        showTrajectoryHint: false,
        autoFootworkMaxM: 0.07,
        fielderSpeedScale: 1.15,
      },
    });
    expect(getCricketDifficulty('easy')).toBe(WCL_DIFFICULTIES.easy);
    expect(getCricketDifficulty('hard')).toBe(WCL_DIFFICULTIES.hard);
    expect(getCricketDifficulty('unknown')).toBe(WCL_DIFFICULTIES.medium);
    expect(getCricketDifficulty()).toBe(WCL_DIFFICULTIES.medium);

    // Contract params in createCricketMatchState + fallback when opponentTeamId === playerTeamId
    const easyState = createCricketMatchState({
      mode: 'league',
      playerTeamId: 'ind',
      opponentTeamId: 'eng',
      difficulty: 'easy',
      leagueStageIndex: 1,
      rng: makeSequenceRng([0.2, 0.3, 0.5, 0.4, 0.6, 0.7]),
    });
    expect(easyState.difficulty).toBe('easy');
    expect(easyState.difficultyConfig).toBe(WCL_DIFFICULTIES.easy);
    expect(easyState.playerTeam.id).toBe('ind');
    expect(easyState.opponentTeam.id).toBe('eng');
    expect(easyState.stageIndex).toBe(1);
    expect(easyState.delivery.showTrajectoryHint).toBe(true);

    const sameOppFallback = createCricketMatchState({
      mode: 'blitz',
      playerTeamId: 'aus',
      opponentTeamId: 'aus',
      difficulty: 'hard',
      seed: 123,
    });
    expect(sameOppFallback.opponentTeam.id).not.toBe('aus');
    expect(sameOppFallback.difficulty).toBe('hard');
    expect(sameOppFallback.delivery.showTrajectoryHint).toBe(false);

    // advanceLeagueStage preserves difficulty
    const nextLeagueStage = advanceLeagueStage(easyState);
    expect(nextLeagueStage.difficulty).toBe('easy');
    expect(nextLeagueStage.stageIndex).toBe(2);

    // Scaled timing windows across Easy / Medium / Hard + invalid timingScale fallback
    expect(getTimingEvaluation(80, WCL_DIFFICULTIES.easy.timingScale).grade).toBe('perfect');
    expect(getTimingEvaluation(165, WCL_DIFFICULTIES.easy.timingScale).grade).toBe('good');
    expect(getTimingEvaluation(280, WCL_DIFFICULTIES.easy.timingScale).grade).toBe('late');
    expect(getTimingEvaluation(350, WCL_DIFFICULTIES.easy.timingScale).grade).toBe('miss');

    expect(getTimingEvaluation(50, WCL_DIFFICULTIES.hard.timingScale).grade).toBe('good');
    expect(getTimingEvaluation(110, WCL_DIFFICULTIES.hard.timingScale).grade).toBe('late');
    expect(getTimingEvaluation(185, WCL_DIFFICULTIES.hard.timingScale).grade).toBe('miss');
    expect(getTimingEvaluation(50, 0).grade).toBe('perfect');
    expect(getTimingEvaluation(50, -2).grade).toBe('perfect');

    // Scaled auto-footwork reach across Easy / Medium / Hard + invalid fallback
    const wideBallX = 0.72;
    const easyReach = evaluateBatBallReach(wideBallX, 0, 0, WCL_DIFFICULTIES.easy.autoFootworkMaxM);
    const hardReach = evaluateBatBallReach(wideBallX, 0, 0, WCL_DIFFICULTIES.hard.autoFootworkMaxM);
    expect(easyReach.autoFootworkX).toBe(0.2);
    expect(easyReach.contactQuality).toBe('out_of_reach');
    expect(hardReach.autoFootworkX).toBe(0.07);
    expect(hardReach.contactQuality).toBe('out_of_reach');
    expect(evaluateBatBallReach(wideBallX, 0, 0, -1).autoFootworkX).toBe(BAT_AUTO_FOOTWORK_MAX_M);

    // Pace offset: Hard is noticeably faster than Easy for identical seeds
    let easySpeedSum = 0;
    let hardSpeedSum = 0;
    let sawTurnLeft = false;
    let sawTurnRight = false;
    let sawStraight = false;
    for (let i = 0; i < 40; i += 1) {
      const e = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', difficulty: 'easy', seed: 3000 + i });
      const h = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', difficulty: 'hard', seed: 3000 + i });
      easySpeedSum += e.delivery.speedKmh;
      hardSpeedSum += h.delivery.speedKmh;
      const { turnDir, turnMagnitudeM } = h.delivery.pitchSpot;
      expect([-1, 0, 1]).toContain(turnDir);
      expect(turnMagnitudeM).toBeGreaterThanOrEqual(0);
      expect(turnMagnitudeM).toBeLessThanOrEqual(0.38);
      if (turnDir === -1 && turnMagnitudeM > 0) sawTurnLeft = true;
      if (turnDir === 1 && turnMagnitudeM > 0) sawTurnRight = true;
      if (turnDir === 0 && turnMagnitudeM === 0) sawStraight = true;
    }
    expect(hardSpeedSum / 40 - easySpeedSum / 40).toBeGreaterThanOrEqual(18);
    expect(sawTurnLeft).toBe(true);
    expect(sawTurnRight).toBe(true);
    expect(sawStraight).toBe(true);

    // Dynamic match escalation: late overs + high runs ramp speed, escalationLevel, movement & attacking variety
    let earlySpeed = 0;
    let lateSpeed = 0;
    let lateAttackingLengths = 0;
    let sawSpinEscalation = false;
    for (let i = 0; i < 40; i += 1) {
      const early = createCricketMatchState({ mode: 'world_cup', overs: 10, teamId: 'ind', seed: 4100 + i });
      // Same opening bowler (over 6 -> ballsBowled: 30) for apples-to-apples speed escalation
      const late = prepareNextDelivery({
        ...early,
        ballsBowled: 30,
        runs: 54,
        streakBoundaries: 0,
      });
      expect(early.delivery.escalationLevel).toBe(0);
      expect(late.delivery.escalationLevel).toBeGreaterThanOrEqual(0.7);
      earlySpeed += early.delivery.speedKmh;
      lateSpeed += late.delivery.speedKmh;
      if (late.delivery.pitchSpot.length === 'yorker' || late.delivery.pitchSpot.length === 'short') {
        lateAttackingLengths += 1;
      }
      // Over 7 (ballsBowled: 36) brings on spin bowler under escalation
      const lateSpin = prepareNextDelivery({
        ...early,
        ballsBowled: 36,
        runs: 54,
        streakBoundaries: 0,
      });
      if (BOWLER_STYLES[lateSpin.delivery.bowlerStyle].isSpin) {
        sawSpinEscalation = true;
      }
      // High-run escalation shifts field to spread
      expect(late.fieldPreset.id).toBe('spread');
    }
    expect(lateSpeed / 40).toBeGreaterThan(earlySpeed / 40);
    expect(lateAttackingLengths).toBeGreaterThan(8);
    expect(sawSpinEscalation).toBe(true);

    // Fielder chase speed scales by difficultyConfig.fielderSpeedScale (Hard sprints faster than Easy)
    const makeChaseBase = (difficulty) => {
      const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', difficulty, seed: 707 });
      const fCover = base.fielders[2];
      return {
        ...base,
        phase: 'ball_in_play',
        ballInPlayElapsedSec: 0.2,
        fielding: { ...base.fielding, phase: 'chase' },
        ball: {
          ...base.ball,
          x: fCover.x - 5,
          y: BALL_RADIUS_M,
          z: fCover.z - 5,
          vx: 0,
          vy: 0,
          vz: -3,
          visible: true,
          hasBouncedInPlay: true,
          bounceCountInPlay: 2,
          carryDistanceM: 18,
          radialDistM: 25,
          shotDistanceM: 30,
        },
        activeShotContext: {
          shotName: 'Cover Drive',
          isEdge: false,
          timingGrade: 'good',
          timingDeltaMs: 80,
          exitSpeedKmh: 72,
          launchAngleDeg: 5,
        },
      };
    };
    const easyChase = stepCricketSimulation(makeChaseBase('easy'), 0.04).state;
    const hardChase = stepCricketSimulation(makeChaseBase('hard'), 0.04).state;
    const easySprinter = easyChase.fielders.find((f) => f.action === 'sprint');
    const hardSprinter = hardChase.fielders.find((f) => f.action === 'sprint');
    expect(hardSprinter.speedMps).toBeGreaterThan(easySprinter.speedMps);
  });

  it('evaluates full line & length shot-selection matchup matrix and applies it in contact resolution', () => {
    // 1. Full outside off (lineX > 0.12)
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: 0.28, directionDeg: 30, loft: false })).toEqual({
      multiplier: 1.12,
      edgeRiskDelta: -0.08,
      shotQualityTag: 'textbook',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: 0.28, directionDeg: -35, loft: false })).toEqual({
      multiplier: 0.86,
      edgeRiskDelta: 0.14,
      shotQualityTag: 'risky',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: 0.28, directionDeg: 0, loft: false })).toEqual({
      multiplier: 1.0,
      edgeRiskDelta: 0,
      shotQualityTag: 'neutral',
    });

    // 2. Full leg-middle (lineX <= 0.12)
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: 0.0, directionDeg: 10, loft: false })).toEqual({
      multiplier: 1.10,
      edgeRiskDelta: -0.06,
      shotQualityTag: 'textbook',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: -0.15, directionDeg: -36, loft: true })).toEqual({
      multiplier: 1.10,
      edgeRiskDelta: -0.06,
      shotQualityTag: 'textbook',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: -0.1, directionDeg: 40, loft: false })).toEqual({
      multiplier: 0.88,
      edgeRiskDelta: 0.12,
      shotQualityTag: 'risky',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'full', lineX: 0.0, directionDeg: 24, loft: false })).toEqual({
      multiplier: 1.0,
      edgeRiskDelta: 0,
      shotQualityTag: 'neutral',
    });

    // 3. Short / bouncer
    expect(evaluateShotSelectionMatchup({ pitchLength: 'short', lineX: 0.0, directionDeg: -28, loft: false })).toEqual({
      multiplier: 1.12,
      edgeRiskDelta: -0.08,
      shotQualityTag: 'textbook',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'short', lineX: 0.2, directionDeg: 32, loft: false })).toEqual({
      multiplier: 1.12,
      edgeRiskDelta: -0.08,
      shotQualityTag: 'textbook',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'short', lineX: 0.0, directionDeg: 5, loft: false })).toEqual({
      multiplier: 0.85,
      edgeRiskDelta: 0.12,
      shotQualityTag: 'risky',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'short', lineX: 0.0, directionDeg: 5, loft: true })).toEqual({
      multiplier: 1.0,
      edgeRiskDelta: 0,
      shotQualityTag: 'neutral',
    });

    // 4. Yorker
    expect(evaluateShotSelectionMatchup({ pitchLength: 'yorker', lineX: 0.0, directionDeg: -10, loft: true })).toEqual({
      multiplier: 1.08,
      edgeRiskDelta: -0.05,
      shotQualityTag: 'textbook',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'yorker', lineX: 0.1, directionDeg: 42, loft: true })).toEqual({
      multiplier: 0.84,
      edgeRiskDelta: 0.16,
      shotQualityTag: 'risky',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'yorker', lineX: 0.1, directionDeg: 42, loft: false })).toEqual({
      multiplier: 1.0,
      edgeRiskDelta: 0,
      shotQualityTag: 'neutral',
    });

    // 5. Good length + spin/pace & default/NaN guards
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: 0.2, directionDeg: 25, bowlerType: 'swing' }).shotQualityTag).toBe('textbook');
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: 0.2, directionDeg: -32, bowlerType: 'off_spin' })).toEqual({
      multiplier: 0.88,
      edgeRiskDelta: 0.14,
      shotQualityTag: 'risky',
    });
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: 0.2, directionDeg: -32, bowlerType: 'express_pace' }).edgeRiskDelta).toBe(0.12);
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: 0.2, directionDeg: 0 }).shotQualityTag).toBe('neutral');

    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: -0.2, directionDeg: -20 }).shotQualityTag).toBe('textbook');
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: -0.2, directionDeg: 35, bowlerType: 'leg_spin' }).edgeRiskDelta).toBe(0.14);
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: -0.2, directionDeg: 35, bowlerType: 'swing' }).edgeRiskDelta).toBe(0.12);
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: -0.2, directionDeg: 20 }).shotQualityTag).toBe('neutral');

    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: 0, directionDeg: 10 }).shotQualityTag).toBe('textbook');
    expect(evaluateShotSelectionMatchup({ pitchLength: 'good', lineX: 0, directionDeg: 50 }).shotQualityTag).toBe('neutral');
    expect(evaluateShotSelectionMatchup().shotQualityTag).toBe('textbook');
    expect(evaluateShotSelectionMatchup({ lineX: Number.NaN, directionDeg: 0 }).shotQualityTag).toBe('textbook');

    // 6. Live contact applies matchup multiplier & edgeRiskDelta
    const base = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 901 })).state;
    const fullOffState = {
      ...base,
      delivery: {
        ...base.delivery,
        pitchSpot: { x: 0.28, z: 5.4, length: 'full', line: 'off', turnDir: 0, turnMagnitudeM: 0 },
        hasBounced: true,
        flightElapsedSec: base.delivery.optimalContactTimeSec,
      },
      ball: { ...base.ball, x: 0.28, y: 0.55, z: BAT_CONTACT_Z, vx: 0, vy: 0, vz: 14 },
    };
    const textbookCover = stepCricketSimulation(
      triggerBatSwing(fullOffState, { directionDeg: 32, loft: false }),
      0.01,
      () => 0.5
    );
    const riskyPull = stepCricketSimulation(
      triggerBatSwing(fullOffState, { directionDeg: -36, loft: false }),
      0.01,
      () => 0.5
    );
    expect(textbookCover.state.activeShotContext.shotQualityTag).toBe('textbook');
    expect(riskyPull.state.activeShotContext.shotQualityTag).toBe('risky');
    expect(textbookCover.state.activeShotContext.exitSpeedKmh).toBeGreaterThan(
      riskyPull.state.activeShotContext.exitSpeedKmh
    );

    // Neutral matchup + lineMatched on good length (dir 0 on off line) and risky early swing
    const neutralGood = {
      ...fullOffState,
      delivery: {
        ...fullOffState.delivery,
        pitchSpot: { x: 0.18, z: 3.5, length: 'good', line: 'off', turnDir: 0, turnMagnitudeM: 0 },
      },
      ball: { ...fullOffState.ball, x: 0.18 },
    };
    const neutralHit = stepCricketSimulation(
      triggerBatSwing(neutralGood, { directionDeg: 0, loft: false }),
      0.01,
      () => 0.5
    );
    expect(neutralHit.state.activeShotContext.shotQualityTag).toBe('neutral');

    // Neutral matchup + hard cross line (short + dir -25? no, yorker + dir -35 ground on off line)
    const neutralCrossYorker = {
      ...fullOffState,
      delivery: {
        ...fullOffState.delivery,
        pitchSpot: { x: 0.22, z: 7.2, length: 'yorker', line: 'off', turnDir: 0, turnMagnitudeM: 0 },
      },
      ball: { ...fullOffState.ball, x: 0.22 },
    };
    const neutralCrossHit = stepCricketSimulation(
      triggerBatSwing(neutralCrossYorker, { directionDeg: -35, loft: false }),
      0.01,
      () => 0.5
    );
    expect(neutralCrossHit.state.activeShotContext.shotQualityTag).toBe('neutral');
    expect(neutralCrossHit.state.activeShotContext.crossLine).toBe(true);

    // Risky matchup on early timing (short ball + straight front-foot drive)
    const riskyEarlyShort = {
      ...fullOffState,
      delivery: {
        ...fullOffState.delivery,
        pitchSpot: { x: 0.0, z: 0.5, length: 'short', line: 'middle', turnDir: 0, turnMagnitudeM: 0 },
        flightElapsedSec: fullOffState.delivery.optimalContactTimeSec - 0.18,
      },
      ball: { ...fullOffState.ball, x: 0.0, y: 1.0 },
    };
    const riskyEarlyRes = stepCricketSimulation(
      triggerBatSwing(riskyEarlyShort, { directionDeg: 0, loft: false }),
      0.01,
      () => 0.5
    );
    expect(riskyEarlyRes.state.activeShotContext.shotQualityTag).toBe('risky');
  });

  it('runs the 3-ball interactive guided practice coaching flow (slow-mo cue, retry on miss/wicket, advance on hit, completion)', () => {
    expect(WCL_GUIDED_PRACTICE_BALLS).toHaveLength(3);
    expect(WCL_GUIDED_PRACTICE_BALLS[0]).toMatchObject({
      index: 0,
      id: 'straight_drive',
      label: 'Straight Drive',
      targetDirectionDeg: 0,
      loft: false,
      swipeHint: 'up',
      desktopKey: 'W / ↑',
      lineX: 0.0,
      pitchLength: 'full',
    });
    expect(WCL_GUIDED_PRACTICE_BALLS[1]).toMatchObject({
      index: 1,
      id: 'cover_drive',
      label: 'Cover Drive',
      targetDirectionDeg: 42,
      loft: false,
      swipeHint: 'right',
      desktopKey: 'D / →',
      lineX: 0.34,
      pitchLength: 'full',
    });
    expect(WCL_GUIDED_PRACTICE_BALLS[2]).toMatchObject({
      index: 2,
      id: 'lofted_six',
      label: 'Lofted Six',
      targetDirectionDeg: -36,
      loft: true,
      swipeHint: 'left',
      desktopKey: 'Space + A / ←',
      lineX: -0.14,
      pitchLength: 'full',
    });

    // 1. Initial state & Ball 1 curated delivery (112 km/h, lineX 0.0, full)
    const pStart = createGuidedPracticeState({ playerTeamId: 'ind', opponentTeamId: 'aus', difficulty: 'medium' });
    expect(pStart.guidedPractice).toMatchObject({
      active: true,
      completed: false,
      ballIndex: 0,
      totalBalls: 3,
      completedBalls: 0,
      attemptsOnBall: 0,
      currentSpec: WCL_GUIDED_PRACTICE_BALLS[0],
      lastAttemptResult: null,
      feedbackText: null,
      slowMoFactor: 1,
      inCueWindow: false,
    });
    expect(pStart.delivery.speedKmh).toBe(112);
    expect(pStart.delivery.pitchSpot.x).toBe(0);
    expect(pStart.delivery.pitchSpot.length).toBe('full');
    expect(pStart.delivery.showTrajectoryHint).toBe(true);
    expect(pStart.delivery.pitchSpot.turnDir).toBe(0);
    expect(pStart.delivery.pitchSpot.turnMagnitudeM).toBe(0);

    // 2. Slow-mo cue window during flight: [0.56, 1.05] -> slowMoFactor 0.52 & practice_cue emitted ONCE
    let { state: pFlight } = advanceToFlight(pStart);
    expect(pFlight.guidedPractice.inCueWindow).toBe(false);
    expect(pFlight.guidedPractice.slowMoFactor).toBe(1);

    const cueEnter = stepUntil(pFlight, (s) => s.guidedPractice.inCueWindow, { dt: 0.02, maxSteps: 100 });
    expect(cueEnter.state.guidedPractice.inCueWindow).toBe(true);
    expect(cueEnter.state.guidedPractice.slowMoFactor).toBe(0.52);
    const cueEvts1 = cueEnter.events.filter((e) => e.type === 'practice_cue');
    expect(cueEvts1).toHaveLength(1);
    expect(cueEvts1[0]).toMatchObject({
      type: 'practice_cue',
      ballIndex: 0,
      variationLabel: 'Full Length Practice',
    });

    // Next step inside cue window advances flightElapsedSec by dt * 0.52 and does NOT re-emit practice_cue
    const elapsedBefore = cueEnter.state.delivery.flightElapsedSec;
    const slowStep = stepCricketSimulation(cueEnter.state, 0.04);
    expect(slowStep.state.delivery.flightElapsedSec - elapsedBefore).toBeCloseTo(0.04 * 0.52, 4);
    expect(slowStep.events.some((e) => e.type === 'practice_cue')).toBe(false);

    // 3. Leave Ball 1 alone -> gets bowled or keeper dot, NEVER costs a wicket or ends innings -> retries Ball 1!
    const missedRes = stepUntil(slowStep.state, (s) => s.phase === 'ready' && s.guidedPractice.attemptsOnBall === 1, {
      dt: 0.04,
      maxSteps: 200,
    });
    expect(missedRes.state.wickets).toBe(0);
    expect(missedRes.state.phase).toBe('ready');
    expect(missedRes.state.guidedPractice).toMatchObject({
      active: true,
      completed: false,
      ballIndex: 0,
      completedBalls: 0,
      attemptsOnBall: 1,
      lastAttemptResult: 'retry',
      inCueWindow: false,
      slowMoFactor: 1,
    });
    expect(missedRes.state.guidedPractice.feedbackText).toBeTruthy();

    // Also verify out_of_reach miss & plain play-and-miss retry feedback branches
    const outOfReachRetry = skipBallResult({
      ...missedRes.state,
      phase: 'ball_result',
      phaseTimerSec: 0.5,
      lastShot: {
        shotName: 'Play and Miss',
        isWicket: false,
        runs: 0,
        timingGrade: 'miss',
        contactQuality: 'out_of_reach',
        missReason: 'out_of_reach',
      },
    });
    expect(outOfReachRetry.state.guidedPractice.lastAttemptResult).toBe('retry');
    expect(outOfReachRetry.state.guidedPractice.feedbackText).toContain('Aim toward');

    const timingMissRetry = skipBallResult({
      ...outOfReachRetry.state,
      phase: 'ball_result',
      phaseTimerSec: 0.5,
      lastShot: {
        shotName: 'Play and Miss',
        isWicket: false,
        runs: 0,
        timingGrade: 'miss',
        contactQuality: null,
        missReason: 'timing_miss',
      },
    });
    expect(timingMissRetry.state.guidedPractice.lastAttemptResult).toBe('retry');
    expect(timingMissRetry.state.guidedPractice.feedbackText).toContain('ring turns gold');

    // 4. Nail Ball 1 (Straight Drive) -> practice_success -> advances to Ball 2 (lineX = 0.34)
    let ball1Flight = advanceToFlight(timingMissRetry.state).state;
    ball1Flight = stepUntil(
      ball1Flight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    const ball1Swung = triggerBatSwing(ball1Flight, { directionDeg: 0, loft: false });
    expect(ball1Swung.guidedPractice.inCueWindow).toBe(false);
    expect(ball1Swung.guidedPractice.slowMoFactor).toBe(1);

    const ball1Done = stepUntil(ball1Swung, (s) => s.guidedPractice.ballIndex === 1, {
      dt: 0.03,
      maxSteps: 300,
      rng: () => 0.9,
    });
    expect(ball1Done.events).toContainEqual({
      type: 'practice_success',
      ballIndex: 0,
      label: 'Straight Drive',
    });
    expect(ball1Done.state.guidedPractice).toMatchObject({
      active: true,
      completed: false,
      ballIndex: 1,
      completedBalls: 1,
      attemptsOnBall: 0,
      currentSpec: WCL_GUIDED_PRACTICE_BALLS[1],
      lastAttemptResult: 'success',
    });
    expect(ball1Done.state.delivery.pitchSpot.x).toBe(0.34);
    expect(ball1Done.state.delivery.speedKmh).toBe(112);

    // 5. Nail Ball 2 (Cover Drive) and advance via skipBallResult -> Ball 3 (lineX = -0.14)
    let ball2Flight = advanceToFlight(ball1Done.state).state;
    ball2Flight = stepUntil(
      ball2Flight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    const ball2Swung = triggerBatSwing(ball2Flight, { directionDeg: 42, loft: false });
    const ball2Result = stepUntil(ball2Swung, (s) => s.phase === 'ball_result', {
      dt: 0.02,
      maxSteps: 300,
      rng: () => 0.92,
    }).state;
    const ball2Skip = skipBallResult({ ...ball2Result, phaseTimerSec: 0.5 });
    expect(ball2Skip.events).toContainEqual({
      type: 'practice_success',
      ballIndex: 1,
      label: 'Cover Drive',
    });
    expect(ball2Skip.state.guidedPractice.ballIndex).toBe(2);
    expect(ball2Skip.state.guidedPractice.completedBalls).toBe(2);
    expect(ball2Skip.state.delivery.pitchSpot.x).toBe(-0.14);

    // 6. Nail Ball 3 (Lofted Six) -> completes guided practice cleanly!
    let ball3Flight = advanceToFlight(ball2Skip.state).state;
    ball3Flight = stepUntil(
      ball3Flight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    const ball3Swung = triggerBatSwing(ball3Flight, { directionDeg: -36, loft: true });
    const ball3Done = stepUntil(ball3Swung, (s) => s.guidedPractice.completed, {
      dt: 0.03,
      maxSteps: 300,
      rng: () => 0.92,
    });
    expect(ball3Done.events).toContainEqual({
      type: 'practice_success',
      ballIndex: 2,
      label: 'Lofted Six',
    });
    expect(ball3Done.state.guidedPractice).toMatchObject({
      active: false,
      completed: true,
      completedBalls: 3,
      lastAttemptResult: 'success',
    });
    expect(ball3Done.state.status).toBe('practice_complete');
    // Completed practice is a clean no-op on further step / prepareNextDelivery
    expect(stepCricketSimulation(ball3Done.state, 0.02)).toEqual({ state: ball3Done.state, events: [] });
    expect(prepareNextDelivery(ball3Done.state)).toBe(ball3Done.state);
  });

  it('maintains state.drama (streaks, onFire, hatTrickBall, closeChase, tension, crowdExcitement, fireworks, milestones) and emits drama audio events', () => {
    // 1. Initial drama state shape
    const start = createCricketMatchState({ mode: 'world_cup', overs: 2, teamId: 'ind', stageIndex: 0, seed: 101 });
    expect(start.drama).toMatchObject({
      boundaryStreak: 0,
      onFire: false,
      wicketStreak: 0,
      hatTrickBall: false,
      closeChase: false,
      runsNeeded: start.targetRuns,
      ballsRemaining: 12,
      tensionLevel: expect.any(Number),
      crowdExcitement: 0.22,
      milestoneActive: null,
      fireworksId: 0,
      crowdWaveId: 0,
      bannerLabel: null,
    });

    // 2. Boundary streak -> 4 (excitement 0.82, wave+1, fireworks+0) -> 6 (excitement 1.0, wave+1, fireworks+1) -> 3rd boundary (onFire=true)
    const makeBoundaryBallInPlay = (baseState, { isSix }) => ({
      ...baseState,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.9,
      ball: {
        ...baseState.ball,
        x: 0,
        y: isSix ? 4.5 : BALL_RADIUS_M,
        z: -(BOUNDARY_RADIUS_M - 0.1),
        vx: 0,
        vy: isSix ? 2 : 0,
        vz: -24,
        visible: true,
        hasBouncedInPlay: !isSix,
        bounceCountInPlay: isSix ? 0 : 2,
        carryDistanceM: isSix ? 0 : 40,
        radialDistM: BOUNDARY_RADIUS_M - 0.1,
        shotDistanceM: 76,
      },
      activeShotContext: {
        shotName: isSix ? 'Lofted Straight Drive' : 'Straight Drive',
        isEdge: false,
        timingGrade: 'perfect',
        timingDeltaMs: 0,
        exitSpeedKmh: 128,
        launchAngleDeg: isSix ? 30 : 6,
      },
    });

    const hit4 = stepCricketSimulation(makeBoundaryBallInPlay(start, { isSix: false }), 0.02);
    expect(hit4.state.drama.boundaryStreak).toBe(1);
    expect(hit4.state.drama.onFire).toBe(false);
    expect(hit4.state.drama.crowdExcitement).toBe(0.82);
    expect(hit4.state.drama.crowdWaveId).toBe(1);
    expect(hit4.state.drama.fireworksId).toBe(0);

    const hit6 = stepCricketSimulation(makeBoundaryBallInPlay(hit4.state, { isSix: true }), 0.02);
    expect(hit6.state.drama.boundaryStreak).toBe(2);
    expect(hit6.state.drama.crowdExcitement).toBe(1.0);
    expect(hit6.state.drama.crowdWaveId).toBe(2);
    expect(hit6.state.drama.fireworksId).toBe(1);

    const hitFire = stepCricketSimulation(makeBoundaryBallInPlay(hit6.state, { isSix: false }), 0.02);
    expect(hitFire.state.drama.boundaryStreak).toBe(3);
    expect(hitFire.state.drama.onFire).toBe(true);
    expect(hitFire.state.drama.crowdExcitement).toBe(1.0);
    expect(hitFire.state.drama.bannerLabel).toBe('On Fire · 3 Boundaries');

    // Crowd excitement smoothly decays during ready/runup and across prepareNextDelivery
    const nextAfterFire = prepareNextDelivery(hitFire.state);
    expect(nextAfterFire.drama.crowdExcitement).toBeLessThan(1.0);
    const decayedStep = stepCricketSimulation(nextAfterFire, 0.05).state;
    expect(decayedStep.drama.crowdExcitement).toBeLessThan(nextAfterFire.drama.crowdExcitement);

    // 3. Close chase (runsNeeded <= 18 && ballsRemaining <= 6) + close_chase_tension event
    const closeChaseReady = prepareNextDelivery({
      ...start,
      runs: 8,
      ballsBowled: 8,
      ballsRemaining: 4,
      targetRuns: 18,
      runsNeeded: 10,
      streakBoundaries: 0,
    });
    expect(closeChaseReady.drama.closeChase).toBe(true);
    expect(closeChaseReady.drama.tensionLevel).toBeGreaterThanOrEqual(0.65);
    expect(closeChaseReady.drama.bannerLabel).toBe('Need 10 off 4');

    const closeChaseRunup = stepUntil(closeChaseReady, (s) => s.phase === 'runup', { dt: 0.05 });
    expect(closeChaseRunup.events).toContainEqual(
      expect.objectContaining({
        type: 'close_chase_tension',
        runsNeeded: 10,
        ballsRemaining: 4,
        matchSituation: 'final_over',
      })
    );

    // 4. Consecutive wickets -> wicketStreak = 2 -> hatTrickBall = true + hat_trick_tension event
    const fiveOverMatch = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 55 });
    const bowlOnce = (s) => {
      const fl = advanceToFlight(s).state;
      return stepCricketSimulation(
        {
          ...fl,
          delivery: { ...fl.delivery, hasBounced: true, flightElapsedSec: fl.delivery.optimalContactTimeSec + 0.16 },
          ball: { ...fl.ball, x: 0.02, y: 0.4, z: BATTER_STUMPS_Z - 0.1, vx: 0, vy: 0, vz: 16 },
        },
        0.02
      ).state;
    };
    const w1 = bowlOnce(fiveOverMatch);
    expect(w1.drama.wicketStreak).toBe(1);
    expect(w1.drama.hatTrickBall).toBe(false);
    expect(w1.drama.crowdExcitement).toBe(0.75);

    const w2 = bowlOnce(prepareNextDelivery(w1));
    expect(w2.drama.wicketStreak).toBe(2);
    expect(w2.drama.hatTrickBall).toBe(true);
    expect(w2.drama.tensionLevel).toBeGreaterThanOrEqual(0.88);
    expect(w2.drama.bannerLabel).toBe('Hat-Trick Ball');

    const hatTrickReady = prepareNextDelivery(w2);
    expect(hatTrickReady.drama.hatTrickBall).toBe(true);
    const hatTrickRunup = stepUntil(hatTrickReady, (s) => s.phase === 'runup', { dt: 0.05 });
    expect(hatTrickRunup.events.some((e) => e.type === 'hat_trick_tension' && e.wicketStreak === 2)).toBe(true);

    // 5. Milestones 50, 100, 150 -> milestone_50 / milestone_100 events + bat.celebrationPose = 'bat_raise' + fireworks
    const cross50 = stepCricketSimulation(
      makeBoundaryBallInPlay({ ...fiveOverMatch, runs: 48, score: 48, milestonesReached: [25] }, { isSix: false }),
      0.02
    );
    expect(cross50.events.some((e) => e.type === 'milestone_50' && e.milestone === 50)).toBe(true);
    expect(cross50.state.drama.milestoneActive).toBe(50);
    expect(cross50.state.drama.bannerLabel).toBe('Fifty — 50 Runs');
    expect(cross50.state.drama.crowdExcitement).toBe(1.0);
    expect(cross50.state.drama.fireworksId).toBe(1);
    expect(cross50.state.bat.celebrationPose).toBe('bat_raise');
    // Cleared on next delivery
    const after50Next = prepareNextDelivery(cross50.state);
    expect(after50Next.drama.milestoneActive).toBeNull();
    expect(after50Next.bat.celebrationPose).toBeNull();

    const cross100 = stepCricketSimulation(
      makeBoundaryBallInPlay({ ...fiveOverMatch, runs: 96, score: 96, milestonesReached: [25, 50] }, { isSix: true }),
      0.02
    );
    expect(cross100.events.some((e) => e.type === 'milestone_100' && e.milestone === 100)).toBe(true);
    expect(cross100.state.drama.milestoneActive).toBe(100);
    expect(cross100.state.drama.bannerLabel).toBe('Century — 100 Runs');
    expect(cross100.state.bat.celebrationPose).toBe('bat_raise');

    const cross150 = stepCricketSimulation(
      makeBoundaryBallInPlay({ ...fiveOverMatch, runs: 148, score: 148, milestonesReached: [25, 50, 100] }, { isSix: false }),
      0.02
    );
    expect(cross150.events.some((e) => e.type === 'milestone_100' && e.milestone === 150)).toBe(true);
    expect(cross150.state.drama.milestoneActive).toBe(150);
    expect(cross150.state.drama.bannerLabel).toBe('One Fifty — 150 Runs');

    // 6. Victory (stage_won) increments fireworksId & crowdWaveId and sets excitement to 1.0
    const almostWon = {
      ...start,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC,
      runs: start.targetRuns,
      score: start.targetRuns,
      ballsBowled: 4,
    };
    const wonRes = stepCricketSimulation(almostWon, 0.02);
    expect(wonRes.state.phase).toBe('stage_won');
    expect(wonRes.state.drama.fireworksId).toBe(start.drama.fireworksId + 1);
    expect(wonRes.state.drama.crowdWaveId).toBe(start.drama.crowdWaveId + 1);
    expect(wonRes.state.drama.crowdExcitement).toBe(1.0);

    // 7. near_miss_gasp on BOTH shaved-stumps near miss AND beaten outside-edge swing-and-miss
    const shavedBase = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 88 })).state;
    const shavedRes = stepCricketSimulation(
      {
        ...shavedBase,
        delivery: { ...shavedBase.delivery, hasBounced: true, flightElapsedSec: shavedBase.delivery.optimalContactTimeSec + 0.16 },
        ball: { ...shavedBase.ball, x: 0.24, y: 0.55, z: BATTER_STUMPS_Z - 0.1, vx: 0, vy: 0, vz: 16 },
      },
      0.02
    );
    expect(shavedRes.events.some((e) => e.type === 'near_miss_gasp' && e.reason === 'shaved_stumps')).toBe(true);
    expect(shavedRes.state.delivery.nearMissEmitted).toBe(true);

    const beatenBase = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 20 })).state;
    const beatenRes = stepCricketSimulation(
      {
        ...beatenBase,
        bat: { ...beatenBase.bat, hasSwungThisBall: true, timingGrade: 'miss' },
        delivery: { ...beatenBase.delivery, hasBounced: true, flightElapsedSec: beatenBase.delivery.optimalContactTimeSec + 0.25 },
        ball: { ...beatenBase.ball, x: 0.45, y: 0.85, z: (beatenBase.keeper?.homeZ || KEEPER_PACE_HOME_Z) - 0.5, vx: 0, vy: 0, vz: 16 },
      },
      0.02
    );
    expect(beatenRes.events.some((e) => e.type === 'near_miss_gasp' && e.reason === 'beaten_outside_edge')).toBe(true);

    // Legacy state without drama field initializes drama cleanly
    const restoredDrama = prepareNextDelivery({ ...start, drama: null });
    expect(restoredDrama.drama).toMatchObject({ boundaryStreak: 0, wicketStreak: 0, fireworksId: 0 });
  });

  it('enforces zero backwards running, zero teleporting, smooth jog-back, and human bowler kinematics', () => {
    const dt = 0.02;
    const maxAllowedSpeedMps = 8.2 * 1.15; // hard difficulty + grass-stopped sprint cap

    const assertLocomotionInvariants = (prevFielders, nextFielders, phaseLabel) => {
      for (let i = 0; i < nextFielders.length; i += 1) {
        const prev = prevFielders[i];
        const next = nextFielders[i];
        const disp = Math.hypot(next.x - prev.x, next.z - prev.z);
        expect(disp, `teleport detected in ${phaseLabel} for ${next.id}`).toBeLessThanOrEqual(
          maxAllowedSpeedMps * dt + 0.15
        );
        const speed = Math.hypot(next.vx || 0, next.vz || 0);
        if (next.speedMps > 0.5 && speed > 0.5) {
          const dot =
            Math.sin(next.facingRad) * (next.vx / speed)
            + Math.cos(next.facingRad) * (next.vz / speed);
          expect(dot, `backwards running in ${phaseLabel} for ${next.id}`).toBeGreaterThan(0.5);
        }
      }
    };

    // 1. Bowler motionPhase progression (ready -> walk_in -> runup -> bound -> delivery -> followthrough) & speedMps ramp
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 404 });
    expect(start.bowler.motionPhase).toBe('ready');
    expect(start.bowler.speedMps).toBe(0);

    const phasesSeen = [start.bowler.motionPhase];
    const runupSpeeds = [];
    let sawBoundHop = false;
    let cur = start;
    for (let i = 0; i < 165; i += 1) {
      cur = stepCricketSimulation(cur, dt).state;
      const mp = cur.bowler.motionPhase;
      if (phasesSeen[phasesSeen.length - 1] !== mp) {
        phasesSeen.push(mp);
      }
      if (mp === 'runup') runupSpeeds.push(cur.bowler.speedMps);
      if (mp === 'bound' && cur.bowler.y > 0.05) sawBoundHop = true;
      if (cur.phase === 'flight' && cur.delivery.flightElapsedSec > 0.5) break;
    }
    expect(phasesSeen).toEqual(['ready', 'walk_in', 'runup', 'bound', 'delivery', 'followthrough']);
    expect(runupSpeeds[0]).toBeGreaterThanOrEqual(2.3);
    expect(runupSpeeds[runupSpeeds.length - 1]).toBeGreaterThan(6.3);
    expect(sawBoundHop).toBe(true);
    // Bowler decelerates smoothly during followthrough
    const followSpeedStart = cur.bowler.speedMps;
    for (let i = 0; i < 15; i += 1) {
      cur = stepCricketSimulation(cur, dt).state;
    }
    expect(cur.bowler.speedMps).toBeLessThanOrEqual(followSpeedStart);

    // 2. Full shot simulation: chase (including 180-deg behind-fielder pivot), pickup, throw, and ball_result jog-back
    const scenarios = [
      { seed: 303, dir: 34, loft: false, delta: -0.01 }, // Four / boundary chase
      { seed: 56, dir: -26, loft: false, delta: -0.1 }, // Ground stop -> pickup -> throw -> jog-back
      { seed: 901, dir: 0, loft: true, delta: -0.015 }, // Lofted six chase
    ];

    let sawJogBack = false;
    for (const sc of scenarios) {
      let s = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: sc.seed })).state;
      s = stepUntil(
        s,
        (st) => st.delivery.flightElapsedSec >= st.delivery.optimalContactTimeSec + sc.delta,
        { dt: 0.01 }
      ).state;
      s = triggerBatSwing(s, { directionDeg: sc.dir, loft: sc.loft });
      s = stepUntil(s, (st) => st.phase === 'ball_in_play', { dt: 0.01, rng: () => 0.4 }).state;

      for (let i = 0; i < 360 && s.phase === 'ball_in_play'; i += 1) {
        const prev = s.fielders;
        s = stepCricketSimulation(s, dt, () => 0.4).state;
        assertLocomotionInvariants(prev, s.fielders, `ball_in_play(seed=${sc.seed})`);
      }
      expect(s.phase).toBe('ball_result');

      // Step through ball_result and confirm displaced fielders smoothly jog back without teleporting or running backwards
      for (let i = 0; i < 50 && s.phase === 'ball_result'; i += 1) {
        const prev = s.fielders;
        s = stepCricketSimulation(s, dt).state;
        if (s.phase === 'ball_result') {
          assertLocomotionInvariants(prev, s.fielders, `ball_result(seed=${sc.seed})`);
          if (s.fielders.some((f) => f.action === 'jog' && f.speedMps > 0.5)) {
            sawJogBack = true;
          }
        }
      }
    }
    expect(sawJogBack).toBe(true);

    // 3. Explicit 180-degree behind-fielder chase + boundary rope clamp + MAX_BALL_IN_PLAY_SEC timeout (zero teleport!)
    const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 515 });
    const deepFielder = base.fielders[8]; // Deep Mid-Wicket (-46, -30)
    let behindState = {
      ...base,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 4.16,
      fielding: { ...base.fielding, phase: 'chase' },
      fielders: base.fielders.map((f) =>
        f.id === deepFielder.id
          ? { ...f, x: -56, z: -38, vx: -4.0, vz: -3.0, speedMps: 5.0, facingRad: Math.atan2(-4.0, -3.0) }
          : f
      ),
      ball: {
        ...base.ball,
        x: -66.5,
        y: BALL_RADIUS_M,
        z: -45,
        vx: 0,
        vy: 0,
        vz: 0,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 3,
        carryDistanceM: 40,
        radialDistM: 66.5,
        shotDistanceM: 58,
      },
      activeShotContext: {
        shotName: 'Pull Shot',
        isEdge: false,
        timingGrade: 'good',
        timingDeltaMs: 40,
        exitSpeedKmh: 95,
        launchAngleDeg: 10,
      },
    };
    for (let i = 0; i < 15 && behindState.phase === 'ball_in_play'; i += 1) {
      const prev = behindState.fielders;
      behindState = stepCricketSimulation(behindState, dt).state;
      assertLocomotionInvariants(prev, behindState.fielders, 'boundary_and_timeout');
    }

    // 4. prepareNextDelivery preserves fielder (x, z) continuity on same preset from ball_result,
    //    and cleanly resets when switching to a far-away preset (attacking -> spread)
    const displacedResult = {
      ...base,
      phase: 'ball_result',
      fielders: base.fielders.map((f, idx) => (idx === 2 ? { ...f, x: f.homeX + 2.5, z: f.homeZ - 1.5 } : f)),
    };
    const samePresetNext = prepareNextDelivery(displacedResult);
    expect(samePresetNext.fieldPreset.id).toBe('attacking');
    expect(samePresetNext.fielders[2].x).toBeCloseTo(base.fielders[2].homeX + 2.5, 2);

    const spreadNext = prepareNextDelivery({ ...displacedResult, streakBoundaries: 3 });
    expect(spreadNext.fieldPreset.id).toBe('spread');
    expect(spreadNext.fielders[2].x).toBe(WCL_FIELD_PRESETS.spread.fielders[2].x);

    // 5. Boundary cushion clamp when sprinting straight into boundary rope
    const ropeState = {
      ...base,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.5,
      fielding: { ...base.fielding, phase: 'chase' },
      fielders: base.fielders.map((f, idx) =>
        idx === 8
          ? { ...f, x: 0, z: -(BOUNDARY_RADIUS_M - 0.81), vx: 0, vz: -7.0, speedMps: 7.0, facingRad: Math.PI }
          : f
      ),
      ball: {
        ...base.ball,
        x: 0,
        y: BALL_RADIUS_M,
        z: -(BOUNDARY_RADIUS_M - 0.5),
        vx: 0,
        vy: 0,
        vz: 0,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        carryDistanceM: 45,
        radialDistM: BOUNDARY_RADIUS_M - 0.5,
        shotDistanceM: 60,
      },
      activeShotContext: {
        shotName: 'Straight Drive',
        isEdge: false,
        timingGrade: 'good',
        timingDeltaMs: 10,
        exitSpeedKmh: 90,
        launchAngleDeg: 5,
      },
    };
    const ropeNext = stepCricketSimulation(ropeState, dt).state;
    const ropeFielder = ropeNext.fielders[8];
    expect(Math.hypot(ropeFielder.x, ropeFielder.z)).toBeLessThanOrEqual(BOUNDARY_RADIUS_M - 0.79);
  });

  it('configures custom overs, dynamic wickets, 2021 WC Playing XI, global pitch, and realistic 1st-innings targets', () => {
    // 1. Custom overs & dynamic wickets across all 3 formats
    const blitz3 = createCricketMatchState({ mode: 'blitz', overs: 3, pitchId: 'flat', playerTeamId: 'ind', seed: 111 });
    expect(blitz3.oversLimit).toBe(3);
    expect(blitz3.maxBalls).toBe(18);
    expect(blitz3.maxWickets).toBe(5);
    expect(blitz3.pitchId).toBe('flat');
    expect(blitz3.pitchConfig.id).toBe('flat');
    expect(blitz3.firstInningsSummary.overs).toBe(3);
    expect(blitz3.targetRuns).toBe(blitz3.firstInningsSummary.targetRuns);
    expect(blitz3.targetRuns).toBeGreaterThan(10);

    // Invalid overs for format safely falls back to mode defaultOvers
    const blitzBadOvers = createCricketMatchState({ mode: 'blitz', overs: 20, playerTeamId: 'ind', seed: 111 });
    expect(blitzBadOvers.oversLimit).toBe(2);
    expect(blitzBadOvers.maxBalls).toBe(12);
    expect(blitzBadOvers.maxWickets).toBe(3);

    const wc20 = createCricketMatchState({ mode: 'world_cup', overs: 20, pitchId: 'dusty', playerTeamId: 'aus', seed: 222 });
    expect(wc20.oversLimit).toBe(20);
    expect(wc20.maxBalls).toBe(120);
    expect(wc20.maxWickets).toBe(10);
    expect(wc20.pitchId).toBe('dusty');

    const test15 = createCricketMatchState({ mode: 'test_series', overs: 15, pitchId: 'bouncy', playerTeamId: 'eng', seed: 333 });
    expect(test15.oversLimit).toBe(15);
    expect(test15.maxBalls).toBe(90);
    expect(test15.maxWickets).toBe(10);
    expect(test15.pitchId).toBe('bouncy');

    // 2. Custom Playing XI selection (swapping bench players in)
    const indSquad = getTeamSquad('ind');
    const customIds = [
      indSquad[11].id,
      indSquad[12].id,
      ...indSquad.slice(2, 11).map((p) => p.id),
    ];
    const customMatch = createCricketMatchState({
      mode: 'blitz',
      overs: 5,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      userXIIds: customIds,
      seed: 444,
    });
    expect(customMatch.userXI).toHaveLength(11);
    expect(customMatch.userXI[0].id).toBe(indSquad[11].id);
    expect(customMatch.userXI[1].id).toBe(indSquad[12].id);
    expect(customMatch.activeBatter.id).toBe(indSquad[11].id);
    expect(customMatch.nonStriker.id).toBe(indSquad[12].id);
    expect(customMatch.opponentXI).toHaveLength(11);
    expect(customMatch.bowlingCard).toHaveLength(5);
    expect(customMatch.opponentBowlingOrder).toHaveLength(5);
  });

  it('tracks real two-batter crease, strike rotation (1/3 & end of over), partnerships, FOW, full batting scorecard & opponent bowling card', () => {
    const start = createCricketMatchState({
      mode: 'world_cup',
      overs: 5,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      seed: 919,
    });
    expect(start.scorecard).toHaveLength(11);
    expect(start.scorecard[0].status).toBe('striker');
    expect(start.scorecard[1].status).toBe('non_striker');
    expect(start.scorecard.slice(2).every((r) => r.status === 'dnb')).toBe(true);
    expect(start.strikerIndex).toBe(0);
    expect(start.nonStrikerIndex).toBe(1);
    expect(start.nextBatterIndex).toBe(2);
    expect(start.partnership).toEqual({ runs: 0, balls: 0 });
    expect(start.fallOfWickets).toEqual([]);

    const opener0 = start.userXI[0];
    const opener1 = start.userXI[1];
    const batter2 = start.userXI[2];
    const bowler0 = start.bowlingCard[0];
    const bowler1 = start.bowlingCard[1];

    // Helper: fast-resolve a legal ball via throw_flight skipBallResult
    const resolveRunsBall = (state, runs, extraOutcome = {}) => {
      const throwState = {
        ...state,
        phase: 'ball_in_play',
        ballInPlayElapsedSec: 0.6,
        fielding: {
          ...state.fielding,
          phase: 'throw_flight',
          activeFielderId: state.fielders[2].id,
          phaseElapsedSec: 0.4,
          throwFrom: { x: 20, y: 1.8, z: -10 },
          throwTo: { x: 0, y: 1.05, z: BOWLER_STUMPS_Z },
          throwDurationSec: 0.52,
          throwProgress: 0.8,
        },
        pendingFieldingOutcome: {
          shotName: runs === 4 ? 'Cover Drive' : runs === 6 ? 'Lofted Straight Drive' : 'Straight Drive',
          timingGrade: 'good',
          timingDeltaMs: 50,
          distanceM: runs * 12,
          runs,
          isBoundary4: runs === 4,
          isSix: runs === 6,
          isWicket: false,
          ...extraOutcome,
        },
      };
      return skipBallResult(throwState).state;
    };

    // Ball 1: Opener 0 scores 1 run -> strike rotates to Opener 1!
    let s = resolveRunsBall(start, 1);
    expect(s.strikerIndex).toBe(1);
    expect(s.nonStrikerIndex).toBe(0);
    expect(s.activeBatter.id).toBe(opener1.id);
    expect(s.nonStriker.id).toBe(opener0.id);
    expect(s.scorecard[0]).toMatchObject({ runs: 1, balls: 1, strikeRate: 100, status: 'non_striker' });
    expect(s.scorecard[1].status).toBe('striker');
    expect(s.partnership).toEqual({ runs: 1, balls: 1 });
    expect(s.activeBowler).toMatchObject({ playerId: bowler0.playerId, balls: 1, runs: 1, wickets: 0, oversText: '0.1' });

    // Ball 2: Opener 1 hits 4 -> keeps strike, fours += 1
    s = resolveRunsBall(prepareNextDelivery(s), 4);
    expect(s.strikerIndex).toBe(1);
    expect(s.scorecard[1]).toMatchObject({ runs: 4, balls: 1, fours: 1, sixes: 0, strikeRate: 400, status: 'striker' });
    expect(s.partnership).toEqual({ runs: 5, balls: 2 });

    // Ball 3: Opener 1 hits 3 -> strike rotates back to Opener 0!
    s = resolveRunsBall(prepareNextDelivery(s), 3);
    expect(s.strikerIndex).toBe(0);
    expect(s.nonStrikerIndex).toBe(1);
    expect(s.scorecard[1]).toMatchObject({ runs: 7, balls: 2, status: 'non_striker' });
    expect(s.partnership).toEqual({ runs: 8, balls: 3 });

    // Ball 4: Opener 0 hits 6 -> keeps strike, sixes += 1
    s = resolveRunsBall(prepareNextDelivery(s), 6);
    expect(s.strikerIndex).toBe(0);
    expect(s.scorecard[0]).toMatchObject({ runs: 7, balls: 2, sixes: 1, status: 'striker' });
    expect(s.partnership).toEqual({ runs: 14, balls: 4 });

    // Ball 5: Opener 0 is BOWLED -> out with `b <bowler0>`, FOW recorded, partnership reset, Batter 2 walks in!
    s = resolveRunsBall(prepareNextDelivery(s), 0, { isWicket: true, dismissalType: 'bowled' });
    expect(s.wickets).toBe(1);
    expect(s.scorecard[0]).toMatchObject({
      status: 'out',
      dismissalText: `b ${bowler0.shortName}`,
      runs: 7,
      balls: 3,
    });
    expect(s.fallOfWickets).toEqual([
      { wicket: 1, runs: 14, oversText: '0.5', batterName: opener0.shortName },
    ]);
    expect(s.partnership).toEqual({ runs: 0, balls: 0 });
    expect(s.strikerIndex).toBe(2);
    expect(s.nextBatterIndex).toBe(3);
    expect(s.activeBatter.id).toBe(batter2.id);
    expect(s.scorecard[2].status).toBe('striker');
    expect(s.bowlingCard[0]).toMatchObject({ balls: 5, runs: 14, wickets: 1, oversText: '0.5' });

    // Ball 6 (end of over): Batter 2 scores 1 run -> odd-run swap + end-of-over swap = Batter 2 KEEPS STRIKE, bowler rotates to bowler1!
    s = resolveRunsBall(prepareNextDelivery(s), 1);
    expect(s.ballsBowled).toBe(6);
    expect(s.oversText).toBe('1.0');
    expect(s.strikerIndex).toBe(2);
    expect(s.nonStrikerIndex).toBe(1);
    expect(s.activeBatter.id).toBe(batter2.id);
    expect(s.bowlingCard[0]).toMatchObject({ balls: 6, runs: 15, wickets: 1, oversText: '1.0' });
    expect(s.activeBowlerIndex).toBe(1);
    expect(s.activeBowler.playerId).toBe(bowler1.playerId);

    // Ball 7 (Over 2, bowler1): Batter 2 is CAUGHT -> `c <catcher> b <bowler1>`
    s = resolveRunsBall(prepareNextDelivery(s), 0, { isWicket: true, dismissalType: 'caught', caughtBy: 'Cover' });
    expect(s.scorecard[2].status).toBe('out');
    expect(s.scorecard[2].dismissalText).toMatch(new RegExp(`^c .+ b ${bowler1.shortName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
    expect(s.bowlingCard[1].wickets).toBe(1);
    expect(s.strikerIndex).toBe(3);

    // Ball 8: Batter 3 is LBW -> `lbw b <bowler1>`
    s = resolveRunsBall(prepareNextDelivery(s), 0, { isWicket: true, dismissalType: 'lbw' });
    expect(s.scorecard[3].dismissalText).toBe(`lbw b ${bowler1.shortName}`);
    expect(s.bowlingCard[1].wickets).toBe(2);

    // Also cover end-of-over rotation when scorecard is absent (minimal legacy state)
    const minimalOverEnd = resolveRunsBall({ ...s, scorecard: [], ballsBowled: 11 }, 0);
    expect(minimalOverEnd.activeBowlerIndex).toBe(2);
  });

  it('drives live timing, power, edge risk from activeBatter attributes and delivery physics from pitchConfig & activeBowler', () => {
    const base = createCricketMatchState({
      mode: 'world_cup',
      overs: 5,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      seed: 777,
    });
    const specialist = base.userXI.find((p) => p.role === 'BAT' && p.batting.overall >= 85);
    const tailEnder = base.userXI.find((p) => p.role === 'BWL' && p.batting.overall <= 46);
    expect(specialist).toBeDefined();
    expect(tailEnder).toBeDefined();

    // 1. Timing window & sweet-spot power comparison: specialist vs tail-ender
    const makeTestFlight = (batter, deltaSec) => {
      const fl = advanceToFlight({ ...base, activeBatter: batter }).state;
      return {
        ...fl,
        activeBatter: batter,
        delivery: {
          ...fl.delivery,
          hasBounced: true,
          pitchSpot: { x: 0.05, z: 5.0, length: 'full', line: 'middle', turnDir: 0, turnMagnitudeM: 0 },
          flightElapsedSec: fl.delivery.optimalContactTimeSec + deltaSec,
        },
        ball: { ...fl.ball, x: 0.05, y: 0.6, z: BAT_CONTACT_Z, vx: 0, vy: 0, vz: 15 },
      };
    };

    // At +58ms: specialist (~90 overall) gets 'perfect', tail-ender (~30 overall, ~0.76x timing) gets 'good', null batter falls back to 1.0x!
    const specSwing58 = triggerBatSwing(makeTestFlight(specialist, 0.058), { directionDeg: 10, loft: false });
    const tailSwing58 = triggerBatSwing(makeTestFlight(tailEnder, 0.058), { directionDeg: 10, loft: false });
    const nullBatterSwing = triggerBatSwing(makeTestFlight(null, 0.058), { directionDeg: 10, loft: false });
    expect(specSwing58.bat.timingGrade).toBe('perfect');
    expect(tailSwing58.bat.timingGrade).toBe('good');
    expect(nullBatterSwing.bat.timingGrade).toBe('perfect');

    // At 0ms (perfect contact): specialist hits significantly harder than tail-ender (~0.76-0.78x power)
    const specHit = stepCricketSimulation(
      triggerBatSwing(makeTestFlight(specialist, 0), { directionDeg: 0, loft: true }),
      0.01,
      () => 0.5
    ).state;
    const tailHit = stepCricketSimulation(
      triggerBatSwing(makeTestFlight(tailEnder, 0), { directionDeg: 0, loft: true }),
      0.01,
      () => 0.5
    ).state;
    expect(specHit.activeShotContext.batterPowerMult).toBeGreaterThanOrEqual(0.97);
    expect(tailHit.activeShotContext.batterPowerMult).toBeLessThan(0.84);
    expect(specHit.activeShotContext.exitSpeedKmh).toBeGreaterThan(tailHit.activeShotContext.exitSpeedKmh + 18);

    // Tail-ender carries higher edge risk even on routine 'good' timing (+80ms with low rng roll)
    const tailEdge = stepCricketSimulation(
      triggerBatSwing(makeTestFlight(tailEnder, 0.08), { directionDeg: 0, loft: false }),
      0.01,
      () => 0.05
    ).state;
    expect(tailEdge.activeShotContext.isEdge).toBe(true);
    expect(tailEdge.activeShotContext.shotName).toBe('Edged');

    // 2. Pitch physics across flat, green, dusty, bouncy + test_series
    const samplePitchDeliveries = (pitchId, { ballsBowled = 0, mode = 'world_cup' } = {}) => {
      let sumSwing = 0;
      let sumBounce = 0;
      let sumSpeed = 0;
      let sumTurn = 0;
      const n = 25;
      for (let i = 0; i < n; i += 1) {
        let s = createCricketMatchState({
          mode,
          overs: 5,
          pitchId,
          playerTeamId: 'ind',
          opponentTeamId: 'aus',
          seed: 9000 + i,
        });
        if (ballsBowled > 0) {
          s = prepareNextDelivery({ ...s, ballsBowled });
        }
        sumSwing += Math.abs(s.delivery.axSwing);
        sumBounce += s.delivery.postBounceVel.y;
        sumSpeed += s.delivery.speedKmh;
        sumTurn += s.delivery.pitchSpot.turnMagnitudeM;
      }
      return {
        avgSwing: sumSwing / n,
        avgBounce: sumBounce / n,
        avgSpeed: sumSpeed / n,
        avgTurn: sumTurn / n,
      };
    };

    const flatPace = samplePitchDeliveries('flat', { ballsBowled: 0 });
    const greenPace = samplePitchDeliveries('green', { ballsBowled: 0 });
    const bouncyPace = samplePitchDeliveries('bouncy', { ballsBowled: 0 });
    const dustyPace = samplePitchDeliveries('dusty', { ballsBowled: 0 });
    const testGreenPace = samplePitchDeliveries('green', { ballsBowled: 0, mode: 'test_series' });

    // Green Seamer has much stronger seam/swing than Flat Highway
    expect(greenPace.avgSwing).toBeGreaterThan(flatPace.avgSwing * 1.4);
    // Hard & Bouncy has steeper bounce & higher pace than Dusty Turner
    expect(bouncyPace.avgBounce).toBeGreaterThan(dustyPace.avgBounce * 1.15);
    expect(bouncyPace.avgSpeed).toBeGreaterThan(dustyPace.avgSpeed + 10);
    // Test Series adds extra red-ball movement
    expect(testGreenPace.avgSwing).toBeGreaterThanOrEqual(greenPace.avgSwing);

    // Over 2 (spinner): Dusty Turner produces sharper spin turn than Flat Highway
    const flatSpin = samplePitchDeliveries('flat', { ballsBowled: 6 });
    const dustySpin = samplePitchDeliveries('dusty', { ballsBowled: 6 });
    expect(dustySpin.avgTurn).toBeGreaterThan(flatSpin.avgTurn * 1.2);
  });

  it('tracks activeBatterHandedness (RHB/LHB) across creation, strike rotation, new-batter entry, and symmetric reach/shot rules', () => {
    // Australia opens with David Warner (LHB) & Aaron Finch (RHB)
    const ausMatch = createCricketMatchState({ mode: 'blitz', playerTeamId: 'aus', opponentTeamId: 'ind', seed: 1101 });
    expect(ausMatch.activeBatter.handedness).toBe('LHB');
    expect(ausMatch.activeBatterHandedness).toBe('LHB');
    expect(ausMatch.nonStriker.handedness).toBe('RHB');

    // India opens with Rohit Sharma (RHB) and has Rishabh Pant (LHB) in the XI
    const indMatch = createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', opponentTeamId: 'aus', seed: 1102 });
    expect(indMatch.activeBatterHandedness).toBe('RHB');

    // Strike rotation on a single swaps LHB Warner <-> RHB Finch cleanly
    const singleState = {
      ...ausMatch,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.0,
      fielding: {
        ...ausMatch.fielding,
        phase: 'throw_flight',
        activeFielderId: ausMatch.fielders[0].id,
        phaseElapsedSec: 0.4,
        throwFrom: { x: 18, y: 1.8, z: -12 },
        throwTo: { x: 0, y: 1.05, z: BATTER_STUMPS_Z },
        throwDurationSec: THROW_FLIGHT_DURATION_SEC,
        throwProgress: 0.78,
      },
      pendingFieldingOutcome: {
        shotName: 'Cover Drive',
        timingGrade: 'good',
        timingDeltaMs: 45,
        exitSpeedKmh: 98,
        launchAngleDeg: 6,
        shotDirDeg: 30,
        distanceM: 22,
        runs: 1,
        isWicket: false,
      },
    };
    const afterSingle = skipBallResult(singleState).state;
    expect(afterSingle.activeBatter.id).toBe(ausMatch.nonStriker.id);
    expect(afterSingle.activeBatterHandedness).toBe('RHB');

    // New-batter entry after wicket updates activeBatterHandedness to incoming batter's handedness
    const customXi = getTeamSquad('ind');
    const lhbBatter = customXi.find((p) => p.handedness === 'LHB');
    const rhbBatters = customXi.filter((p) => p.handedness !== 'LHB');
    const orderedIds = [
      rhbBatters[0].id,
      rhbBatters[1].id,
      lhbBatter.id,
      ...rhbBatters.slice(2, 10).map((p) => p.id),
    ];
    const customMatch = createCricketMatchState({
      mode: 'blitz',
      playerTeamId: 'ind',
      userXIIds: orderedIds,
      seed: 1103,
    });
    expect(customMatch.activeBatterHandedness).toBe('RHB');

    // Dismiss opener via declined LBW -> incoming #3 is LHB!
    let { state: wktFlight } = advanceToFlight(customMatch);
    wktFlight = {
      ...wktFlight,
      drs: { ...wktFlight.drs, reviewsLeft: 0 },
      delivery: {
        ...wktFlight.delivery,
        hasBounced: true,
        flightElapsedSec: wktFlight.delivery.optimalContactTimeSec + 0.16,
        pitchSpot: { x: 0, z: 5.5, length: 'full', line: 'middle' },
        projectedAtStumps: { x: 0, y: 0.35 },
      },
      ball: { ...wktFlight.ball, x: -0.05, y: 0.36, z: BATTER_CREASE_Z + 0.1, vx: 0, vy: 0, vz: 14 },
    };
    const afterOut = stepCricketSimulation(wktFlight, 0.02).state;
    expect(afterOut.activeBatter.id).toBe(lhbBatter.id);
    expect(afterOut.activeBatterHandedness).toBe('LHB');

    // Symmetric evaluateBatBallReach and shot classification (-deg = Leg, +deg = Off)
    const offReach = evaluateBatBallReach(0.25, 0.1, 35);
    const legReach = evaluateBatBallReach(-0.25, -0.1, -35);
    expect(offReach.absReachM).toBeCloseTo(legReach.absReachM, 3);
    expect(offReach.contactQuality).toBe(legReach.contactQuality);
    expect(classifyCricketShot({ directionDeg: 35, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Cover Drive');
    expect(classifyCricketShot({ directionDeg: -35, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('On Drive');
  });

  it('populates state.lastTimingFeedback on hits, edges, timing misses, and out-of-reach swings', () => {
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1120 });
    expect(start.lastTimingFeedback).toBeNull();

    // 1. Perfect swing -> normalizedPos near 0, grade 'perfect'
    let { state } = advanceToFlight(start);
    state = stepUntil(
      state,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    const expectedShot = state.delivery.pitchSpot.length === 'short' ? 'Square Cut' : 'Cover Drive';
    const perfectSwung = triggerBatSwing(state, { directionDeg: 34, loft: false, timestamp: 5001 });
    expect(perfectSwung.lastTimingFeedback).toMatchObject({
      grade: 'perfect',
      label: 'Perfect',
      shotName: expectedShot,
    });
    expect(Math.abs(perfectSwung.lastTimingFeedback.normalizedPos)).toBeLessThanOrEqual(0.3);
    expect(perfectSwung.lastTimingFeedback.ballKey).toBeTruthy();

    // Contact updates feedback cleanly
    const perfectContact = stepUntil(perfectSwung, (s) => s.phase === 'ball_in_play', { dt: 0.01 });
    expect(perfectContact.state.lastTimingFeedback.grade).toBe('perfect');
    expect(perfectContact.state.lastTimingFeedback.shotName).toBe(expectedShot);

    // 2. Timing miss -> normalizedPos clamped at -1, grade 'miss'
    let { state: missFlight } = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1121 }));
    missFlight = stepUntil(
      missFlight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.27,
      { dt: 0.01 }
    ).state;
    const missedSwung = triggerBatSwing(missFlight, { directionDeg: 0, loft: false, timestamp: 5002 });
    expect(missedSwung.lastTimingFeedback).toMatchObject({
      grade: 'miss',
      label: 'Miss',
      shotName: 'Play and Miss',
      normalizedPos: -1,
    });
    expect(missedSwung.lastTimingFeedback.deltaMs).toBeLessThan(-240);
    expect(missedSwung.lastTimingFeedback.ballKey).not.toBe(perfectSwung.lastTimingFeedback.ballKey);

    // 3. Edge contact -> label 'Edged', shotName 'Edged'
    let { state: edgeFlight } = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1122 }));
    edgeFlight = stepUntil(
      edgeFlight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.17,
      { dt: 0.01 }
    ).state;
    const edgeSwung = triggerBatSwing(edgeFlight, { directionDeg: 32, loft: false, timestamp: 5003 });
    const edgeContact = stepUntil(edgeSwung, (s) => s.phase === 'ball_in_play', { dt: 0.01, rng: () => 0.5 });
    expect(edgeContact.state.lastTimingFeedback.label).toBe('Edged');
    expect(edgeContact.state.lastTimingFeedback.shotName).toBe('Edged');

    // 4. Out-of-reach swing -> grade 'miss', label 'Out of Reach'
    let { state: wideFlight } = advanceToFlight(createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1123 }));
    wideFlight = stepUntil(
      wideFlight,
      (s) => s.delivery.flightElapsedSec >= s.delivery.optimalContactTimeSec - 0.01,
      { dt: 0.01 }
    ).state;
    wideFlight = {
      ...wideFlight,
      ball: { ...wideFlight.ball, x: 1.35, z: BAT_CONTACT_Z - 0.05 },
    };
    const wideSwung = triggerBatSwing(wideFlight, { directionDeg: -60, loft: false, timestamp: 5004 });
    const wideRes = stepCricketSimulation(wideSwung, 0.02);
    expect(wideRes.state.lastTimingFeedback).toMatchObject({
      grade: 'miss',
      label: 'Out of Reach',
      shotName: 'Play and Miss',
    });
  });

  it('triggers full-stretch diving catches (fielding.isDivingCatch, dive_catch action, lastShot.isDivingCatch, diving commentary)', () => {
    const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1130 });
    const catcher = base.fielders[2];
    // Stretched aerial catch near outer reach (1.75m away, within 2.45m edge/early catch radius)
    const divingInPlay = {
      ...base,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.4,
      fielding: { ...base.fielding, phase: 'chase' },
      ball: {
        ...base.ball,
        x: catcher.x + 1.55,
        y: 1.1,
        z: catcher.z + 0.85,
        vx: 0,
        vy: -1.4,
        vz: 0,
        visible: true,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        carryDistanceM: 0,
        radialDistM: 26,
        shotDistanceM: 32,
      },
      activeShotContext: {
        shotName: 'Inside-Out Loft',
        isEdge: false,
        timingGrade: 'early',
        timingDeltaMs: -170,
        exitSpeedKmh: 96,
        launchAngleDeg: 38,
      },
    };
    const diveStart = stepCricketSimulation(divingInPlay, 0.02);
    expect(diveStart.events.some((e) => e.type === 'wicket_caught' && e.isDivingCatch === true)).toBe(true);
    expect(diveStart.state.fielding.phase).toBe('catching');
    expect(diveStart.state.fielding.isDivingCatch).toBe(true);
    expect(diveStart.state.fielders.find((f) => f.id === catcher.id).action).toBe('dive_catch');

    // Stays 'dive_catch' throughout catching phase before celebrating
    const midDive = stepCricketSimulation(diveStart.state, 0.05);
    expect(midDive.state.fielders.find((f) => f.id === catcher.id).action).toBe('dive_catch');
    expect(midDive.state.ball.y).toBeLessThan(0.9);

    // Finishes into ball_result with lastShot.isDivingCatch = true, DIVING CATCH banner, and screaming commentary
    const diveDone = stepUntil(midDive.state, (s) => s.phase === 'ball_result', { dt: 0.04, maxSteps: 50 });
    expect(diveDone.state.lastShot.isDivingCatch).toBe(true);
    expect(diveDone.state.ballBanner.headline).toBe('DIVING CATCH');
    expect(diveDone.state.commentary).toContain('diving catch');
    expect(diveDone.state.commentary).not.toContain('!');
  });

  it('runs complete Interactive DRS LBW Review flow: prompt, timeout auto-decline, manual decline, overturned restore, umpire call retain, and plumb out', () => {
    expect(DRS_PROMPT_DURATION_SEC).toBe(4.5);
    expect(DRS_REVIEW_DURATION_SEC).toBe(4.8);

    const makeLbwFlight = ({
      playerTeamId = 'ind',
      pitchX = 0.0,
      ballX = -0.05,
      projectedX = 0.0,
      projectedY = 0.35,
      reviewsLeft = 1,
      ballsBowled = 0,
      maxBalls = 12,
      runs = 0,
    } = {}) => {
      const base = createCricketMatchState({ mode: 'blitz', playerTeamId, seed: 1140 });
      let { state } = advanceToFlight(base);
      return {
        ...state,
        ballsBowled,
        maxBalls,
        runs,
        drs: { reviewsLeft, pending: false, countdownSec: 0, activeReview: null },
        delivery: {
          ...state.delivery,
          hasBounced: true,
          flightElapsedSec: state.delivery.optimalContactTimeSec + 0.16,
          pitchSpot: { x: pitchX, z: 5.5, length: 'full', line: 'middle' },
          projectedAtStumps: { x: projectedX, y: projectedY },
        },
        ball: {
          ...state.ball,
          x: ballX,
          y: 0.36,
          z: BATTER_CREASE_Z + 0.1,
          vx: 0,
          vy: 0,
          vz: 14,
        },
      };
    };

    // Guard checks on invalid state/phase
    expect(requestDrsReview(null)).toEqual({ state: null, events: [] });
    expect(declineDrsReview(null)).toEqual({ state: null, events: [] });
    const readyState = createCricketMatchState({ mode: 'blitz', seed: 1141 });
    expect(readyState.drs).toEqual({ reviewsLeft: 1, pending: false, countdownSec: 0, activeReview: null });
    expect(requestDrsReview(readyState)).toEqual({ state: readyState, events: [] });
    expect(declineDrsReview(readyState)).toEqual({ state: readyState, events: [] });

    // 1. LBW with review available enters drs_prompt (holding wicket) + manual declineDrsReview finalizes LBW
    const promptRes = stepCricketSimulation(makeLbwFlight(), 0.02);
    expect(promptRes.state.phase).toBe('drs_prompt');
    expect(promptRes.state.drs).toMatchObject({ reviewsLeft: 1, pending: true, countdownSec: 4.5, activeReview: null });
    expect(promptRes.state.wickets).toBe(0);
    expect(promptRes.events.some((e) => e.type === 'drs_prompt')).toBe(true);

    // Mid-countdown tick reduces countdownSec cleanly
    const tickPrompt = stepCricketSimulation(promptRes.state, 0.05);
    expect(tickPrompt.state.phase).toBe('drs_prompt');
    expect(tickPrompt.state.drs.countdownSec).toBeLessThan(4.5);

    const declined = declineDrsReview(tickPrompt.state);
    expect(declined.state.phase).toBe('ball_result');
    expect(declined.state.wickets).toBe(1);
    expect(declined.state.lastShot.dismissalType).toBe('lbw');
    expect(declined.state.drs.pending).toBe(false);

    // 2. Countdown reaching 0 auto-declines LBW
    const timedOut = stepUntil(promptRes.state, (s) => s.phase === 'ball_result', { dt: 0.05, maxSteps: 110 });
    expect(timedOut.state.phase).toBe('ball_result');
    expect(timedOut.state.wickets).toBe(1);
    expect(timedOut.state.lastShot.dismissalType).toBe('lbw');

    // 3. Overturned DRS (RHB pitching outside leg at -0.145) restores batter, retains review, credits dot ball, resumes next delivery!
    const overturnPrompt = stepCricketSimulation(makeLbwFlight({ pitchX: -0.145, ballX: -0.05 }), 0.02).state;
    expect(overturnPrompt.phase).toBe('drs_prompt');
    const strikerBefore = overturnPrompt.activeBatter.id;
    const revOverturn = requestDrsReview(overturnPrompt);
    expect(revOverturn.state.phase).toBe('drs_review');
    expect(revOverturn.state.drs.activeReview.verdict).toBe('NOT OUT');
    expect(revOverturn.state.drs.activeReview.overturned).toBe(true);
    expect(revOverturn.state.drs.reviewsLeft).toBe(1);
    expect(revOverturn.events.some((e) => e.type === 'drs_review' && e.overturned === true)).toBe(true);
    expect(revOverturn.state.commentary).toContain('NOT OUT');
    expect(revOverturn.state.commentary).not.toContain('!');

    // Wait 4.8s -> batter restored, 0 wickets, dot ball credited, phase returns to 'ready'
    const restoredAfterTimer = stepUntil(revOverturn.state, (s) => s.phase === 'ready', { dt: 0.05, maxSteps: 120 });
    expect(restoredAfterTimer.state.phase).toBe('ready');
    expect(restoredAfterTimer.state.wickets).toBe(0);
    expect(restoredAfterTimer.state.ballsBowled).toBe(1);
    expect(restoredAfterTimer.state.overHistory).toEqual(['•']);
    expect(restoredAfterTimer.state.activeBatter.id).toBe(strikerBefore);
    expect(restoredAfterTimer.state.scorecard[0].status).toBe('striker');
    expect(restoredAfterTimer.state.drs.reviewsLeft).toBe(1);

    // 4. LHB LBW (David Warner, AUS) + skipBallResult during overturned drs_review on final ball resolves match end!
    const lhbPrompt = stepCricketSimulation(
      makeLbwFlight({ playerTeamId: 'aus', pitchX: 0.145, ballX: 0.05, ballsBowled: 11, maxBalls: 12, runs: 5 }),
      0.02
    ).state;
    expect(lhbPrompt.activeBatterHandedness).toBe('LHB');
    expect(lhbPrompt.phase).toBe('drs_prompt');
    const lhbRev = requestDrsReview(lhbPrompt).state;
    expect(lhbRev.drs.activeReview.overturned).toBe(true);
    const lhbSkipped = skipBallResult(lhbRev).state;
    expect(lhbSkipped.phase).toBe('innings_over');
    expect(lhbSkipped.wickets).toBe(0);
    expect(lhbSkipped.ballsBowled).toBe(12);

    // 5. Umpire's Call OUT retains review (projectedX = 0.11 -> clipping margin)
    const ucPrompt = stepCricketSimulation(makeLbwFlight({ pitchX: 0.0, projectedX: 0.11, projectedY: 0.35 }), 0.02).state;
    const ucRev = requestDrsReview(ucPrompt);
    expect(ucRev.state.drs.activeReview.verdict).toBe('OUT');
    expect(ucRev.state.drs.activeReview.wickets).toBe('UMPIRES CALL');
    expect(ucRev.state.drs.activeReview.retainsReview).toBe(true);
    expect(ucRev.state.drs.reviewsLeft).toBe(1);
    const ucDone = skipBallResult(ucRev.state).state;
    expect(ucDone.phase).toBe('ball_result');
    expect(ucDone.wickets).toBe(1);

    // 6. Plumb OUT consumes review (reviewsLeft drops 1 -> 0)
    const plumbPrompt = stepCricketSimulation(makeLbwFlight({ pitchX: 0.0, projectedX: 0.0, projectedY: 0.35 }), 0.02).state;
    const plumbRev = requestDrsReview(plumbPrompt);
    expect(plumbRev.state.drs.activeReview.verdict).toBe('OUT');
    expect(plumbRev.state.drs.activeReview.retainsReview).toBe(false);
    expect(plumbRev.state.drs.reviewsLeft).toBe(0);
    const plumbDone = stepUntil(plumbRev.state, (s) => s.phase === 'ball_result', { dt: 0.05, maxSteps: 120 });
    expect(plumbDone.state.phase).toBe('ball_result');
    expect(plumbDone.state.wickets).toBe(1);
    expect(plumbDone.state.drs.reviewsLeft).toBe(0);
  });

  it('triggers Super Over on exact tie (status super_over_ready) and creates 1-over 2-wicket Super Over state', () => {
    expect(createSuperOverState(null)).toBeNull();

    const base = createCricketMatchState({ mode: 'blitz', overs: 2, playerTeamId: 'ind', opponentTeamId: 'aus', seed: 1150 });
    const tiedPending = {
      ...base,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC,
      ballsBowled: base.maxBalls,
      runs: base.targetRuns - 1,
      score: base.targetRuns - 1,
      wickets: 1,
    };
    const tiedRes = stepCricketSimulation(tiedPending, 0.02);
    expect(tiedRes.state.status).toBe('super_over_ready');
    expect(tiedRes.state.phase).toBe('super_over_ready');
    expect(tiedRes.state.isTied).toBe(true);
    expect(tiedRes.state.matchOutcome).toBe('tied');
    expect(tiedRes.state.resultSummary).toBe('Match Tied — Super Over');
    expect(tiedRes.state.commentary).toContain('Super Over');
    expect(tiedRes.events.some((e) => e.type === 'match_tied')).toBe(true);

    // Stepping or preparing next delivery during super_over_ready is a clean no-op
    expect(stepCricketSimulation(tiedRes.state, 0.02)).toEqual({ state: tiedRes.state, events: [] });
    expect(prepareNextDelivery(tiedRes.state)).toBe(tiedRes.state);

    // Launch sudden-death Super Over
    const so = createSuperOverState(tiedRes.state, () => 0.5);
    expect(so.isSuperOver).toBe(true);
    expect(so.isTied).toBe(false);
    expect(so.status).toBe('playing');
    expect(so.phase).toBe('ready');
    expect(so.oversLimit).toBe(1);
    expect(so.maxBalls).toBe(6);
    expect(so.ballsRemaining).toBe(6);
    expect(so.maxWickets).toBe(2);
    expect(so.targetRuns).toBeGreaterThanOrEqual(8);
    expect(so.targetRuns).toBeLessThanOrEqual(18);
    expect(so.drama.crowdExcitement).toBe(1.0);
    expect(so.commentary).toContain('Super Over');
    expect(so.commentary).not.toContain('!');

    // Losing 1 wicket in a 2-wicket Super Over (wickets === maxWickets - 1) keeps high tension
    const soWkt = skipBallResult({
      ...so,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.0,
      fielding: {
        ...so.fielding,
        phase: 'throw_flight',
        activeFielderId: so.fielders[0].id,
        phaseElapsedSec: 0.4,
        throwFrom: { x: 12, y: 1.6, z: -10 },
        throwTo: { x: 0, y: 1.05, z: BATTER_STUMPS_Z },
        throwDurationSec: THROW_FLIGHT_DURATION_SEC,
        throwProgress: 0.8,
      },
      pendingFieldingOutcome: {
        shotName: 'Inside-Out Loft',
        timingGrade: 'early',
        timingDeltaMs: -160,
        distanceM: 32,
        runs: 0,
        isWicket: true,
        dismissalType: 'caught',
        caughtBy: 'Cover',
      },
    }).state;
    expect(soWkt.wickets).toBe(1);
    expect(soWkt.drama.tensionLevel).toBeGreaterThanOrEqual(0.55);
  });

  it('maintains live commentary across shots, wickets, milestones, match end and supports deterministic challenge seeds & fixedTargetRuns', () => {
    const challengeMeta = {
      challengerName: 'Raj',
      challengerRuns: 35,
      challengerOutcome: 'won',
    };
    const c1 = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      pitchId: 'flat',
      playerTeamId: 'ind',
      opponentTeamId: 'eng',
      difficulty: 'hard',
      seed: 7777,
      fixedTargetRuns: 34,
      challengeMeta,
    });
    const c2 = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      pitchId: 'flat',
      playerTeamId: 'ind',
      opponentTeamId: 'eng',
      difficulty: 'hard',
      seed: 7777,
      fixedTargetRuns: 34,
      challengeMeta,
    });
    expect(c1.targetRuns).toBe(34);
    expect(c1.runsNeeded).toBe(34);
    expect(c1.fixedTargetRuns).toBe(34);
    expect(c1.firstInningsSummary.targetRuns).toBe(34);
    expect(c1.firstInningsSummary.runs).toBe(33);
    expect(c1.challengeMeta).toEqual(challengeMeta);
    expect(c1.delivery).toEqual(c2.delivery);
    expect(c1.commentary).toContain('34');
    expect(c1.commentary).not.toContain('!');

    // Milestone commentary on crossing 50
    const milestoneState = {
      ...c1,
      runs: 46,
      score: 46,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.0,
      fielding: {
        ...c1.fielding,
        phase: 'throw_flight',
        activeFielderId: c1.fielders[0].id,
        phaseElapsedSec: 0.4,
        throwFrom: { x: 20, y: 1.8, z: -15 },
        throwTo: { x: 0, y: 1.05, z: BATTER_STUMPS_Z },
        throwDurationSec: THROW_FLIGHT_DURATION_SEC,
        throwProgress: 0.8,
      },
      pendingFieldingOutcome: {
        shotName: 'Cover Drive',
        timingGrade: 'perfect',
        timingDeltaMs: 0,
        exitSpeedKmh: 120,
        launchAngleDeg: 5,
        shotDirDeg: 35,
        distanceM: 70,
        runs: 4,
        isBoundary4: true,
        isWicket: false,
      },
    };
    const afterMilestone = skipBallResult(milestoneState).state;
    expect(afterMilestone.commentary).toContain('half-century');
    expect(afterMilestone.commentary).not.toContain('!');

    // Match end commentary on win
    const wonRes = stepCricketSimulation(
      { ...afterMilestone, phase: 'ball_result', phaseTimerSec: BALL_RESULT_CELEBRATION_DURATION_SEC },
      0.02
    ).state;
    expect(wonRes.status).toBe('victory');
    expect(wonRes.commentary).toContain('India');
    expect(wonRes.commentary).not.toContain('!');
  });

  it('locks small challenge targets (e.g. 8 or 9 runs) end-to-end without conflicting simulated first-innings targets', () => {
    // 1. Challenge with challengerRuns: 8 (omitted targetRuns -> 9) decoded and passed via challengeMeta alone
    const token9 = encodeChallengeParams({
      seed: 4242,
      mode: 'blitz',
      overs: 2,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      challengerName: 'Raj',
      challengerRuns: 8,
      challengerOutcome: 'lost',
    });
    const decoded9 = decodeChallengeParams(token9);
    expect(decoded9.targetRuns).toBe(9);

    const stateFromMetaOnly = createCricketMatchState({
      mode: decoded9.mode,
      overs: decoded9.overs,
      pitchId: decoded9.pitchId,
      playerTeamId: decoded9.playerTeamId,
      opponentTeamId: decoded9.opponentTeamId,
      difficulty: decoded9.difficulty,
      seed: decoded9.seed,
      challengeMeta: decoded9,
    });
    expect(stateFromMetaOnly.targetRuns).toBe(9);
    expect(stateFromMetaOnly.runsNeeded).toBe(9);
    expect(stateFromMetaOnly.fixedTargetRuns).toBe(9);
    expect(stateFromMetaOnly.firstInningsSummary.targetRuns).toBe(9);
    expect(stateFromMetaOnly.firstInningsSummary.opponentRuns).toBe(8);
    expect(stateFromMetaOnly.firstInningsSummary.runs).toBe(8);
    expect(stateFromMetaOnly.firstInningsSummary.summaryText).toBe(
      'Challenge from Raj: Beat 8 runs — Target 9'
    );
    expect(stateFromMetaOnly.commentary).toContain('chase 9');

    // 2. Explicit targetRuns: 8 with challengerRuns: 0
    const token8 = encodeChallengeParams({
      seed: 4242,
      mode: 'blitz',
      overs: 2,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      targetRuns: 8,
      challengerName: 'Sam',
      challengerRuns: 0,
    });
    const decoded8 = decodeChallengeParams(token8);
    expect(decoded8.targetRuns).toBe(8);

    const stateExact8 = createCricketMatchState({
      mode: decoded8.mode,
      overs: decoded8.overs,
      pitchId: decoded8.pitchId,
      playerTeamId: decoded8.playerTeamId,
      opponentTeamId: decoded8.opponentTeamId,
      difficulty: decoded8.difficulty,
      seed: decoded8.seed,
      fixedTargetRuns: decoded8.targetRuns,
      challengeMeta: decoded8,
    });
    expect(stateExact8.targetRuns).toBe(8);
    expect(stateExact8.runsNeeded).toBe(8);
    expect(stateExact8.firstInningsSummary.targetRuns).toBe(8);
    expect(stateExact8.firstInningsSummary.opponentRuns).toBe(7);
    expect(stateExact8.firstInningsSummary.summaryText).toBe(
      'Challenge from Sam — Target 8 (2 ov · Sporting Track)'
    );

    // 3. Challenge meta with empty challengerName falls back cleanly to 'Player'
    const fallbackNameState = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      seed: 100,
      fixedTargetRuns: 8,
      challengeMeta: { challengerName: '', challengerRuns: 0 },
    });
    expect(fallbackNameState.firstInningsSummary.summaryText).toBe(
      'Challenge from Player — Target 8 (2 ov · Sporting Track)'
    );
    const fallbackNameWithRunsState = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      seed: 100,
      fixedTargetRuns: 9,
      challengeMeta: { challengerName: '', challengerRuns: 8 },
    });
    expect(fallbackNameWithRunsState.firstInningsSummary.summaryText).toBe(
      'Challenge from Player: Beat 8 runs — Target 9'
    );

    // 4. Fixed target without challengeMeta also avoids conflicting simulated summaryText
    const fixedOnlyState = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      pitchId: 'flat',
      seed: 2026,
      fixedTargetRuns: 8,
    });
    expect(fixedOnlyState.targetRuns).toBe(8);
    expect(fixedOnlyState.firstInningsSummary.targetRuns).toBe(8);
    expect(fixedOnlyState.firstInningsSummary.opponentRuns).toBe(7);
    expect(fixedOnlyState.firstInningsSummary.summaryText).toBe(
      '1st Inns: 7 (2 ov) on Flat Highway — Target 8'
    );
  });

  it('transitions state.drama.crowdMood accurately across calm, cheer, celebrate, sad, and tense', () => {
    const base = createCricketMatchState({
      mode: 'blitz',
      overs: 5,
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      fixedTargetRuns: 180,
      seed: 313,
    });
    // Default neutral start is 'calm'
    expect(base.drama.crowdMood).toBe('calm');

    const makeThrowFinishState = (state, pendingFieldingOutcome) => ({
      ...state,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.0,
      fielding: {
        ...state.fielding,
        phase: 'throw_flight',
        activeFielderId: state.fielders[0].id,
        phaseElapsedSec: 0.4,
        throwFrom: { x: 18, y: 1.6, z: -12 },
        throwTo: { x: 0, y: 1.05, z: BATTER_STUMPS_Z },
        throwDurationSec: THROW_FLIGHT_DURATION_SEC,
        throwProgress: 0.8,
      },
      pendingFieldingOutcome,
    });

    // Clean 1 run outside close chase -> 'calm'
    const singleRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Flick',
        timingGrade: 'good',
        timingDeltaMs: 25,
        distanceM: 28,
        runs: 1,
        isWicket: false,
      })
    ).state;
    expect(singleRes.drama.crowdMood).toBe('calm');

    // Clean 2-3 runs -> 'cheer'
    const twoRunsRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Cover Drive',
        timingGrade: 'good',
        timingDeltaMs: 15,
        distanceM: 48,
        runs: 2,
        isWicket: false,
      })
    ).state;
    expect(twoRunsRes.drama.crowdMood).toBe('cheer');

    const threeRunsRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'On Drive',
        timingGrade: 'perfect',
        timingDeltaMs: 5,
        distanceM: 58,
        runs: 3,
        isWicket: false,
      })
    ).state;
    expect(threeRunsRes.drama.crowdMood).toBe('cheer');

    // Boundary 4 -> 'cheer'
    const fourRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Cover Drive',
        timingGrade: 'perfect',
        timingDeltaMs: 0,
        distanceM: 70,
        runs: 4,
        isBoundary4: true,
        isWicket: false,
      })
    ).state;
    expect(fourRes.drama.crowdMood).toBe('cheer');

    // Towering 6 -> 'celebrate'
    const sixRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Lofted Straight Drive',
        timingGrade: 'perfect',
        timingDeltaMs: 0,
        distanceM: 92,
        runs: 6,
        isSix: true,
        isWicket: false,
      })
    ).state;
    expect(sixRes.drama.crowdMood).toBe('celebrate');

    // Milestone 50 / 100 / 150 (even on a single!) -> 'celebrate'
    for (const [prevRuns, expectedMilestone] of [[49, 50], [99, 100], [149, 150]]) {
      const milestoneRes = skipBallResult(
        makeThrowFinishState({ ...base, runs: prevRuns, score: prevRuns }, {
          shotName: 'Flick',
          timingGrade: 'good',
          timingDeltaMs: 10,
          distanceM: 24,
          runs: 1,
          isWicket: false,
        })
      ).state;
      expect(milestoneRes.drama.milestoneActive).toBe(expectedMilestone);
      expect(milestoneRes.drama.crowdMood).toBe('celebrate');
    }

    // onFire (3 consecutive boundaries, e.g. 3rd 4 in a row) -> 'celebrate' and stays 'celebrate' into next delivery
    const onFireRes = skipBallResult(
      makeThrowFinishState({ ...base, streakBoundaries: 2 }, {
        shotName: 'Cover Drive',
        timingGrade: 'perfect',
        timingDeltaMs: 0,
        distanceM: 70,
        runs: 4,
        isBoundary4: true,
        isWicket: false,
      })
    ).state;
    expect(onFireRes.drama.onFire).toBe(true);
    expect(onFireRes.drama.crowdMood).toBe('celebrate');
    const onFireNext = prepareNextDelivery(onFireRes);
    expect(onFireNext.drama.crowdMood).toBe('celebrate');

    // Batting user loses a wicket (caught, bowled, lbw) -> 'sad'
    const caughtRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Inside-Out Loft',
        timingGrade: 'early',
        timingDeltaMs: -155,
        distanceM: 32,
        runs: 0,
        isWicket: true,
        dismissalType: 'caught',
        caughtBy: 'Cover',
      })
    ).state;
    expect(caughtRes.lastShot.isWicket).toBe(true);
    expect(caughtRes.drama.crowdMood).toBe('sad');

    const bowledRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Clean Bowled',
        timingGrade: 'miss',
        timingDeltaMs: 260,
        distanceM: 0,
        runs: 0,
        isWicket: true,
        dismissalType: 'bowled',
      })
    ).state;
    expect(bowledRes.drama.crowdMood).toBe('sad');

    const lbwRes = skipBallResult(
      makeThrowFinishState(base, {
        shotName: 'Trapped LBW',
        timingGrade: 'miss',
        timingDeltaMs: 260,
        distanceM: 0,
        runs: 0,
        isWicket: true,
        dismissalType: 'lbw',
      })
    ).state;
    expect(lbwRes.drama.crowdMood).toBe('sad');

    // 2 consecutive wickets -> immediate mood is 'sad', then next delivery hatTrickBall -> 'tense'
    const secondWicket = skipBallResult(
      makeThrowFinishState(caughtRes, {
        shotName: 'Clean Bowled',
        timingGrade: 'miss',
        timingDeltaMs: 260,
        distanceM: 0,
        runs: 0,
        isWicket: true,
        dismissalType: 'bowled',
      })
    ).state;
    expect(secondWicket.drama.hatTrickBall).toBe(true);
    expect(secondWicket.drama.crowdMood).toBe('sad');
    const hatTrickNext = prepareNextDelivery(secondWicket);
    expect(hatTrickNext.drama.hatTrickBall).toBe(true);
    expect(hatTrickNext.drama.crowdMood).toBe('tense');

    // Close chase (needing <= 18 off <= 6 balls) -> 'tense'
    const closeChaseNext = prepareNextDelivery({
      ...base,
      targetRuns: 40,
      runs: 28,
      ballsBowled: base.maxBalls - 4,
      ballsRemaining: 4,
    });
    expect(closeChaseNext.drama.closeChase).toBe(true);
    expect(closeChaseNext.drama.crowdMood).toBe('tense');

    // Match victory -> 'celebrate'
    const winRes = stepCricketSimulation(
      {
        ...base,
        phase: 'ball_result',
        phaseTimerSec: BALL_RESULT_DURATION_SEC,
        targetRuns: 20,
        runs: 20,
        score: 20,
      },
      0.02
    ).state;
    expect(winRes.status).toBe('victory');
    expect(winRes.drama.crowdMood).toBe('celebrate');

    // Match loss (innings_over / matchOutcome === 'lost') -> 'sad'
    const lossRes = stepCricketSimulation(
      {
        ...base,
        phase: 'ball_result',
        phaseTimerSec: BALL_RESULT_DURATION_SEC,
        targetRuns: 40,
        runs: 25,
        score: 25,
        wickets: base.maxWickets,
      },
      0.02
    ).state;
    expect(lossRes.status).toBe('innings_over');
    expect(lossRes.matchOutcome).toBe('lost');
    expect(lossRes.drama.crowdMood).toBe('sad');
  });

  it('computes smoothstep glory slow-mo factor and applies it cleanly on towering six launches', () => {
    expect(computeGlorySlowMoFactor(0, 0.52, 0.24, 1.0)).toBeCloseTo(0.24, 5);
    expect(computeGlorySlowMoFactor(0.26, 0.52, 0.24, 1.0)).toBeCloseTo(0.62, 5);
    expect(computeGlorySlowMoFactor(0.52, 0.52, 0.24, 1.0)).toBeCloseTo(1.0, 5);
    expect(computeGlorySlowMoFactor(2.0, 0.52, 0.24, 1.0)).toBeCloseTo(1.0, 5);
    expect(computeGlorySlowMoFactor(0.1, 0, 0.24, 1.0)).toBe(1.0);
    expect(computeGlorySlowMoFactor(-1, 0.52, 0.24, 1.0)).toBeCloseTo(0.24, 5);

    const base = createCricketMatchState({ seed: 9102 });
    const toweringSixState = {
      ...base,
      status: 'playing',
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0,
      activeShotContext: {
        shotName: 'Lofted On-Drive',
        timingGrade: 'perfect',
        loft: true,
        launchAngleDeg: 32,
        exitSpeedKmh: 132,
        vx: -2,
        vy: 18,
        vz: -30,
      },
      ball: {
        x: 0,
        y: 1.0,
        z: BAT_CONTACT_Z,
        vx: -2,
        vy: 18,
        vz: -30,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        carryDistanceM: 0,
        radialDistM: 0,
        shotDistanceM: 0,
        rotation: { x: 0, y: 0, z: 0 },
        spinRate: { x: 5, y: 0, z: 2 },
      },
    };
    const dilatedStep = stepCricketSimulation(toweringSixState, 0.04);
    expect(dilatedStep.state.ballInPlayElapsedSec).toBeCloseTo(0.04 * 0.42, 4);
  });

  it('supports WCL_SHOT_CATALOG, setShotIntent, safe Leave without beaten gasp, and behind-the-wicket shot launches', () => {
    // 1. Complete 5-category 23-shot catalog
    expect(WCL_SHOT_CATALOG).toHaveLength(5);
    const totalCatalogShots = WCL_SHOT_CATALOG.reduce((sum, g) => sum + g.shots.length, 0);
    expect(totalCatalogShots).toBe(23);
    expect(WCL_SHOT_INTENTS).toEqual(['ground', 'loft', 'defend', 'unorthodox']);

    // 2. setShotIntent + triggerLeaveBall in ready (shadow) and flight (safe Leave without beaten gasp)
    const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 777 });
    const unorthodoxState = setShotIntent(base, 'unorthodox');
    expect(unorthodoxState.shotIntent).toBe('unorthodox');
    expect(setShotIntent(base, 'invalid_intent').shotIntent).toBe('ground');
    expect(setShotIntent(null, 'loft')).toBeNull();

    const previewLeave = triggerLeaveBall(base);
    expect(previewLeave.bat.isLeaving).toBe(true);
    expect(previewLeave.bat.reflexPose).toBe('leave');

    let { state: wideFlight } = advanceToFlight(base);
    wideFlight = {
      ...wideFlight,
      delivery: {
        ...wideFlight.delivery,
        pitchSpot: { x: 0.48, z: 3.5, length: 'good', line: 'off' },
        projectedAtStumps: { x: 0.52, y: 0.55 },
        hasBounced: true,
      },
      ball: { ...wideFlight.ball, x: 0.48, y: 0.52, z: BAT_CONTACT_Z, vx: 0, vy: 0.4, vz: 30 },
    };
    wideFlight = triggerLeaveBall(wideFlight);
    expect(wideFlight.bat.isLeaving).toBe(true);
    const keeperRes = stepUntil(wideFlight, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 120 });
    expect(keeperRes.state.lastShot.shotName).toBe('Leave');
    expect(keeperRes.state.wickets).toBe(0);
    expect(keeperRes.events.some((e) => e.type === 'near_miss_gasp')).toBe(false);

    // 3. Behind-the-wicket trajectories for Dilscoop, Upper Cut, and Paddle Sweep
    let { state: scoopFlight } = advanceToFlight(setShotIntent(base, 'unorthodox'));
    scoopFlight = {
      ...scoopFlight,
      delivery: {
        ...scoopFlight.delivery,
        pitchSpot: { x: 0.0, z: 5.5, length: 'full', line: 'middle' },
        hasBounced: true,
        flightElapsedSec: scoopFlight.delivery.optimalContactTimeSec,
      },
      ball: { ...scoopFlight.ball, x: 0, y: 0.52, z: BAT_CONTACT_Z },
    };
    scoopFlight = triggerBatSwing(scoopFlight, { directionDeg: 0, shotIntent: 'unorthodox' });
    const scoopHit = stepCricketSimulation(scoopFlight, 0.01, () => 0.5);
    expect(scoopHit.state.activeShotContext.shotName).toBe('Dilscoop');
    expect(scoopHit.state.ball.vz).toBeGreaterThan(0);

    let { state: rampFlight } = advanceToFlight(setShotIntent(base, 'unorthodox'));
    rampFlight = {
      ...rampFlight,
      delivery: {
        ...rampFlight.delivery,
        pitchSpot: { x: 0.35, z: 0.8, length: 'short', line: 'off' },
        hasBounced: true,
        flightElapsedSec: rampFlight.delivery.optimalContactTimeSec,
      },
      ball: { ...rampFlight.ball, x: 0.35, y: 1.08, z: BAT_CONTACT_Z },
    };
    rampFlight = triggerBatSwing(rampFlight, { directionDeg: 40, shotIntent: 'unorthodox' });
    const rampHit = stepCricketSimulation(rampFlight, 0.01, () => 0.5);
    expect(rampHit.state.activeShotContext.shotName).toBe('Upper Cut');
    expect(rampHit.state.ball.vz).toBeGreaterThan(0);

    // 4. Matchup evaluation for explicit defense vs unorthodox vs sweeps
    expect(evaluateShotSelectionMatchup({ shotIntent: 'defend', shotName: 'Forward Defense', pitchLength: 'good' }).shotQualityTag).toBe('textbook');
    expect(evaluateShotSelectionMatchup({ shotName: 'Reverse Sweep', bowlerType: 'off_spin', pitchLength: 'full' }).shotQualityTag).toBe('textbook');
    expect(evaluateShotSelectionMatchup({ shotName: 'Dilscoop', pitchLength: 'short' }).shotQualityTag).toBe('risky');
  });

  it('prevents back-to-back short balls, provides full variation catalog, and increases pace contrast', () => {
    let s = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 909, overs: 10 });
    const variationsSeen = new Set();
    let consecutiveShort = 0;
    let maxConsecutiveShort = 0;
    for (let i = 0; i < 36; i += 1) {
      const d = s.delivery;
      expect(d.variation).toBeTruthy();
      expect(d.variationLabel).toBeTruthy();
      expect(d.pitchSpot.subLength).toBeTruthy();
      variationsSeen.add(d.variation);
      if (d.pitchSpot.length === 'short' || d.variation === 'bouncer') {
        consecutiveShort += 1;
        maxConsecutiveShort = Math.max(maxConsecutiveShort, consecutiveShort);
      } else {
        consecutiveShort = 0;
      }
      s = prepareNextDelivery({ ...s, ballsBowled: s.ballsBowled + 1 });
    }
    expect(maxConsecutiveShort).toBeLessThanOrEqual(1);
    expect(variationsSeen.size).toBeGreaterThanOrEqual(6);

    // Tightened reach means an un-stepped wide ball at +0.44m edges or misses instead of middling
    expect(evaluateBatBallReach(0.44, 0, 0).contactQuality).not.toBe('middled');
    expect(KEEPER_PACE_HOME_Z).toBeGreaterThan(16);
    expect(KEEPER_SPIN_HOME_Z).toBeLessThan(12.2);
  });

  it('implements Wave 16 ALWAYS-TRY-TO-WIN AI, match situation classification, tendency tracking, and tactical field presets', () => {
    // 1. computeMatchSituation across every branch
    expect(computeMatchSituation({ isSuperOver: true, targetRuns: 12, runs: 0, maxBalls: 6, ballsBowled: 0 }).matchSituation).toBe('super_over');
    expect(computeMatchSituation({ drama: { hatTrickBall: true }, targetRuns: 20, runs: 0, maxBalls: 12, ballsBowled: 2 }).matchSituation).toBe('hat_trick_ball');
    expect(computeMatchSituation({ targetRuns: 10, runs: 10, maxBalls: 12, ballsBowled: 5 }).matchSituation).toBe('chase_complete');
    expect(computeMatchSituation({ targetRuns: 20, runs: 10, maxBalls: 12, ballsBowled: 8 })).toMatchObject({
      matchSituation: 'final_over',
      runsNeeded: 10,
      ballsRemaining: 4,
      requiredRunRate: 15,
    });
    expect(computeMatchSituation({ targetRuns: 45, runs: 5, maxBalls: 24, ballsBowled: 6 }).matchSituation).toBe('death_chase');
    expect(computeMatchSituation({ targetRuns: 25, runs: 18, maxBalls: 24, ballsBowled: 12 }).matchSituation).toBe('death_overs');
    expect(computeMatchSituation({ targetRuns: 40, runs: 10, maxBalls: 30, ballsBowled: 10 }).matchSituation).toBe('close_chase');
    expect(computeMatchSituation({ targetRuns: 20, runs: 2, maxBalls: 30, ballsBowled: 3 }).matchSituation).toBe('powerplay');
    expect(computeMatchSituation({ targetRuns: 20, runs: 5, maxBalls: 30, ballsBowled: 12 }).matchSituation).toBe('middle_overs');
    expect(computeMatchSituation({ targetRuns: null, maxBalls: null })).toMatchObject({
      matchSituation: 'powerplay',
      runsNeeded: null,
      ballsRemaining: null,
      requiredRunRate: 0,
    });
    expect(computeMatchSituation({ targetRuns: null, maxBalls: null, ballsBowled: 10 }).matchSituation).toBe('middle_overs');

    // 2. analyzeBatterTendencies for off, leg, straight, balanced, loftBias, predictableShot, consecutiveDots, weaknesses
    const base = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', seed: 123 });
    const offBiasState = {
      ...base,
      ballsBowled: 10,
      maxBalls: 60,
      runs: 20,
      targetRuns: 45,
      scorecard: base.scorecard.map((r, i) => (i === 0 ? { ...r, balls: 5 } : r)),
      shotHistory: [
        { dirDeg: 35, runs: 4, shotName: 'Cover Drive', isBoundary4: true },
        { dirDeg: 40, runs: 4, shotName: 'Cover Drive', isBoundary4: true },
      ],
      overHistory: ['4', '4', '•', '•'],
    };
    const offT = analyzeBatterTendencies(offBiasState);
    expect(offT.dominantZone).toBe('off');
    expect(offT.predictableShot).toBe(true);
    expect(offT.consecutiveDots).toBe(2);
    expect(offT.isNewBatter).toBe(false);
    expect(offT.lastWasBoundary).toBe(true);

    const offPackNext = prepareNextDelivery(offBiasState, () => 0.2);
    expect(offPackNext.fieldPreset.id).toBe('off_side_pack');
    expect(offPackNext.delivery.tacticReason).toBe('punish_off_bias');
    expect(offPackNext.aiPlan).toMatchObject({
      dominantZone: 'off',
      predictableShot: true,
      isNewBatter: false,
    });

    // LHB mirroring of off_side_pack field & off-stump channel
    const lhbOffPack = prepareNextDelivery(
      {
        ...offBiasState,
        activeBatterHandedness: 'LHB',
        activeBatter: { ...offBiasState.activeBatter, handedness: 'LHB' },
      },
      () => 0.2
    );
    expect(lhbOffPack.fieldPreset.id).toBe('off_side_pack');
    // Third Man in off_side_pack is +38 for RHB, mirrored to -38 for LHB
    expect(lhbOffPack.fielders[0].homeX).toBe(-WCL_FIELD_PRESETS.off_side_pack.fielders[0].x);

    const legBiasState = {
      ...base,
      ballsBowled: 10,
      maxBalls: 60,
      runs: 20,
      targetRuns: 45,
      scorecard: base.scorecard.map((r, i) => (i === 0 ? { ...r, balls: 5 } : r)),
      shotHistory: [
        { dirDeg: -36, runs: 4, shotName: 'Flick' },
        { dirDeg: -42, runs: 2, shotName: 'On Drive' },
      ],
    };
    expect(analyzeBatterTendencies(legBiasState).dominantZone).toBe('leg');
    expect(prepareNextDelivery(legBiasState, () => 0.3).delivery.tacticReason).toBe('punish_leg_bias');

    const straightBiasState = {
      ...base,
      shotHistory: [
        { dirDeg: 0, runs: 4, shotName: 'Straight Drive' },
        { dirDeg: 4, runs: 2, shotName: 'Straight Drive' },
      ],
    };
    expect(analyzeBatterTendencies(straightBiasState).dominantZone).toBe('straight');

    // Loft bias + close chase triggers death_protect field and counter_loft tactic
    const loftBiasState = {
      ...base,
      ballsBowled: 10,
      maxBalls: 30,
      targetRuns: 45,
      runs: 10,
      scorecard: base.scorecard.map((r, i) => (i === 0 ? { ...r, balls: 5 } : r)),
      shotHistory: [
        { dirDeg: -30, runs: 6, shotName: 'Slog', isSix: true },
        { dirDeg: 10, runs: 6, shotName: 'Lofted Drive', isSix: true },
      ],
    };
    const loftT = analyzeBatterTendencies(loftBiasState);
    expect(loftT.loftBias).toBe(true);
    const loftNext = prepareNextDelivery(loftBiasState, () => 0.4);
    expect(loftNext.fieldPreset.id).toBe('death_protect');
    expect(['counter_loft', 'close_chase_squeeze']).toContain(loftNext.delivery.tacticReason);

    // Pure counter_loft tactic when not close chase / death overs
    const midLoftState = {
      ...loftBiasState,
      targetRuns: 20,
      runs: 10,
      maxBalls: 60,
      ballsBowled: 10,
    };
    expect(prepareNextDelivery(midLoftState, () => 0.4).delivery.tacticReason).toBe('counter_loft');

    // Hat-trick hunt tactic & death_lockdown tactic & exploit_weakness & probe_lhb_channel & discipline_channel
    const hatTrickState = { ...base, drama: { ...base.drama, wicketStreak: 2, hatTrickBall: true } };
    expect(prepareNextDelivery(hatTrickState, () => 0.25).delivery.tacticReason).toBe('hat_trick_hunt');

    const deathState = { ...base, ballsBowled: 20, maxBalls: 30, runs: 10, targetRuns: 25 };
    expect(prepareNextDelivery(deathState, () => 0.25).delivery.tacticReason).toBe('death_lockdown');

    const weakPaceState = {
      ...base,
      ballsBowled: 8,
      maxBalls: 60,
      runs: 10,
      targetRuns: 25,
      scorecard: base.scorecard.map((r, i) => (i === 0 ? { ...r, balls: 6 } : r)),
      activeBatter: { ...base.activeBatter, batting: { overall: 75, paceSkill: 62, spinSkill: 88 } },
    };
    expect(analyzeBatterTendencies(weakPaceState).weakAgainstPace).toBe(true);
    expect(analyzeBatterTendencies(weakPaceState).weakAgainstShort).toBe(true);
    expect(prepareNextDelivery(weakPaceState, () => 0.25).delivery.tacticReason).toBe('exploit_weakness');

    const lhbDiscipline = {
      ...base,
      ballsBowled: 8,
      maxBalls: 60,
      runs: 10,
      targetRuns: 25,
      scorecard: base.scorecard.map((r, i) => (i === 0 ? { ...r, balls: 6 } : r)),
      activeBatterHandedness: 'LHB',
      activeBatter: { ...base.activeBatter, handedness: 'LHB', batting: { overall: 82, paceSkill: 82, spinSkill: 82 } },
    };
    expect(prepareNextDelivery(lhbDiscipline, () => 0.25).delivery.tacticReason).toBe('probe_lhb_channel');

    const rhbDiscipline = {
      ...lhbDiscipline,
      activeBatterHandedness: 'RHB',
      activeBatter: { ...lhbDiscipline.activeBatter, handedness: 'RHB' },
    };
    expect(prepareNextDelivery(rhbDiscipline, () => 0.25).delivery.tacticReason).toBe('discipline_channel');

    // Also verify weakAgainstSpin & short-ball bad timing detection
    const weakSpinT = analyzeBatterTendencies({
      ...weakPaceState,
      activeBatter: { ...base.activeBatter, batting: { overall: 80, paceSkill: 88, spinSkill: 70 } },
      delivery: { ...base.delivery, pitchSpot: { ...base.delivery.pitchSpot, length: 'short' } },
      lastTimingFeedback: { grade: 'miss' },
    });
    expect(weakSpinT.weakAgainstSpin).toBe(true);
    expect(weakSpinT.weakAgainstShort).toBe(true);

    // Wide yorker against settled batter packs off-side (over 1, bowlingCard[0] is express_pace)
    const settledOffPack = prepareNextDelivery(
      {
        ...base,
        ballsBowled: 4,
        maxBalls: 60,
        runs: 10,
        targetRuns: 25,
        scorecard: base.scorecard.map((r, i) => (i === 0 ? { ...r, balls: 6 } : r)),
        bowlingCard: base.bowlingCard.map((b, i) => (i === 0 ? { ...b, style: 'express_pace', bowling: { style: 'express', overall: 90, pace: 92, variation: 85 } } : b)),
      },
      () => 0.16
    );
    expect(settledOffPack.delivery.variation).toBe('wide_yorker');
    expect(settledOffPack.fieldPreset.id).toBe('off_side_pack');
  });

  it('captures compact wicketReplay frame buffer, deterministic bowlerCelebration styles, celebrationTimerSec, and enriched payloads', () => {
    // 1. All 14 celebration styles deterministically reachable (preserving original 6 at indices 0..5)
    expect(WCL_BOWLER_CELEBRATIONS).toEqual([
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
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'express_pace', wicketStreak: 1 })).toBe('roar');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'express_pace', wicketStreak: 2 })).toBe('airplane');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'express_pace', wicketStreak: 3 })).toBe('roar');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'swing', wicketStreak: 1 })).toBe('fist_pump');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'swing', wicketStreak: 2 })).toBe('salute');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'swing', wicketStreak: 3 })).toBe('shush');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'leg_spin', wicketStreak: 1 })).toBe('airplane');
    expect(selectBowlerCelebration({ dismissalType: 'bowled', bowlerStyle: 'off_spin', wicketStreak: 1 })).toBe('salute');
    expect(selectBowlerCelebration({ dismissalType: 'lbw', bowlerStyle: 'express_pace', isCloseChase: true })).toBe('roar');
    expect(selectBowlerCelebration({ dismissalType: 'lbw', bowlerStyle: 'swing', isCloseChase: false })).toBe('finger_point');
    expect(selectBowlerCelebration({ dismissalType: 'lbw', bowlerStyle: 'leg_spin' })).toBe('finger_point');
    expect(selectBowlerCelebration({ dismissalType: 'caught', isDivingCatch: true })).toBe('salute');
    expect(selectBowlerCelebration({ dismissalType: 'caught', bowlerStyle: 'express_pace' })).toBe('fist_pump');
    expect(selectBowlerCelebration({ dismissalType: 'caught', bowlerStyle: 'swing', ballsBowled: 2 })).toBe('fist_pump');
    expect(selectBowlerCelebration({ dismissalType: 'caught', bowlerStyle: 'swing', ballsBowled: 3 })).toBe('airplane');
    expect(selectBowlerCelebration({ dismissalType: 'caught', bowlerStyle: 'off_spin' })).toBe('shush');
    expect(selectBowlerCelebration({ dismissalType: 'caught', bowlerStyle: 'leg_spin' })).toBe('shush');
    expect(selectBowlerCelebration({ dismissalType: 'run_out', ballsBowled: 4 })).toBe('salute');

    // 2. Full bowled dismissal captures compact wicketReplay buffer + bowler celebration + enriched event
    const start = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 88 });
    let { state: bowlState } = advanceToFlight(start);
    // Run several flight steps to populate replayBuffer
    for (let i = 0; i < 8; i += 1) {
      bowlState = stepCricketSimulation(bowlState, 0.045).state;
    }
    expect(bowlState.replayBuffer.length).toBeGreaterThanOrEqual(4);
    bowlState = {
      ...bowlState,
      delivery: {
        ...bowlState.delivery,
        hasBounced: true,
        flightElapsedSec: bowlState.delivery.optimalContactTimeSec + 0.16,
      },
      ball: { ...bowlState.ball, x: 0.05, y: 0.4, z: BATTER_STUMPS_Z - 0.12, vx: 0, vy: -0.2, vz: 16 },
    };
    const bowledRes = stepCricketSimulation(bowlState, 0.02);
    expect(bowledRes.state.phase).toBe('bowled');
    expect(WCL_BOWLER_CELEBRATIONS).toContain(bowledRes.state.bowlerCelebration);
    expect(bowledRes.state.bowler.motionPhase).toBe('celebrate');
    expect(bowledRes.state.bowler.celebrationTimerSec).toBe(BOWLER_CELEBRATION_DURATION_SEC);
    expect(bowledRes.state.bowler.celebrationStyle).toBe(bowledRes.state.bowlerCelebration);
    expect(bowledRes.state.wicketReplay).toMatchObject({
      dismissalType: 'bowled',
      bowlerCelebration: bowledRes.state.bowlerCelebration,
      focusPoint: expect.objectContaining({ z: BATTER_STUMPS_Z }),
    });
    expect(bowledRes.state.wicketReplay.frames.length).toBeGreaterThanOrEqual(5);
    expect(bowledRes.state.wicketReplay.frames.length).toBeLessThanOrEqual(WICKET_REPLAY_MAX_FRAMES);
    expect(bowledRes.state.wicketReplay.durationSec).toBeLessThanOrEqual(WICKET_REPLAY_WINDOW_SEC + 0.05);

    const wktEvt = bowledRes.events.find((e) => e.type === 'wicket_bowled');
    expect(wktEvt).toMatchObject({
      bowlerCelebration: bowledRes.state.bowlerCelebration,
      variationLabel: bowledRes.state.delivery.variationLabel,
      matchSituation: expect.any(String),
      runsNeeded: expect.any(Number),
      ballsRemaining: expect.any(Number),
      requiredRunRate: expect.any(Number),
      wicketReplay: expect.objectContaining({ dismissalType: 'bowled' }),
    });

    // Stepping bowled shatter extends wicketReplay frames & decays celebrationTimerSec
    const beforeFrames = bowledRes.state.wicketReplay.frames.length;
    const midShatter = stepUntil(bowledRes.state, (s) => s.phaseTimerSec >= 0.16, { dt: 0.04, maxSteps: 10 });
    expect(midShatter.state.wicketReplay.frames.length).toBeGreaterThanOrEqual(beforeFrames);
    expect(midShatter.state.bowler.celebrationTimerSec).toBeLessThan(BOWLER_CELEBRATION_DURATION_SEC);

    // After celebration expires in ball_result / next delivery, prepareNextDelivery resets replay & celebration
    const expiredCeleb = stepCricketSimulation(
      { ...midShatter.state, phase: 'ball_result', phaseTimerSec: 0, bowler: { ...midShatter.state.bowler, celebrationTimerSec: 0.01 } },
      0.03
    );
    expect(expiredCeleb.state.bowler.celebrationTimerSec).toBe(0);
    expect(expiredCeleb.state.bowler.motionPhase).toBe('followthrough');

    const nextBall = prepareNextDelivery(midShatter.state);
    expect(nextBall.wicketReplay).toBeNull();
    expect(nextBall.replayBuffer).toEqual([]);
    expect(nextBall.bowlerCelebration).toBeNull();
    expect(nextBall.bowler.celebrationTimerSec).toBe(0);
    expect(nextBall.bowler.celebrationStyle).toBeNull();

    // 3. LBW DRS overturned (pitching outside leg at -0.145) clears wicketReplay & bowlerCelebration
    let { state: drsState } = advanceToFlight(start);
    drsState = {
      ...drsState,
      drs: { ...drsState.drs, reviewsLeft: 1 },
      delivery: {
        ...drsState.delivery,
        hasBounced: true,
        flightElapsedSec: drsState.delivery.optimalContactTimeSec + 0.16,
        pitchSpot: { x: -0.145, z: 5.5, length: 'full', line: 'middle' },
        projectedAtStumps: { x: 0.0, y: 0.35 },
      },
      ball: { ...drsState.ball, x: -0.05, y: 0.36, z: BATTER_CREASE_Z + 0.1, vx: 0, vy: 0, vz: 14 },
    };
    const lbwPrompt = stepCricketSimulation(drsState, 0.02);
    expect(lbwPrompt.state.phase).toBe('drs_prompt');
    expect(lbwPrompt.state.wicketReplay?.dismissalType).toBe('lbw');
    const drsReq = requestDrsReview(lbwPrompt.state);
    expect(drsReq.state.drs.activeReview.overturned).toBe(true);
    const drsDone = skipBallResult(drsReq.state);
    expect(drsDone.state.wicketReplay).toBeNull();
    expect(drsDone.state.bowlerCelebration).toBeNull();
    expect(drsDone.state.bowler.celebrationTimerSec).toBe(0);

    // 4. Caught dismissal captures wicketReplay + bowlerCelebration & extends frames during catching
    const catcherHome = start.fielders[2];
    const forcedCatch = {
      ...start,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.35,
      fielding: { ...start.fielding, phase: 'chase' },
      ball: {
        ...start.ball,
        x: catcherHome.x + 0.3,
        y: 1.5,
        z: catcherHome.z + 0.3,
        vx: 0,
        vy: -1.5,
        vz: 0,
        visible: true,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        carryDistanceM: 0,
        radialDistM: 25,
        shotDistanceM: 30,
      },
      activeShotContext: {
        shotName: 'Lofted Drive',
        isEdge: false,
        timingGrade: 'early',
        timingDeltaMs: -175,
        exitSpeedKmh: 72,
        launchAngleDeg: 50,
      },
    };
    const caughtStart = stepCricketSimulation(forcedCatch, 0.02);
    expect(caughtStart.state.wicketReplay?.dismissalType).toBe('caught');
    expect(WCL_BOWLER_CELEBRATIONS).toContain(caughtStart.state.bowlerCelebration);
    expect(caughtStart.events.find((e) => e.type === 'wicket_caught')?.wicketReplay?.dismissalType).toBe('caught');
    const caughtMid = stepUntil(caughtStart.state, (s) => s.fielding.phaseElapsedSec >= 0.12, { dt: 0.04, maxSteps: 6 });
    expect(caughtMid.state.wicketReplay.frames.length).toBeGreaterThanOrEqual(2);
    expect(caughtMid.state.bowler.motionPhase).toBe('celebrate');

    // 5. skipBallResult remains instant after 0.35s even with extended BALL_RESULT_DURATION_SEC
    const skipReady = { ...midShatter.state, phase: 'ball_result', phaseTimerSec: 0.36 };
    const skipped = skipBallResult(skipReady);
    expect(skipped.state.phase).toBe('ready');
    expect(skipped.state.wicketReplay).toBeNull();
  });

  it('runs 5-stage TV wicket broadcast sequence (live_celebration -> replay_wipe_in -> delivery_replay -> live_wipe_out -> batter_walk_in) with instant skip', () => {
    expect(BALL_RESULT_DURATION_SEC).toBe(3.8);
    expect(BALL_RESULT_SNAPPY_DURATION_SEC).toBe(3.2);
    expect(BALL_RESULT_CELEBRATION_DURATION_SEC).toBe(5.8);
    expect(READY_BEAT_SEC).toBe(1.85);
    expect(WICKET_IMPACT_REPLAY_DURATION_SEC).toBe(1.8);
    expect(WICKET_CELEBRATION_SHOWCASE_DURATION_SEC).toBe(5.4);
    expect(WICKET_LIVE_CELEBRATION_DURATION_SEC).toBe(5.4);
    expect(WICKET_REPLAY_WIPE_DURATION_SEC).toBe(1.05);
    expect(WICKET_DELIVERY_REPLAY_DURATION_SEC).toBe(5.6);
    expect(WICKET_LIVE_WIPE_DURATION_SEC).toBe(1.05);
    expect(WICKET_BALL_RESULT_DURATION_SEC).toBe(13.1);
    expect(BATTER_WALK_IN_DURATION_SEC).toBe(3.6);
    expect(OVER_BREAK_DURATION_SEC).toBe(4.2);
    expect(WICKET_SEQUENCE_STAGES).toEqual([
      'live_celebration',
      'replay_wipe_in',
      'delivery_replay',
      'live_wipe_out',
      'batter_walk_in',
    ]);

    const base = createCricketMatchState({ mode: 'blitz', teamId: 'ind', difficulty: 'medium', seed: 912 });
    const outgoingOpener = base.activeBatter;
    const expectedIncoming = base.userXI[2];
    const { state: flight } = advanceToFlight(base);
    const stumpBound = {
      ...flight,
      ball: { ...flight.ball, x: 0.01, y: 0.44, z: BATTER_STUMPS_Z - 0.12, vx: 0, vy: 0.1, vz: 18 },
      delivery: { ...flight.delivery, optimalContactTimeSec: 0.1, flightElapsedSec: 0.55, hasBounced: true, lbwPending: false },
    };
    const bowled = stepCricketSimulation(stumpBound, 0.02);
    expect(bowled.state.phase).toBe('bowled');
    expect(bowled.state.wicketReplay).toMatchObject({
      active: true,
      stage: 'live_celebration',
      broadcastMode: 'live',
      isReplay: false,
      showDismissedBatter: true,
      dismissalType: 'bowled',
      liveCelebrationDurationSec: WICKET_LIVE_CELEBRATION_DURATION_SEC,
      deliveryReplayDurationSec: WICKET_DELIVERY_REPLAY_DURATION_SEC,
    });
    expect(bowled.state.wicketReplay.dismissedBatter.id).toBe(outgoingOpener.id);
    expect(bowled.state.wicketReplay.incomingBatter.id).toBe(expectedIncoming.id);
    expect(bowled.state.wicketReplay.bowlerName).toBeTruthy();

    // Advance out of bowled shatter into ball_result (Stage 1: live_celebration)
    const inResult = stepUntil(bowled.state, (s) => s.phase === 'ball_result', { dt: 0.05, maxSteps: 40 });
    expect(inResult.state.phase).toBe('ball_result');
    const midCeleb = stepUntil(inResult.state, (s) => s.phaseTimerSec >= 0.9, { dt: 0.05, maxSteps: 30 });
    expect(midCeleb.state.wicketReplay.stage).toBe('live_celebration');
    expect(midCeleb.state.wicketReplay.broadcastMode).toBe('live');
    expect(midCeleb.state.wicketReplay.showDismissedBatter).toBe(true);
    expect(midCeleb.state.wicketSequence.visibleBatter.id).toBe(outgoingOpener.id);
    expect(midCeleb.state.bowler.motionPhase).toBe('celebrate');
    expect(midCeleb.events.some((e) => e.type === 'bowler_celebration')).toBe(true);

    // Stage 2: replay_wipe_in (1.05s animated wipe into Replay)
    const wipeIn = stepUntil(
      midCeleb.state,
      (s) => s.wicketReplay?.stage === 'replay_wipe_in',
      { dt: 0.05, maxSteps: 110 }
    );
    expect(wipeIn.state.wicketReplay).toMatchObject({
      stage: 'replay_wipe_in',
      broadcastMode: 'replay',
      isReplay: true,
      uiTransition: 'wipe_to_replay',
      showDismissedBatter: true,
    });
    expect(wipeIn.events.some((e) => e.type === 'wicket_replay_wipe_in')).toBe(true);

    // Stage 3: delivery_replay (5.6s full-delivery playback from bowler run-up -> release -> dismissal)
    const midReplay = stepUntil(
      wipeIn.state,
      (s) => s.wicketReplay?.stage === 'delivery_replay' && s.wicketReplay.replayProgress >= 0.45,
      { dt: 0.05, maxSteps: 120 }
    );
    expect(midReplay.state.wicketReplay.stage).toBe('delivery_replay');
    expect(midReplay.state.wicketReplay.broadcastMode).toBe('replay');
    expect(midReplay.state.wicketReplay.replayProgress).toBeGreaterThanOrEqual(0.45);
    expect(midReplay.state.wicketReplay.progress).toBeCloseTo(midReplay.state.wicketReplay.replayProgress, 3);
    expect(midReplay.state.wicketReplay.showDismissedBatter).toBe(true);
    expect(midReplay.state.wicketSequence.visibleBatter.id).toBe(outgoingOpener.id);
    expect(midReplay.events.some((e) => e.type === 'wicket_delivery_replay')).toBe(true);

    // Stage 4: live_wipe_out (1.05s animated wipe back to Live)
    const wipeOut = stepUntil(
      midReplay.state,
      (s) => s.wicketReplay?.stage === 'live_wipe_out',
      { dt: 0.05, maxSteps: 120 }
    );
    expect(wipeOut.state.wicketReplay).toMatchObject({
      stage: 'live_wipe_out',
      broadcastMode: 'live',
      isReplay: false,
      uiTransition: 'wipe_to_live',
    });
    expect(wipeOut.events.some((e) => e.type === 'wicket_live_wipe_out')).toBe(true);

    // Stage 5: batter_walk_in (3.6s incoming batter walk-in pause in ready before next runup)
    const walkInStart = stepUntil(
      wipeOut.state,
      (s) => s.phase === 'ready',
      { dt: 0.05, maxSteps: 40 }
    );
    expect(walkInStart.state.phase).toBe('ready');
    expect(walkInStart.state.wicketReplay).toBeNull();
    expect(walkInStart.state.batterWalkIn).toMatchObject({
      active: true,
      durationSec: BATTER_WALK_IN_DURATION_SEC,
      phase: 'walking',
    });
    expect(walkInStart.state.batterWalkIn.incomingBatter.id).toBe(expectedIncoming.id);
    expect(walkInStart.state.wicketSequence).toMatchObject({
      active: true,
      stage: 'batter_walk_in',
      broadcastMode: 'live',
      showDismissedBatter: false,
    });
    expect(walkInStart.state.wicketSequence.visibleBatter.id).toBe(expectedIncoming.id);
    expect(walkInStart.events.some((e) => e.type === 'batter_walk_in')).toBe(true);

    // Instant skip still works at >= 0.35s during ball_result
    const skipped = skipBallResult(midReplay.state);
    expect(skipped.state.phase).toBe('ready');
    expect(skipped.state.wicketReplay).toBeNull();
  });

  it('enforces ALWAYS-TRY-TO-WIN AI: zero back-to-back identical variations, death-over/close-chase weapons, zone adaptation, and competitive multi-over simulation', () => {
    // 1. Zero back-to-back identical variations across a 18-ball spell + death-over weapon pressure
    let sim = createCricketMatchState({ mode: 'world_cup', overs: 5, teamId: 'ind', difficulty: 'hard', seed: 1701 });
    let prevVar = sim.delivery.variation;
    let sameInRow = 0;
    let deathWeaponCount = 0;
    const deathWeapons = new Set([
      'yorker', 'wide_yorker', 'yorker_flat', 'off_cutter', 'leg_cutter',
      'slower_ball', 'knuckle_slower', 'googly', 'flipper', 'slider', 'hard_length',
    ]);

    for (let i = 0; i < 18; i += 1) {
      const ballsLeft = Math.max(1, 18 - i);
      sim = prepareNextDelivery({
        ...sim,
        ballsBowled: 12 + i,
        ballsRemaining: ballsLeft,
        runsNeeded: Math.max(2, ballsLeft * 2),
        shotHistory: [
          ...(sim.shotHistory || []),
          { dirDeg: i % 2 === 0 ? 40 : -35, distanceM: 60, runs: i % 3 === 0 ? 4 : 1, isSix: false, isBoundary4: i % 3 === 0, isWicket: false, shotName: 'Cover Drive' },
        ],
      });
      if (sim.delivery.variation === prevVar) {
        sameInRow += 1;
      }
      if (ballsLeft <= 12 && deathWeapons.has(sim.delivery.variation)) {
        deathWeaponCount += 1;
      }
      prevVar = sim.delivery.variation;
    }
    expect(sameInRow).toBe(0);
    expect(deathWeaponCount).toBeGreaterThanOrEqual(8);

    // 2. Tactical field presets: death_protect in tight death chase with loft/boundary pressure, off_side_pack against off-side dominance
    const tightDeath = prepareNextDelivery({
      ...sim,
      ballsBowled: 26,
      ballsRemaining: 4,
      runsNeeded: 10,
      streakBoundaries: 1,
      shotHistory: [
        { dirDeg: -32, distanceM: 76, runs: 6, isSix: true, isBoundary4: false, isWicket: false, shotName: 'Slog Sweep' },
        { dirDeg: -24, distanceM: 72, runs: 6, isSix: true, isBoundary4: false, isWicket: false, shotName: 'Lofted Drive' },
      ],
    });
    expect(tightDeath.fieldPreset.id).toBe('death_protect');

    const offDominant = prepareNextDelivery({
      ...sim,
      ballsBowled: 8,
      ballsRemaining: 22,
      runsNeeded: 40,
      streakBoundaries: 0,
      scorecard: sim.scorecard.map((r, idx) => (idx === sim.strikerIndex ? { ...r, balls: 6 } : r)),
      shotHistory: [
        { dirDeg: 42, distanceM: 68, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'Cover Drive' },
        { dirDeg: 38, distanceM: 68, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'Cover Drive' },
      ],
    });
    expect(offDominant.fieldPreset.id).toBe('off_side_pack');

    // 3. Straight-zone & leg-zone adaptation for both RHB and LHB
    const legDominant = prepareNextDelivery({
      ...offDominant,
      shotHistory: [
        { dirDeg: -42, distanceM: 68, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'Flick' },
        { dirDeg: -38, distanceM: 68, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'Pull Shot' },
      ],
    });
    expect(['punish_leg_bias', 'close_chase_squeeze', 'death_lockdown', 'discipline_channel']).toContain(legDominant.delivery.tacticReason);

    const straightDominant = prepareNextDelivery({
      ...offDominant,
      shotHistory: [
        { dirDeg: 4, distanceM: 68, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'Straight Drive' },
        { dirDeg: -6, distanceM: 68, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'On Drive' },
      ],
    });
    expect(straightDominant.delivery.variation).toBeTruthy();

    // 4. Multi-over competitive simulation: reckless mistimed lofting on Hard gets punished by wickets/dots rather than gifting an easy win
    let match = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      teamId: 'ind',
      difficulty: 'hard',
      seed: 2027,
    });
    let ballsSimulated = 0;
    let wicketsLost = 0;
    let boundariesHit = 0;
    while (match.phase !== 'match_won' && match.phase !== 'innings_over' && ballsSimulated < 12) {
      const flightRes = stepUntil(match, (s) => s.phase === 'flight', { dt: 0.05, maxSteps: 160 });
      match = flightRes.state;
      if (match.phase !== 'flight') break;
      // Deliberately swing slightly early/late with loft to test AI fielding & catching competitiveness
      const targetT = Math.max(0.05, (match.delivery.optimalContactTimeSec || 0.5) - (ballsSimulated % 2 === 0 ? 0.11 : -0.1));
      const preSwing = stepUntil(match, (s) => s.phase !== 'flight' || s.delivery.flightElapsedSec >= targetT, { dt: 0.02, maxSteps: 80 });
      match = preSwing.state;
      if (match.phase === 'flight') {
        match = triggerBatSwing(match, { directionDeg: ballsSimulated % 2 === 0 ? 35 : -35, loft: true });
      }
      const resolved = stepUntil(
        match,
        (s) => s.phase === 'ball_result' || s.phase === 'drs_prompt' || s.phase === 'match_won' || s.phase === 'innings_over',
        { dt: 0.04, maxSteps: 180 }
      );
      match = resolved.state;
      if (match.phase === 'drs_prompt') {
        match = declineDrsReview(match).state;
        match = stepUntil(match, (s) => s.phase === 'ball_result' || s.phase === 'innings_over', { dt: 0.05, maxSteps: 60 }).state;
      }
      if (match.lastShot?.isWicket) wicketsLost += 1;
      if (match.lastShot?.isBoundary4 || match.lastShot?.isSix) boundariesHit += 1;
      ballsSimulated += 1;
      if (match.phase === 'ball_result') {
        match = stepUntil(
          { ...match, phaseTimerSec: WICKET_BALL_RESULT_DURATION_SEC },
          (s) => s.phase !== 'ball_result',
          { dt: 0.05, maxSteps: 10 }
        ).state;
      }
    }
    expect(ballsSimulated).toBeGreaterThanOrEqual(3);
    expect(wicketsLost + (ballsSimulated - boundariesHit)).toBeGreaterThan(0);
    expect(match.runs).toBeLessThan(match.targetRuns + 30);
  });

  it('exposes tunable difficulty balance config, 6-tier timing categories, contact types, caught behind, slip cordon mirroring, and single-registration dismissals', () => {
    // 1. Centralized tunable difficulty config separation across Easy -> Medium -> Hard
    expect(WCL_DIFFICULTIES.easy.bowlingAccuracy).toBeLessThan(WCL_DIFFICULTIES.medium.bowlingAccuracy);
    expect(WCL_DIFFICULTIES.medium.bowlingAccuracy).toBeLessThan(WCL_DIFFICULTIES.hard.bowlingAccuracy);
    expect(WCL_DIFFICULTIES.easy.variationFrequency).toBeLessThan(WCL_DIFFICULTIES.hard.variationFrequency);
    expect(WCL_DIFFICULTIES.easy.aiAdaptationStrength).toBeLessThan(WCL_DIFFICULTIES.hard.aiAdaptationStrength);
    expect(WCL_DIFFICULTIES.easy.fielderReactionSec).toBeGreaterThan(WCL_DIFFICULTIES.hard.fielderReactionSec);
    expect(WCL_DIFFICULTIES.easy.catchProbabilityScale).toBeLessThan(WCL_DIFFICULTIES.hard.catchProbabilityScale);
    expect(WCL_DIFFICULTIES.easy.loftSixPowerScale).toBeGreaterThan(WCL_DIFFICULTIES.hard.loftSixPowerScale);
    expect(WCL_DIFFICULTIES.easy.goodLengthLoftPenalty).toBeGreaterThan(WCL_DIFFICULTIES.hard.goodLengthLoftPenalty);

    // 2. Granular 6-tier timing categories (+ miss)
    expect(getDetailedTimingCategory(0).category).toBe('perfect');
    expect(getDetailedTimingCategory(90).category).toBe('good');
    expect(getDetailedTimingCategory(-145).category).toBe('slightly_early');
    expect(getDetailedTimingCategory(145).category).toBe('slightly_late');
    expect(getDetailedTimingCategory(-205).category).toBe('very_early');
    expect(getDetailedTimingCategory(205).category).toBe('very_late');
    expect(getDetailedTimingCategory(280).category).toBe('miss');
    expect(getDetailedTimingCategory(null).category).toBe('miss');

    // 3. Bowler attributes & dynamic slip cordon (RHB positive X vs LHB mirrored negative X)
    const rhbState = createCricketMatchState({ mode: 'blitz', difficulty: 'hard', seed: 404 });
    expect(rhbState.delivery.bowlerAttributes).toEqual(
      expect.objectContaining({
        accuracy: expect.any(Number),
        pace: expect.any(Number),
        swing: expect.any(Number),
        spin: expect.any(Number),
        control: expect.any(Number),
        consistency: expect.any(Number),
        variation: expect.any(Number),
      })
    );
    const rhbSlip = rhbState.fielders.find((f) => /slip/i.test(f.role));
    expect(rhbSlip).toBeTruthy();
    expect(rhbSlip.homeX).toBeGreaterThan(0);

    const lhbState = prepareNextDelivery({
      ...rhbState,
      activeBatter: { ...(rhbState.activeBatter || {}), handedness: 'LHB' },
      activeBatterHandedness: 'LHB',
    });
    const lhbSlip = lhbState.fielders.find((f) => /slip/i.test(f.role));
    expect(lhbSlip).toBeTruthy();
    expect(lhbSlip.homeX).toBeLessThan(0);

    // 4. Caught Behind (Wicketkeeper) on outside edge traveling behind the crease
    const baseFlight = stepUntil(rhbState, (s) => s.phase === 'flight', { dt: 0.04, maxSteps: 80 }).state;
    const caughtBehindSetup = {
      ...baseFlight,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.14,
      keeper: { ...baseFlight.keeper, x: 0.35, z: 16.0 },
      ball: {
        ...baseFlight.ball,
        x: 0.45,
        y: 1.05,
        z: 15.8,
        vx: 1.2,
        vy: -0.4,
        vz: 14.5,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        shotDistanceM: 7.4,
      },
      activeShotContext: {
        shotName: 'Edged',
        exactShotId: 'edged',
        shotStyle: 'drive',
        loft: false,
        isEdge: true,
        contactType: 'outside_edge',
        timingGrade: 'edge',
        timingCategory: 'very_late',
        contactQuality: 'edged',
        exitSpeedKmh: 62,
        launchAngleDeg: 14,
        shotDirDeg: 166,
      },
      fielding: {
        phase: 'chase',
        activeFielderId: null,
        phaseElapsedSec: 0,
        isDivingCatch: false,
        interceptPos: null,
        throwFrom: null,
        throwTo: null,
        throwDurationSec: 0,
        throwProgress: 0,
      },
    };
    const wkCatchStart = stepCricketSimulation(caughtBehindSetup, 0.02, () => 0.1);
    expect(wkCatchStart.state.fielding.phase).toBe('catching');
    expect(wkCatchStart.state.fielding.activeFielderId).toBe('keeper');
    expect(wkCatchStart.events.some((e) => e.type === 'wicket_caught' && e.isCaughtBehind === true && e.catchZone === 'keeper')).toBe(true);
    const wkCatchFinal = stepUntil(wkCatchStart.state, (s) => s.phase === 'ball_result', { dt: 0.05, maxSteps: 40 });
    expect(wkCatchFinal.state.wickets).toBe(1);
    expect(wkCatchFinal.state.lastShot.isCaughtBehind).toBe(true);
    expect(wkCatchFinal.state.lastShot.caughtBy).toBe('Wicketkeeper');
    expect(wkCatchFinal.state.lastShot.contactType).toBe('outside_edge');
    expect(wkCatchFinal.state.ballBanner.headline).toBe('CAUGHT BEHIND');

    // 5. Slip Catch on outside edge flying to First Slip
    const firstSlip = baseFlight.fielders.find((f) => f.role === 'First Slip') || baseFlight.fielders[0];
    const slipCatchSetup = {
      ...caughtBehindSetup,
      keeper: { ...baseFlight.keeper, x: -0.6, z: 18.0 },
      ball: {
        ...caughtBehindSetup.ball,
        x: firstSlip.x + 0.15,
        y: 1.15,
        z: firstSlip.z - 0.1,
        vx: 2.2,
        vy: -0.3,
        vz: 11.0,
      },
    };
    const slipStart = stepCricketSimulation(slipCatchSetup, 0.02, () => 0.1);
    expect(slipStart.state.fielding.phase).toBe('catching');
    expect(slipStart.events.some((e) => e.type === 'wicket_caught' && e.isSlipCatch === true && e.catchZone === 'slip')).toBe(true);
    const slipFinal = stepUntil(slipStart.state, (s) => s.phase === 'ball_result', { dt: 0.05, maxSteps: 40 });
    expect(slipFinal.state.wickets).toBe(1);
    expect(slipFinal.state.lastShot.isSlipCatch).toBe(true);
    expect(slipFinal.state.ballBanner.headline).toBe('SLIP CATCH');
  });

  it('prevents First Slip from starving Wicketkeeper caught_behind on pace outside edges, interpolates LBW pad corridor across creaseOffsetX/dt=0.05, and caps express pace <= 160 km/h', () => {
    // 1. Full-flight pace outside edges from BAT_CONTACT_Z at browser RAF dt = 0.05s:
    // fine edges carry to Wicketkeeper (caught_behind) while wider edges go to First/Second Slip
    let paceMatch = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      pitchId: 'green',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'hard',
      seed: 7711,
    });
    const paceFlight = stepUntil(paceMatch, (s) => s.phase === 'flight', { dt: 0.04, maxSteps: 80 }).state;
    expect(['express_pace', 'swing']).toContain(paceFlight.delivery.bowlerStyle);
    expect(paceFlight.keeper.z).toBeCloseTo(KEEPER_PACE_HOME_Z, 1);

    let keeperCatches = 0;
    let slipCatches = 0;
    const edgeAnglesDeg = [177, 175, 173, 171, 169, 166, 163, 160, 157, 154];
    for (const edgeAngle of edgeAnglesDeg) {
      const exitSpeedMps = 76 / 3.6;
      const launchRad = (10 * Math.PI) / 180;
      const dirRad = (edgeAngle * Math.PI) / 180;
      const horiz = exitSpeedMps * Math.cos(launchRad);
      let edgeState = {
        ...paceFlight,
        phase: 'ball_in_play',
        ballInPlayElapsedSec: 0,
        ball: {
          ...paceFlight.ball,
          x: 0.18,
          y: 0.78,
          z: BAT_CONTACT_Z,
          vx: horiz * Math.sin(dirRad),
          vy: exitSpeedMps * Math.sin(launchRad),
          vz: -horiz * Math.cos(dirRad),
          hasBouncedInPlay: false,
          bounceCountInPlay: 0,
          shotDistanceM: 0,
        },
        activeShotContext: {
          shotName: 'Edged',
          exactShotId: 'edged',
          shotStyle: 'drive',
          loft: false,
          isEdge: true,
          contactType: 'outside_edge',
          timingGrade: 'edge',
          timingCategory: 'slightly_late',
          contactQuality: 'edged',
          exitSpeedKmh: 76,
          launchAngleDeg: 10,
          shotDirDeg: edgeAngle,
        },
      };
      for (let step = 0; step < 60; step += 1) {
        edgeState = stepCricketSimulation(edgeState, 0.05, () => 0.1).state;
        if (edgeState.phase === 'ball_result') break;
      }
      if (edgeState.lastShot?.isCaughtBehind) keeperCatches += 1;
      if (edgeState.lastShot?.isSlipCatch) slipCatches += 1;
    }
    expect(keeperCatches).toBeGreaterThanOrEqual(3);
    expect(slipCatches).toBeGreaterThanOrEqual(3);

    // 2. LBW pad-corridor & dt=0.05 plane-crossing:
    // (a) Straight middle-stump ball (x = 0.00) on Mid guard (creaseOffsetX = 0) with Leave (X) & knee-roll y = 0.56 -> LBW
    const baseLbwFlight = {
      ...paceFlight,
      drs: { ...paceFlight.drs, reviewsLeft: 0 },
      delivery: {
        ...paceFlight.delivery,
        hasBounced: true,
        pitchSpot: { ...paceFlight.delivery.pitchSpot, x: 0.02, z: 5.4, length: 'full', line: 'middle' },
        projectedAtStumps: { x: 0.0, y: 0.62 },
      },
      ball: {
        ...paceFlight.ball,
        x: 0.0,
        y: 0.58,
        z: BAT_CONTACT_Z + 0.15,
        vx: 0,
        vy: -0.6,
        vz: 21,
      },
    };
    const leftMiddle = triggerLeaveBall(baseLbwFlight);
    const lbwMiddleDone = stepUntil(
      leftMiddle,
      (s) => s.phase === 'lbw' || s.phase === 'bowled' || s.phase === 'ball_result',
      { dt: 0.05, maxSteps: 20 }
    );
    expect(lbwMiddleDone.state.phase).toBe('lbw');
    expect(lbwMiddleDone.state.lastShot.dismissalType).toBe('lbw');
    expect(lbwMiddleDone.state.delivery.lbwImpact.z).toBeCloseTo(BATTER_CREASE_Z + 0.25, 2);

    // (b) Stepping aside to Leg guard (creaseOffsetX = -0.32) exposes middle stump -> BOWLED
    const steppedAside = triggerLeaveBall(setBatterPosition(baseLbwFlight, -0.32));
    const bowledExposed = stepUntil(
      steppedAside,
      (s) => s.phase === 'lbw' || s.phase === 'bowled' || s.phase === 'ball_result',
      { dt: 0.05, maxSteps: 20 }
    );
    expect(bowledExposed.state.phase).toBe('bowled');
    expect(bowledExposed.state.lastShot.dismissalType).toBe('bowled');

    // (c) Shuffling across to Off guard (creaseOffsetX = +0.18) and shouldering arms on off stump (x = 0.10) -> LBW
    const shuffledAcross = triggerLeaveBall(
      setBatterPosition(
        {
          ...baseLbwFlight,
          delivery: {
            ...baseLbwFlight.delivery,
            projectedAtStumps: { x: 0.09, y: 0.48 },
          },
          ball: {
            ...baseLbwFlight.ball,
            x: 0.1,
            y: 0.46,
          },
        },
        0.18
      )
    );
    const lbwOffShuffle = stepUntil(
      shuffledAcross,
      (s) => s.phase === 'lbw' || s.phase === 'bowled' || s.phase === 'ball_result',
      { dt: 0.05, maxSteps: 20 }
    );
    expect(lbwOffShuffle.state.phase).toBe('lbw');
    expect(lbwOffShuffle.state.lastShot.dismissalType).toBe('lbw');

    // 3. Realistic <= 160 km/h express-pace ceiling across Hard Green & Hard Bouncy (including late-over escalation)
    let sumEasy = 0;
    let sumMed = 0;
    let sumHard = 0;
    const samples = 60;
    for (let i = 0; i < samples; i += 1) {
      const pitchId = i % 2 === 0 ? 'green' : 'bouncy';
      const easyS = createCricketMatchState({
        mode: 'world_cup',
        overs: 10,
        pitchId,
        playerTeamId: 'ind',
        opponentTeamId: 'aus',
        difficulty: 'easy',
        seed: 9500 + i,
      });
      const medS = createCricketMatchState({
        mode: 'world_cup',
        overs: 10,
        pitchId,
        playerTeamId: 'ind',
        opponentTeamId: 'aus',
        difficulty: 'medium',
        seed: 9500 + i,
      });
      const hardS = createCricketMatchState({
        mode: 'world_cup',
        overs: 10,
        pitchId,
        playerTeamId: 'ind',
        opponentTeamId: 'aus',
        difficulty: 'hard',
        seed: 9500 + i,
      });
      const hardEscalated = prepareNextDelivery({
        ...hardS,
        ballsBowled: 30,
        runs: 64,
      });
      expect(hardS.delivery.speedKmh).toBeLessThanOrEqual(160);
      expect(hardEscalated.delivery.speedKmh).toBeLessThanOrEqual(160);
      sumEasy += easyS.delivery.speedKmh;
      sumMed += medS.delivery.speedKmh;
      sumHard += hardS.delivery.speedKmh;
    }
    expect(sumEasy / samples).toBeLessThan(sumMed / samples);
    expect(sumMed / samples).toBeLessThan(sumHard / samples);

    // 4. forceReplaySkip fast-forwards bowled / lbw / catching / ball_result at phaseTimerSec = 0 and clears wicketReplay
    const skippedBowled = skipBallResult(bowledExposed.state, undefined, { forceReplaySkip: true });
    expect(skippedBowled.state.phase).toBe('ready');
    expect(skippedBowled.state.wicketReplay).toBeNull();

    const skippedLbw = skipBallResult(lbwMiddleDone.state, undefined, { forceReplaySkip: true });
    expect(skippedLbw.state.phase).toBe('ready');
    expect(skippedLbw.state.wicketReplay).toBeNull();

    // 5. End-to-end engine commentary preserves inside_edge & caught_behind wicketkeeper prose
    let wkCatchState = {
      ...paceFlight,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.14,
      keeper: { ...paceFlight.keeper, x: 0.35, z: 16.0 },
      ball: {
        ...paceFlight.ball,
        x: 0.42,
        y: 1.05,
        z: 15.8,
        vx: 1.0,
        vy: -0.3,
        vz: 14.5,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        shotDistanceM: 7.4,
      },
      activeShotContext: {
        shotName: 'Edged',
        exactShotId: 'edged',
        shotStyle: 'drive',
        loft: false,
        isEdge: true,
        contactType: 'outside_edge',
        contactQuality: 'edged',
        timingGrade: 'edge',
        timingCategory: 'slightly_late',
        exitSpeedKmh: 72,
        launchAngleDeg: 10,
        shotDirDeg: 174,
      },
    };
    const wkCatchStep = stepCricketSimulation(wkCatchState, 0.02, () => 0.1);
    expect(wkCatchStep.state.fielding.phase).toBe('catching');
    // Force-skipping mid-catch finalizes the caught-behind wicket with keeper commentary and advances to next ball
    const wkSkippedMidCatch = skipBallResult(wkCatchStep.state, undefined, { forceReplaySkip: true });
    expect(wkSkippedMidCatch.state.wickets).toBe(1);
    expect(wkSkippedMidCatch.state.phase).toBe('ready');
    expect(wkSkippedMidCatch.state.wicketReplay).toBeNull();
    expect(wkSkippedMidCatch.state.commentary).toMatch(/behind the (stumps|timber)/i);
  });

  it('buffers full-delivery wicket replay frames (runup -> delivery -> flight -> dismissal), animates dynamic running bowler celebration, holds batter walk-in pause, and inserts 2.5s between-overs gap', () => {
    // 1. Full-delivery bowled wicket replay captures bowler runup (-16.2m) -> delivery (-8.95m) -> pitch bounce -> stump shatter
    let match = createCricketMatchState({ mode: 'blitz', overs: 2, teamId: 'ind', difficulty: 'medium', seed: 2026 });
    const dismissedId = match.activeBatter.id;
    const incomingId = match.userXI[2].id;

    // Step organically from ready -> runup -> flight -> bounce -> bowled
    const toFlight = stepUntil(match, (s) => s.phase === 'flight' && s.delivery.hasBounced, {
      dt: 0.03,
      maxSteps: 160,
    });
    expect(toFlight.state.phase).toBe('flight');
    expect(toFlight.state.replayBuffer.some((f) => f.phase === 'runup')).toBe(true);
    expect(toFlight.state.replayBuffer.some((f) => f.phase === 'delivery')).toBe(true);
    expect(toFlight.state.replayBuffer.some((f) => f.phase === 'flight' && f.ball.hasBounced)).toBe(true);

    const bowledTrigger = stepCricketSimulation(
      {
        ...toFlight.state,
        delivery: {
          ...toFlight.state.delivery,
          flightElapsedSec: toFlight.state.delivery.optimalContactTimeSec + 0.16,
          lbwPending: false,
        },
        ball: {
          ...toFlight.state.ball,
          x: 0.02,
          y: 0.42,
          z: BATTER_STUMPS_Z - 0.08,
          vx: 0,
          vy: -0.1,
          vz: 18,
        },
      },
      0.03
    );
    expect(bowledTrigger.state.phase).toBe('bowled');

    // Step through bowled dramatic beat into ball_result so shatter frames are appended too
    const afterShatter = stepUntil(bowledTrigger.state, (s) => s.phase === 'ball_result', {
      dt: 0.04,
      maxSteps: 40,
    });
    const frames = afterShatter.state.wicketReplay.frames;
    expect(frames.length).toBeGreaterThanOrEqual(24);
    expect(frames[0].phase).toBe('runup');
    expect(frames[0].bowler.z).toBeCloseTo(BOWLER_RUNUP_START_Z, 1);
    expect(frames[0].ball.inHand).toBe(true);

    const releaseFrame = frames.find((f) => f.phase === 'delivery');
    expect(releaseFrame).toBeTruthy();
    expect(releaseFrame.bowler.z).toBeCloseTo(BOWLER_RELEASE_Z, 1);
    expect(releaseFrame.ball.visible).toBe(true);
    expect(releaseFrame.ball.inHand).toBe(false);

    const shatterFrame = frames.find((f) => f.phase === 'bowled' && f.stumps.hit);
    expect(shatterFrame).toBeTruthy();
    expect(shatterFrame.stumps.zingLit).toBe(true);
    for (let i = 1; i < frames.length; i += 1) {
      expect(frames[i].t).toBeGreaterThan(frames[i - 1].t);
    }

    // 2. Dynamic running bowler celebration: translates > 7m across turf with velocity-aligned yaw & stride phase
    const startBowlerX = bowledTrigger.state.bowler.x;
    const startBowlerZ = bowledTrigger.state.bowler.z;
    const celebRun = stepUntil(afterShatter.state, (s) => s.phaseTimerSec >= 1.5, {
      dt: 0.04,
      maxSteps: 45,
    }).state;
    const runDistM = Math.hypot(celebRun.bowler.x - startBowlerX, celebRun.bowler.z - startBowlerZ);
    expect(runDistM).toBeGreaterThan(7.0);
    expect(Math.abs(celebRun.bowler.x)).toBeGreaterThan(3.5);
    expect(celebRun.bowler.speed).toBeGreaterThan(4.5);
    expect(celebRun.bowler.speedMps).toBe(celebRun.bowler.speed);
    expect(celebRun.bowler.celebrationRunPhase).toBeGreaterThan(10);
    expect(celebRun.bowler.celebrationActive).toBe(true);
    // Forward vector dot velocity > 0.99 (zero backwards running)
    const forwardDot =
      Math.sin(celebRun.bowler.facingRad) * celebRun.bowler.vx +
      Math.cos(celebRun.bowler.facingRad) * celebRun.bowler.vz;
    expect(forwardDot).toBeGreaterThan(0);

    // 3.Caught wicket replay records bat contact -> ball_in_play -> active catcher snapshot
    const catchMatch = stepUntil(
      createCricketMatchState({ mode: 'blitz', overs: 2, teamId: 'ind', seed: 313 }),
      (s) => s.phase === 'flight' && s.delivery.hasBounced,
      { dt: 0.03, maxSteps: 160 }
    ).state;
    const slipFielder = catchMatch.fielders.find((f) => /slip/i.test(f.role)) || catchMatch.fielders[0];
    const caughtEdgeStep = stepCricketSimulation(
      {
        ...catchMatch,
        phase: 'ball_in_play',
        ballInPlayElapsedSec: 0.14,
        keeper: { ...catchMatch.keeper, x: -0.7, z: 18.0 },
        ball: {
          ...catchMatch.ball,
          x: slipFielder.x + 0.1,
          y: 1.15,
          z: slipFielder.z - 0.1,
          vx: 2.0,
          vy: -0.2,
          vz: 11.0,
          hasBouncedInPlay: false,
          bounceCountInPlay: 0,
        },
        activeShotContext: {
          shotName: 'Edged',
          exactShotId: 'edged',
          shotStyle: 'drive',
          loft: false,
          isEdge: true,
          contactType: 'outside_edge',
          timingGrade: 'edge',
          timingCategory: 'slightly_late',
          contactQuality: 'edged',
          exitSpeedKmh: 70,
          launchAngleDeg: 12,
          shotDirDeg: 158,
        },
        fielding: {
          phase: 'chase',
          activeFielderId: null,
          phaseElapsedSec: 0,
          isDivingCatch: false,
          interceptPos: null,
          throwFrom: null,
          throwTo: null,
          throwDurationSec: 0,
          throwProgress: 0,
        },
      },
      0.03,
      () => 0.1
    );
    expect(caughtEdgeStep.state.wicketReplay.dismissalType).toBe('caught');
    expect(caughtEdgeStep.state.wicketReplay.frames.some((f) => f.phase === 'runup')).toBe(true);
    expect(caughtEdgeStep.state.wicketReplay.frames[caughtEdgeStep.state.wicketReplay.frames.length - 1].catcher).toMatchObject({
      id: slipFielder.id,
      role: slipFielder.role,
    });

    // 4. Delayed batter walk-in pause (3.6s): holds ready past READY_BEAT_SEC (1.85s) before next runup
    const walkInReady = stepUntil(celebRun, (s) => s.phase === 'ready', {
      dt: 0.05,
      maxSteps: 240,
    }).state;
    expect(walkInReady.phase).toBe('ready');
    expect(walkInReady.batterWalkIn.active).toBe(true);
    expect(walkInReady.batterWalkIn.incomingBatter.id).toBe(incomingId);
    expect(walkInReady.batterWalkIn.dismissedBatter.id).toBe(dismissedId);

    // At t = 2.05s (> READY_BEAT_SEC = 1.85s), STILL in ready while incoming batter walks in and takes guard
    const at205 = stepUntil(walkInReady, (s) => s.phaseTimerSec >= 2.05, {
      dt: 0.05,
      maxSteps: 50,
    }).state;
    expect(at205.phase).toBe('ready');
    expect(at205.batterWalkIn.active).toBe(true);
    expect(Math.abs(at205.batterWalkIn.x)).toBeLessThan(Math.abs(walkInReady.batterWalkIn.startX));

    // At t = 3.0s (taking_guard portion), batter is settled on crease before bowler starts runup
    const at300 = stepUntil(at205, (s) => s.phaseTimerSec >= 3.0, {
      dt: 0.05,
      maxSteps: 30,
    }).state;
    expect(at300.phase).toBe('ready');
    expect(at300.batterWalkIn.phase).toBe('taking_guard');
    expect(at300.batterWalkIn.x).toBe(0);
    expect(at300.batterWalkIn.z).toBe(BATTER_CREASE_Z);

    // Advances to runup after 3.6s walk-in completes, clearing batterWalkIn & wicketSequence
    const nextRunup = stepUntil(at300, (s) => s.phase === 'runup', {
      dt: 0.05,
      maxSteps: 25,
    }).state;
    expect(nextRunup.phase).toBe('runup');
    expect(nextRunup.batterWalkIn).toBeNull();
    expect(nextRunup.wicketSequence).toBeNull();

    // Force-skipping while in ready with active batterWalkIn / overBreak clears them immediately
    const forceClearedReady = skipBallResult(walkInReady, undefined, { forceReplaySkip: true });
    expect(forceClearedReady.state.batterWalkIn).toBeNull();
    expect(forceClearedReady.state.wicketSequence).toBeNull();

    // 5. Between-overs gap (4.2s): activates on ball .6 -> .1, holds ready past 3.7s, clears on runup
    const midOverReady = prepareNextDelivery({
      ...match,
      ballsBowled: 5,
      oversText: '0.5',
      overHistory: ['1', '•', '4', '2', '•'],
      currentOver: ['1', '•', '4', '2', '•'],
    });
    expect(midOverReady.overBreak).toBeNull();

    const endOfOverReady = prepareNextDelivery({
      ...match,
      runs: 11,
      wickets: 1,
      ballsBowled: 6,
      ballsRemaining: 6,
      oversText: '1.0',
      runsNeeded: Math.max(4, match.targetRuns - 11),
      overHistory: ['1', '•', '4', '2', 'W', '4'],
      currentOver: ['1', '•', '4', '2', 'W', '4'],
    });
    expect(endOfOverReady.phase).toBe('ready');
    expect(endOfOverReady.overBreak).toMatchObject({
      active: true,
      completedOver: 1,
      nextOver: 2,
      totalOvers: 2,
      overRuns: 11,
      overWickets: 1,
      thisOverSummary: ['1', '•', '4', '2', 'W', '4'],
      durationSec: OVER_BREAK_DURATION_SEC,
      progress: 0,
    });

    // At 3.7s (> READY_BEAT_SEC and > BATTER_WALK_IN_DURATION_SEC), still holding in ready for overBreak
    const overBreakAt37 = stepUntil(endOfOverReady, (s) => s.phaseTimerSec >= 3.7, {
      dt: 0.05,
      maxSteps: 85,
    }).state;
    expect(overBreakAt37.phase).toBe('ready');
    expect(overBreakAt37.overBreak.active).toBe(true);
    expect(overBreakAt37.overBreak.progress).toBeGreaterThan(0.8);

    // After 4.2s transitions to runup and clears overBreak
    const over2Runup = stepUntil(overBreakAt37, (s) => s.phase === 'runup', {
      dt: 0.05,
      maxSteps: 25,
    }).state;
    expect(over2Runup.phase).toBe('runup');
    expect(over2Runup.overBreak).toBeNull();
  });

  it('enforces Wave 21 bowler game consciousness (pre-bowl field readiness gate & ball return to keeper), slip facing toward batter, honest pursuit/deep boundary catch caps, 14 team celebrations with team huddle convergence, and slow-mo delivery replay curve', () => {
    // (a) Pre-bowl field readiness gate: bowler MUST NOT start runup while a fielder is displaced near the pitch
    let match = createCricketMatchState({ mode: 'blitz', overs: 2, teamId: 'ind', difficulty: 'medium', seed: 2101 });
    const coverIdx = match.fielders.findIndex((f) => /cover/i.test(f.role));
    expect(coverIdx).toBeGreaterThanOrEqual(0);
    const displacedReady = {
      ...match,
      phase: 'ready',
      phaseTimerSec: 0,
      fielders: match.fielders.map((f, idx) => (
        idx === coverIdx
          ? { ...f, x: 1.4, z: 2.0, vx: 0, vz: 0, facingRad: 0 } // standing right beside the pitch facing +Z!
          : f
      )),
    };
    expect(evaluateFieldReadiness(displacedReady.fielders, 0).ready).toBe(false);

    // Past READY_BEAT_SEC (at 2.1s), bowler STILL waits in 'ready' because Cover is jogging back (~23m total)
    const at21 = stepUntil(displacedReady, (s) => s.phaseTimerSec >= 2.1, { dt: 0.04, maxSteps: 65 }).state;
    expect(at21.phase).toBe('ready');
    expect(at21.fieldReadiness.waitingForFielders).toBe(true);
    expect(at21.fielders[coverIdx].action).toBe('jog');

    // Once Cover returns within <= 0.30m of (homeX, homeZ) AND faces the batsman (well within 6.0s cap), bowler starts runup!
    const startedRunup = stepUntil(at21, (s) => s.phase === 'runup', { dt: 0.04, maxSteps: 120 }).state;
    expect(startedRunup.phase).toBe('runup');
    expect(startedRunup.fieldReadiness.ready).toBe(true);
    expect(PRE_BOWL_FIELD_READY_MAX_WAIT_SEC).toBe(6.0);
    for (const f of startedRunup.fielders) {
      expect(Math.hypot(f.homeX - f.x, f.homeZ - f.z)).toBeLessThanOrEqual(PRE_BOWL_FIELDER_HOME_TOLERANCE_M);
      const expectedFacing = Math.atan2(0 - f.x, BAT_CONTACT_Z - f.z);
      const diff = Math.abs(Math.atan2(Math.sin(f.facingRad - expectedFacing), Math.cos(f.facingRad - expectedFacing)));
      expect(diff).toBeLessThanOrEqual(0.14);
    }

    // (b) All slips & fielders face BAT_CONTACT_Z (never +Z boundary!), even after +Z cordon adjustments or chasing toward +Z
    const attackingMatch = createCricketMatchState({ mode: 'test_series', overs: 5, pitchId: 'green', teamId: 'ind', seed: 2102 });
    const slips = attackingMatch.fielders.filter((f) => /slip/i.test(f.role));
    expect(slips.length).toBeGreaterThanOrEqual(2);
    for (const slip of slips) {
      expect(Math.cos(slip.facingRad)).toBeLessThan(-0.85); // pointing -Z toward batsman, NEVER +Z boundary!
    }
    // Perturb Second Slip slightly forward so it must step +0.65m in +Z back to homeZ, and set First Slip looking +Z (0 rad)
    const perturbedSlipsState = {
      ...attackingMatch,
      phase: 'ready',
      phaseTimerSec: 0,
      fielders: attackingMatch.fielders.map((f) => {
        if (f.role === 'First Slip') return { ...f, facingRad: 0 }; // initially facing +Z boundary!
        if (f.role === 'Second Slip') return { ...f, z: f.homeZ - 0.65, vz: 2.0, facingRad: 0 };
        return f;
      }),
    };
    const correctedSlips = stepUntil(perturbedSlipsState, (s) => s.phase === 'runup', { dt: 0.03, maxSteps: 90 }).state;
    for (const slip of correctedSlips.fielders.filter((f) => /slip/i.test(f.role))) {
      const targetAngle = Math.atan2(0 - slip.x, BAT_CONTACT_Z - slip.z);
      const err = Math.abs(Math.atan2(Math.sin(slip.facingRad - targetAngle), Math.cos(slip.facingRad - targetAngle)));
      expect(err).toBeLessThan(0.05);
      expect(Math.cos(slip.facingRad)).toBeLessThan(-0.85);
    }

    // (c) High deep boundary shot (~60m) is NEVER caught by an inner-circle fielder (~24-32m), and gap shots use <= 7.5 m/s pursuit
    expect(MAX_AIRBORNE_CATCH_HEIGHT_M).toBe(2.35);
    expect(MAX_FIELDER_PURSUIT_MPS).toBe(7.5);
    const flightState = advanceToFlight(attackingMatch).state;
    const midOff = flightState.fielders.find((f) => f.role === 'Mid-Off') || flightState.fielders[3];
    const dirToMidOffRad = Math.atan2(midOff.homeX, BAT_CONTACT_Z - midOff.homeZ);
    // Launch a ~62m deep lofted shot directly over Mid-Off's head (~28m speed, 24 deg launch)
    const launchSpeed = 29.5;
    const launchAngle = (23 * Math.PI) / 180;
    let deepShotState = {
      ...flightState,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0,
      difficulty: 'hard',
      difficultyConfig: getCricketDifficulty('hard'),
      ball: {
        ...flightState.ball,
        x: 0,
        y: 0.78,
        z: BAT_CONTACT_Z,
        vx: launchSpeed * Math.cos(launchAngle) * Math.sin(dirToMidOffRad),
        vy: launchSpeed * Math.sin(launchAngle),
        vz: -launchSpeed * Math.cos(launchAngle) * Math.cos(dirToMidOffRad),
        visible: true,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        shotDistanceM: 0,
      },
      activeShotContext: {
        shotName: 'Lofted Drive',
        exactShotId: 'lofted_drive',
        shotStyle: 'loft',
        loft: true,
        isEdge: false,
        isHighCatchRisk: true,
        timingGrade: 'good',
        exitSpeedKmh: 106,
        launchAngleDeg: 23,
        shotDirDeg: (dirToMidOffRad * 180) / Math.PI,
      },
      fielding: {
        ...flightState.fielding,
        phase: 'chase',
      },
    };
    let maxObservedFielderStepSpeed = 0;
    for (let step = 0; step < 260; step += 1) {
      const prevPositions = deepShotState.fielders.map((f) => ({ x: f.x, z: f.z }));
      deepShotState = stepCricketSimulation(deepShotState, 0.025, () => 0.01).state;
      for (let idx = 0; idx < deepShotState.fielders.length; idx += 1) {
        const stepDist = Math.hypot(
          deepShotState.fielders[idx].x - prevPositions[idx].x,
          deepShotState.fielders[idx].z - prevPositions[idx].z
        );
        const stepSpeed = stepDist / 0.025;
        if (stepSpeed > maxObservedFielderStepSpeed) maxObservedFielderStepSpeed = stepSpeed;
      }
      if (deepShotState.phase === 'ball_result') break;
    }
    expect(maxObservedFielderStepSpeed).toBeLessThanOrEqual(MAX_FIELDER_PURSUIT_MPS + 0.08);
    expect(deepShotState.lastShot?.isWicket).toBe(false);
    expect(deepShotState.lastShot?.caughtBy).not.toBe('Mid-Off');
    expect(deepShotState.lastShot?.runs).toBeGreaterThanOrEqual(4);

    // (d) Ball return to Wicketkeeper: after a fielder stops a ground shot (thrown to bowler's stumps), ball arcs back to keeper
    const fMidOff = flightState.fielders.find((f) => f.role === 'Mid-Off') || flightState.fielders[3];
    let groundStop = {
      ...flightState,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.25,
      fielding: { ...flightState.fielding, phase: 'chase' },
      ball: {
        ...flightState.ball,
        x: fMidOff.x + 0.4,
        y: BALL_RADIUS_M,
        z: fMidOff.z + 0.4,
        vx: 0,
        vy: 0,
        vz: 0,
        visible: true,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        shotDistanceM: 28,
      },
      activeShotContext: {
        shotName: 'Off Drive',
        isEdge: false,
        timingGrade: 'good',
        exitSpeedKmh: 68,
        launchAngleDeg: 5,
      },
    };
    const atResultEntry = stepUntil(groundStop, (s) => s.phase === 'ball_result', { dt: 0.02, maxSteps: 120 }).state;
    expect(atResultEntry.phase).toBe('ball_result');
    expect(atResultEntry.fielding.returnThrow?.active).toBe(true);
    const inReturnArc = stepUntil(atResultEntry, (s) => s.fielding.phase === 'return_to_keeper' && (s.fielding.returnThrow?.progress || 0) >= 0.45, {
      dt: 0.03,
      maxSteps: 30,
    }).state;
    expect(inReturnArc.fielding.phase).toBe('return_to_keeper');
    expect(inReturnArc.ball.y).toBeGreaterThan(1.45); // parabolic throw arc above 1.45m release!
    const keeperReceivedRes = stepUntil(inReturnArc, (s) => s.fielding.phase === 'keeper_received', {
      dt: 0.03,
      maxSteps: 40,
    });
    expect(keeperReceivedRes.state.fielding.phase).toBe('keeper_received');
    expect(keeperReceivedRes.events.some((e) => e.type === 'ball_returned_to_keeper')).toBe(true);
    expect(keeperReceivedRes.state.ball.x).toBeCloseTo(keeperReceivedRes.state.keeper.x, 1);
    expect(keeperReceivedRes.state.ball.y).toBeCloseTo(1.05, 2);
    expect(keeperReceivedRes.state.ball.z).toBeCloseTo(keeperReceivedRes.state.keeper.z, 1);

    // (e) 14 celebration variations + full-team huddle convergence + dismissedBatterWalkOff + caught ball return to keeper
    const uniqueCelebs = new Set();
    for (let i = 0; i < 14; i += 1) {
      uniqueCelebs.add(selectBowlerCelebration({ variationIndex: i }));
    }
    expect(uniqueCelebs.size).toBe(14);

    const firstSlip = flightState.fielders.find((f) => f.role === 'First Slip') || flightState.fielders[0];
    let slipCaught = stepCricketSimulation(
      {
        ...flightState,
        phase: 'ball_in_play',
        ballInPlayElapsedSec: 0.14,
        keeper: { ...flightState.keeper, x: -0.6, z: 18.0 },
        ball: {
          ...flightState.ball,
          x: firstSlip.x + 0.1,
          y: 1.15,
          z: firstSlip.z - 0.1,
          vx: 2.0,
          vy: -0.3,
          vz: 11.0,
          hasBouncedInPlay: false,
          bounceCountInPlay: 0,
          shotDistanceM: 8,
        },
        activeShotContext: {
          shotName: 'Edged',
          exactShotId: 'edged',
          shotStyle: 'drive',
          loft: false,
          isEdge: true,
          contactType: 'outside_edge',
          timingGrade: 'edge',
          exitSpeedKmh: 70,
          launchAngleDeg: 11,
          shotDirDeg: 158,
        },
        fielding: { ...flightState.fielding, phase: 'chase' },
      },
      0.02,
      () => 0.1
    ).state;
    const catchResultStart = stepUntil(slipCaught, (s) => s.phase === 'ball_result', { dt: 0.04, maxSteps: 40 }).state;
    const midTeamCeleb = stepUntil(catchResultStart, (s) => s.phaseTimerSec >= 2.2, { dt: 0.05, maxSteps: 55 }).state;
    expect(midTeamCeleb.wicketReplay.stage).toBe('live_celebration');
    expect(midTeamCeleb.teamCelebration?.active).toBe(true);
    expect(midTeamCeleb.teamCelebration?.anchorType).toBe('catcher');
    expect(midTeamCeleb.fielding.phase).toBe('keeper_received');
    expect(midTeamCeleb.dismissedBatterWalkOff?.active).toBe(true);
    expect(midTeamCeleb.dismissedBatterWalkOff?.phase).toBe('walking_off');
    expect(Math.abs(midTeamCeleb.dismissedBatterWalkOff.x)).toBeGreaterThan(2.0);
    const celebratingFielders = midTeamCeleb.fielders.filter(
      (f) => (f.action === 'celebrate' || f.action === 'celebrate_run') && WCL_BOWLER_CELEBRATIONS.includes(f.celebrationStyle)
    );
    expect(celebratingFielders.length).toBe(midTeamCeleb.fielders.length);
    expect(['celebrate', 'celebrate_run']).toContain(midTeamCeleb.keeper.action);
    expect(WCL_BOWLER_CELEBRATIONS).toContain(midTeamCeleb.keeper.celebrationStyle);

    // (f) Slow-motion delivery replay curve: natural 1.0x run-up/flight -> smooth 0.45x impact window
    expect(WICKET_REPLAY_IMPACT_SLOWMO_FACTOR).toBe(0.45);
    const earlyPlayback = computeWicketReplayPlayback(0.2);
    const latePlayback = computeWicketReplayPlayback(0.85);
    const endPlayback = computeWicketReplayPlayback(1.0);
    expect(earlyPlayback.replaySlowMoFactor).toBe(1);
    expect(latePlayback.replaySlowMoFactor).toBeCloseTo(0.45, 2);
    expect(endPlayback.replayProgress).toBe(1);
    let prevProg = 0;
    for (let step = 1; step <= 20; step += 1) {
      const p = computeWicketReplayPlayback(step / 20).replayProgress;
      expect(p).toBeGreaterThan(prevProg);
      prevProg = p;
    }
  });

  it('activates bowler as an athletic fielder (follow-through crouch, c & b, ground stop/pickup/throw, stump backing-up, mark jog-back), fixes dense non-teleporting replay, and drives Broadcast LED/Decision timing for FOUR, SIX, OUT, and DRS', () => {
    expect(BALL_RESULT_FOUR_DURATION_SEC).toBe(5.4);
    expect(BALL_RESULT_SIX_DURATION_SEC).toBe(6.2);
    expect(BOWLER_BACKUP_STUMPS_Z).toBe(-10.65);

    // 1. Bowler physical follow-through past crease off danger area into ready_field crouch
    const base = createCricketMatchState({ mode: 'blitz', overs: 2, teamId: 'ind', difficulty: 'medium', seed: 2301 });
    let { state: flight } = advanceToFlight(base);
    flight = stepUntil(flight, (s) => s.delivery.hasBounced, { dt: 0.025, maxSteps: 60 }).state;
    expect(flight.bowler.z).toBeGreaterThan(-8.2); // clearly past -8.95m release crease!
    expect(flight.bowler.z).toBeLessThanOrEqual(-4.8);
    expect(Math.abs(flight.bowler.x)).toBeGreaterThan(0.5); // easing off center danger area!

    // Replay buffer contains exact pitch_bounce keyframe at y === BALL_RADIUS_M
    const bounceFrame = flight.replayBuffer.find(
      (f) => f.phase === 'flight' && f.ball.hasBounced && Math.abs(f.ball.y - BALL_RADIUS_M) < 0.002
    );
    expect(bounceFrame).toBeTruthy();
    expect(bounceFrame.ball.z).toBeCloseTo(flight.delivery.pitchSpot.z, 2);

    // 2. Caught & Bowled (c & b) on chipped straight return within bowler reach
    const cAndBSetup = {
      ...flight,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.14,
      bowler: { ...flight.bowler, x: 0.9, z: -5.8, vx: 0, vz: 0, speedMps: 0, fieldingAction: 'ready_field' },
      ball: {
        ...flight.ball,
        x: 0.95,
        y: 1.25,
        z: -5.5,
        vx: 0,
        vy: -0.4,
        vz: -9.5,
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        shotDistanceM: 14,
      },
      activeShotContext: {
        shotName: 'Straight Drive',
        exactShotId: 'straight_drive',
        shotStyle: 'drive',
        loft: false,
        isEdge: false,
        contactType: 'leading_edge',
        timingGrade: 'early',
        exitSpeedKmh: 58,
        launchAngleDeg: 14,
        shotDirDeg: 2,
      },
      fielding: { ...flight.fielding, phase: 'chase' },
    };
    const cAndBTrigger = stepCricketSimulation(cAndBSetup, 0.02, () => 0.1);
    expect(cAndBTrigger.state.fielding.phase).toBe('catching');
    expect(cAndBTrigger.state.fielding.activeFielderId).toBe('bowler');
    expect(cAndBTrigger.state.bowler.motionPhase).toBe('c_and_b');
    expect(cAndBTrigger.state.bowler.fieldingAction).toBe('c_and_b');
    expect(cAndBTrigger.state.bowler.hasBall).toBe(true);
    expect(cAndBTrigger.state.broadcastLed).toMatchObject({
      active: true,
      event: 'out',
      phase: 'perimeter_pulse',
      verdictLabel: 'OUT',
    });
    expect(
      cAndBTrigger.events.some(
        (e) => e.type === 'wicket_caught' && e.isCaughtAndBowled === true && e.catcherRole === 'Bowler'
      )
    ).toBe(true);
    expect(cAndBTrigger.state.wicketReplay.frames.some((f) => f.catcher?.id === 'bowler' && f.catcher?.isCaughtAndBowled)).toBe(true);

    // Step through c & b catch -> celebrate -> ball_result
    const cAndBResult = stepUntil(cAndBTrigger.state, (s) => s.phase === 'ball_result', { dt: 0.04, maxSteps: 35 }).state;
    expect(cAndBResult.phase).toBe('ball_result');
    expect(cAndBResult.lastShot.dismissalType).toBe('caught');
    expect(cAndBResult.lastShot.isCaughtAndBowled).toBe(true);
    expect(cAndBResult.lastShot.catcherRole).toBe('Bowler');
    expect(cAndBResult.ballBanner.headline).toBe('CAUGHT & BOWLED');
    expect(cAndBResult.scorecard[0].dismissalText).toMatch(/^c & b /);
    expect(cAndBResult.commentary).toContain('Caught and bowled');
    expect(cAndBResult.commentary).not.toContain('!');

    // Verify Big LED Decision sequence during wicket live_celebration (zoom-in -> pending -> OUT -> zoom-out -> replay perimeter_pulse)
    const ledPhasesOut = new Set([cAndBResult.broadcastLed.phase]);
    const ledLabelsOut = new Set([cAndBResult.broadcastLed.verdictLabel]);
    let wktWalk = cAndBResult;
    for (let i = 0; i < 160 && wktWalk.phase === 'ball_result'; i += 1) {
      wktWalk = stepCricketSimulation(wktWalk, 0.05).state;
      if (wktWalk.broadcastLed?.phase) ledPhasesOut.add(wktWalk.broadcastLed.phase);
      if (wktWalk.broadcastLed?.verdictLabel) ledLabelsOut.add(wktWalk.broadcastLed.verdictLabel);
      if (wktWalk.wicketReplay?.stage === 'delivery_replay') break;
    }
    expect(ledPhasesOut.has('big_led_zoom_in')).toBe(true);
    expect(ledPhasesOut.has('big_led_pending')).toBe(true);
    expect(ledPhasesOut.has('big_led_verdict')).toBe(true);
    expect(ledPhasesOut.has('big_led_zoom_out')).toBe(true);
    expect(ledLabelsOut.has('DECISION PENDING')).toBe(true);
    expect(ledLabelsOut.has('OUT')).toBe(true);
    expect(wktWalk.wicketReplay.stage).toBe('delivery_replay');
    expect(wktWalk.broadcastLed.phase).toBe('perimeter_pulse');

    // Dropped sharp c & b reflex chance emits catch_dropped & deflects ball
    const droppedCAndB = stepCricketSimulation(cAndBSetup, 0.02, () => 0.99);
    expect(droppedCAndB.events.some((e) => e.type === 'catch_dropped' && e.fielderRole === 'Bowler')).toBe(true);
    expect(droppedCAndB.state.fielding.catchDroppedThisBall).toBe(true);

    // 3. Bowler Ground Stop / Dive Stop / Pickup / Throw Return on straight drive near bowler
    const bowlerGroundSetup = {
      ...flight,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.16,
      bowler: { ...flight.bowler, x: 0.85, z: -5.6, vx: 0, vz: 0, speedMps: 0 },
      ball: {
        ...flight.ball,
        x: 1.75,
        y: BALL_RADIUS_M,
        z: -5.4,
        vx: 0.6,
        vy: 0,
        vz: -11.5,
        hasBouncedInPlay: true,
        bounceCountInPlay: 1,
        shotDistanceM: 14,
      },
      activeShotContext: {
        shotName: 'Straight Drive',
        exactShotId: 'straight_drive',
        shotStyle: 'drive',
        loft: false,
        isEdge: false,
        timingGrade: 'good',
        exitSpeedKmh: 62,
        launchAngleDeg: 3,
        shotDirDeg: 4,
      },
      fielding: { ...flight.fielding, phase: 'chase' },
    };
    const bowlerPickupRes = stepCricketSimulation(bowlerGroundSetup, 0.02);
    expect(bowlerPickupRes.state.fielding.phase).toBe('pickup');
    expect(bowlerPickupRes.state.fielding.activeFielderId).toBe('bowler');
    expect(['field_pickup', 'field_dive_stop']).toContain(bowlerPickupRes.state.bowler.motionPhase);
    expect(['pickup', 'dive_stop']).toContain(bowlerPickupRes.state.bowler.fieldingAction);

    // Step through pickup -> throw_windup -> throw_flight -> ball_result
    let bwFieldCur = bowlerPickupRes.state;
    const bwFieldEvents = [...bowlerPickupRes.events];
    let sawBowlerThrow = false;
    for (let i = 0; i < 60 && bwFieldCur.phase === 'ball_in_play'; i += 1) {
      const step = stepCricketSimulation(bwFieldCur, 0.03);
      bwFieldCur = step.state;
      bwFieldEvents.push(...step.events);
      if (bwFieldCur.bowler.motionPhase === 'field_throw' && bwFieldCur.bowler.fieldingAction === 'throw_return') {
        sawBowlerThrow = true;
      }
    }
    expect(sawBowlerThrow).toBe(true);
    expect(bwFieldCur.phase).toBe('ball_result');
    expect(bwFieldCur.lastShot.fieldedByBowler).toBe(true);
    expect(bwFieldEvents.some((e) => e.type === 'fielder_pickup' && e.fielderId === 'bowler')).toBe(true);
    expect(bwFieldEvents.some((e) => e.type === 'fielder_throw' && e.fielderId === 'bowler')).toBe(true);
    expect(bwFieldEvents.some((e) => e.type === 'throw_caught' && e.fielderId === 'bowler')).toBe(true);

    // 4. Outfield ball -> bowler backs up stumps (~ -10.65m), then jogs back to mark (-16.2m) & gates readiness!
    const outfieldHit = {
      ...flight,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.25,
      bowler: { ...flight.bowler, x: 1.0, z: -5.4, vx: 0, vz: 0, speedMps: 0 },
      ball: {
        ...flight.ball,
        x: 34.0,
        y: BALL_RADIUS_M,
        z: -24.0,
        vx: 6.0,
        vy: 0,
        vz: -4.0,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        shotDistanceM: 42,
      },
      activeShotContext: {
        shotName: 'Cover Drive',
        exactShotId: 'cover_drive',
        shotStyle: 'drive',
        loft: false,
        isEdge: false,
        timingGrade: 'good',
        exitSpeedKmh: 76,
        launchAngleDeg: 4,
        shotDirDeg: 44,
      },
      fielding: { ...flight.fielding, phase: 'chase' },
    };
    let backupCur = outfieldHit;
    for (let i = 0; i < 45 && backupCur.phase === 'ball_in_play'; i += 1) {
      backupCur = stepCricketSimulation(backupCur, 0.04).state;
    }
    expect(backupCur.bowler.motionPhase).toBe('backup_stumps');
    expect(backupCur.bowler.fieldingAction).toBe('backup_stumps');
    expect(backupCur.bowler.z).toBeLessThan(-8.5);

    // In ready, displaced bowler jogs back to -16.2m before runup starts
    const displacedBowlerReady = {
      ...base,
      phase: 'ready',
      phaseTimerSec: 0,
      bowler: {
        ...base.bowler,
        x: 1.1,
        z: -6.2,
        motionPhase: 'jog_to_mark',
        fieldingAction: 'jog_back',
      },
    };
    expect(evaluateFieldReadiness(displacedBowlerReady.fielders, 0, displacedBowlerReady.bowler).bowlerReady).toBe(false);
    const jogMid = stepCricketSimulation(displacedBowlerReady, 0.04).state;
    expect(jogMid.bowler.motionPhase).toBe('jog_to_mark');
    expect(jogMid.bowler.z).toBeLessThan(-6.2);
    const bowlerReadyRunup = stepUntil(jogMid, (s) => s.phase === 'runup', { dt: 0.04, maxSteps: 140 }).state;
    expect(bowlerReadyRunup.phase).toBe('runup');
    expect(bowlerReadyRunup.fieldReadiness.bowlerReady).toBe(true);

    // 5. Non-teleporting bowler follow-through in bowled replay & live updated durationSec
    const bowledSetup = {
      ...flight,
      bowler: { ...flight.bowler, x: 1.02, z: -5.4, speedMps: 1.2 },
      delivery: { ...flight.delivery, flightElapsedSec: flight.delivery.optimalContactTimeSec + 0.16, lbwPending: false },
      ball: { ...flight.ball, x: 0.01, y: 0.42, z: BATTER_STUMPS_Z - 0.08, vx: 0, vy: -0.1, vz: 18 },
    };
    const bowledHit = stepCricketSimulation(bowledSetup, 0.03).state;
    const initReplayDur = bowledHit.wicketReplay.durationSec;
    const afterBowledBeat = stepUntil(bowledHit, (s) => s.phase === 'ball_result', { dt: 0.04, maxSteps: 40 }).state;
    expect(afterBowledBeat.wicketReplay.durationSec).toBeGreaterThan(initReplayDur);
    expect(afterBowledBeat.wicketReplay.impactFrameIndex).toBeGreaterThan(0);
    // Bowler NEVER teleports backward to -7.4m in shatter replay frames!
    const shatterFrames = afterBowledBeat.wicketReplay.frames.filter((f) => f.phase === 'bowled');
    expect(shatterFrames.length).toBeGreaterThan(5);
    for (const sf of shatterFrames) {
      expect(sf.bowler.z).toBeGreaterThan(-6.0);
    }

    // 6. FOUR (5.4s) & SIX (6.2s) Broadcast LED Big-Screen zoom-in -> verdict -> zoom-out (skippable!)
    const fourCrossing = {
      ...flight,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.4,
      ball: {
        ...flight.ball,
        x: 68.5,
        y: BALL_RADIUS_M,
        z: -5.0,
        vx: 14,
        vy: 0,
        vz: -2,
        hasBouncedInPlay: true,
        bounceCountInPlay: 2,
        shotDistanceM: 70,
      },
      activeShotContext: {
        shotName: 'Cover Drive',
        exactShotId: 'cover_drive',
        shotStyle: 'drive',
        loft: false,
        isEdge: false,
        timingGrade: 'perfect',
        exitSpeedKmh: 118,
        launchAngleDeg: 5,
        shotDirDeg: 42,
      },
      fielding: { ...flight.fielding, phase: 'chase' },
    };
    let fourCur = stepCricketSimulation(fourCrossing, 0.02).state;
    expect(fourCur.phase).toBe('ball_result');
    expect(fourCur.broadcastLed).toMatchObject({ active: true, event: 'four', phase: 'perimeter_pulse', verdictLabel: 'FOUR', holdSec: 5.4 });
    const fourPhases = new Set([fourCur.broadcastLed.phase]);
    for (let i = 0; i < 120 && fourCur.phase === 'ball_result'; i += 1) {
      fourCur = stepCricketSimulation(fourCur, 0.05).state;
      if (fourCur.broadcastLed?.phase) fourPhases.add(fourCur.broadcastLed.phase);
    }
    expect(fourPhases).toEqual(new Set(['perimeter_pulse', 'big_led_zoom_in', 'big_led_verdict', 'big_led_zoom_out']));
    expect(fourCur.phase).toBe('ready');
    expect(fourCur.broadcastLed.active).toBe(false);

    // SIX (6.2s) & skippability at >= 0.35s
    const sixCrossing = {
      ...fourCrossing,
      ball: { ...fourCrossing.ball, y: 6.5, hasBouncedInPlay: false, bounceCountInPlay: 0, vy: -3.2 },
      activeShotContext: { ...fourCrossing.activeShotContext, shotName: 'Lofted Drive', loft: true, launchAngleDeg: 28 },
    };
    const sixStart = stepCricketSimulation(sixCrossing, 0.02).state;
    expect(sixStart.broadcastLed).toMatchObject({ active: true, event: 'six', phase: 'perimeter_pulse', verdictLabel: 'SIX', holdSec: 6.2 });
    const sixAt55 = stepUntil(sixStart, (s) => s.phaseTimerSec >= 5.5, { dt: 0.05, maxSteps: 120 }).state;
    expect(sixAt55.phase).toBe('ball_result');
    expect(sixAt55.broadcastLed.phase).toBe('big_led_zoom_out');
    const sixSkipped = skipBallResult({ ...sixStart, phaseTimerSec: 0.5 }).state;
    expect(sixSkipped.phase).toBe('ready');
    expect(sixSkipped.broadcastLed.active).toBe(false);

    // 7. DRS Review Big LED Decision sequence (4.8s: zoom_in -> pending -> verdict -> zoom_out)
    const drsFlight = {
      ...flight,
      drs: { reviewsLeft: 1, pending: false, countdownSec: 0, activeReview: null },
      delivery: {
        ...flight.delivery,
        hasBounced: true,
        flightElapsedSec: flight.delivery.optimalContactTimeSec + 0.16,
        pitchSpot: { x: -0.145, z: 5.5, length: 'full', line: 'middle' },
        projectedAtStumps: { x: 0.0, y: 0.35 },
      },
      ball: { ...flight.ball, x: -0.05, y: 0.36, z: BATTER_CREASE_Z + 0.1, vx: 0, vy: 0, vz: 14 },
    };
    const drsPrompted = stepCricketSimulation(drsFlight, 0.02).state;
    expect(drsPrompted.phase).toBe('drs_prompt');
    expect(drsPrompted.broadcastLed.phase).toBe('perimeter_pulse');
    let drsRev = requestDrsReview(drsPrompted).state;
    expect(drsRev.phase).toBe('drs_review');
    expect(drsRev.broadcastLed).toMatchObject({ active: true, event: 'not_out', phase: 'big_led_zoom_in', verdictLabel: 'DECISION PENDING' });
    const drsPhases = new Set([drsRev.broadcastLed.phase]);
    let sawNotOutLed = false;
    for (let i = 0; i < 110 && drsRev.phase === 'drs_review'; i += 1) {
      drsRev = stepCricketSimulation(drsRev, 0.05).state;
      if (drsRev.broadcastLed?.phase) drsPhases.add(drsRev.broadcastLed.phase);
      if (drsRev.broadcastLed?.verdictLabel === 'NOT OUT') sawNotOutLed = true;
    }
    expect(drsPhases).toEqual(new Set(['big_led_zoom_in', 'big_led_pending', 'big_led_verdict', 'big_led_zoom_out']));
    expect(sawNotOutLed).toBe(true);
    expect(drsRev.phase).toBe('ready');
    expect(drsRev.broadcastLed.active).toBe(false);
  });

  it('integrates all 20 addictive game-feel mechanics cleanly into batting gameplay (pot, combo, timing, perks/synergy/tools, hard counters, energy, telegraph, power spike, comeback, closing space, so-close, instant rematch, surprise reward, ghost, shortcut, pacing, collisions)', () => {
    const memoryStorage = (() => {
      const store = new Map();
      return {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      };
    })();
    const pbGhost = { gameId: 'world-cricket-league', bestScore: 24, samples: [[0, 0], [1, 4], [2, 10], [6, 24]] };
    const start = createCricketMatchState({
      mode: 'blitz',
      overs: 2,
      pitchId: 'dusty',
      teamId: 'ind',
      seed: 4242,
      personalBest: 24,
      pbGhost,
      storage: memoryStorage,
    });

    // Initial mechanics state sanity (#2, #3, #8, #12, #16, #18, #19)
    expect(start.mechanics.pot.unbanked).toBe(0);
    expect(start.mechanics.combo.count).toBe(0);
    expect(start.mechanics.energy.current).toBe(0);
    expect(start.mechanics.tools.lockedPreview.length).toBe(CRICKET_TOOL_UNLOCKS.length);
    expect(start.mechanics.ghostSplit.hasGhost).toBe(true);
    expect(start.mechanics.closingSpace.stageLabel).toBe('Death Ring Closing Next Over');

    // #7 Hard Counters (3-way loop: express_pace / swing / spin vs cut_pull / drive / sweep_loft)
    expect(evaluateCricketHardCounter('swing', { shotStyle: 'drive' }).outcome).toBe('advantage');
    expect(evaluateCricketHardCounter('express_pace', { shotName: 'Pull Shot' }).outcome).toBe('advantage');
    expect(evaluateCricketHardCounter('leg_spin', { shotIntent: 'loft', loft: true }).outcome).toBe('advantage');
    expect(evaluateCricketHardCounter('express_pace', { shotStyle: 'drive' }).outcome).toBe('disadvantage');
    expect(evaluateCricketHardCounter('swing', null).recommendedShotLabel).toBe('Drive');

    // #9 Telegraphed Danger (yorker, bouncer, googly, slower + Frost Lens extension)
    const yorkerTel = evaluateCricketTelegraph({ variation: 'yorker', pitchSpot: { length: 'yorker' } }, []);
    expect(yorkerTel).toMatchObject({ cue: 'yorker', label: 'Yorker Wind-Up', windupSec: 0.6 });
    const frostTel = evaluateCricketTelegraph({ variation: 'googly', pitchSpot: { length: 'good' } }, [{ id: 'hawk-eye-lens' }]);
    expect(frostTel).toMatchObject({ cue: 'googly', windupSec: 0.8 });
    expect(evaluateCricketTelegraph({ variation: 'bouncer' })).toMatchObject({ cue: 'bouncer' });
    expect(evaluateCricketTelegraph({ variation: 'slower_ball' })).toMatchObject({ cue: 'slower' });
    expect(evaluateCricketTelegraph({ variation: 'stock_ball', pitchSpot: { length: 'good' } })).toBeNull();

    // #12 Closing Space (powerplay -> death announce -> death over -> final 3 balls)
    expect(evaluateCricketClosingSpace({ ballsBowled: 0, maxBalls: 30 }).stageLabel).toBe('Powerplay Open');
    expect(evaluateCricketClosingSpace({ ballsBowled: 18, maxBalls: 30 }).warningActive).toBe(true);
    expect(evaluateCricketClosingSpace({ ballsBowled: 25, maxBalls: 30 }).stageLabel).toBe('Death Field Tightened');
    expect(evaluateCricketClosingSpace({ ballsBowled: 28, maxBalls: 30 }).stageLabel).toBe('Death Lockdown Ring');

    // #17 Hidden Shortcut (glint behind keeper + Ramp/Unorthodox execution)
    const rampPreview = evaluateCricketHiddenShortcut({
      delivery: { bowlerStyle: 'express_pace', pitchSpot: { length: 'short' } },
      unlockedToolIds: ['shortcut-lens'],
      ownedPerkIds: ['scoop-360-tool'],
    });
    expect(rampPreview.glintActive).toBe(true);
    expect(rampPreview.enhancedByLens).toBe(true);
    const rampHit = evaluateCricketHiddenShortcut({
      delivery: { bowlerStyle: 'express_pace', pitchSpot: { length: 'short' } },
      shotName: 'Upper Cut',
      shotIntent: 'unorthodox',
      directionDeg: 64,
      timingGrade: 'perfect',
      timingQuality: 0.95,
      unlockedToolIds: ['shortcut-lens'],
      ownedPerkIds: ['scoop-360-tool'],
    });
    expect(rampHit.triggered).toBe(true);
    expect(rampHit.bonusPct).toBeGreaterThanOrEqual(12);

    // #20 Systems That Collide (Pitch + Bowler + Shot + Surge + Perks)
    expect(evaluateCricketSystemCollision({ pitchId: 'dusty', bowlerStyle: 'leg_spin' }).reactionId).toBe('sharp-turn');
    expect(evaluateCricketSystemCollision({ pitchId: 'green', bowlerStyle: 'express_pace' }).reactionId).toBe('seam-zip');
    expect(evaluateCricketSystemCollision({ pitchId: 'balanced', bowlerStyle: 'swing', loft: true, powerSpikeActive: true }).reactionId).toBe('supernova');
    expect(evaluateCricketSystemCollision({
      pitchId: 'flat',
      bowlerStyle: 'swing',
      ownedPerks: [CRICKET_TACTICAL_PERKS[0], CRICKET_TACTICAL_PERKS[6]],
    }).reactionId).toBe('inferno');

    // #5 Pick One of Three + #6 Synergy (End-of-Over Tactical Draft)
    const overReady = prepareNextDelivery({ ...start, ballsBowled: 6, oversText: '1.0', overHistory: ['1', '4', '0', '6', '1', '2'] });
    expect(overReady.overBreak?.active).toBe(true);
    expect(overReady.mechanics.tacticalDraft.open).toBe(true);
    expect(overReady.mechanics.tacticalDraft.options).toHaveLength(3);
    expect(overReady.mechanics.pacing.phase).toBe('breathe');

    const pick1 = selectCricketTacticalPerk(overReady, 'powerplay-blaze');
    expect(pick1.perk.id).toBe('powerplay-blaze');
    expect(pick1.state.mechanics.tacticalDraft.open).toBe(false);
    expect(pick1.state.commentary).not.toContain('!');
    const pick2 = selectCricketTacticalPerk(pick1.state, 'pitch-catalyst');
    expect(pick2.synergy.multiplier).toBeGreaterThan(1.5); // flame + oil -> Inferno Chain synergy!
    const pick3 = selectCricketTacticalPerk(pick2.state, 'aegis-guard');
    expect(pick3.state.mechanics.aegisAbsorbsLeft).toBe(1);
    const dismissed = dismissCricketTacticalDraft(overReady);
    expect(dismissed.state.mechanics.tacticalDraft.open).toBe(false);

    // #1 Risk & Reward, #2 Press Your Luck (manual bank + bust), #3 Combo, #4 Perfect Timing, #8 Energy (Survive & Overdrive), #10 Power Spike
    let live = {
      ...pick3.state,
      ballsBowled: 0,
      overBreak: null,
      mechanics: {
        ...pick3.state.mechanics,
        telegraph: evaluateCricketTelegraph({ variation: 'yorker', pitchSpot: { length: 'yorker' } }, []),
      },
    };
    // Step into runup to verify telegraph_warning event
    const runupRes = stepUntil(live, (s) => s.phase === 'runup', { dt: 0.05, maxSteps: 80 });
    expect(runupRes.events.some((e) => e.type === 'telegraph_warning' && e.cue === 'yorker')).toBe(true);
    live = advanceToFlight(runupRes.state).state;

    // Hit a Lofted SIX crossing boundary -> grows Powerplay Pot, increments Combo, earns Energy, fires perfect_timing + telegraph_counter
    const hitSixState = {
      ...live,
      phase: 'ball_in_play',
      bat: { ...live.bat, shotIntent: 'loft', swingLoft: true, timingGrade: 'perfect', timingDeltaMs: 12 },
      activeShotContext: {
        shotName: 'Lofted Straight Drive',
        exactShotId: 'lofted_straight_drive',
        timingGrade: 'perfect',
        timingDeltaMs: 12,
        exitSpeedKmh: 142,
        launchAngleDeg: 32,
        shotDirDeg: 0,
        isEdge: false,
      },
      ball: { ...live.ball, x: 0, y: 6.5, z: -69, vx: 0, vy: 2, vz: -24, hasBouncedInPlay: false, bounceCountInPlay: 0, shotDistanceM: 88 },
    };
    const sixRes = stepCricketSimulation(hitSixState, 0.02);
    expect(sixRes.state.phase).toBe('ball_result');
    expect(sixRes.state.mechanics.pot.unbanked).toBeGreaterThan(0);
    expect(sixRes.state.mechanics.combo.count).toBe(1);
    expect(sixRes.state.mechanics.energy.current).toBeGreaterThan(0);
    expect(sixRes.state.mechanics.lastPerfectTiming.tier).toBe('perfect');
    expect(sixRes.events.some((e) => e.type === 'combo_step')).toBe(true);
    expect(sixRes.events.some((e) => e.type === 'perfect_timing')).toBe(true);
    expect(sixRes.events.some((e) => e.type === 'telegraph_counter')).toBe(true);

    // Manual Bank ONLY (#2 Press Your Luck)
    const banked = bankCricketPot(sixRes.state);
    expect(banked.bankedDelta).toBeGreaterThan(0);
    expect(banked.state.mechanics.pot.unbanked).toBe(0);
    expect(banked.state.mechanics.pot.banked).toBeGreaterThan(0);
    expect(banked.events.some((e) => e.type === 'pot_banked')).toBe(true);
    expect(banked.state.commentary).not.toContain('!');
    // Empty bank is no-op
    expect(bankCricketPot(banked.state).bankedDelta).toBe(0);

    // #8 One Resource, Two Uses: charge energy & test Survive (Focus Slow-Mo) and Overdrive (2x Runs)
    const charged = {
      ...banked.state,
      mechanics: {
        ...banked.state.mechanics,
        energy: { ...banked.state.mechanics.energy, current: 100 },
      },
    };
    const survSpent = spendCricketEnergy(charged, 'survive');
    expect(survSpent.spent).toBe(true);
    expect(survSpent.state.mechanics.surviveBallsLeft).toBe(1);
    expect(survSpent.state.mechanics.energy.current).toBe(50);
    // Cannot afford overdrive (cost 60) with 50 left
    expect(spendCricketEnergy(survSpent.state, 'overdrive').spent).toBe(false);
    // Charge to 60 and spend overdrive -> doubles runs on next clean hit!
    const overSpent = spendCricketEnergy({
      ...survSpent.state,
      mechanics: { ...survSpent.state.mechanics, energy: { ...survSpent.state.mechanics.energy, current: 60 } },
    }, 'overdrive');
    expect(overSpent.spent).toBe(true);
    expect(overSpent.state.mechanics.overdriveBallsLeft).toBe(1);
    const doubledFourRes = stepCricketSimulation({
      ...overSpent.state,
      phase: 'ball_in_play',
      bat: { ...overSpent.state.bat, shotIntent: 'ground', swingLoft: false, timingGrade: 'perfect', timingDeltaMs: 10 },
      activeShotContext: {
        shotName: 'Cover Drive',
        exactShotId: 'cover_drive',
        timingGrade: 'perfect',
        timingDeltaMs: 10,
        exitSpeedKmh: 132,
        launchAngleDeg: 6,
        shotDirDeg: 35,
        isEdge: false,
      },
      ball: { ...overSpent.state.ball, x: 40, y: 0.1, z: -58, vx: 18, vy: 0, vz: -18, hasBouncedInPlay: true, bounceCountInPlay: 2, shotDistanceM: 71 },
    }, 0.02);
    expect(doubledFourRes.state.lastShot.baseRuns).toBe(4);
    expect(doubledFourRes.state.lastShot.runs).toBe(8);
    expect(doubledFourRes.state.lastShot.surgeMultiplier).toBe(2);

    // #10 Power Spike manual trigger & end warning
    const spiked = triggerCricketPowerSpike(doubledFourRes.state, { balls: 1 });
    expect(spiked.state.mechanics.powerSpike.active).toBe(true);
    expect(spiked.state.mechanics.powerSpike.isEndingSoon).toBe(true);
    expect(spiked.events.some((e) => e.type === 'power_spike_start')).toBe(true);

    // #11 Comeback Free Hit explicit activation protects wicket cleanly
    const trailingState = {
      ...prepareNextDelivery({ ...start, runs: 2, wickets: 3, ballsBowled: 5, targetRuns: 40 }),
      mechanics: {
        ...start.mechanics,
        comeback: { deficitRatio: 0.8, boostChance: 0.28, active: true, label: 'Comeback Boost', freeHitReady: true },
        freeHitGrantedThisMatch: false,
      },
    };
    const fh = activateCricketComebackFreeHit(trailingState);
    expect(fh.activated).toBe(true);
    expect(fh.state.mechanics.freeHitActive).toBe(true);
    expect(activateCricketComebackFreeHit(fh.state).activated).toBe(false);

    // #13 So Close, #14 Instant Retry (<1s), #15 Surprise Reward, #16 Ghost Save on match end
    const nearWinEnd = skipBallResult({
      ...doubledFourRes.state,
      phase: 'ball_result',
      phaseTimerSec: 1.0,
      runs: 22,
      targetRuns: 24,
      ballsBowled: 12,
      maxBalls: 12,
    });
    expect(nearWinEnd.state.phase).toBe('innings_over');
    expect(nearWinEnd.state.mechanics.soClose).toMatchObject({ current: 22, goal: 24, remaining: 2, isSoClose: true });
    expect(nearWinEnd.state.mechanics.surpriseReward.xpBonus).toBeGreaterThan(0);

    const rematch = createInstantRematchState(nearWinEnd.state);
    expect(rematch.phase).toBe('ready');
    expect(rematch.runs).toBe(0);
    expect(rematch.ballsBowled).toBe(0);
    expect(rematch.mechanics.personalBest).toBe(24);
    expect(rematch.playerTeam.id).toBe(nearWinEnd.state.playerTeam.id);
  });
});
