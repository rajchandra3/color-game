/**
 * Core Game-Feel Mechanics — Pure deterministic primitives implementing
 * all 20 arcade game-design mechanics across Two Minute Break.
 * Zero React or Three.js dependencies.
 */

function getSafeStorage(storage) {
  if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
    return storage;
  }
  if (typeof window !== 'undefined' && window?.localStorage) {
    return window.localStorage;
  }
  return null;
}

/* ============================================================================
 * #1 Risk & Reward
 * ============================================================================ */
export function evaluateRiskReward({
  risky = false,
  basePoints = 10,
  riskMultiplier = 3,
  safeMultiplier = 1,
} = {}) {
  const safeBase = Math.max(0, Number(basePoints) || 0);
  const multiplier = risky ? Math.max(1, Number(riskMultiplier) || 3) : Math.max(0.5, Number(safeMultiplier) || 1);
  const points = Math.round(safeBase * multiplier);
  return {
    risky: Boolean(risky),
    multiplier,
    points,
    label: risky ? `Risk Bonus x${multiplier}` : 'Safe Route',
  };
}

/* ============================================================================
 * #2 Press Your Luck (Exponential pot, manual Bank ONLY, slip busts all)
 * ============================================================================ */
export function createPressYourLuckPot({ baseStep = 10, maxStepMultiplier = 16 } = {}) {
  const cleanBase = Math.max(1, Math.round(Number(baseStep) || 10));
  const cleanMax = Math.max(1, Math.round(Number(maxStepMultiplier) || 16));
  return {
    unbanked: 0,
    banked: 0,
    step: 0,
    baseStep: cleanBase,
    maxStepMultiplier: cleanMax,
    nextStepValue: cleanBase,
    banks: 0,
    busts: 0,
  };
}

export function stepPressYourLuck(pot, baseStepOverride) {
  const current = pot || createPressYourLuckPot();
  const base = Math.max(1, Math.round(Number(baseStepOverride ?? current.baseStep) || 10));
  const maxMult = Math.max(1, Number(current.maxStepMultiplier) || 16);
  const stepMult = Math.min(maxMult, Math.pow(2, current.step));
  const added = base * stepMult;
  const nextStep = current.step + 1;
  const nextMult = Math.min(maxMult, Math.pow(2, nextStep));
  return {
    ...current,
    baseStep: base,
    unbanked: current.unbanked + added,
    step: nextStep,
    lastStepValue: added,
    nextStepValue: base * nextMult,
  };
}

export function bankPressYourLuck(pot) {
  const current = pot || createPressYourLuckPot();
  const bankedDelta = Math.max(0, Number(current.unbanked) || 0);
  return {
    ...current,
    banked: current.banked + bankedDelta,
    unbanked: 0,
    step: 0,
    nextStepValue: current.baseStep,
    banks: current.banks + (bankedDelta > 0 ? 1 : 0),
    bankedDelta,
  };
}

export function bustPressYourLuck(pot) {
  const current = pot || createPressYourLuckPot();
  const lostAmount = Math.max(0, Number(current.unbanked) || 0);
  return {
    ...current,
    unbanked: 0,
    step: 0,
    nextStepValue: current.baseStep,
    busts: current.busts + (lostAmount > 0 ? 1 : 0),
    lostAmount,
  };
}

/* ============================================================================
 * #3 Combo Meter (Draining timer + anti-spam repeat guard)
 * ============================================================================ */
export function createComboMeter({
  decaySec = 2.4,
  maxMultiplier = 5,
  maxRepeatSameMove = 3,
} = {}) {
  const cleanDecay = Math.max(0.4, Number(decaySec) || 2.4);
  return {
    count: 0,
    multiplier: 1,
    remainingSec: 0,
    decaySec: cleanDecay,
    maxMultiplier: Math.max(2, Math.floor(Number(maxMultiplier) || 5)),
    maxRepeatSameMove: Math.max(1, Math.floor(Number(maxRepeatSameMove) || 3)),
    ratio: 0,
    pitchStep: 0,
    heatLevel: 0,
    lastMoveTag: null,
    repeatCount: 0,
    spamCapped: false,
  };
}

export function registerComboHit(meter, moveTag = 'hit') {
  const current = meter || createComboMeter();
  const normalizedTag = String(moveTag || 'hit').trim().toLowerCase();
  const sameMove = current.lastMoveTag !== null && current.lastMoveTag === normalizedTag;
  const nextRepeatCount = sameMove ? current.repeatCount + 1 : 1;

  if (nextRepeatCount > current.maxRepeatSameMove) {
    return {
      ...current,
      repeatCount: nextRepeatCount,
      spamCapped: true,
    };
  }

  const nextCount = current.count + 1;
  const nextMultiplier = Math.min(current.maxMultiplier, nextCount);
  const nextHeat = Math.min(4, Math.floor((nextCount - 1) / 2));
  return {
    ...current,
    count: nextCount,
    multiplier: nextMultiplier,
    remainingSec: current.decaySec,
    ratio: 1,
    pitchStep: Math.min(12, nextCount),
    heatLevel: nextHeat,
    lastMoveTag: normalizedTag,
    repeatCount: nextRepeatCount,
    spamCapped: false,
  };
}

