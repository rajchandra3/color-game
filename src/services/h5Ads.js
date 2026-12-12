import { trackEvent } from './analytics.js';

export const INTER_RUN_COOLDOWN_MS = 180_000;
export const REVIVE_MIN_STREAK = 5;

let lastInterRunBreakAt = 0;

export function isH5AdsEnabled(env = import.meta.env) {
  return String(env?.VITE_H5_ADS_ENABLED || '').toLowerCase() === 'true';
}

export function hasAdBreakApi(win = typeof window !== 'undefined' ? window : null) {
  return typeof win?.adBreak === 'function';
}

export function configureH5Ads({
  sound = 'on',
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  if (!isH5AdsEnabled(env)) return false;
  if (typeof win?.adConfig !== 'function') return false;
  try {
    win.adConfig({ sound: sound === 'off' ? 'off' : 'on' });
    return true;
  } catch {
    return false;
  }
}

export function requestRewardedHint({
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  if (!isH5AdsEnabled(env)) {
    return Promise.resolve({ supported: false, granted: false, reason: 'disabled' });
  }
  if (!hasAdBreakApi(win)) {
    return Promise.resolve({ supported: false, granted: false, reason: 'unavailable' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };

    try {
      win.adBreak({
        type: 'reward',
        name: 'color_tile_rewarded_hint',
        beforeReward: (showAdFn) => {
          trackEvent('h5_ad_offer', { placement: 'rewarded_hint' }, { win });
          showAdFn();
        },
        adViewed: () => {
          trackEvent('h5_ad_rewarded', { placement: 'rewarded_hint' }, { win });
          finish({ supported: true, granted: true, reason: 'viewed' });
        },
        adDismissed: () => {
          finish({ supported: true, granted: false, reason: 'dismissed' });
        },
        adBreakDone: (placementInfo) => {
          finish({
            supported: true,
            granted: false,
            reason: placementInfo?.breakStatus || 'done',
          });
        },
      });
    } catch {
      finish({ supported: true, granted: false, reason: 'error' });
    }
  });
}

export function requestRewardedRevive({
  streak = 0,
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  if (!isH5AdsEnabled(env)) {
    return Promise.resolve({ supported: false, granted: false, reason: 'disabled' });
  }
  if (streak < REVIVE_MIN_STREAK) {
    return Promise.resolve({ supported: true, granted: false, reason: 'streak_too_low' });
  }
  if (!hasAdBreakApi(win)) {
    return Promise.resolve({ supported: false, granted: false, reason: 'unavailable' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };

    try {
      win.adBreak({
        type: 'reward',
        name: 'color_tile_streak_revive',
        beforeReward: (showAdFn) => {
          trackEvent('h5_ad_offer', { placement: 'streak_revive', streak }, { win });
          showAdFn();
        },
        adViewed: () => {
          trackEvent('h5_ad_rewarded', { placement: 'streak_revive', streak }, { win });
          finish({ supported: true, granted: true, reason: 'viewed' });
        },
        adDismissed: () => {
          finish({ supported: true, granted: false, reason: 'dismissed' });
        },
        adBreakDone: (placementInfo) => {
          finish({
            supported: true,
            granted: false,
            reason: placementInfo?.breakStatus || 'done',
          });
        },
      });
    } catch {
      finish({ supported: true, granted: false, reason: 'error' });
    }
  });
}

export function requestInterRunBreak({
  now = Date.now(),
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  if (!isH5AdsEnabled(env)) {
    return Promise.resolve({ supported: false, shown: false, reason: 'disabled' });
  }
  if (!hasAdBreakApi(win)) {
    return Promise.resolve({ supported: false, shown: false, reason: 'unavailable' });
  }
  if (lastInterRunBreakAt > 0 && now - lastInterRunBreakAt < INTER_RUN_COOLDOWN_MS) {
    return Promise.resolve({ supported: true, shown: false, reason: 'frequency_capped' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };

    try {
      win.adBreak({
        type: 'next',
        name: 'color_tile_inter_run',
        adBreakDone: (placementInfo) => {
          const shown = placementInfo?.breakStatus === 'viewed';
          if (shown) {
            lastInterRunBreakAt = now;
            trackEvent('h5_ad_interstitial', { placement: 'inter_run' }, { win });
          }
          finish({
            supported: true,
            shown,
            reason: placementInfo?.breakStatus || 'done',
          });
        },
      });
    } catch {
      finish({ supported: true, shown: false, reason: 'error' });
    }
  });
}

export function resetH5AdsStateForTest() {
  lastInterRunBreakAt = 0;
}
