import { getApiBaseUrl } from './api.js';
import {
  SOFT_BLOCK_ERROR_CODE,
  readSoftBlockState,
  setSoftBlockState,
} from './softBlock.js';

export const PRESENCE_STORAGE_KEY = 'gh_presence_sid';
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 25_000;

let fallbackSessionId = '';

function generateSessionId() {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `gh_${hex}`;
}

export function getPresenceSessionId() {
  try {
    const existing = window.sessionStorage?.getItem(PRESENCE_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9._-]{6,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSessionId();
    window.sessionStorage?.setItem(PRESENCE_STORAGE_KEY, created);
    return created;
  } catch {
    if (!fallbackSessionId) {
      fallbackSessionId = generateSessionId();
    }
    return fallbackSessionId;
  }
}

export function derivePresenceLabel(auth) {
  const user = auth?.user;
  if (!user || typeof user !== 'object') return '';
  const rawName = user.name;
  if (typeof rawName === 'string' && rawName.trim()) {
    return rawName.trim().slice(0, 32);
  }
  if (rawName && typeof rawName === 'object') {
    const joined =
      rawName.fullName ||
      rawName.full_name ||
      [rawName.firstName || rawName.first_name, rawName.lastName || rawName.last_name]
        .filter(Boolean)
        .join(' ');
    if (typeof joined === 'string' && joined.trim()) {
      return joined.trim().slice(0, 32);
    }
  }
  const fallback = user.displayName || user.username || '';
  return typeof fallback === 'string' ? fallback.trim().slice(0, 32) : '';
}

export async function heartbeatGamePresence({
  gameId,
  label = '',
  leave = false,
  fetchImpl = typeof fetch === 'function' ? fetch : null,
} = {}) {
  const safeGameId = String(gameId || '').trim().toLowerCase();
  if (!safeGameId || !fetchImpl || readSoftBlockState()) return null;

  const sessionId = getPresenceSessionId();
  const url = `${getApiBaseUrl()}/two-minute-break/presence/${encodeURIComponent(safeGameId)}`;

  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      credentials: 'include',
      keepalive: Boolean(leave),
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId,
        label: label || undefined,
        leave: Boolean(leave),
      }),
    });
    if (!res?.ok) {
      if (res?.status === 429) {
        const errPayload = await res.json().catch(() => null);
        if (errPayload?.code === SOFT_BLOCK_ERROR_CODE || errPayload?.data?.blocked) {
          setSoftBlockState(errPayload?.data || errPayload);
        }
      }
      return null;
    }
    const payload = await res.json();
    const data = payload?.data;
    if (!data || typeof data.activeCount !== 'number') return null;
    return {
      gameId: data.gameId || safeGameId,
      activeCount: Math.max(0, Math.floor(data.activeCount)),
      players: Array.isArray(data.players) ? data.players : [],
    };
  } catch {
    return null;
  }
}

export function sendPresenceLeaveBeacon(gameId) {
  const safeGameId = String(gameId || '').trim().toLowerCase();
  if (!safeGameId || readSoftBlockState()) return false;

  const sessionId = getPresenceSessionId();
  const url = `${getApiBaseUrl()}/two-minute-break/presence/${encodeURIComponent(safeGameId)}`;
  const body = JSON.stringify({ sessionId, leave: true });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      return navigator.sendBeacon(url, blob);
    }
  } catch {
    // Fallback to keepalive fetch below
  }

  heartbeatGamePresence({ gameId: safeGameId, leave: true });
  return true;
}
