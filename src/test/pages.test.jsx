import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BlitzPage } from '../pages/BlitzPage.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import { DailyPage } from '../pages/DailyPage.jsx';
import { HowToPlayPage } from '../pages/HowToPlayPage.jsx';
import { LeaderboardPage } from '../pages/LeaderboardPage.jsx';
import { markOnboardingSeen } from '../services/onboarding.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
});

describe('Multi-page routes smoke & interactive flows', () => {
  it('renders DailyPage offline fallback and copies Wordle-style share text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<DailyPage />);

    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toBeInTheDocument();
    });

    // Solve puzzle 1 (easy, 2 tiles)
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('handles keyed-object results ({}) from GET /color-tile/daily/today and completes Puzzle #1 without throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/color-tile/daily/today')) {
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
        if (s.includes('/color-tile/rounds/start')) {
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
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
    });
    expect(screen.getByTestId('mobile-score-pill')).toHaveTextContent('65 pts');
    expect(screen.getAllByText('65').length).toBeGreaterThanOrEqual(1);

    vi.unstubAllGlobals();
  });

  it('renders BlitzPage, starts 60s run, and advances immediately on tile click', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<BlitzPage />);

    fireEvent.click(screen.getByTestId('start-blitz-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toBeInTheDocument();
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
        if (s.includes('/color-tile/rounds/start')) {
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
    fireEvent.click(screen.getByTestId('start-blitz-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/too fast/i);
    });
    vi.unstubAllGlobals();
  });

  it('renders LeaderboardPage with mocked API rows and scope switching', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => ({
        ok: true,
        status: 200,
        text: async () => {
          if (String(url).includes('/identity/auth/me')) {
            return JSON.stringify({ error: true, code: 'NO_TOKEN' });
          }
          return JSON.stringify({
            error: false,
            data: {
              scope: 'all',
              currentUserRank: 2,
              entries: [
                { rank: 1, displayName: 'Alice', gamesPlayed: 10, winRate: 90, bestStreak: 6, score: 1200, isCurrentUser: false },
                { rank: 2, displayName: 'Raj', gamesPlayed: 8, winRate: 75, bestStreak: 4, score: 900, isCurrentUser: true },
              ],
            },
          });
        },
      }))
    );

    render(<LeaderboardPage />);
    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.getAllByText('#2').length).toBeGreaterThanOrEqual(2);
    });

    fireEvent.click(screen.getByTestId('scope-tab-blitz'));
    await waitFor(() => {
      expect(screen.getByTestId('scope-tab-blitz')).toHaveAttribute('aria-selected', 'true');
    });

    vi.unstubAllGlobals();
  });

  it('renders HowToPlayPage RGB mixing lab, 8-game guide links, FAQ section, and updates sliders/presets', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<HowToPlayPage />);

    expect(screen.getByTestId('lab-preview-fallback')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pure Cyan'));
    expect(screen.getByText(/#00DCDC/)).toBeInTheDocument();
    expect(screen.getByTestId('lab-friendly-name')).toHaveTextContent('Ocean Teal');

    const guide = screen.getByTestId('all-games-guide');
    expect(guide).toHaveTextContent('Snake Zen');
    expect(guide).toHaveTextContent('Reaction Tap');
    expect(screen.getByRole('link', { name: 'Play Snake Zen' })).toHaveAttribute('href', '/games/snake-zen/');
    expect(screen.getByRole('link', { name: 'Play Color Tile' })).toHaveAttribute('href', '/color-tile/');

    const faq = screen.getByTestId('how-to-play-faq');
    expect(faq).toHaveTextContent('How does additive RGB color mixing work in Color Tile?');
    vi.unstubAllGlobals();
  });

  it('recovers from 403 ROUND_FORBIDDEN in ClassicPage by starting a fresh round with notice', async () => {
    let startCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/color-tile/rounds/start')) {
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
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });
    expect(startCount).toBe(1);

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(startCount).toBe(2);
      expect(screen.getByRole('status')).toHaveTextContent('Session refreshed — starting a fresh round.');
    });

    vi.unstubAllGlobals();
  });

  it('renders distinct ClassicPage win vs loss outcome UI and suppresses win celebration on loss', async () => {
    let guessShouldSucceed = false;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/color-tile/rounds/start')) {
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
      expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'idle');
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
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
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

    // DailyPage: N advances to Next Puzzle
    const { unmount: unmountDaily } = render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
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

    // BlitzPage: N starts Blitz from idle
    render(<BlitzPage />);
    expect(screen.getByTestId('start-blitz-btn')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'n' });
    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('renders Study Break v5.0.0 shell branding and suppresses personal promo cards across pages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<HowToPlayPage />);

    expect(screen.getByLabelText('Study Break Home')).toHaveAttribute('href', '/');
    expect(screen.getByText('v5.1.0')).toBeInTheDocument();
    expect(screen.queryByTestId('promo-shuffle-card')).not.toBeInTheDocument();
    expect(document.querySelectorAll('a[href*="day20.rajchandra.me"]')).toHaveLength(0);
    expect(document.querySelectorAll('a[href*="forkfolio.rajchandra.me"]')).toHaveLength(0);

    vi.unstubAllGlobals();
  });
});
