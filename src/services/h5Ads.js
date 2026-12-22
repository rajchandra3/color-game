import { trackEvent } from './analytics.js';
import { isSoundMuted, setSoundMuted } from './sound.js';

export const INTER_RUN_COOLDOWN_MS = 180_000;
export const REVIVE_MIN_STREAK = 1;
export const H5_AD_TIMEOUT_MS = 2500;
export const H5_ADS_SCRIPT_SRC =
  'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8598751574376549';
const PROD_HOST = 'games.rajchandra.me';

let lastInterRunBreakAt = 0;

function createAdAudioHandlers(win) {
  let wasMuted = false;
  const emit = (name) => {
    try {
      if (typeof win?.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        win.dispatchEvent(new CustomEvent(name));
      }
    } catch {
      // Ignore event dispatch issues on mock windows
    }
  };
  return {
    beforeAd: () => {
      wasMuted = isSoundMuted(win);
      if (!wasMuted) {
        setSoundMuted(true, win);
      }
      emit('ct-ad-pause');
    },
    afterAd: () => {
      setSoundMuted(wasMuted, win);
      emit('ct-ad-resume');
    },
  };
}

export function isH5AdsEnabled(env = import.meta.env) {
  return String(env?.VITE_H5_ADS_ENABLED || '').toLowerCase() === 'true';
}

export function hasAdBreakApi(win = typeof window !== 'undefined' ? window : null) {
  return typeof win?.adBreak === 'function';
}

export function initH5AdsPlacement({
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  if (!isH5AdsEnabled(env) || !doc || !win) return false;

  try {
    win.adsbygoogle = win.adsbygoogle || [];
    if (typeof win.adBreak !== 'function') {
      win.adBreak = (o) => {
        win.adsbygoogle.push(o);
      };
    }
    if (typeof win.adConfig !== 'function') {
      win.adConfig = (o) => {
        win.adsbygoogle.push(o);
      };
    }

    const existing = doc.querySelector?.('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
    const script = existing || doc.createElement('script');
    if (!existing) {
      script.async = true;
      script.src = H5_ADS_SCRIPT_SRC;
      script.crossOrigin = 'anonymous';
      script.addEventListener?.('load', () => {
        if (script.dataset) script.dataset.adScriptState = 'loaded';
      });
      script.addEventListener?.('error', () => {
        if (script.dataset) script.dataset.adScriptState = 'blocked';
      });
    }
    script.setAttribute('data-ad-frequency-hint', '30s');
    const host = String(win.location?.hostname || '');
    if (host && host !== PROD_HOST) {
      script.setAttribute('data-adbreak-test', 'on');
    }
    if (!existing) {
      (doc.head || doc.body || doc.documentElement)?.appendChild?.(script);
    }

    win.adConfig({
      sound: isSoundMuted(win) ? 'off' : 'on',
      preloadAdBreaks: 'on',
    });
    return true;
  } catch {
    return false;
  }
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

export function requestH5RewardedVideo({
  placement = 'rewarded_hint',
  streak = 0,
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  env = import.meta.env,
  timeoutMs = H5_AD_TIMEOUT_MS,
} = {}) {
  if (!isH5AdsEnabled(env)) {
    return Promise.resolve({ supported: false, granted: false, reason: 'disabled' });
  }
  if (placement === 'streak_revive' && streak < REVIVE_MIN_STREAK) {
    return Promise.resolve({ supported: true, granted: false, reason: 'streak_too_low' });
  }
  const scriptEl = doc?.querySelector?.('script[src*="adsbygoogle.js"]');
  if (scriptEl?.dataset?.adScriptState === 'blocked') {
    return Promise.resolve({ supported: false, granted: false, reason: 'script_blocked' });
  }
  if (!hasAdBreakApi(win)) {
    return Promise.resolve({ supported: false, granted: false, reason: 'unavailable' });
  }

  return new Promise((resolve) => {
    let settled = false;
    let timeoutId = null;
    const clearSafetyTimeout = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearSafetyTimeout();
      resolve(payload);
    };

    if (timeoutMs > 0) {
      timeoutId = setTimeout(() => {
        finish({ supported: false, granted: false, reason: 'timeout' });
      }, timeoutMs);
    }

    const audioHandlers = createAdAudioHandlers(win);

    try {
      win.adBreak({
        type: 'reward',
        name: `color_tile_${placement}`,
        beforeAd: audioHandlers.beforeAd,
        afterAd: audioHandlers.afterAd,
        beforeReward: (showAdFn) => {
          clearSafetyTimeout();
          trackEvent('h5_ad_offer', { placement, streak }, { win });
          showAdFn();
        },
        adViewed: () => {
          trackEvent('h5_ad_rewarded', { placement, streak }, { win });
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

export function requestRewardedHint({
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  return requestH5RewardedVideo({ placement: 'rewarded_hint', win, env });
}

export function requestRewardedRevive({
  streak = 0,
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  return requestH5RewardedVideo({ placement: 'streak_revive', streak, win, env });
}

export function isInterRunAdsEnabled(env = import.meta.env) {
  return (
    isH5AdsEnabled(env) &&
    String(env?.VITE_INTER_RUN_ADS_ENABLED || '').toLowerCase() === 'true'
  );
}

export function requestInterRunBreak({
  now = Date.now(),
  win = typeof window !== 'undefined' ? window : null,
  env = import.meta.env,
} = {}) {
  if (!isH5AdsEnabled(env)) {
    return Promise.resolve({ supported: false, shown: false, reason: 'disabled' });
  }
  if (!isInterRunAdsEnabled(env)) {
    return Promise.resolve({ supported: false, shown: false, reason: 'rewarded_only_policy' });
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

    const audioHandlers = createAdAudioHandlers(win);

    try {
      win.adBreak({
        type: 'next',
        name: 'color_tile_inter_run',
        beforeAd: audioHandlers.beforeAd,
        afterAd: audioHandlers.afterAd,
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
