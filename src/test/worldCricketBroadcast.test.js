import { describe, expect, it } from 'vitest';
import {
  BOWLER_CELEBRATION_LINES,
  BROADCAST_LED_DURATIONS,
  COMMENTARY_SPEAKERS,
  DEFAULT_CHALLENGE_BASE_URL,
  DELIVERY_VARIATION_NOTES,
  DRS_BOUNCE_Y,
  DRS_BOUNCE_Z,
  DRS_RELEASE_Y,
  DRS_RELEASE_Z,
  DRS_STUMPS_Z,
  DRS_STUMP_HALF_W,
  DRS_STUMP_TOP_Y,
  DRS_UMPIRE_CALL_MARGIN,
  buildChallengeShareUrl,
  buildCommentaryLog,
  buildCommentaryLogEntry,
  createInactiveBroadcastLed,
  decodeChallengeParams,
  encodeChallengeParams,
  evaluateBroadcastLedState,
  evaluateDrsReview,
  formatOverBallLabel,
  generateCricketBroadcastEntry,
  generateCricketCommentary,
  readChallengeFromSearch,
  resolveCommentaryBadge,
  resolveCommentaryMood,
  resolveCommentarySpeechOptions,
  selectCommentatorSpeaker,
} from '../services/games/worldCricketBroadcast.js';

