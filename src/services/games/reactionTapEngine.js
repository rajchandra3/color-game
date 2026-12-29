import {
  HARD_COUNTER_META,
  HARD_COUNTER_TYPES,
  bankPressYourLuck,
  bustPressYourLuck,
  computeComebackAssist,
  computeSynergyMultiplier,
  createClosingSpace,
  createComboMeter,
  createDualUseEnergy,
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
  registerComboHit,
  resolveSystemCollision,
  rollPickOneOfThree,
  spendEnergy,
  stepPressYourLuck,
  stepTelegraphedThreat,
  tickClosingSpace,
  tickComboMeter,
  tickPowerSpike,
  triggerPowerSpike,
} from '../gameFeelMechanics.js';

export const REFLEX_ROUNDS = 5;
export const MIN_REFLEX_DELAY_MS = 1400;
export const MAX_REFLEX_DELAY_MS = 3600;

export function getRandomDelayMs(rng = Math.random) {
  const raw = Number(rng());
  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.5;
  return Math.round(MIN_REFLEX_DELAY_MS + clamped * (MAX_REFLEX_DELAY_MS - MIN_REFLEX_DELAY_MS));
}

export function getReflexRankLabel(avgMs) {
  const ms = Number(avgMs);
  if (!Number.isFinite(ms) || ms <= 0) return 'Chill';
  if (ms < 200) return 'Lightning';
  if (ms < 250) return 'Sharp';
  if (ms < 320) return 'Quick';
  return 'Chill';
}

export function summarizeReflexTimes(times = []) {
  const valid = Array.isArray(times)
    ? times.map((t) => Number(t)).filter((t) => Number.isFinite(t) && t > 0)
    : [];

  if (valid.length === 0) {
    return { avgMs: 0, bestMs: 0, rankLabel: 'Chill', count: 0 };
  }

  const sum = valid.reduce((acc, val) => acc + val, 0);
  const avgMs = Math.round(sum / valid.length);
  const bestMs = Math.round(Math.min(...valid));

  return {
    avgMs,
    bestMs,
    rankLabel: getReflexRankLabel(avgMs),
    count: valid.length,
  };
}

export function evaluatePulseRing(radiusNorm, targetMin = 0.42, targetMax = 0.58) {
  const r = Number(radiusNorm);
  const min = Number(targetMin);
  const max = Number(targetMax);

  if (!Number.isFinite(r) || !Number.isFinite(min) || !Number.isFinite(max) || r < min || r > max) {
    return { hit: false, grade: 'miss', points: 0 };
  }

  const mid = (min + max) / 2;
  const perfectHalfWindow = (max - min) * 0.28;
  if (Math.abs(r - mid) <= perfectHalfWindow) {
    return { hit: true, grade: 'perfect', points: 100 };
  }

  return { hit: true, grade: 'good', points: 50 };
}

export function getPulseRingSpeed(streak = 0) {
  const s = Math.max(0, Number(streak) || 0);
  return Math.min(0.92, 0.44 + s * 0.032);
}

/**
 * #4 Perfect Timing: <=100ms elite reflex grants 3x flash bonus while normal reflexes still score cleanly.
 */
export function evaluateEliteReflex(elapsedMs) {
  const ms = Math.max(0, Number(elapsedMs) || 0);
  const timing = evaluatePerfectTiming(ms, { perfectWindowMs: 100, goodWindowMs: 260 });
  return {
    ...timing,
    isElite: ms > 0 && ms <= 100,
    badgeLabel: ms > 0 && ms <= 100 ? 'Elite 3x Reflex' : timing.label,
  };
}

/**
 * #7 Hard Counters: 3-shape/color target counter loop (swift -> ranged -> heavy -> swift).
 */
