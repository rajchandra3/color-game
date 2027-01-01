import { isAnalyticsSuppressed, trackEvent } from './analytics.js';
import { reportRewardUsage } from './api.js';
import { requestH5RewardedVideo } from './h5Ads.js';

function emitRewardGranted({ placement, provider, win, doc }) {
  trackEvent('rewarded_video_reward_granted', { placement, provider }, { win, doc });
  if (
    win &&
    typeof win.fetch === 'function' &&
    !isAnalyticsSuppressed({ win, doc })
  ) {
    reportRewardUsage({ placement, provider }, { fetchImpl: win.fetch.bind(win) }).catch(() => {});
  }
}

export const GPT_SCRIPT_SRC = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
export const HOUSE_SHOWCASE_DURATION_SEC = 10;

export function getGamRewardedUnitPath(env = import.meta.env) {
  return String(env?.VITE_GAM_REWARDED_UNIT_PATH || '').trim();
}

export function isGamRewardedConfigured(unitPath = getGamRewardedUnitPath()) {
  return typeof unitPath === 'string' && /^\/\d+\/.+/.test(unitPath.trim());
}

export function getDirectRewardedVideoUrl(env = import.meta.env) {
  return String(env?.VITE_REWARDED_VIDEO_URL || '').trim();
}

export function isDirectRewardedVideoConfigured(url = getDirectRewardedVideoUrl()) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\/.+/.test(trimmed) || /^\/[^/].+/.test(trimmed);
}

export function requestGamRewardedVideo({
  unitPath = getGamRewardedUnitPath(),
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
} = {}) {
  if (!isGamRewardedConfigured(unitPath) || !doc || !win) {
    return Promise.resolve({ supported: false, granted: false, reason: 'not_configured' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };

    try {
      const existing = doc.querySelector?.('script[src*="securepubads.g.doubleclick.net/tag/js/gpt.js"]');
      if (!existing) {
        const s = doc.createElement('script');
        s.src = GPT_SCRIPT_SRC;
        s.async = true;
        s.fetchPriority = 'low';
        s.addEventListener?.('error', () => {
          finish({ supported: true, granted: false, reason: 'script_blocked' });
        });
        (doc.head || doc.body || doc.documentElement)?.appendChild?.(s);
      }

      win.googletag = win.googletag || { cmd: [] };
      win.googletag.cmd = win.googletag.cmd || [];
      win.googletag.cmd.push(() => {
        const gpt = win.googletag;
        const format = gpt?.enums?.OutOfPageFormat?.REWARDED;
        const slot = gpt?.defineOutOfPageSlot?.(unitPath.trim(), format);
        if (!slot) {
          finish({ supported: true, granted: false, reason: 'unsupported' });
          return;
        }
        let granted = false;
        const pubads = gpt.pubads();
        slot.addService(pubads);
        pubads.addEventListener('rewardedSlotReady', (evt) => evt?.makeRewardedVisible?.());
        pubads.addEventListener('rewardedSlotGranted', () => {
          granted = true;
        });
        pubads.addEventListener('rewardedSlotClosed', () => {
          gpt.destroySlots?.([slot]);
          finish({
            supported: true,
            granted,
            reason: granted ? 'viewed' : 'closed',
          });
        });
        gpt.enableServices?.();
        gpt.display?.(slot);
      });
    } catch {
      finish({ supported: true, granted: false, reason: 'error' });
    }
  });
}

/**
 * 4-tier waterfall:
 * 1) Google H5 Games adBreak (when VITE_H5_ADS_ENABLED=true)
 * 2) GAM GPT Rewarded OutOfPage (when VITE_GAM_REWARDED_UNIT_PATH is configured)
 * 3) Direct <video> Sponsor Feed (when VITE_REWARDED_VIDEO_URL is configured)
 * 4) Interactive Multi-Scene Studio Reel Modal (8s countdown + Mystery Crate spinner)
 */
export async function startRewardedVideoWaterfall({
  placement = 'rewarded_hint',
  streak = 0,
  openHouseShowcase,
  openDirectVideo,
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  env = import.meta.env,
} = {}) {
  // Tier 1: Google H5 adBreak
  const h5Res = await requestH5RewardedVideo({ placement, streak, win, doc, env });
  if (h5Res.supported && h5Res.granted) {
    trackEvent('rewarded_video_started', { placement, provider: 'h5_adbreak', streak }, { win, doc });
    emitRewardGranted({ placement, provider: 'h5_adbreak', win, doc });
    return { granted: true, provider: 'h5_adbreak', reason: 'viewed' };
  }
  if (h5Res.supported && h5Res.reason === 'dismissed') {
    trackEvent('rewarded_video_started', { placement, provider: 'h5_adbreak', streak }, { win, doc });
    trackEvent('rewarded_video_dismissed', { placement, provider: 'h5_adbreak' }, { win, doc });
    return { granted: false, provider: 'h5_adbreak', reason: 'dismissed' };
  }

  // Tier 2: GAM GPT Rewarded
  const gamUnit = getGamRewardedUnitPath(env);
  if (isGamRewardedConfigured(gamUnit)) {
    trackEvent('rewarded_video_started', { placement, provider: 'gam_rewarded', streak }, { win, doc });
    const gamRes = await requestGamRewardedVideo({ unitPath: gamUnit, doc, win });
    if (gamRes.granted) {
      emitRewardGranted({ placement, provider: 'gam_rewarded', win, doc });
      return { granted: true, provider: 'gam_rewarded', reason: 'viewed' };
    }
    if (gamRes.reason === 'closed') {
      trackEvent('rewarded_video_dismissed', { placement, provider: 'gam_rewarded' }, { win, doc });
      return { granted: false, provider: 'gam_rewarded', reason: 'dismissed' };
    }
  }

  // Tier 3: Direct <video> Sponsor Feed
  const directVideoUrl = getDirectRewardedVideoUrl(env);
  const directHandler = openDirectVideo || openHouseShowcase;
  if (isDirectRewardedVideoConfigured(directVideoUrl) && typeof directHandler === 'function') {
    trackEvent('rewarded_video_started', { placement, provider: 'direct_video', streak }, { win, doc });
    const directRes = await directHandler({
      placement,
      streak,
      videoUrl: directVideoUrl,
      mode: 'direct_video',
    });
    if (directRes?.granted) {
      emitRewardGranted({ placement, provider: 'direct_video', win, doc });
      return { granted: true, provider: 'direct_video', reason: 'completed' };
    }
    if (directRes?.reason !== 'video_error') {
      trackEvent('rewarded_video_dismissed', { placement, provider: 'direct_video' }, { win, doc });
      return { granted: false, provider: 'direct_video', reason: directRes?.reason || 'dismissed' };
    }
  }

  // Tier 4: Interactive Multi-Scene Studio Reel Modal
  if (typeof openHouseShowcase !== 'function') {
    return { granted: false, provider: 'none', reason: 'no_showcase_handler' };
  }

  trackEvent('rewarded_video_started', { placement, provider: 'house_showcase', streak }, { win, doc });
  const showcaseRes = await openHouseShowcase({ placement, streak, mode: 'house_showcase' });
  if (showcaseRes?.granted) {
    emitRewardGranted({ placement, provider: 'house_showcase', win, doc });
    return { granted: true, provider: 'house_showcase', reason: 'completed' };
  }

  trackEvent('rewarded_video_dismissed', { placement, provider: 'house_showcase' }, { win, doc });
  return { granted: false, provider: 'house_showcase', reason: showcaseRes?.reason || 'dismissed' };
}
