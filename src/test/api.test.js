import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiRequest,
  buildLoginUrl,
  claimColorTileReward,
  claimVideoReward,
  equipRewardSkin,
  getDailyToday,
  getGameLeaderboard,
  getGlobalLeaderboard,
  getIdentityMe,
  getMyProfile,
  getMyStats,
  getPublicProfile,
  getRewardsVault,
  logoutIdentity,
  reportGameCompletion,
  reportRewardUsage,
  requestColorTileHint,
  resetApiRefreshStateForTest,
  startColorTileRound,
  submitColorTileGuess,
  submitGameScore,
  syncMyProfile,
} from '../services/api.js';

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === null ? '' : typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

beforeEach(() => {
  resetApiRefreshStateForTest();
});

describe('api client', () => {
  it('builds auth login URL with returnTo', () => {
    const url = buildLoginUrl('https://games.rajchandra.me/daily/');
    expect(url).toBe(
      'https://auth.rajchandra.me/login?returnTo=https%3A%2F%2Fgames.rajchandra.me%2Fdaily%2F'
    );
  });

  it('silently refreshes on 401 TOKEN_EXPIRED / NO_TOKEN and handles refresh failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { error: true, code: 'TOKEN_EXPIRED', message: 'Expired' }))
      .mockResolvedValueOnce(jsonResponse(200, { error: false }))
      .mockResolvedValueOnce(jsonResponse(200, { error: false, data: { id: 'u1' } }));

    const data = await getIdentityMe({ fetchImpl: fetchMock, baseUrl: 'https://api.rajchandra.me' });
    expect(data).toEqual({ id: 'u1' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.rajchandra.me/identity/auth/refresh');
    expect(fetchMock.mock.calls[0][1].credentials).toBe('include');

    // Failed refresh throws ApiError without infinite loop
    const fetchFailRefresh = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { error: true, code: 'NO_TOKEN', message: 'No token' }))
      .mockResolvedValueOnce(jsonResponse(401, { error: true }));
    await expect(
      getMyStats({ fetchImpl: fetchFailRefresh, baseUrl: 'https://api.rajchandra.me' })
    ).rejects.toMatchObject({ status: 401, code: 'NO_TOKEN' });

    // Non-JSON / empty body fallback
    const fetchEmpty = vi.fn().mockResolvedValueOnce(jsonResponse(200, null));
    expect(await apiRequest('ping', { fetchImpl: fetchEmpty, baseUrl: 'https://api.rajchandra.me' })).toBeNull();
  });

  it('NEVER retries on 5xx errors or network failures', async () => {
    const fetch500 = vi.fn().mockResolvedValue(jsonResponse(503, { message: 'Unavailable' }));
    await expect(
      apiRequest('/two-minute-break/daily/today', { fetchImpl: fetch500, baseUrl: 'https://api.rajchandra.me' })
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetch500).toHaveBeenCalledTimes(1);

    const fetchNetErr = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      apiRequest('/two-minute-break/daily/today', { fetchImpl: fetchNetErr, baseUrl: 'https://api.rajchandra.me' })
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
    expect(fetchNetErr).toHaveBeenCalledTimes(1);
  });

  it('calls all 6 color-tile endpoints and logout cleanly', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse(200, { error: false, data: { ok: true } }));
    const opts = { fetchImpl: fetchMock, baseUrl: 'https://api.rajchandra.me' };

    await startColorTileRound({ mode: 'daily', dailyIndex: 2 }, opts);
    await requestColorTileHint('r1', { source: 'rewarded_video' }, opts);
    await claimColorTileReward('r1', { rewardType: 'double_points', provider: 'house_showcase' }, opts);
    await submitColorTileGuess('r1', { tileId: 'tile-1' }, opts);
    await getDailyToday(opts);
    await getMyStats(opts);
    await getGameLeaderboard('snake-zen', opts);
    await getGlobalLeaderboard(opts);
    await getMyProfile(opts);
    await syncMyProfile({ xp: 150 }, opts);
    await getPublicProfile('user/1', opts);
    await submitGameScore('snake-zen', { score: 120, label: '120 pts', won: true, xpEarned: 25 }, opts);
    await reportGameCompletion({ gameId: 'world-cricket-league', mode: 'blitz' }, opts);
    await reportGameCompletion({ gameId: '2048', mode: '' }, opts);
    await reportRewardUsage({ placement: 'prism_revive', provider: 'house_showcase' }, opts);
    await getRewardsVault(opts);
    await claimVideoReward({ rewardType: 'mystery_crate', provider: 'direct_video' }, opts);
    await equipRewardSkin({ skinId: 'brass' }, opts);
    await logoutIdentity(opts);

    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      'https://api.rajchandra.me/two-minute-break/rounds/start',
      'https://api.rajchandra.me/two-minute-break/rounds/r1/hint',
      'https://api.rajchandra.me/two-minute-break/rounds/r1/reward',
      'https://api.rajchandra.me/two-minute-break/rounds/r1/guess',
      'https://api.rajchandra.me/two-minute-break/daily/today',
      'https://api.rajchandra.me/two-minute-break/stats/me',
      'https://api.rajchandra.me/two-minute-break/leaderboards/snake-zen',
      'https://api.rajchandra.me/two-minute-break/leaderboards/global',
      'https://api.rajchandra.me/two-minute-break/profiles/me',
      'https://api.rajchandra.me/two-minute-break/profiles/me/sync',
      'https://api.rajchandra.me/two-minute-break/profiles/user%2F1',
      'https://api.rajchandra.me/two-minute-break/leaderboards/snake-zen/score',
      'https://api.rajchandra.me/two-minute-break/completions',
      'https://api.rajchandra.me/two-minute-break/completions',
      'https://api.rajchandra.me/two-minute-break/reward-usage',
      'https://api.rajchandra.me/two-minute-break/rewards/vault',
      'https://api.rajchandra.me/two-minute-break/rewards/claim',
      'https://api.rajchandra.me/two-minute-break/rewards/equip-skin',
      'https://api.rajchandra.me/identity/auth/logout',
    ]);
    const scoreCall = fetchMock.mock.calls[11][1];
    expect(JSON.parse(scoreCall.body)).toEqual({
      score: 120,
      label: '120 pts',
      won: true,
      xpEarned: 25,
    });
    const completionCall = fetchMock.mock.calls[12][1];
    expect(completionCall.credentials).toBe('include');
    expect(JSON.parse(completionCall.body)).toEqual({
      gameId: 'world-cricket-league',
      mode: 'blitz',
    });
    const completionNoModeCall = fetchMock.mock.calls[13][1];
    expect(JSON.parse(completionNoModeCall.body)).toEqual({
      gameId: '2048',
    });
  });
});
