import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_GA_MEASUREMENT_ID,
  applyAnalyticsUser,
  detectDisplayMode,
  hashUserId,
  initAnalytics,
  isAnalyticsInitialized,
  isAnalyticsSuppressed,
  resetAnalyticsForTest,
  sanitizeParams,
  startSessionMilestones,
  toGa4EventName,
  toSnakeCase,
  trackCgpaFunnelEngaged,
  trackCgpaFunnelFirstRound,
  trackEvent,
  trackPromotionSelected,
  trackPromotionViewed,
} from '../services/analytics.js';

function createMockEnv({
  hostname = 'color-tile.rajchandra.me',
  search = '',
  pathname = '/',
  hash = '',
  webdriver = false,
  cookie = '',
  referrer = '',
  standalone = false,
  displayModes = {},
  subtle = globalThis.crypto?.subtle,
} = {}) {
  const storage = new Map();
  const replaced = [];
  const headChildren = [];

  const win = {
    location: { hostname, search, pathname, hash },
    navigator: { webdriver, standalone },
    dataLayer: [],
    sessionStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    history: {
      replaceState: (_s, _t, url) => replaced.push(url),
    },
    matchMedia: (q) => ({ matches: Boolean(displayModes[q]) }),
    crypto: subtle ? { subtle } : null,
  };

  const doc = {
    cookie,
    referrer,
    head: {
      appendChild: (el) => headChildren.push(el),
    },
    querySelector: (sel) => headChildren.find((el) => sel.includes(el.src)) || null,
    createElement: (tag) => ({ tagName: tag.toUpperCase() }),
  };

  return { win, doc, storage, replaced, headChildren };
}

beforeEach(() => {
  resetAnalyticsForTest();
});

