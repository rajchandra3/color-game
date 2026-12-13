import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        'color-tile': resolve(__dirname, 'color-tile/index.html'),
        daily: resolve(__dirname, 'daily/index.html'),
        blitz: resolve(__dirname, 'blitz/index.html'),
        leaderboard: resolve(__dirname, 'leaderboard/index.html'),
        'how-to-play': resolve(__dirname, 'how-to-play/index.html'),
        'game-2048': resolve(__dirname, 'games/2048/index.html'),
        'game-memory-pulse': resolve(__dirname, 'games/memory-pulse/index.html'),
        'game-tile-match': resolve(__dirname, 'games/tile-match/index.html'),
        'game-reaction-tap': resolve(__dirname, 'games/reaction-tap/index.html'),
      },
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    include: ['src/test/**/*.test.{js,jsx}', 'src/test/**/*.spec.{js,jsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: [
        'src/config/gamesCatalog.js',
        'src/services/colorEngine.js',
        'src/services/studyBreakProfile.js',
        'src/services/games/*.js',
        'src/services/adsManager.js',
        'src/services/h5Ads.js',
        'src/services/onboarding.js',
        'src/services/rewardedVideo.js',
        'src/services/rewardsVault.js',
        'src/services/promos.js',
        'src/services/analytics.js',
        'src/services/api.js',
        'src/services/sound.js',
        'src/hooks/useAutoNext.js',
        'src/hooks/useSwipeNextRound.js',
        'src/hooks/useTheme.js',
        'src/hooks/useTilePress.js',
        'src/components/Board2DLite.jsx',
        'src/components/LumiCoach.jsx',
        'src/components/LumiMascot.jsx',
        'src/components/OnboardingGuide.jsx',
        'src/components/PowerUpVault.jsx',
        'src/components/Skeletons.jsx',
        'src/components/StudioDrawer.jsx',
      ],
      thresholds: {
        statements: 90,
        branches: 80,
        functions: 90,
        lines: 90,
      },
    },
  },
});
