import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ELEMENTAL_RULES,
  HARD_COUNTER_META,
  HARD_COUNTER_TYPES,
  MECHANICS_PERK_POOL,
  SURPRISE_REWARD_PITY_LIMIT,
  TOOL_UNLOCK_DEFS,
  bankPressYourLuck,
  bindInstantRetryKey,
  bustPressYourLuck,
  computeComebackAssist,
  computeSoCloseProgress,
  computeSynergyMultiplier,
  createClosingSpace,
  createComboMeter,
  createDualUseEnergy,
  createGhostRecorder,
  createPowerSpike,
  createPressYourLuckPot,
  createTelegraphedThreat,
  earnEnergy,
  evaluateHardCounter,
  evaluateHiddenShortcut,
  evaluatePerfectTiming,
  evaluateRiskReward,
  evaluateSessionPacing,
  evaluateToolUnlocks,
  loadBestGhost,
  recordGhostSample,
  registerComboHit,
  resolveSystemCollision,
  rollPickOneOfThree,
  rollSurpriseReward,
  sampleGhostDelta,
  saveGhostIfBest,
  spendEnergy,
  stepPressYourLuck,
  stepTelegraphedThreat,
  tickClosingSpace,
  tickComboMeter,
  tickPowerSpike,
  triggerPowerSpike,
} from '../services/gameFeelMechanics.js';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
  SoCloseProgressBar,
  SurpriseRewardReveal,
} from '../components/GameMechanicsOverlays.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('gameFeelMechanics — all 20 primitives', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('#1 Risk & Reward: pays more on risky route while keeping safe route viable', () => {
    const safe = evaluateRiskReward({ risky: false, basePoints: 20 });
    const risky = evaluateRiskReward({ risky: true, basePoints: 20, riskMultiplier: 3 });
    expect(safe).toEqual({ risky: false, multiplier: 1, points: 20, label: 'Safe Route' });
    expect(risky).toEqual({ risky: true, multiplier: 3, points: 60, label: 'Risk Bonus x3' });
    expect(evaluateRiskReward().points).toBe(10);
  });

  it('#2 Press Your Luck: escalates 10->20->40->80->160, manual bank only, slip busts all unbanked', () => {
    let pot = createPressYourLuckPot({ baseStep: 10, maxStepMultiplier: 16 });
    pot = stepPressYourLuck(pot);
    expect(pot.unbanked).toBe(10);
    expect(pot.nextStepValue).toBe(20);

    pot = stepPressYourLuck(pot);
    expect(pot.unbanked).toBe(30);
    expect(pot.nextStepValue).toBe(40);

    pot = stepPressYourLuck(pot);
    expect(pot.unbanked).toBe(70);
    expect(pot.nextStepValue).toBe(80);

    pot = stepPressYourLuck(pot);
    expect(pot.unbanked).toBe(150);
    expect(pot.nextStepValue).toBe(160);

    pot = stepPressYourLuck(pot);
    expect(pot.unbanked).toBe(310);
    expect(pot.nextStepValue).toBe(160); // capped at maxStepMultiplier

    const banked = bankPressYourLuck(pot);
    expect(banked.banked).toBe(310);
    expect(banked.unbanked).toBe(0);
    expect(banked.banks).toBe(1);
    expect(banked.bankedDelta).toBe(310);

    // Banking empty pot does not increment banks count
    expect(bankPressYourLuck(banked).banks).toBe(1);

    // Bust loses only unbanked, preserves banked
    let riskyPot = stepPressYourLuck(stepPressYourLuck(banked));
    expect(riskyPot.unbanked).toBe(30);
    const busted = bustPressYourLuck(riskyPot);
    expect(busted.unbanked).toBe(0);
    expect(busted.banked).toBe(310);
    expect(busted.lostAmount).toBe(30);
    expect(busted.busts).toBe(1);
    expect(bustPressYourLuck(busted).busts).toBe(1);

    // Null-safe defaults
    expect(stepPressYourLuck(null, 5).unbanked).toBe(5);
    expect(bankPressYourLuck(null).banked).toBe(0);
    expect(bustPressYourLuck(null).lostAmount).toBe(0);
  });

  it('#3 Combo Meter: refills timer, escalates multiplier & pitch, enforces anti-spam >3x repeat, decays cleanly', () => {
    let meter = createComboMeter({ decaySec: 2.4, maxMultiplier: 5, maxRepeatSameMove: 3 });
    meter = registerComboHit(meter, 'left');
    expect(meter.count).toBe(1);
    expect(meter.multiplier).toBe(1);
    expect(meter.ratio).toBe(1);
    expect(meter.pitchStep).toBe(1);

    meter = registerComboHit(meter, 'left');
    meter = registerComboHit(meter, 'left');
    expect(meter.count).toBe(3);
    expect(meter.multiplier).toBe(3);
    expect(meter.spamCapped).toBe(false);

    // 4th identical move in a row is anti-spam capped
    const capped = registerComboHit(meter, 'left');
    expect(capped.count).toBe(3);
    expect(capped.multiplier).toBe(3);
    expect(capped.spamCapped).toBe(true);

    // Switching move resets repeat counter and extends combo
    meter = registerComboHit(capped, 'right');
    expect(meter.count).toBe(4);
    expect(meter.multiplier).toBe(4);
    expect(meter.spamCapped).toBe(false);

    // Draining and resetting on timeout
    const mid = tickComboMeter(meter, 1.2);
    expect(mid.remainingSec).toBeCloseTo(1.2, 2);
    expect(mid.ratio).toBeCloseTo(0.5, 2);

    const expired = tickComboMeter(mid, 1.5);
    expect(expired.count).toBe(0);
    expect(expired.multiplier).toBe(1);
    expect(expired.ratio).toBe(0);

    // Zero-dt and null-safe paths
    expect(tickComboMeter(expired, 0.5).count).toBe(0);
    expect(tickComboMeter(null, 0).count).toBe(0);
    expect(registerComboHit(null).count).toBe(1);
  });

  it('#4 Perfect Timing: ~100ms Perfect 3x, Good 1x, Early/Late 0x', () => {
    expect(evaluatePerfectTiming(0)).toMatchObject({ tier: 'perfect', multiplier: 3 });
    expect(evaluatePerfectTiming(-95)).toMatchObject({ tier: 'perfect', multiplier: 3 });
    expect(evaluatePerfectTiming(180)).toMatchObject({ tier: 'good', multiplier: 1 });
    expect(evaluatePerfectTiming(-300)).toMatchObject({ tier: 'miss', multiplier: 0, label: 'Early' });
    expect(evaluatePerfectTiming(300)).toMatchObject({ tier: 'miss', multiplier: 0, label: 'Late' });
    expect(evaluatePerfectTiming(NaN)).toMatchObject({ tier: 'miss', multiplier: 0 });
  });

  it('#5 Pick One of Three + #6 Synergy + #19 Tools That Open the World', () => {
    expect(MECHANICS_PERK_POOL.length).toBeGreaterThanOrEqual(9);
    let seed = 0.25;
    const rng = () => {
      seed = (seed * 7 + 0.13) % 1;
      return seed;
    };
    const choices = rollPickOneOfThree(['blaze-gamble'], rng);
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map((c) => c.type)).size).toBe(3);
    expect(choices.some((c) => c.id === 'blaze-gamble')).toBe(false);

    // Fallback when almost all owned or custom tiny pool
    const allIds = MECHANICS_PERK_POOL.map((p) => p.id);
    expect(rollPickOneOfThree(allIds, () => 0.5)).toHaveLength(3);
    const sameTypePool = [
      { id: 'a', type: 'x', tags: [] },
      { id: 'b', type: 'x', tags: [] },
      { id: 'c', type: 'x', tags: [] },
    ];
    expect(rollPickOneOfThree([], () => 0.1, sameTypePool)).toHaveLength(3);

    // Multiplicative synergies (by IDs and objects)
    const syn = computeSynergyMultiplier(['blaze-gamble', 'slick-catalyst', 'metronome-edge']);
    expect(syn.multiplier).toBeGreaterThan(2);
    expect(syn.activeSynergies.some((s) => s.id === 'inferno-chain')).toBe(true);
    expect(syn.activeSynergies.some((s) => s.id === 'blaze-tempo')).toBe(true);
    expect(syn.activeSynergies.some((s) => s.id === 'stack-risk')).toBe(true);
    expect(computeSynergyMultiplier([]).multiplier).toBe(1);

    // Tools previewed early and unlocked progressively
    expect(TOOL_UNLOCK_DEFS.length).toBeGreaterThanOrEqual(3);
    const early = evaluateToolUnlocks(50, []);
    expect(early.unlocked).toHaveLength(0);
    expect(early.lockedPreview.length).toBe(TOOL_UNLOCK_DEFS.length);
    const mid = evaluateToolUnlocks(450, ['shortcut-lens']);
    expect(mid.unlocked.map((t) => t.id)).toEqual(['shortcut-lens', 'phase-dash']);
    expect(mid.newlyUnlocked.map((t) => t.id)).toEqual(['phase-dash']);
  });

  it('#7 Hard Counters: swift > ranged > heavy > swift, balanced 1.5x / 0.75x', () => {
    expect(HARD_COUNTER_META.swift.beats).toBe('ranged');
    expect(evaluateHardCounter(HARD_COUNTER_TYPES.SWIFT, HARD_COUNTER_TYPES.RANGED)).toMatchObject({
      outcome: 'advantage',
      multiplier: 1.5,
    });
    expect(evaluateHardCounter(HARD_COUNTER_TYPES.RANGED, HARD_COUNTER_TYPES.HEAVY)).toMatchObject({
      outcome: 'advantage',
      multiplier: 1.5,
    });
    expect(evaluateHardCounter(HARD_COUNTER_TYPES.HEAVY, HARD_COUNTER_TYPES.SWIFT)).toMatchObject({
      outcome: 'advantage',
      multiplier: 1.5,
    });
    expect(evaluateHardCounter(HARD_COUNTER_TYPES.SWIFT, HARD_COUNTER_TYPES.HEAVY)).toMatchObject({
      outcome: 'disadvantage',
      multiplier: 0.75,
    });
    expect(evaluateHardCounter(HARD_COUNTER_TYPES.SWIFT, HARD_COUNTER_TYPES.SWIFT)).toMatchObject({
      outcome: 'neutral',
      multiplier: 1,
    });
    expect(evaluateHardCounter('unknown', 'swift')).toMatchObject({
      outcome: 'neutral',
      multiplier: 1,
    });
  });

  it('#8 One Resource, Two Uses: active earn only, spend on survive OR overdrive', () => {
    let energy = createDualUseEnergy({ max: 100, surviveCost: 50, overdriveCost: 60 });
    expect(energy.current).toBe(0);
    expect(earnEnergy(energy, 0).current).toBe(0);

    energy = earnEnergy(energy, 55);
    expect(energy.current).toBe(55);

    // Cannot afford overdrive yet
    const failOver = spendEnergy(energy, 'overdrive');
    expect(failOver.spent).toBe(false);
    expect(failOver.current).toBe(55);

    // Can afford survive
    const okSurvive = spendEnergy(energy, 'survive');
    expect(okSurvive.spent).toBe(true);
    expect(okSurvive.current).toBe(5);
    expect(okSurvive.uses.survive).toBe(1);

    // Charge to cap and spend overdrive
    const full = earnEnergy(okSurvive, 200);
    expect(full.current).toBe(100);
    const okOver = spendEnergy(full, 'overdrive');
    expect(okOver.spent).toBe(true);
    expect(okOver.current).toBe(40);
    expect(okOver.uses.overdrive).toBe(1);

    // Invalid mode + null state
    expect(spendEnergy(full, 'invalid').spent).toBe(false);
    expect(earnEnergy(null, 20).current).toBe(20);
    expect(spendEnergy(null, 'survive').spent).toBe(false);
  });

  it('#9 Telegraphed Danger: windup -> strike -> punishable recover -> done', () => {
    let t = createTelegraphedThreat({ windupSec: 0.6, strikeSec: 0.12, recoverSec: 0.8 });
    t = stepTelegraphedThreat(t, 0.3);
    expect(t).toMatchObject({ phase: 'windup', punishable: false, dangerActive: false });
    expect(t.cueProgress).toBeCloseTo(0.5, 2);

    t = stepTelegraphedThreat(t, 0.35);
    expect(t).toMatchObject({ phase: 'strike', punishable: false, dangerActive: true });

    t = stepTelegraphedThreat(t, 0.25);
    expect(t).toMatchObject({ phase: 'recover', punishable: true, dangerActive: false });

    t = stepTelegraphedThreat(t, 1.0);
    expect(t).toMatchObject({ phase: 'done', punishable: false, dangerActive: false });

    expect(stepTelegraphedThreat(null, 0.1).phase).toBe('windup');
  });

  it('#10 Power Spike: activates, warns in final 3s, ends cleanly', () => {
    let spike = createPowerSpike({ durationSec: 10, warningSec: 3 });
    expect(tickPowerSpike(spike, 1).active).toBe(false);

    spike = triggerPowerSpike(spike);
    expect(spike).toMatchObject({ active: true, remainingSec: 10, isEndingSoon: false, ratio: 1 });

    spike = tickPowerSpike(spike, 7.5);
    expect(spike).toMatchObject({ active: true, remainingSec: 2.5, isEndingSoon: true });

    spike = tickPowerSpike(spike, 3);
    expect(spike).toMatchObject({ active: false, remainingSec: 0, isEndingSoon: false, ratio: 0 });
    expect(triggerPowerSpike(null).active).toBe(true);
    expect(tickPowerSpike(null, 1).active).toBe(false);
  });

  it('#11 Comeback Assist: scales down to 0 when caught up and caps below auto-win', () => {
    const behind = computeComebackAssist({
      currentScore: 100,
      targetOrBest: 1000,
      livesRemaining: 1,
      maxLives: 3,
    });
    expect(behind.active).toBe(true);
    expect(behind.boostChance).toBeGreaterThan(0.2);
    expect(behind.boostChance).toBeLessThanOrEqual(0.35);

    const caughtUp = computeComebackAssist({
      currentScore: 1000,
      targetOrBest: 1000,
      livesRemaining: 3,
      maxLives: 3,
    });
    expect(caughtUp.deficitRatio).toBe(0);
    expect(caughtUp.boostChance).toBe(0);
    expect(caughtUp.active).toBe(false);

    // Zero target uses life deficit only
    const lifeOnly = computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 0, maxLives: 3 });
    expect(lifeOnly.deficitRatio).toBe(1);
  });

  it('#12 Closing Space: announces early, shrinks in steps, escalates penalty', () => {
    const space = createClosingSpace({ announceLeadSec: 6 });
    expect(tickClosingSpace(space, 5)).toMatchObject({
      currentRadius: 1,
      nextRadius: 0.85,
      warningActive: false,
      stepIndex: 0,
      outsidePenalty: 0,
    });
    expect(tickClosingSpace(space, 16)).toMatchObject({
      currentRadius: 1,
      nextRadius: 0.85,
      warningActive: true,
      stepIndex: 0,
    });
    expect(tickClosingSpace(space, 25)).toMatchObject({
      currentRadius: 0.85,
      nextRadius: 0.68,
      stepIndex: 1,
      outsidePenalty: 1,
    });
    expect(tickClosingSpace(space, 70)).toMatchObject({
      currentRadius: 0.52,
      nextRadius: 0.52,
      warningActive: false,
      stepIndex: 3,
      outsidePenalty: 3,
    });
    expect(tickClosingSpace(null, 0).currentRadius).toBe(1);
  });

  it('#13 So Close: 100% honest real math for higher-is-better and lower-is-better', () => {
    const near = computeSoCloseProgress({ score: 940, personalBest: 1000, unit: 'pts' });
    expect(near).toMatchObject({
      percent: 94,
      remaining: 60,
      isNewBest: false,
      isSoClose: true,
    });
    expect(near.label).toContain('94%');
    expect(near.label).toContain('60 pts');

    const newBest = computeSoCloseProgress({ score: 1200, personalBest: 1000, targetGoal: 1500 });
    expect(newBest.isNewBest).toBe(true);
    expect(newBest.percent).toBe(80);
    expect(newBest.pbPercent).toBe(67);

    const exact = computeSoCloseProgress({ score: 500, personalBest: 500 });
    expect(exact.label).toBe('Matched target');

    const noGoal = computeSoCloseProgress({ score: 0, personalBest: 0 });
    expect(noGoal.percent).toBe(0);
    expect(computeSoCloseProgress({ score: 50, personalBest: 0 }).isNewBest).toBe(true);

    // Lower is better (e.g. Reaction Tap ms)
    const reflexClose = computeSoCloseProgress({
      score: 220,
      personalBest: 200,
      unit: 'ms',
      lowerIsBetter: true,
    });
    expect(reflexClose.percent).toBe(91);
    expect(reflexClose.isSoClose).toBe(true);
    expect(reflexClose.remaining).toBe(20);
    const reflexNew = computeSoCloseProgress({
      score: 180,
      personalBest: 200,
      unit: 'ms',
      lowerIsBetter: true,
    });
    expect(reflexNew.isNewBest).toBe(true);
  });

  it('#14 Instant Retry: binds R/Enter, ignores inputs/modifiers/button-Enter, unsubscribes cleanly', () => {
    const onRetry = vi.fn();
    const unbind = bindInstantRetryKey(onRetry);

    fireEvent.keyDown(window, { key: 'r' });
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onRetry).toHaveBeenCalledTimes(2);

    // Ignored cases: ctrl/meta/repeat/input/button-Enter
    fireEvent.keyDown(window, { key: 'r', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'r', repeat: true });
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'r' });
    const btn = document.createElement('button');
    document.body.appendChild(btn);
    fireEvent.keyDown(btn, { key: 'Enter' });
    expect(onRetry).toHaveBeenCalledTimes(2);

    unbind();
    fireEvent.keyDown(window, { key: 'r' });
    expect(onRetry).toHaveBeenCalledTimes(2);

    // Disabled / missing args safe no-op
    expect(() => bindInstantRetryKey(onRetry, { enabled: false })()).not.toThrow();
    expect(() => bindInstantRetryKey(null)()).not.toThrow();

    input.remove();
    btn.remove();
  });

  it('#15 Surprise Reward: always drops something, ~5% jackpot, hard pity at 30', () => {
    const storage = createMemoryStorage();
    const small = rollSurpriseReward('snake-zen', { score: 200, won: false, rng: () => 0.8, storage });
    expect(small.tier).toBe('small');
    expect(small.xpBonus).toBeGreaterThan(0);
    expect(small.pityCount).toBe(1);

    const medium = rollSurpriseReward('snake-zen', { score: 200, won: true, rng: () => 0.8, storage });
    expect(medium.tier).toBe('medium');
    expect(medium.pityCount).toBe(2);

    // Force pity limit reached at 30
    storage.setItem('tmb_surprise_pity_snake-zen', String(SURPRISE_REWARD_PITY_LIMIT - 1));
    const pityJackpot = rollSurpriseReward('snake-zen', { score: 500, rng: () => 0.99, storage });
    expect(pityJackpot.tier).toBe('jackpot');
    expect(pityJackpot.pityCount).toBe(0);
    expect(pityJackpot.detail).toContain('Pity');

    // Direct 5% roll jackpot
    const luckyJackpot = rollSurpriseReward('snake-zen', { score: 100, rng: () => 0.01, storage });
    expect(luckyJackpot.tier).toBe('jackpot');
    expect(luckyJackpot.detail).toContain('1-in-20');
  });

  it('#16 Race Your Ghost: records samples, saves PB only, interpolates live split', () => {
    const storage = createMemoryStorage();
    const rec = createGhostRecorder('cube-runner-3d', { sampleIntervalSec: 0.5 });
    recordGhostSample(rec, 0, 0);
    recordGhostSample(rec, 0.2, 5); // throttled by sampleIntervalSec
    recordGhostSample(rec, 1.0, 100);
    recordGhostSample(rec, 2.0, 200);
    expect(rec.samples).toHaveLength(3);

    expect(saveGhostIfBest(rec, 200, { storage })).toEqual({ saved: true, bestScore: 200 });
    expect(saveGhostIfBest(rec, 150, { storage })).toEqual({ saved: false, bestScore: 200 });

    const loaded = loadBestGhost('cube-runner-3d', { storage });
    expect(loaded.bestScore).toBe(200);

    const ahead = sampleGhostDelta(loaded, 1.5, 170);
    expect(ahead).toEqual({
      hasGhost: true,
      ghostValue: 150,
      delta: 20,
      ahead: true,
      label: '+20 vs PB',
    });

    const behind = sampleGhostDelta(loaded, 0, -5);
    expect(behind.ahead).toBe(false);
    expect(behind.label).toBe('-5 vs PB');

    expect(sampleGhostDelta(null, 1, 10).hasGhost).toBe(false);
    expect(saveGhostIfBest(createGhostRecorder('empty'), 10, { storage }).saved).toBe(false);
    expect(loadBestGhost('missing', { storage })).toBeNull();

    // lowerIsBetter & storage error resilience
    const reflexRec = createGhostRecorder('reaction-tap', { sampleIntervalSec: 0.1 });
    recordGhostSample(reflexRec, 0, 250);
    recordGhostSample(reflexRec, 1, 210);
    expect(saveGhostIfBest(reflexRec, 210, { storage, lowerIsBetter: true }).saved).toBe(true);
    expect(saveGhostIfBest(reflexRec, 190, { storage, lowerIsBetter: true }).saved).toBe(true);
    expect(sampleGhostDelta(loadBestGhost('reaction-tap', { storage }), 2, 180, { lowerIsBetter: true, unit: 'ms' }).label).toBe('+30ms vs PB');

    const badStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(loadBestGhost('bad', { storage: badStorage })).toBeNull();
    expect(saveGhostIfBest(reflexRec, 100, { storage: badStorage }).saved).toBe(false);
    expect(rollSurpriseReward('bad', { storage: badStorage, rng: () => 0.5 }).tier).toBe('small');
  });

  it('#17 Hidden Shortcut: requires spotting + skill execution for 10-15% bonus', () => {
    expect(evaluateHiddenShortcut({ spotted: false, skillScore: 0.9 })).toMatchObject({
      triggered: false,
      bonusPct: 0,
    });
    expect(evaluateHiddenShortcut({ spotted: true, skillScore: 0.4 })).toMatchObject({
      triggered: false,
      bonusPct: 0,
    });
    const hit = evaluateHiddenShortcut({ spotted: true, skillScore: 1.0 });
    expect(hit.triggered).toBe(true);
    expect(hit.bonusPct).toBe(15);
    expect(hit.label).toBe('Hidden Shortcut +15%');
  });

  it('#18 Tension & Release: alternates tension peaks with breathe rests and ends in climax', () => {
    const wave1 = evaluateSessionPacing(10, { peakSec: 24, restSec: 8, climaxWave: 3 });
    expect(wave1.phase).toBe('tension');
    expect(wave1.wave).toBe(1);

    const breathe = evaluateSessionPacing(26, { peakSec: 24, restSec: 8, climaxWave: 3 });
    expect(breathe.phase).toBe('breathe');
    expect(breathe.intensity).toBe(0.2);

    const climax = evaluateSessionPacing(70, { peakSec: 24, restSec: 8, climaxWave: 3 });
    expect(climax.phase).toBe('climax');
    expect(climax.isClimax).toBe(true);
    expect(climax.intensity).toBeGreaterThan(wave1.intensity);
  });

  it('#20 Systems That Collide: symmetric global element interaction rules', () => {
    expect(Object.keys(ELEMENTAL_RULES).length).toBeGreaterThanOrEqual(8);
    const a = resolveSystemCollision('fire', 'grass');
    const b = resolveSystemCollision('grass', 'fire');
    expect(a).toEqual(expect.objectContaining({ collided: true, reactionId: 'blaze', multiplier: 1.5 }));
    expect(b.reactionId).toBe('blaze');

    expect(resolveSystemCollision('oil', 'fire').reactionId).toBe('inferno');
    expect(resolveSystemCollision('frost', 'shock').reactionId).toBe('shatter');
    expect(resolveSystemCollision('fire', 'fire').collided).toBe(false);
    expect(resolveSystemCollision('fire', 'unknown').collided).toBe(false);
  });
});