function encodeRawAsciiToken(text) {
  return Buffer.from(text, 'ascii')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

describe('worldCricketBroadcast — generateCricketCommentary', () => {
  it('generates distinct zero-exclamation shot commentary for sixes, fours, singles/twos/threes, edges, and dots', () => {
    const monstrousSix = generateCricketCommentary({
      type: 'shot',
      runs: 6,
      isSix: true,
      shotName: 'Slog Sweep',
      strikerName: 'Rohit Sharma',
      bowlerName: 'Adam Zampa',
      distanceM: 104,
      exitSpeedKmh: 152,
      timingGrade: 'perfect',
      pitchLabel: 'Flat Highway',
    });
    expect(monstrousSix).toContain('Rohit Sharma');
    expect(monstrousSix).toContain('104m');
    expect(monstrousSix).toContain('152 km/h');
    expect(monstrousSix).toContain('six');
    expect(monstrousSix).not.toContain('!');

    const regularSixNoTelemetry = generateCricketCommentary({
      type: 'shot',
      runs: 6,
      shotName: 'Lofted Drive',
      strikerName: 'KL Rahul',
      bowlerName: 'Mitchell Starc',
      distanceM: 82,
      exitSpeedKmh: 0,
    });
    expect(regularSixNoTelemetry).toContain('KL Rahul');
    expect(regularSixNoTelemetry).toContain('82m');
    expect(regularSixNoTelemetry).not.toContain('km/h');
    expect(regularSixNoTelemetry).not.toContain('!');

    const sixNoDistance = generateCricketCommentary({
      type: 'shot',
      isSix: true,
      runs: 6,
      strikerName: 'Suryakumar',
      bowlerName: 'Josh Hazlewood',
    });
    expect(sixNoDistance).not.toContain('0m');
    expect(sixNoDistance).not.toContain('!');

    const edgedFour = generateCricketCommentary({
      type: 'shot',
      runs: 4,
      isBoundary4: true,
      isEdged: true,
      strikerName: 'Virat Kohli',
      bowlerName: 'Pat Cummins',
    });
    expect(edgedFour).toContain('outside edge');
    expect(edgedFour).toContain('four');
    expect(edgedFour).not.toContain('!');

    const textbookFourWithPitch = generateCricketCommentary({
      type: 'shot',
      runs: 4,
      isBoundary4: true,
      shotName: 'Cover Drive',
      strikerName: 'Virat Kohli',
      bowlerName: 'Pat Cummins',
      timingGrade: 'perfect',
      pitchLabel: 'Sporting Track',
    });
    expect(textbookFourWithPitch).toContain('textbook Cover Drive');
    expect(textbookFourWithPitch).toContain('Sporting Track');
    expect(textbookFourWithPitch).not.toContain('!');

    const textbookFourNoPitch = generateCricketCommentary({
      type: 'shot',
      runs: 4,
      shotName: 'Straight Drive',
      strikerName: 'Babar Azam',
      bowlerName: 'Trent Boult',
      timingGrade: 'perfect',
    });
    expect(textbookFourNoPitch).toContain('across the outfield');
    expect(textbookFourNoPitch).not.toContain('!');

    const regularFour = generateCricketCommentary({
      type: 'shot',
      runs: 4,
      shotName: 'Pull Shot',
      strikerName: 'David Warner',
      bowlerName: 'Jasprit Bumrah',
      timingGrade: 'good',
    });
    expect(regularFour).toContain('boundary rope for four');
    expect(regularFour).not.toContain('!');

    const edgedSingle = generateCricketCommentary({
      type: 'shot',
      runs: 1,
      isEdged: true,
      strikerName: 'Rishabh Pant',
      bowlerName: 'Shaheen Afridi',
    });
    expect(edgedSingle).toContain('outside edge');
    expect(edgedSingle).toContain('a single');

    const edgedTwo = generateCricketCommentary({
      type: 'shot',
      runs: 2,
      isEdged: true,
      strikerName: 'Rishabh Pant',
      bowlerName: 'Shaheen Afridi',
    });
    expect(edgedTwo).toContain('two runs');

    const edgedThree = generateCricketCommentary({
      type: 'shot',
      runs: 3,
      isEdged: true,
      strikerName: 'Rishabh Pant',
      bowlerName: 'Shaheen Afridi',
    });
    expect(edgedThree).toContain('3 runs');

    const cleanSingle = generateCricketCommentary({
      type: 'shot',
      runs: 1,
      shotName: 'Flick',
      strikerName: 'Joe Root',
      bowlerName: 'Rashid Khan',
    });
    expect(cleanSingle).toContain('rotate the strike for a single');

    const cleanTwo = generateCricketCommentary({
      type: 'shot',
      runs: 2,
      shotName: 'Cut Shot',
      strikerName: 'Kane Williamson',
      bowlerName: 'Kagiso Rabada',
    });
    expect(cleanTwo).toContain('comfortably for two');

    const cleanThree = generateCricketCommentary({
      type: 'shot',
      runs: 3,
      shotName: 'On Drive',
      strikerName: 'Jos Buttler',
      bowlerName: 'Ravindra Jadeja',
    });
    expect(cleanThree).toContain('sprints back for three');

    const edgedDot = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      isEdged: true,
      strikerName: 'Quinton de Kock',
      bowlerName: 'Mohammed Shami',
    });
    expect(edgedDot).toContain('outside edge');
    expect(edgedDot).toContain('no run');

    const beatenDotWithPitch = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      timingGrade: 'miss',
      strikerName: 'Aaron Finch',
      bowlerName: 'Jasprit Bumrah',
      pitchLabel: 'Green Seamer',
    });
    expect(beatenDotWithPitch).toContain('beats Aaron Finch');
    expect(beatenDotWithPitch).toContain('Green Seamer');

    const beatenDotNoPitch = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      timingGrade: 'late',
      strikerName: 'Aaron Finch',
      bowlerName: 'Jasprit Bumrah',
    });
    expect(beatenDotNoPitch).toContain('sharp dot ball');

    const defensiveDot = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      shotName: 'Forward Defense',
      strikerName: 'Steve Smith',
      bowlerName: 'Ravichandran Ashwin',
      timingGrade: 'good',
    });
    expect(defensiveDot).toContain('defends');
    expect(defensiveDot).toContain('dot ball');
  });

  it('generates wicket commentary including diving catch screamer, bowled, lbw, caught, and fallback', () => {
    const diving = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught',
      batterName: 'Glenn Maxwell',
      bowlerName: 'Varun Chakravarthy',
      fielderName: 'Ishan Kishan',
      isDivingCatch: true,
    });
    expect(diving).toContain('Ishan Kishan');
    expect(diving).toContain('diving catch');
    expect(diving).toContain('Glenn Maxwell');
    expect(diving).not.toContain('!');

    const bowled = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'bowled',
      batterName: 'David Warner',
      bowlerName: 'Jasprit Bumrah',
    });
    expect(bowled).toContain('shatters the stumps');
    expect(bowled).not.toContain('!');

    const lbw = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'lbw',
      batterName: 'Steve Smith',
      bowlerName: 'Ravindra Jadeja',
    });
    expect(lbw).toContain('LBW');
    expect(lbw).not.toContain('!');

    const caught = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught',
      batterName: 'Jason Roy',
      bowlerName: 'Mitchell Starc',
      fielderName: 'Glenn Maxwell',
    });
    expect(caught).toContain('Glenn Maxwell');
    expect(caught).toContain('breakthrough');
    expect(caught).not.toContain('!');

    const fallbackWicket = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'run_out',
      batterName: 'Chris Gayle',
      bowlerName: 'Trent Boult',
    });
    expect(fallbackWicket).toContain('Chris Gayle');
    expect(fallbackWicket).not.toContain('!');
  });

  it('generates DRS commentary for overturned, not out, umpires call, and three reds', () => {
    const overturned = generateCricketCommentary({
      type: 'drs',
      verdict: 'NOT OUT',
      overturned: true,
      wickets: 'MISSING',
      batterName: 'Rishabh Pant',
    });
    expect(overturned).toContain('overturned');
    expect(overturned).toContain('NOT OUT');
    expect(overturned).toContain('missing the stumps');

    const notOutStands = generateCricketCommentary({
      type: 'drs',
      verdict: 'NOT OUT',
      overturned: false,
      wickets: 'MISSING',
      batterName: 'Rishabh Pant',
    });
    expect(notOutStands).toContain('remains NOT OUT');

    const umpiresCallOut = generateCricketCommentary({
      type: 'drs',
      verdict: 'OUT',
      overturned: false,
      wickets: 'UMPIRES CALL',
      batterName: 'Virat Kohli',
    });
    expect(umpiresCallOut).toContain("Umpire's Call");
    expect(umpiresCallOut).toContain('OUT decision stands');

    const umpiresCallOverturned = generateCricketCommentary({
      type: 'drs',
      verdict: 'NOT OUT',
      overturned: true,
      wickets: 'UMPIRES CALL',
      batterName: 'Virat Kohli',
    });
    expect(umpiresCallOverturned).toContain("clipping on Umpire's Call");

    const threeReds = generateCricketCommentary({
      type: 'drs',
      verdict: 'OUT',
      overturned: false,
      wickets: 'HITTING',
      batterName: 'Aaron Finch',
    });
    expect(threeReds).toContain('Three reds');
    expect(threeReds).toContain('hitting the stumps');
    expect(threeReds).toContain('confirmed OUT');
  });

  it('generates super_over, milestone, bowling_delivery, match_end, and fallback commentary cleanly with zero exclamation marks', () => {
    const superOver = generateCricketCommentary({
      type: 'super_over',
      targetRuns: 14,
      playerTeamCode: 'ind',
    });
    expect(superOver).toContain('IND');
    expect(superOver).toContain('Super Over');
    expect(superOver).toContain('14 runs');

    const century = generateCricketCommentary({
      type: 'milestone',
      runs: 100,
      batterName: 'Virat Kohli',
    });
    expect(century).toContain('century');

    const fifty = generateCricketCommentary({
      type: 'milestone',
      runs: 50,
      batterName: 'Rohit Sharma',
    });
    expect(fifty).toContain('half-century');

    const quarter = generateCricketCommentary({
      type: 'milestone',
      runs: 25,
      batterName: 'KL Rahul',
    });
    expect(quarter).toContain('25 runs');

    const bowlBowled = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Jasprit Bumrah',
      deliveryLabel: 'Yorker',
      speedKmh: 145,
      releaseQuality: 'perfect',
      batterName: 'David Warner',
      runs: 0,
      isWicket: true,
      dismissalType: 'bowled',
    });
    expect(bowlBowled).toContain('145 km/h');
    expect(bowlBowled).toContain('Yorker');
    expect(bowlBowled).toContain('timber');

    const bowlLbw = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Adam Zampa',
      deliveryLabel: 'Googly',
      speedKmh: 88,
      batterName: 'KL Rahul',
      isWicket: true,
      dismissalType: 'lbw',
    });
    expect(bowlLbw).toContain('LBW');

    const bowlCaught = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Mitchell Starc',
      deliveryLabel: 'Outswing',
      speedKmh: 148,
      batterName: 'Rohit Sharma',
      isWicket: true,
      dismissalType: 'caught',
    });
    expect(bowlCaught).toContain('draws the catch');

    const bowlSix = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Hardik Pandya',
      deliveryLabel: 'Slower Ball',
      speedKmh: 118,
      batterName: 'Jos Buttler',
      runs: 6,
      isWicket: false,
    });
    expect(bowlSix).toContain('for six');

    const bowlFour = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Bhuvneshwar Kumar',
      deliveryLabel: 'Inswing',
      batterName: 'Babar Azam',
      runs: 4,
      isWicket: false,
    });
    expect(bowlFour).toContain('for four');
    expect(bowlFour).not.toContain('km/h');

    const bowlSingle = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Ravindra Jadeja',
      deliveryLabel: 'Arm Ball',
      speedKmh: 96,
      releaseQuality: 'good',
      batterName: 'Steve Smith',
      runs: 1,
      isWicket: false,
    });
    expect(bowlSingle).toContain('good Arm Ball');
    expect(bowlSingle).toContain('a single');

    const bowlDot = generateCricketCommentary({
      type: 'bowling_delivery',
      bowlerName: 'Jasprit Bumrah',
      deliveryLabel: 'Bouncer',
      speedKmh: 146,
      releaseQuality: 'perfect',
      batterName: 'Glenn Maxwell',
      runs: 0,
      isWicket: false,
    });
    expect(bowlDot).toContain('dot ball');

    const matchWon = generateCricketCommentary({
      type: 'match_end',
      won: true,
      resultSummary: 'India won by 4 wickets!!',
      playerTeamName: 'India!',
    });
    expect(matchWon).toContain('India seal a clinical victory');
    expect(matchWon).not.toContain('!');

    const matchWonNoSummary = generateCricketCommentary({
      type: 'match_end',
      won: true,
      playerTeamName: 'India',
    });
    expect(matchWonNoSummary).toContain('memorable victory');

    const matchLost = generateCricketCommentary({
      type: 'match_end',
      won: false,
      resultSummary: 'Australia won by 6 runs',
      playerTeamName: 'India',
    });
    expect(matchLost).toContain('fall short');

    const matchLostNoSummary = generateCricketCommentary({
      type: 'match_end',
      won: false,
      playerTeamName: 'India',
    });
    expect(matchLostNoSummary).toContain('come up just short');

    const unknownEvent = generateCricketCommentary({ type: 'unknown' });
    expect(unknownEvent).toContain('Play continues');

    const nullishEvent = generateCricketCommentary(null);
    expect(nullishEvent).toContain('Play continues');

    const defaultEvent = generateCricketCommentary();
    expect(defaultEvent).toContain('Play continues');

    for (const line of [
      superOver,
      century,
      fifty,
      quarter,
      bowlBowled,
      bowlLbw,
      bowlCaught,
      bowlSix,
      bowlFour,
      bowlSingle,
      bowlDot,
      matchWon,
      matchWonNoSummary,
      matchLost,
      matchLostNoSummary,
      unknownEvent,
      nullishEvent,
      defaultEvent,
    ]) {
      expect(line).not.toContain('!');
      expect(line.length).toBeGreaterThan(15);
    }
  });
});

