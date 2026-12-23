import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { relative, resolve } from 'node:path';
import {
  ROUTE_SEO,
  buildSeoHeadTags,
  buildStaticFallbackHtml,
} from './src/config/seoMetadata.js';

function studyBreakSeoPlugin() {
  return {
    name: 'study-break-seo-aeo',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const fromFilename = ctx?.filename
          ? relative(__dirname, ctx.filename).replaceAll('\\', '/')
          : '';
        const fromPath = String(ctx?.path || '').replace(/^\/+/, '');
        const routeKey = ROUTE_SEO[fromFilename]
          ? fromFilename
          : ROUTE_SEO[fromPath]
            ? fromPath
            : '';

        if (!routeKey) return html;

        const cleanedHead = html
          .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
          .replace(/<meta\s+[^>]*name=["'](?:description|robots|author|application-name|apple-mobile-web-app-title|theme-color|twitter:[^"']+)["'][^>]*\/?>\s*/gi, '')
          .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*\/?>\s*/gi, '')
          .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*\/?>\s*/gi, '')
          .replace(/<link\s+[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*\/?>\s*/gi, '')
          .replace(/<link\s+[^>]*rel=["']alternate["'][^>]*llms(?:-full)?\.txt[^>]*\/?>\s*/gi, '')
          .replace(/<script\s+type=["']application\/ld\+json["'][\s\S]*?<\/script>\s*/gi, '')
          .replace('</head>', `    ${buildSeoHeadTags(routeKey)}\n  </head>`);

        return cleanedHead.replace(
          /<div\s+id=["']root["']\s*>\s*<\/div>/i,
          `<div id="root">${buildStaticFallbackHtml(routeKey)}</div>`
        );
      },
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [react(), studyBreakSeoPlugin()],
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
        profile: resolve(__dirname, 'profile/index.html'),
        'how-to-play': resolve(__dirname, 'how-to-play/index.html'),
        'game-2048': resolve(__dirname, 'games/2048/index.html'),
        'game-stack-tower-3d': resolve(__dirname, 'games/stack-tower-3d/index.html'),
        'game-block-fit': resolve(__dirname, 'games/block-fit/index.html'),
        'game-word-sprint': resolve(__dirname, 'games/word-sprint/index.html'),
        'game-marble-tilt-3d': resolve(__dirname, 'games/marble-tilt-3d/index.html'),
        'game-cube-runner-3d': resolve(__dirname, 'games/cube-runner-3d/index.html'),
        'game-world-cricket-league': resolve(__dirname, 'games/world-cricket-league/index.html'),
        'game-memory-pulse': resolve(__dirname, 'games/memory-pulse/index.html'),
        'game-tile-match': resolve(__dirname, 'games/tile-match/index.html'),
        'game-reaction-tap': resolve(__dirname, 'games/reaction-tap/index.html'),
        'game-snake-zen': resolve(__dirname, 'games/snake-zen/index.html'),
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
        'src/config/seoMetadata.js',
        'src/services/colorEngine.js',
        'src/services/studyBreakProfile.js',
        'src/services/games/*.js',
        'src/services/games/blockFitEngine.js',
        'src/services/games/wordSprintEngine.js',
        'src/services/games/snakeZenEngine.js',
        'src/services/games/stackTower3DEngine.js',
        'src/services/games/marbleTilt3DEngine.js',
        'src/services/games/cubeRunner3DEngine.js',
        'src/services/games/worldCricketLeagueEngine.js',
        'src/services/games/worldCricketAudio.js',
        'src/services/adsManager.js',
        'src/services/h5Ads.js',
        'src/services/onboarding.js',
        'src/services/rewardedVideo.js',
        'src/services/rewardsVault.js',
        'src/services/promos.js',
        'src/services/analytics.js',
        'src/services/api.js',
        'src/services/music.js',
        'src/services/sound.js',
        'src/hooks/useAutoNext.js',
        'src/hooks/useGameFullscreen.js',
        'src/hooks/useSwipeNextRound.js',
        'src/hooks/useTheme.js',
        'src/hooks/useTilePress.js',
        'src/components/Board2DLite.jsx',
        'src/components/CelebrationBurst.jsx',
        'src/components/GameArcadeLifecycle.jsx',
        'src/components/GameIdentityMark.jsx',
        'src/components/GameLeaderboard.jsx',
        'src/components/GamePlayArena.jsx',
        'src/components/LumiCoach.jsx',
        'src/components/LumiMascot.jsx',
        'src/components/OnboardingGuide.jsx',
        'src/components/PostGameResultCard.jsx',
        'src/components/PowerUpVault.jsx',
        'src/components/Skeletons.jsx',
        'src/components/StudioDrawer.jsx',
        'src/pages/GlobalLeaderboardPage.jsx',
        'src/pages/ProfilePage.jsx',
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
