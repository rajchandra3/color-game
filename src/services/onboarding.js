export const ONBOARDING_STORAGE_KEY = 'color_tile_onboarding_seen_v1';
export const AUTO_OPEN_ROUTES = new Set(['classic', 'daily', 'blitz']);

export function hasSeenOnboarding(win = typeof window !== 'undefined' ? window : null) {
  try {
    return win?.localStorage?.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingSeen(win = typeof window !== 'undefined' ? window : null) {
  try {
    win?.localStorage?.setItem(ONBOARDING_STORAGE_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function resetOnboardingSeen(win = typeof window !== 'undefined' ? window : null) {
  try {
    win?.localStorage?.removeItem(ONBOARDING_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function shouldAutoShowOnboarding({
  routeKey = 'classic',
  search = typeof window !== 'undefined' ? window.location?.search || '' : '',
  win = typeof window !== 'undefined' ? window : null,
} = {}) {
  if (!AUTO_OPEN_ROUTES.has(routeKey)) return false;
  if (/\/play\/?$/i.test(String(win?.location?.pathname || ''))) return false;
  try {
    const params = new URLSearchParams(search || '');
    if (params.get('focus') === '1' || params.get('play') === '1') return false;
  } catch {
    // Ignore malformed query string
  }
  return !hasSeenOnboarding(win);
}
