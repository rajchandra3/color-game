import React from 'react';

export const GAME_IDENTITY_SPECS = Object.freeze({
  'cube-runner-3d': Object.freeze({
    id: 'cube-runner-3d',
    title: 'Prism Rush',
    logoLines: Object.freeze(['PRISM', 'RUSH']),
    tagline: 'Dodge. Collect. Survive.',
    archetype: 'runner',
    tileBgFrom: '#101C4B',
    tileBgTo: '#070D24',
    accent: '#00E5FF',
    secondary: '#FFC928',
    wordTop: 'from-[#8AF9FF] via-[#00E5FF] to-[#0099FF]',
    wordBottom: 'from-[#FFF099] via-[#FFC928] to-[#FF7B1C]',
  }),
  'snake-zen': Object.freeze({
    id: 'snake-zen',
    title: 'Snake Zen',
    logoLines: Object.freeze(['SNAKE', 'ZEN']),
    tagline: 'Glide. Grow. Flow.',
    archetype: 'arcade',
    tileBgFrom: '#123832',
    tileBgTo: '#091E1B',
    accent: '#34D399',
    secondary: '#FFC928',
    wordTop: 'from-[#A7F3D0] via-[#34D399] to-[#059669]',
    wordBottom: 'from-[#FFF099] via-[#FFC943] to-[#F59E0B]',
  }),
  2048: Object.freeze({
    id: '2048',
    title: '2048 Chill',
    logoLines: Object.freeze(['2048', 'CHILL']),
    tagline: 'Slide. Merge. Double.',
    archetype: 'puzzle',
    tileBgFrom: '#2B2244',
    tileBgTo: '#17132A',
    accent: '#FFC943',
    secondary: '#FB923C',
    wordTop: 'from-[#FFF3B0] via-[#FFC943] to-[#F59E0B]',
    wordBottom: 'from-[#FED7AA] via-[#FB923C] to-[#EA580C]',
  }),
  'stack-tower-3d': Object.freeze({
    id: 'stack-tower-3d',
    title: 'Stack Tower 3D',
    logoLines: Object.freeze(['STACK', 'TOWER']),
    tagline: 'Time. Drop. Ascend.',
    archetype: '3d',
    tileBgFrom: '#2A1D49',
    tileBgTo: '#120E28',
    accent: '#FF9F2E',
    secondary: '#72C9EC',
    wordTop: 'from-[#FFE699] via-[#FFB340] to-[#F97316]',
    wordBottom: 'from-[#BAE6FD] via-[#72C9EC] to-[#38BDF8]',
  }),
  'word-sprint': Object.freeze({
    id: 'word-sprint',
    title: 'Word Sprint',
    logoLines: Object.freeze(['WORD', 'SPRINT']),
    tagline: 'Deduce. Spell. Solve.',
    archetype: 'word',
    tileBgFrom: '#133742',
    tileBgTo: '#0A1E28',
    accent: '#10B981',
    secondary: '#FFC943',
    wordTop: 'from-[#A7F3D0] via-[#34D399] to-[#10B981]',
    wordBottom: 'from-[#FFF099] via-[#FFC943] to-[#F59E0B]',
  }),
  'color-tile': Object.freeze({
    id: 'color-tile',
    title: 'Color Tile',
    logoLines: Object.freeze(['COLOR', 'TILE']),
    tagline: 'Read. Mix. Match.',
    archetype: 'studio',
    tileBgFrom: '#23262F',
    tileBgTo: '#12141A',
    accent: '#FF4D5E',
    secondary: '#38BDF8',
    wordTop: 'from-[#FF8FA3] via-[#FF5C77] to-[#38BDF8]',
    wordBottom: 'from-[#A7F3D0] via-[#FFC943] to-[#F59E0B]',
  }),
  'color-tile-daily': Object.freeze({
    id: 'color-tile-daily',
    title: 'Color Tile Daily 5',
    logoLines: Object.freeze(['DAILY 5', 'STUDIO']),
    tagline: 'Five Calibrated Swatches.',
    archetype: 'studio',
    tileBgFrom: '#23262F',
    tileBgTo: '#12141A',
    accent: '#34D399',
    secondary: '#FFC943',
    wordTop: 'from-[#A7F3D0] via-[#34D399] to-[#10B981]',
    wordBottom: 'from-[#FFF099] via-[#FFC943] to-[#F59E0B]',
  }),
  'color-tile-blitz': Object.freeze({
    id: 'color-tile-blitz',
    title: 'Color Tile Blitz 60s',
    logoLines: Object.freeze(['BLITZ', '60s']),
    tagline: 'Sixty Seconds of RGB.',
    archetype: 'studio',
    tileBgFrom: '#23262F',
    tileBgTo: '#12141A',
    accent: '#FFC943',
    secondary: '#FF4D5E',
    wordTop: 'from-[#FFF099] via-[#FFC943] to-[#F97316]',
    wordBottom: 'from-[#FF8FA3] via-[#FF4D5E] to-[#E11D48]',
  }),
  'marble-tilt-3d': Object.freeze({
    id: 'marble-tilt-3d',
    title: 'Marble Tilt 3D',
    logoLines: Object.freeze(['MARBLE', 'TILT']),
    tagline: 'Tilt. Balance. Roll.',
    archetype: 'zen',
    tileBgFrom: '#3A2618',
    tileBgTo: '#1F130B',
    accent: '#FBBF24',
    secondary: '#34D399',
    wordTop: 'from-[#FFF3B0] via-[#FBBF24] to-[#D97706]',
    wordBottom: 'from-[#A7F3D0] via-[#34D399] to-[#10B981]',
  }),
  'world-cricket-league': Object.freeze({
    id: 'world-cricket-league',
    title: 'World Cricket League',
    logoLines: Object.freeze(['WORLD', 'CRICKET']),
    tagline: 'Read. Time. Six.',
    archetype: 'sports',
    tileBgFrom: '#123A2B',
    tileBgTo: '#081F17',
    accent: '#22C55E',
    secondary: '#FFC943',
    wordTop: 'from-[#FFF099] via-[#FFC943] to-[#F59E0B]',
    wordBottom: 'from-[#A7F3D0] via-[#34D399] to-[#16A34A]',
  }),
  'block-fit': Object.freeze({
    id: 'block-fit',
    title: 'Block Fit',
    logoLines: Object.freeze(['BLOCK', 'FIT']),
    tagline: 'Place. Align. Clear.',
    archetype: 'puzzle',
    tileBgFrom: '#132C4A',
    tileBgTo: '#0A182B',
    accent: '#2DD4BF',
    secondary: '#FFC943',
    wordTop: 'from-[#99F6E4] via-[#2DD4BF] to-[#0891B2]',
    wordBottom: 'from-[#FFF099] via-[#FFC943] to-[#F59E0B]',
  }),
  'tile-match': Object.freeze({
    id: 'tile-match',
    title: 'Tile Match',
    logoLines: Object.freeze(['TILE', 'MATCH']),
    tagline: 'Flip. Remember. Pair.',
    archetype: 'zen',
    tileBgFrom: '#242254',
    tileBgTo: '#121130',
    accent: '#72C9EC',
    secondary: '#FFC943',
    wordTop: 'from-[#BAE6FD] via-[#72C9EC] to-[#38BDF8]',
    wordBottom: 'from-[#FFF099] via-[#FFC943] to-[#F59E0B]',
  }),
  'memory-pulse': Object.freeze({
    id: 'memory-pulse',
    title: 'Memory Pulse',
    logoLines: Object.freeze(['MEMORY', 'PULSE']),
    tagline: 'Listen. Watch. Echo.',
    archetype: 'zen',
    tileBgFrom: '#281A4E',
    tileBgTo: '#130C29',
    accent: '#A78BFA',
    secondary: '#00E5FF',
    wordTop: 'from-[#DDD6FE] via-[#A78BFA] to-[#7C3AED]',
    wordBottom: 'from-[#A5F3FC] via-[#00E5FF] to-[#06B6D4]',
  }),
  'reaction-tap': Object.freeze({
    id: 'reaction-tap',
    title: 'Reaction Tap',
    logoLines: Object.freeze(['REACTION', 'TAP']),
    tagline: 'Wait. React. Strike.',
    archetype: 'reflex',
    tileBgFrom: '#132F3E',
    tileBgTo: '#091923',
    accent: '#34D399',
    secondary: '#FFC928',
    wordTop: 'from-[#FFF099] via-[#FFC928] to-[#F97316]',
    wordBottom: 'from-[#A7F3D0] via-[#34D399] to-[#10B981]',
  }),
});

