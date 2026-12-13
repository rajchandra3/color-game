export const GAME_CATEGORIES = Object.freeze([
  Object.freeze({ key: 'all', label: 'All' }),
  Object.freeze({ key: 'puzzle', label: 'Puzzle' }),
  Object.freeze({ key: 'zen', label: 'Zen' }),
  Object.freeze({ key: 'reflex', label: 'Reflex' }),
]);

export const STUDY_BREAK_GAMES = Object.freeze([
  Object.freeze({
    id: 'color-tile',
    title: 'Color Tile 3D',
    subtitle: 'Flagship RGB Studio',
    description:
      'Read Red, Green, and Blue light percentages and pick the exact matching tile across 3D studio rounds, Daily 5, and 60s Blitz.',
    href: '/color-tile/',
    featured: true,
    category: 'puzzle',
    duration: '2 min',
    accent: '#E5484D',
    bestUnit: 'pts',
    lowerIsBetter: false,
    quickLinks: Object.freeze([
      Object.freeze({ label: 'Classic 3D', href: '/color-tile/' }),
      Object.freeze({ label: 'Daily 5', href: '/daily/' }),
      Object.freeze({ label: 'Blitz 60s', href: '/blitz/' }),
    ]),
  }),
  Object.freeze({
    id: '2048',
    title: '2048 Chill',
    subtitle: 'Tactile Number Merge',
    description:
      'Slide warm numbered tiles on a calm 4x4 board with undo support, keyboard/swipe controls, and smooth merge chimes.',
    href: '/games/2048/',
    featured: false,
    category: 'puzzle',
    duration: '3 min',
    accent: '#F59E0B',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'memory-pulse',
    title: 'Memory Pulse',
    subtitle: 'Pentatonic Pattern Zen',
    description:
      'Watch and echo glowing 3x3 harmonic light sequences with gentle pentatonic notes and escalating flow rounds.',
    href: '/games/memory-pulse/',
    featured: false,
    category: 'zen',
    duration: '2 min',
    accent: '#2F9E66',
    bestUnit: 'lvl',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'tile-match',
    title: 'Tile Match',
    subtitle: 'Crisp Symbol Flip',
    description:
      'Flip geometric icon pairs to clear the board in fewer moves, stack match combos, and earn 3-star efficiency.',
    href: '/games/tile-match/',
    featured: false,
    category: 'zen',
    duration: '2 min',
    accent: '#2563EB',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'reaction-tap',
    title: 'Reaction Tap',
    subtitle: 'Reflex & Pulse Ring',
    description:
      'Test your crisp millisecond response in 5-round Green Light Reflex or lock into the rhythmic Pulse Ring tempo.',
    href: '/games/reaction-tap/',
    featured: false,
    category: 'reflex',
    duration: '1 min',
    accent: '#8B5CF6',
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
