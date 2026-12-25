export const SITE_ORIGIN = 'https://games.rajchandra.me';
export const SITE_NAME = 'Two Minute Break';
export const SITE_SHORT_NAME = '2MB';
export const OG_IMAGE_URL = `${SITE_ORIGIN}/images/og/gaming-hub.png`;
export const BRAND_ICON_512_URL = `${SITE_ORIGIN}/images/icons/icon-512x512.png`;
export const TWITTER_CREATOR = '@raj_chandra3';
export const LASTMOD_DATE = '2026-12-25';
export const OG_IMAGE_CACHE_VERSION = '2';

const ROUTE_OG_SLUGS = Object.freeze({
  'index.html': 'gaming-hub',
  'leaderboard/index.html': 'leaderboard',
  'profile/index.html': 'profile',
  'how-to-play/index.html': 'how-to-play',
  'color-tile/index.html': 'color-tile',
  'daily/index.html': 'daily',
  'blitz/index.html': 'blitz',
  'games/snake-zen/index.html': 'snake-zen',
  'games/2048/index.html': '2048',
  'games/stack-tower-3d/index.html': 'stack-tower-3d',
  'games/word-sprint/index.html': 'word-sprint',
  'games/marble-tilt-3d/index.html': 'marble-tilt-3d',
  'games/cube-runner-3d/index.html': 'cube-runner-3d',
  'games/world-cricket-league/index.html': 'world-cricket-league',
  'games/block-fit/index.html': 'block-fit',
  'games/tile-match/index.html': 'tile-match',
  'games/memory-pulse/index.html': 'memory-pulse',
  'games/reaction-tap/index.html': 'reaction-tap',
});

const ROUTE_APP_ICON_SLUGS = Object.freeze({
  'color-tile/index.html': 'color-tile',
  'daily/index.html': 'color-tile',
  'blitz/index.html': 'color-tile',
  'games/snake-zen/index.html': 'snake-zen',
  'games/2048/index.html': '2048',
  'games/stack-tower-3d/index.html': 'stack-tower-3d',
  'games/word-sprint/index.html': 'word-sprint',
  'games/marble-tilt-3d/index.html': 'marble-tilt-3d',
  'games/cube-runner-3d/index.html': 'cube-runner-3d',
  'games/world-cricket-league/index.html': 'world-cricket-league',
  'games/block-fit/index.html': 'block-fit',
  'games/tile-match/index.html': 'tile-match',
  'games/memory-pulse/index.html': 'memory-pulse',
  'games/reaction-tap/index.html': 'reaction-tap',
});

export const PLAY_ROUTE_PARENTS = Object.freeze({
  'color-tile/play/index.html': 'color-tile/index.html',
  'daily/play/index.html': 'daily/index.html',
  'blitz/play/index.html': 'blitz/index.html',
  'games/snake-zen/play/index.html': 'games/snake-zen/index.html',
  'games/2048/play/index.html': 'games/2048/index.html',
  'games/stack-tower-3d/play/index.html': 'games/stack-tower-3d/index.html',
  'games/word-sprint/play/index.html': 'games/word-sprint/index.html',
  'games/marble-tilt-3d/play/index.html': 'games/marble-tilt-3d/index.html',
  'games/cube-runner-3d/play/index.html': 'games/cube-runner-3d/index.html',
  'games/world-cricket-league/play/index.html': 'games/world-cricket-league/index.html',
  'games/block-fit/play/index.html': 'games/block-fit/index.html',
  'games/tile-match/play/index.html': 'games/tile-match/index.html',
  'games/memory-pulse/play/index.html': 'games/memory-pulse/index.html',
  'games/reaction-tap/play/index.html': 'games/reaction-tap/index.html',
});

export function resolveCanonicalRouteKey(routeKey) {
  return PLAY_ROUTE_PARENTS[routeKey] || routeKey;
}

export function isPlaySubrouteKey(routeKey) {
  return Object.prototype.hasOwnProperty.call(PLAY_ROUTE_PARENTS, routeKey);
}

export function getRouteOgImageUrl(routeKey) {
  const canonicalKey = resolveCanonicalRouteKey(routeKey);
  const slug = ROUTE_OG_SLUGS[canonicalKey] || 'gaming-hub';
  return `${SITE_ORIGIN}/images/og/${slug}.png`;
}

export function getRouteAppIconUrl(routeKey) {
  const canonicalKey = resolveCanonicalRouteKey(routeKey);
  const slug = ROUTE_APP_ICON_SLUGS[canonicalKey];
  return slug ? `${SITE_ORIGIN}/images/app-icons/${slug}.webp` : BRAND_ICON_512_URL;
}

function buildGameFaqs(entry) {
  const game = entry.game;
  return [
    {
      question: `How do you play ${game.name} on Two Minute Break?`,
      answer: `${entry.leadAnswer} Controls: ${game.controls}`,
    },
    {
      question: `Is ${game.name} free to play on mobile and desktop without signing in?`,
      answer: `Yes. ${game.name} runs free in any modern mobile or desktop browser with no download or account required. Personal bests and Break XP save locally, and optional sign-in syncs your score to the ${game.name} leaderboard.`,
    },
    {
      question: `What modes and scoring does ${game.name} include?`,
      answer: `${game.name} features ${game.modes.join(', ')} (${game.genre}), designed for quick ${game.sessionLength.replace('PT', '').toLowerCase()} browser sessions with per-game and global Break XP rankings.`,
    },
  ];
}

export const AUTHOR_ENTITY = Object.freeze({
  '@type': 'Person',
  name: 'Raj Chandra',
  url: 'https://rajchandra.me',
  sameAs: ['https://rajchandra.me', 'https://github.com/rajchandra3'],
});

export const ORGANIZATION_ENTITY = Object.freeze({
  '@type': 'Organization',
  '@id': `${SITE_ORIGIN}/#organization`,
  name: SITE_NAME,
  alternateName: [SITE_SHORT_NAME, 'Two Minutes Break', 'Gaming Hub'],
  url: `${SITE_ORIGIN}/`,
  logo: Object.freeze({
    '@type': 'ImageObject',
    url: BRAND_ICON_512_URL,
    width: 512,
    height: 512,
  }),
  founder: AUTHOR_ENTITY,
});

export const HUB_FAQS = Object.freeze([
  Object.freeze({
    question: 'What is Two Minute Break?',
    answer:
      'Two Minute Break (2MB, hosted at games.rajchandra.me) is a free browser mini-arcade of twelve instant-play games — including five in 3D — built for quick 1-to-3-minute breaks on mobile and desktop with no downloads or accounts required.',
  }),
  Object.freeze({
    question: 'Which games are included on Two Minute Break?',
    answer:
      'Two Minute Break includes Prism Rush (3D endless runner), World Cricket League (3D batting & bowling), Color Tile (Classic 3D Studio, Daily 5, and Blitz 60s), Snake Zen, 2048 Chill, Stack Tower 3D, Word Sprint, Marble Tilt 3D (50 stages), Block Fit, Tile Match, Memory Pulse, and Reaction Tap.',
  }),
  Object.freeze({
    question: 'Do I need an account to play or save scores?',
    answer:
      'No. All twelve games launch immediately in your browser and save personal bests, daily streaks, and Break XP locally. Signing in is optional and syncs your verified scores to per-game leaderboards and the Top 50 Global Leaderboard.',
  }),
  Object.freeze({
    question: 'Do Two Minute Break games work on mobile phones and offline?',
    answer:
      'Yes. Every game is mobile-first with direct touch gestures and full-screen responsive controls alongside desktop keyboard shortcuts, and installs as a Progressive Web App (PWA) for fast repeat loading.',
  }),
  Object.freeze({
    question: 'How do you play Color Tile?',
    answer:
      'Color Tile shows Red, Green, and Blue light percentages (or raw 0 to 255 channel values on Hard) and asks you to pick the exact matching swatch on a color-calibrated neutral #f7f7f7 / #161616 studio stage.',
  }),
  Object.freeze({
    question: 'Are Two Minute Break games free?',
    answer:
      'Yes. All twelve games and modes — including Daily 5, Word Sprint Daily, Prism Rush, and World Cricket League — are 100% free to play in your browser with zero subscriptions or paywalls.',
  }),
]);