export function getGameIdentitySpec(gameId) {
  return GAME_IDENTITY_SPECS[gameId] || GAME_IDENTITY_SPECS['cube-runner-3d'];
}

function renderGameMotif(gameId) {
  switch (gameId) {
    case 'cube-runner-3d':
      return (
        <g>
          {/* Neon lane perspective rails */}
          <path d="M12 54L24 30" stroke="#00E5FF" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
          <path d="M52 54L40 30" stroke="#00E5FF" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
          {/* Electric cyan isometric runner cube */}
          <polygon points="32,24 44,30 32,36 20,30" fill="#7AF7FF" />
          <polygon points="20,30 32,36 32,50 20,44" fill="#00D8F5" />
          <polygon points="44,30 32,36 32,50 44,44" fill="#009EC2" />
          <polygon
            points="32,24 44,30 44,44 32,50 20,44 20,30"
            fill="none"
            stroke="#C7FDFF"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Floating golden prism collectible above */}
          <polygon points="32,7 38,15 32,22 26,15" fill="#FFD43B" stroke="#FFF4B8" strokeWidth="1.2" />
          <polygon points="32,7 38,15 32,15" fill="#FFE885" />
        </g>
      );

    case 'snake-zen':
      return (
        <g>
          {/* Back coil loop & graceful curled tail tip on left */}
          <path
            d="M8.5 45.5C6.5 43.2 7.8 39.8 11 40.5C13.2 41 14.8 43 18 43H37C42.2 43 45 45.4 45 48.6C45 52 41.4 54.2 35.2 54.2H18.5C12.8 54.2 9.8 51.6 10.5 48.2"
            fill="#064E3B"
          />
          <path
            d="M9.8 45C8.5 43.4 9.4 41.4 11.3 41.8C13.2 42.2 14.8 44 18.5 44H36.5C41 44 43.6 45.8 43.6 48.5C43.6 51.3 40.3 53 34.8 53H18.8C13.8 53 11.2 50.8 11.8 48.2C12.3 46.2 14.8 45.2 18.5 45.2"
            fill="#059669"
          />

          {/* Flared upright Cobra Hood silhouette curving seamlessly into front coil */}
          <path
            d="M27 8.8C18.4 8.8 11.4 15.3 11.4 23.3C11.4 29.4 15.4 33.9 19.4 38.5L20.3 45.8C20.5 48.2 23.4 49.8 27 49.8C30.6 49.8 33.5 48.2 33.7 45.8L34.6 38.5C38.6 33.9 42.6 29.4 42.6 23.3C42.6 15.3 35.6 8.8 27 8.8Z"
            fill="#064E3B"
          />
          <path
            d="M27 10C19.1 10 12.9 15.9 12.9 23.2C12.9 28.7 16.5 32.9 20.3 37.4L21.3 45.4C21.5 47.3 23.9 48.6 27 48.6C30.1 48.6 32.5 47.3 32.7 45.4L33.7 37.4C37.5 32.9 41.1 28.7 41.1 23.2C41.1 15.9 34.9 10 27 10Z"
            fill="#10B981"
            stroke="#6EE7B7"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Sculpted inner hood wing highlights */}
          <path
            d="M16.2 21.4C15.5 25.1 17.2 29.1 19.8 32.1"
            stroke="#6EE7B7"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M37.8 21.4C38.5 25.1 36.8 29.1 34.2 32.1"
            stroke="#6EE7B7"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Pale yellow-green upright Cobra Belly Plates (scutes) with rounded base */}
          <path
            d="M22.2 25.4C22.2 23.4 24.3 22.1 27 22.1C29.7 22.1 31.8 23.4 31.8 25.4L31.2 45.2C31.1 46.9 29.3 48 27 48C24.7 48 22.9 46.9 22.8 45.2L22.2 25.4Z"
            fill="#FDE68A"
            stroke="#047857"
            strokeWidth="1"
          />
          <path
            d="M22.6 29.4H31.4M22.7 33.7H31.3M22.8 38H31.2M23 42.3H31"
            stroke="#D97706"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.78"
          />

          {/* Front emerald coil wrapping smoothly across the cobra base */}
          <path
            d="M12.2 49.2C12.2 46.6 15.8 45 21 45H35.5C39.8 45 42.8 46.7 42.8 49.2C42.8 51.7 39.6 53.3 34.8 53.3H19.8C15.2 53.3 12.2 51.6 12.2 49.2Z"
            fill="#10B981"
            stroke="#047857"
            strokeWidth="1.1"
          />
          <path
            d="M16.5 48.4H34.5"
            stroke="#A7F3D0"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Broad rounded Cobra Head & sculpted brow crown */}
          <path
            d="M27 11.1C21.2 11.1 17.2 14.5 17.2 19.1C17.2 23.3 21.2 26.1 27 26.1C32.8 26.1 36.8 23.3 36.8 19.1C36.8 14.5 32.8 11.1 27 11.1Z"
            fill="#34D399"
            stroke="#A7F3D0"
            strokeWidth="1.1"
          />
          <ellipse cx="27" cy="14.1" rx="5.2" ry="1.8" fill="#D1FAE5" opacity="0.55" />

          {/* Expressive glossy Cobra eyes with angled brows & crisp catchlights */}
          <ellipse cx="22.3" cy="18.7" rx="2.7" ry="2.9" fill="#F8FAFC" />
          <ellipse cx="31.7" cy="18.7" rx="2.7" ry="2.9" fill="#F8FAFC" />
          <circle cx="22.7" cy="18.9" r="1.75" fill="#051B14" />
          <circle cx="31.3" cy="18.9" r="1.75" fill="#051B14" />
          <circle cx="23.3" cy="18.1" r="0.7" fill="#FFFFFF" />
          <circle cx="31.9" cy="18.1" r="0.7" fill="#FFFFFF" />
          <path
            d="M19.2 16.4C20.6 15.1 23 15.2 24.8 16.5M34.8 16.4C33.4 15.1 31 15.2 29.2 16.5"
            stroke="#065F46"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Tiny white fangs & flicking coral-pink forked cobra tongue */}
          <polygon points="23.8,25.2 24.6,27.5 25.4,25.3" fill="#FFFFFF" />
          <polygon points="28.6,25.3 29.4,27.5 30.2,25.2" fill="#FFFFFF" />
          <path
            d="M27 25.5V30.3M27 30.3L24.8 32.7M27 30.3L29.2 32.7"
            stroke="#FB7185"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Glossy crimson-gold arcade apple accent */}
          <circle cx="49" cy="48.5" r="6.5" fill="#F43F5E" stroke="#FFC943" strokeWidth="1.8" />
          <circle cx="46.8" cy="46.3" r="1.7" fill="#FFE4E6" />
          <path
            d="M49 41C50.5 38.8 52.8 38.8 54 40"
            stroke="#34D399"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </g>
      );

    case '2048':
      return (
        <g>
          {/* 2x2 tactile beveled merge tiles (zero cluttered miniature text) */}
          <rect x="10" y="10" width="19" height="19" rx="5" fill="#FDE68A" stroke="#182B49" strokeWidth="1.8" />
          <circle cx="19.5" cy="19.5" r="3.4" fill="#D97706" />

          <rect x="35" y="10" width="19" height="19" rx="5" fill="#FDBA74" stroke="#182B49" strokeWidth="1.8" />
          <circle cx="41.5" cy="19.5" r="2.6" fill="#C2410C" />
          <circle cx="47.5" cy="19.5" r="2.6" fill="#C2410C" />

          <rect x="10" y="35" width="19" height="19" rx="5" fill="#FB923C" stroke="#182B49" strokeWidth="1.8" />
          <rect x="15.5" y="40.5" width="8" height="8" rx="2" fill="#FFF7ED" />

          {/* Crowned golden milestone tile */}
          <rect x="34" y="34" width="21" height="21" rx="5.5" fill="#FFC943" stroke="#FFFBEB" strokeWidth="2" />
          <polygon
            points="39,48 40.5,41 44.5,44 48.5,41 50,48"
            fill="#182B49"
            stroke="#182B49"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Merge spark arrow */}
          <path d="M29 22H35M32 29V34" stroke="#FFFBEB" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'stack-tower-3d':
      return (
        <g>
          {/* Base slab */}
          <polygon points="32,37 50,45 32,53 14,45" fill="#EA580C" />
          <polygon points="14,45 32,53 32,58 14,50" fill="#C2410C" />
          <polygon points="50,45 32,53 32,58 50,50" fill="#9A3412" />
          {/* Mid slab */}
          <polygon points="32,27 47,34 32,41 17,34" fill="#FB923C" />
          <polygon points="17,34 32,41 32,46 17,39" fill="#EA580C" />
          <polygon points="47,34 32,41 32,46 47,39" fill="#C2410C" />
          {/* Upper golden slab */}
          <polygon points="32,17 44,23 32,29 20,23" fill="#FFD43B" />
          <polygon points="20,23 32,29 32,34 20,28" fill="#F59E0B" />
          <polygon points="44,23 32,29 32,34 44,28" fill="#D97706" />
          {/* Hovering sky-cyan top slab */}
          <polygon points="34,8 44,13 34,18 24,13" fill="#8AF9FF" stroke="#E0F2FE" strokeWidth="1" />
          <polygon points="24,13 34,18 34,22 24,17" fill="#38BDF8" />
          <polygon points="44,13 34,18 34,22 44,17" fill="#0284C7" />
        </g>
      );

    case 'word-sprint':
      return (
        <g>
          {/* Three expressive deduction tiles: green exact, gold present, crisp active tile */}
          <g transform="rotate(-6 18 32)">
            <rect x="8" y="21" width="16" height="20" rx="4.5" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.5" />
            <path d="M12.5 31.5L15.2 34.2L20 28.5" stroke="#052E16" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g transform="translate(0 -3)">
            <rect x="24" y="19" width="16" height="20" rx="4.5" fill="#FFC943" stroke="#FFFBEB" strokeWidth="1.6" />
            <circle cx="32" cy="29" r="3.5" fill="#182B49" />
          </g>
          <g transform="rotate(6 46 32)">
            <rect x="40" y="21" width="16" height="20" rx="4.5" fill="#F8FAFC" stroke="#72C9EC" strokeWidth="1.6" />
            <path d="M45 34H51" stroke="#182B49" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          {/* Sprint motion accent */}
          <path d="M16 49H48" stroke="#34D399" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M23 54H41" stroke="#FFC943" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'color-tile':
    case 'color-tile-daily':
    case 'color-tile-blitz':
      return (
        <g>
          {/* Three additive RGB luminous orbs */}
          <circle cx="19" cy="18" r="6.5" fill="#FF4D5E" stroke="#FFE4E6" strokeWidth="1.4" />
          <circle cx="32" cy="14" r="6.5" fill="#22C55E" stroke="#DCFCE7" strokeWidth="1.4" />
          <circle cx="45" cy="18" r="6.5" fill="#3B82F6" stroke="#DBEAFE" strokeWidth="1.4" />
          {/* Calibrated beveled studio swatch tile */}
          <rect x="16" y="29" width="32" height="25" rx="6.5" fill="#F4F4F5" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="21" y="34" width="22" height="15" rx="4" fill="#72C9EC" />
        </g>
      );

    case 'marble-tilt-3d':
      return (
        <g>
          {/* Crafted wooden labyrinth frame & inner walls */}
          <rect x="10" y="10" width="44" height="44" rx="9" fill="#92400E" stroke="#FCD34D" strokeWidth="1.8" />
          <rect x="14" y="14" width="36" height="36" rx="6" fill="#D97706" />
          <path d="M14 28H34M30 39H50" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
          {/* Emerald goal pocket */}
          <circle cx="42" cy="21" r="4.8" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.4" />
          {/* Gleaming brass marble with specular highlight */}
          <circle cx="24" cy="41" r="6.8" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
          <circle cx="21.8" cy="38.8" r="2.1" fill="#FFFBEB" />
        </g>
      );

    case 'world-cricket-league':
      return (
        <g>
          {/* Golden stadium shield arc */}
          <circle cx="32" cy="32" r="21" fill="#0F5132" stroke="#FFC943" strokeWidth="2" />
          {/* Angled English willow bat */}
          <g transform="rotate(-34 31 33)">
            <rect x="29.3" y="10" width="3.4" height="13" rx="1.6" fill="#E2E8F0" stroke="#182B49" strokeWidth="1" />
            <rect x="26.5" y="22" width="9" height="27" rx="2.6" fill="#FCD34D" stroke="#FEF3C7" strokeWidth="1.3" />
            <path d="M31 24V46" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          {/* Stitched crimson cricket ball + impact spark */}
          <circle cx="42" cy="38" r="6.8" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.4" />
          <path d="M37.5 34.5C40.5 37 43.5 40 46.5 42" stroke="#FFF1F2" strokeWidth="1.4" strokeDasharray="2 1.5" strokeLinecap="round" />
          <polygon points="46,16 47.8,20.2 52,22 47.8,23.8 46,28 44.2,23.8 40,22 44.2,20.2" fill="#FFC943" />
        </g>
      );

    case 'block-fit':
      return (
        <g>
          {/* Crisp interlocking polyomino blocks */}
          {/* Teal L-shape */}
          <rect x="11" y="11" width="13" height="13" rx="3.2" fill="#2DD4BF" stroke="#CCFBF1" strokeWidth="1.3" />
          <rect x="11" y="26" width="13" height="13" rx="3.2" fill="#2DD4BF" stroke="#CCFBF1" strokeWidth="1.3" />
          <rect x="26" y="26" width="13" height="13" rx="3.2" fill="#2DD4BF" stroke="#CCFBF1" strokeWidth="1.3" />
          {/* Sunshine yellow square block */}
          <rect x="26" y="11" width="13" height="13" rx="3.2" fill="#FFC943" stroke="#FEF9C3" strokeWidth="1.3" />
          <rect x="41" y="11" width="13" height="13" rx="3.2" fill="#FFC943" stroke="#FEF9C3" strokeWidth="1.3" />
          {/* Sky-blue bottom bar completing row */}
          <rect x="11" y="41" width="13" height="13" rx="3.2" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3" />
          <rect x="26" y="41" width="13" height="13" rx="3.2" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3" />
          <rect x="41" y="26" width="13" height="28" rx="3.2" fill="#A78BFA" stroke="#EDE9FE" strokeWidth="1.3" />
        </g>
      );

    case 'tile-match':
      return (
        <g>
          {/* Back card */}
          <g transform="rotate(-10 24 32)">
            <rect x="11" y="14" width="24" height="32" rx="5.5" fill="#3B82F6" stroke="#BAE6FD" strokeWidth="1.6" />
            <circle cx="23" cy="30" r="5" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.4" />
          </g>
          {/* Flipped front match card */}
          <g transform="rotate(8 39 33)">
            <rect x="27" y="15" width="25" height="33" rx="5.5" fill="#FFFBEB" stroke="#FFC943" strokeWidth="2" />
            <polygon
              points="39.5,23 42.2,28.8 48.5,29.6 43.8,33.9 45,40.1 39.5,37 34,40.1 35.2,33.9 30.5,29.6 36.8,28.8"
              fill="#FFC943"
              stroke="#D97706"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </g>
        </g>
      );

    case 'memory-pulse':
      return (
        <g>
          {/* Concentric harmonic pulse halo */}
          <circle cx="32" cy="32" r="24" fill="none" stroke="#00E5FF" strokeWidth="1.4" strokeDasharray="4 3" opacity="0.65" />
          {/* 3x3 harmonic pad grid with active lit sequence */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const idx = r * 3 + c;
              const x = 13 + c * 13.5;
              const y = 13 + r * 13.5;
              let fill = '#2A2152';
              let stroke = '#5B4B9E';
              if (idx === 1) {
                fill = '#00E5FF';
                stroke = '#CFFAFE';
              } else if (idx === 4) {
                fill = '#FFC943';
                stroke = '#FEF9C3';
              } else if (idx === 5) {
                fill = '#A78BFA';
                stroke = '#EDE9FE';
              }
              return (
                <rect
                  key={idx}
                  x={x}
                  y={y}
                  width="11"
                  height="11"
                  rx="3.2"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="1.3"
                />
              );
            })
          )}
        </g>
      );

    case 'reaction-tap':
      return (
        <g>
          {/* Precision target rings */}
          <circle cx="32" cy="32" r="22" fill="none" stroke="#34D399" strokeWidth="2.4" opacity="0.55" />
          <circle cx="32" cy="32" r="15" fill="#065F46" stroke="#34D399" strokeWidth="2.4" />
          {/* Instant reflex lightning bolt */}
          <polygon
            points="34.5,14 23,33 31,33 29.5,50 41,31 33,31"
            fill="#FFC928"
            stroke="#FFFBEB"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      );

    default:
      return <circle cx="32" cy="32" r="18" fill="#FFC943" />;
  }
}

