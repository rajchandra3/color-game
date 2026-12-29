import {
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

export const PAD_COLORS = [
  {
    id: 0,
    name: 'Coral',
    note: 'C4',
    hex: '#E5484D',
    softBg: 'bg-[#E5484D]/15 dark:bg-[#E5484D]/20',
    activeBg: 'bg-[#E5484D]',
    border: 'border-[#E5484D]/45',
    keyHint: '1',
  },
  {
    id: 1,
    name: 'Amber',
    note: 'D4',
    hex: '#E09F3E',
    softBg: 'bg-[#E09F3E]/15 dark:bg-[#E09F3E]/20',
    activeBg: 'bg-[#E09F3E]',
    border: 'border-[#E09F3E]/45',
    keyHint: '2',
  },
  {
    id: 2,
    name: 'Sage',
    note: 'E4',
    hex: '#2F9E66',
    softBg: 'bg-[#2F9E66]/15 dark:bg-[#2F9E66]/20',
    activeBg: 'bg-[#2F9E66]',
    border: 'border-[#2F9E66]/45',
    keyHint: '3',
  },
  {
    id: 3,
    name: 'Cobalt',
    note: 'G4',
    hex: '#2563EB',
    softBg: 'bg-[#2563EB]/15 dark:bg-[#2563EB]/20',
    activeBg: 'bg-[#2563EB]',
    border: 'border-[#2563EB]/45',
    keyHint: '4',
  },
  {
    id: 4,
    name: 'Indigo',
    note: 'A4',
    hex: '#6366F1',
    softBg: 'bg-[#6366F1]/15 dark:bg-[#6366F1]/20',
    activeBg: 'bg-[#6366F1]',
    border: 'border-[#6366F1]/45',
    keyHint: '5',
  },
  {
    id: 5,
    name: 'Plum',
    note: 'C5',
    hex: '#9333EA',
    softBg: 'bg-[#9333EA]/15 dark:bg-[#9333EA]/20',
    activeBg: 'bg-[#9333EA]',
    border: 'border-[#9333EA]/45',
    keyHint: '6',
  },
  {
    id: 6,
    name: 'Teal',
    note: 'D5',
    hex: '#0D9488',
    softBg: 'bg-[#0D9488]/15 dark:bg-[#0D9488]/20',
    activeBg: 'bg-[#0D9488]',
    border: 'border-[#0D9488]/45',
    keyHint: '7',
  },
  {
    id: 7,
    name: 'Rose',
    note: 'E5',
    hex: '#E11D48',
    softBg: 'bg-[#E11D48]/15 dark:bg-[#E11D48]/20',
    activeBg: 'bg-[#E11D48]',
    border: 'border-[#E11D48]/45',
    keyHint: '8',
  },
  {
    id: 8,
    name: 'Ochre',
    note: 'G5',
    hex: '#CA8A04',
    softBg: 'bg-[#CA8A04]/15 dark:bg-[#CA8A04]/20',
    activeBg: 'bg-[#CA8A04]',
    border: 'border-[#CA8A04]/45',
    keyHint: '9',
  },
];

export const PULSE_MODES = {
  zen: {
    key: 'zen',
    label: 'Zen',
    stepIntervalMs: 580,
    glowDurationMs: 360,
    scoreMultiplier: 1,
    description: 'Relaxed studio tempo',
  },
  speed: {
    key: 'speed',
    label: 'Speed (1.5x)',
    stepIntervalMs: 340,
    glowDurationMs: 210,
    scoreMultiplier: 1.5,
    description: 'Brisk tempo · 1.5x score',
  },
};

export function createSequence(length = 1, rng = Math.random) {
  const safeLen = Math.max(0, Math.floor(Number(length) || 0));
  const seq = [];
  for (let i = 0; i < safeLen; i += 1) {
    seq.push(Math.min(PAD_COLORS.length - 1, Math.floor(rng() * PAD_COLORS.length)));
  }
  return seq;
}

export function extendSequence(seq = [], rng = Math.random) {
  const base = Array.isArray(seq) ? [...seq] : [];
  const nextPad = Math.min(PAD_COLORS.length - 1, Math.floor(rng() * PAD_COLORS.length));
  base.push(nextPad);
  return base;
}

export function evaluateTap(seq, inputIndex, tappedPad) {
  if (!Array.isArray(seq) || inputIndex < 0 || inputIndex >= seq.length) {
    return {
      correct: false,
      completed: false,
      nextIndex: inputIndex,
      expectedPad: null,
    };
  }

  const expectedPad = seq[inputIndex];
  const correct = Number(tappedPad) === expectedPad;
  if (!correct) {
    return {
      correct: false,
      completed: false,
      nextIndex: inputIndex,
      expectedPad,
    };
  }

  const nextIndex = inputIndex + 1;
  return {
    correct: true,
    completed: nextIndex >= seq.length,
    nextIndex,
    expectedPad,
  };
}

export function computePulseScore(level, mode = 'zen') {
  const safeLevel = Math.max(0, Math.floor(Number(level) || 0));
  if (safeLevel === 0) return 0;
  const mult = mode === 'speed' ? PULSE_MODES.speed.scoreMultiplier : PULSE_MODES.zen.scoreMultiplier;
  return Math.round(safeLevel * 100 * mult);
}

export function computeCompletedLevels(currentLevel) {
  return Math.max(0, Math.floor(Number(currentLevel) || 0) - 1);
}

/**
 * #4 Perfect Timing: rhythmic beat-sync <=100ms window yields 3x bonus while normal taps still work.
 */
export function evaluateBeatSyncTiming(offsetMs) {
  return evaluatePerfectTiming(offsetMs, { perfectWindowMs: 100, goodWindowMs: 320 });
}

/**
 * #17 Hidden Shortcut: detects a glinting harmonic chord/adjacent pattern in the sequence.
 */
export function detectChordShortcut(seq = [], inputIndex = 0) {
  if (!Array.isArray(seq) || inputIndex < 1 || inputIndex >= seq.length) {
    return { isChordGlint: false, shortcut: evaluateHiddenShortcut({ spotted: false, skillScore: 0 }) };
  }
  const prevPad = seq[inputIndex - 1];
  const currPad = seq[inputIndex];
  const isHarmonic = currPad === prevPad || Math.abs(currPad - prevPad) === 3 || Math.abs(currPad - prevPad) === 1;
  return {
    isChordGlint: isHarmonic,
    shortcut: evaluateHiddenShortcut({ spotted: isHarmonic, skillScore: isHarmonic ? 0.85 : 0.2, baseBonusPct: 14 }),
  };
}

/**
 * #18 Tension & Release: escalating sequence peaks + calm breather beat every 4 levels.
 */
export function getMemoryPacingPhase(level = 1, elapsedSec = 0) {
  const base = evaluateSessionPacing(elapsedSec, { peakSec: 20, restSec: 7, climaxWave: 3 });
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  if (lvl >= 4 && lvl % 4 === 0) {
    return { ...base, phase: 'breathe', intensity: 0.45 };
  }
  return base;
}

export function createMemoryMechanicsState() {
  return {
    pot: createPressYourLuckPot({ baseStep: 25, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 3.6, maxMultiplier: 5, maxRepeatSameMove: 5 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    powerSpike: createPowerSpike({ durationSec: 10, warningSec: 3 }),
    doubleScoreActive: false,
    speedBetActive: false,
    threat: null,
    closingSpaceConfig: createClosingSpace({
      steps: [
        { atSec: 25, radius: 0.85, penalty: 1 },
        { atSec: 50, radius: 0.7, penalty: 2 },
      ],
      initialRadius: 1,
      announceLeadSec: 8,
    }),
    ownedPerks: [],
    pendingPerks: null,
    synergy: { multiplier: 1, activeSynergies: [], tagCounts: {} },
    unlockedToolIds: [],
    lastToolUnlock: null,
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 1, maxLives: 1 }),
    pacing: getMemoryPacingPhase(1, 0),
    counterType: HARD_COUNTER_TYPES.SWIFT,
    lastTiming: null,
    lastShortcut: null,
    lastReaction: null,
  };
}

export function stepMemoryMechanicsOnTap(
  mech,
  {
    padId = 0,
    offsetMs = 140,
    seq = [],
    inputIndex = 0,
    completedLevel = false,
    level = 1,
    elapsedSec = 0,
    bestLevel = 0,
    score = 0,
    rng = Math.random,
  } = {}
) {
  const curr = mech || createMemoryMechanicsState();
  const timing = evaluateBeatSyncTiming(offsetMs);
  const chord = detectChordShortcut(seq, inputIndex);
  const nextCombo = registerComboHit(curr.combo, `pad-${padId}`);
  const energyGain = timing.tier === 'perfect' ? 24 : 14;
  const nextEnergy = earnEnergy(curr.energy, energyGain);
  let nextPot = curr.pot;
  let nextPendingPerks = curr.pendingPerks;
  let nextDoubleScore = curr.doubleScoreActive;
  let bonusPoints = 0;

  if (completedLevel) {
    const riskEval = evaluateRiskReward({
      risky: Boolean(curr.speedBetActive),
      basePoints: 25,
      riskMultiplier: 3,
      safeMultiplier: 1,
    });
    nextPot = stepPressYourLuck(nextPot, riskEval.points);
    if (curr.doubleScoreActive || curr.powerSpike?.active) {
      bonusPoints += Math.round(50 * Math.max(1, curr.synergy?.multiplier || 1));
      nextDoubleScore = false;
    }
    if (level >= 3 && level % 3 === 0) {
      nextPendingPerks = rollPickOneOfThree((curr.ownedPerks || []).map((p) => p.id), rng);
    }
  }

  const counterEval = evaluateHardCounter(
    curr.counterType,
    padId % 3 === 0 ? HARD_COUNTER_TYPES.RANGED : HARD_COUNTER_TYPES.HEAVY
  );
  const reaction =
    timing.tier === 'perfect' && chord.isChordGlint
      ? resolveSystemCollision('precision', 'tempo')
      : null;
  const toolEval = evaluateToolUnlocks(score + nextPot.banked, curr.unlockedToolIds || []);
  const comeback = computeComebackAssist({
    currentScore: level,
    targetOrBest: Math.max(4, bestLevel),
    livesRemaining: 1,
    maxLives: 2,
  });

  return {
    mechanics: {
      ...curr,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      doubleScoreActive: nextDoubleScore,
      pendingPerks: nextPendingPerks,
      unlockedToolIds: toolEval.unlocked.map((t) => t.id),
      lastToolUnlock: toolEval.newlyUnlocked[0] || curr.lastToolUnlock,
      comeback,
      pacing: getMemoryPacingPhase(level, elapsedSec),
      lastTiming: timing,
      lastShortcut: chord.shortcut.triggered ? chord.shortcut : curr.lastShortcut,
      lastReaction: reaction?.collided ? reaction : curr.lastReaction,
    },
    timing,
    chord,
    counterEval,
    bonusPoints,
  };
}

export function bankMemoryPot(mech) {
  const curr = mech || createMemoryMechanicsState();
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

export function bustMemoryPot(mech) {
  const curr = mech || createMemoryMechanicsState();
  return {
    ...curr,
    pot: bustPressYourLuck(curr.pot),
    speedBetActive: false,
  };
}

export function spendMemoryEnergy(mech, mode = 'survive') {
  const curr = mech || createMemoryMechanicsState();
  const res = spendEnergy(curr.energy, mode);
  if (!res.spent) return { mechanics: curr, spent: false, mode: null };
  if (mode === 'survive') {
    // Energy Peek: replays sequence cleanly without ad
    return {
      mechanics: { ...curr, energy: res },
      spent: true,
      mode: 'survive',
    };
  }
  // Overdrive: 2x Score + 10s Harmonic Surge Power Spike
  return {
    mechanics: {
      ...curr,
      energy: res,
      doubleScoreActive: true,
      powerSpike: triggerPowerSpike(curr.powerSpike || createPowerSpike({ durationSec: 10, warningSec: 3 })),
    },
    spent: true,
    mode: 'overdrive',
  };
}

export function applyMemoryPerk(mech, perk) {
  const curr = mech || createMemoryMechanicsState();
  if (!perk) return curr;
  const owned = Array.isArray(curr.ownedPerks) ? curr.ownedPerks : [];
  const nextOwned = owned.some((p) => p.id === perk.id) ? owned : [...owned, perk];
  const synergy = computeSynergyMultiplier(nextOwned);
  return {
    ...curr,
    ownedPerks: nextOwned,
    pendingPerks: null,
    synergy,
  };
}

export function stepMemoryThreatAndTimers(mech, dt = 0, elapsedSec = 0, level = 1) {
  const curr = mech || createMemoryMechanicsState();
  const threat = curr.threat ? stepTelegraphedThreat(curr.threat, dt) : null;
  const closingSpace = tickClosingSpace(curr.closingSpaceConfig, elapsedSec);
  return {
    ...curr,
    combo: tickComboMeter(curr.combo, dt),
    powerSpike: tickPowerSpike(curr.powerSpike, dt),
    threat: threat && threat.phase !== 'done' ? threat : null,
    closingSpace,
    pacing: getMemoryPacingPhase(level, elapsedSec),
  };
}
