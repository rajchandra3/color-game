import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DIFFICULTIES,
  applyColorPerk,
  bankColorPot,
  buildDailyShareText,
  claimLocalReward,
  clearLocalRounds,
  computeColorProximity,
  computeLocalPoints,
  createColorMechanicsState,
  createSeededRng,
  evaluateColorMatchMechanics,
  generateLocalRound,
  getDailyDayNumber,
  getDailyDifficulty,
  getFriendlyColorName,
  getChannelStrengthMeta,
  getIstDateKey,
  normalizeDailyResults,
  redmeanDistance,
  requestLocalHint,
  rgbKey,
  rgbToHex,
  rgbToPercentage,
  spendColorEnergy,
  submitLocalGuess,
} from '../services/colorEngine.js';

afterEach(() => {
  clearLocalRounds();
});

describe('colorEngine', () => {
  it('computes redmean distance, hex, key, and percentages accurately', () => {
    const black = { r: 0, g: 0, b: 0 };
    const white = { r: 255, g: 255, b: 255 };
    expect(redmeanDistance(black, black)).toBe(0);
    expect(redmeanDistance(black, white)).toBeGreaterThan(700);
    expect(redmeanDistance(black, white)).toBeCloseTo(redmeanDistance(white, black), 6);

    expect(rgbToPercentage({ r: 255, g: 128, b: 0 })).toEqual({ r: 100, g: 50, b: 0 });
    expect(rgbToHex({ r: 15, g: 255, b: 0 })).toBe('#0FFF00');
    expect(rgbKey({ r: 10, g: 20, b: 30 })).toBe('10,20,30');
  });

  it('derives IST date key, daily day number, and daily difficulty progression', () => {
    const key = getIstDateKey(new Date('2026-12-12T12:00:00Z'));
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(getDailyDayNumber('2026-12-01')).toBe(1);
    expect(getDailyDayNumber('2026-12-12')).toBe(12);
    expect(getDailyDayNumber('invalid')).toBe(1);

    expect(getDailyDifficulty(0)).toBe('easy');
    expect(getDailyDifficulty(1)).toBe('medium');
    expect(getDailyDifficulty(2)).toBe('medium');
    expect(getDailyDifficulty(3)).toBe('hard');
    expect(getDailyDifficulty(4)).toBe('hard');
  });

  it('generates deterministic daily rounds and distinct RGB tiles without leaking answer', () => {
    const r1 = generateLocalRound({ mode: 'daily', dailyIndex: 1, dateKey: '2026-12-12' });
    const r2 = generateLocalRound({ mode: 'daily', dailyIndex: 1, dateKey: '2026-12-12' });
    expect(r1.tiles).toEqual(r2.tiles);
    expect(r1.clue).toEqual(r2.clue);
    expect(r1.correctTileId).toBeUndefined();
    expect(r1.difficulty).toBe('medium');
    expect(r1.tiles).toHaveLength(4);
    expect(r1.maxAttempts).toBe(2);

    const visibleCount = r1.clue.channels.filter((c) => c.showPercentage).length;
    expect(visibleCount).toBe(1);
  });

  it('generates easy, medium, and hard classic rounds and exercises bounded distractor fallback', () => {
    for (const diff of Object.keys(DIFFICULTIES)) {
      const round = generateLocalRound({ mode: 'classic', difficulty: diff, rng: createSeededRng(`seed-${diff}`) });
      expect(round.tiles).toHaveLength(DIFFICULTIES[diff].tileCount);
      const keys = new Set(round.tiles.map((t) => rgbKey(t.rgb)));
      expect(keys.size).toBe(round.tiles.length);
    }

    // Constant RNG forces bounded fallback loop without hanging
    const constantRng = () => 0.5;
    const fallbackRound = generateLocalRound({ mode: 'classic', difficulty: 'hard', rng: constantRng });
    expect(fallbackRound.tiles).toHaveLength(6);
    const uniqueFallback = new Set(fallbackRound.tiles.map((t) => rgbKey(t.rgb)));
    expect(uniqueFallback.size).toBe(6);
  });

  it('handles 50/50 hints on 2-tile and multi-tile rounds and enforces error guards', () => {
    const easyRound = generateLocalRound({ mode: 'classic', difficulty: 'easy', rng: createSeededRng('easy-1') });
    const easyHint = requestLocalHint(easyRound.roundId);
    expect(easyHint.eliminatedTileIds).toEqual([]);
    expect(easyHint.revealedChannel).toBeTruthy();
    expect(() => requestLocalHint(easyRound.roundId)).toThrow(/Hint already used/);

    const hardRound = generateLocalRound({ mode: 'classic', difficulty: 'hard', rng: createSeededRng('hard-1') });
    const hardHint = requestLocalHint(hardRound.roundId);
    expect(hardHint.eliminatedTileIds).toHaveLength(2);
    expect(hardHint.revealedChannel).toBeNull();

    expect(() => requestLocalHint('missing-id')).toThrow(/Round not found/);
  });

  it('evaluates wins, multi-attempt misses, full-round losses, and completed/invalid errors', () => {
    // Win path (2-tile easy round: try both or detect via math.random spy)
    const mathSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const easyRound = generateLocalRound({ mode: 'classic', difficulty: 'easy', rng: createSeededRng('win-seed') });
    mathSpy.mockRestore();

    // Find matching tile by rgb
    const targetRgb = {
      r: easyRound.clue.channels[0].value,
      g: easyRound.clue.channels[1].value,
      b: easyRound.clue.channels[2].value,
    };
    const winningTile = easyRound.tiles.find((t) => rgbKey(t.rgb) === rgbKey(targetRgb));
    const losingTile = easyRound.tiles.find((t) => t.id !== winningTile.id);

    const winRes = submitLocalGuess(easyRound.roundId, winningTile.id, { streak: 3, now: easyRound.issuedAt + 1000 });
    expect(winRes.correct).toBe(true);
    expect(winRes.gameOver).toBe(true);
    expect(winRes.streak).toBe(4);
    expect(winRes.pointsAwarded).toBeGreaterThan(50);

    // Lose path (easy 1-attempt round)
    const easyLose = generateLocalRound({ mode: 'classic', difficulty: 'easy', rng: createSeededRng('lose-seed') });
    const loseTarget = {
      r: easyLose.clue.channels[0].value,
      g: easyLose.clue.channels[1].value,
      b: easyLose.clue.channels[2].value,
    };
    const wrongTile = easyLose.tiles.find((t) => rgbKey(t.rgb) !== rgbKey(loseTarget));
    const loseRes = submitLocalGuess(easyLose.roundId, wrongTile.id, { streak: 4 });
    expect(loseRes.correct).toBe(false);
    expect(loseRes.gameOver).toBe(true);
    expect(loseRes.pointsAwarded).toBe(0);
    expect(loseRes.streak).toBe(0);

    // Multi-attempt path
    const medRound = generateLocalRound({ mode: 'classic', difficulty: 'medium', rng: createSeededRng('med-1') });
    const medTarget = {
      r: medRound.clue.channels[0].value,
      g: medRound.clue.channels[1].value,
      b: medRound.clue.channels[2].value,
    };
    const medWrong = medRound.tiles.filter((t) => rgbKey(t.rgb) !== rgbKey(medTarget));
    const first = submitLocalGuess(medRound.roundId, medWrong[0].id, { streak: 2 });
    expect(first.correct).toBe(false);
    expect(first.gameOver).toBe(false);
    expect(first.attemptsRemaining).toBe(1);
    expect(() => submitLocalGuess(medRound.roundId, medWrong[0].id)).toThrow(/Invalid tile/);

    const second = submitLocalGuess(medRound.roundId, medWrong[1].id, { streak: 2 });
    expect(second.correct).toBe(false);
    expect(second.gameOver).toBe(true);
    expect(() => submitLocalGuess(medRound.roundId, medRound.tiles[0].id)).toThrow(/already completed/);
    expect(() => requestLocalHint(medRound.roundId)).toThrow(/already completed/);
    expect(() => submitLocalGuess('missing', 'tile-1')).toThrow(/Round not found/);
  });

  it('computes local points with streak, attempt, speed, rewarded_video hint waiver, and double_points', () => {
    const fastWin = computeLocalPoints({ difficulty: 'hard', attemptsUsed: 1, elapsedMs: 600, streak: 3, hintUsed: false });
    const hintWin = computeLocalPoints({ difficulty: 'hard', attemptsUsed: 2, elapsedMs: 5000, streak: 1, hintUsed: true });
    const waivedHint = computeLocalPoints({ difficulty: 'hard', attemptsUsed: 1, elapsedMs: 600, streak: 3, hintUsed: true, hintSource: 'rewarded_video' });
    const doubled = computeLocalPoints({ difficulty: 'hard', attemptsUsed: 1, elapsedMs: 600, streak: 3, doublePoints: true });
    expect(fastWin).toBeGreaterThan(hintWin);
    expect(waivedHint).toBe(fastWin);
    expect(doubled).toBe(fastWin * 2);
    expect(hintWin).toBeGreaterThanOrEqual(5);

    const r = generateLocalRound({ mode: 'classic', difficulty: 'medium', rng: createSeededRng('rew-1') });
    expect(claimLocalReward(r.roundId, { rewardType: 'double_points' }).doublePoints).toBe(true);
    expect(() => claimLocalReward(r.roundId, { rewardType: 'double_points' })).toThrow(/already claimed/);
    expect(() => claimLocalReward('missing-round', { rewardType: 'double_points' })).toThrow(/not found/);
    expect(claimLocalReward(r.roundId, { rewardType: 'streak_revive', streak: 4 }).restoredStreak).toBe(4);
    expect(claimLocalReward(r.roundId, { rewardType: 'streak_revive', streak: 1 }).restoredStreak).toBe(1);
    expect(() => claimLocalReward(r.roundId, { rewardType: 'streak_revive', streak: 0 })).toThrow(/at least 1/);

    const rDone = generateLocalRound({ mode: 'classic', difficulty: 'easy', rng: createSeededRng('rew-2') });
    submitLocalGuess(rDone.roundId, rDone.tiles[0].id);
    expect(() => claimLocalReward(rDone.roundId, { rewardType: 'double_points' })).toThrow(/already completed/);
  });

  it('formats Wordle-style daily emoji grid share text for both array and keyed-object results', () => {
    expect(normalizeDailyResults({ 0: { correct: true, attemptsUsed: 1 } })).toEqual([
      { correct: true, attemptsUsed: 1 },
      null,
      null,
      null,
      null,
    ]);
    expect(normalizeDailyResults(null)).toEqual([null, null, null, null, null]);

    const txt = buildDailyShareText({
      dayNumber: 12,
      totalScore: 340,
      results: {
        0: { correct: true, attemptsUsed: 1 },
        1: { correct: true, attemptsUsed: 2 },
        2: { correct: false, attemptsUsed: 2 },
      },
    });
    expect(txt).toContain('Two Minute Break · Color Tile Daily #12 · 2/5 (340 pts)');
    expect(txt).toContain('🟩🟨🟥⬜⬜');
    expect(txt).toContain('https://games.rajchandra.me/daily/');
  });

  it('computes perceptual color proximity and directional channel warmth tips', () => {
    const moreBlue = computeColorProximity({ r: 100, g: 100, b: 100 }, { r: 100, g: 100, b: 190 });
    expect(moreBlue.matchPct).toBeGreaterThan(70);
    expect(moreBlue.matchPct).toBeLessThanOrEqual(99);
    expect(moreBlue.tip).toBe(`${moreBlue.matchPct}% close — needed more Blue`);

    const tooMuchRed = computeColorProximity({ r: 230, g: 90, b: 90 }, { r: 110, g: 90, b: 90 });
    expect(tooMuchRed.matchPct).toBeGreaterThan(50);
    expect(tooMuchRed.matchPct).toBeLessThanOrEqual(99);
    expect(tooMuchRed.tip).toBe(`${tooMuchRed.matchPct}% close — too much Red`);

    const exact = computeColorProximity({ r: 50, g: 120, b: 200 }, { r: 50, g: 120, b: 200 });
    expect(exact).toEqual({ matchPct: 99, tip: '99% close — almost identical' });

    expect(computeColorProximity(null, { r: 0, g: 0, b: 0 })).toEqual({ matchPct: 0, tip: '' });
  });

  it('maps RGB values to everyday friendly color names and 5-pip channel strength metadata', () => {
    expect(getChannelStrengthMeta(230)).toEqual({ pips: 5, label: 'Full' });
    expect(getChannelStrengthMeta(175)).toEqual({ pips: 4, label: 'Rich' });
    expect(getChannelStrengthMeta(115)).toEqual({ pips: 3, label: 'Medium' });
    expect(getChannelStrengthMeta(55)).toEqual({ pips: 2, label: 'Light' });
    expect(getChannelStrengthMeta(10)).toEqual({ pips: 1, label: 'Trace' });

    expect(getFriendlyColorName({ r: 245, g: 245, b: 245 })).toBe('Pearl Mist');
    expect(getFriendlyColorName({ r: 20, g: 22, b: 25 })).toBe('Deep Slate');
    expect(getFriendlyColorName({ r: 215, g: 195, b: 165 })).toBe('Warm Sand');
    expect(getFriendlyColorName({ r: 210, g: 30, b: 35 })).toBe('Ruby Glow');
    expect(getFriendlyColorName({ r: 242, g: 100, b: 68 })).toBe('Warm Coral');
    expect(getFriendlyColorName({ r: 235, g: 155, b: 35 })).toBe('Sunset Amber');
    expect(getFriendlyColorName({ r: 240, g: 220, b: 40 })).toBe('Golden Lemon');
    expect(getFriendlyColorName({ r: 130, g: 210, b: 45 })).toBe('Meadow Lime');
    expect(getFriendlyColorName({ r: 40, g: 180, b: 90 })).toBe('Mint Leaf');
    expect(getFriendlyColorName({ r: 30, g: 170, b: 175 })).toBe('Ocean Teal');
    expect(getFriendlyColorName({ r: 45, g: 145, b: 235 })).toBe('Sky Blue');
    expect(getFriendlyColorName({ r: 55, g: 75, b: 215 })).toBe('Cobalt Indigo');
    expect(getFriendlyColorName({ r: 150, g: 65, b: 225 })).toBe('Soft Violet');
    expect(getFriendlyColorName({ r: 210, g: 50, b: 135 })).toBe('Berry Rose');
    expect(getFriendlyColorName({ r: 248, g: 170, b: 195 })).toBe('Blush Pink');
  });

  it('wires 20 game-feel mechanics for Color Tile: volatile 3x risk, bankable pot, dual-use energy, and perks/synergies', () => {
    const mech = createColorMechanicsState({ mode: 'classic', bestScore: 500 });
    const win1 = evaluateColorMatchMechanics(mech, {
      correct: true,
      elapsedMs: 1200,
      difficulty: 'medium',
      streak: 1,
      volatile: true,
      scoreAfter: 100,
      bestScore: 500,
    });
    expect(win1.timing.tier).toBe('perfect');
    expect(win1.bonusPoints).toBeGreaterThan(0);
    expect(win1.state.pot.unbanked).toBeGreaterThan(0);
    expect(win1.state.energy.current).toBeGreaterThan(0);

    // Manual bank
    const { state: bankedState, banked } = bankColorPot(win1.state);
    expect(banked).toBe(win1.state.pot.unbanked);
    expect(bankedState.pot.unbanked).toBe(0);

    // Energy shield absorbs next miss without busting pot
    const charged = { ...bankedState, energy: { ...bankedState.energy, current: 100 } };
    const shielded = spendColorEnergy(charged, 'survive');
    expect(shielded.spent).toBe(true);
    const missShielded = evaluateColorMatchMechanics(shielded.state, {
      correct: false,
      scoreAfter: 100,
      bestScore: 500,
    });
    expect(missShielded.shieldConsumed).toBe(true);
    expect(missShielded.state.shieldActive).toBe(false);

    // Overdrive surge + perks synergy
    const surged = spendColorEnergy(
      { ...missShielded.state, energy: { ...missShielded.state.energy, current: 100 } },
      'overdrive'
    );
    expect(surged.state.powerSpike.active).toBe(true);
    const withPerks = applyColorPerk(
      applyColorPerk(surged.state, { id: 'p1', name: 'Flame', tags: ['flame'] }),
      { id: 'p2', name: 'Oil', tags: ['oil'] }
    );
    expect(withPerks.synergy.multiplier).toBeGreaterThan(1);
  });
});
