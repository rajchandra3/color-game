export const SITE_ORIGIN = 'https://games.rajchandra.me';
export const SITE_NAME = 'Two Minutes Break';
export const OG_IMAGE_URL = `${SITE_ORIGIN}/images/og/gaming-hub.png`;
export const TWITTER_CREATOR = '@raj_chandra3';
export const LASTMOD_DATE = '2026-12-15';

const ROUTE_OG_SLUGS = Object.freeze({
  'index.html': 'gaming-hub',
  'leaderboard/index.html': 'gaming-hub',
  'profile/index.html': 'gaming-hub',
  'how-to-play/index.html': 'gaming-hub',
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

export function getRouteOgImageUrl(routeKey) {
  const slug = ROUTE_OG_SLUGS[routeKey] || 'gaming-hub';
  return `${SITE_ORIGIN}/images/og/${slug}.png`;
}

function buildGameFaqs(entry) {
  const game = entry.game;
  return [
    {
      question: `How do you play ${game.name} on Two Minutes Break?`,
      answer: `${entry.leadAnswer} Controls: ${game.controls}`,
    },
    {
      question: `Is ${game.name} free to play on mobile and desktop without signing in?`,
      answer: `Yes. ${game.name} runs free in any modern mobile or desktop browser with no account required. Your personal best saves locally, and optional sign-in lets you post to the ${game.name} leaderboard.`,
    },
  ];
}

export const AUTHOR_ENTITY = Object.freeze({
  '@type': 'Person',
  name: 'Raj Chandra',
  url: 'https://rajchandra.me',
  sameAs: ['https://rajchandra.me', 'https://github.com/rajchandra3'],
});

export const HUB_FAQS = Object.freeze([
  Object.freeze({
    question: 'What is Two Minutes Break?',
    answer:
      'Two Minutes Break (games.rajchandra.me) is a free collection of twelve browser games — including five in 3D — designed for quick 1-to-3-minute sessions on desktop and mobile, with no accounts or downloads required.',
  }),
  Object.freeze({
    question: 'Which games are included on Two Minutes Break?',
    answer:
      'Two Minutes Break includes Snake Zen, 2048 Chill, Stack Tower 3D, Word Sprint, Color Tile (Classic, Daily 5, and Blitz 60s), Marble Tilt 3D, Prism Rush, World Cricket League, Block Fit, Tile Match, Memory Pulse, and Reaction Tap.',
  }),
  Object.freeze({
    question: 'Do I need an account to play or save scores?',
    answer:
      'No. All twelve games run immediately in your browser and save best scores, daily streaks, and XP locally. Signing in is optional and only used to post scores and view your live rank on each game leaderboard.',
  }),
  Object.freeze({
    question: 'Do Two Minutes Break games work on mobile phones and offline?',
    answer:
      'Yes. Every game supports touch controls (swipes, taps, or on-screen pads) and works as a Progressive Web App (PWA) so cached games load quickly on mobile and desktop.',
  }),
  Object.freeze({
    question: 'How do you play Color Tile?',
    answer:
      'Color Tile gives Red, Green, and Blue light percentages (or 0 to 255 channel values on Hard) and asks you to pick the matching color swatch on a neutral, color-calibrated stage.',
  }),
  Object.freeze({
    question: 'Are Two Minutes Break games free?',
    answer:
      'Yes. All twelve games and modes, including Daily 5, Word Sprint Daily, and the five 3D games, are free to play with no paywalls or subscriptions.',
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
      'Easy shows two swatches with R/G/B percentages (50 pts). Medium shows four swatches with one percentage clue and two raw 0 to 255 numbers (100 pts). Hard shows six closer swatches with raw values only (160 pts), and Flow ramps precision dynamically.',
  }),
  Object.freeze({
    question: 'Where are my scores and streaks stored?',
    answer:
      'Your Break XP, daily streak, and best scores across all twelve games are stored locally in browser storage with no sign-in needed. Optional sign-in syncs your scores and shows your position on each per-game leaderboard.',
  }),
]);

export const GUIDE_GAME_SUMMARIES = Object.freeze([
  Object.freeze({
    id: 'cube-runner-3d',
    name: 'Prism Rush',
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
    summary: 'Guide an emerald snake across a 16x16 grid in wrap-around Zen or Classic wall mode with golden bonus apples.',
    controls: 'Arrow keys or WASD to steer; Space to pause; swipe or D-pad on touch.',
    tip: 'Leave one open lane along the edge when your tail grows past 20 segments.',
  }),
  Object.freeze({
    id: '2048',
    name: '2048 Chill',
    href: '/games/2048/',
    category: 'Puzzle',
    duration: '3 min',
    summary: 'Slide numbered tiles on a 4x4 board to merge matching pairs from 2 up to 2048 and beyond with undo support.',
    controls: 'Arrow keys, WASD, directional buttons, or swipe anywhere on the grid.',
    tip: 'Anchor your highest tile in one corner and feed descending values beside it.',
  }),
  Object.freeze({
    id: 'stack-tower-3d',
    name: 'Stack Tower 3D',
    href: '/games/stack-tower-3d/',
    category: '3D · Reflex',
    duration: '2 min',
    summary: 'Drop alternating X and Z oscillating 3D ceramic slabs cleanly onto the tower below to trim overhangs and chain perfect streaks.',
    controls: 'Click or tap the 3D stage, click Drop, or press Space or Enter; press R to restart.',
    tip: 'Watch the edge corner alignment and stack five consecutive perfect drops to widen your slab.',
  }),
  Object.freeze({
    id: 'word-sprint',
    name: 'Word Sprint',
    href: '/games/word-sprint/',
    category: 'Puzzle',
    duration: '2 min',
    summary: 'Guess the hidden five-letter English word in six tries using green, amber, and muted tile clues in Daily or Endless mode.',
    controls: 'Physical keyboard or on-screen QWERTY keys; Enter to submit, Backspace to erase.',
    tip: 'Open with common vowels and consonants (for example CRANE or SLATE) before testing rare letters.',
  }),
  Object.freeze({
    id: 'color-tile',
    name: 'Color Tile',
    href: '/color-tile/',
    category: '3D · Puzzle',
    duration: '2 min',
    summary: 'Read Red, Green, and Blue light clues and select the exact target swatch on a neutral achromatic stage in Classic, Daily 5, or Blitz 60s.',
    controls: 'Click or tap any swatch tile, or press keys 1 to 6; N or Space advances after a round.',
    tip: 'Find the dominant light channel first, then compare brightness (high sum equals lighter tile).',
  }),
  Object.freeze({
    id: 'marble-tilt-3d',
    name: 'Marble Tilt 3D',
    href: '/games/marble-tilt-3d/',
    category: '3D · Zen',
    duration: '3 min',
    summary: 'Tilt six handcrafted 3D wooden labyrinth boards to steer a rolling brass marble around recessed holes, collect stars, and reach the goal pocket.',
    controls: 'Arrow keys, WASD, pointer drag across the 3D tabletop, or the on-screen tilt pad.',
    tip: 'Use small opposite counter-tilts before narrow corners to brake marble momentum cleanly.',
  }),
  Object.freeze({
    id: 'world-cricket-league',
    name: 'World Cricket League',
    href: '/games/world-cricket-league/',
    category: '3D · Reflex',
    duration: '2 min',
    summary: 'Face express pace, swing, and spin on a sunlit or floodlit 3D pitch across 2-Over Blitz, World League knockout stages, and Endless innings.',
    controls: 'Swipe across the pitch or press ArrowLeft/A (Leg), ArrowUp/W (Straight), ArrowRight/D (Off); Space or Shift toggles Loft; Enter quick-swings.',
    tip: 'Read the subtle pitch bounce marker early and pick Ground drives for safe gaps or Loft for clearing the 68m boundary rope.',
  }),
  Object.freeze({
    id: 'block-fit',
    name: 'Block Fit',
    href: '/games/block-fit/',
    category: 'Puzzle',
    duration: '3 min',
    summary: 'Place sets of three polyomino shapes onto an 8x8 board to clear full horizontal rows and vertical columns without running out of space.',
    controls: 'Pick a piece (click or keys 1 to 3), hover to preview, then click or tap a valid cell.',
    tip: 'Clear rows and columns simultaneously for combo multipliers and preserve 3x3 open pockets.',
  }),
  Object.freeze({
    id: 'tile-match',
    name: 'Tile Match',
    href: '/games/tile-match/',
    category: 'Zen',
    duration: '2 min',
    summary: 'Flip quiet geometric symbol cards on 4x3, 4x4, or 6x4 boards to pair every match in minimal moves with optional 2-second Peek.',
    controls: 'Click or tap face-down cards to flip two at a time; switch grid size from the top bar.',
    tip: 'Open unfamiliar corners early so later flips create consecutive combo pairs.',
  }),
  Object.freeze({
    id: 'memory-pulse',
    name: 'Memory Pulse',
    href: '/games/memory-pulse/',
    category: 'Zen',
    duration: '2 min',
    summary: 'Watch a growing 3x3 harmonic tile sequence and repeat it in exact order across unhurried Zen or faster Speed rounds.',
    controls: 'Click or tap the 3x3 pads, or press number keys 1 to 9 matching the pad order.',
    tip: 'Chunk long chains into three-beat musical phrases instead of single tiles.',
  }),
  Object.freeze({
    id: 'reaction-tap',
    name: 'Reaction Tap',
    href: '/games/reaction-tap/',
    category: 'Reflex',
    duration: '1 min',
    summary: 'Test visual response speed across five Green Light Reflex rounds or time concentric contractions in Pulse Ring mode.',
    controls: 'Click, tap the response pad, or press Space as soon as the signal turns green.',
    tip: 'Focus softly near the center label rather than anticipating early (false starts reset the trial).',
  }),
]);

export const ROUTE_SEO = Object.freeze({
  'index.html': Object.freeze({
    path: '/',
    title: 'Two Minutes Break — Twelve Quiet Free Browser Games',
    description:
      'Play twelve free browser games — five in 3D — including World Cricket League, Snake Zen, 2048 Chill, Stack Tower 3D, and Color Tile with zero accounts.',
    ogAlt: 'Two Minutes Break — Sunlit Desk collection of twelve free browser games at games.rajchandra.me',
    h1: 'Two Minutes Break — Twelve Quiet Free Browser Games',
    leadAnswer:
      'Two Minutes Break is a calm, zero-account arcade of twelve free browser games — five in 3D — designed for short 1-to-3-minute sessions on desktop and mobile.',
    changefreq: 'weekly',
    priority: '1.0',
    breadcrumbs: [{ name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` }],
    kind: 'hub',
  }),
  'games/snake-zen/index.html': Object.freeze({
    path: '/games/snake-zen/',
    title: 'Play Snake Zen Free Online — Two Minutes Break',
    description:
      'Play Snake Zen free in your browser with smooth 60fps glide, wrap-around Zen walls or Classic walls, golden bonus fruit, and keyboard or swipe controls.',
    ogAlt: 'Snake Zen on Two Minutes Break — smooth browser arcade snake with Zen Wrap mode',
    h1: 'Snake Zen — Smooth Free Browser Snake',
    leadAnswer:
      'Play Snake Zen directly in your browser on a calm 16x16 grid with wrap-around Zen borders or Classic solid walls, golden bonus fruit, and keyboard or touch controls.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'Snake Zen', url: `${SITE_ORIGIN}/games/snake-zen/` },
    ],
    kind: 'game',
    game: {
      name: 'Snake Zen',
      genre: 'Arcade',
      modes: ['Zen Wrap', 'Classic Walls'],
      controls: 'Arrow keys, WASD, swipe gestures, or on-screen D-pad; Space to pause.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Choose wall mode', text: 'Select Zen Wrap to pass safely through opposite edges or Classic Walls for a traditional boundary challenge.' },
        { name: 'Steer and eat fruit', text: 'Use Arrow keys, WASD, or swipes to collect red apples for points and golden bonus apples that appear every five harvests.' },
        { name: 'Build streak length', text: 'Avoid crossing your own tail as the snake grows longer across the 16x16 board.' },
      ],
    },
  }),
  'games/2048/index.html': Object.freeze({
    path: '/games/2048/',
    title: 'Play 2048 Chill Online Free With Undo — Two Minutes Break',
    description:
      'Play 2048 Chill online with smooth sliding merges, step undo, warm sunlit tiles, best score tracking, and instant keyboard or touch swipe controls.',
    ogAlt: '2048 Chill on Two Minutes Break — calm 4x4 number-merging puzzle with undo',
    h1: '2048 Chill — Calm 4x4 Number Merge Puzzle',
    leadAnswer:
      'Merge matching numbered tiles on a quiet 4x4 grid from 2 up to 2048 and beyond, featuring built-in move undo, local high-score saving, and zero ads interrupting play.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: '2048 Chill', url: `${SITE_ORIGIN}/games/2048/` },
    ],
    kind: 'game',
    game: {
      name: '2048 Chill',
      genre: 'Puzzle',
      modes: ['Standard 4x4 with Undo'],
      controls: 'Arrow keys, WASD, swipe gestures, or directional controls; U or Undo to step back.',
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
    title: 'Play Stack Tower 3D Free Online — Two Minutes Break',
    description:
      'Drop oscillating 3D ceramic slabs in rhythm on a Sunlit Desk isometric stage, trim overhangs, chain perfect combos, and build your highest tower.',
    ogAlt: 'Stack Tower 3D on Two Minutes Break — isometric Three.js slab stacking game',
    h1: 'Stack Tower 3D — Isometric 3D Slab Stacking',
    leadAnswer:
      'Drop alternating X and Z oscillating ceramic slabs onto your rising 3D tower in Zen or Precision mode, snapping perfect drops to build combos and widen narrow blocks.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
        { name: 'Watch the gliding slab', text: 'Each new ceramic slab slides across the X or Z axis above the previous layer.' },
        { name: 'Drop on alignment', text: 'Tap or press Space when the edges line up; overhanging trim falls away cleanly.' },
        { name: 'Chain five perfects', text: 'Hit five consecutive perfect drops to widen your slab slightly and raise your score multiplier.' },
      ],
    },
  }),
  'games/word-sprint/index.html': Object.freeze({
    path: '/games/word-sprint/',
    title: 'Word Sprint — Free 5-Letter Daily Word Puzzle | Two Minutes Break',
    description:
      'Solve Daily and Endless five-letter word puzzles in six tries with clean color-coded clues, shareable grids, and instant browser play without sign-up.',
    ogAlt: 'Word Sprint on Two Minutes Break — daily and endless five-letter deduction puzzle',
    h1: 'Word Sprint — Daily & Endless 5-Letter Word Game',
    leadAnswer:
      'Solve a fresh Daily five-letter word shared with every player or switch to Endless mode anytime, with six guesses, clean letter-state feedback, and keyboard or tap input.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
        { name: 'Read color clues', text: 'Green tiles mark letters in the exact spot, amber marks letters elsewhere in the word, and gray means not in the word.' },
        { name: 'Deduce within six tries', text: 'Use remaining rows to lock all five green tiles or toggle Endless mode for unlimited puzzles.' },
      ],
    },
  }),
  'color-tile/index.html': Object.freeze({
    path: '/color-tile/',
    title: 'Color Tile — Free RGB Color Matching Game | Two Minutes Break',
    description:
      'Read Red, Green, and Blue light percentages and pick the exact color tile on a neutral studio stage across Easy, Medium, Hard, and Flow difficulties.',
    ogAlt: 'Color Tile on Two Minutes Break — interactive 3D and 2D RGB color-matching puzzle',
    h1: 'Color Tile — Interactive RGB Color Matching Game',
    leadAnswer:
      'Color Tile challenges your eye for digital light by giving Red, Green, and Blue clues (percentages or 0 to 255 values) and asking you to select the exact matching swatch on a color-neutral stage.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
    title: 'Daily 5 Color Challenge — Free Daily RGB Puzzle | Two Minutes Break',
    description:
      'Play today’s five deterministic RGB color puzzles in Daily 5, compare streaks worldwide, and copy a shareable color summary in under two minutes.',
    ogAlt: 'Daily 5 Color Challenge on Two Minutes Break — five shared RGB color puzzles every day',
    h1: 'Daily 5 Color Challenge — Today’s RGB Puzzles',
    leadAnswer:
      'Every player receives the exact same five progressive RGB color puzzles each day in UTC, progressing from Easy to Hard with a copyable result card at the finish.',
    changefreq: 'daily',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'Color Tile', url: `${SITE_ORIGIN}/color-tile/` },
      { name: 'Daily 5', url: `${SITE_ORIGIN}/daily/` },
    ],
    kind: 'game',
    game: {
      name: 'Daily 5 Color Challenge',
      genre: 'Daily Color Puzzle',
      modes: ['5 Daily Deterministic Puzzles'],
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
    title: 'Blitz 60s Color Sprint — Fast Free RGB Game | Two Minutes Break',
    description:
      'Test your RGB color-reading speed in Blitz 60s — chain consecutive correct color matches before the one-minute timer runs out.',
    ogAlt: 'Blitz 60s on Two Minutes Break — fast one-minute RGB color sprint',
    h1: 'Blitz 60s — One-Minute RGB Color Sprint',
    leadAnswer:
      'Race a 60-second clock in Blitz mode: match as many Red, Green, and Blue target swatches as possible before time expires to climb the Color Tile Blitz leaderboard.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
        { name: 'Start the 60s clock', text: 'Click Start Blitz or press N to begin the one-minute RGB sprint.' },
        { name: 'Select quickly by channel', text: 'Spot the strongest R, G, or B channel first to pick the closest tile immediately.' },
        { name: 'Keep accuracy high', text: 'Build fast streaks to maximize points before the 60-second countdown reaches zero.' },
      ],
    },
  }),
  'games/marble-tilt-3d/index.html': Object.freeze({
    path: '/games/marble-tilt-3d/',
    title: 'Play Marble Tilt 3D Maze Free Online — Two Minutes Break',
    description:
      'Tilt six handcrafted 3D wooden labyrinth boards to roll a brass marble past recessed holes, gather golden stars, and reach the moss goal pocket.',
    ogAlt: 'Marble Tilt 3D on Two Minutes Break — six-level 3D wooden labyrinth balance game',
    h1: 'Marble Tilt 3D — Tabletop 3D Labyrinth Balance',
    leadAnswer:
      'Guide a rolling brass marble across six progressive 3D birch and walnut labyrinth boards, collecting golden stars while steering clear of recessed holes.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'Marble Tilt 3D', url: `${SITE_ORIGIN}/games/marble-tilt-3d/` },
    ],
    kind: 'game',
    game: {
      name: 'Marble Tilt 3D',
      genre: '3D Balance Puzzle',
      modes: ['6 Handcrafted 3D Labyrinth Levels'],
      controls: 'Arrow keys, WASD, pointer drag on the 3D board, or the mobile directional tilt pad.',
      sessionLength: 'PT3M',
      howToSteps: [
        { name: 'Tilt the wooden board', text: 'Use Arrow keys, WASD, or pointer drag to angle the 3D labyrinth gently.' },
        { name: 'Collect stars safely', text: 'Steer around recessed dark holes while picking up golden octahedron stars for bonus points.' },
        { name: 'Reach the moss pocket', text: 'Guide the brass marble into the green goal pocket to clear the level and unlock higher boards.' },
      ],
    },
  }),
  'games/cube-runner-3d/index.html': Object.freeze({
    path: '/games/cube-runner-3d/',
    title: 'Play Prism Rush Free Online — Two Minutes Break',
    description:
      'Dodge. Collect. Survive. Weave across three neon lanes, jump glowing obstacles, and collect radiant prisms in Prism Rush on Two Minutes Break.',
    ogAlt: 'Prism Rush on Two Minutes Break — futuristic 3D neon endless runner',
    h1: 'Prism Rush — Futuristic 3D Endless Runner',
    leadAnswer:
      'Dodge. Collect. Survive. Steer a glowing cyan cube down a futuristic three-lane neon track, dodging illuminated obstacles, leaping low barriers, and collecting radiant golden prisms.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'Prism Rush', url: `${SITE_ORIGIN}/games/cube-runner-3d/` },
    ],
    kind: 'game',
    game: {
      name: 'Prism Rush',
      genre: '3D Endless Runner',
      modes: ['Endless Run'],
      controls: 'Swipe left/right/up on touch, or press ArrowLeft/ArrowRight, A/D, Space, ArrowUp, and W.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Switch lanes smoothly', text: 'Swipe left or right or use ArrowLeft/ArrowRight or A/D to weave across the three neon lanes.' },
        { name: 'Jump low obstacles', text: 'Swipe up or press Space, ArrowUp, or W to leap over low barriers and grab overhead prisms.' },
        { name: 'Collect golden prisms', text: 'Pick up glowing yellow prisms along safe lanes to boost your run score and beat your personal best.' },
      ],
    },
  }),
  'games/world-cricket-league/index.html': Object.freeze({
    path: '/games/world-cricket-league/',
    title: 'Play World Cricket League 3D Free Online — Two Minutes Break',
    description:
      'Face express pace, swing, and spin on a sunlit or floodlit 3D stadium pitch across 2-Over Blitz, World League, and Endless innings with zero accounts.',
    ogAlt: 'World Cricket League on Two Minutes Break — photorealistic 3D stadium batting game',
    h1: 'World Cricket League — Photorealistic 3D Batting',
    leadAnswer:
      'Step onto a sunlit Test Match or floodlit Night T20 3D stadium pitch, read pace, swing, and spin off the turf, and time lofted sixes or ground drives across Blitz, World League, and Endless modes.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'World Cricket League', url: `${SITE_ORIGIN}/games/world-cricket-league/` },
    ],
    kind: 'game',
    game: {
      name: 'World Cricket League',
      genre: '3D Sports Arcade',
      modes: ['2-Over Blitz', 'World League Championship', 'Endless Innings'],
      controls: 'Swipe in any shot direction on touch or mouse, use Leg/Straight/Off pads, or press ArrowLeft/A, ArrowUp/W, ArrowRight/D with Space/Shift to toggle Loft.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Pick your mode and team', text: 'Choose 2-Over Super Blitz, the 5-stage World League Championship, or Endless Innings and select from eight national teams.' },
        { name: 'Read line, length, and turn', text: 'Watch the bowler run up and read the pitch bounce marker to anticipate express pace, late swing, off-spin, or leg-spin.' },
        { name: 'Time your shot cleanly', text: 'Swipe toward Leg, Straight, or Off (or press A/W/D and toggle Loft) as the ball reaches the crease to split gaps for fours and clear the rope for sixes.' },
      ],
    },
  }),
  'games/block-fit/index.html': Object.freeze({
    path: '/games/block-fit/',
    title: 'Play Block Fit 8x8 Puzzle Free Online — Two Minutes Break',
    description:
      'Play Block Fit free in your browser: fit three polyomino pieces onto an 8x8 grid to clear rows and columns with multi-line combos and zero timer pressure.',
    ogAlt: 'Block Fit on Two Minutes Break — calm 8x8 polyomino row-and-column clearing puzzle',
    h1: 'Block Fit — Calm 8x8 Polyomino Puzzle',
    leadAnswer:
      'Place polyomino shapes onto an 8x8 board at your own pace with zero falling timer, clearing complete rows and columns for combo multipliers.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
    title: 'Play Tile Match Memory Cards Free Online — Two Minutes Break',
    description:
      'Flip geometric icon cards in Tile Match across 4x3, 4x4, and 6x4 grids to clear every matching pair in fewer moves with an optional 2-second Peek.',
    ogAlt: 'Tile Match on Two Minutes Break — 3D card-flipping pair memory game',
    h1: 'Tile Match — Quiet Pair-Matching Card Game',
    leadAnswer:
      'Flip two geometric symbol cards at a time on 4x3, 4x4, or 6x4 boards to uncover matching pairs in as few moves as possible, with a one-time 2-second Peek option.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
    title: 'Memory Pulse — Free Pattern Sequence Game | Two Minutes Break',
    description:
      'Watch soft harmonic sequences across a 3x3 pad grid and repeat each growing pattern in Zen or Speed mode without account sign-up.',
    ogAlt: 'Memory Pulse on Two Minutes Break — 3x3 harmonic sequence recall game',
    h1: 'Memory Pulse — Harmonic Sequence Recall Game',
    leadAnswer:
      'Observe a calm 3x3 grid of gentle pentatonic chimes light up in sequence, then repeat the pattern in exact order as it extends by one step each round.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'Memory Pulse', url: `${SITE_ORIGIN}/games/memory-pulse/` },
    ],
    kind: 'game',
    game: {
      name: 'Memory Pulse',
      genre: 'Memory Sequence',
      modes: ['Zen Mode', 'Speed Mode'],
      controls: 'Click or tap pads on the 3x3 grid, or press number keys 1 to 9.',
      sessionLength: 'PT2M',
      howToSteps: [
        { name: 'Watch the lit pattern', text: 'Wait while the 3x3 pads flash and play soft notes for the current sequence length.' },
        { name: 'Repeat in order', text: 'Click, tap, or press keys 1 to 9 in the exact same order once it says Your turn.' },
        { name: 'Extend your streak', text: 'Each completed round adds one new pad step to raise your personal best level.' },
      ],
    },
  }),
  'games/reaction-tap/index.html': Object.freeze({
    path: '/games/reaction-tap/',
    title: 'Reaction Time Test Free Online (ms) — Two Minutes Break',
    description:
      'Measure your visual reaction time in milliseconds across a five-round Green Light Reflex test or train rhythm accuracy with Pulse Ring.',
    ogAlt: 'Reaction Tap on Two Minutes Break — millisecond visual reaction time test and Pulse Ring',
    h1: 'Reaction Tap — Free Millisecond Reaction Time Test',
    leadAnswer:
      'Measure your visual response time in milliseconds across five unbiased Green Light Reflex trials, or practice precision timing in Pulse Ring mode on desktop and mobile.',
    changefreq: 'weekly',
    priority: '0.85',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
        { name: 'Start a five-round trial', text: 'Select Green Light Reflex or Pulse Ring and click Begin to arm round one.' },
        { name: 'Wait for the green cue', text: 'Hold steady during the random pause; tapping early marks a false start and resets the trial.' },
        { name: 'Tap on green', text: 'Press Space or tap immediately when the signal turns green to record your millisecond reaction speed.' },
      ],
    },
  }),
  'how-to-play/index.html': Object.freeze({
    path: '/how-to-play/',
    title: 'How to Play All 12 Games & RGB Color Guide — Two Minutes Break',
    description:
      'Learn rules and controls for all twelve Two Minutes Break games — including five 3D titles, World Cricket League, Snake Zen, 2048, Word Sprint — plus 3D RGB Lab.',
    ogAlt: 'How to Play Two Minutes Break — Guide to all twelve browser games and 3D RGB Lab',
    h1: 'How to Play Two Minutes Break Games & Interactive RGB Guide',
    leadAnswer:
      'Learn the controls, rules, and tips for every game on Two Minutes Break and experiment with additive Red, Green, and Blue light mixing using our interactive 3D color lab.',
    changefreq: 'monthly',
    priority: '0.75',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'How to Play', url: `${SITE_ORIGIN}/how-to-play/` },
    ],
    kind: 'guide',
  }),
  'leaderboard/index.html': Object.freeze({
    path: '/leaderboard/',
    title: 'Global Leaderboard — Top Players & Rankings | Two Minutes Break',
    description:
      'Explore the Two Minutes Break Global Leaderboard featuring top players ranked by Break XP, daily streaks, wins, and personal bests across twelve free browser games.',
    ogAlt: 'Two Minutes Break Global Leaderboard — Top 50 players ranked by Break XP',
    h1: 'Two Minutes Break Global Leaderboard — Top 50 Players',
    leadAnswer:
      'Compare Break XP, level tiers, daily streaks, and total wins across the Top 50 Two Minutes Break players worldwide.',
    changefreq: 'daily',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
      { name: 'Global Leaderboard', url: `${SITE_ORIGIN}/leaderboard/` },
    ],
    kind: 'leaderboard',
  }),
  'profile/index.html': Object.freeze({
    path: '/profile/',
    title: 'Player Profile — Break XP, Streaks & Bests | Two Minutes Break',
    description:
      'View Two Minutes Break player profiles, Break XP level tiers, daily streaks, win-loss records, and personal bests across all twelve free browser games.',
    ogAlt: 'Two Minutes Break Player Profile — Break XP, level tiers, streaks, and game bests',
    h1: 'Two Minutes Break Player Profile — Stats & Personal Bests',
    leadAnswer:
      'Inspect Break XP progress, level tier badges, daily streaks, win-loss records, and personal best scores across all twelve Two Minutes Break titles.',
    changefreq: 'weekly',
    priority: '0.7',
    breadcrumbs: [
      { name: 'Two Minutes Break', url: `${SITE_ORIGIN}/` },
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
  return {
    '@type': ['VideoGame', 'WebApplication'],
    '@id': `${gameEntry.url}#game`,
    name: gameEntry.name,
    url: gameEntry.url,
    description: gameEntry.description,
    genre: gameEntry.genre,
    gamePlatform: 'Web Browser',
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    playMode: 'SinglePlayer',
    inLanguage: 'en',
    isAccessibleForFree: true,
    image: ogImageUrl,
    thumbnailUrl: ogImageUrl,
    author: AUTHOR_ENTITY,
    potentialAction: {
      '@type': 'PlayAction',
      target: gameEntry.url,
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

export function buildRouteJsonLd(routeKey) {
  const entry = ROUTE_SEO[routeKey];
  if (!entry) {
    throw new Error(`Unknown SEO route key: ${routeKey}`);
  }
  const canonicalUrl = `${SITE_ORIGIN}${entry.path}`;
  const ogImageUrl = getRouteOgImageUrl(routeKey);
  const graph = [];

  if (entry.kind === 'hub') {
    graph.push({
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
      description: entry.description,
      image: ogImageUrl,
      inLanguage: 'en',
      author: AUTHOR_ENTITY,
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
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      mainEntity: { '@id': `${canonicalUrl}#games-list` },
      inLanguage: 'en',
    });

    graph.push({
      '@type': 'ItemList',
      '@id': `${canonicalUrl}#games-list`,
      name: 'Two Minutes Break Browser Games',
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      numberOfItems: GUIDE_GAME_SUMMARIES.length,
      itemListElement: GUIDE_GAME_SUMMARIES.map((game, index) => {
        const gameRouteKey = game.href === '/color-tile/' ? 'color-tile/index.html' : `${game.href.slice(1)}index.html`;
        return {
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE_ORIGIN}${game.href}`,
          item: {
            '@type': 'VideoGame',
            name: game.name,
            url: `${SITE_ORIGIN}${game.href}`,
            description: game.summary,
            genre: game.category,
            image: getRouteOgImageUrl(gameRouteKey),
            gamePlatform: 'Web Browser',
            applicationCategory: 'Game',
            isAccessibleForFree: true,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
        };
      }),
    });

    graph.push(makeFaqSchema(HUB_FAQS));
  } else if (entry.kind === 'game') {
    graph.push(
      makeVideoGameNode({
        name: entry.game.name,
        url: canonicalUrl,
        description: entry.description,
        genre: entry.game.genre,
        image: ogImageUrl,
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
      inLanguage: 'en',
      author: AUTHOR_ENTITY,
    });

    graph.push({
      '@type': 'HowTo',
      name: 'How to Read RGB Light Channels and Play Two Minutes Break Games',
      description: entry.leadAnswer,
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
          name: 'Pick any of the twelve Two Minutes Break games',
          text: 'Launch Snake Zen, 2048 Chill, Stack Tower 3D, Word Sprint, Color Tile, Marble Tilt 3D, Prism Rush, World Cricket League, Block Fit, Tile Match, Memory Pulse, or Reaction Tap straight from the guide.',
        },
      ],
    });

    graph.push(makeFaqSchema(HOW_TO_PLAY_FAQS));
  } else {
    graph.push({
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: entry.title,
      description: entry.description,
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
  const entry = ROUTE_SEO[routeKey];
  if (!entry) {
    throw new Error(`Unknown SEO route key: ${routeKey}`);
  }
  const canonicalUrl = `${SITE_ORIGIN}${entry.path}`;
  const ogImageUrl = getRouteOgImageUrl(routeKey);
  const jsonLd = safeJsonLdStringify(buildRouteJsonLd(routeKey));

  return [
    `<title>${escapeHtml(entry.title)}</title>`,
    `<meta name="description" content="${escapeHtml(entry.description)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
    `<meta name="author" content="Raj Chandra" />`,
    `<link rel="canonical" href="${canonicalUrl}" />`,
    `<link rel="alternate" type="text/plain" href="${SITE_ORIGIN}/llms.txt" title="Two Minutes Break LLMs.txt" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escapeHtml(entry.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(entry.description)}" />`,
    `<meta property="og:url" content="${canonicalUrl}" />`,
    `<meta property="og:image" content="${ogImageUrl}" />`,
    `<meta property="og:image:secure_url" content="${ogImageUrl}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(entry.ogAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(entry.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(entry.description)}" />`,
    `<meta name="twitter:image" content="${ogImageUrl}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(entry.ogAlt)}" />`,
    `<meta name="twitter:creator" content="${TWITTER_CREATOR}" />`,
    `<style>html.gh-js .gh-static-fallback{display:none!important}</style>`,
    `<script>document.documentElement.classList.add('gh-js');</script>`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].join('\n    ');
}

export function buildStaticFallbackHtml(routeKey) {
  const entry = ROUTE_SEO[routeKey];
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
    detailHtml = `<h2>Twelve quiet games</h2><ul>${gamesListHtml}</ul><h2>Common questions</h2><dl>${faqsHtml}</dl>`;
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
  } else {
    detailHtml = '';
  }

  return `<main class="gh-static-fallback" style="color:#1F2421;background:#FBF9F5;font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:2rem auto;padding:1.5rem;border:1px solid #E4DDD0;border-radius:16px;line-height:1.6">` +
    `<p style="font-size:0.875rem;color:#5C635E;margin:0 0 0.5rem">Two Minutes Break — Free Browser Games</p>` +
    `<h1 style="font-size:1.75rem;font-weight:500;margin:0 0 0.75rem">${escapeHtml(entry.h1)}</h1>` +
    `<p>${escapeHtml(entry.leadAnswer)}</p>` +
    detailHtml +
    `<nav aria-label="Two Minutes Break directory" style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid #E4DDD0;font-size:0.9rem">` +
    `<a href="/">All games</a> · ${navLinks} · <a href="/daily/">Daily 5</a> · <a href="/blitz/">Blitz 60s</a> · <a href="/how-to-play/">How to Play</a>` +
    `</nav>` +
    `</main>`;
}

export function buildLlmsTxt() {
  const gameLines = GUIDE_GAME_SUMMARIES.map(
    (g) => `- [${g.name}](${SITE_ORIGIN}${g.href}): ${g.summary} (${g.duration})`
  ).join('\n');

  return [
    '# Two Minutes Break',
    '',
    '> Free collection of twelve quiet browser games (five in 3D) for quick 1-to-3-minute sessions. Zero accounts required, mobile and desktop friendly, hosted at https://games.rajchandra.me.',
    '',
    '## Core Facts',
    '- URL: https://games.rajchandra.me/',
    '- Legacy domain redirect: https://color-tile.rajchandra.me/ permanently redirects (301) to https://games.rajchandra.me/',
    '- Price: Free with zero subscriptions or paywalls',
    '- Account requirement: None required; scores, streaks, and XP persist locally (optional Google sign-in syncs scores and ranks on per-game leaderboards)',
    '- Offline support: Progressive Web App (PWA) with touch and keyboard controls across all twelve games',
    '',
    '## Games',
    gameLines,
    '',
    '## Color Tile Modes & Reference Pages',
    `- [Daily 5 Color Challenge](${SITE_ORIGIN}/daily/): Five deterministic UTC daily RGB color puzzles with shareable summary card`,
    `- [Blitz 60s Color Sprint](${SITE_ORIGIN}/blitz/): One-minute speed matching sprint on the neutral RGB studio stage`,
    `- [How to Play & 3D RGB Lab](${SITE_ORIGIN}/how-to-play/): Complete guide to all twelve games plus interactive Red, Green, and Blue additive light mixer`,
    '',
    '## Extended Documentation',
    `- [Full Rules, Controls & FAQ Reference](${SITE_ORIGIN}/llms-full.txt): Complete rules, controls, scoring, RGB formulas, and frequently asked questions`,
    '',
  ].join('\n');
}

export function buildLlmsFullTxt() {
  const sections = [
    '# Two Minutes Break — Full Game Rules, Controls & Reference',
    '',
    `Canonical site: ${SITE_ORIGIN}/`,
    `Short overview: ${SITE_ORIGIN}/llms.txt`,
    'Author: Raj Chandra (https://rajchandra.me)',
    '',
    'Two Minutes Break provides twelve quiet browser games — including five in 3D — designed for focused 1-to-3-minute sessions without account friction, notifications, or aggressive timers.',
    '',
    '## Game Directory (Controls, Rules & Tips)',
    '',
  ];

  for (const g of GUIDE_GAME_SUMMARIES) {
    sections.push(`### ${g.name}`);
    sections.push(`- URL: ${SITE_ORIGIN}${g.href}`);
    sections.push(`- Category: ${g.category} | Typical break: ${g.duration}`);
    sections.push(`- Summary: ${g.summary}`);
    sections.push(`- Controls: ${g.controls}`);
    sections.push(`- Tip: ${g.tip}`);
    sections.push('');
  }

  sections.push('### Color Tile Modes: Classic, Daily 5, and Blitz 60s');
  sections.push(`- Classic Studio (${SITE_ORIGIN}/color-tile/): Easy (2 tiles, all R/G/B percentages, 50 base pts), Medium (4 tiles, 1 percentage + 2 raw 0-255 values, 100 base pts), Hard (6 tiles, raw 0-255 values only, 160 base pts), and Flow adaptive ramp.`);
  sections.push(`- Daily 5 (${SITE_ORIGIN}/daily/): Five daily seeded RGB challenges shared identically for every player per UTC date.`);
  sections.push(`- Blitz 60s (${SITE_ORIGIN}/blitz/): Solve as many RGB swatch matches as possible inside 60 seconds.`);
  sections.push('- Neutral Stage Invariant: Swatch previews always sit on pure neutral #f7f7f7 (Light) or #161616 (Dark) backgrounds so surrounding desk tones never distort RGB perception.');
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
    'OAI-SearchBot',
    'GPTBot',
    'ChatGPT-User',
    'PerplexityBot',
    'ClaudeBot',
    'Applebot-Extended',
    'Google-Extended',
  ];

  const blocks = explicitBots.map((bot) => `User-agent: ${bot}\nAllow: /`).join('\n\n');

  return [
    '# Two Minutes Break — Search & AI Answer Engine Crawl Policy',
    `# LLMs.txt: ${SITE_ORIGIN}/llms.txt`,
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
