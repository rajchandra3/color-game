import { describe, it, expect } from 'vitest';
import {
  WCL_BOWLING_DELIVERIES,
  WCL_BOWLER_CELEBRATIONS,
  BALL_RESULT_FOUR_DURATION_SEC,
  BALL_RESULT_SIX_DURATION_SEC,
  BATTER_WALK_IN_DURATION_SEC,
  OVER_BREAK_DURATION_SEC,
  WICKET_BALL_RESULT_DURATION_SEC,
  WICKET_LIVE_CELEBRATION_DURATION_SEC,
  WICKET_REPLAY_WIPE_DURATION_SEC,
  WICKET_DELIVERY_REPLAY_DURATION_SEC,
  WICKET_LIVE_WIPE_DURATION_SEC,
  PRE_BOWL_FIELDER_HOME_TOLERANCE_M,
  computeBowlingWicketReplayPlayback,
  evaluateBowlingFieldReadiness,
  getDeliveriesForBowlerStyle,
  createBowlingInningsState,
  selectUserBowler,
  setBowlingAim,
  setBowlingDeliveryType,
  startBowlingMeter,
  releaseBowlingDelivery,
  stepBowlingSimulation,
  skipBowlingBallResult,
  bankBowlingPot,
  spendBowlingEnergy,
  selectBowlingTacticalPerk,
  createInstantBowlingRematchState,
} from '../services/games/worldCricketBowlingEngine.js';
import { getDefaultPlayingXI } from '../services/games/worldCricketSquads.js';

function makeQueuedRng(values, fallback = 0.5) {
  let idx = 0;
  return () => {
    if (idx < values.length) {
      const v = values[idx];
      idx += 1;
      return v;
    }
    return fallback;
  };
}

function advanceUntilPhase(state, targetPhase, maxSteps = 400, dt = 0.05, rng = undefined) {
  let curr = state;
  const collectedEvents = [];
  for (let i = 0; i < maxSteps; i += 1) {
    if (curr.phase === targetPhase || curr.status !== 'playing') {
      return { state: curr, events: collectedEvents, steps: i };
    }
    const res = stepBowlingSimulation(curr, dt, rng);
    curr = res.state;
    if (res.events.length > 0) collectedEvents.push(...res.events);
  }
  return { state: curr, events: collectedEvents, steps: maxSteps };
}

function bowlFullBall(state, { meterPos = 0.5, rng } = {}) {
  let curr = startBowlingMeter(state);
  curr = {
    ...curr,
    bowlingControl: {
      ...curr.bowlingControl,
      meterPos,
    },
  };
  curr = releaseBowlingDelivery(curr, rng);
  const allEvents = [];
  for (let i = 0; i < 400; i += 1) {
    if (curr.phase === 'ball_result' || curr.status !== 'playing') break;
    const res = stepBowlingSimulation(curr, 0.05, rng);
    curr = res.state;
    if (res.events.length > 0) allEvents.push(...res.events);
  }
  return { state: curr, events: allEvents };
}

