export const GAME_CATEGORIES = Object.freeze([
  Object.freeze({ key: 'all', label: 'All' }),
  Object.freeze({ key: 'puzzle', label: 'Puzzle' }),
  Object.freeze({ key: 'zen', label: 'Zen' }),
  Object.freeze({ key: 'reflex', label: 'Reflex' }),
]);

export const STUDY_BREAK_GAMES = Object.freeze([
  Object.freeze({
    id: 'snake-zen',
    title: 'Snake Zen',
    subtitle: 'Smooth arcade glide',
    description:
      'Steer an emerald snake across a 16x16 board in wrap-around Zen or Classic wall mode.',
    href: '/games/snake-zen/',
    featured: false,
    category: 'reflex',
    duration: '2 min',
    accent: '#16A34A',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: '2048',
    title: '2048 Chill',
    subtitle: 'Tactile number merge',
    description:
      'Slide numbered tiles on a calm 4x4 board with undo support and smooth keyboard or swipe play.',
    href: '/games/2048/',
    featured: false,
    category: 'puzzle',
    duration: '3 min',
    accent: '#F59E0B',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'word-sprint',
    title: 'Word Sprint',
    subtitle: 'Five-letter deduction',
    description:
      'Solve Daily or Endless five-letter word puzzles in six tries with clean clue feedback.',
    href: '/games/word-sprint/',
    featured: false,
    category: 'puzzle',
    duration: '2 min',
    accent: '#10B981',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'color-tile',
    title: 'Color Tile',
    subtitle: 'RGB studio matching',
    description:
      'Read Red, Green, and Blue light levels and pick the matching tile across studio, Daily 5, and Blitz.',
    href: '/color-tile/',
    featured: false,
    category: 'puzzle',
    duration: '2 min',
    accent: '#E5484D',
    bestUnit: 'pts',
    lowerIsBetter: false,
    quickLinks: Object.freeze([
      Object.freeze({ label: 'Daily 5', href: '/daily/' }),
      Object.freeze({ label: 'Blitz 60s', href: '/blitz/' }),
    ]),
  }),
  Object.freeze({
    id: 'block-fit',
    title: 'Block Fit',
    subtitle: '8x8 polyomino grid',
    description:
      'Place balanced shapes onto an 8x8 board to clear full rows and columns at your own pace.',
    href: '/games/block-fit/',
    featured: false,
    category: 'puzzle',
    duration: '3 min',
    accent: '#0D9488',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'tile-match',
    title: 'Tile Match',
    subtitle: 'Quiet pair flipping',
    description:
      'Flip geometric icon cards to clear matching pairs in fewer moves and build steady combos.',
    href: '/games/tile-match/',
    featured: false,
    category: 'zen',
    duration: '2 min',
    accent: '#2563EB',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'memory-pulse',
    title: 'Memory Pulse',
    subtitle: 'Pentatonic pattern recall',
    description:
      'Watch and repeat glowing 3x3 harmonic sequences with gentle notes and unhurried rounds.',
    href: '/games/memory-pulse/',
    featured: false,
    category: 'zen',
    duration: '2 min',
    accent: '#2F9E66',
    bestUnit: 'lvl',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'reaction-tap',
    title: 'Reaction Tap',
    subtitle: 'Reflex & pulse ring',
    description:
      'Measure millisecond response in five-round Green Light Reflex or tap along with Pulse Ring.',
    href: '/games/reaction-tap/',
    featured: false,
    category: 'reflex',
    duration: '1 min',
    accent: '#2D6A4F',
    bestUnit: 'ms',
    lowerIsBetter: true,
  }),
]);

export function getGameById(gameId) {
  return STUDY_BREAK_GAMES.find((game) => game.id === gameId) || null;
}

export function filterGamesByCategory(category = 'all') {
  if (!category || category === 'all') return STUDY_BREAK_GAMES;
  return STUDY_BREAK_GAMES.filter((game) => game.category === category);
}

export function pickRandomGame({ excludeId = '', random = Math.random } = {}) {
  const pool = STUDY_BREAK_GAMES.filter((g) => g.id !== excludeId);
  const candidates = pool.length > 0 ? pool : STUDY_BREAK_GAMES;
  const roll = Math.min(Math.max(Number(random()) || 0, 0), 0.999999999);
  return candidates[Math.floor(roll * candidates.length)];
}

export function formatGameBestBadge(game, bestEntry) {
  if (!game || !bestEntry || typeof bestEntry.score !== 'number') return 'New';
  if (bestEntry.label) return bestEntry.label;
  return `${bestEntry.score} ${game.bestUnit || 'pts'}`;
}
