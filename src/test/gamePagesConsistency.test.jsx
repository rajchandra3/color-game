import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlitzPage } from '../pages/BlitzPage.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import { DailyPage } from '../pages/DailyPage.jsx';
import { Game2048Page } from '../pages/Game2048Page.jsx';
import { GameBlockFitPage } from '../pages/GameBlockFitPage.jsx';
import { GameCubeRunner3DPage } from '../pages/GameCubeRunner3DPage.jsx';
import { GameMarbleTilt3DPage } from '../pages/GameMarbleTilt3DPage.jsx';
import { GameMemoryPulsePage } from '../pages/GameMemoryPulsePage.jsx';
import { GameReactionTapPage } from '../pages/GameReactionTapPage.jsx';
import { GameSnakeZenPage } from '../pages/GameSnakeZenPage.jsx';
import { GameStackTower3DPage } from '../pages/GameStackTower3DPage.jsx';
import { GameTileMatchPage } from '../pages/GameTileMatchPage.jsx';
import { GameWordSprintPage } from '../pages/GameWordSprintPage.jsx';
import { GameWorldCricketLeaguePage } from '../pages/GameWorldCricketLeaguePage.jsx';
import { markOnboardingSeen } from '../services/onboarding.js';

const ALL_GAME_PAGES = [
  { name: 'ClassicPage (Color Tile Studio)', Component: ClassicPage, gateTestId: 'focus-start-fullscreen-btn' },
  { name: 'DailyPage (Daily Color Challenge)', Component: DailyPage, gateTestId: 'focus-start-fullscreen-btn' },
  { name: 'BlitzPage (60s Blitz Time Attack)', Component: BlitzPage, gateTestId: 'focus-start-fullscreen-btn' },
  { name: 'GameSnakeZenPage (Snake Zen)', Component: GameSnakeZenPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'Game2048Page (2048 Chill)', Component: Game2048Page, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameStackTower3DPage (Stack Tower 3D)', Component: GameStackTower3DPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameWordSprintPage (Word Sprint)', Component: GameWordSprintPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameMarbleTilt3DPage (Marble Tilt 3D)', Component: GameMarbleTilt3DPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameCubeRunner3DPage (Cube Runner 3D)', Component: GameCubeRunner3DPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameWorldCricketLeaguePage (World Cricket League)', Component: GameWorldCricketLeaguePage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameBlockFitPage (Block Fit)', Component: GameBlockFitPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameTileMatchPage (Tile Match)', Component: GameTileMatchPage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameMemoryPulsePage (Memory Pulse)', Component: GameMemoryPulsePage, gateTestId: 'arena-start-fullscreen-btn' },
  { name: 'GameReactionTapPage (Reaction Tap)', Component: GameReactionTapPage, gateTestId: 'arena-start-fullscreen-btn' },
];

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('All 14 individual game description pages consistency audit', () => {
  it.each(ALL_GAME_PAGES)(
    '$name renders clean header, zero pre-game controls/scoring, single Play CTA, and sibling leaderboard/guide',
    async ({ Component, gateTestId }) => {
      render(<Component />);

      const header = await screen.findByTestId('game-page-header');
      expect(header).toBeInTheDocument();
      expect(header.querySelector('h1')).not.toBeNull();
      expect(header.querySelectorAll('button, select, input, a')).toHaveLength(0);

      // Shell exposes no live score pill or Color-Tile-specific vault/guide header controls
      expect(screen.queryByTestId('mobile-score-pill')).not.toBeInTheDocument();
      expect(screen.queryByTestId('onboarding-guide-btn')).not.toBeInTheDocument();
      expect(screen.queryByTestId('header-vault-btn')).not.toBeInTheDocument();
      expect(screen.queryByTestId('vault-rail-card')).not.toBeInTheDocument();
      expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();

      // Main game card section exposes ONLY the single Play gate CTA as an interactive control
      const gameSection = header.closest('section');
      expect(gameSection).not.toBeNull();

      const gateBtn = screen.getByTestId(gateTestId);
      expect(gameSection).toContainElement(gateBtn);

      const interactiveInSection = Array.from(
        gameSection.querySelectorAll('button, select, input, [role="tab"]')
      ).filter((el) => !el.closest('[aria-hidden="true"]'));

      expect(interactiveInSection).toEqual([gateBtn]);

      // Leaderboard and How to play render outside the game section as sibling cards
      const leaderboard = screen.getByTestId('game-leaderboard');
      const howToPlay = document.querySelector('[data-testid^="how-to-play-"]');
      expect(leaderboard).toBeInTheDocument();
      expect(howToPlay).toBeInTheDocument();
      expect(gameSection).not.toContainElement(leaderboard);
      expect(gameSection).not.toContainElement(howToPlay);
    }
  );

  it.each([
    {
      name: 'Snake Zen /games/snake-zen/play/',
      playPath: '/games/snake-zen/play/',
      Component: GameSnakeZenPage,
      startTestId: 'snake-start-btn',
      detailsTestId: 'arcade-intro-details',
    },
    {
      name: 'Prism Rush /games/cube-runner-3d/play/',
      playPath: '/games/cube-runner-3d/play/',
      Component: GameCubeRunner3DPage,
      startTestId: 'cube-start-btn',
      detailsTestId: 'prism-intro-howto',
    },
    {
      name: 'World Cricket League /games/world-cricket-league/play/',
      playPath: '/games/world-cricket-league/play/',
      Component: GameWorldCricketLeaguePage,
      startTestId: 'cricket-prematch-start-btn',
      detailsTestId: 'cricket-prematch-summary',
    },
    {
      name: 'Color Tile Studio /color-tile/play/',
      playPath: '/color-tile/play/',
      Component: ClassicPage,
      startTestId: 'classic-start-btn',
      detailsTestId: 'arcade-intro-details',
    },
    {
      name: 'Daily 5 /daily/play/',
      playPath: '/daily/play/',
      Component: DailyPage,
      startTestId: 'daily-start-btn',
      detailsTestId: 'arcade-intro-details',
    },
    {
      name: 'Blitz 60s /blitz/play/',
      playPath: '/blitz/play/',
      Component: BlitzPage,
      startTestId: 'blitz-start-btn',
      detailsTestId: 'arcade-intro-details',
    },
  ])(
    'mounts $name directly into fullscreen play screen with Start button above details',
    async ({ playPath, Component, startTestId, detailsTestId }) => {
      window.history.replaceState({}, '', playPath);
      render(<Component />);

      const startBtn = await screen.findByTestId(startTestId);
      const detailsEl = await screen.findByTestId(detailsTestId);
      expect(startBtn).toBeInTheDocument();
      expect(detailsEl).toBeInTheDocument();
      expect(
        Boolean(startBtn.compareDocumentPosition(detailsEl) & Node.DOCUMENT_POSITION_FOLLOWING)
      ).toBe(true);
    }
  );
});
