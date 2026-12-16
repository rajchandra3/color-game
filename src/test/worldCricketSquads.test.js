import { describe, expect, it } from 'vitest';
import {
  WCL_2021_SQUADS,
  WCL_PITCH_LIST,
  WCL_PITCH_TYPES,
  computeTeamRatings,
  getAllowedOversForMode,
  getCricketPitch,
  getDefaultPlayingXI,
  getTeamSquad,
  getWicketsForOvers,
  resolvePlayingXI,
  simulateFirstInningsTarget,
} from '../services/games/worldCricketSquads.js';

function createSeededRng(seed = 20211114) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEAM_IDS = ['ind', 'aus', 'eng', 'rsa', 'nzl', 'pak', 'win', 'srl'];
const VALID_ROLES = new Set(['BAT', 'WK', 'AR', 'BWL']);
const VALID_HANDS = new Set(['RHB', 'LHB']);
const VALID_BOWL_STYLES = new Set(['express', 'swing', 'off_spin', 'leg_spin']);
const VALID_BEARDS = new Set(['full', 'stubble', 'none', 'mustache', 'goatee']);
const VALID_HAIRS = new Set(['fade', 'short', 'athletic', 'cropped', 'wavy', 'buzz', 'classic']);

describe('worldCricketSquads — Global Pitches', () => {
  it('exposes the 5 frozen locked global pitch presets and list', () => {
    expect(Object.isFrozen(WCL_PITCH_TYPES)).toBe(true);
    expect(Object.isFrozen(WCL_PITCH_LIST)).toBe(true);
    expect(Object.keys(WCL_PITCH_TYPES).sort()).toEqual([
      'balanced',
      'bouncy',
      'dusty',
      'flat',
      'green',
    ]);
    expect(WCL_PITCH_LIST).toHaveLength(5);

    expect(WCL_PITCH_TYPES.flat).toEqual({
      id: 'flat',
      label: 'Flat Highway',
      venue: 'Chinnaswamy · Wankhede',
      subtitle: 'True bounce, batting paradise, huge targets',
      parRunRateMult: 1.24,
      seamMult: 0.65,
      spinMult: 0.72,
      bounceMult: 1.0,
      paceMult: 1.02,
      pitchTintHex: 0xead8b5,
    });
    expect(WCL_PITCH_TYPES.green.seamMult).toBe(1.48);
    expect(WCL_PITCH_TYPES.green.parRunRateMult).toBe(0.84);
    expect(WCL_PITCH_TYPES.dusty.spinMult).toBe(1.52);
    expect(WCL_PITCH_TYPES.dusty.parRunRateMult).toBe(0.86);
    expect(WCL_PITCH_TYPES.bouncy.bounceMult).toBe(1.24);
    expect(WCL_PITCH_TYPES.bouncy.paceMult).toBe(1.1);
    expect(WCL_PITCH_TYPES.balanced.parRunRateMult).toBe(1.0);

    for (const pitch of WCL_PITCH_LIST) {
      expect(Object.isFrozen(pitch)).toBe(true);
      expect(pitch.label).not.toContain('!');
      expect(pitch.subtitle).not.toContain('!');
    }
  });

  it('resolves pitches cleanly with normalization and balanced fallback', () => {
    expect(getCricketPitch()).toBe(WCL_PITCH_TYPES.balanced);
    expect(getCricketPitch('flat')).toBe(WCL_PITCH_TYPES.flat);
    expect(getCricketPitch('  GREEN  ')).toBe(WCL_PITCH_TYPES.green);
    expect(getCricketPitch('Dusty')).toBe(WCL_PITCH_TYPES.dusty);
    expect(getCricketPitch('bouncy')).toBe(WCL_PITCH_TYPES.bouncy);
    expect(getCricketPitch('unknown_pitch')).toBe(WCL_PITCH_TYPES.balanced);
    expect(getCricketPitch('')).toBe(WCL_PITCH_TYPES.balanced);
    expect(getCricketPitch(null)).toBe(WCL_PITCH_TYPES.balanced);
  });
});

