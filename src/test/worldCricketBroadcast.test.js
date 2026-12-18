import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHALLENGE_BASE_URL,
  DRS_BOUNCE_Y,
  DRS_BOUNCE_Z,
  DRS_RELEASE_Y,
  DRS_RELEASE_Z,
  DRS_STUMPS_Z,
  DRS_STUMP_HALF_W,
  DRS_STUMP_TOP_Y,
  DRS_UMPIRE_CALL_MARGIN,
  buildChallengeShareUrl,
  decodeChallengeParams,
  encodeChallengeParams,
  evaluateDrsReview,
  generateCricketCommentary,
  readChallengeFromSearch,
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
});