export function GameIdentityMark({
  gameId = 'cube-runner-3d',
  variant = 'mark', // 'mark' | 'tile' | 'lockup'
  size = 48,
  showTagline = true,
  className = '',
}) {
  const spec = getGameIdentitySpec(gameId);
  const px = Math.max(16, Number(size) || 48);
  const gradId = `gim-tile-${spec.id}`;

  if (variant === 'tile') {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        data-testid={`game-identity-tile-${spec.id}`}
        className={`shrink-0 select-none ${className}`.trim()}
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop stopColor={spec.tileBgFrom} />
            <stop offset="1" stopColor={spec.tileBgTo} />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" rx="15" fill={`url(#${gradId})`} />
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="14"
          stroke="#FFFFFF"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        />
        {renderGameMotif(spec.id)}
      </svg>
    );
  }

  if (variant === 'lockup') {
    const [line1, line2] = spec.logoLines;
    return (
      <div
        data-testid={`game-identity-lockup-${spec.id}`}
        className={`inline-flex flex-col items-center text-center select-none ${className}`.trim()}
      >
        <svg
          width={px}
          height={px}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="mb-1 drop-shadow-[0_4px_14px_rgba(0,0,0,0.35)]"
        >
          {renderGameMotif(spec.id)}
        </svg>
        <div className="font-display leading-[0.9] tracking-tight">
          <span
            className={`block text-[34px] sm:text-[44px] font-extrabold italic bg-gradient-to-b ${spec.wordTop} bg-clip-text text-transparent`}
            style={{ filter: 'drop-shadow(0 3px 0 rgba(8,15,39,0.85))' }}
          >
            {line1}
          </span>
          {line2 && (
            <span
              className={`block text-[36px] sm:text-[46px] font-extrabold italic bg-gradient-to-b ${spec.wordBottom} bg-clip-text text-transparent`}
              style={{ filter: 'drop-shadow(0 3px 0 rgba(8,15,39,0.85))' }}
            >
              {line2}
            </span>
          )}
        </div>
        {showTagline && spec.tagline && (
          <p className="mt-2 rounded-full border border-white/15 bg-[#080F27]/70 px-3.5 py-0.5 text-xs sm:text-sm font-semibold tracking-wide text-[#F7F9FF] backdrop-blur-sm">
            {spec.tagline}
          </p>
        )}
      </div>
    );
  }

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-testid={`game-identity-mark-${spec.id}`}
      className={`shrink-0 select-none ${className}`.trim()}
    >
      {renderGameMotif(spec.id)}
    </svg>
  );
}