describe('analytics service', () => {
  it('suppresses tracking on localhost, workers.dev, webdriver, agent_bypass, optout cookie, and test users', () => {
    expect(isAnalyticsSuppressed(createMockEnv({ hostname: 'localhost' }))).toBe(true);
    expect(isAnalyticsSuppressed(createMockEnv({ hostname: '127.0.0.1' }))).toBe(true);
    expect(isAnalyticsSuppressed(createMockEnv({ hostname: 'color-tile.rajchandra.workers.dev' }))).toBe(true);
    expect(isAnalyticsSuppressed(createMockEnv({ webdriver: true }))).toBe(true);
    expect(isAnalyticsSuppressed(createMockEnv({ search: '?agent_bypass=true' }))).toBe(true);
    expect(isAnalyticsSuppressed(createMockEnv({ cookie: 'foo=1; rc_analytics_optout=1' }))).toBe(true);
    expect(
      isAnalyticsSuppressed({
        ...createMockEnv(),
        user: { email: 'agent-test@rajchandra.me' },
      })
    ).toBe(true);
    expect(
      isAnalyticsSuppressed({
        ...createMockEnv(),
        user: { email: 'qa@example.com' },
      })
    ).toBe(true);
    expect(isAnalyticsSuppressed({ win: null })).toBe(true);
  });

  it('allows ?ga_debug=1 on non-prod host with debug_mode and traffic_type internal', () => {
    const { win, doc, headChildren } = createMockEnv({
      hostname: 'localhost',
      search: '?ga_debug=1',
    });
    const res = initAnalytics({ contentGroup: 'color_tile_classic', win, doc });
    expect(res.suppressed).toBe(false);
    expect(isAnalyticsInitialized()).toBe(true);
    expect(headChildren).toHaveLength(1);
    expect(headChildren[0].src).toContain(DEFAULT_GA_MEASUREMENT_ID);

    const configCall = win.dataLayer.find((args) => args[0] === 'config');
    expect(configCall[2]).toEqual({
      content_group: 'color_tile_classic',
      debug_mode: true,
      traffic_type: 'internal',
    });
  });

  it('reads and strips ?pwa_launch= into sessionStorage and persists across navigation', () => {
    const env1 = createMockEnv({
      search: '?pwa_launch=homescreen',
      pathname: '/',
      standalone: true,
    });
    const res1 = initAnalytics({ contentGroup: 'color_tile_classic', win: env1.win, doc: env1.doc });
    expect(res1.launchSource).toBe('homescreen');
    expect(env1.replaced).toEqual(['/']);

    // Second navigation reads cached sessionStorage launch source
    env1.win.location.search = '';
    const res2 = initAnalytics({ contentGroup: 'color_tile_daily', win: env1.win, doc: env1.doc });
    expect(res2.launchSource).toBe('homescreen');

    const { win, doc, storage, replaced } = createMockEnv({
      search: '?pwa_launch=shortcut_daily&foo=bar',
      pathname: '/daily/',
      displayModes: { '(display-mode: standalone)': true },
    });

    const res = initAnalytics({ contentGroup: 'color_tile_daily', appVersion: '2.0.0', win, doc });
    expect(res.suppressed).toBe(false);
    expect(res.displayMode).toBe('pwa_standalone');
    expect(res.isPwa).toBe(true);
    expect(res.launchSource).toBe('shortcut');
    expect(storage.get('color_tile_launch_source')).toBe('shortcut');
    expect(storage.get('color_tile_launch_shortcut')).toBe('daily');
    expect(replaced).toEqual(['/daily/?foo=bar']);

    const commands = win.dataLayer.map((args) => args[0]);
    expect(commands.indexOf('set')).toBeLessThan(commands.indexOf('config'));

    const setCall = win.dataLayer.find((args) => args[0] === 'set');
    expect(setCall[1]).toEqual({
      app_surface: 'app',
      display_mode: 'pwa_standalone',
      is_pwa: true,
      launch_source: 'shortcut',
      content_group: 'color_tile_daily',
      app_version: '2.0.0',
    });
  });

  it('detects all PWA display modes accurately', () => {
    const env1 = createMockEnv({ referrer: 'android-app://com.color.tile' });
    expect(detectDisplayMode(env1.win, env1.doc)).toBe('twa');

    const env2 = createMockEnv({ displayModes: { '(display-mode: window-controls-overlay)': true } });
    expect(detectDisplayMode(env2.win, env2.doc)).toBe('pwa_wco');

    const env3 = createMockEnv({ displayModes: { '(display-mode: minimal-ui)': true } });
    expect(detectDisplayMode(env3.win, env3.doc)).toBe('pwa_minimal_ui');

    const env4 = createMockEnv();
    expect(detectDisplayMode(env4.win, env4.doc)).toBe('browser');
  });

  it('sanitizes snake_case keys <= 40 chars, <= 25 params, <= 100 char values, and strips PII', () => {
    expect(toSnakeCase('roundWonWithVeryLongCamelCaseNameExceedingFortyCharacters')).toHaveLength(40);
    expect(toGa4EventName('123start')).toBe('e_123start');
    expect(toGa4EventName('___')).toBe('');

    const big = {
      email: 'secret@rajchandra.me',
      fullName: 'Secret Name',
      safeString: 'x'.repeat(150),
      leakedMail: 'user@gmail.com',
      flag: true,
      items: [{ itemId: 'p1', email: 'bad@x.com', count: 1, active: false }],
    };
    for (let i = 0; i < 30; i += 1) {
      big[`metric_${i}`] = i;
    }

    const clean = sanitizeParams(big);
    expect(clean.email).toBeUndefined();
    expect(clean.full_name).toBeUndefined();
    expect(clean.leaked_mail).toBeUndefined();
    expect(clean.safe_string).toHaveLength(100);
    expect(clean.flag).toBe(true);
    expect(clean.items[0].email).toBeUndefined();
    expect(clean.items[0].active).toBe(false);
    expect(Object.keys(clean).length).toBeLessThanOrEqual(25);
  });

  it('hashes opaque user_id with SHA-256 or deterministic fallback and never transmits email', async () => {
    const { win, doc } = createMockEnv();
    win.gtag = vi.fn();
    initAnalytics({ win, doc });

    const hashed = await hashUserId('user_abc_123', win);
    expect(hashed).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashUserId('', win)).toBe('');

    const res = await applyAnalyticsUser({ _id: 'user_abc_123', email: 'real@gmail.com' }, { win, doc });
    expect(res.suppressed).toBe(false);
    expect(res.userId).toBe(hashed);

    const noUser = await applyAnalyticsUser(null, { win, doc });
    expect(noUser).toEqual({ suppressed: false, userId: '' });

    const blocked = await applyAnalyticsUser({ id: 'agent-1', email: 'agent-test@rajchandra.me' }, { win, doc });
    expect(blocked.suppressed).toBe(true);

    // Fallback hash when subtle is unavailable
    const envNoSubtle = createMockEnv({ subtle: { digest: () => Promise.reject(new Error('no subtle')) } });
    const fallbackHash = await hashUserId('user_fallback', envNoSubtle.win);
    expect(fallbackHash).toMatch(/^h_[0-9a-f]{8}$/);
  });

  it('tracks domain and promotion events when active and skips when suppressed', () => {
    const { win, doc } = createMockEnv();
    initAnalytics({ win, doc });

    expect(trackEvent('round_won', { mode: 'classic', score: 100 }, { win, doc })).toBe(true);
    expect(trackEvent('', {}, { win, doc })).toBe(false);
    expect(
      trackPromotionViewed({ id: 'promo-day20', title: 'Day20' }, { route: 'classic' }, { win, doc })
    ).toBe(true);
    expect(
      trackPromotionSelected({ id: 'promo-day20', title: 'Day20' }, { route: 'classic' }, { win, doc })
    ).toBe(true);
    expect(trackPromotionViewed(null, {}, { win, doc })).toBe(false);
    expect(trackPromotionSelected(null, {}, { win, doc })).toBe(false);

    const localEnv = createMockEnv({ hostname: 'localhost' });
    expect(initAnalytics({ win: localEnv.win, doc: localEnv.doc }).suppressed).toBe(true);
    expect(trackEvent('round_won', {}, { win: localEnv.win, doc: localEnv.doc })).toBe(false);
  });

  it('tracks CGPA Calculator funnel attribution and session milestones', () => {
    vi.useFakeTimers();
    const { win, doc } = createMockEnv({
      search: '?utm_source=cgpa-calculator&utm_medium=funnel_sidebar&ref_uni=vit',
    });
    win.setTimeout = window.setTimeout.bind(window);
    win.clearTimeout = window.clearTimeout.bind(window);

    initAnalytics({ contentGroup: 'color_tile_daily', win, doc });
    expect(trackCgpaFunnelFirstRound({ mode: 'daily' }, { win, doc })).toBe(true);
    expect(trackCgpaFunnelFirstRound({ mode: 'daily' }, { win, doc })).toBe(false);
    expect(trackCgpaFunnelEngaged({ trigger: 'daily_puzzles' }, { win, doc })).toBe(true);
    expect(trackCgpaFunnelEngaged({ trigger: 'daily_puzzles' }, { win, doc })).toBe(false);

    // Referrer-based funnel detection without utm_source + no-attribution guard
    const refEnv = createMockEnv({ referrer: 'https://cgpa-calculator.rajchandra.me/quick-cgpa/' });
    initAnalytics({ contentGroup: 'color_tile_classic', win: refEnv.win, doc: refEnv.doc });
    expect(trackCgpaFunnelFirstRound({}, { win: refEnv.win, doc: refEnv.doc })).toBe(true);

    const plainEnv = createMockEnv();
    expect(trackCgpaFunnelFirstRound({}, { win: plainEnv.win, doc: plainEnv.doc })).toBe(false);
    expect(trackCgpaFunnelEngaged({}, { win: plainEnv.win, doc: plainEnv.doc })).toBe(false);

    const stop = startSessionMilestones({ win, doc });
    vi.advanceTimersByTime(300_000);
    stop();

    const names = win.dataLayer.filter((args) => args[0] === 'event').map((args) => args[1]);
    expect(names).toContain('cgpa_funnel_landing');
    expect(names).toContain('cgpa_funnel_first_round');
    expect(names).toContain('cgpa_funnel_engaged');
    expect(names.filter((n) => n === 'session_milestone')).toHaveLength(3);
    vi.useRealTimers();

    // Blocked sessionStorage + default global env branches
    const blockedEnv = createMockEnv({ search: '?pwa_launch=shortcut' });
    blockedEnv.win.sessionStorage.setItem = () => {
      throw new Error('blocked');
    };
    blockedEnv.win.sessionStorage.getItem = () => {
      throw new Error('blocked');
    };
    blockedEnv.win.history.replaceState = () => {
      throw new Error('blocked');
    };
    expect(initAnalytics({ win: blockedEnv.win, doc: blockedEnv.doc }).launchSource).toBe('shortcut');
    expect(detectDisplayMode()).toBe('browser');
    expect(isAnalyticsSuppressed()).toBe(true);
  });
});
