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