describe('worldCricketBroadcast — evaluateDrsReview', () => {
  it('returns three reds OUT when pitching in line, impact in line, and wickets hitting for RHB', () => {
    const res = evaluateDrsReview({
      pitchX: 0.02,
      impactX: 0.01,
      impactY: 0.42,
      impactZ: 8.4,
      projectedStumpX: 0.0,
      projectedStumpY: 0.48,
      batterHandedness: 'RHB',
      onFieldOut: true,
    });

    expect(res.pitching).toBe('IN LINE');
    expect(res.impact).toBe('IN LINE');
    expect(res.wickets).toBe('HITTING');
    expect(res.verdict).toBe('OUT');
    expect(res.overturned).toBe(false);
    expect(res.retainsReview).toBe(false);
    expect(res.batterHandedness).toBe('RHB');
    expect(res.summaryText).toContain('OUT');
    expect(res.summaryText).not.toContain('!');
  });

  it('handles RHB vs LHB pitching outside leg and outside off symmetrically', () => {
    // RHB: leg side is x < -0.13 => NOT OUT & overturned
    const rhbOutsideLeg = evaluateDrsReview({
      pitchX: -0.18,
      impactX: 0,
      projectedStumpX: 0,
      projectedStumpY: 0.45,
      batterHandedness: 'RHB',
      onFieldOut: true,
    });
    expect(rhbOutsideLeg.pitching).toBe('OUTSIDE LEG');
    expect(rhbOutsideLeg.verdict).toBe('NOT OUT');
    expect(rhbOutsideLeg.overturned).toBe(true);
    expect(rhbOutsideLeg.retainsReview).toBe(true);
    expect(rhbOutsideLeg.summaryText).toContain('Overturned');

    // RHB: off side is x > +0.13 => OUTSIDE OFF (still eligible for LBW if impact in line)
    const rhbOutsideOff = evaluateDrsReview({
      pitchX: 0.18,
      impactX: 0.04,
      projectedStumpX: 0.01,
      projectedStumpY: 0.45,
      batterHandedness: 'RHB',
      onFieldOut: true,
    });
    expect(rhbOutsideOff.pitching).toBe('OUTSIDE OFF');
    expect(rhbOutsideOff.verdict).toBe('OUT');
    expect(rhbOutsideOff.overturned).toBe(false);

    // LHB: leg side is x > +0.13 => NOT OUT & overturned
    const lhbOutsideLeg = evaluateDrsReview({
      pitchX: 0.18,
      impactX: 0,
      projectedStumpX: 0,
      projectedStumpY: 0.45,
      batterHandedness: 'LHB',
      onFieldOut: true,
    });
    expect(lhbOutsideLeg.pitching).toBe('OUTSIDE LEG');
    expect(lhbOutsideLeg.verdict).toBe('NOT OUT');
    expect(lhbOutsideLeg.overturned).toBe(true);
    expect(lhbOutsideLeg.retainsReview).toBe(true);
    expect(lhbOutsideLeg.batterHandedness).toBe('LHB');

    // LHB: off side is x < -0.13 => OUTSIDE OFF (still OUT when impact & wickets hit)
    const lhbOutsideOff = evaluateDrsReview({
      pitchX: -0.18,
      impactX: -0.02,
      projectedStumpX: 0,
      projectedStumpY: 0.45,
      batterHandedness: 'LHB',
      onFieldOut: true,
    });
    expect(lhbOutsideOff.pitching).toBe('OUTSIDE OFF');
    expect(lhbOutsideOff.verdict).toBe('OUT');
    expect(lhbOutsideOff.overturned).toBe(false);
  });

  it('evaluates impact and wickets Umpires Call retaining review, plus outside off / missing overturns', () => {
    // Impact UMPIRES CALL with hitting wickets => OUT but retainsReview = true
    const impactUc = evaluateDrsReview({
      pitchX: 0.05,
      impactX: DRS_STUMP_HALF_W + 0.02,
      projectedStumpX: 0.02,
      projectedStumpY: 0.5,
      onFieldOut: true,
    });
    expect(impactUc.impact).toBe('UMPIRES CALL');
    expect(impactUc.wickets).toBe('HITTING');
    expect(impactUc.verdict).toBe('OUT');
    expect(impactUc.overturned).toBe(false);
    expect(impactUc.retainsReview).toBe(true);
    expect(impactUc.summaryText).toContain('Review Retained');

    // Wickets UMPIRES CALL (clipping edge of off stump) => OUT & retainsReview = true
    const wicketsUc = evaluateDrsReview({
      pitchX: 0,
      impactX: 0.05,
      projectedStumpX: DRS_STUMP_HALF_W + 0.01,
      projectedStumpY: 0.5,
      onFieldOut: true,
    });
    expect(wicketsUc.wickets).toBe('UMPIRES CALL');
    expect(wicketsUc.verdict).toBe('OUT');
    expect(wicketsUc.retainsReview).toBe(true);

    // Impact OUTSIDE OFF => NOT OUT & overturned
    const impactOutsideOff = evaluateDrsReview({
      pitchX: 0.12,
      impactX: DRS_STUMP_HALF_W + DRS_UMPIRE_CALL_MARGIN + 0.05,
      projectedStumpX: 0.02,
      projectedStumpY: 0.5,
      onFieldOut: true,
    });
    expect(impactOutsideOff.impact).toBe('OUTSIDE OFF');
    expect(impactOutsideOff.verdict).toBe('NOT OUT');
    expect(impactOutsideOff.overturned).toBe(true);

    // Wickets MISSING (going over the top of stumps) => NOT OUT & overturned
    const missingOverTop = evaluateDrsReview({
      pitchX: 0,
      impactX: 0,
      projectedStumpX: 0,
      projectedStumpY: DRS_STUMP_TOP_Y + 0.12,
      onFieldOut: true,
    });
    expect(missingOverTop.wickets).toBe('MISSING');
    expect(missingOverTop.verdict).toBe('NOT OUT');
    expect(missingOverTop.overturned).toBe(true);

    // onFieldOut = false stays NOT OUT without overturned flag
    const notOutOnField = evaluateDrsReview({
      pitchX: 0,
      impactX: 0,
      projectedStumpX: 0,
      projectedStumpY: 0.5,
      onFieldOut: false,
    });
    expect(notOutOnField.verdict).toBe('NOT OUT');
    expect(notOutOnField.overturned).toBe(false);
    expect(notOutOnField.retainsReview).toBe(false);
  });

  it('produces 6 accurate 3D trajectoryPoints and stumpImpactPos with safe defaults', () => {
    const res = evaluateDrsReview({
      pitchX: 0.1,
      impactX: 0.04,
      impactY: 0.44,
      impactZ: 8.5,
      projectedStumpX: -0.02,
      projectedStumpY: 0.51,
    });

    expect(res.trajectoryPoints).toHaveLength(6);
    expect(res.trajectoryPoints[0]).toEqual({
      x: 0.04,
      y: DRS_RELEASE_Y,
      z: DRS_RELEASE_Z,
    });
    expect(res.trajectoryPoints[2]).toEqual({
      x: 0.1,
      y: DRS_BOUNCE_Y,
      z: DRS_BOUNCE_Z,
    });
    expect(res.trajectoryPoints[4]).toEqual({
      x: 0.04,
      y: 0.44,
      z: 8.5,
    });
    expect(res.trajectoryPoints[5]).toEqual({
      x: -0.02,
      y: 0.51,
      z: DRS_STUMPS_Z,
    });
    expect(res.stumpImpactPos).toEqual({
      x: -0.02,
      y: 0.51,
      z: DRS_STUMPS_Z,
    });

    // Strictly monotonic Z progression from bowler to stumps
    for (let i = 1; i < res.trajectoryPoints.length; i += 1) {
      expect(res.trajectoryPoints[i].z).toBeGreaterThan(
        res.trajectoryPoints[i - 1].z,
      );
    }

    // Default call with empty args / NaN resilience
    const defaults = evaluateDrsReview();
    expect(defaults.verdict).toBe('OUT');
    expect(defaults.trajectoryPoints).toHaveLength(6);

    const nanSafe = evaluateDrsReview({
      pitchX: Number.NaN,
      impactX: undefined,
      projectedStumpX: 'bad',
      projectedStumpY: Number.POSITIVE_INFINITY,
      batterHandedness: null,
    });
    expect(nanSafe.verdict).toBe('OUT');
    expect(nanSafe.batterHandedness).toBe('RHB');
    expect(Number.isFinite(nanSafe.stumpImpactPos.x)).toBe(true);
    expect(Number.isFinite(nanSafe.stumpImpactPos.y)).toBe(true);
  });
});