describe('worldCricketSquads — 2021 ICC T20 World Cup Squads & Strict Role Separation', () => {
  it('provides 15 frozen authentic players for all 8 international teams', () => {
    expect(Object.isFrozen(WCL_2021_SQUADS)).toBe(true);
    expect(Object.keys(WCL_2021_SQUADS).sort()).toEqual([...TEAM_IDS].sort());

    const globalIds = new Set();

    for (const teamId of TEAM_IDS) {
      const squad = WCL_2021_SQUADS[teamId];
      expect(Object.isFrozen(squad)).toBe(true);
      expect(squad).toHaveLength(15);

      const teamShortNames = new Set();
      const teamJerseys = new Set();

      for (const player of squad) {
        expect(Object.isFrozen(player)).toBe(true);
        expect(Object.isFrozen(player.batting)).toBe(true);
        expect(Object.isFrozen(player.bowling)).toBe(true);
        expect(Object.isFrozen(player.strengths)).toBe(true);
        expect(Object.isFrozen(player.weaknesses)).toBe(true);
        expect(Object.isFrozen(player.appearance)).toBe(true);

        expect(globalIds.has(player.id)).toBe(false);
        globalIds.add(player.id);
        expect(teamShortNames.has(player.shortName)).toBe(false);
        teamShortNames.add(player.shortName);
        expect(teamJerseys.has(player.jerseyNumber)).toBe(false);
        teamJerseys.add(player.jerseyNumber);

        expect(VALID_ROLES.has(player.role)).toBe(true);
        expect(VALID_HANDS.has(player.handedness)).toBe(true);
        expect(VALID_BOWL_STYLES.has(player.bowling.style)).toBe(true);
        expect(player.strengths).toHaveLength(2);
        expect(player.weaknesses).toHaveLength(1);
        expect(player.strengths.join(' ')).not.toContain('!');
        expect(player.weaknesses.join(' ')).not.toContain('!');

        expect(player.appearance.skinHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(player.appearance.hairHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(VALID_BEARDS.has(player.appearance.beardStyle)).toBe(true);
        expect(VALID_HAIRS.has(player.appearance.hairStyle)).toBe(true);
        expect(typeof player.appearance.hasSunglasses).toBe('boolean');

        // Strict realistic role separation
        if (player.role === 'BAT' || player.role === 'WK') {
          expect(player.batting.overall).toBeGreaterThanOrEqual(80);
          expect(player.batting.overall).toBeLessThanOrEqual(95);
          expect(player.bowling.overall).toBeGreaterThanOrEqual(18);
          expect(player.bowling.overall).toBeLessThanOrEqual(42);
        } else if (player.role === 'AR') {
          expect(player.batting.overall).toBeGreaterThanOrEqual(68);
          expect(player.batting.overall).toBeLessThanOrEqual(86);
          expect(player.bowling.overall).toBeGreaterThanOrEqual(68);
          expect(player.bowling.overall).toBeLessThanOrEqual(86);
        } else {
          expect(player.bowling.overall).toBeGreaterThanOrEqual(80);
          expect(player.bowling.overall).toBeLessThanOrEqual(96);
          expect(player.batting.overall).toBeGreaterThanOrEqual(22);
          expect(player.batting.overall).toBeLessThanOrEqual(46);
        }
      }

      // Default XI (first 11) must include a wicketkeeper and at least 5 genuine bowlers
      const defaultXI = getDefaultPlayingXI(teamId);
      expect(defaultXI).toHaveLength(11);
      expect(defaultXI.some((p) => p.role === 'WK')).toBe(true);
      expect(defaultXI.filter((p) => p.role === 'BWL' || p.role === 'AR').length).toBeGreaterThanOrEqual(5);
    }

    expect(globalIds.size).toBe(120);
  });

  it('grounds iconic 2021 World Cup star ratings accurately', () => {
    const findPlayer = (teamId, id) => getTeamSquad(teamId).find((p) => p.id === id);

    const kohli = findPlayer('ind', 'ind_virat_kohli');
    const rohit = findPlayer('ind', 'ind_rohit_sharma');
    const bumrah = findPlayer('ind', 'ind_jasprit_bumrah');
    const starc = findPlayer('aus', 'aus_mitchell_starc');
    const zampa = findPlayer('aus', 'aus_adam_zampa');
    const rashid = findPlayer('eng', 'eng_adil_rashid');
    const hasaranga = findPlayer('srl', 'srl_wanindu_hasaranga');
    const shamsi = findPlayer('rsa', 'rsa_tabraiz_shamsi');
    const gayle = findPlayer('win', 'win_chris_gayle');
    const babar = findPlayer('pak', 'pak_babar_azam');
    const williamson = findPlayer('nzl', 'nzl_kane_williamson');

    expect(kohli.batting.timing).toBeGreaterThanOrEqual(95);
    expect(kohli.batting.placement).toBeGreaterThanOrEqual(95);
    expect(rohit.batting.power).toBeGreaterThanOrEqual(94);
    expect(bumrah.bowling.flatTrackSkill).toBe(95);
    expect(bumrah.bowling.overall).toBeGreaterThanOrEqual(94);
    expect(starc.bowling.pace).toBeGreaterThanOrEqual(95);
    expect(starc.bowling.style).toBe('express');
    expect(zampa.bowling.spinSkill).toBeGreaterThanOrEqual(94);
    expect(rashid.bowling.spinSkill).toBeGreaterThanOrEqual(93);
    expect(hasaranga.bowling.spinSkill).toBeGreaterThanOrEqual(94);
    expect(shamsi.bowling.spinSkill).toBeGreaterThanOrEqual(95);
    expect(gayle.batting.power).toBeGreaterThanOrEqual(95);
    expect(babar.batting.timing).toBeGreaterThanOrEqual(95);
    expect(williamson.batting.placement).toBeGreaterThanOrEqual(95);
  });
});

describe('worldCricketSquads — Squad Helpers & Format Rules', () => {
  it('resolves team squad and default XI with fallback normalization', () => {
    expect(getTeamSquad()).toBe(WCL_2021_SQUADS.ind);
    expect(getTeamSquad('  AUS ')).toBe(WCL_2021_SQUADS.aus);
    expect(getTeamSquad('unknown')).toBe(WCL_2021_SQUADS.ind);
    expect(getTeamSquad('')).toBe(WCL_2021_SQUADS.ind);

    const indXI = getDefaultPlayingXI();
    expect(indXI).toHaveLength(11);
    expect(indXI[0].id).toBe('ind_rohit_sharma');
    expect(indXI[10].id).toBe('ind_jasprit_bumrah');
  });

  it('resolvePlayingXI preserves valid custom order, deduplicates, ignores invalid IDs, and backfills to 11', () => {
    expect(resolvePlayingXI('ind', null).map((p) => p.id)).toEqual(
      getDefaultPlayingXI('ind').map((p) => p.id),
    );
    expect(resolvePlayingXI('ind', []).map((p) => p.id)).toEqual(
      getDefaultPlayingXI('ind').map((p) => p.id),
    );

    const benchFirst = [
      '  ind_ishan_kishan  ',
      'ind_varun_chakravarthy',
      'ind_ishan_kishan', // duplicate
      'invalid_player_id',
      12345, // non-string
      'ind_virat_kohli',
    ];
    const resolved = resolvePlayingXI('ind', benchFirst);
    expect(resolved).toHaveLength(11);
    expect(resolved[0].id).toBe('ind_ishan_kishan');
    expect(resolved[1].id).toBe('ind_varun_chakravarthy');
    expect(resolved[2].id).toBe('ind_virat_kohli');
    // Backfilled from default squad order without duplicating Kohli
    expect(resolved[3].id).toBe('ind_rohit_sharma');
    expect(new Set(resolved.map((p) => p.id)).size).toBe(11);

    // Selecting more than 11 caps at 11 in exact requested order
    const all15Ids = getTeamSquad('aus').map((p) => p.id).reverse();
    const capped = resolvePlayingXI('aus', all15Ids);
    expect(capped).toHaveLength(11);
    expect(capped.map((p) => p.id)).toEqual(all15Ids.slice(0, 11));
  });

  it('computeTeamRatings evaluates balanced, batter-heavy, 4-bowler, bowling-strong, spin/pace, and empty XIs', () => {
    expect(computeTeamRatings()).toEqual({
      battingRating: 0,
      bowlingRating: 0,
      paceRating: 0,
      spinRating: 0,
      bowlerCount: 0,
      balanceLabel: 'Incomplete XI',
    });
    expect(computeTeamRatings(null)).toEqual({
      battingRating: 0,
      bowlingRating: 0,
      paceRating: 0,
      spinRating: 0,
      bowlerCount: 0,
      balanceLabel: 'Incomplete XI',
    });
    expect(computeTeamRatings([null, {}])).toEqual({
      battingRating: 0,
      bowlingRating: 0,
      paceRating: 0,
      spinRating: 0,
      bowlerCount: 0,
      balanceLabel: 'Incomplete XI',
    });

    const indRatings = computeTeamRatings(getDefaultPlayingXI('ind'));
    expect(indRatings.battingRating).toBeGreaterThanOrEqual(75);
    expect(indRatings.bowlingRating).toBeGreaterThanOrEqual(82);
    expect(indRatings.paceRating).toBeGreaterThanOrEqual(80);
    expect(indRatings.spinRating).toBeGreaterThanOrEqual(82);
    expect(indRatings.bowlerCount).toBe(6);
    expect(indRatings.balanceLabel).toBe('Balanced XI');

    // All-batter XI (< 4 bowlers)
    const allBatters = TEAM_IDS.flatMap((id) =>
      getTeamSquad(id).filter((p) => p.role === 'BAT' || p.role === 'WK'),
    ).slice(0, 11);
    const allBatRatings = computeTeamRatings(allBatters);
    expect(allBatRatings.bowlerCount).toBe(0);
    expect(allBatRatings.battingRating).toBeGreaterThanOrEqual(86);
    expect(allBatRatings.bowlingRating).toBeLessThanOrEqual(42);
    expect(allBatRatings.balanceLabel).toBe('Batter-Heavy (Bowling Risk)');

    // 4-bowler gamble XI
    const fourBowlers = [
      ...allBatters.slice(0, 7),
      ...getTeamSquad('ind').filter((p) => p.role === 'BWL').slice(0, 4),
    ];
    expect(computeTeamRatings(fourBowlers).balanceLabel).toBe('4-Bowler Gamble');

    // 5-bowler Batting-Heavy XI (elite batters + lower-end ARs)
    const weakARs = [
      getTeamSquad('nzl').find((p) => p.id === 'nzl_daryl_mitchell'),
      getTeamSquad('pak').find((p) => p.id === 'pak_shoaib_malik'),
      getTeamSquad('rsa').find((p) => p.id === 'rsa_aiden_markram'),
      getTeamSquad('srl').find((p) => p.id === 'srl_dasun_shanaka'),
      getTeamSquad('aus').find((p) => p.id === 'aus_glenn_maxwell'),
    ];
    const battingHeavyXI = [...allBatters.slice(0, 6), ...weakARs];
    const batHeavyRatings = computeTeamRatings(battingHeavyXI);
    expect(batHeavyRatings.bowlerCount).toBe(5);
    expect(batHeavyRatings.balanceLabel).toBe('Batting-Heavy');

    // Bowling-Strong XI (11 specialist bowlers)
    const allBowlers = TEAM_IDS.flatMap((id) =>
      getTeamSquad(id).filter((p) => p.role === 'BWL'),
    ).slice(0, 11);
    const bowlStrongRatings = computeTeamRatings(allBowlers);
    expect(bowlStrongRatings.bowlerCount).toBe(11);
    expect(bowlStrongRatings.balanceLabel).toBe('Bowling-Strong');

    // Pace-only vs Spin-only comparison + short XI (<7 players) branch
    const onlyPacers = allBowlers.filter(
      (p) => p.bowling.style === 'express' || p.bowling.style === 'swing',
    ).slice(0, 5);
    const onlySpinners = TEAM_IDS.flatMap((id) =>
      getTeamSquad(id).filter(
        (p) => p.role === 'BWL' && (p.bowling.style === 'off_spin' || p.bowling.style === 'leg_spin'),
      ),
    ).slice(0, 5);
    const paceRatings = computeTeamRatings(onlyPacers);
    const spinRatings = computeTeamRatings(onlySpinners);
    expect(paceRatings.paceRating).toBeGreaterThan(spinRatings.paceRating + 40);
    expect(spinRatings.spinRating).toBeGreaterThan(paceRatings.spinRating + 40);
  });

  it('computes dynamic wickets for overs and allowed overs per mode', () => {
    expect(getWicketsForOvers()).toBe(3);
    expect(getWicketsForOvers(0)).toBe(3);
    expect(getWicketsForOvers(-5)).toBe(3);
    expect(getWicketsForOvers(2)).toBe(3);
    expect(getWicketsForOvers(3)).toBe(5);
    expect(getWicketsForOvers(5)).toBe(5);
    expect(getWicketsForOvers(10)).toBe(8);
    expect(getWicketsForOvers(15)).toBe(10);
    expect(getWicketsForOvers(20)).toBe(10);

    expect(getAllowedOversForMode()).toEqual([2, 3, 5, 10]);
    expect(getAllowedOversForMode('blitz')).toEqual([2, 3, 5, 10]);
    expect(getAllowedOversForMode('world_cup')).toEqual([2, 5, 10, 20]);
    expect(getAllowedOversForMode('league')).toEqual([2, 5, 10, 20]);
    expect(getAllowedOversForMode('test_series')).toEqual([5, 10, 15, 20]);
    expect(getAllowedOversForMode('endless')).toEqual([2, 3, 5, 10]);
    expect(getAllowedOversForMode(null)).toEqual([2, 3, 5, 10]);
  });
});

describe('worldCricketSquads — Deterministic Realistic First-Innings Target Simulator', () => {
  it('simulates deterministically and returns the full locked summary contract', () => {
    const indXI = getDefaultPlayingXI('ind');
    const ausXI = getDefaultPlayingXI('aus');

    const run1 = simulateFirstInningsTarget({
      userXI: indXI,
      opponentXI: ausXI,
      overs: 5,
      pitchId: 'balanced',
      mode: 'world_cup',
      difficulty: 'medium',
      rng: createSeededRng(42),
    });
    const run2 = simulateFirstInningsTarget({
      userXI: indXI,
      opponentXI: ausXI,
      overs: 5,
      pitchId: 'balanced',
      mode: 'world_cup',
      difficulty: 'medium',
      rng: createSeededRng(42),
    });

    expect(run1).toEqual(run2);
    expect(run1.targetRuns).toBe(run1.opponentRuns + 1);
    expect(run1.overs).toBe(5);
    expect(run1.pitchId).toBe('balanced');
    expect(run1.pitchLabel).toBe('Sporting Track');
    expect(run1.runRate).toBeGreaterThan(0);
    expect(run1.userBowlingRating).toBe(computeTeamRatings(indXI).bowlingRating);
    expect(run1.opponentBattingRating).toBe(computeTeamRatings(ausXI).battingRating);
    expect(run1.topBowlers.length).toBeGreaterThan(0);
    expect(run1.topBowlers.length).toBeLessThanOrEqual(3);
    expect(run1.topBatters.length).toBeGreaterThan(0);
    expect(run1.topBatters.length).toBeLessThanOrEqual(3);
    expect(run1.topBowlers[0].overs).toMatch(/^\d+\.\d$/);
    expect(run1.summaryText).toContain('Sporting Track');
    expect(run1.summaryText).toContain(`Target ${run1.targetRuns}`);
    expect(run1.summaryText).not.toContain('!');

    // Default arguments & non-function rng fallback work cleanly
    const defaultsResult = simulateFirstInningsTarget();
    expect(defaultsResult.overs).toBe(2);
    expect(defaultsResult.targetRuns).toBe(defaultsResult.opponentRuns + 1);

    const invalidRngResult = simulateFirstInningsTarget({
      userXI: indXI,
      opponentXI: ausXI,
      overs: 2,
      rng: 'not-a-function',
    });
    expect(invalidRngResult.targetRuns).toBeGreaterThanOrEqual(1);
  });

  it('(a) yields a LOWER target with a strong bowling XI than an all-batter XI on the same seed and pitch', () => {
    const strongBowlingXI = getDefaultPlayingXI('ind');
    const allBatterXI = TEAM_IDS.flatMap((id) =>
      getTeamSquad(id).filter((p) => p.role === 'BAT' || p.role === 'WK'),
    ).slice(0, 11);
    const opponentXI = getDefaultPlayingXI('aus');

    for (const seed of [101, 202, 303, 404]) {
      const strongRes = simulateFirstInningsTarget({
        userXI: strongBowlingXI,
        opponentXI,
        overs: 5,
        pitchId: 'balanced',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });
      const weakRes = simulateFirstInningsTarget({
        userXI: allBatterXI,
        opponentXI,
        overs: 5,
        pitchId: 'balanced',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });

      expect(strongRes.userBowlingRating).toBeGreaterThan(weakRes.userBowlingRating + 40);
      expect(strongRes.targetRuns).toBeLessThan(weakRes.targetRuns);
    }
  });

  it('(b) yields a HIGHER target on a flat pitch than on green or dusty pitches on the same seed and squads', () => {
    const userXI = getDefaultPlayingXI('eng');
    const opponentXI = getDefaultPlayingXI('ind');

    for (const seed of [11, 22, 33, 44]) {
      const flatRes = simulateFirstInningsTarget({
        userXI,
        opponentXI,
        overs: 10,
        pitchId: 'flat',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });
      const greenRes = simulateFirstInningsTarget({
        userXI,
        opponentXI,
        overs: 10,
        pitchId: 'green',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });
      const dustyRes = simulateFirstInningsTarget({
        userXI,
        opponentXI,
        overs: 10,
        pitchId: 'dusty',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });

      expect(flatRes.targetRuns).toBeGreaterThan(greenRes.targetRuns);
      expect(flatRes.targetRuns).toBeGreaterThan(dustyRes.targetRuns);
    }
  });

  it('(c) reduces flat-pitch scoring when bowlers have high flatTrackSkill', () => {
    const baseXI = getDefaultPlayingXI('ind');
    const opponentXI = getDefaultPlayingXI('aus');

    const withFlatSkill = (xi, flatTrackSkill) =>
      xi.map((p) => ({
        ...p,
        bowling: { ...p.bowling, flatTrackSkill },
      }));

    const highFlatXI = withFlatSkill(baseXI, 96);
    const lowFlatXI = withFlatSkill(baseXI, 42);

    for (const seed of [77, 88, 99]) {
      const highFlatRes = simulateFirstInningsTarget({
        userXI: highFlatXI,
        opponentXI,
        overs: 10,
        pitchId: 'flat',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });
      const lowFlatRes = simulateFirstInningsTarget({
        userXI: lowFlatXI,
        opponentXI,
        overs: 10,
        pitchId: 'flat',
        mode: 'world_cup',
        difficulty: 'medium',
        rng: createSeededRng(seed),
      });

      expect(highFlatRes.targetRuns).toBeLessThan(lowFlatRes.targetRuns);
    }
  });

  it('respects test_series patience, difficulty scaling, all-out termination, and tiny XI edge cases', () => {
    const userXI = getDefaultPlayingXI('nzl');
    const opponentXI = getDefaultPlayingXI('pak');

    const t20Res = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 10,
      pitchId: 'balanced',
      mode: 'world_cup',
      difficulty: 'medium',
      rng: createSeededRng(505),
    });
    const testRes = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 10,
      pitchId: 'balanced',
      mode: 'test_series',
      difficulty: 'medium',
      rng: createSeededRng(505),
    });
    expect(testRes.targetRuns).toBeLessThan(t20Res.targetRuns);

    const easyRes = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 10,
      pitchId: 'bouncy',
      mode: 'blitz',
      difficulty: 'easy',
      rng: createSeededRng(606),
    });
    const hardRes = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 10,
      pitchId: 'bouncy',
      mode: 'blitz',
      difficulty: 'hard',
      rng: createSeededRng(606),
    });
    expect(easyRes.targetRuns).toBeLessThan(hardRes.targetRuns);

    // Deterministic all-out when rng always rolls 0 (guaranteed wicket)
    const allOutRes = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 2,
      pitchId: 'green',
      rng: () => 0.001,
    });
    expect(allOutRes.opponentWickets).toBe(3);
    expect(allOutRes.opponentRuns).toBe(0);
    expect(allOutRes.targetRuns).toBe(1);
    expect(allOutRes.topBowlers[0].wickets).toBe(3);
    expect(allOutRes.topBowlers[0].overs).toBe('0.3');

    // Deterministic boundary scoring when rng always rolls 0.999 (sixes)
    const sixesRes = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 1,
      pitchId: 'flat',
      rng: () => 0.999,
    });
    expect(sixesRes.opponentRuns).toBe(36);
    expect(sixesRes.targetRuns).toBe(37);

    // Tiny 1-player opponent XI edge case + falsy overs/difficulty/mode fallback
    const singleBatterRes = simulateFirstInningsTarget({
      userXI: userXI.slice(0, 1),
      opponentXI: opponentXI.slice(0, 1),
      overs: 0,
      mode: '',
      difficulty: '',
      rng: createSeededRng(909),
    });
    expect(singleBatterRes.overs).toBe(2);
    expect(singleBatterRes.targetRuns).toBeGreaterThanOrEqual(1);
    expect(singleBatterRes.topBowlers).toHaveLength(1);

    const unknownDiffRes = simulateFirstInningsTarget({
      userXI,
      opponentXI,
      overs: 2,
      difficulty: 'custom_unknown',
      rng: createSeededRng(909),
    });
    expect(unknownDiffRes.targetRuns).toBeGreaterThanOrEqual(1);
  });
});
