import { describe, expect, it } from 'vitest';
import {
  BALL_RADIUS_M,
  BALL_RESULT_DURATION_SEC,
  BATTER_CREASE_Z,
  BATTER_STUMPS_Z,
  BAT_CONTACT_Z,
  BAT_SWING_DURATION_SEC,
  BOUNDARY_RADIUS_M,
  BOWLER_CREASE_Z,
  BOWLER_RELEASE_Y,
  BOWLER_RELEASE_Z,
  BOWLER_RUNUP_START_Z,
  BOWLER_STUMPS_Z,
  BOWLER_STYLES,
  PITCH_LENGTH_M,
  READY_BEAT_SEC,
  RUNUP_DURATION_SEC,
  STUMP_HALF_WIDTH_M,
  STUMP_HEIGHT_M,
  WCL_LEAGUE_STAGES,
  WCL_MILESTONES,
  WCL_MODES,
  WCL_TEAMS,
  WICKET_DRAMATIC_BEAT_SEC,
  advanceLeagueStage,
  classifyCricketShot,
  computeStrikeRate,
  createCricketMatchState,
  createIntactStumpDebris,
  formatOvers,
  getCricketMode,
  getCricketTeam,
  getOpponentTeam,
  getShotStyle,
  getTimingEvaluation,
  prepareNextDelivery,
  setAimDirection,
  setShotMode,
  skipBallResult,
  stepCricketSimulation,
  triggerBatSwing,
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
  return stepUntil(state, (s) => s.phase === 'flight', { dt: 0.025, maxSteps: 120, rng });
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
    expect(BOWLER_RELEASE_Z).toBe(-9.1);
    expect(BOWLER_RELEASE_Y).toBe(2.08);
    expect(WCL_MILESTONES).toEqual([25, 50, 100, 150, 200]);

    expect(Object.keys(WCL_MODES)).toEqual(['blitz', 'league', 'endless']);
    expect(WCL_MODES.blitz.maxBalls).toBe(12);
    expect(WCL_MODES.blitz.maxWickets).toBe(2);
    expect(WCL_MODES.endless.maxBalls).toBeNull();
    expect(WCL_MODES.endless.maxWickets).toBe(3);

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

  it('classifies all 14 authentic cricket shots cleanly', () => {
    expect(classifyCricketShot({ directionDeg: 35, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Cover Drive');
    expect(classifyCricketShot({ directionDeg: 0, loft: false, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Straight Drive');
    expect(classifyCricketShot({ directionDeg: -24, loft: false, pitchLength: 'full', timingGrade: 'good' })).toBe('On Drive');
    expect(classifyCricketShot({ directionDeg: -52, loft: false, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Flick');
    expect(classifyCricketShot({ directionDeg: -30, loft: false, pitchLength: 'short', timingGrade: 'perfect' })).toBe('Pull Shot');
    expect(classifyCricketShot({ directionDeg: -40, loft: true, pitchLength: 'short', timingGrade: 'perfect' })).toBe('Hook Shot');
    expect(classifyCricketShot({ directionDeg: 35, loft: false, pitchLength: 'short', timingGrade: 'good' })).toBe('Square Cut');
    expect(classifyCricketShot({ directionDeg: 62, loft: false, pitchLength: 'short', timingGrade: 'good' })).toBe('Late Cut');
    expect(classifyCricketShot({ directionDeg: 60, loft: false, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Late Cut');
    expect(classifyCricketShot({ directionDeg: 58, loft: false, pitchLength: 'good', timingGrade: 'late' })).toBe('Late Cut');
    expect(classifyCricketShot({ directionDeg: 4, loft: true, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Lofted Straight Drive');
    expect(classifyCricketShot({ directionDeg: 38, loft: true, pitchLength: 'full', timingGrade: 'perfect' })).toBe('Inside-Out Loft');
    expect(classifyCricketShot({ directionDeg: -45, loft: true, pitchLength: 'good', timingGrade: 'perfect' })).toBe('Slog Sweep');
    expect(classifyCricketShot({ directionDeg: -10, loft: true, pitchLength: 'yorker', timingGrade: 'perfect' })).toBe('Helicopter Shot');
    expect(classifyCricketShot({ directionDeg: 0, loft: false, pitchLength: 'good', timingGrade: 'early' })).toBe('Defensive Push');
    expect(classifyCricketShot({ directionDeg: 4, loft: false, pitchLength: 'short', timingGrade: 'good' })).toBe('Defensive Push');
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

    // Swinging during 'ready' updates aim/loft without wasting the swing
    const earlyTap = triggerBatSwing(a, { directionDeg: -22, loft: true, timestamp: 100 });
    expect(earlyTap.bat.hasSwungThisBall).toBe(false);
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
    let state = createCricketMatchState({ mode: 'endless', teamId: 'ind', seed: 101 });
    for (let i = 0; i < 60; i += 1) {
      state = prepareNextDelivery({ ...state, ballsBowled: i });
      stylesSeen.add(state.delivery.bowlerStyle);
      if (state.delivery.isGoogly) sawGoogly = true;
    }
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
      maxSteps: 300,
      rng: () => 0.95,
    });
    expect(play.events.some((e) => e.type === 'boundary_4')).toBe(true);
    expect(play.state.runs).toBe(4);
    expect(play.state.fours).toBe(1);
    expect(play.state.overHistory).toEqual(['4']);
    expect(play.state.lastShot.isBoundary4).toBe(true);
    expect(play.state.ball.hasBouncedInPlay).toBe(true);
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
    expect(dotPlay.state.lastShot.shotName).toBe('Defensive Push');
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
      rng: () => 0.25,
    });
    expect(runPlay.state.runs).toBeGreaterThanOrEqual(1);
    expect(runPlay.state.runs).toBeLessThanOrEqual(3);
    expect(runPlay.events.some((e) => e.type === 'runs_scored')).toBe(true);
  });

  it('handles bat edges, mistimed loft skiers caught by fielders, and clean bat_miss', () => {
    // 1. Bat miss (swing > 240ms too early)
    const sMiss = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 20 });
    let { state } = advanceToFlight(sMiss);
    state = triggerBatSwing(state, { directionDeg: 20, loft: false });
    expect(state.bat.timingGrade).toBe('miss');
    const missStep = stepCricketSimulation(state, 0.02);
    expect(missStep.events.some((e) => e.type === 'bat_miss')).toBe(true);

    // Let bat animation complete
    const animDone = stepUntil(missStep.state, (s) => !s.bat.isSwinging, { dt: 0.02, maxSteps: 40 });
    expect(animDone.state.bat.swingProgress).toBe(1);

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

    // 3. Caught out on a skier right to a fielder
    const catchBase = createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 22 });
    const forcedInPlay = {
      ...catchBase,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 0.35,
      ball: {
        ...catchBase.ball,
        x: catchBase.fielders[2].x + 0.4,
        y: 1.5,
        z: catchBase.fielders[2].z + 0.4,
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
    const caughtRes = stepCricketSimulation(forcedInPlay, 0.02);
    expect(caughtRes.events.some((e) => e.type === 'wicket_caught')).toBe(true);
    expect(caughtRes.state.phase).toBe('ball_result');
    expect(caughtRes.state.wickets).toBe(1);
    expect(caughtRes.state.lastShot).toMatchObject({
      isWicket: true,
      dismissalType: 'caught',
      caughtBy: 'Cover',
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

    // Verify 0.55x slow-mo stump debris stepping during bowled dramatic beat (1.15s)
    const slowMoStep = stepCricketSimulation(bowledRes.state, 0.04);
    const bailBefore = bowledRes.state.stumpDebris.find((p) => p.id === 'off_bail');
    const bailAfter = slowMoStep.state.stumpDebris.find((p) => p.id === 'off_bail');
    expect(bailAfter.z - bailBefore.z).toBeCloseTo(bailBefore.vz * 0.04 * 0.55, 3);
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
      maxSteps: 60,
    });
    expect(groundedDebris.state.phase).toBe('ready');
    expect(groundedDebris.state.stumpDebris.every((p) => !p.hit)).toBe(true);

    // 2. LBW dismissal in front of stumps once past late-Good grace window
    let { state: lbwState } = advanceToFlight(base);
    lbwState = {
      ...lbwState,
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
        z: 12.4,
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

  it('supports World League stage progression, target win, championship win, and innings_over (all_out & overs_complete)', () => {
    const leagueStart = createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 0, seed: 321 });
    expect(leagueStart.leagueStage.name).toBe('Qualifier');
    expect(leagueStart.targetRuns).toBe(18);
    expect(leagueStart.runsNeeded).toBe(18);

    // Reach targetRuns -> stage_won
    const almostWon = {
      ...leagueStart,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC - 0.01,
      runs: 18,
      score: 18,
      ballsBowled: 4,
    };
    const winRes = stepCricketSimulation(almostWon, 0.02);
    expect(winRes.state.phase).toBe('stage_won');
    expect(winRes.state.status).toBe('stage_won');
    expect(winRes.events.some((e) => e.type === 'stage_won' && !e.isChampionshipWon)).toBe(true);
    // Stepping finished stage_won is a clean no-op
    expect(stepCricketSimulation(winRes.state, 0.02)).toEqual({ state: winRes.state, events: [] });
    expect(prepareNextDelivery(winRes.state)).toBe(winRes.state);

    // Advance to Quarter-Final carrying score
    const qf = advanceLeagueStage(winRes.state, makeSequenceRng([0.3, 0.4, 0.5, 0.6]));
    expect(qf.stageIndex).toBe(1);
    expect(qf.leagueStage.name).toBe('Quarter-Final');
    expect(qf.score).toBe(18);
    expect(qf.runs).toBe(0);
    expect(qf.targetRuns).toBe(24);
    expect(qf.opponentTeam.id).not.toBe('ind');

    // Final stage (index 4) cannot advance further & non-league advance returns same state
    const cup = createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 4, carryScore: 95 });
    expect(advanceLeagueStage(cup)).toBe(cup);
    const blitz = createCricketMatchState({ mode: 'blitz' });
    expect(advanceLeagueStage(blitz)).toBe(blitz);
    expect(advanceLeagueStage(null)).toBeNull();

    // All out triggers innings_over with reason 'all_out'
    const allOutPending = {
      ...blitz,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC,
      wickets: blitz.maxWickets,
      ballsBowled: 5,
      runs: 14,
      score: 14,
    };
    const allOutRes = stepCricketSimulation(allOutPending, 0.02);
    expect(allOutRes.state.phase).toBe('innings_over');
    expect(allOutRes.state.inningsOverReason).toBe('all_out');
    expect(allOutRes.events.some((e) => e.type === 'innings_over' && e.reason === 'all_out')).toBe(true);

    // Overs complete triggers innings_over with reason 'overs_complete'
    const oversDone = {
      ...blitz,
      phase: 'ball_result',
      phaseTimerSec: BALL_RESULT_DURATION_SEC,
      wickets: 1,
      ballsBowled: blitz.maxBalls,
      runs: 38,
      score: 38,
    };
    const oversRes = stepCricketSimulation(oversDone, 0.02);
    expect(oversRes.state.phase).toBe('innings_over');
    expect(oversRes.state.inningsOverReason).toBe('overs_complete');
  });

  it('emits milestone events (25/50/100) and switches fielders to boundary_guard on hot streaks', () => {
    const endless = createCricketMatchState({ mode: 'endless', teamId: 'rsa', seed: 99 });
    // Put runs at 22 and cross 25 with a boundary_4
    const near25 = {
      ...endless,
      phase: 'ball_in_play',
      runs: 22,
      score: 22,
      streakBoundaries: 2,
      ballInPlayElapsedSec: 1.0,
      ball: {
        ...endless.ball,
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

    // Next delivery shifts fielders to boundary_guard because streak >= 2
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
      ball: { ...state.ball, z: BAT_CONTACT_Z, y: 0.35 },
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
      ball: { ...s2.ball, z: BAT_CONTACT_Z, y: 0.35 },
    };
    s2 = triggerBatSwing(s2, { directionDeg: 35, loft: true });
    const skier = stepCricketSimulation(s2, 0.01, () => 0.5);
    expect(skier.state.activeShotContext.shotName).toBe('Inside-Out Loft');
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
      ball: { ...s3.ball, z: BAT_CONTACT_Z, y: 1.05 },
    };
    s3 = triggerBatSwing(s3, { directionDeg: -32, loft: false });
    const pull = stepCricketSimulation(s3, 0.01, () => 0.5);
    expect(pull.state.activeShotContext.shotName).toBe('Pull Shot');

    // Force gentle grass roll stopping cleanly (< 1.35 m/s) in outfield far from fielders
    const rolling = {
      ...base,
      phase: 'ball_in_play',
      ballInPlayElapsedSec: 1.2,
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
    const stopped = stepCricketSimulation(rolling, 0.02);
    expect(stopped.state.phase).toBe('ball_result');
    expect(stopped.state.runs).toBe(1);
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
      ball: { ...s4.ball, z: BAT_CONTACT_Z, y: 0.65 },
    };
    s4 = triggerBatSwing(s4, { directionDeg: 28, loft: true });
    const goodLoft = stepCricketSimulation(s4, 0.01, () => 0.5);
    expect(goodLoft.state.activeShotContext.timingGrade).toBe('good');
    expect(goodLoft.state.activeShotContext.shotName).toBe('Inside-Out Loft');

    let { state: s5 } = advanceToFlight(base);
    s5 = {
      ...s5,
      delivery: {
        ...s5.delivery,
        pitchSpot: { x: -0.2, z: 4.5, length: 'full', line: 'leg' },
        hasBounced: true,
        flightElapsedSec: s5.delivery.optimalContactTimeSec - 0.19,
      },
      ball: { ...s5.ball, z: BAT_CONTACT_Z, y: 0.55 },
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
    // 1. All 7 shotStyle mappings
    expect(getShotStyle('Cover Drive')).toBe('drive');
    expect(getShotStyle('Straight Drive')).toBe('drive');
    expect(getShotStyle('On Drive')).toBe('drive');
    expect(getShotStyle('Pull Shot')).toBe('pull');
    expect(getShotStyle('Hook Shot')).toBe('pull');
    expect(getShotStyle('Square Cut')).toBe('cut');
    expect(getShotStyle('Late Cut')).toBe('cut');
    expect(getShotStyle('Lofted Straight Drive')).toBe('loft');
    expect(getShotStyle('Inside-Out Loft')).toBe('loft');
    expect(getShotStyle('Slog Sweep')).toBe('loft');
    expect(getShotStyle('Helicopter Shot')).toBe('helicopter');
    expect(getShotStyle('Flick')).toBe('flick');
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
    let { state: ball6 } = advanceToFlight({ ...skippedToNext.state, ballsBowled: 5 });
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
      ball: { ...flightBase.ball, z: BAT_CONTACT_Z, y: 0.55 },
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
        ball: { ...stdFlight.ball, z: BAT_CONTACT_Z, y: 0.55 },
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
        ball: { ...stdFlight.ball, z: BAT_CONTACT_Z, y: 0.55 },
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
        let s = createCricketMatchState({ mode: 'endless', teamId: 'ind', seed: 1200 + i * 19 });
        if (streakBoundaries >= 2) {
          s = prepareNextDelivery({ ...s, streakBoundaries });
        }
        s = advanceToFlight(s).state;
        const targetT = s.delivery.optimalContactTimeSec + deltaSec;
        const dir = dirs[i % dirs.length];
        let swung = false;
        for (let k = 0; k < 900; k += 1) {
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
    expect(lateGood.lbwPct).toBe(0);
    expect(lateGood.bowledPct).toBe(0);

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
  });
});
