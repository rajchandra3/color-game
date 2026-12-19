import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GameLeaderboardSkeleton } from '../components/Skeletons.jsx';
import { resetApiRefreshStateForTest } from '../services/api.js';
import {
  GAMING_HUB_RUN_COMPLETED_EVENT,
  recordGameResult,
  resetStudyBreakProfileForTest,
} from '../services/studyBreakProfile.js';

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

beforeEach(() => {
  window.localStorage?.clear?.();
  resetStudyBreakProfileForTest();
  resetApiRefreshStateForTest();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GameLeaderboard component', () => {
  it('shows skeleton while loading, renders guest CTA with local best, and handles retry on offline error', async () => {
    let failFirst = true;
    const fetchMock = vi.fn().mockImplementation(async () => {
      if (failFirst) {
        failFirst = false;
        throw new Error('offline');
      }
      return jsonResponse(200, {
        error: false,
        data: {
          gameId: 'snake-zen',
          gameName: 'Snake Zen',
          unit: 'pts',
          lowerIsBetter: false,
          totalPlayers: 0,
          entries: [],
          currentUserRank: null,
          currentUserEntry: null,
        },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const signIn = vi.fn();

    render(
      <GameLeaderboard
        gameId="snake-zen"
        gameName="Snake Zen"
        auth={{ isAuthenticated: false, signIn }}
        localBest={140}
      />
    );

    expect(screen.getByTestId('game-leaderboard-skeleton')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard-error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent(
      'Local best 140 pts — sign in to see your rank'
    );

    fireEvent.click(screen.getByTestId('game-leaderboard-signin-btn'));
    expect(signIn).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('game-leaderboard-retry-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard-empty')).toBeInTheDocument();
    });
  });

  it('auto-syncs valid existing local best when signed in and unranked, then shows live rank', async () => {
    recordGameResult({
      gameId: 'snake-zen',
      score: 210,
      label: '210 pts',
      incrementSession: false,
    });

    let submitted = false;
    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      if (String(url).endsWith('/leaderboards/snake-zen/score') && init?.method === 'POST') {
        submitted = true;
        return jsonResponse(200, {
          error: false,
          data: { gameId: 'snake-zen', updated: true, isNewBest: true, bestScore: 210, rank: 1, totalPlayers: 1 },
        });
      }
      if (!submitted) {
        return jsonResponse(200, {
          error: false,
          data: {
            gameId: 'snake-zen',
            gameName: 'Snake Zen',
            unit: 'pts',
            lowerIsBetter: false,
            totalPlayers: 0,
            entries: [],
            currentUserRank: null,
            currentUserEntry: null,
          },
        });
      }
      return jsonResponse(200, {
        error: false,
        data: {
          gameId: 'snake-zen',
          gameName: 'Snake Zen',
          unit: 'pts',
          lowerIsBetter: false,
          totalPlayers: 1,
          currentUserRank: 1,
          currentUserEntry: {
            rank: 1,
            displayName: 'Raj',
            score: 210,
            label: '210 pts',
            gamesPlayed: 1,
            isCurrentUser: true,
          },
          entries: [
            {
              rank: 1,
              displayName: 'Raj',
              score: 210,
              label: '210 pts',
              gamesPlayed: 1,
              isCurrentUser: true,
            },
          ],
        },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <GameLeaderboard
        gameId="snake-zen"
        gameName="Snake Zen"
        auth={{ isAuthenticated: true }}
        localBest={210}
      />
    );

    await waitFor(() => {
      expect(submitted).toBe(true);
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('#1 of 1');
      expect(screen.getByTestId('game-leaderboard-current-row')).toHaveTextContent('Raj');
    });
  });

  it('renders pinned outside-top-25 user row and supports lowerIsBetter caption', async () => {
    const entries = Array.from({ length: 25 }, (_, i) => ({
      rank: i + 1,
      displayName: `Player ${i + 1}`,
      score: 180 + i * 5,
      label: `${180 + i * 5} ms`,
      gamesPlayed: 3,
      isCurrentUser: false,
    }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          error: false,
          data: {
            gameId: 'reaction-tap',
            gameName: 'Reaction Tap',
            unit: 'ms',
            lowerIsBetter: true,
            totalPlayers: 32,
            currentUserRank: 28,
            currentUserEntry: {
              rank: 28,
              displayName: 'Raj',
              score: 340,
              label: '340 ms',
              gamesPlayed: 4,
              isCurrentUser: true,
            },
            entries,
          },
        })
      )
    );

    render(
      <GameLeaderboard
        gameId="reaction-tap"
        gameName="Reaction Tap"
        auth={{ isAuthenticated: true }}
        localBest={340}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Fastest reaction time wins · Top 25 players')).toBeInTheDocument();
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('#28 of 32');
      expect(screen.getByTestId('game-leaderboard-pinned-user-row')).toHaveTextContent('#28');
      expect(screen.getByTestId('game-leaderboard-pinned-user-row')).toHaveTextContent('340 ms');
    });
  });

  it('submits client-scored run on gaming-hub:run-completed event and refreshes server-authoritative board after delay', async () => {
    const calls = [];
    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      calls.push({ url: String(url), method: init?.method || 'GET', body: init?.body || null });
      return jsonResponse(200, {
        error: false,
        data: {
          gameId: String(url).includes('2048') ? '2048' : 'color-tile-daily',
          gameName: String(url).includes('2048') ? '2048 Chill' : 'Daily 5 Color Challenge',
          unit: 'pts',
          lowerIsBetter: false,
          date: String(url).includes('2048') ? null : '2026-12-14',
          totalPlayers: 4,
          currentUserRank: 3,
          currentUserEntry: { rank: 3, displayName: 'Raj', score: 512, label: '512 pts', gamesPlayed: 2, isCurrentUser: true },
          entries: [{ rank: 3, displayName: 'Raj', score: 512, label: '512 pts', gamesPlayed: 2, isCurrentUser: true }],
        },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(
      <GameLeaderboard gameId="2048" gameName="2048 Chill" auth={{ isAuthenticated: true }} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toBeInTheDocument();
    });

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: '2048', score: 512, label: '512 pts' },
        })
      );
    });

    await waitFor(() => {
      expect(calls.some((c) => c.url.endsWith('/leaderboards/2048/score') && c.method === 'POST')).toBe(true);
    });
    unmount();

    // Server-authoritative game (color-tile-daily): waits 350ms and refreshes without POSTing
    vi.useFakeTimers();
    const callsBeforeDaily = calls.length;
    render(
      <GameLeaderboard gameId="color-tile-daily" gameName="Daily 5" auth={{ isAuthenticated: true }} />
    );
    await act(async () => {
      await vi.runOnlyPendingTimersAsync();
    });
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'color-tile-daily', score: 300, label: '300 pts' },
        })
      );
      await vi.advanceTimersByTimeAsync(400);
    });
    const dailyCalls = calls.slice(callsBeforeDaily);
    expect(dailyCalls.some((c) => c.url.includes('/leaderboards/') && c.method === 'POST')).toBe(false);
    expect(dailyCalls.some((c) => c.url.endsWith('/profiles/me/sync') && c.method === 'POST')).toBe(true);
    expect(dailyCalls.filter((c) => c.url.endsWith('/leaderboards/color-tile-daily')).length).toBeGreaterThanOrEqual(2);
  });

  it('renders mobile-safe 2-column spotlight for authenticated ranked users, unranked stack with local-best pill, and signed-out full-width CTA without font-bold or exclamation marks', async () => {
    // 1) Signed out spotlight
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          error: false,
          data: {
            gameId: 'color-tile',
            gameName: 'Color Tile Studio Classic',
            unit: 'pts',
            lowerIsBetter: false,
            totalPlayers: 12,
            currentUserRank: null,
            currentUserEntry: null,
            entries: [
              {
                rank: 1,
                displayName: 'VeryLongPlayerDisplayNameThatShouldTruncateCleanly',
                score: 480,
                label: '480 pts',
                gamesPlayed: 5,
                isCurrentUser: false,
              },
            ],
          },
        })
      )
    );
    const signIn = vi.fn();
    const { container, unmount } = render(
      <GameLeaderboard
        gameId="color-tile"
        gameName="Color Tile Studio Classic"
        auth={{ isAuthenticated: false, signIn }}
        localBest={180}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toBeInTheDocument();
    });

    const signedOutSpotlight = screen.getByTestId('game-leaderboard-user-position');
    expect(signedOutSpotlight).toHaveClass('space-y-2.5', 'w-full');
    const perfCards = screen.getByTestId('game-leaderboard-perf-cards');
    expect(perfCards).toHaveClass('grid', 'grid-cols-2', 'gap-2.5', 'w-full');
    const signInBtn = screen.getByTestId('game-leaderboard-signin-btn');
    expect(signInBtn).toHaveClass('w-full', 'sm:w-auto', 'justify-center');
    const refreshBtn = screen.getByTestId('game-leaderboard-refresh-btn');
    expect(refreshBtn).toHaveClass('shrink-0');
    await act(async () => {
      fireEvent.click(refreshBtn);
    });
    expect(container.textContent).not.toContain('!');
    unmount();

    // 2) Authenticated + Unranked spotlight (server-authoritative so no auto-sync POST)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          error: false,
          data: {
            gameId: 'color-tile',
            gameName: 'Color Tile Studio Classic',
            unit: 'pts',
            lowerIsBetter: false,
            totalPlayers: 12,
            currentUserRank: null,
            currentUserEntry: null,
            entries: [
              {
                rank: 1,
                displayName: 'TopPlayer',
                score: 480,
                label: '480 pts',
                gamesPlayed: 5,
                isCurrentUser: false,
              },
            ],
          },
        })
      )
    );
    const unrankedRender = render(
      <GameLeaderboard
        gameId="color-tile"
        gameName="Color Tile Studio Classic"
        auth={{ isAuthenticated: true }}
        localBest={260}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent(
        'Unranked — finish a round to place on this leaderboard'
      );
    });
    const unrankedSpotlight = screen.getByTestId('game-leaderboard-user-position');
    expect(unrankedSpotlight).toHaveClass('space-y-2.5', 'w-full');
    expect(unrankedSpotlight).toHaveTextContent('Local best');
    expect(unrankedSpotlight).toHaveTextContent('260 pts');
    expect(unrankedSpotlight).toHaveTextContent('Unranked');
    expect(unrankedRender.container.textContent).not.toContain('!');
    unrankedRender.unmount();

    // 3) Authenticated + Ranked 2-column stat grid spotlight & mobile table cell truncation
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          error: false,
          data: {
            gameId: 'color-tile',
            gameName: 'Color Tile Studio Classic',
            unit: 'pts',
            lowerIsBetter: false,
            totalPlayers: 42,
            currentUserRank: 4,
            currentUserEntry: {
              rank: 4,
              displayName: 'ExtraordinarilyLongCurrentUserName',
              score: 390,
              label: '390 pts',
              gamesPlayed: 6,
              isCurrentUser: true,
            },
            entries: [
              {
                rank: 4,
                displayName: 'ExtraordinarilyLongCurrentUserName',
                score: 390,
                label: '390 pts',
                gamesPlayed: 6,
                isCurrentUser: true,
              },
            ],
          },
        })
      )
    );
    const rankedRender = render(
      <GameLeaderboard
        gameId="color-tile"
        gameName="Color Tile Studio Classic"
        auth={{ isAuthenticated: true }}
        localBest={390}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('#4 of 42');
    });
    const rankedSpotlight = screen.getByTestId('game-leaderboard-user-position');
    expect(screen.getByTestId('game-leaderboard-perf-cards')).toHaveClass('grid', 'grid-cols-2', 'gap-2.5', 'w-full');
    expect(rankedSpotlight).toHaveTextContent('Your Rank');
    expect(rankedSpotlight).toHaveTextContent('Your Best');
    expect(rankedSpotlight).toHaveTextContent('390 pts');

    const currentRow = screen.getByTestId('game-leaderboard-current-row');
    const playerCell = currentRow.querySelector('td');
    expect(playerCell).toHaveClass('px-2.5', 'sm:px-3.5', 'max-w-[136px]', 'sm:max-w-[220px]');
    expect(currentRow).toHaveTextContent('You');
    expect(rankedRender.container.textContent).not.toContain('!');
    rankedRender.unmount();
  });

  it('renders GameLeaderboardSkeleton with mirrored 2-column spotlight mini-card grid', () => {
    render(<GameLeaderboardSkeleton rows={4} />);
    const skeleton = screen.getByTestId('game-leaderboard-skeleton');
    const spotlight = screen.getByTestId('game-leaderboard-skeleton-spotlight');
    expect(skeleton).toBeInTheDocument();
    expect(spotlight).toHaveClass('grid', 'grid-cols-2', 'gap-3', 'w-full');
    expect(spotlight.children).toHaveLength(2);
  });

  it('renders win-percentage standings with custom title override, 0% entries, label fallbacks, and win/loss submission without auto-backfill', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        const parsed = init?.body ? JSON.parse(init.body) : null;
        calls.push({ url: String(url), method: init?.method || 'GET', body: parsed });
        return jsonResponse(200, {
          error: false,
          data: {
            gameId: 'world-cricket-league',
            gameName: 'World Cricket League (Target Blitz)',
            unit: '%',
            mode: 'win_rate',
            lowerIsBetter: false,
            totalPlayers: 3,
            currentUserRank: 3,
            currentUserEntry: {
              rank: 3,
              displayName: 'Raj',
              score: 0,
              wins: 0,
              losses: 1,
              label: '0% (0W-1L)',
              gamesPlayed: 1,
              isCurrentUser: true,
            },
            entries: [
              {
                rank: 1,
                displayName: 'Virat',
                score: 75,
                wins: 3,
                losses: 1,
                label: '75% (3W-1L)',
                gamesPlayed: 4,
                isCurrentUser: false,
              },
              {
                rank: 2,
                displayName: 'Rohit',
                score: 50,
                wins: 1,
                losses: 1,
                label: '',
                gamesPlayed: 2,
                isCurrentUser: false,
              },
              {
                rank: 3,
                displayName: 'Raj',
                score: 0,
                wins: 0,
                losses: 1,
                label: '0% (0W-1L)',
                gamesPlayed: 1,
                isCurrentUser: true,
              },
            ],
          },
        });
      })
    );

    const { container, unmount } = render(
      <GameLeaderboard
        gameId="world-cricket-league"
        gameName="World Cricket League (Target Blitz)"
        title="Win % Standings"
        auth={{ isAuthenticated: true }}
        localBest={0}
      />
    );

    // Loading skeleton uses the overridden title cleanly
    expect(screen.getByRole('heading', { name: 'Win % Standings' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Win % Standings' })).toBeInTheDocument();
    expect(screen.getByTestId('game-leaderboard-refresh-btn')).toHaveAttribute(
      'aria-label',
      'Refresh Win % Standings'
    );
    expect(screen.getByText('Highest match win rate · Top 25 players')).toBeInTheDocument();
    expect(screen.getByText('Matches')).toBeInTheDocument();
    expect(screen.getByText('Win %')).toBeInTheDocument();
    expect(screen.getByText('75% (3W-1L)')).toBeInTheDocument();
    expect(screen.getByText('50% (1W-1L)')).toBeInTheDocument();
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('Your win %');
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('0% (0W-1L)');
    expect(screen.getByTestId('game-leaderboard-current-row')).toHaveTextContent('0% (0W-1L)');
    expect(container.innerHTML).not.toContain('font-bold');
    expect(container.textContent).not.toContain('!');

    // Win-rate boards must NOT auto-backfill on mount
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);

    // Submitting both a Win (1) and a Loss (0) POSTs cleanly; invalid scores (-1, 101) are ignored
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league', score: 1, label: 'Win' },
        })
      );
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league', score: 0, label: 'Loss' },
        })
      );
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league', score: 0 },
        })
      );
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league', score: -1 },
        })
      );
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league', score: 101 },
        })
      );
    });

    const postCalls = calls.filter((c) => c.method === 'POST');
    expect(postCalls).toHaveLength(3);
    expect(postCalls[0].body).toEqual({ score: 1, label: 'Win' });
    expect(postCalls[1].body).toEqual({ score: 0, label: 'Loss' });
    expect(postCalls[2].body).toEqual({ score: 0, label: '0%' });
    unmount();
  });

  it('accepts sub-100ms reaction-tap scores like 21 ms and auto-syncs strictly faster local best over slower server entry', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        const parsed = init?.body ? JSON.parse(init.body) : null;
        calls.push({ url: String(url), method: init?.method || 'GET', body: parsed });
        const hasPostedFast = calls.some((c) => c.method === 'POST' && c.body?.score === 21);
        return jsonResponse(200, {
          error: false,
          data: {
            gameId: 'reaction-tap',
            gameName: 'Reaction Tap',
            unit: 'ms',
            lowerIsBetter: true,
            totalPlayers: 5,
            currentUserRank: hasPostedFast ? 1 : 4,
            currentUserEntry: {
              rank: hasPostedFast ? 1 : 4,
              displayName: 'Raj',
              score: hasPostedFast ? 21 : 180,
              label: hasPostedFast ? '21 ms' : '180 ms',
              gamesPlayed: hasPostedFast ? 2 : 1,
              isCurrentUser: true,
            },
            entries: [
              {
                rank: 1,
                displayName: 'Raj',
                score: hasPostedFast ? 21 : 180,
                label: hasPostedFast ? '21 ms' : '180 ms',
                gamesPlayed: 1,
                isCurrentUser: hasPostedFast,
              },
            ],
          },
        });
      })
    );

    render(
      <GameLeaderboard
        gameId="reaction-tap"
        gameName="Reaction Tap"
        auth={{ isAuthenticated: true }}
        localBest={21}
      />
    );

    await waitFor(() => {
      expect(
        calls.some(
          (c) =>
            c.url.endsWith('/leaderboards/reaction-tap/score') &&
            c.method === 'POST' &&
            c.body?.score === 21 &&
            c.body?.label === '21 ms'
        )
      ).toBe(true);
    });

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('#1 of 5');
      expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('21 ms');
    });

    // Live completion event with sub-100ms score (18 ms) also submits cleanly; 0 ms syncs profile without leaderboard POST
    const lbPostCountBefore = calls.filter((c) => c.url.includes('/leaderboards/') && c.method === 'POST').length;
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'reaction-tap', score: 0, label: '0 ms', won: false },
        })
      );
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'reaction-tap', score: 18, label: '18 ms', won: true },
        })
      );
    });
    const lbPostCalls = calls.filter((c) => c.url.includes('/leaderboards/') && c.method === 'POST');
    expect(lbPostCalls).toHaveLength(lbPostCountBefore + 1);
    expect(lbPostCalls[lbPostCalls.length - 1].body).toEqual({ score: 18, label: '18 ms', won: true });
    expect(
      calls.some(
        (c) =>
          c.url.endsWith('/profiles/me/sync') &&
          c.method === 'POST' &&
          c.body?.run?.gameId === 'reaction-tap' &&
          c.body?.run?.score === 0 &&
          c.body?.run?.won === false
      )
    ).toBe(true);
  });

  it('supports World Cup and Test Series win-rate standings across guest, unranked, empty, and 0% fallback states', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        const parsed = init?.body ? JSON.parse(init.body) : null;
        calls.push({ url: String(url), method: init?.method || 'GET', body: parsed });
        const isTestSeries = String(url).includes('test-series');
        const gameId = isTestSeries
          ? 'world-cricket-league-test-series'
          : 'world-cricket-league-world-cup';
        return jsonResponse(200, {
          error: false,
          data: {
            gameId,
            gameName: isTestSeries
              ? 'World Cricket League (Test Series)'
              : 'World Cricket League (2021 World Cup)',
            unit: '%',
            mode: 'win_rate',
            lowerIsBetter: false,
            totalPlayers: isTestSeries ? 1 : 0,
            entries: isTestSeries
              ? [
                  {
                    rank: 1,
                    displayName: 'Bumrah',
                    score: 0,
                    label: '',
                    gamesPlayed: 1,
                    isCurrentUser: false,
                  },
                ]
              : [],
            currentUserRank: null,
            currentUserEntry: null,
          },
        });
      })
    );

    // 1) Guest with 0% local win rate & empty World Cup standings
    const { rerender } = render(
      <GameLeaderboard
        gameId="world-cricket-league-world-cup"
        gameName="World Cricket League (2021 World Cup)"
        title="Win % Standings"
        auth={{ isAuthenticated: false, signIn: vi.fn() }}
        localBest={0}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard-empty')).toBeInTheDocument();
    });
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent(
      'Local win rate 0% — sign in to see your rank'
    );
    expect(screen.getByTestId('game-leaderboard-empty')).toHaveTextContent(
      'No matches recorded yet on World Cricket League (2021 World Cup). Finish a match to claim #1.'
    );

    // 2) Guest with no local win rate yet (null)
    rerender(
      <GameLeaderboard
        gameId="world-cricket-league-world-cup"
        gameName="World Cricket League (2021 World Cup)"
        title="Win % Standings"
        auth={{ isAuthenticated: false, signIn: vi.fn() }}
        localBest={null}
      />
    );
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent(
      'Sign in to record your match results and see your rank'
    );

    // 3) Authenticated unranked on Test Series with 67% local win rate + 0% score fallback row
    rerender(
      <GameLeaderboard
        gameId="world-cricket-league-test-series"
        gameName="World Cricket League (Test Series)"
        auth={{ isAuthenticated: true }}
        localBest={67}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Bumrah')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { name: 'Leaderboard' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent(
      'Unranked — finish a match to place in these standings'
    );
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('Local win %');
    expect(screen.getByTestId('game-leaderboard-user-position')).toHaveTextContent('67%');
    expect(screen.getByText('0%')).toBeInTheDocument();

    // Live match loss on Test Series submits score: 0 cleanly
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league-test-series', score: 0, label: 'Loss' },
        })
      );
    });
    expect(
      calls.some(
        (c) =>
          c.url.endsWith('/leaderboards/world-cricket-league-test-series/score') &&
          c.method === 'POST' &&
          c.body?.score === 0 &&
          c.body?.label === 'Loss'
      )
    ).toBe(true);
  });

  it('renders rank crowns (#1-#3) and mobile Top-3 expand/collapse toggle when >3 entries exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          error: false,
          data: {
            gameId: 'snake-zen',
            gameName: 'Snake Zen',
            unit: 'pts',
            lowerIsBetter: false,
            totalPlayers: 5,
            currentUserRank: 5,
            currentUserEntry: {
              rank: 5,
              displayName: 'Player5',
              score: 100,
              label: '100 pts',
              gamesPlayed: 2,
              isCurrentUser: true,
            },
            entries: [
              { rank: 1, displayName: 'GoldOne', score: 500, label: '500 pts', gamesPlayed: 10, isCurrentUser: false },
              { rank: 2, displayName: 'SilverTwo', score: 400, label: '400 pts', gamesPlayed: 8, isCurrentUser: false },
              { rank: 3, displayName: 'BronzeThree', score: 300, label: '300 pts', gamesPlayed: 6, isCurrentUser: false },
              { rank: 4, displayName: 'FourthPlace', score: 200, label: '200 pts', gamesPlayed: 4, isCurrentUser: false },
              { rank: 5, displayName: 'Player5', score: 100, label: '100 pts', gamesPlayed: 2, isCurrentUser: true },
            ],
          },
        })
      )
    );

    render(<GameLeaderboard gameId="snake-zen" gameName="Snake Zen" auth={{ isAuthenticated: true }} localBest={100} />);
    await waitFor(() => {
      expect(screen.getByText('GoldOne')).toBeInTheDocument();
    });
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(screen.getByText('#3')).toBeInTheDocument();

    const expandBtn = screen.getByTestId('game-leaderboard-expand-btn');
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(expandBtn).toHaveTextContent('Show all (5)');
    expect(screen.getByText('FourthPlace').closest('tr')).toHaveClass('hidden', 'md:table-row');

    fireEvent.click(expandBtn);
    expect(expandBtn).toHaveAttribute('aria-expanded', 'true');
    expect(expandBtn).toHaveTextContent('Show top 3');
    expect(screen.getByText('FourthPlace').closest('tr')).not.toHaveClass('hidden');
  });
});