export function pickPulseTargetCounter(streak = 0, rng = null) {
  const cycle = [HARD_COUNTER_TYPES.SWIFT, HARD_COUNTER_TYPES.RANGED, HARD_COUNTER_TYPES.HEAVY];
  const idx =
    typeof rng === 'function'
      ? Math.floor(Math.min(0.999999, Math.max(0, Number(rng()) || 0)) * cycle.length)
      : Math.abs(Math.floor(Number(streak) || 0)) % cycle.length;
  const type = cycle[idx] || HARD_COUNTER_TYPES.SWIFT;
  return {
    type,
    meta: HARD_COUNTER_META[type],
  };
}

/**
 * #9 Telegraphed Danger: decoy wind-up tell (0.6s windup -> 0.12s strike -> 0.8s punishable recover).
 */
export function createReflexDecoyThreat(id = 'reflex-decoy') {
  return createTelegraphedThreat({
    id,
    kind: 'decoy',
    windupSec: 0.6,
    strikeSec: 0.12,
    recoverSec: 0.8,
  });
}

export function stepReflexDecoyThreat(threat, dt = 0) {
  return stepTelegraphedThreat(threat, dt);
}

/**
 * #12 Closing Space: shrinking target zone announced early (starts at 0.42..0.58 so early hits match classic band).
 */
export function getClosingPulseBand(elapsedSec = 0, streak = 0) {
  const cfg = createClosingSpace({
    steps: [
      { atSec: 22, radius: 0.86, penalty: 1 },
      { atSec: 42, radius: 0.72, penalty: 2 },
      { atSec: 62, radius: 0.58, penalty: 3 },
    ],
    initialRadius: 1,
    announceLeadSec: 8,
  });
  const tick = tickClosingSpace(cfg, Math.max(0, Number(elapsedSec) || 0));
  const halfWidth = Math.max(0.045, 0.08 * tick.currentRadius - Math.min(0.012, Math.max(0, streak - 6) * 0.002));
  return {
    ...tick,
    targetMin: Number((0.5 - halfWidth).toFixed(3)),
    targetMax: Number((0.5 + halfWidth).toFixed(3)),
  };
}

/**
 * #17 Hidden Shortcut: double-tap glint bonus when player spots the glint and chains a crisp follow-up tap.
 */
export function evaluateDoubleTapShortcut(gapMs, spotted = true) {
  const gap = Math.max(0, Number(gapMs) || 0);
  const skillScore = gap > 0 && gap <= 220 ? 0.92 : gap <= 320 ? 0.72 : 0.3;
  return evaluateHiddenShortcut({ spotted, skillScore, minSkill: 0.65, baseBonusPct: 15 });
}

export function createReactionMechanicsState() {
  return {
    pot: createPressYourLuckPot({ baseStep: 20, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 3.2, maxMultiplier: 5, maxRepeatSameMove: 4 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    powerSpike: createPowerSpike({ durationSec: 8, warningSec: 3 }),
    slowMoCharges: 0,
    playerStance: HARD_COUNTER_TYPES.SWIFT,
    targetCounter: pickPulseTargetCounter(0),
    ownedPerks: [],
    pendingPerks: null,
    synergy: { multiplier: 1, activeSynergies: [], tagCounts: {} },
    unlockedToolIds: [],
    lastToolUnlock: null,
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 1, maxLives: 1 }),
    pacing: evaluateSessionPacing(0),
    lastReaction: null,
    lastShortcut: null,
    glintActive: false,
  };
}

