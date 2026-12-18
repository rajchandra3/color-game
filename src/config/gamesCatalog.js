export const GAME_CATEGORIES = Object.freeze([
  Object.freeze({ key: 'all', label: 'All' }),
  Object.freeze({ key: '3d', label: '3D' }),
  Object.freeze({ key: 'puzzle', label: 'Puzzle' }),
  Object.freeze({ key: 'zen', label: 'Zen' }),
  Object.freeze({ key: 'reflex', label: 'Reflex' }),
]);

export const STUDY_BREAK_GAMES = Object.freeze([
  Object.freeze({
    id: 'cube-runner-3d',
    title: 'Cube Runner 3D',
    shortTitle: 'Cube Runner',
    iconSrc: '/images/app-icons/cube-runner-3d.webp',
    subtitle: 'Three-lane horizon glide',
    description:
      'Switch lanes and hop low sandstone hurdles along a calm sunlit 3D runway while collecting amber prisms.',
    href: '/games/cube-runner-3d/',
    featured: true,
    is3D: true,
    category: 'reflex',
    duration: '2 min',
    accent: '#0D9488',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'snake-zen',
    title: 'Snake Zen',
    shortTitle: 'Snake Zen',
    iconSrc: '/images/app-icons/snake-zen.webp',
    subtitle: 'Smooth arcade glide',
    description:
      'Steer an emerald snake across a 16x16 board in wrap-around Zen or Classic wall mode.',
    href: '/games/snake-zen/',
    featured: false,
    is3D: false,
    category: 'reflex',
    duration: '2 min',
    accent: '#16A34A',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: '2048',
    title: '2048 Chill',
    shortTitle: '2048',
    iconSrc: '/images/app-icons/2048.webp',
    subtitle: 'Tactile number merge',
    description:
      'Slide numbered tiles on a calm 4x4 board with undo support and smooth keyboard or swipe play.',
    href: '/games/2048/',
    featured: false,
    is3D: false,
    category: 'puzzle',
    duration: '3 min',
    accent: '#F59E0B',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'stack-tower-3d',
    title: 'Stack Tower 3D',
    shortTitle: 'Stack Tower',
    iconSrc: '/images/app-icons/stack-tower-3d.webp',
    subtitle: 'Isometric slab stacking',
    description:
      'Drop oscillating ceramic slabs in rhythm to trim overhangs cleanly and raise a quiet 3D tower.',
    href: '/games/stack-tower-3d/',
    featured: false,
    is3D: true,
    category: 'reflex',
    duration: '2 min',
    accent: '#D97706',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'word-sprint',
    title: 'Word Sprint',
    shortTitle: 'Word Sprint',
    iconSrc: '/images/app-icons/word-sprint.webp',
    subtitle: 'Five-letter deduction',
    description:
      'Solve Daily or Endless five-letter word puzzles in six tries with clean clue feedback.',
    href: '/games/word-sprint/',
    featured: false,
    is3D: false,
    category: 'puzzle',
    duration: '2 min',
    accent: '#10B981',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'color-tile',
    title: 'Color Tile',
    shortTitle: 'Color Tile',
    iconSrc: '/images/app-icons/color-tile.webp',
    subtitle: 'RGB studio matching',
    description:
      'Read Red, Green, and Blue light levels and pick the matching tile across studio, Daily 5, and Blitz.',
    href: '/color-tile/',
    featured: false,
    is3D: true,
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
    id: 'marble-tilt-3d',
    title: 'Marble Tilt 3D',
    shortTitle: 'Marble Tilt',
    iconSrc: '/images/app-icons/marble-tilt-3d.webp',
    subtitle: 'Tabletop labyrinth balance',
    description:
      'Tilt a warm wooden maze board to guide a rolling brass marble past holes and stars to the goal.',
    href: '/games/marble-tilt-3d/',
    featured: false,
    is3D: true,
    category: 'zen',
    duration: '3 min',
    accent: '#2D6A4F',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'world-cricket-league',
    title: 'World Cricket League',
    shortTitle: 'World Cricket',
    iconSrc: '/images/app-icons/world-cricket-league.webp',
    subtitle: 'Photorealistic 3D batting',
    description:
      'Face express pace, swing, and spin on a sunlit or floodlit 3D pitch across Blitz, World League, and Endless innings.',
    href: '/games/world-cricket-league/',
    featured: false,
    is3D: true,
    category: 'reflex',
    duration: '2 min',
    accent: '#15803D',
    bestUnit: 'runs',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'block-fit',
    title: 'Block Fit',
    shortTitle: 'Block Fit',
    iconSrc: '/images/app-icons/block-fit.webp',
    subtitle: '8x8 polyomino grid',
    description:
      'Place balanced shapes onto an 8x8 board to clear full rows and columns at your own pace.',
    href: '/games/block-fit/',
    featured: false,
    is3D: false,
    category: 'puzzle',
    duration: '3 min',
    accent: '#0D9488',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'tile-match',
    title: 'Tile Match',
    shortTitle: 'Tile Match',
    iconSrc: '/images/app-icons/tile-match.webp',
    subtitle: 'Quiet pair flipping',
    description:
      'Flip geometric icon cards to clear matching pairs in fewer moves and build steady combos.',
    href: '/games/tile-match/',
    featured: false,
    is3D: false,
    category: 'zen',
    duration: '2 min',
    accent: '#2563EB',
    bestUnit: 'pts',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'memory-pulse',
    title: 'Memory Pulse',
    shortTitle: 'Memory Pulse',
    iconSrc: '/images/app-icons/memory-pulse.webp',
    subtitle: 'Pentatonic pattern recall',
    description:
      'Watch and repeat glowing 3x3 harmonic sequences with gentle notes and unhurried rounds.',
    href: '/games/memory-pulse/',
    featured: false,
    is3D: false,
    category: 'zen',
    duration: '2 min',
    accent: '#2F9E66',
    bestUnit: 'lvl',
    lowerIsBetter: false,
  }),
  Object.freeze({
    id: 'reaction-tap',
    title: 'Reaction Tap',
    shortTitle: 'Reaction Tap',
    iconSrc: '/images/app-icons/reaction-tap.webp',
    subtitle: 'Reflex & pulse ring',
    description:
      'Measure millisecond response in five-round Green Light Reflex or tap along with Pulse Ring.',
    href: '/games/reaction-tap/',
    featured: false,
    is3D: false,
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
  if (category === '3d') return STUDY_BREAK_GAMES.filter((game) => Boolean(game.is3D));
  return STUDY_BREAK_GAMES.filter((game) => game.category === category);
}

export function filterGames({ category = 'all', query = '' } = {}) {
  const byCategory = filterGamesByCategory(category);
  const normalized = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (!normalized) return byCategory;
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return byCategory;

  return byCategory.filter((game) => {
    const quickLabels = Array.isArray(game.quickLinks)
      ? game.quickLinks.map((q) => q.label).join(' ')
      : '';
    const haystack = [
      game.id.replace(/-/g, ' '),
      game.title,
      game.subtitle,
      game.description,
      game.category,
      game.is3D ? '3d three dimensional' : '2d',
      quickLabels,
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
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
