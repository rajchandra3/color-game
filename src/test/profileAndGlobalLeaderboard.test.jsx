import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import {
  PlayerAvatar,
  derivePlayerInitials,
  resolveUserAvatarUrl,
  sanitizeAvatarUrl,
} from '../components/PlayerAvatar.jsx';
import { GlobalLeaderboardPage } from '../pages/GlobalLeaderboardPage.jsx';
import {
  ProfilePage,
  computeProfileAchievements,
  formatJoinedMonth,
  formatMatchTimestamp,
} from '../pages/ProfilePage.jsx';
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
  window.sessionStorage?.clear?.();
  window.history.replaceState({}, '', '/');
  resetStudyBreakProfileForTest();
  resetApiRefreshStateForTest();
});

afterEach(() => {
  window.history.replaceState({}, '', '/');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ProfilePage, GlobalLeaderboardPage, and GameLeaderboard profile links', () => {
  it('renders ProfilePage in guest mode with local stats, game bests, sign-in CTA, and copy link', async () => {
    window.history.replaceState({}, '', '/profile/');
    recordGameResult({
      gameId: '2048',
      score: 1024,
      label: '1,024 pts',
      xpEarned: 320,
      won: true,
    });
    recordGameResult({
      gameId: 'word-sprint',
      score: 0,
      label: 'Missed',
      xpEarned: 15,
      won: false,
    });

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(401, { error: true, code: 'NO_TOKEN', message: 'Not signed in' }))
    );

    const { container } = render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByTestId('profile-guest-banner')).toBeInTheDocument();
    });

    expect(screen.getByTestId('profile-hero')).toHaveTextContent('Guest Player');
    expect(screen.getByTestId('profile-avatar-initials')).toHaveTextContent('GP');
    expect(screen.getByTestId('profile-level-badge')).toHaveTextContent('Lv 3');
    expect(screen.getByTestId('profile-tier-badge')).toHaveTextContent('Regular');
    expect(screen.getByTestId('profile-global-rank-link')).toHaveAttribute('href', '/leaderboard/');
    expect(screen.getByTestId('profile-stats-grid')).toHaveTextContent('1W – 1L record');
    expect(screen.getByTestId('profile-stats-grid')).toHaveTextContent('50%');
    expect(screen.getByTestId('profile-stats-grid')).toHaveTextContent('335 total Break XP');

    expect(screen.getByTestId('profile-achievements-section')).toHaveTextContent('Achievements');
    expect(screen.getByTestId('profile-achievements-count')).toHaveTextContent('1 / 6 unlocked');
    expect(screen.getByTestId('profile-badge-first-win')).toHaveAttribute('data-unlocked', 'true');
    expect(screen.getByTestId('profile-badge-explorer')).toHaveAttribute('data-unlocked', 'false');

    const bests = screen.getByTestId('profile-game-bests');
    expect(bests).toHaveTextContent('Personal Bests');
    expect(within(bests).getByText('2048 Chill')).toBeInTheDocument();
    expect(within(bests).getByText('1,024 pts')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('profile-copy-link-btn'));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/profile/'));
    });
    expect(screen.getByTestId('profile-copy-link-btn')).toHaveTextContent('Link Copied');

    expect(container.innerHTML).not.toContain('font-bold');
    expect(container.textContent).not.toContain('!');
    expect(container.textContent).not.toContain("What they've been cooking");
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
  });

  it('syncs authenticated own profile with profile image on ProfilePage and falls back cleanly on empty or offline profiles', async () => {
    window.history.replaceState({}, '', '/profile/');
    recordGameResult({
      gameId: 'snake-zen',
      score: 420,
      label: '420 pts',
      xpEarned: 150,
      won: true,
    });

    const syncCalls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        const s = String(url);
        if (s.endsWith('/identity/auth/me')) {
          return jsonResponse(200, {
            error: false,
            data: {
              user: {
                id: 'u-raj',
                name: { fullName: 'Raj Chandra' },
                picture: 'https://lh3.googleusercontent.com/a/raj-avatar',
              },
            },
          });
        }
        if (s.endsWith('/color-tile/profiles/me/sync')) {
          syncCalls.push(JSON.parse(init.body));
          return jsonResponse(200, {
            error: false,
            data: {
              profile: {
                userId: 'u-raj',
                displayName: 'Raj Chandra',
                initials: 'RC',
                avatarColor: '#2D6A4F',
                avatarUrl: 'https://lh3.googleusercontent.com/a/raj-avatar',
                createdAt: '2026-11-12T00:00:00.000Z',
                xp: 900,
                level: 7,
                tierTitle: 'Contender',
                globalRank: 2,
                totalPlayers: 45,
                totalGames: 18,
                totalWins: 14,
                totalLosses: 4,
                winRate: 78,
                dailyStreak: 4,
                bestDailyStreak: 7,
                gameBests: [
                  {
                    gameId: 'snake-zen',
                    gameName: 'Snake Zen',
                    href: '/games/snake-zen/',
                    score: 420,
                    label: '420 pts',
                    gamesPlayed: 6,
                  },
                ],
                recentActivity: [
                  {
                    gameId: 'snake-zen',
                    gameName: 'Snake Zen',
                    href: '/games/snake-zen/',
                    score: 420,
                    label: '420 pts',
                    won: true,
                    xpEarned: 25,
                    playedAt: new Date(Date.now() - 120 * 1000).toISOString(),
                  },
                ],
              },
            },
          });
        }
        return jsonResponse(404, { error: true, message: 'Not found' });
      })
    );

    const { unmount } = render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByTestId('profile-hero')).toHaveTextContent('Raj Chandra');
    });
    expect(syncCalls).toHaveLength(1);
    expect(syncCalls[0].xp).toBe(150);
    const avatarImg = screen.getByTestId('profile-avatar-img');
    expect(avatarImg).toHaveAttribute('src', 'https://lh3.googleusercontent.com/a/raj-avatar');
    expect(avatarImg).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(screen.getByTestId('profile-hero')).toHaveTextContent('Joined Nov 2026');
    expect(screen.getByTestId('profile-favorite-game')).toHaveTextContent('Top game: Snake Zen');
    expect(screen.getByTestId('profile-game-bests')).toHaveTextContent('Most Played');
    expect(screen.getByTestId('profile-level-badge')).toHaveTextContent('Lv 7');
    expect(screen.getByTestId('profile-tier-badge')).toHaveTextContent('Contender');
    expect(screen.getByTestId('profile-global-rank-link')).toHaveTextContent('Global Rank #2 of 45');
    expect(screen.getByTestId('profile-recent-runs')).toHaveTextContent('+25 XP');
    expect(screen.getByTestId('profile-recent-runs')).toHaveTextContent('2m ago');
    unmount();

    // Authenticated with empty local profile: uses GET /profiles/me, falls back to local on offline
    resetStudyBreakProfileForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.endsWith('/identity/auth/me')) {
          return jsonResponse(200, { error: false, data: { user: { id: 'u-empty', name: 'Asha Rao' } } });
        }
        if (s.endsWith('/color-tile/profiles/me')) {
          return jsonResponse(404, { error: true, code: 'PROFILE_NOT_FOUND', message: 'Not found' });
        }
        throw new Error('offline');
      })
    );

    render(<ProfilePage />);
    await waitFor(() => {
      expect(screen.getByTestId('profile-hero')).toHaveTextContent('Asha Rao');
    });
  });

  it('gates peer profile ?u=<userId> behind sign-in when unauthenticated, and loads peer profile + handles 404/retry when authenticated', async () => {
    window.history.replaceState({}, '', '/profile/?u=player_99');

    // 1) Unauthenticated visitor on ?u=player_99 sees sign-in gate card with zero profile leak
    const guestFetchCalls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        guestFetchCalls.push(s);
        return jsonResponse(401, { error: true, code: 'NO_TOKEN' });
      })
    );
    const guestGate = render(<ProfilePage />);
    expect(screen.getByTestId('profile-page-skeleton')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('profile-auth-required')).toHaveTextContent(
        'Sign in to view player profiles'
      );
    });
    expect(
      guestFetchCalls.some((u) => u.includes('/color-tile/profiles/player_99'))
    ).toBe(false);
    expect(screen.getByTestId('profile-public-signin-btn')).toBeInTheDocument();
    const consoleErrSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    fireEvent.click(screen.getByTestId('profile-public-signin-btn'));
    consoleErrSpy.mockRestore();
    expect(guestGate.container.innerHTML).not.toContain('font-bold');
    expect(guestGate.container.textContent).not.toContain('!');
    guestGate.unmount();

    // 2) Authenticated viewer loads peer profile cleanly
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.endsWith('/identity/auth/me')) {
          return jsonResponse(200, {
            error: false,
            data: { user: { id: 'u-viewer', name: 'Viewer User' } },
          });
        }
        if (s.endsWith('/color-tile/profiles/player_99')) {
          return jsonResponse(200, {
            error: false,
            data: {
              userId: 'player_99',
              displayName: 'Meera Nair',
              initials: 'MN',
              avatarColor: '#2563EB',
              xp: 3750,
              level: 26,
              tierTitle: 'Grandmaster',
              globalRank: 1,
              totalPlayers: 120,
              totalGames: 80,
              totalWins: 70,
              totalLosses: 10,
              winRate: 88,
              dailyStreak: 12,
              bestDailyStreak: 19,
              gameBests: [
                {
                  gameId: 'cube-runner-3d',
                  gameName: 'Cube Runner 3D',
                  href: '/games/cube-runner-3d/',
                  score: 1850,
                  label: '1,850 pts',
                  gamesPlayed: 22,
                },
              ],
              recentActivity: [
                {
                  gameId: 'word-sprint',
                  gameName: 'Word Sprint',
                  href: '/games/word-sprint/',
                  score: 0,
                  label: 'Missed',
                  won: false,
                  xpEarned: 0,
                },
              ],
            },
          });
        }
        return jsonResponse(404, { error: true, message: 'Not found' });
      })
    );

    const { unmount } = render(<ProfilePage />);
    expect(screen.getByTestId('profile-page-skeleton')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('profile-hero')).toHaveTextContent('Meera Nair');
    });
    expect(screen.getByTestId('profile-level-badge')).toHaveTextContent('Lv 26');
    expect(screen.getByTestId('profile-tier-badge')).toHaveTextContent('Grandmaster');
    expect(screen.getByTestId('profile-recent-runs')).toHaveTextContent('Loss');

    fireEvent.click(screen.getByTestId('profile-copy-link-btn'));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/profile/?u=player_99'));
    });
    unmount();

    // 3) Authenticated 404 Not Found
    window.history.replaceState({}, '', '/profile/?u=missing_user');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        if (String(url).endsWith('/identity/auth/me')) {
          return jsonResponse(200, {
            error: false,
            data: { user: { id: 'u-viewer', name: 'Viewer User' } },
          });
        }
        return jsonResponse(404, { error: true, code: 'PROFILE_NOT_FOUND', message: 'Not found' });
      })
    );

    const notFoundRender = render(<ProfilePage />);
    await waitFor(() => {
      expect(screen.getByTestId('profile-error')).toHaveTextContent('Player profile not found');
    });
    notFoundRender.unmount();

    // 4) Authenticated network error + retry recovery
    window.history.replaceState({}, '', '/profile/?u=flaky_user');
    let failCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.endsWith('/identity/auth/me')) {
          return jsonResponse(200, {
            error: false,
            data: { user: { id: 'u-viewer', name: 'Viewer User' } },
          });
        }
        if (s.includes('/color-tile/profiles/flaky_user')) {
          if (failCount === 0) {
            failCount += 1;
            throw new Error('Temporary network outage');
          }
          return jsonResponse(200, {
            error: false,
            data: {
              userId: 'flaky_user',
              displayName: 'Recovered Player',
              xp: 150,
              level: 2,
              totalGames: 2,
              totalWins: 2,
              totalLosses: 0,
              gameBests: [],
              recentActivity: [],
            },
          });
        }
        return jsonResponse(401, { error: true, code: 'NO_TOKEN' });
      })
    );

    const retryRender = render(<ProfilePage />);
    await waitFor(() => {
      expect(screen.getByTestId('profile-retry-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('profile-retry-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('profile-hero')).toHaveTextContent('Recovered Player');
    });
    retryRender.unmount();
  });

  it('renders masked ** player names without clickable profile links and shows privacy note for guests on GlobalLeaderboardPage and GameLeaderboard', async () => {
    window.history.replaceState({}, '', '/leaderboard/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.endsWith('/color-tile/leaderboards/global')) {
          return jsonResponse(200, {
            error: false,
            data: {
              viewerAuthenticated: false,
              totalPlayers: 2,
              currentUserRank: null,
              currentUserEntry: null,
              entries: [
                {
                  rank: 1,
                  userId: null,
                  displayName: 'R** C**',
                  initials: '**',
                  avatarColor: '#2D6A4F',
                  avatarUrl: null,
                  xp: 900,
                  level: 7,
                  tierTitle: 'Contender',
                  totalGames: 12,
                  totalWins: 9,
                  dailyStreak: 4,
                  isCurrentUser: false,
                },
              ],
            },
          });
        }
        return jsonResponse(401, { error: true, code: 'NO_TOKEN' });
      })
    );

    const { container, unmount } = render(<GlobalLeaderboardPage />);
    await waitFor(() => {
      expect(screen.getByTestId('global-leaderboard-table')).toHaveTextContent('R** C**');
    });
    expect(screen.queryByTestId('leaderboard-player-link')).not.toBeInTheDocument();
    expect(screen.getByTestId('global-leaderboard-privacy-note')).toHaveTextContent('**');
    expect(container.innerHTML).not.toContain('font-bold');
    expect(container.textContent).not.toContain('!');
    unmount();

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
            viewerAuthenticated: false,
            totalPlayers: 1,
            currentUserRank: null,
            currentUserEntry: null,
            entries: [
              {
                rank: 1,
                displayName: 'A** G**',
                initials: '**',
                level: 5,
                score: 370,
                label: '370 pts',
                gamesPlayed: 4,
                isCurrentUser: false,
              },
            ],
          },
        })
      )
    );

    const gameLbRender = render(
      <GameLeaderboard
        gameId="snake-zen"
        gameName="Snake Zen"
        auth={{ isAuthenticated: false, signIn: vi.fn() }}
      />
    );
    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toHaveTextContent('A** G**');
    });
    expect(screen.queryByTestId('leaderboard-player-link')).not.toBeInTheDocument();
    expect(screen.getByTestId('game-leaderboard-privacy-note')).toHaveTextContent('**');
    expect(gameLbRender.container.innerHTML).not.toContain('font-bold');
    expect(gameLbRender.container.textContent).not.toContain('!');
    gameLbRender.unmount();
  });

  it('renders GlobalLeaderboardPage skeleton, spotlight, clickable player links, Lv badges, pinned row, and sign-in', async () => {
    window.history.replaceState({}, '', '/leaderboard/');
    let resolveBoard;
    const boardPromise = new Promise((resolve) => {
      resolveBoard = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.endsWith('/identity/auth/me')) {
          return jsonResponse(200, {
            error: false,
            data: { user: { id: 'u-viewer', name: 'Viewer User' } },
          });
        }
        if (s.endsWith('/color-tile/leaderboards/global')) {
          return boardPromise;
        }
        return jsonResponse(404, { error: true });
      })
    );

    const { container, unmount } = render(<GlobalLeaderboardPage />);
    await waitFor(() => {
      expect(screen.getByTestId('global-leaderboard-skeleton')).toBeInTheDocument();
    });

    resolveBoard(
      jsonResponse(200, {
        error: false,
        data: {
          totalPlayers: 75,
          currentUserRank: 54,
          currentUserEntry: {
            rank: 54,
            userId: 'u-viewer',
            displayName: 'Viewer User',
            initials: 'VU',
            avatarColor: '#B55D3D',
            xp: 450,
            level: 4,
            tierTitle: 'Regular',
            totalGames: 12,
            totalWins: 8,
            totalLosses: 4,
            winRate: 67,
            dailyStreak: 2,
            isCurrentUser: true,
          },
          entries: [
            {
              rank: 1,
              userId: 'u-1',
              displayName: 'Ananya',
              initials: 'AN',
              avatarColor: '#2D6A4F',
              xp: 2250,
              level: 16,
              tierTitle: 'Virtuoso',
              totalGames: 40,
              totalWins: 35,
              dailyStreak: 9,
              isCurrentUser: false,
            },
            {
              rank: 2,
              displayName: 'Anonymous Bot',
              xp: 1200,
              level: 9,
              totalGames: 20,
              totalWins: 14,
              dailyStreak: 3,
              isCurrentUser: false,
            },
          ],
        },
      })
    );

    await waitFor(() => {
      expect(screen.getByTestId('global-leaderboard-table')).toBeInTheDocument();
    });

    const spotlight = screen.getByTestId('global-leaderboard-spotlight');
    expect(spotlight).toHaveTextContent('#54 of 75');
    expect(spotlight).toHaveTextContent('Lv 4 · Regular');
    expect(spotlight).toHaveTextContent('450 XP');

    const links = screen.getAllByTestId('leaderboard-player-link');
    expect(links.map((el) => [el.textContent, el.getAttribute('href')])).toEqual([
      ['Ananya', '/profile/?u=u-1'],
      ['Viewer User', '/profile/?u=u-viewer'],
    ]);

    const table = screen.getByTestId('global-leaderboard-table');
    expect(table).toHaveTextContent('Lv 16');
    expect(table).toHaveTextContent('Virtuoso');
    expect(table).toHaveTextContent('Anonymous Bot');
    expect(screen.getByTestId('global-leaderboard-pinned-user-row')).toHaveTextContent('#54');
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
    expect(container.innerHTML).not.toContain('font-bold');
    expect(container.textContent).not.toContain('!');

    fireEvent.click(screen.getByTestId('global-leaderboard-refresh-btn'));
    unmount();

    // Guest error + retry -> empty state
    let failBoard = true;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.endsWith('/color-tile/leaderboards/global')) {
          if (failBoard) {
            failBoard = false;
            throw new Error('Leaderboard unavailable');
          }
          return jsonResponse(200, {
            error: false,
            data: { totalPlayers: 0, entries: [], currentUserRank: null, currentUserEntry: null },
          });
        }
        return jsonResponse(401, { error: true, code: 'NO_TOKEN' });
      })
    );

    render(<GlobalLeaderboardPage />);
    await waitFor(() => {
      expect(screen.getByTestId('global-leaderboard-error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('global-leaderboard-signin-btn')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('global-leaderboard-retry-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('global-leaderboard-empty')).toBeInTheDocument();
    });
  });

  it('renders clickable player links, Lv badges, and Global Leaderboard link in GameLeaderboard', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, init) => {
        const s = String(url);
        const body = init?.body ? JSON.parse(init.body) : null;
        calls.push({ url: s, method: init?.method || 'GET', body });
        if (s.endsWith('/leaderboards/2048/score')) {
          return jsonResponse(200, {
            error: false,
            data: { gameId: '2048', updated: false, isNewBest: false },
          });
        }
        return jsonResponse(200, {
          error: false,
          data: {
            gameId: '2048',
            gameName: '2048 Chill',
            unit: 'pts',
            lowerIsBetter: false,
            totalPlayers: 30,
            currentUserRank: 27,
            currentUserEntry: {
              rank: 27,
              userId: 'u-me',
              displayName: 'Raj',
              level: 11,
              score: 512,
              label: '512 pts',
              gamesPlayed: 4,
              isCurrentUser: true,
            },
            entries: [
              {
                rank: 1,
                userId: 'u-top',
                displayName: 'Kiran',
                level: 15,
                score: 4096,
                label: '4,096 pts',
                gamesPlayed: 10,
                isCurrentUser: false,
              },
              {
                rank: 2,
                displayName: 'Legacy Guest',
                score: 2048,
                label: '2,048 pts',
                gamesPlayed: 5,
                isCurrentUser: false,
              },
            ],
          },
        });
      })
    );

    render(<GameLeaderboard gameId="2048" gameName="2048 Chill" auth={{ isAuthenticated: true }} />);

    await waitFor(() => {
      expect(screen.getByTestId('game-leaderboard')).toBeInTheDocument();
    });

    expect(screen.getByTestId('game-leaderboard-global-link')).toHaveAttribute('href', '/leaderboard/');
    expect(screen.getByTestId('game-leaderboard-global-link')).toHaveTextContent('Global Leaderboard');

    const links = screen.getAllByTestId('leaderboard-player-link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Kiran', '/profile/?u=u-top'],
      ['Raj', '/profile/?u=u-me'],
    ]);
    expect(screen.getByText('Lv 15')).toBeInTheDocument();
    expect(screen.getByText('Lv 1')).toBeInTheDocument();
    expect(screen.getByText('Lv 11')).toBeInTheDocument();

    // Non-PB run syncs profile when submitGameScore returns updated=false & isNewBest=false
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: { gameId: '2048', score: 256, label: '256 pts', won: true },
        })
      );
    });

    await waitFor(() => {
      expect(
        calls.some(
          (c) =>
            c.url.endsWith('/profiles/me/sync') &&
            c.method === 'POST' &&
            c.body?.run?.gameId === '2048' &&
            c.body?.run?.score === 256 &&
            c.body?.run?.won === true
        )
      ).toBe(true);
    });
  });

  it('validates PlayerAvatar HTTPS sanitization, image error fallback to initials, achievements, and match timestamp helpers', () => {
    expect(sanitizeAvatarUrl(null)).toBeNull();
    expect(sanitizeAvatarUrl('   ')).toBeNull();
    expect(sanitizeAvatarUrl('not-a-url')).toBeNull();
    expect(sanitizeAvatarUrl('http://insecure.example.com/a.jpg')).toBeNull();
    expect(sanitizeAvatarUrl(`https://cdn.example.com/${'x'.repeat(1030)}.png`)).toBeNull();
    expect(sanitizeAvatarUrl('https://lh3.googleusercontent.com/a/photo')).toBe(
      'https://lh3.googleusercontent.com/a/photo'
    );
    expect(resolveUserAvatarUrl(null)).toBeNull();
    expect(resolveUserAvatarUrl({ picture: 'https://lh3.googleusercontent.com/a/pic' })).toBe(
      'https://lh3.googleusercontent.com/a/pic'
    );
    expect(derivePlayerInitials('')).toBe('PL');
    expect(derivePlayerInitials('Solo')).toBe('SO');
    expect(derivePlayerInitials('Raj Chandra')).toBe('RC');

    const { rerender } = render(
      <PlayerAvatar
        testId="unit-avatar"
        src="https://lh3.googleusercontent.com/a/broken-pic"
        name="Raj Chandra"
      />
    );
    expect(screen.getByTestId('unit-avatar-img')).toBeInTheDocument();
    fireEvent.error(screen.getByTestId('unit-avatar-img'));
    expect(screen.queryByTestId('unit-avatar-img')).not.toBeInTheDocument();
    expect(screen.getByTestId('unit-avatar-initials')).toHaveTextContent('RC');

    rerender(
      <PlayerAvatar
        testId="unit-avatar"
        src="https://lh3.googleusercontent.com/a/fresh-pic"
        name="Raj Chandra"
      />
    );
    expect(screen.getByTestId('unit-avatar-img')).toHaveAttribute(
      'src',
      'https://lh3.googleusercontent.com/a/fresh-pic'
    );

    const now = Date.UTC(2026, 11, 17, 16, 0, 0);
    expect(formatJoinedMonth('')).toBe('');
    expect(formatJoinedMonth('invalid')).toBe('');
    expect(formatJoinedMonth('2026-11-15T00:00:00Z')).toBe('Nov 2026');
    expect(formatMatchTimestamp('', now)).toBe('');
    expect(formatMatchTimestamp('bad', now)).toBe('');
    expect(formatMatchTimestamp(new Date(now - 20 * 1000).toISOString(), now)).toBe('Just now');
    expect(formatMatchTimestamp(new Date(now - 7200 * 1000).toISOString(), now)).toBe('2h ago');
    expect(formatMatchTimestamp(new Date(now - 3 * 86400 * 1000).toISOString(), now)).toBe('3d ago');
    expect(formatMatchTimestamp('2026-11-01T00:00:00Z', now)).toBe('Nov 1');

    const allUnlocked = computeProfileAchievements({
      totalWins: 10,
      totalGames: 30,
      bestDailyStreak: 5,
      level: 12,
      globalRank: 3,
      gameBests: Array.from({ length: 8 }, (_, i) => ({ gameId: `g-${i}` })),
    });
    expect(allUnlocked.every((b) => b.unlocked)).toBe(true);
  });
});
