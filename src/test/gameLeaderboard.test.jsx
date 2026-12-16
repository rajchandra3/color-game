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
    expect(dailyCalls.some((c) => c.method === 'POST')).toBe(false);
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
    expect(signedOutSpotlight).toHaveClass('flex-col', 'sm:flex-row', 'gap-3');
    const signInBtn = screen.getByTestId('game-leaderboard-signin-btn');
    expect(signInBtn).toHaveClass('w-full', 'sm:w-auto', 'justify-center');
    const refreshBtn = screen.getByTestId('game-leaderboard-refresh-btn');
    expect(refreshBtn).toHaveClass('shrink-0');
    await act(async () => {
      fireEvent.click(refreshBtn);
    });
    expect(container.innerHTML).not.toContain('font-bold');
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
    expect(unrankedSpotlight).toHaveClass('flex-col', 'sm:flex-row', 'gap-2.5');
    expect(unrankedSpotlight).toHaveTextContent('Local best');
    expect(unrankedSpotlight).toHaveTextContent('260 pts');
    const localBestPill = unrankedSpotlight.querySelector('.sm\\:text-right');
    expect(localBestPill).not.toBeNull();
    expect(localBestPill).toHaveClass('text-left', 'sm:text-right');
    expect(unrankedRender.container.innerHTML).not.toContain('font-bold');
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
    expect(rankedSpotlight).toHaveClass('grid', 'grid-cols-2', 'gap-2.5', 'w-full');
    expect(rankedSpotlight).toHaveTextContent('Your rank');
    expect(rankedSpotlight).toHaveTextContent('Your best');
    expect(rankedSpotlight).toHaveTextContent('390 pts');
    expect(rankedSpotlight.querySelector('.text-right')).toBeNull();

    const currentRow = screen.getByTestId('game-leaderboard-current-row');
    const playerCell = currentRow.querySelector('td');
    expect(playerCell).toHaveClass('px-2.5', 'sm:px-3.5', 'max-w-[136px]', 'sm:max-w-[220px]');
    expect(currentRow).toHaveTextContent('You');
    expect(rankedRender.container.innerHTML).not.toContain('font-bold');
    expect(rankedRender.container.textContent).not.toContain('!');
    rankedRender.unmount();
  });

  it('renders GameLeaderboardSkeleton with mirrored 2-column spotlight mini-card grid', () => {
    const { container } = render(<GameLeaderboardSkeleton rows={4} />);
    const skeleton = screen.getByTestId('game-leaderboard-skeleton');
    const spotlight = screen.getByTestId('game-leaderboard-skeleton-spotlight');
    expect(skeleton).toBeInTheDocument();
    expect(spotlight).toHaveClass('grid', 'grid-cols-2', 'gap-2.5', 'w-full');
    expect(spotlight.children).toHaveLength(2);
    expect(container.innerHTML).not.toContain('font-bold');
  });

  it('formats world-cricket-league local best in runs and validates scores in 1..5000 on run completion', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        calls.push({ url: String(url), method: init?.method || 'GET', body: init?.body ? JSON.parse(init.body) : null });
        return jsonResponse(200, {
          error: false,
          data: {
            gameId: 'world-cricket-league',
            gameName: 'World Cricket League',
            unit: 'runs',
            lowerIsBetter: false,
            totalPlayers: 0,
            currentUserRank: null,
            currentUserEntry: null,
            entries: [],
          },
        });
      })
    );

    render(
      <GameLeaderboard
        gameId="world-cricket-league"
        gameName="World Cricket League"
        auth={{ isAuthenticated: true }}
        localBest={84}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toBeInTheDocument();
    });

    expect(calls.some((c) => c.url.endsWith('/leaderboards/world-cricket-league/score') && c.method === 'POST' && c.body?.label === '84 runs')).toBe(true);

    const postsBeforeInvalid = calls.filter((c) => c.method === 'POST').length;
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league', score: 9999 },
        })
      );
    });
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(postsBeforeInvalid);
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

    // Live completion event with sub-100ms score (18 ms) also submits cleanly; 0 ms is ignored
    const postCountBefore = calls.filter((c) => c.method === 'POST').length;
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'reaction-tap', score: 0, label: '0 ms' },
        })
      );
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'reaction-tap', score: 18, label: '18 ms' },
        })
      );
    });
    const postCalls = calls.filter((c) => c.method === 'POST');
    expect(postCalls).toHaveLength(postCountBefore + 1);
    expect(postCalls[postCalls.length - 1].body).toEqual({ score: 18, label: '18 ms' });
  });

  it('validates and formats per-mode world cricket league leaderboards (league and endless)', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        const parsed = init?.body ? JSON.parse(init.body) : null;
        calls.push({ url: String(url), method: init?.method || 'GET', body: parsed });
        const gameId = String(url).includes('endless')
          ? 'world-cricket-league-endless'
          : 'world-cricket-league-league';
        return jsonResponse(200, {
          error: false,
          data: {
            gameId,
            gameName:
              gameId === 'world-cricket-league-endless'
                ? 'World Cricket League (Endless)'
                : 'World Cricket League (World League)',
            unit: 'runs',
            lowerIsBetter: false,
            totalPlayers: 0,
            entries: [],
            currentUserRank: null,
            currentUserEntry: null,
          },
        });
      })
    );

    const { rerender } = render(
      <GameLeaderboard
        gameId="world-cricket-league-league"
        gameName="World Cricket League (World League)"
        auth={{ isAuthenticated: true }}
        localBest={84}
      />
    );

    await waitFor(() => {
      expect(
        calls.some(
          (c) =>
            c.url.endsWith('/leaderboards/world-cricket-league-league/score') &&
            c.method === 'POST' &&
            c.body?.score === 84 &&
            c.body?.label === '84 runs'
        )
      ).toBe(true);
    });

    rerender(
      <GameLeaderboard
        gameId="world-cricket-league-endless"
        gameName="World Cricket League (Endless)"
        auth={{ isAuthenticated: true }}
        localBest={142}
      />
    );

    await waitFor(() => {
      expect(
        calls.some(
          (c) =>
            c.url.endsWith('/leaderboards/world-cricket-league-endless/score') &&
            c.method === 'POST' &&
            c.body?.score === 142 &&
            c.body?.label === '142 runs'
        )
      ).toBe(true);
    });

    const postsBeforeInvalid = calls.filter((c) => c.method === 'POST').length;
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: 'world-cricket-league-endless', score: 6000 },
        })
      );
    });
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(postsBeforeInvalid);
  });
});
