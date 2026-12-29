import {
  TOOL_UNLOCK_DEFS,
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

export const TILE_MATCH_MODES = Object.freeze({
  relaxed: Object.freeze({
    key: 'relaxed',
    label: '4×3 Chill',
    cols: 4,
    rows: 3,
    pairs: 6,
    multiplier: 1.0,
    gridClass: 'grid-cols-3 sm:grid-cols-4',
  }),
  standard: Object.freeze({
    key: 'standard',
    label: '4×4 Classic',
    cols: 4,
    rows: 4,
    pairs: 8,
    multiplier: 1.15,
    gridClass: 'grid-cols-4',
  }),
  flow: Object.freeze({
    key: 'flow',
    label: '6×4 Flow',
    cols: 6,
    rows: 4,
    pairs: 12,
    multiplier: 1.35,
    gridClass: 'grid-cols-4 sm:grid-cols-6',
  }),
});

export const SYMBOL_DECK = Object.freeze([
  Object.freeze({ id: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245, 158, 11, 0.14)' }),
  Object.freeze({ id: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99, 102, 241, 0.14)' }),
  Object.freeze({ id: 'flame', icon: 'Flame', label: 'Flame', color: '#E5484D', bgTint: 'rgba(229, 72, 77, 0.14)' }),
  Object.freeze({ id: 'leaf', icon: 'Leaf', label: 'Leaf', color: '#2F9E66', bgTint: 'rgba(47, 158, 102, 0.14)' }),
  Object.freeze({ id: 'droplets', icon: 'Droplets', label: 'Drop', color: '#2563EB', bgTint: 'rgba(37, 99, 235, 0.14)' }),
  Object.freeze({ id: 'zap', icon: 'Zap', label: 'Bolt', color: '#D97706', bgTint: 'rgba(217, 119, 6, 0.14)' }),
  Object.freeze({ id: 'compass', icon: 'Compass', label: 'Compass', color: '#0D9488', bgTint: 'rgba(13, 148, 136, 0.14)' }),
  Object.freeze({ id: 'feather', icon: 'Feather', label: 'Feather', color: '#EC4899', bgTint: 'rgba(236, 72, 153, 0.14)' }),
  Object.freeze({ id: 'gem', icon: 'Gem', label: 'Gem', color: '#8B5CF6', bgTint: 'rgba(139, 92, 246, 0.14)' }),
  Object.freeze({ id: 'anchor', icon: 'Anchor', label: 'Anchor', color: '#0284C7', bgTint: 'rgba(2, 132, 199, 0.14)' }),
  Object.freeze({ id: 'music', icon: 'Music', label: 'Note', color: '#EA580C', bgTint: 'rgba(234, 88, 12, 0.14)' }),
  Object.freeze({ id: 'sparkles', icon: 'Sparkles', label: 'Spark', color: '#10B981', bgTint: 'rgba(16, 185, 129, 0.14)' }),
]);

function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const raw = Number(rng());
    const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getTileMatchMode(mode = 'standard') {
  return TILE_MATCH_MODES[mode] || TILE_MATCH_MODES.standard;
}

export function createMatchDeck(mode = 'standard', rng = Math.random) {
  const config = getTileMatchMode(mode);
  const chosenSymbols = shuffleArray(SYMBOL_DECK, rng).slice(0, config.pairs);
  const pairs = [];

  for (const sym of chosenSymbols) {
    pairs.push(
      {
        id: `${sym.id}-a`,
        pairKey: sym.id,
        icon: sym.icon,
        label: sym.label,
        color: sym.color,
        bgTint: sym.bgTint,
        flipped: false,
        matched: false,
      },
      {
        id: `${sym.id}-b`,
        pairKey: sym.id,
        icon: sym.icon,
        label: sym.label,
        color: sym.color,
        bgTint: sym.bgTint,
        flipped: false,
        matched: false,
      }
    );
  }

  return shuffleArray(pairs, rng);
}

export function evaluateMatchPair(cards = [], idA, idB) {
  if (!Array.isArray(cards) || cards.length === 0) {
    return { matched: false, pairKey: null, cards: [], matchedPairs: 0, totalPairs: 0, isWin: false };
  }

  const totalPairs = Math.floor(cards.length / 2);
  const countMatchedPairs = (list) => Math.floor(list.filter((c) => c.matched).length / 2);

  if (!idA || !idB || idA === idB) {
    const matchedPairs = countMatchedPairs(cards);
    return {
      matched: false,
      pairKey: null,
      cards,
      matchedPairs,
      totalPairs,
      isWin: totalPairs > 0 && matchedPairs >= totalPairs,
    };
  }

  const cardA = cards.find((c) => c.id === idA);
  const cardB = cards.find((c) => c.id === idB);

  if (!cardA || !cardB || cardA.matched || cardB.matched) {
    const matchedPairs = countMatchedPairs(cards);
    return {
      matched: false,
      pairKey: null,
      cards,
      matchedPairs,
      totalPairs,
      isWin: totalPairs > 0 && matchedPairs >= totalPairs,
    };
  }

  const matched = cardA.pairKey === cardB.pairKey;
  const nextCards = cards.map((card) => {
    if (card.id !== idA && card.id !== idB) return card;
    return matched
      ? { ...card, flipped: true, matched: true }
      : { ...card, flipped: false };
  });

  const matchedPairs = countMatchedPairs(nextCards);
  return {
    matched,
    pairKey: matched ? cardA.pairKey : null,
    cards: nextCards,
    matchedPairs,
    totalPairs,
    isWin: totalPairs > 0 && matchedPairs >= totalPairs,
  };
}

export function computeStarRating(moves, pairs) {
  const safePairs = Math.max(1, Number(pairs) || 1);
  const safeMoves = Math.max(safePairs, Number(moves) || safePairs);
  const ratio = safeMoves / safePairs;
  if (ratio <= 1.45) return 3;
  if (ratio <= 2.0) return 2;
  return 1;
}

export function computeMatchScore({
  pairs = 8,
  moves = 8,
  comboMax = 1,
  elapsedSec = 0,
  mode = 'standard',
} = {}) {
  const safePairs = Math.max(1, Number(pairs) || 1);
  const safeMoves = Math.max(safePairs, Number(moves) || safePairs);
  const safeCombo = Math.max(1, Number(comboMax) || 1);
  const safeElapsed = Math.max(0, Number(elapsedSec) || 0);
  const modeCfg = getTileMatchMode(mode);

  const base = safePairs * 100;
  const efficiencyBonus = Math.max(0, safePairs * 2 - safeMoves) * 25;
  const comboBonus = Math.max(0, safeCombo - 1) * 45;
  const speedBonus = Math.max(0, safePairs * 8 - Math.round(safeElapsed)) * 5;
  const total = Math.round((base + efficiencyBonus + comboBonus + speedBonus) * modeCfg.multiplier);

  return Math.max(50, total);
}

/* ============================================================================
 * Tile Match — 20 Game-Feel Mechanics Engine Integration
 * ============================================================================ */
export const TILE_MATCH_SUITS = Object.freeze({
  fire: Object.freeze({ id: 'fire', label: 'Solar', counterType: 'heavy', color: '#F97316' }),
  frost: Object.freeze({ id: 'frost', label: 'Tide', counterType: 'swift', color: '#38BDF8' }),
  shock: Object.freeze({ id: 'shock', label: 'Spark', counterType: 'ranged', color: '#A855F7' }),
});

const SYMBOL_SUIT_MAP = Object.freeze({
  sun: 'fire',
  flame: 'fire',
  music: 'fire',
  feather: 'fire',
  moon: 'frost',
  droplets: 'frost',
  anchor: 'frost',
  leaf: 'frost',
  zap: 'shock',
  gem: 'shock',
  compass: 'shock',
  sparkles: 'shock',
});

export function getCardSuit(pairKey) {
  const suitId = SYMBOL_SUIT_MAP[String(pairKey || '').toLowerCase()] || 'fire';
  return TILE_MATCH_SUITS[suitId];
}

export function resolveTileSuitCollision(prevSuitId, nextSuitId) {
  if (!prevSuitId || !nextSuitId || prevSuitId === nextSuitId) {
    return { collided: false, label: '', multiplier: 1, counter: evaluateHardCounter(null, null) };
  }
  const prevMeta = TILE_MATCH_SUITS[prevSuitId];
  const nextMeta = TILE_MATCH_SUITS[nextSuitId];
  const counter = evaluateHardCounter(nextMeta?.counterType, prevMeta?.counterType);
  const direct = resolveSystemCollision(prevSuitId, nextSuitId);
  if (direct.collided) {
    return { collided: true, label: direct.label, multiplier: direct.multiplier, counter };
  }
  const pair = [prevSuitId, nextSuitId].sort().join('+');
  if (pair === 'fire+frost') {
    return { collided: true, label: 'Solar Melt', multiplier: 1.5, counter };
  }
  return { collided: true, label: 'Prism Arc', multiplier: 1.6, counter };
}

export function createTileMatchMechanicsState({ cards = [], rng = Math.random } = {}) {
  const pairKeys = [...new Set((Array.isArray(cards) ? cards : []).map((c) => c.pairKey).filter(Boolean))];
  const goldenIdx = pairKeys.length > 0 ? Math.min(pairKeys.length - 1, Math.floor(rng() * pairKeys.length)) : -1;
  const goldenPairKey = goldenIdx >= 0 ? pairKeys[goldenIdx] : null;
  const remaining = pairKeys.filter((k) => k !== goldenPairKey);
  const riskPairKey = remaining.length > 0 ? remaining[Math.min(remaining.length - 1, Math.floor(rng() * remaining.length))] : null;

  return {
    pot: createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 5.0, maxMultiplier: 5, maxRepeatSameMove: 4 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 45, overdriveCost: 60 }),
    powerSpike: createPowerSpike({ durationSec: 10, warningSec: 3 }),
    closingSpaceCfg: createClosingSpace({
      steps: [
        { atSec: 35, radius: 0.85, penalty: 1 },
        { atSec: 70, radius: 0.7, penalty: 2 },
      ],
      initialRadius: 1,
      announceLeadSec: 8,
    }),
    closingSpace: tickClosingSpace(null, 0),
    ownedPerks: [],
    pendingPerks: null,
    perkReady: false,
    nextPerkPairs: 4,
    unlockedToolIds: [],
    lockedToolPreview: TOOL_UNLOCK_DEFS[0],
    goldenPairKey,
    riskPairKey,
    lastSuitId: null,
    lastMatchAtMs: 0,
    missStreak: 0,
    telegraph: null,
    shieldUsed: false,
    pacing: evaluateSessionPacing(0),
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 3, maxLives: 3 }),
    lastEventLabel: '',
  };
}