describe('worldCricketBroadcast — Shareable Match Challenge Link Codec', () => {
  it('encodes and decodes challenge params deterministically with URL-safe base64url tokens', () => {
    const input = {
      seed: 987654,
      mode: 'world_cup',
      overs: 5,
      pitchId: 'dusty',
      playerTeamId: 'ind',
      opponentTeamId: 'pak',
      difficulty: 'hard',
      targetRuns: 62,
      challengerName: 'Raj Chandra',
      challengerRuns: 65,
      challengerOutcome: 'won',
    };

    const tokenA = encodeChallengeParams(input);
    const tokenB = encodeChallengeParams(input);
    expect(tokenA).toBe(tokenB);
    expect(tokenA).toMatch(/^[A-Za-z0-9_-]+$/);

    const decoded = decodeChallengeParams(tokenA);
    expect(decoded).toEqual(input);
  });

  it('sanitizes challengerName, clamps numeric bounds, and normalizes defaults on encode', () => {
    const token = encodeChallengeParams({
      seed: -50,
      mode: 'unknown_mode',
      overs: 99,
      pitchId: 'mars',
      playerTeamId: 'xyz',
      opponentTeamId: 'zzz',
      difficulty: 'impossible',
      targetRuns: 9999,
      challengerName: '<b>Super!Long|Name_With*Symbols_1234567890</b>',
      challengerRuns: -10,
      challengerOutcome: 'abandoned',
    });

    const decoded = decodeChallengeParams(token);
    expect(decoded).toEqual({
      seed: 1,
      mode: 'blitz',
      overs: 20,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      targetRuns: 5000,
      challengerName: 'SuperLongName_WithSymbol',
      challengerRuns: 0,
      challengerOutcome: 'won',
    });
    expect(decoded.challengerName.length).toBeLessThanOrEqual(24);
    expect(decoded.challengerName).not.toContain('!');

    const defaultToken = encodeChallengeParams();
    const defaultDecoded = decodeChallengeParams(defaultToken);
    expect(defaultDecoded).toEqual({
      seed: 2026,
      mode: 'blitz',
      overs: 2,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      targetRuns: 24,
      challengerName: 'Player',
      challengerRuns: 0,
      challengerOutcome: 'won',
    });

    const nullFieldToken = encodeChallengeParams({
      mode: null,
      challengerName: null,
    });
    expect(decodeChallengeParams(nullFieldToken)).toEqual(defaultDecoded);

    // Cover all base64url remainder lengths (len % 3 === 0, 1, 2)
    for (const name of ['A', 'AB', 'ABC']) {
      const t = encodeChallengeParams({ challengerName: name });
      expect(decodeChallengeParams(t)?.challengerName).toBe(name);
    }
  });

  it('rejects invalid, corrupted, tampered, or oversized challenge tokens cleanly with null', () => {
    expect(decodeChallengeParams(null)).toBeNull();
    expect(decodeChallengeParams(undefined)).toBeNull();
    expect(decodeChallengeParams('')).toBeNull();
    expect(decodeChallengeParams('a')).toBeNull(); // length % 4 === 1
    expect(decodeChallengeParams('bad+char/==')).toBeNull();
    expect(decodeChallengeParams('A'.repeat(513))).toBeNull();

    // Wrong version tag
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl2|2026|blitz|2|balanced|ind|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();

    // Wrong field count
    expect(
      decodeChallengeParams(encodeRawAsciiToken('wcl1|2026|blitz|2')),
    ).toBeNull();

    // Non-integer numeric fields
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|abc|blitz|2|balanced|ind|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|blitz|2.5|balanced|ind|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|999999999999999999999|blitz|2|balanced|ind|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();

    // Invalid enums
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|badmode|2|balanced|ind|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|blitz|2|badpitch|ind|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|blitz|2|balanced|bad|aus|medium|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|blitz|2|balanced|ind|bad|medium|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|blitz|2|balanced|ind|aus|bad|24|0|won|Raj'),
      ),
    ).toBeNull();
    expect(
      decodeChallengeParams(
        encodeRawAsciiToken('wcl1|2026|blitz|2|balanced|ind|aus|medium|24|0|bad|Raj'),
      ),
    ).toBeNull();

    // Tampered out-of-range integers still clamp cleanly if syntactically valid
    const clamped = decodeChallengeParams(
      encodeRawAsciiToken('wcl1|0|blitz|50|balanced|ind|aus|medium|9000|9000|tied|!!!'),
    );
    expect(clamped).toEqual({
      seed: 1,
      mode: 'blitz',
      overs: 20,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      targetRuns: 5000,
      challengerName: 'Player',
      challengerRuns: 5000,
      challengerOutcome: 'tied',
    });
  });

  it('preserves small exact challenge targets (1..5000) and defaults targetRuns to challengerRuns + 1 when omitted', () => {
    // Omitted targetRuns with challengerRuns: 8 -> defaults to 9 (never clamped up to 12/15/24)
    const tokenFromRuns = encodeChallengeParams({
      seed: 1234,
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
    const decodedFromRuns = decodeChallengeParams(tokenFromRuns);
    expect(decodedFromRuns).toMatchObject({
      targetRuns: 9,
      challengerRuns: 8,
      challengerName: 'Raj',
    });

    // Zero or null targetRuns with challengerRuns: 8 also defaults to 9
    expect(decodeChallengeParams(encodeChallengeParams({ targetRuns: 0, challengerRuns: 8 }))?.targetRuns).toBe(9);
    expect(decodeChallengeParams(encodeChallengeParams({ targetRuns: null, challengerRuns: 8 }))?.targetRuns).toBe(9);
    expect(decodeChallengeParams(encodeChallengeParams({ targetRuns: 0, challengerRuns: 0 }))?.targetRuns).toBe(24);

    // Explicit low targets (1, 8, 9) and high targets (5000) are preserved verbatim
    for (const exactTarget of [1, 8, 9, 4999, 5000]) {
      const shareUrl = buildChallengeShareUrl({
        seed: 555,
        targetRuns: exactTarget,
        challengerName: 'Asha',
        challengerRuns: exactTarget > 1 ? exactTarget - 1 : 0,
      });
      const parsed = readChallengeFromSearch(shareUrl);
      expect(parsed?.targetRuns).toBe(exactTarget);
    }

    // Explicit targetRuns: 8 even when challengerRuns is 8 preserves exact targetRuns: 8
    const explicitEight = decodeChallengeParams(
      encodeChallengeParams({ targetRuns: 8, challengerRuns: 8, challengerName: 'Raj' }),
    );
    expect(explicitEight?.targetRuns).toBe(8);
    expect(explicitEight?.challengerRuns).toBe(8);
  });

  it('builds full share URLs and reads challenges safely from URL search strings', () => {
    const challenge = {
      seed: 424242,
      mode: 'test_series',
      overs: 5,
      pitchId: 'green',
      playerTeamId: 'eng',
      opponentTeamId: 'nzl',
      difficulty: 'medium',
      targetRuns: 48,
      challengerName: 'Ben Stokes',
      challengerRuns: 49,
      challengerOutcome: 'won',
    };

    const url = buildChallengeShareUrl(challenge);
    expect(url.startsWith(`${DEFAULT_CHALLENGE_BASE_URL}?challenge=`)).toBe(true);

    const parsedFromUrl = readChallengeFromSearch(url);
    expect(parsedFromUrl).toEqual(challenge);

    const urlObj = new URL(url);
    expect(readChallengeFromSearch(urlObj.search)).toEqual(challenge);

    // Existing query string and hash preservation
    const urlWithQueryAndHash = buildChallengeShareUrl(
      challenge,
      'https://games.rajchandra.me/games/world-cricket-league/?ref=reddit#arena',
    );
    expect(urlWithQueryAndHash).toContain('?ref=reddit&challenge=');
    expect(urlWithQueryAndHash.endsWith('#arena')).toBe(true);
    expect(readChallengeFromSearch(urlWithQueryAndHash)).toEqual(challenge);

    // Empty / whitespace baseUrl falls back to default
    const fallbackBaseUrl = buildChallengeShareUrl(challenge, '   ');
    expect(fallbackBaseUrl.startsWith(`${DEFAULT_CHALLENGE_BASE_URL}?challenge=`)).toBe(true);

    // Bare query string without leading `?`
    const token = encodeChallengeParams(challenge);
    expect(readChallengeFromSearch(`foo=1&challenge=${token}`)).toEqual(challenge);

    // Empty, non-string, missing param, or invalid token returns null
    expect(readChallengeFromSearch()).toBeNull();
    expect(readChallengeFromSearch('')).toBeNull();
    expect(readChallengeFromSearch('   ')).toBeNull();
    expect(readChallengeFromSearch(null)).toBeNull();
    expect(readChallengeFromSearch('?foo=bar')).toBeNull();
    expect(readChallengeFromSearch('?challenge=corrupted!!!')).toBeNull();
  });

  it('generates dedicated zero-exclamation commentary for Leave, Backward Defense, Dilscoop, Switch Hit, Reverse Sweep, Upper Cut, Helicopter, and Sweeps', () => {
    const shots = [
      ['Leave', 0, 'shoulders arms'],
      ['Backward Defense', 0, 'defends'],
      ['Dilscoop', 2, 'Dilscoop'],
      ['Switch Hit', 2, 'Switch Hit'],
      ['Reverse Sweep', 2, 'reverses the hands'],
      ['Upper Cut', 2, 'Upper Cut'],
      ['Helicopter Shot', 2, 'Helicopter Shot'],
      ['Sweep', 1, 'Sweep'],
      ['Paddle Sweep', 2, 'Paddle Sweep'],
      ['Slog Sweep', 2, 'Slog Sweep'],
    ];
    for (const [shotName, runs, expectedPhrase] of shots) {
      const line = generateCricketCommentary({
        type: 'shot',
        runs,
        shotName,
        strikerName: 'Rishabh Pant',
        bowlerName: 'Rashid Khan',
      });
      expect(line).toContain(expectedPhrase);
      expect(line).not.toContain('!');
    }
  });

  it('exposes 3 distinct original commentator personas with deterministic speaker selection', () => {
    expect(Object.keys(COMMENTARY_SPEAKERS)).toEqual(['tactician', 'storyteller', 'hype']);
    const names = new Set(Object.values(COMMENTARY_SPEAKERS).map((s) => s.speakerName));
    expect(names.size).toBe(3);

    for (const s of Object.values(COMMENTARY_SPEAKERS)) {
      expect(s.speakerId).toBeTruthy();
      expect(s.speakerName).toBeTruthy();
      expect(s.speakerRole).toBeTruthy();
    }

    // Explicit override
    expect(selectCommentatorSpeaker({ speakerId: 'hype' }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ speakerId: 'nonexistent' }).speakerId).toBe('storyteller');

    // Contextual picks
    expect(selectCommentatorSpeaker({ type: 'drs' }).speakerId).toBe('tactician');
    expect(selectCommentatorSpeaker({ type: 'bowling_delivery' }).speakerId).toBe('tactician');
    expect(selectCommentatorSpeaker({ type: 'shot', variationLabel: 'Googly' }).speakerId).toBe('tactician');
    expect(selectCommentatorSpeaker({ type: 'milestone' }).speakerId).toBe('storyteller');
    expect(selectCommentatorSpeaker({ type: 'innings_summary' }).speakerId).toBe('storyteller');
    expect(selectCommentatorSpeaker({ type: 'match_end' }).speakerId).toBe('storyteller');
    expect(selectCommentatorSpeaker({ type: 'shot', shotName: 'Cover Drive' }).speakerId).toBe('storyteller');
    expect(selectCommentatorSpeaker({ type: 'wicket' }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ type: 'shot', runs: 6 }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ type: 'shot', runs: 4 }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ type: 'hat_trick_ball' }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ type: 'bowler_celebration' }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ type: 'shot', shotName: 'Helicopter Shot' }).speakerId).toBe('hype');

    // Deterministic rotation on ordinary balls
    expect(selectCommentatorSpeaker({ type: 'shot', runs: 0, ballNumber: 1 }).speakerId).toBe('tactician');
    expect(selectCommentatorSpeaker({ type: 'shot', runs: 0, ballNumber: 2 }).speakerId).toBe('hype');
    expect(selectCommentatorSpeaker({ type: 'shot', runs: 0, ballNumber: 3 }).speakerId).toBe('storyteller');
    expect(selectCommentatorSpeaker(null).speakerId).toBe('storyteller');
  });

  it('covers all delivery variations, all 23 shots, all 6 bowler celebrations, tension, hat-tricks, and innings summaries with zero exclamation marks', () => {
    const variations = [
      'yorker', 'wide_yorker', 'yorker_flat', 'good_seam', 'hard_length',
      'outswinger', 'inswinger', 'off_cutter', 'leg_cutter', 'slower_ball',
      'knuckle_slower', 'knuckle_ball', 'cutter', 'bouncer', 'short_surprise',
      'half_volley_swing', 'wobble_seam', 'off_break', 'arm_ball', 'top_spinner',
      'slider', 'doosra', 'flighted_loop', 'leg_break', 'googly', 'flipper',
    ];
    for (const variation of variations) {
      expect(DELIVERY_VARIATION_NOTES[variation]).toBeTruthy();
      const line = generateCricketCommentary({
        type: 'bowling_delivery',
        bowlerName: 'Jasprit Bumrah',
        batterName: 'Steve Smith',
        variation,
        deliveryLabel: variation.replace(/_/g, ' '),
        speedKmh: 138,
        runs: 0,
      });
      expect(line).toContain(DELIVERY_VARIATION_NOTES[variation]);
      expect(line).not.toContain('!');
    }

    // Alias resolution & underscored fallback
    const aliasLine = generateCricketCommentary({
      type: 'bowling_delivery',
      deliveryLabel: 'Knuckle Ball',
      runs: 1,
    });
    expect(aliasLine).toContain('knuckles');

    const spacedLine = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      timingGrade: 'miss',
      variationLabel: 'wide yorker',
    });
    expect(spacedLine).toContain('tramline');

    const hyphenatedVar = generateCricketCommentary({
      type: 'bowling_delivery',
      deliveryLabel: 'yorker-flat',
      runs: 0,
    });
    expect(hyphenatedVar).toContain('toe of the bat');

    const genericShotDot = generateCricketCommentary({
      type: 'shot',
      shotName: 'Custom Push',
      runs: 0,
      timingGrade: 'good',
    });
    expect(genericShotDot).toContain('straight to the infielder for a dot ball');

    const unknownVar = generateCricketCommentary({
      type: 'bowling_delivery',
      deliveryLabel: 'Mystery Ball',
      runs: 0,
    });
    expect(unknownVar).toContain('Mystery Ball');

    // All 23 shots from WCL_SHOT_CATALOG
    const all23Shots = [
      'Forward Defense', 'Backward Defense', 'Leave',
      'Straight Drive', 'Cover Drive', 'On Drive', 'Off Drive', 'Square Drive', 'Lofted Drive',
      'Square Cut', 'Late Cut', 'Pull Shot', 'Hook Shot', 'Slog',
      'Flick', 'Sweep', 'Paddle Sweep', 'Slog Sweep',
      'Reverse Sweep', 'Switch Hit', 'Dilscoop', 'Upper Cut', 'Helicopter Shot',
    ];
    for (const shotName of all23Shots) {
      const line = generateCricketCommentary({
        type: 'shot',
        shotName,
        runs: 0,
        timingGrade: 'good',
        strikerName: 'Virat Kohli',
        bowlerName: 'Pat Cummins',
      });
      expect(line.length).toBeGreaterThan(20);
      expect(line).not.toContain('!');
    }

    // All 6 bowler celebrations (standalone + embedded on wicket & bowling_delivery)
    const celebrations = ['fist_pump', 'airplane', 'roar', 'shush', 'salute', 'finger_point'];
    for (const celeb of celebrations) {
      expect(BOWLER_CELEBRATION_LINES[celeb]).toBeTruthy();

      const standalone = generateCricketCommentary({
        type: 'bowler_celebration',
        bowlerName: 'Mohammed Siraj',
        bowlerCelebration: celeb,
        bowlerAggression: celeb === 'roar' ? 'fierce' : 'calm',
      });
      expect(standalone).toContain(BOWLER_CELEBRATION_LINES[celeb]);
      expect(standalone).not.toContain('!');

      const wicketLine = generateCricketCommentary({
        type: 'wicket',
        dismissalType: 'bowled',
        batterName: 'David Warner',
        bowlerName: 'Jasprit Bumrah',
        bowlerCelebration: celeb,
      });
      expect(wicketLine).toContain(BOWLER_CELEBRATION_LINES[celeb]);

      const bowlWicket = generateCricketCommentary({
        type: 'bowling_delivery',
        isWicket: true,
        dismissalType: 'lbw',
        deliveryLabel: 'Yorker',
        bowlerCelebration: celeb,
      });
      expect(bowlWicket).toContain(BOWLER_CELEBRATION_LINES[celeb]);
    }
    const fallbackCeleb = generateCricketCommentary({
      type: 'bowler_celebration',
      bowlerCelebration: 'unknown_pose',
    });
    expect(fallbackCeleb).toContain('fist pump');

    // Close chase tension & hat-trick balls
    const closeChase = generateCricketCommentary({
      type: 'close_chase',
      runsNeeded: 8,
      ballsRemaining: 4,
      requiredRunRate: 12,
    });
    expect(closeChase).toContain('8 needed from 4 balls');
    expect(closeChase).toContain('12.0 per over');
    expect(closeChase).not.toContain('!');

    const closeChaseOneBall = generateCricketCommentary({
      type: 'tension',
      runsNeeded: 4,
      ballsRemaining: 1,
    });
    expect(closeChaseOneBall).toContain('4 needed from 1 ball');

    const shotWithTension = generateCricketCommentary({
      type: 'shot',
      runs: 1,
      shotName: 'Cover Drive',
      runsNeeded: 5,
      ballsRemaining: 3,
    });
    expect(shotWithTension).toContain('5 off 3 balls');

    const shotWithOneBallTension = generateCricketCommentary({
      type: 'shot',
      runs: 1,
      shotName: 'Cover Drive',
      runsNeeded: 2,
      ballsRemaining: 1,
    });
    expect(shotWithOneBallTension).toContain('2 off 1 ball');

    const hatTrickBall = generateCricketCommentary({
      type: 'hat_trick_ball',
      bowlerName: 'Mitchell Starc',
    });
    expect(hatTrickBall).toContain('hat-trick ball');

    const hatTrickDone = generateCricketCommentary({
      type: 'hat_trick',
      bowlerName: 'Mitchell Starc',
    });
    expect(hatTrickDone).toContain('sensational hat-trick');

    const shotOnHatTrick = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      isHatTrickBall: true,
      shotName: 'Forward Defense',
    });
    expect(shotOnHatTrick).toContain('hat-trick delivery');

    // Innings summary
    const inningsFull = generateCricketCommentary({
      type: 'innings_summary',
      teamName: 'India',
      runs: 42,
      wickets: 2,
      overs: '2.0',
      topScorer: 'Virat Kohli (24)',
      targetRuns: 43,
    });
    expect(inningsFull).toContain('India finish on 42/2 in 2.0 overs');
    expect(inningsFull).toContain('led by Virat Kohli (24)');
    expect(inningsFull).toContain('setting a target of 43');
    expect(inningsFull).not.toContain('!');

    const inningsMinimal = generateCricketCommentary({
      type: 'innings_summary',
      runs: 18,
      wickets: 1,
    });
    expect(inningsMinimal).toContain('18/1');
  });

  it('builds structured broadcast entries and Cricbuzz-style ball-by-ball commentary logs with filters and badges', () => {
    expect(formatOverBallLabel({ overBall: '2.4' })).toBe('2.4');
    expect(formatOverBallLabel({ over: 1, ball: 3 })).toBe('1.3');
    expect(formatOverBallLabel({ legalBalls: 7 })).toBe('1.1');
    expect(formatOverBallLabel({ ballNumber: 6 })).toBe('0.6');
    expect(formatOverBallLabel(null)).toBe('');
    expect(formatOverBallLabel({})).toBe('');

    expect(resolveCommentaryBadge({ badge: 'NB' })).toBe('NB');
    expect(resolveCommentaryBadge({ isWicket: true })).toBe('W');
    expect(resolveCommentaryBadge({ type: 'milestone', runs: 100 })).toBe('100');
    expect(resolveCommentaryBadge({ type: 'milestone', runs: 50 })).toBe('50');
    expect(resolveCommentaryBadge({ type: 'milestone', runs: 25 })).toBe('25');
    expect(resolveCommentaryBadge({ type: 'drs' })).toBe('DRS');
    expect(resolveCommentaryBadge({ type: 'super_over' })).toBe('SO');
    expect(resolveCommentaryBadge({ type: 'hat_trick_ball' })).toBe('HT');
    expect(resolveCommentaryBadge({ type: 'innings_summary' })).toBe('INN');
    expect(resolveCommentaryBadge({ type: 'match_end' })).toBe('END');
    expect(resolveCommentaryBadge({ isSix: true })).toBe('6');
    expect(resolveCommentaryBadge({ isBoundary4: true })).toBe('4');
    expect(resolveCommentaryBadge({ runs: 2 })).toBe('2');
    expect(resolveCommentaryBadge({ runs: 0 })).toBe('•');
    expect(resolveCommentaryBadge(null)).toBe('•');

    expect(resolveCommentaryMood({ mood: 'six' })).toBe('six');
    expect(resolveCommentaryMood({ isWicket: true })).toBe('wicket');
    expect(resolveCommentaryMood({ type: 'milestone' })).toBe('milestone');
    expect(resolveCommentaryMood({ type: 'close_chase' })).toBe('tension');
    expect(resolveCommentaryMood({ type: 'bowler_celebration' })).toBe('celebrate');
    expect(resolveCommentaryMood({ type: 'innings_summary' })).toBe('info');
    expect(resolveCommentaryMood({ runs: 6 })).toBe('six');
    expect(resolveCommentaryMood({ runs: 4 })).toBe('four');
    expect(resolveCommentaryMood({ runs: 1 })).toBe('run');
    expect(resolveCommentaryMood({ runs: 0 })).toBe('dot');
    expect(resolveCommentaryMood(null)).toBe('dot');

    const richEntry = generateCricketBroadcastEntry({
      type: 'shot',
      runs: 6,
      isSix: true,
      shotName: 'Lofted Drive',
      strikerName: 'Rohit Sharma',
      bowlerName: 'Pat Cummins',
      legalBalls: 10,
      variationLabel: 'Slower Ball',
    });
    expect(richEntry.speakerId).toBe('tactician');
    expect(richEntry.speakerName).toBe('Vikram Rao');
    expect(richEntry.badge).toBe('6');
    expect(richEntry.mood).toBe('six');
    expect(richEntry.overBall).toBe('1.4');
    expect(richEntry.variationLabel).toBe('Slower Ball');
    expect(richEntry.text).not.toContain('!');

    expect(generateCricketBroadcastEntry(null).badge).toBe('•');

    const explicitLog = buildCommentaryLogEntry({
      text: 'Custom broadcast line!!',
      overBall: '0.6',
      runs: 4,
      speakerId: 'storyteller',
    }, 0);
    expect(explicitLog.text).toBe('Custom broadcast line');
    expect(explicitLog.speakerName).toBe('Alistair Reid');
    expect(explicitLog.isOverBreak).toBe(true);
    expect(explicitLog.isHighlight).toBe(true);
    expect(buildCommentaryLogEntry({ speakerId: 'custom_id', speakerName: 'Guest', text: 'Hi' }, 1).speakerName).toBe('Guest');
    expect(buildCommentaryLogEntry(null, 2).badge).toBe('•');

    const sampleFeed = [
      { type: 'shot', runs: 0, legalBalls: 1, shotName: 'Forward Defense' },
      { type: 'shot', runs: 1, legalBalls: 2, shotName: 'Flick' },
      { type: 'shot', runs: 4, legalBalls: 3, shotName: 'Cover Drive' },
      { type: 'shot', runs: 6, legalBalls: 4, shotName: 'Slog Sweep' },
      { type: 'wicket', legalBalls: 5, dismissalType: 'bowled', bowlerCelebration: 'airplane' },
    ];
    const log = buildCommentaryLog(sampleFeed);
    expect(log.totalBalls).toBe(5);
    expect(log.highlightsCount).toBe(3);
    expect(log.latest.badge).toBe('W');
    expect(log.items[0].badge).toBe('W');
    expect(log.items[4].badge).toBe('•');

    const oldestFirst = buildCommentaryLog(sampleFeed, { newestFirst: false });
    expect(oldestFirst.items[0].overBall).toBe('0.1');

    expect(buildCommentaryLog(sampleFeed, { filter: 'highlights' }).items).toHaveLength(3);
    expect(buildCommentaryLog(sampleFeed, { filter: 'wickets' }).items).toHaveLength(1);
    expect(buildCommentaryLog(sampleFeed, { filter: 'boundaries' }).items).toHaveLength(2);
    expect(buildCommentaryLog(null)).toEqual({
      items: [],
      latest: null,
      totalBalls: 0,
      highlightsCount: 0,
    });
  });

  it('rotates vivid broadcast variants without repetition and weaves tactical setup, field placement, and bowler celebrations with zero exclamation marks', () => {
    const sixLines = [1, 2, 3].map((ballNumber) => generateCricketCommentary({
      type: 'shot',
      runs: 6,
      isSix: true,
      shotName: 'Lofted Drive',
      strikerName: 'Virat Kohli',
      bowlerName: 'Pat Cummins',
      distanceM: 102,
      exitSpeedKmh: 148,
      ballNumber,
    }));
    expect(new Set(sixLines).size).toBe(3);
    for (const line of sixLines) {
      expect(line).toContain('102m');
      expect(line).toContain('148 km/h');
      expect(line).toContain('six');
      expect(line).not.toContain('!');
    }

    const tacticDot = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      shotName: 'Forward Defense',
      strikerName: 'Joe Root',
      bowlerName: 'Jasprit Bumrah',
      tacticReason: 'death_lockdown',
    });
    expect(tacticDot).toContain('death-overs squeeze');
    expect(tacticDot).not.toContain('!');

    const fieldPresetWicket = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught',
      batterName: 'David Warner',
      bowlerName: 'Mitchell Starc',
      fielderName: 'Cover',
      fieldPreset: 'off_side_pack',
      bowlerCelebration: 'roar',
      runsNeeded: 8,
      ballsRemaining: 4,
    });
    expect(fieldPresetWicket).toContain('off-side ring packed tight');
    expect(fieldPresetWicket).toContain('thunderous roar');
    expect(fieldPresetWicket).toContain('8 off 4 balls');
    expect(fieldPresetWicket).not.toContain('!');

    const variationBeaten = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      timingGrade: 'miss',
      strikerName: 'Ben Stokes',
      bowlerName: 'Rashid Khan',
      variation: 'googly',
      pitchLabel: 'Dusty Turner',
    });
    expect(variationBeaten).toContain('wrong-un');
    expect(variationBeaten).toContain('Dusty Turner');
    expect(variationBeaten).not.toContain('!');
  });

  it('generates distinct zero-exclamation commentary for caught behind, slip catches, inside edges, and mishits', () => {
    const caughtBehindA = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught_behind',
      batterName: 'KL Rahul',
      bowlerName: 'Josh Hazlewood',
      fielderName: 'Alex Carey',
      ballNumber: 1,
    });
    const caughtBehindB = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught_behind',
      batterName: 'KL Rahul',
      bowlerName: 'Josh Hazlewood',
      fielderName: 'Alex Carey',
      ballNumber: 2,
    });
    expect(caughtBehindA).not.toBe(caughtBehindB);
    expect(caughtBehindA).toContain('Alex Carey');
    expect(caughtBehindA).not.toContain('!');
    expect(caughtBehindB).not.toContain('!');

    const slipCatch = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'slip_catch',
      batterName: 'Rohit Sharma',
      bowlerName: 'Mitchell Starc',
      fielderName: 'First Slip',
      ballNumber: 3,
    });
    expect(slipCatch).toContain('First Slip');
    expect(slipCatch).toMatch(/slip/i);
    expect(slipCatch).not.toContain('!');

    const insideEdgeFour = generateCricketCommentary({
      type: 'shot',
      runs: 4,
      isBoundary4: true,
      contactQuality: 'inside_edge',
      strikerName: 'Virat Kohli',
      bowlerName: 'Trent Boult',
    });
    expect(insideEdgeFour).toContain('inside edge');
    expect(insideEdgeFour).toContain('four');
    expect(insideEdgeFour).not.toContain('!');

    const topEdgeSingle = generateCricketCommentary({
      type: 'shot',
      runs: 1,
      contactQuality: 'top_edge',
      timingGrade: 'very_early',
      strikerName: 'Rishabh Pant',
      bowlerName: 'Pat Cummins',
    });
    expect(topEdgeSingle).toContain('top edge');
    expect(topEdgeSingle).toContain('a single');
    expect(topEdgeSingle).not.toContain('!');

    const leadingEdgeDot = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      contactQuality: 'leading_edge',
      strikerName: 'Shubman Gill',
      bowlerName: 'Kagiso Rabada',
    });
    expect(leadingEdgeDot).toContain('leading edge');
    expect(leadingEdgeDot).toContain('dot ball');
    expect(leadingEdgeDot).not.toContain('!');

    // Real engine payload shape: contactQuality is 'edged' while contactType is 'inside_edge'
    const insideEdgeTwoRuns = generateCricketCommentary({
      type: 'shot',
      runs: 2,
      isEdged: true,
      contactQuality: 'edged',
      contactType: 'inside_edge',
      strikerName: 'Surya',
      bowlerName: 'Cummins',
    });
    expect(insideEdgeTwoRuns).toContain('inside edge');
    expect(insideEdgeTwoRuns).not.toContain('outside edge');
    expect(insideEdgeTwoRuns).not.toContain('!');

    // Caught behind with dismissalType: 'caught' + fielderName: 'Wicketkeeper' + isCaughtBehind: true
    const wkCaughtBehind = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught',
      batterName: 'Kohli',
      bowlerName: 'Cummins',
      fielderName: 'Wicketkeeper',
      isCaughtBehind: true,
      catchZone: 'keeper',
    });
    expect(wkCaughtBehind).toMatch(/behind the (stumps|timber)/i);
    expect(wkCaughtBehind).toContain('the wicketkeeper');
    expect(wkCaughtBehind).not.toContain('mistimes straight to Wicketkeeper');
    expect(wkCaughtBehind).not.toContain('!');

    // Six bat exitSpeedKmh is clearly labeled off the bat before bowler attribution (never "off Cummins at 163 km/h")
    const sixBatSpeed = generateCricketCommentary({
      type: 'shot',
      runs: 6,
      isSix: true,
      shotName: 'Slog',
      strikerName: 'Surya',
      bowlerName: 'Cummins',
      distanceM: 120,
      exitSpeedKmh: 163,
    });
    expect(sixBatSpeed).toContain('(163 km/h off the bat) off Cummins');
    expect(sixBatSpeed).not.toContain('off Cummins at 163 km/h');
    expect(sixBatSpeed).not.toContain('!');
  });

  it('supports all 14 team celebration lines, incoming batter walk-in, end-of-over summaries, and speech option mapping with zero exclamation marks', () => {
    const all14Styles = [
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
    ];
    expect(Object.keys(BOWLER_CELEBRATION_LINES)).toEqual(all14Styles);

    for (const style of all14Styles) {
      const teamLine = generateCricketCommentary({
        type: 'team_celebration',
        bowlerName: 'Pat Cummins',
        batterName: 'Rishabh Pant',
        bowlerCelebration: style,
      });
      expect(teamLine).toContain('Pat Cummins');
      expect(teamLine).toContain(BOWLER_CELEBRATION_LINES[style]);
      expect(teamLine).toContain('converge in celebration');
      expect(teamLine).toContain('Rishabh Pant');
      expect(teamLine).not.toContain('!');
    }

    const walkInLhb = generateCricketCommentary({
      type: 'batter_walk_in',
      incomingBatterName: 'Ravindra Jadeja',
      handedness: 'LHB',
    });
    expect(walkInLhb).toContain('Ravindra Jadeja');
    expect(walkInLhb).toContain('left-hander');
    expect(walkInLhb).toContain('take guard');
    expect(walkInLhb).not.toContain('!');

    const overSummary = generateCricketCommentary({
      type: 'over_complete',
      overNumber: 2,
      teamName: 'India',
      runs: 19,
      wickets: 1,
      nextBowlerName: 'Adam Zampa',
    });
    expect(overSummary).toContain('End of over 2');
    expect(overSummary).toContain('India stand at 19/1');
    expect(overSummary).toContain('Adam Zampa');
    expect(overSummary).not.toContain('!');

    expect(resolveCommentaryBadge({ type: 'over_complete' })).toBe('OV');
    expect(resolveCommentaryBadge({ type: 'batter_walk_in' })).toBe('IN');
    expect(resolveCommentaryBadge({ type: 'team_celebration' })).toBe('W');

    expect(resolveCommentaryMood({ type: 'over_complete' })).toBe('info');
    expect(resolveCommentaryMood({ type: 'batter_walk_in' })).toBe('info');
    expect(resolveCommentaryMood({ type: 'team_celebration' })).toBe('celebrate');

    expect(resolveCommentarySpeechOptions({ type: 'wicket', isWicket: true })).toEqual({
      speaker: 'hype',
      priority: 'wicket',
    });
    expect(resolveCommentarySpeechOptions({ type: 'shot', runs: 6, isSix: true })).toEqual({
      speaker: 'hype',
      priority: 'six',
    });
    expect(resolveCommentarySpeechOptions({ type: 'shot', runs: 4, isBoundary4: true })).toEqual({
      speaker: 'hype',
      priority: 'four',
    });
    expect(resolveCommentarySpeechOptions({ type: 'milestone', runs: 50 })).toEqual({
      speaker: 'storyteller',
      priority: 'high',
    });
    expect(resolveCommentarySpeechOptions({ type: 'batter_walk_in' })).toEqual({
      speaker: 'storyteller',
      priority: 'normal',
    });
  });

  it('generates zero-exclamation Caught & Bowled and bowler ground-stop commentary across batting and bowling modes', () => {
    const cAndBStd = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught',
      batterName: 'Virat Kohli',
      bowlerName: 'Pat Cummins',
      fielderName: 'Bowler',
      catcherRole: 'Bowler',
      isCaughtAndBowled: true,
      catchZone: 'bowler',
      ballNumber: 2,
    });
    expect(cAndBStd).toContain('Caught and bowled');
    expect(cAndBStd).toContain('Pat Cummins');
    expect(cAndBStd).toContain('Virat Kohli');
    expect(cAndBStd).not.toContain('!');

    const cAndBDive = generateCricketCommentary({
      type: 'wicket',
      dismissalType: 'caught',
      batterName: 'Rohit Sharma',
      bowlerName: 'Jasprit Bumrah',
      isCaughtAndBowled: true,
      isDivingCatch: true,
    });
    expect(cAndBDive).toContain('Caught and bowled');
    expect(cAndBDive).toContain('dives full-stretch');
    expect(cAndBDive).not.toContain('!');

    const bowlingCAndB = generateCricketCommentary({
      type: 'bowling_delivery',
      isWicket: true,
      dismissalType: 'caught',
      isCaughtAndBowled: true,
      bowlerName: 'Mitchell Starc',
      batterName: 'Shubman Gill',
      deliveryLabel: 'Outswinger',
      speedKmh: 144,
    });
    expect(bowlingCAndB).toContain('Caught and bowled');
    expect(bowlingCAndB).toContain('Mitchell Starc');
    expect(bowlingCAndB).not.toContain('!');

    const bowlerGroundStop = generateCricketCommentary({
      type: 'shot',
      runs: 0,
      shotName: 'Straight Drive',
      strikerName: 'KL Rahul',
      bowlerName: 'Trent Boult',
      fieldedByBowler: true,
      fielderRole: 'Bowler',
    });
    expect(bowlerGroundStop).toContain('Trent Boult');
    expect(bowlerGroundStop).toContain('follow-through');
    expect(bowlerGroundStop).not.toContain('!');
  });

  it('evaluates deterministic Broadcast LED & Big-Screen decision phases for FOUR, SIX, OUT, DRS, and perimeter_only with zero exclamation marks', () => {
    expect(BROADCAST_LED_DURATIONS).toEqual({
      four: 5.4,
      six: 6.2,
      out: 5.4,
      drs: 4.8,
    });

    const inactive = createInactiveBroadcastLed();
    expect(inactive).toMatchObject({
      active: false,
      event: null,
      phase: null,
      skippable: true,
    });
    expect(evaluateBroadcastLedState({ event: 'invalid' }).active).toBe(false);
    expect(evaluateBroadcastLedState().active).toBe(false);

    // Perimeter-only mode strips `!` and covers all 4 events
    for (const ev of ['four', 'six', 'out', 'not_out']) {
      const perim = evaluateBroadcastLedState({
        event: ev,
        elapsedSec: 0.5,
        durationSec: 2.0,
        verdictLabel: `${ev.toUpperCase()}!`,
        subLabel: 'LIVE! CHECK',
        mode: 'perimeter_only',
      });
      expect(perim.active).toBe(true);
      expect(perim.phase).toBe('perimeter_pulse');
      expect(perim.verdictLabel).not.toContain('!');
      expect(perim.subLabel).not.toContain('!');
    }

    // FOUR (5.4s): perimeter_pulse -> big_led_zoom_in -> big_led_verdict -> big_led_zoom_out
    expect(evaluateBroadcastLedState({ event: 'four', elapsedSec: 0.4 }).phase).toBe('perimeter_pulse');
    expect(evaluateBroadcastLedState({ event: 'four', elapsedSec: 1.5 }).phase).toBe('big_led_zoom_in');
    const fourVerdict = evaluateBroadcastLedState({ event: 'four', elapsedSec: 3.1, subLabel: 'COVER DRIVE · 72M' });
    expect(fourVerdict).toMatchObject({
      active: true,
      event: 'four',
      phase: 'big_led_verdict',
      verdictLabel: 'FOUR',
      subLabel: 'COVER DRIVE · 72M',
      holdSec: 5.4,
      durationSec: 5.4,
      skippable: true,
    });
    expect(evaluateBroadcastLedState({ event: 'four', elapsedSec: 5.0 }).phase).toBe('big_led_zoom_out');

    // SIX (6.2s): perimeter_pulse -> big_led_zoom_in -> big_led_verdict -> big_led_zoom_out
    expect(evaluateBroadcastLedState({ event: 'six', elapsedSec: 0.5 }).phase).toBe('perimeter_pulse');
    expect(evaluateBroadcastLedState({ event: 'six', elapsedSec: 1.8 }).phase).toBe('big_led_zoom_in');
    expect(evaluateBroadcastLedState({ event: 'six', elapsedSec: 3.6 }).phase).toBe('big_led_verdict');
    expect(evaluateBroadcastLedState({ event: 'six', elapsedSec: 5.7 }).phase).toBe('big_led_zoom_out');

    // OUT decision (5.4s): big_led_zoom_in (PENDING) -> big_led_pending -> big_led_verdict (OUT) -> big_led_zoom_out
    const outZoom = evaluateBroadcastLedState({ event: 'out', elapsedSec: 0.5, mode: 'decision' });
    expect(outZoom.phase).toBe('big_led_zoom_in');
    expect(outZoom.verdictLabel).toBe('DECISION PENDING');
    const outPending = evaluateBroadcastLedState({ event: 'out', elapsedSec: 1.6, mode: 'decision' });
    expect(outPending.phase).toBe('big_led_pending');
    expect(outPending.verdictLabel).toBe('DECISION PENDING');
    const outVerdict = evaluateBroadcastLedState({ event: 'out', elapsedSec: 3.0, mode: 'decision' });
    expect(outVerdict.phase).toBe('big_led_verdict');
    expect(outVerdict.verdictLabel).toBe('OUT');
    expect(evaluateBroadcastLedState({ event: 'out', elapsedSec: 4.8, mode: 'decision' }).phase).toBe('big_led_zoom_out');

    // DRS review (4.8s): NOT OUT & OUT verdicts
    const drsPending = evaluateBroadcastLedState({ event: 'not_out', elapsedSec: 1.5, mode: 'drs' });
    expect(drsPending.phase).toBe('big_led_pending');
    expect(drsPending.verdictLabel).toBe('DECISION PENDING');
    const drsNotOut = evaluateBroadcastLedState({ event: 'not_out', elapsedSec: 3.2, mode: 'drs', subLabel: 'MISSING STUMPS' });
    expect(drsNotOut.phase).toBe('big_led_verdict');
    expect(drsNotOut.verdictLabel).toBe('NOT OUT');
    expect(evaluateBroadcastLedState({ event: 'out', elapsedSec: 4.5, mode: 'drs' })).toMatchObject({
      phase: 'big_led_zoom_out',
      verdictLabel: 'OUT',
    });
  });

  it('generates zero-exclamation broadcast commentary for all cricket game-feel mechanics cues', () => {
    const cues = [
      { cue: 'pot_banked', batterName: 'Rohit', bankedDelta: 120, match: 'banking 120' },
      { cue: 'pot_busted', bowlerName: 'Starc', lostAmount: 80, match: 'wiping 80' },
      { cue: 'power_spike', batterName: 'Kohli', match: 'Super Surge' },
      { cue: 'energy_survive', batterName: 'Gill', match: 'Focus Slow-Mo' },
      { cue: 'energy_overdrive', batterName: 'Surya', match: 'Power Surge' },
      { cue: 'tactical_perk', perkName: 'Powerplay Blaze', match: 'Powerplay Blaze' },
      { cue: 'hidden_shortcut', batterName: 'Pant', bonusPct: 14, match: '14%' },
      { cue: 'comeback_free_hit', match: 'Comeback Free Hit' },
      { cue: 'telegraph_counter', batterName: 'Rohit', telegraphLabel: 'Yorker Wind-Up', match: 'Yorker Wind-Up' },
      { cue: 'unknown_cue', match: 'Tactical momentum' },
    ];
    for (const item of cues) {
      const line = generateCricketCommentary({ type: 'mechanics_cue', ...item });
      expect(line).toContain(item.match);
      expect(line).not.toContain('!');
    }
  });
});