export function tickComboMeter(meter, dt = 0) {
  const current = meter || createComboMeter();
  const delta = Math.max(0, Number(dt) || 0);
  if (current.count <= 0 || delta === 0) {
    return {
      ...current,
      ratio: current.decaySec > 0 ? Math.max(0, Math.min(1, current.remainingSec / current.decaySec)) : 0,
    };
  }
  const nextRemaining = current.remainingSec - delta;
  if (nextRemaining <= 0) {
    return createComboMeter({
      decaySec: current.decaySec,
      maxMultiplier: current.maxMultiplier,
      maxRepeatSameMove: current.maxRepeatSameMove,
    });
  }
  return {
    ...current,
    remainingSec: Number(nextRemaining.toFixed(4)),
    ratio: Math.max(0, Math.min(1, nextRemaining / current.decaySec)),
  };
}

/* ============================================================================
 * #4 Perfect Timing (~100ms window for 3x, normal Good still works at 1x)
 * ============================================================================ */
export function evaluatePerfectTiming(
  offsetMs,
  { perfectWindowMs = 100, goodWindowMs = 260 } = {}
) {
  const rawOffset = Number(offsetMs);
  const signedOffset = Number.isFinite(rawOffset) ? rawOffset : goodWindowMs + 1;
  const absOffset = Math.abs(signedOffset);
  const pWin = Math.max(10, Number(perfectWindowMs) || 100);
  const gWin = Math.max(pWin, Number(goodWindowMs) || 260);

  if (absOffset <= pWin) {
    return { tier: 'perfect', multiplier: 3, offsetMs: absOffset, label: 'Perfect x3' };
  }
  if (absOffset <= gWin) {
    return { tier: 'good', multiplier: 1, offsetMs: absOffset, label: 'Good' };
  }
  return {
    tier: 'miss',
    multiplier: 0,
    offsetMs: absOffset,
    label: signedOffset < 0 ? 'Early' : 'Late',
  };
}

/* ============================================================================
 * #5 Pick One of Three + #6 Synergy + #19 Tools That Open the World
 * ============================================================================ */
export const MECHANICS_PERK_POOL = Object.freeze([
  Object.freeze({
    id: 'blaze-gamble',
    name: 'Blaze Gamble',
    type: 'risk',
    description: 'Risky plays ignite a burning trail that raises pot growth.',
    tags: Object.freeze(['flame', 'risk']),
    reactsTo: Object.freeze(['tempo', 'oil', 'wind']),
  }),
  Object.freeze({
    id: 'metronome-edge',
    name: 'Metronome Edge',
    type: 'tempo',
    description: 'Extends the combo decay window and sharpens Perfect timing.',
    tags: Object.freeze(['tempo', 'precision']),
    reactsTo: Object.freeze(['flame', 'risk']),
  }),
  Object.freeze({
    id: 'prism-magnet',
    name: 'Prism Magnet',
    type: 'economy',
    description: 'Pulls nearby pickups and boosts banked pot payouts.',
    tags: Object.freeze(['magnet', 'economy']),
    reactsTo: Object.freeze(['surge', 'power']),
  }),
  Object.freeze({
    id: 'aegis-buffer',
    name: 'Aegis Buffer',
    type: 'survival',
    description: 'Absorbs one slip without busting your unbanked pot.',
    tags: Object.freeze(['shield', 'survival']),
    reactsTo: Object.freeze(['frost', 'economy']),
  }),
  Object.freeze({
    id: 'overdrive-core',
    name: 'Overdrive Core',
    type: 'power',
    description: 'Active hits charge Dual-Use Energy faster and extend Power Spike.',
    tags: Object.freeze(['surge', 'power']),
    reactsTo: Object.freeze(['magnet', 'risk']),
  }),
  Object.freeze({
    id: 'phase-grapple',
    name: 'Phase Grapple',
    type: 'tool',
    description: 'Unlocks shortcut lanes and grants a quick-recovery dash.',
    tags: Object.freeze(['tool', 'shortcut']),
    reactsTo: Object.freeze(['wind', 'tempo']),
  }),
  Object.freeze({
    id: 'slick-catalyst',
    name: 'Slick Catalyst',
    type: 'catalyst',
    description: 'Coats targets in oil so flame triggers multiply score bursts.',
    tags: Object.freeze(['oil', 'risk']),
    reactsTo: Object.freeze(['flame', 'surge']),
  }),
  Object.freeze({
    id: 'frost-lens',
    name: 'Frost Lens',
    type: 'control',
    description: 'Slows telegraphed danger wind-ups for cleaner counters.',
    tags: Object.freeze(['frost', 'precision']),
    reactsTo: Object.freeze(['shock', 'shield']),
  }),
  Object.freeze({
    id: 'tailwind-arc',
    name: 'Tailwind Arc',
    type: 'mobility',
    description: 'Spreads momentum across chains and speeds recovery frames.',
    tags: Object.freeze(['wind', 'tempo']),
    reactsTo: Object.freeze(['flame', 'tool']),
  }),
]);

