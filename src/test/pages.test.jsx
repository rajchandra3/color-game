import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BlitzPage } from '../pages/BlitzPage.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import { DailyPage } from '../pages/DailyPage.jsx';
import { HowToPlayPage } from '../pages/HowToPlayPage.jsx';
import { GameSnakeZenPage } from '../pages/GameSnakeZenPage.jsx';
import { markOnboardingSeen } from '../services/onboarding.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
});

describe('Multi-page routes smoke & interactive flows', () => {
  it('renders DailyPage offline fallback, opens Screen 1 intro, and solves puzzle 1', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<DailyPage />);

    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toBeInTheDocument();
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });

    // Open Focus Mode -> Screen 1 intro -> Start Daily -> solve puzzle 1 (easy, 2 tiles)
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toHaveAttribute('data-chromeless', 'true');
      expect(screen.getByTestId('daily-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-playing-hud')).toBeInTheDocument();
    });
    expect(screen.getByTestId('daily-rewarded-hint-btn')).toHaveClass('inline-flex');

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
    });
    expect(screen.getByTestId('daily-next-puzzle-btn').querySelector('kbd')).toBeNull();

    vi.unstubAllGlobals();
  });

  it('handles keyed-object results ({}) from GET /two-minute-break/daily/today and completes Puzzle #1 without throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/daily/today')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  date: '2026-12-12',
                  dayNumber: 11,
                  puzzleCount: 5,
                  completedIndices: [],
                  results: {},
                  totalScore: 0,
                  completed: false,
                },
              }),
          };
        }
        if (s.includes('/two-minute-break/rounds/start')) {
          return {
            ok: true,
            status: 201,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  roundId: 'daily-r1',
                  mode: 'daily',
                  difficulty: 'easy',
                  dailyDate: '2026-12-12',
                  dailyIndex: 0,
                  maxAttempts: 1,
                  clue: {
                    channels: [
                      { channel: 'red', value: 200, percentage: 78, showPercentage: true },
                      { channel: 'green', value: 60, percentage: 24, showPercentage: true },
                      { channel: 'blue', value: 80, percentage: 31, showPercentage: true },
                    ],
                  },
                  tiles: [
                    { id: 't1', rgb: { r: 200, g: 60, b: 80 } },
                    { id: 't2', rgb: { r: 40, g: 200, b: 190 } },
                  ],
                },
              }),
          };
        }
        if (s.includes('/guess')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  correct: true,
                  gameOver: true,
                  attemptsUsed: 1,
                  pointsAwarded: 65,
                  streak: 1,
                  revealedAnswer: { tileId: 't1', rgb: { r: 200, g: 60, b: 80 }, hex: '#C83C50', percentage: { r: 78, g: 24, b: 31 } },
                },
              }),
          };
        }
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        };
      })
    );

    render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-intro-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('daily-start-btn')).toHaveTextContent('Start Daily #11');
    });
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-playing-hud')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('mobile-score-pill')).not.toBeInTheDocument();
    expect(screen.getByTestId('daily-hud-score')).toHaveTextContent('65 pts');
    expect(screen.getByTestId('daily-hud-progress')).toHaveTextContent('1/5');

    vi.unstubAllGlobals();
  });

  it('skips daily-intro-overlay directly to daily-summary-card when Daily 5 is already completed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/two-minute-break/daily/today')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  date: '2026-12-12',
                  dayNumber: 14,
                  puzzleCount: 5,
                  completedIndices: [0, 1, 2, 3, 4],
                  results: [
                    { correct: true, pointsAwarded: 60 },
                    { correct: true, pointsAwarded: 60 },
                    { correct: true, pointsAwarded: 60 },
                    { correct: true, pointsAwarded: 60 },
                    { correct: true, pointsAwarded: 60 },
                  ],
                  totalScore: 300,
                  completed: true,
                },
              }),
          };
        }
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        };
      })
    );

    render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-summary-card')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('daily-intro-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('daily-share-btn')).toBeInTheDocument();
    expect(screen.getByTestId('daily-copy-grid-btn')).toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it('renders BlitzPage, opens Screen 1 intro keeping clock at 60s, starts 60s run, and advances on tile click', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<BlitzPage />);

    expect(screen.queryByTestId('start-blitz-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('focus-mode-btn')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toHaveAttribute('data-chromeless', 'true');
      expect(screen.getByTestId('blitz-intro-overlay')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('blitz-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-playing-hud')).toBeInTheDocument();
      expect(screen.getByTestId('blitz-hud-time')).toHaveTextContent('60s');
      expect(screen.getByTestId('blitz-pause-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toBeInTheDocument();
    });
    vi.unstubAllGlobals();
  });

  it('handles 422 TOO_FAST in BlitzPage without unhandled rejection', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/rounds/start')) {
          return {
            ok: true,
            status: 201,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  roundId: 'blitz-r1',
                  mode: 'blitz',
                  difficulty: 'easy',
                  maxAttempts: 1,
                  clue: {
                    channels: [
                      { channel: 'red', value: 120, percentage: 47, showPercentage: true },
                      { channel: 'green', value: 180, percentage: 71, showPercentage: true },
                      { channel: 'blue', value: 90, percentage: 35, showPercentage: true },
                    ],
                  },
                  tiles: [
                    { id: 't1', rgb: { r: 120, g: 180, b: 90 } },
                    { id: 't2', rgb: { r: 20, g: 80, b: 200 } },
                  ],
                },
              }),
          };
        }
        if (s.includes('/guess')) {
          return {
            ok: false,
            status: 422,
            text: async () => JSON.stringify({ error: true, code: 'TOO_FAST', message: 'Too fast' }),
          };
        }
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        };
      })
    );

    render(<BlitzPage />);
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('blitz-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-playing-hud')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).not.toBeDisabled();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-bonus-flash')).toHaveTextContent(/too fast/i);
    });
    vi.unstubAllGlobals();
  });

  it('renders embedded per-game leaderboard inside game pages with exact user position', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => ({
        ok: true,
        status: 200,
        text: async () => {
          if (String(url).includes('/identity/auth/me')) {
            return JSON.stringify({ error: false, data: { user: { id: 'u-1', name: { fullName: 'Raj' } } } });
          }
          if (String(url).includes('/leaderboards/snake-zen')) {
            return JSON.stringify({
              error: false,
              data: {
                gameId: 'snake-zen',
                gameName: 'Snake Zen',
                unit: 'pts',
                lowerIsBetter: false,
                totalPlayers: 2,
                currentUserRank: 2,
                currentUserEntry: { rank: 2, displayName: 'Raj', score: 900, label: '900 pts', gamesPlayed: 8, isCurrentUser: true },
                entries: [
                  { rank: 1, displayName: 'Alice', score: 1200, label: '1200 pts', gamesPlayed: 10, isCurrentUser: false },
                  { rank: 2, displayName: 'Raj', score: 900, label: '900 pts', gamesPlayed: 8, isCurrentUser: true },
                ],
              },
            });
          }
          return JSON.stringify({ error: true, code: 'NO_TOKEN' });
        },
      }))
    );

    render(<GameSnakeZenPage />);
    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toHaveAttribute('data-game-id', 'snake-zen');
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('#2 of 2');
    });

    vi.unstubAllGlobals();
  });

  it('renders HowToPlayPage 12-game guide & FAQ first, followed by secondary RGB lab with working sliders/presets', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<HowToPlayPage />);

    const mainHeading = screen.getByRole('heading', { level: 1, name: 'How to Play' });
    const guide = screen.getByTestId('all-games-guide');
    const faq = screen.getByTestId('how-to-play-faq');
    const labHeading = screen.getByRole('heading', { level: 2, name: /Color Tile · Interactive 3D RGB Lab/i });
    expect(mainHeading.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(guide.compareDocumentPosition(faq) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(faq.compareDocumentPosition(labHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(screen.getByTestId('lab-preview-fallback')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pure Cyan'));
    expect(screen.getByText(/#00DCDC/)).toBeInTheDocument();
    expect(screen.getByTestId('lab-friendly-name')).toHaveTextContent('Ocean Teal');

    expect(guide).toHaveTextContent('Snake Zen');
    expect(guide).toHaveTextContent('World Cricket League');
    expect(guide).toHaveTextContent('Reaction Tap');
    expect(screen.getByRole('link', { name: 'Play Snake Zen' })).toHaveAttribute('href', '/games/snake-zen/');
    expect(screen.getByRole('link', { name: 'Play World Cricket League' })).toHaveAttribute(
      'href',
      '/games/world-cricket-league/'
    );
    expect(screen.getByRole('link', { name: 'Play Color Tile' })).toHaveAttribute('href', '/color-tile/');

    expect(faq).toHaveTextContent('How does additive RGB color mixing work in Color Tile?');
    vi.unstubAllGlobals();
  });

  it('recovers from 403 ROUND_FORBIDDEN in ClassicPage by starting a fresh round with notice', async () => {
    let startCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/rounds/start')) {
          startCount += 1;
          return {
            ok: true,
            status: 201,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  roundId: `classic-r-${startCount}`,
                  mode: 'classic',
                  difficulty: 'easy',
                  maxAttempts: 1,
                  clue: {
                    channels: [
                      { channel: 'red', value: 100, percentage: 39, showPercentage: true },
                      { channel: 'green', value: 180, percentage: 71, showPercentage: true },
                      { channel: 'blue', value: 70, percentage: 27, showPercentage: true },
                    ],
                  },
                  tiles: [
                    { id: 't1', rgb: { r: 100, g: 180, b: 70 } },
                    { id: 't2', rgb: { r: 210, g: 50, b: 50 } },
                  ],
                },
              }),
          };
        }
        if (s.includes('/guess')) {
          return {
            ok: false,
            status: 403,
            text: async () => JSON.stringify({ error: true, code: 'ROUND_FORBIDDEN', message: 'Round forbidden' }),
          };
        }
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        };
      })
    );

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });
    expect(startCount).toBe(1);

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(startCount).toBe(2);
      expect(screen.getByText('Session refreshed — starting a fresh round.')).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('renders distinct ClassicPage win vs loss outcome UI and suppresses win celebration on loss', async () => {
    let guessShouldSucceed = false;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/rounds/start')) {
          return {
            ok: true,
            status: 201,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  roundId: guessShouldSucceed ? 'classic-win' : 'classic-loss',
                  mode: 'classic',
                  difficulty: 'easy',
                  maxAttempts: 1,
                  clue: {
                    channels: [
                      { channel: 'red', value: 100, percentage: 39, showPercentage: true },
                      { channel: 'green', value: 180, percentage: 71, showPercentage: true },
                      { channel: 'blue', value: 70, percentage: 27, showPercentage: true },
                    ],
                  },
                  tiles: [
                    { id: 't1', rgb: { r: 100, g: 180, b: 70 } },
                    { id: 't2', rgb: { r: 210, g: 50, b: 50 } },
                  ],
                },
              }),
          };
        }
        if (s.includes('/guess')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: guessShouldSucceed
                  ? {
                      correct: true,
                      gameOver: true,
                      attemptsUsed: 1,
                      pointsAwarded: 50,
                      streak: 1,
                      revealedAnswer: { tileId: 't1', rgb: { r: 100, g: 180, b: 70 }, hex: '#64B446', percentage: { r: 39, g: 71, b: 27 } },
                    }
                  : {
                      correct: false,
                      gameOver: true,
                      attemptsUsed: 1,
                      pointsAwarded: 0,
                      streak: 0,
                      guessedTile: { rgb: { r: 210, g: 50, b: 50 }, percentage: { r: 82, g: 20, b: 20 } },
                      revealedAnswer: { tileId: 't1', rgb: { r: 100, g: 180, b: 70 }, hex: '#64B446', percentage: { r: 39, g: 71, b: 27 } },
                    },
              }),
          };
        }
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        };
      })
    );

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
      expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'idle');
    });

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
    });

    // Trigger loss on wrong tile click
    fireEvent.click(screen.getByTestId('tile-card-2'));
    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'loss');
    });
    const lossPopup = screen.getByTestId('score-popup');
    expect(lossPopup).toHaveClass('ct-drop-down');
    expect(lossPopup).toHaveTextContent('Missed');
    expect(screen.getByLabelText('Tile 1 (Answer)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tile 1 (Winner)')).not.toBeInTheDocument();

    // Play next round and win
    guessShouldSucceed = true;
    fireEvent.click(screen.getByTestId('next-round-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'idle');
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'win');
    });
    const winPopup = screen.getByTestId('score-popup');
    expect(winPopup).toHaveClass('ct-float-pop');
    expect(winPopup).toHaveTextContent('+50 pts');
    expect(screen.getByLabelText('Tile 1 (Winner)')).toBeInTheDocument();
    const banner = screen.getByTestId('round-result-banner');
    expect(banner).toHaveTextContent(/Spot on — Meadow Lime/i);
    expect(banner.textContent).not.toMatch(/[%#]|\/255/);

    vi.unstubAllGlobals();
  });

  it('advances Next Round with N, Space, and Enter keys on ClassicPage (even after clicking tile) and N on Daily/Blitz', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    // ClassicPage: Space and N advance Next Round cleanly
    const { unmount: unmountClassic } = render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
    });

    const tile1 = screen.getByTestId('tile-card-1');
    tile1.focus();
    fireEvent.click(tile1);
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });

    // Space advances cleanly because active tile button is blurred on round completion
    expect(document.activeElement).not.toBe(tile1);
    fireEvent.keyDown(window, { key: ' ' });
    await waitFor(() => {
      expect(screen.queryByTestId('next-round-btn')).not.toBeInTheDocument();
    });

    // Enter advances when focus is not on an enabled button
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => {
      expect(screen.queryByTestId('next-round-btn')).not.toBeInTheDocument();
    });

    // Next round via N key even while an enabled button holds focus
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });
    const nextBtn = screen.getByTestId('next-round-btn');
    fireEvent.keyDown(nextBtn, { key: 'n' });
    await waitFor(() => {
      expect(screen.queryByTestId('next-round-btn')).not.toBeInTheDocument();
    });
    unmountClassic();

    // DailyPage: N advances to Next Puzzle once gameplay is active
    const { unmount: unmountDaily } = render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-playing-hud')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
    });
    fireEvent.keyDown(window, { key: 'N' });
    await waitFor(() => {
      expect(screen.getByText(/Puzzle 2 of 5/i)).toBeInTheDocument();
    });
    unmountDaily();

    // BlitzPage: N opens Blitz fullscreen from idle
    render(<BlitzPage />);
    expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'n' });
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('blitz-intro-overlay')).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('renders Two Minute Break v5.61.0 shell branding, guest header Sign In, simplified drawer, and suppresses personal promo cards across pages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<HowToPlayPage />);

    expect(screen.getByLabelText('Two Minute Break Home')).toHaveAttribute('href', '/');
    expect(screen.getByText('v5.61.0')).toBeInTheDocument();
    expect(document.querySelectorAll('.ad-slot')).toHaveLength(0);
    expect(screen.queryByTestId('promo-shuffle-card')).not.toBeInTheDocument();
    expect(document.querySelectorAll('a[href*="day20.rajchandra.me"]')).toHaveLength(0);
    expect(document.querySelectorAll('a[href*="forkfolio.rajchandra.me"]')).toHaveLength(0);

    expect(screen.getByTestId('header-signin-btn')).toHaveTextContent('Sign In');
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.getByTestId('mobile-drawer-guest')).toHaveTextContent('Make your play count');
    expect(screen.getByTestId('drawer-signin-btn')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-signup-btn')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-menu-drawer')).toHaveTextContent('Two Minute Break');

    vi.unstubAllGlobals();
  });

  it('keeps Blitz countdown at 60s on intro and while start is pending, and renders miss bonusFlash in text-pigment-red', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let resolveStart;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/rounds/start')) {
          return new Promise((resolve) => {
            resolveStart = () =>
              resolve({
                ok: true,
                status: 201,
                text: async () =>
                  JSON.stringify({
                    error: false,
                    data: {
                      roundId: 'blitz-r1',
                      mode: 'blitz',
                      difficulty: 'easy',
                      maxAttempts: 1,
                      clue: {
                        channels: [
                          { channel: 'red', value: 200, percentage: 78, showPercentage: true },
                          { channel: 'green', value: 40, percentage: 16, showPercentage: true },
                          { channel: 'blue', value: 40, percentage: 16, showPercentage: true },
                        ],
                      },
                      tiles: [
                        { id: 'bt1', rgb: { r: 200, g: 40, b: 40 } },
                        { id: 'bt2', rgb: { r: 40, g: 40, b: 200 } },
                      ],
                    },
                  }),
              });
          });
        }
        if (s.includes('/guess')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  correct: false,
                  gameOver: true,
                  attemptsUsed: 1,
                  pointsAwarded: 0,
                  streak: 0,
                  revealedAnswer: { tileId: 'bt1', rgb: { r: 200, g: 40, b: 40 } },
                },
              }),
          });
        }
        return Promise.resolve({
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        });
      })
    );

    render(<BlitzPage />);
    expect(screen.queryByTestId('blitz-timer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    expect(screen.getByTestId('blitz-intro-overlay')).toBeInTheDocument();

    // Advance 3s on Start Screen — clock does not tick while on blitz-intro-overlay
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    fireEvent.click(screen.getByTestId('blitz-start-btn'));
    expect(screen.getByTestId('blitz-loading-pill')).toBeInTheDocument();

    // Advance 2s while round start is still pending — clock remains at 60s
    await act(async () => {
      vi.advanceTimersByTime(2200);
    });
    expect(screen.getByTestId('blitz-hud-time')).toHaveTextContent('60s');

    // Resolve round start -> round deals and countdown begins from 60s
    await act(async () => {
      resolveStart?.();
    });
    await waitFor(() => {
      expect(screen.queryByTestId('blitz-loading-pill')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('blitz-hud-time')).toHaveTextContent('60s');

    // Miss on wrong tile -> bonusFlashVariant='loss' stays text-pigment-red even after outcome resets
    fireEvent.click(screen.getByTestId('tile-card-2'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-bonus-flash')).toHaveTextContent(/Missed — keep moving/i);
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.getByTestId('blitz-bonus-flash')).toHaveClass('text-pigment-red');

    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps DailyPage FocusArenaOverlay mounted between puzzles and clears stale attempt notice on settle', async () => {
    let startCount = 0;
    let resolveSecondPuzzle;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url, init) => {
        const s = String(url);
        if (s.includes('/two-minute-break/daily/today')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  dayNumber: 9,
                  date: '2026-12-14',
                  completedIndices: [],
                  results: [],
                  totalScore: 0,
                },
              }),
          });
        }
        if (s.includes('/two-minute-break/rounds/start')) {
          startCount += 1;
          const payload = {
            ok: true,
            status: 201,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  roundId: `daily-r-${startCount}`,
                  mode: 'daily',
                  difficulty: startCount === 1 ? 'easy' : 'medium',
                  maxAttempts: 2,
                  clue: {
                    channels: [
                      { channel: 'red', value: 40, percentage: 16, showPercentage: true },
                      { channel: 'green', value: 180, percentage: 71, showPercentage: true },
                      { channel: 'blue', value: 80, percentage: 31, showPercentage: true },
                    ],
                  },
                  tiles:
                    startCount === 1
                      ? [
                          { id: 'dt1', rgb: { r: 40, g: 180, b: 80 } },
                          { id: 'dt2', rgb: { r: 180, g: 40, b: 80 } },
                        ]
                      : [
                          { id: 'dt3', rgb: { r: 40, g: 180, b: 80 } },
                          { id: 'dt4', rgb: { r: 180, g: 40, b: 80 } },
                          { id: 'dt5', rgb: { r: 40, g: 80, b: 180 } },
                          { id: 'dt6', rgb: { r: 180, g: 180, b: 40 } },
                        ],
                },
              }),
          };
          if (startCount === 1) return Promise.resolve(payload);
          return new Promise((resolve) => {
            resolveSecondPuzzle = () => resolve(payload);
          });
        }
        if (s.includes('/guess')) {
          const body = init?.body ? JSON.parse(init.body) : {};
          if (body.tileId === 'dt2') {
            return Promise.resolve({
              ok: true,
              status: 200,
              text: async () =>
                JSON.stringify({
                  error: false,
                  data: {
                    correct: false,
                    gameOver: false,
                    attemptsUsed: 1,
                    attemptsRemaining: 1,
                    guessedTile: { rgb: { r: 180, g: 40, b: 80 } },
                  },
                }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  correct: true,
                  gameOver: true,
                  attemptsUsed: 2,
                  pointsAwarded: 40,
                  revealedAnswer: { tileId: 'dt1', rgb: { r: 40, g: 180, b: 80 } },
                },
              }),
          });
        }
        return Promise.resolve({
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: true, code: 'NO_TOKEN' }),
        });
      })
    );

    render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('mobile-focus-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('focus-mode-btn')).not.toBeInTheDocument();

    // Inline tile tap is blocked until Play Now opens Focus Mode
    fireEvent.click(screen.getByTestId('tile-card-2'));
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-playing-hud')).toBeInTheDocument();
    });

    // Miss once to trigger "1 attempt left." inside Focus Mode
    fireEvent.click(screen.getByTestId('tile-card-2'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
      expect(screen.getAllByText('1 attempt left.').length).toBeGreaterThan(0);
    });

    // Solve puzzle #1 -> notice clears immediately
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
      expect(screen.queryByText('1 attempt left.')).not.toBeInTheDocument();
    });

    // Advance to puzzle #2 -> FocusArenaOverlay stays mounted with loading pill (no skeleton flash)
    fireEvent.click(screen.getByTestId('daily-next-puzzle-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('daily-loading-pill')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('studio-stage-skeleton')).not.toBeInTheDocument();

    await act(async () => {
      resolveSecondPuzzle?.();
    });
    await waitFor(() => {
      expect(screen.getByText(/Puzzle 2 of 5/i)).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('keeps Classic landing clean, switches Hard/Flow difficulty via Start & Pause screens, and compacts 6-tile 2D Lite cards', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('mobile-view-mode-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mobile-focus-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('focus-mode-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('classic-diff-hard'));
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-6')).toBeInTheDocument();
    });
    expect(screen.getByTestId('tile-card-6').className).toContain('min-h-[82px]');

    fireEvent.click(screen.getByTestId('classic-pause-btn'));
    fireEvent.click(screen.getByTestId('classic-pause-mode-btn'));
    expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('classic-diff-flow'));
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-2')).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });
});
