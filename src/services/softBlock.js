export const SOFT_BLOCK_STORAGE_KEY = 'gaming_hub_soft_block_v1';
export const GAMING_HUB_SOFT_BLOCK_EVENT = 'gaming-hub:soft-block-change';
export const SOFT_BLOCK_ERROR_CODE = 'GAMING_HUB_SOFT_BLOCKED';

const DEFAULT_BLOCK_DURATION_MS = 86400 * 1000;
const DEFAULT_BLOCK_MESSAGE =
  'Play is paused for 24 hours due to unusual activity.';

function getSafeWindow(win) {
  if (win) return win;
  return typeof window !== 'undefined' ? window : null;
}

function getNowMs(now) {
  if (now instanceof Date) return now.getTime();
  if (typeof now === 'number' && Number.isFinite(now)) return now;
  const parsed = now ? Date.parse(now) : NaN;
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function dispatchSoftBlockEvent(win, detail) {
  const CustomEvt =
    win?.CustomEvent || (typeof CustomEvent === 'function' ? CustomEvent : null);
  if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvt === 'function') {
    win.dispatchEvent(new CustomEvt(GAMING_HUB_SOFT_BLOCK_EVENT, { detail }));
  }
}

export function clearSoftBlockState(win = getSafeWindow()) {
  const targetWin = getSafeWindow(win);
  try {
    targetWin?.localStorage?.removeItem(SOFT_BLOCK_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
  dispatchSoftBlockEvent(targetWin, null);
}

export function readSoftBlockState(win = getSafeWindow(), now = new Date()) {
  const targetWin = getSafeWindow(win);
  if (!targetWin) return null;
  try {
    const raw = targetWin.localStorage?.getItem(SOFT_BLOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.blocked || !parsed.expiresAt) {
      return null;
    }
    const nowMs = getNowMs(now);
    const expiresMs = Date.parse(parsed.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
      targetWin.localStorage?.removeItem(SOFT_BLOCK_STORAGE_KEY);
      return null;
    }
    const retryAfterSeconds = Math.max(1, Math.ceil((expiresMs - nowMs) / 1000));
    return {
      blocked: true,
      reason: typeof parsed.reason === 'string' && parsed.reason ? parsed.reason : 'rate_abuse',
      message:
        typeof parsed.message === 'string' && parsed.message
          ? parsed.message
          : DEFAULT_BLOCK_MESSAGE,
      expiresAt: new Date(expiresMs).toISOString(),
      retryAfterSeconds,
    };
  } catch {
    return null;
  }
}

export function setSoftBlockState(payload = {}, win = getSafeWindow(), now = new Date()) {
  const targetWin = getSafeWindow(win);
  const nowMs = getNowMs(now);
  const parsedExpiresMs = payload?.expiresAt ? Date.parse(payload.expiresAt) : NaN;
  const retryMs =
    Number.isFinite(Number(payload?.retryAfterSeconds)) && Number(payload.retryAfterSeconds) > 0
      ? Number(payload.retryAfterSeconds) * 1000
      : DEFAULT_BLOCK_DURATION_MS;
  const expiresMs =
    Number.isFinite(parsedExpiresMs) && parsedExpiresMs > nowMs
      ? parsedExpiresMs
      : nowMs + retryMs;

  const record = {
    blocked: true,
    reason: typeof payload?.reason === 'string' && payload.reason ? payload.reason : 'rate_abuse',
    message:
      typeof payload?.message === 'string' && payload.message
        ? payload.message
        : DEFAULT_BLOCK_MESSAGE,
    expiresAt: new Date(expiresMs).toISOString(),
    retryAfterSeconds: Math.max(1, Math.ceil((expiresMs - nowMs) / 1000)),
  };

  try {
    targetWin?.localStorage?.setItem(SOFT_BLOCK_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
  dispatchSoftBlockEvent(targetWin, record);
  return record;
}

export function isSoftBlockApiError(err) {
  if (!err || typeof err !== 'object') return false;
  if (err.code === SOFT_BLOCK_ERROR_CODE) return true;
  if (err.data?.code === SOFT_BLOCK_ERROR_CODE) return true;
  return err.status === 429 && Boolean(err.data?.data?.blocked || err.data?.blocked);
}

export function formatRemainingCooldown(remainingSeconds) {
  const safeSec = Math.max(0, Math.floor(Number(remainingSeconds) || 0));
  if (safeSec < 60) return '< 1m';
  const totalMinutes = Math.ceil(safeSec / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${minutes}m`;
}