export function rollPickOneOfThree(ownedIds = [], rng = Math.random, pool = MECHANICS_PERK_POOL) {
  const ownedSet = new Set(Array.isArray(ownedIds) ? ownedIds : []);
  const source = Array.isArray(pool) && pool.length > 0 ? pool : MECHANICS_PERK_POOL;
  const available = source.filter((p) => !ownedSet.has(p.id));
  const candidates = available.length >= 3 ? [...available] : [...source];

  // Deterministic Fisher-Yates shuffle using provided rng
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.999999, Math.max(0, Number(rng()) || 0));
    const j = Math.floor(r * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const picked = [];
  const usedTypes = new Set();
  for (const perk of candidates) {
    if (picked.length >= 3) break;
    if (!usedTypes.has(perk.type)) {
      picked.push(perk);
      usedTypes.add(perk.type);
    }
  }
  // Fallback if pool had fewer than 3 distinct types
  for (const perk of candidates) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.id === perk.id)) {
      picked.push(perk);
    }
  }
  return picked;
}

const SYNERGY_PAIR_DEFS = Object.freeze([
  { id: 'inferno-chain', tags: ['flame', 'oil'], factor: 1.6, label: 'Inferno Chain' },
  { id: 'firestorm-rush', tags: ['flame', 'wind'], factor: 1.45, label: 'Firestorm Rush' },
  { id: 'blaze-tempo', tags: ['flame', 'tempo'], factor: 1.35, label: 'Blaze Tempo' },
  { id: 'razor-edge', tags: ['risk', 'precision'], factor: 1.4, label: 'Razor Edge' },
  { id: 'overdrive-pull', tags: ['magnet', 'surge'], factor: 1.35, label: 'Overdrive Pull' },
  { id: 'pathfinder-flow', tags: ['tool', 'tempo'], factor: 1.3, label: 'Pathfinder Flow' },
  { id: 'cryo-aegis', tags: ['frost', 'shield'], factor: 1.3, label: 'Cryo Aegis' },
  { id: 'high-voltage-risk', tags: ['risk', 'surge'], factor: 1.4, label: 'Surge Gamble' },
]);