export const HOW_TO_PLAY_FAQS = Object.freeze([
  Object.freeze({
    question: 'How does additive RGB color mixing work in Color Tile?',
    answer:
      'Digital screens mix Red, Green, and Blue light additively from 0 to 255. Equal values produce neutral gray or white, Red plus Green produces yellow, Green plus Blue produces cyan, and Red plus Blue produces magenta.',
  }),
  Object.freeze({
    question: 'What is the difference between Easy, Medium, Hard, and Flow in Color Tile?',
    answer:
      'Easy shows two swatches with R/G/B percentages (50 pts). Medium shows four swatches with one percentage clue and two raw 0 to 255 numbers (100 pts). Hard shows six closer swatches with raw values only (160 pts), and Flow adapts precision dynamically.',
  }),
  Object.freeze({
    question: 'Where are my scores, Break XP, and streaks stored?',
    answer:
      'Your Break XP, level tier, daily streak, and personal bests across all twelve games persist locally in browser storage with zero sign-in required. Optional Google sign-in syncs your profile across devices and ranks you on per-game and global leaderboards.',
  }),
]);

export const GUIDE_GAME_SUMMARIES = Object.freeze([
  Object.freeze({
    id: 'cube-runner-3d',
    name: 'Prism Rush',
    alternateName: 'Cube Runner 3D',
    href: '/games/cube-runner-3d/',
    category: '3D · Reflex',
    duration: '2 min',
    summary: 'Dodge. Collect. Survive. Weave across three neon lanes, leap glowing obstacles, and collect radiant prisms on a futuristic 3D track.',
    controls: 'Swipe left/right to switch lanes and swipe up to jump on touch; ArrowLeft/ArrowRight or A/D and Space, ArrowUp, or W on desktop.',
    tip: 'Time jumps right in front of low hurdles so you land cleanly before the next lane wave.',
  }),
  Object.freeze({
    id: 'snake-zen',
    name: 'Snake Zen',
    href: '/games/snake-zen/',
    category: 'Reflex',
    duration: '2 min',
    summary: 'Glide. Grow. Flow. Guide a smooth 60fps emerald snake across a full-screen grid in wrap-around Zen or Classic wall mode with golden bonus apples.',
    controls: 'Arrow keys or WASD to steer; P or Space to pause; swipe or glide anywhere on touch.',
    tip: 'Leave one open lane along the edge when your tail grows past 20 segments.',
  }),
  Object.freeze({
    id: '2048',
    name: '2048 Chill',
    href: '/games/2048/',
    category: 'Puzzle',
    duration: '3 min',
    summary: 'Slide. Merge. Double. Combine numbered tiles on a 4x4 board from 2 up to 2048 and beyond with step undo support.',
    controls: 'Arrow keys, WASD, pointer drag, or swipe anywhere on the grid.',
    tip: 'Anchor your highest tile in one corner and feed descending values beside it.',
  }),
  Object.freeze({
    id: 'stack-tower-3d',
    name: 'Stack Tower 3D',
    href: '/games/stack-tower-3d/',
    category: '3D · Reflex',
    duration: '2 min',
    summary: 'Time. Drop. Ascend. Drop alternating X and Z gliding 3D slabs cleanly onto the tower below to trim overhangs and chain perfect streaks.',
    controls: 'Click or tap the 3D stage, click Drop, or press Space or Enter; press R to restart.',
    tip: 'Watch the edge corner alignment and stack five consecutive perfect drops to widen your slab.',
  }),
  Object.freeze({
    id: 'word-sprint',
    name: 'Word Sprint',
    href: '/games/word-sprint/',
    category: 'Puzzle',
    duration: '2 min',
    summary: 'Deduce. Spell. Solve. Guess the hidden five-letter English word in six tries using green, amber, and slate tile clues in Daily or Endless mode.',
    controls: 'Physical keyboard or on-screen QWERTY keys; Enter to submit, Backspace to erase.',
    tip: 'Open with common vowels and consonants (for example CRANE or SLATE) before testing rare letters.',
  }),
  Object.freeze({
    id: 'color-tile',
    name: 'Color Tile',
    href: '/color-tile/',
    category: '3D · Puzzle',
    duration: '2 min',
    summary: 'Read. Mix. Match. Decode Red, Green, and Blue light clues and select the exact target swatch on a neutral achromatic stage in Classic, Daily 5, or Blitz 60s.',
    controls: 'Click or tap any swatch tile, or press keys 1 to 6; N or Space advances after a round.',
    tip: 'Find the dominant light channel first, then compare brightness (high sum equals lighter tile).',
  }),
  Object.freeze({
    id: 'marble-tilt-3d',
    name: 'Marble Tilt 3D',
    href: '/games/marble-tilt-3d/',
    category: '3D · Zen',
    duration: '3 min',
    summary: 'Tilt. Balance. Roll. Angle 50 progressive 3D wooden labyrinth stages to steer a rolling brass marble past holes, collect stars, and reach the goal pocket.',
    controls: 'Arrow keys, WASD, device tilt, or pointer drag across the 3D tabletop.',
    tip: 'Use small opposite counter-tilts before narrow corners to brake marble momentum cleanly.',
  }),
  Object.freeze({
    id: 'world-cricket-league',
    name: 'World Cricket League',
    href: '/games/world-cricket-league/',
    category: '3D · Reflex',
    duration: '2 min',
    summary: 'Read. Time. Six. Bat and bowl across Target Blitz, 2021 World Cup knockout, and Test Series with 8 national teams, 23 shots, and 3D Hawk-Eye DRS.',
    controls: 'Swipe in any shot direction or press ArrowLeft/A (Leg), ArrowUp/W (Straight), ArrowRight/D (Off), S/Down (Defend/Leave); Space toggles Loft.',
    tip: 'Read the pitch bounce marker early and match Ground drives to safe gaps or Loft when clearing the 68m boundary.',
  }),
  Object.freeze({
    id: 'block-fit',
    name: 'Block Fit',
    href: '/games/block-fit/',
    category: 'Puzzle',
    duration: '3 min',
    summary: 'Place. Align. Clear. Fit sets of three polyomino shapes onto an 8x8 board to clear full horizontal rows and vertical columns without timer pressure.',
    controls: 'Pick a piece (click or keys 1 to 3), hover to preview, then click or tap a valid cell.',
    tip: 'Clear rows and columns simultaneously for combo multipliers and preserve 3x3 open pockets.',
  }),
  Object.freeze({
    id: 'tile-match',
    name: 'Tile Match',
    href: '/games/tile-match/',
    category: 'Zen',
    duration: '2 min',
    summary: 'Flip. Remember. Pair. Turn over geometric symbol cards on 4x3, 4x4, or 6x4 boards to pair every match in minimal moves with optional 2-second Peek.',
    controls: 'Click or tap face-down cards to flip two at a time; switch grid size from the top bar.',
    tip: 'Open unfamiliar corners early so later flips create consecutive combo pairs.',
  }),
  Object.freeze({
    id: 'memory-pulse',
    name: 'Memory Pulse',
    href: '/games/memory-pulse/',
    category: 'Zen',
    duration: '2 min',
    summary: 'Listen. Watch. Echo. Follow a growing 3x3 harmonic tile sequence and repeat it in exact order across relaxed Zen or 1.5x Speed rounds.',
    controls: 'Click or tap the 3x3 pads, or press number keys 1 to 9 matching the pad order.',
    tip: 'Chunk long chains into three-beat musical phrases instead of single tiles.',
  }),
  Object.freeze({
    id: 'reaction-tap',
    name: 'Reaction Tap',
    href: '/games/reaction-tap/',
    category: 'Reflex',
    duration: '1 min',
    summary: 'Wait. React. Strike. Measure visual response speed in milliseconds across five Green Light Reflex rounds or time contractions in Pulse Ring.',
    controls: 'Click, tap the response pad, or press Space as soon as the signal turns green.',
    tip: 'Focus softly near the center label rather than anticipating early (false starts reset the trial).',
  }),
]);