describe('GameMechanicsOverlays & PostGameResultCard integration', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders MechanicsHudStrip chips and wires Bank + Dual-Use Energy actions', () => {
    const onBankPot = vi.fn();
    const onSpendEnergy = vi.fn();

    const { container, rerender } = render(React.createElement(MechanicsHudStrip));
    expect(container.firstChild).toBeNull();

    rerender(
      React.createElement(MechanicsHudStrip, {
        variant: 'dark',
        combo: { count: 3, multiplier: 3, ratio: 0.75 },
        pot: { unbanked: 70 },
        onBankPot,
        energy: { current: 70, max: 100, surviveCost: 50, overdriveCost: 60 },
        onSpendEnergy,
        ghostSplit: { hasGhost: true, ahead: true, label: '+14 vs PB' },
        powerSpike: { active: true, remainingSec: 2.2, isEndingSoon: true },
        pacing: { phase: 'breathe', wave: 1 },
      })
    );

    expect(screen.getByTestId('mechanics-combo-badge')).toHaveTextContent('x3');
    expect(screen.getByTestId('mechanics-pot-bar')).toHaveTextContent('+70');
    expect(screen.getByTestId('mechanics-ghost-split')).toHaveTextContent('+14 vs PB');
    expect(screen.getByTestId('mechanics-power-spike')).toHaveTextContent('Surge Ending 3s');
    expect(screen.getByTestId('mechanics-pacing-chip')).toHaveTextContent('Breather Beat');

    fireEvent.click(screen.getByTestId('mechanics-bank-pot-btn'));
    expect(onBankPot).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('mechanics-energy-survive-btn'));
    expect(onSpendEnergy).toHaveBeenCalledWith('survive');
    fireEvent.click(screen.getByTestId('mechanics-energy-overdrive-btn'));
    expect(onSpendEnergy).toHaveBeenCalledWith('overdrive');

    // Adaptive variant + behind ghost + active powerSpike (not ending soon) + climax pacing
    rerender(
      React.createElement(MechanicsHudStrip, {
        variant: 'adaptive',
        ghostSplit: { hasGhost: true, ahead: false, label: '-6 vs PB' },
        powerSpike: { active: true, remainingSec: 8, isEndingSoon: false },
        pacing: { phase: 'climax', wave: 3 },
      })
    );
    expect(screen.getByTestId('mechanics-power-spike')).toHaveTextContent('Power Surge 8s');
    expect(screen.getByTestId('mechanics-pacing-chip')).toHaveTextContent('Climax Wave 3');
  });

  it('renders PickOneOfThreeModal with synergy previews and 1/2/3 keyboard shortcuts', () => {
    const onSelect = vi.fn();
    const options = MECHANICS_PERK_POOL.slice(0, 3);
    const { container, rerender } = render(
      React.createElement(PickOneOfThreeModal, { open: false, options, onSelect })
    );
    expect(container.firstChild).toBeNull();

    rerender(
      React.createElement(PickOneOfThreeModal, {
        open: true,
        options,
        ownedPerks: [MECHANICS_PERK_POOL[6]],
        onSelect,
        variant: 'dark',
      })
    );

    expect(screen.getByTestId('pick-one-of-three-modal')).toBeInTheDocument();
    expect(screen.getByTestId('pick-perk-synergy-1')).toHaveTextContent('Synergy:');

    fireEvent.keyDown(window, { key: '2' });
    expect(onSelect).toHaveBeenCalledWith(options[1]);

    fireEvent.click(screen.getByTestId('pick-perk-card-3'));
    expect(onSelect).toHaveBeenCalledWith(options[2]);
  });

  it('renders SoCloseProgressBar and SurpriseRewardReveal with suspense timer', () => {
    vi.useFakeTimers();
    const progress = computeSoCloseProgress({ score: 850, personalBest: 900, targetGoal: 1000 });
    const reward = {
      tier: 'jackpot',
      title: 'Jackpot Vault Drop',
      detail: 'Rare 1-in-20 drop',
      xpBonus: 85,
      revealMs: 1400,
    };

    render(
      React.createElement(
        'div',
        null,
        React.createElement(SoCloseProgressBar, { progress }),
        React.createElement(SurpriseRewardReveal, { reward })
      )
    );

    expect(screen.getByTestId('so-close-progress-bar')).toHaveTextContent('85%');
    expect(screen.getByTestId('so-close-pb-marker')).toBeInTheDocument();
    expect(screen.getByTestId('surprise-reward-reveal')).toHaveAttribute('data-revealed', 'false');
    expect(screen.getByTestId('surprise-reward-reveal')).toHaveTextContent('Opening Run Bonus');

    act(() => {
      vi.advanceTimersByTime(1400);
    });

    expect(screen.getByTestId('surprise-reward-reveal')).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('surprise-reward-reveal')).toHaveTextContent('Jackpot Vault Drop');
    expect(screen.getByTestId('surprise-reward-reveal')).toHaveTextContent('+85 XP');

    // Null guards + dark variant non-jackpot + newBest progress bar
    const { container: c2 } = render(
      React.createElement(
        'div',
        null,
        React.createElement(SoCloseProgressBar, { progress: null }),
        React.createElement(SoCloseProgressBar, {
          variant: 'dark',
          progress: computeSoCloseProgress({ score: 1200, personalBest: 1000 }),
        }),
        React.createElement(SurpriseRewardReveal, { reward: null }),
        React.createElement(SurpriseRewardReveal, {
          variant: 'dark',
          instant: true,
          reward: { tier: 'small', title: 'Pocket Spark', detail: 'Bonus', xpBonus: 12 },
        })
      )
    );
    expect(c2).toHaveTextContent('Pocket Spark');
    expect(c2).toHaveTextContent('New personal best');
  });

  it('integrates SoClose, SurpriseReward, and Instant Retry (R) into PostGameResultCard', () => {
    const onPlayAgain = vi.fn();
    render(
      React.createElement(PostGameResultCard, {
        gameId: 'snake-zen',
        gameTitle: 'Snake Zen',
        score: 92,
        personalBest: 100,
        instantRewardReveal: true,
        onPlayAgain,
      })
    );

    expect(screen.getByTestId('so-close-progress-bar')).toHaveTextContent('92%');
    expect(screen.getByTestId('surprise-reward-reveal')).toHaveAttribute('data-revealed', 'true');
    fireEvent.keyDown(window, { key: 'r' });
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
  });
});
