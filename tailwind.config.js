/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './color-tile/index.html',
    './daily/index.html',
    './blitz/index.html',
    './leaderboard/index.html',
    './how-to-play/index.html',
    './games/2048/index.html',
    './games/block-fit/index.html',
    './games/word-sprint/index.html',
    './games/memory-pulse/index.html',
    './games/tile-match/index.html',
    './games/reaction-tap/index.html',
    './games/snake-zen/index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        paper: {
          bg: '#F6F5F1',
          surface: '#FCFBF8',
          card: '#FFFFFF',
          border: '#E4E1D8',
          ink: '#18191D',
          muted: '#5D606B',
        },
        graphite: {
          bg: '#121316',
          surface: '#191B20',
          card: '#1F2229',
          border: '#2D313B',
          ink: '#F3F2EE',
          muted: '#9CA1AE',
        },
        pigment: {
          red: '#E5484D',
          green: '#2F9E66',
          blue: '#2563EB',
        },
      },
    },
  },
  plugins: [],
};