describe('worldCricketBowlingEngine', () => {
  describe('WCL_BOWLING_DELIVERIES & getDeliveriesForBowlerStyle', () => {
    it('exports frozen delivery maps for pace/swing and spin styles', () => {
      expect(Object.isFrozen(WCL_BOWLING_DELIVERIES)).toBe(true);
      expect(Object.isFrozen(WCL_BOWLING_DELIVERIES.pace)).toBe(true);
      expect(Object.isFrozen(WCL_BOWLING_DELIVERIES.spin)).toBe(true);

      const pace = getDeliveriesForBowlerStyle('express');
      const swing = getDeliveriesForBowlerStyle('swing');
      const defPace = getDeliveriesForBowlerStyle();
      expect(pace).toBe(swing);
      expect(pace).toBe(defPace);
      expect(pace.map((d) => d.id)).toEqual([
        'yorker',
        'bouncer',
        'outswinger',
        'inswinger',
        'slower_ball',
      ]);
      expect(pace.find((d) => d.id === 'yorker')).toMatchObject({ label: 'Yorker', defaultZ: 7.9, speedMult: 1.04 });
      expect(pace.find((d) => d.id === 'bouncer')).toMatchObject({ label: 'Bouncer', defaultZ: 1.6, speedMult: 1.02 });
      expect(pace.find((d) => d.id === 'outswinger')).toMatchObject({ label: 'Outswing', defaultZ: 4.8, swingDir: 1 });
      expect(pace.find((d) => d.id === 'inswinger')).toMatchObject({ label: 'Inswing', defaultZ: 4.8, swingDir: -1 });
      expect(pace.find((d) => d.id === 'slower_ball')).toMatchObject({ label: 'Slower Ball', defaultZ: 4.2, speedMult: 0.78 });

      const offSpin = getDeliveriesForBowlerStyle('off_spin');
      const legSpin = getDeliveriesForBowlerStyle('leg_spin');
      expect(offSpin).toBe(legSpin);
      expect(offSpin.map((d) => d.id)).toEqual([
        'stock_spin',
        'googly',
        'arm_ball',
        'flighted',
        'yorker',
      ]);
      expect(offSpin.find((d) => d.id === 'stock_spin')).toMatchObject({ label: 'Stock Spin', defaultZ: 5.4 });
      expect(offSpin.find((d) => d.id === 'googly')).toMatchObject({ label: 'Googly', defaultZ: 5.2, flipTurn: true });
      expect(offSpin.find((d) => d.id === 'arm_ball')).toMatchObject({ label: 'Arm Ball', defaultZ: 5.6, speedMult: 1.08 });
      expect(offSpin.find((d) => d.id === 'flighted')).toMatchObject({ label: 'Flighted', defaultZ: 6.2, speedMult: 0.90 });
      expect(offSpin.find((d) => d.id === 'yorker')).toMatchObject({ label: 'Flat Yorker', defaultZ: 7.8, speedMult: 1.05 });
    });
  });

  describe('createBowlingInningsState', () => {
    it('initializes a 3D-scene-compatible bowling innings with top bowler, 11 available bowlers, and AI scorecard', () => {
      const state = createBowlingInningsState({
        overs: 2,
        pitchId: 'green',
        mode: 'blitz',
        difficulty: 'medium',
        targetToDefend: 24,
        seed: 2026,
      });

      expect(state.isUserBowling).toBe(true);
      expect(state.status).toBe('playing');
      expect(state.phase).toBe('bowling_aim');
      expect(state.oversLimit).toBe(2);
      expect(state.maxBalls).toBe(12);
      expect(state.maxWickets).toBe(3);
      expect(state.runs).toBe(0);
      expect(state.wickets).toBe(0);
      expect(state.ballsBowled).toBe(0);
      expect(state.oversText).toBe('0.0');
      expect(state.targetRuns).toBe(24);
      expect(state.pitchId).toBe('green');
      expect(state.pitchConfig.id).toBe('green');
      expect(state.playerTeam.id).toBe('ind');
      expect(state.opponentTeam.id).toBe('aus');

      // Top bowler from India XI by bowling.overall is Jasprit Bumrah (95)
      expect(state.activeBowler.playerId).toBe('ind_jasprit_bumrah');
      expect(state.availableBowlers).toHaveLength(11);
      expect(state.bowlingCard).toHaveLength(11);
      expect(state.aiScorecard).toHaveLength(11);
      expect(state.activeBatter.id).toBe('aus_david_warner');
      expect(state.activeBatter.handedness).toBe('LHB');
      expect(state.activeBatterHandedness).toBe('LHB');
      expect(state.nonStriker.id).toBe('aus_aaron_finch');

      expect(state.bowlingControl).toMatchObject({
        aimX: 0.14,
        aimZ: 5.2,
        deliveryTypeId: 'outswinger',
        meterActive: false,
        meterPos: 0,
        meterDir: 1,
        sweetSpotCenter: 0.5,
        releaseQuality: null,
      });
      expect(state.bowlingControl.sweetSpotHalfWidth).toBeGreaterThanOrEqual(0.18);
      expect(state.bowlingControl.sweetSpotHalfWidth).toBeLessThanOrEqual(0.19);
      expect(state.fielders).toHaveLength(9);
      expect(state.stumpDebris).toHaveLength(5);
      expect(state.keeper.homeZ).toBe(13.1);
      expect(state.commentary).not.toContain('!');
    });

    it('handles custom teams, string team ids, fallback defaults, full-match null target, and custom rng', () => {
      const customPlayer = { id: 'aus', code: 'AUS', name: 'Australia' };
      const state = createBowlingInningsState({
        playerTeam: customPlayer,
        opponentTeam: 'eng',
        userXI: getDefaultPlayingXI('aus'),
        opponentXI: getDefaultPlayingXI('eng'),
        overs: 5,
        pitchId: 'dusty',
        difficulty: 'unknown_diff',
        targetToDefend: null,
        rng: () => 0.42,
      });

      expect(state.playerTeam.id).toBe('aus');
      expect(state.opponentTeam.id).toBe('eng');
      expect(state.maxBalls).toBe(30);
      expect(state.maxWickets).toBe(5);
      expect(state.targetRuns).toBeNull();
      expect(state.difficulty).toBe('medium');
      expect(state.activeBatterHandedness).toBe('RHB');
      expect(state.commentary).toContain('opens the attack');
      expect(state.commentary).not.toContain('!');

      // Default no-arg call + string playerTeam='aus' fallback opponent becomes 'ind'
      const defState = createBowlingInningsState();
      expect(defState.playerTeam.id).toBe('ind');
      const ausOnly = createBowlingInningsState({ playerTeam: 'aus' });
      expect(ausOnly.opponentTeam.id).toBe('ind');
    });
  });

  describe('selectUserBowler — specialist bowler vs specialist batter', () => {
    it('gives specialist bowlers much wider control sweetSpot and higher pace than specialist batters like Kohli', () => {
      const base = createBowlingInningsState({
        playerTeam: 'ind',
        opponentTeam: 'aus',
        overs: 2,
        pitchId: 'balanced',
      });

      // Bumrah (control 96, pace 93)
      const bumrahHalfW = base.bowlingControl.sweetSpotHalfWidth;
      const bumrahStart = releaseBowlingDelivery(
        { ...startBowlingMeter(base), bowlingControl: { ...startBowlingMeter(base).bowlingControl, meterPos: 0.5 } },
        () => 0.5,
      );

      // Switch to Virat Kohli (BAT: control 34, pace 38)
      const kohliState = selectUserBowler(base, 'ind_virat_kohli');
      expect(kohliState.activeBowler.playerId).toBe('ind_virat_kohli');
      const kohliHalfW = kohliState.bowlingControl.sweetSpotHalfWidth;
      expect(kohliHalfW).toBeGreaterThanOrEqual(0.08);
      expect(kohliHalfW).toBeLessThan(0.12);
      expect(bumrahHalfW).toBeGreaterThan(kohliHalfW + 0.07);

      const kohliMeter = startBowlingMeter(kohliState);
      const kohliRelease = releaseBowlingDelivery(
        { ...kohliMeter, bowlingControl: { ...kohliMeter.bowlingControl, meterPos: 0.5 } },
        () => 0.5,
      );
      expect(bumrahStart.delivery.speedKmh).toBeGreaterThan(kohliRelease.delivery.speedKmh + 25);

      // Switch to Ashwin (spin) updates deliveryTypeId to stock_spin & moves keeper up
      const ashwinState = selectUserBowler(base, 'ind_ravichandran_ashwin');
      expect(ashwinState.activeBowler.playerId).toBe('ind_ravichandran_ashwin');
      expect(ashwinState.bowlingControl.deliveryTypeId).toBe('stock_spin');
      expect(ashwinState.bowlingControl.aimZ).toBe(5.4);
      expect(ashwinState.keeper.homeZ).toBe(11.55);

      // Switch from Ashwin to Jadeja (both spin) preserves compatible deliveryTypeId & aimZ
      const ashwinGoogly = setBowlingDeliveryType(ashwinState, 'googly');
      const jadejaState = selectUserBowler(ashwinGoogly, 'ind_ravindra_jadeja');
      expect(jadejaState.activeBowler.playerId).toBe('ind_ravindra_jadeja');
      expect(jadejaState.bowlingControl.deliveryTypeId).toBe('googly');
      expect(jadejaState.bowlingControl.aimZ).toBe(5.2);
    });

    it('rejects invalid bowler switches (unknown id, same bowler, mid-over, wrong phase, null state)', () => {
      const base = createBowlingInningsState({ overs: 2 });
      expect(selectUserBowler(null, 'ind_virat_kohli')).toBeNull();
      expect(selectUserBowler(base, 'does_not_exist')).toBe(base);
      expect(selectUserBowler(base, base.activeBowler.playerId)).toBe(base);

      const inMeter = startBowlingMeter(base);
      expect(selectUserBowler(inMeter, 'ind_virat_kohli')).toBe(inMeter);

      // After 1 ball (mid-over), bowler switch is blocked
      const after1 = bowlFullBall(base, { meterPos: 0.5, rng: () => 0.5 }).state;
      const aim2 = skipBowlingBallResult(after1).state;
      expect(aim2.ballsBowled).toBe(1);
      expect(selectUserBowler(aim2, 'ind_virat_kohli')).toBe(aim2);
    });
  });

  describe('setBowlingAim & setBowlingDeliveryType', () => {
    it('clamps aimX to [-0.65, +0.65] and aimZ to [1.2, 8.2] and preserves values on NaN', () => {
      const base = createBowlingInningsState();
      const clampedHigh = setBowlingAim(base, 2.5, 14.0);
      expect(clampedHigh.bowlingControl.aimX).toBe(0.65);
      expect(clampedHigh.bowlingControl.aimZ).toBe(8.2);

      const clampedLow = setBowlingAim(base, -4.0, -2.0);
      expect(clampedLow.bowlingControl.aimX).toBe(-0.65);
      expect(clampedLow.bowlingControl.aimZ).toBe(1.2);

      const fallback = setBowlingAim(clampedLow, NaN, undefined);
      expect(fallback.bowlingControl.aimX).toBe(-0.65);
      expect(fallback.bowlingControl.aimZ).toBe(1.2);

      expect(setBowlingAim(null, 0, 5)).toBeNull();
      const meter = startBowlingMeter(base);
      expect(setBowlingAim(meter, 0.2, 5.0)).toBe(meter);
    });

    it('sets delivery type & defaults aimZ smoothly for pace and spin deliveries', () => {
      const base = createBowlingInningsState();
      const yorker = setBowlingDeliveryType(base, 'yorker');
      expect(yorker.bowlingControl.deliveryTypeId).toBe('yorker');
      expect(yorker.bowlingControl.aimZ).toBe(7.9);

      const bouncer = setBowlingDeliveryType(base, 'bouncer');
      expect(bouncer.bowlingControl.deliveryTypeId).toBe('bouncer');
      expect(bouncer.bowlingControl.aimZ).toBe(1.6);

      const slower = setBowlingDeliveryType(base, 'slower_ball');
      expect(slower.bowlingControl.deliveryTypeId).toBe('slower_ball');
      expect(slower.bowlingControl.aimZ).toBe(4.2);

      // Invalid delivery for pace bowler returns same state
      expect(setBowlingDeliveryType(base, 'googly')).toBe(base);
      expect(setBowlingDeliveryType(null, 'yorker')).toBeNull();

      // Spin bowler deliveries
      const spinner = selectUserBowler(base, 'ind_ravichandran_ashwin');
      const flighted = setBowlingDeliveryType(spinner, 'flighted');
      expect(flighted.bowlingControl.deliveryTypeId).toBe('flighted');
      expect(flighted.bowlingControl.aimZ).toBe(6.2);

      const armBall = setBowlingDeliveryType(spinner, 'arm_ball');
      expect(armBall.bowlingControl.aimZ).toBe(5.6);

      const inMeter = startBowlingMeter(spinner);
      expect(setBowlingDeliveryType(inMeter, 'googly')).toBe(inMeter);
    });
  });

  describe('bowling meter sweep & release quality tiers', () => {
    it('oscillates meterPos 0 <-> 1, sweeps faster on Hard than Easy, and classifies perfect/good/loose releases', () => {
      const easy = startBowlingMeter(createBowlingInningsState({ difficulty: 'easy' }));
      const medium = startBowlingMeter(createBowlingInningsState({ difficulty: 'medium' }));
      const hard = startBowlingMeter(createBowlingInningsState({ difficulty: 'hard' }));

      const e1 = stepBowlingSimulation(easy, 0.1).state;
      const m1 = stepBowlingSimulation(medium, 0.1).state;
      const h1 = stepBowlingSimulation(hard, 0.1).state;

      expect(h1.bowlingControl.meterPos).toBeGreaterThan(m1.bowlingControl.meterPos);
      expect(m1.bowlingControl.meterPos).toBeGreaterThan(e1.bowlingControl.meterPos);

      // Step enough to bounce off upper bound (1.0) and lower bound (0.0)
      let osc = medium;
      let hitTop = false;
      let hitBottom = false;
      for (let i = 0; i < 40; i += 1) {
        const prevDir = osc.bowlingControl.meterDir;
        osc = stepBowlingSimulation(osc, 0.05).state;
        if (prevDir === 1 && osc.bowlingControl.meterDir === -1) hitTop = true;
        if (prevDir === -1 && osc.bowlingControl.meterDir === 1) hitBottom = true;
        expect(osc.bowlingControl.meterPos).toBeGreaterThanOrEqual(0);
        expect(osc.bowlingControl.meterPos).toBeLessThanOrEqual(1);
      }
      expect(hitTop).toBe(true);
      expect(hitBottom).toBe(true);

      // Guard invalid phase calls
      expect(startBowlingMeter(null)).toBeNull();
      expect(startBowlingMeter(medium)).toBe(medium);
      expect(releaseBowlingDelivery(null)).toBeNull();
      expect(releaseBowlingDelivery(createBowlingInningsState())).toHaveProperty('phase', 'bowling_aim');

      // Test all 3 release quality tiers on Bumrah (sweetSpotHalfWidth ~ 0.187)
      const hw = medium.bowlingControl.sweetSpotHalfWidth;
      const perfectRel = releaseBowlingDelivery(
        { ...medium, bowlingControl: { ...medium.bowlingControl, meterPos: 0.5 } },
        () => 0.5,
      );
      expect(perfectRel.bowlingControl.releaseQuality).toBe('perfect');
      expect(perfectRel.phase).toBe('runup');

      const goodRel = releaseBowlingDelivery(
        { ...medium, bowlingControl: { ...medium.bowlingControl, meterPos: 0.5 + hw * 1.4 } },
        () => 0.5,
      );
      expect(goodRel.bowlingControl.releaseQuality).toBe('good');

      const looseRel = releaseBowlingDelivery(
        { ...medium, bowlingControl: { ...medium.bowlingControl, meterPos: 0.02 } },
        () => 0.5,
      );
      expect(looseRel.bowlingControl.releaseQuality).toBe('loose');
      expect(perfectRel.delivery.speedKmh).toBeGreaterThan(looseRel.delivery.speedKmh);
    });

    it('produces authentic swing, spin, googly flipTurn, and slower_ball physics', () => {
      const base = createBowlingInningsState({ playerTeam: 'aus', opponentTeam: 'ind', pitchId: 'dusty' });
      // Zampa is leg_spin
      const zampa = selectUserBowler(base, 'aus_adam_zampa');
      const stockRel = releaseBowlingDelivery(
        { ...startBowlingMeter(setBowlingDeliveryType(zampa, 'stock_spin')), bowlingControl: { ...zampa.bowlingControl, deliveryTypeId: 'stock_spin', meterPos: 0.5, meterActive: true } },
        () => 0.5,
      );
      const googlyRel = releaseBowlingDelivery(
        { ...startBowlingMeter(setBowlingDeliveryType(zampa, 'googly')), bowlingControl: { ...zampa.bowlingControl, deliveryTypeId: 'googly', meterPos: 0.5, meterActive: true } },
        () => 0.5,
      );
      expect(stockRel.delivery.isSpin).toBe(true);
      expect(googlyRel.delivery.isGoogly).toBe(true);
      expect(googlyRel.delivery.spinDir).toBe(-stockRel.delivery.spinDir);

      // Swing bowler (Hazlewood) outswing vs inswing + slower_ball
      const hazel = selectUserBowler(base, 'aus_josh_hazlewood');
      const outRel = releaseBowlingDelivery(
        { ...startBowlingMeter(setBowlingDeliveryType(hazel, 'outswinger')), bowlingControl: { ...hazel.bowlingControl, deliveryTypeId: 'outswinger', meterPos: 0.5, meterActive: true } },
        () => 0.5,
      );
      const inRel = releaseBowlingDelivery(
        { ...startBowlingMeter(setBowlingDeliveryType(hazel, 'inswinger')), bowlingControl: { ...hazel.bowlingControl, deliveryTypeId: 'inswinger', meterPos: 0.5, meterActive: true } },
        () => 0.5,
      );
      const slowRel = releaseBowlingDelivery(
        { ...startBowlingMeter(setBowlingDeliveryType(hazel, 'slower_ball')), bowlingControl: { ...hazel.bowlingControl, deliveryTypeId: 'slower_ball', meterPos: 0.5, meterActive: true } },
        () => 0.5,
      );
      expect(outRel.delivery.axSwing).toBeGreaterThan(0);
      expect(inRel.delivery.axSwing).toBeLessThan(0);
      expect(slowRel.delivery.speedKmh).toBeLessThan(outRel.delivery.speedKmh * 0.85);

      // Swing bowler bowling yorker gets natural swing direction from pitchX sign
      const leftYorker = setBowlingAim(setBowlingDeliveryType(hazel, 'yorker'), -0.2, 7.9);
      const lyRel = releaseBowlingDelivery(
        { ...startBowlingMeter(leftYorker), bowlingControl: { ...leftYorker.bowlingControl, meterPos: 0.5, meterActive: true } },
        () => 0.5,
      );
      expect(lyRel.delivery.swingDir).toBe(-1);
    });
  });

  describe('full ball lifecycle, AI wickets, runs, strike rotation & skip', () => {
    it('walks cleanly through bowling_aim -> bowling_meter -> runup -> flight -> ball_in_play -> ball_result -> bowling_aim', () => {
      const s0 = createBowlingInningsState({ overs: 2, targetToDefend: 40 });
      expect(s0.phase).toBe('bowling_aim');

      // Stepping during bowling_aim advances timer smoothly
      const aimTick = stepBowlingSimulation(s0, 0.05);
      expect(aimTick.state.phase).toBe('bowling_aim');
      expect(aimTick.state.phaseTimerSec).toBe(0.05);

      // Zero/invalid dt or null state is a no-op
      expect(stepBowlingSimulation(null, 0.05).state).toBeNull();
      expect(stepBowlingSimulation(s0, 0).state).toBe(s0);

      const sMeter = startBowlingMeter(s0);
      expect(sMeter.phase).toBe('bowling_meter');

      const sMeterMoved = stepBowlingSimulation(sMeter, 0.05).state;
      const sRunup = releaseBowlingDelivery(
        { ...sMeterMoved, bowlingControl: { ...sMeterMoved.bowlingControl, meterPos: 0.5 } },
        () => 0.5,
      );
      expect(sRunup.phase).toBe('runup');

      const { state: sFlight, events: runupEvents } = advanceUntilPhase(sRunup, 'flight', 40, 0.05);
      expect(sFlight.phase).toBe('flight');
      expect(runupEvents.some((e) => e.type === 'bowler_release')).toBe(true);

      const { state: sInPlay, events: flightEvents } = advanceUntilPhase(sFlight, 'ball_in_play', 60, 0.05);
      expect(sInPlay.phase).toBe('ball_in_play');
      expect(flightEvents.some((e) => e.type === 'pitch_bounce')).toBe(true);
      expect(sInPlay.ball.z).toBe(8.4);

      const { state: sResult } = advanceUntilPhase(sInPlay, 'ball_result', 80, 0.05);
      expect(sResult.phase).toBe('ball_result');
      expect(sResult.ballsBowled).toBe(1);
      expect(sResult.oversText).toBe('0.1');
      expect(sResult.lastShot).not.toBeNull();
      expect(sResult.commentary).not.toContain('!');

      // Auto-advance from ball_result back to bowling_aim
      const { state: sNextAim } = advanceUntilPhase(sResult, 'bowling_aim', 320, 0.05);
      expect(sNextAim.phase).toBe('bowling_aim');
      expect(sNextAim.bowlingControl.releaseQuality).toBeNull();

      // Skip helper no-ops when not in ball_result
      expect(skipBowlingBallResult(sNextAim).state).toBe(sNextAim);
      expect(skipBowlingBallResult(null).state).toBeNull();
    });

    it('resolves BOWLED (shattered stumps!), LBW, CAUGHT (standard & diving), and 0/1/2/3/4/6 runs with strike rotation', () => {
      // 1. BOWLED on middle-stump yorker
      let base = createBowlingInningsState({ overs: 2, targetToDefend: 60, pitchId: 'green' });
      base = setBowlingAim(setBowlingDeliveryType(base, 'yorker'), 0.0, 7.6);
      const bowledRes = bowlFullBall(base, {
        meterPos: 0.5,
        // jitterX=0.5, jitterZ=0.5, contact u=0.01 (wicket!), wRoll=0.1 (bowled!)
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.1]),
      });
      expect(bowledRes.state.wickets).toBe(1);
      expect(bowledRes.state.lastShot.isWicket).toBe(true);
      expect(bowledRes.state.lastShot.dismissalType).toBe('bowled');
      expect(bowledRes.events.some((e) => e.type === 'wicket_bowled')).toBe(true);
      expect(bowledRes.state.stumpDebris.some((p) => p.hit && p.zingLit)).toBe(true);
      expect(bowledRes.state.aiScorecard[0].status).toBe('out');
      expect(bowledRes.state.aiScorecard[0].dismissalText).toMatch(/^b /);
      expect(bowledRes.state.activeBatter.id).toBe(base.opponentXI[2].id);
      expect(bowledRes.state.fallOfWickets).toHaveLength(1);
      expect(bowledRes.state.commentary).toContain('stumps');

      // 2. LBW on full straight delivery
      const lbwBase = setBowlingAim(setBowlingDeliveryType(base, 'inswinger'), 0.02, 5.8);
      const lbwRes = bowlFullBall(lbwBase, {
        meterPos: 0.5,
        // jitterX=0.5, jitterZ=0.5, u=0.01 (wicket), wRoll=0.62 (lbw)
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.62]),
      });
      expect(lbwRes.state.lastShot.dismissalType).toBe('lbw');
      expect(lbwRes.events.some((e) => e.type === 'wicket_lbw')).toBe(true);
      expect(lbwRes.state.aiScorecard[0].dismissalText).toMatch(/^lbw b /);

      // 3. Diving CAUGHT outside off stump
      const catchBase = setBowlingAim(setBowlingDeliveryType(base, 'outswinger'), 0.36, 4.8);
      const diveCatchRes = bowlFullBall(catchBase, {
        meterPos: 0.5,
        // jitterX=0.5, jitterZ=0.5, u=0.01 (wicket), wRoll=0.9 (caught), catchRoll=0.1 (diving!), fielderIdx=0.3
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.9, 0.1, 0.3]),
      });
      expect(diveCatchRes.state.lastShot.dismissalType).toBe('caught');
      expect(diveCatchRes.state.lastShot.isDivingCatch).toBe(true);
      expect(diveCatchRes.events.some((e) => e.type === 'wicket_caught' && e.isDivingCatch)).toBe(true);
      expect(diveCatchRes.state.aiScorecard[0].dismissalText).toMatch(/^c .+ b /);
      expect(diveCatchRes.state.commentary).toContain('full-stretch');

      // 4. Standard (non-diving) CAUGHT
      const stdCatchRes = bowlFullBall(catchBase, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.9, 0.8, 0.2]),
      });
      expect(stdCatchRes.state.lastShot.dismissalType).toBe('caught');
      expect(stdCatchRes.state.lastShot.isDivingCatch).toBe(false);

      // 5. Dot ball (beaten & defensive push)
      const beatenDot = bowlFullBall(base, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.30, 0.5, 0.2]),
      });
      expect(beatenDot.state.lastShot.runs).toBe(0);
      expect(beatenDot.events.some((e) => e.type === 'keeper_take')).toBe(true);

      const defendDot = bowlFullBall(base, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.30, 0.5, 0.8]),
      });
      expect(defendDot.state.lastShot.runs).toBe(0);
      expect(defendDot.events.some((e) => e.type === 'dot_ball')).toBe(true);

      // 6. Single (odd run rotates AI strike!)
      const strikerBefore = base.activeBatter.id;
      const nonStrikerBefore = base.nonStriker.id;
      const singleRes = bowlFullBall(base, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.62, 0.7, 0.5]),
      });
      expect(singleRes.state.lastShot.runs).toBe(1);
      expect(singleRes.state.activeBatter.id).toBe(nonStrikerBefore);
      expect(singleRes.state.nonStriker.id).toBe(strikerBefore);
      expect(singleRes.state.partnership).toEqual({ runs: 1, balls: 1 });
      expect(singleRes.events.some((e) => e.type === 'runs_scored')).toBe(true);
      expect(singleRes.events.some((e) => e.type === 'fielder_pickup')).toBe(true);

      // 7. Boundary FOUR & MAXIMUM SIX (loose ball against strong batter)
      const looseBase = createBowlingInningsState({ overs: 2, targetToDefend: 60, pitchId: 'flat', difficulty: 'hard' });
      const fourRes = bowlFullBall(looseBase, {
        meterPos: 0.02,
        rng: makeQueuedRng([0.5, 0.5, 0.66, 0.8, 0.5]),
      });
      expect(fourRes.state.lastShot.runs).toBe(4);
      expect(fourRes.state.lastShot.isBoundary4).toBe(true);
      expect(fourRes.events.some((e) => e.type === 'boundary_4')).toBe(true);

      const sixRes = bowlFullBall(looseBase, {
        meterPos: 0.02,
        rng: makeQueuedRng([0.5, 0.5, 0.99, 0.2, 0.5]),
      });
      expect(sixRes.state.lastShot.runs).toBe(6);
      expect(sixRes.state.lastShot.isSix).toBe(true);
      expect(sixRes.events.some((e) => e.type === 'boundary_6')).toBe(true);
      expect(sixRes.state.drama.fireworksId).toBe(1);

      // skipBowlingBallResult fast-forwards ball_result cleanly with optional rng
      const skipped = skipBowlingBallResult(sixRes.state, () => 0.37).state;
      expect(skipped.phase).toBe('bowling_aim');
    });
  });

  describe('over completion, bowler switching between overs & innings endings', () => {
    it('completes an over, rotates strike, allows switching bowler between overs, and finishes Full Match 1st innings with targetSet', () => {
      let state = createBowlingInningsState({
        overs: 1,
        pitchId: 'balanced',
        targetToDefend: null, // Full Match bowling first
        seed: 777,
      });

      const initialBowlerId = state.activeBowler.playerId;
      for (let b = 0; b < 6; b += 1) {
        const res = bowlFullBall(state, { meterPos: 0.5, rng: () => 0.6 });
        state = res.state;
        if (b < 5) {
          expect(state.phase).toBe('ball_result');
          state = skipBowlingBallResult(state).state;
        }
      }

      expect(state.ballsBowled).toBe(6);
      expect(state.oversText).toBe('1.0');
      expect(state.status).toBe('innings_over');
      expect(state.inningsComplete).toBe(true);
      expect(state.inningsOverReason).toBe('overs_complete');
      expect(state.targetSet).toBe(state.runs + 1);
      expect(state.matchOutcome).toBeNull();
      expect(state.overHistory).toHaveLength(1);
      expect(state.bowlingCard.find((b) => b.playerId === initialBowlerId).oversText).toBe('1.0');
      expect(state.commentary).not.toContain('!');

      // Multi-over: between overs allows bowler selection
      let multi = createBowlingInningsState({ overs: 2, targetToDefend: 80, seed: 42 });
      for (let b = 0; b < 6; b += 1) {
        multi = bowlFullBall(multi, { meterPos: 0.5, rng: () => 0.55 }).state;
        multi = skipBowlingBallResult(multi).state;
      }
      expect(multi.ballsBowled).toBe(6);
      expect(multi.phase).toBe('bowling_aim');
      expect(multi.thisOverBalls).toEqual([]);
      expect(multi.canSwitchBowler).toBe(true);
      const switched = selectUserBowler(multi, 'ind_ravindra_jadeja');
      expect(switched.activeBowler.playerId).toBe('ind_ravindra_jadeja');
    });

    it('ends as victory (matchOutcome: won) when defending and bowling opponent all out or completing overs under target', () => {
      // All out defense victory (3 wickets in 2 overs)
      let defendAllOut = createBowlingInningsState({ overs: 2, targetToDefend: 20, pitchId: 'green' });
      defendAllOut = setBowlingAim(setBowlingDeliveryType(defendAllOut, 'yorker'), 0, 7.6);
      for (let w = 0; w < 3; w += 1) {
        defendAllOut = bowlFullBall(defendAllOut, {
          meterPos: 0.5,
          rng: makeQueuedRng([0.5, 0.5, 0.01, 0.1]),
        }).state;
        if (w < 2) {
          expect(defendAllOut.drama.hatTrickBall).toBe(w === 1);
          defendAllOut = skipBowlingBallResult(defendAllOut).state;
        }
      }
      expect(defendAllOut.status).toBe('victory');
      expect(defendAllOut.matchOutcome).toBe('won');
      expect(defendAllOut.inningsComplete).toBe(true);
      expect(defendAllOut.inningsOverReason).toBe('all_out');
      expect(defendAllOut.resultSummary).toContain('defended 20 by 19 runs');
      expect(defendAllOut.commentary).not.toContain('!');

      // Exact tie defense (target 1, opponent scores 0 in 1 over -> margin 0)
      let tiedDefend = createBowlingInningsState({ overs: 1, targetToDefend: 1, pitchId: 'green' });
      for (let b = 0; b < 6; b += 1) {
        tiedDefend = bowlFullBall(tiedDefend, {
          meterPos: 0.5,
          rng: makeQueuedRng([0.5, 0.5, 0.30, 0.5, 0.2]),
        }).state;
        if (b < 5) tiedDefend = skipBowlingBallResult(tiedDefend).state;
      }
      expect(tiedDefend.status).toBe('victory');
      expect(tiedDefend.matchOutcome).toBe('won');
      expect(tiedDefend.resultSummary).toContain('tie');
    });

    it('ends as innings_over (matchOutcome: lost) immediately when AI chases down targetToDefend', () => {
      let chaseState = createBowlingInningsState({
        overs: 2,
        targetToDefend: 6,
        pitchId: 'flat',
        difficulty: 'hard',
      });
      chaseState = bowlFullBall(chaseState, {
        meterPos: 0.02,
        rng: makeQueuedRng([0.5, 0.5, 0.99, 0.2, 0.5]),
      }).state;

      expect(chaseState.runs).toBe(6);
      expect(chaseState.status).toBe('innings_over');
      expect(chaseState.matchOutcome).toBe('lost');
      expect(chaseState.inningsComplete).toBe(true);
      expect(chaseState.inningsOverReason).toBe('target_chased');
      expect(chaseState.resultSummary).toContain('chased 6');
      expect(chaseState.commentary).not.toContain('!');

      // Further simulation steps are no-ops once match ends
      const frozen = stepBowlingSimulation(chaseState, 0.05);
      expect(frozen.state).toBe(chaseState);
      expect(frozen.events).toEqual([]);
    });

    it('covers 2-run and 3-run shots, bouncer & arm_ball variations, and short-length pull/cut shots', () => {
      const base = createBowlingInningsState({ overs: 2, targetToDefend: 90, pitchId: 'bouncy' });
      const bouncer = setBowlingDeliveryType(base, 'bouncer');
      // 2 runs (short ball pull/cut)
      const twoRes = bowlFullBall(bouncer, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.82, 0.1, 0.5]),
      });
      expect(twoRes.state.lastShot.runs).toBe(2);
      expect(twoRes.state.commentary).toContain('brace');

      // 3 runs (short ball cut)
      const threeRes = bowlFullBall(bouncer, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.895, 0.85, 0.5]),
      });
      expect(threeRes.state.lastShot.runs).toBe(3);
      expect(threeRes.state.commentary).toContain('three');

      // Arm ball + flighted spin variations
      const ashwin = selectUserBowler(base, 'ind_ravichandran_ashwin');
      const armRes = bowlFullBall(setBowlingDeliveryType(ashwin, 'arm_ball'), {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.62, 0.2, 0.5]),
      });
      expect(armRes.state.lastShot.deliveryLabel).toBe('Arm Ball');

      const flightRes = bowlFullBall(setBowlingDeliveryType(ashwin, 'flighted'), {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.62, 0.5, 0.5]),
      });
      expect(flightRes.state.lastShot.deliveryLabel).toBe('Flighted');

      // Wide delivery penalty & bowled slightly off stumps fallback
      const wideAim = setBowlingAim(base, 0.55, 4.5);
      const wideRes = bowlFullBall(wideAim, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.5, 0.5, 0.5]),
      });
      expect(wideRes.state.ballsBowled).toBe(1);

      // Dragged-on bowled (projected just outside off stump, wRoll < 0.14) + stump floor bounce during ball_result
      const dragAim = setBowlingAim(setBowlingDeliveryType(base, 'outswinger'), 0.21, 5.4);
      const dragRes = bowlFullBall(dragAim, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.05]),
      });
      expect(dragRes.state.lastShot.dismissalType).toBe('bowled');
      const afterDebrisSettle = advanceUntilPhase(dragRes.state, 'bowling_aim', 300, 0.05).state;
      expect(afterDebrisSettle.phase).toBe('bowling_aim');

      // 3-boundary pressure streak banner + unknown phase safe fallback
      let streak = createBowlingInningsState({ overs: 2, targetToDefend: 60, pitchId: 'flat', difficulty: 'hard' });
      for (let i = 0; i < 3; i += 1) {
        streak = bowlFullBall(streak, {
          meterPos: 0.02,
          rng: makeQueuedRng([0.5, 0.5, 0.99, 0.5, 0.5]),
        }).state;
        if (i < 2) streak = skipBowlingBallResult(streak).state;
      }
      expect(streak.drama.onFire).toBe(true);
      expect(streak.drama.bannerLabel).toContain('Pressure');

      const unknownPhase = stepBowlingSimulation({ ...base, phase: 'custom_unknown' }, 0.05);
      expect(unknownPhase.state.phase).toBe('custom_unknown');
      expect(unknownPhase.events).toEqual([]);
    });

    it('positions First Slip and Second Slip dynamically and mirrors slips for LHB batters', () => {
      const rhbBowling = createBowlingInningsState({ overs: 2, difficulty: 'medium', seed: 901 });
      const firstSlip = rhbBowling.fielders.find((f) => f.role === 'First Slip');
      const secondSlip = rhbBowling.fielders.find((f) => f.role === 'Second Slip');
      expect(firstSlip).toBeTruthy();
      expect(secondSlip).toBeTruthy();
      if (rhbBowling.activeBatterHandedness === 'RHB') {
        expect(firstSlip.homeX).toBeGreaterThan(0);
        expect(secondSlip.homeX).toBeGreaterThan(firstSlip.homeX);
      }

      const lhbOpponents = rhbBowling.opponentXI.map((p, idx) => (idx === 0 ? { ...p, handedness: 'LHB' } : p));
      const lhbBowling = createBowlingInningsState({
        overs: 2,
        difficulty: 'hard',
        opponentXI: lhbOpponents,
        seed: 902,
      });
      const lhbFirstSlip = lhbBowling.fielders.find((f) => f.role === 'First Slip');
      const lhbSecondSlip = lhbBowling.fielders.find((f) => f.role === 'Second Slip');
      expect(lhbFirstSlip.homeX).toBeLessThan(0);
      expect(lhbSecondSlip.homeX).toBeLessThan(lhbFirstSlip.homeX);
    });

    it('runs full-delivery wicket replay, running bowler celebration, delayed batter walk-in, replay skip, and 2.5s between-overs gap in playable bowling mode', () => {
      // 1. Wicket delivery records runup -> delivery -> flight -> dismissal, runs 5-stage broadcast sequence & bowler celebration run
      let base = createBowlingInningsState({ overs: 2, targetToDefend: 60, pitchId: 'green', seed: 2026 });
      const outgoingAi = base.activeBatter;
      const incomingAi = base.opponentXI[2];
      base = setBowlingAim(setBowlingDeliveryType(base, 'yorker'), 0.0, 7.6);

      const bowledRes = bowlFullBall(base, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.1]),
      });
      expect(bowledRes.state.phase).toBe('ball_result');
      expect(bowledRes.state.wicketReplay).toMatchObject({
        active: true,
        stage: 'live_celebration',
        broadcastMode: 'live',
        showDismissedBatter: true,
        dismissalType: 'bowled',
        totalDurationSec: WICKET_BALL_RESULT_DURATION_SEC,
      });
      expect(bowledRes.state.wicketReplay.dismissedBatter.id).toBe(outgoingAi.id);
      expect(bowledRes.state.wicketReplay.incomingBatter.id).toBe(incomingAi.id);
      expect(bowledRes.state.wicketReplay.frames.some((f) => f.phase === 'runup')).toBe(true);
      expect(bowledRes.state.wicketReplay.frames.some((f) => f.phase === 'delivery')).toBe(true);
      expect(bowledRes.state.wicketReplay.frames.some((f) => f.phase === 'flight')).toBe(true);

      // Step through live_celebration -> verify bowler runs across turf
      let cur = bowledRes.state;
      const startX = cur.bowler.x;
      const startZ = cur.bowler.z;
      for (let i = 0; i < 30; i += 1) {
        cur = stepBowlingSimulation(cur, 0.05).state;
      }
      expect(cur.wicketReplay.stage).toBe('live_celebration');
      expect(Math.hypot(cur.bowler.x - startX, cur.bowler.z - startZ)).toBeGreaterThan(6.0);
      expect(cur.bowler.speed).toBeGreaterThan(4.5);
      expect(cur.bowler.celebrationRunPhase).toBeGreaterThan(8);

      // Step through replay_wipe_in -> delivery_replay -> live_wipe_out -> bowling_aim (batter_walk_in)
      expect(WICKET_LIVE_CELEBRATION_DURATION_SEC).toBe(5.4);
      expect(WICKET_REPLAY_WIPE_DURATION_SEC).toBe(1.05);
      expect(WICKET_DELIVERY_REPLAY_DURATION_SEC).toBe(5.6);
      expect(WICKET_LIVE_WIPE_DURATION_SEC).toBe(1.05);
      expect(WICKET_BALL_RESULT_DURATION_SEC).toBe(13.1);
      expect(BATTER_WALK_IN_DURATION_SEC).toBe(3.6);
      expect(OVER_BREAK_DURATION_SEC).toBe(4.2);

      const stagesSeen = new Set([cur.wicketReplay.stage]);
      const stageEvents = [];
      for (let i = 0; i < 290; i += 1) {
        const res = stepBowlingSimulation(cur, 0.05);
        cur = res.state;
        stageEvents.push(...res.events);
        if (cur.wicketReplay?.stage) stagesSeen.add(cur.wicketReplay.stage);
        if (cur.phase === 'bowling_aim') break;
      }
      expect(stagesSeen.has('replay_wipe_in')).toBe(true);
      expect(stagesSeen.has('delivery_replay')).toBe(true);
      expect(stagesSeen.has('live_wipe_out')).toBe(true);
      expect(stageEvents.some((e) => e.type === 'wicket_replay_wipe_in')).toBe(true);
      expect(stageEvents.some((e) => e.type === 'wicket_delivery_replay')).toBe(true);
      expect(stageEvents.some((e) => e.type === 'wicket_live_wipe_out')).toBe(true);
      expect(stageEvents.some((e) => e.type === 'batter_walk_in')).toBe(true);

      // During natural batterWalkIn (3.6s), startBowlingMeter is gated until walk-in & fielder return complete
      expect(cur.phase).toBe('bowling_aim');
      expect(cur.wicketReplay).toBeNull();
      expect(cur.batterWalkIn).toMatchObject({
        active: true,
        durationSec: BATTER_WALK_IN_DURATION_SEC,
      });
      expect(startBowlingMeter(cur).phase).toBe('bowling_aim');
      for (let i = 0; i < 85; i += 1) {
        cur = stepBowlingSimulation(cur, 0.05).state;
      }
      expect(cur.batterWalkIn).toBeNull();
      expect(cur.wicketSequence).toBeNull();
      expect(startBowlingMeter(cur).phase).toBe('bowling_meter');

      // 2. forceReplaySkip during mid-ball_in_play and mid-replay skips cleanly
      let inPlayState = releaseBowlingDelivery(
        { ...startBowlingMeter(base), bowlingControl: { ...base.bowlingControl, meterPos: 0.5, meterActive: true } },
        makeQueuedRng([0.5, 0.5, 0.01, 0.9, 0.1, 0.3]),
      );
      inPlayState = advanceUntilPhase(inPlayState, 'ball_in_play', 40, 0.05, makeQueuedRng([0.01, 0.9, 0.1, 0.3])).state;
      expect(inPlayState.phase).toBe('ball_in_play');
      const skippedMidPlay = skipBowlingBallResult(inPlayState, undefined, { forceReplaySkip: true }).state;
      expect(skippedMidPlay.phase).toBe('bowling_aim');
      expect(skippedMidPlay.wicketReplay).toBeNull();

      // 3. Between-overs gap (4.2s): activates after ball 6, allows bowler switch, gates startBowlingMeter until 4.2s completes
      let overGame = createBowlingInningsState({ overs: 2, targetToDefend: 80, seed: 515 });
      for (let b = 0; b < 6; b += 1) {
        overGame = bowlFullBall(overGame, { meterPos: 0.5, rng: () => 0.55 }).state;
        overGame = skipBowlingBallResult(overGame).state;
      }
      expect(overGame.ballsBowled).toBe(6);
      expect(overGame.phase).toBe('bowling_aim');
      expect(overGame.overBreak).toMatchObject({
        active: true,
        completedOver: 1,
        nextOver: 2,
        totalOvers: 2,
        durationSec: OVER_BREAK_DURATION_SEC,
        progress: 0,
      });
      // Bowler selection & aiming remain responsive during between-overs gap, while meter start waits for gap
      const switchedDuringBreak = selectUserBowler(overGame, 'ind_ravindra_jadeja');
      expect(switchedDuringBreak.activeBowler.playerId).toBe('ind_ravindra_jadeja');
      expect(startBowlingMeter(switchedDuringBreak).phase).toBe('bowling_aim');

      let breakTick = switchedDuringBreak;
      for (let i = 0; i < 48; i += 1) {
        breakTick = stepBowlingSimulation(breakTick, 0.05).state;
      }
      expect(breakTick.overBreak.active).toBe(true);
      expect(breakTick.overBreak.progress).toBeGreaterThan(0.5);
      expect(startBowlingMeter(breakTick).phase).toBe('bowling_aim');

      for (let i = 0; i < 42; i += 1) {
        breakTick = stepBowlingSimulation(breakTick, 0.05).state;
      }
      expect(breakTick.overBreak).toBeNull();
      expect(startBowlingMeter(breakTick).phase).toBe('bowling_meter');

      // Explicit forceReplaySkip during active overBreak also clears overBreak immediately
      const forceSkippedBreak = skipBowlingBallResult(overGame, undefined, { forceReplaySkip: true }).state;
      expect(forceSkippedBreak.overBreak).toBeNull();
    });

    it('enforces Wave 21 playable bowling field readiness gate, slip facing toward batter, ball return to keeper, 14 team celebrations, and slow-mo replay curve', () => {
      expect(WCL_BOWLER_CELEBRATIONS).toHaveLength(14);
      const base = createBowlingInningsState({ overs: 2, targetToDefend: 60, seed: 2121 });

      // All slips face the batsman (z = 8.4), never +Z boundary
      for (const slip of base.fielders.filter((f) => /slip/i.test(f.role))) {
        expect(Math.cos(slip.facingRad)).toBeLessThan(-0.85);
      }

      // Displaced fielder near pitch gates startBowlingMeter until fielder jogs back & aligns facing batter
      const displaced = {
        ...base,
        fielders: base.fielders.map((f, idx) => (idx === 2 ? { ...f, x: 1.5, z: 3.0, facingRad: 0 } : f)),
      };
      expect(evaluateBowlingFieldReadiness(displaced.fielders, 0).ready).toBe(false);
      expect(startBowlingMeter(displaced).phase).toBe('bowling_aim');

      let returning = displaced;
      for (let i = 0; i < 105; i += 1) {
        returning = stepBowlingSimulation(returning, 0.05).state;
        if (returning.fieldReadiness?.ready) break;
      }
      expect(returning.fieldReadiness.ready).toBe(true);
      expect(Math.hypot(returning.fielders[2].homeX - returning.fielders[2].x, returning.fielders[2].homeZ - returning.fielders[2].z))
        .toBeLessThanOrEqual(PRE_BOWL_FIELDER_HOME_TOLERANCE_M);
      expect(startBowlingMeter(returning).phase).toBe('bowling_meter');

      // Non-boundary single throws ball back to Wicketkeeper (return_to_keeper -> keeper_received)
      const singleRes = bowlFullBall(base, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.55, 0.35, 0.5]),
      });
      expect(singleRes.state.phase).toBe('ball_result');
      expect(singleRes.state.fielding.phase).toBe('return_to_keeper');
      let retCur = singleRes.state;
      const retEvents = [];
      let sawArc = false;
      for (let i = 0; i < 40; i += 1) {
        const step = stepBowlingSimulation(retCur, 0.03);
        retCur = step.state;
        retEvents.push(...step.events);
        if (retCur.fielding.phase === 'return_to_keeper' && retCur.ball.y > 1.45) sawArc = true;
        if (retCur.fielding.phase === 'keeper_received') break;
      }
      expect(sawArc).toBe(true);
      expect(retCur.fielding.phase).toBe('keeper_received');
      expect(retEvents.some((e) => e.type === 'ball_returned_to_keeper')).toBe(true);
      expect(retCur.ball.y).toBeCloseTo(1.05, 2);

      // Caught wicket triggers full-team convergence + dismissedBatterWalkOff + 0.45x slow-mo replay playback
      const catchAim = setBowlingAim(setBowlingDeliveryType(base, 'outswinger'), 0.36, 4.8);
      const caughtRes = bowlFullBall(catchAim, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.92, 0.2, 0.4]),
      });
      expect(caughtRes.state.lastShot.dismissalType).toBe('caught');
      let celebCur = caughtRes.state;
      for (let i = 0; i < 30; i += 1) {
        celebCur = stepBowlingSimulation(celebCur, 0.05).state;
      }
      expect(celebCur.wicketReplay.stage).toBe('live_celebration');
      expect(celebCur.teamCelebration?.active).toBe(true);
      expect(celebCur.dismissedBatterWalkOff?.active).toBe(true);
      expect(
        celebCur.fielders.every(
          (f) => (f.action === 'celebrate' || f.action === 'celebrate_run') && WCL_BOWLER_CELEBRATIONS.includes(f.celebrationStyle),
        ),
      ).toBe(true);
      expect(computeBowlingWicketReplayPlayback(0.85).replaySlowMoFactor).toBeCloseTo(0.45, 2);
    });

    it('activates playable-bowling bowler fielding (follow-through, c & b, straight ground stop, stump backup, mark return), fixes stump-shatter replay timing, and drives FOUR/SIX/OUT Broadcast LED phases', () => {
      expect(BALL_RESULT_FOUR_DURATION_SEC).toBe(5.4);
      expect(BALL_RESULT_SIX_DURATION_SEC).toBe(6.2);

      // 1. Caught & Bowled (c & b) when fielderRoll < 0.14 (0.05)
      const base = createBowlingInningsState({ overs: 2, targetToDefend: 60, pitchId: 'green', seed: 2323 });
      const aimOff = setBowlingAim(setBowlingDeliveryType(base, 'outswinger'), 0.32, 4.8);
      let cAndBInPlay = releaseBowlingDelivery(
        { ...startBowlingMeter(aimOff), bowlingControl: { ...aimOff.bowlingControl, meterPos: 0.5, meterActive: true } },
        makeQueuedRng([0.5, 0.5, 0.01, 0.92, 0.2, 0.05]),
      );
      cAndBInPlay = advanceUntilPhase(cAndBInPlay, 'ball_in_play', 45, 0.04, makeQueuedRng([0.01, 0.92, 0.2, 0.05])).state;
      expect(cAndBInPlay.phase).toBe('ball_in_play');
      expect(cAndBInPlay.fielding.activeFielderId).toBe('bowler');
      expect(cAndBInPlay.bowler.z).toBeGreaterThan(-8.4); // followed through past -8.95m release crease!

      // Step through ball_in_play -> bowler actively moves into c_and_b -> ball_result
      let sawCAndBPose = false;
      let cur = cAndBInPlay;
      for (let i = 0; i < 40 && cur.phase === 'ball_in_play'; i += 1) {
        cur = stepBowlingSimulation(cur, 0.04).state;
        if (cur.bowler.motionPhase === 'c_and_b' && cur.bowler.fieldingAction === 'c_and_b') {
          sawCAndBPose = true;
        }
      }
      expect(sawCAndBPose).toBe(true);
      expect(cur.phase).toBe('ball_result');
      expect(cur.lastShot.isCaughtAndBowled).toBe(true);
      expect(cur.lastShot.catcherRole).toBe('Bowler');
      expect(cur.aiScorecard[0].dismissalText).toMatch(/^c & b /);
      expect(cur.commentary).toContain('Caught and bowled');
      expect(cur.commentary).not.toContain('!');
      expect(cur.wicketReplay.frames.some((f) => f.catcher?.id === 'bowler' && f.catcher?.isCaughtAndBowled)).toBe(true);

      // Verify OUT Big LED decision phases during live_celebration (zoom_in -> pending -> OUT -> zoom_out)
      const outPhases = new Set([cur.broadcastLed.phase]);
      for (let i = 0; i < 120 && cur.wicketReplay?.stage === 'live_celebration'; i += 1) {
        cur = stepBowlingSimulation(cur, 0.05).state;
        if (cur.wicketReplay?.stage === 'live_celebration' && cur.broadcastLed?.phase) {
          outPhases.add(cur.broadcastLed.phase);
        }
      }
      expect(outPhases).toEqual(new Set(['big_led_zoom_in', 'big_led_pending', 'big_led_verdict', 'big_led_zoom_out']));
      expect(cur.broadcastLed.phase).toBe('perimeter_pulse');

      // 2. Straight Forward Defense push is fielded directly by the bowler & returned to keeper!
      const defStart = releaseBowlingDelivery(
        { ...startBowlingMeter(base), bowlingControl: { ...base.bowlingControl, meterPos: 0.5, meterActive: true } },
        makeQueuedRng([0.5, 0.5, 0.30, 0.5, 0.8]),
      );
      let defInPlay = advanceUntilPhase(defStart, 'ball_in_play', 45, 0.04, makeQueuedRng([0.30, 0.5, 0.8])).state;
      expect(defInPlay.fielding.activeFielderId).toBe('bowler');
      let sawBowlerPickup = false;
      for (let i = 0; i < 30 && defInPlay.phase === 'ball_in_play'; i += 1) {
        defInPlay = stepBowlingSimulation(defInPlay, 0.04).state;
        if (defInPlay.bowler.motionPhase === 'field_pickup' || defInPlay.bowler.motionPhase === 'field_chase') {
          sawBowlerPickup = true;
        }
      }
      expect(sawBowlerPickup).toBe(true);
      expect(defInPlay.phase).toBe('ball_result');
      expect(defInPlay.lastShot.fieldedByBowler).toBe(true);
      expect(defInPlay.commentary).toContain('follow-through');
      expect(defInPlay.commentary).not.toContain('!');

      // 3. Outfield single -> bowler backs up stumps during ball_in_play & return_to_keeper, then jogs back to mark
      const singleStart = releaseBowlingDelivery(
        { ...startBowlingMeter(base), bowlingControl: { ...base.bowlingControl, meterPos: 0.5, meterActive: true } },
        makeQueuedRng([0.5, 0.5, 0.55, 0.85, 0.5]),
      );
      let singlePlay = advanceUntilPhase(singleStart, 'ball_in_play', 45, 0.04, makeQueuedRng([0.55, 0.85, 0.5])).state;
      let sawBackup = false;
      for (let i = 0; i < 40 && singlePlay.phase === 'ball_in_play'; i += 1) {
        singlePlay = stepBowlingSimulation(singlePlay, 0.04).state;
        if (singlePlay.bowler.motionPhase === 'backup_stumps') sawBackup = true;
      }
      expect(sawBackup).toBe(true);
      expect(singlePlay.phase).toBe('ball_result');
      // After return_to_keeper finishes, bowler jogs back toward -16.2m
      let jogCur = singlePlay;
      let sawJogBack = false;
      for (let i = 0; i < 70 && jogCur.phase === 'ball_result'; i += 1) {
        jogCur = stepBowlingSimulation(jogCur, 0.04).state;
        if (jogCur.bowler.motionPhase === 'jog_to_mark') sawJogBack = true;
      }
      expect(sawJogBack).toBe(true);

      // 4. Bowled stump-shatter timing fix: stumps stay INTACT at BAT_CONTACT_Z (8.4m) & shatter cleanly at BATTER_STUMPS_Z!
      const yorkerAim = setBowlingAim(setBowlingDeliveryType(base, 'yorker'), 0.0, 7.6);
      const bowledStart = releaseBowlingDelivery(
        { ...startBowlingMeter(yorkerAim), bowlingControl: { ...yorkerAim.bowlingControl, meterPos: 0.5, meterActive: true } },
        makeQueuedRng([0.5, 0.5, 0.01, 0.1]),
      );
      const atBatPlane = advanceUntilPhase(bowledStart, 'ball_in_play', 80, 0.03, makeQueuedRng([0.01, 0.1])).state;
      expect(atBatPlane.ball.z).toBe(8.4);
      expect(atBatPlane.stumpDebris.every((p) => !p.hit)).toBe(true); // NOT shattered prematurely at 8.4m!
      const bowledFinal = advanceUntilPhase(atBatPlane, 'ball_result', 50, 0.03).state;
      expect(bowledFinal.stumpDebris.some((p) => p.hit && p.zingLit)).toBe(true);
      expect(bowledFinal.wicketReplay.frames.some((f) => f.phase === 'flight' && f.ball.hasBounced && Math.abs(f.ball.y - 0.036) < 0.002)).toBe(true);
      expect(bowledFinal.wicketReplay.frames.some((f) => f.phase === 'bowled' && f.stumps.hit)).toBe(true);
      expect(bowledFinal.broadcastLed).toMatchObject({ active: true, event: 'out', holdSec: 5.4 });
      let outWalk = bowledFinal;
      const bowledOutPhases = new Set([outWalk.broadcastLed.phase]);
      const bowledOutVerdicts = new Set([outWalk.broadcastLed.verdictLabel]);
      for (let i = 0; i < 160 && outWalk.phase === 'ball_result'; i += 1) {
        outWalk = stepBowlingSimulation(outWalk, 0.05).state;
        if (outWalk.broadcastLed?.phase) bowledOutPhases.add(outWalk.broadcastLed.phase);
        if (outWalk.broadcastLed?.verdictLabel) bowledOutVerdicts.add(outWalk.broadcastLed.verdictLabel);
      }
      expect(bowledOutPhases.has('big_led_zoom_in')).toBe(true);
      expect(bowledOutPhases.has('big_led_pending')).toBe(true);
      expect(bowledOutPhases.has('big_led_verdict')).toBe(true);
      expect(bowledOutPhases.has('big_led_zoom_out')).toBe(true);
      expect(bowledOutPhases.has('perimeter_pulse')).toBe(true);
      expect(bowledOutVerdicts.has('DECISION PENDING')).toBe(true);
      expect(bowledOutVerdicts.has('OUT')).toBe(true);

      // 5. FOUR (5.4s) & SIX (6.2s) Broadcast LED transitions + instant skip clearing
      const looseBase = createBowlingInningsState({ overs: 2, targetToDefend: 60, pitchId: 'flat', difficulty: 'hard' });
      const fourRes = bowlFullBall(looseBase, {
        meterPos: 0.02,
        rng: makeQueuedRng([0.5, 0.5, 0.66, 0.8, 0.5]),
      });
      expect(fourRes.state.lastShot.isBoundary4).toBe(true);
      expect(fourRes.state.broadcastLed).toMatchObject({ active: true, event: 'four', phase: 'perimeter_pulse', verdictLabel: 'FOUR', holdSec: 5.4 });
      let fWalk = fourRes.state;
      const fPhases = new Set([fWalk.broadcastLed.phase]);
      for (let i = 0; i < 130 && fWalk.phase === 'ball_result'; i += 1) {
        fWalk = stepBowlingSimulation(fWalk, 0.05).state;
        if (fWalk.broadcastLed?.phase) fPhases.add(fWalk.broadcastLed.phase);
      }
      expect(fPhases).toEqual(new Set(['perimeter_pulse', 'big_led_zoom_in', 'big_led_verdict', 'big_led_zoom_out']));
      expect(fWalk.phase).toBe('bowling_aim');
      expect(fWalk.broadcastLed.active).toBe(false);

      const sixRes = bowlFullBall(looseBase, {
        meterPos: 0.02,
        rng: makeQueuedRng([0.5, 0.5, 0.99, 0.2, 0.5]),
      });
      expect(sixRes.state.lastShot.isSix).toBe(true);
      expect(sixRes.state.broadcastLed).toMatchObject({ active: true, event: 'six', phase: 'perimeter_pulse', verdictLabel: 'SIX', holdSec: 6.2 });
      const skippedSix = skipBowlingBallResult(sixRes.state).state;
      expect(skippedSix.phase).toBe('bowling_aim');
      expect(skippedSix.broadcastLed.active).toBe(false);
    });

    it('wires game-feel mechanics parity into playable bowling mode (pot banking, energy spend, combo, perks/synergy, so-close, surprise reward, instant rematch)', () => {
      const start = createBowlingInningsState({ overs: 2, targetToDefend: 36, pitchId: 'green', difficulty: 'medium' });
      expect(start.mechanics.pot.unbanked).toBe(0);
      expect(start.mechanics.combo.count).toBe(0);
      expect(start.mechanics.energy.current).toBe(0);

      // Risky yorker dot/wicket builds Powerplay Pot, Combo, Energy, and green+pace Seam Zip collision
      const yorkerAim = setBowlingAim(setBowlingDeliveryType(start, 'yorker'), 0.0, 7.6);
      const wktRes = bowlFullBall(yorkerAim, {
        meterPos: 0.5,
        rng: makeQueuedRng([0.5, 0.5, 0.01, 0.1]),
      });
      expect(wktRes.state.lastShot.isWicket).toBe(true);
      expect(wktRes.state.mechanics.pot.unbanked).toBeGreaterThan(0);
      expect(wktRes.state.mechanics.combo.count).toBe(1);
      expect(wktRes.state.mechanics.energy.current).toBeGreaterThan(0);
      expect(wktRes.state.mechanics.lastCollision.reactionId).toBe('seam-zip');
      expect(wktRes.state.mechanics.lastPerfectTiming.tier).toBe('perfect');

      // Manual bank pot
      const banked = bankBowlingPot(wktRes.state);
      expect(banked.bankedDelta).toBeGreaterThan(0);
      expect(banked.state.mechanics.pot.unbanked).toBe(0);
      expect(bankBowlingPot(banked.state).bankedDelta).toBe(0);

      // Spend dual-use energy ('survive' widens bowling sweet spot, 'overdrive' activates surge)
      const charged = {
        ...banked.state,
        mechanics: { ...banked.state.mechanics, energy: { ...banked.state.mechanics.energy, current: 100 } },
      };
      const prevWidth = charged.bowlingControl.sweetSpotHalfWidth;
      const surv = spendBowlingEnergy(charged, 'survive');
      expect(surv.spent).toBe(true);
      expect(surv.state.bowlingControl.sweetSpotHalfWidth).toBeGreaterThan(prevWidth);
      expect(spendBowlingEnergy(surv.state, 'overdrive').spent).toBe(false);
      const over = spendBowlingEnergy({
        ...surv.state,
        mechanics: { ...surv.state.mechanics, energy: { ...surv.state.mechanics.energy, current: 60 } },
      }, 'overdrive');
      expect(over.spent).toBe(true);
      expect(over.state.mechanics.overdriveBallsLeft).toBe(1);

      // Select tactical perks & verify synergy multiplier
      const p1 = selectBowlingTacticalPerk(over.state, 'blaze-gamble');
      expect(p1.perk.id).toBe('blaze-gamble');
      const p2 = selectBowlingTacticalPerk(p1.state, 'slick-catalyst');
      expect(p2.synergy.multiplier).toBeGreaterThan(1.5);

      // Instant <1s in-memory rematch preserves match config
      const rematch = createInstantBowlingRematchState(p2.state);
      expect(rematch.phase).toBe('bowling_aim');
      expect(rematch.ballsBowled).toBe(0);
      expect(rematch.pitchId).toBe('green');
    });
  });
});
