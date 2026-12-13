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
    id: 'block-fit',
    title: 'Block Fit',
    subtitle: '8x8 Polyomino Puzzle',
    description:
      'Place balanced polyomino shapes onto an 8x8 grid to sweep full rows and columns with multi-line combo bursts.',
    href: '/games/block-fit/',
    featured: false,
    category: 'puzzle',
    duration: '3 min',
    accent: '#0D9488',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'word-sprint',
    title: 'Word Sprint',
    subtitle: '5-Letter Word Deduction',
    description:
      'Crack Daily or Endless 5-letter word puzzles in six tries with tactile 3D tile flips and color-coded clue feedback.',
    href: '/games/word-sprint/',
    featured: false,
    category: 'puzzle',
    duration: '2 min',
    accent: '#10B981',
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
      'Flip geometric icon pairs in 3D perspective to clear the board in fewer moves, stack match combos, and earn 3-star efficiency.',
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
  Object.freeze({
    id: 'snake-zen',
    title: 'Snake Zen',
    subtitle: 'Smooth Arcade Glide',
    description:
      'Steer a smooth emerald ribbon across a 16x16 board in wrap-around Zen or Classic wall mode with golden fruit streaks.',
    href: '/games/snake-zen/',
    featured: false,
    category: 'reflex',
    duration: '2 min',
    accent: '#16A34A',
    bestUnit: 'pts',
    lowerIsBetter: false,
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
