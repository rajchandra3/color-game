import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  INTER_RUN_COOLDOWN_MS,
  configureH5Ads,
  initH5AdsPlacement,
  isH5AdsEnabled,
  requestInterRunBreak,
  requestRewardedHint,
  requestRewardedRevive,
  resetH5AdsStateForTest,
} from '../services/h5Ads.js';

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
      reason: 'unavailable',
    });
  });

  it('supports rewarded hint, streak revive (>= 5), dismissal/error paths, and 180s inter-run cooldown', async () => {
    const env = { VITE_H5_ADS_ENABLED: 'true' };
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

    expect(await requestRewardedRevive({ streak: 2, win, env })).toEqual({
      supported: true,
      granted: false,
      reason: 'streak_too_low',
    });

    expect(await requestRewardedRevive({ streak: 3, win, env })).toEqual({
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

    // Idempotent second call does not inject duplicate script
    expect(initH5AdsPlacement({ doc: document, win: mockWin, env: { VITE_H5_ADS_ENABLED: 'true' } })).toBe(true);
    expect(document.querySelectorAll('script[src*="adsbygoogle.js"]')).toHaveLength(1);
  });
});