export function tickTileMatchMechanics(mech, dt = 0, elapsedSec = 0) {
  if (!mech) return createTileMatchMechanicsState();
  const nextTelegraph = mech.telegraph ? stepTelegraphedThreat(mech.telegraph, dt) : null;
  return {
    ...mech,
    combo: tickComboMeter(mech.combo, dt),
    powerSpike: tickPowerSpike(mech.powerSpike, dt),
    closingSpace: tickClosingSpace(mech.closingSpaceCfg, elapsedSec),
    pacing: evaluateSessionPacing(elapsedSec, { peakSec: 22, restSec: 7, climaxWave: 3 }),
    telegraph: nextTelegraph && nextTelegraph.phase !== 'done' ? nextTelegraph : null,
  };
}

export function stepTileMatchMechanics(
  mech,
  {
    matched = false,
    pairKey = null,
    isWin = false,
    matchedPairs = 0,
    totalPairs = 8,
    nowMs = Date.now(),
    elapsedSec = 0,
    score = 0,
    bestScore = 0,
    rng = Math.random,
  } = {}
) {
  const base = mech || createTileMatchMechanicsState({ rng });
  const synergy = computeSynergyMultiplier(base.ownedPerks);
  const ownedIds = new Set(base.ownedPerks.map((p) => p.id));

  let nextPot = base.pot;
  let nextCombo = base.combo;
  let nextEnergy = base.energy;
  let nextSpike = base.powerSpike;
  let nextMissStreak = matched ? 0 : base.missStreak + 1;
  let nextShieldUsed = base.shieldUsed;
  let nextTelegraph = base.telegraph;
  let nextLastSuitId = base.lastSuitId;
  let nextLastMatchAtMs = base.lastMatchAtMs;
  let perfectTiming = null;
  let reaction = null;
  let riskResult = null;
  let shortcutResult = null;
  let bustedPot = false;
  let lastEventLabel = '';

  if (matched) {
    const suit = getCardSuit(pairKey);
    nextCombo = registerComboHit(nextCombo, `${pairKey || 'pair'}-${matchedPairs}`);
    const energyGain = Math.min(35, 18 + (ownedIds.has('overdrive-core') ? 8 : 0));
    nextEnergy = earnEnergy(nextEnergy, energyGain);

    // #1 Risk & Reward: volatile risk pair pays 3x pot step
    if (pairKey && pairKey === base.riskPairKey) {
      riskResult = evaluateRiskReward({ risky: true, basePoints: 20, riskMultiplier: 3 });
      nextPot = stepPressYourLuck(nextPot, riskResult.points);
      lastEventLabel = 'Volatile Pair x3';
    } else {
      nextPot = stepPressYourLuck(nextPot, Math.max(15, Math.round(15 * synergy.multiplier)));
    }

    // #4 Perfect Timing: rapid match-chain window (3x)
    if (base.lastMatchAtMs > 0) {
      const gapMs = Math.max(0, nowMs - base.lastMatchAtMs);
      if (gapMs > 0) {
        const evalTiming = evaluatePerfectTiming(gapMs - 1200, {
          perfectWindowMs: ownedIds.has('metronome-edge') ? 220 : 150,
          goodWindowMs: 550,
        });
        if (evalTiming.tier === 'perfect') {
          perfectTiming = evalTiming;
          nextPot = stepPressYourLuck(nextPot, 45);
          if (!lastEventLabel) lastEventLabel = 'Rapid Chain x3';
        }
      }
    }
    nextLastMatchAtMs = nowMs;

    // #7 Hard Counters + #20 Systems That Collide: 3-suit affinity cycle
    if (base.lastSuitId && base.lastSuitId !== suit.id) {
      reaction = resolveTileSuitCollision(base.lastSuitId, suit.id);
      if (reaction.collided) {
        nextPot = stepPressYourLuck(nextPot, Math.round(20 * reaction.multiplier));
        if (!lastEventLabel) lastEventLabel = `${reaction.label} x${reaction.multiplier}`;
      }
    }
    nextLastSuitId = suit.id;

    // #17 Hidden Shortcut: subtle glinting golden pair
    if (pairKey && pairKey === base.goldenPairKey) {
      shortcutResult = evaluateHiddenShortcut({ spotted: true, skillScore: 0.88 });
      if (shortcutResult.triggered) {
        nextPot = stepPressYourLuck(nextPot, 50);
        lastEventLabel = 'Golden Pair Shortcut';
      }
    }

    // #10 Power Spike: active or rare overdrive on 4+ streak
    if (nextCombo.count >= 4 && !nextSpike.active && rng() < 0.45) {
      nextSpike = triggerPowerSpike(nextSpike, { durationSec: ownedIds.has('overdrive-core') ? 14 : 10 });
      lastEventLabel = 'Memory Overdrive';
    }
    nextTelegraph = null;
  } else {
    // Mismatch busts unbanked pot (unless Aegis Buffer absorbs one)
    if (nextPot.unbanked > 0) {
      if (ownedIds.has('aegis-buffer') && !nextShieldUsed) {
        nextShieldUsed = true;
        lastEventLabel = 'Aegis saved unbanked pot';
      } else {
        nextPot = bustPressYourLuck(nextPot);
        bustedPot = true;
        lastEventLabel = 'Mismatch — unbanked pot lost';
      }
    }
    // #9 Telegraphed Danger: warn before lock/shuffle pressure after 2 misses
    if (nextMissStreak >= 2) {
      nextTelegraph = createTelegraphedThreat({
        id: `tm-shuffle-${nowMs}`,
        kind: 'shuffle-warning',
        windupSec: 2.0,
        strikeSec: 0.25,
        recoverSec: 1.0,
      });
      if (!lastEventLabel) lastEventLabel = 'Lock pressure building';
    }
  }

  // #5 Pick One of Three: auto-pause at 4-pair milestones on 4x4/6x4 boards; optional perk-ready trigger on 4x3 Chill
  let pendingPerks = base.pendingPerks;
  let perkReady = base.perkReady;
  let nextPerkPairs = base.nextPerkPairs;
  if (!isWin && matchedPairs >= nextPerkPairs && !pendingPerks) {
    if (totalPairs >= 8) {
      pendingPerks = rollPickOneOfThree(
        base.ownedPerks.map((p) => p.id),
        rng
      );
      perkReady = false;
      nextPerkPairs += 4;
    } else if (totalPairs >= 4) {
      perkReady = true;
      nextPerkPairs += 4;
    }
  }

  // #11 Comeback
  const comeback = computeComebackAssist({
    currentScore: score,
    targetOrBest: bestScore,
    livesRemaining: Math.max(0, 3 - nextMissStreak),
    maxLives: 3,
  });

  // #19 Tools That Open the World
  const toolEval = evaluateToolUnlocks(score + nextPot.banked, base.unlockedToolIds);
  const unlockedToolIds = toolEval.unlocked.map((t) => t.id);
  const lockedToolPreview = toolEval.lockedPreview[0] || null;

  const closingSpace = tickClosingSpace(base.closingSpaceCfg, elapsedSec);
  const pacing = evaluateSessionPacing(elapsedSec, { peakSec: 22, restSec: 7, climaxWave: 3 });

  return {
    mech: {
      ...base,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      powerSpike: nextSpike,
      closingSpace,
      pendingPerks,
      perkReady,
      nextPerkPairs,
      unlockedToolIds,
      lockedToolPreview,
      lastSuitId: nextLastSuitId,
      lastMatchAtMs: nextLastMatchAtMs,
      missStreak: nextMissStreak,
      telegraph: nextTelegraph,
      shieldUsed: nextShieldUsed,
      pacing,
      comeback,
      lastEventLabel,
    },
    perfectTiming,
    reaction,
    riskResult,
    shortcutResult,
    bustedPot,
    synergy,
  };
}

