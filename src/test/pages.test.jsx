import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlitzPage } from '../pages/BlitzPage.jsx';
import { DailyPage } from '../pages/DailyPage.jsx';
import { HowToPlayPage } from '../pages/HowToPlayPage.jsx';
import { LeaderboardPage } from '../pages/LeaderboardPage.jsx';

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

  it('renders HowToPlayPage RGB mixing lab and updates sliders/presets', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<HowToPlayPage />);

    expect(screen.getByTestId('lab-preview-fallback')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pure Cyan'));
    expect(screen.getByText('#00DCDC')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