export function computeSynergyMultiplier(ownedPerks = []) {
  const resolved = (Array.isArray(ownedPerks) ? ownedPerks : [])
    .map((item) => (typeof item === 'string' ? MECHANICS_PERK_POOL.find((p) => p.id === item) : item))
    .filter(Boolean);

  const tagCounts = {};
  for (const perk of resolved) {
    const tags = Array.isArray(perk.tags) ? perk.tags : [];
    for (const rawTag of tags) {
      const tag = String(rawTag).toLowerCase();
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }

  let multiplier = 1;
  const activeSynergies = [];

  for (const rule of SYNERGY_PAIR_DEFS) {
    const [a, b] = rule.tags;
    if ((tagCounts[a] || 0) >= 1 && (tagCounts[b] || 0) >= 1) {
      multiplier *= rule.factor;
      activeSynergies.push({
        id: rule.id,
        label: rule.label,
        factor: rule.factor,
        tags: [a, b],
      });
    }
  }

  for (const [tag, count] of Object.entries(tagCounts)) {
    if (count >= 2) {
      const stackFactor = Number((1 + (count - 1) * 0.2).toFixed(2));
      multiplier *= stackFactor;
      activeSynergies.push({
        id: `stack-${tag}`,
        label: `${tag.charAt(0).toUpperCase()}${tag.slice(1)} Resonance`,
        factor: stackFactor,
        tags: [tag],
      });
    }
  }

  return {
    multiplier: Number(multiplier.toFixed(2)),
    activeSynergies,
    tagCounts,
  };
}

export const TOOL_UNLOCK_DEFS = Object.freeze([
  Object.freeze({
    id: 'shortcut-lens',
    name: 'Shortcut Lens',
    unlockAtScore: 150,
    previewHint: 'Reach 150 pts to reveal hidden shortcut glints across runs',
    description: 'Highlights hidden shortcut gaps and boosts precision reads everywhere.',
    tags: Object.freeze(['tool', 'shortcut']),
  }),
  Object.freeze({
    id: 'phase-dash',
    name: 'Phase Dash',
    unlockAtScore: 400,
    previewHint: 'Reach 400 pts to unlock Phase Dash for risky shortcuts and escapes',
    description: 'Crosses high-risk gaps and turns close calls into combo extenders.',
    tags: Object.freeze(['tool', 'tempo']),
  }),
  Object.freeze({
    id: 'surge-anchor',
    name: 'Surge Anchor',
    unlockAtScore: 800,
    previewHint: 'Reach 800 pts to unlock Surge Anchor for safer pot banking',
    description: 'Protects half of an unbanked pot once per run and accelerates energy charge.',
    tags: Object.freeze(['tool', 'surge']),
  }),
]);

export function evaluateToolUnlocks(score = 0, previouslyUnlockedIds = []) {
  const safeScore = Math.max(0, Number(score) || 0);
  const prevSet = new Set(Array.isArray(previouslyUnlockedIds) ? previouslyUnlockedIds : []);
  const unlocked = [];
  const lockedPreview = [];
  const newlyUnlocked = [];

  for (const tool of TOOL_UNLOCK_DEFS) {
    if (prevSet.has(tool.id) || safeScore >= tool.unlockAtScore) {
      unlocked.push(tool);
      if (!prevSet.has(tool.id)) {
        newlyUnlocked.push(tool);
      }
    } else {
      lockedPreview.push({
        ...tool,
        remainingScore: tool.unlockAtScore - safeScore,
      });
    }
  }
  return { unlocked, lockedPreview, newlyUnlocked };
}

/* ============================================================================
 * #7 Hard Counters (3-type loop: swift > ranged > heavy > swift)
 * ============================================================================ */
export const HARD_COUNTER_TYPES = Object.freeze({
  SWIFT: 'swift',
  RANGED: 'ranged',
  HEAVY: 'heavy',
});

export const HARD_COUNTER_META = Object.freeze({
  swift: Object.freeze({ label: 'Swift', shape: 'chevron', color: '#00E5FF', beats: 'ranged', weakTo: 'heavy' }),
  ranged: Object.freeze({ label: 'Ranged', shape: 'diamond', color: '#FFC928', beats: 'heavy', weakTo: 'swift' }),
  heavy: Object.freeze({ label: 'Heavy', shape: 'hexagon', color: '#FF5E7E', beats: 'swift', weakTo: 'ranged' }),
});

export function evaluateHardCounter(playerType, threatType) {
  const p = String(playerType || '').toLowerCase();
  const t = String(threatType || '').toLowerCase();
  const meta = HARD_COUNTER_META[p];
  if (!meta || !HARD_COUNTER_META[t]) {
    return { outcome: 'neutral', multiplier: 1, label: 'Neutral' };
  }
  if (meta.beats === t) {
    return { outcome: 'advantage', multiplier: 1.5, label: 'Counter x1.5' };
  }
  if (meta.weakTo === t) {
    return { outcome: 'disadvantage', multiplier: 0.75, label: 'Resisted x0.75' };
  }
  return { outcome: 'neutral', multiplier: 1, label: 'Even' };
}

/* ============================================================================
 * #8 One Resource, Two Uses (Active play only, zero passive regen)
 * ============================================================================ */
export function createDualUseEnergy({
  max = 100,
  initial = 0,
  surviveCost = 50,
  overdriveCost = 60,
} = {}) {
  const cleanMax = Math.max(10, Number(max) || 100);
  const cleanInit = Math.max(0, Math.min(cleanMax, Number(initial) || 0));
  return {
    current: cleanInit,
    max: cleanMax,
    surviveCost: Math.max(1, Math.min(cleanMax, Number(surviveCost) || 50)),
    overdriveCost: Math.max(1, Math.min(cleanMax, Number(overdriveCost) || 60)),
    uses: { survive: 0, overdrive: 0 },
  };
}

export function earnEnergy(state, amount = 0) {
  const current = state || createDualUseEnergy();
  const gain = Math.max(0, Number(amount) || 0);
  if (gain <= 0) return { ...current };
  return {
    ...current,
    current: Math.min(current.max, Math.round((current.current + gain) * 100) / 100),
  };
}

export function spendEnergy(state, mode, costOverride) {
  const current = state || createDualUseEnergy();
  if (mode !== 'survive' && mode !== 'overdrive') {
    return { ...current, spent: false, mode: null, cost: 0 };
  }
  const defaultCost = mode === 'survive' ? current.surviveCost : current.overdriveCost;
  const cost = Math.max(1, Number(costOverride ?? defaultCost) || defaultCost);
  if (current.current < cost) {
    return { ...current, spent: false, mode: null, cost };
  }
  return {
    ...current,
    current: Math.max(0, Math.round((current.current - cost) * 100) / 100),
    uses: {
      ...current.uses,
      [mode]: (current.uses?.[mode] || 0) + 1,
    },
    spent: true,
    mode,
    cost,
  };
}

/* ============================================================================
 * #9 Telegraphed Danger (Windup 0.6s -> Strike 0.12s -> Recover 0.8s)
 * ============================================================================ */
export function createTelegraphedThreat({
  id = 'threat',
  kind = 'strike',
  windupSec = 0.6,
  strikeSec = 0.12,
  recoverSec = 0.8,
} = {}) {
  return {
    id,
    kind,
    windupSec: Math.max(0.1, Number(windupSec) || 0.6),
    strikeSec: Math.max(0.05, Number(strikeSec) || 0.12),
    recoverSec: Math.max(0.1, Number(recoverSec) || 0.8),
    elapsedSec: 0,
    phase: 'windup',
    cueProgress: 0,
    punishable: false,
    dangerActive: false,
  };
}

export function stepTelegraphedThreat(threat, dt = 0) {
  const current = threat || createTelegraphedThreat();
  const elapsedSec = Number((current.elapsedSec + Math.max(0, Number(dt) || 0)).toFixed(4));
  const strikeEnd = current.windupSec + current.strikeSec;
  const totalEnd = strikeEnd + current.recoverSec;

  if (elapsedSec < current.windupSec) {
    return {
      ...current,
      elapsedSec,
      phase: 'windup',
      cueProgress: Math.min(1, elapsedSec / current.windupSec),
      punishable: false,
      dangerActive: false,
    };
  }
  if (elapsedSec < strikeEnd) {
    return {
      ...current,
      elapsedSec,
      phase: 'strike',
      cueProgress: Math.min(1, (elapsedSec - current.windupSec) / current.strikeSec),
      punishable: false,
      dangerActive: true,
    };
  }
  if (elapsedSec < totalEnd) {
    return {
      ...current,
      elapsedSec,
      phase: 'recover',
      cueProgress: Math.min(1, (elapsedSec - strikeEnd) / current.recoverSec),
      punishable: true,
      dangerActive: false,
    };
  }
  return {
    ...current,
    elapsedSec,
    phase: 'done',
    cueProgress: 1,
    punishable: false,
    dangerActive: false,
  };
}

/* ============================================================================
 * #10 The Power Spike (Timed surge + 3s ending warning)
 * ============================================================================ */
export function createPowerSpike({ durationSec = 10, warningSec = 3 } = {}) {
  const cleanDuration = Math.max(1, Number(durationSec) || 10);
  const cleanWarning = Math.max(0.5, Math.min(cleanDuration, Number(warningSec) || 3));
  return {
    active: false,
    durationSec: cleanDuration,
    warningSec: cleanWarning,
    remainingSec: 0,
    isEndingSoon: false,
    ratio: 0,
    activations: 0,
  };
}

export function triggerPowerSpike(state, overrides = {}) {
  const current = state || createPowerSpike();
  const durationSec = Math.max(1, Number(overrides.durationSec ?? current.durationSec) || 10);
  const warningSec = Math.max(0.5, Math.min(durationSec, Number(overrides.warningSec ?? current.warningSec) || 3));
  return {
    ...current,
    active: true,
    durationSec,
    warningSec,
    remainingSec: durationSec,
    isEndingSoon: durationSec <= warningSec,
    ratio: 1,
    activations: (current.activations || 0) + 1,
  };
}

export function tickPowerSpike(state, dt = 0) {
  const current = state || createPowerSpike();
  if (!current.active) return { ...current };
  const nextRemaining = current.remainingSec - Math.max(0, Number(dt) || 0);
  if (nextRemaining <= 0) {
    return {
      ...current,
      active: false,
      remainingSec: 0,
      isEndingSoon: false,
      ratio: 0,
    };
  }
  return {
    ...current,
    remainingSec: Number(nextRemaining.toFixed(4)),
    isEndingSoon: nextRemaining <= current.warningSec,
    ratio: Math.max(0, Math.min(1, nextRemaining / current.durationSec)),
  };
}

/* ============================================================================
 * #11 The Comeback (Scales down to 0 as player catches up; never auto-win)
 * ============================================================================ */
export function computeComebackAssist({
  currentScore = 0,
  targetOrBest = 0,
  livesRemaining = 1,
  maxLives = 3,
} = {}) {
  const score = Math.max(0, Number(currentScore) || 0);
  const target = Math.max(0, Number(targetOrBest) || 0);
  const maxL = Math.max(1, Number(maxLives) || 1);
  const remL = Math.max(0, Math.min(maxL, Number(livesRemaining) ?? maxL));

  const scoreDeficit = target > 0 && score < target ? (target - score) / target : 0;
  const lifeDeficit = maxL > 1 ? (maxL - remL) / (maxL - 1) : 0;

  // Weighted deficit fades to 0 when caught up on score and full lives
  const rawDeficit = target > 0 ? scoreDeficit * 0.65 + lifeDeficit * 0.35 : lifeDeficit;
  const deficitRatio = Number(Math.max(0, Math.min(1, rawDeficit)).toFixed(3));
  const boostChance = Number(Math.min(0.35, deficitRatio * 0.35).toFixed(3));
  const active = boostChance >= 0.08;

  return {
    deficitRatio,
    boostChance,
    active,
    label: active ? 'Comeback Boost' : '',
  };
}

/* ============================================================================
 * #12 The Closing Space (Stepped shrink, advance warning, escalating penalty)
 * ============================================================================ */
const DEFAULT_CLOSING_STEPS = Object.freeze([
  Object.freeze({ atSec: 20, radius: 0.85, penalty: 1 }),
  Object.freeze({ atSec: 40, radius: 0.68, penalty: 2 }),
  Object.freeze({ atSec: 60, radius: 0.52, penalty: 3 }),
]);

export function createClosingSpace({
  steps = DEFAULT_CLOSING_STEPS,
  initialRadius = 1,
  announceLeadSec = 8,
} = {}) {
  const normalized = (Array.isArray(steps) && steps.length > 0 ? steps : DEFAULT_CLOSING_STEPS)
    .map((s) => ({
      atSec: Math.max(0, Number(s.atSec) || 0),
      radius: Math.max(0.1, Number(s.radius) || 0.5),
      penalty: Math.max(1, Number(s.penalty) || 1),
    }))
    .sort((a, b) => a.atSec - b.atSec);

  return {
    steps: normalized,
    initialRadius: Math.max(0.1, Number(initialRadius) || 1),
    announceLeadSec: Math.max(1, Number(announceLeadSec) || 8),
  };
}

export function tickClosingSpace(state, elapsedSec = 0) {
  const cfg = state || createClosingSpace();
  const t = Math.max(0, Number(elapsedSec) || 0);
  let currentRadius = cfg.initialRadius;
  let stepIndex = 0;
  let outsidePenalty = 0;
  let nextStep = null;

  for (let i = 0; i < cfg.steps.length; i += 1) {
    const step = cfg.steps[i];
    if (t >= step.atSec) {
      currentRadius = step.radius;
      outsidePenalty = step.penalty;
      stepIndex = i + 1;
    } else {
      nextStep = step;
      break;
    }
  }

  const secondsToShrink = nextStep ? Number((nextStep.atSec - t).toFixed(2)) : null;
  const warningActive = nextStep !== null && secondsToShrink <= cfg.announceLeadSec;

  return {
    currentRadius,
    nextRadius: nextStep ? nextStep.radius : currentRadius,
    warningActive,
    secondsToShrink,
    stepIndex,
    outsidePenalty,
  };
}

/* ============================================================================
 * #13 So Close (100% honest real math, NEVER faked)
 * ============================================================================ */
export function computeSoCloseProgress({
  score = 0,
  personalBest = 0,
  targetGoal = 0,
  unit = 'pts',
  lowerIsBetter = false,
} = {}) {
  const current = Math.max(0, Number(score) || 0);
  const pb = Math.max(0, Number(personalBest) || 0);
  const explicitGoal = Math.max(0, Number(targetGoal) || 0);
  const goal = explicitGoal > 0 ? explicitGoal : pb;
  const cleanUnit = unit ? ` ${unit}` : '';

  if (goal <= 0) {
    return {
      percent: current > 0 ? 100 : 0,
      current,
      goal: 0,
      pbPercent: null,
      remaining: 0,
      isNewBest: current > 0,
      isSoClose: false,
      label: current > 0 ? 'First benchmark set' : 'Set your first benchmark',
    };
  }

  if (lowerIsBetter) {
    const isNewBest = current > 0 && (pb <= 0 || current < pb);
    const ratio = current > 0 ? Math.min(1, goal / current) : 0;
    const percent = Math.round(ratio * 100);
    const remaining = Math.max(0, Math.round(current - goal));
    const pbPercent = pb > 0 ? Math.min(100, Math.round((goal / pb) * 100)) : null;
    const isSoClose = !isNewBest && percent >= 80 && remaining > 0;
    const label = isNewBest
      ? 'New personal best'
      : remaining > 0
        ? `${percent}% of target · ${remaining}${cleanUnit} to shave`
        : 'Target matched';
    return {
      percent,
      current,
      goal,
      pbPercent,
      remaining,
      isNewBest,
      isSoClose,
      label,
    };
  }

  const percent = Math.min(100, Math.max(0, Math.round((current / goal) * 100)));
  const pbPercent = pb > 0 ? Math.min(100, Math.max(0, Math.round((pb / goal) * 100))) : null;
  const remaining = Math.max(0, Math.round(goal - current));
  const isNewBest = pb > 0 ? current > pb : current > 0;
  const isSoClose = !isNewBest && percent >= 75 && remaining > 0;

  let label;
  if (isNewBest) {
    label = 'New personal best';
  } else if (remaining === 0) {
    label = 'Matched target';
  } else {
    const goalName = explicitGoal > 0 && explicitGoal !== pb ? 'goal' : 'personal best';
    label = `${percent}% to ${goalName} · ${remaining.toLocaleString()}${cleanUnit} away`;
  }

  return {
    percent,
    current,
    goal,
    pbPercent,
    remaining,
    isNewBest,
    isSoClose,
    label,
  };
}

/* ============================================================================
 * #14 Instant Retry (<1s in-memory retry on R or Enter)
 * ============================================================================ */
export function bindInstantRetryKey(
  onRetry,
  {
    win = typeof window !== 'undefined' ? window : null,
    enabled = true,
    keys = ['r', 'R', 'Enter'],
  } = {}
) {
  if (!enabled || !win || typeof win.addEventListener !== 'function' || typeof onRetry !== 'function') {
    return () => {};
  }

  const allowedKeys = new Set(keys);
  const handleKeyDown = (event) => {
    if (!event || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (!allowedKeys.has(event.key)) return;

    const target = event.target;
    const tag = String(target?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
      return;
    }
    // Avoid double-triggering Enter when user is pressing Enter on a focused button/link
    if (event.key === 'Enter' && (tag === 'BUTTON' || tag === 'A')) {
      return;
    }

    event.preventDefault?.();
    onRetry();
  };

  win.addEventListener('keydown', handleKeyDown);
  return () => {
    win.removeEventListener?.('keydown', handleKeyDown);
  };
}

/* ============================================================================
 * #15 The Surprise Reward (Always drops something, ~5% Jackpot, pity at 30)
 * ============================================================================ */
export const SURPRISE_REWARD_PITY_LIMIT = 30;
export const SURPRISE_REWARD_JACKPOT_CHANCE = 0.05;

export function rollSurpriseReward(
  gameId = 'global',
  { score = 0, won = false, rng = Math.random, storage = null } = {}
) {
  const safeId = String(gameId || 'global').trim() || 'global';
  const key = `tmb_surprise_pity_${safeId}`;
  const store = getSafeStorage(storage);

  let prevPity = 0;
  try {
    const raw = store?.getItem(key);
    prevPity = Math.max(0, Math.floor(Number(raw) || 0));
  } catch {
    prevPity = 0;
  }

  const nextAttempt = prevPity + 1;
  const roll = Math.min(0.999999, Math.max(0, Number(rng()) || 0));
  const hitPity = nextAttempt >= SURPRISE_REWARD_PITY_LIMIT;
  const isJackpot = hitPity || roll < SURPRISE_REWARD_JACKPOT_CHANCE;

  const safeScore = Math.max(0, Number(score) || 0);
  const scoreScale = Math.min(35, Math.floor(safeScore / 120));

  let reward;
  let savedPity = nextAttempt;

  if (isJackpot) {
    savedPity = 0;
    reward = {
      tier: 'jackpot',
      title: 'Jackpot Vault Drop',
      detail: hitPity ? 'Pity milestone unlocked' : 'Rare 1-in-20 drop',
      xpBonus: 75 + scoreScale,
      pityCount: 0,
      pityLimit: SURPRISE_REWARD_PITY_LIMIT,
      revealMs: 1400,
    };
  } else if (won || roll < 0.3) {
    reward = {
      tier: 'medium',
      title: 'Silver Spark Drop',
      detail: 'Solid run bonus',
      xpBonus: 25 + Math.floor(scoreScale / 2),
      pityCount: nextAttempt,
      pityLimit: SURPRISE_REWARD_PITY_LIMIT,
      revealMs: 1400,
    };
  } else {
    reward = {
      tier: 'small',
      title: 'Pocket Spark',
      detail: 'Every run builds your vault',
      xpBonus: 10 + Math.floor(scoreScale / 4),
      pityCount: nextAttempt,
      pityLimit: SURPRISE_REWARD_PITY_LIMIT,
      revealMs: 1400,
    };
  }

  try {
    store?.setItem(key, String(savedPity));
  } catch {
    // Ignore storage quota errors
  }

  return reward;
}

/* ============================================================================
 * #16 Race Your Ghost (Record PB run samples & compare live split)
 * ============================================================================ */
export function createGhostRecorder(gameId = 'game', { sampleIntervalSec = 0.25 } = {}) {
  return {
    gameId: String(gameId || 'game'),
    sampleIntervalSec: Math.max(0.05, Number(sampleIntervalSec) || 0.25),
    samples: [],
    lastSampleSec: -Infinity,
  };
}

export function recordGhostSample(rec, elapsedSec = 0, value = 0) {
  if (!rec) return rec;
  const t = Math.max(0, Number(elapsedSec) || 0);
  const v = Number(value) || 0;
  if (rec.samples.length === 0 || t - rec.lastSampleSec >= rec.sampleIntervalSec) {
    rec.samples.push([Number(t.toFixed(2)), Number(v.toFixed(2))]);
    rec.lastSampleSec = t;
  }
  return rec;
}

export function loadBestGhost(gameId = 'game', { storage = null } = {}) {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(`tmb_ghost_${String(gameId || 'game')}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.samples) || parsed.samples.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveGhostIfBest(
  rec,
  finalScore = 0,
  { storage = null, lowerIsBetter = false } = {}
) {
  if (!rec || !Array.isArray(rec.samples) || rec.samples.length === 0) {
    return { saved: false, bestScore: Number(finalScore) || 0 };
  }
  const store = getSafeStorage(storage);
  const score = Number(finalScore) || 0;
  const existing = loadBestGhost(rec.gameId, { storage: store });

  const isBetter =
    !existing ||
    (lowerIsBetter ? score < existing.bestScore : score > existing.bestScore);

  if (!isBetter) {
    return { saved: false, bestScore: existing.bestScore };
  }

  const payload = {
    gameId: rec.gameId,
    bestScore: score,
    samples: rec.samples.slice(-600),
  };

  try {
    store?.setItem(`tmb_ghost_${rec.gameId}`, JSON.stringify(payload));
    return { saved: true, bestScore: score };
  } catch {
    return { saved: false, bestScore: score };
  }
}

export function sampleGhostDelta(
  ghost,
  elapsedSec = 0,
  currentValue = 0,
  { lowerIsBetter = false, unit = '' } = {}
) {
  if (!ghost || !Array.isArray(ghost.samples) || ghost.samples.length === 0) {
    return { hasGhost: false, ghostValue: 0, delta: 0, ahead: true, label: '' };
  }

  const t = Math.max(0, Number(elapsedSec) || 0);
  const samples = ghost.samples;
  let ghostValue = samples[samples.length - 1][1];

  if (t <= samples[0][0]) {
    ghostValue = samples[0][1];
  } else {
    for (let i = 1; i < samples.length; i += 1) {
      const [t0, v0] = samples[i - 1];
      const [t1, v1] = samples[i];
      if (t <= t1) {
        const span = Math.max(0.0001, t1 - t0);
        const alpha = (t - t0) / span;
        ghostValue = v0 + (v1 - v0) * alpha;
        break;
      }
    }
  }

  const cleanGhostVal = Number(ghostValue.toFixed(1));
  const rawDelta = lowerIsBetter ? cleanGhostVal - currentValue : currentValue - cleanGhostVal;
  const delta = Math.round(rawDelta);
  const ahead = delta >= 0;
  const sign = delta > 0 ? '+' : '';
  const suffix = unit ? unit : '';

  return {
    hasGhost: true,
    ghostValue: cleanGhostVal,
    delta,
    ahead,
    label: `${sign}${delta}${suffix} vs PB`,
  };
}

/* ============================================================================
 * #17 The Hidden Shortcut (Subtle clue + skill execution -> 10-15% bonus)
 * ============================================================================ */
export function evaluateHiddenShortcut({
  spotted = false,
  skillScore = 0,
  minSkill = 0.65,
  baseBonusPct = 12,
} = {}) {
  const skill = Math.max(0, Math.min(1, Number(skillScore) || 0));
  const threshold = Math.max(0.1, Math.min(1, Number(minSkill) || 0.65));
  if (!spotted || skill < threshold) {
    return { triggered: false, bonusPct: 0, label: '' };
  }
  const extra = Math.round(((skill - threshold) / Math.max(0.01, 1 - threshold)) * 3);
  const bonusPct = Math.min(15, Math.max(10, Math.round(baseBonusPct) + extra));
  return {
    triggered: true,
    bonusPct,
    label: `Hidden Shortcut +${bonusPct}%`,
  };
}

/* ============================================================================
 * #18 Tension and Release (Escalating waves + real quiet breathing rests)
 * ============================================================================ */
export function evaluateSessionPacing(
  elapsedSec = 0,
  { peakSec = 24, restSec = 8, climaxWave = 3 } = {}
) {
  const t = Math.max(0, Number(elapsedSec) || 0);
  const peak = Math.max(4, Number(peakSec) || 24);
  const rest = Math.max(2, Number(restSec) || 8);
  const cycle = peak + rest;
  const wave = Math.floor(t / cycle) + 1;
  const inCycle = t % cycle;

  if (inCycle < peak) {
    const isClimax = wave >= Math.max(2, Math.floor(Number(climaxWave) || 3));
    const phase = isClimax ? 'climax' : 'tension';
    const ramp = inCycle / peak;
    const intensity = Number(Math.min(1, 0.45 + (wave - 1) * 0.16 + ramp * 0.22).toFixed(3));
    return {
      phase,
      wave,
      intensity,
      phaseRemainingSec: Number((peak - inCycle).toFixed(2)),
      isClimax,
    };
  }

  return {
    phase: 'breathe',
    wave,
    intensity: 0.2,
    phaseRemainingSec: Number((cycle - inCycle).toFixed(2)),
    isClimax: false,
  };
}

/* ============================================================================
 * #20 Systems That Collide (Global cross-element interaction rules)
 * ============================================================================ */
export const ELEMENTAL_RULES = Object.freeze({
  'fire+grass': Object.freeze({
    reactionId: 'blaze',
    label: 'Blaze',
    multiplier: 1.5,
    effect: 'Ignites grass cover into a high-value flame zone',
  }),
  'fire+wind': Object.freeze({
    reactionId: 'firestorm',
    label: 'Firestorm',
    multiplier: 1.75,
    effect: 'Spreads fire across adjacent lanes for chain bonus',
  }),
  'fire+oil': Object.freeze({
    reactionId: 'inferno',
    label: 'Inferno',
    multiplier: 2.0,
    effect: 'Detonates slick oil into a double-score burst',
  }),
  'frost+shock': Object.freeze({
    reactionId: 'shatter',
    label: 'Shatter',
    multiplier: 1.8,
    effect: 'Shatters frozen hazards for instant combo extension',
  }),
  'precision+tempo': Object.freeze({
    reactionId: 'overclock',
    label: 'Overclock',
    multiplier: 1.6,
    effect: 'Widens Perfect timing and refills combo timer',
  }),
  'grass+wind': Object.freeze({
    reactionId: 'updraft',
    label: 'Updraft',
    multiplier: 1.35,
    effect: 'Lifts player onto elevated shortcut path',
  }),
  'frost+wind': Object.freeze({
    reactionId: 'squall',
    label: 'Squall',
    multiplier: 1.45,
    effect: 'Slows incoming hazards across the lane',
  }),
  'risk+surge': Object.freeze({
    reactionId: 'supernova',
    label: 'Supernova',
    multiplier: 2.1,
    effect: 'Doubles unbanked pot escalation during Power Spike',
  }),
  'dry+spin': Object.freeze({
    reactionId: 'sharp-turn',
    label: 'Sharp Turn',
    multiplier: 1.4,
    effect: 'Extra bite off the surface rewards late-cut counters',
  }),
  'green+pace': Object.freeze({
    reactionId: 'seam-zip',
    label: 'Seam Zip',
    multiplier: 1.4,
    effect: 'Faster carry rewards crisp front-foot timing',
  }),
});

export function resolveSystemCollision(aTag, bTag) {
  const a = String(aTag || '').trim().toLowerCase();
  const b = String(bTag || '').trim().toLowerCase();
  if (!a || !b || a === b) {
    return {
      collided: false,
      reactionId: null,
      label: '',
      multiplier: 1,
      effect: null,
      tags: [a, b].filter(Boolean),
    };
  }
  const key = [a, b].sort().join('+');
  const rule = ELEMENTAL_RULES[key];
  if (!rule) {
    return {
      collided: false,
      reactionId: null,
      label: '',
      multiplier: 1,
      effect: null,
      tags: [a, b],
    };
  }
  return {
    collided: true,
    reactionId: rule.reactionId,
    label: rule.label,
    multiplier: rule.multiplier,
    effect: rule.effect,
    tags: [a, b],
  };
}
