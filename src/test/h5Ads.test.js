import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  H5_AD_TIMEOUT_MS,
  INTER_RUN_COOLDOWN_MS,
  configureH5Ads,
  initH5AdsPlacement,
  isH5AdsEnabled,
  requestH5RewardedVideo,
  requestInterRunBreak,
  requestRewardedHint,
  requestRewardedRevive,
  resetH5AdsStateForTest,
} from '../services/h5Ads.js';
import { startRewardedVideoWaterfall } from '../services/rewardedVideo.js';
import { isSoundMuted, setSoundMuted } from '../services/sound.js';

beforeEach(() => {
  resetH5AdsStateForTest();
});

describe('h5Ads service', () => {
  it('stays disabled when VITE_H5_ADS_ENABLED is not true or adBreak unavailable', async () => {
    expect(isH5AdsEnabled()).toBe(false);
    expect(configureH5Ads()).toBe(false);
    expect((await requestRewardedHint()).reason).toBe('disabled');
    expect((await requestRewardedRevive()).reason).toBe('disabled');
    expect((await requestInterRunBreak()).reason).toBe('disabled');

    expect(isH5AdsEnabled({ VITE_H5_ADS_ENABLED: 'false' })).toBe(false);
    expect(configureH5Ads({ env: { VITE_H5_ADS_ENABLED: 'false' } })).toBe(false);
    expect(await requestRewardedHint({ env: { VITE_H5_ADS_ENABLED: 'false' } })).toEqual({
      supported: false,
      granted: false,
      reason: 'disabled',
    });
    expect(await requestRewardedRevive({ streak: 8, env: { VITE_H5_ADS_ENABLED: 'false' } })).toEqual({
      supported: false,
      granted: false,
      reason: 'disabled',
    });
    expect(await requestInterRunBreak({ env: { VITE_H5_ADS_ENABLED: 'false' } })).toEqual({
      supported: false,
      shown: false,
      reason: 'disabled',
    });

    const enabledEnv = { VITE_H5_ADS_ENABLED: 'true' };
    expect(configureH5Ads({ win: {}, env: enabledEnv })).toBe(false);
    expect(await requestRewardedHint({ win: {}, env: enabledEnv })).toEqual({
      supported: false,
      granted: false,
      reason: 'unavailable',
    });
    expect(await requestRewardedRevive({ streak: 6, win: {}, env: enabledEnv })).toEqual({
      supported: false,
      granted: false,
      reason: 'unavailable',
    });
    expect(await requestInterRunBreak({ win: {}, env: enabledEnv })).toEqual({
      supported: false,
      shown: false,
      reason: 'rewarded_only_policy',
    });
    expect(
      await requestInterRunBreak({
        win: {},
        env: { VITE_H5_ADS_ENABLED: 'true', VITE_INTER_RUN_ADS_ENABLED: 'true' },
      })
    ).toEqual({
      supported: false,
      shown: false,
      reason: 'unavailable',
    });
  });

  it('supports rewarded hint, streak revive (>= 1), dismissal/error paths, and opt-in inter-run cooldown', async () => {
    const env = { VITE_H5_ADS_ENABLED: 'true', VITE_INTER_RUN_ADS_ENABLED: 'true' };
    const win = {
      location: { hostname: 'localhost' },
      navigator: { webdriver: false },
      adConfig: vi.fn(),
      adBreak: vi.fn((cfg) => {
        if (cfg.type === 'reward') {
          cfg.beforeReward(() => {});
          cfg.adViewed();
        } else if (cfg.type === 'next') {
          cfg.adBreakDone({ breakStatus: 'viewed' });
        }
      }),
    };

    expect(configureH5Ads({ sound: 'off', win, env })).toBe(true);
    expect(win.adConfig).toHaveBeenCalledWith({ sound: 'off' });

    expect(await requestRewardedHint({ win, env })).toEqual({
      supported: true,
      granted: true,
      reason: 'viewed',
    });

    expect(await requestRewardedRevive({ streak: 0, win, env })).toEqual({
      supported: true,
      granted: false,
      reason: 'streak_too_low',
    });

    expect(await requestRewardedRevive({ streak: 1, win, env })).toEqual({
      supported: true,
      granted: true,
      reason: 'viewed',
    });

    const b1 = await requestInterRunBreak({ now: 1000, win, env });
    expect(b1.shown).toBe(true);

    const b2 = await requestInterRunBreak({ now: 1000 + 60_000, win, env });
    expect(b2).toEqual({ supported: true, shown: false, reason: 'frequency_capped' });

    const b3 = await requestInterRunBreak({ now: 1000 + INTER_RUN_COOLDOWN_MS, win, env });
    expect(b3.shown).toBe(true);

    // Dismissed / error paths
    const dismissWin = {
      adConfig: () => {
        throw new Error('cfg fail');
      },
      adBreak: (cfg) => {
        cfg.adDismissed?.();
        cfg.adBreakDone?.({ breakStatus: 'dismissed' });
      },
    };
    expect(configureH5Ads({ win: dismissWin, env })).toBe(false);
    expect(await requestRewardedHint({ win: dismissWin, env })).toEqual({
      supported: true,
      granted: false,
      reason: 'dismissed',
    });
    expect(await requestRewardedRevive({ streak: 6, win: dismissWin, env })).toEqual({
      supported: true,
      granted: false,
      reason: 'dismissed',
    });
    expect(await requestInterRunBreak({ now: 999_999, win: dismissWin, env })).toEqual({
      supported: true,
      shown: false,
      reason: 'dismissed',
    });

    const throwWin = {
      adBreak: () => {
        throw new Error('boom');
      },
    };
    expect(await requestRewardedHint({ win: throwWin, env })).toEqual({
      supported: true,
      granted: false,
      reason: 'error',
    });
    expect(await requestRewardedRevive({ streak: 6, win: throwWin, env })).toEqual({
      supported: true,
      granted: false,
      reason: 'error',
    });
    expect(await requestInterRunBreak({ now: 999_999, win: throwWin, env })).toEqual({
      supported: true,
      shown: false,
      reason: 'error',
    });
  });

  it('bootstraps Google H5 Ads script and adBreak/adConfig stubs when enabled', () => {
    document.head.innerHTML = '';
    expect(initH5AdsPlacement({ doc: document, win: window, env: { VITE_H5_ADS_ENABLED: 'false' } })).toBe(false);

    const mockWin = {
      location: { hostname: 'localhost' },
      localStorage: { getItem: () => null },
    };
    expect(initH5AdsPlacement({ doc: document, win: mockWin, env: { VITE_H5_ADS_ENABLED: 'true' } })).toBe(true);
    const script = document.querySelector('script[src*="adsbygoogle.js"]');
    expect(script).toBeTruthy();
    expect(script.getAttribute('data-ad-frequency-hint')).toBe('30s');
    expect(script.getAttribute('data-adbreak-test')).toBe('on');
    expect(typeof mockWin.adBreak).toBe('function');
    expect(typeof mockWin.adConfig).toBe('function');
    mockWin.adBreak({ type: 'reward', name: 'test' });
    expect(mockWin.adsbygoogle.length).toBeGreaterThanOrEqual(2);
    script.dispatchEvent(new Event('load'));
    expect(script.dataset.adScriptState).toBe('loaded');
    script.dispatchEvent(new Event('error'));
    expect(script.dataset.adScriptState).toBe('blocked');

    // Idempotent second call does not inject duplicate script, enriches existing tag, and omits data-adbreak-test on prod
    expect(initH5AdsPlacement({ doc: document, win: mockWin, env: { VITE_H5_ADS_ENABLED: 'true' } })).toBe(true);
    expect(document.querySelectorAll('script[src*="adsbygoogle.js"]')).toHaveLength(1);

    document.head.innerHTML = '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8598751574376549"></script>';
    const prodWin = { location: { hostname: 'games.rajchandra.me' }, localStorage: { getItem: () => null } };
    expect(initH5AdsPlacement({ doc: document, win: prodWin, env: { VITE_H5_ADS_ENABLED: 'true' } })).toBe(true);
    const prodScript = document.querySelector('script[src*="adsbygoogle.js"]');
    expect(prodScript.getAttribute('data-ad-frequency-hint')).toBe('30s');
    expect(prodScript.hasAttribute('data-adbreak-test')).toBe(false);
  });

  it('mutes/restores audio on beforeAd/afterAd, clears timeout on beforeReward, and falls back after 1500ms timeout', async () => {
    const store = new Map();
    const events = [];
    const ls = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
    setSoundMuted(false, { localStorage: ls });

    // 1) beforeAd mutes, afterAd restores, beforeReward cancels safety timeout
    let duringAdMuted = null;
    const rewardWin = {
      location: { hostname: 'games.rajchandra.me' },
      localStorage: ls,
      dispatchEvent: (e) => events.push(e.type),
      adBreak: (cfg) => {
        cfg.beforeReward(() => {
          cfg.beforeAd();
          duringAdMuted = isSoundMuted({ localStorage: ls });
          cfg.adViewed();
          cfg.afterAd();
        });
      },
    };
    const res = await requestH5RewardedVideo({
      placement: 'mystery_crate',
      win: rewardWin,
      env: { VITE_H5_ADS_ENABLED: 'true' },
      timeoutMs: 10,
    });
    expect(res).toEqual({ supported: true, granted: true, reason: 'viewed' });
    expect(duringAdMuted).toBe(true);
    expect(isSoundMuted({ localStorage: ls })).toBe(false);
    expect(events).toEqual(['sb-audio-change', 'ct-ad-pause', 'sb-audio-change', 'ct-ad-resume']);

    // 2) Timeout fallback when adBreak never responds -> waterfall falls through to Tier 4 Showcase
    vi.useFakeTimers();
    const silentWin = {
      location: { hostname: 'games.rajchandra.me', search: '' },
      navigator: { webdriver: false },
      adBreak: vi.fn(),
    };
    const waterfallPromise = startRewardedVideoWaterfall({
      placement: 'mystery_crate',
      openHouseShowcase: async () => ({ granted: true, reason: 'completed' }),
      win: silentWin,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'true' },
    });
    await vi.advanceTimersByTimeAsync(H5_AD_TIMEOUT_MS + 10);
    const waterfallRes = await waterfallPromise;
    expect(waterfallRes).toEqual({ granted: true, provider: 'house_showcase', reason: 'completed' });
    vi.useRealTimers();

    // 3) One timeout does NOT permanently block subsequent adBreak calls in the session
    expect(H5_AD_TIMEOUT_MS).toBe(2500);
    const retryRes = await requestH5RewardedVideo({
      placement: 'rewarded_hint',
      win: rewardWin,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'true' },
      timeoutMs: 10,
    });
    expect(retryRes).toEqual({ supported: true, granted: true, reason: 'viewed' });

    // 4) Pre-blocked adsbygoogle script fast-fails immediately (0ms)
    resetH5AdsStateForTest();
    document.head.innerHTML =
      '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js" data-ad-script-state="blocked"></script>';
    const blockedRes = await requestH5RewardedVideo({
      placement: 'rewarded_hint',
      win: silentWin,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'true' },
    });
    expect(blockedRes).toEqual({ supported: false, granted: false, reason: 'script_blocked' });
    document.head.innerHTML = '';
  });
});