export const ROUTE_SEO = Object.freeze({
  'index.html': Object.freeze({
    path: '/',
    title: 'Two Minute Break — 12 Free Browser Games (5 in 3D)',
    description:
      'Take a two-minute break with 12 free browser games — 5 in 3D — including Prism Rush, World Cricket League, Color Tile, 2048 Chill, and Snake Zen. No sign-up.',
    ogAlt: 'Two Minute Break (2MB) — Playful mini arcade of 12 free browser games at games.rajchandra.me',
    h1: 'Two Minute Break — 12 Free Browser Games (5 in 3D)',
    leadAnswer:
      'Two Minute Break (2MB) is a free browser mini-arcade of twelve instant-play games — five in 3D — built for quick 1-to-3-minute breaks on desktop and mobile with zero downloads or sign-in required.',
    changefreq: 'weekly',
    priority: '1.0',
    breadcrumbs: [{ name: 'Two Minute Break', url: `${SITE_ORIGIN}/` }],
    kind: 'hub',
  }),
  'games/snake-zen/index.html': Object.freeze({
    path: '/games/snake-zen/',
    title: 'Play Snake Zen Free Online — Two Minute Break',
    description:
      'Play Snake Zen free in your browser with smooth 60fps glide, wrap-around Zen walls or Classic walls, golden bonus fruit, and keyboard or swipe controls.',
    ogAlt: 'Snake Zen on Two Minute Break (2MB) — smooth 60fps browser arcade snake with Zen Wrap mode',
    h1: 'Snake Zen — Smooth Free Browser Snake',
    leadAnswer:
      'Glide across a full-screen grid in Snake Zen with wrap-around Zen borders or Classic solid walls, golden bonus apples, live leaderboard rankings, and instant touch or keyboard controls.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Snake Zen', url: `${SITE_ORIGIN}/games/snake-zen/` },
    ],
    kind: 'game',
    game: {
      name: 'Snake Zen',
      genre: 'Arcade',
      modes: ['Zen Wrap', 'Classic Walls'],
      controls: 'Arrow keys, WASD, or touch swipe and glide gestures; P or Space to pause.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Choose wall mode', text: 'Select Zen Wrap to pass safely through opposite edges or Classic Walls for a traditional boundary challenge.' },
        { name: 'Steer and eat fruit', text: 'Use Arrow keys, WASD, or swipes to collect red apples for points and golden bonus apples that appear every five harvests.' },
        { name: 'Build streak length', text: 'Avoid crossing your own tail as the snake grows longer across the full-screen board.' },
      ],
    },
  }),
  'games/2048/index.html': Object.freeze({
    path: '/games/2048/',
    title: 'Play 2048 Chill Online Free With Undo — Two Minute Break',
    description:
      'Play 2048 Chill free online with smooth sliding merges, step undo, tactile warm tiles, personal best tracking, and instant keyboard or touch swipe controls.',
    ogAlt: '2048 Chill on Two Minute Break (2MB) — 4x4 number-merging puzzle with move undo',
    h1: '2048 Chill — 4x4 Number Merge Puzzle With Undo',
    leadAnswer:
      'Slide and merge matching numbered tiles on a 4x4 grid from 2 up to 2048 and beyond, featuring built-in move undo, local high-score saving, and ad-free fullscreen play.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: '2048 Chill', url: `${SITE_ORIGIN}/games/2048/` },
    ],
    kind: 'game',
    game: {
      name: '2048 Chill',
      genre: 'Puzzle',
      modes: ['Standard 4x4 with Undo'],
      controls: 'Arrow keys, WASD, pointer drag, or swipe gestures; U or Undo to step back.',
      sessionLength: 'PT3M',
      howToSteps: [
        { name: 'Slide all tiles', text: 'Swipe or press Arrow keys or WASD to slide every tile in one direction.' },
        { name: 'Merge equal numbers', text: 'When two tiles with the same value collide, they combine into double the value and add to your score.' },
        { name: 'Use Undo thoughtfully', text: 'Recover from an accidental slide with Undo and anchor your highest tile in one corner.' },
      ],
    },
  }),
  'games/stack-tower-3d/index.html': Object.freeze({
    path: '/games/stack-tower-3d/',
    title: 'Play Stack Tower 3D Free Online — Two Minute Break',
    description:
      'Drop oscillating 3D slabs in rhythm on an isometric arcade stage, trim overhangs cleanly, chain perfect combos, and build your highest tower in Stack Tower 3D.',
    ogAlt: 'Stack Tower 3D on Two Minute Break (2MB) — isometric Three.js slab stacking game',
    h1: 'Stack Tower 3D — Isometric 3D Slab Stacking',
    leadAnswer:
      'Drop alternating X and Z gliding 3D slabs onto your rising tower in Zen or Precision mode, chaining five consecutive perfect drops to widen narrow blocks.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Stack Tower 3D', url: `${SITE_ORIGIN}/games/stack-tower-3d/` },
    ],
    kind: 'game',
    game: {
      name: 'Stack Tower 3D',
      genre: '3D Timing Arcade',
      modes: ['Zen Mode', 'Precision Mode'],
      controls: 'Click or tap the 3D stage, press Drop, or press Space or Enter; press R to restart.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Watch the gliding slab', text: 'Each new slab slides across the X or Z axis above the previous layer.' },
        { name: 'Drop on alignment', text: 'Tap or press Space when the edges line up; overhanging trim shears away cleanly.' },
        { name: 'Chain five perfects', text: 'Hit five consecutive perfect drops to expand your slab slightly and raise your score multiplier.' },
      ],
    },
  }),
  'games/word-sprint/index.html': Object.freeze({
    path: '/games/word-sprint/',
    title: 'Word Sprint — Free 5-Letter Daily Word Puzzle | Two Minute Break',
    description:
      'Solve Daily and Endless five-letter word puzzles in six tries with crisp color-coded clues, shareable grids, and instant browser play without sign-up.',
    ogAlt: 'Word Sprint on Two Minute Break (2MB) — daily and endless five-letter deduction puzzle',
    h1: 'Word Sprint — Daily & Endless 5-Letter Word Game',
    leadAnswer:
      'Deduce a shared Daily five-letter word or play unlimited rounds in Endless mode, using six guesses, clear tile color feedback, and keyboard or tap input.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Word Sprint', url: `${SITE_ORIGIN}/games/word-sprint/` },
    ],
    kind: 'game',
    game: {
      name: 'Word Sprint',
      genre: 'Word Puzzle',
      modes: ['Daily Word', 'Endless Mode'],
      controls: 'Type A–Z on your keyboard or tap the on-screen QWERTY keys; Enter submits and Backspace deletes.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Enter a five-letter word', text: 'Type any valid five-letter English word and press Enter to submit row one.' },
        { name: 'Read color clues', text: 'Green tiles mark letters in the exact spot, amber marks letters elsewhere in the word, and slate means absent.' },
        { name: 'Deduce within six tries', text: 'Use remaining rows to lock all five green tiles or toggle Endless mode for unlimited puzzles.' },
      ],
    },
  }),
  'color-tile/index.html': Object.freeze({
    path: '/color-tile/',
    title: 'Color Tile — Free RGB Color Matching Game | Two Minute Break',
    description:
      'Read Red, Green, and Blue light percentages and pick the exact color tile on a calibrated neutral 3D studio stage across Easy, Medium, Hard, and Flow modes.',
    ogAlt: 'Color Tile on Two Minute Break (2MB) — calibrated 3D and 2D RGB color-matching puzzle',
    h1: 'Color Tile — Interactive RGB Color Matching Game',
    leadAnswer:
      'Color Tile tests your eye for digital light by presenting Red, Green, and Blue clues (percentages or 0 to 255 values) on a strictly neutral #f7f7f7 / #161616 studio stage.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Color Tile', url: `${SITE_ORIGIN}/color-tile/` },
    ],
    kind: 'game',
    game: {
      name: 'Color Tile',
      genre: 'Color Puzzle',
      modes: ['Easy (2 tiles)', 'Medium (4 tiles)', 'Hard (6 tiles)', 'Flow', '2D Lite / 3D Studio'],
      controls: 'Click or tap a swatch, press number keys 1 to 6, and press N or Space to start the next round.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Inspect the RGB light clue', text: 'Check the Red, Green, and Blue bars to see which color channel dominates and how bright the mix is.' },
        { name: 'Pick the matching swatch', text: 'Select the tile from the neutral #f7f7f7 / #161616 stage that matches the clue using pointer or keys 1 to 6.' },
        { name: 'Build streak combos', text: 'Chain consecutive accurate matches for higher combo multipliers across Easy, Medium, Hard, and Flow.' },
      ],
    },
  }),
  'daily/index.html': Object.freeze({
    path: '/daily/',
    title: 'Daily 5 Color Challenge — Free Daily RGB Puzzle | Two Minute Break',
    description:
      'Play today’s five deterministic UTC RGB color puzzles in Daily 5, build your daily streak, and share a spoiler-free color card in under two minutes.',
    ogAlt: 'Daily 5 Color Challenge on Two Minute Break (2MB) — five shared UTC RGB puzzles every day',
    h1: 'Daily 5 Color Challenge — Today’s RGB Puzzles',
    leadAnswer:
      'Every player receives the exact same five progressive RGB color puzzles each UTC day, escalating from Easy to Hard with a copyable result summary at the finish.',
    changefreq: 'daily',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Color Tile', url: `${SITE_ORIGIN}/color-tile/` },
      { name: 'Daily 5', url: `${SITE_ORIGIN}/daily/` },
    ],
    kind: 'game',
    game: {
      name: 'Daily 5 Color Challenge',
      genre: 'Daily Color Puzzle',
      modes: ['5 Daily Deterministic UTC Puzzles'],
      controls: 'Click or tap tiles, press 1 to 6 to guess, and press N to advance to the next daily puzzle.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Solve puzzle one', text: 'Read the Red, Green, and Blue percentages for puzzle 1 of 5 and choose the matching swatch.' },
        { name: 'Advance through all five', text: 'Continue through escalating 4-tile Medium and 6-tile Hard challenges seeded for today.' },
        { name: 'Share your daily card', text: 'Copy your spoiler-free result summary after puzzle five to compare scores with friends.' },
      ],
    },
  }),
  'blitz/index.html': Object.freeze({
    path: '/blitz/',
    title: 'Blitz 60s Color Sprint — Fast Free RGB Game | Two Minute Break',
    description:
      'Test your RGB color-reading speed in Blitz 60s — chain consecutive accurate color matches against a 60-second clock on a calibrated neutral studio stage.',
    ogAlt: 'Blitz 60s Color Sprint on Two Minute Break (2MB) — one-minute RGB color matching game',
    h1: 'Blitz 60s — One-Minute RGB Color Sprint',
    leadAnswer:
      'Race a 60-second clock in Blitz mode: match as many Red, Green, and Blue target swatches as possible before time expires to climb the Color Tile Blitz leaderboard.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Color Tile', url: `${SITE_ORIGIN}/color-tile/` },
      { name: 'Blitz 60s', url: `${SITE_ORIGIN}/blitz/` },
    ],
    kind: 'game',
    game: {
      name: 'Color Tile Blitz 60s',
      genre: 'Speed Puzzle',
      modes: ['60-Second Timed Sprint'],
      controls: 'Press N to start, click or press 1 to 6 for quick tile selection.',
      sessionLength: 'PT1M',
      howToSteps: [
        { name: 'Start the 60s clock', text: 'Click Play Now or press N to begin the one-minute RGB sprint.' },
        { name: 'Select quickly by channel', text: 'Spot the strongest R, G, or B channel first to pick the closest tile immediately.' },
        { name: 'Keep accuracy high', text: 'Build fast streaks to maximize points before the 60-second countdown reaches zero.' },
      ],
    },
  }),
  'games/marble-tilt-3d/index.html': Object.freeze({
    path: '/games/marble-tilt-3d/',
    title: 'Play Marble Tilt 3D Maze Free Online — Two Minute Break',
    description:
      'Tilt 50 handcrafted 3D wooden labyrinth stages to roll a brass marble past recessed holes, gather golden stars, and reach the emerald goal pocket.',
    ogAlt: 'Marble Tilt 3D on Two Minute Break (2MB) — 50-stage 3D wooden labyrinth balance game',
    h1: 'Marble Tilt 3D — 50-Stage 3D Labyrinth Balance Game',
    leadAnswer:
      'Guide a rolling brass marble across 50 progressive 3D birch and walnut labyrinth stages, collecting golden stars while steering clear of recessed hazards.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Marble Tilt 3D', url: `${SITE_ORIGIN}/games/marble-tilt-3d/` },
    ],
    kind: 'game',
    game: {
      name: 'Marble Tilt 3D',
      genre: '3D Balance Puzzle',
      modes: ['50 Handcrafted 3D Labyrinth Stages'],
      controls: 'Arrow keys, WASD, device tilt, or pointer drag on the 3D board.',
      sessionLength: 'PT3M',
      howToSteps: [
        { name: 'Tilt the wooden board', text: 'Use Arrow keys, WASD, device tilt, or pointer drag anywhere on screen to angle the 3D labyrinth smoothly.' },
        { name: 'Collect stars safely', text: 'Steer around recessed dark holes while picking up golden octahedron stars for bonus points.' },
        { name: 'Reach the emerald pocket', text: 'Guide the brass marble into the green goal pocket to clear the stage and advance up to stage 50.' },
      ],
    },
  }),
  'games/cube-runner-3d/index.html': Object.freeze({
    path: '/games/cube-runner-3d/',
    title: 'Play Prism Rush Free Online — Two Minute Break',
    description:
      'Dodge. Collect. Survive. Weave across three neon lanes, jump glowing obstacles, and collect radiant prisms in Prism Rush on Two Minute Break.',
    ogAlt: 'Prism Rush on Two Minute Break (2MB) — futuristic 3D neon endless runner',
    h1: 'Prism Rush — Futuristic 3D Endless Runner',
    leadAnswer:
      'Dodge. Collect. Survive. Steer a glowing cyan cube down a futuristic three-lane neon track, dodging illuminated obstacles, leaping low barriers, and collecting radiant golden prisms.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Prism Rush', url: `${SITE_ORIGIN}/games/cube-runner-3d/` },
    ],
    kind: 'game',
    game: {
      name: 'Prism Rush',
      alternateName: 'Cube Runner 3D',
      genre: '3D Endless Runner',
      modes: ['Endless Neon Run'],
      controls: 'Swipe left/right/up on touch, or press ArrowLeft/ArrowRight, A/D, Space, ArrowUp, and W.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Switch lanes smoothly', text: 'Swipe left or right or use ArrowLeft/ArrowRight or A/D to weave across the three neon lanes.' },
        { name: 'Jump low obstacles', text: 'Swipe up or press Space, ArrowUp, or W to leap over low barriers and grab overhead prisms.' },
        { name: 'Collect golden prisms', text: 'Pick up glowing yellow prisms along safe lanes as speed and score multipliers ramp up.' },
      ],
    },
  }),
  'games/world-cricket-league/index.html': Object.freeze({
    path: '/games/world-cricket-league/',
    title: 'Play World Cricket League 3D Free Online — Two Minute Break',
    description:
      'Bat and bowl on a 3D stadium pitch across Target Blitz, 2021 World Cup, and Test Series with 8 national teams, 23 cricket shots, and 3D Hawk-Eye DRS.',
    ogAlt: 'World Cricket League on Two Minute Break (2MB) — 3D stadium batting and bowling game',
    h1: 'World Cricket League — 3D Stadium Batting & Bowling',
    leadAnswer:
      'Step onto a sunlit or floodlit 3D stadium pitch to bat, bowl, or play a full match across Target Blitz, 2021 World Cup knockout, and Test Series with 8 national teams, 23 shots, and 3D DRS.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'World Cricket League', url: `${SITE_ORIGIN}/games/world-cricket-league/` },
    ],
    kind: 'game',
    game: {
      name: 'World Cricket League',
      genre: '3D Sports Arcade',
      modes: ['Target Blitz', '2021 World Cup Knockout', 'Test Series (Bat Chase, Bowl & Defend, Full Match)'],
      controls: 'Swipe in any shot direction on touch or mouse, or press ArrowLeft/A, ArrowUp/W, ArrowRight/D, S/Down with Space to toggle Loft.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Pick format, role, and team', text: 'Choose Target Blitz, 2021 World Cup, or Test Series, pick Bat Chase, Bowl & Defend, or Full Match, and select from eight national squads.' },
        { name: 'Read line, length, and turn', text: 'Watch the bowler run up and read the pitch bounce marker to anticipate express pace, swing, off-spin, or leg-spin.' },
        { name: 'Time your shot or delivery', text: 'Swipe toward Leg, Straight, or Off (or aim the pitch reticle and release meter when bowling) to chase targets and climb Win % standings.' },
      ],
    },
  }),
  'games/block-fit/index.html': Object.freeze({
    path: '/games/block-fit/',
    title: 'Play Block Fit 8x8 Puzzle Free Online — Two Minute Break',
    description:
      'Play Block Fit free in your browser: fit three polyomino pieces onto an 8x8 grid to clear rows and columns with multi-line combos and zero timer pressure.',
    ogAlt: 'Block Fit on Two Minute Break (2MB) — 8x8 polyomino row-and-column clearing puzzle',
    h1: 'Block Fit — 8x8 Polyomino Spatial Puzzle',
    leadAnswer:
      'Place sets of three polyomino shapes onto an 8x8 board at your own pace with zero falling timer, clearing complete rows and columns for combo multipliers.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Block Fit', url: `${SITE_ORIGIN}/games/block-fit/` },
    ],
    kind: 'game',
    game: {
      name: 'Block Fit',
      genre: 'Spatial Puzzle',
      modes: ['Endless 8x8 Grid'],
      controls: 'Click a tray shape (or press keys 1, 2, 3), hover or focus a cell to preview, and click or tap to place.',
      sessionLength: 'PT3M',
      howToSteps: [
        { name: 'Select a tray piece', text: 'Pick one of the three available polyomino shapes from the bottom tray or press 1, 2, or 3.' },
        { name: 'Place on open cells', text: 'Hover over the 8x8 grid to preview placement and click or tap to lock the shape.' },
        { name: 'Clear rows and columns', text: 'Fill any complete horizontal row or vertical column to clear it and earn combo points.' },
      ],
    },
  }),
  'games/tile-match/index.html': Object.freeze({
    path: '/games/tile-match/',
    title: 'Play Tile Match Memory Cards Free Online — Two Minute Break',
    description:
      'Flip geometric icon cards in Tile Match across 4x3, 4x4, and 6x4 grids to clear every matching pair in fewer moves with an optional 2-second Peek.',
    ogAlt: 'Tile Match on Two Minute Break (2MB) — card-flipping pair memory game',
    h1: 'Tile Match — Pair-Matching Memory Card Game',
    leadAnswer:
      'Flip two geometric symbol cards at a time on 4x3, 4x4, or 6x4 boards to uncover matching pairs in minimal moves, with an optional 2-second Peek.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Tile Match', url: `${SITE_ORIGIN}/games/tile-match/` },
    ],
    kind: 'game',
    game: {
      name: 'Tile Match',
      genre: 'Memory Puzzle',
      modes: ['4x3 Quick', '4x4 Standard', '6x4 Extended'],
      controls: 'Click or tap cards to flip; select board size pills at the top; click Peek for a 2s board glance.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Choose a board size', text: 'Pick 4x3 for a fast one-minute break, 4x4 for standard play, or 6x4 for a deeper challenge.' },
        { name: 'Flip two cards', text: 'Tap or click face-down cards to reveal their geometric symbol and remember positions.' },
        { name: 'Chain clean matches', text: 'Match consecutive pairs without misses to earn combo bonuses and finish in minimal moves.' },
      ],
    },
  }),
  'games/memory-pulse/index.html': Object.freeze({
    path: '/games/memory-pulse/',
    title: 'Memory Pulse — Free Pattern Sequence Game | Two Minute Break',
    description:
      'Watch glowing harmonic sequences across a 3x3 pad grid and echo each growing pattern in Zen or 1.5x Speed mode directly in your browser without sign-up.',
    ogAlt: 'Memory Pulse on Two Minute Break (2MB) — 3x3 harmonic sequence recall game',
    h1: 'Memory Pulse — Harmonic Sequence Recall Game',
    leadAnswer:
      'Watch a 3x3 grid of pentatonic chime pads light up in sequence, then repeat the pattern in exact order as it extends by one step each round.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Memory Pulse', url: `${SITE_ORIGIN}/games/memory-pulse/` },
    ],
    kind: 'game',
    game: {
      name: 'Memory Pulse',
      genre: 'Memory Sequence',
      modes: ['Zen Mode', 'Speed Mode (1.5x)'],
      controls: 'Click or tap pads on the 3x3 grid, or press number keys 1 to 9.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Watch the lit pattern', text: 'Wait while the 3x3 pads flash and play harmonic notes for the current sequence length.' },
        { name: 'Repeat in order', text: 'Click, tap, or press keys 1 to 9 in the exact same order once Your turn begins.' },
        { name: 'Extend your streak', text: 'Each completed round adds one new pad step to raise your personal best level.' },
      ],
    },
  }),
  'games/reaction-tap/index.html': Object.freeze({
    path: '/games/reaction-tap/',
    title: 'Reaction Time Test Free Online (ms) — Two Minute Break',
    description:
      'Measure your visual reaction time in milliseconds across a five-round Green Light Reflex test or train rhythm precision in Pulse Ring on Two Minute Break.',
    ogAlt: 'Reaction Tap on Two Minute Break (2MB) — millisecond visual reaction time test and Pulse Ring',
    h1: 'Reaction Tap — Free Millisecond Reaction Time Test',
    leadAnswer:
      'Measure your visual response time in milliseconds across five unbiased Green Light Reflex trials, or practice precision timing in Pulse Ring mode on desktop and mobile.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Reaction Tap', url: `${SITE_ORIGIN}/games/reaction-tap/` },
    ],
    kind: 'game',
    game: {
      name: 'Reaction Tap',
      genre: 'Reflex Test',
      modes: ['Green Light Reflex (5 Rounds)', 'Pulse Ring Timing'],
      controls: 'Click, tap the response surface, or press Space as soon as the signal switches to green.',
      sessionLength: 'PT1M',
      howToSteps: [
        { name: 'Start a five-round trial', text: 'Select Green Light Reflex or Pulse Ring and start round one in fullscreen.' },
        { name: 'Wait for the green cue', text: 'Hold steady during the randomized delay; tapping early marks a false start and resets that round.' },
        { name: 'Tap on green', text: 'Press Space or tap immediately when the signal turns green to record your median millisecond reflex.' },
      ],
    },
  }),
  'how-to-play/index.html': Object.freeze({
    path: '/how-to-play/',
    title: 'How to Play All 12 Games & RGB Color Guide — Two Minute Break',
    description:
      'Learn rules, touch gestures, and keyboard controls for all twelve Two Minute Break games — including Prism Rush and World Cricket League — plus the 3D RGB Lab.',
    ogAlt: 'How to Play Two Minute Break (2MB) — Guide to all twelve browser games and 3D RGB Lab',
    h1: 'How to Play Two Minute Break Games & Interactive RGB Guide',
    leadAnswer:
      'Learn the rules, controls, and scoring tips for every game on Two Minute Break and test additive Red, Green, and Blue light mixing in the interactive 3D RGB Lab.',
    changefreq: 'monthly',
    priority: '0.75',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'How to Play', url: `${SITE_ORIGIN}/how-to-play/` },
    ],
    kind: 'guide',
  }),
  'leaderboard/index.html': Object.freeze({
    path: '/leaderboard/',
    title: 'Global Leaderboard — Top Players & Rankings | Two Minute Break',
    description:
      'Explore the Two Minute Break Global Leaderboard featuring the Top 50 players ranked by Break XP, level tiers, daily streaks, and wins across twelve browser games.',
    ogAlt: 'Two Minute Break (2MB) Global Leaderboard — Top 50 players ranked by Break XP',
    h1: 'Two Minute Break Global Leaderboard — Top 50 Players',
    leadAnswer:
      'Compare Break XP, level tiers, daily streaks, and verified wins across the Top 50 Two Minute Break players worldwide.',
    changefreq: 'daily',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Global Leaderboard', url: `${SITE_ORIGIN}/leaderboard/` },
    ],
    kind: 'leaderboard',
  }),
  'profile/index.html': Object.freeze({
    path: '/profile/',
    title: 'Player Profile — Break XP, Streaks & Bests | Two Minute Break',
    description:
      'Track your Two Minute Break player profile, Break XP level tiers, achievements, daily streaks, win rates, and personal bests across all twelve free browser games.',
    ogAlt: 'Two Minute Break (2MB) Player Profile — Break XP, level tiers, streaks, and game bests',
    h1: 'Two Minute Break Player Profile — Stats & Personal Bests',
    leadAnswer:
      'Track Break XP progression, level tier badges, achievements, daily streaks, and personal best scores across all twelve Two Minute Break titles.',
    changefreq: 'weekly',
    priority: '0.7',
    breadcrumbs: [
      { name: 'Two Minute Break', url: `${SITE_ORIGIN}/` },
      { name: 'Player Profile', url: `${SITE_ORIGIN}/profile/` },
    ],
    kind: 'profile',
  }),
});

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeJsonLdStringify(obj) {
  return JSON.stringify(obj).replaceAll('<', '\\u003c');
}

