export const DEFAULT_APP_SHARE_URL = 'https://games.rajchandra.me/';
export const DEFAULT_APP_SHARE_TITLE = 'Two Minute Break';
export const DEFAULT_APP_SHARE_TEXT =
  'Twelve free browser games (five in 3D) designed for quick two-minute breaks.';

export function isRunningAsInstalledPwa(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  try {
    if (win.navigator?.standalone === true) return true;
    const match = win.matchMedia;
    if (typeof match === 'function') {
      if (match('(display-mode: standalone)')?.matches) return true;
      if (match('(display-mode: fullscreen)')?.matches) return true;
      if (match('(display-mode: window-controls-overlay)')?.matches) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function isIosDevice(win = typeof window !== 'undefined' ? window : null) {
  const ua = String(win?.navigator?.userAgent || '');
  if (!ua) return false;
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && Number(win?.navigator?.maxTouchPoints) > 1;
}

export function getInstallInstructions(win = typeof window !== 'undefined' ? window : null) {
  if (isIosDevice(win)) {
    return 'Tap the Share icon in Safari, then choose "Add to Home Screen".';
  }
  return 'Open your browser menu and choose "Install app" or "Add to Home Screen".';
}

export function resolveShareUrl(win = typeof window !== 'undefined' ? window : null) {
  try {
    const raw = String(win?.location?.href || '').trim();
    if (!raw) return DEFAULT_APP_SHARE_URL;
    const parsed = new URL(raw);
    parsed.searchParams.delete('pwa_launch');
    parsed.searchParams.delete('agent_bypass');
    return parsed.toString();
  } catch {
    return DEFAULT_APP_SHARE_URL;
  }
}

export async function shareTwoMinuteBreak({
  win = typeof window !== 'undefined' ? window : null,
  nav = win?.navigator || (typeof navigator !== 'undefined' ? navigator : null),
  url = '',
  title = DEFAULT_APP_SHARE_TITLE,
  text = DEFAULT_APP_SHARE_TEXT,
} = {}) {
  const shareUrl = url || resolveShareUrl(win);

  if (typeof nav?.share === 'function') {
    try {
      await nav.share({ title, text, url: shareUrl });
      return { ok: true, method: 'native', url: shareUrl };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { ok: false, cancelled: true, method: 'native', url: shareUrl };
      }
    }
  }

  if (typeof nav?.clipboard?.writeText === 'function') {
    try {
      await nav.clipboard.writeText(shareUrl);
      return { ok: true, method: 'clipboard', url: shareUrl };
    } catch {
      return { ok: false, method: 'clipboard', url: shareUrl };
    }
  }

  return { ok: false, method: 'none', url: shareUrl };
}