export function applyReactionHitMechanics(
  mech,
  { grade = 'good', basePoints = 50, streak = 1, elapsedSec = 0, bestScore = 0, rng = Math.random } = {}
) {
  const curr = mech || createReactionMechanicsState();
  const isPerfect = grade === 'perfect';
  const riskEval = evaluateRiskReward({ risky: isPerfect, basePoints, riskMultiplier: 3, safeMultiplier: 1 });
  const counterEval = evaluateHardCounter(curr.playerStance, curr.targetCounter?.type);
  const nextPot = stepPressYourLuck(curr.pot, isPerfect ? 25 : 15);
  const nextCombo = registerComboHit(curr.combo, `${curr.playerStance}-${grade}`);
  const energyGain = isPerfect ? 26 : 16;
  const nextEnergy = earnEnergy(curr.energy, energyGain);
  const nextTarget = pickPulseTargetCounter(streak);
  const nextPacing = evaluateSessionPacing(elapsedSec);
  const reaction =
    curr.powerSpike?.active && isPerfect ? resolveSystemCollision('surge', 'risk') : null;
  const pendingPerks =
    streak >= 3 && streak % 3 === 0
      ? rollPickOneOfThree((curr.ownedPerks || []).map((p) => p.id), rng)
      : curr.pendingPerks;
  const toolEval = evaluateToolUnlocks(Math.max(bestScore, nextPot.banked + basePoints), curr.unlockedToolIds || []);
  const comeback = computeComebackAssist({
    currentScore: nextPot.banked,
    targetOrBest: Math.max(200, bestScore),
    livesRemaining: curr.slowMoCharges > 0 ? 2 : 1,
    maxLives: 2,
  });

  return {
    mechanics: {
      ...curr,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      targetCounter: nextTarget,
      pacing: nextPacing,
      pendingPerks,
      unlockedToolIds: toolEval.unlocked.map((t) => t.id),
      lastToolUnlock: toolEval.newlyUnlocked[0] || curr.lastToolUnlock,
      comeback,
      lastReaction: reaction?.collided ? reaction : curr.lastReaction,
      glintActive: streak >= 2 && streak % 2 === 0,
    },
    riskEval,
    counterEval,
    reaction,
  };
}

export function bankReactionPot(mech) {
  const curr = mech || createReactionMechanicsState();
  if (!curr.pot || curr.pot.unbanked <= 0) {
    return { mechanics: curr, bankedDelta: 0 };
  }
  const nextPot = bankPressYourLuck(curr.pot);
  const mult = Math.max(1, Number(curr.synergy?.multiplier) || 1);
  const payout = Math.round(nextPot.bankedDelta * mult);
  return {
    mechanics: { ...curr, pot: nextPot },
    bankedDelta: payout,
  };
}

export function bustReactionPot(mech) {
  const curr = mech || createReactionMechanicsState();
  return {
    ...curr,
    pot: bustPressYourLuck(curr.pot),
  };
}

export function spendReactionEnergy(mech, mode = 'survive') {
  const curr = mech || createReactionMechanicsState();
  const res = spendEnergy(curr.energy, mode);
  if (!res.spent) return { mechanics: curr, spent: false, mode: null };
  if (mode === 'survive') {
    return {
      mechanics: { ...curr, energy: res, slowMoCharges: (curr.slowMoCharges || 0) + 1 },
      spent: true,
      mode: 'survive',
    };
  }
  return {
    mechanics: {
      ...curr,
      energy: res,
      powerSpike: triggerPowerSpike(curr.powerSpike || createPowerSpike({ durationSec: 8, warningSec: 3 })),
    },
    spent: true,
    mode: 'overdrive',
  };
}

export function applyReactionPerk(mech, perk) {
  const curr = mech || createReactionMechanicsState();
  if (!perk) return curr;
  const owned = Array.isArray(curr.ownedPerks) ? curr.ownedPerks : [];
  const nextOwned = owned.some((p) => p.id === perk.id) ? owned : [...owned, perk];
  const synergy = computeSynergyMultiplier(nextOwned);
  return {
    ...curr,
    ownedPerks: nextOwned,
    pendingPerks: null,
    synergy,
    slowMoCharges: perk.id === 'aegis-buffer' ? (curr.slowMoCharges || 0) + 1 : curr.slowMoCharges || 0,
  };
}

export function tickReactionMechanics(mech, dt = 0, elapsedSec = 0) {
  const curr = mech || createReactionMechanicsState();
  return {
    ...curr,
    combo: tickComboMeter(curr.combo, dt),
    powerSpike: tickPowerSpike(curr.powerSpike, dt),
    pacing: evaluateSessionPacing(elapsedSec),
  };
}