function makeBreadcrumbSchema(breadcrumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

function makeFaqSchema(faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function makeVideoGameNode(gameEntry) {
  const ogImageUrl = gameEntry.image || OG_IMAGE_URL;
  const thumbnailUrl = gameEntry.thumbnailUrl || ogImageUrl;
  const node = {
    '@type': ['VideoGame', 'WebApplication'],
    '@id': `${gameEntry.url}#game`,
    name: gameEntry.name,
    url: gameEntry.url,
    description: gameEntry.description,
    genre: gameEntry.genre,
    gamePlatform: ['Web Browser', 'Mobile Web Browser'],
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    browserRequirements: 'Requires a modern HTML5 browser with JavaScript enabled',
    playMode: 'SinglePlayer',
    inLanguage: 'en',
    isAccessibleForFree: true,
    image: ogImageUrl,
    thumbnailUrl,
    author: AUTHOR_ENTITY,
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
    potentialAction: {
      '@type': 'PlayAction',
      target: gameEntry.url,
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
  };
  if (gameEntry.alternateName) {
    node.alternateName = gameEntry.alternateName;
  }
  return node;
}

export function buildRouteJsonLd(routeKey) {
  const canonicalKey = resolveCanonicalRouteKey(routeKey);
  const entry = ROUTE_SEO[canonicalKey];
  if (!entry) {
    throw new Error(`Unknown SEO route key: ${routeKey}`);
  }
  const canonicalUrl = `${SITE_ORIGIN}${entry.path}`;
  const ogImageUrl = getRouteOgImageUrl(canonicalKey);
  const appIconUrl = getRouteAppIconUrl(canonicalKey);
  const graph = [];

  if (entry.kind === 'hub') {
    graph.push(ORGANIZATION_ENTITY);

    graph.push({
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: SITE_NAME,
      alternateName: [SITE_SHORT_NAME, 'Two Minutes Break', 'Gaming Hub'],
      url: `${SITE_ORIGIN}/`,
      description: entry.description,
      image: ogImageUrl,
      inLanguage: 'en',
      author: AUTHOR_ENTITY,
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_ORIGIN}/?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    });

    graph.push({
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: entry.title,
      description: entry.description,
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: ogImageUrl,
        width: 1200,
        height: 630,
      },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', '#hub-faq-heading'],
      },
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      about: { '@id': `${SITE_ORIGIN}/#organization` },
      mainEntity: { '@id': `${canonicalUrl}#games-list` },
      inLanguage: 'en',
    });

    graph.push({
      '@type': 'ItemList',
      '@id': `${canonicalUrl}#games-list`,
      name: 'Two Minute Break Browser Games',
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      numberOfItems: GUIDE_GAME_SUMMARIES.length,
      itemListElement: GUIDE_GAME_SUMMARIES.map((game, index) => {
        const gameRouteKey =
          game.href === '/color-tile/' ? 'color-tile/index.html' : `${game.href.slice(1)}index.html`;
        const itemNode = {
          '@type': 'VideoGame',
          name: game.name,
          url: `${SITE_ORIGIN}${game.href}`,
          description: game.summary,
          genre: game.category,
          image: getRouteOgImageUrl(gameRouteKey),
          thumbnailUrl: getRouteAppIconUrl(gameRouteKey),
          gamePlatform: 'Web Browser',
          applicationCategory: 'Game',
          isAccessibleForFree: true,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        };
        if (game.alternateName) {
          itemNode.alternateName = game.alternateName;
        }
        return {
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE_ORIGIN}${game.href}`,
          item: itemNode,
        };
      }),
    });

    graph.push(makeFaqSchema(HUB_FAQS));
  } else if (entry.kind === 'game') {
    graph.push(
      makeVideoGameNode({
        name: entry.game.name,
        alternateName: entry.game.alternateName,
        url: canonicalUrl,
        description: entry.description,
        genre: entry.game.genre,
        image: ogImageUrl,
        thumbnailUrl: appIconUrl,
      })
    );

    graph.push({
      '@type': 'HowTo',
      name: `How to play ${entry.game.name}`,
      description: entry.leadAnswer,
      image: ogImageUrl,
      totalTime: entry.game.sessionLength,
      tool: [{ '@type': 'HowToTool', name: 'Any modern desktop or mobile web browser' }],
      step: entry.game.howToSteps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step.name,
        text: step.text,
        url: canonicalUrl,
      })),
    });

    graph.push(makeFaqSchema(buildGameFaqs(entry)));
  } else if (entry.kind === 'guide') {
    graph.push({
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: entry.title,
      description: entry.description,
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: ogImageUrl,
        width: 1200,
        height: 630,
      },
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      inLanguage: 'en',
      author: AUTHOR_ENTITY,
    });

    graph.push({
      '@type': 'HowTo',
      name: 'How to Read RGB Light Channels and Play Two Minute Break Games',
      description: entry.leadAnswer,
      image: ogImageUrl,
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Inspect Red, Green, and Blue light percentages',
          text: 'Screens emit additive Red, Green, and Blue light from 0 to 255. Higher values across all channels create brighter pastel or white shades.',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Test combinations in the 3D RGB Lab',
          text: 'Adjust the Red, Green, and Blue sliders or click quick presets in the 3D mixing lab to observe live color shifts.',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Pick any of the twelve Two Minute Break games',
          text: 'Launch Prism Rush, World Cricket League, Color Tile, Snake Zen, 2048 Chill, Stack Tower 3D, Word Sprint, Marble Tilt 3D, Block Fit, Tile Match, Memory Pulse, or Reaction Tap straight from the guide.',
        },
      ],
    });

    graph.push(makeFaqSchema(HOW_TO_PLAY_FAQS));
  } else {
    graph.push({
      '@type': entry.kind === 'profile' ? 'ProfilePage' : 'CollectionPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: entry.title,
      description: entry.description,
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: ogImageUrl,
        width: 1200,
        height: 630,
      },
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      inLanguage: 'en',
      author: AUTHOR_ENTITY,
    });
  }

  graph.push(makeBreadcrumbSchema(entry.breadcrumbs));

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildSeoHeadTags(routeKey) {
  const canonicalKey = resolveCanonicalRouteKey(routeKey);
  const isPlayRoute = isPlaySubrouteKey(routeKey);
  const entry = ROUTE_SEO[canonicalKey];
  if (!entry) {
    throw new Error(`Unknown SEO route key: ${routeKey}`);
  }
  const canonicalUrl = `${SITE_ORIGIN}${entry.path}`;
  const ogPageUrl = isPlayRoute ? `${SITE_ORIGIN}${entry.path}play/` : canonicalUrl;
  const robotsDirective = isPlayRoute
    ? 'noindex, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const ogImageUrl = getRouteOgImageUrl(canonicalKey);
  const ogShareImageUrl = `${ogImageUrl}?v=${OG_IMAGE_CACHE_VERSION}`;
  const jsonLd = safeJsonLdStringify(buildRouteJsonLd(canonicalKey));

  return [
    `<title>${escapeHtml(entry.title)}</title>`,
    `<meta name="description" content="${escapeHtml(entry.description)}" />`,
    `<meta name="robots" content="${robotsDirective}" />`,
    `<meta name="author" content="Raj Chandra" />`,
    `<meta name="application-name" content="${SITE_NAME}" />`,
    `<meta name="apple-mobile-web-app-title" content="${SITE_SHORT_NAME}" />`,
    `<meta name="theme-color" content="#FFF9EC" media="(prefers-color-scheme: light)" />`,
    `<meta name="theme-color" content="#131B2E" media="(prefers-color-scheme: dark)" />`,
    `<link rel="canonical" href="${canonicalUrl}" />`,
    `<link rel="alternate" type="text/plain" href="${SITE_ORIGIN}/llms.txt" title="Two Minute Break LLMs.txt" />`,
    `<link rel="alternate" type="text/plain" href="${SITE_ORIGIN}/llms-full.txt" title="Two Minute Break Full Reference (LLMs-Full.txt)" />`,
    `<link rel="icon" href="/favicon.ico" sizes="48x48 32x32 16x16" />`,
    `<link rel="icon" type="image/svg+xml" href="/images/logo.svg" />`,
    `<link rel="icon" type="image/png" sizes="48x48" href="/favicon.png" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />`,
    `<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="/images/icons/icon-192x192.png" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escapeHtml(entry.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(entry.description)}" />`,
    `<meta property="og:url" content="${ogPageUrl}" />`,
    `<meta property="og:image" content="${ogShareImageUrl}" />`,
    `<meta property="og:image:secure_url" content="${ogShareImageUrl}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(entry.ogAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:site" content="${TWITTER_CREATOR}" />`,
    `<meta name="twitter:creator" content="${TWITTER_CREATOR}" />`,
    `<meta name="twitter:title" content="${escapeHtml(entry.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(entry.description)}" />`,
    `<meta name="twitter:image" content="${ogShareImageUrl}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(entry.ogAlt)}" />`,
    `<style>html.gh-js .gh-static-fallback{display:none!important}</style>`,
    `<script>document.documentElement.classList.add('gh-js');</script>`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].join('\n    ');
}

export function buildStaticFallbackHtml(routeKey) {
  const canonicalKey = resolveCanonicalRouteKey(routeKey);
  const entry = ROUTE_SEO[canonicalKey];
  if (!entry) {
    throw new Error(`Unknown SEO route key: ${routeKey}`);
  }

  const navLinks = GUIDE_GAME_SUMMARIES.map(
    (g) => `<a href="${g.href}">${escapeHtml(g.name)}</a>`
  ).join(' · ');

  let detailHtml = '';
  if (entry.kind === 'hub') {
    const gamesListHtml = GUIDE_GAME_SUMMARIES.map(
      (g) =>
        `<li><a href="${g.href}"><strong>${escapeHtml(g.name)}</strong></a> (${escapeHtml(g.category)}, ${escapeHtml(g.duration)}) — ${escapeHtml(g.summary)}</li>`
    ).join('');
    const faqsHtml = HUB_FAQS.map(
      (f) => `<dt><strong>${escapeHtml(f.question)}</strong></dt><dd>${escapeHtml(f.answer)}</dd>`
    ).join('');
    detailHtml = `<h2>Twelve free browser games (five in 3D)</h2><ul>${gamesListHtml}</ul><h2>Common questions</h2><dl>${faqsHtml}</dl>`;
  } else if (entry.kind === 'game') {
    const stepsHtml = entry.game.howToSteps
      .map((s) => `<li><strong>${escapeHtml(s.name)}:</strong> ${escapeHtml(s.text)}</li>`)
      .join('');
    const gameFaqsHtml = buildGameFaqs(entry)
      .map((f) => `<dt><strong>${escapeHtml(f.question)}</strong></dt><dd>${escapeHtml(f.answer)}</dd>`)
      .join('');
    detailHtml = `<dl><dt><strong>Modes</strong></dt><dd>${escapeHtml(entry.game.modes.join(', '))}</dd><dt><strong>Controls</strong></dt><dd>${escapeHtml(entry.game.controls)}</dd></dl><h2>How to play ${escapeHtml(entry.game.name)}</h2><ol>${stepsHtml}</ol><h2>Quick answers</h2><dl>${gameFaqsHtml}</dl>`;
  } else if (entry.kind === 'guide') {
    const guideHtml = GUIDE_GAME_SUMMARIES.map(
      (g) =>
        `<li><a href="${g.href}"><strong>${escapeHtml(g.name)}</strong></a>: ${escapeHtml(g.summary)} Controls: ${escapeHtml(g.controls)}</li>`
    ).join('');
    const faqsHtml = HOW_TO_PLAY_FAQS.map(
      (f) => `<dt><strong>${escapeHtml(f.question)}</strong></dt><dd>${escapeHtml(f.answer)}</dd>`
    ).join('');
    detailHtml = `<h2>Guide to all twelve games</h2><ul>${guideHtml}</ul><h2>Quick answers</h2><dl>${faqsHtml}</dl>`;
  }

  return (
    `<main class="gh-static-fallback" style="color:#182B49;background:#FFF9EC;font-family:'Nunito Sans',system-ui,-apple-system,sans-serif;max-width:780px;margin:2rem auto;padding:1.5rem;border:1.5px solid #E6E0D2;border-radius:18px;line-height:1.6">` +
    `<p style="font-size:0.875rem;color:#64748B;margin:0 0 0.5rem">Two Minute Break — Free Browser Games</p>` +
    `<h1 style="font-size:1.75rem;font-weight:700;margin:0 0 0.75rem">${escapeHtml(entry.h1)}</h1>` +
    `<p class="gh-lead-answer">${escapeHtml(entry.leadAnswer)}</p>` +
    detailHtml +
    `<nav aria-label="Two Minute Break directory" style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid #E6E0D2;font-size:0.9rem">` +
    `<a href="/">All games</a> · ${navLinks} · <a href="/daily/">Daily 5</a> · <a href="/blitz/">Blitz 60s</a> · <a href="/leaderboard/">Global Leaderboard</a> · <a href="/profile/">Player Profile</a> · <a href="/how-to-play/">How to Play</a>` +
    `</nav>` +
    `</main>`
  );
}

export function buildLlmsTxt() {
  const gameLines = GUIDE_GAME_SUMMARIES.map((g) => {
    const alias = g.alternateName ? ` (formerly ${g.alternateName})` : '';
    return `- [${g.name}${alias}](${SITE_ORIGIN}${g.href}): ${g.summary} (${g.category}, ${g.duration})`;
  }).join('\n');

  return [
    '# Two Minute Break',
    '',
    '> Two Minute Break (2MB, formerly Gaming Hub) is a free browser mini-arcade of twelve instant-play games (five in 3D) designed for quick 1-to-3-minute sessions on mobile and desktop. Zero downloads, zero sign-up required, hosted at https://games.rajchandra.me.',
    '',
    '## Core Facts',
    `- Canonical URL: ${SITE_ORIGIN}/`,
    '- Brand & Aliases: Two Minute Break (compact monogram: 2MB; formerly Two Minutes Break / Gaming Hub / Color Tile Study Break)',
    '- Legacy domain redirect: https://color-tile.rajchandra.me/ permanently redirects (301) to https://games.rajchandra.me/',
    '- Price: 100% free with zero subscriptions, paywalls, or full-screen gameplay ads',
    '- Account requirement: Guest-first (scores, daily streaks, and Break XP save locally; optional Google sign-in syncs verified personal bests to per-game and Top 50 global leaderboards)',
    '- Devices & Offline: Mobile-first touch/swipe + desktop keyboard controls, installable Progressive Web App (PWA)',
    '',
    '## Games (12 Titles · 5 in 3D)',
    gameLines,
    '',
    '## Modes, Leaderboards & Reference Pages',
    `- [Daily 5 Color Challenge](${SITE_ORIGIN}/daily/): Five deterministic UTC daily RGB color puzzles with shareable summary card`,
    `- [Blitz 60s Color Sprint](${SITE_ORIGIN}/blitz/): One-minute speed matching sprint on the calibrated neutral RGB studio stage`,
    `- [Global Leaderboard](${SITE_ORIGIN}/leaderboard/): Top 50 players ranked worldwide by Break XP, level tiers, daily streaks, and wins`,
    `- [Player Profile](${SITE_ORIGIN}/profile/): Personal Break XP level progression, achievements, streaks, and verified game bests`,
    `- [How to Play & 3D RGB Lab](${SITE_ORIGIN}/how-to-play/): Complete guide to all twelve games plus interactive Red, Green, and Blue additive light mixer`,
    '',
    '## Extended Documentation',
    `- [Full Rules, Controls & FAQ Reference](${SITE_ORIGIN}/llms-full.txt): Complete game directory table, controls, modes, scoring, RGB formulas, and FAQs`,
    '',
  ].join('\n');
}

export function buildLlmsFullTxt() {
  const tableRows = GUIDE_GAME_SUMMARIES.map(
    (g) => `| ${g.name} | ${SITE_ORIGIN}${g.href} | ${g.category} | ${g.duration} | ${g.controls} |`
  );

  const sections = [
    '# Two Minute Break — Full Game Rules, Controls & Reference',
    '',
    `Canonical site: ${SITE_ORIGIN}/`,
    `Short overview: ${SITE_ORIGIN}/llms.txt`,
    `Well-known discovery: ${SITE_ORIGIN}/.well-known/llms.txt`,
    'Brand aliases: Two Minute Break, 2MB, Two Minutes Break, Gaming Hub',
    'Author: Raj Chandra (https://rajchandra.me)',
    '',
    'Two Minute Break (2MB) is a lightweight browser mini-arcade offering twelve free games — five in 3D — built for 1-to-3-minute breaks on phones, tablets, and desktops without downloads, account gates, or ads inside active fullscreen gameplay.',
    '',
    '## Quick Comparison Matrix (All 12 Games)',
    '',
    '| Game | URL | Category | Session | Controls |',
    '| --- | --- | --- | --- | --- |',
    ...tableRows,
    '',
    '## Platform Pages',
    `- Hub & Instant Search: ${SITE_ORIGIN}/ (supports ?category=3d|puzzle|zen|reflex and ?q=<query>)`,
    `- Global Leaderboard: ${SITE_ORIGIN}/leaderboard/ (Top 50 Break XP rankings + per-game boards)`,
    `- Player Profile: ${SITE_ORIGIN}/profile/ (Break XP level tiers, 5-KPI summary, achievements, and match history)`,
    `- How to Play & 3D RGB Lab: ${SITE_ORIGIN}/how-to-play/ (rules for all 12 games + interactive additive RGB mixer)`,
    '',
    '## Game Directory (Controls, Rules & Tips)',
    '',
  ];

  for (const g of GUIDE_GAME_SUMMARIES) {
    sections.push(`### ${g.name}`);
    sections.push(`- URL: ${SITE_ORIGIN}${g.href}`);
    if (g.alternateName) {
      sections.push(`- Formerly known as: ${g.alternateName}`);
    }
    sections.push(`- Category: ${g.category} | Typical break: ${g.duration}`);
    sections.push(`- Summary: ${g.summary}`);
    sections.push(`- Controls: ${g.controls}`);
    sections.push(`- Tip: ${g.tip}`);
    sections.push('');
  }

  sections.push('### Color Tile Modes: Classic, Daily 5, and Blitz 60s');
  sections.push(
    `- Classic Studio (${SITE_ORIGIN}/color-tile/): Easy (2 tiles, all R/G/B percentages, 50 base pts), Medium (4 tiles, 1 percentage + 2 raw 0-255 values, 100 base pts), Hard (6 tiles, raw 0-255 values only, 160 base pts), and Flow adaptive ramp.`
  );
  sections.push(
    `- Daily 5 (${SITE_ORIGIN}/daily/): Five daily seeded RGB challenges shared identically for every player per UTC date.`
  );
  sections.push(
    `- Blitz 60s (${SITE_ORIGIN}/blitz/): Solve as many RGB swatch matches as possible inside 60 seconds.`
  );
  sections.push(
    '- Neutral Stage Invariant: Swatch previews always sit on pure neutral #f7f7f7 (Light) or #161616 (Dark) backgrounds so surrounding UI warmth never distorts RGB perception.'
  );
  sections.push('');
  sections.push('## Frequently Asked Questions');
  sections.push('');

  for (const faq of [...HUB_FAQS, ...HOW_TO_PLAY_FAQS]) {
    sections.push(`### ${faq.question}`);
    sections.push(faq.answer);
    sections.push('');
  }

  return sections.join('\n');
}

export function buildRobotsTxt() {
  const explicitBots = [
    'Googlebot',
    'Bingbot',
    'DuckDuckBot',
    'DuckAssistBot',
    'OAI-SearchBot',
    'GPTBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Perplexity-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'Applebot',
    'Applebot-Extended',
    'Google-Extended',
    'Meta-ExternalAgent',
    'Twitterbot',
    'facebookexternalhit',
    'LinkedInBot',
    'WhatsApp',
    'Slackbot',
    'Discordbot',
  ];

  const blocks = explicitBots.map((bot) => `User-agent: ${bot}\nAllow: /`).join('\n\n');

  return [
    '# Two Minute Break — Search, Social Preview & AI Answer Engine Crawl Policy',
    `# LLMs.txt: ${SITE_ORIGIN}/llms.txt`,
    `# LLMs-Full.txt: ${SITE_ORIGIN}/llms-full.txt`,
    '',
    'User-agent: *',
    'Allow: /',
    '',
    blocks,
    '',
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml() {
  const urls = Object.entries(ROUTE_SEO).map(([routeKey, entry]) => {
    const ogImageUrl = getRouteOgImageUrl(routeKey);
    return (
      `  <url>\n` +
      `    <loc>${SITE_ORIGIN}${entry.path}</loc>\n` +
      `    <lastmod>${LASTMOD_DATE}</lastmod>\n` +
      `    <changefreq>${entry.changefreq}</changefreq>\n` +
      `    <priority>${entry.priority}</priority>\n` +
      `    <image:image>\n` +
      `      <image:loc>${ogImageUrl}</image:loc>\n` +
      `      <image:title>${escapeHtml(entry.title)}</image:title>\n` +
      `      <image:caption>${escapeHtml(entry.ogAlt)}</image:caption>\n` +
      `    </image:image>\n` +
      `  </url>`
    );
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