export function bankTileMatchPot(mech) {
  const base = mech || createTileMatchMechanicsState();
  const bankedPot = bankPressYourLuck(base.pot);
  return {
    mech: {
      ...base,
      pot: bankedPot,
      lastEventLabel: bankedPot.bankedDelta > 0 ? `Banked +${bankedPot.bankedDelta}` : '',
    },
    bankedDelta: bankedPot.bankedDelta,
  };
}

export function openTileMatchPerkDraft(mech, rng = Math.random) {
  const base = mech || createTileMatchMechanicsState({ rng });
  return {
    ...base,
    perkReady: false,
    pendingPerks: rollPickOneOfThree(
      base.ownedPerks.map((p) => p.id),
      rng
    ),
  };
}

export function selectTileMatchPerk(mech, perk) {
  const base = mech || createTileMatchMechanicsState();
  if (!perk) return { ...base, pendingPerks: null, perkReady: false };
  const ownedPerks = base.ownedPerks.some((p) => p.id === perk.id)
    ? base.ownedPerks
    : [...base.ownedPerks, perk];
  return {
    ...base,
    ownedPerks,
    pendingPerks: null,
    perkReady: false,
    lastEventLabel: `Equipped ${perk.name}`,
  };
}

export function spendTileMatchEnergy(mech, mode) {
  const base = mech || createTileMatchMechanicsState();
  const spent = spendEnergy(base.energy, mode);
  if (!spent.spent) {
    return { mech: base, spent: false, triggerPeekMs: 0, notice: '' };
  }
  if (mode === 'overdrive') {
    const nextSpike = triggerPowerSpike(base.powerSpike, { durationSec: 10, warningSec: 3 });
    return {
      mech: {
        ...base,
        energy: spent,
        powerSpike: nextSpike,
        lastEventLabel: '2x Match Surge active',
      },
      spent: true,
      triggerPeekMs: 0,
      notice: '2x Match Surge active for 10s.',
    };
  }
  return {
    mech: {
      ...base,
      energy: spent,
      lastEventLabel: 'Energy Pulse Peek',
    },
    spent: true,
    triggerPeekMs: 1500,
    notice: 'Energy Pulse revealed all cards for 1.5s.',
  };
}
