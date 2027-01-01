import {
  SOFT_BLOCK_ERROR_CODE,
  readSoftBlockState,
  setSoftBlockState,
} from './softBlock.js';

export const DEFAULT_API_URL = 'https://api.rajchandra.me';
export const AUTH_LOGIN_URL = 'https://auth.rajchandra.me/login';

let inflightRefresh = null;

export function getApiBaseUrl() {
  return (import.meta.env?.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
}

export function buildLoginUrl(returnTo = typeof window !== 'undefined' ? window.location.href : 'https://games.rajchandra.me/') {
  const url = new URL(AUTH_LOGIN_URL);
  url.searchParams.set('returnTo', returnTo);
  return url.toString();
}

export function buildSignupUrl(returnTo = typeof window !== 'undefined' ? window.location.href : 'https://games.rajchandra.me/') {
  const url = new URL(AUTH_LOGIN_URL);
  url.searchParams.set('mode', 'signup');
  url.searchParams.set('returnTo', returnTo);
  return url.toString();
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function parseJsonSafe(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function shouldAttemptSilentRefresh(status, body) {
  if (status !== 401) return false;
  const code = String(body?.code || body?.errorCode || body?.message || '').toUpperCase();
  if (!code) return true;
  return code.includes('TOKEN_EXPIRED') || code.includes('NO_TOKEN') || code === 'UNAUTHORIZED';
}

export async function refreshSession({ fetchImpl = fetch, baseUrl = getApiBaseUrl() } = {}) {
  if (!inflightRefresh) {
    inflightRefresh = (async () => {
      try {
        const res = await fetchImpl(`${baseUrl}/identity/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        inflightRefresh = null;
      }
    })();
  }
  return inflightRefresh;
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    signal,
    retryOn401 = true,
    fetchImpl = fetch,
    baseUrl = getApiBaseUrl(),
  } = {}
) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const upperMethod = String(method || 'GET').toUpperCase();
  if (
    upperMethod !== 'GET' &&
    (normalizedPath.startsWith('/two-minute-break/') || normalizedPath.startsWith('/color-tile/'))
  ) {
    const activeBlock = readSoftBlockState();
    if (activeBlock) {
      throw new ApiError(activeBlock.message, {
        status: 429,
        code: SOFT_BLOCK_ERROR_CODE,
        data: activeBlock,
      });
    }
  }

  const url = `${baseUrl}${normalizedPath}`;
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetchImpl(url, {
      method,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    // NEVER retry on network errors
    throw new ApiError(err?.message || 'Network error', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  const parsed = await parseJsonSafe(res);

  // Silent 401 refresh ONLY on 401 TOKEN_EXPIRED / NO_TOKEN — never on 5xx
  if (res.status === 401 && retryOn401 && shouldAttemptSilentRefresh(res.status, parsed)) {
    const refreshed = await refreshSession({ fetchImpl, baseUrl });
    if (refreshed) {
      return apiRequest(path, {
        method,
        body,
        signal,
        retryOn401: false,
        fetchImpl,
        baseUrl,
      });
    }
  }

  if (!res.ok || parsed?.error === true) {
    const errCode = parsed?.code || parsed?.errorCode || `HTTP_${res.status}`;
    if (
      res.status === 429 &&
      (errCode === SOFT_BLOCK_ERROR_CODE || parsed?.data?.blocked)
    ) {
      setSoftBlockState(parsed?.data || parsed);
    }
    throw new ApiError(
      parsed?.message || `Request failed with status ${res.status}`,
      {
        status: res.status,
        code: errCode,
        data: parsed,
      }
    );
  }

  return parsed?.data !== undefined ? parsed.data : parsed;
}

export function getIdentityMe(opts = {}) {
  return apiRequest('/identity/auth/me', opts);
}

export function logoutIdentity(opts = {}) {
  return apiRequest('/identity/auth/logout', { method: 'POST', retryOn401: false, ...opts });
}

export function startColorTileRound({ mode = 'classic', difficulty, dailyIndex }, opts = {}) {
  const payload = { mode };
  if (difficulty) payload.difficulty = difficulty;
  if (typeof dailyIndex === 'number') payload.dailyIndex = dailyIndex;
  return apiRequest('/two-minute-break/rounds/start', {
    method: 'POST',
    body: payload,
    ...opts,
  });
}

export function requestColorTileHint(roundId, { source = 'free' } = {}, opts = {}) {
  return apiRequest(`/two-minute-break/rounds/${encodeURIComponent(roundId)}/hint`, {
    method: 'POST',
    body: { source },
    ...opts,
  });
}

export function claimColorTileReward(roundId, { rewardType, provider = 'house_showcase' } = {}, opts = {}) {
  return apiRequest(`/two-minute-break/rounds/${encodeURIComponent(roundId)}/reward`, {
    method: 'POST',
    body: { rewardType, provider },
    ...opts,
  });
}

export function submitColorTileGuess(roundId, { tileId }, opts = {}) {
  return apiRequest(`/two-minute-break/rounds/${encodeURIComponent(roundId)}/guess`, {
    method: 'POST',
    body: { tileId },
    ...opts,
  });
}

export function getDailyToday(opts = {}) {
  return apiRequest('/two-minute-break/daily/today', opts);
}

export function getMyStats(opts = {}) {
  return apiRequest('/two-minute-break/stats/me', opts);
}

export function getGlobalLeaderboard(opts = {}) {
  return apiRequest('/two-minute-break/leaderboards/global', opts);
}

export function getMyProfile(opts = {}) {
  return apiRequest('/two-minute-break/profiles/me', opts);
}

export function syncMyProfile(payload = {}, opts = {}) {
  return apiRequest('/two-minute-break/profiles/me/sync', {
    method: 'POST',
    body: payload,
    ...opts,
  });
}

export function getPublicProfile(userId, opts = {}) {
  return apiRequest(`/two-minute-break/profiles/${encodeURIComponent(userId)}`, opts);
}

export function getGameLeaderboard(gameId, opts = {}) {
  return apiRequest(`/two-minute-break/leaderboards/${encodeURIComponent(gameId)}`, opts);
}

export function submitGameScore(gameId, { score, label = null, won, xpEarned } = {}, opts = {}) {
  const body = { score };
  if (label) body.label = label;
  if (typeof won === 'boolean') body.won = won;
  if (typeof xpEarned === 'number' && Number.isFinite(xpEarned)) body.xpEarned = xpEarned;
  return apiRequest(`/two-minute-break/leaderboards/${encodeURIComponent(gameId)}/score`, {
    method: 'POST',
    body,
    ...opts,
  });
}

export function reportGameCompletion({ gameId, mode = 'standard' } = {}, opts = {}) {
  const body = { gameId };
  if (mode) body.mode = mode;
  return apiRequest('/two-minute-break/completions', {
    method: 'POST',
    body,
    retryOn401: false,
    ...opts,
  });
}

export function reportRewardUsage({ placement, provider = 'house_showcase' } = {}, opts = {}) {
  const body = { placement };
  if (provider) body.provider = provider;
  return apiRequest('/two-minute-break/reward-usage', {
    method: 'POST',
    body,
    retryOn401: false,
    ...opts,
  });
}

export function getRewardsVault(opts = {}) {
  return apiRequest('/two-minute-break/rewards/vault', opts);
}

export function claimVideoReward({ rewardType, provider = 'house_showcase' } = {}, opts = {}) {
  return apiRequest('/two-minute-break/rewards/claim', {
    method: 'POST',
    body: { rewardType, provider },
    ...opts,
  });
}

export function equipRewardSkin({ skinId }, opts = {}) {
  return apiRequest('/two-minute-break/rewards/equip-skin', {
    method: 'POST',
    body: { skinId },
    ...opts,
  });
}

export function getAccessStatus(opts = {}) {
  return apiRequest('/two-minute-break/access/status', opts);
}

export function resetApiRefreshStateForTest() {
  inflightRefresh = null;
}

export function isForbiddenRoundError(err) {
  return err?.status === 403 || err?.code === 'ROUND_FORBIDDEN';
}
